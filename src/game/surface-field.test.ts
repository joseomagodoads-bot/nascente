import assert from "node:assert/strict";
import { test } from "node:test";
import { FIELD, FIELD_COUNT, makeSurfaceField } from "./surface-field.ts";

test("o relevo é reproduzível e rejeita tamanhos incompatíveis com a repetição", () => {
  assert.deepEqual(makeSurfaceField(128), makeSurfaceField(128));
  for (const side of [0, 129, 384, 4096]) assert.throws(() => makeSurfaceField(side), RangeError);
});

test("cada material tem altura, contraste e normais de ambos os lados inclusive nas emendas", () => {
  const n = 256, stride = n * n * 4;
  const all = makeSurfaceField(n);
  assert.equal(all.byteLength, FIELD_COUNT * stride);
  for (const [name, index] of Object.entries(FIELD)) {
    const layer = all.subarray(index * stride, (index + 1) * stride);
    const min = [255, 255, 255, 255], max = [0, 0, 0, 0];
    const z = (x: number, y: number) => layer[4 * (((y + n) % n) * n + (x + n) % n) + 3];
    let edges = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      for (let k = 0; k < 4; k++) {
        min[k] = Math.min(layer[i + k], min[k]);
        max[k] = Math.max(layer[i + k], max[k]);
      }
      if (x && y) continue;
      const slope = x === 0 ? z(-1, y) - z(1, y) : z(x, -1) - z(x, 1);
      if (Math.abs(slope) < 4) continue;
      assert.ok((layer[i + (x === 0 ? 0 : 1)] - 127.5) * slope > 0, name);
      edges++;
    }
    assert.ok(edges > 5, name);
    for (const k of [0, 1]) assert.ok(min[k] < 120 && max[k] > 136, name);
    for (const k of [2, 3]) assert.ok(max[k] - min[k] > 30, name);
  }
});
