import * as THREE from "three";
import { CLASSES, type Act, type ClassId } from "@/game/classes";
import type { GiantKind } from "@/game/giants";
import type { Hero } from "@/game/hero";
import { Floor, Puff, dusk, palette, type El, type Pal, type Spectacle } from "@/game/spectacle";

/**
 * A coreografia dos dons: o que cada classe tem de elemento e de cor, o desenho
 * de cada tipo de golpe e a cena própria de cada ult. Só desenho: dano, alcance e
 * tempo continuam em `classes.ts` e `combat.ts`.
 */

/** Elemento e cor de contraponto de cada classe. */
export const STYLE: Record<ClassId, [El, number]> = {
  guerreiro: ["aço", 0xff7a30], berserker: ["sangue", 0xffa030], paladino: ["luz", 0xff9a3a], cavaleiroMorte: ["sombra", 0x3a7aff], samurai: ["aço", 0xff2a5a], ninja: ["sombra", 0xff4ac0],
  ladino: ["veneno", 0x2ae0a0], monge: ["vento", 0xffc04a], lanceiro: ["raio", 0x8af0ff], duelista: ["aço", 0xff4a6a], gladiador: ["terra", 0xff5a2a], arqueiro: ["vento", 0xffd04a], pistoleiro: ["fogo", 0xfff0a0],
  engenheiro: ["fogo", 0x4ac8ff], domador: ["natureza", 0xffb04a], piromante: ["fogo", 0xffd040], criomante: ["gelo", 0x5a6aff], eletromante: ["raio", 0x9a6aff], arcanista: ["arcano", 0x4ac0ff],
  necromante: ["sombra", 0x7aff6a], bruxo: ["sombra", 0xff3a7a], hemomante: ["sangue", 0xff7a9a], druida: ["natureza", 0xff9ac0], xama: ["terra", 0x4ae0d0], sacerdote: ["luz", 0xffb04a], bardo: ["arcano", 0xffd06a],
  ceifador: ["sombra", 0x9a5aff], runico: ["arcano", 0xff8a4a], alquimista: ["veneno", 0xff8a3a], cronomante: ["arcano", 0xffd070],
};

type Origin = { dom: string; path: string; cls: ClassId; ult: boolean };
/** De que dom veio cada golpe da ficha, inclusive os que nascem dentro de outro. */
const ORIGIN = new WeakMap<Act, Origin>();
for (const c of CLASSES) c.skills.forEach((dom, i) => {
  const mark = (acts: Act[] | undefined, at: string) => acts?.forEach((a, k) => {
    const path = `${at}${k}`;
    ORIGIN.set(a, { dom: dom.id, path, cls: c.id, ult: i === 2 });
    mark(a.then, `${path}>`);
    a.pick?.forEach((p, j) => mark(p.acts, `${path}?${j}.`));
  });
  mark(dom.acts, "");
  dom.next?.forEach((s, k) => mark(s.acts, `+${k}.`));
});
export const originOf = (a: Act) => ORIGIN.get(a);

/** O elemento do golpe: o estado que ele causa manda quando a ficha troca a cor. */
function element(a: Act, cls: ClassId | undefined): El {
  if (a.hue || !cls) {
    if (a.st === "burn") return "fogo";
    if (a.st === "chill" || a.st === "freeze") return "gelo";
    if (a.st === "poison") return "veneno";
  }
  return cls ? STYLE[cls][0] : "aço";
}

export type Scene = {
  s: Spectacle; hero: Hero; pal: Pal; el: El;
  x: number; y: number; z: number; cx: number; cy: number; cz: number;
  /** Para onde o golpe vai, e a direita dele. */
  fx: number; fz: number; rx: number; rz: number; yaw: number;
  r: number; t: number;
  /** 1 no jogo; na vitrine tudo encolhe para caber no palco. */
  k: number;
};

const V = (x: number, y: number, z: number) => ({ x, y, z });
const out = (u: number) => 1 - (1 - Math.min(1, u)) ** 3;
const TAU = Math.PI * 2;

/** Ponto à frente de quem conjura. */
const ahead = (c: Scene, d: number, side = 0) => ({ x: c.x + (c.fx * d + c.rx * side) * c.k, z: c.z + (c.fz * d + c.rz * side) * c.k });

/** Figura que se ergue atrás do alvo, virada para quem conjura. */
function rise(c: Scene, kind: GiantKind, o: { d?: number; size?: number; h?: number; dur?: number; delay?: number; flap?: number; face?: boolean; ghost?: number }) {
  const p = ahead(c, o.d ?? 6);
  const size = (o.size ?? 3) * c.k;
  c.s.giants.show(kind, c.pal, (u, t) => ({
    x: p.x, y: c.y + (o.h ?? 3) * c.k * out(u * 2.4) + Math.sin(t * 2.4) * 0.12, z: p.z, size: size * (0.55 + 0.45 * out(u * 4)),
    yaw: c.yaw + (o.face === false ? 0 : Math.PI), flap: o.flap ? Math.sin(t * 7.5) * o.flap : 0,
  }), { dur: o.dur ?? 1.7, d: o.delay, ghost: o.ghost });
}
/** Figura que despenca do céu e chega em `t`. */
function drop(c: Scene, kind: GiantKind, size: number, o: { pitch?: number; hold?: number; spin?: number; off?: number } = {}) {
  const total = c.t + (o.hold ?? 0.55);
  c.s.giants.show(kind, c.pal, (_u, t) => {
    const u = Math.min(1, t / c.t), fall = u ** 3;
    return { x: c.cx - c.fx * 3 * c.k * (1 - fall), y: c.cy + (o.off ?? 0) * c.k + 13 * c.k * (1 - fall), z: c.cz - c.fz * 3 * c.k * (1 - fall), size: size * c.k * (0.7 + 0.3 * u), yaw: c.yaw, pitch: (o.pitch ?? 0) * (1 - fall * 0.4), roll: (o.spin ?? 0) * (1 - u) };
  }, { dur: total, ghost: 0.15 });
  c.s.floor(Floor.Seal, c.cx, c.cy, c.cz, c.r, c.pal, c.t + 0.2);
  for (let i = 0; i < 3; i++) c.s.halo(c.cx, c.cy + (9 - i * 2.8) * c.k, c.cz, (3.4 - i * 0.7) * c.k, c.pal, c.t * 0.8, i * c.t * 0.22);
}
/** Explosão grande com tudo: miolo, elemento e o quadro de impacto. */
function finale(c: Scene, r = c.r, k = 1.6) {
  c.s.blast(c.cx, c.cy, c.cz, r, c.pal, { k });
  c.s.flourish(c.el, c.cx, c.cy, c.cz, r, c.pal, 0.04);
  c.s.halo(c.cx, c.cy + 0.8, c.cz, r * 1.6, c.pal, 0.6);
  c.s.halo(c.cx, c.cy + 1.4, c.cz, r * 1.3, c.pal, 0.75, 0.08, 0.25);
  c.s.impact(V(c.cx, c.cy, c.cz), c.pal);
}
/** Riscos de lâmina que se cruzam numa área. */
function lattice(c: Scene, n: number, r: number, gap: number, h = 1.2) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + c.yaw, off = r * 0.35 * ((i % 3) - 1);
    c.s.swoosh(c.cx + Math.sin(a) * off, c.cy + h, c.cz + Math.cos(a) * off, c.pal, { r: r * 1.6, w: r * 0.16, sweep: 1.7, yaw: a, tilt: (i % 2 ? 1 : -1) * (0.45 + (i % 4) * 0.22), dur: 0.32, d: i * gap, hue: i % 3 ? c.pal.main : c.pal.hot });
  }
}
/** Coroa de lâminas em pé em volta de um ponto. */
function crown(c: Scene, n: number, r: number, size: number, dur: number, lean = 0.12) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, sx = Math.sin(a), cz = Math.cos(a);
    c.s.blade(c.x + sx * r, c.y, c.z + cz * r, i % 2 ? c.pal.main : c.pal.bright, size * c.k, dur, { d: i * 0.028, dir: V(-sx * lean, -1, -cz * lean) });
  }
}
/** Trajeto que mergulha em espiral até o alvo. */
function dive(c: Scene, h: number, wide: number, turns = 1.4) {
  return (u: number, o: THREE.Vector3) => {
    const a = u * TAU * turns + c.yaw, k = (1 - u) ** 0.8;
    o.set(c.cx + Math.sin(a) * wide * k * c.k, c.cy + 0.4 + (h * (1 - u * u) + Math.sin(u * 9) * 0.5 * k) * c.k, c.cz + Math.cos(a) * wide * k * c.k);
  };
}
/** Trajeto que sobe em volta de quem conjura e se lança para a frente. */
function coil(c: Scene, r: number, h: number, reach: number) {
  return (u: number, o: THREE.Vector3) => {
    const a = c.yaw + u * TAU * 1.6, w = Math.min(1, Math.max(0, (u - 0.62) / 0.38)), k = r * (0.7 + u * 0.5);
    o.set(c.x + (Math.sin(a) * k * (1 - w) + c.fx * reach * w) * c.k, c.y + (0.3 + h * Math.sin(Math.min(1, u * 1.35) * 1.6) * (1 - w * 0.55)) * c.k, c.z + (Math.cos(a) * k * (1 - w) + c.fz * reach * w) * c.k);
  };
}

type Cue = (c: Scene) => void;
/** A cena de cada ult, presa ao golpe da ficha pela posição dele na lista. */
const ULTS: Record<string, Record<string, Cue>> = {
  gueU: {
    0: (c) => {
      const p = ahead(c, 3.2);
      c.s.blade(p.x, c.y, p.z, c.pal.bright, 7 * c.k, 2.2, { fly: 0.12 });
      c.cx = p.x; c.cz = p.z;
      finale(c, c.r * 0.9, 2);
      crown(c, 10, c.r * c.k, 2.2, 1.9);
    },
  },
  berU: {
    0: (c) => {
      rise(c, "lobo", { d: 5.5, size: 4, h: 2.8, dur: 1.5, ghost: 0.35 });
      finale(c, c.r * 0.75, 2);
      for (let i = 0; i < 4; i++) c.s.halo(c.x, c.y + 0.5 + i * 0.35, c.z, c.r * (0.8 + i * 0.3), c.pal, 0.6, i * 0.09, i * 0.1);
      for (let i = -1; i <= 1; i++) c.s.swoosh(c.x, c.y + 1.4 + i * 0.35, c.z, c.pal, { r: 4.6 * c.k, w: 0.8 * c.k, sweep: 2.6, yaw: c.yaw, tilt: 0.6 + i * 0.08, dur: 0.45, d: 0.12 });
    },
    1: (c) => c.s.column(c.x, c.y, c.z, 0.9, 7 * c.k, c.pal, 0.9),
  },
  palU: { 0: (c) => drop(c, "martelo", 4.4, { pitch: -0.9, off: 1.4, hold: 0.7 }), land: (c) => { finale(c, c.r * 1.05, 2); c.s.column(c.cx, c.cy, c.cz, 1.6 * c.k, 14 * c.k, c.pal, 1); for (let i = 0; i < 4; i++) c.s.thunder(c.cx + Math.sin(i * 1.6) * c.r * 0.8, c.cy, c.cz + Math.cos(i * 1.6) * c.r * 0.8, c.pal, { d: 0.05 + i * 0.05 }); } },
  cavU: {
    0: (c) => {
      rise(c, "caveira", { d: 7, size: 3.6, h: 3.6, dur: 2.1 });
      finale(c, c.r * 0.8, 1.6);
      for (let i = 0; i < 9; i++) { const a = i * 0.7; c.s.blade(c.x + Math.sin(a) * c.r * 0.8, c.y, c.z + Math.cos(a) * c.r * 0.8, c.pal.main, 1.9 * c.k, 1.8, { d: 0.08 + i * 0.04, dir: V(Math.sin(a * 3) * 0.3, -1, Math.cos(a * 5) * 0.3) }); }
      c.s.helix(c.x, c.y, c.z, 2 * c.k, 6 * c.k, c.pal, { turns: 2.5, dur: 1.4, n: 4 });
    },
  },
  samU: {
    0: (c) => { c.s.floor(Floor.Shock, c.x, c.y, c.z, c.r * 1.3, c.pal, 0.5); c.s.flakes(c.x, c.y, c.z, c.r, [0xffb0c8, 0xff7aa0, 0xffe0ea], 46, { up: 1.2, dur: 2.2, size: 0.14, out: 1.6 }); },
    1: (c) => lattice(c, 13, Math.max(4 * c.k, c.r * 0.55), 0.075),
    "1>0": (c) => { lattice(c, 7, c.r, 0.012, 1.3); finale(c, c.r * 0.9, 2); c.s.flakes(c.cx, c.cy, c.cz, c.r, [0xffb0c8, 0xff5a8a, 0xffffff], 40, { up: 2.6, dur: 2, size: 0.15, out: 3 }); },
  },
  ninU: {
    1: (c) => {
      finale(c, c.r * 0.85, 1.6);
      for (let i = 0; i < 3; i++) { const a = c.yaw + Math.PI + (i - 1) * 1.1; const x = c.x + Math.sin(a) * 3.2 * c.k, z = c.z + Math.cos(a) * 3.2 * c.k; c.s.smoke(x, c.y, z, 1.4 * c.k, c.pal.ink, 9, { d: i * 0.08, up: 1.6 }); c.s.column(x, c.y, z, 0.5 * c.k, 5 * c.k, c.pal, 0.7, i * 0.08); }
      lattice(c, 9, c.r * 0.8, 0.05);
      c.s.giants.titan(c.hero, c.pal, { size: 2.6 * c.k + (1 - c.k), back: -4 * c.k, dur: 1.3 });
    },
  },
  ladU: {
    0: (c) => { c.s.floor(Floor.Ink, c.x, c.y, c.z, 2 * c.k, c.pal, 1); c.s.smoke(c.x, c.y, c.z, 1.6 * c.k, c.pal.ink, 12, { up: 1.5 }); },
    1: (c) => { c.s.impact(V(c.cx, c.cy, c.cz), c.pal, 0.1); lattice(c, 5, c.r * 1.2, 0.02, 1.15); c.s.spikes(c.cx, c.cy + 1.1, c.cz, c.pal, { n: 36, r: 5 * c.k, w: 0.12, dur: 0.5, dir: V(c.fx, 0.1, c.fz), spread: 0.5 }); c.s.blast(c.cx, c.cy, c.cz, 4 * c.k, c.pal, { k: 1.7 }); c.s.halo(c.cx, c.cy + 1.1, c.cz, 5 * c.k, c.pal, 0.5, 0.03, 0.7); },
  },
  monU: { 0: (c) => drop(c, "mao", 4.6, { pitch: 1.35, off: 0.9, hold: 0.8 }), land: (c) => { finale(c, c.r * 1.05, 2.2); c.s.helix(c.cx, c.cy, c.cz, c.r * 0.7, 6 * c.k, c.pal, { dur: 1, turns: 1.8 }); }, 1: (c) => c.s.halo(c.x, c.y + 0.4, c.z, 6 * c.k, c.pal, 0.6) },
  lanU: {
    2: (c) => { c.s.giants.serpent(c.pal, dive(c, 13, 7), { dur: c.t * 1.55, size: 0.95 * c.k, len: 0.62 }); drop(c, "lanca", 3.4, { off: 0.2, hold: 1 }); },
    land: (c) => { finale(c, c.r * 1.05, 2.4); for (let i = 0; i < 5; i++) c.s.thunder(c.cx + Math.sin(i * 1.26) * c.r * 0.75, c.cy, c.cz + Math.cos(i * 1.26) * c.r * 0.75, c.pal, { d: 0.04 + i * 0.05 }); },
  },
  dueU: {
    0: (c) => { const p = ahead(c, 2.4); c.s.spikes(c.x, c.y + 1.2, c.z, c.pal, { n: 26, r: 7 * c.k, w: 0.05, dur: 0.6, dir: V(c.fx, 0, c.fz), spread: 0.18 }); c.s.floor(Floor.Seal, c.x, c.y, c.z, 3 * c.k, c.pal, 1.2); c.s.puff(Puff.Flare, p.x, c.y + 1.3, p.z, c.pal.bright, { s0: 3 * c.k, s1: 5 * c.k, dur: 0.4 }); c.s.flakes(c.x, c.y, c.z, 3 * c.k, [0xff4a6a, 0xc81e44, 0xffd070], 34, { up: 1.6, dur: 2, size: 0.13, out: 1.8 }); },
    "0>0": (c) => { lattice(c, 6, c.r, 0.02); finale(c, c.r, 1.8); c.s.flakes(c.cx, c.cy, c.cz, c.r, [0xff4a6a, 0xc81e44], 30, { up: 2, dur: 2, size: 0.14, out: 2.6 }); },
  },
  glaU: { 1: (c) => { crown(c, 18, c.r * c.k + (1 - c.k), 3.4, 2.4, -0.22); c.cx = c.x; c.cz = c.z; finale(c, c.r * 0.7, 1.8); for (let i = 0; i < 3; i++) c.s.halo(c.x, c.y + 1 + i, c.z, c.r * 1.15, c.pal, 0.9, i * 0.1); } },
  arqU: {
    0: (c) => {
      c.s.spikes(c.x + c.fx * 0.4, c.y + 1.4, c.z + c.fz * 0.4, c.pal, { n: 24, r: 15 * c.k, w: 0.13, dur: 0.7, dir: V(c.fx * 0.35, 1, c.fz * 0.35), spread: 0.07 });
      c.s.blast(c.x, c.y, c.z, 2 * c.k, c.pal, { k: 0.8 });
      for (let i = 0; i < 4; i++) c.s.halo(c.cx, c.cy + (9 - i * 0.7) * c.k, c.cz, (5.6 - i * 1.1) * c.k, c.pal, 1.1, 0.25 + i * 0.08);
      for (let i = 0; i < 16; i++) { const a = i * 2.4, k = Math.sqrt((i + 0.5) / 16) * c.r; c.s.blade(c.cx + Math.sin(a) * k, c.cy, c.cz + Math.cos(a) * k, i % 3 ? c.pal.main : c.pal.alt, 2 * c.k, 1.1, { d: 0.5 + i * 0.13, dir: V(c.fx * 0.25, -1, c.fz * 0.25), fly: 0.2 }); c.s.wait(0.7 + i * 0.13, () => c.s.blast(c.cx + Math.sin(a) * k, c.cy, c.cz + Math.cos(a) * k, 1.3 * c.k, c.pal, { k: 0.1, web: i % 3 === 0, rock: false })); }
      c.s.wait(0.55, () => c.s.impact(V(c.cx, c.cy, c.cz), c.pal, 0.07));
    },
  },
  pisU: {
    0: (c) => { rise(c, "relogio", { d: 6.5, size: 3.4, h: 3.4, dur: 1.75, ghost: 0.4 }); c.s.floor(Floor.Seal, c.x, c.y, c.z, 5 * c.k, c.pal, 1.6); },
    2: (c) => { c.cx = c.x; c.cz = c.z; c.s.impact(V(c.x, c.y, c.z), c.pal, 0.1); c.s.spikes(c.x, c.y + 1.2, c.z, c.pal, { n: 70, r: 9 * c.k, w: 0.1, dur: 0.55, up: -0.05, gap: 0.6 }); c.s.halo(c.x, c.y + 1.2, c.z, 6 * c.k, c.pal, 0.5); c.s.blast(c.x, c.y, c.z, 3.4 * c.k, c.pal, { k: 1.2 }); },
  },
  engU: { 0: (c) => { c.s.floor(Floor.Seal, c.cx, c.cy, c.cz, c.r * 1.2, c.pal, 1.5); finale(c, c.r, 2); c.s.column(c.cx, c.cy, c.cz, 1.9 * c.k, 18 * c.k, c.pal, 1.2); c.s.rocks(c.cx, c.cy, c.cz, c.pal, { n: 22, r: c.r, size: 0.24, lift: 4, dur: 1.8 }); } },
  domU: Object.fromEntries([0, 1, 2, 3].map((i): [string, Cue] => [String(i), (c) => {
    if (!i) { c.s.blast(c.x, c.y, c.z, 3 * c.k, c.pal, { k: 1.4 }); c.s.impact(V(c.x, c.y, c.z), c.pal, 0.07); }
    for (const side of i === 3 ? [0] : [-1.6 - i * 0.5, 1.6 + i * 0.5]) c.s.giants.show("lobo", c.pal, (u, t) => {
      const p = ahead(c, -1 + t * 15, side * (1 + t * 0.6));
      if (Math.random() < 0.5) c.s.smoke(p.x, c.y, p.z, 0.7 * c.k, 0x8a7458, 1, { dur: 0.7 });
      return { x: p.x, y: c.y + (1.2 + Math.abs(Math.sin(t * 11)) * 0.7) * c.k, z: p.z, yaw: c.yaw, pitch: Math.cos(t * 11) * 0.2, size: (i === 3 ? 2.7 : 1.7) * c.k * Math.min(1, u * 6 + 0.3) };
    }, { dur: 0.95, ghost: 0.3 });
  }])),
  pirU: {
    0: (c) => {
      c.s.puff(Puff.Orb, c.cx - c.fx * 4 * c.k, c.cy + 13 * c.k, c.cz - c.fz * 4 * c.k, c.pal.main, { s1: 4.4 * c.k, dur: c.t * 1.02, vx: (c.fx * 4 * c.k) / (c.t * 0.45), vy: (-12.4 * c.k) / (c.t * 0.45), vz: (c.fz * 4 * c.k) / (c.t * 0.45) });
      rise(c, "fenix", { d: 8.5, size: 4.2, h: 5, dur: c.t + 0.7, flap: 0.5, ghost: 0.2 });
      c.s.floor(Floor.Seal, c.cx, c.cy, c.cz, c.r * 1.1, c.pal, c.t + 0.2);
      for (let i = 0; i < 6; i++) c.s.wait(c.t * (0.15 + i * 0.13), () => c.s.spikes(c.cx, c.cy + 12 * c.k * (1 - i / 6), c.cz, c.pal, { n: 12, r: 6 * c.k, w: 0.35, dur: 0.4, dir: V(-c.fx * 0.3, 1, -c.fz * 0.3), spread: 0.35 }));
    },
    land: (c) => { finale(c, c.r * 1.2, 2.6); c.s.column(c.cx, c.cy, c.cz, 2 * c.k, 11 * c.k, c.pal, 1.1, 0.05); c.s.smoke(c.cx, c.cy, c.cz, c.r * 1.2, 0x5a2a1a, 16, { dur: 2, up: 2.4 }); },
  },
  criU: {
    0: (c) => {
      c.cx = c.x; c.cz = c.z; finale(c, c.r * 0.8, 1.6);
      for (let i = 0; i < 7; i++) { const a = c.yaw + (i - 3) * 0.62 + Math.PI, k = c.r * (0.85 + (i % 2) * 0.3); c.s.crystal(c.x + Math.sin(a) * k, c.y - 0.3, c.z + Math.cos(a) * k, i % 2 ? c.pal.main : c.pal.bright, 0.62 * c.k, (4.2 + (i % 3) * 1.8) * c.k, 2.1, { d: 0.05 + Math.abs(i - 3) * 0.05, lean: V(Math.sin(a) * 0.22, 1, Math.cos(a) * 0.22) }); }
      c.s.helix(c.x, c.y, c.z, 1.6 * c.k, 3.4 * c.k, c.pal, { turns: 1.7, dur: 1, n: 3, w: 0.3 });
      for (let i = 0; i < 6; i++) c.s.flakes(c.x, c.y + 2, c.z, c.r, [0xffffff, c.pal.bright], 16, { d: i * 0.9, up: -0.2, dur: 2, size: 0.09, out: 2 });
    },
  },
  eleU: {
    0: (c) => {
      c.cx = c.x; c.cz = c.z; finale(c, c.r, 2);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, k = c.r * (0.6 + (i % 2) * 0.5); c.s.thunder(c.x + Math.sin(a) * k, c.y, c.z + Math.cos(a) * k, c.pal, { d: i * 0.06, w: 0.16, h: 14 * c.k }); }
      c.s.puff(Puff.Orb, c.x, c.y + 5.5 * c.k, c.z, c.pal.main, { s1: 2.4 * c.k, dur: 1.4 }); c.s.arcs(c.x, c.y + 5 * c.k, c.z, 3 * c.k, c.pal, 14, { dur: 1.1, up: 0.5 });
    },
  },
  arcU: {
    0: (c) => {
      for (let i = 0; i < 4; i++) { const p = ahead(c, 1.4 + i * 1.7); c.s.floor(Floor.Seal, p.x, c.y + 1.4, p.z, (2.1 - i * 0.35) * c.k, c.pal, c.t + 0.3, i * 0.06, -c.yaw, true); }
      c.s.impact(V(c.x + c.fx * 2, c.y, c.z + c.fz * 2), c.pal); c.s.blast(c.x, c.y, c.z, 3 * c.k, c.pal, { k: 1 });
      c.s.puff(Puff.Orb, c.x + c.fx * 1.2 * c.k, c.y + 1.4, c.z + c.fz * 1.2 * c.k, c.pal.main, { s1: 1.1 * c.k, dur: c.t });
    },
  },
  necU: {
    0: (c) => { rise(c, "caveira", { d: 6.5, size: 4, h: 4, dur: 2.2, ghost: 0.35 }); c.cx = c.x; c.cz = c.z; finale(c, 4.2 * c.k, 1.6); c.s.helix(c.x, c.y, c.z, 1.6 * c.k, 6 * c.k, c.pal, { turns: 3, dur: 1.6, n: 4, end: 2 }); },
  },
  bruU: {
    0: (c) => {
      const p = { x: c.cx + c.fx * 3 * c.k, z: c.cz + c.fz * 3 * c.k };
      c.s.floor(Floor.Seal, p.x, c.cy + 3.6 * c.k, p.z, 4.4 * c.k, c.pal, 2.4, 0, -c.yaw, true); c.s.puff(Puff.Hole, p.x, c.cy + 3.6 * c.k, p.z, c.pal.main, { s1: 5 * c.k, dur: 2.3, d: 0.1 });
      c.s.arcs(p.x, c.cy + 3 * c.k, p.z, 4 * c.k, c.pal, 14, { dur: 1.6, up: 1 }); finale(c, c.r * 0.9, 1.6); c.s.rocks(c.cx, c.cy, c.cz, c.pal, { n: 20, r: c.r, size: 0.22, lift: 4.5, dur: 2.2 });
    },
  },
  hemU: {
    0: (c) => { c.s.blast(c.x, c.y, c.z, c.r * 0.9, c.pal, { k: 1.2 }); c.s.flourish("sangue", c.x, c.y, c.z, c.r * 0.9, c.pal); },
    1: (c) => { c.s.blast(c.x, c.y, c.z, c.r * 0.9, c.pal, { k: 1.4 }); c.s.giants.serpent(c.pal, coil(c, 3.2, 4.5, 11), { dur: 1.5, size: 0.62 * c.k, len: 0.5 }); },
    2: (c) => { c.cx = c.x; c.cz = c.z; c.s.spikes(c.x, c.y + 0.8, c.z, c.pal, { n: 60, r: 10 * c.k, w: 0.12, dur: 0.45, up: 0, mode: 1 }); c.s.wait(0.28, () => finale(c, 5 * c.k, 2)); },
  },
  druU: {
    0: (c) => {
      c.cx = c.x; c.cz = c.z; finale(c, c.r * 0.8, 1.8); c.s.giants.titan(c.hero, c.pal, { size: 2.5 * c.k + (1 - c.k), back: -4.4 * c.k, dur: 1.7 });
      for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3; c.s.crystal(c.x + Math.sin(a) * c.r * 0.95, c.y - 0.3, c.z + Math.cos(a) * c.r * 0.95, i % 2 ? 0x5c7a34 : c.pal.main, 0.4 * c.k, (3 + (i % 3) * 1.2) * c.k, 2, { d: i * 0.04, lean: V(-Math.sin(a) * 0.5, 1, -Math.cos(a) * 0.5) }); }
      c.s.helix(c.x, c.y, c.z, 2.4 * c.k, 6 * c.k, c.pal, { turns: 2, dur: 1.5 });
    },
  },
  xamU: {
    ...Object.fromEntries([0, 1, 2, 3].map((i): [string, Cue] => [String(i), (c) => { c.s.blast(c.x, c.y, c.z, (2 + i * 0.5) * c.k, c.pal, { k: 0.7 }); c.s.halo(c.x, c.y + 0.4, c.z, (4 + i) * c.k, c.pal, 0.5); }])),
    5: (c) => {
      c.cx = c.x; c.cz = c.z; finale(c, c.r * 1.1, 2.4);
      for (let i = 0; i < 4; i++) { const a = c.yaw + Math.PI + (i - 1.5) * 0.62, x = c.x + Math.sin(a) * 5 * c.k, z = c.z + Math.cos(a) * 5 * c.k; c.s.giants.show("punho", c.pal, (u) => ({ x, y: c.y + (-1.5 + 4 * out(u * 3)) * c.k, z, size: 1.9 * c.k, pitch: -Math.PI / 2, yaw: a }), { dur: 1.3, d: i * 0.05, ghost: 0.1 }); c.s.blast(x, c.y, z, 1.8 * c.k, c.pal, { k: 0.4, d: i * 0.05 }); }
    },
  },
  sacU: {
    0: (c) => { rise(c, "fenix", { d: 6.5, size: 3.8, h: 4.6, dur: 2.3, flap: 0.32, ghost: 0.35 }); c.s.floor(Floor.Seal, c.x, c.y, c.z, 4 * c.k, c.pal, 1.6); c.s.helix(c.x, c.y, c.z, 1.6 * c.k, 5 * c.k, c.pal, { dur: 1.3 }); },
    2: (c) => { c.cx = c.x; c.cz = c.z; finale(c, c.r * 0.85, 2.2); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; c.s.column(c.x + Math.sin(a) * c.r * 0.85, c.y, c.z + Math.cos(a) * c.r * 0.85, 0.55 * c.k, 11 * c.k, c.pal, 0.9, 0.08 + i * 0.05); } },
  },
  barU: Object.fromEntries([0, 1, 2, 3, 4].map((i): [string, Cue] => [String(i), (c) => {
    c.cx = c.x; c.cz = c.z;
    for (let k = 0; k < 3; k++) c.s.halo(c.x, c.y + 0.4 + k * 0.55, c.z, c.r * (0.8 + k * 0.25), c.pal, 0.55, k * 0.05, (i % 2 ? 1 : -1) * 0.14 * k, 0.45 * c.k);
    if (i < 4) c.s.blast(c.x, c.y, c.z, c.r * 0.65, c.pal, { k: 0.7, rock: false });
    else { finale(c, c.r, 2); [0xff9ad0, 0xffd06a, 0x7ae0d0, 0xb48aff].forEach((h, k) => c.s.spikes(c.x, c.y, c.z, palette(h), { n: 18, r: c.r * 1.5, w: 0.2, dur: 0.8, d: k * 0.05, up: 0.25 })); }
  }])),
  ceiU: {
    0: (c) => { rise(c, "caveira", { d: 7.5, size: 2.8, h: 4.4, dur: 1.5, ghost: 0.5 }); c.s.floor(Floor.Ink, c.x, c.y, c.z, c.r, c.pal, 1.6); },
    1: (c) => {
      c.cx = c.x; c.cz = c.z; const r = c.r * 0.7;
      c.s.giants.show("foice", c.pal, (u) => { const a = c.yaw + Math.PI - 2.4 + out(u * 1.6) * 5.6; return { x: c.x + Math.sin(a) * r * 0.55, y: c.y + 1.7 * c.k, z: c.z + Math.cos(a) * r * 0.55, yaw: a - Math.PI / 2, roll: -1.35, size: 3.2 * c.k }; }, { dur: 0.8, ghost: 0.1 });
      for (let i = 0; i < 3; i++) c.s.swoosh(c.x, c.y + 1.2 + i * 0.35, c.z, c.pal, { r: c.r * (1.1 - i * 0.14), w: c.r * 0.3, sweep: 5.6, yaw: c.yaw, tilt: 0.06 * (i - 1), dur: 0.6, d: 0.03 + i * 0.05, hue: i ? c.pal.alt : c.pal.main });
      finale(c, c.r * 0.7, 1.8);
    },
  },
  runU: {
    0: (c) => { const p = ahead(c, 5); c.s.floor(Floor.Seal, p.x, c.y + 3.4 * c.k, p.z, 3.8 * c.k, c.pal, 1.9, 0, -c.yaw, true); c.cx = c.x; c.cz = c.z; finale(c, c.r, 1.4); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, q = V(Math.cos(a) * c.rx, Math.sin(a), Math.cos(a) * c.rz), k = 3.6 * c.k; c.s.blade(p.x + q.x * k * 1.5, c.y + 3.4 * c.k + q.y * k * 1.5, p.z + q.z * k * 1.5, i % 2 ? c.pal.main : c.pal.alt, 2 * c.k, 1.7, { d: 0.1 + i * 0.03, dir: q }); } },
    1: (c) => crown(c, 8, c.r * c.k, 2, 1.3),
  },
  alqU: {
    0: (c) => { c.cx = c.x; c.cz = c.z; finale(c, 3.6 * c.k, 1.4); [0x9ae04a, 0xff8a3a, 0x9ae4ff].forEach((h, i) => c.s.helix(c.x, c.y, c.z, (1.2 + i * 0.4) * c.k, 6 * c.k, palette(h), { n: 2, dur: 1.3, d: i * 0.08, turns: 2, spin: i % 2 ? -1 : 1 })); },
    1: (c) => c.s.column(c.cx, c.cy, c.cz, 1.2 * c.k, 9 * c.k, palette(0x9ae04a), 1),
  },
  croU: {
    0: (c) => {
      c.cx = c.x; c.cz = c.z; rise(c, "relogio", { d: 7, size: 4, h: 4.2, dur: 2.4, ghost: 0.45 }); c.s.impact(V(c.x, c.y, c.z), c.pal, 0.12);
      c.s.floor(Floor.Seal, c.x, c.y, c.z, Math.min(9, c.r) * c.k, c.pal, 3.2); for (let i = 0; i < 5; i++) c.s.halo(c.x, c.y + 0.6 + i * 0.3, c.z, (4 + i * 2.2) * c.k, c.pal, 1, i * 0.09, (i - 2) * 0.12); c.s.rocks(c.x, c.y, c.z, c.pal, { n: 26, r: 6 * c.k, size: 0.16, lift: 3, dur: 3.4 }); c.s.spikes(c.x, c.y, c.z, c.pal, { n: 40, r: 8 * c.k, w: 0.12, dur: 0.7, up: 0.05 });
    },
  },
};
export const ultCues = ULTS;

/** Dons comuns que pedem mais que o desenho do tipo de golpe. */
const DOMS: Record<string, Record<string, Cue>> = {
  arc2: { 0: (c) => { c.s.puff(Puff.Hole, c.cx, c.cy + 1.7 * c.k, c.cz, c.pal.main, { s1: c.r * 0.72, dur: c.t }); c.s.rocks(c.cx, c.cy, c.cz, c.pal, { n: 14, r: c.r * 0.8, size: 0.16, lift: 2.6, dur: c.t }); } },
  pir2: { 0: (c) => c.s.blast(c.x, c.y, c.z, 1.6 * c.k, c.pal, { k: 0.6 }) },
  mon2: { "+0.1": (c) => { c.s.giants.serpent(c.pal, coil(c, 1.6, 3.4, 3), { dur: 0.8, size: 0.34 * c.k, len: 0.6 }); } },
  lan2: { 1: (c) => c.s.column(c.cx, c.cy, c.cz, 0.7 * c.k, 8 * c.k, c.pal, 0.6) },
  dom2: { 0: (c) => { const p = ahead(c, 1); c.s.giants.show("fenix", c.pal, (u, t) => ({ x: p.x, y: c.y + 1.5 + u * 5 * c.k, z: p.z, yaw: c.yaw, size: 1.3 * c.k, flap: Math.sin(t * 14) * 0.7 }), { dur: 0.9, ghost: 0.4 }); } },
  nec2: { 0: (c) => { for (let i = 0; i < 5; i++) { const a = i * 1.257, x = c.cx + Math.sin(a) * c.r * 0.55, z = c.cz + Math.cos(a) * c.r * 0.55; c.s.giants.show("mao", c.pal, (u) => ({ x, y: c.cy + (-0.9 + 1.7 * Math.sin(Math.min(1, u * 1.15) * Math.PI)) * c.k, z, size: 0.75 * c.k, pitch: -1.35, yaw: a }), { dur: 1.1, d: i * 0.06, ghost: 0.3 }); } } },
  sac2: {}, bru1: { 0: (c) => rise({ ...c, x: c.cx, z: c.cz }, "caveira", { d: 0, size: 1.3, h: 2.2, dur: 1.1, ghost: 0.5 }) },
  due2: {}, cei2: { 2: (c) => c.s.floor(Floor.Ink, c.x, c.y, c.z, 1.8 * c.k, c.pal, 1) },
  cro1: { 0: (c) => { c.s.floor(Floor.Seal, c.cx, c.cy, c.cz, c.r, c.pal, 2); c.s.rocks(c.cx, c.cy, c.cz, c.pal, { n: 12, r: c.r * 0.8, size: 0.12, lift: 2, dur: Math.min(5, c.t) }); } },
};

/** Desenho por tipo de golpe, igual para todas as classes; o elemento dá a diferença. */
export function perform(s: Spectacle, a: Act, o: { x: number; y: number; z: number; cx: number; cy: number; cz: number; r: number; yaw: number; hue: number; hero: Hero; solo?: boolean; t?: number }) {
  const from = ORIGIN.get(a);
  const cls = from?.cls;
  const hue = a.hue ?? o.hue;
  const pal = palette(hue, cls && !a.hue ? STYLE[cls][1] : undefined);
  const el = element(a, cls);
  const fx = -Math.sin(o.yaw), fz = -Math.cos(o.yaw);
  const c: Scene = { s, hero: o.hero, pal, el, x: o.x, y: o.y, z: o.z, cx: o.cx, cy: o.cy, cz: o.cz, fx, fz, rx: -fz, rz: fx, yaw: o.yaw, r: o.r, t: o.t ?? a.t ?? 1, k: o.solo ? 0.42 : 1 };
  const big = from?.ult ?? false;
  if (big && !o.solo) s.dim(0.62, 0.7, pal, V(c.cx, c.cy, c.cz));
  const cue = from && (ULTS[from.dom]?.[from.path] ?? DOMS[from.dom]?.[from.path]);
  if (cue) {
    cue(c);
    if (big) return;
  }
  const { x, y, z, cx, cy, cz } = c;
  const r = c.r;
  switch (a.k) {
    case "cut":
      if (!from) break;
      // Corte de dom: um segundo rastro, maior, corre na frente e racha o chão.
      s.spikes(x + fx * r * 0.5, y + 1, z + fz * r * 0.5, pal, { n: 24, r: r * 1.1, w: 0.1, dur: 0.38, dir: V(fx, 0.15, fz), spread: 0.8 });
      s.swoosh(x, y + 1.15, z, pal, { r: r * 1.45, w: r * 0.7, sweep: 2.9 * (Math.floor(s.now * 9) % 2 ? 1 : -1), yaw: o.yaw, tilt: (Math.floor(s.now * 9) % 2 ? 1 : -1) * 0.35, dur: 0.46, d: 0.03, grow: 0.6 });
      s.blast(x + fx * r * 0.8, y, z + fz * r * 0.8, r * 0.6, pal, { k: 0.4 });
      s.flourish(el, x + fx * r * 0.8, y, z + fz * r * 0.8, r * 0.5, pal, 0.03);
      break;
    case "nova":
      s.blast(cx, cy, cz, r * 0.85, pal, { k: r > 3 ? 0.9 : 0.5 });
      s.flourish(el, cx, cy, cz, r * 0.8, pal, 0.03);
      break;
    case "pillar":
      s.column(cx, cy, cz, Math.min(1.4, r * 0.5), 9 * c.k + 1, pal, 0.8);
      s.blast(cx, cy, cz, r * 0.9, pal, { k: 0.7 });
      if (el !== "luz") s.flourish(el, cx, cy, cz, r * 0.8, pal, 0.05);
      break;
    case "spikes":
      s.blast(cx, cy, cz, r * 0.9, pal, { k: 0.6 });
      break;
    case "bolt": {
      const px = x + fx * 0.7, pz = z + fz * 0.7;
      s.spikes(px, y + 1.15, pz, pal, { n: from ? 22 : 10, r: from ? 3.2 : 1.6, w: from ? 0.1 : 0.06, dur: from ? 0.34 : 0.22, dir: V(fx, 0.05, fz), spread: 0.5 });
      if (from) {
        s.floor(Floor.Seal, x + fx * 1.1 * c.k, y + 1.15, z + fz * 1.1 * c.k, 1.25, pal, 0.55, 0, -o.yaw, true);
        s.puff(Puff.Flare, px, y + 1.15, pz, pal.bright, { s0: 1.4, s1: 2.6, dur: 0.22 });
        s.floor(Floor.Shock, x, y, z, 2.2, pal, 0.45);
      }
      break;
    }
    case "dash": case "blink": case "zip":
      s.spikes(x, y + 0.9, z, pal, { n: 16, r: 3.4 * c.k + 0.4, w: 0.055, dur: 0.38, dir: V(fx, 0, fz), spread: 0.22, area: 0.5 });
      s.floor(Floor.Shock, x, y, z, 1.7, pal, 0.35);
      s.smoke(x, y, z, 1, dusk(pal), 6, { dur: 0.8 });
      if (a.k === "blink" || el === "sombra") s.flourish(el, x, y, z, 1.4, pal);
      break;
    case "leap":
      s.blast(x, y, z, 1.5, pal, { k: 0.2 });
      break;
    case "rain":
      s.floor(Floor.Seal, cx, cy, cz, r, pal, Math.min(4, (a.t ?? 2) + 0.4));
      s.halo(cx, cy + 8 * c.k, cz, r, pal, 1);
      break;
    case "buff": case "form": case "haste":
      s.column(x, y, z, 0.6, 5 * c.k + 1, pal, 0.7);
      s.helix(x, y, z, 1.05, 2.6, pal, { dur: 0.8 });
      s.floor(Floor.Shock, x, y, z, 2, pal, 0.5);
      break;
    case "heal": {
      const g = palette(0x9af08a, 0xfff0a0);
      s.helix(x, y, z, 1, 2.8, g, { dur: 1, turns: 1.6 });
      s.flakes(x, y, z, 1.1, [g.bright, g.hot, g.alt], 20, { up: 1.8, size: 0.08 });
      s.floor(Floor.Seal, x, y, z, 1.7, g, 0.9);
      break;
    }
    case "shield": case "guard":
      for (let i = 0; i < 3; i++) s.halo(x, y + 0.4 + i * 0.6, z, 1.25, pal, 0.5, i * 0.05, (i - 1) * 0.2);
      s.arcs(x, y, z, 1.2, pal, 4, { dur: 0.3 });
      break;
    case "pull":
      s.spikes(x, y + 0.7, z, pal, { n: 34, r: r * 0.8, w: 0.07, dur: 0.4, up: 0, mode: 1 });
      s.arcs(x, y, z, r * 0.6, pal, 7, { dur: 0.3 });
      s.wait(0.24, () => s.blast(x, y, z, Math.min(3, r * 0.4), pal, { k: 0.4 }));
      break;
    case "summon": {
      const px = x + fx * 1.6, pz = z + fz * 1.6;
      s.floor(Floor.Seal, px, y, pz, 1.9, pal, 1.2);
      s.column(px, y, pz, 0.7, 5 * c.k + 1, pal, 0.8);
      s.smoke(px, y, pz, 1.4, dusk(pal), 9);
      break;
    }
    case "execute":
      lattice(c, 3, Math.min(r, 4), 0.03);
      break;
    case "chain":
      s.arcs(x, y + 0.6, z, 1.6, pal, 7, { dur: 0.2 });
      s.hit(x + fx * 0.7, y + 1.2, z + fz * 0.7, pal, 0.8);
      break;
    case "freeze": case "rewind":
      s.floor(Floor.Seal, x, y, z, Math.min(r, 5), pal, 1.4);
      for (let i = 0; i < 3; i++) s.halo(x, y + 0.5 + i * 0.4, z, Math.min(r, 6) * (0.5 + i * 0.25), pal, 0.7, i * 0.08);
      break;
    case "vanish": case "lure":
      s.smoke(x, y, z, 1.4, el === "sombra" ? pal.ink : 0x6a6470, 12, { up: 1.4, dur: 1.3 });
      s.flourish(el === "sombra" ? "sombra" : "aço", x, y, z, 1.3, pal);
      break;
    case "wave":
      s.blast(x + fx, y, z + fz, 1.6, pal, { k: 0.4 });
      break;
    case "vortex":
      s.helix(cx, cy, cz, r * 0.5, 4 * c.k, pal, { dur: 1, turns: 2.2, n: 4 });
      s.floor(Floor.Shock, cx, cy, cz, r, pal, 0.5);
      break;
    case "shove":
      for (let i = 0; i < 3; i++) s.halo(x + fx * (1 + i * 1.3) * c.k, y + 1.1, z + fz * (1 + i * 1.3) * c.k, 0.8 + i * 0.5, pal, 0.35, i * 0.05, Math.PI / 2);
      s.spikes(x, y + 1.1, z, pal, { n: 24, r, w: 0.11, dur: 0.4, dir: V(fx, 0.05, fz), spread: 0.5 });
      break;
    case "wall": case "cage":
      s.blast(cx, cy, cz, 2.2 * c.k + 0.4, pal, { k: 0.5 });
      break;
    case "bubble": case "clash": case "mark": case "trap": case "charm": case "corpse":
      s.floor(Floor.Seal, cx, cy, cz, Math.min(r, 4), pal, 1);
      s.halo(cx, cy + 0.5, cz, Math.min(r, 4), pal, 0.5);
      break;
    case "tether": case "leech": case "ray": case "breath": case "grab":
      s.arcs(x, y + 0.6, z, 1.5, pal, 5, { dur: 0.3 });
      s.floor(Floor.Shock, x, y, z, 1.9, pal, 0.4);
      break;
    case "orbit": case "familiar":
      s.floor(Floor.Seal, x, y, z, 2, pal, 1);
      s.halo(x, y + 1, z, 1.7, pal, 0.6);
      break;
  }
}

/** A chegada do que caiu do céu, quando a ficha marca `t` de espera. */
export function landed(s: Spectacle, a: Act, o: { cx: number; cy: number; cz: number; r: number; yaw: number; hue: number; hero: Hero }) {
  const from = ORIGIN.get(a);
  const pal = palette(a.hue ?? o.hue, from && !a.hue ? STYLE[from.cls][1] : undefined);
  const el = element(a, from?.cls);
  const fx = -Math.sin(o.yaw), fz = -Math.cos(o.yaw);
  const c: Scene = { s, hero: o.hero, pal, el, x: o.cx, y: o.cy, z: o.cz, cx: o.cx, cy: o.cy, cz: o.cz, fx, fz, rx: -fz, rz: fx, yaw: o.yaw, r: o.r, t: 1, k: 1 };
  if (from?.ult) s.dim(0.66, 0.5, pal, V(o.cx, o.cy, o.cz));
  const cue = from && ULTS[from.dom]?.land;
  if (cue) cue(c);
  else {
    s.blast(o.cx, o.cy, o.cz, o.r, pal, { k: 0.9 });
    s.flourish(el, o.cx, o.cy, o.cz, o.r * 0.9, pal, 0.04);
  }
}

/** Preparação: a energia que se junta antes do golpe sair. */
export function windup(s: Spectacle, cls: ClassId, ult: boolean, dur: number, x: number, y: number, z: number) {
  const { hue } = CLASSES.find((c) => c.id === cls)!;
  const pal = palette(hue, STYLE[cls][1]);
  if (ult) {
    s.dim(0.66, dur + 0.25, pal, V(x, y, z));
    s.charge(x, y, z, 3.2, pal, dur * 0.55);
  } else {
    s.dim(0.36, dur + 0.15, pal, V(x, y, z));
    s.charge(x, y, z, 1.7, pal, Math.min(0.5, dur * 0.5));
  }
}
