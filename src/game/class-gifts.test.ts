import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import type { ClassId } from "./classes.ts";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { CLASSES } = await import("./classes.ts");
const { rollSoul } = await import("./content.ts");
const { developerSoul } = await import("./developer.ts");
const { birthWeapon, CLASS_GIFTS } = await import("./class-gifts.ts");
const { ARMS, countOf, give, emptyGear, itemDef, STACK, RESERVE_CAP } = await import("./gear.ts");
const { chooseSoul, emptyBag, freshSave, unpackSave } = await import("./save.ts");
const soul = (cls: ClassId) => ({ ...rollSoul(() => 0.5), cls });

test("a mochila das 30 classes entrega o par exibido e mantém a arma nativa fora da forja", () => {
  const names = new Set<string>();
  const gifts = new Set<string>();
  for (const { id, weapon } of CLASSES) {
    const save = freshSave(17, soul(id), 8, 8, 8);
    const expected = { bag: emptyBag(), gear: emptyGear() };
    const name = birthWeapon(weapon);
    assert.ok(name.startsWith(ARMS[weapon].name + " "), id);
    names.add(name);
    const { supplies } = CLASS_GIFTS[weapon];
    gifts.add(supplies.map(([key, n]) => key + "/" + n).sort().join(","));
    for (const [key, n] of supplies) {
      assert.equal(itemDef(key).id, key);
      assert.ok(Number.isSafeInteger(n) && n > 0 && n <= 4);
      assert.equal(give(expected, key, n), n);
    }
    assert.deepEqual(save.bag, expected.bag, id);
    assert.deepEqual(save.gear.items, expected.gear.items, id);
    assert.deepEqual(save.gear.weapons, []);
    assert.equal(save.gear.equipped, -1);
  }
  assert.equal(names.size, 30);
  assert.equal(gifts.size, 30);
});

test("gastar e trocar de alma no mesmo mundo não repõe suprimentos", () => {
  const save = freshSave(17, soul("guerreiro"), 8, 8, 8);
  give(save, "reparo", -1);
  const again = unpackSave(JSON.stringify(save), null)!;
  assert.equal(countOf(again, "reparo"), 0);
  for (const { id } of CLASSES) {
    const next = chooseSoul(again, soul(id));
    assert.equal(next.soul.cls, id);
    assert.deepEqual(next.gear, save.gear);
    assert.deepEqual(next.bag, save.bag);
  }
});

test("a primeira classe de um mundo antigo guarda excedentes sem mexer na cópia original", () => {
  const data = freshSave(17, developerSoul(), 8, 8, 8);
  assert.deepEqual(data.gear.items, emptyGear().items);
  assert.deepEqual(data.bag, emptyBag());
  give(data, "pao", STACK);
  const old = unpackSave(JSON.stringify({ ...data, level: 8, soul: { race: "humano" } }), null)!;
  assert.equal(old.unborn, true);
  const next = chooseSoul(old, soul("arqueiro"));
  assert.equal(next.unborn, false);
  assert.equal(next.level, 8);
  assert.equal(countOf(next, "b:carvalho"), 2);
  assert.equal(countOf(next, "pao"), STACK);
  assert.deepEqual(next.gear.reserve, [{ id: "pao", n: 1 }]);
  assert.equal(countOf(old, "b:carvalho"), 0);
  assert.deepEqual(old.gear.reserve, []);
  const loaded = unpackSave(JSON.stringify(next), null)!;
  assert.equal(loaded.unborn, false);
  assert.deepEqual(loaded.gear, next.gear);
  assert.deepEqual(loaded.bag, next.bag);
  old.gear.reserve = Array.from({ length: RESERVE_CAP }, () => ({ id: "pao", n: STACK }));
  const full = chooseSoul(old, soul("arqueiro"));
  assert.deepEqual(full.groundDrops?.map(({ id, count }) => [id, count]), [["pao", 1]]);
  assert.deepEqual(old.groundDrops, []);
});
