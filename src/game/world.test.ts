import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

// O atalho "@/" só existe no empacotador; aqui ele vira o caminho de verdade.
registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { World, WORLD, MAX_Y, WATER, cellAt, cellKey, chunkId, chunkX, chunkZ, rekey } = await import("./world.ts");
const { work } = await import("./forge.ts");

const FAR = [[-40, -7], [131, -52], [-3000, 4100], [21000, -21000]];

test("número de célula e de pedaço vai e volta, também no negativo", () => {
  for (const [x, y, z] of [[0, 0, 0], [-1, 5, -1], [-499_000, 143, 499_000], [1023, 60, 7]]) assert.deepEqual(cellAt(cellKey(x, y, z)), [x, y, z]);
  for (const [x, z] of [[0, 0], [-1, -1], [31_000, -31_000]]) assert.deepEqual([chunkX(chunkId(x, z)), chunkZ(chunkId(x, z))], [x, z]);
  const old = 700 + 300 * WORLD + 64 * WORLD * WORLD;
  assert.deepEqual(cellAt(rekey(old)), [700, 64, 300]);
});

test("o mundo é igual não importa a ordem em que se anda", () => {
  const a = new World(77);
  const b = new World(77);
  for (const [x, z] of FAR) a.chunk(x, z);
  for (const [x, z] of [...FAR].reverse()) {
    b.chunk(x + 1, z);
    assert.deepEqual(Buffer.from(b.chunk(x, z).vox), Buffer.from(a.chunk(x, z).vox), `${x},${z}`);
  }
});

test("fora do continente há chão, biomas variados e água funda", () => {
  const w = new World(1234);
  const seen = new Set<string>();
  let deep = 0;
  for (let i = 0; i < 1600; i++) {
    const x = -6000 + (i % 40) * 300;
    const z = -6000 + Math.floor(i / 40) * 300;
    const h = w.heightAt(x, z);
    assert.ok(h > 3 && h < MAX_Y - 20);
    if (h < WATER - 4) deep++;
    seen.add(w.biomeId(x, z));
  }
  assert.equal(seen.size, 7);
  assert.ok(deep > 40 && deep < 500, `água funda em ${deep} de 1600`);
});

test("obra longe do centro fica, some da memória e volta", () => {
  const w = new World(5);
  const [x, z] = [-2405, 3310];
  const y = w.standY(x, z);
  assert.ok(y !== null);
  assert.ok(w.placeCell(x, y, z, 2));
  assert.ok(w.breakCell(x, y - 1, z) !== null);
  w.forget(0, 0, 4);
  assert.equal(w.has(x, z), false);
  assert.equal(w.solid(x, y, z), true);
  assert.equal(w.solid(x, y - 1, z), false);
  const again = new World(5);
  const e = w.exportEdits();
  again.loadEdits(e.placed, e.carved);
  assert.equal(again.cell(x, y, z), w.cell(x, y, z));
  assert.deepEqual(w.restore(x, z, 3), [2]);
  assert.equal(w.solid(x, y, z), false);
  assert.equal(w.solid(x, y - 1, z), true);
});

test("a cópia do mundo que recebe as mudanças monta a mesma malha", () => {
  const main = new World(9);
  const twin = new World(9);
  const [cx, cz] = [-30, 12];
  twin.chunk(cx, cz);
  main.onEdit = (e) => twin.apply(e);
  const x = cx * 16 + 4;
  const z = cz * 16 + 4;
  const y = main.standY(x, z)!;
  main.placeCell(x, y, z, 1);
  main.breakCell(x + 1, main.groundColumn(x + 1, z) - 1, z);
  const job = { t: "near", x: cx, z: cz, lush: 1 } as const;
  const [a, b] = [work(main, job), work(twin, job)];
  assert.deepEqual(a.meshes!.solid, b.meshes!.solid);
  assert.ok(a.meshes!.solid!.pos.every((v) => v > -2 && v < 160), "posições contam a partir do pedaço");
});
