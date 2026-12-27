import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import {
  capacity,
  distance,
  offset,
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
import { Box3, Group, Scene } from "three";
import type { Hunter } from "./hunts/encounters.ts";
import type { Stage } from "./horde.ts";
import { salvo, travelLimit } from "./hunts/salvos.ts";

registerHooks({
  resolve(spec, context, next) {
    if (spec.startsWith(".") && !spec.endsWith(".ts") && !spec.endsWith(".js") &&
        context.parentURL?.startsWith(new URL("./", import.meta.url).href)) spec += ".ts";
    return next(
      spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec,
      context,
    );
  },
});
const { Encounters } = await import("./hunts/encounters.ts");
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
        const x = l.x,
          z = l.z,
          y = w.standY(x, z);
        assert.notEqual(y, null, `${b} ${seed}`);
        assert.ok(!w.isWater(Math.floor(x), y!, Math.floor(z)), b);
        for (const entry of [4.5, 8])
          assert.ok(
            [0, 1, 2, 3, 4, 5, 6, 7].some((i) => {
              const a = (i * Math.PI) / 4,
                xx = x + entry * Math.sin(a),
                zz = z + entry * Math.cos(a),
                yy = w.standY(xx, zz);
              return yy !== null && Math.abs(yy - y!) <= 1 && w.sees(xx, yy + 1, zz, x, y! + 1, z);
            }),
            `${b} arrival at ${entry}`,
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

test("Each second phase has a distinct, escapable pattern with time to see every pulse", () => {
  const patterns = new Set<string>();
  const target = { x: 1, z: -6 };
  for (const { kind } of Object.values(hunts)) {
    const attacks = [0, 1, 2, 3].map((turn) => plan(kind, "C", turn, 2));
    assert.ok(new Set(attacks.map((a) => a.move)).size >= 3, kind);
    const volley = attacks[3];
    assert.equal(volley.move, "salvo");
    assert.ok(volley.wind >= 1);
    const marks = salvo(kind, target, 0.61, []);
    patterns.add(JSON.stringify(marks));
    assert.ok(marks.length >= 5 && marks.length <= 15, kind);
    assert.ok(
      marks.every((q) => q.at >= 0 && q.at + 0.16 <= volley.active),
      kind,
    );
    assert.ok(
      marks.some((q) => distance(q, target) < q.radius),
      kind,
    );
    // Existe um caminho a pé, sem depender de rolagem ou invencibilidade.
    const exits = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);
    assert.ok(
      exits.some((yaw) =>
        marks.every((q) =>
          [0, 0.04, 0.08, 0.12, 0.16].every(
            (dt) =>
              distance(q, offset(target, yaw, (volley.wind + q.at + dt - 0.25) * 3.8)) >
              q.radius + 0.1,
          ),
        ),
      ),
      kind,
    );
  }
  assert.equal(patterns.size, 7);
});

test("A dash terminates at the arena boundary even from an off-center position", () => {
  const center = { x: 70, z: -60 };
  for (const angle of [0, 1, 2, 3, 4, 5, 6]) {
    const origin = offset(center, 2, 15);
    const d = travelLimit(origin, angle, 14, center, 15.2);
    assert.ok(d >= 0 && d <= 14);
    assert.ok(distance(offset(origin, angle, d), center) <= 15.2 + 1e-8);
  }
});

function trial(region: (typeof regions)[number], phase = 1, turn = 0, separation = 3) {
  const world = new World(42, true);
  const { x, z, r } = world.lairs.find((l) => l.biome === region)!;
  const center = { x, z, y: world.standY(x, z)! };
  const hero = { ...center, z: z - separation, dead: false };
  const kind = hunts[region].kind;
  const boss = {
    ...center,
    kind,
    def: defOf(kind),
    mesh: new Group(),
    rig: {},
    rank: "C",
    alive: true,
    team: "wild",
    cd: 0,
    slow: 0,
    hurt: 0,
    stun: 0,
    daze: 0,
    pathT: 0,
    path: [],
    yaw: 0,
  } as unknown as Hunter;
  let hits = 0;
  const noop = () => {};
  const stage = {
    world,
    hero,
    scene: new Scene(),
    hurtHero: () => hits++,
    say: noop,
    audio: {
      signal: noop,
      breath: noop,
      splash: noop,
      boom: noop,
      shot: noop,
      blink: noop,
      cast: noop,
      swing: noop,
    },
  } as unknown as Stage;
  const duel = new Encounters(stage, [boss]);
  duel.active = { region, mode: "boss", enemy: boss, center, radius: r };
  duel.attach(boss);
  boss.phase = phase;
  boss.phase2 = phase === 2;
  boss.turn = turn;
  function step() {
    duel.tick(1 / 60);
    duel.update(boss, 1 / 60);
  }
  step();
  const action = boss.action!;
  assert.ok(action, region);
  return {
    duel,
    hero,
    boss,
    center,
    world,
    action,
    step,
    finish() {
      for (let i = 0; boss.action && i < 500; i++) step();
      assert.equal(boss.action, null, region);
      duel.dispose();
      assert.equal(world.blockers.size, 0);
      return hits;
    },
  };
}

test("All seven hunters commit on the first warning and miss a player who has moved", () => {
  for (const region of regions) {
    for (const turn of [0, 1, 3]) {
      const phase = turn === 3 ? 2 : 1;
      const moving = trial(region, phase, turn);
      const { action, hero, duel } = moving;
      const locked = {
        yaw: action.yaw,
        target: { ...action.target },
        pulses: structuredClone(action.pulses),
      };
      // Reage em 250 ms e anda sem invulnerabilidade. Contra os golpes
      // baixos, salta no momento em que a frente passa pelos pés.
      const start = { ...hero };
      const direction = Array.from({ length: 16 }, (_, i) => (Math.PI * (i - 4)) / 8).find((yaw) =>
        action.pulses.every((q) =>
          [0, 0.04, 0.08, 0.12, 0.16].every(
            (dt) =>
              distance(q, offset(start, yaw, (action.wind + q.at + dt - 0.25) * 3.8)) >
              q.radius + 0.1,
          ),
        ),
      );
      assert.notEqual(direction, undefined);
      for (let i = 0; i < 400 && moving.boss.action; i++) {
        if (action.move === "wave" || action.move === "sweep") {
          const peak = action.wind + (action.move === "wave" ? 0.31 : 0.12);
          hero.y = start.y + Math.max(0, 1.15 - 13 * (action.t - peak) ** 2);
        } else {
          Object.assign(hero, offset(start, direction!, Math.max(0, action.t - 0.25) * 3.8));
        }
        moving.step();
        if (i % 30 === 0) duel.render(1 / 60, i / 60);
      }
      assert.deepEqual({ yaw: action.yaw, target: action.target, pulses: action.pulses }, locked);
      assert.equal(moving.finish(), 0, region + " " + action.move);
      const still = trial(region, phase, turn);
      assert.equal(still.finish(), 1, region + " " + action.move);
    }
  }
});

test("A new wall interrupts the announced attack and the return trail stops at contact", () => {
  for (const region of ["gelo", "vulcao", "pantano", "floresta"] as const) {
    const t = trial(region, 2, 0, 5);
    t.duel.pillar({ ...t.center, z: t.center.z - 2 }, "pilar");
    assert.equal(t.world.blockers.size, 3);
    assert.equal(t.finish(), 0, region);
    if (region === "gelo") assert.ok(t.action.limit < 2, "no ice across the wall");
  }
});

test("Standing just outside the marked charge lane is safe", () => {
  const t = trial("floresta");
  t.hero.x += t.action.width + 0.02;
  assert.equal(t.finish(), 0);
});

test("Both echoes punish returning early but never turn towards a flank", () => {
  for (const region of ["gelo", "sagrado"] as const) {
    const still = trial(region, 2);
    assert.equal(still.finish(), 2, region);
    const moving = trial(region, 2);
    const { action, hero } = moving;
    while (action.t < action.wind + action.active) moving.step();
    hero.x += 4;
    assert.equal(moving.finish(), 1, region);
  }
});
