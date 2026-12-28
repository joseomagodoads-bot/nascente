import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import type { Mesh } from "./mesher.ts";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { World, MIN_Y } = await import("./world.ts");
const { M, TEX } = await import("./blocks.ts");
const { caveBand, meshChunk } = await import("./mesher.ts");

function basin(y: number) {
  const w = new World(42, true);
  for (const cx of [0, 1]) {
    const c = w.chunk(cx, 0);
    c.vox.fill(0);
    c.col.fill(0);
    c.lights = [];
    c.low = 70;
    c.high = 75;
    if (y < 0) c.deep = new Uint8Array(-MIN_Y * 256);
  }
  return {
    put(x: number, m: number, dy = 0) {
      const c = w.chunk(x >> 4, 0);
      const layer = y < 0 ? c.deep! : c.vox;
      layer[(x & 15) + 8 * 16 + (y + dy - (y < 0 ? MIN_Y : 0)) * 256] = m;
    },
    draw(cx = 0, lush = 1) {
      const m = meshChunk(w, w.chunk(cx, 0), y < 0, lush, caveBand(y)).solid;
      assert.ok(m);
      return m;
    },
  };
}

function faces(m: Mesh, layer: number) {
  const faces = [];
  for (let i = 0; i < m.pos.length / 3; i += 4) {
    if (m.ext[i * 4 + 3] !== layer) continue;
    const n = Array.from(m.nrm.slice(i * 4, i * 4 + 3));
    const y = Array.from({ length: 4 }, (_, j) => m.pos[(i + j) * 3 + 1]);
    faces.push({ n, y });
  }
  return faces;
}

test("lava livre fecha os lados no nível da superfície e mantém a parede vizinha", () => {
  const { draw, put } = basin(72);
  put(8, M.LAVA);
  put(9, M.BASALT);
  const mesh = draw();
  assert.deepEqual(mesh, draw(0, 0.22));
  const pool = faces(mesh, TEX.lava);
  assert.equal(pool.length, 5);
  assert.equal(pool.filter(f => f.n[0] > 0).length, 0);
  assert.equal(faces(mesh, TEX.basalt).filter(f => f.n[0] < 0).length, 1);
  const top = Math.fround(72.86);
  for (const f of pool) {
    const bottom = f.n[1] < 0;
    assert.equal(Math.max(...f.y), bottom ? 72 : top);
    assert.equal(Math.min(...f.y), f.n[1] > 0 ? top : 72);
  }
});

test("poça subterrânea atravessa a divisa e encontra a coluna sem face interna ou fresta", () => {
  const { draw, put } = basin(-67);
  put(15, M.LAVA);
  put(16, M.LAVA);
  put(16, M.LAVA, 1);
  const left = faces(draw(), TEX.lava);
  const right = faces(draw(1), TEX.lava);
  assert.equal(left.length + right.length, 14);
  assert.equal(left.filter(f => f.n[0] > 0).length, 0);
  assert.deepEqual(left.find(f => f.n[1] > 0)?.y, [Math.fround(-66.14), Math.fround(-66.14), -66, -66]);
  assert.deepEqual(right.filter(f => f.n[0] < 0).map(f => Math.min(...f.y)), [-66]);
  assert.deepEqual(right.filter(f => f.n[1] > 0).map(f => Math.max(...f.y)), [Math.fround(-65.14)]);
});
