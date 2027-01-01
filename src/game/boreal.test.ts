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
Object.defineProperty(globalThis, "__NASCENTE_OWNER__", { value: true, configurable: true });
const { borealAim, EclipseFight, ECLIPSE_HP, eclipseNight } = await import("./boreal.ts");
const { EclipseView } = await import("./boreal-view.ts");
const { BOREAL_LAKE, BOREAL_LANDING } = await import("./boreal-lake.ts");
const { SURFACE } = await import("./water.ts");
const { World } = await import("./world.ts");
const { NascenteEngine } = await import("./engine.ts");
const { eclipseTrial, isEclipseTrial, writeSave, loadSeen, saveSeen } = await import("./save.ts");

function setup(hz = 60, practice = false) {
  const p = { ...BOREAL_LANDING, x: Number(BOREAL_LANDING.x), y: 61 };
  const log: string[] = [],
    hits: string[] = [];
  const env = { blocked: false, pulls: 0 };
  const f = new EclipseFight(p, BOREAL_LAKE, SURFACE, 4, practice, {
    signal: (e) => {
      log.push(e);
    },
    damage: (_, name) => {
      hits.push(name);
    },
    blocked: () => env.blocked,
    pull: () => {
      env.pulls++;
    },
  });
  const aim = { at: { ...p, z: p.z - 20 }, critical: true };
  function until(t: number) {
    while (f.time < t - 1e-7) f.step(1 / hz, p);
  }
  return { f, p, aim, log, hits, env, until };
}

test("Orvath • uma noite entre oito, atravessando a meia-noite sem mudar o prêmio", () => {
  assert.deepEqual(
    Array.from({ length: 16 }, (_, i) => eclipseNight(i, 20)).filter((n) => n !== null),
    [4, 12],
  );
  assert.equal(eclipseNight(4, 18.79), null);
  assert.equal(eclipseNight(4, 18.8), 4);
  assert.equal(eclipseNight(5, 0), 4);
  assert.equal(eclipseNight(5, 5.19), 4);
  assert.equal(eclipseNight(5, 5.2), null);
  assert.equal(eclipseNight(4, 14), null);
});

for (const hz of [15, 30, 60]) {
  test("Orvath • contato único por golpe e nenhum durante a entrada a " + hz + " Hz", () => {
    const { f, p, aim, hits, log, until } = setup(hz);
    until(8.8);
    assert.equal(f.strike(p, aim, 20, "basic"), undefined);
    assert.equal(f.hp, ECLIPSE_HP);
    assert.deepEqual(log, ["rise"]);
    until(23);
    assert.deepEqual(hits, ["Presa polar", "Maré de gelo"]);
    assert.deepEqual(
      log.filter((e) => e !== "charge"),
      ["rise", "bite", "wave", "vortex"],
    );
    assert.equal(f.exposed, 0);
  });

  test("Orvath • esquiva lateral, mergulho e retorno à tona a " + hz + " Hz", () => {
    const { f, p, aim, hits, log, until } = setup(hz);
    until(9.35);
    const first = f.strike(p, aim, 45, "basic")!;
    const x = p.x;
    p.x += 9;
    until(10);
    assert.equal(f.warning?.x, x);
    assert.match(f.hud(p).cue!, /A salvo/);
    until(16);
    assert.equal(f.warning?.kind, "wave");
    p.y = SURFACE - 6;
    until(20);
    assert.equal(f.warning?.kind, "vortex");
    assert.ok(f.exposed > 6);
    assert.equal(f.strike(p, aim, 45, "basic")!.damage, first.damage * 4);
    p.y = SURFACE - 1.2;
    until(23);
    assert.deepEqual(hits, []);
    assert.equal(log.filter((e) => e === "expose").length, 1);
    until(27);
    assert.equal(f.exposed, 0);
  });
}

test("Orvath • permanecer submerso no redemoinho puxa e atinge o jogador", () => {
  const { p, hits, until, env } = setup();
  until(9.5);
  p.x += 9;
  until(16);
  p.y = SURFACE - 9;
  until(20);
  p.x += 1;
  until(23);
  assert.ok(env.pulls > 0);
  assert.deepEqual(hits, ["Redemoinho"]);
});

test("Orvath • alcance, cobertura, mira livre e golpes repetidos", () => {
  const { p, f, aim, until, hits, env } = setup();
  until(9.6);
  assert.equal(borealAim([], aim.at, aim.at, p, { x: 0, y: 0, z: 1 }), undefined);
  assert.equal(borealAim([], aim.at, aim.at, p, { x: 0, y: 0, z: -1 })?.critical, true);
  assert.equal(f.strike(p, { ...aim, at: { ...p, z: p.z - 160 } }, 40, "skill"), undefined);
  env.blocked = true;
  assert.equal(f.strike(p, aim, 40, "skill"), undefined);
  until(11.5);
  assert.deepEqual(hits, []);
  env.blocked = false;
  assert.ok(f.strike(p, aim, 40, "skill"));
  assert.equal(f.strike(p, aim, 40, "skill"), undefined);
});

test("Orvath • muda de fase, cancela o ataque pendente e afunda uma vez", () => {
  const { p, f, aim, until, log, hits } = setup();
  until(9.3);
  for (const phase of [1, 2]) {
    f.strike(p, aim, 3300, "basic");
    assert.equal(f.phase, phase);
    until(f.time + 0.2);
  }
  assert.equal(f.strike(p, aim, 3300, "basic")?.killed, true);
  assert.equal(f.strike(p, aim, 3300, "basic"), undefined);
  assert.equal(f.warning, null);
  for (let i = 0; i < 360; i++) f.step(1 / 60, p);
  assert.ok(f.finished);
  assert.equal(f.hp, 0);
  assert.equal(log.filter((e) => e === "death").length, 1);
  assert.deepEqual(hits, []);
});

test("Orvath • o ensaio não grava nem carrega o mapa, a campanha ou o mundo privado", () => {
  const save = eclipseTrial(123, BOREAL_LANDING.x, BOREAL_LANDING.z);
  assert.ok(isEclipseTrial(save));
  assert.equal(isEclipseTrial({ ...save }), false);
  assert.equal(writeSave(save), true);
  assert.equal(saveSeen(123, new Set([13]), save), true);
  assert.deepEqual(loadSeen(123, save), []);
  const { p, f, aim, until } = setup(60, true);
  until(9.2);
  assert.equal(f.strike(p, aim, 10, "basic", true)?.killed, false);
});

for (const low of [true, false])
  test(
    "Orvath • a presa toca a marca e a cena é liberada, detalhe " + (low ? "baixo" : "alto"),
    () => {
      const { f, p, until } = setup();
      const scene = new THREE.Scene();
      const view = new EclipseView(scene);
      until(9.2);
      const x = p.x;
      p.x += 9;
      until(11.2);
      view.pose(f, low);
      assert.equal(view.joints.length, 49);
      assert.ok(
        view.mouth.distanceTo(new THREE.Vector3(x, SURFACE, p.z)) < 2,
        JSON.stringify(view.mouth),
      );
      view.pose(undefined, low);
      assert.equal(view.joints.length, 0);
      view.dispose();
      assert.equal(scene.children.length, 0);
    },
  );

test("Orvath • a campanha paga uma vez, mesmo ao retornar depois da meia-noite", () => {
  let xp = 0,
    rewards = 0,
    saves = 0;
  const noop = () => {};
  const p = { ...BOREAL_LANDING, y: 61, dead: false };
  const driver = Object.assign(Object.create(NascenteEngine.prototype), {
    player: p,
    world: new World(123, true, true, true, false, true),
    air: { day: 4, hour: 17 },
    swim: { afloat: false },
    save: { kills: 0 },
    horde: { hunts: {} },
    tempest: { hunting: false },
    lakeView: {
      aim: () => ({ at: { ...p, y: 75, z: p.z - 12 }, critical: true }),
      fx: { impact: noop },
      beamTo: noop,
    },
    resetIntent: noop,
    audio: {
      warn: noop,
      drum: noop,
      splash: noop,
      roar: noop,
      boom: noop,
      triumph: noop,
      shot: noop,
    },
    pool: { ripple: noop },
    shake: 0,
    bursts: { emit: noop },
    floatAt: noop,
    say: noop,
    gainXp: (n: number) => {
      xp += n;
    },
    works: {
      treasure: () => {
        rewards++;
        return "prêmio";
      },
    },
    persist: () => {
      saves++;
    },
  });
  driver.stepEclipse(1 / 60);
  assert.equal(driver.eclipse, undefined);
  driver.air.hour = 22;
  for (let i = 0; i < 570; i++) driver.stepEclipse(1 / 60);
  assert.equal(driver.eclipse.fighting, true);
  driver.harpoon(20000, "ult");
  driver.harpoon(20000, "ult");
  assert.deepEqual([xp, rewards, saves, driver.save.kills], [18000, 1, 1, 1]);
  assert.deepEqual(driver.save.eclipse, { night: 4, wins: 1 });
  driver.air = { day: 5, hour: 1 };
  for (let i = 0; i < 360; i++) driver.stepEclipse(1 / 60);
  assert.equal(driver.eclipse, undefined);
  driver.air = { day: 12, hour: 22 };
  driver.stepEclipse(1 / 60);
  assert.ok(driver.eclipse.intro);
});

test("Orvath • viagem recusada não cura e a volta ao lago permite retomar o treino", () => {
  const save = eclipseTrial(123, BOREAL_LANDING.x, BOREAL_LANDING.z);
  const { f, p } = setup(60, true);
  let blocked = true,
    restored = 0,
    trips = 0;
  const noop = () => {};
  const driver = Object.assign(Object.create(NascenteEngine.prototype), {
    player: { ...p, hp: 13, maxHp: 600, skillCd: [3, 2] },
    save,
    world: { useBoreal: true },
    air: { day: 4, hour: 9 },
    swim: { afloat: false },
    horde: { hunts: {}, rival: () => blocked },
    tempest: { hunting: false },
    lakeView: { dispose: noop },
    resetIntent: noop,
    combat: {
      adopt: () => {
        restored++;
      },
    },
    travel: () => {
      trips++;
    },
    say: noop,
    eclipse: f,
  });
  driver.restartEclipse();
  assert.deepEqual([driver.player.hp, driver.air.hour, trips, restored], [13, 9, 0, 0]);
  blocked = false;
  driver.player.x += 180;
  driver.stepEclipse(1 / 60);
  assert.equal(driver.eclipse, undefined);
  driver.player.x -= 180;
  driver.stepEclipse(1 / 60);
  assert.ok(driver.eclipse.practice && driver.eclipse.intro);
  driver.restartEclipse();
  assert.deepEqual([driver.player.hp, driver.air.hour, trips, restored], [600, 17.8, 1, 1]);
  assert.deepEqual(driver.player.skillCd, [0, 0]);
});

test("Orvath • mudar de fase durante a maré preserva o aviso de subida", () => {
  const { f, p, aim, until } = setup();
  until(16);
  assert.equal(f.warning?.kind, "wave");
  f.strike(p, aim, 3300, "basic");
  assert.equal(f.phase, 1);
  until(20);
  assert.equal(f.warning?.kind, "vortex");
});

for (const hz of [15, 30, 60]) {
  test("Orvath • um clique detém uma única mordida a " + hz + " Hz", () => {
    const { f, p, aim, until, log, hits, env } = setup(hz);
    until(9.3);
    assert.equal(f.react(p, aim.at), false);
    const base = f.strike(p, aim, 20, "basic")!.damage;
    until(10.7);
    const r = f.reaction(p)!;
    assert.equal(r.stage, "ready");
    assert.equal(r.kind, "harpoon");
    assert.ok(r.progress >= 0.6 && r.progress <= 0.88);
    f.step(0, p);
    assert.deepEqual(f.reaction(p), r);
    env.blocked = true;
    assert.equal(f.react(p, aim.at), false);
    env.blocked = false;
    assert.ok(f.react(p, aim.at));
    assert.equal(f.react(p, aim.at), false);
    assert.equal(f.reaction(p)?.stage, "perfect");
    assert.equal(f.exposed, 0);
    until(11.4);
    assert.ok(f.recoil > 14);
    assert.ok(f.exposed > 6.5 && f.exposed <= 7);
    assert.equal(f.strike(p, aim, 20, "basic")!.damage, 4 * base);
    assert.deepEqual(hits, []);
    assert.deepEqual(log.slice(-2), ["harpoon", "repel"]);
    until(13.5);
    assert.equal(f.reaction(p), undefined);
    assert.equal(f.recoil, 0);
    until(20);
    assert.deepEqual(hits, ["Maré de gelo"]);
  });
  test("Orvath • pressão do vórtice corta ao reagir debaixo d'água a " + hz + " Hz", () => {
    const { f, p, aim, until, hits, env, log } = setup(hz);
    until(9.3);
    p.x += 10;
    until(10.7);
    assert.equal(f.reaction(p), undefined);
    until(17);
    p.y = SURFACE - 7;
    until(20);
    assert.equal(f.reaction(p), undefined);
    p.x += 2;
    until(22.15);
    assert.ok(env.pulls > 0);
    const pulls = env.pulls;
    assert.equal(f.reaction(p)?.kind, "escape");
    assert.ok(f.react(p, aim.at));
    assert.equal(f.updraft, 12);
    assert.equal(f.exposed, 7);
    until(23.5);
    assert.equal(f.updraft, 0);
    assert.equal(env.pulls, pulls);
    assert.equal(log.at(-1), "escape");
    assert.deepEqual(hits, []);
  });
}

test("Orvath • o arco comum dá 4 s, o atraso não cancela o dano", () => {
  const a = setup();
  a.until(9.95);
  assert.ok(a.f.react(a.p, a.aim.at));
  assert.equal(a.f.reaction(a.p)?.stage, "hit");
  a.until(11.35);
  assert.ok(a.f.exposed > 3.75 && a.f.exposed <= 4);
  const b = setup();
  b.until(11.35);
  assert.equal(b.f.reaction(b.p)?.stage, "miss");
  assert.equal(b.f.react(b.p, b.aim.at), false);
  assert.deepEqual(b.hits, ["Presa polar"]);
  b.until(12.3);
  assert.equal(b.f.reaction(b.p), undefined);
});

test("Orvath • o fim da luta interrompe o arpão, sem salto na pose", () => {
  const { f, p, aim, until, log } = setup();
  const scene = new THREE.Scene(),
    view = new EclipseView(scene);
  until(10.15);
  assert.ok(f.react(p, aim.at));
  until(10.8);
  view.pose(f, true);
  const mouth = view.mouth.clone();
  f.strike(p, aim, 80, "basic", true);
  view.pose(f, true);
  assert.ok(view.mouth.distanceTo(mouth) < 0.001);
  assert.equal(f.response, undefined);
  assert.equal(f.reaction(p), undefined);
  until(12);
  assert.equal(log.at(-1), "death");
  view.dispose();
  assert.equal(scene.children.length, 0);
});

for (const hz of [15, 60, 120]) {
  test("Orvath • seis fendas giram sobre o centro travado a " + hz + " Hz", () => {
    for (const dodge of [true, false]) {
      const { f, p, log, hits } = setup(hz);
      const scene = new THREE.Scene(), view = new EclipseView(scene);
      let first: { x: number; z: number; yaw: number } | null = null;
      let echo = false;
      for (let i = 0; i < hz * 36; i++) {
        f.step(1 / hz, p);
        const w = f.warning;
        if (w?.kind !== "fracture") continue;
        const yaw = w.yaw!;
        assert.equal(f.reaction(p), undefined, "Fendas são evitadas nadando sem o botão de contra-ataque");
        if (!first) {
          first = { x: w.x, z: w.z, yaw };
          assert.match(f.hud(p).cue!, /Maré de Estilhaços/);
        }
        if (w.echo && !echo) {
          echo = true;
          assert.equal(first.x, w.x);
          assert.equal(first.z, w.z);
          assert.ok(Math.abs(yaw - first.yaw - Math.PI / 6) < 1e-7);
          assert.doesNotMatch(f.hud(p).cue!, /A salvo/);
        }
        if (dodge) {
          p.x = w.x + 5 * Math.cos(yaw + Math.PI / 6);
          p.z = w.z + 5 * Math.sin(yaw + Math.PI / 6);
          assert.match(f.hud(p).cue!, /A salvo/);
        }
        if (i % Math.max(1, Math.floor(hz / 4)) === 0) {
          view.fx.update(1 / hz, f.time, p, [], w, w.echo ?? false, hz === 15, hz === 60);
          const layer = scene.children.find(o => o instanceof THREE.Mesh && o.renderOrder === 11) as THREE.Mesh;
          assert.ok(layer.geometry.drawRange.count > 0 && layer.geometry.drawRange.count < 2560 * 6);
          assert.ok(layer.geometry.getAttribute("position").array.every(Number.isFinite));
        }
      }
      assert.ok(first && echo);
      assert.equal(log.filter(v => v === "fracture").length, 2);
      assert.equal(hits.filter(v => v === "Maré de Estilhaços").length, dodge ? 0 : 2);
      view.dispose();
      assert.equal(scene.children.length, 0);
    }
  });
}

test("Orvath • o arpão preserva a diferença entre ataque, habilidade e ultimate", () => {
  const damage = (kind: "basic" | "skill" | "ult") => {
    const { f, p, aim, until } = setup();
    until(9.25);
    return f.strike(p, aim, 25, kind)!.damage;
  };
  assert.ok(damage("skill") > 1.8 * damage("basic"));
  assert.ok(damage("ult") > 7 * damage("basic"));
});
