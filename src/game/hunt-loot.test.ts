import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { COMPONENT_NAMES, HUNT_ITEMS, HUNT_TABLE, MATERIALS, RELICS, huntDrops, relicEffect } from "./hunt-loot.ts";
import { hunts } from "./hunts/rules.ts";

registerHooks({
  resolve(spec, context, next) {
    if (spec.startsWith("@/")) spec = new URL(`../${spec.slice(2)}.ts`, import.meta.url).href;
    if (spec === "./bestiary" || spec === "./flight") spec += ".ts";
    return next(spec, context);
  },
});
const { MONSTERS, BOSS_BY_KIND } = await import("./bestiary.ts");
const { DRAGON } = await import("./tempest.ts");

const opponents: Record<string, { name: string }> = { ...MONSTERS, ...BOSS_BY_KIND, canglong: { name: DRAGON }, orvath: { name: "Orvath" } };
const bosses = [...Object.keys(BOSS_BY_KIND), ...Object.values(hunts).map(h => h.kind), "canglong", "orvath"];

test("cada espécie e chefe tem uma tabela própria, sem espólio para ecos invocados", () => {
  assert.deepEqual(Object.keys(HUNT_TABLE).sort(), Object.keys(opponents).sort());
  for (const kind of ["eco", "inexistente", "constructor", "__proto__"]) {
    assert.deepEqual(huntDrops(kind, () => 0), []);
  }
});

test("cada abate garante um material e faz no máximo um sorteio, com limite exclusivo", () => {
  const materials = new Set(MATERIALS.map(m => m.id));
  const items = new Set(HUNT_ITEMS.map(m => m.id));
  assert.equal(items.size, HUNT_ITEMS.length);
  assert.equal(items.size, materials.size + bosses.length);
  assert.equal(new Set(HUNT_ITEMS.map(m => m.name)).size, items.size);
  for (const [kind, { primary, extra }] of Object.entries(HUNT_TABLE)) {
    const guaranteed = [{ id: primary, n: 1 }];
    assert.ok(materials.has(primary) && items.has(primary), kind);
    let calls = 0;
    const drops = huntDrops(kind, () => { calls++; return 0; });
    assert.equal(calls, extra ? 1 : 0, kind);
    if (!extra) {
      assert.deepEqual(drops, guaranteed, kind);
      continue;
    }
    assert.notEqual(extra.id, primary, kind);
    assert.ok(items.has(extra.id) && extra.chance > 0 && extra.chance < 1, kind);
    assert.deepEqual(drops, [...guaranteed, { id: extra.id, n: 1 }], kind);
    assert.deepEqual(huntDrops(kind, () => extra.chance), guaranteed, kind);
    assert.deepEqual(huntDrops(kind, () => extra.chance - Number.EPSILON), drops, kind);
    assert.equal(extra.id.startsWith("reliquia:"), bosses.includes(kind), kind);
  }
});

test("a mochila indica uma fonte real garantida e o componente de cada matéria-prima", () => {
  assert.deepEqual(new Set(MATERIALS.map(m => m.aspect)), new Set(Object.keys(COMPONENT_NAMES)));
  for (const { id, source, aspect } of MATERIALS) {
    const monster = Object.values(MONSTERS).find(m => m.name === source);
    assert.ok(monster && HUNT_TABLE[monster.kind].primary === id, source);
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
