import * as THREE from "three";
import type { MonsterKind } from "@/game/content";
import type { BodyPose } from "@/game/motion";

export type HeroJoints = {
  thighL: THREE.Group;
  thighR: THREE.Group;
  shinL: THREE.Group;
  shinR: THREE.Group;
  spine: THREE.Group;
  waist: THREE.Group;
  shoulderL: THREE.Group;
  shoulderR: THREE.Group;
  elbowL: THREE.Group;
  elbowR: THREE.Group;
  wristR: THREE.Group;
  ankleL: THREE.Group;
  ankleR: THREE.Group;
  head: THREE.Group;
  hips: THREE.Group;
  sword: THREE.Group;
  swordTip: THREE.Object3D;
  fingersL: THREE.Group;
  fingersR: THREE.Group;
};

export type Rig = {
  legs: THREE.Object3D[];
  arm?: THREE.Object3D;
  squash?: THREE.Object3D;
  hero?: HeroJoints;
};

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const sphereGeo = new THREE.SphereGeometry(0.5, 16, 12);
const coneGeo = new THREE.ConeGeometry(0.5, 1, 8);
const headGeo = new THREE.SphereGeometry(0.5, 28, 20);
const torsoGeo = new THREE.LatheGeometry(
  [
    [0.09, 0],
    [0.125, 0.05],
    [0.11, 0.12],
    [0.12, 0.2],
    [0.15, 0.3],
    [0.158, 0.38],
    [0.12, 0.46],
    [0.055, 0.52],
  ].flatMap(([r0, y0], i, src) => {
    const next = src[i + 1];
    if (!next) return [new THREE.Vector2(r0, y0)];
    const [r1, y1] = next;
    return Array.from({ length: 6 }, (_, s) => {
      const t = s / 6;
      return new THREE.Vector2(r0 + (r1 - r0) * t, y0 + (y1 - y0) * t);
    });
  }),
  48,
);
const thighGeo = new THREE.CapsuleGeometry(0.078, 0.26, 8, 18, 3);
const shinGeo = new THREE.CapsuleGeometry(0.055, 0.26, 8, 16, 3);
const armGeo = new THREE.CapsuleGeometry(0.048, 0.18, 6, 16, 2);
const foreGeo = new THREE.CapsuleGeometry(0.038, 0.16, 6, 14, 2);
const fingerGeo = new THREE.CapsuleGeometry(0.011, 0.034, 4, 8, 1);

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

function hang(parent: THREE.Object3D, geo: THREE.BufferGeometry, material: THREE.Material, drop: number) {
  const pivot = new THREE.Group();
  parent.add(pivot);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.y = -drop;
  pivot.add(mesh);
  return pivot;
}

function makeHand(parent: THREE.Object3D, skin: THREE.Material, side: number) {
  const hand = new THREE.Group();
  parent.add(hand);
  const palm = new THREE.Mesh(boxGeo, skin);
  palm.scale.set(0.07, 0.035, 0.08);
  hand.add(palm);
  const fingers = new THREE.Group();
  fingers.position.set(0, -0.02, 0.03);
  fingers.rotation.x = -0.8;
  hand.add(fingers);
  for (let i = 0; i < 4; i++) {
    const finger = hang(fingers, fingerGeo, skin, 0.028);
    finger.position.set((i - 1.5) * 0.018, 0, 0);
    finger.rotation.x = 0.5;
  }
  const thumb = hang(hand, fingerGeo, skin, 0.02);
  thumb.position.set(side * 0.04, 0, 0.01);
  thumb.rotation.z = side * 0.9;
  return { hand, fingers };
}

export function makeHero(cloth: number, skin: number, metal: number): { group: THREE.Group; rig: Rig } {
  const group = new THREE.Group();
  const clothM = mat(cloth);
  const skinM = mat(skin);
  const metalM = mat(metal);
  const boot = mat(0x2a241e);
  const hair = mat(0x241c16);
  const dark = mat(0x1a1614);

  const hips = new THREE.Group();
  hips.position.y = 0.82;
  group.add(hips);

  const thighL = hang(hips, thighGeo, clothM, 0.208);
  thighL.position.set(-0.1, 0, 0);
  const shinL = hang(thighL, shinGeo, clothM, 0.185);
  shinL.position.y = -0.416;
  const ankleL = new THREE.Group();
  ankleL.position.y = -0.37;
  shinL.add(ankleL);
  const footL = new THREE.Mesh(boxGeo, boot);
  footL.scale.set(0.1, 0.06, 0.2);
  footL.position.set(0, -0.02, 0.04);
  ankleL.add(footL);

  const thighR = hang(hips, thighGeo, clothM, 0.208);
  thighR.position.set(0.1, 0, 0);
  const shinR = hang(thighR, shinGeo, clothM, 0.185);
  shinR.position.y = -0.416;
  const ankleR = new THREE.Group();
  ankleR.position.y = -0.37;
  shinR.add(ankleR);
  const footR = footL.clone();
  ankleR.add(footR);

  const waist = new THREE.Group();
  hips.add(waist);
  const spine = new THREE.Group();
  waist.add(spine);
  const chest = new THREE.Mesh(torsoGeo, clothM);
  spine.add(chest);
  const belt = new THREE.Mesh(boxGeo, metalM);
  belt.scale.set(0.26, 0.04, 0.16);
  belt.position.y = 0.16;
  spine.add(belt);

  const shoulderL = hang(spine, armGeo, clothM, 0.138);
  shoulderL.position.set(-0.17, 0.38, 0);
  const elbowL = hang(shoulderL, foreGeo, skinM, 0.118);
  elbowL.position.y = -0.276;
  const left = makeHand(elbowL, skinM, -1);
  left.hand.position.y = -0.236;

  const shoulderR = hang(spine, armGeo, clothM, 0.138);
  shoulderR.position.set(0.17, 0.38, 0);
  const elbowR = hang(shoulderR, foreGeo, skinM, 0.118);
  elbowR.position.y = -0.276;
  const wristR = new THREE.Group();
  wristR.position.y = -0.236;
  elbowR.add(wristR);
  const right = makeHand(wristR, skinM, 1);
  const sword = new THREE.Group();
  sword.rotation.x = 0.35;
  const blade = new THREE.Mesh(boxGeo, metalM);
  blade.scale.set(0.045, 0.72, 0.016);
  blade.position.y = 0.4;
  const guard = new THREE.Mesh(boxGeo, metalM);
  guard.scale.set(0.14, 0.028, 0.04);
  guard.position.y = 0.05;
  const swordTip = new THREE.Object3D();
  swordTip.position.y = 0.76;
  sword.add(blade, guard, swordTip);
  right.hand.add(sword);

  const head = new THREE.Group();
  head.position.y = 0.62;
  spine.add(head);
  const skull = new THREE.Mesh(headGeo, skinM);
  skull.scale.set(0.22, 0.26, 0.22);
  const hairCap = new THREE.Mesh(sphereGeo, hair);
  hairCap.scale.set(0.24, 0.16, 0.24);
  hairCap.position.y = 0.07;
  const eyeL = new THREE.Mesh(sphereGeo, dark);
  eyeL.scale.set(0.03, 0.035, 0.025);
  eyeL.position.set(-0.055, 0.02, 0.09);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.055;
  head.add(skull, hairCap, eyeL, eyeR);

  const hero: HeroJoints = {
    thighL,
    thighR,
    shinL,
    shinR,
    spine,
    waist,
    shoulderL,
    shoulderR,
    elbowL,
    elbowR,
    wristR,
    ankleL,
    ankleR,
    head,
    hips,
    sword,
    swordTip,
    fingersL: left.fingers,
    fingersR: right.fingers,
  };
  return { group, rig: { legs: [thighL, thighR], arm: shoulderR, hero } };
}

export function poseHero(
  rig: Rig,
  opts: {
    t: number;
    dt: number;
    planar: number;
    rolling: boolean;
    rollU: number;
    rollKind: "f" | "b" | "l" | "r";
    posed: BodyPose | null;
  },
) {
  const h = rig.hero;
  if (!h) return;
  const k = 1 - Math.exp(-Math.max(0.001, opts.dt) * (opts.rolling || opts.posed ? 16 : 8));
  const go = (obj: THREE.Object3D, x: number, y: number, z: number) => {
    const e = obj.rotation;
    e.x += Math.atan2(Math.sin(x - e.x), Math.cos(x - e.x)) * k;
    e.y += Math.atan2(Math.sin(y - e.y), Math.cos(y - e.y)) * k;
    e.z += Math.atan2(Math.sin(z - e.z), Math.cos(z - e.z)) * k;
  };
  let thighL = 0;
  let thighR = 0;
  let shinL = 0;
  let shinR = 0;
  let waistX = 0;
  let spineX = 0.04;
  let spineY = 0;
  let spineZ = 0;
  let sx = 0.2;
  let sy = 0;
  let sz = -0.16;
  let elbow = 0.35;
  let lx = 0.15;
  let lz = 0.16;
  let wrist = -0.3;
  let ankle = 0;
  let headX = -0.04;
  let grip = -0.7;
  if (opts.rolling) {
    if (opts.rollKind === "b") {
      thighL = 0.3;
      thighR = 0.3;
      shinL = 0.4;
      shinR = 0.4;
      spineX = -0.25;
      sx = -0.3;
      sz = -0.4;
      elbow = 0.7;
    } else {
      thighL = 0.9;
      thighR = 0.9;
      shinL = 1.1;
      shinR = 1.1;
      spineX = 0.45;
      sx = 0.4;
      sz = -0.55;
      lx = 0.4;
      lz = 0.5;
      elbow = 0.9;
      headX = 0.3;
      grip = -1;
    }
  } else if (opts.posed) {
    const p = opts.posed;
    thighL = p.thighL;
    thighR = p.thighR;
    shinL = Math.max(0, p.thighL) * 0.9;
    shinR = Math.max(0, p.thighR) * 0.9;
    waistX = p.spineX * 0.35;
    spineX = p.spineX;
    spineY = Math.max(-0.5, Math.min(0.5, p.spineY));
    spineZ = p.spineZ;
    sx = p.sx;
    sy = p.sy;
    sz = Math.max(-0.85, Math.min(0.85, p.sz));
    elbow = p.elbow;
    lx = p.lx;
    lz = Math.max(-0.5, Math.min(0.6, p.lz));
    wrist = -0.2 + p.sz * 0.3;
    headX = -p.spineX * 0.3;
    grip = -0.85;
  } else {
    const step = Math.sin(opts.t * Math.min(10, 6 + opts.planar * 0.35));
    const amp = Math.min(0.7, opts.planar * 0.1);
    const s = step * amp;
    thighL = s;
    thighR = -s;
    shinL = Math.max(0, -s) * 1.1;
    shinR = Math.max(0, s) * 1.1;
    ankle = -s * 0.4;
    spineY = s * 0.12;
    sx = 0.25 - s * 0.35;
    lx = 0.2 + s * 0.4;
    elbow = 0.4;
  }
  go(h.thighL, thighL, 0, 0);
  go(h.thighR, thighR, 0, 0);
  go(h.shinL, shinL, 0, 0);
  go(h.shinR, shinR, 0, 0);
  go(h.ankleL, ankle, 0, 0);
  go(h.ankleR, -ankle, 0, 0);
  go(h.waist, waistX, spineY * 0.4, 0);
  go(h.spine, spineX, spineY, spineZ);
  go(h.shoulderR, sx, sy, sz);
  go(h.elbowR, elbow, 0, 0);
  go(h.wristR, wrist, 0, 0);
  go(h.shoulderL, lx, 0, lz);
  go(h.elbowL, 0.4, 0, 0);
  go(h.head, headX, -spineY * 0.2, 0);
  go(h.fingersR, grip, 0, 0);
  go(h.fingersL, grip * 0.4, 0, 0);
}

export function makeCreature(kind: MonsterKind, color: number, accent: number): { group: THREE.Group; rig: Rig; crown: number } {
  const group = new THREE.Group();
  const body = mat(color, kind === "fantasma" ? { opacity: 0.72 } : undefined);
  const acc = mat(accent);
  const dark = mat(0x1a1614);
  const rig: Rig = { legs: [] };
  let crown = 1.6;

  if (kind === "lobo" || kind === "loboDemon") {
    box(group, body, 1.05, 0.42, 0.5, 0, 0.62, 0);
    box(group, body, 0.4, 0.34, 0.42, 0, 0.82, 0.46);
    box(group, acc, 0.16, 0.12, 0.2, 0, 0.78, 0.68);
    ball(group, dark, 0.12, -0.1, 0.96, 0.52);
    ball(group, dark, 0.12, 0.1, 0.96, 0.52);
    const tail = new THREE.Group();
    tail.position.set(0, 0.7, -0.4);
    box(tail, body, 0.12, 0.12, 0.46, 0, 0, -0.2);
    group.add(tail);
    rig.arm = tail;
    for (const [x, z] of [[-0.28, 0.28], [0.28, 0.28], [-0.28, -0.28], [0.28, -0.28]] as const) {
      const hip = new THREE.Group();
      hip.position.set(x, 0.48, z);
      box(hip, body, 0.14, 0.42, 0.14, 0, -0.2, 0);
      group.add(hip);
      rig.legs.push(hip);
    }
    const earL = new THREE.Mesh(coneGeo, acc);
    earL.scale.set(0.16, 0.28, 0.16);
    earL.position.set(-0.12, 1.08, 0.42);
    const earR = earL.clone();
    earR.position.x = 0.12;
    group.add(earL, earR);
    if (kind === "loboDemon") {
      const h1 = new THREE.Mesh(coneGeo, acc);
      h1.scale.set(0.12, 0.36, 0.12);
      h1.position.set(-0.1, 1.12, 0.4);
      h1.rotation.z = 0.4;
      const h2 = h1.clone();
      h2.position.x = 0.1;
      h2.rotation.z = -0.4;
      group.add(h1, h2);
    }
    crown = 1.25;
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
    ball(group, kind === "zumbi" ? body : acc, 0.5, 0, 1.5, 0);
    const arm = new THREE.Group();
    arm.position.set(0.36, 1.25, 0);
    box(arm, body, 0.16, 0.5, 0.16, 0, -0.24, 0);
    if (kind !== "zumbi") box(arm, acc, 0.08, 0.58, 0.1, 0, -0.55, 0.06);
    group.add(arm);
    rig.arm = arm;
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
      box(group, dark, 0.4, 0.16, 0.4, 0, 1.72, 0);
      crown = 1.9;
    } else {
      crown = 1.8;
    }
  }

  return { group, rig, crown };
}
