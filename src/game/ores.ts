import type { BiomeId } from "@/game/content";

export const ORE_IDS = [
  "carvao",
  "cobre",
  "ferro",
  "prata",
  "ouro",
  "mitril",
  "gelaria",
  "umbrita",
  "solarita",
  "adamante",
  "draconita",
] as const;
export type OreId = (typeof ORE_IDS)[number];

export type OreDef = {
  id: OreId;
  name: string;
  /** Cor do metal, na rocha e na lâmina. */
  color: number;
  glow: boolean;
  /** Nível de picareta que arranca. */
  need: number;
  /** Batidas com a picareta mínima. Cada nível acima tira uma. */
  hits: number;
  xp: number;
  /** Segundos até o veio renascer. */
  back: number;
};

export const ORES: Record<OreId, OreDef> = {
  carvao: { id: "carvao", name: "Carvão", color: 0x24211f, glow: false, need: 1, hits: 3, xp: 3, back: 150 },
  cobre: { id: "cobre", name: "Cobre", color: 0xc9743c, glow: false, need: 1, hits: 4, xp: 4, back: 180 },
  ferro: { id: "ferro", name: "Ferro", color: 0xb9a596, glow: false, need: 2, hits: 5, xp: 6, back: 240 },
  prata: { id: "prata", name: "Prata", color: 0xdfe6ec, glow: false, need: 3, hits: 5, xp: 9, back: 320 },
  ouro: { id: "ouro", name: "Ouro", color: 0xf0bb3a, glow: false, need: 3, hits: 6, xp: 11, back: 380 },
  mitril: { id: "mitril", name: "Mitril", color: 0x7fd8d2, glow: true, need: 3, hits: 7, xp: 16, back: 480 },
  gelaria: { id: "gelaria", name: "Gelária", color: 0x8fc8ff, glow: true, need: 3, hits: 6, xp: 14, back: 480 },
  umbrita: { id: "umbrita", name: "Umbrita", color: 0x8a4fd0, glow: true, need: 4, hits: 7, xp: 18, back: 540 },
  solarita: { id: "solarita", name: "Solarita", color: 0xffe08a, glow: true, need: 4, hits: 7, xp: 18, back: 540 },
  adamante: { id: "adamante", name: "Adamante", color: 0x3fae74, glow: true, need: 4, hits: 8, xp: 24, back: 720 },
  draconita: { id: "draconita", name: "Draconita", color: 0xff5a2a, glow: true, need: 5, hits: 9, xp: 30, back: 900 },
};

/** Peso de cada minério por bioma. O gerador do mundo sorteia daqui. */
export const ORE_ROLL: Record<BiomeId, [OreId, number][]> = {
  floresta: [["carvao", 5], ["cobre", 5], ["ferro", 3]],
  pantano: [["cobre", 4], ["ferro", 5], ["carvao", 2]],
  deserto: [["cobre", 4], ["ouro", 4], ["ferro", 2]],
  gelo: [["ferro", 4], ["prata", 4], ["gelaria", 3], ["mitril", 1]],
  trevas: [["umbrita", 4], ["ferro", 3], ["carvao", 3], ["adamante", 1]],
  sagrado: [["prata", 4], ["solarita", 3], ["ouro", 2], ["mitril", 2]],
  vulcao: [["carvao", 4], ["ouro", 2], ["adamante", 2], ["draconita", 2]],
};

export type Vein = { id: number; ore: OreId; x: number; y: number; z: number };
