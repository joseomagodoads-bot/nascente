import assert from "node:assert/strict";
import { test } from "node:test";
import {
  Defense,
  GUARDS,
  ROLLS,
  actionCost,
  armored,
  behind,
  front,
  guardHit,
  loadBand,
  recoveryDelay,
  safeRoll,
  shotContact,
  swingPhase,
} from "./duel.ts";
import { rollTravel } from "./motion.ts";

test("os cortes de peso são 30 e 70, com custos, alcances e durações distintos", () => {
  assert.deepEqual([0, 29, 30, 69, 70, 105].map(loadBand), [
    "leve",
    "leve",
    "média",
    "média",
    "pesada",
    "pesada",
  ]);
  const l = ROLLS.leve,
    m = ROLLS.média,
    h = ROLLS.pesada;
  assert.ok(
    l.dist > m.dist &&
      m.dist > h.dist &&
      l.dur < m.dur &&
      m.dur < h.dur &&
      h.cost > m.cost &&
      m.cost > l.cost,
  );
});

for (const [name, safeTicks] of [
  ["leve", 21],
  ["média", 16],
  ["pesada", 9],
] as const) {
  test("janela e distância da rolagem " + name + " a 15, 30, 60 e 120 quadros por segundo", () => {
    const r = ROLLS[name],
      dt = 1 / 60;
    for (const fps of [15, 30, 60, 120]) {
      let remaining = r.dur,
        acc = 0,
        distance = 0,
        n = 0;
      const protectedTicks: number[] = [];
      for (let i = 0; i < fps; i++) {
        acc += 1 / fps;
        while (acc + 1e-10 >= dt) {
          acc -= dt;
          const prev = remaining;
          remaining = Math.max(0, prev - dt);
          distance += r.dist * (rollTravel(1 - remaining / r.dur) - rollTravel(1 - prev / r.dur));
          n++;
          if (safeRoll(r, remaining)) protectedTicks.push(n);
        }
      }
      assert.equal(protectedTicks.length, safeTicks);
      assert.equal(protectedTicks.at(0), Math.round(r.safeFrom * 60));
      assert.equal(protectedTicks.at(-1), Math.round(r.safeTo * 60) - 1);
      assert.ok(Math.abs(distance - r.dist) < 1e-8);
    }
  });
}

test("a proteção do golpe pesado não cobre o começo nem a recuperação", () => {
  assert.deepEqual([0, 0.319, 0.32, 0.42, 0.59, 0.6, 1].map(swingPhase), [
    "preparo",
    "preparo",
    "preparo",
    "golpe",
    "golpe",
    "recuperação",
    "recuperação",
  ]);
  assert.deepEqual(
    [0.31, 0.32, 0.5, 0.6].map((t) => armored(true, t)),
    [false, true, true, false],
  );
  assert.equal(armored(false, 0.44), false);
  const d = new Defense();
  assert.equal(d.hit(40, 50, false), false);
  assert.equal(d.hit(15, 50, true), false);
  assert.equal(d.braced, true);
  d.stagger(false);
  assert.ok(d.stun > 0 && !d.braced && !d.guard);
  d.tick(0.55);
  assert.equal(d.hit(60, 50, false), true);
});

test("aparar requer uma nova pressão, com 3 passos de antecipação e recarga", () => {
  for (const s of ["arma", "broquel", "escudo", "torre"] as const) {
    const d = new Defense();
    assert.equal(d.raise(s, true, 100), GUARDS[s].parry ? 6 : 0);
    const valid: number[] = [];
    for (let tick = 1; tick <= 25; tick++) {
      d.tick(1 / 60);
      if (d.deflecting) valid.push(tick);
    }
    assert.equal(valid.length, Math.round(GUARDS[s].parry * 60));
    if (valid.length) assert.equal(valid[0], 3);
    d.lower();
    assert.equal(d.raise(s, true, 50), 0);
    d.tick(0.6);
    assert.equal(d.raise(s, false, 60), 0);
    assert.equal(d.deflecting, false);
  }
});

test("a torre perde menos fôlego e vida, e zerar ao bloquear quebra a guarda", () => {
  const cost = (a: keyof typeof GUARDS) => guardHit(a, "blade", 18, 100, 90);
  const a = cost("arma"),
    b = cost("broquel"),
    c = cost("escudo"),
    t = cost("torre");
  assert.ok(a.cost > b.cost && b.cost > c.cost && c.cost > t.cost);
  assert.ok(a.damage > b.damage && b.damage > c.damage && c.damage > t.damage && t.damage > 0);
  assert.equal(guardHit("torre", "blade", 18, 100, t.cost).broken, true);
  assert.equal(guardHit("torre", "blade", 18, 100, t.cost + 1).broken, false);
  assert.ok(guardHit("torre", "crush", 18, 100, 90).cost > t.cost);
  const d = new Defense();
  d.stagger(true);
  assert.equal(d.raise("broquel", true, 80), 0);
  assert.equal(d.guard, false);
  assert.equal(d.stun, 1.1);
});

test("um crítico pelas costas exige ângulo duplo e proximidade", () => {
  const me = { x: 0, z: 0, yaw: 0 },
    enemy = { x: 0, z: -1.7, yaw: 0 };
  assert.equal(behind(me, enemy), true);
  assert.equal(behind(me, { ...enemy, yaw: Math.PI }), false);
  assert.equal(behind({ ...me, yaw: Math.PI }, enemy), false);
  assert.equal(behind(me, { ...enemy, z: -2.3 }), false);
  assert.ok(front(0, 0, -1) > 0.99 && front(0, 0, 1) < -0.99 && front(0, 2, 0) < 0.35);
});

test("tiros rápidos não atravessam o corpo e tiros altos passam por cima da rolagem", () => {
  const a = { x: -8, y: 1.32, z: 0 },
    b = { x: 8, y: 1.32, z: 0 },
    p = { x: 0, y: 0, z: 0 };
  assert.equal(shotContact(a, b, p, 0.43), true);
  assert.equal(shotContact(a, b, { ...p, hurtHeight: 0.76 }, 0.43), false);
  assert.equal(shotContact(a, b, { ...p, z: 0.48 }, 0.43), false);
  assert.equal(shotContact({ ...p, y: 7 }, { ...p, y: -4 }, p, 0.43), true);
  assert.equal(shotContact(a, { ...b, y: 14 }, p, 0.43), false);
});

test("golpe forte, magia básica e esgotamento têm custos e pausas próprios", () => {
  assert.equal(actionCost(0, false, true), 5);
  assert.equal(actionCost(0, false, false), 8);
  assert.equal(actionCost(10, false, false), 15);
  assert.equal(actionCost(10, true, false), 27);
  assert.deepEqual(
    [1, 16, 28].map((x) => recoveryDelay(x, false)),
    [0.42, 0.56, 0.76],
  );
  assert.equal(recoveryDelay(1, true), 0.93);
});
