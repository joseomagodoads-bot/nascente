import assert from "node:assert/strict";
import { test } from "node:test";
import { Bone } from "three";
import { CH, CHANNELS, type Pose } from "./clips.ts";
import { FlightMotion, approachSeconds } from "./flight-motion.ts";
import { Flight, type FlightFrame } from "./flight.ts";
import type { HeroMotion } from "./hero.ts";

function rig(fps = 60) {
  const air = new FlightMotion(),
    sim = new Flight(),
    f = sim.frame;
  Object.assign(f, { active: true, armed: true });
  const pose: Pose = new Float32Array(CHANNELS);
  const m: HeroMotion = {
    t: 0,
    dt: 1 / fps,
    phase: 0,
    speed: 0,
    grounded: false,
    flying: true,
    roll: "none",
    rollU: 0,
    vy: 0,
    flight: f,
  };
  const left = new Bone(),
    right = new Bone();
  const plume = () => Array.from({ length: 12 }, () => new Bone());
  const a = plume(),
    b = plume();
  const tick = (n = 1, input: Partial<FlightFrame> = {}) => {
    Object.assign(f, input);
    for (let j = 0; j < n; j++) {
      m.t += m.dt;
      m.vy = f.vy;
      m.speed = Math.sqrt(Math.max(0, f.speed * f.speed - f.vy * f.vy));
      m.grounded = !f.active;
      m.flying = f.active;
      air.step(m);
      pose.fill(0);
      if (f.active) air.pose(m, pose);
      else if (air.landing) air.absorb(pose, 0);
      air.wing(1, left, a, 1, 0.19, m.dt);
      air.wing(-1, right, b, 1, 0.19, m.dt);
      sim.consumed();
    }
    return pose;
  };
  return { air, sim, f, m, left, right, a, b, tick, pose };
}

test("o freio visual lê o primeiro apoio na trajetória e não examina toda a coluna", () => {
  let calls = 0;
  const world = {
    solid(x: number, y: number, z: number) {
      calls++;
      return x === 6 && y === 89 && z === -3;
    },
  };
  assert.equal(approachSeconds(world, 2, 100, -0.5, 8, 2, -5, 144), Infinity);
  assert.equal(approachSeconds(world, 2, 820, -0.5, 8, -400, -5, 144), Infinity);
  assert.equal(calls, 0);
  assert.equal(approachSeconds(world, 2, 100, -0.5, 8, -20, -5, 144), 0.5);
  assert.equal(approachSeconds(world, 2, 100, -0.5, 8, -20, 5, 144), Infinity);
  calls = 0;
  assert.equal(approachSeconds(world, 2, 100, -0.5, 8, -420, 5, 144), Infinity);
  assert.ok(calls <= 30);
});

test("as 24 manobras produzem combinações distintas de articulações", () => {
  const samples = new Map<string, string>();
  for (let n = 0; n < 24; n++) {
    const r = rig(),
      { m, sim, air, left, right, a, b, pose, tick } = r;
    tick(36);
    const move = { speed: 26, boost: 0.77, stage: 2 };
    let label = "";
    switch (n) {
      case 0:
        label = "decolagem";
        r.f.active = false;
        tick(1);
        sim.takeoff();
        tick(7, { armed: true, speed: 8, vy: 8 });
        break;
      case 1:
        label = "pairar";
        tick(11);
        break;
      case 2:
        label = "subida";
        tick(40, { speed: 9, vy: 9 });
        break;
      case 3:
        label = "diagonal";
        tick(40, { speed: 26, vy: 19 });
        break;
      case 4:
        label = "crista";
        tick(37, { speed: 25, vy: 25 });
        tick(10, { speed: 0, vy: 0 });
        break;
      case 5:
        label = "arranque";
        tick(7, { speed: 12, stage: 1, boom: 1 });
        break;
      case 6:
        label = "impulso";
        tick(10, { ...move, boom: 2 });
        break;
      case 7:
        label = "disparo";
        tick(12, { speed: 53, boost: 1, boom: 3, stage: 3 });
        break;
      case 8:
        label = "supersônico";
        tick(62, { speed: 408, boost: 1, stage: 3, rush: 1 });
        break;
      case 9:
        label = "curva";
        tick(22, { ...move, bank: 0.31 });
        break;
      case 10:
        label = "curva fechada";
        tick(22, { ...move, bank: 0.93 });
        break;
      case 11:
        label = "inversão";
        tick(22, { ...move, bank: 0.9 });
        tick(8, { bank: -0.85 });
        break;
      case 12:
        label = "deslocamento lateral";
        m.strafe = Math.PI / 2;
        tick(31, move);
        break;
      case 13:
        label = "recuo";
        m.strafe = Math.PI;
        tick(31, move);
        break;
      case 14:
        label = "freio";
        tick(25, move);
        tick(12, { speed: 0, stage: 0, boost: 0 });
        break;
      case 15:
        label = "descida";
        tick(24, { speed: 9, vy: -9 });
        break;
      case 16:
        label = "mergulho";
        tick(47, { speed: 42, vy: -42, boost: 1, dive: 1 });
        break;
      case 17:
        label = "reentrada";
        tick(40, { speed: 198, vy: -196, dive: 1, reentry: 0.9, boost: 1 });
        break;
      case 18:
        label = "recuperação";
        tick(32, { speed: 37, vy: -37 });
        tick(14, { speed: 10, vy: 0 });
        break;
      case 19:
        label = "coice";
        tick(3, { ...move, recoil: 0.95, aimPitch: 0.4 });
        break;
      case 20:
        label = "precisão";
        tick(30, { armed: false, speed: 6 });
        break;
      case 21:
        label = "aproximação";
        tick(29, { speed: 33, vy: -33 });
        m.approach = 0.15;
        tick(10);
        break;
      case 22:
        label = "pouso suave";
        sim.land(-6);
        tick(6);
        break;
      case 23:
        label = "pouso forte";
        sim.land(-52);
        tick(10);
        break;
    }
    const joints = [
      ...pose,
      air.pitch,
      air.bank,
      left.rotation.z,
      right.rotation.z,
      a[0].rotation.y,
      b[9].rotation.z,
    ];
    assert.ok(joints.every(Number.isFinite), label);
    const signature = joints.map((x) => x.toFixed(2)).join(",");
    assert.ok(!samples.has(signature), label + " repetiu " + samples.get(signature));
    samples.set(signature, label);
  }
  assert.equal(samples.size, 24);
});

test("curvas deslocam as asas em sentidos opostos e a inversão tem inércia", () => {
  const r = rig();
  r.tick(28, { bank: 1, speed: 25, boost: 0.7 });
  assert.ok(r.air.bank > 0.8);
  const diff = r.left.rotation.y + r.right.rotation.y;
  assert.ok(Math.abs(diff) > 0.05);
  r.tick(1, { bank: -1 });
  assert.ok(r.air.bank > 0.56);
  r.tick(30);
  assert.ok(r.air.bank < -0.8);
  assert.ok((r.left.rotation.y + r.right.rotation.y) * diff < 0);
  assert.ok(Math.abs(r.a[1].rotation.x - r.a[11].rotation.x) > 0.001);
});

test("decolagem, descida, freio e pouso continuam coerentes a 15, 30, 60 e 120 quadros", () => {
  const rows = [];
  for (const hz of [15, 30, 60, 120]) {
    const { air, tick, m, sim } = rig(hz);
    sim.takeoff();
    tick(hz, { armed: true, speed: 9, vy: 9 });
    const up = air.pitch;
    tick(hz, { speed: 34, vy: 0, bank: 0.82, boost: 1, stage: 2 });
    const turn = air.bank;
    tick(hz, { speed: 44, vy: -44, bank: 0, dive: 1, stage: 3 });
    const dive = air.pitch;
    for (let i = 0; i < Math.ceil(0.57 * hz); i++) {
      m.approach = Math.max(0, 0.55 - i / hz);
      tick();
    }
    const flare = air.pitch;
    assert.ok(dive > 2.6 && flare < 0.37);
    sim.land(-44);
    let depth = 0;
    for (let i = 0; i < hz; i++) depth = Math.max(depth, tick()[CH.kl]);
    assert.ok(depth > 1.44);
    assert.equal(air.moving, false);
    rows.push([up, turn, dive, flare, depth]);
  }
  for (let col = 0; col < 5; col++) {
    const a = rows.map((r) => r[col]);
    assert.ok(Math.max(...a) - Math.min(...a) < 0.19, JSON.stringify(rows));
  }
});
test("movimento reduzido, pausa, mergulho na água, morte e retomada", () => {
  const r = rig();
  r.tick(40, { speed: 31, boost: 0.8, bank: 0.9, steady: true });
  assert.ok(r.air.bank > 0 && r.air.bank < 0.39);
  const before = [r.air.bank, r.air.pitch, r.left.rotation.y, r.a[5].rotation.x];
  r.m.dt = 0;
  r.tick(10);
  assert.deepEqual(before, [r.air.bank, r.air.pitch, r.left.rotation.y, r.a[5].rotation.x]);
  r.m.dt = 1 / 60;
  r.m.swim = { mode: "nado", u: 0, phase: 0, tilt: 0 };
  r.tick();
  assert.equal(r.air.moving, false);
  r.m.swim = null;
  r.tick(12);
  assert.equal(r.air.moving, true);
  r.m.dead = { id: "deathKneel", u: 0.5 };
  r.tick();
  assert.equal(r.air.moving, false);
  assert.equal(r.air.bank, 0);
  r.m.dead = null;
  r.tick(2, { speed: 0, bank: 0, boost: 0 });
  assert.ok(Math.abs(r.air.pitch) < 0.02);
});

test("a visita de voo livre é temporária e nasce acima da avenida", async () => {
  const { registerHooks } = await import("node:module");
  const hooks = registerHooks({
    resolve(spec, context, next) {
      return next(
        spec.startsWith("@/") ? new URL("../" + spec.slice(2) + ".ts", import.meta.url).href : spec,
        context,
      );
    },
  });
  Object.assign(globalThis, { __NASCENTE_SOLO__: true, __NASCENTE_OWNER__: true });
  try {
    const save = await import("./save.ts");
    const sky = save.visitOpenSky(),
      town = save.visitCity(sky.seed);
    assert.ok(save.isCityVisit(sky) && sky.inFlight && !sky.under?.on);
    assert.equal(sky.y - town.y, 26);
    assert.equal(sky.gear.items.asas, 1);
    assert.ok(!sky.soul.developer && !town.inFlight);
    assert.ok(save.writeSave(sky));
    assert.ok(save.saveSeen(sky.seed, new Set([2]), sky));
  } finally {
    hooks.deregister();
  }
});
