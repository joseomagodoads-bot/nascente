import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import type { RuinSpot } from "./under-ruins.ts";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { World, cellKey, SPAWN_X, SPAWN_Z, SPAWN_Y } = await import("./world.ts");
const { M, DEFS, PLACED } = await import("./blocks.ts");
const { CARVE, SITES } = await import("./structures.ts");
const { work } = await import("./forge.ts");
const kinds = new Set(["catedral", "sino", "ossuario", "aqueduto", "casario"]);
const seed = 860304646;
const footprint = ({ x, z, kind }: RuinSpot) => [x, z, kind];

test("as ruínas cercam a aldeia sem ocupar as casas, a fogueira, os covis ou as bocas de caverna", () => {
  assert.deepEqual(new World(seed, true, true).ruinsNear(SPAWN_X, SPAWN_Z, 200), []);
  for (const s of [1, 42, 77, 1234, seed]) {
    const w = new World(s, true, true, false, true);
    const near = w.ruinsNear(SPAWN_X, SPAWN_Z, 100);
    assert.equal(w.activeChunks, 0);
    assert.deepEqual(new Set(near.map(m => m.kind)), kinds);
    const cathedral = near.find(m => m.kind === "catedral")!;
    assert.ok(Math.hypot(cathedral.x - SPAWN_X, cathedral.z - SPAWN_Z) < 40);
    let last = 0;
    for (const a of near) {
      const d = Math.hypot(a.x - SPAWN_X, a.z - SPAWN_Z);
      assert.ok(d >= last && d <= 100);
      last = d;
      assert.ok(Math.max(Math.abs(a.x - SPAWN_X), Math.abs(a.z - SPAWN_Z)) > 14 + a.r);
      assert.equal(w.mouths(a.x, a.z, a.r + 11).length, 0);
      for (const b of [...near, ...w.hamlet, ...w.lairs, ...w.secretLairs, ...SITES]) {
        if (a === b) continue;
        assert.ok(Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z)) > a.r + b.r);
      }
    }
    assert.equal(w.standY(SPAWN_X, SPAWN_Z), SPAWN_Y);
  }
});

test("cinco plantas com centro seco, colisão real, silhueta intacta e materiais sem luz dinâmica", () => {
  const w = new World(seed, true, true, false, true);
  const used = new Set<number>();
  const seen = new Set<string>();
  for (const m of w.ruinsNear(SPAWN_X, SPAWN_Z, 90)) {
    if (seen.has(m.kind)) continue;
    seen.add(m.kind);
    const { x, y, z } = m, p = m.plan();
    assert.equal(w.standY(x + 0.5, z + 0.5), y);
    assert.equal(w.isWater(x, y, z), false);
    for (let i = 0; i < 4; i++) assert.equal(w.solid(x, y + i, z), false);
    assert.equal(w.breakCell(x, y - 1, z), null);
    let height = 0;
    for (let a = -p.r; a <= p.r; a++) for (let b = -p.r; b <= p.r; b++) {
      for (let h = p.low; h < p.high; h++) {
        const id = p.at(a, h, b);
        if (!id) continue;
        assert.equal(w.cell(x + a, y + h - 1, z + b), id === CARVE ? M.AIR : id, m.name);
        if (id === CARVE) continue;
        assert.ok(!DEFS[id].light);
        used.add(id);
        height = Math.max(height, h);
      }
    }
    assert.ok(height >= (m.kind === "catedral" ? 22 : 7));
  }
  assert.deepEqual(seen, kinds);
  for (const id of [M.BONESTONE, M.CHARBRICK, M.CINDERLOG, M.BLIGHT, M.RIFT]) assert.ok(used.has(id));
});

test("uma obra na fachada desloca a ruína inteira ao carregar, sem sobrescrever a obra", () => {
  const w = new World(seed, true, true, false, true);
  const first = w.ruinsNear(SPAWN_X, SPAWN_Z, 100).find(m => m.kind === "catedral")!;
  const { x, y, z } = first;
  w.chunk(x >> 4, z >> 4);
  const edit = { k: cellKey(x, y, z), t: PLACED.indexOf(M.PLANK) };
  w.loadEdits([edit], []);
  const after = w.ruinsNear(SPAWN_X, SPAWN_Z, 100);
  assert.ok(after.some(m => m.kind === "catedral"));
  assert.ok(after.every(m => Math.max(Math.abs(m.x - x), Math.abs(m.z - z)) > m.r));
  assert.deepEqual(w.exportEdits().placed, [edit]);
  assert.ok([M.PLANK, M.DARKPLANK].includes(w.cell(x, y, z) as typeof M.PLANK));
});

test("mesma planta longe da aldeia, no horizonte, entre pedaços e após descarte", () => {
  const a = new World(seed, true, true, false, true), b = new World(seed, true, true, false, true);
  const there = a.ruinsNear(-3060, 1280, 180);
  assert.ok(there.length > 4);
  assert.notDeepEqual(there.map(footprint), new World(seed + 1, true, true, false, true).ruinsNear(-3060, 1280, 180).map(footprint));
  b.ruinsNear(1400, 1890, 550);
  assert.deepEqual(there.map(footprint), b.ruinsNear(-3060, 1280, 180).map(footprint));
  const m = there[0];
  const far = { t: "far", x: m.x >> 6, z: m.z >> 6 } as const;
  const horizon = work(a, far).mesh;
  assert.ok(horizon);
  assert.deepEqual(work(b, far).mesh, horizon);
  const vox = a.chunk(m.x >> 4, m.z >> 4).vox;
  a.forget(0, 0, 3);
  assert.deepEqual(a.chunk(m.x >> 4, m.z >> 4).vox, vox);
  assert.deepEqual(b.chunk(m.x >> 4, m.z >> 4).vox, vox);
});

test("a cópia em ruínas de um mapa com fronteiras mantém as sete regiões e as obras protegidas", () => {
  const live = new World(seed, true, true, true);
  const dead = new World(seed, true, true, true, true);
  assert.equal(live.ruined, false);
  assert.equal(dead.frontierStops().length, 7);
  assert.deepEqual(dead.frontierStops(), live.frontierStops());
  for (const { x, z, id } of live.frontierStops()) {
    assert.equal(dead.biomeId(x, z), id);
    assert.equal(dead.heightAt(x, z), live.heightAt(x, z));
    assert.equal(dead.guard(x, z), "Mundo Invertido");
  }
  assert.deepEqual(live.ruinsNear(SPAWN_X, SPAWN_Z, 100), []);
  assert.deepEqual(new Set(dead.ruinsNear(SPAWN_X, SPAWN_Z, 100).map(m => m.kind)), kinds);
});
