import { WOODS, MINERALS, mineralText, sealItems, type Seal } from "@/game/masonry";
import { HUNT_ITEMS, RELICS, type HuntId } from "@/game/hunt-loot";
import { COMPONENTS, DESIGNS, HUNT_RECIPES, boundTo, readDesign, type ComponentId, type Model } from "@/game/hunting-forge";
import { DEFS, MATTER, PLACED } from "@/game/blocks";
import { armorFor, KIT_ITEMS, KIT_RECIPES, readKit, weaponLife, type ArmorId, type Infusion, type Kit } from "@/game/kit";
import type { Weapon as ClassWeapon } from "@/game/classes";
import { BLOCKS, blockIndex, type BlockId } from "@/game/content";
import { ORE_IDS, ORES, refinedId, type OreId, type BarId } from "@/game/ores";
import type { Plot } from "@/game/rules";

/* ------------------------------- itens ------------------------------- */

export type { BarId } from "@/game/ores";
export type ItemId = Seal | HuntId | ComponentId | ArmorId | Infusion | "frasco" | "asas" | "balde" | "amuleto" | "fio" | OreId | BarId | "coque" | "trigo" | "fruta" | "pocao" | "pao" | "torta" | "tonico" | "reparo" | `b:${BlockId}`;

/** A arma de classe usa -1. As demais usam seu número de série, inclusive o zero em partidas antigas. */
export type EquipmentId = number | ArmorId | "amuleto";

export type ItemDef = { id: ItemId; name: string; color: number; group: "caca" | "defesa" | "bloco" | "minerio" | "barra" | "uso"; text: string };

const BLOCK_TEXT: Partial<Record<BlockId, string>> = {
  bloco_coque: "Coque compactado. Recicle na fornalha para recuperar o combustível.",
  lampiao_solar: "Espalha luz dourada e afasta criaturas das áreas iluminadas.",
  vitral_celeste: "Mosaico de vidro com uma estrela de gelária. Emite luz azul.",
  vitral_rubro: "Rosácea de vidro e draconita que emite luz rubra.",
  grama: "A cobertura acompanha a cor da região. Remova a grama na bancada para obter terra.",
  terra_arada: "Canteiro para trigo. Coloque no chão e selecione as sementes para plantar.",
  sementes: "Selecione na construção e plante sobre terra arada. Colha as espigas douradas para obter trigo e novas sementes.",
  porta: "Ocupa dois blocos de altura. Use V ou toque no aviso para abrir e fechar. Na construção, use o botão direito ou toque na porta.",
  fornalha: "Coloque no chão e toque nela para fundir metais, queimar tijolos ou assar alimentos.",
  areia_vermelha: "Cai sem apoio. Vira arenito rubro na bancada.",
  areia_negra: "Areia vulcânica solta. Funda com carvão para fazer vidro.",
  areia_branca: "Grãos claros e soltos. Funda com carvão para fazer vidro.",
  carvalho: "Rende quatro tábuas de madeira comum na bancada.",
  madeira_seca: "Rende duas tábuas comuns ou carvão na fornalha.",
  madeira_celestial: "Tronco dourado do Sagrado. Rende tábuas celestiais.",
  madeira_abissal: "Tronco de veios ardentes. Rende tábuas do abismo.",
  madeira_escura: "Tronco da floresta escura. Rende tábuas de tom violeta.",
  areia: "Cai se não tiver apoio embaixo. Vira vidro na forja.",
  cascalho: "Cai se não tiver apoio embaixo. Aparece no leito dos rios e em bolsões na rocha.",
  argila: "Fica no fundo dos rios. Vira ladrilho na forja.",
  ardosia: "Rocha escura das camadas fundas.",
  basalto: "Rocha do fundo do mundo e dos vulcões.",
  vidro: "Deixa passar a luz e a vista.",
  lanterna: "Ilumina em volta. A luz faz a curva, mas não atravessa parede.",
  cristal: "Luz fria. Vem dos cristais do gelo e das cavernas fundas.",
  cogumelo: "Luz verde das cavernas rasas.",
  ametista: "Cresce dentro dos geodos, no fundo da terra. Brilha de leve.",
  agua: "Encha um balde de ferro em um rio, lago ou nascente. Despejar a água ou usá-la em uma receita devolve o balde vazio.",
  lava: "O fluxo quente causa dano. Despeje em um espaço seco ou use como combustível para recuperar o balde de ferro.",
  magma: "Rocha quente do fundo do mundo. Ilumina de leve.",
  serrapilheira_densa: "Folhas e musgo cobrem o solo escuro da Floresta Densa.",
  ardosia_azul: "Rocha do Mar de Pedra. Faixas azuladas marcam as camadas da pedra.",
  cristal_prismatico: "Forma o piso e as agulhas do Vale dos Cristais. As facetas brilham sem iluminar o entorno.",
  ocre: "Terra alaranjada da Savana Ocre. As placas secas conservam o desenho das fendas.",
  turfa_azul: "Fibras de raízes entrelaçadas no solo úmido do Manguezal Azul.",
  sal_gema: "Crosta mineral das Salinas Rosadas. Os grãos formam placas brancas de bordas rosadas.",
  ambar: "Resina endurecida do Bosque de Âmbar. Pequenas bolhas ficaram presas nos veios dourados.",
};

const REGION: Partial<Record<OreId, string>> = {
  verdita: "Floresta", brejita: "Pântano", kheprita: "Deserto", gelaria: "Gelo",
  umbrita: "Trevas", solarita: "Sagrado", draconita: "Vulcão", infernita: "Vulcão",
};

function blockText(id: BlockId, slot: number) {
  if (id.startsWith("porta_")) return "Ocupa dois blocos de altura. Duas iguais lado a lado formam um portão. Use V ou toque para abrir.";
  const mineral = mineralText.get(id);
  if (mineral) return mineral;
  if (id.startsWith("bruto_")) return "Quatro unidades de minério bruto. Desmonte na bancada para recuperar as quatro ou use o bloco na construção.";
  const text = BLOCK_TEXT[id] ?? (id.startsWith("tabua_") ? "Use na obra ou apare na bancada para obter madeira comum." :
    id.startsWith("bloco_") ? "Metal fundido. Recicle para recuperar uma barra." : "Bloco de construção.");
  const def = DEFS[PLACED[slot]];
  if (!def || id === "agua" || id === "lava" || id === "sementes") return text;
  const tool = diggerFor(slot);
  const level = def.need ?? (tool === "picareta" ? 1 : 0);
  const name = tool === "pa" ? "Pá" : tool === "picareta" ? "Picareta" : "Machado";
  return text + " " + name + (level ? " de nível " + level + " ou superior." : " ou mão livre.");
}

export const ITEMS: ItemDef[] = [
  { id: "trigo", name: "Trigo", color: 0xe7b64d, group: "uso", text: "Asse pão ou torta na fornalha. Também rende sementes ou feno na bancada." },
  { id: "torta", name: "Torta de frutas", color: 0xe59641, group: "uso", text: "Recupera 55% da vida. Asse frutas com trigo na fornalha." },
  { id: "pao", name: "Pão de viagem", color: 0xe2a251, group: "uso", text: "Recupera 40% da vida. Asse com trigo e carvão ou compre na feira de Valdória." },
  { id: "tonico", name: "Tônico de hortelã", color: 0x5ccdaa, group: "uso", text: "Recupera 60% do fôlego. Vendido por Íris na feira de Valdória." },
  { id: "fruta", name: "Fruta", color: 0xc8483c, group: "uso", text: "Cai das árvores. Cura 18% da vida." },
  { id: "pocao", name: "Poção", color: 0xe0476a, group: "uso", text: "Cura 50% da vida." },
  { id: "reparo", name: "Kit de reparo", color: 0xc5864a, group: "uso", text: "Recupera até 35% da durabilidade. Selecione a ferramenta, a arma ou a proteção na mochila." },
  { id: "amuleto", name: "Amuleto da alvorada", color: 0xf8c25f, group: "defesa", text: "Ocupa o lugar do escudo. Ao sofrer dano fatal, o amuleto se desfaz e restaura 30% da vida. Protege de golpes por 2 s." },
  { id: "asas", name: "Asas do Vendaval", color: 0x79eadf, group: "uso", text: "Servem para qualquer classe. Na mochila, liberam o voo e a Repetidora de Impacto. Toque duas vezes para frente e segure para subir. Repita para trás para pousar." },
  { id: "fio", name: "Fio do Titereiro", color: 0xd8d2e6, group: "uso", text: "Só existe no Mundo Invertido. Com ele na mochila, o golpe que mataria você acerta um boneco no seu lugar e o fio se rompe. Leve até três." },
  { id: "balde", name: "Balde de ferro", color: 0xa3acb7, group: "uso", text: "Em Construir, selecione Água ou Lava e mire na fonte. Cada balde leva uma unidade e volta vazio ao despejar." },
  ...sealItems,
  ...KIT_ITEMS,
  ...HUNT_ITEMS,
  ...COMPONENTS,
  ...ORE_IDS.map((id): ItemDef => ({
    id,
    name: id === "carvao" ? "Carvão bruto" : `Minério bruto de ${ORES[id].name.toLowerCase()}`,
    color: ORES[id].color,
    group: "minerio",
    text: (REGION[id] ? REGION[id] + ". " : "") + (id === "carvao" ? "Use como combustível ou aqueça na fornalha para obter coque. Picareta de nível 1." : `Uma unidade na fornalha rende uma barra. Picareta de nível ${ORES[id].need}.`),
  })),
  { id: "coque", name: "Coque", color: 0x5a586b, group: "barra", text: "Carvão refinado. Uma unidade substitui até dois carvões por fundição e reduz o tempo na fornalha." },
  ...ORE_IDS.filter((id) => id !== "carvao").map((id): ItemDef => ({
    id: `barra_${id}` as BarId,
    name: `Barra de ${ORES[id].name.toLowerCase()}`,
    color: ORES[id].color,
    group: "barra",
    text: "Metal fundido. Use na bigorna para forjar uma arma ou moldar blocos.",
  })),
  ...BLOCKS.map((b, slot): ItemDef => ({ id: `b:${b.id}`, name: b.name, color: b.color, group: "bloco", text: blockText(b.id, slot) })),
];

const byItem = new Map(ITEMS.map(item => [item.id, item]));
export function itemDef(id: ItemId): ItemDef {
  return byItem.get(id) ?? ITEMS[0];
}

export const STACK = 400;
export const WEAPON_CAP = 48;
export const RESERVE_CAP = 24;

export function itemLimit(id: ItemId) {
  return armorFor(id) || id === "asas" || id === "amuleto" ? 1 : id === "fio" ? 3 : STACK;
}

/* ----------------------------- ferramentas ---------------------------- */

export type ToolKind = "picareta" | "machado" | "pa";
export const TOOL_KINDS: ToolKind[] = ["picareta", "machado", "pa"];

export const TOOL_NAME: Record<ToolKind, string> = { picareta: "Picareta", machado: "Machado", pa: "Pá" };
export const TOOL_TEXT: Record<ToolKind, string> = {
  picareta: "Arranca minério e corta pedra. Nível maior quebra mais rápido.",
  machado: "Derruba árvore mais rápido.",
  pa: "Cava terra, areia, cascalho e argila.",
};

export type Metal = "pedra" | Exclude<OreId, "carvao">;

/** Nível 0 é mão vazia. O índice é o nível. */
export const TOOL_METALS: (Metal | null)[] = [null, "pedra", "cobre", "ferro", "mitril", "adamante", "nitrio", "oricalco", "magistrel"];

export function metalName(m: Metal): string {
  return m === "pedra" ? "Pedra" : ORES[m].name;
}
export function metalColor(m: Metal): number {
  return m === "pedra" ? 0x8d8a84 : ORES[m].color;
}

/** Golpes que cada nível aguenta antes de ficar gasto. O índice é o nível. */
export const TOOL_LIFE = [0, 90, 180, 320, 620, 1000, 1460, 2060, 3000];

/* ----------------------------- encantamentos --------------------------- */

export type ToolCharm = "presteza" | "firmeza" | "fartura" | "ressonancia" | "mare";
export type ArmCharm = "fio" | "impeto" | "sede" | "fogo";
export type CharmId = ToolCharm | ArmCharm;
export const CHARM_MAX = 3;
export const ROMAN = ["", "I", "II", "III"];

export const CHARMS: Record<CharmId, { name: string; text: string; on: ToolKind[] | "arma" }> = {
  presteza: { name: "Presteza", text: "Acelera o trabalho em 35% por nível. Na pedra, o bônus varia com a picareta.", on: ["picareta", "machado", "pa"] },
  firmeza: { name: "Firmeza", text: "Gasta bem menos: metade no nível I, um quarto no III.", on: ["picareta", "machado", "pa"] },
  fartura: { name: "Fartura", text: "Chance de minério a mais, 25% por nível.", on: ["picareta"] },
  ressonancia: { name: "Ressonância", text: "Na construção, solta até dois blocos vizinhos do mesmo minério por nível. Cada bloco gasta um uso.", on: ["picareta"] },
  mare: { name: "Maré", text: "Reduz a lentidão ao cavar debaixo d’água. No nível III, cava no ritmo normal com os pés no chão.", on: ["picareta", "pa", "machado"] },
  fio: { name: "Fio", text: "5% mais dano por nível.", on: "arma" },
  impeto: { name: "Ímpeto", text: "Golpeia 4% mais rápido por nível.", on: "arma" },
  fogo: { name: "Fogo", text: "O golpe comum incendeia o alvo por 4 s por nível. A água apaga as chamas. Substitui a Brasa da draconita.", on: "arma" },
  sede: { name: "Sede", text: "O golpe comum devolve 2% do dano em vida por nível.", on: "arma" },
};
export const CHARM_IDS = Object.keys(CHARMS) as CharmId[];

/** Estantes em volta da mesa que cada nível pede. */
export const CHARM_SHELVES = [0, 0, 4, 8];

export function charmCost(level: number): Cost {
  return [["b:ametista", level * 2], ["barra_ouro", level]];
}

/** O material da célula, e não o que ela deixa cair, determina o utensílio. */
export function toolForMaterial(material: number): ToolKind {
  const matter = MATTER[material];
  if (matter === "madeira" || matter === "folha") return "machado";
  if (matter === "terra" || matter === "areia") return "pa";
  return "picareta";
}

export function diggerFor(block: number): ToolKind {
  return toolForMaterial(PLACED[block]);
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
  { name: "Excelente", mul: 1.15, color: "#6aa8d6" },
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
  platina: { dmg: 1.39, speed: 1.08, perk: "luz", text: "35% mais dano em mortos-vivos e demônios." },
  cobalto: { dmg: 1.56, speed: 1.08, perk: "gelo", text: "O golpe deixa o alvo lento." },
  nitrio: { dmg: 1.76, speed: 1.14, perk: "leve", text: "Lâmina veloz com 14% de bônus de velocidade." },
  oricalco: { dmg: 1.91, speed: 1.02, perk: "peso", text: "Interrompe o ataque do monstro." },
  magistrel: { dmg: 2.08, speed: 1.1, perk: "sol", text: "Cada abate restaura 8% da vida." },
  verdita: { dmg: 1.19, speed: 1.04, perk: "sol", text: "Cada abate restaura 8% da vida." },
  brejita: { dmg: 1.33, speed: 0.99, perk: "vampiro", text: "Recupera 6% do dano como vida." },
  kheprita: { dmg: 1.34, speed: 1.06, perk: "fortuna", text: "15% de chance de causar dano dobrado." },
  infernita: { dmg: 1.93, speed: 1.04, perk: "brasa", text: "Incendeia o alvo por 3 segundos." },
  estanho: { dmg: 1.1, speed: 1.06, perk: "leve", text: "Ataques leves com 6% de velocidade extra." },
  zinco: { dmg: 1.21, speed: 1.05, perk: "leve", text: "Ataques 5% mais rápidos." },
  titanio: { dmg: 1.55, speed: 1.13, perk: "leve", text: "A leveza do titânio aumenta a velocidade em 13%." },
  niquel: { dmg: 1.35, speed: 1.01, perk: "", text: "Velocidade de ataque +1%." },
  tungstenio: { dmg: 1.81, speed: 0.92, perk: "peso", text: "Golpes pesados interrompem o ataque do alvo." },
  draconita: { dmg: 1.72, speed: 1, perk: "brasa", text: "Queima o alvo por 3 segundos." },
};

export const WEAPON_METALS = Object.keys(EDGE) as Metal[];

export type Weapon = {
  id: number;
  wear?: number;
  family: Family;
  /** Armas de ofício antigas não registravam qual instrumento foi forjado. */
  specialty?: ClassWeapon;
  model?: Model;
  /** Identificador do chefe. Uma só relíquia por arma, separada do encantamento. */
  relic?: string;
  metal: Metal;
  quality: number;
  plus: number;
  charm?: { id: ArmCharm; level: number };
};
/** `thirst` é a parte do dano que volta como vida. */
export type Arm = { dmg: number; speed: number; color: number; glow: number; perk: Perk; thirst: number; ignite: number };

export const PLUS_MAX = 5;

export function weaponStats(w: Weapon): Arm {
  const e = EDGE[w.metal];
  const design = w.model && DESIGNS[w.model];
  const gem = w.relic ? RELICS[w.relic] : undefined;
  const charm = (id: ArmCharm) => (w.charm?.id === id ? w.charm.level : 0);
  const shines = w.metal !== "pedra" && ORES[w.metal].glow;
  return {
    dmg: e.dmg * QUALITY[w.quality].mul * (1 + w.plus * 0.06) * (1 + charm("fio") * 0.05)
      * (1 + (design?.dmg ?? 0)) * (1 + (gem?.dmg ?? 0)),
    speed: e.speed * (1 + charm("impeto") * 0.04) * (1 + (design?.speed ?? 0)) * (1 + (gem?.speed ?? 0)),
    color: gem?.color ?? design?.color ?? metalColor(w.metal),
    glow: Math.min(1, (gem ? .65 : design ? .4 : shines ? .3 : 0) + w.plus * .08 + (w.charm ? .2 : 0)),
    perk: e.perk,
    thirst: charm("sede") * .02 + (gem?.thirst ?? 0),
    ignite: Math.max(e.perk === "brasa" ? 3 : 0, 4 * charm("fogo")) + (gem?.ignite ?? 0),
  };
}

/** `held` é a arma da classe de quem olha: na mão certa, a peça leva o nome dela. */
export function weaponName(w: Weapon, held: ClassWeapon): string {
  const name = w.specialty ? ARMS[w.specialty].name : ARMS[held].family === w.family ? ARMS[held].name : FAMILY_NAME[w.family];
  const suffix = w.model ? DESIGNS[w.model].name : "de " + metalName(w.metal).toLowerCase();
  return (boundTo(w.model) ? suffix : name + " " + suffix) + (w.plus ? " +" + w.plus : "");
}

/* ------------------------------- receitas ------------------------------ */

export type StationKind = "bancada" | "forja" | "bigorna" | "mesa";
export const STATION_NAME: Record<StationKind, string> = { bancada: "Bancada", forja: "Forja", bigorna: "Bigorna", mesa: "Mesa de encantar" };

export type Cost = [ItemId, number][];
export type Make =
  | { kind: "item"; id: ItemId; n: number }
  | { kind: "tool"; tool: ToolKind; level: number }
  | { kind: "weapon"; metal: Metal; model?: Model }
  | { kind: "station"; station: StationKind };

export type WeaponMake = Extract<Make, { kind: "weapon" }>;

export function availableTo(r: Recipe, held: ClassWeapon): boolean {
  const bound = r.make.kind === "weapon" && boundTo(r.make.model);
  return !bound || bound === held;
}

/** A prévia, o minijogo e a peça gerada consultam o mesmo molde. */
export function forgedWeapon(m: WeaponMake, held: ClassWeapon, id = -1, score = .5): Weapon {
  const family = ARMS[held].family;
  const w: Weapon = { id, family, metal: m.metal, quality: qualityOf(score), plus: 0 };
  if (m.model) w.model = m.model;
  if (family === "oficio" || boundTo(m.model)) w.specialty = held;
  return w;
}

/** heat indica quanto do carvão do custo pode ser substituído por outro combustível.
 * Omitido na forja, todo o carvão fornece calor. Fora dela é sempre ingrediente. */
export type Recipe = { id: string; heat?: number; at: StationKind; tab: "caca" | "defesa" | "ferramentas" | "armas" | "fundir" | "blocos" | "casa" | "portas" | "pisos" | "balizas"; make: Make; cost: Cost };

const metalCost = (m: Metal, n: number): Cost => (m === "pedra" ? [["b:pedra", n * 2]] : [[`barra_${m}`, n]]);

function buildRecipes(): Recipe[] {
  const out: Recipe[] = [...KIT_RECIPES, ...HUNT_RECIPES];
  for (const tool of TOOL_KINDS) {
    TOOL_METALS.forEach((m, level) => {
      if (!m) return;
      const n = tool === "pa" ? 2 : 3;
      out.push({
        id: `${tool}_${m}`,
        at: m === "pedra" || m === "cobre" ? "bancada" : "bigorna",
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
  const block = (id: BlockId, n: number, at: StationKind, cost: Cost) => out.push({ id: `b_${id}`, at, tab: "blocos", make: { kind: "item", id: `b:${id}`, n }, cost });
  // Cada família segue o mesmo caminho. Nenhuma fundição usa o bloco
  // colocado como se fosse uma pepita. A bancada desfaz a compactação.
  for (const id of ORE_IDS) {
    const refined = refinedId(id);
    const compact = id === "carvao" ? "bloco_coque" : `bloco_${id}` as const;
    out.push({
      id: `fundir_${id}`, at: "forja", tab: "fundir",
      make: { kind: "item", id: refined, n: 1 },
      ...(id === "carvao" ? { heat: 0 } : {}),
      cost: id === "carvao" ? [["carvao", 1]] : [[id, 1], ["carvao", ORES[id].need > 3 ? 2 : 1]],
    });
    block(`bruto_${id}`, 1, "bancada", [[id, 4]]);
    out.push({
      id: `descompactar_${id}`, at: "bancada", tab: "blocos",
      make: { kind: "item", id, n: 4 }, cost: [[`b:bruto_${id}`, 1]],
    });
    block(compact, 2, "bigorna", [[refined, 2]]);
    out.push({
      id: id === "carvao" ? "reciclar_coque" : `reciclar_${id}`, at: "forja", tab: "fundir",
      make: { kind: "item", id: refined, n: 1 }, cost: [[`b:${compact}`, 1]],
    });
  }
  block("pedra", 2, "bancada", [["b:cascalho", 4]]);
  block("fornalha", 1, "bancada", [["b:pedra", 8], ["b:madeira", 1]]);
  block("arenito", 2, "bancada", [["b:areia", 4]]);
  for (const rock of ["granito", "diorito", "andesito", "pedregulho"] as const)
    out.push({ id: "talhar_" + rock, at: "bancada", tab: "blocos", make: { kind: "item", id: "b:pedra", n: 2 }, cost: [[`b:${rock}`, 2]] });
  block("terra_arada", 3, "bancada", [["b:terra", 3]]);
  block("terra", 1, "bancada", [["b:grama", 1]]);
  block("grama", 2, "bancada", [["b:terra", 2], ["b:folhas", 1]]);
  block("sementes", 3, "bancada", [["b:folhas", 2]]);
  block("onix_lavrado", 4, "bancada", [["b:onix", 4]]);
  block("quartzito_lavrado", 4, "bancada", [["b:quartzito", 4]]);
  block("gnaisse_lavrado", 4, "bancada", [["b:gnaisse", 4]]);
  block("arenito_rubro", 2, "bancada", [["b:areia_vermelha", 4]]);
  block("viga_pinho", 2, "bancada", [["b:tabua_pinho", 4]]);
  block("viga_celestial", 2, "bancada", [["b:tabua_celestial", 4]]);
  block("viga_abissal", 2, "bancada", [["b:tabua_abissal", 4]]);
  for (const [log, board] of [
    ["carvalho", "madeira"], ["madeira_seca", "madeira"], ["betula", "tabua_betula"],
    ["madeira_escura", "tabua_escura"], ["madeira_celestial", "tabua_celestial"],
    ["madeira_abissal", "tabua_abissal"], ["pinho", "tabua_pinho"], ["mangue", "tabua_mangue"],
  ] as const) {
    out.push({ id: "serrar_" + log, at: "bancada", tab: "blocos", make: { kind: "item", id: `b:${board}`, n: log === "madeira_seca" ? 2 : 4 }, cost: [[`b:${log}`, 1]] });
    if (board !== "madeira") out.push({ id: "aparar_" + board, at: "bancada", tab: "blocos", make: { kind: "item", id: "b:madeira", n: 1 }, cost: [[`b:${board}`, 1]] });
  }
  for (const id of ["areia_branca", "areia_negra", "areia_vermelha"] as const)
    out.push({ id: "vidro_" + id, at: "forja", tab: "blocos", make: { kind: "item", id: "b:vidro", n: 4 }, cost: [[`b:${id}`, 4], ["carvao", 1]] });
  for (const id of ["humus", "turfa", "serrapilheira", "terra_roxa", "lama"] as const)
    out.push({ id: "arar_" + id, at: "bancada", tab: "blocos", make: { kind: "item", id: "b:terra_arada", n: 1 }, cost: [[`b:${id}`, 1]] });
  out.push(
    { id: "assar_pao", at: "forja", tab: "fundir", make: { kind: "item", id: "pao", n: 2 }, cost: [["trigo", 3], ["carvao", 1]] },
    { id: "assar_torta", at: "forja", tab: "fundir", make: { kind: "item", id: "torta", n: 2 }, cost: [["trigo", 3], ["fruta", 2], ["carvao", 1]] },
    { id: "tijolo_argila", at: "forja", tab: "blocos", make: { kind: "item", id: "b:tijolo", n: 6 }, cost: [["b:argila", 4], ["carvao", 1]] },
    { id: "carvao_tronco", at: "forja", tab: "fundir", make: { kind: "item", id: "carvao", n: 1 }, cost: [["b:tronco", 2]] },
    { id: "reparo_ferro", at: "bigorna", tab: "ferramentas", make: { kind: "item", id: "reparo", n: 2 }, cost: [["barra_ferro", 1], ["b:madeira", 2]] },
    { id: "debulhar", at: "bancada", tab: "blocos", make: { kind: "item", id: "b:sementes", n: 2 }, cost: [["trigo", 1]] },
    { id: "enfardar", at: "bancada", tab: "blocos", make: { kind: "item", id: "b:feno", n: 2 }, cost: [["trigo", 4]] },
    { id: "carvao_seco", at: "forja", tab: "fundir", make: { kind: "item", id: "carvao", n: 1 }, cost: [["b:madeira_seca", 1]] },
    { id: "carvao_turfa", at: "forja", tab: "fundir", make: { kind: "item", id: "carvao", n: 1 }, cost: [["b:turfa", 3]] },
  );
  block("vidro", 4, "forja", [["b:areia", 4], ["carvao", 1]]);
  block("ladrilho", 4, "forja", [["b:argila", 4], ["carvao", 1]]);
  block("telha_vermelha", 4, "forja", [["b:argila", 3], ["b:terra", 1], ["carvao", 1]]);
  block("telha_azul", 4, "forja", [["b:argila", 3], ["b:ardosia", 1], ["carvao", 1]]);
  block("telha_marrom", 4, "forja", [["b:argila", 3], ["b:turfa", 1], ["carvao", 1]]);
  block("marmore_lavrado", 4, "bancada", [["b:marmore", 4]]);
  block("tijolo_sombrio", 4, "forja", [["b:rocha_sombria", 4], ["carvao", 1]]);
  block("lampiao_solar", 3, "bancada", [["b:lanterna", 3], ["barra_solarita", 1]]);
  const piece = (id: BlockId, n: number, tab: Recipe["tab"], cost: Cost) =>
    out.push({ id: "b_" + id, at: "bancada", tab, cost, make: {kind:"item", id: `b:${id}`, n} });
  piece("porta", 1, "portas", [["b:madeira", 6]]);
  for (const [wood] of WOODS) piece(`porta_${wood}`, 1, "portas", [[`b:tabua_${wood}`, 6]]);
  for (const {ore} of MINERALS) {
    const refined = refinedId(ore);
    piece(`porta_${ore}`, 1, "portas", [[refined, 2], ["b:madeira", 4]]);
    piece(`piso_${ore}`, 4, "pisos", [[refined, 1], ["b:pedra", 4]]);
    piece(`baliza_${ore}`, 2, "balizas", [[refined, 1], ["b:vidro", 2], ["carvao", 1]]);
  }
  for (const ore of ["verdita", "gelaria", "solarita"] as const) {
    const id = `selo_${ore}` as const;
    out.push({ id, at: "bancada", tab: "casa", make: {kind:"item", id, n:2},
      cost: [[`barra_${ore}`,1], ["b:cristal",1], ["b:madeira",1]] });
  }
  block("janela", 2, "bancada", [["b:madeira", 2], ["b:vidro", 2]]);
  block("janela_abissal", 2, "bancada", [["b:tabua_abissal", 2], ["b:vidro", 2]]);
  block("vitral_celeste", 4, "forja", [["b:vidro", 4], ["gelaria", 1], ["carvao", 1]]);
  block("vitral_rubro", 4, "forja", [["b:vidro", 4], ["draconita", 1], ["carvao", 1]]);
  block("painel_carvalho", 4, "bancada", [["b:madeira", 4]]);
  block("painel_escuro", 4, "bancada", [["b:tabua_escura", 4]]);
  block("lanterna", 2, "bancada", [["b:madeira", 2], ["carvao", 1]]);
  block("pedra_lavrada", 4, "bancada", [["b:pedra", 4]]);
  block("pedra_polida", 4, "bancada", [["b:pedra", 2], ["b:andesito", 2]]);
  block("pedra_musgosa", 4, "bancada", [["b:pedra", 3], ["b:musgo", 1]]);
  block("pedra_esculpida", 2, "bancada", [["b:pedra_lavrada", 2]]);
  block("pedregulho", 4, "bancada", [["b:pedra", 3], ["b:cascalho", 1]]);
  block("ardosia_lavrada", 4, "bancada", [["b:ardosia", 4]]);
  block("arenito_lavrado", 4, "bancada", [["b:arenito", 4]]);
  block("tronco", 2, "bancada", [["b:madeira", 4]]);
  block("folhas", 4, "bancada", [["b:madeira", 1], ["fruta", 1]]);
  block("feno", 4, "bancada", [["b:folhas", 4]]);
  block("estante", 2, "bancada", [["b:madeira", 6]]);
  block("reboco", 4, "bancada", [["b:areia", 2], ["b:calcario", 2]]);
  block("enxaimel", 4, "bancada", [["b:reboco", 3], ["b:madeira", 1]]);
  out.push(
    { id: "amuleto", at: "mesa", tab: "defesa", make: { kind: "item", id: "amuleto", n: 1 }, cost: [["barra_ouro", 3], ["b:ametista", 4], ["b:cristal", 2]] },
    { id: "asas", at: "bancada", tab: "ferramentas", make: { kind: "item", id: "asas", n: 1 }, cost: [["caca:pena", 4], ["barra_ferro", 2], ["b:cristal", 1]] },
    { id: "balde", at: "bancada", tab: "ferramentas", make: { kind: "item", id: "balde", n: 1 }, cost: [["barra_ferro", 3]] },
    { id: "reparo", at: "bancada", tab: "ferramentas", make: { kind: "item", id: "reparo", n: 1 }, cost: [["barra_cobre", 1], ["b:madeira", 2]] },
    { id: "carvoaria", at: "forja", tab: "fundir", make: { kind: "item", id: "carvao", n: 1 }, cost: [["b:madeira", 4]] },
    { id: "tijolo", at: "forja", tab: "blocos", make: { kind: "item", id: "b:tijolo", n: 4 }, cost: [["b:terra", 4], ["carvao", 1]] },
    { id: "pocao", at: "bancada", tab: "casa", make: { kind: "item", id: "pocao", n: 1 }, cost: [["fruta", 3]] },
    { id: "c_bancada", at: "bancada", tab: "casa", make: { kind: "station", station: "bancada" }, cost: [["b:madeira", 10]] },
    { id: "c_forja", at: "bancada", tab: "casa", make: { kind: "station", station: "forja" }, cost: [["b:pedra", 16], ["carvao", 4]] },
    { id: "c_bigorna", at: "bancada", tab: "casa", make: { kind: "station", station: "bigorna" }, cost: [["barra_ferro", 5]] },
    { id: "c_mesa", at: "bancada", tab: "casa", make: { kind: "station", station: "mesa" }, cost: [["b:obsidiana", 4], ["b:ametista", 2], ["b:estante", 1]] },
  );
  return out;
}

export const RECIPES = buildRecipes();

/** Conserto: a parte do metal que se gastou, com no mínimo uma peça. */
export function mendCost(g: Gear, tool: ToolKind): Cost {
  const m = TOOL_METALS[g.tools[tool]];
  const part = g.wear[tool] / TOOL_LIFE[g.tools[tool]];
  if (!m || part <= 0) return [];
  return m === "pedra" ? [["b:pedra", 1]] : [[`barra_${m}`, Math.max(1, Math.ceil(part * 2))]];
}

/** Quanto resta da ferramenta, de 0 a 1. */
export function toolLeft(g: Gear, tool: ToolKind): number {
  const life = TOOL_LIFE[g.tools[tool]];
  return life ? Math.max(0, 1 - g.wear[tool] / life) : 0;
}

/** O kit é de uso único. Uma ferramenta inteira não consome material. */
export function patchTool(s: Pack, tool: ToolKind): number {
  const g = s.gear;
  const life = TOOL_LIFE[g.tools[tool]];
  if (!life || !g.wear[tool] || countOf(s, "reparo") < 1) return 0;
  const fixed = Math.min(g.wear[tool], Math.ceil(life * 0.35));
  give(s, "reparo", -1);
  g.wear[tool] -= fixed;
  return fixed;
}

/** Ferramenta gasta não some: trabalha como a de pedra, e na metade do ritmo, até o conserto. */
export function toolLevel(g: Gear, tool: ToolKind): number {
  return toolLeft(g, tool) > 0 ? g.tools[tool] : Math.min(1, g.tools[tool]);
}

/** Uma batida. Devolve "gasta" na hora em que ela acaba, "fraca" quando passa de 90%. */
export function wearTool(g: Gear, tool: ToolKind, roll = Math.random()): "gasta" | "fraca" | null {
  const life = TOOL_LIFE[g.tools[tool]];
  if (!life || g.wear[tool] >= life) return null;
  const firm = g.charms[tool].firmeza ?? 0;
  if (firm && roll >= 1 / (1 + firm)) return null;
  const had = g.wear[tool];
  g.wear[tool] = had + 1;
  if (had + 1 >= life) return "gasta";
  return had < life * 0.9 && had + 1 >= life * 0.9 ? "fraca" : null;
}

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
  selectedTool: ToolKind | "auto";
  tools: Record<ToolKind, number>;
  /** Batidas que cada ferramenta já levou. */
  wear: Record<ToolKind, number>;
  charms: Record<ToolKind, Partial<Record<ToolCharm, number>>>;
  reserve: { id: ItemId; n: number }[];
  kit: Kit;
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
    selectedTool: "auto",
    tools: { picareta: 0, machado: 0, pa: 0 },
    wear: { picareta: 0, machado: 0, pa: 0 },
    charms: { picareta: {}, machado: {}, pa: {} },
    reserve: [],
    kit: readKit(),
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
  for (const tool of TOOL_KINDS) {
    const level = raw.tools?.[tool] ?? 0;
    const used = raw.wear?.[tool] ?? 0;
    base.tools[tool] = Number.isInteger(level) && TOOL_METALS[level] ? level : 0;
    base.wear[tool] = Number.isFinite(used) ? Math.max(0, Math.min(TOOL_LIFE[base.tools[tool]], Math.floor(used))) : 0;
    for (const id of CHARM_IDS) {
      const allowed = CHARMS[id].on;
      if (allowed === "arma" || !allowed.includes(tool)) continue;
      const n = raw.charms?.[tool]?.[id as ToolCharm] ?? 0;
      if (Number.isInteger(n) && n > 0) base.charms[tool][id as ToolCharm] = Math.min(n, CHARM_MAX);
    }
  }
  // Saves antigos podem não ter reforço ou o último número de série.
  // Preserve as peças e evite que uma forja nova use o número de uma arma antiga.
  const weapons: Weapon[] = [];
  let nextWeapon = Number.isSafeInteger(raw.nextWeapon) && raw.nextWeapon! > 0 ? raw.nextWeapon! : 1;
  for (const w of list(raw.weapons, base.weapons)) {
    if (!w || !WEAPON_METALS.includes(w.metal) || !Object.hasOwn(FAMILY_NAME, w.family)) continue;
    const validId = Number.isSafeInteger(w.id) && w.id >= 0 && !weapons.some((other) => other.id === w.id);
    const id = validId ? w.id : nextWeapon;
    nextWeapon = Math.max(nextWeapon, id + 1);
    const quality = Number.isInteger(w.quality) && QUALITY[w.quality] ? w.quality : 1;
    const plus = Number.isInteger(w.plus) ? Math.min(PLUS_MAX, Math.max(0, w.plus)) : 0;
    const item: Weapon = { id, family: w.family, metal: w.metal, quality, plus };
    if (w.specialty && Object.hasOwn(ARMS, w.specialty) && ARMS[w.specialty].family === w.family &&
        (w.family === "oficio" || (w.model === w.specialty && DESIGNS[w.model].metal === w.metal))) {
      item.specialty = w.specialty;
    }
    readDesign(w, item);
    if (Number.isSafeInteger(w.wear) && w.wear! > 0) item.wear = Math.min(weaponLife(item), w.wear!);
    const charm = w.charm;
    if (charm && CHARMS[charm.id]?.on === "arma" && Number.isInteger(charm.level) && charm.level > 0) {
      item.charm = { id: charm.id, level: Math.min(CHARM_MAX, charm.level) };
    }
    weapons.push(item);
  }
  const items = raw.items && typeof raw.items === "object" ? { ...raw.items } : base.items;
  for (const id of Object.keys(items) as ItemId[]) {
    const n = items[id];
    if (!Number.isSafeInteger(n) || n! < 0) delete items[id];
  }
  return {
    me: typeof raw.me === "string" && raw.me ? raw.me : base.me,
    reserve: list(raw.reserve, base.reserve)
      .filter(e => e && Number.isInteger(e.n) && e.n > 0 && e.n <= STACK && ITEMS.some(i => i.id === e.id) && itemLimit(e.id) === STACK)
      .slice(0, RESERVE_CAP).map(({ id, n }) => ({ id, n })),
    kit: readKit(raw.kit, items),
    items,
    selectedTool: TOOL_KINDS.find((tool) => tool === raw.selectedTool && base.tools[tool] > 0) ?? "auto",
    tools: base.tools,
    wear: base.wear,
    charms: base.charms,
    weapons,
    equipped: weapons.find((w) => w.id === raw.equipped && (w.wear ?? 0) < weaponLife(w))?.id ?? -1,
    nextWeapon,
    plots: list(raw.plots, base.plots),
    stations: list(raw.stations, base.stations),
    veins: list(raw.veins, base.veins),
    trees: list(raw.trees, base.trees),
  };
}

/** O mapa mudou: terreno, veios e árvores eram de lá. As peças montadas voltam em material. */
export function leaveWorld(s: Pack) {
  for (const st of s.gear.stations) refundStation(s, st.kind);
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

function setCount(s: Pack, id: ItemId, amount: number) {
  if (id.startsWith("b:")) s.bag[blockIndex(id.slice(2) as BlockId)] = amount;
  else {
    if (id === "amuleto" && amount <= 0) s.gear.kit.amulet = false;
    const a = armorFor(id);
    if (a) {
      if (amount > 0) s.gear.kit.pieces[a.id] ??= { wear: 0, hits: 0 };
      else {
        delete s.gear.kit.pieces[a.id];
        if (s.gear.kit.worn[a.slot] === a.id) delete s.gear.kit.worn[a.slot];
      }
    }
    s.gear.items[id] = amount;
  }
}

/** Recolher uma estação devolve bens existentes, mesmo com pilha cheia. */
export function refundStation(s: Pack, kind: StationKind) {
  for (const [id, n] of stationCost(kind)) setCount(s, id, countOf(s, id) + n);
}

/** Guarda e devolve quanto coube na pilha. */
export function give(s: Pack, id: ItemId, n: number): number {
  if (!Number.isSafeInteger(n)) return 0;
  const had = countOf(s, id);
  // Devolver uma obra pode deixar a pilha acima do limite. Não descarte o excedente.
  const now = n <= 0 ? Math.max(0, had + n) : Math.max(had, Math.min(itemLimit(id), had + n));
  setCount(s, id, now);
  return now - had;
}

export function canPay(s: Pack, cost: Cost): boolean {
  const reserved = new Map<ItemId, number>();
  for (const [id, n] of cost) {
    if (!Number.isSafeInteger(n) || n < 1) return false;
    const amount = (reserved.get(id) ?? 0) + n;
    if (countOf(s, id) < amount) return false;
    reserved.set(id, amount);
  }
  return true;
}

export function pay(s: Pack, cost: Cost): boolean {
  if (!canPay(s, cost)) return false;
  for (const [id, n] of cost) give(s, id, -n);
  return true;
}

/** Contabiliza cada ingrediente uma única vez e reserva espaço para o resultado inteiro. */
export function batchLimit(s: Pack, r: Recipe): number {
  const made = r.make;
  if (made.kind !== "item") return canPay(s, r.cost) ? 1 : 0;
  if (!Number.isSafeInteger(made.n) || made.n < 1 || !canPay(s, r.cost)) return 0;
  const free = Math.max(0, itemLimit(made.id) - countOf(s, made.id));
  let n = Math.floor(free / made.n);
  const cost = new Map<ItemId, number>();
  for (const [id, amount] of r.cost) cost.set(id, (cost.get(id) ?? 0) + amount);
  for (const [id, amount] of cost) n = Math.min(n, Math.floor(countOf(s, id) / amount));
  // O lote também precisa de espaço para todos os baldes que vão voltar vazios.
  const buckets = (cost.get("b:agua") ?? 0) + (cost.get("b:lava") ?? 0);
  if (buckets) n = Math.min(n, Math.floor(Math.max(0, STACK - countOf(s, "balde")) / buckets));
  return n;
}

/** O lote imediato e o da fornalha devolvem os recipientes na hora da cobrança. */
export function payBatch(s: Pack, r: Recipe, times: number): boolean {
  if (r.make.kind !== "item" || !Number.isSafeInteger(times) || times < 1 || times > batchLimit(s, r)) return false;
  for (const [id, amount] of r.cost) {
    give(s, id, -amount * times);
    if (id === "b:agua" || id === "b:lava") give(s, "balde", amount * times);
  }
  return true;
}

/** A chamada é atômica, inclusive quando o botão de lote é tocado duas vezes. */
export function makeBatch(s: Pack, r: Recipe, times: number): number {
  const made = r.make;
  if (made.kind !== "item" || !payBatch(s, r, times)) return 0;
  return give(s, made.id, made.n * times);
}

/** Excedentes podem ser divididos em várias pilhas, nunca convertidos em itens equipáveis. */
export function stow(g: Gear, id: ItemId, n: number): number {
  if (!Number.isSafeInteger(n) || n <= 0 || itemLimit(id) !== STACK) return 0;
  let left = n;
  for (const stack of g.reserve) {
    if (stack.id !== id || stack.n >= STACK) continue;
    const part = Math.min(left, STACK - stack.n);
    stack.n += part;
    left -= part;
    if (!left) return n;
  }
  while (left > 0 && g.reserve.length < RESERVE_CAP) {
    const part = Math.min(left, STACK);
    g.reserve.push({ id, n: part });
    left -= part;
  }
  return n - left;
}
