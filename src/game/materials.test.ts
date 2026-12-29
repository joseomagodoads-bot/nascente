import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { M, DEFS, ORE_BLOCK, ORE_LAYERS, PLACED, TEX_COUNT, TEX } = await import("./blocks.ts");
const { BLOCKS, FRONTIERS, FRONTIER_IDS, blockIndex } = await import("./content.ts");
const { ORE_IDS, ORES } = await import("./ores.ts");
const { ITEMS, RECIPES, TOOL_METALS, TOOL_LIFE, TOOL_KINDS, emptyGear, readGear, makeBatch, give, countOf } = await import("./gear.ts");
const { digPlan, sameDig } = await import("./mining.ts");
const { makeBlockTextures, TEX_SIZE, MASKED } = await import("./textures.ts");

function recipe(id: string) {
  const found = RECIPES.find((r) => r.id === id);
  assert.ok(found, id);
  return found;
}

test("o catálogo não deixa lacunas, IDs duplicados nem ingredientes sem item", () => {
  const ids = new Set(ITEMS.map((i) => i.id));
  assert.equal(ids.size, ITEMS.length);
  assert.equal(new Set(RECIPES.map((r) => r.id)).size, RECIPES.length);
  assert.equal(new Set(Object.values(M)).size, DEFS.length);
  for (let i = 0; i < DEFS.length; i++) {
    const def = DEFS[i];
    assert.ok(def && BLOCKS[def.drop]);
    assert.ok(Number.isFinite(def.hard) && def.hard > 0);
    for (const layer of [def.side, def.top, def.bottom]) assert.ok(layer >= 0 && layer < TEX_COUNT);
  }
  for (const r of RECIPES) {
    for (const [id, n] of r.cost) {
      assert.ok(ids.has(id), id);
      assert.ok(Number.isSafeInteger(n) && n > 0, r.id);
    }
    if (r.make.kind === "item") assert.ok(ids.has(r.make.id), r.id);
  }
});

test("a pá não atravessa rocha, metal ou madeira, mesmo com outras ferramentas na mochila", () => {
  const g = emptyGear();
  g.tools = { pa: 8, machado: 8, picareta: 8 };
  const cell = { x: 9, y: 40, z: 7 };
  const previous = { ...cell, plan: digPlan(g, M.STONE), progress: 0.9, beat: 0 };
  assert.ok(Number.isFinite(previous.plan.seconds));
  g.selectedTool = "pa";
  assert.equal(sameDig(previous, cell, M.STONE, undefined, g), false);
  for (const m of [M.PEAT, M.SOIL, M.PODZOL, M.BLACKSAND, M.WHITESAND, M.REDSAND, M.DIRT, M.GRASS])
    assert.ok(Number.isFinite(digPlan(g, m).seconds));
  for (const m of [M.QUARTZITE, M.STONE, M.CORE, M.HOLYLOG, M.GRANITE, ...Object.values(ORE_BLOCK)])
    assert.equal(digPlan(g, m).seconds, Infinity);
  assert.equal(readGear(g).selectedTool, "pa");
  g.tools.pa = 0;
  assert.equal(readGear(g).selectedTool, "auto");
  g.selectedTool = "machado";
  g.tools.machado = 3;
  assert.equal(digPlan(g, M.ABYSSLOG).seconds, Infinity);
  assert.ok(Number.isFinite(digPlan(g, M.HOLYLOG).seconds));
  assert.equal(digPlan(g, M.COBALT).seconds, Infinity);
});

test("os sete materiais da fronteira usam ferramentas próprias e voltam inteiros à mochila", () => {
  const g = emptyGear();
  const layers = new Set<number>();
  for (const id of FRONTIER_IDS) {
    const { block, name } = FRONTIERS[id];
    const slot = blockIndex(block);
    const material = PLACED[slot];
    const def = DEFS[material];
    assert.ok(slot > blockIndex("bloco_niquel"), name);
    assert.equal(def.kind, "ground");
    assert.equal(def.drop, slot);
    assert.equal(def.light, undefined);
    layers.add(def.top);
    const tool = ["mata", "savana", "brejoazul"].includes(id) ? "pa" : "picareta";
    g.tools = { pa: 2, picareta: 2, machado: 2 };
    g.selectedTool = tool;
    assert.ok(Number.isFinite(digPlan(g, material).seconds), name);
    if (def.need) {
      g.tools[tool] = def.need - 1;
      assert.equal(digPlan(g, material).seconds, Infinity, name);
    }
    g.selectedTool = tool === "pa" ? "picareta" : "pa";
    assert.equal(digPlan(g, material).seconds, Infinity, name);
    assert.ok(Number.isFinite(digPlan(g, material, slot).seconds), name);
    const pack = { gear: emptyGear(), bag: BLOCKS.map(() => 0) };
    give(pack, `b:${block}`, 1);
    assert.equal(pack.bag[slot], 1);
  }
  assert.equal(layers.size, 7);
});

test("cada veio pede o nível anunciado e a cadeia de ferramentas não exige o próprio metal antecipadamente", () => {
  const g = emptyGear();
  for (const id of ORE_IDS) {
    const m = ORE_BLOCK[id];
    const level = ORES[id].need;
    assert.equal(DEFS[m].ore, id);
    g.tools.picareta = level - 1;
    assert.equal(digPlan(g, m).seconds, Infinity);
    g.tools.picareta = level;
    const time = digPlan(g, m).seconds;
    assert.ok(Number.isFinite(time));
    g.tools.picareta++;
    assert.ok(digPlan(g, m).seconds < time);
    if (id === "carvao") continue;
    const pack = { gear: emptyGear(), bag: BLOCKS.map(() => 0) };
    give(pack, id, 2);
    give(pack, "carvao", 4);
    assert.equal(makeBatch(pack, recipe("fundir_" + id), 2), 2);
    assert.equal(makeBatch(pack, recipe("b_bloco_" + id), 1), 2);
    assert.equal(makeBatch(pack, recipe("reciclar_" + id), 2), 2);
    assert.equal(countOf(pack, `barra_${id}`), 2);
    assert.equal(countOf(pack, `b:bloco_${id}`), 0);
    assert.equal(countOf(pack, id), 0);
  }
  for (const [level, metal] of TOOL_METALS.entries()) {
    if (!metal) continue;
    assert.ok(TOOL_LIFE[level] > TOOL_LIFE[level - 1]);
    if (metal !== "pedra") assert.ok(ORES[metal].need < level);
    for (const tool of TOOL_KINDS) {
      const r = recipe(tool + "_" + metal);
      assert.deepEqual(r.make, { kind: "tool", tool, level });
      assert.equal(r.at, level <= 2 ? "bancada" : "bigorna");
    }
  }
});

test("os troncos têm rendimento próprio e todas as espécies fornecem madeira comum", () => {
  for (const m of [M.LOG, M.BIRCH, M.DARKLOG, M.DEADLOG, M.HOLYLOG, M.ABYSSLOG, M.MANGROVE, M.PINELOG]) {
    const pack = { gear: emptyGear(), bag: BLOCKS.map(() => 0) };
    const drop = DEFS[m].drop;
    assert.equal(PLACED[drop], m);
    pack.bag[drop] = 1;
    const saw = recipe("serrar_" + BLOCKS[drop].id);
    assert.ok(makeBatch(pack, saw, 1) >= 2);
    assert.equal(pack.bag[drop], 0);
    if (saw.make.kind === "item" && saw.make.id !== "b:madeira")
      assert.equal(makeBatch(pack, recipe("aparar_" + saw.make.id.slice(2)), 1), 1);
    assert.ok(pack.bag[blockIndex("madeira")] > 0);
  }
});

test("folhas rendem folhas e o solo gramado vira terra sem gerar madeira", () => {
  const pack = { gear: emptyGear(), bag: BLOCKS.map(() => 0) };
  for (const m of [M.LEAF, M.NEEDLE, M.SNOWNEEDLE, M.DARKLEAF, M.GOLDLEAF, M.SWAMPLEAF]) {
    assert.equal(DEFS[m].drop, blockIndex("folhas"));
  }
  pack.bag[DEFS[M.GRASS].drop] = 3;
  assert.equal(makeBatch(pack, recipe("b_terra"), 3), 3);
  assert.equal(makeBatch(pack, recipe("b_terra_arada"), 1), 3);
  assert.equal(countOf(pack, "b:terra_arada"), 3);
  assert.equal(countOf(pack, "b:madeira"), 0);
  assert.equal(countOf(pack, "b:grama"), 0);
  assert.equal(countOf(pack, "b:terra"), 0);
});

test("da bancada à fornalha, carvão e trigo viram dois pães", () => {
  const s = { gear: emptyGear(), bag: BLOCKS.map(() => 0) };
  give(s, "b:pedra", 8);
  give(s, "b:madeira", 5);
  give(s, "trigo", 3);
  assert.equal(makeBatch(s, recipe("b_fornalha"), 1), 1);
  assert.equal(makeBatch(s, recipe("carvoaria"), 1), 1);
  assert.equal(makeBatch(s, recipe("assar_pao"), 1), 2);
  assert.equal(countOf(s, "trigo"), 0);
  assert.equal(countOf(s, "carvao"), 0);
  assert.equal(countOf(s, "pao"), 2);
});

test("a paleta de texturas gera cor, relevo e máscaras legíveis para os veios", (t) => {
  const textures = makeBlockTextures(1);
  t.after(() => textures.dispose());
  const bytes = TEX_SIZE ** 2 * 4;
  assert.equal(textures.pixels.byteLength, TEX_COUNT * bytes);
  assert.equal(textures.relief.image.data?.length, TEX_COUNT * bytes);
  for (const [name, layer] of Object.entries(TEX)) {
    const channel = new Set<number>();
    for (let offset = layer * bytes; offset < (layer + 1) * bytes; offset += 4)
      channel.add(textures.pixels[offset]);
    assert.ok(channel.size > 1, name);
  }
  for (const layer of ORE_LAYERS) {
    assert.ok(MASKED.includes(layer));
    const alphas = textures.pixels.slice(layer * bytes, (layer + 1) * bytes).filter((_, i) => i % 4 === 3);
    assert.ok(alphas.includes(0) && alphas.includes(255));
  }
});

test("níquel mantém os slots anteriores e percorre o ciclo de fundição", () => {
  assert.equal(blockIndex("painel_escuro"), 116);
  assert.equal(blockIndex("bruto_niquel"), blockIndex("bruto_tungstenio") + 1);
  assert.equal(blockIndex("bloco_niquel"), blockIndex("bruto_niquel") + 1);
  assert.equal(DEFS[M.NICKEL].ore, "niquel");
  assert.equal(DEFS[M.NICKEL].need, 3);
  assert.deepEqual(recipe("fundir_niquel").make, {kind: "item", id: "barra_niquel", n: 1});
});
