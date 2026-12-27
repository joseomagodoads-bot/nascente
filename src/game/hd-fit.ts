import * as THREE from "three";
import { dimsOf, type Soulful } from "./hero-body";
import { DYES } from "./looks";
import { raceById } from "./races";
import { ROSTER } from "./roster";

// Só a troca de elementos esculpidos ou de raça precisa do editor livre.
// Tinta, porte e cores não mudam a identidade da malha.
const sculpted = ["hair", "beard", "mark", "head", "cape"] as const;

export function classMesh(soul: Soulful) {
  return ROSTER.findIndex(p =>
    p.cls === soul.cls && p.race === soul.race &&
    sculpted.every(k => p.look[k] === soul.look[k])) + 1;
}

// O grupo do herói já aplica altura. O esqueleto recalcula a posição
// dos ombros e quadris, então a malha deve acompanhar esses mesmos eixos.
export function fitBody(source: THREE.BufferGeometry, id: number, soul: Soulful) {
  const preset = ROSTER[id - 1];
  if (preset.look.bulk === soul.look.bulk && preset.look.frame === soul.look.frame) return source;
  const a = dimsOf(preset), b = dimsOf(soul);
  const mesh = source.clone();
  const { position, normal, skinIndex, skinWeight } = mesh.attributes;
  const depth = Math.sqrt(b.bulk / a.bulk);
  const hip = a.thigh + a.shin + a.sole;
  const smooth = THREE.MathUtils.smoothstep;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) - hip;
    const width = THREE.MathUtils.lerp(b.hipX / a.hipX, b.shoulderX / a.shoulderX, smooth(y, 0, a.shoulderY));
    let sx = 0, sz = 0, shift = 0;
    for (let j = 0; j < 4; j++) {
      const weight = skinWeight.getComponent(i, j);
      if (!weight) continue;
      const bone = skinIndex.getComponent(i, j);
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
    position.setX(i, position.getX(i)*sx + shift);
    position.setZ(i, position.getZ(i)*sz);
    normal.setX(i, normal.getX(i)/sx);
    normal.setZ(i, normal.getZ(i)/sz);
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
    const original = ROSTER[id - 1].look, look = soul.look;
    const race = raceById(soul.race).body;
    const pigment = (v: THREE.Vector4, hex: number, mix: number) => {
      const c = new THREE.Color(hex);
      v.set(c.r,c.g,c.b,mix);
    };
    if (look.skin !== original.skin) pigment(skin,race.skins[look.skin],.76);
    if (look.hairColor !== original.hairColor) pigment(hair,race.hairs[look.hairColor],.86);
    if (look.eyes !== original.eyes) pigment(eyes,race.eyes[look.eyes],.94);
    const paint = DYES[look.dye];
    if (paint?.mix) pigment(dye,paint.main,paint.mix);
  }
  return { skin, hair, eyes, dye };
}
