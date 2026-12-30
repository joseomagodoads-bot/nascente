// Exercita o carregamento, o giro manual e todos os golpes do bestiário na galeria.
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "vite";
import { Vector3, Group, Box3 } from "three";

const root = fileURLToPath(new URL("../", import.meta.url));
const temp = await mkdtemp(join(tmpdir(), "nascente-criaturas-"));
try {
  const entry = join(root, "src/game/mob-gallery.ts");
  const { output } = await build({
    root,
    configFile: false,
    logLevel: "warn",
    resolve: { alias: { "@": join(root, "src") } },
    plugins: [
      {
        name: "teste-bestiario",
        transform(code, id) {
          if (id === entry) return code + "\nexport { MONSTERS };";
        },
      },
    ],
    build: {
      write: false,
      target: "es2022",
      minify: false,
      assetsInlineLimit: 0,
      rollupOptions: { input: entry, preserveEntrySignatures: "strict" },
    },
  });
  const path = join(temp, "bestiario.mjs");
  await writeFile(path, output.find((c) => c.type === "chunk" && c.isEntry).code);
  const { createMobPreview, mobList, MONSTERS } = await import(pathToFileURL(path));
  assert.equal(mobList.length, 75);
  assert.equal(new Set(mobList.map((m) => m.kind)).size, mobList.length);
  assert.throws(() => createMobPreview("celestial"));
  assert.throws(() => createMobPreview("not-a-mob"));
  assert.throws(() => createMobPreview("besouro"));
  let count = 0,
    attacks = 0;
  for (const { kind, name } of mobList) {
    assert.equal(name, MONSTERS[kind].name);
    const actor = createMobPreview(kind);
    const scene = new Group();
    scene.add(actor.group);
    for (const dim of [actor.width, actor.height, actor.depth])
      assert(Number.isFinite(dim) && dim > 0.1 && dim < 12, kind + ":" + dim);
    const box = new Box3().setFromObject(actor.group, true),
      center = box.getCenter(new Vector3());
    assert(Math.abs(center.x) + Math.abs(center.z) + Math.abs(box.min.y) < 1e-6, kind);
    const point = new Vector3();
    const orig = (actor.group.rotation.y = 0.38);
    for (const p of [null, null, null, null, 0.25, 0.47, null]) {
      actor.animate(p === null ? 0.95 : 0, p);
      actor.group.updateMatrixWorld(true);
      actor.group.traverse((o) => {
        if (!o.isSkinnedMesh) return;
        for (let i = 0; i < o.geometry.attributes.position.count; i += 7) {
          o.getVertexPosition(i, point).applyMatrix4(o.matrixWorld);
          assert(Number.isFinite(point.length()) && point.length() < 20, kind);
        }
      });
    }
    for (let j = 0; j < MONSTERS[kind].hits.length; j++) {
      for (let i = 0; i < 79; i++) {
        actor.animate(1 / 60, i / 78);
        assert.equal(actor.group.rotation.y, orig);
        actor.group.updateMatrixWorld(true);
        actor.group.traverse((o) => {
          assert(o.matrixWorld.elements.every(Number.isFinite));
        });
        count++;
      }
      actor.animate(1 / 60, null);
      attacks++;
    }
    actor.dispose();
    actor.animate(1 / 60, null);
    actor.dispose();
    assert.equal(scene.children.length, 0);
  }
  console.log({ count, attacks, creatures: mobList.length });
} finally {
  await rm(temp, { recursive: true, force: true });
}
