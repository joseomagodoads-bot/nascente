/** O deslocamento no chão usa fx/fz unitários. Só o ataque gira no eixo vertical.
 * Em particular, mirar no zênite não acelera o projétil nem lança o jogador. */
type Point = { x: number; y: number; z: number };
type Body = Point & { alt: number; crown: number; scale: number };
type Direction = { fx: number; fz: number; pitch?: number };
export type AttackAim = Point & Direction & { pitch: number; dist: number; target?: number };

export const chestY = (m: Body) => m.y + m.alt + m.crown * m.scale * 0.5;

export function aimAt(
  p: Point,
  ray: Point,
  yaw: number,
  mob: (Body & { id: number }) | null,
): AttackAim {
  const x = mob ? mob.x - p.x : ray.x;
  const z = mob ? mob.z - p.z : ray.z;
  const h = Math.hypot(x, z);
  const y = mob ? chestY(mob) - (p.y + 1.1) : ray.y;
  return {
    fx: h > 1e-6 ? x / h : -Math.sin(yaw),
    fz: h > 1e-6 ? z / h : -Math.cos(yaw),
    pitch: Math.atan2(y, h),
    x: mob?.x ?? p.x,
    y: p.y + 1.1 + y,
    z: mob?.z ?? p.z,
    dist: mob ? h : Infinity,
    target: mob?.id,
  };
}

/** Distância da origem à superfície do corpo. Uma criatura voando não ocupa
 * a coluna inteira entre as asas e o chão. */
export function bodyDistance(from: Point, m: Body) {
  const foot = m.y + m.alt;
  const dy = Math.max(foot - from.y, from.y - foot - m.crown * m.scale, 0);
  const side = Math.max(0, Math.hypot(m.x - from.x, m.z - from.z) - m.scale * 0.35);
  return Math.hypot(dy, side);
}

/** Distância ao cilindro da criatura, medida no ponto do raio mais perto
 * do seu eixo vertical. Limitar a projeção à altura do corpo funciona até
 * para tiros perfeitamente verticais. A unidade de d é um bloco. */
function rayGap(c: Point, d: Point, m: Body, min: number, max: number) {
  const x = m.x - c.x,
    z = m.z - c.z;
  const foot = m.y + m.alt - c.y,
    height = m.crown * m.scale;
  const along = x * d.x + z * d.z;
  const h2 = d.x * d.x + d.z * d.z;
  const y =
    h2 < 1e-8 ? foot + height * 0.5 : Math.min(foot + height, Math.max(foot, (along * d.y) / h2));
  const t = Math.min(max, Math.max(min, along + y * d.y));
  const side = Math.max(0, Math.hypot(x - t * d.x, z - t * d.z) - 0.38 * m.scale);
  return Math.hypot(side, Math.max(foot - t * d.y, t * d.y - foot - height, 0));
}

/** A mira central tem prioridade sobre a assistência, mesmo com um alvo
 * mais próximo na borda. Não há seleção por mera proximidade do jogador. */
export function assistScore(
  camera: Point,
  ray: Point,
  p: Point,
  m: Body,
  range: number,
  touch: boolean,
) {
  const delta = { x: m.x - p.x, y: chestY(m) - p.y - 1.1, z: m.z - p.z };
  if (bodyDistance({ x: p.x, y: p.y + 1.1, z: p.z }, m) > range) return Infinity;
  if (delta.x * ray.x + delta.y * ray.y + delta.z * ray.z < -0.15) return Infinity;
  const depth =
    (m.x - camera.x) * ray.x + (chestY(m) - camera.y) * ray.y + (m.z - camera.z) * ray.z;
  if (depth < 0.2) return Infinity;
  const gap = rayGap(camera, ray, m, 0.2, Infinity);
  const margin = 0.19 + Math.min(12, depth) * (touch ? 0.055 : 0.033);
  if (gap > margin) return Infinity;
  return gap < 0.001 ? depth : 100 + gap / margin + depth * 0.002;
}

/** A orientação do leque é relativa ao braço, não ao plano horizontal.
 * Faz com que vários tiros em direção ao céu ainda se separem. */
export function facing(a: Direction, spread = 0) {
  const pitch = a.pitch ?? 0;
  const f = Math.cos(pitch) * Math.cos(spread);
  const s = Math.sin(spread);
  return { x: a.fx * f + a.fz * s, y: Math.sin(pitch) * Math.cos(spread), z: a.fz * f - a.fx * s };
}

export function beamHits(from: Point, d: Point, length: number, m: Body, radius = 0.66) {
  return rayGap(from, d, m, 0, length) <= radius;
}

/** Setor da lâmina no plano inclinado do gesto. Projeta primeiro a altura
 * útil da criatura, assim o corte pode atingir a perna de um gigante. */
export function inArc(p: Point, a: Direction, reach: number, dot: number, m: Body) {
  const x = m.x - p.x,
    z = m.z - p.z;
  const forward = x * a.fx + z * a.fz;
  const side = x * a.fz - z * a.fx;
  const pitch = a.pitch ?? 0;
  const sn = Math.sin(pitch),
    cs = Math.cos(pitch);
  const foot = m.y + m.alt - (p.y + 1.1);
  // A ponta pode acertar a base de um alvo alto mesmo que
  // o centro do corpo esteja fora do alcance.
  const far = (reach + 0.32 * m.scale) ** 2 - x * x - z * z;
  if (far < 0) return false;
  const limit = Math.sqrt(far);
  const low = Math.max(-limit, foot),
    high = Math.min(limit, foot + m.crown * m.scale);
  if (low > high) return false;
  const y = Math.max(low, Math.min(high, (forward * sn) / Math.max(0.001, cs)));
  const along = forward * cs + y * sn;
  const normal = y * cs - forward * sn;
  if (Math.abs(normal) > 0.32 + 0.2 * m.scale) return false;
  const d = Math.hypot(along, side);
  return dot <= -1 || (d < .08 ? along >= 0 : along >= d * dot);
}
