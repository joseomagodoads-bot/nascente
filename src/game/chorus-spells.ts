import * as THREE from "three";

type Vec = THREE.Vector3;
const v = () => new THREE.Vector3();
const X = v().set(1, 0, 0),
  Y = v().set(0, 1, 0),
  Z = v().set(0, 0, 1);
const tau = Math.PI * 2;
const sat = (x: number) => Math.min(1, Math.max(0, x));
const fract = (x: number) => x - Math.floor(x);
const red = new THREE.Color(0xff2914),
  gold = new THREE.Color(0xffb243);
const ice = new THREE.Color(0x5cfff4),
  jade = new THREE.Color(0x00cea0);
const orchid = new THREE.Color(0xf359ff),
  pearl = new THREE.Color(0xffcef4);

/** Um lote de segmentos por mistura. Os fios se orientam no espaço da câmera,
 * inclusive quando o jogador olha diretamente ao longo do feixe. */
class Threads {
  private readonly starts: THREE.InstancedBufferAttribute;
  private readonly ends: THREE.InstancedBufferAttribute;
  private readonly ink: THREE.InstancedBufferAttribute;
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  count = 0;

  constructor(max: number, light: boolean) {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3),
    );
    geo.setIndex([0, 1, 2, 2, 1, 3]);
    const data = (name: string, size: number) => {
      const arr = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size);
      geo.setAttribute(name, arr.setUsage(THREE.DynamicDrawUsage));
      return arr;
    };
    this.starts = data("base", 4);
    this.ends = data("tip", 3);
    this.ink = data("ink", 4);
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      blending: light ? THREE.AdditiveBlending : THREE.NormalBlending,
      defines: light ? { HALO: 1 } : {},
      vertexShader: `
        attribute vec4 base, ink;
        attribute vec3 tip;
        varying vec4 tint;
        varying float sideDist;
        void main() {
          vec3 a = (modelViewMatrix * vec4(base.xyz, 1.)).xyz;
          vec3 b = (modelViewMatrix * vec4(tip, 1.)).xyz;
          vec3 side = cross(a,b-a);
          side *= inversesqrt(max(1e-8,dot(side,side)));
          vec3 p = mix(a,b,position.x);
          p += side * base.w * position.y;
          sideDist = position.y;
          tint = vec4(ink.rgb, ink.a * smoothstep(.35, 1.5, -p.z));
          gl_Position = projectionMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `
        varying vec4 tint;
        varying float sideDist;
        void main() {
          float d = abs(sideDist);
          #ifdef HALO
            float fire = 1. - smoothstep(.015,.19,d);
            float haze = (1.-d)*(1.-d);
            vec3 c = mix(tint.rgb,vec3(1.,.85,.68),.49*fire);
            float opacity = (.44*haze + .61*fire) * tint.a;
          #else
            float edge = smoothstep(.36,.94,d);
            float gloss = 1.-smoothstep(.03,.18,abs(sideDist-.51));
            vec3 c = mix(vec3(.012,.002,.014),tint.rgb,edge*.53+gloss*.27);
            float opacity = (1.-smoothstep(.78,1.,d)) * tint.a;
          #endif
          gl_FragColor = vec4(c, min(opacity,1.));
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(geo, material);
    this.mesh.renderOrder = light ? 14 : 13;
    this.mesh.name = light ? "O Coro · brasas e inscrições" : "O Coro · nervos";
    this.mesh.frustumCulled = this.mesh.visible = false;
  }

  line(a: Vec, b: Vec, width: number, color: THREE.Color, alpha: number) {
    if (alpha <= 0 || width <= 0 || this.count >= this.starts.count) return;
    const i = this.count++;
    this.starts.setXYZW(i, a.x, a.y, a.z, width);
    this.ends.setXYZ(i, b.x, b.y, b.z);
    this.ink.setXYZW(i, color.r, color.g, color.b, alpha);
  }

  flush() {
    this.mesh.visible = this.count > 0;
    this.mesh.geometry.instanceCount = this.count;
    if (!this.count) return;
    for (const attr of [this.starts, this.ends, this.ink]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, attr.itemSize * this.count);
      attr.needsUpdate = true;
    }
    this.count = 0;
  }
}

/** Núcleo cilíndrico real. Mesmo visto pela ponta, o raio não some. */
function pupil(low: boolean) {
  return new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, low ? 12 : 22),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      uniforms: { clock: { value: 0 }, power: { value: 0 } },
      vertexShader: `
      varying vec2 local;
      varying vec3 n, eye;
      void main() {
        local = uv;
        n = normalMatrix * normal;
        vec4 p = modelViewMatrix * vec4(position,1.);
        eye = -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
      fragmentShader: `
      varying vec2 local;
      varying vec3 n, eye;
      uniform float clock, power;
      void main(){
        float rim = 1.-abs(dot(normalize(n),normalize(eye)));
        float s = local.y*44.-clock*20.;
        float curl = sin(local.x*18.84956+s+sin(s*.6));
        float vein = smoothstep(.965,1.,curl);
        vec3 c = mix(vec3(.014,.001,.006),vec3(1.,.035,.003),rim*rim + .21*vein);
        c += vec3(1.,.66,.3)*smoothstep(.72,.99,rim);
        gl_FragColor = vec4(c,power*smoothstep(.22,1.,length(eye)));
        #include <colorspace_fragment>
      }`,
    }),
  );
}

/** Os blocos são ecos do terreno. A malha nunca escreve células nem participa da colisão. */
function debris(low: boolean) {
  const material = new THREE.ShaderMaterial({
    toneMapped: false,
    vertexShader: `
      varying vec3 cell, face, tint;
      void main() {
        vec4 at = instanceMatrix * vec4(position, 1.);
        cell = position+instanceMatrix[3].xyz;
        face = normal;
        tint = instanceColor;
        gl_Position = projectionMatrix * modelViewMatrix * at;
      }`,
    fragmentShader: `
      varying vec3 cell, face, tint;
      void main() {
        vec3 voxel = floor(cell*8.);
        float grain = fract(sin(dot(voxel,vec3(5.71,33.3,56.363)))*1371.17);
        float value = (.75+.28*face.y+.12*face.z)*(.78+.48*grain);
        gl_FragColor = vec4(tint*value,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, (low ? 14 : 32) * 8);
  mesh.setColorAt(0, red);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}

export class ChorusSpells {
  private readonly low: boolean;
  private readonly light: Threads;
  private readonly dark: Threads;
  private readonly core: ReturnType<typeof pupil>;
  private readonly blocks: ReturnType<typeof debris>;
  private readonly axis = v();
  private readonly side = v();
  private readonly up = v();
  private readonly last = v();
  private readonly point = v();
  private readonly other = v();
  private readonly center = v();
  private readonly arcA = v();
  private readonly arcB = v();
  private readonly spoke = v();
  private readonly matrix = new THREE.Matrix4();
  private readonly tint = new THREE.Color();
  private time = 0;

  constructor(scene: THREE.Scene, low: boolean) {
    this.low = low;
    this.light = new Threads(low ? 650 : 1300, true);
    this.dark = new Threads(low ? 280 : 520, false);
    this.core = pupil(low);
    this.core.renderOrder = 12;
    this.core.visible = false;
    this.core.name = "O Coro · pupila";
    this.blocks = debris(low);
    this.blocks.frustumCulled = this.blocks.visible = false;
    this.blocks.name = "O Coro · terreno deslocado";
    scene.add(this.light.mesh, this.dark.mesh, this.core, this.blocks);
  }

  private basis(from: Vec, to: Vec) {
    const axis = this.axis.subVectors(to, from);
    if (axis.lengthSq() < 1e-8) axis.copy(Z);
    else axis.normalize();
    this.side.crossVectors(Math.abs(axis.y) > 0.98 ? X : Y, axis).normalize();
    this.up.crossVectors(axis, this.side);
  }

  private arc(
    at: Vec,
    x: Vec,
    y: Vec,
    radius: number,
    width: number,
    ink: THREE.Color,
    alpha: number,
    angle = 0,
    span = tau,
    teeth = 0,
  ) {
    if (alpha <= 0 || radius < 0.01) return;
    const n = Math.max(5, Math.ceil(((this.low ? 30 : 56) * span) / tau));
    for (let i = 0; i <= n; i++) {
      const a = angle + (span * i) / n;
      this.spoke.copy(x).multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a));
      this.arcB.copy(at).addScaledVector(this.spoke, radius);
      if (i) this.light.line(this.arcA, this.arcB, width, ink, alpha);
      this.arcA.copy(this.arcB);
      if (i && teeth && i % teeth === 0) {
        this.arcB.addScaledVector(this.spoke, -radius * (i % (teeth * 2) === 0 ? 0.16 : 0.07));
        this.light.line(this.arcA, this.arcB, width * 0.84, ink, alpha);
      }
    }
  }

  private embers(at: Vec, t: number, radius: number, ink: THREE.Color, inward: boolean) {
    const n = this.low ? 28 : 66;
    for (let i = 0; i < n; i++) {
      const u = sat((t - 0.28 * fract(i * 0.713)) * 1.4);
      if (u === 0 || u === 1) continue;
      const a = i * 2.39996,
        y = ((i + 0.5) * 2) / n - 1,
        r = Math.sqrt(1 - y * y);
      this.spoke.set(Math.sin(a) * r, y, Math.cos(a) * r);
      const d = radius * (0.68 + 0.46 * fract(i * 0.38)) * (inward ? 1 - u * u : 1 - (1 - u) ** 2);
      this.point.copy(at).addScaledVector(this.spoke, d);
      if (!inward) this.point.y -= u * u * radius * 0.43;
      this.last
        .copy(this.point)
        .addScaledVector(this.spoke, (inward ? 1 : -1) * radius * 0.13 * (1 - u));
      this.light.line(this.last, this.point, 0.075 * (1 - u * 0.47), ink, 1 - u * u);
    }
  }

  private laser(eye: Vec, mark: Vec, age: number) {
    const charge = sat(age / 1.8),
      fire = age >= 1.8,
      fade = sat((3 - age) / 0.65);
    this.basis(eye, mark);
    const { side, up, axis } = this;
    const heat = 0.42 + 0.58 * charge;
    this.arc(mark, side, up, 1.45, 0.126, red, fade * heat, age * 1.7, tau, 3);
    this.arc(eye, side, up, 1.4 + 4 * (1 - charge), 0.44, red, fade * heat, -age, tau, 2);
    if (!fire) {
      this.arc(mark, side, up, 1.45 * (1 - charge), 0.07, gold, 0.92);
      this.light.line(eye, mark, 0.08 + 0.14 * charge, red, heat);
      this.embers(eye, fract(age * 0.85), 8, red, true);
      for (let i = 1; i <= 4; i++) {
        this.center.copy(eye).lerp(mark, i * 0.2);
        this.arc(this.center, side, up, 1.45, 0.075, red, heat * 0.65, i + age, 4.7);
      }
    } else {
      this.core.visible = true;
      this.core.position.copy(eye).lerp(mark, 0.5);
      this.core.quaternion.setFromUnitVectors(Y, axis);
      this.core.scale.set(0.94 * fade, Math.max(0.01, eye.distanceTo(mark)), 0.94 * fade);
      this.core.material.uniforms.clock.value = this.time;
      this.core.material.uniforms.power.value = fade;
      const elapsed = age - 1.8;
      this.embers(mark, elapsed * 0.84, 6, gold, false);
      this.arc(mark, side, up, 1.45 + elapsed * 4, 0.17, gold, 0.76 * fade * fade);
    }
    // Duas voltas de fogo e filamentos de velocidades diferentes.
    const n = this.low ? 35 : 68;
    for (let k = 0; k < (this.low ? 3 : 6); k++) {
      const twist = k < 2 ? 2.5 : 3 + k * 0.31;
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const a = u * twist * tau + k * Math.PI - age * (k < 2 ? 10 : 6 + k);
        const r = fire
          ? (1.16 + 0.21 * Math.sin(k + u * 26)) * fade
          : (1.42 + 2.3 * (1 - u) * (1 - charge)) * (0.28 + 0.72 * charge);
        this.point
          .copy(eye)
          .lerp(mark, u)
          .addScaledVector(side, Math.cos(a) * r)
          .addScaledVector(up, Math.sin(a) * r);
        if (i) {
          const pulse = 0.5 + 0.5 * Math.sin(a * 1.5 + k);
          const w = fire ? (k < 2 ? 0.42 : 0.075) : 0.075;
          this.light.line(
            this.last,
            this.point,
            w,
            k >= 2 ? gold : red,
            fade * (fire ? 0.54 + 0.57 * pulse : heat * (0.12 + 0.43 * pulse)),
          );
        }
        this.last.copy(this.point);
      }
    }
  }

  private seal(mark: Vec, age: number) {
    const charge = sat(age / 2.3),
      fade = sat((3.2 - age) / 0.9);
    const impact = sat((age - 2.3) / 0.9);
    const t = age * 0.54 + 1.6 * charge ** 3;
    // A circunferência horizontal abaixo da cintura é a secção da mesma esfera.
    this.center.copy(mark).addScaledVector(Y, -0.78);
    this.arc(this.center, X, Z, Math.sqrt(25 - 0.78 ** 2), 0.19, ice, fade, t, tau, 2);
    this.arc(mark, X, Z, 5, 0.1, jade, fade, -t, tau, 4);
    for (let i = 0; i < 3; i++) {
      const a = t + (i * Math.PI) / 3;
      this.side.set(Math.cos(a), 0, Math.sin(a));
      this.arc(mark, this.side, Y, 5, 0.12, ice, fade * 0.69, a, tau);
      this.arc(mark, this.side, Y, 5 - 0.34, 0.18, jade, fade, a * 2, 1.1);
    }
    // Contagem regressiva num círculo menor, mais seis losangos apontando
    // para dentro. Só o sinal se fecha, a fronteira de perigo continua em 5.
    // Seis pétalas com farpas giram no sentido oposto ao selo.
    for (let i = 0; i < 6; i++) {
      const a = (tau * i) / 6 - t * 0.55;
      this.side.set(Math.cos(a), 0, Math.sin(a));
      this.up.set(-Math.sin(a), 0, Math.cos(a));
      this.point.copy(this.center).addScaledVector(this.side, 4.78);
      this.other.copy(this.center).addScaledVector(this.side, 2.64 + charge * 0.46);
      for (const s of [-1, 1]) {
        this.last
          .copy(this.center)
          .addScaledVector(this.side, 3.42)
          .addScaledVector(this.up, s * 0.41);
        this.dark.line(this.point, this.last, 0.14, jade, 0.78 * fade);
        this.dark.line(this.last, this.other, 0.11, jade, 0.86 * fade);
        this.light.line(this.point, this.last, 0.057, ice, 0.86 * fade);
        this.light.line(this.last, this.other, 0.052, jade, 0.72 * fade);
      }
    }
    const r = 4.35 * (1 - charge) + 0.2 + 6.2 * Math.sqrt(impact);
    this.arc(this.center, X, Z, r, 0.16, ice, 0.97 * fade);
    for (let i = 0; i < 6; i++) {
      const a = t + (i * tau) / 6;
      this.side.set(Math.cos(a), 0, Math.sin(a));
      this.up.set(-Math.sin(a), 0, Math.cos(a));
      this.point.copy(this.center).addScaledVector(this.side, r);
      this.last.copy(this.center).addScaledVector(this.side, r + 0.55);
      for (const sign of [-1, 1]) {
        this.other
          .copy(this.center)
          .addScaledVector(this.side, r + 0.33)
          .addScaledVector(this.up, 0.17 * sign);
        this.light.line(this.point, this.other, 0.095, ice, fade);
        this.light.line(this.last, this.other, 0.095, ice, fade);
      }
    }
    if (age >= 1.4) this.embers(mark, (age - 1.4) / 0.92, 5, jade, true);
    if (age >= 2.3) {
      this.embers(mark, impact, 5.25, ice, false);
      for (let i = 0; i < 3; i++) {
        const a = t + (i * Math.PI) / 3;
        this.side.set(Math.cos(a), 0, Math.sin(a));
        this.arc(mark, this.side, Y, r, 0.36, ice, fade * fade);
      }
    }
  }

  private grip(eye: Vec, target: Vec, player: Vec, age: number, linked: boolean) {
    const reach = sat(age / 1.6),
      release = sat((age - (linked ? 3.1 : 1.6)) / 0.5),
      fade = 1 - release;
    if (fade <= 0) return;
    const bound = age >= 1.6 && linked,
      t = age * 3;
    this.center.copy(bound ? player : target);
    if (age < 1.6) {
      // Raio de captura. Um jogador em voo também vê os arcos verticais.
      this.other.copy(target).addScaledVector(Y, -0.78);
      this.arc(this.other, X, Z, Math.sqrt(36 - 0.78 ** 2), 0.18, orchid, 0.87, -t, tau, 2);
      for (let i = 0; i < 2; i++) {
        this.side.set(Math.cos(t * 0.2 + i * 1.57), 0, Math.sin(t * 0.2 + i * 1.57));
        this.arc(target, this.side, Y, 6, 0.092, orchid, 0.59, t * 0.25, tau, 5);
      }
    }
    this.basis(eye, this.center);
    // Cada corda descreve seu próprio arco e enrijece ao chegar ao corpo.
    // A soltura recolhe primeiro as pontas junto dos pulsos e tornozelos.
    const n = this.low ? 31 : 58;
    for (let k = 0; k < 5; k++) {
      const a = (tau * k) / 5;
      const s = Math.cos(a),
        h = Math.sin(a);
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * (0.045 + 0.955 * reach ** 1.7) * (1 - release * release);
        const bow = Math.sin(Math.PI * u);
        const wave = Math.sin(u * 21 - t * 2 + k) * 0.57;
        const spread = (bound ? 1.75 : 5.6 - 2.4 * reach) + wave;
        const r = 0.56 + bow * spread + 1.68 * (1 - reach);
        const curl = 0.54 * Math.sin(t - u * 10) * bow;
        this.point
          .copy(eye)
          .lerp(this.center, u)
          .addScaledVector(this.side, r * s + curl * h)
          .addScaledVector(this.up, r * h - curl * s)
          .addScaledVector(Y, bow * (bound ? 0.94 : 3.4));
        if (i) {
          const w = (0.32 - 0.19 * u) * (0.9 + 0.13 * Math.sin(u * 45 - t * 4));
          this.dark.line(this.last, this.point, w, orchid, fade);
          const pulse = 0.5 + 0.5 * Math.sin(t * 4 - u * 26 + k);
          this.light.line(
            this.last,
            this.point,
            w * 2.04,
            orchid,
            fade * (0.16 + 0.5 * pulse ** 5),
          );
          if (i % 6 === 0 || i === n) {
            this.other
              .copy(this.point)
              .addScaledVector(this.axis, -0.4)
              .addScaledVector(this.side, s * 0.4)
              .addScaledVector(this.up, h * 0.4);
            this.dark.line(this.point, this.other, w * 0.7, orchid, fade);
            this.light.line(this.point, this.other, w * 0.61, pearl, fade * 0.73);
          }
        }
        this.last.copy(this.point);
      }
    }
    this.arc(eye, this.side, this.up, 2.4, 0.44, orchid, fade, t, tau, 2);
    for (const sign of [-1, 1]) {
      this.point.copy(this.center).addScaledVector(Y, sign * 0.54);
      this.arc(
        this.point,
        X,
        Z,
        1.75 - 1.12 * reach + release,
        0.104,
        orchid,
        fade,
        t * sign,
        5.65,
        4,
      );
    }
    if (release) this.embers(this.center, release, 2.6, orchid, false);
  }

  private scarring(at: Vec, amount: number) {
    const mesh = this.blocks;
    mesh.visible = amount > 0;
    if (!mesh.visible) return;
    let count = 0;
    const max = this.low ? 14 : 32;
    const time = this.time;
    // Grade estável no mundo. Só recicla fragmentos que já saíram do alcance.
    const wrap = (p: number, f: number) =>
      Math.floor(f * 50) - 24.5 + Math.floor((p - Math.floor(f * 50) + 49.5) / 50) * 50;
    for (let i = 0; i < max; i++) {
      const weight = sat(amount * max - i);
      if (weight <= 0) break;
      const x = wrap(at.x, i * 0.61803 + 0.124),
        z = wrap(at.z, i * 0.43928 + 0.34);
      const d = Math.hypot(x - at.x, z - at.z);
      const rise = 8 + amount * 8;
      const u = fract(time * (0.107 + 0.052 * fract(i * 0.729)) + i * 0.391 - at.y / rise);
      const scale = sat((d - 5) / 4) * sat((24 - d) / 3) * sat(u * 11) * sat((1 - u) * 8) * weight;
      if (scale < 0.01) continue;
      const y = at.y - 3.5 + u * rise;
      const j = Math.sin(i * 18.1 + Math.floor(time * 6) * 0.76);
      const split = j > 0.6 ? 0.44 + amount * 0.83 : 0.08;
      for (let k = 0; k < 8; k++) {
        const scar = k >= 5,
          slab = k === 4,
          edge = k === 5;
        const dx = k === 2 ? 1 : k === 3 ? -1 : 0;
        const wide = scar ? (edge ? 1.15 : 1.4 + split) : 1;
        const height = scar ? (edge ? 0.08 : 0.025) : slab ? 0.33 : 1;
        const px = x + dx + (k >= 4 ? split * (k === 7 ? -1 : 1) : j * 0.06);
        const py =
          y +
          (k === 1
            ? -1
            : k === 2
              ? -1
              : slab
                ? 0.82
                : edge
                  ? 0.61
                  : k === 6
                    ? 0.3
                    : k === 7
                      ? -0.7
                      : 0);
        this.matrix
          .makeScale(wide * scale, height * scale, (scar ? 1.04 : 1) * scale)
          .setPosition(px, py, z);
        mesh.setMatrixAt(count, this.matrix);
        const ink = scar
          ? k === 7
            ? 0x67cac2
            : 0xf04a73
          : slab
            ? 0x6d627e
            : k === 1
              ? 0x322538
              : k === 3
                ? 0x614559
                : 0x433951;
        mesh.setColorAt(count++, this.tint.setHex(ink));
      }
    }
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  }

  update(
    time: number,
    origin: Vec,
    target: Vec,
    player: Vec,
    spell: "laser" | "seal" | "grip" | null,
    age: number,
    chaos: number,
    linked = true,
  ) {
    this.time = time;
    this.core.visible = false;
    if (age >= 0) {
      if (spell === "laser" && age < 3) this.laser(origin, target, age);
      if (spell === "seal" && age < 3.2) this.seal(target, age);
      if (spell === "grip" && age < 3.6) this.grip(origin, target, player, age, linked);
    }
    this.light.flush();
    this.dark.flush();
    this.scarring(player, sat(chaos));
  }

  dispose() {
    for (const mesh of [this.light.mesh, this.dark.mesh, this.core, this.blocks]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.blocks.dispose();
  }
}
