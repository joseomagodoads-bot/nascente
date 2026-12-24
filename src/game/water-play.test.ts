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
    if (spec === "@/game/block-icon") return { shortCircuit: true, url: "data:text/javascript,export function bindBlockPixels() {}" };
    if (spec.endsWith("?url&inline") || spec.endsWith("?worker&inline")) return { shortCircuit: true, url: "data:text/javascript,export default null" };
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
const { World, WATER } = await import("./world.ts");
const { Works } = await import("./works.ts");
const { Flow } = await import("./flow.ts");
const { freshSave } = await import("./save.ts");
const { WATER_BLOCK, rollSoul } = await import("./content.ts");
const { STACK } = await import("./gear.ts");
const { Swimmer, BREATH } = await import("./swim.ts");

const noop = () => {};
const idle = { x: 0, z: 0, push: 0, up: false, down: false, leap: false, pitch: 0, speed: 5, fast: false };

function actor(x: number, y: number, z: number) {
  return { x, y, z, yaw: 0, vy: 0, visual: 1.08, grounded: true, air: 0, dead: false, invuln: 0, stamina: 10, rollT: 0, dashT: 0 };
}

// Exercita os comandos reais sem inicializar uma tela ou um dispositivo de som.
function game(seed: number, x: number, z: number) {
  const world = new World(seed, true);
  const y = world.groundColumn(x, z);
  const player = actor(x + 2.5, y, z + 0.5);
  const scene = new Scene();
  const save = freshSave(seed, rollSoul(() => 0.5), player.x, y, player.z);
  const works = new Works({
    world, save, player, scene, mark: noop, say: noop, float: noop, chips: noop,
    gainXp: noop, worn: noop, held: () => "sword", busy: () => false,
  });
  const flow = new Flow(world, scene, {} as import("./atmosphere").SkyUniforms, {});
  flow.update(x, z, 0, 0);
  const target = { x, y, z };
  const req = { brk: false };
  const setup = {
    world, save, player, works, build: true, flow, req, block: WATER_BLOCK, holdDig: true,
    aimBreak: target, aimPlace: target, digWait: 0, dig: null, down: new Set<string>(),
    audio: { deny: noop, splash: noop }, say: noop,
  };
  const engine = Object.assign(Object.create(NascenteEngine.prototype), setup) as typeof setup & {
    stepDig(dt: number): void; doPlace(): void;
  };
  const click = () => {
    req.brk = true;
    engine.stepDig(1 / 60);
    req.brk = false;
  };
  return { engine, click, y, flow, world, bag: save.bag, dispose() { flow.dispose(); works.dispose(); } };
}

test("recolher em um rio dá uma unidade por gesto, mesmo com o botão segurado", (t) => {
  const g = game(339, 335, -116);
  t.after(g.dispose);
  g.engine.aimBreak = { x: 334, y: WATER - 1, z: -116 };
  g.click();
  for (let i = 0; i < 120; i++) g.engine.stepDig(1 / 60);
  assert.equal(g.bag[WATER_BLOCK], 1);
  g.click();
  assert.equal(g.bag[WATER_BLOCK], 2);
  g.engine.player.x += 16;
  g.click();
  assert.equal(g.bag[WATER_BLOCK], 2, "nem o clique em uma mira antiga ultrapassa o alcance");
});

test("a mochila só gasta água em lugar válido e só recupera a nascente uma vez", (t) => {
  const x = 607, z = 700;
  const { engine, click, flow, y, bag, dispose } = game(9, x, z);
  t.after(dispose);
  bag[WATER_BLOCK] = 2;
  engine.doPlace();
  engine.doPlace();
  assert.equal(bag[WATER_BLOCK], 1);
  assert.equal(flow.source(x, y, z), "player");
  bag[WATER_BLOCK] = STACK;
  click();
  assert.equal(flow.source(x, y, z), "player");
  bag[WATER_BLOCK] = 1;
  click();
  click();
  assert.equal(bag[WATER_BLOCK], 2);
  assert.equal(flow.source(x, y, z), null);
  engine.aimBreak = { x, y: y - 1, z };
  click();
  assert.equal(engine.dig, null);
  assert.equal(bag[WATER_BLOCK], 2);
});

test("a cachoeira cobre os olhos e empurra sem catapultar o herói ou virar item", (t) => {
  const x = 607, z = 700;
  const { engine, click, flow, y, world, bag, dispose } = game(9, x, z);
  t.after(dispose);
  assert.ok(flow.add(x, y + 4, z));
  flow.update(x, z, 0.01, 0.01);
  flow.update(x, z, 2, 1.99);
  engine.aimBreak = { x, y: y + 1, z };
  assert.ok(flow.look(x, y + 1, z)?.fall);
  click();
  assert.equal(bag[WATER_BLOCK], 0);
  const p = actor(x + 0.5, y, z + 0.5);
  let damage = 0;
  const swim = new Swimmer(world, p, { slide: noop, splash: noop, bubbles: noop, choke: n => damage += n }, flow);
  for (let i = 0; i < 60 * (BREATH + 2); i++) assert.equal(swim.step(1 / 60, idle), false);
  assert.ok(swim.below && swim.current()?.fall);
  assert.equal(p.y, y);
  assert.ok(damage > 0);
  assert.ok(flow.take(x, y + 4, z));
  flow.update(x, z, 2.1, 0.1);
  flow.update(x, z, 9, 6.9);
  swim.step(1 / 60, idle);
  assert.ok(!swim.below && !swim.current() && swim.breath > 0);
});

test("uma poça fina não empurra quem já saiu dela", () => {
  const p = actor(1.5, 10, 1.5);
  const swim = new Swimmer({ waterSurface: () => null, solid: () => false, floorY: () => 10 }, p,
    { slide: noop, splash: noop, bubbles: noop, choke: noop },
    { look: () => ({ level: 1, fall: false, dx: 1, dz: 0 }), surfaceAt: () => 10.1075 });
  assert.equal(swim.step(1 / 60, idle), false);
  assert.ok(swim.current()!.dx > 0 && swim.current()!.dx < 0.2);
  p.y += 0.15;
  swim.step(1 / 60, idle);
  assert.equal(swim.current(), null);
  assert.equal(swim.sub, 0);
  assert.equal(swim.below, false);
});

test("uma galeria inundada usa sua própria altura e o teto impede subir pela margem", () => {
  const p = actor(0.5, 4, 0.5);
  let wet = true;
  const swim = new Swimmer({
    waterSurface: (_x, y) => wet && y >= 4 && y < 7 ? 6.86 : null,
    floorY: x => x > 1 ? 7 : 4,
    solid: (x, y) => x === 0 && y === 7,
  }, p, { slide: noop, splash: noop, bubbles: noop, choke: noop }, { look: () => null, surfaceAt: () => null });
  for (let i = 0; i < 75; i++) swim.step(1 / 60, { ...idle, up: true });
  assert.equal(swim.surface, 6.86);
  assert.ok(swim.afloat && p.y < 5.26 && swim.below);
  swim.step(1 / 60, { ...idle, x: 1, push: 1, leap: true });
  assert.notEqual(swim.mode, "subida");
  wet = false;
  assert.equal(swim.step(1 / 60, idle), false);
  assert.equal(swim.sub, 0);
  assert.ok(!swim.afloat && !swim.below);
});
