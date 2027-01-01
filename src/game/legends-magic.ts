import type { ClassId } from "./classes";
import type { Legend, V, Stage, Ink } from "./legend-stage";
import type { Mob } from "./horde";

// Desenho em coordenadas locais. Somente os eventos em segundos decidem acertos.
// As curvas e superfícies usam a mesma escala dos testes de distância.
const { sin, cos, PI, abs, min, max, hypot } = Math;
const TAU = PI * 2;
const O: V = [0, 0, 0];
const white = 0xfffbeb;
const sat = (u: number) => min(1, max(0, u));
const ease = (u: number) => 1 - (1 - sat(u)) ** 3;
const fade = (u: number) => sat(u * 7) * sat((1 - u) * 4);
const mix = (a: V, b: V, u: number): V => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const shift = (p: V, x: number, y: number, z: number): V => [p[0] + x, p[1] + y, p[2] + z];
const polar = (a: number, r: number, y: number): V => [cos(a) * r, y, sin(a) * r];
const dist = ([x, , z]: V) => hypot(x, z);
const curve = (n: number, fn: (u: number) => V) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
const near = (s: Stage, radius: number) => s.foes().filter(m => dist(s.pos(m)) <= radius + m.scale * .25);
const chest = (s: Stage, m: Mob) => shift(s.pos(m), 0, min(3, (m.crown || 1.6) * (m.scale || 1) * .56), 0);

/** Cada pétala tem duas faces dobradas pela nervura. Nasce quase vertical
 * e abre de dentro para fora, com a ponta mais lenta que a base. */
function petal(g: Ink, a: number, length: number, angle: number, width: number, opacity: number, inner: boolean) {
  let A: V = [0, .17, 0], B = A, C = A;
  const steps = g.low ? 4 : 8;
  for (let j = 1; j <= steps; j++) {
    const f = j / steps;
    const w = sin(PI * f) ** .85 * width;
    const p = polar(a, length * f * sin(angle * (1.2 - f * .29)), .17 + length * f * cos(angle * (1.2 - f * .29)) + f ** 4 * .55);
    const l = shift(p, w * sin(a), w * .28, -w * cos(a));
    const r = shift(p, -w * sin(a), w * .28, w * cos(a));
    const m = shift(p, 0, -w * .11, 0);
    const tint = inner ? 0x72edff : 0x2281ff;
    g.tri(A, l, B, tint, opacity * .56);
    g.tri(B, l, m, tint, opacity * .5);
    g.tri(B, m, r, 0x58c4ff, opacity * .38);
    g.tri(B, r, C, 0xa3faff, opacity * .42);
    g.line(A, l, .045, 0xa1f8ff, opacity);
    g.line(C, r, .045, 0xa1f8ff, opacity);
    if (!g.low) g.line(B, m, .032, 0xc5ffff, opacity * .9);
    A = l; B = m; C = r;
  }
}

export const MAGIC: Partial<Record<ClassId, Legend>> = {
  piromante: {
    name: "Caldeira do Primeiro Sol",
    blurb: "O chão abre em brasa. A erupção lança os inimigos para o alto e a lava cai de volta.",
    discharge: [1.1, 20],
    duration: 3.65,
    cast(s) {
      // Três queimaduras espaçadas ativam a combustão do piromante.
      s.at(.48, () => s.blast(O, 7, 4, { st: "burn", t: 4 }));
      s.at(1.1, () => s.blast(O, 7, 11, { up: 3, st: "burn", t: 4 }));
      s.at(2.38, () => s.blast(O, 8, 5, { st: "burn", t: 4, knock: 1.7 }));
      s.draw(0, 3.65, (g, u, t) => {
        const hot = 0xff5620, gold = 0xffcc38, o = fade(u);
        const h = 1.9 * ease(t / .85) * sat((3.4 - t) * 2);
        for (let i = 0; i < 12; i++) {
          const a = i * TAU / 12;
          const b = polar(a, 3.7, .08), c = polar(a + TAU / 12, 3.7, .08);
          const rim = polar(a + .27, 2.4, h * (1 + .34 * cos(i * 3)));
          g.tri(b, c, rim, 0x4d1b23, o);
          g.shard(b, rim, .5, 0x381d2c, o);
          g.line(b, rim, .11, hot, o);
          g.path(curve(6, f => polar(a + sin(18 * f + i) * .11, f * 7 * ease(t * 2.1), .13)), .16 + .05 * sin(17 * t + i), i % 3 ? hot : gold, o);
        }
        const top = 11 * ease((t - 1) / .42) * sat((2.32 - t) * 1.6);
        if (top > 0) {
          g.glow([0, 2, 0], 7, hot, .88);
          for (let i = 0; i < (g.low ? 9 : 20); i++) {
            const a = i * 2.4 + t * .7;
            const p = polar(a, 1.4, .1);
            const q = polar(a, 1.3 + sin(i * 91), top * (.78 + .24 * sin(i + t * 6)));
            g.shard(p, q, .74, i % 3 ? 0xff6414 : gold, .84);
            g.line(p, q, .16, 0xffb547, .53);
          }
        }
        const f = sat((t - 1.1) / 1.28);
        for (let i = 0; i < (g.low ? 15 : 32); i++) {
          const pos = (v: number) => polar(2.4 * i, v * (2 + 5.6 * abs(sin(i))), .3 + v * (1 - v) * (24 + 12 * cos(i)));
          const p = pos(f), k = sat((2.9 - t) * 3) * sat(f * 10);
          g.shard(shift(p, -.24, -.33, .15), shift(p, .24, .42, -.15), .28, 0x3b1824, k);
          g.line(pos(max(0, f - .1)), p, .24, hot, k);
          g.glow(p, .95, gold, .83 * k);
          if (t >= 2.38) g.line(p, shift(p, cos(i), (t - 2.38) * 4, sin(i)), .12, gold, o);
        }
      });
    },
  },
  criomante: {
    name: "Lótus do Zero Absoluto",
    blurb: "O botão aprisiona a presa no gelo. Quando floresce, a onda rasga a planície.",
    discharge: [1.52, 15],
    duration: 3.7,
    cast(s) {
      s.at(.68, () => s.blast(O, 7.6, 4, { st: "freeze", t: 3.4 }));
      // O dano viaja junto com a borda de gelo. Cada alvo só pode quebrar uma vez.
      const broken = new Set<Mob>();
      for (let i = 0; i <= 12; i++) s.at(1.52 + i * .06, () => {
        const radius = .8 + i;
        for (const m of near(s, radius)) if (!broken.has(m)) {
          broken.add(m);
          s.hit(m, 11, { st: "chill", t: 3.2, up: 1.3, knock: 2 });
        }
      });
      s.draw(0, 3.7, (g, u, t) => {
        const alpha = fade(u);
        const rise = ease(t * 1.15);
        const open = ease((t - 1.07) * 1.75);
        const size = rise * (1 + .16 * open) * sat((3.65 - t) / .74);
        for (let i = 0; i < 8; i++) {
          const a = i * PI / 4 + t * .18;
          petal(g, a, size * 6, .29 + open * 1.05, size * 1.38, alpha, false);
          petal(g, a + PI / 8, size * 4.4, .15 + open * .89, size * .98, alpha, true);
          if (!g.low && !(i % 2)) petal(g, a - t * .64, size * 3.3, .08 + open * .55, size * .72, alpha, true);
        }
        g.glow([0, 2.3, 0], 5 * size, 0x319aff, .84 * alpha);
        const burst = sat((t - 1.52) / .72);
        if (burst > 0) {
          const r = .8 + 12 * burst;
          for (let j = 0; j < 3; j++) g.ring([0, .55 + j * .36, 0], r - j * .27, j === 0 ? .31 : .09, j ? 0x48a7ff : 0xddffff, 1 - burst ** 4);
          g.glow([0, .7, 0], 10, 0x92eaff, (1 - burst) ** 2);
        }
        for (let i = 0; i < (g.low ? 18 : 46); i++) {
          const f = (1 + u * 1.65 + i * .511 + sin(i * 6.89)) % 1;
          const p = polar(i * 3.025 + t * .3, 2 + 5 * f + burst * 4, .25 + f * 7);
          g.shard(p, shift(p, .12, .27, -.09), .083, 0xd4fbff, alpha * sin(PI * f));
        }
      });
    },
  },
  eletromante: {
    name: "Circuito de Fulminação",
    blurb: "Três para-raios fecham o circuito pelos inimigos. Quanto mais condutores, maior a descarga.",
    discharge: [1.84, 19.2],
    duration: 3.1,
    cast(s) {
      const posts = [0, 1, 2].map(i => polar(i * TAU / 3 + PI / 2, 6, 5.2));
      const live: V[][] = [];
      for (let i = 0; i < 3; i++) s.at(.46 + .41 * i, () => {
        const chain = near(s, 8).sort((a, b) => dist(s.pos(a)) - dist(s.pos(b))).slice(0, 10);
        if (i % 2) chain.reverse();
        const route = chain.length ? chain.map(m => chest(s, m)) : [[0, .8, 0] as V];
        live[i] = [posts[i], ...route, posts[(i + 1) % 3]];
        for (const m of chain) s.hit(m, 3.4, { st: "stun", t: .52 });
      });
      s.at(1.84, () => s.blast(O, 8, 9 + min(4, max(0, near(s, 8).length - 1)), { st: "stun", t: 1.7 }));
      s.draw(0, 3.1, (g, u, t) => {
        const o = fade(u);
        function arc(a: V, b: V, k: number) {
          const points = curve(g.low ? 6 : 9, f => {
            const j = sin(PI * f) * .62, q = f * 84 + Math.floor(t * 22) * 1.6;
            return shift(mix(a, b, f), j * sin(q), j * cos(q * 7), j * sin(q * 3));
          });
          g.path(points, .38, 0x7356ff, k * .48);
          g.path(points, .071, 0xecffff, k);
        }
        posts.forEach(([x, y, z], i) => {
          const p: V = [x, y * ease((t - i * .06) * 3.2), z];
          g.shard([x, 0, z], p, .49, 0x5547bf, o);
          for (let j = 1; j <= 4; j++) g.path(curve(g.low ? 9 : 15, f => shift(p, cos(TAU * f) * (.38 + .06 * j), -.52 * j, sin(TAU * f) * (.38 + .06 * j))), .069, 0xafa3ff, o);
          g.glow(p, 1.5, 0xc8ddff, o);
          const charge = sat(1 - (t - .46 - .41 * i) / .55);
          if (live[i] && charge) live[i].slice(1).forEach((q, j) => arc(live[i][j], q, charge));
          if (t >= 1.72 && t < 2.55) arc(p, [0, 1, 0], sat((2.55 - t) * 2));
        });
        if (t >= 1.84 && t < 2.55) {
          const k = sat((2.55 - t) * 2);
          for (let j = -1; j <= 1; j++) arc([j * 5, 21, j * 2], [0, .1, 0], k);
          g.glow([0, 1, 0], 8, 0xbab5ff, k);
        }
      });
    },
  },
  arcanista: {
    name: "Horizonte de Eventos",
    blurb: "Um vórtice torce o espaço, arrasta tudo para o feixe e colapsa em fogo violeta.",
    discharge: [2.03, 21.5],
    duration: 3.85,
    cast(s) {
      const gate: V = [1.3, 6.4, 4.3];
      const focus: V = [0, .8, 0];
      for (let i = 0; i < 10; i++) s.at(.25 + .17 * i, () => {
        for (const m of near(s, 11)) {
          s.pull(m, O, min(1.3, dist(s.pos(m)) * .5));
          if (i === 0) s.hit(m, 3, { st: "slow", t: 2.5 });
          if (i >= 5 && dist(s.pos(m)) <= 5) s.hit(m, 1.5);
        }
      });
      s.at(2.03, () => s.blast(O, 8, 11, { st: "burn", t: 3.2, up: 2.2 }));
      s.draw(0, 3.85, (g, u, t) => {
        const o = fade(u);
        const r = ease(t * 1.5) * sat((2.42 - t) / .48);
        if (r > 0) {
          g.orb(gate, r * 1.9, 0x030008);
          g.glow(gate, 6 * r, 0x6423fe, .15);
          const n = g.low ? 10 : 19;
          for (let i = 0; i < n; i++) {
            const path = curve(g.low ? 15 : 25, f => {
              const a = i * TAU / n + f * (5 + sin(i)) + 1.85 * t + .22 * sin(i + f * 4 + t);
              const d = r * (1.19 + f * (3.15 + .66 * sin(33 * i)) + .19 * sin(6 * a + 4 * i));
              return shift(gate, cos(a) * d, sin(a) * d * .83, -sin(a) * d * .56);
            });
            g.path(path, r * (i % 2 ? .055 : .33), i % 3 ? 0x6010eb : 0xeb9fff, o * (i % 2 ? .72 : .42));
            g.glow(path[6], .89 * r, 0xb613ff, o * .56);
          }
          const reach = ease((t - .78) * 3.3);
          if (reach > 0) {
            const d = .85 * r * reach;
            g.shard(gate, mix(gate, focus, reach), d * 1.5, 0x15052f);
            for (let i = 0; i < 8; i++) {
              const path = curve(g.low ? 11 : 23, f => {
                const a = 14 * t - f * 11 + i * PI / 4 + .19 * sin(24 * f + t * 11);
                const v = d * (1.48 - .76 * sin(PI * f) + .18 * cos(a * 4 + 11 * f));
                return shift(mix(gate, focus, f * reach), cos(a) * v, sin(a) * v * .71, -sin(a) * v * .71);
              });
              g.path(path, d * (i % 2 ? .09 : .46), i % 2 ? 0xffceff : 0x7700ff, .72);
            }
          }
        }
        if (t > 1.01) {
          const b = ease((t - 2) * 1.85), h = ease((t - 1.01) * 6) * o;
          for (let i = 0; i < (g.low ? 16 : 36); i++) {
            const a = i * 2.4 + .57 * t;
            const rad = 1.7 + b * (3 + 2.7 * sin(i)) + .5 * sin(i * 19);
            const p = polar(a, rad, .08);
            const q = polar(a + .14, rad + .7, h * (1.9 + b + 1.35 * sin(t * 14 + i * 3.71)));
            g.shard(p, q, .56 * h, i % 2 ? 0xb51aff : 0x6009d8, o);
            g.line(p, mix(p, q, .66), .18, 0xffc6ff, h);
          }
          g.glow(focus, h * (3 + 8 * sin(b * PI)), 0xe16eff, h);
        }
      });
    },
  },
  necromante: {
    name: "Ossário do Rei Sem Pele",
    blurb: "Costelas gigantes se fecham sobre a presa. Vista a forma de lich e erga um esqueleto por vítima, até quatro.",
    discharge: [1.92, 18.5],
    duration: 4.15,
    cast(s) {
      const graves: V[] = [];
      s.at(.55, () => {
        s.core.play([{ at: 0, k: "form", form: "lich", t: 11 }], s.src);
        for (const m of near(s, 8.4)) {
          if (graves.length < 4) graves.push(s.pos(m));
          s.hit(m, 5.5, { st: "curse", t: 6 });
        }
      });
      // Compressores laterais. As duas fileiras convergem sobre a coluna vertebral.
      for (let i = 0; i < 6; i++) s.at(.78 + .16 * i, () => {
        for (const m of near(s, 8.4)) {
          const [x, , z] = s.pos(m);
          s.pull(m, [0, 0, z * .7], min(1.25, abs(x) * .62));
        }
      });
      s.at(1.92, () => {
        s.blast(O, 7, 13, { st: "fear", t: 1.2 });
        if (graves.length) s.core.play([{ at: 0, k: "summon", ally: "esqueleto", n: graves.length, t: 12 }], s.src);
      });
      s.draw(0, 4.15, (g, u, t) => {
        const bone = 0xcdce99, soul = 0x62ffb7, o = fade(u);
        const fall = sat((t - 2.72) / 1.4) ** 2;
        const spine = ease((t - .1) * 1.4);
        for (let k = 0; k < 11; k++) {
          const z = k - 5;
          const grow = ease((t - .06 * abs(z)) * 1.5);
          const grasp = ease((t - .8 - abs(z) * .09) * 1.45);
          const h = grow * (5.9 - z * z * .1) * (1 - fall);
          g.shard([0, h - .45, z - .5], [0, h, z + .5], .55 * spine, bone, o);
          for (const side of [-1, 1]) {
            const rib = curve(g.low ? 5 : 9, f => {
              const theta = PI * f * (.66 + grasp * .28);
              return [side * (sin(theta) * (4 - .055 * z * z) + f * (1 - grasp) * 4) * grow, h * (.5 + .5 * cos(theta)), z + f * .7];
            });
            for (let j = 1; j < rib.length; j++) {
              const l = rib[j - 1], r = rib[j];
              g.shard(mix(l, r, -.17), mix(l, r, 1.34), .235, 0xb8a987, o);
            }
            g.path(rib.map(p => shift(p, -.14 * side, .02, 0)), .044, soul, o * .43);
            g.shard(rib[rib.length - 2], shift(rib[rib.length - 1], -.6 * side, -.57, .16), .22, bone, o);
          }
        }
        const skull: V = [0, (3.6 + .48 * sin(t * 2)) * spine * (1 - fall), -3.75];
        g.orb(skull, 1.92 * spine, 0xb6caa6, o);
        for (const side of [-1, 1]) {
          const eye = shift(skull, side * .73, 0, -1.62);
          g.orb(eye, .57, 0x101d20, o);
          g.glow(shift(eye, 0, 0, -.59), .77, soul, o);
          for (let i = 0; i < 3; i++) {
            const tooth = shift(skull, side * (.16 + i * .32), -1, -1.42);
            g.shard(tooth, shift(tooth, 0, -1 - .35 * sin(i), -.18), .21, bone, o);
          }
        }
        for (const p of graves) {
          const f = sat((t - .55) / 1.37);
          const fly = (k: number): V => shift(mix(p, skull, k), sin(PI * k) * 2.4, .4 + 2 * sin(k * PI), 0);
          g.path(curve(12, j => fly(f * j)), .06, soul, o * (1 - fall) * .68);
          g.glow(fly(f), 1.2, soul, o * (1 - f * .88));
        }
        if (t >= 1.92) g.glow([0, 1.5, 0], 6.6, soul, .39 * sat(1 - (t - 1.92) * 1.7));
      });
    },
  },
  bruxo: {
    name: "O Olho que Não Dorme",
    blurb: "O olhar marca cada vítima. Quando a pálpebra fecha, a maldição cobra mais pelo dano que você causou.",
    discharge: [2.24, 17],
    duration: 3.35,
    cast(s) {
      const debts = new Map<Mob, number>();
      const eye: V = [0, 5.4, 2.2];
      s.at(.55, () => {
        for (const m of near(s, 9)) {
          s.hit(m, 5, { st: "curse", t: 6 });
          if (m.alive) debts.set(m, m.hp);
        }
      });
      s.at(2.24, () => {
        for (const m of s.foes()) {
          const start = debts.get(m);
          if (start === undefined) continue;
          const due = sat((start - m.hp) / max(.1, s.src.power * 8));
          s.hit(m, 12 + 7 * due, { st: "fear", t: 2 });
        }
      });
      s.draw(0, 3.35, (g, u, t) => {
        const open = ease(t * 1.8) * (1 - sat((t - 2) / .24) ** 2), o = fade(u);
        const iris = shift(eye, sin(t * 6) * .47, -.19, -.55);
        if (open > 0) {
          for (const side of [-1, 1]) {
            const lid = curve(26, f => shift(eye, (f - .5) * 11, side * 2.36 * open * sin(PI * f), .5 * sin(PI * f)));
            for (let i = 0; i < lid.length - 1; i++) {
              g.tri(lid[i], lid[i + 1], eye, 0x360e4b, .92 * o);
              if (i % 2) g.shard(lid[i], shift(lid[i], (i - 13) * .13, side * (1.2 + .52 * sin(i)), 0), .11, 0xbf48fb, o);
            }
            g.path(lid, .23, 0xff51cf, o);
          }
          g.orb(iris, 1.92 * open, 0xd2156e, o);
          for (let i = 0; i < 28; i++) {
            const a = TAU * i / 28 + .6 * t;
            g.line(shift(iris, .42 * cos(a), .62 * open * sin(a), -1.85 * open), shift(iris, 1.6 * cos(a) * open, 1.6 * sin(a) * open, -1.12 * open), .065, 0xffbf49, o);
          }
          g.shard(shift(iris, 0, -1.78 * open, -1.9 * open), shift(iris, 0, 1.78 * open, -1.9 * open), .65 * open, 0x11051f, o);
          g.glow(shift(iris, .18, .37, -2.6), .65, white, open);
        }
        let n = 0;
        for (const m of debts.keys()) {
          if (!m.alive || n++ >= 12) continue;
          const p = chest(s, m);
          if (t <= 2.24) {
            g.path(curve(14, f => shift(mix(iris, p, f), .22 * sin(f * 17 + t * 9), 0, .22 * cos(f * 17 + t * 9))), .11, 0xff40ac, o);
          } else {
            const f = sat((t - 2.24) * 2);
            g.shard(shift(p, -1 - 2 * f, -1, 0), shift(p, 1 + 2 * f, 2, 0), .48, 0xff2790, o);
            g.glow(p, 4, 0xea4bff, 1 - f);
          }
        }
        if (t >= 2.24) {
          const w = 5.5 + ease((t - 2.24) * 2) * 5;
          g.line(shift(eye, -w, 0, 0), shift(eye, w, 0, 0), .36 * o, 0xffd4ee, o);
        }
      });
    },
  },
  hemomante: {
    name: "Sístole Carmesim",
    blurb: "A cada batida, as veias drenam os inimigos. Quanto mais ferido você estiver, mais forte o último pulso.",
    discharge: [2.32, 18.9],
    duration: 3.6,
    cast(s) {
      const beats = [.44, .7, 1.35, 1.61, 2.32];
      const veins = new Map<Mob, V>();
      const heart: V = [0, 3.9, .6];
      beats.forEach((at, i) => s.at(at, () => {
        const p = s.core.h.p;
        const missing = 1 - p.hp / p.maxHp;
        for (const m of near(s, 8)) {
          if (veins.size < 9) veins.set(m, chest(s, m));
          s.hit(m, i === 4 ? 9.5 + 6 * missing : 2.35, { st: "bleed", t: 5, heal: .045 });
        }
      }));
      s.draw(0, 3.6, (g, u, t) => {
        const o = fade(u), red = 0xf61344;
        const pulse = max(...beats.map(at => sat(1 - abs(t - at) * 6)));
        const k = ease(t * 2.8) * (1 + .34 * pulse) * sat((3.25 - t) * 1.35);
        const shape = curve(40, v => {
          const a = v * TAU;
          return shift(heart, k * 1.83 * sin(a) ** 3, k * (1.46 * cos(a) - .6 * cos(a * 2) - .26 * cos(a * 3) - .14 * cos(a * 4)), 0);
        });
        for (let i = 0; i < shape.length - 1; i++) {
          g.tri(shape[i], shape[i + 1], shift(heart, 0, -.35, -k), i % 2 ? 0x8a102e : 0xab0f32, o);
        }
        g.path(shape, .095, 0xff8295, o);
        g.glow(shift(heart, 0, 0, -1.3), 5 * k, red, pulse * .8);
        const streams: V[] = [];
        for (const [m, last] of veins) streams.push(m.alive ? chest(s, m) : last);
        while (streams.length < 5) streams.push(polar(2.4 * streams.length, 5, .08));
        streams.push(shift(s.origin, 0, 1.2, 0));
        streams.forEach((a, i) => {
          const vein = (v: number) => shift(mix(a, heart, v), sin(v * 8 + i + t) * sin(PI * v), .9 * sin(v * PI), sin(v * 15 + t) * .24);
          const arrival = (t * 1.4 + .27 * i) % 1;
          g.path(curve(18, vein), .095 + pulse * .18, red, o);
          const drop = vein(i === streams.length - 1 ? 1 - arrival : arrival);
          g.orb(drop, .16 + pulse * .085, 0xff4168, o);
          g.glow(drop, .74, 0xff7584, o);
        });
      });
    },
  },
  druida: {
    name: "Carvalho do Mundo",
    blurb: "Raízes prendem a caça. O carvalho floresce, cura você e desperta o urso.",
    discharge: [2.22, 18],
    duration: 4.9,
    cast(s) {
      s.at(.62, () => s.blast(O, 8, 5, { st: "stun", t: 2.3 }));
      s.at(1.27, () => s.blast(O, 6, 5, { up: 1.8 }));
      s.at(2.22, () => {
        s.blast(O, 9, 8, { st: "slow", t: 3.3 });
        s.core.play([
          { at: 0, k: "heal", heal: .28 }, { at: 0, k: "form", form: "urso", t: 12 },
          { at: 0, k: "buff", dmg: 1.24, dr: .35, grow: 1.32, t: 12, label: "Guardião" },
        ], s.src);
      });
      s.draw(0, 4.9, (g, u, t) => {
        const o = fade(u);
        const high = ease((t - .49) * .9);
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4;
          const root = curve(15, f => polar(a + sin(f * 9 + i) * .19, f * ease(t * 1.7) * 8, .18 + .8 * sin(PI * f * 4) ** 2));
          g.path(root, .32, 0x89572b, o);
          g.path(root.map(p => shift(p, 0, .18, 0)), .064, 0xaaff41, o);
          const trunk = curve(12, f => polar(a + f * 2.4, 1.05 - f * .7, f * high * 6.2));
          for (let j = 1; j < trunk.length; j++) {
            const l = trunk[j - 1], r = trunk[j];
            g.shard(mix(l, r, -.7), mix(l, r, 1.55), .52, i % 2 ? 0x71421b : 0x9e652d, o);
          }
          if (i % 3 === 0) g.path(trunk, .08, 0xadff44, .72 * o);
          const fork = trunk[8 + i % 5];
          const reach = ease((t - .86 - .06 * i) * 1.5);
          const elbow = shift(fork, 3.6 * cos(a) * reach, reach * (1.86 + sin(i)), 3.6 * sin(a) * reach);
          g.shard(fork, elbow, .48, 0xa56319, o);
          for (const j of [-1, 1]) {
            const tip = shift(elbow, j * 1.4 * sin(a) * reach, 1.45 * reach, -j * 1.4 * cos(a) * reach);
            g.shard(elbow, tip, .28, 0x94512b, o);
            const leaf = ease((t - 1.42 - .04 * i) * 2);
            g.orb(tip, 1.7 * leaf, j === 1 ? 0x349645 : 0x65c742, .66 * o);
            g.glow(shift(tip, 0, -.68, -1.2), 1.75 * leaf, 0xf0ff63, .38 * o);
            const f = sat((t - 2.04 - i * .04) / 2);
            for (let k = 0; k < (g.low ? 1 : 3); k++) {
              const p = shift(tip, sin(9 * f + i + k) * 1.86, -f * tip[1] + cos(11 * f) * .22, 1.7 * cos(9 * f + j + k));
              g.shard(p, shift(p, .36, .24 * cos(t * 9), .22), .15, k % 2 ? 0xffeca3 : 0xc8ff59, leaf * o);
            }
          }
        }
        if (t >= 2.22) g.glow([0, 4, 0], 8, 0xc2ff69, .59 * sat(1 - (t - 2.22) * 1.8));
      });
    },
  },
  xama: {
    name: "Máscara dos Quatro Ventos",
    blurb: "A máscara traga os disparos perto de você e devolve sua força num vendaval.",
    discharge: [1.89, 18.5],
    duration: 3.9,
    cast(s) {
      let swallowed = 0;
      for (let i = 0; i < 17; i++) s.at(.28 + i * .094, () => {
        const p = s.core.h.p;
        s.core.h.eachShot(shot => {
          if (shot.team === "wild" && shot.life > 0 && hypot(shot.x - p.x, shot.z - p.z, shot.y - p.y - 1) < 8) {
            shot.life = 0;
            swallowed++;
          }
        });
      });
      s.at(.64, () => s.blast(O, 9, 5.5, { st: "slow", t: 1.6 }));
      // A frente nasce na boca e percorre o corredor na direção da câmera.
      const blown = new Set<Mob>();
      for (let i = 0; i <= 12; i++) s.at(1.89 + .075 * i, () => {
        for (const m of s.foes()) {
          const [x, , z] = s.pos(m);
          if (blown.has(m) || abs(z - (4 - 1.25 * i)) > 1.65 || abs(x) > 4 + i * .3) continue;
          blown.add(m);
          s.hit(m, 13 + min(7, swallowed * 1.4), { up: 3.2, knock: 2.4 });
        }
      });
      s.draw(0, 3.9, (g, u, t) => {
        const mint = 0x48fce3, amber = 0xffad41, o = fade(u);
        const lift = ease(t * 1.6);
        const mask: V = [0, -2.4 + lift * 6.4 + .18 * cos(5 * t), 4.2];
        const jaw = shift(mask, 0, -1.1, -1.05);
        const crown = shift(mask, 0, 2.46, 0);
        const nose = shift(mask, 0, -.28, -1.45);
        const chin = shift(mask, 0, -2.38, -.19);
        for (const side of [-1, 1]) {
          const temple = shift(mask, side * 2.31, 1.6, .32);
          const cheek = shift(mask, side * 1.74, -1.5, .09);
          g.tri(temple, cheek, nose, 0x843c21, o);
          g.tri(crown, temple, nose, 0x306253, o);
          g.tri(cheek, nose, chin, 0x96441b, o);
          g.path([crown, temple, cheek, chin], .135, amber, o);
          g.line(shift(mask, side * .38, .56, -1.11), shift(mask, side * 1.82, 1.05, -.41), .28, mint, o);
          for (let j = 0; j < 9; j++) {
            const v = j / 8, a = side * (v * 2.26 + .04 * sin(t * 5));
            const p = shift(mask, 1.97 * sin(a), 1.98 * cos(a), .3);
            const tip = shift(p, 3.32 * sin(a), 3.67 * cos(a), .53 * sin(t * 4 + j));
            g.shard(p, tip, .46 - .19 * v, j % 2 ? 0x1c9988 : 0xf16c34, o);
            g.line(p, tip, .068, j % 2 ? mint : amber, o);
          }
        }
        g.ring(jaw, .51 + min(swallowed * .045, .33), .18, mint, o, "xy");
        g.glow(jaw, 1.9 + min(2, swallowed * .26), mint, o);
        for (let i = 0; i < 4; i++) {
          const jets = curve(32, f => {
            const r = (1.1 + 5 * f) * lift;
            const a = f * 6 + i * PI / 2 + (t < 1.89 ? t * 6 : 1.89 * 6 - (t - 1.89) * 8);
            return shift(jaw, r * sin(a), r * .42 * cos(a) - f * 1.15, -f * min(15, 6 + max(0, t - 1.89) * 17));
          });
          g.path(jets, t < 1.89 ? .09 : .34, i % 2 ? 0xcffff8 : mint, o * .76);
        }
        if (t > 1.89) {
          const f = sat((t - 1.89) / .9);
          g.ring([0, 1.36, 4 - 15 * f], 4 + 3.6 * f, .25, white, o, "xy");
        }
      });
    },
  },
  sacerdote: {
    name: "Vitral da Misericórdia",
    blurb: "A luz do vitral restaura sua vida. A cura que sobra vira escudo e fortalece o julgamento.",
    discharge: [1.86, 16.5],
    duration: 4.3,
    cast(s) {
      let excess = 0;
      s.at(.38, () => {
        const p = s.core.h.p;
        excess = sat((p.hp / p.maxHp - .4) / .6);
        s.core.play([
          { at: 0, k: "heal", heal: .6 }, { at: 0, k: "vanish", wings: true, t: 1.5 },
        ], s.src);
      });
      s.at(.78, () => s.blast(O, 8, 6, { st: "stun", t: 1.5 }));
      s.at(1.86, () => {
        s.blast(O, 9.5, 10.5 + 6.5 * excess, { up: 1.6 });
        s.core.play([{ at: 0, k: "buff", t: 9, dr: .25, dmg: 1.25, wings: true, label: "Serafim" }], s.src);
      });
      s.draw(0, 4.3, (g, u, t) => {
        const o = fade(u), c: V = [0, 5.7, 2.5], gold = 0xffdd74;
        const tones = [0x34baef, 0xe34b61, 0x2de0bf, 0x994cf0];
        const span = 4.8 * ease(t);
        for (let i = 0; i < 16; i++) {
          const a = TAU * i / 16;
          const v = (f: number, da = 0) => shift(c, span * f * cos(a + da), span * f * sin(a + da), 0);
          const p = v(.14), l = v(.66, -.16), r = v(.66, .16), cap = v(1);
          g.tri(p, l, r, tones[i % 4], .68 * o);
          g.tri(cap, l, r, tones[(i + 2) % 4], .78 * o);
          g.path([p, l, cap, r, p], .087, gold, o);
          const part = ease((t - 1.1) / .76);
          if (part) {
            const dest = polar(a, i % 2 ? 2 : 8, .18);
            const ray = mix(cap, dest, part);
            g.tri(l, r, ray, tones[i % 4], .34 * o);
            g.line(cap, ray, .091 + .09 * excess, white, o);
            g.glow(ray, 1, gold, o);
          }
        }
        g.ring(c, span, .19, gold, o, "xy");
        g.ring(c, span * .73, .08, white, o, "xy");
        const axis = shift(c, 0, .97, -.22);
        g.line(shift(axis, 0, -4.64, 0), shift(axis, 0, 2.4, 0), .28, white, o);
        g.line(shift(axis, -2.15, 0, 0), shift(axis, 2.15, 0, 0), .28, white, o);
        g.glow(axis, 4 + 3 * excess, gold, .72 * o);
        const hand = shift(s.origin, 0, 1, 0);
        g.line(c, hand, .18, gold, o * sat(1.3 - t));
        g.glow(hand, 3, white, o * sat(1.3 - t));
        if (t >= 1.86) g.glow([0, 1.4, 0], 10, gold, sat(1 - (t - 1.86) * 1.6));
      });
    },
  },
  bardo: {
    name: "As Sete Cordas do Fim",
    blurb: "Cada corda acorda uma onda. A sétima derruba quem ouviu todas as anteriores.",
    discharge: [2.14, 21.4],
    duration: 3.65,
    cast(s) {
      const colors = [0xff538f, 0xff9741, 0xffde58, 0x7ffcb5, 0x54ddff, 0x9187ff, 0xff86ed];
      const times = [.49, .79, .94, 1.24, 1.54, 1.69, 2.14];
      const heard = new Map<Mob, number>();
      times.forEach((at, i) => s.at(at, () => {
        for (const m of near(s, 5.8 + i * .65)) {
          const notes = heard.get(m) ?? 0;
          heard.set(m, notes + 1);
          if (i < 6) s.hit(m, 1.9, { hue: colors[i] });
          else s.hit(m, 4 + notes, notes === 6 ? { st: "stun", t: 2.6, up: 3.1 } : { knock: 1 });
        }
      }));
      s.draw(0, 3.65, (g, u, t) => {
        const o = fade(u);
        const anchor: V = [0, .24, 2.2];
        for (const side of [-1, 1]) {
          const frame = curve(20, f => shift(anchor, side * (3 * f + 1.48 * sin(PI * f)), f * 7.5, sin(PI * f) * .55));
          g.path(frame, .4, 0xffb449, o);
          g.path(frame.map(p => shift(p, 0, 0, -.19)), .08, white, o);
          g.orb(frame[20], .31, 0xff42bc, o);
        }
        g.line([-3.1, 6.5, 2.2], [3.1, 6.5, 2.2], .28, 0xffce59, o);
        times.forEach((at, i) => {
          const spent = t - at;
          const x = (i - 3) * .76;
          const power = sat(1 - abs(spent) * 1.55);
          const base = .32 + abs(x) * .98;
          g.path(curve(16, f => [x + power * .33 * sin(PI * f) * cos(spent * 38), base + f * (6.5 - base), 2.2]), .05 + power * .15, colors[i], o);
          if (spent < 0) return;
          const radius = 5.8 + i * .65;
          const k = sat(1 - spent / 1.04);
          const sound = curve(g.low ? 26 : 52, f => {
            const a = TAU * f;
            return polar(a, radius * (.72 + .39 * (1 - k)), 1.5 + sin(a * (i + 2) - spent * 11) * (.36 + .14 * i));
          });
          g.path(sound, .115 + .03 * i, colors[i], o * k);
          const note = sound[Math.floor(sound.length * ((i * .345 + spent * .41) % 1))];
          g.orb(note, .28, colors[i], o * k);
          g.path([note, shift(note, .19, 1.33, .05), shift(note, .79, 1.07, .03)], .11, colors[i], o * k);
          g.glow([x, 3.6, 2.2], 2.3, colors[i], o * power);
        });
      });
    },
  },
  ceifador: {
    name: "Colheita do Último Fôlego",
    blurb: "A foice persegue o mais ferido. Seu retorno atravessa a multidão e pune quem perdeu mais vida.",
    discharge: [1.6, 20],
    duration: 3.6,
    cast(s) {
      let prey: V = O;
      s.at(.39, () => {
        const weakest = near(s, 8).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
        if (weakest) {
          prey = s.pos(weakest);
          s.hit(weakest, 5, { st: "slow", t: 2.2 });
        }
      });
      // A lâmina alcança a presa, faz a curva e cruza novamente o ponto inicial.
      const sweep = (t: number): V => {
        if (t < 1.24) {
          const f = ease((t - .4) / .84);
          return shift(mix([-8, 4.4, -1], prey, f), 0, 1, 4 * sin(PI * f));
        }
        const f = sat((t - 1.24) / 1.5);
        return shift(mix(prey, O, sat(f * 1.84)), -6.2 * sin(f * TAU), 1.35 + f * .94, 1.96 * sin(f * TAU * 2));
      };
      const struck = new Set<Mob>();
      s.at(1.24, () => s.blast(prey, 4.9, 6, { st: "curse", t: 3 }));
      for (let j = 0; j <= 24; j++) {
        const at = 1.3 + .06 * j;
        s.at(at, () => {
          const p = sweep(at);
          for (const m of s.foes()) {
            if (struck.has(m)) continue;
            const q = s.pos(m);
            if (hypot(p[0] - q[0], p[2] - q[2]) > 4.25) continue;
            struck.add(m);
            s.hit(m, 9 + 7 * sat(1 - m.hp / m.max), { knock: 1.4 });
          }
        });
      }
      s.draw(0, 3.6, (g, u, t) => {
        const o = fade(u), green = 0x7effc9;
        const c = sweep(t), theta = -1.3 + ease((t - .4) / .84) * 2.3 + max(0, t - 1.24) * 6;
        const point = (x: number, y: number, z: number): V => shift(c, x * cos(theta) - z * sin(theta), y, x * sin(theta) + z * cos(theta));
        const start = point(-3, .75, -1.8), hilt = point(-4.6, 7.1, 2.8);
        g.line(hilt, start, .34, 0x405167, o);
        g.line(hilt, start, .071, green, o);
        const blade = curve(24, f => point(-3 + 7.5 * f, .75 - .38 * f, -1.8 + f * f * 5));
        const edge = curve(24, f => point(-3 + 7.5 * f, 2.12 * (1 - f) + .3 * f - .62 * sin(f * PI), -1.8 + f * f * 5 + 1.4 * (1 - f)));
        for (let i = 0; i < 24; i++) {
          g.tri(blade[i], blade[i + 1], edge[i], 0x112337, o);
          g.tri(edge[i], blade[i + 1], edge[i + 1], 0x377073, o);
        }
        g.path(blade, .15, green, o);
        g.path(edge, .075, white, o);
        g.glow(start, 1.68, green, o);
        for (let i = 1; i <= 4; i++) {
          const ghost = curve(20, f => shift(sweep(t - .028 * i - .25 * f), 0, .17 * i, i * .41));
          g.path(ghost, .21, green, o * (.78 - .13 * i));
        }
      });
    },
  },
  runico: {
    name: "Nome Proibido",
    blurb: "Grave três traços de luz no campo. Cada traço que corta a vítima aumenta a força da runa completa.",
    discharge: [1.85, 21.4],
    duration: 3.55,
    cast(s) {
      // Três estocadas com origem, rumo e largura próprios, gravadas no chão.
      const cuts: [V, V][] = [
        [[-6, .2, -4], [6, .2, 4]], [[6, .2, -4], [-6, .2, 4]], [[0, .2, 7.5], [0, .2, -7.5]],
      ];
      const marks = new Map<Mob, number>();
      cuts.forEach(([a, b], j) => {
        const cut = new Set<Mob>();
        for (let i = 1; i <= 8; i++) s.at(.22 + j * .47 + i * .04, () => {
          const tip = mix(a, b, i / 8);
          for (const m of s.foes()) {
            const [x, , z] = s.pos(m);
            if (cut.has(m) || hypot(tip[0] - x, tip[2] - z) > 2.25 + .3 * m.scale) continue;
            cut.add(m);
            marks.set(m, 1 + (marks.get(m) ?? 0));
            s.hit(m, 3.2, { st: "slow", t: 2 });
          }
        });
      });
      s.at(1.85, () => {
        for (const m of near(s, 8.4)) {
          const seals = marks.get(m) ?? 0;
          s.hit(m, 4 + 2.6 * seals, { st: seals === 3 ? "stun" : undefined, t: 1.75, up: seals * .65 });
        }
      });
      s.draw(0, 3.55, (g, u, t) => {
        const o = fade(u), lift = ease((t - 1.8) * 2.7);
        cuts.forEach(([a, b], j) => {
          const f = sat((t - .22 - j * .47) / .32);
          if (!f) return;
          const p = mix(a, b, f);
          const color = [0x45ddff, 0x6478ff, 0xc6f6ff][j];
          const end = shift(p, 0, lift * 8, 0), start = shift(a, 0, lift * 8, 0);
          g.line(a, p, .28, color, o);
          if (f < 1) {
            const dir = mix(b, a, .85);
            g.shard(p, shift(p, .24 * (dir[0] - b[0]), 6, .24 * (dir[2] - b[2])), .58, white, o);
            g.glow(p, 2.8, color, o);
          }
          g.tri(a, p, end, color, o * .2);
          g.tri(a, start, end, color, o * .13);
          g.line(start, end, .14, white, o);
          for (let n = 0; n < 12 * f; n++) {
            const q = mix(a, b, n / 12);
            const y = lift * (4.5 + 2.65 * cos(8 * n + 6 * t));
            g.shard(q, shift(q, 0, y, 0), .14, color, o);
          }
        });
        const age = ease((t - 1.52) * 3);
        if (age) {
          for (const side of [-1, 1]) {
            for (const z of [-4, 4]) {
              const p: V = [6 * side, .22, z];
              g.path([shift(p, -1.6 * side * age, 0, z * .4 * age), p, shift(p, 0, 0, -2 * age * Math.sign(z))], .2, 0x77deff, o);
            }
          }
          g.glow([0, 1.3, 0], 5 + age * 4, 0x79c2ff, age * (1 - lift));
        }
      });
    },
  },
  alquimista: {
    name: "Ouro Fulminante",
    blurb: "Dois frascos despejam ácido e fogo. A mistura detona o veneno e deixa os sobreviventes presos em ouro.",
    discharge: [1.34, 20.5],
    duration: 3.95,
    cast(s) {
      const caustic = new Set<Mob>();
      s.at(.71, () => {
        for (const m of near(s, 7.5)) {
          caustic.add(m);
          s.hit(m, 4.5, { st: "poison", t: 5 });
        }
      });
      s.at(1.34, () => {
        for (const m of near(s, 8)) {
          const reaction = caustic.has(m) || !!m.fx?.dots.poison;
          s.hit(m, reaction ? 10 : 5, { st: "burn", t: 3.5 });
        }
      });
      const gold: V[] = [];
      s.at(2.02, () => {
        for (const m of near(s, 8)) {
          if (gold.length < 10) gold.push(s.pos(m));
          s.hit(m, 6, { st: "stun", t: 2.1 });
        }
      });
      s.draw(0, 3.95, (g, u, t) => {
        const o = fade(u);
        for (const j of [-1, 1]) {
          const f = sat((t - (j === -1 ? 0 : .63)) / .71);
          const k = sin(PI * f * .8) * o * sat((2.2 - t) * 2.5);
          const color = j === -1 ? 0xaaff30 : 0xff4d16;
          const pivot: V = [j * 4, 5.2 - .5 * cos(t * 4), 1];
          const angle = f * 2.39;
          const axis = (h: number, dx = 0, dz = 0) => shift(pivot, j * (-sin(angle) * h + cos(angle) * dx), cos(angle) * h + sin(angle) * dx, dz);
          g.orb(pivot, 1.6, color, k * .58);
          g.orb(axis(-.28), 1.18, color, k);
          g.line(axis(.94), axis(2.62), .57, color, k);
          for (let b = 0; b < 3; b++) {
            const d = [1.53, .61, .67][b];
            g.path(curve(22, v => axis([0, 1.54, 2.55][b], d * cos(TAU * v), d * sin(TAU * v))), .065, white, k);
          }
          if (f > .49) {
            const flow = curve(18, v => {
              const x = v * (f - .49) / .51;
              return shift(mix(axis(2.62), O, x), -.66 * j * sin(x * PI), 1.08 * sin(x * PI), .12 * sin(25 * x + t * 16));
            });
            g.path(flow, .3, color, k);
            g.glow(flow[18], 3, color, k);
          }
        }
        for (let i = 0; i < (g.low ? 18 : 36); i++) {
          const a = 2.4 * i + .49 * t;
          const f = ease((t - .68) * 2.5);
          const p = polar(a, (1 + 6.7 * abs(sin(i * 9))) * f, .11);
          const color = t < 1.34 ? 0xadfb2d : t < 2.02 ? 0xff6422 : 0xffda43;
          g.glow(p, 1.66 * f, color, o * .73);
          const k = (i * .32 + t * .84) % 1;
          if (t < 2.02) g.orb(shift(p, 0, k * 2.75, 0), .26 * f * sin(k * PI), color, o);
          else g.shard(p, shift(p, .36 * sin(i), ease((t - 2.02) * 4) * (1 + .8 * cos(i)), .31 * cos(i)), .43, color, o);
        }
        if (t > 1.34) g.glow([0, 1.14, 0], 8, 0xffa33b, sat(1 - (t - 1.34) * 1.81));
        for (const p of gold) for (let i = 0; i < 5; i++) {
          const a = i * TAU / 5;
          g.shard(shift(p, cos(a), 0, sin(a)), shift(p, .31 * cos(a), 2.9 * ease((t - 2) * 4), .31 * sin(a)), .41, 0xffdd61, .76 * o);
        }
      });
    },
  },
  cronomante: {
    name: "O Segundo que Voltou",
    blurb: "A ampulheta para as criaturas. Ela vira, estilhaça o instante e repete metade do golpe um segundo depois.",
    discharge: [1.78, 20.5],
    duration: 4.45,
    cast(s) {
      const snapshots = new Map<Mob, V>();
      s.at(.5, () => {
        for (const m of near(s, 10)) {
          snapshots.set(m, s.pos(m));
          s.hit(m, 4, { st: "freeze", t: 4.1 });
        }
      });
      const shatter = (mul: number) => {
        for (const m of s.foes()) {
          const origin = snapshots.get(m);
          if (!origin) continue;
          // Ficar no instante gravado significa receber toda a descarga.
          const p = s.pos(m);
          const drift = hypot(origin[0] - p[0], origin[2] - p[2]);
          s.hit(m, mul * (1 - .46 * sat((drift - 2) / 5)), { st: "slow", t: 2 });
        }
      };
      s.at(1.78, () => shatter(11));
      s.at(2.78, () => shatter(5.5));
      s.draw(0, 4.45, (g, u, t) => {
        const o = fade(u), sand = 0xffcc58, cyan = 0x50d6ee;
        const c: V = [0, 4.3, .8];
        const theta = PI * (ease((t - 1.41) / .37) + ease((t - 2.41) / .37));
        const point = (x: number, y: number, z: number) => shift(c, cos(theta) * x - sin(theta) * y, sin(theta) * x + cos(theta) * y, z);
        const glass = (a: number, y: number) => point(cos(a) * abs(y) * .73, y, sin(a) * abs(y) * .73);
        for (const side of [-1, 1]) {
          const rim = curve(24, f => glass(f * TAU, side * 3.7));
          g.path(rim, .19, sand, o);
          for (let i = 0; i < 24; i++) {
            g.tri(c, rim[i], rim[i + 1], i % 3 ? 0x66beff : 0xc2ffff, o * .14);
            if (!(i % 6)) g.line(rim[i], glass(i * TAU / 24, -side * 3.7), .12, sand, o);
          }
        }
        const rate = sat((t - .4) / 1.05) - sat((t - 1.78) / .64) + sat((t - 2.78) / .86);
        for (let i = 0; i < (g.low ? 40 : 82); i++) {
          const position = (1 + i * .618033 + .15 * sin(i * 5.74)) % 1;
          const y = position < rate ? -3.52 + position * 2.5 : 3.52 - (1 - position) * 2.5;
          const p = glass(1.958 * i, y);
          g.orb(p, .095 + .06 * abs(cos(i)), sand, o);
        }
        g.line(point(0, -3.3, 0), point(0, 3.3, 0), .105, sand, o);
        const tick = t <= .5 ? t * 6 : t < 1.78 ? 3 : t < 2.78 ? 3 - TAU * ease(t - 1.78) : 3 + TAU * ease(t - 2.78);
        for (let i = 0; i < 60; i++) {
          const a = i * TAU / 60;
          g.line(polar(a, i % 5 ? 8.6 : 7.7, .15), polar(a, 9.1, .15), i % 5 ? .04 : .15, i % 5 ? cyan : sand, o);
        }
        g.line(O, polar(tick, 8.72, .21), .15, white, o);
        g.line(O, polar(tick / 12 - 1.45, 5.78, .21), .21, sand, o);
        const flash = max(0, 1 - abs(1.78 - t) * 3.5, .72 - abs(2.78 - t) * 3.5);
        const color = t > 2.37 ? cyan : sand;
        g.glow(c, 9, color, flash);
        let n = 0;
        for (const p of snapshots.values()) {
          if (n++ >= 10) break;
          for (const side of [-1, 1]) g.line(shift(p, .66 * side, 0, 0), shift(p, .66 * side, 2.2 + 3 * flash, 0), .15 + .29 * flash, color, o);
        }
      });
    },
  },
};
