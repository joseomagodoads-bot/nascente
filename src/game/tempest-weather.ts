import * as THREE from "three";
import type { Atmosphere } from "./atmosphere";

type Weather = { rain: number; storm: number; blood: number; flash: number };
type Sheet = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
const DROPS = 1560, BANKS = 54, STEPS = 40;
const { smoothstep } = THREE.MathUtils;

// Cada lote partilha um único material e um único buffer. Os vértices guardam
// a semente em coordenadas do mundo. No modo leve basta encurtar a faixa.
function field(count: number) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 12);
  const corners = new Float32Array(count * 8);
  const indices = new Uint16Array(count * 6);
  let state = 6049;
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < count; i++) {
    const x = random(), y = random(), z = random();
    const first = i * 4;
    for (let j = first; j < first + 4; j++) {
      positions[j * 3] = x;
      positions[j * 3 + 1] = y;
      positions[j * 3 + 2] = z;
      corners[j * 2] = (j & 1) * 2 - 1;
      corners[j * 2 + 1] = (j & 2) / 2;
    }
    indices.set([first, first + 1, first + 2, first + 2, first + 1, first + 3], i * 6);
  }
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(corners, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

const RAIN_VERT = /* glsl */ `
  uniform vec3 uWind;
  uniform float uStrength, uGust;
  varying vec2 vMark;
  void main() {
    // A posição não acompanha a câmera. Só a janela de reciclagem a segue.
    vec3 extent = vec3(26.,16.,26.);
    float speed = .9 + .2 * fract(dot(position, vec3(7.7,13.1,53.6)));
    vec3 p = mod(position * extent + uWind * speed
               - cameraPosition + .5 * extent, extent) - .5 * extent;
    vec3 eye = mat3(viewMatrix) * p;
    vec3 streak = mat3(viewMatrix) * vec3(uGust, 1., .44 * uGust);
    vec2 across = vec2(-streak.y, streak.x) / max(.01, length(streak.xy));
    float fade = smoothstep(1.3,4.,-eye.z) * (1.-smoothstep(9.,13.,length(p.xz)))
               * (1.-smoothstep(6.,8.,abs(p.y)));
    eye += streak * (uv.y - .5) * (.30 + position.z * .43);
    eye.xy += across * uv.x * (.011 - eye.z * .0013);
    vMark = vec2(uv.x, fade * uStrength * (.94 - .71 * uv.y));
    gl_Position = projectionMatrix * vec4(eye,1.);
  }
`;

const RAIN_FRAG = /* glsl */ `
  varying vec2 vMark;
  uniform vec3 uTint;
  void main() {
    gl_FragColor = vec4(uTint, vMark.y * (1. - abs(vMark.x)));
    #include <colorspace_fragment>
  }
`;

const CLOUD_VERT = /* glsl */ `
  uniform vec2 uDrift;
  uniform float uDensity;
  varying vec2 vPoint, vSeed;
  varying float vFade;
  void main() {
    vec2 offset = mod(position.xz * 300. + uDrift * (.7 + position.y * .54)
                   - cameraPosition.xz + 150., 300.) - 150.;
    vec3 p = vec3(offset.x, 135. + position.y * 50. - cameraPosition.y, offset.y);
    vec3 eye = mat3(viewMatrix) * p;
    float size = 35. + 25. * fract(position.z * 57.);
    vPoint = vec2(uv.x, 2. * uv.y - 1.);
    vSeed = position.xz;
    // Longe do herói os bancos são densos. Perto, abrem corredores de
    // visibilidade antes de cruzar o plano da câmera.
    vFade = smoothstep(14., 53., -eye.z) * (1.-smoothstep(104.,149.,length(offset))) * uDensity;
    float tilt = abs(p.y) / max(length(p),.01);
    eye.xy += vPoint * size * vec2(1., .35 + tilt * .44);
    if (vFade < .001) eye.xy = vec2(0.);
    gl_Position = projectionMatrix * vec4(eye,1.);
  }
`;

const CLOUD_FRAG = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec2 uDrift;
  uniform vec3 uBed, uRim;
  uniform float uLite;
  varying vec2 vPoint, vSeed;
  varying float vFade;
  void main() {
    float shell = 1. - dot(vPoint,vPoint);
    if (shell <= .0) discard;
    vec2 p = vSeed + vPoint * vec2(.174,.092);
    vec3 wind = texture2D(uNoise,p + uDrift * .0004).rgb - .5;
    float roll = dot(wind, vec3(1.06,.65,.38));
    if (uLite < .5) {
      vec3 eddy = texture2D(uNoise, p * 3.1 + wind.gb * .14 - uDrift * .0009).rgb - .5;
      roll += dot(eddy, vec3(.48,.31,.19));
    }
    float body = smoothstep(.08,.96,shell + .92 * roll) * smoothstep(.0,.35,shell);
    float light = clamp(.56 + .52 * vPoint.y + .75 * roll - .25 * body, .0, 1.);
    gl_FragColor = vec4(mix(uBed, uRim, light), body * vFade);
    #include <colorspace_fragment>
  }
`;

// O raio atmosférico fica preso ao mundo até o último pulso. As ramificações
// começam nos mesmos vértices do tronco. Não é uma área de dano do chefe.
const BOLT_VERT = /* glsl */ `
  varying vec2 vBolt;
  void main() {
    vec4 p = modelViewMatrix * vec4(position,1.);
    p.x += uv.x * uv.y * 2.7;
    vBolt = uv;
    gl_Position = projectionMatrix * p;
  }
`;

const BOLT_FRAG = /* glsl */ `
  varying vec2 vBolt;
  uniform float uFlash;
  void main() {
    float arc = abs(vBolt.x);
    float halo = 1. - arc;
    // Um filamento que ocuparia menos de um pixel continua legível no celular.
    float core = 1. - smoothstep(.018, clamp(fwidth(vBolt.x), .147, .72), arc);
    vec3 light = mix(vec3(.09,.42,1.),vec3(.93,1.,1.),core);
    gl_FragColor = vec4(light, (core + .38 * halo * halo) * uFlash * min(1.,vBolt.y * 1.7));
    #include <colorspace_fragment>
  }
`;

function sheet(scene: THREE.Scene, name: string, order: number, geo: THREE.BufferGeometry,
  uniforms: Record<string, THREE.IUniform>, vertexShader: string, fragmentShader: string) {
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms, depthWrite: false, transparent: true, side: THREE.DoubleSide,
  });
  material.forceSinglePass = true;
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.renderOrder = order;
  mesh.visible = false;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

const release = (mesh: Sheet) => {
  mesh.removeFromParent();
  mesh.geometry.dispose();
  mesh.material.dispose();
};

const BASE = new THREE.Color(0x32435c);
const EDGE = new THREE.Color(0x97afc2);
const ELECTRIC = new THREE.Color(0xc2edff);
const RUBY = new THREE.Color(0xb94547);
const RAIN = new THREE.Color(0xaecce2);

export class TempestWeather {
  private readonly air: Atmosphere;
  private readonly rain: Sheet;
  private readonly clouds: Sheet;
  private readonly bolt: Sheet;
  private readonly direction = new THREE.Vector3();
  private sheltered = false;
  private nextRoof = 0;
  private roofX = NaN;
  private roofY = NaN;
  private roofZ = NaN;
  private nextBolt = 0;

  constructor(scene: THREE.Scene, air: Atmosphere) {
    this.air = air;
    this.rain = sheet(scene, "Chuva", 10.3, field(DROPS), {
      uWind: { value: new THREE.Vector3() }, uTint: { value: new THREE.Color() },
      uGust: { value: 0 }, uStrength: { value: 0 },
    }, RAIN_VERT, RAIN_FRAG);
    this.clouds = sheet(scene, "Bancos de tempestade", 10.1, field(BANKS), {
      uNoise: air.sky.uNoise, uDrift: { value: new THREE.Vector2() }, uDensity: { value: 0 },
      uBed: { value: new THREE.Color() }, uRim: { value: new THREE.Color() }, uLite: { value: 0 },
    }, CLOUD_VERT, CLOUD_FRAG);
    this.bolt = sheet(scene, "Relâmpago", 10.05, field(STEPS * 2), {
      uFlash: { value: 0 },
    }, BOLT_VERT, BOLT_FRAG);
    this.bolt.material.blending = THREE.AdditiveBlending;
  }

  private strike(camera: THREE.PerspectiveCamera) {
    const d = camera.getWorldDirection(this.direction);
    const yaw = Math.atan2(d.x, d.z) + (Math.random() - .5) * .58;
    const reach = 75 + 49 * Math.random();
    this.bolt.position.set(camera.position.x + Math.sin(yaw) * reach, 188, camera.position.z + Math.cos(yaw) * reach);
    this.bolt.rotation.y = yaw;
    const p = this.bolt.geometry.getAttribute("position");
    const uv = this.bolt.geometry.getAttribute("uv");
    let start = 0;
    for (let branch = 0; branch < 5; branch++) {
      const fork = (3 + branch * 6) * 4;
      let x = branch ? p.getX(fork) : 0;
      let y = branch ? p.getY(fork) : 0;
      let z = branch ? p.getZ(fork) : 0;
      const sign = branch % 2 ? 1 : -1;
      const count = branch ? STEPS / 4 : STEPS;
      for (let i = 0; i < count; i++) {
        const width = (branch ? .55 : 1.) * (1 - .69 * i / count);
        p.setXYZ(start, x, y, z);
        p.setXYZ(start + 1, x, y, z);
        x += (Math.random() - .5) * 6.3 + sign * (branch ? 2.15 : .25);
        y -= (branch ? .3 : 1.25) + Math.random() * 2;
        z += (Math.random() - .5) * 3;
        p.setXYZ(start + 2, x, y, z);
        p.setXYZ(start + 3, x, y, z);
        uv.setY(start, width);
        uv.setY(start + 1, width);
        uv.setY(start + 2, width * .97);
        uv.setY(start + 3, width * .97);
        start += 4;
      }
    }
    p.needsUpdate = true;
    uv.needsUpdate = true;
  }

  update(camera: THREE.PerspectiveCamera, dt: number, t: number, weather: Weather, low: boolean, steady: boolean,
    roof: (x: number, y: number, z: number) => boolean): void {
    const { x, y, z } = camera.position;
    const sky = this.air.sky;
    const open = sky.uFirmament.value.y;
    const below = open * (1 - smoothstep(y, 181, 226));
    const rain = weather.rain * below;
    const storm = weather.storm * below;
    const flash = steady ? 0 : weather.flash * storm;
    const blood = sky.uMoon.value < 0 ? 0 : weather.blood * open;
    this.air.applyWeather(rain, storm, blood, flash);

    const speed = steady ? .45 : 1;
    const density = Math.max(rain * .54, storm);
    this.clouds.visible = density > .01;
    if (this.clouds.visible) {
      const u = this.clouds.material.uniforms;
      const light = .30 + .70 * sky.uDay.value;
      u.uDrift.value.x -= dt * speed * (1.4 + storm * 4.2);
      u.uDrift.value.y = u.uDrift.value.x * .44;
      u.uDensity.value = density * (low ? .68 : .49) * (1 - flash * .47);
      u.uLite.value = low ? 1 : 0;
      u.uBed.value.copy(BASE).multiplyScalar(light).lerp(RUBY, blood * .21).lerp(ELECTRIC, flash * .21);
      u.uRim.value.copy(EDGE).multiplyScalar(light).lerp(RUBY, blood * .42).lerp(ELECTRIC, flash * .74);
      this.clouds.geometry.setDrawRange(0, (low ? BANKS / 2 : BANKS) * 6);
    }

    const strength = rain * (1 - smoothstep(y, 139, 171));
    if (strength > .01) {
      const cx = Math.floor(x), cy = Math.floor(y), cz = Math.floor(z);
      if (t >= this.nextRoof || cx !== this.roofX || cy !== this.roofY || cz !== this.roofZ) {
        this.sheltered = roof(x, y, z);
        this.nextRoof = t + .2;
        this.roofX = cx;
        this.roofY = cy;
        this.roofZ = cz;
      }
    } else this.nextRoof = 0;
    this.rain.visible = strength > .01 && !this.sheltered;
    if (this.rain.visible) {
      const u = this.rain.material.uniforms;
      const gust = .085 + storm * (.20 + .075 * Math.sin(t * 1.6) * speed);
      const fall = dt * speed * (15 + 8 * storm);
      u.uGust.value = gust;
      u.uWind.value.x -= fall * gust;
      u.uWind.value.y -= fall;
      u.uWind.value.z = u.uWind.value.x * .44;
      u.uStrength.value = strength * (steady ? .41 : low ? .92 : .73);
      u.uTint.value.copy(RAIN).multiplyScalar(.42 + .58 * sky.uDay.value).lerp(RUBY, blood * .28).lerp(ELECTRIC, flash);
      this.rain.geometry.setDrawRange(0, (low || steady ? 460 : DROPS) * 6);
    }

    this.bolt.visible = flash > .015;
    if (this.bolt.visible) {
      if (t >= this.nextBolt) this.strike(camera);
      this.nextBolt = t + .8;
      this.bolt.material.uniforms.uFlash.value = flash;
    }
  }

  dispose(): void {
    release(this.rain);
    release(this.clouds);
    release(this.bolt);
  }
}
