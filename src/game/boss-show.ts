import type { CoreBiomeId } from "./content";
import type { Motif, OrbKind } from "./domains";
import type { GiantKind } from "./giants";
import type { Mob, Zone } from "./horde";
import type { Hunter } from "./hunts/encounters";
import { stage } from "./hunts/rules";
import type { ArmKind, TroopKind } from "./legions";
import { ELEMENTS, type Fx } from "./moves";
import { Floor, Puff, palette, type El, type Pal, type Spectacle } from "./spectacle";
import { HIT_AT, type Blow, type Titan } from "./titans";
import { slam } from "./ultimates";
import { Zs } from "./zone-shape";

const TAU = Math.PI * 2;
const V = (x: number, y: number, z: number) => ({ x, y, z });
const out = (u: number) => 1 - (1 - Math.min(1, u)) ** 3;

/** O lugar da ult do chefe é escuro: as marcas do chão têm a mesma cor e precisam ganhar dele. */
const night = (p: Pal): Pal => {
  const dark = (c: number, k: number) => ((((c >> 16) & 255) * k) << 16) | ((((c >> 8) & 255) * k) << 8) | ((c & 255) * k);
  return { ...p, main: dark(p.main, 0.42), deep: dark(p.deep, 0.4), bright: dark(p.bright, 0.6), alt: dark(p.alt, 0.5) };
};

/** Elemento, cores e as figuras que cada chefe chama quando mostra tudo. */
type Look = { el: El; pal: Pal; giants: (GiantKind | "serpente")[]; n?: number; motif?: Motif; arm?: ArmKind; orb?: OrbKind };
const LOOKS: Record<string, Look> = {
  bossFloresta: { el: "natureza", pal: palette(0x4fe08a, 0xffc858), giants: ["mao"], n: 4, motif: "mata", arm: "lanca" },
  bossPantano: { el: "veneno", pal: palette(0xa8e83a, 0x33e7bc), giants: ["serpente"], n: 3, motif: "tinta", arm: "adaga" },
  bossDeserto: { el: "terra", pal: palette(0xffa030, 0x5decff), giants: ["lanca"], n: 5, motif: "arena", arm: "lanca" },
  bossGelo: { el: "gelo", pal: palette(0x3aa0ff, 0xd8f6ff), giants: ["martelo"], motif: "aurora", arm: "espada" },
  bossTrevas: { el: "sombra", pal: palette(0x9a3aff, 0xff427c), giants: ["caveira", "foice"], motif: "espadas", arm: "espada", orb: "buraco" },
  bossSagrado: { el: "luz", pal: palette(0xffc04a, 0xfff2c8), giants: ["fenix"], motif: "ceu", arm: "lanca" },
  bossVulcao: { el: "fogo", pal: palette(0xff4a17, 0xffc030), giants: ["serpente", "fenix"], motif: "inferno", arm: "flecha", orb: "sol" },
  secretoDragao: { el: "raio", pal: palette(0x5a82ff, 0xffd346), giants: ["serpente", "fenix"], n: 2, motif: "galaxia", arm: "flecha", orb: "buraco" },
  secretoDemonio: { el: "sangue", pal: palette(0xff1a3c, 0xee65ff), giants: ["caveira", "mao"], n: 4, motif: "olhos", arm: "foice", orb: "buraco" },
  secretoGelo: { el: "gelo", pal: palette(0x38d7ff, 0x8a72ff), giants: ["lanca"], n: 6, motif: "lua", arm: "florete" },
  galhardo: { el: "natureza", pal: palette(0x4fe08a, 0xffc858), giants: ["lobo"] },
  avo: { el: "veneno", pal: palette(0xa8e83a, 0x33e7bc), giants: ["serpente"] },
  oleiro: { el: "terra", pal: palette(0xff9c2e, 0x5decff), giants: ["punho"], n: 3 },
  viuvaLago: { el: "gelo", pal: palette(0x4ab0ff, 0xd8f6ff), giants: ["lanca"], n: 3 },
  colecionador: { el: "sombra", pal: palette(0x9a3aff, 0xff427c), giants: ["foice"] },
  sacristao: { el: "luz", pal: palette(0xffc04a, 0xfff2c8), giants: ["martelo"] },
  fornalha: { el: "fogo", pal: palette(0xff4a17, 0xffc030), giants: ["fenix"] },
};
const EL: Partial<Record<Zone["el"], El>> = { fogo: "fogo", gelo: "gelo", veneno: "veneno", sombra: "sombra", luz: "luz", terra: "terra", sangue: "sangue", raio: "raio", vento: "vento" };

/**
 * O espetáculo dos chefes: a carga antes do golpe, o impacto quando ele chega, a
 * troca de forma e a queda. Só desenha; as marcas do chão e o dano continuam em
 * `horde.ts`, e nada aqui nasce antes da hora em que a marca já avisou.
 */
export class BossShow {
  private readonly acts = new WeakMap<object, object>();
  private readonly beats = new WeakMap<object, string>();

  /** Quantas áreas estouraram quase juntas: numa chuva de vinte, só as primeiras vêm inteiras. */
  private crowd = 0;
  private lastLand = -1;

  /** O lugar que cada ult já abriu, e o colosso em cena. */
  private readonly realms = new WeakMap<object, object>();
  private titan: { body: Titan; x: number; z: number; zone: Zone; lunge: number } | null = null;

  readonly s: Spectacle;

  constructor(s: Spectacle) {
    this.s = s;
  }

  private look(m: Pick<Mob, "kind" | "def">): Look {
    return LOOKS[m.kind] ?? { el: EL[m.def.el] ?? "aço", pal: palette(ELEMENTS[m.def.el].color), giants: [] };
  }

  /** Um golpe novo começou: a energia corre para o corpo dele. */
  frame(m: Mob) {
    const a = m.act;
    if (!m.alive || !a || this.acts.get(m) === a) return;
    this.acts.set(m, a);
    const { pal, el } = this.look(m);
    const first = Math.max(0.25, Math.min(1.6, a.segs[0].hit));
    const r = m.scale * 1.5 + 1;
    const heavy = m.phase2 || a.total > 2.2;
    this.s.charge(m.x, m.y, m.z, r, pal, first);
    this.s.halo(m.x, m.y + m.crown * m.scale * 0.6 + m.alt, m.z, r, pal, first * 0.8, 0, 0.3);
    if (heavy) {
      this.s.dim(0.4, first, pal, V(m.x, m.y + 1, m.z));
      if (el === "raio" || el === "sangue") this.s.arcs(m.x, m.y + m.alt, m.z, r, pal, 9, { dur: first });
      // Fitas finas e só da cintura para baixo: o corpo do chefe precisa continuar legível.
      else this.s.helix(m.x, m.y + m.alt * 0.6, m.z, r * 0.8, m.crown * m.scale * 0.45, pal, { dur: first, turns: 1.4, n: 2, w: r * 0.08 });
    }
  }

  /** As figuras do chefe em volta de um ponto. */
  private summon(look: Look, x: number, y: number, z: number, yaw: number, size: number, dur: number, d = 0, ghost = 0.5) {
    const { pal } = look;
    const g = this.s.giants;
    const n = look.n ?? 1;
    for (const kind of look.giants) {
      const many = kind === "serpente" || kind === "mao" || kind === "lanca" || kind === "punho" ? n : 1;
      for (let i = 0; i < many; i++) {
        // Sempre atrás e dos lados do chefe: na frente, a figura taparia a luta.
        const a = kind === "serpente" ? yaw + (i / many) * TAU + 0.5 : yaw + (many > 1 ? (i / (many - 1) - 0.5) * 3.6 : 0);
        const sx = Math.sin(a), cz = Math.cos(a);
        if (kind === "serpente") {
          const r = size * (1 + i * 0.35);
          g.serpent(pal, (u, o) => {
            const b = a + u * TAU * 1.35 * (i % 2 ? -1 : 1);
            o.set(x + Math.sin(b) * r * (1.1 - u * 0.4), y + 0.4 + size * 1.7 * Math.sin(Math.min(1, u * 1.1) * 1.75) + Math.sin(u * 14 + i) * 0.3, z + Math.cos(b) * r * (1.1 - u * 0.4));
          }, { dur, d: d + i * 0.14, size: size * 0.16, len: 0.6, ghost });
        } else if (kind === "mao" || kind === "punho") {
          const r = size * 1.6;
          g.show(kind, pal, (u) => ({ x: x + sx * r, y: y + size * (-0.6 + 1.3 * out(u * 3)), z: z + cz * r, yaw: a, pitch: -1.3, size: size * 0.62 }), { dur, d: d + i * 0.07, ghost });
        } else if (kind === "lanca") {
          const r = size * 1.5;
          g.show(kind, pal, (u) => ({ x: x + sx * r, y: y + size * 4 * (1 - Math.min(1, u * 4) ** 3), z: z + cz * r, yaw: a, size: size * 0.62 }), { dur, d: d + i * 0.09, ghost });
        } else if (kind === "martelo") {
          const back = size * 1.3;
          g.show(kind, pal, (u) => ({ x: x + sx * back, y: y + size * (0.4 + 3.4 * (1 - Math.min(1, u * 3) ** 3)), z: z + cz * back, yaw, size: size * 0.95 }), { dur, d, ghost });
        } else {
          const back = size * 0.9;
          g.show(kind, pal, (u, t) => ({
            x: x + Math.sin(yaw) * back, y: y + size * (0.7 + 0.8 * out(u * 2.4)) + Math.sin(t * 2.2) * 0.15, z: z + Math.cos(yaw) * back,
            yaw: yaw + (kind === "foice" ? -2 + out(u * 1.5) * 4 : 0), size: size * (kind === "foice" ? 0.8 : 0.95) * (0.6 + 0.4 * out(u * 4)), flap: kind === "fenix" ? Math.sin(t * 6.5) * 0.45 : 0,
          }), { dur, d: d + (kind === "foice" ? 0.2 : 0), ghost: Math.max(ghost, 0.3) });
        }
      }
    }
  }

  /** Acordou. */
  wake(m: Mob) {
    const look = this.look(m);
    // Montar o colosso só na hora da ult travaria o quadro.
    for (const mv of m.def.skills) for (const [, f] of mv.fx) {
      if (f.k === "colossus") this.s.titans.prepare(f.kind);
      if (f.k === "lanes") this.s.legions.prepare(m.kind === "secretoGelo" ? "sombra" : "cavaleiro", null);
    }
    if (look.arm) this.s.legions.prepare(null, look.arm);
    const r = m.scale * 2 + 2;
    this.s.dim(0.62, 1.3, look.pal, V(m.x, m.y + 1, m.z));
    this.s.charge(m.x, m.y, m.z, r, look.pal, 0.8);
    this.s.wait(0.55, () => {
      this.s.blast(m.x, m.y, m.z, r, look.pal, { k: 1.4 });
      this.s.flourish(look.el, m.x, m.y, m.z, r, look.pal);
      for (let i = 0; i < 3; i++) this.s.halo(m.x, m.y + 0.5 + i * 0.7, m.z, r * (1.2 + i * 0.4), look.pal, 0.7, i * 0.08);
    });
  }

  /** Mudou de forma: a cena mais cheia da luta. */
  form(m: Mob, last: boolean) {
    const look = this.look(m);
    const { pal } = look;
    const at = V(m.x, m.y + 1, m.z);
    const r = m.scale * 2 + 3;
    this.s.dim(0.78, 1.9, pal, at);
    this.s.impact(at, pal, 0.1);
    this.s.column(m.x, m.y, m.z, m.scale * 0.8 + 0.6, 17, pal, 1.4);
    this.s.blast(m.x, m.y, m.z, r, pal, { k: 2.4 });
    this.s.flourish(look.el, m.x, m.y, m.z, r, pal, 0.1);
    this.s.helix(m.x, m.y, m.z, r * 0.8, 9, pal, { turns: 2.6, dur: 1.1, n: 3, w: r * 0.1 });
    for (let i = 0; i < 5; i++) this.s.thunder(m.x + Math.sin(i * 1.26) * r, m.y, m.z + Math.cos(i * 1.26) * r, pal, { d: 0.15 + i * 0.12 });
    this.s.rocks(m.x, m.y, m.z, pal, { n: 26, r: r * 1.2, size: 0.24, lift: 4.5, dur: 2.2 });
    this.summon(look, m.x, m.y, m.z, m.yaw, m.scale * 1.7 + 1.4, last ? 2.6 : 2.1, 0.12);
  }

  /** Caiu. */
  fell(m: Mob) {
    const look = this.look(m);
    const { pal } = look;
    const r = m.scale * 2 + 3;
    const at = V(m.x, m.y + 1, m.z);
    this.s.giants.clear();
    this.s.titans.clear();
    this.s.domains.fall();
    this.s.dim(0.7, 1.5, pal, at);
    this.s.impact(at, pal, 0.12);
    this.s.blast(m.x, m.y, m.z, r, pal, { k: 2 });
    this.s.wait(0.9, () => {
      this.s.blast(m.x, m.y, m.z, r * 1.3, pal, { k: 2.4 });
      this.s.column(m.x, m.y, m.z, m.scale + 0.5, 18, pal, 1.5);
      this.s.flourish(look.el, m.x, m.y, m.z, r, pal);
    });
    for (let i = 0; i < 5; i++) this.s.flakes(m.x, m.y + 0.5, m.z, r * 0.8, [pal.hot, pal.bright, pal.alt], 18, { d: i * 0.45, up: 2.2, dur: 2, size: 0.1 });
  }

  /** O golpe que toma a arena inteira: o céu avisa enquanto o herói corre. */
  doom(m: Mob, z: Zone) {
    const look = this.look(m);
    const h = 9;
    this.s.dim(0.55, z.full, look.pal, V(z.x, z.y + h * 0.5, z.z));
    if (look.orb) {
      // O astro cresce a olhos vistos e despenca no fim: é o relógio do golpe.
      const star = this.s.domains.orb(look.orb, look.pal, z.x, z.y + h, z.z);
      this.stage(m, z.full);
      this.s.play(z.full, (t) => {
        const u = t / z.full, fall = Math.max(0, (t - z.full + 0.35) / 0.35);
        star.size = 4.4 * out(u * 1.2);
        star.y = z.y + h - (h - 1) * fall * fall;
      }, star.end);
    } else this.s.puff(Puff.Orb, z.x, z.y + h, z.z, look.pal.main, { s1: 5.5, dur: z.full + 0.1 });
    this.s.arcs(z.x, z.y + h - 1, z.z, 5, look.pal, 16, { dur: z.full, up: 1 });
    this.s.rocks(z.x, z.y, z.z, look.pal, { n: 26, r: z.r * 0.8, size: 0.2, lift: 5, dur: z.full });
    for (let i = 0; i < 4; i++) this.s.halo(z.x, z.y + h - i * 1.7, z.z, 6 - i, look.pal, z.full * 0.6, i * 0.15);
    this.summon(look, m.x, m.y, m.z, m.yaw, m.scale * 1.5 + 1.2, Math.max(1, z.full), 0.1);
  }

  /** O lugar da ult: a arena inteira muda enquanto o golpe dura. */
  private stage(m: Mob, dur: number, l?: { x: number; z: number; r: number }) {
    const { motif, pal } = this.look(m);
    if (!motif || !m.act || this.realms.get(m) === m.act) return;
    this.realms.set(m, m.act);
    const at = l ?? { x: m.x, z: m.z, r: 14 };
    this.s.domains.raise(motif, night(pal), { x: at.x, y: m.y, z: at.z, r: at.r + 3, yaw: m.yaw, dur: Math.max(dur, m.act.total - m.act.t) });
    this.s.wide(0.6, dur);
  }

  ultimate(m: Mob, duration: number, arena: { x: number; z: number; r: number }, anchor: { x: number; z: number }) {
    const { pal } = this.look(m);
    this.stage(m, duration, arena);
    this.s.charge(m.x, m.y, m.z, m.scale * 2.4, pal, Math.min(1.75, m.act!.wind));
    const cast = m.act!;
    this.s.dim(0.52, Math.min(1.5, cast.wind), pal, V(m.x, m.y + 1, m.z));
    const eclipse = m.kind === "secretoDragao";
    if (eclipse || m.kind === "bossVulcao") {
      const floor = m.y;
      const star = this.s.domains.orb(eclipse ? "buraco" : "sol", pal, anchor.x, floor + 9, anchor.z);
      this.s.play(cast.wind, () => {
        if (m.act !== cast) { star.size = 0; return; }
        const u = Math.min(1, cast.t / cast.wind);
        // A umbra cresce atrás da espiral. O núcleo de Ignarok despenca na cratera.
        star.size = eclipse ? 3.4 * out(u) : 4.1 * Math.min(1, u * 2);
        star.y = floor + (eclipse ? 8.94 - 7 * u ** 5 : 10.76 - 10 * u ** 3);
      }, star.end);
      if (!eclipse) this.s.rocks(anchor.x, floor, anchor.z, pal, { n: 22, r: 5, size: 0.38, lift: 7, dur: cast.wind });
    }
  }

  /** Um golpe do colosso: ele se ergue no primeiro e desce no último. */
  colossus(m: Mob, f: Extract<Fx, { k: "colossus" }>, z: Zone, lair: { x: number; z: number; r: number }) {
    const { pal } = this.look(m);
    const s = this.s;
    let t = this.titan;
    if (!f.i || !t) {
      const dur = (f.n - f.i) * f.gap + 1.2, size = 7.6;
      this.stage(m, dur, lair);
      // Atrás do boss e de lado, visto de quem está fugindo.
      const a = Math.atan2(m.x - z.x, m.z - z.z), dx = Math.sin(a), dz = Math.cos(a);
      const x = z.x + dx * size * 1.4 - dz * size * 0.72, q = z.z + dz * size * 1.4 + dx * size * 0.72;
      const body = s.titans.call(f.kind, pal, { x, y: m.y, z: q, yaw: Math.atan2(z.x - x, z.z - q), size, dur });
      const made = (t = this.titan = { body, x, z: q, zone: z, lunge: 0 });
      s.blast(x, m.y, q, 5, pal, { k: 1.8 });
      s.column(x, m.y, q, 2, 16, pal, 1.1);
      s.wide(1, dur);
      let last = 0;
      s.play(dur, (now) => {
        const dt = now - last, b = made.body, to = made.zone;
        last = now;
        const gx = to.x - made.x, gz = to.z - made.z, l = Math.hypot(gx, gz) || 1;
        made.lunge += ((to.live > 0 || to.delay <= 0 ? 0 : 1) - made.lunge) * Math.min(1, dt * 4);
        const go = (Math.min(b.size * 0.9, Math.max(0, l - b.size * 0.65)) * made.lunge) / l;
        b.x = made.x + gx * go;
        b.z = made.z + gz * go;
        const want = Math.atan2(gx, gz) - b.yaw;
        b.yaw += Math.atan2(Math.sin(want), Math.cos(want)) * Math.min(1, dt * 5);
      }, () => { if (this.titan === made) this.titan = null; });
    }
    t.zone = z;
    const blow: Blow = f.i === f.n - 1 ? "esmaga" : f.kind === "farao" ? "invoca" : f.kind === "ceifador" || (f.kind === "serafim" && f.i % 2 === 0) ? "varre" : (["soco", "esmaga"] as const)[f.i % 2];
    z.blow = blow;
    t.body.strike(blow, z.delay / HIT_AT, f.i % 2 === 1);
    s.floor(Floor.Seal, z.x, z.y, z.z, z.r, pal, 0.6);
  }

  /** Cavaleiros atravessando as faixas marcadas, no compasso da batida. */
  cavalry(m: Mob, lanes: Zone[]) {
    const { pal } = this.look(m);
    const s = this.s;
    const kind: TroopKind = m.kind === "secretoGelo" ? "sombra" : "cavaleiro";
    this.stage(m, 3.4);
    const crowd = s.legions.troop(kind, pal, lanes.length * 7);
    const stride = s.legions.stride(kind), first = lanes[0].delay;
    s.play(first + 1.3, (t) => {
      crowd.units.forEach((u, i) => {
        const z = lanes[i % lanes.length], k = Math.floor(i / lanes.length);
        const fx = -Math.sin(z.yaw), fz = -Math.cos(z.yaw), v = (z.r + 9) / 0.95, side = ((k % 3) - 1) * z.w * 0.28;
        // Espera na borda, à vista, e dispara quando a faixa passa a valer.
        const d = -1 - k * 1.3 + Math.max(0, t - first + 0.4) * v;
        Object.assign(u, { x: z.x + fx * d + fz * side, y: z.y, z: z.z + fz * d - fx * side, size: 1.3, dx: fx, dy: 0, dz: fz, run: t > first - 0.4 ? 1 : 0, act: 0.3, phase: (Math.max(0, d) * 0.9) / stride + i * 0.37, show: d > z.r ? Math.min(2, 1 + (d - z.r) * 0.3) : Math.min(1, t * 2) });
      });
    }, crowd.end);
  }

  /** Armas do boss que param no ar em cima de cada marca e descem com ela. */
  blades(m: Mob, spots: Zone[], ult = false) {
    const { pal, arm } = this.look(m);
    if (!arm || !spots.length) return;
    const s = this.s;
    if (ult) this.stage(m, 3.6);
    const step = Math.ceil(spots.length / (s.density > 0.6 ? 48 : 26));
    const list = spots.filter((_, i) => i % step === 0).map((z) => ({ z, t: z.delay }));
    const crowd = s.legions.arms(arm, pal, list.length);
    s.play(Math.max(...list.map((q) => q.t)) + 0.9, (t) => {
      crowd.units.forEach((u, i) => {
        const { z, t: at } = list[i];
        const left = at - t, fall = Math.min(1, Math.max(0, 1 - left / 0.22)), born = Math.min(1.1, at);
        const lean = Math.sin(i * 2.4) * 0.16, tilt = Math.cos(i * 2.4) * 0.16, h = 7.5 * (1 - fall * fall);
        Object.assign(u, { x: z.x - lean * h, y: z.y + 0.25 + h, z: z.z - tilt * h, size: 1.5 + z.r * 0.75, dx: lean, dy: -1, dz: tilt, show: left < -0.35 ? Math.min(2, 1 + (-left - 0.35) / 0.4) : Math.min(1, Math.max(0, (t - at + born) / 0.3)) });
      });
    }, crowd.end);
  }

  /** Serpente que salta de um lado da marca e mergulha do outro. */
  maw(m: Mob, z: Zone) {
    const { pal, el } = this.look(m);
    const s = this.s;
    this.stage(m, 5);
    const fx = -Math.sin(z.yaw), fz = -Math.cos(z.yaw), lead = 0.45, dur = 1.25;
    s.wait(Math.max(0, z.delay - lead), () => {
      s.blast(z.x, z.y, z.z, 2.8, pal, { k: 0.8 });
      s.giants.serpent(pal, (u, o) => o.set(z.x + fx * z.r * u, z.y - 1.2 + Math.sin(u * Math.PI) * 3.4, z.z + fz * z.r * u), { dur, size: z.w * 0.27, len: 0.62 });
      s.wait(dur * 0.62, () => { s.blast(z.x + fx * z.r, z.y, z.z + fz * z.r, 2.6, pal, { k: 0.6 }); s.flourish(el, z.x + fx * z.r, z.y, z.z + fz * z.r, 2, pal); });
    });
  }

  /** O golpe chegou. */
  land(m: Mob, z: Zone) {
    if (z.tick || z.puddle) return;
    const own = this.look(m);
    const boss = !!m.boss;
    const pal = z.el === m.def.el || z.el === "corte" ? own.pal : palette(ELEMENTS[z.el].color, own.pal.alt);
    const el = z.el === m.def.el ? own.el : EL[z.el] ?? "aço";
    const fx = -Math.sin(z.yaw), fz = -Math.cos(z.yaw);
    const s = this.s;
    switch (z.shape) {
      case Zs.Doom: {
        s.impact(V(z.x, z.y + 1, z.z), pal, 0.12);
        s.dim(0.7, 0.6, pal, V(z.x, z.y + 1, z.z));
        for (let i = 0; i < 17; i++) {
          const a = i * 2.4, d = Math.sqrt((i + 0.5) / 17) * z.r;
          const x = z.x + Math.sin(a) * d, q = z.z + Math.cos(a) * d;
          // O abrigo continua limpo: quem se salvou precisa ver que se salvou.
          if (z.safe!.some((p) => Math.hypot(x - p.x, q - p.z) < p.r + 2.4)) continue;
          s.blast(x, z.y, q, 2.6, pal, { k: 0.4, d: i * 0.012, web: i % 2 === 0 });
          if (i % 2) s.flourish(el, x, z.y, q, 2.2, pal, i * 0.015);
          else s.thunder(x, z.y, q, pal, { d: i * 0.015 });
        }
        return;
      }
      case Zs.Disc: {
        if (z.show <= 0) return;
        if (z.blow) {
          slam(s, z.blow, el, pal, this.titan?.body ?? { x: m.x, y: m.y, z: m.z, yaw: m.yaw, size: 9 }, V(z.x, z.y, z.z), z.r, z.r > 4.4);
          return;
        }
        this.crowd = s.now - this.lastLand < 0.12 && s.now >= this.lastLand ? this.crowd + 1 : 0;
        this.lastLand = s.now;
        if (this.crowd > 3) {
          s.blast(z.x, z.y, z.z, z.r, pal, { k: -0.7, web: false, rock: false, smoke: false });
          if (this.crowd % 3 === 0) s.flourish(el, z.x, z.y, z.z, z.r * 0.8, pal, 0.03);
          return;
        }
        const k = boss ? 0.6 + z.r * 0.14 : 0.1;
        s.blast(z.x, z.y, z.z, z.r, pal, { k, web: boss || z.r > 1.6, rock: boss, smoke: boss });
        if (boss || z.r > 2) s.flourish(el, z.x, z.y, z.z, z.r * 0.85, pal, 0.03);
        if (boss && (z.landing || z.ahead === -1 || z.r > 4.5)) {
          s.impact(V(z.x, z.y, z.z), pal, 0.07);
          s.halo(z.x, z.y + 0.6, z.z, z.r * 1.5, pal, 0.6);
        }
        return;
      }
      case Zs.Cone: {
        const h = (boss ? 1.1 : 0.8) * Math.max(0.8, m.scale * 0.6) + m.alt * 0.5;
        const back = m.act?.segs.some((p) => p.anim === "corteE" && Math.abs(p.hit - m.act!.t) < 0.08) ?? false;
        const sweep = Math.max(1.4, z.arc) * (back ? -1 : 1);
        s.swoosh(z.x, z.y + h, z.z, pal, { r: z.r, w: z.r * 0.62, sweep, yaw: z.yaw, tilt: back ? -0.2 : 0.2, dur: 0.46 });
        if (!boss) return;
        s.swoosh(z.x, z.y + h + 0.2, z.z, pal, { r: z.r * 0.82, w: z.r * 0.22, sweep: sweep * 0.9, yaw: z.yaw, tilt: back ? -0.12 : 0.28, dur: 0.4, d: 0.04, hue: pal.alt });
        s.spikes(z.x + fx * z.r * 0.5, z.y + h, z.z + fz * z.r * 0.5, pal, { n: 18, r: z.r * 0.8, w: 0.1, dur: 0.36, dir: V(fx, 0.12, fz), spread: 0.75 });
        s.blast(z.x + fx * z.r * 0.72, z.y, z.z + fz * z.r * 0.72, z.r * 0.3, pal, { k: 0.2 });
        return;
      }
      case Zs.Line: {
        if (z.wall) {
          for (let d = 1.4; d < z.r; d += 3.4) s.blast(z.x + fx * d, z.y, z.z + fz * d, 1.6, pal, { k: 0, web: false, rock: false });
          return;
        }
        s.spikes(z.x, z.y + 0.8, z.z, pal, { n: boss ? 26 : 10, r: z.r * 1.05, w: 0.08 + z.w * 0.1, dur: 0.42, dir: V(fx, 0.02, fz), spread: 0.08, area: z.w * 0.3 });
        if (boss) for (let i = 1; i <= 4; i++) s.blast(z.x + (fx * z.r * i) / 4, z.y, z.z + (fz * z.r * i) / 4, Math.min(2.4, z.w * 0.7 + 0.5), pal, { k: 0.1, d: i * 0.04, smoke: i % 2 === 0 });
        return;
      }
      case Zs.Ring:
        s.blast(z.x, z.y, z.z, 2.4, pal, { k: 0.8 });
        s.floor(Floor.Shock, z.x, z.y, z.z, Math.min(9, z.r * 0.6), pal, Math.max(0.4, z.dur * 0.6));
    }
  }

  /** Sopro e feixe enquanto duram: chamado algumas vezes por segundo. */
  spray(m: Mob, z: Zone, y: number) {
    const pal = z.el === m.def.el ? this.look(m).pal : palette(ELEMENTS[z.el].color);
    const s = this.s;
    const fx = -Math.sin(z.yaw), fz = -Math.cos(z.yaw);
    const drop = (z.y + 0.7 - y) / z.r;
    const x = m.x + fx * m.scale * 0.35, q = m.z + fz * m.scale * 0.35;
    if (z.shape === Zs.Line) {
      s.spikes(x, y, q, pal, { n: 5, r: z.r, w: 0.1 + z.w * 0.24, dur: 0.24, dir: V(fx, drop, fz), spread: 0.02 });
      s.hit(z.x + fx * z.r * 0.95, z.y + 0.6, z.z + fz * z.r * 0.95, pal, 1.2);
      return;
    }
    s.spikes(x, y, q, pal, { n: m.boss ? 15 : 6, r: z.r, w: 0.12 + z.r * 0.045, dur: 0.38, dir: V(fx, drop, fz), spread: z.arc * 0.42 });
    s.puff(Puff.Smoke, x + fx * z.r * 0.55, y + drop * z.r * 0.55, q + fz * z.r * 0.55, pal.main, { s0: 0.6, s1: 1.2 + z.r * 0.16, dur: 0.55, vx: fx * 6, vy: 0.6, vz: fz * 6, a: 0.65 });
  }

  /** Puxão da Boca do Abismo e do Eclipse. */
  pull(m: Mob, dur: number) {
    const { pal } = this.look(m);
    const y = m.y + m.alt + m.crown * m.scale + 1.6;
    this.s.puff(Puff.Hole, m.x, y, m.z, pal.main, { s1: m.scale * 1.3 + 1.4, dur });
    this.s.dim(0.5, dur, pal, V(m.x, y, m.z));
    for (let i = 0; i * 0.3 < dur; i++) this.s.spikes(m.x, m.y + 0.8, m.z, pal, { n: 14, r: 10, w: 0.07, dur: 0.6, d: i * 0.3, up: 0, mode: 1 });
    this.s.rocks(m.x, m.y, m.z, pal, { n: 18, r: 7, size: 0.16, lift: 3, dur });
  }

  /** Caçadas: as mesmas cenas, tiradas das etapas do golpe. */
  hunt(m: Hunter, region: CoreBiomeId, t: number) {
    void region;
    void t;
    const a = m.action;
    if (!m.alive || !a) return;
    const look = this.look(m);
    const { pal, el } = look;
    const s = this.s;
    if (this.acts.get(m) !== a) {
      this.acts.set(m, a);
      this.beats.delete(a);
      s.charge(m.x, m.y, m.z, m.scale * 1.4 + 0.8, pal, Math.max(0.25, Math.min(1.4, a.wind)));
    }
    const state = stage(a, a.t);
    if ((state !== "impacto" && state !== "repetir") || this.beats.get(a) === state) return;
    this.beats.set(a, state);
    const q = a.origin;
    const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw);
    switch (a.move) {
      case "cut": case "bite": case "sweep": case "strike": case "blink": case "ridge": {
        const r = Math.max(2, a.range), sweep = Math.max(1.6, (a.width * Math.PI) / 180) * (state === "repetir" ? -1 : 1);
        s.swoosh(m.x, m.y + 1.1, m.z, pal, { r, w: r * 0.42, sweep, yaw: a.yaw, tilt: 0.2, dur: 0.42 });
        s.swoosh(m.x, m.y + 1.3, m.z, pal, { r: r * 0.82, w: r * 0.2, sweep, yaw: a.yaw, tilt: 0.3, dur: 0.4, d: 0.04, hue: pal.alt });
        s.spikes(m.x + fx * r * 0.5, m.y + 1.1, m.z + fz * r * 0.5, pal, { n: 14, r: r * 0.7, w: 0.08, dur: 0.34, dir: V(fx, 0.1, fz), spread: 0.7 });
        return;
      }
      case "swamp": case "pool": {
        const r = Math.max(1.6, a.range);
        s.blast(a.target.x, a.target.y, a.target.z, r, pal, { k: 0.9 });
        s.flourish(el, a.target.x, a.target.y, a.target.z, r * 0.85, pal, 0.03);
        s.impact(V(a.target.x, a.target.y, a.target.z), pal, 0.07);
        return;
      }
      case "wave":
        s.blast(q.x, q.y, q.z, 2.6, pal, { k: 1.2 });
        s.flourish(el, q.x, q.y, q.z, 2.4, pal);
        s.impact(V(q.x, q.y, q.z), pal, 0.07);
        return;
      case "salvo":
        s.dim(0.5, 0.9, pal, V(m.x, m.y + 1, m.z));
        s.blast(m.x, m.y, m.z, 3, pal, { k: 1.4 });
        this.summon(look, m.x, m.y, m.z, m.yaw, m.scale * 1.5 + 1, 1.6, 0, 0.3);
        return;
      default:
        s.spikes(q.x, q.y + 1, q.z, pal, { n: 24, r: Math.max(3, a.limit || a.range), w: 0.16, dur: 0.5, dir: V(fx, 0.02, fz), spread: 0.1 });
        s.blast(q.x + fx, q.y, q.z + fz, 1.6, pal, { k: 0.5 });
    }
  }

  /** Uma forma nova de caçada ou de monstro que evolui. */
  surge(x: number, y: number, z: number, r: number, hue: number) {
    const pal = palette(hue);
    this.s.blast(x, y, z, r, pal, { k: 0.8 });
    this.s.column(x, y, z, r * 0.4, 7, pal, 0.8);
  }

  /** Rastro dos projéteis das criaturas. */
  trail(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, hue: number) {
    const v = Math.hypot(vx, vy, vz);
    this.s.spikes(x, y, z, palette(hue), { n: 1, r: Math.min(2.2, 0.3 + v * 0.09), w: size * 0.55, dur: 0.24, dir: V(-vx, -vy, -vz), spread: 0.1, gap: 0 });
  }
}

/** Para o teste conferir que nenhum chefe ficou sem cena própria. */
export const bossLooks = LOOKS;
