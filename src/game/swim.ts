import type { Flow } from "@/game/flow";
import type { World } from "@/game/world";

/** O que o corpo está fazendo na água, para a animação e para a tela. */
export type SwimMode = "seco" | "raso" | "boia" | "nado" | "mergulho" | "arranco" | "subida";

type Body = {
  x: number; y: number; z: number; yaw: number; vy: number; visual: number;
  grounded: boolean; air: number; dead: boolean; invuln: number; stamina: number;
};

export type SwimInput = {
  /** Direção no mundo, 0 a 1 de força. */
  x: number;
  z: number;
  push: number;
  up: boolean;
  down: boolean;
  /** Botão de pular apertado agora. */
  leap: boolean;
  /** Olhar para baixo é positivo, em radianos. */
  pitch: number;
  /** Corrente vertical no Lago do Eclipse, em blocos por segundo. */
  updraft?: number;
  /** Velocidade máxima em terra, já com raça e dons. */
  speed: number;
  fast: boolean;
};

type Host = {
  slide: (dx: number, dz: number) => void;
  /** Respingo: `power` de 0,2 (passo) a 2 (salto de cabeça). */
  splash: (x: number, z: number, power: number) => void;
  bubbles: (n: number) => void;
  /** Tirou uma fração da vida por falta de ar. */
  choke: (part: number) => void;
};

export const BREATH = 24;

/** Natação: boiar, nadar, mergulhar, arrancar e sair da água. */
export class Swimmer {
  mode: SwimMode = "seco";
  /** Quanto do corpo está coberto, em blocos. */
  sub = 0;
  /** Ar que resta, em segundos. */
  breath = BREATH;
  /** Fase da braçada em radianos. */
  phase = 0;
  /** Inclinação do rumo debaixo d'água: positivo desce. */
  tilt = 0;
  /** Fração do arranco ou da subida já feita. */
  u = 0;
  private velX = 0;
  private velZ = 0;
  private dash = 0;
  private dashX = 0;
  private dashY = 0;
  private dashZ = 0;
  private out = 0;
  private climb: { x: number; y: number; z: number; fx: number; fy: number; fz: number } | null = null;
  private gasp = 0;
  private puff = 0;
  private wake = 0;

  /** Altura local para a câmera, os respingos e a saída pela margem. */
  surface = 0;
  private readonly world: Pick<World, "waterSurface" | "floorY" | "solid">;
  private readonly p: Body;
  private readonly on: Host;
  private readonly flow: Pick<Flow, "surfaceAt" | "look">;

  constructor(world: Swimmer["world"], p: Body, on: Host, flow: Swimmer["flow"]) {
    this.world = world;
    this.p = p;
    this.on = on;
    this.flow = flow;
  }

  /** Só o ponto coberto de fato conta. Uma lâmina rasa não cobre a célula inteira. */
  immersed(x: number, y: number, z: number) {
    const top = this.world.waterSurface(x, y, z) ?? this.flow.surfaceAt(x, y, z);
    return top !== null && y < top;
  }

  /** O empurrão depende da parte das pernas que toca a corrente. */
  current() {
    const { x, y, z } = this.p;
    const wet = this.flow.look(x, y, z);
    if (!wet) return null;
    const top = this.flow.surfaceAt(x, y, z);
    if (top === null || top <= y) return null;
    const force = Math.min(1, (top - y) / 0.65);
    return { dx: wet.dx * force, dz: wet.dz * force, fall: wet.fall };
  }

  /** Nadando de verdade: os pés não alcançam o fundo. */
  get afloat() {
    return this.mode === "boia" || this.mode === "nado" || this.mode === "mergulho" || this.mode === "arranco" || this.mode === "subida";
  }

  /** A cabeça está coberta. */
  get below() {
    const p = this.p;
    const eye = p.y + 1.5 * this.k;
    return this.immersed(p.x, eye, p.z);
  }

  private get k() {
    return this.p.visual / 1.08;
  }

  /** Altura dos pés de quem boia com a cabeça de fora. */
  private get rest() {
    return this.surface - 1.36 * this.k;
  }

  reset() {
    this.mode = "seco";
    this.sub = this.velX = this.velZ = this.dash = this.out = this.tilt = 0;
    this.climb = null;
    this.breath = BREATH;
    this.surface = this.gasp = this.puff = this.wake = 0;
  }

  /** Arrancada na água, que serve de esquiva. Sem direção, afunda. */
  burst(x: number, z: number): boolean {
    if (this.dash > 0 || this.climb) return false;
    const n = Math.hypot(x, z);
    this.dash = 0.5;
    this.dashX = n > 0.2 ? x / n : 0;
    this.dashZ = n > 0.2 ? z / n : 0;
    this.dashY = n > 0.2 ? -Math.sin(this.tilt) * 0.8 : -1;
    this.on.bubbles(14);
    if (!this.below) this.on.splash(this.p.x, this.p.z, 0.9);
    return true;
  }

  /** Um passo. Devolve true quando a água manda no movimento. */
  step(dt: number, inp: SwimInput): boolean {
    const p = this.p;
    const w = this.world;
    const ix = Math.floor(p.x);
    const iz = Math.floor(p.z);
    this.out = Math.max(0, this.out - dt);
    const pool = w.waterSurface(ix, p.y, iz);
    const stream = pool === null ? this.flow.surfaceAt(ix, p.y, iz) : null;
    const was = this.sub;
    // A cachoeira amortece a queda e permite subir, mas não faz o corpo
    // flutuar até a nascente. A flutuação depende de uma piscina contínua.
    this.surface = pool ?? Math.min(p.y + 0.9, stream ?? p.y);
    this.sub = Math.max(0, this.surface - p.y);
    this.breathe(dt);
    if (this.climb) return this.rise(dt);

    const bed = pool === null ? p.y : w.floorY(p.x, p.z, p.y + 0.6, true);
    const deep = this.afloat ? 0.98 : 1.2;
    const holds = this.surface - bed > deep * this.k;
    if (pool === null || this.out > 0 || this.sub < 0.05 || !holds) {
      if (this.afloat) this.velX = this.velZ = this.dash = 0;
      this.mode = this.sub > 0.12 ? "raso" : "seco";
      this.tilt = 0;
      if (this.mode === "raso") {
        const pace = inp.push * inp.speed;
        if (was <= 0.12 && p.vy < -5) this.on.splash(p.x, p.z, 0.8);
        this.trail(dt, pace, 0.35);
      }
      return false;
    }

    if (!this.afloat) {
      // Entrou: o respingo cresce com a queda, e o embalo leva para o fundo.
      this.on.splash(p.x, p.z, Math.min(2, 0.5 + Math.max(0, -p.vy - 1) * 0.11));
      if (p.vy < -7) this.on.bubbles(22);
      this.velX = inp.x * inp.push * inp.speed * 0.5;
      this.velZ = inp.z * inp.push * inp.speed * 0.5;
    }
    p.grounded = true;
    p.air = 0;

    const under = p.y < this.rest - 0.35;
    if (inp.leap && !under && this.dash <= 0) return this.exit(inp) || this.hop();

    if (this.dash > 0) {
      this.dash = Math.max(0, this.dash - dt);
      this.u = 1 - this.dash / 0.5;
      const v = 11 * (1 - this.u * 0.72);
      this.on.slide(this.dashX * v * dt, this.dashZ * v * dt);
      const top = this.rest;
      p.vy = this.dashY * v * 0.8;
      this.lift(p.vy * dt, bed, top);
      this.velX = this.dashX * v * 0.6;
      this.velZ = this.dashZ * v * 0.6;
      this.mode = "arranco";
      if (this.dash <= 0) this.mode = "mergulho";
      return true;
    }

    // Rumo: debaixo d'água, quem olha para baixo e avança desce.
    const dead = under ? 0.42 : 0.62;
    const aim = inp.push > 0.2 ? (inp.pitch > dead ? Math.min(1.15, (inp.pitch - dead) * 1.7 + 0.15) : under && inp.pitch < 0.02 ? Math.max(-0.9, (inp.pitch - 0.02) * 1.3) : 0) : 0;
    const speed = inp.speed * (inp.fast ? 1.02 : 0.68) * inp.push;
    const flat = Math.cos(aim);
    const rate = 1 - Math.exp(-dt * 4.2);
    this.velX += (inp.x * speed * flat - this.velX) * rate;
    this.velZ += (inp.z * speed * flat - this.velZ) * rate;
    const bx = p.x;
    const bz = p.z;
    this.on.slide(this.velX * dt, this.velZ * dt);

    let want: number;
    if (inp.updraft && under) want = inp.updraft;
    else if (inp.down) want = -3.4;
    else if (inp.up && under) want = 3.6;
    else if (aim !== 0) want = -Math.sin(aim) * speed;
    else if (under && this.rest - p.y > 1) want = inp.push > 0.2 ? 0 : 0.7;
    else want = (this.rest + Math.sin(this.phase * 0.5) * 0.05 - p.y) * 5;
    p.vy += (want - p.vy) * (1 - Math.exp(-dt * (p.vy < -5 ? 3.4 : 5)));
    this.lift(p.vy * dt, bed, inp.updraft || inp.up || !under ? this.rest + 0.12 : 1e9);

    // Nadou contra a margem: sobe sozinho.
    const moved = Math.hypot(p.x - bx, p.z - bz) / dt;
    if (!under && inp.push > 0.4 && moved < speed * 0.35 && this.exit(inp)) return true;

    const lean = moved > 0.8 || Math.abs(p.vy) > 1.4 ? Math.atan2(-p.vy, Math.max(0.4, moved)) : 0;
    this.tilt += (Math.max(-1.3, Math.min(1.3, lean)) - this.tilt) * (1 - Math.exp(-dt * 6));
    const flow = Math.hypot(moved, p.vy);
    this.phase += dt * (this.mode === "boia" ? 4.6 : 2.6 + flow * 0.85);
    const submerged = p.y < this.rest - 0.55;
    this.mode = submerged ? "mergulho" : moved > 0.9 ? "nado" : "boia";
    if (!submerged) this.trail(dt, moved + 0.5, 0.3);
    return true;
  }

  private lift(dy: number, bed: number, top: number) {
    const p = this.p;
    let y = p.y + dy;
    if (dy > 0 && this.world.solid(Math.floor(p.x), Math.floor(y + 1.75), Math.floor(p.z))) y = p.y;
    // O teto do nado é a linha d'água; quem já está acima dela só desce.
    if (dy > 0 && y > top) y = Math.max(p.y, top);
    if (y < bed) {
      y = bed;
      p.vy = Math.max(0, p.vy);
    }
    p.y = y;
  }

  /** Impulso para fora d'água. */
  private hop(): boolean {
    this.p.vy = 8.4;
    this.p.grounded = false;
    this.p.air = 0.05;
    this.out = 0.42;
    this.mode = "raso";
    this.on.splash(this.p.x, this.p.z, 0.7);
    return false;
  }

  /** Há onde pisar logo à frente? Então sobe com as mãos. */
  private exit(inp: SwimInput): boolean {
    const p = this.p;
    if (inp.push < 0.2) return false;
    const x = p.x + inp.x * 0.85;
    const z = p.z + inp.z * 0.85;
    const top = this.world.floorY(x, z, this.surface + 1.2, true);
    if (top < this.surface - 0.95 || top > this.surface + 1.2 || top < p.y + 0.6) return false;
    const [a, b] = [Math.floor(x), Math.floor(z)];
    for (let h = Math.floor(p.y + 1.75); h <= Math.floor(top + 1.75); h++) {
      if (this.world.solid(Math.floor(p.x), h, Math.floor(p.z))) return false;
    }
    if (this.world.solid(a, Math.floor(top + 0.1), b) || this.world.solid(a, Math.floor(top + 1.1), b)) return false;
    this.climb = { x, y: top, z, fx: p.x, fy: p.y, fz: p.z };
    this.u = 0;
    this.mode = "subida";
    this.on.splash(p.x, p.z, 0.6);
    return true;
  }

  private rise(dt: number): boolean {
    const p = this.p;
    const c = this.climb!;
    this.u = Math.min(1, this.u + dt / 0.55);
    const s = (a: number, b: number) => {
      const t = Math.min(1, Math.max(0, (this.u - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    // Primeiro sobe, depois avança.
    p.y = c.fy + (c.y - c.fy) * s(0.1, 0.75);
    p.x = c.fx + (c.x - c.fx) * s(0.45, 1);
    p.z = c.fz + (c.z - c.fz) * s(0.45, 1);
    p.vy = 0;
    p.grounded = true;
    p.air = 0;
    if (this.u >= 1) {
      this.climb = null;
      this.mode = "seco";
      this.out = 0.15;
    }
    return true;
  }

  private breathe(dt: number) {
    if (this.p.dead) return;
    if (!this.below) {
      this.breath = Math.min(BREATH, this.breath + dt * 9);
      this.gasp = 0;
      return;
    }
    this.breath = Math.max(0, this.breath - dt);
    this.puff -= dt;
    if (this.puff <= 0) {
      this.puff = 0.5 + Math.random() * 0.7;
      this.on.bubbles(2);
    }
    if (this.breath > 0) return;
    this.gasp += dt;
    if (this.gasp < 1) return;
    this.gasp = 0;
    this.on.choke(0.12);
  }

  /** Marola de quem anda no raso ou nada em cima. */
  private trail(dt: number, pace: number, power: number) {
    this.wake -= dt * (0.4 + pace);
    if (this.wake > 0) return;
    this.wake = 1.7;
    this.on.splash(this.p.x, this.p.z, power);
  }
}
