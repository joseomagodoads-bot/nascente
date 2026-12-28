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
const { CLASSES } = await import("./classes.ts");
const { BOSS_BY_KIND } = await import("./bestiary.ts");

const DT = 1 / 30;
const noop = () => {};

/** Um alvo parado a quatro blocos e meio e o motor das ults ligado ao desenho de verdade. */
function stage(alt = 0) {
  const show = new Spectacle(new Scene());
  const p = { x: 0, y: 0, z: 0, invuln: 0 };
  const mob = { id: 7, alive: true, team: "wild", x: 0, y: alt, z: -4.5, scale: 2.4, crown: 2, alt: 0, poise: 1, flash: 0, hp: 1, max: 1 } as unknown as Mob;
  const hits: number[] = [];
  const core = {
    h: { p, mobs: [mob], vfx: { show }, floor: () => 0, shake: noop, freezeFrame: noop, pushMob: noop, audio: { hit: noop } },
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

const deep = (acts: Act[]): Act[] => acts.flatMap((a) => [a, ...deep(a.then ?? [])]);

test("toda ult chama uma mecânica de ult, e nenhuma se parece com a de outra classe", () => {
  const seen = new Map<string, string>();
  for (const c of CLASSES) {
    const ult = c.skills[2];
    const parts = deep(ult.acts).filter((a) => ULT_KINDS.has(a.k));
    assert.ok(parts.length > 0, ult.id);
    const sign = parts.map((a) => [a.k, a.titan, a.troop, a.way, a.arm, a.motif, a.orb].filter(Boolean).join(":")).sort().join("+");
    assert.equal(seen.get(sign), undefined, `${ult.id} repete ${seen.get(sign)}`);
    seen.set(sign, ult.id);
  }
});

test("cada mecânica acerta, até quem voa, e se desfaz sozinha", () => {
  for (const alt of [0, 7]) for (const c of CLASSES) for (const dom of c.skills) for (const a of dom.acts) {
    if (!ULT_KINDS.has(a.k)) continue;
    const { ults, src, hits, core, show, step } = stage(alt);
    core.play([a], src);
    for (let t = 0; t < 26; t += DT) step();
    if (a.k !== "domain" || a.then) assert.ok(hits.length > 0, `${dom.id} ${a.k} não acertou (altura ${alt})`);
    assert.ok(hits.reduce((n, k) => n + k, 0) < 24, `${dom.id} ${a.k} passou da conta`);
    assert.equal(show.legions.update(0), false, `${dom.id} deixou tropa em cena`);
    assert.equal(show.domains.up, false, `${dom.id} deixou o domínio aberto`);
    ults.clear();
    show.dispose();
  }
});

test("trocar de alma no meio da ult recolhe tudo", () => {
  const { ults, src, core, show, step } = stage();
  for (const id of ["necromante", "piromante", "runico"]) core.play(CLASSES.find((c) => c.id === id)!.skills[2].acts, src);
  for (let i = 0; i < 40; i++) step();
  ults.clear();
  assert.equal(show.legions.update(0), false);
  for (let i = 0; i < 60; i++) step();
  assert.equal(show.domains.up, false);
  show.dispose();
});

test("todo boss tem a própria ult, só da segunda fase em diante, com fôlego depois", () => {
  const own = new Set(["colossus", "lanes", "blades", "maw"]);
  const names = new Set<string>();
  for (const [kind, b] of Object.entries(BOSS_BY_KIND)) {
    const ults = b.skills.filter((s) => s.fx.some(([, f]) => own.has(f.k)));
    assert.equal(ults.length, 1, kind);
    const [u] = ults;
    names.add(u.name);
    assert.equal(u.phase, 2, kind);
    assert.ok(u.wind >= 1.2 && u.rest >= 2, `${kind} não deixa ler nem revidar`);
    assert.ok(Math.max(...u.fx.map(([at]) => at)) < u.act, `${kind} termina antes do último golpe`);
  }
  assert.equal(names.size, Object.keys(BOSS_BY_KIND).length);
});
