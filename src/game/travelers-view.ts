import * as THREE from "three";
import { makeHeroMaterial, Sculpt, type Surf, type Vec3 } from "./sculpt";

export type TravelActor = {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  kind: "gate" | "guard" | "smith" | "merchant" | "scribe" | "keeper" | "ranger";
  color: number;
};

const stone: Surf = [0.88, 0, 0, 5];
const cloth: Surf = [0.85, 0, 0, 4];
const skin: Surf = [0.9, 0, 0, 0];
const hide: Surf = [0.68, 0, 0, 2];
const steel: Surf = [0.43, 0.43, 0, 6];
const ember: Surf = [0.25, 0, 1.75, 0];
const gold = 0xdca55e;
const iron = 0x526074;
const leather = 0x623b2b;
const ink = 0x261e22;
const ivory = 0xf5e0b6;
const tau = Math.PI * 2;

function seedOf(id: string) {
  let n = 5381;
  for (let i = 0; i < id.length; i++) n = Math.imul(n, 33) ^ id.charCodeAt(i);
  return n >>> 0;
}

function rod(s: Sculpt, start: Vec3, end: Vec3, radius: number, color: number, surface: Surf) {
  s.tube([start, end], [radius, radius], color, surface, 0, { steps: 1, segs: 6 });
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

function resident(a: TravelActor, seed: number) {
  const b = new Sculpt();
  const h = new Sculpt();
  const job = a.kind;
  const complexion = [0xc1825f, 0xe2b28c, 0x9b6045, 0xd1956a][seed % 4];
  const hair = job === "keeper" ? 0xd3c9ad : [0x452d29, 0x291d1d, 0x8c4b2d][seed % 3];
  const coat = a.color;
  const robe = job === "keeper" || job === "scribe";
  const armored = job === "guard";
  const broad = job === "smith" || armored;
  const width = broad ? 0.23 : 0.195;
  const chest = armored ? iron : coat;
  const trim = job === "ranger" || job === "smith" ? leather : gold;
  const shape = { steps: 1, segs: 10, square: 3.4 };
  for (const side of [-1, 1]) {
    const x = side * 0.113;
    b.box([x, 0.08, 0.042], [0.176, 0.154, 0.31], 0x38282a, hide);
    b.box([x, 0.27, 0], [0.156, 0.32, 0.187], leather, hide);
    b.box([x, 0.405, 0], [0.166, 0.044, 0.2], trim, steel);
    b.box([x, 0.62, 0], [0.162, 0.41, 0.194], 0x3d3642, cloth);
    const ax = (width + 0.038) * side;
    const grip = side < 0 && job !== "merchant";
    b.box([ax, 1.156, 0], [0.148, 0.266, 0.206], chest, armored ? steel : cloth, 0, [0, 0, side * 0.098]);
    b.box([ax, 1.245, 0], [0.169, 0.075, 0.226], trim, steel);
    rod(b, [ax, 1.068, 0], [ax, grip ? 1.025 : 0.844, grip ? 0.222 : 0.085], 0.071, job === "smith" ? complexion : leather, hide);
    b.box([ax, grip ? 1.022 : 0.833, grip ? 0.23 : 0.082], [0.12, 0.143, 0.13], complexion, skin);
  }
  b.loft([[robe ? 0.18 : 0.68, 0.26, 0.19], [0.85, 0.19, 0.135], [0.98, 0.18, 0.13],
    [1.21, width, 0.161], [1.305, width, 0.137], [1.352, 0.09, 0.091]], chest, armored ? steel : cloth, 0, shape);
  b.box([0, 0.922, 0], [0.393, 0.083, 0.294], leather, hide);
  b.box([0, 0.925, 0.154], [0.091, 0.079, 0.02], gold, steel);
  b.box([0, 1.374, 0], [0.155, 0.16, 0.14], complexion, skin);
  b.cyl([0, 1.342, 0], 0.153, 0.088, trim, cloth, 0, [0, 0, 0], 0.88);
  for (const d of [-1, 1]) {
    h.box([0.161 * d, 1.55, 0], [0.049, 0.086, 0.065], complexion, skin);
    h.box([0.068 * d, 1.564, 0.148], [0.053, 0.043, 0.028], ink, skin);
    h.box([0.069 * d, 1.607, 0.149], [0.075, 0.013, 0.018], hair, hide, 0, [0, 0, d * 0.096]);
    h.box([0.075 * d, 1.575, 0.164], [0.012, 0.013, 0.005], ivory, skin);
    h.box([0.148 * d, 1.621, 0.001], [0.039, 0.135, 0.216], hair, hide);
  }
  h.loft([[1.402, 0.08, 0.082], [1.468, 0.145, 0.135], [1.552, 0.16, 0.152],
    [1.685, 0.161, 0.144], [1.745, 0.104, 0.091]], complexion, skin, 0, { ...shape, segs: 12 });
  h.box([0, 1.527, 0.151], [0.046, 0.056, 0.048], complexion, skin);
  h.box([0, 1.481, 0.139], [0.068, 0.013, 0.018], 0x754032, skin);
  h.box([0, 1.708, -0.01], [0.345, 0.129, 0.317], hair, hide);
  h.box([0, 1.6, -0.115], [0.308, 0.229, 0.11], hair, hide);
  const x = -width - 0.038;
  if (job === "guard") {
    h.box([0, 1.726, 0], [0.382, 0.154, 0.361], iron, steel);
    h.box([0, 1.653, 0.01], [0.403, 0.038, 0.381], gold, steel);
    h.box([0, 1.833, -0.037], [0.068, 0.128, 0.239], coat, cloth);
    b.cyl([x, 1.152, 0.25], 0.024, 2.283, leather, hide);
    b.crystal([x, 2.235, 0.25], 0.082, 0.28, 0xbcd6dc, steel);
    b.box([0.289, 0.908, 0.198], [0.352, 0.482, 0.085], coat, cloth);
    b.box([0.289, 0.904, 0.248], [0.117, 0.117, 0.05], gold, steel, 0, [0, 0, Math.PI / 4]);
    if (a.id === "dario") {
      h.crystal([0, 1.86, -0.033], 0.064, 0.31, gold, steel, 0, [-0.64, 0, 0]);
      b.box([0, 0.94, -0.204], [0.487, 0.758, 0.09], coat, cloth, 0, [0.16, 0, 0]);
    }
  } else if (job === "smith") {
    b.box([0, 0.92, 0.177], [0.357, 0.666, 0.056], leather, hide);
    b.box([0, 0.822, 0.213], [0.242, 0.142, 0.03], 0x8c5533, hide);
    b.cyl([x, 1.07, 0.258], 0.034, 0.53, 0xa47245, hide);
    b.box([x, 1.321, 0.253], [0.31, 0.154, 0.15], iron, steel);
    h.box([0, 1.438, 0.129], [0.244, 0.103, 0.113], hair, hide);
    h.box([0, 1.68, 0], [0.368, 0.054, 0.339], coat, cloth);
  } else if (job === "merchant") {
    h.cyl([0, 1.687, 0], 0.292, 0.035, 0xc48a43, cloth);
    h.cyl([0, 1.77, 0], 0.183, 0.159, coat, cloth);
    h.cyl([0, 1.733, 0], 0.19, 0.047, gold, steel);
    b.box([0, 1.048, -0.272], [0.446, 0.566, 0.307], leather, hide);
    b.cyl([0, 1.393, -0.274], 0.112, 0.598, ivory, cloth, 0, [0, 0, Math.PI / 2]);
    b.box([0, 1.124, 0.162], [0.074, 0.484, 0.039], leather, hide, 0, [0, 0, -0.658]);
    b.box([-0.126, 0.896, 0.204], [0.194, 0.191, 0.131], 0xa26131, hide);
    b.box([-0.126, 0.901, 0.28], [0.047, 0.045, 0.02], gold, steel);
    if (a.id === "rute") {
      b.ball([0.28, 0.892, 0.199], [0.084, 0.214, 0.089], 0xd89142, cloth, 0, [0, 0, -0.25], true);
      for (let i = -1; i < 2; i++) b.box([0.28 + i * 0.016, 0.892 + i * 0.068, 0.274], [0.092, 0.018, 0.021], ivory, cloth, 0, [0, 0, 0.33]);
    } else {
      b.ball([0.241, 0.779, 0.192], [0.088, 0.101, 0.082], 0x39bcae, ember, 0, [0, 0, 0], true);
      b.cyl([0.241, 0.886, 0.192], 0.046, 0.064, gold, steel);
    }
  } else if (job === "scribe") {
    h.box([0, 1.77, 0], [0.356, 0.086, 0.345], coat, cloth, 0, [0, 0, -0.114]);
    for (const d of [-1, 1]) h.ring([d * 0.073, 1.56, 0.177], 0.057, gold, steel);
    b.box([x + 0.065, 1.123, 0.313], [0.274, 0.331, 0.087], 0x742d39, hide);
    b.box([x + 0.065, 1.123, 0.362], [0.168, 0.22, 0.016], ivory, cloth);
    for (let i = 0; i < 4; i++) b.box([x + 0.065, 1.186 - i * 0.04, 0.373], [0.111, 0.012, 0.008], ink, hide);
  } else if (job === "keeper") {
    if (a.id === "sira") {
      for (const d of [-1, 1]) {
        h.tube([[d * 0.145, 1.65, -0.04], [d * 0.174, 1.44, 0.023], [d * 0.143, 1.207, 0.173]],
          [0.057, 0.048, 0.016], ivory, hide, 0, { segs: 7, steps: 4 });
      }
      h.box([0, 1.657, 0.179], [0.058, 0.058, 0.026], 0xffdf81, ember, 0, [0, 0, Math.PI / 4]);
    } else h.cone([0, 1.429, 0.133], 0.122, 0.228, hair, hide, 0, [Math.PI - 0.32, 0, 0], 0.56);
    h.cyl([0, 1.713, 0], 0.225, 0.07, coat, cloth);
    h.cone([0, 1.73, 0], 0.209, 0.272, coat, cloth);
    b.cyl([x, 0.9, 0.248], 0.034, 1.8, 0x805236, hide);
    b.ring([x, 1.836, 0.248], 0.102, gold, steel);
    b.crystal([x, 1.787, 0.248], 0.043, 0.126, coat, ember);
  } else {
    h.box([0, 1.66, -0.058], [0.399, 0.306, 0.333], coat, cloth);
    h.box([0, 1.693, 0.1], [0.398, 0.095, 0.199], coat, cloth);
    b.box([0, 0.984, -0.178], [0.448, 0.649, 0.091], coat, cloth, 0, [0.14, 0, 0]);
    b.tube([[x - 0.05, 0.447, 0.105], [x, 1.014, 0.27], [x - 0.05, 1.588, 0.105]],
      [0.013, 0.031, 0.013], leather, hide, 0, { segs: 6, steps: 5 });
    rod(b, [x - 0.05, 0.447, 0.105], [x - 0.05, 1.588, 0.105], 0.005, ivory, cloth);
    if (a.id === "lia") {
      for (let i = 0; i < 6; i++) {
        h.ball([0.145 + (i % 2) * 0.027, 1.54 - i * 0.058, 0.117 + i * 0.016],
          [0.042, 0.052, 0.04], i === 5 ? gold : 0x803e2d, hide, 0, [0, 0, 0], true);
      }
    }
  }
  return [b, h];
}

type Model = {
  root: THREE.Group;
  body: THREE.Mesh;
  head?: THREE.Mesh;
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

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.signal.scale.set(0.105, 0.17, 0.105);
    this.signal.visible = false;
    scene.add(this.signal);
  }

  private spawn(a: TravelActor): Model {
    const root = new THREE.Group();
    root.name = "traveler:" + a.id;
    const seed = seedOf(a.id);
    const pieces = a.kind === "gate" ? [gate(a, seed)] : resident(a, seed);
    const meshes = pieces.map((piece) => {
      const mesh = new THREE.Mesh(piece.build(false), this.surface);
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
      return mesh;
    });
    const model: Model = { root, body: meshes[0], head: meshes[1], color: a.color,
      kind: a.kind, phase: (seed % 257) / 257 * tau, seen: this.frame };
    if (model.head) model.head.geometry.translate(0, -1.385, 0);
    else {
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
    m.body.geometry.dispose();
    m.head?.geometry.dispose();
    m.sparks?.dispose();
    this.actors.delete(id);
  }

  update(points: readonly TravelActor[], x: number, z: number, timeSeconds: number, mission = "") {
    this.frame++;
    this.signal.visible = false;
    this.surface.tint.time.value = timeSeconds;
    for (const a of points) {
      const d2 = (a.x - x) ** 2 + (a.z - z) ** 2;
      const reach = a.kind === "gate" ? 92 : 48;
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
      if (!m) m = this.spawn(a);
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
      if (m.head) {
        const breath = 0.01 * Math.sin(2.4 * t);
        const facing = Math.atan2(x - a.x, z - a.z) - a.yaw;
        const turn = Math.atan2(Math.sin(facing), Math.cos(facing));
        const look = Math.max(0, 1 - d2 / 36) * Math.max(0, 1 - Math.abs(turn) / 2.5);
        m.body.scale.y = 1 + breath;
        m.head.position.y = 1.385 * m.body.scale.y;
        m.head.rotation.set(0.029 * Math.sin(t * 1.9), turn * look + 0.085 * Math.sin(0.87 * t), 0.024 * Math.cos(t));
        m.body.castShadow = m.head.castShadow = d2 < 25 ** 2;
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
    for (const [id, m] of this.actors) if (m.seen !== this.frame) this.remove(id, m);
  }

  dispose() {
    for (const [id, m] of this.actors) this.remove(id, m);
    this.surface.dispose();
    this.signal.removeFromParent();
    this.signal.material.dispose();
    this.glow.dispose();
    this.fleck.dispose();
  }
}
