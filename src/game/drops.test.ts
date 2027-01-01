import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    if (spec.startsWith("@/")) spec = new URL(`../${spec.slice(2)}.ts`, import.meta.url).href;
    if (context.parentURL?.includes("/src/game/") && /^\.\.?\/[^.]+$/.test(spec)) spec += ".ts";
    return next(spec, context);
  },
});

const { DROPS, rollDrops } = await import("./drops.ts");
const { MATERIALS } = await import("./hunt-loot.ts");
const { MONSTERS, BOSS_BY_KIND, MONSTER_KINDS } = await import("./bestiary.ts");
const { ITEMS, RECIPES } = await import("./gear.ts");

test("todo monstro do bestiário tem um ou dois drops com chance válida", () => {
  for (const kind of MONSTER_KINDS) {
    const table = DROPS[kind];
    assert.ok(table, kind);
    assert.ok(table.length === 1 || table.length === 2, kind);
    for (const entry of table) {
      assert.ok(entry.chance > 0 && entry.chance < 1, `${kind} ${entry.id}`);
      assert.ok(Number.isInteger(entry.n) && entry.n >= 1 && entry.n <= 2, kind);
      assert.ok(MATERIALS.some(material => material.id === entry.id), entry.id);
    }
  }
  for (const kind of Object.keys(BOSS_BY_KIND)) {
    assert.ok(DROPS[kind], kind);
    assert.equal(DROPS[kind].length, 1, kind);
  }
  assert.equal(Object.keys(MONSTERS).length, MONSTER_KINDS.length);
});

test("rollDrops aceita um RNG injetável e pode não deixar nada", () => {
  assert.deepEqual(rollDrops("lobo", () => 0.99), []);
  assert.deepEqual(rollDrops("eco", () => 0), []);
  assert.deepEqual(rollDrops("lobo", () => 0), [
    { id: "caca:pele", n: 1 },
    { id: "caca:osso", n: 1 },
  ]);
  let calls = 0;
  const onlyCommon = rollDrops("lobo", () => {
    calls += 1;
    return calls === 1 ? 0.1 : 0.9;
  });
  assert.equal(calls, 2);
  assert.deepEqual(onlyCommon, [{ id: "caca:pele", n: 1 }]);
  const onlyRare = rollDrops("lobo", () => {
    calls += 1;
    return calls === 3 ? 0.9 : 0.1;
  });
  assert.deepEqual(onlyRare, [{ id: "caca:osso", n: 1 }]);
});

test("toda receita de caça usa itens que existem no catálogo", () => {
  const ids = new Set(ITEMS.map(item => item.id));
  const hunt = RECIPES.filter(recipe => recipe.tab === "caca" || recipe.id.startsWith("caca_") || recipe.id.startsWith("preparar_"));
  assert.ok(hunt.length > 0);
  for (const recipe of hunt) {
    for (const [id] of recipe.cost) assert.ok(ids.has(id), `${recipe.id} ${id}`);
    if (recipe.make.kind === "item") assert.ok(ids.has(recipe.make.id), recipe.id);
  }
  for (const name of ["caca_couro_reparo", "caca_gosma_pocao", "caca_teia_lanterna", "caca_osso_reparo", "caca_veneno_pocao", "caca_cristal_luz", "caca_brasa_lanterna", "caca_malha_reparo"]) {
    const recipe = RECIPES.find(entry => entry.id === name);
    assert.ok(recipe, name);
    if (name === "caca_cristal_luz") assert.deepEqual(recipe.cost, [["caca:cristal", 3]]);
    assert.ok(RECIPES.some(recipe => recipe.id === name), name);
  }
});
