import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { World, WORLD_VERSION, SPAWN_X, SPAWN_Z } = await import("./world.ts");
const { LANDMARKS, SITES, CARVE } = await import("./structures.ts");
const { isFrontier } = await import("./content.ts");
const { work } = await import("./forge.ts");
const names = new Set(Object.values(LANDMARKS).map((m) => m.name));

test("marcos novos complementam as construções originais sem tocar a fogueira e as arenas", () => {
  assert.equal(WORLD_VERSION, 4);
  const old = new World(42);
  const world = new World(42, true);
  const previous = old.minisIn(0, 0, 1023, 1023);
  const all = world.minisIn(0, 0, 1023, 1023);
  const added = all.filter((m) => names.has(m.name));
  assert.equal(previous.length, 45);
  assert.equal(all.length, previous.length + added.length);
  assert.deepEqual(new Set(added.map((m) => m.name)), names);
  for (const m of previous) {
    const copy = all.find((p) => p.x === m.x && p.z === m.z);
    assert.equal(copy?.name, m.name);
    assert.deepEqual(copy?.plan().v, m.plan().v);
  }
  for (const m of added) {
    const id = world.biomeId(m.x, m.z);
    assert.ok(!isFrontier(id));
    assert.equal(world.guard(m.x, m.z), LANDMARKS[id].name);
    assert.equal(world.mouths(m.x, m.z, m.r + 24).length, 0);
    const p = m.plan();
    assert.ok(p.v.some((n) => n > 0 && n !== CARVE));
    assert.ok(p.high + m.y < 144);
  }
  for (const p of [ ...SITES, ...world.lairs, ...world.secretLairs, { x: SPAWN_X, z: SPAWN_Z } ]) {
    assert.deepEqual(world.chunk(p.x >> 4, p.z >> 4).vox, old.chunk(p.x >> 4, p.z >> 4).vox);
  }
});

test("obra de mapa anterior no local do forte continua livre e editável", () => {
  const m = new World(42, true).minisIn(0, 0, 1023, 1023).find((p) => p.name === LANDMARKS.floresta.name)!;
  const old = new World(42);
  const y = old.standY(m.x, m.z)!;
  assert.ok(old.placeCell(m.x, y, m.z, 1));
  const saved = old.exportEdits();
  const loaded = new World(42);
  loaded.loadEdits(saved.placed, saved.carved, saved.flooded);
  assert.equal(loaded.guard(m.x, m.z), null);
  assert.equal(loaded.breakCell(m.x, y, m.z), 1);
});

test("mesma construção em terreno, horizonte e cópia da oficina após descarte", () => {
  const main = new World(42, true);
  const copy = new World(42, true);
  const chosen = new Set<string>();
  for (const m of main.minisIn(-800, -800, 1023, 1023)) {
    if (!names.has(m.name) || chosen.has(m.name)) continue;
    chosen.add(m.name);
    const x = m.x >> 4, z = m.z >> 4;
    const near = { t: "near", x, z, lush: 0.5 } as const;
    const far = { t: "far", x: m.x >> 6, z: m.z >> 6 } as const;
    const vox = main.chunk(x, z).vox;
    const plan = m.plan();
    main.forget(8000, 8000, 3);
    assert.equal(main.has(m.x, m.z), false);
    assert.notEqual(m.plan(), plan);
    assert.deepEqual(main.chunk(x, z).vox, vox);
    const horizon = work(copy, far);
    assert.deepEqual(work(main, near).meshes, work(copy, near).meshes);
    assert.deepEqual(work(main, far).mesh, horizon.mesh);
  }
  assert.deepEqual(chosen, names);
});

test("o guia ordena por distância, sem gerar pedaços de terreno", () => {
  const world = new World(42, true);
  const around = world.landmarksNear(SPAWN_X, SPAWN_Z);
  assert.ok(around.length > 0);
  assert.deepEqual(new World(42).landmarksNear(SPAWN_X, SPAWN_Z), []);
  let last = 0;
  for (const m of around) {
    const d = Math.hypot(m.x - SPAWN_X, m.z - SPAWN_Z);
    assert.ok(d >= last && d <= 550);
    assert.ok(names.has(m.name));
    assert.equal(world.has(m.x, m.z), false);
    assert.equal(world.guard(m.x, m.z), m.name);
    last = d;
  }
});
