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
  stage?: number;
  boom?: number;
  armed?: boolean;
  recoil?: number;
  aimPitch?: number;
  rush?: number;
  reentry?: number;
}

// O céu da superfície termina na mesma altura dos mundos antigos.
export const ORBIT_Y = 288;
export const SKY_CEILING = 1536;
export const MAX_AIRSPEED = 420;
export const SONIC_SPEED = 343;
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

/** Aceleração em três marchas. O avanço, as curvas e a subida compartilham
 * o mesmo tempo de impulso, inclusive com a mira fixa em uma criatura. */
export class Flight {
  readonly frame: FlightFrame = {
    active:false, speed:0, vy:0, boost:0, dive:0, bank:0, launch:false,
    land:false, impact:0, altitude:0, low:false, steady:false,
    stage:0, boom:0, rush:0, reentry:0, recoil:0, armed:false, aimPitch:0,
  };
  private held = 0;
  private peak = 0;
  private accelerating = false;
  horizontal = 0;
  vertical = 0;
  limit = MAX_AIRSPEED;

  reset() {
    this.brake();
    const f = this.frame;
    f.active = f.launch = f.land = f.armed = false;
    f.speed = f.vy = f.boost = f.dive = f.bank = f.impact = f.altitude = 0;
    f.rush = f.reentry = f.recoil = f.aimPitch = 0;
  }

  brake() {
    this.held = this.peak = this.frame.stage = this.frame.boom = 0;
    this.horizontal = this.vertical = 0;
    this.accelerating = false;
  }

  takeoff() {
    this.reset();
    this.frame.active = this.frame.launch = true;
  }

  steer(dt:number, push:number, pitch:number, up:boolean, down:boolean, precision:boolean,
        y = 64, locked = false, returning = false) {
    const vertical = Number(up) - Number(down);
    if (returning || precision) {
      this.brake();
      // A perda da corrente durante o voo devolve o piloto à superfície.
      this.horizontal = returning ? 7 : 6;
      this.vertical = returning ? -(8 + 160 * smooth((y - 148) / 230)) : vertical * 5.5;
      this.limit = Math.hypot(this.vertical, this.horizontal);
      return;
    }
    this.accelerating = push > .6 || vertical !== 0;
    this.held = this.accelerating ? this.held + dt : 0;
    const second = smooth((this.held - .72) / .67);
    const third = smooth((this.held - 1.88) / 1.12);
    const open = smooth((y - 148) / 215);
    const top = locked ? 38 : 54 + (MAX_AIRSPEED - 54) * open;
    const cruise = locked ? 24 : 34;
    const first = locked ? 16 : 12;
    const speed = first + (cruise - first) * second + (top - cruise) * third;

    if (vertical) {
      const v1 = locked ? 16 : up ? 9 : 10;
      const v2 = locked ? 27 : up ? 32 : 38;
      const vmax = locked ? 38 + 58 * smooth((y - 145) / 50) : up ? Math.max(top, 94) : top;
      this.vertical = vertical * (v1 + (v2 - v1) * second + (vmax - v2) * third);
      this.horizontal = speed * (locked ? .8 : .52);
      this.limit = locked ? Math.hypot(top, vmax) : vmax;
    } else {
      // O ângulo isométrico de repouso é neutro. Só mirar bem acima ou
      // abaixo do horizonte em avanço livre inclina a trajetória.
      const lift = locked ? 0 : smooth((-pitch - .38) / .96) - smooth((pitch - .76) / .56);
      const tilt = lift * second;
      this.horizontal = speed * Math.sqrt(Math.max(0, 1 - tilt * tilt));
      this.vertical = tilt * speed;
      this.limit = top;
    }
  }

  motion(dt:number, planar:number, vy:number, turn:number, x:number, y:number) {
    const f = this.frame;
    f.active = true;
    f.altitude = skyHeight(y);
    f.vy = vy;
    f.speed = Math.hypot(planar, vy);
    // O pulso pertence à transição, não à tecla. Não toca contra uma
    // parede nem dispara de novo ao alternar eixos durante uma curva.
    if (!this.accelerating) f.stage = 0;
    else if (f.speed > 3) {
      const available = this.held >= 2.16 ? 3 : this.held >= .93 ? 2 : this.held >= .16 ? 1 : 0;
      if ((f.stage ?? 0) < available) f.boom = f.stage = (f.stage ?? 0) + 1;
    }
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
    this.frame.launch = this.frame.land = false;
    this.frame.boom = 0;
    this.frame.impact = 0;
  }
}
