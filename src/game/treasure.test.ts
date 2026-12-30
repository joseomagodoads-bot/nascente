import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test, type TestContext } from "node:test";
import { PerspectiveCamera, Scene, Vector3 } from "three";

const base = new URL("./", import.meta.url);
registerHooks({
  resolve(spec, context, next) {
    if (spec.endsWith("?url&inline") || spec.endsWith("?worker&inline"))
      return { shortCircuit: true, url: "data:text/javascript,export default null" };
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

const { NascenteEngine } = await import("./engine.ts");
const { Horde } = await import("./horde.ts");
const { BOSS_BY_KIND, defOf } = await import("./bestiary.ts");
const { hunts } = await import("./hunts/rules.ts");
const { World, SPAWN_X, SPAWN_Z } = await import("./world.ts");
const { Works } = await import("./works.ts");
const { freshSave, unpackSave } = await import("./save.ts");
const { rollSoul } = await import("./content.ts");
const { Tempest, forecast } = await import("./tempest.ts");
const { countOf, give, stow, STACK, RESERVE_CAP } = await import("./gear.ts");
const { RELICS } = await import("./hunt-loot.ts");
const noop = () => {};

// O motor calcula dano e morte. Mantemos a mochila, a queda, a coleta
// e os registros de vitória, sem renderização, áudio ou reações da IA.
function field(t: TestContext, kind = "lobo", below = false) {
  const player = { x: 520.5, y: 64, z: 530.5, yaw: 0 };
  const soul = rollSoul(() => 0.5);
  soul.race = "humano";
  const save = freshSave(17, soul, player.x, player.y, player.z);
  const world = new World(save.seed, true, true, true, below);
  const messages: string[] = [];
  const say = (s: string) => messages.push(s);
  const works = new Works({
    player, save, world, scene: new Scene(), mark: noop, say, float: noop,
    chips: noop, gainXp: noop, worn: noop, held: () => "sword", busy: () => false,
  });
  t.after(() => works.dispose());
  const boss = BOSS_BY_KIND[kind] ?? null;
  const def = defOf(kind);
  const enemy = {
    kind, boss, def, hp: def.hp, max: def.hp, rank: "F", level: 1, alive: true, team: "wild",
    minion: false, x: 525.5, y: 64, z: 530.5, alt: 0, scale: 1, poise: 0, crown: 2,
  };
  const horde = Object.assign(Object.create(Horde.prototype), {
    hunts: { custom: () => false }, mobs: [enemy], struck: noop, zones: [], shots: [], ail: {},
    on: { save, audio: { triumph: noop }, shake: noop }, fx: { bursts: { emit: noop }, pillar: noop },
  });
  const engine = Object.assign(Object.create(NascenteEngine.prototype), {
    player, world, save, works, horde, say, below, audio: { hit: noop }, combat: { killed: noop },
    gainXp: noop, floatAt: noop, pushMob: noop, bursts: { emit: noop }, persist: noop,
  });
  const attack = () => engine.hurtMob(enemy, enemy.max, 1, 0);
  const settle = () => {
    let taken = 0;
    for (let i = 0; i < 100; i++) taken += works.stepDrops(1 / 60);
    return taken;
  };
  return { player, enemy, attack, save, world, works, engine, horde, messages, settle };
}

test("abate deixa o material no piso e a aproximação recolhe uma única vez", t => {
  const { player, enemy, attack, engine, save, world, settle } = field(t);
  t.mock.method(world, "solid", (_x: number, y: number) => y < 64);
  t.mock.method(Math, "random", () => 0.99);
  assert.ok(attack() > 0);
  assert.equal(attack(), 0);
  engine.killMob(enemy, true);
  assert.equal(save.kills, 1);
  assert.equal(settle(), 0);
  assert.equal(countOf(save, "caca:presa"), 0);
  const [drop] = save.groundDrops!;
  assert.equal(save.groundDrops!.length, 1);
  assert.equal(drop.id, "caca:presa");
  assert.equal(drop.y, 64);
  assert.equal(drop.vy, undefined);
  player.x = drop.x;
  assert.equal(settle(), 1);
  assert.equal(settle(), 0);
  assert.equal(countOf(save, "caca:presa"), 1);
  assert.deepEqual(save.groundDrops, []);
});

test("goblin dobra as duas matérias-primas, preserva o excesso e nunca duplica relíquias", t => {
  const { save, works, world, player, enemy, settle, attack } = field(t, "bossFloresta");
  t.mock.method(world, "solid", (_x: number, y: number) => y < 64);
  t.mock.method(Math, "random", () => 0.01);
  save.soul.race = "goblin";
  works.treasure("lobo", 0, 0, 0, true);
  assert.equal(countOf(save, "caca:presa"), 2);
  assert.equal(countOf(save, "caca:pele"), 2);
  give(save, "caca:casca", STACK);
  stow(save.gear, "caca:casca", STACK * RESERVE_CAP - 1);
  attack();
  attack();
  assert.equal(save.bosses?.bossFloresta?.n, 1);
  assert.deepEqual(save.groundDrops?.map(d => [d.id, d.count]), [["caca:casca", 2], ["reliquia:bossFloresta", 1]]);
  player.x = enemy.x;
  assert.equal(settle(), 2);
  assert.equal(countOf(save, "reliquia:bossFloresta"), 1);
  assert.equal(save.gear.reserve.at(-1)?.n, STACK);
  assert.deepEqual(save.groundDrops?.map(d => [d.id, d.count]), [["caca:casca", 1]]);
  give(save, "caca:casca", -1);
  assert.equal(settle(), 1);
  assert.equal(countOf(save, "caca:casca"), STACK);
  assert.deepEqual(save.groundDrops, []);
});

test("o duelo credita antes do retorno e mantém o desbloqueio original", t => {
  const { attack, horde, enemy, engine, save } = field(t, "galhardo");
  t.mock.method(Math, "random", () => 0.01);
  horde.hunts = { active: { region: "floresta", mode: "boss", enemy }, custom: () => true };
  attack();
  attack();
  assert.deepEqual(save.victories, ["floresta"]);
  assert.ok(engine.pendingReturn.includes(hunts.floresta.reward));
  assert.ok(engine.pendingReturn.includes(RELICS.galhardo.name));
  assert.equal(countOf(save, "caca:chifre"), 1);
  assert.equal(countOf(save, "reliquia:galhardo"), 1);
  assert.equal(save.groundDrops?.length ?? 0, 0);
});

test("mochila e alforje lotados no duelo deixam só o excedente na fogueira, inclusive no save", t => {
  const { attack, horde, enemy, engine, save, world, player, settle } = field(t, "galhardo");
  t.mock.method(Math, "random", () => 0.01);
  horde.hunts = { active: { region: "floresta", mode: "boss", enemy }, custom: () => true };
  give(save, "reliquia:galhardo", STACK);
  stow(save.gear, "caca:pele", STACK * RESERVE_CAP);
  attack();
  assert.ok(engine.pendingReturn.includes("fogueira"));
  assert.equal(countOf(save, "caca:chifre"), 1);
  const loaded = unpackSave(JSON.stringify(save), null)!;
  assert.equal(loaded.groundDrops?.length, 1);
  const [d] = loaded.groundDrops!;
  assert.deepEqual([d.id, d.count, d.x, d.z], ["reliquia:galhardo", 1, SPAWN_X, SPAWN_Z]);
  assert.equal(countOf(loaded, d.id), STACK);
  give(save, d.id, -1);
  Object.assign(player, { x: SPAWN_X, y: world.groundColumn(Math.floor(SPAWN_X), Math.floor(SPAWN_Z)), z: SPAWN_Z });
  assert.equal(settle(), 1);
  assert.equal(countOf(save, d.id), STACK);
});

test("invocados, aliados, treino e mortes ambientais não deixam espólio", t => {
  const { engine, attack, horde, enemy, save } = field(t);
  const initial = { ...save.gear.items };
  t.mock.method(Math, "random", () => 0.01);
  engine.killMob({ ...enemy, minion: true }, true);
  engine.killMob({ ...enemy, team: "ally" }, true);
  engine.killMob({ ...enemy }, false);
  horde.hunts = { active: { region: "floresta", mode: "training", enemy }, custom: () => true };
  assert.equal(attack(), 0);
  assert.equal(enemy.alive, true);
  assert.equal(save.groundDrops?.length ?? 0, 0);
  assert.deepEqual(save.gear.items, initial);
  assert.deepEqual(save.gear.reserve, []);
});

for (const practice of [false, true]) {
  test(practice ? "treino com Canglong não rende itens" : "Canglong entrega a recompensa no ar apenas uma vez", t => {
    const { player, engine, save, messages } = field(t);
    let seed = 1;
    while (!forecast(seed, 0, 19.5).dragon) seed++;
    const tempest = new Tempest(seed, { message: noop, damage: noop });
    if (practice) tempest.summon(0, 19.5);
    const pilot = Object.assign(player, { y: 154, flying: true, blocked: false, dead: false });
    tempest.step(1 / 60, 0, 19.5, pilot);
    assert.ok(tempest.hunting && tempest.head);
    const camera = new PerspectiveCamera();
    camera.position.copy(pilot);
    camera.lookAt(tempest.head.x, tempest.head.y, tempest.head.z);
    Object.assign(engine, { inFlight: true, tempest, camera, skyAim: new Vector3() });
    t.mock.method(Math, "random", () => 0.01);
    tempest.hp = 1;
    engine.skyAttack(100, "basic");
    engine.skyAttack(100, "basic");
    assert.equal(tempest.hp, 0);
    const n = practice ? 0 : 1;
    assert.equal(save.dragonKills ?? 0, n);
    assert.equal(save.kills, n);
    assert.equal(countOf(save, "caca:escama"), n);
    assert.equal(countOf(save, "reliquia:canglong"), n);
    assert.equal(save.groundDrops?.length ?? 0, 0);
    assert.equal(messages.length, 1);
    assert.ok(messages[0].includes(practice ? "treino" : RELICS.canglong.name));
  });
}

test("as seis espécies de fronteira preservam o minério regional como único bônus da caça", t => {
  for (const [kind, material] of Object.entries({
    oncaLiquen: "garra", bocaCipo: "seiva", tatuLaje: "quitina",
    quebraFalha: "cristal", vespaVidro: "ferrao", espelhoVivo: "luz",
  })) {
    const { save, works, enemy } = field(t, kind);
    const ore = enemy.def.ore!;
    assert.ok(ore);
    let rolls = 0;
    works.treasure(kind, 0, 64, 0, false, () => { rolls++; return .25; }, "F");
    assert.equal(rolls, 1);
    assert.deepEqual(save.groundDrops?.map(d => d.id), ["caca:" + material]);
    const before = countOf(save, ore);
    works.treasure(kind, 0, 64, 0, true, () => .25, "S");
    assert.equal(countOf(save, ore), before + 2);
    assert.equal(countOf(save, `caca:${material}`), 1);
  }
});

test("abates nas ruínas entram na mochila e preservam o espólio do mundo vivo", t => {
  t.mock.method(Math, "random", () => 0.01);
  for (const [kind, expected] of Object.entries({
    caoOssario: ["osso", "presa"], sineiroOco: ["malha", "espectro"],
    mariposaLuto: ["membrana", "seda"], titereiro: ["espectro"],
  })) {
    const { save, attack, works, engine } = field(t, kind, true);
    works.drop("b:pedra", 2, SPAWN_X, 64, SPAWN_Z);
    save.groundDrops = structuredClone(save.underDrops);
    const ground = structuredClone(save.groundDrops);
    const underGround = structuredClone(save.underDrops);
    assert.equal(engine.below, true);
    assert.ok(attack() > 0);
    assert.equal(attack(), 0);
    for (const item of expected) assert.equal(countOf(save, `caca:${item}`), 1, kind);
    assert.equal(countOf(save, "fio"), 0, "o fio é entregue apenas na conclusão da cena");
    assert.deepEqual(save.groundDrops, ground);
    assert.deepEqual(save.underDrops, underGround);
  }
});
