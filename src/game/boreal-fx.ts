import * as THREE from "three";
import { SURFACE } from "./water";
import { borealHit, type BorealWarning as Warning } from "./boreal-hit";

type Point = { x: number; y: number; z: number };

const TAU = Math.PI * 2;
const { smoothstep, lerp } = THREE.MathUtils;
const { cos, sin } = Math;
const waterline = SURFACE + 0.09;
const ice = new THREE.Color(0xa3eaff);
const white = new THREE.Color(0xf4ffff);
const shadow = new THREE.Color(0x000c21);
const violet = new THREE.Color(0x926dff);
const safe = new THREE.Color(0x50ffdf);
const hot = new THREE.Color(0xff542d);
const gold = new THREE.Color(0xffca57);

// A cortina acompanha a abóbada do jogo. Ela fica atrás de todos os sólidos
// e vem antes da água, inclusive no passe do espelho.
function polarSky() {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    uniforms: { uTime: { value: 0 }, uLight: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 v;
      uniform float uTime;
      void main() {
        float a = uv.x * 6.2831853;
        float t = uTime * .13;
        float fold = .095 * sin(4. * a + t) + .057 * cos(7. * a - t)
                   + .023 * sin(17. * a + 1.5 * t);
        float y = .16 + fold + uv.y * (.66 + .17 * sin(a * 3. - t));
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * vec3(position.x,y,position.z), 1.);
        gl_Position = p.xyww;
        v = vec2(a,uv.y);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 v;
      uniform float uTime, uLight;
      void main() {
        float t = uTime * .083;
        float a = v.x + .019 * sin(v.x * 16. + t) - v.y * .044;
        float h = v.y - .10 - .025 * sin(22.*a + t);
        float silk = sin(a * 114. + 3. * t) * .21 + sin(a * 295. - t) * .17
                   + sin(a * 628. + 7. * t) * .13;
        float veil = smoothstep(-.065,.017,h) * (1. - smoothstep(.016,.78,h));
        float line = 1. - smoothstep(.0,.052,abs(h));
        float billow = .58 + .21 * sin(5.*a - t) + .16 * sin(13.*a + 2.*t);
        float light = (.26 * line + veil * (.58 + silk)) * billow;
        vec3 tint = mix(vec3(.045,.94,.68),vec3(.37,.19,1.),smoothstep(-.07,.43,h + .17*cos(4.*a)));
        gl_FragColor = vec4(tint,light * uLight);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2, 192, 1, true), material);
  sky.renderOrder = 7;
  sky.frustumCulled = false;
  return sky;
}

// Uma nuvem recircula no espaço do mundo, sem aderir à câmera. Embaixo
// d'água, os flocos dão lugar a bolhas e plâncton azulado em suspensão.
function drift() {
  const geometry = new THREE.BufferGeometry();
  const data = new Float32Array(2400 * 3);
  let seed = 471;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed / 4294967296;
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(data, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uDive: { value: 0 }, uStill: { value: 0 } },
    vertexShader: /* glsl */ `
      varying float vOpacity, vBubble;
      uniform float uTime, uDive, uStill;
      void main() {
        float sig = position.z * 37.0;
        float t = uTime * mix(1.,.42,uStill);
        vec3 span = vec3(32.,22.,32.);
        vec3 p = span * position;
        vec3 wind = mix(vec3(2.9,-2.15,1.2),vec3(.18,.64,.1),uDive);
        p += wind * t * (.57 + position.y * .85);
        p.xz += vec2(sin(t + sig), cos(t * .71 + sig)) * (1. - uDive * .8);
        p = mod(p - cameraPosition + span * .5,span) - span * .5;
        float level = p.y + cameraPosition.y - ${SURFACE.toFixed(3)};
        float fade = smoothstep(-.1,.55,mix(level,-level,uDive));
        fade *= 1. - smoothstep(7.7,11.,abs(p.y));
        fade *= 1. - smoothstep(8.,16.,length(p.xz));
        vec3 q = mat3(viewMatrix) * p;
        vOpacity = fade * smoothstep(.8,3.,-q.z) * (.34 + .48*position.x);
        vBubble = uDive * step(.71,position.y);
        gl_Position = projectionMatrix * vec4(q,1.);
        gl_PointSize = clamp((13. + 18. * position.x + 8. * vBubble) / max(1.,-q.z),1.,9.);
      }`,
    fragmentShader: /* glsl */ `
      varying float vOpacity, vBubble;
      uniform float uDive;
      void main() {
        vec2 q = gl_PointCoord * 2. - 1.;
        float d = dot(q,q);
        float f = (1. - smoothstep(.19,1.,d)) * (1.-vBubble*smoothstep(.52,1.,1.-d));
        vec3 c = mix(vec3(.83,.93,1.),vec3(.15,.68,1.),uDive);
        gl_FragColor = vec4(c,f * vOpacity);
        #include <colorspace_fragment>
      }`,
  });
  const field = new THREE.Points(geometry, material);
  field.renderOrder = 10;
  field.frustumCulled = false;
  return field;
}

// Quatro vértices por faixa, inclusive os triângulos das presas e das lascas.
// A variação de alfa entre bordas gera a penumbra e o brilho sem pós-processamento.
class Strips {
  private readonly positions: THREE.BufferAttribute;
  private readonly colors: THREE.BufferAttribute;
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  count = 0;

  constructor(capacity: number) {
    const g = new THREE.BufferGeometry();
    this.positions = new THREE.BufferAttribute(new Float32Array(capacity * 12), 3).setUsage(
      THREE.DynamicDrawUsage,
    );
    this.colors = new THREE.BufferAttribute(new Float32Array(capacity * 16), 4).setUsage(
      THREE.DynamicDrawUsage,
    );
    g.setAttribute("position", this.positions);
    g.setAttribute("color", this.colors);
    const idx = new Uint16Array(capacity * 6);
    for (let i = 0; i < capacity; i++) {
      const j = i * 4;
      idx.set([j, j + 1, j + 2, j, j + 2, j + 3], i * 6);
    }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.mesh = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        vertexColors: true,
        toneMapped: false,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        fog: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 11;
    this.mesh.visible = false;
  }

  vertex(x: number, y: number, z: number, color: THREE.Color, alpha: number) {
    if (this.count >= this.positions.count) return;
    this.positions.setXYZ(this.count, x, y, z);
    this.colors.setXYZW(this.count++, color.r, color.g, color.b, alpha);
  }

  flush() {
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    this.mesh.geometry.setDrawRange(0, (this.count / 4) * 6);
    for (const a of [this.positions, this.colors]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.count * a.itemSize);
      a.needsUpdate = true;
    }
  }
}

type Crest = {
  x: number;
  z: number;
  power: number;
  age: number;
  duration: number;
  radius: number;
  kind: Warning["kind"] | "death" | "wake";
};

export class BorealFX {
  private readonly sky = polarSky();
  private readonly snow = drift();
  private readonly strips = new Strips(2560);
  // Reserva o primeiro espaço para o golpe, mesmo se todo o corpo cruzar a água.
  private readonly crests: Crest[] = Array.from({ length: 10 }, () => ({
    x: 0,
    z: 0,
    power: 0,
    age: 0,
    duration: 0,
    radius: 0,
    kind: "wake",
  }));
  private wakeIndex = 0;
  private readonly heights = new Float32Array(96);
  private lastCount = 0;
  private now = 0;
  private low = false;
  private steady = false;

  constructor(scene: THREE.Scene) {
    scene.add(this.sky, this.snow, this.strips.mesh);
  }

  impact(x: number, z: number, kind: Warning["kind"] | "death") {
    const c = this.crests[0];
    c.x = x;
    c.z = z;
    c.kind = kind;
    c.age = 0;
    c.duration = kind === "death" ? 3.1 : 1.75;
    c.radius = kind === "wave" ? 38 : kind === "death" ? 55 : kind === "vortex" ? 10 : 13;
    c.power = kind === "death" ? 1.8 : kind === "bite" ? 1.25 : 1;
  }

  private wake(x: number, z: number, speed: number) {
    const c = this.crests[1 + (this.wakeIndex++ % (this.crests.length - 1))];
    c.x = x;
    c.z = z;
    c.age = 0;
    c.duration = 1.35;
    c.radius = 12;
    c.power = Math.min(0.85, 0.32 + speed * 0.016);
  }

  private ring(
    x: number,
    y: number,
    z: number,
    radius: number,
    width: number,
    color: THREE.Color,
    alpha: number,
    falloff = 1,
    foam = false,
  ) {
    const n = this.low ? 24 : 48;
    const b = this.strips;
    let px = 0,
      pz = 0,
      qx = 0,
      qz = 0,
      h = 0;
    for (let i = 0; i <= n; i++) {
      const a = (TAU * i) / n;
      const wave = foam
        ? 0.5 + 0.28 * sin(a * 9 + this.now * 3) + 0.22 * sin(a * 7 - this.now * 4)
        : 0;
      const r = radius + wave * 0.8;
      const w = Math.min(r, width * (1 + wave));
      const u = cos(a),
        v = sin(a);
      const edge = y + wave * Math.min(1.75, width);
      const ox = x + u * r,
        oz = z + v * r;
      const ix = ox - u * w,
        iz = oz - v * w;
      if (i) {
        b.vertex(px, h, pz, color, alpha);
        b.vertex(ox, edge, oz, color, alpha);
        b.vertex(ix, y, iz, color, alpha * falloff);
        b.vertex(qx, y, qz, color, alpha * falloff);
      }
      px = ox;
      pz = oz;
      qx = ix;
      qz = iz;
      h = edge;
    }
  }

  /** A travessia de um elo gera um único jato. O contorno de espuma,
   * por sua vez, acompanha a interseção entre elos mesmo com o bicho parado. */
  private surface(joints: readonly Point[], dt: number, dive: boolean) {
    const b = this.strips,
      y = waterline;
    for (let i = 0; i < joints.length; i++) {
      const j = joints[i],
        h = j.y - SURFACE;
      const prev = this.heights[i];
      const emerged = h > 0;
      if (
        dt > 0 &&
        i < this.heights.length &&
        this.lastCount === joints.length &&
        prev > 0 !== emerged &&
        (i === 0 || i % (this.low ? 4 : 2) === 0)
      ) {
        this.wake(j.x, j.z, Math.abs(h - prev) / dt);
      }
      this.heights[i] = h;
      if (!i) continue;
      const p = joints[i - 1];
      const f = i / joints.length;
      const width = 6.8 - f ** 3 * 5.2;
      if (!dive && h < 10 && h > -33) {
        const a = Math.atan2(j.z - p.z, j.x - p.x);
        const nx = -sin(a) * 1.55 * width,
          nz = cos(a) * 1.55 * width;
        const alpha = 0.68 * smoothstep(-33, -7, h) * (1 - smoothstep(2, 10, h));
        for (let side = -1; side <= 1; side += 2) {
          b.vertex(p.x, y, p.z, shadow, alpha);
          b.vertex(j.x, y, j.z, shadow, alpha);
          b.vertex(j.x + nx * side, y, j.z + nz * side, shadow, 0);
          b.vertex(p.x + nx * side, y, p.z + nz * side, shadow, 0);
        }
      }
      if (p.y > SURFACE === emerged || b.count >= 4 * 560) continue;
      const u = (SURFACE - p.y) / (j.y - p.y);
      const x = lerp(p.x, j.x, u),
        z = lerp(p.z, j.z, u);
      this.ring(x, y, z, width + 0.85, 1.25, white, 0.81, 0.08, true);
      this.ring(x, y, z, width + 2.2, 0.48, ice, 0.39, 0, true);
    }
    this.lastCount = joints.length;
  }

  private spray(c: Crest, underwater: boolean) {
    const b = this.strips;
    const { x, z, power, kind } = c;
    const u = c.age / c.duration;
    const t = 1 - (1 - u) ** 2;
    const a = (1 - u) * power;
    const r =
      kind === "vortex" ? c.radius * (1 - t) + 0.2 : (kind === "wake" ? 5 : 1) + c.radius * t;
    const y = waterline;
    this.ring(x, y, z, r, Math.min(r, power * 1.95), ice, a * 0.72, 0, true);
    this.ring(x, y, z, r + 0.72, 0.25, white, a * 0.8, 0.12, true);
    const n = (kind === "wake" ? 24 : 112) / (this.low ? 2 : 1);
    const calm = this.steady ? 0.6 : 1;
    for (let i = 0; i < n; i++) {
      const angle = i * 2.39996;
      const scattered = 0.5 + 0.5 * sin(i * 117.2);
      const lifetime = c.duration * (0.5 + 0.5 * scattered);
      const v = c.age / lifetime;
      if (v >= 1) continue;
      const radius =
        kind === "wave" || kind === "vortex"
          ? r
          : (kind === "wake" ? 4 : 1) + power * (2 + v * (6 + 6 * cos(i * 0.71)));
      const s = sin(angle),
        d = cos(angle);
      // O tempo de queda determina a altura do jato. No mergulho, uma
      // esteira de bolhas sobe à flor d'água no lugar das lascas.
      const altitude = underwater
        ? -lifetime * (1 - v) * 5
        : 7.8 * c.age * (lifetime - c.age) * power * calm;
      const lx = x + radius * d,
        lz = z + radius * s;
      const scale = (0.11 + 0.18 * scattered) * power * (1 - v * v);
      const blade = i % 4 === 2 && kind !== "wake" && !underwater;
      const sy = scale * (blade ? 2.8 : 1.75);
      const dx = scale * s,
        dz = scale * d;
      const tilt = blade ? sin(v * 8 + i) : v - 0.5;
      const h = y + altitude;
      const opacity = (1 - v) * 0.86;
      b.vertex(lx - dx, h, lz + dz, blade ? violet : white, opacity);
      b.vertex(lx + d * tilt, h + sy, lz + s * tilt, white, opacity);
      b.vertex(lx + dx, h, lz - dz, ice, opacity);
      b.vertex(lx - d * tilt, h - sy, lz - s * tilt, ice, blade ? opacity : 0);
    }
  }

  private tell(w: Warning, p: Point, underwater: boolean) {
    const { kind, x, z, radius: r, progress } = w;
    const b = this.strips;
    const bite = kind === "bite",
      wave = kind === "wave";
    const danger = borealHit(w, p, SURFACE);
    const color = wave ? gold : bite ? hot : violet;
    // As placas centrais têm o topo um bloco acima da água. No gelo, o
    // aviso precisa ficar sobre a placa. No mergulho, lê-se a seção do golpe.
    const iceTop = Math.ceil(SURFACE) + 1;
    const y = !underwater && p.y >= iceTop - 0.5 ? iceTop + 0.05 : waterline + 0.08;
    const alpha = 0.58 + 0.38 * progress;
    const width = wave ? 0.6 : 0.2;
    this.ring(x, y, z, r, width, color, alpha);
    this.ring(x, y, z, r - width, Math.min(2.8, r * 0.3), color, alpha * 0.48, 0);
    this.ring(x, y, z, 0.15 + (r - 0.15) * (1 - progress), width * 0.52, white, 0.83);
    if (underwater) {
      const depth = p.y + 1.1 - SURFACE;
      const section = bite ? Math.sqrt(Math.max(0, r * r - depth * depth)) : r;
      if (section > width) this.ring(x, p.y + 0.08, z, section, width, color, alpha);
    }

    // Dentes convergentes, frente de onda ou turbilhão em espiral.
    const n = bite ? 16 : wave ? 72 : 0;
    for (let i = 0; i < n; i++) {
      const a = (TAU * i) / n + progress * (this.steady ? 0 : 0.32);
      const d = cos(a),
        s = sin(a);
      const dx = s * width * 3.5,
        dz = -d * width * 3.5;
      const px = x + d * r,
        pz = z + s * r;
      if (wave) {
        const next = a + TAU / n;
        const qx = x + cos(next) * r,
          qz = z + sin(next) * r;
        const lift = 0.9 + 1.5 * progress;
        const crest = y + lift * (1 + 0.38 * sin(a * 9 - progress * 8));
        const end = y + lift * (1 + 0.38 * sin(next * 9 - progress * 8));
        b.vertex(px, y, pz, gold, 0.04);
        b.vertex(qx, y, qz, gold, 0.04);
        b.vertex(qx, end, qz, gold, alpha);
        b.vertex(px, crest, pz, gold, alpha);
        b.vertex(px, crest, pz, white, alpha);
        b.vertex(qx, end, qz, white, alpha);
        b.vertex(qx, end - 0.17, qz, white, alpha);
        b.vertex(px, crest - 0.17, pz, white, alpha);
        continue;
      }
      const tip = -1.1 - progress;
      const top = y + 1.45 * (0.4 + progress);
      b.vertex(px - dx, y, pz - dz, color, alpha);
      b.vertex(px + dx, y, pz + dz, color, alpha);
      b.vertex(px + d * tip, top, pz + s * tip, white, alpha);
      b.vertex(px + d * tip * 0.3, y + 0.18, pz + s * tip * 0.3, color, 0.12);
    }
    if (kind === "vortex") {
      for (let i = 0; i < 3; i++) {
        let px = 0,
          py = 0,
          pz = 0;
        for (let j = 0; j <= 48; j++) {
          const f = j / 48;
          const a = TAU * (i / 3 + 1.3 * f + progress * (this.steady ? 0.25 : 1.2));
          const radius = r * (1 - f * 0.78);
          const nx = x + cos(a) * radius,
            nz = z + sin(a) * radius;
          const ny = y + f * (underwater ? -26 : 0.65);
          if (j) {
            b.vertex(px, py, pz, violet, alpha);
            b.vertex(nx, ny, nz, violet, alpha);
            b.vertex(nx, ny + 0.45, nz, ice, 0.05);
            b.vertex(px, py + 0.45, pz, ice, 0.05);
          }
          px = nx;
          py = ny;
          pz = nz;
        }
      }
    }
    if (Math.hypot(x - p.x, z - p.z) > r + 2) return;
    // Sinal de segurança junto ao herói, visível inclusive do centro da onda.
    const base = underwater ? p.y + 0.07 : Math.max(p.y + 0.07, y);
    this.ring(p.x, base, p.z, 1.47, 0.085, danger ? color : safe, 0.93);
    if (!danger || bite) return;
    const arrow = wave ? -1 : 1;
    const h = base + 0.88 + arrow * (this.steady ? 0 : 0.27 * sin(progress * TAU * 2));
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8;
      const s = sin(a),
        d = cos(a);
      const px = p.x + d * 1.47,
        pz = p.z + s * 1.47;
      for (let j = 0; j < 2; j++) {
        const line = h - arrow * 0.24 * j;
        b.vertex(px - s * 0.25, line, pz + d * 0.25, white, 0.9);
        b.vertex(px, line + arrow * 0.29, pz, color, 1);
        b.vertex(px + s * 0.25, line, pz - d * 0.25, white, 0.9);
        b.vertex(px, line + arrow * 0.12, pz, white, 0.8);
      }
    }
  }

  update(
    dt: number,
    time: number,
    player: Point,
    joints: readonly THREE.Vector3[],
    warning: Warning | null,
    underwater: boolean,
    low: boolean,
    steady: boolean,
  ) {
    this.now = time;
    this.low = low;
    this.steady = steady;
    this.sky.visible = !underwater && player.y < 150;
    this.sky.material.uniforms.uTime.value = time;
    this.sky.material.uniforms.uLight.value =
      (steady ? 0.61 : 0.87) * (1 - smoothstep(95, 150, player.y));
    this.snow.visible = underwater || player.y < 150;
    this.snow.geometry.setDrawRange(0, (low ? 880 : 2400) / (underwater ? 2 : 1));
    this.snow.material.uniforms.uTime.value = time;
    this.snow.material.uniforms.uDive.value = underwater ? 1 : 0;
    this.snow.material.uniforms.uStill.value = steady ? 1 : 0;

    this.strips.count = 0;
    this.surface(joints, dt, underwater);
    for (const c of this.crests) {
      if (c.age >= c.duration) continue;
      c.age += dt;
      if (c.age < c.duration) this.spray(c, underwater);
    }
    if (warning) this.tell(warning, player, underwater);
    this.strips.flush();
  }

  dispose() {
    for (const mesh of [this.sky, this.snow, this.strips.mesh]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
