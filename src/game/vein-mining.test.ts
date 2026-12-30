import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { Object3D, PerspectiveCamera, Raycaster, Scene, Vector2 } from "three";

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

const { NascenteEngine } = await import("./engine.ts");
const { World, cellKey } = await import("./world.ts");
const { Works } = await import("./works.ts");
const { freshSave } = await import("./save.ts");
const { blockIndex, rollSoul } = await import("./content.ts");
const { TOOL_LIFE, countOf } = await import("./gear.ts");
const { ORE_IDS, ORES } = await import("./ores.ts");
const { ORE_BLOCK, M } = await import("./blocks.ts");
const { startStroke } = await import("./build-gesture.ts");
const noop = () => {};

// Mesmo mundo, raycaster, instâncias e regras do jogo, sem desenhar o quadro.
function field() {
  const world = new World(9);
  const player = {
    x: 530.5,
    y: 64,
    z: 617.5,
    yaw: 0,
    poseT: 0,
    grounded: true,
    air: 0,
    rollT: 0,
    dashT: 0,
  };
  const save = freshSave(
    9,
    rollSoul(() => 0.5),
    player.x,
    player.y,
    player.z,
  );
  const counters = { xp: 0, chips: 0 };
  const works = new Works({
    world,
    save,
    player,
    scene: new Scene(),
    mark: noop,
    say: noop,
    float: noop,
    chips: noop,
    gainXp: (n) => (counters.xp += n),
    worn: noop,
    held: () => "sword",
    busy: () => false,
  });
  const engine = Object.assign(Object.create(NascenteEngine.prototype), {
    world,
    works,
    save,
    player,
    req: { place: false, brk: false },
    build: true,
    mouseControls: true,
    block: blockIndex("terra"),
    camPitch: Math.atan2(1.05, 1),
    camYaw: 0,
    digWait: 0,
    placeWait: 0,
    towerWait: 0,
    shake: 0,
    down: new Set(),
    swim: {},
    camera: new PerspectiveCamera(70, 16 / 9, 0.05, 300),
    raycaster: new Raycaster(),
    ndc: new Vector2(),
    ghost: new Object3D(),
    terrain: { touch: noop },
    portals: { changed: noop },
    bursts: { emit: noop },
    say: noop,
    gainXp: (n: number) => (counters.xp += n),
    audio: { block: noop, deny: noop, chip: () => counters.chips++ },
  });
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++) {
      engine.stepConstruction(1 / 60);
      engine.req.brk = false;
    }
  };
  return { engine, world, works, save, player, counters, tick };
}

test("cada minério gerado em 3D responde à mira, verifica o nível e entrega o bruto no chão", (t) => {
  const { world, works, player, engine, save, tick, counters } = field();
  t.after(() => works.dispose());
  const seen = new Set<string>();
  for (const [a, b] of [
    [530, 616],
    [190, 770],
    [839, 811],
    [750, 109],
    [100, 461],
    [873, 422],
    [275, 155],
  ]) {
    for (const v of world.veinsNear(a, b, 32)) {
      const { x, y, z, ore } = v;
      if (seen.has(ore) || world.guard(x, z, y) || world.cell(x, y, z) || !world.solid(x, y - 1, z))
        continue;
      if (world.cell(x, y, z + 1) || world.cell(x, y + 1, z + 1)) continue;
      Object.assign(player, { x: x + 0.5, y, z: z + 1.5 });
      works.step(1.1, false);
      if (world.solid(x, y, z + 1)) continue;
      assert.equal(works.veinAt(x, y, z)?.id, v.id);
      assert.equal(world.cell(x, y, z), M.AIR);
      assert(world.solid(x, y, z), ore);
      const def = ORES[ore];
      save.gear.tools.picareta = def.need - 1;
      save.gear.wear.picareta = 0;
      engine.buildView();
      engine.aim();
      assert.deepEqual(engine.aimBreak, { x, y, z }, ore);
      assert.match(engine.excavation().why, /picareta/, ore);
      save.gear.tools.picareta = def.need;
      assert.equal(works.planAt(x, y, z).material, ORE_BLOCK[ore]);
      assert.equal(engine.excavation().why, "", ore);
      assert.match(engine.excavation().name, new RegExp(def.name, "i"));
      const before = counters.xp,
        chips = counters.chips;
      const mouse = seen.size % 2 === 0;
      engine.mouseControls = mouse;
      engine.startBuildStroke(
        mouse
          ? startStroke(1, -1000)
          : startStroke(2, -1000, 400, 225, { left: 0, top: 0, width: 800, height: 450 }),
      );
      tick(5);
      assert(engine.excavation().progress > 0, ore);
      for (let i = 0; i < 600 && works.veinAt(x, y, z); i++) tick();
      engine.endBuildStroke(false);
      assert(!world.solid(x, y, z), ore);
      assert(!world.carved.has(cellKey(x, y, z)), ore);
      assert.equal(save.gear.wear.picareta, 1, ore);
      assert.equal(counters.xp - before, def.xp);
      assert.equal(counters.chips - chips, def.hits);
      assert.equal(save.gear.veins.filter((row) => row[0] === v.id).length, 1);
      assert.equal(countOf(save, ore), 0);
      assert.equal(save.groundDrops?.filter((row) => row.id === ore).length, 1, ore);
      assert.equal(works.strike({ kind: "vein", vein: v, x, y, z }, true), null);
      seen.add(ore);
    }
  }
  assert.deepEqual(seen, new Set(ORE_IDS));
});

test("segurar retoma as batidas da exploração e só recolhe o minério ao se aproximar", (t) => {
  const { world, works, save, player, engine, tick } = field();
  t.after(() => works.dispose());
  const x = 530,
    y = 64,
    z = 616;
  save.gear.tools.picareta = 1;
  player.yaw = Math.PI;
  works.step(0.1, true, 0);
  const target = works.target!;
  assert.equal(target.kind, "vein");
  assert.equal(works.strike(target)?.broke, false);
  assert.equal(works.hud()?.left, 1 - 1 / ORES.carvao.hits);
  works.step(0.1, false);
  player.z = z + 4.5;
  engine.camPitch = Math.atan2(1.05, 4);
  engine.down.add("KeyX");
  tick(5);
  assert(engine.excavation().progress > 1 / ORES.carvao.hits);
  engine.down.clear();
  tick(40);
  assert(world.solid(x, y, z));
  assert.equal(works.planAt(x, y, z).vein?.done, 1);
  engine.down.add("KeyX");
  for (let i = 0; i < 120 && works.veinAt(x, y, z); i++) tick();
  assert(!world.solid(x, y, z));
  for (let i = 0; i < 90; i++) works.stepDrops(1 / 60);
  assert.equal(countOf(save, "carvao"), 0);
  assert.equal(save.groundDrops?.find((d) => d.id === "carvao")?.y, y);
  player.z = z + 0.5;
  works.stepDrops(1 / 60);
  assert(countOf(save, "carvao") > 0);
});

test("obstáculo, ferramenta errada ou gasta e terreno alheio barram o veio sem cobrar uso", (t) => {
  const { world, works, save, player } = field();
  t.after(() => works.dispose());
  const x = 530,
    y = 64,
    z = 616;
  const vein = works.veinAt(x, y, z)!;
  const target = { kind: "vein" as const, vein, x, y, z };
  save.gear.tools.picareta = 1;
  save.gear.selectedTool = "pa";
  assert(!works.may("dig", x, y, z).ok);
  assert.equal(works.strike(target), null);
  save.gear.selectedTool = "auto";
  save.gear.wear.picareta = TOOL_LIFE[1];
  assert(!works.may("dig", x, y, z).ok);
  assert.equal(works.strike(target), null);
  save.gear.wear.picareta = 0;
  player.z = z + 2.5;
  assert(world.placeCell(x, y, z + 1, blockIndex("pedra")));
  assert(!works.may("dig", x, y, z).ok);
  assert.equal(works.strike(target), null);
  assert.equal(works.strike(target, true), null);
  world.breakCell(x, y, z + 1);
  assert(works.may("dig", x, y, z).ok);
  save.gear.plots.push({
    id: "alheio",
    owner: "outro",
    ownerName: "Lia",
    x,
    y,
    z,
    r: 3,
    friends: [],
  });
  assert(!works.may("dig", x, y, z).ok);
  assert.equal(works.strike(target), null);
  assert.equal(save.gear.wear.picareta, 0);
  assert.equal(save.groundDrops?.length ?? 0, 0);
});

test("bruto colocado volta inteiro, sem experiência, desgaste, fartura ou ressonância", (t) => {
  const { world, works, save, engine, counters } = field();
  t.after(() => works.dispose());
  const x = 529,
    y = 64,
    z = 616;
  save.gear.tools.picareta = 8;
  save.gear.charms.picareta = { fartura: 3, ressonancia: 3 };
  save.gear.kit.left.fortuna = 120;
  for (const ore of ORE_IDS) {
    const i = blockIndex(`bruto_${ore}`);
    assert(world.placeCell(x, y, z, i), ore);
    const plan = works.planAt(x, y, z);
    assert.equal(plan.placed, i);
    assert.equal(plan.label, "Desmontar");
    engine.finishDig(x, y, z, plan.material);
    const item = save.groundDrops?.at(-1);
    assert.equal(item?.id, "b:bruto_" + ore);
    assert.equal(item?.count, 1);
  }
  assert.equal(counters.xp, 0);
  assert.equal(save.gear.wear.picareta, 0);
  assert.equal(save.groundDrops?.length, ORE_IDS.length);
});

test("a rocha natural de cada tipo solta minério bruto em vez do bloco compactado", (t) => {
  const { world, works, player, save, engine, counters } = field();
  t.after(() => works.dispose());
  const found = new Set<string>();
  for (const [a, b] of [
    [530, 616],
    [190, 770],
    [839, 811],
    [750, 109],
    [100, 461],
    [873, 422],
    [275, 155],
  ]) {
    for (const v of world.veinsNear(a, b, 32)) {
      const { ore } = v;
      if (found.has(ore)) continue;
      const material = ORE_BLOCK[ore];
      Object.assign(player, { x: v.x + 0.5, y: v.y, z: v.z + 0.5 });
      save.gear.tools.picareta = ORES[ore].need;
      save.gear.wear.picareta = 0;
      search: for (let dx = -3; dx <= 3; dx++)
        for (let dz = -3; dz <= 3; dz++)
          for (let dy = -2; dy <= 3; dy++) {
            const x = v.x + dx,
              y = v.y + dy,
              z = v.z + dz;
            if (world.cell(x, y, z) !== material || !works.may("dig", x, y, z).ok) continue;
            const before = counters.xp;
            engine.finishDig(x, y, z, material);
            assert.equal(save.groundDrops?.at(-1)?.id, ore);
            assert.equal(counters.xp - before, Math.ceil(ORES[ore].xp / 2));
            assert.equal(save.gear.wear.picareta, 1);
            assert(world.carved.has(cellKey(x, y, z)));
            found.add(ore);
            break search;
          }
    }
  }
  assert.deepEqual(found, new Set(ORE_IDS));
});

test("o veio esgotado respeita a obra durante o renascimento e volta ao liberar a célula", (t) => {
  const { world, works, save } = field();
  t.after(() => works.dispose());
  const x = 530,
    y = 64,
    z = 616;
  const vein = works.veinAt(x, y, z)!;
  save.gear.tools.picareta = 1;
  for (let i = 0; i < ORES.carvao.hits; i++) works.strike({ kind: "vein", vein, x, y, z });
  assert.equal(works.veinAt(x, y, z), undefined);
  assert(world.placeCell(x, y, z, blockIndex("bruto_ferro")));
  const future = Date.now() + ORES.carvao.back * 1000 + 1000;
  t.mock.method(Date, "now", () => future);
  works.step(1.1, false);
  assert.equal(works.veinAt(x, y, z), undefined);
  assert.equal(world.cell(x, y, z), M.IRON);
  assert.equal(world.breakCell(x, y, z), blockIndex("bruto_ferro"));
  works.step(1.1, false);
  assert.equal(works.veinAt(x, y, z)?.id, vein.id);
  assert.equal(works.planAt(x, y, z).vein?.done, 0);
});

test("a mira alcança a ponta exposta do veio e não atravessa uma parede completa", (t) => {
  const { world, works, player, engine, save, tick } = field();
  t.after(() => works.dispose());
  const x = 530, y = 64, z = 616;
  player.z = z + 2.5;
  save.gear.tools.picareta = 1;
  const wall = blockIndex("pedra");
  assert(world.placeCell(x, y, z + 1, wall));
  engine.camPitch = Math.atan2(0.67, 2);
  engine.buildView();
  engine.aim();
  assert.deepEqual(engine.aimBreak, { x, y, z });
  assert.equal(engine.excavation().why, "");
  assert.equal(engine.buildIssue(engine.aimBreak, engine.aimPlace, "Colocar", true), "");
  const vein = works.veinAt(x, y, z)!;
  assert(world.placeCell(x, y + 1, z + 1, wall));
  assert.match(engine.buildIssue(engine.aimBreak, engine.aimPlace, "Colocar", true), /atrás de um bloco/);
  assert.equal(works.strike({ kind: "vein", vein, x, y, z }, true, engine.raycaster.ray.direction), null);
  assert.equal(works.planAt(x, y, z).vein?.done, 0);
  assert.equal(world.breakCell(x, y + 1, z + 1), wall);
  engine.down.add("KeyX");
  for (let i = 0; i < 150 && works.veinAt(x, y, z); i++) tick();
  assert.equal(works.veinAt(x, y, z), undefined);
  assert.equal(world.cell(x, y, z + 1), M.STONE);
  assert.equal(save.gear.wear.picareta, 1);
  assert.equal(save.groundDrops?.filter((d) => d.id === "carvao").length, 1);
});

test("uma escavação sob o veio remove a colisão até repor o apoio", (t) => {
  const { world, works, save } = field();
  t.after(() => works.dispose());
  const x = 530, y = 64, z = 616;
  const id = works.veinAt(x, y, z)!.id;
  assert.notEqual(world.breakCell(x, y - 1, z), null);
  works.step(1.1, false);
  assert.equal(works.veinAt(x, y, z), undefined);
  assert(!world.solid(x, y, z));
  assert(world.placeCell(x, y - 1, z, blockIndex("pedra")));
  works.step(1.1, false);
  assert.equal(works.veinAt(x, y, z)?.id, id);
  assert(world.solid(x, y, z));
  assert.equal(save.groundDrops?.length ?? 0, 0);
});
