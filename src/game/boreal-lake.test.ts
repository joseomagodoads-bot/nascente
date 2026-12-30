import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { BOREAL_LAKE, BOREAL_LANDING, inBorealLake } = await import("./boreal-lake.ts");
const { M } = await import("./blocks.ts");
const { World, WATER, chunkId } = await import("./world.ts");
const { WaterField, SURFACE } = await import("./water.ts");
const { Swimmer } = await import("./swim.ts");
const { work } = await import("./forge.ts");
const { x, z } = BOREAL_LAKE;
const lake = (seed: number) => new World(seed, true, true, true, false, true);

test("Lago do Eclipse ocupa uma bacia só, com água profunda e miolo livre para a criatura", () => {
  assert.ok(inBorealLake(x - BOREAL_LAKE.r, z));
  assert.ok(!inBorealLake(x, z + BOREAL_LAKE.r + 1));
  for (const seed of [0, 6, 42, -98, 2147483647]) {
    const w = lake(seed);
    assert.equal(w.biomeId(x, z), "gelo");
    assert.equal(w.biomeName(x, z), "Lago do Eclipse");
    assert.equal(w.activeChunks, 0);
    // Os únicos afloramentos permitidos são as ilhotas baixas ao sul.
    for (let a = -224; a <= 224; a += 8) for (let b = -224; b <= 224; b += 8) {
      if (a * a + b * b > 225 * 225) continue;
      const h = w.heightAt(x + a, z + b);
      assert.ok(h <= WATER + 1);
      if (b < 64 || Math.abs(a) > 22) assert.ok(h >= WATER - 47 && h <= WATER - 40);
    }
    assert.equal(w.minisIn(x - 225, z - 225, x + 225, z + 225).length, 0);
    assert.equal(w.mouths(x, z, 225).length, 0);
    const bed = w.groundColumn(x, z);
    assert.equal(w.farTop(x, z, 0).h, bed);
    assert.equal(w.biomeId(x, z), "gelo");
    assert.equal(w.floorY(x, z, WATER, true), bed);
    assert.equal(w.floorY(x, z, WATER), WATER - 1);
    assert.equal(w.waterSurface(x, bed, z), SURFACE);
    assert.equal(w.caveAt(x, bed + 1, z), 0);
    for (let y = bed; y < WATER; y++) assert.equal(w.isWater(x, y, z), true);
    assert.equal(w.isWater(x, bed - 1, z), false);
  }
});

test("o caminho da serra termina em onze ilhotas acessíveis a nado", () => {
  const w = lake(42);
  for (let i = 0; i <= 10; i++) {
    const px = x + Math.round(Math.sin(i * 1.7) * 7), pz = BOREAL_LANDING.z + i * 26;
    assert.equal(w.standY(px, pz), WATER + 1);
    assert.equal(w.cell(px, WATER, pz), M.ICE);
    if (i < 10) assert.ok(w.waterSurface(px, WATER - 1, pz + 13));
  }
  for (let i = 0; i <= 28; i++) {
    const px = 830 + 10 * i, pz = Math.round(-23 + (px - 830) * 0.041);
    assert.equal(w.biomeId(px, pz), "gelo");
    assert.ok(w.heightAt(px, pz) >= WATER);
  }
  const pz = BOREAL_LANDING.z;
  let px = x;
  while (w.heightAt(px, pz) >= WATER) px++;
  // Mergulha, volta até a borda da ilha e usa o comando normal de saída.
  const p = { x: px + 6.4, y: SURFACE - 1.36, z: pz + 0.5, yaw: 0, vy: 0, visual: 1.08,
    grounded: false, air: 0, dead: false, invuln: 0, stamina: 10 };
  const noop = () => {};
  const swim = new Swimmer(w, p, {
    slide: (dx) => { p.x = Math.max(px + 0.25, p.x + dx); },
    splash: noop, bubbles: noop, choke: () => assert.fail("Sem ar"),
  },
    { surfaceAt: () => null, look: () => null });
  const input = { x: -1, z: 0, push: 0, up: false, down: true, leap: false, pitch: 0, speed: 5, fast: false };
  for (let i = 0; i < 120; i++) swim.step(1 / 60, input);
  assert.ok(swim.below && p.y < WATER - 6);
  input.down = false;
  input.up = true;
  for (let i = 0; i < 150; i++) swim.step(1 / 60, input);
  assert.ok(!swim.below);
  input.push = 1;
  for (let i = 0; i < 180 && swim.mode !== "subida"; i++) swim.step(1 / 60, input);
  assert.equal(swim.mode, "subida");
  for (let i = 0; i < 34; i++) swim.step(1 / 60, input);
  assert.equal(swim.mode, "seco");
  assert.ok(p.y >= WATER && p.x < px);
});

test("mapa, malha, água e edições do leito coincidem mesmo após descarte e recarga", () => {
  const w = lake(42), copy = lake(42);
  const near = { t: "near", x: x >> 4, z: z >> 4, lush: 0.3 } as const;
  const far = { t: "far", x: x >> 6, z: z >> 6 } as const;
  const drawn = work(w, near);
  const map = work(copy, far).paint!;
  assert.ok(drawn.meshes?.solid?.pos.every(Number.isFinite));
  assert.ok(drawn.meshes!.solid!.box[1] < 20);
  assert.equal(map[3], 255);
  assert.ok(map[0] < map[1] && map[1] < map[2]);
  assert.deepEqual(work(w, far).paint, map);
  assert.deepEqual(work(copy, near).meshes, drawn.meshes);
  const field = new WaterField();
  const loaded = new Map([[chunkId(x >> 4, z >> 4), true]]);
  const index = (x & 255) + (z & 255) * 256;
  const bed = w.groundColumn(x, z);
  field.sync(w, loaded);
  assert.equal(field.cells[index], WATER - bed);
  assert.notEqual(w.breakCell(x, bed - 1, z), null);
  field.sync(w, loaded);
  assert.equal(field.cells[index], WATER - bed + 1);
  assert.equal(w.waterSurface(x, bed - 1, z), SURFACE);
  const saved = w.exportEdits();
  copy.loadEdits(saved.placed, saved.carved);
  assert.equal(copy.waterSurface(x, bed - 1, z), SURFACE);
  w.forget(10000, 10000, 3);
  assert.deepEqual(work(copy, near).meshes, work(w, near).meshes);
  field.texture.dispose();
});

test("a ativação preserva o mundo anterior, os covis, as cidades e o Mundo Invertido", () => {
  // Neste mundo o Cais das Lanternas é o marco mais próximo do lago.
  const legacy = new World(6, true, true, true), current = lake(6);
  assert.equal(legacy.useBoreal, false);
  assert.notEqual(legacy.biomeName(x, z), "Lago do Eclipse");
  assert.equal(new World(6, true, true, true, true, true).useBoreal, false);
  assert.deepEqual(current.frontierStops(), legacy.frontierStops());
  for (const site of [...legacy.lairs, ...legacy.secretLairs, ...legacy.frontierStops()]) {
    assert.equal(current.heightAt(site.x, site.z), legacy.heightAt(site.x, site.z));
    assert.equal(current.biomeId(site.x, site.z), legacy.biomeId(site.x, site.z));
    assert.equal(current.guard(site.x, site.z), legacy.guard(site.x, site.z));
  }
});

test("a leitura rápida do espelho equivale à varredura completa, inclusive sob obras", () => {
  const w = lake(6);
  const field = new WaterField();
  const chunks = [z, z + 70, z + 170, z + 279, z + 360].map(pz => w.chunk(x >> 4, pz >> 4));
  const loaded = new Map(chunks.map(c => [chunkId(c.cx, c.cz), true]));
  const check = () => {
    field.sync(w, loaded);
    for (const c of chunks) for (let i = 0; i < 256; i++) {
      const xx = c.cx * 16 + (i & 15), zz = c.cz * 16 + (i >> 4);
      let depth = 0;
      while (depth < WATER && w.isWater(xx, WATER - 1 - depth, zz)) depth++;
      assert.equal(field.cells[(xx & 255) + (zz & 255) * 256], depth);
    }
  };
  check();
  const y = w.groundColumn(x, z);
  assert.ok(w.placeCell(x, y, z, 2));
  check();
  assert.equal(w.breakCell(x, y, z), 2);
  assert.notEqual(w.breakCell(x, y - 1, z), null);
  check();
  field.texture.dispose();
});
