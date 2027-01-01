import type { FlightMotion } from "./flight-motion";
import * as THREE from "three";
import { BONE_SHADOW, Sculpt, type HeroMaterial, type Surf, type Vec3 } from "./sculpt";
import type { HeroMotion } from "./hero";
import { PAT } from "./races";
import { PLUMAGE, safePlumage, type FlightFrame } from "./flight";
import { FlightFX } from "./flight-fx";

const BRASS: Surf = [.33, .56, .14, PAT.metal];
const IRON: Surf = [.42, .38, 0, PAT.metal];
const QUILL: Surf = [.46, .16, .08, PAT.fur];
const RUNE: Surf = [.23, .13, 1.45, PAT.none];
const GOLD = 0xe6b468, CYAN = 0x4cfff0;
const PRIMARIES = 12;
const featherLength = (t: number) => 1.17 + .12 * Math.sin(t * 4.4) - .31 * t;

type Arm = { side: number; joint: THREE.Bone; fan: THREE.Bone[] };

/** Uma pena tem duas faces curvas em torno da haste, com a ponta mais clara.
 * As primárias se sobrepõem ao fechar e se separam progressivamente no ar. */
function feather(sc: Sculpt, bone: number, side: number, base: Vec3, angle: number,
                 length: number, width: number, primary: boolean, n: number) {
  const co = Math.cos(angle), si = Math.sin(angle);
  const bend = length * (primary ? -.138 : -.085);
  const position = (t: number, v = 0, h = 0): Vec3 => {
    const x = t * length;
    const y = v + bend * t * t;
    return [
      base[0] + side * (x * co - y * si),
      base[1] + x * si + y * co,
      base[2] + h - length * .09 * t * t,
    ];
  };
  const profile = [.16, .74, 1, .93, .61, .29, .012];
  const body = new THREE.Color(primary ? (n % 2 ? 0x172738 : 0x25394d) : 0x385162);
  const edge = new THREE.Color(primary ? 0x36c4c6 : 0x789496);
  const shade = (x: number, y: number, _z: number, color: THREE.Color) => {
    const t = ((x - base[0]) * side * co + (y - base[1]) * si) / length;
    const v = (y - base[1]) * co - (x - base[0]) * side * si - bend * t * t;
    color.copy(body).lerp(edge, t ** 4).multiplyScalar(v > 0 ? 1 : .53);
  };
  sc.grid(profile.length, 6, (r, c) => {
    const a = c * Math.PI / 3;
    const w = profile[r] * width;
    return position(r / 6, Math.sin(a) * w, Math.cos(a) * w * .23);
  }, true, shade, QUILL, bone);
  if (primary) {
    // A haste fica em relevo nos dois lados da pena.
    for (const d of [-1, 1]) {
      const points = profile.map((w, i) => position(i / 6, 0, d * w * width * .24));
      sc.tube(points, [.008, .006, .0038, .0006], n % 3 === 0 ? GOLD : 0x49acae, n % 3 === 0 ? BRASS : QUILL, bone, { steps: 1, segs: 3 });
    }
  }
}

/** A coroa acompanha o elmo, a órbita tem seu próprio balanço. */
function crown(sc: Sculpt, orbit: number) {
  const arc = (radius: number, thickness: number, glow: boolean) => {
    const points: Vec3[] = [];
    for (let i = 0; i <= 44; i++) {
      const a = (i / 44 - .5) * 4.84;
      points.push([Math.sin(a) * radius, Math.cos(a) * radius, 0]);
    }
    sc.tube(points, [thickness], glow ? CYAN : GOLD, glow ? RUNE : BRASS, orbit, { steps: 1, segs: 5 });
  };
  arc(.203, .008, false);
  arc(.186, .0038, true);
  for (let i = -8; i <= 8; i++) {
    const a = i * .297;
    const long = i % 2 === 0;
    const h = i === 0 ? .12 : long ? .07 : .038;
    sc.crystal([Math.sin(a) * .201, Math.cos(a) * .201, 0], long ? .014 : .006, h,
      long ? GOLD : 0x54caca, long ? BRASS : RUNE, orbit, [0, 0, -a]);
  }
  // Diadema baixo entre as orelhas. A pedra acompanha a testa, a órbita
  // continua suspensa atrás da cabeça como na coroa original.
  for (const side of [-1, 1]) {
    const guard: Vec3[] = [[0,.161,.12], [.035*side,.176,.108], [.069*side,.166,.083],
      [.101*side,.144,.04], [.108*side,.138,-.03], [.083*side,.146,-.092]];
    sc.tube(guard, [.005, .008, .006, .006, .005, .003], GOLD, BRASS, 1, { segs: 5, steps: 2 });
    sc.tube([[.013*side,.172,.113], [.039*side,.191,.093], [.053*side,.22,.071]],
      [.006, .007, .0006], GOLD, BRASS, 1, { segs: 5, steps: 2 });
    sc.crystal([.066*side,.16,.085], .007, .014, CYAN, RUNE, 1);
    sc.crystal([0,.174,.122], .014, side === 1 ? .054 : .031, CYAN, RUNE, 1,
      [0, 0, side === 1 ? 0 : Math.PI]);
  }
}

/** Uma malha articulada e uma única chamada de desenho adicional, inclusive
 * para as 24 penas móveis e a órbita. Cada vértice já nasce no espaço local
 * da sua junta, por isso as matrizes inversas de repouso são identidades. */
export class DeveloperWings {
  private readonly mesh: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private readonly clearAim = { value: false };
  private readonly plume = { value: new THREE.Vector4(0,0,0,0) };
  private readonly dye = new THREE.Color();
  private lastColor = -1;
  private readonly radiance = { value: new THREE.Vector3() };
  private effects?: FlightFX;
  private dive = 0;
  private thrust = 0;
  private rush = 0;
  private impulse = 0;
  private steady = false;
  private readonly arms: Arm[] = [];
  private readonly orbit = new THREE.Bone();
  private open = 0;

  constructor(body: THREE.SkinnedMesh, spine: THREE.Bone, head: THREE.Bone, material: HeroMaterial, private readonly crowned = true) {
    const joints = [spine, head, this.orbit];
    const sc = new Sculpt();
    if (crowned) {
      this.orbit.name = "Órbita";
      head.add(this.orbit);
      this.orbit.position.set(0, .155, -.211);
      crown(sc, 2);
    }
    sc.ball([0, .185, -.155], [.102, .141, .055], 0x182635, IRON, 0, [0,0,0], true);
    sc.ring([0, .19, -.201], [.056, .075, .041], GOLD, BRASS);
    sc.ball([0, .19, -.203], [.029, .048, .023], CYAN, RUNE, 0, [0,0,0], true);
    for (const side of [-1, 1]) {
      const joint = new THREE.Bone();
      joint.name = side === 1 ? "Asa esquerda" : "Asa direita";
      spine.add(joint);
      joint.position.set(.073 * side, .197, -.159);
      const bone = joints.push(joint) - 1;
      const fan: THREE.Bone[] = [];
      this.arms.push({ joint, side, fan });
      const beam: Vec3[] = [[0,0,0], [.21*side,.142,-.056], [.49*side,.384,-.12], [.734*side,.443,-.155]];
      sc.tube(beam, [.061, .076, .077, .053], 0x192939, IRON, bone, { segs: 8 });
      for (const d of [-1, 1]) {
        const edge = beam.map(([x,y,z]): Vec3 => [x, y + .049, z + .042 * d]);
        sc.tube(edge, [.009, .017, .013, .007], GOLD, BRASS, bone, { segs: 5 });
        const line = beam.map(([x,y,z]): Vec3 => [x, y, z + .075 * d]);
        sc.tube(line, [.004, .006, .005, .003], CYAN, RUNE, bone, { segs: 4 });
      }
      for (let i = 0; i < PRIMARIES; i++) {
        const p = new THREE.Bone();
        p.name = joint.name + " · " + (i + 1);
        joint.add(p);
        const t = i / (PRIMARIES - 1);
        p.position.set((.738 - t*.302) * side, .435 - .11*t, -.15 + .094*t);
        fan.push(p);
        feather(sc, joints.push(p) - 1, side, [0,0,0], 0,
          featherLength(t), .126 - .052*t, true, i);
      }
      for (let i = 0; i < 7; i++) {
        const u = i / 6;
        feather(sc, bone, side, [side * (.081 + u*.36), u*.339, -.034 - u*.09],
          -1.53 + .188*u, .353 + u*.326, .084, false, i);
      }
      // As penas menores recobrem a junta nos dois lados.
      for (const d of [-1, 1]) for (let i = 0; i < 10; i++) {
        const u = i / 9;
        feather(sc, bone, side, [(.067 + u*.65)*side, .025 + .42*Math.sin(1.48*u), -.03 - u*.12 + .061*d],
          -1.16 + u*.76, .243 + .201*u, .056 + .032*u, false, i);
      }
      const hub: Vec3 = [.727*side, .437, -.15];
      sc.ball(hub, [.079,.065,.089], GOLD, BRASS, bone, [0,0,0], true);
      sc.ball(hub, [.039,.04,.106], CYAN, RUNE, bone, [0,0,0], true);
      sc.crystal([.706*side,.478,-.15], .047, .19, GOLD, BRASS, bone, [0,0,-.54*side]);
    }
    // Usa as cores e o relógio do próprio herói. O recorte só se aplica às
    // asas na câmera de jogo, e nunca ao corpo, à armadura ou ao palco.
    const finish = new THREE.MeshStandardMaterial({ vertexColors: true });
    finish.onBeforeCompile = (shader, renderer) => {
      material.onBeforeCompile(shader, renderer);
      shader.uniforms.uClearAim = this.clearAim;
      shader.uniforms.uAether = this.radiance;
      shader.uniforms.uPlume = this.plume;
      shader.fragmentShader = "uniform vec4 uPlume; uniform bool uClearAim;\nuniform vec3 uAether;\n" + shader.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
        if (uClearAim) {
          float d = length(vViewPosition.xy) / max(.1, vViewPosition.z);
          float coverage = smoothstep(.018,.082,d);
          if (coverage < 1.) {
            float threshold = fract(dot(floor(gl_FragCoord.xy), vec2(.625,.375)));
            if (coverage <= threshold) discard;
          }
        }`
      ).replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        // Cada primária tem a origem na junta. A luz corre pela haste até a ponta.
        float reachWing = smoothstep(.47, 1.15, abs(vRest.x));
        float energyWing = uAether.x * (reachWing * reachWing + .62 * smoothstep(1., 1.4, vSurf.z));
        vec3 skyWing = mix(vec3(.006,.85,.76),vec3(.046,.32,1.), uAether.z);
        skyWing = mix(skyWing, uPlume.rgb * (.77 + .23 * reachWing), uPlume.w);
        vec3 hueWing = mix(skyWing, vec3(1., .19 + .4 * reachWing, .012), uAether.y * (1. - .57*uPlume.w));
        float crest = smoothstep(1.,1.4,vSurf.z);
        diffuseColor.rgb = mix(diffuseColor.rgb,uPlume.rgb, uPlume.w * (crest + (1.-crest)*reachWing*.32));
        diffuseColor.rgb = mix(diffuseColor.rgb, hueWing, min(1., energyWing * 1.32));
        totalEmissiveRadiance += hueWing * energyWing * (1.42 + .58 * reachWing);
      `);
    };
    finish.customProgramCacheKey = () => "nascente-asas";
    this.mesh = new THREE.SkinnedMesh(sc.build(true), finish);
    this.mesh.name = crowned ? "Asas e coroa de ???" : "Asas do Vendaval";
    this.mesh.visible = crowned;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = body.castShadow;
    this.mesh.customDepthMaterial = BONE_SHADOW;
    this.mesh.bind(new THREE.Skeleton(joints, joints.map(() => new THREE.Matrix4())), new THREE.Matrix4());
    body.add(this.mesh);
  }

  /** Ponta da pena no espaço do mundo, usando a mesma curvatura da malha. */
  tip(arm: number, featherIndex: number, out: THREE.Vector3) {
    const { side, fan } = this.arms[arm];
    const length = featherLength(featherIndex / (PRIMARIES - 1));
    return out.set(length * side, -.138 * length, -.09 * length).applyMatrix4(fan[featherIndex].matrixWorld);
  }

  flightFX(scene: THREE.Scene, dt: number, f: FlightFrame, group: THREE.Group) {
    const color = safePlumage(f.plumage);
    if (this.lastColor !== color) {
      this.lastColor = color;
      const c = this.dye.set(PLUMAGE[color].color);
      this.plume.value.set(c.r, c.g, c.b, color === 0 ? 0 : 1);
    }
    this.dive = f.active ? f.dive : 0;
    this.thrust = f.active ? f.boost : 0;
    this.steady = f.steady;
    const k = 1 - Math.exp(-dt * 10);
    this.rush += ((f.active ? f.rush ?? 0 : 0) - this.rush) * k;
    this.impulse = !f.active || f.steady ? 0 : Math.max((f.boom ?? 0) / 3, this.impulse * Math.exp(-dt * 7));
    const intensity = f.active ? .27 + .65 * Math.min(1, f.speed / 32) + .28 * this.rush + .68 * this.impulse : 0;
    const heat = Math.max(f.reentry ?? 0, Math.max(this.dive, .84 * this.thrust) * (1 - THREE.MathUtils.smoothstep(f.altitude, .55, 1)));
    const light = this.radiance.value;
    light.x += (intensity - light.x) * k;
    light.y += (heat - light.y) * k;
    light.z = f.altitude;
    if (!this.effects && f.active && !f.steady) this.effects = new FlightFX(scene, this.tip.bind(this), this.plume);
    this.effects?.step(dt, f, group, light.y);
  }

  step(m: HeroMotion, turn: number, air?: FlightMotion, otherWings = false) {
    this.clearAim.value = m.aimClear === true;
    const fold = m.swim || m.dead || m.roll !== "none";
    const target = fold ? 0 : air?.moving ? air.lift : m.flying ? 1 : this.crowned && !m.grounded ? .27 : 0;
    this.open += (target - this.open) * (1 - Math.exp(-m.dt * 10));
    this.mesh.visible = !otherWings && (this.crowned || this.open > .018);
    if (!this.mesh.visible) return;
    const thrust = this.thrust;
    const beat = Math.max(.1, 1 - .65 * thrust - .26 * this.dive - .26 * this.rush) * (this.steady ? .48 : 1);
    const armBeat = Math.sin(m.t * 4.8) * beat;
    const spread = this.open;
    const tremor = .027 * Math.sin(m.t * 1.9);
    this.orbit.position.y = .155 + .01 * Math.sin(m.t * 2.1);
    this.orbit.rotation.z = Math.sin(m.t * .84) * .13;
    this.orbit.rotation.x = .12 + Math.sin(m.t * 1.3) * .065;
    for (const {side, joint, fan} of this.arms) {
      if (!this.crowned) joint.scale.setScalar(.12 + .88 * spread);
      if (air?.moving) {
        air.wing(side, joint, fan, spread, .19 + tremor, m.dt);
        continue;
      }
      const shoulder = .19 + tremor + spread * (-.19 + .287 * armBeat - .32 * this.impulse);
      const sweep = .32 * thrust + .15 * this.dive + .43 * this.rush + .22 * this.impulse;
      joint.rotation.set(.07, side * (.56 - spread * (.435 - sweep)),
        side * shoulder - spread * .095 * turn, "YXZ");
      for (let i = 0; i < fan.length; i++) {
        // As primárias seguem a batida com um pequeno atraso em sequência.
        const t = i / (fan.length - 1);
        const ripple = Math.sin(m.t * 4.8 - .42 - .9*t);
        const closed = -1.33 - .39*t + .019 * ripple;
        const raised = .362 - 1.87*t + .155*ripple*beat - (.22 * thrust + .17 * this.dive) * (1-t);
        fan[i].rotation.set(0, 0, side * (closed + (raised - closed)*spread - shoulder));
      }
    }
  }

  dispose() {
    this.effects?.dispose();
    this.orbit.removeFromParent();
    for (const arm of this.arms) arm.joint.removeFromParent();
    this.mesh.removeFromParent();
    this.mesh.material.dispose();
    this.mesh.skeleton.dispose();
    this.mesh.geometry.dispose();
  }
}
