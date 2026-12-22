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
import { itemDef, countOf, give, type Arm, type Family, type ItemId } from "@/game/gear";
import { loadPrefs, type Prefs } from "@/game/prefs";
import { writeSave, type Save } from "@/game/save";
import { Atmosphere, Bursts } from "@/game/atmosphere";
import { SURVEY, Terrain } from "@/game/terrain";
import { SITES } from "@/game/structures";
import { MAX_Y, SPAWN_X, SPAWN_Y, SPAWN_Z, WATER, WORLD, World } from "@/game/world";
import { Works, type Done, type Target } from "@/game/works";
import { dropGroup } from "@/game/props";
import { makeCreature, makeHero, poseHero, type Rig } from "@/game/creatures";
import { BACKSTEP, CANCEL_AT, ROLL, STRIKE_AT, SWORD_CLIPS, rollSpin, rollTravel, rollTuck, sampleClip, skillClipId } from "@/game/motion";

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
  /** Posição desenhada: a do passo anterior, para interpolar. */
  ox: number;
  oy: number;
  oz: number;
  /** Degrau ainda não absorvido pelo desenho. */
  lift: number;
  face: number;
  phase: number;
  speed: number;
  age: number;
  /** Tempo que falta para o golpe armado sair. 0 = não está armando. */
  wind: number;
  windFull: number;
  after: number;
  stun: number;
  /** Desistiu da caça e está voltando para casa. */
  back: boolean;
  lit: boolean;
  /** Está esmaecido pela distância. */
  veiled?: boolean;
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
  owner: number;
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
const DYING = 0.95;
/** Além disto o monstro não é desenhado; ele aparece e some esmaecendo. */
const MOB_SIGHT = 88;
/** Nascer à vista, em campo aberto, só daqui para lá. */
const MOB_OPEN = 80;
const STAMINA = 100;
const RUN_SPEED = 5.7;
const HERO_R = 0.3;
const MOB_POOL = 22;
/** Raio de paz em volta da fogueira. */
const CAMP_R = 13;
/** Por quanto tempo um botão apertado cedo demais ainda vale. */
const BUFFER = 0.3;
const CAM_PITCH = 0.27;
/** Radianos por pixel: atravessar um celular em pé vira cerca de 125°. */
const LOOK_TURN = 0.0056;
const MOUSE_TURN = 0.0024;
const LOCK_RANGE = 18;
const SPRINT = 1.42;
const SPRINT_COST = 17;

type Wish = { kind: "attack" | "skill" | "jump" | "dodge"; until: number; skill: number; aim: { x: number; y: number } | null };

export class NascenteEngine {
  readonly save: Save;
  readonly stick = { x: 0, y: 0 };
  /** -1 gira a câmera à esquerda, +1 à direita. O toque segura o valor. */
  camNudge = 0;
  /** Botão de rolar segurado: depois da rolagem, dispara. */
  holdRun = false;
  /** Botão de ataque segurado: minera ou corta sem parar. */
  holdWork = false;
  readonly works: Works;
  /** Arma forjada em uso, ou null. */
  arm: Arm | null = null;
  /** Botão esquerdo do mouse segurado. */
  holdMain = false;
  /** Chamado quando o mouse é preso ou solto. `asked` é falso se foi o jogador, com Esc ou trocando de janela. */
  onMouse: ((held: boolean, asked: boolean) => void) | null = null;
  readonly prefs: Prefs = loadPrefs();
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
  private readonly look = new THREE.Vector3();
  private readonly proj = new THREE.Vector3();
  private readonly terrain: Terrain;
  private readonly clock = { value: 0 };
  private readonly heroView = { value: new THREE.Vector3(0, 0, -5) };
  private readonly air: Atmosphere;
  private readonly bursts: Bursts;
  private readonly fireLight: THREE.PointLight;
  private wish: Wish | null = null;
  private camPitch = CAM_PITCH;
  private camSide = 0;
  private camLift = 0;
  private camSlope = 0;
  private camFar = 5.1;
  private baseFov = 48;
  /** Giro pedido pelo dedo que a câmera ainda não fez. */
  private owedYaw = 0;
  private owedPitch = 0;
  private recenter = false;
  /** Id da cria travada, ou -1. */
  private lock = -1;
  private lockBlend = 0;
  private readonly lockAt = new THREE.Vector3();
  private readonly eye = new THREE.Vector3();
  private readonly lockMark: THREE.Mesh;
  private hidden = 0;
  private swipe = 0;
  private downAt = 0;
  private mouseHeld = false;
  private mouseSince = -1e6;
  /** O navegador não prende o mouse (página embutida): a câmera segue o cursor solto. */
  private mouseFree = false;
  private mouseClick = false;
  private mouseEdge = 0;
  private mouseAsked = false;
  private sprinting = false;
  private winded = false;
  private runT = 0;
  private camReal = 5;
  private camSnap = true;
  private readonly focus = new THREE.Vector3();
  private turn = 0;
  private hitStop = 0;
  private place = "";
  private slow = 0;
  private watch = 0;
  private quality = 0;
  private dpr = 1;
  private fireT = 0;
  private stepSide = 1;
  private strafe = 0;
  private readonly keys = new Set<string>();
  private readonly down = new Set<string>();
  private readonly prev = new Set<string>();
  private probe: Set<string> | null = null;
  private readonly req = { attack: false, skill: -1, jump: false, place: false, brk: false, build: false, dodge: false, lock: false };
  private velX = 0;
  private velZ = 0;
  private lastIX = 0;
  private lastIY = 0;
  private lastStickAt = -1;
  private dodgeAim: { x: number; y: number } | null = null;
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
  private camYaw = 0;
  private camFree = 0;
  private camDist = 5.1;
  private dragX = 0;
  private dragY = 0;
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
  private denied = "";
  /** Veio ou árvore que o golpe de ferramenta vai acertar. */
  private toil: Target | null = null;
  private toolMesh: THREE.Group | null = null;
  private toolKey = "";
  private drinkCd = 0;
  private readonly burns = new Map<Mob, { left: number; next: number; dmg: number }>();
  private block = 0;
  private aimPlace: Cell | null = null;
  private aimBreak: Cell | null = null;
  private nextId = 1;
  private disposed = false;
  private readonly dashHit = new Set<number>();
  private dashDmg = 12;
  private readonly onKeyDown: (e: KeyboardEvent) => void;
  private readonly onKeyUp: (e: KeyboardEvent) => void;
  private readonly onBlur: () => void;
  private readonly onPointerDown: (e: PointerEvent) => void;
  private readonly onPointerMove: (e: PointerEvent) => void;
  private readonly onPointerUp: (e: PointerEvent) => void;
  private readonly onMouseDown: (e: MouseEvent) => void;
  private readonly onMouseUp: (e: MouseEvent) => void;
  private readonly onMouseLock: () => void;
  private readonly onMouseDeny: () => void;
  private readonly onMouseOut: () => void;
  private readonly onWheel: (e: WheelEvent) => void;
  private readonly onContext: (e: Event) => void;
  private readonly onResize: () => void;
  private readonly ro: ResizeObserver;

  private player = {
    x: SPAWN_X,
    y: SPAWN_Y,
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
    ox: SPAWN_X,
    oy: SPAWN_Y,
    oz: SPAWN_Z,
    lift: 0,
    face: 0,
    phase: 0,
    air: 0,
    stamina: STAMINA,
    stamWait: 0,
    pushX: 0,
    pushZ: 0,
    striking: false,
    lunge: 0,
    lungeX: 0,
    lungeZ: 0,
    rollT: 0,
    rollCd: 0,
    rollX: 0,
    rollZ: 0,
    rollDur: 0.62,
    rollBack: false,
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
    this.player.y = save.y || SPAWN_Y;
    this.player.z = save.z || SPAWN_Z;
    this.player.yaw = this.player.face = save.yaw || 0;
    this.camYaw = save.cam || 0;
    this.player.level = save.level || 1;
    this.player.xp = save.xp || 0;
    this.recomputeMax(false);
    this.player.hp = Math.min(this.player.maxHp, save.hp > 0 && save.hp < 9000 ? save.hp : this.player.maxHp);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.12, 760);
    this.air = new Atmosphere(this.scene, 150);
    this.bursts = new Bursts(this.scene);

    this.terrain = new Terrain(this.world, this.scene, this.renderer, this.air.sky, this.heroView);
    if (window.matchMedia?.("(pointer: coarse)").matches) {
      this.terrain.setLevel(1);
      this.air.setShadow(1536);
    }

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
      new THREE.RingGeometry(0.7, 0.77, 36),
      new THREE.MeshBasicMaterial({ color: 0xd06a32, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.scene.add(this.ring);

    this.reach = new THREE.Mesh(
      new THREE.RingGeometry(2.4, 2.45, 48),
      new THREE.MeshBasicMaterial({
        color: 0xf3ead7,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      }),
    );
    this.reach.rotation.x = -Math.PI / 2;
    this.scene.add(this.reach);

    this.lockMark = new THREE.Mesh(
      new THREE.RingGeometry(0.1, 0.16, 4),
      new THREE.MeshBasicMaterial({ color: 0xfff3d6, transparent: true, opacity: 0.95, depthTest: false, fog: false }),
    );
    this.lockMark.renderOrder = 20;
    this.lockMark.visible = false;
    this.scene.add(this.lockMark);

    this.ghost = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 1.02, 1.02),
      new THREE.MeshBasicMaterial({ color: 0xf3ead7, transparent: true, opacity: 0.32, depthWrite: false }),
    );
    this.ghost.visible = false;
    this.scene.add(this.ghost);

    const camp = new THREE.Group();
    camp.position.set(SPAWN_X + 1.4, SPAWN_Y, SPAWN_Z + 0.2);
    this.flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.8, 7), new THREE.MeshBasicMaterial({ color: 0xf08a3a }));
    this.flame.position.y = 0.45;
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.5, 6), new THREE.MeshBasicMaterial({ color: 0xffe0a0 }));
    core.position.y = -0.1;
    core.scale.setScalar(1.02);
    this.flame.add(core);
    this.fireLight = new THREE.PointLight(0xff9a4a, 9, 9, 1.8);
    this.fireLight.position.y = 1.1;
    camp.add(this.flame);
    this.scene.add(this.fireLight);
    const wood = new THREE.MeshLambertMaterial({ color: 0x5a3822 });
    const stone = new THREE.MeshLambertMaterial({ color: 0x6d6a66, flatShading: true });
    for (let i = 0; i < 4; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.75, 7), wood);
      const a = (i / 4) * Math.PI * 2 + 0.4;
      log.position.set(Math.cos(a) * 0.16, 0.2, Math.sin(a) * 0.16);
      log.rotation.set(Math.sin(a) * -0.95, 0, Math.cos(a) * 0.95);
      log.castShadow = true;
      camp.add(log);
    }
    for (let i = 0; i < 9; i++) {
      const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13 + (i % 3) * 0.03, 0), stone);
      const a = (i / 9) * Math.PI * 2;
      rock.position.set(Math.cos(a) * 0.62, 0.05, Math.sin(a) * 0.62);
      rock.rotation.set(i, i * 2, 0);
      rock.castShadow = true;
      camp.add(rock);
    }
    this.scene.add(camp);

    const boltGeo = new THREE.SphereGeometry(0.18, 8, 6);
    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(boltGeo, new THREE.MeshBasicMaterial({ color: 0xf3ead7 }));
      mesh.visible = false;
      this.scene.add(mesh);
      this.bolts.push({
        alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dmg: 0, team: "player", life: 0, radius: 0.45, knock: 0, owner: -1, mesh,
      });
    }

    this.works = new Works({
      save,
      world: this.world,
      scene: this.scene,
      player: this.player,
      mark: (x, z) => this.terrain.touch(x, z),
      say: (text) => this.say(text),
      float: (x, y, z, text, color) => this.floatAt(x, y, z, text, color),
      chips: (x, y, z, color, n) => this.bursts.emit(x, y, z, { n, color, size: 0.1, speed: 2.8, up: 2.2, life: 0.5, spread: 0.3, fall: 8 }),
      gainXp: (n) => this.gainXp(n),
      family: () => this.family(),
      busy: (x, z, r) =>
        Math.hypot(this.player.x - x, this.player.z - z) < r || this.mobs.some((m) => m.alive && Math.hypot(m.x - x, m.z - z) < r),
    });
    this.applyArm();

    for (let i = 0; i < 5; i++) {
      const ping = document.createElement("div");
      ping.className = "ping";
      ping.style.display = "none";
      this.floatRoot.appendChild(ping);
      this.pings.push(ping);
    }

    this.putPlayer(this.player.x, this.player.z);

    this.onKeyDown = (e) => {
      if (e.code === "Space" || e.code.startsWith("Arrow") || e.code === "KeyB") e.preventDefault();
      this.keys.add(e.code);
    };
    this.onKeyUp = (e) => this.keys.delete(e.code);
    this.onBlur = () => {
      this.keys.clear();
      this.holdRun = this.holdWork = this.holdMain = false;
      this.mouseEdge = 0;
      this.stick.x = this.stick.y = 0;
    };
    this.onPointerDown = (e) => {
      this.audio.unlock();
      if (e.pointerType === "mouse") {
        // Com o mouse preso, quem responde é `onMouseDown`.
        if (this.mouseHeld) return;
        this.grabMouse(true);
        if (this.mouseFree) return;
        if (e.button !== 0 && e.button !== 2) return;
      } else e.preventDefault();
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.fingers.size >= 2) {
        this.dragging = false;
        this.lookId = -1;
        this.pinch = this.fingerSpan();
      } else {
        this.dragging = true;
        this.dragMoved = 0;
        this.swipe = 0;
        this.downAt = performance.now();
        this.dragX = e.clientX;
        this.dragY = e.clientY;
        this.lookId = e.pointerId;
      }
      try {
        this.canvas.setPointerCapture?.(e.pointerId);
      } catch {
        /* um toque sintético ainda gira a câmera */
      }
    };
    this.onPointerMove = (e) => {
      if (this.mouseHeld && e.pointerType === "mouse") {
        // Ao prender o mouse, alguns navegadores soltam um salto enorme.
        if (performance.now() - this.mouseSince < 120) return;
        const cap = (v: number) => Math.max(-160, Math.min(160, v));
        this.lookBy(cap(e.movementX), cap(e.movementY), MOUSE_TURN, 110);
        return;
      }
      if (this.mouseFree && e.pointerType === "mouse") {
        const at = e.offsetX / (this.canvas.clientWidth || 1);
        this.mouseEdge = at < 0.05 ? -1 : at > 0.95 ? 1 : 0;
        this.lookBy(e.movementX, e.movementY, MOUSE_TURN, 110);
        return;
      }
      if (!this.fingers.has(e.pointerId)) return;
      if (e.cancelable) e.preventDefault();
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.fingers.size >= 2) {
        const span = this.fingerSpan();
        if (this.pinch > 0) {
          this.camDist = Math.min(8, Math.max(3.4, this.camDist - (span - this.pinch) * 0.018));
        }
        this.pinch = span;
        return;
      }
      if (!this.dragging || e.pointerId !== this.lookId) return;
      const dx = e.clientX - this.dragX;
      this.dragX = e.clientX;
      const dy = e.clientY - this.dragY;
      this.dragY = e.clientY;
      this.dragMoved += Math.abs(dx) + Math.abs(dy);
      // Os primeiros pixels podem ser só o tremor de um toque.
      if (this.lock < 0 && this.dragMoved < 5) return;
      this.lookBy(dx, dy, LOOK_TURN, 44);
    };
    this.onPointerUp = (e) => {
      const wasLook = e.pointerId === this.lookId;
      const moved = this.dragMoved;
      this.fingers.delete(e.pointerId);
      if (wasLook) {
        this.dragging = false;
        this.lookId = -1;
        const tap = e.type !== "pointercancel" && moved < 12 && performance.now() - this.downAt < 260 && (e.pointerType !== "mouse" || e.button === 0 || e.button === 2);
        if (tap && e.pointerType === "mouse") this.mouseAct(e.button);
        else if (tap) {
          if (this.build) this.req.place = true;
          else this.req.attack = true;
        }
      }
      if (this.fingers.size < 2) this.pinch = 0;
      const rest = [...this.fingers.entries()][0];
      if (this.fingers.size === 1 && this.lookId < 0 && rest) {
        // Depois da pinça, o dedo que ficou volta a girar a câmera sem valer como toque.
        this.dragging = true;
        this.lookId = rest[0];
        this.dragX = rest[1].x;
        this.dragY = rest[1].y;
        this.dragMoved = 99;
      }
    };
    this.onMouseUp = (e) => {
      if (e.button === 0) this.holdMain = false;
    };
    this.onMouseDown = (e) => {
      if (e.button === 0) this.holdMain = true;
      if (!this.mouseHeld && !this.mouseFree) return;
      e.preventDefault();
      this.mouseAct(e.button);
    };
    this.onMouseLock = () => {
      const held = document.pointerLockElement === this.canvas;
      if (held === this.mouseHeld) return;
      this.mouseHeld = held;
      this.mouseSince = performance.now();
      this.mouseFree = false;
      this.mouseEdge = 0;
      this.dragging = false;
      this.lookId = -1;
      this.fingers.clear();
      this.swipe = 0;
      const asked = this.mouseAsked;
      this.mouseAsked = false;
      this.onMouse?.(held, asked);
    };
    this.onMouseDeny = () => {
      // Logo depois do Esc a recusa é passageira; num clique avulso, é a página que não deixa.
      if (this.mouseFree || !this.mouseClick || performance.now() - this.mouseSince < 2000) return;
      this.mouseFree = true;
      this.dragging = false;
      this.lookId = -1;
      this.fingers.clear();
      this.onMouse?.(true, true);
    };
    this.onMouseOut = () => {
      this.mouseEdge = 0;
    };
    this.onWheel = (e) => {
      const turn = Math.sign(e.deltaY);
      if (this.build) this.block = (this.block + turn + BLOCKS.length) % BLOCKS.length;
      else this.camDist = Math.min(8, Math.max(3.4, this.camDist + turn * 0.22));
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
    this.canvas.addEventListener("mousedown", this.onMouseDown);
    window.addEventListener("mouseup", this.onMouseUp);
    document.addEventListener("pointerlockchange", this.onMouseLock);
    document.addEventListener("pointerlockerror", this.onMouseDeny);
    this.canvas.addEventListener("pointerleave", this.onMouseOut);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: true });
    this.canvas.addEventListener("contextmenu", this.onContext);
    this.ro = new ResizeObserver(this.onResize);
    this.ro.observe(this.canvas.parentElement ?? this.canvas);
    this.resize();
    this.timer.connect(document);
    this.terrain.warm(this.player.x, this.player.z);
    for (let i = 0; i < 14; i++) this.spawnWild(true);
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

  /** Prende o mouse para olhar em volta. Se um clique for recusado, a câmera segue o cursor solto. */
  grabMouse(click = false) {
    if (this.mouseHeld || !this.canvas.requestPointerLock) return;
    this.mouseClick = click;
    try {
      const asked = this.canvas.requestPointerLock() as unknown;
      if (asked instanceof Promise) asked.catch(() => undefined);
    } catch {
      /* sem suporte */
    }
  }

  releaseMouse() {
    if (!this.mouseHeld) return;
    this.mouseAsked = true;
    document.exitPointerLock();
  }

  /** Solta manche, corrida e teclas: ao abrir painel ou trocar de aparelho. */
  letGo() {
    this.onBlur();
  }

  private mouseAct(button: number) {
    if (button === 1) this.req.lock = true;
    else if (button === 0) {
      if (this.build) this.req.brk = true;
      else this.req.attack = true;
    } else if (button === 2) {
      if (this.build) this.req.place = true;
      else this.req.lock = true;
    }
  }

  /** Gira a câmera; com alvo travado, um deslize maior que `flick` troca de alvo. */
  private lookBy(dx: number, dy: number, rate: number, flick: number) {
    if (this.lock >= 0) {
      this.swipe += dx;
      if (Math.abs(this.swipe) < flick) return;
      const next = this.pickLock(LOCK_RANGE, this.swipe > 0 ? 1 : -1);
      if (next) {
        this.lock = next.id;
        this.audio.lock();
      }
      this.swipe = 0;
      return;
    }
    const turn = rate * this.prefs.look;
    this.owedYaw -= dx * turn;
    this.owedPitch += dy * turn * (rate === MOUSE_TURN ? 0.85 : 0.68) * (this.prefs.invertY ? -1 : 1);
    this.camFree = 1.6;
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
    this.dodgeAim = typeof x === "number" && typeof y === "number" ? { x, y } : null;
  }
  /** Trava na cria à frente; sem ninguém, põe a câmera atrás do herói. */
  requestLock() {
    this.req.lock = true;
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

  /** Toda ação do painel passa por aqui: som, arma na mão e save em dia. */
  act(run: (w: Works) => Done, sound: "forge" | "loot" | "place" = "loot"): Done {
    const res = run(this.works);
    if (res.ok) this.audio[sound]();
    else this.audio.deny();
    this.applyArm();
    this.pushHud(true);
    if (res.ok) this.persist();
    return res;
  }

  clang() {
    this.audio.forge();
  }

  /** Finca o marco onde o jogador está. */
  claimHere() {
    this.say(this.act((w) => w.claim(), "place").text);
  }

  use(id: ItemId): Done {
    const p = this.player;
    const share = id === "fruta" ? 0.18 : id === "pocao" ? 0.5 : 0;
    if (!share) return { ok: false, text: "Isso não se usa assim." };
    if (p.dead) return { ok: false, text: "Tarde demais." };
    if (countOf(this.save, id) <= 0) return { ok: false, text: `Sem ${itemDef(id).name.toLowerCase()}.` };
    if (this.drinkCd > 0) return { ok: false, text: `Espere ${Math.ceil(this.drinkCd)} s.` };
    if (p.hp >= p.maxHp) return { ok: false, text: "Vida já está cheia." };
    give(this.save, id, -1);
    this.drinkCd = 6;
    this.heal(p.maxHp * share);
    this.audio.loot();
    this.pushHud(true);
    return { ok: true, text: `${itemDef(id).name} usada.` };
  }

  /** Família de arma da classe. Hoje todo mundo luta de espada. */
  private family(): Family {
    return "espada";
  }

  private applyArm() {
    this.arm = this.works.arm();
    const sword = this.heroRig.hero?.sword;
    if (!sword) return;
    const color = this.arm?.color ?? 0xd8d2c6;
    const glow = this.arm?.glow ?? 0;
    for (const i of [0, 1]) {
      const blade = sword.children[i] as THREE.Mesh;
      const m = (blade.userData.own as THREE.MeshLambertMaterial | undefined) ?? (blade.material as THREE.MeshLambertMaterial).clone();
      blade.userData.own = blade.material = m;
      m.color.setHex(color);
      m.emissive.setHex(color).multiplyScalar(glow);
    }
  }

  private gainXp(n: number) {
    this.player.xp += n;
    while (this.player.xp >= xpNeed(this.player.level)) {
      this.player.xp -= xpNeed(this.player.level);
      this.player.level += 1;
      this.recomputeMax(true);
      this.audio.level();
      this.say(`Nível ${this.player.level}`);
    }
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
    this.player.visual = 1.08;
    this.player.buff = "";
    this.recomputeMax(true);
    this.putPlayer(SPAWN_X, SPAWN_Z);
    this.player.yaw = 0;
    this.say("Uma alma nova. O mundo não esqueceu.");
    this.swapHero();
    this.toolKey = "";
    this.toolMesh = null;
    this.applyArm();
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
    this.canvas.removeEventListener("mousedown", this.onMouseDown);
    window.removeEventListener("mouseup", this.onMouseUp);
    document.removeEventListener("pointerlockchange", this.onMouseLock);
    document.removeEventListener("pointerlockerror", this.onMouseDeny);
    this.canvas.removeEventListener("pointerleave", this.onMouseOut);
    this.onMouse = null;
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.canvas.removeEventListener("wheel", this.onWheel);
    this.canvas.removeEventListener("contextmenu", this.onContext);
    this.ro.disconnect();
    if (window.__controlsTest?.getYaw === this.boundYaw) delete window.__controlsTest;
    this.works.dispose();
    this.terrain.dispose();
    this.air.dispose();
    this.bursts.dispose();
    for (const ping of this.pings) ping.remove();
    for (const f of this.floaters) f.el.remove();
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
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(this.quality > 0 ? Math.min(1, this.dpr) : this.dpr);
    this.renderer.setSize(w, h, false);
    const aspect = w / Math.max(1, h);
    this.camera.aspect = aspect;
    if (w < 64 || h < 64) {
      this.camera.updateProjectionMatrix();
      return;
    }
    this.baseFov = this.camera.fov = aspect < 0.9 ? 56 : 48;
    if (!this.camTuned) this.camDist = aspect < 0.9 ? 5.1 : 5.8;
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

  private frame() {
    if (this.disposed) return;
    this.timer.update();
    let delta = this.timer.getDelta();
    this.tuneQuality(delta);
    if (delta > 0.1) delta = 0.1;
    if (this.paused) {
      this.acc = 0;
      this.wish = null;
    } else if (this.hitStop > 0) this.hitStop -= delta;
    else {
      this.acc = Math.min(this.acc + delta, DT * 6);
      while (this.acc >= DT) {
        this.step(DT);
        this.acc -= DT;
      }
    }
    this.renderWorld(this.paused ? 0 : delta);
  }

  /** Aparelho que não segura 40 quadros perde resolução, depois alcance, depois sombra. */
  private tuneQuality(delta: number) {
    if (delta > 0.25 || this.quality >= 3 || this.paused) return;
    this.watch += delta;
    if (this.watch < 2) return;
    this.slow += (delta - this.slow) * 0.03;
    if (this.watch < 5 || this.slow < 1 / 40) return;
    this.quality += 1;
    this.watch = 0;
    this.slow = 0;
    if (this.quality === 1 && this.dpr > 1) this.resize();
    else if (this.quality <= 2) {
      this.quality = 2;
      this.terrain.setLevel(2);
      this.air.setShadow(1024);
    } else this.air.sun.castShadow = false;
  }

  private putPlayer(x: number, z: number) {
    const p = this.player;
    p.x = p.ox = x;
    p.z = p.oz = z;
    p.y = this.world.standY(x, z) ?? this.world.floorY(x, z, MAX_Y - 1);
    p.oy = p.y;
    p.vy = 0;
    p.lift = 0;
    p.rollT = 0;
    p.poseT = 0;
    p.striking = false;
    p.lunge = 0;
    p.dashT = 0;
    p.pushX = p.pushZ = 0;
    p.stamina = STAMINA;
    p.grounded = true;
    this.velX = this.velZ = 0;
    this.wish = null;
    this.lock = -1;
    this.owedYaw = this.owedPitch = 0;
    this.camSnap = true;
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
    this.player.ox = this.player.x;
    this.player.oy = this.player.y + this.player.lift;
    this.player.oz = this.player.z;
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
    for (let i = 0; i < 9; i++) {
      if (!this.edge(`Digit${i + 1}`)) continue;
      if (this.build) this.selectBlock(i);
      else if (i < this.save.soul.skills.length) this.req.skill = i;
    }
    if (this.edge("Space")) this.req.jump = true;
    if (this.edge("ShiftLeft") || this.edge("ShiftRight")) this.req.dodge = true;
    if (this.edge("KeyB")) this.req.build = true;
    if (this.edge("KeyX")) this.req.brk = true;
    if (this.edge("KeyG")) this.req.place = true;
    if (this.edge("KeyR")) this.req.lock = true;
    if (this.req.lock) this.toggleLock();
    this.keepLock(dt);
    // Movimento lento do mouse não acumula até virar troca de alvo.
    if (this.mouseHeld || this.mouseFree) this.swipe *= Math.exp(-dt * 5);
    // Cursor solto encostado na borda continua girando.
    if (this.mouseEdge !== 0 && this.lock < 0) this.owedYaw -= this.mouseEdge * 2.4 * this.prefs.look * dt;

    if ((this.holdWork || (this.holdMain && !this.build) || this.held("KeyF")) && this.works.target && this.player.poseT <= 0) this.req.attack = true;

    if (this.build && this.edge("KeyT") && !this.works.mine()) this.claimHere();

    if (this.req.build) {
      this.build = !this.build;
      this.say(this.build ? "Construção" : "Combate");
    }

    const p = this.player;
    for (let i = 0; i < 3; i++) p.skillCd[i] = Math.max(0, p.skillCd[i] - dt);
    this.drinkCd = Math.max(0, this.drinkCd - dt);
    this.works.step(dt, !p.dead && !this.build && !this.foeNear());
    this.stepBurns(dt);
    p.attackCd = Math.max(0, p.attackCd - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.hurt = Math.max(0, p.hurt - dt);
    p.lift *= Math.exp(-dt * 13);
    p.stamWait = Math.max(0, p.stamWait - dt);
    if (p.stamWait <= 0) p.stamina = Math.min(STAMINA, p.stamina + dt * 42);
    p.rollCd = Math.max(0, p.rollCd - dt);
    p.comboT = Math.max(0, p.comboT - dt);
    if (p.poseT > 0) {
      p.poseT += dt / Math.max(0.16, p.poseDur);
      if (this.toil && p.poseT >= STRIKE_AT) this.landWork();
      if (p.striking && p.poseT >= STRIKE_AT) this.landStrike();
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
      this.takeWish();
      this.movePlayer(dt);
      if (this.build && this.req.place) this.doPlace();
      if (this.build && this.req.brk) this.doBreak();
      const race = raceById(this.save.soul.race);
      if (race.id === "pantano") p.hp = Math.min(p.maxHp, p.hp + dt * 1.4);
    }

    this.updateMobs(dt);
    this.updateBolts(dt);
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 1.1;
      const wild = this.mobs.filter((m) => m.team === "wild" && m.alive).length;
      const cap = 14 + Math.min(MOB_POOL - 14, Math.floor(p.level / 2));
      if (wild < cap) this.spawnWild();
    }

    this.req.attack = false;
    this.req.skill = -1;
    this.req.jump = false;
    this.req.place = false;
    this.req.brk = false;
    this.req.build = false;
    this.req.dodge = false;
    this.req.lock = false;
    this.prev.clear();
    for (const k of this.down) this.prev.add(k);

    this.hudT += dt;
    this.saveT += dt;
    if (this.hudT >= 0.1) {
      this.hudT = 0;
      this.pushHud(false);
      this.drawMinimap();
      this.notePlace();
    }
    if (this.saveT >= 4) {
      this.saveT = 0;
      this.persist();
    }
  }

  /** Manche e teclado somados, no máximo 1 de comprimento. */
  private readStick() {
    let x = this.stick.x;
    let y = this.stick.y;
    if (this.held("KeyA") || this.held("ArrowLeft")) x -= 1;
    if (this.held("KeyD") || this.held("ArrowRight")) x += 1;
    if (this.held("KeyW") || this.held("ArrowUp")) y += 1;
    if (this.held("KeyS") || this.held("ArrowDown")) y -= 1;
    const len = Math.hypot(x, y);
    if (len < 0.14) return { x: 0, y: 0, len: 0 };
    const cap = Math.max(1, len);
    return { x: x / cap, y: y / cap, len: Math.min(1, len) };
  }

  /** Direção do manche no mundo, vista da câmera. */
  private toWorld(x: number, y: number) {
    const s = Math.sin(this.camYaw);
    const c = Math.cos(this.camYaw);
    return { x: -s * y + c * x, z: -c * y - s * x };
  }

  /**
   * Guarda o último botão apertado por um instante. Quem aperta rolar no fim
   * de um golpe rola assim que o golpe deixa, em vez de o toque se perder.
   */
  private takeWish() {
    const until = this.t + BUFFER;
    if (this.req.attack) this.wish = { kind: "attack", until, skill: 0, aim: null };
    if (this.req.skill >= 0) this.wish = { kind: "skill", until, skill: this.req.skill, aim: null };
    if (this.req.jump) this.wish = { kind: "jump", until, skill: 0, aim: null };
    if (this.req.dodge) this.wish = { kind: "dodge", until, skill: 0, aim: this.dodgeAim };
    this.dodgeAim = null;
    const w = this.wish;
    if (!w) return;
    if (this.t > w.until) {
      this.wish = null;
      return;
    }
    let done = false;
    if (w.kind === "attack") done = this.basicAttack();
    else if (w.kind === "skill") done = this.cast(w.skill);
    else if (w.kind === "dodge") done = this.startRoll(w.aim);
    else done = this.jump();
    if (done) this.wish = null;
  }

  private jump(): boolean {
    const p = this.player;
    if (p.air > 0.1 || p.vy > 0 || p.dashT > 0 || p.rollT > 0) return false;
    p.vy = 8.4;
    p.grounded = false;
    p.air = 1;
    return true;
  }

  private movePlayer(dt: number) {
    const p = this.player;
    const race = raceById(this.save.soul.race);
    const inp = this.readStick();
    if (inp.len > 0.2) {
      this.lastIX = inp.x;
      this.lastIY = inp.y;
      this.lastStickAt = this.t;
    }
    const ox = p.x;
    const oz = p.z;
    const oldYaw = p.yaw;
    this.updateSprint(dt, inp.len);
    const foe = this.sprinting ? null : this.lockMob();
    if (p.rollT > 0) {
      const def = p.rollBack ? BACKSTEP : ROLL;
      const before = 1 - p.rollT / p.rollDur;
      p.rollT = Math.max(0, p.rollT - dt);
      const u = 1 - p.rollT / p.rollDur;
      const go = (rollTravel(u) - rollTravel(before)) * def.dist;
      this.slide(p, p.rollX * go, p.rollZ * go, HERO_R);
      if (!p.rollBack && before < 0.3 && u >= 0.3) this.dust(9);
      // Já de pé e com o manche apontado: sai andando sem esperar o fim.
      if (!p.rollBack && u > 0.86 && inp.len > 0.3) p.rollT = 0;
      const carry = p.rollBack ? 0 : inp.len > 0.3 ? 4.2 : 1.6;
      this.velX = p.rollX * carry;
      this.velZ = p.rollZ * carry;
    } else if (p.dashT > 0) {
      p.dashT -= dt;
      this.velX = p.dashX * 22;
      this.velZ = p.dashZ * 22;
      this.slide(p, this.velX * dt, this.velZ * dt, HERO_R);
      this.dashHits();
      if (p.dashT <= 0) {
        this.velX *= 0.2;
        this.velZ *= 0.2;
      }
    } else {
      const dir = this.toWorld(inp.x, inp.y);
      if (foe) {
        // Andar de lado contorna o alvo em vez de escapar pela tangente.
        const gx = foe.x - p.x;
        const gz = foe.z - p.z;
        const gap = Math.hypot(gx, gz);
        if (gap > 1.2) {
          dir.x = (gx * inp.y - gz * inp.x) / gap;
          dir.z = (gz * inp.y + gx * inp.x) / gap;
        }
      }
      // Manche até a metade anda; cheio corre.
      const pace = inp.len === 0 ? 0 : inp.len < 0.55 ? 0.36 : 0.36 + ((inp.len - 0.55) / 0.45) * 0.64;
      let max = RUN_SPEED * race.spd * p.speedMul * (1 - this.world.wet(p.x, p.y, p.z) * 0.4);
      if (this.sprinting) max *= SPRINT;
      // Travado no alvo, recuar e andar de lado é mais lento que avançar.
      else if (foe) max *= 0.74 + Math.max(0, inp.y) * 0.2 - Math.max(0, -inp.y) * 0.12;
      if (p.poseT > 0) max *= p.poseT < CANCEL_AT ? 0.12 : 0.5;
      if (p.hurt > 0.1) max *= 0.45;
      const n = Math.hypot(dir.x, dir.z) || 1;
      const tx = (dir.x / n) * max * pace;
      const tz = (dir.z / n) * max * pace;
      // Peso: arranca em ~0,15 s, freia um pouco mais rápido, no ar quase não vira.
      const rate = (!p.grounded ? 9 : pace > 0 ? 34 : 42) * dt;
      const dvx = tx - this.velX;
      const dvz = tz - this.velZ;
      const dv = Math.hypot(dvx, dvz);
      const f = dv > rate ? rate / dv : 1;
      this.velX += dvx * f;
      this.velZ += dvz * f;
      if ((inp.len > 0 || foe) && (p.poseT <= 0 || p.poseT > CANCEL_AT)) {
        const wishYaw = foe ? Math.atan2(p.x - foe.x, p.z - foe.z) : Math.atan2(-dir.x, -dir.z);
        const diff = wrapAngle(wishYaw - p.yaw);
        const most = (9 + Math.abs(diff) * 3.5) * dt;
        p.yaw += Math.max(-most, Math.min(most, diff));
      }
      let mx = this.velX * dt;
      let mz = this.velZ * dt;
      if (p.lunge > 0 && p.poseT > 0.22) {
        const go = Math.min(p.lunge, dt * 6.5);
        p.lunge -= go;
        mx += p.lungeX * go;
        mz += p.lungeZ * go;
      }
      this.slide(p, mx, mz, HERO_R);
      // Correr de lado faz a câmera acompanhar a curva, de leve.
      if (this.prefs.follow && !foe && this.camFree <= 0 && !this.dragging && p.poseT <= 0) this.camYaw -= inp.x * 0.5 * dt * pace;
      if (p.poseT > 0.82 && inp.len > 0.3) p.poseT = 0;
    }
    if (Math.abs(p.pushX) + Math.abs(p.pushZ) > 0.05) {
      this.slide(p, p.pushX * dt, p.pushZ * dt, HERO_R);
      const drag = Math.exp(-dt * 9);
      p.pushX *= drag;
      p.pushZ *= drag;
    }
    this.planar = Math.hypot(p.x - ox, p.z - oz) / dt;
    this.turn += (wrapAngle(p.yaw - oldYaw) / dt - this.turn) * Math.min(1, dt * 9);

    // Passada pela distância: 1,5 bloco por ciclo andando, 2,9 correndo.
    const stride = 1.15 + this.planar * 0.31;
    const old = p.phase;
    // Ângulo entre o corpo e o passo: 0 em frente, ±π de costas.
    const heading = foe && this.planar > 0.4 && p.rollT <= 0 ? wrapAngle(Math.atan2(ox - p.x, oz - p.z) - p.yaw) : 0;
    this.strafe = heading;
    const beat = Math.abs(heading) > 1.9 ? -1 : 1;
    if (p.grounded && p.rollT <= 0) p.phase = (p.phase + beat * ((this.planar * dt) / stride) * Math.PI * 2) % (Math.PI * 2);
    const side = Math.sin(p.phase) >= 0 ? 1 : -1;
    if (side !== this.stepSide) {
      this.stepSide = side;
      if (this.planar > 3.5 && old !== p.phase) this.dust(1);
    }

    const step = this.world.floorY(p.x, p.z, p.y + 1.05);
    if (step > p.y && step <= p.y + 1.05 && p.vy <= 0) {
      p.lift -= step - p.y;
      p.y = step;
      p.vy = 0;
    }
    const was = p.grounded;
    const drop = p.vy;
    p.vy = Math.max(-26, p.vy - 27 * dt);
    p.y += p.vy * dt;
    if (p.vy > 0 && this.world.solid(Math.floor(p.x), Math.floor(p.y + 1.85), Math.floor(p.z))) p.vy = 0;
    const g = this.world.floorY(p.x, p.z, p.y + 0.5);
    if (p.y <= g) {
      p.y = g;
      p.vy = 0;
      p.grounded = true;
    } else if (was && p.vy <= 0 && p.y - g <= 1.05) {
      // Descer um degrau não é cair.
      p.lift += p.y - g;
      p.y = g;
      p.vy = 0;
      p.grounded = true;
    } else p.grounded = false;
    p.air = p.grounded ? 0 : p.air + dt;
    if (!was && p.grounded && drop < -7) {
      p.lift -= 0.12;
      this.dust(8);
    }
    if (p.y < -2) this.killPlayer("O chão sumiu.");
  }

  /** Segurar o botão de rolar com o manche apontado: dispara, gastando fôlego. */
  private updateSprint(dt: number, push: number) {
    const p = this.player;
    const held = this.holdRun || this.held("ShiftLeft") || this.held("ShiftRight");
    if (!held) {
      this.runT = 0;
      this.winded = false;
    } else this.runT += dt;
    this.sprinting = held && !this.winded && this.runT > 0.25 && push > 0.5 && p.rollT <= 0 && p.dashT <= 0 && p.poseT <= 0 && p.stamina > 0;
    if (!this.sprinting) return;
    p.stamina = Math.max(0, p.stamina - SPRINT_COST * dt);
    p.stamWait = Math.max(p.stamWait, 0.35);
    // Zerou: só volta a disparar depois de soltar o botão.
    if (p.stamina <= 0) this.winded = true;
  }

  private dust(n: number) {
    const p = this.player;
    const top = BIOMES.find((b) => b.id === this.world.biomeId(p.x, p.z))!.top;
    const c = new THREE.Color().setRGB(top[0] * 0.6 + 0.3, top[1] * 0.6 + 0.28, top[2] * 0.6 + 0.24, THREE.SRGBColorSpace);
    this.bursts.emit(p.x, p.y + 0.08, p.z, { n, color: c.getHex(), size: n > 3 ? 0.3 : 0.18, speed: n > 3 ? 1.7 : 0.6, up: 0.7, life: 0.5, spread: 0.3 });
  }

  /** Move um corpo de raio `r`, sobe degrau de 1 bloco e desliza em parede e tronco. */
  private slide(b: { x: number; y: number; z: number }, dx: number, dz: number, r: number) {
    const w = this.world;
    const blocked = (x: number, z: number) => {
      const h = w.floorY(x, z, b.y + 1.05);
      if (h > b.y + 1.05) return true;
      return w.solid(Math.floor(x), Math.floor(Math.max(h, b.y) + 0.02) + 1, Math.floor(z));
    };
    if (!blocked(b.x + dx, b.z)) b.x += dx;
    if (!blocked(b.x, b.z + dz)) b.z += dz;
    const eps = 0.001;
    if (blocked(b.x + r, b.z)) b.x = Math.min(b.x, Math.floor(b.x + r) - r - eps);
    else if (blocked(b.x - r, b.z)) b.x = Math.max(b.x, Math.floor(b.x - r) + 1 + r + eps);
    if (blocked(b.x, b.z + r)) b.z = Math.min(b.z, Math.floor(b.z + r) - r - eps);
    else if (blocked(b.x, b.z - r)) b.z = Math.max(b.z, Math.floor(b.z - r) + 1 + r + eps);
    const q = r * 0.72;
    for (const [cx, cz] of CORNERS) {
      const x = b.x + cx * q;
      const z = b.z + cz * q;
      if (!blocked(x, z)) continue;
      const inX = cx > 0 ? x - Math.floor(x) : Math.floor(x) + 1 - x;
      const inZ = cz > 0 ? z - Math.floor(z) : Math.floor(z) + 1 - z;
      if (inX < inZ) b.x -= cx * (inX + eps);
      else b.z -= cz * (inZ + eps);
    }
    b.x = Math.min(WORLD - 9.4, Math.max(9.4, b.x));
    b.z = Math.min(WORLD - 9.4, Math.max(9.4, b.z));
  }

  private rollSafe() {
    const p = this.player;
    if (p.rollT <= 0) return false;
    const def = p.rollBack ? BACKSTEP : ROLL;
    const at = p.rollDur - p.rollT;
    return at >= def.safeFrom && at <= def.safeTo;
  }

  /** Com direção, rola para lá. Sem direção, salta para trás. */
  private startRoll(aim: { x: number; y: number } | null): boolean {
    const p = this.player;
    if (p.dead || p.rollT > 0 || p.rollCd > 0 || p.dashT > 0 || p.air > 0.12 || p.stamina <= 0) return false;
    if (p.poseT > 0.24 && p.poseT < CANCEL_AT) return false;
    let dir = aim ?? this.readStick();
    if (Math.hypot(dir.x, dir.y) < 0.22 && this.t - this.lastStickAt < 0.18) dir = { x: this.lastIX, y: this.lastIY };
    p.rollBack = Math.hypot(dir.x, dir.y) < 0.22;
    if (p.rollBack) {
      p.rollX = Math.sin(p.yaw);
      p.rollZ = Math.cos(p.yaw);
    } else {
      const to = this.toWorld(dir.x, dir.y);
      const n = Math.hypot(to.x, to.z) || 1;
      p.rollX = to.x / n;
      p.rollZ = to.z / n;
      p.yaw = Math.atan2(-p.rollX, -p.rollZ);
    }
    const def = p.rollBack ? BACKSTEP : ROLL;
    p.rollDur = p.rollT = def.dur;
    p.rollCd = def.dur + 0.06;
    this.spend(def.cost);
    this.toil = null;
    p.poseT = 0;
    p.striking = false;
    p.lunge = 0;
    this.trail.length = 0;
    this.audio.roll();
    this.dust(5);
    return true;
  }

  /** O fôlego pode zerar num golpe, mas nunca fica negativo. */
  private spend(cost: number) {
    const p = this.player;
    p.stamina = Math.max(0, p.stamina - cost);
    p.stamWait = p.stamina <= 0 ? 0.9 : 0.45;
  }

  private playClip(id: string, dur: number) {
    const p = this.player;
    p.clip = id;
    p.poseDur = dur;
    p.poseT = 0.001;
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
    const held = this.lockMob();
    const prey = held ?? this.nearestWild(range);
    if (!prey) return { fx: -Math.sin(p.yaw), fz: -Math.cos(p.yaw), dist: 99, dy: 0 };
    const dx = prey.x - p.x;
    const dz = prey.z - p.z;
    const dist = Math.hypot(dx, dz) || 1;
    const fx = dx / dist;
    const fz = dz / dist;
    if (held) p.yaw = Math.atan2(-fx, -fz);
    return { fx, fz, dist, dy: (prey.y - p.y) / dist };
  }

  /** Monstro caçando ou colado: o botão volta a ser de luta. */
  private foeNear() {
    const p = this.player;
    return this.mobs.some((m) => m.alive && m.team === "wild" && Math.hypot(m.x - p.x, m.z - p.z) < (m.aggro ? 9 : 4));
  }

  /** Picareta no veio ou machado no tronco, se houver um na frente. */
  private startWork(): boolean {
    const p = this.player;
    const t = this.works.target;
    const go = this.works.begin();
    if (!t || !go) return false;
    if (p.attackCd > 0 || p.rollT > 0 || p.dashT > 0 || p.air > 0.12 || p.poseT > 0) return false;
    if ("why" in go) {
      this.say(go.why);
      this.audio.deny();
      p.attackCd = 0.6;
      return true;
    }
    p.yaw = Math.atan2(p.x - t.x - 0.5, p.z - t.z - 0.5);
    this.holdTool(go.tool, go.level);
    this.playClip(go.tool === "machado" ? "cortar" : "minerar", 0.62 / go.speed);
    p.striking = false;
    p.lunge = 0;
    this.toil = t;
    return true;
  }

  private landWork() {
    const t = this.toil!;
    this.toil = null;
    const hit = this.works.strike(t);
    if (!hit) return;
    this.audio.chip(hit.metal);
    if (hit.broke) this.audio.loot();
    this.shake = Math.max(this.shake, hit.broke ? 0.12 : 0.05);
  }

  /** Põe a ferramenta na mão da espada. `null` devolve a arma. */
  private holdTool(tool: "picareta" | "machado" | "pa" | null, level = 0) {
    const sword = this.heroRig.hero?.sword;
    if (!sword?.parent) return;
    if (tool) {
      const key = `${tool}${level}`;
      if (key !== this.toolKey || !this.toolMesh) {
        if (this.toolMesh) dropGroup(this.toolMesh);
        this.toolMesh = this.works.toolMesh(tool, level);
        this.toolKey = key;
        sword.parent.add(this.toolMesh);
      }
    }
    if (this.toolMesh) this.toolMesh.visible = tool !== null;
    sword.visible = tool === null;
  }

  private stepBurns(dt: number) {
    for (const [m, b] of this.burns) {
      b.left -= dt;
      b.next -= dt;
      if (!m.alive || b.left <= 0) {
        this.burns.delete(m);
        continue;
      }
      if (b.next > 0) continue;
      b.next = 0.6;
      this.bursts.emit(m.x, m.y + 0.7, m.z, { n: 5, color: 0xff7a2a, size: 0.16, speed: 0.6, up: 1.8, life: 0.5, spread: 0.3 });
      this.hurtMob(m, b.dmg, 0, 0);
    }
  }

  /** Efeito do metal da arma no golpe básico. */
  private armHit(m: Mob, dealt: number) {
    const perk = this.arm?.perk;
    if (!perk || !m.alive) return;
    if (perk === "gelo") m.slow = Math.max(m.slow, 1.6);
    else if (perk === "peso") {
      m.stun = Math.max(m.stun, 0.35);
      m.wind = 0;
    } else if (perk === "brasa") this.burns.set(m, { left: 3, next: 0.6, dmg: dealt * 0.12 });
  }

  /** Arma o golpe. O dano só sai quando a lâmina passa, em `landStrike`. */
  private basicAttack(): boolean {
    const p = this.player;
    if (this.works.target && !this.build && this.lock < 0) return this.startWork();
    if (p.attackCd > 0 || p.dead || p.rollT > 0 || p.dashT > 0 || p.stamina <= 0) return false;
    if (p.poseT > 0 && p.poseT < CANCEL_AT) return false;
    p.combo = p.comboT > 0 ? (p.combo + 1) % SWORD_CLIPS.length : 0;
    const dur = [0.52, 0.5, 0.7][p.combo] / (this.arm?.speed ?? 1);
    p.comboT = dur + 0.35;
    const stick = this.readStick();
    if (stick.len > 0.3) {
      const to = this.toWorld(stick.x, stick.y);
      p.yaw = Math.atan2(-to.x, -to.z);
    }
    const aim = this.facePrey(3.6);
    if (aim.dist < 3.6) p.yaw = Math.atan2(-aim.fx, -aim.fz);
    this.toil = null;
    this.playClip(SWORD_CLIPS[p.combo], dur);
    this.spend([11, 11, 17][p.combo]);
    this.audio.swing(p.combo === 2);
    p.striking = true;
    p.lunge = aim.dist < 3.6 ? Math.max(0, Math.min(1.3, aim.dist - 1.15)) : 0.45;
    p.lungeX = aim.fx;
    p.lungeZ = aim.fz;
    return true;
  }

  private landStrike() {
    const p = this.player;
    p.striking = false;
    const fx = -Math.sin(p.yaw);
    const fz = -Math.cos(p.yaw);
    const dmg = (13 + (p.level - 1) * 1.7) * raceById(this.save.soul.race).dmg * p.dmgMul * [1, 1.12, 1.6][p.combo] * (this.arm?.dmg ?? 1);
    const perk = this.arm?.perk;
    let hit = false;
    for (const m of this.mobs) {
      if (!m.alive || m.team !== "wild" || Math.abs(m.y - p.y) > 2.2) continue;
      const dx = m.x - p.x;
      const dz = m.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 2.45 + m.scale * 0.2) continue;
      const dot = dist < 0.001 ? 1 : (dx * fx + dz * fz) / dist;
      if (dot < 0.15 && dist > 1.2) continue;
      let mul = 1;
      if (perk === "luz" && UNHOLY.has(m.kind)) mul = 1.35;
      if (perk === "fortuna" && Math.random() < 0.15) {
        mul = 2;
        this.floatAt(m.x, m.y + m.crown + 0.4, m.z, "crítico", "#f0bb3a");
      }
      const dealt = this.hurtMob(m, dmg * mul, fx, fz);
      this.armHit(m, dealt);
      if (perk === "vampiro") this.heal(dealt * 0.06);
      hit = true;
    }
    if (hit) {
      this.audio.hit();
      this.hitStop = p.combo === 2 ? 0.075 : 0.045;
      this.shake = Math.max(this.shake, p.combo === 2 ? 0.13 : 0.07);
    }
  }

  private cast(index: number): boolean {
    const p = this.player;
    const soul = this.save.soul.skills[index];
    if (!soul || p.skillCd[index] > 0 || p.dead || p.rollT > 0 || (p.striking && p.poseT > 0.2)) return false;
    p.striking = false;
    p.lunge = 0;
    const def = skillById(soul.id);
    const race = raceById(this.save.soul.race);
    p.skillCd[index] = def.cd * race.cdr * (1 - ["F", "D", "C", "B", "A", "S"].indexOf(soul.rank) * 0.025);
    const power = (def.ult ? 36 : 16) * SKILL_MUL[soul.rank] * (1 + (p.level - 1) * 0.07) * race.dmg * p.dmgMul * (this.arm?.dmg ?? 1);
    this.toil = null;
    this.audio.cast(def.ult);
    const aim = this.facePrey(7);
    const fx = aim.fx;
    const fz = aim.fz;
    if (aim.dist < 8) p.yaw = Math.atan2(-fx, -fz);
    this.playClip(skillClipId(def.fx, def.ult), def.ult ? 0.8 : 0.56);
    p.poseT = 0.12;
    if (def.fx === "dash") {
      p.dashT = 0.18;
      p.dashX = fx;
      p.dashZ = fz;
      this.dashDmg = power;
      this.dashHit.clear();
      return true;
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
      return true;
    }
    if (def.fx === "bolt") {
      const fast = def.id === "lamina" ? 20 : def.id === "gancho" ? 11 : 15;
      this.fire(p.x, p.y + 1, p.z, fx * fast, aim.dy * fast, fz * fast, power, "player", def.id === "gancho" ? 2.4 : 0.4);
      return true;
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
      this.bursts.emit(p.x, p.y + 0.2, p.z, { n: 34, color: def.ult ? 0xffb060 : 0xcbb894, size: 0.34, speed: radius * 2.2, up: 1.6, life: 0.7, spread: 0.6 });
      this.shake = Math.max(this.shake, def.ult ? 0.45 : 0.2);
      return true;
    }
    if (def.fx === "buff") {
      if (def.id === "muralha") this.applyBuff("Muralha", 4, { dr: 0.55 });
      else if (def.id === "colosso") {
        this.applyBuff("Colosso", 8, { dmg: 1.4, dr: 0.4, visual: 1.32 });
        this.heal(p.maxHp * 0.2);
      } else if (def.id === "ancestral") this.applyBuff("Fúria ancestral", 7, { dmg: 1.85, speed: 1.32 });
      else this.applyBuff("Fúria", 5, { dmg: 1.45, speed: 1.25 });
      return true;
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
      return true;
    }
    if (def.fx === "root") {
      const radius = def.ult ? 6.6 : 4.6;
      this.bursts.emit(p.x, p.y + 0.1, p.z, { n: 30, color: 0x7fae5a, size: 0.26, speed: radius * 1.8, up: 1.1, life: 0.7, spread: 0.8 });
      const slow = def.ult ? 3.3 : 2.6;
      for (const m of this.mobs) {
        if (!m.alive || m.team !== "wild") continue;
        if (Math.hypot(m.x - p.x, m.z - p.z) <= radius) {
          m.slow = Math.max(m.slow, slow);
          this.hurtMob(m, power * (def.ult ? 1 : 0.45), 0, 0);
        }
      }
      return true;
    }
    if (def.fx === "execute") {
      const m = this.nearestWild(3.5);
      if (!m) return true;
      const finisher = m.hp / m.max < 0.4 ? 2.7 : 1.15;
      this.hurtMob(m, power * finisher, fx, fz);
      return true;
    }
    if (def.fx === "storm") {
      for (let i = -2; i <= 2; i++) {
        const a = p.yaw + i * 0.18;
        const dx = -Math.sin(a);
        const dz = -Math.cos(a);
        this.fire(p.x, p.y + 1, p.z, dx * 16, aim.dy * 16, dz * 16, power * 0.55, "player", 0.3);
      }
      return true;
    }
    if (def.fx === "summon") this.summon();
    return true;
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

  private fire(x: number, y: number, z: number, vx: number, vy: number, vz: number, dmg: number, team: "player" | "wild", knock: number, owner = -1) {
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
    b.owner = owner;
    b.mesh.visible = true;
    (b.mesh.material as THREE.MeshBasicMaterial).color.set(team === "player" ? 0xf3ead7 : 0xc44b3c);
  }

  private hurtMob(m: Mob, dmg: number, kx: number, kz: number): number {
    if (!m.alive || m.team !== "wild") return 0;
    const dealt = Math.max(1, dmg);
    m.hp -= dealt;
    m.hurt = 0.12;
    m.aggro = true;
    m.back = false;
    const len = Math.hypot(kx, kz) || 1;
    this.pushMob(m, (kx / len) * 0.35, (kz / len) * 0.35);
    // Golpe pesado para o corpo dela interrompe o ataque que estava armando.
    if (dealt > m.max * 0.14) {
      m.stun = 0.28;
      m.wind = 0;
      m.cd = Math.max(m.cd, 0.5);
    }
    this.bursts.emit(m.x, m.y + m.crown * m.scale * 0.55, m.z, { n: 7, color: 0xffe2b0, size: 0.09, speed: 3.4, up: 2, life: 0.32, spread: 0.2, fall: 7 });
    this.floatAt(m.x, m.y + m.crown, m.z, `${Math.round(dealt)}`, "#f3ead7");
    if (m.hp <= 0) this.killMob(m, true);
    return dealt;
  }

  private killMob(m: Mob, byPlayer: boolean) {
    if (!m.alive) return;
    m.alive = false;
    m.dying = DYING;
    m.wind = 0;
    this.bursts.emit(m.x, m.y + 0.6, m.z, { n: 16, color: MONSTERS[m.kind].color, size: 0.22, speed: 1.4, up: 1.7, life: 0.9, spread: 0.5 });
    m.aggro = false;
    if (!byPlayer || m.team !== "wild") {
      m.wait = m.team === "ally" ? 999 : 3.5;
      return;
    }
    const def = MONSTERS[m.kind];
    const gain = Math.round(def.xp * (0.65 + rankIndex(m.rank) * 0.28));
    this.save.kills += 1;
    this.floatAt(m.x, m.y + m.crown + 0.3, m.z, `+${gain} xp`, "#e2b341");
    const ix = Math.floor(m.x);
    const iz = Math.floor(m.z);
    const drop = blockIndex(biomeDrop(this.world.biomeId(ix, iz)));
    this.save.bag[drop] = Math.min(200, (this.save.bag[drop] ?? 0) + 1);
    if (Math.random() < 0.45) this.save.bag[1] = Math.min(200, this.save.bag[1] + 1);
    if (Math.random() < 0.3) this.save.bag[2] = Math.min(200, this.save.bag[2] + 1);
    this.audio.hit();
    this.gainXp(gain);
    if (this.arm?.perk === "sol") this.heal(this.player.maxHp * 0.08);
    m.wait = 7 + Math.random() * 6;
  }

  private hurtPlayer(amount: number, killer: Mob | null) {
    const p = this.player;
    if (p.dead || p.invuln > 0 || this.rollSafe()) return;
    const dealt = Math.max(1, amount * (1 - p.dr));
    p.hp -= dealt;
    p.invuln = 0.38;
    p.hurt = 0.28;
    this.shake = Math.min(0.7, this.shake + 0.28);
    this.audio.hurt();
    this.floatAt(p.x, p.y + 1.8, p.z, `${Math.round(dealt)}`, "#c44b3c");
    if (killer) {
      p.killer = killer.id;
      const d = Math.hypot(p.x - killer.x, p.z - killer.z) || 1;
      p.pushX = ((p.x - killer.x) / d) * 5;
      p.pushZ = ((p.z - killer.z) / d) * 5;
    }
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
    p.rollT = 0;
    p.poseT = 0;
    p.striking = false;
    p.deadText = text;
    this.save.deaths += 1;
    this.audio.die();
    this.persist();
  }

  private respawn() {
    const p = this.player;
    p.dead = false;
    p.hp = p.maxHp;
    this.putPlayer(SPAWN_X, SPAWN_Z);
    this.terrain.warm(p.x, p.z, p.y);
    p.buffT = 0;
    p.buff = "";
    p.dmgMul = p.speedMul = 1;
    p.dr = 0;
    p.visual = 1.08;
    for (const m of this.mobs) {
      m.aggro = false;
      m.wind = 0;
      if (m.alive && m.team === "wild" && Math.hypot(m.x - p.x, m.z - p.z) < CAMP_R) this.relocate(m);
    }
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
    const spot = { x: this.player.x, y: this.player.y, z: this.player.z };
    this.bursts.emit(spot.x, spot.y + 0.4, spot.z, { n: 24, color: 0xbfd8ff, size: 0.24, speed: 2.4, up: 1.8, life: 0.7, spread: 0.6 });
    this.placeMob(ally, "lobo", "B", "ally", spot.x, spot.y, spot.z, "Lobo chamado");
    ally.ally = 16;
    ally.max = 90;
    ally.hp = 90;
    this.say("Um lobo atende.");
  }

  private pushMob(m: Mob, dx: number, dz: number) {
    this.slide(m, dx, dz, MOB_R);
  }

  private updateMobs(dt: number) {
    const p = this.player;
    let arming = 0;
    for (const m of this.mobs) if (m.alive && m.team === "wild" && m.wind > 0) arming++;
    for (const m of this.mobs) {
      m.ox = m.x;
      m.oy = m.y + m.lift;
      m.oz = m.z;
      m.lift *= Math.exp(-dt * 11);
      if (!m.alive) {
        m.dying -= dt;
        m.wait -= dt;
        if (m.team === "wild" && m.wait <= 0 && m.dying <= 0) this.relocate(m);
        continue;
      }
      m.age += dt;
      m.cd = Math.max(0, m.cd - dt);
      m.slow = Math.max(0, m.slow - dt);
      m.hurt = Math.max(0, m.hurt - dt);
      m.stun = Math.max(0, m.stun - dt);
      m.after = Math.max(0, m.after - dt);
      if (m.team === "ally") {
        m.ally -= dt;
        if (m.ally <= 0) {
          this.killMob(m, false);
          continue;
        }
      }
      const def = MONSTERS[m.kind];
      const target = this.pickTarget(m);
      const foe = m.team === "wild" || (target !== null && target !== p && "team" in target);
      const gap = target ? Math.hypot(target.x - m.x, target.z - m.z) : 99;
      const home = Math.hypot(m.x - m.homeX, m.z - m.homeZ);
      let tx = m.wx;
      let tz = m.wz;
      let stop = 0.4;
      let pace = 0.42;
      let chasing = false;

      if (m.team === "wild") {
        if (!target || (home > 30 && gap > 4)) {
          if (m.aggro) m.back = true;
          m.aggro = false;
        }
        if (m.back && home < 6) m.back = false;
        const sees = target !== null && Math.abs(target.y - m.y) < 6 && gap < def.aggro * (0.9 + rankIndex(m.rank) * 0.04);
        if (!m.aggro && !m.back && sees && m.age > 0.6) {
          m.aggro = true;
          // Um instante de aviso entre notar e correr.
          m.after = 0.4;
          if (target === p) this.floatAt(m.x, m.y + m.crown * m.scale + 0.3, m.z, "!", "#e2b341");
        }
      }

      if (target && (m.team === "ally" || m.aggro)) {
        chasing = true;
        tx = target.x;
        tz = target.z;
        stop = foe ? def.range * 0.72 : 1.2;
        pace = 1;
        const ready = foe && m.wind <= 0 && m.after <= 0 && m.stun <= 0 && m.cd <= 0;
        const level = Math.abs(target.y - m.y) < 2.4 || def.ranged;
        // No corpo a corpo, no máximo dois armam o golpe ao mesmo tempo.
        if (ready && level && gap < def.range + m.scale * 0.15 && (m.team === "ally" || def.ranged || arming < 2)) {
          m.windFull = m.wind = def.ranged ? 0.6 : 0.38 + m.scale * 0.14;
          arming++;
        }
      } else if (m.back) {
        tx = m.homeX;
        tz = m.homeZ;
        stop = 2;
        pace = 0.8;
      } else {
        m.wander -= dt;
        if (m.wander <= 0) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() < 0.4 ? 0 : 5;
          m.wx = r ? m.homeX + Math.cos(a) * r : m.x;
          m.wz = r ? m.homeZ + Math.sin(a) * r : m.z;
          m.wander = 2 + Math.random() * 3;
        }
        const away = Math.hypot(m.x - p.x, m.z - p.z);
        if (m.team === "wild" && (away > 60 || Math.abs(m.y - p.y) > 15) && (away > MOB_SIGHT + 8 || !this.exposed(m.x, m.y, m.z))) {
          this.relocate(m);
          continue;
        }
      }

      const dx = tx - m.x;
      const dz = tz - m.z;
      const dist = Math.hypot(dx, dz) || 1;
      const x0 = m.x;
      const z0 = m.z;
      const busy = m.wind > 0 || m.after > 0 || m.stun > 0;
      if (m.wind > 0) {
        m.wind -= dt;
        // Trava a mira no fim: dá tempo de rolar para o lado.
        if (m.wind > m.windFull * 0.35) m.yaw = Math.atan2(-dx, -dz);
        if (m.wind <= 0) {
          m.wind = 0;
          m.cd = def.ranged ? 1.5 : 1.1;
          m.after = 0.42;
          if (target) this.mobStrike(m, target);
          if (!m.alive) continue;
        }
      } else if (chasing && m.stun <= 0) m.yaw = Math.atan2(-dx, -dz);

      if (!busy && dist > stop) {
        const sp = def.speed * pace * (0.92 + rankIndex(m.rank) * 0.03) * (m.slow > 0 ? 0.42 : 1);
        const go = Math.min(sp * dt, dist - stop);
        this.pushMob(m, (dx / dist) * go, (dz / dist) * go);
        if (!chasing) m.yaw = Math.atan2(-dx, -dz);
      }
      for (const o of this.mobs) {
        if (o === m || !o.alive) continue;
        const ox = m.x - o.x;
        const oz = m.z - o.z;
        const od = Math.hypot(ox, oz);
        const room = 0.55 * (m.scale + o.scale);
        if (od > 0.001 && od < room) this.pushMob(m, (ox / od) * 1.6 * dt, (oz / od) * 1.6 * dt);
      }
      if (m.team === "wild" && !p.dead && p.rollT <= 0) {
        const hx = m.x - p.x;
        const hz = m.z - p.z;
        const hd = Math.hypot(hx, hz);
        const room = 0.35 + m.scale * 0.4;
        if (hd > 0.001 && hd < room && Math.abs(m.y - p.y) < 1.5) this.pushMob(m, (hx / hd) * (room - hd) * 0.5, (hz / hd) * (room - hd) * 0.5);
      }

      const floor = this.world.floorY(m.x, m.z, m.y + 1.05);
      if (floor !== m.y) {
        m.lift += m.y - floor;
        m.y = floor;
      }
      const moved = Math.hypot(m.x - x0, m.z - z0) / dt;
      m.speed += (moved - m.speed) * Math.min(1, dt * 10);
      m.phase += (m.speed * dt * 5.2) / Math.max(0.7, m.scale);
      m.face += wrapAngle(m.yaw - m.face) * Math.min(1, dt * 9);
    }
  }

  /** O golpe sai: acerta só quem ainda está no alcance e na frente. */
  private mobStrike(m: Mob, target: { x: number; y: number; z: number }) {
    const p = this.player;
    const def = MONSTERS[m.kind];
    const dx = target.x - m.x;
    const dz = target.z - m.z;
    const len = Math.hypot(dx, dz) || 1;
    const power = def.dmg * RANK_MUL[m.rank];
    if (m.team === "ally") {
      if (target !== p && len < def.range + 0.6) this.hurtMob(target as Mob, 11 + this.player.level * 1.5, dx, dz);
      return;
    }
    if (def.ranged && len > 2.2) {
      const rise = (target.y + 0.9 - (m.y + 1.1)) / len;
      this.fire(m.x, m.y + 1.1, m.z, (dx / len) * 9.5, rise * 9.5, (dz / len) * 9.5, power, "wild", 0.2, m.id);
      return;
    }
    const fx = -Math.sin(m.yaw);
    const fz = -Math.cos(m.yaw);
    this.pushMob(m, fx * 0.35, fz * 0.35);
    if (len > Math.min(def.range, 2.6) + 0.45 || (len > 0.9 && (dx * fx + dz * fz) / len < 0.45)) return;
    if (Math.abs(target.y - m.y) > 2.4) return;
    if (target === p) this.hurtPlayer(power, m);
    else {
      const ally = target as Mob;
      ally.hp -= power * 0.6;
      ally.hurt = 0.12;
      if (ally.hp <= 0) this.killMob(ally, false);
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
            if (b.knock > 1) this.pushMob(m, b.vx * 0.04, b.vz * 0.04);
            dead = true;
            break;
          }
        }
      } else if (!this.player.dead && !this.rollSafe() && Math.hypot(this.player.x - b.x, this.player.z - b.z) < 0.7 && Math.abs(this.player.y + 0.8 - b.y) < 1.3) {
        this.hurtPlayer(b.dmg, this.mobs.find((m) => m.id === b.owner && m.alive) ?? null);
        dead = true;
      }
      if (dead) {
        b.alive = false;
        this.bursts.emit(b.x, b.y, b.z, { n: 8, color: b.team === "player" ? 0xf3ead7 : 0xe0603c, size: 0.12, speed: 2.6, up: 1, life: 0.35, spread: 0.1 });
      }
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

  private spawnWild(first = false) {
    let mob = this.mobs.find((m) => m.team === "wild" && !m.alive && m.dying <= 0 && m.wait <= 0);
    if (!mob) {
      if (this.mobs.filter((m) => m.team === "wild").length >= MOB_POOL) return;
      mob = this.createMob("slime", "F", "wild");
      this.mobs.push(mob);
    }
    this.relocate(mob, first);
  }

  private relocate(m: Mob, first = false) {
    const spot = this.findSpot(first);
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

  /** O ponto está na frente da câmera e sem relevo nem parede tapando? */
  private exposed(x: number, y: number, z: number): boolean {
    const dx = x - this.camera.position.x;
    const dz = z - this.camera.position.z;
    const half = Math.atan(Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect);
    const ahead = (dx * -Math.sin(this.camYaw) + dz * -Math.cos(this.camYaw)) / (Math.hypot(dx, dz) || 1);
    if (ahead < Math.cos(Math.min(1.5, half + 0.35))) return false;
    const c = this.camera.position;
    return this.world.sees(c.x, c.y, c.z, x, y + 1.7, z);
  }

  /**
   * Lugar para uma cria nascer: fora da câmera, atrás de relevo ou construção,
   * ou tão longe que ainda nem é desenhada.
   * `first` é o povoamento inicial, antes do primeiro quadro aparecer.
   */
  private findSpot(first = false): { x: number; y: number; z: number } | null {
    const p = this.player;
    if (this.world.caveAt(p.x, p.y + 0.5, p.z)) {
      const hide = Math.min(MOB_SIGHT, this.air.fog.far * 0.6);
      for (let i = 0; i < 12; i++) {
        const spot = this.world.caveSpot(p.x, p.y + 0.5, p.z, 16, 48);
        if (!spot || this.mobs.some((m) => m.alive && Math.abs(m.y - spot.y) < 6 && Math.hypot(m.x - spot.x, m.z - spot.z) < 5)) continue;
        if (!first && Math.hypot(spot.x - p.x, spot.z - p.z) < hide + 2 && this.exposed(spot.x, spot.y, spot.z)) continue;
        return spot;
      }
      return null;
    }
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = first ? 18 + Math.random() * 34 : 28 + Math.random() * 24;
      let x = p.x + Math.cos(a) * d;
      let z = p.z + Math.sin(a) * d;
      if (x < 12 || z < 12 || x > WORLD - 12 || z > WORLD - 12) continue;
      let y = this.world.standY(x, z);
      if (y === null) continue;
      if (!first && this.exposed(x, y, z)) {
        // Campo aberto: empurra para além do que se enxerga.
        const go = MOB_OPEN + Math.random() * 10;
        x = p.x + Math.cos(a) * go;
        z = p.z + Math.sin(a) * go;
        y = this.world.standY(x, z);
        if (y === null) continue;
      }
      // Dentro da muralha dos homens é lugar seguro, e ninguém nasce na água.
      if (y < WATER || this.world.placeAt(x, z)?.id === "cidade") continue;
      if (Math.hypot(x - SPAWN_X, z - SPAWN_Z) < CAMP_R + 2) continue;
      if (this.works.landAt(x, z)) continue;
      if (this.mobs.some((m) => m.alive && Math.hypot(m.x - x, m.z - z) < 5)) continue;
      return { x, y, z };
    }
    return null;
  }

  private createMob(kind: MonsterKind, rank: Rank, team: "wild" | "ally"): Mob {
    const made = makeCreature(kind, MONSTERS[kind].color, MONSTERS[kind].accent);
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085, 0),
      new THREE.MeshBasicMaterial({ color: RANK_COLOR[rank] }),
    );
    gem.position.y = made.crown + 0.28;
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
      ox: 0,
      oy: 0,
      oz: 0,
      lift: 0,
      face: 0,
      phase: 0,
      speed: 0,
      age: 0,
      wind: 0,
      windFull: 1,
      after: 0,
      stun: 0,
      back: false,
      lit: false,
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
    m.gem.position.y = made.crown + 0.28;
    m.mesh = made.group;
    m.rig = made.rig;
    m.crown = made.crown;
    this.scene.add(m.mesh);
    m.kind = kind;
    m.name = name;
    m.rank = rank;
    m.team = team;
    m.x = m.ox = x;
    m.y = m.oy = y;
    m.z = m.oz = z;
    m.lift = m.speed = m.age = m.wind = m.after = m.stun = 0;
    m.back = false;
    m.lit = false;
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
    m.yaw = m.face = Math.random() * Math.PI * 2;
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
    if (cell.x === px && cell.z === pz && (cell.y === py || cell.y === py + 1)) return this.refuse("Dê um passo para trás.");
    const law = this.works.may("place", cell.x, cell.y, cell.z);
    if (!law.ok) return this.refuse(law.why);
    if ((this.save.bag[this.block] ?? 0) <= 0) {
      this.say("Sem blocos.");
      return;
    }
    if (!this.world.placeCell(cell.x, cell.y, cell.z, this.block)) return;
    this.save.bag[this.block] -= 1;
    this.terrain.touch(cell.x, cell.z);
    this.audio.place();
  }

  private doBreak() {
    const cell = this.aimBreak;
    if (!cell) return;
    const law = this.works.may("dig", cell.x, cell.y, cell.z);
    if (!law.ok) return this.refuse(law.why);
    const got = this.world.breakCell(cell.x, cell.y, cell.z);
    if (got === null) return;
    this.save.bag[got] = Math.min(200, (this.save.bag[got] ?? 0) + 1);
    this.terrain.touch(cell.x, cell.z);
    this.audio.place();
  }

  private refuse(why: string) {
    this.say(why);
    this.audio.deny();
  }

  private renderWorld(dt: number) {
    const p = this.player;
    const a = Math.min(1, this.acc / DT);
    const x = p.ox + (p.x - p.ox) * a;
    const y = p.oy + (p.y + p.lift - p.oy) * a;
    const z = p.oz + (p.z - p.oz) * a;
    const biome = BIOMES.find((b) => b.id === this.world.biomeId(p.x, p.z)) ?? BIOMES[0];
    this.clock.value = this.t;

    this.poseBody(dt, x, y, z);
    this.placeCamera(dt, x, y, z);
    this.air.update(dt, this.t, biome.id, this.camera.position, x, y, z, this.camSnap, this.world.caveAt(p.x, p.y + 0.5, p.z));
    this.terrain.update(x, z, this.camera.position, p.y);
    this.camSnap = false;
    this.bursts.update(dt);

    this.flame.scale.set(1 + Math.sin(this.t * 11) * 0.08, 0.9 + Math.sin(this.t * 14) * 0.16, 1 + Math.cos(this.t * 9) * 0.08);
    this.flame.rotation.y = this.t * 2;
const flick = Math.sin(this.t * 13) * 0.12 + Math.sin(this.t * 7.3) * 0.12;
    // Embaixo da terra a mesma luz vira a tocha do herói.
    const below = this.air.under > 0.35;
    if (below) this.fireLight.position.set(x, y + 2.3, z);
    else this.fireLight.position.set(SPAWN_X + 1.4, SPAWN_Y + 1.1, SPAWN_Z + 0.2);
    this.fireLight.distance = below ? 24 : 9;
    this.fireLight.decay = below ? 1.3 : 1.8;
    this.fireLight.intensity = below ? (this.air.under - 0.35) * 34 * (1 + flick * 0.5) : 8 * (1 + flick);
    this.fireT -= dt;
    if (this.fireT <= 0 && Math.hypot(x - SPAWN_X, z - SPAWN_Z) < 30) {
      this.fireT = 0.16;
      this.bursts.emit(SPAWN_X + 1.4, SPAWN_Y + 0.6, SPAWN_Z + 0.2, { n: 1, color: 0xffa050, size: 0.07, speed: 0.4, up: 2.6, life: 1.2, spread: 0.2 });
    }

    const targetMob = p.dead ? null : this.focusMob();
    this.ring.visible = targetMob !== null;
    if (targetMob) {
      this.ring.position.set(targetMob.mesh.position.x, targetMob.mesh.position.y + 0.05, targetMob.mesh.position.z);
      (this.ring.material as THREE.MeshBasicMaterial).color.set(RANK_COLOR[targetMob.rank]);
      this.ring.scale.setScalar(0.8 + targetMob.scale * 0.35);
    }
    this.reach.visible = targetMob !== null && !this.build && p.rollT <= 0;
    if (this.reach.visible) this.reach.position.set(x, y + 0.04, z);

    this.poseMobs(dt, a);
    this.clearLens();

    for (const b of this.bolts) {
      b.mesh.visible = b.alive;
      if (b.alive) b.mesh.position.set(b.x, b.y, b.z);
    }

    if (this.build && !p.dead) this.aim();
    else this.ghost.visible = false;
    const law = this.build && this.aimPlace ? this.works.may("place", this.aimPlace.x, this.aimPlace.y, this.aimPlace.z) : null;
    this.denied = law && !law.ok ? law.why : "";
    this.works.draw(dt, this.t, this.build);
    if (this.ghost.visible && this.aimPlace) {
      (this.ghost.material as THREE.MeshBasicMaterial).color.set(this.denied ? 0xe04a38 : (BLOCKS[this.block]?.color ?? 0xf3ead7));
    }

    this.renderer.render(this.scene, this.camera);
    this.placeFloaters(dt);
    this.placePings();
  }

  private poseBody(dt: number, x: number, y: number, z: number) {
    const p = this.player;
    const rolling = p.rollT > 0;
    const u = rolling ? 1 - p.rollT / p.rollDur : 0;
    p.face += wrapAngle(p.yaw - p.face) * (1 - Math.exp(-dt * (rolling ? 30 : 18)));
    const tumble = rolling && !p.rollBack;
    // Encolhido, o centro do corpo desce até rolar rente ao chão.
    const mid = 0.92 - (tumble ? rollTuck(u) * 0.46 : 0);
    const hop = rolling && p.rollBack ? Math.sin(Math.min(1, u * 1.25) * Math.PI) * 0.16 : 0;
    this.pivot.position.set(x, y + (mid + hop) * p.visual, z);
    this.pivot.rotation.y = p.face + Math.PI;
    this.pivot.rotation.x = tumble ? rollSpin(u) : p.dead ? -Math.min(1.45, (2.6 - p.deadT) * 3.4) : 0;
    if (p.dead) this.pivot.position.y = y + 0.92 - Math.min(0.72, (2.6 - p.deadT) * 1.7);
    const lean = rolling || p.dead ? 0 : Math.max(-0.2, Math.min(0.2, this.turn * this.planar * -0.006));
    this.pivot.rotation.z += (lean - this.pivot.rotation.z) * (1 - Math.exp(-dt * 10));
    this.pivot.scale.setScalar(p.visual);
    poseHero(this.heroRig, {
      t: this.t,
      dt,
      phase: p.phase,
      speed: p.dead ? 0 : this.planar,
      grounded: p.grounded || p.air < 0.08,
      vy: p.vy,
      hurt: p.hurt > 0.08,
      strafe: this.strafe,
      roll: rolling ? (p.rollBack ? "back" : "roll") : "none",
      rollU: u,
      posed: p.poseT > 0 && !rolling ? sampleClip(p.clip, p.poseT) : null,
    });
    const working = p.poseT > 0 && !rolling && (p.clip === "minerar" || p.clip === "cortar");
    if (!working) this.holdTool(null);
    else if (this.toolMesh && this.heroRig.hero) {
      this.toolMesh.position.copy(this.heroRig.hero.sword.position);
      this.toolMesh.rotation.copy(this.heroRig.hero.sword.rotation);
    }
    this.pivot.updateMatrixWorld(true);
    this.paintTrail(!working && p.poseT > 0.26 && p.poseT < 0.62);
  }

  private poseMobs(dt: number, a: number) {
    const p = this.player;
    const hide = Math.min(MOB_SIGHT, this.air.fog.far * 0.6);
    for (const m of this.mobs) {
      const away = Math.hypot(m.x - p.x, m.z - p.z);
      m.mesh.visible = (m.alive || m.dying > 0) && away < hide + this.camReal;
      if (!m.mesh.visible) continue;
      this.veil(m, Math.min(1, (hide + this.camReal - away) / 10));
      const gone = m.alive ? 0 : 1 - Math.max(0, m.dying) / DYING;
      const fall = Math.min(1, gone * 2.4);
      const grow = Math.min(1, 0.2 + m.age * 2.2);
      const arm = m.wind > 0 ? 1 - m.wind / m.windFull : 0;
      const snap = m.wind > 0 ? 0 : Math.max(0, (m.after - 0.2) / 0.22);
      m.mesh.position.set(
        m.ox + (m.x - m.ox) * a,
        m.oy + (m.y + m.lift - m.oy) * a - Math.max(0, gone - 0.45) * 1.6,
        m.oz + (m.z - m.oz) * a,
      );
      const floaty = m.kind === "fantasma";
      if (floaty) m.mesh.position.y += Math.sin(this.t * 2 + m.id) * 0.12 + 0.12;
      m.mesh.rotation.order = "YXZ";
      m.mesh.rotation.y = m.face + Math.PI;
      // Recua para armar, avança no golpe, tomba ao morrer.
      const strike = m.aggro || m.team === "ally" ? snap : 0;
      m.mesh.rotation.x = -fall * 1.4 - arm * 0.3 + strike * 0.4 - (m.stun > 0 ? 0.25 : 0);
      m.mesh.scale.setScalar(m.scale * grow);
      const swing = Math.sin(m.phase) * Math.min(0.75, m.speed * 0.22);
      m.rig.legs.forEach((leg, i) => {
        leg.rotation.x = i % 2 === 0 ? swing : -swing;
      });
      if (m.rig.arm2) m.rig.arm2.rotation.x = m.kind === "zumbi" ? -1.3 : swing;
      if (m.rig.arm && m.rig.legs.length < 4) {
        m.rig.arm.rotation.x = m.kind === "zumbi" ? -1.2 - arm * 0.9 + strike : -swing - arm * 2.5 - strike * 0.9;
      } else if (m.rig.arm) m.rig.arm.rotation.y = Math.sin(this.t * 6 + m.id) * 0.3;
      if (m.rig.squash) {
        const s = 1 + Math.sin(this.t * 4 + m.id) * 0.06 - arm * 0.35 + strike * 0.35;
        m.rig.squash.scale.y = (floaty ? 1.35 : 0.9) * s;
      }
      m.gem.visible = m.alive && away < 20;
      m.gem.rotation.y += dt * 1.5;
      if (m.rank === "SSS" || m.rank === "SSS+") {
        m.gem.scale.setScalar((m.rank === "SSS+" ? 1.6 : 1.3) * (1 + Math.sin(this.t * 5) * 0.15));
      }
      // Clarão branco ao apanhar, brasa quando vai bater.
      const hot = m.hurt > 0 ? 0xb8a890 : arm > 0.45 ? 0x5a1c08 : 0;
      const lit = hot !== 0;
      if (lit || m.lit) {
        m.lit = lit;
        m.mesh.traverse((obj) => {
          const material = (obj as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined;
          material?.emissive?.set(hot);
        });
      }
    }
  }

  /** Esmaece quem está no limite do que se enxerga, para ninguém brotar do nada. */
  private veil(m: Mob, alpha: number) {
    if (alpha >= 1 && !m.veiled) return;
    m.veiled = alpha < 1;
    m.mesh.traverse((obj) => {
      const mat = (obj as THREE.Mesh).material as THREE.Material | undefined;
      if (!mat) return;
      if (mat.transparent !== m.veiled && mat.userData.clear !== true) {
        if (mat.userData.clear === undefined) mat.userData.clear = mat.transparent;
        if (mat.userData.clear) return;
        mat.transparent = alpha < 1;
        mat.needsUpdate = true;
      }
      if (!mat.userData.clear) mat.opacity = Math.max(0, alpha);
    });
  }

  private placeCamera(dt: number, x: number, y: number, z: number) {
    const p = this.player;
    const snap = this.camSnap;
    const ease = (rate: number) => (snap ? 1 : 1 - Math.exp(-dt * rate));
    const foe = this.lockMob();
    this.turnCamera(ease, foe);

    this.focus.x += (x - this.focus.x) * ease(14);
    this.focus.z += (z - this.focus.z) * ease(14);
    this.focus.y += (y + 1.5 * p.visual - this.focus.y) * ease(8);

    // Por cima do ombro: quem está bem na frente não some atrás do herói.
    const rx = Math.cos(this.camYaw);
    const rz = -Math.sin(this.camYaw);
    const want = this.camera.aspect < 0.9 ? 0.36 : 0.55;
    const f = this.focus;
    let side = 0;
    while (side < want && !this.nearWall(f.x + rx * (side + 0.1), f.y, f.z + rz * (side + 0.1))) side += 0.1;
    side = Math.min(want, side);
    this.camSide += (side - this.camSide) * ease(side < this.camSide ? 20 : 4);
    this.camSide = Math.min(this.camSide, side + 0.1);
    this.eye.set(f.x + rx * this.camSide, f.y, f.z + rz * this.camSide);

    // Alvo grande pede mais distância; a queda também se afasta um pouco.
    const tall = foe ? foe.crown * foe.scale : 0;
    const far = this.camDist + Math.min(4, Math.max(0, tall - 2.2) * 0.9) + (p.dead ? 1.2 : 0);
    this.camFar += (far - this.camFar) * ease(3);
    this.camSlope += (this.slopeAhead(x, y, z) - this.camSlope) * ease(2.2);

    // Costas na parede: em vez de colar na nuca, a câmera sobe e olha de cima.
    const pitch = (lift: number) => Math.min(1.25, Math.max(-0.2, this.camPitch + this.camSlope + lift));
    const roomAt = (a: number, off = 0) =>
      this.camRoom(Math.sin(this.camYaw + off) * Math.cos(a), Math.sin(a), Math.cos(this.camYaw + off) * Math.cos(a), this.camFar);
    let lift = p.dead ? 0.2 : 0;
    let best = 0;
    for (const add of [0, 0.3, 0.6, 0.9]) {
      const r = roomAt(pitch(add));
      if (r > best + 0.35) {
        best = r;
        lift = Math.max(lift, add);
      }
      if (r > this.camFar * 0.62) break;
    }
    this.camLift += (lift - this.camLift) * ease(5);
    const angle = pitch(this.camLift);
    const room = roomAt(angle);
    // Parede chegando pelos lados já vai encolhendo a câmera antes de tapar.
    const aside = Math.min(roomAt(angle, 0.24), roomAt(angle, -0.24));
    const goal = aside < room ? room * 0.5 + aside * 0.5 : room;
    // Encolhe em uns 100 ms (parede vista por dentro não é desenhada), volta devagar.
    this.camReal += (goal - this.camReal) * ease(room < this.camReal ? 24 : goal < this.camReal ? 7 : 3.5);

    const c = Math.cos(angle);
    this.camera.position.set(
      this.eye.x + Math.sin(this.camYaw) * c * this.camReal,
      this.eye.y + Math.sin(angle) * this.camReal,
      this.eye.z + Math.cos(this.camYaw) * c * this.camReal,
    );
    this.look.set(this.eye.x, this.eye.y + 0.12, this.eye.z);
    this.lockBlend += ((foe ? 1 : 0) - this.lockBlend) * ease(5);
    if (foe) this.lockAt.set(foe.mesh.position.x, foe.mesh.position.y + tall * 0.55, foe.mesh.position.z);
    if (this.lockBlend > 0.01) {
      // Enquadra os dois: o olhar vai um pouco na direção do alvo.
      const gap = this.lockAt.distanceTo(this.look);
      this.look.lerp(this.lockAt, this.lockBlend * Math.min(0.3, 1.6 / Math.max(1, gap)));
    }
    if (this.shake > 0) {
      const s = this.shake * 0.5;
      this.camera.position.x += Math.sin(this.t * 71) * s * 0.4;
      this.camera.position.y += Math.sin(this.t * 93) * s * 0.4;
      this.shake = Math.max(0, this.shake - dt * 1.4);
    }
    const fov = this.baseFov + (this.sprinting ? 5 : 0);
    if (Math.abs(fov - this.camera.fov) > 0.02) {
      this.camera.fov += (fov - this.camera.fov) * ease(5);
      this.camera.updateProjectionMatrix();
    }
    this.camera.lookAt(this.look);
    this.camera.updateMatrixWorld(true);
    this.pivot.visible = this.camReal > 1;
    this.heroView.value.set(x, y + 1, z).applyMatrix4(this.camera.matrixWorldInverse);

    this.lockMark.visible = foe !== null;
    if (foe) {
      this.lockMark.position.copy(this.lockAt);
      this.lockMark.quaternion.copy(this.camera.quaternion);
      this.lockMark.scale.setScalar(Math.max(0.6, this.camera.position.distanceTo(this.lockAt) * 0.13));
    }
  }

  /** Gira a câmera: arrasto do dedo, volta para trás do herói ou alvo travado. */
  private turnCamera(ease: (rate: number) => number, foe: Mob | null) {
    const p = this.player;
    if (foe) {
      this.owedYaw = this.owedPitch = 0;
      this.recenter = false;
      const dx = foe.x - p.x;
      const dz = foe.z - p.z;
      const gap = Math.hypot(dx, dz);
      // Colado no alvo o ângulo muda rápido demais: a câmera afrouxa.
      const firm = Math.min(1, Math.max(0, (gap - 0.7) / 1.5));
      this.camYaw += wrapAngle(Math.atan2(-dx, -dz) - this.camYaw) * ease(7) * firm;
      const rise = Math.atan2(foe.y + foe.crown * foe.scale * 0.5 - (p.y + 1.2), Math.max(1.5, gap));
      const want = Math.min(0.7, Math.max(0.02, 0.34 - rise * 0.6));
      this.camPitch += (want - this.camPitch) * ease(3.5);
      return;
    }
    if (this.recenter) {
      const off = wrapAngle(p.yaw - this.camYaw);
      this.camYaw += off * ease(10);
      this.camPitch += (CAM_PITCH - this.camPitch) * ease(10);
      if (Math.abs(off) < 0.02 || Math.abs(this.owedYaw) > 0.02) this.recenter = false;
    }
    // O toque chega aos trancos; a câmera consome o que deve em poucos quadros.
    const k = ease(30);
    this.camYaw += this.owedYaw * k;
    this.owedYaw *= 1 - k;
    this.camPitch = Math.min(0.95, Math.max(-0.12, this.camPitch + this.owedPitch * k));
    this.owedPitch *= 1 - k;
  }

  /** Ladeira à frente: subindo a câmera baixa para ver o topo, descendo ela sobe. */
  private slopeAhead(x: number, y: number, z: number) {
    if (this.player.rollT > 0 || !this.player.grounded) return this.camSlope;
    const fx = -Math.sin(this.camYaw);
    const fz = -Math.cos(this.camYaw);
    let sum = 0;
    for (const d of [2, 3.5, 5]) sum += (this.world.floorY(x + fx * d, z + fz * d, y + 3) - y) / d;
    return Math.min(0.2, Math.max(-0.16, -sum * 0.14));
  }

  private lockMob(): Mob | null {
    if (this.lock < 0) return null;
    return this.mobs.find((m) => m.id === this.lock && m.alive && m.team === "wild") ?? null;
  }

  /** Quem o HUD e o anel mostram: o alvo travado ou a cria mais perto. */
  private focusMob(): Mob | null {
    return this.lockMob() ?? this.nearestWild(6);
  }

  private inSight(m: Mob) {
    const p = this.player;
    const y0 = p.y + 1.5;
    const y1 = m.y + m.crown * m.scale * 0.7;
    const n = Math.ceil(Math.hypot(m.x - p.x, m.z - p.z) / 0.4);
    for (let i = 1; i < n; i++) {
      const u = i / n;
      if (this.world.wall(Math.floor(p.x + (m.x - p.x) * u), Math.floor(y0 + (y1 - y0) * u), Math.floor(p.z + (m.z - p.z) * u))) return false;
    }
    return true;
  }

  /** `side`: 0 pega o mais central; -1 ou 1 pega o vizinho daquele lado da tela. */
  private pickLock(range: number, side: -1 | 0 | 1): Mob | null {
    const p = this.player;
    let best: Mob | null = null;
    let score = 1e9;
    for (const m of this.mobs) {
      if (!m.alive || m.team !== "wild" || m.id === this.lock) continue;
      const dx = m.x - p.x;
      const dz = m.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range) continue;
      const right = -wrapAngle(Math.atan2(-dx, -dz) - this.camYaw);
      if (side !== 0 && right * side < 0.03) continue;
      if (Math.abs(right) > (side === 0 ? 1.25 : 2.2)) continue;
      const s = Math.abs(right) * (side === 0 ? 7 : 12) + dist;
      if (s < score && this.inSight(m)) {
        score = s;
        best = m;
      }
    }
    return best;
  }

  private toggleLock() {
    if (this.lock >= 0) {
      this.lock = -1;
      return;
    }
    const m = this.pickLock(LOCK_RANGE, 0);
    if (m) {
      this.lock = m.id;
      this.hidden = 0;
      this.audio.lock();
    } else {
      this.owedYaw = this.owedPitch = 0;
      this.recenter = true;
    }
  }

  /** Solta quem morreu, fugiu ou ficou atrás de parede; na morte passa ao próximo. */
  private keepLock(dt: number) {
    if (this.lock < 0) return;
    const p = this.player;
    const m = this.lockMob();
    if (p.dead || this.build) {
      this.lock = -1;
      return;
    }
    if (!m) {
      this.lock = this.pickLock(14, 0)?.id ?? -1;
      return;
    }
    this.hidden = this.inSight(m) ? 0 : this.hidden + dt;
    if (this.hidden > 2.5 || Math.hypot(m.x - p.x, m.z - p.z) > LOCK_RANGE + 5) this.lock = -1;
  }

  /** Corpo encostado na lente some, senão tapa a tela inteira. */
  private clearLens() {
    const c = this.camera.position;
    for (const m of this.mobs) {
      if (!m.mesh.visible || m.id === this.lock) continue;
      const half = m.crown * m.scale * 0.5;
      const up = Math.max(0, Math.abs(c.y - (m.mesh.position.y + half)) - half);
      if (Math.hypot(c.x - m.mesh.position.x, up, c.z - m.mesh.position.z) < 0.5 + m.scale * 0.45) m.mesh.visible = false;
    }
  }

  /** Parede a menos de um palmo do ponto, em qualquer eixo. */
  private nearWall(x: number, y: number, z: number) {
    const pad = 0.24;
    const w = this.world;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    return (
      w.wall(Math.floor(x + pad), iy, iz) ||
      w.wall(Math.floor(x - pad), iy, iz) ||
      w.wall(ix, Math.floor(y + pad), iz) ||
      w.wall(ix, Math.floor(y - pad), iz) ||
      w.wall(ix, iy, Math.floor(z + pad)) ||
      w.wall(ix, iy, Math.floor(z - pad))
    );
  }

  /** Distância livre atrás do herói. Só chão e construção empurram a câmera. */
  private camRoom(dx: number, dy: number, dz: number, want: number) {
    const f = this.eye;
    for (let d = 0.3; d <= want; d += 0.12) {
      if (this.nearWall(f.x + dx * d, f.y + dy * d, f.z + dz * d)) return Math.max(0.5, d - 0.12);
    }
    return want;
  }

  private aim() {
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const o = this.raycaster.ray.origin;
    const d = this.raycaster.ray.direction;
    let last: Cell | null = null;
    this.aimBreak = null;
    this.aimPlace = null;
    for (let t = Math.max(0.5, this.camReal - 0.4); t < this.camReal + 7; t += 0.12) {
      const x = Math.floor(o.x + d.x * t);
      const y = Math.floor(o.y + d.y * t);
      const z = Math.floor(o.z + d.z * t);
      if (y < 0 || y >= MAX_Y) break;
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
    if (!this.aimBreak) {
      // Mira no horizonte: vale o bloco logo à frente dos pés.
      const x = Math.floor(this.player.x - Math.sin(this.player.yaw) * 1.4);
      const z = Math.floor(this.player.z - Math.cos(this.player.yaw) * 1.4);
      const foot = Math.floor(this.player.y);
      for (const y of [foot + 1, foot, foot - 1, foot - 2]) {
        if (!this.world.solid(x, y, z)) continue;
        this.aimBreak = { x, y, z };
        break;
      }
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
    const p = this.player;
    const k = w / MAP_SPAN;
    const left = p.x - MAP_SPAN / 2;
    const top = p.z - MAP_SPAN / 2;
    const cell = WORLD / SURVEY;
    ctx.fillStyle = "#2c6076";
    ctx.fillRect(0, 0, w, w);
    ctx.drawImage(this.terrain.map, left / cell, top / cell, MAP_SPAN / cell, MAP_SPAN / cell, 0, 0, w, w);
    for (const m of this.mobs) {
      if (!m.alive || m.team !== "wild") continue;
      ctx.fillStyle = RANK_COLOR[m.rank];
      ctx.fillRect((m.x - left) * k - 1.5, (m.z - top) * k - 1.5, 3, 3);
    }
    const plot = this.works.mine();
    if (plot) {
      const side = Math.max(5, (plot.r * 2 + 1) * k);
      ctx.strokeStyle = "#ffc26a";
      ctx.lineWidth = 1.5;
      ctx.strokeRect((plot.x + 0.5 - left) * k - side / 2, (plot.z + 0.5 - top) * k - side / 2, side, side);
    }
    // As grandes construções ficam na borda, apontando o rumo.
    for (const s of SITES) {
      const dx = (s.x - p.x) * k;
      const dz = (s.z - p.z) * k;
      const f = Math.min(1, (w / 2 - 6) / Math.max(Math.abs(dx), Math.abs(dz), 1));
      ctx.save();
      ctx.translate(w / 2 + dx * f, w / 2 + dz * f);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#14100c";
      ctx.fillRect(-5, -5, 10, 10);
      ctx.fillStyle = SITE_COLOR[s.id];
      ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(w / 2, w / 2);
    ctx.rotate(-p.yaw);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4, 5);
    ctx.lineTo(0, 2.6);
    ctx.lineTo(-4, 5);
    ctx.fill();
    ctx.restore();
  }

  private mouthList: { x: number; z: number }[] | null = null;

  /** O que o mapa grande precisa para se desenhar. */
  mapView() {
    this.terrain.rushMap(14);
    return { image: this.terrain.map, caves: (this.mouthList ??= this.world.entrances()), x: this.player.x, z: this.player.z, yaw: this.player.yaw };
  }

  /** Leva o herói até um lugar do mapa. */
  travel(x: number, z: number, yaw: number) {
    if (this.player.dead) return;
    this.terrain.warm(x, z);
    this.putPlayer(x, z);
    this.player.yaw = this.player.face = yaw;
    this.camYaw = yaw;
    this.player.invuln = Math.max(this.player.invuln, 2);
    for (const m of this.mobs) if (m.alive && m.team === "wild") this.relocate(m, true);
    this.persist();
  }

  /** Avisa ao entrar numa das grandes construções. */
  private notePlace() {
    const here = this.world.placeAt(this.player.x, this.player.z);
    const id = here?.id ?? "";
    if (id !== this.place && here) this.say(here.name);
    this.place = id;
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
    const target = p.dead ? null : this.focusMob();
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
      stamina: p.stamina / STAMINA,
      locked: this.lock >= 0,
      level: p.level,
      xp: p.xp,
      xpNeed: xpNeed(p.level),
      biome: CAVE_NAME[this.world.caveAt(p.x, p.y + 0.5, p.z)] ?? this.world.placeAt(p.x, p.z)?.name ?? biome.name,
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
      work: p.dead ? null : this.works.hud(),
      stations: this.works.nearStations(),
      zone: this.works.zone(),
      hasPlot: this.works.mine() !== null,
      denied: this.build ? this.denied : "",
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
    this.save.placed = edits.placed;
    this.save.carved = edits.carved;
    writeSave(this.save);
  }
}

/** Nome da camada no topo da tela. A posição 0 é a superfície. */
const CAVE_NAME = [undefined, "Grutas", "Galerias de Prata", "Coração da Terra"];

/** Lado do minimapa, em blocos. */
const MAP_SPAN = 240;
export const SITE_COLOR = { cidade: "#7fb0ff", bastilha: "#ff4a3c", santuario: "#ffd76a" } as const;

/** A prata queima estes. */
const UNHOLY = new Set<MonsterKind>(MONSTER_KINDS.filter((k) => /zumbi|esqueleto|fantasma|dem/i.test(k)));

const MOB_R = 0.34;
const CORNERS = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

function wrapAngle(a: number) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
