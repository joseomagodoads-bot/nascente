import * as THREE from "three";

/** Aspecto da superfície: aspereza, metal, brilho próprio e desenho (PAT em races.ts). */
export type Surf = readonly [number, number, number, number];
export type Vec3 = [number, number, number];
/** Osso único, ou até quatro ossos com peso, por vértice. */
export type Weights = number | ((x: number, y: number, z: number) => [number, number][]);
export type Paint = number | ((x: number, y: number, z: number, out: THREE.Color) => void);

/** Anel de um corpo torneado: altura, raio x, raio z, centro x, centro z. */
export type Ring = [number, number, number, number?, number?];

const tmpC = new THREE.Color();
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();

export function mat4(pos: Vec3, rot: Vec3 = [0, 0, 0], scale: Vec3 | number = 1) {
  const s = typeof scale === "number" ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
  return new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), s);
}

const sphere = new THREE.SphereGeometry(1, 14, 10);
const lowSphere = new THREE.SphereGeometry(1, 8, 6);
const box = new THREE.BoxGeometry(1, 1, 1);
const cone = new THREE.ConeGeometry(1, 1, 10);
const crystal = new THREE.ConeGeometry(1, 1, 5).toNonIndexed();
crystal.computeVertexNormals();
const cyl = new THREE.CylinderGeometry(1, 1, 1, 14);
const torus = new THREE.TorusGeometry(1, 0.2, 7, 22);

/**
 * Junta muitas formas numa malha só. O herói inteiro vira uma chamada de
 * desenho com pele nas juntas, em vez de sessenta peças soltas.
 */
export class Sculpt {
  private pos: number[] = [];
  private norm: number[] = [];
  private col: number[] = [];
  private surf: number[] = [];
  private si: number[] = [];
  private sw: number[] = [];
  private idx: number[] = [];

  get size() {
    return this.pos.length / 3;
  }

  private vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, paint: Paint, surf: Surf, w: Weights) {
    this.pos.push(x, y, z);
    this.norm.push(nx, ny, nz);
    if (typeof paint === "number") tmpC.set(paint);
    else paint(x, y, z, tmpC);
    this.col.push(tmpC.r, tmpC.g, tmpC.b);
    this.surf.push(surf[0], surf[1], surf[2], surf[3]);
    if (typeof w === "number") {
      this.si.push(w, 0, 0, 0);
      this.sw.push(1, 0, 0, 0);
      return;
    }
    const list = w(x, y, z).filter((o) => o[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = list.reduce((s, o) => s + o[1], 0) || 1;
    for (let i = 0; i < 4; i++) {
      this.si.push(list[i]?.[0] ?? 0);
      this.sw.push((list[i]?.[1] ?? 0) / sum);
    }
  }

  add(geo: THREE.BufferGeometry, m: THREE.Matrix4, paint: Paint, surf: Surf, w: Weights = 0) {
    const p = geo.getAttribute("position");
    const n = geo.getAttribute("normal");
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const base = this.size;
    const v = new THREE.Vector3();
    const u = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      u.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
      this.vertex(v.x, v.y, v.z, u.x, u.y, u.z, paint, surf, w);
    }
    const flip = m.determinant() < 0;
    const count = geo.index ? geo.index.count : p.count;
    for (let i = 0; i < count; i += 3) {
      const a = geo.index ? geo.index.getX(i) : i;
      const b = geo.index ? geo.index.getX(i + 1) : i + 1;
      const c = geo.index ? geo.index.getX(i + 2) : i + 2;
      if (flip) this.idx.push(base + a, base + c, base + b);
      else this.idx.push(base + a, base + b, base + c);
    }
  }

  /** Malha pronta, com normal, cor e superfície dadas ponto a ponto. */
  raw(pos: number[], idx: number[], at: (v: number, out: { n: Vec3; c: THREE.Color; surf: Surf }) => void, off: Vec3 = [0, 0, 0]) {
    const base = this.size;
    const o: { n: Vec3; c: THREE.Color; surf: Surf } = { n: [0, 1, 0], c: new THREE.Color(), surf: [0.5, 0, 0, 0] };
    for (let i = 0; i < pos.length / 3; i++) {
      at(i, o);
      this.pos.push(pos[i * 3] + off[0], pos[i * 3 + 1] + off[1], pos[i * 3 + 2] + off[2]);
      this.norm.push(...o.n);
      this.col.push(o.c.r, o.c.g, o.c.b);
      this.surf.push(...o.surf);
      this.si.push(0, 0, 0, 0);
      this.sw.push(1, 0, 0, 0);
    }
    for (const i of idx) this.idx.push(base + i);
  }

  ball(pos: Vec3, r: Vec3 | number, paint: Paint, surf: Surf, w: Weights = 0, rot: Vec3 = [0, 0, 0], low = false) {
    this.add(low ? lowSphere : sphere, mat4(pos, rot, r), paint, surf, w);
  }
  box(pos: Vec3, size: Vec3, paint: Paint, surf: Surf, w: Weights = 0, rot: Vec3 = [0, 0, 0]) {
    this.add(box, mat4(pos, rot, size), paint, surf, w);
  }
  /** Cone com a base em `pos`, apontando para +y antes do giro. */
  cone(pos: Vec3, r: number, h: number, paint: Paint, surf: Surf, w: Weights = 0, rot: Vec3 = [0, 0, 0], flat = 1) {
    tmpM.compose(new THREE.Vector3(...pos), tmpQ.setFromEuler(tmpE.set(...rot)), new THREE.Vector3(1, 1, 1));
    this.add(cone, tmpM.clone().multiply(mat4([0, h / 2, 0], [0, 0, 0], [r, h, r * flat])), paint, surf, w);
  }
  crystal(pos: Vec3, r: number, h: number, paint: Paint, surf: Surf, w: Weights = 0, rot: Vec3 = [0, 0, 0]) {
    tmpM.compose(new THREE.Vector3(...pos), tmpQ.setFromEuler(tmpE.set(...rot)), new THREE.Vector3(1, 1, 1));
    this.add(crystal, tmpM.clone().multiply(mat4([0, h / 2, 0], [0, 0, 0], [r, h, r])), paint, surf, w);
  }
  cyl(pos: Vec3, r: number, h: number, paint: Paint, surf: Surf, w: Weights = 0, rot: Vec3 = [0, 0, 0], flat = 1) {
    this.add(cyl, mat4(pos, rot, [r, h, r * flat]), paint, surf, w);
  }
  ring(pos: Vec3, r: Vec3 | number, paint: Paint, surf: Surf, w: Weights = 0, rot: Vec3 = [0, 0, 0]) {
    this.add(torus, mat4(pos, rot, r), paint, surf, w);
  }

  /** Malha de linhas × colunas. `wrap` fecha a volta; as normais saem lisas e para fora. */
  grid(rows: number, cols: number, at: (r: number, c: number) => Vec3, wrap: boolean, paint: Paint, surf: Surf, w: Weights = 0, both = false) {
    const pts: number[] = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) pts.push(...at(r, c));
    const tris: number[] = [];
    const span = wrap ? cols : cols - 1;
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < span; c++) {
        const a = r * cols + c;
        const b = r * cols + ((c + 1) % cols);
        tris.push(a, a + cols, b, b, a + cols, b + cols);
      }
    }
    const n = new Float32Array(pts.length);
    let volume = 0;
    let mx = 0;
    let my = 0;
    let mz = 0;
    const count = pts.length / 3;
    for (let i = 0; i < count; i++) {
      mx += pts[i * 3] / count;
      my += pts[i * 3 + 1] / count;
      mz += pts[i * 3 + 2] / count;
    }
    for (let i = 0; i < tris.length; i += 3) {
      const [a, b, c] = [tris[i] * 3, tris[i + 1] * 3, tris[i + 2] * 3];
      const ux = pts[b] - pts[a];
      const uy = pts[b + 1] - pts[a + 1];
      const uz = pts[b + 2] - pts[a + 2];
      const vx = pts[c] - pts[a];
      const vy = pts[c + 1] - pts[a + 1];
      const vz = pts[c + 2] - pts[a + 2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      volume += nx * (pts[a] - mx) + ny * (pts[a + 1] - my) + nz * (pts[a + 2] - mz);
      for (const o of [a, b, c]) {
        n[o] += nx;
        n[o + 1] += ny;
        n[o + 2] += nz;
      }
    }
    const sides = both ? [1, -1] : [volume < 0 ? -1 : 1];
    for (const side of sides) {
      const base = this.size;
      for (let i = 0; i < pts.length; i += 3) {
        const l = (Math.hypot(n[i], n[i + 1], n[i + 2]) || 1) * side;
        this.vertex(pts[i], pts[i + 1], pts[i + 2], n[i] / l, n[i + 1] / l, n[i + 2] / l, paint, surf, w);
      }
      for (let i = 0; i < tris.length; i += 3) {
        if (side < 0) this.idx.push(base + tris[i], base + tris[i + 2], base + tris[i + 1]);
        else this.idx.push(base + tris[i], base + tris[i + 1], base + tris[i + 2]);
      }
    }
  }

  /** Corpo torneado ao longo de y, com anéis suavizados. `bump` empurra a superfície para fora. */
  loft(
    rings: Ring[],
    paint: Paint,
    surf: Surf,
    w: Weights = 0,
    o: { segs?: number; steps?: number; at?: Vec3; square?: number; bump?: (y: number, a: number) => number; open?: number; both?: boolean } = {},
  ) {
    const segs = o.segs ?? 18;
    const steps = o.steps ?? 3;
    const rows: Ring[] = [];
    for (let i = 0; i < rings.length - 1; i++) {
      for (let s = 0; s < steps; s++) rows.push(blendRing(rings, i, s / steps));
    }
    rows.push(blendRing(rings, rings.length - 2, 1));
    const [ox, oy, oz] = o.at ?? [0, 0, 0];
    const pow = 2 / (o.square ?? 2);
    const gap = o.open ?? 0;
    const cols = gap ? segs + 1 : segs;
    this.grid(
      rows.length,
      cols,
      (r, c) => {
        const [y, rx, rz, cx = 0, cz = 0] = rows[r];
        // Ângulo 0 aponta para a frente (+z); a abertura do casaco fica ali.
        const a = gap ? gap / 2 + (c / segs) * (Math.PI * 2 - gap) : (c / segs) * Math.PI * 2;
        const s = Math.sin(a);
        const k = Math.cos(a);
        const b = o.bump ? o.bump(y, a) : 0;
        return [ox + cx + Math.sign(s) * Math.abs(s) ** pow * rx + s * b, oy + y, oz + cz + Math.sign(k) * Math.abs(k) ** pow * rz + k * b];
      },
      !gap,
      paint,
      surf,
      w,
      o.both,
    );
  }

  /** Tubo que segue um caminho: mecha, chifre, cauda, correia. */
  tube(path: Vec3[], radii: number[], paint: Paint, surf: Surf, w: Weights = 0, o: { segs?: number; steps?: number; flat?: number } = {}) {
    const segs = o.segs ?? 7;
    const steps = o.steps ?? 3;
    const flat = o.flat ?? 1;
    const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, "centripetal");
    const n = (path.length - 1) * steps + 1;
    const pts = Array.from({ length: n }, (_, i) => curve.getPoint(i / (n - 1)));
    const normal = new THREE.Vector3();
    const side = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const frames = pts.map((_, i) => {
      dir.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
      if (i === 0) normal.set(Math.abs(dir.x) > 0.8 ? 0 : 1, 0, Math.abs(dir.x) > 0.8 ? 1 : 0);
      normal.addScaledVector(dir, -normal.dot(dir)).normalize();
      side.crossVectors(dir, normal);
      return [normal.clone(), side.clone()] as const;
    });
    this.grid(
      n,
      segs,
      (r, c) => {
        const f = (r / (n - 1)) * (radii.length - 1);
        const i = Math.min(radii.length - 2, Math.floor(f));
        const rad = radii.length < 2 ? radii[0] : radii[i] + (radii[i + 1] - radii[i]) * (f - i);
        const a = (c / segs) * Math.PI * 2;
        const [nn, ss] = frames[r];
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad * flat;
        return [pts[r].x + nn.x * x + ss.x * y, pts[r].y + nn.y * x + ss.y * y, pts[r].z + nn.z * x + ss.z * y];
      },
      true,
      paint,
      surf,
      w,
    );
  }

  build(skinned: boolean) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(this.norm, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    geo.setAttribute("surf", new THREE.Float32BufferAttribute(this.surf, 4));
    if (skinned) {
      geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(this.si, 4));
      geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(this.sw, 4));
    }
    geo.setIndex(this.idx);
    return geo;
  }
}

function blendRing(rings: Ring[], i: number, t: number): Ring {
  const p = rings[Math.max(0, i - 1)];
  const a = rings[i];
  const b = rings[i + 1];
  const q = rings[Math.min(rings.length - 1, i + 2)];
  const out: number[] = [];
  for (let k = 0; k < 5; k++) {
    const [p0, p1, p2, p3] = [p[k] ?? 0, a[k] ?? 0, b[k] ?? 0, q[k] ?? 0];
    const v = 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
    // A altura anda reta para os anéis nunca se cruzarem.
    out.push(k === 0 ? p1 + (p2 - p1) * t : k < 3 ? Math.max(0.0005, v) : v);
  }
  return out as Ring;
}

export type HeroMaterial = THREE.MeshStandardMaterial & {
  tint: { flash: { value: THREE.Color }; fade: { value: number }; time: { value: number }; rim: { value: THREE.Color } };
};

/**
 * Material de sombra de quem tem ossos. O three usa um só para a cena toda e
 * refaz a escolha do programa a cada troca entre osso e bloco; este evita a troca.
 */
export const BONE_SHADOW = new THREE.MeshDepthMaterial();
/** O mesmo para peças repetidas (veios, espinhos). */
export const CROWD_SHADOW = new THREE.MeshDepthMaterial();

/**
 * Material do herói. O desenho da pele e do tecido (escama, pelo, casca, malha,
 * couro, placa) é calculado por pixel a partir da posição parada do corpo:
 * detalhe fino em qualquer distância, sem baixar textura.
 */
export function makeHeroMaterial(): HeroMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 }) as HeroMaterial;
  mat.tint = {
    flash: { value: new THREE.Color(0) },
    fade: { value: 1 },
    time: { value: 0 },
    rim: { value: new THREE.Color(0.14, 0.17, 0.21) },
  };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFlash = mat.tint.flash;
    sh.uniforms.uFade = mat.tint.fade;
    sh.uniforms.uTime = mat.tint.time;
    sh.uniforms.uRim = mat.tint.rim;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 surf; varying vec4 vSurf; varying vec3 vRest; varying vec3 vRestN;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSurf = surf; vRest = position; vRestN = normal;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec4 vSurf; varying vec3 vRest; varying vec3 vRestN;
        uniform vec3 uFlash; uniform float uFade; uniform float uTime; uniform vec3 uRim;
        float gBump = 0.0;
        float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        float vnoise(vec3 p) {
          vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        vec2 wrapUv(vec3 p) {
          vec3 n = abs(vRestN);
          return n.y > 0.75 ? p.xz : (n.x > n.z ? p.zy : p.xy);
        }
        // A filtragem usa a projeção do ponto em repouso para a textura acompanhar as juntas.
        float detail(float pat, vec3 p, float footprint) {
          if (pat < 0.5) return 0.43 + (vnoise(p * 260.0) - 0.5) * 0.15;
          vec2 q = wrapUv(p);
          if (pat > 8.5) {
            // Fileiras alternadas, com o topo de cada elo passando sob a fileira vizinha.
            vec2 uv = q * vec2(77.0, 108.0);
            float hoop = 0.0;
            for (int i = 0; i < 2; i++) {
              vec2 v = uv + vec2(float(i) * 0.5, float(i));
              vec2 pt = vec2(fract(v.x) - 0.5, mod(v.y, 2.0) - 1.0);
              float d = length(pt * vec2(1.0, 0.60));
              float arc = 1.0 - smoothstep(0.035, 0.14, abs(d - 0.35));
              hoop = max(hoop, arc * (0.77 + 0.28 * pt.y));
            }
            return mix(hoop, 0.39, smoothstep(0.0018, 0.0055, footprint));
          }
          if (pat < 1.5) {
            q *= vec2(46.0, 40.0); float row = floor(q.y); q.x += mod(row, 2.0) * 0.5;
            vec2 c = fract(q) - vec2(0.5, 0.1); return 1.0 - smoothstep(0.25, 0.95, length(c * vec2(1.3, 1.0)));
          }
          if (pat < 2.5) return vnoise(p * vec3(170.0, 34.0, 170.0)) * 0.75 + vnoise(p * vec3(60.0, 14.0, 60.0)) * 0.35;
          if (pat < 3.5) { float r = vnoise(p * vec3(52.0, 9.0, 52.0)); return smoothstep(0.25, 0.65, abs(r - 0.5) * 2.4) * 0.9 + vnoise(p * 120.0) * 0.2; }
          if (pat < 4.5) {
            float weave = sin(q.x * 1520.0) * sin(q.y * 1470.0);
            return 0.2 + weave * 0.22 * (1.0 - smoothstep(0.0007, 0.0024, footprint)) + vnoise(p * vec3(81.0, 42.0, 81.0)) * 0.43;
          }
          if (pat < 5.5) return vnoise(p * 64.0) * 0.58 + vnoise(p * 290.0) * 0.28;
          if (pat < 6.5) {
            float etch = vnoise(p * vec3(38.0, 570.0, 42.0));
            float scratch = smoothstep(0.78, 0.9, etch) * (1.0 - smoothstep(0.001, 0.004, footprint));
            return 0.11 + etch * 0.22 + vnoise(p * 44.0) * 0.33 + vnoise(p * 258.0) * 0.14 - scratch * 0.33;
          }
          float s = vnoise(p * 26.0); return smoothstep(0.02, 0.12, abs(s - 0.5));
        }`,
      )
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
         if (uFade < 0.99) {
           ivec2 g = ivec2(mod(gl_FragCoord.xy, 4.0)); int bx = g.x ^ g.y;
           float grain = (float(((bx & 1) << 3) | ((g.y & 1) << 2) | (bx & 2) | ((g.y & 2) >> 1)) + 0.5) / 16.0;
           if (uFade < grain) discard;
         }`,
      )
      .replace("#include <color_fragment>", "#include <color_fragment>\nfloat footprint = max(length(dFdx(vRest)), length(dFdy(vRest)));\ngBump = detail(vSurf.w, vRest, footprint);\ndiffuseColor.rgb *= vSurf.w > 8.5 ? 0.28 + 1.55 * gBump : 0.73 + gBump * 0.54;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(vSurf.x + (0.42 - gBump) * (vSurf.w > 8.5 ? 0.39 : 0.23), 0.12, 1.0);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vSurf.y;")
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
         {
           vec3 sx = dFdx(-vViewPosition); vec3 sy = dFdy(-vViewPosition);
           vec3 r1 = cross(sy, normal); vec3 r2 = cross(normal, sx);
           float det = dot(sx, r1);
           float amplitude = vSurf.w < 0.5 ? 0.00032 : (vSurf.w > 8.5 ? 0.0015 : (vSurf.w > 5.5 ? 0.00088 : 0.00115));
           float amp = amplitude * (1.0 - smoothstep(0.005, 0.014, footprint));
           vec3 grad = sign(det) * (dFdx(gBump) * r1 + dFdy(gBump) * r2) * amp;
           normal = normalize(max(abs(det), 1e-9) * normal - grad);
         }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
         float pulse = 0.86 + 0.14 * sin(uTime * 3.0 + vRest.y * 9.0);
         totalEmissiveRadiance += diffuseColor.rgb * vSurf.z * 1.7 * pulse + uFlash;
         float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
         totalEmissiveRadiance += rim * uRim * (0.22 + diffuseColor.rgb * 0.72);`,
      );
  };
  return mat;
}
