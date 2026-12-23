import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type Point = [number, number, number];
type Knot = [x: number, y: number, z: number, radius: number, depth?: number];
type Section = [y: number, width: number, depth: number, z?: number, x?: number];
type Finish = "matte" | "steel" | "light" | "gel" | "mist" | "membrane";
type Parent = THREE.Object3D;
export const sides = [-1, 1] as const;

export function tint(color: number, strength: number) {
  return new THREE.Color(color).multiplyScalar(strength).getHex();
}

export function joint(parent: Parent, x = 0, y = 0, z = 0) {
  const node = new THREE.Group();
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

const finishes: Record<Finish, THREE.MeshStandardMaterialParameters> = {
  matte: { roughness: 0.83 },
  steel: { roughness: 0.32, metalness: 0.36 },
  light: { emissiveIntensity: 1.2, roughness: 0.45 },
  gel: { roughness: 0.14, opacity: 0.66, transparent: true, depthWrite: false },
  mist: { roughness: 0.65, opacity: 0.52, transparent: true, depthWrite: false },
  membrane: { roughness: 0.7, side: THREE.DoubleSide },
};

// Build in joint-local space. Bake a little occlusion and variation into each part;
// the renderer needs no texture lookups or per-detail draw calls.
function part(parent: Parent, color: number, shape: THREE.BufferGeometry, finish: Finish) {
  const pos = shape.getAttribute("position");
  const normal = shape.getAttribute("normal");
  const colors = new Float32Array(pos.count * 3);
  const rgb = new THREE.Color(color);
  for (let i = 0; i < pos.count; i++) {
    const grain = Math.sin(pos.getX(i) * 71 + pos.getY(i) * 89 + pos.getZ(i) * 47);
    const k = 0.96 + 0.16 * normal.getY(i) + 0.045 * grain;
    colors[i * 3] = rgb.r * k;
    colors[i * 3 + 1] = rgb.g * k;
    colors[i * 3 + 2] = rgb.b * k;
  }
  shape.deleteAttribute("uv");
  shape.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const key = finish === "light" ? `${finish}:${color}` : finish;
  let batches = pending.get(parent);
  if (!batches) pending.set(parent, (batches = new Map()));
  let batch = batches.get(key);
  if (!batch) {
    batch = { finish, color, shapes: [] };
    batches.set(key, batch);
  }
  batch.shapes.push(shape);
}

type Batch = { finish: Finish; color: number; shapes: THREE.BufferGeometry[] };
const pending = new WeakMap<Parent, Map<string, Batch>>();

export function assemble(root: Parent) {
  const materials = new Map<string, THREE.MeshStandardMaterial>();
  root.traverse((node) => {
    const batches = pending.get(node);
    if (!batches) return;
    for (const [key, { finish, color, shapes }] of batches) {
      let material = materials.get(key);
      if (!material) {
        material = new THREE.MeshStandardMaterial({
          ...finishes[finish],
          vertexColors: true,
          emissive: finish === "light" ? color : 0,
        });
        materials.set(key, material);
      }
      const geo = shapes.length === 1 ? shapes[0] : mergeGeometries(shapes);
      node.add(new THREE.Mesh(geo, material));
    }
    pending.delete(node);
  });
  return [...materials.values()].filter((m) => m.emissive.getHex() === 0);
}

export function disposeModel(root: Parent) {
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.geometry.dispose();
    if (Array.isArray(obj.material)) obj.material.forEach((m) => materials.add(m));
    else materials.add(obj.material);
  });
  materials.forEach((m) => m.dispose());
}

export function oval(
  parent: Parent,
  color: number,
  at: Point,
  radii: Point,
  finish: Finish = "matte",
  roll = 0,
  pitch = 0,
) {
  const n = Math.max(...radii) >= 0.1 ? 16 : 10;
  const geo = new THREE.SphereGeometry(1, n, n / 2);
  geo
    .scale(...radii)
    .rotateZ(roll)
    .rotateX(pitch)
    .translate(...at);
  part(parent, color, geo, finish);
}

export function halo(parent: Parent, color: number, y: number, radius: number, tube: number) {
  const geo = new THREE.TorusGeometry(radius, tube, 6, 36);
  geo.rotateX(Math.PI / 2).translate(0, y, 0);
  part(parent, color, geo, "light");
}

function surface(vertices: number[], indices: number[]) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Parallel-transport the cross section along a tendon, branch, horn or tail.
// Horizontal sections instead stay level, e.g. around shoulders and the jaw.
export function sweep(
  parent: Parent,
  color: number,
  path: Knot[],
  finish: Finish = "matte",
  n = 8,
  level = false,
) {
  const vertices: number[] = [];
  const indices: number[] = [];
  const points = path.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const axis = new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3(1, 0, 0);
  const v = new THREE.Vector3();
  const p = new THREE.Vector3();
  const last = path.length - 1;
  path.forEach(([, , , rx, rz = rx], i) => {
    if (!level)
      axis.subVectors(points[Math.min(last, i + 1)], points[Math.max(0, i - 1)]).normalize();
    if (Math.abs(u.dot(axis)) > 0.999) {
      if (Math.abs(axis.z) < 0.8) u.set(0, 0, 1);
      else u.set(1, 0, 0);
    }
    v.crossVectors(axis, u).normalize();
    u.crossVectors(v, axis).normalize();
    for (let j = 0; j < n; j++) {
      const a = (j * Math.PI * 2) / n;
      p.copy(points[i])
        .addScaledVector(u, Math.cos(a) * rx)
        .addScaledVector(v, Math.sin(a) * rz);
      vertices.push(p.x, p.y, p.z);
      const a0 = i * n + j,
        a1 = i * n + ((j + 1) % n);
      if (i) indices.push(a0 - n, a1 - n, a0, a1 - n, a1, a0);
    }
  });
  // Duplicate the cap rims: averaging cap and side normals makes flat hems look dented.
  for (const end of [0, last * n]) {
    const offset = vertices.length / 3;
    vertices.push(...vertices.slice(end * 3, (end + n) * 3));
    for (let i = 1; i < n - 1; i++) {
      if (end === 0) indices.push(offset, offset + i + 1, offset + i);
      else indices.push(offset, offset + i, offset + i + 1);
    }
  }
  part(parent, color, surface(vertices, indices), finish);
}

export function loft(
  parent: Parent,
  color: number,
  rings: Section[],
  finish: Finish = "matte",
  n = 14,
) {
  sweep(
    parent,
    color,
    rings.map(([y, w, d, z = 0, x = 0]) => [x, y, z, w, d]),
    finish,
    n,
    true,
  );
}

// A strip of cloth or stretched skin, with paired points across the folds.
export function panel(parent: Parent, color: number, rows: [Point, Point][]) {
  const indices: number[] = [];
  for (let i = 2; i < rows.length * 2; i += 2) indices.push(i - 2, i - 1, i, i - 1, i + 1, i);
  part(parent, color, surface(rows.flat(2), indices), "membrane");
}
