import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { BLOCKS, WATER_BLOCK, LAVA_BLOCK, blockIndex } = await import("./content.ts");
const { quickSlots, bindSlot, adjacentSlot, buildBar, carefulStep, repeatable } = await import("./hotbar.ts");

test("a barra mantém a tecla ao gastar o último bloco, adquirir material ou recarregar", () => {
  const bag = BLOCKS.map((_, i) => i < 3 ? 2 : 0);
  const start = quickSlots(bag);
  assert.deepEqual(start.slice(0,5), [0, 1, 2, WATER_BLOCK, LAVA_BLOCK]);
  bag[0] = 0;
  bag[7] = 2;
  const next = quickSlots(bag, JSON.parse(JSON.stringify(start)));
  assert.deepEqual(next.slice(0, 6), [0, 1, 2, WATER_BLOCK, LAVA_BLOCK, 7]);
  assert.equal(adjacentSlot(next, 7, 1), 0);
  assert.equal(adjacentSlot(next, 0, -1), 7);
  const swapped = bindSlot(next, 1, 2);
  assert.deepEqual(swapped.slice(0, 3), [0, 2, 1]);
  assert.deepEqual(quickSlots(bag, swapped), swapped);
  assert.deepEqual(bindSlot(next, 2, -1), next);
  assert.deepEqual(quickSlots(bag, [1, 1, 999, NaN, -4]).slice(0, 4), [1, 2, 7, WATER_BLOCK]);
});

test("a roda e a troca de página alcançam todos os materiais e voltam ao início", () => {
  const bag = BLOCKS.map(() => 1);
  const slots = bindSlot(quickSlots(bag), 22, 2);
  const { all, pages } = buildBar(bag, 22, slots);
  assert.equal(new Set(all).size, BLOCKS.length);
  assert.equal(all.length, BLOCKS.length);
  let i = all[0];
  for (const b of all) {
    assert.equal(i, b);
    assert.ok(buildBar(bag, i, slots).visible.includes(b));
    i = adjacentSlot(all, i, 1);
  }
  assert.equal(i, all[0]);
  assert.equal(adjacentSlot(all, i, 1, true), all[9]);
  assert.equal(adjacentSlot(all, i, -1, true), all[(pages - 1) * 9]);
  assert.equal(repeatable(0), true);
  for (const b of [LAVA_BLOCK, WATER_BLOCK, blockIndex("sementes")]) assert.equal(repeatable(b), false);
});

test("andar junto à borda bloqueia o vão e deixa deslizar na direção segura", () => {
  assert.deepEqual(carefulStep(.93, 0, .1, -.1, x => x < 1), { dx: 0, dz: -.1 });
  assert.deepEqual(carefulStep(-1.05, 0, .1, .1, (x, z) => x < -1 || z <= 0), { dx: .1, dz: 0 });
});
