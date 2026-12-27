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

test("toque ou arraste move, troca e libera sem consumir estoque nem repor uma vaga manual", async () => {
  const { clearSlot } = await import("./hotbar.ts");
  const bag = BLOCKS.map((_, i) => i < 3 ? [24, 16, 12][i] : 0);
  const initial = bag.slice();
  const start = quickSlots(bag);
  const moved = bindSlot(start, 0, 8);
  assert.equal(moved[8], 0);
  assert.equal(moved[0], -1);
  const swapped = bindSlot(moved, 2, 8);
  assert.equal(swapped[8], 2);
  assert.equal(swapped[2], 0);
  const removed = clearSlot(swapped, 8);
  const restored = quickSlots(bag, JSON.parse(JSON.stringify(removed)));
  assert.deepEqual(restored, removed);
  assert.ok(!restored.includes(2));
  assert.equal(buildBar(bag, 0, restored).visible[8], -1);
  assert.ok(buildBar(bag, 0, restored).all.includes(2), "material continua acessível nas páginas");
  assert.equal(bindSlot(restored, 2, 8)[8], 2);
  assert.deepEqual(clearSlot(restored, 9), restored);
  assert.deepEqual(clearSlot(restored, -1), restored);
  assert.deepEqual(clearSlot(restored, 8), restored);
  assert.deepEqual(bag, initial);
});

test("trocar um dos nove atalhos por uma pilha da segunda página traz a seleção para a primeira", () => {
  const bag = BLOCKS.map(() => 1);
  const slots = quickSlots(bag);
  const changed = bindSlot(slots, 12, 4);
  const hud = buildBar(bag, 12, changed);
  assert.equal(hud.visible[4], 12);
  assert.equal(hud.page, 0);
  assert.ok(hud.all.includes(slots[4]));
  assert.equal(new Set(hud.all).size, BLOCKS.length);
});

test("um atalho de balde continua disponível após despejar a última unidade", async () => {
  const { clearSlot } = await import("./hotbar.ts");
  const bag = BLOCKS.map(() => 0);
  const slots = quickSlots(bag);
  const clear = clearSlot(slots, slots.indexOf(WATER_BLOCK));
  const refilled = bindSlot(quickSlots(bag, clear), WATER_BLOCK, 7);
  assert.equal(buildBar(bag, WATER_BLOCK, refilled).visible[7], WATER_BLOCK);
  assert.equal(bag[WATER_BLOCK], 0);
  assert.equal(adjacentSlot(refilled, LAVA_BLOCK, 1), WATER_BLOCK);
});
