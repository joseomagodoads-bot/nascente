import { BOSS_ULTIMATES } from "./boss-ultimates.ts";
import type { BossRibbons } from "./boss-ribbons";
import type { Zone } from "./horde";
import { Zs } from "./zone-shape.ts";

type Marker = Pick<Zone, "rite" | "x" | "y" | "z" | "r" | "w" | "yaw" | "arc" | "delay" | "full" | "dur" | "live" | "shape" | "safe">;
const { PI, sin, cos, max, min, abs, sqrt } = Math;
const tau = PI * 2;
const clamp = (v: number) => max(0, min(1, v));

/**
 * A malha de luz usa o mesmo alcance, eixo e relógio da colisão. Nenhum objeto
 * Three é criado por quadro. O lote do chefe é reaproveitado após a esquiva.
 */
export function drawBossUltimate(pen: Pick<BossRibbons, "stroke" | "point">, q: Marker, rich: boolean) {
  if (!q.rite || q.dur < 0 || q.live >= q.dur) return;
  const horizon = q.shape === Zs.Doom || q.rite === "bossVulcao" && q.r > 5 ? q.full : min(q.full, 1.3);
  if (q.delay > horizon) return;
  const u = clamp(1 - q.delay / horizon);
  const strike = u ** 5;
  const t = q.live - q.delay;
  const alpha = min(1, u * 6) * (1 - 0.72 * q.live / q.dur);
  const color = BOSS_ULTIMATES[q.rite].color;
  const dx = -sin(q.yaw), dz = -cos(q.yaw);
  const r = q.shape === Zs.Ring ? max(0.3, q.r * 0.94 * q.live / q.dur) : q.r;
  const y = q.y + 0.14;
  // Coordenadas locais em metros. A ponta de uma arma e o fim da faixa coincidem.
  function pt(across: number, h: number, along: number, w: number) {
    pen.point(q.x + dx * along - dz * across, y + h, q.z + dz * along + dx * across, w);
  }
  function stroke(n: number, tint: number, opacity: number, sample: (v: number) => void) {
    pen.stroke(tint, opacity * alpha);
    const steps = rich ? n : max(3, Math.ceil(n * 0.58));
    for (let j = 0; j <= steps; j++) sample(j / steps);
  }
  function hoop(radius: number, h: number, w: number, tint: number, opacity = 0.9) {
    stroke(26, tint, opacity, v => pt(cos(v * tau) * radius, h, sin(v * tau) * radius, w));
  }
  const white = 0xfffae6;
  const n = rich ? 1 : 0;
  switch (q.rite) {
    case "bossFloresta": {
      if (q.shape === Zs.Disc) {
        for (let i = 0; i < 7; i++) stroke(15, i % 2 ? color : 0x77ffbd, 0.87, v => {
          const b = tau * i / 7 + 0.78 * v;
          const l = r * (0.95 - 0.39 * v * v);
          pt(l * sin(b), 5.2 * sin(1.9 * v) * u, l * cos(b), 0.39 * (1 - v));
        });
      } else {
        for (const s of [-1, 1]) {
          stroke(14, color, 0.96, v => pt(q.w * s * 0.32 * sin(v * 5), 0.23 + v * v * u * 2.7, r * v, (1 - v) * 0.32));
          for (let j = 1; j < 4; j++) stroke(5, 0xffd274, 0.86, v => {
            const p = j / 5;
            pt(q.w * s * (0.32 * sin(p * 5) + v * 0.47), 0.23 + (p * p * 2.7 + v * v * 2) * u, r * (p + v * 0.23), (1 - v) * 0.15);
          });
        }
      }
      break;
    }
    case "bossPantano": {
      if (q.shape === Zs.Disc) {
        for (let i = 0; i < 8; i++) stroke(11, color, 0.9, v => {
          const b = tau * (i + v * 0.8) / 8, l = r * (1 - sin(v * PI) * strike * 0.76);
          pt(l * sin(b), 0.12 + sin(v * PI) * 2.65, l * cos(b), 0.13);
        });
        break;
      }
      const gape = 5.5 * (1 - strike);
      for (const s of [-1, 1]) {
        stroke(26, color, 0.94, v => pt(q.arc * r * 0.45 * cos(v * PI), 0.38 + (s > 0 ? gape : 0), r * sin(v * PI), 0.23));
        for (let j = 1; j <= 7; j++) {
          const b = j * PI / 8;
          pen.stroke(0xf0ffac, 0.96 * alpha);
          pt(q.arc * r * 0.45 * cos(b), 0.38 + (s > 0 ? gape : 0), r * sin(b), 0.19);
          pt(q.arc * r * 0.37 * cos(b), 0.38 + (s > 0 ? gape : 0) - s * 1.4, r * sin(b) * 0.93, 0.016);
        }
      }
      break;
    }
    case "bossDeserto": {
      // Duas faces de cristal giram ao redor do eixo solar.
      for (const s of [-1, 1]) {
        stroke(16, color, 0.9, v => pt(s * q.w * sin(v * PI) * 0.5, 0.2 + 8 * sin(v * PI) ** 12 * (1 - strike), r * v, 0.23));
        stroke(18, 0x59f7ff, 0.85, v => pt(s * (v - 1) * cos(v * 3 + t * 4), v * 6 * u, r * 0.5 + s * (v - 1) * sin(v * 3 + t * 4), 0.11));
      }
      break;
    }
    case "bossGelo": {
      if (q.shape === Zs.Ring) {
        stroke(66, color, 0.88, v => pt(sin(v * tau) * r, 0.27 + abs(sin(v * PI * 22)) * 0.8, cos(v * tau) * r, 0.22));
      } else if (q.shape === Zs.Line) {
        // Gume de cristal, cabo e biséis.
        const h = 1.2 + 6 * (1 - strike);
        for (const s of [-1, 1]) for (let i = 0; i <= n + 1; i++) {
          stroke(25, i ? color : white, 0.94, v => pt(s * q.w * (0.12 + i * 0.15) * sin(v * PI), h + 1.6 * cos(2 * PI * v) + i * 0.35, r * v, 0.15 + i * 0.07));
        }
        stroke(15, 0x769aff, 1, v => pt(0, h + 1.5, r * v, 0.29));
      } else {
        for (let i = 0; i < 4; i++) stroke(23, color, 0.85, v => {
          const b = q.arc * (v - 0.5) + (1 - u) * 0.4;
          pt(r * sin(b), (i + 1) * 0.46 * sin(PI * v), r * cos(b), 0.21);
        });
      }
      break;
    }
    case "bossTrevas":
      for (const s of [-1, 1]) stroke(23, s > 0 ? color : 0xff288a, 0.94, v => {
        const b = v * 17 - t * 9;
        pt(s * sin(b) * q.w * (0.5 - 0.4 * strike), 0.97 + s * cos(b) * 0.81, r * v, 0.23 * sin(PI * v));
      });
      stroke(14, 0x291231, 0.93, v => pt(0, 0.87, r * v, 0.61 * u * sin(PI * v)));
      break;
    case "bossSagrado":
      // A nervura abre em bárbulas simétricas que tombam junto com a pena.
      if (q.shape === Zs.Disc) {
        for (let i = 0; i < 5; i++) hoop(r * (1 - i * 0.14), 0.48 + i * (1 - strike), 0.12, i % 2 ? white : color);
      } else {
        const h = 8 * (1 - strike);
        stroke(16, white, 0.9, v => pt(0, v * h + 0.35, r * v, 0.25 * (1 - v)));
        for (let j = 1; j <= 5 + n * 3; j++) for (const s of [-1, 1]) {
          const from = j * 0.71 / (5 + n * 3);
          stroke(7, color, 0.85, v => {
            const l = from + v * 0.25;
            pt(s * v * q.arc * r * 0.29 * sin(l * PI), 0.35 + l * h + 0.37 * sin(v * PI), r * l, 0.21 * (1 - v));
          });
        }
      }
      break;
    case "bossVulcao":
      if (q.shape === Zs.Ring) {
        hoop(r, 0.25, 0.5, color);
        hoop(r, 0.54, 0.2, 0xffcf42);
      } else {
        const h = 0.62 + 10 * (1 - u ** 3), radius = r * 0.71 * min(1, u * 2);
        for (let i = 0; i < (r > 5 ? 8 + n * 6 : 4); i++) stroke(r > 5 ? 29 : 16, i % 2 ? color : 0xffc330, 0.88, v => {
          const b = v * tau + t * 3, angle = i * 2.4 + u * 4 + cos(b);
          pt(sin(b) * radius * cos(angle), h + cos(b) * radius, sin(b) * radius * sin(angle), radius * 0.2);
        });
      }
      break;
    case "secretoDragao":
      if (q.shape === Zs.Doom && q.safe) {
        const moon = q.safe[0], h = 8.8 - strike * 7, size = 2 + 2 * u;
        for (let i = 0; i < 8 + 5 * n; i++) stroke(38, i % 2 ? color : 0xe9c5ff, 0.85, v => {
          const b = i * 2.4 + v * tau * 1.17 - t * 5.35, l = size * (0.67 + v * v);
          pt(l * cos(b), h + l * sin(b) * 0.46, l * sin(b), (1 - v) * 0.41);
        });
        for (let i = 1; i <= 7; i++) {
          const dz = (i - 4) * 0.21;
          hoop(size * sqrt(0.55 - dz * dz), h + size * dz, 0.62, 0x09041b, 1);
        }
        stroke(29, 0xfff3bd, 0.98, v => pen.point(moon.x + moon.r * sin(v * tau), y + 0.19, moon.z + moon.r * cos(v * tau), 0.19));
      } else {
        for (let i = 0; i < 6; i++) stroke(17, color, 0.86, v => pt(r * (1 - v) * sin(i + v * 6), v * u * 9, r * (1 - v) * cos(i + v * 6), 0.27));
      }
      break;
    case "secretoDemonio":
      for (let i = 0; i < (q.shape === Zs.Line ? 9 : 4); i++) {
        const spacing = q.shape === Zs.Line ? r / 9 : r / 4;
        const h = 0.21 + 4.1 * u ** 3, base = i * spacing;
        for (const s of [-1, 1]) stroke(5, s > 0 ? color : 0xff8c91, 0.92, v => {
          pt(s * (1 - v) ** 2 * 0.69 - v * v * 0.4, v * h, base + spacing * v * 0.36, 0.42 * (1 - v));
        });
      }
      break;
    case "secretoGelo":
      for (let i = 0; i < 5; i++) {
        const b = i * tau / 5 + t * 1.83;
        stroke(10, i % 2 ? 0x9987ff : color, 0.96, v => {
          const l = 1 - abs(2 * v - 1);
          pt(cos(b) * l, 1.29 + 4.1 * (1 - strike) + sin(b) * l, v * r, 0.17 * l);
        });
      }
      stroke(15, white, 1, v => pt(0, 1.29 + 4.1 * (1 - strike), v * r, u * 0.23));
      break;
    case "galhardo":
      if (q.shape === Zs.Ring) hoop(r, 0.2, 0.27, color);
      else for (let i = 0; i < 5; i++) for (const s of [-1, 1]) stroke(12, color, 0.87, v => {
        const b = v * 4.5 - 2.25;
        pt(s * 0.58 + 0.4 * sin(b), (1 - strike) * (0.5 + i * 0.43), (i + 0.5) * r / 5 + 0.55 * cos(b), 0.14);
      });
      break;
    case "avo":
      for (let i = 0; i < 4; i++) stroke(19, i % 2 ? color : 0x28f8bc, 0.87, v => {
        const b = v * tau, phi = i * PI / 4 + u * 3;
        pt(sin(b) * r * u * cos(phi), (1.15 + cos(b)) * u * r, sin(b) * r * u * sin(phi), 0.16);
      });
      break;
    case "oleiro":
      for (let i = 0; i <= 5; i++) stroke(20, i % 2 ? color : 0xebbc98, 0.78, v => {
        const b = q.arc * (v - 0.5);
        const l = r * (0.74 + 0.23 * cos(i * PI / 3));
        pt(l * sin(b), i * 0.55 * (1 - strike) + 0.31, l * cos(b), 0.19);
      });
      break;
    case "viuvaLago":
      for (let j = 0; j < 5; j++) stroke(20, j % 2 ? color : 0x728aff, 0.8, v => {
        pt(0.55 * sin(t * 6 + v * 19 + j * 0.31), 0.24 + j * (1.25 - strike) + 0.53 * sin(v * 13 + t * 4), r * v, 0.17);
      });
      break;
    case "colecionador":
      if (q.shape === Zs.Line) {
        for (let i = 0; i < 10; i++) stroke(13, i % 2 ? color : 0x8d6bff, 0.88, v => {
          const b = v * tau, phi = i * PI / 2 + t * 3;
          pt(cos(b) * cos(phi) * 0.54, 0.93 + cos(b) * sin(phi) * 0.54, (i + 0.5 + 0.74 * sin(b)) * r * 0.1, 0.16);
        });
      } else for (const s of [-1, 1]) stroke(28, color, 0.9, v => pt(r * cos(v * tau), 1.2 + s * sin(v * tau) * u, 0.08, 0.27));
      break;
    case "sacristao":
      if (q.shape === Zs.Ring && q.live > 0) hoop(r, 0.28, 0.54, color);
      else {
        const h = 0.4 + (1 - strike) * 3.4;
        for (let j = 0; j < 6; j++) hoop(0.5 + 2.36 * (1 - j / 6) ** 2, h + j * 0.57, 0.2, color);
        stroke(12, white, 0.98, v => pt(sin(t * 6) * (v - 1), h + 2.73 * v, 0, 0.18 + (1 - v) ** 6 * 0.5));
      }
      break;
    case "fornalha":
      for (let i = 0; i < 6; i++) stroke(16, i % 2 ? color : 0xffcc18, 0.9, v => {
        const w = q.shape === Zs.Line ? q.w * 0.41 : r * sin(q.arc * 0.5) * v;
        pt((i - 2.5) * w * 0.4, 0.48 + u * (1 + sin(v * 31 - t * 12 + i * 3)) * 1.28, r * v * u, 0.29 * (1 - v));
      });
      break;
  }
}
