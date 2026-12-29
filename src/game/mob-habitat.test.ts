import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { Scene, SkinnedMesh } from "three";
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

const { World, WATER } = await import("./world.ts");
const { M } = await import("./blocks.ts");
const { defOf, SPAWNS, CAVE_SPAWNS, BOSSES, MONSTERS, MONSTER_KINDS, lootOf } = await import("./bestiary.ts");
const { FRONTIER_IDS, isFrontier } = await import("./content.ts");
const { regions } = await import("./hunts/rules.ts");
const { bake, makeMonster } = await import("./monster-kit.ts");
const { poseMonster } = await import("./monster-pose.ts");
const { ORES } = await import("./ores.ts");
const { Horde } = await import("./horde.ts");
const { moonlight } = await import("./sky-clock.ts");
const { habitat, habitatWeight, safeFloor, daylight } = await import("./mob-habitat.ts");

const clearing = { floor: M.GRASS, room: 8, sun: 15, moon: 1, glow: 0, water: false, pool: false, shore: false, deep: 0, slime: false };

test("o piso e a altura importam mesmo quando o bioma aceita a espécie", () => {
  for (const floor of [M.MAGMA, M.LAVA]) {
    assert.ok(safeFloor(defOf("slimeMagma"), floor));
    assert.equal(safeFloor(defOf("javali"), floor), false);
  }
  assert.ok(safeFloor(defOf("loboGelo"), M.ICE));
  assert.equal(safeFloor(defOf("lobo"), M.ICE), false);
  assert.ok(safeFloor(defOf("harpia"), M.LEAF));
  assert.equal(safeFloor(defOf("lobo"), M.LEAF), false);
  assert.equal(habitatWeight(defOf("morcegoGruta"), { ...clearing, room: 2, sun: 0 }), 0);
  assert.ok(habitatWeight(defOf("morcegoGruta"), { ...clearing, room: 4, sun: 0 }));
});

test("a margem do brejo recebe criaturas anfíbias, mas não terrestres nem em correnteza recém-aberta", () => {
  const margin = { ...clearing, water: true, pool: true, shore: true };
  assert.ok(habitatWeight(defOf("sapo"), margin));
  assert.equal(habitatWeight(defOf("javali"), margin), 0);
  assert.equal(habitatWeight(defOf("sapo"), { ...margin, pool: false }), 0);
  assert.equal(habitatWeight(defOf("zumbi"), margin), 0);
  assert.ok(habitatWeight(defOf("zumbi"), { ...margin, sun: 0 }));
});

test("sol, rocha, vidro e lua alteram as condições do nascimento", () => {
  let ceiling: number = M.AIR;
  const w = { cell: (_x: number, y: number, _z: number) => y === 4 ? ceiling : M.AIR } as InstanceType<typeof World>;
  const at = { x: 1.5, y: 2, z: 2.5 };
  assert.equal(daylight(w, at, 12), 15);
  ceiling = M.GLASS;
  assert.equal(daylight(w, at, 12), 15);
  ceiling = M.STONE;
  assert.equal(daylight(w, at, 12), 0);
  ceiling = M.AIR;
  assert.equal(daylight(w, at, 2), 0);
  assert.equal(moonlight(0, 23.99), moonlight(1, 0));
  assert.ok(moonlight(1, 1) > moonlight(5, 1));
  assert.equal(habitatWeight(defOf("esqueleto"), clearing), 0);
  assert.ok(habitatWeight(defOf("esqueleto"), { ...clearing, sun: 0 }));
  assert.equal(habitatWeight(defOf("esqueleto"), { ...clearing, sun: 0, glow: 10 }), 0);
  assert.ok(habitatWeight(defOf("slime"), { ...clearing, sun: 0, moon: 1 }) > habitatWeight(defOf("slime"), { ...clearing, sun: 0, moon: 0 }));
});

function field() {
  let hour = 12;
  const hero = { x: 0.5, y: 1, z: -5.5, dead: false, hp: 100, level: 1, yaw: Math.PI, rollT: 0 };
  const world = {
    solid: (_x: number, y: number, _z: number) => y <= 0,
    cell: (_x: number, y: number, _z: number): number => y === 0 ? M.GRASS : M.AIR,
    floorY: () => 1, sees: () => true, standY: () => 1, isWater: () => false, has: () => true, inBounds: () => true,
    caveAt: () => 0, biomeId: () => "floresta", mouths: () => [], lairs: [], secretLairs: [],
  };
  const noop = () => {};
  const stage = {
    hero, world, scene: new Scene(), save: { kills: 0, threat: [] }, audio: new Proxy({}, { get: () => noop }),
    protectedAt: () => false, canSpawnAt: () => true, lost: () => false, hour: () => hour, day: () => 1,
    hurtHero: noop, noise: () => 0, bait: (): null | typeof hero => null, shake: noop, say: noop, float: noop, immersed: () => false,
    findSpot: () => ({x: 38.5, y: 1, z: -5.5}),
    slide: (b: {x: number; z: number}, dx: number, dz: number) => { b.x += dx; b.z += dz; },
  };
  const h = new Horde(stage as unknown as Stage);
  function mob(kind = "lobo", x = 0.5, z = 0.5, team: "wild" | "ally" = "wild") {
    const m = h.createMob(kind, "F", team);
    h.mobs.push(m);
    h.placeMob(m, kind, "F", team, x, 1, z);
    m.yaw = m.face = 0;
    m.age = 3;
    return m;
  }
  return { h, hero, world, stage, mob, time(value: number) { hour = value; } };
}

test("aranha comum é neutra ao sol, responde à agressão e caça à noite", (t) => {
  const { h, mob, time } = field();
  t.after(() => h.dispose());
  const spider = mob("aranha");
  h["think"](spider, 0.1);
  assert.equal(spider.aggro, false);
  h.struck(spider, 1);
  assert.ok(spider.aggro);
  h.placeMob(spider, "aranha", "F", "wild", 0.5, 1, 0.5);
  assert.equal(spider.provoked, 0);
  spider.age = 1;
  spider.yaw = 0;
  time(0);
  h["think"](spider, 0.1);
  assert.ok(spider.aggro);
});

test("a árvore espera o herói desviar o olhar antes de avançar", (t) => {
  const { h, hero, mob } = field();
  t.after(() => h.dispose());
  const tree = mob("arvore");
  hero.z = -4.25;
  h["stepMob"](tree, 0.05);
  tree.react = 0;
  h["stepMob"](tree, 0.05);
  assert.equal(tree.z, 0.5);
  hero.yaw = 0;
  h["stepMob"](tree, 0.05);
  assert.ok(tree.z < 0.5);
});

test("o golpe fica na memória por dois segundos e perde prioridade para uma isca depois", (t) => {
  const { h, mob, hero, stage } = field();
  t.after(() => h.dispose());
  const m = mob();
  stage.bait = () => ({ ...hero, x: 2 });
  assert.equal(h["targetOf"](m)?.x, 2);
  h.struck(m, 1);
  assert.equal(h["targetOf"](m)?.x, hero.x);
  for (let i = 0; i < 121; i++) h["stepMob"](m, 1 / 60);
  assert.equal(h["targetOf"](m)?.x, 2);
});

test("o aliado escolhe o adversário visível e ignora o que está atrás da parede", (t) => {
  const { h, mob, world } = field();
  t.after(() => h.dispose());
  const ally = mob("lobo", 1, 1, "ally");
  mob("javali", 1, 4);
  const far = mob("lobo", 8, 1);
  world.solid = (_x, y, z) => y <= 0 || z === 2;
  assert.equal(h["targetOf"](ally)?.mob?.id, far.id);
  far.y = 24;
  assert.equal(h["targetOf"](ally), null);
});

test("um bloqueio contínuo apaga o rastro mesmo se a presa continuar fazendo barulho", (t) => {
  const { h, mob, world, stage } = field();
  t.after(() => h.dispose());
  stage.slide = () => {};
  stage.noise = () => 1.5;
  world.solid = (_x, y, z) => y <= 0 || z === -1;
  const m = mob();
  for (let i = 0; i < 320; i++) h["stepMob"](m, 1 / 60);
  assert.equal(m.aggro, false);
  assert.ok(m.restT > 2);
  h.struck(m, 1);
  assert.ok(m.aggro);
});

test("o limite local impede outra matilha no mesmo trecho", (t) => {
  const { h, mob } = field();
  t.after(() => h.dispose());
  for (let i = 0; i < 4; i++) mob("lobo", 37, -1 + i * 2);
  h.spawnWild(true);
  assert.equal(h.wildCount(), 4);
});

test("um ponto de margem real muda de habitat ao fechar a entrada", () => {
  const w = new World(339, true);
  const q = {x: 335, y: WATER - 1, z: -116};
  assert.notEqual(w.breakCell(q.x, q.y, q.z), null);
  const wet = habitat(w, q, 12, 0, false);
  assert.equal(wet?.pool, true);
  assert.ok(w.placeCell(334, q.y, q.z, 2));
  const dry = habitat(w, q, 12, 0, false);
  assert.equal(dry?.water, false);
});

test("um salto é cancelado antes da saída se a aterrissagem cair em lava ou no refúgio", (t) => {
  const { h, mob, hero, world, stage } = field();
  t.after(() => h.dispose());
  const wolf = mob();
  const jump = () => h["fire"](wolf, { k: "leap", t: 0.6, r: 2, m: 1, max: 8, h: 2.2 }, { ...hero, mob: null }, false);
  world.cell = (_x, y, z) => y ? M.AIR : z < -2 ? M.LAVA : M.GRASS;
  jump();
  assert.equal(wolf.leap, null);
  world.cell = (_x, y) => y ? M.AIR : M.GRASS;
  stage.protectedAt = () => true;
  jump();
  assert.equal(wolf.leap, null);
  stage.protectedAt = () => false;
  jump();
  assert.ok(wolf.leap);
});

test("um lobo contorna lava no caminho que o elemental de fogo atravessa", (t) => {
  const { h, mob, world } = field();
  t.after(() => h.dispose());
  world.cell = (x, y, z) => y ? M.AIR : (x === 2 && z === 0) ? M.LAVA : M.GRASS;
  for (const kind of ["lobo", "slimeMagma"]) {
    const hunter = mob(kind);
    h["pathBudget"] = 1;
    h["go"](hunter, 4.5, 0.5, 1, 1 / 60, true);
    assert.ok(hunter.path.length);
    assert.equal(hunter.path.some(p => p.x === 2.5 && p.z === 0.5), kind === "slimeMagma");
  }
});

test("a retaliação distingue o golpe do aliado e o do herói", (t) => {
  const { h, mob, stage } = field();
  t.after(() => h.dispose());
  const victim = mob();
  const ally = mob("lobo", 9, 1, "ally");
  Object.assign(stage, { hurtMob: () => { h.struck(victim, 1); return 1; } });
  h["alliedHit"](victim, 1, 0, 0, ally, ally.id);
  assert.equal(h["targetOf"](victim)?.mob, ally);
  h.placeMob(ally, "lobo", "F", "ally", 9, 1, 1);
  assert.equal(h["targetOf"](victim)?.mob, null);
  assert.equal(victim.provoked, 0);
});

test("o comum não surge embaixo do bloco que alguém acabou de colocar", (t) => {
  const { h, world } = field();
  t.after(() => h.dispose());
  world.solid = (_x, y) => y <= 0 || y === 2;
  h.spawnWild(true);
  assert.equal(h.wildCount(), 0);
  world.solid = (_x, y) => y <= 0;
  h.spawnWild(true);
  assert.ok(h.wildCount() >= 1);
});

test("os sete biomas recebem fauna de superfície sem abrir novos covis ou caçadas", (t) => {
  for (const id of FRONTIER_IDS) {
    const { h, world } = field();
    t.after(() => h.dispose());
    world.biomeId = () => id;
    assert.ok(!Object.hasOwn(BOSSES, id) && !regions.some(region => String(region) === id));
    const rows = SPAWNS[id];
    assert.ok(rows.every(row => row.weight > 0 && MONSTERS[row.kind]), id);
    assert.ok(rows.some(row => habitatWeight(defOf(row.kind), { ...clearing, sun: 0 }) > 0), id);
    h.spawnWild(true);
    const wild = h.mobs.find(m => m.alive && m.team === "wild");
    assert.ok(wild && !wild.boss && rows.some(row => row.kind === wild.kind), id);
  }
});

test("as seis espécies exclusivas só nascem no próprio bioma e têm espólio próprio", () => {
  const special = Object.values(MONSTERS).filter(d => isFrontier(d.biome));
  assert.equal(special.length, 6);
  for (const biome of ["mata", "pedral", "prisma"])
    assert.equal(special.filter(d => d.biome === biome).length, 2);
  for (const def of special) {
    const from = Object.entries(SPAWNS).filter(([, rows]) => rows.some(r => r.kind === def.kind));
    assert.deepEqual(from.map(([id]) => id), [def.biome]);
    assert.ok(!Object.values(CAVE_SPAWNS).flat().some(r => r.kind === def.kind));
    assert.ok(MONSTER_KINDS.indexOf(def.kind) > MONSTER_KINDS.indexOf("fornalha"));
    assert.equal(def.skills.length, 4);
    assert.ok(def.ore && ORES[def.ore]);
    assert.deepEqual(lootOf(def, "C", 0, null, () => 0), [{ ore: def.ore, n: 1 }]);
    assert.deepEqual(lootOf(def, "S", 0, null, () => 0), [{ ore: def.ore, n: 2 }]);
    assert.deepEqual(lootOf(def, "S", 0, null, () => 0.99), []);
    assert.ok(!habitatWeight(def, { ...clearing, water: true, pool: true }));
  }
  assert.deepEqual(lootOf(defOf("lobo"), "S", 0, null, () => 0), []);
});

test("o abrigo, a luz e os pisos locais favorecem espécies distintas", () => {
  const weight = (kind: string, floor: number, sun = 15) => habitatWeight(defOf(kind), { ...clearing, floor, sun });
  assert.ok(weight("oncaLiquen", M.MULCH, 2) > weight("oncaLiquen", M.MULCH));
  assert.ok(weight("vespaVidro", M.PRISM) > weight("vespaVidro", M.PRISM, 2));
  for (const [kind, floor] of [["bocaCipo", M.MULCH], ["quebraFalha", M.GRANITE], ["tatuLaje", M.BLUE_SLATE], ["espelhoVivo", M.PRISM]] as const)
    assert.ok(weight(kind, floor) > weight(kind, M.GRASS), kind);
});

test("os modelos locais mantêm ossos e animações válidos nas duas resoluções", () => {
  for (const def of Object.values(MONSTERS).filter(d => isFrontier(d.biome))) {
    const { kind, look } = def;
    bake(kind, look);
    bake(kind, look);
    const rig = makeMonster(kind, look);
    try {
      assert.ok(rig.joints.length >= 7, kind);
      for (const near of [true, false]) {
        rig.near(near);
        for (const anim of [...def.hits, ...def.skills.map(move => move.anim)]) {
          poseMonster(rig, { t: 1, dt: 1 / 60, id: 4, phase: 1, speed: 1, flying: !!def.fly, alert: true,
            anim, wind: 0.3, hit: 0.7, since: 0.2, hurt: 0, daze: 0, dead: 0, asleep: 0 });
          rig.group.updateMatrixWorld(true);
          for (const j of rig.joints) assert.ok(j.o.matrixWorld.elements.every(Number.isFinite), kind);
        }
        let vertices = 0;
        rig.group.traverseVisible(node => {
          if (!(node instanceof SkinnedMesh)) return;
          const positions = node.geometry.getAttribute("position");
          vertices += positions.count;
          assert.ok(positions.array.every(Number.isFinite), kind);
          const indices = node.geometry.getAttribute("skinIndex");
          assert.ok(indices.array.every((i: number) => i < rig.joints.length), kind);
        });
        assert.ok(vertices > 100, kind);
      }
    } finally {
      rig.dispose();
    }
  }
});

test("tecelã escala três blocos e interrompe a subida se o jogador fechar a saída", (t) => {
  for (const closed of [true, false]) {
    const { h, mob, world } = field();
    t.after(() => h.dispose());
    let cap = false;
    world.solid = (x, y, _z) => y <= 0 || x === 1 && y <= 3 || (cap && y === 5);
    world.cell = (x, y, z) => world.solid(x, y, z) ? M.STONE : M.AIR;
    const spider = mob("aranha", 0.6, 0.5);
    spider.stuck = 3;
    spider.mind = "caca";
    assert.ok(h["wallAhead"](spider, 2.5, 0.5));
    for (let i = 0; i < 120 && spider.climb; i++) {
      if (i > 10 && closed) cap = true;
      h["climbWall"](spider, 1 / 60);
    }
    assert.equal(spider.climb, undefined);
    assert.equal(spider.y, closed ? 1 : 4);
    assert.equal(Math.floor(spider.x), closed ? 0 : 1);
  }
});
