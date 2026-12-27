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
const { armorFor, ARMOR, guardPercent, weaponLife } = await import("./kit.ts");
const { countOf, give, ITEMS, pay, readGear, RECIPES, RESERVE_CAP, STACK, WEAPON_CAP } = await import("./gear.ts");

function shop() {
  const player = { x: 520.5, y: 64, z: 530.5, yaw: 0 };
  const save = freshSave(17, rollSoul(() => 0.5), player.x, player.y, player.z);
  const world = new World(save.seed, true);
  const noop = () => {};
  let xp = 0;
  const works = new Works({
    world, save, player, scene: new Scene(), mark: noop, say: noop, float: noop, chips: noop,
    gainXp: n => { xp += n; }, worn: noop, held: () => "sword", busy: () => false,
  });
  for (const [i, kind] of (["bancada", "forja", "bigorna", "mesa"] as const).entries()) {
    save.gear.stations.push({ kind, x: 519 + i, y: 64, z: 529 });
  }
  return { player, save, world, works, xp: () => xp };
}

test("todas as receitas têm ingredientes e resultados registrados, sem identificadores duplicados", () => {
  assert.equal(new Set(RECIPES.map(r => r.id)).size, RECIPES.length);
  const ids = new Set(ITEMS.map(i => i.id));
  assert.equal(ids.size, ITEMS.length);
  for (const r of RECIPES) {
    assert.ok(r.cost.length > 0);
    for (const [id, n] of r.cost) assert.ok(ids.has(id) && n > 0 && Number.isInteger(n), r.id);
    if (r.make.kind === "item") assert.ok(ids.has(r.make.id), r.id);
  }
});

test("a proteção se equipa no lugar vazio, troca de metal e conserva desgaste e encanto ao recarregar", t => {
  const { works, save } = shop();
  t.after(() => works.dispose());
  const g = save.gear;
  give(save, "barra_cobre", 10);
  give(save, "barra_ferro", 10);
  give(save, "b:ametista", 20);
  give(save, "barra_ouro", 10);
  assert.ok(works.craft("escudo_cobre").ok);
  assert.equal(g.kit.worn.escudo, "escudo_cobre");
  assert.ok(!works.craft("escudo_cobre").ok);
  assert.equal(countOf(save, "barra_cobre"), 7);
  assert.ok(!works.recycle("escudo_cobre").ok);
  assert.equal(works.protect(100), 96);
  assert.ok(works.inscribe("escudo_cobre", "abrigo").ok);
  assert.equal(works.protect(100), 95);
  assert.ok(!works.inscribe("escudo_cobre", "abrigo").ok, "faltam estantes");
  assert.equal(countOf(save, "barra_ouro"), 9);
  assert.ok(works.craft("escudo_ferro").ok);
  assert.equal(g.kit.worn.escudo, "escudo_cobre");
  assert.ok(works.dress("escudo_ferro").ok);
  assert.equal(g.kit.worn.escudo, "escudo_ferro");
  assert.equal(guardPercent(g), 6);
  const copy = readGear(JSON.parse(JSON.stringify(g)));
  assert.deepEqual(copy.kit, g.kit);
  assert.equal(copy.kit.pieces.escudo_cobre?.wear, 2);
  assert.equal(copy.kit.pieces.escudo_ferro?.wear, 0);
  assert.ok(works.recycle("escudo_cobre").ok);
  assert.equal(countOf(save, "barra_cobre"), 8);
  assert.equal(g.kit.pieces.escudo_cobre, undefined);
  assert.equal(guardPercent(g), 6);
});

test("Têmpera espaça desgaste, a última carga absorve o golpe e o reparo mantém a runa", t => {
  const { works, save } = shop();
  t.after(() => works.dispose());
  give(save, "b:ametista", 2);
  give(save, "barra_ouro", 1);
  give(save, "botas_cobre", 1);
  give(save, "reparo", 2);
  assert.ok(works.dress("botas_cobre").ok);
  assert.ok(works.inscribe("botas_cobre", "tempera").ok);
  const p = save.gear.kit.pieces.botas_cobre!;
  const life = armorFor("botas_cobre")!.life;
  p.wear = life - 1;
  assert.equal(works.protect(100), 98);
  assert.equal(p.wear, life - 1);
  assert.equal(works.protect(100), 98);
  assert.equal(works.protect(100), 100);
  assert.ok(!works.dress("botas_cobre").ok);
  assert.ok(works.mendPiece("botas_cobre", true).ok);
  assert.equal(p.wear, 65);
  assert.equal(p.rune?.id, "tempera");
  give(save, "barra_cobre", 1);
  assert.ok(works.mendPiece("botas_cobre", false).ok);
  assert.equal(p.wear, 0);
  assert.ok(!works.mendPiece("botas_cobre", true).ok);
  assert.equal(countOf(save, "reparo"), 1);
});

test("efeitos e proteção somam até o limite e a duração só cai durante a simulação", t => {
  const { works, save } = shop();
  t.after(() => works.dispose());
  for (const a of ARMOR.filter(a => a.metal === "mitril")) {
    give(save, a.id, 1);
    save.gear.kit.pieces[a.id]!.rune = { id: "abrigo", level: 3 };
    assert.ok(works.dress(a.id).ok);
  }
  assert.equal(guardPercent(save.gear), 49);
  give(save, "casca", 1);
  assert.ok(works.drink("casca").ok);
  assert.equal(guardPercent(save.gear), 55);
  works.tickKit(60);
  assert.equal(guardPercent(save.gear), 49);
});

test("a arma dura até o último acerto, volta da oficina com reforço e pode ser reequipada", t => {
  const { works, save } = shop();
  t.after(() => works.dispose());
  give(save, "barra_ferro", 9);
  assert.ok(works.craft("arma_ferro", 0.8).ok);
  const weapon = works.equipped()!;
  weapon.plus = 3;
  weapon.wear = weaponLife(weapon) - 2;
  assert.equal(works.wearWeapon(), false);
  assert.equal(works.wearWeapon(), true);
  assert.equal(works.equipped(), null);
  assert.ok(!works.equip(weapon.id).ok);
  assert.equal(readGear(save.gear).weapons[0].wear, weaponLife(weapon));
  assert.ok(works.mendPiece(weapon.id, false).ok);
  assert.ok(works.equip(weapon.id).ok);
  assert.equal(works.equipped()?.plus, 3);
});

test("infusões devolvem o frasco, dividem a recarga e recusam efeito repetido ou mais fraco", t => {
  const { works, save } = shop();
  t.after(() => works.dispose());
  give(save, "b:vidro", 2);
  give(save, "b:agua", 2);
  give(save, "b:folhas", 2);
  assert.ok(works.craft("frasco").ok);
  assert.ok(works.craft("pressa", 0.5, 2).ok);
  assert.equal(countOf(save, "b:agua"), 0);
  assert.equal(countOf(save, "balde"), 2);
  assert.equal(countOf(save, "frasco"), 0);
  assert.ok(works.drink("pressa").ok);
  assert.equal(works.miningBoost(), 1.2);
  give(save, "pressa_forte", 1);
  assert.ok(!works.drink("pressa_forte").ok);
  assert.equal(countOf(save, "frasco"), 1);
  works.tickKit(8);
  assert.ok(!works.drink("pressa").ok);
  assert.ok(works.drink("pressa_forte").ok);
  works.tickKit(9);
  assert.equal(works.miningBoost(), 1.4);
  assert.ok(!works.drink("pressa").ok);
  assert.equal(readGear(save.gear).kit.left.pressa_forte, 81);
  works.tickKit(81);
  assert.equal(works.miningBoost(), 1);
  give(save, "frasco", STACK);
  assert.ok(!works.drink("pressa").ok);
  assert.equal(countOf(save, "pressa"), 1);
});

test("o tônico devolve o balde e recusa lotes sem espaço antes de gastar água", t => {
  const { works, save } = shop();
  t.after(() => works.dispose());
  give(save, "balde", STACK - 1);
  give(save, "b:agua", 2);
  give(save, "b:folhas", 4);
  assert.ok(!works.craft("tonico", 0.5, 2).ok);
  assert.equal(countOf(save, "b:agua"), 2);
  assert.equal(countOf(save, "b:folhas"), 4);
  assert.ok(works.craft("tonico").ok);
  assert.ok(!works.craft("tonico").ok);
  assert.equal(countOf(save, "balde"), STACK);
  assert.equal(countOf(save, "tonico"), 1);
  assert.equal(countOf(save, "b:agua"), 1);
  assert.equal(countOf(save, "b:folhas"), 2);
});

test("um balde custa três barras e nenhuma receita, descarte ou uso inválido cria itens", t => {
  const { works, save, xp } = shop();
  t.after(() => works.dispose());
  give(save, "barra_ferro", 3);
  assert.equal(pay(save, [["barra_ferro", 2], ["barra_ferro", 2]]), false);
  assert.ok(works.craft("balde").ok);
  assert.equal(countOf(save, "balde"), 1);
  assert.equal(countOf(save, "barra_ferro"), 0);
  assert.ok(!works.discard("balde", -1).ok);
  assert.equal(countOf(save, "balde"), 1);
  give(save, "carvao", 2);
  give(save, "cobre", 4);
  assert.ok(works.craft("fundir_cobre", 0.5, 2).ok);
  assert.equal(xp(), 2);
  assert.ok(!works.craft("fundir_cobre", 0.5, 2).ok);
  assert.equal(xp(), 2);
});

test("uma partida antiga ou inválida não ganha equipamento fantasma nem efeitos permanentes", () => {
  const s = readGear(JSON.parse('{"items":{"elmo_cobre":-9},"kit":{"left":{"pressa":1e99},"worn":{"elmo":"elmo_cobre"}}}'));
  assert.equal(guardPercent(s), 0);
  assert.equal(s.kit.left.pressa, 90);
  assert.deepEqual(s.kit.worn, {});
  assert.deepEqual(readGear({ items: { fruta: 3 } }).kit.pieces, {});
});

test("alforje divide o espólio, aceita retiradas parciais e não duplica em cliques antigos", t => {
  const { works, save } = shop();
  t.after(() => works.dispose());
  assert.equal(works.store("ferro", STACK * 3 + 7), STACK * 3 + 7);
  assert.deepEqual(save.gear.reserve.map(e => e.n), [STACK, STACK, 7]);
  assert.equal(countOf(save, "ferro"), STACK);
  assert.ok(!works.withdraw(0, "ferro").ok);
  give(save, "ferro", -90);
  assert.ok(works.withdraw(0, "ferro").ok);
  assert.equal(save.gear.reserve[0].n, STACK - 90);
  assert.ok(!works.withdraw(0, "cobre").ok);
  assert.ok(works.deposit("ferro").ok);
  assert.equal(countOf(save, "ferro"), 0);
  assert.deepEqual(save.gear.reserve.map(e => e.n), [STACK, STACK, STACK - 83]);
  assert.deepEqual(readGear(save.gear).reserve, save.gear.reserve);
  const freeStacks = 1 + RESERVE_CAP - save.gear.reserve.length;
  assert.equal(works.store("cobre", STACK * 100), STACK * freeStacks);
  assert.equal(save.gear.reserve.length, RESERVE_CAP);
  assert.ok(!works.deposit("cobre").ok);
  assert.equal(countOf(save, "cobre"), STACK);
});

test("a forja aceita 48 armas, não cobra pela 49ª e reutiliza a vaga sem repetir o número da arma", t => {
  const { works, save } = shop();
  t.after(() => works.dispose());
  give(save, "barra_ferro", STACK);
  give(save, "b:madeira", STACK);
  for (let n = 0; n < WEAPON_CAP; n++) assert.ok(works.craft("arma_ferro").ok);
  assert.equal(save.gear.weapons.length, 48);
  const iron = countOf(save, "barra_ferro");
  const wood = countOf(save, "b:madeira");
  assert.ok(!works.craft("arma_ferro").ok);
  assert.equal(countOf(save, "barra_ferro"), iron);
  assert.equal(countOf(save, "b:madeira"), wood);
  assert.ok(works.melt(save.gear.weapons.at(-1)!.id).ok);
  assert.ok(works.craft("arma_ferro").ok);
  assert.equal(save.gear.weapons.at(-1)?.id, 49);
  assert.equal(new Set(save.gear.weapons.map(w => w.id)).size, WEAPON_CAP);
});

test("armaduras e amuleto continuam únicos e não podem ser empilhados no alforje", t => {
  const { works, save } = shop();
  t.after(() => works.dispose());
  for (const id of ["amuleto", "elmo_cobre", "peitoral_ferro", "escudo_mitril"] as const) {
    assert.equal(works.store(id, STACK), 1);
    assert.equal(works.store(id, 1), 0);
    assert.ok(!works.deposit(id).ok);
    assert.equal(countOf(save, id), 1);
  }
  assert.deepEqual(save.gear.reserve, []);
});

test("prêmios dependem do bioma, da caverna, do chefe e da arma da sorte", async () => {
  const { rollTreasure } = await import("./kit.ts");
  const random = (...draws: number[]) => () => draws.shift()!;
  assert.equal(rollTreasure("floresta", 0, false, false, random(0.15)), null);
  assert.deepEqual(rollTreasure("floresta", 0, false, true, random(0.15, 0.02)), ["b:folhas", 2]);
  assert.deepEqual(rollTreasure("trevas", 3, false, false, random(0.15, 0.85)), ["b:ametista", 3]);
  assert.deepEqual(rollTreasure("gelo", 0, true, false, random(0.65)), ["fortuna", 1]);
});

test("o amuleto divide a mão livre com o escudo e só salva uma vez quando equipado", t => {
  const { works, save } = shop();
  t.after(() => works.dispose());
  give(save, "barra_ouro", 3);
  give(save, "b:ametista", 4);
  give(save, "b:cristal", 2);
  assert.ok(works.craft("amuleto").ok);
  assert.equal(works.revive(), false);
  assert.ok(works.amulet().ok);
  give(save, "escudo_ferro", 1);
  assert.ok(works.dress("escudo_ferro").ok);
  assert.equal(works.revive(), false);
  assert.ok(works.amulet().ok);
  assert.equal(save.gear.kit.worn.escudo, undefined);
  assert.equal(readGear(save.gear).kit.amulet, true);
  assert.ok(!works.discard("amuleto", 1).ok);
  assert.ok(works.revive());
  assert.equal(countOf(save, "amuleto"), 0);
  assert.equal(works.revive(), false);
  assert.equal(save.gear.kit.amulet, false);
});

test("proteções acompanham os ossos, preservam heróis idênticos e liberam a malha ao trocar", async (t) => {
  const { Hero } = await import("./hero.ts");
  const { SkinnedMesh, Vector3 } = await import("three");
  const save = freshSave(17, rollSoul(() => 0.5), 0, 64, 0);
  const kit = save.gear.kit;
  kit.worn = { elmo: "elmo_ferro", peitoral: "peitoral_mitril", grevas: "grevas_cobre", botas: "botas_cobre", escudo: "escudo_ferro" };
  for (const cls of ["guerreiro", "arqueiro", "paladino"] as const) {
    const soul = { ...save.soul, cls };
    const hero = new Hero(soul);
    const twin = new Hero(soul);
    t.after(() => { hero.dispose(); twin.dispose(); });
    const shield = hero["shield"];
    const originalShield = shield?.geometry;
    hero.armor(kit);
    const layer = hero.mesh.getObjectByName("Armadura");
    assert.ok(layer instanceof SkinnedMesh);
    assert.equal(layer.skeleton, hero.mesh.skeleton);
    assert.equal(twin.mesh.getObjectByName("Armadura"), undefined);
    assert.equal(twin.mesh.geometry, hero.mesh.geometry);
    if (shield) {
      assert.notEqual(shield.geometry, originalShield);
      assert.equal(twin["shield"]!.geometry, originalShield);
    }
    hero.armor(kit);
    assert.equal(hero.mesh.getObjectByName("Armadura"), layer);
    hero.pose({ t: 2, dt: 1/60, phase: 1.4, speed: 4, grounded: true, vy: 0, roll: "none", rollU: 0 });
    hero.group.updateMatrixWorld(true);
    const pos = layer.geometry.getAttribute("position");
    const v = new Vector3();
    for (let i = 0; i < pos.count; i++) {
      layer.applyBoneTransform(i, v.fromBufferAttribute(pos, i));
      assert.ok(Number.isFinite(v.lengthSq()) && v.length() < 4);
    }
    let disposed = 0;
    layer.geometry.addEventListener("dispose", () => { disposed++; });
    hero.armor({ ...kit, worn: {} });
    assert.equal(disposed, 1);
    assert.equal(hero.mesh.getObjectByName("Armadura"), undefined);
    if (shield) assert.equal(shield.geometry, originalShield);
    hero.armor({ ...kit, worn: {}, amulet: true });
    assert.ok(hero.mesh.getObjectByName("Armadura"));
  }
});

test("a mesa oferece Fogo só para armas e salva os três níveis com o custo correto", async t => {
  const { CHARMS, CHARM_IDS, weaponStats } = await import("./gear.ts");
  const { works, save } = shop();
  t.after(() => works.dispose());
  assert.ok(CHARM_IDS.includes("fogo"));
  assert.match(CHARMS.fogo.text, /4 s por nível/);
  give(save, "barra_ferro", 9);
  assert.ok(works.craft("arma_ferro", 0.8).ok);
  const weapon = works.equipped()!;
  assert.equal(weaponStats(weapon).ignite, 0);
  assert.ok(!works.enchant("fogo", weapon.id).ok);
  give(save, "b:ametista", 12);
  give(save, "barra_ouro", 6);
  assert.ok(!works.enchant("fogo", "picareta").ok);
  let books = 0;
  t.mock.method(works, "shelves", () => books);
  for (const level of [1, 2, 3]) {
    if (level > 1) assert.ok(!works.enchant("fogo", weapon.id).ok);
    books = (level - 1) * 4;
    assert.ok(works.enchant("fogo", weapon.id).ok);
    assert.equal(countOf(save, "b:ametista"), 12 - level * (level + 1));
    assert.equal(countOf(save, "barra_ouro"), 6 - level * (level + 1) / 2);
    const saved = readGear(JSON.parse(JSON.stringify(save.gear))).weapons[0];
    assert.deepEqual(saved.charm, { id: "fogo", level });
    assert.equal(weaponStats(saved).ignite, 4 * level);
  }
  assert.ok(!works.enchant("fogo", weapon.id).ok);
});

test("Fogo substitui Brasa no mesmo golpe, causa dano até o fim e apaga na água", async () => {
  const { Combat } = await import("./combat.ts");
  const { weaponStats } = await import("./gear.ts");
  const weapon: import("./gear.ts").Weapon = { id: 1, metal: "draconita", family: "espada", quality: 1, plus: 0 };
  assert.equal(weaponStats(weapon).ignite, 3);
  weapon.charm = { id: "fogo", level: 2 };
  let arm: import("./gear.ts").Arm | null = weaponStats(weapon);
  const mob = { alive: true, x: 0, y: 0, z: -1, alt: 0, scale: 1, crown: 1.7, hp: 5000, max: 5000, kind: "lobo" } as unknown as import("./horde.ts").Mob;
  const burning = () => mob.fx?.dots.burn;
  let wet = false;
  let damage = 0;
  const c = new Combat({
    p: { x: 0, y: 0, z: 0, hp: 100, maxHp: 100, level: 1, grounded: true, skillCd: [] },
    mobs: [mob], arm: () => arm, immersed: () => wet,
    soul: () => ({ ...rollSoul(() => 0.5), cls: "guerreiro", race: "humano" }),
    hurtMob: (_m: unknown, dmg: number) => {
      arm = null; // Mesmo o último golpe antes de a arma quebrar aplica o encanto.
      damage += dmg;
      return dmg;
    },
    vfx: { bursts: { emit() {} }, show: { now: 0, titans: { prepare() {} }, legions: { prepare() {} } }, hit() {} },
  } as unknown as import("./combat.ts").Host);
  const src = { power: 50, dom: false, ult: false, hue: 0, fx: 0, fz: -1, ax: 0, az: 0, aimed: false };
  c["strike"](mob, src, 1, { basic: true });
  assert.deepEqual(burning(), { t: 8, n: 1, dps: 10 });
  damage = 0;
  for (let i = 0; i < 8 * 60; i++) c["stepStatus"](1 / 60);
  assert.equal(damage, 80);
  assert.equal(burning(), undefined);
  arm = weaponStats(weapon);
  c["strike"](mob, src, 1, { basic: true, st: "burn" });
  assert.deepEqual(burning(), { t: 8, n: 1, dps: 10 });
  wet = true;
  damage = 0;
  c["stepStatus"](0.5);
  assert.equal(damage, 0);
  assert.equal(burning(), undefined);
  arm = weaponStats(weapon);
  c["strike"](mob, src, 1, { basic: true });
  assert.equal(burning(), undefined);
});
