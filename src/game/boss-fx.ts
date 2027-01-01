import { Vector3, type Scene } from "three";
import type { AudioBus } from "./audio";
import { coreBiome, type CoreBiomeId } from "./content";
import type { Mob, Zone } from "./horde";
import type { Hunter } from "./hunts/encounters";
import { hunts, stage, type Position } from "./hunts/rules.ts";
import { BossRibbons } from "./boss-ribbons.ts";
import { drawBossUltimate } from "./boss-ultimate-fx.ts";
import { Zs } from "./zone-shape.ts";

const TAU = Math.PI * 2;
const clamp = (n: number) => Math.max(0, Math.min(1, n));

// The second color is a counterpoint to the monster's natural glow. Dark
// edges are deliberate, especially against the snow and the sacred plateau.
const styles = {
  floresta: { color: 0x53ef93, accent: 0xffc858, petals: 7 },
  pantano: { color: 0xb4ed36, accent: 0x33e7bc, petals: 3 },
  deserto: { color: 0xff9c2e, accent: 0x5decff, petals: 4 },
  gelo: { color: 0x309dff, accent: 0xbefaff, petals: 6 },
  trevas: { color: 0x9629ff, accent: 0xff427c, petals: 5 },
  sagrado: { color: 0xffa62b, accent: 0xffedac, petals: 8 },
  vulcao: { color: 0xff4217, accent: 0xffb626, petals: 5 },
  secretoGelo: { color: 0x38d7ff, accent: 0x7662ff, petals: 6 },
  secretoDemonio: { color: 0xff1438, accent: 0xee65ff, petals: 4 },
  secretoDragao: { color: 0x668bff, accent: 0xffd346, petals: 9 },
};

type Theme = (typeof styles)[keyof typeof styles];
function theme(m: Mob) {
  return m.kind === "secretoGelo" || m.kind === "secretoDemonio" || m.kind === "secretoDragao"
    ? styles[m.kind]
    : styles[coreBiome(m.def.biome)];
}

type Contact = Pick<Zone, "shape" | "x" | "y" | "z" | "yaw" | "r" | "arc" | "w"> & {
  style: Theme;
  age: number;
  reverse: boolean;
};

/**
 * One draw call for an entire fight. A cast is attached to the actor, an
 * impact to a frozen zone, a continuous effect to the live collision volume.
 * None of the three consults the hero's position.
 */
export class BossFx {
  rich = true;
  private readonly ribbon: BossRibbons;
  private contacts: Contact[] = [];
  private soundDelay = 0;
  private readonly audio?: AudioBus;
  private readonly muzzle = new Vector3();

  constructor(scene: Scene, audio?: AudioBus) {
    this.ribbon = new BossRibbons(scene);
    this.audio = audio;
  }

  begin() {
    this.ribbon.begin();
  }

  ultimate(z: Zone) {
    drawBossUltimate(this.ribbon, z, this.rich);
  }

  world(m: Mob, t: number) {
    const a = m.act;
    if (!m.alive || !a || m.daze > 0 || m.asleep > 0 || m.under >= 0.9 || !m.mesh.visible) return;
    const style = theme(m);
    let seg = a.segs[0];
    for (const part of a.segs) if (a.t >= part.from) seg = part;
    const wind = clamp((a.t - seg.from) / Math.max(0.01, seg.hit - seg.from));
    const release = Math.max(0, a.t - seg.hit);
    const power = wind * (1 - clamp(release / 0.33));
    if (power > 0.01) this.cast(m, style, t, power, m.phase2 || seg.anim === "urro");
    if (m.dashT > 0 || m.circle || m.leap) this.wake(m, style, t);
    if (m.gazeT > 0 || m.pullT > 0 || seg.anim === "eclipse") {
      this.sigil(m, style, t, clamp(Math.min(a.t * 3, (a.total - a.t) * 4)));
    }
  }

  /** The ribbons coil inward as the creature winds up. */
  private cast(m: Mob, style: Theme, t: number, power: number, strong: boolean) {
    const { x, y, z } = m.mesh.position;
    const h = m.scale * m.crown;
    const w = m.scale * (strong ? 1.2 : 0.99);
    const strands = this.rich ? (strong ? 4 : 3) : 2;
    const steps = this.rich ? 26 : 16;
    const sharp = style === styles.deserto || style === styles.gelo || style === styles.secretoGelo;
    for (let i = 0; i < strands; i++) {
      const side = style === styles.trevas && i % 2 ? -1 : 1;
      this.ribbon.stroke(i % 2 ? style.accent : style.color, 0.9 * power);
      for (let j = 0; j <= steps; j++) {
        const u = j / steps;
        const phase = u * 3.7 + t * 4;
        const a = side * phase + (TAU * i) / strands;
        const pulse = Math.sin(a * style.petals + t * 2);
        const r = w * (1.32 - u * 0.55 - power * 0.22 + (sharp ? 0.12 : 0.04) * pulse);
        const height = h * (0.09 + u * 0.72 + 0.055 * Math.sin(phase * 2 + i));
        this.ribbon.point(
          x + Math.sin(a) * r,
          y + height,
          z + Math.cos(a) * r,
          (0.04 + power * 0.14) * Math.min(1.7, m.scale) * Math.sin(Math.PI * u),
        );
      }
    }
    if (strong || m.phase3) this.corona(m, style, t, power);
  }

  private corona(m: Mob, style: Theme, t: number, power: number) {
    const { x, y, z } = m.mesh.position;
    const h = m.scale * m.crown;
    const r = m.scale * (0.48 + 0.56 * power);
    const n = style.petals * (m.phase3 ? 2 : 1);
    // Lift each point of the crown in sequence as the monster inhales.
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n + t * 0.78;
      const peak = 0.24 + 0.1 * Math.sin(t * 6 - i * 2);
      this.ribbon.stroke(i % 2 ? style.color : style.accent, power);
      for (let j = -1; j <= 1; j++) {
        const rad = r * (j === 0 ? 1.1 : 0.75);
        const b = a + (j * Math.PI) / n;
        this.ribbon.point(
          x + Math.sin(b) * rad,
          y + h * (0.88 + (j === 0 ? peak * power : 0)),
          z + Math.cos(b) * rad,
          j === 0 ? 0.17 : 0.025,
        );
      }
    }
  }

  private sigil(m: Mob, style: Theme, t: number, power: number) {
    const { x, y, z } = m.mesh.position;
    const h = m.scale * m.crown;
    const r = m.scale * (m.phase3 ? 1.35 : 1.15) * power;
    const eye = style === styles.secretoGelo;
    const mouths = style === styles.secretoDemonio;
    // Vertical seal: Ysmir opens an eye, Azhgorath closes four jaws,
    // Vharoth silhouettes the eclipse in a broken disk.
    for (let i = 0; i < 4; i++) {
      const spin = (i % 2 ? t : -t) * 1.3;
      this.ribbon.stroke(i % 2 ? style.accent : style.color, power);
      for (let j = 0; j <= 20; j++) {
        const u = j / 20;
        const a = eye ? u * Math.PI + i * Math.PI : (i * TAU) / 4 + u * 1.35 + spin;
        const rx = eye && i >= 2 ? 0.12 : 1;
        const ry = eye ? (i < 2 ? 0.39 : 0.3) : 1;
        const k = mouths ? 0.45 + u * u * 0.55 : 1;
        const along = Math.cos(a) * r * k * rx;
        const off = -m.scale * 0.12;
        this.ribbon.point(
          x + Math.cos(m.yaw) * along - Math.sin(m.yaw) * off,
          y + h * 1.12 + Math.sin(a) * r * ry * k,
          z - Math.sin(m.yaw) * along - Math.cos(m.yaw) * off,
          (0.15 + 0.18 * Math.sin(u * Math.PI)) * (mouths ? 1 - u : 1),
        );
      }
    }
  }

  /** Speed lines run backwards from the shoulders, never ahead of contact. */
  private wake(m: Mob, style: Theme, t: number) {
    const { x, y, z } = m.mesh.position;
    const n = this.rich ? 6 : 4;
    for (let i = 0; i < n; i++) {
      this.ribbon.stroke(i % 3 ? style.color : style.accent, 0.82);
      const side = (i % 2 ? -1 : 1) * m.scale * (0.42 + 0.08 * i);
      for (let j = 0; j <= 12; j++) {
        const u = j / 12;
        const d = m.scale * u * (1.8 + 0.3 * (i % 3));
        const rise = m.crown * m.scale * (0.25 + 0.08 * i) + Math.sin(t * 11 - u * 4 + i) * 0.13;
        this.ribbon.point(
          x + Math.sin(m.yaw) * d + Math.cos(m.yaw) * side,
          y + rise,
          z + Math.cos(m.yaw) * d - Math.sin(m.yaw) * side,
          0.12 * (1 - u),
        );
      }
    }
  }

  /** Register short-lived hits at simulation time, even between render frames. */
  impact(m: Mob, z: Zone) {
    if (z.tick || z.puddle || z.shape === Zs.Ring) return;
    const { shape, x, y, z: depth, yaw, r, arc, w } = z;
    if (this.contacts.length >= 16) this.contacts.shift();
    this.contacts.push({
      shape,
      x,
      y,
      z: depth,
      yaw,
      r,
      arc,
      w,
      style: theme(m),
      age: 0,
      reverse:
        m.act?.segs.some((s) => s.anim === "corteE" && Math.abs(s.hit - m.act!.t) < 0.08) ?? false,
    });
    if (this.soundDelay > 0 || !this.audio || !z.loud) return;
    this.soundDelay = 0.38;
    switch (m.def.biome) {
      case "floresta":
        this.audio.snap();
        break;
      case "pantano":
        this.audio.splash(0.85);
        break;
      case "deserto":
        this.audio.chip(false);
        break;
      case "gelo":
        this.audio.signal("crack");
        break;
      case "trevas":
        this.audio.blink();
        break;
      case "sagrado":
        this.audio.signal("bell");
        break;
      case "vulcao":
        this.audio.breath(0.42);
        break;
    }
  }

  sustain(m: Mob, z: Zone, t: number) {
    const style = theme(m);
    if (z.shape === Zs.Ring) {
      this.wave(z, z.r * Math.min(1, z.live / z.dur) * 0.94, style, t);
    } else if (z.shape === Zs.Cone || z.shape === Zs.Line) {
      const cone = z.shape === Zs.Cone;
      const mouth = cone
        ? m.rig?.bossBody?.(m.phase2)?.mouthWorld(this.muzzle) ??
          m.rig?.tags?.get("head")?.[0]?.o.localToWorld(this.muzzle.set(0, -0.13, 0.21))
        : undefined;
      this.beam(
        z,
        z.yaw,
        z.r,
        cone ? 0 : z.w / 2,
        cone ? z.arc : 0,
        m.crown * m.scale * 0.62 + m.alt,
        style,
        t,
        1,
        mouth,
      );
    }
  }

  private beam(
    q: Position,
    yaw: number,
    length: number,
    half: number,
    arc: number,
    height: number,
    style: Theme,
    t: number,
    alpha = 1,
    mouth?: Position,
  ) {
    const n = this.rich ? (arc ? 7 : 5) : 3;
    const steps = this.rich ? 26 : 15;
    const dx = -Math.sin(yaw),
      dz = -Math.cos(yaw);
    const scale = mouth
      ? Math.min(1, length / Math.max(0.01, Math.hypot(mouth.x - q.x, mouth.z - q.z)))
      : 0;
    for (let i = 0; i < n; i++) {
      const central = i === 0;
      this.ribbon.stroke(i % 2 ? style.accent : style.color, alpha * (central ? 0.95 : 0.72));
      for (let j = 0; j <= steps; j++) {
        const u = j / steps;
        const a = t * 14 - u * 13 + i * 2.4;
        const angle = arc * (central ? 0 : 0.38 * Math.sin(a * 0.33 + i));
        const d = u * length;
        const side = central ? 0 : 0.65 * Math.sin(a) * half;
        const rise = central ? 0 : (0.24 + arc * u * 0.6) * Math.cos(a);
        // Track the jaw while it opens, but leave the end of the jet on
        // the actual collision boundary. Cover can shorten the whole lane.
        const w = (1 - u) * scale;
        const originX = q.x + (mouth ? (mouth.x - q.x) * w : 0);
        const originZ = q.z + (mouth ? (mouth.z - q.z) * w : 0);
        const level =
          (mouth ? mouth.y - q.y : height) * (1 - u) + 0.78 * u + rise * Math.min(1, u * 6);
        const thickness = central ? 0.28 + 0.2 * u : 0.11 + u * arc * 0.4;
        this.ribbon.point(
          originX - Math.sin(yaw + angle) * d - dz * side,
          q.y + level,
          originZ - Math.cos(yaw + angle) * d + dx * side,
          thickness * Math.min(1, u * 7, (1 - u) * 12),
        );
      }
    }
  }

  private wave(q: Position, r: number, style: Theme, t: number) {
    const n = this.rich ? 12 : 6;
    for (let i = 0; i < n; i++) {
      this.ribbon.stroke(i % 2 ? style.accent : style.color, 0.86);
      for (let j = 0; j <= 10; j++) {
        const u = j / 10;
        const a = ((i + u) * TAU) / n + t * 0.7;
        const h = 0.14 + 0.1 * Math.sin(a * style.petals + t * 8);
        this.ribbon.point(
          q.x + Math.sin(a) * r,
          q.y + h,
          q.z + Math.cos(a) * r,
          0.16 * Math.sin(u * Math.PI),
        );
      }
    }
  }

  private slash(
    q: Position,
    yaw: number,
    r: number,
    arc: number,
    style: Theme,
    age: number,
    reverse: boolean,
  ) {
    const sign = reverse ? -1 : 1;
    const progress = Math.min(1, 0.25 + age * 3);
    const n = this.rich ? 3 : 2;
    for (let k = 0; k < n; k++) {
      this.ribbon.stroke(k === 0 ? style.color : style.accent, 1 - age);
      for (let j = 0; j <= 24; j++) {
        const u = j / 24;
        const sweep = Math.max(0, age * 1.5 - 0.5) * (1 - u) + u * progress;
        const a = yaw + sign * arc * (sweep - 0.5);
        const d = r * (0.77 + 0.16 * Math.sin(sweep * Math.PI) - k * 0.1);
        const y = 0.55 + 0.85 * sweep + 0.16 * k;
        this.ribbon.point(
          q.x - Math.sin(a) * d,
          q.y + y,
          q.z - Math.cos(a) * d,
          Math.sin(u * Math.PI) * (k === 0 ? 0.48 : 0.14) * (1 - age),
        );
      }
    }
  }

  private eruption(q: Position, r: number, style: Theme, age: number) {
    const n = this.rich ? 8 : 4;
    for (let i = 0; i < n; i++) {
      const spin = (i * TAU) / n + q.x;
      this.ribbon.stroke(i % 2 ? style.color : style.accent, 0.9 * (1 - age));
      for (let j = 0; j <= 6; j++) {
        const u = j / 6;
        const a = spin + u * (0.4 + age);
        const d = r * (0.17 + 0.7 * (age + (1 - age) * u));
        const rise = Math.min(r, 3.5) * (i % 2 ? 0.5 : 1) * u * (age + 0.22);
        this.ribbon.point(
          q.x + Math.sin(a) * d,
          q.y + 0.14 + rise,
          q.z + Math.cos(a) * d,
          0.27 * (1 - age) * Math.sin(u * Math.PI),
        );
      }
    }
  }

  hunt(m: Hunter, region: CoreBiomeId, t: number) {
    if (!m.alive || m.kind !== hunts[region].kind) return;
    const a = m.action;
    // Reset only the extra axes owned here. The base rig poses X each frame.
    const rig = m.model;
    rig.root.rotation.y = rig.root.rotation.z = 0;
    if (!a || m.daze > 0 || m.stun > 0 || !rig.root.visible) return;
    const state = stage(a, a.t);
    const repeat = state === "repetir" || (a.echo > 0 && a.t >= a.wind + a.echo);
    const since = a.t - a.wind - (repeat ? a.echo : 0);
    const u = clamp(since / a.active);
    const wind =
      state === "eco"
        ? clamp((a.t - a.wind - a.active) / Math.max(0.01, a.echo - a.active))
        : clamp(a.t / a.wind) * (1 - clamp(since / 0.15));
    const strike = clamp(since / 0.07) * (1 - clamp((since - a.active) / 0.29));
    const style = styles[region];
    const active = state === "impacto" || state === "repetir";
    const q = a.origin;
    if (wind > 0.01) this.cast(m, style, t, wind, m.phase2 || a.move === "salvo");
    if (a.move === "salvo") {
      rig.root.position.y += 0.23 * strike;
      rig.root.rotation.x += -0.2 * wind + 0.22 * strike;
      for (const arm of rig.arms) arm.rotation.x = -0.12 - 1.8 * wind - 1.05 * strike;
      if (active) this.corona(m, style, t, strike);
    } else if (a.move === "charge" || a.move === "thrust") {
      rig.root.rotation.x += 0.14 * wind + 0.21 * strike;
      rig.root.position.y -= 0.09 * wind;
      if (active && !a.block && !(repeat && m.kind === "viuvaLago")) this.wake(m, style, t);
    } else if (a.move === "cut" || a.move === "bite" || a.move === "sweep" || a.move === "strike") {
      const side = repeat ? -1 : 1;
      rig.root.rotation.y = side * (-0.53 * wind + 0.69 * strike);
      rig.root.rotation.z = side * (0.14 * wind - 0.1 * strike);
      if (since >= 0 && since < 0.29 && state !== "eco")
        this.slash(q, a.yaw, a.range, (a.width * Math.PI) / 180, style, since / 0.29, repeat);
    } else if (a.move === "swamp" || a.move === "pool" || a.move === "wave") {
      rig.root.position.y -= 0.13 * wind;
      if (a.move === "wave") {
        if (active) this.wave(q, a.range * u, style, t);
      } else if (
        since >= 0 &&
        since < 0.37 &&
        Math.hypot(m.x - a.target.x, m.z - a.target.z) < 0.8
      ) {
        this.eruption(a.target, a.range, style, since / 0.37);
      }
    } else if (a.move === "fire" || a.move === "spear") {
      if (rig.head) rig.head.rotation.x += -0.5 * wind + 0.29 * strike;
      for (let i = 0; i < rig.wings.length; i++)
        rig.wings[i].rotation.z += (i % 2 ? -1 : 1) * (0.62 * wind + 0.28 * strike);
      if (active) {
        const mouth = a.move === "fire"
          ? m.rig?.bossBody?.(m.phase2)?.mouthWorld(this.muzzle) ??
            rig.head?.localToWorld(this.muzzle.set(0, 0.38, 0.82))
          : undefined;
        this.beam(q, a.yaw, a.limit, a.width, 0, m.crown * m.scale * 0.54, style, t, 1, mouth);
      }
    } else if (a.move === "blink" || a.move === "ridge") {
      if (since >= 0 && since < 0.3)
        this.slash(m, a.yaw, 1.94, (Math.PI * 100) / 180, style, since / 0.3, false);
    } else if (a.move === "frost" && active) {
      this.beam(q, a.yaw, a.limit, a.width, 0, 0.38, style, t);
    } else if (a.move === "shadow" && active && a.path.length) {
      const head = Math.min(a.path.length - 1, Math.floor(a.path.length * u));
      const tail = Math.max(0, head - 24);
      this.ribbon.stroke(style.accent, 0.86);
      for (let i = tail; i <= head; i++) {
        const pos = a.path[i];
        this.ribbon.point(pos.x, pos.y + 0.55, pos.z, (0.21 * (i - tail)) / 24);
      }
    }
  }

  end(dt: number, t: number) {
    this.soundDelay = Math.max(0, this.soundDelay - dt);
    for (let i = this.contacts.length - 1; i >= 0; i--) {
      const z = this.contacts[i];
      const age = z.age / 0.36;
      if (age >= 1) {
        this.contacts.splice(i, 1);
        continue;
      }
      if (z.shape === Zs.Cone) this.slash(z, z.yaw, z.r, z.arc, z.style, age, z.reverse);
      else if (z.shape === Zs.Disc) this.eruption(z, z.r, z.style, age);
      else if (z.shape === Zs.Line)
        this.beam(z, z.yaw, z.r, z.w * 0.5, 0, 0.86, z.style, t, 1 - age);
      else if (z.shape === Zs.Doom) this.wave(z, z.r, z.style, t);
      z.age += dt;
    }
    this.ribbon.end();
  }

  reset() {
    this.contacts.length = 0;
    this.soundDelay = 0;
    this.ribbon.rehearse(false);
  }

  rehearse(on: boolean) {
    this.ribbon.rehearse(on);
  }

  dispose() {
    this.contacts.length = 0;
    this.ribbon.dispose();
  }
}
