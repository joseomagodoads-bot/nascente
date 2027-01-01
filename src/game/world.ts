import { isDoor, doorMaterial, doorTop, doorOpen, doorAlongZ, doorRight, swingDoor } from "@/game/door";
import { BOREAL_LAKE, BOREAL_LANDING, BOREAL_OPEN_RADIUS, borealElevation, borealWeight, inBorealLake } from "@/game/boreal-lake";
import { UnderRuins, type RuinKind, type RuinSpot } from "@/game/under-ruins";
import { SKY_ISLANDS, skyPlan, islandHere } from "@/game/sky-islands";
import { Frontiers, LOT as GRID } from "@/game/frontiers";
import { FRONTIER_PLANS } from "@/game/frontier-plans";
import { BIOMES, CORE_BIOMES, isFrontier, type CoreBiomeId, type BiomeId } from "@/game/content";
import { MINERALS } from "@/game/masonry";
import { isDoorSlot, DEFS, M, ORES, ORE_BLOCK, PLACED, type Rgb, type VeinOre } from "@/game/blocks";
import { clamp, fbm, h32, hash01, ridge, rng, smooth, step01 } from "@/game/noise";
import { HUTS, UNDER_NAME, deadGround, deadTint, deadTree, wear, wornPlan } from "@/game/ruins";
import { Blueprint, CARVE, CITY_WALL, DEMON_YARD, HOLY_YARD, HUT_R, LANDMARKS, MINIS, SITES, ruinedHouse, type Site, SMITHY as SMITHY_LOT } from "@/game/structures";

/** Lado do continente central, desenhado à mão: cidade, castelo, covis e fogueira. */
export const WORLD = 1024;
/** Até onde se anda a partir do zero, em cada direção. Dali em diante faltam casas decimais ao aparelho. */
export const LIMIT = 500_000;
export const CHUNK = 16;
export const MAX_Y = 144;
/** Último nível onde cabem blocos. Abaixo dele só há o vazio. */
export const MIN_Y = -224;
/** Rocha abaixo do nível antigo do mar: é o espaço do subsolo. */
export const BASE = 40;
/** Célula do espelho d'água: rio, lago, brejo e mar ficam todos nesta altura. */
export const WATER = BASE + 20;
/** Distância da superfície livre ao topo do último bloco com água. */
export const WATER_GAP = 0.14;
export const SPAWN_X = 512.5;
export const SPAWN_Z = 600.5;
export const SPAWN_Y = BASE + 24;
/** Centro da ferraria de Valdória, em blocos do mundo. */
export const SMITHY = { x: SITES[0].x + SMITHY_LOT.dx, z: SITES[0].z + SMITHY_LOT.dz };
/** Muda quando o mapa muda: saves de outro mapa perdem as obras, não a alma. */
export const WORLD_VERSION = 4;

const B = { floresta: 0, pantano: 1, deserto: 2, gelo: 3, trevas: 4, sagrado: 5, vulcao: 6,
  mata: 7, pedral: 8, prisma: 9, savana: 10, brejoazul: 11, salinas: 12, outono: 13 } as const;

/** Centros de bioma. As construções grandes puxam o próprio bioma. */
const CENTERS: { x: number; z: number; b: number }[] = [
  { x: 512, z: 560, b: B.floresta },
  { x: 512, z: 330, b: B.floresta },
  { x: 510, z: 900, b: B.floresta },
  { x: 300, z: 100, b: B.vulcao },
  { x: 730, z: 100, b: B.gelo },
  { x: 200, z: 770, b: B.pantano },
  { x: 820, z: 790, b: B.deserto },
  ...SITES.map((s) => ({ x: s.x, z: s.z, b: BIOMES.findIndex((b) => b.id === s.biome) })),
];

/** Fora do continente há um centro de bioma em cada casa desta grade. */
const REGION = 320;
/** Biomas possíveis em terra fria, amena e quente. A floresta aparece em todas. */
const CLIMES = [
  [B.gelo, B.gelo, B.floresta, B.sagrado, B.trevas],
  [B.floresta, B.floresta, B.pantano, B.sagrado, B.trevas],
  [B.deserto, B.deserto, B.floresta, B.vulcao, B.pantano],
];

// A camada de terreno e o combate usam os mesmos limites, inclusive no worker.
const OPEN_RADIUS = 22;
const SECRET_RADIUS = 24;
const VOLCANO = { x: 300, z: 100, r: 104 };

/** O gerador e os jatos de enxofre usam a mesma saída, inclusive em coordenadas negativas. */
export const SULFUR_TILE = 10;
export function sulfurSpot(i: number, j: number, seed: number) {
  const key = h32(i, j, seed ^ -904_011_478);
  return { key, x: SULFUR_TILE * i + 2 + key % 6, z: SULFUR_TILE * j + 2 + (key >>> 8) % 6 };
}

const [CITY, KEEP, SHRINE] = SITES;

/** Estradas: ligam a fogueira aos portões da cidade e daí a cada bioma. [x, z, altura] */
const ROADS: [number, number, number][][] = [
  [[SPAWN_X, SPAWN_Z, SPAWN_Y], [CITY.x + 14, CITY.z + 150, BASE + 24], [CITY.x, CITY.z + 107, CITY.y + 1]],
  [[CITY.x - 107, CITY.z, CITY.y + 1], [(CITY.x + KEEP.x) / 2, CITY.z + 46, BASE + 25], [KEEP.x + 20, KEEP.z + 104, BASE + 26], [KEEP.x, KEEP.z + 64, KEEP.y + 1]],
  [[CITY.x + 107, CITY.z, CITY.y + 1], [(CITY.x + SHRINE.x) / 2, CITY.z + 52, BASE + 26], [SHRINE.x, SHRINE.z + 112, BASE + 29], [SHRINE.x, SHRINE.z + 80, SHRINE.y + 1]],
  [[CITY.x, CITY.z - 107, CITY.y + 1], [470, 210, BASE + 25], [330, 226, BASE + 25]],
  [[CITY.x, CITY.z - 107, CITY.y + 1], [580, 220, BASE + 26], [700, 190, BASE + 28]],
  [[SPAWN_X, SPAWN_Z, SPAWN_Y], [430, 700, BASE + 24], [250, 740, BASE + 22]],
  [[SPAWN_X, SPAWN_Z, SPAWN_Y], [600, 700, BASE + 24], [780, 760, BASE + 25]],
];
const ROAD_BOX = ROADS.map((r) => ({
  x0: Math.min(...r.map((p) => p[0])) - 22,
  x1: Math.max(...r.map((p) => p[0])) + 22,
  z0: Math.min(...r.map((p) => p[1])) - 22,
  z1: Math.max(...r.map((p) => p[1])) + 22,
}));

/** Acima desta altura é malha de superfície; abaixo, de caverna. */
export const CAVE_TOP = 50;
/** Piso médio e teto máximo de cada camada, da rasa à funda. */
const LAYERS = [
  { floor: 40, cap: 49 }, { floor: 25, cap: 34 }, { floor: 8, cap: 19 },
  ...Array.from({length: 9}, (_, i) => ({ floor: -16 - 24 * i, cap: -3 - 24 * i })),
];
export const CAVE_NAME = [
  undefined, "Grutas", "Galerias de Prata", "Coração da Terra", "Fendas de Platina",
  "Galerias de Cobalto", "Salões de Quartzo", "Veios de Nítrio", "Mar de Magma",
  "Arcos de Oricalco", "Cofre de Ônix", "Catedral de Magistrel", "Limiar Dourado",
];
export function caveLayer(y: number): number {
  if (y >= CAVE_TOP) return 0;
  for (let k = 1; k < LAYERS.length; k++) if (y >= LAYERS[k].cap + 1) return k;
  return LAYERS.length;
}
/** Rocha predominante e intercalações em cada uma das nove camadas profundas. */
const STRATA = [
  [M.SCHIST, M.GRANITE], [M.GNEISS, M.SCHIST], [M.QUARTZITE, M.GNEISS],
  [M.SCHIST, M.QUARTZITE], [M.BASALT, M.MAGMA], [M.GNEISS, M.QUARTZITE],
  [M.ONYX, M.BASALT], [M.QUARTZITE, M.ONYX], [M.ONYX, M.CORE],
];
/** A ordem coincide com os índices em BIOMES. */
const LOCAL_ORE: VeinOre[] = ["verdita", "brejita", "kheprita", "gelaria", "umbrita", "solarita", "draconita",
  "verdita", "ferro", "solarita", "cobre", "brejita", "prata", "ouro"];
const ORE_ROWS: [VeinOre, number][][] = [
  [["carvao", 34], ["cobre", 28], ["ferro", 28], ["prata", 10], ["estanho", 18], ["zinco", 8]],
  [["ferro", 32], ["prata", 24], ["ouro", 20], ["mitril", 8], ["zinco", 14], ["estanho", 8]],
  [["ouro", 28], ["mitril", 30], ["platina", 20], ["zinco", 10], ["niquel", 13]],
  [["ouro", 22], ["platina", 34], ["mitril", 24], ["cobalto", 8]],
  [["platina", 22], ["cobalto", 38], ["mitril", 18], ["adamante", 8], ["titanio", 12]],
  [["cobalto", 32], ["adamante", 30], ["platina", 14], ["nitrio", 8], ["titanio", 18]],
  [["adamante", 36], ["nitrio", 32], ["cobalto", 18], ["titanio", 14], ["tungstenio", 8]],
  [["cobalto", 20], ["nitrio", 44], ["adamante", 20], ["tungstenio", 14]],
  [["oricalco", 36], ["nitrio", 30], ["adamante", 16], ["tungstenio", 15]],
  [["oricalco", 38], ["nitrio", 24], ["adamante", 18], ["tungstenio", 12]],
  [["magistrel", 32], ["oricalco", 24], ["nitrio", 22]],
  [["magistrel", 40], ["oricalco", 30], ["adamante", 12]],
];
const LINK = 96;
const LINK_OFF = [[26, 26], [74, 40], [40, 76]];
const WELL_R = 6.4;
const TURN = 10;

/** Poço com rampa em espiral que liga a superfície ou uma camada à de baixo. */
type Link = { x: number; z: number; top: number; bot: number };
export type Vein = { id: number; ore: VeinOre; x: number; y: number; z: number };
/** Bolsões da rocha: quantos por pedaço, raio e altura. Fração de `n` vira sorte. */
type Pocket = { m: number; n: number; r: number; lo: number; hi: number; biome?: number };
const POCKETS: Pocket[] = [
  { m: M.GRANITE, n: 1.6, r: 3.6, lo: 20, hi: 100 },
  { m: M.DIORITE, n: 1.4, r: 3.4, lo: 24, hi: 100 },
  { m: M.ANDESITE, n: 1.6, r: 3.6, lo: 12, hi: 90 },
  { m: M.GRAVEL, n: 0.7, r: 2.8, lo: 8, hi: 78 },
  { m: M.DIRT, n: 0.8, r: 2.8, lo: 40, hi: 90 },
  { m: M.MAGMA, n: 0.9, r: 1.9, lo: 2, hi: 17 },
  // Minério: quanto mais raro, mais fundo.
  { m: M.COAL, n: 5, r: 1.7, lo: 34, hi: 110 },
  { m: M.COPPER, n: 3.6, r: 1.6, lo: 30, hi: 86 },
  { m: M.IRON, n: 3.6, r: 1.5, lo: 14, hi: 72 },
  { m: M.SILVER, n: 1.6, r: 1.35, lo: 8, hi: 46 },
  { m: M.GOLDORE, n: 1.3, r: 1.3, lo: 3, hi: 32 },
  { m: M.MITHRIL, n: 0.7, r: 1.2, lo: 3, hi: 24 },
  { m: M.PLATINUM, n: 0.7, r: 1.2, lo: 2, hi: 14 },
  { m: M.FROSTORE, n: 1, r: 1.3, lo: 3, hi: 40, biome: B.gelo },
  { m: M.UMBRITE, n: 1, r: 1.3, lo: 3, hi: 34, biome: B.trevas },
  { m: M.SOLARITE, n: 1, r: 1.3, lo: 3, hi: 34, biome: B.sagrado },
  { m: M.DRACONITE, n: 0.8, r: 1.2, lo: 2, hi: 26, biome: B.vulcao },
  { m: M.VERDITE, n: 1.45, r: 1.6, lo: 13, hi: 45, biome: B.floresta },
  { m: M.BOGORE, n: 1.45, r: 1.6, lo: 9, hi: 43, biome: B.pantano },
  { m: M.SCARAB, n: 1.45, r: 1.6, lo: 9, hi: 43, biome: B.deserto },
  { m: M.HAIL, n: 2.3, r: 3.2, lo: 43, hi: 83, biome: B.gelo },
  { m: M.PUMICE, n: 2.4, r: 3.5, lo: 36, hi: 85, biome: B.vulcao },
  { m: M.TIN, n: 2.6, r: 1.5, lo: 18, hi: 75 },
  { m: M.ZINC, n: 2.1, r: 1.45, lo: 6, hi: 45 },
  { m: M.NICKEL, n: 1.5, r: 1.4, lo: 4, hi: 32 },
];
const LOWER_POCKETS: Pocket[] = [
  { m: M.GRANITE, n: 2.8, r: 3.8, lo: -48, hi: -4 },
  { m: M.QUARTZITE, n: 7, r: 3.8, lo: -193, hi: -24 },
  { m: M.GNEISS, n: 7, r: 4.2, lo: -132, hi: -4 },
  { m: M.ONYX, n: 4.8, r: 3.8, lo: -222, hi: -129 },
  { m: M.MAGMA, n: 3.1, r: 2.3, lo: -150, hi: -62 },
  { m: M.COAL, n: 4.5, r: 2.1, lo: -78, hi: -3 },
  { m: M.IRON, n: 4.8, r: 2.1, lo: -108, hi: -3 },
  { m: M.MITHRIL, n: 3, r: 1.7, lo: -97, hi: -3 },
  { m: M.PLATINUM, n: 5.3, r: 1.8, lo: -66, hi: -2 },
  { m: M.COBALT, n: 6.2, r: 1.85, lo: -130, hi: -12 },
  { m: M.ADAMANT, n: 5.2, r: 1.7, lo: -180, hi: -38 },
  { m: M.NITRIUM, n: 5.4, r: 1.7, lo: -193, hi: -63 },
  { m: M.ORICHALCUM, n: 3.9, r: 1.7, lo: -221, hi: -120 },
  { m: M.MAGISTREL, n: 2.4, r: 1.5, lo: -222, hi: -175 },
  { m: M.INFERNIUM, n: 5.2, r: 1.8, lo: -218, hi: -100, biome: B.vulcao },
  { m: M.TITANIUM, n: 4.6, r: 1.75, lo: -115, hi: -22 },
  { m: M.TUNGSTEN, n: 3.8, r: 1.65, lo: -185, hi: -78 },
];
const ALL_POCKETS = [...POCKETS, ...LOWER_POCKETS];
/** Faixas de concentração em rocha sólida. Os nódulos expostos das cavernas usam a tabela de cada andar. */
export function oreBands(m: number) {
  return ALL_POCKETS.filter((row) => row.m === m);
}
/** Rocha que aceita um bolsão no lugar. */
const ROCKY = new Uint8Array(256);
for (const m of [M.STONE, M.DEEP, M.CORE, M.LIME, M.GLOOMROCK, M.BASALT, M.SANDSTONE, M.GRANITE, M.DIORITE, M.ANDESITE, M.GNEISS, M.QUARTZITE, M.SCHIST, M.ONYX]) ROCKY[m] = 1;

/** Lâmpadas de obra e cogumelos: cada um ilumina, sem sorteio. */
const ALWAYS_LIT = new Uint8Array(256);
for (const m of [M.LAMP, M.GLOW, M.GLOOMCAP, M.GLOWSTONE, M.FURNACE, ...MINERALS.map(s=>s.beacon)]) ALWAYS_LIT[m] = 1;

/** Nascente que cai de uma parede ou do teto de uma caverna. (x, y, z) é a célula de onde a água sai. */
export type Spring = { x: number; y: number; z: number };
const SPRING = 40;

export type SecretLair = { kind: "dragao" | "demonio" | "gelo"; x: number; z: number; r: number };

export type Lair = { biome: CoreBiomeId; x: number; z: number; r: number };

/** Cor do capim em espaço linear, por bioma. */
const GRASS_TINT: Rgb[] = [
  [0.24, 0.39, 0.085],
  [0.2, 0.235, 0.075],
  [0.55, 0.45, 0.17],
  [0.38, 0.47, 0.38],
  [0.24, 0.14, 0.3],
  [0.66, 0.6, 0.22],
  [0.27, 0.18, 0.11],
  [0.12, 0.31, 0.072], [0.19, 0.25, 0.31], [0.19, 0.55, 0.65], [0.61, 0.43, 0.09],
  [0.08, 0.34, 0.3], [0.7, 0.55, 0.43], [0.69, 0.24, 0.035],
];

export type Chunk = {
  cx: number;
  cz: number;
  vox: Uint8Array;
  /** Não gerar nem transferir as galerias profundas até alguém descer. */
  deep?: Uint8Array;
  /** Altura natural do chão (primeira célula de ar). */
  col: Uint8Array;
  bio: Uint8Array;
  low: number;
  high: number;
  /** x, y, z, r, g, b de cada bloco que ilumina. */
  lights: number[];
  /** Índice das fontes, preenchido junto da iluminação. */
  molten?: number[];
};

/** O que muda no mundo por ação do jogador. Serve para manter duas cópias iguais. */
export type Edit = { k: number; t: number; cut: boolean; door?: number } | { tree: number; down: boolean } | { crop: number; planted: boolean };

export type Tree = { x: number; z: number; y: number; kind: number; h: number; r: number; log: number; leaf: number; roll: number };
type Cell = { x: number; y: number; z: number };
type MiniSpot = { x: number; z: number; y: number; r: number; name: string; landmark?: boolean; monument?: boolean; door?: number; kind?: RuinKind; plan: () => Blueprint };

const SPAN = 2 ** 20;
const HALF = SPAN / 2;
const SLICE = SPAN * SPAN;
const WATER_FACES = [1, -1, SPAN, -SPAN, SLICE, -SLICE];

/** Número único de uma célula. Aceita coordenada negativa. */
export function cellKey(x: number, y: number, z: number): number {
  return x + HALF + (z + HALF) * SPAN + y * SPAN * SPAN;
}

/** Desfaz `cellKey`: [x, y, z]. */
export function cellAt(k: number): [number, number, number] {
  const y = Math.floor(k / SLICE);
  const plane = k - y * SLICE;
  return [(plane % SPAN) - HALF, y, Math.floor(plane / SPAN) - HALF];
}

/** Traz para o formato de hoje o número de uma célula gravada quando o mapa tinha borda. */
export function rekey(old: number): number {
  return cellKey(old % WORLD, Math.floor(old / (WORLD * WORLD)), Math.floor(old / WORLD) % WORLD);
}

const LANE = 2 ** 16;

/** Número único de um pedaço (ou de qualquer casa de grade grossa). */
export function chunkId(cx: number, cz: number): number {
  return cx + LANE / 2 + (cz + LANE / 2) * LANE;
}

export function chunkX(id: number): number {
  return (id % LANE) - LANE / 2;
}

export function chunkZ(id: number): number {
  return Math.floor(id / LANE) - LANE / 2;
}

/** Quanto um ponto está para fora do continente central. Negativo = dentro. */
function beyond(x: number, z: number): number {
  return Math.max(-x, -z, x - WORLD + 1, z - WORLD + 1);
}

type Centre = { x: number; z: number; b: number };

export class World {
  readonly seed: number;
  /** Só mapas novos recebem marcos regionais. As obras nos mapas anteriores ficam intactas. */
  readonly useLandmarks: boolean;
  readonly useSky: boolean;
  readonly useFrontiers: boolean;
  readonly useBoreal: boolean;
  private readonly frontier?: Frontiers;
  /** O Mundo Invertido: o mesmo relevo, muito mais velho. Ver `ruins.ts`. */
  readonly ruined: boolean;
  readonly placed = new Map<number, number>();
  /** Materiais das duas metades. Uma porta gerada e aberta não vira propriedade do jogador. */
  private readonly doors = new Map<number, number>();
  readonly carved = new Set<number>();
  private readonly wetCells = new Set<number>();
  private readonly waterDirty = new Set<number>();
  /** Células cavadas ligadas a uma fonte natural, já descontados os bloqueios. */
  get flooded(): ReadonlySet<number> {
    if (this.waterDirty.size) this.updateFlood();
    return this.wetCells;
  }
  readonly lairs: Lair[] = [
    { biome: "floresta", x: 640, z: 640, r: OPEN_RADIUS },
    { biome: "pantano", x: 196, z: 812, r: OPEN_RADIUS },
    { biome: "deserto", x: 868, z: 836, r: OPEN_RADIUS },
    { biome: "gelo", x: 752, z: 160, r: OPEN_RADIUS },
    { biome: "trevas", x: KEEP.x + DEMON_YARD.dx, z: KEEP.z + DEMON_YARD.dz, r: DEMON_YARD.r },
    { biome: "sagrado", x: SHRINE.x + HOLY_YARD.dx, z: SHRINE.z + HOLY_YARD.dz, r: HOLY_YARD.r },
    { biome: "vulcao", x: 318, z: 214, r: OPEN_RADIUS },
  ];
  /** Covis escondidos: cratera do vulcão, abismo das Trevas e cratera da serra. */
  readonly secretLairs: SecretLair[] = [
    { kind: "dragao", x: VOLCANO.x, z: VOLCANO.z, r: SECRET_RADIUS },
    { kind: "demonio", x: 100, z: 470, r: SECRET_RADIUS },
    { kind: "gelo", x: 812, z: 112, r: SECRET_RADIUS },
  ];
  /** Células invisíveis que barram o passo, mas não a câmera. */
  readonly blockers = new Set<number>();
  /** Blocos fixos postos por outros sistemas: cellKey → material. */
  readonly fixed = new Map<number, number>();
  /** Árvores cortadas, pelo id de `treeOf`. */
  readonly felled = new Set<number>();
  /** Só inibe o capim decorativo. A cultura e a colheita ficam na partida. */
  readonly crops = new Set<number>();

  setCrop(k: number, planted: boolean) {
    if (this.crops.has(k) === planted) return;
    if (planted) this.crops.add(k);
    else this.crops.delete(k);
    this.onEdit?.({ crop: k, planted });
  }

  private readonly links = new Map<number, Link | null>();
  private readonly lairY: number[];
  private readonly chunks = new Map<number, Chunk>();
  private last: Chunk | null = null;
  /** Células mexidas em cada pedaço, para gerar sem percorrer as obras do mundo todo. */
  private readonly marks = new Map<number, Set<number>>();
  private readonly regions = new Map<number, Centre[]>();
  /** Sobe a cada bloco posto ou tirado. */
  changes = 0;
  lavaRevision = 0;
  /** Avisa quem mantém outra cópia do mundo. */
  onEdit: ((e: Edit) => void) | null = null;
  private readonly plans = new Map<string, Blueprint>();
  private readonly minis = new Map<number, MiniSpot | null>();

  // Resultado da última chamada de `probe`.
  private pH = 0;
  private pB = 0;
  private pRoad = 99;
  /** Vulcão mais perto do último ponto visto por `climate`. */
  private pVx = VOLCANO.x;
  private pVz = VOLCANO.z;
  private readonly pW: Float32Array;
  private readonly keepW: Float32Array;

  constructor(seed: number, useLandmarks = false, useSky = false, useFrontiers = false, ruined = false, useBoreal = false) {
    this.useBoreal = useBoreal && !ruined;
    this.useFrontiers = useFrontiers;
    if (useFrontiers) this.frontier = new Frontiers(seed);
    this.pW = new Float32Array(useFrontiers ? BIOMES.length : CORE_BIOMES.length);
    this.keepW = new Float32Array(this.pW.length);
    this.useSky = useSky;
    this.ruined = ruined;
    this.seed = seed;
    this.useLandmarks = useLandmarks;
    this.lairY = this.lairs.map((l) => {
      this.climate(l.x, l.z);
      return clamp(Math.floor(this.shape(l.x, l.z)), WATER + 2, BASE + 40);
    });
    // Já aqui: o relevo consulta a vila, e a ordem não pode depender de quem perguntou primeiro.
    if (ruined) this.huts = this.settleHamlet();
  }

  // ---------------------------------------------------------------- relevo

  /** Pesos de bioma num ponto: 1 no miolo, misturado na fronteira. */
  private climate(x: number, z: number) {
    const s = this.seed;
    const wx = x + (fbm(x * 0.011, z * 0.011, s + 3) - 0.5) * 110 + (smooth(x * 0.06, z * 0.06, s + 4) - 0.5) * 14;
    const wz = z + (fbm(x * 0.011, z * 0.011, s + 8) - 0.5) * 110 + (smooth(x * 0.06, z * 0.06, s + 9) - 0.5) * 14;
    const w = this.pW.fill(0);
    const local = this.frontier?.blend(wx, wz, beyond(x, z), w) ?? 1;
    if (local <= 0) {
      let top = CORE_BIOMES.length;
      for (let i = top + 1; i < w.length; i++) if (w[i] > w[top]) top = i;
      this.pB = top;
      return;
    }
    let best = 1e9;
    let hot = 1e9;
    const centres = this.centres(x, z);
    for (const c of centres) best = Math.min(best, Math.hypot(wx - c.x, wz - c.z));
    for (const c of centres) {
      const at = Math.hypot(wx - c.x, wz - c.z);
      const d = at - best;
      if (d < 44) w[c.b] = Math.max(w[c.b], (1 - d / 44) ** 2);
      if (c.b === B.vulcao && at < hot) {
        hot = at;
        this.pVx = c.x;
        this.pVz = c.z;
      }
    }
    if (beyond(x, z) < 0) for (const site of SITES) {
      const near = 1 - step01(site.flat + 4, site.flat + 40, Math.hypot(x - site.x, z - site.z));
      if (near <= 0) continue;
      const own = BIOMES.findIndex((b) => b.id === site.biome);
      for (let i = 0; i < CORE_BIOMES.length; i++) w[i] *= i === own ? 1 : 1 - near;
      w[own] = Math.max(w[own], near);
    }
    let sum = 0;
    let top = 0;
    for (let i = 0; i < CORE_BIOMES.length; i++) {
      sum += w[i];
      if (w[i] > w[top]) top = i;
    }
    for (let i = 0; i < CORE_BIOMES.length; i++) w[i] = (w[i] / sum) * local;
    if (local < 1) for (let i = CORE_BIOMES.length; i < w.length; i++) if (w[i] > w[top]) top = i;
    this.pB = top;
  }

  /** Centros de bioma que podem mandar neste ponto. */
  private centres(x: number, z: number): Centre[] {
    const gx = Math.floor(x / REGION);
    const gz = Math.floor(z / REGION);
    const key = chunkId(gx, gz);
    const seen = this.regions.get(key);
    if (seen) return seen;
    const all: Centre[] = [...CENTERS];
    for (let j = gz - 2; j <= gz + 2; j++) for (let i = gx - 2; i <= gx + 2; i++) {
      const c = this.centreIn(i, j);
      if (c) all.push(c);
    }
    // A fronteira ondula até 62 blocos: conta a casa com essa folga.
    const x0 = gx * REGION - 62;
    const z0 = gz * REGION - 62;
    const x1 = x0 + REGION + 124;
    const z1 = z0 + REGION + 124;
    const most = Math.min(...all.map((c) => Math.hypot(Math.max(c.x - x0, x1 - c.x), Math.max(c.z - z0, z1 - c.z))));
    const out = all.filter((c) => Math.hypot(Math.max(0, x0 - c.x, c.x - x1), Math.max(0, z0 - c.z, c.z - z1)) <= most + 44);
    this.regions.set(key, out);
    return out;
  }

  /** O centro de bioma sorteado para uma casa fora do continente. */
  private centreIn(i: number, j: number): Centre | null {
    const s = this.seed;
    const x = Math.floor((i + 0.2 + hash01(i, j, s + 401) * 0.6) * REGION);
    const z = Math.floor((j + 0.2 + hash01(i, j, s + 402) * 0.6) * REGION);
    if (beyond(x, z) < 160) return null;
    const warm = smooth(i * 0.45 + 0.3, j * 0.45 + 0.7, s + 403);
    const pool = CLIMES[warm < 0.4 ? 0 : warm < 0.6 ? 1 : 2];
    return { x, z, b: pool[Math.floor(hash01(i, j, s + 404) * pool.length)] };
  }

  /** Relevo próprio de cada bioma, já misturado. Usa os pesos de `climate`. */
  private shape(x: number, z: number): number {
    const s = this.seed;
    const w = this.pW;
    let h = 0;
    const n = fbm(x * 0.018, z * 0.018, s);
    if (w[0]) h += w[0] * (18.5 + n * 11 + step01(0.6, 0.85, smooth(x * 0.009, z * 0.009, s + 60)) * 13 + smooth(x * 0.09, z * 0.09, s + 6) * 1.4);
    if (w[1]) h += w[1] * (17.4 + smooth(x * 0.075, z * 0.075, s + 12) * 4.6 + n * 2);
    if (w[2]) {
      const dune = ridge(x * 0.022 + z * 0.008, z * 0.013, s + 20);
      const mesa = step01(0.63, 0.68, smooth(x * 0.017, z * 0.017, s + 25));
      h += w[2] * (21.5 + dune * 9 + mesa * (11 + smooth(x * 0.1, z * 0.1, s + 26) * 3));
    }
    if (w[3]) h += w[3] * (20 + ridge(x * 0.0115, z * 0.0115, s + 30) * 40 + n * 5);
    if (w[4]) h += w[4] * (20 + ridge(x * 0.02, z * 0.02, s + 40) * 17 + n * 5);
    if (w[5]) {
      const t = 22 + fbm(x * 0.015, z * 0.015, s + 50) * 24;
      const step = Math.floor(t / 5) * 5;
      h += w[5] * (step + step01(0.62, 1, (t - step) / 5) * 5);
    }
    if (w[6]) {
      const d = Math.hypot(x - this.pVx, z - this.pVz);
      const cone = Math.max(0, 1 - d / VOLCANO.r) ** 1.5 * 56;
      const y = 21 + ridge(x * 0.024, z * 0.024, s + 45) * 9 + cone;
      h += w[6] * (d < 26 ? Math.min(y, 56 + step01(17, 26, d) * 14) : y);
    }
    if (w[B.mata]) h += w[B.mata] * (22 + 10 * n + smooth(x * 0.007, z * 0.007, s + 811) * 7);
    if (w[B.pedral]) {
      const spine = ridge(x * 0.014 + z * 0.008, z * 0.011, s + 812);
      const shelf = smooth(x * 0.017, z * 0.017, s + 813);
      h += w[B.pedral] * (23 + 19 * spine + 8 * step01(0.49, 0.62, shelf) + 5 * n);
    }
    if (w[B.prisma]) h += w[B.prisma] * (24 + 6 * n + 16 * ridge(x * 0.009, z * 0.009, s + 814));
    if (w[B.savana]) h += w[B.savana] * (22 + 6 * n + 10 * smooth(x * 0.005, z * 0.005, s + 815));
    if (w[B.brejoazul]) h += w[B.brejoazul] * (17 + 2 * n + 5 * smooth(x * 0.053, z * 0.053, s + 816));
    if (w[B.salinas]) h += w[B.salinas] * (18.6 + n + 3 * step01(0.31, 0.53, smooth(x * 0.014, z * 0.014, s + 817)));
    if (w[B.outono]) h += w[B.outono] * (21 + 7 * n + 16 * fbm(x * 0.007, z * 0.007, s + 818));
    // Longe do continente há lagos largos e fundos.
    const out = beyond(x, z);
    if (out > 40 && w[6] < 0.5) {
      const sea = (1 - step01(0.31, 0.4, fbm(x * 0.0026, z * 0.0026, s + 95))) * step01(40, 170, out);
      if (sea > 0) h += (7 + n * 5 - h) * sea;
    }
    // Rios que cortam o mapa.
    if (w[2] < 0.6 && w[6] < 0.5) {
      const r = Math.abs(fbm(x * 0.0042, z * 0.0042, s + 71) - 0.5);
      if (r < 0.05) {
        h = Math.min(h, 24 + step01(0.022, 0.05, r) * 30);
        h += (15.5 - h) * (1 - step01(0.008, 0.024, r));
      }
    }
    return h + BASE;
  }

  /** Recorta uma enseada de terra firme ao redor de uma eventual cidade da fronteira. */
  private lakeWeight(x: number, z: number) {
    const weight = borealWeight(x, z);
    if (!weight || !this.frontier) return weight;
    const city = this.frontier.nearby(x, z);
    return city.id ? weight * step01(78, 128, Math.hypot(x - city.x, z - city.z)) : weight;
  }

  /** Altura final do terreno em (x, z), com estrada, clareira e mar. */
  private probe(x: number, z: number) {
    const lake = this.useBoreal ? this.lakeWeight(x, z) : 0;
    if (lake === 1) {
      // Sem construções ou poços sobre o espelho. Dispensa o relevo comum
      // também no horizonte, onde milhares de pontos são consultados.
      this.pW.fill(0);
      this.pW[B.gelo] = 1;
      this.pB = B.gelo;
      this.pRoad = 99;
      this.pH = WATER + Math.floor(borealElevation(x, z, this.seed));
      return;
    }
    this.climate(x, z);
    let h = this.shape(x, z);
    const wild = beyond(x, z) > 60;
    const flat = (cx: number, cz: number, r0: number, r1: number, y: number) => {
      const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
      if (d < r1) h = y + 0.5 + (h - y - 0.5) * step01(r0, r1, d);
    };
    for (const m of this.minisNear(x, z)) {
      if (m.monument) flat(m.x + 0.5, m.z + 0.5, m.r + 5, m.r + 21, m.y);
      else flat(m.x, m.z, m.r + 1, m.r + 9, m.y);
    }
    this.pRoad = wild ? 99 : this.roadAt(x, z);
    if (this.pRoad < 16) h = this.roadY + 0.5 + (h - this.roadY - 0.5) * step01(3, 16, this.pRoad);
    if (!wild) {
      const peak = this.secretLairs[0];
      flat(peak.x, peak.z, peak.r + 2, peak.r + 12, BASE + 56);
    }
    if (!wild) for (let i = 1; i < 3; i++) {
      // Cratera com borda alta: por fora só se vê um morro.
      const l = this.secretLairs[i];
      const d = Math.hypot(x + 0.5 - l.x, z + 0.5 - l.z);
      if (d >= 56) continue;
      const rim = BASE + 41;
      h += (rim - h) * (1 - step01(37, 56, d));
      const floor = l.r + 2;
      if (d < 37) h = WATER + 4.5 + (rim - WATER - 4.5) * clamp((d - floor) / (37 - floor), 0, 1);
    }
    for (const l of this.linksNear(0, x, z)) flat(l.x + 0.5, l.z + 0.5, 11, 24, l.top);
    if (!wild) {
      // As bordas das crateras e as estradas não podem inclinar um campo de batalha.
      for (let i = 0; i < this.lairs.length; i++) {
        const l = this.lairs[i];
        if (l.biome === "trevas") continue;
        const y = l.biome === "sagrado" ? SHRINE.y + 1 : this.lairY[i];
        flat(l.x, l.z, l.r + 2, l.r + 12, y);
      }
      flat(SPAWN_X, SPAWN_Z, 13, 34, SPAWN_Y);
      for (const site of SITES) flat(site.x, site.z, site.flat, site.flat + 34, site.y + 1);
      const city = Math.hypot(x - CITY.x, z - CITY.z);
      if (city > CITY_WALL + 1.5 && city < CITY_WALL + 10) h = BASE + 15.5;
    }
    if (lake > 0) {
      if (lake >= 0.5) this.pB = B.gelo;
      for (let i = 0; i < this.pW.length; i++) this.pW[i] *= 1 - lake;
      this.pW[B.gelo] += lake;
      h += (WATER + borealElevation(x, z, this.seed) - h) * lake;
    }
    // Só o lago profundo ocupa o espaço das três primeiras galerias.
    this.pH = clamp(Math.floor(h), lake > 0 ? 1 : CAVE_TOP + 2, MAX_Y - 26);
  }

  private roadY = 0;
  private roadAt(x: number, z: number): number {
    let best = 99;
    for (let i = 0; i < ROADS.length; i++) {
      const box = ROAD_BOX[i];
      if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) continue;
      const bend = (smooth(x * 0.03, z * 0.03, this.seed + 80) - 0.5) * 14;
      const line = ROADS[i];
      for (let k = 0; k + 1 < line.length; k++) {
        const [ax, az, ay] = line[k];
        const [bx, bz, by] = line[k + 1];
        const dx = bx - ax;
        const dz = bz - az;
        const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
        const ends = Math.min(1, Math.min(Math.hypot(x - line[0][0], z - line[0][1]), Math.hypot(x - line[line.length - 1][0], z - line[line.length - 1][1])) / 30);
        const d = Math.hypot(x + bend * ends - ax - dx * t, z + bend * ends * 0.6 - az - dz * t);
        if (d < best) {
          best = d;
          this.roadY = Math.round(ay + (by - ay) * t);
        }
      }
    }
    return best;
  }

  /** Altura natural sem gerar o pedaço do mundo. Serve ao horizonte e ao mapa. */
  heightAt(x: number, z: number): number {
    this.probe(x, z);
    return this.pH;
  }

  /** Material do topo e do que vem logo abaixo, para a última `probe`. */
  private surface(x: number, z: number, h: number, drop: number, out: [number, number, number]) {
    const s = this.seed;
    // Pontilha a fronteira entre biomas em vez de cortar reto.
    let b = this.pB;
    const pick = hash01(x, z, s + 15);
    let acc = 0;
    for (let i = 0; i < this.pW.length; i++) {
      acc += this.pW[i];
      if (pick < acc) {
        b = i;
        break;
      }
    }
    const steep = drop >= 3;
    const patch = smooth(x * 0.11, z * 0.11, s + 33);
    if (this.useBoreal && this.pB === B.gelo && inBorealLake(x, z)) {
      // A pedra escura marca o leito. O azul do gelo se prolonga pelos
      // flancos e, à noite, quatro cristais marcam o ponto de chegada.
      const dx = Math.abs(x - BOREAL_LANDING.x), dz = Math.abs(z - BOREAL_LANDING.z);
      const light = (dx === 5 && dz === 0) || (dx === 0 && dz === 4);
      out[0] = light ? M.GLOWSTONE : h < WATER - 8 ? (patch < 0.3 ? M.HAIL : M.BLUE_SLATE)
        : h > WATER + 2 && !steep ? M.SNOW : M.ICE;
      out[1] = h < WATER - 8 ? M.SLATE : M.HAIL;
      out[2] = h < WATER - 8 ? M.DEEP : M.ICE;
      return;
    }
    if (b === B.floresta) {
      out[0] = steep ? M.STONE : h <= WATER + 1 ? M.SAND : patch > 0.86 ? M.DIRT : M.GRASS;
      if (out[0] === M.GRASS && patch < 0.19) out[0] = M.PODZOL;
      out[1] = h <= WATER + 1 ? M.SAND : patch > 0.68 ? M.REDDIRT : patch < 0.35 ? M.LOAM : M.DIRT;
      out[2] = M.STONE;
      const d = Math.hypot(x - CITY.x, z - CITY.z);
      if (d > 122 && d < 190 && !steep && h > WATER + 1 && this.farm(x, z)) out[0] = M.SOIL;
    } else if (b === B.pantano) {
      out[0] = h <= WATER || patch > 0.55 ? M.MUD : M.GRASS;
      if (out[0] === M.MUD && patch > 0.69) out[0] = M.PEAT;
      out[1] = patch > 0.45 ? M.PEAT : M.MUD;
      out[2] = M.STONE;
    } else if (b === B.deserto) {
      const dune = smooth(x * 0.033, z * 0.033, s + 121);
      out[0] = out[1] = steep ? M.SANDSTONE : dune > 0.64 ? M.REDSAND : dune < 0.26 ? M.WHITESAND : M.SAND;
      out[2] = M.SANDSTONE;
    } else if (b === B.gelo) {
      out[0] = steep ? M.STONE : M.SNOW;
      out[1] = patch < 0.32 ? M.HAIL : M.STONE;
      out[2] = M.STONE;
    } else if (b === B.trevas) {
      out[0] = steep ? M.GLOOMROCK : patch > 0.66 ? M.GRASS : M.GLOOM;
      out[1] = patch > 0.51 ? M.PODZOL : M.GLOOM;
      out[2] = M.GLOOMROCK;
    } else if (b === B.sagrado) {
      out[0] = steep ? M.LIME : h <= WATER + 1 ? M.LIME : M.HOLY;
      if (h <= WATER + 1 && !steep) out[0] = M.WHITESAND;
      out[1] = M.LIME;
      out[2] = M.LIME;
    } else if (b === B.mata) {
      out[0] = steep ? M.STONE : patch < 0.22 ? M.MOSS : patch > 0.79 ? M.PODZOL : M.MULCH;
      out[1] = M.LOAM;
      out[2] = M.STONE;
    } else if (b === B.pedral) {
      out[0] = patch < 0.22 ? M.GRANITE : patch > 0.77 ? M.ANDESITE : M.BLUE_SLATE;
      out[1] = steep ? M.GNEISS : M.SLATE;
      out[2] = M.STONE;
    } else if (b === B.prisma) {
      out[0] = patch < 0.19 ? M.QUARTZITE : M.PRISM;
      out[1] = M.QUARTZITE;
      out[2] = M.GNEISS;
    } else if (b === B.savana) {
      out[0] = steep ? M.SANDSTONE : patch < 0.3 ? M.GRASS : M.OCHRE;
      out[1] = M.REDDIRT;
      out[2] = M.SANDSTONE;
    } else if (b === B.brejoazul) {
      out[0] = patch < 0.21 ? M.MUD : M.BLUE_PEAT;
      out[1] = M.PEAT;
      out[2] = M.STONE;
    } else if (b === B.salinas) {
      out[0] = patch < 0.24 ? M.WHITESAND : M.SALT;
      out[1] = M.SALT;
      out[2] = M.LIME;
    } else if (b === B.outono) {
      out[0] = patch > 0.76 ? M.AMBER : patch < 0.23 ? M.REDDIRT : M.PODZOL;
      out[1] = patch > 0.68 ? M.AMBER : M.LOAM;
      out[2] = M.STONE;
    } else {
      const d = Math.hypot(x - this.pVx, z - this.pVz);
      const vein = Math.abs(fbm(x * 0.035, z * 0.035, s + 47) - 0.5);
      out[0] = (d > 14.6 && d < 17) || (d >= 17 &&  vein < 0.011 && this.pRoad > 5) ? M.LAVA : steep || patch > 0.6 ? M.BASALT : M.ASH;
      if (out[0] === M.ASH && (patch < 0.27 || h <= WATER + 1)) {
        // Não soterre com areia negra os respiradouros de enxofre das partidas anteriores.
        const vent = sulfurSpot(Math.floor(x / SULFUR_TILE), Math.floor(z / SULFUR_TILE), s);
        if (x !== vent.x || z !== vent.z) out[0] = M.BLACKSAND;
      }
      out[1] = patch > 0.57 ? M.PUMICE : M.BASALT;
      out[2] = M.BASALT;
    }
    // Leito de rio e lago: manchas de cascalho e de argila.
    if (h < WATER && b !== B.vulcao && b !== B.gelo && b !== B.prisma && b !== B.pedral && b !== B.salinas) {
      const bed = smooth(x * 0.075, z * 0.075, s + 37);
      if (bed > 0.66) out[0] = M.GRAVEL;
      else if (bed < 0.3) out[0] = out[1] = M.RIVERCLAY;
    }
    if (h > BASE + 47 && b < B.vulcao && !steep) out[0] = M.SNOW;
    const edge = 2.3 + smooth(x * 0.4, z * 0.4, s + 34) * 1.2;
    if (this.pRoad < edge && h > WATER) out[0] = M.PATH;
    if (beyond(x, z) <= 0) this.arenaFloor(x + 0.5, z + 0.5, out);
    if (this.ruined) out[0] = deadGround(out[0], x, z, s);
  }

  /** Lajes no mesmo nível do solo. Oito portas na orla, quatro cortes na pista
   * interna. A lava da cratera fica fora do combate e deixa dois acessos. */
  private arenaFloor(x: number, z: number, out: [number, number, number]) {
    const paint = (l: Lair | SecretLair, stone: number) => {
      const a = Math.abs(x - l.x), b = Math.abs(z - l.z);
      const d = Math.hypot(a, b);
      const axis = Math.min(a, b);
      if (d > l.r + 1) {
        if ("kind" in l && l.kind === "dragao" && d < l.r + 3.5 && axis > 2) out[0] = M.LAVA;
        return;
      }
      if (out[0] === M.LAVA || out[0] === M.MAGMA) out[0] = M.BASALT;
      if ((d > l.r - 1 && axis > 2 && Math.abs(a - b) > 2) ||
          (Math.abs(d - l.r * 0.58) < 0.52 && axis > 1) ||
          (d > l.r - 5 && axis < 1) || Math.abs(a + b - 3) < 0.5) out[0] = stone;
    };
    for (const l of this.lairs) {
      if (Math.abs(x - l.x) > l.r + 1 || Math.abs(z - l.z) > l.r + 1) continue;
      if (l.biome === "sagrado" || l.biome === "trevas") return;
      paint(l, l.biome === "floresta" ? M.MOSSBRICK : l.biome === "pantano" ? M.SLATEBRICK
        : l.biome === "gelo" ? M.HAIL : l.biome === "deserto" ? M.SANDBRICK : M.OBSIDIAN);
      return;
    }
    for (const l of this.secretLairs) {
      if (Math.abs(x - l.x) > l.r + 4 || Math.abs(z - l.z) > l.r + 4) continue;
      paint(l, l.kind === "gelo" ? M.HAIL : l.kind === "demonio" ? M.DBRICK : M.OBSIDIAN);
      return;
    }
  }

  private farm(x: number, z: number): boolean {
    const fx = Math.floor(x / 20);
    const fz = Math.floor(z / 15);
    const mx = x - fx * 20;
    const mz = z - fz * 15;
    return mx > 1 && mz > 1 && this.pRoad > 6 && hash01(fx, fz, this.seed + 36) < 0.4;
  }

  /** Cor do capim em (x, z). */
  tintAt(x: number, z: number): Rgb {
    this.climate(x, z);
    if (this.ruined) return deadTint(x, z, this.seed);
    const out: Rgb = [0, 0, 0];
    for (let i = 0; i < this.pW.length; i++) for (let k = 0; k < 3; k++) out[k] += GRASS_TINT[i][k] * this.pW[i];
    const n = fbm(x * 0.03, z * 0.03, this.seed + 77);
    const m = 0.72 + n * 0.56;
    return [out[0] * m * (0.86 + n * 0.3), out[1] * m, out[2] * m];
  }

  /** O lago mantém água livre até no coração do bioma de gelo. */
  private frozen(x: number, z: number) {
    return this.pB === B.gelo && !(this.useBoreal && inBorealLake(x, z));
  }

  /** Topo do horizonte: altura e material, sem gerar o pedaço. */
  farTop(x: number, z: number, drop: number): { h: number; top: number; sub: number } {
    this.probe(x, z);
    const m: [number, number, number] = [0, 0, 0];
    this.surface(x, z, this.pH, drop, m);
    if (this.pH < WATER && this.frozen(x, z)) return { h: WATER, top: M.ICE, sub: M.STONE };
    return { h: this.pH, top: m[0], sub: drop > 1 ? m[2] : m[1] };
  }

  // ------------------------------------------------------------- construções

  plan(key: string, make: () => Blueprint): Blueprint {
    let p = this.plans.get(key);
    if (!p) this.plans.set(key, (p = make()));
    return p;
  }

  sitePlan(s: Site): Blueprint {
    if (this.ruined) return this.plan(s.id, () => wornPlan(s.build(), s.x, s.z, this.seed));
    return this.plan(s.id, s.build);
  }

  /** Uma cidade por região. A consulta não cria pedaços nem malhas. */
  frontierStops() {
    return (this.frontier?.first ?? []).map(c => {
      const m = this.miniIn(Math.floor(c.x / GRID), Math.floor(c.z / GRID))!;
      return { id: c.id!, name: m.name, x: m.x, z: m.z, r: m.r };
    });
  }

  private miniIn(gx: number, gz: number): MiniSpot | null {
    const key = chunkId(gx, gz);
    const seen = this.minis.get(key);
    if (seen !== undefined) return seen;
    let spot: MiniSpot | null = null;
    const s = this.seed;
    if (this.frontier) {
      const x = gx * GRID + GRID / 2, z = gz * GRID + GRID / 2;
      const centre = this.frontier.nearby(x, z);
      if (centre.id && centre.x === x && centre.z === z) {
        const kind = FRONTIER_PLANS[centre.id];
        this.climate(x, z);
        const y = clamp(Math.floor(this.shape(x, z)), WATER + 2, MAX_Y - 42);
        spot = { x, z, y, name: kind.name, r: kind.r, landmark: true, monument: true,
          plan: () => this.plan(`m${key}`, kind.plan) };
        this.minis.set(key, spot);
        return spot;
      }
    }
    if (hash01(gx, gz, s + 500) < 0.8) {
      const x = Math.floor(gx * GRID + 24 + hash01(gx, gz, s + 501) * (GRID - 48));
      const z = Math.floor(gz * GRID + 24 + hash01(gx, gz, s + 502) * (GRID - 48));
      this.climate(x, z);
      const pool = MINIS[BIOMES[this.pB].id];
      const roll = hash01(gx, gz, s + 503);
      // Construção cotidiana, posto incomum e monumento único do território.
      const frontier = this.pB >= CORE_BIOMES.length;
      const uncommon = frontier && roll >= 0.78;
      const kind = pool[frontier ? Number(uncommon) : Math.floor(roll * pool.length)];
      const y = Math.floor(this.shape(x, z));
      const swamp = this.pB === B.pantano || (this.pB === B.brejoazul && y >= WATER - 2);
      const far = (cx: number, cz: number, d: number) => Math.hypot(x - cx, z - cz) > d + kind.r;
      const ok =
        // A antiga beira do mapa fica vazia: pode haver casa de jogador ali.
        Math.abs(beyond(x, z) + 32) > 42 &&
        (!this.useBoreal || (!inBorealLake(x, z, kind.r + 18) && !borealWeight(x, z))) &&
        (swamp || y > WATER + 1) &&
        y < BASE + 60 &&
        far(SPAWN_X, SPAWN_Z, 40) &&
        (this.pB !== B.vulcao || far(this.pVx, this.pVz, 40)) &&
        this.roadAt(x, z) > kind.r + 9 &&
        SITES.every((t) => far(t.x, t.z, t.flat + 22)) &&
        this.lairs.every((l) => far(l.x, l.z, 32)) &&
        this.secretLairs.every((l) => far(l.x, l.z, 58)) &&
        this.linksNear(0, x, z, 26 + kind.r).length === 0;
      if (ok) {
        const seed = h32(gx, gz, s + 504) >>> 1;
        spot = { x, z, y: Math.max(y, WATER + 1), r: kind.r, name: kind.name, landmark: uncommon, plan: () => this.plan(`m${key}`, () => kind.make()(rng(seed))) };
      }
    }
    // O sorteio original tem precedência, inclusive na mesma seed.
    if (!spot && this.useLandmarks) spot = this.landmarkIn(gx, gz, key);
    this.minis.set(key, spot);
    return spot;
  }

  /** 32 blocos até a borda da quadra. A clareira não toca nem a maior vila vizinha. */
  private landmarkIn(gx: number, gz: number, key: number): MiniSpot | null {
    const s = this.seed;
    // Quadras alternadas preservam trechos de mata livre entre as construções.
    if ((gx + gz + h32(0, 0, s + 510)) & 1) {
      if (!this.useFrontiers || beyond(gx * GRID + 42, gz * GRID + 42) < 100 ||
          hash01(gx, gz, s + 514) > 0.55) return null;
    }
    const x = gx * GRID + 32 + Math.floor(hash01(gx, gz, s + 511) * (GRID - 64));
    const z = gz * GRID + 32 + Math.floor(hash01(gx, gz, s + 512) * (GRID - 64));
    this.climate(x, z);
    const id = BIOMES[this.pB].id;
    if (isFrontier(id)) return null;
    const kind = LANDMARKS[id];
    const y = Math.floor(this.shape(x, z));
    const margin = kind.r + 10;
    const near = (cx: number, cz: number, r: number) => Math.hypot(x - cx, z - cz) <= margin + r;
    if (
      (this.useBoreal && (inBorealLake(x, z, margin) || borealWeight(x, z))) ||
      (this.pB === B.pantano ? y < WATER - 3 : y < WATER + 2) ||
      y > BASE + 60 ||
      near(SPAWN_X, SPAWN_Z, 40) ||
      (this.pB === B.vulcao && near(this.pVx, this.pVz, 40)) ||
      SITES.some((t) => near(t.x, t.z, t.flat + 34)) ||
      this.lairs.some((l) => near(l.x, l.z, 28)) ||
      this.secretLairs.some((l) => near(l.x, l.z, 56)) ||
      // A curva da estrada pode sair até nove blocos do segmento central.
      ROADS.some((road) => road.some(([ax, az], i) => {
        if (!i) return false;
        const dx = road[i - 1][0] - ax;
        const dz = road[i - 1][1] - az;
        const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
        return near(ax + t * dx, az + t * dz, 25);
      })) ||
      this.linksNear(0, x, z, margin + 24).length
    ) return null;
    const seed = h32(gx, gz, s + 513);
    return { x, z, y: Math.max(y, WATER + 1), r: kind.r, name: kind.name, landmark: true, plan: () => this.plan(`m${key}`, () => kind.make()(rng(seed))) };
  }

  private readonly nearBuf: MiniSpot[] = [];
  /** Mini construções cuja clareira alcança (x, z). */
  private minisNear(x: number, z: number): MiniSpot[] {
    const out = this.nearBuf;
    out.length = 0;
    const gx = Math.floor(x / GRID);
    const gz = Math.floor(z / GRID);
    const sx = x - gx * GRID < GRID / 2 ? -1 : 1;
    const sz = z - gz * GRID < GRID / 2 ? -1 : 1;
    // `miniIn` sobrescreve o resultado do clima; guarda e devolve.
    const b = this.pB;
    const keep = this.keepW;
    const vx = this.pVx;
    const vz = this.pVz;
    keep.set(this.pW);
    for (const [a, c] of [[gx, gz], [gx + sx, gz], [gx, gz + sz], [gx + sx, gz + sz]]) {
      const m = this.miniIn(a, c);
      if (m && Math.hypot(x + 0.5 - m.x, z + 0.5 - m.z) < (m.monument ? m.r + 24 : m.r * 1.5 + 9)) out.push(m);
    }
    if (this.ruined && beyond(x, z) <= 0) for (const m of this.huts) {
      if (Math.hypot(x + 0.5 - m.x, z + 0.5 - m.z) < m.r * 1.5 + 9) out.push(m);
    }
    this.pB = b;
    this.pVx = vx;
    this.pVz = vz;
    this.pW.set(keep);
    return out;
  }

  private huts: MiniSpot[] = [];
  /** Vila em volta da fogueira, que só existe nas ruínas. É onde os fantoches moram. */
  get hamlet(): readonly { x: number; y: number; z: number; r: number; door?: number }[] {
    return this.huts;
  }

  private settleHamlet(): MiniSpot[] {
    const out: MiniSpot[] = [];
    for (let i = 0; i < HUTS; i++) {
      const a = (i / HUTS) * Math.PI * 2 + hash01(i, 1, this.seed + 901) * 0.5;
      const d = 27 + hash01(i, 2, this.seed + 902) * 21;
      const x = Math.round(SPAWN_X + Math.cos(a) * d);
      const z = Math.round(SPAWN_Z + Math.sin(a) * d);
      this.climate(x, z);
      const h = this.shape(x, z);
      // O terreiro da fogueira puxa o relevo para perto da altura dele.
      const y = Math.floor(h + (SPAWN_Y - h) * 0.7);
      if (y < WATER + 1 || this.linksNear(0, x, z, 20).length || this.placeAt(x, z)) continue;
      if (this.lairs.some((l) => Math.hypot(l.x - x, l.z - z) < l.r + 14)) continue;
      if (out.some((m) => Math.hypot(m.x - x, m.z - z) < 15)) continue;
      // A porta fica do lado da casa que olha para a fogueira: 0 sul, 1 norte, 2 leste, 3 oeste.
      const dx = SPAWN_X - x, dz = SPAWN_Z - z;
      const door = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 2 : 3) : dz > 0 ? 0 : 1;
      out.push({ x, z, y, r: HUT_R, door, name: "Vila sem nome", plan: () => this.plan(`v${i}`, () => ruinedHouse(door, rng(h32(i, 7, this.seed)))) });
    }
    return out;
  }

  private ruins?: UnderRuins;

  private ruinField() {
    return this.ruins ??= new UnderRuins(this.seed, Math.floor(SPAWN_X), Math.floor(SPAWN_Z),
      (x, z, r, dx, dz) => this.ruinLot(x, z, r, dx, dz));
  }

  /** Não nivela o mapa. Testa o lote e o acesso antes de gastar memória com a planta. */
  private ruinLot(x: number, z: number, r: number, dx: number, dz: number): number | null {
    const margin = r + 2;
    if (Math.max(Math.abs(x), Math.abs(z)) + margin >= LIMIT ||
        Math.max(Math.abs(x - SPAWN_X), Math.abs(z - SPAWN_Z)) < margin + 13 ||
        SITES.some(s => Math.max(Math.abs(x - s.x), Math.abs(z - s.z)) <= s.flat + margin) ||
        this.lairs.some(l => Math.hypot(x - l.x, z - l.z) <= l.r + 1.5 * margin) ||
        this.secretLairs.some(l => Math.hypot(x - l.x, z - l.z) <= l.r + 1.5 * margin) ||
        this.roadAt(x, z) < r + 3 ||
        this.baseMinisIn(x - margin, z - margin, x + margin, z + margin).length ||
        this.linksNear(0, x, z, r + 11).length) return null;
    // Confere até a curva de estrada que roça o canto do lote.
    for (let i = -r; i <= r; i += 2) for (const edge of [-r, r]) {
      if (this.roadAt(x + i, z + edge) < 4 || this.roadAt(x + edge, z + i) < 4) return null;
    }
    for (let a = (x - margin) >> 4; a <= (x + margin) >> 4; a++) {
      for (let b = (z - margin) >> 4; b <= (z + margin) >> 4; b++) {
        const marks = this.marks.get(chunkId(a, b));
        if (!marks) continue;
        for (const key of marks) {
          const [px, py, pz] = cellAt(key);
          if (py >= CAVE_TOP && Math.max(Math.abs(px - x), Math.abs(pz - z)) <= margin) return null;
        }
      }
    }
    const y = this.heightAt(x, z);
    if (y < WATER + 1 || y > MAX_Y - 26) return null;
    const entry = this.heightAt(x + dx * (r + 1), z + dz * (r + 1));
    if (entry < WATER || Math.abs(y - entry) > 1) return null;
    for (const a of [-r, 0, r]) for (const b of [-r, 0, r]) {
      if (Math.abs(this.heightAt(x + a, z + b) - y) > 5) return null;
    }
    return y;
  }

  /** Centros de encontro no Mundo Invertido. Não cria pedaços de terreno. */
  ruinsNear(x: number, z: number, radius: number): RuinSpot[] {
    if (!this.ruined) return [];
    const dist = (s: RuinSpot) => (s.x - x) ** 2 + (s.z - z) ** 2;
    return this.ruinField().inRect(x - radius, z - radius, x + radius, z + radius)
      .filter(m => dist(m) <= radius * radius)
      .sort((a, b) => dist(a) - dist(b));
  }

  /** Mini construções dentro de um retângulo. */
  minisIn(x0: number, z0: number, x1: number, z1: number): MiniSpot[] {
    const all = this.baseMinisIn(x0, z0, x1, z1);
    if (this.ruined) all.push(...this.ruinField().inRect(x0, z0, x1, z1));
    return all;
  }

  private baseMinisIn(x0: number, z0: number, x1: number, z1: number): MiniSpot[] {
    const out: MiniSpot[] = [];
    for (let gz = Math.floor((z0 - 24) / GRID); gz <= Math.floor((z1 + 24) / GRID); gz++) {
      for (let gx = Math.floor((x0 - 24) / GRID); gx <= Math.floor((x1 + 24) / GRID); gx++) {
        const m = this.miniIn(gx, gz);
        if (m && m.x + m.r >= x0 && m.x - m.r <= x1 && m.z + m.r >= z0 && m.z - m.r <= z1) out.push(m);
      }
    }
    for (const m of this.huts) if (m.x + m.r >= x0 && m.x - m.r <= x1 && m.z + m.r >= z0 && m.z - m.r <= z1) out.push(m);
    return out;
  }

  /** Guia regional. Consulta apenas a grade, sem montar moldes ou pedaços de terreno. */
  landmarksNear(x: number, z: number): { name: string; x: number; z: number; r: number }[] {
    if (!this.useLandmarks) return [];
    const radius = 550;
    const d2 = (m: MiniSpot) => (m.x - x) ** 2 + (m.z - z) ** 2;
    return this.minisIn(x - radius, z - radius, x + radius, z + radius)
      .filter((m) => m.landmark && d2(m) <= radius * radius && Math.max(Math.abs(m.x), Math.abs(m.z)) + m.r + 4 < LIMIT)
      .sort((a, b) => d2(a) - d2(b))
      .map(({ name, x, z, r }) => ({ name, x, z, r }));
  }

  inArena(x: number, z: number) {
    if (beyond(x, z) > 0) return this.useBoreal && inBorealLake(x, z, BOREAL_OPEN_RADIUS - BOREAL_LAKE.r);
    for (const l of this.lairs) if ((x - l.x) ** 2 + (z - l.z) ** 2 < (l.r + 1) ** 2) return true;
    for (const l of this.secretLairs) if ((x - l.x) ** 2 + (z - l.z) ** 2 < (l.r + 1) ** 2) return true;
    return false;
  }

  /** A grande construção neste ponto, se houver. */
  placeAt(x: number, z: number): Site | null {
    for (const s of SITES) if (Math.hypot(x - s.x, z - s.z) < s.r) return s;
    return null;
  }

  // ----------------------------------------------------------------- árvores

  /** Árvore, cacto ou rocha que nasce em (x, z), ou null. */
  treeAt(x: number, z: number): Tree | null {
    const t = this.livingTree(x, z);
    if (!t || !this.ruined) return t;
    if (this.ruinField().inRect(x - 3, z - 3, x + 3, z + 3).length) return null;
    return deadTree(t);
  }

  private livingTree(x: number, z: number): Tree | null {
    const s = this.seed;
    const luck = hash01(x, z, s + 99);
    if (luck > 0.026 || (this.useBoreal && this.lakeWeight(x, z) === 1)) return null;
    const wild = beyond(x, z) > 40;
    if (!wild) {
      for (const t of SITES) if (Math.hypot(x - t.x, z - t.z) < t.flat + (t.id === "cidade" ? 6 : 2)) return null;
      if (Math.hypot(x - SPAWN_X, z - SPAWN_Z) < 14) return null;
      for (const l of this.lairs) if (Math.hypot(x - l.x, z - l.z) < l.r + 5) return null;
      for (const l of this.secretLairs) if (Math.hypot(x - l.x, z - l.z) < l.r + 4) return null;
    }
    if (this.felled.has(cellKey(x, 0, z)) || this.linksNear(0, x, z, 13).length) return null;
    this.probe(x, z);
    const h = this.pH;
    const b = this.pB;
    if (this.pRoad < 6 || h < WATER) return null;
    if (b === B.floresta && this.farm(x, z) && Math.hypot(x - CITY.x, z - CITY.z) < 190) return null;
    for (const m of this.minisNear(x, z)) {
      if (Math.max(Math.abs(x - m.x), Math.abs(z - m.z)) < m.r + 4) return null;
      // A câmera de chegada fica ao sul. Evita copas diante do portão.
      if (m.landmark && Math.abs(x - m.x) <= 7 && z > m.z && z <= m.z + m.r + 14) return null;
    }
    const wood = fbm(x * 0.02, z * 0.02, s + 11);
    const roll = hash01(x, z, s + 205);
    const size = hash01(x, z, s + 206);
    const t: Tree = { x, z, y: h, kind: 0, h: 6, r: 3, log: M.LOG, leaf: M.LEAF, roll };
    if (b === B.floresta) {
      const human = Math.hypot(x - CITY.x, z - CITY.z) < 200;
      if (luck > (human ? 0.0025 : wood > 0.5 ? 0.024 : wood > 0.4 ? 0.01 : 0.0025) || h <= WATER) return null;
      if (roll < 0.05) return { ...t, kind: 9, h: 2 + Math.floor(size * 2), r: 2, log: M.BOULDER, leaf: 0 };
      if (h > BASE + 34 || roll > 0.82) return { ...t, kind: 2, h: 10 + Math.floor(size * 6), r: 3, leaf: M.NEEDLE };
      if (roll > 0.66) return { ...t, kind: 1, h: 7 + Math.floor(size * 3), r: 2, log: M.BIRCH };
      if (size > 0.88) return { ...t, kind: 3, h: 11, r: 5 };
      return { ...t, h: 5 + Math.floor(size * 3), r: 3 };
    }
    if (b === B.pantano) {
      if (luck > 0.012) return null;
      if (roll < 0.4) return { ...t, kind: 5, h: 4 + Math.floor(size * 4), r: 2, log: M.DEADLOG, leaf: 0 };
      return { ...t, kind: 4, h: 6 + Math.floor(size * 3), r: 4, log: M.MANGROVE, leaf: M.SWAMPLEAF };
    }
    if (b === B.deserto) {
      if (luck > 0.0045) return null;
      if (roll < 0.2) return { ...t, kind: 9, h: 2 + Math.floor(size * 3), r: 2, log: M.SANDSTONE, leaf: 0 };
      if (roll < 0.36) return { ...t, kind: 5, h: 4, r: 2, log: M.DEADLOG, leaf: 0 };
      return { ...t, kind: 6, h: 3 + Math.floor(size * 3), r: 1, log: M.CACTUS, leaf: 0 };
    }
    if (b === B.gelo) {
      if (luck > (h > BASE + 42 ? 0.002 : wood > 0.45 ? 0.02 : 0.006)) return null;
      if (roll < 0.13) return { ...t, kind: 7, h: 3 + Math.floor(size * 6), r: 1, log: M.CRYSTAL, leaf: 0 };
      return { ...t, kind: 2, h: 8 + Math.floor(size * 7), r: 3, log: M.PINELOG, leaf: M.SNOWNEEDLE };
    }
    if (b === B.trevas) {
      if (luck > 0.013) return null;
      if (roll < 0.22) return { ...t, kind: 7, h: 4 + Math.floor(size * 7), r: 1, log: M.OBSIDIAN, leaf: 0 };
      if (roll < 0.55) return { ...t, kind: 5, h: 6 + Math.floor(size * 4), r: 3, log: M.DARKLOG, leaf: 0 };
      return { ...t, kind: 4, h: 7 + Math.floor(size * 3), r: 3, log: M.DARKLOG, leaf: M.DARKLEAF };
    }
    if (b === B.sagrado) {
      if (luck > 0.007) return null;
      if (roll < 0.22) return { ...t, kind: 8, h: 4 + Math.floor(size * 7), r: 1, log: M.MARBLE, leaf: 0 };
      if (roll < 0.3) return { ...t, kind: 7, h: 3 + Math.floor(size * 4), r: 1, log: M.CRYSTAL, leaf: 0 };
      return { ...t, kind: size > 0.8 ? 3 : 0, h: size > 0.8 ? 10 : 6, r: size > 0.8 ? 5 : 3, log: M.HOLYLOG, leaf: M.GOLDLEAF };
    }
    if (b === B.mata) {
      if (luck > (wood < 0.28 ? 0.009 : 0.026)) return null;
      if (roll < 0.24) return { ...t, kind: 3, h: 15 + Math.floor(size * 8), r: 5 };
      return { ...t, kind: roll < 0.6 ? 4 : 0, h: 8 + Math.floor(size * 8), r: 4 };
    }
    if (b === B.pedral) {
      if (luck > 0.009) return null;
      return { ...t, kind: roll < 0.23 ? 7 : 9, h: 2 + Math.floor(size * (roll < 0.23 ? 11 : 4)),
        r: roll < 0.23 ? 1 : 2, log: roll < 0.65 ? M.BLUE_SLATE : M.GRANITE, leaf: 0 };
    }
    if (b === B.prisma) {
      if (luck > (wood > 0.5 ? 0.018 : 0.006)) return null;
      return { ...t, kind: 7, h: 4 + Math.floor(16 * size ** 2), r: 1, log: M.PRISM, leaf: 0 };
    }
    if (b === B.savana) {
      if (luck > 0.0036) return null;
      return { ...t, kind: 10, h: 5 + Math.floor(size * 4), r: 5 };
    }
    if (b === B.brejoazul) {
      if (luck > 0.015 || h > WATER + 3) return null;
      return { ...t, kind: 4, h: 5 + Math.floor(size * 5), r: 4, log: M.MANGROVE, leaf: M.SWAMPLEAF };
    }
    if (b === B.salinas) {
      if (luck > 0.002) return null;
      return { ...t, kind: 9, h: 1 + Math.floor(size * 3), r: 2, log: M.SALT, leaf: 0 };
    }
    if (b === B.outono) {
      if (luck > (wood < 0.4 ? 0.004 : 0.015)) return null;
      return { ...t, kind: roll < 0.3 ? 1 : 0, h: 6 + Math.floor(size * 6),
        log: roll < 0.3 ? M.BIRCH : M.LOG, leaf: roll < 0.6 ? M.GOLDLEAF : M.LEAF };
    }
    if (luck > 0.008 || Math.hypot(x - this.pVx, z - this.pVz) < 26) return null;
    if (roll < 0.27) return { ...t, kind: 5, h: 4 + Math.floor(size * 3), r: 2, log: M.ABYSSLOG, leaf: 0 };
    if (roll < 0.52) return { ...t, kind: 4, h: 8 + Math.floor(size * 6), r: 4, log: M.ABYSSLOG, leaf: M.DARKLEAF };
    return { ...t, kind: 7, h: 2 + Math.floor(size * 6), r: 1, log: M.BASALT, leaf: 0 };
  }

  private growTree(t: Tree, put: (x: number, y: number, z: number, m: number) => void) {
    const { x, z, y, h, r } = t;
    const s = this.seed;
    const ball = (cx: number, cy: number, cz: number, rx: number, ry: number) => {
      const o = Math.ceil(rx);
      for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) for (let dz = -o; dz <= o; dz++) for (let dx = -o; dx <= o; dx++) {
        const d = (dx * dx + dz * dz) / (rx * rx) + (dy * dy) / (ry * ry);
        if (d < 1.05 - hash01(cx + dx, cz + dz + (cy + dy) * 91, s + 53) * 0.42) put(cx + dx, cy + dy, cz + dz, t.leaf);
      }
    };
    const post = (tall: number) => {
      for (let i = -1; i < tall; i++) put(x, y + i, z, t.log);
    };
    /** Galho sem pular na diagonal: cada passo encosta no anterior. */
    const limb = (px: number, py: number, pz: number, a: number, c: number, i: number) => {
      put(px + Math.round(a * i), py, pz + Math.round(c * i), t.log);
      put(px + Math.round(a * i), py, pz + Math.round(c * (i - 1)), t.log);
      put(px + Math.round(a * (i - 1)), py, pz + Math.round(c * (i - 1)), t.log);
    };
    const dir = (k: number) => {
      const a = (t.roll * 7 + k * 0.62) * Math.PI * 2;
      return [Math.cos(a), Math.sin(a)];
    };
    if (t.kind === 0 || t.kind === 1) {
      post(h + 1);
      if (t.kind === 1) ball(x, y + h, z, 2.2, 3.4);
      else {
        ball(x, y + h, z, 3.2, 2.5);
        const [a, c] = dir(1);
        ball(x + Math.round(a * 1.6), y + h + 1, z + Math.round(c * 1.6), 2.2, 1.9);
      }
    } else if (t.kind === 2) {
      post(h - 1);
      for (let i = 2; i <= h; i++) {
        const u = (i - 2) / (h - 2);
        const o = (1 - u) * 3.3 * (i % 2 ? 0.66 : 1) + 0.35;
        for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
          if (Math.hypot(dx, dz) <= o + hash01(x + dx, z + dz + i * 7, s + 54) * 0.35) put(x + dx, y + i, z + dz, t.leaf);
        }
      }
      put(x, y + h + 1, z, t.leaf);
    } else if (t.kind === 3) {
      for (let i = -1; i < h; i++) for (const [a, c] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(x + a, y + i, z + c, t.log);
      for (const [a, c] of [[-1, 0], [2, 1], [0, 2], [1, -1]]) for (let i = -1; i < 1 + (a & 1); i++) put(x + a, y + i, z + c, t.log);
      ball(x, y + h, z, 4.2, 3);
      for (let k = 0; k < 4; k++) {
        const [a, c] = dir(k * 0.4);
        for (let i = 1; i < 4; i++) put(x + Math.round(a * i), y + h - 4 + i, z + Math.round(c * i), t.log);
        ball(x + Math.round(a * 2.6), y + h - 1 + (k % 2) * 2, z + Math.round(c * 2.6), 2.6, 1.9);
      }
    } else if (t.kind === 4) {
      post(h);
      for (let k = 0; k < 3; k++) {
        const [a, c] = dir(k * 0.55);
        for (let i = 1; i <= 2; i++) limb(x, y + h - 2 + (i >> 1), z, a, c, i);
        ball(x + Math.round(a * 2.3), y + h, z + Math.round(c * 2.3), 2.3, 1.2);
      }
      ball(x, y + h + 1, z, 2.8, 1.3);
      // Cipós pendurados na copa.
      for (let k = 0; k < 6; k++) {
        const [a, c] = dir(k * 0.27 + 0.1);
        const len = 2 + Math.floor(hash01(x + k, z, s + 55) * 3);
        for (let i = 0; i < len; i++) put(x + Math.round(a * 3.6), y + h - i, z + Math.round(c * 3.6), t.leaf);
      }
    } else if (t.kind === 10) {
      post(h);
      for (let k = 0; k < 3; k++) {
        const [a, c] = dir(k * 0.54);
        for (let i = 1; i <= 3; i++) limb(x, y + h - 2 + (i >> 1), z, a, c, i);
        ball(x + Math.round(a * 2.5), y + h, z + Math.round(c * 2.5), 3.2, 1.45);
      }
    } else if (t.kind === 5) {
      post(h);
      for (let k = 0; k < 3; k++) {
        const [a, c] = dir(k * 0.5);
        const from = Math.floor(h * (0.45 + k * 0.2));
        for (let i = 1; i <= r; i++) limb(x, y + from + (i >> 1), z, a, c, i);
      }
    } else if (t.kind === 6) {
      post(h);
      const [a, c] = Math.abs(dir(0)[0]) > 0.7 ? [Math.sign(dir(0)[0]), 0] : [0, Math.sign(dir(0)[1]) || 1];
      put(x + a, y + 1, z + c, t.log);
      put(x + a, y + 2, z + c, t.log);
      if (h > 4) for (let i = 2; i < 5; i++) put(x - a, y + i, z - c, t.log);
    } else if (t.kind === 7) {
      post(h);
      for (let k = 0; k < 4; k++) {
        const [a, c] = [[1, 0], [0, 1], [-1, 0], [0, -1]][k];
        const tall = Math.floor(h * hash01(x + k, z, s + 56) * 0.8);
        for (let i = -1; i < tall; i++) put(x + a, y + i, z + c, t.log);
      }
    } else if (t.kind === 8) {
      post(h);
      for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + a, y, z + c, M.MBRICK);
      if (t.roll > 0.11) put(x, y + h, z, M.GOLD);
    } else {
      const o = r + 0.4;
      for (let dy = -1; dy <= h; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if ((dx * dx + dz * dz) / (o * o) + (dy * dy) / (h * h) < 1.1 - hash01(x + dx, z + dz + dy, s + 57) * 0.35) put(x + dx, y + dy, z + dz, t.log);
      }
    }
  }

  /** Árvore a que pertence esta célula de tronco. */
  treeOf(x: number, y: number, z: number): (Tree & { id: number; cells: number[] }) | null {
    const m = this.cell(x, y, z);
    if (y < CAVE_TOP || !m || DEFS[m].kind !== "tree" || this.placed.has(cellKey(x, y, z))) return null;
    for (let dz = -7; dz <= 7; dz++) for (let dx = -7; dx <= 7; dx++) {
      const t = this.treeAt(x + dx, z + dz);
      if (!t || t.log !== m) continue;
      // Uma copa vizinha pode tocar o tronco. A raiz é a que gerou a madeira clicada.
      const cells = new Set<number>();
      let trunk = false;
      this.growTree(t, (px, py, pz, mat) => {
        if (px === x && py === y && pz === z && mat === m) trunk = true;
        const key = cellKey(px, py, pz);
        if (!this.placed.has(key) && !this.carved.has(key)) cells.add(key);
      });
      if (trunk) return { ...t, id: cellKey(t.x, 0, t.z), cells: [...cells] };
    }
    return null;
  }

  /** Corta (`down`) ou faz renascer uma árvore. */
  fell(id: number, down: boolean) {
    const [x, , z] = cellAt(id);
    if (this.felled.has(id) === down) return;
    this.felled.delete(id);
    const t = this.treeAt(x, z);
    if (down) this.felled.add(id);
    this.onEdit?.({ tree: id, down });
    // Sem outra cópia para refazer o pedaço inteiro, joga fora e gera de novo.
    if (!this.onEdit || !t) return this.stale(x, z, 7);
    const seen = new Set<Chunk>();
    this.growTree(t, (px, py, pz, m) => {
      const c = this.chunks.get(chunkId(px >> 4, pz >> 4));
      const k = cellKey(px, py, pz);
      if (!c || py < 0 || py >= MAX_Y || this.placed.has(k) || this.carved.has(k)) return;
      const i = (px & 15) + (pz & 15) * CHUNK + py * 256;
      if (down ? c.vox[i] !== m : c.vox[i] !== 0) return;
      c.vox[i] = down ? 0 : m;
      seen.add(c);
    });
    for (const c of seen) this.survey(c);
  }

  /** Desfaz as obras num quadrado de raio `r` e devolve os blocos postos ali (índice em BLOCKS). */
  restore(x: number, z: number, r: number): number[] {
    const back: number[] = [];
    for (let cz = (z - r) >> 4; cz <= (z + r) >> 4; cz++) for (let cx = (x - r) >> 4; cx <= (x + r) >> 4; cx++) {
      const set = this.marks.get(chunkId(cx, cz));
      if (!set) continue;
      for (const k of [...set]) {
        const [px, , pz] = cellAt(k);
        if (Math.abs(px - x) > r || Math.abs(pz - z) > r) continue;
        const t = this.placed.get(k);
        if (t !== undefined && !doorTop(this.doors.get(k) ?? 0)) back.push(t);
        this.doors.delete(k);
        this.placed.delete(k);
        this.carved.delete(k);
        this.remember(k);
        this.onEdit?.({ k, t: -1, cut: false });
      }
    }
    this.stale(x, z, r);
    return back;
  }

  /** Repete aqui o que foi feito na outra cópia do mundo. */
  apply(e: Edit) {
    if ("crop" in e) return this.setCrop(e.crop, e.planted);
    if ("tree" in e) return this.fell(e.tree, e.down);
    if (e.t >= 0) this.placed.set(e.k, e.t);
    else this.placed.delete(e.k);
    if (e.door) this.doors.set(e.k, e.door);
    else this.doors.delete(e.k);
    if (e.cut) this.carved.add(e.k);
    else this.carved.delete(e.k);
    this.remember(e.k);
    const [x, , z] = cellAt(e.k);
    this.stale(x, z, 0);
  }

  /** Anota (ou esquece) que a célula foi mexida. */
  private remember(k: number) {
    this.changes++;
    const [x, y, z] = cellAt(k);
    if (y < WATER) this.waterDirty.add(k);
    const id = chunkId(x >> 4, z >> 4);
    // Atualiza apenas a célula alterada. A consulta de nascimento não varre as obras.
    let lights = this.lampChunks.get(id);
    const slot = this.placed.get(k);
    if (slot !== undefined && DEFS[PLACED[slot]]?.light) {
      if (!lights) this.lampChunks.set(id, lights = new Set());
      lights.add(k);
    } else if (lights?.delete(k) && !lights.size) this.lampChunks.delete(id);
    let set = this.marks.get(id);
    if (this.placed.has(k) || this.carved.has(k) || this.doors.has(k)) {
      if (!set) this.marks.set(id, (set = new Set()));
      set.add(k);
    } else if (set?.delete(k) && !set.size) this.marks.delete(id);
  }

  /** Gera de novo, quando alguém pedir, os pedaços a até `r` blocos. */
  private stale(x: number, z: number, r: number) {
    this.last = null;
    for (let cz = (z - r) >> 4; cz <= (z + r) >> 4; cz++) for (let cx = (x - r) >> 4; cx <= (x + r) >> 4; cx++) this.chunks.delete(chunkId(cx, cz));
  }

  // ---------------------------------------------------------------- cavernas

  /** Poço da camada `k` na casa (gx, gz) da grade. k = 0 abre na superfície. */
  private linkIn(k: number, gx: number, gz: number): Link | null {
    const key = k + chunkId(gx, gz) * 16;
    const seen = this.links.get(key);
    if (seen !== undefined) return seen;
    const s = this.seed + 700 + k * 11;
    let x = gx * LINK + LINK_OFF[k % LINK_OFF.length][0] + Math.floor(hash01(gx, gz, s) * 18 - 9);
    let z = gz * LINK + LINK_OFF[k % LINK_OFF.length][1] + Math.floor(hash01(gx, gz, s + 1) * 18 - 9);
    // Uma boca sempre perto da fogueira, para quem está começando.
    const first = k === 0 && gx === 5 && gz === 6;
    if (first) {
      const m = (this.home ??= this.firstMouth());
      x = m.x;
      z = m.z;
    }
    // A espiral entre os andares antigos surgiria no meio da água.
    if (this.useBoreal && k <= 3 && (inBorealLake(x, z, 24) || (k === 0 && borealWeight(x, z)))) {
      this.links.set(key, null);
      return null;
    }
    let link: Link | null = null;
    if (Math.abs(beyond(x, z) + 36) > 46 && (first || hash01(gx, gz, s + 2) < (k ? 0.85 : 0.66))) {
      const bot = this.rawFloor(k, x, z);
      if (k) link = { x, z, top: this.rawFloor(k - 1, x, z), bot };
      else {
        const y = this.mouthHeight(x, z);
        const near = Math.hypot(x - SPAWN_X, z - SPAWN_Z) < 110;
        const ok = first || (y > 0 && !near);
        if (ok) link = { x, z, top: Math.max(y, WATER + 4), bot };
      }
    }
    this.links.set(key, link);
    return link;
  }

  private home: { x: number; z: number } | null = null;

  /** Altura do chão se couber uma boca de caverna em (x, z); 0 se não couber. */
  private mouthHeight(x: number, z: number): number {
    const far = (cx: number, cz: number, d: number) => Math.hypot(x - cx, z - cz) > d;
    if (this.frontier) {
      // A rampa não pode furar a fundação nem inclinar o caminho de entrada.
      const c = this.frontier.nearby(x, z);
      if (c.id && Math.max(Math.abs(x - c.x), Math.abs(z - c.z)) <= 78) return 0;
    }
    if (this.roadAt(x, z) < 20 || !far(SPAWN_X, SPAWN_Z, 38)) return 0;
    if (!SITES.every((t) => far(t.x, t.z, t.flat + 30)) || !this.lairs.every((l) => far(l.x, l.z, 44))) return 0;
    if (!this.secretLairs.every((l) => far(l.x, l.z, 74))) return 0;
    this.climate(x, z);
    if (this.pB === B.vulcao && !far(this.pVx, this.pVz, 60)) return 0;
    const y = Math.floor(this.shape(x, z));
    if (y <= WATER + 1 || y > BASE + 48) return 0;
    for (let i = 0; i < 8; i++) {
      const px = x + Math.round(Math.cos((i * Math.PI) / 4) * 13);
      const pz = z + Math.round(Math.sin((i * Math.PI) / 4) * 13);
      this.climate(px, pz);
      if (this.shape(px, pz) <= WATER + 1) return 0;
    }
    return y;
  }

  /** O lugar seco mais perto da fogueira onde cabe uma boca. */
  private firstMouth(): { x: number; z: number } {
    for (let d = 42; d < 130; d += 6) for (let i = 0; i < 20; i++) {
      const a = 0.9 + i * 0.314;
      const x = Math.round(SPAWN_X + Math.cos(a) * d);
      const z = Math.round(SPAWN_Z + Math.sin(a) * d);
      if (this.mouthHeight(x, z) && !this.linksNear(1, x, z, 18).length) return { x, z };
    }
    return { x: 556, z: 634 };
  }

  /** Poços da camada `k` a até `reach` blocos. */
  private linksNear(k: number, x: number, z: number, reach = 24): Link[] {
    const out: Link[] = [];
    const b = this.pB;
    const w = this.pW.slice();
    const vx = this.pVx;
    const vz = this.pVz;
    for (let gz = Math.floor((z - reach - LINK) / LINK); gz <= Math.floor((z + reach) / LINK); gz++) {
      for (let gx = Math.floor((x - reach - LINK) / LINK); gx <= Math.floor((x + reach) / LINK); gx++) {
        if (k === 0 && gx === 5 && gz === 6) continue;
        const l = this.linkIn(k, gx, gz);
        if (l && Math.abs(l.x - x) <= reach && Math.abs(l.z - z) <= reach) out.push(l);
      }
    }
    // A boca da fogueira pode cair fora da sua casa da grade.
    const own = k === 0 ? this.linkIn(0, 5, 6) : null;
    if (own && Math.abs(own.x - x) <= reach && Math.abs(own.z - z) <= reach) out.push(own);
    this.pB = b;
    this.pVx = vx;
    this.pVz = vz;
    this.pW.set(w);
    return out;
  }

  /** Bocas de caverna a até `reach` blocos. */
  mouths(x: number, z: number, reach: number): { x: number; z: number }[] {
    return this.linksNear(0, x, z, reach);
  }

  /** Todas as bocas de caverna do continente central. */
  entrances(): { x: number; z: number }[] {
    const out: Link[] = [];
    for (let gz = 0; gz <= 10; gz++) for (let gx = 0; gx <= 10; gx++) {
      const l = this.linkIn(0, gx, gz);
      if (l) out.push(l);
    }
    return out;
  }

  private rawFloor(k: number, x: number, z: number): number {
    return LAYERS[k].floor + Math.floor(smooth(x * 0.045, z * 0.045, this.seed + 720 + k) * 5.99) - 3;
  }

  private cFloor = 0;
  private cTop = 0;
  /** A camada `k` está aberta em (x, z)? Deixa piso e teto em cFloor e cTop. */
  private caveCol(k: number, x: number, z: number, ends: { x: number; z: number; y: number }[]): boolean {
    if (this.useBoreal && k < 3 && inBorealLake(x, z)) return false;
    const s = this.seed + 740 + k * 20;
    let y = this.rawFloor(k, x, z);
    let wide = 0;
    for (const e of ends) {
      const d = Math.hypot(x - e.x, z - e.z);
      if (d > 30) continue;
      wide = Math.max(wide, 1 - d / 30);
      if (d < 20) y = Math.round(e.y + (y - e.y) * step01(9, 20, d));
    }
    // Nos andares baixos alternam-se fendas estreitas e galerias largas.
    const w = (k < 3 ? 0.03 : k % 3 === 0 ? 0.021 : 0.042) + wide * 0.1;
    const a = w - Math.abs(fbm(x * 0.02, z * 0.02, s) - 0.5);
    const b = w - Math.abs(fbm(x * 0.024, z * 0.024, s + 5) - 0.5);
    const hall = (smooth(x * 0.024, z * 0.024, s + 9) - 0.7) * 0.42;
    const landing = k === LAYERS.length - 1 ? 0.31 : 0.62;
    const open = Math.max(a, b, hall, (wide - landing) * 0.3);
    if (open <= 0) return false;
    const rough = smooth(x * 0.17, z * 0.17, s + 12) * (k < 3 ? 2.4 : 4.3);
    this.cFloor = y;
    this.cTop = Math.min(LAYERS[k].cap, y + 3 + Math.floor(Math.min(k < 3 ? 6.5 : 10, open * 170) + rough * Math.min(1, open * 40)));
    return true;
  }

  /** Pontas de poço que tocam a camada `k` perto de um lugar. */
  private endsNear(k: number, x: number, z: number, reach: number) {
    const ends = this.linksNear(k, x, z, reach).map((l) => ({ x: l.x, z: l.z, y: l.bot }));
    if (k + 1 < LAYERS.length) for (const l of this.linksNear(k + 1, x, z, reach)) ends.push({ x: l.x, z: l.z, y: l.top });
    return ends;
  }

  /** Faixa de risco para criaturas e luz. caveLayer distingue os doze andares. */
  caveAt(x: number, y: number, z: number): 0 | 1 | 2 | 3 {
    if (y >= CAVE_TOP || y >= this.groundColumn(Math.floor(x), Math.floor(z)) - 4) return 0;
    return y >= LAYERS[1].cap + 1 ? 1 : y >= LAYERS[2].cap + 1 ? 2 : 3;
  }

  /** Piso de caverna sorteado entre `min` e `max` blocos, na mesma camada de `y`. */
  caveSpot(x: number, y: number, z: number, min: number, max: number): { x: number; y: number; z: number } | null {
    const k = caveLayer(y) - 1;
    if (k < 0 || y < MIN_Y) return null;
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = min + Math.random() * (max - min);
      const px = Math.floor(x + Math.cos(a) * d) + 0.5;
      const pz = Math.floor(z + Math.sin(a) * d) + 0.5;
      if (!this.has(px, pz)) continue;
      const f = this.caveFloor(k, px, pz);
      if (f !== null) return { x: px, y: f, z: pz };
    }
    return null;
  }

  private caveFloor(k: number, x: number, z: number): number | null {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    if (!this.caveCol(k, ix, iz, this.endsNear(k, ix, iz, 30))) return null;
    const y = this.cFloor;
    if (!this.solid(ix, y - 1, iz) || this.solid(ix, y, iz) || this.solid(ix, y + 1, iz)) return null;
    return y;
  }

  private readonly veinCells = new Map<number, Vein | null>();
  private veinIn(k: number, gx: number, gz: number): Vein | null {
    const size = k < 0 ? 24 : 11;
    const key = gx + 2 ** 17 + (gz + 2 ** 17) * 2 ** 18 + (k + 1) * 2 ** 36;
    const seen = this.veinCells.get(key);
    if (seen !== undefined) return seen;
    const s = this.seed + 860 + k * 9;
    const roll = hash01(gx, gz, s);
    let vein: Vein | null = null;
    const x = gx * size + 1 + Math.floor(hash01(gx, gz, s + 1) * (size - 2));
    const z = gz * size + 1 + Math.floor(hash01(gx, gz, s + 2) * (size - 2));
    if (k < 0) vein = roll < 0.34 ? this.surfaceVein(x, z, hash01(gx, gz, s + 3)) : null;
    else if (roll < 0.62) {
      const ends = this.endsNear(k, x, z, 32);
      const open = ends.every((e) => Math.hypot(e.x - x, e.z - z) > 10) && this.caveCol(k, x, z, ends);
      if (open && this.cTop - this.cFloor >= 3 && !this.inRift(k, x, z, ends)) {
        const y = this.cFloor;
        vein = { id: cellKey(x, k + 1, z), ore: this.pickOre(k, x, z, hash01(gx, gz, s + 3)), x, y, z };
      }
    }
    this.veinCells.set(key, vein);
    return vein;
  }

  private surfaceVein(x: number, z: number, luck: number): Vein | null {
    if (Math.abs(beyond(x, z) + 30) < 30 || this.guard(x, z) || this.treeAt(x, z)) return null;
    this.probe(x, z);
    if (this.pH <= WATER + 1 || this.pRoad < 7) return null;
    return { id: cellKey(x, 0, z), ore: luck < 0.45 ? "carvao" : luck < 0.75 ? "cobre" : "ferro", x, y: this.pH, z };
  }

  private pickOre(k: number, x: number, z: number, luck: number): VeinOre {
    this.climate(x, z);
    // Um quarto dos achados abaixo das grutas é exclusivo da região.
    if (k && luck < 0.25) {
      if (this.pB === B.vulcao && k >= 7) return "infernita";
      return LOCAL_ORE[this.pB];
    }
    const row = ORE_ROWS[k];
    let t = (k ? (luck - 0.25) / 0.75 : luck) * row.reduce((n, o) => n + o[1], 0);
    for (const [ore, weight] of row) if ((t -= weight) <= 0) return ore;
    return row[0][0];
  }

  /** Abertura natural ao lado da última escadaria. Nenhuma outra camada tem buracos para o vazio. */
  private inRift(k: number, x: number, z: number, ends: { x: number; z: number }[]): boolean {
    if (k !== LAYERS.length - 1) return false;
    for (const e of ends) {
      const dx = x - e.x - 12, dz = z - e.z;
      if (dx * dx + dz * dz * 0.57 < 14 + 7 * smooth(x * 0.45, z * 0.45, this.seed + 8601)) return true;
    }
    return false;
  }

  /** Veios fixos perto da fogueira: carvão, cobre e ferro para começar. */
  private readonly firstVeins: Vein[] = [[530, 616, 0], [494, 622, 1], [536, 640, 2]].map(([x, z, o]) => ({ id: cellKey(x, 0, z), ore: ORES[o], x, y: 0, z }));

  /** Veios próximos. O limite vertical evita procurar minério a centenas de blocos do jogador. */
  veinsNear(x: number, z: number, r: number, y?: number): Vein[] {
    return this.veinRange(x, z, r, -1, LAYERS.length, y);
  }

  private veinRange(x: number, z: number, r: number, from: number, to: number, playerY?: number): Vein[] {
    const out: Vein[] = [];
    if (from < 0 && (playerY === undefined || playerY + r >= CAVE_TOP)) for (const v of this.firstVeins) {
      if (!v.y) v.y = this.heightAt(v.x, v.z);
      if (Math.hypot(v.x - x, v.z - z) <= r) out.push(v);
    }
    for (let k = from; k < to; k++) {
      if (playerY !== undefined) {
        if (k < 0 ? playerY + r < CAVE_TOP : Math.abs(LAYERS[k].floor - playerY) > r + 3) continue;
      }
      const size = k < 0 ? 24 : 11;
      for (let gz = Math.floor((z - r) / size); gz <= (z + r) / size; gz++) {
        for (let gx = Math.floor((x - r) / size); gx <= (x + r) / size; gx++) {
          const v = this.veinIn(k, gx, gz);
          if (v && (playerY === undefined || Math.abs(v.y - playerY) <= r) && Math.hypot(v.x - x, v.z - z) <= r) out.push(v);
        }
      }
    }
    return out;
  }

  /** O poço entre o terceiro e o quarto andar cruza a fronteira dos dois arrays. */
  private hollow(vox: Uint8Array, col: Uint8Array, x0: number, z0: number, lower = false) {
    const mx = x0 + 8;
    const mz = z0 + 8;
    const base = lower ? MIN_Y : 0;
    const ceiling = lower ? 0 : MAX_Y;
    const start = lower ? 3 : 0;
    const stop = lower ? LAYERS.length : 3;
    for (let k = start; k < stop; k++) {
      const ends = this.endsNear(k, mx, mz, 40);
      for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) {
        const wx = x0 + x;
        const wz = z0 + z;
        if (!this.caveCol(k, wx, wz, ends)) continue;
        const i = x + z * CHUNK - base * 256;
        const low = this.cFloor;
        const top = Math.min(this.cTop, col[i & 255] - 6);
        if (top - low < 3) continue;
        for (let y = low; y < top; y++) vox[i + y * 256] = 0;
        const n = smooth(wx * 0.09, wz * 0.09, this.seed + 830 + k);
        const luck = hash01(wx, wz, this.seed + 833 + k);
        const room = ends.some((e) => Math.hypot(e.x - wx, e.z - wz) < 9);
        if (this.inRift(k, wx, wz, ends)) {
          for (let y = MIN_Y; y < low; y++) vox[i + y * 256] = M.AIR;
          continue;
        }
        if (lower && !room && n > 0.67) {
          const floor = k === 7 ? M.LAVA : k === 11 ? (luck < 0.09 ? M.GLOWSTONE : M.ONYX) : k === 5 || k === 10 ? M.AMETHYST : M.MOSS;
          vox[i + (low - 1) * 256] = floor;
        } else if (k === 2 && n > 0.7 && !room) vox[i + (low - 1) * 256] = M.LAVA;
        else if (k === 0 && n > 0.55) vox[i + (low - 1) * 256] = M.MOSS;
        else if (k === 1 && n > 0.68) vox[i + (low - 1) * 256] = M.PATH;
        if (room) continue;
        if (luck < (lower ? 0.013 : 0.0075)) {
          // Cogumelo de luz: um pé curto e o chapéu aceso.
          const cap = k === 11 ? M.GLOWSTONE : k % 3 === 0 ? M.GLOW : k % 3 === 1 ? M.GLOOMCAP : M.CRYSTAL;
          vox[i + low * 256] = k >= 2 ? cap : M.BONE;
          vox[i + (low + 1) * 256] = cap;
        } else if (luck > 0.985 && top - low > 4) {
          const len = 1 + Math.floor(hash01(wx, wz, 44) * (top - low - 3));
          for (let y = top - len; y < top; y++) vox[i + y * 256] = k === 0 ? M.STONE : k === 1 ? M.DEEP : lower ? STRATA[k - 3][0] : M.CORE;
        } else if (luck > 0.978) {
          for (let y = low; y < low + 1 + (wx & 1); y++) vox[i + y * 256] = k === 0 ? M.STONE : k === 1 ? M.DEEP : lower ? STRATA[k - 3][0] : M.CORE;
        }
      }
    }
    for (let k = start; k < Math.min(LAYERS.length, stop + 1); k++) for (const l of this.linksNear(k, mx, mz, 20)) {
      for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) {
        const dx = x0 + x - l.x;
        const dz = z0 + z - l.z;
        const d = Math.hypot(dx, dz);
        const i = x + z * CHUNK - base * 256;
        if (d <= WELL_R) {
          const a = (Math.atan2(dz, dx) / (Math.PI * 2) + 1) % 1;
          for (let y = Math.max(base, l.bot); y < Math.min(ceiling, l.top); y++) {
            const turn = (((y - l.bot - Math.floor(a * TURN)) % TURN) + TURN) % TURN;
            const post = d < 1.6;
            vox[i + y * 256] = post ? ((y - l.bot) % 5 === 3 ? (k ? M.GLOOMCAP : M.LAMP) : M.COBBLE) : turn >= 6 ? (turn === 9 ? M.COBBLE : k ? M.DEEP : M.STONE) : 0;
          }
          if (d < 1.6) for (let y = Math.max(base, l.top); y < Math.min(ceiling, l.top + 3); y++) vox[i + y * 256] = y === l.top + 2 ? (k ? M.GLOOMCAP : M.LAMP) : M.COBBLE;
        } else if (k === 0 && d > 8.2 && d < 9.3) {
          // Pedras em pé marcam a boca de longe.
          const slot = Math.floor(((Math.atan2(dz, dx) + Math.PI) / (Math.PI * 2)) * 16);
          if (slot % 4 === 1) for (let y = l.top; y < l.top + 5; y++) vox[i + y * 256] = y === l.top + 4 ? M.LAMP : M.COBBLE;
        } else if (k === 0 && d <= 8.2) vox[i + (l.top - 1) * 256] = M.COBBLE;
      }
    }
    for (const v of this.veinRange(mx, mz, 15, lower ? start : -1, stop)) {
      const ore = ORE_BLOCK[v.ore];
      const deep = v.y < CAVE_TOP;
      const vx = v.x - x0;
      const vz = v.z - z0;
      // A célula do veio e a de cima ficam sempre livres.
      if (deep && vx >= 0 && vz >= 0 && vx < CHUNK && vz < CHUNK) for (let y = v.y; y < v.y + 2; y++) vox[vx + vz * CHUNK + (y - base) * 256] = 0;
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) for (let dy = -2; dy <= 5; dy++) {
        const x = v.x + dx - x0;
        const z = v.z + dz - z0;
        const y = v.y + dy;
        if (x < 0 || z < 0 || x >= CHUNK || z >= CHUNK || dx * dx + dz * dz + dy * dy > (deep ? 14 : 3)) continue;
        const i = x + z * CHUNK + (y - base) * 256;
        const m = vox[i];
        if (m && DEFS[m].kind === "ground" && m !== M.LAVA && hash01(v.x + dx * 7, v.z + dz * 5 + dy, 71) < (deep ? 0.2 : 0.5)) vox[i] = ore;
      }
    }
  }

  /** Bolsões de rocha, veios soltos e geodos. Vem antes das cavernas, que os deixam à mostra. */
  private enrich(vox: Uint8Array, col: Uint8Array, bio: Uint8Array, cx: number, cz: number, lower = false) {
    const x0 = cx * CHUNK;
    const z0 = cz * CHUNK;
    const s = this.seed + (lower ? 4400 : 1300);
    const pockets = lower ? LOWER_POCKETS : POCKETS;
    const base = lower ? MIN_Y : 0;
    const ceil = lower ? -1 : MAX_Y - 1;
    const each = (px: number, py: number, pz: number, r: number, put: (i: number, d: number, x: number, y: number, z: number) => void) => {
      const o = Math.ceil(r);
      const xa = Math.max(0, px - o - x0);
      const xb = Math.min(CHUNK - 1, px + o - x0);
      const za = Math.max(0, pz - o - z0);
      const zb = Math.min(CHUNK - 1, pz + o - z0);
      for (let z = za; z <= zb; z++) for (let x = xa; x <= xb; x++) for (let y = Math.max(base, py - o); y <= Math.min(ceil, py + o); y++) {
        const d = Math.hypot(x + x0 - px, y - py, z + z0 - pz);
        if (d <= r) put(x + z * CHUNK + (y - base) * 256, d, x + x0, y, z + z0);
      }
    };
    // Bolsão pode começar no pedaço vizinho: todos sorteiam a mesma lista.
    for (let j = cz - 1; j <= cz + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
      for (let k = 0; k < pockets.length; k++) {
        const p = pockets[k];
        const roll = hash01(i, j, s + k * 13);
        const n = Math.floor(p.n) + (roll < p.n % 1 ? 1 : 0);
        for (let q = 0; q < n; q++) {
          const t = s + k * 131 + q * 17;
          const px = i * CHUNK + Math.floor(hash01(i, j, t + 1) * CHUNK);
          const pz = j * CHUNK + Math.floor(hash01(i, j, t + 2) * CHUNK);
          const r = p.r * (0.7 + hash01(i, j, t + 4) * 0.55);
          if (px + r < x0 || px - r >= x0 + CHUNK || pz + r < z0 || pz - r >= z0 + CHUNK) continue;
          // Dois sorteios somados: mais comum no meio da faixa.
          const py = Math.floor(p.lo + (hash01(i, j, t + 3) + hash01(i, j, t + 5)) * 0.5 * (p.hi - p.lo));
          each(px, py, pz, r, (c, d, x, y, z) => {
            if (!ROCKY[vox[c]] || (p.biome !== undefined && bio[c & 255] !== p.biome)) return;
            if (d < r - hash01(x, z + y * 71, s) * 0.9) vox[c] = p.m;
          });
        }
      }
      // Geodo: casca de basalto, forro de calcário e ametista em volta de um oco.
      if (hash01(i, j, s + 900) > (lower ? 0.41 : 0.16)) continue;
      const px = i * CHUNK + Math.floor(hash01(i, j, s + 901) * CHUNK);
      const pz = j * CHUNK + Math.floor(hash01(i, j, s + 902) * CHUNK);
      const py = (lower ? -202 : 13) + Math.floor(hash01(i, j, s + 903) * (lower ? 183 : 28));
      const r = 4.2 + hash01(i, j, s + 904) * 1.6;
      each(px, py, pz, r, (c, d, x, y, z) => {
        const u = d + smooth(x * 0.45 + y * 0.3, z * 0.45 - y * 0.3, s + 905) * 0.9;
        if (!vox[c] || y >= col[c & 255] - 4) return;
        if (u > r - 0.1) return;
        vox[c] = u > r - 1.1 ? M.BASALT : u > r - 2 ? M.LIME : u > r - 2.9 ? M.AMETHYST : 0;
      });
    }
  }

  private readonly springCells = new Map<number, Spring[]>();
  /** Nascentes de uma casa da grade: uma em parede de morro, uma no teto da caverna rasa ou média. */
  private springsIn(gx: number, gz: number): Spring[] {
    const key = chunkId(gx, gz);
    const seen = this.springCells.get(key);
    if (seen) return seen;
    const out: Spring[] = [];
    this.springCells.set(key, out);
    const s = this.seed + 1700;
    // Morro: procura um degrau alto o bastante para a água cair.
    for (let q = 0; q < 28 && !out.length; q++) {
      const x = gx * SPRING + 3 + Math.floor(hash01(gx, gz, s + q * 3) * (SPRING - 6));
      const z = gz * SPRING + 3 + Math.floor(hash01(gx, gz, s + q * 3 + 1) * (SPRING - 6));
      this.probe(x, z);
      const h = this.pH;
      const b = this.pB;
      if (h < WATER + 6 || b === B.vulcao || b === B.deserto || b === B.gelo || this.pRoad < 9) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const low = this.heightAt(x + dx, z + dz);
        if (h - low < 2 || h - this.heightAt(x + dx * 4, z + dz * 4) < 5) continue;
        if (this.guard(x, z) || this.guard(x + dx * 3, z + dz * 3)) break;
        out.push({ x, y: h - 2, z });
        break;
      }
    }
    for (let k = 0; k < 2; k++) {
      if (hash01(gx, gz, s + 150 + k) > 0.55) continue;
      for (let q = 0; q < 8; q++) {
        const x = gx * SPRING + Math.floor(hash01(gx, gz, s + 160 + k * 20 + q * 2) * SPRING);
        const z = gz * SPRING + Math.floor(hash01(gx, gz, s + 161 + k * 20 + q * 2) * SPRING);
        const ends = this.endsNear(k, x, z, 32);
        if (ends.some((e) => Math.hypot(e.x - x, e.z - z) < 16) || !this.caveCol(k, x, z, ends) || this.cTop - this.cFloor < 5) continue;
        if (this.cTop > this.heightAt(x, z) - 6) continue;
        out.push({ x, y: this.cTop, z });
        break;
      }
    }
    return out;
  }

  /** Nascentes a até `r` blocos. */
  springsNear(x: number, z: number, r: number): Spring[] {
    const out: Spring[] = [];
    for (let gz = Math.floor((z - r) / SPRING); gz <= (z + r) / SPRING; gz++) for (let gx = Math.floor((x - r) / SPRING); gx <= (x + r) / SPRING; gx++) {
      for (const p of this.springsIn(gx, gz)) if (Math.hypot(p.x - x, p.z - z) <= r) out.push(p);
    }
    return out;
  }

  // ----------------------------------------------------------------- pedaços

  chunk(cx: number, cz: number): Chunk {
    const last = this.last;
    if (last && last.cx === cx && last.cz === cz) return last;
    const id = chunkId(cx, cz);
    let c = this.chunks.get(id);
    if (!c) this.chunks.set(id, (c = this.generate(cx, cz)));
    return (this.last = c);
  }

  /** O pedaço deste ponto já está pronto? Quem não tem pressa pergunta antes, para não gerar na hora. */
  has(x: number, z: number): boolean {
    return this.chunks.has(chunkId(Math.floor(x) >> 4, Math.floor(z) >> 4));
  }

  /** Aos olhos de quem está na superfície, uma mina do jogador também é uma boca. */
  mineAt(cx: number, cz: number) {
    const marks = this.marks.get(chunkId(cx, cz));
    if (!marks) return false;
    for (const key of marks) {
      if (Math.floor(key / SLICE) === CAVE_TOP && !this.placed.has(key)) return true;
    }
    return false;
  }

  /** Pedaços de colisão ativos nesta cópia. O horizonte é uma malha separada. */
  get activeChunks() {
    return this.chunks.size;
  }

  /** Recebe um pedaço gerado em outra cópia deste mundo. */
  adopt(c: Chunk) {
    this.chunks.set(chunkId(c.cx, c.cz), c);
    if (c.molten?.length) this.lavaRevision++;
    this.last = null;
  }

  /** Solta da memória o que ficou longe. As edições do jogador ficam guardadas à parte. */
  forget(x: number, z: number, keep: number) {
    const cx = x / CHUNK;
    const cz = z / CHUNK;
    this.last = null;
    for (const [id, c] of this.chunks) if (Math.max(Math.abs(c.cx - cx), Math.abs(c.cz - cz)) >= keep) this.chunks.delete(id);
    // Guarde a localização, libere a planta quando o sítio ficar fora do horizonte.
    for (const site of SITES) {
      if (Math.hypot(site.x - x, site.z - z) > 416 + site.r) this.plans.delete(site.id);
    }
    const reach = keep * CHUNK + 32;
    for (const key of this.plans.keys()) {
      if (!key.startsWith("m")) continue;
      const m = this.minis.get(Number(key.slice(1)));
      if (!m || Math.max(Math.abs(m.x - x), Math.abs(m.z - z)) > reach) this.plans.delete(key);
    }
    // Quem anda muito não pode encher a memória com sorteios já feitos: eles se repetem iguais.
    if (this.minis.size > 3000) {
      this.minis.clear();
      this.plans.clear();
    }
    if (this.links.size > 4000) this.links.clear();
    if (this.veinCells.size > 24000) this.veinCells.clear();
    if (this.springCells.size > 2000) this.springCells.clear();
    if (this.regions.size > 900) this.regions.clear();
  }

  /** Gera uma única vez as rochas de Y negativo para um pedaço em exploração. */
  deepCells(c: Chunk): Uint8Array {
    if (c.deep) return c.deep;
    const vox = new Uint8Array(-MIN_Y * 256);
    const x0 = c.cx * CHUNK, z0 = c.cz * CHUNK;
    for (let i = 0; i < 256; i++) {
      const x = x0 + (i & 15), z = z0 + (i >> 4);
      // Faixas que ondulam através das fronteiras dos pedaços, com lentes de outra rocha.
      const fold = Math.floor(smooth(x * 0.043, z * 0.043, this.seed + 4012) * 10) - 5;
      let bottom = 0;
      for (let k = 0; k < STRATA.length; k++) {
        const [main, secondary] = STRATA[k];
        const top = bottom;
        bottom = k === STRATA.length - 1 ? MIN_Y : -24 * (k + 1) + fold;
        const width = Math.floor(smooth(x * 0.077, z * 0.077, this.seed + 4030 + k) * 8);
        const middle = Math.floor((top + bottom) / 2) + Math.floor(fold * 0.6);
        for (let y = bottom; y < top; y++) {
          vox[i + (y - MIN_Y) * 256] = Math.abs(y - middle) < width * 0.5 ? secondary : main;
        }
      }
    }
    this.enrich(vox, c.col, c.bio, c.cx, c.cz, true);
    this.hollow(vox, c.col, x0, z0, true);
    c.deep = vox;
    this.overlay(c.cx, c.cz, vox, MIN_Y);
    this.surveyLights(c);
    return vox;
  }

  /** Reaplica as obras e minas só na parte do pedaço que foi gerada. */
  private overlay(cx: number, cz: number, vox: Uint8Array, base: number) {
    const put = (k: number, mat: number, generatedDoor = false) => {
      const [x, y, z] = cellAt(k);
      if (x >> 4 !== cx || z >> 4 !== cz || y < base || y >= base + vox.length / 256) return;
      const i = (x & 15) + (z & 15) * CHUNK + (y - base) * 256;
      // Se a planta mudou, uma antiga porta da cidade não substitui a parede nova.
      if (!generatedDoor || (isDoor(vox[i]) && swingDoor(vox[i]) === mat)) vox[i] = mat;
    };
    for (const [k,m] of this.fixed) put(k,m);
    for (const k of this.marks.get(chunkId(cx,cz)) ?? []) {
      const t = this.placed.get(k);
      const door = this.doors.get(k);
      if (door) put(k, door, t === undefined);
      else put(k, t === undefined ? M.AIR : (PLACED[t] ?? M.DIRT));
    }
  }

  private generate(cx: number, cz: number): Chunk {
    const x0 = cx * CHUNK;
    const z0 = cz * CHUNK;
    const vox = new Uint8Array(CHUNK * CHUNK * MAX_Y);
    const col = new Uint8Array(CHUNK * CHUNK);
    const bio = new Uint8Array(CHUNK * CHUNK);
    const P = CHUNK + 2;
    const hs = new Int16Array(P * P);
    for (let z = -1; z <= CHUNK; z++) for (let x = -1; x <= CHUNK; x++) {
      if (x >= 0 && z >= 0 && x < CHUNK && z < CHUNK) continue;
      this.probe(x0 + x, z0 + z);
      hs[x + 1 + (z + 1) * P] = this.pH;
    }
    // Primeiro todas as alturas, depois o material, que depende da inclinação.
    const w = new Float32Array(CHUNK * CHUNK * this.pW.length);
    const road = new Float32Array(CHUNK * CHUNK);
    const cone = new Int32Array(CHUNK * CHUNK * 2);
    for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) {
      const i = x + z * CHUNK;
      this.probe(x0 + x, z0 + z);
      hs[x + 1 + (z + 1) * P] = this.pH;
      bio[i] = this.pB;
      road[i] = this.pRoad;
      cone[i * 2] = this.pVx;
      cone[i * 2 + 1] = this.pVz;
      w.set(this.pW, i * this.pW.length);
    }
    const mat: [number, number, number] = [0, 0, 0];
    for (let z = 0; z < CHUNK; z++) for (let x = 0; x < CHUNK; x++) {
      const i = x + z * CHUNK;
      const p = x + 1 + (z + 1) * P;
      let h = hs[p];
      const drop = h - Math.min(hs[p - 1], hs[p + 1], hs[p - P], hs[p + P]);
      this.pB = bio[i];
      this.pRoad = road[i];
      this.pVx = cone[i * 2];
      this.pVz = cone[i * 2 + 1];
      this.pW.set(w.subarray(i * this.pW.length, (i + 1) * this.pW.length));
      this.surface(x0 + x, z0 + z, h, drop, mat);
      // No gelo a água congela e dá para andar por cima.
      const frozen = h < WATER && this.frozen(x0 + x, z0 + z);
      if (frozen) {
        for (let y = h; y < WATER - 1; y++) vox[i + y * 256] = M.STONE;
        h = WATER;
        mat[0] = M.ICE;
        mat[1] = M.ICE;
      }
      col[i] = h;
      const deep = h - 4 + (h32(x0 + x, z0 + z, 3) & 1);
      for (let y = frozen ? WATER - 1 : 0; y < h; y++) {
        vox[i + y * 256] = y === h - 1 ? mat[0] : y >= deep ? mat[1] : y < 21 + (h32(x0 + x, y, z0 + z) & 1) ? M.CORE : y < 36 + (h32(x0 + x, y, z0 + z) & 1) ? M.DEEP : mat[2];
      }
      if (frozen) for (let y = 0; y < hs[p]; y++) vox[i + y * 256] = y < 21 ? M.CORE : y < 36 ? M.DEEP : M.STONE;
    }

    this.enrich(vox, col, bio, cx, cz);
    this.hollow(vox, col, x0, z0);
    for (const p of this.springsNear(x0 + 8, z0 + 8, 12)) {
      if (p.x >> 4 === cx && p.z >> 4 === cz) vox[(p.x & 15) + (p.z & 15) * CHUNK + p.y * 256] = 0;
    }

    for (let z = z0 - 7; z < z0 + CHUNK + 7; z++) for (let x = x0 - 7; x < x0 + CHUNK + 7; x++) {
      const t = this.treeAt(x, z);
      if (!t) continue;
      this.growTree(t, (px, py, pz, m) => {
        const lx = px - x0;
        const lz = pz - z0;
        if (lx < 0 || lz < 0 || lx >= CHUNK || lz >= CHUNK || py < 0 || py >= MAX_Y) return;
        const k = lx + lz * CHUNK + py * 256;
        const old = vox[k];
        if (old === 0 || (DEFS[old].kind === "leaf" && m === t.log)) vox[k] = m;
      });
    }

    const stamp = (p: Blueprint, ox: number, oy: number, oz: number) => {
      for (let z = 0; z < CHUNK; z++) {
        const bz = z0 + z - oz;
        if (bz < -p.r || bz > p.r) continue;
        for (let x = 0; x < CHUNK; x++) {
          const bx = x0 + x - ox;
          if (bx < -p.r || bx > p.r) continue;
          const i = x + z * CHUNK;
          for (let y = p.low; y < p.high; y++) {
            const m = p.at(bx, y, bz);
            const wy = oy + y;
            if (m && wy >= 0 && wy < MAX_Y) vox[i + wy * 256] = m === CARVE ? 0 : m;
          }
          if (p.base && p.at(bx, 0, bz) && p.at(bx, 0, bz) !== CARVE) {
            for (let wy = oy - 1; wy > 2 && !vox[i + wy * 256]; wy--) vox[i + wy * 256] = p.base;
          }
        }
      }
    };
    const local = this.minisIn(x0, z0, x0 + CHUNK - 1, z0 + CHUNK - 1);
    for (const m of local) if (!m.kind) stamp(m.plan(), m.x, m.y - 1, m.z);
    if (beyond(x0, z0) < 0) for (const s of SITES) {
      // A clareira contém todo o molde. Não alocar três cidades ao abrir a fogueira.
      const south = s === SHRINE ? HOLY_YARD.dz + HOLY_YARD.r + 2 : s.flat;
      if (s.x + s.flat < x0 || s.x - s.flat >= x0 + CHUNK || s.z + south < z0 || s.z - s.flat >= z0 + CHUNK) continue;
      stamp(this.sitePlan(s), s.x, s.y, s.z);
    }

    if (this.useSky && !this.ruined) for (const s of SKY_ISLANDS) {
      if (s.x+s.r<x0 || s.x-s.r>=x0+CHUNK || s.z+s.r<z0 || s.z-s.r>=z0+CHUNK) continue;
      stamp(skyPlan(s),s.x,s.y,s.z);
    }
    this.overlay(cx, cz, vox, 0);
    if (this.ruined) {
      wear(vox, col, x0, z0, this.seed);
      // As fachadas partidas já foram desenhadas assim. Envelhecê-las outra
      // vez decapitaria os arcos e mudaria a silhueta vista de longe.
      for (const m of local) if (m.kind) stamp(m.plan(), m.x, m.y - 1, m.z);
    }
    const c: Chunk = { cx, cz, vox, col, bio, low: 0, high: 0, lights: [] };
    this.survey(c);
    return c;
  }

  /** Mede a faixa ocupada e junta as luzes do pedaço. */
  private survey(c: Chunk) {
    let high = 0;
    for (let i = c.vox.length - 1; i >= 0; i--) {
      if (c.vox[i]) {
        high = (i >> 8) + 1;
        break;
      }
    }
    c.high = high;
    let low = MAX_Y;
    let bottom = CAVE_TOP;
    for (let i = 0; i < 256; i++) {
      // O mergulho não carrega a malha de caverna. Inclua o leito no
      // pedaço de superfície, mesmo se ele estiver abaixo do andar 50.
      let y = Math.min(c.col[i], high);
      while (y > 1 && !c.vox[i + (y - 1) * 256]) y--;
      if (c.col[i] <= CAVE_TOP) bottom = Math.min(bottom, y - 1);
      low = Math.min(low, y);
      for (let q = CAVE_TOP; q < y - 1; q++) if (!c.vox[i + q * 256]) {
        low = Math.min(low, q);
        break;
      }
    }
    c.low = Math.max(1, bottom, low - 1);
    this.surveyLights(c);
  }

  private surveyLights(c: Chunk) {
    c.lights = [];
    if (c.molten?.length) this.lavaRevision++;
    c.molten = undefined;
    this.findLights(c, c.vox, 0, c.high);
    if (c.deep) this.findLights(c, c.deep, MIN_Y, -MIN_Y);
  }

  private findLights(c: Chunk, vox: Uint8Array, base: number, height: number) {
    for (let i = 0; i < height * 256; i++) {
      if (!vox[i]) continue;
      const l = DEFS[vox[i]].light;
      if (!l) continue;
      const x = c.cx * CHUNK + (i & 15);
      const z = c.cz * CHUNK + ((i >> 4) & 15);
      const y = base + (i >> 8);
      // Lago de lava e parede de janela não precisam de uma luz por bloco.
      const m = vox[i];
      if (m === M.LAVA) {
        if (!c.molten) { c.molten = []; this.lavaRevision++; }
        c.molten.push(cellKey(x, y, z));
      }
      if (!ALWAYS_LIT[m] && h32(x, z, y) % (m === M.LAVA || m === M.WINDOW || m === M.MAGMA ? 5 : m === M.AMETHYST ? 8 : 3)) continue;
      // Enterrado por todos os lados não ilumina ninguém.
      const lx = i & 15;
      const lz = (i >> 4) & 15;
      if (lx > 0 && lx < 15 && lz > 0 && lz < 15 && y < MAX_Y - 1 && vox[i + 1] && vox[i - 1] && vox[i + 16] && vox[i - 16] && vox[i + 256] && vox[i - 256]) continue;
      if (i + 256 < vox.length && vox[i] === M.LAVA && vox[i + 256]) continue;
      c.lights.push(x + 0.5, y + 0.5, z + 0.5, l[0], l[1], l[2]);
    }
  }

  // --------------------------------------------------------------- consultas

  inBounds(x: number, y: number, z: number): boolean {
    return Math.abs(x) < LIMIT && Math.abs(z) < LIMIT && y >= MIN_Y && y < MAX_Y;
  }

  private biomeIndex(x: number, z: number): number {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const c = this.chunks.get(chunkId(ix >> 4, iz >> 4));
    if (c) return c.bio[(ix & 15) + (iz & 15) * CHUNK];
    if (this.useBoreal && this.lakeWeight(ix, iz) >= 0.5) return B.gelo;
    this.climate(ix, iz);
    return this.pB;
  }

  biomeId(x: number, z: number): BiomeId {
    return BIOMES[this.biomeIndex(x, z)].id;
  }

  biomeName(x: number, z: number): string {
    if (this.useBoreal && inBorealLake(x, z) && this.lakeWeight(x, z) >= 0.5) return "Lago do Eclipse";
    return BIOMES[this.biomeIndex(x, z)].name;
  }

  /** Altura natural do chão (primeira célula livre). */
  groundColumn(x: number, z: number): number {
    return this.chunk(x >> 4, z >> 4).col[(x & 15) + (z & 15) * CHUNK];
  }

  /** O que ocupa a célula. 0 = nada. */
  cell(x: number, y: number, z: number): number {
    if (y < MIN_Y || y >= MAX_Y) return M.AIR;
    const c = this.chunk(x >> 4, z >> 4);
    const i = (x & 15) + (z & 15) * CHUNK;
    return y < 0 ? this.deepCells(c)[i + (y - MIN_Y) * 256] : c.vox[i + y * 256];
  }

  /** Sem abrir galerias ou criar pedaços só para consultar um fluido. */
  moltenAt(x: number, y: number, z: number): boolean {
    const c = this.chunks.get(chunkId(x >> 4, z >> 4));
    if (!c?.molten || y < MIN_Y || y >= MAX_Y) return false;
    const i = (x & 15) + (z & 15) * CHUNK;
    return (y < 0 ? c.deep?.[i + (y - MIN_Y) * 256] : c.vox[i + y * 256]) === M.LAVA;
  }

  *lavaNear(x: number, z: number, r: number, y?: number): Generator<Cell> {
    for (let cz = Math.floor(z-r) >> 4; cz <= Math.floor(z+r) >> 4; cz++)
      for (let cx = Math.floor(x-r) >> 4; cx <= Math.floor(x+r) >> 4; cx++) {
        const keys = this.chunks.get(chunkId(cx,cz))?.molten;
        if (!keys) continue;
        for (const key of keys) {
          const [a,b,c] = cellAt(key);
          if (y !== undefined && (b < y - 24 || b > y + 48)) continue;
          if ((a-x)**2 + (c-z)**2 <= r*r) yield {x:a, y:b, z:c};
        }
      }
  }

  solid(x: number, y: number, z: number): boolean {
    if (y < MIN_Y) return false;
    const m = this.cell(x, y, z);
    return ((m !== M.AIR && m !== M.LAVA && !doorOpen(m)) || (this.blockers.size > 0 && this.blockers.has(cellKey(x, y, z))));
  }

  /** Chão e construção. A câmera atravessa árvore, mas não parede. */
  wall(x: number, y: number, z: number): boolean {
    if (y < MIN_Y) return false;
    if (this.blockers.size && this.blockers.has(cellKey(x,y,z))) return true;
    const m = this.cell(x, y, z);
    if (!m || m === M.LAVA || doorOpen(m)) return false;
    const kind = DEFS[m].kind;
    return kind === "ground" || kind === "build";
  }

  /** Há linha de visão entre dois pontos? Folhagem não conta como barreira. */
  sees(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const n = Math.ceil(Math.hypot(dx, dy, dz) / 0.8);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (this.wall(Math.floor(ax + dx * t), Math.floor(ay + dy * t), Math.floor(az + dz * t))) return false;
    }
    return true;
  }

  /** Altura do chão a céu aberto ou sob a copa, nunca em cima da árvore. null = não cabe ninguém. */
  standY(x: number, z: number): number | null {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    let from = this.groundColumn(ix, iz);
    // Terraço de construção grande conta como chão.
    if (this.placeAt(x, z)) for (let i = 0; i < 10 && this.solid(ix, from, iz); i++) from++;
    const y = this.floorY(x, z, from);
    if (y < MIN_Y || this.solid(ix, Math.floor(y), iz) || this.solid(ix, Math.floor(y) + 1, iz)) return null;
    return y;
  }

  /** Piso mais alto que não passa de maxStand. Em água funda o corpo boia, a não ser que `sink`. */
  floorY(x: number, z: number, maxStand: number, sink = false): number {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    let y = Math.min(MAX_Y - 1, Math.floor(maxStand));
    for (; y >= MIN_Y; y--) if (this.solid(ix, y, iz)) break;
    // Buraco aberto até o vazio. Não crie um piso na última célula.
    const floor = y < MIN_Y ? MIN_Y - 80 : y + 1;
    return !sink && floor < WATER - 1 && maxStand >= WATER - 1 && this.isWater(ix, WATER - 1, iz) && this.isWater(ix, WATER - 2, iz) ? WATER - 1 : floor;
  }

  /** Esta célula tem água? Rio e lago têm até o fundo natural; buraco cavado, só se a água chegou nele. */
  isWater(x: number, y: number, z: number): boolean {
    if (y >= WATER || y < MIN_Y || this.cell(x, y, z)) return false;
    return y >= this.groundColumn(x, z) || this.flooded.has(cellKey(x, y, z));
  }

  /** Superfície da coluna contínua de água que contém a célula, inclusive sob um teto. */
  waterSurface(x: number, y: number, z: number): number | null {
    x = Math.floor(x);
    y = Math.floor(y);
    z = Math.floor(z);
    if (!this.isWater(x, y, z)) return null;
    while (y + 1 < WATER && this.isWater(x, y + 1, z)) y++;
    return y + 1 - WATER_GAP;
  }

  private naturalWater(k: number): boolean {
    if (k < 0 || k >= WATER * SLICE || this.placed.has(k)) return false;
    const [x, y, z] = cellAt(k);
    if (y < CAVE_TOP + 2 && !(this.useBoreal && inBorealLake(x, z))) return false;
    // Evita gerar todos os pedaços distantes de uma partida ao rever túneis secos.
    if (!this.has(x, z)) {
      this.probe(x, z);
      if (this.pH > y || this.frozen(x, z)) return false;
    }
    return y >= this.groundColumn(x, z) && !this.cell(x, y, z);
  }

  /** Reavalia os dois lados de cada barragem. Um canal só fica cheio enquanto
   * alguma célula tiver contato com o rio, lago ou mar. Agrupa edições ocorridas
   * antes da consulta (carga, restauração e desabamento) numa única busca. */
  private updateFlood() {
    const seen = new Set<number>();
    const open = (k: number) => k >= MIN_Y * SLICE && k < WATER * SLICE && this.carved.has(k) && !this.placed.has(k);
    const visit = (start: number) => {
      if (seen.has(start) || !open(start)) return;
      const channel = [start];
      seen.add(start);
      let wet = false;
      for (let i = 0; i < channel.length; i++) {
        const k = channel[i];
        if (!wet && this.naturalWater(k)) wet = true;
        for (const step of WATER_FACES) {
          const next = k + step;
          if (seen.has(next)) continue;
          if (open(next)) {
            seen.add(next);
            channel.push(next);
          } else if (!wet && this.naturalWater(next)) wet = true;
        }
      }
      for (const k of channel) {
        if (wet) this.wetCells.add(k);
        else this.wetCells.delete(k);
      }
    };

    for (const k of this.waterDirty) this.wetCells.delete(k);
    for (const k of this.waterDirty) {
      visit(k);
      for (const step of WATER_FACES) visit(k + step);
    }
    this.waterDirty.clear();
  }

  /** Nome do lugar protegido em (x, z), onde ninguém cava nem ergue. null = livre. */
  guard(x: number, z: number, y?: number): string | null {
    if (this.ruined) return UNDER_NAME;
    // As fundações são protegidas, mas a cidade não bloqueia a mina inteira.
    if (y !== undefined && y < 36) return null;
    if (this.useSky && y !== undefined && y>=95 && islandHere({x,y,z})) return null;
    const site = this.placeAt(x, z);
    if (site) return site.name;
    if (Math.hypot(x - SPAWN_X, z - SPAWN_Z) < 14) return "Fogueira";
    for (const l of [...this.lairs, ...this.secretLairs]) if (Math.hypot(x - l.x, z - l.z) < l.r + 3) return "Covil";
    if (this.linksNear(0, x, z, 11).length) return "Boca de caverna";
    for (const m of this.minisIn(x, z, x, z)) return m.name;
    return null;
  }

  guarded(x: number, z: number, y?: number): boolean {
    return this.guard(x, z, y) !== null;
  }

  private pendingSurvey?: Set<Chunk>;

  /** Uma leitura de altura e luz por pedaço editado, mesmo ao erguer uma casa. */
  batchEdits<T>(apply: () => T): T {
    if (this.pendingSurvey) return apply();
    const dirty = this.pendingSurvey = new Set<Chunk>();
    try { return apply(); }
    finally {
      this.pendingSurvey = undefined;
      for (const c of dirty) this.survey(c);
    }
  }

  private write(x: number, y: number, z: number, m: number) {
    const c = this.chunk(x >> 4, z >> 4);
    const i = (x & 15) + (z & 15) * CHUNK + (y<0 ? y-MIN_Y : y)*256;
    const vox = y<0 ? this.deepCells(c) : c.vox;
    const previous = vox[i];
    vox[i] = m;
    // Girar a folha não mexe na altura nem nas fontes de luz.
    if (previous === m || (isDoor(previous) && isDoor(m))) return;
    if (this.pendingSurvey) this.pendingSurvey.add(c);
    else if (y < 0) this.surveyLights(c);
    else this.survey(c);
  }

  private readonly lampChunks = new Map<number, Set<number>>();
  lampNear(x: number, y: number, z: number, r: number): boolean {
    const x0 = Math.floor((x-r)/CHUNK), z0 = Math.floor((z-r)/CHUNK);
    const x1 = Math.floor((x+r)/CHUNK), z1 = Math.floor((z+r)/CHUNK);
    for (let cz=z0; cz<=z1; cz++) for (let cx=x0; cx<=x1; cx++) {
      const lamps = this.lampChunks.get(chunkId(cx,cz));
      if (!lamps) continue;
      for (const k of lamps) {
        const [a,b,c] = cellAt(k);
        if (Math.abs(b-y)<8 && (a+.5-x)**2+(c+.5-z)**2 < r*r) return true;
      }
    }
    return false;
  }

  /** Índice em BLOCKS do que esta célula entrega ao ser quebrada. */
  dropAt(x: number, y: number, z: number): number {
    return this.placed.get(cellKey(x, y, z)) ?? DEFS[this.cell(x, y, z)]?.drop ?? 0;
  }

  /** Muda uma folha por inteiro. A linha que monta a malha recebe os mesmos dois bytes. */
  private writeDoor(x: number, y: number, z: number, m: number, slot?: number) {
    this.batchEdits(() => {
      for (let h = 0; h < 2; h++) {
        const k = cellKey(x, y + h, z);
        const material = m ? m + h : 0;
        const door = slot !== undefined || doorOpen(material) ? material : undefined;
        if (door) this.doors.set(k, door);
        else this.doors.delete(k);
        if (slot !== undefined && m) this.placed.set(k, slot);
        else this.placed.delete(k);
        this.write(x, y + h, z, material);
        this.remember(k);
        this.onEdit?.({ k, t: this.placed.get(k) ?? -1, cut: this.carved.has(k), door });
      }
    });
  }

  /** A maçaneta de uma porta dupla move as duas folhas, mesmo entre pedaços. */
  doorLeaves(x: number, y: number, z: number): Cell[] {
    const m = this.cell(x, y, z);
    if (!isDoor(m)) return [];
    if (doorTop(m)) y--;
    const base = this.cell(x, y, z);
    if (!isDoor(base) || doorTop(base) || this.cell(x, y + 1, z) !== base + 1) return [];
    const leaves = [{ x, y, z }];
    const alongZ = doorAlongZ(base), sign = doorRight(base) ? -1 : 1;
    const a = x + (alongZ ? 0 : sign), b = z + (alongZ ? sign : 0);
    const pair = doorMaterial(alongZ, !doorRight(base));
    const other = this.cell(a, y, b);
    if (other === (doorOpen(base) ? swingDoor(pair) : pair) && this.cell(a, y + 1, b) === other + 1 &&
        this.placed.get(cellKey(x, y, z)) === this.placed.get(cellKey(a, y, b))) leaves.push({ x: a, y, z: b });
    return leaves;
  }

  toggleDoor(x: number, y: number, z: number, occupied: (c: Cell) => boolean = () => false): Cell[] {
    const leaves = this.doorLeaves(x, y, z);
    if (doorOpen(this.cell(x, y, z)) && leaves.some(occupied)) return [];
    for (const c of leaves) {
      const m = this.cell(c.x, c.y, c.z);
      this.writeDoor(c.x, c.y, c.z, swingDoor(m), this.placed.get(cellKey(c.x, c.y, c.z)));
    }
    return leaves;
  }

  /** Quebra e devolve o índice em BLOCKS do que caiu. */
  breakCell(x: number, y: number, z: number): number | null {
    if (!this.inBounds(x, y, z)) return null;
    const guard = this.guard(x, z, y);
    if (guard && !(guard === "Covil" && this.placed.has(cellKey(x, y, z)))) return null;
    const m = this.cell(x, y, z);
    if (!m) return null;
    const k = cellKey(x, y, z);
    const placed = this.placed.get(k);
    if (isDoor(m)) {
      if (placed === undefined || !this.doorLeaves(x, y, z).length) return null;
      this.writeDoor(x, y - Number(doorTop(m)), z, 0);
      return placed;
    }
    // Tirar o piso não pode deixar uma porta flutuando.
    if (isDoor(this.cell(x, y + 1, z))) return null;
    this.write(x, y, z, 0);
    if (placed !== undefined) this.placed.delete(k);
    else this.carved.add(k);
    this.remember(k);
    this.onEdit?.({ k, t: -1, cut: this.carved.has(k) });
    return placed ?? DEFS[m].drop;
  }

  placeCell(x: number, y: number, z: number, block: number, quench = false, alongZ = false): boolean {
    // Água e lava não são blocos sólidos. Um índice inválido nunca vira terra.
    if (!Number.isInteger(block) || block < 0 || block >= PLACED.length || !PLACED[block] || PLACED[block] === M.SEED || !this.inBounds(x, y, z)) return false;
    if (this.guarded(x, z, y)) return false;
    if (this.solid(x, y, z) || isDoor(this.cell(x, y, z))) return false;
    if (PLACED[block] === M.DOOR) {
      if (!this.inBounds(x, y + 1, z) || this.guarded(x, z, y + 1) ||
          !this.solid(x, y - 1, z) || !this.cell(x, y - 1, z) || isDoor(this.cell(x, y - 1, z)) ||
          this.cell(x, y, z) || this.cell(x, y + 1, z) || this.solid(x, y + 1, z) ||
          this.isWater(x, y, z) || this.isWater(x, y + 1, z)) return false;
      // A dupla pode começar por qualquer lado. Nunca tome uma folha de outro par.
      const dx = Number(!alongZ), dz = Number(alongZ);
      const same = (sign: number) => {
        const a = x + dx*sign, b = z + dz*sign;
        const m = this.cell(a, y, b);
        return this.placed.get(cellKey(a,y,b)) === block && isDoor(m) && !doorTop(m) &&
          !doorOpen(m) && doorAlongZ(m)===alongZ && this.doorLeaves(a,y,b).length===1;
      };
      const right = same(-1);
      if (right || same(1)) {
        const a=x+(right?-dx:dx), b=z+(right?-dz:dz);
        const needed = doorMaterial(alongZ,!right);
        if (this.cell(a,y,b)!==needed) this.writeDoor(a,y,b,needed,block);
      }
      this.writeDoor(x, y, z, doorMaterial(alongZ, right), block);
      return true;
    }
    const source = this.moltenAt(x, y, z);
    if (source && !(quench && PLACED[block] === M.OBSIDIAN)) return false;
    if (!source && !this.solid(x, y - 1, z) && !this.solid(x, y + 1, z) && !this.solid(x + 1, y, z) && !this.solid(x - 1, y, z) && !this.solid(x, y, z + 1) && !this.solid(x, y, z - 1)) {
      return false;
    }
    const k = cellKey(x, y, z);
    if (source) this.carved.add(k);
    this.placed.set(k, block);
    this.remember(k);
    this.onEdit?.({ k, t: block, cut: this.carved.has(k) });
    this.write(x, y, z, PLACED[block] ?? M.DIRT);
    return true;
  }

  /** Areia e cascalho sem apoio descem até o próximo piso. Devolve as células que mudaram. */
  settle(x: number, y: number, z: number, keepOut: (y: number) => boolean): Cell[] {
    const out: Cell[] = [];
    if (this.guarded(x, z, y)) return out;
    for (let from = y; from < MAX_Y && out.length < 80; from++) {
      const m = this.cell(x, from, z);
      if (!m) {
        if (from > y) break;
        continue;
      }
      if (!DEFS[m].loose) break;
      let to = from;
      while (to >= MIN_Y && !this.solid(x, to - 1, z) && !isDoor(this.cell(x, to - 1, z)) && !this.moltenAt(x, to - 1, z) && !keepOut(to - 1)) to--;
      // Parou na cabeça de alguém: fica onde está.
      if (to === from || (to >= MIN_Y && !this.solid(x, to - 1, z))) break;
      const block = this.dropAt(x, from, z);
      if (this.breakCell(x, from, z) === null) break;
      out.push({ x, y: from, z });
      if (to >= MIN_Y && this.placeCell(x, to, z, block)) out.push({ x, y: to, z });
    }
    return out;
  }

  loadEdits(placed: { k: number; t: number }[], carved: number[], _flooded: number[] = [], doors: [number, number][] = []) {
    // Partidas antigas podem trazer água atrás de barragens. Derivamos a água
    // das obras e do terreno, mantendo o formato anterior de leitura e escrita.
    if (this.placed.size || this.carved.size) this.changes++;
    this.placed.clear();
    this.doors.clear();
    this.carved.clear();
    this.wetCells.clear();
    this.waterDirty.clear();
    this.marks.clear();
    this.lampChunks.clear();
    this.ruins = undefined;
    for (const p of placed) this.placed.set(p.k, p.t);
    // O save tem um só item por porta. A metade superior ocupa a célula
    // para a física e a mineração, mas não é um segundo item reembolsável.
    for (const [k, m] of doors) {
      if (!Number.isSafeInteger(k) || !isDoor(m) || doorTop(m) || !Number.isInteger(m)) continue;
      const [x, y, z] = cellAt(k);
      if (!this.inBounds(x, y, z) || !this.inBounds(x, y + 1, z) || this.placed.has(k + SLICE)) continue;
      const t = this.placed.get(k);
      if (t !== undefined && PLACED[t] !== M.DOOR) continue;
      if (t !== undefined) this.placed.set(k + SLICE, t);
      this.doors.set(k, m);
      this.doors.set(k + SLICE, m + 1);
    }
    // Quem só restaurar a lista de blocos ainda recebe uma porta fechada.
    for (const { k, t } of placed) {
      if (PLACED[t] !== M.DOOR || this.doors.has(k)) continue;
      if (this.placed.has(k + SLICE) || Math.floor(k / SLICE) >= MAX_Y - 1) {
        this.placed.delete(k);
        continue;
      }
      this.placed.set(k + SLICE, t);
      this.doors.set(k, M.DOOR);
      this.doors.set(k + SLICE, M.DOOR_TOP);
    }
    for (const k of this.doors.keys()) if (!this.placed.has(k)) this.remember(k);
    for (const c of carved) this.carved.add(c);
    for (const k of this.placed.keys()) this.remember(k);
    for (const k of this.carved) this.remember(k);
    this.chunks.clear();
    this.last = null;
  }

  exportEdits() {
    const placed: { k: number; t: number }[] = [];
    for (const [k, t] of this.placed) if (!doorTop(this.doors.get(k) ?? 0)) placed.push({ k, t });
    const doors = [...this.doors].filter(([, m]) => !doorTop(m));
    return { placed, carved: [...this.carved], flooded: [...this.flooded], doors };
  }
}
