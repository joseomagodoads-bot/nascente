import { MINERALS, WOODS, STONE_IDS } from "@/game/masonry";
import { ORE_IDS, ORES as ROCKS, type OreId } from "@/game/ores";

/** Tudo que pode ocupar uma célula do mundo, e com que textura aparece. */
const BASE_TEX = {
  grass: 0, grassSide: 1, dirt: 2, stone: 3, sand: 4, sandstone: 5, snow: 6, snowSide: 7, ice: 8, mud: 9,
  gloom: 10, gloomRock: 11, lime: 12, marble: 13, marbleBrick: 14, ash: 15, basalt: 16, lava: 17, path: 18,
  bark: 19, barkPale: 20, logTop: 21, leaf: 22, needle: 23, cactus: 24, crystal: 25, brick: 26, cobble: 27,
  plank: 28, plaster: 29, timber: 30, roof: 31, window: 32, gold: 33, darkBrick: 34, darkWindow: 35, obsidian: 36,
  lamp: 37, soil: 38, clay: 39, cloth: 40, bone: 41, rune: 42, water: 43, hay: 44, holySide: 45, ore: 46, moss: 47, cap: 48,
  granite: 49, diorite: 50, andesite: 51, slate: 52, oreDeep: 53, gravel: 54, riverClay: 55, bedrock: 56, glass: 57,
  stoneBrick: 58, mossBrick: 59, slateBrick: 60, sandBrick: 61, carved: 62, tile: 63, amethyst: 64, metal: 65, magma: 66, shelf: 67, plain: 68,
  redSand: 69, blackSand: 70, whiteSand: 71, loam: 72, peat: 73, redDirt: 74, podzol: 75,
  gneiss: 76, quartzite: 77, pumice: 78, hail: 79, schist: 80, onyx: 81, boards: 82,
  holyBark: 83, abyssBark: 84, darkBark: 85, pineBark: 86, mangrove: 87, timberTop: 88,
  furnace: 89, furnaceTop: 90, seeds: 91, gilt: 92, royalMetal: 93, oreHex: 94, oreRift: 95, stained: 96, rose: 97, panel: 98,
  oreCoal: 99, orePlate: 100, oreNeedle: 101, coke: 102,
  mulch: 103, blueSlate: 104, prism: 105, ochre: 106, bluePeat: 107, salt: 108, amber: 109,
  passo: 110, folego: 111, guarda: 112, mina: 113, brasa: 114, baliza: 115, filete: 116,
} as const;
// As camadas das ruínas ficam sempre depois das texturas do mundo vivo.
export const BASE_TEX_COUNT = Object.keys(BASE_TEX).length;
export const TEX = {
  ...BASE_TEX,
  charBrick: BASE_TEX_COUNT, boneStone: BASE_TEX_COUNT + 1, blight: BASE_TEX_COUNT + 2,
  rift: BASE_TEX_COUNT + 3, cinderLog: BASE_TEX_COUNT + 4, cinderEnd: BASE_TEX_COUNT + 5,
} as const;
export const TEX_COUNT = Object.keys(TEX).length;
/** As mesmas máscaras servem ao terreno, à mochila e ao bloco que cai no chão. */
export const ORE_LAYERS = [TEX.ore, TEX.oreDeep, TEX.oreHex, TEX.oreRift, TEX.oreCoal, TEX.orePlate, TEX.oreNeedle] as const;
export const TINT_LAYERS = [TEX.grassSide, TEX.holySide, TEX.cap, TEX.passo, TEX.folego, TEX.guarda, TEX.mina, TEX.brasa, TEX.baliza, TEX.filete, ...ORE_LAYERS] as const;
/** Folhagem recortada, na ordem em que `makeSprites` a desenha. */
export const SPRITE = { leaf: 0, needle: 1, grass: 2, tall: 3, fern: 4, poppy: 5, daisy: 6, reed: 7, dry: 8, wheat: 9, thorn: 10, bell: 11 } as const;

const BASE_M = {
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
  REDSAND: 94, BLACKSAND: 95, WHITESAND: 96, LOAM: 97, PEAT: 98, REDDIRT: 99, PODZOL: 100,
  GNEISS: 101, QUARTZITE: 102, PUMICE: 103, HAIL: 104, SCHIST: 105, ONYX: 106,
  HOLYLOG: 107, ABYSSLOG: 108, PINELOG: 109, MANGROVE: 110,
  PALEPLANK: 111, DARKPLANK: 112, HOLYPLANK: 113, ABYSSPLANK: 114, PINEPLANK: 115, MANGROVEPLANK: 116,
  FURNACE: 117, SEED: 118,
  PLATINUM: 119, COBALT: 120, NITRIUM: 121, ORICHALCUM: 122, MAGISTREL: 123, VERDITE: 124, BOGORE: 125, SCARAB: 126, INFERNIUM: 127,
  SILVERBLOCK: 128, MITHRILBLOCK: 129, FROSTBLOCK: 130, UMBRITEBLOCK: 131, SOLARITEBLOCK: 132,
  ADAMANTBLOCK: 133, DRACONITEBLOCK: 134, PLATINUMBLOCK: 135, COBALTBLOCK: 136, NITRIUMBLOCK: 137, ORICHALCUMBLOCK: 138,
  MAGISTRELBLOCK: 139, VERDITEBLOCK: 140, BOGBLOCK: 141, SCARABBLOCK: 142, INFERNIUMBLOCK: 143,
  ONYXBRICK: 144, QUARTZBRICK: 145, GNEISSBRICK: 146, REDBRICK: 147, PINEBEAM: 148, HOLYBEAM: 149, ABYSSBEAM: 150,
  STAINED: 151, ROSE: 152, OAKPANEL: 153, DARKPANEL: 154,
  TIN: 155, ZINC: 156, TITANIUM: 157, TUNGSTEN: 158,
  TINBLOCK: 159, ZINCBLOCK: 160, TITANIUMBLOCK: 161, TUNGSTENBLOCK: 162, COKEBLOCK: 163, NICKEL: 164, NICKELBLOCK: 165,
  MULCH: 166, BLUE_SLATE: 167, PRISM: 168, OCHRE: 169, BLUE_PEAT: 170, SALT: 171, AMBER: 172,
} as const;
// Só existem na cópia gerada. Não consomem índices em PLACED nem nos saves.
const RUIN_START = Object.keys(BASE_M).length;
export const M = {
  ...BASE_M,
  CHARBRICK: RUIN_START, BONESTONE: RUIN_START + 1, BLIGHT: RUIN_START + 2,
  RIFT: RUIN_START + 3, CINDERLOG: RUIN_START + 4,
  DOOR: 178, DOOR_TOP: 179, DOOR_OPEN: 180, DOOR_OPEN_TOP: 181,
  DOOR_RIGHT: 182, DOOR_RIGHT_TOP: 183, DOOR_RIGHT_OPEN: 184, DOOR_RIGHT_OPEN_TOP: 185,
  DOOR_Z: 186, DOOR_Z_TOP: 187, DOOR_Z_OPEN: 188, DOOR_Z_OPEN_TOP: 189,
  DOOR_Z_RIGHT: 190, DOOR_Z_RIGHT_TOP: 191, DOOR_Z_RIGHT_OPEN: 192, DOOR_Z_RIGHT_OPEN_TOP: 193,
  FLOWERBOX: 194, FRUITBOX: 195, BREADBOX: 196,
  ...STONE_IDS,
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
  /** Patamar mínimo da ferramenta para extrair material natural. */
  need?: number;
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
def(M.DARKLOG, [T.timberTop, T.darkBark, T.timberTop], "tree", 1, [0.72, 0.52, 0.97]);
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
def(M.GLOWSTONE, T.crystal, "build", 29, [1, 0.94, 0.8], [0.5, 0.85, 1]);
def(M.POLISHED, T.plain, "build", 25);

// Material do veio, barra e bloco fundido têm uma origem de cor comum.
// As cores de tint são lineares e a paleta de ícones está em sRGB.
const tintOf = (hex: number): Rgb => [((hex >> 16) / 255) ** 2, (((hex >> 8) & 255) / 255) ** 2, ((hex & 255) / 255) ** 2];
def(M.COPPERBLOCK, T.metal, "build", 32, tintOf(ROCKS.cobre.color));
def(M.IRONBLOCK, T.metal, "build", 33, tintOf(ROCKS.ferro.color));
def(M.REDSAND, T.redSand, "ground", 0);
def(M.BLACKSAND, T.blackSand, "ground", 0);
def(M.WHITESAND, T.whiteSand, "ground", 0);
def(M.LOAM, T.loam, "ground", 0);
def(M.PEAT, T.peat, "ground", 0);
def(M.REDDIRT, T.redDirt, "ground", 0);
def(M.PODZOL, [T.podzol, T.peat, T.loam], "ground", 0);
def(M.GNEISS, T.gneiss, "ground", 2);
def(M.QUARTZITE, T.quartzite, "ground", 2);
def(M.PUMICE, T.pumice, "ground", 2);
def(M.HAIL, T.hail, "ground", 4);
def(M.SCHIST, T.schist, "ground", 2);
def(M.ONYX, T.onyx, "ground", 2);
def(M.HOLYLOG, [T.timberTop, T.holyBark, T.timberTop], "tree", 1, [1, 0.92, 0.68]);
def(M.ABYSSLOG, [T.timberTop, T.abyssBark, T.timberTop], "tree", 1, [1, 0.63, 0.52]);
def(M.PINELOG, [T.logTop, T.pineBark, T.logTop], "tree", 1, [0.94, 0.91, 0.89]);
def(M.MANGROVE, [T.timberTop, T.mangrove, T.timberTop], "tree", 1, [0.95, 0.66, 0.48]);
def(M.PALEPLANK, T.boards, "build", 1, tintOf(0xf4dfb3));
def(M.DARKPLANK, T.boards, "build", 1, tintOf(0x80537d));
def(M.HOLYPLANK, T.gilt, "build", 1, [1, 0.92, 0.63]);
def(M.ABYSSPLANK, T.gilt, "build", 1, [0.47, 0.085, 0.09]);
def(M.PINEPLANK, T.boards, "build", 1, tintOf(0xcd935a));
def(M.MANGROVEPLANK, T.boards, "build", 1, tintOf(0xb7563a));
def(M.FURNACE, [T.furnaceTop, T.furnace, T.stoneBrick], "build", 2, W, [0.85, 0.39, 0.09]);
def(M.SEED, T.seeds, "build", 0);
def(M.ONYXBRICK, T.marbleBrick, "build", 2, [0.1, 0.08, 0.14]);
def(M.QUARTZBRICK, T.marbleBrick, "build", 2, [0.96, 0.96, 1]);
def(M.GNEISSBRICK, T.stoneBrick, "build", 2, [0.63, 0.61, 0.75]);
def(M.REDBRICK, T.sandBrick, "build", 2, [1, 0.46, 0.28]);
def(M.PINEBEAM, [T.logTop, T.boards, T.logTop], "build", 1, tintOf(0xb07546));
def(M.HOLYBEAM, [T.timberTop, T.gilt, T.timberTop], "build", 1, [1, 0.68, 0.25]);
def(M.ABYSSBEAM, [T.timberTop, T.gilt, T.timberTop], "build", 1, [0.23, 0.08, 0.16]);

def(M.STAINED, [T.metal, T.stained, T.metal], "build", 2, W, [0.19, 0.49, 0.9]);
def(M.ROSE, [T.metal, T.rose, T.metal], "build", 2, W, [0.8, 0.2, 0.37]);
def(M.OAKPANEL, T.panel, "build", 1, tintOf(0xae7850));
def(M.DARKPANEL, T.panel, "build", 1, tintOf(0x774865));

// O brilho das facetas é parte do material. Um vale inteiro não cria uma luz por cristal.
def(M.MULCH, [T.mulch, T.peat, T.loam], "ground", 0);
def(M.BLUE_SLATE, T.blueSlate, "ground", 0);
def(M.PRISM, T.prism, "ground", 0);
def(M.OCHRE, T.ochre, "ground", 0);
def(M.BLUE_PEAT, T.bluePeat, "ground", 0);
def(M.SALT, T.salt, "ground", 0);
def(M.AMBER, T.amber, "ground", 0);

def(M.COKEBLOCK, T.coke, "build", 2);

// A guarda das ruínas impede a extração. O brilho da fenda é da própria
// superfície e não cria uma fonte de luz no mapa.
def(M.CHARBRICK, T.charBrick, "build", 2);
def(M.BONESTONE, T.boneStone, "build", 15);
def(M.BLIGHT, [T.blight, T.blight, T.peat], "ground", 0);
def(M.RIFT, T.rift, "build", 14);
def(M.CINDERLOG, [T.cinderEnd, T.cinderLog, T.cinderEnd], "build", 1);
// Jardineiras e expositores da cidade. Os detalhes saem na própria malha do terreno.
def(M.FLOWERBOX, [T.soil, T.plank, T.plank], "build", 1);
for (const m of [M.FRUITBOX, M.BREADBOX]) def(m, [T.hay, T.plank, T.plank], "build", 1);

const ORIGINAL_METALS = [
  ["prata", M.SILVERBLOCK], ["mitril", M.MITHRILBLOCK], ["gelaria", M.FROSTBLOCK], ["umbrita", M.UMBRITEBLOCK],
  ["solarita", M.SOLARITEBLOCK], ["adamante", M.ADAMANTBLOCK], ["draconita", M.DRACONITEBLOCK], ["platina", M.PLATINUMBLOCK],
  ["cobalto", M.COBALTBLOCK], ["nitrio", M.NITRIUMBLOCK], ["oricalco", M.ORICHALCUMBLOCK], ["magistrel", M.MAGISTRELBLOCK],
  ["verdita", M.VERDITEBLOCK], ["brejita", M.BOGBLOCK], ["kheprita", M.SCARABBLOCK], ["infernita", M.INFERNIUMBLOCK],
] as const;
const EXTRA_METALS = [
  ["estanho", M.TINBLOCK], ["zinco", M.ZINCBLOCK],
  ["titanio", M.TITANIUMBLOCK], ["tungstenio", M.TUNGSTENBLOCK],
] as const;
export const METAL_BLOCKS = [...ORIGINAL_METALS, ...EXTRA_METALS, ["niquel", M.NICKELBLOCK]] as const;
for (const [id, m] of METAL_BLOCKS) {
  const metal = ROCKS[id];
  def(m, metal.glow ? T.royalMetal : T.metal, "build", 2, tintOf(metal.color));
  defs[m].need = metal.need;
  defs[m].hard = 0.95 + metal.need * 0.24;
}

export const ORES = ORE_IDS;
export type VeinOre = OreId;
/** Rocha marcada em volta de cada veio. */
export const ORE_BLOCK: Record<VeinOre, number> = {
  carvao: M.COAL, cobre: M.COPPER, ferro: M.IRON, prata: M.SILVER, ouro: M.GOLDORE, mitril: M.MITHRIL,
  gelaria: M.FROSTORE, umbrita: M.UMBRITE, solarita: M.SOLARITE, adamante: M.ADAMANT, draconita: M.DRACONITE,
  platina: M.PLATINUM, cobalto: M.COBALT, nitrio: M.NITRIUM, oricalco: M.ORICHALCUM, magistrel: M.MAGISTREL,
  verdita: M.VERDITE, brejita: M.BOGORE, kheprita: M.SCARAB, infernita: M.INFERNIUM,
  estanho: M.TIN, zinco: M.ZINC, titanio: M.TITANIUM, tungstenio: M.TUNGSTEN, niquel: M.NICKEL,
};

/** Ordem única para os IDs novos, a mochila e a devolução de blocos escavados. */
export const ADDITIONS = [
  [M.GRASS, "grama", "Terra com grama", 0x709841],
  [M.SOIL, "terra_arada", "Terra arada", 0x784b28],
  [M.SEED, "sementes", "Sementes de trigo", 0xebbe61],
  [M.FURNACE, "fornalha", "Fornalha", 0xd78037],
  [M.MUD, "lama", "Lama", 0x52412c],
  [M.REDSAND, "areia_vermelha", "Areia vermelha", 0xc26739],
  [M.BLACKSAND, "areia_negra", "Areia vulcânica", 0x554549],
  [M.WHITESAND, "areia_branca", "Areia branca", 0xe8ddc6],
  [M.LOAM, "humus", "Terra com húmus", 0x57351c],
  [M.PEAT, "turfa", "Turfa", 0x453426],
  [M.REDDIRT, "terra_roxa", "Terra roxa", 0xa3482f],
  [M.PODZOL, "serrapilheira", "Terra com folhas", 0x73502a],
  [M.GLOOM, "terra_sombria", "Terra sombria", 0x51345c],
  [M.HOLY, "grama_sagrada", "Relva sagrada", 0xcaca84],
  [M.ASH, "cinzas", "Cinzas vulcânicas", 0x655c5b],
  [M.GNEISS, "gnaisse", "Gnaisse", 0x907c7e],
  [M.QUARTZITE, "quartzito", "Quartzito", 0xdcdce8],
  [M.PUMICE, "pedra_pomes", "Pedra-pomes", 0xa98e82],
  [M.HAIL, "granizo", "Granizo compacto", 0xbee2f0],
  [M.SCHIST, "xisto", "Xisto", 0x6e817a],
  [M.ONYX, "onix", "Ônix", 0x332536],
  [M.LOG, "carvalho", "Tronco de carvalho", 0x875637],
  [M.BIRCH, "betula", "Tronco de bétula", 0xdccda2],
  [M.DEADLOG, "madeira_seca", "Madeira seca", 0x897056],
  [M.DARKLOG, "madeira_escura", "Madeira da floresta escura", 0x503650],
  [M.HOLYLOG, "madeira_celestial", "Madeira celestial", 0xeacc8b],
  [M.ABYSSLOG, "madeira_abissal", "Madeira do abismo", 0x60212a],
  [M.PINELOG, "pinho", "Tronco de pinheiro", 0xb98147],
  [M.MANGROVE, "mangue", "Tronco de mangue", 0x98492b],
  [M.PALEPLANK, "tabua_betula", "Tábuas de bétula", 0xe6c99a],
  [M.DARKPLANK, "tabua_escura", "Tábuas da floresta escura", 0x694563],
  [M.HOLYPLANK, "tabua_celestial", "Tábuas celestiais", 0xffdb85],
  [M.ABYSSPLANK, "tabua_abissal", "Tábuas do abismo", 0x972f36],
  [M.PINEPLANK, "tabua_pinho", "Tábuas de pinho", 0xba834f],
  [M.MANGROVEPLANK, "tabua_mangue", "Tábuas de mangue", 0xa24633],
  [M.ONYXBRICK, "onix_lavrado", "Ônix lavrado", 0x302d46],
  [M.QUARTZBRICK, "quartzito_lavrado", "Quartzito lavrado", 0xededf6],
  [M.GNEISSBRICK, "gnaisse_lavrado", "Gnaisse lavrado", 0x756573],
  [M.REDBRICK, "arenito_rubro", "Arenito rubro", 0xcf7447],
  [M.PINEBEAM, "viga_pinho", "Viga de pinho", 0x955f37],
  [M.HOLYBEAM, "viga_celestial", "Viga solar", 0xf4ab5d],
  [M.ABYSSBEAM, "viga_abissal", "Viga do abismo", 0x7d303b],
  [M.DEEP, "ardosia_densa", "Ardósia densa", 0x323948],
  [M.CORE, "rocha_nucleo", "Rocha do núcleo", 0x613e35],
  [M.GLOOMROCK, "rocha_sombria", "Rocha sombria", 0x452547],
  ...ORIGINAL_METALS.map(([ore, m]) => [m, `bloco_${ore}`, "Bloco de " + ROCKS[ore].name.toLowerCase(), ROCKS[ore].color] as const),
  [M.ROOFBROWN, "telha_marrom", "Telha marrom", 0x744329],
  [M.MBRICK, "marmore_lavrado", "Mármore lavrado", 0xd9d6c8],
  [M.DBRICK, "tijolo_sombrio", "Tijolo sombrio", 0x412f57],
  [M.HOLYLAMP, "lampiao_solar", "Lampião solar", 0xffde90],
  [M.WINDOW, "janela", "Janela de carvalho", 0xeeba63],
  [M.DWINDOW, "janela_abissal", "Janela do abismo", 0xe84426],
  [M.STAINED, "vitral_celeste", "Vitral celeste", 0x439def],
  [M.ROSE, "vitral_rubro", "Vitral rubro", 0xd3517c],
  [M.OAKPANEL, "painel_carvalho", "Painel de carvalho", 0x9d734a],
  [M.DARKPANEL, "painel_escuro", "Painel da floresta escura", 0x774865],
  // O índice 116 encerra o catálogo anterior. Nunca inserir acima dele.
  ...EXTRA_METALS.map(([ore, m]) => [m, `bloco_${ore}`, "Bloco de " + ROCKS[ore].name.toLowerCase(), ROCKS[ore].color] as const),
  [M.COKEBLOCK, "bloco_coque", "Bloco de coque", 0x424451],
  ...ORES.map(id => [ORE_BLOCK[id], `bruto_${id}`, "Bloco bruto de " + ROCKS[id].name.toLowerCase(), ROCKS[id].color] as const),
  [M.NICKELBLOCK, "bloco_niquel", "Bloco de níquel", ROCKS.niquel.color],
  [M.MULCH, "serrapilheira_densa", "Serrapilheira densa", 0x627332],
  [M.BLUE_SLATE, "ardosia_azul", "Ardósia azul", 0x647b92],
  [M.PRISM, "cristal_prismatico", "Cristal prismático", 0x63dbee],
  [M.OCHRE, "ocre", "Terra ocre", 0xcd7936],
  [M.BLUE_PEAT, "turfa_azul", "Turfa azul", 0x356f79],
  [M.SALT, "sal_gema", "Sal-gema", 0xf5e7db],
  [M.AMBER, "ambar", "Âmbar", 0xe89729],
  [M.DOOR, "porta", "Porta de madeira", 0xbf844b],
  // Todas as folhas compartilham os 16 estados físicos. A espécie vem de placed.
  ...WOODS.map(([wood, name, color]) => [M.DOOR, `porta_${wood}`, "Porta de " + name, color] as const),
  ...MINERALS.map(s => [M.DOOR, `porta_${s.ore}`, "Porta de " + s.name, s.color] as const),
  ...MINERALS.map(s => [s.tile, `piso_${s.ore}`, "Piso de " + s.name, s.color] as const),
  ...MINERALS.map(s => [s.beacon, `baliza_${s.ore}`, "Baliza de " + s.name, s.color] as const),
] as const;

/**
 * Bloco de construção do jogador (índice em BLOCKS) para célula do mundo.
 * A ordem está gravada nos saves: bloco novo entra sempre no fim.
 */
export const PLACED = [
  M.DIRT, M.PLANK, M.STONE, M.CLAY, M.ICE, M.SAND, M.OBSIDIAN, M.MARBLE,
  M.GRAVEL, M.RIVERCLAY, M.GRANITE, M.DIORITE, M.ANDESITE, M.SLATE, M.BASALT, M.LIME, M.SANDSTONE, M.SNOW, M.MOSS, M.BEAM,
  M.HEDGE, M.STONEBRICK, M.MOSSBRICK, M.SLATEBRICK, M.SANDBRICK, M.POLISHED, M.COBBLE, M.GLASS, M.LAMP, M.GLOWSTONE, M.GLOW, M.AMETHYST,
  M.COPPERBLOCK, M.IRONBLOCK, M.GOLD, M.TILE, M.SHELF, M.ROOFRED, M.ROOFBLUE, M.PLASTER, M.TIMBER, M.HAY, M.MAGMA, M.CARVED,
  M.AIR, M.AIR, // água e lava já ocupam os índices 44 e 45 em partidas anteriores
  ...ADDITIONS.map(([material]) => material),
] as const;

// Folhagem colhida vira cerca viva. Só um tronco rende madeira.
for (const m of [M.LEAF, M.NEEDLE, M.SNOWNEEDLE, M.DARKLEAF, M.GOLDLEAF, M.SWAMPLEAF]) defs[m].drop = PLACED.indexOf(M.HEDGE);

// A forma distingue minérios de tons próximos, mesmo sob a luz de uma tocha.
const oreLayer: Record<OreId, (typeof ORE_LAYERS)[number]> = {
  carvao: T.oreCoal, cobre: T.ore, ferro: T.oreDeep, prata: T.orePlate, ouro: T.ore, mitril: T.oreNeedle,
  gelaria: T.oreHex, umbrita: T.oreHex, solarita: T.oreNeedle, adamante: T.oreRift, draconita: T.oreRift,
  platina: T.ore, cobalto: T.oreNeedle, nitrio: T.oreRift, oricalco: T.oreRift, magistrel: T.oreRift,
  verdita: T.oreHex, brejita: T.oreHex, kheprita: T.oreHex, infernita: T.oreNeedle,
  estanho: T.orePlate, zinco: T.orePlate, titanio: T.orePlate, tungstenio: T.ore, niquel: T.oreHex,
};
for (const ore of ORES) {
  const m = ORE_BLOCK[ore];
  const info = ROCKS[ore];
  const rgb = tintOf(info.color);
  def(m, oreLayer[ore], "ground", 2, rgb, info.glow ? [rgb[0] * 0.25, rgb[1] * 0.25, rgb[2] * 0.25] : undefined);
  defs[m].ore = ore;
  defs[m].need = info.need;
  defs[m].hard = [0.8, 0.9, 1.1, 1.5, 1.9, 2.4, 3, 3.8][info.need] + Math.max(0, info.hits - info.need - 3) * 0.1;
}
// A escavação de minério natural entrega o item solto (ore). A desmontagem
// deve devolver exatamente o bloco original, inclusive nos IDs mais antigos.
for (let m: number = M.DOOR; m <= M.DOOR_Z_RIGHT_OPEN_TOP; m++) {
  def(m, T.boards, "build", PLACED.indexOf(M.DOOR), [0.85, 0.54, 0.3]);
  defs[m].clear = true; // Folha fina. As faces dos batentes continuam visíveis.
}
for (const s of MINERALS) {
  const rgb = tintOf(s.color);
  def(s.tile, [T[s.inlay], T.filete, T.slateBrick], "build", 2, rgb);
  const light = s.ore === "carvao" ? tintOf(0xff9342) : rgb;
  def(s.beacon, [T[s.inlay], T.baliza, T.filete], "build", 2, light,
    [.18 + .82 * light[0], .18 + .82 * light[1], .18 + .82 * light[2]]);
}
PLACED.forEach((m, i) => { if (m !== M.AIR && m !== M.DOOR) defs[m].drop = i; });
export const isDoorSlot = (i: number) => PLACED[i] === M.DOOR;
for (const m of [M.GLASS]) defs[m].clear = true;
for (const m of [M.SAND, M.GRAVEL, M.REDSAND, M.WHITESAND, M.BLACKSAND]) defs[m].loose = true;
const hard = (t: number, ...ids: number[]) => ids.forEach((m) => (defs[m].hard = t));
hard(0.35, M.GRASS, M.DIRT, M.SAND, M.GRAVEL, M.RIVERCLAY, M.MUD, M.GLOOM, M.HOLY, M.ASH, M.PATH, M.SOIL, M.SNOW, M.MOSS);
hard(0.15, M.LEAF, M.NEEDLE, M.SNOWNEEDLE, M.DARKLEAF, M.GOLDLEAF, M.SWAMPLEAF, M.HEDGE, M.GLOW, M.GLOOMCAP, M.HAY, M.CLOTHRED, M.CLOTHBLUE);
hard(0.95, M.DEEP, M.SLATE, M.GRANITE);
hard(1.2, M.CORE, M.BASALT, M.AMETHYST, M.MAGMA);
hard(1.9, M.OBSIDIAN);
hard(0.29, M.SAND, M.WHITESAND, M.SNOW, M.ASH);
hard(0.39, M.REDSAND, M.LOAM, M.PODZOL);
hard(0.48, M.REDDIRT, M.BLACKSAND, M.PEAT, M.MUD, M.RIVERCLAY);
hard(0.58, M.PUMICE, M.HAIL);
hard(0.8, M.PINELOG, M.BIRCH, M.MANGROVE);
hard(1.1, M.DARKLOG);
hard(1.35, M.GNEISS, M.SCHIST, M.QUARTZITE);
hard(1.6, M.HOLYLOG, M.ABYSSLOG, M.IRONBLOCK, M.GOLD);
hard(1.9, M.DEEP, M.GLOOMROCK);
hard(2.45, M.ONYX);
hard(3.2, M.CORE);
hard(0.34, M.MULCH);
hard(0.48, M.BLUE_PEAT, M.OCHRE);
hard(0.76, M.SALT);
hard(1.1, M.BLUE_SLATE, M.AMBER);
hard(1.45, M.PRISM);

function requireTier(level: number, ...materials: number[]) {
  for (const m of materials) defs[m].need = level;
}
requireTier(2, M.DEEP, M.GNEISS, M.SCHIST, M.BASALT, M.IRONBLOCK, M.DARKLOG, M.GLOOMROCK);
requireTier(3, M.CORE, M.QUARTZITE, M.AMETHYST, M.GOLD, M.MAGMA, M.HOLYLOG);
requireTier(4, M.OBSIDIAN, M.ABYSSLOG);
requireTier(5, M.ONYX);
requireTier(2, M.PRISM, M.AMBER);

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
sounds("terra", M.LOAM, M.PEAT, M.REDDIRT, M.PODZOL, M.BLIGHT);
sounds("areia", M.REDSAND, M.WHITESAND, M.BLACKSAND);
sounds("madeira", M.HOLYLOG, M.ABYSSLOG, M.PINELOG, M.MANGROVE, M.PALEPLANK, M.DARKPLANK, M.HOLYPLANK, M.ABYSSPLANK, M.PINEPLANK, M.MANGROVEPLANK, M.PINEBEAM, M.HOLYBEAM, M.ABYSSBEAM);
sounds("madeira", M.OAKPANEL, M.DARKPANEL, M.HOLYLAMP, M.CINDERLOG);
sounds("madeira", M.FLOWERBOX, M.FRUITBOX, M.BREADBOX);
sounds("vidro", M.STAINED, M.ROSE, M.WINDOW, M.DWINDOW);
sounds("folha", M.SEED);
sounds("vidro", M.HAIL);
sounds("terra", M.MULCH, M.OCHRE, M.BLUE_PEAT);
sounds("vidro", M.PRISM, M.AMBER);
sounds("vidro", ...MINERALS.map(m => m.beacon));
sounds("metal", ...METAL_BLOCKS.map(([, m]) => m));
for (let m: number = M.DOOR; m <= M.DOOR_Z_RIGHT_OPEN_TOP; m++) matter[m] = "madeira";
export const MATTER: readonly Matter[] = matter;
