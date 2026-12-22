import * as THREE from "three";
import type { MonsterKind } from "@/game/content";
import { rollTuck, type BodyPose } from "@/game/motion";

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
  cape: THREE.Group[];
};

export type Rig = {
  legs: THREE.Object3D[];
  arm?: THREE.Object3D;
  arm2?: THREE.Object3D;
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

function shade(color: number, m: number): number {
  const c = new THREE.Color(color).multiplyScalar(m);
  return c.getHex();
}

const beltGeo = new THREE.CylinderGeometry(0.135, 0.14, 0.05, 20);
const skirtGeo = new THREE.CylinderGeometry(0.135, 0.2, 0.26, 16, 1, true);
const hoodGeo = new THREE.SphereGeometry(0.5, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62);
const collarGeo = new THREE.TorusGeometry(0.095, 0.036, 8, 18);
const cuffGeo = new THREE.CylinderGeometry(0.066, 0.058, 0.18, 12);
const capeGeo = new THREE.BoxGeometry(1, 1, 1);

/** O herói olha para +z. Direita dele é -x, onde vai a espada. */
export function makeHero(cloth: number, skin: number, metal: number): { group: THREE.Group; rig: Rig } {
  const group = new THREE.Group();
  const clothM = mat(cloth);
  const darkCloth = mat(shade(cloth, 0.45));
  darkCloth.side = THREE.DoubleSide;
  const capeM = mat(shade(cloth, 0.7));
  const pantsM = mat(0x3a332b);
  const skinM = mat(skin);
  const metalM = mat(metal);
  const leather = mat(0x4a3322);
  const boot = mat(0x2a211a);
  const dark = mat(0x120f0d);

  const hips = new THREE.Group();
  hips.position.y = 0.82;
  group.add(hips);

  const leg = (x: number) => {
    const thigh = hang(hips, thighGeo, pantsM, 0.208);
    thigh.position.set(x, 0, 0);
    const shin = hang(thigh, shinGeo, pantsM, 0.185);
    shin.position.y = -0.416;
    const cuff = new THREE.Mesh(cuffGeo, boot);
    cuff.position.y = -0.27;
    cuff.scale.set(1.15, 1.25, 1.2);
    shin.add(cuff);
    const ankle = new THREE.Group();
    ankle.position.y = -0.37;
    shin.add(ankle);
    const foot = new THREE.Mesh(sphereGeo, boot);
    foot.scale.set(0.12, 0.1, 0.27);
    foot.position.set(0, -0.01, 0.055);
    ankle.add(foot);
    return { thigh, shin, ankle };
  };
  const L = leg(0.09);
  const R = leg(-0.09);

  const waist = new THREE.Group();
  hips.add(waist);
  const skirt = new THREE.Mesh(skirtGeo, darkCloth);
  skirt.position.y = -0.06;
  skirt.scale.z = 0.86;
  waist.add(skirt);
  const spine = new THREE.Group();
  waist.add(spine);
  const chest = new THREE.Mesh(torsoGeo, clothM);
  chest.scale.z = 0.8;
  spine.add(chest);
  const belt = new THREE.Mesh(beltGeo, leather);
  belt.position.y = 0.07;
  belt.scale.z = 0.86;
  spine.add(belt);
  const strap = new THREE.Mesh(boxGeo, leather);
  strap.scale.set(0.05, 0.46, 0.262);
  strap.position.y = 0.28;
  strap.rotation.z = 0.55;
  spine.add(strap);

  const arm = (side: number) => {
    const shoulder = hang(spine, armGeo, clothM, 0.138);
    shoulder.position.set(side * 0.185, 0.4, 0);
    const pad = new THREE.Mesh(sphereGeo, metalM);
    pad.scale.set(0.17, 0.13, 0.18);
    pad.position.set(side * 0.012, 0.015, 0);
    shoulder.add(pad);
    const elbow = hang(shoulder, foreGeo, skinM, 0.118);
    elbow.position.y = -0.276;
    const brace = new THREE.Mesh(cuffGeo, leather);
    brace.scale.set(0.86, 0.8, 0.86);
    brace.position.y = -0.14;
    elbow.add(brace);
    const wrist = new THREE.Group();
    wrist.position.y = -0.236;
    elbow.add(wrist);
    return { shoulder, elbow, wrist, ...makeHand(wrist, skinM, side) };
  };
  const armL = arm(1);
  const armR = arm(-1);

  const sword = new THREE.Group();
  sword.position.set(0, -0.04, 0.02);
  sword.rotation.x = 1.7;
  const blade = new THREE.Mesh(boxGeo, metalM);
  blade.scale.set(0.02, 0.8, 0.06);
  blade.position.y = 0.48;
  const point = new THREE.Mesh(coneGeo, metalM);
  point.scale.set(0.022, 0.1, 0.062);
  point.position.y = 0.93;
  const guard = new THREE.Mesh(boxGeo, leather);
  guard.scale.set(0.045, 0.035, 0.2);
  guard.position.y = 0.07;
  const grip = new THREE.Mesh(boxGeo, leather);
  grip.scale.set(0.03, 0.2, 0.03);
  grip.position.y = -0.03;
  const swordTip = new THREE.Object3D();
  swordTip.position.y = 0.96;
  sword.add(blade, point, guard, grip, swordTip);
  armR.hand.add(sword);

  const head = new THREE.Group();
  head.position.y = 0.62;
  spine.add(head);
  const skull = new THREE.Mesh(headGeo, skinM);
  skull.scale.set(0.2, 0.25, 0.21);
  const hood = new THREE.Mesh(hoodGeo, darkCloth);
  hood.scale.set(0.27, 0.32, 0.29);
  hood.position.set(0, 0.012, -0.018);
  hood.rotation.x = -0.42;
  const eyeL = new THREE.Mesh(sphereGeo, dark);
  eyeL.scale.set(0.028, 0.034, 0.024);
  eyeL.position.set(-0.045, 0.005, 0.097);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.045;
  head.add(skull, hood, eyeL, eyeR);
  const collar = new THREE.Mesh(collarGeo, darkCloth);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.475;
  collar.scale.set(1.15, 1, 1.4);
  spine.add(collar);

  // Capa em três gomos, cada um pendurado no anterior.
  const cape: THREE.Group[] = [];
  let hook: THREE.Object3D = spine;
  for (let i = 0; i < 3; i++) {
    const joint = new THREE.Group();
    joint.position.set(0, i === 0 ? 0.45 : -0.24, i === 0 ? -0.125 : 0);
    const cloth3 = new THREE.Mesh(capeGeo, capeM);
    cloth3.scale.set(0.3 + i * 0.05, 0.25, 0.014);
    cloth3.position.y = -0.12;
    joint.add(cloth3);
    hook.add(joint);
    hook = joint;
    cape.push(joint);
  }

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });

  const hero: HeroJoints = {
    thighL: L.thigh,
    thighR: R.thigh,
    shinL: L.shin,
    shinR: R.shin,
    spine,
    waist,
    shoulderL: armL.shoulder,
    shoulderR: armR.shoulder,
    elbowL: armL.elbow,
    elbowR: armR.elbow,
    wristR: armR.wrist,
    ankleL: L.ankle,
    ankleR: R.ankle,
    head,
    hips,
    sword,
    swordTip,
    fingersL: armL.fingers,
    fingersR: armR.fingers,
    cape,
  };
  return { group, rig: { legs: [L.thigh, R.thigh], arm: armR.shoulder, hero } };
}

const THIGH = 0.416;
const SHIN = 0.37;
const SOLE = 0.06;

export type HeroMotion = {
  t: number;
  dt: number;
  /** Fase do passo em radianos. Avança pela distância andada, não pelo relógio. */
  phase: number;
  speed: number;
  grounded: boolean;
  vy: number;
  hurt: boolean;
  /** Direção do passo em relação ao corpo: 0 em frente, ±π de costas. */
  strafe?: number;
  roll: "none" | "roll" | "back";
  rollU: number;
  posed: BodyPose | null;
};

export function poseHero(rig: Rig, m: HeroMotion) {
  const h = rig.hero;
  if (!h) return;
  const rate = m.roll !== "none" ? 34 : m.posed ? 30 : 20;
  const k = 1 - Math.exp(-Math.max(0.001, m.dt) * rate);
  const go = (obj: THREE.Object3D, x: number, y = 0, z = 0) => {
    const e = obj.rotation;
    e.x += (x - e.x) * k;
    e.y += (y - e.y) * k;
    e.z += (z - e.z) * k;
  };
  const breathe = Math.sin(m.t * 1.9);
  const run = Math.min(1.25, m.speed / 5.6);
  const walk = Math.min(1, m.speed / 1.4);

  // Parado, em guarda.
  let legL = 0.16;
  let legR = -0.1;
  let kneeL = 0.2;
  let kneeR = 0.16;
  let hipY = 0;
  let spineX = 0.07 + breathe * 0.012;
  let spineY = -0.14;
  let spineZ = 0;
  let sx = 0.28 + breathe * 0.02;
  let sy = 0;
  let sz = -0.2;
  let elR = 0.55;
  let lx = 0.12 + breathe * 0.02;
  let lz = 0.2;
  let elL = 0.4;
  let blade = 1.75;
  let head = -0.02;
  let hop = 0;

  if (m.roll === "roll") {
    const c = rollTuck(m.rollU);
    legL = 0.5 + c * 1.6;
    legR = 0.1 + c * 1.9;
    kneeL = 0.5 + c * 1.8;
    kneeR = 0.5 + c * 1.7;
    spineX = 0.3 + c * 0.85;
    spineY = 0;
    head = 0.1 + c * 0.6;
    sx = 0.4 + c * 0.9;
    sz = -0.3;
    lx = 0.4 + c * 0.9;
    lz = 0.2;
    elR = 0.6 + c * 0.7;
    elL = 0.6 + c * 1;
    blade = 1.4;
  } else if (m.roll === "back") {
    const c = Math.sin(Math.min(1, m.rollU * 1.1) * Math.PI);
    legL = 0.25 + c * 0.55;
    legR = -0.1 + c * 0.3;
    kneeL = 0.3 + c * 0.7;
    kneeR = 0.3 + c * 0.6;
    spineX = 0.18 + c * 0.2;
    sx = 0.5;
    sz = -0.5 - c * 0.3;
    lx = 0.5;
    lz = 0.5 + c * 0.4;
  } else if (m.posed) {
    const p = m.posed;
    legL = p.thighL;
    legR = p.thighR;
    kneeL = 0.12 + Math.max(0, p.thighL) * 0.95 + Math.max(0, -p.thighL) * 0.25;
    kneeR = 0.12 + Math.max(0, p.thighR) * 0.95 + Math.max(0, -p.thighR) * 0.25;
    spineX = p.spineX;
    spineY = p.spineY;
    spineZ = p.spineZ;
    sx = p.sx;
    sy = p.sy;
    sz = p.sz;
    elR = p.elbow;
    lx = p.lx;
    lz = p.lz;
    elL = 0.45;
    blade = p.sword;
    head = -p.spineX * 0.5;
  } else if (!m.grounded) {
    const fall = m.vy < 0 ? 1 : 0;
    legL = 0.75 - fall * 0.3;
    legR = -0.15 + fall * 0.2;
    kneeL = 0.9 - fall * 0.45;
    kneeR = 0.7 - fall * 0.35;
    spineX = 0.18;
    sx = 0.5;
    sz = -0.7;
    lx = 0.6;
    lz = 0.8;
    elR = elL = 0.7;
  } else if (m.speed > 0.15) {
    const s = Math.sin(m.phase);
    const c = Math.cos(m.phase);
    const reach = (0.42 + run * 0.4) * walk;
    const tuck = (0.55 + run * 0.95) * walk;
    legL = s * reach + run * 0.16;
    legR = -s * reach + run * 0.16;
    kneeL = 0.14 + run * 0.12 + Math.max(0, c) * tuck;
    kneeR = 0.14 + run * 0.12 + Math.max(0, -c) * tuck;
    hipY = -s * 0.14 * walk;
    spineX = 0.06 + run * 0.22;
    spineY = s * (0.1 + run * 0.16);
    sx = 0.15 + s * (0.28 + run * 0.3);
    sz = -0.22 - run * 0.08;
    lx = 0.08 - s * (0.4 + run * 0.45);
    lz = 0.18;
    elR = 0.5 + run * 0.6;
    elL = 0.35 + run * 1;
    blade = 1.6 + run * 0.4;
    head = -spineX * 0.7;
    hop = Math.abs(c) * 0.055 * run;
  }
  if (m.hurt && m.roll === "none") {
    spineX -= 0.4;
    head += 0.25;
    lx += 0.4;
    lz += 0.4;
  }

  // De lado, o quadril vira para o passo e o tronco continua no alvo.
  let twist = m.roll === "none" && !m.posed ? (m.strafe ?? 0) : 0;
  if (Math.abs(twist) > 1.9) twist -= Math.sign(twist) * Math.PI;
  twist = Math.max(-0.95, Math.min(0.95, twist * 0.75));

  go(h.thighL, -legL);
  go(h.thighR, -legR);
  go(h.shinL, kneeL);
  go(h.shinR, kneeR);
  go(h.ankleL, (legL - kneeL) * 0.7);
  go(h.ankleR, (legR - kneeR) * 0.7);
  go(h.waist, spineX * 0.35, spineY * 0.4 - hipY - twist, 0);
  go(h.spine, spineX * 0.65, spineY * 0.6, spineZ);
  go(h.shoulderR, -sx, sy, sz);
  go(h.elbowR, -elR);
  go(h.wristR, 0);
  go(h.sword, blade);
  go(h.shoulderL, -lx, 0, lz);
  go(h.elbowL, -elL);
  go(h.head, head, -spineY * 0.75);
  go(h.fingersR, -1.2);
  go(h.fingersL, -0.5);

  // O quadril desce o que as pernas encurtam: o pé de apoio fica no chão.
  const len = (thigh: THREE.Object3D, shin: THREE.Object3D) =>
    THIGH * Math.cos(thigh.rotation.x) + SHIN * Math.cos(thigh.rotation.x + shin.rotation.x) + SOLE;
  const planted = m.roll === "roll" ? 0.82 : Math.max(len(h.thighL, h.shinL), len(h.thighR, h.shinR)) + hop;
  h.hips.position.y += (planted - h.hips.position.y) * (1 - Math.exp(-m.dt * 40));
  const hipK = 1 - Math.exp(-m.dt * 20);
  h.hips.rotation.y += ((m.roll === "none" ? hipY + twist : 0) - h.hips.rotation.y) * hipK;

  // Capa: levanta com a corrida e a queda, com onda descendo pelos gomos.
  const lift = m.roll === "roll" ? 0.25 : 0.1 + run * 0.5 + (m.grounded ? 0 : Math.max(0, -m.vy) * 0.06);
  const capeK = 1 - Math.exp(-m.dt * 7);
  h.cape.forEach((joint, i) => {
    const wave = Math.sin(m.t * (3 + run * 7) - i * 1.1) * (0.03 + run * 0.09);
    const back = i === 0 ? lift + spineX : lift * 0.22;
    joint.rotation.x += (back + wave - joint.rotation.x) * capeK;
  });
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
