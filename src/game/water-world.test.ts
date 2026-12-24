import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { World, WATER, WATER_GAP, cellKey } = await import("./world.ts");
const { blockIndex } = await import("./content.ts");

// Margem real. O canal parte de x=335 e atravessa a divisa de dois pedaços.
const seed = 339;
const x = 335, z = -116, y = WATER - 1;
const stone = blockIndex("pedra");
const surface = WATER - WATER_GAP;
function channel() {
  const w = new World(seed, true);
  assert.equal(w.waterSurface(x - 1, y, z), surface);
  for (let i = 10; i > 0; i--) assert.notEqual(w.breakCell(x + i, y, z), null);
  assert.equal(w.waterSurface(x + 10, y, z), null);
  assert.notEqual(w.breakCell(x, y, z), null);
  assert.equal(w.flooded.size, 11);
  return w;
}

test("barragem seca o trecho do outro pedaço e reabrir a entrada o inunda novamente", () => {
  const w = channel();
  const copy = new World(seed, true);
  const edits = w.exportEdits();
  copy.loadEdits(edits.placed, edits.carved);
  w.onEdit = edit => copy.apply(edit);
  for (const dam of [x, x - 1]) {
    assert.ok(w.placeCell(dam, y, z, stone));
    for (const world of [w, copy]) {
      assert.equal(world.waterSurface(dam, y, z), null);
      assert.equal(world.isWater(x + 10, y, z), false);
      assert.equal(world.flooded.size, 0);
    }
    assert.equal(w.breakCell(dam, y, z), stone);
    for (const world of [w, copy]) {
      assert.equal(world.waterSurface(x + 10, y, z), surface);
      assert.equal(world.flooded.size, 11);
    }
  }
});

test("restaurar a margem e derrubar areia também interrompem a ligação", () => {
  const w = channel();
  const dam = x + 4;
  w.restore(dam, z, 0);
  assert.ok(w.solid(dam, y, z));
  assert.equal(w.flooded.size, 4);
  assert.equal(w.isWater(dam - 1, y, z), true);
  assert.equal(w.isWater(dam + 1, y, z), false);
  assert.notEqual(w.breakCell(dam, y, z), null);
  assert.notEqual(w.breakCell(dam, y + 1, z), null);
  assert.ok(w.placeCell(dam, y, z, stone));
  assert.ok(w.placeCell(dam, y + 1, z, blockIndex("areia")));
  assert.equal(w.breakCell(dam, y, z), stone);
  assert.equal(w.flooded.size, 11);
  assert.equal(w.settle(dam, y, z, () => false).length, 2);
  assert.equal(w.flooded.size, 4);
  assert.equal(w.waterSurface(x + 10, y, z), null);
});

test("a profundidade considera desvios sob blocos e respeita o teto de cada coluna", () => {
  const w = channel();
  for (let i = 3; i <= 5; i++) assert.notEqual(w.breakCell(x + i, y - 1, z), null);
  assert.equal(w.waterSurface(x + 4.5, y - 0.5, z + 0.5), surface);
  assert.equal(w.floorY(x + 4, z, y), y);
  assert.equal(w.floorY(x + 4, z, y, true), y - 1);
  assert.ok(w.placeCell(x + 4, y, z, stone));
  assert.equal(w.waterSurface(x + 4, y, z), null);
  assert.equal(w.waterSurface(x + 4, y - 1, z), surface - 1);
  assert.equal(w.waterSurface(x + 10, y, z), surface);
  assert.ok(w.placeCell(x + 4, y - 1, z, stone));
  assert.equal(w.waterSurface(x + 10, y, z), null);
});

test("carga repara água antiga bloqueada e recupera canais de partidas sem flooded", () => {
  const w = channel();
  const stale = [...w.flooded];
  assert.ok(w.placeCell(x + 4, y, z, stone));
  const saved = w.exportEdits();
  assert.equal(saved.flooded.length, 4);
  const copy = new World(seed, true);
  copy.loadEdits(saved.placed, saved.carved, stale);
  assert.deepEqual(copy.flooded, w.flooded);
  assert.equal(copy.waterSurface(x + 10, y, z), null);
  assert.equal(copy.breakCell(x + 4, y, z), stone);
  assert.equal(copy.flooded.size, 11);
  copy.loadEdits([], saved.carved);
  assert.equal(copy.waterSurface(x + 10, y, z), surface);
  assert.equal(copy.flooded.size, 11);
  copy.loadEdits([], []);
  assert.equal(copy.flooded.size, 0);
  assert.equal(copy.waterSurface(x, y, z), null);
});

test("um túnel longo ligado à margem inunda até a última célula e drena por inteiro", () => {
  const w = new World(seed, true);
  const shaft = Array.from({length: y - 20}, (_, i) => cellKey(x, y - i, z));
  const tunnel = Array.from({length: 3100}, (_, i) => cellKey(x + i, 20, z));
  w.loadEdits([], [...shaft, ...tunnel]);
  assert.equal(w.flooded.size, shaft.length + tunnel.length);
  assert.equal(w.waterSurface(x + 3099, 20, z), 21 - WATER_GAP);
  assert.ok(w.placeCell(x, y, z, stone));
  assert.equal(w.flooded.size, 0);
});
