import type { Weapon as ClassWeapon } from "@/game/classes";
import { BLOCKS, blockIndex, type BlockId } from "@/game/content";
import { ORE_IDS, ORES, type OreId } from "@/game/ores";
import type { Plot } from "@/game/rules";

/* ------------------------------- itens ------------------------------- */

export type BarId = `barra_${Exclude<OreId, "carvao">}`;
export type ItemId = OreId | BarId | "fruta" | "pocao" | "pao" | "tonico" | `b:${BlockId}`;

export type ItemDef = { id: ItemId; name: string; color: number; group: "bloco" | "minerio" | "barra" | "uso"; text: string };

export const ITEMS: ItemDef[] = [
  { id: "pao", name: "Pão de viagem", color: 0xe2a251, group: "uso", text: "Recupera 40% da vida. Feito por Rute na feira de Valdória." },
  { id: "tonico", name: "Tônico de hortelã", color: 0x5ccdaa, group: "uso", text: "Recupera 60% do fôlego. Vendido por Íris na feira de Valdória." },
  { id: "fruta", name: "Fruta", color: 0xc8483c, group: "uso", text: "Cai das árvores. Cura 18% da vida." },
  { id: "pocao", name: "Poção", color: 0xe0476a, group: "uso", text: "Cura 50% da vida." },
  ...ORE_IDS.map((id): ItemDef => ({
    id,
    name: id === "carvao" ? ORES[id].name : `Minério de ${ORES[id].name.toLowerCase()}`,
    color: ORES[id].color,
    group: "minerio",
    text: id === "carvao" ? "Alimenta a forja." : `Funda na forja para virar barra. Pede picareta de nível ${ORES[id].need}.`,
  })),
  ...ORE_IDS.filter((id) => id !== "carvao").map((id): ItemDef => ({
    id: `barra_${id}` as BarId,
    name: `Barra de ${ORES[id].name.toLowerCase()}`,
    color: ORES[id].color,
    group: "barra",
    text: "Vira ferramenta ou arma na bigorna.",
  })),
  ...BLOCKS.map((b): ItemDef => ({ id: `b:${b.id}`, name: b.name, color: b.color, group: "bloco", text: "Bloco de construção. Só vale no seu terreno." })),
];

export function itemDef(id: ItemId): ItemDef {
  return ITEMS.find((i) => i.id === id) ?? ITEMS[0];
}

export const STACK = 200;
export const WEAPON_CAP = 24;

/* ----------------------------- ferramentas ---------------------------- */

export type ToolKind = "picareta" | "machado" | "pa";
export const TOOL_KINDS: ToolKind[] = ["picareta", "machado", "pa"];

export const TOOL_NAME: Record<ToolKind, string> = { picareta: "Picareta", machado: "Machado", pa: "Pá" };
export const TOOL_TEXT: Record<ToolKind, string> = {
  picareta: "Arranca minério e corta pedra.",
  machado: "Derruba árvore mais rápido.",
  pa: "Cava terra e areia no seu terreno.",
};

export type Metal = "pedra" | Exclude<OreId, "carvao">;

/** Nível 0 é mão vazia. O índice é o nível. */
export const TOOL_METALS: (Metal | null)[] = [null, "pedra", "cobre", "ferro", "mitril", "adamante"];

export function metalName(m: Metal): string {
  return m === "pedra" ? "Pedra" : ORES[m].name;
}
export function metalColor(m: Metal): number {
  return m === "pedra" ? 0x8d8a84 : ORES[m].color;
}

/** Ferramenta que corta cada bloco do chão. */
export function diggerFor(block: number): ToolKind {
  const id = BLOCKS[block]?.id;
  return id === "terra" || id === "areia" ? "pa" : "picareta";
}

/* -------------------------------- armas ------------------------------- */

export type Family = "espada" | "adaga" | "machado" | "martelo" | "lanca" | "foice" | "arco" | "cajado" | "oficio";

export const FAMILY_NAME: Record<Family, string> = {
  espada: "Espada",
  adaga: "Adaga",
  machado: "Machado de guerra",
  martelo: "Martelo de guerra",
  lanca: "Lança",
  foice: "Foice",
  arco: "Arco",
  cajado: "Cajado",
  oficio: "Arma de ofício",
};

/** Cada classe forja a sua arma. Classes da mesma família trocam armas entre si. */
export const ARMS: Record<ClassWeapon, { family: Family; name: string }> = {
  sword: { family: "espada", name: "Espada" },
  greatsword: { family: "espada", name: "Montante" },
  katana: { family: "espada", name: "Katana" },
  ninjato: { family: "espada", name: "Ninjato" },
  rapier: { family: "espada", name: "Rapieira" },
  runeblade: { family: "espada", name: "Lâmina rúnica" },
  hexblade: { family: "espada", name: "Lâmina maldita" },
  dagger: { family: "adaga", name: "Adaga" },
  ritual: { family: "adaga", name: "Punhal ritual" },
  greataxe: { family: "machado", name: "Machado de guerra" },
  hammer: { family: "martelo", name: "Martelo de guerra" },
  wrench: { family: "martelo", name: "Chave de guerra" },
  totem: { family: "martelo", name: "Totem" },
  lance: { family: "lanca", name: "Lança" },
  trident: { family: "lanca", name: "Tridente" },
  scythe: { family: "foice", name: "Foice" },
  bow: { family: "arco", name: "Arco" },
  staffFire: { family: "cajado", name: "Cajado de fogo" },
  staffIce: { family: "cajado", name: "Cajado de gelo" },
  staffBolt: { family: "cajado", name: "Cajado de raio" },
  staffBone: { family: "cajado", name: "Cajado de osso" },
  staffRoot: { family: "cajado", name: "Cajado de raiz" },
  staffClock: { family: "cajado", name: "Cajado do tempo" },
  wand: { family: "cajado", name: "Varinha" },
  scepter: { family: "cajado", name: "Cetro" },
  fist: { family: "oficio", name: "Manoplas" },
  pistol: { family: "oficio", name: "Pistolas" },
  whip: { family: "oficio", name: "Chicote" },
  lute: { family: "oficio", name: "Alaúde" },
  flask: { family: "oficio", name: "Frasco" },
};

export const QUALITY = [
  { name: "Tosca", mul: 0.94, color: "#a89880" },
  { name: "Comum", mul: 1, color: "#f3ead7" },
  { name: "Boa", mul: 1.07, color: "#8fb56a" },
  { name: "Rara", mul: 1.15, color: "#6aa8d6" },
  { name: "Obra-prima", mul: 1.25, color: "#e2b341" },
];

/** Nota da forja, de 0 a 1, para a qualidade da peça. */
export function qualityOf(score: number): number {
  return score < 0.3 ? 0 : score < 0.55 ? 1 : score < 0.76 ? 2 : score < 0.92 ? 3 : 4;
}

export type Perk = "" | "sangria" | "luz" | "fortuna" | "leve" | "gelo" | "vampiro" | "sol" | "peso" | "brasa";

type Edge = { dmg: number; speed: number; perk: Perk; text: string };

export const EDGE: Record<Metal, Edge> = {
  pedra: { dmg: 1.06, speed: 0.96, perk: "", text: "Pesada e barata." },
  cobre: { dmg: 1.14, speed: 1, perk: "", text: "Primeiro metal de verdade." },
  ferro: { dmg: 1.26, speed: 1, perk: "", text: "Firme, sem segredo." },
  prata: { dmg: 1.32, speed: 1.03, perk: "luz", text: "35% mais dano em morto-vivo e demônio." },
  ouro: { dmg: 1.3, speed: 1.04, perk: "fortuna", text: "15% de chance de golpe crítico, com o dobro do dano." },
  mitril: { dmg: 1.46, speed: 1.16, perk: "leve", text: "Leve: golpeia 16% mais rápido." },
  gelaria: { dmg: 1.42, speed: 1, perk: "gelo", text: "O golpe deixa o alvo lento." },
  umbrita: { dmg: 1.48, speed: 1.02, perk: "vampiro", text: "Devolve 6% do dano como vida." },
  solarita: { dmg: 1.48, speed: 1.02, perk: "sol", text: "Cada abate cura 8% da vida." },
  adamante: { dmg: 1.68, speed: 0.95, perk: "peso", text: "O golpe interrompe o ataque do monstro." },
  draconita: { dmg: 1.72, speed: 1, perk: "brasa", text: "Queima o alvo por 3 segundos." },
};

export const WEAPON_METALS = Object.keys(EDGE) as Metal[];

export type Weapon = { id: number; family: Family; metal: Metal; quality: number; plus: number };
export type Arm = { dmg: number; speed: number; color: number; glow: number; perk: Perk };

export const PLUS_MAX = 5;

export function weaponStats(w: Weapon): Arm {
  const e = EDGE[w.metal];
  const shines = w.metal !== "pedra" && ORES[w.metal].glow;
  return {
    dmg: e.dmg * QUALITY[w.quality].mul * (1 + w.plus * 0.06),
    speed: e.speed,
    color: metalColor(w.metal),
    glow: Math.min(1, (shines ? 0.3 : 0) + w.plus * 0.08),
    perk: e.perk,
  };
}

/** `held` é a arma da classe de quem olha: na mão certa, a peça leva o nome dela. */
export function weaponName(w: Weapon, held: ClassWeapon): string {
  const name = ARMS[held].family === w.family ? ARMS[held].name : FAMILY_NAME[w.family];
  return `${name} de ${metalName(w.metal).toLowerCase()}${w.plus ? ` +${w.plus}` : ""}`;
}

/* ------------------------------- receitas ------------------------------ */

export type StationKind = "bancada" | "forja" | "bigorna";
export const STATION_NAME: Record<StationKind, string> = { bancada: "Bancada", forja: "Forja", bigorna: "Bigorna" };

export type Cost = [ItemId, number][];
export type Make =
  | { kind: "item"; id: ItemId; n: number }
  | { kind: "tool"; tool: ToolKind; level: number }
  | { kind: "weapon"; metal: Metal }
  | { kind: "station"; station: StationKind };

export type Recipe = { id: string; at: StationKind; tab: "ferramentas" | "armas" | "fundir" | "casa"; make: Make; cost: Cost };

const metalCost = (m: Metal, n: number): Cost => (m === "pedra" ? [["b:pedra", n * 2]] : [[`barra_${m}`, n]]);

function buildRecipes(): Recipe[] {
  const out: Recipe[] = [];
  for (const tool of TOOL_KINDS) {
    TOOL_METALS.forEach((m, level) => {
      if (!m) return;
      const n = tool === "pa" ? 2 : 3;
      out.push({
        id: `${tool}_${m}`,
        at: m === "pedra" ? "bancada" : "bigorna",
        tab: "ferramentas",
        make: { kind: "tool", tool, level },
        cost: [...metalCost(m, m === "pedra" ? 1 : n), ["b:madeira", 2]],
      });
    });
  }
  for (const m of WEAPON_METALS) {
    out.push({
      id: `arma_${m}`,
      at: m === "pedra" ? "bancada" : "bigorna",
      tab: "armas",
      make: { kind: "weapon", metal: m },
      cost: [...metalCost(m, 4), ["b:madeira", 2]],
    });
  }
  for (const id of ORE_IDS) {
    if (id === "carvao") continue;
    out.push({
      id: `fundir_${id}`,
      at: "forja",
      tab: "fundir",
      make: { kind: "item", id: `barra_${id}`, n: 1 },
      cost: [[id, 2], ["carvao", ORES[id].need > 3 ? 2 : 1]],
    });
  }
  out.push(
    { id: "tijolo", at: "forja", tab: "fundir", make: { kind: "item", id: "b:tijolo", n: 4 }, cost: [["b:terra", 4], ["carvao", 1]] },
    { id: "pocao", at: "bancada", tab: "casa", make: { kind: "item", id: "pocao", n: 1 }, cost: [["fruta", 3]] },
    { id: "c_bancada", at: "bancada", tab: "casa", make: { kind: "station", station: "bancada" }, cost: [["b:madeira", 10]] },
    { id: "c_forja", at: "bancada", tab: "casa", make: { kind: "station", station: "forja" }, cost: [["b:pedra", 16], ["carvao", 4]] },
    { id: "c_bigorna", at: "bancada", tab: "casa", make: { kind: "station", station: "bigorna" }, cost: [["barra_ferro", 5]] },
  );
  return out;
}

export const RECIPES = buildRecipes();

export function plusCost(w: Weapon): Cost {
  return [...metalCost(w.metal, 1 + w.plus), ["carvao", 1 + w.plus]];
}

/** Custo para o marco ir ao próximo nível. O índice é o nível atual. */
export const PLOT_COST: Cost[] = [
  [["b:pedra", 24], ["barra_ferro", 4]],
  [["b:pedra", 48], ["barra_ouro", 4]],
];

/* ------------------------------- mochila ------------------------------- */

export type Station = { kind: StationKind; x: number; y: number; z: number };

export type Gear = {
  /** Identidade do jogador nas regras de terreno. */
  me: string;
  items: Partial<Record<ItemId, number>>;
  tools: Record<ToolKind, number>;
  weapons: Weapon[];
  equipped: number;
  nextWeapon: number;
  plots: Plot[];
  stations: Station[];
  /** Veios esgotados e árvores cortadas: id e a hora (ms) em que voltam. */
  veins: [number, number][];
  trees: [number, number, number, number][];
};

export function emptyGear(): Gear {
  return {
    me: `p${Math.random().toString(36).slice(2, 10)}`,
    items: { fruta: 2 },
    tools: { picareta: 0, machado: 0, pa: 0 },
    weapons: [],
    equipped: -1,
    nextWeapon: 1,
    plots: [],
    stations: [],
    veins: [],
    trees: [],
  };
}

/** Aceita save antigo ou incompleto. */
export function readGear(raw: Partial<Gear> | undefined): Gear {
  const base = emptyGear();
  if (!raw || typeof raw !== "object") return base;
  const list = <T,>(v: unknown, or: T[]): T[] => (Array.isArray(v) ? (v as T[]) : or);
  return {
    me: typeof raw.me === "string" && raw.me ? raw.me : base.me,
    items: raw.items && typeof raw.items === "object" ? raw.items : base.items,
    tools: { ...base.tools, ...raw.tools },
    weapons: list(raw.weapons, base.weapons).filter((w) => w && EDGE[w.metal] && QUALITY[w.quality] && FAMILY_NAME[w.family]),
    equipped: typeof raw.equipped === "number" ? raw.equipped : -1,
    nextWeapon: typeof raw.nextWeapon === "number" ? raw.nextWeapon : 1,
    plots: list(raw.plots, base.plots),
    stations: list(raw.stations, base.stations),
    veins: list(raw.veins, base.veins),
    trees: list(raw.trees, base.trees),
  };
}

/** O mapa mudou: terreno, veios e árvores eram de lá. As peças montadas voltam em material. */
export function leaveWorld(s: Pack) {
  for (const st of s.gear.stations) for (const [id, n] of stationCost(st.kind)) give(s, id, n);
  s.gear.plots = [];
  s.gear.stations = [];
  s.gear.veins = [];
  s.gear.trees = [];
}

export function stationCost(kind: StationKind): Cost {
  return RECIPES.find((q) => q.make.kind === "station" && q.make.station === kind)?.cost ?? [];
}

type Pack = { bag: number[]; gear: Gear };

export function countOf(s: Pack, id: ItemId): number {
  if (id.startsWith("b:")) return s.bag[blockIndex(id.slice(2) as BlockId)] ?? 0;
  return s.gear.items[id] ?? 0;
}

/** Guarda e devolve quanto coube na pilha. */
export function give(s: Pack, id: ItemId, n: number): number {
  const had = countOf(s, id);
  // Devolver uma obra pode deixar a pilha acima do limite. Não descarte o excedente.
  const now = n <= 0 ? Math.max(0, had + n) : Math.max(had, Math.min(STACK, had + n));
  if (id.startsWith("b:")) s.bag[blockIndex(id.slice(2) as BlockId)] = now;
  else s.gear.items[id] = now;
  return now - had;
}

export function canPay(s: Pack, cost: Cost): boolean {
  return cost.every(([id, n]) => countOf(s, id) >= n);
}

export function pay(s: Pack, cost: Cost): boolean {
  if (!canPay(s, cost)) return false;
  for (const [id, n] of cost) give(s, id, -n);
  return true;
}
