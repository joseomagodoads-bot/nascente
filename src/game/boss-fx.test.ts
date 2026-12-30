import assert from "node:assert/strict";
import { test } from "node:test";
import { Group, type Mesh, Scene } from "three";
import { registerHooks } from "node:module";
import { Zs } from "./zone-shape.ts";
import type { Mob, Zone } from "./horde";
import type { Hunter } from "./hunts/encounters";
import { hunts, plan, regions } from "./hunts/rules.ts";
import { makeCreature, poseCreature } from "./hunts/creatures.ts";
import { disposeModel } from "./hunts/sculpt.ts";

// BossFx consulta o bioma de origem das criaturas das fronteiras.
registerHooks({
  resolve(spec, context, next) {
    if (spec === "./content") spec += ".ts";
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { BossFx } = await import("./boss-fx.ts");

function fixture() {
  const scene = new Scene();
  const fx = new BossFx(scene);
  const mesh = scene.children[0] as Mesh;
  const geometry = mesh.geometry;
  const position = geometry.getAttribute("position");
  const actor = {
    alive: true,
    kind: "bossGelo",
    def: { biome: "gelo" },
    mesh: new Group(),
    scale: 2.4,
    crown: 2,
    alt: 0,
    act: { t: 0.81, segs: [{ anim: "corteD", from: 0, hit: 0.96 }] },
  } as unknown as Mob;
  const zone = {
    x: 3,
    y: 0,
    z: -5,
    shape: Zs.Line,
    yaw: 0,
    w: 1,
    r: 8,
    arc: 1,
  } as Zone;
  function verifyMesh() {
    assert.equal(scene.children.length, 1);
    assert.ok(mesh.visible && geometry.drawRange.count > 0);
    const index = geometry.getIndex()!;
    for (let i = 0; i < geometry.drawRange.count; i++) {
      const v = index.getX(i);
      assert.ok(v >= 0 && v < position.count);
      assert.ok(Number.isFinite(position.getX(v) + position.getY(v) + position.getZ(v)));
    }
  }
  return { fx, mesh, geometry, position, actor, zone, verifyMesh };
}

test("O impacto de linha usa a área travada, esmaece e libera a malha do duelo", () => {
  const { fx, mesh, geometry, position, actor, zone, verifyMesh } = fixture();
  fx.impact(actor, zone);
  zone.x = actor.x = 100;
  zone.yaw = Math.PI;
  fx.begin();
  fx.end(0.4, 1);
  verifyMesh();
  for (let i = 0; i < geometry.drawRange.count; i++) {
    const v = geometry.getIndex()!.getX(i);
    assert.ok(Math.abs(position.getX(v) - 3) <= 0.5);
    assert.ok(position.getZ(v) >= -13 && position.getZ(v) <= -5);
  }
  fx.begin();
  fx.end(0.016, 1.4);
  assert.equal(mesh.visible, false);
  let disposed = false;
  geometry.addEventListener("dispose", () => {
    disposed = true;
  });
  fx.dispose();
  assert.equal(mesh.parent, null);
  assert.ok(disposed);
});

test("A onda acompanha o raio da colisão e a qualidade leve reduz os vértices", () => {
  const { fx, geometry, position, actor, zone, verifyMesh } = fixture();
  zone.shape = Zs.Ring;
  zone.live = 0.5;
  zone.dur = 1;
  let full = 0;
  for (const rich of [true, false]) {
    fx.rich = rich;
    fx.begin();
    fx.sustain(actor, zone, 0.5);
    fx.end(0.016, 0.5);
    verifyMesh();
    if (rich) full = geometry.drawRange.count;
    else assert.ok(geometry.drawRange.count < full);
    for (let i = 0; i < geometry.drawRange.count; i++) {
      const v = geometry.getIndex()!.getX(i);
      const r = Math.hypot(position.getX(v) - zone.x, position.getZ(v) - zone.z);
      assert.ok(Math.abs(r - zone.r * 0.5 * 0.94) < 0.00001);
    }
  }
  fx.dispose();
});

test("Os sete rituais mantêm a origem enquanto as juntas animam", () => {
  const { fx, verifyMesh } = fixture();
  for (const region of regions) {
    const kind = hunts[region].kind;
    const { rig, group, crown } = makeCreature(kind, 0x334455, 0xffaa11);
    const spec = plan(kind, "S", 3, 2);
    const origin = { x: 3, y: 1, z: 2 };
    const m = {
      ...origin,
      kind,
      alive: true,
      scale: 1.6,
      model: rig,
      mesh: group,
      crown,
      phase2: true,
      action: { ...spec, t: 0.8, origin, yaw: 0 },
    } as unknown as Hunter;
    group.position.copy(origin);
    for (const t of [0.8, 1.5]) {
      m.action!.t = t;
      poseCreature(rig, t, 1 / 60, true, false);
      fx.begin();
      fx.hunt(m, region, t);
      fx.end(1 / 60, t);
      verifyMesh();
      assert.deepEqual(group.position.toArray(), [3, 1, 2]);
    }
    disposeModel(group);
  }
  fx.dispose();
});

test("Rajadas simultâneas têm limite fixo e não deixam rastros no próximo duelo", () => {
  const { fx, actor, zone, verifyMesh, geometry, mesh } = fixture();
  for (let i = 0; i < 300; i++) fx.impact(actor, zone);
  fx.begin();
  fx.world(actor, 0.81);
  fx.end(1, 1);
  verifyMesh();
  assert.ok(geometry.drawRange.count <= geometry.getIndex()!.count);
  fx.begin();
  fx.end(1 / 60, 2);
  assert.equal(mesh.visible, false);
  fx.dispose();
});

test("trocar de arena apaga o impacto ainda ativo antes do próximo quadro", (t) => {
  const { fx, actor, zone, mesh, geometry, verifyMesh } = fixture();
  t.after(() => fx.dispose());
  fx.impact(actor, zone);
  fx.begin();
  fx.end(1 / 60, 0);
  verifyMesh();
  fx.reset();
  assert.equal(mesh.visible, false);
  fx.begin();
  fx.end(1 / 60, 1 / 60);
  assert.equal(geometry.drawRange.count, 0);
  assert.equal(mesh.visible, false);
});
