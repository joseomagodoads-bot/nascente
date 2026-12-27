type Point = { x: number; z: number };
type Arena = Point & { r: number };

export function insideArena(body: Point, center: Point, limit: number) {
  const dx = body.x - center.x;
  const dz = body.z - center.z;
  const d = Math.hypot(dx, dz);
  if (d <= limit) return;
  body.x = center.x + (dx / d) * limit;
  body.z = center.z + (dz / d) * limit;
}

/** O aviso e as estacas compartilham exatamente os mesmos raios. */
export function eruptionAngle(i: number, count: number) {
  if (count > 5) return (i / count) * Math.PI * 2;
  return (i - (count - 1) / 2) * (count === 5 ? 0.4 : 0.42);
}

/** Primeiro testa a faixa que dá para alcançar andando, com folga para reagir.
 * Os demais abrigos ocupam pontos distintos da arena. Nunca dispara sem saída. */
export function bossShelters(
  arena: Arena,
  boss: Point & { scale: number },
  hero: Point,
  radius: number,
  count: number,
  seconds: number,
  rng = Math.random,
): Arena[] {
  const safe: Arena[] = [];
  const margin = arena.r - radius - 0.7;
  const canRun = Math.min(9, (seconds - 0.55) * 4);
  const start = rng() * Math.PI * 2;
  for (let i = 0; i < 96 && safe.length < count; i++) {
    const first = !safe.length;
    const a = start + i * 2.39996323;
    const d = first ? canRun * (1 - (i % 4) * 0.14) : margin * Math.sqrt(rng());
    const from = first ? hero : arena;
    const x = from.x + Math.sin(a) * d;
    const z = from.z + Math.cos(a) * d;
    if (Math.hypot(x - arena.x, z - arena.z) > margin) continue;
    if (Math.hypot(x - boss.x, z - boss.z) < radius + boss.scale * 0.65) continue;
    if (safe.some((other) => Math.hypot(other.x - x, other.z - z) < radius * 2.4)) continue;
    safe.push({ x, z, r: radius });
  }
  return safe;
}

type Marker = Point & { delay: number; r: number };

/** As coordenadas são fixadas uma vez. Os círculos têm a mesma duração no chão
 * e no teste de colisão. Cada desenho tem pausas para atravessar entre batidas. */
export function formation(
  kind: string,
  arena: Arena,
  target: Point,
  yaw: number,
  final: boolean,
): Marker[] {
  const marks: Marker[] = [];
  const base = { x: target.x, z: target.z };
  insideArena(base, arena, arena.r - 2);
  const extra = final ? 0.18 : 0;
  const put = (forward: number, side: number, beat: number, size = 1.35) => {
    const x = base.x - Math.sin(yaw) * forward + Math.cos(yaw) * side;
    const z = base.z - Math.cos(yaw) * forward - Math.sin(yaw) * side;
    if (Math.hypot(x - arena.x, z - arena.z) > arena.r - 0.55) return;
    marks.push({ x, z, r: size + extra, delay: 0.98 + beat });
  };
  const crown = (n: number, radius: number, turn: number, beat: number, step = 0) => {
    for (let i = 0; i < n; i++) {
      const a = turn + (Math.PI * 2 * i) / n;
      put(radius * Math.cos(a), radius * Math.sin(a), beat + i * step);
    }
  };
  switch (kind) {
    case "bossFloresta":
      // Duas galhadas se bifurcam em V. Caminhe na direção da raiz.
      put(0, 0, 0, 1.9);
      for (let i = 1; i <= 6; i++)
        for (const s of [-1, 1]) {
          put(i * 1.65, s * i * 1.45, i * 0.22);
          if (i % 2 === 0) put(i * 1.65 - 2, s * (i * 1.45 + 2), i * 0.22 + 0.28);
        }
      break;
    case "bossPantano":
      // Três mandíbulas fecham por fora, depois explodem no centro.
      for (let row = 0; row < 3; row++) crown(3, 8 - 2.45 * row, 0.32 * row, row * 0.41);
      put(0, 0, 1.32, 2.7);
      break;
    case "bossDeserto":
      for (let i = 0; i < 5; i++) crown(4, 2.6 + i * 1.9, i * 0.26, 0.23 * i);
      put(0, 0, 1.5, 2.25);
      break;
    case "bossGelo":
      // Duas fileiras quebram em sentidos opostos.
      for (let i = -5; i <= 5; i++) {
        put(0, i * 2.4, (i + 5) * 0.08);
        put(i * 2.4, 0, 0.9 + (5 - i) * 0.08);
      }
      break;
    case "bossTrevas":
      for (let i = -4; i <= 4; i++) {
        put(i * 1.85, i * 1.85, 0.06 * Math.abs(i));
        put(i * 1.85, -i * 1.85, 0.8 + 0.06 * Math.abs(i));
      }
      crown(8, 4.4, 0, 1.6);
      break;
    case "bossSagrado":
      put(0, 0, 0, 1.9);
      for (let i = 1; i <= 4; i++) crown(6, i * 2.65, i * 0.15, i * 0.38);
      break;
    case "bossVulcao":
      for (let i = -3; i <= 5; i++) {
        put(i * 2.4, 0, (i + 3) * 0.12, 1.6);
        for (const s of [-1, 1]) put(i * 2.4, s * 4.4, (i + 3) * 0.12 + 0.73);
      }
      break;
    case "secretoDragao":
      crown(12, 6, 0, 0, 0.08);
      crown(6, 3, Math.PI / 6, 1.2);
      put(0, 0, 1.85, 2.7);
      break;
    case "secretoDemonio":
      for (let i = -4; i <= 4; i++)
        for (const s of [-1, 1])
          put(i * 2.4, s * (5 - Math.abs(i) * 0.9), (4 - Math.abs(i)) * 0.23);
      put(0, 0, 1.65, 3.1);
      break;
    case "secretoGelo":
      for (let j = -1; j <= 1; j++)
        for (let i = -4; i <= 4; i++) if (i !== j) put(j * 3.5, i * 2.7, (j + 1) * 0.71, 1.42);
      put(0, 0, 2, 1.9);
      break;
  }
  return marks;
}
