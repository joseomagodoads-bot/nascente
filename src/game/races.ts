/** As vinte raças: atributos, um traço passivo que muda a luta e o corpo de cada uma. */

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
  | "espirito"
  | "licano"
  | "felinar"
  | "minotauro"
  | "infernal"
  | "renascido"
  | "forjado"
  | "tritao"
  | "aviano"
  | "silvano"
  | "goblin";

/** Desenho da pele no shader do herói. */
export const PAT = { none: 0, scales: 1, fur: 2, bark: 3, cloth: 4, leather: 5, metal: 6, stone: 7 } as const;

export type BodySpec = {
  /** Escala geral, largura, perna e cabeça em relação ao humano. */
  height: number;
  bulk: number;
  leg: number;
  head: number;
  skins: number[];
  eyes: number[];
  /** Olho que brilha no escuro, 0 a 1. */
  gaze: number;
  hairs: number[];
  /** Quem não tem cabelo usa crista, folha, pena ou nada. */
  mane: "hair" | "leaf" | "feather" | "fin" | "spikes" | "none";
  beard: boolean;
  ears: "round" | "elf" | "cat" | "wolf" | "goblin" | "bull" | "fin" | "none";
  horns: "none" | "curl" | "bull" | "drake" | "antler" | "ice";
  face: "human" | "wolf" | "cat" | "drake" | "bull" | "beak" | "skull" | "mask" | "goblin" | "tusk";
  tail: "none" | "wolf" | "cat" | "drake" | "imp" | "fin" | "bull" | "bird";
  wings: "none" | "bird" | "light";
  pat: number;
  /** Brasa ou luz que corre pela pele. */
  vein: number;
};

export type RaceDef = {
  id: RaceId;
  name: string;
  blurb: string;
  /** Vida, dano físico, dano mágico, passo, recarga (menor é melhor), recurso e fôlego. */
  hp: number;
  force: number;
  magic: number;
  spd: number;
  cdr: number;
  mana: number;
  stam: number;
  trait: { name: string; text: string };
  body: BodySpec;
};

const HAIR = [0x1c1613, 0x3a2618, 0x6a4326, 0x9a6a38, 0xcfa35a, 0xe8d6ae, 0x8a3a1e, 0xc4552a, 0x8f8a86, 0xe9e6e0];
const WILD = [...HAIR, 0x3f6f8c, 0x6b3f7f, 0x2f6b4f, 0xa83a52];
const BASE: BodySpec = {
  height: 1,
  bulk: 1,
  leg: 1,
  head: 1,
  skins: [0xf0cdb0, 0xdcaa84, 0xc4926e, 0xa06d48, 0x7a4e33, 0x553524],
  eyes: [0x4a3020, 0x5f7f4a, 0x4f7fa6, 0x7d8a94, 0x8a5a24],
  gaze: 0,
  hairs: WILD,
  mane: "hair",
  beard: true,
  ears: "round",
  horns: "none",
  face: "human",
  tail: "none",
  wings: "none",
  pat: PAT.none,
  vein: 0,
};
const body = (b: Partial<BodySpec>): BodySpec => ({ ...BASE, ...b });

export const RACES: RaceDef[] = [
  {
    id: "humano",
    name: "Humano Errante",
    blurb: "Nada de especial, e por isso segura qualquer dom.",
    hp: 1.03, force: 1.03, magic: 1.03, spd: 1.02, cdr: 0.98, mana: 1, stam: 1.05,
    trait: { name: "Aprendiz de tudo", text: "Ganha 20% mais experiência." },
    body: body({}),
  },
  {
    id: "elfo",
    name: "Elfo da Clareira",
    blurb: "Passo longo. Enxerga a presa antes dela.",
    hp: 0.9, force: 1.02, magic: 1.1, spd: 1.14, cdr: 0.92, mana: 1.1, stam: 1.05,
    trait: { name: "Olho de falcão", text: "Tiros e flechas causam 15% mais dano." },
    body: body({ height: 1.05, bulk: 0.88, leg: 1.06, ears: "elf", beard: false, skins: [0xf3dcc6, 0xe0c2a2, 0xc99f7a, 0x9a7256, 0xb9c4a0], eyes: [0x5fa05a, 0x4f9fb0, 0xc0a040, 0x8a6ab0] }),
  },
  {
    id: "anao",
    name: "Anão da Forja",
    blurb: "Baixo, largo, teimoso. A pedra obedece.",
    hp: 1.26, force: 1.1, magic: 0.92, spd: 0.9, cdr: 1, mana: 0.95, stam: 1.15,
    trait: { name: "Pé de pedra", text: "Recebe 12% menos dano e não é empurrado." },
    body: body({ height: 0.86, bulk: 1.34, leg: 0.8, head: 1.14, hairs: [0x3a2618, 0x8a3a1e, 0xc4552a, 0xcfa35a, 0x8f8a86, 0xe9e6e0] }),
  },
  {
    id: "orc",
    name: "Orc do Sangue",
    blurb: "O golpe chega antes do pensamento.",
    hp: 1.14, force: 1.22, magic: 0.84, spd: 1.01, cdr: 1.05, mana: 0.9, stam: 1.1,
    trait: { name: "Sangue quente", text: "Com menos de 40% da vida, causa 25% mais dano." },
    body: body({ height: 1.08, bulk: 1.26, ears: "elf", face: "tusk", skins: [0x6e8a48, 0x55753f, 0x82935a, 0x6a7a70, 0x8a5a42], eyes: [0xb0402a, 0xc08a2a, 0x5a4a20], hairs: [0x1c1613, 0x3a2618, 0x6a2a1e, 0x8f8a86] }),
  },
  {
    id: "draconato",
    name: "Draconato",
    blurb: "Escama quente. O fogo reconhece os seus.",
    hp: 1.14, force: 1.1, magic: 1.08, spd: 0.97, cdr: 0.98, mana: 1, stam: 0.95,
    trait: { name: "Sopro interior", text: "Os dons deixam o alvo queimando." },
    body: body({ height: 1.1, bulk: 1.16, mane: "spikes", beard: false, ears: "none", horns: "drake", face: "drake", tail: "drake", pat: PAT.scales, skins: [0xb84a2a, 0x3f6a8a, 0x4a7a4a, 0x8a7a3a, 0x4a4450, 0xc9c0b0], eyes: [0xf0b030, 0xf06a2a, 0x7ad0c0], gaze: 0.5, hairs: [0x2a1a16, 0xd0a040, 0x6a2a20] }),
  },
  {
    id: "sombrio",
    name: "Filho das Trevas",
    blurb: "Nasce onde a luz desiste. O corte é frio.",
    hp: 0.92, force: 1.12, magic: 1.12, spd: 1.07, cdr: 0.94, mana: 1.05, stam: 1,
    trait: { name: "Golpe no escuro", text: "15% de chance de acertar em dobro." },
    body: body({ height: 1.02, bulk: 0.94, ears: "elf", beard: true, skins: [0x6a5a7a, 0x4a4560, 0x8a7f9a, 0x38334a, 0x7a6f88], eyes: [0xd06af0, 0xf05a5a, 0x8af0e0], gaze: 0.9, hairs: [0xe9e6e0, 0xc8c0d8, 0x1c1613, 0x6b3f7f, 0x8a2f4a] }),
  },
  {
    id: "acolito",
    name: "Acólito Sagrado",
    blurb: "Uma ferida nele é um pedido, não uma sentença.",
    hp: 1.05, force: 0.94, magic: 1.12, spd: 1, cdr: 0.9, mana: 1.15, stam: 0.95,
    trait: { name: "Mão estendida", text: "Toda cura recebida vale 40% mais." },
    body: body({ height: 1.03, bulk: 0.96, wings: "light", skins: [0xf5e2cc, 0xe8c8a8, 0xc89a74, 0x8a5e42], eyes: [0xf0c850, 0xa0d8f0], gaze: 0.8, hairs: [0xe8d6ae, 0xe9e6e0, 0xcfa35a, 0x3a2618], vein: 0xffe08a }),
  },
  {
    id: "pantano",
    name: "Povo do Lodo",
    blurb: "Regenera no úmido. Cheira a musgo e ferro.",
    hp: 1.16, force: 1, magic: 1.02, spd: 0.96, cdr: 1, mana: 1.05, stam: 1,
    trait: { name: "Carne que fecha", text: "Regenera vida o tempo todo." },
    body: body({ height: 0.98, bulk: 1.1, mane: "fin", beard: false, ears: "fin", pat: PAT.scales, skins: [0x6f8a52, 0x5a7a62, 0x8a8a4a, 0x4a6a5a, 0x7a6a4a], eyes: [0xf0c030, 0xe07a30, 0xb0e050], gaze: 0.35, hairs: [0x2f5a3a, 0x8a5a2a, 0x3a6a6a] }),
  },
  {
    id: "gelo",
    name: "Gigante do Gelo",
    blurb: "Cada passo é um inverno curto.",
    hp: 1.3, force: 1.12, magic: 1, spd: 0.88, cdr: 1.06, mana: 0.95, stam: 0.95,
    trait: { name: "Pele de geada", text: "Quem bate em você de perto fica lento." },
    body: body({ height: 1.2, bulk: 1.2, head: 0.92, horns: "ice", skins: [0xbcd3e4, 0x9ab8d2, 0xd5e4ee, 0x7f9fc0], eyes: [0x8af0ff, 0xe0f8ff], gaze: 0.8, hairs: [0xe9f2f8, 0xb0c8dc, 0x5a7a98], vein: 0x9ae8ff }),
  },
  {
    id: "espirito",
    name: "Espírito Livre",
    blurb: "Quase não toca o chão. Os dons voltam cedo.",
    hp: 0.84, force: 0.95, magic: 1.12, spd: 1.16, cdr: 0.8, mana: 1.1, stam: 1.1,
    trait: { name: "Corpo de vento", text: "Rolar gasta metade do fôlego." },
    body: body({ height: 1, bulk: 0.86, leg: 1.04, ears: "elf", beard: false, skins: [0xcfe8ea, 0xe6dcf4, 0xf3ead7, 0xc4e6d0], eyes: [0x7af0e0, 0xc0a0ff, 0xffe0a0], gaze: 1, hairs: [0x9ae0e0, 0xd0b8f8, 0xfff0d0, 0xa0f0c0], vein: 0xaaf4ff }),
  },
  {
    id: "licano",
    name: "Licano",
    blurb: "Metade fome, metade lua.",
    hp: 1.06, force: 1.16, magic: 0.9, spd: 1.12, cdr: 1, mana: 0.95, stam: 1.15,
    trait: { name: "Faro de caça", text: "Cada abate dá 4 segundos de corrida." },
    body: body({ height: 1.08, bulk: 1.12, beard: false, ears: "wolf", face: "wolf", tail: "wolf", pat: PAT.fur, skins: [0x5a5048, 0x8a7458, 0x2e2a2c, 0xb8b0a4, 0x7a4a2e], eyes: [0xf0c040, 0x70c0f0, 0xe08030], gaze: 0.6, hairs: [0x2a2522, 0x6a5a48, 0xd8d0c4, 0x4a2e20] }),
  },
  {
    id: "felinar",
    name: "Felinar",
    blurb: "Cai sempre de pé, e às vezes em cima de você.",
    hp: 0.94, force: 1.08, magic: 1, spd: 1.18, cdr: 0.95, mana: 1, stam: 1.2,
    trait: { name: "Sete vidas de salto", text: "Pula bem mais alto e rola mais longe." },
    body: body({ height: 0.97, bulk: 0.92, leg: 1.04, beard: false, ears: "cat", face: "cat", tail: "cat", pat: PAT.fur, skins: [0xc98a4a, 0x8a8a90, 0x2a2628, 0xe8dcc8, 0xa86a3a], eyes: [0x7ae07a, 0xf0d040, 0x60c8f0], gaze: 0.5, hairs: [0x6a3a1a, 0x3a3a40, 0xf0e8dc, 0xd89a50] }),
  },
  {
    id: "minotauro",
    name: "Minotauro",
    blurb: "O labirinto era para proteger os outros.",
    hp: 1.28, force: 1.2, magic: 0.82, spd: 0.94, cdr: 1.08, mana: 0.9, stam: 1.1,
    trait: { name: "Trombada", text: "Rolar por cima de um monstro machuca e derruba." },
    body: body({ height: 1.16, bulk: 1.34, head: 1.05, ears: "bull", horns: "bull", face: "bull", tail: "bull", beard: false, pat: PAT.fur, skins: [0x6a4028, 0x3a2a24, 0x9a7a58, 0xc8b8a4], eyes: [0x3a2010, 0xc04a2a], hairs: [0x2a1a12, 0x5a3420, 0xd8c8b0] }),
  },
  {
    id: "infernal",
    name: "Infernal",
    blurb: "Alguém assinou um contrato. Não foi ele.",
    hp: 0.98, force: 1.02, magic: 1.18, spd: 1.03, cdr: 0.96, mana: 1.1, stam: 0.95,
    trait: { name: "Pele em brasa", text: "Devolve 25% do dano de quem bate de perto." },
    body: body({ height: 1.03, ears: "elf", horns: "curl", tail: "imp", skins: [0xa8383a, 0x7a2a4a, 0x5a3a6a, 0xc86a5a, 0x3a3038], eyes: [0xffc040, 0xff6a3a, 0xf0f0f0], gaze: 1, hairs: [0x1c1613, 0x5a1a2a, 0xe9e6e0, 0x3a2a5a] }),
  },
  {
    id: "renascido",
    name: "Renascido",
    blurb: "Já morreu uma vez. Não gostou.",
    hp: 1, force: 1.08, magic: 1.08, spd: 0.96, cdr: 0.98, mana: 1, stam: 1.25,
    trait: { name: "Ainda não", text: "Uma vez por minuto, sobrevive ao golpe fatal com 30% da vida." },
    body: body({ height: 1, bulk: 0.84, ears: "none", face: "skull", beard: false, skins: [0xd8ceb4, 0xb8b49a, 0x8f9a86, 0xc8c4c0], eyes: [0x6af0a0, 0x70c8ff, 0xf07040], gaze: 1, hairs: [0x2a2624, 0x8f8a86, 0xe0dccc, 0x4a3a30] }),
  },
  {
    id: "forjado",
    name: "Forjado",
    blurb: "Ferro que acordou com uma pergunta.",
    hp: 1.2, force: 1.1, magic: 0.96, spd: 0.92, cdr: 1, mana: 1, stam: 1.3,
    trait: { name: "Placa viva", text: "Fora de perigo, recompõe um escudo de 15% da vida." },
    body: body({ height: 1.07, bulk: 1.18, mane: "none", beard: false, ears: "none", face: "mask", pat: PAT.metal, skins: [0x8d9096, 0xa8804a, 0x5a5f6a, 0x6f8a80, 0x9a5a42], eyes: [0x70e0ff, 0xffb040, 0xff5a4a], gaze: 1, vein: 0x6adfff }),
  },
  {
    id: "tritao",
    name: "Tritão",
    blurb: "Trouxe a maré no pulmão.",
    hp: 1.04, force: 1, magic: 1.1, spd: 1, cdr: 0.96, mana: 1.2, stam: 1,
    trait: { name: "Maré cheia", text: "O recurso da classe volta 35% mais rápido." },
    body: body({ height: 1.02, bulk: 1.02, mane: "fin", beard: false, ears: "fin", tail: "fin", pat: PAT.scales, skins: [0x3f8a9a, 0x5aa88a, 0x4a6ab0, 0x9a7ac0, 0xc87a6a], eyes: [0xf0e070, 0xa0fff0, 0xffffff], gaze: 0.6, hairs: [0x2a5a7a, 0xe07a5a, 0x5ad0c0], vein: 0x70ffe8 }),
  },
  {
    id: "aviano",
    name: "Aviano",
    blurb: "O chão é só onde ele descansa.",
    hp: 0.88, force: 1.05, magic: 1.06, spd: 1.12, cdr: 0.93, mana: 1, stam: 1.1,
    trait: { name: "Asa aberta", text: "Pula duas vezes e cai planando." },
    body: body({ height: 1, bulk: 0.88, mane: "feather", beard: false, ears: "none", face: "beak", tail: "bird", wings: "bird", pat: PAT.fur, skins: [0x7a5a3a, 0xe8e0d0, 0x3a4a6a, 0xb04a2a, 0x2a2a30], eyes: [0xf0b020, 0xf05a30, 0x202020], gaze: 0.2, hairs: [0x4a3020, 0xf0ece0, 0xd09030, 0x2a5a9a] }),
  },
  {
    id: "silvano",
    name: "Silvano",
    blurb: "Raiz por dentro, paciência por fora.",
    hp: 1.15, force: 0.98, magic: 1.1, spd: 0.94, cdr: 0.96, mana: 1.1, stam: 1,
    trait: { name: "Criar raiz", text: "Parado, recupera vida e recurso bem mais rápido." },
    body: body({ height: 1.09, bulk: 1, mane: "leaf", beard: true, ears: "none", horns: "antler", pat: PAT.bark, skins: [0x7a5a3c, 0x5a4a34, 0x9a8a6a, 0x4a5a3a], eyes: [0xa0f060, 0xf0d060], gaze: 0.8, hairs: [0x4a8a3a, 0xc07a2a, 0xe0a0b8, 0x8ab04a], vein: 0x9af05a }),
  },
  {
    id: "goblin",
    name: "Goblin",
    blurb: "Pequeno o bastante para ninguém ver a faca.",
    hp: 0.86, force: 1.04, magic: 1.04, spd: 1.12, cdr: 0.88, mana: 1, stam: 1.1,
    trait: { name: "Mão leve", text: "Ataca 12% mais rápido e acha o dobro de material." },
    body: body({ height: 0.78, bulk: 0.98, leg: 0.86, head: 1.32, ears: "goblin", face: "goblin", beard: false, skins: [0x8aa04a, 0x6a8a4a, 0xa89a4a, 0x7a8a70], eyes: [0xf0d030, 0xf07030], gaze: 0.4, hairs: [0x1c1613, 0xa83a2a, 0x3f6f8c, 0x8f8a86] }),
  },
];

export function raceById(id: RaceId): RaceDef {
  return RACES.find((r) => r.id === id) ?? RACES[0];
}
