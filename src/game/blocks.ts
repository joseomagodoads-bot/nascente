/** Tudo que pode ocupar uma célula do mundo, e com que textura aparece. */
export const TEX = {
  grass: 0, grassSide: 1, dirt: 2, stone: 3, sand: 4, sandstone: 5, snow: 6, snowSide: 7, ice: 8, mud: 9,
  gloom: 10, gloomRock: 11, lime: 12, marble: 13, marbleBrick: 14, ash: 15, basalt: 16, lava: 17, path: 18,
  bark: 19, barkPale: 20, logTop: 21, leaf: 22, needle: 23, cactus: 24, crystal: 25, brick: 26, cobble: 27,
  plank: 28, plaster: 29, timber: 30, roof: 31, window: 32, gold: 33, darkBrick: 34, darkWindow: 35, obsidian: 36,
  lamp: 37, soil: 38, clay: 39, cloth: 40, bone: 41, rune: 42, water: 43, hay: 44, holySide: 45,
} as const;
export const TEX_COUNT = 46;

export const M = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, SANDSTONE: 5, SNOW: 6, ICE: 7, MUD: 8, GLOOM: 9, GLOOMROCK: 10,
  HOLY: 11, LIME: 12, ASH: 13, BASALT: 14, LAVA: 15, PATH: 16, SOIL: 17,
  LOG: 18, DARKLOG: 19, DEADLOG: 20, BIRCH: 21, LEAF: 22, NEEDLE: 23, SNOWNEEDLE: 24, DARKLEAF: 25, GOLDLEAF: 26,
  SWAMPLEAF: 27, CACTUS: 28, CRYSTAL: 29, BOULDER: 30,
  BRICK: 31, COBBLE: 32, PLANK: 33, PLASTER: 34, TIMBER: 35, ROOFRED: 36, ROOFBLUE: 37, ROOFBROWN: 38, WINDOW: 39,
  MARBLE: 40, MBRICK: 41, GOLD: 42, DBRICK: 43, DWINDOW: 44, OBSIDIAN: 45, LAMP: 46, CLAY: 47, CLOTHRED: 48,
  CLOTHBLUE: 49, HOLYLAMP: 50, HAY: 51, BONE: 52, RUNE: 53, FOUNT: 54, BEAM: 55,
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
};

const W: Rgb = [1, 1, 1];
const defs: BlockDef[] = [];
function def(id: number, tex: number | [number, number, number], kind: Kind, drop: number, tint: Rgb | "biome" = W, light?: Rgb) {
  const [top, side, bottom] = typeof tex === "number" ? [tex, tex, tex] : tex;
  defs[id] = { top, side, bottom, tint, kind, drop, light };
}
const T = TEX;
const FIRE: Rgb = [1, 0.58, 0.22];
def(M.AIR, 0, "ground", 0);
def(M.GRASS, [T.grass, T.grassSide, T.dirt], "ground", 0, "biome");
def(M.DIRT, T.dirt, "ground", 0);
def(M.STONE, T.stone, "ground", 2);
def(M.SAND, T.sand, "ground", 5);
def(M.SANDSTONE, T.sandstone, "ground", 5);
def(M.SNOW, [T.snow, T.snowSide, T.stone], "ground", 4);
def(M.ICE, T.ice, "ground", 4);
def(M.MUD, T.mud, "ground", 0);
def(M.GLOOM, T.gloom, "ground", 6);
def(M.GLOOMROCK, T.gloomRock, "ground", 6);
def(M.HOLY, [T.grass, T.holySide, T.lime], "ground", 7, "biome");
def(M.LIME, T.lime, "ground", 7);
def(M.ASH, T.ash, "ground", 3);
def(M.BASALT, T.basalt, "ground", 3);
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
def(M.CRYSTAL, T.crystal, "tree", 4, W, [0.12, 0.3, 0.42]);
def(M.BOULDER, T.stone, "tree", 2, [0.94, 0.98, 0.88]);
def(M.BRICK, T.brick, "build", 2);
def(M.COBBLE, T.cobble, "build", 2);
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
def(M.LAMP, T.lamp, "build", 1, W, FIRE);
def(M.CLAY, T.clay, "build", 3);
def(M.CLOTHRED, T.cloth, "build", 1, [0.66, 0.1, 0.1]);
def(M.CLOTHBLUE, T.cloth, "build", 1, [0.14, 0.26, 0.56]);
def(M.HOLYLAMP, T.lamp, "build", 7, [1, 1, 1], [0.95, 0.8, 0.45]);
def(M.HAY, T.hay, "build", 1);
def(M.BONE, T.bone, "build", 7);
def(M.RUNE, T.rune, "build", 6, W, [0.75, 0.08, 0.3]);
def(M.FOUNT, T.water, "build", 4);
def(M.BEAM, [T.logTop, T.bark, T.logTop], "build", 1, [0.62, 0.52, 0.44]);

export const DEFS: readonly BlockDef[] = defs;

/** Bloco de construção do jogador (índice em BLOCKS) para célula do mundo. */
export const PLACED = [M.DIRT, M.PLANK, M.STONE, M.CLAY, M.ICE, M.SAND, M.OBSIDIAN, M.MARBLE] as const;
