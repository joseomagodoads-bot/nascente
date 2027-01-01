import { Zs } from "./zone-shape.ts";
import type { Move, Element } from "./moves";
import type { Anim } from "./monster-pose";

/** Tempos em segundos. Cada chefe tem uma abertura, uma saída e uma sequência de contatos própria. */
function rite(name: string, guide: string, anim: Anim, wind: number, cd: number, el: Element, color: number) {
  return { name, guide, anim, wind, cd, el, color };
}
export const BOSS_ULTIMATES = {
  bossFloresta: rite("Galhada do Mundo", "Passe entre os chifres e saia da raiz central", "chifrada", 1.65, 23, "terra", 0x43ff8a),
  bossPantano: rite("Três Estômagos", "Cruze as mordidas e deixe o centro", "boteA", 1.44, 21, "veneno", 0xb7ff29),
  bossDeserto: rite("Meridiano de Areia", "Contorne a sombra do obelisco", "ferrao", 1.8, 24, "terra", 0xffae33),
  bossGelo: rite("Guilhotina Boreal", "Passe por trás do machado e pule a onda", "cutelo", 1.94, 22, "gelo", 0x48c4ff),
  bossTrevas: rite("Costura da Noite", "Saia dos fios que fecham a ferida", "corteE", 1.5, 19, "sombra", 0xc230ff),
  bossSagrado: rite("Seis Asas do Juízo", "Passe entre os pares de penas", "asas", 1.72, 26, "luz", 0xffdf72),
  bossVulcao: rite("Caldeira do Núcleo", "Abandone o meteoro e salte os tremores", "sopro", 2.1, 25, "fogo", 0xff4222),
  secretoDragao: rite("Umbra Total", "Corra para a sombra clara da lua", "eclipse", 2.95, 28, "raio", 0x8072ff),
  secretoDemonio: rite("Mandíbula do Vazio", "Escape pelo canto da boca", "abraco", 1.64, 22, "sangue", 0xff2451),
  secretoGelo: rite("Prisma do Fim", "Fuja das faces antes da refração", "encara", 1.86, 24, "gelo", 0x48fff9),
  galhardo: rite("Salto da Cerca", "Salte os cascos e saia da trilha", "salto", 1.36, 18, "terra", 0xffb45f),
  avo: rite("Sifão do Brejo", "Saia do redemoinho pela margem seca", "cospe", 1.57, 20, "veneno", 0x8cee56),
  oleiro: rite("Torno Cego", "Troque de lado a cada pancada", "esmaga", 1.51, 17, "terra", 0xff834c),
  viuvaLago: rite("Véu da Afogada", "Atravesse o véu entre as ondas", "varrida", 1.82, 21, "gelo", 0x97e5ff),
  colecionador: rite("Dívida dos Passos", "Afaste-se dos dois extremos da corrente", "some", 1.47, 18, "sombra", 0xc092ff),
  sacristao: rite("Último Dobrar", "Pule o sino e procure o silêncio atrás dele", "pancada", 2.03, 23, "luz", 0xffbb39),
  fornalha: rite("Fole de Basalto", "Recue do sopro e fuja dos estilhaços", "cauda", 1.67, 20, "fogo", 0xff6832),
} as const;
export type RiteId = keyof typeof BOSS_ULTIMATES;
type Point = { x: number; z: number };
export type Arena = Point & { r: number };
export type Impact = Point & {
  shape: Zs; r: number; w: number; yaw: number; arc: number; delay: number;
  dur: number; multiplier: number; safe: Arena[] | null;
};

export function ultimateOf(kind: string): RiteId | undefined {
  return Object.hasOwn(BOSS_ULTIMATES, kind) ? kind as RiteId : undefined;
}

export function bossUltimate(kind: RiteId): Move {
  const { name, anim, wind, cd } = BOSS_ULTIMATES[kind];
  // A duração exata e as poses intermediárias vêm dos contatos calculados no início do golpe.
  return { name, anim, wind, cd, ultimate: true, act: 3, rest: 1.25, min: 0, max: 99, fx: [] };
}

const PI = Math.PI;
const dir = (a: Point, b: Point) => Math.atan2(a.x - b.x, a.z - b.z);
const walk = (p: Point, yaw: number, d: number) => ({ x: p.x - Math.sin(yaw) * d, z: p.z - Math.cos(yaw) * d });

/** O mapa é congelado antes do primeiro aviso. A IA jamais atualiza estes pontos durante a esquiva. */
export function choreograph(kind: RiteId, boss: Point, hero: Point, arena: Arena): Impact[] {
  const hits: Impact[] = [];
  const { wind } = BOSS_ULTIMATES[kind];
  const a = dir(boss, hero), side = a + PI / 2;
  const d = Math.hypot(hero.x - boss.x, hero.z - boss.z);
  const origin = { x: boss.x, z: boss.z }, aim = { x: hero.x, z: hero.z };
  function mark(shape: Zs, p: Point, r: number, at: number, multiplier: number, yaw = 0, w = 1, arc = 0, dur = 0.13, safe: Arena[] | null = null) {
    hits.push({ x: p.x, z: p.z, shape, r, w, yaw, arc, delay: wind + at, dur, multiplier, safe });
  }
  const line = (p: Point, yaw: number, len: number, w: number, at: number, m: number) => mark(Zs.Line, p, len, at, m, yaw, w);
  const disc = (p: Point, r: number, at: number, m: number) => mark(Zs.Disc, p, r, at, m);
  const arc = (p: Point, yaw: number, r: number, angle: number, at: number, m: number) => mark(Zs.Cone, p, r, at, m, yaw, 1, angle);
  const wave = (p: Point, r: number, at: number, duration: number, m: number) => mark(Zs.Ring, p, r, at, m, 0, 1, 0, duration);
  switch (kind) {
    case "bossFloresta": {
      const fork = walk(aim, a, -2.7);
      line(walk(aim, a, -8), a, 12, 2.6, 0, 3.2);
      for (const s of [-1, 1]) {
        line(fork, a + s * 0.81, 10, 1.7, 0.64, 2.5);
        for (let j = 1; j <= 3; j++) line(walk(fork, a + s * 0.81, j * 2.7), a - s * 0.1, 3.8, 1.24, 0.93 + j * 0.26, 1.8);
      }
      disc(fork, 4.8, 2.46, 4.15);
      break;
    }
    case "bossPantano":
      for (let i = 0; i < 3; i++) {
        const jaw = a + i * PI * 2 / 3;
        arc(walk(aim, jaw, -5), jaw, 8.4, 1.12, i * 0.86, 2.35 + i * 0.35);
      }
      disc(aim, 4.4, 2.82, 3.95);
      break;
    case "bossDeserto":
      for (let i = 0; i <= 6; i++) {
        const yaw = a + PI * i / 6;
        line(walk(aim, yaw, -10), yaw, 20, i === 6 ? 3.5 : 1.92, i * 0.47, i === 6 ? 4.2 : 2.36);
      }
      break;
    case "bossGelo":
      line(origin, a, Math.max(13, d + 5), 4.8, 0, 4.6);
      wave(aim, 16, 0.68, 1.65, 2.45);
      arc(origin, a + PI, 8, PI, 2.63, 3.35);
      break;
    case "bossTrevas":
      for (let i = -3; i <= 3; i++) {
        const yaw = side + (Math.abs(i) % 2 === 1 ? -0.56 : 0.56);
        line(walk(walk(aim, a, i * 2.3), yaw, -6), yaw, 12, 1.55, (i + 3) * 0.32, 2.2);
      }
      line(walk(aim, a, -10), a, 20, 3.6, 2.75, 4.55);
      break;
    case "bossSagrado":
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
        const yaw = a + s * i * 0.48;
        const base = walk(aim, side, s * 1.35);
        arc(walk(base, yaw, -5), yaw, 14, 0.66 + i * 0.1, i * 0.8 + (s > 0 ? 0.14 : 0), 3.08);
      }
      disc(origin, 6.2, 2.74, 4.1);
      break;
    case "bossVulcao":
      disc(aim, 5.8, 0, 5.05);
      wave(aim, 18, 0.3, 1.52, 2.1);
      wave(aim, 15, 1.33, 1.77, 2.25);
      for (let i = 0; i < 5; i++) disc(walk(aim, a + i * 2 * PI / 5, 7.3), 2.3, 2.64, 2.8);
      break;
    case "secretoDragao": {
      const inward = dir(aim, arena);
      const moon = walk(aim, inward, 5);
      mark(Zs.Doom, arena, arena.r, 0, 5.1, 0, 1, 0, 0.16, [{ ...moon, r: 2.8 }]);
      disc(moon, 3.4, 1.6, 3.5);
      break;
    }
    case "secretoDemonio":
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
        const jaw = walk(aim, side, (5 - i * 2.5) * s);
        line(walk(jaw, a, -7), a, 14, 2.56, i * 0.62, 3.15);
        if (i === 2) break;
      }
      for (let i = -2; i <= 2; i++) disc(walk(aim, a, i * 3.4), 2, 2.21 + Math.abs(i) * 0.19, 3.9);
      break;
    case "secretoGelo":
      for (let i = 0; i < 3; i++) {
        const v1 = walk(aim, a + i * 2 * PI / 3, 6), v2 = walk(aim, a + (i + 1) * 2 * PI / 3, 6);
        line(v1, dir(v1, v2), 6 * Math.sqrt(3), 2.06, i * 0.32, 2.6);
        line(v1, dir(v1, aim), 16, 1.9, 1.7 + i * 0.29, 3.5);
      }
      break;
    case "galhardo":
      wave(origin, Math.max(12, d + 3), 0, 1.2, 2.5);
      line(origin, a, d + 6, 2.3, 1.58, 3.7);
      disc(walk(aim, a, 3), 2.9, 2.03, 2.9);
      break;
    case "avo":
      for (let i = 0; i < 8; i++) disc(walk(aim, a + i * 0.88, 5 - i * 0.67), 1.75 + 0.12 * i, i * 0.31, 2.28 + 0.17 * i);
      break;
    case "oleiro":
      for (let i = 0; i < 3; i++) arc(walk(aim, a, -0.8), a + i * PI, 7.8 - i * 0.6, PI, i * 0.97, 2.45 + i * 0.5);
      break;
    case "viuvaLago":
      for (let i = 0; i < 5; i++) {
        const curtain = walk(aim, side, (i - 2) * 2.76);
        line(walk(curtain, a, -9), a, 18, 2.1, i * 0.44, 2.7);
      }
      line(walk(aim, side, -8), side, 16, 2.75, 2.49, 3.5);
      break;
    case "colecionador":
      disc(aim, 2.5, 0, 3.6);
      disc(origin, 3.1, 0.69, 2.5);
      line(walk(aim, a, 2), a + PI, d + 4, 2.8, 1.59, 3.7);
      break;
    case "sacristao":
      wave(aim, 13, 0, 1.5, 2.7);
      arc(aim, a, 11.5, PI * 1.46, 2, 3.9);
      break;
    case "fornalha":
      arc(origin, a, Math.max(10, d + 2), 1.04, 0, 3.4);
      for (let j = -2; j <= 2; j++) line(aim, a + j * 0.77, 8, 1.7, 1.27 + Math.abs(j) * 0.35, 2.8);
      break;
    default: { const impossible: never = kind; throw Error(impossible); }
  }
  return hits.sort((a, b) => a.delay - b.delay);
}
