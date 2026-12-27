import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import type { Mesh } from "./mesher.ts";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { World } = await import("./world.ts");
const { M, TEX } = await import("./blocks.ts");
const { meshChunk, meshFar, TILE } = await import("./mesher.ts");

function meadow() {
  const world = new World(42, true);
  world.heightAt = () => 72;
  world.farTop = () => ({ h: 72, top: M.GRASS, sub: M.DIRT });
  world.treeAt = () => null;
  world.minisIn = () => [];
  return world;
}

test("o horizonte plano conserva a cobertura e une as paredes sem atravessar pedaços", () => {
  const mesh = meshFar(meadow(), -1, 0);
  assert.ok(mesh);
  assert.deepEqual(mesh.box, [0, 67, 0, TILE, 72, TILE]);
  // Para cada um dos 16 pedaços, 16 tampos e só quatro paredes.
  assert.equal(mesh.idx.length / 6, 16 * (16 + 4));
  for (let i = 0; i < mesh.pos.length; i += 3) {
    const a = (i / 3) * 4;
    const x = mesh.pos[i] - ((mesh.ext[a] - 60) * 16);
    const z = mesh.pos[i + 2] - mesh.ext[a + 1] * 16;
    assert.ok(x >= 0 && x <= 16 && z >= 0 && z <= 16);
  }
});

test("pinheiro na divisa escurece os dois lados, mas só nasce no pedaço da raiz", () => {
  const w = meadow();
  w.treeAt = (x, z) => x === -1 && z === 8
    ? { x, z, y: 72, h: 12, kind: 2, r: 3, leaf: M.NEEDLE, log: M.LOG, roll: 0.25 }
    : null;
  const left = meshFar(w, -1, 0);
  const right = meshFar(w, 0, 0);
  assert.ok(left && right);
  const shade = (m: Mesh) => {
    for (let i = 0; i < m.pos.length / 3; i++) {
      if (m.ext[i * 4 + 3] === TEX.grass && m.at[0] + m.pos[i * 3] === 0 && m.pos[i * 3 + 2] === 8) return m.col[i * 4 + 3];
    }
    assert.fail("quina sem cobertura");
  };
  assert.equal(shade(left), shade(right));
  assert.ok(shade(left) < 140);
  assert.equal(left.box[4], 86);
  assert.equal(right.box[4], 72);
  assert.ok(left.idx.every((i) => i < left.pos.length / 3));
  assert.ok(left.pos.every(Number.isFinite));
  assert.deepEqual(meshFar(w, -1, 0), left);
});

test("qualidade leve reduz a franja de folhas e preserva os blocos interativos", () => {
  const world = new World(42, true);
  const chunk = world.chunk(42, 70);
  assert.ok(chunk);
  const full = meshChunk(world, chunk, false, 1);
  const light = meshChunk(world, chunk, false, 0.22);
  assert.ok(full.leaves && light.leaves);
  assert.ok(light.leaves.idx.length < full.leaves.idx.length);
  assert.deepEqual(light.tree, full.tree);
  assert.deepEqual(light.solid, full.solid);
});

const { HorizonIndex } = await import("./horizon.ts");

test("o horizonte devolve os mesmos triângulos após carregar e descarregar pedaços", () => {
  const w = new World(42, true);
  for (const [tx, tz] of [[-1, 0], [10, 17], [11, 1], [8, 9]]) {
    const mesh = meshFar(w, tx, tz);
    assert.ok(mesh?.skyline);
    assert.equal(mesh.skyline.length, 16 * 16);
    assert.ok(mesh.skyline.some((h) => h >= 60));
    const owner = (v: number) => mesh.ext[v * 4] + mesh.ext[v * 4 + 1] * 64;
    const original = mesh.idx.slice();
    const loaded = new Uint8Array(64 * 64);
    const cover = new HorizonIndex(mesh.idx, mesh.ext, 64);
    assert.equal(cover.sync(loaded), null);
    for (let i = 0; i < original.length; i += 3) {
      assert.equal(owner(original[i]), owner(original[i + 1]));
      assert.equal(owner(original[i]), owner(original[i + 2]));
    }
    let size = original.length;
    for (const mask of [1, 2, 3, 0]) {
      for (let i = 0; i < loaded.length; i++) loaded[i] = mask & (1 << (i % 2)) ? 255 : 0;
      size = cover.sync(loaded) ?? size;
      assert.deepEqual(mesh.idx.slice(0, size), original.filter((v) => !loaded[owner(v)]));
      assert.equal(cover.sync(loaded), null);
    }
    assert.deepEqual(mesh.idx, original);
  }
});
