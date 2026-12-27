import * as THREE from "three";
import type { Dims } from "./hero-body";

// A geometria HD pode estar na seleção, no mundo e na sombra do Ninja ao
// mesmo tempo. Cada instância tem seu próprio metal, nunca altere a textura.
type Finish = ReturnType<typeof makeFinish>;
const fittings = new WeakMap<THREE.Material, Finish>();

function makeFinish() {
  return {
    elmo: new THREE.Vector4(0, 0, 0, 0),
    peitoral: new THREE.Vector4(0, 0, 0, 0),
    grevas: new THREE.Vector4(0, 0, 0, 0),
    botas: new THREE.Vector4(0, 0, 0, 0),
  };
}

export function prepareFinish(material: THREE.Material, dims?: Dims) {
  const finish = makeFinish();
  if (dims) fittings.set(material, finish);
  const hip = dims ? dims.thigh + dims.shin + dims.sole : 0;
  return {
    hdHelm: { value: finish.elmo },
    hdBreast: { value: finish.peitoral },
    hdGreaves: { value: finish.grevas },
    hdBoots: { value: finish.botas },
    hdFit: { value: new THREE.Vector3(hip, dims ? dims.sole + dims.shin : 0, dims ? hip + dims.headY : 0) },
  };
}

export function setFinish(body: THREE.SkinnedMesh, tint?: (slot: keyof Finish) => number) {
  const finish = !Array.isArray(body.material) && fittings.get(body.material);
  if (!finish) return false;
  for (const slot of Object.keys(finish) as (keyof Finish)[]) {
    const color = tint?.(slot) || 0;
    const { r, g, b } = new THREE.Color(color);
    finish[slot].set(r, g, b, color ? 1 : 0);
  }
  return true;
}

// As peças já esculpidas na roupa acompanham os ossos do personagem. Os
// limites são medidos na pose original, antes de qualquer golpe ou rotação.
// Nunca tingir olhos, pele, cabelo, penas, asas, capas ou a arma.
export const finishVertex = `
  vArmor = vec4(0.);
  #ifdef USE_SKINNING
    float joint = skinIndex.x;
    float height = position.y;
    if (hdSurface.z < .08 && hdSurface.x > .25) {
      if (joint == 3. && height > hdFit.z + .103) {
        vArmor = hdHelm;
      } else if ((joint == 2. && height > hdFit.x + .165 && height < hdFit.z - .025 && position.z > -.155)
          || ((joint == 5. || joint == 9.) && height > hdFit.x + .283)) {
        vArmor = hdBreast;
      } else if ((joint == 14. || joint == 15. || joint == 17. || joint == 18.)
          && height < hdFit.y + .066) {
        vArmor = height < mix(.06,hdFit.y,.40) ? hdBoots : hdGreaves;
      }
    }
  #endif
`;
