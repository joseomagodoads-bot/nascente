import * as THREE from "three";
import type { SkyUniforms } from "@/game/atmosphere";
import { makeBlockTextures, makeNoiseTexture, makeSprites, type BlockTextures } from "@/game/textures";
import { Forge, jobId, work, type Job, type Made } from "@/game/forge";
import ForgeCrew from "@/game/forge.worker?worker&inline";
import { PAINT, TILE, meshChunk, type ChunkMeshes, type Mesh } from "@/game/mesher";
import { SITES } from "@/game/structures";
import { SOAK, SOAK_HEAD, SURFACE, waterMaterial } from "@/game/water";
import { CAVE_TOP, CHUNK, WORLD, chunkId, chunkX, chunkZ, type World } from "@/game/world";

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
uniform vec3 uSunDir; uniform vec3 uSunGlow; uniform vec3 uLow; uniform float uTime; uniform float uLamp; uniform float uCover; uniform float uDeep; uniform vec3 uHero; uniform float uRich; ${SOAK_HEAD}
varying vec3 vWp; varying vec3 vLp; varying vec3 vWn; varying vec3 vLamp; varying vec4 vTint; flat varying float vLayer;`;

const FOG = `
#ifdef USE_FOG
  vec3 seeDir = normalize(vWp - cameraPosition);
  float seeSun = pow(max(0.0, dot(seeDir, uSunDir)), 6.0);
  float haze = clamp((vFogDepth - fogNear) / (fogFar - fogNear), 0.0, 1.4);
  float fogFactor = 1.0 - exp(-haze * haze * 2.6);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, linearToOutputTexel(vec4(uSunGlow, 1.0)).rgb, seeSun * 0.5 * (1.0 - uDeep)), min(1.0, fogFactor));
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

type Page = { x: number; z: number; ctx: CanvasRenderingContext2D };

/** Desenha o mundo: pedaços detalhados por perto e relevo simplificado até o horizonte. Nada além disso existe na memória. */
export class Terrain {
  readonly noise = makeNoiseTexture();
  detail: Detail;
  /** Até onde o mundo já está montado em volta do herói. A neblina não passa daqui. */
  sight = 60;
  private readonly tex: BlockTextures;
  private readonly sprites = makeSprites();
  private readonly group = new THREE.Group();
  private readonly solid: THREE.Material;
  private readonly tree: THREE.Material;
  private readonly leaves: THREE.Material;
  private readonly grass: THREE.Material;
  private readonly far: THREE.Material;
  readonly waterMat: THREE.ShaderMaterial;
  private readonly water: THREE.Mesh;
  private readonly beam: THREE.Mesh;
  private readonly near = new Map<number, THREE.Mesh[]>();
  /** Malhas do subsolo, feitas só quando o herói desce ou chega perto de uma boca. */
  private readonly caves = new Map<number, THREE.Mesh[]>();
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
  private readonly grassFar = { value: 54 };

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
    this.tex = makeBlockTextures(Math.min(4, renderer.capabilities.getMaxAnisotropy()));
    sky.uNoise.value = this.noise;
    this.loaded = new THREE.DataTexture(new Uint8Array(LOOP * LOOP), LOOP, LOOP, THREE.RedFormat);
    this.loaded.needsUpdate = true;
    // 0 = terra firme: a água só aparece onde o relevo já é conhecido. A textura dá a volta a cada 1024 blocos.
    this.depth = new THREE.DataTexture(new Uint8Array(SURVEY * SURVEY), SURVEY, SURVEY, THREE.RedFormat);
    this.depth.wrapS = this.depth.wrapT = THREE.RepeatWrapping;
    this.depth.magFilter = this.depth.minFilter = THREE.LinearFilter;
    this.depth.needsUpdate = true;

    const shared = {
      ...sky, uAlbedo: { value: this.tex.albedo }, uRelief: { value: this.tex.relief }, uSprites: { value: this.sprites }, uHero: hero, uLoaded: { value: this.loaded },
      uRich: this.rich, uGrass: this.grassFar, uDepth: { value: this.depth },
    };
    this.solid = blockMaterial(shared, false, false);
    this.tree = blockMaterial(shared, true, false);
    this.far = blockMaterial(shared, false, true);
    this.leaves = spriteMaterial(shared, true);
    this.grass = spriteMaterial(shared, false);
    this.waterMat = waterMaterial(sky, this.depth, this.rich);
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 18, 18).rotateX(-Math.PI / 2), this.waterMat);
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

    this.group.add(this.sites);
    scene.add(this.group, this.water, this.beam);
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
    if (mat === this.grass) g.setAttribute("aTall", g.getAttribute("normal"));
    g.setAttribute("aCol", new THREE.BufferAttribute(m.col, 4, true));
    g.setAttribute("aExt", new THREE.BufferAttribute(m.ext, 4, true));
    g.setIndex(new THREE.BufferAttribute(m.idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(m.ball[0], m.ball[1], m.ball[2]), m.ball[3] + 0.5);
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(m.at[0], 0, m.at[1]);
    mesh.updateMatrix();
    mesh.castShadow = casts;
    mesh.receiveShadow = mat !== this.far;
    mesh.matrixAutoUpdate = false;
    // Capim primeiro: perto da lente ele tapa o chão, e o chão tapado não é pintado.
    mesh.renderOrder = mat === this.grass ? -1 : mat === this.leaves ? 1 : 0;
    return mesh;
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

  /** Prepara o que cerca o jogador antes do primeiro quadro. */
  warm(x: number, z: number, y = 99) {
    this.at = "";
    this.sight = 60;
    this.planCaves(x, y, z);
    for (const id of this.wantCave.splice(0)) this.now({ t: "cave", x: chunkX(id), z: chunkZ(id) });
    this.plan(x, z);
    for (const id of this.wantNear.filter((i) => span(i, x, z) < 30)) this.now(this.nearJob(id));
    this.wantNear = this.wantNear.filter((i) => !this.near.has(i));
  }

  update(x: number, z: number, camera: THREE.Vector3, dt: number, y = 99) {
    this.plan(x, z);
    this.planCaves(x, y, z);
    for (const id of this.dirty) {
      this.now(this.nearJob(id));
      if (this.caves.has(id)) this.now({ t: "cave", x: chunkX(id), z: chunkZ(id) });
    }
    this.dirty.clear();

    if (this.forge.apart) {
      // Mandar a malha para a placa também custa: no máximo duas por quadro.
      for (let i = 0; i < 2; i++) {
        const made = this.forge.take();
        if (!made) break;
        this.accept(made, x, z);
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
    this.water.position.set(Math.round(camera.x / 50) * 50, SURFACE, Math.round(camera.z / 50) * 50);
  }

  private readonly tileBusy = new Set<number>();

  private nearJob(id: number): Job {
    return { t: "near", x: chunkX(id), z: chunkZ(id), lush: this.detail.lush };
  }

  private now(job: Job) {
    if (job.t === "near" || job.t === "cave") {
      const chunk = this.world.chunk(job.x, job.z);
      this.accept({ job, meshes: meshChunk(this.world, chunk, job.t === "cave", job.t === "near" ? job.lush : 1) }, 0, 0, true);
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
        job = { t: "cave", x: chunkX(id), z: chunkZ(id) };
      } else if (this.wantNear.length && (!this.wantFar.length || Math.min(...this.wantNear.map((i) => span(i, x, z))) < 44 || this.tiles.size > 12)) {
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
      this.wet(job.x, job.z, made.paint);
      return;
    }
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
    const reach = deep ? 4 : 2;
    this.wantCave = [];
    const mouths = deep ? [] : this.world.mouths(x, z, 50);
    if (deep || mouths.length) {
      for (let dz = -reach; dz <= reach; dz++) for (let dx = -reach; dx <= reach; dx++) {
        const a = deep ? cx + dx : Math.floor(mouths[0].x / CHUNK) + Math.sign(dx) * (Math.abs(dx) > 1 ? 1 : 0);
        const b = deep ? cz + dz : Math.floor(mouths[0].z / CHUNK) + Math.sign(dz) * (Math.abs(dz) > 1 ? 1 : 0);
        const id = chunkId(a, b);
        if (!this.caves.has(id) && !this.wantCave.includes(id) && !this.forge?.busy.has(jobId({ t: "cave", x: a, z: b }))) this.wantCave.push(id);
      }
      this.wantCave.sort((a, b) => span(a, x, z) - span(b, x, z));
    }
    for (const id of this.caves.keys()) if (span(id, x, z) > 6.5 * CHUNK) this.dropCave(id);
    // Lá no fundo não se vê o céu: poupa o aparelho de desenhar a superfície.
    const under = this.world.caveAt(x, y, z) > 0 && y < CAVE_TOP - 6 && this.world.mouths(x, z, 24).length === 0;
    if (under === this.under) return;
    this.under = under;
    for (const o of this.group.children) if (o.userData.cave !== true) o.visible = !under;
    this.water.visible = this.beam.visible = !under;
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
  }

  private dropCave(id: number) {
    for (const p of this.caves.get(id) ?? []) this.scrap(p);
    this.caves.delete(id);
  }

  private scrap(p: THREE.Mesh) {
    this.group.remove(p);
    p.geometry.dispose();
  }

  /** Quanto detalhe o aparelho aguenta. O horizonte continua lá. */
  setDetail(d: Detail, rich: boolean) {
    this.rich.value = rich ? 1 : 0;
    this.grassFar.value = Math.min(54, d.near * CHUNK - 8);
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
    this.beam.visible = !this.under && Math.hypot(this.beam.position.x - x, this.beam.position.z - z) < 760;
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

  private mark(id: number, v: number) {
    const data = this.loaded.image.data as Uint8Array;
    const i = (chunkX(id) & (LOOP - 1)) + (chunkZ(id) & (LOOP - 1)) * LOOP;
    if (data[i] === v) return;
    data[i] = v;
    this.loaded.needsUpdate = true;
  }

  /** Fundura da água de um quadro. Sem `paint`, volta a ser terra firme. */
  private wet(tx: number, tz: number, paint?: Uint8Array) {
    const data = this.depth.image.data as Uint8Array;
    const x0 = (tx & (PAGE - 1)) * PAINT;
    const z0 = (tz & (PAGE - 1)) * PAINT;
    for (let j = 0; j < PAINT; j++) for (let i = 0; i < PAINT; i++) data[x0 + i + (z0 + j) * SURVEY] = paint ? paint[(i + j * PAINT) * 4 + 3] : 0;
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
    for (const o of [...this.group.children, ...this.sites.children]) (o as THREE.Mesh).geometry?.dispose();
    this.scene.remove(this.group, this.water, this.beam);
    for (const m of [this.solid, this.tree, this.leaves, this.grass, this.far, this.waterMat, this.beam.material as THREE.Material]) m.dispose();
    this.water.geometry.dispose();
    this.beam.geometry.dispose();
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
         vLp = position; vWp = (modelMatrix * vec4(position, 1.0)).xyz; vWn = normal; vTint = aCol; vLayer = floor(aExt.w * 255.0 + 0.5);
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
         vec2 buv = an.y > 0.6 ? vLp.xz : an.x > an.z ? vLp.zy : vLp.xy;
         if (vLayer == 17.0 || vLayer == 43.0) buv += vec2(uTime * 0.02, sin(uTime * 0.3 + vLp.x * 0.5) * 0.06);
         vec4 tex = texture(uAlbedo, vec3(buv, vLayer));
         // Na qualidade baixa o relevo só é lido em bloco que brilha sozinho.
         bool rich = uRich > 0.5;
         vec4 rel = vec4(0.5, 0.5, 0.0, 0.0);
         if (rich || vLayer == 17.0 || vLayer == 25.0 || vLayer == 32.0 || vLayer == 35.0 || vLayer == 37.0 || vLayer == 42.0 || vLayer == 46.0 || vLayer == 48.0) rel = texture(uRelief, vec3(buv, vLayer));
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
         ${SOAK}
         if (rich) {
         vec3 eye = normalize(cameraPosition - vWp);
         float glint = pow(max(0.0, dot(wn, normalize(eye + uSunDir))), 48.0) * rel.b;
         reflectedLight.directDiffuse += glint * dot(reflectedLight.directDiffuse, vec3(1.6)) * uSunGlow * 2.0;
         float skyShine = pow(1.0 - max(0.0, dot(wn, eye)), 4.0) * rel.b;
         reflectedLight.indirectDiffuse += skyShine * uLow * 0.35 * occ;
         }`,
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
      .replace("#include <common>", `#include <common>\n${VERT_HEAD}\n${crown ? "" : "attribute vec4 aTall; uniform float uGrass;"} uniform float uTime; varying vec2 vUv2;`)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vec3 wPos = (modelMatrix * vec4(position, 1.0)).xyz;
         vLp = position; vWn = normal; vTint = aCol; vLamp = vec3(0.0); vLayer = floor(aExt.w * 255.0 + 0.5); vUv2 = aExt.xy;
         float gust = sin(uTime * 1.5 + wPos.x * 0.45 + wPos.z * 0.3) + 0.45 * sin(uTime * 3.7 + wPos.x * 1.7 + wPos.z);
         transformed.x += gust * aExt.z * 0.24;
         transformed.z += gust * aExt.z * 0.14;
         ${crown ? "" : `float away = distance(wPos.xz, cameraPosition.xz);
           transformed.y -= (aTall.w * 127.0 / 32.0 + 0.04) * step(0.01, aTall.w) * smoothstep(uGrass * 0.63, uGrass, away);`}
         vWp = wPos + transformed - position;`,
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
         ${crown ? "" : SOAK}
         vec3 toward = normalize(vWp - cameraPosition);
         float through = pow(max(0.0, dot(toward, uSunDir)), 3.0);
         reflectedLight.directDiffuse *= (0.45 + 0.55 * vTint.a) * (1.0 + through * 1.8);`,
      )
      .replace("#include <fog_fragment>", FOG);
  };
  return mat;
}
