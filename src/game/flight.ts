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
}

export const SKY_CEILING = 288;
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
export const skyHeight = (y: number) => unit((y - 64) / (SKY_CEILING - 64));

/** O turbo precisa de embalo para não atrapalhar manobras curtas. */
export class Flight {
  readonly frame: FlightFrame = {
    active:false, speed:0, vy:0, boost:0, dive:0, bank:0, launch:false,
    land:false, impact:0, altitude:0, low:false, steady:false,
  };
  private forward = 0;
  private climb = 0;
  private drop = 0;
  private peak = 0;
  horizontal = 0;
  vertical = 0;

  reset() {
    this.brake();
    const f = this.frame;
    f.active = f.launch = f.land = false;
    f.speed = f.vy = f.boost = f.dive = f.bank = f.impact = f.altitude = 0;
  }

  brake() {
    this.forward = this.climb = this.drop = this.peak = 0;
    this.horizontal = this.vertical = 0;
  }

  takeoff() {
    this.reset();
    this.frame.active = this.frame.launch = true;
  }

  /** O primeiro instante de movimento serve para alinhar o personagem.
   * Em construção, o manche mantém precisão até o fim do curso. */
  steer(dt:number, ahead:number, pitch:number, up:boolean, down:boolean, precision:boolean) {
    const vertical = Number(up) - Number(down);
    if (precision) {
      this.brake();
      this.horizontal = 6;
      this.vertical = vertical * 5.5;
      return;
    }
    this.forward = ahead >= .8 ? this.forward + dt : 0;
    this.climb = vertical === 1 ? this.climb + dt : 0;
    this.drop = vertical === -1 ? this.drop + dt : 0;
    const rush = smooth((this.forward - .48) / 1.12);
    const fast = 12 + 22 * rush;
    // Mirar um pouco para baixo ainda preserva o cruzeiro horizontal.
    const lift = -Math.sign(pitch) * smooth((Math.abs(pitch) - .38) / .96);
    const tilt = (up || down) ? 0 : lift * rush;
    this.horizontal = fast * Math.sqrt(Math.max(.08, 1 - tilt * tilt));
    this.vertical = vertical === 1 ? 9 + 23 * smooth((this.climb - .65) / 1.05)
      : vertical === -1 ? -(10 + 40 * smooth((this.drop - .44) / .96))
      : tilt * (tilt < 0 ? 50 : 32);
    if (vertical) this.horizontal *= 1 - .48 * smooth((Math.abs(this.vertical) - 8) / 25);
  }

  motion(dt:number, planar:number, vy:number, turn:number, x:number, y:number) {
    const f = this.frame;
    f.active = true;
    f.altitude = skyHeight(y);
    f.vy = vy;
    f.speed = Math.hypot(planar, vy);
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
    this.frame.impact = 0;
  }
}
