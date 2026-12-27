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
const { RITES } = await import("./rites/index.ts");
const { BOSS_RITES, OMENS } = await import("./rites/boss/index.ts");
const { Stage, Wardrobe } = await import("./rites/stage.ts");
const { palette } = await import("./spectacle.ts");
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
    mend: noop,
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

test("cada ult tem roteiro e peças só dela, sem nada em comum com outra", () => {
  const all = [...Object.entries(RITES), ...Object.entries(BOSS_RITES)];
  assert.equal(all.length, CLASSES.length + Object.keys(BOSS_BY_KIND).length);
  const makers = new Map<unknown, string>();
  for (const [id, rite] of all) {
    assert.ok(Object.keys(rite.parts).length >= 3, `${id} tem peça de menos`);
    for (const one of [rite.play, ...Object.values(rite.parts)]) {
      assert.equal(makers.get(one) ?? id, id, `${id} divide peça com ${makers.get(one)}`);
      makers.set(one, id);
    }
  }
  for (const c of CLASSES) assert.deepEqual(deep(c.skills[2].acts).filter((a) => ULT_KINDS.has(a.k)).map((a) => a.k), ["rite"], c.id);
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

test("a ult de cada boss avisa todo golpe, cabe na arena e termina sozinha", () => {
  for (const [kind, b] of Object.entries(BOSS_BY_KIND)) {
    const ults = b.skills.filter((s) => s.fx.some(([, f]) => f.k === "rite"));
    assert.equal(ults.length, 1, kind);
    const [u] = ults;
    assert.equal(u.phase, 2, kind);
    assert.ok(u.wind >= 1.2 && u.rest >= 2, `${kind} não deixa ler nem revidar`);
    assert.ok(OMENS[kind], kind);
    const scene = new Scene(), show = new Spectacle(scene), before = scene.children.length, R = 20;
    let last = 0, now = 0, sum = 0;
    const ring = {
      hero: { x: 0, y: 0, z: 9 }, fx: show, floor: () => 0, area: () => 0, aim: () => null, drag: noop, shake: noop, freeze: noop, sound: noop, mend: noop, arena: R, boss: () => ({ x: 0, y: 0, z: 0 }),
      threat: (t: { shape: string; x: number; z: number; r: number; m: number; delay: number; dur?: number }) => {
        assert.ok(t.shape === "wave" || t.delay >= 0.84, `${kind} bate sem avisar (${t.shape} ${t.delay})`);
        assert.ok(Math.hypot(t.x, t.z) <= R + 1, `${kind} marca fora da arena`);
        assert.ok(t.m > 0 && t.m <= 2, kind);
        last = Math.max(last, now + t.delay + (t.dur ?? 0.1));
        sum++;
        return t.shape === "doom" ? [{ x: 3, z: 3 }, { x: -8, z: 0 }, { x: 0, z: -9 }] : [];
      },
    };
    const st = new Stage(kind, BOSS_RITES[kind], new Wardrobe(), scene, palette(0xffffff), ring, { x: 0, y: 0, z: 0 });
    st.hold = true;
    while (st.step(DT)) { now += DT; assert.ok(now < 16, `${kind} não termina`); }
    st.end();
    assert.ok(sum >= 5, kind);
    assert.ok(last <= u.act + 1.2, `${kind}: o último golpe sai em ${last.toFixed(1)} s, com o boss já livre`);
    show.clear();
    assert.equal(scene.children.length, before, `${kind} deixou peça em cena`);
    show.dispose();
  }
});
