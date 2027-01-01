import * as THREE from "three";
import { MONSTERS } from "./bestiary";
import { MONSTERS as encounters } from "./hunts/rules";
import { makeMonster } from "./monster-kit";
import { poseCorrupted } from "./corrupted-bodies";
import { poseMonster } from "./monster-pose";
import { ELEMENTS } from "./moves";

// Os encontros regionais têm modelos próprios. A Celestial já está na galeria HD.
export const mobList = Object.values(MONSTERS)
  .filter(({ kind }) => kind !== "celestial" && !Object.hasOwn(encounters, kind))
  .map(({ kind, name }) => ({ kind, name }));

export function createMobPreview(kind: string) {
  if (!mobList.some((item) => item.kind === kind)) {
    throw new Error("Criatura desconhecida na galeria: " + kind);
  }
  const def = MONSTERS[kind];
  const rig = makeMonster(kind, def.look);
  rig.near(true);
  rig.group.remove(...rig.crest, rig.aura);
  rig.group.scale.setScalar(def.scale);

  // O arraste do visitante e o giro do golpe usam eixos independentes.
  const group = new THREE.Group();
  group.name = "Nascente:" + kind;
  group.add(rig.group);
  let elapsed = 0;
  let attack = 0;
  let previous = 0;
  let disposed = false;

  function animate(dt: number, progress: number | null) {
    if (disposed) return;
    elapsed += dt;
    const u = progress ?? 0;
    // Amostrar poses com dt=0 para a câmera não consome o primeiro ataque.
    if (dt > 0) {
      if (previous > 0.5 && previous > u) attack = (attack + 1) % def.hits.length;
      previous = u;
    }
    const snap = THREE.MathUtils.smoothstep(u, 0.395, 0.47);
    const wind = THREE.MathUtils.smoothstep(u, 0, 0.32) * (1 - snap);
    const hit = snap * (1 - THREE.MathUtils.smoothstep(u, 0.64, 1));
    rig.group.rotation.set(0, 0, 0);
    rig.group.position.y = floor + (def.fly ? Math.sin(1.7 * elapsed) * 0.075 : 0);
    poseMonster(rig, {
      t: elapsed,
      dt,
      id: 0,
      phase: elapsed * 2,
      speed: 0,
      flying: (def.fly ?? 0) > 0.45,
      alert: progress !== null,
      anim: progress === null ? null : def.hits[attack],
      wind,
      hit,
      since: Math.max(0, u - 0.47) * 1.3,
      hurt: 0,
      daze: 0,
      dead: 0,
      asleep: 0,
    });
    if (def.look.a === "saltador" || def.look.a === "mimico") {
      const action = def.look.a === "mimico" ? "strike" : u < .55 ? "jump" : "fuse";
      poseCorrupted(rig, progress === null ? "idle" : action, action === "jump" ? u/.55 : action === "fuse" ? (u-.55)/.45 : u, elapsed);
    }
    rig.solid.emissive.set(ELEMENTS[def.el].color).multiplyScalar(wind * 0.1);
    rig.glow.color.copy(rig.glowColor).multiplyScalar(1 + wind * 0.9 + Math.sin(elapsed * 3) * 0.1);
  }

  // Medir a malha já articulada. As posições originais estão no espaço de cada osso.
  let floor = 0;
  animate(0, null);
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group, true);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  floor = -box.min.y;
  rig.group.position.set(-center.x, floor, -center.z);
  group.updateMatrixWorld(true);

  return {
    group,
    height: size.y,
    width: size.x,
    depth: size.z,
    animate,
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      rig.dispose();
    },
  };
}
