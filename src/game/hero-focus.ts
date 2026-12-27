import * as THREE from "three";
import type { ClassId } from "./classes";
import { Sculpt, type Surf } from "./sculpt";

type Motion =
  "ash" | "ice" | "bolt" | "wisp" | "blood" | "sun" | "clock" | "rune" | "bubble" | "leaf";
type Source = [Motion, number, number, number, boolean?];
// Pivô no eixo longitudinal de cada arma, em metros. O orbe e o livro
// têm coordenadas locais próprias e acompanham a palma da mão esquerda.
const source: Partial<Record<ClassId, Source>> = {
  cavaleiroMorte: ["rune", 0.4, 0.28, 0x76e8ff],
  piromante: ["ash", 0.837, 0.078, 0xff7b20],
  criomante: ["ice", 0.8, 0.105, 0x91dcff],
  eletromante: ["bolt", 0.858, 0.098, 0xcab6ff],
  arcanista: ["wisp", 0.44, 0.052, 0xd59bff],
  necromante: ["wisp", 0.83, 0.081, 0x4efeb3],
  bruxo: ["rune", 0.29, 0.197, 0x78eca1],
  hemomante: ["blood", 0, 0.09, 0xff243d, true],
  druida: ["leaf", 0.8, 0.107, 0xc0ff62],
  xama: ["wisp", 0.63, 0.093, 0x91e3d9],
  sacerdote: ["sun", 0.601, 0.126, 0xffd66b],
  bardo: ["wisp", 0.13, 0.055, 0xfacc85, true],
  ceifador: ["wisp", 1.023, 0.065, 0xb8ffe4],
  runico: ["rune", 0.416, 0.254, 0x80dcff],
  alquimista: ["bubble", -0.06, 0.045, 0xd2fc5e],
  cronomante: ["clock", 0.835, 0.139, 0xffcf74],
};

const brass: Surf = [0.21, 0.57, 0.11, 1],
  light: Surf = [0.3, 0.14, 1.5, 0];
function movingPart(mode: Motion, color: number) {
  const s = new Sculpt();
  if (mode === "clock") {
    // Meridiano móvel e contrapesos do astrolábio.
    s.ring([0, 0, 0], [0.12, 0.12, 0.026], 0xdca353, brass);
    for (const d of [-1, 1]) {
      s.ball([d * 0.12, 0, 0], 0.014, 0xc78240, brass);
      s.box([0, 0.12 * d, 0], [0.009, 0.023, 0.013], 0xfbc678, brass);
    }
  } else if (mode === "ice") {
    for (let j = 0; j < 5; j++) {
      const a = (j * 6.283) / 5;
      s.crystal(
        [0.093 * Math.cos(a), 0.045 * Math.sin(a * 2), 0.093 * Math.sin(a)],
        0.009,
        0.035,
        j % 2 ? 0xa4c3df : color,
        light,
        0,
        [0.5 * Math.sin(a), 0, -0.5 * Math.cos(a)],
      );
    }
  } else if (mode === "leaf" || mode === "blood") {
    for (let i = 0; i < 5; i++) {
      const a = (i * 6.283) / 5,
        leaf = mode === "leaf";
      const r = leaf ? 0.104 : 0.092;
      s.ball(
        [r * Math.sin(a), 0.048 * Math.sin(2 * a), r * Math.cos(a)],
        leaf ? [0.005, 0.009, 0.022] : [0.007, 0.012, 0.007],
        leaf ? (i % 2 ? 0x6ea039 : 0xbec65d) : 0xc50f25,
        [0.29, 0.14, 0.23, 0],
        0,
        [0.35, a, 0.47],
      );
    }
  } else if (mode === "ash") {
    for (const d of [-1, 1])
      s.tube(
        [
          [0.019 * d, -0.05, 0],
          [0.045 * d, 0.014, 0.009],
          [0.019 * d, 0.074, 0.014],
          [0.043 * d, 0.119, 0.007],
        ],
        [0.018, 0.012, 0.006, 0.0003],
        d < 0 ? 0xff650a : 0xffb22d,
        light,
        0,
        { segs: 7, steps: 3 },
      );
  } else return;
  return s.build(false);
}

export class HeroFocus {
  private readonly pivot = new THREE.Group();
  private part?: THREE.Mesh;
  private points?: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private spec?: Source;

  constructor(id: ClassId, material: THREE.Material, right: THREE.Object3D, left?: THREE.Object3D) {
    const spec = (this.spec = source[id]);
    if (!spec) return;
    const [mode, y, , color, off] = spec;
    this.pivot.name = "Foco • " + id;
    this.pivot.position.y = y;
    (off && left ? left : right).add(this.pivot);
    const geo = movingPart(mode, color);
    if (geo) {
      this.part = new THREE.Mesh(geo, material);
      this.pivot.add(this.part);
    }
    // No exportador de malhas, só o componente físico é gravado.
    if (typeof window === "undefined") return;
    const count = mode === "bolt" ? 48 : mode === "ash" ? 30 : 16;
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage),
    );
    g.setAttribute(
      "strength",
      new THREE.BufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage),
    );
    this.points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: { tint: { value: new THREE.Color(color) } },
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        vertexShader: `attribute float strength;
      varying float energy;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        energy=strength;
        gl_PointSize=clamp((9.+11.*strength)*projectionMatrix[1][1]/max(.25,-p.z),1.,32.);
      }`,
        fragmentShader: `uniform vec3 tint;
      varying float energy;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float falloff=max(0.,1.-r);
        gl_FragColor=vec4(tint,energy*falloff*falloff);
        #include <colorspace_fragment>
      }`,
      }),
    );
    this.points.frustumCulled = false;
    this.pivot.add(this.points);
  }

  step(t: number, boost: number, on: boolean) {
    this.pivot.visible = on;
    if (!this.spec || !on) return;
    const [kind, , r] = this.spec;
    if (this.part) {
      this.part.rotation.y = t * (kind === "clock" ? 0.66 : kind === "ash" ? 3 : 1.25);
      if (kind === "ash") this.part.scale.y = 1 + 0.21 * Math.sin(t * 17) + 0.11 * Math.cos(t * 24);
      else this.part.rotation.z = 0.23 * Math.cos(t * 2);
    }
    if (!this.points) return;
    const p = this.points.geometry.getAttribute("position");
    const energy = this.points.geometry.getAttribute("strength");
    for (let i = 0; i < p.count; i++) {
      const u = (t * (kind === "ash" ? 1.42 : 0.47) + i * 0.618034) % 1;
      const a = t * 1.9 + i * 2.39996 + u * 2;
      const s = Math.sin(a),
        c = Math.cos(a);
      let x = r * c,
        y = r * (u - 0.5) * 2,
        z = r * s,
        k = Math.sin(Math.PI * u);
      if (kind === "bolt") {
        const side = i < 24 ? -1 : 1,
          v = (i % 24) / 23;
        x = 0.009 * Math.cos(11 * v + 32 * t) * Math.sin(v * Math.PI);
        y = 0.124 * v + 0.012 * Math.sin(v * 17 + Math.floor(t * 13)) * Math.sin(v * Math.PI);
        z = side * (0.098 * v + 0.018 * Math.sin(v * 22 + t * 43) * Math.sin(v * Math.PI));
        k = 0.65 + 0.28 * Math.sin(t * 46 + v * 4);
      } else if (kind === "rune") {
        x *= 0.042;
        z *= 0.075;
      } else if (kind === "sun" || kind === "clock") {
        x = 0.34 * r * c;
        z = 0.94 * r * c;
        y = s * r;
      } else if (kind === "ice") y *= -1;
      else if (kind === "ash") {
        x *= 1 - u;
        z *= 1 - u;
        y = 2.68 * r * u;
      } else if (kind === "bubble") {
        x *= 0.81;
        z *= 0.81;
        y *= 0.74;
      } else if (kind === "blood" || kind === "leaf") y *= 0.7;
      p.setXYZ(i, x, y, z);
      energy.setX(i, k * (0.78 + boost * 0.74));
    }
    p.needsUpdate = energy.needsUpdate = true;
  }

  dispose() {
    this.part?.geometry.dispose();
    this.points?.geometry.dispose();
    this.points?.material.dispose();
    this.pivot.removeFromParent();
  }
}
