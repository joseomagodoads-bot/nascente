import type { Soul } from "@/game/content";

/**
 * O falso jogador do Mundo Invertido. Este arquivo decide o que acontece e
 * quando; quem desenha é `puppet-view.ts` e quem mata é o motor.
 *
 * Uma cena inteira: aviso de que alguém entrou na partida, um vulto que anda
 * entre as casas, a pista de que há algo errado, a revelação e o bote. Depois
 * do bote ou o jogador morreu, ou há um Titereiro no chão para enfrentar.
 */
export type Stage = "espera" | "entrou" | "passeia" | "espreita" | "revela" | "bote" | "luta";

/** A que distância o corpo deixa de fingir. */
export const NEAR = 9;
/** Do primeiro sinal até o golpe: o tempo de ler e rolar. */
export const REVEAL = 1.15;
export const LUNGE = 0.9;
/** Rolar até este tanto antes do golpe ainda vale. */
export const ROLL_GRACE = 0.6;
/** Quem já está mais longe que isto quando o golpe sai escapou correndo. */
export const REACH = 15;
/** Chance de o fantoche só sumir. Nunca na primeira cena. */
export const FADE = 0.25;
const LOST = 95;

/** Apelidos de quem nunca existiu. */
export const NAMES = ["Kael_77", "LuaNova", "bre.no", "Drizz", "Marina22", "oTavio", "Pedrock", "Ayla_", "SrNinguem", "vini.exe", "Tainá", "Rafa_BR", "duda.k", "Noctis9", "Joca", "Nanda_x"];

export type Place = { x: number; y: number; z: number };
/** `door`: 0 sul, 1 norte, 2 leste, 3 oeste. Ruína sem porta conhecida não traz. */
export type House = Place & { r: number; door?: number };
export type Line = "entrou" | "saiu";

export type PuppetHost = {
  random(): number;
  hero(): Place & { dead: boolean };
  /** Segundos desde a última rolagem; muito, se nunca. */
  sinceRoll(): number;
  flying?(): boolean;
  /** Casas da vila, ou ruínas por perto. */
  houses(): readonly House[];
  /** Piso firme e seco em (x, z), ou null. */
  ground(x: number, z: number): number | null;
  /** Anda um passo, deslizando em parede e degrau. */
  move(b: Place, dx: number, dz: number): void;
  /** Está no quadro da câmera e nada tapa? */
  seen(p: Place): boolean;
  /** Outra alma, ou a do próprio jogador. */
  cast(husk: boolean): Soul;
  /** Carrega o corpo. O aviso sai antes; o vulto só aparece com o corpo pronto. */
  dress(soul: Soul): void;
  dressed(): boolean;
  line(what: Line, name: string): void;
  /** Mudou de etapa: som, câmera e tela. */
  on(event: "vulto" | "vira" | "revela" | "arma" | "erra" | "some" | "mata" | "vence"): void;
  /** O bicho saiu do corpo e agora é uma criatura de verdade. */
  loose(at: Place): void;
  /** O Titereiro solto ainda vive? */
  fighting(): boolean | "fugiu";
};

export type Tally = { scenes: number; wins: number; husk?: boolean };

const gap = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Puppets {
  stage: Stage = "espera";
  t = 0;
  name = "";
  soul: Soul | null = null;
  /** O corpo. `yaw` segue a convenção do motor: 0 olha para -z. */
  readonly body = { x: 0, y: 0, z: 0, ox: 0, oy: 0, oz: 0, yaw: 0, speed: 0, phase: 0 };
  /** O bicho que o segura, escondido até a revelação. */
  readonly beast = { x: 0, y: 0, z: 0, yaw: 0 };
  /** Para onde a cabeça aponta em relação ao corpo, em radianos. Passa do que um pescoço aguenta. */
  neck = 0;
  /** Quanto o corpo já está pendurado, 0 a 1. */
  hang = 0;
  /** Acenos repetidos, sempre iguais. */
  wave = -1;
  fades = false;
  private wait: number;
  private route: { x: number; z: number; rest: number }[] = [];
  private rest = 0;
  private stuck = 0;
  private hidden = 0;
  private hops = 0;
  private turned = false;
  private aim = { x: 0, y: 0, z: 0 };

  private readonly on: PuppetHost;
  readonly record: Tally;

  constructor(on: PuppetHost, record: Tally) {
    this.on = on;
    this.record = record;
    this.wait = record.scenes ? 22 + on.random() * 26 : 11;
  }

  /** O corpo está no mundo? */
  get shown() {
    return this.stage !== "espera" && this.stage !== "entrou";
  }

  /** O bicho aparece da revelação até o bote. Na luta quem o desenha é a horda. */
  get bare() {
    return this.stage === "revela" || this.stage === "bote";
  }

  /** O que a tela avisa agora. */
  get omen(): "" | "olhe" | "role" {
    return this.stage === "revela" ? "olhe" : this.stage === "bote" ? "role" : "";
  }

  withdraw() {
    if (this.stage === "passeia" || this.stage === "espreita" || this.stage === "entrou")
      this.rests(40, 30);
  }

  /** Atalho de teste: chama o próximo já. */
  summon() {
    if (this.stage === "espera") this.wait = 0;
  }

  private go(stage: Stage) {
    this.stage = stage;
    this.t = 0;
  }

  private rests(from: number, spread: number) {
    this.go("espera");
    this.wait = from + this.on.random() * spread;
    this.soul = null;
    this.hang = this.neck = 0;
    this.wave = -1;
  }

  step(dt: number) {
    this.t += dt;
    const b = this.body;
    b.ox = b.x;
    b.oy = b.y;
    b.oz = b.z;
    const hero = this.on.hero();
    if (this.stage === "espera") {
      if (hero.dead) return;
      this.wait -= dt;
      if (this.wait <= 0) this.enter();
      return;
    }
    if (this.stage === "entrou") {
      if (this.t > 2.6 && !hero.dead && this.on.dressed()) this.appear(hero);
      return;
    }
    if (this.stage === "luta") {
      this.hang = Math.max(0, this.hang - dt * 4);
      const fight = this.on.fighting();
      if (fight === true) return;
      if (fight === "fugiu") this.on.line("saiu", this.name);
      else if (!hero.dead) {
        this.record.wins++;
        this.on.line("saiu", this.name);
        this.on.on("vence");
      }
      this.rests(80, 60);
      return;
    }
    if (this.stage === "revela" || this.stage === "bote") return this.strike(dt, hero);

    const d = gap(b, hero);
    if (hero.dead || d > LOST) {
      this.on.line("saiu", this.name);
      this.rests(20, 20);
      return;
    }
    if (d < NEAR && Math.abs(hero.y - b.y) < 7) {
      if (this.fades) this.fade();
      else this.reveal(hero);
      return;
    }
    if (this.stage === "passeia") this.stroll(dt, hero, d);
    else this.lurk(dt, hero, d);
  }

  private enter() {
    const { on, record } = this;
    const husk = record.husk === true;
    this.soul = on.cast(husk);
    this.name = husk ? "Você" : NAMES[Math.floor(on.random() * NAMES.length) % NAMES.length];
    this.fades = record.scenes > 0 && !husk && on.random() < FADE;
    on.dress(this.soul);
    on.line("entrou", this.name);
    this.go("entrou");
  }

  /** Nasce longe e fora de vista, com um caminho que passa por dentro das casas. */
  private appear(hero: Place) {
    const { on, body: b } = this;
    let best: Place | null = null;
    let score = -1e9;
    for (let i = 0; i < 26; i++) {
      const a = on.random() * Math.PI * 2;
      const r = 36 + on.random() * 22;
      const x = hero.x + Math.cos(a) * r, z = hero.z + Math.sin(a) * r;
      const y = on.ground(x, z);
      if (y === null) continue;
      const house = Math.min(60, ...on.houses().map((h) => gap(h, { x, y, z })));
      const s = -house - (on.seen({ x, y, z }) ? 30 : 0) - Math.abs(y - hero.y);
      if (s > score) {
        score = s;
        best = { x, y, z };
      }
    }
    if (!best) return;
    b.x = b.ox = best.x;
    b.y = b.oy = best.y;
    b.z = b.oz = best.z;
    b.yaw = Math.atan2(b.x - hero.x, b.z - hero.z);
    this.hops = 0;
    this.hidden = 0;
    this.turned = false;
    this.neck = this.hang = 0;
    this.wave = -1;
    this.plan(hero);
    on.on("vulto");
    this.go("passeia");
  }

  private plan(hero: Place) {
    const { on } = this;
    this.route = [];
    // De casa em casa, cada vez um pouco mais perto de quem olha.
    const near = on.houses().filter((h) => gap(h, hero) < 64 && gap(h, hero) > 12).sort((a, b) => gap(b, hero) - gap(a, hero));
    const visit = near.length > 3 ? [near[Math.floor(on.random() * 2)], near[2 + Math.floor(on.random() * (near.length - 2))]] : near;
    for (const h of visit) this.route.push(...doorway(h, hero), { x: h.x, z: h.z, rest: 2.5 + on.random() * 3 }, { ...doorway(h, hero)[0], rest: 1.6 });
    for (let i = visit.length; i < 2; i++) {
      const a = on.random() * Math.PI * 2;
      this.route.push({ x: hero.x + Math.cos(a) * 24, z: hero.z + Math.sin(a) * 24, rest: 3 });
    }
  }

  private walk(dt: number, to: { x: number; z: number }, pace: number): boolean {
    const b = this.body;
    const dx = to.x - b.x, dz = to.z - b.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.5) {
      b.speed = 0;
      return true;
    }
    const want = Math.atan2(-dx, -dz);
    b.yaw += wrap(want - b.yaw) * Math.min(1, dt * 6);
    this.on.move(b, (dx / d) * pace * dt, (dz / d) * pace * dt);
    const went = Math.hypot(b.x - b.ox, b.z - b.oz);
    b.speed = went / dt;
    b.phase = (b.phase + (went / (1.15 + b.speed * 0.31)) * Math.PI * 2) % (Math.PI * 2);
    this.stuck = went < pace * dt * 0.3 ? this.stuck + dt : Math.max(0, this.stuck - dt * 2);
    if (this.stuck > 1.1) {
      // Preso num canto: desiste deste ponto e segue o caminho.
      this.stuck = 0;
      return true;
    }
    return false;
  }

  private stroll(dt: number, hero: Place, d: number) {
    const b = this.body;
    if (this.rest > 0) {
      this.rest -= dt;
      b.speed = 0;
    } else if (!this.route.length) this.go("espreita");
    else if (this.walk(dt, this.route[0], d > 30 ? 4.4 : 2.7)) this.rest = this.route.shift()!.rest;
    this.stare(dt, hero, d);
  }

  /** O corpo segue o caminho e a cabeça segue o jogador, mesmo que esteja atrás. */
  private stare(dt: number, hero: Place, d: number) {
    const b = this.body;
    const to = wrap(Math.atan2(b.x - hero.x, b.z - hero.z) - b.yaw);
    const want = d < 26 ? to : 0;
    // Vira devagar e um pouco depois do que deveria.
    const most = dt * (d < 16 ? 2.2 : 1.1);
    this.neck += Math.max(-most, Math.min(most, wrap(want - this.neck)));
    if (!this.turned && d < 26 && Math.abs(this.neck) > 1.7 && this.on.seen(b)) {
      this.turned = true;
      this.on.on("vira");
    }
    this.wave = b.speed < 0.2 && d < 34 ? (this.wave < 0 ? 0 : (this.wave + dt / 1.5) % 1) : -1;
  }

  /** Parou de fingir que passeia: chega mais perto sempre que ninguém olha. */
  private lurk(dt: number, hero: Place, d: number) {
    const { body: b, on } = this;
    b.speed = 0;
    this.stare(dt, hero, d);
    if (on.seen(b)) {
      this.hidden = 0;
      if (this.hops < 3 || this.t < 14) return;
      // Cansou de esperar: vem andando, sem dobrar os braços.
      this.walk(dt, hero, 3.4);
      return;
    }
    this.hidden += dt;
    if (this.hops >= 3) {
      if (this.hidden > 5) this.walk(dt, hero, 5);
      return;
    }
    if (this.hidden < 1.6) return;
    this.hidden = 0;
    const r = Math.max(NEAR + 2.5, d * 0.62);
    const a = Math.atan2(b.z - hero.z, b.x - hero.x);
    for (const off of [0, 0.35, -0.35, 0.8, -0.8]) {
      const x = hero.x + Math.cos(a + off) * r, z = hero.z + Math.sin(a + off) * r;
      const y = on.ground(x, z);
      if (y === null || Math.abs(y - hero.y) > 6 || on.seen({ x, y, z })) continue;
      b.x = b.ox = x;
      b.y = b.oy = y;
      b.z = b.oz = z;
      b.yaw = Math.atan2(x - hero.x, z - hero.z) + Math.PI;
      this.neck = Math.PI;
      this.hops++;
      this.t = 0;
      return;
    }
  }

  private fade() {
    this.record.scenes++;
    this.on.on("some");
    this.on.line("saiu", this.name);
    this.rests(14, 12);
  }

  private reveal(hero: Place) {
    const { body: b, beast } = this;
    b.speed = 0;
    this.wave = -1;
    this.record.scenes++;
    const d = Math.max(0.1, gap(b, hero));
    // O bicho pende atrás do corpo, no lado oposto ao jogador.
    beast.x = b.x + ((b.x - hero.x) / d) * 1.1;
    beast.z = b.z + ((b.z - hero.z) / d) * 1.1;
    beast.y = b.y + 7;
    beast.yaw = Math.atan2(b.x - hero.x, b.z - hero.z);
    this.on.on("revela");
    this.go("revela");
  }

  private strike(dt: number, hero: Place & { dead: boolean }) {
    const { body: b, beast, on } = this;
    if (this.stage === "revela") {
      const u = Math.min(1, this.t / REVEAL);
      this.hang = u * u * (3 - 2 * u);
      beast.y = b.y + 7 - 4.2 * Math.min(1, u * 1.6);
      beast.yaw = Math.atan2(beast.x - hero.x, beast.z - hero.z);
      this.neck = wrap(Math.atan2(b.x - hero.x, b.z - hero.z) - b.yaw);
      if (this.t < REVEAL) return;
      on.on("arma");
      this.go("bote");
      return;
    }
    // Arma, trava a mira e despenca sobre onde o jogador estava.
    const lock = LUNGE - 0.24;
    if (this.t < lock) {
      this.aim = { x: hero.x, y: hero.y, z: hero.z };
      beast.yaw = Math.atan2(beast.x - hero.x, beast.z - hero.z);
      beast.y += dt * 0.7;
      return;
    }
    const u = Math.min(1, (this.t - lock) / (LUNGE - lock));
    const far = gap(b, hero) > REACH;
    if (!far) {
      const k = Math.min(1, dt / Math.max(dt, LUNGE - this.t + dt));
      beast.x += (this.aim.x - beast.x) * k;
      beast.z += (this.aim.z - beast.z) * k;
      beast.y += ((on.flying?.() ? this.aim.y : hero.y) - beast.y) * k;
    }
    if (u < 1) return;
    const flewClear = on.flying?.() && Math.hypot(hero.x - this.aim.x, hero.y - this.aim.y, hero.z - this.aim.z) > 1.5;
    const safe = hero.dead || far || flewClear || on.sinceRoll() < ROLL_GRACE;
    if (!safe) {
      this.record.husk = true;
      on.on("mata");
      this.rests(30, 20);
      return;
    }
    this.record.husk = false;
    const y = on.ground(beast.x, beast.z);
    if (y !== null) beast.y = y;
    on.on("erra");
    on.loose({ x: beast.x, y: beast.y, z: beast.z });
    this.go("luta");
  }
}

/** Ponto fora da porta: a porta da vila olha para a fogueira, então o lado do jogador serve de palpite. */
function doorway(h: House, hero: Place) {
  const r = h.r + 1;
  const side = h.door ?? (Math.abs(hero.x - h.x) > Math.abs(hero.z - h.z) ? (hero.x > h.x ? 2 : 3) : hero.z > h.z ? 0 : 1);
  const [dx, dz] = side === 0 ? [0.5, r] : side === 1 ? [0.5, -r] : side === 2 ? [r, 0.5] : [-r, 0.5];
  return [{ x: h.x + dx, z: h.z + dz, rest: 0.4 }];
}
