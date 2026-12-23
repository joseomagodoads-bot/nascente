import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import {
  capacity,
  refuge,
  hunts,
  regions,
  stage,
  plan,
  sourceOf,
  inArc,
  inLine,
  MONSTERS,
} from "./hunts/rules.ts";
import { makeCreature, poseCreature } from "./hunts/creatures.ts";
import { disposeModel } from "./hunts/sculpt.ts";
import { Box3 } from "three";

registerHooks({
  resolve(spec, context, next) {
    return next(
      spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec,
      context,
    );
  },
});
const { MONSTER_KINDS, defOf } = await import("./bestiary.ts");
const { World, SPAWN_X, SPAWN_Y, SPAWN_Z } = await import("./world.ts");
const { loadSave, SAVE_KEY, writeSave } = await import("./save.ts");

test("Every regional opponent has a unique ID and a working rig", () => {
  assert.equal(new Set(MONSTER_KINDS).size, MONSTER_KINDS.length);
  assert.notEqual(defOf("viuva").name, defOf("viuvaLago").name);
  assert.equal(Object.keys(MONSTERS).length, 14);
  for (const [kind, d] of Object.entries(MONSTERS)) {
    assert.equal(defOf(kind).name, d.name);
    const { group, rig } = makeCreature(kind, d.color, d.accent);
    rig.moving = true;
    rig.strike = 1;
    poseCreature(rig, 0.2, 0.1, true, false);
    const box = new Box3().setFromObject(group, true);
    assert.ok(box.max.y > 0.75 && box.max.y < 3.5, kind);
    disposeModel(group);
  }
});

test("All hunt arenas are reachable in both world generators", () => {
  for (const seed of [0, 42, 999999999])
    for (const landmarks of [true, false]) {
      const w = new World(seed, landmarks);
      for (const b of regions) {
        const l = w.lairs.find((l) => l.biome === b)!;
        const x = l.x + 0.5,
          z = l.z + 0.5,
          y = w.standY(x, z);
        assert.notEqual(y, null, `${b} ${seed}`);
        assert.ok(!w.isWater(Math.floor(x), y!, Math.floor(z)), b);
        assert.ok(
          [0, 1, 2, 3, 4, 5, 6, 7].some((i) => {
            const a = (i * Math.PI) / 4,
              xx = x + 4.5 * Math.sin(a),
              zz = z + 4.5 * Math.cos(a),
              yy = w.standY(xx, zz);
            return yy !== null && Math.abs(yy - y!) <= 1 && w.sees(xx, yy + 1, zz, x, y! + 1, z);
          }),
          `${b} arrival`,
        );
      }
    }
});

test("Every hunt has a valid timeline and the Sacristan repeats after 950 ms", () => {
  for (const h of Object.values(hunts))
    for (const id of [h.kind, h.lesson])
      for (const phase of [1, 2]) {
        const attack = plan(id, "C", 0, phase);
        assert.ok(attack.wind > attack.lock && attack.recover > 0);
        assert.equal(stage(attack, attack.wind), "impacto");
        assert.equal(
          stage(attack, attack.wind + attack.active + attack.echo + attack.recover),
          "fim",
        );
      }
  const cut = plan("sacristao", "C", 0, 2);
  assert.deepEqual(
    [0, 0.6, 0.85, 0.97, 1.799, 1.8, 1.92, 3.02].map((t) => stage(cut, t)),
    ["preparar", "travar", "impacto", "eco", "eco", "repetir", "recuperar", "fim"],
  );
  assert.ok(inArc({ x: 0, z: 0 }, 0, { x: 0, z: -3.6 }, 3.6, 130));
  assert.ok(!inLine({ x: 0, z: 0 }, 0, { x: 1, z: -3 }, 5, 0.7));
});

test("Camp protection and encounter slots use the current world, not legacy coordinates", () => {
  const c = { x: SPAWN_X, y: SPAWN_Y, z: SPAWN_Z };
  assert.ok(refuge({ ...c, x: c.x + 8 }, c));
  assert.ok(!refuge({ ...c, x: c.x + 8.01 }, c));
  assert.ok(!refuge({ ...c, y: c.y - 12 }, c));
  assert.deepEqual([1, 2, 4, 6, 8, 100].map(capacity), [6, 7, 8, 9, 10, 10]);
});

test("Projectile credit survives recycling its sender", () => {
  const enemy = { id: 7, kind: "esqueleto", name: "Esqueleto", rank: "C" as const };
  const source = sourceOf(enemy, "Flecha");
  Object.assign(enemy, { id: 10, kind: "lobo", name: "Lobo" });
  assert.deepEqual(source, {
    id: 7,
    kind: "esqueleto",
    name: "Esqueleto",
    rank: "C",
    move: "Flecha",
  });
});

test("Combat edition saves retain threats, relics and the original backup after migration", () => {
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v),
    },
  });
  const old = JSON.stringify({
    v: 2,
    level: 5,
    xp: 17,
    hp: 90,
    seed: 42,
    bag: [200, 16, 12, 0, 0, 0, 0, 0],
    placed: [{ k: 123, t: 0 }],
    carved: [],
    soul: { race: "humano", skills: [] },
    threat: { lobo: 30, sacristao: 4, viuva: 12 },
    victories: ["gelo"],
    trophies: 3,
  });
  data.set(SAVE_KEY, old);
  const s = loadSave()!;
  assert.ok(s);
  assert.equal(s.level, 5);
  assert.equal(s.x, SPAWN_X);
  assert.equal(s.threat[MONSTER_KINDS.indexOf("lobo")], 30);
  assert.ok(writeSave(s));
  const again = loadSave()!;
  assert.deepEqual(again.victories, ["gelo"]);
  assert.equal(again.trophies, 3);
  assert.equal(again.threatByKind?.viuvaLago, 12);
  assert.equal(again.threatByKind?.viuva, 0);
  assert.equal(again.bag[0], 201);
  assert.equal(again.threatByKind?.sacristao, 4);
  assert.equal(data.get("nascente-backup-combate-v2"), old);
});
