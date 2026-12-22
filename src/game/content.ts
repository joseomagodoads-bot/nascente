import type { StationKind } from "@/game/gear";
import type { WorkHud } from "@/game/works";

export const RANKS = ["F", "D", "C", "B", "A", "S", "SS", "SSS", "SSS+"] as const;
export type Rank = (typeof RANKS)[number];

export const SKILL_RANKS = ["F", "D", "C", "B", "A", "S"] as const;
export type SkillRank = (typeof SKILL_RANKS)[number];

export const RANK_MUL: Record<Rank, number> = {
  F: 0.72,
  D: 0.88,
  C: 1,
  B: 1.18,
  A: 1.4,
  S: 1.7,
  SS: 2.1,
  SSS: 2.6,
  "SSS+": 3.3,
};

export const SKILL_MUL: Record<SkillRank, number> = {
  F: 0.78,
  D: 0.9,
  C: 1,
  B: 1.16,
  A: 1.36,
  S: 1.6,
};

export const RANK_COLOR: Record<Rank, string> = {
  F: "#b7aa96",
  D: "#8fb56a",
  C: "#6aa8d6",
  B: "#b07ad4",
  A: "#e2b341",
  S: "#e07a3a",
  SS: "#d4534a",
  SSS: "#f4efe4",
  "SSS+": "#ffe7a3",
};

export function rankIndex(rank: Rank): number {
  return RANKS.indexOf(rank);
}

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

export const MONSTER_KINDS = [
  "lobo",
  "loboDemon",
  "arvore",
  "bandido",
  "slime",
  "dragao",
  "demonio",
  "celestial",
  "armadura",
  "zumbi",
  "esqueleto",
  "fantasma",
] as const;

export type MonsterKind = (typeof MONSTER_KINDS)[number];

export type MonsterDef = {
  kind: MonsterKind;
  name: string;
  hp: number;
  dmg: number;
  speed: number;
  range: number;
  aggro: number;
  xp: number;
  ranged: boolean;
  scale: number;
  color: number;
  accent: number;
};

export const MONSTERS: Record<MonsterKind, MonsterDef> = {
  lobo: {
    kind: "lobo",
    name: "Lobo",
    hp: 34,
    dmg: 7,
    speed: 4.4,
    range: 1.65,
    aggro: 12,
    xp: 12,
    ranged: false,
    scale: 1,
    color: 0x6e624f,
    accent: 0x2c261f,
  },
  loboDemon: {
    kind: "loboDemon",
    name: "Lobo Demoníaco",
    hp: 72,
    dmg: 11,
    speed: 4.8,
    range: 1.75,
    aggro: 14,
    xp: 24,
    ranged: false,
    scale: 1.08,
    color: 0x4a1e24,
    accent: 0xe07a3a,
  },
  arvore: {
    kind: "arvore",
    name: "Árvore Devoradora",
    hp: 130,
    dmg: 14,
    speed: 1.55,
    range: 2.35,
    aggro: 8,
    xp: 30,
    ranged: false,
    scale: 1.35,
    color: 0x3d4a28,
    accent: 0x6a2a22,
  },
  bandido: {
    kind: "bandido",
    name: "Bandido",
    hp: 48,
    dmg: 8,
    speed: 3.6,
    range: 1.8,
    aggro: 13,
    xp: 16,
    ranged: false,
    scale: 1,
    color: 0x6a5340,
    accent: 0xc44b3c,
  },
  slime: {
    kind: "slime",
    name: "Slime",
    hp: 26,
    dmg: 5,
    speed: 2.35,
    range: 1.45,
    aggro: 8,
    xp: 8,
    ranged: false,
    scale: 0.95,
    color: 0x6a8f4a,
    accent: 0xd6e6a8,
  },
  dragao: {
    kind: "dragao",
    name: "Dragão",
    hp: 240,
    dmg: 18,
    speed: 3.15,
    range: 9.5,
    aggro: 16,
    xp: 64,
    ranged: true,
    scale: 1.75,
    color: 0x7a2e1c,
    accent: 0xe07a3a,
  },
  demonio: {
    kind: "demonio",
    name: "Demônio",
    hp: 110,
    dmg: 14,
    speed: 3.7,
    range: 2.15,
    aggro: 14,
    xp: 36,
    ranged: false,
    scale: 1.15,
    color: 0x5a2030,
    accent: 0xd06a32,
  },
  celestial: {
    kind: "celestial",
    name: "Celestial",
    hp: 120,
    dmg: 12,
    speed: 3.35,
    range: 8.5,
    aggro: 14,
    xp: 40,
    ranged: true,
    scale: 1.12,
    color: 0xe7e0cc,
    accent: 0xe2b341,
  },
  armadura: {
    kind: "armadura",
    name: "Armadura Viva",
    hp: 150,
    dmg: 12,
    speed: 2.5,
    range: 1.95,
    aggro: 11,
    xp: 32,
    ranged: false,
    scale: 1.12,
    color: 0x8a8680,
    accent: 0x4a4742,
  },
  zumbi: {
    kind: "zumbi",
    name: "Zumbi",
    hp: 58,
    dmg: 8,
    speed: 2.15,
    range: 1.6,
    aggro: 10,
    xp: 14,
    ranged: false,
    scale: 1,
    color: 0x5a6a42,
    accent: 0x2e3824,
  },
  esqueleto: {
    kind: "esqueleto",
    name: "Esqueleto",
    hp: 40,
    dmg: 8,
    speed: 3.15,
    range: 8.2,
    aggro: 13,
    xp: 16,
    ranged: true,
    scale: 1,
    color: 0xe4dccb,
    accent: 0x6a6258,
  },
  fantasma: {
    kind: "fantasma",
    name: "Fantasma",
    hp: 44,
    dmg: 9,
    speed: 3.45,
    range: 7.4,
    aggro: 12,
    xp: 18,
    ranged: true,
    scale: 1.05,
    color: 0xc9d4de,
    accent: 0x8aa0b4,
  },
};

export type SpawnRow = { kind: MonsterKind; weight: number; min: Rank; max: Rank };

export const SPAWNS: Record<BiomeId, SpawnRow[]> = {
  floresta: [
    { kind: "lobo", weight: 40, min: "F", max: "B" },
    { kind: "slime", weight: 26, min: "F", max: "C" },
    { kind: "bandido", weight: 22, min: "D", max: "A" },
    { kind: "arvore", weight: 10, min: "C", max: "S" },
  ],
  pantano: [
    { kind: "slime", weight: 30, min: "F", max: "A" },
    { kind: "zumbi", weight: 32, min: "D", max: "A" },
    { kind: "fantasma", weight: 18, min: "C", max: "S" },
    { kind: "lobo", weight: 14, min: "F", max: "C" },
  ],
  deserto: [
    { kind: "bandido", weight: 30, min: "D", max: "A" },
    { kind: "esqueleto", weight: 32, min: "D", max: "A" },
    { kind: "armadura", weight: 20, min: "C", max: "S" },
    { kind: "dragao", weight: 6, min: "A", max: "SSS+" },
  ],
  gelo: [
    { kind: "lobo", weight: 28, min: "C", max: "A" },
    { kind: "esqueleto", weight: 26, min: "C", max: "S" },
    { kind: "fantasma", weight: 22, min: "B", max: "S" },
    { kind: "armadura", weight: 16, min: "B", max: "SS" },
  ],
  trevas: [
    { kind: "loboDemon", weight: 26, min: "B", max: "SS" },
    { kind: "zumbi", weight: 18, min: "C", max: "S" },
    { kind: "demonio", weight: 22, min: "A", max: "SSS" },
    { kind: "fantasma", weight: 16, min: "B", max: "SS" },
    { kind: "esqueleto", weight: 14, min: "C", max: "A" },
  ],
  sagrado: [
    { kind: "celestial", weight: 36, min: "A", max: "SSS" },
    { kind: "armadura", weight: 28, min: "B", max: "S" },
    { kind: "fantasma", weight: 20, min: "C", max: "A" },
  ],
  vulcao: [
    { kind: "dragao", weight: 22, min: "S", max: "SSS+" },
    { kind: "demonio", weight: 30, min: "A", max: "SS" },
    { kind: "armadura", weight: 18, min: "A", max: "S" },
    { kind: "slime", weight: 22, min: "C", max: "A" },
  ],
};

export type BlockId =
  | "terra"
  | "madeira"
  | "pedra"
  | "tijolo"
  | "gelo"
  | "areia"
  | "obsidiana"
  | "marmore";

export const BLOCKS: { id: BlockId; name: string; color: number }[] = [
  { id: "terra", name: "Terra", color: 0x6b4a2e },
  { id: "madeira", name: "Madeira", color: 0x8a5a32 },
  { id: "pedra", name: "Pedra", color: 0x7d7a74 },
  { id: "tijolo", name: "Tijolo", color: 0xa24b32 },
  { id: "gelo", name: "Gelo", color: 0xc5d6e0 },
  { id: "areia", name: "Areia", color: 0xd2b36a },
  { id: "obsidiana", name: "Obsidiana", color: 0x2a2428 },
  { id: "marmore", name: "Mármore", color: 0xe7e0d0 },
];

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

export type RaceId =
  | "humano"
  | "elfo"
  | "anao"
  | "orc"
  | "draconato"
  | "sombrio"
  | "acolito"
  | "pantano"
  | "gelo"
  | "espirito";

export type RaceDef = {
  id: RaceId;
  name: string;
  blurb: string;
  hp: number;
  dmg: number;
  spd: number;
  cdr: number;
  cloth: number;
  skin: number;
};

export const RACES: RaceDef[] = [
  {
    id: "humano",
    name: "Humano Errante",
    blurb: "Nada de especial — e por isso segura qualquer dom.",
    hp: 1,
    dmg: 1,
    spd: 1,
    cdr: 1,
    cloth: 0x8c4e32,
    skin: 0xc4926e,
  },
  {
    id: "elfo",
    name: "Elfo da Clareira",
    blurb: "Passo longo. Enxerga a presa antes dela.",
    hp: 0.9,
    dmg: 1.05,
    spd: 1.18,
    cdr: 0.9,
    cloth: 0x3e6b45,
    skin: 0xe0c2a2,
  },
  {
    id: "anao",
    name: "Anão da Forja",
    blurb: "Baixo, largo, teimoso. A pedra obedece.",
    hp: 1.28,
    dmg: 1.06,
    spd: 0.9,
    cdr: 1,
    cloth: 0x6a5344,
    skin: 0xd2a07a,
  },
  {
    id: "orc",
    name: "Orc do Sangue",
    blurb: "O golpe chega antes do pensamento.",
    hp: 1.12,
    dmg: 1.28,
    spd: 1.02,
    cdr: 1.06,
    cloth: 0x5a2e28,
    skin: 0x6e8a48,
  },
  {
    id: "draconato",
    name: "Draconato",
    blurb: "Escama quente. O fogo reconhece os seus.",
    hp: 1.16,
    dmg: 1.12,
    spd: 0.98,
    cdr: 0.94,
    cloth: 0x7a3020,
    skin: 0xc45a32,
  },
  {
    id: "sombrio",
    name: "Filho das Trevas",
    blurb: "Nasce onde a luz desiste. O corte é frio.",
    hp: 0.92,
    dmg: 1.22,
    spd: 1.08,
    cdr: 0.92,
    cloth: 0x2a2430,
    skin: 0xb7a8c4,
  },
  {
    id: "acolito",
    name: "Acólito Sagrado",
    blurb: "Uma ferida nele é um pedido, não uma sentença.",
    hp: 1.05,
    dmg: 0.94,
    spd: 1,
    cdr: 0.86,
    cloth: 0xe6dcc4,
    skin: 0xe8c8a8,
  },
  {
    id: "pantano",
    name: "Povo do Lodo",
    blurb: "Regenera no úmido. Cheira a musgo e ferro.",
    hp: 1.18,
    dmg: 0.96,
    spd: 0.96,
    cdr: 1,
    cloth: 0x3e4a32,
    skin: 0x7a8a58,
  },
  {
    id: "gelo",
    name: "Gigante do Gelo",
    blurb: "Cada passo é um inverno curto.",
    hp: 1.32,
    dmg: 1.08,
    spd: 0.86,
    cdr: 1.08,
    cloth: 0x8aa4b8,
    skin: 0xd5e4ee,
  },
  {
    id: "espirito",
    name: "Espírito Livre",
    blurb: "Quase não toca o chão. Os dons voltam cedo.",
    hp: 0.86,
    dmg: 1,
    spd: 1.22,
    cdr: 0.76,
    cloth: 0xd7c4a4,
    skin: 0xf3ead7,
  },
];

export type SkillFx =
  | "dash"
  | "cone"
  | "bolt"
  | "nova"
  | "buff"
  | "heal"
  | "root"
  | "execute"
  | "storm"
  | "summon";

export type SkillDef = {
  id: string;
  name: string;
  blurb: string;
  ult: boolean;
  fx: SkillFx;
  cd: number;
  tag: string;
};

export const SKILLS: SkillDef[] = [
  { id: "investida", name: "Investida", blurb: "Atravessa em linha e corta quem estiver no caminho.", ult: false, fx: "dash", cd: 6.5, tag: "corpo" },
  { id: "arco", name: "Arco de Ferro", blurb: "Meia-lua à frente. Curta e honesta.", ult: false, fx: "cone", cd: 5, tag: "corpo" },
  { id: "orbe", name: "Orbe Errante", blurb: "Um projétil que não erra de perto.", ult: false, fx: "bolt", cd: 4.2, tag: "tiro" },
  { id: "raizes", name: "Raízes", blurb: "O chão segura as pernas ao redor.", ult: false, fx: "root", cd: 8, tag: "controle" },
  { id: "sismo", name: "Salto Sísmico", blurb: "Sobe pouco e desce em área.", ult: false, fx: "nova", cd: 7, tag: "sismo" },
  { id: "lamina", name: "Lâmina de Vento", blurb: "Corte longo, fino, rápido.", ult: false, fx: "bolt", cd: 4.8, tag: "fino" },
  { id: "furia", name: "Fúria Curta", blurb: "Por uns segundos, tudo dói mais e anda mais.", ult: false, fx: "buff", cd: 9, tag: "furia" },
  { id: "muralha", name: "Muralha", blurb: "A pele vira pedra por um instante.", ult: false, fx: "buff", cd: 10, tag: "guarda" },
  { id: "dreno", name: "Dreno", blurb: "Corta e toma um pouco de volta.", ult: false, fx: "cone", cd: 7, tag: "vida" },
  { id: "pulso", name: "Pulso", blurb: "Onda curta em volta do corpo.", ult: false, fx: "nova", cd: 6.2, tag: "area" },
  { id: "gancho", name: "Gancho de Cinza", blurb: "Tiro pesado. Empurra.", ult: false, fx: "bolt", cd: 6, tag: "pesado" },
  { id: "bencao", name: "Bênção Menor", blurb: "Fecha ferida. Não faz milagre.", ult: false, fx: "heal", cd: 8, tag: "vida" },
  { id: "apocalipse", name: "Apocalipse Local", blurb: "Um círculo de ruína onde você pisa.", ult: true, fx: "nova", cd: 22, tag: "ruina" },
  { id: "ancestral", name: "Fúria Ancestral", blurb: "O corpo lembra de uma guerra que não viveu.", ult: true, fx: "buff", cd: 20, tag: "furia" },
  { id: "invocacao", name: "Invocação", blurb: "Chama um lobo que luta por você e depois some.", ult: true, fx: "summon", cd: 24, tag: "servo" },
  { id: "execucao", name: "Execução", blurb: "Quem já está caindo, cai de vez.", ult: true, fx: "execute", cd: 16, tag: "corpo" },
  { id: "tempestade", name: "Tempestade", blurb: "Cinco cortes saem ao mesmo tempo.", ult: true, fx: "storm", cd: 20, tag: "tiro" },
  { id: "dominio", name: "Domínio", blurb: "Tudo perto perde o passo e sangra.", ult: true, fx: "root", cd: 21, tag: "controle" },
  { id: "sopro", name: "Segundo Sopro", blurb: "Levanta, enche o peito, fica intocável um segundo.", ult: true, fx: "heal", cd: 28, tag: "sopro" },
  { id: "colosso", name: "Colosso", blurb: "Cresce. Aguenta. Esmaga o que encostar.", ult: true, fx: "buff", cd: 23, tag: "colosso" },
];

export type SoulSkill = { id: string; rank: SkillRank };

export type Soul = {
  race: RaceId;
  skills: SoulSkill[];
};

export function raceById(id: RaceId): RaceDef {
  return RACES.find((r) => r.id === id) ?? RACES[0];
}

export function skillById(id: string): SkillDef {
  return SKILLS.find((s) => s.id === id) ?? SKILLS[0];
}

function pickRank(rng: () => number): SkillRank {
  const w = [22, 22, 20, 18, 12, 6];
  let t = rng() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) {
    t -= w[i];
    if (t <= 0) return SKILL_RANKS[i];
  }
  return "C";
}

export function rollSoul(rng: () => number = Math.random): Soul {
  const race = RACES[Math.floor(rng() * RACES.length)].id;
  const normals = SKILLS.filter((s) => !s.ult);
  const ults = SKILLS.filter((s) => s.ult);
  const a = Math.floor(rng() * normals.length);
  let b = Math.floor(rng() * (normals.length - 1));
  if (b >= a) b += 1;
  const u = ults[Math.floor(rng() * ults.length)];
  const chosen = [normals[a], normals[b], u];
  return {
    race,
    skills: chosen.map((s) => ({ id: s.id, rank: pickRank(rng) })),
  };
}

export function rollMonsterRank(min: Rank, max: Rank, threat: number, rng: () => number): Rank {
  const i0 = rankIndex(min);
  const i1 = rankIndex(max);
  const shift = Math.min(3, Math.floor(threat / 6));
  const ceiling = Math.min(RANKS.length - 1, i1 + shift);
  const span = Math.max(1, ceiling - i0 + 1);
  const biased = Math.pow(rng(), 1.55);
  let idx = i0 + Math.min(span - 1, Math.floor(biased * span));
  if (threat >= 8 && rng() < Math.min(0.22, threat * 0.012)) idx += 1;
  idx = Math.max(i0, Math.min(ceiling, idx));
  return RANKS[idx];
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
};

export type HudTarget = {
  name: string;
  rank: Rank;
  hp: number;
  max: number;
  kind: MonsterKind;
};

export type HudSnap = {
  hp: number;
  maxHp: number;
  /** 0 a 1. */
  stamina: number;
  /** Câmera travada em `target`. */
  locked: boolean;
  level: number;
  xp: number;
  xpNeed: number;
  biome: string;
  biomeId: BiomeId;
  race: string;
  skills: HudSkill[];
  target: HudTarget | null;
  build: boolean;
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
  /** Bancada, forja ou bigorna ao alcance. */
  stations: StationKind[];
  /** Dono do chão onde o jogador está. */
  zone: string;
  hasPlot: boolean;
  /** Por que a mira de construção não vale aqui. */
  denied: string;
};
