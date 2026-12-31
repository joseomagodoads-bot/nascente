import type { Mesh } from "./mesher";
import { h32, hash01 } from "./noise.ts";

/**
 * Um par de células separadas por quatro blocos tem exatamente uma falha.
 * O eixo muda de região em região. As inversões nas bordas também vêm em pares.
 * Assim cada volume 8 × 4 × 8 contém 128 blocos íntegros e 128 inacabados,
 * inclusive em coordenadas negativas, sem alternar em tabuleiro.
 */
export function brokenCell(x: number, y: number, z: number, seed: number) {
  const acrossX = h32(x >> 3, z >> 3, seed + (y >> 2)) & 1;
  const a = acrossX ? x : z,
    b = acrossX ? z : x;
  const group = h32(a >> 3, b >> 2, (y >> 2) - seed + 1337);
  const rim = (a & 3) === 0 || (a & 3) === 3 || (b & 3) === 0 || (y & 3) === 0;
  const flip = rim && (h32(a & ~4, b, y + seed) & 7) === 0 ? 1 : 0;
  return ((group ^ (a >> 2) ^ flip) & 1) !== 0;
}

/** r = acabamento, g = fase individual, b = falha compartilhada, a = diagonal.
 * O centro da face recuado meia unidade dá o mesmo bloco nas seis direções.
 * Usa o índice real da malha, que escolhe a diagonal conforme a oclusão. */
export function fractureData(m: Mesh, seed: number) {
  const data = new Uint8Array((m.pos.length / 3) * 4);
  const { pos, nrm, at, idx } = m;
  for (let p = 0, v = 0, i = 0; p + 11 < pos.length; p += 12, v += 16, i += 6) {
    const x = Math.floor((pos[p] + pos[p + 6] - nrm[v] / 127) * 0.5) + at[0];
    const y = Math.floor((pos[p + 1] + pos[p + 7] - nrm[v + 1] / 127) * 0.5);
    const z = Math.floor((pos[p + 2] + pos[p + 8] - nrm[v + 2] / 127) * 0.5) + at[1];
    if (!brokenCell(x, y, z, seed)) continue;
    const unit = h32(x, z, y + seed * 3 + 741);
    const group = h32(x >> 2, z >> 2, (y >> 2) + seed + 611);
    const finish = 1 + Math.floor((unit & 255) * 0.38 + (group & 255) * 0.615);
    const diagonal = idx[i] === v / 4 ? 0 : 255;
    for (let j = v; j < v + 16; j += 4) {
      data[j] = finish;
      data[j + 1] = (unit >>> 8) & 255;
      data[j + 2] = (group >>> 8) & 255;
      data[j + 3] = diagonal;
    }
  }
  return data;
}

/** Um único relógio para o terreno, o céu e os estalos do áudio. A pausa
 * congela o tempo de jogo. Com movimento reduzido ficam só as faces estáticas. */
export function eventTime(i: number, seed: number) {
  return 1.7 + i * 4.7 + hash01(i, seed, 143) * 1.6;
}

export class FractureClock {
  private previous = -1;
  sample(
    t: number,
    seed: number,
    steady: boolean,
    out: { set(x: number, y: number, z: number, w: number): unknown },
  ) {
    const i = Math.floor(t / 4.7);
    const age = t - eventTime(i, seed);
    const key = hash01(i, seed, 621);
    const burst = age >= 0 && age < 0.46 ? Math.max(0, 1 - age / 0.46) : 0;
    out.set(steady ? 0 : t, steady ? 0 : burst, key, steady ? 0 : 1);
    if (age < 0 || this.previous === i) return;
    this.previous = i;
    if (steady || age >= 0.18) return;
    return (key - 0.5) * 0.84;
  }
}
