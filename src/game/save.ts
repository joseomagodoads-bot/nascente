import { prepareYard, YARD } from "@/game/builder-yard";
import { ROSTER } from "@/game/roster";
import { OWNER_EDITION, developerSoul, isDeveloper } from "@/game/developer";
import { MONSTER_KINDS, OLD_KINDS, type Rank } from "@/game/bestiary";
import type { CoreBiomeId } from "@/game/content";
import { emptyGear, give, leaveWorld, readGear, stow, type Gear } from "@/game/gear";
import { CLASSES, classById } from "@/game/classes";
import { CLASS_GIFTS } from "@/game/class-gifts";
import type { Portal } from "@/game/portals";
import { SPAWN_X, SPAWN_Y, SPAWN_Z, WORLD_VERSION, rekey } from "@/game/world";
import { readHomestead, type Crop, type Burn } from "@/game/homestead";
import { GroundItems, readDrops, type GroundDrop } from "@/game/ground-drops";
import { readUnder, type Under } from "@/game/under";
import { RELIQUARIES, SITES } from "@/game/structures";
import { BLOCKS, blockIndex, mendSoul, type BlockId, type Soul } from "@/game/content";

export const SAVE_KEY = "nascente-save-v1";
export const EDITS_KEY = "nascente-obras-v1";
const DEV_KEYS = { game: "nascente-dev-save-v1", edits: "nascente-dev-obras-v1", seen: "nascente-dev-mapa-v1" };
// Só o carregador privado associa a sessão às chaves de teste. O JSON da
// campanha e os mundos arquivados nunca podem selecionar essas chaves.
const privateWorlds = new WeakSet<Save>();
// Um ensaio é uma sessão descartável. Nem a campanha nem o mundo particular
// recebem alterações, mesmo ao fechar a janela no meio de um ataque.
function startTrial(seed: number, x: number, y: number, z: number): Save {
  if (!OWNER_EDITION) throw Error("Treino indisponível nesta edição.");
  return freshSave(seed, developerSoul(), x, y, z);
}
export const PIT = { x:495.5, y:64, z:619.5 };
const spars = new WeakSet<Save>();
export const isSparring = (save: Save) => OWNER_EDITION && spars.has(save);
export function sparring(band: "leve"|"média"|"pesada" = "leve") {
  if (!OWNER_EDITION) throw Error("Treino indisponível nesta edição.");
  // Mesmo no arquivo do dono, um guerreiro normal para que o teste tenha risco.
  const w = ROSTER.find(c => c.cls === "guerreiro")!;
  const save = freshSave(860304646, {...w,look:{...w.look},dom:"lamina",ranks:["C","C","C","C"]},PIT.x,PIT.y,PIT.z);
  save.clock = {day:1,hour:14.5};
  save.gear.kit.amulet = false;
  for (const id of ["elmo_ferro","peitoral_ferro","grevas_ferro","botas_ferro","escudo_ferro","escudo_cobre","escudo_mitril","peitoral_mitril"] as const) give(save,id,1);
  save.gear.kit.worn = band === "leve" ? {escudo:"escudo_cobre"} :
    band === "média" ? {escudo:"escudo_mitril",peitoral:"peitoral_mitril",grevas:"grevas_ferro"} :
    {escudo:"escudo_ferro",elmo:"elmo_ferro",peitoral:"peitoral_ferro",grevas:"grevas_ferro",botas:"botas_ferro"};
  spars.add(save);
  return save;
}

const choruses = new WeakSet<Save>();
export const isChorusTrial = (save: Save) => OWNER_EDITION && choruses.has(save);
export function chorusTrial(seed: number): Save {
  if (!OWNER_EDITION) throw Error("Ensaio indisponível nesta edição.");
  const save = startTrial(seed, SPAWN_X, SPAWN_Y, SPAWN_Z);
  save.level = 30;
  save.under = { on: true, falls: 1, wins: 0, scenes: 0 };
  choruses.add(save);
  return save;
}
const drills = new WeakSet<Save>();
export const isCorruptionTrial = (save: Save) => OWNER_EDITION && drills.has(save);
export function corruptionTrial() {
  if (!OWNER_EDITION) throw Error("Treino indisponível nesta edição.");
  const save = startTrial(860304646, 626.5, 64, 436.5);
  save.under = { on: true, falls: 1, scenes: 0, wins: 0 };
  save.level = 18;
  drills.add(save);
  return save;
}

const rehearsals = new WeakSet<Save>();
export const isEclipseTrial = (save: Save) => OWNER_EDITION && rehearsals.has(save);
export function eclipseTrial(seed: number, x: number, z: number): Save {
  if (!OWNER_EDITION) throw Error("Treino indisponível nesta edição.");
  const save = startTrial(seed, x, 61, z);
  save.level = 30;
  save.clock = { day: 3, hour: 17.8 };
  rehearsals.add(save);
  return save;
}

// Só objetos criados aqui são visitas. Ler o mesmo JSON do disco não concede acesso.
const visits = new WeakMap<Save, "cidade" | "avesso" | "oficina">();
export const isYard = (save:Save) => OWNER_EDITION && visits.get(save) === "oficina";
export function builderTrial() {
  const save=prepareYard(startTrial(860304646,YARD.x+.5,YARD.y,YARD.z+.5));
  visits.set(save,"oficina");
  return save;
}
export const isCityVisit = (save: Save) => OWNER_EDITION && visits.get(save) === "cidade";
export const isUnderFlight = (save: Save) => OWNER_EDITION && visits.get(save) === "avesso";
const temporary = (save: Save) => OWNER_EDITION && (isSparring(save) || visits.has(save) || isCorruptionTrial(save) || isChorusTrial(save) || isEclipseTrial(save));
export function visitCity(seed: number) {
  if (!OWNER_EDITION) throw Error("Visita indisponível nesta edição.");
  const town = SITES[0];
  const save = startTrial(seed, town.x + .5, town.y + 1, town.z + 51.5);
  save.clock = { day: 1, hour: 14.2 };
  give(save, "b:porta", 2);
  visits.set(save, "cidade");
  return save;
}

/** O desenvolvedor ensaia as manobras com as mesmas asas da campanha. */
export function visitOpenSky() {
  if (!OWNER_EDITION) throw Error("Visita indisponível nesta edição.");
  const town = SITES[0];
  const warrior = ROSTER.find(c => c.cls === "guerreiro")!;
  const soul: Soul = { ...warrior, look: { ...warrior.look }, dom: "lamina", ranks: ["C", "C", "C", "C"] };
  const save = freshSave(860304646, soul, town.x + .5, town.y + 27, town.z + 51.5);
  save.clock = { day: 1, hour: 14.2 };
  save.cam = save.yaw = 0;
  give(save, "asas", 1);
  save.inFlight = true;
  visits.set(save, "cidade");
  return save;
}

/** O rio corta duas encostas de gelo neste trecho. A visita começa sobre a água,
 * com uma rota aberta à frente e espaço para a câmera atrás das asas. */
export function visitUnderFlight() {
  if (!OWNER_EDITION) throw Error("Visita indisponível nesta edição.");
  const save = startTrial(234567, 841.5, 86, 66.5);
  save.level = 18;
  save.yaw = save.cam = -Math.PI / 18;
  save.inFlight = true;
  save.under = { on: true, falls: 1, scenes: 0, wins: 0 };
  visits.set(save, "avesso");
  return save;
}

export function loadDeveloperWorld(seed: number): Save {
  if (!OWNER_EDITION) throw Error("Personagem indisponível nesta edição.");
  const raw = localStorage.getItem(DEV_KEYS.game);
  const edits = localStorage.getItem(DEV_KEYS.edits);
  const soul = developerSoul();
  if (raw === null && edits === null) {
    const fresh = freshSave(seed, soul, SPAWN_X, SPAWN_Y, SPAWN_Z);
    privateWorlds.add(fresh);
    if (!writeSave(fresh)) throw Error("Sem espaço para salvar o mundo privado.");
    return fresh;
  }
  const save = raw && edits && unpackSave(raw, edits);
  if (!save || save.unborn || !Number.isInteger(save.seed))
    throw Error("Mundo privado incompleto. Os dados foram preservados.");
  save.soul = soul;
  privateWorlds.add(save);
  return save;
}

// Permite detectar uma gravação de outra aba mesmo quando a semente é igual.
// As versões ficam apenas na memória e não alteram o formato dos saves antigos.
const versions = new WeakMap<Save, { raw: string; edits: string | null; rewrite: boolean }>();

export type Save = {
  /** Apenas mapas novos geram as ilhas. Uma obra alta antiga não deve ser atravessada. */
  skyIslands?: boolean;
  /** A ausência preserva exatamente a geração anterior, inclusive fora do continente. */
  frontiers?: boolean;
  inFlight?: boolean;
  passage?: import("./voyage").Passage;
  skyChart?: import("./voyage").SkyChart;
  lunarFinds?: string[];
  tempest?: import("./tempest").TempestSave;
  dragonKills?: number;
  boreal?: boolean;
  eclipse?: { wins: number; night: number };

  /** Mundo Invertido: se está lá e o que já aconteceu. */
  under?: Under;
  plumage?: number;
  victories?: CoreBiomeId[];
  lessons?: Partial<Record<CoreBiomeId, number>>;
  trophies?: number;
  bell?: boolean;
  rivals?: Partial<Record<CoreBiomeId, { kind: string; name: string; x: number; z: number; rank: Rank; level: number }>>;
  threatByKind?: Record<string, number>;
  v: 1;
  seed: number;
  /** Seleção de estruturas por mundo. Ausência mantém o terreno dos saves anteriores. */
  landmarks?: boolean;
  dispatch?: import("@/game/crossroads").Dispatch;
  vaults?: (keyof typeof RELIQUARIES)[];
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
  groundDrops?: GroundDrop[];
  /** Espólio das ruínas. A mochila é compartilhada, o chão de cada mundo é independente. */
  underDrops?: GroundDrop[];
  /** Índices da página personalizada, validados pelo motor ao entrar no mundo. */
  hotbar?: number[];
  placed: { k: number; t: number }[];
  doors?: [number, number][];
  carved: number[];
  crops?: Crop[];
  burns?: Burn[];
  /** Buracos cavados onde a água entrou. */
  flooded?: number[];
  /** Água despejada pelo jogador: a célula de cada nascente. */
  springs?: number[];
  vents?: number[];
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
  bag[blockIndex("sementes")] = 3;
  bag[blockIndex("terra_arada")] = 3;
  return bag;
}

export function emptyThreat(): number[] {
  return MONSTER_KINDS.map(() => 0);
}

export function loadSave(): Save | null {
  try {
    return unpackSave(localStorage.getItem(SAVE_KEY), localStorage.getItem(EDITS_KEY));
  } catch {
    return null;
  }
}

/** Valida também cópias arquivadas antes de tocar na partida ativa. */
export function unpackSave(raw: string | null, edits: string | null): Save | null {
  try {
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
    data.groundDrops = readDrops(data.groundDrops);
    if (data.underDrops !== undefined) data.underDrops = readDrops(data.underDrops);
    if (data.under !== undefined) data.under = readUnder(data.under);
    if (data.vaults !== undefined) {
      data.vaults = Array.isArray(data.vaults)
        ? [...new Set(data.vaults.filter((id) => typeof id === "string" && Object.hasOwn(RELIQUARIES, id)))]
        : [];
    }
    const rewrite = !parsed.apart || data.map !== WORLD_VERSION;
    if (!joinEdits(data, edits)) return null;
    const soul = mendSoul(data.soul);
    if (!soul) return null;
    data.unborn = !CLASSES.some((c) => c.id === (data.soul as Partial<Soul>).cls);
    data.soul = soul;
    // Bloco novo entra no fim da lista: a mochila antiga só cresce.
    const starter = emptyBag();
    data.bag = BLOCKS.map((_, i) => data.bag[i] ?? (i >= 46 ? starter[i] : 0));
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
      data.groundDrops = [];
      data.underDrops = [];
      data.crops = [];
      data.burns = [];
      data.placed = [];
      data.doors = [];
      data.carved = [];
      data.flooded = [];
      data.springs = [];
      data.vents = [];
      data.portals = [];
      data.x = SPAWN_X;
      data.y = SPAWN_Y;
      delete data.passage;
      delete data.skyChart;
      data.z = SPAWN_Z;
      leaveWorld(data);
      data.map = WORLD_VERSION;
    }
    readHomestead(data);
    versions.set(data, { raw, edits, rewrite });
    return data;
  } catch {
    return null;
  }
}

type Edits = { seed: number; placed: number[]; doors?: [number, number][]; carved: number[]; flooded: number[] };

/** `built`: houve obra desde a última vez. As obras moram numa chave à parte, que pesa mais. */
export function writeSave(save: Save, built = true) {
  if (temporary(save)) return true;
  try {
    const privateWorld = OWNER_EDITION && privateWorlds.has(save);
    if (privateWorld !== isDeveloper(save.soul)) return false;
    const gameKey = privateWorld ? DEV_KEYS.game : SAVE_KEY;
    const editsKey = privateWorld ? DEV_KEYS.edits : EDITS_KEY;
    const previous = versions.get(save);
    const oldSave = localStorage.getItem(gameKey);
    const oldEdits = localStorage.getItem(editsKey);
    if (previous && (previous.raw !== oldSave || previous.edits !== oldEdits)) return false;

    // Serializa tudo antes de iniciar a gravação. Até um erro de serialização
    // deve deixar as duas partes antigas intactas.
    const threatByKind = Object.fromEntries(MONSTER_KINDS.map((kind, i) => [kind, save.threat[i] ?? 0]));
    const raw = JSON.stringify({ ...save, threatByKind, unborn: undefined, placed: [], doors: undefined, carved: [], flooded: [], apart: true });
    let edits: string;
    if (built || !previous || previous.rewrite || !oldEdits) {
      const { placed, carved, flooded = [] } = save;
      const part: Edits = { seed: save.seed, doors: save.doors, placed: placed.flatMap((p) => [p.k, p.t]), carved, flooded };
      edits = JSON.stringify(part);
    } else edits = oldEdits;
    // Primeiro a parte que mais libera espaço. Se a segunda não couber,
    // restaura só a primeira. A chave que falhou continua intacta.
    const changes = [
      { key: editsKey, before: oldEdits, after: edits },
      { key: gameKey, before: oldSave, after: raw },
    ].filter(part => part.before !== part.after);
    const delta = (part: typeof changes[number]) => part.after.length - (part.before?.length ?? 0);
    changes.sort((a, b) => delta(a) - delta(b));
    const [first, second] = changes;
    if (first) localStorage.setItem(first.key, first.after);
    if (second) {
      try {
        localStorage.setItem(second.key, second.after);
      } catch {
        if (first.before === null) localStorage.removeItem(first.key);
        else localStorage.setItem(first.key, first.before);
        return false;
      }
    }
    save.threatByKind = threatByKind;
    versions.set(save, { raw, edits, rewrite: false });
    return true;
  } catch {
    return false;
  }
}

/** Uma partida com obras separadas nunca deve abrir como um mundo vazio por engano. */
function joinEdits(data: Save & { apart?: boolean }, edits: string | null): boolean {
  if (!data.apart) return true;
  if (edits === null) return false;
  const raw = JSON.parse(edits) as Edits | null;
  if (!raw || raw.seed !== data.seed ||
      !Array.isArray(raw.placed) || raw.placed.length % 2 !== 0 ||
      (raw.doors !== undefined && (!Array.isArray(raw.doors) ||
        !raw.doors.every(d => Array.isArray(d) && d.length === 2 && d.every(Number.isSafeInteger)))) ||
      !Array.isArray(raw.carved) || !raw.carved.every(Number.isSafeInteger) ||
      (raw.flooded !== undefined && (!Array.isArray(raw.flooded) || !raw.flooded.every(Number.isSafeInteger)))) return false;
  delete data.apart;
  data.placed = [];
  for (let i = 0; i < raw.placed.length; i += 2) {
    const k = raw.placed[i];
    const t = raw.placed[i + 1];
    if (!Number.isSafeInteger(k) || !Number.isInteger(t) || t < 0 || t >= BLOCKS.length) return false;
    data.placed.push({ k, t });
  }
  data.doors = raw.doors;
  data.carved = raw.carved;
  data.flooded = raw.flooded ?? [];
  return true;
}

const SEEN_KEY = "nascente-mapa-v1";
/** Quadros do mapa que o save guarda: os vistos por último. */
const SEEN_MAX = 4000;
let seenRef: Set<number> | undefined;
let seenSize = -1;
let seenKey = "";
let seenSeed = -1;

/** Por onde se andou fora do continente, para o mapa lembrar. */
export function loadSeen(seed: number, save?: Save): number[] {
  if (save && temporary(save)) return [];
  try {
    const raw = JSON.parse(localStorage.getItem(OWNER_EDITION && save && privateWorlds.has(save) ? DEV_KEYS.seen : SEEN_KEY) ?? "null") as { seed: number; ids: number[] } | null;
    return raw && raw.seed === seed && Array.isArray(raw.ids) ? raw.ids.filter(Number.isFinite) : [];
  } catch {
    return [];
  }
}

export function saveSeen(seed: number, seen: Set<number>, save?: Save) {
  if (save && temporary(save)) return true;
  const key = OWNER_EDITION && save && privateWorlds.has(save) ? DEV_KEYS.seen : SEEN_KEY;
  if (seen === seenRef && seen.size === seenSize && key === seenKey && seenSeed === seed) return true;
  try {
    localStorage.setItem(key, JSON.stringify({ seed, ids: [...seen].slice(-SEEN_MAX) }));
    seenKey = key;
    seenSeed = seed;
    seenRef = seen;
    seenSize = seen.size;
    return true;
  } catch {
    return false;
  }
}

function packSupplies(save: Save) {
  if (save.soul.developer) return;
  const { weapon } = classById(save.soul.cls);
  for (const [id, amount] of CLASS_GIFTS[weapon].supplies) {
    let left = amount - give(save, id, amount);
    if (left) left -= stow(save.gear, id, left);
    if (left) new GroundItems(save).spawn(id, left, save.x, save.y + 0.4, save.z);
  }
}

/** Uma campanha já iniciada herda a mochila. Só quem ainda não tinha
 * classe recebe o kit ao fazer a escolha, nunca ao carregar o mundo. */
export function chooseSoul(save: Save, soul: Soul): Save {
  const next = { ...save, soul, unborn: false };
  if (save.unborn) {
    // Uma tentativa de trocar o mundo pode falhar. Preserve a cópia anterior.
    next.bag = save.bag.slice();
    next.gear = readGear(save.gear);
    next.groundDrops = save.groundDrops?.slice();
    packSupplies(next);
  }
  const version = versions.get(save);
  if (version) versions.set(next, version);
  return next;
}

export function freshSave(seed: number, soul: Soul, x: number, y: number, z: number): Save {
  const save: Save = {
    v: 1,
    map: WORLD_VERSION,
    landmarks: true,
    skyIslands: true,
    frontiers: true,
    boreal: true,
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
  packSupplies(save);
  return save;
}

export function blockIdAt(index: number): BlockId {
  return BLOCKS[index]?.id ?? "terra";
}
