import * as THREE from "three";
import {
  BIOMES,
  BLOCKS,
  MONSTER_KINDS,
  MONSTERS,
  RANKS,
  RANK_COLOR,
  RANK_MUL,
  SKILL_MUL,
  SPAWNS,
  biomeDrop,
  blockIndex,
  raceById,
  rankIndex,
  rollMonsterRank,
  skillById,
  xpNeed,
  type BiomeId,
  type HudSnap,
  type MonsterKind,
  type Rank,
  type Soul,
} from "@/game/content";
import { createAudio, type AudioBus } from "@/game/audio";
import { writeSave, type Save } from "@/game/save";
import { CHUNK, CHUNKS, SPAWN_X, SPAWN_Z, World } from "@/game/world";
import { makeCreature, makeHero, poseHero, type Rig } from "@/game/creatures";
import { SWORD_CLIPS, sampleClip, skillClipId } from "@/game/motion";

export type ControlsProbe = {
  getYaw: () => number;
  getSpeed: () => number;
  setKeys: (codes: string[]) => void;
  getWild?: () => number;
  getAhead?: () => number;
  getCam?: () => number;
  getPos?: () => { x: number; z: number };
  getFrame?: () => { dist: number; fov: number; aspect: number; px: number; feet: number; head: number };
};

declare global {
  interface Window {
    __controlsTest?: ControlsProbe;
  }
}

type Mob = {
  id: number;
  kind: MonsterKind;
  name: string;
  rank: Rank;
  team: "wild" | "ally";
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  max: number;
  alive: boolean;
  cd: number;
  slow: number;
  aggro: boolean;
  homeX: number;
  homeZ: number;
  wander: number;
  wx: number;
  wz: number;
  hurt: number;
  dying: number;
  wait: number;
  ally: number;
  mesh: THREE.Group;
  rig: Rig;
  crown: number;
  scale: number;
  gem: THREE.Mesh;
};

type Bolt = {
  alive: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  dmg: number;
  team: "player" | "wild";
  life: number;
  radius: number;
  knock: number;
  mesh: THREE.Mesh;
};

type Floater = {
  el: HTMLDivElement;
  x: number;
  y: number;
  z: number;
  life: number;
  vy: number;
};

type Cell = { x: number; y: number; z: number };

const DT = 1 / 60;
const VIEW = 3;

export class NascenteEngine {
  readonly save: Save;
  readonly stick = { x: 0, y: 0 };
  /** -1 gira a câmera à esquerda, +1 à direita. O toque segura o valor. */
  camNudge = 0;
  paused = false;

  private readonly canvas: HTMLCanvasElement;
  private readonly floatRoot: HTMLElement;
  private readonly mapCanvas: HTMLCanvasElement;
  private readonly onHud: (h: HudSnap) => void;
  private readonly world: World;
  private readonly audio: AudioBus;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly timer = new THREE.Timer();
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2(0, 0.08);
  private readonly desired = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly proj = new THREE.Vector3();
  private readonly terrainMat: THREE.MeshLambertMaterial;
  private readonly glowMat: THREE.MeshBasicMaterial;
  private readonly waterMat: THREE.MeshBasicMaterial;
  private readonly chunks = new Map<string, { group: THREE.Group; geos: THREE.BufferGeometry[] }>();
  private readonly dirty = new Set<string>();
  private readonly active = new Set<string>();
  private readonly keys = new Set<string>();
  private readonly down = new Set<string>();
  private readonly prev = new Set<string>();
  private probe: Set<string> | null = null;
  private readonly req = { attack: false, skill: -1, jump: false, place: false, brk: false, build: false, dodge: false };
  private velX = 0;
  private velZ = 0;
  private lastIX = 0;
  private lastIY = 0;
  private lastStickAt = -1;
  private dodgeX = 0;
  private dodgeY = 0;
  private dodgeAim = false;
  private pivot!: THREE.Group;
  private readonly tip = new THREE.Vector3();
  private readonly trail: number[] = [];
  private trailGeo!: THREE.BufferGeometry;
  private trailMesh!: THREE.Mesh;
  private readonly hero: THREE.Group;
  private readonly heroRig: Rig;
  private readonly ring: THREE.Mesh;
  private readonly reach: THREE.Mesh;
  private readonly ghost: THREE.Mesh;
  private readonly flame: THREE.Mesh;
  private readonly mobs: Mob[] = [];
  private readonly bolts: Bolt[] = [];
  private readonly floaters: Floater[] = [];
  private readonly mapImg: HTMLCanvasElement;
  private camYaw = 0;
  private camFree = 0;
  private camDist = 5.1;
  private dragX = 0;
  private dragging = false;
  private dragMoved = 0;
  private lookId = -1;
  private readonly fingers = new Map<number, { x: number; y: number }>();
  private pinch = 0;
  private camTuned = false;
  private readonly pings: HTMLDivElement[] = [];
  private acc = 0;
  private t = 0;
  private planar = 0;
  private hudT = 0;
  private saveT = 0;
  private spawnT = 0.4;
  private shake = 0;
  private toast = "";
  private toastT = 0;
  private build = false;
  private block = 0;
  private aimPlace: Cell | null = null;
  private aimBreak: Cell | null = null;
  private nextId = 1;
  private disposed = false;
  private fog!: THREE.Fog;
  private readonly fogTarget = new THREE.Color();
  private readonly dashHit = new Set<number>();
  private dashDmg = 12;
  private readonly onKeyDown: (e: KeyboardEvent) => void;
  private readonly onKeyUp: (e: KeyboardEvent) => void;
  private readonly onBlur: () => void;
  private readonly onPointerDown: (e: PointerEvent) => void;
  private readonly onPointerMove: (e: PointerEvent) => void;
  private readonly onPointerUp: (e: PointerEvent) => void;
  private readonly onWheel: (e: WheelEvent) => void;
  private readonly onContext: (e: Event) => void;
  private readonly onResize: () => void;
  private readonly ro: ResizeObserver;

  private player = {
    x: SPAWN_X,
    y: 6,
    z: SPAWN_Z,
    yaw: 0,
    vy: 0,
    grounded: true,
    hp: 120,
    maxHp: 120,
    level: 1,
    xp: 0,
    attackCd: 0,
    skillCd: [0, 0, 0],
    dashT: 0,
    dashX: 0,
    dashZ: 0,
    dmgMul: 1,
    speedMul: 1,
    dr: 0,
    visual: 1.08,
    buffT: 0,
    buff: "",
    invuln: 0,
    hurt: 0,
    dead: false,
    deadT: 0,
    deadText: "",
    swing: 0,
    rollT: 0,
    rollCd: 0,
    rollX: 0,
    rollZ: 0,
    rollDur: 0.44,
    rollKind: "f" as "f" | "b" | "l" | "r",
    poseT: 0,
    poseDur: 0.36,
    motion: 0,
    clip: "slash",
    combo: 0,
    comboT: 0,
    killer: -1,
  };

  constructor(
    canvas: HTMLCanvasElement,
    floatRoot: HTMLElement,
    mapCanvas: HTMLCanvasElement,
    save: Save,
    onHud: (h: HudSnap) => void,
  ) {
    this.canvas = canvas;
    this.floatRoot = floatRoot;
    this.mapCanvas = mapCanvas;
    this.save = save;
    this.onHud = onHud;
    this.world = new World(save.seed);
    this.world.loadEdits(save.placed, save.carved);
    this.audio = createAudio();
    this.player.x = save.x || SPAWN_X;
    this.player.y = save.y || 6;
    this.player.z = save.z || SPAWN_Z;
    this.player.yaw = save.yaw || 0;
    this.camYaw = save.cam || 0;
    this.player.level = save.level || 1;
    this.player.xp = save.xp || 0;
    this.recomputeMax(false);
    this.player.hp = Math.min(this.player.maxHp, save.hp > 0 && save.hp < 9000 ? save.hp : this.player.maxHp);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setClearColor(0xb7cbb8, 1);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.05, 80);
    this.fog = new THREE.Fog(0xb7cbb8, 5, 14);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0xb7cbb8);
    this.scene.add(new THREE.HemisphereLight(0xfff4e4, 0x3a3328, 1.25));
    const dir = new THREE.DirectionalLight(0xffe2c4, 1.45);
    dir.position.set(30, 50, 18);
    this.scene.add(dir);

    this.terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.waterMat = new THREE.MeshBasicMaterial({
      color: 0x2a5e58,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const race = raceById(save.soul.race);
    const hero = makeHero(race.cloth, race.skin, 0xd8d2c6);
    this.hero = hero.group;
    this.hero.position.y = -0.92;
    this.pivot = new THREE.Group();
    this.pivot.rotation.order = "YXZ";
    this.pivot.add(this.hero);
    this.heroRig = hero.rig;
    this.scene.add(this.pivot);
    const trailN = 18;
    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(trailN * 2 * 3), 3));
    const trailIndex: number[] = [];
    for (let i = 0; i < trailN - 1; i++) {
      const a = i * 2;
      trailIndex.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    this.trailGeo.setIndex(trailIndex);
    this.trailGeo.setDrawRange(0, 0);
    this.trailMesh = new THREE.Mesh(
      this.trailGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfff0cc,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.trailMesh.frustumCulled = false;
    this.trailMesh.visible = false;
    this.scene.add(this.trailMesh);

    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.78, 22),
      new THREE.MeshBasicMaterial({ color: 0xd06a32, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.scene.add(this.ring);

    this.reach = new THREE.Mesh(
      new THREE.RingGeometry(2.05, 2.22, 40),
      new THREE.MeshBasicMaterial({
        color: 0xf3ead7,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    this.reach.rotation.x = -Math.PI / 2;
    this.scene.add(this.reach);

    this.ghost = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 1.02, 1.02),
      new THREE.MeshBasicMaterial({ color: 0xf3ead7, transparent: true, opacity: 0.32, depthWrite: false }),
    );
    this.ghost.visible = false;
    this.scene.add(this.ghost);

    this.flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.7, 7),
      new THREE.MeshBasicMaterial({ color: 0xe07a3a }),
    );
    this.flame.position.set(SPAWN_X + 1.4, 6.45, SPAWN_Z + 0.2);
    this.scene.add(this.flame);
    const logs = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.16), new THREE.MeshLambertMaterial({ color: 0x6a4328 }));
    logs.position.set(SPAWN_X + 1.4, 6.1, SPAWN_Z + 0.2);
    logs.rotation.y = 0.6;
    this.scene.add(logs);

    const boltGeo = new THREE.SphereGeometry(0.18, 8, 6);
    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(boltGeo, new THREE.MeshBasicMaterial({ color: 0xf3ead7 }));
      mesh.visible = false;
      this.scene.add(mesh);
      this.bolts.push({
        alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dmg: 0, team: "player", life: 0, radius: 0.45, knock: 0, mesh,
      });
    }

    this.mapImg = document.createElement("canvas");
    this.mapImg.width = WORLD_PX;
    this.mapImg.height = WORLD_PX;
    this.paintMap();

    for (let i = 0; i < 5; i++) {
      const ping = document.createElement("div");
      ping.className = "ping";
      ping.style.display = "none";
      this.floatRoot.appendChild(ping);
      this.pings.push(ping);
    }

    this.player.y = this.world.floorY(this.player.x, this.player.z, this.player.y + 2);

    this.onKeyDown = (e) => {
      if (e.code === "Space" || e.code.startsWith("Arrow") || e.code === "KeyB") e.preventDefault();
      this.keys.add(e.code);
    };
    this.onKeyUp = (e) => this.keys.delete(e.code);
    this.onBlur = () => this.keys.clear();
    this.onPointerDown = (e) => {
      if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 2) return;
      e.preventDefault();
      this.audio.unlock();
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.fingers.size >= 2) {
        this.dragging = false;
        this.lookId = -1;
        this.pinch = this.fingerSpan();
      } else {
        this.dragging = true;
        this.dragMoved = 0;
        this.dragX = e.clientX;
        this.lookId = e.pointerId;
      }
      try {
        this.canvas.setPointerCapture?.(e.pointerId);
      } catch {
        /* um toque sintético ainda gira a câmera */
      }
    };
    this.onPointerMove = (e) => {
      if (!this.fingers.has(e.pointerId)) return;
      if (e.cancelable) e.preventDefault();
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.fingers.size >= 2) {
        const span = this.fingerSpan();
        if (this.pinch > 0) {
          this.camDist = Math.min(7.2, Math.max(3.8, this.camDist - (span - this.pinch) * 0.018));
        }
        this.pinch = span;
        return;
      }
      if (!this.dragging || e.pointerId !== this.lookId) return;
      const dx = e.clientX - this.dragX;
      this.dragX = e.clientX;
      this.dragMoved += Math.abs(dx);
      if (dx !== 0) {
        this.camYaw -= dx * 0.006;
        this.camFree = 1.6;
      }
    };
    this.onPointerUp = (e) => {
      const wasLook = e.pointerId === this.lookId;
      const moved = this.dragMoved;
      this.fingers.delete(e.pointerId);
      if (wasLook) {
        this.dragging = false;
        this.lookId = -1;
        const tap = e.type !== "pointercancel" && moved < 12 && (e.pointerType !== "mouse" || e.button === 0);
        if (tap) {
          if (this.build) this.req.place = true;
          else this.req.attack = true;
        }
      }
      if (this.fingers.size < 2) this.pinch = 0;
    };
    this.onWheel = (e) => {
      this.camDist = Math.min(7.2, Math.max(3.8, this.camDist + Math.sign(e.deltaY) * 0.22));
    };
    this.onContext = (e) => e.preventDefault();
    this.onResize = () => this.resize();
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    this.canvas.addEventListener("pointerdown", this.onPointerDown, { passive: false });
    this.canvas.addEventListener("pointermove", this.onPointerMove, { passive: false });
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerUp);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: true });
    this.canvas.addEventListener("contextmenu", this.onContext);
    this.ro = new ResizeObserver(this.onResize);
    this.ro.observe(this.canvas.parentElement ?? this.canvas);
    this.resize();
    this.timer.connect(document);
    this.wantChunks();
    for (let i = 0; i < 5; i++) this.spawnWild(true);
    for (let i = 0; i < 3; i++) this.spawnWild(false);
    window.__controlsTest = {
      getYaw: () => this.player.yaw,
      getSpeed: () => this.planar,
      setKeys: (codes) => {
        this.probe = new Set(codes);
      },
      getWild: () => this.mobs.filter((m) => m.team === "wild" && m.alive).length,
      getAhead: () => this.countAhead(),
      getCam: () => this.camYaw,
      getPos: () => ({ x: this.player.x, z: this.player.z }),
      getFrame: () => {
        const p = this.player;
        const head = this.proj.set(p.x, p.y + 1.7 * p.visual, p.z).project(this.camera);
        const hy = head.y;
        const feet = this.proj.set(p.x, p.y, p.z).project(this.camera);
        const pxH = Math.abs(hy - feet.y) * 0.5 * (this.canvas.clientHeight || 1);
        const h = this.canvas.clientHeight || 1;
        return {
          dist: +this.camDist.toFixed(2),
          fov: +this.camera.fov.toFixed(1),
          aspect: +this.camera.aspect.toFixed(2),
          px: Math.round(pxH),
          feet: Math.round((-feet.y * 0.5 + 0.5) * h),
          head: Math.round((-hy * 0.5 + 0.5) * h),
        };
      },
    };
    this.pushHud(true);
    this.renderer.setAnimationLoop(() => this.frame());
  }

  unlock() {
    this.audio.unlock();
  }
  requestAttack() {
    this.req.attack = true;
  }
  requestSkill(i: number) {
    this.req.skill = i;
  }
  requestJump() {
    this.req.jump = true;
  }
  requestDodge(x?: number, y?: number) {
    this.req.dodge = true;
    if (typeof x === "number" && typeof y === "number") {
      this.dodgeAim = true;
      this.dodgeX = x;
      this.dodgeY = y;
    } else this.dodgeAim = false;
  }
  requestPlace() {
    this.req.place = true;
  }
  requestBreak() {
    this.req.brk = true;
  }
  requestBuild() {
    this.req.build = true;
  }
  selectBlock(i: number) {
    if (i >= 0 && i < BLOCKS.length) this.block = i;
  }

  reborn(soul: Soul) {
    this.save.soul = soul;
    this.save.level = 1;
    this.save.xp = 0;
    this.player.level = 1;
    this.player.xp = 0;
    this.player.dead = false;
    this.player.buffT = 0;
    this.player.dmgMul = 1;
    this.player.speedMul = 1;
    this.player.dr = 0;
    this.player.visual = 1;
    this.player.buff = "";
    this.recomputeMax(true);
    this.player.x = SPAWN_X;
    this.player.z = SPAWN_Z;
    this.player.y = this.world.floorY(SPAWN_X, SPAWN_Z, 12);
    this.player.yaw = 0;
    this.say("Uma alma nova. O mundo não esqueceu.");
    this.swapHero();
    this.pushHud(true);
    this.persist();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.timer.disconnect();
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointercancel", this.onPointerUp);
    this.canvas.removeEventListener("wheel", this.onWheel);
    this.canvas.removeEventListener("contextmenu", this.onContext);
    this.ro.disconnect();
    if (window.__controlsTest?.getYaw === this.boundYaw) delete window.__controlsTest;
    for (const c of this.chunks.values()) {
      for (const g of c.geos) g.dispose();
    }
    for (const ping of this.pings) ping.remove();
    this.renderer.dispose();
    this.persist();
  }

  private boundYaw = () => this.player.yaw;

  private swapHero() {
    const race = raceById(this.save.soul.race);
    const next = makeHero(race.cloth, race.skin, 0xd8d2c6);
    this.hero.clear();
    for (const child of [...next.group.children]) this.hero.add(child);
    this.heroRig.legs = next.rig.legs;
    this.heroRig.arm = next.rig.arm;
    this.heroRig.hero = next.rig.hero;
  }

  private recomputeMax(fill: boolean) {
    const race = raceById(this.save.soul.race);
    this.player.maxHp = Math.round(118 * race.hp + (this.player.level - 1) * 16);
    if (fill) this.player.hp = this.player.maxHp;
  }

  private resize() {
    const parent = this.canvas.parentElement ?? this.canvas;
    const w = parent.clientWidth || 1;
    const h = parent.clientHeight || 1;
    const dprCap = w < 820 ? 1.25 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    this.renderer.setSize(w, h, false);
    const aspect = w / Math.max(1, h);
    this.camera.aspect = aspect;
    if (w < 64 || h < 64) {
      this.camera.updateProjectionMatrix();
      return;
    }
    this.camera.fov = aspect < 0.9 ? 40 : 42;
    if (!this.camTuned) this.camDist = aspect < 0.9 ? 5.05 : 6.4;
    this.camTuned = true;
    this.camera.updateProjectionMatrix();
  }

  private fingerSpan() {
    const pts = [...this.fingers.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  private countAhead() {
    const fx = -Math.sin(this.camYaw);
    const fz = -Math.cos(this.camYaw);
    let n = 0;
    for (const m of this.mobs) {
      if (!m.alive || m.team !== "wild") continue;
      const dx = m.x - this.player.x;
      const dz = m.z - this.player.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1 || dist > 22) continue;
      if ((dx * fx + dz * fz) / dist > 0.25) n += 1;
    }
    return n;
  }

  private paintMap() {
    const ctx = this.mapImg.getContext("2d");
    if (!ctx) return;
    const img = ctx.createImageData(WORLD_PX, WORLD_PX);
    for (let z = 0; z < WORLD_PX; z++) {
      for (let x = 0; x < WORLD_PX; x++) {
        const id = this.world.biomeId(x, z);
        const biome = BIOMES.find((b) => b.id === id)!;
        const i = (z * WORLD_PX + x) * 4;
        img.data[i] = Math.round(biome.top[0] * 255);
        img.data[i + 1] = Math.round(biome.top[1] * 255);
        img.data[i + 2] = Math.round(biome.top[2] * 255);
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  private frame() {
    if (this.disposed) return;
    this.timer.update();
    let delta = this.timer.getDelta();
    if (delta > 0.1) delta = 0.1;
    this.acc += delta;
    let steps = 0;
    if (!this.paused) {
      while (this.acc >= DT && steps < 5) {
        this.step(DT);
        this.acc -= DT;
        steps++;
      }
    } else this.acc = 0;
    this.buildBudget(2);
    this.renderWorld(delta);
  }

  private collectInput() {
    this.down.clear();
    const src = this.probe ?? this.keys;
    for (const k of src) this.down.add(k);
  }

  private edge(code: string) {
    return this.down.has(code) && !this.prev.has(code);
  }

  private held(code: string) {
    return this.down.has(code);
  }

  private step(dt: number) {
    this.t += dt;
    this.collectInput();
    if (this.camFree > 0) this.camFree = Math.max(0, this.camFree - dt);
    if (this.held("KeyQ")) {
      this.camYaw += 1.7 * dt;
      this.camFree = 0.35;
    }
    if (this.held("KeyE")) {
      this.camYaw -= 1.7 * dt;
      this.camFree = 0.35;
    }
    if (this.edge("KeyF")) this.req.attack = true;
    if (this.edge("Digit1")) this.req.skill = 0;
    if (this.edge("Digit2")) this.req.skill = 1;
    if (this.edge("Digit3")) this.req.skill = 2;
    if (this.edge("Space")) this.req.jump = true;
    if (this.edge("ShiftLeft") || this.edge("ShiftRight")) this.req.dodge = true;
    if (this.edge("KeyB")) this.req.build = true;
    if (this.edge("KeyX")) this.req.brk = true;
    if (this.edge("KeyG")) this.req.place = true;

    if (this.req.build) {
      this.build = !this.build;
      this.say(this.build ? "Construção" : "Combate");
    }

    const p = this.player;
    for (let i = 0; i < 3; i++) p.skillCd[i] = Math.max(0, p.skillCd[i] - dt);
    p.attackCd = Math.max(0, p.attackCd - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.hurt = Math.max(0, p.hurt - dt);
    p.swing = Math.max(0, p.swing - dt * 3.2);
    p.rollCd = Math.max(0, p.rollCd - dt);
    p.comboT = Math.max(0, p.comboT - dt);
    if (p.poseT > 0) {
      p.poseT += dt / Math.max(0.16, p.poseDur);
      if (p.poseT >= 1) p.poseT = 0;
    }
    if (p.buffT > 0) {
      p.buffT -= dt;
      if (p.buffT <= 0) {
        p.dmgMul = 1;
        p.speedMul = 1;
        p.dr = 0;
        p.visual = 1.08;
        p.buff = "";
      }
    }
    if (this.toastT > 0) this.toastT -= dt;

    if (p.dead) {
      p.deadT -= dt;
      this.planar = 0;
      if (p.deadT <= 0) this.respawn();
    } else {
      if (this.req.dodge) this.startRoll();
      this.movePlayer(dt);
      if (this.req.jump && p.grounded && p.dashT <= 0) {
        p.vy = 8.2;
        p.grounded = false;
      }
      if (this.req.attack) this.basicAttack();
      if (this.req.skill >= 0) this.cast(this.req.skill);
      if (this.build && this.req.place) this.doPlace();
      if (this.build && this.req.brk) this.doBreak();
      const race = raceById(this.save.soul.race);
      if (race.id === "pantano") p.hp = Math.min(p.maxHp, p.hp + dt * 1.4);
    }

    this.updateMobs(dt);
    this.updateBolts(dt);
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 1.35;
      const wild = this.mobs.filter((m) => m.team === "wild" && m.alive).length;
      const cap = 6 + Math.min(4, Math.floor(p.level / 2));
      if (wild < cap) this.spawnWild(this.camera.aspect < 0.9 || Math.random() < 0.6);
    }

    this.req.attack = false;
    this.req.skill = -1;
    this.req.jump = false;
    this.req.place = false;
    this.req.brk = false;
    this.req.build = false;
    this.req.dodge = false;
    this.prev.clear();
    for (const k of this.down) this.prev.add(k);

    this.hudT += dt;
    this.saveT += dt;
    if (this.hudT >= 0.1) {
      this.hudT = 0;
      this.pushHud(false);
      this.drawMinimap();
    }
    if (this.saveT >= 4) {
      this.saveT = 0;
      this.persist();
    }
  }

  private movePlayer(dt: number) {
    const p = this.player;
    const race = raceById(this.save.soul.race);
    let ix = this.stick.x;
    let iy = this.stick.y;
    if (this.held("KeyA") || this.held("ArrowLeft")) ix -= 1;
    if (this.held("KeyD") || this.held("ArrowRight")) ix += 1;
    if (this.held("KeyW") || this.held("ArrowUp")) iy += 1;
    if (this.held("KeyS") || this.held("ArrowDown")) iy -= 1;
    const heldLen = Math.hypot(ix, iy);
    if (heldLen > 0.2) {
      this.lastIX = ix / Math.max(1, heldLen);
      this.lastIY = iy / Math.max(1, heldLen);
      this.lastStickAt = this.t;
    }
    if (p.rollT > 0) {
      p.rollT -= dt;
      const speed = p.rollKind === "b" ? 10 : p.rollKind === "f" ? 15 : 13;
      this.tryAxis(p.x + p.rollX * speed * dt, p.z, true);
      this.tryAxis(p.x, p.z + p.rollZ * speed * dt, false);
      this.planar = speed;
      this.velX = 0;
      this.velZ = 0;
    } else {
      const len = Math.hypot(ix, iy);
      if (len > 1) {
        ix /= len;
        iy /= len;
      }
      const lookX = -Math.sin(this.camYaw);
      const lookZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);
      let mx = 0;
      let mz = 0;
      if (p.dashT > 0) {
        p.dashT -= dt;
        mx = p.dashX;
        mz = p.dashZ;
      } else if (ix !== 0 || iy !== 0) {
        mx = lookX * iy + rightX * ix;
        mz = lookZ * iy + rightZ * ix;
        const wish = Math.atan2(-mx, -mz);
        const diff = Math.atan2(Math.sin(wish - p.yaw), Math.cos(wish - p.yaw));
        p.yaw += diff * Math.min(1, 14 * dt);
        if (this.camFree <= 0 && iy > 0.62 && Math.abs(ix) < 0.5) {
          const cdiff = Math.atan2(Math.sin(wish - this.camYaw), Math.cos(wish - this.camYaw));
          this.camYaw += cdiff * Math.min(1, 1.4 * dt);
        }
      }
      const speed = 6.35 * race.spd * p.speedMul * (p.poseT > 0.08 && p.poseT < 0.62 ? 0.42 : 1);
      const moving = p.dashT > 0 || ix !== 0 || iy !== 0;
      const scale = p.dashT > 0 ? 22 : speed;
      const tvx = moving ? mx * scale : 0;
      const tvz = moving ? mz * scale : 0;
      const k = 1 - Math.exp(-dt * (p.dashT > 0 ? 26 : 11));
      this.velX += (tvx - this.velX) * k;
      this.velZ += (tvz - this.velZ) * k;
      const ox = p.x;
      const oz = p.z;
      if (Math.hypot(this.velX, this.velZ) > 0.04) {
        this.tryAxis(p.x + this.velX * dt, p.z, true);
        this.tryAxis(p.x, p.z + this.velZ * dt, false);
      }
      this.planar = Math.hypot(p.x - ox, p.z - oz) / dt;
      if (p.dashT > 0) this.dashHits();
    }

    const step = this.world.floorY(p.x, p.z, p.y + 1.05);
    if (step > p.y && step <= p.y + 1.05) p.y = step;
    if (p.grounded && p.vy <= 0) p.vy = 0;
    p.vy -= 34 * dt;
    p.y += p.vy * dt;
    const g = this.world.floorY(p.x, p.z, p.y + 0.08);
    if (p.y <= g) {
      p.y = g;
      p.vy = 0;
      p.grounded = true;
    } else p.grounded = false;
    if (p.y < -2) this.killPlayer("O chão sumiu.");
  }

  private tryAxis(nx: number, nz: number, xAxis: boolean) {
    const p = this.player;
    const h = this.world.floorY(xAxis ? nx : p.x, xAxis ? p.z : nz, p.y + 1.05);
    if (h > p.y + 1.05) return;
    if (xAxis) p.x = nx;
    else p.z = nz;
  }

  private startRoll() {
    const p = this.player;
    if (p.dead || p.rollT > 0 || p.rollCd > 0) {
      this.dodgeAim = false;
      return;
    }
    let ix = this.stick.x;
    let iy = this.stick.y;
    if (this.held("KeyA") || this.held("ArrowLeft")) ix -= 1;
    if (this.held("KeyD") || this.held("ArrowRight")) ix += 1;
    if (this.held("KeyW") || this.held("ArrowUp")) iy += 1;
    if (this.held("KeyS") || this.held("ArrowDown")) iy -= 1;
    if (this.dodgeAim) {
      ix = this.dodgeX;
      iy = this.dodgeY;
      this.dodgeAim = false;
    } else if (Math.hypot(ix, iy) < 0.22 && this.t - this.lastStickAt < 0.5) {
      ix = this.lastIX;
      iy = this.lastIY;
    }
    const aim = Math.hypot(ix, iy);
    const lookX = -Math.sin(this.camYaw);
    const lookZ = -Math.cos(this.camYaw);
    const rightX = Math.cos(this.camYaw);
    const rightZ = -Math.sin(this.camYaw);
    let rx = Math.sin(p.yaw);
    let rz = Math.cos(p.yaw);
    let kind: "f" | "b" | "l" | "r" = "b";
    if (aim > 0.22) {
      ix /= aim;
      iy /= aim;
      rx = lookX * iy + rightX * ix;
      rz = lookZ * iy + rightZ * ix;
      const n = Math.hypot(rx, rz) || 1;
      rx /= n;
      rz /= n;
      const ang = Math.abs(Math.atan2(ix, iy));
      if (ang < 0.85) kind = "f";
      else if (ang > 2.3) kind = "b";
      else kind = ix >= 0 ? "r" : "l";
    }
    p.rollKind = kind;
    p.rollX = rx;
    p.rollZ = rz;
    const dur = kind === "b" ? 0.32 : kind === "f" ? 0.44 : 0.4;
    p.rollDur = dur;
    p.rollT = dur;
    p.rollCd = kind === "b" ? 0.55 : 0.72;
    p.invuln = Math.max(p.invuln, kind === "b" ? 0.16 : 0.28);
    if (kind === "f") p.yaw = Math.atan2(-rx, -rz);
    p.poseT = 0;
    this.trail.length = 0;
  }

  private playClip(id: string, dur: number) {
    const p = this.player;
    p.clip = id;
    p.poseDur = dur;
    p.poseT = 0.001;
    p.swing = 1;
    this.trail.length = 0;
  }

  private paintTrail(active: boolean) {
    const tip = this.heroRig.hero?.swordTip;
    if (active && tip) {
      tip.getWorldPosition(this.tip);
      this.trail.push(this.tip.x, this.tip.y, this.tip.z);
      const max = 18 * 3;
      if (this.trail.length > max) this.trail.splice(0, this.trail.length - max);
    } else if (this.trail.length > 3) this.trail.splice(0, 3);
    else this.trail.length = 0;
    const n = Math.floor(this.trail.length / 3);
    if (n < 2) {
      this.trailMesh.visible = false;
      return;
    }
    const pos = this.trailGeo.getAttribute("position") as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < n; i++) {
      const x = this.trail[i * 3];
      const y = this.trail[i * 3 + 1];
      const z = this.trail[i * 3 + 2];
      const px = i > 0 ? this.trail[(i - 1) * 3] : x;
      const pz = i > 0 ? this.trail[(i - 1) * 3 + 2] : z;
      let dx = x - px;
      let dz = z - pz;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      const w = 0.03 + (i / n) * 0.2;
      const o = i * 6;
      arr[o] = x - dz * w;
      arr[o + 1] = y;
      arr[o + 2] = z + dx * w;
      arr[o + 3] = x + dz * w;
      arr[o + 4] = y + 0.03;
      arr[o + 5] = z - dx * w;
    }
    pos.needsUpdate = true;
    this.trailGeo.setDrawRange(0, (n - 1) * 6);
    this.trailGeo.computeBoundingSphere();
    this.trailMesh.visible = true;
  }

  private facePrey(range: number) {
    const p = this.player;
    const prey = this.nearestWild(range);
    if (!prey) return { fx: -Math.sin(p.yaw), fz: -Math.cos(p.yaw), dist: 99 };
    const dx = prey.x - p.x;
    const dz = prey.z - p.z;
    const dist = Math.hypot(dx, dz) || 1;
    const fx = dx / dist;
    const fz = dz / dist;
    return { fx, fz, dist };
  }

  private basicAttack() {
    const p = this.player;
    if (p.attackCd > 0 || p.dead || p.rollT > 0) return;
    const step = p.comboT > 0 ? (p.combo + 1) % SWORD_CLIPS.length : 0;
    p.combo = step;
    p.comboT = 0.62;
    const dur = step === 2 ? 0.5 : 0.36;
    p.attackCd = dur * 0.58;
    const aim = this.facePrey(3.3);
    if (aim.dist < 3.3) p.yaw = Math.atan2(-aim.fx, -aim.fz);
    this.playClip(SWORD_CLIPS[step], dur);
    if (aim.dist > 1.25 && aim.dist < 3.3) {
      const step = Math.min(0.7, aim.dist - 1.05);
      this.tryAxis(p.x + aim.fx * step, p.z, true);
      this.tryAxis(p.x, p.z + aim.fz * step, false);
    }
    const dmg = (13 + (p.level - 1) * 1.7) * raceById(this.save.soul.race).dmg * p.dmgMul * [1, 1.12, 1.45][p.combo];
    let hit = false;
    for (const m of this.mobs) {
      if (!m.alive || m.team !== "wild") continue;
      const dx = m.x - p.x;
      const dz = m.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 2.45 + m.scale * 0.2) continue;
      const dot = dist < 0.001 ? 1 : (dx * aim.fx + dz * aim.fz) / dist;
      if (dot < 0.15 && dist > 1.2) continue;
      this.hurtMob(m, dmg, aim.fx, aim.fz);
      hit = true;
    }
    if (hit) {
      this.audio.hit();
      this.shake = Math.max(this.shake, 0.07);
    }
  }

  private cast(index: number) {
    const p = this.player;
    const soul = this.save.soul.skills[index];
    if (!soul || p.skillCd[index] > 0 || p.dead || p.rollT > 0) return;
    const def = skillById(soul.id);
    const race = raceById(this.save.soul.race);
    p.skillCd[index] = def.cd * race.cdr * (1 - ["F", "D", "C", "B", "A", "S"].indexOf(soul.rank) * 0.025);
    const power = (def.ult ? 36 : 16) * SKILL_MUL[soul.rank] * (1 + (p.level - 1) * 0.07) * race.dmg * p.dmgMul;
    this.audio.cast(def.ult);
    const aim = this.facePrey(7);
    const fx = aim.fx;
    const fz = aim.fz;
    if (aim.dist < 8) p.yaw = Math.atan2(-fx, -fz);
    this.playClip(skillClipId(def.fx, def.ult), def.ult ? 0.62 : 0.46);
    if (def.fx === "dash") {
      p.dashT = 0.18;
      p.dashX = fx;
      p.dashZ = fz;
      p.swing = 1;
      this.dashDmg = power;
      this.dashHit.clear();
      return;
    }
    if (def.fx === "cone") {
      const range = def.id === "dreno" ? 3.1 : 3.5;
      let healed = 0;
      for (const m of this.mobs) {
        if (!this.inCone(m, range, 0.2)) continue;
        const dealt = this.hurtMob(m, power, fx, fz);
        if (def.id === "dreno") healed += dealt * 0.55;
      }
      if (healed > 0) this.heal(healed);
      return;
    }
    if (def.fx === "bolt") {
      const fast = def.id === "lamina" ? 20 : def.id === "gancho" ? 11 : 15;
      this.fire(p.x, p.y + 1.1, p.z, fx * fast, 0, fz * fast, power, "player", def.id === "gancho" ? 2.4 : 0.4);
      return;
    }
    if (def.fx === "nova") {
      const radius = def.id === "apocalipse" ? 6.4 : def.id === "sismo" ? 4.3 : 3.3;
      for (const m of this.mobs) {
        if (!m.alive || m.team !== "wild") continue;
        if (Math.hypot(m.x - p.x, m.z - p.z) <= radius + m.scale * 0.2) {
          this.hurtMob(m, power, m.x - p.x, m.z - p.z);
          if (def.ult) m.slow = Math.max(m.slow, 2.2);
        }
      }
      if (def.id === "sismo") {
        p.vy = 7.4;
        p.grounded = false;
      }
      this.shake = Math.max(this.shake, def.ult ? 0.45 : 0.2);
      return;
    }
    if (def.fx === "buff") {
      if (def.id === "muralha") this.applyBuff("Muralha", 4, { dr: 0.55 });
      else if (def.id === "colosso") {
        this.applyBuff("Colosso", 8, { dmg: 1.4, dr: 0.4, visual: 1.32 });
        this.heal(p.maxHp * 0.2);
      } else if (def.id === "ancestral") this.applyBuff("Fúria ancestral", 7, { dmg: 1.85, speed: 1.32 });
      else this.applyBuff("Fúria", 5, { dmg: 1.45, speed: 1.25 });
      return;
    }
    if (def.fx === "heal") {
      if (def.id === "sopro") {
        p.hp = p.maxHp;
        p.invuln = Math.max(p.invuln, 1.7);
        this.floatAt(p.x, p.y + 1.8, p.z, "intacto", "#f3ead7");
      } else {
        const amount = p.maxHp * 0.22 * SKILL_MUL[soul.rank];
        this.heal(amount);
      }
      return;
    }
    if (def.fx === "root") {
      const radius = def.ult ? 6.6 : 4.6;
      const slow = def.ult ? 3.3 : 2.6;
      for (const m of this.mobs) {
        if (!m.alive || m.team !== "wild") continue;
        if (Math.hypot(m.x - p.x, m.z - p.z) <= radius) {
          m.slow = Math.max(m.slow, slow);
          this.hurtMob(m, power * (def.ult ? 1 : 0.45), 0, 0);
        }
      }
      return;
    }
    if (def.fx === "execute") {
      const m = this.nearestWild(3.5);
      if (!m) return;
      const finisher = m.hp / m.max < 0.4 ? 2.7 : 1.15;
      this.hurtMob(m, power * finisher, fx, fz);
      return;
    }
    if (def.fx === "storm") {
      for (let i = -2; i <= 2; i++) {
        const a = p.yaw + i * 0.18;
        const dx = -Math.sin(a);
        const dz = -Math.cos(a);
        this.fire(p.x, p.y + 1.15, p.z, dx * 16, 0, dz * 16, power * 0.55, "player", 0.3);
      }
      return;
    }
    if (def.fx === "summon") this.summon();
  }

  private applyBuff(label: string, time: number, opts: { dmg?: number; speed?: number; dr?: number; visual?: number }) {
    const p = this.player;
    p.buff = label;
    p.buffT = time;
    p.dmgMul = opts.dmg ?? 1;
    p.speedMul = opts.speed ?? 1;
    p.dr = opts.dr ?? 0;
    p.visual = opts.visual ?? 1.08;
    this.say(label);
  }

  private heal(amount: number) {
    const p = this.player;
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + amount);
    const got = Math.round(p.hp - before);
    if (got > 0) this.floatAt(p.x, p.y + 1.7, p.z, `+${got}`, "#c9d6a4");
  }

  private inCone(m: Mob, range: number, minDot: number) {
    if (!m.alive || m.team !== "wild") return false;
    const p = this.player;
    const dx = m.x - p.x;
    const dz = m.z - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist > range + m.scale * 0.2) return false;
    const fx = -Math.sin(p.yaw);
    const fz = -Math.cos(p.yaw);
    const dot = dist < 0.001 ? 1 : (dx * fx + dz * fz) / dist;
    return dot >= minDot || dist < 1.15;
  }

  private dashHits() {
    const p = this.player;
    for (const m of this.mobs) {
      if (!m.alive || m.team !== "wild" || this.dashHit.has(m.id)) continue;
      if (Math.hypot(m.x - p.x, m.z - p.z) < 1.35 + m.scale * 0.15) {
        this.dashHit.add(m.id);
        this.hurtMob(m, this.dashDmg, p.dashX, p.dashZ);
      }
    }
  }

  private fire(x: number, y: number, z: number, vx: number, vy: number, vz: number, dmg: number, team: "player" | "wild", knock: number) {
    const b = this.bolts.find((n) => !n.alive);
    if (!b) return;
    b.alive = true;
    b.x = x;
    b.y = y;
    b.z = z;
    b.vx = vx;
    b.vy = vy;
    b.vz = vz;
    b.dmg = dmg;
    b.team = team;
    b.life = 1.35;
    b.knock = knock;
    b.mesh.visible = true;
    (b.mesh.material as THREE.MeshBasicMaterial).color.set(team === "player" ? 0xf3ead7 : 0xc44b3c);
  }

  private hurtMob(m: Mob, dmg: number, kx: number, kz: number): number {
    if (!m.alive || m.team !== "wild") return 0;
    const dealt = Math.max(1, dmg);
    m.hp -= dealt;
    m.hurt = 0.12;
    m.aggro = true;
    const len = Math.hypot(kx, kz) || 1;
    m.x += (kx / len) * 0.35;
    m.z += (kz / len) * 0.35;
    this.floatAt(m.x, m.y + m.crown, m.z, `${Math.round(dealt)}`, "#f3ead7");
    if (m.hp <= 0) this.killMob(m, true);
    return dealt;
  }

  private killMob(m: Mob, byPlayer: boolean) {
    if (!m.alive) return;
    m.alive = false;
    m.dying = 0.45;
    m.aggro = false;
    if (!byPlayer || m.team !== "wild") {
      m.wait = m.team === "ally" ? 999 : 3.5;
      return;
    }
    const def = MONSTERS[m.kind];
    const gain = Math.round(def.xp * (0.65 + rankIndex(m.rank) * 0.28));
    this.player.xp += gain;
    this.save.kills += 1;
    this.floatAt(m.x, m.y + m.crown + 0.3, m.z, `+${gain} xp`, "#e2b341");
    const ix = Math.floor(m.x);
    const iz = Math.floor(m.z);
    const drop = blockIndex(biomeDrop(this.world.biomeId(ix, iz)));
    this.save.bag[drop] = Math.min(200, (this.save.bag[drop] ?? 0) + 1);
    if (Math.random() < 0.45) this.save.bag[1] = Math.min(200, this.save.bag[1] + 1);
    if (Math.random() < 0.3) this.save.bag[2] = Math.min(200, this.save.bag[2] + 1);
    this.audio.hit();
    while (this.player.xp >= xpNeed(this.player.level)) {
      this.player.xp -= xpNeed(this.player.level);
      this.player.level += 1;
      this.recomputeMax(true);
      this.audio.level();
      this.say(`Nível ${this.player.level}`);
    }
    m.wait = 4 + Math.random() * 3;
  }

  private hurtPlayer(amount: number, killer: Mob | null) {
    const p = this.player;
    if (p.dead || p.invuln > 0) return;
    const dealt = Math.max(1, amount * (1 - p.dr));
    p.hp -= dealt;
    p.invuln = 0.38;
    p.hurt = 0.28;
    this.shake = Math.min(0.7, this.shake + 0.28);
    this.audio.hurt();
    this.floatAt(p.x, p.y + 1.8, p.z, `${Math.round(dealt)}`, "#c44b3c");
    if (killer) p.killer = killer.id;
    if (p.hp <= 0) {
      const name = killer ? `${killer.name} ${killer.rank}` : "O mundo";
      this.killPlayer(`${name} ficou com você.`);
      if (killer) this.onPlayerKilledBy(killer);
    }
  }

  private onPlayerKilledBy(killer: Mob) {
    const idx = MONSTER_KINDS.indexOf(killer.kind);
    if (idx < 0) return;
    this.save.threat[idx] = (this.save.threat[idx] ?? 0) + 1;
    const chance = Math.min(0.62, 0.12 + this.save.threat[idx] * 0.04);
    if (killer.alive && Math.random() < chance) this.promote(killer);
  }

  private promote(m: Mob) {
    const i = rankIndex(m.rank);
    if (i >= RANKS.length - 1) return;
    const next = RANKS[i + 1];
    const ratio = m.max > 0 ? m.hp / m.max : 1;
    m.rank = next;
    const def = MONSTERS[m.kind];
    m.max = Math.round(def.hp * RANK_MUL[next]);
    m.hp = Math.max(m.hp, m.max * ratio);
    m.scale = def.scale * (0.84 + rankIndex(next) * 0.07);
    m.mesh.scale.setScalar(m.scale);
    (m.gem.material as THREE.MeshBasicMaterial).color.set(RANK_COLOR[next]);
    this.say(`${m.name} subiu para ${next}`);
    this.floatAt(m.x, m.y + m.crown + 0.4, m.z, next, RANK_COLOR[next]);
  }

  private killPlayer(text: string) {
    const p = this.player;
    if (p.dead) return;
    p.dead = true;
    p.hp = 0;
    p.deadT = 2.6;
    p.deadText = text;
    this.save.deaths += 1;
    this.audio.die();
    this.persist();
  }

  private respawn() {
    const p = this.player;
    p.dead = false;
    p.hp = p.maxHp;
    p.x = SPAWN_X;
    p.z = SPAWN_Z;
    p.y = this.world.floorY(SPAWN_X, SPAWN_Z, 20);
    p.vy = 0;
    p.invuln = 2.2;
    p.killer = -1;
    this.say("A fogueira ainda está acesa.");
  }

  private summon() {
    let ally = this.mobs.find((m) => m.team === "ally");
    if (!ally) {
      ally = this.createMob("lobo", "C", "ally");
      this.mobs.push(ally);
    }
    const spot = this.findSpot(2.2, 3.2) ?? { x: this.player.x + 1.2, y: this.player.y, z: this.player.z };
    this.placeMob(ally, "lobo", "B", "ally", spot.x, spot.y, spot.z, "Lobo chamado");
    ally.ally = 16;
    ally.max = 90;
    ally.hp = 90;
    this.say("Um lobo atende.");
  }

  private updateMobs(dt: number) {
    const p = this.player;
    for (const m of this.mobs) {
      if (!m.alive) {
        m.dying -= dt;
        m.wait -= dt;
        if (m.team === "wild" && m.wait <= 0 && m.dying <= 0) this.relocate(m);
        continue;
      }
      m.cd = Math.max(0, m.cd - dt);
      m.slow = Math.max(0, m.slow - dt);
      m.hurt = Math.max(0, m.hurt - dt);
      if (m.team === "ally") {
        m.ally -= dt;
        if (m.ally <= 0) {
          this.killMob(m, false);
          continue;
        }
      }
      const target = this.pickTarget(m);
      let tx = m.wx;
      let tz = m.wz;
      let chasing = false;
      if (target) {
        const dist = Math.hypot(target.x - m.x, target.z - m.z);
        const leash = Math.hypot(m.x - m.homeX, m.z - m.homeZ);
        const def = MONSTERS[m.kind];
        if (m.team === "wild" && leash > 26 && dist > 4) {
          m.aggro = false;
        }
        if (m.team === "ally" || m.aggro || dist < def.aggro * (0.9 + rankIndex(m.rank) * 0.04)) {
          if (m.team === "wild") m.aggro = true;
          chasing = true;
          tx = target.x;
          tz = target.z;
          if (dist < def.range + m.scale * 0.15 && m.cd <= 0 && !(target === p && p.dead)) {
            m.cd = def.ranged ? 1.7 : 1.12;
            if (def.ranged && dist > 2.2) {
              const dx = target.x - m.x;
              const dz = target.z - m.z;
              const len = Math.hypot(dx, dz) || 1;
              this.fire(m.x, m.y + 1.1, m.z, (dx / len) * 9, 0.2, (dz / len) * 9, def.dmg * RANK_MUL[m.rank], "wild", 0.2);
            } else if (dist < def.range + 0.3) {
              if (target === p) this.hurtPlayer(def.dmg * RANK_MUL[m.rank], m);
              else if ("hp" in target && target !== p) {
                const ally = target as Mob;
                ally.hp -= def.dmg * RANK_MUL[m.rank] * 0.6;
                if (ally.hp <= 0) this.killMob(ally, false);
              }
            }
          }
        }
      }
      if (!chasing) {
        m.wander -= dt;
        if (m.wander <= 0) {
          const a = Math.random() * Math.PI * 2;
          m.wx = m.homeX + Math.cos(a) * 5;
          m.wz = m.homeZ + Math.sin(a) * 5;
          m.wander = 2 + Math.random() * 2.5;
        }
        if (m.team === "wild" && !m.aggro && Math.hypot(m.x - p.x, m.z - p.z) > 48) {
          this.relocate(m);
          continue;
        }
      }
      const dx = tx - m.x;
      const dz = tz - m.z;
      const dist = Math.hypot(dx, dz);
      const def = MONSTERS[m.kind];
      if (dist > (chasing ? def.range * 0.75 : 0.4)) {
        const sp = def.speed * (0.92 + rankIndex(m.rank) * 0.03) * (m.slow > 0 ? 0.42 : 1);
        const nx = m.x + (dx / (dist || 1)) * sp * dt;
        const nz = m.z + (dz / (dist || 1)) * sp * dt;
        const h = this.world.floorY(nx, nz, m.y + 1.1);
        if (h <= m.y + 1.15) {
          m.x = nx;
          m.z = nz;
          m.y = h;
          m.yaw = Math.atan2(-(dx / (dist || 1)), -(dz / (dist || 1)));
        }
      }
      for (const o of this.mobs) {
        if (o === m || !o.alive) continue;
        const ox = m.x - o.x;
        const oz = m.z - o.z;
        const od = Math.hypot(ox, oz);
        if (od > 0.001 && od < 0.95) {
          m.x += (ox / od) * 0.6 * dt;
          m.z += (oz / od) * 0.6 * dt;
        }
      }
    }
  }

  private pickTarget(m: Mob): { x: number; y: number; z: number; hp?: number } | null {
    const p = this.player;
    if (m.team === "ally") {
      let best: Mob | null = null;
      let bd = 16;
      for (const o of this.mobs) {
        if (!o.alive || o.team !== "wild") continue;
        const d = Math.hypot(o.x - m.x, o.z - m.z);
        if (d < bd) {
          bd = d;
          best = o;
        }
      }
      if (best) return best;
      return { x: p.x - Math.sin(p.yaw) * 1.4, y: p.y, z: p.z - Math.cos(p.yaw) * 1.4 };
    }
    const ally = this.mobs.find((o) => o.team === "ally" && o.alive);
    if (ally) {
      const da = Math.hypot(ally.x - m.x, ally.z - m.z);
      const dp = Math.hypot(p.x - m.x, p.z - m.z);
      if (da + 1 < dp) return ally;
    }
    if (p.dead) return null;
    return p;
  }

  private updateBolts(dt: number) {
    for (const b of this.bolts) {
      if (!b.alive) continue;
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      const ix = Math.floor(b.x);
      const iy = Math.floor(b.y);
      const iz = Math.floor(b.z);
      let dead = b.life <= 0 || this.world.solid(ix, iy, iz);
      if (b.team === "player") {
        for (const m of this.mobs) {
          if (!m.alive || m.team !== "wild") continue;
          if (Math.hypot(m.x - b.x, m.z - b.z) < b.radius + m.scale * 0.35 && Math.abs(m.y + 0.8 - b.y) < 1.4) {
            this.hurtMob(m, b.dmg, b.vx, b.vz);
            if (b.knock > 1) {
              m.x += b.vx * 0.04;
              m.z += b.vz * 0.04;
            }
            dead = true;
            break;
          }
        }
      } else if (!this.player.dead && Math.hypot(this.player.x - b.x, this.player.z - b.z) < 0.7 && Math.abs(this.player.y + 0.8 - b.y) < 1.3) {
        this.hurtPlayer(b.dmg, this.mobs.find((m) => m.alive && m.team === "wild" && m.aggro) ?? null);
        dead = true;
      }
      if (dead) b.alive = false;
    }
  }

  private nearestWild(maxDist: number): Mob | null {
    const p = this.player;
    const fx = -Math.sin(p.yaw);
    const fz = -Math.cos(p.yaw);
    let best: Mob | null = null;
    let score = 1e9;
    for (const m of this.mobs) {
      if (!m.alive || m.team !== "wild") continue;
      const dx = m.x - p.x;
      const dz = m.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > maxDist) continue;
      const dot = dist < 0.001 ? 1 : (dx * fx + dz * fz) / dist;
      const s = dist - dot * 1.5;
      if (s < score) {
        score = s;
        best = m;
      }
    }
    return best;
  }

  private spawnWild(ahead = false) {
    const spot =
      this.findSpot(ahead ? 3.2 : 7, ahead ? 5.6 : 12, ahead) ?? this.findSpot(4, 12, false);
    if (!spot) return;
    const biome = this.world.biomeId(spot.x, spot.z);
    const table = SPAWNS[biome];
    const total = table.reduce((s, r) => s + r.weight, 0);
    let t = Math.random() * total;
    let row = table[0];
    for (const r of table) {
      t -= r.weight;
      if (t <= 0) {
        row = r;
        break;
      }
    }
    const threat = this.save.threat[MONSTER_KINDS.indexOf(row.kind)] ?? 0;
    const rank = rollMonsterRank(row.min, row.max, threat, Math.random);
    let mob = this.mobs.find((m) => m.team === "wild" && !m.alive && m.dying <= 0 && m.wait <= 0);
    if (!mob) {
      if (this.mobs.filter((m) => m.team === "wild").length >= 12) return;
      mob = this.createMob(row.kind, rank, "wild");
      this.mobs.push(mob);
    }
    this.placeMob(mob, row.kind, rank, "wild", spot.x, spot.y, spot.z, this.prettyName(row.kind, biome));
  }

  private relocate(m: Mob) {
    const narrow = this.camera.aspect < 0.9;
    const spot = this.findSpot(narrow ? 3.4 : 10, narrow ? 6 : 16, narrow);
    if (!spot) {
      m.wait = 1;
      return;
    }
    const biome = this.world.biomeId(spot.x, spot.z);
    const table = SPAWNS[biome];
    const total = table.reduce((s, r) => s + r.weight, 0);
    let t = Math.random() * total;
    let row = table[0];
    for (const r of table) {
      t -= r.weight;
      if (t <= 0) {
        row = r;
        break;
      }
    }
    const threat = this.save.threat[MONSTER_KINDS.indexOf(row.kind)] ?? 0;
    const rank = rollMonsterRank(row.min, row.max, threat, Math.random);
    this.placeMob(m, row.kind, rank, "wild", spot.x, spot.y, spot.z, this.prettyName(row.kind, biome));
  }

  private prettyName(kind: MonsterKind, biome: BiomeId): string {
    if (kind === "slime" && biome === "vulcao") return "Slime de Magma";
    if (kind === "lobo" && biome === "gelo") return "Lobo do Gelo";
    if (kind === "armadura" && biome === "sagrado") return "Armadura Sacra";
    if (kind === "slime" && biome === "pantano") return "Slime do Lodo";
    return MONSTERS[kind].name;
  }

  private findSpot(minR: number, maxR: number, ahead = false): { x: number; y: number; z: number } | null {
    const p = this.player;
    const forward = Math.atan2(-Math.cos(this.camYaw), -Math.sin(this.camYaw));
    for (let i = 0; i < 18; i++) {
      const a = ahead ? forward + (Math.random() - 0.5) * 1.35 : Math.random() * Math.PI * 2;
      const d = minR + Math.random() * (maxR - minR);
      const x = p.x + Math.cos(a) * d;
      const z = p.z + Math.sin(a) * d;
      if (x < 4 || z < 4 || x > 108 || z > 108) continue;
      const y = this.world.floorY(x, z, 40);
      if (y < 2 || y > 15) continue;
      return { x, y, z };
    }
    return null;
  }

  private createMob(kind: MonsterKind, rank: Rank, team: "wild" | "ally"): Mob {
    const made = makeCreature(kind, MONSTERS[kind].color, MONSTERS[kind].accent);
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.16, 0),
      new THREE.MeshBasicMaterial({ color: RANK_COLOR[rank] }),
    );
    gem.position.y = made.crown + 0.35;
    made.group.add(gem);
    this.scene.add(made.group);
    return {
      id: this.nextId++,
      kind,
      name: MONSTERS[kind].name,
      rank,
      team,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      hp: 1,
      max: 1,
      alive: false,
      cd: 0,
      slow: 0,
      aggro: false,
      homeX: 0,
      homeZ: 0,
      wander: 1,
      wx: 0,
      wz: 0,
      hurt: 0,
      dying: 0,
      wait: 0,
      ally: 0,
      mesh: made.group,
      rig: made.rig,
      crown: made.crown,
      scale: 1,
      gem,
    };
  }

  private placeMob(m: Mob, kind: MonsterKind, rank: Rank, team: "wild" | "ally", x: number, y: number, z: number, name: string) {
    const biome = this.world.biomeId(x, z);
    let color = MONSTERS[kind].color;
    let accent = MONSTERS[kind].accent;
    if (kind === "slime" && biome === "vulcao") color = 0xc45a28;
    if (kind === "lobo" && biome === "gelo") color = 0xd5dde4;
    if (kind === "armadura" && biome === "sagrado") {
      color = 0xe6dcc0;
      accent = 0xe2b341;
    }
    const old = m.mesh;
    old.remove(m.gem);
    old.removeFromParent();
    old.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || mesh === m.gem) return;
      const material = mesh.material as THREE.Material | THREE.Material[];
      if (Array.isArray(material)) material.forEach((mm) => mm.dispose());
      else material.dispose();
    });
    const made = makeCreature(kind, color, accent);
    made.group.add(m.gem);
    m.gem.position.y = made.crown + 0.35;
    m.mesh = made.group;
    m.rig = made.rig;
    m.crown = made.crown;
    this.scene.add(m.mesh);
    m.kind = kind;
    m.name = name;
    m.rank = rank;
    m.team = team;
    m.x = x;
    m.y = y;
    m.z = z;
    m.homeX = x;
    m.homeZ = z;
    m.wx = x;
    m.wz = z;
    const def = MONSTERS[kind];
    m.scale = def.scale * (0.84 + rankIndex(rank) * 0.07);
    m.max = Math.round(def.hp * RANK_MUL[rank]);
    m.hp = m.max;
    m.alive = true;
    m.cd = 0.4;
    m.slow = 0;
    m.aggro = false;
    m.dying = 0;
    m.wait = 0;
    m.wander = 1;
    m.yaw = Math.random() * Math.PI * 2;
    (m.gem.material as THREE.MeshBasicMaterial).color.set(RANK_COLOR[rank]);
    if (rank === "SSS+") m.gem.scale.setScalar(1.6);
    else if (rank === "SSS" || rank === "SS") m.gem.scale.setScalar(1.3);
    else m.gem.scale.setScalar(1);
  }

  private doPlace() {
    const cell = this.aimPlace;
    if (!cell) return;
    const p = this.player;
    const px = Math.floor(p.x);
    const pz = Math.floor(p.z);
    const py = Math.floor(p.y);
    if (cell.x === px && cell.z === pz && (cell.y === py || cell.y === py + 1)) return;
    if ((this.save.bag[this.block] ?? 0) <= 0) {
      this.say("Sem blocos.");
      return;
    }
    if (!this.world.placeCell(cell.x, cell.y, cell.z, this.block)) return;
    this.save.bag[this.block] -= 1;
    this.mark(cell.x, cell.z);
    this.audio.place();
  }

  private doBreak() {
    const cell = this.aimBreak;
    if (!cell) return;
    const got = this.world.breakCell(cell.x, cell.y, cell.z);
    if (got === null) return;
    this.save.bag[got] = Math.min(200, (this.save.bag[got] ?? 0) + 1);
    this.mark(cell.x, cell.z);
    this.audio.place();
  }

  private mark(x: number, z: number) {
    const cx = Math.floor(x / CHUNK);
    const cz = Math.floor(z / CHUNK);
    this.dirty.add(`${cx},${cz}`);
    if (x % CHUNK === 0) this.dirty.add(`${cx - 1},${cz}`);
    if (x % CHUNK === CHUNK - 1) this.dirty.add(`${cx + 1},${cz}`);
    if (z % CHUNK === 0) this.dirty.add(`${cx},${cz - 1}`);
    if (z % CHUNK === CHUNK - 1) this.dirty.add(`${cx},${cz + 1}`);
  }

  private wantChunks() {
    const pcx = Math.floor(this.player.x / CHUNK);
    const pcz = Math.floor(this.player.z / CHUNK);
    const need = new Set<string>();
    for (let dz = -VIEW; dz <= VIEW; dz++) {
      for (let dx = -VIEW; dx <= VIEW; dx++) {
        const cx = pcx + dx;
        const cz = pcz + dz;
        if (cx < 0 || cz < 0 || cx >= CHUNKS || cz >= CHUNKS) continue;
        const id = `${cx},${cz}`;
        need.add(id);
        if (!this.chunks.has(id)) this.dirty.add(id);
      }
    }
    for (const id of this.active) {
      if (!need.has(id)) {
        const rec = this.chunks.get(id);
        if (rec) {
          this.scene.remove(rec.group);
          for (const g of rec.geos) g.dispose();
          this.chunks.delete(id);
        }
      }
    }
    this.active.clear();
    for (const id of need) this.active.add(id);
  }

  private buildBudget(n: number) {
    this.wantChunks();
    let built = 0;
    for (const id of [...this.dirty]) {
      if (built >= n) break;
      this.dirty.delete(id);
      if (!this.active.has(id)) continue;
      const [cx, cz] = id.split(",").map(Number);
      this.rebuild(cx, cz);
      built++;
    }
  }

  private rebuild(cx: number, cz: number) {
    const id = `${cx},${cz}`;
    const prev = this.chunks.get(id);
    if (prev) {
      this.scene.remove(prev.group);
      for (const g of prev.geos) g.dispose();
    }
    const data = this.world.buildChunk(cx, cz);
    const group = new THREE.Group();
    const geos: THREE.BufferGeometry[] = [];
    const add = (pos: Float32Array | null, norm: Float32Array | null, col: Float32Array | null, material: THREE.Material) => {
      if (!pos || pos.length === 0) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      if (norm) geo.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
      if (col) geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      const mesh = new THREE.Mesh(geo, material);
      group.add(mesh);
      geos.push(geo);
    };
    add(data.pos, data.norm, data.col, this.terrainMat);
    add(data.glowPos, null, data.glowCol, this.glowMat);
    if (data.water) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(data.water, 3));
      geo.computeVertexNormals();
      group.add(new THREE.Mesh(geo, this.waterMat));
      geos.push(geo);
    }
    this.scene.add(group);
    this.chunks.set(id, { group, geos });
  }

  private renderWorld(dt: number) {
    const p = this.player;
    const biome = BIOMES.find((b) => b.id === this.world.biomeId(p.x, p.z)) ?? BIOMES[0];
    const fogC = this.fog.color;
    this.fogTarget.set(biome.fog);
    fogC.lerp(this.fogTarget, 1 - Math.exp(-dt * 1.6));
    (this.scene.background as THREE.Color).copy(fogC);
    if (this.camera.aspect < 0.9) {
      this.fog.near = biome.id === "trevas" ? 3.5 : 4.5;
      this.fog.far = biome.id === "trevas" ? 9 : 11.5;
    } else if (biome.id === "trevas") {
      this.fog.near = 7;
      this.fog.far = 18;
    } else {
      this.fog.near = 9;
      this.fog.far = 22;
    }

    const posed = p.poseT > 0 ? sampleClip(p.clip, Math.min(1, p.poseT)) : null;
    const rolling = p.rollT > 0;
    const rollU = rolling ? 1 - p.rollT / Math.max(0.05, p.rollDur) : 0;
    this.pivot.position.set(p.x, p.y + 0.92, p.z);
    this.pivot.rotation.y = p.yaw + Math.PI;
    this.pivot.rotation.x = rolling && p.rollKind === "f" ? rollU * Math.PI * 2 : rolling && p.rollKind === "b" ? -Math.sin(rollU * Math.PI) * 0.55 : 0;
    this.pivot.rotation.z = rolling && p.rollKind === "l" ? Math.sin(rollU * Math.PI) * 1.2 : rolling && p.rollKind === "r" ? -Math.sin(rollU * Math.PI) * 1.2 : 0;
    this.pivot.scale.setScalar(p.visual);
    poseHero(this.heroRig, { t: this.t, dt, planar: this.planar, rolling, rollU, rollKind: p.rollKind, posed });
    this.paintTrail(p.poseT > 0);

    this.flame.scale.y = 0.85 + Math.sin(this.t * 14) * 0.18;

    const targetMob = p.dead ? null : this.nearestWild(6);
    if (targetMob) {
      this.ring.visible = true;
      this.ring.position.set(targetMob.x, targetMob.y + 0.06, targetMob.z);
      const col = RANK_COLOR[targetMob.rank];
      (this.ring.material as THREE.MeshBasicMaterial).color.set(col);
      this.ring.scale.setScalar(0.8 + targetMob.scale * 0.35);
    } else this.ring.visible = false;

    this.reach.visible = !p.dead && !this.build;
    if (this.reach.visible) this.reach.position.set(p.x, p.y + 0.04, p.z);

    for (const m of this.mobs) {
      m.mesh.visible = m.alive || m.dying > 0;
      if (!m.mesh.visible) continue;
      const sink = m.alive ? 0 : (0.45 - m.dying) * 1.4;
      m.mesh.position.set(m.x, m.y - sink, m.z);
      m.mesh.rotation.y = m.yaw + Math.PI;
      m.mesh.scale.setScalar(m.scale);
      const walk = Math.sin(this.t * 8 + m.id) * (m.alive ? 0.45 : 0);
      m.rig.legs.forEach((leg, i) => {
        leg.rotation.x = i % 2 === 0 ? walk : -walk;
      });
      if (m.rig.squash) {
        const s = 1 + Math.sin(this.t * 4 + m.id) * 0.08;
        m.rig.squash.scale.y = (m.kind === "fantasma" ? 1.35 : 0.9) * s;
      }
      if (m.gem && (m.rank === "SSS" || m.rank === "SSS+")) {
        m.gem.rotation.y += dt * 2;
        const pulse = 1 + Math.sin(this.t * 5) * 0.15;
        m.gem.scale.setScalar((m.rank === "SSS+" ? 1.6 : 1.3) * pulse);
      }
      m.mesh.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const material = mesh.material as THREE.MeshLambertMaterial;
        if (!material.emissive) return;
        material.emissive.set(m.hurt > 0 ? 0xf3ead7 : 0x000000);
      });
    }

    for (const b of this.bolts) {
      b.mesh.visible = b.alive;
      if (b.alive) b.mesh.position.set(b.x, b.y, b.z);
    }

    if (this.build && !p.dead) this.aim();
    else this.ghost.visible = false;
    if (this.ghost.visible && this.aimPlace) {
      (this.ghost.material as THREE.MeshBasicMaterial).color.set(BLOCKS[this.block]?.color ?? 0xf3ead7);
    }

    const fx = -Math.sin(this.camYaw);
    const fz = -Math.cos(this.camYaw);
    const focusY = p.y + 1.35;
    const tries: [number, number][] = [
      [this.camDist, Math.min(2.15, this.camDist * 0.42)],
      [2.8, 1.25],
      [1.65, 1.5],
    ];
    let placed = false;
    this.desired.set(p.x - fx * 1.65, p.y + 1.5, p.z - fz * 1.65);
    for (const [back, up] of tries) {
      const x = p.x - fx * back;
      const y = p.y + up;
      const z = p.z - fz * back;
      if (!this.lineClear(p.x, focusY, p.z, x, y, z)) continue;
      this.desired.set(x, y, z);
      placed = back > 2.2;
      break;
    }
    const k = 1 - Math.exp((placed ? -8 : -18) * Math.max(dt, 0.001));
    this.camera.position.lerp(this.desired, k);
    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.6;
      this.shake = Math.max(0, this.shake - dt * 1.4);
    }
    this.look.set(p.x + fx * 0.15, p.y + 1.2, p.z + fz * 0.15);
    this.camera.lookAt(this.look);

    this.renderer.render(this.scene, this.camera);
    this.placeFloaters(dt);
    this.placePings();
  }

  private blockedAt(x: number, y: number, z: number) {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const z0 = Math.floor(z);
    if (this.world.solid(x0, y0, z0)) return true;
    const margin = 0.42;
    const fx = x - x0;
    const fy = y - y0;
    const fz = z - z0;
    if (fx < margin && this.world.solid(x0 - 1, y0, z0)) return true;
    if (fx > 1 - margin && this.world.solid(x0 + 1, y0, z0)) return true;
    if (fz < margin && this.world.solid(x0, y0, z0 - 1)) return true;
    if (fz > 1 - margin && this.world.solid(x0, y0, z0 + 1)) return true;
    if (fy < margin && this.world.solid(x0, y0 - 1, z0)) return true;
    if (fy > 1 - margin && this.world.solid(x0, y0 + 1, z0)) return true;
    return false;
  }

  private lineClear(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    const n = Math.max(1, Math.ceil(len / 0.22));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (this.blockedAt(ax + dx * t, ay + dy * t, az + dz * t)) return false;
    }
    return true;
  }

  private aim() {
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const o = this.raycaster.ray.origin;
    const d = this.raycaster.ray.direction;
    let last: Cell | null = null;
    this.aimBreak = null;
    this.aimPlace = null;
    for (let t = 0.5; t < 16; t += 0.2) {
      const x = Math.floor(o.x + d.x * t);
      const y = Math.floor(o.y + d.y * t);
      const z = Math.floor(o.z + d.z * t);
      if (y < 0 || y >= 22) break;
      if (this.world.solid(x, y, z)) {
        this.aimBreak = { x, y, z };
        this.aimPlace = last;
        break;
      }
      if (this.world.inBounds(x, y, z)) last = { x, y, z };
    }
    if (!this.aimPlace) {
      const fx = -Math.sin(this.player.yaw);
      const fz = -Math.cos(this.player.yaw);
      const x = Math.floor(this.player.x + fx * 2.1);
      const z = Math.floor(this.player.z + fz * 2.1);
      const y = Math.floor(this.player.y);
      if (!this.world.solid(x, y, z)) this.aimPlace = { x, y, z };
      else if (!this.world.solid(x, y + 1, z)) this.aimPlace = { x, y: y + 1, z };
    }
    if (this.aimPlace) {
      this.ghost.visible = true;
      this.ghost.position.set(this.aimPlace.x + 0.5, this.aimPlace.y + 0.5, this.aimPlace.z + 0.5);
    } else this.ghost.visible = false;
  }

  private floatAt(x: number, y: number, z: number, text: string, color: string) {
    const el = document.createElement("div");
    el.className = "floater";
    el.textContent = text;
    el.style.color = color;
    this.floatRoot.appendChild(el);
    this.floaters.push({ el, x, y, z, life: 0.85, vy: 1.1 });
  }

  private placeFloaters(dt: number) {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      f.y += f.vy * dt;
      if (f.life <= 0) {
        f.el.remove();
        this.floaters.splice(i, 1);
        continue;
      }
      this.proj.set(f.x, f.y, f.z).project(this.camera);
      if (this.proj.z > 1) {
        f.el.style.opacity = "0";
        continue;
      }
      const sx = (this.proj.x * 0.5 + 0.5) * w;
      const sy = (-this.proj.y * 0.5 + 0.5) * h;
      f.el.style.opacity = String(Math.min(1, f.life * 2));
      f.el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -50%)`;
    }
  }

  private placePings() {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    const padX = 22;
    const top = 78;
    const bottom = Math.min(h - 36, h * 0.72);
    const ranked = this.mobs
      .filter((m) => m.alive && m.team === "wild")
      .map((m) => ({ m, d: Math.hypot(m.x - this.player.x, m.z - this.player.z) }))
      .filter((o) => o.d < 40)
      .sort((a, b) => a.d - b.d);
    let n = 0;
    const cx = w * 0.5;
    const cy = h * 0.4;
    for (const { m } of ranked) {
      if (n >= this.pings.length) break;
      this.proj.set(m.x, m.y + 1.2, m.z).project(this.camera);
      const sx = (this.proj.x * 0.5 + 0.5) * w;
      const sy = (-this.proj.y * 0.5 + 0.5) * h;
      const onScreen = this.proj.z < 1 && sx > padX && sx < w - padX && sy > top && sy < bottom;
      if (onScreen) continue;
      let dx = this.proj.x;
      let dy = -this.proj.y;
      if (this.proj.z > 1) {
        dx = -dx;
        dy = -dy;
      }
      const len = Math.hypot(dx, dy) || 1;
      dx /= len;
      dy /= len;
      const maxX = w * 0.5 - padX;
      const maxY = Math.max(48, Math.min(cy - top, bottom - cy));
      const t = Math.min(maxX / Math.max(0.001, Math.abs(dx)), maxY / Math.max(0.001, Math.abs(dy)));
      const el = this.pings[n];
      n += 1;
      el.style.display = "block";
      el.style.background = RANK_COLOR[m.rank];
      el.style.transform = `translate(${cx + dx * t}px, ${cy + dy * t}px) translate(-50%, -50%)`;
    }
    for (let i = n; i < this.pings.length; i++) this.pings[i].style.display = "none";
  }

  private drawMinimap() {
    const ctx = this.mapCanvas.getContext("2d");
    if (!ctx) return;
    const w = this.mapCanvas.width;
    const h = this.mapCanvas.height;
    ctx.drawImage(this.mapImg, 0, 0, w, h);
    for (const m of this.mobs) {
      if (!m.alive || m.team !== "wild") continue;
      ctx.fillStyle = RANK_COLOR[m.rank];
      ctx.fillRect((m.x / WORLD_PX) * w - 1.5, (m.z / WORLD_PX) * h - 1.5, 3, 3);
    }
    const px = (this.player.x / WORLD_PX) * w;
    const pz = (this.player.z / WORLD_PX) * h;
    ctx.fillStyle = "#d06a32";
    ctx.beginPath();
    ctx.arc(px, pz, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  private say(text: string) {
    this.toast = text;
    this.toastT = 2.3;
    this.pushHud(true);
  }

  private pushHud(force: boolean) {
    if (!force && this.hudT > 0.02 && this.toastT <= 0) {
      /* still fine */
    }
    const p = this.player;
    const biomeId = this.world.biomeId(p.x, p.z);
    const biome = BIOMES.find((b) => b.id === biomeId) ?? BIOMES[0];
    const target = p.dead ? null : this.nearestWild(6);
    const skills = this.save.soul.skills.map((s, i) => {
      const def = skillById(s.id);
      return {
        name: def.name,
        rank: s.rank,
        ult: def.ult,
        cd: p.skillCd[i] ?? 0,
        maxCd: def.cd * raceById(this.save.soul.race).cdr,
      };
    });
    this.onHud({
      hp: Math.max(0, p.hp),
      maxHp: p.maxHp,
      level: p.level,
      xp: p.xp,
      xpNeed: xpNeed(p.level),
      biome: biome.name,
      biomeId,
      race: raceById(this.save.soul.race).name,
      skills,
      target: target
        ? { name: target.name, rank: target.rank, hp: Math.max(0, target.hp), max: target.max, kind: target.kind }
        : null,
      build: this.build,
      block: this.block,
      bag: this.save.bag.slice(),
      dead: p.dead,
      deadText: p.deadText,
      toast: this.toastT > 0 ? this.toast : "",
      kills: this.save.kills,
      deaths: this.save.deaths,
      hurt: p.hurt,
      buff: p.buffT > 0 ? p.buff : "",
      ready: true,
      threat: this.save.threat.slice(),
    });
  }

  private persist() {
    const p = this.player;
    this.save.level = p.level;
    this.save.xp = p.xp;
    this.save.hp = p.hp;
    this.save.x = p.x;
    this.save.y = p.y;
    this.save.z = p.z;
    this.save.yaw = p.yaw;
    this.save.cam = this.camYaw;
    const edits = this.world.exportEdits();
    if (edits.placed.length > 500) edits.placed = edits.placed.slice(-500);
    this.save.placed = edits.placed;
    this.save.carved = edits.carved;
    writeSave(this.save);
  }
}

const WORLD_PX = 112;
