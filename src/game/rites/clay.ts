import * as THREE from "three";
import { Sculpt, type Surf, type Vec3 } from "@/game/sculpt";

/**
 * Argila: massas que se fundem umas nas outras (cabeça, mão, músculo, raiz) e
 * viram uma malha lisa. Serve ao que tem carne; peça dura continua no `Sculpt`.
 */
type Prim = { d: (x: number, y: number, z: number) => number; c: THREE.Color; surf: Surf; k: number; cut: boolean; at: THREE.Vector3; far: number };

const inv = new THREE.Matrix4();
const ONE = new THREE.Vector3(1, 1, 1);

export class Clay {
  private readonly prims: Prim[] = [];
  private readonly min = new THREE.Vector3(Infinity, Infinity, Infinity);
  private readonly max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  /** Quanto as massas se derretem uma na outra. */
  soft: number;

  constructor(soft = 0.12) {
    this.soft = soft;
  }
  private push(d: Prim["d"], c: number, surf: Surf, at: THREE.Vector3, far: number, cut: boolean, k?: number) {
    this.prims.push({ d, c: new THREE.Color(c), surf, k: k ?? this.soft, cut, at, far });
    if (cut) return;
    this.min.min(at.clone().subScalar(far));
    this.max.max(at.clone().addScalar(far));
  }
  /** Elipsoide, girado por `rot`. */
  ball(p: Vec3, r: Vec3 | number, c: number, surf: Surf, o: { rot?: Vec3; cut?: boolean; k?: number } = {}) {
    const [rx, ry, rz] = typeof r === "number" ? [r, r, r] : r;
    const e = inv.compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot ?? [0, 0, 0]))), ONE).invert().elements.slice();
    const small = Math.min(rx, ry, rz);
    this.push((x, y, z) => {
      const a = (e[0] * x + e[4] * y + e[8] * z + e[12]) / rx, b = (e[1] * x + e[5] * y + e[9] * z + e[13]) / ry, g = (e[2] * x + e[6] * y + e[10] * z + e[14]) / rz;
      const l = Math.hypot(a, b, g), m = Math.hypot(a / rx, b / ry, g / rz);
      return m < 1e-5 ? -small : (l * (l - 1)) / m;
    }, c, surf, new THREE.Vector3(...p), Math.max(rx, ry, rz), !!o.cut, o.k);
    return this;
  }
  /** Cápsula que afina de `ra` para `rb`. */
  limb(a: Vec3, b: Vec3, ra: number, rb: number, c: number, surf: Surf, o: { cut?: boolean; k?: number } = {}) {
    const [ax, ay, az] = a, bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az, l2 = bx * bx + by * by + bz * bz || 1e-6;
    this.push((x, y, z) => {
      const px = x - ax, py = y - ay, pz = z - az;
      const h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / l2));
      return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h);
    }, c, surf, new THREE.Vector3(ax + bx / 2, ay + by / 2, az + bz / 2), Math.sqrt(l2) / 2 + Math.max(ra, rb), !!o.cut, o.k);
    return this;
  }
  /** Fio de cápsulas por uma lista de pontos. */
  vine(pts: Vec3[], radii: number[], c: number, surf: Surf, o: { cut?: boolean; k?: number } = {}) {
    for (let i = 0; i < pts.length - 1; i++) this.limb(pts[i], pts[i + 1], radii[Math.min(i, radii.length - 1)], radii[Math.min(i + 1, radii.length - 1)], c, surf, o);
    return this;
  }
  /** Os dois lados de uma vez. */
  both(run: (s: 1 | -1) => void) {
    run(1);
    run(-1);
    return this;
  }

  private sdf(list: Prim[], x: number, y: number, z: number) {
    let d = 1e3;
    for (const p of list) {
      const q = p.d(x, y, z);
      if (p.cut) {
        const h = Math.max(p.k - Math.abs(-q - d), 0) / (p.k || 1);
        d = Math.max(d, -q) + h * h * p.k * 0.25;
      } else {
        const h = Math.max(p.k - Math.abs(d - q), 0) / (p.k || 1);
        d = Math.min(d, q) - h * h * p.k * 0.25;
      }
    }
    return d;
  }

  /** Malha com cerca de `res` células no lado maior, já dentro de um `Sculpt`. */
  into(s: Sculpt, res = 44, at: Vec3 = [0, 0, 0]) {
    const pad = 0.04 * this.max.distanceTo(this.min);
    const lo = this.min.clone().subScalar(pad), size = this.max.clone().addScalar(pad).sub(lo);
    const step = Math.max(size.x, size.y, size.z) / res, B = 4;
    const nx = Math.ceil(size.x / step / B) * B + 1, ny = Math.ceil(size.y / step / B) * B + 1, nz = Math.ceil(size.z / step / B) * B + 1;
    const f = new Float32Array(nx * ny * nz).fill(1);
    const id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
    const near = new Map<number, Prim[]>();
    const half = (B * step) / 2, diag = half * 1.7321;
    // Bloco longe de toda massa nem é calculado; nos outros só entram as massas próximas.
    for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) {
      const cx = lo.x + i * step + half, cy = lo.y + j * step + half, cz = lo.z + k * step + half;
      const list = this.prims.filter((p) => Math.hypot(p.at.x - cx, p.at.y - cy, p.at.z - cz) < p.far * 1.02 + diag + p.k + step);
      if (!list.some((p) => !p.cut)) continue;
      // Bloco inteiro fora ou inteiro dentro da massa: a superfície não passa por ele.
      const mid = this.sdf(list, cx, cy, cz);
      if (mid > diag * 1.7) continue;
      const deep = mid < -diag * 1.7;
      if (!deep) near.set(id(i, j, k), list);
      for (let c = 0; c <= B; c++) for (let b = 0; b <= B; b++) for (let a = 0; a <= B; a++) {
        const q = id(i + a, j + b, k + c), v = deep ? mid : this.sdf(list, lo.x + (i + a) * step, lo.y + (j + b) * step, lo.z + (k + c) * step);
        f[q] = f[q] === 1 ? v : Math.min(f[q], v);
      }
    }
    const pos: number[] = [], idx: number[] = [], cell = new Map<number, number>(), lists: Prim[][] = [];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const list = near.get(id(i - (i % B), j - (j % B), k - (k % B)));
      if (!list) continue;
      let x = 0, y = 0, z = 0, n = 0;
      for (let e = 0; e < 12; e++) {
        const ax = e >> 2, u = e & 1, v = (e >> 1) & 1;
        const a = ax === 0 ? [0, u, v] : ax === 1 ? [u, 0, v] : [u, v, 0], b = [a[0] + (ax === 0 ? 1 : 0), a[1] + (ax === 1 ? 1 : 0), a[2] + (ax === 2 ? 1 : 0)];
        const p = f[id(i + a[0], j + a[1], k + a[2])], q = f[id(i + b[0], j + b[1], k + b[2])];
        if (p < 0 === q < 0) continue;
        const t = p / (p - q);
        x += a[0] + (b[0] - a[0]) * t; y += a[1] + (b[1] - a[1]) * t; z += a[2] + (b[2] - a[2]) * t; n++;
      }
      if (!n) continue;
      cell.set(id(i, j, k), pos.length / 3);
      pos.push(lo.x + (i + x / n) * step, lo.y + (j + y / n) * step, lo.z + (k + z / n) * step);
      lists.push(list);
    }
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const o = f[id(i, j, k)] < 0;
      for (let ax = 0; ax < 3; ax++) {
        const p = f[ax === 0 ? id(i + 1, j, k) : ax === 1 ? id(i, j + 1, k) : id(i, j, k + 1)] < 0;
        if (o === p) continue;
        const g = ax === 0 ? [id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j, k), id(i, j - 1, k)] : ax === 1 ? [id(i - 1, j, k - 1), id(i - 1, j, k), id(i, j, k), id(i, j, k - 1)] : [id(i - 1, j - 1, k), id(i, j - 1, k), id(i, j, k), id(i - 1, j, k)];
        const [a, b, c, d] = g.map((q) => cell.get(q));
        if (a === undefined || b === undefined || c === undefined || d === undefined) continue;
        if (o) idx.push(a, b, c, a, c, d);
        else idx.push(a, c, b, a, d, c);
      }
    }
    const e = step * 0.6;
    s.raw(pos, idx, (v, out) => {
      const list = lists[v], x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
      const gx = this.sdf(list, x + e, y, z) - this.sdf(list, x - e, y, z), gy = this.sdf(list, x, y + e, z) - this.sdf(list, x, y - e, z), gz = this.sdf(list, x, y, z + e) - this.sdf(list, x, y, z - e);
      const l = Math.hypot(gx, gy, gz) || 1;
      let sum = 0, best = list[0], bw = -1, r = 0, g = 0, b = 0;
      for (const p of list) {
        const w = 1 / (0.0004 + Math.max(0, Math.abs(p.d(x, y, z))) ** 2 / (this.soft * this.soft + 1e-4)) ** 1.5;
        sum += w; r += p.c.r * w; g += p.c.g * w; b += p.c.b * w;
        if (w > bw) { bw = w; best = p; }
      }
      out.n = [gx / l, gy / l, gz / l]; out.c.setRGB(r / sum, g / sum, b / sum); out.surf = best.surf;
    }, at);
    return s;
  }
  build(res = 44) {
    return this.into(new Sculpt(), res).build(false);
  }
}
