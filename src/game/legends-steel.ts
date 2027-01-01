import type { ClassId } from "./classes";
import type { Legend, V } from "./legend-stage";
import {
  O,
  sides,
  PI,
  tau,
  sin,
  cos,
  min,
  max,
  abs,
  sat,
  ease,
  fade,
  add,
  mix,
  around,
  path,
  dist,
  byRange,
  pick,
  flare,
  chips,
  arc,
  faults,
  crescent,
  flashHit,
} from "./legend-art.ts";

export const STEEL: Partial<Record<ClassId, Legend>> = {
  guerreiro: {
    name: "Asas da Aurora",
    duration: 120,
    mobile: true,
    discharge: [0.84, 16],
    blurb: "Abra asas de luz por 2 minutos. A espada causa +200% de dano. Pule duas vezes para voar e ataque para lançar cortes de luz.",
    cast(s) {
      s.draw(0, 1.75, (g, u, t) => {
        const p = add(s.rider, 0, 1.36),
          k = fade(u);
        for (const j of sides) {
          for (let i = 0; i < 9; i++) {
            const a = i * 0.14,
              reach = 4.8 - i * 0.24;
            const root = add(p, 0.28 * j, 0.08);
            const end = add(p, j * (0.38 + reach * ease((t - 0.22 - a * 0.18) * 2.2)), (3.7 - i * 0.46) * ease(t * 2), -0.74 + i * 0.1);
            g.shard(root, end, 0.18, i % 2 ? 0xffc74a : 0xfffade, k * 0.86);
            g.line(root, end, 0.06, 0xffdd6b, k);
          }
        }
        if (t > 0.76) crescent(g, p, (t - 0.76) / 0.99, 1 + 7 * ease((t - 0.76) * 2), 0xffdf65, 0.24);
        flare(g, p, 3 * sin(u * PI), 0xffd251, k);
      });
      s.at(0.84, () => s.blast(s.rider, 9, 15.8, { st: "stun", t: 0.85 }));
      s.draw(0.84, 120, (g, u, t) => {
        for (let i = 0; i < 9; i++) {
          const q = (t * 0.55 + i / 9) % 1,
            p = around(s.rider, 2.4 * i + q * 0.4, 0.52 + q * 1.24, 1.55 - q * 1.5);
          g.shard(p, add(p, 0.13 * sin(i), 0.26, 0.09), 0.042, 0xffdb70, sin(q * PI) * fade(u, 0.994));
        }
      });
    },
  },
  berserker: {
    name: "Colosso da Falha",
    duration: 38,
    mobile: true,
    discharge: [0.69, 17],
    blurb:
      "Cresça e empunhe dois machados por 38 s. Ataque 80% mais rápido, regenere 3% de vida por segundo e faça o chão tremer a cada golpe.",
    cast(s) {
      s.draw(0, 1.85, (g, u, t) => {
        const p = s.rider;
        for (const j of sides) {
          const at = add(p, 1.9 * j, 3 * (1 - ease((t - 0.48) * 5)) + 0.19, 0.6);
          g.shard(add(p, 0.3 * j, 2), at, 0.18, 0x76282a, fade(u));
          g.shard(add(at, 0, 0.75, -0.85), add(at, 0, -0.1, 0.9), 0.52, 0xe2552d, fade(u));
          flare(g, at, 1.65, 0xff481f, fade(u));
          if (t > 0.68) faults(g, at, (t - 0.68) / 1.17, 0xff6321, 7, 5);
        }
      });
      s.at(0.69, () => s.blast(s.rider, 9, 16.4, { st: "stun", t: 1.2, up: 1.1 }));
      s.every(1, 1, 37, () => s.core.mend(0.03 * s.core.h.p.maxHp, false));
      s.draw(0.69, 38, (g, u, t) => {
        for (const j of sides)
          for (let i = 0; i < 6; i++) {
            const k = (i / 6 + t * 0.83) % 1,
              p = add(s.rider, j * (0.83 + 0.31 * sin(i)), 0.22 + 2.9 * k, cos(i) * 0.55);
            g.line(p, add(p, -0.08 * j, 0.25), 0.056, 0xff702a, sin(PI * k) * fade(u, 0.975));
          }
      });
    },
  },
  paladino: {
    name: "Sol de Vigília",
    duration: 17,
    mobile: true,
    discharge: [1.08, 21],
    blurb:
      "Sob uma cúpula que bloqueia ataques, um sol acompanha você. A cada clarão todos os inimigos visíveis em 16 blocos são atingidos.",
    cast(s) {
      const sun = (t: number) => add(s.rider, 0, 1 + 4.4 * ease(t * 0.96) + 0.16 * sin(t * 2), 1.9);
      s.draw(0, 17, (g, u, t) => {
        const p = sun(t),
          k = ease(t) * fade(u, 0.974),
          r = k * (1.04 + 0.1 * cos(((t - 1.08) * tau) / 0.88));
        g.orb(p, r, 0xffad25);
        g.glow(p, 2.75 * r, 0xffc245, 0.82);
        flare(g, p, 1.42 * r, 0xfff1a0, k);
        for (let i = 0; i < 16; i++) {
          const a = i * 2.4 + t * 0.33,
            h = 1 - i / 7.5;
          const q = around(p, a, r * Math.sqrt(max(0, 1 - h * h)), h * r);
          g.shard(q, mix(p, q, 1.46 + 0.27 * sin(i + t * 4)), 0.14, 0xffe88c, k);
        }
        const b = add(s.rider, 0, 1.12);
        for (let i = 0; i < 10; i++) {
          const a = (i * tau) / 10,
            x = around(b, a, 1.49),
            y = around(b, a + tau / 10, 1.49),
            tip = add(b, 0, 1.68);
          g.tri(x, y, tip, 0xffdb74, 0.14 * k);
          g.line(x, tip, 0.032, 0xffedac, 0.67 * k);
          g.tri(x, y, add(x, 0, -1.09), 0xffe89f, 0.19 * k);
          g.tri(add(x, 0, -1.09), y, add(y, 0, -1.09), 0xefbb61, 0.12 * k);
        }
      });
      s.every(1.08, 0.88, 18, (_, at) => {
        const targets = s.near(16).map((m) => ({ m, p: s.chest(m) }));
        for (const { m } of targets) s.hit(m, 1.33, { ranged: true });
        s.draw(at, at + 0.3, (g, u, t) => {
          const p = sun(t);
          for (const target of targets) {
            g.line(p, target.p, 0.14, 0xffa922, fade(u, 0.12));
            g.line(p, target.p, 0.045, 0xfff9dc, fade(u));
            flare(g, target.p, 0.83, 0xffc455, 1 - u);
          }
          flare(g, p, 2, 0xffe486, 1 - u);
        });
      });
    },
  },
  cavaleiroMorte: {
    name: "Cavalgada do Véu",
    duration: 66,
    mobile: true,
    discharge: [1.36, 18],
    blurb:
      "Arranque do chão uma espada espectral e monte um corcel alado por 66 s. Salte alto, voe, dispare rajadas e converta vítimas em espectros aliados.",
    cast(s) {
      const shades: { p: V; born: number }[] = [];
      s.draw(0.36, 2.36, (g, u, t) => {
        const base = add(s.rider, 0, 0.1, 0.76);
        faults(g, base, u, 0x3dffce, 5.8);
        for (let i = 0; i < 13; i++) {
          const k = sat((t - 0.43 - i * 0.023) * 1.39),
            p = around(base, i * 2.4, 4 * (1 - k), 2.83 * k ** 2);
          g.path([around(base, i * 2.4, 4), p, add(p, 0, 0.53 * k)], 0.087, 0x39f6be, fade(u));
          g.shard(p, add(p, 0, 0.67), 0.14, 0x4cacac, fade(u));
        }
      });
      s.at(1.36, () => s.blast(s.rider, 10, 15.1, { st: "curse", t: 6 }));
      s.onKill = (m) => {
        if (s.time < 1.3 || m.team !== "wild") return;
        if (shades.length >= 7) shades.shift();
        shades.push({ p: s.chest(m), born: s.time });
      };
      s.onMove = (dt) => {
        for (let i = shades.length - 1; i >= 0; i--) {
          const q = shades[i];
          if (s.time - q.born > 14) {
            shades.splice(i, 1);
            continue;
          }
          const target = byRange(s, 13, q.p)[0],
            end = target ? s.chest(target) : around(s.rider, i * 2.4 + s.time * 0.5, 2, 1.35);
          q.p = mix(q.p, end, min(1, (dt * 8) / max(0.25, dist(q.p, end))));
        }
      };
      s.every(1.75, 0.69, 93, (_, t) => {
        for (const q of shades.slice()) {
          const m = byRange(s, 2.6, q.p)[0];
          if (m) {
            flashHit(s, t, s.chest(m), 0x3affcf, 0.82);
            s.hit(m, 0.94, { st: "slow", t: 1.1 });
          }
        }
      });
      s.draw(1.3, 66, (g, u, t) => {
        for (const q of shades) {
          const p = add(q.p, 0, 0.27 + 0.13 * sin(t * 5)),
            k = fade((t - q.born) / 14) * fade(u, 0.99);
          g.orb(p, 0.26, 0x72ffc9, k * 0.78);
          g.glow(p, 0.77, 0x18efad, k);
          for (const j of sides) {
            g.shard(add(p, 0.24 * j, -0.15), add(p, 0.45 * j, -0.62, 0.26), 0.13, 0x7bffe2, k);
            g.orb(add(p, 0.11 * j, 0.03, 0.2), 0.058, 0x0c303e, k);
          }
          g.shard(p, add(p, 0.19 * sin(t * 6), -1, -0.31), 0.34, 0x3dae9f, k * 0.83);
        }
      });
    },
  },
  samurai: {
    name: "Horizonte sem Cor",
    duration: 3.46,
    discharge: [1.79, 24],
    blurb:
      "Um mundo de tinta perde a cor. Um único corte atinge a área, derruba árvores e nivela blocos naturais acima do plano da lâmina.",
    cast(s) {
      s.draw(0, 2.6, (g, u, t) => {
        const k = ease(t * 1.4) * fade(u, 0.64);
        const moon: V = [0, 4, 5];
        g.orb(moon, k * 2.5, 0x981f33, k * 0.86);
        g.glow(moon, 3.2, 0xff322a, k * 0.26);
        for (let i = 0; i < 18; i++) {
          const p = around(O, (tau * i) / 18, 9),
            q = around(O, (tau * (i + 1)) / 18, 9);
          g.tri(p, q, add(mix(p, q, 0.56), 0, (1 + 0.8 * cos(i * 26)) * k * 3.6), 0x242433, 0.91 * k);
          for (let j = 0; j < 3; j++) g.line(add(p, -1, 1 + j * 0.08), add(q, 1, 1 + j * 0.08), 0.035, 0xfffbee, k * 0.37);
        }
      });
      const at = add(s.origin, 0, 0.12);
      s.at(1.79, () => {
        const [fx, , fz] = s.forward;
        s.core.h.sliceTerrain?.(s.center[0] + at[2] * fx, s.center[1] + at[1], s.center[2] + at[2] * fz, 9);
        s.blast(at, 12, 23.7, { st: "bleed", t: 5, knock: 1.65 });
      });
      s.draw(1.62, 2.46, (g, u) => {
        const p = add(at, 0, 1.1),
          tip = add(p, 24 * ease(u * 3.4) - 12, 0.06, 3.4);
        g.line(add(p, -12, 0, 3.4), tip, 0.067, 0xffffff, fade(u, 0.56));
        flare(g, tip, 2.5, 0xff422c, fade(u));
        if (u > 0.18) crescent(g, p, (u - 0.18) / 0.82, 11 * ease((u - 0.18) * 5), 0xff324c, 0);
      });
      s.draw(1.79, 3.46, (g, u) => chips(g, at, u, 0x826855, 42, 10, 3.5));
    },
  },
  ninja: {
    name: "Pulso da Sombra",
    duration: 13.2,
    mobile: true,
    discharge: [1.06, 21],
    blurb:
      "Ative o selo da coxa com a faca e libere energia. Durante 12 s, atravesse o campo em sequência, com mira automática a cada golpe.",
    cast(s) {
      s.draw(0.14, 1.73, (g, u, t) => {
        const p = add(s.rider, 0.26, 0.61, 0.13);
        for (let i = 0; i < 14; i++) {
          const a = i * 2.4 + t * 2,
            r = t < 1 ? 4 * (1 - t) ** 2 : 9 * ease((t - 1) * 1.8);
          g.shard(around(p, a, r), around(p, a + 0.1, r * 0.59, 1.1 * sin(a)), 0.17, 0x8355ff, fade(u));
        }
        flare(g, p, 2.6, 0xbc77ff, fade(u));
      });
      let last = -1;
      s.every(1.06, 0.37, 32, (i, t) => {
        const list = byRange(s, 14),
          m = list.find((v) => v.id !== last) ?? list[0];
        if (!m) return;
        const a = add(s.rider, 0, 0.86),
          b = s.chest(m);
        s.core.h.blinkTo?.(m);
        last = m.id;
        s.hit(m, 0.84, { st: "stun", t: 0.22 });
        s.draw(t, t + 0.32, (g, u) => {
          const side = i % 2 ? 1 : -1;
          g.path([a, add(mix(a, b, 0.65), side * 0.66, 0.58), b], 0.125, 0x8649fe, fade(u, 0.14));
          g.line(add(b, -1, -side), add(b, 1, side), 0.095, 0xfdb5ff, 1 - u);
          for (let j = 0; j < 4; j++) {
            const p = mix(a, b, j * 0.25);
            g.shard(add(p, 0, -0.63), add(p, 0.15, 0.49), 0.28, 0x372055, (1 - u) * 0.68);
            g.orb(add(p, 0.15, 0.69), 0.18, 0x56307d, (1 - u) * 0.76);
          }
        });
      });
    },
  },
  ladino: {
    name: "Assalto às Sombras",
    duration: 9.25,
    discharge: [0.73, 18],
    blurb: "Roube a sombra de cada inimigo. Ataques contra os marcados acumulam lâminas que acertam pelas costas quando a sombra retorna.",
    cast(s) {
      const marks = new Map<number, number>();
      s.at(0.73, () => {
        for (const m of s.near(11, O)) {
          marks.set(m.id, 0);
          s.hit(m, 4.4, { st: "slow", t: 8 });
        }
      });
      s.onStrike = (m) => {
        if (marks.has(m.id)) marks.set(m.id, min(9, marks.get(m.id)! + 1));
      };
      s.draw(0.18, 8.65, (g, u, t) => {
        for (const m of s.near(18, O)) {
          if (t > 0.73 && !marks.has(m.id)) continue;
          const p = s.chest(m),
            base = add(s.pos(m), 0, 0.06);
          const shadow = add(base, 1.5 * sin(m.id), 0, 2.3);
          g.shard(base, shadow, 0.54, 0x191222, 0.84);
          for (let i = 0; i <= min(4, marks.get(m.id) ?? 0); i++) {
            const q = mix(add(shadow, (i - 1) * 0.46, 1 + 0.15 * sin(i + t * 5)), p, ease((t - 7.8) * 2.85));
            g.shard(q, mix(q, p, 0.48), 0.11, 0x9864ef, fade(u));
            g.line(q, add(q, 0, 0.25), 0.08, 0xf4b9ff, fade(u));
          }
        }
      });
      s.at(8.17, () => {
        for (const m of s.foes())
          if (marks.has(m.id)) {
            flashHit(s, 8.17, s.chest(m), 0xc492ff);
            s.hit(m, 13.3 + 1.7 * marks.get(m.id)!, { st: "bleed", t: 5 });
          }
      });
    },
  },
  monge: {
    name: "Respiração dos Cem Punhos",
    duration: 6.55,
    discharge: [1.12, 19],
    blurb:
      "Inspire para atrair a horda. Uma sequência acelerada de punhos de jade interrompe ataques antes da palma que lança todos para longe.",
    cast(s) {
      s.every(0.25, 0.15, 8, () => {
        for (const m of s.near(11, O)) s.pull(m, O, 1.2);
      });
      s.draw(0, 1.42, (g, u) => {
        for (let i = 0; i < 18; i++) {
          const a = i * 2.4,
            q = around(O, a, (1 - u) * 9, 0.82 + (i % 3));
          g.line(q, mix(q, O, 0.33), 0.09, 0x52ffd0, fade(u));
        }
      });
      for (let i = 0; i < 22; i++) {
        const at = 1.12 + 0.235 * i - 0.003 * i * i,
          j = i % 2 ? 1 : -1;
        const p = add(O, 3.85 * j, 0.68 + (i % 4) * 0.58, -1.5 + sin(i * 91));
        s.draw(at - 0.24, at + 0.22, (g, u) => {
          const fist = mix(p, [0, 1, 0], sin(u * PI));
          g.shard(p, fist, 0.44, 0x19b8a2, fade(u));
          for (let n = 0; n < 4; n++) g.shard(add(fist, 0, (n - 1) * 0.2), add(fist, -j * 0.39, (n - 1) * 0.21), 0.16, 0x9bf3c7, fade(u));
          g.glow(fist, 0.88, 0x48fec0, fade(u));
        });
        s.at(at, () => s.blast(O, 5.5, 0.53, { st: "stun", t: 0.18 }));
      }
      s.at(5.21, () => s.blast(O, 9, 8.6, { knock: 4, up: 1.2 }));
      s.draw(4.86, 6.48, (g, u) => {
        const q: V = [0, 1, 4 * ease((u - 0.2) * 2)];
        g.orb(q, 1.28 * ease(u * 5), 0x2cb698, fade(u) * 0.86);
        for (let i = -2; i <= 2; i++) g.shard(add(q, i * 0.41, 0.38), add(q, i * 0.76, 3.8 - abs(i) * 0.52), 0.36, 0xabffe5, fade(u));
        if (u > 0.2) chips(g, O, (u - 0.2) / 0.8, 0x7ae7aa, 21, 9);
      });
    },
  },
  lanceiro: {
    name: "Pesca do Leviatã",
    duration: 5.72,
    discharge: [1.31, 20],
    blurb: "Arpoe o alvo, puxe os vizinhos para a estaca e arremesse o grupo para cima. Uma mandíbula de dragão fecha na queda.",
    cast(s) {
      s.draw(0, 4.88, (g, u, t) => {
        const tail = add(s.origin, 0, 1.24),
          y = sin(sat((t - 1.83) / 2.17) * PI) * 4;
        const hook = mix(tail, add(O, 0, 0.7 + y), ease((t - 0.67) * 1.56));
        g.line(tail, hook, 0.095, 0xff9b21, fade(u));
        g.shard(add(hook, 0, 1.5, -1), hook, 0.29, 0xffd976, fade(u));
        if (t > 1.28) for (const m of s.near(8, O)) g.line(hook, s.chest(m), 0.04, 0xe88b38, fade(u));
        for (const j of sides) {
          const q = add(O, 0, 0.9 + (0.34 + 2.4 * (1 - ease((t - 3.56) * 2.28))) * j);
          g.shard(add(q, 0, 0, 5), add(q, 0, 0, -2.4), 0.9, 0x85392e, ease(t - 2.28) * fade(u));
          for (let i = 0; i < 8; i++)
            g.shard(
              add(q, 0.42 * cos(i * PI), 0, i * 0.61 - 1.8),
              add(q, 0, -0.87 * j, i * 0.61 - 1.54),
              0.21,
              0xffe297,
              ease(t - 2.28) * fade(u),
            );
        }
      });
      s.at(1.31, () => s.blast(O, 8, 4.2, { st: "stun", t: 1 }));
      s.every(1.36, 0.12, 9, () => {
        for (const m of s.near(9, O)) s.pull(m, O, 0.93);
      });
      s.at(2.12, () => s.blast(O, 6, 4.3, { up: 3.5 }));
      s.at(4.02, () => s.blast(O, 7, 10.3, { st: "bleed", t: 3 }));
      s.draw(4, 5.68, (g, u) => chips(g, O, u, 0xe39542, 23, 6, 4));
    },
  },
  duelista: {
    name: "Primeiro Sangue",
    duration: 10.8,
    mobile: true,
    discharge: [0.94, 22],
    blurb: "Desafie o adversário mais próximo. A cada investida dele você apara e devolve a estocada. Os demais ficam fora da guarda.",
    cast(s) {
      let foe = -1;
      s.at(0.94, () => {
        const m = byRange(s, 13)[0];
        if (m) {
          foe = m.id;
          s.hit(m, 5.8);
        }
      });
      s.onBlock = (m, incoming) => {
        if (m.id !== foe || incoming <= 0) return false;
        flashHit(s, s.time, s.chest(m), 0x8cdcff);
        s.hit(m, 4.8, { st: "stun", t: 0.64 });
        return true;
      };
      s.draw(0.32, 10.4, (g, u, t) => {
        const m = s.foes().find((m) => m.id === foe);
        if (!m) return;
        const p = s.chest(m),
          r = add(s.rider, 0, 0.95);
        for (const j of sides) {
          g.line(add(r, j * 0.58), add(p, j * 0.58), 0.03, 0x87ccfa, 0.72 * fade(u));
          const end = add(p, j * (0.65 + 0.13 * sin(t * 6)), 0.65);
          g.path([add(end, j * 0.3, 0.28), end, add(end, j * 0.3, -0.28)], 0.067, 0xffedf7, fade(u));
        }
      });
      s.every(2.11, 1.56, 6, (i, t) => {
        const m = s.foes().find((m) => m.id === foe);
        if (!m) return;
        const p = s.chest(m),
          r = add(s.rider, i % 2 ? 0.53 : -0.53, 1.3);
        s.hit(m, i === 5 ? 6.8 : 1.88, { st: "bleed", t: 2 });
        s.draw(t, t + 0.43, (g, u) => {
          g.shard(r, mix(r, p, 1.32), 0.112, 0x96d7ff, fade(u));
          flare(g, p, 0.83, 0x96d7ff, 1 - u);
        });
      });
    },
  },
  gladiador: {
    name: "Fosso dos Campeões",
    duration: 11.7,
    discharge: [0.92, 21],
    blurb: "Erga oito portões. Redes puxam a horda para a arena. Os portões caem aos pares e o centro recebe o último esmagamento.",
    cast(s) {
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4,
          p = around(O, a, 6),
          t = 3.1 + (i % 4) * 1.92;
        s.draw(i * 0.08, t + 0.75, (g, u, now) => {
          const sw = sat((now - t + 0.62) / 0.62) ** 2,
            h = 6 * ease(u * 6),
            b = around(p, a + PI, sw * h, h * (1 - sw));
          for (let j = -2; j <= 2; j++) {
            const off = (q: V) => add(q, cos(a + PI / 2) * j * 0.68, 0, sin(a + PI / 2) * j * 0.68);
            g.shard(off(p), off(b), 0.19, 0xb35724, fade(u, 0.91));
            if (j % 2 === 0) g.line(off(p), off(b), 0.063, 0xffde84, fade(u, 0.91));
          }
          for (let j = 0; j <= 3; j++) {
            const v = mix(p, b, 0.15 + j * 0.26);
            g.shard(around(v, a + PI / 2, 1.72), around(v, a - PI / 2, 1.72), 0.14, 0xe09949, fade(u, 0.91));
          }
        });
        if (i < 4) {
          s.at(t, () => s.blast(O, 6.5, 3.67, { st: "stun", t: 0.44 }));
          s.draw(t, t + 0.68, (g, u) => chips(g, O, u, 0xd58843, 16, 5));
        }
      }
      s.every(0.92, 0.45, 17, () => {
        for (const m of s.near(10, O)) s.pull(m, O, 0.86);
      });
      s.draw(0.37, 3.1, (g, u) => {
        for (const m of s.near(10, O)) for (let i = 0; i < 3; i++) g.line(around(O, 2.09 * i, 0.6), s.chest(m), 0.047, 0xffcf82, fade(u));
      });
      s.at(10.13, () => s.blast(O, 8, 6.8, { knock: 3, up: 1.5 }));
      s.draw(9.53, 11.7, (g, u) => {
        const tip: V = [0, 10 * (1 - sat(u * 3.62) ** 2), 0];
        g.shard(tip, add(tip, 0, 4.6), 2.82, 0xc28241, fade(u, 0.42));
        if (u > 0.28) faults(g, O, (u - 0.28) / 0.72, 0xffb144, 8);
      });
    },
  },
  arqueiro: {
    name: "Constelação da Caça",
    duration: 7.8,
    discharge: [1.52, 20],
    blurb: "Costure estrelas entre os inimigos e pregue-os no chão. Cada flecha que perfura a constelação detona uma estrela.",
    cast(s) {
      const stars = Array.from({ length: 7 }, (_, i) => around(O, i * 2.69, 4.85, 5.8 + 1.69 * sin(i * 5)));
      s.draw(0, 7.36, (g, u, t) => {
        for (let i = 0; i < 7; i++) {
          const p = stars[i],
            k = ease((t - i * 0.14) * 2) * fade(u);
          flare(g, p, k * 1.75, 0xb6ebff);
          if (i) g.line(stars[i - 1], p, 0.05, 0x76bcff, k);
        }
      });
      for (let i = 0; i < 7; i++) {
        const t = 1.52 + i * 0.84,
          p = stars[i];
        let q: V = O;
        s.at(t - 0.62, () => {
          const m = pick(byRange(s, 14, O), i);
          q = m ? s.chest(m) : [0, 1, 0];
        });
        s.draw(t - 0.62, t + 0.38, (g, u) => {
          const a = mix(p, q, sat(u / 0.62) ** 2);
          g.shard(mix(p, a, 0.72), a, 0.13, 0xffeba3, fade(u));
          g.line(p, a, 0.045, 0x88d9ff, fade(u));
          flare(g, a, 0.73, 0xffd777, fade(u));
        });
        s.at(t, () => {
          s.blast(q, 3.94, 2.87, { st: i === 0 ? "stun" : "slow", t: 2.6 });
          flashHit(s, t, q, 0x9ffbff);
        });
      }
    },
  },
  pistoleiro: {
    name: "Arsenal do Eclipse",
    duration: 32,
    mobile: true,
    discharge: [1.27, 18],
    blurb:
      "Abra a couraça e empunhe pistolas escuras por 32 s. Dispare explosões sem recarregar. Toque duas vezes na direção ou use esquiva para encadear avanços.",
    cast(s) {
      s.draw(0, 1.88, (g, u, t) => {
        const p = add(s.rider, 0, 1.26);
        for (const j of sides) {
          const k = sat(t * 0.84),
            b = add(p, j * (0.47 + 3 * k), 4 * k * (1 - k) * 2.4 - k * 1.44, k * 0.8);
          g.shard(b, add(b, j * 0.45 * cos(t * 10), 0.45 * sin(t * 10)), 0.104, 0xa7b4c8, fade(k));
          g.shard(b, add(b, j * 0.32 * sin(t * 10), -0.32 * cos(t * 10)), 0.073, 0x434e69, fade(k));
          g.line(p, add(p, j * ease(t) * 1.24), 0.113, 0xa939ff, fade(u));
        }
        g.orb(p, 0.44 * sin(u * PI), 0x200e35);
        flare(g, p, 1.36, 0xc055ff, fade(u));
      });
      s.every(1.27, 0.19, 6, (i, t) => {
        const m = pick(byRange(s, 20), i),
          b = m ? s.chest(m) : ([sin(i * 3), 1, 0] as V),
          a = add(s.rider, i % 2 ? 0.53 : -0.53, 1.31);
        s.blast(b, 4.15, 2.92, { ranged: true });
        s.draw(t, t + 0.52, (g, u) => {
          g.line(a, b, 0.13, 0xc249ff, fade(u, 0.1));
          g.orb(b, 1.46 * sin(u * PI), 0x230d39, 0.79 * fade(u));
          chips(g, b, u, 0xbe6aff, 9, 3.7);
        });
      });
    },
  },
  engenheiro: {
    name: "Prensa Magnética",
    duration: 13.85,
    discharge: [1.37, 22],
    blurb: "Construa duas torres de indução. O campo arrasta monstros, apaga projéteis hostis e fecha três vezes uma prensa de aço.",
    cast(s) {
      s.draw(0.1, 13.55, (g, u, t) => {
        const cycle = (t + 1.13) % 4.04,
          reach = 6 - 5.64 * sat((cycle - 3.45) * 1.95) ** 2;
        for (const j of sides) {
          const p: V = [j * 6, 0, 0],
            h = ease(t * 0.9) * 5,
            k = fade(u, 0.95);
          for (let i = 0; i < 5; i++) {
            const b = add(p, 0, h * 0.2 * i);
            g.shard(add(b, 0, -1), add(b, 0, 1), 0.74, i % 2 ? 0x526778 : 0xed9439, k);
            g.line(b, add(b, -j * (6 - reach), 0), 0.15, 0x92ecff, k);
          }
          g.shard([j * reach, 0.15, 0], [j * reach, h, 0], 1.55, 0x526778, k);
        }
        if (t > 1.12 && t < 12.7) arc(g, [-reach, 2, 0], [reach, 2, 0], 0x55d4ff, t);
      });
      s.every(1.37, 0.23, 49, () => {
        for (const m of s.near(10, O)) s.pull(m, O, 0.64);
        s.core.h.eachShot((b) => {
          if (b.team === "wild" && dist(s.point(b.x, b.y, b.z)) < 6) b.life = 0;
        });
      });
      s.every(2.84, 4.04, 3, (_, t) => {
        s.blast(O, 5.6, 6.33, { st: "stun", t: 1.9 });
        flashHit(s, t, O, 0xffb333, 4);
      });
    },
  },
  domador: {
    name: "Matilha das Três Trilhas",
    duration: 16.8,
    mobile: true,
    discharge: [0.85, 22],
    blurb: "Três feras caçam em formação. Seus ataques marcam uma presa. A matilha concentra os saltos nela e cada abate recupera vida.",
    cast(s) {
      let marked = -1;
      s.onStrike = (m) => {
        marked = m.id;
      };
      s.onKill = () => s.core.mend(s.core.h.p.maxHp * 0.06, false);
      for (let i = 0; i < 3; i++) {
        let target: V | undefined;
        const a = (i * tau) / 3,
          at = 0.85 + i * 0.49;
        s.every(at, 1.65, 9, () => {
          const list = byRange(s, 15),
            m = list.find((m) => m.id === marked) ?? pick(list, i);
          target = m ? s.chest(m) : undefined;
        });
        s.every(at + 0.49, 1.65, 9, () => {
          if (target) s.blast(target, 3.45, 0.91, { st: "bleed", t: 2 });
        });
        s.draw(i * 0.13, 16.8, (g, u, t) => {
          const k = sat(((t - at) % 1.65) / 0.98),
            j = sin(PI * k),
            home = around(s.rider, a + t * 0.54, 3, 0.68);
          const p = add(mix(home, target ?? home, j), 0, 1.08 * sin(PI * j)),
            h = add(p, 0, 0.23, 0.54);
          g.shard(add(p, 0, 0, -0.83), h, 0.51, 0x6d98a4, fade(u));
          g.orb(h, 0.32, 0xcdfafa, fade(u));
          for (const d of sides) {
            g.shard(add(h, d * 0.2), add(h, d * 0.23, 0.48, -0.14), 0.13, 0x567e8d, fade(u));
            for (const e of sides)
              g.shard(add(p, d * 0.2, 0, e * 0.28), add(p, d * 0.21, -0.56, e * (0.34 + 0.3 * j)), 0.135, 0xcaf5e8, fade(u));
          }
          g.path([p, add(p, 0, 0.3, -0.71), add(p, 0.32 * sin(t * 8), 0.54, -1.28)], 0.1, 0x63cfee, fade(u));
        });
      }
    },
  },
};
