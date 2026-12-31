import * as THREE from "three";
import { FRACTURE_HEAD, FRACTURE_TIME } from "./fracture-shader";
import { brokenCell } from "./fracture";
import { defOf } from "@/game/bestiary";
import { BIOMES, type Soul } from "@/game/content";
import { prepareHD } from "@/game/hd-model";
import { Hero } from "@/game/hero";
import { makeMonster, type MonsterRig } from "@/game/monster-kit";
import { poseMonster } from "@/game/monster-pose";
import { hash01 } from "@/game/noise";
import type { Puppets } from "@/game/puppets";
import { WATER, type World } from "@/game/world";

/** Cada fio: da mão do bicho até uma parte do corpo. */
const TIES = [
  ["handL", "wristL"], ["handR", "wristR"], ["lowhandL", "shinL"], ["lowhandR", "shinR"],
  ["handL", "elbowL"], ["handR", "elbowR"], ["handR", "head"], ["handL", "head"],
] as const;
const BITS = 5;

const from = new THREE.Vector3();
const to = new THREE.Vector3();
const at = new THREE.Vector3();

/** O corpo emprestado, o bicho que o segura e os fios entre os dois. */
export class PuppetView {
  private hero: Hero | null = null;
  private readonly rig: MonsterRig;
  private readonly strings: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private cancel: (() => void) | undefined;
  private fallen = -1;
  private readonly scene: THREE.Scene;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.rig = makeMonster("titereiro", defOf("titereiro").look);
    this.rig.aura.visible = false;
    for (const c of this.rig.crest) c.visible = false;
    this.rig.group.visible = false;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TIES.length * BITS * 6), 3));
    this.strings = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xece4ff, transparent: true, opacity: 0.8 }));
    this.strings.frustumCulled = false;
    this.strings.visible = false;
    scene.add(this.rig.group, this.strings);
  }

  get ready() {
    return this.hero !== null;
  }

  /** Troca o corpo. Sem o modelo, usa a escultura simples: o susto não pode depender da rede. */
  dress(soul: Soul) {
    this.strip();
    const put = (hero: Hero) => {
      this.hero = hero;
      hero.group.visible = false;
      this.scene.add(hero.group);
    };
    this.cancel = prepareHD(soul, () => put(new Hero(soul)), () => put(new Hero(soul, { summoned: true })));
  }

  private strip() {
    this.cancel?.();
    this.cancel = undefined;
    this.hero?.dispose();
    this.hero = null;
    this.fallen = -1;
  }

  /** O corpo larga os fios e cai onde está. */
  drop() {
    this.fallen = 0;
  }

  update(dt: number, a: number, t: number, p: Puppets) {
    const hero = this.hero;
    const b = p.body;
    this.strings.visible = false;
    this.rig.group.visible = false;
    if (!hero) return;
    if (this.fallen >= 0) this.fallen += dt;
    const lying = this.fallen >= 0;
    // Depois da queda o corpo se desfaz sozinho, mesmo se a luta continuar.
    const fade = lying ? Math.max(0, 1 - Math.max(0, this.fallen - 2.4) / 1.6) : 1;
    hero.group.visible = (p.shown || lying) && fade > 0;
    if (!hero.group.visible) return;

    const g = hero.group;
    const hang = lying ? 0 : p.hang;
    const sway = Math.sin(t * 1.9) * 0.05 + Math.sin(t * 3.1) * 0.03;
    g.position.set(b.ox + (b.x - b.ox) * a + sway * hang, b.oy + (b.y - b.oy) * a + hang * 0.75, b.oz + (b.z - b.oz) * a);
    g.rotation.set(0, b.yaw + Math.PI, sway * hang * 1.5);
    g.scale.setScalar(1.08 * hero.height);
    hero.tint(0, 0, 0, fade);
    hero.pose({
      t, dt, phase: b.phase, speed: lying ? 0 : b.speed, grounded: hang < 0.2, vy: 0,
      roll: "none", rollU: 0,
      clip: !lying && p.wave >= 0 && hang < 0.05 ? { id: "wave", u: p.wave } : null,
      dead: lying ? { id: "deathKneel", u: Math.min(1, this.fallen / 0.8) } : null,
      alert: 0,
    });
    const bones = hero.bones;
    if (!lying) {
      // A cabeça vira mais do que um pescoço vira. É a primeira pista.
      bones.spine.rotation.y += p.neck * 0.12;
      bones.head.rotation.y += p.neck * 0.88;
      if (hang > 0) {
        const k = hang;
        const loose = (i: number) => Math.sin(t * 2.3 + i * 1.9) * 0.12;
        bones.head.rotation.x += 0.75 * k;
        bones.head.rotation.z += (0.5 + loose(0)) * k;
        bones.spine.rotation.x += 0.24 * k;
        for (const [s, side] of [["L", 1], ["R", -1]] as const) {
          const arm = bones[`shoulder${s}`], elbow = bones[`elbow${s}`], thigh = bones[`thigh${s}`], shin = bones[`shin${s}`];
          arm.rotation.set(THREE.MathUtils.lerp(arm.rotation.x, -0.5, k), THREE.MathUtils.lerp(arm.rotation.y, 0, k), THREE.MathUtils.lerp(arm.rotation.z, side * (1.55 + loose(1 + side)), k));
          elbow.rotation.x = THREE.MathUtils.lerp(elbow.rotation.x, -1.25 + loose(3), k);
          thigh.rotation.x = THREE.MathUtils.lerp(thigh.rotation.x, side > 0 ? -0.55 : 0.1, k);
          shin.rotation.x = THREE.MathUtils.lerp(shin.rotation.x, 0.85, k);
        }
      }
    }
    g.updateMatrixWorld(true);
    if (p.bare) this.puppeteer(dt, t, p, hero);
  }

  private puppeteer(dt: number, t: number, p: Puppets, hero: Hero) {
    const { rig } = this;
    const lunge = p.stage === "bote";
    rig.group.visible = true;
    rig.near(true);
    rig.group.position.set(p.beast.x, p.beast.y, p.beast.z);
    rig.group.rotation.set(0, p.beast.yaw + Math.PI, 0);
    // Pendurado de cabeça baixa enquanto segura os fios; no bote, abre os quatro braços.
    rig.group.scale.setScalar(1.12);
    const wind = lunge ? Math.min(1, p.t * 2.4) : 0.25;
    poseMonster(rig, {
      t, dt, id: 3, phase: 0, speed: 0, flying: true, alert: true, boss: false,
      anim: lunge ? "abraco" : "conjura", wind: lunge && p.t > 0.7 ? 0 : wind, hit: lunge && p.t > 0.7 ? 1 : 0, since: 0, until: 1,
      hurt: 0, daze: 0, dead: 0, asleep: 0, bank: 0,
    });
    rig.glow.color.copy(rig.glowColor).multiplyScalar(lunge ? 2.4 + Math.sin(t * 26) * 0.6 : 1.2);
    // Um pouco de luz própria: contra o céu escuro ele seria só um recorte.
    rig.solid.emissive.setRGB(0.075, 0.06, 0.08);
    rig.group.updateMatrixWorld(true);

    const pos = this.strings.geometry.getAttribute("position") as THREE.BufferAttribute;
    const slack = lunge ? 0.05 : 0.22;
    let n = 0;
    for (const [i, [hand, bone]] of TIES.entries()) {
      rig.tags.get(hand)![0].o.getWorldPosition(from);
      hero.bones[bone].getWorldPosition(to);
      if (bone === "head") to.y += 0.28;
      for (let k = 0; k < BITS; k++) for (const u of [k / BITS, (k + 1) / BITS]) {
        at.lerpVectors(from, to, u);
        const bow = Math.sin(u * Math.PI) * slack;
        pos.setXYZ(n++, at.x + Math.sin(t * 5 + i * 2.1) * bow * 0.35, at.y - bow, at.z + Math.cos(t * 4.3 + i) * bow * 0.35);
      }
    }
    pos.needsUpdate = true;
    this.strings.material.opacity = 0.35 + p.hang * 0.5;
    this.strings.visible = true;
  }

  /** Uma aparição no primeiro quadro, atrás da abertura, para o susto não travar. */
  rehearse(on: boolean, x: number, y: number, z: number) {
    this.rig.group.visible = this.strings.visible = on;
    if (on) this.rig.group.position.set(x, y, z);
  }

  dispose() {
    this.strip();
    this.rig.dispose();
    this.strings.removeFromParent();
    this.strings.geometry.dispose();
    this.strings.material.dispose();
  }
}

const CELL = 9;
const HALF = 26;
const HIGH = 128;

/** Valdória viva, de cabeça para baixo no céu do Mundo Invertido. Uma chamada de desenho. */
export class HangingWorld {
  private readonly mesh: THREE.InstancedMesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  private ox = Infinity;
  private oz = Infinity;
  private readonly world: Pick<World, "seed" | "heightAt" | "biomeId">;

  private readonly faults: THREE.InstancedBufferAttribute;

  constructor(scene: THREE.Scene, world: Pick<World, "seed" | "heightAt" | "biomeId">, trees = 900,
              fracture = { value: new THREE.Vector4() }) {
    this.world = world;
    const side = HALF * 2 + 1;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ fog: false }), side * side + trees);
    this.faults = new THREE.InstancedBufferAttribute(new Uint8Array(this.mesh.instanceMatrix.count * 4), 4, true);
    this.mesh.geometry.setAttribute("aFault", this.faults);
    const mat = this.mesh.material;
    mat.customProgramCacheKey = () => "valdo-invertida";
    mat.onBeforeCompile = sh => {
      sh.uniforms.uFracture = fracture;
      sh.vertexShader = `attribute vec4 aFault; varying vec2 vFaceUV; varying float vRange;
        ${FRACTURE_TIME}
` + sh.vertexShader
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          vFaceUV = uv;
          vFault = aFault;
          vRange = length(instanceMatrix[3].xyz - cameraPosition);
          if (aFault.x > 0.) {
            vec2 phase = breakPhase(aFault);
            // As oito pontas se afastam em 3D e voltam ao volume original.
            // A face superior continua presa ao teto.
            float freeEnd = (.5-position.y) * (1.-smoothstep(52.,115.,vRange));
            transformed.x += freeEnd * (phase.y*.095 + phase.x*.038) * (aFault.y-.5)*2.;
            transformed.y -= freeEnd * phase.x * (.028+.047*aFault.z);
          }`);
      sh.fragmentShader = `varying vec2 vFaceUV; varying float vRange; ${FRACTURE_HEAD}
` +
        sh.fragmentShader.replace("#include <fog_fragment>", `
          vec2 pixel = max(fwidth(vFaceUV),vec2(.0001));
          if (vFault.x > 0. && vRange < 120.) {
            gl_FragColor.rgb = brokenSurface(gl_FragColor.rgb,vFaceUV,pixel,vFault,1.,
              .76 * (1.-smoothstep(42.,120.,vRange)));
          }`);
    };
    this.mesh.name = "Valdória viva";
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = false;
    scene.add(this.mesh);
  }

  update(x: number, z: number, sky: THREE.Color, lift = 0) {
    this.mesh.position.y = lift;
    if (Math.abs(x - this.ox) < CELL * 2 && Math.abs(z - this.oz) < CELL * 2) return;
    this.ox = Math.round(x / CELL) * CELL;
    this.oz = Math.round(z / CELL) * CELL;
    const { mesh, world } = this;
    const cap = mesh.instanceMatrix.count;
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    let n = 0;
    const box = (bx: number, y0: number, y1: number, bz: number, w: number) => {
      m.makeScale(w, y1 - y0, w).setPosition(bx, (y0 + y1) / 2, bz);
      mesh.setMatrixAt(n, m);
      const u = Math.round(bx / CELL), v = Math.round(bz / CELL), layer = w === CELL ? 0 : 1;
      const a = hash01(u, v, world.seed + 83 + layer);
      this.faults.setXYZW(n, brokenCell(u,layer,v,world.seed) ? .22 + .75*a : 0,
        hash01(u,v,world.seed+84), hash01(u>>1,v>>1,world.seed+85), 0);
      mesh.setColorAt(n++, c);
    };
    for (let i = -HALF; i <= HALF; i++) for (let j = -HALF; j <= HALF; j++) {
      const r = Math.hypot(i, j) / HALF;
      if (r > 1) continue;
      const wx = this.ox + i * CELL, wz = this.oz + j * CELL;
      const h = world.heightAt(wx, wz);
      const wet = h < WATER;
      const top = BIOMES.find((b) => b.id === world.biomeId(wx, wz))!.top;
      const roll = hash01(wx, wz, world.seed + 71);
      // Some na névoa para a beira não aparecer cortada.
      const mist = Math.min(1, 0.52 + r * r * 0.5);
      const tone = (0.55 + roll * 0.22) * 0.62;
      const low = HIGH - (wet ? 0 : Math.max(1, Math.min(34, (h - WATER) * 1.1)));
      if (wet) c.setRGB(0.2 * tone, 0.42 * tone, 0.62 * tone);
      else c.setRGB(top[0] * tone, top[1] * tone, top[2] * tone, THREE.SRGBColorSpace);
      c.lerp(sky, mist);
      box(wx, low, HIGH + 3, wz, CELL);
      if (wet || roll > 0.34 || n >= cap - left(i, j)) continue;
      c.multiplyScalar(0.72);
      box(wx + roll * 8 - 2, low - 4 - roll * 12, low, wz + roll * 5, 3.4);
    }
    mesh.count = n;
    this.faults.needsUpdate = true;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}

/** Colunas de terreno que ainda faltam: elas têm lugar garantido antes das copas. */
const left = (i: number, j: number) => (HALF - i) * (HALF * 2 + 1) + (HALF - j);
