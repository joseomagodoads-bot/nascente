import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import type { Place, Stage } from "./puppets.ts";

registerHooks({
  resolve(spec, context, next) {
    return next(
      spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec,
      context,
    );
  },
});
const { World, SPAWN_X, SPAWN_Z } = await import("./world.ts");
const { RuinWatch } = await import("./ruin-watch.ts");
const { deadGround } = await import("./ruins.ts");
const { M } = await import("./blocks.ts");

const w = new World(860304646, true, true, false, true);
const sites = w.ruinsNear(SPAWN_X, SPAWN_Z, 96);

function setup(kind: (typeof sites)[number]["kind"]) {
  const site = sites.find((s) => s.kind === kind)!;
  assert.ok(site);
  const hero = { x: site.x + Math.sign(site.x - SPAWN_X) * 11, y: site.y, z: site.z, dead: false };
  const puppet: { stage: Stage; body: Place } = { stage: "espera", body: { x: 0, y: 0, z: 0 } };
  const watch = new RuinWatch<Place & { alive: boolean }>();
  const seen: string[] = [];
  const mob = { x: 0, y: 0, z: 0, alive: false };
  const step = (time: number, terrain = w) =>
    watch.step(
      time,
      terrain,
      hero,
      puppet,
      (v) => {
        seen.push(v.kind);
        assert.ok(terrain.solid(Math.floor(v.at.x), v.at.y - 1, Math.floor(v.at.z)));
        for (let i = 0; i < 3; i++)
          assert.equal(terrain.cell(Math.floor(v.at.x), v.at.y + i, Math.floor(v.at.z)), 0);
        assert.ok(Math.hypot(hero.x - v.at.x, hero.z - v.at.z) >= 7);
        return Object.assign(mob, v.at, { alive: true });
      },
      (m) => (m.alive = false),
    );
  w.chunk(site.x >> 4, site.z >> 4);
  return { step, hero, site, puppet, seen, mob };
}

test("cada ruína acorda só seu habitante, em espaço livre e sem duplicação", () => {
  const expected = {
    sino: "sineiroOco",
    catedral: "sineiroOco",
    aqueduto: "mariposaLuto",
    casario: "caoOssario",
    ossuario: "caoOssario",
  } as const;
  for (const k of Object.keys(expected) as (keyof typeof expected)[]) {
    const { step, seen, mob } = setup(k);
    assert.ok(step(0), k);
    assert.ok(step(1));
    mob.alive = false;
    assert.ok(step(2));
    assert.equal(step(12), false);
    assert.deepEqual(seen, [expected[k]]);
    assert.ok(step(190));
    assert.equal(seen.length, 2);
  }
});

test("a cena, a fogueira e o mundo vivo ficam livres das sentinelas", () => {
  const { step, hero, puppet, seen, mob } = setup("catedral");
  assert.equal(step(0, new World(w.seed)), false);
  for (const [i, stage] of (
    ["entrou", "espreita", "revela", "bote", "luta", "passeia"] as const
  ).entries()) {
    puppet.stage = stage;
    puppet.body = hero;
    assert.equal(step(i + 1), false);
  }
  assert.equal(seen.length, 0);
  puppet.stage = "espera";
  assert.ok(step(10));
  hero.x = SPAWN_X;
  hero.z = SPAWN_Z;
  step(11);
  assert.equal(mob.alive, false);
  assert.equal(step(200), false);
  assert.equal(seen.length, 1);
});

test("os veios queimados atravessam as terras mortas e preservam as fontes de lava", () => {
  const materials = new Set<number>();
  for (let x = 0; x < 100; x++)
    for (let z = 0; z < 100; z++) {
      materials.add(deadGround(M.GRASS, x, z, w.seed));
      assert.equal(deadGround(M.LAVA, x, z, w.seed), M.LAVA);
    }
  for (const m of [M.BLIGHT, M.RIFT, M.PODZOL, M.ASH]) assert.ok(materials.has(m));
});
