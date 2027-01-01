import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { Scene } from "three";
import type { Act } from "./classes.ts";
import type { Core, Src } from "./arts.ts";
import type { Mob } from "./horde.ts";

registerHooks({
  resolve: (spec, context, next) => {
    if (spec.startsWith("@/")) return next(new URL(`../${spec.slice(2)}.ts`, import.meta.url).href, context);
    try {
      return next(spec, context);
    } catch (e) {
      if (!spec.startsWith(".")) throw e;
      return next(`${spec}.ts`, context);
    }
  },
});
const { Spectacle } = await import("./spectacle.ts");
const { ULT_KINDS, Ultimates } = await import("./ultimates.ts");
const { CLASSES, legendOf } = await import("./classes.ts");
const { choreograph, ultimateOf } = await import("./boss-ultimates.ts");
const { BOSS_BY_KIND } = await import("./bestiary.ts");

const DT = 1 / 30;
const noop = () => {};

/** Um alvo parado a quatro blocos e meio e o motor das ults ligado ao desenho de verdade. */
function stage(alt = 0) {
  const show = new Spectacle(new Scene());
  const p = { x: 0, y: 0, z: 0, invuln: 0, hp: 100, maxHp: 100 };
  const mob = { id: 7, yaw: 0, alive: true, team: "wild", x: 0, y: alt, z: -4.5, scale: 2.4, crown: 2, alt: 0, poise: 1, flash: 0, hp: 1, max: 1 } as unknown as Mob;
  const hits: number[] = [];
  const core = {
    h: { p, mobs: [mob], vfx: { show, paintLegend: noop, endLegend: noop }, floor: () => 0,
      canReach: () => true, eachShot: noop, shake: noop, freezeFrame: noop, pushMob: noop, audio: { hit: noop, boom: noop } },
    mend: noop,
    strike: (_m: Mob, _s: Src, k: number) => (hits.push(k), k),
    status: noop,
    play: (list: Act[], src: Src, at?: { x: number; z: number }) => {
      for (const a of list) if (ULT_KINDS.has(a.k)) ults.start(a, src, p.x, 0, p.z, at?.x ?? 0, 0, at?.z ?? -4.5);
      else if (a.m) hits.push(a.m);
    },
  } as unknown as Core;
  const ults = new Ultimates(core);
  const src: Src = { power: 1, dom: true, ult: true, hue: 0xffffff, fx: 0, fz: -1, ax: mob.x, az: mob.z, target: mob.id, aimed: true };
  const step = () => {
    ults.step(DT);
    show.update(DT);
  };
  return { show, ults, src, hits, core, step };
}

test("cada uma das 30 classes aponta para uma coreografia exclusiva com impacto antes do fim", () => {
  const unique = new Set();
  for (const c of CLASSES) {
    const ult = c.skills[2];
    const legend = legendOf(c.id);
    assert.deepEqual(ult.acts.map(a => a.k), ["legend:" + c.id]);
    assert.equal(ult.name, legend.name);
    assert.ok(legend.discharge[0] > 0 && legend.discharge[0] < legend.duration, ult.id);
    assert.ok(!unique.has(legend.cast), ult.id);
    unique.add(legend.cast);
  }
  assert.equal(unique.size, 30);
});

test("cada mecânica acerta, até quem voa, e se desfaz sozinha", () => {
  for (const alt of [0, 7]) for (const c of CLASSES) {
    const { ults, src, hits, show, step } = stage(alt);
    ults.unleash(c.id, src);
    for (let t = 0; t < legendOf(c.id).duration + 0.1; t += DT) step();
    assert.ok(hits.some(hit => hit > 0), c.id + " não acertou na altura " + alt);
    const end = hits.length;
    for (let i = 0; i < 30; i++) step();
    assert.equal(hits.length, end, c.id);
    assert.equal(show.legions.update(0), false, `${c.id} deixou tropa em cena`);
    assert.equal(show.domains.up, false, `${c.id} deixou o domínio aberto`);
    ults.clear();
    show.dispose();
  }
});

test("trocar de alma no meio da ult recolhe tudo", () => {
  const { ults, src, hits, show, step } = stage();
  for (const id of ["necromante", "piromante", "runico"] as const) ults.unleash(id, src);
  for (let i = 0; i < 4; i++) step();
  ults.clear();
  const end = hits.length;
  for (let i = 0; i < 150; i++) step();
  assert.equal(hits.length, end);
  assert.equal(show.legions.update(0), false);
  for (let i = 0; i < 60; i++) step();
  assert.equal(show.domains.up, false);
  show.dispose();
});

test("cada covil tem uma ultimate com aviso, janela de recuperação e recarga", () => {
  const names = new Set<string>();
  for (const [kind, boss] of Object.entries(BOSS_BY_KIND)) {
    const id = ultimateOf(kind);
    assert.ok(id, kind);
    const ults = boss.skills.filter(s => s.ultimate);
    assert.equal(ults.length, 1, kind);
    const [u] = ults;
    names.add(u.name);
    const hits = choreograph(id, { x: 0, z: 3 }, { x: 0, z: 0 }, { x: 0, z: 0, r: 16 });
    assert.ok(u.wind >= 1.2 && u.rest >= 1.25, kind);
    assert.equal(hits[0].delay, u.wind, kind);
    assert.ok(Math.max(...hits.map(hit => hit.delay + hit.dur)) + u.rest < u.cd, kind);
  }
  assert.equal(names.size, Object.keys(BOSS_BY_KIND).length);
});
