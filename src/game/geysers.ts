import { lineOfSight } from "@/game/monster-mind";
import { M } from "@/game/blocks";
import { h32 } from "@/game/noise";
import { cellKey, MAX_Y, type World } from "@/game/world";
import type { Bursts } from "@/game/atmosphere";
import type { Mob } from "@/game/horde";

const SALT = -904_011_478;
const TILE = 10;
const RANGE = 12;
const TICKS = 20;
const PERIOD = 240;
export const NAUSEA_SECONDS = 80 / TICKS;

type Point = { x: number; y: number; z: number };
type Effects = {
  bursts: Pick<Bursts, "emit">;
  blocked: (x: number, y: number, z: number) => boolean;
  sound: (phase: "repouso" | "aviso" | "erupcao") => void;
  warn: () => void;
  inhale: (mob: Mob | null, lift: number) => void;
};

/** O jogo anda em passos fixos menores que meio segundo. A pausa congela t. */
export function sulfurTick(t: number, dt: number) {
  const now = Math.floor(t * TICKS / 10 + 1e-8);
  return now > Math.floor((t - dt) * TICKS / 10 + 1e-8) ? now * 10 : null;
}

/** Uma candidata por quadrado, com uma margem entre colunas de gás vizinhas.
 * Só consulta colunas que a simulação já carregou. A superfície é relida para
 * que cobrir, inundar ou remover a saída tenha efeito no próximo pulso. */
export function sulfurPass(tick: number, w: World, hero: Point, mobs: readonly Mob[], fx: Effects) {
  if (tick % 10 !== 0) return;
  const walls = { solid: (x: number, y: number, z: number) => !w.has(x, z) || w.solid(x, y, z) };
  let loud = 0;
  let warn = false;
  for (let i = Math.floor((hero.x - RANGE) / TILE); i <= Math.floor((hero.x + RANGE) / TILE); i++) {
    for (let j = Math.floor((hero.z - RANGE) / TILE); j <= Math.floor((hero.z + RANGE) / TILE); j++) {
      const key = h32(i, j, w.seed ^ SALT);
      const x = TILE * i + 2 + key % 6;
      const z = TILE * j + 2 + (key >>> 8) % 6;
      if (!w.has(x, z) || w.biomeId(x, z) !== "vulcao") continue;
      const y = w.groundColumn(x, z);
      const d = Math.hypot(hero.x - x - 0.5, hero.y - y, hero.z - z - 0.5);
      if (d > RANGE) continue;
      const floor = w.cell(x, y - 1, z);
      if ((floor !== M.ASH && floor !== M.MAGMA) || w.placed.has(cellKey(x, y - 1, z)) ||
          w.guarded(x, z) || fx.blocked(x, y, z) || w.isWater(x, y, z)) continue;
      let room = 0;
      while (room < 6 && y + room < MAX_Y && !w.solid(x, y + room, z)) room++;
      if (room < 2) continue;

      // Oito segundos de repouso, dois de aviso e dois de erupção.
      const phase = (tick + ((key >>> 16) % 6) * 40) % PERIOD;
      const warning = phase >= 160 && phase < 200;
      const erupting = phase >= 200;
      if (tick % 20 === 0) {
        fx.bursts.emit(x + 0.5, y + 0.1, z + 0.5, {
          color: erupting ? 0xffec88 : warning ? 0xd7ef59 : 0xcac48b,
          n: erupting ? 21 : warning ? 10 : 3, spread: 0.33,
          size: erupting ? 0.4 : warning ? 0.3 : 0.16,
          speed: warning ? 1.4 : 0.55, up: Math.min(erupting ? 10 : warning ? 3 : 1.4, (room - 0.5) * 2.2),
          life: 1.2,
        });
      }
      if (!warning && !erupting && (d >= 4 || tick % 40 !== 0)) continue;
      const source = { x: x + 0.5, y: y + 0.5, z: z + 0.5 };
      if (d < 8 && tick % 40 === 0 && lineOfSight(walls, source, { x: hero.x, y: hero.y + 1, z: hero.z })) {
        loud = Math.max(loud, erupting ? 3 : warning ? 2 : 1);
        if (d < 4 && phase === 160) warn = true;
      }
      if (!warning && !erupting) continue;

      function gas(target: Point, m: Mob | null) {
        const feet = target.y + (m?.alt ?? 0);
        const distance = Math.hypot(target.x - x - 0.5, target.z - z - 0.5);
        if (distance > 1.8 || feet < y - 0.4 || feet >= y + Math.min(room, erupting ? 3.5 : 1.5)) return;
        const tx = Math.floor(target.x), ty = Math.floor(feet), tz = Math.floor(target.z);
        if (!w.has(tx, tz) || w.guarded(tx, tz) || w.isWater(tx, ty, tz) || fx.blocked(tx, ty, tz)) return;
        // Uma divisória entre o jato e os pés também barra a nuvem.
        if (!lineOfSight(walls, source, { x: target.x, y: feet + 0.5, z: target.z })) return;
        let lift = 0;
        if (phase === 200 && distance <= 1.15) {
          const head = feet + (m ? m.crown * m.scale : 1.9);
          let ceil = Math.floor(head);
          while (ceil < MAX_Y && ceil < head + 2.5 && !w.solid(tx, ceil, tz)) ceil++;
          if (ceil - head >= 0.2) lift = Math.min(2.2, ceil - head - 0.1);
        }
        fx.inhale(m, lift);
      }
      gas(hero, null);
      // A população local é limitada a dez selvagens e aos aliados próximos.
      for (const m of mobs) {
        if (m.alive && !m.boss && !m.ghost && !m.under && !m.shift && !m.asleep) gas(m, m);
      }
    }
  }
  // Evita sobrepor efeitos quando mais de uma saída está ao alcance.
  if (warn) fx.warn();
  if (loud) fx.sound(loud === 3 ? "erupcao" : loud === 2 ? "aviso" : "repouso");
}
