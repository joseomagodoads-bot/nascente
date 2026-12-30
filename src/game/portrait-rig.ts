import * as THREE from "three";
import lia from "./joints-31";
import celestial from "./joints-42";
import lance from "./spear-data";
import { BONE_SHADOW } from "./sculpt";
import type { Joint } from "./monster-kit";

// A lança é compartilhada pelas instâncias que usam a mesma malha-base.
const spears = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function spear(src: THREE.BufferGeometry) {
  const hit = spears.get(src);
  if (hit) return hit;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(lance.x, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(lance.colors, 3));
  g.setIndex(lance.faces);
  g.computeVertexNormals();
  src.addEventListener("dispose", () => {
    g.dispose();
    spears.delete(src);
  });
  spears.set(src, g);
  return g;
}

// Só a Celestial inimiga usa esta versão. As penas da malha 42 originalmente
// estavam soldadas ao ombro, inclusive as pontas a quase um metro dele.
const wings = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function featherFan(src: THREE.BufferGeometry) {
  const found = wings.get(src);
  if (found) return found;
  const geo = src.clone();
  const pos = geo.getAttribute("position");
  const ids = geo.getAttribute("skinIndex");
  const weights = geo.getAttribute("skinWeight");
  for (let i = 0; i < pos.count; i++) {
    const shoulder = ids.getX(i);
    if (shoulder !== 27 && shoulder !== 28) continue;
    const s = shoulder === 27 ? 1 : -1;
    const span = THREE.MathUtils.smoothstep(Math.abs(pos.getX(i)), 0.17, 0.56);
    const reach = THREE.MathUtils.smoothstep(1.36 - pos.getY(i), 0.02, 0.8);
    // Curvature and offset of overlapping primary feathers, measured from
    // the wrist. The upper coverts stay attached while the outer fan flexes.
    const outer = Math.max(span * 0.7, reach);
    const separation = Math.abs(pos.getX(i)) - reach * 0.137;
    const vane = Math.sin(separation * 84 + 1.7 * reach);
    const curl = span * reach * (0.034 + 0.024 * vane);
    const fan = Math.sin(span * Math.PI);
    pos.setXYZ(
      i,
      pos.getX(i) + s * (0.158 * span + 0.074 * reach + 0.029 * fan * reach),
      pos.getY(i) + 0.061 * span + 0.048 * fan - curl,
      pos.getZ(i) - 0.172 * reach * reach + curl + 0.019 * fan,
    );
    ids.setY(i, celestial.length + shoulder - 27);
    weights.setXY(i, 1 - outer, outer);
  }
  const previous = geo.getAttribute("normal").clone();
  geo.computeVertexNormals();
  const normal = geo.getAttribute("normal");
  for (let i = 0; i < pos.count; i++) {
    const wing = ids.getX(i) === 27 || ids.getX(i) === 28;
    const mix = wing ? 0.57 : 0;
    normal.setXYZ(
      i,
      previous.getX(i) * (1 - mix) + normal.getX(i) * mix,
      previous.getY(i) * (1 - mix) + normal.getY(i) * mix,
      previous.getZ(i) * (1 - mix) + normal.getZ(i) * mix,
    );
  }
  geo.normalizeNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  src.addEventListener("dispose", () => {
    geo.dispose();
    wings.delete(src);
  });
  wings.set(src, geo);
  return geo;
}

// At a distance cluster the triangles within each aligned UV region. Keep
// weights, material samples and original coordinates. Share one level per asset.
const distant = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function farVersion(src: THREE.BufferGeometry) {
  const hit = distant.get(src);
  if (hit) return hit;
  const p = src.getAttribute("position"),
    uv = src.getAttribute("uv"),
    j = src.getAttribute("skinIndex");
  const remap = new Uint16Array(p.count),
    cells = new Map<number, number>();
  for (let i = 0; i < p.count; i++) {
    let key = Math.round(p.getX(i) * 46) + 128;
    key = key * 256 + Math.round(p.getY(i) * 46) + 32;
    key = key * 256 + Math.round(p.getZ(i) * 46) + 128;
    key = key * 32 + j.getX(i);
    key = key * 64 + Math.floor(uv.getX(i) * 60);
    key = key * 32 + Math.floor(uv.getY(i) * 31);
    const saved = cells.get(key);
    if (saved === undefined) cells.set(key, i);
    remap[i] = saved ?? i;
  }
  const orig = src.index!.array,
    idx = [];
  for (let k = 0; k < orig.length; k += 3) {
    const a = remap[orig[k]],
      b = remap[orig[k + 1]],
      c = remap[orig[k + 2]];
    if (a !== b && a !== c && b !== c) idx.push(a, b, c);
  }
  const small = new THREE.BufferGeometry();
  for (const attr in src.attributes) small.setAttribute(attr, src.getAttribute(attr));
  small.setIndex(new THREE.Uint16BufferAttribute(idx, 1));
  small.boundingBox = src.boundingBox;
  small.boundingSphere = src.boundingSphere;
  src.addEventListener("dispose", () => {
    small.dispose();
    distant.delete(src);
  });
  distant.set(src, small);
  return small;
}
// Rest coordinates are expressed in metres, before the NPC's scale or world
// transform. Building the inverse matrices here also handles late asset loads.
export function portrait(
  id: 31 | 42,
  geometry: THREE.BufferGeometry,
  material: THREE.MeshStandardMaterial,
) {
  const data = id === 31 ? lia : celestial;
  if (id === 42) geometry = featherFan(geometry);
  const bones: THREE.Bone[] = [];
  const inverses: THREE.Matrix4[] = [];
  const joint: Record<string, THREE.Bone> = {};
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = id === 31 ? "Lia HD" : "Celestial HD";
  for (const [name, parent, x, y, z] of data) {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    if (parent === -1) mesh.add(b);
    else {
      const origin = data[parent];
      b.position.sub(new THREE.Vector3(origin[2], origin[3], origin[4]));
      bones[parent].add(b);
    }
    joint[name] = b;
    bones.push(b);
    inverses.push(new THREE.Matrix4().makeTranslation(-x, -y, -z));
  }
  if (id === 42)
    for (const [suffix, side] of [
      ["L", 1],
      ["R", -1],
    ] as const) {
      const tip = new THREE.Bone();
      const root = joint["wing" + suffix];
      tip.name = "primaries" + suffix;
      tip.position.set(side * 0.2135, -0.0955, -0.1464);
      root.add(tip);
      joint[tip.name] = tip;
      bones.push(tip);
      inverses.push(new THREE.Matrix4().makeTranslation(-side * 0.35, -1.25, 0.24));
    }
  const skeleton = new THREE.Skeleton(bones, inverses);
  mesh.bind(skeleton, new THREE.Matrix4());
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), id === 42 ? 2.35 : 1.34);
  mesh.receiveShadow = mesh.castShadow = true;
  mesh.customDepthMaterial = BONE_SHADOW;
  const lanceMat =
    id === 42
      ? new THREE.MeshStandardMaterial({
          vertexColors: true,
          metalness: 0.38,
          roughness: 0.44,
          side: THREE.DoubleSide,
        })
      : null;
  const weapon = lanceMat ? new THREE.Mesh(spear(geometry), lanceMat) : null;
  if (weapon) {
    weapon.name = "Lança de Luz";
    joint.wristR.add(weapon);
    weapon.position.copy(joint.fingersR.position);
    weapon.position.z += 0.014;
    weapon.position.y -= 0.023;
    weapon.receiveShadow = true;
    weapon.rotation.set(0.62, 0, 0.26);
  }
  function lookAtVisitor(t: number, turn: number) {
    const cycle = Math.sin(2.4 * t);
    joint.head.rotation.set(
      0.029 * Math.sin(t * 1.9),
      0.72 * turn + 0.06 * Math.sin(0.87 * t),
      0.024 * Math.cos(t),
    );
    joint.spine.rotation.x = 0.012 * cycle;
    joint.spine.position.y = data[2][3] - data[1][3] + 0.004 * cycle;
    joint.shoulderL.rotation.x = 0.025 * cycle - 0.018;
    joint.shoulderR.rotation.x = -0.024 * cycle - 0.024;
    joint.elbowL.rotation.x = -0.04 + 0.022 * Math.cos(2.4 * t);
    joint.elbowR.rotation.x = -0.055 + 0.02 * Math.sin(2.1 * t);
    joint.hair1.rotation.y = -0.27 * joint.head.rotation.y;
  }
  function animate(by: Map<string, Joint>) {
    const body = by.get("body")!;
    joint.hips.rotation.copy(body.o.rotation);
    joint.hips.scale.copy(body.o.scale);
    joint.hips.position.set(
      data[0][2] + body.o.position.x - body.px,
      data[0][3] + body.o.position.y - body.py,
      data[0][4] + body.o.position.z - body.pz,
    );
    const torso = by.get("chest")!.o.rotation;
    joint.waist.rotation.set(torso.x * 0.38, torso.y * 0.38, torso.z * 0.38);
    joint.spine.rotation.set(torso.x * 0.62, torso.y * 0.62, torso.z * 0.62);
    const neck = by.get("neck")!.o.rotation,
      head = by.get("head")!.o.rotation;
    joint.head.rotation.set(
      head.x * 0.75 + neck.x * 0.23,
      head.y * 0.82 + neck.y * 0.3,
      head.z * 0.8,
    );
    joint.hair1.rotation.y = -0.35 * joint.head.rotation.y;
    for (const [s, d] of [
      ["R", -1],
      ["L", 1],
    ] as const) {
      const arm = by.get("arm" + s)!.o.rotation,
        fore = by.get("fore" + s)!.o.rotation;
      joint["shoulder" + s].rotation.set(arm.x * 0.9, arm.y, arm.z * 0.78);
      joint["elbow" + s].rotation.set(fore.x * 0.87, fore.y, fore.z);
      const thigh = by.get("leg" + s)!.o.rotation,
        shin = by.get("shin" + s)!.o.rotation;
      joint["thigh" + s].rotation.set(thigh.x * 0.55, thigh.y * 0.6, thigh.z * 0.5);
      joint["shin" + s].rotation.set((shin.x - 0.06) * 0.48, shin.y * 0.5, shin.z * 0.5);
      // The reference wings hang down. Redirect part of the original wingbeat
      // into a back sweep to keep the long outer primaries clear of the gown.
      const w = by.get("wing0" + s)!;
      const flap = (w.o.rotation.z - w.rz) * d;
      const tip = by.get("tip0" + s)!;
      const lag = (tip.o.rotation.z - tip.rz) * d;
      joint["primaries" + s].rotation.set(
        -0.044 + 0.21 * lag,
        d * (0.08 * lag - 0.11 * flap),
        d * (0.26 * lag - 0.11 * flap),
      );
      joint["wing" + s].rotation.set(
        0.055 + 0.12 * flap,
        d * (0.025 + 0.32 * (w.o.rotation.y - w.ry) * d + 0.16 * flap),
        d * (0.115 + 0.3 * flap),
      );
    }
    joint.cape0.rotation.x = 0.055 * (joint.thighL.rotation.x + joint.thighR.rotation.x);
    joint.cape1.rotation.x = joint.cape0.rotation.x * 0.5;
    joint.cape2.rotation.x = joint.cape1.rotation.x + 0.061 * joint.wingL.rotation.z;
    joint.cape3.rotation.x = joint.cape2.rotation.x * 0.67;
    joint.hair2.rotation.y = -0.22 * joint.head.rotation.y;
    if (weapon) {
      const arm = joint.shoulderR.rotation,
        fore = joint.elbowR.rotation;
      const stab = by.get("weaponR")!;
      weapon.rotation.set(
        0.54 - arm.x - fore.x + 0.65 * (stab.o.rotation.x - stab.rx),
        -0.07,
        0.24 - arm.z * 0.7,
      );
    }
  }
  return {
    mesh,
    joint,
    weapon,
    animate,
    lookAtVisitor,
    near(on: boolean) {
      mesh.geometry = on ? geometry : farVersion(geometry);
    },
    dispose() {
      mesh.removeFromParent();
      skeleton.dispose();
      lanceMat?.dispose();
    },
  };
}
