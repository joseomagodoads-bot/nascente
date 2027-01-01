import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HUNT_MODEL_IDS } from "@/game/hunt-look";

const LIMIT = 256;

export function huntAsset(id: string) {
  return id.replace(":", "_");
}

export function huntIconUrl(id: string) {
  return "/caca/icones/" + huntAsset(id) + ".png";
}

export type HuntBatch = { meshes: THREE.InstancedMesh[]; height: number };

function batch(geo: THREE.BufferGeometry, material: THREE.Material | THREE.Material[]) {
  const mesh = new THREE.InstancedMesh(geo, material as THREE.Material, LIMIT);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}

function prepareMaterial(source: THREE.Material) {
  const material = source.clone();
  if (material instanceof THREE.MeshPhysicalMaterial) {
    material.thickness = material.thickness || 0.28;
    material.transparent = material.transmission > 0 || material.transparent;
    material.depthWrite = material.transmission <= 0.15;
  }
  return material;
}

/** Carrega os GLB modelados e prepara um lote instanciado por peça. */
export async function loadHuntBatches(): Promise<Record<string, HuntBatch>> {
  const loader = new GLTFLoader();
  const batches: Record<string, HuntBatch> = {};
  await Promise.all(HUNT_MODEL_IDS.map(async (id) => {
    const local=(globalThis as {nascenteLoot?:Record<string,string>}).nascenteLoot;
    const key=huntAsset(id);
    const gltf = await loader.loadAsync(local?.[key] ?? ("/caca/" + key + ".glb"));
    gltf.scene.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = [];
    gltf.scene.traverse((node) => {
      if (node instanceof THREE.Mesh) meshes.push(node);
    });
    const box = new THREE.Box3();
    const prepared = meshes.map((mesh) => {
      const geo = mesh.geometry.clone();
      geo.applyMatrix4(mesh.matrixWorld);
      geo.computeBoundingBox();
      box.union(geo.boundingBox!);
      const material = Array.isArray(mesh.material)
        ? mesh.material.map((entry) => prepareMaterial(entry))
        : prepareMaterial(mesh.material);
      return { geo, material };
    });
    const size = box.getSize(new THREE.Vector3());
    const scale = 0.46 / Math.max(size.x, size.y, size.z, 0.001);
    const center = box.getCenter(new THREE.Vector3());
    const instanced = prepared.map(({ geo, material }) => {
      geo.translate(-center.x, -box.min.y, -center.z);
      geo.scale(scale, scale, scale);
      geo.computeBoundingBox();
      return batch(geo, material);
    });
    batches[id] = { meshes: instanced, height: Math.max(0.18, size.y * scale) };
  }));
  return batches;
}
