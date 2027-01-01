import { Quaternion, Vector3, type Bone } from "three";
import type { HeroMotion } from "./hero";
import type { BoneId, Dims } from "./hero-body";
import type { DisplayPose } from "./hero-reference";

type Rig = Record<BoneId, Bone>;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => {
  const u = clamp(x);
  return u*u*(3-2*u);
};
const twitch = (u: number) => Math.exp(-70 * u * u) * Math.sin(21 * u);
const approach = (dt: number, rate: number) => 1 - Math.exp(-dt * rate);

// O salto eleva o tornozelo. A soma da perna continua em 0,846 e os
// comprimentos dos braços ficam iguais para manter câmera, mira e alcance.
export function felineDims(base: Dims): Dims {
  return { ...base, hipX: .101, thigh: .395, shin: .329, sole: .122, shoulderX: .183 };
}

export const felineRest: DisplayPose = {
  pose: {
    r: [.015, -.13, -.20, .58], l: [-.10, .12, .24, .27],
    g: [.105, -.075], k: [.17, .095], p: .062,
    s: [.024, -.115, .026], h: [-.028, .115], b: 2.83, o: [0, .94], free: 1,
  },
  right: [-.29, .68],
};

// A skin não usa capa. Duas juntas dela viram orelhas e as outras duas
// completam a ponta da cauda, mantendo a paleta de 32 juntas do elenco.
export class FelineMotion {
  private readonly tail: Bone[];
  private readonly rest: Vector3[];
  private readonly axis = new Vector3();
  private readonly goal = new Vector3();
  private readonly parent = new Quaternion();
  private readonly rotation = new Quaternion();
  private wind = 0;
  private airborne = 0;
  private lastGround = true;
  private landing = 0;
  private active = 1;

  constructor(b: Rig) {
    b.head.add(b.cape0, b.cape1);
    b.cape0.name = "Orelha esquerda";
    b.cape1.name = "Orelha direita";
    b.cape0.position.set(.079, .166, .002);
    b.cape1.position.set(-.079, .166, .002);
    b.tail3.add(b.cape2);
    b.cape2.name = "Curva da cauda";
    b.cape3.name = "Ponta da cauda";
    b.tail0.position.set(0, .0629, -.135);
    b.tail1.position.set(.0612, -.0879, -.0831);
    b.tail2.position.set(.0679, -.1165, -.0789);
    b.tail3.position.set(.0629, -.1209, -.073);
    b.cape2.position.set(.1042, -.0017, -.121);
    b.cape3.position.set(.0227, .1343, -.0263);
    this.tail = [b.tail0, b.tail1, b.tail2, b.tail3, b.cape2, b.cape3];
    this.rest = this.tail.map((_, i) => (this.tail[i + 1]?.position.clone() ??
      new Vector3(-.065, .025, .075)).normalize());
    b.hair0.position.set(0, .058, -.091);
    b.hair1.position.set(0, -.112, -.03);
    b.hair2.position.set(0, -.135, 0);
  }

  step(b: Rig, m: HeroMotion, turn: number, idle: number) {
    const { t, dt, flight } = m;
    const run = clamp(m.speed / 6);
    const swim = m.swim;
    const tuck = m.roll !== "none" || !!m.tumble;
    const hit = m.clip ? Math.sin(Math.PI * clamp(m.clip.u)) : 0;
    const air = m.flying || m.glide;
    const wind = air ? clamp(.22 + m.speed / 30) : swim ? .72 : tuck ? .55 : 0;
    const calm = (m.steady ?? flight?.steady) ? .32 : 1;
    const bank = air ? flight?.bank ?? 0 : 0;
    const k = approach(dt, 12);
    this.wind += (wind - this.wind) * approach(dt, 6);
    this.airborne += (Number(!m.grounded && !swim) - this.airborne) * k;
    this.active += (Number(!m.dead) - this.active) * k;
    if (!this.lastGround && m.grounded && !swim) this.landing = 1;
    this.lastGround = m.grounded;
    this.landing *= Math.exp(-dt * 8);
    const motion = this.active * calm;
    const stride = m.grounded ? run * Math.sin(m.phase) : 0;

    // A saudação ocupa só o braço livre e só acontece ao abrir a prévia.
    const age = m.portraitAge;
    if (age !== undefined && age < 2.25 && !m.steady && !m.clip) {
      const greet = ease((age - .24) / .47) * ease((2.25 - age) / .57) * idle;
      const wave = Math.sin((age - .72) * 10.5);
      const arm = b.shoulderL.rotation;
      arm.x += (-1.15 - arm.x) * greet;
      arm.y += (.13 + .14 * wave - arm.y) * greet;
      arm.z += (.72 - arm.z) * greet;
      b.elbowL.rotation.x += (-1.95 - b.elbowL.rotation.x) * greet;
      b.wristL.rotation.set(-.12 * greet, -1.28 * greet, .46 * wave * greet);
      b.fingersL.rotation.z = -.18 * greet;
      b.head.rotation.z -= .105 * greet;
    } else b.wristL.rotation.set(0, 0, 0);

    // A orelha reage primeiro. A cabeça vira logo depois, em repouso.
    const time = t % 7.2;
    const listen = Math.exp(-(((time - 3.05) / .71) ** 2)) * idle * motion;
    b.head.rotation.y += .21 * listen;
    b.head.rotation.z -= .085 * listen;
    const fold = Math.min(1, this.wind * .82 + run * .16 + hit * .42 + (tuck ? .8 : 0)
      + (m.flinch ? .48 : 0) + this.landing * .36 + (1 - this.active));
    for (let i = 0; i < 2; i++) {
      const ear = i ? b.cape1 : b.cape0;
      const side = i ? -1 : 1;
      const flick = motion * (1 - fold) * (twitch(time - 2.3 - i * .29) + .54 * twitch(time - 5.87 + i * .33));
      const x = -.65 * fold + .28 * flick + .048 * motion * Math.sin(3*t - i);
      const z = side * (-.27 * fold + .13 * listen + .35 * flick - .04 * motion * stride);
      ear.rotation.x += (x - ear.rotation.x) * approach(dt, 25);
      ear.rotation.z += (z - ear.rotation.z) * approach(dt, 25);
    }
    for (let i = 0; i < 3; i++) {
      const e = (i === 0 ? b.hair0 : i === 1 ? b.hair1 : b.hair2).rotation;
      const lift = (.09 * run + .29 * this.airborne + .19 * this.wind) * (1 - i * .23);
      const swing = .033 * Math.sin(2.7*t - .87*i) - .086 * stride - .21 * turn - bank * .11;
      e.x += (lift + motion * (.033 * Math.sin(t * 2.1 - i) - .15 * this.landing) - e.x) * k;
      e.z += (motion * swing - e.z) * k;
    }
    // Calcula a direção no quadril e traz de volta para o espaço da junta.
    // Só a rotação muda, preservando o comprimento ao esticar a cauda no ar.
    this.parent.identity();
    for (let i = 0; i < this.tail.length; i++) {
      const joint = this.tail[i], rest = this.rest[i], u = i / (this.tail.length - 1);
      const wave = swim ? Math.sin(swim.phase - 2.4*u) : Math.sin(2.15*t - 2.7*u);
      const sway = motion * ((.26 + .16*u) * wave + .17*stride - .45*turn - .31*bank);
      const rise = motion * (.09 * Math.sin(2.8*t - i) + .27*hit + .27*run - .25*this.landing);
      this.goal.set(.07 + sway * (.38 + u), -.42 - .56 * u, -.89 + .52*u).normalize();
      this.goal.lerp(this.axis.set(rest.x + sway, rest.y + rise, rest.z - .11*run).normalize(),
        1 - this.wind).normalize();
      this.goal.applyQuaternion(this.rotation.copy(this.parent).invert());
      this.rotation.setFromUnitVectors(rest, this.goal);
      joint.quaternion.slerp(this.rotation, approach(dt, 18 - 6*u));
      this.parent.multiply(joint.quaternion);
    }
  }
}
