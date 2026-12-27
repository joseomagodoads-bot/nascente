import * as THREE from "three";
import { dimsOf, type Dims, type Soulful } from "./hero-body";
import { DYES } from "./looks";
import { raceById } from "./races";
import { ROSTER } from "./roster";

import { assembleBody, raceMesh } from "./hd-parts";
export { classMesh } from "./hd-parts";

// O grupo do herói já aplica altura. O esqueleto recalcula a posição
// dos ombros e quadris, então a malha deve acompanhar esses mesmos eixos.
export function fitBody(source: THREE.BufferGeometry, id: number, soul: Soulful, donor = source) {
  const preset = ROSTER[id - 1];
  const assembled = assembleBody(source, donor, soul);
  if (assembled === source && preset.look.bulk === soul.look.bulk && preset.look.frame === soul.look.frame) return source;
  const a = dimsOf(preset), b = dimsOf(soul);
  const mesh = assembled === source ? source.clone() : assembled;
  const { position, normal, skinIndex, skinWeight, uv } = mesh.attributes;
  const scale = bodyScaler(a, b);
  const adapted = mesh.userData.adapted as Uint8Array | undefined;
  delete mesh.userData.adapted;
  const arrays = [position.array, normal.array, skinIndex.array, skinWeight.array] as const;
  for (let i = 0; i < position.count; i++) {
    // O rosto já vem da raça alvo com a altura de cabeça correta.
    // Capacetes adaptados em assembleBody também já estão na junta final.
    if (uv.getX(i)>1.5 || adapted?.[i]) continue;
    scale(...arrays, i);
  }
  mesh.normalizeNormals();
  mesh.computeBoundingBox();
  mesh.computeBoundingSphere();
  return mesh;
}

export function pigments(id: number, soul?: Soulful) {
  const skin = new THREE.Vector4(1, 1, 1, 0);
  const hair = skin.clone(), eyes = skin.clone(), dye = skin.clone();
  if (soul) {
    const original = ROSTER[raceMesh(soul) - 1].look, look = soul.look;
    const race = raceById(soul.race).body;
    const pigment = (v: THREE.Vector4, hex: number, mix: number) => {
      const c = new THREE.Color(hex);
      v.set(c.r,c.g,c.b,mix);
    };
    if (look.skin !== original.skin || ROSTER[id - 1].race !== soul.race) pigment(skin,race.skins[look.skin % race.skins.length],.79);
    if (look.hairColor !== original.hairColor) pigment(hair,race.hairs[look.hairColor % race.hairs.length],.86);
    if (look.eyes !== original.eyes) pigment(eyes,race.eyes[look.eyes % race.eyes.length],.94);
    const paint = DYES[look.dye];
    if (paint?.mix) pigment(dye,paint.main,paint.mix);
  }
  return { skin, hair, eyes, dye };
}

type Numbers = { [i: number]: number };

/** Leva um vértice do corpo `a` para o corpo `b`, no lugar. A roupa da prancha
 * e as peças modeladas passam pela mesma conta, então nunca se separam. */
export function bodyScaler(a: Dims, b: Dims) {
  const depth = Math.sqrt(b.bulk / a.bulk);
  const hip = a.thigh + a.shin + a.sole;
  const targetHip = b.thigh + b.shin + b.sole;
  const legScale = b.thigh / a.thigh;
  const smooth = THREE.MathUtils.smoothstep;
  return (position: Numbers, normal: Numbers, joints: Numbers, weights: Numbers, i: number) => {
    const p = i * 3, q = i * 4;
    const bone0 = joints[q];
    const py = position[p + 1];
    const y = py - hip;
    const width = THREE.MathUtils.lerp(b.hipX / a.hipX, b.shoulderX / a.shoulderX, smooth(y, 0, a.shoulderY));
    let sx = 0, sz = 0, shift = 0;
    for (let j = 0; j < 4; j++) {
      const weight = weights[q + j];
      if (!weight) continue;
      const bone = joints[q + j];
      const arm = bone >= 5 && bone <= 12;
      const leg = bone >= 13 && bone <= 18;
      const face = bone === 3 || bone === 4 || bone >= 29;
      const extremity = (arm && (bone-5)%4 >= 2) || (leg && (bone-13)%3 === 2);
      const side = (arm ? bone <= 8 : bone <= 15) ? 1 : -1;
      const scale = face || extremity ? 1 : depth;
      if (arm || leg) {
        const old = arm ? a.shoulderX : a.hipX;
        const current = arm ? b.shoulderX : b.hipX;
        shift += weight * side * (current - old * scale);
        sx += weight * scale;
      } else {
        sx += weight * (face ? 1 : THREE.MathUtils.lerp(width, 1, smooth(y, .39, .51)));
      }
      sz += weight * scale;
    }
    // Estende o fêmur e a canela, mantendo a sola e o pivô do pé.
    // Mãos, dedos e mangas não podem encolher com a perna.
    const armed = bone0 >= 5 && bone0 <= 12;
    const before = Math.min(hip, Math.max(a.sole, py));
    const stretch = armed ? targetHip - hip : (before-a.sole)*(legScale-1);
    position[p + 1] = py + stretch;
    if (py > a.sole && py < hip && !armed) normal[p + 1] /= legScale;
    position[p] = position[p]*sx + shift;
    position[p + 2] *= sz;
    normal[p] /= sx;
    normal[p + 2] /= sz;
  };
}
