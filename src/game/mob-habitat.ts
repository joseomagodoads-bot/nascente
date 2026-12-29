import { moonlight, skyDaylight } from "@/game/sky-clock";
import { DEFS, M } from "@/game/blocks";
import { MAX_Y, WATER, type World } from "@/game/world";
import type { MonsterDef } from "@/game/bestiary";
import type { Position } from "@/game/hunts/rules";

/** Condições medidas uma vez por tentativa. Não depende de câmera nem de GPU. */
export type Habitat = {
  floor: number;
  room: number;
  sun: number;
  moon: number;
  glow: number;
  water: boolean;
  pool: boolean;
  shore: boolean;
  deep: number;
  slime: boolean;
};

export function daylight(world: Pick<World, "cell"> & Partial<Pick<World, "biomeId">>, at: Position, hour: number): number {
  const veil = world.biomeId?.(at.x, at.z) === "trevas" ? 1 : 0;
  let light = Math.round(15 * skyDaylight(hour, veil));
  if (light === 0) return 0;
  const x = Math.floor(at.x), z = Math.floor(at.z);
  for (let y = Math.floor(at.y) + 1; y < MAX_Y; y++) {
    const m = world.cell(x, y, z);
    if (m === M.AIR || m === M.GLASS) continue;
    if (DEFS[m]?.kind !== "leaf") return 0;
    light = Math.max(0, light - 6);
    if (!light) break;
  }
  return light;
}

/** Luz de lava, cristais e veios junto ao chão. As luminárias do jogador
 * continuam afastando todos os nascimentos pelo raio de proteção do terreno. */
function nearbyLight(world: World, x: number, y: number, z: number) {
  let best = 0;
  for (let dy = -1; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    const steps = Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
    if (steps > 2 || !world.has(x + dx, z + dz)) continue;
    const light = DEFS[world.cell(x + dx, y + dy, z + dz)]?.light;
    if (light) best = Math.max(best, Math.round(Math.max(...light) * 15) - steps * 2);
  }
  return best;
}

export function habitat(world: World, at: Position, hour: number, day: number, inFlow: boolean): Habitat | null {
  const x = Math.floor(at.x), y = Math.floor(at.y), z = Math.floor(at.z);
  if (y < 1 || !world.inBounds(x, y + 1, z) || !world.has(x, z)) return null;
  let room = 0;
  while (room < 12 && y + room < MAX_Y && !world.solid(x, y + room, z)) room++;
  if (room < 2) return null;
  const floor = world.cell(x, y - 1, z);
  const pool = world.isWater(x, y, z) && y === WATER - 1 && !world.isWater(x, y + 1, z);
  if (!pool && !floor) return null;
  const water = pool || inFlow || world.isWater(x, y, z);
  const shore = pool || (Math.abs(y - WATER) <= 2 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) =>
    world.has(x + dx, z + dz) && world.isWater(x + dx, WATER - 1, z + dz)));
  const deep = world.caveAt(x, y + 0.5, z);
  const chunk = Math.imul(x >> 4, 73856093) ^ Math.imul(z >> 4, 19349663) ^ world.seed;
  return {
    floor, room, deep, shore, water, pool, slime: ((chunk ^ (chunk >>> 16)) & 7) === 0,
    sun: deep ? 0 : daylight(world, at, hour),
    moon: moonlight(day, hour),
    glow: nearbyLight(world, x, y, z),
  };
}

const shadow = new Set(["zumbi", "fantasma", "esqueleto", "mumia", "draugr", "morcego", "morcegoGruta"]);
const daywalkers = new Set(["javali", "urso", "abutre", "grifo", "leao", "sapo"]);
const waterborn = new Set(["zumbi", "sapo", "slimeLodo", "serpente", "mosquito"]);
export const canSwim = (kind: string) => waterborn.has(kind);

/** Uma invocação dispensa o sorteio de habitat, nunca a segurança da célula. */
export function safeFloor(def: MonsterDef, floor: number): boolean {
  if (floor === M.LAVA || floor === M.MAGMA) return def.el === "fogo";
  if (floor === M.ICE) return def.biome === "gelo" || !!def.fly;
  if (floor === M.CACTUS || floor === M.LAMP || floor === M.HOLYLAMP || floor === M.GLASS ||
    floor === M.WINDOW || floor === M.DWINDOW) return false;
  if (DEFS[floor]?.kind === "leaf") return !!def.fly;
  return floor !== M.AIR;
}

export function habitatWeight(def: MonsterDef, h: Habitat): number {
  if (Math.max(2, Math.ceil(def.scale * 1.8 + (def.fly ?? 0))) > h.room) return 0;
  if (h.water) {
    if (!h.pool || !canSwim(def.kind)) return 0;
  } else if (!safeFloor(def, h.floor)) return 0;
  const light = Math.max(h.sun, h.glow);
  if (shadow.has(def.kind) && light > 7) return 0;
  if (daywalkers.has(def.kind) && light <= 8) return 0;
  if (def.kind === "slime" || def.kind === "slimeLodo") {
    if (h.slime) return 1.6;
    return light <= 7 ? 1.5 * h.moon : 0;
  }
  if (def.kind === "slimeCristal") return h.slime ? 2.7 : 0.4;
  if (def.kind === "oncaLiquen") return light <= 8 ? 1.6 : 0.75;
  if (def.kind === "bocaCipo") return h.floor === M.MULCH ? 1.55 : 0.4;
  if (def.kind === "tatuLaje") return h.floor === M.BLUE_SLATE ? 1.4 : 0.7;
  if (def.kind === "quebraFalha") return h.floor === M.GRANITE ? 1.9 : 0.8;
  if (def.kind === "vespaVidro") return light >= 9 ? 1.5 : 0.6;
  if (def.kind === "espelhoVivo") return h.floor === M.PRISM || h.glow > 0 ? 1.6 : 0.6;
  if (canSwim(def.kind)) return h.shore ? 2.4 : 0.55;
  if (def.kind === "verme" || def.kind === "escorpiao") return h.floor === M.SAND ? 1.8 : 0.35;
  if (def.kind === "arvore" || def.kind === "planta") return h.floor === M.GRASS || h.floor === M.MUD || h.floor === M.DIRT ? 1 : 0;
  return 1;
}
