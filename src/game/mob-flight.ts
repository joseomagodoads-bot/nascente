import type { MonsterDef } from "./bestiary";
import type { Mob } from "./horde";
import { SKY_CEILING } from "./flight";
import { LIMIT, MIN_Y, type World } from "./world";

export type MobFlight = {
  home: number;
  floor: number;
  scan: number;
  cruise: number;
  avoid: number;
  targetY?: number;
  phase: "alto" | "rasante" | "pouso";
  time: number;
};

/** Grifos, demônios e dragões têm asas, mas o bestiário não lhes dava altura
 * de repouso. Os gigantes sem asas que flutuam só em certos golpes mantêm o roteiro. */
export function flightOf(def: MonsterDef, y: number): MobFlight | undefined {
  const look = def.look;
  const wings = look.wings || look.a === "dragao" || look.a === "ave" || look.a === "inseto";
  if (!wings && (!def.fly || look.boss)) return;
  const cruise = look.a === "dragao" ? 6.4 : wings ? 5.2 : 2.5 + (def.fly ?? 0);
  return {
    home: y, floor: y, scan: 0, cruise, avoid: 0,
    phase: "alto", time: def.shoots ? 1.5 : 0.55,
  };
}

type Space = Pick<World, "solid" | "floorY">;

/** Testa a coluna inteira que contém o corpo, incluindo as quinas da base.
 * 'y' são os pés reais, compartilhados por mira, projéteis e animação. */
export function flightRoom(w: Space, m: Mob, x: number, y: number, z: number) {
  if (Math.abs(x) >= LIMIT - 9 || Math.abs(z) >= LIMIT - 9 || y < MIN_Y || y > SKY_CEILING) return false;
  const r = Math.min(0.48, Math.max(0.22, m.scale * 0.34));
  const top = Math.floor(y + Math.max(0.7, m.crown * m.scale) - 0.001);
  for (let ix = Math.floor(x - r); ix <= Math.floor(x + r); ix++)
    for (let iz = Math.floor(z - r); iz <= Math.floor(z + r); iz++)
      for (let iy = Math.floor(y); iy <= top; iy++)
        if (w.solid(ix, iy, iz)) return false;
  return true;
}

/** Subpassos também para investidas e empurrões maiores que um bloco. */
export function flyAcross(w: Space, m: Mob, dx: number, dz: number) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.36));
  const y = m.y + m.alt;
  for (let i = 0; i < n; i++) {
    if (dx && flightRoom(w, m, m.x + dx / n, y, m.z)) m.x += dx / n;
    if (dz && flightRoom(w, m, m.x, y, m.z + dz / n)) m.z += dz / n;
  }
}

export function flyToY(w: Space, m: Mob, y: number) {
  const n = Math.max(1, Math.ceil(Math.abs(y - m.y) / 0.32));
  const step = (y - m.y) / n;
  for (let i = 0; i < n; i++) {
    if (!flightRoom(w, m, m.x, m.y + step, m.z)) return;
    m.y += step;
  }
}

/** Um ciclo conta tempo de manobra, sem descontar o tempo em que o golpe
 * trava o corpo. A janela de resposta só começa ao entrar no alcance físico. */
export function approach(f: MobFlight, m: Mob, targetY: number, distance: number, dt: number) {
  f.targetY = targetY;
  f.time -= dt;
  if (f.phase === "alto" && f.time <= 0) {
    f.phase = "rasante";
    f.time = 5;
  } else if (f.phase === "rasante" && distance < (m.boss ? 2.7 : 2) && Math.abs(m.y - targetY) < 0.95) {
    f.phase = "pouso";
    f.time = m.boss ? 1.25 : 1.6;
  } else if (f.phase !== "alto" && f.time <= 0) {
    f.phase = "alto";
    f.time = m.def.shoots ? 2.8 : 1.8;
  }
}

/** Os alvos de altura seguem o terreno devagar. A colisão efetiva é verificada
 * a cada passo, inclusive se o jogador abrir uma passagem ou construir um teto. */
export function steerHeight(w: Space, m: Mob, f: MobFlight, dt: number) {
  if (m.asleep || m.air || m.alt > 0.05) return;
  f.scan -= dt;
  if (f.scan <= 0) {
    f.scan = 0.18 + (m.id % 4) * 0.02;
    const ground = w.floorY(m.x, m.z, m.y - 0.001);
    // Atravessa o vão entre plataformas sem mergulhar atrás de um piso distante.
    f.floor = ground < f.home - 14 ? f.home : ground;
  }
  const low = m.stun > 0 || m.daze > 0;
  const hunting = f.targetY !== undefined;
  const cruise = f.cruise + 0.65 * Math.sin(m.age * 1.8 + m.id);
  let goal = f.floor + cruise;
  if (low) goal = f.floor + 0.08;
  else if (m.act) return; // a altura do golpe não muda depois do aviso
  else if (hunting) {
    const target = f.targetY!;
    const extra = f.phase === "alto" ? (target > f.floor + 2 ? 1.5 : cruise) : 0.18;
    goal = target + extra;
  }
  // Tenta passar por cima de uma borda. Embaixo de um beiral, baixa o corpo.
  if (f.avoid !== 0 && !low) {
    goal = m.y + Math.sign(f.avoid) * 2;
    f.avoid = Math.sign(f.avoid) * Math.max(0, Math.abs(f.avoid) - dt);
  }
  const speed = (low ? 10 : hunting ? (goal < m.y ? 14 : 11) : 5) * (m.slow > 0 ? 0.55 : 1);
  const delta = goal - m.y;
  const step = Math.sign(delta) * Math.min(speed * dt, Math.abs(delta) * Math.min(1, dt * 5));
  if (Math.abs(step) > 0.0001) flyToY(w, m, Math.min(SKY_CEILING, m.y + step));
}
