import { emptyGear, readGear, type Gear } from "@/game/gear";
import { BLOCKS, MONSTER_KINDS, type BlockId, type Soul } from "@/game/content";

export const SAVE_KEY = "nascente-save-v1";

export type Save = {
  v: 1;
  seed: number;
  soul: Soul;
  level: number;
  xp: number;
  hp: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  cam: number;
  bag: number[];
  placed: { k: number; t: number }[];
  carved: number[];
  threat: number[];
  kills: number;
  deaths: number;
  gear: Gear;
};

export function emptyBag(): number[] {
  const bag = BLOCKS.map(() => 0);
  bag[0] = 24;
  bag[1] = 16;
  bag[2] = 12;
  return bag;
}

export function emptyThreat(): number[] {
  return MONSTER_KINDS.map((_, i) => (i % 3 === 0 ? 2 : 0));
}

export function loadSave(): Save | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Save;
    if (!data || data.v !== 1 || !data.soul || !Array.isArray(data.soul.skills)) return null;
    if (data.bag.length !== BLOCKS.length) data.bag = emptyBag();
    if (data.threat.length !== MONSTER_KINDS.length) data.threat = emptyThreat();
    data.gear = readGear(data.gear);
    return data;
  } catch {
    return null;
  }
}

export function writeSave(save: Save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    /* quota — the world still runs */
  }
}

export function freshSave(seed: number, soul: Soul, x: number, y: number, z: number): Save {
  return {
    v: 1,
    seed,
    soul,
    level: 1,
    xp: 0,
    hp: 9999,
    x,
    y,
    z,
    yaw: 0,
    cam: 0,
    bag: emptyBag(),
    placed: [],
    carved: [],
    threat: emptyThreat(),
    kills: 0,
    deaths: 0,
    gear: emptyGear(),
  };
}

export function blockIdAt(index: number): BlockId {
  return BLOCKS[index]?.id ?? "terra";
}
