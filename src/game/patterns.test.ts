import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { Scene } from "three";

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
const { World } = await import("./world.ts");
const { Works } = await import("./works.ts");
const { freshSave } = await import("./save.ts");
const { rollSoul } = await import("./content.ts");
const { countOf, give, STACK } = await import("./gear.ts");
const { benchRecipes, blankGrid, put, recognize, sample, shaped } = await import("./patterns.ts");
const { ORE_IDS } = await import("./ores.ts");
const find = (id: string) => benchRecipes.find(r => r.id === id)!;

test("cada molde de bancada corresponde a uma única receita e reproduz todo o custo", () => {
  assert.ok(benchRecipes.length > 20);
  for (const recipe of benchRecipes) {
    const grid = sample(recipe);
    assert.equal(grid.length, 9, recipe.id);
    assert.equal(recognize(grid)?.id, recipe.id, recipe.id);
    assert.equal(recognize(grid.map((_, i) => grid[i + 2 - (i%3)*2]))?.id, recipe.id);
    for (const [id,n] of recipe.cost) {
      assert.equal(grid.reduce((total, c) => total + (c?.id === id ? c.n : 0), 0), n, recipe.id);
    }
  }
});

test("a bancada distingue ferramentas com o mesmo custo e aceita translação e espelhamento", () => {
  const axe = sample(find("machado_pedra"));
  assert.equal(recognize(axe)?.id, "machado_pedra");
  const shifted = [null, ...axe.slice(0, 8)];
  assert.equal(recognize(shifted)?.id, "machado_pedra");
  assert.equal(recognize(put(shifted, 1, null)), null);
  assert.equal(recognize(put(shifted, 8, "fruta")), null);
  assert.equal(recognize(sample(find("picareta_pedra")))?.id, "picareta_pedra");
  const bucket = sample(find("balde"));
  assert.equal(recognize([null,null,null,...bucket.slice(0,6)])?.id, "balde");
  assert.equal(recognize(put(put(bucket, 4, null), 1, "barra_ferro")), null);
});

test("misturas livres aceitam pilhas e exigem quantidades exatas", () => {
  const r = find("tonico");
  assert.equal(shaped(r), false);
  let grid = blankGrid();
  grid = put(put(grid, 5, "b:folhas"), 1, "b:agua");
  assert.equal(recognize(grid), null);
  const filled = put(grid, 5, "b:folhas");
  assert.equal(recognize(filled), r);
  assert.equal(recognize(grid), null, "editar a grade não altera o rascunho anterior");
  assert.equal(recognize(put(filled, 5, "b:folhas")), null);
  assert.equal(recognize([...filled,null]), null);
  assert.equal(recognize(put(filled, 0, "b:pedra")), null);
  assert.equal(recognize([{ id: "fruta", n: NaN }, ...blankGrid().slice(1)]), null);
  assert.equal(recognize(blankGrid()), null);
});

test("a grade compacta e recupera cada bruto sem confundir minério, bloco e barra", () => {
  for (const id of ORE_IDS) {
    const grid = blankGrid();
    grid[4] = { id, n: 4 };
    assert.equal(recognize(grid)?.id, "b_bruto_" + id);
    grid[4] = { id: `b:bruto_${id}`, n: 1 };
    assert.equal(recognize(grid)?.id, "descompactar_" + id);
    grid[4] = { id, n: 3 };
    assert.equal(recognize(grid), null);
  }
});

test("misturas maiores que a grade usam pilhas inteiras e moldes não criam frações", () => {
  const mix = sample({ ...find("tonico"), cost: [["b:folhas", 13], ["b:agua", 2], ["b:folhas", 3]] });
  assert.equal(mix.length, 9);
  assert.deepEqual(mix.filter(Boolean), [{ id: "b:folhas", n: 16 }, { id: "b:agua", n: 2 }]);
  const form = sample({ ...find("balde"), cost: [["barra_ferro", 8]] });
  assert.deepEqual(form.flatMap(c => c ? [c.n] : []), [3, 3, 2]);
  assert.equal(recognize(Array(9)), null);
});

test("modelo na bancada usa Works e debita uma só vez, sem cobrar fora de alcance ou com pilha cheia", t => {
  const player = { x: 520.5, y: 64, z: 530.5, yaw: 0 };
  const save = freshSave(17, rollSoul(() => 0.5), player.x, player.y, player.z);
  const world = new World(save.seed, true);
  const noop = () => {};
  const works = new Works({
    world, save, player, scene: new Scene(), mark: noop, say: noop, float: noop,
    chips: noop, gainXp: noop, worn: noop, held: () => "sword", busy: () => false,
  });
  t.after(() => works.dispose());
  give(save, "barra_ferro", 6);
  const result = recognize(sample(find("balde")))!;
  assert.equal(works.craft(result.id).ok, false);
  assert.equal(countOf(save, "barra_ferro"), 6);
  const station = works.stations().find(s => s.kind === "bancada")!;
  player.x = station.x + 0.5;
  player.y = station.y;
  player.z = station.z + 1.5;
  assert.equal(works.craft(result.id).ok, true);
  assert.equal(countOf(save, "barra_ferro"), 3);
  assert.equal(countOf(save, "balde"), 1);
  give(save, "balde", STACK);
  assert.equal(works.craft(result.id).ok, false);
  assert.equal(countOf(save, "barra_ferro"), 3);
});
