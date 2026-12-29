import { BIOMES, FRONTIERS, FRONTIER_IDS, type FrontierId } from "@/game/content";
import { hash01, h32, smooth, step01 } from "@/game/noise";

// Cada região ocupa 14 quadras por lado. Seu marco fica no centro de uma
// quadra, com espaço para um raio de 34 blocos e para a estrada de chegada.
export const LOT = 84;
export const REGION_SPAN = LOT * 14;
const ORIGIN = 6.5 * LOT;
const RING = [[0,-1], [1,-1], [1,0], [1,1], [0,1], [-1,1], [-1,0], [-1,-1]];
type Centre = { x: number; z: number; id: FrontierId | null; index: number };
const INDEX = new Map(BIOMES.map((b, i) => [b.id, i]));

/** O peso restante mantém mosaicos de clima local entre os grandes biomas. */
function draw(seed: number, i: number, j: number): FrontierId | null {
  let n = 100 * hash01(i, j, seed + 7401);
  for (const id of FRONTIER_IDS) if ((n -= FRONTIERS[id].weight) < 0) return id;
  return null;
}

export class Frontiers {
  private readonly seed: number;
  private readonly centres = new Map<number, Centre>();
  private readonly tiles = new Map<number, Centre[]>();
  private readonly inner: Centre[];
  readonly first: Centre[] = [];

  constructor(seed: number) {
    this.seed = seed;
    // Uma passagem garantida por cada paisagem nos arredores do continente.
    // A oitava direção continua com os biomas anteriores.
    const order: (FrontierId | null)[] = [...FRONTIER_IDS, null];
    for (let i = order.length - 1; i > 0; i--) {
      const j = h32(i, 0, seed + 7402) % (i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    RING.forEach(([i,j], k) => {
      const c = this.create(i,j,order[k]);
      if (c.id) this.first.push(c);
    });
    this.create(0, 0, null);
    this.inner = [...this.centres.values()];
  }

  private create(i: number, j: number, id: FrontierId | null): Centre {
    const x = ORIGIN + i * REGION_SPAN + (h32(i, j, this.seed + 7403) % 5 - 2) * LOT;
    const z = ORIGIN + j * REGION_SPAN + (h32(i, j, this.seed + 7404) % 5 - 2) * LOT;
    const c = { x, z, id, index: id ? INDEX.get(id)! : -1 };
    this.centres.set(i + j * 2048, c);
    return c;
  }

  /** Centro candidato para a quadra de um monumento ou para a reserva de cavernas. */
  nearby(x: number, z: number) {
    const i = Math.round((x - ORIGIN) / REGION_SPAN);
    const j = Math.round((z - ORIGIN) / REGION_SPAN);
    return this.centres.get(i + j * 2048) ?? this.create(i, j, draw(this.seed, i, j));
  }

  private candidates(i: number, j: number) {
    const key = i + j * 2048;
    let group = this.tiles.get(key);
    if (group) return group;
    if (this.tiles.size > 128) {
      this.tiles.clear();
      this.centres.clear();
      for (const c of this.inner) {
        const a = Math.round((c.x - ORIGIN) / REGION_SPAN);
        const b = Math.round((c.z - ORIGIN) / REGION_SPAN);
        this.centres.set(a + b * 2048, c);
      }
    }
    group = [];
    for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++)
      group.push(this.nearby(ORIGIN + a * REGION_SPAN, ORIGIN + b * REGION_SPAN));
    this.tiles.set(key, group);
    return group;
  }

  /** Mistura Voronoi por distância, sem cortes nas bordas dos pedaços.
   * Devolve a fração que ainda cabe aos climas locais. */
  blend(wx: number, wz: number, distance: number, weights: Float32Array): number {
    if (distance <= 100) return 1;
    const x = wx + (smooth(wx * 0.0023, wz * 0.0023, this.seed + 7405) - 0.5) * 196;
    const z = wz + (smooth(wx * 0.0023, wz * 0.0023, this.seed + 7406) - 0.5) * 196;
    const cells = this.candidates(Math.round((x - ORIGIN) / REGION_SPAN), Math.round((z - ORIGIN) / REGION_SPAN));
    let best = Infinity;
    for (const c of cells) best = Math.min(best, (x - c.x) ** 2 + (z - c.z) ** 2);
    best = Math.sqrt(best);
    let sum = 0, local = 0;
    for (const c of cells) {
      const d2 = (x - c.x) ** 2 + (z - c.z) ** 2;
      if (d2 >= (best + 92) ** 2) continue;
      const w = (1 - (Math.sqrt(d2) - best) / 92) ** 2;
      if (c.id) weights[c.index] += w;
      else local += w;
      sum += w;
    }
    const mix = step01(100, 270, distance);
    for (let k = BIOMES.length - FRONTIER_IDS.length; k < weights.length; k++) weights[k] *= mix / sum;
    return 1 - mix * (1 - local / sum);
  }
}
