import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { M } from "@/game/blocks";
import { metalColor, TOOL_METALS, type StationKind, type ToolKind } from "@/game/gear";

/** Peças que não são bloco: rocha de veio, ferramentas, bancada, forja, bigorna e marco. */

const lambert = (color: number, glow = 0) => {
  const m = new THREE.MeshLambertMaterial({ color, flatShading: true });
  if (glow) m.emissive.setHex(color).multiplyScalar(glow);
  return m;
};

function lump(r: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, turn: number) {
  const g = new THREE.IcosahedronGeometry(r, 1);
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const a = pos.getX(i);
    const b = pos.getY(i);
    const c = pos.getZ(i);
    // Mesmo vértice, mesmo desvio: a rocha amassa sem abrir fresta.
    const n = 1 + Math.sin(a * 19 + b * 31 + c * 23 + turn) * 0.13;
    pos.setXYZ(i, a * n, b * n, c * n);
  }
  g.rotateY(turn);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  g.computeVertexNormals();
  return g;
}

export function veinRockGeo(): THREE.BufferGeometry {
  return mergeGeometries([
    lump(0.5, 0, 0.26, 0, 1, 0.95, 0.95, 0.4),
    lump(0.3, 0.3, 0.12, 0.22, 1, 0.9, 1, 1.7),
    lump(0.27, -0.32, 0.1, 0.16, 1.1, 0.8, 1, 2.9),
    lump(0.24, 0.08, 0.08, -0.4, 1.2, 0.8, 1, 4.1),
  ])!;
}

/** Pontas do minério saindo da rocha. */
export function veinOreGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const at: [number, number, number, number][] = [
    [0.1, 0.72, 0.05, 0.17],
    [-0.2, 0.58, 0.2, 0.14],
    [0.32, 0.5, 0.18, 0.13],
    [-0.08, 0.42, 0.42, 0.14],
    [-0.42, 0.34, -0.06, 0.13],
    [0.36, 0.36, -0.26, 0.13],
    [0.02, 0.5, -0.38, 0.13],
    [0.36, 0.2, 0.44, 0.09],
  ];
  at.forEach(([x, y, z, r], i) => {
    const g = new THREE.OctahedronGeometry(r, 0);
    g.scale(0.72, 1.35, 0.72);
    g.rotateY(i * 1.3);
    q.setFromUnitVectors(up, new THREE.Vector3(x, y - 0.2, z).normalize());
    g.applyQuaternion(q);
    g.translate(x, y, z);
    parts.push(g);
  });
  return mergeGeometries(parts)!;
}

function part(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/** Cabo em (0,0,0), ponta em +y. O gume olha para +z. */
export function makeTool(kind: ToolKind, level: number): THREE.Group {
  const g = new THREE.Group();
  const wood = lambert(0x7a5230);
  const metal = TOOL_METALS[level] ?? "pedra";
  const head = lambert(metalColor(metal), metal === "mitril" || metal === "adamante" ? 0.25 : 0);
  const bind = lambert(0x3a2a1c);
  part(g, new THREE.CylinderGeometry(0.02, 0.026, 0.92, 7), wood, 0, 0.34, 0);
  if (kind === "picareta") {
    part(g, box(0.07, 0.09, 0.12), bind, 0, 0.74, 0);
    for (const s of [1, -1]) {
      part(g, box(0.05, 0.065, 0.2), head, 0, 0.755, s * 0.12, s * 0.16);
      const tip = part(g, new THREE.ConeGeometry(0.042, 0.2, 4), head, 0, 0.705, s * 0.29, s * (Math.PI / 2 + 0.42));
      tip.scale.x = 0.7;
    }
  } else if (kind === "machado") {
    part(g, box(0.06, 0.13, 0.08), bind, 0, 0.71, 0);
    part(g, box(0.045, 0.13, 0.14), head, 0, 0.71, 0.09);
    part(g, box(0.026, 0.25, 0.09), head, 0, 0.7, 0.19);
  } else {
    part(g, box(0.18, 0.24, 0.03), head, 0, 0.88, 0);
    const tip = part(g, new THREE.ConeGeometry(0.127, 0.1, 4), head, 0, 1.05, 0, 0, Math.PI / 4);
    tip.scale.z = 0.25;
    part(g, box(0.14, 0.03, 0.03), wood, 0, -0.12, 0);
  }
  return g;
}

export function makeStation(kind: StationKind): THREE.Group {
  const g = new THREE.Group();
  const wood = lambert(0x80552f);
  const dark = lambert(0x4a3220);
  const stone = lambert(0x74706a);
  const iron = lambert(0x4b4d52);
  if (kind === "bancada") {
    part(g, box(0.98, 0.1, 0.72), wood, 0, 0.78, 0);
    for (const x of [-0.4, 0.4]) for (const z of [-0.27, 0.27]) part(g, box(0.09, 0.74, 0.09), dark, x, 0.37, z);
    part(g, box(0.86, 0.06, 0.56), dark, 0, 0.26, 0);
    part(g, box(0.06, 0.05, 0.4), iron, -0.28, 0.86, 0.02, 0, 0.5);
    part(g, box(0.14, 0.1, 0.09), iron, 0.24, 0.88, -0.08, 0, 0.3);
    part(g, box(0.035, 0.035, 0.34), wood, 0.24, 0.86, 0.1, 0, 0.3);
    part(g, box(0.24, 0.12, 0.2), stone, 0.2, 0.35, 0);
  } else if (kind === "forja") {
    part(g, box(0.98, 0.62, 0.94), stone, 0, 0.31, 0);
    part(g, box(0.86, 0.5, 0.8), lambert(0x5e5a55), 0, 0.84, -0.04);
    part(g, box(0.5, 0.7, 0.46), stone, 0, 1.36, -0.12);
    part(g, box(0.52, 0.36, 0.05), new THREE.MeshBasicMaterial({ color: 0xff8a2c }), 0, 0.78, 0.37).castShadow = false;
    part(g, box(0.3, 0.2, 0.05), new THREE.MeshBasicMaterial({ color: 0xffd98a }), 0, 0.72, 0.385).castShadow = false;
    part(g, box(0.64, 0.07, 0.12), iron, 0, 1, 0.4);
    part(g, box(0.64, 0.07, 0.16), iron, 0, 0.57, 0.42);
  } else if (kind === "mesa") {
    part(g, box(0.92, 0.62, 0.92), lambert(0x1d1730), 0, 0.31, 0);
    part(g, box(1, 0.1, 1), lambert(0x6a2434), 0, 0.67, 0);
    for (const x of [-0.44, 0.44]) for (const z of [-0.44, 0.44]) part(g, box(0.13, 0.15, 0.13), lambert(0xf0bb3a, 0.2), x, 0.68, z);
    part(g, box(0.3, 0.05, 0.4), lambert(0xe9dfc4), -0.15, 0.95, 0, 0, 0, -0.22);
    part(g, box(0.3, 0.05, 0.4), lambert(0xe9dfc4), 0.15, 0.95, 0, 0, 0, 0.22);
    part(g, new THREE.OctahedronGeometry(0.1, 0), lambert(0xb07cf0, 0.6), 0, 1.22, 0);
  } else {
    part(g, new THREE.CylinderGeometry(0.3, 0.34, 0.44, 9), dark, 0, 0.22, 0);
    part(g, box(0.34, 0.09, 0.28), iron, 0, 0.48, 0);
    part(g, box(0.2, 0.14, 0.18), iron, 0, 0.58, 0);
    part(g, box(0.62, 0.16, 0.28), iron, 0.03, 0.72, 0);
    part(g, new THREE.ConeGeometry(0.12, 0.3, 8), iron, -0.42, 0.73, 0, 0, 0, Math.PI / 2);
  }
  return g;
}

/** Marco de pedra com estandarte: o dono do terreno. */
export function makeMarker(cloth: number): THREE.Group {
  const g = new THREE.Group();
  const stone = lambert(0x827d74);
  part(g, box(0.62, 0.18, 0.62), stone, 0, 0.09, 0);
  part(g, box(0.4, 0.3, 0.4), stone, 0, 0.32, 0);
  part(g, new THREE.CylinderGeometry(0.035, 0.045, 2.6, 7), lambert(0x6a4a2c), 0, 1.7, 0);
  part(g, box(0.72, 0.05, 0.05), lambert(0x6a4a2c), 0.3, 2.86, 0);
  const flag = part(g, box(0.6, 1, 0.025), lambert(cloth), 0.34, 2.32, 0);
  flag.name = "flag";
  part(g, new THREE.OctahedronGeometry(0.09, 0), lambert(0xf0bb3a, 0.3), 0, 3.08, 0);
  return g;
}

const BARK: Record<number, number> = { [M.HOLYLOG]:0xe4b967,[M.ABYSSLOG]:0x5a2038,[M.PINELOG]:0x634032,[M.MANGROVE]:0x673d23, [M.LOG]: 0x6a4a2c, [M.DARKLOG]: 0x41332f, [M.DEADLOG]: 0x7d705c, [M.BIRCH]: 0xc9c2b2, [M.CACTUS]: 0x4e7a3a };
const CROWN: Record<number, number> = {
  [M.LEAF]: 0x4c7a34, [M.NEEDLE]: 0x35563a, [M.SNOWNEEDLE]: 0x86a596, [M.DARKLEAF]: 0x4a2a55, [M.GOLDLEAF]: 0xd8a63c, [M.SWAMPLEAF]: 0x4d5c30,
};

/** Casca e folha de longe: manchas em cinza que a cor do bloco pinta. */
let grain: THREE.DataTexture | null = null;
function grainMap() {
  if (grain) return grain;
  const n = 16;
  const px = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const v = 90 + (Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1) * 110;
    px.set([v, v, v, 255], i * 4);
  }
  grain = new THREE.DataTexture(px, n, n);
  grain.colorSpace = THREE.SRGBColorSpace;
  grain.needsUpdate = true;
  return grain;
}

/** A árvore que tomba, bloco por bloco. Cada bloco: posição a partir do pé e material. */
export function makeFalling(blocks: [number, number, number, number][]): THREE.Group {
  const g = new THREE.Group();
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ map: grainMap() }), blocks.length);
  const at = new THREE.Matrix4();
  const tint = new THREE.Color();
  blocks.forEach(([x, y, z, m], i) => {
    mesh.setMatrixAt(i, at.makeTranslation(x, y + 0.5, z));
    mesh.setColorAt(i, tint.setHex(BARK[m] ?? CROWN[m] ?? 0x6a4a2c).multiplyScalar(0.88 + ((x * 7 + y * 5 + z * 3) & 3) * 0.06));
  });
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  g.add(mesh);
  return g;
}

/** Cerca de luz em volta do terreno, vista ao construir. */
export function makeFence(): THREE.Mesh {
  const g = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1, true);
  g.rotateY(Math.PI / 4);
  const uv = g.getAttribute("uv");
  const col = new Float32Array(uv.count * 4);
  for (let i = 0; i < uv.count; i++) col.set([1, 1, 1, uv.getY(i) > 0.5 ? 0 : 0.95], i * 4);
  g.setAttribute("color", new THREE.BufferAttribute(col, 4));
  const m = new THREE.MeshBasicMaterial({ color: 0xffc26a, vertexColors: true, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false });
  return new THREE.Mesh(g, m);
}

export function dropGroup(g: THREE.Object3D) {
  g.removeFromParent();
  g.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) m.dispose();
  });
}
