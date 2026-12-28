import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { TempestDragon } from "./tempest-dragon.ts";

function spawn() {
  const scene = new THREE.Scene();
  const dragon = new TempestDragon(scene);
  assert.equal(scene.children.length, 1);
  const mesh = scene.children[0] as THREE.SkinnedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  assert.ok(mesh.isSkinnedMesh);
  const path = Array.from(
    { length: 37 },
    (_, i) => new THREE.Vector3(400 + 7 * Math.sin(i * 0.19), 145 + Math.sin(i * 0.46), -i * 1.6),
  );
  return { dragon, scene, mesh, path };
}

test("a pele acompanha todos os 37 pontos do voo, inclusive em mergulho vertical", () => {
  const { dragon, mesh, path } = spawn();
  for (const course of [path, path.map((_, i) => new THREE.Vector3(80, 117 + i * 1.6, 301)), path.map(() => path[0])]) {
    dragon.update(course, 3, 0.1, 0.4, false);
    mesh.skeleton.update();
    const { bones } = mesh.skeleton;
    for (let j = 0; j < course.length; j++) {
      const frame = bones[j].matrixWorld;
      assert.deepEqual(new THREE.Vector3().setFromMatrixPosition(frame), course[j]);
      assert.ok(Math.abs(frame.determinant() - 1) < 1e-6);
      // As duas extremidades opostas de cada anel, depois da deformação.
      const a = mesh.getVertexPosition(j * 48, new THREE.Vector3());
      const b = mesh.getVertexPosition(j * 48 + 12, new THREE.Vector3());
      assert.ok(a.lerp(b, 0.5).distanceTo(course[j]) < 1e-4);
    }
    assert.ok(mesh.skeleton.boneMatrices?.every(Number.isFinite));
  }
  dragon.dispose();
});

test("o modo leve mantém a pose e o ataque abre a mandíbula sem trocar a malha", () => {
  const { dragon, mesh, path, scene } = spawn();
  assert.equal(mesh.visible, false);
  dragon.update(path, 1, 0, 0, false);
  const g = mesh.geometry;
  const count = g.drawRange.count;
  const pose = mesh.skeleton.bones[37].matrixWorld.clone();
  dragon.update(path, 1, 0.7, 1, true);
  assert.ok(mesh.visible);
  assert.equal(mesh.geometry, g);
  assert.ok(g.drawRange.count < count && g.drawRange.count > 0 && !(g.drawRange.count % 3));
  assert.ok(!pose.equals(mesh.skeleton.bones[37].matrixWorld));
  assert.equal(mesh.material.uniforms.flash.value, 0.7);
  assert.equal(mesh.material.uniforms.charge.value, 1);
  dragon.update([], 1, 0, 0, true);
  assert.equal(mesh.visible, false);
  let cleaned = 0;
  g.addEventListener("dispose", () => cleaned++);
  mesh.material.addEventListener("dispose", () => cleaned++);
  mesh.skeleton.computeBoneTexture();
  mesh.skeleton.boneTexture!.addEventListener("dispose", () => cleaned++);
  dragon.dispose();
  assert.equal(cleaned, 3);
  assert.equal(scene.children.length, 0);
});
