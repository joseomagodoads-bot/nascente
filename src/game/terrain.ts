import * as THREE from "three";
import type { SkyUniforms } from "@/game/atmosphere";
import { makeBlockTextures, makeNoiseTexture, makeSprites, type BlockTextures } from "@/game/textures";
import { TILE, meshChunk, meshFar, meshSites, type Mesh } from "@/game/mesher";
import { SITES } from "@/game/structures";
import { CAVE_TOP, CHUNK, CHUNKS, WATER, WORLD, type World } from "@/game/world";

const TILES = WORLD / TILE;
/** Lado do retrato do mapa: um ponto a cada 4 blocos. */
export const SURVEY = 256;

type Detail = { near: number; far: number };
export const DETAIL: Detail[] = [
  { near: 5, far: 336 },
  { near: 4, far: 300 },
  { near: 3, far: 240 },
];

/** Textura em matriz, relevo, luz de lâmpada, brilho e sombra de nuvem. */
const VERT_HEAD = `
attribute vec4 aExt; attribute vec4 aCol;
varying vec3 vWp; varying vec3 vWn; varying vec3 vLamp; varying vec4 vTint; flat varying float vLayer;`;
const FRAG_HEAD = `
uniform highp sampler2DArray uAlbedo; uniform highp sampler2DArray uRelief; uniform sampler2D uNoise;
uniform vec3 uSunDir; uniform vec3 uSunGlow; uniform vec3 uLow; uniform float uTime; uniform float uLamp; uniform float uCover; uniform vec3 uHero;
varying vec3 vWp; varying vec3 vWn; varying vec3 vLamp; varying vec4 vTint; flat varying float vLayer;`;

const FOG = `
#ifdef USE_FOG
  vec3 seeDir = normalize(vWp - cameraPosition);
  float seeSun = pow(max(0.0, dot(seeDir, uSunDir)), 6.0);
  float haze = clamp((vFogDepth - fogNear) / (fogFar - fogNear), 0.0, 1.4);
  float fogFactor = 1.0 - exp(-haze * haze * 2.6);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, linearToOutputTexel(vec4(uSunGlow, 1.0)).rgb, seeSun * 0.5), min(1.0, fogFactor));
#endif`;

/** Entre a câmera e o herói, árvore vira pontilhado em vez de tapar a luta. */
const DITHER = `
{
  vec3 v = -vViewPosition;
  float depth = v.z / min(-0.01, uHero.z);
  float off = length(v.xy - uHero.xy * depth) / max(0.2, depth);
  float open = (1.0 - smoothstep(0.9, 1.7, off)) * (1.0 - smoothstep(0.72, 0.9, depth));
  open = max(open, 1.0 - smoothstep(0.6, 1.4, -v.z));
  ivec2 g = ivec2(mod(gl_FragCoord.xy, 4.0));
  int bx = g.x ^ g.y;
  float grain = (float(((bx & 1) << 3) | ((g.y & 1) << 2) | (bx & 2) | ((g.y & 2) >> 1)) + 0.5) / 16.0;
  if (open * 0.94 > grain) discard;
}`;

const CLOUD_SHADE = `
  float cloudN = texture2D(uNoise, (vWp.xz + uSunDir.xz * (130.0 - vWp.y)) * 0.0021 + uTime * vec2(0.0016, 0.0007)).r;
  float cloudShade = 1.0 - smoothstep(0.62 - uCover * 0.3, 0.8 - uCover * 0.3, cloudN) * 0.62;
  reflectedLight.directDiffuse *= cloudShade;`;

/** Desenha o mundo: pedaços detalhados por perto e relevo simplificado até o horizonte. */
export class Terrain {
  readonly noise = makeNoiseTexture();
  /** Mapa do mundo pintado aos poucos: cor e altura. */
  readonly map: HTMLCanvasElement;
  mapReady = false;
  level = 0;
  private readonly tex: BlockTextures;
  private readonly sprites = makeSprites();
  private readonly group = new THREE.Group();
  private readonly solid: THREE.Material;
  private readonly tree: THREE.Material;
  private readonly leaves: THREE.Material;
  private readonly grass: THREE.Material;
  private readonly far: THREE.Material;
  private readonly waterMat: THREE.ShaderMaterial;
  private readonly water: THREE.Mesh;
  private readonly beam: THREE.Mesh;
  private readonly near = new Map<number, THREE.Mesh[]>();
  /** Malhas do subsolo, feitas só quando o herói desce ou chega perto de uma boca. */
  private readonly caves = new Map<number, THREE.Mesh[]>();
  private wantCave: number[] = [];
  private under = false;
  private readonly sites = new THREE.Group();
  private readonly tiles = new Map<number, THREE.Mesh | null>();
  private readonly dirty = new Set<number>();
  private readonly loaded: THREE.DataTexture;
  private readonly depth: THREE.DataTexture;
  private readonly heights = new Uint8Array(SURVEY * SURVEY);
  private row = 0;
  /** Milissegundos por quadro para montar o mundo, e o que já foi gasto adiantado. */
  allowance = 3;
  private debt = 0;
  private want: number[] = [];
  private wantFar: number[] = [];
  private at = "";

  constructor(
    private readonly world: World,
    private readonly scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    sky: SkyUniforms,
    hero: { value: THREE.Vector3 },
  ) {
    this.tex = makeBlockTextures(Math.min(4, renderer.capabilities.getMaxAnisotropy()));
    sky.uNoise.value = this.noise;
    this.loaded = new THREE.DataTexture(new Uint8Array(CHUNKS * CHUNKS), CHUNKS, CHUNKS, THREE.RedFormat);
    this.loaded.needsUpdate = true;
    this.depth = new THREE.DataTexture(new Uint8Array(SURVEY * SURVEY).fill(255), SURVEY, SURVEY, THREE.RedFormat);
    // Poço de caverna é seco desde o primeiro quadro, antes de o mapa ficar pronto.
    const dry = this.depth.image.data as Uint8Array;
    for (const m of world.entrances()) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) dry[(m.x >> 2) + dx + ((m.z >> 2) + dz) * SURVEY] = 0;
    this.depth.magFilter = this.depth.minFilter = THREE.LinearFilter;
    this.depth.needsUpdate = true;
    this.map = document.createElement("canvas");
    this.map.width = this.map.height = SURVEY;

    const shared = { ...sky, uAlbedo: { value: this.tex.albedo }, uRelief: { value: this.tex.relief }, uSprites: { value: this.sprites }, uHero: hero, uLoaded: { value: this.loaded } };
    this.solid = blockMaterial(shared, false, false);
    this.tree = blockMaterial(shared, true, false);
    this.far = blockMaterial(shared, false, true);
    this.leaves = spriteMaterial(shared, true);
    this.grass = spriteMaterial(shared, false);
    this.waterMat = waterMaterial(sky, this.depth);
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 28, 28).rotateX(-Math.PI / 2), this.waterMat);
    this.water.frustumCulled = false;
    this.water.renderOrder = 8;

    const holy = SITES[2];
    this.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 1.4, 240, 14, 1, true),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: sky.uTime },
        vertexShader: "varying vec2 vU; varying float vF; void main() { vU = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vF = abs(normalize(normalMatrix * normal).z); gl_Position = projectionMatrix * p; }",
        fragmentShader: "varying vec2 vU; varying float vF; uniform float uTime; void main() { float a = pow(1.0 - vU.y, 1.6) * vF * vF * (0.3 + 0.08 * sin(uTime * 1.3 + vU.y * 30.0)); gl_FragColor = vec4(vec3(1.0, 0.86, 0.52) * a, 1.0); }",
      }),
    );
    this.beam.position.set(holy.x + 0.5, holy.y + 64 + 120, holy.z + 0.5);
    this.beam.renderOrder = 9;

    scene.add(this.group, this.water, this.beam);
    meshSites(world).forEach((m) => {
      if (m) this.sites.add(this.mesh(m, this.far, false));
    });
    this.group.add(this.sites);
  }

  private mesh(m: Mesh, mat: THREE.Material, casts: boolean) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(m.pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(m.nrm, 4, true));
    // O mesmo buffer: o quarto byte da normal é a altura da folha.
    if (mat === this.grass) g.setAttribute("aTall", g.getAttribute("normal"));
    g.setAttribute("aCol", new THREE.BufferAttribute(m.col, 4, true));
    g.setAttribute("aExt", new THREE.BufferAttribute(m.ext, 4, true));
    g.setIndex(new THREE.BufferAttribute(m.idx, 1));
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = casts;
    mesh.receiveShadow = mat !== this.far;
    mesh.matrixAutoUpdate = false;
    return mesh;
  }

  /** O jogador cavou ou ergueu em (x, z). */
  touch(x: number, z: number) {
    const cx = x >> 4;
    const cz = z >> 4;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const edge = (dx < 0 ? (x & 15) === 0 : dx > 0 ? (x & 15) === 15 : true) && (dz < 0 ? (z & 15) === 0 : dz > 0 ? (z & 15) === 15 : true);
      const id = cx + dx + (cz + dz) * CHUNKS;
      if (edge && this.near.has(id)) this.dirty.add(id);
    }
  }

  /** Prepara o que cerca o jogador antes do primeiro quadro. */
  warm(x: number, z: number, y = 99) {
    this.planCaves(x, y, z);
    for (const id of this.wantCave.splice(0)) this.buildCave(id);
    this.plan(x, z);
    for (const id of this.want.filter((i) => span(i, x, z) < 30)) this.build(id);
    this.want = this.want.filter((i) => !this.near.has(i));
    this.budget(x, z, 60);
  }

  update(x: number, z: number, camera: THREE.Vector3, y = 99) {
    this.plan(x, z);
    this.planCaves(x, y, z);
    // Cada obra custa vários ms de uma vez: paga em prestações para o quadro não engasgar.
    this.debt = Math.max(0, this.debt - this.allowance);
    if (this.debt <= 0 || this.dirty.size) {
      const from = performance.now();
      this.budget(x, z, this.allowance);
      this.debt += performance.now() - from;
    }
    this.water.position.set(Math.round(camera.x / 50) * 50, WATER - 0.14, Math.round(camera.z / 50) * 50);
  }

  private planCaves(x: number, y: number, z: number) {
    const cx = Math.floor(x / CHUNK);
    const cz = Math.floor(z / CHUNK);
    const deep = y < CAVE_TOP + 9 && this.world.groundColumn(Math.floor(x), Math.floor(z)) > y + 3;
    const reach = deep ? 4 : 2;
    this.wantCave = [];
    const mouths = deep ? [] : this.world.mouths(x, z, 50);
    if (deep || mouths.length) {
      for (let dz = -reach; dz <= reach; dz++) for (let dx = -reach; dx <= reach; dx++) {
        const a = deep ? cx + dx : Math.floor(mouths[0].x / CHUNK) + Math.sign(dx) * (Math.abs(dx) > 1 ? 1 : 0);
        const b = deep ? cz + dz : Math.floor(mouths[0].z / CHUNK) + Math.sign(dz) * (Math.abs(dz) > 1 ? 1 : 0);
        const id = a + b * CHUNKS;
        if (a >= 0 && b >= 0 && a < CHUNKS && b < CHUNKS && !this.caves.has(id) && !this.wantCave.includes(id)) this.wantCave.push(id);
      }
      this.wantCave.sort((a, b) => span(a, x, z) - span(b, x, z));
    }
    for (const id of this.caves.keys()) if (span(id, x, z) > 6.5 * CHUNK) this.dropCave(id);
    // Lá no fundo não se vê o céu: poupa o aparelho de desenhar a superfície.
    const under = this.world.caveAt(x, y, z) > 0 && y < CAVE_TOP - 6 && mouthless(this.world.mouths(x, z, 24));
    if (under === this.under) return;
    this.under = under;
    for (const o of this.group.children) if (o.userData.cave !== true) o.visible = !under;
    this.water.visible = this.beam.visible = !under;
  }

  private buildCave(id: number) {
    const c = this.world.chunk(id % CHUNKS, Math.floor(id / CHUNKS));
    if (!c) return;
    this.dropCave(id);
    const data = meshChunk(this.world, c, true);
    const parts: THREE.Mesh[] = [];
    if (data.solid) parts.push(this.mesh(data.solid, this.solid, true));
    if (data.tree) parts.push(this.mesh(data.tree, this.solid, true));
    for (const p of parts) {
      p.userData.cave = true;
      this.group.add(p);
    }
    this.caves.set(id, parts);
  }

  private dropCave(id: number) {
    for (const p of this.caves.get(id) ?? []) {
      this.group.remove(p);
      p.geometry.dispose();
    }
    this.caves.delete(id);
  }

  /** Aparelho lento enxerga menos detalhe, mas o horizonte continua lá. */
  setLevel(level: number) {
    this.level = Math.min(DETAIL.length - 1, level);
    this.at = "";
  }

  private plan(x: number, z: number) {
    const cx = Math.floor(x / CHUNK);
    const cz = Math.floor(z / CHUNK);
    const here = `${cx},${cz}`;
    if (here === this.at) return;
    this.at = here;
    const { near, far } = DETAIL[this.level];
    this.want = [];
    for (let dz = -near; dz <= near; dz++) for (let dx = -near; dx <= near; dx++) {
      const a = cx + dx;
      const b = cz + dz;
      if (a < 0 || b < 0 || a >= CHUNKS || b >= CHUNKS || Math.hypot(dx, dz) > near + 0.4) continue;
      if (!this.near.has(a + b * CHUNKS)) this.want.push(a + b * CHUNKS);
    }
    this.want.sort((a, b) => span(a, x, z) - span(b, x, z));
    for (const id of this.near.keys()) if (span(id, x, z) > (near + 1.6) * CHUNK) this.drop(id);

    this.wantFar = [];
    const keep = new Set<number>();
    for (let tz = 0; tz < TILES; tz++) for (let tx = 0; tx < TILES; tx++) {
      const d = Math.hypot((tx + 0.5) * TILE - x, (tz + 0.5) * TILE - z);
      const id = tx + tz * TILES;
      if (d < far + 80 && this.tiles.has(id)) keep.add(id);
      if (d < far + 30 && !this.tiles.has(id)) this.wantFar.push(id);
    }
    const reach = (id: number) => Math.hypot(((id % TILES) + 0.5) * TILE - x, (Math.floor(id / TILES) + 0.5) * TILE - z);
    this.wantFar.sort((a, b) => reach(a) - reach(b));
    for (const [id, m] of this.tiles) {
      if (keep.has(id)) continue;
      if (m) {
        this.group.remove(m);
        m.geometry.dispose();
      }
      this.tiles.delete(id);
    }
    this.world.forget(x, z, near + 6);
  }

  /** Trabalha até `ms` por quadro: obra do jogador, depois perto, depois horizonte. */
  private budget(x: number, z: number, ms: number) {
    const end = performance.now() + ms;
    for (const id of this.dirty) {
      this.build(id);
      if (this.caves.has(id)) this.buildCave(id);
    }
    this.dirty.clear();
    do {
      if (this.wantCave.length) {
        this.buildCave(this.wantCave.shift()!);
        continue;
      }
      const close = this.want.length && (this.wantFar.length === 0 || span(this.want[0], x, z) < 44 || this.tiles.size > 24);
      if (close) this.build(this.want.shift()!);
      else if (this.wantFar.length) this.buildFar(this.wantFar.shift()!);
      else if (!this.mapReady) this.survey();
      else return;
    } while (performance.now() < end);
  }

  private build(id: number) {
    const c = this.world.chunk(id % CHUNKS, Math.floor(id / CHUNKS));
    if (!c) return;
    this.drop(id, true);
    const data = meshChunk(this.world, c);
    const parts: THREE.Mesh[] = [];
    if (data.solid) parts.push(this.mesh(data.solid, this.solid, true));
    if (data.tree) parts.push(this.mesh(data.tree, this.tree, true));
    if (data.leaves) parts.push(this.mesh(data.leaves, this.leaves, false));
    if (data.grass) parts.push(this.mesh(data.grass, this.grass, false));
    for (const p of parts) {
      p.visible = !this.under;
      this.group.add(p);
    }
    this.near.set(id, parts);
    this.mark(id, 255);
  }

  private drop(id: number, again = false) {
    const parts = this.near.get(id);
    if (!parts) return;
    for (const p of parts) {
      this.group.remove(p);
      p.geometry.dispose();
    }
    this.near.delete(id);
    if (!again) this.mark(id, 0);
  }

  private mark(id: number, v: number) {
    const data = this.loaded.image.data as Uint8Array;
    if (data[id] === v) return;
    data[id] = v;
    this.loaded.needsUpdate = true;
  }

  private buildFar(id: number) {
    const m = meshFar(this.world, id % TILES, Math.floor(id / TILES));
    const mesh = m ? this.mesh(m, this.far, false) : null;
    if (mesh) {
      mesh.visible = !this.under;
      this.group.add(mesh);
    }
    this.tiles.set(id, mesh);
  }

  /** Pinta uma faixa do mapa e mede a profundidade da água. */
  /** Alguém abriu o mapa antes de ele ficar pronto: desenha por até `ms`. */
  rushMap(ms: number) {
    const end = performance.now() + ms;
    while (!this.mapReady && performance.now() < end) this.survey();
  }

  private survey() {
    const ctx = this.map.getContext("2d");
    if (!ctx) return;
    const img = ctx.createImageData(SURVEY, 1);
    const depth = this.depth.image.data as Uint8Array;
    const j = this.row;
    for (let i = 0; i < SURVEY; i++) {
      const x = i * 4 + 2;
      const z = j * 4 + 2;
      const { h, top } = this.world.farTop(x, z, 0);
      const k = i + j * SURVEY;
      this.heights[k] = h;
      depth[k] = Math.max(0, Math.min(255, (WATER - h) * 28 + 40));
      const slope = j ? (h - this.heights[k - SURVEY]) + (i ? h - this.heights[k - 1] : 0) : 0;
      const c = h < WATER ? [44, 132 - (WATER - h) * 3, 158 - (WATER - h) * 3] : MAP_COLOR[top] ?? greenOf(this.world.tintAt(x, z));
      const m = h < WATER ? 1 : Math.max(0.55, Math.min(1.4, 0.9 + (h - WATER) * 0.005 + slope * 0.055));
      for (let q = 0; q < 3; q++) img.data[i * 4 + q] = c[q] * m;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, j);
    this.row++;
    if (this.row < SURVEY) return;
    this.mapReady = true;
    this.depth.needsUpdate = true;
  }

  dispose() {
    for (const o of [...this.group.children, ...this.sites.children]) (o as THREE.Mesh).geometry?.dispose();
    this.scene.remove(this.group, this.water, this.beam);
    for (const m of [this.solid, this.tree, this.leaves, this.grass, this.far, this.waterMat, this.beam.material as THREE.Material]) m.dispose();
    this.water.geometry.dispose();
    this.beam.geometry.dispose();
    this.tex.dispose();
    for (const t of [this.sprites, this.noise, this.loaded, this.depth]) t.dispose();
  }
}

function mouthless(list: unknown[]) {
  return list.length === 0;
}

function span(id: number, x: number, z: number) {
  return Math.hypot(((id % CHUNKS) + 0.5) * CHUNK - x, (Math.floor(id / CHUNKS) + 0.5) * CHUNK - z);
}

function greenOf(t: number[]) {
  return t.map((v) => Math.sqrt(v * 0.75) * 255);
}

const MAP_COLOR: Record<number, number[]> = {
  2: [120, 88, 58], 3: [122, 122, 120], 4: [214, 180, 120], 5: [186, 134, 84], 6: [232, 240, 248], 7: [160, 208, 230],
  8: [74, 66, 44], 9: [58, 46, 72], 10: [48, 42, 60], 12: [222, 212, 188], 13: [78, 68, 64], 14: [58, 52, 52], 15: [240, 96, 26],
  16: [168, 138, 98], 17: [196, 160, 78],
};

type Shared = SkyUniforms & Record<string, { value: unknown }>;

function blockMaterial(u: Shared, tree: boolean, far: boolean) {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  mat.customProgramCacheKey = () => `bloco-${tree}-${far}`;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\n${VERT_HEAD}\n${far ? "uniform sampler2D uLoaded;" : ""}`)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vWp = position; vWn = normal; vTint = aCol; vLayer = floor(aExt.w * 255.0 + 0.5);
         ${far ? `vLamp = vec3(0.0);
           ivec2 own = ivec2(aExt.xy * 255.0 + 0.5);
           if (texelFetch(uLoaded, own, 0).r > 0.5) transformed = vec3(0.0, -9999.0, 0.0);` : "vLamp = aExt.rgb * 255.0 / 120.0;"}`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAG_HEAD}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${tree ? DITHER : ""}`)
      .replace(
        "#include <map_fragment>",
        `vec3 an = abs(vWn);
         vec2 buv = an.y > 0.6 ? vWp.xz : an.x > an.z ? vWp.zy : vWp.xy;
         if (vLayer == 17.0 || vLayer == 43.0) buv += vec2(uTime * 0.02, sin(uTime * 0.3 + vWp.x * 0.5) * 0.06);
         vec4 tex = texture(uAlbedo, vec3(buv, vLayer));
         vec4 rel = texture(uRelief, vec3(buv, vLayer));
         float macro = texture2D(uNoise, (vWp.xz + vWp.y * 0.7) * 0.013).g;
         vec3 tone = vTint.rgb * vTint.rgb;
         // Na lateral do capim só a franja leva a cor do bioma; a terra fica como é.
         if (vLayer == 1.0 || vLayer == 45.0 || vLayer == 46.0 || vLayer == 48.0) tone = mix(vec3(1.0), tone, tex.a);
         diffuseColor.rgb = tex.rgb * tone * (0.78 + macro * 0.44);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `vec2 bump = (rel.xy - 0.5) * 2.0 * ${far ? "0.6" : "1.0"};
         vec3 tu = an.y > 0.6 ? vec3(1.0, 0.0, 0.0) : an.x > an.z ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
         vec3 tv = an.y > 0.6 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
         vec3 wn = normalize(normalize(vWn) + tu * bump.x + tv * bump.y);
         normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `totalEmissiveRadiance += tex.rgb * tex.rgb * rel.a * 2.6 * (vLayer == 46.0 || vLayer == 48.0 ? tone : vec3(1.0)) + diffuseColor.rgb * vLamp * uLamp;`,
      )
      .replace(
        "#include <aomap_fragment>",
        `${CLOUD_SHADE}
         float occ = vTint.a;
         reflectedLight.indirectDiffuse *= occ * occ * 0.55 + occ * 0.45;
         reflectedLight.directDiffuse *= 0.35 + 0.65 * occ;
         vec3 eye = normalize(cameraPosition - vWp);
         float glint = pow(max(0.0, dot(wn, normalize(eye + uSunDir))), 48.0) * rel.b;
         reflectedLight.directDiffuse += glint * dot(reflectedLight.directDiffuse, vec3(1.6)) * uSunGlow * 2.0;
         float skyShine = pow(1.0 - max(0.0, dot(wn, eye)), 4.0) * rel.b;
         reflectedLight.indirectDiffuse += skyShine * uLow * 0.35 * occ;`,
      )
      .replace("#include <fog_fragment>", FOG);
  };
  return mat;
}

/** Folhagem recortada. Folha contra o sol deixa a luz passar. */
function spriteMaterial(u: Shared, crown: boolean) {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  mat.customProgramCacheKey = () => `folha-${crown}`;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\n${VERT_HEAD}\n${crown ? "" : "attribute vec4 aTall;"} uniform float uTime; varying vec2 vUv2;`)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vWn = normal; vTint = aCol; vLamp = vec3(0.0); vLayer = floor(aExt.w * 255.0 + 0.5); vUv2 = aExt.xy;
         float gust = sin(uTime * 1.5 + position.x * 0.45 + position.z * 0.3) + 0.45 * sin(uTime * 3.7 + position.x * 1.7 + position.z);
         transformed.x += gust * aExt.z * 0.24;
         transformed.z += gust * aExt.z * 0.14;
         ${crown ? "" : `float away = distance(position.xz, cameraPosition.xz);
           transformed.y -= (aTall.w * 127.0 / 32.0 + 0.04) * step(0.01, aTall.w) * smoothstep(34.0, 54.0, away);`}
         vWp = transformed;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAG_HEAD}\nuniform highp sampler2DArray uSprites; varying vec2 vUv2;`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${crown ? DITHER : ""}`)
      .replace(
        "#include <map_fragment>",
        `vec4 tex = texture(uSprites, vec3(vUv2, vLayer));
         float soft = 1.0 + smoothstep(8.0, 60.0, vViewPosition.z) * 1.2;
         if (tex.a * soft < 0.45) discard;
         diffuseColor.rgb = tex.rgb * vTint.rgb * vTint.rgb;`,
      )
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;")
      .replace(
        "#include <aomap_fragment>",
        `${CLOUD_SHADE}
         reflectedLight.indirectDiffuse *= vTint.a;
         vec3 toward = normalize(vWp - cameraPosition);
         float through = pow(max(0.0, dot(toward, uSunDir)), 3.0);
         reflectedLight.directDiffuse *= (0.45 + 0.55 * vTint.a) * (1.0 + through * 1.8);`,
      )
      .replace("#include <fog_fragment>", FOG);
  };
  return mat;
}

/** Água: reflexo do céu pelo ângulo, ondas, brilho do sol e margem rasa clara. */
function waterMaterial(sky: SkyUniforms, depth: THREE.DataTexture) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...sky, uDepth: { value: depth } },
    vertexShader: `varying vec3 vWp;
      #include <fog_pars_vertex>
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0); vWp = w.xyz;
        vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 vWp;
      uniform sampler2D uNoise; uniform sampler2D uDepth; uniform vec3 uSunDir; uniform vec3 uSunGlow; uniform vec3 uHigh; uniform vec3 uLow; uniform float uTime; uniform float uDay; uniform float uCover;
      #include <fog_pars_fragment>
      void main() {
        vec2 p = vWp.xz;
        float d = (texture2D(uDepth, p / ${WORLD}.0).r * 255.0 - 40.0) / 28.0;
        if (p.x < 0.0 || p.y < 0.0 || p.x > ${WORLD}.0 || p.y > ${WORLD}.0) d = 7.0;
        // Terra firme: nada de lençol d'água atravessando poço ou buraco.
        if (d < -1.3) discard;
        vec2 a = p * 0.034 + uTime * vec2(0.013, 0.009);
        vec2 b = p * 0.071 - uTime * vec2(0.011, 0.016);
        float e = 0.012;
        #define W(o) (texture2D(uNoise, a + o).g + texture2D(uNoise, b + o * 2.0).r * 0.7)
        float w0 = W(vec2(0.0));
        vec2 g = vec2(W(vec2(e, 0.0)) - w0, W(vec2(0.0, e)) - w0);
        vec3 eye = normalize(cameraPosition - vWp);
        float far = 1.0 / (1.0 + distance(cameraPosition, vWp) * 0.02);
        vec3 n = normalize(vec3(-g.x * 2.4 * far, 1.0, -g.y * 2.4 * far));
        float fres = 0.04 + 0.96 * pow(1.0 - max(0.0, dot(n, eye)), 4.6);
        vec3 r = reflect(-eye, n);
        vec3 heaven = mix(uLow, uHigh, smoothstep(0.0, 0.55, abs(r.y)));
        float cl = texture2D(uNoise, r.xz / (abs(r.y) + 0.16) * 0.09 + uTime * vec2(0.0016, 0.0007)).r;
        heaven = mix(heaven, uLow * 1.15 + uSunGlow * 0.14, smoothstep(0.6 - uCover * 0.3, 0.84 - uCover * 0.3, cl) * 0.4);
        vec3 deep = mix(vec3(0.07, 0.2, 0.19), vec3(0.012, 0.062, 0.085), smoothstep(0.5, 5.0, d)) * (0.12 + uDay * 0.88);
        vec3 c = mix(deep, heaven, fres);
        float sun = max(0.0, dot(r, uSunDir));
        c += uSunGlow * (pow(sun, 420.0) * 7.0 + pow(sun, 40.0) * 0.22);
        float foam = (1.0 - smoothstep(-0.5, 1.1, d)) * smoothstep(0.86, 1.12, w0 + sin(uTime * 0.8 + p.x * 0.2) * 0.05);
        c = mix(c, vec3(0.8, 0.86, 0.86) * (0.2 + uDay * 0.8), foam * 0.55);
        float alpha = clamp(max(fres, smoothstep(-1.2, 3.6, d) * 0.9), 0.42, 0.97);
        gl_FragColor = vec4(c, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
