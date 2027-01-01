import * as THREE from "three";
import { STORM_ULTIMATE, STORM_HALF_HEIGHT, type Point, type Tempest } from "./tempest";

const limit = 2200;
const cyan = new THREE.Color(0x36eaff),
  white = new THREE.Color(0xe8faff);
const purple = new THREE.Color(0x7265ff),
  amber = new THREE.Color(0xff793c);
const ruby = new THREE.Color(0xff2857);
const v = () => new THREE.Vector3();
const tau = Math.PI * 2;

/** Um único lote de fitas orientadas à câmera para o ataque, os sinais e o impacto.
 * A mesma marca usada na colisão em 3D define o diâmetro da esfera de aviso. */
export class TempestFX {
  private readonly positions = new THREE.BufferAttribute(new Float32Array(limit * 12), 3).setUsage(
    THREE.DynamicDrawUsage,
  );
  private readonly colors = new THREE.BufferAttribute(new Float32Array(limit * 12), 3).setUsage(
    THREE.DynamicDrawUsage,
  );
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly a = v();
  private readonly b = v();
  private readonly normal = v();
  private readonly delta = v();
  private readonly camera = v();
  private readonly mid = v();
  private readonly l = v();
  private readonly r = v();
  private readonly branch = v();
  private count = 0;
  private lite = false;
  private now = 0;
  constructor(scene: THREE.Scene) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", this.positions);
    g.setAttribute("color", this.colors);
    const idx = new Uint16Array(limit * 6);
    for (let i = 0; i < limit; i++) {
      const n = i * 4;
      idx.set([n, n + 1, n + 2, n + 2, n + 1, n + 3], i * 6);
    }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      toneMapped: false,
      fog: false,
    });
    m.forceSinglePass = true;
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.renderOrder = 13;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  private line(a: Point, b: Point, w: number, color: THREE.Color, strength: number) {
    if (this.count >= limit) return;
    const d = this.delta.subVectors(b, a);
    const n = this.normal.subVectors(this.camera, a).cross(d).normalize().multiplyScalar(w);
    const i = this.count++ * 4;
    this.positions.setXYZ(i, a.x - n.x, a.y - n.y, a.z - n.z);
    this.positions.setXYZ(i + 1, a.x + n.x, a.y + n.y, a.z + n.z);
    this.positions.setXYZ(i + 2, b.x - n.x, b.y - n.y, b.z - n.z);
    this.positions.setXYZ(i + 3, b.x + n.x, b.y + n.y, b.z + n.z);
    for (let k = 0; k < 4; k++)
      this.colors.setXYZ(i + k, color.r * strength, color.g * strength, color.b * strength);
  }
  private ring(
    p: Point,
    r: number,
    plane: number,
    color: THREE.Color,
    power: number,
    width: number,
  ) {
    const sides = this.lite ? 18 : 32;
    for (let i = 0; i <= sides; i++) {
      const a = (tau * i) / sides,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      this.b.set(
        p.x + (plane === 2 ? 0 : x),
        p.y + (plane === 0 ? 0 : plane === 1 ? z : x),
        p.z + (plane === 1 ? 0 : z),
      );
      if (i > 0) this.line(this.a, this.b, width, color, power);
      this.a.copy(this.b);
    }
  }
  private lightning(
    from: Point,
    to: Point,
    w: number,
    color: THREE.Color,
    intensity: number,
    salt: number,
    steady: boolean,
  ) {
    const steps = this.lite ? 11 : 21;
    const freq = (steady ? 2 : Math.floor(this.now * 19)) + salt * 9;
    const scale = Math.min(1.6, this.l.copy(from).distanceTo(to) * 0.032) * (steady ? 0.35 : 1);
    for (let i = 1; i <= steps; i++) {
      const u = i / steps,
        noise = freq + i * 71.27,
        s = Math.sin(Math.PI * u) * scale;
      this.r.copy(from).lerp(to, u);
      this.r.x += Math.sin(noise * 8.91) * s;
      this.r.y += Math.cos(noise * 4.72) * s;
      this.r.z += Math.sin(noise * 2.5) * s;
      this.line(this.l, this.r, w * 3.2, color, 0.19 * intensity);
      this.line(this.l, this.r, w * 1.65, color, 0.57 * intensity);
      this.line(this.l, this.r, w * 0.51, white, 1.4 * intensity);
      if (!this.lite && i % 5 === 3) {
        this.branch.set(this.r.x + Math.cos(noise) * s * 3, this.r.y - s * 0.7, this.r.z + s * 2);
        this.line(this.l, this.branch, w * 0.43, color, 0.9 * intensity);
        this.mid.copy(this.branch).lerp(to, 0.085);
        this.mid.x += s * 0.7;
        this.line(this.branch, this.mid, w * 0.28, white, 0.6 * intensity);
      }
      this.l.copy(this.r);
    }
  }
  update(cam: THREE.PerspectiveCamera, s: Tempest, t: number, low: boolean, steady: boolean) {
    this.lite = low;
    this.now = t;
    this.count = 0;
    this.camera.copy(cam.position);
    const attack = s.spell;
    const red = s.blood > 0.1 ? ruby : amber;
    if (attack && s.head) {
      const mouth = s.mouth;
      const c = s.charge;
      this.ring(mouth, 0.5 + 1.4 * c, 1, cyan, 0.91, 0.12);
      this.ring(mouth, 0.5 + 1.4 * c, 0, white, 0.74, 0.07);
      for (const m of attack.marks) {
        if (attack.name === STORM_ULTIMATE) {
          // As duas bordas âmbar são os limites exatos de altura do golpe.
          // A espiral azul afunila até o plano central no instante do corte.
          const beams = low ? 3 : 5;
          for (const side of [-1, 1]) {
            const y = m.y + side * STORM_HALF_HEIGHT;
            this.ring({ ...m, y }, attack.radius, 0, red, 0.92, 0.23);
            this.ring({ ...m, y }, attack.radius * (1 - c), 0, white, 0.7, 0.094);
            for (let i = 0; i < beams; i++) {
              const a = side * (tau * i / beams + c * 2.9);
              const p = { x: m.x + Math.cos(a) * attack.radius, y, z: m.z + Math.sin(a) * attack.radius };
              this.lightning(p, { x: m.x, y: m.y + (y - m.y) * (1 - c), z: m.z },
                0.09 + c * 0.12, side > 0 ? cyan : purple, steady ? 0.45 : 0.87, i + 3, steady);
            }
          }
          continue;
        }
        for (let plane = 0; plane < 3; plane++)
          this.ring(m, attack.radius, plane, red, 0.71 + c * 0.24, 0.057);
        this.ring(m, attack.radius * (1 - c), 0, white, 0.85, 0.043);
        if (attack.name === "Sopro do trovão") {
          this.line(mouth, m, 0.075, red, 0.95);
          this.mid.copy(mouth).lerp(m, 0.5);
          this.ring(this.mid, attack.radius, 1, red, 0.65, 0.06);
        } else this.line(m, { ...m, y: m.y + 37 }, 0.06, red, 0.54 + c * 0.33);
      }
      if (c > 0.18) {
        for (let i = 0; i < (low ? 1 : 3); i++) {
          const a = t * 3 + i * 2.1;
          this.lightning(
            {
              x: mouth.x + Math.cos(a) * 4,
              y: mouth.y + Math.sin(a) * 4,
              z: mouth.z + Math.sin(a * 2) * 3,
            },
            mouth,
            0.07,
            cyan,
            c,
            i,
            steady,
          );
        }
      }
    }
    let k = 0;
    for (const arc of s.arcs) {
      const dying = arc.kind === "death",
        hero = arc.kind === "hero",
        f = arc.life / arc.max;
      const color = hero ? cyan : dying ? white : s.blood > 0.1 ? ruby : purple;
      this.lightning(
        arc.from,
        arc.to,
        hero ? 0.089 : dying ? 0.16 : 0.22,
        color,
        Math.sqrt(f) * (steady ? 0.62 : 1),
        k++,
        steady,
      );
      const center = dying ? arc.from : arc.to;
      const r = (hero ? 1.5 : dying ? 5 : 6) * (1 - f) + 0.15;
      this.ring(center, r, 0, color, f, 0.1);
      if (!low) this.ring(center, r, 1, white, f * 0.8, 0.065);
    }
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    this.mesh.geometry.setDrawRange(0, this.count * 6);
    for (const attr of [this.positions, this.colors]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, this.count * 12);
      attr.needsUpdate = true;
    }
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
