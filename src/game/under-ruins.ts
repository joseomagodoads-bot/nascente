import { M } from "@/game/blocks";
import { h32, rng } from "@/game/noise";
import { Blueprint, CARVE } from "@/game/structures";

// O eixo da porta aponta para +Z no molde. A planta e a posição são as mesmas
// no horizonte, na malha de perto e na cópia de colisão da linha principal.
const places = {
  catedral: { name: "Catedral do Olho Partido", r: 7, high: 25, draw: cathedral },
  sino: { name: "Torre do Último Sino", r: 6, high: 21, draw: belfry },
  aqueduto: { name: "Aqueduto das Cinzas", r: 12, high: 13, draw: aqueduct },
  ossuario: { name: "Ossuário das Costelas", r: 7, high: 12, draw: ossuary },
  casario: { name: "Rua Soterrada", r: 9, high: 12, draw: street },
};
export type RuinKind = keyof typeof places;
export type RuinSpot = {
  kind: RuinKind; name: string;
  x: number; y: number; z: number; r: number;
  plan: () => Blueprint;
};
const types = Object.keys(places) as RuinKind[];
const fronts = [[0, 1], [0, -1], [1, 0], [-1, 0]];
const TILE = 60;
// Até o maior molde cabe dentro da própria quadra, com uma rua de cada lado.
const MARGIN = 16;
type Lot = (x: number, z: number, r: number, dx: number, dz: number) => number | null;

/** A área da chegada tem prioridade. Longe dela cada quadra se resolve sozinha,
 * mesmo quando o jogador vem de outra direção ou a oficina descarta um pedaço. */
export class UnderRuins {
  private readonly seed: number;
  private readonly lot: Lot;
  private readonly village: RuinSpot[] = [];
  private readonly squares = new Map<number, RuinSpot | null>();

  constructor(seed: number, homeX: number, homeZ: number, lot: Lot) {
    this.seed = seed;
    this.lot = lot;
    for (const [i, kind] of types.entries()) {
      // Procura uma fachada entre as casas, olhando para a fogueira. Se a
      // partida já ocupou esses lotes, avança para o anel seguinte.
      const first = i ? h32(i, 1, seed) % 48 : 0;
      search: for (let d = i ? 43 : 26; d <= 88; d += 5) {
        for (let j = 0; j < 48; j++) {
          const a = (first + (j % 2 ? -(j + 1) / 2 : j / 2)) * Math.PI / 24;
          const dx = Math.round(d * Math.sin(a)), dz = -Math.round(d * Math.cos(a));
          const front = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 3 : 2) : (dz > 0 ? 1 : 0);
          const site = this.trySite(kind, homeX + dx, homeZ + dz, front);
          if (!site) continue;
          this.village.push(site);
          break search;
        }
      }
    }
  }

  private trySite(kind: RuinKind, x: number, z: number, front: number): RuinSpot | null {
    const { name, r } = places[kind];
    if (this.village.some(m => Math.max(Math.abs(m.x - x), Math.abs(m.z - z)) < m.r + r + 6)) return null;
    const [dx, dz] = fronts[front];
    const y = this.lot(x, z, r, dx, dz);
    if (y === null) return null;
    let plan: Blueprint | undefined;
    return { kind, name, x, y, z, r, plan: () => plan ??= ruinPlan(kind, h32(x, z, this.seed + 934), front) };
  }

  private square(i: number, j: number) {
    const key = i + j * 65536;
    const old = this.squares.get(key);
    if (old !== undefined) return old;
    const rand = rng(h32(i, j, this.seed + 935));
    const kind = types[Math.floor(rand() * types.length)];
    const offset = () => MARGIN + Math.floor(rand() * (TILE - 2 * MARGIN));
    let site: RuinSpot | null = null;
    for (let k = 0; k < 3 && !site; k++) {
      site = this.trySite(kind, i * TILE + offset(), j * TILE + offset(), Math.floor(rand() * 4));
    }
    if (this.squares.size >= 256) this.squares.clear();
    this.squares.set(key, site);
    return site;
  }

  inRect(x0: number, z0: number, x1: number, z1: number): RuinSpot[] {
    const touches = (m: RuinSpot) => m.x + m.r >= x0 && m.z + m.r >= z0 && m.x - m.r <= x1 && m.z - m.r <= z1;
    const out = this.village.filter(touches);
    for (let j = Math.floor(z0 / TILE); j <= Math.floor(z1 / TILE); j++) {
      for (let i = Math.floor(x0 / TILE); i <= Math.floor(x1 / TILE); i++) {
        const m = this.square(i, j);
        if (m && touches(m)) out.push(m);
      }
    }
    return out;
  }
}

type Roll = () => number;

export function ruinPlan(kind: RuinKind, seed: number, front: number) {
  const { r, high, draw } = places[kind];
  const p = new Blueprint(r, 0, high, M.CHARBRICK);
  const roll = rng(seed);
  draw(p, roll);
  // O piso central e a passagem por onde a criatura sai ficam livres. A
  // fissura segue a nave até o chão do lado de fora.
  for (let z = -1; z <= r; z++) {
    p.box(-1, 1, z, 1, 4, z, CARVE);
    p.box(-1, 0, z, 1, 0, z, M.CHARBRICK);
    p.set(Math.round(Math.sin(z * 1.7)), 0, z, z % 3 ? M.RIFT : M.BLIGHT);
  }
  const rotated = new Blueprint(r, 0, high, p.base);
  const [dx, dz] = fronts[front];
  for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) {
    for (let y = 0; y < high; y++) {
      let m = p.at(x, y, z);
      if (m === M.CHARBRICK && roll() < 0.14) m = roll() < 0.7 ? M.SLATEBRICK : M.MOSSBRICK;
      if (m) rotated.set(x * dz + z * dx, y, z * dz - x * dx, m);
    }
  }
  return rotated;
}

function paving(p: Blueprint, w: number, d: number, roll: Roll) {
  for (let z = -d; z <= d; z++) for (let x = -w; x <= w; x++) {
    const edge = Math.abs(x) === w || Math.abs(z) === d;
    const n = roll();
    p.set(x, 0, z, n < (edge ? 0.6 : 0.12) ? M.BLIGHT : n < 0.75 ? M.CHARBRICK : M.SLATEBRICK);
    p.box(x, 1, z, x, 6, z, CARVE);
    if (edge && n < 0.23) p.set(x, 1, z, n < 0.04 ? M.BONESTONE : M.GRAVEL);
  }
}

/** Laço de pedra pontiagudo. Cada degrau se apoia também na fileira anterior. */
function arch(p: Blueprint, z: number, start: number, half: number, stone: number) {
  for (let i = 0; i < half; i++) for (const side of [-1, 1]) {
    const x = side * (half - i);
    p.box(x, start + i, z, x, start + i + 1, z, stone);
  }
  p.set(0, start + half, z, M.RIFT);
}

function cathedral(p: Blueprint, roll: Roll) {
  paving(p, 6, 6, roll);
  // Nave sem telhas, nervuras expostas e contrafortes truncados de um lado.
  for (const side of [-1, 1]) {
    for (let z = -6; z <= 4; z++) {
      const h = side === 1 && z > -4 ? 1 + Math.floor(roll() * 3) : 4 + Math.floor(roll() * 4);
      p.box(side * 5, 1, z, side * 5, h, z, M.CHARBRICK);
      if (z % 4) p.box(side * 5, 3, z, side * 5, h, z, CARVE);
    }
    for (const z of [-5, -1, 3]) {
      const h = side > 0 && z !== -5 ? 3 + Math.floor(roll() * 4) : 9;
      p.box(side * 5, 1, z, side * 5, h, z, M.BONESTONE);
      p.box(side * 6, 1, z, side * 6, h - 2, z, M.CHARBRICK);
      p.set(side * 6, h - 1, z, M.RIFT);
      for (let i = 0; i < (h === 9 ? 4 : 1); i++)
        p.box(side * (5 - i), h + i, z, side * (5 - i), h + i + 1, z, M.CHARBRICK);
    }
    for (const z of [-2, 0, 2]) {
      if (roll() < 0.25) continue;
      p.box(side * 3 - 1, 1, z, side * 3 + 1, 1, z, M.CINDERLOG);
    }
  }
  arch(p, -5, 9, 5, M.BONESTONE);
  p.box(-4, 1, -6, 4, 6, -6, M.CHARBRICK);
  p.box(-1, 2, -6, 1, 5, -6, M.RIFT);
  p.box(-2, 1, -5, 2, 1, -4, M.BONESTONE);
  p.box(-1, 2, -5, 1, 2, -5, M.CINDERLOG);
  // Um pináculo sobreviveu. O outro deixa à mostra o rasgo da fachada.
  for (const side of [-1, 1]) {
    const x = side * 5, h = side < 0 ? 16 : 10;
    p.box(x - 1, 1, 4, x + 1, h, 6, M.CHARBRICK);
    p.box(x, 3, 6, x, 6, 6, CARVE);
    p.box(x, 3, 5, x, 6, 5, M.RIFT);
    for (const dx of [-1, 1]) p.box(x + dx, 1, 6, x + dx, h + dx, 6, M.BONESTONE);
    for (const y of [2, 8, h]) p.box(x - 1, y, 6, x + 1, y, 7, M.CHARBRICK);
    if (side > 0) {
      p.box(x - 1, h + 1, 4, x, h + 2, 5, M.CINDERLOG);
      continue;
    }
    p.box(x, 11, 4, x, 14, 6, CARVE);
    p.box(x - 2, h, 3, x + 2, h, 7, M.BONESTONE);
    p.cone(x, 5, 2, h + 1, 5, M.ONYXBRICK);
    p.box(x, h + 6, 5, x, h + 7, 5, M.RIFT);
  }
  for (const side of [-1, 1]) p.box(3 * side, 1, 5, 3 * side, 10, 5, M.BONESTONE);
  arch(p, 5, 5, 3, M.BONESTONE);
  p.box(-3, 8, 5, 3, 8, 5, M.CHARBRICK);
  // Rosácea vazada em forma de olho, com a pupila rachada.
  for (let x = -3; x <= 3; x++) {
    const inset = Math.round(Math.abs(x) * 0.7);
    for (const side of [-1, 1]) {
      const y = 10 + (2 - inset) * side;
      p.box(x, Math.min(y, y + side), 5, x, Math.max(y, y + side), 5, M.BONESTONE);
    }
  }
  p.box(0, 9, 5, 0, 11, 5, M.RIFT);
}

function belfry(p: Blueprint, roll: Roll) {
  paving(p, 5, 5, roll);
  for (const x of [-3, 3]) for (const z of [-3, 3]) {
    const h = (x === 3 && z === 3) ? 6 : 15;
    p.box(x - 1, 1, z - 1, x + 1, 2, z + 1, M.CHARBRICK);
    p.box(x, 3, z, x, h, z, M.BONESTONE);
    p.box(x + Math.sign(x), 3, z, x + Math.sign(x), h - 2, z, M.CHARBRICK);
    p.set(x, h + 1, z, M.RIFT);
  }
  for (const y of [7, 15]) {
    p.box(-3, y, -3, 3, y, -3, M.CINDERLOG);
    p.box(-3, y, -3, -3, y, 3, M.CINDERLOG);
    p.box(3, y, -3, 3, y, 1, M.CINDERLOG);
    p.box(-3, y, 3, 1, y, 3, M.CINDERLOG);
  }
  // O jugo cedeu de um lado. O sino rachado continua pendurado no eixo.
  p.box(-3, 15, 0, 3, 15, 0, M.CINDERLOG);
  p.box(0, 13, 0, 0, 14, 0, M.CINDERLOG);
  p.ring(0, 0, 0, 1, 12, 13, M.COPPERBLOCK);
  p.ring(0, 0, 1, 1.3, 10, 11, M.COPPERBLOCK);
  p.ring(0, 0, 1, 2, 9, 9, M.RIFT);
  p.box(1, 9, 1, 2, 10, 2, CARVE);
  p.box(0, 8, 0, 0, 11, 0, M.BONESTONE);
  for (let i = 0; i < 4; i++) p.box(-3, 16 + i, -3 + i, 3 - i, 16 + i, -2 + i, M.CHARBRICK);
  for (let i = 0; i < 6; i++) p.box(-4, 1, 3 - i, -3, i + 1, 3 - i, M.SLATEBRICK);
}

function aqueduct(p: Blueprint, roll: Roll) {
  paving(p, 12, 2, roll);
  // Dois vãos e os arranques de um terceiro que caiu.
  for (const x of [-12, -4, 4, 12]) {
    const h = x === 12 ? 3 : 8;
    p.box(x, 1, -1, x, h, 1, M.CHARBRICK);
    p.box(x, 1, 2, x, h - 1, 2, M.BONESTONE);
    p.box(Math.max(-12, x - 1), 1, -1, Math.min(12, x + 1), 2, 1, M.CHARBRICK);
  }
  for (let x = -11; x <= 7; x++) {
    const gap = Math.abs(((x + 12) % 8) - 4);
    const y = 8 - Math.round(gap * gap / 5);
    p.box(x, y, -1, x, 9, 1, M.CHARBRICK);
    p.set(x, y, 1, M.BONESTONE);
    p.box(x, 10, -1, x, 10, 1, M.RIFT);
    for (const z of [-1, 1]) if (roll() > 0.21) p.set(x, 11, z, M.CHARBRICK);
  }
  p.box(8, 1, -1, 10, 1, 1, M.BONESTONE);
  p.box(9, 2, 0, 11, 2, 1, M.CHARBRICK);
  for (const x of [-7, 1, 6]) p.box(x, 5 + Math.floor(roll() * 2), 0, x, 8, 0, M.CINDERLOG);
}

function ossuary(p: Blueprint, roll: Roll) {
  paving(p, 6, 6, roll);
  p.box(-4, 1, -5, 4, 4, -5, M.CHARBRICK);
  p.box(-2, 1, -5, 2, 8, -5, M.BONESTONE);
  for (const x of [-1, 1]) p.box(x, 5, -5, x, 6, -5, M.RIFT);
  p.box(-1, 2, -5, 1, 3, -5, CARVE);
  for (const side of [-1, 1]) for (const z of [-4, -1, 2, 5]) {
    const h = side < 0 && z === 2 ? 3 : 6 + Math.floor(roll() * 2);
    p.box(5 * side, 1, z, 5 * side, h - 2, z, M.BONESTONE);
    for (let i = 0; i < h - 2; i++) {
      const x = side * (5 - i);
      p.box(x, h - 2 + i, z, x, h - 1 + i, z, M.BONESTONE);
    }
    p.set(side * 5, 1, z, M.RIFT);
    p.box(side * 3, 1, z, side * 3, 1, z + 1, M.CINDERLOG);
    p.set(side * 3, 2, z, M.BONESTONE);
  }
}

function street(p: Blueprint, roll: Roll) {
  paving(p, 8, 8, roll);
  for (const s of [-1, 1]) for (const z of [-4, 4]) {
    const x = 5 * s;
    p.box(x - 2, 0, z - 2, x + 2, 0, z + 2, M.CINDERLOG);
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        const h = 3 + Math.floor(roll() * 4);
        p.box(x + a * 3, 1, z + b * 3, x + a * 3, h, z + b * 3, M.CINDERLOG);
      }
      p.box(x - 3, 1, z + a * 3, x + 3, 3, z + a * 3, M.CHARBRICK);
      p.box(x - 1, 2, z + a * 3, x + 1, 2, z + a * 3, CARVE);
      p.box(x + 3 * a, 1, z - 3, x + 3 * a, 3, z + 3, M.CHARBRICK);
      p.box(x + 3 * a, 4, z - 3, x + 3 * a, 4, z + 3, M.CINDERLOG);
    }
    p.box(x - 3 * s, 1, z - 1, x - 3 * s, 3, z + 1, CARVE);
    // O meio do telhado e uma das águas desabaram para dentro da casa.
    for (let i = 0; i < 3; i++)
      p.box(x + s * (3 - i), 4 + i, z - 2, x + s * (3 - i), 5 + i, z + 2 - i, M.CINDERLOG);
    for (let i = 0; i < 5; i++) {
      const a = x + s * Math.floor(roll() * 3), b = z - 2 + Math.floor(roll() * 5);
      p.box(a, 1, b, a, 1 + Math.floor(roll() * 2), b, M.BLIGHT);
    }
  }
}
