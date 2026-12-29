import * as THREE from "three";
import { DEFS, M, PLACED, TINT_LAYERS } from "@/game/blocks";
import { BLOCKS } from "@/game/content";
import { itemDef, type ItemId } from "@/game/gear";
import type { GroundItems } from "@/game/ground-drops";

const LIMIT = 256;
const blockById = new Map<ItemId, number>(BLOCKS.map((b, i) => [`b:${b.id}`, PLACED[i]]));
const lawn = [0.34, 0.65, 0.18] as const;

function batch<G extends THREE.BufferGeometry, T extends THREE.Material>(geo: G, material: T) {
  const mesh = new THREE.InstancedMesh(geo, material, LIMIT);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}

/** A textura é a do terreno, inclusive quando o atlas de alta resolução fica pronto.
 * O índice da camada muda com a face de cada cubo, sem criar materiais por item. */
function blocks(atlas: { value: THREE.DataArrayTexture }) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const attr = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * 3), 3);
  geo.setAttribute("aLayers", attr.setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.MeshLambertMaterial({ emissive: 0x10100e });
  mat.customProgramCacheKey = () => "itens-blocos";
  mat.onBeforeCompile = shader => {
    shader.uniforms.uBlocks = atlas;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 aLayers; varying vec3 vTile;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vTile = vec3(uv, normal.y > 0.5 ? aLayers.x : normal.y < -0.5 ? aLayers.z : aLayers.y);`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform highp sampler2DArray uBlocks; varying vec3 vTile;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec4 tile = texture(uBlocks, vTile);
        if (${TINT_LAYERS.map(layer => `vTile.z == ${layer}.0`).join(" || ")})
          diffuseColor.rgb = mix(vec3(1.), diffuseColor.rgb, tile.a);
        vec2 edge = min(vTile.xy, 1.0 - vTile.xy);
        float border = 1.0 - smoothstep(0.0,0.065,min(edge.x, edge.y));
        diffuseColor.rgb *= tile.rgb * (1.18 - 0.28 * border);
        diffuseColor.rgb += 0.045 * border;`);
  };
  return batch(geo, mat);
}

function contact() {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x100c06, transparent: true, opacity: 0.46, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  mat.onBeforeCompile = shader => {
    shader.vertexShader = "varying vec2 vSpot;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = uv - 0.5;");
    shader.fragmentShader = "varying vec2 vSpot;\n" + shader.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.a *= 1.0 - smoothstep(0.06, 0.25, dot(vSpot, vSpot));");
  };
  return batch(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat);
}

export class GroundView {
  private readonly cubes: ReturnType<typeof blocks>;
  private readonly pieces = batch(new THREE.DodecahedronGeometry(0.52),
    new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.14, flatShading: true }));
  private readonly spots = contact();
  private readonly pose = new THREE.Object3D();
  private readonly tint = new THREE.Color();
  private readonly origin = new THREE.Vector3(Infinity, Infinity, Infinity);
  private revision = -1;

  constructor(scene: THREE.Scene, atlas: { value: THREE.DataArrayTexture }) {
    this.cubes = blocks(atlas);
    this.cubes.castShadow = this.pieces.castShadow = true;
    this.cubes.receiveShadow = this.pieces.receiveShadow = true;
    scene.add(this.cubes, this.pieces, this.spots);
  }

  draw(items: GroundItems, eye: { x: number; y: number; z: number }) {
    const { cubes, pieces, spots, pose, tint, origin } = this;
    // Pilhas paradas reaproveitam as matrizes e as cores já enviadas à GPU.
    if (items.revision === this.revision && (!items.nearby.length ||
        (Math.abs(eye.x - origin.x) < 1 && Math.abs(eye.y - origin.y) < 1 && Math.abs(eye.z - origin.z) < 1))) return;
    this.revision = items.revision;
    origin.set(eye.x, eye.y, eye.z);
    cubes.count = pieces.count = spots.count = 0;
    const layers = cubes.geometry.getAttribute("aLayers");
    // Se a área estiver cheia, dê preferência às peças ao alcance do jogador.
    const nearby = items.nearby.length > LIMIT
      ? items.nearby.slice().sort((a, b) => origin.distanceToSquared(a) - origin.distanceToSquared(b))
      : items.nearby;
    for (const d of nearby) {
      if (items.hidden(d) || (d.x-eye.x)**2 + (d.y-eye.y)**2 + (d.z-eye.z)**2 > 26**2) continue;
      const material = blockById.get(d.id);
      const def = material && material !== M.SEED ? DEFS[material] : undefined;
      const mesh = def ? cubes : pieces;
      if (mesh.count >= LIMIT) continue;
      const seed = material === M.SEED;
      const height = def ? 0.36 : seed ? 0.15 : 0.28;
      pose.position.set(d.x, d.y + height / 2, d.z);
      pose.scale.set(def ? 0.36 : 0.32, height, seed ? 0.2 : 0.36);
      pose.rotation.set(d.vy === undefined ? 0 : Math.min(0.7, Math.abs(d.vy) * 0.12), d.yaw, 0);
      pose.updateMatrix();
      mesh.setMatrixAt(mesh.count, pose.matrix);
      if (def) {
        layers.setXYZ(mesh.count, def.top, def.side, def.bottom);
        const c = def.tint === "biome" ? lawn : def.tint;
        tint.setRGB(c[0], c[1], c[2]);
      } else tint.setHex(itemDef(d.id).color).multiplyScalar(1.35);
      mesh.setColorAt(mesh.count++, tint);
      if (d.vy === undefined && spots.count < LIMIT) {
        pose.position.y = d.y + 0.004;
        pose.scale.setScalar(def ? 0.68 : 0.51);
        pose.updateMatrix();
        spots.setMatrixAt(spots.count++, pose.matrix);
      }
    }
    if (cubes.count) layers.needsUpdate = true;
    for (const mesh of [cubes, pieces, spots]) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    for (const mesh of [this.cubes, this.pieces, this.spots]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
  }
}
