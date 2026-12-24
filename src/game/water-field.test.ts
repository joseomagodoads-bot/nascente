import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

// O atalho "@/" só existe no empacotador; aqui ele vira o caminho de verdade.
registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { World, WATER, cellKey, chunkId } = await import("./world.ts");
const { WaterField, SURFACE } = await import("./water.ts");
const { meshLowerWater } = await import("./mesher.ts");

function depthAt(field: InstanceType<typeof WaterField>, x: number, z: number) {
  const side = field.texture.image.width;
  return field.cells[(x & (side - 1)) + (z & (side - 1)) * side];
}

test("o espelho acompanha o rio, o buraco seco e o canal que atravessa a borda de dois pedaços", () => {
  const world = new World(9);
  const field = new WaterField();
  const x = -513, z = -233, y = WATER - 1;
  const left = chunkId(x >> 4, z >> 4);
  const right = chunkId((x + 1) >> 4, z >> 4);
  const near = new Map([[left, true], [right, true]]);
  assert.equal(world.isWater(x - 1, y, z), true);
  assert.notEqual(world.breakCell(x + 1, y, z), null);
  assert.equal(world.isWater(x + 1, y, z), false);
  field.sync(world, near);
  assert.equal(depthAt(field, x - 1, z), 1);
  assert.equal(depthAt(field, x + 1, z), 0);
  assert.equal(field.sync(world, near), false);

  assert.notEqual(world.breakCell(x, y, z), null);
  assert.equal(world.isWater(x + 1, y, z), true);
  field.sync(world, near);
  assert.equal(depthAt(field, x, z), 1);
  assert.equal(depthAt(field, x + 1, z), 1);
  assert.equal(world.placeCell(x, y, z, 0), true);
  field.sync(world, near);
  assert.equal(depthAt(field, x, z), 0);
  assert.equal(depthAt(field, x + 1, z), 0);

  assert.notEqual(world.breakCell(x, y, z), null);
  field.sync(world, near);
  assert.equal(depthAt(field, x + 1, z), 1);
  near.delete(right);
  field.touch(right);
  field.sync(world, near);
  assert.equal(depthAt(field, x + 1, z), 0);
  near.set(right, true);
  field.touch(right);
  field.sync(world, near);
  assert.equal(depthAt(field, x + 1, z), 1);
});

test("o campo de água não gera pedaços distantes e não atravessa pisos", () => {
  const world = new World(9);
  const field = new WaterField();
  const x = -514, z = -233;
  const near = new Map([[chunkId(x >> 4, z >> 4), true], [chunkId(950, 823), true]]);
  world.chunk(x >> 4, z >> 4);
  field.sync(world, near);
  assert.equal(world.activeChunks, 1);
  assert.equal(depthAt(field, x, z), 1);
  assert.notEqual(world.breakCell(x, WATER - 2, z), null);
  field.sync(world, near);
  assert.equal(depthAt(field, x, z), 2);
  assert.equal(world.placeCell(x, WATER - 2, z, 0), true);
  field.sync(world, near);
  assert.equal(depthAt(field, x, z), 1);
});

test("a água baixa de uma galeria só cria faces no topo exposto", () => {
  const x = 20, y = WATER - 4, z = 13;
  const near = new Map([[chunkId(x >> 4, z >> 4), true]]);
  const world = new World(9);
  const flooded = new Set([cellKey(x, y, z), cellKey(x, y - 1, z), cellKey(x + 1, y, z), cellKey(x + 2, WATER - 1, z)]);
  Object.defineProperty(world, "flooded", { value: flooded });
  world.has = () => true;
  world.solid = (a, b) => a === x + 1 && b === y + 1;
  world.isWater = (a, b, c) => flooded.has(cellKey(a, b, c));
  const pos = meshLowerWater(world, near);
  assert.equal(pos.length, 18);
  for (let i = 1; i < pos.length; i += 3) assert.ok(Math.abs(pos[i] - (SURFACE - 3)) < 1e-5);
  near.clear();
  assert.equal(meshLowerWater(world, near).length, 0);
});
