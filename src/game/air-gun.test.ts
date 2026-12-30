import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { AIR_RANGE, AirGun } from "./air-gun.ts";
import type { Mob } from "./horde.ts";
import type { Point } from "./tempest.ts";

const origin = { x: 0.5, y: 10.5, z: 0.5 };
const right = { x: 1, y: 0, z: 0 };
const mob = (x: number, z = 0.5, alt = 0): Mob =>
  ({ x, y: 9.5, z, alt, crown: 2, scale: 1, team: "wild", alive: true }) as Mob;

function arena(solid: (x: number, y: number, z: number) => boolean = () => false) {
  const scene = new THREE.Scene();
  const hits: [Mob, number][] = [];
  const dragon: [number, number][] = [];
  const impacts: Point[] = [];
  const mobs: Mob[] = [];
  const path: Point[] = [];
  const gun = new AirGun(scene, {
    solid,
    mobs: () => mobs,
    gone: (m) => m.dying > 0,
    dragon: () => path,
    hitMob: (m, damage) => hits.push([m, damage]),
    hitDragon: (i, damage) => dragon.push([i, damage]),
    impact: (p) => impacts.push({ ...p }),
  });
  const shoot = (dir = right, from = origin) => gun.fire(from, dir, 20, 1500);
  const mesh = scene.children[0] as THREE.InstancedMesh<
    THREE.OctahedronGeometry,
    THREE.MeshBasicMaterial
  >;
  return { gun, shoot, scene, mesh, mobs, path, dragon, hits, impacts };
}

test("a rajada intercepta a primeira criatura no segmento, mesmo em um quadro longo", () => {
  const a = arena();
  const direct = mob(26),
    near = mob(26, 2),
    far = mob(33);
  a.mobs.push(
    far,
    near,
    Object.assign(mob(2), { team: "ally" as const }),
    Object.assign(mob(3), { alive: false }),
    Object.assign(mob(4), { dying: 1 }),
    direct,
  );
  assert.ok(a.shoot({ x: 10, y: 0, z: 0 }));
  a.gun.step(1 / 60);
  assert.equal(a.impacts.length, 0);
  assert.ok(a.mesh.visible && a.mesh.count > 0);
  a.gun.step(0.16);
  assert.equal(a.impacts.length, 1);
  assert.ok(a.impacts[0].x > 25 && a.impacts[0].x < 26);
  assert.equal(a.hits.length, 2);
  assert.ok(a.hits.some(([m, d]) => m === direct && d === 20));
  assert.ok(a.hits.some(([m, d]) => m === near && d > 0 && d < 20));
  a.gun.step(0.4);
  assert.equal(a.hits.length, 2);
  assert.equal(a.mesh.visible, false);
});

test("a face exposta da parede recebe o impacto e contém o dano de área", () => {
  const a = arena((x) => x === 13);
  const exposed = mob(12.5, 1.8);
  a.mobs.push(exposed, mob(14.5));
  a.path.push({ ...origin, x: 16.5 });
  a.shoot();
  a.gun.step(0.1);
  assert.ok(Math.abs(a.impacts[0].x - 13) < 0.001);
  assert.deepEqual(
    a.hits.map(([m]) => m),
    [exposed],
  );
  assert.deepEqual(a.dragon, []);
});

test("o primeiro bloco intercepta um tiro rasante que só cruza sua quina", () => {
  const a = arena((x, y, z) => x === -4 && y === 10 && z === 2);
  a.shoot({ x: -1, y: 0, z: 1 }, { ...origin, x: -0.501, z: 0.5 });
  a.gun.step(0.04);
  assert.ok(Math.abs(a.impacts[0].x + 3) < 0.001);
  assert.ok(a.impacts[0].z < 3);
});

test("o tiro vertical acerta a altura real de voo e não a coluna sob o alvo", () => {
  for (const direction of [-1, 1]) {
    const a = arena();
    const high = mob(0.5, 0.5, 14);
    a.mobs.push(high, mob(22, 0.5, 10));
    a.shoot();
    a.gun.step(0.22);
    assert.equal(a.impacts.length, 0);
    a.shoot({ x: 0, y: direction, z: 0 }, { ...origin, y: 24.5 - 20 * direction });
    a.gun.step(0.09);
    assert.deepEqual(a.hits, [[high, 20]]);
    assert.equal(a.impacts[0].y, 24.5 - direction);
  }
});

test("a cauda à frente da cabeça recebe um único dano, sem atingir o alvo atrás", () => {
  const a = arena();
  a.path.push({ ...origin, x: 28 }, { ...origin, x: 26 }, { ...origin, x: 25 });
  a.mobs.push(mob(34));
  a.shoot();
  a.gun.step(0.1);
  assert.deepEqual(a.dragon, [[2, 1500]]);
  assert.deepEqual(a.hits, []);
  assert.equal(a.impacts.length, 1);
});

test("uma explosão vizinha atinge uma única articulação com dano reduzido", () => {
  const a = arena();
  a.mobs.push(mob(8));
  a.path.push({ ...origin, x: 8, z: 4.5 }, { ...origin, x: 8, z: 3.5 });
  a.shoot();
  a.gun.step(0.1);
  assert.equal(a.dragon.length, 1);
  assert.equal(a.dragon[0][0], 1);
  assert.ok(a.dragon[0][1] > 0 && a.dragon[0][1] < 1500);
});

test("o projétil expira no limite sem explosão no vazio", () => {
  const a = arena((x) => x === AIR_RANGE + 1);
  a.mobs.push(mob(AIR_RANGE + 2));
  assert.equal(a.shoot({ x: 0, y: 0, z: 0 }), false);
  assert.equal(a.shoot({ x: NaN, y: 1, z: 0 }), false);
  a.shoot();
  a.gun.step(1);
  a.gun.step(1);
  assert.equal(a.impacts.length, 0);
  assert.equal(a.hits.length, 0);
  assert.equal(a.mesh.visible, false);
});

test("qualidade altera só o número de fragmentos, e limpar interrompe disparos em trânsito", () => {
  const effects: number[] = [];
  for (const low of [false, true]) {
    const a = arena((x) => x === 21);
    for (let frame = 0; frame < 600; frame++) {
      if (frame % 5 === 0) assert.ok(a.shoot());
      a.gun.step(1 / 60, low);
      assert.ok(a.mesh.count <= a.mesh.instanceMatrix.count);
    }
    effects.push(a.mesh.count);
    assert.equal(a.impacts.length, 120);
    assert.equal(a.scene.children.length, 1);
    a.shoot();
    a.gun.step(0);
    a.gun.clear();
    a.gun.step(1);
    assert.equal(a.impacts.length, 120);
    assert.equal(a.mesh.count, 0);
    let released = 0;
    a.mesh.addEventListener("dispose", () => released++);
    a.mesh.geometry.addEventListener("dispose", () => released++);
    a.mesh.material.addEventListener("dispose", () => released++);
    a.gun.dispose();
    assert.equal(released, 3);
    assert.equal(a.scene.children.length, 0);
  }
  assert.ok(effects[0] > effects[1]);
});
