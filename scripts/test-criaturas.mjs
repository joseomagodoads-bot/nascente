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
          if (id === entry)
            return (
              code +
              `
            export { MONSTERS, CORRUPTED, RUIN_KINDS, SPAWNS, CAVE_SPAWNS } from "./bestiary";
            export { defOf } from "./bestiary";
            export { makeMonster, bake, clearKit } from "./monster-kit";
            export { poseMonster } from "./monster-pose";
          `
            );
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
  const {
    createMobPreview,
    mobList,
    MONSTERS,
    RUIN_KINDS, CORRUPTED,
    SPAWNS,
    CAVE_SPAWNS,
    makeMonster,
    bake,
    defOf,
    clearKit,
    poseMonster,
  } = await import(pathToFileURL(path));
  assert.equal(mobList.length, 78 + CORRUPTED.length);
  assert.equal(new Set(mobList.map((m) => m.kind)).size, mobList.length);
  assert.throws(() => createMobPreview("celestial"));
  assert.throws(() => createMobPreview("not-a-mob"));
  assert.throws(() => createMobPreview("besouro"));
  const living = [...Object.values(SPAWNS), ...Object.values(CAVE_SPAWNS)]
    .flat()
    .map((row) => row.kind);
  assert.deepEqual(RUIN_KINDS, ["caoOssario", "sineiroOco", "mariposaLuto"]);
  for (const kind of [...RUIN_KINDS, ...CORRUPTED, "titereiro"]) assert(!living.includes(kind), kind);
  for (const [index, kind] of RUIN_KINDS.entries()) {
    const def = MONSTERS[kind];
    assert.equal(!!def.fly, kind === "mariposaLuto");
    assert.equal(def.skills.length, 4);
    assert(def.skills[0].wind >= 0.8 && def.skills[0].rest >= 0.9, kind);
    bake(kind, def.look);
    bake(kind, def.look);
    const rig = makeMonster(kind, def.look);
    const solid = rig.group.children.find((mesh) => mesh.material === rig.solid);
    const near = solid.geometry.attributes.position.count;
    rig.near(false);
    assert(solid.geometry.attributes.position.count < near, kind);
    const signal = rig.tags.get(["ribsL", "clapper", "lidUp"][index])[0].o;
    const rest = signal.quaternion.clone();
    for (const move of def.skills) {
      for (const wind of [1, 0]) {
        poseMonster(rig, {
          t: 0,
          dt: 0,
          id: 0,
          phase: 0,
          speed: 0,
          flying: !!def.fly,
          alert: true,
          anim: move.anim,
          wind,
          hit: 1 - wind,
          since: 0,
          hurt: 0,
          daze: 0,
          dead: 0,
          asleep: 0,
        });
        if (wind) assert(signal.quaternion.angleTo(rest) > 0.2, kind);
        rig.group.updateMatrixWorld(true);
        assert(
          Number.isFinite(
            new Box3().setFromObject(rig.group, true).getSize(new Vector3()).length(),
          ),
          kind,
        );
      }
    }
    rig.dispose();
  }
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
  let nearTriangles = 0,
    farTriangles = 0,
    flexible = 0;
  const caves = new Set(
    Object.values(CAVE_SPAWNS)
      .flat()
      .map((row) => row.kind),
  );
  assert.equal(caves.size, 13);
  for (const kind of [...mobList.map((row) => row.kind), "eco"]) {
    const def = defOf(kind);
    bake(kind, def.look);
    bake(kind, def.look);
    const rig = makeMonster(kind, def.look);
    const copy = makeMonster(kind, def.look);
    const solid = rig.group.children.find((node) => node.material === rig.solid);
    const twin = copy.group.children.find((node) => node.material === copy.solid);
    assert.equal(solid.geometry, twin.geometry, kind);
    assert.notEqual(solid.skeleton, twin.skeleton, kind);
    assert.equal(new Set(rig.joints.map((j) => j.name)).size, rig.joints.length, kind);
    const pose = {
      id: 2,
      t: 1.4,
      dt: 0,
      phase: 2,
      speed: 2.7,
      flying: !!def.fly,
      alert: true,
      anim: def.hits[0],
      hit: 0.1,
      wind: 0.9,
      since: 0,
      hurt: 0,
      daze: 0,
      dead: 0,
      asleep: 0,
    };
    const costs = [];
    for (const near of [true, false]) {
      rig.near(near);
      let triangles = 0;
      for (const mesh of rig.group.children.filter((it) => it.isSkinnedMesh && it.visible)) {
        const { skinWeight: w, skinIndex: ids, position: p } = mesh.geometry.attributes;
        triangles += mesh.geometry.index.count / 3;
        if (mesh === solid) {
          const attributes = mesh.geometry.attributes;
          const style = attributes.tissue;
          assert.equal(style.count, p.count, kind);
          assert.equal(style.itemSize, 4);
          assert(style.normalized);
          assert(attributes.normal.array.every(Number.isFinite), kind);
          assert(attributes.color.array.every(Number.isFinite), kind);
          assert(style.array.every((v, i) => (i % 4 ? v > 0 : v <= 3)), kind);
        }
        assert(p.array.every(Number.isFinite), kind);
        let mixed = false;
        for (let i = 0; i < w.count; i++) {
          const sum = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i);
          if (
            Math.abs(sum - 1) > 1e-6 ||
            ids.getX(i) >= rig.joints.length ||
            ids.getY(i) >= rig.joints.length
          )
            assert.fail(kind + " invalid skin at " + i);
          if (w.getY(i) > 0) mixed = true;
        }
        if (near && mixed && mesh === solid) flexible++;
      }
      costs.push(triangles);
      for (const dt of [1 / 15, 1 / 30, 1 / 60]) {
        for (const move of [...def.hits, ...def.skills.map((skill) => skill.anim)]) {
          for (const wind of [1, 0]) {
            rig.group.rotation.set(0, 0, 0);
            poseMonster(rig, { ...pose, dt, anim: move, wind, hit: 1 - wind });
            rig.group.updateMatrixWorld(true);
            for (const joint of rig.joints)
              assert(joint.o.matrixWorld.elements.every(Number.isFinite), kind);
          }
        }
      }
    }
    assert(costs[1] < costs[0], kind + " near/far " + costs);
    nearTriangles += costs[0];
    farTriangles += costs[1];
    assert.notEqual(twin.geometry, solid.geometry, kind);
    copy.dispose();
    rig.dispose();
  }
  clearKit();
  assert(flexible > 55);
  console.log({ nearTriangles, farTriangles, flexible });
  console.log({ count, attacks, creatures: mobList.length });
} finally {
  await rm(temp, { recursive: true, force: true });
}
