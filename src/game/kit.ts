import type { Cost, Gear, ItemDef, ItemId, Recipe, Weapon } from "@/game/gear";
import { ORES } from "@/game/ores";

/** Uma peça por metal e espaço. Trocar o conjunto nunca troca o desgaste entre peças. */
export const SLOTS = ["elmo", "peitoral", "grevas", "botas", "escudo"] as const;
export type Slot = (typeof SLOTS)[number];
export const SLOT_NAMES = { elmo: "Elmo", peitoral: "Peitoral", grevas: "Grevas", botas: "Botas", escudo: "Escudo" };
const METALS = ["cobre", "ferro", "mitril"] as const;
type DefenseMetal = (typeof METALS)[number];
export type ArmorId = `${Slot}_${DefenseMetal}`;
export type Armor = { id: ArmorId; slot: Slot; metal: DefenseMetal; bars: number; points: number; life: number; name: string };
export type Rune = "abrigo" | "tempera";
export const RUNES = {
  abrigo: { name: "Abrigo", text: "Absorve mais 1% do golpe por nível." },
  tempera: { name: "Têmpera", text: "A peça aguenta dois, três ou quatro golpes por uso." },
};
type Plate = { wear: number; rune?: { id: Rune; level: number }; hits: number };

export const ARMOR = METALS.flatMap((metal, tier) => SLOTS.map((slot, i): Armor => ({
  id: `${slot}_${metal}`, slot, metal,
  name: SLOT_NAMES[slot] + " de " + ORES[metal].name.toLowerCase(),
  bars: [2, 4, 3, 2, 3][i],
  points: [2, 5, 3, 2, 4][i] + tier * [1, 3, 2, 1, 2][i],
  life: [100, 210, 360][tier],
})));
const lookup = new Map<string, Armor>(ARMOR.map((a) => [a.id, a]));
export const armorFor = (id: string) => lookup.get(id);

export const INFUSIONS = {
  pressa: { name: "Infusão de pressa", color: 0xf4be47, text: "Corte e mineração 20% mais rápidos por 90 s.", seconds: 90 },
  pressa_forte: { name: "Infusão de pressa intensa", color: 0xff842f, text: "Corte e mineração 40% mais rápidos por 90 s.", seconds: 90 },
  casca: { name: "Infusão de casca", color: 0x56d3cc, text: "Absorve 12% do dano direto por 60 s. Defesa total limitada a 55%.", seconds: 60 },
  fortuna: { name: "Infusão de fortuna", color: 0xde8eff, text: "Mais 25% de chance de minério extra por 60 s com a picareta em bom estado.", seconds: 60 },
};
export type Infusion = keyof typeof INFUSIONS;
export const BREWS = Object.keys(INFUSIONS) as Infusion[];
export function isBrew(id: string): id is Infusion {
  return Object.hasOwn(INFUSIONS, id);
}
export const BREW_WAIT = 8;
const ingredients: Record<Infusion, Cost> = {
  pressa: [["fruta", 1], ["b:folhas", 1]],
  pressa_forte: [["fruta", 2], ["b:cristal", 1]],
  casca: [["b:tronco", 1], ["b:musgo", 1]],
  fortuna: [["b:ametista", 1], ["b:cogumelo", 1]],
};

export const KIT_ITEMS: ItemDef[] = [
  ...ARMOR.map(({ id, name, metal, points }): ItemDef => ({
    id, name, color: ORES[metal].color, group: "defesa", text: `Absorve ${points}% do dano direto enquanto equipada. Não reduz veneno, queimadura ou afogamento.`,
  })),
  { id: "frasco", name: "Frasco de vidro", color: 0x92bfc9, group: "uso", text: "Leve à bancada com água e ingredientes para preparar infusões. O frasco volta ao beber." },
  ...BREWS.map((id): ItemDef => ({ id, ...INFUSIONS[id], group: "uso" })),
];

export const KIT_RECIPES: Recipe[] = [
  ...ARMOR.map(({ id, metal, bars, slot }): Recipe => ({
    id, tab: "defesa", at: "bigorna", make: { kind: "item", id, n: 1 },
    cost: [[`barra_${metal}`, bars], ["b:madeira", slot === "escudo" ? 3 : 1]],
  })),
  { id: "frasco", tab: "casa", at: "bancada", make: { kind: "item", id: "frasco", n: 2 }, cost: [["b:vidro", 2]] },
  ...BREWS.map((id): Recipe => ({
    id, tab: "casa", at: "bancada", make: { kind: "item", id, n: 1 },
    cost: [["frasco", 1], ["b:agua", 1], ...ingredients[id]],
  })),
  { id: "tonico", tab: "casa", at: "bancada", make: { kind: "item", id: "tonico", n: 1 }, cost: [["b:folhas", 2], ["b:agua", 1]] },
];

export type Kit = {
  amulet: boolean;
  worn: Partial<Record<Slot, ArmorId>>;
  pieces: Partial<Record<ArmorId, Plate>>;
  left: Record<Infusion, number>;
  wait: number;
};

const bounded = (n: unknown, cap: number) => typeof n === "number" && Number.isFinite(n) ? Math.min(cap, Math.max(0, n)) : 0;
export function readKit(raw?: Partial<Kit>, items: Gear["items"] = {}): Kit {
  const kit: Kit = {
    amulet: false, worn: {}, pieces: {}, left: { pressa: 0, pressa_forte: 0, casca: 0, fortuna: 0 }, wait: bounded(raw?.wait, BREW_WAIT),
  };
  for (const b of BREWS) kit.left[b] = bounded(raw?.left?.[b], INFUSIONS[b].seconds);
  if (kit.left.pressa_forte) kit.left.pressa = 0;
  for (const a of ARMOR) {
    if (!(Number.isSafeInteger(items[a.id]) && items[a.id]! > 0)) continue;
    items[a.id] = 1;
    const plate = raw?.pieces?.[a.id];
    const wear = Math.floor(bounded(plate?.wear, a.life));
    const p: Plate = { wear, hits: 0 };
    const rune = plate?.rune;
    if (rune && Object.hasOwn(RUNES, rune.id) && Number.isInteger(rune.level) && rune.level > 0) {
      p.rune = { id: rune.id, level: Math.min(3, rune.level) };
      if (rune.id === "tempera") p.hits = Math.floor(bounded(plate?.hits, p.rune.level));
    }
    kit.pieces[a.id] = p;
    if (raw?.worn?.[a.slot] === a.id && wear < a.life) kit.worn[a.slot] = a.id;
  }
  if (items.amuleto) {
    items.amuleto = 1;
    kit.amulet = raw?.amulet === true && !kit.worn.escudo;
  }
  return kit;
}

export function strength(g: Gear, a: Armor) {
  const plate = g.kit.pieces[a.id];
  if (!plate || !g.items[a.id] || plate.wear >= a.life) return 0;
  return a.points + (plate.rune?.id === "abrigo" ? plate.rune.level : 0);
}

export function guardPercent(g: Gear) {
  let def = g.kit.left.casca > 0 ? 12 : 0;
  for (const slot of SLOTS) {
    const id = g.kit.worn[slot];
    const a = id && armorFor(id);
    if (a && a.slot === slot) def += strength(g, a);
  }
  return Math.min(55, def);
}

export function guardHit(g: Gear, damage: number, broken: (name: string) => void): number {
  if (damage < 1) return damage;
  const reduction = guardPercent(g);
  if (!reduction) return damage;
  for (const slot of SLOTS) {
    const id = g.kit.worn[slot];
    const a = id && armorFor(id);
    const p = id && g.kit.pieces[id];
    if (!id || !a || !p || a.slot !== slot || !strength(g, a)) continue;
    if (p.rune?.id === "tempera" && ++p.hits <= p.rune.level) continue;
    p.hits = 0;
    if (++p.wear >= a.life) {
      delete g.kit.worn[slot];
      broken(a.name);
    }
  }
  return Math.max(1, damage * (1 - reduction / 100));
}

export function weaponLife(w: Weapon) {
  const base = w.metal === "pedra" ? 90 : 120 + 70 * ORES[w.metal].need;
  return base + 30 * w.quality;
}

/** Prêmio auxiliar de um inimigo natural. O minério do bestiário é entregue separadamente. */
const biomeGift: Record<import("./content").BiomeId, ItemId> = {
  floresta: "b:folhas", pantano: "b:musgo", deserto: "b:vidro", gelo: "b:cristal",
  trevas: "b:cogumelo", sagrado: "b:ametista", vulcao: "carvao",
  mata: "b:serrapilheira_densa", pedral: "b:ardosia_azul", prisma: "b:cristal_prismatico",
  savana: "b:ocre", brejoazul: "b:turfa_azul", salinas: "b:sal_gema", outono: "b:ambar",
};

export function rollTreasure(
  biome: keyof typeof biomeGift,
  depth: number,
  boss: boolean,
  lucky: boolean,
  rng: () => number = Math.random,
): [ItemId, number] | null {
  if (!boss && rng() >= 0.1 + depth * 0.04 + (lucky ? 0.1 : 0)) return null;
  const choices: [ItemId, number, number][] = boss
    ? [["pressa_forte", 1, 3], ["casca", 2, 2], ["fortuna", 1, 3], ["reparo", 3, 2]]
    : [[biomeGift[biome], 2, 5], ["pao", 1, 3], ["reparo", 1, 1], ["tonico", 1, 1]];
  if (depth) choices.push(["b:ametista", depth, depth], ["pressa", 1, 1]);
  let n = rng() * choices.reduce((sum, entry) => sum + entry[2], 0);
  for (const [id, count, weight] of choices) if ((n -= weight) < 0) return [id, count];
  return null;
}
