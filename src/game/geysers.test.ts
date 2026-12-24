import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { Scene } from "three";
import type { Stage, Mob } from "./horde.ts";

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

const { sulfurPass, sulfurTick } = await import("./geysers.ts");
const { World, cellKey } = await import("./world.ts");
const { Horde } = await import("./horde.ts");
const { M } = await import("./blocks.ts");

const hero = { x: 297.5, y: 73, z: 174.5 };

function field() {
  const w = new World(339);
  w.groundColumn(297, 174);
  const clouds: number[] = [];
  const sounds: string[] = [];
  const warnings: number[] = [];
  const lifts: number[] = [];
  const targets: (Mob | null)[] = [];
  const fx: Parameters<typeof sulfurPass>[4] = {
    bursts: { emit: (x, y, z, puff) => {
      assert.deepEqual([x,y,z], [297.5,73.1,174.5]);
      clouds.push(puff.n);
    } },
    sound: (phase) => sounds.push(phase),
    warn: () => warnings.push(1),
    blocked: (x, _y, z) => x !== 297 || z !== 174,
    inhale: (m, lift) => { targets.push(m); lifts.push(lift); },
  };
  return { w, clouds, sounds, warnings, lifts, targets, fx };
}

test("a semente 339 tem uma saída natural nas cinzas do Vulcão sem carregar vizinhos", () => {
  const { w, clouds, sounds, warnings, lifts, fx } = field();
  assert.equal(w.cell(297, 72, 174), M.ASH);
  const loaded = w.activeChunks;
  for (let tick = 1; tick <= 240; tick++) sulfurPass(tick, w, hero, [], fx);
  assert.equal(w.activeChunks, loaded);
  assert.deepEqual(clouds, [3,3,3,3,3,3,3,10,10,21,21,3]);
  assert.deepEqual(sounds, ["repouso", "repouso", "repouso", "aviso", "erupcao", "repouso"]);
  assert.equal(warnings.length, 1);
  assert.deepEqual(lifts, [0,0,0,0,2.2,0,0,0]);
});

test("o gás pulsa a cada dez ticks, a pausa não duplica os efeitos", () => {
  for (const fps of [30, 60, 90, 120]) {
    const ticks = [];
    let t = 0;
    for (let frame = 0; frame < 12 * fps; frame++) {
      t += 1 / fps;
      const tick = sulfurTick(t, 1 / fps);
      if (tick !== null) ticks.push(tick);
    }
    assert.deepEqual(ticks, Array.from({length: 24}, (_, i) => (i + 1) * 10));
    assert.equal(sulfurTick(t, 0), null);
  }
});

test("um teto reduz a altura do jato e uma tampa o apaga", () => {
  const { w, clouds, lifts, fx } = field();
  const solid = w.solid.bind(w);
  let ceil = 76;
  w.solid = (x, y, z) => y >= ceil || solid(x,y,z);
  sulfurPass(200, w, hero, [], fx);
  assert.ok(Math.abs(lifts[0] - 1) < 1e-6);
  ceil = 75;
  sulfurPass(200, w, hero, [], fx);
  assert.equal(lifts[1], 0);
  ceil = 73;
  sulfurPass(200, w, hero, [], fx);
  assert.equal(clouds.length, 2);
  assert.equal(lifts.length, 2);
});

test("água, lotes, locais protegidos e piso posto à mão desativam a saída", () => {
  const { w, clouds, fx } = field();
  const pass = () => sulfurPass(200, w, hero, [], fx);
  const key = cellKey(297, 72, 174);
  w.placed.set(key, 42);
  pass();
  w.placed.delete(key);
  w.guarded = () => true;
  pass();
  w.guarded = () => false;
  w.isWater = () => true;
  pass();
  w.isWater = () => false;
  fx.blocked = () => true;
  pass();
  assert.equal(clouds.length, 0);
});

test("o jato alcança criaturas vivas, sem atravessar divisórias ou atingir um chefe", () => {
  const { w, targets, lifts, fx } = field();
  const near = { ...hero, alive: true, alt: 0, crown: 1, scale: 1 } as Mob;
  const far = { ...near, x: 299.1 };
  const boss = { ...near, boss: {} } as Mob;
  const mobList = [near, { ...near, alive: false }, boss, far];
  fx.blocked = () => false;
  w.guarded = () => false;
  w.solid = (x, y) => x === 298 || y < 73;
  sulfurPass(200, w, hero, mobList, fx);
  assert.deepEqual(targets, [null, near]);
  assert.deepEqual(lifts, [2.2, 2.2]);
  w.solid = (_x, y) => y < 73;
  targets.length = 0;
  sulfurPass(200, w, hero, mobList, fx);
  assert.deepEqual(targets, [null, near, far]);
  assert.equal(lifts.at(-1), 0);
});

test("náusea leve dura 80 ticks após a última exposição e a cura a remove", (t) => {
  const h = new Horde({ scene: new Scene(), hero } as unknown as Stage);
  t.after(() => h.dispose());
  h.inhale(null, 0);
  assert.equal(h.drag(), 0.9);
  assert.equal(h.ailWord(), "Náusea");
  h["t"] += 0.5;
  h.inhale(null, 0);
  h["t"] += 79 / 20;
  assert.equal(h.drag(), 0.9);
  h["t"] += 1 / 20;
  assert.equal(h.drag(), 1);
  assert.equal(h.ailWord(), "");
  const m = { ...hero, alt: 0, def: {}, stun: 0 } as Mob;
  h.inhale(m, 1.75);
  assert.equal(m.leap?.h, 1.75);
  assert.equal(m.nauseaUntil, h["t"] + 4);
  h.inhale(null, 0);
  h.cure();
  assert.equal(h.drag(), 1);
});

test("a saída também funciona com os marcos do mapa e se encerra ao escavar a cinza", () => {
  const w = new World(339, true);
  w.groundColumn(297, 174);
  const lifted: number[] = [];
  const fx: Parameters<typeof sulfurPass>[4] = {
    bursts: { emit: () => {} }, warn: () => {}, sound: () => {}, blocked: () => false,
    inhale: (_mob, lift) => lifted.push(lift),
  };
  sulfurPass(200, w, hero, [], fx);
  assert.deepEqual(lifted, [2.2]);
  w.breakCell(297, 72, 174);
  lifted.length = 0;
  sulfurPass(200, w, hero, [], fx);
  assert.deepEqual(lifted, []);
});
