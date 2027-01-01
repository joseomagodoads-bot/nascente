import type { TitanKind } from "./titans";
import type { Anim } from "@/game/monster-pose";

/** De que é feito o golpe. Dá a cor do aviso no chão e a marca que fica em quem leva. */
export type Element = "corte" | "fogo" | "gelo" | "veneno" | "sombra" | "luz" | "terra" | "sangue" | "raio" | "vento";

export type Ail = "sangra" | "queima" | "veneno" | "frio" | "preso";

export const ELEMENTS: Record<Element, { color: number; ail?: Ail }> = {
  corte: { color: 0xf0b080 },
  fogo: { color: 0xff7a2a, ail: "queima" },
  gelo: { color: 0x9fdcff, ail: "frio" },
  veneno: { color: 0x9ed83c, ail: "veneno" },
  sombra: { color: 0xa45cff },
  luz: { color: 0xffdf80 },
  terra: { color: 0xd09a58 },
  sangue: { color: 0xe03a4a, ail: "sangra" },
  raio: { color: 0x8ab8ff },
  vento: { color: 0xc8efdc },
};

/** Onde a área nasce: no corpo de quem bate, no alvo, ou `ahead` blocos à frente. */
export type Spot = "corpo" | "alvo" | "frente";

/**
 * Uma peça de um golpe. `m` multiplica o dano de quem bate.
 * O motor (`horde.ts`) sabe executar cada `k`; os golpes são só combinações.
 */
export type Fx =
  | { k: "formation"; m: number }
  | { k: "cone"; r: number; arc: number; m: number; tell?: boolean }
  | { k: "disc"; r: number; m: number; at: Spot; ahead?: number; hold?: number }
  | { k: "line"; len: number; w: number; m: number }
  | { k: "wave"; r: number; m: number }
  | { k: "erupt"; len: number; n: number; r: number; m: number; fan?: number }
  | { k: "rain"; n: number; area: number; r: number; m: number; gap: number }
  | { k: "pool"; r: number; dur: number; m: number; at: Spot; ahead?: number }
  | { k: "breath"; r: number; arc: number; dur: number; m: number; sweep: number }
  | { k: "beam"; len: number; w: number; dur: number; m: number; sweep: number }
  | { k: "bolts"; n: number; fan: number; spd: number; m: number; homing?: number; size?: number }
  | { k: "radial"; n: number; spd: number; m: number }
  | { k: "dash"; d: number; t: number; m: number; w: number }
  | { k: "leap"; t: number; r: number; m: number; max: number; h: number }
  | { k: "blink" }
  | { k: "burrow"; t: number; r: number; m: number }
  | { k: "soar"; h: number; t: number }
  | { k: "summon"; kind: string; n: number }
  | { k: "heal"; f: number }
  | { k: "ward"; t: number; dr: number }
  | { k: "rage"; t: number }
  /* Só os bosses secretos usam estas. */
  /** Voa em volta da arena. */
  | { k: "orbit"; r: number; h: number; t: number; laps: number }
  /** Puxa o herói; rolar escapa. `hook`: só se ele estiver na frente. */
  | { k: "pull"; t: number; f: number; hook?: boolean }
  /** A arena inteira cai, menos `n` círculos de abrigo. */
  | { k: "doom"; t: number; n: number; r: number; m: number }
  /** Feixes em cruz girando em volta do corpo. */
  | { k: "cross"; arms: number; len: number; w: number; dur: number; m: number; turn: number }
  /** Enquanto dura, quem se mexe se machuca. */
  | { k: "gaze"; t: number; m: number }
  /** Muralhas que varrem a arena, cada uma com uma passagem. */
  | { k: "rows"; n: number; gap: number; dt: number; m: number }
  /* A ult de cada boss, feita destas peças. As figuras são de `boss-show.ts`. */
  /** Um golpe do colosso do boss onde o herói está. `i` de `n`, um a cada `gap`: a figura é a mesma do primeiro ao último. */
  | { k: "colossus"; kind: TitanKind; i: number; n: number; gap: number; r: number; m: number }
  /** Exército que atravessa a arena, faixa sim, faixa não. `odd` troca as faixas. */
  | { k: "lanes"; n: number; odd: 0 | 1; m: number }
  /** `n` armas que caem pela arena, em levas de seis; uma de cada leva procura o herói. */
  | { k: "blades"; n: number; r: number; gap: number; m: number }
  /** Serpente gigante que atravessa o lugar do herói. */
  | { k: "maw"; w: number; m: number };

export type Move = {
  /** A coreografia desta técnica é calculada ao começar. */
  ultimate?: boolean;
  name: string;
  anim: Anim;
  /** Tempo armando. É a janela que o jogador tem para ler o golpe. */
  wind: number;
  /** Quanto dura depois que o primeiro golpe sai. */
  act: number;
  /** Parado, aberto a contragolpe. */
  rest: number;
  min: number;
  max: number;
  cd: number;
  /** Instante (depois de armar) e o que acontece nele. */
  fx: [number, Fx][];
  /** Troca de animação no meio do golpe, para combos. */
  then?: [number, Anim][];
  /** Só usa quando tem menos vida que isto (0 a 1). */
  below?: number;
  /** Boss: fase em que o golpe existe. Sem valor, vale em todas; 2 continua valendo na terceira. */
  phase?: 1 | 2 | 3;
  weight?: number;
};

/** Os `n` golpes do colosso de um boss, a partir de `at`. */
export const colossus = (kind: TitanKind, n: number, gap: number, r: number, m: number, at = 0): [number, Fx][] =>
  Array.from({ length: n }, (_, i) => [at + i * gap, { k: "colossus", kind, i, n, gap, r, m }]);

type Tune = Partial<Omit<Move, "name">>;

const make = (name: string, base: Omit<Move, "name">, tune?: Tune): Move => ({ name, ...base, ...tune });

/* ---------- Biblioteca de habilidades dos monstros comuns ---------- */

export const charge = (name: string, d = 7, m = 1.5, tune?: Tune) =>
  make(name, { anim: "investida", wind: 0.7, act: d / 14, rest: 0.75, min: 2.5, max: d + 1.5, cd: 7, fx: [[0, { k: "dash", d, t: d / 14, m, w: 1.1 }]] }, tune);

export const leap = (name: string, r = 2, m = 1.5, tune?: Tune) =>
  make(name, { anim: "salto", wind: 0.5, act: 0.62, rest: 0.7, min: 2.5, max: 8, cd: 7, fx: [[0, { k: "leap", t: 0.6, r, m, max: 8, h: 2.2 }]] }, tune);

export const slam = (name: string, r = 2.8, m = 1.7, tune?: Tune) =>
  make(name, { anim: "pancada", wind: 0.85, act: 0.2, rest: 0.8, min: 0, max: r + 0.4, cd: 7, fx: [[0, { k: "disc", r, m, at: "corpo" }]] }, tune);

export const sweep = (name: string, r = 2.9, m = 1.4, tune?: Tune) =>
  make(name, { anim: "varrida", wind: 0.6, act: 0.25, rest: 0.6, min: 0, max: r, cd: 5.5, fx: [[0, { k: "cone", r, arc: 2.5, m, tell: true }]] }, tune);

export const volley = (name: string, n = 3, m = 0.8, tune?: Tune) =>
  make(name, { anim: "tiro", wind: 0.6, act: 0.2, rest: 0.6, min: 2, max: 11, cd: 6, fx: [[0, { k: "bolts", n, fan: n > 1 ? 0.2 : 0, spd: 11, m }]] }, tune);

export const burst = (name: string, shots = 3, m = 0.65, tune?: Tune) =>
  make(
    name,
    {
      anim: "tiro", wind: 0.55, act: shots * 0.2, rest: 0.6, min: 2, max: 11, cd: 7,
      fx: Array.from({ length: shots }, (_, i) => [i * 0.2, { k: "bolts", n: 1, fan: 0, spd: 13, m }] as [number, Fx]),
    },
    tune,
  );

export const seek = (name: string, n = 2, m = 0.9, tune?: Tune) =>
  make(name, { anim: "conjura", wind: 0.75, act: 0.2, rest: 0.6, min: 2, max: 13, cd: 9, fx: [[0, { k: "bolts", n, fan: 0.9, spd: 6.5, m, homing: 2.1, size: 1.5 }]] }, tune);

export const nova = (name: string, n = 10, m = 0.85, tune?: Tune) =>
  make(name, { anim: "conjura", wind: 0.8, act: 0.2, rest: 0.7, min: 0, max: 7, cd: 9, fx: [[0, { k: "radial", n, spd: 7, m }]] }, tune);

export const wave = (name: string, r = 6, m = 1.3, tune?: Tune) =>
  make(name, { anim: "pancada", wind: 0.8, act: 0.5, rest: 0.8, min: 0, max: r * 0.8, cd: 9, fx: [[0, { k: "wave", r, m }]] }, tune);

export const erupt = (name: string, len = 8, m = 1.3, tune?: Tune) =>
  make(name, { anim: "crava", wind: 0.7, act: 0.5, rest: 0.6, min: 1, max: len, cd: 8, fx: [[0, { k: "erupt", len, n: Math.round(len / 1.4), r: 0.95, m }]] }, tune);

export const rain = (name: string, n = 5, m = 1.2, tune?: Tune) =>
  make(name, { anim: "conjura", wind: 0.6, act: 0.7, rest: 0.5, min: 1.5, max: 13, cd: 11, fx: [[0.4, { k: "rain", n, area: 3.6, r: 1.35, m, gap: 0.18 }]] }, tune);

export const pool = (name: string, r = 1.9, m = 0.35, tune?: Tune) =>
  make(name, { anim: "cospe", wind: 0.7, act: 0.2, rest: 0.5, min: 1, max: 9, cd: 9, fx: [[0.1, { k: "pool", r, dur: 4.5, m, at: "alvo" }]] }, tune);

export const breath = (name: string, r = 4.6, m = 0.5, tune?: Tune) =>
  make(name, { anim: "sopro", wind: 0.8, act: 1.2, rest: 0.8, min: 0, max: r, cd: 9, fx: [[0, { k: "breath", r, arc: 0.85, dur: 1.2, m, sweep: 0.7 }]] }, tune);

export const beam = (name: string, len = 11, m = 0.8, tune?: Tune) =>
  make(name, { anim: "feixe", wind: 1, act: 1, rest: 0.8, min: 1, max: len, cd: 11, fx: [[0, { k: "beam", len, w: 0.9, dur: 1, m, sweep: 0.5 }]] }, tune);

export const snare = (name: string, r = 1.7, m = 0.7, tune?: Tune) =>
  make(name, { anim: "conjura", wind: 0.85, act: 0.2, rest: 0.4, min: 1, max: 9, cd: 11, fx: [[0, { k: "disc", r, m, at: "alvo", hold: 1.5 }]] }, tune);

export const spin = (name: string, r = 2.3, m = 0.75, tune?: Tune) =>
  make(
    name,
    {
      anim: "giro", wind: 0.6, act: 1.3, rest: 0.9, min: 0, max: 4, cd: 9,
      fx: [
        [0, { k: "dash", d: 5, t: 1.25, m: 0, w: 0 }],
        [0, { k: "disc", r, m, at: "corpo" }],
        [0.45, { k: "disc", r, m, at: "corpo" }],
        [0.9, { k: "disc", r, m, at: "corpo" }],
      ],
    },
    tune,
  );

export const flurry = (name: string, m = 0.8, tune?: Tune) =>
  make(
    name,
    {
      anim: "corteD", wind: 0.45, act: 0.95, rest: 0.8, min: 0, max: 2.8, cd: 7,
      fx: [
        [0, { k: "cone", r: 2.3, arc: 1.7, m }],
        [0.42, { k: "cone", r: 2.3, arc: 1.7, m }],
        [0.9, { k: "cone", r: 2.7, arc: 1.2, m: m * 1.6 }],
      ],
      then: [[0.15, "corteE"], [0.55, "cutelo"]],
    },
    tune,
  );

export const blink = (name: string, m = 1.5, tune?: Tune) =>
  make(
    name,
    { anim: "some", wind: 0.4, act: 0.75, rest: 0.6, min: 2, max: 11, cd: 8, fx: [[0, { k: "blink" }], [0.62, { k: "cone", r: 2.3, arc: 1.8, m, tell: true }]], then: [[0.05, "corteD"]] },
    tune,
  );

export const burrow = (name: string, r = 2, m = 1.7, tune?: Tune) =>
  make(name, { anim: "mergulha", wind: 0.6, act: 1.7, rest: 0.8, min: 2, max: 12, cd: 10, fx: [[0, { k: "burrow", t: 1.6, r, m }]] }, tune);

export const dive = (name: string, r = 1.9, m = 1.6, tune?: Tune) =>
  make(name, { anim: "rasante", wind: 0.6, act: 1.25, rest: 0.8, min: 2, max: 11, cd: 8, fx: [[0, { k: "soar", h: 4, t: 0.7 }], [0.6, { k: "leap", t: 0.6, r, m, max: 11, h: 1 }]] }, tune);

export const gale = (name: string, m = 0.9, tune?: Tune) =>
  make(name, { anim: "asas", wind: 0.6, act: 0.5, rest: 0.6, min: 1, max: 8, cd: 8, fx: [[0, { k: "line", len: 8, w: 2.4, m }], [0.35, { k: "line", len: 8, w: 2.4, m }]] }, tune);

export const summon = (name: string, kind: string, n = 2, tune?: Tune) =>
  make(name, { anim: "urro", wind: 0.9, act: 0.3, rest: 0.5, min: 0, max: 14, cd: 22, fx: [[0, { k: "summon", kind, n }]] }, tune);

export const mend = (name: string, f = 0.22, tune?: Tune) =>
  make(name, { anim: "conjura", wind: 1.2, act: 0.2, rest: 0.6, min: 0, max: 14, cd: 18, below: 0.6, fx: [[0, { k: "heal", f }]] }, tune);

export const ward = (name: string, tune?: Tune) =>
  make(name, { anim: "guarda", wind: 0.5, act: 0.3, rest: 0.2, min: 0, max: 14, cd: 16, below: 0.8, fx: [[0, { k: "ward", t: 5, dr: 0.55 }]] }, tune);

export const rage = (name: string, tune?: Tune) =>
  make(name, { anim: "urro", wind: 0.8, act: 0.3, rest: 0.2, min: 0, max: 14, cd: 20, below: 0.75, fx: [[0, { k: "rage", t: 8 }]] }, tune);
