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

const { rollSoul, blockIndex } = await import("./content.ts");
const { M } = await import("./blocks.ts");
const { freshSave, unpackSave } = await import("./save.ts");
const { World, MIN_Y, cellKey } = await import("./world.ts");
const { give, countOf, RECIPES, STACK } = await import("./gear.ts");
const { growth, harvest, plant, nearestKiln, ignite, collect, fellSeconds } =
  await import("./homestead.ts");
const { FarmView, GoldenDepths, lostInVoid } = await import("./depths-view.ts");
const { NascenteEngine } = await import("./engine.ts");
const { Works } = await import("./works.ts");
const start = () => freshSave(9, rollSoul(), 41, 64, 50);

test("a mochila antiga ganha canteiros e sementes uma vez, sem deslocar blocos", () => {
  const s = start();
  s.bag = s.bag.slice(0, 46);
  s.bag[44] = 2;
  s.bag[45] = 6;
  const a = unpackSave(JSON.stringify(s), null)!;
  assert.equal(a.bag[44], 2);
  assert.equal(a.bag[45], 6);
  assert.equal(countOf(a, "b:sementes"), 3);
  give(a, "b:sementes", -3);
  assert.equal(countOf(unpackSave(JSON.stringify(a), null)!, "b:sementes"), 0);
});

test("plantio, irrigação e colheita sobrevivem a recarga e não duplicam sementes", () => {
  const s = start(),
    key = cellKey(-15, 61, 7);
  assert(!plant(s, key, M.STONE, true, 0).ok);
  assert(plant(s, key, M.SOIL, true, 1000).ok);
  assert(!plant(s, key, M.SOIL, true, 1000).ok);
  assert.equal(growth(s.crops![0], 19000), 0.5);
  const a = unpackSave(JSON.stringify(s), null)!;
  assert.equal(countOf(a, "b:sementes"), 2);
  assert(plant(a, cellKey(3, 62, 9), M.DIRT, false, 1000).ok);
  assert.equal(a.crops?.[1].ripe, 121000);
  const scene = new Scene(),
    view = new FarmView(scene);
  view.update(a, -13, 62, 7, 4, 37000);
  assert(scene.getObjectByName("Trigo e brasas")?.visible);
  view.dispose();
  assert.equal(scene.children.length, 0);
  assert(collect(a, key, 38000).ok === false);
  assert(harvest(a, key, 37000).ok);
  assert(!harvest(a, key, 37001).ok);
  assert.equal(countOf(a, "trigo"), 2);
  assert.equal(countOf(a, "b:sementes"), 3);
  assert(harvest(a, cellKey(3, 62, 9), 12000).ok);
  assert.equal(countOf(a, "trigo"), 2);
  assert.equal(countOf(a, "b:sementes"), 4);
});

test("uma fornalha negativa usa o custo inteiro, trava o lote e protege contra cobrança dupla", () => {
  const s = start(),
    key = cellKey(0, -126, -1),
    t = blockIndex("fornalha");
  s.placed.push({ k: key, t });
  const placed = new Map([[key, t]]);
  assert.equal(nearestKiln(placed, { x: 0.5, y: -126, z: 1 }), key);
  assert.equal(nearestKiln(placed, { x: 0.5, y: 64, z: 1 }), undefined);
  const r = RECIPES.find((r) => r.id === "assar_pao")!;
  give(s, "trigo", 6);
  give(s, "carvao", 2);
  assert(!ignite(s, key, r, 3, 1000).ok);
  assert.equal(countOf(s, "carvao"), 2);
  assert(ignite(s, key, r, 2, 1000).ok);
  assert(!ignite(s, key, r, 1, 1000).ok);
  assert.equal(countOf(s, "carvao"), 0);
  assert.equal(countOf(s, "trigo"), 0);
  const a = unpackSave(JSON.stringify(s), null)!;
  const when = a.burns![0].end;
  assert(!collect(a, key, when - 1).ok);
  give(a, "pao", STACK);
  assert(!collect(a, key, when).ok);
  give(a, "pao", -STACK);
  assert(collect(a, key, when + 100).ok);
  assert(!collect(a, key, when + 101).ok);
  assert.equal(countOf(a, "pao"), 4);
});

test("o modo de construção planta e colhe sem destruir o canteiro ao manter o botão", () => {
  const save = start(),
    key = cellKey(41, 63, 49);
  const noop = () => {};
  const engine = Object.assign(Object.create(NascenteEngine.prototype), {
    save,
    build: true,
    player: { x: 41, y: 64, z: 50, dashT: 0, rollT: 0 },
    block: blockIndex("sementes"),
    aimBreak: { x: 41, y: 63, z: 49 },
    world: { inBounds: () => true, solid: () => false, isWater: () => false, cell: () => M.SOIL },
    works: { may: () => ({ ok: true }) },
    flow: { look: () => null },
    lava: { look: () => null },
    audio: { block: noop, loot: noop },
    say: noop,
    persist: noop,
    req: { brk: true },
    holdMain: true,
    holdDig: false,
    digWait: 0,
  });
  engine.doPlace();
  assert.equal(save.crops![0].key, key);
  save.crops![0].ripe = Date.now() - 1;
  engine.stepDig(1 / 60);
  engine.stepDig(1 / 60);
  assert.equal(countOf(save, "trigo"), 2);
  assert.equal(engine.dig, null);
});

test("um machado corta mais depressa e um tronco de seção dupla demora mais", () => {
  assert(fellSeconds(9, 3, 2, 1) > fellSeconds(9, 1, 2, 1));
  assert(fellSeconds(15, 1, 2, 1) > fellSeconds(6, 1, 2, 1));
  assert(fellSeconds(9, 3, 2, 1) > fellSeconds(9, 3, 4, 1));
});

test("a miragem surge só perto do fundo sem preencher a grade nem consumir pedaços de terreno", () => {
  const world = new World(9),
    scene = new Scene(),
    depths = new GoldenDepths(scene, world);
  const chunks = world.activeChunks;
  depths.update(528, 64, 562, 0);
  assert.equal(scene.children.length, 0);
  depths.update(528, -207, 562, 1);
  assert.equal(scene.children.length, 2);
  assert.equal(world.activeChunks, chunks);
  assert.equal(world.placed.size, 0);
  assert.equal(world.solid(528, MIN_Y - 2, 562), false);
  assert(!lostInVoid(-2));
  assert(!lostInVoid(MIN_Y));
  assert(lostInVoid(MIN_Y - 12));
  depths.update(528, 64, 562, 2);
  assert.equal(scene.children.length, 0);
  depths.dispose();
});

test("retomar uma galeria a Y zero ou negativa respeita chão e pé-direito", () => {
  const base = start();
  for (const y of [0, -91, -211]) {
    const player = {};
    const noop = () => {};
    const engine = Object.assign(Object.create(NascenteEngine.prototype), {
      player,
      save: base,
      resetIntent: noop,
      swim: { reset: noop },
      combat: { stamMax: 100 },
      world: { standY: () => 67, solid: () => false, waterSurface: () => null, floorY: () => y },
    });
    engine.putPlayer(1, 1, y);
    assert.equal(engine.player.y, y);
  }
});
test("a pá fixada barra a quebra de pedra, inclusive com picareta na mochila", () => {
  const save = start();
  save.gear.tools.pa = 3;
  save.gear.tools.picareta = 4;
  const world = { placed: new Map(), carved: new Set(), guard: () => null, cell: () => M.STONE };
  const works = Object.assign(Object.create(Works.prototype), {
    host: { save, world, player: { x: 0, y: -60, z: 0 } },
    gear: save.gear,
    stations: () => [],
  });
  save.gear.selectedTool = "pa";
  assert.equal(works.may("dig", 0, -61, 0).ok, false);
  save.gear.selectedTool = "picareta";
  assert.equal(works.may("dig", 0, -61, 0).ok, true);
});

test("a torta assada entra na cura rápida, é consumida uma vez e cura 55%", () => {
  const save = start();
  const noop = () => {};
  const player = { hp: 30, maxHp: 100, dead: false };
  const engine = Object.assign(Object.create(NascenteEngine.prototype), {
    save, player, audio: { consume: noop }, drinkCd: 0,
    combat: { mend: (n: number) => { player.hp += n; } },
    persist: noop, pushHud: noop, say: noop,
  });
  give(save, "torta", 2);
  assert.equal(engine.ration(), "torta");
  engine.snack();
  assert.equal(player.hp, 85);
  assert.equal(countOf(save, "torta"), 1);
  assert(!engine.use("torta").ok);
  assert.equal(countOf(save, "torta"), 1);
});
