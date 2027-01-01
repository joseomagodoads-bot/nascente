import type { Bone } from "three";
import type { HeroMotion } from "./hero";
import { CH, type Pose } from "./clips.ts";
import { SONIC_SPEED } from "./flight.ts";

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(x, b));
const smooth = (x: number, a: number, b: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const damp = (x: number, to: number, k: number, dt: number) => to + (x - to) * Math.exp(-k * dt);
const pulse = (age: number, peak: number, end: number) => smooth(age, 0, peak) * (1 - smooth(age, peak, end));

/** Tempo até o apoio ao longo da velocidade atual. Só para a pose.
 * A colisão de verdade continua em flyVertical. Máximo de 30 amostras,
 * sem percorrer o mundo a partir da órbita nem antecipar terreno distante. */
export function approachSeconds(
  world: { solid(x: number, y: number, z: number): boolean },
  x: number,
  y: number,
  z: number,
  vx: number,
  vy: number,
  vz: number,
  ceiling: number,
) {
  if (vy >= -1 || y > ceiling + 30) return Infinity;
  const feet = Math.floor(y);
  const depth = Math.min(30, Math.ceil(-vy * 0.59) + 1);
  for (let i = 0; i < depth; i++) {
    const layer = feet - i - 1;
    if (layer >= ceiling) continue;
    const t = (y - layer - 1) / -vy;
    if (t > 0.59) break;
    if (world.solid(Math.floor(x + vx * t), layer, Math.floor(z + vz * t))) return t;
  }
  return Infinity;
}

// Solução analítica de uma mola criticamente amortecida. Cada eixo tem
// velocidade própria, inclusive quando o jogador inverte o comando no meio.
class Axis {
  position = 0;
  velocity = 0;
  follow(target: number, hz: number, dt: number) {
    const d = this.position - target;
    const v = this.velocity + hz * d;
    const a = Math.exp(-hz * dt);
    this.position = target + (d + dt * v) * a;
    this.velocity = (this.velocity - dt * hz * v) * a;
  }
  reset() {
    this.position = this.velocity = 0;
  }
}

/**
 * Um controlador por herói, compartilhado pela coluna, pernas e pelas duas
 * asas. As manobras se sobrepõem. Nenhuma segura a entrada ou altera o save.
 * +Z é a frente do modelo. Um bank positivo derruba a asa direita (-X).
 */
export class FlightMotion {
  private readonly nose = new Axis();
  private readonly roll = new Axis();
  private airborne = false;
  private prevSpeed = 0;
  private prevVy = 0;
  private prevBank = 0;
  private turnSide = 0;
  private turnHold = 0;
  private launchAge = 10;
  private gearAge = 10;
  private gear = 0;
  private switchAge = 10;
  private stopAge = 10;
  private stopEnergy = 0;
  private crestAge = 10;
  private pullAge = 10;
  private contact = 10;
  private weight = 0;
  private phase = 0;
  private windPhase = 0;
  private lean = 0;
  private steady = 1;
  private advance = 0;
  private upward = 0;
  private diagonal = 0;
  private descent = 0;
  private dive = 0;
  private jet = 0;
  private reentry = 0;
  private slide = 0;
  private reverse = 0;
  private soft = 0;
  private fire = 0;
  private flare = 0;
  private windup = 0;
  private push = 0;
  private drive = 0;
  private surge = 0;
  private punch = 0;
  private crest = 0;
  private recover = 0;
  private brake = 0;
  private carve = 0;
  private counter = 0;
  private beat = 0;
  private bob = 0;
  private force = 0;
  private drag = 0;
  private curl = 0;
  private dampWing = 0;
  private wingBeat = 0;
  private wingSweep = 0;
  private wingOpen = 0;
  private trim = 0;

  get pitch() {
    return this.nose.position;
  }
  get bank() {
    return this.roll.position;
  }
  get landing() {
    return this.contact < 0.46 + 0.21 * this.weight;
  }
  get moving() {
    return this.airborne || this.landing;
  }
  get lift() {
    return this.wingOpen;
  }

  private clear() {
    this.nose.reset();
    this.roll.reset();
    this.airborne = false;
    this.turnSide = this.turnHold = this.gear = this.stopEnergy = 0;
    this.prevSpeed = this.prevVy = this.prevBank = 0;
    this.launchAge = this.gearAge = this.switchAge = this.stopAge = 10;
    this.crestAge = this.pullAge = this.contact = 10;
    this.lean = this.advance = this.upward = this.diagonal = this.descent = 0;
    this.dive = this.jet = this.reentry = this.slide = this.reverse = 0;
    this.soft = this.fire = this.flare = this.weight = 0;
    this.wingBeat = this.wingSweep = this.wingOpen = this.trim = this.dampWing = 0;
  }

  step(m: HeroMotion) {
    const f = m.flight,
      dt = Math.min(0.5, Math.max(m.dt, 0));
    const fly = !!m.flying;
    const blocked = m.dead || m.swim || m.roll !== "none" || m.tumble;
    if (blocked || (!fly && !f?.land && (!this.landing || !m.grounded))) {
      if (this.airborne || this.contact < 10) this.clear();
      return;
    }
    if (dt === 0) return;
    const speed = fly ? (f?.speed ?? Math.hypot(m.speed, m.vy)) : 0;
    const vy = fly ? (f?.vy ?? m.vy) : 0;
    const planar = fly ? Math.sqrt(Math.max(0, speed * speed - vy * vy)) : 0;
    const turn = fly ? (f?.bank ?? 0) : 0;
    const ease = f?.steady ? 0.36 : 1;
    if (fly && !this.airborne) {
      this.contact = 10;
      this.weight = 0;
      this.launchAge = f?.launch ? 0 : 10; // carregar no ar não dispara decolagem
      this.gearAge = this.crestAge = this.pullAge = this.stopAge = this.switchAge = 10;
      this.prevSpeed = speed;
      this.prevBank = turn;
      this.prevVy = vy;
      this.turnSide = this.turnHold = 0;
      this.phase = f?.launch ? 0.48 : m.t * 4.8 - dt * 4.8;
      this.steady = ease;
    }
    if (f?.land && !fly && !this.landing) {
      this.contact = 0;
      this.weight = clamp(f.impact);
      this.gearAge = this.launchAge = this.pullAge = this.crestAge = this.stopAge = this.switchAge = 10;
    }
    if (fly && f?.boom) {
      this.gear = f.boom;
      this.gearAge = 0;
    }

    if (this.airborne && fly) {
      // Frear progressivamente e soltar a direção por inteiro produzem a
      // mesma leitura, independentemente da taxa de desenho.
      const decel = (this.prevSpeed - speed) / dt;
      if (this.stopAge > 0.36 && this.prevSpeed > 6 && decel > 46 && (f?.stage ?? 0) === 0) {
        this.stopAge = 0;
        this.stopEnergy = 0.4 + 0.6 * smooth(this.prevSpeed, 8, 55);
      }
      if (this.prevVy > 5 && vy <= 5 && this.crestAge > 0.4) this.crestAge = 0;
      if (this.prevVy < -14 && vy >= -14 && this.pullAge > 0.45) this.pullAge = 0;
      this.turnHold -= dt;
      if (Math.abs(turn) > 0.21) {
        if (this.turnHold > 0 && this.turnSide * turn < 0) this.switchAge = 0;
        this.turnSide = Math.sign(turn);
        this.turnHold = 0.35;
      }
    }
    this.airborne = fly;
    if (this.contact < 10) this.contact += dt;
    this.gearAge += dt;
    this.launchAge += dt;
    this.switchAge += dt;
    this.crestAge += dt;
    this.pullAge += dt;
    this.stopAge += dt;
    this.steady = damp(this.steady, ease, 14, dt);
    this.prevVy = vy;
    this.prevSpeed = speed;

    // Antecipação e extensão, seguidas dos três golpes de aceleração.
    this.windup = pulse(this.launchAge, 0.095, 0.26);
    this.push = pulse(this.launchAge - 0.08, 0.155, 0.54);
    this.drive = this.gear === 1 ? pulse(this.gearAge, 0.115, 0.39) : 0;
    this.surge = this.gear === 2 ? pulse(this.gearAge, 0.16, 0.5) : 0;
    this.punch = this.gear === 3 ? pulse(this.gearAge, 0.19, 0.56) : 0;
    this.crest = pulse(this.crestAge, 0.16, 0.52);
    this.recover = pulse(this.pullAge, 0.21, 0.72);
    this.brake = pulse(this.stopAge, 0.19, 0.67) * this.stopEnergy * (1 - 0.8 * this.recover);
    this.counter = pulse(this.switchAge, 0.12, 0.42);
    const keep = 1 - smooth(m.approach ?? Infinity, 0.14, 0.56);
    this.flare = damp(this.flare, fly ? keep : 0, keep > this.flare ? 30 : 10, dt);
    const air = fly ? 1 - this.flare : 0;
    const rise = smooth(vy, 1, 9) * air;
    const travel = smooth(planar, 1, 12) * air;
    const slope = vy / Math.max(1, speed);
    const cross = Math.sin(m.strafe ?? 0);
    const back = Math.max(0, -Math.cos(m.strafe ?? 0));
    this.advance = damp(this.advance, travel, 13, dt);
    this.upward = damp(this.upward, rise * (1 - travel), 13, dt);
    this.diagonal = damp(this.diagonal, rise * travel, 13, dt);
    this.descent = damp(this.descent, smooth(-vy, 1, 9) * (1 - smooth(-vy, 12, 27)) * air, 12, dt);
    this.dive = damp(this.dive, smooth(-vy, 12, 32) * air, 18, dt);
    this.jet = damp(this.jet, smooth(speed, SONIC_SPEED - 20, SONIC_SPEED + 18), 13, dt);
    this.reentry = damp(this.reentry, fly ? (f?.reentry ?? 0) : 0, 14, dt);
    this.slide = damp(this.slide, cross * travel, 13, dt);
    this.reverse = damp(this.reverse, back * travel, 13, dt);
    this.soft = damp(this.soft, fly && f && !f.armed ? 1 : 0, 16, dt);
    this.fire = damp(this.fire, f?.armed ? (f.recoil ?? 0) : 0, 18, dt);
    const boost = fly ? (f?.boost ?? smooth(speed, 11, 32)) : 0;
    this.lean = damp(this.lean, boost * air, 10, dt);
    this.carve = smooth(Math.abs(turn), 0.42, 0.88);
    const leading = clamp(((turn - this.prevBank) / dt) * 0.04, -0.24, 0.24);
    this.prevBank = turn;
    const grace = this.steady;
    const align = (1 - this.reverse * 0.94) * (1 - 0.65 * Math.abs(this.slide)) * (1 - 0.75 * this.soft);
    const level = travel * (0.62 + 0.67 * boost + 0.2 * this.jet) * align;
    const path = Math.acos(clamp(slope, -1, 1));
    const climbPitch = level * (1 - 0.81 * Math.max(0, slope)) + 0.23 * this.diagonal;
    const nose =
      climbPitch +
      (path - climbPitch) * this.dive * 0.94 +
      0.11 * this.descent -
      0.09 * this.upward -
      0.3 * this.reverse +
      grace *
        (0.24 * this.windup -
          0.08 * this.push +
          0.15 * this.drive +
          0.12 * this.surge +
          0.11 * this.punch -
          0.38 * this.brake +
          0.21 * this.crest -
          0.29 * this.recover);
    this.nose.follow(
      fly ? clamp(nose * (1 - this.flare), -0.39, 3.03) : 0,
      fly ? 19 + 13 * this.flare : 27,
      dt,
    );
    this.roll.follow(
      (turn * (0.68 + 0.3 * this.carve) + leading * 0.45 - 0.19 * this.slide) *
        grace *
        air *
        (1 - 0.67 * this.soft),
      17,
      dt,
    );

    // Fase contínua. O tempo de empurrar o ar é menor que o de erguer a asa.
    this.force = clamp(0.52 * this.push + 0.55 * this.drive + 0.85 * this.surge + this.punch);
    this.drag = clamp(this.brake + this.recover + this.flare + 0.45 * this.reverse);
    this.curl = this.landing ? pulse(this.contact, 0.09 + 0.07 * this.weight, 0.4 + 0.22 * this.weight) : 0;
    const cadence = 4.8 + 2.64 * this.upward + 1.37 * this.diagonal + 1.6 * this.force - 2.2 * this.lean;
    this.phase += dt * cadence;
    this.windPhase += dt * (5.6 + 8.2 * this.lean + 5.8 * this.jet);
    const power = clamp(1 - 0.69 * this.lean - 0.64 * this.dive - 0.63 * this.jet - 0.62 * this.flare);
    this.beat = (Math.sin(this.phase) + 0.18 * Math.sin(2 * this.phase)) * power * grace;
    this.bob = -Math.sin(this.phase - 0.56) * power * grace;
    this.wingOpen = this.landing
      ? 1 - smooth(this.contact, 0.025 + 0.07 * this.weight, 0.215 + 0.105 * this.weight)
      : fly
        ? 1
        : 0;
    this.wingBeat =
      0.37 * this.beat +
      (0.49 * this.windup -
        0.48 * this.push -
        0.32 * this.force +
        0.32 * this.drag +
        0.14 * this.crest -
        0.32 * this.curl) *
        grace;
    this.wingSweep = clamp(
      0.52 * this.lean +
        0.28 * this.dive +
        0.22 * this.jet +
        0.18 * this.punch +
        0.21 * this.reentry -
        0.61 * this.drag +
        0.14 * this.soft,
    );
    this.trim = (turn * 0.26 + leading - this.counter * this.turnSide * 0.27) * grace * air;
    this.dampWing = power * grace;
  }

  pose(m: HeroMotion, out: Pose) {
    const f = m.flight;
    const load = this.steady;
    const bank = this.bank;
    const tuck = this.windup * load;
    const rise = this.upward;
    const push = this.push * load;
    const brake = this.drag * load;
    const aim = f?.aimPitch ?? 0;
    const twist = this.trim * 0.54 - bank * 0.28;
    const trail = Math.sin(this.phase - 1.18) * this.dampWing;
    const slip = this.slide * load;
    const flow = clamp(
      0.6 * this.advance + 0.58 * this.lean + 0.8 * this.dive + 0.35 * rise - 0.65 * this.drag,
    );
    const slow = 1 - flow;
    const effort = this.force * load;
    const stagger = (1 - 0.86 * flow) * (1 - this.flare);
    const catchUp = clamp(Math.abs(this.roll.velocity) * 0.1) * load;
    const inner = clamp(bank * 1.27 - this.counter * this.turnSide * 0.72 * load, -1, 1);
    const kick = this.fire * load;
    const weight = clamp(this.descent + this.flare);

    // A perna de dentro encurta. O pé de fora acompanha o quadril depois.
    const front =
      0.39 * tuck +
      0.27 * brake +
      0.19 * this.reverse -
      0.18 * this.diagonal +
      0.14 * this.crest -
      0.11 * push +
      0.15 * weight -
      0.08 * this.jet;
    const bend =
      0.11 +
      0.11 * slow +
      0.24 * weight +
      0.37 * brake +
      0.74 * tuck +
      0.22 * this.recover +
      0.13 * catchUp +
      0.18 * this.surge;
    out[CH.gl] = clamp(
      front + (0.26 + 0.069 * trail + 0.17 * rise) * stagger - 0.19 * inner - 0.14 * slip,
      -0.62,
      1.2,
    );
    out[CH.gr] = clamp(
      front - (0.13 + 0.052 * trail) * stagger + 0.23 * inner + 0.13 * slip - 0.18 * this.drive,
      -0.62,
      1.2,
    );
    out[CH.kl] = clamp(
      bend + (0.41 + 0.1 * trail + 0.3 * rise) * stagger - 0.29 * inner - 0.11 * this.punch,
      0.055,
      1.83,
    );
    out[CH.kr] = clamp(bend + (0.07 - 0.09 * trail) * stagger + 0.33 * inner + 0.22 * this.drive, 0.06, 1.82);
    out[CH.p] = 0.042 + 0.08 * slow + 0.135 * brake + 0.09 * Math.abs(slip) + 0.09 * this.carve * load;
    out[CH.u] =
      0.12 +
      0.058 * this.bob * slow +
      0.03 * trail -
      0.095 * tuck +
      0.1 * push -
      0.04 * this.surge +
      0.04 * this.crest -
      0.14 * this.flare;
    out[CH.sx] =
      0.075 +
      0.11 * this.advance -
      0.07 * flow +
      0.26 * tuck -
      0.09 * push +
      0.11 * this.drive -
      0.075 * this.punch +
      0.09 * this.reentry -
      0.14 * brake +
      0.07 * this.carve * load -
      0.095 * kick -
      0.026 * this.beat;
    out[CH.sy] = 0.11 - 0.125 * kick + twist - 0.13 * slip - 0.14 * this.surge + 0.13 * this.punch;
    out[CH.sz] = -0.12 * bank + 0.15 * this.counter * this.turnSide * load + 0.08 * slip;
    // O olhar entra na curva antes do quadril e mantém o horizonte no planeio.
    out[CH.hx] = clamp(
      -0.84 * out[CH.sx] -
        0.62 * clamp(this.pitch) -
        0.21 * rise +
        0.21 * weight -
        0.36 * aim +
        0.13 * this.reentry +
        0.07 * kick +
        0.065 * this.bob,
      -0.96,
      0.6,
    );
    out[CH.hy] = clamp(-out[CH.sy] - 0.48 * this.trim + 0.16 * slip, -0.59, 0.59);

    // Durante uma obra a ferramenta continua com a pose da arma equipada.
    if (!f?.armed) {
      // Duas pernas mais abertas estabilizam o alcance da ferramenta.
      // Os braços continuam disponíveis para o clipe de construção.
      out[CH.p] += this.soft * 0.09;
      out[CH.gl] += this.soft * 0.12;
      out[CH.gr] -= this.soft * 0.11;
      out[CH.kr] += this.soft * 0.21;
      out[CH.sz] *= 1 - 0.73 * this.soft;
      out[CH.sy] *= 1 - 0.62 * this.soft;
      out[CH.hy] *= 1 - 0.62 * this.soft;
      return;
    }
    const elbow =
      0.55 -
      0.29 * flow +
      0.32 * tuck +
      0.15 * brake +
      0.21 * this.surge +
      (f?.recoil ?? 0) * 0.54 * load +
      0.11 * kick;
    out[CH.rx] = clamp(Math.PI / 2 + this.pitch + out[CH.sx] + aim - elbow - 0.16 * slow, -0.41, 3.16);
    out[CH.ry] = -0.15 + 0.09 * bank - 0.12 * kick;
    out[CH.rz] = -0.12 - 0.13 * brake - 0.09 * catchUp;
    out[CH.re] = elbow;
    out[CH.lx] = clamp(
      0.19 +
        0.09 * trail -
        0.39 * flow -
        0.26 * push +
        0.44 * tuck -
        0.26 * this.diagonal +
        0.41 * this.reverse -
        0.21 * this.drive +
        0.47 * this.reentry -
        0.15 * this.jet,
      -0.8,
      0.98,
    );
    out[CH.ly] = 0.08 + 0.17 * inner - 0.28 * slip + 0.23 * kick;
    out[CH.lz] = clamp(
      0.55 -
        0.38 * flow +
        0.26 * inner +
        0.42 * brake +
        0.38 * this.carve * load +
        0.2 * catchUp +
        0.15 * this.crest +
        0.17 * this.recover +
        0.21 * this.descent -
        0.12 * this.punch,
      0.08,
      1.43,
    );
    out[CH.le] = clamp(
      0.78 -
        0.62 * flow +
        0.15 * this.beat +
        0.43 * tuck +
        0.42 * this.surge +
        0.6 * this.reentry -
        0.23 * brake +
        0.28 * kick,
      0.08,
      1.64,
    );
    out[CH.ol] = clamp(0.77 - 0.62 * flow + 0.26 * brake - 0.35 * effort - 0.23 * kick);
    out[CH.or] = 0;
    out[CH.free] = 1;
  }

  /** Apoio alternado no toque leve, apoio largo e segunda extensão no pesado.
   * A altura resulta dos comprimentos das pernas usados pela própria malha. */
  absorb(out: Pose, speed: number) {
    const heavy = smooth(this.weight, 0.2, 0.82);
    const strength = this.curl * (1 - 0.78 * smooth(speed, 0.5, 5));
    const plant = strength * (1 - heavy);
    const deep = heavy * strength;
    const rebound = heavy * pulse(this.contact - 0.28, 0.16, 0.39) * this.steady;
    const dip = strength * (0.26 + this.weight * 0.67);
    out[CH.gl] += dip + 0.18 * plant + 0.07 * deep;
    out[CH.gr] += dip - 0.08 * plant + 0.09 * deep;
    out[CH.kl] += 1.83 * dip + 0.28 * plant + 0.13 * deep;
    out[CH.kr] += 1.78 * dip - 0.05 * plant + 0.2 * deep;
    out[CH.p] += 0.19 * deep;
    out[CH.sx] += 0.56 * dip - 0.08 * rebound;
    out[CH.sy] += 0.19 * plant - 0.18 * deep;
    out[CH.hx] += 0.11 * dip - 0.16 * rebound;
    out[CH.rz] -= 0.2 * strength;
    out[CH.lz] += 0.19 * plant + 0.43 * deep;
    out[CH.le] += 0.16 * strength;
  }

  /** O tecido recebe o mesmo vento com atraso crescente pela cadeia. */
  cloth(index: number) {
    return (
      (0.062 + 0.045 * this.lean) * Math.sin(this.windPhase - index * 0.87) * this.steady +
      0.055 * this.beat +
      0.045 * this.force
    );
  }
  get sway() {
    return clamp(-0.33 * this.bank - 0.07 * this.roll.velocity + 0.18 * this.slide, -0.55, 0.55);
  }

  /** A batida gira do eixo Z para Y à medida que o peito se inclina.
   * A longarina inicia a mudança. Cada pena tem atraso, torção e abertura
   * próprios. Os rastros usam esses mesmos ossos depois da atualização. */
  wing(side: number, joint: Bone, fan: Bone[], spread: number, rest: number, dt: number) {
    const horizontal = Math.sin(this.pitch);
    const vertical = Math.cos(this.pitch);
    const inner = side * this.trim;
    const force = (this.wingBeat + 0.68 * inner) * spread;
    const sweep = this.wingSweep * spread;
    const elevation =
      rest * (1 - spread) +
      vertical * force -
      sweep * (0.35 + 0.43 * horizontal) -
      0.23 * horizontal * spread +
      0.14 * this.drag * spread;
    const cant = 0.56 - 0.45 * spread + 0.24 * sweep + horizontal * force - 0.34 * inner * spread;
    const twist = 0.07 + spread * (0.08 * this.beat + 0.14 * this.drag - 0.11 * this.jet + 0.13 * inner);
    joint.rotation.set(twist, side * cant, side * elevation, "YXZ");
    const high = 0.36 + 0.19 * this.drag + 0.07 * this.crest - 0.24 * this.wingSweep;
    const range = 1.86 + 0.18 * this.drag - 0.47 * this.wingSweep + 0.19 * inner;
    for (let i = 0; i < fan.length; i++) {
      const t = i / (fan.length - 1);
      const tip = 1 - t;
      const lag = 0.27 + 0.82 * tip;
      const delayed = Math.sin(this.phase - lag) * this.dampWing;
      const ripple = Math.sin(this.windPhase - 2.4 * t) * (0.018 + 0.026 * this.reentry) * this.steady;
      const flex = (0.25 * delayed + ripple - 0.12 * this.force) * (0.36 + 0.64 * tip);
      const angle = high - range * t + vertical * flex + 0.15 * inner * tip;
      const closed = -1.33 - 0.39 * t - rest;
      const target = closed + spread * (angle - closed);
      const feather = fan[i].rotation;
      const response = 1 - Math.exp(-dt * (16 + 21 * t));
      feather.z += (side * target - feather.z) * response;
      feather.y +=
        (side * spread * (horizontal * flex + 0.16 * sweep * tip + 0.09 * inner) - feather.y) * response;
      feather.x +=
        (spread * (0.065 * delayed - 0.16 * this.drag + 0.1 * this.reentry) * tip - feather.x) * response;
    }
  }
}
