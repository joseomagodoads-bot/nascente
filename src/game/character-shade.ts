import type { BufferGeometry } from "three";

/**
 * Oclusão de contato no corpo em repouso. Seis mapas ortográficos pequenos
 * bastam para as dobras sob o cinto, o cabelo e as placas sobrepostas.
 * As cores ficam na própria malha, sem texturas ou trabalho adicional por quadro.
 */
export function shadeCharacter(geo: BufferGeometry) {
  geo.computeBoundingBox();
  const box = geo.boundingBox!;
  const pos = geo.getAttribute("position").array;
  const norm = geo.getAttribute("normal").array;
  const col = geo.getAttribute("color").array;
  const tri = geo.index!.array;
  const count = pos.length / 3;
  const step = 132;
  const axis = new Int32Array(pos.length);
  const width = [0, 1, 2].map(i => Math.ceil((box.max.getComponent(i) - box.min.getComponent(i)) * step) + 4);
  const start = box.min.toArray();
  for (let i = 0; i < pos.length; i++) axis[i] = Math.round((pos[i] - start[i % 3]) * step) + 1;
  const occ = new Float32Array(count);

  for (let z = 0; z < 3; z++) {
    const x = (z + 1) % 3, y = (z + 2) % 3, stride = width[x];
    const near = new Float32Array(stride * width[y]).fill(Infinity);
    const far = new Float32Array(near.length).fill(-Infinity);
    for (let i = 0; i < pos.length; i += 3) {
      const at = axis[i + x] + axis[i + y] * stride;
      const depth = pos[i + z];
      near[at] = Math.min(near[at], depth);
      far[at] = Math.max(far[at], depth);
    }
    // Amostrar o centro também evita falhas nos painéis de tecido com poucos vértices.
    for (let j = 0; j < tri.length; j += 3) {
      const a = tri[j] * 3, b = tri[j + 1] * 3, c = tri[j + 2] * 3;
      const u = Math.round((axis[a + x] + axis[b + x] + axis[c + x]) / 3);
      const v = Math.round((axis[a + y] + axis[b + y] + axis[c + y]) / 3);
      const depth = (pos[a + z] + pos[b + z] + pos[c + z]) / 3;
      const at = u + v * stride;
      near[at] = Math.min(near[at], depth);
      far[at] = Math.max(far[at], depth);
    }
    for (let i = 0; i < pos.length; i += 3) {
      const n = norm[i + z];
      if (Math.abs(n) < 0.32) continue;
      const at = axis[i + x] + axis[i + y] * stride, depth = pos[i + z];
      const map = n > 0 ? far : near;
      let covered = 0;
      for (let row = at - stride; row <= at + stride; row += stride) {
        for (let j = row - 1; j <= row + 1; j++) {
          const gap = (map[j] - depth) * n;
          if (gap > 0.007) covered += 1 - Math.min(0.83, gap * 3.5);
        }
      }
      occ[i / 3] += n * n * covered / 9;
    }
  }
  // Misturar com os vizinhos imediatos reduz ruído em malhas finas, como as tranças.
  const sum = new Float32Array(count), hits = new Uint16Array(count);
  for (let i = 0; i < tri.length; i += 3) {
    const a = tri[i], b = tri[i + 1], c = tri[i + 2];
    sum[a] += occ[b] + occ[c];
    sum[b] += occ[a] + occ[c];
    sum[c] += occ[a] + occ[b];
    hits[a] += 2; hits[b] += 2; hits[c] += 2;
  }
  for (let i = 0; i < count; i++) {
    const shade = 1 - Math.min(0.55, 0.26 * occ[i] + 0.38 * sum[i] / Math.max(1, hits[i]));
    col[3 * i] *= shade;
    col[3 * i + 1] *= shade;
    col[3 * i + 2] *= shade;
  }
  return geo;
}
