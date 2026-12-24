import { MONSTER_KINDS, OLD_KINDS, type Rank } from "@/game/bestiary";
import type { BiomeId } from "@/game/content";
import { emptyGear, leaveWorld, readGear, type Gear } from "@/game/gear";
import { CLASSES } from "@/game/classes";
import type { Portal } from "@/game/portals";
import { SPAWN_X, SPAWN_Y, SPAWN_Z, WORLD_VERSION, rekey } from "@/game/world";
import { BLOCKS, mendSoul, type BlockId, type Soul } from "@/game/content";

export const SAVE_KEY = "nascente-save-v1";

export type Save = {
  victories?: BiomeId[];
  lessons?: Partial<Record<BiomeId, number>>;
  trophies?: number;
  bell?: boolean;
  rivals?: Partial<Record<BiomeId, { kind: string; name: string; x: number; z: number; rank: Rank; level: number }>>;
  threatByKind?: Record<string, number>;
  v: 1;
  seed: number;
  /** Seleção de estruturas por mundo. Ausência mantém o terreno dos saves anteriores. */
  landmarks?: boolean;
  dispatch?: import("@/game/crossroads").Dispatch;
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
  /** Buracos cavados onde a água entrou. */
  flooded?: number[];
  /** Água despejada pelo jogador: a célula de cada nascente. */
  springs?: number[];
  /** Portais de obsidiana, na ordem em que foram erguidos. */
  portals?: Portal[];
  /** Hora do mundo (0 a 24) e dias passados, que dão a fase da lua. */
  clock?: { hour: number; day: number };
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
    const parsed = JSON.parse(raw);
    if (!parsed || ![1,2].includes(parsed.v) || !parsed.soul) return null;
    if (parsed.v === 2) {
      // The 112-block edition used species IDs and incompatible cell coordinates.
      if (!Array.isArray(parsed.soul.skills) || !parsed.threat || Array.isArray(parsed.threat)) return null;
      if (!localStorage.getItem("nascente-backup-combate-v2")) localStorage.setItem("nascente-backup-combate-v2", raw);
      parsed.v = 1;
      parsed.landmarks = true;
      parsed.threatByKind = parsed.threat;
      parsed.threatByKind.viuvaLago = parsed.threat.viuva ?? 0;
      delete parsed.threatByKind.viuva;
      parsed.threat = emptyThreat();
      parsed.lessons = parsed.lesson ? { floresta: 1 } : {};
      for (const entry of Object.values(parsed.rivals ?? {}) as {kind:string;level?: number}[]) {
        if (entry.kind === "viuva") entry.kind = "viuvaLago";
        entry.level ??= 1;
      }
    }
    const data = parsed as Save;
    joinEdits(data);
    const soul = mendSoul(data.soul);
    if (!soul) return null;
    data.unborn = !CLASSES.some((c) => c.id === (data.soul as Partial<Soul>).cls);
    data.soul = soul;
    // Bloco novo entra no fim da lista: a mochila antiga só cresce.
    data.bag = BLOCKS.map((_, i) => data.bag[i] ?? 0);
    if (data.threatByKind) data.threat = MONSTER_KINDS.map(k => data.threatByKind?.[k] ?? 0);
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
    if (data.map === 3) {
      // O continente é o mesmo; só o número de cada célula mudou para o mundo não ter fim.
      for (const p of data.placed ?? []) p.k = rekey(p.k);
      data.carved = (data.carved ?? []).map(rekey);
      data.gear.veins = data.gear.veins.map(([id, at]) => [rekey(id), at]);
      data.gear.trees = data.gear.trees.map(([id, at, x, z]) => [rekey(id), at, x, z]);
      data.map = WORLD_VERSION;
    }
    if (data.map !== WORLD_VERSION) {
      // O mapa cresceu: a alma continua, as obras antigas voltam para a mochila.
      for (const p of data.placed ?? []) if (data.bag[p.t] !== undefined) data.bag[p.t] += 1;
      data.placed = [];
      data.carved = [];
      data.flooded = [];
      data.springs = [];
      data.portals = [];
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

const EDITS_KEY = "nascente-obras-v1";
type Edits = { seed: number; placed: number[]; carved: number[]; flooded: number[] };

/** `built`: houve obra desde a última vez. As obras moram numa chave à parte, que pesa mais. */
export function writeSave(save: Save, built = true) {
  const { placed, carved, flooded = [] } = save;
  try {
    save.threatByKind = Object.fromEntries(MONSTER_KINDS.map((kind, i) => [kind, save.threat[i] ?? 0]));
    const slim = { ...save, unborn: undefined, placed: [], carved: [], flooded: [], apart: true };
    if (built) {
      const edits: Edits = { seed: save.seed, placed: placed.flatMap((p) => [p.k, p.t]), carved, flooded };
      localStorage.setItem(EDITS_KEY, JSON.stringify(edits));
    }
    localStorage.setItem(SAVE_KEY, JSON.stringify(slim));
    return true;
  } catch {
    return false;
  }
}

/** Traz as obras de volta para o save, se elas foram gravadas à parte. */
function joinEdits(data: Save & { apart?: boolean }) {
  if (!data.apart) return;
  delete data.apart;
  const raw = JSON.parse(localStorage.getItem(EDITS_KEY) ?? "null") as Edits | null;
  if (!raw || raw.seed !== data.seed) return;
  data.placed = [];
  for (let i = 0; i + 1 < raw.placed.length; i += 2) data.placed.push({ k: raw.placed[i], t: raw.placed[i + 1] });
  data.carved = raw.carved;
  data.flooded = raw.flooded;
}

const SEEN_KEY = "nascente-mapa-v1";
/** Quadros do mapa que o save guarda: os vistos por último. */
const SEEN_MAX = 4000;
let seenRef: Set<number> | undefined;
let seenSize = -1;

/** Por onde se andou fora do continente, para o mapa lembrar. */
export function loadSeen(seed: number): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "null") as { seed: number; ids: number[] } | null;
    return raw && raw.seed === seed && Array.isArray(raw.ids) ? raw.ids.filter(Number.isFinite) : [];
  } catch {
    return [];
  }
}

export function saveSeen(seed: number, seen: Set<number>) {
  if (seen === seenRef && seen.size === seenSize) return true;
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify({ seed, ids: [...seen].slice(-SEEN_MAX) }));
    seenRef = seen;
    seenSize = seen.size;
    return true;
  } catch {
    return false;
  }
}

export function freshSave(seed: number, soul: Soul, x: number, y: number, z: number): Save {
  return {
    v: 1,
    map: WORLD_VERSION,
    landmarks: true,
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
