import { portrait } from "./portrait-rig";
import { actorNumber, prepareHD, acquireHD, hasHD, type PreparedHD } from "./hd-model";
import { shadeCharacter } from "./character-shade";
import { NECK, resident, residentHeight, distantResident, type Strides } from "./resident-model";
import * as THREE from "three";
import { makeHeroMaterial, Sculpt, type Surf, type Vec3 } from "./sculpt";

export type TravelActor = {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  stride?: number;
  moving?: number;
  kind: "gate" | "guard" | "smith" | "merchant" | "scribe" | "keeper" | "ranger";
  color: number;
};

const stone: Surf = [0.88, 0, 0, 5];
const cloth: Surf = [0.85, 0, 0, 4];
const steel: Surf = [0.43, 0.43, 0, 6];
const ember: Surf = [0.25, 0, 1.75, 0];
const gold = 0xdca55e;
const ivory = 0xf5e0b6;
const tau = Math.PI * 2;

function seedOf(id: string) {
  let n = 5381;
  for (let i = 0; i < id.length; i++) n = Math.imul(n, 33) ^ id.charCodeAt(i);
  return n >>> 0;
}

function gate(a: TravelActor, seed: number) {
  const s = new Sculpt();
  const variant = a.id === "abismo" ? 1 : a.id === "elisia" || a.id === "feira" ? 2
    : a.id === "fogo" || a.id === "castelo" ? 0 : seed % 3;
  const masonry = [
    [0x605861, 0x82767a, 0xb4a08e, 0x3a303a],
    [0x354052, 0x536075, 0x7c8e99, 0x242635],
    [0x807564, 0xb7a286, 0xd4c6ac, 0x54453e],
  ][variant];
  const [dark, mid, light, joint] = masonry;
  const c = a.color;
  // O arco tem a mesma leitura nos dois sentidos, sem plano opaco na passagem.
  s.box([0, 0.015, 0], [3.64, 0.08, 1.16], dark, stone);
  for (const side of [-1, 1]) {
    const x = side * 1.56;
    s.box([x, 0.1, 0], [1.04, 0.31, 1.13], dark, stone);
    s.box([x, 0.29, 0], [0.88, 0.13, 0.97], light, stone);
    s.box([x, 1.12, 0], [0.59, 1.64, 0.63], joint, stone);
    for (let i = 0; i < 3; i++) {
      const y = 0.59 + i * 0.49;
      s.box([x, y, 0], [0.67, 0.466, 0.73], i === 1 ? mid : dark, stone);
      for (const face of [-1, 1]) {
        const z = 0.38 * face;
        s.box([x, y, z], [0.26, 0.34, 0.04], joint, stone);
        const k = (i + variant) % 3;
        s.box([x, y, z * 1.068], [0.027, 0.26, 0.021], c, ember);
        for (const d of [-1, 1]) {
          s.box([x + d * 0.046, y + (k === 2 ? d : 1) * 0.022, z * 1.07],
            [0.027, 0.137, 0.021], c, ember, 0, [0, 0, (k === 1 ? -d : k === 2 ? 1 : d) * 0.78]);
        }
      }
    }
    s.box([x, 1.83, 0], [0.76, 0.09, 0.79], gold, steel);
    s.box([x, 1.94, 0], [0.83, 0.15, 0.89], light, stone);
    s.box([side * 1.205, 1.09, 0], [0.055, 1.56, 0.15], c, ember);
    s.box([0, 0.06, 0.44 * side], [2.11, 0.016, 0.026], c, ember);
    for (const face of [-1, 1]) {
      s.box([x + side * 0.213, 1.08, face * 0.371], [0.038, 1.45, 0.03], gold, steel);
    }
    if (a.id === "castelo") {
      const tower = x + side * 0.31;
      s.box([tower, 1.31, 0], [0.26, 2.05, 0.56], mid, stone);
      s.box([tower, 2.36, 0], [0.43, 0.16, 0.74], light, stone);
      for (const d of [-1, 1]) s.box([tower, 2.524, 0.26 * d], [0.42, 0.2, 0.206], mid, stone);
    } else if (a.id === "feira") {
      for (const d of [-1, 1]) {
        const z = d * 0.468;
        s.box([x, 2.17, z], [0.45, 0.057, 0.055], gold, steel);
        s.box([x, 1.989, z], [0.295, 0.34, 0.039], c, cloth);
        s.box([x, 1.835, z], [0.205, 0.205, 0.039], c, cloth, 0, [0, 0, Math.PI / 4]);
        s.box([x, 1.975, z + d * 0.02], [0.108, 0.108, 0.034], ivory, cloth, 0, [0, 0, Math.PI / 4]);
      }
    } else if (variant === 0) {
      s.box([x + side * 0.338, 1.29, 0], [0.24, 1.92, 0.52], mid, stone);
      s.crystal([x + side * 0.338, 2.23, 0], 0.19, 0.65, gold, steel);
    } else if (variant === 1) {
      s.crystal([x + side * 0.19, 2, 0], 0.18, 1.03, dark, stone, 0, [0, 0, -side * 0.31]);
      s.crystal([x + side * 0.32, 2, 0], 0.094, 0.5, c, ember, 0, [0, 0, -side * 0.5]);
    } else {
      for (const d of [-1, 1]) {
        s.ring([x, 2.05, d * 0.445], [0.182, 0.182, 0.115], gold, steel);
        s.ball([x, 2.05, d * 0.452], 0.1, c, ember, 0, [0, 0, 0], true);
      }
    }
  }
  const count = 13;
  for (let i = 0; i < count; i++) {
    const angle = (i + 0.5) * Math.PI / count;
    const top = i === 6;
    const outer = top ? 2.035 : (i % 2 ? 1.91 : 1.86);
    // Cada aduela é um prisma em cunha, com chanfro na frente e no verso.
    const profile = [[1.22, -0.32], [1.28, -0.38], [outer - 0.06, -0.38], [outer, -0.32],
      [outer, 0.32], [outer - 0.06, 0.38], [1.28, 0.38], [1.22, 0.32]];
    const half = Math.PI / count * 0.487;
    const vertex = (j: number, t: number): Vec3 => {
      const [r, z] = profile[j];
      return [r * Math.cos(t), 2 + r * Math.sin(t), z * (top ? 1.27 : 1)];
    };
    s.grid(2, 8, (row, j) => vertex(j, angle + (row ? half : -half)), true, top ? light : i % 2 ? mid : dark, stone);
    for (const d of [-1, 1]) {
      const t = angle + d * half;
      s.grid(2, 4, (row, j) => vertex((row ? 7 - j : j), t), false, joint, stone, 0, true);
      s.box([1.535 * Math.cos(angle), 2 + 1.535 * Math.sin(angle), d * (top ? 0.5 : 0.39)],
        [0.144, 0.144, 0.045], i % 2 ? gold : c, i % 2 ? steel : ember, 0, [0, 0, angle + Math.PI / 4]);
    }
    s.box([1.20 * Math.cos(angle), 2 + 1.20 * Math.sin(angle), 0],
      [0.05, 0.276, 0.15], c, ember, 0, [0, 0, angle]);
  }
  s.crystal([0, 3.98, 0], 0.21, 0.54, c, ember);
  s.box([0, 4, 0], [0.44, 0.08, 0.49], gold, steel);
  return s;
}

type Model = {
  root: THREE.Group;
  body: THREE.Mesh;
  head?: THREE.Mesh;
  distant?: boolean;
  legs?: THREE.Mesh[];
  portrait?: ReturnType<typeof portrait>;
  releaseHD?: () => void;
  props?: THREE.Mesh;
  sparks?: THREE.InstancedMesh;
  phase: number;
  kind: TravelActor["kind"];
  color: number;
  seen: number;
};

/** Coordenadas de mundo, pés em y. Toda a alvenaria usa uma única malha. */
export class TravelersView {
  private readonly scene: THREE.Scene;
  private readonly actors = new Map<string, Model>();
  private readonly surface = makeHeroMaterial();
  private readonly fleck = new THREE.OctahedronGeometry(1, 0);
  private readonly signal = new THREE.Mesh(this.fleck, new THREE.MeshBasicMaterial({ color: 0xffce64, toneMapped: false }));
  private readonly glow = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.86,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  private readonly matrix = new THREE.Matrix4();
  private frame = 0;

  private readonly waiting = new Map<string, {cancel: () => void; seen: number; retry: number}>();

  constructor(scene: THREE.Scene, private readonly supplied?: (id: number) => PreparedHD) {
    this.scene = scene;
    this.signal.scale.set(0.105, 0.17, 0.105);
    this.signal.visible = false;
    scene.add(this.signal);
  }

  private spawn(a: TravelActor, distant: boolean): Model | undefined {
    const id = a.kind === "gate" ? 0 : actorNumber(a.id);
    if (id && !this.supplied && !hasHD(id)) {
      const old = this.waiting.get(a.id);
      if (old && old.retry > this.frame) {
        old.seen = this.frame;
        return;
      }
      const entry = { cancel: () => {}, seen: this.frame, retry: Infinity };
      this.waiting.set(a.id, entry);
      entry.cancel = prepareHD(id, () => {
        this.waiting.delete(a.id);
      }, () => { entry.retry = this.frame + 180; });
      return;
    }
    const hd = id ? (this.supplied?.(id) ?? acquireHD(id, this.surface)) : undefined;
    const root = new THREE.Group();
    root.name = "traveler:" + a.id;
    const seed = seedOf(a.id);
    const add = (geometry: THREE.BufferGeometry, mat: THREE.Material) => {
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
      return mesh;
    };
    // Lia tem um esqueleto completo, incluindo braços, dedos e cabelo.
    // Não passe pelo modelo de duas peças nem crie arco, aljava ou carta.
    if (id === 31 && hd && hd.body.hasAttribute("skinWeight")) {
      const rig = portrait(31, hd.body, hd.material);
      root.scale.setScalar(residentHeight(a.id));
      root.add(rig.mesh);
      const model: Model = { root, body: rig.mesh, portrait: rig, releaseHD: hd.release,
        color: a.color, kind: a.kind, phase: (seed % 257) / 257 * tau, seen: this.frame };
      this.scene.add(root);
      this.actors.set(a.id, model);
      return model;
    }
    const legs: Strides | undefined = a.stride === undefined ? undefined : [new Sculpt(), new Sculpt()];
    const pieces = !hd && !distant && a.kind !== "gate" ? resident(a, false, legs) : undefined;
    const body = hd ? add(hd.body, hd.material) : add(pieces ? shadeCharacter(pieces[0].build(false)) :
      (distant ? distantResident(a, legs) : gate(a, seed)).build(false), this.surface);
    const head = hd?.head ? add(hd.head, hd.material) : pieces ? add(shadeCharacter(pieces[1].build(false)).translate(0,-NECK,0), this.surface) : undefined;
    const model: Model = { root, body, head, distant, color: a.color, releaseHD:hd?.release,
      kind: a.kind, phase: (seed % 257) / 257 * tau, seen: this.frame };
    if (legs) model.legs = legs.map(leg => add(leg.build(false).translate(0, -.84, 0), this.surface));
    if (head || distant) {
      root.scale.setScalar(residentHeight(a.id));
      if (hd) {
        const props = new THREE.Mesh(resident(a, true)[0].build(false), this.surface);
        if (props.geometry.index?.count) {
          props.receiveShadow = props.castShadow = true;
          body.add(props);
          model.props = props;
        } else props.geometry.dispose();
      }
    } else {
      const motes = new THREE.InstancedMesh(this.fleck, this.glow, 22);
      motes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      motes.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.6, 0), 2.2);
      const tint = new THREE.Color(a.color).lerp(new THREE.Color(0xffffff), 0.21);
      for (let i = 0; i < motes.count; i++) motes.setColorAt(i, tint);
      root.add(motes);
      model.sparks = motes;
    }
    this.scene.add(root);
    this.actors.set(a.id, model);
    return model;
  }

  private remove(id: string, m: Model) {
    m.root.removeFromParent();
    m.portrait?.dispose();
    m.releaseHD?.();
    m.props?.geometry.dispose();
    m.legs?.forEach(leg => leg.geometry.dispose());
    if (!m.releaseHD) {
      m.body.geometry.dispose();
      m.head?.geometry.dispose();
    }
    m.sparks?.dispose();
    this.actors.delete(id);
  }

  update(points: readonly TravelActor[], x: number, z: number, timeSeconds: number, mission = "", minimal = false) {
    this.frame++;
    this.signal.visible = false;
    this.surface.tint.time.value = timeSeconds;
    for (const a of points) {
      const d2 = (a.x - x) ** 2 + (a.z - z) ** 2;
      const reach = a.kind === "gate" ? (minimal ? 58 : 92) : (minimal ? 31 : 48);
      let m = this.actors.get(a.id);
      if (m && (m.kind !== a.kind || m.color !== a.color)) {
        this.remove(a.id, m);
        m = undefined;
      }
      // Manter uma margem de descarte evita reconstruir a malha na borda.
      if (d2 > reach * reach) {
        if (m && d2 < (reach + 12) ** 2) {
          m.root.visible = false;
          m.seen = this.frame;
        }
        continue;
      }
      // A diferença entre as duas distâncias impede a troca repetida de
      // malhas quando o jogador anda perto da borda do nível de detalhe.
      const detail = (minimal ? 8 : 14) + (m && !m.distant ? 4 : 0);
      const distant = a.kind !== "gate" && !actorNumber(a.id) && d2 > detail * detail;
      if (m && !!m.distant !== distant) {
        this.remove(a.id, m);
        m = undefined;
      }
      if (!m) m = this.spawn(a, distant);
      if (!m) continue;
      m.seen = this.frame;
      m.root.visible = true;
      m.root.position.set(a.x, a.y, a.z);
      m.root.rotation.y = a.yaw;
      const t = timeSeconds + m.phase;
      if (mission === a.id && d2 < 24 * 24) {
        this.signal.visible = true;
        this.signal.position.set(a.x, a.y + 2.32 + 0.07 * Math.sin(2.5 * t), a.z);
        this.signal.rotation.y = t * 1.4;
      }
      if (m.legs) {
        const phase = a.stride ?? 0, weight = a.moving ?? 0;
        const swing = Math.sin(phase) * weight, lift = Math.cos(phase) * weight;
        m.body.rotation.y = -.067 * swing;
        const rise = .023 * lift * lift;
        m.body.position.y = rise;
        for (let k = 0; k < 2; k++) {
          const leg = m.legs[k], side = k ? 1 : -1;
          leg.position.y = .84 + .072 * Math.max(0, -side * lift);
          leg.rotation.x = side * swing * .262;
          leg.castShadow = d2 < 20 ** 2;
        }
      }
      if (m.distant) {
        m.body.castShadow = d2 < 20 ** 2;
        continue;
      }
      if (m.portrait || m.head) {
        const breath = 0.01 * Math.sin(2.4 * t);
        const facing = Math.atan2(x - a.x, z - a.z) - a.yaw;
        const turn = Math.atan2(Math.sin(facing), Math.cos(facing));
        const look = Math.max(0, 1 - d2 / 36) * Math.max(0, 1 - Math.abs(turn) / 2.5);
        if (m.portrait) {
          m.portrait.near(d2 < 13 ** 2);
          m.portrait.lookAtVisitor(t, turn * look);
          m.body.castShadow = d2 < 25 ** 2;
          continue;
        }
        if (!m.head) continue;
        m.body.scale.y = 1 + breath;
        m.head.position.y = NECK * m.body.scale.y + m.body.position.y;
        m.head.rotation.set(0.029 * Math.sin(t * 1.9), turn * look + 0.085 * Math.sin(0.87 * t), 0.024 * Math.cos(t));
        m.body.castShadow = m.head.castShadow = d2 < 25 ** 2;
        if (m.props) m.props.castShadow = m.body.castShadow;
      }
      if (m.sparks) {
        const motes = m.sparks;
        motes.visible = d2 < 38 ** 2;
        if (!motes.visible) continue;
        for (let i = 0; i < motes.count; i++) {
          const u = (i * 0.618 + t * (0.19 + (i % 4) * 0.033)) % 1;
          const angle = i * 2.4 + t * 0.88;
          const radius = Math.sin(u * Math.PI) * (0.012 + (i % 5) * 0.0038);
          this.matrix.makeScale(radius, radius * 2, radius);
          this.matrix.setPosition(Math.sin(angle) * (1.09 - 0.45 * u * u), 0.13 + u * 2.78, Math.cos(angle) * 0.31);
          motes.setMatrixAt(i, this.matrix);
        }
        motes.instanceMatrix.needsUpdate = true;
      }
    }
    for (const [id, load] of this.waiting) if (load.seen !== this.frame) {
      load.cancel();
      this.waiting.delete(id);
    }
    for (const [id, m] of this.actors) if (m.seen !== this.frame) this.remove(id, m);
  }

  dispose() {
    for (const load of this.waiting.values()) load.cancel();
    this.waiting.clear();
    for (const [id, m] of this.actors) this.remove(id, m);
    this.surface.dispose();
    this.signal.removeFromParent();
    this.signal.material.dispose();
    this.glow.dispose();
    this.fleck.dispose();
  }
}
