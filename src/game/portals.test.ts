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
import type { Portal } from "./portals.ts";
const { NascenteEngine } = await import("./engine.ts");
const { Combat } = await import("./combat.ts");
const { Portals } = await import("./portals.ts");
const { portalExit, stands, frameAt } = await import("./portals.ts");
const { M } = await import("./blocks.ts");
const { MIN_Y } = await import("./world.ts");
const a = { x: -3, y: 30, z: 100, w: 5, h: 5, along: "x" as const };
const b = { x: 40, y: 20, z: 9, w: 2, h: 3, along: "z" as const };
const player = { x: -0.5, y: 30, z: 100.35, yaw: 0.4 };
const free = () => false;

test("trocar o eixo do portal conserva o ângulo e a posição relativa na ida e na volta", () => {
  const q = portalExit(a, b, { ...player, x: -1.55, y: 31.2 }, free)!;
  assert.equal(q.x, 40.5);
  assert.ok(q.z > 9.31 && q.z < 10 && q.y > 20 && q.y < 21.14);
  assert.equal(q.yaw, 0.4 - Math.PI / 2);
  const back = portalExit(b, a, q, free)!;
  assert.ok(Math.abs(back.x + 1.55) < 0.0001 && Math.abs(back.y - 31.2) < 0.0001);
  assert.ok(Math.abs(back.yaw - 0.4) < 0.0001);
});
test("a saída respeita a largura do herói e procura espaço para a cabeça", () => {
  const q = portalExit(a, b, player, (_, y, z) => y === 21 && z === 9);
  assert.equal(q?.z, 10.5);
  assert.equal(portalExit(a, b, player, () => true), null);
  const side = portalExit(a, a, { ...player, x: -3 }, free)!;
  assert.ok(side.x > -2.7 && side.yaw === player.yaw);
});
test("uma moldura distante obstruída é identificada antes da viagem", () => {
  const cell = (x: number, y: number, z: number) => x === 40 && (z === 8 || z === 11 || y === 19 || y === 23) ? M.OBSIDIAN : M.AIR;
  assert.ok(stands(cell, b));
  assert.deepEqual(frameAt(cell, 40, 21, 10, "z"), b);
  assert.equal(stands((x,y,z) => y === 21 && z === 9 ? M.STONE : cell(x,y,z), b), false);
});

test("recolher o marco remove o portal desfeito sem carregar regiões distantes", () => {
  const broken = { ...b, x: b.x + 3 };
  let farReads = 0;
  const cell = (x: number, y: number, z: number) => {
    if (x < 0) farReads++;
    return x === 40 && (z === 8 || z === 11 || y === 19 || y === 23) ? M.OBSIDIAN : M.AIR;
  };
  const portals = new Portals({ cell } as ConstructorParameters<typeof Portals>[0], new Scene(),
    {} as ConstructorParameters<typeof Portals>[2], [a, broken, b]);
  portals.recheck({ x: 43, z: 9, r: 6 });
  assert.deepEqual(portals.list, [a, b]);
  assert.equal(portals.inside(43, 20, 9), null);
  assert.equal(portals.after(a), b);
  assert.equal(farReads, 0);
  portals.dispose();
});

function network(list: Portal[]) {
  const blocks = new Map<string, number>();
  for (const p of list) {
    for (let i = -1; i <= p.w; i++) for (let j = -1; j <= p.h; j++) {
      if ((i === -1 || i === p.w) === (j === -1 || j === p.h)) continue;
      const x = p.x + (p.along === "x" ? i : 0), z = p.z + (p.along === "z" ? i : 0);
      blocks.set(`${x},${p.y + j},${z}`, M.OBSIDIAN);
    }
  }
  const cell = (x: number, y: number, z: number) => blocks.get(`${x},${y},${z}`) ?? 0;
  const world = {
    cell, solid: (x: number, y: number, z: number) => cell(x,y,z) !== 0, has: () => true, isWater: () => false,
  };
  const open = (saved: Portal[]) => new Portals(world as unknown as ConstructorParameters<typeof Portals>[0],
    new Scene(), {} as ConstructorParameters<typeof Portals>[2], saved);
  return { blocks, world, open };
}

const west = { x: 3, y: 5, z: 2, along: "x" as const, w: 2, h: 3 };
const east = { x: 19, y: 8, z: 13, along: "z" as const, w: 2, h: 3 };
const eye = { x: 3.5, y: 5, z: 2.5 };
const noop = () => {};

test("o canto distante de uma moldura de 21 por 21 fecha e reabre com a retirada do obstáculo", t => {
  const big = { ...west, w: 21, h: 21 };
  const { blocks, open } = network([big]);
  const gates = open([]);
  t.after(() => gates.dispose());
  assert.equal(gates.changed(24, 25, 2), "aberto");
  assert.deepEqual(gates.list, [big]);
  blocks.set("23,25,2", M.STONE);
  assert.equal(gates.changed(23, 25, 2), "fechado");
  assert.equal(gates.list.length, 0);
  blocks.delete("23,25,2");
  assert.equal(gates.changed(23, 25, 2), "aberto");
  assert.ok(gates.inside(23, 25, 2));
  blocks.delete("24,25,2");
  assert.equal(gates.changed(24, 25, 2), "fechado");
});

test("arcos de saves antigos escolhem o mais próximo, e pares prontos mantêm a volta depois de uma demolição", t => {
  const frames: Portal[] = [{...west}, {...east}, {...west,x: 50}, {...east,x: 60}];
  const { open } = network(frames);
  const gates = open(frames);
  t.after(() => gates.dispose());
  const [w,e,a,b] = frames;
  assert.equal(gates.after(w), e);
  assert.equal(gates.after(e), w);
  assert.equal(gates.after(b), a);
  assert.notEqual(e.pair, b.pair);
  gates.drop(w);
  assert.equal(gates.after(e), null);
  assert.equal(gates.after(b), a);
  const loaded = open(JSON.parse(JSON.stringify(gates.list)));
  t.after(() => loaded.dispose());
  assert.equal(loaded.after(loaded.list[1]), loaded.list[2]);
  assert.equal(loaded.after(loaded.list[0]), null);
});

test("registros inválidos, fora do mundo ou repetidos não criam saídas", t => {
  const { open } = network([west]);
  const gates = open([null as unknown as Portal, {...west}, {...west}, {...west, x: 499999}, {...east, y: MIN_Y-1}, {...east, w: 7.5}]);
  t.after(() => gates.dispose());
  assert.equal(gates.list.length, 1);
  assert.equal(gates.after(west), null);
});

test("carga decai fora da película e o tempo de recarga sobrevive a uma gravação", t => {
  const { open } = network([west,east]);
  const gates = open([{...west},{...east}]);
  t.after(() => gates.dispose());
  const [w,e] = gates.list;
  assert.equal(gates.charge(w, 1), 1);
  assert.equal(gates.charge(null, 0.1), 0);
  assert.equal(gates.charge(w, 0.1), 0.7);
  assert.equal(gates.charge(e, 0.1), 0.1);
  gates.arrived(e);
  assert.equal(gates.charge(e, 4), -1);
  gates.charge(null, 0.25);
  const loaded = open(JSON.parse(JSON.stringify(gates.list)));
  t.after(() => loaded.dispose());
  loaded.charge(null, 0.2);
  assert.equal(loaded.charge(loaded.list[0], 1), -1);
  loaded.charge(null, 0.5);
  assert.equal(loaded.charge(loaded.list[0], 0.2), 0.2);
  assert.equal(loaded.list[1].cooldown, undefined);
});

test("o herói não desembarca numa prisão, e um corpo maior que o vão é recusado", () => {
  const hero = { ...eye, yaw: Math.PI };
  assert.equal(portalExit(west,east,hero,x => x !== 19), null);
  assert.ok(portalExit(west,east,hero,x => x === 18));
  assert.equal(portalExit(west,east,hero,free,0.3,4), null);
});

test("o motor atravessa, mantém a altura ao reabrir a partida e só volta após sair do arco", t => {
  const { open, world } = network([west,east]);
  const portals = open([{...west},{...east}]);
  t.after(() => portals.dispose());
  const player = { ...eye, yaw: 0, dead: false };
  let trips = 0;
  const setup = { player, portals, world, mobs: [], horde: { rival: () => null }, flow: { look: () => null }, lava: { look: () => null },
    audio: { portal: noop, deny: noop }, say: noop, persist: noop, rift: 0, riftFrame: null,
    travel(x: number, z: number, yaw: number, y: number) { Object.assign(player, { x, y, z, yaw }); trips++; },
  };
  const engine = Object.assign(Object.create(NascenteEngine.prototype), setup) as typeof setup & {
    stepRift(dt: number): void; resumeRift(save: typeof player): void;
  };
  for (let i = 0; i < 100; i++) engine.stepRift(1/60);
  assert.equal(trips, 1);
  assert.equal(player.x, 19.5);
  const saved = {...player};
  player.y = 100;
  engine.resumeRift(saved);
  assert.equal(player.y, 8);
  engine.stepRift(2);
  assert.equal(trips, 1);
  player.x += 1;
  engine.stepRift(0.6);
  player.x -= 1;
  engine.stepRift(1.6);
  assert.equal(trips, 2);
  assert.ok(Math.abs(player.x - eye.x) < 1e-6 && Math.abs(player.yaw) < 1e-6);
});

test("o disparo rápido do combate cruza os arcos ativos sem perder velocidade ou gerar pedaços distantes", t => {
  const { open, world } = network([west,east]);
  const gates = open([{...west},{...east}]);
  t.after(() => gates.dispose());
  const shot = { x: 3.5, y: 6, z: 1.5, vx: 0, vy: 0, vz: 20, g: 0, life: 1, home: false, back: false };
  const setup = { bolts: [shot], h: { p: eye, mobs: [], vfx: { moveShot: noop }, solid: world.solid,
    portalShot: (b: typeof shot, dt: number) => gates.shoot(b, dt, 2, eye) } };
  const combat = Object.assign(Object.create(Combat.prototype), setup) as { stepBolts(dt: number): void };
  combat.stepBolts(0.1);
  assert.equal(shot.vx, -20);
  assert.ok(Math.abs(shot.vz) < 1e-6 && Math.abs(shot.z - 13.5) < 1e-6);
  assert.equal(shot.x, 18.5);
  assert.equal(shot.y, 9);
  shot.vx = 20;
  shot.x = 20.5;
  assert.equal(gates.shoot(shot, 0.1, 2.01, eye), false);
  world.has = () => false;
  assert.equal(gates.shoot(shot, 0.1, 3, eye), false);
});

test("criaturas ficam de fora se o destino é protegido e não oscilam na chegada", t => {
  const { open } = network([west,east]);
  const gates = open([{...west},{...east}]);
  t.after(() => gates.dispose());
  const m = { id: 1, x: 3.5, y: 5, z: 2.7, ox: 3.5, oy: 5, oz: 2.4, yaw: 0 };
  assert.equal(gates.creature(m, 1, 1, eye, () => true), null);
  assert.ok(gates.creature(m, 1, 1, eye, () => false));
  assert.equal(gates.creature(m, 1, 2, eye, () => false), null);
  assert.ok(gates.creature(m, 1, 17, eye, () => false));
});
