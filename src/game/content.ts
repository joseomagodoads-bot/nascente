import { ADDITIONS } from "@/game/blocks";
import type { Banner, HudBoss } from "@/game/horde";
import type { Rank } from "@/game/bestiary";
import type { StationKind } from "@/game/gear";
import type { WorkHud } from "@/game/works";
import { CLASSES, SOUL_DOMS, type ClassId } from "@/game/classes";
import { fitLook, rollLook, type Look } from "@/game/looks";
import { RACES, type RaceId } from "@/game/races";


export const SKILL_RANKS = ["F", "D", "C", "B", "A", "S"] as const;
export type SkillRank = (typeof SKILL_RANKS)[number];

export const SKILL_MUL: Record<SkillRank, number> = {
  F: 0.78,
  D: 0.9,
  C: 1,
  B: 1.16,
  A: 1.36,
  S: 1.6,
};

export function skillRankIndex(rank: SkillRank): number {
  return SKILL_RANKS.indexOf(rank);
}

export type BiomeId =
  | "floresta"
  | "pantano"
  | "deserto"
  | "gelo"
  | "trevas"
  | "sagrado"
  | "vulcao";

export type RGB = [number, number, number];

export type BiomeDef = {
  id: BiomeId;
  name: string;
  line: string;
  top: RGB;
  side: RGB;
  fog: string;
  sky: string;
};

export const BIOMES: BiomeDef[] = [
  {
    id: "floresta",
    name: "Floresta",
    line: "Clareiras abertas e mata fechada.",
    top: [0.36, 0.54, 0.24],
    side: [0.42, 0.29, 0.17],
    fog: "#b7cbb8",
    sky: "#b7cbb8",
  },
  {
    id: "pantano",
    name: "Pântano",
    line: "Água rasa, lama e coisa morta.",
    top: [0.24, 0.31, 0.2],
    side: [0.23, 0.2, 0.16],
    fog: "#8a9484",
    sky: "#8a9484",
  },
  {
    id: "deserto",
    name: "Deserto",
    line: "Dunas, bandidos e ossos ao sol.",
    top: [0.82, 0.69, 0.42],
    side: [0.72, 0.53, 0.29],
    fog: "#e6c99a",
    sky: "#e6c99a",
  },
  {
    id: "gelo",
    name: "Gelo",
    line: "Serra branca. O ar corta.",
    top: [0.9, 0.93, 0.95],
    side: [0.54, 0.63, 0.7],
    fog: "#d5e4ee",
    sky: "#d5e4ee",
  },
  {
    id: "trevas",
    name: "Trevas",
    line: "Onde a luz desiste primeiro.",
    top: [0.16, 0.14, 0.21],
    side: [0.1, 0.09, 0.12],
    fog: "#1a1422",
    sky: "#1a1422",
  },
  {
    id: "sagrado",
    name: "Sagrado",
    line: "Pedra clara e coisa que não deveria ter asas.",
    top: [0.93, 0.9, 0.77],
    side: [0.85, 0.83, 0.77],
    fog: "#f3e7c8",
    sky: "#f3e7c8",
  },
  {
    id: "vulcao",
    name: "Vulcão",
    line: "Cinza, fenda e dragão.",
    top: [0.29, 0.19, 0.16],
    side: [0.17, 0.11, 0.1],
    fog: "#c98a72",
    sky: "#c98a72",
  },
];

export type BlockId =
  | "terra"
  | "madeira"
  | "pedra"
  | "tijolo"
  | "gelo"
  | "areia"
  | "obsidiana"
  | "marmore"
  | "cascalho"
  | "argila"
  | "granito"
  | "diorito"
  | "andesito"
  | "ardosia"
  | "basalto"
  | "calcario"
  | "arenito"
  | "neve"
  | "musgo"
  | "tronco"
  | "folhas"
  | "pedra_lavrada"
  | "pedra_musgosa"
  | "ardosia_lavrada"
  | "arenito_lavrado"
  | "pedra_polida"
  | "pedregulho"
  | "vidro"
  | "lanterna"
  | "cristal"
  | "cogumelo"
  | "ametista"
  | "bloco_cobre"
  | "bloco_ferro"
  | "bloco_ouro"
  | "ladrilho"
  | "estante"
  | "telha_vermelha"
  | "telha_azul"
  | "reboco"
  | "enxaimel"
  | "feno"
  | "magma"
  | "pedra_esculpida"
  | "agua"
  | "lava"
  | (typeof ADDITIONS)[number][1];

export const BLOCKS: { id: BlockId; name: string; color: number }[] = [
  { id: "terra", name: "Terra", color: 0x6b4a2e },
  { id: "madeira", name: "Madeira", color: 0x8a5a32 },
  { id: "pedra", name: "Pedra", color: 0x7d7a74 },
  { id: "tijolo", name: "Tijolo", color: 0xa24b32 },
  { id: "gelo", name: "Gelo", color: 0xc5d6e0 },
  { id: "areia", name: "Areia", color: 0xd2b36a },
  { id: "obsidiana", name: "Obsidiana", color: 0x2a2428 },
  { id: "marmore", name: "Mármore", color: 0xe7e0d0 },
  { id: "cascalho", name: "Cascalho", color: 0x7f7a74 },
  { id: "argila", name: "Argila", color: 0x9aa0a8 },
  { id: "granito", name: "Granito", color: 0x9c6452 },
  { id: "diorito", name: "Diorito", color: 0xc9c7c2 },
  { id: "andesito", name: "Andesito", color: 0x84868a },
  { id: "ardosia", name: "Ardósia", color: 0x3f444c },
  { id: "basalto", name: "Basalto", color: 0x57504f },
  { id: "calcario", name: "Calcário", color: 0xd8cfb8 },
  { id: "arenito", name: "Arenito", color: 0xc99a60 },
  { id: "neve", name: "Neve", color: 0xeef4fa },
  { id: "musgo", name: "Musgo", color: 0x5f7a3a },
  { id: "tronco", name: "Tronco", color: 0x5e4630 },
  { id: "folhas", name: "Folhas", color: 0x4c7a2c },
  { id: "pedra_lavrada", name: "Pedra lavrada", color: 0x86868a },
  { id: "pedra_musgosa", name: "Pedra musgosa", color: 0x6d7d58 },
  { id: "ardosia_lavrada", name: "Ardósia lavrada", color: 0x434954 },
  { id: "arenito_lavrado", name: "Arenito lavrado", color: 0xd8b07a },
  { id: "pedra_polida", name: "Pedra polida", color: 0x9a9b9d },
  { id: "pedregulho", name: "Pedregulho", color: 0x8a857c },
  { id: "vidro", name: "Vidro", color: 0xc8e6ee },
  { id: "lanterna", name: "Lanterna", color: 0xffb650 },
  { id: "cristal", name: "Cristal de luz", color: 0x8fdcff },
  { id: "cogumelo", name: "Cogumelo de luz", color: 0x46dcb4 },
  { id: "ametista", name: "Ametista", color: 0x9a5fd8 },
  { id: "bloco_cobre", name: "Bloco de cobre", color: 0xc9743c },
  { id: "bloco_ferro", name: "Bloco de ferro", color: 0xc9ccd0 },
  { id: "bloco_ouro", name: "Bloco de ouro", color: 0xf0bb3a },
  { id: "ladrilho", name: "Ladrilho", color: 0x4a7f9a },
  { id: "estante", name: "Estante", color: 0x8a5a32 },
  { id: "telha_vermelha", name: "Telha vermelha", color: 0xa84a32 },
  { id: "telha_azul", name: "Telha azul", color: 0x46649a },
  { id: "reboco", name: "Reboco", color: 0xe2d6bc },
  { id: "enxaimel", name: "Enxaimel", color: 0xb8a284 },
  { id: "feno", name: "Feno", color: 0xd8b04a },
  { id: "magma", name: "Magma", color: 0xc8481c },
  { id: "pedra_esculpida", name: "Pedra esculpida", color: 0x8f8f92 },
  // Não é bloco: vira nascente em `flow.ts`. Bloco novo entra depois dela, e PLACED precisa de um lugar vago (M.AIR) nesta posição.
  { id: "agua", name: "Água", color: 0x3f9fc4 },
  { id: "lava", name: "Lava", color: 0xff7023 },
  ...ADDITIONS.map(([, id, name, color]) => ({ id, name, color })),
];
export const LAVA_BLOCK = BLOCKS.findIndex((b) => b.id === "lava");
export const WATER_BLOCK = BLOCKS.findIndex((b) => b.id === "agua");

/** O que aparece na barra de construção: o que há na mochila, o que está na mão e os dois líquidos, mesmo sem o balde cheio. */
export function shelf(bag: number[], held: number): number[] {
  return BLOCKS.flatMap((_, i) => ((bag[i] ?? 0) > 0 || i === held || i === WATER_BLOCK || i === LAVA_BLOCK ? [i] : []));
}

/** Os até nove blocos à mostra no PC, que atendem às teclas 1 a 9. */
export function shelfPage(bag: number[], held: number): number[] {
  const all = shelf(bag, held);
  const page = Math.floor(Math.max(0, all.indexOf(held)) / 9);
  return all.slice(page * 9, page * 9 + 9);
}

export function blockIndex(id: BlockId): number {
  return BLOCKS.findIndex((b) => b.id === id);
}

export function biomeDrop(id: BiomeId): BlockId {
  switch (id) {
    case "deserto":
      return "areia";
    case "gelo":
      return "gelo";
    case "trevas":
      return "obsidiana";
    case "sagrado":
      return "marmore";
    case "vulcao":
      return "tijolo";
    default:
      return "terra";
  }
}

/** Os quatro botões: dois dons da classe, o dom da alma e a ult. */
export type Soul = {
  developer?: true;
  race: RaceId;
  cls: ClassId;
  dom: string;
  ranks: [SkillRank, SkillRank, SkillRank, SkillRank];
  look: Look;
};

function rollSkillRank(rng: () => number): SkillRank {
  const w = [22, 22, 20, 18, 12, 6];
  let t = rng() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) {
    t -= w[i];
    if (t <= 0) return SKILL_RANKS[i];
  }
  return "C";
}

/** Tudo sorteado: raça, classe, dom da alma, rank de cada dom e aparência. */
export function rollSoul(rng: () => number = Math.random): Soul {
  const pick = <T,>(list: readonly T[]) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
  const race = pick(RACES).id;
  const rank = () => rollSkillRank(rng);
  return { race, cls: pick(CLASSES).id, dom: pick(SOUL_DOMS).id, ranks: [rank(), rank(), rank(), rank()], look: rollLook(race, rng) };
}

/** Aceita a alma de um save antigo (raça e três dons soltos) e completa o que falta. */
export function mendSoul(raw: unknown): Soul | null {
  if (!raw || typeof raw !== "object") return null;
  const old = raw as Partial<Soul> & { skills?: { id: string; rank: SkillRank }[] };
  const race = RACES.find((r) => r.id === old.race)?.id;
  if (!race) return null;
  const base = rollSoul();
  const isRank = (r: unknown): r is SkillRank => SKILL_RANKS.includes(r as SkillRank);
  const oldDom = old.skills?.find((k) => SOUL_DOMS.some((d) => d.id === k.id));
  const ranks = base.ranks.map((r, i) => (isRank(old.ranks?.[i]) ? old.ranks![i] : r)) as Soul["ranks"];
  if (!old.ranks && isRank(oldDom?.rank)) ranks[2] = oldDom!.rank;
  return {
    race,
    cls: CLASSES.find((c) => c.id === old.cls)?.id ?? base.cls,
    dom: SOUL_DOMS.find((d) => d.id === old.dom)?.id ?? oldDom?.id ?? base.dom,
    ranks,
    look: fitLook({ ...rollLook(race), ...(old.look ?? {}) }, race),
  };
}

export function xpNeed(level: number): number {
  return 28 + level * 22;
}

export type HudSkill = {
  name: string;
  rank: SkillRank;
  ult: boolean;
  cd: number;
  maxCd: number;
  /** Custo em mana, já com os descontos do momento. */
  cost: number;
  /** Tem recurso para usar agora. */
  paid: boolean;
  /** Outra etapa do mesmo dom espera o toque. */
  again: boolean;
};

export type HudTarget = {
  name: string;
  rank: Rank;
  hp: number;
  max: number;
  kind: string;
  level: number;
  stage: string;
  skills: number;
};

/** Linha do falso bate-papo do Mundo Invertido. */
export type FeedLine = { id: number; text: string; kind: "entrou" | "saiu" | "dica" };

export type HudSnap = {
  /** Só existe no Mundo Invertido. `omen` é o aviso da cena; `fire`, quanto a fogueira já pegou. */
  under: { omen: "" | "olhe" | "role"; feed: FeedLine[]; fire: number; near: boolean } | null;
  /** Travessia entre os mundos, 0 a 1, e para que lado. */
  turning: number;
  inward: boolean;
  flying?: boolean;
  flightStats?: { y: number; speed: number; state: string };
  refuge: boolean;
  hunt: string;
  warning: string;
  flash: boolean;
  charge: number;
  rollCd: number;
  counter: boolean;
  hp: number;
  maxHp: number;
  /** 0 a 1, e quanto cabe. */
  stamina: number;
  stamMax: number;
  /** Cor da classe. */
  hue: string;
  /** Câmera travada em `target`. */
  locked: boolean;
  level: number;
  xp: number;
  xpNeed: number;
  biome: string;
  biomeId: BiomeId;
  race: string;
  cls: string;
  /** Mana, ou sangue no hemomante. `value` de 0 a 1. */
  res: { name: string; color: string; value: number; amount: number; max: number };
  /** Escudo como fração da vida máxima. */
  shield: number;
  defense: number;
  weaponName: string;
  weaponLife: number | null;
  precisionStep: boolean;
  firstPerson: boolean;
  bar: { visible: number[]; page: number; pages: number };
  /** Cargas da mecânica da classe. `max` 0 não mostra nada. */
  mech: { name: string; now: number; max: number };
  skills: HudSkill[];
  target: HudTarget | null;
  boss: HudBoss | null;
  banner: Banner | null;
  ail: string;
  build: boolean;
  atFeet: boolean;
  facingLiquid: boolean;
  block: number;
  bag: number[];
  dead: boolean;
  deadText: string;
  toast: string;
  kills: number;
  deaths: number;
  hurt: number;
  buff: string;
  ready: boolean;
  threat: number[];
  /** Veio ou árvore ao alcance. O botão de ataque vira ferramenta. */
  work: WorkHud;
  excavation: { name: string; tool: string; progress: number; why: string } | null;
  /** O que a cura rápida vai usar. `wait` de 1 a 0 é a recarga. */
  food: { name: string; n: number; wait: number; left: number } | null;
  /** Bancada, forja, bigorna ou mesa de encantar ao alcance. */
  stations: StationKind[];
  kiln?: boolean;
  /** Dono do chão onde o jogador está. */
  zone: string;
  clockLabel: string;
  hasPlot: boolean;
  /** Por que a mira de construção não vale aqui. */
  denied: string;
  /** Nadando com a cabeça de fora, ou mergulhado. */
  swim: "" | "tona" | "fundo";
  /** Ar que resta, de 0 a 1. */
  breath: number;
  /** O que está no centro da mira. */
  rift: number;
  aimAt: "" | "cria" | "bloco" | "nao";
  /** Quadros por segundo e qualidade, quando o medidor está ligado. */
  contact?: string;
  perf: string;
};
