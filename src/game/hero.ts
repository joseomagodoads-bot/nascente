import { LegendRig, legendPose, rigged } from "./legend-rig";
import type { Stage as LegendStage } from "./legend-stage";
import { isDeveloper, OWNER_EDITION } from "./developer";
import { FelineMotion, felineDims, felineRest } from "./developer-skin";
import { DeveloperWings } from "./developer-wings";
import { HeroRepeater } from "./hero-repeater";
import { FlightMotion } from "./flight-motion";
import type { FlightFrame } from "./flight";
import { HeroFocus } from "./hero-focus";
import { presetNumber, acquireHD, type PreparedHD } from "./hd-model";
import { DISPLAY, present, type DisplayPose } from "./hero-reference";
import { shadeCharacter } from "./character-shade";
import * as THREE from "three";
import { classById, type Stance } from "@/game/classes";
import { CH, CHANNELS, applyKey, sampleClip, type Key, type Pose } from "@/game/clips";
import { ArmorView } from "@/game/hero-armor";
import type { Kit } from "@/game/kit";
import { BONES, buildBody, buildAccessories, buildSkeleton, dimsOf, heightOf, type BoneId, type Dims, type Soulful } from "@/game/hero-body";
import { buildRegalia } from "@/game/regalia";
import { rollSpin, rollTuck } from "@/game/motion";
import { BONE_SHADOW, makeHeroMaterial, type HeroMaterial } from "@/game/sculpt";
import { buildWeapon, type WeaponModel } from "@/game/weapons";

const TAU = Math.PI * 2;
const FLIGHT_AXIS = new THREE.Vector3(0, 0, 1);

export type HeroMotion = {
  t: number;
  dt: number;
  /** Fase do passo em radianos. Avança pela distância andada, não pelo relógio. */
  phase: number;
  speed: number;
  grounded: boolean;
  vy: number;
  /** Direção do passo em relação ao corpo: 0 em frente, ±π de costas. */
  strafe?: number;
  /** Elevação em radianos, positiva para o céu. */
  attackPitch?: number;
  roll: "none" | "roll" | "back";
  rollU: number;
  /** Golpe, dom, queda ou gesto, com a fração já tocada. */
  clip?: { id: string; u: number; left?: boolean } | null;
  /** Susto do dano: soma por cima do que estiver tocando. */
  flinch?: { id: string; u: number } | null;
  dead?: { id: string; u: number } | null;
  glide?: boolean;
  /** Voo sustentado pelas asas ou pela corrente da tempestade. */
  flying?: boolean;
  flight?: FlightFrame;
  legend?: LegendStage;
  /** Segundos estimados até a plataforma sob a trajetória. */
  approach?: number;
  /** Mantém o centro da mira visível em terceira pessoa. */
  aimClear?: boolean;
  steady?: boolean;
  /** Tempo no palco da seleção, ausente durante a partida. */
  portraitAge?: number;
  /** O golpe em `clip` é uma cambalhota: o corpo gira em torno do quadril, não dos pés. */
  tumble?: boolean;
  /** Dentro d'água: o jeito de nadar, a fase da braçada e o rumo para baixo. */
  swim?: { mode: "boia" | "nado" | "mergulho" | "arranco" | "salto"; phase: number; tilt: number; u: number } | null;
  /** Já em combate: arma em guarda. Fora dele, o corpo relaxa. */
  alert?: number;
};

type StanceDef = {
  idle: Key;
  /** Corrida: braços e arma. */
  run: Key;
  /** Quanto cada braço balança na corrida. */
  swing: [number, number];
  /** Inclinação lateral da arma em guarda, em radianos. */
  cant?: number;
  /** Rotação do cabo na palma para mostrar a face da lâmina. */
  twist?: number;
};

const STANCES: Record<Stance, StanceDef> = {
  guard: {
    idle: { r: [0.22, -0.08, -0.36, 1.13], l: [0.19, 0.04, 0.34, 1.19], s: [0.045, -0.22, 0], g: [0.24, -0.19], b: 2.67, c: 3.1 },
    run: { r: [0.05, 0, -0.35, 0.95], l: [0.6, 0, 0.12, 1.35], s: [0.1, -0.1, 0], b: 1.2, c: 3.1 },
    swing: [0.45, 0.12],
  },
  heavy: {
    idle: { r: [0.55, 0.49, -0.07, 1.42], l: [0.6, 0, 0.1, 1.2], s: [0.12, -0.25, 0], g: [0.36, -0.28], p: 0.06, b: 2.59, c: 3 },
    run: { r: [0.38, 0.57, -0.13, 1.4], l: [0.5, 0, 0.1, 1.2], s: [0.14, -0.2, 0], b: 2.43, c: 3 },
    cant: 0.98,
    twist: 1.15,
    swing: [0.1, 0.1],
  },
  katana: {
    idle: { r: [0.59, 0.71, -0.07, 1.1], l: [0.6, 0, -0.1, 0.9], s: [0.1, -0.22, 0], g: [0.42, -0.34], b: 1.94, c: 2.2 },
    run: { r: [0.39, 0.55, -0.03, 1.23], l: [0.2, 0, 0.2, 1.1], s: [0.18, -0.35, 0], b: 1.5, c: 2 },
    cant: 0.97,
    swing: [0.08, 0.7],
  },
  low: {
    idle: { r: [0.35, 0, -0.35, 1.25], l: [0.75, 0, 0.2, 1.15], s: [0.32, -0.35, 0], g: [0.72, -0.42], b: 1.85, c: 1.9, h: [-0.2, 0.25] },
    run: { r: [-0.95, 0, -0.35, 0.25], l: [-0.95, 0, 0.35, 0.25], s: [0.42, 0, 0], b: 5.1, c: 5.1 },
    swing: [0.1, 0.1],
  },
  fists: {
    idle: { r: [0.7, 0, 0.05, 1.95], l: [1.05, 0, -0.02, 1.45], s: [0.12, -0.45, 0], g: [0.45, -0.32], b: 1.6, c: 1.6 },
    run: { r: [0.2, 0, -0.18, 1.6], l: [0.2, 0, 0.18, 1.6], s: [0.12, 0, 0], b: 1.6, c: 1.6 },
    swing: [0.85, 0.85],
  },
  pole: {
    idle: { r: [-0.11, 0.54, -0.29, 1.22], l: [0.9, 0, 0.1, 0.6], s: [0.1, -0.35, 0], g: [0.42, -0.32], b: 2.34, c: 1.7 },
    run: { r: [-0.13, 0.49, -0.25, 1.28], l: [0.5, 0, 0.2, 0.9], s: [0.12, -0.25, 0], b: 2.22, c: 1.7 },
    swing: [0.1, 0.5],
  },
  fence: {
    idle: { r: [0.95, -0.5, -0.05, 0.75], l: [-0.35, 0, 0.75, 1.5], s: [0.0, 0.62, 0], g: [-0.32, 0.45], b: 1.72, c: 3 },
    run: { r: [0.35, 0, -0.25, 0.9], l: [0, 0, 0.3, 1.1], s: [0.1, 0.1, 0], b: 1.3, c: 3 },
    swing: [0.3, 0.7],
  },
  bow: {
    idle: { r: [0.15, 0, -0.28, 0.9], l: [0.55, 0, 0.2, 0.55], s: [0.05, -0.4, 0], g: [0.28, -0.2], b: 1.4, c: 2.75 },
    run: { r: [0.15, 0, -0.2, 1.3], l: [0.25, 0, 0.3, 0.7], s: [0.12, 0, 0], b: 1.4, c: 2.2 },
    swing: [0.75, 0.2],
  },
  guns: {
    idle: { r: [0.45, 0, -0.28, 1.05], l: [0.3, 0, 0.3, 1], s: [0.03, -0.15, 0], g: [0.22, -0.18], p: 0.08, b: 1.8, c: 1.5 },
    run: { r: [0.1, 0, -0.3, 1.5], l: [0.1, 0, 0.3, 1.5], s: [0.14, 0, 0], b: 2.4, c: 2.4 },
    swing: [0.5, 0.5],
  },
  staff: {
    idle: { r: [0.5, 0, -0.5, 0.75], l: [0.1, 0, 0.24, 0.65], s: [0.05, -0.2, 0], g: [0.2, -0.14], b: 3.08, c: 3 },
    run: { r: [0.15, 0, -0.4, 0.8], l: [0.1, 0, 0.2, 1.1], s: [0.12, -0.1, 0], b: 2.1, c: 3 },
    swing: [0.25, 0.8],
  },
  tome: {
    idle: { r: [0.4, 0, -0.35, 1.15], l: [0.55, 0, 0.2, 1.2], s: [0.04, -0.12, 0], g: [0.2, -0.14], b: 2.7, c: 3, o: [0, 0.9] },
    run: { r: [0.1, 0, -0.3, 1.1], l: [0.35, 0, 0.35, 1.2], s: [0.12, 0, 0], b: 2.2, c: 3, o: [0, 0.6] },
    swing: [0.6, 0.35],
  },
  lute: {
    idle: { r: [0.2, 0, 0.12, 1.35], l: [0.7, 0, 0.35, 1.45], s: [0.03, -0.1, 0.03], g: [0.24, -0.12], b: 1.6, c: 2, o: [0.4, 0.3] },
    run: { r: [0.2, 0, 0.1, 1.35], l: [0.65, 0, 0.35, 1.45], s: [0.12, 0, 0], b: 1.6, c: 2, o: [0.4, 0.3] },
    swing: [0.15, 0.1],
  },
  scythe: {
    idle: { r: [0.67, 0.26, -0.07, 1.41], l: [0.5, 0, 0.0, 0.8], s: [0.12, -0.2, 0], g: [0.32, -0.24], b: 2.45, c: 3 },
    run: { r: [0.58, 0.34, -0.07, 1.35], l: [0.2, 0, 0.2, 1], s: [0.2, -0.45, 0], b: 2.29, c: 3 },
    cant: 0.88,
    twist: 1.34,
    swing: [0.08, 0.6],
  },
  casual: {
    idle: { r: [0.2, 0, -0.24, 0.85], l: [0.08, 0, 0.22, 0.5], s: [0.04, -0.12, 0], g: [0.2, -0.14], b: 2.2, c: 1.6 },
    run: { r: [0.1, 0, -0.25, 1.15], l: [0.1, 0, 0.22, 1.2], s: [0.12, 0, 0], b: 1.9, c: 1.6 },
    swing: [0.65, 0.75],
  },
};

const ZERO = new Float32Array(CHANNELS);

/** Malhas prontas por aparência, com contagem de uso: a sombra do ninja usa a mesma do dono. */
const cache = new Map<string, { body: THREE.BufferGeometry; weapon: WeaponModel; uses: number }>();

/** Insígnias da prancha mais as peças modeladas, numa malha só. */
function dressCast(s: Soulful, d: Dims, rest: Parameters<typeof buildBody>[2]) {
  const base = buildAccessories(s, d, rest);
  const all = buildRegalia(s, base.index?.count ? base : undefined);
  if (!all) return base;
  base.dispose();
  return all;
}

function take(s: Soulful, d: Dims, rest: Parameters<typeof buildBody>[2], cast: boolean) {
  const feline = cast && isDeveloper(s);
  const key = `${feline ? "feline" : cast ? "gear" : "custom"}|${s.race}|${s.cls}|${Object.values(s.look).join()}`;
  let hit = cache.get(key);
  if (!hit) {
    const body = feline ? new THREE.BufferGeometry() :
      cast ? dressCast(s, d, rest) : shadeCharacter(buildBody(s, d, rest));
    hit = { body, weapon: buildWeapon(classById(s.cls)), uses: 0 };
    cache.set(key, hit);
  }
  hit.uses++;
  return { key, ...hit };
}

function release(key: string) {
  const hit = cache.get(key);
  if (!hit || --hit.uses > 0) return;
  hit.body.dispose();
  hit.weapon.main.dispose();
  hit.weapon.off?.dispose();
  cache.delete(key);
}

const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const v3 = new THREE.Vector3();
const v4 = new THREE.Vector3();
const m1 = new THREE.Matrix4();
const m2 = new THREE.Matrix4();
const q1 = new THREE.Quaternion();
const e1 = new THREE.Euler();

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (x: number, a: number, b: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Canais que dão voltas inteiras. Nadando, os braços também dão. */
const SPINS = [CH.t, CH.f, CH.q];
const SPINS_WET = [CH.t, CH.f, CH.q, CH.rx, CH.lx];

/** O corpo do herói: um osso só por junta, uma malha com pele e a arma na mão. */
export class Hero {
  readonly group = new THREE.Group();
  readonly bones: Record<BoneId, THREE.Bone>;
  readonly dims: Dims;
  readonly height: number;
  readonly mesh: THREE.SkinnedMesh;
  readonly material: HeroMaterial;
  readonly steel: HeroMaterial;
  readonly weapon: WeaponModel;
  /** Pontas do rastro da arma. */
  readonly tipR = new THREE.Object3D();
  readonly rootR = new THREE.Object3D();
  readonly tipL = new THREE.Object3D();
  readonly rootL = new THREE.Object3D();
  private spin = new THREE.Group();
  private frame = new THREE.Group();
  private armR = new THREE.Group();
  private armL = new THREE.Group();
  private float: THREE.Mesh | null = null;
  private shield: THREE.Mesh | null = null;
  private net: THREE.Mesh | null = null;
  private readonly protection: ArmorView;
  private releaseHD?: () => void;
  private arrow: THREE.Mesh | null = null;
  private string: THREE.Line | null = null;
  private lash: Lash | null = null;
  private stance: StanceDef;
  private display?: DisplayPose;
  private displayAmount = 0;
  private focus?: HeroFocus;
  private wings?: DeveloperWings;
  private regalia?:LegendRig;
  private magicWeapon=false;
  dragonJaw(out:THREE.Vector3){return this.regalia?.mouth(out);}
  private feline?: FelineMotion;
  private readonly nativeSpan: number;
  private repeater?: HeroRepeater;
  private flightMotion?: FlightMotion;
  private chestProp?: THREE.Mesh;
  private tool: THREE.Object3D | null = null;
  private two: boolean;
  private key: string;
  private base: Pose = new Float32Array(CHANNELS);
  private aim: Pose = new Float32Array(CHANNELS);
  private cur: Pose = new Float32Array(CHANNELS);
  private flinch: Pose = new Float32Array(CHANNELS);
  private ik = 0;
  private fresh = true;
  private blinkAt = 2;
  private pivotY: number;
  private hipY: number;
  private draw = 0;
  private lastYaw = 0;
  private swayY = 0;
  private lastVy = 0;
  /** Corpo deitado pela água; entra e sai devagar. */
  private prone = 0;
  private handsBusy = false;

  constructor(readonly soul: Soulful, o: { shadow?: boolean; ghost?: number; model?: PreparedHD; summoned?: boolean } = {}) {
    const cls = classById(soul.cls);
    const personal = OWNER_EDITION && isDeveloper(soul) && !o.summoned && (!!o.model || typeof window !== "undefined");
    this.dims = personal ? felineDims(dimsOf(soul)) : dimsOf(soul);
    this.height = heightOf(soul);
    this.stance = STANCES[cls.stance];
    const { bones, rest } = buildSkeleton(this.dims);
    this.bones = bones;
    if (personal) this.feline = new FelineMotion(bones);
    const preset = presetNumber(soul);
    this.material = makeHeroMaterial();
    this.steel = makeHeroMaterial();
    // O jogador, inclusive uma alma antiga personalizada, só entra após
    // a composição HD. A escultura sem textura serve para invocações
    // independentes e simulações sem navegador, nunca para troca de raça.
    const model = o.model ?? (o.summoned || typeof window === "undefined"
      ? undefined : acquireHD(preset, this.material, o.ghost, soul));
    this.releaseHD = model?.release;
    const got = take(soul, this.dims, rest, !!model);
    this.key = got.key;
    this.weapon = got.weapon;
    this.two = got.weapon.grip2 !== null;
    // A guarda das armas longas já define o eixo e a distância entre as duas mãos.
    if (personal) this.display = felineRest;
    else if (model && preset && !this.two) this.display = DISPLAY[soul.cls];
    if (o.ghost !== undefined) {
      for (const m of [this.material, this.steel]) {
        m.color.set(0x15131c);
        m.tint.rim.value.set(o.ghost).multiplyScalar(1.6);
        m.tint.fade.value = 0.72;
      }
    }
    this.mesh = new THREE.SkinnedMesh(model?.body ?? got.body, model?.material ?? this.material);
    this.mesh.name = personal ? "Gata do Brasil" : model ? "Elenco HD " + preset : "Personalizado";
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = o.shadow !== false;
    this.mesh.customDepthMaterial = BONE_SHADOW;
    this.mesh.add(bones.hips);
    // O centro dos olhos vem das pálpebras esculpidas de cada rosto.
    if (model && preset) {
      const { position, skinIndex } = model.body.attributes;
      let y = 0, count = 0;
      for (let j = 0; j < position.count; j++) {
        if (skinIndex.getX(j) !== 4) continue;
        y += position.getY(j);
        count++;
      }
      if (count) bones.lids.position.y = y / count - rest.head[1];
    }
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(BONES.map((b) => bones[b])));

    this.pivotY = rest.hips[1] * 0.98;
    this.hipY = rest.hips[1];
    this.spin.position.y = this.pivotY;
    this.frame.position.y = -this.pivotY;
    this.frame.add(this.mesh);
    this.spin.add(this.frame);
    this.group.add(this.spin);
    this.group.scale.setScalar(this.height);
    this.nativeSpan = model ? 1 : 1.4;
    bones.wingL.scale.setScalar(this.nativeSpan);
    bones.wingR.scale.setScalar(this.nativeSpan);

    const w = this.weapon;
    // A arma não estica com a raça: um gigante usa a mesma espada, um pouco maior.
    const fit = (this.height ** 0.45 / this.height) * 1.04;
    for (const g of [this.armR, this.armL]) {
      g.position.set(0, -0.045, 0.004);
      g.scale.setScalar(fit);
    }
    bones.wristR.add(this.armR);
    bones.wristL.add(this.armL);
    const part = (geo: THREE.BufferGeometry, on: THREE.Object3D) => {
      const m = new THREE.Mesh(geo, this.steel);
      m.castShadow = o.shadow !== false;
      on.add(m);
      return m;
    };
    if (w.hold === "chest") {
      const m = this.chestProp = part(w.main, bones.spine);
      m.position.set(-0.03, 0.05, 0.16 + (this.dims.bulk - 1) * 0.06);
      m.rotation.set(-0.12, 0.05, -1.05);
      m.scale.setScalar(1.05);
      m.add(this.tipR, this.rootR);
    } else if (w.hold === "left") {
      part(w.main, this.armL);
      this.arrow = part(w.off!, bones.wristR);
      this.arrow.position.set(0, -0.06, 0.02);
      this.string = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xf0e8d0 }));
      this.string.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0.72, -0.1, 0, 0, -0.1, 0, -0.72, -0.1]), 3));
      this.string.frustumCulled = false;
      this.armL.add(this.string);
      this.armL.add(this.tipL, this.rootL);
      this.armR.add(this.tipR, this.rootR);
    } else {
      part(w.main, this.armR);
      this.armR.add(this.tipR, this.rootR);
      if (cls.off === "twin" || cls.weapon === "fist") {
        part(w.main, this.armL);
        this.armL.add(this.tipL, this.rootL);
      }
    }
    this.tipR.position.y = this.tipL.position.y = w.tip;
    this.rootR.position.y = this.rootL.position.y = w.root;
    if (cls.off === "shield" || cls.off === "tower") this.shield = part(w.off!, bones.spine);
    else if (cls.off === "tome" || cls.off === "orb" || cls.off === "skull") this.float = part(w.off!, bones.spine);
    else if (cls.off === "net") this.net = part(w.off!, bones.spine);
    if (cls.weapon === "whip") {
      this.lash = new Lash(this.steel);
      this.group.add(this.lash.mesh);
    }
    if (model && preset && o.ghost === undefined) this.focus = new HeroFocus(cls.id, this.steel, this.armR, this.float ?? this.chestProp);
    if (model && got.body.index?.count) {
      const extra = new THREE.SkinnedMesh(got.body, this.material);
      extra.name = "Insígnias";
      extra.frustumCulled = false;
      extra.castShadow = this.mesh.castShadow;
      extra.bind(this.mesh.skeleton, this.mesh.bindMatrix);
      this.mesh.add(extra);
    }
    if (isDeveloper(soul) && o.ghost === undefined && !o.summoned)
      this.wings = new DeveloperWings(this.mesh, bones.spine, bones.head, this.material);
    this.protection = new ArmorView(this.mesh, this.shield, this.dims, rest, this.material);
    this.pose({ t: 0, dt: 1, phase: 0, speed: 0, grounded: true, vy: 0, roll: "none", rollU: 0 });
  }

  armor(kit: Kit) {
    this.protection.dress(kit);
  }

  /** Chamado após atualizar as matrizes do personagem e posicionar a câmera. */
  flightFX(scene: THREE.Scene, dt: number, f: FlightFrame) {
    this.wings?.flightFX(scene, dt, f, this.group);
  }

  dispose() {
    this.regalia?.dispose();
    this.wings?.dispose();
    this.repeater?.dispose();
    this.focus?.dispose();
    this.releaseHD?.();
    this.protection.dispose();
    this.group.removeFromParent();
    this.material.dispose();
    this.steel.dispose();
    this.string?.geometry.dispose();
    (this.string?.material as THREE.Material | undefined)?.dispose();
    this.lash?.mesh.geometry.dispose();
    this.mesh.skeleton.dispose();
    release(this.key);
  }

  /** Troca a arma por uma ferramenta: cabo em (0, 0, 0), ponta em +y. `null` devolve a arma. */
  hold(tool: THREE.Object3D | null) {
    this.tool?.removeFromParent();
    this.tool = tool;
    for (const g of [this.armR, this.armL]) for (const o of g.children) if (o instanceof THREE.Mesh || o instanceof THREE.Line) o.visible = !tool;
    for (const prop of [this.chestProp, this.arrow, this.shield, this.net, this.float, this.lash?.mesh])
      if (prop) prop.visible = !tool && !this.handsBusy;
    if (tool) this.armR.add(tool);
  }

  /** Tinge o corpo por um instante. `fade` some com pontilhado, sem ordenar transparência. */
  tint(r: number, g: number, b: number, fade = 1) {
    this.material.tint.flash.value.setRGB(r, g, b);
    this.material.tint.fade.value = fade;
    this.steel.tint.fade.value = fade;
  }
  /** Pinta a arma com o metal de que foi feita. */
  arm(color: number | null, glow = 0) {
    this.steel.color.set(color ?? 0xffffff);
    this.steel.emissive.set(color ?? 0).multiplyScalar(glow);
  }
  charge(color: number, k: number) {
    this.steel.tint.flash.value.set(color).multiplyScalar(k*.55);
  }

  /** Ponto de onde sai a magia ou o tiro, no mundo. */
  muzzle(out: THREE.Vector3, left = false) {
    if (this.repeater?.body.visible) return this.repeater.muzzle.getWorldPosition(out);
    const o = this.weapon.hold === "left" || (left && (this.weapon.hold !== "chest")) ? this.bones.fingersL : this.tipR;
    return o.getWorldPosition(out);
  }

  private stancePose(m: HeroMotion, out: Pose) {
    const st = this.stance;
    const run = Math.min(1.25, m.speed / 5.6);
    const walk = clamp(m.speed / 1.4);
    const breathe = Math.sin(m.t * 1.9);
    applyKey(out, ZERO, st.idle);
    if (this.display && this.displayAmount > .001) {
      applyKey(this.flinch, out, this.display.pose);
      for (let i = 0; i < CHANNELS; i++) out[i] += (this.flinch[i] - out[i]) * this.displayAmount;
    }
    out[CH.sx] += breathe * 0.014;
    out[CH.rx] += breathe * 0.022;
    out[CH.lx] += Math.sin(m.t * 1.9 - 0.4) * 0.024;
    out[CH.b] += Math.sin(m.t * 1.3) * 0.02;
    out[CH.sz] += Math.sin(m.t * 0.8) * 0.012;
    if (m.flying && this.flightMotion?.moving) {
      this.flightMotion.pose(m, out);
      return;
    }
    if (walk > 0.02) {
      applyKey(this.flinch, ZERO, st.run);
      const move = smooth(m.speed, 0.6, 4.2);
      for (const c of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 16, 17, 22, 23, 24, 25]) out[c] += (this.flinch[c] - out[c]) * move;
      const s = Math.sin(m.phase);
      const c = Math.cos(m.phase);
      const reach = (0.44 + run * 0.42) * walk;
      const tuck = (0.55 + run * 1.0) * walk;
      // Pé que sai do chão dobra; pé de apoio estica.
      out[CH.gl] = s * reach + run * 0.17;
      out[CH.gr] = -s * reach + run * 0.17;
      out[CH.kl] = 0.14 + run * 0.13 + Math.max(0, c) ** 1.2 * tuck;
      out[CH.kr] = 0.14 + run * 0.13 + Math.max(0, -c) ** 1.2 * tuck;
      out[CH.p] *= 1 - walk;
      const arms = 0.55 + run * 0.45;
      out[CH.rx] += s * st.swing[0] * arms;
      out[CH.lx] -= s * st.swing[1] * arms;
      out[CH.re] += Math.max(0, s) * st.swing[0] * 0.35;
      out[CH.le] += Math.max(0, -s) * st.swing[1] * 0.35;
      out[CH.sx] += run * 0.16;
      out[CH.sy] += s * (0.1 + run * 0.16);
      out[CH.sz] += c * 0.03 * run;
      out[CH.hx] = -out[CH.sx] * 0.7;
      out[CH.hy] = -out[CH.sy] * 0.7;
      out[CH.u] = Math.abs(c) * 0.055 * run;
    }
    if (!m.grounded) {
      const fall = m.vy < 0 ? 1 : 0;
      out[CH.gl] = 0.85 - fall * 0.35;
      out[CH.gr] = -0.15 + fall * 0.25;
      out[CH.kl] = 1.1 - fall * 0.6;
      out[CH.kr] = 0.8 - fall * 0.4;
      out[CH.sx] = 0.16 + fall * 0.08;
      out[CH.u] = 0;
      if (m.glide) {
        out.set([1.1, 0, -1.35, 0.3, 1.1, 0, 1.35, 0.3, 0.55, 0, 0, -0.25, -0.4, 0.3, 0.45], 0);
        out[CH.hx] = -0.5;
      } else if (!this.two) {
        out[CH.rz] -= 0.35;
        out[CH.lz] += 0.45;
        out[CH.lx] += 0.3;
      }
    }
  }

  /** Braçada, batida de perna e o corpo deitado. Devolve o quanto ele inclina. */
  private stroke(s: NonNullable<HeroMotion["swim"]>, t: number): number {
    const a = this.aim;
    const w = s.phase;
    const sin = Math.sin(w);
    if (s.mode === "boia") {
      // De pé na água: braços varrem de lado, pernas pedalam desencontradas.
      a.set([0.75 + sin * 0.12, 0, -1 - Math.sin(w * 0.5) * 0.35, 0.5, 0.75 - sin * 0.12, 0, 1 + Math.sin(w * 0.5) * 0.35, 0.5, 0.12, Math.sin(w * 0.5) * 0.08, 0], 0);
      a.set([0.62 + sin * 0.38, 0.62 - sin * 0.38, 1 + Math.cos(w) * 0.5, 1 - Math.cos(w) * 0.5, 0.18], CH.gl);
      a[CH.hx] = -0.1;
      a[CH.hy] = Math.sin(t * 0.7) * 0.25;
      return 0.14;
    }
    if (s.mode === "nado") {
      // Crawl: um braço entra enquanto o outro puxa, o tronco rola e a cabeça sai para respirar.
      const arm = w * 0.5;
      const lift = (p: number) => Math.max(0, -Math.sin(p));
      a.set([3 - (arm % TAU), 0, -0.15 - lift(arm) * 0.45, 0.15 + lift(arm) * 1.2, 3 - ((arm + Math.PI) % TAU), 0, 0.15 + lift(arm + Math.PI) * 0.45, 0.15 + lift(arm + Math.PI) * 1.2, 0.02, 0, 0], 0);
      const kick = Math.sin(w * 1.5);
      a.set([kick * 0.34, -kick * 0.34, 0.22 + Math.max(0, -kick) * 0.4, 0.22 + Math.max(0, kick) * 0.4, 0.05], CH.gl);
      a[CH.u] = 0.36;
      a[CH.t] = Math.cos(arm) * 0.42;
      a[CH.hx] = -0.55;
      a[CH.hy] = Math.cos(arm) > 0.55 ? 0.7 : 0;
      return 1.38;
    }
    if (s.mode === "salto") {
      // De cabeça: braços juntos na frente, corpo em linha.
      const k = clamp(s.u);
      a.set([1.2 + k * 1.95, 0, -0.35 + k * 0.4, 0.4 * (1 - k), 1.2 + k * 1.95, 0, 0.35 - k * 0.4, 0.4 * (1 - k), 0.35 * (1 - k), 0, 0, 0.5 * (1 - k), 0.3 * (1 - k), 0.7 * (1 - k), 0.6 * (1 - k), 0.02], 0);
      a[CH.hx] = -0.2 + k * 0.35;
      return k * 2.35;
    }
    if (s.mode === "arranco") {
      const k = clamp(s.u * 3);
      a.set([3.1 * k, 0, 0.1, 0.1, 3.1 * k, 0, -0.1, 0.1, 0, 0, 0, Math.sin(t * 26) * 0.16, Math.sin(t * 26) * 0.16, 0.2, 0.2, 0], 0);
      a[CH.t] = s.u * TAU * 1.5;
      return 1.5 + s.tilt;
    }
    // Peito, por baixo d'água: estica, abre os braços, junta e chuta como sapo.
    const u = (w / TAU) % 1;
    const pull = smooth(u, 0.18, 0.5) * (1 - smooth(u, 0.6, 0.88));
    const tuck = smooth(u, 0.4, 0.66) * (1 - smooth(u, 0.7, 0.86));
    a.set([3.05 - pull * 1.75, 0, 0.08 - pull * 1.05 + tuck * 0.75, 0.05 + tuck * 1.7, 3.05 - pull * 1.75, 0, -0.08 + pull * 1.05 - tuck * 0.75, 0.05 + tuck * 1.7], 0);
    a.set([0.02 + tuck * 0.15, 0, 0], 8);
    const wave = Math.sin(w * 2) * 0.1 * (1 - tuck);
    a.set([wave + tuck * 1.15, wave + tuck * 1.15, 0.12 + tuck * 1.75, 0.12 + tuck * 1.75, 0.06 + tuck * 0.55], CH.gl);
    a[CH.hx] = -0.45 + tuck * 0.2;
    a[CH.u] = (pull - tuck) * 0.05;
    return 1.42 + s.tilt;
  }

  pose(m: HeroMotion) {
    const b = this.bones;
    const d = this.dims;
    const aim = this.aim;
    const run = Math.min(1.25, m.speed / 5.6);
    if (m.flying && !this.flightMotion) this.flightMotion = new FlightMotion();
    const air = this.flightMotion;
    air?.step(m);
    const touchdown = air?.landing && (!m.clip || m.clip.id === "landHard");
    const presenting = !m.legend && this.display && !this.tool && !m.swim && m.grounded && !m.dead && m.roll === "none" ?
      (1 - smooth(m.speed,.02,1.9)) * (1 - clamp(m.alert ?? 0)) : 0;
    const blend = m.clip ? (1 - smooth(m.clip.u,0,.08) + smooth(m.clip.u,.89,1)) : 1;
    this.displayAmount += (presenting * blend - this.displayAmount) * (this.fresh ? 1 : 1-Math.exp(-m.dt*(m.clip ? 48 : 14)));
    this.stancePose(m, this.base);
    let rate = 18;
    let spinX = 0;
    let fall = 0;
    if (m.dead) {
      sampleClip(m.dead.id, m.dead.u, this.base, aim);
      const k = m.dead.id === "deathKneel" ? smooth(m.dead.u, 0.58, 0.86) : smooth(m.dead.u, 0.2, 0.55);
      fall = k * k;
      spinX = m.dead.id === "deathBack" ? -fall * 1.52 : fall * 1.5;
      aim[CH.b] = 1.6 + fall * 1.4;
      rate = 26;
    } else if (m.roll === "roll") {
      const c = rollTuck(m.rollU);
      aim.set(this.base);
      aim.set([0.4 + c * 0.9, 0, -0.3, 0.6 + c * 0.7, 0.4 + c * 0.9, 0, 0.2, 0.6 + c, 0.3 + c * 0.85, 0, 0, 0.5 + c * 1.6, 0.1 + c * 1.9, 0.5 + c * 1.8, 0.5 + c * 1.7, 0], 0);
      aim[CH.b] = 1.4 + (0.4 + c * 0.9 + 0.6 + c * 0.7) * 0.6;
      aim[CH.hx] = 0.1 + c * 0.6;
      aim[CH.hy] = aim[CH.u] = 0;
      aim[CH.free] = 1;
      spinX = rollSpin(m.rollU);
      rate = 34;
    } else if (m.roll === "back") {
      const c = Math.sin(Math.min(1, m.rollU * 1.1) * Math.PI);
      aim.set(this.base);
      aim[CH.gl] = 0.25 + c * 0.6;
      aim[CH.gr] = -0.1 + c * 0.35;
      aim[CH.kl] = 0.3 + c * 0.75;
      aim[CH.kr] = 0.3 + c * 0.6;
      aim[CH.sx] = 0.18 + c * 0.22;
      aim[CH.u] = 0;
      if (!this.two) {
        aim[CH.rz] -= c * 0.4;
        aim[CH.lz] += c * 0.5;
      }
      rate = 30;
    } else if (touchdown) {
      aim.set(this.base);
      air.absorb(aim, m.speed);
      rate = 27;
    } else if (m.clip) {
      sampleClip(m.clip.id, m.clip.u, this.base, aim, m.clip.left);
      rate = 46;
    } else aim.set(this.base);

    // Nadando, um golpe usa os braços do golpe e as pernas da água.
    const swim = m.dead || m.roll !== "none" ? null : m.swim;
    let lay = 0;
    if (swim) {
      if (m.clip) {
        const kick = Math.sin(swim.phase) * 0.4;
        aim.set([0.4 + kick, 0.4 - kick, 0.8, 0.8], CH.gl);
        lay = swim.mode === "boia" ? 0.1 : 0.55 + swim.tilt * 0.5;
      } else {
        aim.set(this.base);
        aim.fill(0, CH.u, CH.hx);
        lay = this.stroke(swim, m.t);
        aim[CH.free] = aim[CH.or] = aim[CH.ol] = 1;
        rate = 16;
      }
    }
    this.prone += (lay - this.prone) * (this.fresh ? 1 : 1 - Math.exp(-m.dt * (swim ? 7 : 11)));
    if (m.roll === "none" && !m.dead) spinX += this.prone;
    const id=this.soul.cls;
    const magic=!!m.legend && !m.swim && !m.dead && rigged(id) && !this.tool && !m.flight?.armed;
    const mounted=magic && (id==="cavaleiroMorte"||id==="necromante") && m.legend!.time>=m.legend!.move.discharge[0]-.45;
    if(m.legend)legendPose(id,m,aim);
    const soaring = m.flying && !mounted && !m.dead && !swim && m.roll === "none";
    if (soaring && !magic && !this.wings)
      this.wings = new DeveloperWings(this.mesh, b.spine, b.head, this.material, false);
    const armed = !!(soaring && m.flight?.armed && !magic);
    if (armed && !this.repeater)
      this.repeater = new HeroRepeater(b.wristR, this.material, this.armR.scale.x);
    if (this.repeater) this.repeater.body.visible = armed;
    const bare = armed || (!!swim && !m.clip);
    if (bare !== this.handsBusy) {
      this.armR.visible = this.armL.visible = !bare;
      this.handsBusy = bare;
    }

    if (m.flinch && !m.dead) {
      // Só o que muda entre a postura e o susto, por cima do golpe em curso.
      sampleClip(m.flinch.id, m.flinch.u, this.base, this.flinch);
      const w = m.clip || m.roll !== "none" ? 0.45 : 1;
      for (let c = 0; c < 15; c++) aim[c] += (this.flinch[c] - this.base[c]) * w;
      aim[CH.hx] += (this.flinch[CH.hx] - this.base[CH.hx]) * w;
      rate = 40;
    }

    const cur = this.cur;
    const k = this.fresh ? 1 : 1 - Math.exp(-Math.max(air?.moving ? 0 : .0005, m.dt) * rate);
    for (const c of swim ? SPINS_WET : SPINS) cur[c] += Math.round((aim[c] - cur[c]) / TAU) * TAU;
    for (let c = 0; c < CHANNELS; c++) cur[c] += (aim[c] - cur[c]) * k;

    // De lado, o quadril vira para o passo e o tronco continua no alvo.
    let twist = m.roll === "none" && !m.clip && !m.dead ? (m.strafe ?? 0) : 0;
    if (Math.abs(twist) > 1.9) twist -= Math.sign(twist) * Math.PI;
    twist = clamp(twist * 0.75, -0.95, 0.95);
    const hipTwist = m.speed > 0.15 && m.grounded ? -Math.sin(m.phase) * 0.14 * clamp(m.speed / 1.4) : cur[CH.sy] * 0.3;
    const hk = this.fresh ? 1 : 1 - Math.exp(-m.dt * 20);
    b.hips.rotation.y += (hipTwist * (m.roll === "none" ? 1 : 0) + twist - b.hips.rotation.y) * hk;

    const c = cur;
    const spread = c[CH.p];
    b.thighL.rotation.set(-c[CH.gl], 0, spread);
    b.thighR.rotation.set(-c[CH.gr], 0, -spread);
    b.shinL.rotation.x = c[CH.kl];
    b.shinR.rotation.x = c[CH.kr];
    b.ankleL.rotation.x = clamp(c[CH.gl] - c[CH.kl], -0.75, 0.6) * (m.grounded ? 0.92 : 0.3) + (m.grounded ? 0 : 0.35);
    b.ankleR.rotation.x = clamp(c[CH.gr] - c[CH.kr], -0.75, 0.6) * (m.grounded ? 0.92 : 0.3) + (m.grounded ? 0 : 0.35);
    // Os pés ficam plantados. Distribuir a inclinação pela cadeia do braço
    // mantém arma, punho, escudo e rastro na direção do golpe.
    const u = m.clip?.u ?? 0;
    const lift = (m.attackPitch ?? 0) * clamp(Math.min(u * 5, (1 - u) * 3.5));
    b.waist.rotation.set(c[CH.sx] * 0.4 - lift * 0.18, c[CH.sy] * 0.45 - b.hips.rotation.y, c[CH.sz] * 0.4);
    b.spine.rotation.set(c[CH.sx] * 0.6 - lift * 0.24, c[CH.sy] * 0.55, c[CH.sz] * 0.6);
    b.head.rotation.set(c[CH.hx] - lift * 0.3, c[CH.hy], -c[CH.sz] * 0.5);
    b.shoulderR.rotation.set(-c[CH.rx] - lift * 0.58, c[CH.ry], c[CH.rz]);
    b.elbowR.rotation.x = -c[CH.re];
    b.shoulderL.rotation.set(-c[CH.lx] - lift * 0.58, c[CH.ly], c[CH.lz]);
    b.elbowL.rotation.x = -c[CH.le];
    b.fingersR.rotation.z = -1.55 * (1 - c[CH.or]) * -1;
    b.fingersL.rotation.z = -1.55 * (1 - c[CH.ol]) * (this.float ? 0.45 : 1);
    this.armL.rotation.set(c[CH.lx] + c[CH.le] + Math.PI - c[CH.c] - c[CH.sx], 0, 0);

    // O quadril desce o que as pernas encurtam: o pé (ou o joelho) de apoio fica no chão.
    const reach = (g: number, kn: number) => {
      const th = d.thigh * Math.cos(g);
      return Math.max(th + 0.055, th + d.shin * Math.cos(g - kn) + d.sole) * Math.cos(spread);
    };
    const legs = Math.max(reach(c[CH.gl], c[CH.kl]), reach(c[CH.gr], c[CH.kr]));
    const tall = d.thigh + d.shin + d.sole;
    // Quanto mais virado, mais o corpo gira em torno do quadril.
    const over = m.tumble ? Math.max(1 - Math.cos(c[CH.f]), 1 - Math.cos(c[CH.q])) / 2 : swim ? 1 : 0;
    const planted = m.roll === "roll" ? tall : m.tumble || swim ? legs + (tall - legs) * over : legs + c[CH.u];
    this.hipY += (planted - this.hipY) * (this.fresh ? 1 : 1 - Math.exp(-m.dt * 42));
    b.hips.position.y = this.hipY;

    const lean = soaring ? blend : touchdown ? 1 : 0;
    this.spin.rotation.set(spinX + c[CH.f] + lean * (air?.pitch ?? 0), c[CH.t], c[CH.q]);
    if (lean && air?.bank) this.spin.rotateOnWorldAxis(FLIGHT_AXIS, lean * air.bank);
    const ball = m.roll === "roll" ? rollTuck(m.rollU) * (this.pivotY - 0.46) : 0;
    this.spin.position.y = this.pivotY + (m.tumble || swim ? c[CH.u] : 0) - ball - fall * (this.pivotY - 0.15 * (0.5 + d.bulk * 0.5));
    if (m.dead) this.frame.position.y = -this.pivotY + fall * (this.pivotY - this.hipY);
    else this.frame.position.y = -this.pivotY;

    // Duas mãos na arma.
    const wantIk = (this.two || this.chestProp) && !this.tool && !bare && c[CH.free] < 0.5 && !m.dead && m.roll === "none"
      ? (this.chestProp ? this.displayAmount : 1) : 0;
    this.ik += (wantIk - this.ik) * (this.fresh ? 1 : 1 - Math.exp(-m.dt * 16));
    // A guarda inclina a arma no plano do peito. No golpe prevalece a
    // trajetória da animação, inclusive para a ponta que desenha o rastro.
    const guard = this.tool ? 0 : this.ik * (m.clip ? 1 - smooth(u, 0, 0.2) + smooth(u, 0.77, 1) : 1);
    this.armR.rotation.set(
      c[CH.rx] + c[CH.re] + Math.PI - c[CH.b] - c[CH.sx],
      (this.stance.twist ?? 0) * guard,
      (this.stance.cant ?? 0) * guard,
      "XZY",
    );
    if (!armed && this.display && this.displayAmount > .001) {
      present(this.armR, b.shoulderR, b.elbowR, b.wristR, this.display.right, this.displayAmount);
      present(this.armL, b.shoulderL, b.elbowL, b.wristL, this.display.left, this.displayAmount);
    }
    if (!armed && this.ik > 0.02) this.reachGrip(this.ik);
    if (armed && this.repeater && m.flight)
      this.repeater.aim(this.group, m.flight.aimPitch ?? 0, clamp(m.flight.recoil ?? 0), m.flight.steady);

    this.dress(m, run);
    this.wings?.step(m, this.swayY, air, magic && (id==="guerreiro"||id==="necromante"||id==="cavaleiroMorte"));
    if(magic && !this.regalia)this.regalia=new LegendRig(id,this.group,b.spine,this.armR,this.armL,this.steel);
    if(this.regalia){
      if(magic){
        const y=this.regalia.update(m);
        if(y>0)this.spin.position.y+=y-this.hipY*Math.min(1,y);
      }else this.regalia.mesh.visible=false;
    }
    const replace=magic&&id!=="necromante"&&(id!=="pistoleiro"||m.legend!.time>.09);
    if(this.magicWeapon!==replace){
      this.magicWeapon=replace;
      if(!this.tool){
        for(const g of [this.armR,this.armL])for(const part of g.children)
          if(part instanceof THREE.Mesh || part instanceof THREE.Line)part.visible=!replace;
        if(this.shield)this.shield.visible=!replace;
      }
    }
    this.offhand(m);
    this.focus?.step(m.t, Math.sin(u*Math.PI), !this.tool && !bare && !m.dead && !replace);
    this.material.tint.time.value = this.steel.tint.time.value = m.t;
    this.fresh = false;
    if (this.lash && !armed) this.lash.step(this, m.dt, !!m.clip);
  }

  /** Leva a mão esquerda até o cabo com duas juntas, cotovelo para baixo e para fora. */
  private reachGrip(weight: number) {
    const b = this.bones;
    const d = this.dims;
    m1.identity();
    if (this.chestProp) {
      this.chestProp.updateMatrix();
      v1.set(0,.305,.063).applyMatrix4(this.chestProp.matrix);
    } else {
      for (const o of [b.shoulderR, b.elbowR, b.wristR, this.armR]) {
        o.updateMatrix();
        m1.multiply(o.matrix);
      }
      v1.set(0, this.weapon.grip2!, 0).applyMatrix4(m1);
    }
    v1.sub(b.shoulderL.position);
    const up = d.upper;
    // O centro da palma fica à frente do punho. Mesma distância usada
    // pelo encaixe da arma, incluindo esse desvio no cálculo do cotovelo.
    const fore = d.fore - this.armL.position.y;
    const lo = Math.hypot(fore, this.armL.position.z);
    const reach = (up + lo) * 0.995;
    const distance = v1.length();
    const dist = clamp(distance, 0.12, reach);
    // Uma estocada longa pode afastar o cabo do corpo inteiro. A mão
    // de apoio se abre e volta à postura até que possa pegá-lo de novo.
    const release = smooth(Math.abs(distance - dist), 0, 0.21);
    if (!this.net) b.fingersL.rotation.z *= 1 - 0.7 * release;
    weight *= 1 - release;
    if (!weight) return;
    v1.normalize();
    const bend = Math.PI - Math.acos(clamp((up * up + lo * lo - dist * dist) / (2 * up * lo), -1, 1));
    // Braço em repouso com esse cotovelo, e o plano em que ele dobra.
    v2.set(0, -up - lo * Math.cos(bend), lo * Math.sin(bend)).normalize();
    v3.set(0, v2.z, -v2.y).multiplyScalar(-1);
    if (v3.z > 0) v3.negate();
    m1.makeBasis(v4.crossVectors(v2, v3), v2, v3);
    const pole = v4.set(0.75, -0.8, -0.25);
    pole.addScaledVector(v1, -pole.dot(v1)).normalize();
    m2.makeBasis(v2.crossVectors(v1, pole), v1, pole);
    q1.setFromRotationMatrix(m2.multiply(m1.transpose()));
    b.shoulderL.quaternion.slerp(q1, weight);
    b.elbowL.rotation.x += (Math.atan2(this.armL.position.z, fore) - bend - b.elbowL.rotation.x) * weight;
    b.fingersL.rotation.z += (-1.55 - b.fingersL.rotation.z) * weight;
  }

  /** Capa, cabelo, cauda, asas e pálpebras: seguem o corpo com atraso. */
  private dress(m: HeroMotion, run: number) {
    const b = this.bones;
    const c = this.cur;
    const k = this.fresh ? 1 : 1 - Math.exp(-m.dt * 7);
    const kf = this.fresh ? 1 : 1 - Math.exp(-m.dt * 11);
    let turn = c[CH.t] + b.hips.rotation.y - this.lastYaw;
    turn -= Math.round(turn / TAU) * TAU;
    this.lastYaw = c[CH.t] + b.hips.rotation.y;
    this.swayY += (clamp(turn / Math.max(0.008, m.dt) / 9, -1, 1) - this.swayY) * kf;
    const spinning = Math.abs(this.swayY);
    const drop = m.grounded ? 0 : clamp(-m.vy * 0.075, -0.15, 1);
    const lift = m.dead ? 0.04 : m.roll === "roll" ? -0.5 : 0.07 + run * 0.4 + drop + spinning * 0.7 + (m.glide ? 0.9 : 0);
    // A capa não atravessa a perna que vai para trás.
    const legBack = Math.max(0, -Math.min(c[CH.gl], c[CH.gr])) * 0.45;
    const air = this.flightMotion?.moving ? this.flightMotion : undefined;
    if (OWNER_EDITION && this.feline) {
      this.feline.step(b, m, this.swayY, this.displayAmount);
    } else {
      const cape = [b.cape0, b.cape1, b.cape2, b.cape3];
      for (let i = 0; i < 4; i++) {
        const wave = air ? air.cloth(i) : Math.sin(m.t * (2 + run * 8) - i * 1.05) * (0.022 + run * 0.085);
        const back = i === 0 ? lift + c[CH.sx] : lift * (0.05 - i * 0.05) + (i === 1 ? legBack : 0);
        const e = cape[i].rotation;
        e.x += (Math.max(i ? -0.25 : 0.04, back + wave) - e.x) * k;
        e.z += (this.swayY * 0.22 + (air ? air.sway * (.31 + i * .06) : Math.sin(m.t * 1.1 - i) * 0.015) - e.z) * k;
      }
      const jump = clamp((m.vy - this.lastVy) * 0.02, -0.3, 0.3);
      this.lastVy = m.vy;
      const hair = [b.hair0, b.hair1, b.hair2];
      for (let i = 0; i < 3; i++) {
        const e = hair[i].rotation;
        const w = air ? air.cloth(i + 1) * .77 : Math.sin(m.t * (2.4 + run * 8) - i * 0.9) * (0.03 + run * 0.1);
        e.x += (run * (i ? 0.28 : 0.4) + drop * 0.7 + c[CH.sx] * 0.35 + spinning * 0.4 + w + jump - e.x) * kf;
        e.z += (this.swayY * 0.5 + (air?.sway ?? 0) * .4 - e.z) * kf;
      }
      const tail = [b.tail0, b.tail1, b.tail2, b.tail3];
      for (let i = 0; i < 4; i++) {
        const e = tail[i].rotation;
        const sw = air ? air.cloth(i) + air.sway * .5 : Math.sin(m.t * (1.5 + run * 5) - i * 0.85) * (0.1 + i * 0.06);
        e.y += (sw - this.swayY * 0.3 - e.y) * k;
        e.x += ((i === 0 ? 0.1 + run * 0.5 + drop * 0.6 : 0.08 + run * 0.14) + Math.sin(m.t * 1.3 - i) * 0.05 - e.x) * k;
      }
    }
    const flap = m.glide ? Math.sin(m.t * 3) * 0.14 : m.grounded ? 0 : Math.sin(m.t * 17) * 0.5;
    const open = m.glide ? 1.25 : m.grounded ? 0.08 + run * 0.12 + spinning * 0.4 : 1;
    for (const s of [1, -1]) {
      const e = (s > 0 ? b.wingL : b.wingR).rotation;
      e.y += (s * (0.95 - open * 0.8) - e.y) * kf;
      e.z += (s * (open * 0.75 - 0.18 + flap + Math.sin(m.t * 1.7) * 0.03) - e.z) * kf;
      e.x += (run * 0.25 - e.x) * kf;
    }
    // Recolhe as penas da raça por baixo do equipamento de voo. No pouso
    // cada classe recupera a envergadura própria e a guarda fecha as asas.
    const guard = this.soul.race === "acolito" && this.soul.cls === "guerreiro";
    const folded = m.flying || (guard && !m.glide && (m.grounded || m.swim));
    const target = folded ? .001 : guard ? 1.4 : this.nativeSpan;
    const size = b.wingL.scale.x + (target - b.wingL.scale.x) * kf;
    b.wingL.scale.setScalar(size);
    b.wingR.scale.setScalar(size);
    if (m.t > this.blinkAt + 0.13) this.blinkAt = m.t + 1.6 + Math.random() * 3.6;
    const shut = m.dead ? m.dead.u > 0.5 : m.t > this.blinkAt;
    const blink = m.dead ? Number(shut) : smooth(m.t,this.blinkAt,this.blinkAt+.045)*(1-smooth(m.t,this.blinkAt+.055,this.blinkAt+.13));
    b.lids.scale.y = 1 - blink * (this.feline ? .97 : .88);
  }

  private offhand(m: HeroMotion) {
    const b = this.bones;
    const c = this.cur;
    for (const prop of [this.chestProp,this.shield,this.net,this.float,this.lash?.mesh]) {
      if (prop) prop.visible = !this.tool && !this.handsBusy;
    }
    if (this.shield || this.net) {
      m1.identity();
      for (const o of [b.shoulderL, b.elbowL, b.wristL]) {
        o.updateMatrix();
        m1.multiply(o.matrix);
      }
      v1.set(0, -0.048, 0.004).applyMatrix4(m1);
    }
    if (this.net) {
      // Os pesos pendem da mão mesmo com o tridente erguido.
      this.net.position.copy(v1);
      this.net.rotation.set(-c[CH.sx] - .14 + Math.sin(m.phase)*Math.min(m.speed*.08,.35), .23*Math.sin(1.4*m.t), .22);
    }
    if (this.shield) {
      const front = smooth(c[CH.lx] + c[CH.le] * 0.35, 0.35, 1.25);
      const yaw = (0.76 - .51*this.displayAmount) * (1 - front) + 0.16;
      this.shield.rotation.set(-0.1 - c[CH.sx] * 0.42, yaw, 0);
      this.shield.position.copy(v1).add(v2.set(0, 0, 0.069).applyQuaternion(this.shield.quaternion));
    }
    if (this.float) {
      m1.identity();
      for (const o of [b.shoulderL, b.elbowL, b.wristL]) {
        o.updateMatrix();
        m1.multiply(o.matrix);
      }
      v1.set(0, -0.08, 0).applyMatrix4(m1);
      const closed = this.soul.cls === "bruxo" || this.soul.cls === "sacerdote";
      const tome = closed || this.soul.cls === "arcanista";
      v1.y += closed ? .076 : (tome ? .069 : .112) + Math.sin(m.t * 2.1) * .014;
      if (closed) v1.z += .021;
      if (m.clip) v1.z += 0.05;
      this.float.position.lerp(v1, this.fresh || closed ? 1 : 1 - Math.exp(-m.dt * 12));
      e1.set(closed ? -.15 : tome ? -.36 - c[CH.sx] : Math.sin(m.t) * 0.2, tome ? 0.2 : m.t * (this.soul.cls === "necromante" ? 0 : 1.1), 0);
      this.float.rotation.copy(e1);
    }
    if (this.string && this.arrow) {
      const id = m.clip?.id ?? "";
      const u = m.clip?.u ?? 0;
      const pulling = id.startsWith("bow") && u < 0.42;
      this.draw = pulling ? smooth(u, 0.08, 0.3) : 0;
      this.arrow.visible = !this.tool && !this.handsBusy && (pulling || (!m.clip && this.displayAmount < .5));
      const at = this.string.geometry.getAttribute("position") as THREE.BufferAttribute;
      if (this.draw > 0.05) {
        this.group.updateWorldMatrix(true, true);
        b.fingersR.getWorldPosition(v1);
        this.armL.worldToLocal(v1);
        at.setXYZ(1, v1.x * this.draw, v1.y * this.draw, -0.1 + (v1.z + 0.1) * this.draw);
        // Flecha deitada da corda até o punho do arco.
        this.armL.getWorldPosition(v2);
        b.wristR.worldToLocal(v2).sub(this.arrow.position).normalize();
        this.arrow.quaternion.setFromUnitVectors(v3.set(0, 1, 0), v2);
      } else {
        at.setXYZ(1, 0, 0, -0.1);
        this.arrow.rotation.set(c[CH.rx] + c[CH.re] + Math.PI - 0.9, 0, 0);
      }
      at.needsUpdate = true;
    }
  }
}

const LASH = 42;
const lashQ = new THREE.Quaternion();

/** Chicote: uma corda solta que obedece à mão e estica no estalo. */
class Lash {
  readonly mesh: THREE.Mesh;
  private p = Array.from({ length: LASH }, () => new THREE.Vector3());
  private old = Array.from({ length: LASH }, () => new THREE.Vector3());
  private started = false;
  private coiled = 1;

  constructor(mat: THREE.Material) {
    const g = new THREE.BufferGeometry();
    const n = LASH * 4;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [0.16, 0.07, 0.035][i % 3]), 3));
    g.setAttribute("surf", new THREE.BufferAttribute(new Float32Array(n * 4).map((_, i) => [0.6, 0, 0.05, 5][i % 4]), 4));
    const idx: number[] = [];
    for (let i = 0; i < LASH - 1; i++) for (let s = 0; s < 4; s++) {
      const a = i * 4 + s;
      const b = i * 4 + ((s + 1) % 4);
      idx.push(a, b, a + 4, b, b + 4, a + 4);
    }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }

  step(hero: Hero, dt: number, striking: boolean) {
    hero.group.updateWorldMatrix(true, true);
    const seg = 1.95/(LASH-1);
    const p = this.p;
    hero.tipR.getWorldPosition(p[0]);
    hero.rootR.getWorldPosition(v2);
    v3.subVectors(p[0], v2).normalize();
    if (!this.started) {
      for (let i = 0; i < LASH; i++) {
        p[i].copy(p[0]).y -= i * seg * 0.4;
        this.old[i].copy(p[i]);
      }
      this.started = true;
    }
    const floor = hero.group.getWorldPosition(v4).y + 0.03;
    const stiff = striking ? 0.34 : 0.02;
    const g = Math.min(dt, 0.033);
    for (let i = 1; i < LASH; i++) {
      v1.copy(p[i]);
      p[i].add(v2.subVectors(p[i], this.old[i]).multiplyScalar(0.9));
      p[i].y -= 9 * g * g * 2.2;
      this.old[i].copy(v1);
      v2.copy(p[0]).addScaledVector(v3, i * seg);
      p[i].lerp(v2, stiff * (1 - i / (LASH * 1.4)));
    }
    for (let it = 0; it < 6; it++) for (let i = 1; i < LASH; i++) {
      v1.subVectors(p[i], p[i - 1]);
      const l = v1.length() || 1;
      p[i].copy(p[i - 1]).addScaledVector(v1, seg / l);
      if (p[i].y < floor) p[i].y = floor;
    }
    for (let i = 1; i < LASH - 1; i++) p[i].lerp(v1.addVectors(p[i - 1], p[i + 1]).multiplyScalar(0.5), 0.5);
    // Dois laços na mão, desfeitos progressivamente no estalo.
    this.coiled += ((striking ? 0 : 1)-this.coiled)*(1-Math.exp(-dt*(striking?48:13)));
    if (this.coiled>.001) {
      hero.group.getWorldQuaternion(lashQ);
      for(let i=1;i<LASH;i++) {
        const a=5.9*Math.PI*i/(LASH-1);
        v1.set(.079*Math.sin(a),(.132-.002*a)*(Math.cos(a)-1),.0035*a).applyQuaternion(lashQ).add(p[0]);
        v1.y=Math.max(floor,v1.y);
        p[i].lerp(v1,this.coiled);
        this.old[i].lerp(v1,this.coiled);
      }
    }
    const pos = this.mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    const nor = this.mesh.geometry.getAttribute("normal") as THREE.BufferAttribute;
    m1.copy(this.mesh.matrixWorld).invert();
    const s = 1 / hero.height;
    for (let i = 0; i < LASH; i++) {
      v1.copy(p[i]).applyMatrix4(m1);
      v2.copy(p[Math.min(LASH - 1, i + 1)]).sub(p[Math.max(0, i - 1)]).normalize();
      v2.transformDirection(m1);
      v3.set(0, Math.abs(v2.z)>.93 ? 1 : 0, Math.abs(v2.z)>.93 ? 0 : 1).cross(v2).normalize();
      v4.crossVectors(v2, v3);
      const r = (0.008 - (i / LASH) * 0.005) * s;
      for (let q = 0; q < 4; q++) {
        const a = v2.copy(q%2 ? v4 : v3).multiplyScalar(q<2 ? 1 : -1);
        pos.setXYZ(i * 4 + q, v1.x + a.x * r, v1.y + a.y * r, v1.z + a.z * r);
        nor.setXYZ(i * 4 + q, a.x, a.y, a.z);
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }

  end(out: THREE.Vector3) {
    return out.copy(this.p[LASH - 1]);
  }
}
