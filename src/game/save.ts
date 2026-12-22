import { MONSTER_KINDS, OLD_KINDS } from "@/game/bestiary";
import { emptyGear, leaveWorld, readGear, type Gear } from "@/game/gear";
import { CLASSES } from "@/game/classes";
import { SPAWN_X, SPAWN_Y, SPAWN_Z, WORLD_VERSION } from "@/game/world";
import { BLOCKS, mendSoul, type BlockId, type Soul } from "@/game/content";

export const SAVE_KEY = "nascente-save-v1";

export type Save = {
  v: 1;
  seed: number;
  /** Versão do mapa em que as posições e as obras foram gravadas. */
  map?: number;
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
  /** Bosses vencidos: quantas vezes e quando foi a última. */
  bosses?: Record<string, { n: number; at: number }>;
  gear: Gear;
  /** Save de antes das classes: a pessoa ainda não escolheu a dela. Não vai para o disco. */
  unborn?: boolean;
};

export function emptyBag(): number[] {
  const bag = BLOCKS.map(() => 0);
  bag[0] = 24;
  bag[1] = 16;
  bag[2] = 12;
  return bag;
}

export function emptyThreat(): number[] {
  return MONSTER_KINDS.map(() => 0);
}

export function loadSave(): Save | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Save;
    if (!data || data.v !== 1 || !data.soul) return null;
    const soul = mendSoul(data.soul);
    if (!soul) return null;
    data.unborn = !CLASSES.some((c) => c.id === (data.soul as Partial<Soul>).cls);
    data.soul = soul;
    if (data.bag.length !== BLOCKS.length) data.bag = emptyBag();
    if (data.threat.length !== MONSTER_KINDS.length) {
      // Save de antes de cada bioma ter os próprios monstros: leva a ameaça das doze espécies antigas.
      const old = data.threat;
      data.threat = emptyThreat();
      // Espécie nova entra sempre no fim: quem já estava mantém o lugar.
      if (old.length >= 56) data.threat.forEach((_, i) => (data.threat[i] = old[i] ?? 0));
      else if (old.length === OLD_KINDS.length) OLD_KINDS.forEach((k, i) => (data.threat[MONSTER_KINDS.indexOf(k)] = old[i]));
    }
    // Quem jogava antes da mineração recebe o material da primeira picareta, como quem nasce agora.
    if (!data.gear) emptyBag().forEach((n, i) => (data.bag[i] = Math.max(data.bag[i], n)));
    data.gear = readGear(data.gear);
    if (data.map !== WORLD_VERSION) {
      // O mapa cresceu: a alma continua, as obras antigas voltam para a mochila.
      for (const p of data.placed ?? []) if (data.bag[p.t] !== undefined) data.bag[p.t] = Math.min(200, data.bag[p.t] + 1);
      data.placed = [];
      data.carved = [];
      data.x = SPAWN_X;
      data.y = SPAWN_Y;
      data.z = SPAWN_Z;
      leaveWorld(data);
      data.map = WORLD_VERSION;
    }
    return data;
  } catch {
    return null;
  }
}

export function writeSave(save: Save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...save, unborn: undefined }));
  } catch {
    /* quota — the world still runs */
  }
}

export function freshSave(seed: number, soul: Soul, x: number, y: number, z: number): Save {
  return {
    v: 1,
    map: WORLD_VERSION,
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
