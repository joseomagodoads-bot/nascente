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
