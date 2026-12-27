import * as THREE from "three";
import type { AudioBus } from "./audio";
import { BossFx } from "./boss-fx";
import { BossShow } from "./boss-show";
import type { Spectacle } from "./spectacle";
import { CROWD_SHADOW } from "@/game/sculpt";
import { Bursts } from "@/game/atmosphere";

/** Formas do aviso no chão, na ordem em que o shader as conhece. */
export const enum Mark {
  Disc,
  Cone,
  Line,
  Ring,
  Pool,
  Safe,
}

const MARKS = 110;
const SPIKES = 190;
const PILLARS = 44;
const SHOTS = 90;

type Spike = { x: number; y: number; z: number; rx: number; rz: number; h: number; w: number; t: number; hold: number };
type Pillar = { t: number; full: number; m: THREE.Matrix4; w: number; h: number; x: number; y: number; z: number; q: THREE.Quaternion };

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Tudo que os golpes dos monstros desenham, em poucas chamadas: avisos no chão,
 * espinhos, colunas de luz, projéteis e o muro da arena. Quem decide o que
 * acontece é `horde.ts`.
 */
export class HordeFx {
  readonly bursts: Bursts;
  readonly boss: BossFx;
  readonly show: BossShow | null;
  private readonly marks: THREE.InstancedMesh;
  private readonly shape: THREE.InstancedBufferAttribute;
  private readonly tint: THREE.InstancedBufferAttribute;
  private readonly markMat: THREE.ShaderMaterial;
  private readonly spikes: THREE.InstancedMesh;
  private readonly pillars: THREE.InstancedMesh;
  private readonly shots: THREE.InstancedMesh;
  private readonly halos: THREE.InstancedMesh;
  private readonly wall: THREE.Mesh;
  private readonly wallMat: THREE.ShaderMaterial;
  private readonly spikeList: (Spike | null)[] = Array.from({ length: SPIKES }, () => null);
  private readonly pillarList: (Pillar | null)[] = Array.from({ length: PILLARS }, () => null);
  private spikeAt = 0;
  private pillarAt = 0;
  private markN = 0;
  private shotN = 0;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly c = new THREE.Color();

  constructor(private readonly scene: THREE.Scene, audio?: AudioBus, spectacle?: Spectacle) {
    this.show = spectacle ? new BossShow(spectacle) : null;
    this.boss = new BossFx(scene, audio);
    this.bursts = new Bursts(scene, 340);

    const plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.shape = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4);
    plane.setAttribute("aShape", this.shape);
    plane.setAttribute("aTint", this.tint);
    this.markMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        attribute vec4 aShape; attribute vec4 aTint;
        varying vec2 vP; varying vec4 vShape; varying vec4 vTint;
        void main() {
          vP = vec2(position.x, -position.z); vShape = aShape; vTint = aTint;
          // Grow the quad, not the radius, when the wave would clip its edges.
          float extent = (aShape.x == 3.) ? max(1., 0.94 + aShape.z) : 1.;
          vP *= extent;
          vec4 mv = modelViewMatrix * instanceMatrix * vec4(position * extent, 1.0);
          gl_Position = projectionMatrix * mv;
        }`,
      // vShape: forma, progresso 0-1, meio-ângulo, proporção
      fragmentShader: `
        uniform float uTime;
        varying vec2 vP; varying vec4 vShape; varying vec4 vTint;
        void main() {
          float kind = vShape.x, u = vShape.y;
          float r = length(vP), a = 0.0;
          float rim = 0.0;
          vec3 tint = vTint.rgb;
          if (kind < 2.5) {
            float progress = r;
            if (kind < 1.5) {
              if (r > 1.0) discard;
              float ang = r < 0.0001 ? 0.0 : atan(vP.x, vP.y);
              rim = smoothstep(0.92, 0.985, r);
              if (kind > 0.5) {
                if (abs(ang) > vShape.z) discard;
                rim = max(rim, 1.0 - smoothstep(0.01, 0.06, (vShape.z - abs(ang)) * r));
              }
              // The inner dashes rotate; the boundary itself never moves.
              float dashes = step(0.15, cos(ang * 32.0 + uTime * 2.0));
              a = dashes * (1.0 - smoothstep(0.009, 0.026, abs(r - 0.865))) * 0.42;
            } else {
              vec2 q = vP * 0.5 + 0.5;
              float side = min(q.x, 1.0 - q.x) * vShape.w;
              float cap = min(q.y, 1.0 - q.y);
              rim = 1.0 - smoothstep(0.015, 0.12, min(side, cap * 6.));
              float chevron = abs(fract(q.y * 5.0 + abs(vP.x) * 0.45 - uTime * 1.5) - 0.5);
              a = (1.0 - smoothstep(0.02, 0.09, chevron)) * (1.0 - smoothstep(0.25, 0.65, abs(vP.x))) * 0.48;
              progress = q.y;
            }
            float front = 1.0 - smoothstep(0.01, 0.05, abs(progress - u));
            a += 0.18 + step(progress, u) * 0.21 + front * 0.34 + rim * 0.71;
            // A thin dark keyline keeps frost and light readable on snow.
            tint *= 1. - 0.80 * smoothstep(0.85, 1.0, rim);
          } else if (kind < 3.5) {
            float d = abs(r - u * 0.94);
            if (d > vShape.z) discard;
            a = 0.38 + 0.53 * (1.0 - smoothstep(0.0, vShape.z, d));
          } else {
            if (r > 1.0) discard;
            rim = smoothstep(0.90, 0.98, r);
            if (kind < 4.5) {
              float bub = sin(vP.x * 14.0 + uTime * 2.2 + vShape.z) * sin(vP.y * 13.0 - uTime * 1.8);
              a = 0.54 + rim * 0.42 + smoothstep(0.72, 0.95, bub) * 0.4;
            } else {
              // A sanctuary has a solid turquoise rim and a second gold ring.
              float inner = 1. - smoothstep(0.015, 0.045, abs(r - 0.77));
              tint = mix(vec3(0.015, 0.36 + 0.6 * rim, 0.30 + 0.5 * rim), tint, inner);
              a = 0.67 + 0.3 * (inner + rim);
            }
          }
          gl_FragColor = vec4(tint * (0.75 + a * 0.6), min(0.96, a) * vTint.a);
          #include <colorspace_fragment>
        }`,
    });
    this.marks = this.mesh(plane, this.markMat, MARKS, 10);

    const cone = new THREE.ConeGeometry(0.5, 1, 5).translate(0, 0.5, 0);
    this.spikes = this.mesh(cone, new THREE.MeshLambertMaterial({ flatShading: true }), SPIKES, 0);
    this.spikes.castShadow = true;
    this.spikes.customDepthMaterial = CROWD_SHADOW;
    for (let i = 0; i < SPIKES; i++) this.spikes.setColorAt(i, this.c.set(0xffffff));

    const tube = new THREE.CylinderGeometry(0.5, 0.5, 1, 14, 4, true).translate(0, 0.5, 0);
    // A luz morre antes da borda de cima: preto somado não aparece.
    const fade = new Float32Array(tube.attributes.position.count * 3);
    for (let i = 0; i < fade.length; i++) fade[i] = Math.pow(1 - tube.attributes.position.getY(Math.floor(i / 3)), 2.6) * 1.8;
    tube.setAttribute("color", new THREE.BufferAttribute(fade, 3));
    this.pillars = this.mesh(tube, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), PILLARS, 11);
    for (let i = 0; i < PILLARS; i++) this.pillars.setColorAt(i, this.c.set(0));

    const orb = new THREE.IcosahedronGeometry(0.5, 1);
    this.shots = this.mesh(orb, new THREE.MeshBasicMaterial(), SHOTS, 0);
    this.halos = this.mesh(orb, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }), SHOTS, 11);
    for (let i = 0; i < SHOTS; i++) {
      this.shots.setColorAt(i, this.c.set(0xffffff));
      this.halos.setColorAt(i, this.c.set(0xffffff));
    }
    this.shots.count = this.halos.count = 0;

    this.wallMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color() }, uA: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime, uA; uniform vec3 uColor; varying vec2 vUv;
        void main() {
          float x = vUv.x * 6.2832;
          float w = sin(x * 9.0 + uTime * 0.7 + sin(vUv.y * 9.0 - uTime * 1.6)) * 0.5 + 0.5;
          float v = sin(x * 23.0 - uTime * 0.9 + vUv.y * 7.0) * 0.5 + 0.5;
          float h = vUv.y - 1.5 / 9.0;
          float ray = pow(max(0., cos(x * 36.)), 22.) * (1. - smoothstep(0., 0.53, h));
          float seal = 1. - smoothstep(0.004, 0.013, abs(h - 0.024));
          vec2 cell = vec2(fract(vUv.x * 36.) - 0.5, (h - 0.16) * 4.8);
          float gem = 1. - smoothstep(0.0, 0.045, abs(dot(abs(cell), vec2(1.)) - 0.19));
          float a = pow(1.0 - vUv.y, 1.8) * (0.20 + 0.4 * w * v + 0.2 * w);
          float glow = 0.52 * ray + 0.73 * seal + 0.74 * gem;
          gl_FragColor = vec4(uColor * (0.8 + w * 0.5) + glow * 0.36, min(0.92, a + glow) * uA);
          #include <colorspace_fragment>
        }`,
    });
    this.wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 108, 1, true).translate(0, 0.5, 0), this.wallMat);
    this.wall.visible = false;
    this.wall.renderOrder = 10;
    scene.add(this.wall);
  }

  private mesh(g: THREE.BufferGeometry, mat: THREE.Material, n: number, order: number) {
    const it = new THREE.InstancedMesh(g, mat, n);
    it.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    it.frustumCulled = false;
    it.count = 0;
    it.renderOrder = order;
    this.scene.add(it);
    return it;
  }

  /** Liga e desliga uma peça invisível de cada tipo, para o ensaio da abertura. */
  rehearse(on: boolean) {
    this.boss.rehearse(on);
    for (const it of [this.marks, this.spikes, this.pillars, this.shots, this.halos]) {
      if (on) it.setMatrixAt(0, ZERO);
      it.count = on ? 1 : 0;
      it.instanceMatrix.needsUpdate = true;
    }
    this.wallMat.uniforms.uA.value = 0;
    this.wall.visible = on;
  }

  /** Ao trocar de arena, as colunas e espinhos da luta anterior não podem
   * encobrir o próximo adversário, mesmo ao voltar ao mesmo covil. */
  reset() {
    this.begin();
    this.boss.reset();
    this.show?.clear();
    this.spikeList.fill(null);
    this.pillarList.fill(null);
    this.spikes.count = this.pillars.count = this.shots.count = this.halos.count = this.marks.count = 0;
    this.arena(0);
    this.bursts.clear();
  }

  begin() {
    this.boss.begin();
    this.markN = 0;
    this.shotN = 0;
  }

  /** `sx` meia largura, `sz` meio comprimento, em blocos. */
  mark(kind: Mark, x: number, y: number, z: number, yaw: number, sx: number, sz: number, u: number, angle: number, color: number, alpha: number) {
    if (this.markN >= MARKS || alpha <= 0) return;
    const i = this.markN++;
    this.q.setFromAxisAngle(UP, yaw);
    this.marks.setMatrixAt(i, this.m.compose(this.p.set(x, y + 0.07 + i * 0.0006, z), this.q, this.s.set(sx, 1, sz)));
    this.shape.setXYZW(i, kind, u, angle, sx * 2);
    this.c.set(color);
    this.tint.setXYZW(i, this.c.r, this.c.g, this.c.b, alpha);
  }

  shot(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, color: number, t: number) {
    if (this.shotN >= SHOTS) return;
    const i = this.shotN++;
    const len = Math.hypot(vx, vy, vz) || 1;
    this.q.setFromUnitVectors(UP, this.p.set(vx / len, vy / len, vz / len));
    const beat = 1 + Math.sin(t * 22 + i) * 0.12;
    const long = 1 + Math.min(1.6, len * 0.11);
    this.c.set(color);
    this.halos.setColorAt(i, this.c);
    this.halos.setMatrixAt(i, this.m.compose(this.p.set(x, y, z), this.q, this.s.set(size * 2 * beat, size * 2 * long, size * 2 * beat)));
    this.c.lerp(WHITE, 0.55);
    this.shots.setColorAt(i, this.c);
    this.shots.setMatrixAt(i, this.m.compose(this.p, this.q, this.s.set(size, size * long, size)));
  }

  /** Espinhos que rompem o chão num círculo. */
  erupt(x: number, y: number, z: number, r: number, color: number, tall: number) {
    const n = Math.min(9, 3 + Math.round(r * 2));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + x * 3.1;
      const d = i === 0 ? 0 : r * (0.35 + ((i * 37) % 10) * 0.055);
      const lean = d > 0 ? 0.35 : 0;
      const id = this.spikeAt;
      this.spikeAt = (this.spikeAt + 1) % SPIKES;
      this.spikeList[id] = {
        x: x + Math.sin(a) * d, y, z: z + Math.cos(a) * d,
        rx: Math.cos(a) * lean, rz: -Math.sin(a) * lean,
        h: tall * (i === 0 ? 1.2 : 0.6 + ((i * 53) % 10) * 0.05), w: 0.34 + r * 0.14, t: 0, hold: 0.35 + ((i * 17) % 10) * 0.02,
      };
      this.spikes.setColorAt(id, this.c.set(color).multiplyScalar(0.75 + ((i * 29) % 10) * 0.05));
    }
    if (this.spikes.instanceColor) this.spikes.instanceColor.needsUpdate = true;
  }

  pillar(x: number, y: number, z: number, w: number, h: number, color: number, life: number, dir?: THREE.Vector3) {
    const id = this.pillarAt;
    this.pillarAt = (this.pillarAt + 1) % PILLARS;
    const q = new THREE.Quaternion();
    if (dir) q.setFromUnitVectors(UP, dir);
    this.pillarList[id] = { t: 0, full: life, m: new THREE.Matrix4(), w, h, x, y, z, q };
    this.pillars.setColorAt(id, this.c.set(color));
    if (this.pillars.instanceColor) this.pillars.instanceColor.needsUpdate = true;
  }

  arena(on: number, x = 0, y = 0, z = 0, r = 1, color = 0xffffff) {
    const u = this.wallMat.uniforms;
    u.uA.value = on;
    this.wall.visible = on > 0.01;
    if (!this.wall.visible || arguments.length === 1) return;
    this.wall.position.set(x, y - 1.5, z);
    this.wall.scale.set(r, 9, r);
    (u.uColor.value as THREE.Color).set(color);
  }

  end(dt: number, t: number) {
    this.boss.end(dt, t);
    this.markMat.uniforms.uTime.value = t;
    this.wallMat.uniforms.uTime.value = t;
    this.marks.count = this.markN;
    if (this.markN) {
      this.marks.instanceMatrix.needsUpdate = true;
      this.shape.needsUpdate = true;
      this.tint.needsUpdate = true;
    }
    this.shots.count = this.halos.count = this.shotN;
    if (this.shotN) {
      for (const it of [this.shots, this.halos]) {
        it.instanceMatrix.needsUpdate = true;
        if (it.instanceColor) it.instanceColor.needsUpdate = true;
      }
    }

    let any = 0;
    for (let i = 0; i < SPIKES; i++) {
      const s = this.spikeList[i];
      if (!s) {
        this.spikes.setMatrixAt(i, ZERO);
        continue;
      }
      any = i + 1;
      s.t += dt;
      const up = Math.min(1, s.t / 0.09);
      const down = Math.max(0, (s.t - s.hold) / 0.3);
      if (down >= 1) this.spikeList[i] = null;
      const k = up * (1 - down * down);
      this.q.setFromEuler(this.e.set(s.rx, i, s.rz));
      this.spikes.setMatrixAt(i, k <= 0 ? ZERO : this.m.compose(this.p.set(s.x, s.y - 0.15, s.z), this.q, this.s.set(s.w, s.h * k + 0.01, s.w)));
    }
    this.spikes.count = any;
    if (any) this.spikes.instanceMatrix.needsUpdate = true;

    any = 0;
    for (let i = 0; i < PILLARS; i++) {
      const s = this.pillarList[i];
      if (!s) {
        this.pillars.setMatrixAt(i, ZERO);
        continue;
      }
      any = i + 1;
      s.t += dt;
      const u = s.t / s.full;
      if (u >= 1) this.pillarList[i] = null;
      const w = s.w * Math.min(1, u * 9) * (1 - Math.max(0, u - 0.5) * 2) ** 0.7;
      this.pillars.setMatrixAt(i, u >= 1 ? ZERO : this.m.compose(this.p.set(s.x, s.y, s.z), s.q, this.s.set(Math.max(0.01, w), s.h, Math.max(0.01, w))));
    }
    this.pillars.count = any;
    if (any) this.pillars.instanceMatrix.needsUpdate = true;
    this.bursts.update(dt);
  }

  dispose() {
    this.boss.dispose();
    this.show?.dispose();
    this.bursts.dispose();
    for (const it of [this.marks, this.spikes, this.pillars, this.shots, this.halos, this.wall]) {
      it.removeFromParent();
      it.geometry.dispose();
      (it.material as THREE.Material).dispose();
      if (it instanceof THREE.InstancedMesh) it.dispose();
    }
  }
}

const WHITE = new THREE.Color(1, 1, 1);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
