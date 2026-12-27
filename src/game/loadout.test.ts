import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test, type TestContext } from "node:test";
import { Scene } from "three";
import type { ClassId } from "./classes.ts";
import type { Gear } from "./gear.ts";

// Usa o mesmo motor e as mesmas receitas da partida.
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
const { CLASSES, classById } = await import("./classes.ts");
const { ARMS, give, readGear, weaponName } = await import("./gear.ts");
const { guardPercent } = await import("./kit.ts");

function shop(t: TestContext, cls: ClassId, gear?: Gear) {
  const player = { x: 520.5, y: 64, z: 530.5, yaw: 0 };
  const save = freshSave(17, { ...rollSoul(() => 0.5), cls }, player.x, player.y, player.z);
  if (gear) save.gear = readGear(JSON.parse(JSON.stringify(gear)));
  else save.gear.stations.push({ kind: "bigorna", x: 520, y: 64, z: 529 });
  const noop = () => {};
  const works = new Works({
    world: new World(save.seed, true), save, player, scene: new Scene(), mark: noop, say: noop, float: noop,
    chips: noop, gainXp: noop, worn: noop, held: () => classById(save.soul.cls).weapon, busy: () => false,
  });
  t.after(() => works.dispose());
  function change(next: ClassId) {
    save.soul.cls = next;
    works.reconcileLoadout();
  }
  return { works, save, change };
}

test("as 30 classes aceitam a própria arma, quatro peças de proteção e amuleto", t => {
  const { save, works, change } = shop(t, "guerreiro");
  const shields = new Set(["guerreiro", "paladino", "duelista", "engenheiro", "domador", "xama", "alquimista"]);
  const armor = ["elmo_cobre", "peitoral_cobre", "grevas_cobre", "botas_cobre"] as const;
  for (const id of [...armor, "amuleto", "escudo_cobre"] as const) give(save, id, 1);
  assert.equal(CLASSES.length, 30);
  for (const { id, weapon } of CLASSES) {
    change(id);
    const family = ARMS[weapon].family;
    const specialty = family === "oficio" ? weapon : undefined;
    assert.ok(works.canEquipWeapon({ id: 1, family, specialty, metal: "ferro", quality: 1, plus: 0 }), id);
    for (const piece of armor) assert.ok(works.dress(piece).ok, id);
    assert.equal(guardPercent(save.gear), 12, id);
    assert.ok(works.amulet().ok, id);
    assert.equal(works.canShield(), shields.has(id), id);
    assert.equal(works.dress("escudo_cobre").ok, shields.has(id), id);
    assert.equal(save.gear.kit.amulet, !shields.has(id), id);
    assert.equal(guardPercent(save.gear), shields.has(id) ? 16 : 12, id);
    if (shields.has(id)) works.dress("escudo_cobre");
    else works.amulet();
    for (const piece of armor) works.dress(piece);
  }
});

test("renascer e recarregar não destroem o escudo ou a espada, nem os reequipam ao voltar", t => {
  const { save, works, change } = shop(t, "guerreiro");
  give(save, "barra_ferro", 10);
  for (const recipe of ["arma_ferro", "escudo_ferro", "elmo_ferro"]) assert.ok(works.craft(recipe).ok);
  const w = works.equipped()!;
  w.charm = { id: "fio", level: 2 };
  works.wearWeapon();
  works.protect(100);
  const loaded = shop(t, "arqueiro", save.gear);
  change("arqueiro");
  for (const player of [loaded, { save, works, change }]) {
    const g = player.save.gear;
    assert.equal(g.equipped, -1);
    assert.equal(g.kit.worn.escudo, undefined);
    assert.equal(g.kit.worn.elmo, "elmo_ferro");
    assert.equal(guardPercent(g), 3);
    assert.equal(g.items.escudo_ferro, 1);
    assert.equal(g.kit.pieces.escudo_ferro?.wear, 1);
    assert.deepEqual(g.weapons, [w]);
    assert.equal(player.works.equip(w.id).ok, false);
    assert.equal(player.works.arm(), null);
    player.change("guerreiro");
    assert.equal(g.equipped, -1);
    assert.equal(g.kit.worn.escudo, undefined);
    assert.ok(player.works.equip(w.id).ok);
    assert.ok(player.works.dress("escudo_ferro").ok);
    assert.ok(player.works.arm()!.dmg > 1);
    player.change("samurai");
    assert.equal(g.equipped, w.id, "a katana continua na família das espadas");
    assert.equal(g.kit.worn.escudo, undefined);
    assert.ok(player.works.equip(w.id).ok);
    assert.equal(player.works.arm(), null);
    assert.ok(player.works.equip(w.id).ok);
    assert.ok(player.works.equip(-1).ok);
    assert.equal(g.equipped, -1);
  }
});

test("uma classe sem escudo guarda a peça forjada sem deslocar o amuleto", t => {
  const { save, works } = shop(t, "piromante");
  give(save, "barra_cobre", 3);
  give(save, "amuleto", 1);
  assert.ok(works.amulet().ok);
  assert.ok(works.craft("escudo_cobre").ok);
  assert.equal(save.gear.items.escudo_cobre, 1);
  assert.match(works.dress("escudo_cobre").text, /amuleto/);
  assert.ok(save.gear.kit.amulet);
  assert.equal(works.protect(100), 100);
});

test("armas de ofício novas preservam a especialidade, e peças antigas continuam utilizáveis", t => {
  const { save, works } = shop(t, "pistoleiro");
  give(save, "barra_ferro", 8);
  assert.ok(works.craft("arma_ferro").ok);
  const gun = works.equipped()!;
  assert.equal(gun.specialty, "pistol");
  const bard = shop(t, "bardo", save.gear);
  const saved = bard.save.gear.weapons[0];
  assert.equal(saved.specialty, "pistol");
  assert.match(weaponName(saved, "lute"), /^Pistolas/);
  assert.equal(bard.save.gear.equipped, -1);
  assert.ok(!bard.works.canEquipWeapon(saved));
  assert.ok(!bard.works.equip(saved.id).ok);
  const legacy = readGear({ weapons: [{ ...gun, specialty: undefined }] });
  assert.ok(bard.works.canEquipWeapon(legacy.weapons[0]));
  assert.ok(works.canEquipWeapon(saved));
});
