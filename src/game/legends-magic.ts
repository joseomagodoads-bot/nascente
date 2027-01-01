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
  flame,
  flashHit,
  rune,
} from "./legend-art.ts";

export const MAGIC: Partial<Record<ClassId, Legend>> = {
  piromante: {
    name: "Lanças do Firmamento",
    duration: 9.47,
    discharge: [3.44, 22],
    blurb:
      "Erga os braços e abra as nuvens. Um meteoro se parte, os fragmentos param no ar e se fundem em doze lanças que perseguem as presas.",
    cast(s) {
      const split: V = [0, 5.78, 1],
        cloud: V = [0, 9.36, 3];
      s.draw(0, 3.09, (g, u, t) => {
        for (let i = 0; i < 14; i++) {
          const p = around(cloud, (i * tau) / 14, 2 + 3 * ease(u), sin(i * 12));
          g.orb(p, 1.76 + 0.43 * sin(i), i % 2 ? 0x762b28 : 0x593136, 0.82 * fade(u) * ease(u * 5));
          g.glow(add(p, 0, -1), 1.9, 0xff5420, fade(u));
        }
        if (t > 1.72) return;
        const p = mix([0, 10.43, 4], split, sat((t - 0.48) / 1.24) ** 2),
          r = 2.24 * ease(t * 1.9);
        g.orb(p, r, 0x9d2e16);
        g.glow(p, 3.67, 0xff5619, 0.76);
        for (let i = 0; i < 23; i++) {
          const a = i * 2.4 + t * 1.4,
            q = around(p, a, r * 0.88, r * 0.66 * cos(i * 9));
          g.shard(add(q, 0, 2 + sin(i)), q, 0.53, i % 3 ? 0xff6612 : 0xffdb75);
          g.line(p, q, 0.108, 0xffcb52);
        }
      });
      s.draw(1.69, 2.51, (g, u) => {
        flare(g, split, 5, 0xff952b, 1 - u);
        chips(g, split, u, 0xff8e28, 39, 5);
      });
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4,
          hold = around(O, a, 4.6, 4.7 + (i % 3) * 0.71),
          launch = 2.86 + i * 0.455,
          hit = launch + 0.58;
        let target = -1;
        s.at(launch, () => {
          target = pick(byRange(s, 18, O), i)?.id ?? -1;
        });
        const seek = () => {
          const list = byRange(s, 20, O),
            m = list.find((m) => m.id === target) ?? pick(list, i);
          return m ? s.chest(m) : ([0, 0.33, 0] as V);
        };
        s.draw(1.72, hit, (g, u, t) => {
          if (t < 2.64) {
            for (let j = 0; j < 3; j++) {
              const spot = around(hold, j * 2.09, 0.77, 0.46 * sin(j));
              const p = t < 2.33 ? mix(split, spot, ease((t - 1.72) * 2)) : mix(spot, hold, ease((t - 2.33) / 0.31));
              g.shard(add(p, 0.24, 0.45, 0.1), p, 0.24, 0xff7523);
              g.glow(p, 0.69, 0xff6012, 0.74);
            }
            return;
          }
          const k = sat((t - launch) / 0.58) ** 1.7,
            aim = t < launch ? O : seek(),
            p = mix(hold, aim, k);
          const tail = mix(p, mix(hold, aim, k - 0.37), ease((t - 2.64) * 5));
          g.shard(tail, p, 0.225, 0xfa4812);
          g.line(tail, p, 0.086, 0xffed86);
          g.glow(p, 0.98, 0xff9226);
          for (const j of sides) g.shard(add(tail, 0.32 * j, 0.3), mix(tail, p, 0.58), 0.138, 0xffaf25);
        });
        s.at(hit, () => {
          const p = seek();
          s.blast(p, 2.98, 1.91, { st: "burn", t: 4, ranged: true });
          s.draw(hit, hit + 0.72, (g, u) => {
            chips(g, p, u, 0xff7926, 12, 2.86, 1.5);
            flare(g, p, 2.09, 0xff9e31, 1 - u);
          });
        });
      }
    },
  },
  criomante: {
    name: "A Última Gota",
    duration: 10.14,
    discharge: [1.92, 20],
    blurb: "Uma gota suspensa toca o solo e paralisa os inimigos em 13 blocos por sete segundos. O gelo estilhaça quando o tempo retorna.",
    cast(s) {
      const caught = new Map<number, V>();
      s.draw(0, 1.95, (g, u, t) => {
        const p = mix(add(s.origin, 0, 1.52), [0, 0.09, 0], ease(t / 1.68));
        p[1] = t < 1.19 ? s.origin[1] * (1 - ease(t)) + 1.42 + 2.62 * ease(t) : 0.09 + 3.95 * (1 - sat((t - 1.19) / 0.73) ** 2);
        g.orb(p, 0.278 * ease(u * 6), 0xbbfaff);
        flare(g, p, 1.06, 0x92eaff);
        for (let i = 0; i < 8; i++) g.line(around(p, t * 3 + i * 2.4, 0.42, 0.36), p, 0.026, 0x84dbff);
      });
      s.at(1.92, () => {
        for (const m of s.near(13, O)) {
          caught.set(m.id, s.pos(m));
          s.hit(m, 5.54, { st: "freeze", t: 7 });
        }
      });
      s.draw(1.91, 9.45, (g, u, t) => {
        const k = ease((t - 1.91) * 3) * fade(u, 0.91);
        for (let i = 0; i < 12; i++) {
          const a = (i * tau) / 12;
          g.line(O, around(O, a, k * 13, 0.06), 0.055, 0x70dbff, k);
          for (const j of sides) g.line(around(O, a, 4 * k, 0.05), around(O, a + 0.22 * j, 7 * k, 0.08), 0.052, 0x9dfaff, k);
        }
        for (const p of caught.values()) {
          for (let j = 0; j < 6; j++) {
            const a = around(p, (j * PI) / 3, 0.68),
              b = around(p, ((j + 1) * PI) / 3, 0.68),
              top = add(p, 0, 2.78 * k);
            g.tri(a, b, top, 0x6edfff, 0.42 * k);
            g.line(a, top, 0.034, 0xb9fbff, k);
          }
          g.glow(add(p, 0, 1.12), 1.83, 0x469aff, 0.43 * k);
        }
      });
      s.at(8.92, () => {
        for (const m of s.foes()) if (caught.has(m.id)) s.hit(m, 9.7, { knock: 1.2 });
      });
      s.draw(8.92, 10.14, (g, u) => {
        for (const p of caught.values()) chips(g, p, u, 0x86ecff, 12, 2.7, 2.5);
      });
    },
  },
  eletromante: {
    name: "Salto de Potencial",
    duration: 8.28,
    discharge: [0.72, 21],
    blurb: "Converta inimigos em polos. A descarga busca o vizinho mais próximo, salta entre corpos e volta a você para recuperar vida.",
    cast(s) {
      let p = add(s.rider, 0, 1.42),
        last = -1;
      s.every(0.72, 0.39, 18, (i, t) => {
        const list = byRange(s, 16, p),
          m = list.find((v) => v.id !== last) ?? list[0],
          home = i % 6 === 5;
        const a = p;
        if (home) {
          p = add(s.rider, 0, 1.42);
          if (last >= 0) s.core.mend(s.core.h.p.maxHp * 0.053);
        } else if (m) {
          p = s.chest(m);
          last = m.id;
          s.hit(m, 1.34, { st: "stun", t: 0.34 });
        } else p = around(O, i * 2.4, 4, 1.2);
        const b = p;
        s.draw(t, t + 0.49, (g, u, now) => {
          arc(g, a, b, home ? 0xffdc5d : 0x448aff, now, 0.094 * fade(u));
          for (const j of sides) g.shard(add(b, j * 0.36, 1.46), b, 0.11, 0x62adff, fade(u));
          flare(g, b, 1.28, 0x76d6ff, 1 - u);
        });
      });
    },
  },
  arcanista: {
    name: "Dobra de Cristal",
    duration: 6.76,
    discharge: [1.38, 19],
    blurb: "Três espelhos de cristal cercam o alvo. Feixes ricocheteiam entre eles e comprimem a formação até implodir.",
    cast(s) {
      const pole = (i: number, t: number) => around(O, t * 0.56 + (i * tau) / 3, 7 * fade(t / 5.84, 0.37), 1.38);
      s.draw(0, 6.11, (g, u, t) => {
        for (let i = 0; i < 3; i++) {
          const p = pole(i, t),
            q = pole(i + 1, t),
            k = ease(t - i * 0.19) * fade(u, 0.93);
          const up = add(p, 0, 2.47 * k),
            down = add(p, 0, -1.3);
          for (const j of sides) g.tri(up, down, around(p, t * 0.56 + (i * tau) / 3 + (j * PI) / 2, 1.43), 0x5933c7, 0.7 * k);
          g.line(up, down, 0.108, 0xe8b4ff, k);
          if (t > 1.28) g.line(p, q, 0.17, 0xb55eff, k * (0.61 + 0.35 * cos(t * 12 + i)));
        }
      });
      s.every(1.38, 0.31, 14, (_, t) => {
        for (const m of s.near(9, O)) {
          s.pull(m, O, 0.7);
          const v = s.pos(m);
          if (dist(v) < 4.4 || abs(sin(Math.atan2(v[2], v[0]) * 3 - t * 1.68)) < 0.55) s.hit(m, 0.79);
        }
      });
      s.at(5.86, () => s.blast(O, 7, 8.78, { st: "slow", t: 3.7 }));
      s.draw(5.8, 6.76, (g, u) => {
        chips(g, O, u, 0xc284ff, 33, 7, 4);
        flare(g, O, 5, 0xb071ff, 1 - u);
      });
    },
  },
  necromante: {
    name: "Soberano das Cinzas",
    duration: 78,
    mobile: true,
    discharge: [1.81, 23],
    blurb:
      "Crave o cajado e erga um dragão de ossos. Monte, voe e dispare rajadas incendiárias. A criatura também sopra fogo sobre alvos próximos.",
    cast(s) {
      s.draw(0.63, 2.83, (g, u, t) => {
        const p = s.rider;
        faults(g, p, u, 0xc4ef66, 6.4, 9);
        for (let i = 0; i < 15; i++) {
          const a = i * 2.4,
            x = around(p, a, 3.9 * fade(u, 0.28), 4 * u - 1);
          g.shard(x, add(x, 0.2 * sin(t * 5), 0.97, 0.37 * cos(a)), 0.16, 0xece0bb, fade(u));
          g.glow(x, 0.74, 0xb9de46, fade(u) * 0.57);
        }
      });
      s.at(1.81, () => s.blast(s.rider, 9.5, 9.54, { st: "fear", t: 1.25 }));
      s.every(2.32, 4.68, 16, (i, at) => {
        const chosen = byRange(s, 16)[0];
        if (!chosen && i > 1) return;
        const id = chosen?.id;
        const end = () => {
          const m = s.near(19).find((m) => m.id === id);
          return m ? s.chest(m) : add(s.rider, 0, 0.4, 10);
        };
        s.draw(at, at + 1.26, (g, u, t) => {
          const a = s.mouth ?? add(s.rider, 0, 2.42, 2.34),
            b = end();
          flame(g, a, mix(a, b, ease(u * 5)), t, 1.67 * fade(u, 0.68));
          flare(g, b, 1.73, 0xff9038, fade(u));
        });
        s.every(at + 0.27, 0.24, 4, () => s.blast(end(), 3.44, 0.79, { st: "burn", t: 4, ranged: true }));
      });
    },
  },
  bruxo: {
    name: "Pacto das Marionetes",
    duration: 12.54,
    discharge: [1.46, 21],
    blurb:
      "Suspenda os inimigos em fios de maldição. Cada golpe que você acerta em uma marionete também fere as outras. No fim os fios se rompem.",
    cast(s) {
      const souls = new Set<number>();
      s.at(1.46, () => {
        for (const m of s.near(12, O)) {
          souls.add(m.id);
          s.hit(m, 4.31, { st: "curse", t: 10, up: 1.5 });
        }
      });
      s.onStrike = (m, n) => {
        if (n && souls.has(m.id)) for (const v of s.foes()) if (v !== m && souls.has(v.id)) s.hit(v, 0.88);
      };
      s.draw(0.22, 12.05, (g, u, t) => {
        const hand: V = [sin(t) * 1.46, 5.51 * ease(u * 9), 0];
        g.shard(add(hand, -3), add(hand, 3), 0.76, 0x36184d, fade(u));
        for (let i = -2; i <= 2; i++) {
          const joint = add(hand, i, 0, 1.1),
            tip = add(joint, 0.32 * i, -0.67 + 0.42 * cos(t * 4 + i), 0.7);
          g.shard(add(hand, i), joint, 0.27, 0xb06ce3, fade(u));
          g.shard(joint, tip, 0.21, 0xff9df0, fade(u));
          for (const m of s.foes()) if (souls.has(m.id) && m.id % 5 === i + 2) g.line(tip, s.chest(m), 0.062, 0xe452ee, fade(u));
        }
      });
      s.every(3.17, 2.34, 3, () => {
        for (const m of s.foes()) if (souls.has(m.id)) s.hit(m, 1.96, { up: 0.93, st: "stun", t: 0.52 });
      });
      s.at(11.44, () => {
        for (const m of s.foes())
          if (souls.has(m.id)) {
            flashHit(s, 11.44, s.chest(m), 0xf368fb);
            s.hit(m, 8.38, { st: "fear", t: 2 });
          }
      });
    },
  },
  hemomante: {
    name: "Maré de Rubis",
    duration: 8.82,
    mobile: true,
    discharge: [0.66, 18],
    blurb:
      "Extraia rubis dos inimigos. Cada pedra que retorna cura você. O sangue recolhido alimenta uma coroa de estacas que explode para fora.",
    cast(s) {
      let charge = 0;
      s.every(0.66, 1.23, 5, (_, t) => {
        const drops = s.near(12).map((m) => ({ m, p: s.chest(m) }));
        for (const { m } of drops) s.hit(m, 1.78, { st: "bleed", t: 6 });
        s.draw(t, t + 0.84, (g, u) => {
          for (const { p } of drops) {
            const a = add(mix(p, add(s.rider, 0, 1.45), u), 0, 1.52 * sin(u * PI));
            g.shard(a, add(a, 0, 0.56), 0.18, 0xe6154b);
            g.glow(a, 0.62, 0xff324f);
          }
        });
        s.at(t + 0.84, () => {
          if (drops.length) {
            charge = min(14, charge + drops.length);
            s.core.mend(min(0.09, drops.length * 0.034) * s.core.h.p.maxHp);
          }
        });
      });
      s.draw(0.45, 8.82, (g, u, t) => {
        for (let i = 0; i < charge; i++) {
          const r = 1.38 + 8 * ease((t - 6.87) * 1.87),
            a = t * 0.73 + (i * tau) / charge,
            p = around(s.rider, a, r, 1.38 + sin(i) * 0.38);
          g.shard(p, around(p, a, r * 0.26, 1.04), 0.23, 0xb81642, fade(u, 0.89));
          g.line(p, add(p, 0, 0.92), 0.056, 0xff9a90, fade(u, 0.89));
        }
      });
      s.at(7.46, () => s.blast(s.rider, 12, 7.57 + charge * 0.55, { knock: 1.88, heal: 0.032 }));
    },
  },
  druida: {
    name: "Bosque Errante",
    duration: 19.4,
    discharge: [1.24, 22],
    blurb:
      "Faça brotar uma floresta ao redor dos pés dos inimigos. As raízes os prendem, flores desabrocham e curam quem lançou o poder ao voltar ao bosque.",
    cast(s) {
      const trees: V[] = [];
      s.at(1.24, () => {
        for (const m of s.near(12, O)) {
          if (trees.length < 9) trees.push(s.pos(m));
          s.hit(m, 4.37, { st: "stun", t: 2.44 });
        }
        if (!trees.length) trees.push(O);
      });
      s.every(2.2, 1.94, 9, () => {
        let inside = false;
        const struck = new Set<number>();
        for (const p of trees) {
          for (const m of s.near(4.8, p))
            if (!struck.has(m.id)) {
              struck.add(m.id);
              s.hit(m, 1.67, { st: "slow", t: 2.1 });
              s.pull(m, p, 0.68);
            }
          inside ||= dist(p, s.rider) < 4.8;
        }
        if (inside) s.core.mend(0.045 * s.core.h.p.maxHp);
      });
      s.draw(0.08, 19.4, (g, u, t) => {
        if (t < 1.72)
          for (const m of s.near(12, O)) {
            const p = s.pos(m);
            g.shard(s.origin, mix(s.origin, p, ease(t * 0.83)), 0.18, 0x7fd972, fade(t / 1.72));
            flare(g, p, 0.91, 0x84ff63, fade(t / 1.72));
          }
        for (const p of trees)
          for (let j = 0; j < 5; j++) {
            const a = j * 2.4,
              k = ease(t - 1.24) * fade(u, 0.91);
            const root = around(p, a, 3.8 * k, 0.1),
              elbow = around(p, a, 0.74, 1.62 * k),
              tip = around(p, a + 0.81, 1.44, 3.44 * k + sin(t + j) * 0.3);
            g.path([root, around(p, a + 0.27, 2, 0.37), elbow, tip], 0.14, 0x74582c, k);
            g.shard(elbow, tip, 0.23, 0x397853, k);
            for (let i = 0; i < 4; i++)
              g.shard(tip, around(tip, (i * PI) / 2 + t * 0.36, 0.68, 0.42 * sin(j + t)), 0.26, i ? 0x77d369 : 0xffae98, k);
            g.glow(tip, 0.84, 0x9aff72, 0.56 * k);
          }
      });
    },
  },
  xama: {
    name: "Marcha das Quatro Estações",
    duration: 14.22,
    discharge: [1.08, 20],
    blurb: "Quatro totens se alternam. O vento atrai, a pedra atordoa, o fogo queima e o gelo congela. O ciclo volta na ordem inversa.",
    cast(s) {
      const colors = [0xbffff4, 0xedb354, 0xff5521, 0x85b4ff],
        beats = [0, 1, 2, 3, 3, 2, 1, 0];
      s.every(1.08, 1.62, 8, (i, t) => {
        const j = beats[i],
          a = (j * PI) / 2,
          p = around(O, a, 5, 1.77);
        for (const m of s.near(10, O)) {
          if (!j) s.pull(m, O, 3.8);
          s.hit(m, 2.45, { st: (["slow", "stun", "burn", "freeze"] as const)[j], t: [2, 0.8, 4, 1.16][j] });
        }
        s.draw(t, t + 1.6, (g, u) => {
          if (j === 1) faults(g, O, u, colors[j], 8);
          else if (j === 2) flame(g, p, around(O, a + PI, 5), u, 2.35 * fade(u));
          else
            for (let n = 0; n < 12; n++) {
              const b = around(O, n * 0.526 + u * 2, j === 0 ? 8 * (1 - u) : 7 * u);
              if (j) g.shard(b, add(b, 0, 2 * sin(PI * u)), 0.42, colors[j], fade(u));
              else g.line(add(b, 0, 0.7), mix(b, O, 0.41), 0.19, colors[j], fade(u));
            }
        });
      });
      s.draw(0, 14.22, (g, u, t) =>
        colors.forEach((color, i) => {
          const p = around(O, (i * PI) / 2, 5),
            k = ease(t - i * 0.19) * fade(u, 0.93);
          g.shard(p, add(p, 0, 3.34 * k), 0.63, 0x56342b, k);
          rune(g, add(p, 0, 2.34 * k), (i * PI) / 2 + PI / 2, 0.84, color, k);
          if (i === beats[Math.floor((t - 0.68) / 1.62)]) flare(g, add(p, 0, 3), 1.84, color, k);
        }),
      );
    },
  },
  sacerdote: {
    name: "Travessia dos Peregrinos",
    duration: 15.6,
    discharge: [1.03, 19],
    blurb:
      "Abra uma estrada de luz com arcos de ouro. Atravessá-la recupera vida. Cada sino purifica a estrada, anula tiros e pune inimigos.",
    cast(s) {
      const start = s.origin[2] - 3,
        end = 9;
      s.draw(0, 15.6, (g, u, t) => {
        for (const j of sides) g.line([j * 3, 0.09, start], [j * 3, 0.09, end], 0.14, 0xffeb91, fade(u));
        for (let i = 0; i < 6; i++) {
          const z = start + ((end - start) * i) / 5,
            k = ease((t - i * 0.18) * 2) * fade(u, 0.93);
          const rail = path(14, (f) => [3 * cos(PI * f), k * (3 + 2.32 * sin(PI * f)), z]);
          g.path(rail, 0.12, 0xffdc85, k);
          for (const j of sides) g.shard([j * 3, 0, z], [j * 3, 3 * k, z], 0.19, 0xfff8bb, k);
          const p: V = [0, 4.68 * k, z];
          g.shard(add(p, 0.38 * sin(t * 3 + i), -0.84), p, 0.32, 0xffb52f, k);
          g.glow(p, 1.55, 0xffeb98, k);
        }
      });
      s.every(1.03, 1.2, 12, (i, t) => {
        const inside = ([x, , z]: V) => abs(x) < 3.64 && z >= start && z <= end;
        for (const m of s.foes()) if (inside(s.pos(m))) s.hit(m, 1.6, { st: "slow", t: 1.2 });
        if (inside(s.rider)) s.core.mend(0.055 * s.core.h.p.maxHp);
        s.core.h.eachShot((b) => {
          if (b.team === "wild" && inside(s.point(b.x, b.y, b.z))) b.life = 0;
        });
        s.draw(t, t + 0.81, (g, u) => {
          const z = start + (end - start) * (i % 2 ? 1 - u : u);
          g.line([-3, 0.22, z], [3, 0.22, z], 0.36, 0xffe7ad, 1 - u);
        });
      });
    },
  },
  bardo: {
    name: "Contratempo",
    duration: 12.84,
    mobile: true,
    discharge: [0.93, 19],
    blurb: "Toque um compasso de quatro batidas. Ataques feitos no pulso ecoam com força extra e a quarta batida empurra o público.",
    cast(s) {
      const period = 0.59,
        start = 0.93;
      s.onStrike = (m) => {
        const beat = (s.time - start) / period;
        if (beat >= -0.25 && abs(beat - Math.round(beat)) < 0.25) {
          flashHit(s, s.time, s.chest(m), 0xfda7ff, 2.3);
          s.hit(m, 2.3, { st: "stun", t: 0.4 });
        }
      };
      s.every(start, period, 20, (i, t) => {
        const p = add(s.rider, 0, 1.06),
          accent = i % 4 === 3;
        s.blast(p, 11, accent ? 1.95 : 0.73, { knock: accent ? 1.24 : 0 });
        s.draw(t, t + 0.69, (g, u) => {
          const r = 10 * ease(u),
            w = accent ? 0.17 : 0.056;
          g.path(
            path(32, (k) => around(p, tau * k, r, sin(tau * 6 * k + t * 12) * sin(PI * u))),
            w,
            accent ? 0xffc15d : 0xef78ff,
            fade(u),
          );
          for (let n = 0; n < 4; n++) {
            const q = around(p, t + n * 1.57, 2 + u * 3, u * 2);
            g.orb(q, 0.21, 0xe788ff, fade(u));
            g.line(q, add(q, 0.08, 0.79), 0.072, 0xffe4ff, fade(u));
            g.shard(add(q, 0.08, 0.79), add(q, 0.47, 0.51), 0.13, 0xe788ff, fade(u));
          }
        });
      });
      s.draw(0.24, 12.84, (g, u, t) => {
        const d = (t - start) / period;
        for (let i = 0; i < 4; i++) {
          const p = add(s.rider, (i - 1.5) * 0.45, 2.32);
          g.orb(p, 0.09, 0xf9c8ff, fade(u));
          if (Math.round(d) % 4 === i) flare(g, p, 0.56, 0xffc859, 1 - abs(d - Math.round(d)) * 2);
        }
      });
    },
  },
  ceifador: {
    name: "Barca dos Condenados",
    duration: 8.09,
    discharge: [1.74, 21],
    blurb: "Uma barca recolhe as almas na ida e na volta. A foice causa mais dano em alvos feridos. Cada morte arrasta a próxima vítima.",
    cast(s) {
      const boat = (t: number): V => [0, 0.38 + 0.21 * sin(t * 4), -8 * cos(((t - 0.55) * PI) / 2.38)];
      s.onKill = (m) => {
        for (const q of s.near(9, s.pos(m))) s.pull(q, s.pos(m), 2.55);
      };
      s.draw(0, 7.61, (g, u, t) => {
        const p = boat(t);
        for (const j of sides) {
          const edge = path(15, (k) => add(p, j * 1.82 * sin(k * PI), 0.36 + 0.61 * (2 * k - 1) ** 4, (k - 0.5) * 6));
          for (let i = 1; i < edge.length; i++) g.tri(edge[i - 1], edge[i], add(p, 0, -0.56), 0x342745, fade(u));
          g.path(edge, 0.092, 0x58e7ac, fade(u));
        }
        const h = add(p, 0, 3.38);
        g.shard(p, h, 0.93, 0x1c1234, fade(u));
        g.orb(h, 0.46, 0x472957, fade(u));
        const tip = around(h, t * 1.32, 4.4, -1.87);
        g.line(add(p, 0, 0.83), tip, 0.159, 0xcda76b, fade(u));
        g.path(
          path(14, (k) => around(h, t * 1.32 + k * 1.3, 4.4 - 2 * k * k, -1.87 - 0.44 * sin(k * PI))),
          0.24,
          0x8fffc7,
          fade(u),
        );
      });
      s.every(1.74, 2.38, 3, (i, t) => {
        for (const m of s.near(8, O)) s.hit(m, 5.88 + i * 0.36 + 6 * sat(1 - m.hp / m.max), { st: "fear", t: 0.83 });
        s.draw(t, t + 0.73, (g, u) => crescent(g, [0, 1.04, 0], u, 7, 0x71ffab, 0.083));
      });
    },
  },
  runico: {
    name: "Alfabeto de Guerra",
    duration: 14.7,
    mobile: true,
    discharge: [1.19, 18],
    blurb: "Grave três runas no ar. Seus golpes combinam fogo, gelo e trovão em sequência. Completar uma palavra libera as três lâminas.",
    cast(s) {
      let count = 0;
      const colors = [0xff7021, 0x51bcff, 0xfacaff];
      s.onStrike = (m) => {
        const i = count++ % 3;
        s.hit(m, 0.98, { st: (["burn", "freeze", "stun"] as const)[i], t: [3, 1, 0.61][i] });
        if (i === 2) {
          s.blast(s.pos(m), 4.1, 2.87);
          flashHit(s, s.time, s.chest(m), 0xf9f5ff, 2.74);
        }
      };
      s.draw(0, 14.7, (g, u, t) =>
        colors.forEach((c, i) => {
          const p = around(s.rider, t + (i * tau) / 3, 1.79, 1.62 + 0.22 * cos(i + t));
          rune(g, p, t + (i * tau) / 3 + PI / 2, count % 3 === i ? 1.12 : 0.65, c, ease(t - i * 0.2) * fade(u, 0.96));
        }),
      );
      s.every(1.19, 0.51, 3, (i, t) => {
        const p = around(s.rider, t + (i * tau) / 3, 1.79, 2.7);
        s.blast(s.rider, 10, 5.95, { st: (["burn", "freeze", "stun"] as const)[i], t: 1.2 });
        s.draw(t, t + 0.59, (g, u) => {
          g.shard(p, add(O, 0, 0, 4 * u), 0.35, colors[i], fade(u));
          crescent(g, O, u, 5.4, colors[i], 0.32 * (i - 1));
        });
      });
    },
  },
  alquimista: {
    name: "Reação em Cadeia",
    duration: 9.96,
    discharge: [1.27, 21],
    blurb:
      "Destile ácido, solvente e fósforo. O ácido envenena, o solvente puxa a mistura e o fósforo incendeia cada vítima na reação final.",
    cast(s) {
      const doses = new Set<number>(),
        colors = [0x7af837, 0x35ece3, 0xff9626];
      colors.forEach((c, i) => {
        const at = 1.27 + 2.83 * i,
          p = around(O, 2.09 * i, i === 2 ? 0 : 2.22);
        s.draw(at - 1.2, at + 0.2, (g, u) => {
          const q = add(mix(add(s.origin, 0, 1), p, u), 0, 5.3 * sin(PI * u));
          g.orb(q, 0.52, c, 0.79);
          g.shard(q, add(q, 0.4 * sin(10 * u), 0.74 * cos(10 * u)), 0.16, 0xffefd5);
          g.glow(q, 1.13, c);
        });
        s.draw(at, at + 2.9, (g, u, t) => {
          for (let j = 0; j < 22; j++) {
            const q = around(p, j * 2.4, ((j * 0.67) % 1) * 5.71 * ease(u * 4), 0.11 + 0.28 * sin(t * 5 + j));
            g.orb(q, 0.14 + (j % 5) * 0.084, c, 0.73 * fade(u));
            g.glow(q, 0.92, c, 0.37 * fade(u));
          }
          if (i === 2) chips(g, p, u, 0xff9226, 24, 7.3, 3.57);
        });
        s.at(at, () => {
          for (const m of s.near(8, p)) {
            const extra = doses.has(m.id);
            if (i === 0) doses.add(m.id);
            if (i === 1) s.pull(m, O, 3.61);
            if (i === 2 && extra) flashHit(s, at, s.chest(m), 0xff7534, 2.53);
            s.hit(m, i === 2 ? (extra ? 12.4 : 6) : 3.94, { st: (["poison", "slow", "burn"] as const)[i], t: 4 });
          }
        });
      });
    },
  },
  cronomante: {
    name: "Amanhã em Dívida",
    duration: 11.66,
    discharge: [0.84, 22],
    blurb:
      "Registre posições e golpes durante oito segundos. Ao rebobinar, inimigos voltam em direção às marcas, recebem o dano gravado e sua vida se recupera.",
    cast(s) {
      const records = new Map<number, { at: V; power: number }>(),
        hp = s.core.h.p.hp;
      s.at(0.84, () => {
        for (const m of s.near(14, O)) {
          records.set(m.id, { at: s.pos(m), power: 0 });
          s.hit(m, 4.19, { st: "slow", t: 6 });
        }
      });
      s.onStrike = (m, dealt) => {
        const q = records.get(m.id);
        if (q && s.time < 8.84) q.power += dealt / max(1, s.src.power);
      };
      s.draw(0, 10.72, (g, u, t) => {
        const p: V = [0, 3.41, 2],
          k = ease(t) * fade(u, 0.9),
          a = t < 8.84 ? t * 0.85 : 7.51 * (1 - sat((t - 8.84) / 1.36));
        for (let i = 0; i < 12; i++) {
          const x = cos((i * PI) / 6),
            y = sin((i * PI) / 6);
          g.shard(add(p, 2.75 * x, 2.75 * y), add(p, 3.34 * x, 3.34 * y), 0.136, 0xb6adfa, k);
        }
        g.line(p, add(p, 2.67 * sin(a), 2.67 * cos(a)), 0.083, 0xffdf84, k);
        g.line(p, add(p, 1.93 * sin(a / 4), 1.93 * cos(a / 4)), 0.14, 0xb3a6ff, k);
        for (const m of s.foes()) {
          const q = records.get(m.id);
          if (!q) continue;
          rune(g, add(q.at, 0, 1), 0, 0.74, 0x8589dd, k);
          g.line(s.chest(m), add(q.at, 0, 1), 0.046, 0xffdca4, k);
        }
      });
      s.every(8.84, 0.104, 12, () => {
        for (const m of s.foes()) {
          const q = records.get(m.id);
          if (q) s.pull(m, q.at, 1.53);
        }
      });
      s.at(10.2, () => {
        s.core.mend(max(0, hp - s.core.h.p.hp));
        for (const m of s.foes()) {
          const q = records.get(m.id);
          if (!q) continue;
          flashHit(s, 10.2, s.chest(m), 0xffe277, 2.1);
          s.hit(m, 13.26 + min(27, q.power), { st: "stun", t: 1.35 });
        }
      });
      s.draw(10.2, 11.64, (g, u) => chips(g, O, 1 - u, 0x94a1ff, 32, 8.67, 5));
    },
  },
};
