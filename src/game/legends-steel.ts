import type { ClassId } from "./classes";
import type { Legend, V, Stage, Ink } from "./legend-stage";

const { sin, cos, PI, abs, max, min, hypot } = Math;
const TAU = PI * 2;
const clamp = (x: number) => min(1, max(0, x));
const ease = (x: number) => 1 - (1 - clamp(x)) ** 3;
const fade = (u: number, start = 0.68) => clamp((1 - u) / (1 - start));
const C: V = [0, 0, 0];
const add = (a: V, x: number, y = 0, z = 0): V => [a[0] + x, a[1] + y, a[2] + z];
const mix = (a: V, b: V, u: number): V => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const circle = (a: number, r: number, y: number): V => [r * cos(a), y, r * sin(a)];
const path = (n: number, point: (u: number) => V) => Array.from({ length: n + 1 }, (_, i) => point(i / n));
const distance = (p: V, q: V = C) => hypot(p[0] - q[0], p[2] - q[2], p[1] - q[1]);
const both = [-1, 1];

// Uma passagem vale um acerto. Usar o segmento varrido pelo objeto evita
// pular uma vítima em dispositivos que renderizam poucos quadros por segundo.
function swept(s: Stage, a: V, b: V, r: number) {
  const dx = b[0] - a[0], dz = b[2] - a[2];
  return s.foes().filter(m => {
    const p = s.pos(m);
    const k = clamp(((p[0] - a[0]) * dx + (p[2] - a[2]) * dz) / (dx * dx + dz * dz || 1));
    return distance(p, mix(a, b, k)) <= r + m.scale * 0.35;
  });
}

// Face interna escura, aro luminoso. Um disco pode ser inclinado ou deformado.
function disc(g: Ink, center: V, rim: V[], fill: number, edge: number, alpha: number) {
  for (let i = 1; i < rim.length; i++) g.tri(center, rim[i - 1], rim[i], fill, alpha);
  g.path(rim, 0.075, edge, alpha);
}

export const STEEL: Partial<Record<ClassId, Legend>> = {
  guerreiro: {
    name: "Ruptura da Cordilheira",
    blurb: "Crava a espada e abre uma falha à frente. Duas muralhas de pedra se chocam e lançam os inimigos para o alto.",
    discharge: [1.47, 19],
    duration: 2.72,
    cast(s) {
      const start = s.origin, end: V = [0, 0, 8], seen = new Set<number>();
      const at = (q: number) => q < 0.6 ? mix(start, C, q / 0.6) : mix(C, end, (q - 0.6) / 0.4);
      s.draw(0, 1.55, (g, u, t) => {
        const tip = add(start, 0, 1 + 5 * ease(t * 3) - 6 * clamp((t - 0.32) / 0.29) ** 2, 0.6);
        const h = add(tip, 0, 4), f = fade(u);
        for (const k of both) {
          g.tri(tip, h, add(h, k * 0.7, -0.3), k > 0 ? 0xfff2c4 : 0xdb8018, f);
          g.line(tip, add(h, k * 0.7, -0.3), 0.1, 0xffae3f, f);
          g.shard(h, add(h, 1.7 * k, -0.46), 0.26, 0xffc45e, f);
        }
        g.line(h, add(h, 0, 1.5), 0.26, 0xffdb92, f);
        g.glow(tip, 2.1, 0xff8012, f);
      });
      s.draw(0.61, 2.72, (g, u, t) => {
        const n = g.low ? 10 : 17;
        for (let i = 0; i < n; i++) {
          const dt = t - 0.61 - i * 0.49 / n;
          if (dt < 0) continue;
          const base = add(at(i / n), sin(i * 79) * 0.37, 0.18);
          const next = add(at((i + 1) / n), sin((i + 1) * 79) * 0.37, 0.18);
          g.line(base, next, 0.36, 0xff7d12, fade(u));
          g.line(base, next, 0.09, 0xfffccc, fade(u));
          const rise = ease(dt * 3.9), close = clamp((t - 1.14) / 0.33) ** 2;
          for (const k of both) {
            const root = add(base, 3.6 * k, -0.35);
            const shoulder = add(next, 4.8 * k, -0.5);
            const peak = add(base, k * (4.5 - 4.6 * close), rise * (3.8 + sin(i * 22 + k)) * fade(u), 0.58);
            g.tri(root, shoulder, peak, 0x50312b, fade(u));
            g.tri(root, add(next, 2.7 * k), peak, 0xb46824, fade(u));
            g.line(root, peak, 0.065, 0xffc563, fade(u));
            g.shard(add(root, 0, 4 * sin(PI * u)), add(root, k * 0.5, 5 * sin(PI * u)), 0.24, 0xc6874f, fade(u));
          }
        }
      });
      for (let i = 0; i < 10; i++) s.at(0.61 + i * 0.049, () => {
        for (const m of swept(s, at(i / 10), at((i + 1) / 10), 3.7)) {
          if (seen.has(m.id)) continue;
          seen.add(m.id);
          s.hit(m, 6, { st: "stun", t: 1.2 });
        }
      });
      s.at(1.47, () => {
        for (const m of new Set([...swept(s, start, C, 4.4), ...swept(s, C, end, 4.4)]))
          s.hit(m, 13, { up: 3.2, knock: 1.4 });
      });
    },
  },
  berserker: {
    name: "Mandíbula da Fúria",
    blurb: "Presas de fogo rasgam o chão. A mordida rouba vida e você assume a forma de fera por dez segundos.",
    discharge: [1.1, 18.5],
    duration: 2.48,
    cast(s) {
      s.draw(0, 2.48, (g, u, t) => {
        const bite = clamp((t - 0.71) / 0.39) ** 3, f = fade(u);
        for (const k of both) {
          const jaw = (v: number): V => {
            const a = (v - 0.5) * PI;
            return [sin(a) * 5.2 * ease(t * 3), k > 0 ? 2.71 + (1 - bite) * (2.6 + 1.3 * cos(a)) : 0.25 + 0.12 * (1 - cos(a)), 4.3 * cos(a) - 2.55];
          };
          const rim = path(24, jaw);
          g.path(rim, 0.58, 0xa12210, f);
          g.path(rim, 0.18, 0xffad34, f);
          for (let i = 0; i < 12; i++) {
            const tooth = jaw((i + (k > 0 ? 0.25 : 0.75)) / 12), fang = i === 3 || i === 8;
            const tip = add(tooth, -tooth[0] * 0.13, -k * (fang ? 2.9 : 1.45), -0.5);
            g.tri(add(tooth, -0.57), add(tooth, 0.57), tip, 0xffd382, f);
            g.tri(add(tooth, -0.57), add(tooth, 0, 0, 0.55), tip, 0xff4925, f);
            g.line(tooth, tip, 0.08, 0xfffaea, f);
            const rear = add(tooth, tooth[0] * 0.16, k * (0.32 + 0.18 * sin(PI * i / 11)), -0.67);
            g.shard(tooth,rear,0.43,0x9e2f14,f);
            if (k === 1) g.line(tooth,add(rear,0,0.19),0.066,0xff4f19,f);
          }
          const eye: V = [1.86 * k, 3.27 + 3.63 * (1 - bite), 0.5];
          g.shard(eye, add(eye, 1.65 * k, 0.81), 0.33, 0xff3113, f);
          g.glow(eye, 2, 0xff4716, f);
        }
        if (t > 1.1) for (let i = 0; i < (g.low ? 15 : 33); i++) {
          const v = clamp((t - 1.1) / 1.38);
          const p = circle(7.3 * i, v * (5 + i % 5), 1 + (i % 7 + 8) * v - 14 * v * v);
          g.line(p, add(p, p[0] * 0.12, 0.46 - v), 0.19, i % 2 ? 0xffc423 : 0xfa3913, f);
        }
      });
      s.at(0.46, () => s.blast(C, 6.1, 5.5, { st: "bleed", t: 5 }));
      s.at(1.1, () => {
        s.blast(C, 5.7, 13, { heal: 0.1, st: "fear", t: 1.4 });
        s.core.play([{ at: 0, k: "form", form: "fera", t: 10 }, { at: 0, k: "buff", label: "Predador", t: 10, speed: 1.3, heal: 0.14, grow: 1.16, dmg: 1.35 }], s.src);
      });
    },
  },
  paladino: {
    name: "Peso da Justiça",
    blurb: "A balança prende os culpados. O martelo do veredito cai sobre eles e restaura 35% da sua vida.",
    discharge: [1.63, 19],
    duration: 3.18,
    cast(s) {
      s.draw(0, 1.64, (g, u) => {
        const h = 5.5 * ease(3 * u), f = fade(u);
        g.shard([0,0,0], [0,h + 1.4,0], 0.38, 0xffd66a, f);
        for (const k of both) {
          const hinge: V = [k * 4, h + k * 1.4 * sin(u * TAU), 0];
          g.line([0,h,0], hinge, 0.24, 0xffc53d, f);
          const pan = add(hinge, 0, -2.8);
          for (let j = 0; j < 3; j++) {
            const v = circle(j * TAU / 3, 1.5, 0);
            g.line(hinge, add(pan, v[0], 0, v[2]), 0.045, 0xffffae, f);
          }
          disc(g, add(pan, 0, -0.55), path(18, q => add(pan, 1.5 * cos(q * TAU), 0, 1.5 * sin(q * TAU))), 0xb38125, 0xffff9f, f);
          g.glow(pan, 2.2, 0xffbe39, 0.66 * f);
        }
      });
      s.draw(0.76, 2.63, (g, u, t) => {
        const y = 1.32 + 10 * (1 - clamp((t - 1) / 0.63) ** 3);
        const f = fade(u), a: V = [0, y, 0];
        g.shard(add(a, 0, 0, -0.7), add(a, 0, 4, 6), 0.42, 0xe99923, f);
        for (const k of both) {
          const p = (i: number, x: number): V => [k * x, y + 1.46 * cos(i * PI / 4), 1.46 * sin(i * PI / 4)];
          for (let i = 0; i < 8; i++) {
            g.tri(p(i, 0), p(i + 1, 0), p(i, 2.36), 0xd78d26, f);
            g.tri(p(i + 1, 0), p(i, 2.36), p(i + 1, 2.36), 0xe2a832, f);
            g.tri(p(i, 2.36), p(i + 1, 2.36), [k * 2.6,y,0], 0xffeda6, f);
            g.line(p(i, 2.36), p(i + 1, 2.36), 0.14, 0xffffee, f);
          }
          g.line(add(a, k * 1.72, 0, -1.46), add(a, k * 1.72, 0, 1.46), 0.17, 0xffffdb, f);
        }
        g.line([0,y - 1,-1.53], [0,y + 1.1,-1.53], 0.22, 0xfffff2, f);
        g.line([-0.71,y + 0.34,-1.53], [0.71,y + 0.34,-1.53], 0.22, 0xfffff2, f);
      });
      s.draw(1.63, 3.18, (g, u) => {
        const r = ease(u * 2.4) * 7;
        g.ring([0,0.16,0], r, 0.39, 0xffd95b, fade(u));
        for (let i = 0; i < 12; i++) {
          const a = circle(i * PI / 6, r, 0);
          g.shard(a, add(a, 0, (i % 3 ? 4 : 8) * sin(PI * u)), 0.31, 0xffeda9, fade(u));
        }
      });
      s.at(0.68, () => s.blast(C, 7, 4, { st: "stun", t: 1.28 }));
      s.at(1.63, () => {
        s.blast(C, 7, 15, { knock: 2.2, up: 1.4 });
        s.core.mend(0.35 * s.core.h.p.maxHp);
      });
    },
  },
  cavaleiroMorte: {
    name: "O Último Grilhão",
    blurb: "Correntes fisgam vítimas num raio de nove blocos e as arrastam para um sarcófago. A tampa espalha a praga.",
    discharge: [1.72, 20],
    duration: 3.42,
    cast(s) {
      const bound = s.foes().filter(m => distance(s.pos(m)) < 9);
      const shape = [[-1.35, -3], [1.35, -3], [2.6, 1.5], [1.55, 3.2], [-1.55, 3.2], [-2.6, 1.5], [-1.35, -3]];
      s.draw(0, 2.39, (g, u, t) => {
        const count = min(g.low ? 4 : 7, max(3, bound.length));
        for (let j = 0; j < count; j++) {
          const m = bound[j], target = m?.alive ? add(s.pos(m), 0, 1) : circle(TAU * j / count, 7, 1);
          const root = circle(TAU * j / count + t * 1.8, 2.3, 0.12);
          const point = (v: number): V => add(mix(root, target, v * ease(2 * t)), 0, sin(v * PI) * (1.5 - u));
          const n = g.low ? 6 : 10;
          for (let i = 0; i < n; i++) {
            const a = point(i / n), b = point((i + 1.09) / n), c = mix(a, b, 0.5);
            const dx = i % 2 ? 0.14 : 0, dy = i % 2 ? 0 : 0.15;
            g.path([a,add(c,dx,dy,-dx),b,add(c,-dx,-dy,dx),a], 0.076, i % 2 ? 0x60c7ab : 0xc2ffe7, fade(u));
          }
          g.shard(point(0.94), add(point(1), 0, 0.56), 0.21, 0x51f3cb, fade(u));
        }
      });
      s.draw(0.48, 3.42, (g, u, t) => {
        const lid = clamp((t - 1.05) / 0.67) ** 3;
        const p = (i: number, y: number): V => [shape[i][0], y, shape[i][1]];
        const h = 1.6 * ease(u * 5), f = fade(u);
        for (let i = 0; i < 6; i++) {
          g.tri(p(i,0), p(i + 1,0), p(i,h), 0x122d2b, f);
          g.tri(p(i,h), p(i + 1,0), p(i + 1,h), 0x25514b, f);
          g.line(p(i,0), p(i,h), 0.15, 0x49d8ad, f);
          g.shard(p(i,h), p(i,h + 1.7), 0.23, 0x93ffce, f);
        }
        const y = h + 6 * (1 - lid);
        disc(g, [0,y,0], shape.map((_, i) => p(i,y)), 0x163e35, 0x94ffb6, f);
        g.line([0,y + 0.1,-2], [0,y + 0.1,2.35], 0.33, 0x4dffbc, f);
        g.line([-1.2,y + 0.1,1], [1.2,y + 0.1,1], 0.24, 0xa2ffdf, f);
        if (lid === 1) for (let i = 0; i < 14; i++) {
          const q = (t - 1.72) / 1.7;
          g.glow(circle(i * 2.4, 2 + 4 * ease(q), 1 + q * (2 + i % 5)), 1.46, 0x28ec87, 0.58 * f);
        }
      });
      s.at(0.52, () => {
        for (const m of bound) if (m.alive) s.hit(m, 6, { st: "curse", t: 4 });
      });
      for (let i = 0; i < 9; i++) s.at(0.56 + i * 0.11, () => {
        for (const m of bound) if (m.alive && distance(s.pos(m)) > 0.85) s.pull(m, C, 0.83);
      });
      s.at(1.72, () => s.blast(C, 6.25, 14, { st: "poison", t: 6, heal: 0.06 }));
    },
  },
  samurai: {
    name: "Lua Partida",
    blurb: "O saque da katana marca quem estiver na faixa do corte. Quando a lâmina volta à bainha, a ferida se abre mesmo em quem fugiu.",
    discharge: [1.54, 21],
    duration: 2.89,
    cast(s) {
      const cut = (v: number, split: number): V => [v - split * 0.46, 1.36 + v * 0.46 + split, 0.1];
      s.draw(0, 2.89, (g, u, t) => {
        const r = 3.16 * ease(t * 2), split = ease((t - 1.54) * 1.2) * 1.72;
        for (const k of both) {
          const point = (a: number, size: number): V => [
            size * cos(a + 0.43) - k * 0.46 * split,
            4.4 + size * sin(a + 0.43) + k * split,
            3 + k * split * 0.37,
          ];
          const rim = path(22, v => point(v * PI * k, r));
          disc(g, point(0, 0), rim, k > 0 ? 0xffdbdb : 0xff99ad, 0xfffaf5, fade(u));
          g.line(rim[0], rim[rim.length - 1], 0.17, 0xff304d, min(1,split) * fade(u));
        }
        if (t > 0.59) {
          const tip = cut(-9 + 18 * ease((t - 0.59) / 0.21), 0);
          g.line(cut(-9,0), tip, t < 1.54 ? 0.056 : 0.1, 0xffdce2, fade(u));
          g.glow(tip, 1.7, 0xff5266, fade(u));
        }
        if (t > 1.54) {
          const v = clamp((t - 1.54) / 1.35);
          for (const k of both) {
            const b = cut(0,k * sin(PI * v) * 0.94);
            g.tri(cut(-12,0), cut(12,0), b, 0xff4065, fade(u) * 0.84);
            g.path([cut(-12,0), b, cut(12,0)], 0.14, 0xffeff1, fade(u));
          }
          for (let i = 0; i < (g.low ? 18 : 44); i++) {
            const a = 0.73 * i + v * 9;
            const p: V = [(i % 11 - 5) * 1.5 + sin(a), 0.45 + 7 * sin(v * 2.6 + 0.12 * (i % 6)), sin(i) * (1 + 4 * v)];
            g.tri(p, add(p, 0.4 * cos(a), 0.12, 0.2 * sin(a)), add(p, 0, 0.28 * sin(a), 0.1), i % 2 ? 0xff638d : 0xffcedb, fade(u));
          }
        }
      });
      let marked: ReturnType<Stage["foes"]> = [];
      s.at(0.68, () => {
        marked = swept(s, [-8,0,0], [8,0,0], 3.9);
        for (const m of marked) s.hit(m, 5, { st: "bleed", t: 5 });
      });
      s.at(1.54, () => {
        for (const m of marked) if (m.alive) s.hit(m, 16, { st: "stun", t: 0.9 });
      });
    },
  },
  ninja: {
    name: "Estrela Fugitiva",
    blurb: "Desapareça enquanto a estrela atravessa a presa. Ela procura novos alvos entre seis ricochetes e volta pelo caminho das sombras.",
    discharge: [2.18, 21.7],
    duration: 3.04,
    cast(s) {
      const hand = add(s.origin, 0, 1.2), stops: V[] = [hand];
      const spans = [0.27, 0.57, 0.84, 1.1, 1.34, 1.57, 1.77, 2.18, 2.65];
      const visited = new Set<number>();
      s.at(0.24, () => s.core.play([{ at: 0, k: "vanish", t: 2.05 }], s.src));
      for (let i = 0; i < 7; i++) {
        const a = spans[i], b = spans[i + 1];
        s.at(a, () => {
          const start = stops[i], candidates = s.foes().filter(m => distance(s.pos(m)) <= 10);
          candidates.sort((m, n) => Number(visited.has(m.id)) - Number(visited.has(n.id)) + 0.02 * (distance(s.pos(m), i ? start : C) - distance(s.pos(n), i ? start : C)));
          const prey = candidates[0];
          if (prey) visited.add(prey.id);
          const dest = prey ? add(s.pos(prey), 0, 1) : [0,1,0] as V;
          const over = circle(i * 2.4, i === 6 ? 0 : 2.8, 0.8 * sin(i * 1.8));
          stops.push(add(dest, over[0], over[1], over[2]));
        });
        s.at(b, () => {
          for (const m of swept(s, stops[i], stops[i + 1], 3.2)) {
            s.hit(m, i === 6 ? 7.3 : 2.4, { st: i === 6 ? "bleed" : "slow", t: i === 6 ? 4 : 0.52 });
          }
        });
      }
      s.at(2.18, () => stops.push(hand));
      s.draw(0.27, 2.65, (g, u, t) => {
        const i = min(7, max(0, spans.filter(v => v <= t).length - 1));
        const a = stops[i] ?? hand, b = stops[i + 1] ?? a;
        const f = clamp((t - spans[i]) / (spans[i + 1] - spans[i]));
        const p = mix(a, b, f);
        g.line(a,p,0.3,0x8327e8,0.72);
        g.line(a,p,0.07,0xf3eaff);
        for (let n = max(0, i - 3); n < i && n + 1 < stops.length; n++)
          g.line(stops[n], stops[n + 1], 0.12, 0x7433c9, 0.68 / (i - n));
        const point = (a: number, r: number) => add(p, cos(a) * r, sin(a) * 0.6 * r, sin(a) * 0.8 * r);
        for (let k = 0; k < 4; k++) {
          const angle = t * 17 + k * PI / 2;
          const tip = point(angle, 2.16), knee = point(angle + 0.85, 1.08), base = point(angle - 0.65,0.79);
          g.tri(tip, base, knee, 0x482654);
          g.tri(p, base, knee, 0x8c52a8);
          g.path([base,tip,knee],0.12,0xd7a6ff);
          g.path(path(9, q => point(angle - 1.36 * q, 2.16 - 0.36 * q)),0.13,0xb060fe,0.67);
        }
        g.orb(p,0.34,0x1c1536);
        g.glow(p,1.92,0x9229ff,0.82);
      });
      s.draw(2.18, 3.04, (g,u) => {
        for (const p of stops.slice(1,8)) g.glow(add(p,0,u * 1.6),0.6 + 1.3 * u,0x931de5,0.53 * fade(u,0));
      });
    },
  },
  ladino: {
    name: "Fio da Viúva",
    blurb: "Prende as vítimas em fios de veneno. A trama aperta duas vezes e o último nó dobra o dano em quem estiver abaixo de 40% de vida.",
    discharge: [1.63, 18.5],
    duration: 2.76,
    cast(s) {
      const victims = s.foes().filter(m => distance(s.pos(m)) <= 6.75);
      const vertex = (i: number, t: number) => circle(i * TAU / 8 + t * 0.39, 6.2 * (1 - 0.88 * clamp((t - 1.2) / 0.43) ** 2), 0.88 + (i % 2) * 1.86);
      s.draw(0, 2.1, (g, u, t) => {
        for (let i = 0; i < 8; i++) {
          const a = vertex(i,t), b = vertex(i + 3,t), tip = mix(a, b, ease((t - i * 0.038) / 0.41));
          g.line(a, tip, 0.046, 0xe5ffac, fade(u));
          g.line(a, vertex(i + 1,t), 0.092, 0x48df5d, fade(u));
          g.shard(add(a,0,-0.8),add(a,0,0.8),0.26,0x74dd66,fade(u));
          for (let j = 0; j < 3; j++) g.orb(mix(a,tip,(t + j / 3) % 1),0.081,0xedff5d,fade(u));
        }
        for (let j = 0; j < min(g.low ? 3 : 7, victims.length); j++) {
          const m = victims[j];
          if (!m.alive) continue;
          const p = add(s.pos(m),0,0.95);
          const r = max(0.08, 1.38 - clamp((t - 0.3) / 1.36) * 1.3);
          for (const k of both) {
            g.line(vertex(4 + k * 2, t), p,0.044,0x91f555,fade(u));
            g.ring(add(p,0,k * 0.24),r,0.052,0xb5ff5b,fade(u));
          }
        }
      });
      s.draw(1.63,2.76,(g,u) => {
        for (let i = 0; i < 24; i++) {
          const p = circle(i * 2.4, (3 + i % 5) * ease(u), 1.25 + 5 * sin(u * PI) - u * 2);
          g.glow(p, 0.74, 0x53f21e, 0.5 * fade(u));
          g.orb(p, 0.11 + (i % 4) * 0.035, 0xbbff44, fade(u));
        }
      });
      s.at(0.45, () => {
        for (const m of victims) if (m.alive) s.hit(m, 4.2, { st: "poison", t: 5 });
      });
      s.at(0.96, () => {
        for (const m of victims) if (m.alive) s.hit(m, 3.6, { st: "slow", t: 1.9 });
      });
      s.at(1.63, () => {
        for (const m of victims) if (m.alive) s.hit(m, m.hp / m.max < 0.4 ? 22 : 11, { st: "bleed", t: 4 });
      });
    },
  },
  monge: {
    name: "Sol na Palma",
    blurb: "Uma mão de ouro arranca o sol do chão. O impulso ergue pedras, e o astro despenca sobre os inimigos com uma onda de calor.",
    discharge: [2.05, 21],
    duration: 3.82,
    cast(s) {
      // O pulso descreve um arco. Falanges flexionam no recolhimento e
      // abrem em sequência no lançamento, quando a esfera ganha voo próprio.
      const wrist = (t: number): V => {
        const up = ease((t - 0.05) / 1.02), pitch = ease((t - 1.12) / 0.42);
        return [-5.2 + 1.1 * up + pitch, -3 + 6.5 * up + 1.2 * pitch, 1.65 - 1.7 * up + 2.13 * pitch];
      };
      const sun = (t: number): V => {
        const p = add(wrist(min(t, 1.23)), 1.23, 2.25, 0.3);
        const f = clamp((t - 1.23) / 0.82);
        return add(mix(p, [0,0.49,0], f * f), 0, sin(PI * f) * 3.1);
      };
      s.draw(0, 2.68, (g,u,t) => {
        const w = wrist(t), elbow = add(w,-3.4,-6,-1.7), palm = add(w,1.27,0.46,0.21);
        const a = fade(u,0.65);
        // Antebraço de bronze facetado, com nervuras douradas até o punho.
        const arm = (i: number, v: number): V => {
          const r = 1.19 + v * 0.43, b = TAU * i / 10 + 0.22 * v;
          return add(mix(w,elbow,v),r * cos(b),-0.52 * r * cos(b),r * sin(b));
        };
        for (let i = 0; i < 10; i++) {
          const tint = [0xb76a0e,0xef9d19,0xcc7d12,0xf9bd39,0xcf780b][i % 5];
          g.tri(arm(i,0),arm(i,1),arm(i+1,0),tint,a);
          g.tri(arm(i,1),arm(i+1,1),arm(i+1,0),tint,a);
          g.line(arm(i,0),arm(i,1),0.036,0xffdc73,a);
        }
        for (let i = 0; i < 4; i++) {
          const b = mix(w,elbow,0.11 + 0.085 * i);
          const band = path(22,q => add(b,1.55 * cos(TAU * q),-0.83 * cos(TAU * q),1.43 * sin(TAU * q)));
          g.path(band,i % 2 ? 0.11 : 0.27,i % 2 ? 0xffef97 : 0xffc320,a);
        }
        g.orb(palm,1.42,0xffaf29,a);
        for (let i = 0; i < 5; i++) {
          const thumb = i === 0, z = thumb ? -1.2 : (i - 2.5) * 0.71;
          let joint = add(palm,thumb ? -0.52 : 0.64,0.04,z);
          const curl = ease(t * 2) * (1 - ease((t - 1.11 - 0.035 * i) / 0.28));
          const size = [0.89,1.06,1.17,1.05,0.87][i];
          for (let j = 0; j < 3; j++) {
            const angle = (0.16 + j * 0.79) * curl + 0.21;
            const length = size * (1.1 - j * 0.17);
            const tip = add(joint, (thumb ? -0.62 : 1) * cos(angle) * length, sin(angle) * length, thumb ? -0.27 : z * (0.19 - 0.15 * curl));
            g.shard(add(joint,0,-0.13),tip,0.52 - 0.05 * j,j % 2 ? 0xf6a722 : 0xffcb53,a);
            g.orb(joint, 0.34 - 0.027 * j,0xffd577,a);
            g.line(add(joint,0.09,0.25),add(tip,0.09,0.25),0.072,0xffffc2,a);
            joint = tip;
          }
        }
      });
      s.draw(0.26, 2.2, (g,u,t) => {
        const p = sun(t), r = 1.57 * ease(u * 3) + 0.09 * sin(20 * t), f = fade(u,0.93);
        g.orb(p,r,0xffe490,f);
        g.glow(p,4.9,0xff9d0c,0.81 * f);
        for (let i = 0; i < (g.low ? 4 : 8); i++) {
          g.path(path(28,q => {
            const b = TAU * q + i * 0.8, a = t * 3.8 + i * 2.1;
            const width = r * (1.17 + 0.09 * sin(b * 4 + i + t * 10));
            return add(p,cos(b) * width, sin(b) * sin(a) * width, sin(b) * cos(a) * width);
          }),0.118,i % 2 ? 0xff6724 : 0xffffad,f);
        }
        if (t > 1.23) for (const k of both) g.path(path(12,q => add(sun(t - q * 0.38), k * r * 0.62)),0.44,0xff9422,0.56 * f);
      });
      s.draw(0.47, 3.82, (g,u,t) => {
        const q = clamp((t - 2.05) / 1.77);
        for (let i = 0; i < (g.low ? 16 : 35); i++) {
          const a = i * 2.4 + t * 0.56;
          const y = (2 + i % 6) * ease(u * 3) * (1 - q) + 7 * q - 11 * q * q;
          const rock = circle(a, (3 + i % 3) * (1 - 0.39 * u) + 6.6 * ease(q), y);
          const tip = add(rock,0.76 * sin(i + 5 * u),0.42,0.78 * cos(i + 5 * u));
          g.shard(rock,tip,0.18 + (i % 5) * 0.067,0x87502b,fade(u));
          g.line(rock,tip,0.065,0xffad18,fade(u));
        }
        if (q > 0) {
          g.glow([0,1,0], 8.8, 0xffb12e, 1 - q);
          for (let i = 0; i < 3; i++) g.ring([0,0.22 + i * q * 1.35,0], 9 * ease(q * 1.57) - i * 0.47 * ease(q), 0.43 - i * 0.11, i % 2 ? 0xff8525 : 0xffff77,fade(q));
        }
      });
      s.at(0.64, () => s.blast(C, 7, 5.5, { up: 2.1, st: "slow", t: 2 }));
      s.at(2.05, () => {
        s.blast(C, 8.6, 15.5, { knock: 3, st: "burn", t: 3 });
        s.core.mend(s.core.h.p.maxHp * 0.15);
      });
    },
  },
  lanceiro: {
    name: "Broca do Dragão",
    blurb: "A lança perfura o chão em espiral e emerge sob os pés do alvo. Os golpes da broca seguram a presa até a estocada vertical.",
    discharge: [1.53, 19.6],
    duration: 3.09,
    cast(s) {
      const axis = (t: number): V => {
        if (t < 0.67) {
          const u = clamp(t / 0.67);
          return add(mix(s.origin,C,u),0,1.32 + 5.5 * sin(u * PI) - u * 2.6);
        }
        return [0,-1 + ease((t - 1.43) / 0.31) * 10,0];
      };
      s.draw(0, 0.74, (g,u,t) => {
        const tip = axis(t), butt = axis(max(0,t - 0.26));
        g.shard(butt,tip,0.57,0x92f4ff);
        g.line(tip, butt,0.18,0x278aff);
        g.path(path(12,q => axis(t * q)),0.15,0x3cbbff,fade(u));
        g.glow(tip,1.9,0x279fff);
      });
      s.draw(0.54, 3.09, (g,u,t) => {
        const head = axis(t);
        const f = fade(u), lift = ease((t - 1.43) / 0.31);
        for (const k of both) {
          const coil = (q: number): V => {
            const b = q * PI * 4 - t * 13 + k * PI / 2;
            return circle(b, (1 - q) * (4.8 - 2 * lift) + 0.26, 0.2 + q * (1.1 + 5.5 * lift));
          };
          const n = g.low ? 23 : 37;
          g.path(path(n, coil),0.21,0x31baff,f);
          for (let i = 0; i < n; i++) {
            const a = coil(i / n), b = coil((i + 1) / n);
            const c = add(b, 0.24 * b[0],0.51,0.24 * b[2]);
            g.tri(a,b,c,i % 2 ? 0x277ad6 : 0x80dcff,f);
          }
          const horn = add(head, k * 1.36,-3.4);
          g.shard(add(head,0,-2),horn,0.39,0xd4efff,f);
          g.tri(horn,add(head,0,-4.76),add(head,0,-1.92),0x447bde,f);
        }
        if (lift > 0) {
          g.line([0,0,0],head,0.45,0xcafcff,f);
          g.shard(add(head,0,-4.12),head,0.92,0xa1d9ff,f);
          for (let i = 0; i < 7; i++) {
            const p = circle(2.4 * i + t, 2.6 + i % 3, 0.2);
            g.line(p,add(p,0,(i % 3 + 3) * lift),0.15,0x5591ff,f);
          }
          g.glow(head,2.4,0x2189ff,f);
        }
      });
      for (let j = 0; j < 4; j++) s.at(0.67 + 0.23 * j, () => {
        s.blast(C, 5.3, 2, { st: "slow", t: 0.75 });
        for (const m of s.foes()) if (distance(s.pos(m)) < 5.3) s.pull(m,C,0.62);
      });
      s.at(1.53, () => s.blast(C, 4.2, 11.6, { up: 4.7, st: "stun", t: 1.1 }));
    },
  },
  duelista: {
    name: "Rosa de Sete Espinhos",
    blurb: "Desafia uma presa. Cada estocada abre uma pétala sobre ela. O sétimo espinho estoura a rosa e fere quem estiver perto.",
    discharge: [1.97, 20.1],
    duration: 2.93,
    cast(s) {
      // O florete acompanha o adversário. Se ele cair, a rosa termina onde caiu.
      const prey = s.foes().filter(m => distance(s.pos(m)) <= 7).sort((a,b) => distance(s.pos(a)) - distance(s.pos(b)))[0];
      let last: V = [0,1.27,0];
      const center = () => prey?.alive && distance(s.pos(prey)) < 15 ? add(s.pos(prey),0,1.27) : last;
      const beat = [0.36,0.58,0.83,1.19,1.36,1.53,1.97];
      for (let j = 0; j < 7; j++) {
        const a = TAU * j * 3 / 7, hit = beat[j];
        s.draw(hit - 0.31, hit + 0.24, (g,u,t) => {
          const p = center(), sign = j % 2 ? -1 : 1;
          const reach = 6.3 - ease((t - hit + 0.25) / 0.25) * 7.7;
          const thrust = (q: number) => add(p,cos(a) * q, sin(a) * q * 0.51, sign * q * 0.84);
          const tip = thrust(reach), hilt = thrust(reach + 4.5);
          g.line(tip,hilt,0.09,0xfff4d0,fade(u));
          g.shard(hilt,thrust(reach + 1),0.14,0xe4788c,fade(u));
          g.line(add(hilt,-sin(a) * 0.7,cos(a) * 0.7),add(hilt,sin(a) * 0.7,-cos(a) * 0.7),0.16,0xffc058,fade(u));
          g.glow(tip,1.26,0xff1966,fade(u));
        });
        s.draw(hit, 2.93, (g,u,t) => {
          const p = center(), f = fade(u,0.64), burst = ease(t - 1.97);
          const tip = (v: number, k: number): V => {
            const r = (3.14 * v + 4 * burst) * ease((t - hit) * 4);
            const b = a + k * 0.48 * sin(PI * v) + 0.23 * v + t * 0.49;
            return add(p,cos(b) * r, sin(b) * r * 0.74 + 1.36 * v, sin(b) * r * 0.68 - sin(v * PI));
          };
          for (const k of both) {
            const edge = path(9,v => tip(v,k));
            g.path(edge,0.06,0xff88b9,f);
            for (let i = 0; i < 9; i++) g.tri(tip(0.55,0),edge[i],edge[i + 1],k > 0 ? 0xf52361 : 0xb51640,0.73 * f);
          }
          g.glow(p,0.92 + burst * 2.5,0xff477d,0.23 * f);
        });
        s.at(hit, () => {
          last = center();
          if (j < 6 && prey?.alive && distance(s.pos(prey)) < 15) s.hit(prey,2.1,{ st: "bleed", t: 3 });
          if (j === 6) s.blast(add(last,0,-1.27),5.5,9.3,{ st: "stun", t: 1.6 });
        });
      }
    },
  },
  gladiador: {
    name: "Ricochete do Coliseu",
    blurb: "O escudo atravessa a arena, bate nos pilares e muda de rumo a cada colisão. Você ganha força conforme a plateia vibra.",
    discharge: [2.19, 19.5],
    duration: 3.32,
    cast(s) {
      const pillars = Array.from({length: 10}, (_, i) => circle(i * TAU / 10, 6.21, 0));
      const turns = [0,5,6,1,2,7,8,3,4,9];
      const times = [0.38,0.73,0.81,1.14,1.22,1.52,1.61,1.87,1.94,2.19];
      const crossed = new Set<number>();
      s.draw(0,3.32,(g,u,t) => {
        for (let i = 0; i < pillars.length; i++) {
          const p = pillars[i], stamp = times[turns.indexOf(i)];
          const h = 4.6 * ease(t * 3.5 - i * 0.018) * fade(u,0.76);
          const pillar = add(p,0,h);
          g.shard(add(p,0,-1.3),add(pillar,0,0.58),0.69,0xac6230,fade(u));
          g.line(p,pillar,0.24,0xffb340,fade(u));
          g.ring(pillar,0.6,0.17,0xffde7b,fade(u));
          g.line(add(p,0,h * 0.29),add(pillars[(i + 1) % 10],0,h * 0.29),0.07,0xff9655,fade(u));
          if (t > stamp && t < stamp + 0.37) g.glow(add(p,0,1.2),3.7,0xff8c2d,clamp(1 - (t - stamp) / 0.37));
        }
      });
      for (let i = 1; i < turns.length; i++) {
        const a = pillars[turns[i - 1]], b = pillars[turns[i]];
        const start = times[i - 1], end = times[i];
        s.draw(start, end,(g,u,t) => {
          const p = add(mix(a,b,u),0,1.3);
          const edge = path(14,q => add(p,1.74 * cos(TAU * q),0.92 * sin(TAU * q),1.32 * sin(TAU * q)));
          disc(g,add(p,0,0.4,-0.4),edge,0xb34021,0xffc557,1);
          for (let j = 0; j < 6; j++) {
            const k = TAU * j / 6 + 13 * t;
            g.shard(p,add(p,1.84 * cos(k),sin(k),1.42 * sin(k)),0.14,0xffd243);
          }
          g.orb(p,0.49,0xffdc8c);
          g.line(add(a,0,1.3),p,0.4,0xfa6612,0.72);
        });
        if (i % 2 === 1) {
          s.at(start, () => crossed.clear());
          for (let j = 1; j <= 4; j++) s.at(start + (end - start) * j / 4, () => {
            for (const m of swept(s,mix(a,b,(j - 1) / 4),mix(a,b,j / 4),2.23)) {
              if (crossed.has(m.id)) continue;
              crossed.add(m.id);
              s.hit(m,3.9,{ st: "stun", t: 0.42 });
            }
          });
        }
      }
      s.at(0.24, () => s.core.play([{ at: 0, k: "buff", label: "Plateia de pé", t: 7, speed: 1.18, dr: 0.32 }],s.src));
      s.draw(2.19,3.32,(g,u) => {
        const p = add(mix(pillars[9],s.origin,ease(u)),0,1.2 + 3 * sin(u * PI));
        g.ring(p,1.68,0.33,0xffce5b,fade(u),"xy");
        g.orb(p,0.76,0xaf3216,fade(u));
      });
    },
  },
  arqueiro: {
    name: "Cometa da Alvorada",
    blurb: "Um arco de luz dispara uma flecha que atravessa a fileira inteira. Na queda, as penas explodem em dois leques de estilhaços.",
    discharge: [0.99, 20.8],
    duration: 3.27,
    cast(s) {
      const hand = add(s.origin,0,1.45), land: V = [0,0.35,0];
      const flight = (t: number) => {
        const q = clamp((t - 0.49) / 0.5);
        return add(mix(hand,land,q),0,2.8 * sin(PI * q),0.1);
      };
      s.draw(0,1.02,(g,u,t) => {
        const size = ease(t / 0.36), draw = t < 0.49 ? ease(t / 0.49) : 1 - ease((t - 0.49) / 0.12);
        const string = add(hand,0,0,-3.58 * draw);
        for (const k of both) {
          const wood = (v: number) => add(hand,k * 4.6 * size * v, k * 1.46 * v, 0.95 - 1.46 * v * v + 0.6 * sin(PI * 2.2 * v));
          g.path(path(22,wood),0.17,0xffd88e,fade(u));
          g.path(path(22,q => add(wood(q),0,0,0.28)),0.055,0x86ffc3,fade(u));
          g.line(string, wood(1),0.05,0xedffca,fade(u));
          for (let i = 0; i < 6; i++) {
            const p = wood(0.93 - i / 11);
            g.shard(p,add(p,k * (1.21 - i * 0.15),0.58,-0.62),0.21,0x7afcbb,fade(u));
          }
        }
        if (t < 0.49) g.line(string,add(hand,0,0.36,1.43),0.23,0xfbffc2);
      });
      s.draw(0.49,1.16,(g,u,t) => {
        const p = flight(t);
        const root = t < 0.59 ? mix(add(hand,0,0,-3.58),hand,clamp((t - 0.49) * 10)) : flight(t - 0.1);
        g.line(root,p,0.27,0xffffcd,fade(u));
        g.shard(root,p,0.42,0xd9ff77,fade(u));
        g.glow(p,2.38,0xb0ff34,fade(u));
        for (const k of both) {
          const rim = path(17,q => add(flight(t - 0.26 * q),k * sin(PI * q) * 0.83,q * 0.32));
          g.path(rim,0.18,0x77f556,fade(u));
          g.tri(p,add(root,k * 0.86,0.15),root,0xe8ffd0,fade(u));
        }
      });
      const hit = new Set<number>();
      for (let i = 1; i <= 6; i++) s.at(0.49 + i / 12, () => {
        const a = mix(s.origin,C,(i - 1) / 6), b = mix(s.origin,C,i / 6);
        for (const m of swept(s,a,b,3.12)) {
          if (hit.has(m.id)) continue;
          hit.add(m.id);
          s.hit(m,9.4,{ ranged: true, st: "slow", t: 2.2 });
        }
      });
      for (const k of both) {
        const time = k < 0 ? 0.99 : 1.36;
        const tip = (i: number, v: number): V => [k * 7.8 * cos(i * 0.23) * v, 0.62 + 3.6 * sin(PI * v), 7.8 * sin(i * 0.23) * v];
        s.draw(time,time + 1.91,(g,u) => {
          for (let i = -5; i <= 5; i++) {
            const q = ease(u / 0.7), p = tip(i,q);
            const root = tip(i,max(0,q - 0.32));
            g.line(p,root,0.074,0xafff8e,fade(u));
            for (let j = 0; j < (g.low ? 2 : 4); j++) {
              const n = mix(root,p,j * 0.19 + 0.23);
              g.tri(n,add(n,-k * 0.32,0.33,0.35),add(n,k * 0.53),i % 2 ? 0xebffd5 : 0xffd674,fade(u));
            }
            g.glow(p,0.79,0xb5ff72,fade(u));
          }
        });
        const clipped = new Set<number>();
        for (let j = 1; j <= 6; j++) s.at(time + j * 0.13, () => {
          const inner = ease((j - 1) * 0.13 / 1.337) * 7.8, outer = ease(j * 0.13 / 1.337) * 7.8;
          for (const m of s.foes()) {
            const [x,y,z] = s.pos(m), r = hypot(x,z);
            if (clipped.has(m.id) || r < inner - 1.4 || r > outer + 1.4 || k * x < 0.32 * r - 1.8 || abs(y) > 4) continue;
            clipped.add(m.id);
            s.hit(m,5.7,{ ranged: true, st: "bleed", t: 3 });
          }
        });
      }
    },
  },
  pistoleiro: {
    name: "Seis ao Meio-Dia",
    blurb: "A mira reparte seis tiros entre os inimigos próximos. O último vale por três e deixa o tambor cheio.",
    discharge: [1.94, 22.4],
    duration: 2.84,
    cast(s) {
      const queue = s.foes().filter(m => distance(s.pos(m)) < 12).sort((a,b) => distance(s.pos(a)) - distance(s.pos(b))).slice(0,6);
      const hand = add(s.origin,0,1.29);
      const fired = [0.53,0.77,0.98,1.16,1.31,1.94];
      const targets = fired.map((_,i) => queue[i % max(1,queue.length)]);
      const point = (i: number): V => {
        const m = targets[i];
        return m?.alive ? add(s.pos(m),0,m.crown * m.scale * 0.54) : [0,1.3,0];
      };
      s.draw(0,2.32,(g,u,t) => {
        const axis: V = [0,4.62,1.61], f = fade(u,0.86);
        const shot = fired.filter(time => time <= t).length;
        const spin = shot ? shot - 1 + ease((t - fired[shot - 1]) / 0.135) : 0;
        disc(g,axis,path(24,q => add(axis,2.12 * cos(q * TAU),2.12 * sin(q * TAU))),0x4b2b14,0xfac244,0.88 * f);
        g.ring(axis,1.95,0.086,0xfff2b5,f,"xy");
        for (let i = 0; i < 6; i++) {
          const a = (i - spin) * PI / 3;
          const p = add(axis,1.29 * sin(a),1.29 * cos(a),-0.12);
          g.orb(p,0.46,i < shot ? 0x1b120e : i === 5 ? 0xfa4811 : 0xffc045,f);
          g.ring(p,0.52,0.066,0xfadc86,f,"xy");
        }
      });
      fired.forEach((time,i) => {
        const color = i === 5 ? 0xff4025 : 0xffba2f;
        const from = add(hand,i % 2 ? -0.48 : 0.48,0.14);
        let mark: V = [0,1.1,0];
        s.draw(time - 0.46,time,(g,u) => {
          const p = point(i), r = (1 - ease(u)) * 1.5 + (i === 5 ? 0.99 : 0.6);
          g.ring(p,r,0.057,color,1,"xy");
          for (let j = 0; j < 4; j++) {
            const a = j * PI / 2 + u * PI / 2;
            g.line(add(p,r * cos(a),r * sin(a)),add(p,1.65 * r * cos(a),1.65 * r * sin(a)),0.082,color);
          }
        });
        s.at(time,() => {
          if (!targets[i]?.alive || distance(s.pos(targets[i])) > 16) {
            const next = s.foes().find(m => distance(s.pos(m)) < 12);
            if (next) targets[i] = next;
          }
          mark = point(i);
          const m = targets[i];
          if (m?.alive && distance(s.pos(m)) <= 16) s.hit(m,i === 5 ? 8.4 : 2.8,{ ranged: true, knock: i === 5 ? 2.4 : 0 });
          if (i === 5) s.core.play([{ at: 0, k: "reload" }], s.src);
        });
        s.draw(time,time + (i === 5 ? 0.87 : 0.47),(g,u) => {
          const f = fade(u,0.13);
          g.line(from,mark,i === 5 ? 0.44 : 0.12,color,f);
          g.line(from,mark,0.064,0xfffce7,f);
          g.glow(from,1.32,color,f);
          g.glow(mark,i === 5 ? 4 : 1.66,color,f);
          const shell = add(from,(i % 2 ? -1 : 1) * 2.82 * u,3 * u - 4.2 * u * u,-u * 0.92);
          g.shard(shell,add(shell,0.45 * cos(17 * u),0.45 * sin(17 * u)),0.12,0xfac959,f);
        });
      });
    },
  },
  engenheiro: {
    name: "Canhão de Órbita",
    blurb: "Bobinas travam a posição do alvo. O raio perfura a área e sobreaquece a cada pulso, até o reator descarregar.",
    discharge: [2.39, 20.3],
    duration: 3.58,
    cast(s) {
      const target = s.foes().find(m => distance(s.pos(m)) < 1);
      let lock = C;
      const focus = (t: number) => t < 0.89 && target?.alive && distance(s.pos(target)) <= 10 ? s.pos(target) : lock;
      s.draw(0,3.21,(g,u,t) => {
        const f = fade(u,0.81), p = focus(t);
        const spin = 0.3 * t + min(t,2.37) ** 2 * 2;
        const down = 10.6 - 2.14 * ease(1.8 * t) + 3 * ease((t - 2.39) / 0.82);
        const hub = add(p,0,down);
        for (let i = 0; i < 6; i++) {
          const a = i * PI / 3 + spin, d = 1.76 + 2.44 * (1 - ease(t * 1.18));
          const node = (radius: number, y: number): V => add(hub,radius * cos(a),y,radius * sin(a));
          const boot = node(d,-1.32), head = node(d * 1.43,1.64);
          g.shard(boot,head,0.94,0x354054,f);
          g.shard(node(d - 0.17,-1.46),node(d * 1.43,0.12),0.34,0xff8229,f);
          g.line(node(d,-1.44),node(d * 1.43,1.64),0.13,0xffbd66,f);
          g.line(hub,node(d * 1.43,0.51),0.23,0x5edbff,f);
          if (t > 0.55 && t < 2.39) g.line(boot,add(p,0,0.21),0.061,0xff5324,f);
        }
        for (let i = 0; i < 3; i++) {
          const h = 6.32 - i * 1.27 + sin(t * 7 - i * 0.32) * 0.21;
          const color = i === 1 ? 0xff8a27 : 0x71eaff;
          g.ring(add(p,0,h),1.28 + i * 0.12,0.17,color,f);
          g.ring(add(p,0,h - 0.27),1.28 + i * 0.12,0.065,color,f);
        }
        g.orb(hub,1.19,0x395675,f);
        g.glow(add(hub,0,-1.4),3.6,0xff941b,f);
      });
      s.draw(0,2.43,(g,u,t) => {
        const p = add(focus(t),0,0.18);
        for (let i = 0; i < 4; i++) {
          const a = i * PI / 2, r = 3.4 + 2 * (1 - ease(t / 0.89));
          const b = add(p,r * sin(a + PI / 4),0,r * cos(a + PI / 4));
          g.path([add(b,-1.25 * sin(a + PI / 4),0),b,add(b,0,0,-1.25 * cos(a + PI / 4))],0.16,0xff6c20);
        }
        if (t < 0.89) g.line(p,add(p,0,8.42),0.07,0xff4b23);
        else {
          const power = (t - 0.89) / 1.54;
          const w = 0.44 + power * 1.16 + 0.28 * sin(TAU * (t - 0.89) / 0.2);
          g.line(p,add(p,0,8.46),w,0xff6b14);
          g.line(p,add(p,0,8.46),w * 0.44,0xffffc5);
          g.glow(p,2 + 4 * power,0xfb9122);
          for (const k of both) g.path(path(33,q => {
            const a = 3.8 * TAU * q - t * 17;
            return add(p,k * cos(a) * w,8.2 * q,k * sin(a) * w);
          }),0.12,0xffbf65);
        }
      });
      s.at(0.89,() => {
        if (target?.alive && distance(s.pos(target)) <= 10) lock = s.pos(target);
      });
      for (let i = 0; i < 8; i++) s.at(0.89 + 0.2 * i, () => s.blast(lock,3.4,0.97 + i * 0.24,{ ranged: true, st: "slow", t: 0.7 }));
      s.at(2.39,() => s.blast(lock,6.6,8.3,{ st: "burn", t: 5, knock: 1.9 }));
      s.draw(2.39,3.58,(g,u) => {
        for (let i = 0; i < 22; i++) {
          const q = circle(i * 2.4,6.6 * ease(u * 1.3),0.12 + sin(u * PI) * (1 + i % 3));
          const p = add(lock,...q);
          g.shard(p,add(p,0.46 * cos(i),0.37 * sin(11 * u),0.56 * sin(i)),0.22,0xff8b23,fade(u));
          g.line(p,mix(lock,p,0.81),0.103,0xffd17d,fade(u));
        }
      });
    },
  },
  domador: {
    name: "Garra da Tempestade",
    blurb: "Uma águia mergulha, ergue a presa e a solta sobre a matilha. Seu companheiro recupera vida e parte para o ataque.",
    discharge: [2.13, 20.5],
    duration: 3.62,
    cast(s) {
      const course = (t: number): V => {
        const dive = clamp(t / 0.85), rise = ease((t - 0.85) / 1.06), away = clamp((t - 1.91) / 1.71);
        return [
          4 * sin(PI * dive) + away * away * 11,
          2.17 + 6.76 * (1 - dive) ** 2 + rise * 4.8 + 3 * away,
          9 * (1 - dive) - 0.63 * rise + 11 * away * away,
        ];
      };
      s.draw(0,3.62,(g,u,t) => {
        const p = course(t), f = fade(u,0.78);
        const lift = ease((t - 0.85) / 0.74);
        const flap = t < 0.85 ? 0.21 + 0.44 * t : sin((t - 0.85) * 8.6 + PI / 2) * 0.83;
        const reach = 0.81 + 0.16 * cos((t - 0.85) * 8.6);
        g.shard(add(p,0,0.12,2.64),add(p,0,0.56,-1.57),1.18,0x814326,f);
        const face = add(p,0,0.62,-1.27);
        g.orb(face,0.72,0xffe6b1,f);
        g.shard(add(face,0,0.12,-0.44),add(face,0,-0.31,-1.17),0.36,0xeaa434,f);
        g.shard(add(face,0,-0.21,-1.02),add(face,0,-0.68,-0.96),0.12,0xffbe2e,f);
        for (let j = -3; j <= 3; j++)
          g.shard(add(p,0,0.06,1.31),add(p,j * 0.47,0.59 + sin(3 * t) * 0.35,3.8 - 0.25 * abs(j)),0.32,0xe1a66c,f);
        for (const k of both) {
          const eye = add(face,k * 0.41,0.09,-0.55);
          g.line(eye,add(eye,k * 0.33,0.17,0.16),0.16,0x441909,f);
          g.glow(eye,0.34,0xff6e12,f);
          const shoulder = add(p,k * 0.56,0.39,-0.53);
          const elbow = add(shoulder,k * 2.52 * reach,1.24 * flap,0.64);
          const wrist = add(elbow,k * 2.29 * reach,1.75 * flap,-0.86);
          const wingtip = add(wrist,k * 2.93 * reach,2.25 * flap + 0.36,0.65);
          const spine = (v: number): V => v < 0.32 ? mix(shoulder,elbow,v / 0.32) : v < 0.63 ? mix(elbow,wrist,(v - 0.32) / 0.31) : mix(wrist,wingtip,(v - 0.63) / 0.37);
          g.path([shoulder,elbow,wrist,wingtip],0.16,0xffd167,f);
          const n = g.low ? 11 : 17;
          for (let i = 0; i < n; i++) {
            const v = i / n, root = spine(v), next = spine((i + 1) / n);
            const end = add(root,k * (0.5 + 1.53 * v),-0.54 + 0.36 * sin(t * 8.6 - v),2.48 + sin(PI * v) - v * v);
            const tip = add(end,k * 0.48,-0.44,0.57);
            const vein = mix(root,next,0.51);
            g.tri(root,next,end,i % 2 ? 0xc78037 : 0x975332,f);
            g.tri(next,end,tip,i % 2 ? 0x874323 : 0xe89a55,f);
            g.tri(vein,add(end,-k * 0.43,0.06,0.21),tip,0xffc968,0.84 * f);
            g.line(vein,end,0.043,0xffd689,f);
            if (i % 4 === 0) {
              const wake = path(9,q => add(course(t - min(t,0.43) * q),tip[0] - p[0],tip[1] - p[1] + q,tip[2] - p[2] + 1.56 * q));
              g.path(wake,0.069,0x66edff,0.74 * f);
            }
          }
          const foot = add(p,k * (0.56 + 0.41 * (1 - lift)),-1.11,0.05);
          g.shard(add(p,k * 0.57),foot,0.28,0xffac45,f);
          for (let j = -1; j <= 1; j++) {
            const toe = add(foot,j * 0.36,-0.42,-0.61);
            g.shard(foot,toe,0.138,0xffd56b,f);
            g.shard(toe,add(toe,-k * 0.32,-0.13,0.18),0.102,0x644133,f);
          }
        }
      });
      s.draw(0.68,2.25,(g,u) => {
        for (let i = 0; i < 6; i++) {
          g.path(path(19,q => circle(i * PI / 3 + 9 * u - 2 * q,2.8 + 2 * q + u,0.32 + 6 * u * (1 - q))),0.11,0x65e9fa,0.69 * fade(u));
        }
      });
      s.at(0.39, () => s.core.play([{ at: 0, k: "command", heal: 0.6 }],s.src));
      s.at(0.85, () => {
        s.blast(C,5.5,7.7,{ st: "stun", t: 1.5, up: 3.5 });
        for (const m of s.foes()) if (distance(s.pos(m)) < 5.5) s.pull(m,C,2.1);
      });
      s.at(2.13, () => s.blast(C,6.2,12.8,{ st: "bleed", t: 4, knock: 2.1 }));
      s.draw(2.13,3.5,(g,u) => {
        for (let i = 0; i < (g.low ? 12 : 24); i++) {
          const p = circle(i * 2.4 + 0.49 * u,6 * ease(u),0.28 + (2.4 + i % 4) * sin(u * PI));
          const tip = add(p,0.83 * sin(i + u * 7),0.93 * cos(i + u * 7),0.37);
          g.shard(p,tip,0.21,i % 2 ? 0xffd186 : 0x71eaff,fade(u));
          g.line(p,tip,0.056,0xfff7df,fade(u));
        }
      });
    },
  },
};
