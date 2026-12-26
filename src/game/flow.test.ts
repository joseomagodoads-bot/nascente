import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { Scene } from "three";
import type { SkyUniforms } from "./atmosphere";
import type { World as WorldType } from "./world";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { cellKey, LIMIT, MIN_Y, MAX_Y, World, WATER } = await import("./world.ts");
const { Flow, MAX_SPRINGS, pour } = await import("./flow.ts");

type Out = Parameters<typeof pour>[4];
type Point = { x: number; y: number; z: number };

function canal(springs: Point[] = [], saved: number[] = []) {
  const wall = new Set<number>();
  const sea = new Set<number>();
  const world = {
    changes: 0,
    has: (x: number, _z: number) => x < 100,
    solid: (x: number, y: number, z: number) => y <= 10 || z !== 0 || wall.has(cellKey(x, y, z)),
    isWater: (x: number, y: number, z: number) => sea.has(cellKey(x, y, z)),
    springsNear: () => springs,
  };
  const flow = new Flow(world as unknown as WorldType, new Scene(), {} as SkyUniforms, {}, saved);
  let time = 0;
  const tick = (dt = 0) => flow.update(0, 0, (time += dt), dt);
  return { flow, world, wall, sea, tick };
}

test("água prefere a queda a quatro passos, mesmo contornando uma parede", () => {
  const out: Out = new Map();
  const open = (x: number, y: number, z: number) =>
    y === 11 ? z >= 0 && !(x === 1 && z === 0) : x === 2 && z === 0 && y > 5;
  assert.ok(pour({ open, sea: () => false }, 0, 11, 0, out));
  assert.equal(out.get(cellKey(2, 11, 0))?.level, 4);
  assert.ok(out.get(cellKey(2, 6, 0))?.fall);
  assert.ok(!out.has(cellKey(-1, 11, 0)));
  assert.ok(!out.has(cellKey(1, 11, 0)));
});

test("a busca por quedas preserva rotas empatadas e não passa por cantos fechados", () => {
  const out: Out = new Map();
  const open = (x: number, y: number, z: number) =>
    y === 11 ? !(x === -1 && z === 0) && !(z === -1 && x === 0)
      : (x === 1 && z === 1 || x === -1 && z === -1) && y === 10;
  pour({ open, sea: () => false }, 0, 11, 0, out);
  assert.ok(out.has(cellKey(1, 11, 0)) && out.has(cellKey(0, 11, 1)));
  assert.ok(out.has(cellKey(1, 10, 1)));
  assert.ok(!out.has(cellKey(-1, 10, -1)));
});

test("não duplica água nem aceita coordenadas inválidas ou nascente já ocupada", (t) => {
  const { flow, sea, tick } = canal([{ x: 20, y: 11, z: 0 }]);
  t.after(() => flow.dispose());
  sea.add(cellKey(9, 11, 0));
  for (const x of [NaN, 1.5, LIMIT, -LIMIT, 101, 9, 20]) assert.equal(flow.add(x, 11, 0), false);
  for (const y of [NaN, 0, 10, 12.5, MAX_Y]) assert.equal(flow.add(0, y, 0), false);
  assert.ok(flow.add(0, 11, 0));
  assert.equal(flow.add(0, 11, 0), false);
  assert.equal(flow.source(0, 11, 0), "player");
  assert.equal(flow.source(0.5, 11, 0), null);
  tick();
  tick(0.2);
  assert.equal(flow.add(1, 11, 0), false);
  assert.equal(flow.source(1, 11, 0), null);
  assert.equal(flow.source(20, 11, 0), "natural");
  assert.equal(flow.take(20, 11, 0), false);
  assert.equal(flow.mine.size, 1);
});

test("o limite de nascentes vale também ao carregar a partida", (t) => {
  const keys = Array.from({ length: MAX_SPRINGS + 1 }, (_, i) => cellKey(i, 11, 0));
  const { flow } = canal([], [NaN, cellKey(1, MAX_Y, 0), ...keys]);
  t.after(() => flow.dispose());
  assert.deepEqual([...flow.mine], keys.slice(0, MAX_SPRINGS));
  assert.equal(flow.add(80, 11, 0), false);
});

test("queda avança antes da poça, mantém uma coluna contínua e só respinga ao chegar", (t) => {
  const { flow, tick } = canal();
  t.after(() => flow.dispose());
  tick();
  assert.ok(flow.add(0, 14, 0));
  tick(0.01);
  assert.equal(flow.look(0, 14, 0)?.level, 8);
  assert.equal(flow.look(0, 13, 0), null);
  tick(0.1);
  assert.equal(flow.look(0, 13, 0)?.fall, true);
  assert.equal(flow.source(0, 13, 0), null);
  assert.equal(flow.take(0, 13, 0), false);
  assert.equal(flow.feet.length, 0);
  assert.equal(flow.surfaceAt(0.5, 13.9, 0.2), 14.86);
  tick(0.15);
  assert.equal(flow.feet.length, 1);
  assert.equal(flow.surfaceAt(0, 11, 0), 14.86);
  assert.equal(flow.surfaceAt(1, 11, 0), null);
  tick(0.17);
  assert.equal(flow.look(1, 11, 0)?.level, 7);
  assert.equal(flow.surfaceAt(1, 11, 0), 11 + 0.86 * 7 / 8);
});

test("uma borda ainda sem mapa não teletransporta a água de outra nascente", (t) => {
  const { flow, tick } = canal([{ x: 50, y: 11, z: 0 }, { x: 101, y: 11, z: 0 }]);
  t.after(() => flow.dispose());
  tick();
  assert.ok(flow.add(0, 11, 0));
  tick(0.01);
  assert.ok(flow.look(0, 11, 0));
  assert.equal(flow.look(1, 11, 0), null);
  tick(0.17);
  assert.ok(flow.look(1, 11, 0));
  assert.equal(flow.look(2, 11, 0), null);
});

test("a barragem interrompe o canal, e reabri-la faz a água avançar a partir da comporta", (t) => {
  const { flow, wall, world, tick } = canal([{ x: 0, y: 11, z: 0 }]);
  t.after(() => flow.dispose());
  tick();
  assert.ok(flow.look(7, 11, 0));
  wall.add(cellKey(4, 11, 0));
  world.changes++;
  tick(0.01);
  assert.equal(flow.look(4, 11, 0), null);
  tick(2);
  assert.equal(flow.look(5, 11, 0), null);
  assert.ok(flow.look(3, 11, 0));
  wall.clear();
  world.changes++;
  tick(0.01);
  assert.equal(flow.look(4, 11, 0), null);
  tick(0.17);
  assert.ok(flow.look(4, 11, 0));
  assert.equal(flow.look(5, 11, 0), null);
  tick(1);
  assert.ok(flow.look(7, 11, 0));
});

test("recolher a nascente corta a alimentação e a água restante escoa aos poucos", (t) => {
  const { flow, tick } = canal();
  t.after(() => flow.dispose());
  assert.ok(flow.add(0, 11, 0));
  tick();
  tick(2);
  assert.ok(flow.take(0, 11, 0));
  assert.equal(flow.take(0, 11, 0), false);
  tick(0.01);
  assert.equal(flow.source(0, 11, 0), null);
  assert.equal(flow.look(0, 11, 0), null);
  assert.ok(flow.look(6, 11, 0));
  tick(0.2);
  assert.equal(flow.look(1, 11, 0), null);
  assert.ok(flow.look(6, 11, 0));
  tick(2);
  assert.equal(flow.look(6, 11, 0), null);
  assert.equal(flow.mesh.visible, false);
});

test("no mundo real, cavar sob a nascente cria uma queda, tampar a interrompe e recolher seca a margem", (t) => {
  const world = new World(9);
  const x = 607, z = 700;
  for (let cx = -1; cx <= 1; cx++) for (let cz = -1; cz <= 1; cz++) {
    world.chunk((x >> 4) + cx, (z >> 4) + cz);
  }
  const y = world.groundColumn(x, z);
  assert.ok(y > WATER && !world.guarded(x, z) && !world.isWater(x, y, z));
  assert.ok(world.solid(x, y - 1, z));
  const flow = new Flow(world, new Scene(), {} as SkyUniforms, {});
  t.after(() => flow.dispose());
  let time = 0;
  const tick = (dt: number) => flow.update(x, z, (time += dt), dt);
  tick(0);
  assert.equal(flow.look(x, y, z), null);
  assert.equal(flow.add(x, y - 1, z), false);
  assert.ok(flow.add(x, y, z));
  tick(0.01);
  tick(2);
  assert.equal(flow.source(x, y, z), "player");
  assert.equal(flow.look(x, y - 1, z), null);
  const block = world.breakCell(x, y - 1, z);
  assert.notEqual(block, null);
  tick(0.01);
  tick(0.1);
  assert.equal(flow.look(x, y - 1, z)?.fall, true);
  assert.equal(flow.surfaceAt(x, y - 1, z), y + 0.86);
  assert.ok(world.placeCell(x, y - 1, z, block!));
  tick(0.01);
  assert.equal(flow.look(x, y - 1, z), null);
  tick(2);
  assert.ok(flow.look(x + 1, y, z));
  assert.ok(flow.take(x, y, z));
  tick(0.01);
  assert.equal(flow.look(x, y, z), null);
  assert.ok(flow.look(x + 1, y, z));
  tick(2);
  assert.equal(flow.look(x + 1, y, z), null);
  assert.equal(flow.mine.size, 0);
  assert.equal(world.isWater(x, y, z), false);
});

test("um fluxo atravessa o nível zero e some no vazio sem formar poça flutuante", () => {
  const out: Out = new Map();
  const shaft = { open: () => true, sea: () => false };
  assert.ok(pour(shaft, 7, 2, 4, out));
  assert.equal(out.size, 3 - MIN_Y);
  for (const y of [1, 0, -1, -123, MIN_Y]) assert(out.get(cellKey(7, y, 4))?.fall);
  assert(!out.has(cellKey(7, MIN_Y - 1, 4)));
  assert(!out.has(cellKey(8, MIN_Y, 4)));
});
