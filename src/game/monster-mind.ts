import type { Look } from "@/game/monster-kit";
import type { World } from "@/game/world";

/**
 * Sentidos e caminho dos monstros, no espírito do Minecraft: percebem em volta e mais longe
 * à frente, ouvem barulho, farejam de perto e contornam parede em vez de
 * empurrá-la.
 */

/** Jeito de lutar. */
export type Temper =
  /** Vai para cima. */
  | "frente"
  /** Caça em grupo: cerca e ataca pelo lado. */
  | "bando"
  /** Mantém distância e recua se o herói chega perto. */
  | "longe"
  /** Fica imóvel até a presa encostar. */
  | "tocaia"
  /** Não sente medo nem se desvia. */
  | "vazio";

export function temperOf(look: Look, shoots: boolean): Temper {
  if (shoots) return "longe";
  if (look.a === "arvore" || look.a === "planta" || look.a === "veio" || look.worm) return "tocaia";
  if (look.limp || look.a === "bruto" || look.a === "gosma") return "vazio";
  if (look.a === "fera" || look.a === "ave" || look.a === "inseto" || look.a === "aranha") return look.bulk && look.bulk > 1.3 ? "frente" : "bando";
  return "frente";
}

type Eye = { x: number; y: number; z: number };

/** Linha livre entre dois olhos. */
export function lineOfSight(world: World, a: Eye, b: Eye): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const n = Math.ceil(Math.hypot(dx, dy, dz) / 0.55);
  for (let i = 1; i < n; i++) {
    const u = i / n;
    if (world.solid(Math.floor(a.x + dx * u), Math.floor(a.y + dy * u), Math.floor(a.z + dz * u))) return false;
  }
  return true;
}

const STEPS = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42],
] as const;

type Node = { x: number; z: number; y: number; g: number; f: number; from: Node | null; done: boolean };

/**
 * A* curto sobre o chão: sobe 1 bloco, desce até 3, corta canto só se os dois
 * lados estiverem livres. Sem chegar, devolve o caminho até o ponto mais perto.
 */
export function findPath(world: World, sx: number, sy: number, sz: number, tx: number, tz: number, limit = 260): { x: number; z: number }[] {
  const gx = Math.floor(tx);
  const gz = Math.floor(tz);
  const seen = new Map<number, Node>();
  const key = (x: number, z: number) => (x + 4096) * 16384 + z + 4096;
  const guess = (x: number, z: number) => Math.hypot(gx - x, gz - z);
  const stand = (x: number, z: number, y: number): number | null => {
    const f = world.floorY(x + 0.5, z + 0.5, y + 1.05);
    if (f > y + 1.05 || f < y - 3) return null;
    if (world.solid(x, f, z) || world.solid(x, f + 1, z)) return null;
    return f;
  };
  const start: Node = { x: Math.floor(sx), z: Math.floor(sz), y: sy, g: 0, f: 0, from: null, done: false };
  start.f = guess(start.x, start.z);
  seen.set(key(start.x, start.z), start);
  const open: Node[] = [start];
  let best = start;
  let bestH = start.f;
  for (let i = 0; i < limit && open.length; i++) {
    let at = 0;
    for (let k = 1; k < open.length; k++) if (open[k].f < open[at].f) at = k;
    const n = open[at];
    open[at] = open[open.length - 1];
    open.pop();
    if (n.done) continue;
    n.done = true;
    const h = guess(n.x, n.z);
    if (h < bestH) {
      bestH = h;
      best = n;
    }
    if (h < 1) break;
    for (const [dx, dz, c] of STEPS) {
      const x = n.x + dx;
      const z = n.z + dz;
      const old = seen.get(key(x, z));
      const g = n.g + c;
      if (old && old.g <= g) continue;
      const y = stand(x, z, n.y);
      if (y === null) continue;
      if (dx && dz && (stand(n.x + dx, n.z, n.y) === null || stand(n.x, n.z + dz, n.y) === null)) continue;
      const next: Node = { x, z, y, g: g + Math.abs(y - n.y) * 0.3, f: 0, from: n, done: false };
      next.f = next.g + guess(x, z);
      seen.set(key(x, z), next);
      open.push(next);
    }
  }
  const out: { x: number; z: number }[] = [];
  for (let n: Node | null = best; n && n.from; n = n.from) out.push({ x: n.x + 0.5, z: n.z + 0.5 });
  return out.reverse();
}
