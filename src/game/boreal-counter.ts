import * as THREE from "three";
import type { EclipseFight } from "./boreal";
import type { Point } from "./tempest";

const axis = new THREE.Vector3(0, 1, 0);
const { smoothstep } = THREE.MathUtils;
const vtx = /*glsl*/ `
  varying vec2 v;
  void main() {
    v = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }`;

/** O arpão prende a presa real. A bainha e as duas linhas de tensão
 * são uma única malha, sem alocar uma curva para cada fio a cada quadro. */
function lance() {
  const g = new THREE.CylinderGeometry(1, 1, 1, 24, 48, true);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getY(i);
    const r = 0.09 + Math.pow(u, 0.8) * (0.36 + 0.56 * Math.sin(u * Math.PI));
    pos.setXYZ(i, pos.getX(i) * r, pos.getY(i), pos.getZ(i) * r);
  }
  return new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 0 }, amount: { value: 0 }, tint: { value: new THREE.Color() } },
      vertexShader: vtx,
      fragmentShader: /*glsl*/ `
      varying vec2 v;
      uniform vec3 tint;
      uniform float t, amount;
      void main() {
        float f = v.x * 6.2831853 + v.y * 21. - t * 14. + .27*sin(v.y * 39. + t*8.);
        float cord = pow(abs(cos(f)), 28.);
        float filament = pow(max(0.,cos(f*3. - v.y*9. + t*7.)),46.);
        float flash = pow(max(0., cos(12.*v.y-19.*t)), 8.);
        float light = .038 + .53*cord + .21*filament + .17*flash;
        gl_FragColor = vec4(mix(tint, vec3(1.),cord*.76), amount * light);
        #include <colorspace_fragment>
      }`,
    }),
  );
}

// Membrana fina em expansão. Só a crista da onda reflete o clarão.
function pressureWave() {
  return new THREE.Mesh(
    new THREE.SphereGeometry(1, 36, 22),
    new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { amount: { value: 0 }, tint: { value: new THREE.Color() }, age: { value: 0 } },
      vertexShader: /*glsl*/ `
      varying vec3 p, n, e;
      void main() {
        p = position;
        n = normalMatrix * normal;
        vec4 mv = modelViewMatrix * vec4(position,1.);
        e = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
      fragmentShader: /*glsl*/ `
      varying vec3 p, n, e;
      uniform vec3 tint;
      uniform float age, amount;
      void main(){
        float f = abs(dot(normalize(n),normalize(e)));
        float l = sin(p.x*17. + p.z*23. + age*8.) * cos(p.y*29. - p.x*7.);
        float a = exp(-f*7.) + .45*exp(-abs(f-.27-.06*l)*52.);
        float web = pow(max(0., cos(23.*p.y + l*3. + age*6.)),12.);
        gl_FragColor = vec4(mix(tint,vec3(1.),.5*a),amount * (a*(.76+.26*l)+web*.18));
        #include <colorspace_fragment>
      }`,
    }),
  );
}

export class BorealCounter {
  private readonly thread = lance();
  private readonly core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.028, 1, 8),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }),
  );
  private readonly burst = pressureWave();
  private readonly splinters = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }),
    112,
  );
  private readonly center = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly obj = new THREE.Object3D();
  private impactId?: EclipseFight["response"];
  private readonly parts = [this.thread, this.core, this.burst, this.splinters];

  constructor(scene: THREE.Scene) {
    this.splinters.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const color = new THREE.Color();
    for (let i = 0; i < 112; i++)
      this.splinters.setColorAt(i, color.setHex([0xffffff, 0x86deff, 0xffc478, 0x477ca6][i % 4]));
    for (const o of this.parts) {
      o.visible = false;
      o.renderOrder = 8;
      o.frustumCulled = false;
      scene.add(o);
    }
  }

  update(
    f: EclipseFight | undefined,
    p: Point,
    mouth: THREE.Vector3,
    low: boolean,
    steady: boolean,
  ) {
    for (const o of this.parts) o.visible = false;
    const c = f?.response;
    if (!f || !c) {
      this.impactId = undefined;
      return;
    }
    const harpoon = c.kind === "harpoon";
    const t = f.time - c.start,
      release = harpoon ? f.time - c.impact : t;
    if (release > 1.2) return;
    const tint = c.perfect ? 0xffb441 : 0x51f1ff;
    if (harpoon && release < 0.45) {
      const line = this.thread;
      const u = smoothstep(t, 0, Math.min(0.16, c.impact - c.start));
      const opacity = 1 - smoothstep(release, 0.12, 0.45);
      line.position.set(p.x, p.y + 1.32, p.z);
      this.dir.subVectors(mouth, line.position);
      line.position.addScaledVector(this.dir, u * 0.5);
      line.scale.y = this.dir.length() * u;
      line.quaternion.setFromUnitVectors(axis, this.dir.normalize());
      line.material.uniforms.t.value = t;
      line.material.uniforms.amount.value = opacity;
      line.material.uniforms.tint.value.setHex(tint);
      this.core.position.copy(line.position);
      this.core.quaternion.copy(line.quaternion);
      this.core.scale.y = line.scale.y;
      this.core.material.color.setHex(c.perfect ? 0xfff4ad : 0xc4ffff);
      this.core.material.opacity = opacity;
      line.visible = this.core.visible = u > 0;
    }
    if (release < 0) return;
    if (this.impactId !== c) {
      this.impactId = c;
      if (harpoon) this.center.copy(mouth);
      else this.center.set(p.x, p.y + 0.96, p.z);
    }
    const age = Math.min(1, release / 1.2);
    const radius = 1 - (1 - age) ** 2.5;
    const shell = this.burst;
    shell.position.copy(this.center);
    shell.scale.setScalar(0.5 + radius * (harpoon ? 17 : 6));
    shell.scale.y *= harpoon ? 0.78 : 1.42;
    shell.material.uniforms.tint.value.setHex(tint);
    shell.material.uniforms.amount.value = (steady ? 0.34 : 0.78) * (1 - smoothstep(age, 0, 0.64));
    shell.material.uniforms.age.value = age;
    shell.visible = age < 0.64;
    const chips = this.splinters,
      o = this.obj;
    chips.visible = true;
    chips.count = low ? 58 : 112;
    chips.material.opacity = 1 - smoothstep(age, 0.48, 1);
    for (let i = 0; i < chips.count; i++) {
      const a = i * 2.39996 + (harpoon ? 0 : age * 4.5);
      const seed = ((i * 73) % 109) / 109,
        height = ((i * 47) % 83) / 83;
      const d = harpoon ? radius * (5 + 14 * seed) : 0.7 + seed * 2 + age;
      const y = harpoon
        ? radius * (height * 20 - 5) - 10 * age * age
        : (height - 0.55) * 7 + age * 12;
      o.position.set(Math.cos(a) * d, y, Math.sin(a) * d).add(this.center);
      this.dir
        .set(Math.cos(a), harpoon ? height * 1.8 - 0.4 - age * 2 : 3, Math.sin(a))
        .normalize();
      o.quaternion.setFromUnitVectors(axis, this.dir);
      const w = (harpoon ? 0.12 : 0.053) * (seed + 0.15);
      o.scale.set(w, w * (2 + (1 - age) * 8), w);
      o.updateMatrix();
      chips.setMatrixAt(i, o.matrix);
    }
    chips.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const o of this.parts) {
      o.removeFromParent();
      o.geometry.dispose();
      o.material.dispose();
    }
    this.splinters.dispose();
  }
}
