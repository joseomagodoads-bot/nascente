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
const { Tempest, forecast, aimJoint, insideSpell, DRAGON_HP, REACH } = await import("./tempest.ts");
const { Flight, MAX_AIRSPEED, SKY_CEILING } = await import("./flight.ts");
const { TempestFX } = await import("./tempest-fx.ts");
const { BOSS_BY_KIND } = await import("./bestiary.ts");
const { advanceSky } = await import("./sky-clock.ts");
const { NascenteEngine } = await import("./engine.ts");
const player = () => ({
  x: 512.5,
  y: 64,
  z: 600.5,
  yaw: 0,
  flying: false,
  dead: false,
  blocked: false,
});
function sim(seed = 139, practice = true) {
  const log: string[] = [],
    hits: string[] = [];
  const callbacks = { message: (m: string) => log.push(m), damage: (m: string) => hits.push(m) };
  const s = new Tempest(seed, callbacks);
  const p = player();
  if (practice) s.summon(0, 19.5);
  function run(dt: number, frames = 1) {
    for (let i = 0; i < frames; i++) s.step(dt, 0, 19.5, p);
  }
  function fly() {
    p.y = 154;
    p.flying = true;
    run(1 / 60);
  }
  return { s, p, run, fly, log, hits, callbacks };
}

test("chuvas, tempestades e clareiras variam por semente e a Lua de Sangue atravessa a meia-noite", () => {
  const clear = forecast(5, 0, 7);
  assert.equal(clear.dragon, false);
  assert.equal(forecast(5, 0, 23.999).blood, 1);
  assert.equal(forecast(5, 1, 0).blood, 1);
  assert.equal(forecast(5, 1, 0).id, forecast(5, 0, 23.999).id);
  assert.equal(forecast(5, 1, 5.3).blood, 0);
  assert.equal(forecast(5, 1, 20).blood, 0);
  assert.equal(forecast(5, 8, 21).blood, 1);
  let dry = 0,
    rain = 0,
    thunder = 0,
    dragon = 0,
    red = 0;
  for (let seed = 1; seed <= 3000; seed++) {
    const f = forecast(seed, 0, 11.5);
    if (!f.rain) dry++;
    else if (!f.storm) rain++;
    else thunder++;
    if (f.dragon) dragon++;
    if (forecast(seed, 0, 20).dragon) red++;
    assert.equal(f.dragon, forecast(seed, 0, 12.0).dragon);
    if (f.dragon) assert.ok(f.storm > 0);
  }
  assert.ok(dry && rain && thunder);
  assert.ok(dragon / thunder > 0.25 && dragon / thunder < 0.35);
  assert.ok(red / 3000 > 0.66 && red / 3000 < 0.74);
});

test("encontro livre, articulações equidistantes, segue além de 280 blocos e larga na fuga", () => {
  assert.equal(DRAGON_HP, Math.max(...Object.values(BOSS_BY_KIND).map((b) => b.hp)) * 100);
  const { s, p, run, fly, hits } = sim();
  run(1 / 60, 660);
  assert.equal(s.hunting, false);
  assert.equal(hits.length, 0);
  assert.equal(s.path.length, 37);
  assert.ok(s.path.every((v) => v.y >= 149));
  p.y = 133;
  p.flying = true;
  run(1 / 60);
  assert.equal(s.hunting, false);
  p.y = 145;
  p.blocked = true;
  run(1 / 60);
  assert.equal(s.hunting, false);
  p.blocked = false;
  fly();
  assert.ok(s.hunting && s.locked);
  for (let i = 0; i < 960; i++) {
    p.x += 0.32;
    run(1 / 60);
    assert.ok(s.hunting);
    for (let j = 1; j < s.path.length; j++) {
      const a = s.path[j - 1],
        b = s.path[j];
      assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) - 1.6) < 1e-6);
    }
  }
  assert.ok(s.head!.x > 745);
  assert.ok(s.range(p) < 75);
  p.y = 110;
  run(1 / 60);
  assert.ok(!s.hunting && !s.spell && !s.locked);
  assert.ok(s.head);
});

test("Canglong acompanha subida, curva diagonal e reentrada sem saltar nem sair do alcance", () => {
  for (const hz of [20, 30, 60]) {
    const { s, p, fly, run } = sim();
    fly();
    const dt = 1 / hz,
      flight = new Flight();
    flight.takeoff();
    for (const up of [true, false]) {
      for (let frame = 0; frame < 22 * hz; frame++) {
        const old = { ...s.head! };
        const diagonal = frame >= 6 * hz && frame < 8 * hz;
        flight.steer(dt, 1, 0, up && !diagonal, !up && !diagonal, false, p.y, true);
        if (diagonal) assert.equal(flight.horizontal, 38);
        const advance = flight.horizontal * dt * (diagonal ? Math.SQRT1_2 : 1);
        p.x += advance;
        if (diagonal) p.z += advance;
        p.y = Math.min(SKY_CEILING, Math.max(144, p.y + flight.vertical * dt));
        run(dt);
        assert.ok(s.hunting && s.locked && s.range(p) < REACH);
        const h = s.head!;
        assert.ok(Math.abs(h.y - old.y) <= 120 * dt + 1e-6);
        assert.ok(Math.hypot(h.x - old.x, h.z - old.z) <= 55 * dt);
        if (frame % hz === 0) {
          const dir = new THREE.Vector3().subVectors(h, p).normalize();
          assert.ok(aimJoint(s.path, p, dir) >= 0);
          for (let i = 1; i < s.path.length; i++) {
            const a = s.path[i - 1],
              b = s.path[i];
            assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) - 1.6) < 1e-6);
          }
        }
      }
      assert.equal(p.y, up ? SKY_CEILING : 144);
      if (up) assert.ok(s.head!.y >= SKY_CEILING - 8);
    }
    p.y = 111;
    run(dt);
    assert.ok(!s.hunting && !s.locked && !s.spell);
  }
});

test("treino em órbita preserva altitude e mira livre, patrulha natural continua nas nuvens", () => {
  let seed = 1;
  while (!forecast(seed, 0, 19.5).dragon) seed++;
  const normal = sim(seed, false);
  Object.assign(normal.p, { y: SKY_CEILING, flying: true });
  normal.run(1 / 60, 180);
  assert.ok(!normal.s.hunting && normal.s.head && normal.s.head.y < 180);

  const { s, p, run, callbacks } = sim();
  Object.assign(p, { y: SKY_CEILING, flying: true });
  run(1 / 60, 90);
  assert.ok(s.hunting && s.locked && s.range(p) < REACH);
  const dir = new THREE.Vector3().subVectors(s.head!, p).normalize();
  assert.ok(s.shoot(p, p, dir, 3000, true)?.damage);
  s.locked = false;
  const resumed = new Tempest(139, callbacks, JSON.parse(JSON.stringify(s.save())), true);
  assert.deepEqual(resumed.head, s.head);
  assert.ok(resumed.hunting && !resumed.locked && resumed.hp === s.hp);
  for (let tick = 0; tick < 60; tick++) {
    p.x += MAX_AIRSPEED / 60;
    resumed.step(1 / 60, 0, 19.5, p);
  }
  assert.ok(!resumed.hunting && !resumed.locked && !resumed.spell);
});

test("todas as técnicas acertam parado, despistam no eixo Y e respeitam o sinal congelado", () => {
  for (const dodge of [false, true]) {
    const { s, p, hits, run, fly } = sim();
    fly();
    const names: string[] = [];
    for (let n = 0; n < 4; n++) {
      for (let k = 0; k < 400 && !s.spell; k++) run(1 / 60);
      const spell = s.spell!;
      names.push(spell.name);
      assert.ok(spell.left > 1);
      const target = { ...spell.marks[0] };
      if (dodge) p.y += 17;
      run(1 / 60, 30);
      assert.deepEqual(spell.marks[0], target);
      assert.ok(s.charge > 0);
      for (let k = 0; k < 240 && s.spell; k++) run(1 / 60);
      assert.equal(hits.length, dodge ? 0 : n + 1);
      assert.equal(s.sound, "strike");
      if (dodge) p.y -= 17;
    }
    assert.equal(new Set(names).size, 4);
    assert.equal(names[3], "Firmamento Partido");
  }
  const m = { x: 0, y: 160, z: 0 };
  const spell = { name: "Sopro do trovão" as const, marks: [m], radius: 3, left: 0, duration: 2 };
  assert.ok(insideSpell(spell, { ...m, x: 20 }, { ...m, x: 10 }));
  assert.ok(!insideSpell(spell, { ...m, x: 20 }, { ...m, x: 10, y: 168 }));
});

test("mira livre considera altura, corpo intercepta e um tiro errado não causa dano", () => {
  const { s, p, fly } = sim();
  fly();
  const eye = { ...p, y: 160 },
    up = { x: 0, y: 1, z: 0 };
  const path = [
    { ...eye, y: 191 },
    { ...eye, y: 184 },
  ];
  assert.equal(aimJoint(path, eye, up), 1);
  assert.equal(aimJoint(path, eye, { x: 0, y: -1, z: 0 }), -1);
  assert.equal(aimJoint(path, eye, { x: 1, y: 0, z: 0 }), -1);
  assert.equal(s.shoot(eye, eye, { x: 0, y: -1, z: 0 }, 3000, true), undefined);
  assert.equal(s.hp, DRAGON_HP);
  const dir = new THREE.Vector3().subVectors(s.head!, eye).normalize();
  const hit = s.shoot(eye, eye, dir, 3000, true)!;
  assert.ok(hit.damage > 0 && !hit.killed);
  assert.equal(hit.damage, 7200);
  assert.ok(s.arcs.length === 2);
});

test("o treino é privado e o golpe fatal continua disponível no encontro natural, sem novo prêmio ao recarregar", () => {
  let seed = 1;
  while (!forecast(seed, 0, 19.5).dragon) seed++;
  const { s, p, fly, callbacks } = sim(seed, false);
  fly();
  const dir = new THREE.Vector3().subVectors(s.head!, p).normalize();
  assert.ok(s.shoot(p, p, dir, 3000, true)?.killed);
  assert.equal(s.shoot(p, p, dir, 3000, true), undefined);
  assert.equal(s.sound, "death");
  assert.equal(s.head, undefined);
  const restart = new Tempest(seed, callbacks, JSON.parse(JSON.stringify(s.save())));
  restart.step(0.02, 0, 19.5, p);
  assert.equal(restart.hp, 0);
  assert.equal(restart.head, undefined);
  const privateRun = sim();
  privateRun.fly();
  const saved = privateRun.s.save();
  assert.equal(new Tempest(seed, callbacks, saved, false).practice, false);
  assert.equal(new Tempest(seed, callbacks, saved, true).practice, true);
});

test("a luta mantém a tempestade após o amanhecer e retoma a vida salva", () => {
  const { s, p, callbacks, fly } = sim();
  fly();
  const clock = advanceSky(0, 19.5, 195);
  s.step(0.02, clock.day, clock.hour, p);
  assert.ok(s.hunting && s.storm === 1 && !s.blood);
  s.hp = DRAGON_HP * 0.25;
  const restored = new Tempest(139, callbacks, JSON.parse(JSON.stringify(s.save())), true);
  restored.step(0.02, clock.day, clock.hour, p);
  assert.equal(restored.hp, s.hp);
  assert.ok(restored.furious && restored.hunting);
  p.dead = true;
  restored.step(0.02, clock.day, clock.hour, p);
  assert.ok(!restored.hunting && !restored.lift);
});

test("um lote de efeitos cobre as quatro magias e some sem vazar geometrias", () => {
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera();
  cam.position.set(512, 158, 605);
  const fx = new TempestFX(scene),
    { s, fly, run } = sim();
  fly();
  const mesh = scene.children[0] as THREE.Mesh;
  const seen = new Set<string>();
  for (let k = 0; k < 570; k++) {
    run(1 / 30);
    fx.update(cam, s, k / 30, k % 2 === 0, k % 3 === 0);
    if (s.spell) {
      seen.add(s.spell.name);
      assert.ok(mesh.visible);
      assert.ok(mesh.geometry.drawRange.count > 0 && mesh.geometry.drawRange.count < 2200 * 6);
    }
    if (k % 20 === 0)
      assert.ok(mesh.geometry.getAttribute("position").array.every(Number.isFinite));
  }
  assert.equal(seen.size, 4);
  fx.dispose();
  assert.equal(scene.children.length, 0);
});

test("uma classe comum usa o pulo durante a passagem, pousa após perder a corrente e não invoca o treino", () => {
  const { s, run } = sim();
  run(1 / 60);
  const p = {
    ...player(),
    x: 4.5,
    y: 64,
    z: 4.5,
    vy: 0,
    grounded: true,
    rollT: 0,
    dashT: 0,
    leapT: 0,
    air: 0,
  };
  const noop = () => {};
  const e = Object.assign(Object.create(NascenteEngine.prototype), {
    player: p,
    save: { soul: {} },
    tempest: s,
    horde: { hunts: {} },
    prefs: { steady: true },
    velX: 0,
    velZ: 0,
    swim: { afloat: false },
    stick: { x: 0, y: 0 },
    down: new Set(),
    lock: -1,
    holdJump: true,
    req: { attack: false },
    build: false,
    planar: 0,
    turn: 0,
    camYaw: 0,
    t: 0,
    bursts: { emit: noop },
    say: noop,
    world: { solid: (_: number, y: number) => y < 64 },
    checkRoof: () => false,
  });
  assert.equal(e.summonTempest(), false);
  for (let i = 0; i < 26; i++) e.readWings(1 / 60);
  assert.equal(e.flying, false);
  for (let i = 0; i < 4; i++) e.readWings(1 / 60);
  assert.ok(e.flying);
  s.path.length = 0;
  p.y = 80;
  Object.assign(e, {
    swim: { afloat: false, sub: 0, step: () => false, current: () => null },
    combat: { speed: 1 },
    horde: { drag: () => 1, hunts: {} },
    world: { solid: (_: number, y: number) => y < 64, cell: () => 0, floorY: () => 64 },
    audio: { step: noop },
    save: { soul: { race: "humano" } },
  });
  for (let i = 0; i < 180 && e.flying; i++) e.movePlayer(1 / 60);
  assert.equal(p.y, 64);
  assert.equal(e.flying, false);
  assert.ok(p.grounded);
});
