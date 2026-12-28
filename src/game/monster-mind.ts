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
  if (look.a === "fera" || look.a === "ave" || look.a === "inseto" || look.a === "aranha")
    return look.bulk && look.bulk > 1.3 ? "frente" : "bando";
  return "frente";
}

type Eye = { x: number; y: number; z: number };
type Point = { x: number; z: number };
type Terrain = Pick<World, "solid" | "floorY">;

/** Visita os blocos que o raio atravessa, inclusive as fatias finas nas quinas. */
export function lineOfSight(world: Pick<Terrain, "solid">, a: Eye, b: Eye): boolean {
  let x = Math.floor(a.x),
    y = Math.floor(a.y),
    z = Math.floor(a.z);
  const ex = Math.floor(b.x),
    ey = Math.floor(b.y),
    ez = Math.floor(b.z);
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z;
  const sx = Math.sign(dx),
    sy = Math.sign(dy),
    sz = Math.sign(dz);
  const ix = dx ? Math.abs(1 / dx) : Infinity;
  const iy = dy ? Math.abs(1 / dy) : Infinity;
  const iz = dz ? Math.abs(1 / dz) : Infinity;
  let tx = dx ? (x + (sx > 0 ? 1 : 0) - a.x) / dx : Infinity;
  let ty = dy ? (y + (sy > 0 ? 1 : 0) - a.y) / dy : Infinity;
  let tz = dz ? (z + (sz > 0 ? 1 : 0) - a.z) / dz : Infinity;
  // A coordenada final pode estar exatamente na face de um bloco.
  let left = Math.abs(ex - x) + Math.abs(ey - y) + Math.abs(ez - z);
  while (left-- > 0) {
    if (x === ex) tx = Infinity;
    if (y === ey) ty = Infinity;
    if (z === ez) tz = Infinity;
    // Na diagonal exata considera também o outro lado da aresta.
    // No vértice, a marcha por X, Y e Z também deve vistoriar a diagonal YZ.
    if (tx === ty && ty === tz && world.solid(x, y + sy, z + sz)) return false;
    if (tx === ty && tx <= tz && world.solid(x, y + sy, z)) return false;
    if (((tx === tz && tx <= ty) || (ty === tz && ty <= tx)) && world.solid(x, y, z + sz))
      return false;
    if (tx <= ty && tx <= tz) {
      x += sx;
      tx += ix;
    } else if (ty <= tz) {
      y += sy;
      ty += iy;
    } else {
      z += sz;
      tz += iz;
    }
    if (world.solid(x, y, z)) return false;
  }
  return true;
}

type Observer = Eye & { yaw: number; alt: number; temper: Temper; def: { blind?: boolean }; flight?: object };
export type Contact = "direto" | "som" | null;

/** Ouvir dá um ponto a investigar. Só há mira quando o caminho até a presa está livre. */
export function perceive(
  world: Pick<Terrain, "solid">,
  m: Observer,
  target: Eye,
  noise: number,
  base: number,
  hunting: boolean,
): Contact {
  const dx = target.x - m.x;
  const dz = target.z - m.z;
  const dy = target.y - m.y;
  if (Math.abs(dy) > (m.flight ? base * (hunting ? 1.9 : 1.35) : 9)) return null;
  const d = Math.hypot(dx, dy, dz);
  const waiting = m.temper === "tocaia" && !hunting;
  const heard = !waiting && d < base * noise * (m.def.blind ? (hunting ? 1.7 : 1.3) : 0.62);
  const ahead = (-Math.sin(m.yaw) * dx - Math.cos(m.yaw) * dz) / (d || 1);
  const sight = m.def.blind
    ? 1.8
    : base * (waiting ? 0.62 : hunting ? 1.9 : ahead >= -0.05 ? 1.35 : 0.7);
  if (!heard && d > sight) return null;
  const clear = lineOfSight(
    world,
    { x: m.x, y: m.y + Math.min(1.8, 1.2 + m.alt), z: m.z },
    { x: target.x, y: target.y + 1.18, z: target.z },
  );
  return clear ? "direto" : heard ? "som" : null;
}

/** O primeiro do bando pressiona de frente. Os seguintes alternam os lados
 * em relação à rota do líder, sem trocar de lado quando o jogador gira. */
export function flankGoal(leader: Point, target: Point, slot: number, distance: number): Point {
  const dx = target.x - leader.x;
  const dz = target.z - leader.z;
  const len = Math.hypot(dx, dz);
  if (!slot || len < 0.01) return target;
  const side = (slot % 2 ? 1 : -1) * distance;
  const behind = slot > 2 ? 0.5 * distance : 0;
  return {
    x: target.x + (dx * behind - dz * side) / len,
    z: target.z + (dz * behind + dx * side) / len,
  };
}

/** Lugar para uma criatura nascer, inclusive o segundo ou terceiro membro do bando. */
export function openGround(
  world: Pick<World, "solid" | "isWater">,
  x: number,
  y: number,
  z: number,
): boolean {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    iz = Math.floor(z);
  return (
    world.solid(ix, iy - 1, iz) &&
    !world.solid(ix, iy, iz) &&
    !world.solid(ix, iy + 1, iz) &&
    !world.isWater(ix, iy, iz)
  );
}

/** O corpo precisa caber no degrau e sob o teto à altura de origem da descida. */
export function stepFloor(
  world: Terrain,
  x: number,
  z: number,
  y: number,
  drop = 3,
): number | null {
  const f = world.floorY(x, z, y + 1.05);
  if (f > y + 1.05 || f < y - drop) return null;
  const ix = Math.floor(x),
    iz = Math.floor(z);
  if (world.solid(ix, f, iz) || world.solid(ix, f + 1, iz)) return null;
  if (f < y && world.solid(ix, Math.floor(y + 1), iz)) return null;
  return f;
}

/** Recuo de arqueiro: testa os dois lados antes de dar um salto às cegas.
 * O lado escolhido continua oferecendo um disparo limpo. */
export function retreat(
  world: Terrain,
  m: Eye,
  target: Eye,
  side: number,
  forbidden: (p: Eye) => boolean,
): Point | null {
  const dx = m.x - target.x,
    dz = m.z - target.z;
  const n = Math.hypot(dx, dz);
  if (n < 0.05) return null;
  for (const s of [side, -side, 0]) {
    const lateral = s * 1.65,
      back = s ? 1.55 : 2.1;
    const x = (dx * back - dz * lateral) / n;
    const z = (dz * back + dx * lateral) / n;
    let y = m.y;
    let safe = true;
    for (let i = 1; i <= 5; i++) {
      const qx = m.x + (x * i) / 5,
        qz = m.z + (z * i) / 5;
      const f = stepFloor(world, qx, qz, y, 1);
      if (f === null || Math.abs(f - m.y) > 1 || forbidden({ x: qx, y: f, z: qz })) {
        safe = false;
        break;
      }
      y = f;
    }
    if (
      safe &&
      lineOfSight(
        world,
        { x: m.x + x, y: y + 1, z: m.z + z },
        { x: target.x, y: target.y + 1, z: target.z },
      )
    )
      return { x, z };
  }
  return null;
}

const STEPS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.42],
  [1, -1, 1.42],
  [-1, 1, 1.42],
  [-1, -1, 1.42],
] as const;

type Node = {
  x: number;
  z: number;
  y: number;
  g: number;
  f: number;
  from: Node | null;
  done: boolean;
};

/**
 * A* curto sobre o chão: sobe 1 bloco, desce até 3, corta canto só se os dois
 * lados estiverem livres. Sem chegar, devolve o caminho até o ponto mais perto.
 */
export function findPath(
  world: Terrain,
  sx: number,
  sy: number,
  sz: number,
  tx: number,
  tz: number,
  limit = 132,
  forbidden?: (p: Eye) => boolean,
): Point[] {
  const gx = Math.floor(tx);
  const gz = Math.floor(tz);
  const seen = new Map<number, Node>();
  // O mesmo x,z pode ser uma passagem no subsolo e um caminho no alto.
  // 20 bits por eixo horizontal, mais a altura, cabem em um inteiro exato.
  const key = (x: number, y: number, z: number) => ((x + 524288) * 1048576 + z + 524288) * 256 + Math.floor(y);
  const guess = (x: number, z: number) => Math.hypot(gx - x, gz - z);
  const stand = (x: number, z: number, y: number): number | null => {
    const f = stepFloor(world, x + 0.5, z + 0.5, y);
    if (f === null || forbidden?.({ x: x + 0.5, y: f, z: z + 0.5 })) return null;
    return f;
  };
  const start: Node = {
    x: Math.floor(sx),
    z: Math.floor(sz),
    y: sy,
    g: 0,
    f: 0,
    from: null,
    done: false,
  };
  start.f = guess(start.x, start.z);
  seen.set(key(start.x, start.y, start.z), start);
  const open: Node[] = [start];
  let best = start;
  let bestH = start.f;
  for (let i = 0; i < limit && open.length; i++) {
    let at = 0;
    for (let k = 1; k < open.length; k++) if (open[k].f < open[at].f) at = k;
    const n = open[at];
    open[at] = open[open.length - 1];
    open.pop();
    if (n.done || n !== seen.get(key(n.x, n.y, n.z))) continue;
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
      const y = stand(x, z, n.y);
      if (y === null) continue;
      const old = seen.get(key(x, y, z));
      const g = n.g + c + Math.abs(y - n.y) * 0.3;
      if (old && (old.done || old.g <= g)) continue;
      if (dx && dz && (stand(n.x + dx, n.z, n.y) === null || stand(n.x, n.z + dz, n.y) === null))
        continue;
      const next: Node = { x, z, y, g, f: 0, from: n, done: false };
      next.f = next.g + guess(x, z);
      seen.set(key(x, y, z), next);
      open.push(next);
    }
  }
  const out: { x: number; z: number }[] = [];
  for (let n: Node | null = best; n && n.from; n = n.from) out.push({ x: n.x + 0.5, z: n.z + 0.5 });
  return out.reverse();
}
