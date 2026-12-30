import * as THREE from "three";
import type { Kit, Look } from "./monster-kit";

// Texels contain four independent seamless height fields. All species share the
// same mip chain. Project from rest coordinates, even on an articulated part.
let dermis: THREE.DataTexture | undefined;
export function microstructure() {
  if (dermis) return dermis;
  const n = 192,
    bytes = new Uint8Array(n * n * 4);
  const hash = (x: number, y: number) => {
    let z = Math.imul(x + 3281, 0x334bd3d) ^ Math.imul(y + 179, 0x33bd1261);
    z = Math.imul(z ^ (z >>> 15), 0x45d9f3b);
    return ((z ^ (z >>> 16)) >>> 0) / 4294967296;
  };
  function noise(x: number, y: number, f: number, vertical = f) {
    const X = x * f,
      Y = y * vertical,
      a = Math.floor(X),
      b = Math.floor(Y);
    const i = (a + 2 * f) % f,
      j = (b + 2 * vertical) % vertical,
      h = (i + 1) % f,
      k = (j + 1) % vertical;
    const t = X - a,
      u = Y - b,
      v = t * t * (3 - 2 * t),
      w = u * u * (3 - 2 * u);
    return (
      (hash(i, j) * (1 - v) + hash(h, j) * v) * (1 - w) +
      (hash(i, k) * (1 - v) + hash(h, k) * v) * w
    );
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = i / n,
        y = j / n,
        base = noise(x, y, 5) - 0.5,
        mid = noise(x, y, 15) - 0.5,
        fine = noise(x, y, 43) - 0.5,
        grit = hash(i, j) - 0.5,
        grain = noise(x, y, 88) - 0.5;
      // Warped cellular boundaries produce irregular plates. The material
      // decides if the seams are cracks in rock or the edges of overlapping scales.
      const X = x * 11 + base * 0.54 + fine * 0.091,
        Y = y * 11 + mid * 0.33 + base * 0.55;
      let d = 4,
        e = 4,
        tint = 0;
      for (let a = Math.floor(X) - 1; a <= Math.floor(X) + 1; a++)
        for (let b = Math.floor(Y) - 1; b <= Math.floor(Y) + 1; b++) {
          const u = (a + 11) % 11,
            v = (b + 11) % 11,
            dx = X - a - 0.12 - 0.76 * hash(u, v),
            dy = Y - b - 0.12 - 0.76 * hash(v + 50, u);
          const r = dx * dx + dy * dy;
          if (r < d) {
            e = d;
            d = r;
            tint = hash(u + 41, v) - 0.5;
          } else if (r < e) e = r;
        }
      const edge = Math.sqrt(e) - Math.sqrt(d);
      const fibre = noise(x + base * 0.054 + mid * 0.014, y, 96, 24) - 0.5;
      const p = (j * n + i) * 4;
      const pack = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
      bytes[p] = pack(
        132 +
          61 * base +
          74 * mid +
          48 * fine +
          51 * grain +
          51 * grit -
          49 * Math.max(0, 1 - 10 * edge),
      );
      bytes[p + 1] = pack(
        146 +
          67 * tint +
          53 * base +
          41 * mid +
          49 * grit +
          42 * grain -
          103 * Math.max(0, 1 - 13 * edge),
      );
      bytes[p + 2] = pack(
        163 + 43 * tint + 52 * base + 30 * grit - 79 * d - 88 * Math.max(0, 1 - 6 * edge),
      );
      bytes[p + 3] = pack(128 + 63 * base + 35 * mid + 148 * fibre + 57 * grit);
    }
  const t = new THREE.DataTexture(bytes, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  dermis = t;
  return t;
}

export function releaseMicrostructure() {
  dermis?.dispose();
  dermis = undefined;
}

// Material classes for skin, mineral, cuticle, fibre, metal, bone, mucosa.
// Keep these per vertex so the complete body still costs a single draw.
const finishes = [
  [0, 0.68, 0.28, 0.11],
  [1, 1, 0.36, 0.22],
  [2, 0.76, 0.73, 0.38],
  [3, 0.52, 0.17, 0.12],
  [1, 0.3, 0.93, 0.72],
  [0, 0.33, 0.48, 0.17],
  [0, 0.28, 0.98, 0.67],
  [3, 0.58, 0.24, 0.09],
] as const;
const shell = new Set(["aranha", "lacraia", "inseto", "cobra", "dragao", "abismo"]);
const slime = new Set(["gosma", "olho", "sapo", "fungo"]);
const boneJoint = /fang|tooth|tusk|skull|bone|claw|rib|barb|talon|horn/i;
const metalJoint = /blade|sword|helm|chain|guard|weapon|buckl|shield|armor|lamp/i;
const softJoint = /tongue|iris|pupil|eye|lure|throat|lid/i;

export function finishParts(k: Kit, look: Look) {
  const fur =
    look.fur ||
    look.a === "ave" ||
    look.a === "mariposaLuto" ||
    (look.a === "fera" && !look.low && !look.rock && !look.bat);
  const rock =
    look.rock || look.a === "nucleo" || look.a === "veio" || k.species === "golemMinerio";
  const base = rock
    ? 1
    : fur
      ? 3
      : look.a === "arvore"
        ? 7
        : shell.has(look.a)
          ? 2
          : slime.has(look.a)
            ? 6
            : 0;
  function apply(g: THREE.BufferGeometry, name: string) {
    const hex = g.userData.pigment ?? 0,
      shape = g.userData.form;
    const r = hex >>> 16,
      gc = (hex >>> 8) & 255,
      b = hex & 255;
    const pale = r > 175 && gc > 140 && b > 104 && r > b;
    const gold = r > 147 && r > gc * 1.16 && gc > b * 1.53 && gc > 85;
    let type = base;
    if (shape === "rock2" || shape === "rock" || shape === "gem" || name.startsWith("crystal"))
      type = 1;
    else if (softJoint.test(name) || (r > gc * 2.1 && r > 70 && gc < 66 && !look.magma)) type = 6;
    else if (
      boneJoint.test(name) ||
      (pale && (name.startsWith("jaw") || look.bones || k.species === "mineiro"))
    )
      type = 5;
    else if (metalJoint.test(name) || shape === "ring" || (gold && look.plate)) type = 4;
    else if (g.userData.membrane || /cape|veil|cloth|rags|fold|skirt/i.test(name)) type = 7;
    else if (
      look.plate &&
      (!look.skin || hex !== look.skin) &&
      Math.max(r, b, gc) - Math.min(r, b, gc) < 48
    )
      type = 4;
    const n = g.getAttribute("position").count;
    const data = new Uint8Array(n * 4),
      [pattern, depth, polish, spec] = finishes[type];
    const packed = new Uint32Array(data.buffer);
    data[0] = pattern;
    data[1] = Math.round(255 * depth);
    data[2] = Math.round(255 * polish);
    data[3] = Math.round(255 * spec);
    packed.fill(packed[0]);
    g.setAttribute("tissue", new THREE.BufferAttribute(data, 4, true));
  }
  for (const joint of k.plan) for (const g of joint.solid) apply(g, joint.name);
  for (const group of k.crests) for (const g of group) apply(g, "horn");
}

// Six small orthographic depth maps in bind space. Neighbouring samples soften
// the occlusion. Limit its reach so a raised forearm cannot shade a distant foot.
export function contactShade(g: THREE.BufferGeometry | null, far = false) {
  if (!g) return g;
  const p = g.getAttribute("position"),
    n = g.getAttribute("normal"),
    c = g.getAttribute("color");
  g.computeBoundingBox();
  const box = g.boundingBox!,
    size = box.getSize(new THREE.Vector3());
  const extent = Math.max(0.2, size.x, size.y, size.z),
    stride = far ? 28 : 56,
    area = stride * stride;
  const scale = (stride - 4) / extent;
  const map = new Float32Array(6 * area);
  map.fill(-1e4);
  const x0 = 2 - box.min.x * scale,
    y0 = 2 - box.min.y * scale,
    z0 = 2 - box.min.z * scale;
  function depth(a: number, b: number, z: number, plane: number) {
    const i = plane * area + Math.floor(a) + stride * Math.floor(b);
    if (z > map[i]) map[i] = z;
    if (-z > map[i + area]) map[i + area] = -z;
  }
  function sample(x: number, y: number, z: number) {
    depth(y, z, x, 0);
    depth(z, x, y, 2);
    depth(x, y, z, 4);
  }
  for (let i = 0; i < p.count; i++)
    sample(p.getX(i) * scale + x0, p.getY(i) * scale + y0, p.getZ(i) * scale + z0);
  const idx = g.index!.array;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i],
      b = idx[i + 1],
      d = idx[i + 2];
    sample(
      ((p.getX(a) + p.getX(b) + p.getX(d)) * scale) / 3 + x0,
      ((p.getY(a) + p.getY(b) + p.getY(d)) * scale) / 3 + y0,
      ((p.getZ(a) + p.getZ(b) + p.getZ(d)) * scale) / 3 + z0,
    );
  }
  function tap(z: number) {
    return z < 0.32 ? 0 : Math.min(1, (z - 0.32) * 1.45) * Math.max(0, 1 - z * 0.067);
  }
  function shadow(a: number, b: number, z: number, plane: number, normal: number) {
    const i = (plane + (normal < 0 ? 1 : 0)) * area + Math.floor(a) + stride * Math.floor(b);
    const h = normal < 0 ? -z : z;
    return (
      (0.42 * tap(map[i] - h) +
        0.145 *
          (tap(map[i - 1] - h) +
            tap(map[i + 1] - h) +
            tap(map[i - stride] - h) +
            tap(map[i + stride] - h))) *
      (0.22 + normal * normal * 0.78)
    );
  }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * scale + x0,
      y = p.getY(i) * scale + y0,
      z = p.getZ(i) * scale + z0;
    const q =
      shadow(y, z, x, 0, n.getX(i)) + shadow(z, x, y, 2, n.getY(i)) + shadow(x, y, z, 4, n.getZ(i));
    const f = Math.max(0.38, 1 - 0.53 * q);
    c.setXYZ(i, c.getX(i) * f, c.getY(i) * f, c.getZ(i) * f);
  }
  return g;
}
