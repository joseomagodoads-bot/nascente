import assert from "node:assert/strict";
import { test } from "node:test";
import {
  findPath,
  flankGoal,
  lineOfSight,
  openGround,
  perceive,
  retreat,
  stepFloor,
} from "./monster-mind.ts";

const observer = { x: 0.5, y: 1, z: 0.5, yaw: 0, alt: 0, temper: "bando" as const, def: {} };
const front = { x: 0.5, y: 1, z: -6.5 };
const open = { solid: (_x: number, y: number, _z: number) => y < 1, floorY: () => 1 };
const wall = {
  ...open,
  solid: (x: number, y: number, z: number) => y <= 0 || (z === -2 && Math.abs(x) <= 1 && y <= 3),
};

test("parede esconde a presa, mas uma corrida deixa uma pista sonora", () => {
  assert.equal(perceive(wall, observer, front, 0, 12, false), null);
  assert.equal(perceive(wall, observer, front, 1, 12, false), "som");
  assert.equal(perceive(wall, observer, { ...front, z: -1.8 }, 0, 12, true), null);
  assert.equal(perceive(open, observer, front, 0, 12, false), "direto");
  assert.equal(perceive(open, observer, { ...front, y: -10 }, 2, 12, true), null);
});

test("visão frontal, tocaia e audição das criaturas cegas são diferentes", () => {
  const ahead = { ...front, z: -10.5 };
  const back = { ...front, z: 11.5 };
  assert.equal(perceive(open, observer, ahead, 0, 12, false), "direto");
  assert.equal(perceive(open, observer, back, 0, 12, false), null);
  assert.equal(perceive(open, observer, back, 0, 12, true), "direto");
  assert.equal(perceive(open, { ...observer, temper: "tocaia" }, ahead, 1.6, 12, false), null);
  const blind = { ...observer, def: { blind: true } };
  assert.equal(perceive(open, blind, front, 0, 12, true), null);
  assert.equal(perceive(open, blind, front, 1, 12, true), "direto");
  assert.equal(perceive(wall, blind, front, 1, 12, true), "som");
});

test("raio detecta uma lasca de muro entre amostras, inclusive na volta", () => {
  const corner = { solid: (x: number, _y: number, z: number) => x === 1 && z === 0 };
  const a = { x: 0.5, y: 1, z: 0.49 },
    b = { x: 3.5, y: 1, z: 3.49 };
  assert.equal(lineOfSight(corner, a, b), false);
  assert.equal(lineOfSight(corner, b, a), false);
  assert.equal(lineOfSight(open, a, a), true);
  assert.equal(lineOfSight(open, { ...a, x: -3 }, { ...b, x: 0, z: 0 }), true);
});

test("matilha distribui os dois flancos em relação ao líder", () => {
  const center = flankGoal(observer, front, 0, 3);
  const right = flankGoal(observer, front, 1, 3);
  const left = flankGoal(observer, front, 2, 3);
  assert.deepEqual(center, front);
  assert.equal(right.x - center.x, 3);
  assert.equal(left.x - center.x, -3);
  assert.equal(left.z, right.z);
});

test("recuo evita a ravina, a parede e o raio da fogueira", () => {
  const archer = { x: 0.5, y: 1, z: 0.5 };
  const world = { ...open, floorY: (x: number) => (x < 0 ? -4 : 1) };
  const motion = retreat(world, archer, front, 1, () => false);
  assert.ok(motion && motion.x > 0 && motion.z > 0);
  assert.equal(
    retreat(world, archer, front, 1, (q) => q.z > 1),
    null,
  );
  assert.equal(
    retreat(wall, archer, front, 1, () => false),
    null,
  );
});

test("o caminho contorna paredes sem atravessar diagonais ou o refúgio", () => {
  const avoid = (q: { x: number; z: number }) => q.x > 1 && q.z < 1 && q.z > -3;
  const path = findPath(wall, 0.5, 1, 0.5, front.x, front.z, 132, avoid);
  assert.deepEqual(path.at(-1), { x: front.x, z: front.z });
  assert.ok(path.some((q) => q.x < -1));
  for (const [i, q] of path.entries()) {
    const prev = i > 0 ? path[i - 1] : observer;
    assert.ok(!avoid(q) && !wall.solid(Math.floor(q.x), 1, Math.floor(q.z)));
    assert.ok(!wall.solid(Math.floor(prev.x), 1, Math.floor(q.z)));
    assert.ok(!wall.solid(Math.floor(q.x), 1, Math.floor(prev.z)));
  }
  assert.deepEqual(findPath(wall, 0.5, 1, 0.5, front.x, front.z, 1), []);
});

test("piso, altura livre e água são checados para todos os membros da ninhada", () => {
  assert.ok(openGround({ ...open, isWater: () => false }, 1, 1, 0));
  assert.ok(!openGround({ ...open, isWater: () => true }, 1, 1, 0));
  assert.ok(!openGround({ ...open, isWater: () => false }, 1, 4, 0));
  assert.ok(!openGround({ ...wall, isWater: () => false }, 1, 1, -2));
  assert.equal(stepFloor(open, 1, 0, 5), null);
  assert.equal(stepFloor(open, 1, 0, 4), 1);
  assert.equal(stepFloor({ ...open, solid: (_x, y) => y === 4 }, 1, 0, 3), null);
});
