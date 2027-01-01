import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { BufferAttribute, BufferGeometry, Mesh, MeshLambertMaterial, Scene } from "three";
import type { Mob } from "./horde.ts";
import type { BiomeId } from "./content.ts";
import type { Place } from "./puppets.ts";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { CorruptionWatch, reaches, shellFor, HIT_AT } = await import("./corruption.ts");
const { World, SPAWN_X, SPAWN_Z } = await import("./world.ts");
const { FalseRuin } = await import("./false-ruin.ts");
const { BIOMES } = await import("./content.ts");
const { SHELLS, defOf, mobDmg } = await import("./bestiary.ts");
const { rng } = await import("./noise.ts");
type Arena = ConstructorParameters<typeof CorruptionWatch>[0];

function plain(biome: BiomeId = "floresta"): Arena {
  return {
    ruined: true, biomeId: () => biome, has: () => true, standY: () => 64, floorY: () => 64,
    solid: (_x, y) => y < 64,
  };
}

function simulation(fps: number, drill = true, world: Arena = plain(), view?: InstanceType<typeof FalseRuin>) {
  const hero = { x: 626.5, y: 64, z: 436.5, yaw: 0, dead: false };
  const forms: (Place & { form: number })[] = [];
  const mobs: Mob[] = [];
  const events: { action: string; id: number; time: number }[] = [];
  const hits: { id: number; amount: number }[] = [];
  const peaks = new Map<number, number>();
  const heights = new Map<number, number>();
  const dt = 1 / fps;
  let time = 0;
  const watch = new CorruptionWatch(world, {
    canPlace: (x, y, z) => view?.canPlace(x, y, z) ?? true,
    show(x, y, z, form) {
      if (view && !view.show(x, y, z, form)) return false;
      forms.push({ x, y, z, form });
      return true;
    },
    hide: () => view?.hide(),
    unfold: u => view?.unfold(u),
    dispose: () => view?.dispose(),
  }, {
    random: rng(782), seen: () => false, lava: () => false, hint() {},
    spawn(kind, at, rank = "B", level = 6) {
      const m = {
        ...at, kind, rank, level, id: mobs.length + 1, def: defOf(kind), alive: true, hp: 100, max: 100,
        alt: 0, crown: kind === "mimico" ? 6.3 : 1.08, scale: 1, stun: 0, daze: 0, slow: 0,
      } as Mob;
      mobs.push(m);
      return m;
    },
    retire(m) { m.alive = false; },
    damage(m, amount) {
      assert.ok(m.alive);
      assert.equal(amount, mobDmg(m.def, m.rank, m.level));
      hits.push({ id: m.id, amount });
    },
    effect(action, m) { events.push({ action, id: m.id, time }); },
  }, drill);
  function step(busy = false) {
    time += dt;
    // A horda salva a posição anterior antes de processar o controlador.
    for (const m of mobs) { m.ox = m.x; m.oz = m.z; }
    const occupied = watch.step(dt, hero, busy);
    for (const m of mobs) if (m.alive) {
      if (m.corruption?.phase === "sprint") {
        const speed = Math.hypot(m.x - m.ox, m.z - m.oz) / dt;
        peaks.set(m.id, Math.max(peaks.get(m.id) ?? 0, speed));
      }
      heights.set(m.id, Math.max(heights.get(m.id) ?? 0, m.alt));
    }
    return occupied;
  }
  function until(done: () => boolean, seconds = 6) {
    for (let i = 0; i < seconds * fps && !done(); i++) step();
    assert.ok(done(), `tempo esgotado em ${time.toFixed(2)}s, último evento ${events.at(-1)?.action}`);
  }
  const count = (action: string, m: Mob) => events.filter(e => e.action === action && e.id === m.id).length;
  function reveal(index: number) {
    const at = forms[index];
    hero.x = at.x;
    hero.z = at.z + 6;
    assert.ok(step());
    const m = mobs.at(-1)!;
    assert.equal(m.kind, "mimico");
    assert.equal(m.corruption?.phase, "reveal");
    return m;
  }
  return { step, until, reveal, watch, hero, mobs, events, count, forms, peaks, heights, hits };
}

for (const fps of [15, 60]) {
  test(`treino a ${fps} FPS na estrada real: foge, mantém a vida e golpeia só no reencontro`, t => {
    const world = new World(860304646, true, true, true, true);
    for (let x = 38; x <= 40; x++) for (let z = 23; z <= 28; z++) world.chunk(x, z);
    const scene = new Scene(), material = new MeshLambertMaterial();
    t.after(() => material.dispose());
    const view = new FalseRuin(scene, world, {
      temporaryMasonry(data) {
        const g = new BufferGeometry();
        g.setAttribute("position", new BufferAttribute(data.pos, 3));
        return new Mesh(g, material);
      },
    });
    const s = simulation(fps, true, world, view);
    s.step();
    assert.equal(s.mobs.length, 0);
    assert.ok(world.blockers.size > 0);
    const first = s.reveal(0);
    first.hp = 37;
    first.rank = "A";
    first.level = 8;
    assert.equal(world.blockers.size, 0);
    s.until(() => !first.alive);
    assert.equal(s.hits.length, 0);
    assert.equal(s.count("arm", first) + s.count("strike", first), 0);
    assert.ok(Math.abs(s.peaks.get(first.id)! - 14) < 0.001);
    assert.ok(world.blockers.size > 0);
    const second = s.reveal(1);
    assert.deepEqual([second.hp, second.rank, second.level], [37, "A", 8]);
    s.until(() => second.corruption?.phase === "strike");
    assert.ok(Math.cos(second.face) < -0.99);
    s.until(() => second.corruption?.phase === "sprint");
    assert.ok(Math.cos(second.face) > 0.99, "vira de costas para fugir após o único golpe");
    s.until(() => !second.alive);
    assert.equal(s.count("strike", second), 1);
    assert.deepEqual(s.hits.map(h => h.id), [second.id]);
    const at = (key: string) => s.events.find(e => e.action === key)!.time;
    assert.ok(Math.abs(at("strike") - at("arm") - 1.2 * HIT_AT) <= 1 / fps);
    assert.ok(Math.abs(s.peaks.get(second.id)! - 23) < 0.001);
    assert.deepEqual(s.forms.map(q => [q.form, q.z]), [[0, 424.5], [1, 406.5], [2, 388.5]]);
    assert.ok(world.blockers.size > 0);
    s.watch.dispose();
    assert.equal(world.blockers.size, 0);
    assert.equal(scene.children.length, 0);
  });

  test(`a ${fps} FPS as quatro cascas pulam e cada núcleo explode uma única vez`, () => {
    const s = simulation(fps);
    s.step();
    s.reveal(0).alive = false;
    s.until(() => s.mobs.length === 5 && s.mobs.every(m => !m.alive), 24);
    const pack = s.mobs.slice(1);
    assert.deepEqual(pack.map(m => m.kind), [...SHELLS]);
    for (const m of pack) {
      assert.ok(s.count("bounce", m) >= 2);
      assert.ok(s.heights.get(m.id)! > 1);
      assert.equal(m.alt, 0);
      assert.equal(s.count("fuse", m), 1);
      assert.equal(s.count("burst", m), 1);
      assert.equal(s.hits.filter(h => h.id === m.id).length, 1);
    }
    s.watch.dispose();
  });

  test(`a ${fps} FPS matar o primeiro saltador cancela o estouro e sair da área do segundo evita o dano`, () => {
    const s = simulation(fps);
    s.step();
    s.reveal(0).alive = false;
    s.until(() => s.mobs[1]?.corruption?.phase === "fuse");
    const [, first, second] = s.mobs;
    first.alive = false;
    s.until(() => second.corruption?.phase === "fuse");
    s.hero.x += 8;
    s.until(() => !second.alive);
    assert.equal(s.count("burst", first), 0);
    assert.equal(s.count("burst", second), 1);
    assert.equal(s.hits.length, 0);
    s.watch.dispose();
  });
}

test("a parede, o desnível, a distância e a fogueira protegem contra o golpe e a explosão", () => {
  for (const phase of ["strike", "fuse"] as const) {
    const m = { x: 50.5, y: 64, z: 50.5, face: 0, alive: true, corruption: { phase, progress: 1, radius: 4 } } as Mob;
    const p = { x: 50.5, y: 64, z: 46.5 };
    const world = plain();
    assert.ok(reaches(world, m, p));
    assert.equal(reaches(world, m, { ...p, z: 46.49 }), false);
    assert.equal(reaches(world, m, { ...p, y: 67 }), false);
    assert.equal(reaches(world, m, { ...p, z: 52.5 }), phase === "fuse");
    assert.equal(reaches({ solid: (_x, _y, z) => z === 48 }, m, p), false);
    m.x = SPAWN_X;
    m.z = SPAWN_Z + 11;
    assert.equal(reaches(world, m, { x: SPAWN_X, y: 64, z: SPAWN_Z + 9 }), false);
  }
});

test("a cena interrompe o golpe armado e a fogueira cancela núcleos acesos", () => {
  const s = simulation(60);
  s.step();
  const first = s.reveal(0);
  s.until(() => !first.alive);
  const second = s.reveal(1);
  s.until(() => second.corruption?.phase === "strike");
  for (let i = 0; i < 120; i++) assert.equal(s.step(true), false);
  assert.equal(second.alive, false);
  assert.equal(s.count("strike", second), 0);
  s.step();
  s.reveal(2).alive = false;
  s.until(() => s.mobs.some(m => m.corruption?.phase === "fuse"));
  Object.assign(s.hero, { x: SPAWN_X, z: SPAWN_Z });
  for (let i = 0; i < 180; i++) assert.equal(s.step(), false);
  assert.ok(s.mobs.every(m => !m.alive));
  assert.equal(s.events.filter(e => e.action === "burst").length, 0);
  assert.equal(s.hits.length, 0);
  s.watch.dispose();
});

test("na campanha todas as regiões admitem o disfarce e as quatro cascas, somente no avesso", () => {
  const surface = simulation(15, false, { ...plain(), ruined: false });
  for (let i = 0; i < 15 * 30; i++) assert.equal(surface.step(), false);
  assert.equal(surface.forms.length + surface.mobs.length, 0);
  for (const { id } of BIOMES) {
    assert.deepEqual(new Set([0.58, 0.7, 0.82, 0.94].map(r => shellFor(id, r))), new Set(SHELLS), id);
    const s = simulation(15, false, plain(id));
    for (let i = 0; i < 15 * 15; i++) assert.equal(s.step(true), false);
    assert.equal(s.mobs.length + s.forms.length, 0);
    s.step();
    const m = s.reveal(0);
    s.until(() => !m.alive);
    assert.notEqual(s.forms[0].form, s.forms[1].form, id);
    s.until(() => s.mobs.length >= 3, 15);
    assert.ok(s.mobs.slice(1).every(j => SHELLS.some(kind => kind === j.kind)), id);
    s.watch.dispose();
    assert.ok(s.mobs.every(j => !j.alive));
  }
});
