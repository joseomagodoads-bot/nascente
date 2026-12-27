import type * as THREE from "three";
import type { Act } from "@/game/classes";
import type { Core, Hit, Src } from "@/game/arts";
import type { Motif, Orb } from "@/game/domains";
import type { Mob } from "@/game/horde";
import { MOST, type Crowd } from "@/game/legions";
import { RITES } from "@/game/rites/index";
import { Stage, Wardrobe } from "@/game/rites/stage";
import { STYLE, originOf } from "@/game/signatures";
import { Floor, Puff, palette, type El, type Pal, type Spectacle } from "@/game/spectacle";
import { HIT_AT, type Blow, type Titan } from "@/game/titans";

/**
 * As mecânicas das ults: exército, colosso, domínio, arsenal, serpentes, sol,
 * buraco negro e tempestade. Cada uma anda sozinha depois do gesto, e o acerto
 * é sempre o `strike` de `combat.ts`. As figuras são de `titans.ts`,
 * `legions.ts` e `domains.ts`.
 */
export const ULT_KINDS = new Set<Act["k"]>(["rite", "host", "titan", "domain", "arsenal", "orb", "hydra", "storm"]);

type Point = { x: number; y: number; z: number };
type Bearer = { a: Act; src: Src; pal: Pal; el: El };
type Soldier = { x: number; y: number; z: number; yaw: number; wait: number; act: number; cd: number; slot: number; gone: number; run: number; going: boolean };
type Army = Bearer & { crowd: Crowd; men: Soldier[]; t: number; tick: number; fx: number; fz: number };
type Giant = Bearer & { body: Titan; i: number; next: number; hit: number; aim: Point; spot: Point; lunge: number };
type Realm = Bearer & Point & { t: number; tick: number };
type Weapon = Point & { sx: number; sy: number; sz: number; at: number; fly: number; aim: Point | null; wait: number; dx: number; dy: number; dz: number; shots: number };
type Arsenal = Bearer & { crowd: Crowd; list: Weapon[]; t: number; c: Point };
type Star = Bearer & { orb: Orb; t: number; c: Point; tick: number; y0: number };
type Worm = Bearer & { trail: Point[]; x: number; y: number; z: number; dx: number; dy: number; dz: number; t: number; age: number; tick: number; i: number };
type Storm = Bearer & { c: Point; t: number; next: number; left: number };

const TAU = Math.PI * 2;
const out = (u: number) => 1 - (1 - Math.min(1, Math.max(0, u))) ** 3;
const turn = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, k);

/** Que golpes cada colosso alterna. */
const BLOWS: Record<string, Blow[]> = {
  guerreiro: ["varre", "esmaga"], paladino: ["esmaga", "varre", "esmaga"], samurai: ["varre"], buda: ["soco", "soco", "soco", "soco", "esmaga"], gladiador: ["varre", "esmaga", "pisa"], mecha: ["soco", "soco", "esmaga", "pisa"],
  raijin: ["invoca", "esmaga"], esqueleto: ["varre", "esmaga"], demonio: ["soco", "soco", "esmaga"], guardiao: ["soco", "soco", "esmaga"], totem: ["invoca", "soco", "esmaga"], serafim: ["varre", "varre", "esmaga"], ceifador: ["varre"], homunculo: ["soco", "soco", "esmaga"],
  lobo: ["esmaga"], mamute: ["esmaga"], farao: ["invoca", "esmaga"], jarl: ["varre", "esmaga"],
};

/** Um golpe de colosso chegando ao chão: serve para as ults e para os chefes. */
export function slam(s: Spectacle, blow: Blow, el: El, pal: Pal, body: Point & { yaw: number; size: number }, at: Point, r: number, big: boolean) {
  const gap = Math.hypot(at.x - body.x, at.z - body.z);
  const yaw = Math.atan2(-(at.x - body.x), -(at.z - body.z));
  if (blow === "varre") {
    const reach = Math.max(r * 1.2, gap + r * 0.6);
    s.swoosh(body.x, at.y + 1.1, body.z, pal, { r: reach, w: reach * 0.36, sweep: 2.7, yaw, tilt: 0.06, dur: 0.62 });
    s.swoosh(body.x, at.y + 1.8, body.z, pal, { r: reach * 0.9, w: reach * 0.14, sweep: 2.6, yaw, tilt: 0.12, dur: 0.55, d: 0.04, hue: pal.alt });
    s.swoosh(body.x, at.y + 2.6, body.z, pal, { r: reach * 0.96, w: reach * 0.07, sweep: 2.5, yaw, tilt: 0.02, dur: 0.6, d: 0.08, hue: pal.hot });
  }
  s.blast(at.x, at.y, at.z, r, pal, { k: big ? 2.2 : 1.2 });
  s.flourish(el, at.x, at.y, at.z, r * 0.9, pal, 0.04);
  s.halo(at.x, at.y + 0.6, at.z, r * 1.7, pal, 0.6);
  if (blow === "invoca") for (let i = 0; i < 6; i++) { const a = i * 1.047; s.thunder(at.x + Math.sin(a) * r * 0.7, at.y, at.z + Math.cos(a) * r * 0.7, pal, { d: i * 0.04, h: 16 }); }
  if (big) {
    s.impact(at, pal);
    s.column(at.x, at.y, at.z, r * 0.4, 14, pal, 0.9);
    s.halo(at.x, at.y + 1.2, at.z, r * 2.3, pal, 0.8, 0.08, 0.12);
    s.rocks(at.x, at.y, at.z, pal, { n: 20, r, size: 0.3, lift: 4.5, dur: 1.5 });
  }
}

export class Ultimates {
  private armies: Army[] = [];
  private giants: Giant[] = [];
  private realms: Realm[] = [];
  private arsenals: Arsenal[] = [];
  private stars: Star[] = [];
  private worms: Worm[] = [];
  private storms: Storm[] = [];
  private stages: Stage[] = [];
  private readonly closet = new Wardrobe();

  private readonly c: Core;

  constructor(c: Core) {
    this.c = c;
  }
  private get show() {
    return this.c.h.vfx.show;
  }

  /** Deixa prontos os corpos que a ult desta classe chama: montar na hora travaria o quadro. */
  prepare(acts: Act[]) {
    for (const a of acts) {
      const cls = originOf(a)?.cls, rite = a.k === "rite" && cls ? RITES[cls] : undefined;
      if (rite) for (const [name, make] of Object.entries(rite.parts)) this.closet.geo(cls!, name, make);
      if (a.titan) this.show.titans.prepare(a.titan);
      if (a.troop || a.arm) this.show.legions.prepare(a.troop ?? null, a.arm ?? null);
      if (a.then) this.prepare(a.then);
    }
  }

  dispose() {
    this.clear();
    this.closet.dispose();
  }

  clear() {
    for (const s of this.stages) s.end();
    this.stages = [];
    for (const o of [...this.armies, ...this.arsenals]) o.crowd.end();
    for (const g of this.giants) g.body.end();
    for (const s of this.stars) s.orb.end();
    if (this.realms.length) this.show.domains.fall();
    this.armies = [];
    this.giants = [];
    this.realms = [];
    this.arsenals = [];
    this.stars = [];
    this.worms = [];
    this.storms = [];
  }

  start(a: Act, src: Src, x: number, y: number, z: number, cx: number, cy: number, cz: number) {
    const { p } = this.c.h;
    const from = originOf(a);
    const hue = a.hue ?? src.hue;
    const pal = palette(hue, from && !a.hue ? STYLE[from.cls][1] : undefined);
    const el: El = a.el ?? (from ? STYLE[from.cls][0] : "arcano");
    const on: Bearer = { a, src, pal, el };
    const { fx, fz } = src;
    const t = a.t ?? 6;
    const c = { x: cx, y: cy, z: cz };
    const s = this.show;
    switch (a.k) {
      case "rite": {
        const rite = from && RITES[from.cls];
        if (!rite) break;
        const { h } = this.c, at = this.aimOf(on, c);
        // Sem ninguém por perto o palco se abre a uma distância que cabe na tela.
        const gap = Math.hypot(at.x - x, at.z - z) || 1, far = Math.max(gap, rite.reach ?? 5.5);
        const spot = { x: x + ((at.x - x) / gap) * far, z: z + ((at.z - z) / gap) * far };
        const live = this.nearest(at.x, at.z, 3) ? at : { ...spot, y: h.floor(spot.x, spot.z, y + 1) };
        const stage = new Stage(from.cls, rite, this.closet, s.scene, pal, {
          hero: h.p, fx: s, floor: (fx1, fz1, fy1) => h.floor(fx1, fz1, fy1), freeze: (q) => h.freezeFrame(q), shake: (q) => h.shake(q), sound: () => h.audio.hit(), mend: (q) => this.c.mend((h.p.maxHp ?? 0) * q),
          area: (ax, az, r, m, o) => this.area(on, ax, az, r, m * (a.m ?? 1), { ...o, t: o.stT }),
          aim: () => { const m = h.mobs.find((q) => q.alive && q.team === "wild" && q.id === src.target) ?? this.nearest(live.x, live.z, 9); return m && Math.hypot(m.x - h.p.x, m.z - h.p.z) < 20 ? { x: m.x, y: h.floor(m.x, m.z, Math.min(m.y, h.p.y + 2)), z: m.z } : null; },
          drag: (dx1, dz1, r, move) => { for (const m of this.inside(dx1, dz1, r)) { const [mx, mz] = move(m.x - dx1, m.z - dz1), q = 1 - m.poise * 0.8; h.pushMob(m, mx * q, mz * q); } },
          grip: (gx, gz) => { const m = h.mobs.find((q) => q.alive && q.team === "wild" && q.id === src.target) ?? this.nearest(gx, gz, 3.5); if (m && Math.hypot(m.x - gx, m.z - gz) < 7) m.grip = { x: gx, z: gz, t: 0.2 }; },
        }, live);
        // Contra um boss alto o palco cresce junto, para a ult nunca parecer menor que ele.
        const foe = this.nearest(live.x, live.z, 3), tall = foe ? foe.crown * foe.scale : 0;
        stage.root.scale.setScalar(Math.min(1.5, Math.max(1, tall / 4.2)));
        this.stages.push(stage);
        break;
      }
      case "host": {
        const n = Math.min(MOST, Math.max(10, Math.round((a.n ?? 24) * (0.55 + s.density * 0.45))));
        const crowd = s.legions.troop(a.troop ?? "esqueleto", pal, n);
        const men = crowd.units.map((_, i): Soldier => {
          const w = i * 2.39996, k = 2.2 + Math.sqrt(i / n) * 6.5;
          let mx = x + Math.sin(w) * k, mz = z + Math.cos(w) * k, wait = 0.05 + (i / n) * 0.7, yaw = Math.atan2(fx, fz);
          if (a.way !== "caca") {
            // Fileiras: a marcha sai junta, a carga vem em ondas de trás do herói.
            const wide = a.way === "carga" ? 6 : 8, row = Math.floor(i / wide), col = (i % wide) - (wide - 1) / 2, gap = a.way === "carga" ? 2 : 1.25;
            const back = a.way === "carga" ? -9 : -2.5 - row * 1.5;
            mx = x + fx * back - fz * col * gap; mz = z + fz * back + fx * col * gap;
            wait = a.way === "carga" ? row * 0.55 + Math.random() * 0.16 : row * 0.1;
          } else yaw = w;
          return { x: mx, y: this.c.h.floor(mx, mz, y + 1), z: mz, yaw, wait, act: 0, cd: Math.random() * 0.5, slot: i, gone: 0, run: 0, going: false };
        });
        this.armies.push({ ...on, crowd, men, t, tick: 0.3, fx, fz });
        if (src.ult) s.wide(0.55, Math.min(3, t));
        break;
      }
      case "titan": {
        const size = a.size ?? 8.5;
        const n = a.n ?? 3, gap = a.v ?? 1.1;
        // Atrás do alvo e de lado, de frente para o herói: a câmera vê o corpo inteiro e o golpe cruza a cena.
        const aim = this.aimOf(on, c);
        const side = this.giants.length ? 1 : -1;
        const ahead = Math.max(size * 1.05, (aim.x - x) * fx + (aim.z - z) * fz + size * 0.4);
        const tx = x + fx * ahead - fz * size * 0.44 * side, tz = z + fz * ahead + fx * size * 0.44 * side;
        const spot = { x: tx, y: this.c.h.floor(tx, tz, y + 2), z: tz };
        if (Math.abs(spot.y - y) > 4) spot.y = y;
        const body = s.titans.call(a.titan ?? "esqueleto", pal, { ...spot, yaw: Math.atan2(aim.x - tx, aim.z - tz), size, dur: 1 + n * gap + 0.7 });
        this.giants.push({ ...on, body, i: 0, next: 0.75, hit: -1, aim, spot, lunge: 0 });
        s.blast(tx, spot.y, tz, 4, pal, { k: 1.6 });
        s.floor(Floor.Seal, tx, spot.y, tz, 5, pal, 1.6);
        s.column(tx, spot.y, tz, 1.8, size * 1.5, pal, 1);
        if (src.ult) s.wide(1, 1 + n * gap);
        this.c.h.shake(src.ult ? 0.45 : 0.2);
        break;
      }
      case "domain": {
        const r = a.r ?? 16;
        s.domains.raise(a.motif as Motif, pal, { ...c, r, yaw: Math.atan2(fx, fz), dur: t });
        this.realms.push({ ...on, ...c, t, tick: 0 });
        if (src.ult) s.wide(0.45, 2.2);
        for (let i = 0; i < 3; i++) s.halo(cx, cy + 0.4, cz, r * (0.5 + i * 0.25), pal, 0.7, i * 0.1);
        this.c.h.shake(0.3);
        break;
      }
      case "arsenal": {
        const n = Math.min(MOST, Math.max(8, Math.round((a.n ?? 24) * (0.55 + s.density * 0.45))));
        const crowd = s.legions.arms(a.arm ?? "espada", pal, n);
        const over = a.v ?? 1.6;
        const list = crowd.units.map((_, i): Weapon => {
          const u = (i + 0.5) / n, w = i * 2.39996;
          let q: Point;
          if (a.from === "alvo") { const k = (a.r ?? 5) + 1.4; const h = 0.6 + (i % 4) * 1.3; q = { x: cx + Math.sin(w) * k, y: cy + h + 0.8, z: cz + Math.cos(w) * k }; }
          else if (a.from === "ceu") { const k = Math.sqrt(u) * ((a.r ?? 5) + 1.5); q = { x: cx + Math.sin(w) * k - fx * 3, y: cy + 9 + (i % 5) * 0.8, z: cz + Math.cos(w) * k - fz * 3 }; }
          else { const col = (i % 12) - 5.5, row = Math.floor(i / 12); q = { x: x - fx * (1.2 + row * 0.5) - fz * col * 1.05, y: y + 3.1 + row * 1.15 + Math.cos(col * 0.26) * 1.3, z: z - fz * (1.2 + row * 0.5) + fx * col * 1.05 }; }
          return { ...q, sx: q.x, sy: q.y, sz: q.z, wait: (i % 12) * 0.03 + Math.floor(i / 12) * 0.07, at: t + (i / n) * over, fly: -1, aim: null, dx: fx, dy: a.from === "ceu" ? -1 : 0, dz: fz, shots: a.stay ? Math.max(1, Math.round(over / 0.55)) : 1 };
        });
        this.arsenals.push({ ...on, crowd, list, t: 0, c });
        if (src.ult) s.wide(0.5, t + over);
        break;
      }
      case "orb": {
        const sun = a.orb !== "buraco";
        const y0 = cy + (sun ? 9.5 : 3.4);
        this.stars.push({ ...on, orb: s.domains.orb(sun ? "sol" : "buraco", pal, cx, y0, cz), t: 0, c, tick: 0, y0 });
        s.floor(Floor.Seal, cx, cy, cz, a.r ?? 6, pal, t + 0.4);
        if (src.ult) s.wide(0.9, t + 0.8);
        break;
      }
      case "hydra":
        for (let i = 0; i < (a.n ?? 3); i++) {
          const w = Math.atan2(-fx, -fz) + (i - ((a.n ?? 3) - 1) / 2) * 1.25 + ((a.n ?? 3) % 2 ? 0.8 : 0);
          const sx = x + Math.sin(w) * 3, sz = z + Math.cos(w) * 3;
          const worm: Worm = { ...on, x: sx, y: y - 1.5, z: sz, dx: 0, dy: 1, dz: 0, trail: Array.from({ length: 90 }, () => ({ x: sx, y: y - 1.5, z: sz })), t, age: -i * 0.22, tick: 0, i };
          this.worms.push(worm);
          const size = a.size ?? 0.6;
          s.wait(i * 0.22, () => {
            s.blast(sx, y, sz, 2.2, pal, { k: 1 });
            s.giants.worm(pal, (pts: THREE.Vector3[]) => { for (let k = 0; k < 24; k++) { const q = worm.trail[Math.min(89, Math.round((23 - k) * 3.8))]; pts[k].set(q.x, q.y, q.z); } }, { dur: t, size, head: a.label !== "tentaculo" });
          });
        }
        if (src.ult) s.wide(0.8, t * 0.8);
        break;
      case "storm":
        this.storms.push({ ...on, c, t: 0, next: 0.1, left: Math.max(4, a.n ?? 12) });
        if (src.ult) s.wide(0.3, 1.2);
        break;
    }
    p.invuln = Math.max(p.invuln, 0.35);
  }

  /** O fecho da ult, mirado de novo: o alvo já andou desde o gesto. */
  private finish(list: Act[], src: Src, at: { x: number; z: number }) {
    const { p } = this.c.h;
    const m = this.nearest(at.x, at.z, 9);
    const dx = (m?.x ?? at.x) - p.x, dz = (m?.z ?? at.z) - p.z, l = Math.hypot(dx, dz);
    this.c.play(list, l > 0.3 ? { ...src, fx: dx / l, fz: dz / l, ax: m?.x ?? at.x, az: m?.z ?? at.z, target: m?.id, aimed: !!m } : src, m ?? at);
  }
  /** Pancada de sequência: sem o clarão branco inteiro, que apagaria o alvo por segundos. */
  private tap(m: Mob, src: Src, k: number, a: Hit, x: number, z: number) {
    const before = m.flash;
    this.c.strike(m, src, k, a, x, z);
    m.flash = Math.max(before * 0.5, 0.12);
  }

  /** Quem está no círculo. Ult alcança também quem voa por cima da luta. */
  private inside(x: number, z: number, r: number) {
    const { p, mobs } = this.c.h;
    return mobs.filter((m) => m.alive && m.team === "wild" && m.y - p.y > -4 && m.y - p.y < 16 && Math.hypot(m.x - x, m.z - z) <= r + m.scale * 0.25);
  }
  private nearest(x: number, z: number, r: number): Mob | null {
    const gap = (m: Mob) => Math.hypot(m.x - x, m.z - z);
    return this.inside(x, z, r).reduce<Mob | null>((best, m) => (!best || gap(m) < gap(best) ? m : best), null);
  }

  /** O alvo mais perto do centro do golpe, ou o próprio centro. */
  private aimOf(o: Bearer, c: Point): Point {
    const { p, mobs } = this.c.h;
    const locked = mobs.find((m) => m.alive && m.team === "wild" && m.id === o.src.target && Math.hypot(m.x - p.x, m.z - p.z) < 18);
    const m = locked ?? this.nearest(c.x, c.z, 11) ?? this.nearest(p.x, p.z, 13);
    return m ? { x: m.x, y: this.c.h.floor(m.x, m.z, Math.min(m.y, p.y + 2)), z: m.z } : { ...c };
  }
  private someone(c: Point, r: number): Mob | null {
    const list = this.inside(c.x, c.z, r);
    return list.length ? list[Math.floor(Math.random() * list.length)] : null;
  }
  private area(o: Bearer, x: number, z: number, r: number, m: number, extra: Partial<Act> = {}) {
    const hit = this.inside(x, z, r);
    for (const q of hit) this.tap(q, o.src, m, { ...o.a, k: "nova", t: o.a.stT, ...extra }, q.x - x, q.z - z);
    return hit.length;
  }

  step(dt: number) {
    if (this.stages.length) this.stages = this.stages.filter((s) => { const live = s.step(dt); if (!live) s.end(); return live; });
    if (this.armies.length) this.armies = this.armies.filter((o) => this.march(o, dt));
    if (this.giants.length) this.giants = this.giants.filter((o) => this.tower(o, dt));
    if (this.realms.length) this.realms = this.realms.filter((o) => this.rule(o, dt));
    if (this.arsenals.length) this.arsenals = this.arsenals.filter((o) => this.volley(o, dt));
    if (this.stars.length) this.stars = this.stars.filter((o) => this.burn(o, dt));
    if (this.worms.length) this.worms = this.worms.filter((o) => this.slither(o, dt));
    if (this.storms.length) this.storms = this.storms.filter((o) => this.rage(o, dt));
  }

  private march(o: Army, dt: number) {
    const { h } = this.c;
    const { p } = h;
    const { a, pal } = o;
    o.t -= dt;
    o.tick -= dt;
    const foes = a.way === "caca" ? h.mobs.filter((m) => m.alive && m.team === "wild" && m.y - p.y > -4 && m.y - p.y < 16 && Math.hypot(m.x - p.x, m.z - p.z) < 17).sort((m, n) => Math.hypot(m.x - p.x, m.z - p.z) - Math.hypot(n.x - p.x, n.z - p.z)).slice(0, 8) : [];
    const beaten = new Map<Mob, number>();
    const stride = this.show.legions.stride(a.troop ?? "esqueleto");
    const tall = a.size ?? 1;
    const speed = a.v ?? (a.way === "marcha" ? 5 : a.way === "carga" ? 14 : 7.5);
    let left = 0;
    o.men.forEach((s, i) => {
      const u = o.crowd.units[i];
      s.wait -= dt;
      if (s.wait > 0) { left++; return; }
      if (!s.going) {
        s.going = true;
        if (i % 3 === 0) { this.show.smoke(s.x, s.y, s.z, 0.8, pal.ink, 2); this.show.spikes(s.x, s.y, s.z, pal, { n: 3, r: 2, w: 0.06, dur: 0.4, up: 1, mode: 2, area: 0.5 }); }
      }
      if (o.t <= 0 || s.gone > 0) s.gone += dt / 0.6;
      if (s.gone >= 1) { u.show = 2; return; }
      left++;
      const up = Math.min(1, -s.wait / 0.45);
      let want = 0, tx = s.x + o.fx, tz = s.z + o.fz, near = false;
      if (up > 0.7 && s.gone <= 0) {
        if (a.way === "caca") {
          const m = foes.length ? foes[s.slot % foes.length] : null;
          const w = s.slot * 2.39996, k = m ? 0.9 + m.scale * 0.45 + (s.slot % 4) * 0.55 : 2.6 + (s.slot % 5) * 0.8;
          tx = (m?.x ?? p.x) + Math.sin(w) * k; tz = (m?.z ?? p.z) + Math.cos(w) * k;
          const d = Math.hypot(tx - s.x, tz - s.z);
          want = Math.min(speed, d * 5);
          if (m && Math.hypot(m.x - s.x, m.z - s.z) < 2.4 + m.scale * 0.6) { near = true; beaten.set(m, (beaten.get(m) ?? 0) + 1); }
          if (near) { tx = d > 0.5 ? tx : m!.x; tz = d > 0.5 ? tz : m!.z; if (d <= 0.5) want = 0.01; }
        } else {
          want = speed;
          for (const m of h.mobs) if (m.alive && m.team === "wild" && m.y - s.y > -3 && m.y - s.y < 12 && Math.hypot(m.x - s.x, m.z - s.z) < 1.5 + m.scale * 0.35) { near = true; beaten.set(m, (beaten.get(m) ?? 0) + 1); if (a.way === "marcha") want = speed * 0.25; }
          if (Math.hypot(s.x - p.x, s.z - p.z) > (a.way === "carga" ? 20 : 15)) s.gone = 0.001;
        }
      }
      const d = Math.hypot(tx - s.x, tz - s.z) || 1;
      if (want > 0.05) { s.x += ((tx - s.x) / d) * want * dt; s.z += ((tz - s.z) / d) * want * dt; }
      if (want > 0.005 || near) s.yaw = turn(s.yaw, Math.atan2(tx - s.x, tz - s.z), dt * 11);
      if ((i + Math.floor(o.t * 60)) % 3 === 0) { const g = h.floor(s.x, s.z, s.y + 1.2); s.y += Math.max(-1.2, Math.min(1.2, g - s.y)) * Math.min(1, dt * 40); }
      s.run += (Math.min(1, want / 4) - s.run) * Math.min(1, dt * 10);
      u.phase += (want * dt * 3.4) / (stride * tall);
      s.cd -= dt;
      if (near && s.act <= 0 && s.cd <= 0) { s.act = 0.001; s.cd = 0.65 + Math.random() * 0.35; }
      if (s.act > 0) { s.act += dt / 0.55; if (s.act >= 1) s.act = 0; }
      Object.assign(u, { x: s.x, y: s.y, z: s.z, size: tall * (0.94 + (i % 5) * 0.04), dx: Math.sin(s.yaw), dy: 0, dz: Math.cos(s.yaw), show: s.gone > 0 ? 1 + s.gone : up, run: s.run, act: a.way === "caca" || a.way === "marcha" ? s.act : 0.3 });
    });
    if (o.tick <= 0) {
      o.tick += 0.3;
      // Muitos braços num alvo só contam até seis: o resto é cerco.
      for (const [m, n] of beaten) {
        this.tap(m, o.src, (a.m ?? 0.2) * Math.min(1, 0.35 + n / 9), { ...a, k: "nova", t: a.stT }, m.x - p.x, m.z - p.z);
        this.show.spikes(m.x, m.y + 0.9, m.z, pal, { n: 7, r: 1.8, w: 0.05, dur: 0.26, up: 0.3 });
      }
      if (beaten.size) h.audio.hit();
    }
    if (left) return true;
    o.crowd.end();
    return false;
  }

  private tower(o: Giant, dt: number) {
    const { a, body, pal } = o;
    const { h } = this.c;
    const gap = a.v ?? 1.1, n = a.n ?? 3, r = a.r ?? 5;
    const blows = BLOWS[body.kind];
    o.next -= dt;
    if (o.hit > 0) {
      o.hit -= dt;
      if (o.hit <= 0) {
        const last = o.i >= n;
        const blow = last ? blows[blows.length - 1] : blows[(o.i - 1) % blows.length];
        const wide = r * (last ? 1.25 : 1);
        slam(this.show, blow, o.el, pal, body, o.aim, wide, o.src.ult && (last || n < 3));
        this.area(o, o.aim.x, o.aim.z, wide, (a.m ?? 1) * (last && n > 1 ? 1.8 : 1), { up: last ? (a.up ?? 1.6) : a.up, knock: last ? 2 : a.knock });
        h.shake(!o.src.ult ? 0.3 : last ? 0.75 : gap < 0.5 ? 0.16 : 0.42);
        if (gap > 0.5) h.freezeFrame(last ? 0.09 : 0.045);
        h.audio.hit();
        if (last && a.then) this.finish(a.then, o.src, o.aim);
      }
    }
    if (o.i < n && o.next <= 0) {
      const last = o.i === n - 1;
      const time = Math.max(0.24, gap * (last ? 1.15 : 1));
      o.aim = this.aimOf(o, { x: h.p.x + o.src.fx * 7, y: h.p.y, z: h.p.z + o.src.fz * 7 });
      body.strike(last ? blows[blows.length - 1] : blows[o.i % blows.length], time, o.i % 2 === 1);
      o.hit = time * HIT_AT;
      o.next = time;
      o.i++;
      if (gap > 0.5) this.show.floor(Floor.Seal, o.aim.x, o.aim.y, o.aim.z, r, pal, time * HIT_AT + 0.1);
    }
    // Quem foge demais traz o colosso atrás; no golpe ele se atira até o alvo e volta.
    const gone = Math.hypot(o.aim.x - o.spot.x, o.aim.z - o.spot.z) || 1, reach = body.size * 1.2;
    if (gone > reach) { const k = ((gone - reach) / gone) * Math.min(1, dt * 3); o.spot.x += (o.aim.x - o.spot.x) * k; o.spot.z += (o.aim.z - o.spot.z) * k; }
    o.lunge += ((o.hit > 0 ? 1 : 0) - o.lunge) * Math.min(1, (dt * 5) / Math.min(1, gap));
    const go = (Math.min(body.size * 0.5, Math.max(0, gone - body.size * 0.6)) * o.lunge) / gone;
    body.x = o.spot.x + (o.aim.x - o.spot.x) * go; body.z = o.spot.z + (o.aim.z - o.spot.z) * go; body.y = o.spot.y + (a.fly ? a.fly + Math.sin(o.next * 2) * 0.2 : 0);
    body.yaw = turn(body.yaw, Math.atan2(o.aim.x - body.x, o.aim.z - body.z), dt * 5);
    return o.i < n || o.hit > 0;
  }

  private rule(o: Realm, dt: number) {
    const { a } = o;
    o.t -= dt;
    o.tick -= dt;
    if (o.tick <= 0) {
      o.tick = 0.6;
      for (const m of this.inside(o.x, o.z, a.r ?? 16)) {
        this.c.status(m, "slow", 0.8, o.src.power);
        if (a.st) this.c.status(m, a.st, a.stT ?? 1.4, o.src.power);
      }
      // Restos do lugar flutuando em volta da luta.
      this.show.flakes(o.x, o.y + 1, o.z, 9, [o.pal.hot, o.pal.bright, o.pal.alt], 9, { up: 0.7, dur: 2.4, size: 0.09, out: 0.6 });
    }
    if (o.t > 0) return true;
    if (a.then) this.finish(a.then, o.src, { x: o.x, z: o.z });
    return false;
  }

  private volley(o: Arsenal, dt: number) {
    const { a, pal, crowd } = o;
    const s = this.show;
    const size = a.size ?? 2;
    o.t += dt;
    let live = false;
    o.list.forEach((w, i) => {
      const u = crowd.units[i];
      if (w.shots <= 0 && w.fly > 1.6) { u.show = 2; return; }
      live = true;
      if (o.t < w.wait) return;
      if (u.show === 0) s.halo(w.sx, w.sy, w.sz, 0.55 * size, pal, 0.45, 0, 1.2, 0.1);
      const show = Math.min(1, (o.t - w.wait) / 0.3);
      if (w.fly < 0) {
        // Parada no ar, já de olho em alguém.
        if (!w.aim || (i + Math.floor(o.t * 6)) % 6 === 0) {
          const m = this.someone(o.c, (a.r ?? 5) + 3) ?? this.nearest(o.c.x, o.c.z, 13);
          const k = Math.sqrt(((i * 0.618) % 1)) * (m ? 0.7 : a.r ?? 5), g = i * 2.4;
          w.aim = m ? { x: m.x + Math.sin(g) * k, y: m.y + m.alt + m.crown * m.scale * 0.45, z: m.z + Math.cos(g) * k } : { x: o.c.x + Math.sin(g) * k, y: o.c.y + 0.3, z: o.c.z + Math.cos(g) * k };
        }
        const dx = w.aim.x - w.x, dy = w.aim.y - w.y, dz = w.aim.z - w.z, l = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, dt * 9);
        w.dx += (dx / l - w.dx) * k; w.dy += (dy / l - w.dy) * k; w.dz += (dz / l - w.dz) * k;
        const pull = a.stay ? 0 : Math.max(0, 1 - (w.at - o.t) * 4) * 0.7;
        w.x = w.sx - w.dx * pull; w.y = w.sy - w.dy * pull + Math.sin(o.t * 3 + i) * 0.08; w.z = w.sz - w.dz * pull;
        if (o.t >= w.at) {
          if (a.stay) {
            s.spikes(w.x, w.y, w.z, pal, { n: 3, r: l, w: 0.16, dur: 0.2, dir: { x: dx, y: dy, z: dz }, spread: 0.01 });
            s.puff(Puff.Flare, w.x, w.y, w.z, pal.bright, { s0: 0.8, s1: 1.7, dur: 0.12 });
            this.pierce(o, w.aim, i);
            w.at += 0.55;
            if (--w.shots <= 0) w.fly = 1.3;
          } else {
            w.fly = 0;
            w.sx = w.x; w.sy = w.y; w.sz = w.z;
            w.shots = 0;
          }
        }
      } else if (a.stay) {
        w.fly += dt * 0.8;
      } else {
        const b = w.aim!;
        const before = w.fly;
        w.fly += dt / 0.17;
        const k = Math.min(1, w.fly);
        w.x = w.sx + (b.x - w.sx) * k; w.y = w.sy + (b.y - w.sy) * k; w.z = w.sz + (b.z - w.sz) * k;
        if (before < 1 && w.fly >= 1) {
          s.spikes(b.x, b.y, b.z, pal, { n: 4, r: Math.min(9, Math.hypot(b.x - w.sx, b.y - w.sy, b.z - w.sz)), w: 0.1 * size, dur: 0.24, dir: { x: -w.dx, y: -w.dy, z: -w.dz }, spread: 0.02 });
          this.pierce(o, b, i);
        }
        // Cravada um instante, depois se desfaz.
        if (w.fly >= 1) w.fly -= (dt / 0.17) * 0.7;
      }
      const fade = w.fly > 1.05 ? 1 + Math.min(1, (w.fly - 1.05) / 0.5) : 1;
      Object.assign(u, { x: w.x, y: w.y, z: w.z, size, dx: w.dx, dy: w.dy, dz: w.dz, show: fade > 1 ? fade : show });
    });
    if (live) return true;
    crowd.end();
    if (a.then) this.finish(a.then, o.src, this.aimOf(o, o.c));
    return false;
  }
  private pierce(o: Arsenal, at: Point, i: number) {
    const big = (o.a.size ?? 2) > 3;
    this.area(o, at.x, at.z, o.a.boom ?? 1.5, ((o.a.m ?? 0.3) * (o.a.n ?? 24)) / o.list.length);
    if (big || i % 3 === 0) this.show.blast(at.x, Math.max(o.c.y, at.y - 1), at.z, big ? 2.6 : 1.7, o.pal, { k: big ? 0.6 : 0.1, web: i % 2 === 0, smoke: big });
    else this.show.hit(at.x, at.y, at.z, o.pal, 1.6);
    if (i % 2 === 0) this.c.h.audio.hit();
    this.c.h.shake(big ? 0.2 : 0.09);
  }

  private burn(o: Star, dt: number) {
    const { a, orb, pal, c } = o;
    const { h } = this.c;
    const s = this.show;
    const t = a.t ?? 2.6, r = a.r ?? 6;
    o.t += dt;
    o.tick -= dt;
    const beat = o.tick <= 0;
    if (beat) o.tick = 0.3;
    if (a.orb === "buraco") {
      const u = o.t / t;
      orb.size = r * 0.48 * out(u * 3) * (u > 0.9 ? Math.max(0.05, (1 - u) * 10) : 1);
      orb.y = o.y0 + Math.sin(o.t * 2) * 0.2;
      const near = this.inside(c.x, c.z, r + 5);
      for (const m of near) {
        const l = Math.hypot(m.x - c.x, m.z - c.z);
        if (l > 0.9) { const k = 7 * dt * (1 - m.poise * 0.8); h.pushMob(m, ((c.x - m.x) / l) * k, ((c.z - m.z) / l) * k); }
        if (beat) this.tap(m, o.src, (a.m ?? 0.3) * (l < r ? 1 : 0.5), { ...a, k: "nova", knock: 0, t: a.stT }, 0, 0);
      }
      if (beat) {
        s.spikes(c.x, orb.y, c.z, pal, { n: 22, r: r * 1.9, w: 0.07, dur: 0.5, up: -0.4, mode: 1 });
        s.rocks(c.x, c.y, c.z, pal, { n: 6, r: r * 1.1, size: 0.24, lift: 5, dur: 0.9 });
        s.dim(0.5, 0.5, pal, orb);
      }
      h.shake(dt * 3);
      if (o.t < t) return true;
    } else {
      const u = o.t / t;
      orb.size = r * 0.62 * out(u * 1.1);
      const drop = Math.max(0, (o.t - t) / 0.42);
      orb.y = o.y0 + orb.size * 0.35 - (o.y0 + orb.size * 0.35 - c.y - 0.6) * drop * drop;
      if (beat && drop <= 0) {
        s.spikes(c.x, orb.y, c.z, pal, { n: 16, r: r * 1.7, w: 0.09, dur: 0.5, up: -0.5, mode: 1 });
        s.flakes(c.x, c.y, c.z, r, [pal.hot, pal.bright, pal.alt], 12, { up: 5, size: 0.1 });
        this.area(o, c.x, c.z, r, 0.16);
        s.dim(0.5, 0.5, pal, orb);
      }
      if (drop < 1) return true;
      this.area(o, c.x, c.z, r * 1.2, a.m ?? 5, { knock: 3, up: 2 });
      slam(s, "esmaga", o.el, pal, { ...c, yaw: 0, size: 10 }, c, r * 1.15, true);
      for (let i = 0; i < 8; i++) { const w = i * 0.785; s.wait(0.08 + i * 0.03, () => s.column(c.x + Math.sin(w) * r * 0.8, c.y, c.z + Math.cos(w) * r * 0.8, 0.8, 9, pal, 0.8)); }
      h.shake(0.95);
      h.freezeFrame(0.1);
      h.audio.hit();
    }
    orb.end();
    if (a.then) this.finish(a.then, o.src, c);
    return false;
  }

  private slither(o: Worm, dt: number) {
    const { h } = this.c;
    const { p } = h;
    const { a, src } = o;
    o.age += dt;
    if (o.age < 0) return true;
    o.t -= dt;
    o.tick -= dt;
    const c = { x: p.x + src.fx * 6, y: p.y, z: p.z + src.fz * 6 };
    const m = this.nearest(c.x, c.z, 14);
    const at = m ?? c;
    // Dá a volta por cima e mergulha no alvo, uma de cada vez.
    const cycle = o.age * 0.75 + o.i / Math.max(1, a.n ?? 3), dive = o.age > 0.7 && cycle % 1 < 0.42;
    const w = o.age * 2.1 + o.i * (TAU / (a.n ?? 3)), wide = 5.2;
    const g = { x: at.x + (dive ? 0 : Math.sin(w) * wide), y: at.y + (dive ? 0.7 : 5 + Math.sin(w * 1.7) * 1.4), z: at.z + (dive ? 0 : Math.cos(w) * wide) };
    const dx = g.x - o.x, dy = g.y - o.y, dz = g.z - o.z, l = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, dt * (dive ? 6.5 : 4));
    o.dx += (dx / l - o.dx) * k; o.dy += (dy / l - o.dy) * k; o.dz += (dz / l - o.dz) * k;
    const v = (dive ? 19 : 13) * dt;
    o.x += o.dx * v; o.y = Math.max(p.y - 2, o.y + o.dy * v); o.z += o.dz * v;
    o.trail.pop();
    o.trail.unshift({ x: o.x, y: o.y, z: o.z });
    if (o.tick <= 0) {
      const near = this.inside(o.x, o.z, 2.2).filter((q) => o.y - q.y < 1.6 + q.alt + q.crown * q.scale);
      if (near.length) {
        o.tick = 0.42;
        for (const q of near) this.tap(q, src, a.m ?? 0.6, { ...a, k: "nova", t: a.stT }, o.dx, o.dz);
        this.show.blast(o.x, near[0].y, o.z, 2.6, o.pal, { k: 0.7 });
        this.show.flourish(o.el, o.x, near[0].y, o.z, 2.2, o.pal, 0.03);
        h.shake(0.24);
        h.audio.hit();
      }
    }
    return o.t > 0;
  }

  private rage(o: Storm, dt: number) {
    const { a, pal } = o;
    const { p } = this.c.h;
    const s = this.show;
    const n = Math.max(4, a.n ?? 12);
    o.t += dt;
    if (a.follow) { o.c.x = p.x; o.c.z = p.z; o.c.y = p.y; }
    if (o.t < o.next) return true;
    o.next += (a.t ?? 3) / n;
    o.left--;
    const r = a.r ?? 7;
    const m = Math.random() < 0.72 ? this.someone(o.c, r) : null;
    const w = Math.random() * TAU, k = Math.sqrt(Math.random()) * r;
    const x = m?.x ?? o.c.x + Math.sin(w) * k, z = m?.z ?? o.c.z + Math.cos(w) * k, y = this.c.h.floor(x, z, o.c.y + 2), q = a.boom ?? 1.9;
    s.blast(x, y, z, q, pal, { k: 0.4, web: o.left % 2 === 0, smoke: o.left % 2 === 0 });
    s.flourish(o.el, x, y, z, q, pal, 0.02);
    if (o.el === "aço") { s.swoosh(x, y + 1.1, z, pal, { r: 4.4, w: 0.7, sweep: 1.8, yaw: w, tilt: (w % 1.4) - 0.7, dur: 0.3 }); s.swoosh(x, y + 1.1, z, pal, { r: 4.4, w: 0.3, sweep: 1.8, yaw: w + 1.6, tilt: 0.7 - (w % 1.4), dur: 0.3, hue: pal.alt }); }
    this.area(o, x, z, q, a.m ?? 0.4);
    this.c.h.shake(0.13);
    if (o.left % 2) this.c.h.audio.hit();
    if (o.left > 0) return true;
    if (a.then) this.finish(a.then, o.src, this.aimOf(o, o.c));
    return false;
  }
}
