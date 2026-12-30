import * as THREE from "three";
import type { FlightFrame } from "./flight";

// Asas e membros do herói usam as matrizes já atualizadas da pose.
type TipSource = (side: number, feather: number, out: THREE.Vector3) => void;

// Histórico em coordenadas de mundo. Virar o herói não gira a esteira já emitida.
const SAMPLES = 34, MAX_PAIRS = 640, IMPULSES = 3, TAU = 2 * Math.PI;
const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const sat = (k: number) => Math.min(1, Math.max(0, k));
const lifetime = .46;

class Wake {
  points = Array.from({ length: SAMPLES }, () => new THREE.Vector3());
  heat = new Float32Array(SAMPLES);
  stamp = new Float64Array(SAMPLES);
  head = 0;
  count = 0;
}

class Pulse {
  center = new THREE.Vector3();
  u = new THREE.Vector3();
  v = new THREE.Vector3();
  age = 1;
  heat = 0;
  strength = 0;
  radius = 0;
  span = .5;
}

/** Todas as fitas usam uma geometria. A extrusão perpendicular à tangente
 * ocorre na câmera para que o fio continue legível mesmo visto de perfil. */
export class FlightFX {
  private readonly geo = new THREE.BufferGeometry();
  private readonly pos = new THREE.BufferAttribute(new Float32Array(MAX_PAIRS * 6), 3);
  private readonly dir = new THREE.BufferAttribute(new Float32Array(MAX_PAIRS * 6), 3);
  private readonly light = new THREE.BufferAttribute(new Float32Array(MAX_PAIRS * 8), 4);
  private readonly index = new THREE.BufferAttribute(new Uint16Array(MAX_PAIRS * 6), 1);
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly wakes = Array.from({ length: 4 }, () => new Wake());
  private readonly pulses = Array.from({ length: IMPULSES }, () => new Pulse());
  private readonly previous = new THREE.Vector3();
  private readonly heading = new THREE.Vector3();
  private readonly tangent = new THREE.Vector3();
  private readonly point = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly base = new THREE.Vector3();
  private pairs = 0;
  private indices = 0;
  private cursor = 0;
  private stage = 0;
  private front = 0;
  private speed = 0;
  private flow = 0;
  private time = 0;
  private life = 0;

  private readonly tip: TipSource;

  constructor(scene: THREE.Scene, tip: TipSource, plume = { value: new THREE.Vector4(0, 0, 0, 0) }) {
    this.tip = tip;
    this.geo.setIndex(this.index.setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("position", this.pos.setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("direction", this.dir.setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("lightData", this.light.setUsage(THREE.DynamicDrawUsage));
    this.geo.setDrawRange(0, 0);
    const material = new THREE.ShaderMaterial({
      uniforms: { uPlume: plume },
      transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
      vertexShader: `
        attribute vec3 direction;
        attribute vec4 lightData;
        varying vec3 vLine;
        void main() {
          vec3 eye = (modelViewMatrix * vec4(position, 1.)).xyz;
          vec3 tangent = mat3(modelViewMatrix) * direction;
          vec3 widthAxis = cross(eye, tangent);
          widthAxis *= inversesqrt(max(1.e-8, dot(widthAxis, widthAxis)));
          eye += widthAxis * lightData.x;
          float sight = smoothstep(.018, .072, length(eye.xy) / max(.1, -eye.z));
          vLine = vec3(lightData.yz, lightData.w * sight * smoothstep(.55, 1.75, -eye.z));
          gl_Position = projectionMatrix * vec4(eye, 1.);
        }`,
      fragmentShader: `
        uniform vec4 uPlume;
        varying vec3 vLine;
        void main() {
          float edge = abs(vLine.x);
          float mist = (1. - edge) * (1. - edge);
          float core = 1. - smoothstep(.035, .24, edge);
          vec3 blue = mix(vec3(.014,.26,1.), vec3(.06,1.,.88), mist);
          vec3 fire = mix(vec3(1.,.035,.002), vec3(1.,.58,.038), mist);
          blue = mix(blue, uPlume.rgb * (.48 + .52 * mist), uPlume.w);
          // A faixa 0..1 segue a plumagem. Vapor frio e plasma ficam fora dela.
          vec3 ink = mix(blue, fire, clamp(vLine.y, 0., 1.) * (1. - .57 * uPlume.w));
          ink = mix(ink, vec3(.52,.81,1.), clamp(-vLine.y, 0., 1.));
          ink = mix(ink, mix(vec3(1.,.042,.005), vec3(1.,.72,.21), mist), smoothstep(1.,2.,vLine.y));
          ink = mix(ink, vec3(1.,.99,.92), .86 * core);
          gl_FragColor = vec4(ink, min(1., (.64 * mist + .46 * core) * vLine.z));
          #include <colorspace_fragment>
        }`,
    });
    material.forceSinglePass = true;
    this.mesh = new THREE.Mesh(this.geo, material);
    this.mesh.name = "Esteiras e ondas de pressão";
    this.mesh.renderOrder = 16;
    this.mesh.visible = this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  private pair(start: boolean, width: number, heat: number, alpha: number) {
    const p = this.point, t = this.tangent;
    const i = this.pairs++ * 2;
    this.pos.setXYZ(i, p.x, p.y, p.z).setXYZ(i + 1, p.x, p.y, p.z);
    this.dir.setXYZ(i, t.x, t.y, t.z).setXYZ(i + 1, t.x, t.y, t.z);
    this.light.setXYZW(i, -width, -1, heat, alpha).setXYZW(i + 1, width, 1, heat, alpha);
    if (!start) {
      this.index.setXYZ(this.indices, i - 2, i - 1, i);
      this.index.setXYZ(this.indices + 3, i, i - 1, i + 1);
      this.indices += 6;
    }
  }

  private ring(feet: THREE.Vector3, normal: THREE.Vector3, height: number, radius: number,
               heat: number, strength: number, span: number) {
    const r = this.pulses[this.cursor++ % IMPULSES];
    r.center.copy(feet);
    r.center.y += height;
    r.u.crossVectors(normal, Math.abs(normal.y) > .92 ? Z : Y).normalize();
    r.v.crossVectors(normal, r.u);
    r.age = 0;
    r.heat = heat;
    r.radius = radius;
    r.strength = strength;
    r.span = span;
  }

  private ripples(dt: number, low: boolean) {
    const n = low ? 24 : 48;
    for (const r of this.pulses) {
      if (r.age >= 1) continue;
      const a = r.age;
      const radius = .48 + r.radius * a * (2 - a);
      for (let i = 0; i <= n; ++i) {
        const angle = TAU * i / n;
        const c = Math.cos(angle), s = Math.sin(angle);
        this.point.copy(r.center).addScaledVector(r.u, radius * c).addScaledVector(r.v, radius * s);
        this.tangent.copy(r.u).multiplyScalar(-s).addScaledVector(r.v, c);
        this.pair(i === 0, .095 + a * .24, r.heat, (1 - a * a) * r.strength);
      }
      r.age += dt / r.span;
    }
  }

  private stream(w: Wake, i: number, heat: number, power: number, now: number, emit: boolean,
                 low: boolean) {
    const secondary = i > 1;
    if (emit) {
      // Deixa a ponta viva seguir o osso em FPS alto sem consumir todo o
      // histórico, mesmo em telas de 120 Hz.
      const interval = low ? .036 : .018;
      const prior = (w.head + SAMPLES - 1) % SAMPLES;
      if (w.count < 2 || now - w.stamp[prior] >= 2 * interval) {
        w.head = (w.head + 1) % SAMPLES;
        w.count = Math.min(w.count + 1, SAMPLES);
      }
      this.tip(i % 2, secondary ? 3 : 0, w.points[w.head]);
      w.heat[w.head] = heat;
      w.stamp[w.head] = now;
    }
    const width = (secondary ? .044 : .097) * (.75 + power * .65);
    const strength = secondary ? .52 : 1;
    for (let j = 0; j < w.count; ++j) {
      const s = (w.head + SAMPLES - j) % SAMPLES;
      const life = 1 - (now - w.stamp[s]) / (lifetime * (secondary ? .62 : 1));
      if (life <= 0) {
        w.count = j;
        break;
      }
      this.point.copy(w.points[s]);
      const next = j + 1 === w.count ? s : (s + SAMPLES - 1) % SAMPLES;
      this.tangent.subVectors(w.points[j ? (s + 1) % SAMPLES : s], w.points[next]);
      this.pair(!j, width * (.34 + .66 * life), w.heat[s], strength * life * (.36 + .72 * power));
    }
  }

  /** O arco acompanha o herói: a 420 m/s uma onda fixa já ficaria atrás da
   * câmera no segundo quadro. A frente se abre, passa pelas asas e se dissipa.
   * Na reentrada o arco se mantém à frente e arrasta filamentos de plasma. */
  private bow(feet: THREE.Vector3, entry: number, low: boolean) {
    const strength = Math.max(this.front, entry);
    if (strength < .015) return;
    const segments = low ? 24 : 48;
    const phase = this.front > entry ? (1 - this.front) * (1 - entry) : 0;
    const count = this.front > 0 ? this.stage : 1;
    const radius = .87 + phase * (.9 + count * .68);
    this.base.copy(feet).addScaledVector(this.heading, .82 - phase * 4.7);
    this.base.y += 1;
    // Uma, duas ou três frentes concêntricas. Mantidas no mesmo buffer
    // das esteiras para que o pico do impulso não gere novas malhas.
    for (let j = 0; j < count; ++j) {
      const scale = 1 - j * .22;
      const alpha = strength * scale * (entry > .01 ? 1 : .55 + .15 * count);
      for (let i = 0; i <= segments; i++) {
        const a = TAU * i / segments;
        const c = Math.cos(a), s = Math.sin(a);
        const mist = .7 + .21 * Math.sin(5*a + this.time*8) + .09 * Math.sin(9*a - this.time*6);
        this.point.copy(this.base).addScaledVector(this.right, radius * scale * c)
          .addScaledVector(this.up, radius * scale * s).addScaledVector(this.heading, .13 * mist + j * .56);
        this.tangent.copy(this.right).multiplyScalar(-s).addScaledVector(this.up, c);
        const heat = entry > .01 ? 1 + entry : j === 0 ? -1 : j === 1 ? 0 : 1.65;
        this.pair(!i, (.24 + phase * .43) * mist * scale, heat, alpha * mist);
      }
    }
    if (entry <= .01) return;
    const strands = low ? 6 : 14;
    for (let j = 0; j < strands; j++) {
      const a = j * 2.39996 + .16 * Math.sin(this.time * 4 + j);
      const length = 2.1 + .4 * (j % 5) + .45 * Math.sin(this.time * 10 + j);
      const c = Math.cos(a), s = Math.sin(a);
      for (let i = 0; i <= 4; i++) {
        const t = i * .25;
        const spread = radius + 1.3 * t - .55 * t * t;
        this.point.copy(this.base).addScaledVector(this.right, c * spread)
          .addScaledVector(this.up, s * spread).addScaledVector(this.heading, -length * t);
        this.tangent.copy(this.heading).multiplyScalar(-length)
          .addScaledVector(this.right, c * (1.3 - 1.1 * t)).addScaledVector(this.up, s * (1.3 - 1.1 * t));
        this.pair(!i, .11 * (1 - .9 * t), 2, .68 * entry * (1 - t));
      }
    }
  }

  private streaks(feet: THREE.Vector3, heat: number, f: FlightFrame) {
    const rush = f.rush ?? 0;
    const force = Math.max(f.boost, f.dive, rush) * sat((f.speed - 8) / 16);
    if (force < .04 && !this.front && !f.reentry) return;
    this.right.crossVectors(this.heading, Math.abs(this.heading.y) > .92 ? Z : Y).normalize();
    this.up.crossVectors(this.heading, this.right);
    this.bow(feet, f.reentry ?? 0, f.low);
    if (force < .04) return;
    this.tangent.copy(this.heading);
    const n = f.low ? 9 : 24;
    for (let j = 0; j < n; ++j) {
      const phase = this.flow * (1.55 + (j % 5) * .21) + j * .618;
      const t = phase % 1;
      const a = j * 2.39996 + Math.floor(phase);
      const radius = 1.68 + .36 * (j % 6) + .95 * rush;
      this.base.copy(feet).addScaledVector(this.heading, 8 - t * 12)
        .addScaledVector(this.right, Math.cos(a) * radius).addScaledVector(this.up, Math.sin(a) * radius);
      this.base.y += 1.05;
      const size = .44 + force * .96 + rush * 1.9;
      for (let i = -1; i <= 1; i++) {
        this.point.copy(this.base).addScaledVector(this.heading, i * size);
        this.pair(i === -1, .023, heat, i === 0 ? .6 * Math.sin(t * Math.PI) * force : 0);
      }
    }
  }

  private clear() {
    for (const w of this.wakes) w.count = 0;
    for (const r of this.pulses) r.age = 1;
    this.mesh.visible = false;
    this.life = this.front = 0;
    this.geo.setDrawRange(0, 0);
  }

  step(dt: number, f: FlightFrame, actor: THREE.Group, heat: number) {
    const feet = actor.position;
    // A última amostra pode ter vindo do turbo mesmo quando a atual já parou.
    const maxStep = 5 + (dt + 1/60) * Math.max(62, f.speed, this.speed);
    this.speed = f.speed;
    if (!actor.visible || f.steady || dt > .3 || this.previous.distanceToSquared(feet) > maxStep * maxStep) this.clear();
    this.heading.subVectors(feet, this.previous);
    this.previous.copy(feet);
    if (!actor.visible || f.steady || dt > .3) return;
    if (!this.life || this.heading.lengthSq() < 1e-8)
      this.heading.set(0, 0, 1).applyQuaternion(actor.quaternion);
    else this.heading.normalize();
    if (f.active || f.land) this.life = .64;
    else if (this.life <= 0) return;
    else if ((this.life -= dt) <= 0) { this.clear(); return; }
    this.time += dt;
    this.flow += dt * (1 + (f.rush ?? 0) * 1.25);
    this.pairs = this.indices = 0;

    if (f.launch) this.ring(feet, Y, .08, 2.7, 0, .78, .44);
    if (f.boom) {
      this.stage = Math.min(3, f.boom);
      this.front = 1;
      this.ring(feet, this.heading, 1.1, 1.6 + this.stage * .9, heat, .58 + .14 * this.stage, .26 + this.stage * .045);
    }
    if (!f.active) this.front = 0;
    if (f.land) {
      this.ring(feet, Y, .095, 2 + 4.2 * f.impact, Math.max(heat, f.impact), .6 + .6 * f.impact, .59);
      if (!f.low && f.impact > .45) this.ring(feet, Y, .17, 2.5, .82, .85, .42);
    }

    const power = sat((f.speed - 2) / 19);
    const color = f.reentry ? 1 + f.reentry : heat;
    for (let i = 0; i < this.wakes.length; i++) {
      if (f.low && i > 1) this.wakes[i].count = 0;
      else this.stream(this.wakes[i], i, color, power, this.time, f.active && f.speed > 2, f.low);
    }
    this.ripples(dt, f.low);
    if (f.active) this.streaks(feet, color, f);
    this.front = Math.max(0, this.front - dt / (.16 + this.stage * .07));
    this.geo.setDrawRange(0, this.indices);
    this.mesh.visible = this.indices > 0;
    if (this.mesh.visible)
      this.pos.needsUpdate = this.dir.needsUpdate = this.light.needsUpdate = this.index.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.geo.dispose();
    this.mesh.material.dispose();
  }
}
