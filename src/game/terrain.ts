import * as THREE from "three";
import { looseTriangles, peelMaterial } from "./fracture-peel";
import { fractureData, FractureClock } from "./fracture";
import { FRACTURE_HEAD, FRACTURE_FINISH } from "./fracture-shader";
import { LAVA_FRAGMENT, LAVA_VERTEX } from "@/game/lava-shader";
import { SURFACE_HEAD, SURFACE_UV, SURFACE_COLOR } from "@/game/surface-shader";
import { upgradeBlockTextures } from "@/game/texture-upgrade";
import { SurfaceMaps } from "@/game/surface-maps";
import { HorizonIndex } from "@/game/horizon";
import { CLOUD_FIELD } from "@/game/clouds";
import type { SkyUniforms } from "@/game/atmosphere";
import { bindBlockPixels } from "@/game/block-image";
import { makeBlockTextures, makeNoiseTexture, makeSprites, type BlockTextures } from "@/game/textures";
import { Forge, jobId, work, type Job, type Made } from "@/game/forge";
import ForgeCrew from "@/game/forge.worker?worker&inline";
import { PAINT, TILE, caveBand, meshChunk, meshLowerWater, type ChunkMeshes, type Mesh } from "@/game/mesher";
import { ORE_LAYERS, SPRITE, TEX } from "@/game/blocks";
import { SITES } from "@/game/structures";
import { POOL_STEP, SOAK, SOAK_HEAD, SURFACE, WaterField, poolGeometry, waterMaterial } from "@/game/water";
import { CAVE_TOP, CHUNK, WORLD, cellAt, chunkId, chunkX, chunkZ, type World } from "@/game/world";

/** Pontos do mapa em 1024 blocos: um a cada 4. */
export const SURVEY = 256;
/** A página do mapa cobre 1024 blocos: 16 quadros de lado. */
const PAGE = 16;

/** `near` em pedaços de 16, `far` em blocos, `lush` a fração do capim. */
export type Detail = { near: number; far: number; lush: number };

/** Textura em matriz, relevo, luz de lâmpada, brilho e sombra de nuvem. */
const VERT_HEAD = `
attribute vec4 aExt; attribute vec4 aCol;
varying vec3 vWp; varying vec3 vLp; varying vec3 vWn; varying vec3 vLamp; varying vec4 vTint; flat varying float vLayer;`;
const FRAG_HEAD = `
uniform highp sampler2DArray uAlbedo; uniform highp sampler2DArray uRelief; uniform sampler2D uNoise;
uniform vec3 uSunDir; uniform vec3 uSunGlow; uniform vec3 uLow; uniform float uTime; uniform float uLamp; uniform float uCover; uniform float uDeep; uniform vec3 uHero; uniform float uRich; uniform float uDepthTex; uniform vec2 uFirmament; uniform vec2 uRidge; uniform float uDay; ${SOAK_HEAD}
${CLOUD_FIELD}
varying vec3 vWp; varying vec3 vLp; varying vec3 vWn; varying vec3 vLamp; varying vec4 vTint; flat varying float vLayer;`;

const FOG = `
#ifdef USE_FOG
  // A distância radial mantém a cor da mesma encosta ao girar a câmera.
  vec3 ray = vWp - cameraPosition;
  float path = length(ray);
  float haze = clamp((path - fogNear) / max(0.1, fogFar - fogNear), 0.0, 1.4);
  float openAir = uFirmament.y * (1.0 - uFirmament.x);
  float seeSun = max(0.0, dot(ray / max(0.01, path), uSunDir));
  float middle = 4.0 * haze * max(0.0, 1.0 - haze);
  float fogFactor = mix(1.0 - exp(-haze * haze * 2.6), smoothstep(0.0, 1.0, haze), openAir);
  vec3 mist = fogColor;
  // O azul separa as copas distantes. Contra o sol entra luz quente.
  float horizon = smoothstep(-0.19, -0.09, ray.y / max(0.01, path));
  mist *= mix(vec3(1.0), vec3(0.31, 0.43, 0.61), uRidge.x * horizon);
  mist *= mix(vec3(1.0), vec3(0.67, 0.75, 0.88), middle * uDay * openAir);
  mist += uSunGlow * pow(seeSun, 6.0) * 0.23 * middle * openAir;
  gl_FragColor.rgb = mix(gl_FragColor.rgb, mist, fogFactor);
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
  if (uFirmament.y > 0.01) {
    float body = cloudMass(cloudsAt(vWp, uSunDir)) - cloudLevel();
    float shade = smoothstep(-0.025, 0.16, body) * uFirmament.y;
    reflectedLight.directDiffuse *= 1.0 - shade * 0.54;
    // Fora do mapa de sombras, aproxima a direção da sombra com três
    // amostras da altura. Sem outro passe de desenho nem outra textura.
    if (uRich > 0.5 && vViewPosition.z > 24.0 && vWp.y > 55.0 && uDay > 0.05) {
      vec3 stepDir = uSunDir / max(0.35, length(uSunDir.xz));
      vec2 coord = vWp.xz / ${WORLD}.0;
      vec2 stepUV = stepDir.xz / ${WORLD}.0;
      float closeHill = texture2D(uDepth, coord + stepUV * 3.5).g * 255.0 - stepDir.y * 3.5;
      float middleHill = texture2D(uDepth, coord + stepUV * 8.0).g * 255.0 - stepDir.y * 8.0;
      float farHill = texture2D(uDepth, coord + stepUV * 17.0).g * 255.0 - stepDir.y * 17.0;
      float blocker = max(closeHill, max(middleHill, farHill));
      float cover = smoothstep(0.4, 3.6, blocker - vWp.y) * smoothstep(24.0, 42.0, vViewPosition.z);
      reflectedLight.directDiffuse *= 1.0 - cover * 0.78 * uDay;
    }
  }`;

type Page = { x: number; z: number; ctx: CanvasRenderingContext2D };

/** Desenha o mundo: pedaços detalhados por perto e relevo simplificado até o horizonte. Nada além disso existe na memória. */
export class Terrain {
  readonly noise = makeNoiseTexture();
  detail: Detail;
  /** Até onde o mundo já está montado em volta do herói. A neblina não passa daqui. */
  sight = 60;
  private tex: BlockTextures;
  private cancelAtlas: (() => void) | null = null;
  private readonly surface: SurfaceMaps;
  readonly albedo: { value: THREE.DataArrayTexture };
  private readonly relief: { value: THREE.DataArrayTexture };
  private readonly aniso: number;
  private atlasFilter: number;
  private readonly ultra = { value: 0 };
  // Somente os vértices desenhados se deslocam. O terreno e o save ficam intactos.
  readonly rupture = { value: new THREE.Vector2() };
  private readonly sprites = makeSprites();
  private readonly group = new THREE.Group();
  readonly fracture = { value: new THREE.Vector4() };
  private readonly clock = new FractureClock();
  private readonly peel?: THREE.ShaderMaterial;

  interference(t: number, steady: boolean) {
    if (this.peel) this.peel.visible = !steady;
    return this.clock.sample(t, this.world.seed, steady, this.fracture.value);
  }

  private readonly solid: THREE.Material;
  private readonly tree: THREE.Material;
  private readonly leaves: THREE.Material;
  private readonly grass: THREE.Material;
  private readonly far: THREE.Material;
  readonly waterMat: THREE.ShaderMaterial;
  private readonly water: THREE.Mesh;
  private readonly waterField = new WaterField();
  private readonly channels: THREE.Mesh;
  private readonly beam: THREE.Mesh;
  private readonly near = new Map<number, THREE.Mesh[]>();
  /** Malhas do subsolo, feitas só quando o herói desce ou chega perto de uma boca. */
  private readonly caves = new Map<number, THREE.Mesh[]>();
  private readonly builtBand = new Map<number, number>();
  private band = 1;
  private readonly horizons = new Map<THREE.Mesh, HorizonIndex>();
  private coverage = -1;
  private readonly tiles = new Map<number, THREE.Mesh | null>();
  private readonly sites = new THREE.Group();
  private under = false;
  /** Pedaços em que o jogador acabou de mexer: refeitos na hora. */
  private readonly dirty = new Set<number>();
  /** Pedaços a refazer sem pressa. */
  private readonly redo = new Set<number>();
  private readonly loaded: THREE.DataTexture;
  private readonly depth: THREE.DataTexture;
  private readonly forge: Forge;
  private wantCave: number[] = [];
  private wantNear: number[] = [];
  private wantFar: number[] = [];
  private wantData: number[] = [];
  /** Quadros do mapa a pintar quando sobrar tempo. */
  private wantMap: number[] = [];
  private wantSite: number[] = [];
  private atlasBounds = "";
  private readonly pages = new Map<number, Page>();
  /** Quadros já vistos fora do continente, para o mapa lembrar por onde se andou. */
  readonly seen = new Set<number>();
  private painted = new Set<number>();
  /** Sem a outra linha: ms por quadro para montar o mundo, e o que já foi gasto adiantado. */
  allowance = 3;
  private debt = 0;
  private at = "";
  private readonly rich = { value: 1 };
  /** 1 quando o aparelho aguenta relevo fundo nas texturas. */
  private readonly carved = { value: 0 };
  private readonly grassFar = { value: 54 };
  private readonly leafFar = { value: 68 };

  constructor(
    private readonly world: World,
    private readonly scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    sky: SkyUniforms,
    hero: { value: THREE.Vector3 },
    detail: Detail,
    seen: number[] = [],
  ) {
    this.detail = detail;
    this.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.atlasFilter = detail.near <= 2 ? 1 : detail.near === 3 ? Math.min(2, this.aniso) : this.aniso;
    this.surface = new SurfaceMaps(this.atlasFilter);
    this.tex = makeBlockTextures(this.atlasFilter, false, world.ruined);
    this.albedo = { value: this.tex.albedo };
    this.relief = { value: this.tex.relief };
    bindBlockPixels(this.tex.pixels, this.tex.size);
    sky.uNoise.value = this.noise;
    this.loaded = new THREE.DataTexture(new Uint8Array(LOOP * LOOP), LOOP, LOOP, THREE.RedFormat);
    this.loaded.needsUpdate = true;
    // 0 = terra firme: a água só aparece onde o relevo já é conhecido. A textura dá a volta a cada 1024 blocos.
    this.depth = new THREE.DataTexture(new Uint8Array(SURVEY * SURVEY * 2), SURVEY, SURVEY, THREE.RGFormat);
    this.depth.wrapS = this.depth.wrapT = THREE.RepeatWrapping;
    this.depth.magFilter = this.depth.minFilter = THREE.LinearFilter;
    this.depth.needsUpdate = true;

    const shared = {
      ...sky, uSurface: this.surface.sampler, uUltra: this.ultra, uRupture: this.rupture,
      uAlbedo: this.albedo, uRelief: this.relief, uSprites: { value: this.sprites }, uHero: hero, uLoaded: { value: this.loaded },
      uRich: this.rich, uDepthTex: this.carved, uGrass: this.grassFar, uLeaf: this.leafFar, uDepth: { value: this.depth }, uWaterCells: { value: this.waterField.texture },
    };
    if (world.ruined) this.peel = peelMaterial(this.fracture);
    this.solid = blockMaterial(shared, false, false, world.ruined ? this.fracture : undefined);
    this.tree = blockMaterial(shared, true, false);
    this.far = blockMaterial(shared, false, true);
    this.leaves = spriteMaterial(shared, true);
    this.grass = spriteMaterial(shared, false);
    this.waterMat = waterMaterial(sky, this.depth, this.rich, this.loaded, this.waterField.texture, this.world.useBoreal);
    this.water = new THREE.Mesh(poolGeometry(), this.waterMat);
    this.water.frustumCulled = false;
    this.water.renderOrder = 8;
    this.channels = new THREE.Mesh(new THREE.BufferGeometry(), this.waterMat);
    this.channels.renderOrder = 8;
    this.channels.visible = false;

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

    this.group.add(this.sites);
    scene.add(this.group, this.water, this.channels, this.beam);
    // O minimapa usa o retrato do horizonte. O mapa grande pede só a janela aberta.
    for (const id of seen) this.seen.add(id);
    this.forge = new Forge(world, typeof Worker === "undefined" ? null : () => new ForgeCrew(), () => {
      this.tileBusy.clear();
      this.at = "";
    });
  }

  private mesh(m: Mesh, mat: THREE.Material, casts: boolean) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(m.pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(m.nrm, 4, true));
    // O mesmo buffer: o quarto byte da normal é a altura da folha.
    if (mat === this.solid || mat === this.tree) g.setAttribute("aEdge", g.getAttribute("normal"));
    if (mat === this.grass) g.setAttribute("aTall", g.getAttribute("normal"));
    g.setAttribute("aCol", new THREE.BufferAttribute(m.col, 4, true));
    g.setAttribute("aExt", new THREE.BufferAttribute(m.ext, 4, true));
    g.setIndex(new THREE.BufferAttribute(m.idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(m.ball[0], m.ball[1], m.ball[2]), m.ball[3] + 0.5);
    const mesh = new THREE.Mesh(g, mat);
    if (mat === this.solid && this.peel) {
      const data = fractureData(m, this.world.seed);
      g.setAttribute("aFault", new THREE.BufferAttribute(data, 4, true));
      looseTriangles(mesh, m, data, this.peel);
    }
    mesh.position.set(m.at[0], 0, m.at[1]);
    mesh.updateMatrix();
    // Malhas estáticas: a caixa do trabalhador já está pronta. Conserva a
    // margem do vento e serve tanto para a câmera quanto para a luz do sol.
    const box = new THREE.Box3(
      new THREE.Vector3().fromArray(m.box),
      new THREE.Vector3().fromArray(m.box, 3),
    ).expandByScalar(0.5).translate(mesh.position);
    mesh.intersectsFrustum = (f) => f.intersectsBox(box) && f.intersectsObject(mesh);
    if (mat === this.far) {
      const cover = new HorizonIndex(m.idx, m.ext, LOOP);
      this.horizons.set(mesh, cover);
      const count = cover.sync(this.loaded.image.data as Uint8Array);
      if (count !== null) g.setDrawRange(0, count);
    }
    mesh.castShadow = casts;
    mesh.receiveShadow = mat !== this.far;
    mesh.matrixAutoUpdate = false;
    // Capim primeiro: perto da lente ele tapa o chão, e o chão tapado não é pintado.
    mesh.renderOrder = mat === this.grass ? -1 : mat === this.leaves ? 1 : 0;
    return mesh;
  }

  /** Blocos temporários usam o atlas, relevo e iluminação das construções do lugar.
   * A geometria pertence a quem os cria. O material pertence ao terreno. */
  temporaryMasonry(data: Mesh) {
    return this.mesh(data, this.solid, true);
  }

  /** O jogador cavou ou ergueu em (x, z). `later`: pode esperar a vez. */
  touch(x: number, z: number, later = false) {
    const cx = x >> 4;
    const cz = z >> 4;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const edge = (dx < 0 ? (x & 15) === 0 : dx > 0 ? (x & 15) === 15 : true) && (dz < 0 ? (z & 15) === 0 : dz > 0 ? (z & 15) === 15 : true);
      if (!edge) continue;
      const id = chunkId(cx + dx, cz + dz);
      this.forge.outdate(cx + dx, cz + dz);
      if (this.near.has(id)) (later ? this.redo : this.dirty).add(id);
    }
  }

  private lastCrops?: readonly { key: number }[];

  /** Plantar acrescenta uma posição. Colher substitui a lista inteira.
   * O crescimento, por sua vez, não refaz a malha da fazenda. */
  syncCrops(crops?: readonly { key: number }[]) {
    if (this.lastCrops === crops && this.world.crops.size === (crops?.length ?? 0)) return;
    const next = new Set(crops?.map((crop) => crop.key));
    const change = (key: number, planted: boolean) => {
      this.world.setCrop(key, planted);
      const [x, , z] = cellAt(key);
      const id = chunkId(x >> 4, z >> 4);
      this.forge.outdate(x >> 4, z >> 4);
      if (this.near.has(id)) this.redo.add(id);
    };
    for (const key of this.world.crops) if (!next.has(key)) change(key, false);
    for (const key of next) if (!this.world.crops.has(key)) change(key, true);
    this.lastCrops = crops;
  }

  /** Prepara o que cerca o jogador antes do primeiro quadro. */
  warm(x: number, z: number, y = 99) {
    this.at = "";
    this.sight = 60;
    this.planCaves(x, y, z);
    // A volta imediata de um save é síncrona. O restante é montado no trabalhador.
    for (const id of this.wantCave) if (span(id, x, z) < 25) this.now(this.caveJob(id));
    this.wantCave = this.wantCave.filter((id) => this.builtBand.get(id) !== this.band);
    this.plan(x, z);
    for (const id of this.wantNear.filter((i) => span(i, x, z) < 30)) this.now(this.nearJob(id));
    this.wantNear = this.wantNear.filter((i) => !this.near.has(i));
    this.syncWater();
  }

  update(x: number, z: number, camera: THREE.Vector3, dt: number, y = 99) {
    this.plan(x, z);
    this.planCaves(x, y, z);
    for (const id of this.dirty) {
      this.now(this.nearJob(id));
      if (this.caves.has(id)) this.now(this.caveJob(id));
    }
    this.dirty.clear();

    if (this.forge.apart) {
      // Mandar a malha para a placa também custa: no máximo duas por quadro.
      const until = performance.now() + Math.min(1.65, this.allowance * .6);
      for (let i = 0; i < (this.detail.near <= 2 ? 1 : 2); i++) {
        const made = this.forge.take();
        if (!made) break;
        this.accept(made, x, z);
        if (performance.now() >= until) break;
      }
      this.order(x, z, camera);
    } else {
      // Cada obra custa vários ms de uma vez: paga em prestações para o quadro não engasgar.
      this.debt = Math.max(0, this.debt - this.allowance);
      if (this.debt <= 0) {
        const from = performance.now();
        do {
          this.order(x, z, camera);
          const made = this.forge.take();
          if (!made) break;
          this.accept(made, x, z);
        } while (performance.now() - from < this.allowance);
        this.debt += performance.now() - from;
      }
    }

    // O horizonte abre conforme os quadros chegam, e nunca mostra a beira do que ainda não existe.
    let reach = this.detail.far;
    for (const id of this.wantFar) reach = Math.min(reach, edgeOf(id, x, z));
    for (const id of this.tileBusy) reach = Math.min(reach, edgeOf(id, x, z));
    this.sight += (Math.max(40, reach) - this.sight) * (1 - Math.exp(-dt * (reach < this.sight ? 6 : 1.4)));
    if (this.coverage !== this.loaded.version) {
      this.coverage = this.loaded.version;
      for (const [mesh, cover] of this.horizons) {
        const count = cover.sync(this.loaded.image.data as Uint8Array);
        if (count === null) continue;
        mesh.geometry.setDrawRange(0, count);
        if (count) mesh.geometry.index!.needsUpdate = true;
      }
    }
    this.limitDetail(camera);
    this.syncWater();
    this.water.position.set(Math.round(camera.x / POOL_STEP) * POOL_STEP, SURFACE, Math.round(camera.z / POOL_STEP) * POOL_STEP);
  }

  /** Não enviar à GPU os tufos e galhos que o shader já recolheu por inteiro.
   * A base sólida da copa continua visível e projeta sombras. O raio do bloco
   * inclui uma margem para folhas que atravessam a divisa e oscilam no vento. */
  private limitDetail(camera: THREE.Vector3) {
    if (this.under) return;
    const grass = (this.grassFar.value + CHUNK * Math.SQRT1_2 + 2) ** 2;
    const leaf = (this.leafFar.value + CHUNK * Math.SQRT1_2 + 3) ** 2;
    for (const parts of this.near.values()) {
      if (!parts.length) continue;
      const origin = parts[0].position;
      const dx = origin.x + CHUNK / 2 - camera.x;
      const dz = origin.z + CHUNK / 2 - camera.z;
      const r2 = dx * dx + dz * dz;
      for (const m of parts) {
        if (m.material === this.grass) m.visible = r2 < grass;
        else if (m.material === this.leaves) m.visible = r2 < leaf;
        else if (this.peel && m.material === this.solid && m.children.length) {
          // O último triângulo solto desaparece a 29 blocos. Inclui meia diagonal do lote.
          m.children[0].visible = r2 < (29 + CHUNK * Math.SQRT1_2 + 1) ** 2;
        }
      }
    }
    // Corta quadros inteiros depois da neblina. A esfera inclui as estruturas
    // que se estendem para fora do quadro. Nunca descarta os dados do mapa.
    const fog = this.scene.fog;
    const limit = fog instanceof THREE.Fog ? fog.far * 1.08 : this.detail.far;
    for (const m of this.tiles.values()) {
      if (!m) continue;
      const ball = m.geometry.boundingSphere!;
      const dx = ball.center.x + m.position.x - camera.x;
      const dz = ball.center.z + m.position.z - camera.z;
      m.visible = m.geometry.drawRange.count > 0 && dx * dx + dz * dz < (limit + ball.radius) ** 2;
    }
  }

  private readonly tileBusy = new Set<number>();

  private caveJob(id: number): Job {
    return { t: "cave", x: chunkX(id), z: chunkZ(id), band: this.band };
  }

  private nearJob(id: number): Job {
    return { t: "near", x: chunkX(id), z: chunkZ(id), lush: this.detail.lush };
  }

  private now(job: Job) {
    if (job.t === "near" || job.t === "cave") {
      const chunk = this.world.chunk(job.x, job.z);
      this.accept({ job, meshes: meshChunk(this.world, chunk, job.t === "cave", job.t === "near" ? job.lush : 1, job.t === "cave" ? job.band : 1) }, 0, 0, true);
    } else this.accept(work(this.world, job), 0, 0, true);
  }

  /** Enche a fila de quem monta o mundo, do mais urgente para o menos. */
  private order(x: number, z: number, camera: THREE.Vector3) {
    // O que está na frente da câmera vem antes do que está atrás.
    const fx = x - camera.x;
    const fz = z - camera.z;
    const fl = Math.hypot(fx, fz) || 1;
    const rank = (dx: number, dz: number) => {
      const d = Math.hypot(dx, dz);
      return d * (1.2 - (0.35 * (dx * fx + dz * fz)) / (fl * Math.max(1, d)));
    };
    const pull = (list: number[], cost: (id: number) => number) => {
      let best = -1;
      let low = 1e9;
      for (let i = 0; i < list.length; i++) {
        const c = cost(list[i]);
        if (c < low) {
          low = c;
          best = i;
        }
      }
      return list.splice(best, 1)[0];
    };
    const byChunk = (id: number) => rank((chunkX(id) + 0.5) * CHUNK - x, (chunkZ(id) + 0.5) * CHUNK - z);
    const byTile = (id: number) => rank((chunkX(id) + 0.5) * TILE - x, (chunkZ(id) + 0.5) * TILE - z);
    while (this.forge.room > 0) {
      let job: Job;
      if (this.redo.size) {
        const id = this.redo.values().next().value as number;
        this.redo.delete(id);
        if (!this.near.has(id)) continue;
        job = this.nearJob(id);
        if (this.caves.has(id) && !this.wantCave.includes(id)) this.wantCave.push(id);
      } else if (this.wantMap.length) {
        const id = this.wantMap.pop()!;
        if (this.painted.has(id) || this.tileBusy.has(id)) continue;
        job = { t: "map", x: chunkX(id), z: chunkZ(id) };
      } else if (this.wantCave.length) {
        const id = this.wantCave.shift()!;
        job = this.caveJob(id);
      } else if (this.wantNear.length && (!this.wantFar.length || this.tiles.size > 12 || this.wantNear.some((id) => span(id, x, z) < 44))) {
        job = this.nearJob(pull(this.wantNear, byChunk));
      } else if (this.wantFar.length) {
        const id = pull(this.wantFar, byTile);
        this.tileBusy.add(id);
        job = { t: "far", x: chunkX(id), z: chunkZ(id) };
      } else if (this.wantSite.length) job = { t: "site", x: this.wantSite.shift()!, z: 0 };
      else if (this.wantData.length) {
        const id = this.wantData.shift()!;
        if (this.world.has(chunkX(id) * CHUNK, chunkZ(id) * CHUNK)) continue;
        job = { t: "data", x: chunkX(id), z: chunkZ(id) };
      } else return;
      if (!this.forge.busy.has(jobId(job))) this.forge.give(job);
    }
  }

  private accept(made: Made, x: number, z: number, sure = false) {
    const { job } = made;
    const id = chunkId(job.x, job.z);
    if (job.t === "site") {
      const site = SITES[job.x];
      if (!made.mesh || Math.hypot(site.x - x, site.z - z) > this.detail.far + site.r + 80) return;
      const m = this.mesh(made.mesh, this.far, false);
      m.userData.site = SITES[job.x];
      this.sites.add(m);
      return this.showSites(x, z);
    }
    if (job.t === "far" || job.t === "map") {
      if (job.t === "far") {
        this.tileBusy.delete(id);
        if (reach(id, x, z) >= this.detail.far + 80) return;
      }
      if (made.paint) this.paint(job.x, job.z, made.paint);
      if (job.t === "map" || this.tiles.has(id)) return;
      const mesh = made.mesh ? this.mesh(made.mesh, this.far, false) : null;
      if (mesh) {
        mesh.visible = !this.under;
        this.group.add(mesh);
      }
      this.tiles.set(id, mesh);
      this.wet(job.x, job.z, made.paint, made.mesh?.skyline);
      return;
    }
    // Uma escada pode ter levado o jogador a outra altura enquanto a malha viajava.
    if (job.t === "cave" && job.band !== this.band) return;
    // Mudou enquanto era feito: pede de novo.
    if (!sure && job.t !== "data" && !made.meshes) {
      if (job.t === "cave") this.wantCave.push(id);
      else if (this.near.has(id)) this.redo.add(id);
      else this.wantNear.push(id);
      return;
    }
    if (made.chunk && !sure) this.world.adopt(made.chunk);
    if (!made.meshes) return;
    if (job.t === "cave") this.setCave(id, made.meshes);
    else if (sure || span(id, x, z) < (this.detail.near + 1.6) * CHUNK) this.setNear(id, made.meshes);
  }

  private planCaves(x: number, y: number, z: number) {
    const cx = Math.floor(x / CHUNK);
    const cz = Math.floor(z / CHUNK);
    const deep = y < CAVE_TOP + 9 && this.world.groundColumn(Math.floor(x), Math.floor(z)) > y + 3;
    // Histerese na borda evita refazer os pedaços durante um salto.
    const next = caveBand(y);
    if (next < this.band || y > this.band + 52 || (next === 1 && y > 22)) this.band = next;
    this.wantCave = [];
    const around = (centerX: number, centerZ: number, reach: number) => {
      for (let dz = -reach; dz <= reach; dz++) for (let dx = -reach; dx <= reach; dx++) {
        const id = chunkId(centerX + dx, centerZ + dz);
        if (this.builtBand.get(id) !== this.band && !this.wantCave.includes(id) && !this.forge?.busy.has(jobId(this.caveJob(id)))) this.wantCave.push(id);
      }
    };
    if (deep) around(cx, cz, this.detail.near <= 3 ? 3 : 4);
    else {
      for (const mouth of this.world.mouths(x, z, 50)) around(Math.floor(mouth.x / CHUNK), Math.floor(mouth.z / CHUNK), 1);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (this.world.mineAt(cx + dx, cz + dz)) around(cx + dx, cz + dz, 1);
      }
    }
    this.wantCave.sort((a, b) => span(a, x, z) - span(b, x, z));
    for (const id of this.caves.keys()) if (span(id, x, z) > 6.5 * CHUNK) this.dropCave(id);
    // Lá no fundo não se vê o céu: poupa o aparelho de desenhar a superfície.
    const under = y < 0 || (this.world.caveAt(x, y, z) > 0 && y < CAVE_TOP - 6 && this.world.mouths(x, z, 24).length === 0);
    if (under === this.under) return;
    this.under = under;
    for (const o of this.group.children) if (o.userData.cave !== true) o.visible = !under;
    this.water.visible = !under;
    this.beam.visible = !under && !this.world.ruined;
  }

  private setCave(id: number, data: ChunkMeshes) {
    this.dropCave(id);
    const parts: THREE.Mesh[] = [];
    if (data.solid) parts.push(this.mesh(data.solid, this.solid, true));
    if (data.tree) parts.push(this.mesh(data.tree, this.solid, true));
    for (const p of parts) {
      p.userData.cave = true;
      this.group.add(p);
    }
    this.caves.set(id, parts);
    this.builtBand.set(id, this.band);
  }

  private dropCave(id: number) {
    for (const p of this.caves.get(id) ?? []) this.scrap(p);
    this.caves.delete(id);
    this.builtBand.delete(id);
  }

  private scrap(p: THREE.Mesh) {
    this.horizons.delete(p);
    this.group.remove(p);
    p.geometry.dispose();
  }

  uploadSurface(renderer: THREE.WebGLRenderer) {
    this.surface.upload(renderer);
  }

  get reliefSize() {
    return this.surface.sampler.value.image.width;
  }

  /** Quanto detalhe o aparelho aguenta. O horizonte continua lá. */
  setDetail(d: Detail, rich: boolean, carved: boolean, ultra = false) {
    this.ultra.value = ultra ? 1 : 0;
    const minimal = d.near <= 2;
    const filter = minimal ? 1 : rich ? this.aniso : Math.min(2, this.aniso);
    if (filter !== this.atlasFilter) {
      this.atlasFilter = filter;
      this.tex.albedo.anisotropy = filter;
      this.tex.albedo.needsUpdate = true;
    }
    this.surface.resize(ultra ? 2048 : carved ? 1024 : rich ? 512 : minimal ? 128 : 256, filter);
    // Não refazer o atlas durante oscilações do modo automático.
    if (carved && this.tex.size < 256 && !this.cancelAtlas) {
      this.cancelAtlas = upgradeBlockTextures(this.aniso, tex => {
        this.cancelAtlas = null;
        const prev = this.tex;
        this.tex = tex;
        this.albedo.value = tex.albedo;
        this.relief.value = tex.relief;
        bindBlockPixels(tex.pixels, tex.size);
        prev.dispose();
      }, this.world.ruined);
    } else if (!carved && this.cancelAtlas) {
      this.cancelAtlas();
      this.cancelAtlas = null;
    }
    this.carved.value = carved ? 1 : 0;
    this.rich.value = rich ? 1 : 0;
    this.grassFar.value = Math.min(54, d.near * CHUNK - 8);
    this.leafFar.value = (d.near + 1.4) * CHUNK;
    if (d.lush !== this.detail.lush) for (const id of this.near.keys()) this.redo.add(id);
    this.detail = d;
    this.at = "";
  }

  private plan(x: number, z: number) {
    const cx = Math.floor(x / CHUNK);
    const cz = Math.floor(z / CHUNK);
    const here = `${cx},${cz}`;
    if (here === this.at) return;
    this.at = here;
    const { near, far } = this.detail;
    this.wantNear = [];
    this.wantData = [];
    const ring = Math.max(6, near + 1);
    for (let dz = -ring; dz <= ring; dz++) for (let dx = -ring; dx <= ring; dx++) {
      const a = cx + dx;
      const b = cz + dz;
      const id = chunkId(a, b);
      const d = Math.hypot(dx, dz);
      if (d <= near + 0.4) {
        if (!this.near.has(id) && !this.forge?.busy.has(jobId({ t: "near", x: a, z: b, lush: 1 }))) this.wantNear.push(id);
      } else if (d <= ring + 0.4 && !this.world.has(a * CHUNK, b * CHUNK)) this.wantData.push(id);
    }
    this.wantData.sort((a, b) => span(a, x, z) - span(b, x, z));
    for (const id of this.near.keys()) if (span(id, x, z) > (near + 1.6) * CHUNK) this.drop(id);

    this.wantFar = [];
    const tx = Math.floor(x / TILE);
    const tz = Math.floor(z / TILE);
    const wide = Math.ceil((far + 30) / TILE) + 1;
    for (let b = tz - wide; b <= tz + wide; b++) for (let a = tx - wide; a <= tx + wide; a++) {
      const id = chunkId(a, b);
      if (reach(id, x, z) < far + 30 && !this.tiles.has(id) && !this.tileBusy.has(id)) this.wantFar.push(id);
    }
    for (const [id, m] of this.tiles) {
      if (reach(id, x, z) < far + 80) continue;
      if (m) this.scrap(m);
      this.tiles.delete(id);
      this.wet(chunkX(id), chunkZ(id));
    }
    // Uma cidade só precisa de silhueta ao entrar no horizonte. Há uma margem
    // de descarte para não refazer a malha ao caminhar junto ao limite.
    this.wantSite = [];
    SITES.forEach((s, i) => {
      const mesh = this.sites.children.find((m) => m.userData.site === s) as THREE.Mesh | undefined;
      const distance = Math.hypot(s.x - x, s.z - z) - s.r;
      if (mesh && distance > far + 80) {
        this.horizons.delete(mesh);
        mesh.removeFromParent();
        mesh.geometry.dispose();
      } else if (!mesh && distance < far + 24 && !this.forge.busy.has(jobId({ t: "site", x: i, z: 0 }))) {
        this.wantSite.push(i);
      }
    });
    this.showSites(x, z);
    this.world.forget(x, z, ring + 5);
    this.forge?.forget(x, z, ring + 7);
  }

  private showSites(x: number, z: number) {
    // Mais longe que isto a neblina já cobriu, e o endereço dos pedaços dá a volta.
    for (const m of this.sites.children) m.visible = Math.hypot(m.position.x - x, m.position.z - z) < 392;
    this.beam.visible = !this.under && !this.world.ruined && Math.hypot(this.beam.position.x - x, this.beam.position.z - z) < 760;
  }

  private setNear(id: number, data: ChunkMeshes) {
    this.drop(id, true);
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
    for (const p of parts) this.scrap(p);
    this.near.delete(id);
    if (!again) this.mark(id, 0);
  }

  private syncWater() {
    if (!this.waterField.sync(this.world, this.near)) return;
    const pos = meshLowerWater(this.world, this.near);
    if (!pos.length && !this.channels.visible) return;
    this.channels.geometry.dispose();
    this.channels.geometry = new THREE.BufferGeometry();
    this.channels.geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.channels.visible = pos.length > 0;
  }

  private mark(id: number, v: number) {
    this.waterField.touch(id);
    const data = this.loaded.image.data as Uint8Array;
    const i = (chunkX(id) & (LOOP - 1)) + (chunkZ(id) & (LOOP - 1)) * LOOP;
    if (data[i] === v) return;
    data[i] = v;
    this.loaded.needsUpdate = true;
  }

  /** R = fundo do rio, G = altura que faz sombra. Descarte limpa ambos. */
  private wet(tx: number, tz: number, paint?: Uint8Array, skyline?: Uint8Array) {
    const data = this.depth.image.data as Uint8Array;
    const x0 = (tx & (PAGE - 1)) * PAINT;
    const z0 = (tz & (PAGE - 1)) * PAINT;
    for (let j = 0; j < PAINT; j++) for (let i = 0; i < PAINT; i++) {
      const k = i + j * PAINT;
      const at = 2 * (x0 + i + (z0 + j) * SURVEY);
      data[at] = paint ? paint[k * 4 + 3] : 0;
      data[at + 1] = skyline?.[k] ?? 0;
    }
    this.depth.needsUpdate = true;
  }

  // -------------------------------------------------------------------- mapa

  /** Guarda o retrato de um quadro na página dele. */
  private paint(tx: number, tz: number, px: Uint8Array) {
    const id = chunkId(tx, tz);
    this.painted.add(id);
    if (tx < 0 || tz < 0 || tx >= WORLD / TILE || tz >= WORLD / TILE) this.seen.add(id);
    const x = Math.floor(tx / PAGE);
    const z = Math.floor(tz / PAGE);
    const key = chunkId(x, z);
    let page = this.pages.get(key);
    if (!page) {
      const cv = document.createElement("canvas");
      cv.width = cv.height = SURVEY;
      this.pages.set(key, (page = { x, z, ctx: cv.getContext("2d")! }));
    }
    const img = page.ctx.createImageData(PAINT, PAINT);
    img.data.set(px);
    for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
    page.ctx.putImageData(img, (tx & (PAGE - 1)) * PAINT, (tz & (PAGE - 1)) * PAINT);
  }

  closeAtlas() {
    this.atlasBounds = "";
    this.wantMap = [];
  }

  drawAtlas(ctx: CanvasRenderingContext2D, x: number, z: number, side: number, size: number) {
    const ax = Math.floor(x / TILE), az = Math.floor(z / TILE);
    const bx = Math.ceil((x + side) / TILE), bz = Math.ceil((z + side) / TILE);
    const bounds = [ax, az, bx, bz].join("/");
    if (bounds !== this.atlasBounds) {
      this.atlasBounds = bounds;
      this.wantMap = [];
      for (let j = az; j < bz; j++) for (let i = ax; i < bx; i++) {
        const id = chunkId(i, j);
        const home = i >= 0 && j >= 0 && i < PAGE && j < PAGE;
        if (!this.painted.has(id) && (home || this.seen.has(id))) this.wantMap.push(id);
      }
      const dist = (id: number) => Math.hypot(chunkX(id) - (ax + bx - 1) / 2, chunkZ(id) - (az + bz - 1) / 2);
      this.wantMap.sort((a, b) => dist(b) - dist(a));
    }
    this.drawMap(ctx, x, z, side, size);
  }

  /** Desenha num quadrado de `size` pontos o mapa de `side` blocos a partir de (x, z). */
  drawMap(ctx: CanvasRenderingContext2D, x: number, z: number, side: number, size: number) {
    const k = size / side;
    for (const p of this.pages.values()) {
      const px = (p.x * WORLD - x) * k;
      const pz = (p.z * WORLD - z) * k;
      const w = WORLD * k;
      if (px < size && pz < size && px + w > 0 && pz + w > 0) ctx.drawImage(p.ctx.canvas, px, pz, w, w);
    }
  }

  dispose() {
    this.forge.dispose();
    this.peel?.dispose();
    this.horizons.clear();
    for (const o of [...this.group.children, ...this.sites.children]) (o as THREE.Mesh).geometry?.dispose();
    this.scene.remove(this.group, this.water, this.channels, this.beam);
    for (const m of [this.solid, this.tree, this.leaves, this.grass, this.far, this.waterMat, this.beam.material as THREE.Material]) m.dispose();
    this.water.geometry.dispose();
    this.channels.geometry.dispose();
    this.waterField.texture.dispose();
    this.beam.geometry.dispose();
    this.cancelAtlas?.();
    this.surface.dispose();
    this.tex.dispose();
    for (const t of [this.sprites, this.noise, this.loaded, this.depth]) t.dispose();
  }
}

/** Lado da tabela de pedaços carregados. Dá a volta: cobre 1024 blocos em torno do herói. */
const LOOP = 64;

function span(id: number, x: number, z: number) {
  return Math.hypot((chunkX(id) + 0.5) * CHUNK - x, (chunkZ(id) + 0.5) * CHUNK - z);
}

/** Do herói ao meio de um quadro do horizonte. */
function reach(id: number, x: number, z: number) {
  return Math.hypot((chunkX(id) + 0.5) * TILE - x, (chunkZ(id) + 0.5) * TILE - z);
}

/** Do herói à beira mais próxima de um quadro. */
function edgeOf(id: number, x: number, z: number) {
  const tx = chunkX(id) * TILE;
  const tz = chunkZ(id) * TILE;
  return Math.hypot(Math.max(0, tx - x, x - tx - TILE), Math.max(0, tz - z, z - tz - TILE));
}

type Shared = SkyUniforms & Record<string, { value: unknown }>;

const isLayer = (list: readonly number[]) => `(${list.map((t) => `vLayer == ${t}.0`).join(" || ")})`;
const GLOWING = [TEX.crystal, TEX.window, TEX.darkWindow, TEX.lamp, TEX.rune, TEX.amethyst, TEX.magma, TEX.furnace, TEX.furnaceTop, TEX.holyBark, TEX.abyssBark, TEX.royalMetal, TEX.stained, TEX.rose, TEX.prism, TEX.amber, TEX.rift];
/** Rocha e terra soltas, que podem girar a textura em cada bloco. */
const LOOSE = [
  TEX.dirt, TEX.stone, TEX.snow, TEX.mud, TEX.gloom, TEX.gloomRock, TEX.lime, TEX.ash, TEX.basalt, TEX.obsidian,
  TEX.loam, TEX.peat, TEX.redDirt, TEX.podzol, TEX.quartzite, TEX.pumice, TEX.hail,
  TEX.granite, TEX.diorite, TEX.andesite, TEX.gravel, TEX.riverClay, TEX.bedrock, TEX.amethyst, TEX.magma,
  TEX.boneStone, TEX.cinderEnd,
];
/** Chão e obra em que a textura precisa seguir de um bloco ao outro. */
const STEADY = [TEX.sand, TEX.sandstone, TEX.slate, TEX.path, TEX.cobble, TEX.stoneBrick, TEX.mossBrick, TEX.slateBrick, TEX.sandBrick, TEX.carved, TEX.brick, TEX.darkBrick, TEX.marbleBrick, TEX.clay, TEX.plank, TEX.shelf,
  TEX.redSand, TEX.blackSand, TEX.whiteSand, TEX.gneiss, TEX.schist, TEX.onyx, TEX.boards, TEX.furnace, TEX.furnaceTop, TEX.gilt, TEX.royalMetal, TEX.metal, TEX.gold, TEX.coke, TEX.prism, TEX.amber,
  TEX.charBrick, TEX.blight, TEX.rift, TEX.cinderLog];
const SOFT = [TEX.grass, TEX.moss, TEX.grassSide, TEX.holySide, TEX.snowSide, TEX.ice];
/** 2: gira e tem relevo fundo. 1: só relevo fundo. Fração: só a quina marcada. */
const BLOCKY = `float blocky = ${isLayer(LOOSE)} ? 2.0 : ${isLayer(STEADY)} ? 1.0 : ${isLayer(SOFT)} ? 0.45 : 0.0;`;

function blockMaterial(u: Shared, tree: boolean, far: boolean, fracture?: { value: THREE.Vector4 }) {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const waves = !tree && !far;
  mat.customProgramCacheKey = () => `bloco-${tree}-${far}-${!!fracture}`;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    if (fracture) sh.uniforms.uFracture = fracture;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\n${VERT_HEAD}
        uniform vec2 uRupture;
        ${fracture ? "attribute vec4 aFault; flat varying vec4 vFault;" : ""}
        ${waves ? "uniform float uTime; " + LAVA_VERTEX : ""}
        ${far ? "varying vec2 vCrownUV; flat varying float vCrown;" : "attribute vec4 aEdge; flat varying float vEdges;"}`)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         ${fracture ? "vFault = aFault;" : ""}
         vLp = position; vWp = (modelMatrix * vec4(position, 1.0)).xyz; vWn = normal; vTint = aCol; vLayer = floor(aExt.w * 255.0 + 0.5);
         if (uRupture.x > 0.) {
           float row = floor(vWp.y * .51);
           float tile = floor(vWp.x * .22) + 41. * floor(vWp.z * .22);
           float seed = fract(sin(dot(vec2(row + tile, floor(uRupture.y * 4.)),vec2(17.57,4.63))) * 1341.);
           float w = smoothstep(9.,24.,distance(cameraPosition,vWp)) * uRupture.x;
           float strain = step(.77,seed) * w;
           transformed.xz += vec2(2.6 * (seed-.86), .31) * strain;
           transformed.y += .71 * strain;
           vTint.rgb *= 1. + strain * vec3(.94,-.23,.39);
         }
         ${waves ? `if (vLayer == ${TEX.lava}.0 && fract(position.y) > 0.5) {
           transformed.y += lavaWave(vWp.xz, uTime);
           vWp.y = transformed.y;
         }` : ""}
         ${far ? `vLamp = vec3(0.0);
           float code = floor(aExt.z * 255.0 + 0.5) - 1.0;
           vCrown = floor(code / 4.0);
           float corner = mod(code,4.0);
           vCrownUV = vec2(float(corner == 1.0 || corner == 2.0),float(corner >= 2.0));` :
           "vLamp = aExt.rgb * 255.0 / 120.0; vEdges = floor(aEdge.w * 127.0 + 0.5);"}`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAG_HEAD}\n${SURFACE_HEAD}
        ${fracture ? FRACTURE_HEAD : ""}
        ${tree ? "" : "uniform float uFineSky; " + LAVA_FRAGMENT}
        ${far ? "uniform highp sampler2DArray uSprites; varying vec2 vCrownUV; flat varying float vCrown;" : "flat varying float vEdges;"}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${tree ? DITHER : ""}`)
      .replace(
        "#include <map_fragment>",
        `${tree ? "" : `if (vLayer == ${TEX.lava}.0) {
           gl_FragColor = vec4(lavaColor(vWp, vWn, vec3(0.0), uFineSky), 1.0);
           #include <tonemapping_fragment>
           #include <colorspace_fragment>
           ${FOG}
           return;
         }`}
         vec3 an = abs(vWn);
         vec2 buv = an.y > 0.6 ? vLp.xz : an.x > an.z ? vLp.zy : vLp.xy;
         if (vLayer == ${TEX.water}.0) buv += vec2(uTime * 0.02, sin(uTime * 0.3 + vLp.x * 0.5) * 0.06);
         vec3 tu = an.y > 0.6 ? vec3(1.0, 0.0, 0.0) : an.x > an.z ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
         vec3 tv = an.y > 0.6 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
         vec3 toEye = cameraPosition - vWp;
         float eyeFar = length(toEye);
         bool ore = ${isLayer(ORE_LAYERS)};
         bool gem = ore || vLayer == ${TEX.cap}.0 || (vLayer >= ${TEX.passo}.0 && vLayer <= ${TEX.filete}.0);
         ${far ? "" : BLOCKY}
         vec2 gx = dFdx(buv); vec2 gy = dFdy(buv);
         ${far ? "" : `
         // Cada bloco de rocha gira a textura para um lado: o chão não vira papel de parede.
         ${fracture ? `
         bool damaged = vFault.x > 0. && !gem && eyeFar < 67. && vLayer != ${TEX.water}.0;
         vec2 blockDx = gx, blockDy = gy;
         #define NASCENTE_FRACTURE
         ` : ""}
         ${SURFACE_UV}
         vec3 home = floor(vWp - normalize(vWn) * 0.5);
         float luck = fract(sin(dot(home, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
         mat2 spin = mat2(1.0);
         if ((blocky > 1.5 || (ore && vLayer != ${TEX.oreRift}.0)) && !macroRelief) {
           float q = floor(luck * 4.0);
           spin = q < 1.0 ? mat2(1.0) : q < 2.0 ? mat2(0.0, 1.0, -1.0, 0.0) : q < 3.0 ? mat2(-1.0) : mat2(0.0, -1.0, 1.0, 0.0);
         }
         vec2 raw = buv;
         // Materiais naturais compartilham a fase nas seis faces.
         if (natural && !bank && vLayer != ${TEX.snowSide}.0 && vLayer != ${TEX.soil}.0) {
           buv = surfaceUV * 0.73 + phase;
           gx *= 0.73; gy *= 0.73;
         }
         buv = spin * buv; gx = spin * gx; gy = spin * gy;
         if (${fracture ? "!damaged && " : ""}uDepthTex > 0.5 && eyeFar < 13.0 && (blocky > 0.5 || ore) && !macroRelief) {
           // Relevo de verdade: o olhar desce na textura até bater na pedra.
           vec3 v = toEye / eyeFar;
           vec2 slope = spin * vec2(dot(v, tu), dot(v, tv)) / max(0.3, dot(v, normalize(vWn)));
           // Nas camadas de minério, o alfa é a máscara do metal. As
           // pepitas sobressaem e os filões luminosos afundam na rocha.
           slope *= (ore ? -0.022 : -0.055) * (1.0 - smoothstep(8.0, 13.0, eyeFar)) / 7.0;
           float ray = 1.0;
           float was = 0.0;
           for (int i = 0; i < 7; i++) {
             float height = textureGrad(uAlbedo, vec3(buv, vLayer), gx, gy).a;
             if (vLayer == ${TEX.oreRift}.0) height = 1.0 - height;
             float gap = height - ray;
             // Volta a fração do passo que entrou na pedra: sem isso aparecem degraus.
             if (gap >= 0.0) { buv -= slope * gap / max(0.001, gap - was); break; }
             was = gap;
             ray -= 1.0 / 7.0;
             buv += slope;
           }
         }`}
         ${fracture ? `if (damaged) {
           float grid = vFault.x < .29 ? 4. : vFault.x < .54 ? 2. : 1.;
           buv = (floor(raw * grid) + .5) / grid;
           gx = vec2(.26/grid,0.); gy = vec2(0.,.26/grid);
         }` : ""}
         vec4 tex = textureGrad(uAlbedo, vec3(buv, vLayer), gx, gy);
         ${tree ? `if (vLayer == ${TEX.glass}.0 && tex.a < 0.5) discard;` : ""}
         // Na qualidade baixa o relevo só é lido em bloco que brilha sozinho.
         bool rich = ${far ? "false" : "uRich > 0.5 && eyeFar < 48.0"};
         vec4 rel = vec4(0.5, 0.5, 0.0, 0.0);
         if (rich || (gem && vLayer != ${TEX.oreCoal}.0 && vLayer != ${TEX.orePlate}.0) || ${isLayer(GLOWING)})
           rel = textureGrad(uRelief, vec3(buv, vLayer), gx, gy);
         vec3 patchColor = texture2D(uNoise, (vWp.xz + vWp.y * 0.7) * 0.013).rgb;
         float macro = patchColor.g;
         vec3 tone = vTint.rgb * vTint.rgb;
         // Na lateral do capim só a franja leva a cor do bioma; a terra fica como é.
         if (gem || ${isLayer([TEX.grassSide, TEX.holySide])}) tone = mix(vec3(1.0), tone, tex.a);
         diffuseColor.rgb = tex.rgb * tone * (0.7 + macro * 0.6);
         if (${isLayer([TEX.grass, TEX.moss, TEX.grassSide])}) {
           vec3 meadow = mix(vec3(0.52, 0.79, 1.06), vec3(0.94, 1.03, 0.89), patchColor.r);
           diffuseColor.rgb *= mix(vec3(1.0), meadow, vLayer == ${TEX.grassSide}.0 ? tex.a : 1.0);
         }
         if (${isLayer([TEX.leaf, TEX.needle])}) {
           diffuseColor.rgb *= mix(vec3(0.53, 0.63, 0.77), vec3(0.81, 0.9, 0.86), patchColor.b);
           ${far ? `
           if (vCrown >= 0.0) {
             vec4 crown = texture(uSprites, vec3(vCrownUV,24.0 + vCrown), -0.38);
             if (crown.a < 0.26) discard;
             bool trunk = crown.r > crown.g * 1.15;
             bool iced = vCrown == 2.0 && crown.b > 0.43;
             vec3 color = trunk || iced ? vec3(1.0) : mix(tone, vec3(1.0),0.16);
             diffuseColor.rgb = crown.rgb * color * (0.39 + 0.48 * patchColor.g);
           }
           ` : ""}
         }
         vec2 lean = vec2(0.0);
         ${far ? "" : `${SURFACE_COLOR}
         if (vEdges > 0.0 && eyeFar < 35.0 && !special) {
           // As faces coplanares continuam lisas. Só uma borda livre dobra a normal.
           vec4 code = mod(floor(vEdges / vec4(1.0,3.0,9.0,27.0)),3.0);
           vec2 edgeUV = fract(raw);
           vec4 span = vec4(edgeUV.x,1.0-edgeUV.x,edgeUV.y,1.0-edgeUV.y);
           vec4 exposed = 1.0 - step(vec4(0.4),abs(code-1.0));
           float abrasion = mix(0.018,0.076,reliefField.b);
           vec4 edge = (1.0 - smoothstep(vec4(0.0),vec4(abrasion),span)) * exposed;
           lean = vec2(edge.y-edge.x,edge.w-edge.z);
           if (natural || paving) {
             float irregular = 0.065 + max(0.0, reliefField.a-0.28) * 0.34;
             vec4 blendMask = (1.0 - smoothstep(vec4(0.0),vec4(irregular),span)) * step(vec4(1.5),code);
             float joint = max(max(blendMask.x,blendMask.y),max(blendMask.z,blendMask.w));
             vec3 seam = mix(vec3(0.055,0.036,0.018),vec3(0.14,0.135,0.11),reliefField.b);
             diffuseColor.rgb = mix(diffuseColor.rgb,seam,joint * fineWeight * 0.87);
           }
         }`}`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `vec2 bump = (rel.xy - 0.5) * 2.0 * ${far ? "0.6" : "1.15"};
         ${far ? "" : "bump = (bump * spin * blockMix + lean * 0.57) * (1.0 - smoothstep(24.0, 48.0, eyeFar)) + localBump;"}
         ${fracture ? "if (damaged) bump = vec2(0.);" : ""}
         vec3 wn = normalize(normalize(vWn) + tu * bump.x + tv * bump.y);
         normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `totalEmissiveRadiance += tex.rgb * tex.rgb * rel.a * 2.6 * ((gem || vLayer == ${TEX.royalMetal}.0) ? tone : vec3(1.0)) + diffuseColor.rgb * vLamp * uLamp;`,
      )
      .replace(
        "#include <aomap_fragment>",
        `${CLOUD_SHADE}
         float occ = vTint.a;
         reflectedLight.indirectDiffuse *= occ * occ * 0.55 + occ * 0.45;
         reflectedLight.directDiffuse *= 0.35 + 0.65 * occ;
         ${SOAK}
         ${far ? "" : `
         reflectedLight.directDiffuse *= cavity;
         if (rich && specular > 0.0) {
           vec3 look = normalize(toEye);
           vec3 halfway = normalize(look + uSunDir);
           float ndh = clamp(dot(wn,halfway),0.0,1.0);
           float gloss = clamp(specular + rel.b * 0.28,0.03,0.93);
           float rough = max(0.22,0.72 - gloss * 0.57);
           float a2 = rough * rough * rough * rough;
           float denom = ndh*ndh*(a2 - 1.0) + 1.0;
           float distribution = a2 / max(0.001,3.14159 * denom * denom);
           float fresh = pow(1.0 - clamp(dot(look,halfway),0.0,1.0),5.0);
           vec3 f0 = steel ? diffuseColor.rgb * 0.72 : vec3(0.043);
           vec3 fresnel = mix(f0,vec3(1.0),fresh);
           float visibility = clamp(dot(reflectedLight.directDiffuse, vec3(0.25,0.62,0.13)) /
             max(0.012,dot(diffuseColor.rgb,vec3(0.25,0.62,0.13))),0.0,1.15);
           reflectedLight.directDiffuse += fresnel * uSunGlow * visibility * distribution * gloss;
         }`}
         if (rich && rel.b > 0.0) {
         vec3 eye = normalize(cameraPosition - vWp);
         float glint = pow(max(0.0, dot(wn, normalize(eye + uSunDir))), 48.0) * rel.b;
         reflectedLight.directDiffuse += glint * dot(reflectedLight.directDiffuse, vec3(1.6)) * uSunGlow * 2.0;
         float skyShine = pow(1.0 - max(0.0, dot(wn, eye)), 4.0) * rel.b;
         reflectedLight.indirectDiffuse += skyShine * uLow * 0.35 * occ;
         }`,
      )
      .replace("#include <fog_fragment>", fracture ? FRACTURE_FINISH + FOG : FOG);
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
      .replace("#include <common>", `#include <common>\n${VERT_HEAD}\n${crown ? "uniform float uLeaf;" : "attribute vec4 aTall; uniform float uGrass;"} uniform float uTime; varying vec2 vUv2;`)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vec3 wPos = (modelMatrix * vec4(position, 1.0)).xyz;
         vLp = position; vWn = normal; vTint = aCol; vLamp = vec3(0.0); vLayer = floor(aExt.w * 255.0 + 0.5); vUv2 = aExt.xy;
         float gust = sin(uTime * 1.5 + wPos.x * 0.45 + wPos.z * 0.3) + 0.45 * sin(uTime * 3.7 + wPos.x * 1.7 + wPos.z);
         transformed.x += gust * aExt.z * 0.24;
         transformed.z += gust * aExt.z * 0.14;
         float away = distance(wPos.xz, cameraPosition.xz);
         ${crown ? `vTint.a *= 1.0 - smoothstep(uLeaf * 0.77, uLeaf, away);` : `
           transformed.y -= (aTall.w * 127.0 / 32.0 + 0.04) * step(0.01, aTall.w) * smoothstep(uGrass * 0.63, uGrass, away);`}
         vWp = wPos + transformed - position;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${FRAG_HEAD}\nuniform highp sampler2DArray uSprites; varying vec2 vUv2;`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${crown ? DITHER : ""}`)
      .replace(
        "#include <map_fragment>",
        `vec4 tex = texture(uSprites, vec3(vUv2, vLayer), -0.42);
         float soft = 1.0 + smoothstep(8.0, 60.0, vViewPosition.z) * 0.86;
         ${crown ? "soft *= smoothstep(0.0, 0.54, vTint.a);" : ""}
         if (tex.a * soft < ${crown ? "0.40" : "0.32"}) discard;
         diffuseColor.rgb = tex.rgb * vTint.rgb * vTint.rgb;
         ${crown ? `
           // Ramos externos filtram o sol em vez de parecerem fluorescentes.
           diffuseColor.rgb *= mix(vec3(0.34, 0.56, 0.80), vec3(0.78, 0.92, 0.95), vUv2.y);
         ` : `
           if (vLayer == ${SPRITE.grass}.0 || vLayer == ${SPRITE.tall}.0 || vLayer == ${SPRITE.fern}.0 || (vLayer >= 12.0 && vLayer < 18.0))
             diffuseColor.rgb *= mix(vec3(0.18, 0.36, 0.52), vec3(0.74, 0.87, 0.88), vUv2.y);
         `}`,
      )
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;")
      .replace(
        "#include <aomap_fragment>",
        `${CLOUD_SHADE}
         reflectedLight.indirectDiffuse *= vTint.a;
         ${crown ? "" : SOAK}
         vec3 toward = normalize(vWp - cameraPosition);
         float through = pow(max(0.0, dot(toward, uSunDir)), 3.0);
         reflectedLight.directDiffuse *= (0.22 + 0.78 * vTint.a) * (1.0 + through * 1.35);
         reflectedLight.indirectDiffuse += diffuseColor.rgb * uSunGlow * (0.19 * through * vTint.a);`,
      )
      .replace("#include <fog_fragment>", FOG);
  };
  return mat;
}
