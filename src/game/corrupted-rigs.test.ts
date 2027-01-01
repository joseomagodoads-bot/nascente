import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import { Scene, SkinnedMesh, Vector3 } from "three";
import type { Mob, Stage } from "./horde.ts";

const base = new URL("./", import.meta.url);
registerHooks({
  resolve(spec, context, next) {
    if (spec.startsWith("@/")) return next(new URL(`../${spec.slice(2)}.ts`, base).href, context);
    if (context.parentURL?.startsWith(base.href) && /^\.\.?\/[^.]+$/.test(spec)) spec += ".ts";
    return next(spec, context);
  },
  load(url, context, next) {
    if (!url.startsWith(base.href) || !url.endsWith(".ts")) return next(url, context);
    const source = stripTypeScriptTypes(readFileSync(new URL(url), "utf8"), { mode: "transform", sourceUrl: url });
    return { shortCircuit: true, format: "module", source };
  },
});

const { Horde } = await import("./horde.ts");
const { CAVE_SPAWNS, CORRUPTED, MONSTER_KINDS, MONSTERS, SPAWNS } = await import("./bestiary.ts");
const { HIT_AT } = await import("./corruption.ts");
const { huntDrops } = await import("./hunt-loot.ts");
const jumpers = ["saltadorBrasa", "saltadorGelo", "saltadorMinerio", "saltadorCristal"] as const;
const kinds = ["mimico", ...jumpers] as const;
const origin = { x: 0.5, y: 64, z: 0.5 };

function arena() {
  const noop = () => {};
  const scene = new Scene();
  const hero = { ...origin, z: -1.5, hp: 100, maxHp: 100, dead: false, level: 8, yaw: 0, rollT: 0, grounded: true };
  const world = {
    ruined: true, caveAt: () => 0, isWater: () => false, floorY: () => 64, standY: () => 64,
    solid: (_x: number, y: number) => y < 64, sees: () => true, biomeId: () => "floresta",
  };
  const stage = {
    hero, world, scene, save: { kills: 0, threat: [] }, audio: new Proxy({}, { get: () => noop }),
    protectedAt: () => false, lost: () => false, bait: () => null, noise: () => 0, immersed: () => false,
    shake: noop, float: noop, say: noop,
    hurtHero: () => assert.fail("a IA comum aplicou dano durante uma fase controlada"),
    slide: () => assert.fail("a IA comum moveu uma criatura controlada"),
    findSpot: () => assert.fail("tentou gerar fauna da superfície"),
  };
  return { horde: new Horde(stage as unknown as Stage), hero, scene };
}

function body(m: Mob) {
  const mesh = m.mesh.children.find(o => o instanceof SkinnedMesh && o.material === m.rig.solid);
  assert.ok(mesh instanceof SkinnedMesh, m.kind);
  return mesh;
}

test("as quatro carapaças são distintas e os corrompidos ficam fora dos sorteios da superfície", t => {
  assert.deepEqual([...CORRUPTED].sort(), [...kinds].sort());
  const living = new Set([...Object.values(SPAWNS), ...Object.values(CAVE_SPAWNS)].flat().map(row => row.kind));
  for (const kind of kinds) {
    assert.equal(MONSTER_KINDS.filter(id => id === kind).length, 1, kind);
    assert.equal(MONSTERS[kind].look.a, kind === "mimico" ? "mimico" : "saltador");
    assert.ok(!living.has(kind), kind);
    assert.ok(huntDrops(kind, () => 0).length >= 1, kind);
    assert.equal(huntDrops(kind, () => 0.99).length, 0, kind);
  }
  const { horde } = arena();
  t.after(() => horde.dispose());
  horde.spawnWild(true);
  assert.equal(horde.mobs.length, 0);
  // Usar as cores dos vértices detecta a reutilização acidental da primeira malha no cache.
  const colors = jumpers.map(kind => {
    const m = horde.loose(kind, "C", 3, origin);
    const attr = body(m).geometry.getAttribute("color");
    const sum = new Vector3();
    for (let i = 0; i < attr.count; i++) {
      sum.x += attr.getX(i);
      sum.y += attr.getY(i);
      sum.z += attr.getZ(i);
    }
    return sum.toArray().join(",");
  });
  assert.equal(new Set(colors).size, jumpers.length);
});

test("reaproveitar uma vaga oculta não troca o alvo vivo nem compartilha seu esqueleto", t => {
  const { horde, scene } = arena();
  t.after(() => horde.dispose());
  for (const kind of kinds) {
    const a = horde.loose(kind, "C", 3, origin);
    const id = a.id, rig = a.rig;
    const b = horde.loose(kind, "D", 1, { ...origin, x: 4.5 });
    const otherId = b.id;
    assert.notEqual(a.id, b.id);
    assert.notEqual(body(a).skeleton, body(b).skeleton);
    b.corruption = { phase: kind === "mimico" ? "hide" : "fuse", progress: 0.8, radius: 3 };
    horde.dismissUnder(b);
    horde.pose(1 / 60, 1, 64);
    assert.ok(!b.alive && !b.mesh.visible && !b.mesh.parent);
    const next = horde.loose(kind, "D", 1, { ...origin, z: 7.5 });
    assert.equal(next.corruption, undefined, "a animação anterior não pode voltar na nova aparição");
    assert.notEqual(next.id, otherId);
    assert.notEqual(next.id, id);
    assert.ok(next.alive && a.alive && a.id === id && a.rig === rig && a.mesh.parent === scene);
    assert.equal(horde.mobs.filter(m => m.kind === kind).length, 2);
    horde.dismissUnder(a);
    horde.dismissUnder(next);
  }
  assert.ok(horde.mobs.every(m => !m.alive));
});

test("as poses controladas permanecem articuladas e sem ataques da horda a 15, 30 e 60 FPS", t => {
  const { horde, hero, scene } = arena();
  t.after(() => horde.dispose());
  horde.bakeAll();
  const point = new Vector3();
  for (const kind of kinds) {
    const m = horde.loose(kind, "B", 5, origin);
    const id = m.id;
    const phases = kind === "mimico" ? ["reveal", "sprint", "strike", "hide"] as const
      : ["idle", "crouch", "jump", "fuse"] as const;
    assert.ok(m.rig.joints.length > 1 && m.crown > 0);
    if (kind === "mimico") assert.ok(m.crown > 4);
    for (const fps of [15, 30, 60]) {
      const dt = 1 / fps;
      hero.z = fps === 30 ? -18.5 : -1.5;
      for (const phase of phases) {
        const joint = m.rig.tags.get(kind === "mimico" ? "armL" : "crystalL")?.[0];
        assert.ok(joint);
        const initial = joint.o.quaternion.clone();
        let motion = 0;
        for (let frame = 0; frame <= fps; frame++) {
          const progress = frame / fps;
          m.corruption = { phase, progress, radius: m.def.range };
          horde.step(dt);
          horde.pose(dt, 1, 64);
          if (!frame) initial.copy(joint.o.quaternion);
          motion = Math.max(motion, initial.angleTo(joint.o.quaternion));
          assert.equal(m.gem.visible, false, kind);
          const warning = phase === "fuse" || (phase === "strike" && progress < HIT_AT);
          assert.equal(horde.fx["marks"].count, warning ? 1 : 0, phase);
          if (warning) assert.equal(horde.fx["shape"].getW(0), Math.fround(m.def.range * 2));
          assert.ok(m.alive && m.id === id && m.act === null && m.leap === null, kind);
          assert.ok(m.x === origin.x && m.y === origin.y && m.z === origin.z && m.alt === 0, phase);
          assert.ok(m.corruption.phase === phase && m.corruption.progress === progress, phase);
          if (frame !== Math.floor(fps * 0.7) && frame !== Math.floor(fps / 3)) continue;
          assert.ok(m.mesh.visible && m.mesh.parent === scene, kind);
          m.mesh.updateMatrixWorld(true);
          for (const { o } of m.rig.joints) assert.ok(o.matrixWorld.elements.every(Number.isFinite), phase);
          const mesh = body(m);
          const count = mesh.geometry.getAttribute("position").count;
          assert.ok(count > 0);
          for (let i = 0; i < count; i += Math.ceil(count / 48)) {
            mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
            assert.ok(point.distanceTo(m.mesh.position) < 24, `${kind} ${phase} ${fps} FPS`);
          }
        }
        if (phase === "strike" || phase === "fuse") assert.ok(motion > 0.1, `${kind} parado na fase ${phase}`);
      }
    }
    horde.dismissUnder(m);
  }
});
