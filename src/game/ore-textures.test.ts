import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(spec, context, next) {
    return next(spec.startsWith("@/") ? new URL(`../${spec.slice(2)}.ts`, import.meta.url).href : spec, context);
  },
});
const { M, DEFS, ORE_BLOCK, ORE_LAYERS, PLACED, TEX } = await import("./blocks.ts");
const { ORES, ORE_IDS } = await import("./ores.ts");
const { blockIndex } = await import("./content.ts");
const { meshChunk } = await import("./mesher.ts");
const { World } = await import("./world.ts");

test("cada minério usa a cor do veio 3D e uma máscara de rocha nas seis faces", () => {
  const used = new Set<number>();
  for (const id of ORE_IDS) {
    const def = DEFS[ORE_BLOCK[id]];
    assert.ok(ORE_LAYERS.some(layer => layer === def.side), id);
    assert.equal(def.side, def.top, id);
    assert.equal(def.side, def.bottom, id);
    assert.notEqual(def.tint, "biome");
    const rgb = Array.from(def.tint as number[], channel => Math.round(255 * Math.sqrt(channel)));
    assert.equal(rgb[0] * 65536 + rgb[1] * 256 + rgb[2], ORES[id].color, id);
    used.add(def.side);
  }
  assert.deepEqual(used, new Set(ORE_LAYERS));
  assert.equal(DEFS[M.COKEBLOCK].side, TEX.coke);
  assert.equal(DEFS[M.COAL].side, TEX.oreCoal);
  assert.notEqual(DEFS[M.SILVER].side, DEFS[M.PLATINUM].side);
});

test("a malha conserva a cor dos blocos brutos e refinados vistos por baixo", () => {
  const world = new World(44, true);
  const c = world.chunk(2, 2)!;
  c.vox.fill(0);
  c.col.fill(0);
  c.lights.length = 0;
  c.low = 68;
  c.high = 70;
  const samples = ORE_IDS.flatMap(id => [
    ORE_BLOCK[id], PLACED[blockIndex(id === "carvao" ? "bloco_coque" : `bloco_${id}`)],
  ]);
  for (const [i, m] of samples.entries()) {
    assert.ok(m);
    c.vox[69 * 256 + 17 + (i % 7) * 2 + Math.floor(i / 7) * 32] = m;
  }
  const mesh = meshChunk(world, c).solid!;
  // Cada cubo isolado tem 6 faces de 4 vértices. A ordem é X, Y, Z.
  assert.equal(mesh.col.length, samples.length * 6 * 4 * 4);
  for (const [i, m] of samples.entries()) {
    const tint = DEFS[m].tint;
    assert.ok(tint !== "biome");
    const rgb = tint.map(channel => Math.floor(Math.sqrt(channel) * 255));
    for (let j = i * 96; j < (i + 1) * 96; j += 4) {
      assert.equal(mesh.ext[j + 3], DEFS[m].side);
      assert.deepEqual(Array.from(mesh.col.subarray(j, j + 3)), rgb);
    }
  }
});
