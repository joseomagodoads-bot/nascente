import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import type { ClassId } from "./classes.ts";
import type { Save } from "./save.ts";
import type { Works as Workshop } from "./works.ts";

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

const { CLASSES, classById } = await import("./classes.ts");
const { rollSoul } = await import("./content.ts");
const { freshSave, unpackSave } = await import("./save.ts");
const { Works } = await import("./works.ts");
const { DESIGNS, rarity } = await import("./hunting-forge.ts");
const { MATERIALS, RELICS } = await import("./hunt-loot.ts");
const { availableTo, countOf, give, readGear, RECIPES, STACK, weaponName, weaponStats } = await import("./gear.ts");

// Usa as regras e o alcance reais de Works sem construir uma cena 3D ou gerar terreno.
function bench(cls: ClassId = "guerreiro") {
  const save = freshSave(17, { ...rollSoul(() => 0), cls, race: "humano" }, 0, 64, 0);
  const player = { x: 0.5, y: 64, z: 0.5 };
  const host = { save, player, world: { ruined: false }, held: () => classById(save.soul.cls).weapon, say() {}, float() {} };
  const works: Workshop = Object.assign(Object.create(Works.prototype), { host, gear: save.gear, publicStations: [] });
  for (const [x, kind] of (["bancada", "bigorna", "forja"] as const).entries()) {
    save.gear.stations.push({ kind, x, y: 64, z: 0 });
  }
  return { save, player, works, world: host.world };
}

test("as oficinas da superfície ficam fora do alcance no Mundo Invertido", () => {
  const { works, world } = bench();
  assert.equal(works.stationAt(1, 64, 0)?.kind, "bigorna");
  world.ruined = true;
  assert.deepEqual(works.stations(), []);
  assert.equal(works.stationAt(1, 64, 0), undefined);
  world.ruined = false;
  assert.equal(works.stationAt(1, 64, 0)?.kind, "bigorna");
});

function supply(save: Save, name: string, times = 1) {
  const recipe = RECIPES.find(r => r.id === name);
  assert.ok(recipe, name);
  for (const [id, n] of recipe.cost) assert.equal(give(save, id, n * times), n * times);
  return recipe;
}

test("30 moldes épicos distintos exigem a classe certa na criação e ao equipar", () => {
  const names = new Set<string>();
  for (const { id, weapon } of CLASSES) {
    const { save, works } = bench(id);
    const recipe = supply(save, "caca_" + weapon);
    assert.equal(recipe.at, "bigorna");
    const before = structuredClone(save.gear);
    for (const other of CLASSES) {
      assert.equal(availableTo(recipe, other.weapon), other.id === id, other.id);
      if (other.id === id) continue;
      save.soul.cls = other.id;
      assert.ok(!works.craft(recipe.id, 1).ok, other.id);
    }
    assert.deepEqual(save.gear, before);
    save.soul.cls = id;
    assert.ok(works.craft(recipe.id, 1).ok, id);
    for (const [key] of recipe.cost) assert.equal(countOf(save, key), 0);
    const w = works.equipped()!;
    assert.equal(w.specialty, weapon);
    assert.equal(w.model, weapon);
    assert.equal(weaponName(w, weapon), DESIGNS[weapon].name);
    assert.equal(rarity(w).name, "Épica");
    assert.equal(w.quality, 4);
    names.add(weaponName(w, weapon));
    const loaded = readGear(save.gear).weapons[0];
    assert.deepEqual(loaded, w);
    for (const other of CLASSES) {
      save.soul.cls = other.id;
      assert.equal(works.canEquipWeapon(loaded), other.id === id, other.id);
    }
  }
  assert.equal(names.size, 30);
});

test("a bancada refina cada material em lotes exatos e recusa o lote inteiro se não couber", () => {
  const { save, works, player } = bench();
  for (const { id, aspect } of MATERIALS) {
    const name = "preparar_" + id.slice(5);
    const part = `liga:${aspect}` as const;
    give(save, id, 5);
    const before = countOf(save, part);
    player.y += 4;
    assert.ok(!works.craft(name, .5, 2).ok);
    player.y -= 4;
    for (const n of [0, 1.5, 3]) assert.ok(!works.craft(name, .5, n).ok);
    assert.equal(countOf(save, id), 5);
    assert.ok(works.craft(name, .5, 2).ok);
    assert.equal(countOf(save, id), 1);
    assert.equal(countOf(save, part), before + 2);
  }
  for (const name of ["caca_reparo", "caca_pocao", "caca_lampiao", "caca_painel"]) {
    const { make, cost } = supply(save, name, 2);
    assert.ok(make.kind === "item");
    const counts = cost.map(([id]) => countOf(save, id));
    give(save, make.id, STACK);
    give(save, make.id, 1 - 2 * make.n);
    assert.ok(!works.craft(name, .5, 2).ok);
    assert.deepEqual(cost.map(([id]) => countOf(save, id)), counts);
    give(save, make.id, -1);
    assert.ok(works.craft(name, .5, 2).ok);
    assert.equal(countOf(save, make.id), STACK);
    cost.forEach(([id, n], i) => assert.equal(countOf(save, id), counts[i] - 2 * n));
  }
});

test("o alcance da bigorna e a nota são validados antes de gastar, independentemente da raridade", () => {
  const { works, save, player } = bench();
  assert.equal(rarity({ metal: "pedra" }).name, "Comum");
  assert.equal(rarity({ metal: "magistrel" }).name, "Épica");
  give(save, RELICS.avo.id, 1);
  for (const [recipe, tier] of [["caca_feral", "Incomum"], ["caca_vento", "Rara"], ["caca_sword", "Épica"]]) {
    supply(save, recipe);
    const before = structuredClone(save.gear);
    player.x += 10;
    assert.ok(!works.craft(recipe).ok);
    player.x -= 10;
    for (const score of [-1, NaN, Infinity, 1.01]) assert.ok(!works.craft(recipe, score).ok);
    assert.ok(!works.craft(recipe, .5, 2).ok);
    assert.deepEqual(save.gear, before);
    assert.ok(works.craft(recipe, 0).ok);
    const w = save.gear.weapons.at(-1)!;
    assert.equal(w.quality, 0);
    assert.equal(rarity(w).name, tier);
    assert.equal(works.inlay(w.id, "avo").ok, tier === "Épica");
  }
  assert.equal(countOf(save, RELICS.avo.id), 0);
});

test("cada relíquia muda os atributos, sobrevive à recarga e volta inteira sem apagar o encanto", () => {
  const { works, save } = bench();
  supply(save, "caca_sword");
  assert.ok(works.craft("caca_sword", .85).ok);
  const w = works.equipped()!;
  w.charm = { id: "sede", level: 2 };
  w.plus = 3;
  works.wearWeapon();
  const baseStats = weaponStats(w);
  for (const [kind, relic] of Object.entries(RELICS)) {
    assert.ok(!works.inlay(w.id, kind).ok);
    give(save, relic.id, 1);
    assert.ok(works.inlay(w.id, kind).ok);
    assert.equal(countOf(save, relic.id), 0);
    assert.equal(rarity(w).name, "Lendária");
    const arm = works.arm()!;
    assert.equal(arm.dmg, baseStats.dmg * (1 + relic.dmg));
    assert.equal(arm.speed, baseStats.speed * (1 + relic.speed));
    assert.equal(arm.ignite, baseStats.ignite + relic.ignite);
    assert.equal(arm.thirst, baseStats.thirst + relic.thirst);
    assert.equal(arm.color, relic.color);
    const restored = unpackSave(JSON.stringify(save), null)!.gear;
    assert.deepEqual(restored.weapons[0], w);
    assert.equal(restored.equipped, w.id);
    assert.deepEqual(weaponStats(restored.weapons[0]), arm);
    assert.ok(works.inlay(w.id, null).ok);
    assert.ok(!works.inlay(w.id, null).ok);
    assert.equal(countOf(save, relic.id), 1);
    assert.equal(rarity(w).name, "Épica");
    assert.deepEqual(works.arm(), baseStats);
  }
});

test("um encaixe ocupado, a distância e as pilhas cheias protegem a arma e os materiais", () => {
  const { works, player, save } = bench();
  supply(save, "caca_sword");
  assert.ok(works.craft("caca_sword").ok);
  const w = works.equipped()!;
  const gem = RELICS.canglong.id;
  works.treasure("canglong", 0, 64, 0, true, () => 0);
  assert.equal(countOf(save, gem), 1);
  save.soul.cls = "samurai";
  works.reconcileLoadout();
  assert.ok(!works.equip(w.id).ok);
  assert.ok(!works.inlay(w.id, "canglong").ok);
  save.soul.cls = "guerreiro";
  player.x += 10;
  assert.ok(!works.inlay(w.id, "canglong").ok);
  player.x -= 10;
  assert.ok(works.inlay(w.id, "canglong").ok);
  give(save, RELICS.avo.id, 1);
  assert.ok(!works.inlay(w.id, "avo").ok);
  assert.equal(countOf(save, RELICS.avo.id), 1);
  assert.ok(!works.melt(w.id).ok);
  player.x += 10;
  assert.ok(!works.inlay(w.id, null).ok);
  player.x -= 10;
  give(save, gem, STACK);
  assert.ok(!works.inlay(w.id, null).ok);
  assert.equal(w.relic, "canglong");
  give(save, gem, -1);
  // Mesmo depois de renascer, o dono pode recuperar a relíquia da arma anterior.
  save.soul.cls = "samurai";
  works.reconcileLoadout();
  assert.ok(!works.canEquipWeapon(w));
  assert.ok(works.inlay(w.id, null).ok);
  assert.equal(countOf(save, gem), STACK);
  give(save, "barra_adamante", STACK - 1);
  assert.ok(!works.melt(w.id).ok);
  give(save, "barra_adamante", -1);
  player.x += 10;
  assert.ok(!works.melt(w.id).ok);
  player.x -= 10;
  assert.ok(works.melt(w.id).ok);
  assert.ok(!works.melt(w.id).ok);
  assert.equal(countOf(save, "barra_adamante"), STACK);
  assert.deepEqual(save.gear.weapons, []);
});
