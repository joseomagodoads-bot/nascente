import assert from "node:assert/strict";
import { test } from "node:test";
import { Mesh, Scene, ShaderMaterial, Vector3 } from "three";
import { BuildFace } from "./build-face.ts";

const hit = new Vector3(-7, 0, 5);

test("cada uma das seis faces recebe as quatro quinas no plano atingido, voltadas para fora", () => {
  const marker = new BuildFace();
  assert.equal(marker.root.visible, false);
  const mesh = marker.root.children[0] as Mesh;
  const vertices = mesh.geometry.getAttribute("position");
  const center = hit.clone().addScalar(0.5);
  for (const axis of ["x", "y", "z"] as const) {
    for (const sign of [-1, 1]) {
      const normal = new Vector3();
      normal[axis] = sign;
      marker.show(hit, hit.clone().add(normal), "place");
      assert.ok(marker.root.visible);
      marker.root.updateMatrixWorld(true);
      assert.ok(mesh.getWorldDirection(new Vector3()).distanceTo(normal) < 1e-6);
      const corners = new Set<string>();
      for (let i = 0; i < vertices.count; i++) {
        const offset = new Vector3()
          .fromBufferAttribute(vertices, i)
          .applyMatrix4(mesh.matrixWorld)
          .sub(center);
        assert.ok(Math.abs(offset.dot(normal) - 0.5) < 1e-6);
        assert.ok(offset.toArray().every((n) => Math.abs(n) <= 0.500001 && Math.abs(n) > 0.18));
        corners.add(offset.toArray().map(Math.sign).join(","));
      }
      assert.equal(corners.size, 4);
    }
  }
  marker.dispose();
});

test("o marcador reaproveita a malha e desaparece sem uma face adjacente", () => {
  const marker = new BuildFace();
  const scene = new Scene();
  scene.add(marker.root);
  const mesh = marker.root.children[0] as Mesh;
  const material = mesh.material as ShaderMaterial;
  assert.ok(material.depthTest && !material.depthWrite);
  const colors = new Set<number>();
  for (const state of ["place", "dig", "blocked", "use"] as const) {
    marker.show(hit, hit.clone().add(new Vector3(0, 1, 0)), state);
    assert.equal(marker.root.children[0], mesh);
    colors.add(material.uniforms.ink.value.getHex());
  }
  assert.equal(colors.size, 4);
  marker.show(hit, null, "place");
  assert.equal(marker.root.visible, false);
  marker.show(hit, hit.clone().add(new Vector3(1, 1, 0)), "dig");
  assert.equal(marker.root.visible, false);
  marker.dispose();
  assert.equal(scene.children.length, 0);
});
