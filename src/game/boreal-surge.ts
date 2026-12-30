import * as THREE from "three";
import { SURFACE } from "./water";
import type { BorealWarning } from "./boreal-hit";

const TAU = Math.PI * 2;
const { sin, cos, min, max } = Math;
const { smoothstep } = THREE.MathUtils;
const capacity = 1536;
type Point = { x: number; y: number; z: number };
export type Crest = {
  x: number;
  z: number;
  power: number;
  age: number;
  duration: number;
  radius: number;
  kind: BorealWarning["kind"] | "death" | "wake";
};

// Ruído periódico em duas escalas. Os mipmaps mantêm o spray fino estável
// quando a coluna de água ocupa só alguns pixels no horizonte.
function turbulence() {
  const n = 128;
  const data = new Uint8Array(n * n * 4);
  let seed = 7291;
  const noise = Float32Array.from({ length: n * n }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  function sample(x: number, y: number, period: number) {
    x *= period / n;
    y *= period / n;
    const a = Math.floor(x),
      b = Math.floor(y);
    const c = (a + 1) % period,
      d = (b + 1) % period;
    const i = smoothstep(x - a, 0, 1),
      j = smoothstep(y - b, 0, 1);
    return (
      (noise[b * n + a] * (1 - i) + noise[b * n + c] * i) * (1 - j) +
      (noise[d * n + a] * (1 - i) + noise[d * n + c] * i) * j
    );
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const grit = sample(x, y, 32) * 0.53 + sample(x, y, 64) * 0.27 + noise[i] * 0.2;
      const cloud =
        sample(x, y, 4) * 0.44 + sample(x, y, 8) * 0.26 + sample(x, y, 16) * 0.17 + grit * 0.13;
      data[i * 4] = cloud * 255;
      data[i * 4 + 1] = grit * 255;
      data[i * 4 + 2] = noise[i] * 255;
      data[i * 4 + 3] = 255;
    }
  const map = new THREE.DataTexture(data, n, n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

function attr() {
  return new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(
    THREE.DynamicDrawUsage,
  );
}

/** Uma única chamada para as cristas curvas, a névoa e a água escorrida.
 * A base e a ponta de cada leque são pontos do mundo. Só sua largura
 * acompanha a câmera. A crista inteira se projeta sobre o plano do lago. */
export class BorealSurge {
  private readonly source = attr();
  private readonly delta = attr();
  private readonly shape = attr();
  private readonly map = turbulence();
  private readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private count = 0;
  private time = 0;
  private low = false;
  private dive = false;
  private scale = 1;

  constructor(scene: THREE.Scene) {
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3),
    );
    g.setAttribute("aSource", this.source);
    g.setAttribute("aDelta", this.delta);
    g.setAttribute("aShape", this.shape);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uNoise: { value: this.map }, uTime: { value: 0 }, uDive: { value: 0 } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      vertexShader: /* glsl */ `
        attribute vec4 aSource, aDelta, aShape;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vShape;
        void main() {
          float t=position.y, seed=aDelta.w, mode=aShape.x;
          vec3 p=aSource.xyz;
          if(mode<.5) {
            // Crista em forma de leque. Vértices compartilhados entre setores.
            float a=aShape.y + position.x * aShape.z;
            float chop=.58+.24*sin(a*9.+uTime*3.+seed)+.18*cos(a*17.-uTime*4.);
            float r=aDelta.x + chop*.87 + (t-1.)*aDelta.z;
            p.xz+=vec2(cos(a),sin(a))*r;
            p.y+=aDelta.y*chop*t;
            vUv=vec2(a*1.90986,t);
          } else {
            // O sopro abre ao subir. Os veios que escorrem da pele se desfazem na ponta.
            float w=mode<1.5?.42+t:(mode<2.5?1.:.72+t*.46);
            vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
            p+=aDelta.xyz*t + right*(position.x*aShape.y*w);
            vUv=position.xy;
          }
          vec4 q=viewMatrix*vec4(p,1.);
          float fade=smoothstep(1.8,7.,-q.z)*(1.-smoothstep(94.,171.,-q.z));
          vShape=vec3(mode,seed,aSource.w*fade);
          gl_Position=projectionMatrix*q;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uNoise;
        uniform float uTime,uDive;
        varying vec2 vUv;
        varying vec3 vShape;
        void main(){
          float t=vUv.y, mode=vShape.x;
          vec2 uv=vUv+vShape.y;
          vec3 c;
          float alpha;
          if(mode<.5){
            vec3 f=texture2D(uNoise,uv*vec2(.5,.53)+vec2(.02,-.55)*uTime).rgb;
            float foam=smoothstep(.71,1.13,t*.63+f.x*.48+f.y*.32);
            c=mix(vec3(.016,.11,.19),vec3(.7,.94,1.),foam);
            alpha=smoothstep(0.,.39,t)*(.4+foam*.59)*(1.-smoothstep(.79,1.,t));
          } else {
            bool mist=mode>1.5 && mode<2.5;
            bool stream=mode>2.5;
            vec2 speed=vec2(.015,stream?-.78:(mist?-.19:-.54))*uTime;
            vec3 f=texture2D(uNoise,uv*vec2(stream?1.23:.47,.48)+speed).rgb;
            vec3 g=texture2D(uNoise,uv*vec2(.78,stream?.11:.67)+speed.yx*.54).rgb;
            float x=vUv.x + (g.x-.5)*.36;
            float edge=1.-x*x-pow(abs(t*2.-1.),mist?2.:3.);
            float crest=(f.x+g.x)*.44+f.y*.25;
            float cloud=smoothstep(.53,1.32,edge*.66+crest);
            float grains=smoothstep(.51,.81,f.y)*smoothstep(.0,.42,edge);
            if(stream){
              cloud*=smoothstep(.31,.75,g.y*.58+f.x*.42);
            }
            alpha=(mist?cloud*.57:cloud*.71+grains*.56)*smoothstep(-.05,.18,edge);
            float spec=smoothstep(.35,.78,f.y*.44+g.x*.56);
            c=mix(vec3(.12,.37,.54),vec3(.89,.99,1.),spec);
          }
          c=mix(c,c.b*vec3(.08,.48,.93)+vec3(.05,.0,.07),uDive);
          if(mode>3.5) c=mix(vec3(.18,.038,.67),vec3(.22,.9,1.),c.r);
          gl_FragColor=vec4(c,clamp(alpha*vShape.z,0.,1.));
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  begin(time: number, low: boolean, dive: boolean, steady: boolean) {
    this.count = 0;
    this.time = time * (steady ? 0.57 : 1);
    this.low = low;
    this.dive = dive;
    this.scale = (dive ? -1 : 1) * (steady ? 0.66 : 1);
    this.mesh.material.uniforms.uTime.value = this.time;
    this.mesh.material.uniforms.uDive.value = dive ? 1 : 0;
  }

  private patch(
    mode: number,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    width: number,
    alpha: number,
    seed: number,
    arc = 0,
  ) {
    if (alpha < 0.01 || this.count >= capacity) return;
    const i = this.count++;
    this.source.setXYZW(i, x, y, z, alpha);
    this.delta.setXYZW(i, dx, dy, dz, seed);
    this.shape.setXYZW(i, mode, width, arc, 0);
  }

  private edge(x: number, z: number, r: number, h: number, a: number) {
    const n = this.low ? 28 : 56;
    for (let i = 0; i < n; i++) {
      this.patch(
        0,
        x,
        SURFACE + 0.08,
        z,
        r,
        h * this.scale,
        min(r * 0.85, h * 2.2),
        (TAU * (i + 0.5)) / n,
        a,
        0.37,
        Math.PI / n,
      );
    }
  }

  /** Os jatos permanecem no ponto de impacto mesmo após a passagem da cauda. */
  burst(c: Crest) {
    const { x, z, kind, power } = c;
    const u = c.age / c.duration;
    const t = 1 - (1 - u) ** 2;
    const wake = kind === "wake",
      funnel = kind === "vortex";
    const r = funnel ? c.radius * (1 - t) + 0.2 : (wake ? 5 : 1) + c.radius * t;
    const a = 1 - u;
    this.edge(x, z, r, (wake ? 1.85 : 4.4) * power * a, a * 0.95);
    const n = (wake ? 16 : 72) / (this.low ? 2 : 1);
    for (let i = 0; i < n; i++) {
      const angle = i * 2.39996;
      const k = 0.5 + 0.5 * sin(i * 117.2);
      const life = c.duration * (0.58 + 0.42 * k);
      const v = c.age / life;
      if (v >= 1) continue;
      const dx = cos(angle),
        dz = sin(angle);
      const radius =
        funnel || kind === "wave" ? r : (wake ? 4 : 1) + power * (2 + v * (6 + 6 * cos(i * 0.71)));
      const lift = (kind === "bite" ? 8.8 : 12.5) * c.age * (life - c.age) * power * this.scale;
      const spread = (funnel ? -1 : 1) * v * (2 + 2 * k);
      this.patch(
        1,
        x + radius * dx,
        SURFACE,
        z + radius * dz,
        dx * spread,
        lift,
        dz * spread,
        1.12 + 1.05 * k,
        (1 - v * v) * (kind === "bite" ? 0.59 : 0.88),
        i * 0.67,
      );
    }
  }

  contact(x: number, z: number, width: number) {
    this.edge(x, z, width + 1.55, 2.52, 0.91);
    const n = this.low ? 18 : 36;
    for (let i = 0; i < n; i++) {
      const phase = this.time * (0.67 + 0.24 * sin(i * 8.1)) + i * 0.618;
      const progress = phase - Math.floor(phase);
      const angle = i * 2.39996;
      const dx = cos(angle),
        dz = sin(angle);
      const reach = width * 0.83 + 2.5 * progress;
      const peak = 4 * progress * (1 - progress);
      const height = (2.9 + 2.14 * sin(7.8 * i)) * peak;
      const px = x + dx * reach,
        pz = z + dz * reach;
      this.patch(
        1,
        px,
        SURFACE,
        pz,
        dx * 2.3,
        height * this.scale,
        dz * 2.3,
        1.51,
        peak * 0.89,
        angle,
      );
      this.patch(
        2,
        px,
        SURFACE,
        pz,
        dx * 4 + progress * 2,
        (4 + height) * this.scale,
        dz * 4,
        3.8,
        peak * 0.58,
        angle + 0.31,
      );
    }
  }

  /** Corrente de bolhas ao longo do caminho real do vórtice. */
  current(i: number, x: number, y: number, z: number, nx: number, ny: number, nz: number) {
    if (!this.dive || (this.low && i % 2)) return;
    const a = 0.44 + 0.18 * sin(1.3 * i - this.time * 4);
    this.patch(4, x, y, z, (nx - x) * 1.65, ny - y - 1, (nz - z) * 1.65, 1.88, a, i * 0.327);
  }

  /** A pele recém-emersa libera lâminas de água. Elas se afinam e quebram
   * em gotículas. No mergulho, uma trilha de microbolhas se desprende e sobe. */
  runoff(j: Point, p: Point, index: number, width: number, wet: number) {
    const height = (j.y - SURFACE) * (this.dive ? -1 : 1);
    if (height < 1 || (this.low && index % 2)) return;
    const heading = Math.atan2(j.z - p.z, j.x - p.x);
    const dx = -sin(heading),
      dz = cos(heading);
    const n = this.low ? 2 : 4;
    for (let i = 0; i < n; i++) {
      const seed = index * 1.9313 + i * 0.731;
      const phase = this.time * (0.64 + 0.21 * cos(seed * 9.1)) + seed;
      const t = phase - Math.floor(phase);
      const fade = 4 * t * (1 - t);
      const r = width * (i % 2 ? 1 : -1) * (0.94 + 0.27 * t + 0.06 * cos(seed * 37.1));
      const fall = min(height, (7 + 8 * wet) * (t * t + 0.09));
      const x = j.x + dx * r,
        z = j.z + dz * r,
        y = j.y - fall * this.scale;
      const alpha = (0.27 + wet * 0.71) * fade;
      const span = min(max(0, height - fall), (5.5 + wet * 7) * (0.4 + t));
      this.patch(
        3,
        x,
        y,
        z,
        dx * r * 0.12,
        -span * this.scale,
        dz * r * 0.12,
        0.76 + 0.58 * wet,
        alpha,
        seed,
      );
      if (wet > 0.1)
        this.patch(2, x, y, z, 0.7, -span * this.scale, 0.4, 2.42, alpha * 0.48, seed + 0.7);
    }
  }

  flush() {
    this.mesh.visible = this.count > 0;
    this.mesh.geometry.instanceCount = this.count;
    if (!this.count) return;
    for (const a of [this.source, this.delta, this.shape]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.count * a.itemSize);
      a.needsUpdate = true;
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.map.dispose();
  }
}
