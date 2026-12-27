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

const { World, cellKey } = await import("./world.ts");
const { Works } = await import("./works.ts");
const { Horde } = await import("./horde.ts");
const { freshSave } = await import("./save.ts");
const { blockIndex, rollSoul } = await import("./content.ts");
const { countOf, give, STACK } = await import("./gear.ts");
const { M } = await import("./blocks.ts");

function field() {
  const player = { x: 520.5, y: 64, z: 530.5, yaw: 0 };
  const save = freshSave(17, rollSoul(() => 0.5), player.x, player.y, player.z);
  const world = new World(save.seed, true);
  const scene = new Scene();
  const noop = () => {};
  const works = new Works({
    world, save, player, scene, mark: noop, say: noop, float: noop, chips: noop,
    gainXp: noop, worn: noop, held: () => "sword", busy: () => false,
  });
  return { player, save, world, works };
}

test("a primeira bancada é montada à mão no terreno e libera a mesa de encantar", (t) => {
  const { player, works, save } = field();
  t.after(() => works.dispose());
  const wood = countOf(save, "b:madeira");
  give(save, "b:obsidiana", 4);
  give(save, "b:ametista", 2);
  give(save, "b:estante", 1);
  assert.deepEqual(works.nearStations(), []);
  assert.equal(works.craft("c_bancada").ok, false);
  assert.equal(countOf(save, "b:madeira"), wood);
  assert.ok(works.claim().ok);
  assert.equal(works.craft("c_mesa").ok, false);
  assert.ok(works.craft("c_bancada").ok);
  assert.equal(countOf(save, "b:madeira"), wood - 10);
  assert.deepEqual(works.nearStations(), ["bancada"]);
  assert.equal(works.craft("c_mesa").ok, false);
  assert.equal(countOf(save, "b:estante"), 1);
  player.yaw = Math.PI / 2;
  assert.ok(works.craft("c_mesa").ok);
  assert.deepEqual(works.nearStations(), ["bancada", "mesa"]);
  assert.equal(countOf(save, "b:estante"), 0);
});

test("pilha cheia impede extrair bloco natural ou minério e permite recolher obra", (t) => {
  const { works, save, world } = field();
  t.after(() => works.dispose());
  const [x, y, z] = [520, 63, 530];
  give(save, "b:terra", STACK);
  assert.equal(works.may("dig", x, y, z).ok, false);
  give(save, "b:terra", -1);
  assert.ok(works.may("dig", x, y, z).ok);
  give(save, "b:terra", 1);
  assert.notEqual(world.breakCell(x, y, z), null);
  assert.ok(world.placeCell(x, y, z, blockIndex("terra")));
  assert.ok(works.may("dig", x, y, z).ok);
  world.placed.delete(cellKey(x, y, z));
  t.mock.method(world, "cell", () => M.IRON);
  save.gear.tools.picareta = 2;
  give(save, "ferro", STACK);
  assert.equal(works.may("dig", x, y, z).ok, false);
  give(save, "ferro", -1);
  assert.ok(works.may("dig", x, y, z).ok);
});

test("a criatura inicial da caverna também respeita o terreno e a iluminação", (t) => {
  const spot = { x: 100, y: 12, z: 100 };
  const canSpawnAt = t.mock.fn(() => false);
  const horde = new Horde({
    scene: new Scene(),
    hero: { x: 0, y: 12, z: 0, level: 1 },
    world: {
      lairs: [], secretLairs: [], caveAt: () => 1,
      solid: (_x: number, y: number) => y < 12,
      isWater: () => false,
    },
    findSpot: () => spot,
    protectedAt: () => false,
    canSpawnAt,
  } as unknown as Stage);
  t.after(() => horde.dispose());
  horde.spawnWild(true);
  assert.equal(canSpawnAt.mock.callCount(), 1);
  assert.equal(horde.wildCount(), 0);
});

test("a desmontagem da bancada não perde madeira quando a pilha já está cheia", (t) => {
  const { works, save } = field();
  t.after(() => works.dispose());
  assert.ok(works.claim().ok);
  assert.ok(works.craft("c_bancada").ok);
  give(save, "b:madeira", STACK);
  assert.ok(works.takeStation("bancada").ok);
  assert.equal(countOf(save, "b:madeira"), STACK + 10);
  assert.ok(works.craft("c_bancada").ok);
  assert.equal(countOf(save, "b:madeira"), STACK);
  assert.ok(works.abandon().ok);
  assert.equal(countOf(save, "b:madeira"), STACK + 10);
});

test("recolher uma estação escolhe a peça mais próxima no mesmo andar", (t) => {
  const { works, save } = field();
  t.after(() => works.dispose());
  const otherFloor = { kind: "bancada" as const, x: 520, y: 52, z: 530 };
  const far = { kind: "bancada" as const, x: 523, y: 64, z: 530 };
  const near = { kind: "bancada" as const, x: 521, y: 64, z: 530 };
  save.gear.stations.push(otherFloor, far, near);
  assert.ok(works.takeStation("bancada").ok);
  assert.deepEqual(save.gear.stations, [otherFloor, far]);
  assert.ok(works.takeStation("bancada").ok);
  assert.equal(works.takeStation("bancada").ok, false);
});

test("a mesa de encantar usa as estantes da sala atual", (t) => {
  const { works, save, world } = field();
  t.after(() => works.dispose());
  save.gear.stations.push({ kind: "mesa", x: 520, y: 52, z: 530 }, { kind: "mesa", x: 521, y: 64, z: 530 });
  t.mock.method(world, "cell", (x: number, y: number, z: number) => y === 64 && z === 529 && x >= 519 && x <= 522 ? M.SHELF : M.AIR);
  assert.equal(works.shelves(), 4);
  save.gear.tools.picareta = 1;
  save.gear.charms.picareta.presteza = 1;
  give(save, "b:ametista", 4);
  give(save, "barra_ouro", 2);
  assert.ok(works.enchant("presteza", "picareta").ok);
  assert.equal(save.gear.charms.picareta.presteza, 2);
});

test("permite recolher obra antiga na borda ampliada sem liberar o piso do covil", (t) => {
  const { works, world, player } = field();
  t.after(() => works.dispose());
  const lair = world.lairs[0];
  const x = lair.x + 19, z = lair.z, y = world.standY(x, z)!;
  Object.assign(player, { x: x + 1.5, y, z: z + 0.5 });
  assert.equal(world.guard(x, z, y), "Covil");
  world.loadEdits([{ k: cellKey(x, y, z), t: blockIndex("terra") }], []);
  assert.ok(works.may("dig", x, y, z).ok);
  assert.equal(world.breakCell(x, y, z), blockIndex("terra"));
  assert.equal(world.breakCell(x, y - 1, z), null);
  assert.equal(works.may("dig", x, y - 1, z).ok, false);
  assert.equal(works.may("place", x, y + 1, z).ok, false);
});
