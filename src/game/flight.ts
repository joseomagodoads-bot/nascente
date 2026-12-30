/** Dinâmica do voo em blocos por segundo. As poses, o vento e a câmera leem
 * o mesmo quadro, inclusive quando a simulação roda mais rápido que a tela. */
export interface FlightFrame {
  plumage?: number;
  active: boolean;
  speed: number;
  vy: number;
  boost: number;
  dive: number;
  bank: number;
  launch: boolean;
  land: boolean;
  impact: number;
  altitude: number;
  low: boolean;
  steady: boolean;
  sonic?: boolean;
  stop?: number;
  rush?: number;
  reentry?: number;
  hover?: boolean;
}

// O céu da superfície termina na mesma altura dos mundos antigos.
export const ORBIT_Y = 288;
export const SKY_CEILING = 1536;
export const MAX_AIRSPEED = 420;
export const SONIC_SPEED = 343;
export const EVADE_COOLDOWN = 1.15;
const EVADE_TIME = .18;
const EVADE_RANGE = 8;
export const PLUMAGE = [
  {name:"Aurora", color:0x48f6da},
  {name:"Violeta", color:0xb577ff},
  {name:"Solar", color:0xffbc47},
  {name:"Carmesim", color:0xff4268},
  {name:"Glacial", color:0xb4f3ff},
] as const;
export function safePlumage(id?:number) {
  return id !== undefined && Number.isInteger(id) && id>0 && id<PLUMAGE.length ? id : 0;
}
const unit = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => { const k = unit(t); return k * k * (3 - 2 * k); };
export const skyHeight = (y: number) => unit((y - 64) / (ORBIT_Y - 64));

/** Voo de precisão entre ilhas, impulso contínuo acima das nuvens e freio
 * independente da mira. O duelo usa o eixo vertical sem inclinar o avanço. */
export class Flight {
  readonly frame: FlightFrame = {
    active:false, speed:0, vy:0, boost:0, dive:0, bank:0, launch:false,
    land:false, impact:0, altitude:0, low:false, steady:false,
    sonic:false, stop:0, rush:0, reentry:0, hover:false,
  };
  private forward = 0;
  private climb = 0;
  private drop = 0;
  private peak = 0;
  private supersonic = false;
  private remaining = 0;
  private dx = 0;
  private dz = 0;
  private dy = 0;
  cooldown = 0;
  horizontal = 0;
  vertical = 0;
  limit = MAX_AIRSPEED;
  get evading() { return this.remaining > 0; }

  reset() {
    this.brake();
    this.cooldown = 0;
    const f = this.frame;
    f.active = f.launch = f.land = f.sonic = false;
    f.speed = f.vy = f.boost = f.dive = f.bank = f.impact = f.altitude = 0;
    f.stop = f.rush = f.reentry = 0;
  }

  brake() {
    this.forward = this.climb = this.drop = this.peak = this.remaining = 0;
    this.horizontal = this.vertical = 0;
    this.supersonic = this.frame.hover = false;
  }

  toggleHover() {
    const hold = !this.frame.hover;
    this.brake();
    this.frame.hover = hold;
    if (hold) this.frame.stop = Math.max(.18, smooth(this.frame.speed / 90));
  }

  /** A direção é capturada no início. A câmera pode continuar seguindo o alvo.
   * Não dá invulnerabilidade e não ignora colisões. */
  evade(x: number, y: number, z: number) {
    const n = Math.hypot(x, y, z);
    if (!this.frame.active || this.cooldown > 0 || !(n > 0)) return false;
    this.brake();
    this.dx = x / n;
    this.dy = y / n;
    this.dz = z / n;
    this.remaining = EVADE_TIME;
    this.cooldown = EVADE_COOLDOWN;
    return true;
  }

  evadeStep(dt: number) {
    const before = this.remaining / EVADE_TIME;
    this.remaining = Math.max(0, this.remaining - dt);
    const length = EVADE_RANGE * (before * before - (this.remaining / EVADE_TIME) ** 2);
    return { x: this.dx * length, y: this.dy * length, z: this.dz * length };
  }

  takeoff() {
    this.reset();
    this.frame.active = this.frame.launch = true;
  }

  steer(dt:number, ahead:number, pitch:number, up:boolean, down:boolean, precision:boolean,
        y = 64, locked = false, returning = false) {
    const vertical = Number(up) - Number(down);
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (returning) {
      // Mesmo uma corrente que acaba em órbita devolve o herói ao solo.
      this.brake();
      this.horizontal = 7;
      this.vertical = -(8 + 160 * smooth((y - 148) / 230));
      this.limit = Math.hypot(this.vertical, this.horizontal);
      return;
    }
    if (this.evading || this.frame.hover) {
      this.horizontal = this.vertical = 0;
      return;
    }
    if (precision) {
      this.brake();
      this.horizontal = 6;
      this.vertical = vertical * 5.5;
      this.limit = 9;
      return;
    }
    this.forward = ahead >= .8 && !locked ? this.forward + dt : 0;
    this.climb = vertical === 1 ? this.climb + dt : 0;
    this.drop = vertical === -1 ? this.drop + dt : 0;
    const held = Math.max(this.climb, this.drop);
    if (locked) {
      this.horizontal = 22;
      this.vertical = vertical * (16 + 80 * smooth((held - 1.1) / 1.4) * smooth((y - 145) / 50));
      this.limit = Math.hypot(this.horizontal, this.vertical);
      return;
    }
    const cruise = smooth((this.forward - .48) / 1.12);
    const open = smooth((y - 148) / 215);
    this.limit = 54 + (MAX_AIRSPEED - 54) * open;
    const boost = smooth((this.forward - 1.65) / 1.65);
    const fast = 12 + 22 * cruise + (this.limit - 34) * boost;
    // Olhar ligeiramente para o horizonte ainda preserva a altura.
    const lift = -Math.sign(pitch) * smooth((Math.abs(pitch) - .38) / .96);
    const tilt = vertical ? 0 : lift * cruise;
    this.horizontal = fast * Math.sqrt(Math.max(0, 1 - tilt * tilt));
    const climb = 9 + 23 * smooth((this.climb - .65) / 1.05);
    const dive = 10 + 40 * smooth((this.drop - .44) / .96);
    const base = up ? climb : dive;
    // Acelerar a subida antes da camada de nuvens evita um salto de velocidade.
    const maxY = up ? Math.max(this.limit, 94) : this.limit;
    this.vertical = vertical
      ? vertical * (base + (maxY - base) * smooth((held - (up ? 1.55 : .6)) / 1.25))
      : tilt * Math.max(fast, tilt < 0 ? 50 : 32);
    if (vertical) {
      this.limit = maxY;
      this.horizontal *= 1 - .48 * smooth((Math.abs(this.vertical) - 8) / 25);
    }
  }

  motion(dt:number, planar:number, vy:number, turn:number, x:number, y:number) {
    const f = this.frame;
    f.active = true;
    f.altitude = skyHeight(y);
    f.vy = vy;
    f.speed = Math.hypot(planar, vy);
    // Histerese evita novo estrondo a cada oscilação em torno do limiar.
    if (!this.supersonic && f.speed >= SONIC_SPEED) f.sonic = this.supersonic = true;
    if (f.speed < SONIC_SPEED - 28) this.supersonic = false;
    f.rush = smooth((f.speed - 44) / 310);
    f.reentry = smooth((-vy - 60) / 160) * smooth((y - 148) / 105) * (1 - smooth((y - 318) / 160));
    const boost = smooth((f.speed - 11) / 21);
    const dive = smooth((-vy - 10) / 35);
    const bank = Math.min(1, Math.max(-1, -turn * .27 + x * .38)) * smooth(planar / 9);
    f.boost += (boost - f.boost) * (1 - Math.exp(-dt * 8));
    f.dive += (dive - f.dive) * (1 - Math.exp(-dt * 10));
    f.bank += (bank - f.bank) * (1 - Math.exp(-dt * 6));
    this.peak = Math.max(-vy, this.peak - 100 * dt);
  }

  land(vy:number) {
    const impact = .09 + .91 * smooth((Math.max(-vy, this.peak) - 7) / 38);
    this.reset();
    this.frame.land = true;
    this.frame.impact = impact;
  }

  /** Chamado uma vez por imagem, após som e efeitos consumirem os pulsos. */
  consumed() {
    this.frame.launch = this.frame.land = this.frame.sonic = false;
    this.frame.stop = 0;
    this.frame.impact = 0;
  }
}
