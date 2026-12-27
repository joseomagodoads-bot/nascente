import * as THREE from "three";
import { dimsOf, type Soulful } from "./hero-body";
import { ROSTER } from "./roster";
import { raceById } from "./races";

/** Identidade da roupa e identidade anatômica são independentes. Todos os
 * arquivos de herói têm o mesmo rig de 32 juntas. Não há ID "genérico". */
export function classMesh(soul: Soulful) {
  const n = ROSTER.findIndex(p => p.cls === soul.cls);
  if (n < 0) throw Error("Classe sem modelo: " + soul.cls);
  return n + 1;
}

export function raceMesh(soul: Soulful) {
  const cls = classMesh(soul);
  if (ROSTER[cls - 1].race === soul.race) return cls;
  const same = ROSTER.findIndex(p => p.race === soul.race && p.look.frame === soul.look.frame);
  const n = same >= 0 ? same : ROSTER.findIndex(p => p.race === soul.race);
  if (n < 0) throw Error("Raça sem modelo: " + soul.race);
  return n + 1;
}

// A superfície de cada peça vem do NHD2. Partes diferentes podem ter a
// mesma textura, portanto separamos primeiro por articulação, não por cor.
const BODY = 1, FACE = 2, HAT = 4, CAPE = 8, TAIL = 16, WING = 32, NECK = 64;
const partitions = new WeakMap<THREE.BufferGeometry, Uint8Array>();

// Acessórios destacáveis das pranchas. Não confundir a máscara do Forjado,
// o aro nasal do Minotauro ou os chifres do Infernal com um capacete.
function headpiece(id: number, roughness: number) {
  switch (id) {
    case 2: case 3: case 4: case 5: case 20: return roughness === 103 || roughness === 85;
    case 6: case 7: case 10: case 13: case 15: case 16:
    case 19: case 26: case 27: return roughness === 211;
    case 8: case 14: case 18: case 22: case 25: case 29: case 30: return roughness === 85;
    default: return false;
  }
}

/** A gola e o alto da capa dependem de mais de uma junta. Desmontar por
 * componente conectado conserva a costura inteira mesmo nas animações. */
function partition(g: THREE.BufferGeometry, id: number) {
  const hit = partitions.get(g);
  if (hit) return hit;
  const bones = g.attributes.skinIndex.array;
  const surface = g.attributes.hdSurface.array;
  const tris = g.index!.array;
  const n = bones.length / 4;
  const parent = new Uint32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const root = (i: number) => {
    while (i !== parent[i]) i = parent[i] = parent[parent[i]];
    return i;
  };
  for (let i = 0; i < tris.length; i += 3) {
    const a = root(tris[i]);
    parent[root(tris[i+1])] = a;
    parent[root(tris[i+2])] = a;
  }
  const flags = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const b = bones[4*i];
    const part = b === 3 || b === 4 || b >= 29
      ? headpiece(id, surface[3*i]) ? HAT : FACE
      : b < 19 ? BODY : b < 23 ? CAPE : b < 27 ? TAIL : WING;
    flags[root(i)] |= part;
  }
  const parts = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const f = flags[root(i)];
    if (f & CAPE) parts[i] = CAPE;
    else if (f & BODY) parts[i] = f & (FACE | HAT) ? NECK : BODY;
    else parts[i] = f & FACE ? FACE : f;
  }
  partitions.set(g, parts);
  return parts;
}

type Piece = {
  geo: THREE.BufferGeometry;
  mask: number;
  part: Uint8Array;
  id: number;
};

/** Constrói um único corpo indexado. Só os vértices efetivamente usados vão
 * para a GPU. A segunda ilha de UV (+2 em U) aponta para a textura da raça.
 * Assim até o Aviano com 12 mil vértices nas asas usa um único draw call. */
export function assembleBody(base: THREE.BufferGeometry, donor: THREE.BufferGeometry, soul: Soulful) {
  const id = classMesh(soul), raceId = raceMesh(soul);
  const preset = ROSTER[id-1];
  const different = id !== raceId;
  const replaceCape = preset.look.cape !== soul.look.cape;
  if (!different && !replaceCape) return base;

  const race = raceById(soul.race).body;
  // As peças fechadas de cabeça só servem no crânio correspondente.
  // Uma testa com galhadas, orelhas felinas ou um bico fica livre.
  const hatFits = race.horns === "none" && race.face !== "goblin" &&
    (race.face === "human" || race.face === "tusk" || race.face === "skull");
  const ownHat = hatFits && [2,3,4,5,6,7,8,10,13,14,15,16,18,19,20,25,26,27,29,30].includes(id);
  const pieces: Piece[] = [{
    geo: base, part: partition(base, id), id,
    mask: BODY | (different ? 0 : NECK) | (replaceCape ? 0 : CAPE) | (different ? (ownHat ? HAT : 0) : FACE | HAT | TAIL | WING),
  }];
  if (different) {
    // A calota dos Renascidos e o capuz do Felinar fecham a nuca.
    const intrinsic = [4,7,20,27].includes(raceId) && !ownHat;
    pieces.push({
      geo: donor, part: partition(donor, raceId), id: raceId,
      mask: NECK | FACE | WING | TAIL | (intrinsic ? HAT : 0),
    });
  }

  let count = 0, faces = 0;
  for (const {geo, part, mask} of pieces) {
    for (let i = 0; i < part.length; i++) if (part[i] & mask) count++;
    const idx = geo.index!.array;
    for (let j = 0; j < idx.length; j += 3) if (part[idx[j]] & mask) faces++;
  }
  const mesh = new THREE.BufferGeometry();
  const index = count >= 65535 ? new Uint32Array(faces*3) : new Uint16Array(faces*3);
  const attrs = Object.entries(base.attributes).map(([key, attr]) => {
    const array = new (attr.array.constructor as THREE.TypedArrayConstructor)(count * attr.itemSize);
    mesh.setAttribute(key, new THREE.BufferAttribute(array, attr.itemSize, attr.normalized));
    return { key, array, size: attr.itemSize };
  });

  const target = dimsOf(soul);
  const adapted = new Uint8Array(count);
  let first = 0, cursor = 0;
  for (const {geo, part, mask, id: sourceId} of pieces) {
    const original = ROSTER[sourceId-1];
    const source = dimsOf(original);
    const foreign = sourceId !== id;
    const remap = new Int32Array(part.length).fill(-1);
    let end = first;
    for (let j = 0; j < part.length; j++) if (part[j] & mask) remap[j] = end++;
    for (const {key, array, size} of attrs) {
      const src = geo.attributes[key].array;
      for (let j = 0; j < remap.length; j++) {
        const k = remap[j];
        if (k < 0) continue;
        for (let c = 0; c < size; c++) array[k*size+c] = src[j*size+c];
      }
    }
    const idx = geo.index!.array;
    for (let j = 0; j < idx.length; j += 3) {
      if (remap[idx[j]] < 0) continue;
      index[cursor++] = remap[idx[j]];
      index[cursor++] = remap[idx[j+1]];
      index[cursor++] = remap[idx[j+2]];
    }
    const { position, uv, normal } = mesh.attributes;
    const hip = source.thigh + source.shin + source.sole;
    const targetHip = target.thigh + target.shin + target.sole;
    for (let j = 0; j < remap.length; j++) {
      const k = remap[j];
      if (k < 0) continue;
      if (foreign) {
        uv.setX(k, uv.getX(k) + 2);
        // O atlas do pescoço inclui a barba ou o pelo da mandíbula.
        // Preservar a parte superior e ajustar apenas a base à gola.
        if (part[j] === NECK) {
          const t = 1 - THREE.MathUtils.smoothstep(position.getY(k)-hip,.41,.52);
          const neck = 1 + t*(Math.sqrt(target.bulk/source.bulk)-1);
          position.setX(k, position.getX(k)*neck);
          position.setZ(k, position.getZ(k)*neck);
        }
        // As asas e caudas articuladas começam na nova largura das costas.
        if (part[j] & (WING|TAIL)) position.setZ(k, position.getZ(k) - .1*(target.bulk - source.bulk));
      } else if (part[j] === HAT && different) {
        adapted[k] = 1;
        const scale = target.headR/source.headR;
        const crown = position.getY(k) - hip - source.headY;
        // Chapéu do goblin tem copa mais alta e aba muito larga.
        const width = Math.max(.83,scale);
        const height = Math.min(1.14,scale);
        const brim = id === 13 ? .024 : id === 4 ? -.008 : 0;
        position.setXYZ(k,position.getX(k)*width, targetHip+target.headY+crown*height + brim,position.getZ(k)*width);
        normal.setY(k,normal.getY(k)*width/height);
      }
    }
    first = end;
  }
  mesh.setIndex(new THREE.BufferAttribute(index,1));
  mesh.userData = { classModel: id, raceModel: raceId, adapted };
  return mesh;
}
