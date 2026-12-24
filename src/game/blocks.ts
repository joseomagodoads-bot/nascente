/** Tudo que pode ocupar uma célula do mundo, e com que textura aparece. */
export const TEX = {
  grass: 0, grassSide: 1, dirt: 2, stone: 3, sand: 4, sandstone: 5, snow: 6, snowSide: 7, ice: 8, mud: 9,
  gloom: 10, gloomRock: 11, lime: 12, marble: 13, marbleBrick: 14, ash: 15, basalt: 16, lava: 17, path: 18,
  bark: 19, barkPale: 20, logTop: 21, leaf: 22, needle: 23, cactus: 24, crystal: 25, brick: 26, cobble: 27,
  plank: 28, plaster: 29, timber: 30, roof: 31, window: 32, gold: 33, darkBrick: 34, darkWindow: 35, obsidian: 36,
  lamp: 37, soil: 38, clay: 39, cloth: 40, bone: 41, rune: 42, water: 43, hay: 44, holySide: 45, ore: 46, moss: 47, cap: 48,
  granite: 49, diorite: 50, andesite: 51, slate: 52, oreDeep: 53, gravel: 54, riverClay: 55, bedrock: 56, glass: 57,
  stoneBrick: 58, mossBrick: 59, slateBrick: 60, sandBrick: 61, carved: 62, tile: 63, amethyst: 64, metal: 65, magma: 66, shelf: 67, plain: 68,
} as const;
export const TEX_COUNT = 69;
/** Folhagem recortada, na ordem em que `makeSprites` a desenha. */
export const SPRITE = { leaf: 0, needle: 1, grass: 2, tall: 3, fern: 4, poppy: 5, daisy: 6, reed: 7, dry: 8, wheat: 9, thorn: 10, bell: 11 } as const;

export const M = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, SANDSTONE: 5, SNOW: 6, ICE: 7, MUD: 8, GLOOM: 9, GLOOMROCK: 10,
  HOLY: 11, LIME: 12, ASH: 13, BASALT: 14, LAVA: 15, PATH: 16, SOIL: 17,
  LOG: 18, DARKLOG: 19, DEADLOG: 20, BIRCH: 21, LEAF: 22, NEEDLE: 23, SNOWNEEDLE: 24, DARKLEAF: 25, GOLDLEAF: 26,
  SWAMPLEAF: 27, CACTUS: 28, CRYSTAL: 29, BOULDER: 30,
  BRICK: 31, COBBLE: 32, PLANK: 33, PLASTER: 34, TIMBER: 35, ROOFRED: 36, ROOFBLUE: 37, ROOFBROWN: 38, WINDOW: 39,
  MARBLE: 40, MBRICK: 41, GOLD: 42, DBRICK: 43, DWINDOW: 44, OBSIDIAN: 45, LAMP: 46, CLAY: 47, CLOTHRED: 48,
  CLOTHBLUE: 49, HOLYLAMP: 50, HAY: 51, BONE: 52, RUNE: 53, FOUNT: 54, BEAM: 55, DEEP: 56, CORE: 57, MOSS: 58, GLOW: 59, GLOOMCAP: 60,
  COAL: 61, COPPER: 62, IRON: 63, SILVER: 64, GOLDORE: 65, MITHRIL: 66, FROSTORE: 67, UMBRITE: 68, SOLARITE: 69, ADAMANT: 70, DRACONITE: 71,
  GRANITE: 72, DIORITE: 73, ANDESITE: 74, SLATE: 75, GRAVEL: 76, RIVERCLAY: 77, BEDROCK: 78, AMETHYST: 79, MAGMA: 80,
  GLASS: 81, STONEBRICK: 82, MOSSBRICK: 83, SLATEBRICK: 84, SANDBRICK: 85, CARVED: 86, TILE: 87, HEDGE: 88, SHELF: 89,
  COPPERBLOCK: 90, IRONBLOCK: 91, GLOWSTONE: 92, POLISHED: 93,
} as const;

export type Kind = "ground" | "tree" | "leaf" | "build";
export type Rgb = [number, number, number];
export type BlockDef = {
  top: number;
  side: number;
  bottom: number;
  /** Cor que multiplica a textura. `biome` usa a cor do capim daquele lugar. */
  tint: Rgb | "biome";
  kind: Kind;
  /** Índice em BLOCKS do que cai quando se quebra. */
  drop: number;
  /** Luz que derrama nos vizinhos. */
  light?: Rgb;
  /** Deixa ver e passar luz: a face do vizinho continua desenhada. */
  clear?: boolean;
  /** Sem apoio embaixo, cai. */
  loose?: boolean;
  /** Segundos para quebrar com a ferramenta mais simples. */
  hard: number;
  /** Minério que sai da pedra, no lugar do bloco. */
  ore?: VeinOre;
};

const W: Rgb = [1, 1, 1];
const defs: BlockDef[] = [];
function def(id: number, tex: number | [number, number, number], kind: Kind, drop: number, tint: Rgb | "biome" = W, light?: Rgb) {
  const [top, side, bottom] = typeof tex === "number" ? [tex, tex, tex] : tex;
  defs[id] = { top, side, bottom, tint, kind, drop, light, hard: 0.7 };
}
const T = TEX;
const FIRE: Rgb = [1, 0.58, 0.22];
def(M.AIR, 0, "ground", 0);
def(M.GRASS, [T.grass, T.grassSide, T.dirt], "ground", 0, "biome");
def(M.DIRT, T.dirt, "ground", 0);
def(M.STONE, T.stone, "ground", 2);
def(M.SAND, T.sand, "ground", 5);
def(M.SANDSTONE, T.sandstone, "ground", 16);
def(M.SNOW, [T.snow, T.snowSide, T.stone], "ground", 17);
def(M.ICE, T.ice, "ground", 4);
def(M.MUD, T.mud, "ground", 0);
def(M.GLOOM, T.gloom, "ground", 6);
def(M.GLOOMROCK, T.gloomRock, "ground", 6);
def(M.HOLY, [T.grass, T.holySide, T.lime], "ground", 7, "biome");
def(M.LIME, T.lime, "ground", 15);
def(M.ASH, T.ash, "ground", 3);
def(M.BASALT, T.basalt, "ground", 14);
def(M.LAVA, T.lava, "ground", 3, W, [1, 0.32, 0.06]);
def(M.PATH, [T.path, T.dirt, T.dirt], "ground", 0);
def(M.SOIL, [T.soil, T.dirt, T.dirt], "ground", 0);
def(M.LOG, [T.logTop, T.bark, T.logTop], "tree", 1);
def(M.DARKLOG, [T.logTop, T.bark, T.logTop], "tree", 1, [0.6, 0.54, 0.62]);
def(M.DEADLOG, [T.logTop, T.bark, T.logTop], "tree", 1, [0.92, 0.88, 0.78]);
def(M.BIRCH, [T.logTop, T.barkPale, T.logTop], "tree", 1);
def(M.LEAF, T.leaf, "leaf", 1, "biome");
def(M.NEEDLE, T.needle, "leaf", 1, [0.34, 0.5, 0.34]);
def(M.SNOWNEEDLE, [T.snow, T.needle, T.needle], "leaf", 1, [0.4, 0.56, 0.46]);
def(M.DARKLEAF, T.leaf, "leaf", 1, [0.4, 0.2, 0.46]);
def(M.GOLDLEAF, T.leaf, "leaf", 1, [1, 0.78, 0.3]);
def(M.SWAMPLEAF, T.leaf, "leaf", 1, [0.36, 0.44, 0.22]);
def(M.CACTUS, T.cactus, "tree", 1);
def(M.CRYSTAL, T.crystal, "tree", 29, W, [0.12, 0.3, 0.42]);
def(M.BOULDER, T.stone, "tree", 2, [0.94, 0.98, 0.88]);
def(M.BRICK, T.brick, "build", 2);
def(M.COBBLE, T.cobble, "build", 26);
def(M.PLANK, T.plank, "build", 1);
def(M.PLASTER, T.plaster, "build", 2);
def(M.TIMBER, T.timber, "build", 1);
def(M.ROOFRED, T.roof, "build", 3, [0.72, 0.27, 0.18]);
def(M.ROOFBLUE, T.roof, "build", 3, [0.24, 0.36, 0.58]);
def(M.ROOFBROWN, T.roof, "build", 3, [0.5, 0.34, 0.22]);
def(M.WINDOW, T.window, "build", 2, W, [0.42, 0.24, 0.09]);
def(M.MARBLE, T.marble, "build", 7);
def(M.MBRICK, T.marbleBrick, "build", 7);
def(M.GOLD, T.gold, "build", 7);
def(M.DBRICK, T.darkBrick, "build", 6);
def(M.DWINDOW, T.darkWindow, "build", 6, W, [0.7, 0.1, 0.05]);
def(M.OBSIDIAN, T.obsidian, "build", 6);
def(M.LAMP, T.lamp, "build", 28, W, FIRE);
def(M.CLAY, T.clay, "build", 3);
def(M.CLOTHRED, T.cloth, "build", 1, [0.66, 0.1, 0.1]);
def(M.CLOTHBLUE, T.cloth, "build", 1, [0.14, 0.26, 0.56]);
def(M.HOLYLAMP, T.lamp, "build", 7, [1, 1, 1], [0.95, 0.8, 0.45]);
def(M.HAY, T.hay, "build", 41);
def(M.BONE, T.bone, "build", 7);
def(M.RUNE, T.rune, "build", 6, W, [0.75, 0.08, 0.3]);
def(M.FOUNT, T.water, "build", 4);
def(M.BEAM, [T.logTop, T.bark, T.logTop], "build", 1, [0.62, 0.52, 0.44]);

def(M.DEEP, T.slate, "ground", 13);
def(M.CORE, T.basalt, "ground", 14, [1.35, 1.02, 0.98]);
def(M.MOSS, [T.moss, T.stone, T.stone], "ground", 18, [0.62, 0.8, 0.5]);
def(M.GLOW, T.cap, "build", 30, [0.25, 1, 0.8], [0.12, 0.72, 0.6]);
def(M.GLOOMCAP, T.cap, "build", 30, [0.72, 0.35, 1], [0.5, 0.2, 0.8]);
// Rocha com veio: só as pepitas levam a cor do minério.
def(M.COAL, T.ore, "ground", 2, [0.03, 0.03, 0.035]);
def(M.COPPER, T.ore, "ground", 2, [0.85, 0.32, 0.12]);
def(M.IRON, T.ore, "ground", 2, [0.72, 0.5, 0.38]);
def(M.SILVER, T.ore, "ground", 2, [0.8, 0.86, 0.95]);
def(M.GOLDORE, T.ore, "ground", 2, [1, 0.66, 0.1]);
def(M.MITHRIL, T.ore, "ground", 2, [0.25, 0.8, 1], [0.04, 0.16, 0.22]);
def(M.FROSTORE, T.ore, "ground", 2, [0.6, 0.92, 1], [0.06, 0.16, 0.2]);
def(M.UMBRITE, T.ore, "ground", 2, [0.5, 0.1, 0.95], [0.12, 0.03, 0.24]);
def(M.SOLARITE, T.ore, "ground", 2, [1, 0.9, 0.42], [0.24, 0.2, 0.08]);
def(M.ADAMANT, T.ore, "ground", 2, [0.1, 0.95, 0.4], [0.02, 0.2, 0.08]);
def(M.DRACONITE, T.ore, "ground", 2, [1, 0.1, 0.05], [0.26, 0.04, 0.02]);

// Rochas em bolsões, chão de rio e o fundo do mundo.
def(M.GRANITE, T.granite, "ground", 10);
def(M.DIORITE, T.diorite, "ground", 11);
def(M.ANDESITE, T.andesite, "ground", 12);
def(M.SLATE, T.slate, "ground", 13);
def(M.GRAVEL, T.gravel, "ground", 8);
def(M.RIVERCLAY, T.riverClay, "ground", 9);
def(M.BEDROCK, T.bedrock, "ground", 2);
def(M.AMETHYST, T.amethyst, "ground", 31, W, [0.34, 0.12, 0.6]);
def(M.MAGMA, T.magma, "ground", 42, W, [0.6, 0.17, 0.03]);
// Oficina do pedreiro.
def(M.GLASS, T.glass, "build", 27);
def(M.STONEBRICK, T.stoneBrick, "build", 21);
def(M.MOSSBRICK, T.mossBrick, "build", 22);
def(M.SLATEBRICK, T.slateBrick, "build", 23);
def(M.SANDBRICK, T.sandBrick, "build", 24);
def(M.CARVED, [T.stoneBrick, T.carved, T.stoneBrick], "build", 43);
def(M.TILE, T.tile, "build", 35);
def(M.HEDGE, T.leaf, "build", 20, "biome");
def(M.SHELF, [T.plank, T.shelf, T.plank], "build", 36);
def(M.COPPERBLOCK, T.metal, "build", 32, [0.92, 0.44, 0.24]);
def(M.IRONBLOCK, T.metal, "build", 33, [0.82, 0.84, 0.86]);
def(M.GLOWSTONE, T.crystal, "build", 29, [1, 0.94, 0.8], [0.5, 0.85, 1]);
def(M.POLISHED, T.plain, "build", 25);

/**
 * Bloco de construção do jogador (índice em BLOCKS) para célula do mundo.
 * A ordem está gravada nos saves: bloco novo entra sempre no fim.
 */
export const PLACED = [
  M.DIRT, M.PLANK, M.STONE, M.CLAY, M.ICE, M.SAND, M.OBSIDIAN, M.MARBLE,
  M.GRAVEL, M.RIVERCLAY, M.GRANITE, M.DIORITE, M.ANDESITE, M.SLATE, M.BASALT, M.LIME, M.SANDSTONE, M.SNOW, M.MOSS, M.BEAM,
  M.HEDGE, M.STONEBRICK, M.MOSSBRICK, M.SLATEBRICK, M.SANDBRICK, M.POLISHED, M.COBBLE, M.GLASS, M.LAMP, M.GLOWSTONE, M.GLOW, M.AMETHYST,
  M.COPPERBLOCK, M.IRONBLOCK, M.GOLD, M.TILE, M.SHELF, M.ROOFRED, M.ROOFBLUE, M.PLASTER, M.TIMBER, M.HAY, M.MAGMA, M.CARVED,
] as const;

export const ORES = ["carvao", "cobre", "ferro", "prata", "ouro", "mitril", "gelaria", "umbrita", "solarita", "adamante", "draconita"] as const;
export type VeinOre = (typeof ORES)[number];
/** Rocha marcada em volta de cada veio. */
export const ORE_BLOCK: Record<VeinOre, number> = {
  carvao: M.COAL, cobre: M.COPPER, ferro: M.IRON, prata: M.SILVER, ouro: M.GOLDORE, mitril: M.MITHRIL,
  gelaria: M.FROSTORE, umbrita: M.UMBRITE, solarita: M.SOLARITE, adamante: M.ADAMANT, draconita: M.DRACONITE,
};

for (const ore of ORES) defs[ORE_BLOCK[ore]].ore = ore;
for (const m of [M.GLASS]) defs[m].clear = true;
for (const m of [M.SAND, M.GRAVEL]) defs[m].loose = true;
const hard = (t: number, ...ids: number[]) => ids.forEach((m) => (defs[m].hard = t));
hard(0.35, M.GRASS, M.DIRT, M.SAND, M.GRAVEL, M.RIVERCLAY, M.MUD, M.GLOOM, M.HOLY, M.ASH, M.PATH, M.SOIL, M.SNOW, M.MOSS);
hard(0.15, M.LEAF, M.NEEDLE, M.SNOWNEEDLE, M.DARKLEAF, M.GOLDLEAF, M.SWAMPLEAF, M.HEDGE, M.GLOW, M.GLOOMCAP, M.HAY, M.CLOTHRED, M.CLOTHBLUE);
hard(0.95, M.DEEP, M.SLATE, M.GRANITE);
hard(1.2, M.CORE, M.BASALT, M.AMETHYST, M.MAGMA);
hard(1.9, M.OBSIDIAN);
for (const ore of ORES) defs[ORE_BLOCK[ore]].hard = 1.1;

export const DEFS: readonly BlockDef[] = defs;

/** De que o bloco é feito para o ouvido: o som de bater, quebrar e colocar. */
export type Matter = "terra" | "areia" | "pedra" | "madeira" | "folha" | "vidro" | "metal";
const matter: Matter[] = defs.map(() => "pedra");
const sounds = (what: Matter, ...ids: number[]) => ids.forEach((m) => (matter[m] = what));
sounds("terra", M.GRASS, M.DIRT, M.MUD, M.GLOOM, M.HOLY, M.PATH, M.SOIL, M.MOSS, M.RIVERCLAY);
sounds("areia", M.SAND, M.GRAVEL, M.SNOW, M.ASH);
sounds("madeira", M.LOG, M.DARKLOG, M.DEADLOG, M.BIRCH, M.PLANK, M.TIMBER, M.BEAM, M.SHELF, M.CACTUS, M.LAMP);
sounds("folha", M.LEAF, M.NEEDLE, M.SNOWNEEDLE, M.DARKLEAF, M.GOLDLEAF, M.SWAMPLEAF, M.HEDGE, M.HAY, M.CLOTHRED, M.CLOTHBLUE, M.GLOW, M.GLOOMCAP);
sounds("vidro", M.GLASS, M.ICE, M.CRYSTAL, M.GLOWSTONE, M.AMETHYST);
sounds("metal", M.GOLD, M.COPPERBLOCK, M.IRONBLOCK);
export const MATTER: readonly Matter[] = matter;
