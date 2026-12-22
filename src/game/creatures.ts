import * as THREE from "three";
import type { MonsterKind } from "@/game/content";

export type Rig = {
  legs: THREE.Object3D[];
  arm?: THREE.Object3D;
  arm2?: THREE.Object3D;
  squash?: THREE.Object3D;
};

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const sphereGeo = new THREE.SphereGeometry(0.5, 16, 12);
const coneGeo = new THREE.ConeGeometry(0.5, 1, 8);
function mat(color: number, opts?: { opacity?: number }): THREE.MeshLambertMaterial {
  const ghost = opts?.opacity !== undefined && opts.opacity < 1;
  return new THREE.MeshLambertMaterial({
    color,
    transparent: ghost,
    opacity: opts?.opacity ?? 1,
  });
}

function box(parent: THREE.Object3D, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(boxGeo, m);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function ball(parent: THREE.Object3D, m: THREE.Material, s: number, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(sphereGeo, m);
  mesh.scale.setScalar(s);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function spareArm(parent: THREE.Object3D, m: THREE.Material, x: number, y: number, w: number, len: number) {
  const arm = new THREE.Group();
  arm.position.set(x, y, 0);
  box(arm, m, w, len, w, 0, -len / 2 + 0.05, 0);
  parent.add(arm);
  return arm;
}

export function makeCreature(kind: MonsterKind, color: number, accent: number): { group: THREE.Group; rig: Rig; crown: number } {
  const group = new THREE.Group();
  const body = mat(color, kind === "fantasma" ? { opacity: 0.72 } : undefined);
  const acc = mat(accent);
  const dark = mat(0x1a1614);
  const rig: Rig = { legs: [] };
  let crown = 1.6;

  if (kind === "lobo" || kind === "loboDemon") {
    box(group, body, 0.42, 0.44, 0.62, 0, 0.72, 0.18);
    box(group, body, 0.34, 0.36, 0.62, 0, 0.7, -0.34);
    box(group, acc, 0.46, 0.3, 0.3, 0, 0.84, 0.34);
    box(group, body, 0.32, 0.3, 0.34, 0, 0.98, 0.62);
    box(group, body, 0.17, 0.15, 0.28, 0, 0.92, 0.88);
    box(group, dark, 0.08, 0.06, 0.05, 0, 0.97, 1.03);
    const eye = mat(kind === "loboDemon" ? 0xff5a2a : 0xf0c85a);
    ball(group, eye, 0.06, -0.1, 1.04, 0.79);
    ball(group, eye, 0.06, 0.1, 1.04, 0.79);
    const tail = new THREE.Group();
    tail.position.set(0, 0.8, -0.62);
    tail.rotation.x = 0.6;
    box(tail, body, 0.12, 0.12, 0.46, 0, 0, -0.2);
    group.add(tail);
    rig.arm = tail;
    for (const [x, z] of [[-0.15, 0.36], [0.15, 0.36], [0.13, -0.5], [-0.13, -0.5]] as const) {
      const hip = new THREE.Group();
      hip.position.set(x, 0.56, z);
      box(hip, body, 0.13, 0.56, 0.15, 0, -0.27, 0);
      group.add(hip);
      rig.legs.push(hip);
    }
    const earL = new THREE.Mesh(coneGeo, acc);
    earL.scale.set(0.16, 0.28, 0.16);
    earL.position.set(-0.11, 1.2, 0.54);
    const earR = earL.clone();
    earR.position.x = 0.11;
    group.add(earL, earR);
    if (kind === "loboDemon") {
      const h1 = new THREE.Mesh(coneGeo, acc);
      h1.scale.set(0.12, 0.36, 0.12);
      h1.position.set(-0.1, 1.3, 0.62);
      h1.rotation.z = 0.4;
      const h2 = h1.clone();
      h2.position.x = 0.1;
      h2.rotation.z = -0.4;
      group.add(h1, h2);
    }
    crown = 1.4;
  } else if (kind === "slime") {
    const blob = ball(group, body, 1.15, 0, 0.55, 0);
    blob.scale.set(1.25, 0.9, 1.25);
    rig.squash = blob;
    ball(group, dark, 0.16, -0.18, 0.62, 0.32);
    ball(group, dark, 0.16, 0.18, 0.62, 0.32);
    crown = 1.15;
  } else if (kind === "arvore") {
    box(group, body, 0.7, 1.35, 0.7, 0, 0.85, 0);
    ball(group, body, 1.7, 0, 1.85, 0);
    box(group, acc, 0.34, 0.18, 0.12, 0, 1.15, 0.36);
    for (const x of [-0.28, 0.28]) {
      const hip = new THREE.Group();
      hip.position.set(x, 0.4, 0);
      box(hip, body, 0.18, 0.4, 0.22, 0, -0.18, 0.08);
      group.add(hip);
      rig.legs.push(hip);
    }
    crown = 2.5;
  } else if (kind === "fantasma") {
    const g = ball(group, body, 1.15, 0, 0.9, 0);
    g.scale.set(0.8, 1.35, 0.8);
    rig.squash = g;
    ball(group, dark, 0.14, -0.16, 1.05, 0.28);
    ball(group, dark, 0.14, 0.16, 1.05, 0.28);
    crown = 1.7;
  } else if (kind === "dragao") {
    box(group, body, 0.7, 0.55, 1.5, 0, 0.85, 0);
    box(group, body, 0.4, 0.36, 0.7, 0, 1.15, 0.85);
    box(group, acc, 0.5, 0.08, 0.9, -0.7, 1.15, -0.1);
    box(group, acc, 0.5, 0.08, 0.9, 0.7, 1.15, -0.1);
    box(group, body, 0.2, 0.16, 0.9, 0, 0.95, -1.05);
    ball(group, acc, 0.22, 0, 1.28, 1.15);
    for (const x of [-0.22, 0.22]) {
      const hip = new THREE.Group();
      hip.position.set(x, 0.55, 0.35);
      box(hip, body, 0.16, 0.5, 0.18, 0, -0.22, 0);
      group.add(hip);
      rig.legs.push(hip);
      const hip2 = new THREE.Group();
      hip2.position.set(x, 0.55, -0.4);
      box(hip2, body, 0.16, 0.5, 0.18, 0, -0.22, 0);
      group.add(hip2);
      rig.legs.push(hip2);
    }
    crown = 1.7;
  } else if (kind === "armadura") {
    box(group, body, 0.62, 0.7, 0.4, 0, 1.05, 0);
    box(group, body, 0.36, 0.32, 0.36, 0, 1.58, 0);
    box(group, dark, 0.2, 0.1, 0.06, 0, 1.58, 0.18);
    box(group, acc, 0.7, 0.12, 0.12, 0, 1.28, 0);
    const hipL = new THREE.Group();
    hipL.position.set(-0.16, 0.7, 0);
    box(hipL, body, 0.22, 0.66, 0.24, 0, -0.33, 0);
    const hipR = new THREE.Group();
    hipR.position.set(0.16, 0.7, 0);
    box(hipR, body, 0.22, 0.66, 0.24, 0, -0.33, 0);
    group.add(hipL, hipR);
    rig.legs.push(hipL, hipR);
    const arm = new THREE.Group();
    arm.position.set(0.42, 1.3, 0);
    box(arm, body, 0.16, 0.55, 0.16, 0, -0.2, 0);
    box(arm, acc, 0.1, 0.7, 0.12, 0, -0.55, 0.1);
    group.add(arm);
    rig.arm = arm;
    rig.arm2 = spareArm(group, body, -0.42, 1.3, 0.16, 0.6);
    crown = 1.9;
  } else if (kind === "esqueleto") {
    const bone = body;
    box(group, bone, 0.4, 0.5, 0.22, 0, 1.05, 0);
    ball(group, bone, 0.46, 0, 1.5, 0);
    ball(group, dark, 0.1, -0.1, 1.54, 0.16);
    ball(group, dark, 0.1, 0.1, 1.54, 0.16);
    const hipL = new THREE.Group();
    hipL.position.set(-0.12, 0.72, 0);
    box(hipL, bone, 0.1, 0.7, 0.1, 0, -0.35, 0);
    const hipR = new THREE.Group();
    hipR.position.set(0.12, 0.72, 0);
    box(hipR, bone, 0.1, 0.7, 0.1, 0, -0.35, 0);
    group.add(hipL, hipR);
    rig.legs.push(hipL, hipR);
    const arm = new THREE.Group();
    arm.position.set(0.28, 1.28, 0);
    box(arm, bone, 0.08, 0.5, 0.08, 0, -0.25, 0);
    box(arm, acc, 0.06, 0.55, 0.06, 0.16, -0.15, 0.2);
    group.add(arm);
    rig.arm = arm;
    rig.arm2 = spareArm(group, bone, -0.28, 1.28, 0.08, 0.55);
    crown = 1.75;
  } else {
    // humanoids: bandido, zumbi, demonio, celestial
    const hipL = new THREE.Group();
    hipL.position.set(-0.14, 0.74, 0);
    box(hipL, body, 0.22, 0.7, 0.24, 0, -0.35, 0);
    const hipR = new THREE.Group();
    hipR.position.set(0.14, 0.74, 0);
    box(hipR, body, 0.22, 0.7, 0.24, 0, -0.35, 0);
    group.add(hipL, hipR);
    rig.legs.push(hipL, hipR);
    box(group, body, 0.5, 0.55, 0.3, 0, 1.02, 0);
    box(group, dark, 0.52, 0.09, 0.32, 0, 0.82, 0);
    ball(group, kind === "zumbi" ? body : acc, 0.4, 0, 1.5, 0);
    const gaze = mat(kind === "demonio" ? 0xffb03a : kind === "celestial" ? 0xffffff : 0x1a1614);
    ball(group, gaze, 0.07, -0.08, 1.53, 0.17);
    ball(group, gaze, 0.07, 0.08, 1.53, 0.17);
    const arm = new THREE.Group();
    arm.position.set(0.36, 1.25, 0);
    box(arm, body, 0.16, 0.5, 0.16, 0, -0.24, 0);
    if (kind !== "zumbi") box(arm, acc, 0.08, 0.58, 0.1, 0, -0.55, 0.06);
    group.add(arm);
    rig.arm = arm;
    rig.arm2 = spareArm(group, body, -0.36, 1.25, 0.16, 0.52);
    if (kind === "demonio") {
      const h1 = new THREE.Mesh(coneGeo, acc);
      h1.scale.set(0.14, 0.4, 0.14);
      h1.position.set(-0.14, 1.82, 0);
      h1.rotation.z = 0.35;
      const h2 = h1.clone();
      h2.position.x = 0.14;
      h2.rotation.z = -0.35;
      group.add(h1, h2);
      box(group, acc, 0.45, 0.08, 0.28, -0.42, 1.25, -0.05);
      box(group, acc, 0.45, 0.08, 0.28, 0.42, 1.25, -0.05);
      crown = 2.15;
    } else if (kind === "celestial") {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 6, 14), acc);
      halo.rotation.x = Math.PI / 2;
      halo.position.set(0, 1.92, 0);
      group.add(halo);
      box(group, acc, 0.16, 0.5, 0.4, -0.28, 1.25, -0.12);
      box(group, acc, 0.16, 0.5, 0.4, 0.28, 1.25, -0.12);
      crown = 2.1;
    } else if (kind === "bandido") {
      ball(group, dark, 0.46, 0, 1.58, -0.04);
      box(group, dark, 0.34, 0.12, 0.14, 0, 1.42, 0.14);
      crown = 1.9;
    } else {
      crown = 1.8;
    }
  }

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && kind !== "fantasma") o.castShadow = true;
  });
  return { group, rig, crown };
}
