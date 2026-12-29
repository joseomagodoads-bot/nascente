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
  "platina",
  "cobalto",
  "nitrio",
  "oricalco",
  "magistrel",
  "verdita",
  "brejita",
  "kheprita",
  "infernita",
  "estanho",
  "zinco",
  "titanio",
  "tungstenio",
  "niquel",
] as const;
export type OreId = (typeof ORE_IDS)[number];

/** IDs persistidos. O minério solto usa o próprio OreId, inclusive em saves antigos. */
export type BarId = `barra_${Exclude<OreId, "carvao">}`;
export function refinedId(id: OreId): BarId | "coque" {
  return id === "carvao" ? "coque" : `barra_${id}`;
}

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
  adamante: { id: "adamante", name: "Adamantita", color: 0x3fae74, glow: true, need: 4, hits: 8, xp: 24, back: 720 },
  draconita: { id: "draconita", name: "Draconita", color: 0xff5a2a, glow: true, need: 5, hits: 9, xp: 30, back: 900 },
  platina: { id: "platina", name: "Platina", color: 0xe4e5fa, glow: false, need: 3, hits: 7, xp: 16, back: 490 },
  cobalto: { id: "cobalto", name: "Cobalto", color: 0x4f8af0, glow: false, need: 4, hits: 8, xp: 21, back: 630 },
  nitrio: { id: "nitrio", name: "Nítrio", color: 0x50eee0, glow: true, need: 5, hits: 10, xp: 34, back: 950 },
  oricalco: { id: "oricalco", name: "Oricalco", color: 0xff9568, glow: true, need: 6, hits: 11, xp: 46, back: 1120 },
  magistrel: { id: "magistrel", name: "Magistrel", color: 0xdca2ff, glow: true, need: 7, hits: 13, xp: 60, back: 1320 },
  verdita: { id: "verdita", name: "Verdita", color: 0xa5d852, glow: true, need: 2, hits: 5, xp: 8, back: 280 },
  brejita: { id: "brejita", name: "Brejita", color: 0x2ec294, glow: true, need: 3, hits: 6, xp: 13, back: 400 },
  kheprita: { id: "kheprita", name: "Kheprita", color: 0xffbc52, glow: true, need: 3, hits: 7, xp: 16, back: 450 },
  infernita: { id: "infernita", name: "Infernita", color: 0xff453e, glow: true, need: 6, hits: 12, xp: 47, back: 1200 },
  estanho: { id: "estanho", name: "Estanho", color: 0x92babf, glow: false, need: 1, hits: 4, xp: 4, back: 185 },
  zinco: { id: "zinco", name: "Zinco", color: 0x81a673, glow: false, need: 2, hits: 5, xp: 7, back: 260 },
  titanio: { id: "titanio", name: "Titânio", color: 0xb3a0e0, glow: false, need: 4, hits: 8, xp: 22, back: 660 },
  niquel: { id: "niquel", name: "Níquel", color: 0xb6cc82, glow: false, need: 3, hits: 6, xp: 13, back: 410 },
  tungstenio: { id: "tungstenio", name: "Tungstênio", color: 0x58698a, glow: false, need: 5, hits: 11, xp: 35, back: 960 },
};

export type Vein = { id: number; ore: OreId; x: number; y: number; z: number };
