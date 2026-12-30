import type { OreId } from "@/game/ores";
import type { BiomeId, CoreBiomeId } from "@/game/content";
import type { Look } from "@/game/monster-kit";
import type { Anim } from "@/game/monster-pose";
import { hunts, regions, MONSTERS as HUNT_DEFS } from "@/game/hunts/rules";
import {
  beam, blink, breath, burrow, burst, charge, dive, erupt, flurry, gale, leap, mend, nova, pool, rage, rain, seek, slam, snare, spin, summon, sweep, volley, ward, wave,
  colossus, type Element, type Fx, type Move,
} from "@/game/moves";

/* =========================================================
 * Classes: F até SSS+
 * A classe diz o quanto a cria é ESPECIAL: quantas habilidades
 * tem, se tem aura, fúria, segunda vida. O nível (1 a 10, dentro
 * da classe) diz o quanto ela é FORTE e em que estágio de
 * evolução está. No nível 10 ela pode ascender à classe seguinte.
 * ========================================================= */

export const RANKS = ["F", "D", "C", "B", "A", "S", "SS", "SSS", "SSS+"] as const;
export type Rank = (typeof RANKS)[number];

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

export type ClassDef = {
  title: string;
  line: string;
  hp: number;
  dmg: number;
  /** Quantas das quatro habilidades da espécie estão abertas. */
  skills: number;
  /** Multiplica o tempo de armar e a recarga. Menor = mais agressivo. */
  haste: number;
  /** 0 a 1: resistência a atordoar e a ser empurrado. */
  poise: number;
  /** O golpe comum também carrega o elemento da espécie. */
  infused?: boolean;
  aura?: boolean;
  /** Abaixo de 40% de vida entra em fúria. */
  fury?: boolean;
  /** Levanta uma vez com parte da vida, maior e mais rápida. */
  second?: boolean;
};

export const CLASSES: Record<Rank, ClassDef> = {
  F: { title: "Cria", line: "Só o instinto. Nenhuma habilidade.", hp: 0.75, dmg: 0.8, skills: 0, haste: 1.15, poise: 0 },
  D: { title: "Caçador", line: "Aprendeu a primeira habilidade.", hp: 1, dmg: 0.92, skills: 1, haste: 1.05, poise: 0 },
  C: { title: "Feroz", line: "O golpe comum passa a queimar, gelar ou envenenar.", hp: 1.35, dmg: 1.06, skills: 1, haste: 1, poise: 0.1, infused: true },
  B: { title: "Perigoso", line: "Segunda habilidade.", hp: 1.8, dmg: 1.22, skills: 2, haste: 0.95, poise: 0.25, infused: true },
  A: { title: "Elite", line: "Ganha aura e quase não recua ao apanhar.", hp: 2.4, dmg: 1.4, skills: 2, haste: 0.9, poise: 0.45, infused: true, aura: true },
  S: { title: "Flagelo", line: "Terceira habilidade.", hp: 3.2, dmg: 1.62, skills: 3, haste: 0.85, poise: 0.55, infused: true, aura: true },
  SS: { title: "Calamidade", line: "Entra em fúria quando está perdendo.", hp: 4.3, dmg: 1.88, skills: 3, haste: 0.82, poise: 0.65, infused: true, aura: true, fury: true },
  SSS: { title: "Cataclismo", line: "Quarta habilidade, a suprema da espécie.", hp: 5.7, dmg: 2.2, skills: 4, haste: 0.78, poise: 0.75, infused: true, aura: true, fury: true },
  "SSS+": { title: "Primordial", line: "Cai, levanta de novo e volta pior.", hp: 7.5, dmg: 2.6, skills: 4, haste: 0.72, poise: 0.85, infused: true, aura: true, fury: true, second: true },
};

export const MAX_LEVEL = 10;

/** A evolução dentro da classe. Cada estágio cresce o corpo e ergue mais espinhos na crista. */
export const STAGES = [
  { name: "Jovem", from: 1, size: 0.92, crest: 0 },
  { name: "Veterano", from: 4, size: 1, crest: 1 },
  { name: "Alfa", from: 7, size: 1.09, crest: 2 },
  { name: "Ápice", from: 10, size: 1.18, crest: 3 },
] as const;

export function rankIndex(rank: Rank): number {
  return RANKS.indexOf(rank);
}

export function stageIndex(level: number): number {
  let s = 0;
  for (let i = 0; i < STAGES.length; i++) if (level >= STAGES[i].from) s = i;
  return s;
}

export function mobHp(def: MonsterDef, rank: Rank, level: number): number {
  return Math.round(def.hp * CLASSES[rank].hp * (1 + (level - 1) * 0.03));
}

export function mobDmg(def: MonsterDef, rank: Rank, level: number): number {
  return def.dmg * CLASSES[rank].dmg * (1 + (level - 1) * 0.015);
}

export function mobXp(def: MonsterDef, rank: Rank, level: number): number {
  return Math.round(def.xp * (0.65 + rankIndex(rank) * 0.35) * (1 + (level - 1) * 0.04));
}

/* =========================================================
 * Espécies
 * ========================================================= */

export type MonsterDef = {
  kind: string;
  name: string;
  line: string;
  biome: BiomeId;
  look: Look;
  hp: number;
  dmg: number;
  speed: number;
  /** Alcance do golpe comum. Quem atira usa `shoots`. */
  range: number;
  aggro: number;
  xp: number;
  scale: number;
  el: Element;
  /** Altura em que paira. */
  fly?: number;
  shoots?: boolean;
  /** Animações do golpe comum: alterna entre elas. */
  hits: Anim[];
  /** As quatro habilidades, na ordem em que a classe as abre. */
  skills: Move[];
  /** Não enxerga: caça só pelo barulho. */
  blind?: boolean;
  /** Material que uma cria selvagem pode deixar na superfície. */
  ore?: OreId;
};

type Stat = [hp: number, dmg: number, speed: number, range: number, aggro: number, xp: number, scale: number];

const list: MonsterDef[] = [];

function sp(biome: BiomeId, kind: string, name: string, line: string, el: Element, s: Stat, look: Look, hits: Anim[], skills: Move[], more?: Pick<MonsterDef, "fly" | "shoots" | "blind" | "ore">) {
  const [hp, dmg, speed, range, aggro, xp, scale] = s;
  list.push({ biome, kind, name, line, el, hp, dmg, speed, range, aggro, xp, scale, look, hits, skills, ...more });
}

/* ---------- Floresta ---------- */
sp("floresta", "lobo", "Lobo Cinzento", "Caça em roda. O primeiro que você vê nunca é o único.", "sangue", [34, 7, 4.6, 1.7, 12, 12, 1],
  { a: "fera", c: 0x74685a, b: 0x3a322a, g: 0xf0c85a, mane: 0.7, tail: 1 }, ["bote", "garra"],
  [leap("Bote na Garganta"), rage("Uivo da Matilha", { below: 1 }), charge("Corrida de Caça", 8), summon("Chamado da Matilha", "lobo", 2)]);
sp("floresta", "slime", "Slime da Mata", "Engole folha, sapo e botina.", "veneno", [28, 5, 2.4, 1.5, 9, 8, 0.95],
  { a: "gosma", c: 0x6fa04a, b: 0xd6e6a8, g: 0xf4ffd0 }, ["esmaga"],
  [leap("Pulo Viscoso", 1.7, 1.3), pool("Baba Ácida"), nova("Respingo", 8), summon("Divisão", "slime", 2, { below: 0.7 })]);
sp("floresta", "bandido", "Bandido da Estrada", "Já teve nome. Trocou por uma faca.", "corte", [48, 8, 3.7, 1.9, 13, 16, 1],
  { a: "gente", c: 0x6a4a34, b: 0x3a2a20, g: 0xe8d8b8, skin: 0xc09068, hood: true, arm: "espada" }, ["corteD", "corteE", "estocada"],
  [flurry("Corte Triplo"), volley("Leque de Facas", 3), charge("Investida Suja", 6), spin("Dança das Lâminas")]);
sp("floresta", "arvore", "Árvore Devoradora", "Fica parada até você encostar nela.", "terra", [130, 14, 1.7, 2.5, 8, 30, 1.3],
  { a: "arvore", c: 0x57452e, b: 0x5b8a3a, g: 0xffb03a }, ["corteD", "pancada"],
  [erupt("Raízes que Saltam"), snare("Abraço de Raiz"), mend("Seiva"), wave("Queda da Copa", 7, 1.6)]);
sp("floresta", "javali", "Javali de Casca", "Não sabe virar. Não precisa.", "terra", [64, 10, 4, 1.7, 9, 18, 1.02],
  { a: "fera", c: 0x5a4030, b: 0x7a6a48, g: 0xffa040, tusks: true, mane: 1, bulk: 1.35, snout: 0.95, tail: 0.3 }, ["chifrada", "bote"],
  [charge("Arrancada", 9, 1.7, { rest: 1.1 }), slam("Coice"), sweep("Varrida de Presa"), erupt("Fenda de Casco", 9)]);
sp("floresta", "aranha", "Aranha Tecelã", "O fio já estava ali antes de você.", "veneno", [42, 8, 4.1, 1.7, 11, 17, 0.95],
  { a: "aranha", c: 0x4a3a2a, b: 0xa8763a, g: 0xff5a3a }, ["bote", "garra"],
  [snare("Teia"), leap("Salto da Tecelã"), pool("Bolsa de Veneno"), rain("Chuva de Ferrões", 6, 1)]);
sp("floresta", "urso", "Urso Musgoso", "Tem uma árvore nascendo nas costas.", "terra", [150, 15, 3.1, 2.1, 9, 34, 1.3],
  { a: "fera", c: 0x4e3c2a, b: 0x5e8038, g: 0xffd070, bulk: 1.55, snout: 0.62, tail: 0.15, moss: true }, ["garra", "bote", "pancada"],
  [slam("Peso do Urso", 3), rage("Urro"), sweep("Patada Dupla"), wave("Tremor da Mata", 7)]);
sp("floresta", "duende", "Duende Arqueiro", "Ri antes de atirar. É assim que você sabe.", "veneno", [32, 7, 4, 9, 14, 15, 0.78],
  { a: "gente", c: 0x54622c, b: 0x6a4a28, g: 0xffe060, skin: 0x7ea048, ears: true, arm: "arco", big: 1.3 }, ["tiro"],
  [volley("Três de Uma Vez", 3, 0.75), blink("Cambalhota", 1.3), rain("Chuva de Flechas", 6, 1), pool("Frasco de Peste")], { shoots: true });

/* ---------- Pântano ---------- */
sp("pantano", "zumbi", "Afogado", "A água devolveu. A água não quis.", "veneno", [62, 9, 2.2, 1.7, 10, 14, 1],
  { a: "gente", c: 0x4a5040, b: 0x2e3428, g: 0xc8e070, skin: 0x7c8c60, limp: true, arm: "nada" }, ["corteD", "abraco"],
  [pool("Vômito do Brejo", 1.7), charge("Tropeço Faminto", 5, 1.3), mend("Carne que Fecha"), nova("Gás de Cova", 12)]);
sp("pantano", "slimeLodo", "Slime do Lodo", "Tem ossos boiando dentro.", "veneno", [44, 7, 2.2, 1.6, 9, 13, 1.15],
  { a: "gosma", c: 0x5a5a30, b: 0xe8dcc0, g: 0xd0e060, bones: true }, ["esmaga"],
  [pool("Lama Viva", 2.3), leap("Afundar", 2.2), snare("Lodo que Puxa"), wave("Maré Podre", 6)]);
sp("pantano", "sapo", "Sapo-Boi", "A língua chega antes do coaxar.", "veneno", [70, 10, 3.2, 1.8, 10, 19, 1.1],
  { a: "sapo", c: 0x5c6c34, b: 0xc8b878, g: 0xffc040 }, ["bote", "esmaga"],
  [leap("Salto Pesado", 2.4, 1.6), burst("Língua de Chicote", 2, 0.9), breath("Bafo de Brejo"), wave("Coaxar", 6)]);
sp("pantano", "serpente", "Víbora do Charco", "Você pisou nela faz três passos.", "veneno", [46, 10, 4.2, 2, 11, 20, 1],
  { a: "cobra", c: 0x4c6638, b: 0xc0b860, g: 0xff9030, hood: true }, ["bote", "estocada"],
  [charge("Bote Rasteiro", 6), pool("Cuspe de Peçonha"), sweep("Chicote de Cauda"), burst("Rajada de Peçonha", 5, 0.6)]);
sp("pantano", "bruxa", "Bruxa do Lodo", "O chapéu é de outra pessoa. O cabelo também.", "veneno", [54, 10, 3, 9, 13, 26, 1],
  { a: "gente", c: 0x3c3a34, b: 0x5c4a5c, g: 0xa0ff60, skin: 0x90a078, robe: true, hat: true, arm: "cajado" }, ["conjura", "tiro"],
  [seek("Fogo-Fátuo", 2), summon("Sapos, Venham", "sapo", 1), snare("Maldição do Pé"), rain("Caldeirão Virado", 7)], { shoots: true });
sp("pantano", "fantasma", "Alma do Brejo", "Procura o próprio corpo. Aceita o seu.", "sombra", [44, 9, 3.4, 7.5, 12, 18, 1.02],
  { a: "alma", c: 0x9fc0b4, b: 0x486860, g: 0xd8fff0 }, ["conjura", "abraco"],
  [blink("Atravessar"), seek("Lamento", 2), breath("Sopro de Cova"), nova("Coro dos Mortos", 14)], { fly: 0.35, shoots: true });
sp("pantano", "mosquito", "Sanguessuga Alada", "O zumbido é a parte boa.", "sangue", [30, 7, 5, 1.6, 13, 14, 0.8],
  { a: "inseto", c: 0x4a2c30, b: 0xb04a44, g: 0xff5050 }, ["estocada", "bote"],
  [dive("Picada de Cima", 1.4, 1.4), mend("Beber", 0.35), charge("Rasante", 8, 1.2), summon("Nuvem", "mosquito", 2)], { fly: 1.1 });
sp("pantano", "planta", "Bocarra", "Cheira a fruta madura.", "veneno", [96, 13, 0.9, 2.5, 9, 26, 1.15],
  { a: "planta", c: 0x4a7034, b: 0xb03a5a, g: 0xffe070 }, ["bote", "pancada"],
  [burst("Cuspe de Semente", 3), snare("Gavinha"), pool("Pólen Podre", 2.4), breath("Hálito Doce", 5.5)]);

/* ---------- Deserto ---------- */
sp("deserto", "esqueleto", "Esqueleto da Duna", "O vento montou. O vento manda.", "terra", [42, 8, 3.2, 8.5, 13, 16, 1],
  { a: "gente", c: 0xe0d6bc, b: 0x8a6a40, g: 0xffb050, bones: true, arm: "arco" }, ["tiro"],
  [volley("Flechas de Osso", 3), burst("Tiro Rápido", 4, 0.55), mend("Remontar", 0.3), rain("Céu de Flechas", 8, 1)], { shoots: true });
sp("deserto", "escorpiao", "Escorpião de Vidro", "A areia derreteu e aprendeu a picar.", "veneno", [74, 11, 3.6, 2.1, 10, 22, 1.05],
  { a: "aranha", c: 0xb07a3c, b: 0x5c3018, g: 0xffd060, sting: true, claws: true }, ["ferrao", "garra"],
  [erupt("Ferrão no Chão", 6), burrow("Sumir na Areia"), sweep("Tesoura"), rain("Peçonha de Vidro", 6)]);
sp("deserto", "mumia", "Múmia Desatada", "As faixas seguram o que sobrou da raiva.", "sombra", [88, 11, 2.3, 1.8, 10, 24, 1.05],
  { a: "gente", c: 0xc8b488, b: 0x8a7448, g: 0x70e0c0, skin: 0xc8b488, wraps: true, limp: true, arm: "nada" }, ["corteD", "abraco"],
  [snare("Faixas"), breath("Pó de Tumba"), summon("Escaravelhos", "escaravelho", 2), beam("Olhar do Faraó")]);
sp("deserto", "verme", "Verme da Areia", "O chão tremeu? Então já é tarde.", "terra", [120, 14, 3, 2.3, 12, 32, 1.35],
  { a: "cobra", c: 0xb88a58, b: 0x7a4a34, g: 0xff7040, worm: true }, ["bote", "esmaga"],
  [burrow("Emergir", 2.4, 1.8), breath("Jato de Areia"), wave("Tremor", 6), burrow("Fome da Duna", 3.2, 2.2, { cd: 13 })]);
sp("deserto", "abutre", "Abutre Carniceiro", "Já escolheu o pedaço dele.", "vento", [38, 8, 4.8, 1.7, 15, 16, 0.95],
  { a: "ave", c: 0x5a4636, b: 0xd8c8a8, g: 0xff8040, bald: true }, ["garra", "bote"],
  [dive("Mergulho"), gale("Rajada de Asa"), volley("Penas Secas", 5, 0.6), summon("O Bando", "abutre", 2)], { fly: 1.3 });
sp("deserto", "saqueador", "Saqueador do Sol", "Duas lâminas, nenhuma dúvida.", "corte", [60, 10, 4.2, 1.9, 13, 24, 1.03],
  { a: "gente", c: 0xb8894a, b: 0x7a2c20, g: 0xfff0c0, skin: 0x9a6a44, hood: true, arm: "duas" }, ["corteD", "corteE", "cutelo"],
  [flurry("Três Sóis"), blink("Miragem"), spin("Vendaval de Aço"), erupt("Corte da Duna", 9)]);
sp("deserto", "escaravelho", "Escaravelho Dourado", "A casca vale mais que você.", "terra", [82, 9, 3, 1.7, 9, 20, 0.95],
  { a: "aranha", c: 0x9a7420, b: 0x3a2c18, g: 0x60e0ff, shell: true, legs: 6, horn: true }, ["chifrada", "bote"],
  [ward("Casca Fechada"), charge("Rolar", 9, 1.4), slam("Baque"), nova("Estilhaço Dourado", 14)]);
sp("deserto", "djinn", "Djinn da Tormenta", "Concede três desejos. Todos dele.", "vento", [90, 12, 3.6, 8, 13, 36, 1.12],
  { a: "genio", c: 0xc89a58, b: 0x5a8a9a, g: 0xa0f0ff }, ["conjura", "tiro"],
  [gale("Sopro da Tormenta"), seek("Redemoinhos", 3), blink("Virar Areia"), rain("Raios Secos", 8, 1.3)], { fly: 0.5, shoots: true });

/* ---------- Gelo ---------- */
sp("gelo", "loboGelo", "Lobo do Gelo", "Você vê o hálito antes dos olhos.", "gelo", [58, 10, 4.8, 1.7, 13, 22, 1.08],
  { a: "fera", c: 0xd8e2ea, b: 0x8aa8bc, g: 0x70d8ff, mane: 1.1, tail: 1.1 }, ["bote", "garra"],
  [breath("Hálito Branco", 4), leap("Bote Gelado"), summon("Matilha Branca", "loboGelo", 2), erupt("Trilha de Gelo", 10)]);
sp("gelo", "yeti", "Yeti", "Tem saudade de alguém. Você serve.", "gelo", [170, 16, 3, 2.3, 10, 42, 1.35],
  { a: "bruto", c: 0xe4eaee, b: 0x6a8494, g: 0x80e0ff, fur: true }, ["corteD", "pancada", "corteE"],
  [slam("Punho Duplo", 3), volley("Bola de Neve", 1, 1.5, { cd: 5 }), rage("Bater no Peito"), wave("Avalanche", 8, 1.6)]);
sp("gelo", "armadura", "Cavaleiro Gélido", "O dono congelou. A armadura não reparou.", "gelo", [150, 13, 2.6, 2.1, 11, 34, 1.12],
  { a: "gente", c: 0x8c9cac, b: 0x3c4c5c, g: 0x80e0ff, plate: true, arm: "espada", shield: true, cape: 0x34506a }, ["corteD", "cutelo", "estocada"],
  [ward("Escudo de Gelo"), charge("Carga de Escudo", 6), erupt("Fio de Gelo", 9), flurry("Três Invernos", 1)]);
sp("gelo", "viuva", "Viúva da Neve", "Pede para você ficar. Só isso.", "gelo", [64, 12, 3.4, 8, 12, 32, 1.05],
  { a: "alma", c: 0xd4e6f2, b: 0x6890b0, g: 0xffffff, veil: true }, ["conjura"],
  [snare("Fique", 1.8), blink("Lufada"), seek("Lágrimas", 3), nova("Pranto Branco", 16)], { fly: 0.3, shoots: true });
sp("gelo", "golemGelo", "Golem de Geleira", "Anda um passo por inverno.", "gelo", [220, 18, 1.8, 2.5, 9, 46, 1.35],
  { a: "bruto", c: 0x8fc0dc, b: 0xd8f0ff, g: 0x50c8ff, rock: true }, ["pancada", "corteD"],
  [slam("Queda da Geleira", 3.2), erupt("Espinhaço", 10), ward("Crosta"), rain("Estalactites", 8, 1.4)]);
sp("gelo", "draugr", "Draugr", "Guarda um túmulo vazio. Está escolhendo.", "gelo", [96, 13, 3, 2.1, 12, 30, 1.1],
  { a: "gente", c: 0x54606a, b: 0x8a6a40, g: 0x60d0ff, skin: 0x7a94a0, horns: 1, arm: "machado", beard: true }, ["cutelo", "corteD", "corteE"],
  [leap("Machado do Alto", 2.2, 1.7), wave("Grito do Túmulo", 6), spin("Roda de Machado"), summon("Levantem", "draugr", 1)]);
sp("gelo", "harpia", "Harpia Nevada", "Canta bonito. Come mal.", "vento", [54, 11, 4.9, 1.8, 14, 28, 1],
  { a: "ave", c: 0xc0d0e0, b: 0x4a6484, g: 0xa0f0ff, face: true }, ["garra", "bote"],
  [volley("Penas de Gelo", 5, 0.65), dive("Garra de Cima"), gale("Vento Cortante"), burst("Tempestade de Penas", 7, 0.5)], { fly: 1.3 });
sp("gelo", "geada", "Espírito da Geada", "Um pedaço do frio que aprendeu a olhar.", "gelo", [50, 11, 3.2, 8.5, 12, 26, 1],
  { a: "nucleo", c: 0xa8dcf4, b: 0xe8faff, g: 0xffffff }, ["tiro", "conjura"],
  [burst("Agulhas", 4), nova("Estouro de Gelo", 12), pool("Chão de Vidro", 2.4), beam("Raio Polar", 12)], { fly: 0.7, shoots: true });

/* ---------- Trevas ---------- */
sp("trevas", "loboDemon", "Lobo Demoníaco", "Três dentes a mais por alma.", "fogo", [82, 13, 5, 1.8, 14, 30, 1.15],
  { a: "fera", c: 0x33161c, b: 0x6a2020, g: 0xff5a2a, mane: 1.3, horns: 1, tail: 1, spikes: true }, ["bote", "garra", "chifrada"],
  [charge("Rastro de Brasa", 9), leap("Queda do Predador", 2.3), breath("Boca do Forno"), summon("Matilha do Fim", "loboDemon", 2)]);
sp("trevas", "demonio", "Demônio", "Faz acordos. Nunca com você.", "fogo", [120, 15, 3.8, 2.2, 14, 40, 1.2],
  { a: "gente", c: 0x5a1c28, b: 0x26101a, g: 0xffa030, skin: 0x7c2430, horns: 2, wings: 1, arm: "garras", tailH: true, bare: true }, ["corteD", "corteE", "cutelo"],
  [erupt("Fenda Infernal", 9), dive("Queda Alada", 2.3), volley("Brasas", 5, 0.75), rain("Praga de Fogo", 9, 1.3)]);
sp("trevas", "ceifador", "Ceifador", "Anota o seu nome com calma.", "sombra", [92, 17, 3.3, 2.7, 13, 42, 1.2],
  { a: "alma", c: 0x1c1826, b: 0x3a3050, g: 0xb070ff, scythe: true, robe: true }, ["corteD", "varrida"],
  [blink("Atrás de Você", 1.7), sweep("Colheita", 3.6, 1.7), seek("Almas Presas", 3), spin("Dança da Foice", 3, 0.95)], { fly: 0.35 });
sp("trevas", "morcego", "Morcego Vampiro", "Só morde quem tem sangue sobrando.", "sangue", [40, 9, 5.4, 1.6, 14, 20, 0.85],
  { a: "ave", c: 0x2c2230, b: 0x6a2a3a, g: 0xff4060, bat: true }, ["bote", "garra"],
  [dive("Mordida do Teto", 1.5), mend("Sorver", 0.3), wave("Guincho", 6, 0.9), summon("Revoada", "morcego", 2)], { fly: 1.4 });
sp("trevas", "aranhaSombra", "Viúva do Abismo", "A teia dela é a sua sombra.", "sombra", [90, 13, 4.2, 1.9, 12, 34, 1.2],
  { a: "aranha", c: 0x1c1620, b: 0x5a2a7a, g: 0xc060ff }, ["bote", "garra"],
  [snare("Teia Escura", 2), blink("Pela Sombra"), burst("Seda Negra", 4), nova("Ninhada", 16)]);
sp("trevas", "cavaleiro", "Cavaleiro Negro", "Jurou a alguém que já morreu.", "sombra", [170, 17, 3, 2.3, 12, 46, 1.2],
  { a: "gente", c: 0x26242c, b: 0x52222c, g: 0xff4030, plate: true, arm: "montante", cape: 0x3a1420, horns: 1 }, ["corteD", "corteE", "cutelo"],
  [flurry("Juramento", 1.05), wave("Lâmina no Chão", 7), charge("Avanço Negro", 8, 1.7), erupt("Onda de Trevas", 11, 1.6)]);
sp("trevas", "olho", "Olho do Vazio", "Pisca quando você não está olhando.", "sombra", [74, 13, 2.8, 10, 15, 36, 1.1],
  { a: "olho", c: 0x3a2440, b: 0x8a4a6a, g: 0xe080ff }, ["tiro"],
  [beam("Raio do Vazio", 12), seek("Pupilas", 3), snare("Encarar"), beam("Varredura Total", 13, 0.9, { act: 2, wind: 1.2, cd: 16, fx: [[0, { k: "beam", len: 13, w: 1, dur: 2, m: 0.9, sweep: 2 }]] })], { fly: 1.1, shoots: true });
sp("trevas", "cultista", "Cultista Sem Rosto", "Reza para o que está atrás de você.", "sombra", [58, 11, 3.1, 9, 13, 26, 1],
  { a: "gente", c: 0x2c2234, b: 0x5a2440, g: 0xd070ff, skin: 0x1a1420, robe: true, hood: true, arm: "cajado" }, ["conjura", "tiro"],
  [volley("Trindade Negra", 3), summon("Chamar o Morto", "zumbi", 2), mend("Sangue Alheio"), rain("Fim da Prece", 9, 1.2)], { shoots: true });

/* ---------- Sagrado ---------- */
sp("sagrado", "celestial", "Celestial", "Voa porque o chão não merece.", "luz", [120, 13, 3.6, 8.5, 14, 42, 1.12],
  { a: "gente", c: 0xece4cc, b: 0xd8a83a, g: 0xfff0b0, skin: 0xf0dcc0, halo: true, wings: 2, robe: true, arm: "lanca" }, ["tiro", "estocada"],
  [volley("Lanças de Luz", 3, 0.95), dive("Descida", 2.3), rain("Coluna do Céu", 7, 1.3), beam("Sentença", 13, 1)], { fly: 0.9, shoots: true });
sp("sagrado", "armaduraSacra", "Armadura Sacra", "Vazia por dentro. Cheia de razão.", "luz", [180, 15, 2.6, 2.2, 11, 42, 1.18],
  { a: "gente", c: 0xe6dcc0, b: 0xb8862c, g: 0xffe890, plate: true, arm: "malho", shield: true, cape: 0xf4ead0 }, ["cutelo", "corteD", "pancada"],
  [ward("Fé"), slam("Martelo da Fé", 3), wave("Sino", 7), erupt("Caminho Reto", 11, 1.5)]);
sp("sagrado", "querubim", "Querubim", "Pequeno. Não confunda com inofensivo.", "luz", [46, 9, 4.4, 8, 14, 24, 0.75],
  { a: "gente", c: 0xf6ecd4, b: 0xe0b850, g: 0xfff4c0, skin: 0xf4d4b8, wings: 1, halo: true, arm: "arco", big: 1.35, bare: true }, ["tiro"],
  [seek("Flecha que Procura", 1, 1.1), burst("Rajada de Ouro", 4, 0.55), mend("Cantiga", 0.3), nova("Riso", 14)], { fly: 1.4, shoots: true });
sp("sagrado", "leao", "Leão Solar", "A juba é a última coisa que se vê do meio-dia.", "luz", [130, 15, 4.4, 2, 13, 40, 1.22],
  { a: "fera", c: 0xd8b070, b: 0xf0c040, g: 0xffffff, mane: 2, tail: 1, bulk: 1.2, sun: true }, ["garra", "bote"],
  [leap("Bote do Meio-Dia", 2.3), wave("Rugido Solar", 7), charge("Carga Dourada", 9), breath("Clarão", 5.5, 0.6)]);
sp("sagrado", "grifo", "Grifo", "Aceita montaria. Uma por século.", "vento", [140, 15, 4.3, 2.1, 14, 44, 1.25],
  { a: "fera", c: 0xc8a878, b: 0xf0e8d8, g: 0xffc040, beak: true, wings: 1, tail: 0.9, mane: 0.9, bulk: 1.1 }, ["garra", "bote", "chifrada"],
  [gale("Bater de Asas"), dive("Garras do Céu", 2.4, 1.8), sweep("Rasgar"), rain("Penas em Queda", 9)]);
sp("sagrado", "guardiao", "Guardião de Mármore", "Foi estátua mil anos. Gostava mais.", "terra", [240, 19, 1.9, 2.5, 9, 50, 1.4],
  { a: "bruto", c: 0xe8e2d4, b: 0xc8a040, g: 0xffe080, rock: true, crown: true }, ["pancada", "corteD", "corteE"],
  [slam("Peso do Templo", 3.2), beam("Olhos Acesos", 11), erupt("Colunata", 11), wave("Mil Anos", 9, 1.7)]);
sp("sagrado", "luzErrante", "Luz Errante", "Vai na frente. Você não devia seguir.", "luz", [48, 11, 3.8, 9, 13, 28, 0.9],
  { a: "nucleo", c: 0xf0d880, b: 0xffffff, g: 0xfffbe0 }, ["tiro", "conjura"],
  [nova("Fulgor", 12), blink("Reflexo", 1.2), beam("Raio de Alba", 12), seek("Constelação", 5, 0.7)], { fly: 0.9, shoots: true });
sp("sagrado", "inquisidor", "Inquisidor", "Já decidiu. Agora só falta perguntar.", "luz", [110, 15, 3.3, 2.1, 13, 38, 1.1],
  { a: "gente", c: 0xd8ccb0, b: 0x8a2a24, g: 0xffe070, skin: 0xd8b090, robe: true, hood: true, arm: "malho" }, ["cutelo", "corteD", "corteE"],
  [snare("Correntes de Luz"), slam("Veredito", 3), flurry("Confissão", 0.95), rain("Fogueira Santa", 8, 1.3)]);

/* ---------- Vulcão ---------- */
sp("vulcao", "dragao", "Dragão Jovem", "Ainda está aprendendo a ser lenda.", "fogo", [260, 19, 3.4, 2.7, 16, 70, 1.45],
  { a: "dragao", c: 0x8a2c1c, b: 0xd8a060, g: 0xffb030 }, ["bote", "garra", "cauda"],
  [breath("Sopro de Fogo", 6, 0.6), sweep("Cauda", 3.8, 1.5, { anim: "cauda" }), dive("Voo Rasante", 2.8, 1.8), rain("Chuva de Brasa", 10, 1.4)]);
sp("vulcao", "slimeMagma", "Slime de Magma", "Não pise. Não toque. Não olhe muito.", "fogo", [78, 11, 2.5, 1.7, 9, 24, 1.2],
  { a: "gosma", c: 0x5a2014, b: 0xffa030, g: 0xffd060, magma: true }, ["esmaga"],
  [pool("Poça de Lava", 2.1, 0.45), leap("Salto Ardente", 2.3), nova("Erupção", 14), summon("Dividir", "slimeMagma", 2, { below: 0.6 })]);
sp("vulcao", "salamandra", "Salamandra", "Nada no fogo como peixe.", "fogo", [96, 13, 3.9, 1.9, 11, 30, 1.1],
  { a: "fera", c: 0xc84a1c, b: 0x2a1812, g: 0xffd040, low: true, snout: 1.2, tail: 1.8, spikes: true, bulk: 1.05 }, ["bote", "cauda"],
  [breath("Cuspe de Fogo", 4.6), sweep("Cauda em Brasa", 3, 1.4, { anim: "cauda" }), burrow("Pela Lava"), erupt("Rastro Vivo", 11)]);
sp("vulcao", "golemMagma", "Golem de Magma", "A montanha mandou alguém ver o barulho.", "fogo", [250, 19, 1.9, 2.5, 9, 52, 1.4],
  { a: "bruto", c: 0x33241f, b: 0x5a4038, g: 0xff7a20, rock: true, magma: true }, ["pancada", "corteD"],
  [slam("Soco no Chão", 3.2), pool("Sangrar Lava", 2.6, 0.45, { fx: [[0.1, { k: "pool", r: 2.6, dur: 5, m: 0.45, at: "corpo" }]] }), volley("Rocha Viva", 1, 1.7), rain("Bombas do Vulcão", 10, 1.5)]);
sp("vulcao", "diabrete", "Diabrete", "Pequeno, rápido, orgulhoso das duas coisas.", "fogo", [44, 9, 4.8, 8, 14, 22, 0.75],
  { a: "gente", c: 0xa83420, b: 0x3a1410, g: 0xffe050, skin: 0xc0402a, horns: 1, wings: 1, tailH: true, arm: "tridente", big: 1.25, bare: true }, ["tiro", "estocada"],
  [volley("Faíscas", 3, 0.7), blink("Puf", 1.2), burst("Metralha", 5, 0.5), summon("Primos", "diabrete", 2)], { fly: 1, shoots: true });
sp("vulcao", "caoBrasa", "Cão de Brasa", "Late fumaça.", "fogo", [86, 14, 5, 1.8, 14, 32, 1.12],
  { a: "fera", c: 0x2a1c18, b: 0xff6a20, g: 0xffc040, mane: 1.5, tail: 0.8, magma: true, bulk: 1.05 }, ["bote", "garra"],
  [charge("Corrida em Chamas", 9), breath("Latido de Fogo", 4.2), leap("Salto de Cinza", 2.3), rain("Uivo de Brasa", 8)]);
sp("vulcao", "fenix", "Fênix Menor", "Morre bem. Volta melhor.", "fogo", [80, 13, 5, 7.5, 15, 40, 1.12],
  { a: "ave", c: 0xe0621c, b: 0xffc040, g: 0xfff0a0, fire: true }, ["tiro", "garra"],
  [volley("Penas Acesas", 5, 0.7), dive("Cometa", 2.4, 1.7), mend("Cinza e Ovo", 0.45, { below: 0.35 }), nova("Renascer", 18)], { fly: 1.4, shoots: true });
sp("vulcao", "forjado", "Forjado", "Saiu da bigorna de pé.", "fogo", [190, 17, 2.8, 2.2, 12, 46, 1.2],
  { a: "gente", c: 0x4a3c38, b: 0x8a3a20, g: 0xff8a30, plate: true, arm: "malho", magma: true, horns: 1 }, ["cutelo", "corteD", "pancada"],
  [slam("Bigorna", 3), erupt("Fio em Brasa", 10), spin("Malho Solto", 2.8, 0.9), wave("Fornalha", 8, 1.6)]);

/* ---------- Cavernas ----------
 * Sempre no fim da lista: a ameaça salva segue a ordem dela.
 * O bioma aqui só diz de onde o bicho veio; quem manda é CAVE_SPAWNS. */
sp("floresta", "morcegoGruta", "Morcego de Gruta", "Nunca viu nada. Já ouviu você.", "vento", [26, 6, 5.4, 1.5, 13, 12, 0.72],
  { a: "ave", c: 0x5a4a44, b: 0x8a5a4a, g: 0xffc080, bat: true }, ["bote", "garra"],
  [dive("Queda do Teto", 1.4, 1.4), wave("Guincho", 5, 0.8), summon("Acordar o Teto", "morcegoGruta", 2), mend("Lamber Ferida", 0.3)], { fly: 1.3, blind: true });
sp("floresta", "kobold", "Kobold Mineiro", "Diz que o veio é dele. Tem picareta para provar.", "terra", [44, 9, 4, 1.8, 13, 18, 0.8],
  { a: "gente", c: 0x7a4a28, b: 0x4a3828, g: 0xffe070, skin: 0xa86a44, ears: true, horns: 1, tailH: true, arm: "machado", big: 1.25 }, ["cutelo", "corteD"],
  [volley("Pedrada", 3, 0.7), flurry("Picaretada"), erupt("Bater o Veio", 7), summon("Turno da Noite", "kobold", 2)]);
sp("floresta", "toupeira", "Toupeira de Pá", "O túnel é novo. Ela acabou de abrir.", "terra", [70, 11, 3.6, 1.8, 11, 22, 1],
  { a: "fera", c: 0x3e3230, b: 0xd8a088, g: 0xffb0a0, low: true, bulk: 1.5, snout: 1.15, tail: 0.3 }, ["garra", "bote"],
  [burrow("Por Baixo", 2, 1.5), sweep("Pá Dupla"), erupt("Túnel Novo", 9), rain("Desabar", 6, 1.2)], { blind: true });
sp("floresta", "slimeCristal", "Slime de Cristal", "Engoliu um geodo. O geodo gostou.", "raio", [56, 8, 2.3, 1.6, 9, 20, 1],
  { a: "gosma", c: 0x5a88b8, b: 0xd0f0ff, g: 0xe0ffff, spikes: true }, ["esmaga"],
  [nova("Lascas", 10), ward("Facetar"), leap("Salto Quebrado", 2), summon("Lapidar", "slimeCristal", 2, { below: 0.6 })]);
sp("pantano", "fungo", "Cogumelo Andarilho", "Bom de sopa. Ele pensa o mesmo de você.", "veneno", [84, 10, 2.4, 1.8, 10, 24, 1],
  { a: "fungo", c: 0xd8ccb0, b: 0xa84a5a, g: 0x90ffd0 }, ["esmaga", "bote"],
  [pool("Nuvem de Esporo", 2.4), leap("Pulo de Chapéu", 2.2), mend("Micélio"), rain("Chuva de Esporo", 8, 1)]);
sp("deserto", "veio", "Veio Faminto", "Brilha como ouro. Mastiga como outra coisa.", "terra", [130, 15, 3.4, 2, 9, 36, 1.1],
  { a: "veio", c: 0x6a6660, b: 0x8a2a34, g: 0xffc83a }, ["bote", "esmaga"],
  [snare("Língua de Ouro", 1.6), leap("Bocada", 2.2, 1.8), nova("Cuspir Pepitas", 12), ward("Virar Pedra")]);
sp("deserto", "lacraia", "Lacraia de Ferro", "Conte as pernas. Dá tempo de duas.", "veneno", [96, 13, 4.6, 1.9, 12, 32, 1],
  { a: "lacraia", c: 0x5a3c34, b: 0xc06a30, g: 0xffd060 }, ["bote", "ferrao"],
  [charge("Correria", 9), pool("Peçonha Ferrugenta"), burrow("Sumir na Fresta"), sweep("Rabo de Pinça", 3, 1.4)]);
sp("gelo", "golemMinerio", "Golem de Minério", "Alguém cavou o coração dele. Ele foi atrás.", "terra", [230, 18, 1.9, 2.4, 9, 48, 1.2],
  { a: "bruto", c: 0x55504c, b: 0xc89a3a, g: 0x70e0ff, rock: true }, ["pancada", "corteD"],
  [slam("Marreta", 3.1), volley("Bloco Inteiro", 1, 1.7), ward("Casca de Minério"), wave("Desmoronar", 8, 1.6)]);
sp("trevas", "mineiro", "Alma do Mineiro", "O lampião ainda acende. Ele não.", "fogo", [80, 13, 3.2, 8, 12, 34, 1],
  { a: "alma", c: 0x8a8478, b: 0x4a4038, g: 0xffb040, fire: true }, ["conjura"],
  [seek("Brasa do Lampião", 3), blink("Apagar a Luz"), snare("Mão na Parede"), rain("Última Dinamite", 7, 1.5)], { fly: 0.35, shoots: true });
sp("trevas", "rastejante", "Rastejante do Fundo", "Foi gente há muitos andares.", "sangue", [150, 18, 5, 1.9, 14, 50, 1.08],
  { a: "gente", c: 0xb8a8a0, b: 0x6a2c30, g: 0xff5a5a, skin: 0xc8b8b0, bare: true, limp: true, arm: "garras" }, ["corteD", "corteE", "abraco"],
  [leap("Do Escuro", 2.2, 1.7), flurry("Unhas", 0.95), rage("Grito Oco"), mend("Roer", 0.3)], { blind: true });
sp("vulcao", "geodo", "Coração de Geodo", "A caverna cresceu em volta dele.", "raio", [120, 16, 2.9, 9, 14, 52, 1.1],
  { a: "nucleo", c: 0x8a4ad0, b: 0xe0b0ff, g: 0xffffff }, ["tiro", "conjura"],
  [beam("Prisma", 12), nova("Estilhaçar", 18), seek("Facetas", 4, 0.8), ward("Casca de Pedra")], { fly: 0.8, shoots: true });
sp("vulcao", "vermeMitril", "Verme de Mitril", "Come metal. Você está usando metal.", "raio", [260, 20, 3.4, 2.4, 14, 66, 1.2],
  { a: "cobra", c: 0x8ab0c0, b: 0x3a5a70, g: 0xb0ffff, worm: true }, ["bote", "esmaga"],
  [burrow("Engolir o Piso", 3, 2), breath("Pó de Metal", 5.5), wave("Rosca", 7, 1.5), burst("Cuspir Aço", 6, 0.6)], { blind: true });
sp("vulcao", "dracoCego", "Dragonete Cego", "Os olhos foram embora. O fogo ficou.", "fogo", [280, 21, 3.7, 2.4, 15, 78, 1.1],
  { a: "dragao", c: 0x9a8a80, b: 0xd8c0b0, g: 0xff7a40 }, ["bote", "garra", "cauda"],
  [breath("Fogo às Cegas", 6, 0.6), sweep("Cauda na Parede", 3.6, 1.5, { anim: "cauda" }), charge("Disparada", 9, 1.7), rain("Teto Abaixo", 10, 1.4)], { blind: true });

// Append only: older Valdória saves address the original species by position.
for (const biome of regions) {
  const h = hunts[biome];
  for (const id of [h.lesson, h.kind]) {
    const d = HUNT_DEFS[id];
    sp(biome, id, d.name, h.effect, "corte", [d.hp, d.dmg, d.speed, d.range, d.aggro, d.xp, d.scale],
      {a:"gente", c:d.color, b:d.accent, g:d.accent}, ["corteD"], []);
  }
}
// As seis espécies entram depois das caçadas para preservar os índices de ameaça.
sp("mata", "oncaLiquen", "Onça de Líquen", "O dorso manchado se confunde com o musgo. Desvie para o lado quando ela saltar.", "sangue", [66, 10, 4.9, 1.8, 12, 23, 1.06],
  { a: "fera", c: 0xb88a47, b: 0x342720, g: 0xeeff74, snout: 0.54, bulk: 1.18, tail: 1.45 }, ["garra", "bote"],
  [leap("Salto da Copa", 1.65, 1.35), flurry("Garras em Cruz"), charge("Rasga-Mato", 7), rage("Esturro da Mata")], { ore: "cobre" });
sp("mata", "bocaCipo", "Boca-de-Cipó", "A flor fica imóvel até a presa chegar perto. Saia do círculo antes que as raízes fechem.", "veneno", [83, 10, 1.8, 2.1, 12, 29, 1.05],
  { a: "planta", c: 0x34613b, b: 0x771841, g: 0xffbe4a }, ["bote", "abraco"],
  [snare("Nó de Raiz"), pool("Seiva Amarga"), breath("Nuvem de Pólen"), mend("Segunda Florada", 0.2)], { ore: "verdita" });

sp("pedral", "tatuLaje", "Tatu de Laje", "O casco some debaixo da pedra. Continue andando até ele voltar à superfície.", "terra", [89, 11, 3.5, 1.7, 12, 27, 1.1],
  { a: "fera", c: 0x84715c, b: 0x45424b, g: 0xffc472, low: true, bulk: 1.4, snout: 1.12, tail: 0.65 }, ["bote", "cauda"],
  [burrow("Túnel Raso", 1.85, 1.4), ward("Casco de Ardósia"), spin("Rolamento", 2), wave("Pedra Solta")], { ore: "ferro" });
sp("pedral", "quebraFalha", "Quebra-Falha", "Os punhos de basalto sentem os passos no chão. A fratura corre em linha reta.", "terra", [158, 15, 2.25, 2.4, 13, 44, 1.22],
  { a: "bruto", c: 0x585869, b: 0xa47955, g: 0xffb560, rock: true }, ["pancada", "esmaga"],
  [erupt("Racha-Laje", 9), slam("Punhos de Basalto", 3.1), wave("Abalo", 7), rain("Deslizamento", 6)], { blind: true, ore: "prata" });

sp("prisma", "vespaVidro", "Vespa de Vidro", "Dobra as quatro asas antes do rasante. Espere o mergulho para atacar.", "raio", [64, 12, 5.1, 1.7, 13, 32, 0.98],
  { a: "inseto", c: 0x344573, b: 0x84d8e0, g: 0xffdd87 }, ["ferrao", "bote"],
  [dive("Ferrão de Vidro", 1.6, 1.3), volley("Três Agulhas"), gale("Vibração"), nova("Asas Partidas", 12)], { fly: 0.7, ore: "prata" });
sp("prisma", "espelhoVivo", "Espelho Errante", "Dispara luz entre as facetas e recua quando você se aproxima. Use os cristais como abrigo.", "luz", [112, 14, 3, 9, 15, 46, 1.12],
  { a: "nucleo", c: 0x433174, b: 0xb480ff, g: 0x87fcff }, ["tiro", "feixe"],
  [beam("Refração", 11, 0.7), seek("Reflexos Gêmeos"), ward("Face Polida"), nova("Círculo de Cacos", 16)], { fly: 0.9, shoots: true, ore: "mitril" });
/* Só no Mundo Invertido. Não entra em SPAWNS: quem o traz é a cena do fantoche. */
sp("trevas", "titereiro", "Titereiro", "O corpo é emprestado. Os fios são dele.", "sombra", [210, 15, 4.3, 2.6, 60, 70, 1],
  { a: "titereiro", c: 0x2b2630, b: 0x4a1e2a, g: 0xe8dcff }, ["corteD", "corteE", "estocada"],
  [snare("Fio no Tornozelo"), leap("Queda do Teto", 2.3, 1.6), volley("Agulhas", 5, 0.6), flurry("Quatro Mãos")]);

/** Só o gerador de encontros nas ruínas usa esta lista. O Titereiro continua reservado à cena. */
export const RUIN_KINDS = ["caoOssario", "sineiroOco", "mariposaLuto"] as const;
sp("trevas", "caoOssario", "Cão do Ossário", "As costelas se abrem um instante antes do salto.", "sangue", [42, 7, 4.1, 1.85, 14, 15, 1],
  { a: "caoOssario", c: 0x452431, b: 0xe1cead, g: 0xff5438, fur: true }, ["bote", "garra"],
  [leap("Bote do Ossário", 1.75, 1.25, { wind: 0.85, rest: 0.95 }), charge("Disparada Cega", 6, 1.3),
   sweep("Presas Abertas", 2.3, 1.25, { anim: "garra" }), rage("Uivo de Dentro")]);
sp("trevas", "sineiroOco", "Sineiro Oco", "Ele escuta os passos pelo bronze. Salte quando o sino bater.", "sombra", [76, 9, 2.35, 2.15, 14, 23, 1],
  { a: "sineiroOco", c: 0x30363a, b: 0xa06c48, g: 0xffc866, plate: true }, ["pancada", "varrida"],
  [wave("Dobre Fúnebre", 5.5, 1.2, { wind: 1.15, rest: 1.15, anim: "urro" }), slam("Martelo do Sino", 2.6, 1.4),
   erupt("Fratura do Adro", 7, 1.2), sweep("Badalada Final", 3.2, 1.45)], { blind: true });
sp("trevas", "mariposaLuto", "Mariposa do Luto", "Os olhos nas asas se abrem antes do mergulho.", "sombra", [33, 6, 3.35, 9, 14, 18, 1],
  { a: "mariposaLuto", c: 0x30243e, b: 0xa47796, g: 0x8ef7ec, wings: 2 }, ["tiro", "garra"],
  [dive("Voo de Luto", 1.65, 1.3, { wind: 0.85, rest: 1.1 }), volley("Pó de Túmulo", 3, 0.7),
   rain("Escamas Frias", 5, 0.9), gale("Último Suspiro", 0.8)], { fly: 0.85, shoots: true });

export const MONSTERS: Record<string, MonsterDef> = Object.fromEntries(list.map((m) => [m.kind, m]));
export const MONSTER_KINDS: string[] = list.map((m) => m.kind);

/** Ordem em que a ameaça era salva antes de cada bioma ter os próprios monstros. */
export const OLD_KINDS = ["lobo", "loboDemon", "arvore", "bandido", "slime", "dragao", "demonio", "celestial", "armadura", "zumbi", "esqueleto", "fantasma"];

/* =========================================================
 * O que nasce em cada bioma
 * ========================================================= */

export type SpawnRow = { kind: string; weight: number; min: Rank; max: Rank };

const row = (kind: string, weight: number, min: Rank, max: Rank): SpawnRow => ({ kind, weight, min, max });

/** Camadas da caverna, da mais rasa à mais funda. */
export const CAVE_LAYERS = ["", "Grutas", "Galerias de Prata", "Coração da Terra"] as const;
export const CAVE_SPAWNS: Record<1 | 2 | 3, SpawnRow[]> = {
  1: [
    row("morcegoGruta", 26, "F", "B"), row("kobold", 24, "F", "A"), row("toupeira", 16, "D", "A"), row("slimeCristal", 16, "F", "A"),
    row("fungo", 12, "D", "A"), row("veio", 5, "C", "A"),
  ],
  2: [
    row("lacraia", 22, "C", "S"), row("fungo", 16, "C", "S"), row("veio", 14, "C", "SS"), row("kobold", 12, "C", "S"),
    row("mineiro", 14, "C", "S"), row("golemMinerio", 11, "B", "SS"), row("slimeCristal", 10, "C", "S"),
  ],
  3: [
    row("rastejante", 24, "B", "SS"), row("geodo", 16, "A", "SSS"), row("lacraia", 14, "B", "SS"), row("vermeMitril", 12, "A", "SSS"),
    row("golemMinerio", 12, "A", "SSS"), row("dracoCego", 9, "S", "SSS+"), row("veio", 8, "A", "SSS"),
  ],
};

export const SPAWNS: Record<BiomeId, SpawnRow[]> = {
  floresta: [
    row("lobo", 24, "F", "A"), row("slime", 20, "F", "B"), row("bandido", 15, "F", "A"), row("javali", 15, "F", "A"),
    row("duende", 14, "F", "A"), row("aranha", 11, "D", "S"), row("urso", 6, "C", "S"), row("arvore", 7, "C", "SS"),
  ],
  pantano: [
    row("zumbi", 22, "F", "A"), row("slimeLodo", 18, "F", "A"), row("sapo", 16, "D", "A"), row("mosquito", 16, "F", "A"),
    row("serpente", 14, "D", "S"), row("fantasma", 12, "C", "S"), row("planta", 9, "C", "S"), row("bruxa", 8, "B", "SS"),
  ],
  deserto: [
    row("esqueleto", 20, "D", "A"), row("escorpiao", 16, "D", "S"), row("abutre", 14, "D", "A"), row("saqueador", 14, "D", "S"),
    row("escaravelho", 14, "D", "A"), row("mumia", 12, "C", "S"), row("verme", 8, "B", "SS"), row("djinn", 6, "A", "SSS"),
  ],
  gelo: [
    row("loboGelo", 20, "C", "S"), row("draugr", 16, "C", "S"), row("harpia", 14, "C", "S"), row("geada", 14, "C", "S"),
    row("armadura", 12, "B", "SS"), row("viuva", 10, "B", "SS"), row("yeti", 9, "B", "SS"), row("golemGelo", 7, "A", "SSS"),
  ],
  trevas: [
    row("loboDemon", 18, "B", "SS"), row("morcego", 16, "C", "S"), row("cultista", 14, "C", "SS"), row("aranhaSombra", 13, "B", "SS"),
    row("demonio", 13, "A", "SSS"), row("olho", 10, "A", "SSS"), row("cavaleiro", 9, "A", "SSS"), row("ceifador", 8, "S", "SSS+"),
  ],
  sagrado: [
    row("querubim", 17, "C", "S"), row("luzErrante", 16, "C", "S"), row("inquisidor", 14, "B", "SS"), row("celestial", 14, "A", "SSS"),
    row("armaduraSacra", 12, "B", "SS"), row("leao", 11, "A", "SSS"), row("grifo", 10, "A", "SSS"), row("guardiao", 7, "S", "SSS+"),
  ],
  vulcao: [
    row("slimeMagma", 17, "B", "S"), row("diabrete", 16, "B", "S"), row("caoBrasa", 15, "B", "SS"), row("salamandra", 14, "B", "SS"),
    row("fenix", 11, "A", "SSS"), row("forjado", 11, "A", "SSS"), row("golemMagma", 8, "S", "SSS"), row("dragao", 8, "S", "SSS+"),
  ],
  mata: [
    row("oncaLiquen", 25, "D", "S"), row("bocaCipo", 13, "C", "SS"), row("javali", 18, "F", "A"),
    row("aranha", 18, "D", "S"), row("duende", 15, "F", "A"), row("urso", 11, "C", "S"),
  ],
  pedral: [
    row("tatuLaje", 27, "D", "S"), row("quebraFalha", 12, "B", "SS"), row("abutre", 21, "D", "A"),
    row("esqueleto", 16, "D", "A"), row("saqueador", 14, "D", "S"), row("harpia", 10, "C", "S"),
  ],
  prisma: [
    row("vespaVidro", 27, "C", "S"), row("espelhoVivo", 15, "B", "SS"), row("slimeCristal", 22, "F", "A"),
    row("luzErrante", 20, "C", "S"), row("armadura", 16, "B", "SS"),
  ],
  savana: [
    row("javali", 25, "F", "A"), row("lobo", 24, "F", "A"), row("bandido", 18, "F", "A"),
    row("abutre", 17, "D", "A"), row("leao", 10, "B", "SS"), row("escaravelho", 6, "D", "A"),
  ],
  brejoazul: [
    row("sapo", 24, "D", "A"), row("mosquito", 22, "F", "A"), row("serpente", 20, "D", "S"),
    row("slimeLodo", 14, "F", "A"), row("zumbi", 12, "F", "A"), row("bruxa", 8, "B", "SS"),
  ],
  salinas: [
    row("escaravelho", 26, "D", "A"), row("saqueador", 24, "D", "S"), row("abutre", 19, "D", "A"),
    row("escorpiao", 17, "D", "S"), row("esqueleto", 14, "D", "A"),
  ],
  outono: [
    row("duende", 26, "F", "A"), row("lobo", 22, "F", "A"), row("javali", 18, "F", "A"),
    row("urso", 15, "C", "S"), row("aranha", 11, "D", "S"), row("luzErrante", 8, "C", "S"),
  ],
};

/**
 * Sorteia a classe. Começo de jogo puxa para o piso do bioma; nível do herói e
 * sangue derramado para a espécie empurram para cima.
 */
export function rollRank(min: Rank, max: Rank, threat: number, heroLevel: number, rng: () => number = Math.random): Rank {
  const i0 = rankIndex(min);
  let ceiling = Math.min(RANKS.length - 1, rankIndex(max) + Math.min(3, Math.floor(threat / 6)));
  // Classe alta aparece conforme o herói cresce; uma em vinte e cinco foge à regra, e aí é correr.
  if (rng() > 0.04) ceiling = Math.max(i0, Math.min(ceiling, 2 + Math.floor(heroLevel * 0.6)));
  const span = ceiling - i0 + 1;
  const bias = Math.max(1.05, 2.6 - heroLevel * 0.08);
  let idx = i0 + Math.min(span - 1, Math.floor(Math.pow(rng(), bias) * span));
  if (threat >= 8 && rng() < Math.min(0.22, threat * 0.012)) idx += 1;
  return RANKS[Math.max(i0, Math.min(ceiling, idx))];
}

export function rollLevel(heroLevel: number, rng: () => number = Math.random): number {
  const bias = Math.max(0.9, 1.9 - heroLevel * 0.05);
  return 1 + Math.min(MAX_LEVEL - 1, Math.floor(Math.pow(rng(), bias) * MAX_LEVEL));
}

/* =========================================================
 * Bosses
 * ========================================================= */

export type BossDef = MonsterDef & {
  biome: CoreBiomeId;
  title: string;
  /** Frases: ao acordar, ao mudar de fase, ao cair. */
  says: [string, string, string];
  rank: Rank;
  /** Nível de herói para o qual a luta foi medida. */
  heroLevel: number;
  /** Nome da segunda fase. */
  form: string;
  /** Boss secreto: onde dorme, a pista que o bestiário dá e a terceira forma. */
  secret?: { lair: "dragao" | "demonio" | "gelo"; hint: string; form: string; say: string };
  /** Parte do dano causado que volta como vida. */
  leech?: number;
};

const mv = (
  name: string, anim: Anim, wind: number, act: number, rest: number, reach: [number, number], cd: number, fx: [number, Fx][],
  more?: Partial<Pick<Move, "then" | "phase" | "weight" | "below">>,
): Move => ({ name, anim, wind, act, rest, min: reach[0], max: reach[1], cd, fx, ...more });

const cone = (r: number, arc: number, m: number, tell = false): Fx => ({ k: "cone", r, arc, m, tell });
const disc = (r: number, m: number, at: "corpo" | "alvo" | "frente", ahead?: number): Fx => ({ k: "disc", r, m, at, ahead });

export const BOSSES: Record<CoreBiomeId, BossDef> = {
  floresta: {
    kind: "bossFloresta", biome: "floresta", name: "Carvorn", title: "o Cervo de Raiz", rank: "S", heroLevel: 5, form: "A Mata Acorda",
    line: "Onde ele pisa, nasce árvore. Onde ele corre, não nasce mais nada.",
    says: ["A mata inteira prendeu a respiração.", "Os galhos da coroa acendem.", "As folhas caem todas de uma vez."],
    look: { a: "cervo", c: 0x5c4630, b: 0x6e9440, g: 0xa8ff90 }, el: "terra",
    hp: 900, dmg: 26, speed: 4.2, range: 3.6, aggro: 12, xp: 420, scale: 2.5, hits: ["chifrada"],
    skills: [
      mv("A Floresta de Pé", "urro", 1.4, 7.4, 2.4, [0, 48], 34, [...colossus("guardiao", 4, 1.5, 3.4, 1.2, 0.4), [6.4, { k: "wave", r: 18, m: 0.8 }]], { phase: 2, weight: 9 }),
      mv("Coroa de Raízes", "crava", 0.75, 3.25, 1.15, [0, 48], 13, [[0, { k: "formation", m: 0.9 }], [1.75, { k: "wave", r: 18, m: 0.65 }]], { then: [[1.12, "pancada"]], phase: 2, weight: 3 }),
      mv("Galhada", "chifrada", 0.6, 1, 0.9, [0, 4.6], 2.5, [[0, cone(4.6, 2, 0.9, true)], [0.7, cone(4.8, 2, 1.1, true)]], { then: [[0.25, "varrida"]], weight: 3 }),
      mv("Pisar a Terra", "pancada", 0.9, 0.7, 1, [0, 5], 6, [[0, disc(3.6, 1.2, "corpo")], [0.1, { k: "wave", r: 9, m: 0.8 }]], { weight: 2 }),
      mv("Carga do Rei", "investida", 0.9, 0.85, 1.3, [4, 16], 6, [[0, { k: "dash", d: 13, t: 0.8, m: 1.4, w: 2 }]], { weight: 3, phase: 1 }),
      mv("Raízes que Caçam", "crava", 0.8, 0.9, 0.8, [2, 13], 7, [[0, { k: "erupt", len: 12, n: 8, r: 1.2, m: 1, fan: 3 }]], { weight: 2 }),
      mv("Cárcere de Raiz", "urro", 1, 1.2, 0.6, [2, 13], 14, [[0, { k: "disc", r: 2, m: 0.5, at: "alvo", hold: 1.3 }], [0.9, disc(2.6, 1.2, "alvo")]]),
      mv("Três Cargas", "investida", 0.7, 3.1, 1.6, [3, 16], 12, [[0, { k: "dash", d: 12, t: 0.65, m: 1.2, w: 2 }], [1.2, { k: "dash", d: 12, t: 0.65, m: 1.2, w: 2 }], [2.4, { k: "dash", d: 12, t: 0.65, m: 1.4, w: 2 }]], { phase: 2, weight: 3 }),
      mv("Floresta de Espinhos", "urro", 1.2, 2, 1, [0, 14], 16, [[0, { k: "rain", n: 12, area: 6.5, r: 1.6, m: 1.1, gap: 0.14 }], [1.4, { k: "wave", r: 10, m: 0.9 }]], { phase: 2, weight: 2 }),
    ],
  },
  pantano: {
    kind: "bossPantano", biome: "pantano", name: "Mãe Sorva", title: "a Hidra do Lodo", rank: "S", heroLevel: 8, form: "Três Fomes",
    line: "Três cabeças. Uma dorme, uma escuta, uma já viu você.",
    says: ["A água parou de fazer barulho.", "As três cabeças acordam ao mesmo tempo.", "O brejo engole o que era dele."],
    look: { a: "hidra", c: 0x3e5a3c, b: 0xb8b070, g: 0xc8ff50 }, el: "veneno",
    hp: 1350, dmg: 32, speed: 2.6, range: 4.6, aggro: 12, xp: 640, scale: 2.4, hits: ["bote"],
    skills: [
      mv("As Três Mães", "urro", 1.4, 7, 2.4, [0, 48], 34, [[0.2, { k: "maw", w: 2.4, m: 1.1 }], [0.95, { k: "maw", w: 2.4, m: 1.1 }], [1.7, { k: "maw", w: 2.4, m: 1.1 }], [2.45, { k: "maw", w: 2.4, m: 1.1 }], [3.2, { k: "maw", w: 2.4, m: 1.1 }], [3.95, { k: "maw", w: 2.4, m: 1.1 }], [4.7, { k: "maw", w: 2.4, m: 1.1 }], [5.8, { k: "radial", n: 20, spd: 6, m: 0.7 }]], { phase: 2, weight: 9 }),
      mv("Três Gargantas", "boteA", 0.75, 3.25, 1.15, [0, 48], 13, [[0, { k: "formation", m: 0.9 }], [1.75, { k: "wave", r: 18, m: 0.65 }]], { then: [[1.12, "boteC"]], phase: 2, weight: 3 }),
      mv("Três Bocas", "boteA", 0.6, 1.4, 1, [0, 5.6], 3, [[0, disc(1.6, 0.8, "frente", 3.6)], [0.55, disc(1.6, 0.8, "frente", 3.6)], [1.15, disc(2.1, 1.2, "frente", 3.8)]], { then: [[0.2, "boteB"], [0.75, "boteC"]], weight: 4 }),
      mv("Cauda de Lama", "cauda", 0.8, 0.4, 0.9, [0, 5], 5, [[0, disc(4.6, 1.1, "corpo")]], { weight: 2 }),
      mv("Hálito do Brejo", "sopro", 1, 1.8, 1.1, [0, 8], 9, [[0, { k: "breath", r: 8, arc: 0.8, dur: 1.8, m: 0.4, sweep: 1.8 }]], { weight: 2 }),
      mv("Cusparada", "cospe", 0.7, 0.9, 0.7, [3, 14], 7, [[0, { k: "pool", r: 2.4, dur: 6, m: 0.3, at: "alvo" }], [0.35, { k: "pool", r: 2.2, dur: 6, m: 0.3, at: "alvo" }], [0.7, { k: "bolts", n: 5, fan: 0.22, spd: 10, m: 0.6 }]], { weight: 2 }),
      mv("Afundar", "mergulha", 0.8, 2.3, 1.3, [4, 16], 11, [[0, { k: "burrow", t: 2.1, r: 3.6, m: 1.4 }]], { weight: 2 }),
      mv("Ninhada", "urro", 1, 0.4, 0.6, [0, 16], 26, [[0, { k: "summon", kind: "serpente", n: 2 }]], { phase: 2 }),
      mv("Dilúvio de Peçonha", "urro", 1.2, 2.2, 1.2, [0, 16], 15, [[0, { k: "rain", n: 14, area: 7, r: 1.7, m: 0.9, gap: 0.13 }], [0.4, { k: "radial", n: 16, spd: 6, m: 0.7 }], [1.3, { k: "radial", n: 16, spd: 6, m: 0.7 }]], { phase: 2, weight: 2 }),
    ],
  },
  deserto: {
    kind: "bossDeserto", biome: "deserto", name: "Serkhet-Am", title: "a Rainha Enterrada", rank: "S", heroLevel: 11, form: "O Sol sob a Areia",
    line: "Enterraram a rainha com a coroa. Ela não gostou.",
    says: ["A areia escorre para dentro do chão.", "A máscara racha. O que há dentro brilha.", "A duna fecha por cima dela. De novo."],
    look: { a: "aranha", c: 0x8a5a2c, b: 0xe0b040, g: 0x60f0ff, sting: true, claws: true, mask: true }, el: "terra",
    hp: 1850, dmg: 38, speed: 3.8, range: 4.2, aggro: 12, xp: 880, scale: 3.1, hits: ["garra"],
    skills: [
      mv("O Faraó Desperta", "conjura", 1.4, 7.6, 2.4, [0, 48], 34, [...colossus("farao", 4, 1.6, 3.6, 1.2, 0.4), [1.6, { k: "radial", n: 14, spd: 6, m: 0.6 }], [4.8, { k: "radial", n: 14, spd: 6, m: 0.6 }]], { phase: 2, weight: 9 }),
      mv("Espiral da Coroa", "conjura", 0.75, 3.25, 1.15, [0, 48], 13, [[0, { k: "formation", m: 0.9 }], [1.75, { k: "wave", r: 18, m: 0.65 }]], { then: [[1.12, "ferrao"]], phase: 2, weight: 3 }),
      mv("Pinças da Rainha", "corteD", 0.55, 1.5, 0.9, [0, 5], 2.5, [[0, cone(5, 1.9, 0.75, true)], [0.5, cone(5, 1.9, 0.75, true)], [1.2, disc(1.9, 1.3, "frente", 3.6)]], { then: [[0.15, "corteE"], [0.65, "ferrao"]], weight: 4 }),
      mv("Ferrão", "ferrao", 0.7, 0.3, 0.8, [2, 7], 4, [[0, { k: "line", len: 7.5, w: 1.5, m: 1.4 }]], { weight: 3 }),
      mv("Sob a Areia", "mergulha", 0.6, 3.6, 1.4, [3, 16], 11, [[0, { k: "burrow", t: 1.5, r: 3.2, m: 1.1 }], [1.9, { k: "burrow", t: 1.5, r: 3.6, m: 1.4 }]], { weight: 2 }),
      mv("Roda de Cauda", "cauda", 0.7, 0.9, 1, [0, 5], 7, [[0, disc(4.8, 1, "corpo")], [0.1, { k: "wave", r: 9, m: 0.7 }]], { weight: 2 }),
      mv("Cova Aberta", "crava", 0.8, 1, 0.8, [2, 13], 8, [[0, { k: "erupt", len: 13, n: 9, r: 1.3, m: 1, fan: 5 }]], { weight: 2 }),
      mv("Olho do Faraó", "feixe", 1.2, 2.2, 1.3, [2, 16], 13, [[0, { k: "beam", len: 16, w: 1.4, dur: 2.2, m: 0.7, sweep: 2.4 }]], { phase: 2, weight: 3 }),
      mv("Tempestade Dourada", "urro", 1, 2.2, 1, [0, 16], 15, [[0, { k: "radial", n: 14, spd: 7, m: 0.7 }], [0.6, { k: "radial", n: 14, spd: 7, m: 0.7 }], [1.2, { k: "radial", n: 14, spd: 7, m: 0.7 }], [1.6, disc(3, 1.2, "alvo")]], { phase: 2, weight: 2 }),
    ],
  },
  gelo: {
    kind: "bossGelo", biome: "gelo", name: "Hroldar", title: "o Rei Sem Inverno", rank: "SS", heroLevel: 14, form: "O Inverno Volta",
    line: "Trocou o reino por um inverno que não acabasse. Conseguiu.",
    says: ["A neve para no ar.", "Hroldar larga o escudo. O frio obedece.", "O rei derrete por último."],
    look: { a: "gente", c: 0x6c8296, b: 0x2c3e50, g: 0x80e4ff, plate: true, arm: "montante", cape: 0x284058, horns: 2, beard: true, boss: true }, el: "gelo",
    hp: 2500, dmg: 46, speed: 3.6, range: 4.4, aggro: 12, xp: 1250, scale: 2.7, hits: ["corteD"],
    skills: [
      mv("Cavalgada do Último Inverno", "urro", 1.4, 8, 2.4, [0, 48], 34, [[0.2, { k: "lanes", n: 8, odd: 0, m: 1.1 }], [1.55, { k: "lanes", n: 8, odd: 1, m: 1.1 }], [2.9, { k: "lanes", n: 8, odd: 0, m: 1.1 }], ...colossus("jarl", 2, 1.6, 4, 1.4, 4.4)], { phase: 2, weight: 9 }),
      mv("Cruz do Degelo", "cutelo", 0.75, 3.25, 1.15, [0, 48], 13, [[0, { k: "formation", m: 0.9 }], [1.75, { k: "wave", r: 18, m: 0.65 }]], { then: [[1.12, "crava"]], phase: 2, weight: 3 }),
      mv("Decreto", "corteD", 0.65, 2, 1.1, [0, 5.2], 2.5, [[0, cone(5.2, 2.2, 0.8, true)], [0.65, cone(5.2, 2.2, 0.8, true)], [1.6, { k: "line", len: 7, w: 2, m: 1.4 }]], { then: [[0.2, "corteE"], [0.85, "cutelo"]], weight: 4 }),
      mv("Salto do Rei", "salto", 0.7, 0.95, 1.1, [4, 13], 6, [[0, { k: "leap", t: 0.85, r: 3.2, m: 1.3, max: 13, h: 5 }], [0.86, { k: "wave", r: 8, m: 0.7 }]], { weight: 3 }),
      mv("Estocada Longa", "estocada", 0.6, 0.45, 0.9, [3, 10], 5, [[0, { k: "dash", d: 7, t: 0.35, m: 1.2, w: 1.7 }]], { weight: 2 }),
      mv("Espinhaço Branco", "crava", 0.8, 1, 0.9, [2, 14], 7, [[0, { k: "erupt", len: 14, n: 10, r: 1.3, m: 1, fan: 3 }]], { weight: 2 }),
      mv("Meia-Volta", "giro", 0.6, 1.5, 1.1, [0, 5], 8, [[0, disc(4.8, 0.7, "corpo")], [0.6, disc(4.8, 0.7, "corpo")], [1.3, disc(5.2, 1, "corpo")]]),
      mv("Nevasca", "urro", 1.1, 2, 0.9, [0, 16], 15, [[0, { k: "rain", n: 14, area: 7, r: 1.6, m: 1, gap: 0.13 }], [0.5, { k: "bolts", n: 4, fan: 0.7, spd: 6, m: 0.7, size: 1.6 }]], { phase: 2, weight: 2 }),
      mv("Fim do Reino", "cutelo", 0.7, 2.8, 1.5, [0, 9], 13, [[0, { k: "line", len: 10, w: 2.2, m: 1 }], [0.8, { k: "line", len: 10, w: 2.2, m: 1 }], [1.5, disc(4.5, 1, "corpo")], [2.4, { k: "wave", r: 11, m: 1.1 }]], { then: [[0.25, "cutelo"], [0.95, "giro"], [1.75, "pancada"]], phase: 2, weight: 3 }),
    ],
  },
  trevas: {
    kind: "bossTrevas", biome: "trevas", name: "Malakar", title: "o Príncipe Cinéreo", rank: "SSS", heroLevel: 18, form: "Chama Negra",
    line: "Herdou o trono do inferno. Mandou apagar a luz.",
    says: ["Alguém respira do seu lado. Não é você.", "As asas se abrem. A sombra pega fogo.", "Ele ri até acabar a boca."],
    look: { a: "gente", c: 0x241a26, b: 0x7a1c30, g: 0xff4a60, skin: 0x5a2a3a, horns: 3, wings: 2, tailH: true, arm: "montante", cape: 0x2a0c18, plate: true, boss: true }, el: "sombra",
    hp: 3300, dmg: 56, speed: 4.4, range: 4.2, aggro: 12, xp: 1900, scale: 2.5, hits: ["corteD"],
    skills: [
      mv("Coroa das Mil Espadas", "conjura", 1.4, 7.8, 2.4, [0, 48], 34, [[0.2, { k: "blades", n: 30, r: 1.6, gap: 0.5, m: 0.9 }], ...colossus("ceifador", 3, 1.4, 4, 1.3, 3)], { phase: 2, weight: 9 }),
      mv("Marca do Usurpador", "conjura", 0.75, 3.25, 1.15, [0, 48], 13, [[0, { k: "formation", m: 0.9 }], [1.75, { k: "wave", r: 18, m: 0.65 }]], { then: [[1.12, "giro"]], phase: 2, weight: 3 }),
      mv("Etiqueta da Corte", "corteD", 0.5, 2.3, 1, [0, 5], 2.2, [[0, cone(4.8, 2.1, 0.65, true)], [0.45, cone(4.8, 2.1, 0.65, true)], [0.95, { k: "dash", d: 5, t: 0.25, m: 0.8, w: 1.6 }], [1.9, disc(3.4, 1.2, "frente", 2)]], { then: [[0.12, "corteE"], [0.55, "estocada"], [1.25, "cutelo"]], weight: 4 }),
      mv("Passo na Sombra", "some", 0.35, 1.5, 0.9, [3, 16], 6, [[0, { k: "blink" }], [0.6, cone(4.8, 2.4, 0.9, true)], [1.2, { k: "wave", r: 7, m: 0.7 }]], { then: [[0.05, "corteD"], [0.75, "pancada"]], weight: 3 }),
      mv("Corte à Distância", "varrida", 0.6, 1, 0.8, [4, 16], 6, [[0, { k: "bolts", n: 5, fan: 0.2, spd: 13, m: 0.7 }], [0.6, { k: "bolts", n: 6, fan: 0.2, spd: 13, m: 0.7 }]], { then: [[0.2, "corteE"]], weight: 2 }),
      mv("Olhos no Escuro", "conjura", 0.8, 0.4, 0.6, [3, 16], 11, [[0, { k: "bolts", n: 5, fan: 0.8, spd: 5.5, m: 0.7, size: 1.7 }]], { weight: 2 }),
      mv("Voo do Príncipe", "rasante", 0.6, 1.8, 1.2, [3, 16], 9, [[0, { k: "soar", h: 7, t: 1.3 }], [1, { k: "leap", t: 0.6, r: 3.8, m: 1.4, max: 16, h: 1 }]], { weight: 2 }),
      mv("Apagar", "feixe", 1.1, 2, 1.2, [2, 16], 13, [[0, { k: "beam", len: 16, w: 1.6, dur: 2, m: 0.7, sweep: -2.6 }]], { phase: 2, weight: 2 }),
      mv("Baile de Cinza", "some", 0.3, 3.7, 1.7, [0, 16], 15, [[0, { k: "blink" }], [0.55, cone(4.8, 2.4, 0.7, true)], [1, { k: "blink" }], [1.55, cone(4.8, 2.4, 0.7, true)], [2, { k: "blink" }], [2.7, disc(4.4, 1.2, "corpo")], [2.9, { k: "radial", n: 18, spd: 7, m: 0.7 }]], { then: [[0.05, "corteD"], [0.7, "some"], [1.05, "corteE"], [1.7, "some"], [2.05, "pancada"]], phase: 2, weight: 3 }),
      mv("Praga Negra", "urro", 1, 2, 0.9, [0, 16], 16, [[0, { k: "rain", n: 16, area: 7.5, r: 1.6, m: 1, gap: 0.11 }]], { phase: 2 }),
    ],
  },
  sagrado: {
    kind: "bossSagrado", biome: "sagrado", name: "Seraphel", title: "a Primeira Asa", rank: "SSS", heroLevel: 18, form: "Seis Asas Abertas",
    line: "Foi a primeira coisa a voar. Nunca viu motivo para descer.",
    says: ["A luz desce primeiro. Ela desce depois.", "As seis asas se abrem de uma vez.", "Ela toca o chão. É a primeira vez."],
    look: { a: "gente", c: 0xf2ead6, b: 0xd8a430, g: 0xfff2b8, skin: 0xf4e4cc, robe: true, halo: true, wings: 6, arm: "lanca", mask: true, boss: true }, el: "luz",
    hp: 3000, dmg: 54, speed: 4.2, range: 4.6, aggro: 12, xp: 1900, scale: 2.4, fly: 1.1, hits: ["estocada"],
    skills: [
      mv("O Sétimo Selo", "asas", 1.4, 7.8, 2.4, [0, 48], 34, [...colossus("serafim", 3, 1.6, 3.8, 1.3, 0.4), [4.4, { k: "blades", n: 24, r: 1.6, gap: 0.5, m: 0.9 }]], { phase: 2, weight: 9 }),
      mv("Rosácea de Elísia", "asas", 0.75, 3.25, 1.15, [0, 48], 13, [[0, { k: "formation", m: 0.9 }], [1.75, { k: "wave", r: 18, m: 0.65 }]], { then: [[1.12, "estocada"]], phase: 2, weight: 3 }),
      mv("Ladainha", "estocada", 0.55, 1.9, 1.1, [0, 6], 2.5, [[0, { k: "line", len: 6.5, w: 1.6, m: 0.75 }], [0.5, { k: "line", len: 6.5, w: 1.6, m: 0.75 }], [1.3, disc(4.6, 1.1, "corpo")]], { then: [[0.15, "estocada"], [0.65, "giro"]], weight: 4 }),
      mv("Descida da Primeira", "rasante", 0.6, 1.9, 1.4, [2, 16], 7, [[0, { k: "soar", h: 8, t: 1.4 }], [1.1, { k: "leap", t: 0.55, r: 3.6, m: 1.4, max: 16, h: 1 }], [1.7, { k: "wave", r: 9, m: 0.7 }]], { weight: 3 }),
      mv("Lanças do Alto", "asas", 0.7, 2.4, 0.8, [3, 16], 8, [[0, { k: "soar", h: 5.5, t: 2.2 }], [0.3, { k: "bolts", n: 5, fan: 0.16, spd: 14, m: 0.6 }], [0.9, { k: "bolts", n: 5, fan: 0.16, spd: 14, m: 0.6 }], [1.5, { k: "bolts", n: 7, fan: 0.16, spd: 14, m: 0.6 }]], { weight: 3 }),
      mv("Colunas", "conjura", 0.8, 1.5, 0.8, [0, 16], 9, [[0, { k: "rain", n: 10, area: 6, r: 1.6, m: 1, gap: 0.16 }]], { weight: 2 }),
      mv("Rodada das Asas", "giro", 0.6, 1.2, 1, [0, 5], 7, [[0, disc(4.6, 0.9, "corpo")], [0.7, { k: "radial", n: 14, spd: 8, m: 0.6 }]], { weight: 2 }),
      mv("Julgamento", "feixe", 1.2, 2.6, 1.3, [0, 16], 14, [[0, { k: "soar", h: 4, t: 2.6 }], [0.1, { k: "beam", len: 17, w: 1.7, dur: 2.4, m: 0.7, sweep: 2.8 }]], { phase: 2, weight: 3 }),
      mv("Dia do Primeiro Voo", "asas", 1, 4.4, 2, [0, 16], 20, [[0, { k: "soar", h: 9, t: 3.6 }], [0.4, { k: "rain", n: 18, area: 8, r: 1.7, m: 1, gap: 0.13 }], [1.4, { k: "radial", n: 20, spd: 7, m: 0.6 }], [2.4, { k: "radial", n: 20, spd: 7, m: 0.6 }], [3.4, { k: "leap", t: 0.6, r: 4.6, m: 1.6, max: 16, h: 1 }], [4.05, { k: "wave", r: 11, m: 0.9 }]], { then: [[2.9, "rasante"]], phase: 2, weight: 3 }),
      mv("Constelação Partida", "conjura", 0.8, 0.4, 0.6, [3, 16], 12, [[0, { k: "bolts", n: 6, fan: 0.9, spd: 6, m: 0.6, size: 1.5 }]], { phase: 2 }),
    ],
  },
  vulcao: {
    kind: "bossVulcao", biome: "vulcao", name: "Ignarok", title: "o Dragão da Fenda", rank: "SSS+", heroLevel: 22, form: "O Coração Exposto",
    line: "O vulcão não é a casa dele. É o ninho.",
    says: ["A montanha abre um olho.", "As escamas racham. Por baixo é só fogo.", "O vulcão fica quieto pela primeira vez."],
    look: { a: "dragao", c: 0x3c1a16, b: 0xc05a28, g: 0xffa020, boss: true }, el: "fogo",
    hp: 4400, dmg: 66, speed: 3.8, range: 5, aggro: 13, xp: 3000, scale: 2.9, hits: ["bote"],
    skills: [
      mv("O Sol da Fenda", "urro", 1.4, 7.6, 2.4, [0, 48], 34, [[0.2, { k: "doom", t: 3.4, n: 3, r: 2.6, m: 1.8 }], ...colossus("demonio", 2, 1.6, 4, 1.4, 3.8)], { phase: 2, weight: 9 }),
      mv("Fendas Gêmeas", "urro", 0.75, 3.25, 1.15, [0, 48], 13, [[0, { k: "formation", m: 0.9 }], [1.75, { k: "wave", r: 18, m: 0.65 }]], { then: [[1.12, "pancada"]], phase: 2, weight: 3 }),
      mv("Mandíbula e Garra", "bote", 0.6, 1.7, 1, [0, 6], 2.5, [[0, disc(2.1, 0.8, "frente", 3.8)], [0.55, cone(5.4, 1.9, 0.8, true)], [1.3, cone(5.4, 1.9, 1, true)]], { then: [[0.15, "garra"], [0.75, "pancada"]], weight: 4 }),
      mv("Cauda da Montanha", "cauda", 0.8, 0.4, 1, [0, 6], 5, [[0, disc(5.4, 1.1, "corpo")]], { weight: 2 }),
      mv("Sopro da Fenda", "sopro", 1.1, 2.2, 1.2, [0, 10], 9, [[0, { k: "breath", r: 9.5, arc: 0.75, dur: 2.2, m: 0.45, sweep: 2 }]], { weight: 3 }),
      mv("Levantar Voo", "asas", 0.7, 3.4, 1.4, [3, 16], 11, [[0, { k: "soar", h: 7, t: 2.7 }], [0.5, { k: "bolts", n: 3, fan: 0.3, spd: 12, m: 0.9, size: 2 }], [1.1, { k: "bolts", n: 3, fan: 0.3, spd: 12, m: 0.9, size: 2 }], [1.7, { k: "bolts", n: 5, fan: 0.25, spd: 12, m: 0.9, size: 2 }], [2.6, { k: "leap", t: 0.65, r: 4.4, m: 1.5, max: 16, h: 1 }]], { then: [[2.1, "rasante"]], weight: 3 }),
      mv("Carga de Escama", "investida", 0.8, 0.8, 1.2, [4, 16], 7, [[0, { k: "dash", d: 12, t: 0.75, m: 1.3, w: 2.4 }]], { weight: 2 }),
      mv("Bombas do Ninho", "urro", 1, 2.2, 0.9, [0, 16], 12, [[0, { k: "rain", n: 14, area: 7.5, r: 1.8, m: 1, gap: 0.13 }]], { weight: 2 }),
      mv("Terra Aberta", "pancada", 1, 1.8, 1.2, [0, 13], 11, [[0, disc(4, 1.1, "corpo")], [0.1, { k: "erupt", len: 14, n: 9, r: 1.4, m: 1, fan: 7 }], [1.2, { k: "wave", r: 12, m: 0.9 }]], { phase: 2, weight: 3 }),
      mv("Céu em Chamas", "asas", 0.9, 4.6, 2, [0, 16], 20, [[0, { k: "soar", h: 9, t: 3.9 }], [0.4, { k: "rain", n: 22, area: 8.5, r: 1.8, m: 1, gap: 0.12 }], [1, { k: "pool", r: 2.8, dur: 6, m: 0.35, at: "alvo" }], [2.2, { k: "pool", r: 2.8, dur: 6, m: 0.35, at: "alvo" }], [3.7, { k: "leap", t: 0.65, r: 5, m: 1.6, max: 16, h: 1 }], [4.4, { k: "wave", r: 12, m: 0.9 }]], { then: [[0.6, "sopro"], [3.1, "rasante"]], phase: 2, weight: 3 }),
    ],
  },
};

/* Três que ninguém anuncia. Cada um tem três formas e uma regra que só ele impõe. */
export const SECRET_BOSSES: Record<NonNullable<BossDef["secret"]>["lair"], BossDef> = {
  dragao: {
    kind: "secretoDragao", biome: "vulcao", name: "Vharoth", title: "o Eclipse", rank: "SSS+", heroLevel: 28, form: "O Sol Apagado",
    line: "Comeu uma estrela quando o mundo era novo. Ainda está com fome.",
    says: ["O céu olha de volta.", "O brilho some. Fica só o contorno dele.", "A estrela volta para o céu."],
    secret: { lair: "dragao", hint: "Há um olho aberto no topo do vulcão. Ele olha para cima.", form: "Fome de Estrela", say: "A luz inteira do vulcão corre para a boca dele." },
    look: { a: "dragao", c: 0x1c1a34, b: 0xc89a3c, g: 0xbfe4ff, boss: true, star: true }, el: "raio",
    hp: 10500, dmg: 78, speed: 4.4, range: 5.4, aggro: 14, xp: 6000, scale: 3.3, hits: ["bote"],
    skills: [
      mv("Constelação de Dragões", "eclipse", 1.4, 8.4, 2.4, [0, 48], 34, [[0.2, { k: "maw", w: 2.8, m: 1.1 }], [0.9, { k: "maw", w: 2.8, m: 1.1 }], [1.6, { k: "maw", w: 2.8, m: 1.1 }], [2.3, { k: "maw", w: 2.8, m: 1.1 }], [3.0, { k: "maw", w: 2.8, m: 1.1 }], [3.7, { k: "maw", w: 2.8, m: 1.1 }], [5, { k: "doom", t: 3, n: 2, r: 2.6, m: 2 }]], { phase: 2, weight: 9 }),
      mv("Órbita da Estrela Morta", "asas", 0.75, 3.25, 1.15, [0, 48], 13, [[0, { k: "formation", m: 0.9 }], [1.75, { k: "wave", r: 18, m: 0.65 }]], { then: [[1.12, "eclipse"]], phase: 2, weight: 3 }),
      mv("Garra de Constelação", "garra", 0.55, 1.9, 1, [0, 6.4], 2.4, [[0, cone(6, 2, 0.75, true)], [0.6, cone(6, 2, 0.75, true)], [1.4, disc(4.2, 1.1, "frente", 2.4)]], { then: [[0.2, "bote"], [0.8, "pancada"]], weight: 4 }),
      mv("Volta do Eclipse", "orbita", 0.8, 5.2, 1.6, [0, 20], 13, [[0, { k: "orbit", r: 9.5, h: 6, t: 4.4, laps: 1.5 }], [0.7, { k: "bolts", n: 3, fan: 0.22, spd: 13, m: 0.7, size: 1.6 }], [1.4, { k: "bolts", n: 3, fan: 0.22, spd: 13, m: 0.7, size: 1.6 }], [2.1, { k: "bolts", n: 5, fan: 0.2, spd: 13, m: 0.7, size: 1.6 }], [2.8, { k: "bolts", n: 5, fan: 0.2, spd: 13, m: 0.7, size: 1.6 }], [3.5, { k: "bolts", n: 7, fan: 0.18, spd: 13, m: 0.7, size: 1.6 }], [4.5, { k: "leap", t: 0.6, r: 5, m: 1.5, max: 20, h: 1 }], [5.1, { k: "wave", r: 13, m: 0.8 }]], { then: [[4.1, "rasante"]], weight: 3 }),
      mv("Poço sem Fundo", "puxa", 0.9, 2.9, 1.2, [3, 20], 12, [[0, { k: "pull", t: 2.3, f: 5.2 }], [2.4, disc(6, 1.4, "corpo")]], { then: [[1.9, "pancada"]], weight: 3 }),
      mv("Sopro de Aurora", "sopro", 1, 2.4, 1.1, [0, 12], 9, [[0, { k: "breath", r: 11, arc: 0.7, dur: 2.4, m: 0.42, sweep: 2.4 }]], { weight: 2 }),
      mv("Cauda de Cometa", "cauda", 0.7, 0.9, 1, [0, 6.5], 6, [[0, disc(6, 1, "corpo")], [0.2, { k: "radial", n: 18, spd: 8, m: 0.6 }]], { weight: 2 }),
      mv("Eclipse", "eclipse", 0.8, 3.6, 1.5, [0, 20], 20, [[0, { k: "doom", t: 3, n: 3, r: 2.6, m: 2 }]], { phase: 2, weight: 5 }),
      mv("Chuva de Estrelas", "orbita", 0.8, 5, 1.6, [0, 20], 17, [[0, { k: "orbit", r: 8, h: 8, t: 4.2, laps: -1.5 }], [0.3, { k: "rain", n: 26, area: 9, r: 1.7, m: 0.95, gap: 0.13 }], [4.3, { k: "leap", t: 0.6, r: 5, m: 1.5, max: 20, h: 1 }], [4.9, { k: "wave", r: 13, m: 0.8 }]], { then: [[3.9, "rasante"]], phase: 2, weight: 3 }),
      mv("Fome de Estrela", "eclipse", 0.9, 6.2, 2.2, [0, 20], 22, [[0, { k: "pull", t: 2, f: 5.6 }], [0.2, { k: "radial", n: 20, spd: 6, m: 0.6 }], [1.1, { k: "radial", n: 20, spd: 6, m: 0.6 }], [2.2, { k: "doom", t: 2.8, n: 1, r: 2.8, m: 2.2 }], [5.3, { k: "wave", r: 14, m: 1 }]], { phase: 3, weight: 6 }),
    ],
  },
  demonio: {
    kind: "secretoDemonio", biome: "trevas", name: "Azhgorath", title: "a Boca do Abismo", rank: "SSS+", heroLevel: 26, form: "Quatro Mãos, Uma Fome",
    line: "O príncipe das Trevas dorme de porta trancada. É por causa deste aqui.",
    says: ["Alguma coisa lambe o lado de dentro do chão.", "A boca se abre no lugar errado do corpo.", "A boca se fecha. O abismo continua."],
    secret: { lair: "demonio", hint: "No sul das Trevas o chão desiste. Quem desce ouve mastigar.", form: "O Banquete", say: "Tudo o que ele comeu começa a gritar." },
    look: { a: "abismo", c: 0x2a1018, b: 0x8a2430, g: 0xff3a2a, boss: true, horns: 3 }, el: "sangue", leech: 1.4,
    hp: 8400, dmg: 74, speed: 4.6, range: 4.8, aggro: 14, xp: 5200, scale: 2.7, fly: 0.5, hits: ["garra"],
    skills: [
      mv("Pandemônio", "abraco", 1.4, 8.6, 2.4, [0, 48], 34, [...colossus("demonio", 6, 1.15, 3.6, 1.1, 0.4), [2, { k: "blades", n: 18, r: 1.5, gap: 0.7, m: 0.8 }]], { phase: 2, weight: 9 }),
      mv("Dentes do Abismo", "racha", 0.75, 3.25, 1.15, [0, 48], 13, [[0, { k: "formation", m: 0.9 }], [1.75, { k: "wave", r: 18, m: 0.65 }]], { then: [[1.12, "abraco"]], phase: 2, weight: 3 }),
      mv("Quatro Garras", "corteD", 0.5, 2.1, 1, [0, 5.6], 2.2, [[0, cone(5.4, 2.1, 0.55, true)], [0.4, cone(5.4, 2.1, 0.55, true)], [0.8, cone(5.4, 2.1, 0.55, true)], [1.7, disc(4, 1.2, "frente", 2)]], { then: [[0.1, "corteE"], [0.5, "corteD"], [1, "cutelo"]], weight: 4 }),
      mv("Corrente de Língua", "puxa", 0.7, 1.9, 1.1, [4, 20], 9, [[0, { k: "line", len: 14, w: 1.8, m: 0.6 }], [0.1, { k: "pull", t: 1, f: 11, hook: true }], [1.5, disc(4.6, 1.3, "corpo")]], { then: [[1, "abraco"]], weight: 3 }),
      mv("Relógio de Sangue", "cruz", 1, 4.6, 1.5, [0, 20], 14, [[0, { k: "cross", arms: 4, len: 14, w: 1.4, dur: 4.4, m: 0.55, turn: 0.62 }]], { weight: 3 }),
      mv("Por Baixo", "mergulha", 0.5, 3.4, 1.2, [3, 20], 10, [[0, { k: "burrow", t: 1.3, r: 3.6, m: 1 }], [1.7, { k: "burrow", t: 1.3, r: 4.2, m: 1.3 }]], { weight: 2 }),
      mv("Ecos do Abismo", "racha", 1, 1.2, 0.9, [0, 20], 24, [[0, { k: "summon", kind: "eco", n: 3 }], [0.6, { k: "radial", n: 16, spd: 7, m: 0.6 }]], { phase: 2, weight: 4 }),
      mv("Relógio Partido", "cruz", 0.9, 6.4, 1.8, [0, 20], 18, [[0, { k: "cross", arms: 3, len: 14, w: 1.5, dur: 2.8, m: 0.55, turn: 0.85 }], [1.2, { k: "rain", n: 9, area: 6, r: 1.7, m: 0.9, gap: 0.2 }], [3.3, { k: "cross", arms: 3, len: 14, w: 1.5, dur: 2.8, m: 0.55, turn: -0.85 }]], { phase: 2, weight: 3 }),
      mv("O Banquete", "racha", 1.1, 6, 2.4, [0, 20], 22, [[0, { k: "pull", t: 4.2, f: 4.3 }], [0.2, { k: "cross", arms: 2, len: 14, w: 1.6, dur: 4, m: 0.55, turn: 1 }], [1, { k: "pool", r: 2.6, dur: 7, m: 0.35, at: "alvo" }], [2.4, { k: "pool", r: 2.6, dur: 7, m: 0.35, at: "alvo" }], [4.6, disc(6.5, 1.6, "corpo")], [5.1, { k: "wave", r: 14, m: 1 }]], { then: [[4.1, "pancada"]], phase: 3, weight: 6 }),
    ],
  },
  gelo: {
    kind: "secretoGelo", biome: "gelo", name: "Ysmir", title: "a Primeira Geleira", rank: "SSS+", heroLevel: 24, form: "O Olho Aberto",
    line: "Não foi o frio que fez a serra. Foi ela, esperando.",
    says: ["O vento para. Ela estava prendendo a respiração.", "O gelo racha no meio do rosto. Há um olho.", "Pela primeira vez, a serra degela."],
    secret: { lair: "gelo", hint: "No meio da serra há um buraco redondo onde a neve não faz barulho.", form: "Zero Absoluto", say: "O ar vira vidro. Não se mexa." },
    look: { a: "tita", c: 0x8ab6cc, b: 0x355a78, g: 0xd8f8ff, boss: true }, el: "gelo",
    hp: 8000, dmg: 70, speed: 3, range: 6, aggro: 14, xp: 4600, scale: 3.1, fly: 0.4, hits: ["pancada"],
    skills: [
      mv("Sepulcro de Vidro", "muralha", 1.4, 8.4, 2.4, [0, 48], 34, [[0.2, { k: "blades", n: 30, r: 1.6, gap: 0.45, m: 0.9 }], [3.6, { k: "lanes", n: 8, odd: 0, m: 1.1 }], [4.9, { k: "lanes", n: 8, odd: 1, m: 1.1 }], [6.4, { k: "wave", r: 18, m: 0.8 }]], { phase: 2, weight: 9 }),
      mv("Catedral de Granizo", "muralha", 0.75, 3.25, 1.15, [0, 48], 13, [[0, { k: "formation", m: 0.9 }], [1.75, { k: "wave", r: 18, m: 0.65 }]], { then: [[1.12, "pancada"]], phase: 2, weight: 3 }),
      mv("Mãos da Geleira", "boteA", 0.6, 2.4, 1.1, [0, 8], 2.5, [[0, disc(2.8, 0.9, "alvo")], [0.8, disc(2.8, 0.9, "alvo")], [1.9, disc(4.2, 1.2, "alvo")], [2, { k: "wave", r: 11, m: 0.7 }]], { then: [[0.2, "boteB"], [1, "pancada"]], weight: 4 }),
      mv("Palmas", "abraco", 0.9, 0.6, 1.1, [2, 12], 7, [[0, disc(3.4, 1.4, "alvo")], [0.1, { k: "radial", n: 16, spd: 8, m: 0.6 }]], { weight: 2 }),
      mv("Muralhas", "muralha", 0.9, 5.2, 1.3, [0, 20], 14, [[0, { k: "rows", n: 7, gap: 4.4, dt: 0.62, m: 1 }]], { weight: 3 }),
      mv("Espinha da Serra", "crava", 0.8, 1.2, 1, [2, 16], 8, [[0, { k: "erupt", len: 15, n: 10, r: 1.4, m: 1, fan: 7 }]], { weight: 2 }),
      mv("Não se Mexa", "encara", 1.1, 3, 1.2, [0, 20], 17, [[0, { k: "gaze", t: 2.8, m: 0.5 }]], { phase: 2, weight: 4 }),
      mv("Granizo Cego", "conjura", 0.9, 2.6, 0.9, [0, 20], 13, [[0, { k: "rain", n: 18, area: 8, r: 1.7, m: 0.95, gap: 0.12 }], [0.6, { k: "bolts", n: 6, fan: 0.6, spd: 6, m: 0.6, size: 1.6 }]], { phase: 2, weight: 2 }),
      mv("Zero Absoluto", "encara", 1.2, 8, 2.6, [0, 20], 24, [[0, { k: "gaze", t: 2.2, m: 0.55 }], [2.6, { k: "rows", n: 6, gap: 4, dt: 0.52, m: 1 }], [5.4, { k: "doom", t: 2.4, n: 2, r: 2.6, m: 2 }]], { then: [[2.2, "muralha"], [5.2, "eclipse"]], phase: 3, weight: 6 }),
    ],
  },
};

export const BOSS_BY_KIND: Record<string, BossDef> = Object.fromEntries([...Object.values(BOSSES), ...Object.values(SECRET_BOSSES)].map((b) => [b.kind, b]));

/** Pedaço de Azhgorath: só existe enquanto ele luta. */
const ECO: MonsterDef = {
  kind: "eco", biome: "trevas", name: "Eco do Abismo", line: "", look: { a: "abismo", c: 0x3a1020, b: 0x6a1a28, g: 0xff6a4a, horns: 1 }, el: "sangue",
  hp: 60, dmg: 12, speed: 4.6, range: 2.4, aggro: 20, xp: 6, scale: 0.85, fly: 0.4, hits: ["garra", "corteD"],
  skills: [leap("Mordida do Eco"), charge("Vulto"), volley("Cacos de Sangue"), nova("Grito")],
};

/* ---------- Espólio ----------
 * Minério que a cria de caverna carrega, por camada, e o que cada boss deixa. */
const CAVE_LOOT: Record<1 | 2 | 3, OreId[]> = { 1: ["carvao", "cobre", "ferro"], 2: ["ferro", "prata", "ouro"], 3: ["ouro", "mitril", "adamante"] };
const BOSS_LOOT: Record<CoreBiomeId, OreId> = { floresta: "ferro", pantano: "prata", deserto: "ouro", gelo: "gelaria", trevas: "umbrita", sagrado: "solarita", vulcao: "draconita" };

/** `deep` é a camada da caverna, 0 na superfície. Classe alta carrega mais. */
export function surfaceOreChance(rank: Rank) {
  return 0.25 + 0.04 * rankIndex(rank);
}

export function lootOf(def: MonsterDef, rank: Rank, deep: 0 | 1 | 2 | 3, boss: BossDef | null, rng: () => number = Math.random): { ore: OreId; n: number }[] {
  if (boss) return boss.secret ? [{ ore: BOSS_LOOT[boss.biome], n: 12 }, { ore: "adamante", n: 6 }] : [{ ore: BOSS_LOOT[boss.biome], n: 6 }];
  const r = rankIndex(rank);
  if (!deep) return def.ore && rng() < surfaceOreChance(rank) ? [{ ore: def.ore, n: r >= 5 ? 2 : 1 }] : [];
  // O Veio Faminto e os de minério sempre têm algo na barriga.
  const sure = def.look.a === "veio" || def.kind === "golemMinerio" || def.kind === "vermeMitril";
  if (!sure && rng() > 0.25 + r * 0.05) return [];
  const list = CAVE_LOOT[deep];
  return [{ ore: list[Math.floor(rng() * list.length)], n: 1 + Math.floor(r / 4) + (sure ? 1 : 0) }];
}

export function defOf(kind: string): MonsterDef {
  if (kind === ECO.kind) return ECO;
  return MONSTERS[kind] ?? BOSS_BY_KIND[kind] ?? MONSTERS.lobo;
}
