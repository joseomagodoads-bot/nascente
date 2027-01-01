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

const { COMPONENT_NAMES, HUNT_ITEMS, HUNT_TABLE, MATERIALS, RELICS, huntDrops, relicEffect } = await import("./hunt-loot.ts");
const { DROPS } = await import("./drops.ts");
const { hunts } = await import("./hunts/rules.ts");
const { MONSTERS, BOSS_BY_KIND } = await import("./bestiary.ts");
const { DRAGON } = await import("./tempest.ts");

const opponents: Record<string, { name: string }> = { ...MONSTERS, ...BOSS_BY_KIND, canglong: { name: DRAGON }, orvath: { name: "Orvath" } };
const bosses = [...Object.keys(BOSS_BY_KIND), ...Object.values(hunts).map(h => h.kind), "canglong", "orvath"];

test("cada espécie e chefe tem uma tabela própria, sem espólio para ecos invocados", () => {
  assert.deepEqual(Object.keys(HUNT_TABLE).sort(), Object.keys(opponents).sort());
  assert.deepEqual(Object.keys(DROPS).sort(), Object.keys(opponents).sort());
  for (const kind of ["eco", "inexistente", "constructor", "__proto__"]) {
    assert.deepEqual(huntDrops(kind, () => 0), []);
  }
});

test("cada abate sorteia no máximo dois materiais, com chance independente e lista vazia possível", () => {
  const materials = new Set(MATERIALS.map(m => m.id));
  const items = new Set(HUNT_ITEMS.map(m => m.id));
  assert.equal(items.size, HUNT_ITEMS.length);
  assert.equal(items.size, materials.size + bosses.length);
  assert.equal(new Set(HUNT_ITEMS.map(m => m.name)).size, items.size);
  for (const [kind, table] of Object.entries(DROPS)) {
    assert.ok(table.length === 1 || table.length === 2, kind);
    const ids = table.map(entry => entry.id);
    assert.equal(new Set(ids).size, ids.length, kind);
    for (const entry of table) {
      assert.ok(materials.has(entry.id) && items.has(entry.id), kind);
      assert.ok(entry.chance > 0 && entry.chance < 1, kind);
      assert.ok(entry.n === 1 || entry.n === 2, kind);
    }
    assert.deepEqual(huntDrops(kind, () => 0.999).filter(drop => !drop.id.startsWith("reliquia:")), [], kind);
    const all = huntDrops(kind, () => 0);
    const relic = RELICS[kind];
    assert.deepEqual(all.map(drop => drop.id), relic ? [...ids, relic.id] : ids, kind);
    assert.equal(HUNT_TABLE[kind].primary, table[0].id, kind);
    if (relic) {
      assert.equal(HUNT_TABLE[kind].extra?.id, relic.id, kind);
      assert.equal(HUNT_TABLE[kind].extra?.chance, relic.chance, kind);
    } else if (table[1]) {
      assert.deepEqual(HUNT_TABLE[kind].extra, { id: table[1].id, chance: table[1].chance }, kind);
    } else {
      assert.equal(HUNT_TABLE[kind].extra, undefined, kind);
    }
  }
});

test("a mochila indica uma fonte real e o componente de cada matéria-prima", () => {
  assert.deepEqual(new Set(MATERIALS.map(m => m.aspect)), new Set(Object.keys(COMPONENT_NAMES)));
  for (const { id, source, aspect } of MATERIALS) {
    const monster = Object.values(MONSTERS).find(m => m.name === source);
    assert.ok(monster && DROPS[monster.kind].some(drop => drop.id === id), source);
    const item = HUNT_ITEMS.find(i => i.id === id);
    assert.ok(item?.text.includes(source) && item.text.includes(COMPONENT_NAMES[aspect].toLowerCase()), id);
  }
});

test("os chefes de covil, duelo e tempestade têm relíquias exclusivas de efeitos distintos", () => {
  assert.deepEqual(Object.keys(RELICS).sort(), bosses.sort());
  const effects = new Set<string>();
  for (const [kind, r] of Object.entries(RELICS)) {
    assert.equal(r.boss, opponents[kind].name);
    assert.equal(r.id, `reliquia:${kind}`);
    assert.deepEqual(HUNT_TABLE[kind].extra, { id: r.id, chance: r.chance });
    assert.ok(r.dmg >= 0 && r.dmg <= 0.15 && r.speed >= 0 && r.speed <= 0.12);
    assert.ok(r.thirst >= 0 && r.thirst <= 0.035 && r.ignite >= 0 && r.ignite <= 5);
    const effect = relicEffect(r);
    const item = HUNT_ITEMS.find(i => i.id === r.id);
    assert.ok(effect && item?.text.includes(effect) && item.text.includes(r.boss));
    effects.add(effect);
  }
  assert.equal(effects.size, bosses.length);
});
