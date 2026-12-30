import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { World, cellKey } = await import("./world.ts");
const { M, DEFS, PLACED, TEX, TEX_COUNT } = await import("./blocks.ts");
const { BLOCKS, LAVA_BLOCK, WATER_BLOCK, blockIndex, shelf, shelfPage } = await import("./content.ts");
const { RECIPES, itemDef } = await import("./gear.ts");
const { pour } = await import("./flow.ts");

type Out = Parameters<typeof pour>[4];
/** Chão liso em y = 0, com paredes e furos à escolha. */
function bed(solid: (x: number, y: number, z: number) => boolean) {
  return { open: (x: number, y: number, z: number) => !solid(x, y, z), sea: () => false };
}

/** Um chão seco onde a obra é livre. */
function yard() {
  const w = new World(9);
  for (let x = 600; ; x += 7) {
    const z = 700;
    w.chunk(x >> 4, z >> 4);
    let g = 143;
    while (!w.solid(x, g - 1, z)) g--;
    if (!w.guarded(x, z) && g < 90 && !w.isWater(x, g, z)) return { w, x, g, z };
  }
}

test("todo bloco da mochila tem célula, e quebrar devolve o mesmo bloco", () => {
  assert.equal(PLACED.length, BLOCKS.length);
  assert.equal(WATER_BLOCK, 44);
  assert.equal(LAVA_BLOCK, 45);
  assert.equal(PLACED[WATER_BLOCK], M.AIR);
  assert.equal(PLACED[LAVA_BLOCK], M.AIR);
  const { w, x, g, z } = yard();
  PLACED.forEach((_m, i) => {
    if (!_m || _m === M.SEED) {
      assert.equal(w.placeCell(x, g, z, i), false, BLOCKS[i].id);
      return;
    }
    assert.ok(w.placeCell(x, g, z, i), BLOCKS[i].id);
    assert.equal(w.breakCell(x, g, z), i, BLOCKS[i].id);
  });
  assert.equal(new Set(BLOCKS.map((b) => b.id)).size, BLOCKS.length);
  for (const id of ["terra", "cascalho", "vidro"] as const) assert.ok(blockIndex(id) >= 0, id);
});

test("toda receita usa e produz coisas que existem", () => {
  for (const r of RECIPES.filter((r) => r.tab === "blocos")) for (const [id] of r.cost) assert.ok(itemDef(id), id);
});

test("os cinco materiais das ruínas não ocupam espaço na mochila nem nas tabelas de edição", () => {
  const ruins = [M.CHARBRICK, M.BONESTONE, M.BLIGHT, M.RIFT, M.CINDERLOG];
  assert.equal(new Set(ruins).size, 5);
  assert.equal(M.DARKPANEL, 154);
  assert.equal(TEX.panel, 98);
  assert.equal(new Set(Object.values(TEX)).size, TEX_COUNT);
  assert.ok(TEX_COUNT <= 256 && DEFS.length <= 255, "um byte por camada e célula, 255 reservado para escavação");
  for (const id of ruins) {
    const def = DEFS[id];
    assert.ok(def && !def.clear && !def.loose && !def.ore && !def.light);
    assert.ok(!PLACED.some((m) => m === id));
  }
  assert.equal(DEFS[M.CINDERLOG].top, TEX.cinderEnd);
  assert.equal(DEFS[M.CINDERLOG].side, TEX.cinderLog);
});

test("a roda alcança o bloco na mão e os dois líquidos, mesmo com os baldes vazios", () => {
  const bag = BLOCKS.map(() => 0);
  bag[3] = 2;
  assert.deepEqual(shelf(bag, 1), [1, 3, WATER_BLOCK, LAVA_BLOCK]);
  bag.fill(1);
  assert.equal(shelfPage(bag, 0).length, 9);
  assert.ok(shelfPage(bag, 20).includes(20));
});

test("água no plano se espalha sete blocos", () => {
  const out: Out = new Map();
  assert.ok(pour(bed((_x, y) => y <= 10), 0, 11, 0, out));
  assert.equal(out.get(cellKey(7, 11, 0))?.level, 1);
  assert.equal(out.get(cellKey(8, 11, 0)), undefined);
  assert.equal(out.size, 113);
});

test("água prefere o lado do buraco e cai nele", () => {
  const out: Out = new Map();
  pour(bed((x, y, z) => y <= 10 && !(x === 3 && z === 0 && y > 5)), 0, 11, 0, out);
  assert.ok(out.get(cellKey(3, 10, 0))?.fall);
  assert.ok(out.has(cellKey(3, 6, 0)));
  assert.equal(out.has(cellKey(-1, 11, 0)), false);
});

test("areia sem apoio desce e pedra fica", () => {
  const { w, x, g, z } = yard();
  const drop = (id: "areia" | "granito") => {
    assert.ok(w.placeCell(x, g, z, blockIndex("terra")));
    assert.ok(w.placeCell(x, g + 1, z, blockIndex(id)));
    w.breakCell(x, g, z);
    return w.settle(x, g, z, () => false).length;
  };
  assert.equal(drop("areia"), 2);
  assert.equal(w.cell(x, g, z), M.SAND);
  w.breakCell(x, g, z);
  assert.equal(drop("granito"), 0);
});

test("nascentes saem iguais em outra cópia do mundo, em qualquer ordem", () => {
  const a = new World(31);
  const b = new World(31);
  const spots = [[100, 100], [-900, 400], [2000, -2000]];
  const read = (w: InstanceType<typeof World>, list: number[][]) => list.map(([x, z]) => w.springsNear(x, z, 120));
  assert.deepEqual(read(a, spots), read(b, [...spots].reverse()).reverse());
  assert.ok(read(a, spots).flat().length > 0);
});
