import type { Rank } from "../bestiary";
import type { CoreBiomeId } from "../content";
export type MonsterKind = string;
type MonsterDef = {
  kind: string;
  name: string;
  hp: number;
  dmg: number;
  range: number;
  color: number;
  accent: number;
  scale: number;
  speed: number;
  aggro: number;
  xp: number;
  ranged: boolean;
};
function regional(
  kind: MonsterKind,
  name: string,
  hp: number,
  dmg: number,
  range: number,
  color: number,
  accent: number,
  scale = 1,
): MonsterDef {
  return {
    kind,
    name,
    hp,
    dmg,
    range,
    color,
    accent,
    scale,
    speed: 3.1,
    aggro: 10,
    xp: hp >= 250 ? 110 : 24,
    ranged: false,
  };
}

export const MONSTERS: Record<MonsterKind, MonsterDef> = {
  besouro: regional("besouro", "Besouro de Casca", 54, 10, 6, 0x365447, 0xce943a),
  ra: regional("ra", "Rã de Breu", 55, 11, 5, 0x36404b, 0xaac355),
  arraia: regional("arraia", "Arraia de Areia", 75, 11, 6, 0xbb7642, 0xf3d59c),
  cabra: regional("cabra", "Cabra de Geada", 82, 12, 6, 0xc8dbdd, 0x6bc8ed),
  vigia: regional("vigia", "Vigia Oco", 74, 13, 5, 0x3a304d, 0xbe8aff),
  novico: regional("novico", "Noviço do Sino", 86, 12, 2.9, 0xd7cba9, 0xffbd46),
  caramujo: regional("caramujo", "Caramujo de Brasa", 112, 14, 7, 0x483431, 0xf96628),
  galhardo: regional(
    "galhardo",
    "Galhardo, o Cervo das Cercas",
    270,
    16,
    8,
    0x704132,
    0xe0bd74,
    1.3,
  ),
  avo: regional("avo", "Avó do Brejo", 330, 18, 7, 0x324c36, 0xabc54e, 1.65),
  oleiro: regional("oleiro", "O Oleiro Cego", 370, 20, 9, 0x9c5232, 0xffae72, 1.35),
  viuvaLago: regional("viuvaLago", "A Viúva do Lago", 395, 21, 8, 0x6b9fc6, 0xb4faff, 1.32),
  colecionador: regional(
    "colecionador",
    "O Colecionador de Passos",
    400,
    22,
    8,
    0x433357,
    0xdb94ff,
    1.4,
  ),
  sacristao: regional("sacristao", "Sacristão de Mármore", 440, 22, 3.6, 0xeae2cd, 0xe7af48, 1.42),
  fornalha: regional(
    "fornalha",
    "Fornalha, o Dragão de Basalto",
    550,
    25,
    10,
    0x332d32,
    0xff6324,
    1.68,
  ),
};
export type Point = { x: number; z: number };
export type Position = Point & { y: number };
export type Source = { id: number; kind: MonsterKind; name: string; rank: Rank; move: string };
export function sourceOf(m: Omit<Source, "move">, move: string): Source {
  return { id: m.id, kind: m.kind, rank: m.rank, name: m.name, move };
}
export function refuge(p: Position, camp: Position) {
  return Math.abs(p.y - camp.y) < 6 && distance(p, camp) <= 8;
}
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const facing = (a: Point, b: Point) => Math.atan2(a.x - b.x, a.z - b.z);
export function offset(a: Point, yaw: number, d: number) {
  return { x: a.x - Math.sin(yaw) * d, z: a.z - Math.cos(yaw) * d };
}
export const capacity = (level: number) => 6 + Math.min(4, Math.floor(level / 2));
export const hunts = {
  floresta: {
    kind: "galhardo",
    lesson: "besouro",
    phase: 0.5,
    reward: "Galhada Partida",
    effect: "Destaca trilhas de animais na fogueira.",
  },
  pantano: {
    kind: "avo",
    lesson: "ra",
    phase: 0.5,
    reward: "Semente de Junco",
    effect: "Constrói uma passarela de três blocos sobre a lama.",
  },
  deserto: {
    kind: "oleiro",
    lesson: "arraia",
    phase: 0.45,
    reward: "Molde de Barro",
    effect: "Ergue uma cobertura de argila na construção.",
  },
  gelo: {
    kind: "viuvaLago",
    lesson: "cabra",
    phase: 0.6,
    reward: "Agulha Fria",
    effect: "Crava um apoio no gelo.",
  },
  trevas: {
    kind: "colecionador",
    lesson: "vigia",
    phase: 0.5,
    reward: "Lanterna de Fuligem",
    effect: "Ilumina os rastros dos rivais nas Trevas.",
  },
  sagrado: {
    kind: "sacristao",
    lesson: "novico",
    phase: 0.55,
    reward: "Badalo Oco",
    effect: "Instale na fogueira e treine sem dano.",
  },
  vulcao: {
    kind: "fornalha",
    lesson: "caramujo",
    phase: 0.5,
    reward: "Coração de Escória",
    effect: "Cria um bloco que absorve um sopro.",
  },
} as const;
export const regions = Object.keys(hunts) as CoreBiomeId[];
export const wolf = (kind: MonsterKind) => kind === "lobo" || kind === "loboDemon";
export type HuntBoss = (typeof hunts)[CoreBiomeId]["kind"];
const rituals: Record<HuntBoss, string> = {
  galhardo: "Raízes em leque · entre pelos vãos",
  avo: "Brejo fechado · saia pelo vão",
  oleiro: "Fileiras de barro · cruze a brecha",
  viuvaLago: "Gelo cruzado · saia do X",
  colecionador: "Pegadas ocas · abandone o rastro",
  sacristao: "Cruz do altar · fuja na diagonal",
  fornalha: "Chuva de brasas · siga a espiral",
};

export type Move =
  | "salvo"
  | "cut"
  | "thrust"
  | "wave"
  | "shot"
  | "bite"
  | "jump"
  | "charge"
  | "pool"
  | "ridge"
  | "frost"
  | "blink"
  | "fire"
  | "spear"
  | "shadow"
  | "claw"
  | "sweep"
  | "swamp"
  | "strike";
export type Plan = {
  move: Move;
  label: string;
  wind: number;
  lock: number;
  active: number;
  recover: number;
  range: number;
  width: number;
  echo: number;
};
export function plan(
  kind: MonsterKind,
  rank: Rank,
  turn: number,
  phase: number,
  _magma = false,
): Plan {
  const d = MONSTERS[kind];
  const attack = (
    move: Move,
    label: string,
    wind: number,
    lock: number,
    active: number,
    recover: number,
    range = d.range,
    width = 0.7,
    echo = 0,
  ) => ({ move, label, wind, lock, active, recover, range, width, echo });
  // Depois dos dois sinos, a primeira ação é o ritual exclusivo do chefe.
  const ritual = rituals[kind as HuntBoss];
  if (phase === 2 && turn % 4 === 3 && ritual)
    return attack("salvo", ritual, 1.06, 0.34, 1.36, 0.98, 15);
  if (turn % 2 === 1) {
    switch (kind) {
      case "galhardo":
        return attack("wave", "Casco trovejante · pule a onda", 0.9, 0.36, 1.04, 0.9, 10);
      case "avo":
        return attack("bite", "Mandíbula · contorne a cabeça", 0.78, 0.24, 0.21, 0.92, 3.4, 164);
      case "oleiro":
        return attack("ridge", "Crista de barro · flanqueie", 0.91, 0.25, 0.23, 0.97, 9);
      case "viuvaLago":
        return attack("frost", "Fenda do lago · saia da linha", 0.83, 0.28, 0.25, 0.97, 12, 1.12);
      case "colecionador":
        return attack("blink", "Passo vazio · saia do arco", 0.92, 0.24, 0.19, 0.95, 9);
      case "fornalha":
        return attack("sweep", "Cauda de basalto · pule", 0.93, 0.26, 0.23, 1.07, 5.7, 240);
    }
  }
  switch (kind) {
    case "sacristao":
      if (turn % (phase === 2 ? 4 : 3) === 1)
        return attack("thrust", "Estocada do altar · saia de lado", 1.1, 0.73, 0.27, 1.25, 5);
      if (turn % (phase === 2 ? 4 : 3) === 2)
        return attack("wave", "Piso rachado · pule a onda", 0.95, 0, 0.78, 1.4, 7);
      return attack(
        "cut",
        phase === 2 ? "Dois sinos · corte e eco" : "Corte do sino · saia do arco",
        0.85,
        0.6,
        0.12,
        phase === 2 ? 1.1 : 1,
        3.6,
        130,
        phase === 2 ? 0.95 : 0,
      );
    case "novico":
      return attack("cut", "Dois sinos · corte e eco", 0.86, 0.54, 0.12, 1.15, 2.9, 105, 0.95);
    case "besouro":
    case "galhardo":
      return attack(
        "charge",
        "Investida · desvie junto ao tronco",
        kind === "besouro" ? 0.7 : 1,
        kind === "besouro" ? 0.47 : 0.67,
        0.66,
        0.63,
        kind === "besouro" ? 9 : 14,
        0.86,
      );
    case "ra":
      return attack("pool", "Três bolhas · saia da poça", 0.9, 0.22, 0.15, 1.23, 1.58);
    case "avo":
      return attack(
        "swamp",
        phase === 2 ? "Mordida · saia das bolhas" : "Mordida · atraia à margem",
        1.13,
        0.29,
        0.16,
        0.81,
        1.85,
      );
    case "arraia":
      return attack("ridge", "Crista de areia · cruze de lado", 0.89, 0.18, 0.16, 1.15, 6);
    case "cabra":
      return attack("frost", "Dois cascos · saia da trilha", 1.14, 0.54, 0.19, 1.09, 6);
    case "vigia":
      return attack("blink", "Pegadas · desvie ao acender", 1, 0.23, 0.18, 1.12, 5);
    case "caramujo":
    case "fornalha":
      return attack("fire", "Sopro · procure cobertura", 1.06, 0.61, 1.4, 1.59, d.range, 0.88);
    case "oleiro":
      return attack(
        "spear",
        phase === 2 ? "Lança · evite argila rachada" : "Lança · proteja-se na argila",
        1.33,
        0.81,
        0.12,
        1.2,
        10,
        0.53,
      );
    case "viuvaLago":
      return attack(
        "thrust",
        phase === 2 ? "Lança e lascas · não volte" : "Lança de gelo · flanqueie",
        1.08,
        0.61,
        0.29,
        1.32,
        7,
        0.72,
        phase === 2 ? 1 : 0,
      );
    case "colecionador":
      return attack(
        "shadow",
        phase === 2 ? "Rastro inverso · mão acesa" : "Sombra · abandone o rastro",
        1,
        0,
        3,
        1.28,
        8,
      );
    default:
      throw new Error("Unknown hunt opponent: " + kind);
  }
}
export type Stage = "preparar" | "travar" | "impacto" | "eco" | "repetir" | "recuperar" | "fim";
export function stage(a: Plan, t: number): Stage {
  const u = t + 1e-8;
  if (u < a.lock) return "preparar";
  if (u < a.wind) return "travar";
  if (u < a.wind + a.active) return "impacto";
  if (a.echo && u < a.wind + a.echo) return "eco";
  if (a.echo && u < a.wind + a.echo + a.active) return "repetir";
  return u < a.wind + a.echo + a.active + a.recover ? "recuperar" : "fim";
}
export function inArc(origin: Point, yaw: number, target: Point, reach: number, degrees: number) {
  const d = distance(origin, target);
  return (
    d <= reach &&
    (d < 0.001 || Math.cos(facing(origin, target) - yaw) >= Math.cos((degrees * Math.PI) / 360))
  );
}
export function inLine(origin: Point, yaw: number, target: Point, reach: number, width: number) {
  const x = target.x - origin.x,
    z = target.z - origin.z;
  const forward = -x * Math.sin(yaw) - z * Math.cos(yaw);
  return (
    forward >= 0 && forward <= reach && Math.abs(x * Math.cos(yaw) - z * Math.sin(yaw)) <= width
  );
}
