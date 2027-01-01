import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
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

import * as THREE from "three";
import type { Mob, Stage, Zone } from "./horde.ts";
import type { Move } from "./moves.ts";
import { BOSS_ULTIMATES, bossUltimate, choreograph, type RiteId } from "./boss-ultimates.ts";
import { drawBossUltimate } from "./boss-ultimate-fx.ts";

const { Horde } = await import("./horde.ts");
const { BOSS_BY_KIND, defOf } = await import("./bestiary.ts");
const { hunts, regions } = await import("./hunts/rules.ts");
const ids = Object.keys(BOSS_ULTIMATES) as RiteId[];
const arena = { x: 0, y: 0, z: 0, r: 16 };
const origin = { x: 0, y: 0, z: 4 };
const hero = { x: 0, y: 0, z: -2 };

test("cada covil e caçada tem um mapa de dano e uma sequência de poses identificáveis", () => {
  assert.deepEqual(new Set(ids), new Set([...Object.keys(BOSS_BY_KIND), ...regions.map(k => hunts[k].kind)]));
  assert.equal(new Set(ids.map(id => BOSS_ULTIMATES[id].name)).size, ids.length);
  const plans = new Set<string>();
  for (const id of ids) {
    const target = { ...hero };
    const spec = BOSS_ULTIMATES[id];
    const events = choreograph(id, origin, target, arena);
    const snapshot = structuredClone(events);
    target.x += 8;
    assert.deepEqual(events, snapshot);
    assert.ok(events[0].delay >= 1.3 && events[0].delay === spec.wind);
    assert.ok(events.every(e => e.delay + e.dur < spec.cd / 2 && e.multiplier >= 1.8));
    assert.ok(Math.max(...events.map(e => e.multiplier)) >= 3);
    if (BOSS_BY_KIND[id]) assert.deepEqual(BOSS_BY_KIND[id].skills.filter(m => m.ultimate), [bossUltimate(id)]);
    // Ignora intensidade, duração e cor para comparar a mecânica espacial.
    plans.add(JSON.stringify(events.map(e => [e.shape, e.x, e.z, e.yaw, e.r, e.arc, e.w, e.safe])));
  }
  assert.equal(plans.size, ids.length);
});

test("todas as malhas têm posições finitas e cabem no lote de 2048 amostras, inclusive no celular", () => {
  for (const rich of [false, true]) for (const id of ids) {
    const events = choreograph(id, origin, hero, arena);
    let peak = 0;
    for (let frame = 0; frame < 190; frame++) {
      const t = frame / 30;
      let count = 0;
      const pen = {
        stroke(tint: number, alpha: number) { assert.ok(Number.isFinite(tint) && alpha >= 0 && alpha <= 1); },
        point(x: number, y: number, z: number, w: number) {
          assert.ok(Number.isFinite(x + y + z + w) && w >= -0.000001, id);
          count++;
        },
      };
      for (const e of events) drawBossUltimate(pen, { ...e, y: 0, rite: id, full: e.delay,
        delay: Math.max(0, e.delay - t), live: Math.max(0, t - e.delay) }, rich);
      peak = Math.max(peak, count);
    }
    assert.ok(peak > 25 && peak < 2048, id + " · " + peak);
  }
});

// Executa a mesma fila de zonas do jogo com o relógio em passos discretos.
// Só o terreno, as saídas de áudio e a aplicação do dano ao herói são simulados.
function exercise(id: RiteId, fps: number, cancel = false) {
  let clock = 0;
  const hits: number[] = [];
  const level = BOSS_BY_KIND[id]?.heroLevel ?? 8;
  const p = { ...hero, hp: 10000, level, dead: false };
  const on = {
    hero: p, scene: new THREE.Scene(), audio: new Proxy({}, { get: () => () => {} }),
    world: { solid: () => false, floorY: () => 0, caveAt: () => false },
    shake() {}, float() {}, protectedAt: () => false, bait: () => null,
    hurtHero(amount: number) { hits.push(amount); p.hp -= amount; },
  } as unknown as Stage;
  const h = new Horde(on);
  const boss = BOSS_BY_KIND[id] ?? null;
  const m = { ...origin, hp: 74, max: 100, team: "wild", id: 1, alive: true, def: defOf(id), kind: id,
    name: id, rank: boss?.rank ?? "C", scale: 2, alt: 0, boss, ultimateAt: { time: 8, used: false },
  } as Mob;
  const combat = h as unknown as {
    t: number; zones: Zone[];
    start(m: Mob, mv: Move, basic: boolean): void;
    cancel(m: Mob): void;
    stepZones(dt: number): void;
    runAct(m: Mob, dt: number): void;
    ultimateReady(m: Mob): boolean;
    inside(z: Zone, x: number, y: number, depth: number, pad: number): boolean;
    fight: { lair: typeof arena; boss: Mob; y: number };
  };
  combat.fight = { lair: arena, boss: m, y: 0 };
  if (!boss) h.hunts.active = { region: regions.find(r => hunts[r].kind === id)!, mode: "boss", enemy: m, center: arena, radius: arena.r };
  // A primeira técnica é liberada por vida OU tempo. Depois disso, só pela recarga.
  m.hp = 75;
  combat.t = 7.99;
  assert.ok(!combat.ultimateReady(m), id);
  combat.t = 8;
  assert.ok(combat.ultimateReady(m), id);
  combat.t = 0;
  m.hp = 74;
  assert.ok(combat.ultimateReady(m), id);
  combat.start(m, bossUltimate(id), false);
  assert.ok(!combat.ultimateReady(m));
  assert.ok(combat.zones.length > 0);
  assert.equal(h.bossHud()?.cue, BOSS_ULTIMATES[id].name);
  assert.ok(combat.zones.every(z => z.source.move === BOSS_ULTIMATES[id].name && z.owner === m));
  // Há uma saída válida dentro da arena para cada grupo de marcas simultâneas.
  for (const at of new Set(combat.zones.map(z => z.delay))) {
    const active = combat.zones.filter(z => z.delay <= at && z.delay + z.dur >= at);
    let safe = false;
    for (let x = -8; x <= 8 && !safe; x += 0.5) for (let z = -8; z <= 8; z += 0.5) {
      if (Math.hypot(x - p.x, z - p.z) > 7) continue;
      if (active.every(q => !combat.inside(q, x, 0, z, 0.35))) { safe = true; break; }
    }
    assert.ok(safe, id);
  }
  if (cancel) combat.cancel(m);
  for (let frame = 0; frame < fps * 8; frame++) {
    combat.t = clock = (frame + 1) / fps;
    if (m.act) combat.runAct(m, 1 / fps);
    combat.stepZones(1 / fps);
    if (clock + 1e-7 < BOSS_ULTIMATES[id].wind) assert.equal(hits.length, 0, id);
  }
  assert.equal(combat.zones.length, 0);
  assert.equal(m.act, null);
  h.dispose();
  return hits;
}

test("os 17 chefes acertam o alvo imóvel, não antecipam o aviso e perdem o golpe ao serem interrompidos", () => {
  for (const id of ids) {
    const hits = exercise(id, 30);
    assert.ok(hits.length > 0 && hits.every(v => v > 1.4 * defOf(id).dmg), id);
    assert.deepEqual(exercise(id, 90), hits, id);
    assert.deepEqual(exercise(id, 60, true), [], id);
  }
});
