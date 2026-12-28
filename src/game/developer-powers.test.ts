import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { Mesh, Scene } from "three";

// As mesmas regras de importação do teste de coleta, sem uma tela ou um Worker.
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
    const source = stripTypeScriptTypes(readFileSync(new URL(url), "utf8"), {
      mode: "transform",
      sourceUrl: url,
    });
    return { shortCircuit: true, format: "module", source };
  },
});

// Exercita a compilação do desenvolvedor somente neste processo de teste.
Object.defineProperty(globalThis, "__NASCENTE_OWNER__", { value:true, configurable:true });
const { NascenteEngine } = await import("./engine.ts");
const { Horde } = await import("./horde.ts");
const { BOSS_BY_KIND, defOf } = await import("./bestiary.ts");
const { hunts, regions, MONSTERS } = await import("./hunts/rules.ts");
const { World, SPAWN_X, SPAWN_Y, SPAWN_Z, MIN_Y, LIMIT } = await import("./world.ts");
const { Works } = await import("./works.ts");
const { freshSave } = await import("./save.ts");
const { developerSoul } = await import("./developer.ts");
const { M, MATTER, DEFS } = await import("./blocks.ts");
const { digPlan } = await import("./mining.ts");
const noop = () => {};

function soul(owner: boolean) {
  const s = developerSoul();
  if (!owner) delete s.developer;
  return s;
}

// O motor faz o dano e a morte. Desligamos apenas a cena, a IA de reação e os sons.
function battle(kind: string, owner = true) {
  const save = freshSave(17, soul(owner), 520, 64, 530);
  const boss = BOSS_BY_KIND[kind] ?? null;
  const def = defOf(kind);
  const max = boss?.hp ?? def.hp;
  const enemy = {
    kind, boss, def, hp: max, max, alive: true, rank: "SSS+", level: 10, team: "wild",
    x: 521, y: 64, z: 530, scale: 1, poise: 0, crown: 2, alt: 0, asleep: 0,
    ghost: 0, guard: 2, wardT: 3, wardDr: 1, daze: 0,
  };
  const horde = Object.assign(Object.create(Horde.prototype), {
    struck: noop, mobs: [enemy], shots: [], zones: [], ail: {},
    on: { save, audio: { triumph: noop }, shake: noop },
    fx: { bursts: { emit: noop }, pillar: noop },
    hunts: { custom: () => false },
  });
  const reward = { xp: 0, kills: 0, loot: 0 };
  const engine = Object.assign(Object.create(NascenteEngine.prototype), {
    player: { x: 520, y: 64, z: 530 }, horde, save, audio: { hit: noop }, say: noop,
    works: { wearWeapon: () => false, store: noop, treasure: () => reward.loot++, gain: noop },
    combat: { killed: () => reward.kills++ }, world: { biomeId: () => "floresta", caveAt: () => 0 },
    gainXp: (n: number) => reward.xp += n, floatAt: noop, pushMob: noop, bursts: { emit: noop },
  });
  return { engine, horde, enemy, reward, save };
}

test("??? derruba os chefes do mundo e das caçadas com um acerto e recebe uma única vitória", () => {
  assert.equal(Object.keys(BOSS_BY_KIND).length + regions.length, 17);
  for (const kind of Object.keys(BOSS_BY_KIND)) {
    const { engine, enemy, reward, save } = battle(kind);
    assert.equal(engine.hurtMob(enemy, 1, 1, 0, true), enemy.max, kind);
    assert.equal(enemy.alive, false);
    assert.equal(engine.hurtMob(enemy, 1, 1, 0, true), 0);
    assert.equal(save.bosses?.[kind]?.n, 1);
    assert.equal(save.kills, 1);
    assert.deepEqual(reward, { kills: 1, xp: BOSS_BY_KIND[kind].xp, loot: 1 });
  }
  for (const region of regions) {
    const { kind } = hunts[region];
    const { engine, horde, enemy, save } = battle(kind);
    enemy.max = enemy.hp = MONSTERS[kind].hp;
    horde.hunts = { active: { mode: "boss", region, enemy }, custom: () => true };
    engine.hurtMob(enemy, 1, 1, 0);
    assert.equal(enemy.alive, false, kind);
    assert.deepEqual(save.victories, [region]);
    assert.ok(engine.pendingReturn.includes(hunts[region].reward));
  }
});

test("o golpe atravessa guarda, escudo e renascimento sem fortalecer aliados nem heróis normais", () => {
  const { engine, enemy } = battle("bandido");
  assert.equal(engine.hurtMob(enemy, 1, 0, 0, true), enemy.max);
  assert.equal(enemy.alive, false);
  const normal = battle("bandido", false);
  assert.equal(normal.engine.hurtMob(normal.enemy, 1, 0, 0, true), 0);
  const ally = battle("lobo");
  ally.enemy.wardT = 0;
  assert.equal(ally.engine.hurtMob(ally.enemy, 1, 0, 0, false, false, "ally"), 1);
  assert.equal(ally.enemy.alive, true);
});

test("o poder não atinge aliados, alvos intangíveis, refúgio, treino ou chefes adormecidos", () => {
  const { engine, enemy, horde, save } = battle(Object.keys(BOSS_BY_KIND)[0]);
  enemy.team = "ally";
  const hit = () => engine.hurtMob(enemy, 1, 0, 0);
  assert.equal(hit(), 0);
  enemy.team = "wild"; enemy.asleep = 1;
  assert.equal(hit(), 0);
  enemy.asleep = 0; enemy.ghost = 1;
  assert.equal(hit(), 0);
  enemy.ghost = 0;
  horde.hunts = { active: { mode: "training", enemy }, custom: () => true };
  assert.equal(hit(), 0);
  horde.hunts.active = null;
  engine.player = { x: SPAWN_X, y: SPAWN_Y, z: SPAWN_Z };
  assert.equal(hit(), 0);
  assert.equal(save.kills, 0);
});

function field(owner = true) {
  const player = { x: 520.5, y: 64, z: 530.5, yaw: 0 };
  const save = freshSave(17, soul(owner), player.x, player.y, player.z);
  save.gear.selectedTool = "pa";
  const world = new World(save.seed, true);
  const works = new Works({
    world, save, player, scene: new Scene(), mark: noop, say: noop, float: noop,
    chips: noop, gainXp: noop, worn: noop, held: () => "sword", busy: () => false,
  });
  return { player, world, works, save };
}

test("a mão extrai minérios raros sem picareta e mantém a proteção do mundo", t => {
  const { works, world, player, save } = field();
  t.after(() => works.dispose());
  for (const m of [M.MAGISTREL, M.INFERNIUM, M.ABYSSLOG, M.OBSIDIAN]) {
    assert.ok(digPlan(save.gear, m).why);
    const plan = digPlan(save.gear, m, undefined, true);
    assert.equal(plan.seconds, 0);
    assert.equal(plan.why, "");
  }
  for (const m of [M.AIR, M.LAVA, M.BEDROCK]) assert.ok(digPlan(save.gear, m, undefined, true).why);
  Object.assign(player, { x: SPAWN_X, y: SPAWN_Y, z: SPAWN_Z });
  assert.equal(works.may("dig", Math.floor(player.x), player.y - 1, Math.floor(player.z)).ok, false);
  Object.assign(player, { x: 520.5, y: MIN_Y + 1, z: 530.5 });
  assert.equal(works.may("dig", 520, MIN_Y - 1, 530).ok, false);
  Object.assign(player, { x: LIMIT - .4, y: 1 });
  assert.equal(works.may("dig", LIMIT, 1, 530).ok, false);
  Object.assign(player, { x: 520.5, y: 64 });
  const vein = { x: 521, y: 64, z: 530, id: 1, ore: "magistrel" as const };
  const target = { kind: "vein" as const, ...vein, vein };
  works.target = target;
  assert.deepEqual(works.begin(), { tool: "picareta", level: 0, speed: 3 });
  assert.match(works.hud()!.detail, /À mão/);
  const wear = { ...save.gear.wear };
  assert.ok(works.strike(target)?.broke);
  assert.equal(works.strike(target), null);
  assert.ok(save.groundDrops?.some(item => item.id === "magistrel"));
  assert.deepEqual(save.gear.wear, wear);
});

test("??? derruba uma árvore inteira e obtém madeira sem gastar um machado", t => {
  const { works, world, player, save } = field();
  t.after(() => works.dispose());
  save.gear.tools.machado = 2;
  for (let x = 500; x < 600; x++) for (let z = 500; z < 600; z++) {
    const tree = world.treeAt(x,z);
    if (!tree || MATTER[tree.log] !== "madeira") continue;
    const y = tree.y + 1;
    const live = world.treeOf(x, y, z);
    if (!live || world.guard(x,z,y)) continue;
    Object.assign(player, { x: x + .5, y: y - 1, z: z + 1.5 });
    assert.equal(works.planAt(x, y, z).seconds, 0);
    const target = { kind: "tree" as const, x, y, z, id: live.id, drop: DEFS[tree.log].drop };
    const wear = save.gear.wear.machado;
    assert.ok(works.strike(target,true)?.broke);
    assert.equal(world.treeOf(x, y, z), null);
    assert.ok(save.groundDrops?.some(item => item.id === "b:madeira"));
    assert.equal(save.gear.wear.machado, wear);
    return;
  }
  assert.fail("A semente deveria conter madeira.");
});

test("o soco de ??? guarda a arma e a devolve na volta ao combate", async t => {
  const { Hero } = await import("./hero.ts");
  const { engine, save } = battle("bandido");
  const hero = new Hero(save.soul);
  t.after(() => hero.dispose());
  const weapon = hero.group.getObjectsByProperty("isMesh", true).find(o => o instanceof Mesh && o.geometry === hero.weapon.main);
  assert.ok(weapon?.visible);
  Object.assign(engine, {
    hero, build: true, toolKey: "", digWait: .09, swim: {}, t: 1, planar: 0, turn: 0, strafe: 0,
    combat: { cls: { hue: 0 }, basic: {} }, paintTrail: noop,
  });
  Object.assign(engine.player, { grounded: true, phase: 0, yaw: 0, face: 0, poseT: 0, vy: 0, rollT: 0, visual: 1 });
  engine.poseBody(.05, 0, 0, 0);
  assert.equal(weapon.visible, false);
  assert.equal(engine.toolMesh.children.length, 0);
  assert.ok(hero.bones.wristR.matrixWorld.elements.every(Number.isFinite));
  engine.build = false;
  engine.poseBody(.05, 0, 0, 0);
  assert.equal(weapon.visible, true);
});
