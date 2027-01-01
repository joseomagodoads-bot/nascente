import { ITEMS, STACK, type ItemId } from "@/game/gear";
import { LIMIT, MAX_Y, MIN_Y, type World } from "@/game/world";
import type { Save } from "@/game/save";

/** y é a base da peça, não o centro. Sem movimento ela encosta exatamente no piso. */
export type GroundDrop = {
  id: ItemId;
  count: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  wait: number;
  vy?: number;
  vx?: number;
  vz?: number;
  /** Segundos no chão. Só materiais de caça e relíquias usam este prazo. */
  age?: number;
};
type Feet = { x: number; y: number; z: number; dead?: boolean };
type Floor = Pick<World, "solid" | "changes">;
const itemIds = new Set(ITEMS.map(it => it.id));
const HALF = 0.18;
const CLEARANCE = HALF * Math.SQRT2;
const REACH = 1.15;
const MAGNET = 2.7;
const ACTIVE = 32;
const HUNT_LIFE = 120;
const HUNT_CAP = 48;
const huntId = (id: string) => id.startsWith("caca:") || id.startsWith("reliquia:");

export function readDrops(raw: unknown): GroundDrop[] {
  if (!Array.isArray(raw)) return [];
  const result: GroundDrop[] = [];
  for (const row of raw) {
    if (!row || !itemIds.has(row.id) || !Number.isSafeInteger(row.count) || row.count <= 0 ||
        ![row.x, row.y, row.z].every(Number.isFinite) ||
        Math.abs(row.x) > LIMIT || Math.abs(row.z) > LIMIT || row.y < MIN_Y - 1 || row.y > MAX_Y + 2) continue;
    const safe = (value: number, limit: number) =>
      Number.isFinite(value) ? Math.max(-limit, Math.min(value, limit)) : 0;
    const d: GroundDrop = {
      id: row.id, count: row.count, x: row.x, y: row.y, z: row.z,
      yaw: safe(row.yaw, Math.PI * 2), wait: Math.max(0, safe(row.wait, 1)),
    };
    if (huntId(row.id) && Number.isFinite(row.age)) d.age = Math.max(0, Math.min(HUNT_LIFE, row.age));
    if (Number.isFinite(row.vy) || !Number.isInteger(row.y)) {
      d.vy = safe(row.vy, 20);
      d.vx = safe(row.vx, 1);
      d.vz = safe(row.vz, 1);
    }
    result.push(d);
  }
  return result;
}

function reachable(world: Floor, p: Feet, d: GroundDrop, reach = REACH) {
  const dx = d.x - p.x, dz = d.z - p.z, dy = d.y - p.y;
  if (p.dead || dy < -0.55 || dy > 1.18 || dx * dx + dz * dz > reach ** 2) return false;
  // Um degrau é alcançável. Uma parede, o teto ou o piso interrompem a coleta.
  const hand = p.y + 1.12;
  for (let i = 1; i < 10; i++) {
    const s = i * 0.1;
    if (world.solid(Math.floor(p.x + dx * s), Math.floor(hand + (d.y + HALF - hand) * s), Math.floor(p.z + dz * s))) return false;
  }
  return true;
}

function advance(world: Floor, d: GroundDrop, dt: number): boolean {
  const x = Math.floor(d.x), z = Math.floor(d.z);
  let floor = Math.floor(d.y);
  // Areia, uma obra ou uma árvore que voltou a crescer podem ocupar a célula.
  // Deixe a peça sobre a nova superfície, sem atravessar uma laje já existente.
  if (world.solid(x, floor, z)) {
    if (world.solid(x, floor + 1, z)) return false;
    d.y = ++floor;
    d.vy = undefined;
  }
  if (d.vy === undefined) {
    if (world.solid(x, floor - 1, z)) return true;
    d.vy = 0;
  }
  // Mantém o pequeno impulso dentro do bloco de origem, mesmo em túneis de 1×1.
  d.x = Math.max(x + CLEARANCE, Math.min(x + 1 - CLEARANCE, d.x + (d.vx ?? 0) * dt));
  d.z = Math.max(z + CLEARANCE, Math.min(z + 1 - CLEARANCE, d.z + (d.vz ?? 0) * dt));
  d.vy = Math.max(-20, d.vy - 19 * dt);
  const next = d.y + d.vy * dt;
  if (d.vy > 0 && next + 2 * HALF > floor + 1 && world.solid(x, floor + 1, z)) {
    d.y = floor + 1 - 2 * HALF;
    d.vy = 0;
    return false;
  }
  // Varre todos os planos cruzados, inclusive abaixo de Y zero.
  for (let h = floor; h >= next && h >= MIN_Y; h--) {
    if (!world.solid(x, h - 1, z)) continue;
    d.y = h;
    d.vx = d.vz = undefined;
    d.vy = d.vy < -3 ? Math.min(1.5, -d.vy * 0.2) : undefined;
    return d.vy === undefined;
  }
  d.y = next;
  return false;
}

/** Projeta só as peças próximas na simulação. Os objetos são os mesmos que
 * o save serializa junto da mochila, inclusive no meio de uma queda. */
export class GroundItems {
  readonly nearby: GroundDrop[] = [];
  revision = 0;
  private anchorX = Infinity;
  private anchorZ = Infinity;
  private changes = -1;
  private readonly resting = new WeakSet<GroundDrop>();
  private readonly blocked = new WeakSet<GroundDrop>();

  private readonly save: Save;
  constructor(save: Save) { this.save = save; }

  spawn(id: ItemId, count: number, x: number, y: number, z: number) {
    if (!Number.isSafeInteger(count) || count < 1) return;
    const yaw = Math.random() * Math.PI * 2;
    const hunt = huntId(id);
    const d: GroundDrop = {
      id, count, x, y, z, yaw, wait: 0.55,
      vx: Math.cos(yaw) * (hunt ? 0.85 : 0.54), vy: hunt ? 2.35 : 1.65, vz: Math.sin(yaw) * (hunt ? 0.85 : 0.54),
    };
    if (hunt) d.age = 0;
    const all = this.save.groundDrops ??= [];
    if (hunt) {
      const piled = all.filter((item) => huntId(item.id));
      if (piled.length >= HUNT_CAP) {
        const oldest = piled.reduce((a, b) => (a.age ?? 0) >= (b.age ?? 0) ? a : b);
        oldest.count = 0;
      }
    }
    all.push(d);
    this.nearby.push(d);
    this.revision++;
  }

  hidden(d: GroundDrop) { return this.blocked.has(d); }

  step(dt: number, world: Floor, p: Feet, take: (id: ItemId, n: number) => number) {
    const all = this.save.groundDrops;
    if (!all?.length) return;
    const items = this.nearby;
    if (Math.abs(this.anchorX - p.x) > 4 || Math.abs(this.anchorZ - p.z) > 4) {
      this.anchorX = p.x;
      this.anchorZ = p.z;
      this.revision++;
      items.length = 0;
      for (const d of all) if (Math.abs(d.x - p.x) <= ACTIVE && Math.abs(d.z - p.z) <= ACTIVE) items.push(d);
      this.changes = -1;
    }
    const dirty = this.changes !== world.changes;
    this.changes = world.changes;
    for (let i = items.length - 1; i >= 0; i--) {
      const d = items[i];
      if (Math.abs(p.y - d.y) > ACTIVE && d.vy === undefined) {
        this.resting.delete(d);
        continue;
      }
      d.wait = Math.max(0, d.wait - dt);
      if (huntId(d.id)) {
        d.age = (d.age ?? 0) + dt;
        if (d.age >= HUNT_LIFE) d.count = 0;
      }
      const settled = this.resting.has(d);
      if (settled && huntId(d.id) && !p.dead) {
        const dx = p.x - d.x, dz = p.z - d.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.08 && dist < MAGNET && reachable(world, p, d, MAGNET)) {
          const pull = Math.min(dist, 3.4 * dt);
          d.x += dx / dist * pull;
          d.z += dz / dist * pull;
          this.revision++;
        }
      }
      if (dirty || !settled) {
        if (!dirty && this.blocked.has(d)) continue;
        this.revision++;
        this.resting.delete(d);
        this.blocked.delete(d);
        if (advance(world, d, dt)) {
          this.resting.add(d);
          // Pilhas iguais no mesmo piso ocupam uma única instância.
          if (!settled && d.count <= STACK) {
            for (let j = 0; j < items.length; j++) {
              const other = items[j];
              if (d === other || d.id !== other.id || d.y !== other.y || !this.resting.has(other) ||
                  Math.floor(d.x) !== Math.floor(other.x) || Math.floor(d.z) !== Math.floor(other.z)) continue;
              if (d.count + other.count > STACK) continue;
              other.count += d.count;
              other.wait = Math.max(d.wait, other.wait);
              d.count = 0;
              break;
            }
          }
        } else if (d.y < MIN_Y - 1) d.count = 0;
        else {
          if (world.solid(Math.floor(d.x), Math.floor(d.y), Math.floor(d.z))) this.blocked.add(d);
          continue;
        }
      }
      if (d.count && !d.wait && reachable(world, p, d)) {
        d.count -= take(d.id, d.count);
        if (d.count) d.wait = 0.8;
      }
      if (!d.count) {
        this.revision++;
        items.splice(i, 1);
        const index = all.indexOf(d);
        all[index] = all[all.length - 1];
        all.pop();
      }
    }
  }
}
