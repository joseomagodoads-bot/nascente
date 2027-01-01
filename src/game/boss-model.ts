import { esculturas } from "./esculturas";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { gunzipSync } from "three/addons/libs/fflate.module.js";
import { bossEffects } from "./boss-effects";
import { readBytes } from "./bytes";
import { BOSS_BY_KIND } from "./bestiary";
import { MONSTERS } from "./hunts/rules";

// Altura local das antigas caixas de combate. A escala externa, o alcance
// das armas e a altura dos projéteis continuam a cargo do motor.
const files: [string, string, number][] = [
  ["bossFloresta", "01_Carvorn", 2.55],
  ["bossPantano", "02_Mae_Sorva", 2.4],
  ["bossDeserto", "03_Serkhet-Am", 1.6],
  ["bossGelo", "04_Hroldar", 2.03],
  ["bossTrevas", "05_Malakar", 2.03],
  ["bossSagrado", "06_Seraphel", 2.03],
  ["bossSagrado", "06B_Seraphel_Veu", 2.03],
  ["bossVulcao", "07_Ignarok", 2.05],
  ["secretoDragao", "08_Vharoth", 2.05],
  ["secretoDemonio", "09_Azhgorath", 2.25],
  ["secretoGelo", "10_Ysmir", 2.5],
  ["galhardo", "11_Galhardo", 1.666],
  ["avo", "12_Avo_do_Brejo", 1.006],
  ["oleiro", "13_O_Oleiro_Cego", 1.82],
  ["viuvaLago", "14_A_Viuva_do_Lago", 1.82],
  ["colecionador", "15_O_Colecionador_de_Passos", 1.816],
  ["sacristao", "16_Sacristao_de_Marmore", 1.858],
  ["fornalha", "17_Fornalha", 2.033],
];
const urls =
  typeof window === "undefined"
    ? {}
    : import.meta.glob<string>("./bosses/*.glb.gz", {
        query: "?url",
        import: "default",
        eager: true,
      });
const sacred = "bossSagrado";
export const bossList = files.map(([kind, file, height]) => {
  const boss = BOSS_BY_KIND[kind];
  const veil = file === "06B_Seraphel_Veu";
  const name = boss?.name ?? MONSTERS[kind].name.split(",")[0];
  return {
    kind,
    file,
    height,
    veil,
    name: name + (kind === sacred ? (veil ? " · Véu" : " · Máscara") : ""),
    category: boss
      ? boss.secret
        ? "Chefe secreto"
        : "Chefe de bioma"
      : "Caçada",
  };
});
type Spec = (typeof bossList)[number];
const index = new Map(bossList.filter((b) => !b.veil).map((b) => [b.kind, b]));
const veiled = bossList.find((b) => b.veil)!;
export const hasBossModel = (kind: string) => index.has(kind);
function specFor(kind: string, veil = false) {
  const spec = veil && kind === sacred ? veiled : index.get(kind);
  if (!spec) throw Error("Chefe desconhecido: " + kind);
  return spec;
}

function freeScene(scene: THREE.Object3D) {
  const textures = new Set<THREE.Texture>();
  const skeletons = new Set<THREE.Skeleton>();
  scene.traverse((node) => {
    if (!(node instanceof THREE.SkinnedMesh)) return;
    skeletons.add(node.skeleton);
    node.geometry.dispose();
    for (const v of Object.values(node.material))
      if (v instanceof THREE.Texture) textures.add(v);
    node.material.dispose();
  });
  for (const s of skeletons) s.dispose();
  for (const map of textures) {
    map.dispose();
    if (typeof ImageBitmap !== "undefined" && map.image instanceof ImageBitmap)
      map.image.close();
  }
}

async function decode(spec: Spec) {
  // O catálogo local e o jogo em arquivo único continuam funcionando sem servidor.
  // Em caso de rede instável, o GLB antigo ainda permite concluir a luta.
  const file = esculturas[spec.file];
  if (
    file &&
    typeof location !== "undefined" &&
    /^https?:$/.test(location.protocol)
  ) {
    try {
      const rsp = await fetch("/modelos/" + file, {
        signal: AbortSignal.timeout(6000),
      });
      if (!rsp.ok || rsp.headers.get("content-type")?.includes("text/html"))
        throw Error(spec.file);
      return await parseModel(spec, new Uint8Array(await rsp.arrayBuffer()));
    } catch (e) {
      console.warn("Usando o modelo alternativo de " + spec.name, e);
    }
  }
  const url = urls["./bosses/" + spec.file + ".glb.gz"];
  if (!url) throw Error("Arquivo de chefe ausente: " + spec.file);
  const data = await readBytes(url, spec.name);
  return parseModel(spec, data);
}

async function parseModel(spec: Spec, data: Uint8Array) {
  // O servidor pode já ter removido a compressão HTTP.
  const glb = data[0] === 31 && data[1] === 139 ? gunzipSync(data) : data;
  const gltf = await new GLTFLoader().parseAsync(glb.buffer as ArrayBuffer, "");
  const { scene, animations } = gltf;
  const idle = THREE.AnimationClip.findByName(animations, "Idle");
  const attack = THREE.AnimationClip.findByName(animations, "Attack");
  const box = new THREE.Box3();
  let valid = true;
  scene.traverse((node) => {
    if (!(node instanceof THREE.SkinnedMesh)) return;
    const geo = node.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    box.union(geo.boundingBox!);
    if (!node.material.map || !node.skeleton.bones.length) valid = false;
  });
  if (!valid || !idle || !attack || box.isEmpty()) {
    freeScene(scene);
    throw Error("Modelo incompleto: " + spec.name);
  }
  return { scene, idle, attack, box, spec, users: 0 };
}

type Resource = Awaited<ReturnType<typeof decode>>;
const ready = new Map<string, Resource>();
const pending = new Map<string, Promise<Resource>>();
// Conservar só os últimos corpos livres. Recursos ativos nunca são descartados.
function trim(limit = 3) {
  let free = 0;
  for (const [key, entry] of Array.from(ready).reverse()) {
    if (entry.users || ++free <= limit) continue;
    ready.delete(key);
    freeScene(entry.scene);
  }
}
export function clearBossModels() {
  pending.clear();
  trim(0);
}
function request(spec: Spec) {
  const key = spec.file;
  const cached = ready.get(key);
  if (cached) {
    ready.delete(key);
    ready.set(key, cached);
    return Promise.resolve(cached);
  }
  const existing = pending.get(key);
  if (existing) return existing;
  const task = decode(spec)
    .then((entry) => {
      if (pending.get(key) !== task) {
        freeScene(entry.scene);
        throw Error("Carregamento encerrado");
      }
      ready.set(key, entry);
      trim();
      return entry;
    })
    .finally(() => {
      if (pending.get(key) === task) pending.delete(key);
    });
  pending.set(key, task);
  return task;
}

export function bossReady(kind: string) {
  return (
    ready.has(specFor(kind).file) && (kind !== sacred || ready.has(veiled.file))
  );
}

export async function prepareBoss(kind: string) {
  if (!hasBossModel(kind)) return;
  await Promise.all(
    kind === sacred
      ? [request(specFor(kind)), request(veiled)]
      : [request(specFor(kind))],
  );
}

// O pico do golpe gravado no GLB fica a 47% do clipe. Prendê-lo ao impacto
// anunciado preserva a janela de esquiva mesmo se o chefe mudar de velocidade.
export function strikeTime(
  t: number,
  start: number,
  impact: number,
  end: number,
) {
  const progress =
    t < impact
      ? (0.47 * (t - start)) / Math.max(0.001, impact - start)
      : 0.47 + (0.53 * (t - impact)) / Math.max(0.001, end - impact);
  return THREE.MathUtils.clamp(progress, 0, 1);
}

export type BossActor = ReturnType<typeof instance>;
export async function loadBoss(kind: string, veil = false) {
  return instance(await request(specFor(kind, veil)));
}
export function acquireBoss(kind: string, veil = false) {
  const entry = ready.get(specFor(kind, veil).file);
  if (!entry) throw Error("Chefe ainda não preparado: " + kind);
  return instance(entry);
}

// Cada luta e a galeria têm ossos, mixer e materiais próprios. As malhas,
// mapas e clipes são imutáveis e podem ser compartilhados.
function instance(resource: Resource) {
  const { spec, box } = resource;
  const body = clone(resource.scene);
  const group = new THREE.Group();
  group.name = "Nascente:" + spec.kind + (spec.veil ? ":veu" : "");
  const size = box.getSize(new THREE.Vector3());
  const scale = spec.height / size.y;
  const center = box.getCenter(new THREE.Vector3());
  body.scale.setScalar(scale);
  // Em combate, a origem anatômica fica nos pés, não no meio da cauda.
  body.position.y = -box.min.y * scale;
  group.add(body);
  const meshes: THREE.SkinnedMesh<
    THREE.BufferGeometry,
    THREE.MeshStandardMaterial
  >[] = [];
  const skeletons = new Set<THREE.Skeleton>();
  const base: THREE.Color[] = [];
  const legs: { bone: THREE.Bone; side: number; rest: THREE.Quaternion }[] = [];
  body.traverse((node) => {
    if (node instanceof THREE.Bone) {
      const side = gait(node.name);
      if (side) legs.push({ bone: node, side, rest: node.quaternion.clone() });
    }
    if (!(node instanceof THREE.SkinnedMesh)) return;
    node.material = node.material.clone();
    node.castShadow = node.receiveShadow = true;
    node.frustumCulled = false; // A horda já recorta o grupo inteiro.
    node.material.shadowSide = THREE.FrontSide;
    meshes.push(node);
    skeletons.add(node.skeleton);
    base.push(node.material.emissive.clone());
  });
  const effects = bossEffects(body, spec.kind, spec.veil, meshes);
  const mixer = new THREE.AnimationMixer(body);
  const idle = mixer.clipAction(resource.idle).play();
  const strike = mixer
    .clipAction(resource.attack)
    .setLoop(THREE.LoopOnce, 1)
    .play();
  strike.paused = true;
  strike.clampWhenFinished = true;
  strike.weight = 0;
  resource.users++;
  let disposed = false,
    stride = 0,
    clock = 0;
  const black = new THREE.Color(0);
  return {
    group,
    effectsVisible: effects.visibility,
    mouthWorld: effects.mouthWorld,
    height: spec.height,
    width: (size.x + 2 * Math.abs(center.x)) * scale,
    depth: (size.z + 2 * Math.abs(center.z)) * scale,
    animate(dt: number, progress: number | null, speed = 0) {
      if (disposed) return;
      const u = progress ?? 0;
      strike.time = u * resource.attack.duration;
      strike.weight = Math.min(1, u * 9, (1 - u) * 9);
      idle.weight = 1 - strike.weight;
      // Não acumular o passo na pose gravada, inclusive se o mixer estiver parado.
      for (const leg of legs) leg.bone.quaternion.copy(leg.rest);
      mixer.update(dt);
      stride += (Math.min(1, speed / 2.4) - stride) * (1 - Math.exp(-dt * 12));
      clock += dt * (6.4 + Math.min(6, speed));
      const step = Math.sin(clock) * stride;
      for (const leg of legs) {
        leg.rest.copy(leg.bone.quaternion);
        leg.bone.rotateX(step * leg.side * 0.36 * (1 - strike.weight));
      }
      effects.animate(dt, progress);
      body.position.y =
        -box.min.y * scale + Math.abs(step) * spec.height * 0.018;
    },
    light(tint: THREE.Color = black, intensity = 1) {
      for (let i = 0; i < meshes.length; i++)
        meshes[i].material.emissive
          .copy(base[i])
          .multiplyScalar(intensity)
          .add(tint);
    },
    surfaces(fn: (m: THREE.MeshStandardMaterial) => void) {
      for (const mesh of meshes) fn(mesh.material);
    },
    shade(on: boolean) {
      for (const mesh of meshes) mesh.castShadow = on;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      effects.dispose();
      mixer.stopAllAction();
      mixer.uncacheRoot(body);
      for (const mesh of meshes) mesh.material.dispose();
      for (const skeleton of skeletons) skeleton.dispose();
      resource.users--;
      trim();
    },
  };
}

function gait(name: string) {
  if (/^(CoxaD|Escapula1|Anca-1|hip_L|shoulder_R)$/.test(name)) return 1;
  if (/^(CoxaE|Escapula-1|Anca1|hip_R|shoulder_L)$/.test(name)) return -1;
  const leg = /^(Pata|Anca)(-?1)_(-?\d)$/.exec(name);
  if (!leg) return 0;
  return (
    Number(leg[2]) *
    (leg[1] === "Anca" ? Number(leg[3]) : leg[3] === "1" ? -1 : 1)
  );
}
