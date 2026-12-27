import * as THREE from "three";
import { gunzipSync } from "three/addons/libs/fflate.module.js";

import { classById } from "./classes";
import { bodyScaler } from "./hd-fit";
import { classMesh, furry, hatFits, ownHair, raceMesh } from "./hd-parts";
import { classColors, dimsOf, type Dims, type Soulful } from "./hero-body";
import { DYES } from "./looks";
import { raceById } from "./races";
import skulls from "./regalia/cranios";
import { ROSTER } from "./roster";

/**
 * Peças modeladas no Blender (scripts/forja): o conjunto exclusivo de cada
 * classe, a anatomia de cada raça e os cabelos, barbas, crinas, diademas e
 * capas. Tudo vira uma malha só, presa ao mesmo esqueleto do corpo.
 */
const files: Record<string, string> =
  typeof window === "undefined"
    ? {}
    : import.meta.glob<string>("./regalia/*.nrg", { query: "?url", import: "default", eager: true });

export type Piece = {
  position: Float32Array;
  normal: Float32Array;
  color: Float32Array;
  surf: Float32Array;
  /** Quem manda na cor do vértice. Ver SLOT. */
  slot: Uint8Array;
  joint: Uint8Array;
  weight: Uint8Array;
  index: Uint16Array;
};

/** Mesma ordem de S_* em scripts/forja/forja.py. */
const SLOT = { none: 0, dye: 1, hair: 2, skin: 3, eye: 4, main: 5, second: 6, trim: 7, hue: 8 } as const;
const HEAD = 3;
const CAPE = 19;
const WING = 27;
const isHead = (bone: number) => bone === 3 || bone === 4 || bone >= 29;

const toLinear = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

export function decodePiece(buffer: ArrayBuffer): Piece {
  const head = new DataView(buffer);
  if (head.getUint32(0) !== 0x4e524731) throw Error("Peça inválida");
  const n = head.getUint32(4, true);
  const count = head.getUint32(8, true);
  const size = n * 25 + count * 2;
  if (!n || n > 65535 || !count || count % 3) throw Error("Peça inválida");
  const bytes = gunzipSync(new Uint8Array(buffer, 12), { out: new Uint8Array(size) });
  if (bytes.length !== size) throw Error("Peça incompleta");
  const data = new DataView(bytes.buffer, bytes.byteOffset, size);
  const position = new Float32Array(n * 3);
  let o = 0;
  for (let k = 0; k < 3; k++) {
    let x = 0;
    for (let i = 0; i < n; i++, o += 2) {
      x = (x + data.getUint16(o, true)) & 65535;
      position[i * 3 + k] = ((x << 16) >> 16) / 12000;
    }
  }
  const spread = <T extends Float32Array | Uint8Array>(out: T, width: number, read: (byte: number, k: number) => number) => {
    for (let k = 0; k < width; k++) for (let i = 0; i < n; i++) out[i * width + k] = read(bytes[o++], k);
    return out;
  };
  const normal = spread(new Float32Array(n * 3), 3, (b) => ((b << 24) >> 24) / 127);
  const color = spread(new Float32Array(n * 3), 3, (b) => toLinear[b]);
  const surf = spread(new Float32Array(n * 4), 4, (b, k) => (k < 2 ? b / 255 : k === 2 ? b / 100 : b));
  const slot = spread(new Uint8Array(n), 1, (b) => b);
  const joint = spread(new Uint8Array(n * 4), 4, (b) => b);
  const weight = spread(new Uint8Array(n * 4), 4, (b) => b);
  const index = new Uint16Array(count);
  let last = 0;
  for (let i = 0; i < count; i++, o += 2) {
    last = (last + data.getUint16(o, true)) & 65535;
    if (last >= n) throw Error("Triângulo inválido");
    index[i] = last;
  }
  return { position, normal, color, surf, slot, joint, weight, index };
}

const ready = new Map<string, Piece>();
const loading = new Map<string, Promise<void>>();

export const hasPiece = (name: string) => "./regalia/" + name + ".nrg" in files;

async function read(name: string) {
  const url = files["./regalia/" + name + ".nrg"];
  let buffer: ArrayBuffer;
  if (url.startsWith("data:")) {
    buffer = Uint8Array.from(atob(url.slice(url.indexOf(",") + 1)), (c) => c.charCodeAt(0)).buffer;
  } else {
    const r = await fetch(url);
    if (!r.ok || r.headers.get("content-type")?.includes("text/html")) throw Error("Falha ao carregar a peça " + name);
    buffer = await r.arrayBuffer();
  }
  ready.set(name, decodePiece(buffer));
}

/** O que esta alma veste além da malha de base. */
export function piecesOf(soul: Soulful): string[] {
  const race = raceById(soul.race).body;
  const { hair, beard, head, cape } = soul.look;
  const out = ["classe-" + soul.cls, "raca-" + soul.race];
  // Bicho mantém a pelagem de origem até a pessoa escolher outro penteado.
  if (ownHair(soul) && !(furry(soul.race) && hair === ROSTER[raceMesh(soul) - 1].look.hair)) {
    if (race.mane === "hair") out.push("cabelo-" + hair);
    else if (race.mane !== "none") out.push("crina-" + race.mane + "-" + hair);
  }
  if (race.beard && beard && (ownHair(soul) || beard !== ROSTER[raceMesh(soul) - 1].look.beard)) out.push("barba-" + beard);
  if (head === 2) out.push("diadema");
  if (cape && cape !== ROSTER[classMesh(soul) - 1].look.cape) out.push("capa-" + cape);
  return out.filter(hasPiece);
}

/** Rostos esculpidos já com barba: sem escolher outra, fica a de origem. */
export function nativeBeard(soul: Soulful) {
  return ROSTER[raceMesh(soul) - 1].look.beard > 0;
}

export function prepareRegalia(soul: Soulful): Promise<void> {
  return Promise.all(
    piecesOf(soul).map((name) => {
      if (ready.has(name)) return;
      let task = loading.get(name);
      if (!task) {
        task = read(name).finally(() => loading.delete(name));
        loading.set(name, task);
      }
      return task;
    }),
  ).then(() => {});
}

type Skull = { c: number[]; r: Float32Array };
const table = new Map<number, Skull>();
const COLS = skulls.cols;
const ROWS = skulls.rows;

function skullOf(id: number): Skull {
  let hit = table.get(id);
  if (!hit) {
    const raw = atob(skulls.data[id - 1]);
    const d = dimsOf(ROSTER[id - 1]);
    const y = d.thigh + d.shin + d.sole + d.headY + 0.105 * d.headR;
    hit = { c: [0, y, -0.005], r: Float32Array.from(raw, (ch) => ch.charCodeAt(0) / 1000) };
    table.set(id, hit);
  }
  return hit;
}

function radius(s: Skull, dx: number, dy: number, dz: number) {
  const v = Math.min(ROWS - 1.001, (Math.acos(Math.max(-1, Math.min(1, dy))) / (Math.PI * 0.85)) * (ROWS - 1));
  const u = ((Math.atan2(dx, dz) / (Math.PI * 2) + 1) % 1) * COLS;
  const r = Math.floor(v);
  const c = Math.floor(u) % COLS;
  const fv = v - r;
  const fu = u - Math.floor(u);
  const n = (c + 1) % COLS;
  const at = (i: number, j: number) => s.r[i * COLS + j];
  return (at(r, c) * (1 - fu) + at(r, n) * fu) * (1 - fv) + (at(r + 1, c) * (1 - fu) + at(r + 1, n) * fu) * fv;
}

/**
 * Leva um ponto de um crânio para outro: a direção fica, a distância até a pele
 * também. Um cabelo modelado no Humano assenta no Gigante e no Goblin.
 */
function reskull(p: Float32Array, i: number, from: Skull, to: Skull) {
  const x = p[i] - from.c[0];
  const y = p[i + 1] - from.c[1];
  const z = p[i + 2] - from.c[2];
  const d = Math.hypot(x, y, z) || 1;
  const a = radius(from, x / d, y / d, z / d);
  const b = radius(to, x / d, y / d, z / d);
  // Longe da pele, a peça só desloca; perto, acompanha a proporção.
  const k = (d - a + b) / d;
  p[i] = to.c[0] + x * k;
  p[i + 1] = to.c[1] + y * k;
  p[i + 2] = to.c[2] + z * k;
}

/** Debaixo do chapéu o cabelo deita rente ao crânio; da orelha para baixo ele segue livre. */
function flatten(p: Float32Array, i: number, s: Skull) {
  const x = p[i] - s.c[0];
  const y = p[i + 1] - s.c[1];
  const z = p[i + 2] - s.c[2];
  const d = Math.hypot(x, y, z) || 1;
  const under = Math.min(1, Math.max(0, (y / d + 0.05) / 0.3));
  if (!under) return;
  const skin = radius(s, x / d, y / d, z / d) + 0.002;
  const k = d > skin ? (d + (skin - d) * under) / d : 1;
  p[i] = s.c[0] + x * k;
  p[i + 1] = s.c[1] + y * k;
  p[i + 2] = s.c[2] + z * k;
}

/** As peças de raça nascem no primeiro personagem daquela raça no elenco. */
const raceDonor = (race: Soulful["race"]) => ROSTER.findIndex((r) => r.race === race) + 1;

const tint = new THREE.Color();

/** Junta as peças da alma numa geometria com os mesmos atributos de Sculpt.build. */
export function buildRegalia(soul: Soulful, extra?: THREE.BufferGeometry): THREE.BufferGeometry | null {
  const id = classMesh(soul);
  const face = raceMesh(soul);
  const goal = dimsOf(soul);
  const race = raceById(soul.race).body;
  const look = soul.look;
  const list = piecesOf(soul).flatMap((name) => {
    const piece = ready.get(name);
    return piece ? [{ name, piece }] : [];
  });
  let verts = extra?.attributes.position.count ?? 0;
  let faces = extra?.index?.count ?? 0;
  for (const { piece } of list) {
    verts += piece.slot.length;
    faces += piece.index.length;
  }
  if (!verts || !faces) return null;
  const pos = new Float32Array(verts * 3);
  const nor = new Float32Array(verts * 3);
  const col = new Float32Array(verts * 3);
  const surf = new Float32Array(verts * 4);
  const joint = new Uint8Array(verts * 4);
  const weight = new Float32Array(verts * 4);
  const index = verts > 65535 ? new Uint32Array(faces) : new Uint16Array(faces);
  let base = 0;
  let cursor = 0;
  if (extra?.index) {
    pos.set(extra.attributes.position.array);
    nor.set(extra.attributes.normal.array);
    col.set(extra.attributes.color.array);
    surf.set(extra.attributes.surf.array);
    joint.set(extra.attributes.skinIndex.array);
    weight.set(extra.attributes.skinWeight.array);
    index.set(extra.index.array);
    base = extra.attributes.position.count;
    cursor = extra.index.count;
  }

  const wear = classColors(soul);
  const dye = DYES[look.dye] ?? DYES[0];
  const palette: Partial<Record<number, THREE.Color>> = {
    [SLOT.hair]: new THREE.Color(race.hairs[look.hairColor % race.hairs.length]),
    [SLOT.skin]: new THREE.Color(race.skins[look.skin % race.skins.length]),
    [SLOT.eye]: new THREE.Color(race.eyes[look.eyes % race.eyes.length]),
    [SLOT.main]: new THREE.Color(wear.main),
    [SLOT.second]: new THREE.Color(wear.second),
    [SLOT.trim]: new THREE.Color(wear.trim),
    [SLOT.hue]: new THREE.Color(classById(soul.cls).hue),
  };
  const dyed = new THREE.Color(dye.main);

  for (const { name, piece } of list) {
    const own = name.startsWith("classe-");
    const donor = own ? id : name.startsWith("raca-") ? raceDonor(soul.race) : skulls.model;
    const from = skullOf(donor);
    const to = skullOf(face);
    const source: Dims = dimsOf(ROSTER[donor - 1]);
    const scale = bodyScaler(source, goal);
    // O adorno de cabeça da classe segue a escolha da pessoa e o formato do crânio.
    const crown = look.head === 1 && hatFits(soul.race);
    const hatted = crown && /^(cabelo|crina)-/.test(name);
    // O Sacerdote já tem asas esculpidas no corpo: as de luz sobrariam.
    const winged = name === "raca-acolito" && face !== donor;
    // Outra capa escolhida: a da classe sai do caminho.
    const uncaped = own && look.cape !== ROSTER[id - 1].look.cape;
    const { slot, joint: j, weight: w } = piece;
    const n = slot.length;
    pos.set(piece.position, base * 3);
    nor.set(piece.normal, base * 3);
    surf.set(piece.surf, base * 4);
    joint.set(j, base * 4);
    for (let i = 0; i < n; i++) {
      const at = base + i;
      for (let k = 0; k < 4; k++) weight[at * 4 + k] = w[i * 4 + k] / 255;
      if (isHead(j[i * 4])) {
        if (donor !== face) reskull(pos, at * 3, from, to);
        if (hatted) flatten(pos, at * 3, to);
        // Mesmo crânio, corpo de outra altura.
        pos[at * 3 + 1] += goal.thigh + goal.shin + goal.sole + goal.headY - (to.c[1] - 0.105 * dimsOf(ROSTER[face - 1]).headR);
      } else scale(pos, nor, joint, weight, at);
      const s = slot[i];
      const paint = palette[s];
      let r = piece.color[i * 3], g = piece.color[i * 3 + 1], b = piece.color[i * 3 + 2];
      if (paint) {
        // Peças tingíveis são modeladas em cinza: a cor delas é só luz e sombra.
        r *= paint.r * 1.9;
        g *= paint.g * 1.9;
        b *= paint.b * 1.9;
      } else if (s === SLOT.dye && dye.mix) {
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        tint.setRGB(r, g, b).lerp(new THREE.Color(dyed.r * luma * 5, dyed.g * luma * 5, dyed.b * luma * 5), dye.mix);
        r = tint.r;
        g = tint.g;
        b = tint.b;
      }
      col[at * 3] = r;
      col[at * 3 + 1] = g;
      col[at * 3 + 2] = b;
    }
    for (let i = 0; i < piece.index.length; i += 3) {
      const bone = j[piece.index[i] * 4];
      if (own && !crown && bone === HEAD) continue;
      if (winged && (bone === WING || bone === WING + 1)) continue;
      if (uncaped && bone >= CAPE && bone < CAPE + 4) continue;
      index[cursor++] = base + piece.index[i];
      index[cursor++] = base + piece.index[i + 1];
      index[cursor++] = base + piece.index[i + 2];
    }
    base += n;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("surf", new THREE.BufferAttribute(surf, 4));
  g.setAttribute("skinIndex", new THREE.BufferAttribute(joint, 4));
  g.setAttribute("skinWeight", new THREE.BufferAttribute(weight, 4));
  g.setIndex(new THREE.BufferAttribute(cursor === faces ? index : index.slice(0, cursor), 1));
  g.normalizeNormals();
  return g;
}
