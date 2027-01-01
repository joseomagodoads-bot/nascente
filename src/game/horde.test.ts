import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { Scene } from "three";
import type { Stage } from "./horde.ts";

// O motor usa enums e propriedades de construtor. Transformar os módulos do jogo
// mantém a suíte executável pelo mesmo "node --test" usado nas regras puras.
const base = new URL("./", import.meta.url);
registerHooks({
  resolve(spec, context, next) {
    if (spec.startsWith("@/")) return next(new URL(`../${spec.slice(2)}.ts`, base).href, context);
    if (context.parentURL?.startsWith(base.href) && /^\.\.?\/[^.]+$/.test(spec)) spec += ".ts";
    return next(spec, context);
  },
  load(url, context, next) {
    if (!url.startsWith(base.href) || !url.endsWith(".ts")) return next(url, context);
    const source = stripTypeScriptTypes(readFileSync(new URL(url), "utf8"), { mode: "transform", sourceUrl: url });
    return { shortCircuit: true, format: "module", source };
  },
});

const { Horde } = await import("./horde.ts");
const { refuge, sourceOf } = await import("./hunts/rules.ts");
const { lineOfSight } = await import("./monster-mind.ts");

function arena() {
  const hero = { x: 0.5, y: 1, z: -6.5, dead: false, hp: 100, level: 1, yaw: 0, rollT: 0 };
  const world = {
    solid: (_x: number, y: number, _z: number) => y <= 0,
    floorY: () => 1, sees: () => true, standY: () => 1, isWater: () => false,
    caveAt: () => 0, biomeId: () => "floresta", mouths: () => [], lairs: [], secretLairs: [],
  };
  const damage: Parameters<Stage["hurtHero"]>[] = [];
  const noop = () => {};
  const stage = {
    hero, world, immersed: () => false, scene: new Scene(), save: { kills: 1, threat: {} }, audio: new Proxy({}, { get: () => noop }),
    protectedAt: (_p: { x: number; y: number; z: number }) => false, canSpawnAt: () => true, lost: () => false,
    hurtHero: (...hit: Parameters<Stage["hurtHero"]>) => { damage.push(hit); }, noise: () => 0, bait: () => null, shake: noop, say: noop, float: noop,
    slide: (b: { x: number; z: number }, dx: number, dz: number) => { b.x += dx; b.z += dz; },
  };
  const h = new Horde(stage as unknown as Stage);
  function add(x = 0.5, z = 0.5, y = 1) {
    const m = h.createMob("lobo", "F", "wild");
    h.mobs.push(m);
    h.placeMob(m, "lobo", "F", "wild", x, y, z);
    m.yaw = 0;
    m.age = 2;
    return m;
  }
  return { h, hero, stage, add, damage, hits: () => damage.length };
}

test("os raios da cruz giram mesmo que o aviso termine entre dois quadros", () => {
  const { h, add } = arena();
  h["fire"](add(), { k: "cross", arms: 4, len: 6, w: 0.5, turn: 1, dur: 3, m: 1 }, null, false);
  const zone = h["zones"][0];
  const yaw = zone.yaw;
  for (let i = 0; i < 76; i++) h["stepZones"](1 / 60);
  assert.ok(zone.yaw - yaw > 0.44);
});

test("o teleporte inimigo procura espaço fora do refúgio", () => {
  const { h, hero, stage, add } = arena();
  hero.z = -8.51;
  stage.protectedAt = (p) => refuge(p, { x: 0.5, y: 1, z: 0 });
  const mob = add(0.5, -12);
  h["fire"](mob, { k: "blink" }, { ...hero, mob: null }, false);
  assert.ok(!stage.protectedAt(mob));
  assert.notEqual(mob.z, -12);
});

test("a invocação respeita as áreas onde o mundo proíbe monstros", () => {
  const { h, stage, add } = arena();
  stage.canSpawnAt = () => false;
  h["fire"](add(), { k: "summon", kind: "lobo", n: 3 }, null, false);
  assert.equal(h.mobs.filter((m) => m.minion).length, 0);
});

test("uma segunda onda de invocação não ultrapassa três ajudantes vivos", () => {
  const { h, add } = arena();
  const mob = add();
  add().minion = add().minion = true;
  h["fire"](mob, { k: "summon", kind: "lobo", n: 3 }, null, false);
  assert.equal(h.mobs.filter((m) => m.minion && m.alive).length, 3);
});

test("monstros só se empurram quando estão no mesmo andar", () => {
  const { h, add } = arena();
  const a = add();
  const b = add(0.7, 0.5, 5);
  h["settle"](a, 1 / 60, a.x, a.z);
  assert.equal(a.x, 0.5);
  b.y = a.y;
  h["settle"](a, 1 / 60, a.x, a.z);
  assert.ok(a.x < 0.5);
});

test("um salto interrompido não atinge o herói no ponto de chegada", () => {
  const { h, hero, add, hits } = arena();
  const mob = add();
  h["fire"](mob, { k: "leap", t: 0.6, r: 2, m: 1, max: 8, h: 2.2 }, { ...hero, mob: null }, false);
  h["cancel"](mob);
  for (let i = 0; i < 50; i++) h["stepZones"](1 / 60);
  assert.equal(hits(), 0);
});

test("a linha de visão é recíproca até nas quinas entre três eixos", () => {
  const a = { x: 0.5, y: 0.5, z: 0.5 };
  const b = { x: 1.5, y: 1.5, z: 1.5 };
  const world = { solid: (x: number, y: number, z: number) => x === 0 && y === 1 && z === 1 };
  assert.equal(lineOfSight(world, b, a), false);
  assert.equal(lineOfSight(world, a, b), false);
});

test("um salto bloqueado só causa impacto onde o monstro pousou", () => {
  for (const blocked of [true, false]) {
    const { h, hero, stage, add, hits } = arena();
    const mob = add();
    if (blocked) stage.slide = () => {};
    h["fire"](mob, { k: "leap", t: 0.6, r: 2, m: 1, max: 8, h: 2.2 }, { ...hero, mob: null }, false);
    for (let i = 0; i < 50; i++) {
      h["stepBody"](mob, 1 / 60);
      h["stepZones"](1 / 60);
    }
    assert.equal(hits(), blocked ? 0 : 1);
  }
});

test("um disparo diagonal não atravessa a quina de um bloco entre quadros", () => {
  const { h, hero, stage, add, hits } = arena();
  stage.world.solid = (x, y, z) => x === 1 && y === 1 && z === 0;
  hero.x = 1.3;
  hero.z = 1.2;
  h["shoot"](add(), 1.9, 0, 0, 12, 5, 0, 1, false);
  const shot = h["shots"][0];
  Object.assign(shot, { x: 0.9, z: 0.8, vx: 8, vz: 8 });
  h["stepShots"](0.05);
  assert.equal(shot.alive, false);
  assert.equal(hits(), 0);
});

test("encerrar o jogo remove e libera os avisos de caça", () => {
  const { h, hero, stage } = arena();
  h["hunts"]["warnings"].draw(hero, 0xff0000, 1);
  const mesh = stage.scene.children.at(-1)!;
  h.dispose();
  assert.equal(mesh.parent === null, true);
});

test("queimadura e veneno mantêm o golpe original mesmo se o corpo for reutilizado", () => {
  const { h, hero, add, damage } = arena();
  const poisoner = add();
  const attacker = add();
  const venom = sourceOf(poisoner, "Mordida");
  const fire = sourceOf(attacker, "Sopro");
  h["afflict"]("veneno", 100, 0, venom);
  h["afflict"]("fogo", 200, 0, fire);
  h.placeMob(attacker, "slime", "F", "wild", 0, 1, 0);
  h["stepAil"](0.01);
  assert.equal(damage[0][1] === null, true);
  assert.deepEqual(damage[0][3], fire);
  hero.rollT = 1;
  h["stepAil"](1);
  assert.equal(damage[1][1]?.id, poisoner.id);
  assert.deepEqual(damage[1][3], venom);
  assert.equal(damage[1][0], 100 * 0.07);
});

test("água apaga a queimadura sem remover o veneno", (t) => {
  const { h, stage, add, damage } = arena();
  t.after(() => h.dispose());
  stage.immersed = () => true;
  const source = sourceOf(add(), "Sopro");
  h["afflict"]("fogo", 200, 0, source);
  h["stepAil"](0.01);
  assert.equal(damage.length, 0);
  assert.equal(h["ail"].queima, 0);
  h["afflict"]("veneno", 100, 0, source);
  h["stepAil"](0.51);
  assert.equal(damage[0][0], 100 * 0.07);
});

test("os 17 chefes têm malhas e clipes inteiros, com duas formas de Seraphel", async () => {
  const { bossList, hasBossModel } = await import("./boss-model.ts");
  const { BOSS_BY_KIND } = await import("./bestiary.ts");
  const { hunts } = await import("./hunts/rules.ts");
  const { gunzipSync } = await import("node:zlib");
  const expected = [...Object.keys(BOSS_BY_KIND), ...Object.values(hunts).map(h => h.kind)];
  assert.deepEqual([...new Set(bossList.map(b => b.kind))].sort(), expected.sort());
  assert.equal(new Set(bossList.map(b => b.file)).size, 18);
  assert.deepEqual(bossList.filter(b => b.veil).map(b => b.kind), ["bossSagrado"]);
  for (const { kind, file } of bossList) {
    assert.ok(hasBossModel(kind));
    const glb = gunzipSync(readFileSync(new URL("./bosses/" + file + ".glb.gz", base)));
    assert.equal(glb.toString("ascii", 0, 4), "glTF");
    assert.equal(glb.readUInt32LE(8), glb.length);
    const info = JSON.parse(glb.toString("utf8", 20, 20 + glb.readUInt32LE(12)));
    assert.ok(info.meshes.length && info.skins[0].joints.length && info.images.length, file);
    assert.deepEqual(info.animations.map((a: { name: string }) => a.name), ["Idle", "Attack"]);
    for (const clip of info.animations) assert.ok(clip.channels.length, file);
    for (const mat of info.materials) assert.ok(mat.pbrMetallicRoughness.baseColorTexture, file);
  }
  assert.equal(hasBossModel("lobo"), false);
  for (const h of Object.values(hunts)) assert.equal(hasBossModel(h.lesson), false);
});

test("o ponto de impacto da animação segue o golpe e cada repetição", async () => {
  const { strikeTime } = await import("./boss-model.ts");
  for (const [start, hit, end] of [[0, 0.85, 1.325], [1.325, 1.8, 3.02], [0, 0.26, 0.51]]) {
    assert.equal(strikeTime(start, start, hit, end), 0);
    assert.equal(strikeTime(hit, start, hit, end), 0.47);
    assert.ok(Math.abs(strikeTime(end, start, hit, end) - 1) < 1e-12);
  }
});

test("um covil sem modelo não acorda um inimigo invisível", async (t) => {
  const { h, hero, stage } = arena();
  t.after(() => h.dispose());
  Object.assign(stage.world, { lairs: [{ biome: "floresta", x: hero.x, z: hero.z, r: 24 }] });
  h.step(0.04);
  await new Promise<void>(resolve => setImmediate(resolve));
  h.step(0.3);
  assert.equal(h.rival(), null);
  assert.equal(h.mobs.length, 0);
  assert.equal(h.bossHud(), null);
});

const { MONSTERS, BOSSES, SECRET_BOSSES, BOSS_BY_KIND } = await import("./bestiary.ts");
const { Zs } = await import("./zone-shape.ts");
const { bossShelters, formation } = await import("./battlefield.ts");

function duel(boss = BOSSES.floresta) {
  const a = arena();
  const { h, add, stage, hero, damage } = a;
  const mob = add();
  mob.boss = mob.def = boss;
  mob.kind = boss.kind;
  mob.flight = flightOf(boss, mob.y);
  mob.scale = boss.scale;
  mob.crown = 1.8;
  mob.name = boss.name;
  mob.hp = mob.max = boss.hp;
  mob.rank = boss.rank;
  mob.skillCd = boss.skills.map(() => 0);
  const center = { x: mob.x, z: mob.z, r: 22, boss };
  h["fight"] = { boss: mob, lair: center, y: 1 };
  stage.hurtHero = (...hit) => {
    if (hero.rollT > 0) return;
    hero.hp -= hit[0];
    damage.push(hit);
  };
  const play = (frames: number) => {
    for (let i = 0; i < frames; i++) {
      const dt = 1 / 60;
      if (mob.act) h["runAct"](mob, dt);
      h["stepBody"](mob, dt);
      if (mob.pullT > 0) h["drain"](mob, dt);
      if (mob.gazeT > 0) h["watch"](mob, dt);
      h["stepZones"](dt);
      h["stepShots"](dt);
    }
  };
  return { ...a, mob, center, play };
}

test("o aviso da investida coincide com a trajetória e permite sair para o lado", () => {
  for (const moved of [false, true]) {
    const { h, hero, mob, play, hits } = duel();
    h["start"](mob, mob.def.skills.find(s => s.name === "Carga do Rei")!, false);
    play(34);
    const line = h["zones"][0];
    assert.equal(line.yaw, 0);
    assert.equal(line.w, 4);
    if (moved) hero.x += 2.05;
    play(80);
    assert.equal(mob.x, 0.5);
    assert.ok(Math.abs(mob.z + 12.5) < 0.001);
    assert.equal(hits(), moved ? 0 : 1);
    h.dispose();
  }
});

test("bolas de sombra não corrigem a mira no lançamento nem perseguem uma esquiva", () => {
  for (const moved of [false, true]) {
    const { h, hero, mob, play, hits } = duel(BOSSES.trevas);
    h["start"](mob, mob.def.skills.find(s => s.name === "Olhos no Escuro")!, false);
    play(30);
    if (moved) hero.x += 2.8;
    play(20);
    const shot = h["shots"][2];
    assert.ok(shot.alive);
    assert.ok(Math.abs(shot.vx) < 0.001);
    assert.equal(shot.homing, 0);
    play(100);
    assert.equal(hits(), moved ? 0 : 1);
    h.dispose();
  }
});

test("a linha da corrente exige contato e rolar rompe o puxão", () => {
  for (const outcome of ["hit", "dodge", "miss", "wall"]) {
    const { h, stage, hero, mob, play } = duel(SECRET_BOSSES.demonio);
    h["start"](mob, mob.def.skills.find(s => s.name === "Corrente de Língua")!, false);
    play(25);
    if (outcome === "miss") hero.x += 1.1;
    if (outcome === "dodge") hero.rollT = 0.3;
    if (outcome === "wall") stage.world.solid = (_x,y,z) => y <= 0 || z === -3;
    play(30);
    assert.equal(mob.pullT > 0, outcome === "hit", outcome);
    if (outcome === "hit") {
      hero.rollT = 0.1;
      play(1);
      assert.equal(mob.pullT, 0);
    }
    h.dispose();
  }
});

test("o feixe começa no lado anunciado e percorre o arco mesmo se o alvo voltar", () => {
  const { h, mob, hero, play } = duel(BOSSES.deserto);
  h["start"](mob, mob.def.skills.find(s => s.name === "Olho do Faraó")!, false);
  play(55);
  const start = h["zones"][0].yaw;
  assert.ok(Math.abs(start + 1.2) < 0.01);
  hero.x += 4;
  play(18);
  const beam = h["zones"].find(z => z.tick)!;
  assert.ok(Math.abs(beam.yaw - start) < 0.05);
  hero.x -= 8;
  play(66);
  assert.ok(Math.abs(beam.yaw) < 0.05);
  h.dispose();
});

test("o olhar de Ysmir avisa antes do dano e não acompanha quem saiu da marca", () => {
  const { h, mob, stage, play, hero, hits } = duel(SECRET_BOSSES.gelo);
  h["fire"](mob, { k: "gaze", t: 2, m: 0.5 }, null, false);
  play(35);
  assert.equal(h["zones"].length, 0);
  stage.noise = () => 1;
  play(2);
  assert.equal(hits(), 0);
  assert.equal(h["zones"][0].x, hero.x);
  hero.x += 3;
  stage.noise = () => 0;
  play(65);
  assert.equal(hits(), 0);
  h.dispose();
});

test("a borda visível do golpe não ganha colisão extra nas costas e nas laterais", () => {
  const { h, mob } = duel();
  const cone = h["zone"](mob, {shape: Zs.Cone, r: 4, arc: Math.PI / 2, delay: 0, dmg: 1});
  assert.equal(h["inside"](cone, mob.x, 1, mob.z + 0.55, 0.35), false);
  assert.equal(h["inside"](cone, mob.x, 1, mob.z - 4.02, 0.35), false);
  assert.equal(h["inside"](cone, mob.x, 1, mob.z - 3.98, 0.35), true);
  const line = h["zone"](mob, {shape: Zs.Line, r: 12, w: 2, delay: 0, dmg: 1});
  assert.equal(h["inside"](line, mob.x + 1.02, 1, mob.z - 5, 0.35), false);
  h.dispose();
});

test("o eclipse sempre oferece distância de fuga real até o primeiro abrigo", () => {
  const center = { x: 10, z: 30, r: 24 };
  for (let a = 0; a < Math.PI * 2; a += 0.1) for (const d of [0, 8, 17, 23.4]) {
    const hero = { x: center.x + d * Math.sin(a), z: center.z + d * Math.cos(a) };
    const boss = { x: hero.x - Math.sin(a) * 3, z: hero.z - Math.cos(a) * 3, scale: 3.8 };
    const spots = bossShelters(center, boss, hero, 2.8, 3, 2.4, () => 0.33);
    assert.equal(spots.length, 3);
    assert.ok(Math.hypot(spots[0].x - hero.x, spots[0].z - hero.z) <= 7.41);
    for (const q of spots) assert.ok(Math.hypot(q.x - center.x, q.z - center.z) + q.r < center.r);
  }
});

test("dez sequências distintas de segunda fase deixam rotas de fuga a pé", () => {
  const shapes = new Set<string>();
  for (const boss of Object.values(BOSS_BY_KIND)) {
    const radius = boss.secret ? 24 : boss.biome === "trevas" ? 16 : boss.biome === "sagrado" ? 18 : 22;
    const center = { x: 0, z: 0, r: radius };
    const mv = boss.skills.find(s => s.fx.some(([, f]) => f.k === "formation"));
    assert.equal(mv?.phase, 2, boss.name);
    for (const d of [0, radius - 0.6]) {
      const target = { x: 0, z: -d };
      const points = formation(boss.kind, center, target, 0, true);
      assert.ok(points.length > 0, boss.name);
      if (d === 0) shapes.add(JSON.stringify(points));
      assert.ok(points.every(q => q.delay > 0.9 && Math.hypot(q.x, q.z) < radius));
      // 250 ms de reação, 4,8 blocos por segundo e nenhuma invulnerabilidade.
      const escapes = Array.from({ length: 64 }, (_, i) => {
        const yaw = i * Math.PI / 32;
        return points.every(q => {
          const walked = Math.min(8, (q.delay - 0.25) * 4.8);
          const x = Math.sin(yaw) * walked;
          const z = target.z + Math.cos(yaw) * walked;
          return Math.hypot(x, z) < radius && Math.hypot(x - q.x, z - q.z) > q.r + 0.2;
        });
      });
      assert.ok(escapes.some(Boolean), boss.name + " · " + d);
    }
  }
  assert.equal(shapes.size, 10);
});

test("a segunda forma de cada chefe abre com a sequência própria e entra em recarga", () => {
  for (const boss of Object.values(BOSS_BY_KIND)) {
    const { h, mob, play } = duel(boss);
    h["shiftForm"](mob);
    play(160);
    assert.equal(mob.act, null);
    const next = h["choose"](mob, 7, 10, 5, false)!;
    assert.equal(next.mv.fx[0][1].k, "formation", boss.name);
    assert.ok(mob.skillCd[mob.def.skills.indexOf(next.mv)] > 0);
    h["start"](mob, next.mv, false);
    play(50);
    const marks = h["zones"].filter(z => z.shape === Zs.Disc);
    assert.ok(marks.length > 2 && marks.every(z => z.delay > 0.5), boss.name);
    h["cancel"](mob);
    play(1);
    assert.ok(marks.every(z => !h["zones"].includes(z)));
    h.dispose();
  }
});

test("a névoa da caçada deixa recuar mais de 12 blocos sem encerrar a sessão", () => {
  const { h, hero, add } = arena();
  const enemy = add();
  h.hunts.active = { mode: "rival", region: "floresta", radius: 22, enemy, center: { x: 0, y: 1, z: 0 } };
  hero.z = 18;
  h.step(1/60);
  assert.equal(hero.z, 18);
  hero.z = 24;
  h.step(1/60);
  assert.ok(Math.abs(Math.hypot(hero.x, hero.z) - 21.4) < 0.001);
  assert.equal(h.rival(), enemy);
  h.dispose();
});

const { aimAt, beamHits, facing, inArc } = await import("./combat-aim.ts");
const { flightOf, flightRoom } = await import("./mob-flight.ts");

function flyer(kind: string) {
  const setup = arena();
  const { h, add } = setup;
  const m = add();
  h.placeMob(m, kind, "F", "wild", 0.5, 1, 0.5);
  m.yaw = m.face = 0;
  m.age = 2;
  m.senseT = 0;
  m.cd = 120;
  return { ...setup, m };
}

test("aves, insetos, espíritos, grifos, demônios e dragões patrulham o ar e continuam na mira", () => {
  const flyers = Object.values(MONSTERS).filter(d => d.fly || d.look.wings || d.look.a === "dragao");
  assert.ok(flyers.length >= 22);
  for (const { kind } of flyers) {
    const { h, m, hero } = flyer(kind);
    hero.dead = true;
    for (let i = 0; i < 150; i++) h["stepMob"](m, 1 / 60);
    const eye = { x: hero.x, y: hero.y + 1.1, z: hero.z };
    const aim = aimAt(hero, { x: 0, y: 0, z: 1 }, 0, m);
    assert.ok(m.y > 3, kind);
    assert.ok(Math.hypot(m.x - m.homeX, m.z - m.homeZ) > 1, kind);
    assert.equal(h.gone(m), false);
    assert.ok(beamHits(eye, facing(aim), 25, m), kind);
    assert.ok(!beamHits(eye, facing({ ...aim, pitch: 0 }), 25, m, 0.25), kind);
    h["poseOne"](m, 1 / 60, 1, 100);
    assert.ok(Math.abs(m.mesh.position.y - m.y) < 0.001, kind);
    h.placeMob(m, "lobo", "F", "wild", 0.5, 1, 0.5);
    assert.equal(m.flight, undefined);
    assert.equal(m.y, 1);
    h.dispose();
  }
});

test("quem atira também mergulha, permanece ao alcance da espada e volta a subir", () => {
  for (const kind of ["abutre", "fenix", "querubim", "grifo", "dragao"]) {
    const { h, m, hero } = flyer(kind);
    m.y = 5;
    let count = 0, best = 0, passes = 0;
    let below = false;
    for (let i = 0; i < 18 * 60; i++) {
      h["stepMob"](m, 1 / 60);
      const aim = aimAt(hero, { x: 0, y: 0, z: 1 }, 0, m);
      const close = inArc(hero, aim, 2.1, 0.6, m) && m.y - hero.y < 0.95;
      if (close) below = true;
      if (below && m.y > hero.y + 3) {
        passes++;
        below = false;
      }
      count = close ? count + 1 : 0;
      best = Math.max(best, count);
    }
    assert.ok(best >= 75, kind + " sem abertura de 1,25 s (" + best + " quadros)");
    assert.ok(passes >= 2, kind + " completou " + passes + " rasantes");
    h.dispose();
  }
});

test("o grifo persegue em altura, sem atacar o chão quando o jogador sobe", () => {
  const { h, m, hero } = flyer("grifo");
  hero.y = 13;
  for (let i = 0; i < 180; i++) h["stepMob"](m, 1 / 60);
  assert.equal(m.mind, "caca");
  assert.ok(Math.abs(m.y - hero.y) < 1);
  hero.y = 1;
  for (let i = 0; i < 150; i++) h["stepMob"](m, 1 / 60);
  assert.ok(m.y < 8);
  h.dispose();
});

test("voo respeita teto, paredes finas e refúgio mesmo durante um empurrão", () => {
  const { h, stage, m, hero } = flyer("morcegoGruta");
  hero.dead = true;
  stage.world.solid = (x, y) => y < 1 || y >= 4 || x === 2;
  stage.protectedAt = p => p.z > 3;
  for (let i = 0; i < 180; i++) {
    h["stepMob"](m, 1 / 60);
    assert.ok(flightRoom(stage.world, m, m.x, m.y, m.z));
    assert.ok(m.y + m.crown * m.scale <= 4.001 && m.x < 2 && m.z <= 3);
  }
  m.x = m.z = 0.5;
  h.pushFlyer(m, 8, 0);
  assert.ok(m.x > 0.5 && m.x < 2);
  h.pushFlyer(m, 0, 4);
  assert.equal(m.z, 0.5);
  h.dispose();
});

test("um rasante cruza a mureta e a borda de um abismo sem atravessar o terreno", () => {
  const { h, stage, m } = flyer("abutre");
  stage.world.solid = (x, y) => x === 2 ? y < 4 : x < 4 && y < 1;
  Object.assign(stage.world, { floorY: (x: number) => x >= 4 ? -50 : 1 });
  for (let i = 0; i < 150; i++) {
    h["go"](m, 9, m.z, 4, 1 / 60);
    h["stepBody"](m, 1 / 60);
    assert.ok(m.x < 2 || m.y >= 4);
    if (m.x > 4) assert.ok(m.y > 4);
  }
  assert.ok(m.x > 7);
  h.dispose();
});

test("o disparo de cima respeita a velocidade e acerta a altura selecionada", () => {
  const { h, m, hero, hits } = flyer("querubim");
  m.y = 12;
  hero.z = -3.5;
  h["fire"](m, { k: "bolts", n: 1, fan: 0, spd: 10.5, m: 1 }, { ...hero, mob: null }, true);
  const shot = h["shots"][0];
  assert.ok(Math.abs(Math.hypot(shot.vx, shot.vy, shot.vz) - 10.5) < 0.001);
  for (let i = 0; i < 100; i++) h["stepShots"](1 / 60);
  assert.equal(hits(), 1);
  h.dispose();
});

test("o chefe alado repousa antes do duelo e respeita a arena ao voar", () => {
  const { h, mob, center } = duel(BOSSES.sagrado);
  assert.ok(mob.flight);
  mob.asleep = 1;
  h["fight"] = null;
  for (let i = 0; i < 60; i++) h["stepMob"](mob, 1 / 60);
  assert.equal(mob.y, 1);
  mob.asleep = 0;
  mob.cd = 120;
  h["fight"] = { boss: mob, lair: center, y: 1 };
  let highest = 1;
  for (let i = 0; i < 400; i++) {
    h["stepMob"](mob, 1 / 60);
    highest = Math.max(highest, mob.y);
    assert.ok(Math.hypot(mob.x - center.x, mob.z - center.z) < center.r);
  }
  assert.ok(highest > 4);
  h.dispose();
});

test("o mergulho de ataque chega à altura anunciada e uma parede nova intercepta o golpe", () => {
  for (const wall of [false, true]) {
    const { h, stage, m, hero, hits } = flyer("abutre");
    hero.y = 5;
    m.y = 10;
    h["fire"](m, { k: "leap", t: 0.6, r: 2, m: 1, max: 8, h: 2.2 }, { ...hero, mob: null }, false);
    const mark = h["zones"][0];
    assert.ok(mark.landing);
    if (wall) stage.world.solid = (_x, y, z) => y <= 0 || z === -3;
    for (let i = 0; i < 36; i++) {
      h["stepBody"](m, 1 / 60);
      h["stepZones"](1 / 60);
    }
    assert.ok(Math.abs(m.y - 5.18) < 0.01);
    assert.equal(m.flight?.phase, "pouso");
    assert.equal(hits(), wall ? 0 : 1);
    h.dispose();
  }
});

test("criaturas terrestres evitam a célula líquida de lava sobre pedra e a corrente nova", async () => {
  const { M } = await import("./blocks.ts");
  const { h, stage, add } = arena();
  Object.assign(stage.world, {
    cell: (x: number, y: number) => y === 0 ? M.STONE : x === 1 ? M.LAVA : M.AIR,
  });
  Object.assign(stage, { lavaAt: (x: number, y: number) => x === 2 && y === 1 });
  const m = add();
  for (const x of [1.5, 2.5]) {
    const q = { x, y: 1, z: 0.5 };
    assert.equal(h["dangerous"](m, q), true);
    h["move"](m, x - m.x, 0);
    assert.equal(m.x, 0.5);
  }
  assert.equal(h["dangerous"](m, { x: 3, y: 1, z: 0.5 }), false);
  h.placeMob(m, "loboDemon", "F", "wild", 0.5, 1, 0.5);
  assert.equal(h["dangerous"](m, { x: 1.5, y: 1, z: 0.5 }), false);
  assert.equal(h["dangerous"](m, { x: 2.5, y: 1, z: 0.5 }), false);
  h.dispose();
});

test("o golpe comum só acerta na fase ativa e nunca mais de uma vez", () => {
  const {h,add,hits}=arena(), m=add(.5,-5.3);
  h["start"](m,h["basicOf"](m.def)[0],true);
  const a=m.act!;
  while(m.act) {
    h["runAct"](m,1/60);
    h["stepZones"](1/60);
    assert.equal(hits(),a.t<a.wind ? 0 : 1);
  }
});
test("quebrar a postura durante a preparação remove também a colisão pendente", () => {
  const {h,add,hits}=arena(), m=add(.5,-5.3);
  h["start"](m,h["basicOf"](m.def)[0],true);
  h["runAct"](m,.1);
  h["stepZones"](.1);
  h.struck(m,5,110);
  assert.equal(m.act,null);
  assert.ok(m.stun>0);
  for(let i=0;i<90;i++) h["stepZones"](1/60);
  assert.equal(hits(),0);
});
test("voltar ao alcance na recuperação do inimigo não ressuscita o golpe", () => {
  const {h,hero,add,hits}=arena(), m=add(.5,-5.3);
  h["start"](m,h["basicOf"](m.def)[0],true);
  const a=m.act!;
  while (m.act) {
    hero.z=a.t+1/60<a.wind+a.mv.act ? -10 : -6.5;
    h["runAct"](m,1/60);
    h["stepZones"](1/60);
  }
  assert.equal(hits(),0);
});

test("o modo de treino sem dano não pode ser iniciado na campanha", () => {
  const {h,add}=arena();
  const m=add();
  h.beginHunt("sagrado", "training", {x:2,y:1,z:4});
  assert.equal(h.mobs[0],m);
  assert.ok(!h.hunts.active);
});
