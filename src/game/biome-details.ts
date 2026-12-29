import * as THREE from "three";
import { M } from "@/game/blocks";
import type { BiomeId } from "@/game/content";
import { h32, hash01 } from "@/game/noise";
import { Sculpt, type Surf, type Vec3 } from "@/game/sculpt";
import { cellKey, WATER, type World } from "@/game/world";

const matte: Surf = [1, 0, 0, 0];
const tau = Math.PI * 2;

// A camada de capim, flores de campo, juncos, ossos e seixos já vem do mesher.
// Cada forma abaixo ocupa só a célula de apoio e não altera a colisão.
function cluster(biome: BiomeId) {
  const s = new Sculpt();
  const stem = (a: Vec3, b: Vec3, r: number, color: number) =>
    s.tube([a, b], [r, r * 0.78], color, matte, 0, { segs: 5, steps: 1 });
  const leaf = (point: Vec3, radius: number, length: number, angle: number, tilt: number, color: number) =>
    s.crystal(point, radius, length, color, matte, 0, [0, angle, tilt]);
  const whorl = (n: number, y: number, size: number, tilt: number, a: number, b: number) => {
    for (let i = 0; i < n; i++) {
      leaf([0, y, 0], size * 0.2, size * (1 - (i % 3) * 0.08), i * tau / n, tilt, i % 2 ? a : b);
    }
  };
  // Desenhos rasos sobre o piso. A altura nunca sugere um bloco coletável.
  const patch = (x: number, z: number, y: number, radii: number[], color: number) => {
    s.grid(2, radii.length, (outer, i) => {
      const a = i * tau / radii.length;
      const r = radii[i] * outer;
      return [x + Math.cos(a) * r, y + 0.009 * (1 - outer), z + Math.sin(a) * r];
    }, true, color, matte, 0, true);
  };
  if (biome === "floresta") {
    // Três cogumelos de chapéu ferrugem em alturas diferentes.
    for (const [x, z, h, r] of [[0, -0.08, 0.41, 0.182], [-0.186, 0.094, 0.235, 0.116], [0.173, 0.08, 0.172, 0.097]]) {
      stem([x, -0.025, z], [x, h, z], r * 0.28, 0xffdfad);
      s.loft([[h - 0.04, 0, 0], [h - 0.019, r, r], [h + 0.052, r * 0.84, r * 0.84],
        [h + 0.11, 0, 0]], 0xb64221, matte, 0, { segs: 7, steps: 1, at: [x, 0, z] });
      s.box([x, h + 0.096, z], [0.043, 0.021, 0.045], 0xffc575, matte);
    }
  } else if (biome === "pantano") {
    // Jarros com boca escura, para se destacar contra o junco alto.
    whorl(7, 0, 0.36, 0.99, 0x576a25, 0x889946);
    for (const [x, z, h] of [[-0.11, 0.06, 0.46], [0.078, -0.068, 0.68], [0.144, 0.123, 0.35]]) {
      s.loft([[0, 0.023, 0.023], [h * 0.62, 0.082, 0.082], [h - 0.065, 0.057, 0.057],
        [h, 0.096, 0.096], [h, 0.059, 0.059]], 0xbc5639, matte, 0, { at: [x, 0, z], segs: 7, steps: 1 });
      s.cone([x, h - 0.022, z], 0.066, 0.018, 0x361934, matte);
    }
  } else if (biome === "deserto") {
    whorl(9, 0.032, 0.398, 1.13, 0x448476, 0x65925d);
    whorl(7, 0.04, 0.346, 0.58, 0x73b187, 0x4c9e89);
    stem([0, 0, 0], [0, 0.51, 0], 0.023, 0xa7bc77);
    whorl(5, 0.444, 0.14, 0.44, 0xff783f, 0xffba54);
  } else if (biome === "gelo") {
    // Ramos de bagas vermelhas sob uma camada de neve.
    for (let i = 0; i < 5; i++) {
      const x = Math.cos(i * 2.4) * 0.216;
      const z = Math.sin(i * 2.4) * 0.216;
      const y = 0.23 + (i % 3) * 0.076;
      stem([0, 0, 0], [x, y, z], 0.023, 0x534152);
      s.box([x, y, z], [0.115, 0.072, 0.111], 0x254856, matte);
      s.box([x, y + 0.045, z], [0.121, 0.038, 0.116], 0xe8f6ff, matte);
      s.box([x, y - 0.035, z + 0.064], [0.055, 0.058, 0.054], 0xc72b38, matte);
    }
  } else if (biome === "trevas") {
    // Cápsulas púrpura no topo de talos retorcidos.
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.19;
      const z = (i % 2) * 0.21 - 0.1;
      const y = 0.41 + i * 0.103;
      s.tube([[0, -0.01, 0], [x - 0.093, y * 0.57, z], [x, y, z]],
        [0.057, 0.023], 0x402748, matte, 0, { segs: 5, steps: 2 });
      for (let j = 0; j < 4; j++) leaf([x, y - 0.052, z], 0.043, 0.171, j * tau / 4, 0.51, 0x9155bd);
      s.crystal([x, y, z], 0.057, 0.135, 0xffa2ff, matte);
    }
  } else if (biome === "sagrado") {
    whorl(6, 0.012, 0.352, 1.05, 0x83944e, 0x9bb550);
    stem([0, -0.01, 0], [0, 0.445, 0], 0.024, 0x9aa348);
    whorl(8, 0.445, 0.28, 1.19, 0xfff8dc, 0xffdd8f);
    whorl(6, 0.456, 0.195, 0.73, 0xffbe4d, 0xfff9de);
    s.crystal([0, 0.47, 0], 0.064, 0.187, 0xe69226, matte);
  } else if (biome === "mata") {
    // Samambaia de três frondes arqueadas e folíolos em pares.
    for (let i = 0; i < 3; i++) {
      const a = i * tau / 3;
      const dx = Math.cos(a), dz = Math.sin(a);
      const h = 0.43 - i * 0.05;
      s.tube([[0, 0, 0], [0.14 * dx, h, 0.14 * dz], [0.34 * dx, h * 0.79, 0.34 * dz]],
        [0.021, 0.006], 0x87ac3e, matte, 0, { segs: 4, steps: 1 });
      for (const side of [-1, 1]) for (let j = 0; j < 3; j++) {
        const t = j / 3;
        const d = 0.14 + 0.2 * t;
        const w = side * (0.116 - 0.042 * t);
        s.grid(2, 2, (r, c) => {
          const length = d + r * 0.07 + c * (0.059 - r * 0.032);
          return [dx * length - dz * r * w, h * (1 - t * 0.21) - 0.044 * r - 0.019 * c, dz * length + dx * r * w];
        }, false, j % 2 ? 0x659538 : 0x467b31, matte, 0, true);
      }
    }
  } else if (biome === "pedral") {
    // Líquens aderidos à laje. Os espigões de pedra já são voxels mineráveis.
    patch(-0.07, 0.04, 0.009, [0.16, 0.11, 0.175, 0.14, 0.2, 0.1, 0.12, 0.17], 0x8d954e);
    patch(-0.11, 0.036, 0.021, [0.08, 0.04, 0.085, 0.057, 0.094, 0.06], 0x5f673e);
    patch(0.13, -0.12, 0.01, [0.09, 0.06, 0.054, 0.083, 0.073], 0xbb9046);
  } else if (biome === "prisma") {
    // Dois reflexos planos. Toda agulha que se ergue do chão pertence ao terreno.
    patch(-0.06, 0.03, 0.01, [0.21, 0.025, 0.18, 0.025, 0.21, 0.025, 0.18, 0.025], 0xe4fbff);
    patch(0.12, -0.09, 0.012, [0.09, 0.018, 0.08, 0.018, 0.09, 0.018, 0.08, 0.018], 0x99ffff);
  } else if (biome === "savana") {
    // Espigas secas dobradas pelo vento.
    whorl(6, 0, 0.31, 0.83, 0xb89240, 0x938839);
    for (const [x, z, y] of [[0.08, -0.086, 0.47], [-0.13, 0.04, 0.31], [0.14, 0.11, 0.38]]) {
      stem([0, -0.01, 0], [x, y, z], 0.013, 0xbfa353);
      s.tube([[x, y, z], [x + 0.059, y + 0.105, z], [x + 0.14, y + 0.143, z]],
        [0.021, 0.043, 0.002], 0xf3d58c, matte, 0, { segs: 5, steps: 1 });
    }
  } else if (biome === "brejoazul") {
    // Muda de mangue. As raízes saem do caule e voltam à turfa.
    for (let i = 0; i < 4; i++) {
      const a = tau * i / 4, x = Math.cos(a), z = Math.sin(a);
      s.tube([[0, 0.24, 0], [x * 0.14, 0.18, z * 0.14], [x * 0.22, -0.02, z * 0.22]],
        [0.043, 0.021], 0x704738, matte, 0, { segs: 5, steps: 1 });
    }
    stem([0, 0.215, 0], [0, 0.39, 0], 0.042, 0x8b6038);
    whorl(5, 0.38, 0.25, 1.05, 0x24866c, 0x5ca44d);
    whorl(3, 0.39, 0.157, 0.42, 0x98cc5d, 0xa5d958);
  } else if (biome === "salinas") {
    // Salicórnia rosa entre as crostas de sal.
    for (let i = 0; i < 5; i++) {
      const a = i * tau / 5, h = i % 2 ? 0.17 : 0.26;
      const x = Math.cos(a) * 0.12, z = Math.sin(a) * 0.12;
      stem([0, -0.01, 0], [x, h * 0.59, z], 0.037, 0x985966);
      s.loft([[h * 0.52, 0.015, 0.015], [h * 0.75, 0.049, 0.049], [h, 0.023, 0.023], [h + 0.018, 0, 0]],
        i % 2 ? 0xed898e : 0xbb4361, matte, 0, { segs: 5, steps: 1, at: [x, 0, z] });
    }
  } else if (biome === "outono") {
    // Folhas caídas de cinco pontas junto a um graveto.
    stem([-0.28, 0.014, -0.1], [0.19, 0.019, 0.15], 0.017, 0x5d361d);
    patch(-0.19, 0.057, 0.016, [0.12, 0.061, 0.17, 0.067, 0.15, 0.05, 0.086, 0.04, 0.12, 0.053], 0xcc4b13);
    patch(0.11, -0.069, 0.021, [0.18, 0.063, 0.12, 0.049, 0.092, 0.038, 0.12, 0.06, 0.156, 0.071], 0xf4a32a);
    patch(0.16, 0.19, 0.028, [0.08, 0.034, 0.106, 0.038, 0.08, 0.04, 0.079, 0.028, 0.091, 0.036], 0xffce4e);
  } else {
    // Fumarolas baixas de enxofre, sem os espinhos de obsidiana do terreno.
    for (const [x, z, h, r] of [[-0.109, 0, 0.36, 0.18], [0.133, 0.09, 0.21, 0.151], [0.101, -0.143, 0.16, 0.112]]) {
      s.loft([[-0.024, r, r], [h * 0.68, r * 0.62, r * 0.62], [h, r * 0.82, r * 0.82],
        [h, r * 0.48, r * 0.48]], 0x71362a, matte, 0, { at: [x, 0, z], segs: 7, steps: 1 });
      s.cone([x, h - 0.036, z], r * 0.64, 0.053, 0xff9631, matte);
    }
  }
  const geo = s.build(false);
  geo.deleteAttribute("surf");
  return geo;
}

const ground: Record<BiomeId, readonly number[]> = {
  floresta: [M.GRASS], pantano: [M.GRASS, M.MUD], deserto: [M.SAND],
  gelo: [M.SNOW], trevas: [M.GLOOM, M.GRASS], sagrado: [M.HOLY], vulcao: [M.ASH, M.BASALT],
  mata: [M.MULCH, M.MOSS, M.PODZOL], pedral: [M.BLUE_SLATE, M.GRANITE, M.ANDESITE],
  prisma: [M.PRISM], savana: [M.OCHRE, M.GRASS], brejoazul: [M.BLUE_PEAT, M.MUD],
  salinas: [M.SALT, M.WHITESAND], outono: [M.PODZOL, M.REDDIRT, M.AMBER],
};

// Um candidato fixo por quadrado de quatro blocos. Os mais próximos vêm primeiro.
const offsets = Array.from({ length: 121 }, (_, i) => {
  const x = i % 11 - 5;
  const z = Math.floor(i / 11) - 5;
  return { x, z, d2: x * x + z * z };
}).sort((a, b) => a.d2 - b.d2);
type Patch = { x: number; z: number; y: number; biome: BiomeId; size: number; angle: number };
type Batch = THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;

export class BiomeDetails {
  private readonly patches = new Map<number, Patch>();
  private readonly batches = new Map<BiomeId, Batch>();
  private readonly matrix = new THREE.Matrix4();
  private readonly world: World;
  private readonly scene: THREE.Scene;
  private changes = -1;
  private blockers = -1;
  private gx = Infinity;
  private gz = Infinity;
  private rich = false;
  private cursor = 0;
  private rest = 0;

  constructor(scene: THREE.Scene, world: World) {
    this.scene = scene;
    this.world = world;
  }

  private batch(id: BiomeId): Batch {
    let b = this.batches.get(id);
    if (!b) {
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true,
        emissive: id === "trevas" ? 0x260a38 : id === "vulcao" ? 0x2c0b02 : id === "prisma" ? 0x64cbe1 : 0x000000 });
      b = new THREE.InstancedMesh(cluster(id), mat, offsets.length);
      b.name = "biome:" + id;
      b.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      b.count = 0;
      this.batches.set(id, b);
      this.scene.add(b);
    }
    return b;
  }

  private sample(x: number, z: number) {
    const w = this.world;
    const key = cellKey(x, 0, z);
    // groundColumn e cell geram o pedaço ausente. Nunca chamá-los antes de has.
    if (!w.has(x, z)) return this.patches.delete(key);
    const y = w.groundColumn(x, z);
    const floor = cellKey(x, y - 1, z);
    if (y < WATER || w.placed.has(floor) || w.carved.has(floor) || w.solid(x, y, z) || w.solid(x, y + 1, z)) {
      return this.patches.delete(key);
    }
    const biome = w.biomeId(x, z);
    const old = this.patches.get(key);
    if (old && old.y === y && old.biome === biome) return false;
    if (!ground[biome].includes(w.cell(x, y - 1, z)) || w.guarded(x, z)) return this.patches.delete(key);
    // O mesmo sorteio do mesher evita sobrepor juncos, espinhos e pedras.
    const roll = hash01(x * 7, z * 13, w.seed + 300);
    const minRoll = biome === "pantano" ? 0.41 : biome === "trevas" ? 0.22 :
      biome === "pedral" || biome === "prisma" ? 0.72 : biome === "salinas" ? 0.61 : 0.055;
    if (roll > 0.945 || roll < minRoll) {
      return this.patches.delete(key);
    }
    this.patches.set(key, { x, y, z, biome, size: 0.68 + 0.43 * hash01(x, z, w.seed + 760),
      angle: tau * hash01(x, z, w.seed + 761) });
    return true;
  }

  private draw() {
    for (const b of this.batches.values()) b.count = 0;
    for (const p of this.patches.values()) {
      const b = this.batch(p.biome);
      this.matrix.makeRotationY(p.angle).scale(this.scale.setScalar(p.size));
      this.matrix.setPosition(p.x + 0.5, p.y, p.z + 0.5);
      b.setMatrixAt(b.count++, this.matrix);
    }
    for (const b of this.batches.values()) {
      b.visible = b.count > 0;
      if (!b.visible) continue;
      b.instanceMatrix.needsUpdate = true;
      b.computeBoundingSphere();
    }
  }

  private readonly scale = new THREE.Vector3();

  update(x: number, y: number, z: number, rich: boolean) {
    const w = this.world;
    if (y < WATER - 2) {
      if (this.gx === Infinity) return;
      this.gx = Infinity;
      this.patches.clear();
      this.draw();
      return;
    }
    const gx = Math.floor(x / 4), gz = Math.floor(z / 4);
    const radius = rich ? 5 : 3;
    const moved = gx !== this.gx || gz !== this.gz || rich !== this.rich;
    const edited = this.changes !== w.changes || this.blockers !== w.blockers.size;
    let dirty = false;
    if (moved || edited) {
      this.gx = gx;
      this.gz = gz;
      this.rich = rich;
      this.changes = w.changes;
      this.blockers = w.blockers.size;
      this.rest = this.cursor = 0;
      for (const [key, p] of this.patches) {
        const dx = Math.floor(p.x / 4) - gx, dz = Math.floor(p.z / 4) - gz;
        const base = cellKey(p.x, p.y - 1, p.z), foot = cellKey(p.x, p.y, p.z);
        if (dx * dx + dz * dz > radius * radius || w.carved.has(base) || w.placed.has(base)
          || w.placed.has(foot) || w.blockers.has(foot) || !w.has(p.x, p.z)) {
          this.patches.delete(key);
          dirty = true;
        }
      }
    }
    if (this.rest > 0) {
      this.rest--;
      return;
    }
    for (let i = 0; i < (rich ? 5 : 3); i++) {
      const off = offsets[this.cursor++];
      if (!off || off.d2 > radius * radius) {
        this.cursor = 0;
        this.rest = 45;
        break;
      }
      const u = gx + off.x, v = gz + off.z;
      const n = h32(u, v, w.seed + 759);
      const changed = this.sample(u * 4 + (n & 3), v * 4 + ((n >> 3) & 3));
      dirty = dirty || changed;
    }
    if (dirty) this.draw();
  }

  dispose() {
    for (const b of this.batches.values()) {
      b.removeFromParent();
      b.dispose();
      b.geometry.dispose();
      b.material.dispose();
    }
    this.batches.clear();
    this.patches.clear();
  }
}
