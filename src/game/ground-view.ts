import * as THREE from "three";
import { doorStyle } from "@/game/masonry";
import { DEFS, M, TEX, PLACED, TINT_LAYERS } from "@/game/blocks";
import { BLOCKS } from "@/game/content";
import { itemDef, type ItemId } from "@/game/gear";
import { huntGeometry, huntRarity, glowOf, HUNT_MODEL_IDS } from "@/game/hunt-look";
import type { GroundItems } from "@/game/ground-drops";

const LIMIT = 256;
const blockById = new Map<ItemId, number>(BLOCKS.map((b, i) => [`b:${b.id}`, PLACED[i]]));
const lawn = [0.34, 0.65, 0.18] as const;
const RARITY_TINT = { comum: "#c4b49a", raro: "#7eb6e8", reliquia: "#ffca68" } as const;
const huntIds = new Set<string>(HUNT_MODEL_IDS);

function batch<G extends THREE.BufferGeometry, T extends THREE.Material>(geo: G, material: T) {
  const mesh = new THREE.InstancedMesh(geo, material, LIMIT);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}

function huntShapes() {
  const shapes: Record<string, { mesh: THREE.InstancedMesh; height: number }> = {};
  for (const id of HUNT_MODEL_IDS) {
    const geo = huntGeometry(id);
    const rarity = huntRarity(id) ?? "comum";
    const glow = glowOf(rarity);
    const translucent = id === "caca:gel" || id === "caca:seiva" || id === "caca:luz";
    const mesh = batch(geo, new THREE.MeshStandardMaterial({
      emissive: 0x000000, flatShading: true, roughness: translucent ? 0.18 : 0.46,
      metalness: id.startsWith("reliquia:") || id === "caca:cristal" || id === "caca:malha" ? 0.42 : 0.16,
      transparent: translucent, opacity: translucent ? 0.78 : 1, depthWrite: !translucent,
    }));
    shapes[id] = { mesh, height: Math.max(0.22, geo.boundingBox!.max.y) };
    mesh.userData.glow = glow.emissive;
  }
  return shapes;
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
  private readonly hunt = huntShapes();
  private readonly aura = batch(
    new THREE.RingGeometry(0.16, 0.28, 12).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }),
  );
  private readonly batches;
  private readonly spots = contact();
  private readonly pose = new THREE.Object3D();
  private readonly tint = new THREE.Color();
  private readonly origin = new THREE.Vector3(Infinity, Infinity, Infinity);
  private revision = -1;

  constructor(scene: THREE.Scene, atlas: { value: THREE.DataArrayTexture }) {
    this.cubes = blocks(atlas);
    this.batches = [this.cubes, this.pieces, ...Object.values(this.hunt).map(({ mesh }) => mesh), this.aura, this.spots];
    for (const mesh of this.batches) {
      mesh.castShadow = mesh.receiveShadow = mesh !== this.spots;
      mesh.visible = false;
      scene.add(mesh);
    }
  }

  draw(items: GroundItems, eye: { x: number; y: number; z: number }, time = 0) {
    const { cubes, pieces, spots, pose, tint, origin } = this;
    const animated = items.nearby.some((d) => huntIds.has(d.id) || d.vy !== undefined);
    // Pilhas paradas reaproveitam as matrizes e as cores já enviadas à GPU.
    if (!animated && items.revision === this.revision && (!items.nearby.length ||
        (Math.abs(eye.x - origin.x) < 1 && Math.abs(eye.y - origin.y) < 1 && Math.abs(eye.z - origin.z) < 1))) return;
    this.revision = items.revision;
    origin.set(eye.x, eye.y, eye.z);
    for (const mesh of this.batches) mesh.count = 0;
    const layers = cubes.geometry.getAttribute("aLayers");
    // Se a área estiver cheia, dê preferência às peças ao alcance do jogador.
    const nearby = items.nearby.length > LIMIT
      ? items.nearby.slice().sort((a, b) => origin.distanceToSquared(a) - origin.distanceToSquared(b))
      : items.nearby;
    // Itens de caça compartilham o limite de peças avulsas, inclusive no celular.
    let loose = 0;
    for (const d of nearby) {
      if (items.hidden(d) || (d.x-eye.x)**2 + (d.y-eye.y)**2 + (d.z-eye.z)**2 > 26**2) continue;
      const material = blockById.get(d.id);
      const def = material && material !== M.SEED ? DEFS[material] : undefined;
      if (def ? cubes.count >= LIMIT : loose >= LIMIT) continue;
      if (!def) loose++;
      const shape = huntIds.has(d.id) ? this.hunt[d.id] : undefined;
      const mesh = shape?.mesh ?? (def ? cubes : pieces);
      const seed = material === M.SEED;
      const height = shape?.height ?? (material === M.DOOR ? .54 : def ? 0.36 : seed ? 0.15 : 0.28);
      const bob = shape && d.vy === undefined ? Math.sin(time * 2.2 + d.yaw) * 0.045 : 0;
      pose.position.set(d.x, d.y + (shape ? 0.02 : height / 2) + bob, d.z);
      if (shape) pose.scale.setScalar((d.id === "caca:gel" ? 1 + Math.sin(time * 3.1 + d.yaw) * 0.06 : 1) * 1.45);
      else if (material === M.DOOR) pose.scale.set(.29, height, .065);
      else pose.scale.set(def ? 0.36 : 0.32, height, seed ? 0.2 : 0.36);
      const spin = shape ? d.yaw + time * (d.vy === undefined ? 0.7 : 2.4) : d.yaw;
      pose.rotation.set(d.vy === undefined ? 0 : Math.min(0.7, Math.abs(d.vy) * 0.12), spin, 0);
      pose.updateMatrix();
      mesh.setMatrixAt(mesh.count, pose.matrix);
      if (def) {
        const style = material === M.DOOR ? doorStyle(d.id.slice(2)) : undefined;
        const layer = style?.metal ? TEX.metal : def.side;
        layers.setXYZ(mesh.count, def.top, layer, def.bottom);
        const c = def.tint === "biome" ? lawn : def.tint;
        if (style) tint.setHex(style.color); else tint.setRGB(c[0], c[1], c[2]);
      } else tint.setHex(itemDef(d.id).color).multiplyScalar(1.35);
      mesh.setColorAt(mesh.count++, tint);
      if (shape) {
        const rarity = huntRarity(d.id) ?? "comum";
        const glow = glowOf(rarity);
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.emissive.setHex(itemDef(d.id).color);
        mat.emissiveIntensity = glow.emissive * (0.75 + 0.25 * Math.sin(time * 3 + d.yaw));
        if (this.aura.count < LIMIT) {
          pose.position.y = d.y + 0.03;
          pose.rotation.set(0, 0, 0);
          pose.scale.setScalar(glow.scale);
          pose.updateMatrix();
          this.aura.setMatrixAt(this.aura.count, pose.matrix);
          tint.set(RARITY_TINT[rarity]);
          this.aura.setColorAt(this.aura.count++, tint);
        }
      }
      if (d.vy === undefined && spots.count < LIMIT) {
        pose.position.y = d.y + 0.004;
        pose.scale.setScalar(def ? 0.68 : 0.51);
        pose.updateMatrix();
        spots.setMatrixAt(spots.count++, pose.matrix);
      }
    }
    if (cubes.count) layers.needsUpdate = true;
    for (const mesh of this.batches) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    for (const mesh of this.batches) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    }
  }
}
