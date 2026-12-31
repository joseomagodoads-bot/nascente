import { NAMES, type Place } from "./puppets.ts";
import type { FeedLine } from "./content.ts";
import { ChorusFight } from "./chorus-fight.ts";

export type Host = {
  hero: Place & { dead: boolean };
  yaw(): number;
  airborne(): boolean;
  ground(x: number, z: number): number | null;
  clear(a: Place, b: Place): boolean;
  move(p: Place, dx: number, dz: number, airborne: boolean): void;
  dress(index: number): void;
  ready(): boolean;
  panel(which: "mochila" | "map"): void;
  line(text: string, kind: FeedLine["kind"], hold?: number): void;
  cry(at: Place, part: number): void;
  cue(what: "crack" | "rise" | "hit" | "spell" | "fire" | "snap" | "mute"): void;
  shove(dx: number, dz: number): void;
  wound(fraction: number, cause: string): void;
  caught(reason: string): void;
  disconnect(): void;
};
export type Memory = { seconds?: number; cast?: number };
export type Chapter = "rumor" | "guest" | "friend" | "voice" | "spam" | "haunt" | "chorus";
const standard = [300, 900, 1500, 1800, 2700, 3000, 3300, 3600, 3900, 4200, 4500];
const rehearsal = [2.5, 7.5, 12, 17, 27, 49, 60, 67, 76, 85, 95];
const gap = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const smooth = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
function classify(t: number, q: number[]): Chapter {
  return t >= q[10]
    ? "chorus"
    : t >= q[7]
      ? "haunt"
      : t >= q[6]
        ? "spam"
        : t >= q[5]
          ? "voice"
          : t >= q[4]
            ? "friend"
            : t >= q[3]
              ? "guest"
              : "rumor";
}

// Apenas os segundos jogados no avesso e a ordem dos apelidos são persistidos.
// Não gravamos o texto digitado pelo jogador nem timers assíncronos.
export class Chorus {
  readonly names: string[];
  readonly host: Host;
  readonly memory: Memory;
  readonly trial: boolean;
  readonly times: number[];
  readonly actor = { x: 0, y: 0, z: 0, ox: 0, oy: 0, oz: 0, yaw: 0, speed: 0, phase: 0 };
  readonly source: Place = { x: 0, y: 0, z: 0 };
  chapter: Chapter = "rumor";
  age = 0;
  seconds = 0;
  current = -1;
  visible = false;
  jump = 0;
  typing = "";
  fight?: ChorusFight;
  ended = false;
  private queue: { at: number; text: string; action?: () => void }[] = [];
  private last = -1;
  private clock = 0;
  private nextCry = 0;
  private calls = 0;
  private wave = -1;
  private bump = 0;
  private spam = 0;
  private moveAt = Infinity;
  private jumpAt = Infinity;
  private route = 0;
  private followed = 0;
  private lastPlayer = { x: 0, y: 0, z: 0 };
  private caughtAt = Infinity;
  private grace = 0;
  private approach = false;
  private waitForBody = false;
  private lastReply = -3;
  private invited = false;
  private relocate = 0;
  private replies = 0;
  constructor(host: Host, mem: Memory, trial: boolean) {
    this.host = host;
    this.memory = mem;
    this.trial = trial;
    this.times = trial ? rehearsal : standard;
    const index = (mem.cast ??= Math.floor(Math.random() * NAMES.length));
    this.names = NAMES.map((_, i) => NAMES[(index + i * 5) % NAMES.length]);
    this.seconds = Math.min(this.times[10], mem.seconds ?? 0);
    // Ao retomar, reconstituir a última cena relevante, sem disparar o histórico.
    this.last = this.times.filter((t) => t <= this.seconds).length - 2;
  }
  get name() {
    return this.names[this.current] ?? "";
  }
  get disturbance() {
    return this.chapter === "haunt" ? Math.max(0, 1 - this.bump / 6.1) : (this.fight?.chaos ?? 0);
  }
  get active() {
    return this.chapter !== "rumor" || this.visible || this.queue.length > 0;
  }
  get canReply() {
    return !this.ended && !this.fight && this.current >= 0 && this.caughtAt === Infinity;
  }
  get speaking() {
    return this.chapter === "voice" || this.chapter === "spam";
  }
  private say(text: string, delay: number, action?: () => void) {
    this.queue.push({ at: (this.queue.at(-1)?.at ?? this.clock) + delay, text, action });
  }
  private line(text: string) {
    this.host.line(this.name + " › " + text, "fala", this.trial ? 7 : 13);
  }
  private resetVisitor() {
    this.visible = this.waitForBody = this.invited = this.approach = false;
    this.typing = "";
    this.queue = [];
    this.moveAt = this.jumpAt = this.caughtAt = Infinity;
    this.jump = this.followed = this.route = this.replies = 0;
    this.current = -1;
    this.grace = 0;
  }
  private join(i: number) {
    this.resetVisitor();
    this.current = i;
    this.host.line(this.name + " entrou na partida", "entrou", 8);
    this.host.dress(i);
  }
  private transition(i: number) {
    const h = this.host;
    if (this.visible && this.current >= 0 && i <= 5)
      h.line(this.name + " saiu da partida", "saiu", 4);
    this.resetVisitor();
    this.age = 0;
    this.chapter = classify(this.times[i], this.times);
    if (i <= 2) {
      this.join(i);
      this.say(
        [
          "foi você que entrou agora?",
          "ué, tem mais alguém aqui?",
          "achei uma passagem pra cima. vem ver",
        ][i],
        1.65,
        () => {
          this.place(false, 13);
          this.approach = true;
          this.moveAt = this.clock + 1.4;
        },
      );
    } else if (i === 3) {
      this.join(3);
      this.place(false, 10);
      this.jumpAt = this.clock + 1.2;
      this.moveAt = this.clock + 3;
    } else if (i === 4) {
      this.join(4);
      this.say("opa, tudo bem?", 2);
      this.say("entrei na sua partida sem querer kkk", 2.35);
      this.say("bora jogar junto?", 2.2);
    } else if (i === 5) {
      this.current = 4;
      this.calls = this.nextCry = 0;
      this.locateCry();
    } else if (i === 6) {
      if (this.calls === 0 || gap(h.hero, this.source) > 85) this.locateCry();
      this.current = 4;
      this.spam = 0;
    } else if (i < 10) {
      this.wave = i - 7;
      this.bump = 0;
      h.cue("crack");
    } else {
      h.cue("mute");
      this.fight = new ChorusFight(h, this.trial);
    }
  }
  private point(behind: boolean, radius: number) {
    const h = this.host,
      p = h.hero;
    const back = behind ? Math.PI : 0;
    let fallback: Place | undefined;
    for (const da of [
      -0.32,
      -0.21,
      0.37,
      -0.54,
      0.73,
      -0.86,
      0.12,
      1.18,
      -1.2,
      1.54,
      -1.56,
      2.1,
      -2.2,
      Math.PI,
    ]) {
      const a = h.yaw() + back + da;
      const x = p.x - Math.sin(a) * radius,
        z = p.z - Math.cos(a) * radius;
      const y = h.airborne() ? p.y : h.ground(x, z);
      if (y === null || Math.abs(y - p.y) > 7) continue;
      const q = { x, y, z };
      fallback ??= q;
      if (h.clear({ ...p, y: p.y + 1.5 }, { ...q, y: y + 1.4 })) return q;
    }
    return fallback;
  }
  private place(behind: boolean, radius: number) {
    const h = this.host,
      p = h.hero,
      b = this.actor;
    const q = this.point(behind, radius) ??
      this.point(behind, 3.5) ?? { x: p.x + 1.5, y: p.y, z: p.z };
    Object.assign(b, q, {
      ox: q.x,
      oy: q.y,
      oz: q.z,
      yaw: Math.atan2(q.x - p.x, q.z - p.z),
      speed: 0,
    });
    this.visible = this.waitForBody = true;
    this.route = b.yaw + Math.PI;
    this.relocate = 0;
    Object.assign(this.lastPlayer, { x: p.x, y: p.y, z: p.z });
  }
  private locateCry() {
    const p = this.host.hero,
      angle = this.host.yaw() + (this.names[0].length % 2 ? 1.15 : -1.15);
    const x = p.x - Math.sin(angle) * 26,
      z = p.z - Math.cos(angle) * 26;
    Object.assign(this.source, {
      x,
      z,
      y: this.host.airborne() ? p.y : (this.host.ground(x, z) ?? p.y),
    });
  }
  reply(raw: string) {
    const text = raw.replace(/\s+/g, " ").trim().slice(0, 120);
    if (!text || !this.canReply || this.clock - this.lastReply < 0.55) return false;
    this.lastReply = this.clock;
    this.host.line("Você › " + text, "eu", 9);
    const lower = text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    this.queue = [];
    this.typing = "";
    const delay = 1.3 + Math.min(1.8, text.length * 0.043) + Math.random() * 0.6;
    this.replies++;
    if (/\b(nao|sai|suma|vaza|sozinh[oa]|para|deixa|sai daqui|nem)\b/.test(lower)) {
      this.say(this.replies > 1 ? "..." : "foi mal. achei que vc tava perdido tb", delay);
      this.moveAt = Infinity;
      this.approach = false;
      this.grace = 0;
      return true;
    }
    if (this.speaking) {
      this.say(
        /onde|cade|local/.test(lower) ? "segue a minha voz. rápido" : "eu ainda consigo te ouvir",
        delay,
        () => {
          this.host.cry(this.source, 1);
        },
      );
      return true;
    }
    if (
      this.invited &&
      this.visible &&
      gap(this.actor, this.host.hero) < 15 &&
      this.moveAt < Infinity
    ) {
      this.moveAt = this.clock + delay + 0.5;
      this.say(
        /quem|nome|voce/.test(lower) ? "sou eu, ué. olha meu nick" : "aqui ó. vem atrás de mim",
        delay,
      );
      return true;
    }
    this.invited = true;
    this.grace = Math.max(this.grace, this.trial ? 19 : 38);
    this.approach = false;
    this.moveAt = Infinity;
    this.say(
      /onde|cade|aqui/.test(lower)
        ? "pera aí. te achei"
        : /quem|nome|voce/.test(lower)
          ? "sou " + this.name + ". já tô chegando"
          : "blz, pera aí",
      delay,
      () => {
        this.place(true, 5.5);
        this.say("olha pra trás. tô aqui", 1.65, () => {
          this.jumpAt = this.clock + 0.2;
        });
        this.say("me segue aqui", 2.65, () => {
          this.moveAt = this.clock + 0.55;
        });
      },
    );
    return true;
  }
  private capture() {
    if (this.caughtAt !== Infinity) return;
    this.queue = [];
    this.typing = "";
    this.caughtAt = this.clock;
    this.actor.speed = 0;
    this.line("agora dá pra ouvir todo mundo.");
    this.host.cue("snap");
  }
  private visitor(dt: number) {
    const h = this.host,
      p = h.hero,
      b = this.actor;
    b.ox = b.x;
    b.oy = b.y;
    b.oz = b.z;
    if (!this.visible || !h.ready()) return;
    if (this.waitForBody) {
      this.waitForBody = false;
      if (this.jumpAt < this.clock) this.jumpAt = this.clock;
    }
    const d = gap(b, p);
    const j = this.clock - this.jumpAt;
    this.jump = j >= 0 && j < 1.26 ? Math.abs(Math.sin((j * Math.PI) / 0.63)) * 0.82 : 0;
    b.speed = 0;
    if (this.clock < this.moveAt || this.typing || this.jump > 0 || this.caughtAt !== Infinity) {
      Object.assign(this.lastPlayer, { x: p.x, y: p.y, z: p.z });
      return;
    }
    if (d > 46) {
      this.relocate += dt;
      if (this.relocate > 3 && !this.invited) {
        this.place(true, 10);
        this.jumpAt = this.clock + 0.4;
        this.moveAt = this.clock + 2;
      } else if (this.invited && this.relocate > 6) this.visible = false;
      return;
    }
    this.relocate = 0;
    const moved = gap(this.lastPlayer, p);
    const closer = gap(this.lastPlayer, b) - d;
    if (this.approach && d <= 8) {
      this.approach = false;
      this.route = Math.atan2(p.x - b.x, p.z - b.z);
      this.jumpAt = this.clock + 0.2;
      this.moveAt = this.clock + 1.7;
      this.followed = 0;
    }
    if (!this.approach && d < 13 && moved > 0 && closer > 0 && moved < 3) {
      this.followed += Math.min(closer, dt * 10);
      if ((this.followed >= 5 && d < 10) || (this.followed > 2.4 && d < 1.75)) this.capture();
    } else if (d > 15 || closer < 0) this.followed = Math.max(0, this.followed - dt * 2.5);
    Object.assign(this.lastPlayer, { x: p.x, y: p.y, z: p.z });
    const walk = this.approach ? d > 8 : d < 12;
    const direction = walk && !this.approach ? this.route : Math.atan2(b.x - p.x, b.z - p.z);
    b.yaw += smooth(direction - b.yaw) * Math.min(1, dt * 6.5);
    if (!walk || this.caughtAt !== Infinity || this.clock < this.moveAt) return;
    const pace = this.approach ? 3.2 : d < 4.8 ? 4.3 : 2.4;
    const dx = -Math.sin(direction) * pace * dt,
      dz = -Math.cos(direction) * pace * dt;
    h.move(b, dx, dz, h.airborne());
    b.speed = Math.hypot(b.x - b.ox, b.z - b.oz) / dt;
    b.phase = (b.phase + dt * b.speed * 2.85) % (Math.PI * 2);
    if (b.speed < pace * 0.35 && !this.approach) this.route += 1.05;
  }
  step(dt: number) {
    if (this.ended || this.host.hero.dead || dt <= 0) return;
    this.clock += dt;
    this.age += dt;
    if (this.caughtAt < Infinity) {
      if (this.clock - this.caughtAt >= 1.55) {
        this.ended = true;
        this.memory.seconds = 0;
        delete this.memory.cast;
        this.host.caught("Você seguiu " + this.name + ". Ele já fazia parte do Coro.");
      }
      return;
    }
    if (this.grace > 0) this.grace -= dt;
    else this.seconds += dt;
    this.memory.seconds = Math.min(this.times[10], this.seconds);
    for (
      let i = Math.max(0, this.last + 1);
      i < this.times.length && this.seconds + 1e-6 >= this.times[i];
      i++
    ) {
      this.last = i;
      this.transition(i);
    }
    if (this.fight) {
      this.fight.step(dt);
      if (this.fight.done) {
        this.ended = true;
        this.memory.seconds = 0;
        delete this.memory.cast;
      }
      return;
    }
    const h = this.host,
      q = this.queue[0];
    this.typing = q && q.at - this.clock < 1.55 ? this.name : "";
    if (q && q.at <= this.clock) {
      this.queue.shift();
      this.line(q.text);
      this.typing = "";
      q.action?.();
    }
    this.visitor(dt);
    if (
      this.chapter === "rumor" &&
      this.age > (this.trial ? 4.4 : 78) &&
      !this.invited &&
      this.current >= 0
    ) {
      h.line(this.name + " saiu da partida", "saiu", 4);
      this.resetVisitor();
    }
    if (this.speaking) {
      if (this.chapter === "voice" && this.age >= this.nextCry) {
        if (gap(h.hero, this.source) > 85) this.locateCry();
        h.cry(this.source, this.calls++ % 3);
        this.nextCry = this.age + (this.trial ? 8.7 : 32 + Math.random() * 17);
      }
      if (this.chapter === "spam" && this.spam < 8 && this.age >= this.spam * 0.68) {
        this.line(
          [
            "socorro",
            "socorro",
            "ME AJUDA",
            "socorro",
            "SOCORRO",
            "por favor",
            "SOCORRO",
            "vc tá me ouvindo?",
          ][this.spam++],
        );
      }
      const distance = gap(h.hero, this.source);
      if (
        distance < 3.2 &&
        h.clear({ ...h.hero, y: h.hero.y + 1 }, { ...this.source, y: this.source.y + 1 })
      )
        this.capture();
    }
    if (this.chapter === "haunt") {
      const t = this.bump;
      this.bump += dt;
      const strength = 1 + this.wave * 0.38;
      if (t < 1.5) {
        const d = Math.sin((t * Math.PI * 2) / 1.5) * dt * strength;
        h.shove(-Math.sin(h.yaw()) * d, -Math.cos(h.yaw()) * d);
      }
      if (t < 1.85 && this.bump >= 1.85) h.panel("mochila");
      if (t < 4.25 && this.bump >= 4.25) h.panel("map");
    }
  }
  skip(to: "guest" | "friend" | "voice" | "haunt" | "chorus") {
    if (!this.trial || this.fight || this.ended) return;
    const i = { guest: 3, friend: 4, voice: 5, haunt: 7, chorus: 10 }[to];
    this.resetVisitor();
    this.host.cue("mute");
    this.seconds = this.times[i];
    this.last = i - 1;
  }
}
