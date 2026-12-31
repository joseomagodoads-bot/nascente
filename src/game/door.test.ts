import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { World, cellKey } = await import("./world.ts");
const { M } = await import("./blocks.ts");
const { SITES } = await import("./structures.ts");
const { isDoor, doorTop, doorOpen, doorAlongZ } = await import("./door.ts");
const { blockIndex, rollSoul } = await import("./content.ts");
const { countOf, makeBatch } = await import("./gear.ts");
const { blankGrid, recognize, put } = await import("./patterns.ts");
const { freshSave, loadSave, writeSave } = await import("./save.ts");
const door = blockIndex("porta");
const x = -609, y = -1, z = -705;

function tunnel() {
  const w = new World(9);
  for (let dx = 0; dx <= 1; dx++) for (let dz = 0; dz <= 1; dz++)
    for (let h = 0; h < 3; h++) w.breakCell(x + dx, y + h, z + dz);
  return w;
}

test("seis madeiras em duas colunas fabricam uma porta e não uma estante", () => {
  let grid = blankGrid();
  for (const i of [0,1,3,4,6,7]) grid = put(grid, i, "b:madeira");
  const recipe = recognize(grid)!;
  assert.equal(recipe.id, "b_porta");
  const save = freshSave(9, rollSoul(), x, y, z);
  save.bag[blockIndex("madeira")] = 6;
  assert.equal(makeBatch(save, recipe, 1), 1);
  assert.equal(countOf(save, "b:madeira"), 0);
  assert.equal(countOf(save, "b:porta"), 1);
});

test("a porta exige apoio e espaço, ocupa o vão mesmo aberta e devolve apenas um item", () => {
  const w = tunnel();
  assert.equal(w.placeCell(x, y + 1, z, door), false);
  assert.ok(w.placeCell(x, y + 1, z, blockIndex("terra")));
  assert.equal(w.placeCell(x, y, z, door), false);
  assert.equal(w.cell(x, y, z), M.AIR);
  w.breakCell(x, y + 1, z);
  assert.ok(w.placeCell(x, y, z, door));
  assert.ok(doorTop(w.cell(x, y + 1, z)));
  assert.ok(w.solid(x, y, z) && w.wall(x, y + 1, z));
  assert.equal(w.breakCell(x, y - 1, z), null);
  assert.equal(w.toggleDoor(x, y + 1, z).length, 1);
  assert.ok(!w.solid(x, y, z) && !w.wall(x, y + 1, z));
  assert.equal(w.placeCell(x, y, z, blockIndex("terra")), false);
  assert.equal(w.toggleDoor(x, y, z, () => true).length, 0);
  assert.ok(doorOpen(w.cell(x, y, z)));
  assert.equal(w.breakCell(x, y + 1, z), door);
  assert.equal(w.breakCell(x, y, z), null);
  assert.equal(w.placed.size, 0);
  assert.deepEqual(w.exportEdits().doors, []);
});

test("uma porta dupla atravessa pedaços e y=0, sincroniza o worker e sobrevive à recarga", () => {
  const w = tunnel(), worker = tunnel();
  w.onEdit = e => worker.apply(e);
  for (const a of [z, z + 1]) assert.ok(w.placeCell(x, y, a, door, false, true));
  assert.equal(w.toggleDoor(x, y, z + 1).length, 2);
  const edits = w.exportEdits();
  assert.equal(edits.placed.length, 2);
  assert.equal(edits.doors.length, 2);
  const storage = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k,v),
  }});
  const save = freshSave(9, rollSoul(), x, y, z);
  Object.assign(save, edits);
  assert.ok(writeSave(save));
  const loaded = loadSave()!;
  const copy = new World(9);
  copy.loadEdits(loaded.placed, loaded.carved, loaded.flooded, loaded.doors);
  for (const a of [z,z+1]) for (const h of [y, y+1]) {
    const m = w.cell(x, h, a);
    assert.ok(doorOpen(m) && doorAlongZ(m));
    assert.equal(worker.cell(x, h, a), m);
    assert.equal(copy.cell(x, h, a), m);
    assert.ok(copy.placed.has(cellKey(x,h,a)));
  }
  assert.equal(copy.toggleDoor(x,y,z, c => c.z === z + 1).length, 0);
  assert.equal(copy.toggleDoor(x,y,z).length, 2);
  assert.deepEqual(copy.restore(x,z,2), [door,door]);
  assert.equal(copy.placed.size, 0);
  assert.deepEqual(copy.exportEdits().doors, []);
});

test("a porta de Valdória abre e fecha sem conceder permissão de demolição", () => {
  const site = SITES[0], city = site.build();
  const w = new World(9);
  for (let dz = -city.r; dz <= city.r; dz++) for (let dx = -city.r; dx <= city.r; dx++) {
    if (!isDoor(city.at(dx, 1, dz))) continue;
    const x = site.x + dx, y = site.y + 1, z = site.z + dz;
    assert.equal(w.breakCell(x,y,z), null);
    assert.equal(w.toggleDoor(x,y,z).length,2);
    assert.equal(w.placed.size,0);
    const copy = new World(9), e = w.exportEdits();
    copy.loadEdits(e.placed, e.carved, e.flooded, e.doors);
    assert.ok(doorOpen(copy.cell(x,y,z)));
    assert.equal(copy.breakCell(x,y,z), null);
    assert.equal(copy.toggleDoor(x,y+1,z).length,2);
    assert.ok(copy.solid(x,y,z));
    assert.equal(copy.exportEdits().doors.length,0);
    return;
  }
  assert.fail("A cidade precisa ter casas com portas.");
});
