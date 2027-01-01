import {
  Defense, GUARDS, actionCost, armored, behind, equipment, front, guardHit, postureCap,
  recoveryDelay, safeRoll, swingPhase, type Impact, type Roll, type Swing,
} from "./duel";
import { FrameBudget } from "./frame-budget";
import { isSparring, PIT } from "./save";
import { encounter } from "./entrance-player";
import { entrances } from "./entrance-list";
import { bossReady, hasBossModel, prepareBoss } from "./boss-model";
import * as THREE from "three";
import { CityTrim } from "@/game/city-trim";
import { BiomeDetails } from "@/game/biome-details";
import { CityResidents, GATES, arrive, contactAt, landing, routes, transact } from "@/game/crossroads";
import { TravelersView } from "@/game/travelers-view";
import {
  BIOMES,
  BLOCKS,
  coreBiome,
  type CoreBiomeId,
  type FeedLine,
  blockIndex,
  WATER_BLOCK,
  LAVA_BLOCK,
  xpNeed,
  type HudSnap,
  type Soul,
} from "@/game/content";
import { createAudio, type AudioBus } from "@/game/audio";
import { adjacentSlot, bindSlot, buildBar, carefulStep, quickSlots, repeatable, SLOT_COUNT } from "@/game/hotbar";
import { guardPercent, weaponLife } from "@/game/kit";
import { birthWeapon } from "@/game/class-gifts";
import { STATION_NAME, weaponName, itemDef, countOf, give, STACK, toolLeft, type Arm, type ItemId } from "@/game/gear";
import { GoldenDepths, FarmView, lostInVoid } from "@/game/depths-view";
import { growth, harvest, plant, soilForWheat, MAX_FIELDS } from "@/game/homestead";
import { digRate, followSeam, sameDig, type Dig } from "@/game/mining";
import { Pace } from "@/game/pace";
import { autoQuality, drawsOnCpu, sceneDensity, TIERS, tierOf } from "@/game/quality";
import { loadPrefs, savePrefs, type Prefs } from "@/game/prefs";
import { isDeveloper, DEV_NAME, OWNER_EDITION } from "./developer";
import { Tempest, DRAGON, DRAGON_HP, aimJoint } from "./tempest";
import { EclipseFight, ECLIPSE_NAME, INTRO as ECLIPSE_INTRO, LEVIATHAN, SUMMON_RADIUS, eclipseNight } from "./boreal";
import { BOREAL_LAKE, BOREAL_LANDING, inBorealLake } from "./boreal-lake";
import { EclipseView } from "./boreal-view";
import { Chorus } from "./chorus";
import { ChorusView } from "./chorus-view";
import { isUnderFlight, isCityVisit, isEclipseTrial, isChorusTrial } from "./save";
import { TempestFX } from "./tempest-fx";
import { TempestDragon } from "./tempest-dragon";
import { TempestWeather } from "./tempest-weather";
import { approachSeconds } from "./flight-motion";
import { Flight, MAX_AIRSPEED, SKY_CEILING, SONIC_SPEED, skyHeight, safePlumage } from "./flight";
import { SkyRays } from "./sky-rays";
import { AirGun, AIR_RANGE, AIR_SHOT_SPEED } from "./air-gun";
import { FlightSky } from "./flight-sky";
import { ENTRY_Y, SEA_Y, Voyage, heading } from "./voyage";
import { lunarRegion } from "./lunar";
import { SpaceCombat } from "./space-combat";
import { SpaceView } from "./space-view";
import { direction, directionMode, DirectionInput, keyDirection } from "./dpad";
import { islandHere, drawSkyMarker, SKY_ISLANDS } from "./sky-islands";
import { loadSeen, saveSeen, writeSave, type Save } from "@/game/save";
import { Atmosphere, Bursts } from "@/game/atmosphere";
import { Rehearsal } from "@/game/rehearse";
import { Terrain } from "@/game/terrain";
import { SITES } from "@/game/structures";
import { MIN_Y, CAVE_NAME, caveLayer, MAX_Y, SPAWN_X, SPAWN_Y, SPAWN_Z, WATER, LIMIT, World, cellKey } from "@/game/world";
import { CLASSES, MONSTER_KINDS, RANK_COLOR, STAGES, defOf, mobXp, stageIndex } from "@/game/bestiary";
import { Horde, type Mob } from "@/game/horde";
import { capacity, facing, hunts, offset, refuge, stage, type Source } from "./hunts/rules";
import type { Mode } from "./hunts/encounters";
import { Works, type Done, type Target } from "@/game/works";
import { dropGroup } from "@/game/props";
import { classById } from "@/game/classes";
import { DEATHS, FIDGETS } from "@/game/clips";
import { Combat } from "@/game/combat";
import { aimAt, assistScore, bodyDistance, chestY } from "@/game/combat-aim";
import { Hero, type HeroMotion } from "@/game/hero";
import { UnderEffects } from "@/game/under-effects";
import { CorruptionWatch } from "@/game/corruption";
import { FalseRuin } from "@/game/false-ruin";
import { isCorruptionTrial } from "@/game/save";
import { Puppets, type House } from "@/game/puppets";
import { HangingWorld, PuppetView } from "@/game/puppet-view";
import { earnThread, puppeteerRank, spendThread, under } from "@/game/under";
import { ROSTER } from "@/game/roster";
import { AIR_DODGE, BACKSTEP, CANCEL_AT, dodgeMove, ROLL, STRIKE_AT, rollTravel } from "@/game/motion";
import { raceById } from "@/game/races";
import { Spectacle } from "@/game/spectacle";
import { SpectacleScreen } from "@/game/spectacle-screen";
import { Vfx } from "@/game/vfx";
import { BREATH, Swimmer } from "@/game/swim";
import { Pool, SURFACE } from "@/game/water";
import { GroundView } from "@/game/ground-view";
import { Crack } from "@/game/crack";
import { Flow, MAX_SPRINGS } from "@/game/flow";
import { sulfurPass, sulfurTick } from "@/game/geysers";
import { contact, coolLava, footing, lavaDepth } from "@/game/thermal";
import { BuildFace } from "./build-face";
import { traceBlock } from "@/game/block-target";
import { isPlaceTap, moveStroke, startStroke, triggerBreak, type BuildPoint, type BuildStroke } from "@/game/build-gesture";
import { skyLabel } from "@/game/sky-clock";
import { doorOpen, doorTop, isDoor } from "@/game/door";
import { MAX_CARVED, MAX_PLACED } from "@/game/rules";
import { lineOfSight } from "@/game/monster-mind";
import { buildPlan, siteFor, type BuildSite, type PlanId, type Layout } from "@/game/building-plans";
import { doorStyle, floorPower, INLAY } from "@/game/masonry";
import { DEFS, M, MATTER, isDoorSlot } from "@/game/blocks";
import { Portals, portalExit, type Portal } from "@/game/portals";
import { ORES } from "@/game/ores";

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

/** Fatias do rastro da arma. */
const TRAIL = 60;

type Bolt = {
  alive: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  dmg: number;
  life: number;
  radius: number;
  knock: number;
  mesh: THREE.Mesh;
};

type Floater = {
  el: HTMLDivElement;
  volley?: { target: number; total: number; critical: boolean; until: number };
  x: number;
  y: number;
  z: number;
  life: number;
  vy: number;
};

type Cell = { x: number; y: number; z: number };

const DT = 1 / 60;
/** Além disto o monstro não é desenhado; ele aparece e some esmaecendo. */
const MOB_SIGHT = 88;
/** Nascer à vista, em campo aberto, só daqui para lá. */
const MOB_OPEN = 80;
const RUN_SPEED = 5.7;
const HERO_R = 0.3;
/** Parte da vida (ou do fôlego, no tônico) que cada consumo devolve. */
const MEAL: Partial<Record<ItemId, number>> & Record<"fruta" | "pao" | "pocao" | "torta", number> = { fruta: 0.18, pao: 0.4, pocao: 0.5, torta: 0.55, tonico: 0.6, selo_verdita: .65, selo_gelaria: 1, selo_solarita: .55 };
const MEAL_WAIT = 6;
/** Raio sem monstro nascendo em volta de cada luz do jogador. */
const LAMP_CALM = 14;
/** Quanto tempo leva a tela para virar do avesso. */
const TURN_TIME = 1.7;
/** Tempo parado junto à fogueira apagada até ela pegar. */
const RELIGHT = 3;
const CAMP = { x: SPAWN_X, y: SPAWN_Y, z: SPAWN_Z };
/** Raio de paz em volta da fogueira. */
const CAMP_R = 13;
/** Por quanto tempo um botão apertado cedo demais ainda vale. */
const BUFFER = 0.3;
const CAM_PITCH = 0.27;
const ISO_PITCH = Math.atan(Math.SQRT1_2);
const DOUBLE_TAP = .32;
const ROUND_TIME = .1;
/** Até onde a câmera desce, e até onde o olhar sobe (quase a pino) e baixa. */
const ORBIT_LOW = -0.12;
const LOOK_UP = -1.45;
const LOOK_DOWN = 1.3;
// Só o gesto do jogador ativa a mira nos pés. A câmera também sobe sozinha perto de paredes.
const FEET_PITCH = 1.24;
// Só um toque rápido pode terminar sozinho o primeiro bloco. Os seguintes
// exigem o botão pressionado durante toda a quebra.
const DIG_TAP_TIME = 0.12;
/** A mão quebra no contato. A cadência só vale para o bloco seguinte. */
const HAND_REPEAT = 0.15;
type Vertical = "up" | "down";
/** Radianos por pixel: atravessar um celular em pé vira cerca de 125°. */
const LOOK_TURN = 0.0056;
const MOUSE_TURN = 0.0024;
// Em aparelhos lentos a fila pode entregar a pressão e a soltura juntas.
// Compare o instante de cada evento. WebViews antigos usam o horário Unix.
function inputTime(e: Event) {
  const now = performance.now();
  return e.timeStamp > 0 && e.timeStamp <= now + 1 ? e.timeStamp : now;
}
const LOCK_RANGE = 18;
const SPRINT = 1.42;
const SPRINT_COST = 17;

/** Cor do respingo e das bolhas. */
const FOAM = 0xdff4f8;

type Wish = { kind: "attack" | "skill" | "jump" | "dodge"; charged?: boolean; until: number; skill: number; aim: { x: number; y: number } | null };

export class NascenteEngine {
  readonly save: Save;
  readonly stick = { x: 0, y: 0 };
  /** -1 gira a câmera à esquerda, +1 à direita. O toque segura o valor. */
  camNudge = 0;
  /** Botão de rolar segurado: depois da rolagem, dispara. */
  holdRun = false;
  /** Botão de ataque segurado: minera ou corta sem parar. */
  holdWork = false;
  /** O toque no cenário pode mirar fora do centro, mesmo com o manche em uso. */
  private stroke?: BuildStroke;
  private tappedPoint?: BuildPoint;
  private centerButton: "place" | "dig" | null = null;
  private buildAction: HudSnap["buildAction"] = "Colocar";
  // A cruz acompanha o raio a cada quadro, mesmo quando a ficha atualiza a 10 Hz.
  buildSight: SVGSVGElement | null = null;
  onCraft: (() => void) | null = null;
  onBag?: () => void;
  /** Hora de trocar de mundo: quem hospeda o motor monta outro no lugar. */
  onCross: ((inward: boolean) => void) | null = null;
  /** O motor inteiro vive num mundo só. Neste, o de baixo. */
  readonly below: boolean;
  /** Travessia em curso, 0 a 1. */
  private turning = 0;
  private inward = false;
  private crossed = false;
  private relit = 0;
  private relighting = false;
  private rolledAt = -99;
  private omenAt = -99;
  private feedN = 0;
  private feed: (FeedLine & { until: number })[] = [];
  private ruinLens = 0;
  private watch?: CorruptionWatch;
  private ruinsFX?: UnderEffects;
  private chorus?: Chorus;
  private chorusView?: ChorusView;
  private summonPuppet = false;
  private kicked = false;
  private caption = "";
  private captionUntil = 0;
  onIntrusion?: (panel: "map" | "mochila") => void;
  onDisconnect?: (saved: boolean) => void;
  private puppets: Puppets | null = null;
  private puppetView: PuppetView | null = null;
  private puppeteer: Mob | null = null;
  private overhead: HangingWorld | null = null;

  holdDig = false;
  holdPlace = false;
  private placeWait = 0;
  private verticalHeld: Vertical | null = null;
  private verticalTap: Vertical | null = null;
  private tower: (Cell & { block: number }) | null = null;
  private towerWait = 0;
  readonly works: Works;
  private readonly groundView: GroundView;
  private readonly depths: GoldenDepths;
  private readonly fields: FarmView;
  private waitHarvest=false;
  /** Arma forjada em uso, ou null. */
  arm: Arm | null = null;
  /** Botão esquerdo do mouse segurado. */
  holdMain = false;
  /** Chamado quando o mouse é preso ou solto. `asked` é falso se foi o jogador, com Esc ou trocando de janela. */
  onMouse: ((held: boolean, asked: boolean) => void) | null = null;
  readonly prefs: Prefs = loadPrefs();
  paused = false;
  /** Uma tela cheia cobre o mundo: não vale a pena desenhar. */
  veiled = false;

  private monochrome=false;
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
  private readonly ndc = new THREE.Vector2(0, 0);
  private readonly ray = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly proj = new THREE.Vector3();
  private readonly terrain: Terrain;
  private readonly clock = { value: 0 };
  private readonly heroView = { value: new THREE.Vector3(0, 0, -5) };
  private readonly air: Atmosphere;
  private readonly bursts: Bursts;
  private readonly fireLight: THREE.PointLight;
  private wish: Wish | null = null;
  private chargeStart: number | null = null;
  private charged = false;
  private strength = 1;
  private precision = 0;
  private relicReady = 0;
  private pendingReturn = "";
  private huntRequest = 0;
  private camPitch = CAM_PITCH;
  private cityIntro = 0;
  private camSide = 0;
  private camLift = 0;
  private camSlope = 0;
  /** Quanto o dedo levantou o olhar com o alvo travado. */
  private lockTilt = 0;
  private camFar = 5.1;
  private baseFov = 48;
  /** Giro pedido pelo dedo que a câmera ainda não fez. */
  private owedYaw = 0;
  private owedPitch = 0;
  private recenter = false;
  /** Id da cria travada, ou -1. */
  private lock = -1;
  /** Boss que já recebeu a trava automática. */
  private rival = -1;
  private opening?: () => void;
  private debut = "";

  private beginOpening() {
    const kind = this.debut;
    this.debut = "";
    const entry = entrances.find(s => s.id === kind);
    if (!entry || this.player.dead || this.disposed) return;
    const lake = kind === "orvath" ? this.eclipse : undefined;
    this.letGo();
    this.acc = 0;
    this.pace.hush();
    this.opening = encounter(this.renderer, entry, this.tier >= 2, this.prefs.steady, ok => {
      this.opening = undefined;
      this.letGo();
      this.pace.hush(2);
      // Orvath já possui uma aproximação sem dano. Conservar a saída dela,
      // sem consumir nenhum instante do aviso da primeira mordida.
      if (ok && lake && lake === this.eclipse && lake.intro) {
        const advance = ECLIPSE_INTRO - 1.4 - lake.time;
        if (advance > 0) lake.step(advance, this.player);
      }
    });
  }
  private lockBlend = 0;
  private readonly lockAt = new THREE.Vector3();
  private readonly eye = new THREE.Vector3();
  private readonly lockMark: THREE.Mesh;
  private hidden = 0;
  private swipe = 0;
  private mouseHeld = false;
  private mouseSince = -1e6;
  /** O navegador não prende o mouse (página embutida): a câmera segue o cursor solto. */
  private mouseFree = false;
  private mouseClick = false;
  private mouseEdge = 0;
  private mouseAsked = false;
  private wheelTimer: number | null = null;
  private choosingWithMouse = false;
  private sprinting = false;
  private winded = false;
  private runT = 0;
  private camReal = 5;
  private camSnap = true;
  private readonly focus = new THREE.Vector3();
  private turn = 0;
  private swingAt = 0;
  private swing?: Swing;
  private defense = new Defense();
  private roll: Roll = ROLL;
  private guardHeld = false;
  private guardTap = false;
  private lowBreath = 0;
  private partner?: Mob;
  private nextRoundAt = 0;
  private guardNote = "";
  private noteUntil = 0;
  private rearLimit = new WeakMap<Mob,number>();

  private swingPitch = 0;
  private hitStop = 0;
  private place = "";
  /** Celular começa com menos alcance que o PC. */
  private readonly touch = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  /** A interface pode mudar entre toque e mouse durante uma partida. */
  mouseControls = !this.touch;
  /** O computador está desenhando sem placa de vídeo. */
  readonly noGpu: boolean;
  private readonly pace: Pace;
  private tier: number;
  /** Quadros por segundo, em média suave. */
  private fps = 60;
  private readonly frameBudget = new FrameBudget();
  private lastDensity = -1;
  private readonly swim: Swimmer;
  private readonly flow: Flow;
  private readonly lava: Flow;
  private heatWait = 0;
  private moltenDepth = 0;
  private burning = 0;
  private sparkWait = 0;
  private mobHeatWait = 0;
  private coolingWait = 0;
  private jetWait = 0;
  private readonly crack: Crack;
  /** O progresso é uma fração. Mudanças no ambiente afetam só o que falta. */
  private dig: (Dig & { heldFor: number }) | null = null;
  private digWait = 0;
  private digDenied: Cell | null = null;
  private readonly portals: Portals;
  /** Segundos dentro do portal. Negativo: acabou de chegar e precisa sair antes. */
  private rift = 0;
  private riftFrame: Portal | null = null;
  private readonly pool: Pool;
  /** Câmera debaixo da linha d'água, de 0 a 1. */
  private camDip = 0;
  /** Botão de pular segurado: sobe na água. */
  holdJump = false;
  private wingTime = 0;
  private flight?: Flight;
  private eclipse?: EclipseFight;
  private lakeView?: EclipseView;
  private rehearseEclipse = false;
  private readonly tempest: Tempest;
  private readonly rainView: TempestWeather;
  private dragonView?: TempestDragon;
  private stormFX?: TempestFX;
  private readonly skyAim=new THREE.Vector3();
  private stormRoof=false;
  private readonly cameraRoof=(x:number,y:number,z:number) => this.stormRoof=this.checkRoof(x,y,z);
  private readonly checkRoof=(x:number,y:number,z:number) => {
    for(let i=Math.floor(y)+1; i<MAX_Y; i++)
      if(this.world.solid(Math.floor(x),i,Math.floor(z))) return true;
    return false;
  };
  private flightSky?: FlightSky;
  private skyRays?: SkyRays;
  private orbitPitch = 0;
  private orbitManual = false;
  private launchAssist = false;
  private voyage?: Voyage;
  private spaceView?: SpaceView;
  private encounter?: SpaceCombat;
  private inFlight = false;
  private airGun?: AirGun;
  private nextRound = 0;
  private lastJump = -1;
  private arrows?: DirectionInput<string>;
  private liftAxis = 0;
  private liftPulse = 0;
  private liftUntil = 0;
  private readonly barrel = new THREE.Vector3();
  private readonly airReticle = new THREE.Vector3();
  private readonly headVelocity = new THREE.Vector3();
  private readonly previousHead = new THREE.Vector3();
  private hadHead = false;
  get flying() { return this.inFlight === true; }

  // O voo temporário preserva os controles, sem entregar ou remover a asa do inventário.
  private get mountedAttack() {
    return !!this.combat?.ults?.flight && !this.voyage && !this.tempest?.hunting && !this.eclipse?.active;
  }
  get canFly() {
    return !this.eclipse?.active && (!!this.voyage || isDeveloper(this.save.soul) ||
      (!this.horde?.hunts?.active && (!!this.save.gear?.items?.asas || !!this.tempest?.lift || !!this.combat?.ults?.flight)));
  }

  /** Um duplo toque curto também muda de altura, mesmo quando os dois eventos
   * chegam no mesmo quadro. O segundo toque longo controla a duração. */
  pressFlightAxis(axis: -1 | 0 | 1) {
    this.liftAxis = axis;
    if (!axis) return;
    if (this.paused || this.player.dead || this.swim.afloat || !this.canFly || (axis < 0 && !this.flying)) {
      this.liftAxis = 0;
      return;
    }
    this.liftPulse = axis;
    this.liftUntil = this.t + .32;
  }

  private resetPilot() {
    this.liftAxis = this.liftPulse = this.liftUntil = 0;
    this.lastJump = -1;
    this.arrows?.reset();
  }

  private pilotTap(key: string, now = this.t) {
    if (key === "Space") {
      this.arrows?.cancelTap();
      if (!this.canFly || this.swim.afloat) return;
      if (!this.flying && now >= this.lastJump && now - this.lastJump <= DOUBLE_TAP) {
        // Espaço e Pular já são lidos enquanto pressionados. Só precisamos
        // do impulso curto, mesmo se o botão sumir durante a decolagem.
        this.liftPulse = 1;
        this.liftUntil = this.t + .32;
        this.lastJump = -1;
      } else this.lastJump = now;
      return;
    }
    const arrow = keyDirection(key);
    if (!arrow || this.swim.afloat || this.player.dead) {
      this.arrows?.cancelTap();
      return;
    }
    // A mesma máquina de gestos recebe os códigos físicos ou os dedos.
    // Somente a tecla que começou a subida pode encerrá-la.
    const mode = directionMode(this.flying, this.canFly && this.combat?.ults?.form!=="pistoleiro", this.build);
    this.arrows ??= new DirectionInput<string>();
    const before = this.arrows.axis;
    const twice = this.arrows.press(key, arrow, now * 1000, mode);
    if (this.arrows.axis !== before) this.pressFlightAxis(this.arrows.axis);
    if (!twice) return;
    if (this.build) this.pressSteady(!this.holdSteady);
    else {
      const { x, y } = direction(arrow);
      this.requestDodge(x, y);
    }
  }

  private pilotRelease(key: string, now = this.t) {
    if (!this.arrows) return;
    const before = this.arrows.axis;
    this.arrows.release(key, now * 1000);
    if (this.arrows.axis !== before) this.pressFlightAxis(this.arrows.axis);
  }

  private verticalInput() {
    return this.liftAxis || (this.t < this.liftUntil ? this.liftPulse : 0);
  }

  private resumeFlight(save: Save) {
    if (this.flight && save.inFlight === true && Number.isFinite(save.y) &&
        save.y >= MIN_Y && save.y <= SKY_CEILING && this.flightRoom(save.x,save.y,save.z)) {
      this.player.y = this.player.oy = save.y;
      this.player.grounded = false;
      this.player.air = 1;
      this.inFlight = true;
      this.flight.motion(0,0,0,0,0,save.y);
      if(save.y>=ENTRY_Y || save.passage) this.enterSpace(save);
    }
  }

  private enterSpace(saved?:Save) {
    const p=this.player;
    if(this.voyage || this.below || this.build || !this.flying ||
      this.tempest?.hunting || this.eclipse?.active || this.horde?.hunts?.active ||
      (!this.save.gear?.items?.asas && !isDeveloper(this.save.soul) && !this.combat?.ults?.flight && !saved?.passage)) return;
    // No espaço a propulsão é da viagem. As asas temporárias não viram
    // item permanente e o retorno sem equipamento usa a descida assistida.
    this.combat?.ults?.clear();
    const trip=this.voyage=saved?.passage ? Voyage.restore(p,this.camYaw,saved.passage)
      : Voyage.launch(p,this.camYaw,this.save.skyChart);
    this.save.skyChart=trip.chart();
    this.mapT=0;
    this.lock=-1;
    this.owedYaw=this.owedPitch=0;
    this.recenter=false;
    this.airGun?.clear();
    this.velX=this.velZ=0;
    this.orbitPitch=0;
    const pitch=saved?.passage?.pitch;
    this.camPitch=Number.isFinite(pitch) ? THREE.MathUtils.clamp(pitch!,-1.568,1.568)
      : this.orbitManual ? this.camPitch : .025;
    this.launchAssist = !saved && !this.orbitManual;
    this.orbitManual=true;
    this.encounter=new SpaceCombat({
      hurt:(amount,cause)=>this.hurtPlayer(amount,null,false,cause),
      impact:()=>this.audio.shellImpact(8),
      destroyed:(actor,credit)=>{
        this.audio.shellImpact(Math.min(34,actor.at.length()*.085));
        if(credit) {
          if(actor.kind==="ship")this.save.kills++;
          this.gainXp(actor.kind==="ship"?65:9);
        }
      }
    },this.save.seed);
    p.grounded=trip.walking && trip.clearance<.05;
    if(trip.walking)this.flight!.frame.active=false;
  }

  private leaveSpace() {
    if(!this.voyage)return;
    this.voyage=undefined;
    this.encounter=undefined;
    this.spaceView?.dispose();
    this.spaceView=undefined;
    this.airGun?.clear();
  }

  private flySpace(dt:number, inp:{x:number;y:number;len:number},axis:number,up:boolean,down:boolean) {
    const p=this.player, v=this.voyage!, air=this.flight!;
    const lift=Number(up)-Number(down);
    // O gesto duplo muda a altitude sem somar o mesmo dedo ao avanço.
    const forward=axis ? 0 : inp.y;
    air.steer(dt,Math.max(inp.len,Math.abs(lift)),0,false,false,false,460);
    const before=this.camYaw;
    if (this.camFree > 0 || this.dragging || Math.abs(inp.x) > .14 || forward < 0 || down) this.launchAssist = false;
    // O primeiro impulso vertical atravessa a atmosfera antes da curva.
    // Com avanço explícito a curva já pode começar junto ao horizonte.
    const initial = (this.launchAssist && forward > .1) || (up && !v.onMoon && v.planetGap >= 2900);
    const step=v.advance(dt,before,this.camPitch,inp.x,forward,lift,air.horizontal,initial);
    if (v.course || v.onMoon) this.launchAssist = false;
    this.camYaw=step.yaw;
    this.camPitch=step.pitch;
    this.turn=wrapAngle(this.camYaw-before)/dt;
    const speed=v.drift.length()/dt;
    this.planar=Math.hypot(v.drift.x,v.drift.z)/dt;
    const look=inp.len>.1 && !this.req.attack ?
      this.camYaw - Math.atan2(inp.x,forward||Number(!!lift)) : this.camYaw;
    p.yaw+=wrapAngle(look-p.yaw)*(1-Math.exp(-10*dt));
    p.vy=v.drift.y/dt;
    p.grounded=v.walking && v.clearance<.035;
    p.air=p.grounded ? 0 : p.air+dt;
    if(p.grounded)p.phase+=this.planar*dt*1.85;
    this.strafe=inp.x;
    // A física espacial usa precisão dupla. Só a malha local fica dentro
    // da faixa de desenho de Valdória, longe dos blocos e dos inimigos.
    p.y=Math.min(1190,SEA_Y+v.planetGap);
    if(!v.onMoon && v.planetGap<380) {
      const dest=v.ground();
      if(Math.hypot(p.x-dest.x,p.z-dest.z)>35) {
        p.ox=dest.x;p.oz=dest.z;this.camSnap=true;
      }
      p.x=dest.x; p.z=dest.z;
    }
    if(step.launched) air.takeoff();
    air.motion(dt,this.planar,p.vy,this.turn,inp.x,p.y);
    air.frame.speed=speed;
    if(v.walking) {
      air.frame.active=false;
      air.frame.stage=air.frame.boom=air.frame.boost=air.frame.rush=0;
    }
    if(step.landed) {
      air.brake();
      air.frame.speed=0;
      air.frame.land=true;
      air.frame.impact=.35;
      p.landT=0;
      this.bursts.emit(p.x,p.y+.12,p.z,{n:18,color:0xbac3ce,size:.12,speed:1.8,up:1,life:.7,spread:1,fall:2});
    }
    if(p.grounded && v.walking) {
      const place=lunarRegion(v.normal);
      const found=this.save.lunarFinds??=[];
      if(!found.includes(place)) {
        found.push(place);
        this.gainXp(180);
        this.say(place+" · +180 XP");
      }
    }
    if(!step.reenter) return;
    // Convertemos a direção tangente para os eixos do mapa antes de
    // voltar à colisão de blocos, inclusive depois de cruzar os polos.
    const n=v.normal;
    const east=new THREE.Vector3(n.y,-n.x,0).normalize();
    const south=east.clone().cross(n).normalize();
    const facing=heading(this.camYaw,0).applyQuaternion(v.axes);
    const yaw=Math.atan2(-facing.dot(east),-facing.dot(south));
    p.yaw+=wrapAngle(yaw-this.camYaw);
    this.camYaw=yaw;
    p.vy=Math.min(-1,step.vertical);
    // Atravessar a interface em mergulho conserva a descida enquanto o
    // jogador continua pressionando para frente, inclusive nas rasantes.
    this.camPitch=forward>0 && step.vertical<0 ? LOOK_DOWN : THREE.MathUtils.clamp(this.camPitch,LOOK_UP,LOOK_DOWN);
    this.velX=this.velZ=0;
    this.camSnap=true;
    this.leaveSpace();
  }

  private travelReadout(v: Voyage) {
    const km = (m: number) => (m / 1000).toFixed(1).replace(".", ",") + " km";
    const planet = "Valdória " + km(v.planetGap);
    if (v.walking) return { state: lunarRegion(v.normal), range: "Lua", other: planet };
    const lunar = v.course ? v.course === "moon" : v.onMoon;
    const gap = Math.max(0, lunar ? (v.onMoon ? v.clearance : v.moonGap) : v.planetGap);
    const measure = gap >= 1000 || (!v.course && !v.onMoon)
      ? (gap / 1000).toFixed(1).replace(".", ",") + " km"
      : Math.round(gap) + " m";
    return {
      state: lunar ? "Lua" : "Valdória",
      range: measure,
      other: lunar ? planet : "Lua " + km(v.moonGap),
      // A aproximação final desacelera nos últimos metros.
      eta: v.course ? Math.max(1, Math.ceil(v.remaining / MAX_AIRSPEED)) : undefined,
    };
  }

  private foldWings(impact?: number) {
    this.leaveSpace();
    if (impact === undefined) this.flight?.reset();
    else this.flight?.land(impact);
    this.orbitManual = false;
    this.wingTime = 0;
    this.inFlight = false;
    this.resetPilot();
    this.nextRound = 0;
  }

  /** A corrente da tempestade é temporária. As asas da mochila funcionam
   * com qualquer classe e não dependem do clima ou da edição do dono. */
  private readWings(dt: number) {
    const p = this.player;
    const owner = isDeveloper(this.save.soul);
    if (p.dead || this.swim.afloat || p.y < MIN_Y || (!this.flying && !this.canFly)) {
      if (this.flying || this.wingTime) this.foldWings();
      return;
    }
    if (this.flying) return;
    this.wingTime = this.holdJump || this.held("Space") ? (this.wingTime || 0) + dt : 0;
    // Teclados e telas lentas podem perder a janela do toque duplo.
    // Com asas, um salto mantido também estende o voo.
    const heldLift = (owner || this.tempest?.lift || this.combat?.ults?.flight)
      ? this.wingTime >= (owner ? .21 : .45)
      : !!this.save.gear?.items?.asas && this.wingTime >= .7;
    if ((!heldLift && this.verticalInput() !== 1) || p.rollT > 0 || p.dashT > 0 || p.leapT > 0 ||
        p.poseT > 0 || this.combat?.casting || this.combat?.arts?.busy) return;
    if (!owner && !this.combat?.ults?.flight && !this.save.gear?.items?.asas && (p.y < 40 || this.checkRoof(p.x,p.y+1,p.z))) {
      this.wingTime = 0;
      this.resetPilot();
      this.say("A corrente de ar só alcança o céu aberto");
      return;
    }
    this.inFlight = true;
    (this.flight ??= new Flight()).takeoff();
    this.wish = this.chargeStart = null;
    this.charged = p.striking = false;
    p.lunge = p.flipT = 0;
    this.holdRun = false;
    this.orbitManual = false;
    this.orbitPitch = 0;
    // Ao decolar parado, enquadre as duas faces dos blocos. Em movimento
    // conserve o rumo para que a câmera não desvie o piloto da trajetória.
    if (!this.build && !this.dragging && !(this.camFree > 0) && !this.readStick().len) {
      const diagonal = Math.PI / 4;
      this.owedYaw = (Math.round((this.camYaw - diagonal) / (2 * diagonal)) * 2 + 1) * diagonal - this.camYaw;
    }
    p.grounded = false;
    p.vy = Math.max(3, p.vy);
    this.bursts.emit(p.x, p.y + 0.85, p.z, {
      n: 10, color: 0x73efeb, size: 0.14, speed: 1.9, up: -0.6, life: 0.45, spread: 0.6,
    });
  }

  /** Voo livre. Consulta apenas a caixa ocupada e dispensa varrer a coluna
   * inteira até o chão a cada quadro sobre montanhas e cavernas. */
  // Subir em diagonal a partir da fogueira pode levar o piloto
  // diretamente para a base do Arco do Vento. Tire apenas a componente
  // que entra na ilha e termine a subida pela borda, sem atravessar blocos.
  private skirtSkyIslands() {
    const p=this.player;
    if (!this.world.useSky || this.build || p.y<65 || p.y>130) return;
    for (const island of SKY_ISLANDS) {
      if (p.y < island.y-32 || p.y > island.y+1) continue;
      const dx=p.x-island.x-.5, dz=p.z-island.z-.5;
      const d=Math.hypot(dx,dz), margin=d-island.r-1.5;
      if(margin>2)continue;
      const nx=d>0 ? dx/d : 0, nz=d>0 ? dz/d : 1;
      const radial=this.velX*nx+this.velZ*nz;
      const allowed=THREE.MathUtils.clamp(-margin*6,-12,8);
      if(radial<allowed) {
        this.velX+=nx*(allowed-radial);
        this.velZ+=nz*(allowed-radial);
      }
    }
  }

  private flyVertical(dt: number) {
    const p = this.player;
    const air = this.flight!;
    const target = air.vertical;
    const vy = target ? p.vy + (target - p.vy) * (1 - Math.exp(-14 * dt)) : 0;
    const room = Math.sqrt(Math.max(0, air.limit ** 2 - this.planar ** 2));
    p.vy = THREE.MathUtils.clamp(vy, -room, room);
    const next = Math.min(SKY_CEILING, p.y + p.vy * dt);
    const landing = next < p.y;
    // Verifica todas as camadas atravessadas, mesmo se o mergulho ultrapassar
    // um bloco em um passo. A primeira plataforma sempre detém o personagem.
    const first = Math.floor(landing ? p.y : p.y + 1.85);
    const last = Math.floor(landing ? next : next + 1.85);
    const delta = landing ? -1 : 1;
    const minX = Math.floor(p.x - HERO_R + .001), maxX = Math.floor(p.x + HERO_R - .001);
    const minZ = Math.floor(p.z - HERO_R + .001), maxZ = Math.floor(p.z + HERO_R - .001);
    let solid = false;
    for (let level=first; level!==last+delta; level+=delta) {
      if (level >= MAX_Y) continue;
      for (let x = minX; x <= maxX; x++) for (let z = minZ; z <= maxZ; z++) {
        if (this.world.solid(x, level, z)) solid = true;
      }
      if (!solid) continue;
      if (!landing) break;
      const impact = p.vy;
      p.y = level + 1;
      p.vy = p.air = p.flips = 0;
      p.airDodge = false;
      p.grounded = true;
      p.landT = 0;
      this.velX *= .14;
      this.velZ *= .14;
      this.foldWings(impact);
      if (impact < -16 && !this.prefs.steady) {
        this.shake = Math.max(this.shake || 0, air.frame.impact * .32);
        this.bursts.emit(p.x,p.y+.1,p.z,{ n:this.tier>=2?10:24, color:0xffca78,
          size:.11, up:2, speed:3, life:.39, spread:1.05, fall:6 });
      }
      return;
    }
    if (!solid) p.y = next;
    if (solid || p.y >= SKY_CEILING) p.vy = 0;
    p.air += dt;
    p.grounded = false;
    air.motion(dt, this.planar, p.vy, this.turn, this.stick.x ||
      Number(this.held("KeyD") || this.held("ArrowRight")) - Number(this.held("KeyA") || this.held("ArrowLeft")), p.y);
    if (p.y < MIN_Y) this.foldWings();
  }
  /** O que está no centro da mira. */
  private sightOn: HudSnap["aimAt"] = "";
  private readonly rehearsal: Rehearsal;
  private rehearsed = false;
  private beatN = 0;
  private readonly pingOn: boolean[] = [];
  private readonly sight = { x: 0, z: 0, fx: 0, fz: -1, cos: 0 };
  /** Tamanho da tela em pontos, guardado: perguntar ao navegador a cada quadro refaz o layout. */
  private viewW = 1;
  private viewH = 1;
  private fireT = 0;
  private stepSide = 1;
  private strafe = 0;
  private readonly keys = new Set<string>();
  private readonly down = new Set<string>();
  // Um toque rápido pode começar e terminar entre dois quadros.
  private readonly pressed = new Set<string>();
  private readonly prev = new Set<string>();
  private probe: Set<string> | null = null;
  private readonly req = { attack: false, skill: -1, jump: false, place: false, brk: false, build: false, dodge: false, lock: false };
  private velX = 0;
  private velZ = 0;
  private dodgeAim: { x: number; y: number } | null = null;
  private readonly trail: { age: number; tip: THREE.Vector3; mid: THREE.Vector3 }[] = [];
  private trailGeo!: THREE.BufferGeometry;
  private trailMesh!: THREE.Mesh;
  private hero: Hero;
  readonly combat: Combat;
  private readonly vfx: Vfx;
  private readonly spectacle: Spectacle;
  private readonly screen: SpectacleScreen;
  private punch = 0;
  /** Quanto o olhar já subiu para mostrar uma ult. */
  private awe = 0;
  private readonly ring: THREE.Mesh;
  private readonly reach: THREE.Mesh;
  private readonly faceMarker = new BuildFace();
  private readonly ghostEdges = new THREE.LineBasicMaterial({
    color: 0x91ffcf, transparent: true, opacity: .9, depthWrite: false, toneMapped: false,
  });
  private readonly ghost: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  private readonly blockOutline = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.012, 1.012, 1.012)),
    new THREE.LineBasicMaterial({ color: 0xfff3c9, transparent: true, opacity: .98, depthWrite: false }),
  );
  private readonly flame: THREE.Mesh;
  /** Monstros, bosses e tudo que eles fazem. */
  private readonly horde: Horde;
  private readonly mobs: Mob[];
  private readonly bolts: Bolt[] = [];
  private readonly floaters: Floater[] = [];
  private camYaw = 0;
  private camFree = 0;
  private camDist = 5.1;
  private dragging = false;
  /** Dedos na tela: onde estão, quanto andaram, quando mexeram e quando desceram. */
  private readonly fingers = new Map<number, { x: number; y: number; moved: number; at: number; down: number }>();
  private pinch = 0;
  private camTuned = false;
  private readonly pings: HTMLDivElement[] = [];
  private acc = 0;
  private t = 0;
  private planar = 0;
  private hudT = 0;
  private mapT = 0;
  private pausedDraw = 0;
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
  /** Contagem de obras no último save. */
  private kept = -1;
  private block = 0;
  private firstPerson = true;
  private holdSteady = false;
  private brakeAtEdge = false;
  private aimPlace: Cell | null = null;
  private aimBreak: Cell | null = null;
  private nextId = 1;
  private disposed = false;
  private readonly onKeyDown: (e: KeyboardEvent) => void;
  private readonly onKeyUp: (e: KeyboardEvent) => void;
  private readonly onBlur: () => void;
  /** Fechou o jogo: grava na hora, sem esperar o próximo save. */
  private readonly onLeave = () => {
    this.letGo();
    this.persist();
  };
  private readonly onHidden = () => {
    if (document.hidden) this.letGo();
  };
  private readonly onLostCapture = (e: PointerEvent) => {
    // A captura do mouse passa ao navegador quando o cursor é preso.
    if (e.pointerType !== "mouse" && this.fingers.has(e.pointerId)) this.onPointerUp(e);
  };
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
    skillCd: [0, 0, 0, 0],
    dashT: 0,
    dashX: 0,
    dashZ: 0,
    dashV: 22,
    leapT: 0,
    leapX: 0,
    leapZ: 0,
    /** Tamanho do corpo na tela: raça, porte e dons que fazem crescer. */
    visual: 1.08,
    grow: 1,
    flips: 0,
    flipT: 0,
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
    stamina: 100,
    hurtHeight: 1.8,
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
    /** Animação da esquiva em curso; vazio é a cambalhota comum. */
    rollClip: "",
    rollLeft: false,
    /** Esquiva sem o instante intocável: tombo amortecido. */
    rollSoft: false,
    rolls: 0,
    airDodge: false,
    poseT: 0,
    poseDur: 0.36,
    motion: 0,
    clip: "slash",
    left: false,
    /** Tempo desde a última pancada, para tocar o susto inteiro. */
    painT: 9,
    pain: "hurtFront",
    landT: 9,
    riseT: 9,
    cheerT: 9,
    idleT: 0,
    fall: "deathBack",
    combo: 0,
    comboT: 0,
    killer: -1,
  };

  private readonly travelers: TravelersView;
  private readonly residents = new CityResidents();
  private readonly cityTrim: CityTrim;
  private readonly biomeDetails: BiomeDetails;

  constructor(
    canvas: HTMLCanvasElement,
    floatRoot: HTMLElement,
    mapCanvas: HTMLCanvasElement,
    save: Save,
    onHud: (h: HudSnap) => void,
    initialAppearance: Soul = save.soul,
  ) {
    this.canvas = canvas;
    this.floatRoot = floatRoot;
    this.mapCanvas = mapCanvas;
    this.save = save;
    save.hotbar = quickSlots(save.bag, save.hotbar);
    this.block = save.hotbar.find(i => i >= 0 && save.bag[i] > 0) ?? 0;
    this.onHud = onHud;
    this.below = save.under?.on === true;
    this.world = new World(save.seed, save.landmarks === true, save.skyIslands === true || isDeveloper(save.soul), save.frontiers === true, this.below, save.boreal === true);
    this.rehearseEclipse = isEclipseTrial(save);
    this.depths=new GoldenDepths(this.scene,this.world);
    this.fields=new FarmView(this.scene);
    this.travelers = new TravelersView(this.scene);
    this.cityTrim = new CityTrim(this.scene);
    this.biomeDetails = new BiomeDetails(this.scene, this.world);
    this.world.loadEdits(save.placed, save.carved, save.flooded, save.doors);
    this.audio = createAudio();
    this.audio.mix(this.prefs);
    this.player.x = Number.isFinite(save.x) ? save.x : SPAWN_X;
    this.player.y = Number.isFinite(save.y) ? save.y : SPAWN_Y;
    this.player.z = Number.isFinite(save.z) ? save.z : SPAWN_Z;
    this.player.yaw = this.player.face = save.yaw || 0;
    this.camYaw = save.cam || 0;
    if (isCityVisit(save) && !save.inFlight) { this.camPitch = -.12; this.cityIntro = 1; }
    // `save.x/y/z` guarda para onde voltar. Lá embaixo sempre se chega pela fogueira.
    const visitingRavine = this.below && isUnderFlight(save) && save.inFlight;
    if (this.below && !visitingRavine && !isCorruptionTrial(save)) [this.player.x, this.player.y, this.player.z] = [SPAWN_X, SPAWN_Y, SPAWN_Z];
    this.player.level = save.level || 1;
    this.player.xp = save.xp || 0;
    this.recomputeMax(false);
    this.player.hp = Math.min(this.player.maxHp, save.hp > 0 && save.hp < 9000 ? save.hp : this.player.maxHp);

    const { rung, ceiling } = autoQuality(this.touch, this.prefs.rung);
    const automatic = this.prefs.quality === "auto";
    const requested = tierOf(this.prefs.quality);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: automatic ? rung < 4 : requested < 2, alpha: false, powerPreference: "high-performance" });
    this.noGpu = drawsOnCpu(this.renderer.getContext());
    this.pace = new Pace(this.noGpu ? Math.max(6, rung) : rung, ceiling);
    this.tier = automatic ? this.pace.load.tier : requested;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = this.tier !== 3;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.12, 760);
    this.air = new Atmosphere(this.scene, 150);
    this.tempest=new Tempest(save.seed, {
      message:text=>this.say(text),
      damage:(move,scale)=>this.hurtPlayer(Math.ceil(this.player.maxHp * scale),null,false,DRAGON+" · "+move),
    },this.below ? undefined : save.tempest,isDeveloper(save.soul));
    this.rainView=new TempestWeather(this.scene,this.air);
    if (isDeveloper(save.soul) || ((!this.below || visitingRavine) && save.inFlight && (save.gear.items.asas || save.tempest || save.passage))) this.flight = new Flight();
    this.air.gloom = this.below;
    if (this.world.useSky && !this.below) this.skyRays = new SkyRays(this.scene);
    if (save.clock) {
      this.air.hour = save.clock.hour % 24 || 0;
      this.air.day = save.clock.day || 0;
    }
    this.bursts = new Bursts(this.scene);
    this.spectacle = new Spectacle(this.scene);
    this.screen = new SpectacleScreen(this.scene, this.spectacle);
    this.horde = new Horde({
      spectacle: this.spectacle,
      world: this.world,
      scene: this.scene,
      save,
      audio: this.audio,
      hero: this.player,
      immersed: (x, y, z) => this.swim.immersed(x, y, z),
      bait: (x, z) => this.combat?.arts.bait(x, z) ?? null,
      hour: () => this.air.hour,
      day: () => this.air.day,
      noise: () => (this.player.poseT > 0 || this.player.rollT > 0 || this.sprinting ? 1.6 : Math.min(1, this.planar / RUN_SPEED)),
      hurtHero: (amount, by, soft, source, impact) => this.hurtPlayer(amount, by, soft, undefined, source, impact),
      protectedAt: (point) => this.calmAt(point),
      lavaAt: (x,y,z) => !!this.lava.look(x,y,z),
      hurtMob: (m, dmg, kx, kz) => this.hurtMob(m, dmg, kx, kz, false, false, "ally"),
      killMob: (m, byPlayer) => this.killMob(m, byPlayer),
      slide: (b, dx, dz, r) => this.slide(b, dx, dz, r),
      float: (x, y, z, text, color) => this.floatAt(x, y, z, text, color),
      say: (text) => this.say(text),
      shake: (n) => {
        this.shake = Math.max(this.shake, n);
      },
      findSpot: (first) => this.findSpot(first),
      canSpawnAt: ({ x, y, z }) => !this.works.landAt(x, z) && !this.lava.look(x, y, z)
        && !this.world.lampNear(x, y, z, LAMP_CALM)
        && this.world.placeAt(x, z)?.id !== "cidade",
      lost: (m) => {
        const p = this.player;
        const away = Math.hypot(m.x - p.x, m.z - p.z);
        return (away > 60 || Math.abs(m.y - p.y) > 15) && (away > MOB_SIGHT + 8 || !this.exposed(m.x, m.y, m.z));
      },
    });
    this.mobs = this.horde.mobs;

    this.terrain = new Terrain(this.world, this.scene, this.renderer, this.air.sky, this.heroView, TIERS[this.tier].detail, this.below ? [] : loadSeen(save.seed, save));
    if (this.touch) this.terrain.allowance = 2;
    this.pool = new Pool(this.scene, this.terrain.waterMat, this.air.sky);
    this.flow = new Flow(this.world, this.scene, this.air.sky, this.terrain.waterMat.uniforms, this.below ? [] : save.springs);
    this.lava = new Flow(this.world, this.scene, this.air.sky, this.terrain.waterMat.uniforms, this.below ? [] : save.vents, true);
    this.crack = new Crack(this.scene, this.terrain.noise);
    this.portals = new Portals(this.world, this.scene, this.air.sky, this.below ? [] : save.portals ?? []);
    this.swim = new Swimmer(this.world, this.player, {
      slide: (dx, dz) => this.slide(this.player, dx, dz, HERO_R),
      splash: (x, z, power) => this.splash(x, z, power),
      bubbles: (n) => this.bubbles(n),
      choke: (part) => this.hurtPlayer(this.player.maxHp * part, null, true, "A água"),
    }, this.flow);
    this.dress();

    this.vfx = new Vfx(this.scene, false, this.spectacle);
    this.hero = new Hero(initialAppearance);
    this.scene.add(this.hero.group);
    this.player.visual = 1.08 * this.hero.height;
    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TRAIL * 2 * 3), 3));
    this.trailGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(TRAIL * 2 * 3), 3));
    const trailIndex: number[] = [];
    for (let i = 0; i < TRAIL - 1; i++) {
      const a = i * 2;
      trailIndex.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    this.trailGeo.setIndex(trailIndex);
    this.trailGeo.setDrawRange(0, 0);
    this.trailMesh = new THREE.Mesh(
      this.trailGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfff0cc,
        vertexColors: true,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        depthWrite: false,
      }),
    );
    this.trailMesh.frustumCulled = false;
    this.trailMesh.renderOrder = 11;
    this.trailMesh.visible = false;
    this.scene.add(this.trailMesh);

    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.77, 36),
      new THREE.MeshBasicMaterial({ color: 0xd06a32, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, opacity: 0.9 }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.scene.add(this.ring);

    this.reach = new THREE.Mesh(
      new THREE.RingGeometry(2.4, 2.45, 48),
      new THREE.MeshBasicMaterial({
        color: 0xf3ead7,
        side: THREE.DoubleSide,
        forceSinglePass: true,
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
      new THREE.BoxGeometry(.99, .99, .99),
      new THREE.MeshBasicMaterial({ color: 0x91ffcf, transparent: true, opacity: .18, depthWrite: false, toneMapped: false }),
    );
    this.ghost.visible = false;
    this.blockOutline.visible = false;
    // Contorno do volume futuro, distinto do bloco que já existe.
    const frame = new THREE.LineSegments(this.blockOutline.geometry, this.ghostEdges);
    frame.scale.setScalar(.98);
    this.ghost.add(frame);
    this.scene.add(this.ghost, this.blockOutline, this.faceMarker.root);

    this.combat = new Combat({
      portalShot: (shot, dt) => {
        if (this.chorus?.fight && !this.world.solid(Math.floor(shot.x), Math.floor(shot.y), Math.floor(shot.z)) &&
          this.hitChorus(shot,shot.dmg,true)) { shot.life = 0; return; }
        if (this.portals.list.length > 1 && !this.horde.rival()) this.portals.shoot(shot, dt, this.t, this.player);
      },
      p: this.player,
      mobs: this.mobs,
      vfx: this.vfx,
      audio: this.audio,
      hero: () => this.hero,
      soul: () => this.save.soul,
      arm: () => this.arm,
      pace: () => this.planar,
      immersed: (x, y, z) => this.swim.immersed(x, y, z),
      canReach: (m) => this.inSight(m),
      blinkTo: m=>this.shadowStep(m),
      sliceTerrain: (x,y,z,r)=>{if(!this.below&&!this.build&&!this.horde.hunts.active&&!this.eclipse?.active)
        this.works.horizonCut(x,y,z,r);},
      aim: (range) => this.facePrey(range),
      conduct: (power,kind) => { if (this.eclipse?.active && !this.flying) this.harpoon(power,kind); },
      hurtMob: (m, dmg, kx, kz, basic, heavy, melee) => this.hurtMob(m, dmg, kx, kz, basic, heavy, "hero", melee),
      pushMob: (m, dx, dz) => this.pushMob(m, dx, dz),
      slide: (dx, dz) => this.slide(this.player, dx, dz, HERO_R),
      floor: (x, z, y) => this.world.floorY(x, z, y + 1.05),
      solid: (x, y, z) => this.world.solid(Math.floor(x), Math.floor(y), Math.floor(z)),
      playClip: (id, dur) => this.playClip(id, dur),
      say: (text) => this.say(text),
      floatAt: (x, y, z, text, color) => this.floatAt(x, y, z, text, color),
      shake: (k) => (this.shake = Math.max(this.shake, k)),
      freezeFrame: (t) => (this.hitStop = Math.max(this.hitStop, t)),
      eachShot: (see) => this.horde.eachShot(see),
    });
    this.combat.sceneAdd = (o) => this.scene.add(o);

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
        alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dmg: 0, life: 0, radius: 0.45, knock: 0, mesh,
      });
    }

    this.groundView = new GroundView(this.scene, this.terrain.albedo);
    this.works = new Works({
      save,
      world: this.world,
      scene: this.scene,
      player: this.player,
      mark: (x, z) => this.terrain.touch(x, z, true),
      say: (text) => this.say(text),
      float: (x, y, z, text, color) => this.floatAt(x, y, z, text, color),
      chips: (x, y, z, color, n) => this.bursts.emit(x, y, z, { n, color, size: 0.1, speed: 2.8, up: 2.2, life: 0.5, spread: 0.3, fall: 8 }),
      gainXp: (n) => this.gainXp(n),
      worn: (how, name) => {
        this.say(how === "gasta" ? `${name} gasta: trabalha devagar até você consertar.` : `${name} quase no fim. Conserte na mochila.`);
        if (how === "gasta") this.audio.snap();
      },
      held: () => classById(save.soul.cls).weapon,
      lavaAt: (x,y,z) => !!this.lava.look(x,y,z),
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

    if (this.below) this.openUnder();
    this.putPlayer(this.player.x,this.player.z,this.below ? undefined : save.y);
    // standY escolhe a superfície. Ao salvar dentro de um arco subterrâneo,
    // recupere o vão de chegada e não o topo da moldura.
    if (!this.below) {
      this.resumeRift(save);
      this.resumeFlight(save);
    } else if (visitingRavine) {
      this.resumeFlight(save);
      this.camYaw = this.player.yaw = this.player.face = save.cam;
      this.camPitch = .16;
      this.orbitManual = true;
      this.greeted = true;
    }
    this.horde.bakeAll();
    this.rehearsal = new Rehearsal(this.scene, [defOf("lobo").look, defOf(this.below ? "titereiro" : "fantasma").look]);

    this.onKeyDown = (e) => {
      if (this.paused || this.veiled || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented ||
          e.target instanceof Element && e.target.closest("input,textarea,select,[contenteditable]")) return;
      if (!e.repeat) {
        // Uma nova pressão pode chegar antes de um quadro com a tecla solta.
        this.prev.delete(e.code);
        this.pressed.add(e.code);
        this.pilotTap(e.code, inputTime(e) / 1000);
      }
      if (e.code === "KeyF" && !e.repeat && !this.build) this.beginAttack();
      if (this.build && (e.code === "PageUp" || e.code === "PageDown")) e.preventDefault();
      if (e.code === "Space" || e.code.startsWith("Arrow") || e.code === "KeyB") e.preventDefault();
      this.keys.add(e.code);
    };
    this.onKeyUp = (e) => {
      this.keys.delete(e.code);
      this.pilotRelease(e.code, inputTime(e) / 1000);
      if (e.code === "KeyF") this.releaseAttack();
    };
    this.onBlur = () => {
      this.guardHeld = this.guardTap = false;
      this.defense?.lower();
      this.cancelWheelClick();
      this.resetIntent();
      this.keys.clear();
      this.resetConstruction();
      this.prev.clear();
      this.down.clear();
      this.pressed.clear();
      this.holdSteady = false;
      this.resetPilot();
      this.wingTime = 0;
      this.flight?.brake();
      if (this.flying) this.velX = this.velZ = this.player.vy = 0;
      this.req.build = this.req.brk = this.req.place = this.req.jump = this.req.lock = false;
      this.req.skill = -1;
      this.fingers.clear();
      this.dragging = false;
      this.holdRun = this.holdWork = this.holdDig = this.holdMain = this.holdJump = false;
      this.mouseEdge = 0;
      this.stick.x = this.stick.y = 0;
    };
    this.onPointerDown = (e) => {
      this.audio.unlock();
      if (this.paused || this.veiled || this.player.dead) return;
      if (e.pointerType === "mouse") {
        // O primeiro clique também conta quando o navegador troca a captura
        // do cursor e não envia o mousedown correspondente.
        if (this.build && (e.button === 0 || e.button === 2) && !this.choosingWithMouse) {
          if (!this.mouseHeld) this.grabMouse(true);
          this.pressBuildMouse(e.button, e.pointerId, inputTime(e));
          return;
        }
        // Com o mouse preso, quem responde é `onMouseDown`.
        if (this.mouseHeld) return;
        if (this.choosingWithMouse && e.button !== 1) {
          // Voltar à mira não quebra nem coloca o bloco que estiver no centro.
          e.preventDefault();
          this.grabMouse(true);
          return;
        }
        this.grabMouse(true);
        // A construção usa o ponto central, sem o gesto de toque do cenário.
        if (this.mouseFree || this.build) return;
        if (e.button !== 0 && e.button !== 2) return;
      } else {
        e.preventDefault();
        if (this.build) {
          // Só o canvas entra no mapa de dedos. O polegar no manche ou no
          // pulo pode continuar pressionado enquanto a outra mão constrói.
          if (this.fingers.size) this.endBuildStroke(true);
          else this.startBuildStroke(startStroke(e.pointerId, inputTime(e),
            e.clientX, e.clientY, this.canvas.getBoundingClientRect()));
        }
      }
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0, at: 0, down: performance.now() });
      this.pinch = this.fingerSpan();
      if (this.fingers.size === 1) this.swipe = 0;
      this.dragging = true;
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
        this.strokeLook(cap(e.movementX), cap(e.movementY), true);
        return;
      }
      if (this.mouseFree && e.pointerType === "mouse") {
        const at = e.offsetX / (this.canvas.clientWidth || 1);
        this.mouseEdge = at < 0.05 ? -1 : at > 0.95 ? 1 : 0;
        this.strokeLook(e.movementX, e.movementY, true);
        return;
      }
      if (e.pointerType === "mouse" && this.build && this.stroke && !this.stroke.direct) {
        this.strokeLook(e.movementX, e.movementY, true);
        return;
      }
      const f = this.fingers.get(e.pointerId);
      if (!f) return;
      if (e.cancelable) e.preventDefault();
      const dx = e.clientX - f.x;
      const dy = e.clientY - f.y;
      const now = performance.now();
      f.x = e.clientX;
      f.y = e.clientY;
      f.moved += Math.abs(dx) + Math.abs(dy);
      f.at = now;
      // Pinça só quando os dois dedos se mexem: um polegar parado na tela não atrapalha o outro.
      const span = this.fingerSpan();
      const both = this.fingers.size === 2 && [...this.fingers.values()].every((o) => now - o.at < 90 && o.moved > 6);
      if (both) this.camDist = Math.min(8, Math.max(3.4, this.camDist - (span - this.pinch) * 0.018));
      this.pinch = span;
      // Os primeiros pixels podem ser só o tremor de um toque.
      if (this.lock < 0 && f.moved < 5 && !this.stroke) return;
      this.strokeLook(dx, dy, false);
    };
    this.onPointerUp = (e) => {
      const cancelled = e.type !== "pointerup";
      const f = this.fingers.get(e.pointerId);
      if (this.stroke?.id === e.pointerId) {
        // Alguns Androids condensam todos os movimentos no evento final.
        if (!cancelled && f && this.stroke.direct)
          moveStroke(this.stroke, e.clientX - f.x, e.clientY - f.y);
        this.endBuildStroke(cancelled, inputTime(e));
      }
      if (e.pointerType === "mouse" && (cancelled || e.button === 2)) {
        this.holdPlace = false;
        if (cancelled) this.resetConstruction();
      }
      if (!f) return;
      this.fingers.delete(e.pointerId);
      this.dragging = this.fingers.size > 0;
      this.pinch = this.fingerSpan();
      if (this.build || this.paused || this.veiled || this.player.dead) return;
      const tap = !cancelled && f.moved < 12 && performance.now() - f.down < 260;
      if (!tap) return;
      if (e.pointerType === "mouse") {
        if (e.button === 0 || e.button === 2) this.mouseAct(e.button);
      } else this.req.attack = true;
    };
    this.onMouseUp = (e) => {
      if (e.button === 1 && this.wheelTimer !== null) {
        this.cancelWheelClick();
        if (!this.paused && !this.veiled && !this.player.dead) this.mouseAct(1);
      }
      if (e.button === 2) this.holdPlace = false;
      if (e.button === 0) {
        if (this.stroke && !this.stroke.direct) this.endBuildStroke(false, inputTime(e));
        this.holdMain = false;
        this.releaseAttack();
      }
    };
    this.onMouseDown = (e) => {
      if (this.paused || this.veiled || this.player.dead) return;
      // Evita a rolagem automática do navegador, inclusive no primeiro clique.
      if (e.button === 1) {
        e.preventDefault();
        this.cancelWheelClick();
        if (this.build && e.ctrlKey) {
          this.pickBlock();
          return;
        }
        this.wheelTimer = window.setTimeout(() => {
          this.wheelTimer = null;
          this.resetConstruction();
          this.mouseFree = false;
          this.mouseEdge = 0;
          this.choosingWithMouse = true;
          if (this.mouseHeld) this.releaseMouse();
          else this.onMouse?.(false, true);
        }, 450);
        return;
      }
      if (this.build && (e.button === 0 || e.button === 2)) {
        e.preventDefault();
        // Alguns navegadores só enviam mousedown. A mesma pressão não se repete.
        this.pressBuildMouse(e.button, -1, inputTime(e));
        return;
      }
      if (e.button === 0) this.holdMain = true;
      if (!this.build && !this.mouseHeld && !this.mouseFree) return;
      e.preventDefault();
      if (e.button === 0 && !this.build) {this.beginAttack();return;}
      this.mouseAct(e.button);
    };
    this.onMouseLock = () => {
      const held = document.pointerLockElement === this.canvas;
      if (held === this.mouseHeld) return;
      this.mouseHeld = held;
      if (!held || this.stroke?.direct) this.resetConstruction();
      // O ponteiro pode chegar depois de outro painel abrir, especialmente no primeiro quadro.
      if (held && (this.paused || this.veiled)) {
        this.releaseMouse();
        return;
      }
      this.mouseSince = performance.now();
      this.mouseFree = false;
      this.mouseEdge = 0;
      this.dragging = false;
      this.fingers.clear();
      this.swipe = 0;
      const asked = this.mouseAsked;
      this.mouseAsked = false;
      this.onMouse?.(held, asked || !!this.opening);
    };
    this.onMouseDeny = () => {
      // Logo depois do Esc a recusa é passageira; num clique avulso, é a página que não deixa.
      if (this.mouseHeld || this.mouseFree || !this.mouseClick || performance.now() - this.mouseSince < 2000) return;
      this.mouseFree = true;
      if (this.stroke?.direct) this.resetConstruction();
      this.dragging = false;
      this.fingers.clear();
      this.onMouse?.(true, true);
    };
    this.onMouseOut = () => {
      this.mouseEdge = 0;
    };
    this.onWheel = (e) => {
      if (this.paused || this.veiled || this.player.dead || e.ctrlKey || !e.deltaY) return;
      e.preventDefault();
      const turn = Math.sign(e.deltaY);
      if (this.build) this.cycleBlocks(turn, e.shiftKey);
      else this.camDist = Math.min(8, Math.max(3.4, this.camDist + turn * 0.22));
    };
    this.onContext = (e) => e.preventDefault();
    this.onResize = () => {
      if (this.stroke?.direct) this.endBuildStroke(true);
      this.resize();
    };
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    window.addEventListener("pagehide", this.onLeave);
    document.addEventListener("visibilitychange", this.onHidden);
    this.canvas.addEventListener("lostpointercapture", this.onLostCapture);
    this.canvas.addEventListener("pointerdown", this.onPointerDown, { passive: false });
    this.canvas.addEventListener("pointermove", this.onPointerMove, { passive: false });
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerUp);
    this.canvas.addEventListener("mousedown", this.onMouseDown);
    window.addEventListener("mouseup", this.onMouseUp);
    document.addEventListener("pointerlockchange", this.onMouseLock);
    document.addEventListener("pointerlockerror", this.onMouseDeny);
    this.canvas.addEventListener("pointerleave", this.onMouseOut);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
    this.canvas.addEventListener("contextmenu", this.onContext);
    this.ro = new ResizeObserver(this.onResize);
    this.ro.observe(this.canvas.parentElement ?? this.canvas);
    this.resize();
    this.timer.connect(document);
    this.terrain.warm(this.player.x, this.player.z, this.player.y);
    if (isSparring(save)) this.resetSparring();
    else if (this.player.y < MAX_Y) for (let i = 0; i < capacity(this.player.level); i++) this.horde.spawnWild(true);
    if (OWNER_EDITION) window.__controlsTest = {
      getYaw: this.boundYaw,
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

  private cancelWheelClick() {
    if (this.wheelTimer !== null) window.clearTimeout(this.wheelTimer);
    this.wheelTimer = null;
  }

  /** Prende o mouse para olhar em volta. Se um clique for recusado, a câmera segue o cursor solto. */
  grabMouse(click = false) {
    this.choosingWithMouse = false;
    if (this.mouseHeld) return;
    this.mouseClick = click;
    if (!this.canvas.requestPointerLock) return this.onMouseDeny();
    try {
      const asked = this.canvas.requestPointerLock() as unknown;
      if (asked instanceof Promise) asked.catch(this.onMouseDeny);
    } catch {
      this.onMouseDeny();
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
    if (button === 1) this.requestBuild();
    else if (button === 0) {
      if (this.build) {
        if (this.block !== WATER_BLOCK && this.block !== LAVA_BLOCK) this.requestBreak();
      }
      else this.req.attack = true;
    } else if (button === 2) {
      if (this.build) this.req.place = true;
      else this.req.lock = true;
    }
  }

  /** O primeiro botão pressionado controla a ação até ser solto. */
  private pressBuildMouse(button: number, id: number, since: number) {
    if (this.stroke || this.holdPlace || this.centerButton || this.choosingWithMouse) return;
    if (button === 0) {
      if (this.block !== WATER_BLOCK && this.block !== LAVA_BLOCK)
        this.startBuildStroke(startStroke(id, since));
    } else if (button === 2) this.pressPlace(true);
  }

  private startBuildStroke(stroke: BuildStroke) {
    if (!this.build || this.paused || this.veiled || this.player.dead || this.holdPlace || this.centerButton) return;
    this.endBuildStroke(true);
    this.stroke = stroke;
    if (!stroke.direct) this.beginMouseDig();
  }

  private endBuildStroke(cancel: boolean, now = performance.now()) {
    const stroke = this.stroke;
    if (!stroke) return;
    this.stroke = undefined;
    if (stroke.phase === "break") {
      this.holdDig = this.holdMain = false;
      this.cancelDig();
    } else if (!cancel && stroke.direct && this.build && !this.paused && !this.veiled && !this.player.dead && isPlaceTap(stroke, now)) {
      this.tappedPoint = stroke.direct.point;
      this.requestPlace();
    }
  }

  private strokeLook(dx: number, dy: number, mouse: boolean) {
    const stroke = this.stroke;
    if (stroke && (mouse ? !stroke.direct : stroke.direct)) {
      const delta = moveStroke(stroke, dx, dy);
      if (!delta) return;
      dx = delta.x;
      dy = delta.y;
    }
    this.lookBy(dx, dy, mouse ? MOUSE_TURN : LOOK_TURN, mouse ? 110 : 44);
  }

  /** Gira a câmera; com alvo travado, um deslize maior que `flick` troca de alvo. */
  private lookBy(dx: number, dy: number, rate: number, flick: number) {
    const tilt = dy * rate * this.prefs.look * (rate === MOUSE_TURN ? 0.85 : 0.68) * (this.prefs.invertY ? -1 : 1);
    if (this.eyeView) {
      // O gesto seguinte já usa o novo ângulo, mesmo em aparelhos lentos.
      this.camYaw -= dx * rate * this.prefs.look;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + tilt * 1.8, -Math.PI / 2, LOOK_DOWN);
      return;
    }
    if (this.lock >= 0) {
      // Travado, o dedo ainda levanta e baixa o olhar; de lado, troca de alvo.
      this.lockTilt = Math.min(0.7, Math.max(-1.1, this.lockTilt + tilt));
      this.camFree = 1.6;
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
    if(this.encounter?.locked && Math.abs(dx)+Math.abs(dy)>2)this.encounter.locked=undefined;
    this.owedYaw -= dx * rate * this.prefs.look;
    if (this.flying && Math.abs(tilt) > .0001) {
      // Mover a lente assume a vista atual, sem saltar de volta ao horizonte.
      this.orbitManual = true;
      this.camPitch += this.orbitPitch;
      this.orbitPitch = 0;
    }
    this.owedPitch += tilt;
    this.camFree = 1.6;
  }

  /** O dedo que começou num botão ou ao lado do manche também gira a câmera. */
  dragLook(dx: number, dy: number) {
    this.lookBy(dx, dy, LOOK_TURN, 44);
  }

  unlock() {
    this.audio.unlock();
  }
  requestAttack() {
    this.req.attack = true;
  }
  private resetIntent() {
    this.wish = this.dodgeAim = this.chargeStart = null;
    this.req.attack = this.req.dodge = this.charged = false;
    this.precision = 0;
  }
  beginAttack() {
    if (this.paused || this.player.dead || this.build || this.defense?.stun) return;
    if (this.flying || this.eclipse?.active || this.combat?.ults?.form==="pistoleiro" || this.workInView()) this.requestAttack();
    else if (!this.defense?.exhausted) this.chargeStart ??= this.t;
    else this.lowBreath = this.t + .55;
  }
  releaseAttack(cancel = false) {
    if (this.chargeStart !== null && !cancel && !this.paused && !this.build) {
      this.charged = this.t - this.chargeStart >= 0.38;
      this.requestAttack();
    }
    this.chargeStart = null;
  }
  requestSkill(i: number) {
    if (!this.flying) this.req.skill = i;
  }
  requestJump() {
    this.req.jump = true;
  }
  get diveControl() {
    return this.swim.afloat || !!this.eclipse?.active;
  }
  /** Dedo no botão de pular: na água, segurar sobe. */
  pressJump(on: boolean) {
    this.holdJump = on;
    if (on) {
      this.pilotTap("Space");
      this.req.jump = true;
    }
  }
  requestDodge(x?: number, y?: number) {
    if (this.flying) return;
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
  private beginMouseDig() {
    if (this.holdMain || this.paused || this.veiled || this.player.dead) return;
    this.holdMain = true;
    this.requestBreak();
  }
  pressDig(on: boolean, cancel = false) {
    if (on && (!this.build || this.paused || this.veiled || this.player.dead)) return;
    this.holdDig = on;
    if (cancel) this.cancelDig();
    else if (on) this.requestBreak();
  }
  private cancelDig() {
    this.dig = null;
    this.waitHarvest = false;
    this.req.brk = false;
    this.digDenied = null;
    this.digWait = 0;
  }
  private get digHeld() {
    return this.verticalHeld === "down" || this.holdDig || this.holdMain || this.held("KeyX");
  }
  requestBuild() {
    this.req.build = true;
  }
  pressVertical(direction: Vertical, pressed: boolean) {
    if (!pressed) {
      if (this.verticalHeld === direction) this.verticalHeld = null;
    } else if (this.build && !this.paused && !this.player.dead) {
      // Um toque pode começar e terminar entre dois passos da física.
      this.verticalHeld = this.verticalTap = direction;
    }
  }

  /** O botão lateral usa o centro mesmo se outro dedo já tocava o cenário.
   * Esse dedo continua podendo virar a câmera, sem gerar um segundo comando. */
  pressBuildButton(action: "place" | "dig", on: boolean) {
    if (on) {
      if (!this.build || this.paused || this.veiled || this.player.dead || this.centerButton) return;
      this.endBuildStroke(true);
      this.tappedPoint = undefined;
      this.req.place = false;
      this.cancelDig();
      this.centerButton = action;
    } else {
      if (this.centerButton !== action) return;
      this.centerButton = null;
    }
    if (action === "place") this.pressPlace(on);
    else this.pressDig(on, !on);
  }

  private resetConstruction() {
    this.centerButton = null;
    this.stroke = this.tappedPoint = undefined;
    this.verticalTap = this.verticalHeld = null;
    this.tower = null;
    this.cancelDig();
    this.holdPlace = this.holdDig = this.holdMain = false;
    this.req.place = false;
    this.towerWait = 0;
    this.placeWait = 0;
  }

  pressPlace(on: boolean) {
    this.holdPlace = on;
    if (on) this.requestPlace();
  }

  pressSteady(on: boolean) {
    this.holdSteady = on;
  }

  private steadyStep() {
    return this.build && !this.swim.afloat && (this.holdSteady || this.held("ShiftLeft") || this.held("ShiftRight"));
  }

  private setBuild(on: boolean) {
    if (on && (this.voyage || this.below || this.swing || this.defense?.stun || this.player.rollT > 0)) return;
    this.guardHeld = this.guardTap = false;
    this.defense?.lower();
    this.swing = undefined;
    this.resetIntent();
    this.resetConstruction();
    this.fingers.clear();
    this.dragging = false;
    this.holdWork = false;
    this.recenter = false;
    this.owedYaw = this.owedPitch = 0;
    this.player.striking = false;
    this.dig = this.aimBreak = this.aimPlace = null;
    this.holdPlace = this.holdDig = this.holdMain = this.holdSteady = false;
    this.denied = "";
    this.buildAction = "Colocar";
    this.lock = -1;
    this.build = on;
    if (this.flight) {
      this.flight.brake();
      this.orbitPitch = 0;
      this.orbitManual = false;
      if (this.flying) this.velX = this.velZ = this.player.vy = 0;
    }
    this.resetPilot();
    this.holdJump = this.holdRun = false;
    this.camSnap = true;
    if (on) this.camPitch = Math.max(0.48, this.camPitch);
    else if (this.camPitch >= FEET_PITCH || this.camPitch < LOOK_UP) this.camPitch = CAM_PITCH;
  }

  toggleBuildView() {
    if (!this.build) return;
    this.resetConstruction();
    this.firstPerson = !this.firstPerson;
    this.owedYaw = this.owedPitch = 0;
    this.dig = this.aimBreak = this.aimPlace = null;
    this.camSnap = true;
    this.say(this.firstPerson ? "Câmera em primeira pessoa" : "Câmera em terceira pessoa");
  }

  equipBlock(i: number) {
    if (!Number.isInteger(i) || !BLOCKS[i]) return;
    this.setBuild(true);
    if (!this.build) return;
    this.selectBlock(i);
    this.pushHud(true);
  }

  /** A arma deve estar na mão ao voltar da mochila, mesmo se um bloco estava selecionado. */
  enterCombat() {
    if (!this.build) return;
    this.setBuild(false);
    this.pushHud(true);
  }

  quickSlots() {
    const saved = this.save.hotbar;
    if (saved && !saved.includes(-1)) return saved;
    return this.save.hotbar = quickSlots(this.save.bag, saved);
  }

  pinBlock(i: number, position: number): Done {
    if (!Number.isInteger(position) || position < 0 || position >= SLOT_COUNT ||
        !Number.isInteger(i) || !BLOCKS[i] || (!this.save.bag[i] &&
        !((i === WATER_BLOCK || i === LAVA_BLOCK) && countOf(this.save, "balde") > 0)))
      return { ok: false, text: "Escolha um material da mochila." };
    this.save.hotbar = bindSlot(this.quickSlots(), i, position);
    this.pushHud(true);
    if (!this.persist()) return { ok: false, text: "Atalho alterado nesta sessão. Falha ao salvar." };
    return { ok: true, text: BLOCKS[i].name + " na posição " + (position + 1) + "." };
  }

  private buildBar() {
    return buildBar(this.save.bag, this.block, this.quickSlots());
  }

  cycleBlocks(turn: number, byPage = false) {
    this.selectBlock(adjacentSlot(this.buildBar().all, this.block, turn, byPage));
  }

  pickBlock() {
    if (!this.build || !this.aimBreak) return;
    const { x, y, z } = this.aimBreak;
    const vein = this.works.veinAt(x, y, z);
    const i = vein ? blockIndex(`bruto_${vein.ore}`) : this.world.dropAt(x, y, z);
    if ((!this.world.solid(x, y, z) && !isDoor(this.world.cell(x, y, z))) || !BLOCKS[i] || !this.save.bag[i]) {
      this.say("Você não tem esse bloco na mochila.");
      return;
    }
    this.selectBlock(i);
  }

  selectBlock(i: number) {
    if (Number.isInteger(i) && BLOCKS[i] && i !== this.block) {
      this.resetConstruction();
      this.block = i;
    }
  }

  private constructionSite(turns: number): BuildSite {
    const p = this.player;
    const restricted = p.dead || !p.grounded || this.flying || this.swim.afloat || this.below;
    return {
      origin:p, world:this.world, save:this.save, facing:this.camYaw + turns * Math.PI/2,
      may:(x,y,z) => restricted ? {ok:false,why:"Fique em solo firme no mundo da superfície."} : this.works.may("place",x,y,z),
      wet:(x,y,z) => !!this.flow.look(x,y,z) || !!this.lava.look(x,y,z),
      busy:(x,y,z) => this.mobs.some(m => m.alive && m.y<y+1 && m.y+2>y &&
        Math.abs(m.x-x-.5)<.96 && Math.abs(m.z-z-.5)<.96),
    };
  }
  inspectPlan(plan: Layout, turns:number) {
    return siteFor(plan,this.constructionSite(turns));
  }
  erect(id:PlanId, ore:Layout["ore"], turns:number) {
    return this.act(() => {
      const result = buildPlan(id,ore,this.constructionSite(turns));
      if ("built" in result && result.built) {
        this.resetConstruction();
        const columns = new Set<number>();
        for(const p of result.built) {
          const k=cellKey(p.x,0,p.z);
          if(!columns.has(k)) {
            columns.add(k);
            this.terrain.touch(p.x,p.z);
          }
        }
      }
      return {ok:result.ok,text:result.text};
    },"place");
  }

  /** Toda ação do painel passa por aqui: som, arma na mão e save em dia. */
  act(run: (w: Works) => Done, sound: "forge" | "loot" | "place" | "trade" | "talk" = "loot"): Done {
    const plot = this.works.mine();
    const res = run(this.works);
    // Recolher o marco restaura vários blocos sem passar pelo evento de quebra.
    if (res.ok && plot && !this.works.mine()) this.portals.recheck(plot);
    if (res.ok) this.audio[sound]();
    else this.audio.deny();
    this.applyArm();
    this.pushHud(true);
    if (res.ok && !this.persist()) {
      return { ...res, text: res.text + " Não foi possível confirmar o salvamento. Mantenha o jogo aberto." };
    }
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
    const share = MEAL[id] ?? 0;
    if (!share) return { ok: false, text: "Isso não se usa assim." };
    if (p.dead) return { ok: false, text: "Tarde demais." };
    if (countOf(this.save, id) <= 0) return { ok: false, text: `Sem ${itemDef(id).name.toLowerCase()}.` };
    if (this.drinkCd > 0) return { ok: false, text: `Espere ${Math.ceil(this.drinkCd)} s.` };
    const stamina = id === "tonico" || id === "selo_gelaria" || id === "selo_solarita";
    const life = id !== "tonico" && id !== "selo_gelaria";
    if ((!life || p.hp >= p.maxHp) && (!stamina || p.stamina >= this.combat.stamMax))
      return { ok: false, text: life && stamina ? "Vida e fôlego já estão cheios." : life ? "Vida já está cheia." : "Fôlego já está cheio." };
    give(this.save, id, -1);
    this.drinkCd = MEAL_WAIT;
    if (stamina) p.stamina = Math.min(this.combat.stamMax, p.stamina + this.combat.stamMax * share);
    if (life) this.combat.mend(p.maxHp * share);
    this.persist();
    this.audio.consume();
    this.pushHud(true);
    return { ok: true, text: `Você usou ${itemDef(id).name.toLowerCase()}.` };
  }

  private floorNotice() {
    const effect = this.underfoot();
    return effect ? "Piso ativo · " + INLAY[effect].name : "";
  }

  private underfoot() {
    const p = this.player;
    if (!p.grounded || this.flying) return;
    return floorPower(this.world.cell(Math.floor(p.x), Math.floor(p.y-.05), Math.floor(p.z)));
  }

  /** O alimento da vez: o menor que cura o que falta, ou o melhor que houver. */
  private ration(): ItemId | null {
    const have = (["fruta", "pao", "pocao", "torta"] as const).filter((id) => countOf(this.save, id) > 0);
    const lack = 1 - this.player.hp / this.player.maxHp;
    return have.find((id) => MEAL[id] >= lack) ?? have[have.length - 1] ?? null;
  }

  private foodHud() {
    const id = this.ration();
    return id && { name: itemDef(id).name, n: countOf(this.save, id), wait: this.drinkCd / MEAL_WAIT, left: Math.ceil(this.drinkCd) };
  }

  /** Cura rápida, sem abrir a mochila. */
  snack() {
    const id = this.ration();
    this.say(id ? this.use(id).text : "Sem comida nem poção.");
  }

  private applyArm() {
    this.arm = this.works.arm();
    this.hero.arm(this.arm?.color ?? null, this.arm?.glow);
    this.hero.armor(this.save.gear.kit);
  }

  private gainXp(n: number) {
    this.player.xp += n;
    while (this.player.xp >= xpNeed(this.player.level)) {
      this.player.xp -= xpNeed(this.player.level);
      this.player.level += 1;
      this.recomputeMax(true);
      this.audio.level();
      this.player.cheerT = 0;
      this.vfx.pillar(this.player.x, this.player.y, this.player.z, 0.9, 0xffe08a, 6, 1);
      this.say(`Nível ${this.player.level}`);
    }
  }

  reborn(soul: Soul) {
    if (isDeveloper(this.save.soul) || isDeveloper(soul)) return;
    this.debut = "";
    this.horde.clearPopulation();
    this.resetConstruction();
    this.build = false;
    this.save.soul = soul;
    this.works.reconcileLoadout();
    this.save.level = 1;
    this.save.xp = 0;
    this.player.level = 1;
    this.player.xp = 0;
    this.player.dead = false;
    this.player.skillCd.fill(0);
    this.recomputeMax(true);
    this.combat.adopt();
    this.putPlayer(SPAWN_X, SPAWN_Z);
    this.player.yaw = 0;
    this.say("Uma alma nova. O mundo não esqueceu.");
    this.holdTool(null);
    this.swapHero();
    this.applyArm();
    this.pushHud(true);
    this.persist();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.cancelWheelClick();
    this.opening?.();
    this.opening = undefined;
    this.renderer.setAnimationLoop(null);
    this.timer.disconnect();
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    window.removeEventListener("pagehide", this.onLeave);
    document.removeEventListener("visibilitychange", this.onHidden);
    this.canvas.removeEventListener("lostpointercapture", this.onLostCapture);
    this.onCraft = null;
    this.onBag = undefined;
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
    this.chorusView?.dispose();
    this.onDisconnect = this.onIntrusion = undefined;
    this.puppetView?.dispose();
    this.overhead?.dispose();
    this.watch?.dispose();
    this.ruinsFX?.dispose();
    if (OWNER_EDITION && window.__controlsTest?.getYaw === this.boundYaw) delete window.__controlsTest;
    this.buildSight = null;
    this.faceMarker.dispose();
    this.ghost.geometry.dispose();
    this.ghost.material.dispose();
    this.ghostEdges.dispose();
    this.blockOutline.geometry.dispose();
    this.blockOutline.material.dispose();
    this.groundView.dispose();
    this.works.dispose();
    this.depths.dispose();
    this.fields.dispose();
    this.pool.dispose();
    this.flow.dispose();
    this.lava.dispose();
    this.crack.dispose();
    this.portals.dispose();
    this.audio.falls(0);
    this.audio.menu();
    this.travelers.dispose();
    this.cityTrim.dispose();
    this.biomeDetails.dispose();
    this.terrain.dispose();
    this.airGun?.dispose();
    this.spaceView?.dispose();
    this.flightSky?.dispose();
    this.lakeView?.dispose();
    this.rainView.dispose();
    this.dragonView?.dispose();
    this.stormFX?.dispose();
    this.skyRays?.dispose();
    this.air.dispose();
    this.bursts.dispose();
    this.horde.dispose();
    this.combat.dispose();
    this.vfx.dispose();
    this.spectacle.dispose();
    this.screen.dispose();
    this.rehearsal.dispose();
    this.hero.dispose();
    for (const ping of this.pings) ping.remove();
    for (const f of this.floaters) f.el.remove();
    if(this.monochrome)this.canvas.style.filter="";
    this.renderer.dispose();
    // O outro motor já está abrindo: a placa de vídeo do celular não aguenta os dois.
    if (this.crossed) this.renderer.forceContextLoss();
    this.persist();
  }

  private boundYaw = () => this.player.yaw;

  private swapHero() {
    this.hero.dispose();
    this.hero = new Hero(this.save.soul);
    this.scene.add(this.hero.group);
    this.player.visual = 1.08 * this.hero.height;
    this.trail.length = 0;
  }

  private recomputeMax(fill: boolean) {
    const { race, cls } = this.save.soul;
    this.player.maxHp = Math.round((118 + (this.player.level - 1) * 16) * raceById(race).hp * classById(cls).hp);
    if (fill) this.player.hp = this.player.maxHp;
  }

  private resize() {
    const parent = this.canvas.parentElement ?? this.canvas;
    const w = parent.clientWidth || 1;
    const h = parent.clientHeight || 1;
    const same = this.viewW === w && this.viewH === h;
    this.viewW = w;
    this.viewH = h;
    this.pausedDraw = 0;
    const ratio = sceneDensity(this.tier, this.prefs.quality, window.devicePixelRatio || 1,
      w, h, this.pace.load.scale, this.touch);
    const effective = this.frameBudget.density(ratio, w, h, window.devicePixelRatio || 1);
    if (!same || this.lastDensity !== effective) {
      this.renderer.setDrawingBufferSize(w, h, effective);
      this.lastDensity = effective;
    }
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
    // Keep updating the wall clock, but never accumulate a combat step while
    // the renderer belongs to the entrance (including asset loading).
    if (this.opening) return;
    if (this.debut && !this.paused && !this.veiled) {
      this.beginOpening();
      if (this.opening) return;
    }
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
        if (this.debut) {
          this.beginOpening();
          if (this.opening) return;
        }
      }
    }
    if (this.veiled) return;
    // Em menus, só atualizar o fundo para refletir alterações de equipamento
    // e trechos recém-carregados. A interface continua na cadência do navegador.
    if (this.paused) {
      this.pausedDraw -= delta;
      if (this.pausedDraw > 0) return;
      this.pausedDraw = 0.25;
    } else this.pausedDraw = 0;
    this.renderWorld(this.paused ? 0 : delta);
  }

  /** Resolução e alcance seguem o que o aparelho aguenta, para baixo e para cima. */
  private tuneQuality(delta: number) {
    if (this.paused || this.veiled || document.hidden) {
      this.pace.hush();
      this.frameBudget.pause();
      return;
    }
    if (this.frameBudget.sample(delta)) this.resize();
    this.fps = this.frameBudget.measure(delta,this.fps);
    if (this.prefs.quality !== "auto" || !this.pace.feed(delta)) return;
    this.prefs.rung = this.pace.rung;
    savePrefs(this.prefs);
    // Se mudou apenas a resolução, não replanejar terreno, texturas e sombras.
    if (this.pace.load.tier === this.tier) this.resize();
    else this.retune();
  }

  /** Aplica a qualidade escolhida no menu ou a que o aparelho aguentou. */
  retune() {
    const next = this.prefs.quality === "auto" ? this.pace.load.tier : tierOf(this.prefs.quality);
    if (next !== this.tier) {
      this.tier = next;
    }
    this.dress();
    this.pace.hush();
    this.resize();
  }

  private dress() {
    const t = TIERS[this.tier];
    const ultra = this.prefs.quality === "ultra";
    this.frameBudget.configure(this.prefs.quality, this.prefs.fluid, this.touch, this.noGpu);
    this.terrain.setDetail(t.detail, t.rich, t.carved, ultra);
    this.horde.fx.boss.rich = t.rich;
    this.spectacle.density = [1, 0.7, 0.45, 0.28][this.tier] ?? 1;
    this.screen.bloom = this.tier < 2;
    this.renderer.shadowMap.enabled = this.air.sun.castShadow = t.shadow > 0;
    // Mesmo sem a passagem de sombra, o céu e a posição do sol precisam de escala finita.
    const requested = Math.min(ultra ? 4096 : t.shadow || 512, this.renderer.capabilities.maxTextureSize);
    this.air.setShadow(this.frameBudget.shadowSize(requested));
  }

  private putPlayer(x: number, z: number, savedY?: number) {
    this.foldWings();
    this.resetIntent();
    const p = this.player;
    p.x = p.ox = x;
    p.z = p.oz = z;
    p.y = this.world.standY(x, z) ?? this.world.floorY(x, z, MAX_Y - 1);
    // Ao retomar, preserve galerias, túneis e construções elevadas. Nunca
    // carregue o jogador dentro de rocha recém-gerada ou sob o último nível.
    if(savedY!==undefined && Number.isFinite(savedY) && savedY>=MIN_Y && savedY<MAX_Y){
      const floor=this.world.floorY(x,z,savedY+.03,true);
      const ix=Math.floor(x),iz=Math.floor(z);
      if(floor>=MIN_Y && savedY-floor<=4 && !this.world.solid(ix,floor,iz) && !this.world.solid(ix,floor+1,iz))p.y=floor;
    }
    if(p.y<MIN_Y) {
      p.x=p.ox=x=SPAWN_X;
      p.z=p.oz=z=SPAWN_Z;
      p.y=SPAWN_Y;
    }
    // Lugar com água: aparece boiando, não no fundo.
    const surface = this.world.waterSurface(x, p.y, z);
    if (surface !== null && !this.world.solid(Math.floor(x), Math.floor(surface + 0.45), Math.floor(z)))
      p.y = Math.max(p.y, surface - 1.36 * p.visual / 1.08);
    p.oy = p.y;
    p.vy = 0;
    p.lift = 0;
    p.rollT = 0;
    p.poseT = 0;
    p.striking = false;
    p.lunge = 0;
    p.dashT = p.leapT = 0;
    p.pushX = p.pushZ = 0;
    p.stamina = this.combat.stamMax;
    p.stamWait = p.rollCd = p.comboT = 0;
    this.defense = new Defense();
    this.guardHeld = this.guardTap = false;
    this.swing = undefined;
    this.noteUntil = this.lowBreath = 0;
    this.sprinting = this.winded = false;
    this.runT = 0;
    this.precision = 0;
    this.strength = 1;
    this.toil = null;
    this.chargeStart = null;
    p.hurtHeight = 1.8;
    p.airDodge = false;
    this.swim.reset();
    this.moltenDepth = this.burning = this.heatWait = this.sparkWait = 0;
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
    if (!this.probe) for (const k of this.pressed) this.down.add(k);
    this.pressed.clear();
  }

  private edge(code: string) {
    return this.down.has(code) && !this.prev.has(code);
  }

  private held(code: string) {
    return this.down.has(code);
  }

  private numberKeys() {
    for (let i = 0; i < (this.build ? SLOT_COUNT : 4); i++) {
      if (!this.edge(`Digit${i + 1}`) && !this.edge(`Numpad${i + 1}`)) continue;
      if (this.build) {
        const id = this.buildBar().visible[i];
        if (id >= 0) this.selectBlock(id);
        else this.onBag?.();
      } else this.requestSkill(i);
    }
  }

  private step(dt: number) {
    if (this.kicked || (this.turning > 0 && this.turnOver(dt))) return;
    this.t += dt;
    if (!this.below) this.residents.advance(dt, this.player);
    this.player.ox = this.player.x;
    this.player.oy = this.player.y + this.player.lift;
    this.player.oz = this.player.z;
    this.collectInput();
    if (this.camFree > 0) this.camFree = Math.max(0, this.camFree - dt);
    if (this.held("KeyQ")) {
      this.camYaw += 1.7 * dt;
      this.camFree = 0.35;
    }
    if (this.held("KeyY")) {
      this.camYaw -= 1.7 * dt;
      this.camFree = 0.35;
    }
    if ((this.edge("KeyB") || this.req.build) && !this.player.dead) {
      this.setBuild(!this.build);
      if (this.below) this.say("Nada do que você ergue aqui fica de pé.");
      else if (!this.build && (this.swing || this.defense.stun || this.player.rollT)) this.say("Espere o fim do movimento.");
      else if (!this.build) this.say("Combate");
      else if (!this.mouseControls) this.say("Arraste para mirar. Use os botões à direita.");
      this.pushHud(true);
    }
    if (this.build && this.edge("KeyF")) this.toggleBuildView();
    else if (this.edge("KeyF") && this.probe) this.req.attack = true;
    if (this.build && this.edge("PageUp")) this.cycleBlocks(-1, true);
    if (this.build && this.edge("PageDown")) this.cycleBlocks(1, true);
    this.numberKeys();
    if (!this.flying && (this.edge("Space") || (this.build && this.player.grounded && !this.swim.afloat && (this.held("Space") || this.holdJump)))) this.req.jump = true;
    if (!this.build && !this.flying && (this.edge("ShiftLeft") || this.edge("ShiftRight"))) this.req.dodge = true;
    if (this.build && this.edge("KeyL")) this.selectBlock(LAVA_BLOCK);
    if (this.build && this.edge("KeyU")) this.selectBlock(WATER_BLOCK);
    if (this.edge("KeyX") && (!this.flying || this.build)) this.req.brk = true;
    if (this.edge("KeyG")) this.req.place = true;
    if (this.edge("KeyJ")) this.reactEclipse();
    if (!this.build && this.edge("KeyR")) this.req.lock = true;
    if (this.edge("KeyZ")) this.snack();
    if (this.req.lock) this.toggleLock();
    this.keepLock(dt);
    // Movimento lento do mouse não acumula até virar troca de alvo.
    if (this.mouseHeld || this.mouseFree) this.swipe *= Math.exp(-dt * 5);
    // Cursor solto encostado na borda continua girando.
    if (this.mouseEdge !== 0 && this.lock < 0) this.owedYaw -= this.mouseEdge * 2.4 * this.prefs.look * dt;

    if (!this.build && (this.holdWork || this.holdMain || this.held("KeyF")) && this.player.poseT <= 0 && (this.flying || this.eclipse?.active || this.combat?.ults?.form==="pistoleiro" || this.workInView())) this.req.attack = true;

    if (this.build && this.edge("KeyT") && !this.works.mine()) this.claimHere();

    const p = this.player;
    for (let i = 0; i < 4; i++) p.skillCd[i] = Math.max(0, p.skillCd[i] - dt);
    this.drinkCd = Math.max(0, this.drinkCd - dt);
    this.works.step(dt, !p.dead && !this.build && !this.foeNear(), this.camYaw);
    p.attackCd = Math.max(0, p.attackCd - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.hurt = Math.max(0, p.hurt - dt);
    p.lift *= Math.exp(-dt * 13);
    this.defense.tick(dt);
    p.stamWait = Math.max(0, p.stamWait - dt);
    p.rollCd = Math.max(0, p.rollCd - dt);
    p.comboT = Math.max(0, p.comboT - dt);
    if (p.poseT > 0) {
      p.poseT += dt / Math.max(0.16, p.poseDur);
      if (this.toil && p.poseT >= STRIKE_AT) this.landWork();
      if (this.swing && !p.dead) {
        if (p.striking && p.poseT >= STRIKE_AT) this.landStrike();
        else if (swingPhase(p.poseT) === "golpe") this.swing.repeat?.();
        if (this.defense.braced && p.poseT >= .60) this.stagger(false);
      }
      if (p.poseT >= 1) {
        p.poseT = p.lunge = 0;
        this.swing = undefined;
      }
    }
    p.flipT = Math.max(0, p.flipT - dt);
    p.painT += dt;
    p.landT += dt;
    p.riseT += dt;
    p.cheerT += dt;
    p.idleT = this.planar < 0.2 && p.grounded && p.poseT <= 0 && p.rollT <= 0 && !p.dead ? p.idleT + dt : 0;
    p.grow += (this.combat.grow - p.grow) * Math.min(1, dt * 6);
    p.visual = 1.08 * this.hero.height * p.grow;
    if (this.toastT > 0) this.toastT -= dt;

    if (p.dead) {
      if (this.flying) this.foldWings();
      this.resetConstruction();
      p.deadT -= dt;
      this.planar = 0;
      if (p.deadT <= 0) this.respawn();
    } else {
      this.works.tickKit(dt);
      this.updateGuard();
      this.takeWish();
      this.movePlayer(dt);
      p.hurtHeight = p.rollT > 0 && !p.rollBack && !p.airDodge && !p.rollSoft &&
        (1 - p.rollT/p.rollDur) >= .17 && (1 - p.rollT/p.rollDur) < .70 ? .76 : 1.8;
      this.recoverBreath(dt);
      this.heatContact(dt);
      if (this.build) this.stepConstruction(dt);
      if (this.works.stepDrops(dt)) this.audio.loot();
      this.stepRift(dt);
      this.combat.sweep(dt);
    }

    this.combat.step(dt);
    this.horde.step(dt);
    if (isSparring(this.save) && !p.dead && (!this.partner?.alive || Math.hypot(p.x-PIT.x,p.z-PIT.z)>15)) {
      if (!this.nextRoundAt) this.nextRoundAt = this.t + (this.partner?.alive ? .05 : 2.1);
      if (this.t >= this.nextRoundAt) this.resetSparring();
    }
    if (this.below) {
      this.stepUnder(dt);
      if (this.kicked) return;
    }
    else {
      this.scorchMobs(dt);
      if (this.world.useBoreal) this.stepEclipse(dt);
      const pursuing = this.tempest.hunting;
      this.tempest.step(dt, this.air.day, this.air.hour, {
        x:p.x, y:p.y, z:p.z, yaw:this.camYaw, flying:this.flying, dead:p.dead,
        blocked:!!this.voyage || !!this.horde.hunts.active || !!this.pendingReturn || !!this.eclipse?.active,
      });
      if (this.tempest.hunting && !pursuing) {
        this.debut = "tempest";
        this.lock=-1;
        this.chargeStart=null;
        if(this.build) this.setBuild(false);
      }
    }
    if(this.voyage && !p.dead) this.encounter?.step(dt,this.voyage,heading(this.camYaw,this.camPitch,this.skyAim));
    this.stepAirGun(dt);
    const tick = sulfurTick(this.t, dt);
    if (tick !== null && !this.below && !p.dead && !this.pendingReturn && !this.horde.hunts.active) {
      sulfurPass(tick, this.world, p, this.mobs, {
        bursts: this.bursts,
        blocked: (x, y, z) => this.works.landAt(x, z) || !!this.flow.look(x, y, z) || !!this.lava.look(x, y, z),
        sound: (phase) => {
          if (phase === "erupcao") this.audio.breath(1.3);
          else if (phase === "aviso") this.audio.blink();
          else this.audio.block(MATTER[M.ASH], 0.1);
        },
        warn: () => this.say("Gêiser de enxofre · afaste-se da fumaça amarela"),
        inhale: (mob, lift) => {
          if (!mob) {
            if (p.invuln > 0 || this.rollSafe() || this.calmAt(p)) return;
            if (lift > 0) {
              p.grounded = false;
              p.vy = Math.max(p.vy, Math.sqrt(2 * 27 * lift));
            }
          }
          this.horde.inhale(mob, lift);
        },
      });
    }
    // A luta com um boss já começa com a câmera presa nele; o botão da trava solta.
    const rival = this.horde.rival()?.id ?? -1;
    if (rival !== this.rival) {
      this.rival = rival;
      if (rival >= 0) {
        const boss = this.horde.rival();
        if (boss?.boss && !this.horde.hunts.active) this.debut = boss.kind;
        this.lock = rival;
        this.hidden = 0;
      }
    }
    this.updateBolts(dt);
    const hunt = this.horde.hunts.active;
    if (hunt && !p.dead && this.pendingReturn) this.leaveHunt();
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 1.1;
      if (!isSparring(this.save) && !p.dead && p.y < MAX_Y && this.horde.wildCount() < capacity(p.level)) this.horde.spawnWild();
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

    this.mapT -= dt;
    this.hudT += dt;
    this.saveT += dt;
    if (this.hudT >= (this.eclipse?.reaction(p) || this.swing || this.defense.guard || p.rollT > 0 || this.lock >= 0 ? 1 / 30 : 0.1)) {
      this.hudT = 0;
      this.pushHud(false);
      if (this.mapT <= 0 && (!this.build || this.mouseControls)) {
        this.drawMinimap();
        this.mapT = this.tier === 3 ? 0.24 : 0;
      }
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
    if (this.defense?.stun > 0) {
      this.wish = this.chargeStart = this.dodgeAim = null;
      this.charged = false;
      return;
    }
    if (this.flying && !this.mountedAttack) {
      this.wish = this.dodgeAim = null;
      this.charged = false;
      return;
    }
    const until = this.t + BUFFER;
    if (this.req.attack) this.wish = { kind: "attack", charged: this.charged, until, skill: 0, aim: null };
    this.charged = false;
    if (this.req.skill >= 0) this.wish = { kind: "skill", until, skill: this.req.skill, aim: null };
    if (!this.flying && this.req.jump) this.wish = { kind: "jump", until, skill: 0, aim: null };
    if (!this.flying && this.req.dodge) this.wish = { kind: "dodge", until: this.t + 0.12, skill: 0, aim: this.dodgeAim ?? this.readStick() };
    this.dodgeAim = null;
    const w = this.wish;
    if (!w) return;
    if (this.t > w.until) {
      this.wish = null;
      return;
    }
    let done = false;
    if (w.kind === "attack") done = this.basicAttack(w.charged);
    else if (w.kind === "skill") done = this.cast(w.skill);
    else if (w.kind === "dodge") {
      done = this.startRoll(w.aim);
      if (done) this.rolledAt = this.t;
    }
    else done = this.jump();
    if (done) this.wish = null;
  }

  private jump(): boolean {
    const p = this.player;
    if (p.dashT > 0 || p.rollT > 0 || this.swing || this.defense?.stun > 0) return false;
    if (this.swim.afloat) {
      this.leapWet = true;
      return true;
    }
    if (this.moltenDepth > 0.35 && p.vy <= 0) {
      p.vy = 6;
      p.grounded = false;
      this.audio.jump();
      return true;
    }
    if (p.air > 0.1 || p.vy > 0) {
      // Aviano: um segundo impulso no ar.
      if (!this.combat.flies || p.flips > 0 || p.air < 0.12) return false;
      if (!this.build && !this.payJump()) return false;
      this.audio.jump();
      p.flips = 1;
      p.vy = 7.6;
      p.flipT = 0.5;
      this.bursts.emit(p.x, p.y + 0.4, p.z, { n: 14, color: 0xf4f0e6, size: 0.2, speed: 1.6, up: -0.4, life: 0.7, spread: 0.5 });
      return true;
    }
    if (!this.build && !this.payJump()) return false;
    this.audio.jump();
    p.vy = this.combat.jumpV;
    p.grounded = false;
    p.air = 1;
    return true;
  }

  /** Pediu para saltar de dentro d'água. */
  private leapWet = false;

  /** Um passo na água. Devolve false quando quem manda é o chão. */
  private paddle(dt: number, inp: { x: number; y: number; len: number }, pace: number): boolean {
    const p = this.player;
    const s = this.swim;
    if (p.rollT > 0 || p.dashT > 0 || p.leapT > 0) return false;
    const to = this.toWorld(inp.x, inp.y);
    const n = Math.hypot(to.x, to.z) || 1;
    const leap = this.leapWet;
    this.leapWet = false;
    const wet = s.step(dt, {
      x: to.x / n,
      z: to.z / n,
      push: inp.len,
      up: this.held("Space") || this.holdJump,
      down: this.held("KeyC") || (!this.mouseControls && this.holdRun),
      leap,
      pitch: this.eclipse?.locked ? 0 : this.camPitch,
      updraft: this.eclipse?.updraft,
      speed: pace,
      fast: this.sprinting || (!this.mouseControls && inp.len > 0.92),
    });
    if (!wet) return false;
    const foe = s.mode === "boia" ? this.lockMob() : null;
    if ((foe || inp.len > 0.1) && s.mode !== "subida" && p.poseT <= 0) {
      const want = foe ? Math.atan2(p.x - foe.x, p.z - foe.z) : Math.atan2(-to.x, -to.z);
      const diff = wrapAngle(want - p.yaw);
      const most = (5 + Math.abs(diff) * 3) * dt;
      p.yaw += Math.max(-most, Math.min(most, diff));
    }
    p.lunge = 0;
    p.flips = 0;
    p.airDodge = false;
    p.landT = 9;
    this.velX = this.velZ = 0;
    return true;
  }

  private splash(x: number, z: number, power: number) {
    const y = this.swim.surface + 0.05;
    if (Math.abs(this.swim.surface - SURFACE) < 0.01) this.pool.ripple(x, z, power);
    if (power < 0.5) {
      this.bursts.emit(x, y, z, { n: 2, color: FOAM, size: 0.1, speed: 0.7, up: 1.1, life: 0.4, spread: 0.3, fall: 6 });
      return;
    }
    // Coroa larga e um jato no meio.
    this.bursts.emit(x, y, z, { n: Math.round(14 + power * 16), color: FOAM, size: 0.16 + power * 0.06, speed: 1.6 + power * 1.5, up: 1.8 + power * 1.9, life: 0.75, spread: 0.45, fall: 10 });
    this.bursts.emit(x, y, z, { n: Math.round(5 + power * 6), color: 0xffffff, size: 0.22, speed: 0.5, up: 3 + power * 2, life: 0.7, spread: 0.2, fall: 10 });
    this.audio.splash(power);
  }

  private bubbles(n: number) {
    const p = this.player;
    const fx = -Math.sin(p.yaw) * 0.6;
    const fz = -Math.cos(p.yaw) * 0.6;
    this.bursts.emit(p.x + fx, p.y + 0.9 * p.visual, p.z + fz, { n, color: 0xbfeaf2, size: n > 4 ? 0.13 : 0.09, speed: n > 4 ? 0.9 : 0.25, up: 1.5, life: 0.9, spread: n > 4 ? 0.6 : 0.2 });
  }

  private movePlayer(dt: number) {
    const p = this.player;
    const race = raceById(this.save.soul.race);
    const inp = this.readStick();
    const ox = p.x;
    const oz = p.z;
    const oldYaw = p.yaw;
    if (!this.defense?.stun && !this.defense?.guard) this.readWings(dt);
    this.updateSprint(dt, inp.len);
    const foe = this.sprinting ? null : this.lockMob();
    const dragon = this.flying && this.tempest?.locked ? this.tempest.head : undefined;
    const target = dragon ?? foe;
    if (this.flying) {
      const axis = this.verticalInput();
      const up = axis > 0 || (!axis && (this.held("Space") || this.holdJump));
      const down = axis < 0 || (!axis && (this.held("ShiftLeft") || this.held("ShiftRight")));
      if(p.y>=ENTRY_Y && !this.voyage && !this.swim.afloat && !target) this.enterSpace();
      if(this.voyage && (dragon || this.tempest?.hunting)) this.leaveSpace();
      if(this.voyage && !this.swim.afloat) {
        this.flySpace(dt,inp,axis,up,down);
        return;
      }
      const pitch = inp.y > .1 && this.orbitManual && !this.req.attack ? this.camPitch : 0;
      this.flight!.steer(dt, inp.len, pitch, up, down, this.build, p.y, !!target, !this.canFly);
    }
    const swimPace = RUN_SPEED * race.spd * this.combat.speed * this.horde.drag() * (p.poseT > 0 && !this.eclipse?.active ? 0.6 : 1);
    if (this.paddle(dt, inp, swimPace)) {
      if (this.flying || this.wingTime) this.foldWings();
      this.planar = Math.hypot(p.x - ox, p.z - oz) / dt;
      this.turn = 0;
      this.strafe = 0;
      return;
    }
    if (p.rollT > 0) {
      const def = this.roll ?? ROLL;
      const before = 1 - p.rollT / p.rollDur;
      p.rollT = Math.max(0, p.rollT - dt);
      const u = 1 - p.rollT / p.rollDur;
      const go = (rollTravel(u) - rollTravel(before)) * def.dist * this.combat.rollFar;
      this.slide(p, p.rollX * go, p.rollZ * go, HERO_R);
      if (!p.rollBack && before < 0.3 && u >= 0.3) this.dust(9);
      // Já de pé e com o manche apontado: sai andando sem esperar o fim.
      // Mesmo andando, é preciso terminar de se levantar.
      const carry = p.rollBack ? 0 : inp.len > 0.3 ? 4.2 : 1.6;
      this.velX = p.rollX * carry;
      this.velZ = p.rollZ * carry;
    } else if (p.dashT > 0) {
      p.dashT -= dt;
      this.velX = p.dashX * p.dashV;
      this.velZ = p.dashZ * p.dashV;
      this.slide(p, this.velX * dt, this.velZ * dt, HERO_R);
      if (p.dashT <= 0) {
        this.velX *= 0.2;
        this.velZ *= 0.2;
      }
    } else if (p.leapT > 0) {
      p.leapT = p.grounded && p.vy <= 0 ? 0 : p.leapT - dt;
      this.velX = p.leapX;
      this.velZ = p.leapZ;
      this.slide(p, p.leapX * dt, p.leapZ * dt, HERO_R);
      if (p.leapT <= 0) this.velX = this.velZ = 0;
    } else {
      const dir = this.toWorld(inp.x, inp.y);
      if (target) {
        // Andar de lado contorna o alvo em vez de escapar pela tangente.
        const gx = target.x - p.x;
        const gz = target.z - p.z;
        const gap = Math.hypot(gx, gz);
        if (gap > 1.2) {
          const reach = dragon ? 6 : 1.45;
          const radial = this.flying && inp.y > 0 ? inp.y * THREE.MathUtils.smoothstep(gap, reach, reach + 4) : inp.y;
          dir.x = (gx * radial - gz * inp.x) / gap;
          dir.z = (gz * radial + gx * inp.x) / gap;
        } else if (this.flying && inp.y > 0) {
          Object.assign(dir, this.toWorld(inp.x, 0));
        }
      }
      // Manche até a metade anda; cheio corre.
      const pace = inp.len === 0 ? 0 : inp.len < 0.55 ? 0.36 : 0.36 + ((inp.len - 0.55) / 0.45) * 0.64;
      const ground = p.grounded ? this.world.cell(Math.floor(p.x), Math.floor(p.y - 0.05), Math.floor(p.z)) : M.AIR;
      const floor = footing(ground);
      let max = (floorPower(ground)==="passo" ? 1.18 : 1) * floor.speed * RUN_SPEED * race.spd * this.combat.speed * (1 - Math.min(0.45, this.swim.sub * 0.4)) * this.horde.drag();
      if (this.flying) max = this.flight!.horizontal;
      else if (this.steadyStep()) max *= .32;
      else if (this.sprinting) max *= SPRINT;
      // Travado no alvo, recuar e andar de lado é mais lento que avançar.
      else if (target) max *= 0.74 + Math.max(0, inp.y) * 0.2 - Math.max(0, -inp.y) * 0.12;
      if (p.poseT > 0 && !this.tempest?.hunting && !this.eclipse?.active) max *= p.poseT < CANCEL_AT || this.combat.casting ? this.moving : 0.55;
      if (this.moltenDepth > 0 && !this.flying) max *= 1 - Math.min(0.68, this.moltenDepth * 0.66);
      if (this.defense?.stun > 0 && !this.flying) max = 0;
      else if (this.defense?.guard) max *= .46;
      else if (p.hurt > 0.1) max *= 0.45;
      const n = this.flying && target ? (inp.len || 1) : Math.hypot(dir.x, dir.z) || 1;
      const tx = (dir.x / n) * max * pace;
      const tz = (dir.z / n) * max * pace;
      // Peso: arranca em ~0,15 s, freia um pouco mais rápido, no ar quase não vira.
      const momentum = Math.hypot(this.velX, this.velZ);
      const airRate = momentum > max || !pace ? Math.max(180, momentum * 19) : 84 + momentum * 4;
      const rate = (this.flying ? airRate : !p.grounded ? 9 : (pace > 0 ? 34 : 42) * floor.traction) * dt;
      const dvx = tx - this.velX;
      const dvz = tz - this.velZ;
      const dv = Math.hypot(dvx, dvz);
      const f = dv > rate ? rate / dv : 1;
      this.velX += dvx * f;
      this.velZ += dvz * f;
      if (this.flying) {
        // O limite é do vetor inteiro, inclusive quando se muda de eixo na reentrada.
        const air = this.flight!;
        if (air.vertical>0 && !target && (this.verticalInput()>0 || this.held("Space") || this.holdJump)) this.skirtSkyIslands();
        const cap = air.limit * Math.min(1, air.horizontal / (Math.hypot(air.horizontal * pace, air.vertical) || 1));
        const ratio = Math.min(1, cap / (Math.hypot(this.velX, this.velZ) || 1));
        this.velX *= ratio;
        this.velZ *= ratio;
        p.lunge = 0;
      }
      // Em rajada livre, a boca da arma acompanha a mira entre os tiros,
      // mesmo se o piloto recuar ou se mover para os lados.
      const firing = this.flying && !this.build && this.req.attack;
      if (!this.defense?.stun && (target || this.defense?.guard || (inp.len > 0 && !firing)) && (p.poseT <= 0 || p.poseT > CANCEL_AT)) {
        const wishYaw = target ? Math.atan2(p.x - target.x, p.z - target.z) : this.defense?.guard ? this.camYaw : Math.atan2(-dir.x, -dir.z);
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
      // Se soltar a direção e o passo seguro juntos, freie ainda sobre o apoio.
      // Novo movimento, salto ou empurrão continua livre para atravessar a borda.
      this.brakeAtEdge = p.grounded && this.build && (this.steadyStep() ||
        (this.brakeAtEdge && !inp.len && (mx !== 0 || mz !== 0)));
      if (this.brakeAtEdge) {
        const y = Math.floor(p.y - .05);
        const safe = carefulStep(p.x, p.z, mx, mz, (x, z) => this.world.solid(Math.floor(x), y, Math.floor(z)));
        if (safe.dx !== mx) this.velX = 0;
        if (safe.dz !== mz) this.velZ = 0;
        mx = safe.dx;
        mz = safe.dz;
      }
      this.slide(p, mx, mz, HERO_R);
      // Correr de lado faz a câmera acompanhar a curva, de leve.
      if (!this.flying && !this.build && this.prefs.follow && !target && this.camFree <= 0 && !this.dragging && p.poseT <= 0) this.camYaw -= inp.x * 0.5 * dt * pace;
      if (!this.swing && p.poseT > 0.82 && inp.len > 0.3 && !this.combat.casting) p.poseT = 0;
    }
    if (Math.abs(p.pushX) + Math.abs(p.pushZ) > 0.05) {
      this.slide(p, p.pushX * dt, p.pushZ * dt, HERO_R);
      const drag = Math.exp(-dt * 9);
      p.pushX *= drag;
      p.pushZ *= drag;
    }
    // A correnteza empurra quem está nela.
    const current = this.swim.current();
    if (current && p.rollT <= 0) this.slide(p, current.dx * 1.3 * dt, current.dz * 1.3 * dt, HERO_R);
    if (this.moltenDepth > 0 && !this.flying) {
      const stream = this.lava.look(p.x,p.y,p.z);
      if (stream) this.slide(p,stream.dx * dt * 0.65,stream.dz * dt * 0.65,HERO_R);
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
      if (this.planar > 0.55 && old !== p.phase && !p.dead && p.grounded && p.rollT <= 0) {
        const fx = Math.floor(p.x), fy = Math.floor(p.y), fz = Math.floor(p.z);
        this.audio.step(current || this.swim.immersed(p.x, p.y, p.z)
          ? "agua" : MATTER[this.world.cell(fx, fy - 1, fz)] ?? "terra", this.sprinting);
      }
      if (this.planar > 3.5 && old !== p.phase) this.dust(1);
    }

    if (this.flying) {
      this.flyVertical(dt);
      return;
    }
    const step = this.world.floorY(p.x, p.z, p.y + 1.05, true);
    if (step > p.y && step <= p.y + 1.05 && p.vy <= 0) {
      p.lift -= step - p.y;
      p.y = step;
      p.vy = 0;
    }
    const was = p.grounded;
    const drop = p.vy;
    p.vy = Math.max(-26, p.vy - 27 * dt);
    if (this.gliding && p.y>=MIN_Y) p.vy = Math.max(p.vy, -2.6);
    // A queda d'água segura o corpo, e pular dentro dela faz subir.
    if (this.moltenDepth > 0.12) {
      const up = this.held("Space") || this.holdJump;
      p.vy = Math.max(p.vy, up ? 3.3 : -2.15);
    }
    if (current?.fall) p.vy = this.held("Space") || this.holdJump ? 3.6 : Math.max(p.vy, -4.5);
    p.y += p.vy * dt;
    if (p.vy > 0 && this.world.solid(Math.floor(p.x), Math.floor(p.y + 1.85), Math.floor(p.z))) {
      p.y -= p.vy * dt;
      p.vy = 0;
    }
    const g = this.world.floorY(p.x, p.z, p.y + 0.5, true);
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
    if (p.grounded) {
      p.flips = 0;
      p.airDodge = false;
    }
    if (!was && p.grounded && drop < -7) {
      this.audio.land(MATTER[this.world.cell(Math.floor(p.x), Math.floor(p.y) - 1, Math.floor(p.z))] ?? "terra");
      p.lift -= 0.12;
      this.dust(8);
      // Tombo alto correndo vira rolamento; parado, é de joelhos.
      if (drop < -12 && inp.len > 0.4 && p.rollT <= 0 && !p.dead && !this.swing && !this.defense?.stun) this.tumble("aterrissa", this.velX, this.velZ);
      else if (drop < -12) p.landT = 0;
    }
    // O limiar é o avesso do mundo: quem cai por ele chega ao outro lado.
    if (lostInVoid(p.y)) this.cross(!this.below);
  }

  /** Segurar o botão de rolar com o manche apontado: dispara, gastando fôlego. */
  private updateSprint(dt: number, push: number) {
    const p = this.player;
    const held = !this.flying && !this.build && (this.holdRun || this.held("ShiftLeft") || this.held("ShiftRight"));
    if (!held) {
      this.runT = 0;
      this.winded = false;
    } else this.runT += dt;
    this.sprinting = held && !this.defense?.guard && !this.defense?.stun && !this.defense?.exhausted && !this.winded && this.runT > 0.25 && push > 0.5 && p.rollT <= 0 && p.dashT <= 0 && p.poseT <= 0 && p.stamina > 0;
    if (!this.sprinting) return;
    p.stamina = Math.max(0, p.stamina - SPRINT_COST * dt);
    p.stamWait = Math.max(p.stamWait, 0.35);
    // Zerou: só volta a disparar depois de soltar o botão.
    if (p.stamina <= 0) { this.winded = true; this.spend(0); }
  }

  private dust(n: number) {
    const p = this.player;
    if (this.swim.sub > 0.1 || this.moltenDepth > 0) return;
    const top = BIOMES.find((b) => b.id === this.world.biomeId(p.x, p.z))!.top;
    const c = new THREE.Color().setRGB(top[0] * 0.6 + 0.3, top[1] * 0.6 + 0.28, top[2] * 0.6 + 0.24, THREE.SRGBColorSpace);
    this.bursts.emit(p.x, p.y + 0.08, p.z, { n, color: c.getHex(), size: n > 3 ? 0.3 : 0.18, speed: n > 3 ? 1.7 : 0.6, up: 0.7, life: 0.5, spread: 0.3 });
  }

  private flightRoom(x:number, y:number, z:number) {
    if (!Number.isFinite(x+y+z) || Math.abs(x) >= LIMIT || Math.abs(z) >= LIMIT) return false;
    if (y >= MAX_Y) return true;
    for (let ix = Math.floor(x-HERO_R+.001); ix <= Math.floor(x+HERO_R-.001); ix++)
      for (let iz = Math.floor(z-HERO_R+.001); iz <= Math.floor(z+HERO_R-.001); iz++)
        for (let iy = Math.floor(y); iy <= Math.floor(y+1.85); iy++)
          if (this.world.solid(ix,iy,iz)) return false;
    return true;
  }

  /** Move um corpo de raio `r`, sobe degrau de 1 bloco e desliza em parede e tronco. */
  private slide(b: { x: number; y: number; z: number }, dx: number, dz: number, r: number) {
    const w = this.world;
    // O herói afunda e pisa no leito; as crias boiam.
    const sink = b === this.player;
    if (sink && this.flying) {
      // A caixa inteira desliza separadamente em cada eixo, sem cortar quinas.
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / .4));
      for (let i=0;i<steps;i++) {
        if (dx && this.flightRoom(b.x + dx/steps,b.y,b.z)) b.x += dx/steps;
        else if (dx) this.velX = 0;
        if (dz && this.flightRoom(b.x,b.y,b.z + dz/steps)) b.z += dz/steps;
        else if (dz) this.velZ = 0;
      }
      b.x = Math.min(LIMIT-9,Math.max(9-LIMIT,b.x));
      b.z = Math.min(LIMIT-9,Math.max(9-LIMIT,b.z));
      return;
    }
    const blocked = (x: number, z: number) => {
      const h = w.floorY(x, z, b.y + 1.05, sink);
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
    b.x = Math.min(LIMIT - 9, Math.max(9 - LIMIT, b.x));
    b.z = Math.min(LIMIT - 9, Math.max(9 - LIMIT, b.z));
  }

  private rollSafe() {
    const p = this.player;
    if (this.swim.mode === "arranco") return this.swim.u < 0.7;
    if (p.rollT <= 0 || p.rollSoft) return false;
    return safeRoll(this.roll, p.rollT);
  }

  private shadowStep(m:Mob) {
    const p=this.player;
    if(p.dead || this.build || this.flying || this.defense.stun || this.swim.afloat || !this.inSight(m))return;
    // Verifique o destino e o piso antes de saltar. Um alvo voador não arrasta o ninja para um precipício.
    const r=1.05+m.scale*.36;
    for(const offset of [0,1.25,-1.25,Math.PI]){
      const x=m.x+Math.sin(m.yaw+offset)*r,z=m.z+Math.cos(m.yaw+offset)*r;
      const y=this.world.floorY(x,z,p.y+2.15,true);
      if(!Number.isFinite(y)||Math.abs(y-p.y)>2.12||!this.flightRoom(x,y,z))continue;
      const ray=new THREE.Vector3(x-p.x,y-p.y,z-p.z),len=ray.length();
      if(len>.02&&traceBlock(new THREE.Vector3(p.x,p.y+1,p.z),ray.normalize(),0,len,
        (a,b,c)=>this.world.solid(a,b,c)))continue;
      p.x=x;p.y=y;p.z=z;p.vy=0;
      p.yaw=Math.atan2(x-m.x,z-m.z);
      p.invuln=Math.max(p.invuln,.16);
      if(!this.combat.casting&&!this.swing&&p.rollT<=0)this.playClip("slash",.29);
      return;
    }
  }

  private lastFlash=-1;
  private gunFlash() {
    const p=this.player;
    if(p.dead||this.t-this.lastFlash<.085||this.defense.stun||this.swim.afloat||this.build)return false;
    const x=p.x,z=p.z,fx=-Math.sin(this.camYaw),fz=-Math.cos(this.camYaw);
    for(let i=0;i<16;i++){
      const nx=p.x+fx*.34,nz=p.z+fz*.34;
      if(!this.flightRoom(nx,p.y,nz))break;
      const floor=this.world.floorY(nx,nz,p.y+.1,true);
      if(p.grounded&&(!Number.isFinite(floor)||Math.abs(p.y-floor)>.98))break;
      p.x=nx;p.z=nz;
    }
    if(Math.hypot(x-p.x,z-p.z)<.1)return true;
    this.lastFlash=this.t;
    p.invuln=Math.max(p.invuln,.13);
    this.vfx.bolt(new THREE.Vector3(x,p.y+1,z),new THREE.Vector3(p.x,p.y+1,p.z),0xad59ff,.27,.21);
    this.vfx.spark(p.x,p.y+1,p.z,0xbe8cff,1.4);
    return true;
  }

  /** Com direção, rola para lá. Sem direção, salta para trás. */
  private startRoll(aim: { x: number; y: number } | null): boolean {
    const p = this.player;
    if(this.combat?.ults?.form==="pistoleiro")return this.gunFlash();
    if (p.dead || p.rollT > 0 || p.rollCd > 0 || p.dashT > 0 || this.swing || this.defense.stun || this.defense.braced) return false;
    const aloft = p.air > 0.12;
    if (aloft && (p.airDodge || p.leapT > 0 || this.combat.casting)) return false;
    // Um dom pode ser cortado depois que a primeira parte já saiu; golpe comum, só no fim.
    if (!p.striking && p.poseT > 0.24 && p.poseT < CANCEL_AT) return false;
    this.chargeStart = null;
    const dir = aim ?? this.readStick();
    if (this.swim.afloat) return this.dart(dir);
    const still = Math.hypot(dir.x, dir.y) < 0.22;
    const gear = equipment(this.save.gear, this.combat.cls);
    const def = aloft ? AIR_DODGE : still ? BACKSTEP : gear.roll;
    if (!this.canSpend(def.cost * this.combat.rollCost)) return false;
    this.roll = def;
    this.defense.lower();
    p.rollBack = still && !aloft;
    const foe = this.lockMob();
    if (still && aloft) {
      p.rollX = -Math.sin(p.yaw);
      p.rollZ = -Math.cos(p.yaw);
    } else if (p.rollBack) {
      p.rollX = Math.sin(p.yaw);
      p.rollZ = Math.cos(p.yaw);
    } else {
      const to = this.toWorld(dir.x, dir.y);
      const n = Math.hypot(to.x, to.z) || 1;
      p.rollX = to.x / n;
      p.rollZ = to.z / n;
    }
    // Travado no alvo, esquivar de lado ou para trás não tira os olhos dele.
    const ahead = -p.rollX * Math.sin(p.yaw) - p.rollZ * Math.cos(p.yaw);
    const right = p.rollX * Math.cos(p.yaw) - p.rollZ * Math.sin(p.yaw);
    const move = dodgeMove({
      cls: this.combat.cls,
      aloft,
      still: p.rollBack,
      fast: this.sprinting || this.planar > RUN_SPEED * 1.15,
      ahead: foe ? ahead : 1,
      right: foe ? right : 0,
      n: p.rolls++,
    });
    p.rollClip = move.clip;
    p.rollLeft = move.left;
    p.rollSoft = false;
    if (move.turn && !p.rollBack) p.yaw = Math.atan2(-p.rollX, -p.rollZ);
    p.airDodge = aloft;
    if (aloft) p.vy = Math.max(p.vy, 3.2);
    p.rollDur = p.rollT = def.dur;
    p.rollCd = def.dur + 0.06;
    this.spend(def.cost * this.combat.rollCost);
    this.combat.cancel();
    this.combat.rolled();
    p.leapT = 0;
    this.toil = null;
    p.poseT = 0;
    p.striking = false;
    p.lunge = 0;
    this.trail.length = 0;
    this.audio.roll();
    this.dust(5);
    return true;
  }

  /** Esquiva dentro d'água: um arranco girando, para onde o manche aponta. */
  private dart(dir: { x: number; y: number }): boolean {
    const p = this.player;
    const to = this.toWorld(dir.x, dir.y);
    if (!this.canSpend(ROLL.cost * this.combat.rollCost * .8) || !this.swim.burst(to.x, to.z)) return false;
    p.rollCd = 0.7;
    if (Math.hypot(to.x, to.z) > 0.2) p.yaw = Math.atan2(-to.x, -to.z);
    this.spend(ROLL.cost * this.combat.rollCost * 0.8);
    this.combat.cancel();
    this.toil = null;
    p.poseT = 0;
    p.striking = false;
    this.trail.length = 0;
    return true;
  }

  /** Rolamento sem custo e sem instante intocável. */
  private tumble(clip: string, x: number, z: number) {
    const p = this.player;
    const n = Math.hypot(x, z) || 1;
    p.rollX = x / n;
    p.rollZ = z / n;
    p.yaw = Math.atan2(-p.rollX, -p.rollZ);
    p.rollBack = false;
    this.roll = ROLL;
    this.swing = undefined;
    this.defense.lower();
    p.striking = false;
    p.rollSoft = true;
    p.rollClip = clip;
    p.rollLeft = false;
    p.rollDur = p.rollT = ROLL.dur;
    p.rollCd = ROLL.dur + 0.06;
    this.audio.roll();
  }

  pressGuard(down: boolean) {
    if (down && !this.guardHeld && !this.build && !this.paused && !this.veiled) this.guardTap = true;
    this.guardHeld = down;
  }

  private updateGuard() {
    const p = this.player, d = this.defense;
    const press = this.guardTap || this.edge("KeyT");
    this.guardTap = false;
    const holding = this.guardHeld || this.held("KeyT");
    if (this.build || this.flying || this.swim.afloat || p.dead || !p.grounded || p.rollT ||
        p.dashT || p.leapT || p.poseT || this.combat.casting || this.combat.arts.busy || d.stun || d.exhausted ||
        (!press && !holding && (!d.guard || d.raised >= d.parry))) {
      d.lower();
      return;
    }
    const shield = equipment(this.save.gear, this.combat.cls).shield;
    const fee = d.raise(shield, press, p.stamina);
    if (fee) this.spend(fee);
  }

  private canSpend(cost: number) {
    if (!this.defense?.exhausted && this.player.stamina >= cost) return true;
    this.lowBreath = this.t + .55;
    return false;
  }

  private payJump() {
    if (!this.canSpend(10)) return false;
    this.spend(10);
    this.defense.lower();
    return true;
  }

  private recoverBreath(dt: number) {
    const p = this.player, d = this.defense;
    const max = this.combat.stamMax;
    if (d.exhausted && p.stamina >= max * .18) d.exhausted = false;
    if (p.stamina >= max || p.dead || p.stamWait > 0 || this.sprinting || p.rollT > 0 || d.stun ||
        this.swing || this.combat.casting || p.leapT > 0 || p.dashT > 0 ||
        this.swim.mode === "arranco" || this.chargeStart !== null) return;
    const factor = d.guard ? .24 : this.planar > .5 ? .78 : 1;
    p.stamina = Math.min(max, p.stamina + dt * this.combat.wind * factor * (this.underfoot() === "folego" ? 1.35 : 1));
    if (p.stamina >= max * .18) d.exhausted = false;
  }

  private stagger(broken: boolean) {
    const p = this.player;
    this.defense.stagger(broken);
    this.resetIntent();
    this.swing = undefined;
    this.toil = null;
    this.strength = 1;
    this.trail.length = 0;
    p.comboT = p.poseT = p.lunge = p.dashT = p.leapT = p.rollT = 0;
    p.striking = this.sprinting = false;
    this.combat.cancel();
    this.audio.stagger();
    this.floatAt(p.x,p.y + 2,p.z,broken ? "Guarda quebrada" : "Desequilíbrio","#ffb481");
  }

  private defend(hit: Impact, by: Mob | null, raw: number) {
    const d = this.defense, p = this.player;
    if (!d.guard || d.stun || d.exhausted || hit.kind === "area" || hit.kind === "tick" ||
        front(p.yaw, hit.dx, hit.dz) < .35) return;
    const shield = equipment(this.save.gear, this.combat.cls).shield;
    const parry = hit.kind === "blade" && by?.alive && !by.boss && !by.act?.mv.ultimate &&
      !this.horde.hunts.custom(by) && d.deflecting && !!GUARDS[shield].parry;
    const x = p.x - .64*Math.sin(p.yaw), z = p.z - .64*Math.cos(p.yaw);
    this.vfx.spark(x, p.y+1.17, z, parry ? 0xffedaf : 0xafd9e5, parry ? 2.4 : 1.1);
    if (parry && by) {
      this.horde.unbalance(by, 1.32);
      d.lower();
      d.target = by.id;
      d.riposte = 1.32;
      this.precision = 0;
      this.audio.stagger();
      this.floatAt(by.x, by.y + by.alt + by.crown*by.scale + .35, by.z, "Aparado!", "#ffe18a");
      return { damage: 0, broken: false };
    }
    const block = guardHit(shield,hit.kind,raw,p.maxHp,p.stamina);
    this.spend(block.cost);
    if (block.broken) this.stagger(true);
    else {
      this.guardNote = "Bloqueio  −" + block.cost;
      this.noteUntil = this.t + .45;
      this.audio.snap();
    }
    return block;
  }

  /** O fôlego pode zerar num golpe, mas nunca fica negativo. */
  private spend(cost: number) {
    const p = this.player;
    p.stamina = Math.max(0, p.stamina - cost);
    p.stamWait = Math.max(p.stamWait || 0, recoveryDelay(cost, !p.stamina));
    if (!p.stamina) {
      this.defense.exhausted = true;
      this.chargeStart = null;
      this.guardTap = false;
      this.defense.lower();
    }
  }

  private playClip(id: string, dur: number) {
    const p = this.player;
    p.clip = id;
    this.swingPitch = 0;
    p.left = false;
    p.poseDur = dur;
    p.poseT = 0.001;
    this.trail.length = 0;
  }

  /** Rastro da lâmina: guarda ponta e meio do fio por um instante e liga os pontos com curva. */
  private paintTrail(active: boolean, dt: number) {
    const tr = this.trail;
    for (const s of tr) s.age += dt;
    while (tr.length && (tr[0].age > 0.14 || tr.length > 12)) tr.shift();
    if (active) {
      // Duas armas: o rastro segue a mão que está batendo.
      const left = this.player.left || this.combat.cls.weapon === "bow";
      const tip = (left ? this.hero.tipL : this.hero.tipR).getWorldPosition(new THREE.Vector3());
      const mid = (left ? this.hero.rootL : this.hero.rootR).getWorldPosition(new THREE.Vector3()).lerp(tip, 0.45);
      tr.push({ age: 0, tip, mid });
    }
    const n = tr.length;
    this.trailMesh.visible = n > 1;
    if (n < 2) return;
    const pos = this.trailGeo.getAttribute("position") as THREE.BufferAttribute;
    const col = this.trailGeo.getAttribute("color") as THREE.BufferAttribute;
    const count = Math.min(TRAIL, (n - 1) * 5 + 1);
    const curve = (a: number, b: number, c: number, d: number, t: number) =>
      b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    for (let i = 0; i < count; i++) {
      const f = (i / (count - 1)) * (n - 1);
      const k = Math.min(n - 2, Math.floor(f));
      const t = f - k;
      const a = tr[Math.max(0, k - 1)];
      const b = tr[k];
      const c = tr[k + 1];
      const d = tr[Math.min(n - 1, k + 2)];
      for (const [at, side] of [[0, "tip"], [1, "mid"]] as const) {
        const [pa, pb, pc, pd] = [a[side], b[side], c[side], d[side]];
        pos.setXYZ(i * 2 + at, curve(pa.x, pb.x, pc.x, pd.x, t), curve(pa.y, pb.y, pc.y, pd.y, t), curve(pa.z, pb.z, pc.z, pd.z, t));
        const lit = at ? 0 : Math.max(0, 1 - (b.age + (c.age - b.age) * t) / 0.14) ** 1.4;
        col.setXYZ(i * 2 + at, lit, lit, lit);
      }
    }
    pos.needsUpdate = col.needsUpdate = true;
    this.trailGeo.setDrawRange(0, (count - 1) * 6);
  }

  private facePrey(range: number) {
    // A câmera já inclui órbita, encosta, recuo de parede e olhar para o céu.
    // Somente o travamento explícito pode escolher alguém fora da mira.
    const prey = this.lockMob() ?? this.aimedMob(range) ??
      (this.combat?.ults?.form==="ninja" ? this.combat?.ults?.active?.near(10)[0] : null) ?? null;
    return aimAt(this.player, this.camera.getWorldDirection(this.ray), this.camYaw, prey);
  }

  /** Não trocar um golpe no ar por coleta só por estar ao lado de uma árvore. */
  private workInView() {
    if(this.combat?.ults?.form && !this.build)return false;
    const t = this.works.target;
    if (!t || this.lock >= 0 || this.build) return false;
    const d = this.camera.getWorldDirection(this.ray);
    return d.y < .35 && !this.aimedMob(this.combat.basic.shot ? this.combat.basic.range : 5);
  }

  /** Quanto o herói ainda anda no meio de um golpe: quem atira ou toca anda mais. */
  private get moving() {
    const c = this.combat.cls;
    if (this.combat.arts.glide) return this.combat.arts.glide;
    return c.id === "bardo" ? 0.8 : this.combat.basic.shot ? 0.42 : 0.12;
  }

  private get gliding() {
    const p = this.player;
    return this.combat.flies && !p.grounded && p.vy < 0 && p.air > 0.25 && p.leapT <= 0 && p.poseT <= 0 && !p.dead;
  }

  /** Monstro caçando ou colado: o botão volta a ser de luta. */
  private foeNear() {
    const p = this.player;
    return this.mobs.some((m) => m.alive && m.team === "wild" && !this.horde.gone(m) &&
      Math.abs(m.y + m.alt - p.y) < 3 && Math.hypot(m.x - p.x, m.z - p.z) < (m.aggro ? 9 : 4) && this.inSight(m));
  }

  /** Picareta no veio ou machado no tronco, se houver um na frente. */
  private startWork(): boolean {
    const p = this.player;
    const t = this.works.target;
    const go = this.works.begin();
    if (!t || !go) return false;
    const hand = isDeveloper(this.save.soul);
    if (p.attackCd > 0 || p.rollT > 0 || p.dashT > 0 || p.leapT > 0 || (p.air > 0.12 && !hand) || p.poseT > 0 || this.combat.casting) return false;
    if ("why" in go) {
      this.say(go.why);
      this.audio.deny();
      p.attackCd = 0.6;
      return true;
    }
    p.yaw = Math.atan2(p.x - t.x - 0.5, p.z - t.z - 0.5);
    this.holdTool(hand ? "mao" : go.level ? go.tool : null, go.level);
    this.playClip(go.tool === "machado" ? "cortar" : "minerar", 0.62 / go.speed);
    p.striking = false;
    p.lunge = 0;
    this.toil = t;
    return true;
  }

  private landWork() {
    const t = this.toil!;
    this.toil = null;
    if (this.player.dead || this.build) return;
    const hit = this.works.strike(t);
    if (!hit) return;
    this.audio.chip(hit.metal);
    this.shake = Math.max(this.shake, hit.broke ? 0.12 : 0.05);
  }

  /** O suporte vazio recolhe a arma para o soco. `null` devolve a arma da classe. */
  private holdTool(tool: "picareta" | "machado" | "pa" | "mao" | null, level = 0) {
    const key = tool ? `${tool}${level}` : "";
    if (key === this.toolKey) return;
    this.toolKey = key;
    this.hero.hold(null);
    if (this.toolMesh) dropGroup(this.toolMesh);
    this.toolMesh = tool === "mao" ? new THREE.Group() : tool ? this.works.toolMesh(tool, level) : null;
    if (this.toolMesh) this.hero.hold(this.toolMesh);
  }

  /** Arma o golpe. O dano só sai quando a lâmina passa, em `landStrike`. */
  private basicAttack(charged = false): boolean {
    const p = this.player;
    if (this.flying && !this.mountedAttack) return false;
    if (!this.flying && !this.eclipse?.active && this.workInView()) return this.startWork();
    if (p.attackCd > 0 || p.dead || p.rollT > 0 || p.dashT > 0 || this.combat.casting || this.combat.arts.busy) return false;
    if (this.swing || this.defense?.stun || (p.poseT > 0 && p.poseT < CANCEL_AT)) return false;
    const basic = this.combat.basic;
    const combo = p.comboT > 0 ? p.combo + 1 : 0;
    const idx = combo % basic.clips.length;
    const cost = actionCost(basic.stam[idx % basic.stam.length], charged, !!basic.mana);
    // Pagar antes de alterar mana, tambor, postura do bardo ou combo.
    if (!this.canSpend(cost)) return false;
    const blow = this.combat.swing(combo, p.comboT > 0);
    if (!blow) return false;
    this.defense?.lower();
    p.combo = combo;
    const see = basic.shot ? basic.range : Math.max(3.6, basic.range + 1.2);
    const aim = this.facePrey(see);
    p.yaw = Math.atan2(-aim.fx, -aim.fz);
    const counter = this.precision > this.t && !charged;
    this.strength = charged ? 2.1 : counter ? 1.55 : 1;
    this.precision = 0;
    this.playClip(blow.clip, blow.dur * (charged ? 1.32 : counter ? .78 : 1));
    p.comboT = p.poseDur + .35;
    this.swing = { aim, heavy: charged || !!blow.heavy, melee: !basic.shot };
    p.left = blow.left;
    this.swingAt = blow.i;
    this.swingPitch = aim.pitch;
    this.spend(cost);
    this.audio.swing(blow.heavy || charged);
    this.toil = null;
    p.striking = true;
    p.lunge = basic.shot || this.tempest?.hunting || this.eclipse?.active ? 0 : aim.dist < see ? Math.max(0, Math.min(1.4, aim.dist - basic.range * 0.55)) : 0.45;
    if (counter && !basic.shot) p.lunge += 0.75;
    p.lunge *= Math.cos(aim.pitch);
    p.lungeX = aim.fx;
    p.lungeZ = aim.fz;
    return true;
  }

  /** No mundo privado, a invocação só muda a hora e o clima, sem trocar o mapa. */
  summonTempest() {
    if (this.below || !isDeveloper(this.save.soul) || this.player.dead || this.horde.hunts.active) return false;
    if(this.build) this.setBuild(false);
    const air=this.air;
    if(air.hour>19.5) air.day++;
    air.hour=19.5;
    this.tempest.summon(air.day,air.hour);
    // Às 19h30 a Lua nasce a leste, à direita das ilhas da fogueira.
    this.camYaw=Math.atan2(-.924,-.199);
    this.camPitch=-.55;
    this.camSlope=this.orbitPitch=this.owedPitch=this.owedYaw=0;
    this.camFree=4;
    this.lock=-1;
    this.resetIntent();
    return true;
  }

  private atLake() {
    const p = this.player;
    return (
      this.world?.useBoreal &&
      p.y > 10 &&
      p.y < 148 &&
      inBorealLake(p.x, p.z) &&
      (p.y >= SURFACE - 8 || this.swim?.afloat || this.world.waterSurface(p.x, p.y, p.z) !== null)
    );
  }

  eclipseHint() {
    const night = eclipseNight(this.air.day, this.air.hour);
    if (OWNER_EDITION && isEclipseTrial(this.save)) return "Treino · Reiniciar batalha com Orvath";
    if (this.eclipse?.active) return "Orvath · Combate em andamento";
    if (night === null) return "Gelo · Orvath desperta nas noites de lua nova.";
    return this.save.eclipse?.night === night
      ? "Orvath já foi derrotado nesta noite."
      : "Orvath está acordado · Chegar à ilha central";
  }

  private leaveEclipse() {
    if (this.eclipse?.practice && this.eclipse.active) this.rehearseEclipse = true;
    this.eclipse = undefined;
    this.lakeView?.dispose();
    this.lakeView = undefined;
  }

  restartEclipse() {
    if (!isEclipseTrial(this.save) || this.player.dead || this.below || this.horde.hunts.active) return;
    if (this.horde.rival()) return this.say("A névoa não deixa sair");
    this.travel(BOREAL_LANDING.x + 0.5, BOREAL_LANDING.z + 0.5, 0);
    this.combat.adopt();
    this.player.hp = this.player.maxHp;
    this.player.skillCd.fill(0);
    this.air.day = 3;
    this.air.hour = 17.8;
    this.rehearseEclipse = true;
  }

  reactEclipse() {
    const f = this.eclipse, view = this.lakeView;
    if (!f || !view || this.paused || this.veiled || this.build || this.player.dead) return;
    if (f.react(this.player, view.mouth)) this.pushHud(true);
    else if (f.reaction(this.player)?.stage === "ready") this.say("Arpão sem linha de tiro");
  }

  private stepEclipse(dt: number) {
    const p = this.player;
    if (!this.atLake() || p.dead || this.horde.hunts.active || this.pendingReturn || this.tempest.hunting) {
      if (this.lakeView) this.leaveEclipse();
      return;
    }
    if (!this.lakeView) {
      this.lakeView = new EclipseView(this.scene);
      if (!this.rehearseEclipse) this.say(this.eclipseHint());
    }
    const dist = Math.hypot(p.x - BOREAL_LAKE.x, p.z - BOREAL_LAKE.z);
    if (dist > 166 || p.y > 96 || this.eclipse?.finished) {
      if (this.eclipse?.practice && this.eclipse.active) this.rehearseEclipse = true;
      this.eclipse = undefined;
    }
    if (!this.eclipse && !this.flying && dist <= SUMMON_RADIUS && p.y < 76 && (p.y >= SURFACE - 2 || this.swim.afloat)) {
      const night = eclipseNight(this.air.day, this.air.hour);
      const trial = this.rehearseEclipse;
      if (!trial && (isEclipseTrial(this.save) || night === null || night === this.save.eclipse?.night))
        return;
      this.rehearseEclipse = false;
      this.lock = -1;
      this.resetIntent();
      if (this.build) this.setBuild(false);
      this.debut = "orvath";
      this.eclipse = new EclipseFight(p, BOREAL_LAKE, SURFACE, night ?? -1, trial, {
        signal: (event, at) => {
          if (event === "harpoon" || event === "escape") {
            if (event === "harpoon") this.audio.shot();
            else this.audio.splash(1.8);
            this.audio.snap();
            if (this.eclipse?.response?.perfect) this.audio.signal("bell");
            if (!this.prefs.steady) this.punch = Math.max(this.punch, 0.85);
            return;
          }
          if (event === "repel") {
            this.audio.stagger();
            this.audio.boom(0.68);
            this.audio.splash(2);
            this.pool.ripple(at.x, at.z, 2);
            this.shake = Math.max(this.shake, 0.48);
            return;
          }
          if (event === "charge") {
            this.audio.warn();
            this.audio.drum(true);
            return;
          }
          if (event === "phase") {
            this.audio.roar(0.18);
            this.audio.snap();
            return;
          }
          if (event === "expose") {
            this.audio.stagger();
            this.say("Íris exposta · dano ×4 por 7 s");
            return;
          }
          if (event === "rise") {
            this.audio.roar(0.05);
            this.audio.splash(2);
          } else {
            this.lakeView?.fx.impact(at.x, at.z, event);
            this.audio.splash(2);
            this.audio.boom(event === "bite" ? 0.76 : 0.49);
            if (event === "death") this.audio.triumph();
          }
          this.pool.ripple(at.x, at.z, 2);
          this.shake = Math.max(this.shake, event === "rise" ? 0.22 : 0.58);
        },
        damage: (scale, move) => {
          if (!this.rollSafe())
            this.hurtPlayer(Math.ceil(p.maxHp * scale), null, false, LEVIATHAN + " · " + move);
        },
        blocked: (a, b) => !lineOfSight(this.world, a, b),
        pull: (dx, dz) => {
          if (this.swim.afloat && !this.rollSafe()) this.slide(p, dx, dz, HERO_R);
        },
      });
    }
    this.eclipse?.step(dt, p);
  }

  /** O arpão conduz o golpe pago pela classe, inclusive para armas corpo a corpo. */
  private harpoon(power: number, kind: "basic" | "skill" | "ult") {
    const f = this.eclipse,
      view = this.lakeView,
      p = this.player;
    if (!f?.fighting || !view || this.build || p.dead) return;
    const aim = view.aim(this.camera, f.locked);
    if (!aim) return;
    const from = { x: p.x, y: p.y + 1.4, z: p.z };
    const hit = f.strike(from, aim, power, kind, isDeveloper(this.save.soul));
    if (!hit) return;
    const q = aim.at;
    view.beamTo(from, q, hit.critical);
    this.audio.shot();
    this.bursts.emit(q.x, q.y, q.z, {
      n: hit.killed ? 38 : 9,
      color: hit.critical ? 0xffdb89 : 0x65fffa,
      size: 0.34,
      speed: 8,
      life: 0.48,
      up: 1.7,
      spread: 2,
    });
    this.floatAt(
      q.x,
      q.y + 2,
      q.z,
      (hit.critical ? "✦ " : "") + hit.damage.toLocaleString("pt-BR"),
      hit.critical ? "#ffe197" : "#affdff",
    );
    if (!hit.killed) return;
    if (f.practice) {
      if (OWNER_EDITION) this.say("Orvath derrotado · treino concluído");
      return;
    }
    this.save.kills++;
    this.save.eclipse = { night: f.night, wins: (this.save.eclipse?.wins ?? 0) + 1 };
    this.gainXp(18000);
    const prize = this.works.treasure("orvath", q.x, q.y, q.z, true);
    this.say("Orvath · +18.000 XP · " + prize);
    this.persist();
  }

  /** Um único gatilho no ar. A simulação dos tiros usa o passo fixo do
   * combate, independente da taxa de desenho da tela. */
  private stepAirGun(dt: number) {
    const p = this.player;
    const s = this.tempest;
    if (s.hunting && s.head) {
      if (this.hadHead) this.headVelocity.subVectors(s.head, this.previousHead).divideScalar(dt);
      else this.headVelocity.set(0, 0, 0);
      this.previousHead.copy(s.head);
      this.hadHead = true;
    } else this.hadHead = false;
    if (p.dead) {
      this.airGun?.clear();
      return;
    }
    const frame = this.flight?.frame;
    if (frame && this.flying && !this.build && !this.mountedAttack) {
      frame.recoil = Math.max(0, (frame.recoil ?? 0) - dt * 11);
      if (!this.req.attack && !frame.recoil) frame.aimPitch = (frame.aimPitch ?? 0) * Math.exp(-dt * 9);
      if (this.req.attack && this.t + 1e-6 >= this.nextRound) this.shootRound();
    }
    this.airGun?.step(dt, this.tier >= 2);
  }

  private shootRound() {
    const p = this.player, s = this.tempest, frame = this.flight!.frame;
    if(this.voyage && this.encounter) {
      const eye=this.airReticle.copy(this.camera.position).sub(p);
      const ray=this.camera.getWorldDirection(this.skyAim);
      const muzzle=this.hero.muzzle(this.barrel).sub(this.hero.group.position);
      if(!frame.armed || muzzle.length()>3.8)muzzle.set(0,1.26*p.visual,0);
      this.encounter.fire(muzzle,eye,ray,9+Math.min(100,p.level)*.85);
      frame.aimPitch=Math.asin(THREE.MathUtils.clamp(ray.y,-1,1));
      frame.recoil=1;
      p.yaw=this.camYaw;
      this.nextRound=this.t+ROUND_TIME;
      this.audio.repeater();
      return;
    }
    const solid = (x:number, y:number, z:number) => y < MAX_Y && this.world.solid(x,y,z);
    const gun = this.airGun ??= new AirGun(this.scene, {
      solid,
      mobs: () => this.mobs,
      gone: m => this.horde.gone(m),
      dragon: () => s.hunting && p.y >= 112 ? s.path : [],
      hitMob: (m, damage, kx, kz) => this.hurtMob(m,damage,kx,kz),
      hitDragon: (joint, damage) => this.hitDragon(joint, damage),
      chorus: (at,dir) => this.chorus?.fight?.hitDistance(at,dir) ?? Infinity,
      hitChorus: (at,power) => { this.hitChorus(at,power); },
      impact: at => this.audio.shellImpact(Math.hypot(at.x-p.x,at.y-p.y,at.z-p.z)),
    });
    // O cano é desenhado em tempo interpolado. Transportá-lo à posição física
    // evita deixar a rajada atrás do jogador a 420 m/s.
    const barrel = this.hero.muzzle(this.barrel).sub(this.hero.group.position).add(p);
    const chest = this.airReticle.set(p.x, p.y + 1.26 * p.visual, p.z);
    const reach = this.skyAim.subVectors(barrel, chest).length();
    if (!frame.armed || reach > 2.6 || traceBlock(chest, this.skyAim.normalize(), 0, reach, solid)) barrel.copy(chest);
    const eye = this.camera.position, ray = this.camera.getWorldDirection(this.skyAim);
    const joint = s.hunting ? s.locked ? 0 : aimJoint(s.path, eye, ray) : -1;
    const target = this.airReticle;
    const mob = joint < 0 ? this.lockMob() ?? this.aimedMob(AIR_RANGE) : null;
    if (joint >= 0) {
      target.copy(s.path[joint]);
      if (s.locked) {
        const travel = Math.max(0, target.distanceTo(barrel) / AIR_SHOT_SPEED - DT);
        target.addScaledVector(this.headVelocity, travel);
      }
    } else if (mob) target.set(mob.x, chestY(mob), mob.z);
    else {
      const start = Math.max(0, eye.distanceTo(barrel) - .65);
      const block = traceBlock(eye, ray, start, start + AIR_RANGE, solid);
      if (block) target.copy(block.hit).addScalar(.5);
      else target.copy(eye).addScaledVector(ray, start + AIR_RANGE);
    }
    ray.subVectors(target, barrel).normalize();
    const level = Math.min(100, p.level);
    if (!gun.fire(barrel, ray, 9 + level * .85, 1250 + level * 24)) return;
    frame.aimPitch = Math.asin(THREE.MathUtils.clamp(ray.y, -1, 1));
    frame.recoil = 1;
    p.yaw = Math.atan2(-ray.x, -ray.z);
    this.nextRound = this.t + ROUND_TIME;
    this.audio.repeater();
  }

  private hitDragon(joint: number, power: number) {
    const s = this.tempest;
    if (!this.flying || this.build || this.player.dead || this.player.y < 112 || this.horde.hunts.active) return;
    const hit = s.hitJoint(joint, power, isDeveloper(this.save.soul));
    if(!hit) return;
    const q=hit.at;
    this.bursts.emit(q.x,q.y,q.z,{n:hit.killed?32:8,color:hit.critical?0xffdb89:0x60ecff,size:.32,speed:6,life:.49,up:1.7,spread:1.6});
    this.volleyDamage(-1, q.x, q.y + 3.8, q.z, hit.damage, hit.critical);
    if(!hit.killed) return;
    if(!s.practice) {
      this.save.kills++;
      this.save.dragonKills=(this.save.dragonKills??0)+1;
      this.gainXp(12000);
      const prize = this.works.treasure("canglong", q.x, q.y, q.z, true);
      this.say("Canglong · +12.000 XP · " + prize);
    } else if (OWNER_EDITION) this.say("Canglong abatido · fim do treino");
    this.persist();
  }

  private landStrike() {
    const p = this.player;
    p.striking = false;
    const swing = this.swing;
    if (!swing || p.dead) return;
    swing.repeat = this.combat.land(this.swingAt, swing.aim, this.strength, swing.heavy) || undefined;
    this.strength = 1;
  }

  private cast(index: number): boolean {
    if (this.flying) return false;
    const p = this.player;
    if (!this.combat.doms[index] || (p.skillCd[index] > 0 && !this.combat.again(index)) || this.combat.arts.busy || p.dead || p.rollT > 0 || p.dashT > 0 || p.leapT > 0) return false;
    if (this.swing || this.defense?.stun || this.defense?.exhausted || this.combat.casting || (p.striking && p.poseT > 0.2)) return false;
    p.striking = false;
    p.lunge = 0;
    const aim = this.facePrey(10);
    p.yaw = Math.atan2(-aim.fx, -aim.fz);
    const started = this.combat.begin(index, aim);
    if (started) this.defense?.lower();
    return started;
  }

  private fire(x: number, y: number, z: number, vx: number, vy: number, vz: number, dmg: number, knock: number) {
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
    b.life = 1.35;
    b.knock = knock;
    b.mesh.visible = true;
  }

  private hurtMob(m: Mob, dmg: number, kx: number, kz: number, basic = false, heavy = false, source: "hero" | "ally" = "hero", melee = false): number {
    if (!m.alive || m.team !== "wild" || this.calmAt(this.player) || this.calmAt(m)) return 0;
    // Resolver a vida restante no mesmo caminho de dano mantém as vitórias,
    // o saque e a animação da morte. O poder não passa para NPCs aliados.
    const lethal = source === "hero" && dmg > 0 && isDeveloper(this.save.soul);
    const d = this.defense;
    const close = melee && source === "hero" && !lethal && !m.boss && !this.horde.hunts.custom(m)
      && Math.abs(chestY(m) - this.player.y - 1.1) < 1.4 && Math.hypot(m.x-this.player.x,m.z-this.player.z) <= 2.5;
    const riposte = close && d.riposte > 0 && d.target === m.id;
    const backstab = close && !riposte && !m.stun && (this.rearLimit.get(m) ?? 0) <= this.t && behind(this.player,m);
    const critical = riposte || backstab;
    const exposed = m.act && m.act.t >= m.act.wind + m.act.mv.act && m.act.t < m.act.total;
    if (critical) dmg *= riposte ? 3 : 2.15;
    else if (basic && exposed && !this.horde.hunts.custom(m)) dmg *= 1.25;
    if (m.kind === "bandido" && basic && !lethal && !critical && !m.stun && !exposed) {
      if (heavy) {
        if ((m.guard ?? 0) >= 2) {this.horde.unbalance(m,.85); this.say("Guarda quebrada");}
        m.guard = 0;
      } else if ((m.guard ?? 0) >= 2) {this.say("Segure e solte o ataque para quebrar a guarda.");return 0;}
      else m.guard = (m.guard ?? 0) + 1;
    }
    if (this.horde.hunts.custom(m)) {
      if (m.daze > 0 && m.kind === "sacristao") { dmg *= 2.3; m.daze = 0; this.say("Crítico no elmo"); }
      else if (m.action && stage(m.action, m.action.t) === "recuperar") {
        dmg *= 1.25;
        if (heavy && m.kind === "sacristao" && (m.strain += 35) >= 100) {
          m.strain = 0; m.daze = 1.8; m.action = null; this.audio.stagger();
        }
      }
      if (this.horde.hunts.active?.mode === "training") {m.hurt = 0.12;return 0;}
    }
    const real = this.horde.soften(m, dmg, lethal);
    if (real <= 0) return 0;
    if (critical) {
      this.rearLimit.set(m, this.t + 2.2);
      if (riposte) {
        d.target = -1;
        d.riposte = 0;
        m.stun = Math.min(m.stun, .3);
      }
      this.floatAt(m.x,m.y+m.alt+m.crown*m.scale+.5,m.z,riposte ? "Riposta ×3" : "Pelas costas ×2,15","#ffe194");
      this.vfx.spark(m.x,chestY(m),m.z,0xffd278,2);
      this.audio.stagger();
    }
    if (basic && this.works.wearWeapon()) this.applyArm();
    const dealt = Math.max(1, real);
    m.hp -= dealt;
    m.hurt = 0.12;
    const len = Math.hypot(kx, kz) || 1;
    const push = 0.35 * (1 - m.poise);
    if (!this.horde.hunts.custom(m)) this.pushMob(m, (kx / len) * push, (kz / len) * push);
    const pressure = basic ? (melee ? (heavy ? 35 : 11) + equipment(this.save.gear,this.combat.cls).weaponMass * .52 : 8) : 0;
    this.horde.struck(m, dealt, pressure);
    this.bursts.emit(m.x, m.y + m.alt + m.crown * m.scale * 0.55, m.z, { n: 7, color: 0xffe2b0, size: 0.09, speed: 3.4, up: 2, life: 0.32, spread: 0.2, fall: 7 });
    if (this.flying) this.volleyDamage(m.id, m.x, m.y + m.alt + m.crown * m.scale + .4, m.z, dealt, m.daze > 0);
    else this.floatAt(m.x, m.y + m.alt + m.crown * m.scale * (m.boss ? 0.6 : 1), m.z, `${Math.round(dealt)}`, m.daze > 0 ? "#ffe7a3" : "#f3ead7");
    if (m.hp <= 0) this.killMob(m, true, lethal);
    return dealt;
  }

  private killMob(m: Mob, byPlayer: boolean, lethal = false) {
    if (!m.alive || (byPlayer && !lethal && this.horde.refuses(m))) return;
    m.alive = false;
    if (byPlayer) this.combat.killed(m);
    m.aggro = false;
    this.horde.fell(m);
    if (isSparring(this.save)) { this.say("Vitória · próximo duelo em 2 s"); return; }
    if (!byPlayer || m.team !== "wild") {
      m.wait = m.team === "ally" ? 999 : 3.5;
      return;
    }
    // Invocado por outro monstro quase não rende: não dá para criar fila de experiência.
    const race = this.save.soul.race;
    const base = m.boss ? m.boss.xp : mobXp(defOf(m.kind), m.rank, m.level) * (m.minion ? 0.25 : 1);
    const gain = Math.round(base * (race === "humano" ? 1.2 : 1));
    this.save.kills += 1;
    this.floatAt(m.x, m.y + m.crown * m.scale * 0.8 + 0.3, m.z, `+${gain} xp`, "#e2b341");
    const duel = this.horde.hunts.active;
    // Nas ruínas e nos duelos, o retorno automático exige crédito direto.
    const loot = m.minion || duel?.mode === "training" ? "" :
      this.works.treasure(m.kind, m.x, m.y + m.alt, m.z, !!duel || this.below, Math.random, m.rank);
    if (this.below && loot) this.floatAt(m.x, m.y + 1.2, m.z, loot, "#ffe2a8");
    this.audio.hit();
    this.gainXp(gain);
    if (this.arm?.perk === "sol") this.combat.mend(this.player.maxHp * 0.08);
    if (!m.boss) m.wait = 7 + Math.random() * 6;
    if (duel?.enemy === m) {
      const {region, mode} = duel;
      this.pendingReturn = "Duelo concluído";
      if (mode === "boss") {
        const wins = this.save.victories ??= [];
        if (!wins.includes(region)) wins.push(region);
        this.pendingReturn = `Vitória · ${hunts[region].reward}`;
      } else if (mode === "lesson") {
        const lessons = this.save.lessons ??= {};
        lessons[region] = (lessons[region] ?? 0) + 1;
      } else if (mode === "rival") {
        delete this.save.rivals?.[region];
        this.save.trophies = (this.save.trophies ?? 0) + 1;
        const index = MONSTER_KINDS.indexOf(m.kind);
        if (index >= 0) this.save.threat[index] = Math.max(0,this.save.threat[index]-2);
        this.pendingReturn = "Revanche · troféu obtido";
      }
      if (loot) this.pendingReturn += " · " + loot;
    }
  }

  /** `soft`: veneno, fogo e sopro. Dói sem empurrar nem dar o instante intocável. */
  private hurtPlayer(amount: number, killer: Mob | null, soft = false, cause = "O veneno", source?: Source, impact?: Impact) {
    const p = this.player;
    if (p.dead || this.calmAt(p) || this.pendingReturn) return;
    if ((killer || source || !soft) && impact?.kind !== "tick" && this.rollSafe()) {
      if (!soft) this.precision = this.t + 0.86;
      if (!soft) this.combat.dodged();
      return;
    }
    if (OWNER_EDITION && this.horde.hunts.active?.mode === "training") {this.say("Treino · golpe recebido");return;}
    if (!soft && this.combat.ults?.form === "paladino") return;
    if (!soft && this.combat.arts.parried(killer)) return;
    if (p.invuln > 0 && !soft) return;
    const floor = this.underfoot();
    if (floor === "guarda" && killer && !soft) amount *= .88;
    if (floor === "brasa" && soft && cause !== "A água") amount *= .75;
    const d = this.defense;
    const protection = !soft && impact ? this.defend(impact,killer,amount) : undefined;
    if (protection && !protection.damage) return;
    const blocked = protection && !protection.broken;
    const vulnerable = !soft && !protection && (d.stun || (this.swing && swingPhase(p.poseT) === "recuperação"));
    const incoming = protection?.damage ?? (vulnerable ? amount * 1.25 : amount);
    let dealt = this.combat.absorb(incoming, soft ? null : killer);
    if (blocked && dealt > 0) dealt = Math.max(1, dealt);
    if (dealt >= 1 && !soft) {
      dealt = this.works.protect(dealt);
      this.hero.armor(this.save.gear.kit);
    }
    if (!soft) p.invuln = blocked ? .06 : .38;
    if (dealt < 1) return;
    p.hp -= dealt;
    this.floatAt(p.x, p.y + 1.8, p.z, `${Math.round(dealt)}`, "#c44b3c");
    const brace = !!this.swing?.melee && armored(this.swing.heavy,p.poseT);
    if (!soft && !protection && !this.flying && !this.build && !this.combat.run?.src.ult) {
      const force = (impact?.kind === "crush" || killer?.boss ? 39 : impact?.kind === "shot" ? 13 : 20)
        + Math.min(35, amount / p.maxHp * 90);
      const poise = equipment(this.save.gear,this.combat.cls).poise;
      if (d.hit(force,poise,brace)) this.stagger(false);
    }
    if (!soft && !blocked && !brace) {
      p.hurt = 0.28;
      this.shake = Math.min(0.7, this.shake + 0.28);
      this.audio.hurt();
      p.painT = 0;
      p.pain = dealt > p.maxHp * 0.2 ? "hurtHeavy" : "hurtFront";
    }
    if (killer && !soft && !blocked && !brace) {
      p.killer = killer.id;
      const kx = p.x - killer.x;
      const kz = p.z - killer.z;
      const d = Math.hypot(kx, kz) || 1;
      if (p.pain === "hurtFront" && (-Math.sin(p.yaw) * kx - Math.cos(p.yaw) * kz) / d > 0.2) p.pain = "hurtBack";
      if (!this.combat.steady) {
        const shove = killer.boss ? 9 : 5;
        p.pushX = (kx / d) * shove;
        p.pushZ = (kz / d) * shove;
      }
    }
    if (p.hp <= 0 && this.combat.refuseDeath()) return;
    if (p.hp <= 0 && spendThread(this.save)) {
      p.hp = Math.max(1, Math.ceil(p.maxHp * 0.4));
      p.invuln = 2.5;
      this.horde.cure();
      this.swim.breath = BREATH;
      this.bursts.emit(p.x, p.y + 1, p.z, { n: 26, color: 0xe4dcf4, size: 0.16, speed: 2.4, up: 1.6, life: 0.8, spread: 0.5, fall: 5 });
      this.audio.snap();
      this.say("O fio se rompeu. Um boneco caiu no seu lugar.");
      this.persist();
      return;
    }
    if (p.hp <= 0 && this.works.revive()) {
      p.hp = Math.max(1, Math.ceil(p.maxHp * 0.3));
      p.invuln = 2;
      this.horde.cure();
      this.hero.armor(this.save.gear.kit);
      this.swim.breath = BREATH;
      this.bursts.emit(p.x,p.y+1,p.z,{ n: 22, color: 0xffdf92, size: 0.18, speed: 1.6, up: 2.4, life: 0.78, spread: 0.65 });
      this.persist();
      return;
    }
    if (p.hp <= 0) {
      const name = source ? `${source.name} ${source.rank} · ${source.move}` : killer ? (killer.boss ? killer.name : `${killer.name} ${killer.rank}`) : cause;
      if (source || killer) this.onPlayerKilledBy(killer, source);
      this.killPlayer(`${name} ficou com você.`);
    }
  }

  private onPlayerKilledBy(killer: Mob | null, source?: Source) {
    if (isSparring(this.save)) return;
    if (this.below) return; // Não registrar visitantes do avesso como rivais da superfície.
    const idx = MONSTER_KINDS.indexOf(source?.kind ?? killer?.kind ?? "");
    if (idx < 0) return;
    this.save.threat[idx] = (this.save.threat[idx] ?? 0) + 1;
    // Quem mata um herói evolui na hora.
    if (!killer?.alive || killer.boss || this.horde.hunts.custom(killer)) return;
    this.horde.heroFell(killer);
    const region = this.horde.hunts.active?.region ?? coreBiome(killer.def.biome);
    const rivals = this.save.rivals ??= {};
    if (!rivals[region] || this.horde.hunts.active?.mode === "rival") {
      rivals[region] = { kind:killer.kind, rank:killer.rank, level:killer.level, x:killer.x, z:killer.z, name:rivals[region]?.name ?? `${killer.name} · Cicatriz ${killer.id}` };
    }
  }

  private killPlayer(text: string) {
    const p = this.player;
    if (p.dead) return;
    if (this.chorus) {
      this.chorusView?.voice.stop();
      delete under(this.save).chorus;
    }
    p.dead = true;
    this.foldWings();
    this.swing = undefined;
    this.defense = new Defense();
    this.guardHeld = this.guardTap = false;
    this.resetIntent();
    p.hp = 0;
    p.deadT = 2.6;
    p.fall = DEATHS[Math.floor(Math.random() * DEATHS.length)];
    this.combat.clear();
    p.rollT = 0;
    p.poseT = 0;
    p.striking = false;
    p.deadText = text;
    this.save.deaths += 1;
    this.audio.die();
    this.persist();
  }

  resetSparring() {
    if (!OWNER_EDITION || !isSparring(this.save)) return;
    const p = this.player;
    this.horde.clearPopulation();
    this.horde.cure();
    this.combat.adopt();
    this.nextRoundAt = 0;
    this.resetIntent();
    if (this.build) this.setBuild(false);
    this.drinkCd = 0;
    p.dead = false;
    this.putPlayer(PIT.x,PIT.z,PIT.y);
    p.invuln = .6;
    p.hp = p.maxHp;
    p.skillCd.fill(0);
    p.hurt = p.attackCd = 0;
    this.camYaw = p.yaw = p.face = 0;
    this.camPitch = .25;
    this.camDist = 5.4;
    this.greeted = true;
    this.partner = this.horde.loose("bandido","F",3,{...PIT,z:PIT.z-4.5});
    this.partner.hp = this.partner.max = 270;
    this.partner.cd = 1.8;
    this.lock = this.partner.id;
  }

  private respawn() {
    if (isSparring(this.save)) return this.resetSparring();
    if (this.below) return this.cross(false);
    if (this.horde.hunts.active) this.horde.clearPopulation();
    const p = this.player;
    p.dead = false;
    p.hp = p.maxHp;
    const trial = isEclipseTrial(this.save);
    if (!trial) {
      this.putPlayer(SPAWN_X, SPAWN_Z);
      this.terrain.warm(p.x, p.z, p.y);
      this.combat.adopt();
      p.skillCd.fill(0);
    }
    p.riseT = 0;
    this.horde.heroBack();
    if (trial) this.restartEclipse();
    this.horde.clearAround(p.x, p.z, CAMP_R);
    p.invuln = 2.2;
    p.killer = -1;
    if (!trial) this.say("A fogueira ainda está acesa.");
  }

  private pushMob(m: Mob, dx: number, dz: number) {
    if (this.horde.hunts.custom(m)) return;
    if (m.flight) { this.horde.pushFlyer(m, dx, dz); return; }
    this.slide(m, dx, dz, MOB_R);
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
      if (!dead && this.chorus?.fight && this.hitChorus(b,b.dmg,true)) dead = true;
      for (const m of this.mobs) {
        if (dead) break;
        if (!m.alive || m.team !== "wild" || this.horde.gone(m)) continue;
        if (Math.hypot(m.x - b.x, m.z - b.z) < b.radius + m.scale * 0.35 && Math.abs(m.y + m.alt * 0.5 + 0.8 * Math.max(1, m.scale * 0.8) - b.y) < 1.2 + m.scale * 0.4 + m.alt * 0.5) {
          this.hurtMob(m, b.dmg, b.vx, b.vz);
          if (b.knock > 1) this.pushMob(m, b.vx * 0.04, b.vz * 0.04);
          dead = true;
          break;
        }
      }
      if (dead) {
        b.alive = false;
        this.bursts.emit(b.x, b.y, b.z, { n: 8, color: 0xf3ead7, size: 0.12, speed: 2.6, up: 1, life: 0.35, spread: 0.1 });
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
      if (!m.alive || m.team !== "wild" || this.horde.gone(m)) continue;
      const dx = m.x - p.x;
      const dz = m.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist - (m.boss ? m.scale * 0.5 : 0) > maxDist) continue;
      const dot = dist < 0.001 ? 1 : (dx * fx + dz * fz) / dist;
      const s = dist - dot * 1.5 - (m.boss ? 1.5 : 0);
      if (s < score && Math.abs(m.y + m.alt - p.y) <= maxDist && this.inSight(m)) {
        score = s;
        best = m;
      }
    }
    return best;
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
        if (this.world.lampNear(spot.x, spot.y, spot.z, LAMP_CALM)) continue;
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
      // Pedaço que ainda está sendo montado não recebe ninguém.
      if (!first && !this.world.has(x, z)) continue;
      let y = this.world.standY(x, z);
      if (y === null) continue;
      if (!first && this.exposed(x, y, z)) {
        // Campo aberto: empurra para além do que se enxerga.
        const go = MOB_OPEN + Math.random() * 10;
        x = p.x + Math.cos(a) * go;
        z = p.z + Math.sin(a) * go;
        if (!this.world.has(x, z)) continue;
        y = this.world.standY(x, z);
        if (y === null) continue;
      }
      // Dentro da muralha dos homens é lugar seguro, e ninguém nasce na água.
      if (y < WATER - 1 || (y < WATER && coreBiome(this.world.biomeId(x, z)) !== "pantano") || this.world.placeAt(x, z)?.id === "cidade") continue;
      if (Math.hypot(x - SPAWN_X, z - SPAWN_Z) < CAMP_R + 2 || this.world.lampNear(x, y, z, LAMP_CALM)) continue;
      if (this.works.landAt(x, z)) continue;
      if (this.mobs.some((m) => m.alive && Math.hypot(m.x - x, m.z - z) < 5)) continue;
      return { x, y, z };
    }
    return null;
  }

  /** Dano ambiental usa a altura real do voo e não conta como abate do jogador. */
  private scorchMobs(dt: number) {
    this.mobHeatWait -= dt;
    if (this.mobHeatWait > 0) return;
    this.mobHeatWait = 0.6;
    for (const m of this.mobs) {
      if (!m.alive || m.team !== "wild" || m.boss || m.def.el === "fogo" ||
          this.horde.hunts.custom(m) || this.calmAt(m) || this.horde.gone(m)) continue;
      const y = m.y + m.alt;
      if (Math.abs(m.x-this.player.x)>32 || Math.abs(m.z-this.player.z)>32 ||
          !lavaDepth(this.lava,m.x,y,m.z,0.18,Math.min(2,m.crown*m.scale))) continue;
      m.hp -= Math.max(1, Math.round(m.max * 0.12));
      m.hurt = 0.12;
      this.bursts.emit(m.x,y+0.7,m.z,{n:6,color:0xff9027,size:0.15,speed:0.7,up:2.2,life:0.52,spread:0.42});
      if (m.hp <= 0) this.killMob(m,false);
    }
  }

  private heatContact(dt: number) {
    const p = this.player;
    if (p.dead) return;
    this.heatWait = Math.max(0, this.heatWait - dt);
    this.jetWait = Math.max(0, this.jetWait - dt);
    this.sparkWait = Math.max(0, this.sparkWait - dt);
    const x = Math.floor(p.x), y = Math.floor(p.y - 0.05), z = Math.floor(p.z);
    const material = p.grounded ? this.world.cell(x, y, z) : M.AIR;
    const before = this.moltenDepth;
    this.moltenDepth = lavaDepth(this.lava,p.x,p.y,p.z);
    const hot = this.moltenDepth > 0;
    const wet = this.swim.sub > 0.1 || this.swim.immersed(p.x,p.y+0.03,p.z);
    const hit = contact(material, hot, wet);
    if (hot) {
      this.burning = 2;
      if (!before) {
        this.bursts.emit(p.x,p.y+Math.min(this.moltenDepth,1.5),p.z,{n:13,color:0xffbd43,size:0.14,speed:1.7,up:3.2,life:0.66,spread:0.36,fall:8});
      }
    } else if (wet && this.burning > 0) {
      this.burning = 0;
      this.bursts.emit(p.x,p.y+0.85,p.z,{n:14,color:0xe3e1de,size:0.2,speed:0.72,up:2,life:0.72,spread:0.4});
      this.audio.splash(0.55);
    } else this.burning = Math.max(0,this.burning-dt);
    if (this.burning > 0 && this.sparkWait <= 0) {
      this.sparkWait = this.tier >= 2 ? 0.19 : 0.12;
      const h = Math.max(0.36, Math.min(1.44, this.moltenDepth));
      this.bursts.emit(p.x,p.y+h,p.z,{n:hot?5:3,color:0xff5814,size:0.16,speed:0.58,up:2.3,life:0.52,spread:0.38});
      this.bursts.emit(p.x,p.y+h+0.15,p.z,{n:2,color:0xffd85b,size:0.068,speed:0.66,up:2.65,life:0.66,spread:0.32});
    }
    if (hit.jet && this.jetWait <= 0 && !this.world.solid(x, y + 3, z)) {
      p.grounded = false;
      p.vy = 10;
      this.jetWait = 1.25;
      this.bursts.emit(p.x,p.y+0.1,p.z,{ n: 18, color: 0xfcffed, size: 0.18, speed: 1.2, up: 4.8, life: 0.9, spread: 0.55 });
      this.audio.splash(1);
    }
    if (this.heatWait > 0 || (!hit.loss && !this.burning)) return;
    this.heatWait = 0.6;
    const hp = p.hp;
    this.hurtPlayer(p.maxHp * (hit.loss || 0.025), null, true, hit.name || "Queimadura");
    if (p.hp < hp) {
      this.audio.hurt();
      if (!this.prefs.steady) p.hurt = Math.max(p.hurt,0.09);
    }
  }

  private sow(){
    const a=this.aimBreak;
    if(!a)return this.refuse("Mire no chão para plantar.");
    const {x,y,z}=a;
    const law=this.works.may("place",x,y+1,z);
    if(!law.ok)return this.refuse(law.why);
    if(!this.world.inBounds(x,y+1,z)||this.world.solid(x,y+1,z)||isDoor(this.world.cell(x,y+1,z))||this.flow.look(x,y+1,z)||this.lava.look(x,y+1,z))
      return this.refuse("Deixe espaço livre sobre a terra.");
    let wet=false;
    for(let i=-2;i<=2&&!wet;i++)for(let j=-2;j<=2&&!wet;j++)for(let h=y-1;h<=y+1;h++)
      if(this.world.isWater(x+i,h,z+j)||this.flow.look(x+i,h,z+j)){wet=true;break;}
    const r=plant(this.save,cellKey(x,y,z),this.world.cell(x,y,z),wet);
    if(!r.ok)return this.refuse(r.text);
    this.audio.block("folha",.7);
    this.say(r.text);
    this.persist();
  }

  private get solidSelected() {
    return repeatable(this.block);
  }

  private get eyeView() {
    return this.build && this.firstPerson !== false && !this.player.dead;
  }

  private get lookingDown() {
    return this.build && this.solidSelected && (this.camPitch >= FEET_PITCH || this.verticalHeld === "down");
  }

  /** A própria face de apoio também permite subir, mesmo perto da borda do bloco. */
  private get atFeet() {
    const p = this.player, floor = this.aimBreak, face = this.aimPlace;
    return !!(this.solidSelected && floor && face &&
      floor.x === Math.floor(p.x) && floor.z === Math.floor(p.z) &&
      face.y === floor.y + 1 && face.y <= p.y && p.y - face.y < 2.05);
  }

  /** O botão de uso enche o balde na fonte e o esvazia em uma face seca. */
  private get facingLiquid() {
    const c = this.aimBreak;
    if (!c) return false;
    if (this.block === WATER_BLOCK) return !!this.waterKind(c);
    return this.block === LAVA_BLOCK && (this.world.cell(c.x, c.y, c.z) === M.LAVA ||
      !!this.lava.look(c.x, c.y, c.z) || !!this.lava.source(c.x, c.y, c.z));
  }

  /** A coluna física dos pés não acompanha o balanço da câmera nem o ombro do herói. */
  private aimBelow() {
    const p = this.player;
    const x = Math.floor(p.x), z = Math.floor(p.z);
    this.aimBreak = this.aimPlace = null;
    // Até dois blocos de salto. Não escave o outro lado de uma queda.
    for (let y = Math.floor(p.y) - 1; y >= Math.floor(p.y) - 3 && y >= MIN_Y; y--) {
      if (!this.world.solid(x, y, z)) continue;
      this.aimBreak = { x, y, z };
      if (this.world.inBounds(x, y + 1, z)) this.aimPlace = { x, y: y + 1, z };
      break;
    }
  }

  private stationIssue({ x, y, z }: Cell): string {
    const p = this.player;
    if (this.world.cell(x,y,z) === M.FURNACE)
      return this.works.kiln(cellKey(x,y,z)) ? "" : "Chegue mais perto desta fornalha.";
    return Math.hypot(x + .5 - p.x, z + .5 - p.z) >= 3.6 || Math.abs(y - p.y) >= 2.5
      ? "Chegue mais perto da estação." : "";
  }

  private doorInWay(c: Cell) {
    const p = this.player;
    return Math.abs(p.x - c.x - .5) < .5 + HERO_R && Math.abs(p.z - c.z - .5) < .5 + HERO_R &&
      p.y + 1.85 > c.y && p.y < c.y + 2;
  }

  private doorIssue({ x, y, z }: Cell): string {
    const p = this.player;
    if (Math.hypot(x + .5 - p.x, y + .5 - (p.y + 1), z + .5 - p.z) > 3.6) return "Aproxime-se da porta.";
    if (doorOpen(this.world.cell(x, y, z)) && this.world.doorLeaves(x, y, z).some(c => this.doorInWay(c)))
      return "Saia do vão para fechar a porta.";
    return "";
  }

  private useDoor(c: Cell) {
    const issue = this.doorIssue(c);
    if (issue) return this.refuse(issue);
    const leaves = this.world.toggleDoor(c.x, c.y, c.z, cell => this.doorInWay(cell));
    if (!leaves.length) return;
    for (const leaf of leaves) this.terrain.touch(leaf.x, leaf.z);
    this.audio.block(doorStyle(BLOCKS[this.world.dropAt(c.x,c.y,c.z)]?.id)?.metal ? "metal" : "madeira", doorOpen(this.world.cell(c.x, c.y, c.z)) ? .42 : .78);
  }

  /** Em combate, só oferece uma porta ao alcance e sem outra parede no caminho. */
  private doorAtHand() {
    const p = this.player;
    if (this.below || this.build || p.dead || this.horde.rival()) return;
    const ix = Math.floor(p.x), iz = Math.floor(p.z), iy = Math.floor(p.y + .8);
    let best = 2.5;
    let near: (Cell & { action: "Abrir" | "Fechar" }) | undefined;
    for (let x = ix - 2; x <= ix + 2; x++) for (let z = iz - 2; z <= iz + 2; z++) {
      // Os projetos assentam o piso um bloco acima da trilha. A maçaneta
      // deve estar ao alcance antes de o jogador saltar para a soleira.
      const lower = this.world.cell(x, iy, z);
      const raised = !isDoor(lower);
      const m = raised ? this.world.cell(x, iy + 1, z) : lower;
      if (!isDoor(m)) continue;
      const y = iy + Number(raised) - Number(doorTop(m));
      const dx = x + .5 - p.x, dz = z + .5 - p.z;
      const distance = Math.hypot(dx, dz);
      if (distance >= best || Math.abs(p.y - y) > 1.15) continue;
      if (distance > .1) {
        const ray = traceBlock({ x: p.x, y: p.y + 1, z: p.z },
          { x: dx / distance, y: 0, z: dz / distance }, 0, distance, (a,b,c) => this.world.wall(a,b,c));
        if (ray && (ray.hit.x !== x || ray.hit.z !== z)) continue;
      }
      near = { x, y, z, action: doorOpen(m) ? "Fechar" : "Abrir" };
      best = distance;
    }
    return near;
  }

  useNearbyDoor() {
    if (this.paused || this.veiled) return false;
    const door = this.doorAtHand();
    if (!door) return false;
    this.useDoor(door);
    return true;
  }

  private stepConstruction(dt: number) {
    const p = this.player;
    if (this.paused || this.veiled || p.dead) return this.resetConstruction();
    const point = this.tappedPoint;
    this.tappedPoint = undefined;
    if (this.stroke?.direct && triggerBreak(this.stroke, performance.now())) this.pressDig(true);
    const tap = this.verticalTap;
    this.verticalTap = null;
    this.towerWait = Math.max(0, this.towerWait - dt);
    this.placeWait = Math.max(0, this.placeWait - dt);
    if (tap && !this.solidSelected) {
      this.verticalHeld = null;
      return this.refuse("Selecione um bloco sólido na barra de construção.");
    }
    const direction = tap ?? this.verticalHeld;
    if (tap === "down") {
      this.camPitch = LOOK_DOWN;
      this.owedPitch = 0;
      this.recenter = false;
      this.tower = null;
      this.req.brk = true;
    }
    // O bloco da frente pode ter desaparecido no passo anterior, antes de
    // desenhar outro quadro. Refaça o raio para mouse, teclado e toque.
    const direct = point ?? this.directAim();
    if (this.lookingDown && !direct) this.aimBelow();
    else if (this.req.brk || this.digHeld || point || (this.camera && (this.req.place || this.holdPlace))) {
      if (this.eyeView) this.buildView();
      this.aim(direct);
    }
    if (this.req.place && this.aimBreak &&
        isDoor(this.world.cell(this.aimBreak.x, this.aimBreak.y, this.aimBreak.z)) && !this.steadyStep()) {
      this.req.place = this.holdPlace = false;
      this.dig = null;
      return this.useDoor(this.aimBreak);
    }
    if (this.req.place && this.facingLiquid) {
      this.req.place = false;
      this.req.brk = true;
    }
    if (this.req.place && this.onCraft && this.aimBreak && this.solidSelected && !this.steadyStep()) {
      const { x, y, z } = this.aimBreak;
      const station = this.works.stationAt(x,y,z);
      const furnace = this.world.cell(x, y, z) === M.FURNACE;
      if (station || furnace) {
        this.req.place = this.holdPlace = false;
        const issue = this.stationIssue(this.aimBreak);
        if (issue) return this.refuse(issue);
        this.works.workshopFocus = furnace ? cellKey(x, y, z) : station?.kind;
        this.onCraft();
        return;
      }
    }
    const below = this.atFeet;
    const raise = tap === "up" || (below && this.req.place);
    const repeat = direction === "up" || (below && (this.holdPlace || this.held("KeyG")));
    if (this.tower || raise || (repeat && p.grounded && !this.towerWait)) {
      this.dig = null;
      this.placeWait = 0.3;
      this.stepTower();
      return;
    }
    if (this.req.place || (p.grounded && !below && (this.holdPlace || this.held("KeyG")) && this.solidSelected && this.save.bag[this.block] > 0 && this.placeWait <= 0 && this.aimPlace)) {
      this.placeWait = this.req.place ? 0.32 : 0.2;
      this.doPlace();
    }
    this.stepDig(dt);
  }

  /** Um pulo real por bloco. Guarde o apoio até os pés liberarem a célula. */
  private stepTower() {
    const p = this.player;
    const x = Math.floor(p.x), z = Math.floor(p.z);
    if (p.dead || p.rollT > 0 || p.dashT > 0 || this.swim.afloat || !this.solidSelected) {
      this.tower = null;
      return;
    }
    if (!this.tower) {
      this.towerWait = 0.6;
      if (!(this.save.bag[this.block] > 0)) return this.refuse("Sem blocos. Escolha outro material.");
      const y = this.world.floorY(p.x, p.z, p.y - 0.01, true);
      if (y < MIN_Y || y > p.y || p.y - y > 2.05) return this.refuse("Aproxime-se do chão para subir.");
      if (!this.world.inBounds(x, y + 1, z)) return this.refuse("Limite de altura atingido.");
      const law = this.works.may("place", x, y, z);
      if (!law.ok) return this.refuse(law.why);
      if (this.world.solid(x, y + 2, z)) return this.refuse("Quebre o bloco acima da cabeça para subir.");
      if (this.save.crops?.some(row => row.key === cellKey(x, y - 1, z))) return this.refuse("Colha o trigo antes de subir.");
      if (p.grounded) {
        if (!this.jump()) return;
      } else if (p.vy <= 0 && p.y < y + 1) return;
      this.tower = { x, y, z, block: this.block };
      this.towerWait = 0;
    }
    const cell = this.tower;
    if (cell.x !== x || cell.z !== z || cell.block !== this.block || p.grounded ||
        !this.world.solid(x, cell.y - 1, z) || this.world.solid(x, cell.y + 2, z)) {
      this.tower = null;
      return;
    }
    if (p.y >= cell.y + 1) {
      this.tower = null;
      this.doPlace(cell);
    } else if (p.vy <= 0) this.tower = null;
  }

  private occupiedByHero(cell: Cell) {
    const p = this.player;
    return cell.x === Math.floor(p.x) && cell.z === Math.floor(p.z) &&
      cell.y >= Math.floor(p.y) && cell.y <= Math.floor(p.y + 1.85);
  }

  private placementIssue(cell: Cell, tower = false): string {
    const { x, y, z } = cell;
    if (!tower && this.occupiedByHero(cell)) return "Dê um passo para trás.";
    const bucket = this.block === WATER_BLOCK || this.block === LAVA_BLOCK;
    const law = this.works.may(bucket ? "water" : "place", x, y, z);
    if (!law.ok) return law.why;
    if (this.save.crops?.some(row => row.key === cellKey(x,y-1,z))) return "Colha o trigo antes de construir aqui.";
    if (!this.save.bag[this.block]) {
      if (this.block === LAVA_BLOCK) return "Use um balde de ferro em uma fonte de lava.";
      if (this.block === WATER_BLOCK) return "Encha um balde em um rio, lago ou nascente.";
      return "Sem blocos. Escolha outro material.";
    }
    if (isDoorSlot(this.block)) {
      const upper = this.works.may("place", x, y + 1, z);
      if (!upper.ok) return upper.why;
      if (this.world.placed.size + 2 > MAX_PLACED) return "Reserve dois blocos no limite de construção.";
      if (!this.world.solid(x, y - 1, z) || !this.world.cell(x, y - 1, z) || isDoor(this.world.cell(x, y - 1, z)))
        return "Apoie a porta num piso sólido.";
      if (this.doorInWay(cell)) return "Saia do vão para colocar a porta.";
      for (const h of [y, y + 1]) {
        if (!this.world.inBounds(x, h, z) || this.world.cell(x, h, z) || this.world.solid(x, h, z) ||
            this.world.isWater(x, h, z) || this.flow.look(x, h, z) || this.lava.look(x, h, z))
          return "A porta precisa de dois blocos livres e secos na vertical.";
      }
    }
    if (bucket) {
      if (countOf(this.save, "balde") >= STACK) return "Libere espaço para o balde vazio.";
      const lava = this.block === LAVA_BLOCK;
      const flow = lava ? this.lava : this.flow;
      if (flow.mine.size >= MAX_SPRINGS) return lava ? "Recolha uma fonte de lava primeiro." : "Recolha uma das suas nascentes primeiro.";
      if ((lava && this.flow.look(x,y,z)) || !flow.canAdd(x,y,z)) return "Mire em um espaço livre e seco.";
    } else if (this.world.moltenAt?.(x,y,z)) return "Recolha a lava com o balde ou resfrie a fonte com água.";
    return "";
  }

  private get doorAlongZ() {
    return Math.abs(Math.sin(this.camYaw)) > Math.abs(Math.cos(this.camYaw));
  }

  private doPlace(cell: Cell | null = this.aimPlace) {
    if (this.block === blockIndex("sementes")) return this.sow();
    if (!cell) return this.refuse("Mire na face de um bloco próximo.");
    const issue = this.placementIssue(cell);
    if (issue) return this.refuse(issue);
    if (this.block === LAVA_BLOCK) {
      if (!this.lava.add(cell.x, cell.y, cell.z)) return this.refuse("Mire em um espaço livre e seco.");
      this.save.bag[LAVA_BLOCK]--;
      give(this.save, "balde", 1);
      this.audio.block(MATTER[M.MAGMA], 0.7);
      return;
    }
    if (this.block === WATER_BLOCK) {
      if (!this.flow.add(cell.x, cell.y, cell.z)) return this.refuse("Mire em um espaço livre e seco.");
      this.save.bag[this.block] -= 1;
      give(this.save, "balde", 1);
      this.audio.splash(0.4);
      return;
    }
    if (!this.world.placeCell(cell.x, cell.y, cell.z, this.block, false, this.doorAlongZ)) return;
    this.save.bag[this.block] -= 1;
    this.terrain.touch(cell.x, cell.z);
    const m = this.world.cell(cell.x, cell.y, cell.z);
    this.audio.block(isDoor(m) && doorStyle(BLOCKS[this.block].id)?.metal ? "metal" : MATTER[m], 0.5);
    const effect = floorPower(m);
    if (effect) this.say(INLAY[effect].name + " · " + INLAY[effect].text);
    this.settle(cell.x, cell.y, cell.z);
    this.noteFrame(cell.x, cell.y, cell.z);
    if (isDoorSlot(this.block))
      this.say(this.mouseControls ? "Clique direito na porta para abrir." : "Toque na porta para abrir.");
    if (this.block === blockIndex("fornalha"))
      this.say(this.mouseControls ? "Clique na fornalha para fundir." : "Toque na fornalha para fundir.");
  }

  /** Areia e cascalho em volta desta célula descem se ficaram sem apoio. */
  private settle(x: number, y: number, z: number) {
    const p = this.player;
    const here = Math.floor(p.x) === x && Math.floor(p.z) === z;
    const foot = Math.floor(p.y);
    const moved = this.world.settle(x, y, z, (cy) => here && (cy === foot || cy === foot + 1));
    if (!moved.length) return;
    this.terrain.touch(x, z);
    this.bursts.emit(x + 0.5, y + 0.2, z + 0.5, { n: 10, color: 0xcdb892, size: 0.22, speed: 1.2, up: 0.6, life: 0.6, spread: 0.5 });
    this.audio.boom(1.5);
  }

  private get digSight() {
    return this.eyeView && (!this.lookingDown || this.directAim()) ? this.raycaster?.ray.direction : undefined;
  }

  private excavation(): HudSnap["excavation"] {
    if (!this.build || this.player.dead) return null;
    if ((this.buildAction === "Abrir" || this.buildAction === "Fechar") && this.aimBreak && !this.digHeld) {
      const { x,y,z } = this.aimBreak;
      if (isDoor(this.world.cell(x, y, z)))
        return { name: "Porta de madeira", tool: this.buildAction, why: this.denied, progress: 0 };
      const s = this.works.stationAt(x,y,z);
      return { name: s ? STATION_NAME[s.kind] : "Fornalha", tool: "Abrir", why: "", progress: 0 };
    }
    const use = this.mouseControls ? "Clique" : "Toque";
    if (this.block === LAVA_BLOCK) {
      const filled = this.save.bag[LAVA_BLOCK] > 0;
      const tool = this.facingLiquid
        ? (countOf(this.save, "balde") ? use + " na fonte para encher o balde" : "Use um balde vazio")
        : filled ? use + " em uma face seca para despejar"
        : countOf(this.save, "balde") ? "Mire na origem da lava" : "Fabrique um balde de ferro na bancada";
      return { name: "Lava", tool, progress: 0, why: "" };
    }
    if (this.block === WATER_BLOCK) {
      const source = this.aimBreak && this.waterKind(this.aimBreak);
      const name = source === "player" ? "Sua nascente" : source === "natural" ? "Nascente" : source === "lake" ? "Água" : source === "stream" ? "Correnteza" : "Água";
      const empty = countOf(this.save, "balde");
      let tool = "Mire em um rio, lago ou nascente";
      if (source === "stream") tool = "Siga até a nascente";
      else if (source && empty) tool = use + " na água para encher o balde";
      else if (this.save.bag[WATER_BLOCK]) tool = use + " em uma face seca para despejar";
      else if (!empty) tool = "Faça um balde na bancada com 3 barras de ferro";
      return { name: `${name} · ${empty} ${empty === 1 ? "balde vazio" : "baldes vazios"}`, tool, progress: 0, why: "" };
    }
    if (!this.aimBreak) return null;
    const { x, y, z } = this.aimBreak;
    const material = this.world.cell(x, y, z);
    const vein = this.works.veinAt(x, y, z);
    if (!material && !vein) return null;
    const placed = this.world.placed.get(cellKey(x, y, z));
    const now = this.dig;
    const active = now && sameDig(now, this.aimBreak, material, placed, this.save.gear, vein);
    const crop=this.save.crops?.find(row=>row.key===cellKey(x,y,z));
    if(crop){
      const progress=growth(crop);
      return {name:progress>=1?"Trigo maduro":"Trigo · "+Math.floor(progress*100)+"%",tool:progress>=1?"Quebrar para colher":(crop.irrigated?"Irrigado":"Crescendo")+" · "+Math.ceil((crop.ripe-Date.now())/1000)+" s",why:"",progress};
    }
    if(!vein && this.block===blockIndex("sementes"))return {name:"Sementes de trigo",tool:"Colocar sobre terra, grama ou canteiro",why:"",progress:0};
    const plan = active ? now.plan : this.works.planAt(x,y,z);
    const law = this.works.may("dig", x, y, z, this.digSight);
    const progress = active ? now.progress : plan.vein ? plan.vein.done / plan.vein.hits : 0;
    const seconds=(1-progress)*plan.seconds/this.works.miningBoost();
    const tool = !law.ok || plan.seconds === 0 ? plan.label :
      plan.label+" · "+seconds.toFixed(1).replace(".",",")+" s"+(active?" · "+Math.floor(progress*100)+"%":"");
    return { name: plan.name, tool, progress, why: law.ok ? "" : law.why };
  }

  /** Mantendo a pressão, o raio encontra o próximo bloco assim que o anterior cai. */
  private stepDig(dt: number) {
    this.digWait = Math.max(0, this.digWait - dt);
    if (!this.build || this.player.rollT > 0 || this.player.dashT > 0) {
      this.dig = null;
      return;
    }
    if (this.block === WATER_BLOCK || this.block === LAVA_BLOCK) {
      // Uma coleta por gesto. A mira antiga não pode render água nem iniciar escavação.
      this.dig = null;
      if (this.req.brk) {
        if (this.block === LAVA_BLOCK) this.collectLava(this.aimBreak);
        else this.scoop(this.aimBreak);
      }
      return;
    }
    const hold = this.digHeld;
    const cell = this.aimBreak;
    const denied = this.digDenied;
    if (denied && (!hold || !cell || denied.x !== cell.x || denied.y !== cell.y || denied.z !== cell.z)) {
      this.digDenied = null;
      this.digWait = 0;
    }
    if(!hold)this.waitHarvest=false;
    if(this.waitHarvest)return;
    if(cell && (this.req.brk || hold) && this.save.crops?.length){
      const key=cellKey(cell.x,cell.y,cell.z);
      if(this.save.crops.some(row=>row.key===key)){
        this.dig=null; this.waitHarvest=true;
        const law=this.works.may("place",cell.x,cell.y+1,cell.z);
        if(!law.ok)return this.refuse(law.why);
        const result=harvest(this.save,key);
        if(!result.ok)return this.refuse(result.text);
        this.audio.loot(); this.say(result.text); this.persist(); return;
      }
    }
    const d = this.dig;
    if (d && ((!hold && d.heldFor >= DIG_TAP_TIME) ||
        !sameDig(d, cell, this.world.cell(d.x, d.y, d.z), this.world.placed.get(cellKey(d.x, d.y, d.z)),
          this.save.gear, this.works.veinAt(d.x, d.y, d.z)))) {
      this.dig = null;
    }
    if (!this.dig && (this.req.brk || (hold && this.digWait <= 0)) && cell) {
      const p = this.player;
      const law = this.works.may("dig", cell.x, cell.y, cell.z, this.digSight);
      if (!law.ok) {
        this.digDenied = cell;
        this.digWait = 0.9;
        return this.refuse(law.why);
      }
      this.digDenied = null;
      if (p.poseT <= 0 && !this.lookingDown) p.yaw = Math.atan2(p.x - cell.x - 0.5, p.z - cell.z - 0.5);
      const { x, y, z } = cell;
      const plan = this.works.planAt(x,y,z);
      if (!plan.vein && plan.seconds === 0) {
        this.digWait = HAND_REPEAT;
        return this.finishDig(x, y, z, plan.material);
      }
      const progress = plan.vein ? plan.vein.done / plan.vein.hits : 0;
      this.dig = { x, y, z, plan, progress, beat: 0, heldFor: this.req.brk ? 0 : DIG_TAP_TIME };
    }
    const now = this.dig;
    if (!now) return;
    if (hold) now.heldFor += dt;
    // Com a cabeça na água ou os pés no ar, o braço rende menos.
    const player = this.player;
    const airborne = this.swim.afloat
      ? player.y - this.world.floorY(player.x, player.z, player.y + 0.05, true) > 0.08
      : player.air > 0.12;
    const speed = digRate(this.save.gear, now.plan.tool, this.swim.below, airborne,
      this.works.miningBoost(), this.winded ? 0.3 : 1);
    const boost = now.plan.placed === undefined && !now.plan.vein && this.underfoot()==="mina" ? 1.25 : 1;
    now.progress = now.plan.seconds === 0 ? 1 : Math.min(1, now.progress + dt * speed * boost / now.plan.seconds);
    now.beat -= dt;
    const { x, y, z } = now;
    // Os veios 3D ocupam a colisão, mas não um voxel. A cada golpe completo,
    // use a mesma coleta da exploração, inclusive ao alternar de modo.
    const vein = now.plan.vein;
    if (vein) {
      if (now.progress * vein.hits + 1e-8 < vein.done + 1) return;
      const hit = this.works.strike({ kind: "vein", vein: vein.source, x, y, z }, true, this.digSight);
      if (!hit || hit.broke) this.dig = null;
      if (!hit) return;
      vein.done++;
      this.audio.chip(true);
      this.shake = Math.max(this.shake, hit.broke ? 0.12 : 0.05);
      if (hit.broke) {
        if (!now.plan.seconds) this.digWait = HAND_REPEAT;
        this.settle(x, y, z);
      }
      return;
    }
    const m = now.plan.material;
    if (now.beat <= 0) {
      now.beat = 0.2;
      this.audio.block(isDoor(m) && doorStyle(BLOCKS[this.world.dropAt(x,y,z)]?.id)?.metal ? "metal" : MATTER[m], 0.1);
      const color = BLOCKS[this.world.dropAt(x, y, z)]?.color ?? 0x8d877e;
      this.bursts.emit(x + 0.5, y + 0.6, z + 0.5, { n: 4, color, size: 0.09, speed: 2.2, up: 1.8, life: 0.45, spread: 0.45, fall: 8 });
    }
    if (now.progress >= 1 - 1e-8) this.finishDig(x, y, z, m);
  }

  private finishDig(x: number, y: number, z: number, m: number) {
    this.dig = null;
    const law = this.works.may("dig", x, y, z);
    if (!law.ok) return this.refuse(law.why);
    const ore = DEFS[m]?.ore;
    const color = BLOCKS[this.world.dropAt(x, y, z)]?.color ?? 0x8d877e;
    const own = this.world.placed.has(cellKey(x, y, z));
    if(!own && DEFS[m].kind==="tree" && MATTER[m]==="madeira"){
      const tree=this.world.treeOf(x,y,z);
      if(tree){
        const hit=this.works.strike({kind:"tree",id:tree.id,drop:DEFS[m].drop,x,y,z},true);
        if(hit?.broke){this.audio.chip(false);this.shake=Math.max(this.shake,.14);}
        return;
      }
    }
    const got = this.world.breakCell(x, y, z);
    if (got === null) return;
    this.audio.block(isDoor(m) && doorStyle(BLOCKS[got].id)?.metal ? "metal" : MATTER[m], 1);
    if(!own && m===M.GRASS && Math.random()<.4) this.works.drop("b:sementes", 1, x + .5, y + .55, z + .5);
    if (ore && !own) {
      const def = ORES[ore];
      const g = this.save.gear;
      const extract = (a: number, b: number, c: number) => {
        const n = 1 + (Math.random() < this.works.harvestBonus() ? 1 : 0) + this.works.bounty();
        this.works.drop(ore, n, a + 0.5, b + 0.35, c + 0.5);
        this.works.wearFor(m, own);
      };
      extract(x, y, z);
      const resonance = isDeveloper(this.save.soul) ? 0 : g.charms.picareta.ressonancia ?? 0;
      const seam = followSeam({ x, y, z }, resonance, (a, b, c) => {
        if (!toolLeft(g, "picareta")) return false;
        if (this.world.cell(a, b, c) !== m || this.world.placed.has(cellKey(a, b, c))) return false;
        if (!this.works.may("dig", a, b, c).ok || this.world.breakCell(a, b, c) === null) return false;
        extract(a, b, c);
        this.terrain.touch(a, c);
        this.bursts.emit(a + 0.5, b + 0.5, c + 0.5, { n: 5, color: def.color, size: 0.1, speed: 1.6, up: 1.9, life: 0.45, spread: 0.3, fall: 8 });
        return true;
      });
      // As colunas só assentam depois da extração, para não partir o mesmo bloco duas vezes.
      for (let i = 1; i < seam.length; i++) this.settle(seam[i].x, seam[i].y, seam[i].z);
      if (seam.length > 1) this.floatAt(x + 0.5, y + 0.9, z + 0.5, "Ressonância", "#ffe2a8");
      this.gainXp(Math.ceil(def.xp / 2) * seam.length);
      this.bursts.emit(x + 0.5, y + 0.5, z + 0.5, { n: 14, color: def.color, size: 0.13, speed: 2.8, up: 2.4, life: 0.6, spread: 0.3, fall: 8 });
    } else {
      this.works.wearFor(m, own);
      this.works.drop(`b:${BLOCKS[got].id}`, 1, x + 0.5, y + 0.35, z + 0.5);
    }
    this.bursts.emit(x + 0.5, y + 0.5, z + 0.5, { n: 9, color, size: 0.12, speed: 2, up: 1.6, life: 0.5, spread: 0.45, fall: 8 });
    this.terrain.touch(x, z);
    this.settle(x, isDoor(m) && !doorTop(m) ? y + 1 : y, z);
    this.noteFrame(x, y, z);
  }

  /** Obsidiana posta ou tirada pode abrir ou fechar um portal. */
  private noteFrame(x: number, y: number, z: number) {
    const what = this.portals.changed(x, y, z);
    if (!what) return;
    if (what === "cheio") return this.say("Você já tem portais demais. Desfaça um deles.");
    this.audio.portal();
    const last = this.portals.list.at(-1);
    this.say(what === "fechado" ? "O portal se fechou." : last?.pair
      ? "Portais da mesma cor ligados. A viagem vale nos dois sentidos."
      : "Este arco leva à fogueira. Erga outro para ligar os dois.");
    this.persist();
  }

  private riftBlocked(x: number, y: number, z: number) {
    return this.world.solid(x, y, z) || this.world.isWater(x, y, z) || !!this.flow.look(x, y, z) || !!this.lava.look(x, y, z);
  }

  private resumeRift(save: Save) {
    if (!this.portals.list.length || ![save.x, save.y, save.z].every(Number.isFinite)) return;
    const frame = this.portals.inside(save.x, save.y, save.z);
    if (!frame || !this.portals.whole(frame)) return;
    const spot = portalExit(frame, frame, { x: save.x, y: save.y, z: save.z, yaw: this.player.yaw },
      (x, y, z) => this.riftBlocked(x, y, z), HERO_R);
    if (!spot) return;
    const p = this.player;
    p.x = p.ox = spot.x;
    p.y = p.oy = spot.y;
    p.z = p.oz = spot.z;
    this.portals.arrived(frame);
    this.riftFrame = frame;
  }

  /** Criaturas livres atravessam o plano entre duas regiões ativas. Não
   * mova chefes, invocações ou um golpe em curso para outra arena. */
  private stepWildRifts() {
    if (this.portals.list.length < 2 || this.horde.rival()) return;
    for (const m of this.mobs) {
      if (!m.alive || m.team !== "wild" || m.boss || m.minion || m.act || m.flight || m.alt || m.air ||
          m.leap || m.dashT > 0 || m.asleep > 0 || this.horde.gone(m) || this.horde.hunts.custom(m)) continue;
      if (m.x === m.ox && m.z === m.oz) continue;
      const exit = this.portals.creature(m, Math.max(0.9, m.crown * m.scale), this.t, this.player,
        spot => this.calmAt(spot) || this.world.guarded(spot.x, spot.z, spot.y) || this.works.landAt(spot.x, spot.z) ||
          this.world.lampNear(spot.x, spot.y, spot.z, LAMP_CALM) || !!this.flow.look(spot.x, spot.y, spot.z) || !!this.lava.look(spot.x, spot.y, spot.z) ||
          Math.hypot(this.player.x - spot.x, this.player.y - spot.y, this.player.z - spot.z) < 1 ||
          this.mobs.some(other => other !== m && other.alive && Math.hypot(other.x - spot.x, other.y - spot.y, other.z - spot.z) < 1));
      if (!exit) continue;
      m.x = m.ox = m.homeX = m.wx = m.lastX = exit.x;
      m.y = m.oy = exit.y;
      m.z = m.oz = m.homeZ = m.wz = m.lastZ = exit.z;
      m.yaw = m.face = exit.yaw;
      m.lift = m.pathT = m.senseT = m.stuck = 0;
      m.provoked = m.blocked = m.restT = 0;
      m.anchorX = m.x;
      m.anchorZ = m.z;
      m.path.length = 0;
      m.sees = false;
      this.bursts.emit(m.x, m.y + 0.5, m.z, { n: 8, color: 0xa6e9ff, size: 0.16, speed: 1.5, up: 1, life: 0.4, spread: 0.4, fall: 2 });
    }
  }

  /** Um segundo e meio na película. O destino é revisto após a carga. */
  private stepRift(dt: number) {
    this.stepWildRifts();
    const p = this.player;
    const here = p.dead ? null : this.portals.inside(p.x, p.y, p.z);
    const entered = here !== this.riftFrame;
    this.riftFrame = here;
    this.rift = this.portals.charge(here, dt);
    if (!here || this.rift < 0) return;
    if (entered || this.rift >= 1.5) {
      if (!this.portals.whole(here)) {
        this.portals.drop(here);
        this.rift = 0;
        this.persist();
        return this.refuse("A moldura do portal está incompleta.");
      }
      if (entered) this.audio.portal();
    }
    if (this.rift < 1.5) return;
    this.rift = -1;
    this.portals.arrived(here);
    if (this.horde.rival()) return this.say("A névoa não deixa sair");
    const to = this.portals.after(here);
    if (!to) {
      this.travel(SPAWN_X, SPAWN_Z, 0);
      return this.say("Fogueira");
    }
    // World.cell materializa os pedaços do destino antes de mover o herói.
    if (!this.portals.whole(to)) {
      this.portals.drop(to);
      this.persist();
      return this.refuse("O portal de destino se desfez. Você ficou deste lado.");
    }
    const exit = portalExit(here, to, p, (x, y, z) => this.riftBlocked(x, y, z), HERO_R);
    if (!exit) return this.refuse("A saída está bloqueada. Libere uma das faces do portal.");
    this.portals.arrived(to);
    this.riftFrame = to;
    this.travel(exit.x, exit.z, exit.yaw, exit.y);
    this.audio.portal();
  }

  private collectLava(cell: Cell | null) {
    if (!countOf(this.save, "balde")) return this.refuse("Fabrique um balde de ferro na bancada.");
    if (countOf(this.save, "b:lava") >= STACK) return this.refuse("Pilha de lava cheia.");
    if (!cell) return this.refuse("Mire em uma fonte de lava.");
    const { x, y, z } = cell;
    const law = this.works.may("water", x, y, z);
    if (!law.ok) return this.refuse(law.why);
    if (this.world.cell(x, y, z) === M.LAVA) {
      if (this.world.carved.size >= MAX_CARVED) return this.refuse("Limite de escavações atingido.");
      if (this.world.breakCell(x, y, z) === null) return;
      this.terrain.touch(x, z);
      this.settle(x, y, z);
    } else if (!this.lava.take(x, y, z)) return this.refuse("Siga a lava até a fonte.");
    give(this.save, "balde", -1);
    this.works.gain("b:lava", 1, x + 0.5, y + 1, z + 0.5);
    this.audio.block(MATTER[M.MAGMA], 0.5);
  }

  private waterKind({ x, y, z }: Cell) {
    if (this.world.isWater(x, y, z)) return "lake";
    if (this.world.solid(x, y, z)) return null;
    return this.flow.source(x, y, z) ?? (this.flow.look(x, y, z) ? "stream" : null);
  }

  /** Cada unidade de água na mochila representa um balde cheio. */
  private scoop(cell: Cell | null) {
    if (!countOf(this.save, "balde")) return this.refuse("Você precisa de um balde vazio. Use 3 barras de ferro na bancada.");
    if (!cell) return this.refuse("Mire em um rio, lago ou nascente.");
    const kind = this.waterKind(cell);
    if (!kind) return this.refuse("Mire em um rio, lago ou nascente.");
    if (kind === "stream") return this.refuse("Siga a correnteza até a nascente.");
    const law = this.works.may("water", cell.x, cell.y, cell.z);
    if (!law.ok) return this.refuse(law.why);
    if (countOf(this.save, "b:agua") >= STACK) return this.refuse("Pilha de água cheia.");
    if (kind === "player" && !this.flow.take(cell.x, cell.y, cell.z)) return;
    give(this.save, "balde", -1);
    this.works.gain("b:agua", 1, cell.x + 0.5, cell.y + 1, cell.z + 0.5);
    this.audio.splash(0.3);
  }

  /** Água que corre: malha, respingo no pé da queda e som. */
  private runFlow(dt: number, x: number, y: number, z: number) {
    this.flow.update(x, z, this.t, dt);
    this.lava.update(x, z, this.t, dt, y);
    this.coolingWait -= dt;
    if (this.coolingWait <= 0 && !this.paused) {
      this.coolingWait = 0.18;
      const p = this.player;
      const changed = coolLava(this.world, this.flow, this.lava, cell => {
        if (Math.abs(p.x - cell.x - 0.5) < 0.81 && Math.abs(p.z - cell.z - 0.5) < 0.81 &&
          p.y < cell.y + 1 && p.y + 1.85 > cell.y) return false;
        if (this.mobs.some(m => m.alive && Math.abs(m.x-cell.x-0.5)<0.85 && Math.abs(m.z-cell.z-0.5)<0.85 &&
            m.y+m.alt < cell.y+1 && m.y+m.alt+m.crown*m.scale > cell.y)) return false;
        return this.works.may("place", cell.x, cell.y, cell.z).ok;
      }, (cell, block) => {
        this.terrain.touch(cell.x, cell.z);
        this.bursts.emit(cell.x + 0.5, cell.y + 1, cell.z + 0.5, { n: 12, color: 0xeceae5, size: 0.21, speed: 0.65, up: 2.7, life: 0.8, spread: 0.5 });
        if (block === blockIndex("obsidiana")) this.noteFrame(cell.x, cell.y, cell.z);
      }, p);
      if (changed) {
        this.audio.splash(0.6);
        this.lava.update(x,z,this.t,0,y);
        this.flow.update(x,z,this.t,0);
      }
    }
    const current = this.swim.current();
    let loud = current ? 0.14 * Math.min(1, Math.hypot(current.dx, current.dz)) : 0;
    for (const f of this.flow.feet) {
      const d = Math.hypot(f.x - x, f.y - y, f.z - z);
      if (d > 26) continue;
      const size = Math.min(1, f.tall / 9);
      loud = Math.max(loud, (1 - d / 26) * (0.35 + size * 0.65));
      if (Math.random() < dt * 9) this.bursts.emit(f.x, f.y + 0.1, f.z, { n: 1, color: FOAM, size: 0.16 + size * 0.16, speed: 0.9, up: 0.9 + size, life: 0.6, spread: 0.6, fall: 3 });
    }
    this.audio.falls(this.paused ? 0 : loud);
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

    const frame = this.flight?.frame;
    if (frame) {
      frame.armed = this.flying && !this.build && !p.dead && !this.mountedAttack;
      frame.plumage = safePlumage(this.save.plumage);
      frame.low = this.tier >= 2;
      frame.steady = this.prefs.steady;
      frame.altitude = skyHeight(y);
    }
    this.lakeView?.pose(this.eclipse, this.tier >= 2);
    this.poseBody(dt, x, y, z);
    this.placeCamera(dt, x, y, z);
    // A visita começa com a vista da avenida. Qualquer movimento devolve a câmera.
    if (this.cityIntro > 0) {
      if (this.t > 8 || this.planar > .1 || this.dragging || this.flying || this.combat?.ults?.active ||
          Math.abs(this.camYaw) > .04 || Math.abs(this.camPitch + .12) > .04 ||
          this.build || this.chargeStart !== null || this.cityIntro < 1) {
        this.cityIntro = this.prefs.steady || this.build ? 0 : Math.max(0, this.cityIntro - dt * 2.2);
      }
      if (this.cityIntro) {
        const city = SITES[0], w = THREE.MathUtils.smoothstep(this.cityIntro, 0, 1);
        const portrait = this.camera.aspect < .9;
        this.camera.position.lerp(this.eye.set(city.x + .5, city.y + 3.6, city.z + (portrait ? 50.5 : 48.5)), w);
        this.camera.quaternion.slerp(this.downView.setFromAxisAngle(this.ray.set(1, 0, 0), .296), w);
        this.camera.fov = THREE.MathUtils.lerp(this.baseFov + this.prefs.fov, portrait ? 98 : 82, w);
        this.camera.updateProjectionMatrix();
        this.camera.updateMatrixWorld(true);
        this.heroView.value.set(x, y + 1, z).applyMatrix4(this.camera.matrixWorldInverse);
      }
    }
    const depth = this.world.caveAt(p.x, p.y + 0.5, p.z);
    const underwater = this.sunk();
    this.air.update(dt, this.t, biome.id, this.camera.position, x, y, z, this.camSnap, depth, this.terrain.sight, underwater);
    const s=this.tempest, low=this.tier>=2, steady=this.prefs.steady;
    this.rainView.update(this.camera,dt,this.t,s,low,steady,this.cameraRoof);
    this.lakeView?.update(this.air,dt,this.t,p,this.eclipse,low,steady);
    if(s.head && !this.dragonView) this.dragonView=new TempestDragon(this.scene);
    this.dragonView?.update(s.path,this.t,steady?0:s.flash,s.charge,low);
    if((s.spell || s.arcs.length) && !this.stormFX) this.stormFX=new TempestFX(this.scene);
    this.stormFX?.update(this.camera,s,this.t,low,steady);
    const fireNear = Math.max(this.burning > 0 ? 0.96 : 0, 1 - Math.hypot(x - SPAWN_X - 1.4, y - SPAWN_Y, z - SPAWN_Z - 0.2) / 11);
    this.audio.scene(this.below ? "trevas" : biome.id, this.below ? 0 : this.air.hour, depth, underwater, this.paused, this.below ? fireNear * this.relit / RELIGHT : fireNear);
    const d=s.range(p), h=s.head;
    const pan=h ? ((h.x-p.x)*Math.cos(this.camYaw)-(h.z-p.z)*Math.sin(this.camYaw))/Math.max(1,d) : 0;
    this.audio.tempest({rain:s.rain*(1-THREE.MathUtils.smoothstep(y,139,171)),storm:s.storm,
      blood:s.blood,flash:s.flash,charge:s.charge,distance:d,pan,roof:underwater || depth>.4 || (y<144 && this.stormRoof),
      low,event:s.sound},dt);
    s.sound="";
    this.skyRays?.update(x, y, z, this.t, this.tier >= 2);
    if (frame) {
      if (frame.altitude > .18 && !this.flightSky) this.flightSky = new FlightSky(this.scene, this.air.sky, this.air);
      this.flightSky?.update(this.camera, frame, dt, this.voyage, this.world, p);
      if(this.voyage && this.encounter) {
        this.spaceView??=new SpaceView(this.scene);
        this.spaceView.update(this.voyage,this.encounter,x,y,z,this.t,low,steady);
      }
      this.hero.flightFX(this.scene, dt, frame);
      this.audio.flight(frame,dt,this.t);
      this.flight!.consumed();
    }
    if (!this.below) this.terrain.syncCrops(this.save.crops);
    // Acima da camada opaca do planeta, não gere 26 novos trechos por segundo.
    // Na descida a fila volta a trabalhar muito antes de surgirem as ilhas.
    if (p.y > 460 && this.flying) this.world.forget(x, z, 12);
    else this.terrain.update(x, z, this.camera.position, dt, p.y);
    this.depths.update(x,y,z,this.t);
    if (!this.below) this.fields.update(this.save,x,y,z,this.t);
    const objective = this.save.dispatch === "levando" ? "dario" : this.save.dispatch ? "" : "lia";
    if (!this.below) this.travelers.update(this.residents.contacts, x, z, this.t, objective, this.tier === 3);
    if (!this.below) this.cityTrim.update(x, z);
    if (!this.below) this.biomeDetails.update(x, y, z, TIERS[this.tier].rich);
    const giant = this.chorus?.fight;
    if (this.overhead) {
      const pan = this.terrain.interference(this.t, steady);
      if (pan !== undefined && !this.paused && !underwater && !this.chorus?.speaking) this.audio.interference(pan);
      this.overhead.update(x, z, this.air.sky.uAirHigh.value, giant ? giant.scale * (54 + Math.max(0, y - 65)) : 0);
    }
    if (this.chorus) this.terrain.rupture.value.set(steady ? 0 : this.chorus.disturbance, this.t);
    this.ruinsFX?.update(x, z, this.t, low, steady, this.air.fog.far, underwater || depth > 0);
    if (this.puppets) this.puppetView!.update(dt, a, this.t, this.puppets);
    if (this.chorus) this.chorusView!.update(this.chorus,dt,a,this.t,this.tier>=2,this.paused);
    this.camSnap = false;
    this.bursts.update(dt);
    this.spectacle.calm = this.prefs.steady;
    this.spectacle.update(dt);
    this.vfx.update(dt);
    this.combat.poseAllies(dt, this.t);

    this.flame.scale.set(1 + Math.sin(this.t * 11) * 0.08, 0.9 + Math.sin(this.t * 14) * 0.16, 1 + Math.cos(this.t * 9) * 0.08);
    this.flame.rotation.y = this.t * 2;
    // Lá embaixo a fogueira só pega se alguém insistir.
    const ember = this.below ? this.relit / RELIGHT : 1;
    this.flame.visible = ember > 0;
    this.flame.scale.multiplyScalar(ember);
    const flick = Math.sin(this.t * 13) * 0.12 + Math.sin(this.t * 7.3) * 0.12;
    // Embaixo da terra a mesma luz vira a tocha do herói.
    const below = this.air.under > 0.35;
    if (below) this.fireLight.position.set(x, y + 2.3, z);
    else this.fireLight.position.set(SPAWN_X + 1.4, SPAWN_Y + 1.1, SPAWN_Z + 0.2);
    this.fireLight.distance = below ? 24 : 9;
    this.fireLight.decay = below ? 1.3 : 1.8;
    this.fireLight.intensity = below ? (this.air.under - 0.35) * 34 * (1 + flick * 0.5) : 8 * (1 + flick) * ember;
    this.fireLight.color.set(0xff9a4a);
    const flash = this.vfx.light;
    if (flash.intensity > 0.4) {
      // O clarão toma a lâmpada emprestada e a devolve enquanto apaga.
      const k = Math.min(1, flash.intensity / 6);
      this.fireLight.position.lerp(flash.position, k);
      this.fireLight.color.lerp(flash.color, k);
      this.fireLight.intensity = this.fireLight.intensity * (1 - k) + flash.intensity;
      this.fireLight.distance += (Math.max(11, below ? 24 : 0) - this.fireLight.distance) * k;
    }
    this.fireT -= dt;
    this.pool.update(dt, this.air.deep, this.fireLight);
    if (this.fireT <= 0 && ember > 0 && Math.hypot(x - SPAWN_X, z - SPAWN_Z) < 30) {
      this.fireT = 0.16;
      this.bursts.emit(SPAWN_X + 1.4, SPAWN_Y + 0.6, SPAWN_Z + 0.2, { n: 1, color: 0xffa050, size: 0.07, speed: 0.4, up: 2.6, life: 1.2, spread: 0.2 });
    }

    const targetMob = p.dead ? null : this.focusMob();
    if (!this.build) this.sightOn =
      this.encounter ? (this.encounter.target(this.airReticle.copy(this.camera.position).sub(p),this.camera.getWorldDirection(this.skyAim)) ? "cria" : "") :
      this.eclipse?.active ? (this.lakeView?.aim(this.camera,this.eclipse.locked) ? "cria" : "") :
      s.hunting ? aimJoint(s.path,this.camera.position,this.camera.getWorldDirection(this.skyAim))>=0?"cria":"" : this.aimedMob(this.flying ? AIR_RANGE : this.combat.basic.shot ? this.combat.basic.range : 5) ? "cria" : !this.flying && this.works.target ? "bloco" : "";
    this.ring.visible = targetMob !== null;
    if (targetMob) {
      this.ring.position.set(targetMob.mesh.position.x, targetMob.mesh.position.y + 0.05, targetMob.mesh.position.z);
      (this.ring.material as THREE.MeshBasicMaterial).color.set(RANK_COLOR[targetMob.rank]);
      this.ring.scale.setScalar(0.8 + targetMob.scale * 0.35);
    }
    this.reach.visible = targetMob !== null && !this.build && p.rollT <= 0;
    if (this.reach.visible) {
      const basic = this.combat.basic;
      this.reach.visible = !basic.shot;
      this.reach.scale.setScalar(basic.range / 2.45);
      this.reach.position.set(x, y + 0.04, z);
    }

    const hide = Math.min(MOB_SIGHT, this.air.fog.far * 0.6) + this.camReal;
    const half = Math.atan(Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect);
    const eye = this.sight;
    eye.x = this.camera.position.x;
    eye.z = this.camera.position.z;
    eye.fx = -Math.sin(this.camYaw);
    eye.fz = -Math.cos(this.camYaw);
    eye.cos = Math.cos(Math.min(2.6, half + 0.4));
    this.horde.pose(dt, a, hide, eye);
    this.clearLens();

    for (const b of this.bolts) {
      b.mesh.visible = b.alive;
      if (b.alive) b.mesh.position.set(b.x, b.y, b.z);
    }

    this.runFlow(dt, x, y, z);
    this.drawBuildAim();
    if (this.dig) this.crack.show(this.dig.x, this.dig.y, this.dig.z, this.dig.progress);
    else this.crack.hide();
    this.works.draw(dt, this.t, this.build);
    this.groundView.draw(this.works.drops, p, this.t);
    this.terrain.uploadSurface(this.renderer);

    // Fora da qualidade alta a sombra anda em quadros alternados.
    const shadow = this.air.sun.shadow;
    this.beatN++;
    shadow.autoUpdate = this.renderer.shadowMap.enabled && this.frameBudget.shadow(
      !this.rehearsed || this.beatN % TIERS[this.tier].every === 0, this.beatN, this.world.changes,
      this.planar > .2 || this.flying || p.poseT > 0 || this.spectacle.heat > .03,
      !this.rehearsed || shadow.needsUpdate || !shadow.map, this.air.sun.target.position);
    if (!this.rehearsed) {
      this.rehearsed = true;
      this.vfx.rehearse(this.hero, x, y, z);
      this.puppetView?.rehearse(true, x, y, z);
      this.horde.fx.rehearse(true);
      this.rehearsal.play(this.renderer, this.camera, x, y, z);
      this.screen.rehearse(this.renderer, this.camera, this.hero.group);
      this.horde.fx.rehearse(false);
      this.puppetView?.rehearse(false, x, y, z);
      this.spectacle.clear();
    }
    this.pool.reflect(this.renderer, this.camera, this.tier, this.prefs.quality === "ultra",
      this.frameBudget.mirrorInterval, shadow.autoUpdate);
    const inkTime=this.combat?.ults?.id==="samurai"?this.combat?.ults?.active?.time??0:0;
    const gray=inkTime>.53&&inkTime<2.61;
    if(gray!==this.monochrome){
      this.monochrome=gray;
      this.canvas.style.filter=gray?"grayscale(1) contrast(1.18)":"";
    }
    this.screen.render(this.renderer, this.camera, dt, () => {
      const boss = this.horde.rival();
      return boss ? [this.hero.group, boss.mesh] : [this.hero.group];
    });
    this.placeFloaters(dt);
    this.placePings();
  }

  private poseBody(dt: number, x: number, y: number, z: number) {
    const p = this.player;
    const hero = this.hero;
    const rolling = p.rollT > 0;
    const u = rolling ? 1 - p.rollT / p.rollDur : 0;
    p.face += wrapAngle(p.yaw - p.face) * (1 - Math.exp(-dt * (rolling ? 30 : 18)));
    const hop = rolling && p.rollBack && !p.rollClip ? Math.sin(Math.min(1, u * 1.25) * Math.PI) * 0.16 : 0;
    const g = hero.group;
    g.position.set(x, y + hop * p.visual, z);
    g.rotation.y = p.face + Math.PI;
    const lean = this.flying || rolling || p.dead ? 0 : Math.max(-0.2, Math.min(0.2, this.turn * this.planar * -0.006));
    g.rotation.z += (lean - g.rotation.z) * (1 - Math.exp(-dt * 10));
    g.scale.setScalar(p.visual);
    let clip: { id: string; u: number; left?: boolean } | null = null;
    if (!rolling && !p.dead) {
      if (p.poseT > 0) clip = { id: p.clip, u: p.poseT, left: p.left };
      else if (p.flipT > 0) clip = { id: "airFlip", u: 1 - p.flipT / 0.5 };
      else if (p.riseT < 1.3) clip = { id: "rise", u: p.riseT / 1.3 };
      else if (p.landT < 0.45 && this.planar < 2) clip = { id: "landHard", u: p.landT / 0.45 };
      else if (p.cheerT < 1.3 && this.planar < 0.5) clip = { id: "levelUp", u: p.cheerT / 1.3 };
      else if (p.idleT > 7 && !this.focusMob()) {
        // Parado há um tempo: olha em volta, se estica, confere a arma.
        const turn = (p.idleT - 7) % 6.5;
        if (turn < 2.6) clip = { id: FIDGETS[Math.floor((p.idleT - 7) / 6.5) % FIDGETS.length], u: turn / 2.6 };
      }
    }
    let tumble = false;
    if (rolling && !p.dead && p.rollClip) {
      clip = { id: p.rollClip, u, left: p.rollLeft };
      tumble = true;
    }
    const s = this.swim;
    let swim: HeroMotion["swim"] = null;
    if (s.mode === "subida") clip = { id: "sobeMargem", u: s.u };
    else if (s.afloat) swim = { mode: s.mode as "boia", phase: s.phase, tilt: s.tilt, u: s.u };
    else if (this.plunging() && !rolling && p.poseT <= 0) {
      swim = { mode: "salto", phase: 0, tilt: 0, u: (3 - p.vy) / 8 };
      clip = null;
    }
    if (swim && p.poseT <= 0) clip = null;
    const tether = this.eclipse?.response;
    if (tether?.kind === "harpoon" && !p.dead && !swim && !rolling && p.poseT <= 0 && this.eclipse) {
      const time = this.eclipse.time;
      if (time < tether.impact + .34) {
        clip = { id: "cross", u: Math.min(.53, (time - tether.start) * 3.1) + Math.max(0, time - tether.impact) * 1.36 };
      }
    }
    // Movimento só visual. A animação de trabalho não ocupa a fila de golpes do combate.
    const working = p.poseT > 0 && !rolling && (p.clip === "minerar" || p.clip === "cortar");
    const hand = (working || this.build) && isDeveloper(this.save.soul);
    if (hand) {
      this.holdTool("mao");
      if (!rolling && !p.dead && !swim) {
        if (working) clip = { id: "cross", u: p.poseT };
        else if (this.digWait > 0 && !this.digDenied && p.poseT <= 0)
          clip = { id: "cross", u: 1 - this.digWait / HAND_REPEAT };
      }
    }
    const digging = this.dig && !rolling && !p.dead && !swim && p.poseT <= 0 && this.build;
    if (digging && this.dig) {
      const { plan, progress } = this.dig;
      const strokes = plan.vein?.hits ?? Math.max(1, Math.round(plan.seconds / 0.47));
      clip = { id: plan.tool === "machado" ? "cortar" : "minerar", u: (progress * strokes) % 1 };
      this.holdTool(plan.level && plan.placed === undefined ? plan.tool : null, plan.level);
    }
    if (this.flying && !this.build && !this.mountedAttack) clip = null;
    const guard = this.defense ?? new Defense();
    if (guard.guard && !rolling && !swim && !p.dead) {
      clip = { id: "braceShield", u: guard.deflecting ? .35 : .75 };
    }
    if (guard.stun && !p.dead && !swim) clip = { id: "guardBreak", u: 1 - guard.stun/(guard.broken ? 1.1 : .54) };
    const ghosted = p.invuln > 0.5 && !p.dead && !rolling;
    const flash = p.hurt > 0.16 ? 0.5 : 0;
    hero.tint(flash, flash * 0.25, flash * 0.2, ghosted ? 0.5 : 1);
    hero.charge(guard.deflecting ? 0xffedaa : this.combat.cls.hue, guard.deflecting ? .55 : this.combat.casting ? Math.min(1, p.poseT * 2.4) * .55 : 0);
    hero.pose({
      t: this.t,
      dt,
      phase: p.phase,
      speed: p.dead ? 0 : this.planar,
      grounded: p.grounded || p.air < 0.08,
      vy: p.vy,
      strafe: this.strafe,
      attackPitch: p.poseT > 0 && !rolling && !p.dead && !swim
        ? this.combat.arts.attackPitch ?? this.combat.run?.src.pitch ?? this.swingPitch : 0,
      roll: rolling && !p.dead && !tumble ? (p.rollBack ? "back" : "roll") : "none",
      rollU: u,
      clip,
      tumble,
      swim,
      flinch: p.painT < 0.4 && !rolling ? { id: p.pain, u: p.painT / 0.4 } : null,
      dead: p.dead ? { id: p.fall, u: Math.min(1, (2.6 - p.deadT) / 1.15) } : null,
      glide: this.gliding,
      flying: this.flying && !this.voyage?.walking,
      legend: !this.build && !this.voyage ? this.combat?.ults?.active : undefined,
      flight: this.flight?.frame,
      approach: this.flying && p.vy < -1
        ? approachSeconds(this.world, p.x, p.y, p.z, this.velX, p.vy, this.velZ, MAX_Y)
        : undefined,
      aimClear: true,
      steady: this.prefs?.steady,
    });
    if (!hand && !working && !digging) this.holdTool(null);
    g.updateMatrixWorld(true);
    const cuts = this.combat.run ? this.combat.run.acts.some((a) => a.k === "cut" || a.k === "execute") : !this.combat.basic.shot;
    this.paintTrail(!working && (this.swing ? swingPhase(p.poseT) === "golpe" : p.poseT > .26 && p.poseT < .62) && cuts, dt);
  }

  /** Caindo para dentro de água funda: o corpo vira de cabeça para baixo. */
  private plunging() {
    const p = this.player;
    if (this.flying || p.grounded || p.air < 0.18 || p.vy > 3 || p.dead || this.gliding) return false;
    const x = Math.floor(p.x);
    const z = Math.floor(p.z);
    return p.y > SURFACE - 0.6 && this.world.isWater(x, WATER - 1, z) && this.world.isWater(x, WATER - 2, z) && this.world.floorY(p.x, p.z, p.y, true) < WATER - 1;
  }

  /** A lente está debaixo d'água? */
  private sunk() {
    const c = this.camera.position;
    return this.swim.immersed(c.x, c.y, c.z);
  }

  private placeCamera(dt: number, x: number, y: number, z: number) {
    const p = this.player;
    const snap = this.camSnap;
    const ease = (rate: number) => (snap ? 1 : 1 - Math.exp(-dt * rate));
    const foe = this.lockMob();
    this.turnCamera(ease, foe);

    const flight = this.flying && !this.build ? this.flight?.frame : undefined;
    const fast = flight && !this.prefs.steady ? flight.boost : 0;
    const orbit = flight && !foe && !this.tempest?.hunting ? THREE.MathUtils.smoothstep(flight.altitude, .47, .98) : 0;
    // A visão livre repousa a 35,26°. Ao travar, mantenha o piloto
    // abaixo da linha de tiro e preserve a altura real do adversário.
    const horizon=flight && !this.below && !this.tempest?.hunting ?
      THREE.MathUtils.lerp(ISO_PITCH,.025,THREE.MathUtils.smoothstep(y,143,225)) : ISO_PITCH;
    const orbitAim = this.chorus?.fight ? 0 : this.tempest?.locked ? .16 : flight && !foe && !this.eclipse?.active &&
      !this.orbitManual && !this.recenter ? horizon - this.camPitch : 0;
    if (flight) this.orbitPitch += (orbitAim - this.orbitPitch) * ease(3.6);
    else this.orbitPitch = 0;
    // O corpo já foi interpolado. A 420 m/s o atraso da mola tiraria o herói do quadro.
    const tracking = flight ? 46 + flight.speed * .96 : 14;
    this.focus.x += (x - this.focus.x) * ease(tracking);
    this.focus.z += (z - this.focus.z) * ease(tracking);
    // Afastar suavemente a câmera para enquadrar as garras sem tomar a mira.
    const mimic = this.below && !flight && !this.eyeView && !this.chorus?.fight
      ? this.mobs.find(m => m.alive && m.kind === "mimico" && m.corruption) : undefined;
    const span = mimic ? 1 - THREE.MathUtils.smoothstep(Math.hypot(mimic.x-x,mimic.z-z),8,19) : 0;
    this.ruinLens = this.below && !flight && !this.eyeView
      ? THREE.MathUtils.lerp(this.ruinLens ?? 0, span, ease(4.8)) : 0;
    const skyDuel = flight && (this.tempest?.hunting || foe || this.chorus?.fight);
    const form = this.combat?.ults?.form;
    const lowFlight = this.mountedAttack && flight && !skyDuel;
    const altitude = lowFlight ? (form === "guerreiro" ? 1.94 : 2.18) : 2.8;
    this.focus.y += (y + (this.chorus?.fight ? (this.camera.aspect < .9 ? 2.59 : 2.12) : skyDuel ? 2.05 : flight ? altitude : 1.5) * p.visual - this.focus.y) * ease(flight ? tracking + 6 : 8);

    if (this.eyeView) {
      this.lockMark.visible = this.hero.group.visible = false;
      this.lockBlend = 0;
      this.shake = Math.max(0, this.shake - dt * 1.4);
      const fov = 70 + this.prefs.fov;
      if (fov !== this.camera.fov) {
        this.camera.fov = fov;
        this.camera.updateProjectionMatrix();
      }
      this.buildView();
      this.heroView.value.set(p.x, p.y + 1, p.z).applyMatrix4(this.camera.matrixWorldInverse);
      return;
    }

    // Por cima do ombro: quem está bem na frente não some atrás do herói.
    const rx = Math.cos(this.camYaw);
    const rz = -Math.sin(this.camYaw);
    // No duelo a câmera sai de trás da nuca e deixa o centro livre para o disparo.
    const want = this.chorus?.fight ? (this.camera.aspect < .9 ? .33 : 2.4) :
      this.ruinLens > .01 ? (this.camera.aspect < .9 ? .36 + .67*this.ruinLens : .55 + 1.32*this.ruinLens) : this.eclipse?.active ? (this.camera.aspect < .9 ? .87 : 1.55) : skyDuel ? (this.camera.aspect < .9 ? 1.12 : 2.45) : flight ? .12 : this.camera.aspect < 0.9 ? 0.36 : 0.55;
    const f = this.focus;
    let side = 0;
    while (side < want && !this.nearWall(f.x + rx * (side + 0.1), f.y, f.z + rz * (side + 0.1))) side += 0.1;
    side = Math.min(want, side);
    this.camSide += (side - this.camSide) * ease(side < this.camSide ? 20 : 4);
    this.camSide = Math.min(this.camSide, side + 0.1);
    this.eye.set(f.x + rx * this.camSide, f.y, f.z + rz * this.camSide);

    // Alvo grande pede mais distância; a queda também se afasta um pouco.
    const tall = foe ? foe.crown * foe.scale : 0;
    // O campo de visão vertical sozinho corta as penas mais longas em celulares estreitos.
    const portrait = this.camera.aspect < .9;
    const margin = flight ? THREE.MathUtils.clamp((9/16 - this.camera.aspect) * 30, 0, 4.5) : 0;
    const wingRoom = this.chorus?.fight ? (flight ? 5.2 : 2.5) : this.eclipse?.active ? 4.2
      : skyDuel ? (portrait ? 4.9 : 3.8) + margin
      : flight ? (portrait ? 4.45 : 3.25) + .45 * fast + margin : 0;
    const extra = form === "necromante" ? (flight ? (portrait ? 9.4 : 6.64) : 3.72)
      : form === "cavaleiroMorte" ? (flight ? 4.62 : 2.12)
      : form === "berserker" ? 2.18 : form === "guerreiro" && !flight ? 1.42 : form === "paladino" ? 2.88 : 0;
    const far = this.camDist + Math.max(3.1 * this.ruinLens, Math.min(4, Math.max(0, tall - 2.2) * 0.9))
      + (p.dead ? 1.2 : this.rival >= 0 ? 1.45 : 0) + Math.max(wingRoom,extra,this.spectacle.lens.want * 5);
    this.camFar += (far - this.camFar) * ease(3);
    this.camSlope += ((flight ? 0 : this.slopeAhead(x, y, z)) - this.camSlope) * ease(2.2);

    // Costas na parede: em vez de colar na nuca, a câmera sobe e olha de cima.
    const pitchLimit=this.voyage?1.568:1.39;
    const floorPitch = flight ? -pitchLimit : ORBIT_LOW;
    const pitch = (lift: number) => Math.min(flight ? pitchLimit : 1.35, Math.max(flight ? -pitchLimit : -.2, Math.max(floorPitch, this.camPitch + this.orbitPitch) + this.camSlope + lift));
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
    this.look.set(this.eye.x, this.eye.y + (this.voyage ? 0 : 0.12), this.eye.z);
    // Na água a lente fica do mesmo lado da superfície que o herói, nunca cortada ao meio.
    const s = this.swim;
    const dive = s.afloat && y < s.surface - 2.1;
    this.camDip += ((dive ? 1 : 0) - this.camDip) * ease(5);
    if (s.sub > 0.1) {
      const lens = this.camera.position;
      const top = this.world.waterSurface(lens.x, Math.floor(s.surface), lens.z);
      if (top !== null && Math.abs(top - s.surface) < 0.1) {
        let nextY = lens.y;
        if (this.camDip > 0.02 && lens.y > top - 0.3) nextY += (top - 0.3 - lens.y) * this.camDip;
        else if (this.camDip < 0.5 && lens.y < top + 0.25) nextY += (top + 0.25 - lens.y) * (1 - this.camDip * 2);
        if (nextY !== lens.y && !this.nearWall(lens.x, nextY, lens.z)) lens.y = nextY;
      }
    }
    this.lockBlend += ((foe ? 1 : 0) - this.lockBlend) * ease(5);
    if (foe) this.lockAt.set(foe.mesh.position.x, Math.max(foe.y, foe.mesh.position.y) + tall * 0.55, foe.mesh.position.z);
    if (this.lockBlend > 0.01) {
      // Enquadra os dois: o olhar vai um pouco na direção do alvo.
      const gap = this.lockAt.distanceTo(this.look);
      const high = foe ? Math.max(0, foe.alt - 2) : 0;
      this.look.lerp(this.lockAt, this.lockBlend * Math.min(0.3 + high * 0.04, (1.6 + high * 0.6) / Math.max(1, gap)));
    }
    // Ult gigante: o olhar sobe para mostrar o colosso, sem perder o herói de vista.
    this.awe += (this.spectacle.lens.want - this.awe) * ease(2.6);
    const scene=this.combat?.ults?.id;
    const elevation=scene==="piromante"?1.86:scene==="arqueiro"?1.24:scene ? .33 : 3.5;
    this.look.y += this.awe * elevation + (foe ? .15 : .83) * this.ruinLens;
    if (this.shake > 0) {
      const s = this.prefs.steady ? 0 : this.shake * 0.5;
      this.camera.position.x += Math.sin(this.t * 71) * s * 0.4;
      this.camera.position.y += Math.sin(this.t * 93) * s * 0.4;
      this.shake = Math.max(0, this.shake - dt * 1.4);
    }
    // Um único enquadramento para o impulso e a técnica, sem somar os dois zooms.
    this.punch = Math.max(this.punch * Math.exp(-dt * 7), this.spectacle.takeKick());
    const wind = this.prefs.steady ? 0 : Math.max(fast * 6 + (flight?.rush ?? 0) * 4, orbit * 4);
    const fovFlight = this.voyage ? 10 : flight && !skyDuel && !this.awe ? -6 : 0;
    const fov = this.baseFov + 9 * this.ruinLens + this.prefs.fov + (this.chorus?.fight ? (portrait ? 24 : 12) : this.eclipse?.active ? 19 : 0) + fovFlight - (this.puppets?.hang ?? 0) * 7 + Math.max(wind, this.awe * 14)
      + (this.sprinting && !this.prefs.steady ? 5 : 0) - this.punch * 9;
    if (Math.abs(fov - this.camera.fov) > 0.02) {
      this.camera.fov += (fov - this.camera.fov) * ease(5);
      this.camera.updateProjectionMatrix();
    }
    const tracked = !this.build && this.tempest?.locked && this.tempest.head;
    if (tracked) {
      // Leve correção no fim do giro. Durante a aproximação a mira ainda precisa
      // alcançar o alvo antes que o raio possa acertar.
      const target=this.lockAt.set(tracked.x,tracked.y,tracked.z);
      if(Math.abs(wrapAngle(Math.atan2(p.x-tracked.x,p.z-tracked.z)-this.camYaw))<.21 &&
        Math.abs(Math.atan2(p.y+1.2-tracked.y,Math.hypot(p.x-tracked.x,p.z-tracked.z))-this.camPitch)<.21)
        this.look.copy(target);
    }
    const lakeTarget = this.eclipse?.locked && !this.build && this.lakeView?.target;
    if (lakeTarget) {
      // Na mordida, manter o horizonte estável quando a cabeça passa pelo jogador.
      const d = Math.hypot(x-lakeTarget.x,z-lakeTarget.z);
      this.look.lerp(lakeTarget, THREE.MathUtils.smoothstep(d,3,11));
      // A mira segue os olhos. O enquadramento reserva espaço para o herói
      // e a marca de impacto mesmo quando a criatura fica quase vertical.
      const gap=Math.hypot(this.look.x-this.camera.position.x,this.look.z-this.camera.position.z);
      this.look.y=Math.min(this.look.y,this.camera.position.y+gap*.31);
      this.look.y=Math.max(this.look.y,this.camera.position.y-gap*(this.swim.below ? .86 : .44));
    }
    this.camera.lookAt(this.look);
    // Abaixo do chão a câmera não passa: dali para cima quem gira é o olhar, até o céu.
    if(this.voyage && angle>this.camPitch) this.camera.rotateX(angle-this.camPitch);
    if (!lakeTarget && this.camPitch < floorPitch) this.camera.rotateX(floorPitch - this.camPitch);
    if (flight && !this.prefs.steady) this.camera.rotateZ(flight.bank * .095);
    // Ao olhar para os pés, passe do ombro para a visão em primeira pessoa.
    // A rotação explícita preserva o rumo mesmo olhando exatamente a 90 graus.
    const down = this.lookingDown ? 1 : this.build && this.solidSelected ? THREE.MathUtils.smoothstep(this.camPitch, 1.03, FEET_PITCH) : 0;
    if (down) {
      this.camera.position.lerp(this.eye.set(p.x, y + 1.55, p.z), down);
      this.camera.quaternion.slerp(this.downView.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, this.camYaw).multiply(this.straightDown), down);
    }
    this.camera.updateMatrixWorld(true);
    this.hero.group.visible = this.camReal > 1 && down < 0.45;
    this.heroView.value.set(x, y + 1, z).applyMatrix4(this.camera.matrixWorldInverse);

    const eyeLock=lakeTarget && this.eclipse?.fighting && this.lakeView?.eye;
    if (eyeLock) this.lockAt.copy(eyeLock);
    this.lockMark.visible = foe !== null || !!tracked || !!eyeLock;
    if (foe || tracked || eyeLock) {
      this.lockMark.position.copy(this.lockAt);
      this.lockMark.quaternion.copy(this.camera.quaternion);
      this.lockMark.scale.setScalar(Math.max(0.6, this.camera.position.distanceTo(this.lockAt) * (eyeLock ? .085 : .13)));
    }
  }

  /** Gira a câmera: arrasto do dedo, volta para trás do herói ou alvo travado. */
  private turnCamera(ease: (rate: number) => number, foe: Mob | null) {
    const p = this.player;
    const target=this.encounter?.locked;
    if(target && target.hp>0 && !this.dragging) {
      const a=target.at;
      this.camYaw+=wrapAngle(Math.atan2(-a.x,-a.z)-this.camYaw)*ease(13);
      this.camPitch+=(Math.atan2(2.8-a.y,Math.hypot(a.x,a.z))-this.camPitch)*ease(13);
      this.owedYaw=this.owedPitch=0;
      return;
    }
    // Ao soltar a mira de uma patrulha, reencontre o destino sem tirar
    // o controle de quem ainda está girando a câmera ou atirando de lado.
    const dest = this.voyage?.destination;
    if (dest && !this.dragging && this.camFree <= 0 && !this.held("KeyQ") && !this.held("KeyY")) {
      const landing = this.voyage!.finalApproach;
      const planet = this.voyage!.worldDir;
      const yaw = Math.atan2(-dest.x, -dest.z);
      // Com a patrulha para trás, acompanhe de lado a desaceleração e
      // enquadre o horizonte do pouso sem uma inversão seca de câmera.
      const turn = THREE.MathUtils.euclideanModulo(Math.atan2(-planet.x, -planet.z) - yaw, Math.PI*2);
      const pitch = THREE.MathUtils.lerp(Math.atan2(-dest.y, Math.hypot(dest.x, dest.z)), -.048, landing);
      if (Math.abs(pitch) < 1.56) this.camYaw += wrapAngle(yaw + turn*landing - this.camYaw) * ease(4);
      this.camPitch += (pitch - this.camPitch) * ease(4);
    }
    const giant = this.chorus?.fight;
    if (giant && giant.age < 3.85 && !this.dragging && this.camFree<=0 && !this.build) {
      this.owedYaw=this.owedPitch=this.orbitPitch=0;
      this.recenter=false;
      const b=giant.center;
      this.camYaw+=wrapAngle(Math.atan2(p.x-b.x,p.z-b.z)-this.camYaw)*ease(4);
      this.camPitch+=((this.camera.aspect < .9 ? -.16 : -.21)-this.camPitch)*ease(3.5);
      return;
    }
    const lake = this.eclipse?.locked && !this.build && this.lakeView?.target;
    if (lake) {
      this.owedYaw=this.owedPitch=this.orbitPitch=0;
      this.recenter=false;
      const dx=p.x-lake.x, dz=p.z-lake.z, d=Math.hypot(dx,dz);
      this.camYaw+=wrapAngle(Math.atan2(dx,dz)-this.camYaw)*ease(6)*THREE.MathUtils.smoothstep(d,3,10);
      this.camPitch+=(THREE.MathUtils.clamp(Math.atan2(p.y+1.5-lake.y,d),-.078,.35)-this.camPitch)*ease(5);
      return;
    }
    const h=!this.build && this.tempest?.locked && this.tempest.head;
    if(h) {
      this.owedYaw=this.owedPitch=0;
      this.recenter=false;
      const theta=Math.atan2(p.x-h.x,p.z-h.z);
      this.camYaw+=wrapAngle(theta-this.camYaw)*ease(11);
      const pitch=Math.atan2(p.y+1.2-h.y,Math.hypot(p.x-h.x,p.z-h.z));
      this.camPitch+=(THREE.MathUtils.clamp(pitch,-1.35,1.35)-this.camPitch)*ease(11);
      return;
    }
    if (foe) {
      this.owedYaw = this.owedPitch = 0;
      this.recenter = false;
      const dx = foe.x - p.x;
      const dz = foe.z - p.z;
      const gap = Math.hypot(dx, dz);
      // Colado no alvo o ângulo muda rápido demais: a câmera afrouxa.
      const firm = Math.min(1, Math.max(0, (gap - 0.7) / 1.5));
      this.camYaw += wrapAngle(Math.atan2(-dx, -dz) - this.camYaw) * ease(7) * firm;
      const rise = Math.atan2(foe.y + foe.alt * 0.7 + foe.crown * foe.scale * 0.5 - (p.y + 1.2), Math.max(1.5, gap));
      if (this.camFree <= 0) this.lockTilt *= 1 - ease(2);
      const want = this.flying ? THREE.MathUtils.clamp(-rise + this.lockTilt, -1.35, 1.35)
        : Math.min(0.7, Math.max(foe.alt > 3 ? -0.14 : 0.02, 0.34 - rise * 0.6)) + this.lockTilt;
      this.camPitch += (want - this.camPitch) * ease(this.lockTilt ? 9 : 3.5);
      return;
    }
    if (this.recenter) {
      const off = wrapAngle(p.yaw - this.camYaw);
      this.camYaw += off * ease(10);
      this.camPitch += (CAM_PITCH - this.camPitch) * ease(10);
      if (Math.abs(off) < 0.02 || Math.abs(this.owedYaw) > 0.02) this.recenter = false;
    }
    this.lockTilt = 0;
    // Correr recentraliza a câmera só fora de um golpe.
    if (!this.flying && !this.build && this.prefs.follow && this.camPitch < ORBIT_LOW && this.camFree <= 0 && !this.dragging && this.planar > 2 && p.poseT <= 0) this.camPitch += (0.05 - this.camPitch) * ease(2.4);
    // O toque chega aos trancos; a câmera consome o que deve em poucos quadros.
    const k = ease(30);
    this.camYaw += this.owedYaw * k;
    this.owedYaw *= 1 - k;
    this.camPitch = Math.min(this.voyage ? 1.568 : LOOK_DOWN, Math.max(this.voyage ? -1.568 : this.eyeView ? -Math.PI / 2 : LOOK_UP, this.camPitch + this.owedPitch * k));
    this.owedPitch *= 1 - k;
  }

  /** Ladeira à frente: subindo a câmera baixa para ver o topo, descendo ela sobe. */
  private slopeAhead(x: number, y: number, z: number) {
    if (this.swim.afloat) return 0;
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
    return this.lockMob() ?? this.aimedMob(16) ?? this.nearestWild(6);
  }

  /** A cria debaixo da mira, até `range` blocos do herói. */
  private aimedMob(range: number): Mob | null {
    const p = this.player;
    const c = this.camera.position;
    const d = this.camera.getWorldDirection(this.ray);
    let best: Mob | null = null;
    let bestScore = Infinity;
    for (const m of this.mobs) {
      if (!m.alive || m.team !== "wild" || this.horde.gone(m) || m.asleep > 0.5) continue;
      const score = assistScore(c, d, p, m, range, !this.mouseControls);
      if (score >= bestScore || !this.inSight(m)) continue;
      bestScore = score;
      best = m;
    }
    return best;
  }

  private inSight(m: Mob) {
    const p = this.player;
    return lineOfSight(this.world,
      { x: p.x, y: p.y + 1.5 * p.visual / 1.08, z: p.z },
      { x: m.x, y: m.y + m.alt + m.crown * m.scale * 0.7, z: m.z });
  }

  /** `side`: 0 pega o mais central; -1 ou 1 pega o vizinho daquele lado da tela. */
  private lockDistance(m: Mob) {
    const p = this.player;
    return this.flying ? bodyDistance({x:p.x, y:p.y+1.1, z:p.z}, m) : Math.hypot(m.x-p.x, m.z-p.z);
  }

  private pickLock(range: number, side: -1 | 0 | 1): Mob | null {
    const p = this.player;
    let best: Mob | null = null;
    let score = 1e9;
    for (const m of this.mobs) {
      if (!m.alive || m.team !== "wild" || m.id === this.lock) continue;
      const dx = m.x - p.x;
      const dz = m.z - p.z;
      const dist = this.lockDistance(m);
      if (dist > range && (this.flying || m.id !== this.rival)) continue;
      const right = this.flying && Math.hypot(dx,dz) < .8 ? 0 : -wrapAngle(Math.atan2(-dx, -dz) - this.camYaw);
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
    if(this.voyage && this.encounter) {
      this.encounter.toggleLock(heading(this.camYaw,this.camPitch,this.skyAim));
      if(this.encounter.locked)this.audio.lock();
      return;
    }
    if (this.eclipse?.active && !this.build) {
      this.eclipse.locked=!this.eclipse.locked;
      if(this.eclipse.locked) this.audio.lock();
      return;
    }
    if(this.tempest?.hunting && !this.build) {
      this.tempest.locked=!this.tempest.locked;
      if(this.tempest.locked) this.audio.lock();
      return;
    }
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
    if (this.flying && this.lockDistance(m) > LOCK_RANGE + 5) {
      this.lock = -1;
      return;
    }
    this.hidden = this.inSight(m) ? 0 : this.hidden + dt;
    // Boss some no chão e no ar o tempo todo: a trava espera por ele.
    if (m.id === this.rival) return;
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
    if(this.spaceView && this.voyage?.onMoon && this.voyage.clearance<25) return this.spaceView.groundAt(this.voyage,x-this.player.x,z-this.player.z) > y-this.player.y-.36;
    if (y >= MAX_Y + 1) return false;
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

  private readonly downView = new THREE.Quaternion();
  private readonly straightDown = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

  /** A câmera e o raio partem dos olhos. Não há deslocamento de ombro nem giro automático. */
  private buildView() {
    const p = this.player;
    const snap = THREE.MathUtils.smoothstep(this.camPitch, 1.04, FEET_PITCH);
    const pitch = this.lookingDown ? Math.PI / 2 : THREE.MathUtils.lerp(this.camPitch, Math.PI / 2, snap);
    this.camera.position.set(p.x, p.y + 1.55, p.z);
    this.camera.rotation.set(-pitch, this.camYaw, 0, "YXZ");
    this.camera.updateMatrixWorld(true);
  }

  private directAim() {
    return this.stroke?.phase === "look" ? undefined : this.stroke?.direct?.point;
  }

  private aim(point = this.directAim(), preview = false) {
    this.ghost.visible = false;
    if (this.lookingDown && !point) {
      this.aimBelow();
      return;
    }
    this.ndc.set(point?.x ?? 0, point?.y ?? 0);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const o = this.raycaster.ray.origin;
    const d = this.raycaster.ray.direction;
    const dist = this.eyeView ? 0 : Math.min(this.camReal, o.distanceTo(this.focus));
    // Bancadas são objetos da cena, não blocos de terreno. Na interação
    // curta precisam interceptar o raio antes da parede atrás delas.
    const stations = this.onCraft && (this.req.place || (preview && !this.digHeld))
      && this.solidSelected && !this.steadyStep();
    const hit = traceBlock(o, d, this.eyeView ? 0 : Math.max(0.5, dist - 0.4), dist + 7,
      (x,y,z) => y >= MIN_Y && y < MAX_Y && (this.world.solid(x,y,z) || doorOpen(this.world.cell(x,y,z)) ||
        !!(stations && this.works.stationAt(x,y,z))),
      this.block === WATER_BLOCK ? (x,y,z) => this.world.waterSurface(x,y,z) ?? this.flow.surfaceAt(x,y,z)
        : this.block === LAVA_BLOCK ? (x,y,z) => this.lava.surfaceAt(x,y,z) : undefined);
    this.aimBreak = hit?.hit ?? null;
    const face = hit?.face;
    this.aimPlace = face && this.world.inBounds(face.x, face.y, face.z) ? face : null;
  }

  private get actionAtAim(): HudSnap["buildAction"] {
    if (this.aimBreak) {
      const { x, y, z } = this.aimBreak;
      const m = this.world.cell(x, y, z);
      if (isDoor(m) && !this.steadyStep()) return doorOpen(m) ? "Fechar" : "Abrir";
    }
    if (this.block === WATER_BLOCK || this.block === LAVA_BLOCK) return this.facingLiquid ? "Encher" : "Despejar";
    if (this.block === blockIndex("sementes")) return "Plantar";
    const c = this.aimBreak;
    if (c && this.onCraft && !this.steadyStep() &&
        (this.works.stationAt(c.x,c.y,c.z) || this.world.cell(c.x,c.y,c.z) === M.FURNACE)) return "Abrir";
    return this.atFeet ? "Subir" : "Colocar";
  }

  /** A permissão vale para a célula que vai mudar. Ela pode ficar do outro
   * lado da divisa em relação ao bloco atingido pela mira. */
  private buildIssue(hit: Cell, face: Cell | null, action: HudSnap["buildAction"], digging: boolean): string {
    const { x, y, z } = hit;
    if (digging) {
      const crop = this.save.crops?.some(row => row.key === cellKey(x,y,z));
      const law = crop ? this.works.may("place",x,y+1,z) : this.works.may("dig", x, y, z, this.digSight);
      return law.ok ? "" : law.why;
    }
    if (action === "Fechar" || (action === "Abrir" && isDoor(this.world.cell(x,y,z)))) return this.doorIssue(hit);
    if (action === "Abrir") return this.stationIssue(hit);
    if (action === "Encher") {
      if (!countOf(this.save, "balde")) return "Precisa de um balde vazio.";
      const water = this.block === WATER_BLOCK;
      if (water && this.waterKind(hit) === "stream") return "Siga até a nascente.";
      if (!water && this.world.cell(x,y,z) !== M.LAVA && this.lava.source(x,y,z) !== "player") return "Siga a lava até a fonte.";
      if (this.save.bag[this.block] >= STACK) return "Pilha cheia.";
      if (!water && this.world.cell(x,y,z) === M.LAVA && this.world.carved.size >= MAX_CARVED) return "Limite de escavações atingido.";
      const law = this.works.may("water",x,y,z);
      return law.ok ? "" : law.why;
    }
    if (action === "Plantar") {
      const law = this.works.may("place",x,y+1,z);
      if (!law.ok) return law.why;
      if (!soilForWheat(this.world.cell(x,y,z))) return "Mire em terra ou grama.";
      if (!this.world.inBounds(x,y+1,z) || this.world.solid(x,y+1,z) || isDoor(this.world.cell(x,y+1,z)) || this.flow.look(x,y+1,z) || this.lava.look(x,y+1,z)) return "Deixe espaço sobre a terra.";
      if (this.save.crops?.some(c => c.key === cellKey(x,y,z))) return "Já há trigo aqui.";
      if ((this.save.crops?.length ?? 0) >= MAX_FIELDS) return "Colha uma das plantações primeiro.";
      return this.save.bag[this.block] ? "" : "Sem sementes.";
    }
    if (!face) return "Mire em uma face livre.";
    if (action === "Subir") {
      if (this.swim.afloat) return "Apoie os pés no chão.";
      if (!this.world.inBounds(x,face.y+1,z)) return "Limite de altura atingido.";
      if (this.world.solid(x,face.y+2,z)) return "Libere espaço acima da cabeça.";
    }
    return this.placementIssue(face, action === "Subir");
  }

  private drawBuildAim() {
    this.blockOutline.visible = this.ghost.visible = false;
    this.faceMarker.hide();
    this.denied = "";
    if (!this.build || this.player.dead || this.paused || this.veiled) {
      this.aimBreak = this.aimPlace = null;
      return;
    }
    const point = this.directAim();
    this.aim(point, true);
    const hit = this.aimBreak, face = this.aimPlace;
    const action = this.buildAction = this.actionAtAim;
    const digging = this.digHeld && this.block !== WATER_BLOCK && this.block !== LAVA_BLOCK;
    if (hit) this.denied = this.buildIssue(hit, face, action, digging);
    const state = !hit ? "idle" : this.denied ? "blocked" : digging ? "dig" :
      action === "Colocar" || action === "Despejar" ? "place" : "use";
    this.sightOn = this.denied ? "nao" : hit ? "bloco" : "";
    const sight = this.buildSight;
    if (sight) {
      if (sight.dataset.state !== state) sight.dataset.state = state;
      if (point || sight.style.left) {
        sight.style.left = point ? (point.x + 1) * 50 + "%" : "";
        sight.style.top = point ? (1 - point.y) * 50 + "%" : "";
      }
    }
    if (!hit) return;
    this.blockOutline.position.set(hit.x + .5, hit.y + .5, hit.z + .5);
    this.blockOutline.visible = true;
    this.blockOutline.material.color.setHex(this.denied ? 0xff7867 : digging ? 0xffc25e : 0xfff5df);
    this.faceMarker.show(hit, face, state === "idle" ? "use" : state);
    if (face && state === "place") {
      const door = isDoorSlot(this.block);
      this.ghost.position.set(face.x + .5, face.y + (door ? 1 : .5), face.z + .5);
      this.ghost.scale.set(door && this.doorAlongZ ? .15 : 1, door ? 2 : 1, door && !this.doorAlongZ ? .15 : 1);
      this.ghost.visible = true;
    }
  }

  /** Um único número por alvo acompanha a rajada e some ao soltar o gatilho. */
  private volleyDamage(target: number, x: number, y: number, z: number, damage: number, critical: boolean) {
    const label = this.floaters?.find(f => f.volley?.target === target && f.volley.until > this.t);
    const total = (label?.volley?.total ?? 0) + Math.round(damage);
    critical ||= !!label?.volley?.critical;
    const text = (critical ? "✦ " : "") + total.toLocaleString("pt-BR");
    const color = critical ? "#ffe197" : "#affdff";
    const f = label ?? this.floatAt(x, y, z, text, color);
    if (!f) return;
    f.el.textContent = text;
    f.el.style.color = color;
    f.volley = { target, total, critical, until: this.t + .35 };
    f.x = x; f.y = y; f.z = z; f.life = .55;
  }

  private floatAt(x: number, y: number, z: number, text: string, color: string) {
    const el = document.createElement("div");
    el.className = "floater";
    el.textContent = text;
    el.style.color = color;
    this.floatRoot.appendChild(el);
    const value: Floater = { el, x, y, z, life: 0.85, vy: 1.1 };
    this.floaters.push(value);
    return value;
  }

  private placeFloaters(dt: number) {
    const w = this.viewW;
    const h = this.viewH;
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
    const w = this.viewW;
    const h = this.viewH;
    const padX = 22;
    const top = 78;
    const bottom = Math.min(h - 36, h * 0.72);
    const ranked = this.mobs
      .filter((m) => m.alive && m.team === "wild" && (this.rival < 0 || m.id === this.rival) && m.asleep <= 0
        && (!this.eclipse?.active || m.aggro || m.boss))
      .map((m) => ({ m, d: this.lockDistance(m) }))
      .filter((o) => o.d < 40)
      .sort((a, b) => a.d - b.d);
    let n = 0;
    const cx = w * 0.5;
    const cy = h * 0.4;
    // Na fogueira os inimigos distantes já aparecem no minimapa. Quem persegue continua marcado.
    const camp = Math.hypot(this.player.x - SPAWN_X, this.player.z - SPAWN_Z) < CAMP_R;
    for (const { m, d } of ranked) {
      if (camp && d > CAMP_R && !m.aggro && !m.boss) continue;
      if (n >= this.pings.length) break;
      this.proj.set(m.x, this.flying ? chestY(m) : m.y + 1.2, m.z).project(this.camera);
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
      el.style.background = RANK_COLOR[m.rank];
      el.style.transform = `translate(${cx + dx * t}px, ${cy + dy * t}px) translate(-50%, -50%)`;
    }
    for (let i = 0; i < this.pings.length; i++) {
      if (this.pingOn[i] === i < n) continue;
      this.pingOn[i] = i < n;
      this.pings[i].style.display = i < n ? "block" : "none";
    }
  }

  private drawMinimap() {
    const ctx = this.mapCanvas.getContext("2d");
    if (!ctx) return;
    const w = this.mapCanvas.width;
    if(this.voyage) {
      // Radar angular passivo. O centro corresponde à mira, a borda
      // corresponde ao hemisfério de trás, mesmo depois de cruzar os polos.
      const v=this.voyage, r=w*.5;
      const f=heading(this.camYaw,this.camPitch), side=new THREE.Vector3(Math.cos(this.camYaw),0,-Math.sin(this.camYaw));
      const up=side.clone().cross(f);
      ctx.save();ctx.translate(r,r);
      ctx.fillStyle="#071321";ctx.fillRect(-r,-r,w,w);
      const dot=(x:number,y:number,size:number,color:string,line=false)=>{
        ctx.beginPath();ctx.arc(x,y,size,0,Math.PI*2);
        if(line){ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke();}
        else {ctx.fillStyle=color;ctx.fill();}
      };
      for(const band of [.36,.7,.95])dot(0,0,r*band,"#284052",true);
      const mark=(dir:THREE.Vector3,size:number,color:string)=>{
        const dx=dir.dot(side),dy=-dir.dot(up),d=Math.hypot(dx,dy);
        const angle=Math.atan2(d,dir.dot(f));
        const reach=(r-size-7)*Math.sqrt(angle/Math.PI);
        const x=d>1e-6?dx*reach/d:0,y=d>1e-6?dy*reach/d:reach;
        dot(x,y,size+2,"#04101e");dot(x,y,size,color);
      };
      if (v.course && this.flightSky) {
        this.flightSky.drawDeparture(ctx, v, r);
        for (const a of this.encounter?.actors ?? []) {
          if (a.kind === "rock" && a.hp > 0 && a.at.dot(f) > 0) mark(a.at, 2, "#ffb363");
        }
      } else {
        mark(v.sunDir,7,"#ffb849");mark(v.worldDir,10,"#43bafa");mark(v.moonDir,8,"#dce8fd");
        dot(0,0,3,"#ffffff");
      }
      for(const a of this.encounter?.actors??[])if(a.kind==="ship" && a.hp>0)mark(a.at,5,"#ff6049");
      ctx.restore();
      return;
    }
    const p = this.player;
    const k = w / MAP_SPAN;
    const left = p.x - MAP_SPAN / 2;
    const top = p.z - MAP_SPAN / 2;
    // O recorte circular precisa de margem para o símbolo inteiro, até nas diagonais.
    // Mantém a escala do terreno e só aproxima da borda os marcadores que sairiam dela.
    const round = this.prefs.compactHud;
    const marker = (dx: number, dz: number, inset: number): [number, number] => {
      const distance = round ? Math.hypot(dx, dz) : Math.max(Math.abs(dx), Math.abs(dz));
      const radius = w / 2 - inset - (round ? 4 : 0);
      const f = Math.min(1, radius / Math.max(1, distance));
      return [w / 2 + dx * f, w / 2 + dz * f];
    };
    ctx.fillStyle = "#2c6076";
    ctx.fillRect(0, 0, w, w);
    this.terrain.drawMap(ctx, left, top, MAP_SPAN, w);
    for (const r of Object.values(this.save.rivals ?? {})) {
      if (!r) continue;
      ctx.strokeStyle = "#f8adff";
      ctx.strokeRect((r.x-left)*k-3,(r.z-top)*k-3,6,6);
      if (this.save.victories?.includes("trevas")) {
        ctx.beginPath();ctx.moveTo(w/2,w/2);ctx.lineTo((r.x-left)*k,(r.z-top)*k);ctx.stroke();
      }
    }
    for (const m of this.mobs) {
      // O secreto não se entrega no mapa enquanto dorme.
      if (!m.alive || m.team !== "wild" || (m.boss?.secret && m.asleep > 0.5)) continue;
      ctx.fillStyle = RANK_COLOR[m.rank];
      ctx.fillRect((m.x - left) * k - 1.5, (m.z - top) * k - 1.5, 3, 3);
      if (this.calmAt(p) && this.save.victories?.includes("floresta") && m.kind.startsWith("lobo")) {
        ctx.strokeStyle="#ffcd87";ctx.beginPath();ctx.moveTo(w/2,w/2);ctx.lineTo((m.x-left)*k,(m.z-top)*k);ctx.stroke();
      }
    }
    if (this.eclipse?.active && this.lakeView) {
      const eye=this.lakeView.eye;
      ctx.fillStyle="#78ffed";
      ctx.beginPath();
      ctx.arc((eye.x-left)*k,(eye.z-top)*k,4,0,Math.PI*2);
      ctx.fill();
    }
    const drawDragon = () => {
      const dragon = this.tempest?.head;
      if (!dragon || !this.flying) return;
      ctx.save();
      ctx.translate(...marker((dragon.x - p.x) * k, (dragon.z - p.z) * k, 7));
      if (round) ctx.lineJoin = "round";
      ctx.fillStyle="#74faff";ctx.strokeStyle="#10233d";ctx.lineWidth=1.6;
      ctx.beginPath();ctx.moveTo(3,-8);ctx.lineTo(-6,1);ctx.lineTo(-1,1);
      ctx.lineTo(-3,8);ctx.lineTo(6,-1);ctx.lineTo(1,-1);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    };
    if (!round) drawDragon();
    // Covis perto daqui: losango cheio se o boss está lá, escuro se foi vencido há pouco.
    for (const l of this.horde.lairs()) {
      let x = (l.x - left) * k;
      let y = (l.z - top) * k;
      if (x < 4 || y < 4 || x > w - 4 || y > w - 4) continue;
      if (round) [x, y] = marker(x - w / 2, y - w / 2, 4);
      ctx.beginPath();
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x + 4, y);
      ctx.lineTo(x, y + 5);
      ctx.lineTo(x - 4, y);
      ctx.closePath();
      ctx.strokeStyle = "#14120e";
      ctx.fillStyle = l.awake ? RANK_COLOR[l.boss.rank] : "rgba(20,18,14,0.5)";
      ctx.fill();
      ctx.stroke();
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
      ctx.save();
      ctx.translate(...marker(dx, dz, 6));
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#14100c";
      ctx.fillRect(-5, -5, 10, 10);
      ctx.fillStyle = SITE_COLOR[s.id];
      ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
      ctx.restore();
    }
    ctx.save();
    if (!this.below) for (const c of this.residents.contacts) {
      let x = (c.x - left) * k, y = (c.z - top) * k;
      if (x < 3 || y < 3 || x > w - 3 || y > w - 3) continue;
      const portal = c.kind === "gate";
      if (round && portal) [x, y] = marker(x - w / 2, y - w / 2, 3);
      ctx.beginPath();
      ctx.arc(x, y, portal ? 4 : 2.6, 0, Math.PI * 2);
      ctx.fillStyle = portal ? "#191212" : c.id === "dario" && this.save.dispatch === "levando" ? "#ffb84d" : c.kind === "guard" ? "#96c7ff" : "#fff4c9";
      ctx.strokeStyle = portal ? "#" + c.color.toString(16).padStart(6, "0") : "#201a15";
      ctx.lineWidth = portal ? 2 : 1;
      ctx.fill();
      ctx.stroke();
    }
    if (!this.below && this.world.useSky) for (const s of SKY_ISLANDS)
      drawSkyMarker(ctx,(s.x+.5-left)*k,(s.z+.5-top)*k,7);
    // O raio tem prioridade quando uma construção aponta na mesma direção.
    if (round) drawDragon();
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

  frontierStops() {
    return this.world.frontierStops();
  }

  /** O que o mapa grande precisa para se desenhar. */
  mapView() {
    return { islands: !this.below && this.world.useSky ? SKY_ISLANDS : [], paint: this.terrain.drawAtlas.bind(this.terrain), caves: (this.mouthList ??= this.world.entrances()), x: this.player.x, z: this.player.z, yaw: this.player.yaw };
  }

  closeAtlas() {
    this.terrain.closeAtlas();
  }

  /** Covis de boss que o mapa mostra. */
  lairs() {
    return this.horde.lairs();
  }

  async startHunt(region: CoreBiomeId, mode: Mode) {
    if (this.below) return;
    const p = this.player;
    if (p.dead || this.horde.rival() || !this.calmAt(p)) return;
    if (mode === "training" && (!OWNER_EDITION || !this.save.victories?.includes("sagrado"))) return;
    if (mode === "training") region = "sagrado";
    const rival = mode === "rival" ? this.save.rivals?.[region] : undefined;
    if (mode === "rival" && !rival) return;
    const ticket = ++this.huntRequest;
    const kind = rival?.kind ?? (mode === "lesson" ? hunts[region].lesson : hunts[region].kind);
    if (hasBossModel(kind) && !bossReady(kind)) {
      this.say("Preparando " + defOf(kind).name + "…");
      try {
        await prepareBoss(kind);
      } catch {
        if (!this.disposed && ticket === this.huntRequest)
          this.say("Não foi possível carregar o chefe. Tente a caçada outra vez.");
        return;
      }
      if (this.disposed || ticket !== this.huntRequest || p.dead || !this.calmAt(p) ||
          this.horde.rival() || !bossReady(kind)) return;
    }
    const lair = this.world.lairs.find(l=>l.biome===region)!;
    // Reuse the flat biome arena, never the obsolete 112-block map coordinates.
    const center = { x: lair.x, z: lair.z };
    const clear = (q:{x:number;z:number}) => {
      const y = this.world.standY(q.x,q.z);
      return y!==null && !this.world.isWater(Math.floor(q.x),y,Math.floor(q.z)) ? {...q,y} : null;
    };
    const origin = clear(center);
    // Entrada oblíqua para o pilar de cobertura não tapar o chefe na câmera.
    const directions = [0.42,-0.42,0,1,-1,2,-2,3,-3,4];
    const entry = origin && directions.map(i=>clear(offset(center,Math.PI+i*Math.PI/4,mode === "boss" ? 8 : 4.5)))
      .find(q=>q && Math.abs(q.y-origin.y)<=1 && this.world.sees(q.x,q.y+1,q.z,origin.x,origin.y+1,origin.z));
    if (!origin || !entry) {this.say("A entrada da arena está obstruída.");return;}
    this.resetConstruction();
    this.build = false;
    this.combat.clear();
    for (const bolt of this.bolts) bolt.alive = false;
    this.holdTool(null);
    this.terrain.warm(entry.x,entry.z);
    this.putPlayer(entry.x,entry.z);
    p.yaw = p.face = this.camYaw = facing(entry, origin);
    this.camPitch=0.42;
    if (mode === "training") this.save.bell = true;
    this.horde.beginHunt(region,mode,origin);
    if (mode === "boss") this.debut = kind;
    this.lock = this.horde.rival()!.id;
    this.rival = this.lock;
    this.hidden=0;
    this.pace.hush(3);
    this.say(mode === "lesson" ? "Segure o ataque e solte para um golpe pesado" : OWNER_EDITION && mode === "training" ? "Treino sem dano" : this.horde.rival()!.name);
    this.persist();
  }

  leaveHunt() {
    if (!this.horde.hunts.active || this.player.dead) return;
    this.debut = "";
    this.horde.clearPopulation();
    this.resetConstruction();
    this.build = false;
    this.travel(SPAWN_X,SPAWN_Z,0);
    const result=this.pendingReturn;
    this.pendingReturn="";
    this.say(result || "De volta à fogueira");
  }

  useRelic(region: CoreBiomeId) {
    if (!this.build || this.t < this.relicReady || !this.save.victories?.includes(region)) return;
    const p=this.player;
    const q=offset(p,p.yaw,2);
    if (region === "vulcao" || region === "deserto") {
      if (!this.horde.hunts.active) return this.say("Use a cobertura em uma caçada.");
      this.horde.hunts.pillar(q,region === "vulcao" ? "escoria" : "argila");
    } else if (region === "pantano" || region === "gelo") {
      for(let i=1;i<=(region === "gelo"?1:3);i++) {
        const x=Math.floor(p.x)-Math.round(Math.sin(p.yaw))*i;
        const z=Math.floor(p.z)-Math.round(Math.cos(p.yaw))*i;
        const y=Math.floor(p.y);
        if(!this.works.may("place",x,y,z).ok)break;
        if(this.world.placeCell(x,y,z,blockIndex(region === "gelo" ? "gelo" : "madeira"))) this.terrain.touch(x,z);
      }
    }
    this.relicReady=this.t+3;
    this.say(hunts[region].reward);
  }

  nearby() {
    if (this.below || this.player.dead || this.build || this.horde.rival()) return undefined;
    return contactAt(this.world, this.player, this.residents.visits);
  }

  excursions() {
    const source = this.nearby();
    return source?.kind === "gate" ? routes(this.world, source) : [];
  }

  interact(id: string, destination?: string): Done {
    const source = this.nearby();
    if (!source || source.id !== id) return { ok: false, text: "Aproxime-se novamente." };
    if (source.kind !== "gate") return this.act(() => transact(source, this.save, destination), source.kind === "vault" ? "loot" : source.offer ? "trade" : "talk");
    const target = GATES.find((g) => g.id === destination && g !== source)
      ?? routes(this.world, source).find((r) => r.id === destination);
    if (!target) return { ok: false, text: "Escolha outro destino." };
    const point = "r" in target ? arrive(this.world, target) : landing(this.world, target);
    if (!point) return { ok: false, text: "A saída deste portal está obstruída." };
    this.travel(point.x, point.z, point.yaw);
    this.audio.portal();
    this.say(target.name);
    return { ok: true, text: target.name };
  }

  /** Leva o herói até um lugar do mapa. */
  travel(x: number, z: number, yaw: number, y?: number) {
    this.huntRequest++;
    if (this.player.dead) return;
    if (this.horde.rival()) {
      this.say("A névoa não deixa sair");
      return;
    }
    this.leaveEclipse();
    this.combat.clear();
    for (const bolt of this.bolts) bolt.alive = false;
    this.terrain.warm(x, z, y);
    this.putPlayer(x, z);
    if (y !== undefined) this.player.y = this.player.oy = y;
    this.horde.bakeAll();
    this.pace.hush(3);
    this.player.yaw = this.player.face = yaw;
    this.camYaw = yaw;
    this.player.invuln = Math.max(this.player.invuln, 2);
    for (const m of this.mobs) if (m.alive && m.team === "wild" && !m.boss) this.horde.relocate(m, true);
    this.persist();
  }

  /* ---------- o avesso do mundo ---------- */

  private calmAt(q: { x: number; y: number; z: number }) {
    return !this.voyage && !this.below && refuge(q, CAMP);
  }

  /** Começa a travessia. O mundo atual continua desenhado até a tela fechar. */
  cross(inward: boolean) {
    if (this.turning > 0 || this.crossed || inward === this.below) return;
    this.turning = 1e-3;
    this.inward = inward;
    this.resetIntent();
    this.combat.clear();
    this.audio.portal();
    this.audio.drum(false);
    this.pushHud(true);
  }

  /** Um passo da travessia. Devolve true enquanto nada mais deve andar. */
  private turnOver(dt: number) {
    if (this.crossed) return true;
    this.player.ox = this.player.x;
    this.player.oy = this.player.y + this.player.lift;
    this.player.oz = this.player.z;
    this.turning = Math.min(1, this.turning + dt / TURN_TIME);
    if (this.turning < 1) return true;
    // Guarde as obras antes de trocar de mundo. Uma falha não deve deixar
    // o jogador preso no vazio ou substituir uma partida aberta em outra aba.
    if (!this.below && !this.persist()) return this.cancelCrossing();
    const { save, player: p } = this;
    if (p.dead) p.hp = p.maxHp;
    p.dead = false;
    const u = under(save);
    u.on = this.inward;
    if (this.inward) u.falls++;
    save.x = SPAWN_X;
    save.y = SPAWN_Y;
    save.z = SPAWN_Z;
    if (this.flight) save.inFlight = false;
    this.crossed = true;
    if (!this.persist()) {
      u.on = this.below;
      if (this.inward) u.falls--;
      return this.cancelCrossing();
    }
    this.onCross?.(this.inward);
    return true;
  }

  private cancelCrossing() {
    this.turning = this.relit = 0;
    this.crossed = this.relighting = false;
    this.putPlayer(SPAWN_X, SPAWN_Z);
    this.player.invuln = 2.2;
    this.say("Travessia interrompida. Falha ao salvar. Verifique o espaço e as outras abas do jogo.");
    this.pushHud(true);
    return true;
  }

  private byFire() {
    const p = this.player;
    return Math.hypot(p.x - CAMP.x - 1.4, p.z - CAMP.z - 0.2) < 3.2 && Math.abs(p.y - CAMP.y) < 2.5;
  }

  /** Reacender a fogueira apagada é a saída sem morrer. */
  relight() {
    if (!this.below || isCorruptionTrial(this.save) || isChorusTrial(this.save) || this.player.dead || !this.byFire()) return;
    if (this.chorus?.fight) return this.say("Até as cinzas se apagaram.");
    if (this.puppets?.bare || this.puppeteer?.alive) return this.say("Agora não. Tem alguém atrás de você.");
    this.relighting = true;
    this.audio.chip(false);
  }

  private tell(text: string, kind: FeedLine["kind"], hold = 7) {
    this.feed.push({ id: ++this.feedN, text, kind, until: this.t + hold });
    if (this.feed.length > 5) this.feed.shift();
  }

  replyUnder(value: string) {
    if (this.player.dead || !this.below || this.turning || this.kicked) return;
    if (this.chorus?.reply(value)) this.pushHud(true);
  }

  skipChorus(to: Parameters<Chorus["skip"]>[0]) {
    if (!isChorusTrial(this.save)) return;
    this.feed.length=0;
    this.chorus?.skip(to);
  }

  private hitChorus(q: {x:number;y:number;z:number}, power:number, test=false) {
    const fight=this.chorus?.fight;
    if (!fight || (test && fight.hitDistance(q,{x:0,y:0,z:0})!==0)) return false;
    const damage=fight.strike(power);
    if (!damage) return false;
    this.bursts.emit(q.x,q.y,q.z,{n:9,color:0xff4c3f,size:.48,speed:4,up:2.5,life:.45,spread:.7});
    this.volleyDamage(-2,q.x,q.y+1,q.z,damage,false);
    return true;
  }

  private openChorus() {
    const trial=isChorusTrial(this.save), p=this.player;
    const v=this.chorusView=new ChorusView(this.scene);
    this.chorus=new Chorus({
      hero:p, yaw:()=>this.camYaw, airborne:()=>this.flying,
      ground:(x,z)=>{
        if(!this.world.has(x,z))return null;
        const y=this.world.standY(x,z);
        return y===null||y<WATER||this.lava.look(Math.floor(x),y,Math.floor(z))?null:y;
      },
      clear:(a,b)=>!traceBlock(a,{x:b.x-a.x,y:b.y-a.y,z:b.z-a.z},0,1,
        (x,y,z)=>y<MAX_Y && this.world.solid(x,y,z)),
      move:(q,dx,dz,air)=>{
        if(air){
          const y=q.y+(p.y-q.y)*.06;
          if(this.flightRoom(q.x+dx,y,q.z+dz)){q.x+=dx;q.z+=dz;q.y=y;}
        }else{
          const x=q.x,z=q.z;
          this.slide(q,dx,dz,HERO_R);
          const y=this.world.floorY(q.x,q.z,q.y+1.05,true);
          if(Math.abs(y-q.y)>2||y<WATER){q.x=x;q.z=z;}
          else q.y=y;
        }
      },
      dress:i=>v.dress(this.save.soul,i,this.chorus!.name),
      ready:()=>v.ready,
      line:(s,k,n)=>{this.tell(s,k,n);if(k!=="eu")this.audio.talk();},
      panel:which=>{if(!this.paused && !this.veiled) this.onIntrusion?.(which);},
      cry:(at,part)=>{
        void v.voice.play(this.audio.effectBus(),at,part);
        const x=at.x-p.x,z=at.z-p.z;
        const side=Math.cos(this.camYaw)*x-Math.sin(this.camYaw)*z;
        const depth=Math.sin(this.camYaw)*x+Math.cos(this.camYaw)*z;
        const where=Math.abs(side)>Math.abs(depth)?side>0?"à direita":"à esquerda":depth>0?"atrás de você":"à frente";
        this.caption=(part===2?"“Tem alguém aí?”":"“Socorro!”")+" · "+where;
        this.captionUntil=this.t+3.3;
      },
      cue:event=>{
        const a=this.audio;
        if(event==="mute"){v.voice.stop();this.captionUntil=0;return;}
        if(event==="rise"){
          this.lock=-1;this.camFree=0;
          if(this.build)this.setBuild(false);
          a.roar(.24);a.boom(.48);this.shake=.52;
        }else if(event==="snap"){a.snap();a.drum(false);this.shake=.34;}
        else if(event==="spell"){a.warn();a.cast(true);}
        else if(event==="fire"){a.boom(.73);a.breath(1.55);this.shake=.35;}
        else if(event==="hit"){a.roar(.47);this.shake=.61;}
        else {a.signal("crack");a.drum(false);this.shake=.2;}
      },
      shove:(dx,dz)=>{
        if(p.dead||p.rollT>0||p.dashT>0)return;
        if(!this.flying && Math.abs(this.world.floorY(p.x+dx,p.z+dz,p.y+1.05,true)-p.y)>1.08)return;
        this.slide(p,dx,dz,HERO_R);
      },
      wound:(fraction,cause)=>{
        if(this.rollSafe() || p.dead)return;
        // No ensaio dá para ver a expulsão mesmo sem esquivar dos feitiços.
        const damage=Math.min(Math.ceil(p.maxHp*fraction),trial?Math.floor(p.hp-1):Infinity);
        if(damage>0)this.hurtPlayer(damage,null,false,cause);
      },
      caught:reason=>this.killPlayer(reason),
      disconnect:()=>{
        if(p.dead || this.kicked)return;
        this.kicked=this.paused=true;
        this.resetIntent();this.releaseMouse();
        this.combat.clear();
        delete under(this.save).chorus;
        this.audio.snap();this.audio.menu();
        this.onDisconnect?.(this.persist());
      },
    },under(this.save).chorus??={},trial);
  }


  private openCorruption() {
    const p = this.player, drill = isCorruptionTrial(this.save);
    this.watch = new CorruptionWatch(this.world, new FalseRuin(this.scene, this.world, this.terrain), {
      spawn: (kind, at, rank, level) => this.horde.loose(kind,
        rank ?? puppeteerRank(Math.ceil(p.level * .7)), level ?? Math.min(10, Math.ceil(p.level * .6)), at),
      retire: m => {
        if (this.lock === m.id) this.lock = -1;
        this.horde.dismissUnder(m);
      },
      damage: (m, amount) => this.hurtPlayer(drill ? Math.min(Math.max(0,p.hp-1),amount) : amount, m),
      effect: (event, m) => {
        const tint=m.def.look.g, {x,y,z}=m;
        if (event==="arm") { this.audio.warn(); this.audio.drum(true); }
        if (event==="reveal" || event==="hide") {
          this.audio.signal("crack");
          if (event==="reveal") {
            if (drill) this.feed.length = 0;
            this.audio.roar(.65);
            this.shake=Math.max(this.shake,.19);
          }
          this.bursts.emit(x,y+1.1,z,{n:28,color:0x997f79,size:.38,speed:2.7,up:2.6,life:.96,spread:2.2,fall:5});
        }
        if (event==="step" || event==="bounce") {
          if (event==="bounce") this.audio.chip(false);
          this.bursts.emit(x,y+.16,z,{n:6,color:0x826376,size:.2,speed:1.2,up:1.1,life:.46,spread:.34,fall:4});
        }
        if (event==="strike") {
          this.audio.swing(true);
          for(let i=-6;i<=6;i++) {
            const a=m.face+.19*i;
            this.bursts.emit(x-3.7*Math.sin(a),y+.6,z-3.7*Math.cos(a),
              {n:3,color:tint,size:.17,speed:1.8,up:2.8,life:.41,spread:.22,fall:6});
          }
        }
        if (event==="fuse") { this.audio.warn(); this.audio.snap(); }
        if (event==="burst") {
          this.audio.boom(m.kind==="saltadorMinerio"?.72:1.1);
          this.shake=Math.max(this.shake,Math.max(0,.42-.046*Math.hypot(x-p.x,z-p.z)));
          this.bursts.emit(x,y+.53,z,{n:33,color:tint,size:.29,speed:6.4,up:4,life:.68,spread:.4,fall:9});
          this.bursts.emit(x,y+.4,z,{n:16,color:0xffefd0,size:.19,speed:5.1,up:4,life:.35,spread:.2,fall:4});
          this.bursts.emit(x,y+.2,z,{n:16,color:m.def.look.b,size:.46,speed:2.8,up:2.6,life:.92,spread:.55,fall:3});
          this.horde.fx.pillar(x,y,z,m.def.range*.55,2.3,tint,.36);
          if (m.kind==="saltadorGelo" || m.kind==="saltadorCristal")
            this.horde.fx.erupt(x,y,z,m.def.range*.73,tint,1.25);
        }
      },
      hint: line => {
        if (drill) this.feed.length=0;
        this.tell(line, "dica", 6);
      },
      seen: at => this.exposed(at.x, at.y, at.z),
      lava: at => !!this.lava.look(Math.floor(at.x),at.y,Math.floor(at.z)),
      random: Math.random,
    }, drill);
  }

  restartCorruption() {
    if (!this.below || !isCorruptionTrial(this.save)) return;
    this.watch?.dispose();
    this.combat.clear();
    this.horde.clearPopulation();
    this.feed.length=0;
    this.lock=-1;
    this.putPlayer(626.5,436.5);
    this.camYaw=this.player.yaw=this.player.face=0;
    this.camPitch=-.075;
    this.camDist=6.8;
    this.player.hp=this.player.maxHp;
    this.openCorruption();
  }

  private openUnder() {
    const mem = under(this.save);
    this.openChorus();
    this.openCorruption();
    this.ruinsFX = new UnderEffects(this.scene, this.world, this.air.sky);
    const cathedral = this.world.ruinsNear(SPAWN_X, SPAWN_Z, 64).find(s => s.kind === "catedral");
    if (isCorruptionTrial(this.save)) {
      this.camYaw = this.player.yaw = this.player.face = 0;
      this.camPitch = -.075;
      this.camDist = 6.8;
    } else if (cathedral) {
      this.camYaw = this.player.yaw = this.player.face = Math.atan2(SPAWN_X - cathedral.x - 0.5, SPAWN_Z - cathedral.z - 0.5);
      this.camPitch = 0.09;
    }
    this.overhead = new HangingWorld(this.scene, this.world, this.tier >= 2 ? 260 : 900, this.terrain.fracture);
    this.puppetView = new PuppetView(this.scene);
    const view = this.puppetView;
    this.puppets = new Puppets({
      random: Math.random,
      hero: () => this.player,
      flying: () => this.flying,
      sinceRoll: () => (this.player.rollT > 0 || this.player.dashT > 0 ? 0 : this.t - this.rolledAt),
      houses: () => this.haunts(),
      ground: (x, z) => {
        if (!this.world.has(x, z)) return null;
        const y = this.world.standY(x, z);
        return y === null || y < WATER || this.lava.look(Math.floor(x), y, Math.floor(z)) ? null : y;
      },
      move: (b, dx, dz) => {
        this.slide(b, dx, dz, HERO_R);
        b.y = this.world.floorY(b.x, b.z, b.y + 1.05, true);
      },
      seen: (q) => this.exposed(q.x, q.y, q.z),
      cast: (husk) => (husk ? this.save.soul : { ...this.save.soul, ...ROSTER[Math.floor(Math.random() * ROSTER.length)] }),
      dress: (soul) => view.dress(soul),
      dressed: () => view.ready,
      line: (what, name) => {
        this.audio.ui("open");
        this.tell(what === "entrou" ? `${name} entrou na partida` : `${name} saiu da partida`, what);
      },
      on: (event) => this.puppetCue(event),
      loose: (at) => {
        const m = this.horde.loose("titereiro", puppeteerRank(this.player.level), 3 + Math.min(6, mem.wins), at);
        // Quem rolou ganha a abertura: ele cai mal.
        m.daze = 1.5;
        this.puppeteer = m;
      },
      fighting: () => {
        const m = this.puppeteer;
        if (!m?.alive) return false;
        if (Math.hypot(m.x - this.player.x, m.z - this.player.z) < 90) return true;
        this.horde.dismissUnder(m);
        this.puppeteer = null;
        return "fugiu";
      },
    }, mem);
  }

  private hauntsAt = { x: Infinity, z: Infinity };
  private hauntList: House[] = [];
  /** A vila da fogueira e as ruínas pequenas em volta de quem anda. */
  private haunts(): readonly House[] {
    const p = this.player;
    if (Math.hypot(p.x - this.hauntsAt.x, p.z - this.hauntsAt.z) > 16) {
      this.hauntsAt = { x: p.x, z: p.z };
      this.hauntList = this.world.minisIn(Math.floor(p.x) - 60, Math.floor(p.z) - 60, Math.floor(p.x) + 60, Math.floor(p.z) + 60).filter((h) => h.r <= 12 && !h.kind);
    }
    return this.hauntList;
  }

  /** Som, tremor e consequência de cada batida da cena. */
  private puppetCue(event: "vulto" | "vira" | "revela" | "arma" | "erra" | "some" | "mata" | "vence") {
    const { player: p, audio } = this;
    const b = this.puppets!.body;
    if (event === "vulto") audio.signal("crack");
    else if (event === "vira") {
      audio.drum(false);
      audio.signal("crack");
    } else if (event === "revela") {
      this.omenAt = this.t;
      this.build = false;
      audio.stagger();
      audio.roar(1.7);
      this.shake = Math.max(this.shake, 0.35);
      this.lock = -1;
      this.pushHud(true);
    } else if (event === "arma") {
      audio.warn();
      audio.drum(true);
      this.pushHud(true);
    } else if (event === "erra") {
      this.puppetView!.drop();
      audio.boom(0.7);
      this.shake = Math.max(this.shake, 0.6);
      this.bursts.emit(p.x, p.y + 0.2, p.z, { n: 22, color: 0x8c8488, size: 0.3, speed: 3.4, up: 1.8, life: 0.7, spread: 0.7, fall: 4 });
      this.say("Você rolou a tempo. O Titereiro caiu no chão.");
    } else if (event === "some") {
      audio.blink();
      this.bursts.emit(b.x, b.y + 1, b.z, { n: 34, color: 0x2a2430, size: 0.42, speed: 1.4, up: 1.2, life: 1.2, spread: 0.5 });
      this.bursts.emit(b.x, b.y + 1, b.z, { n: 12, color: 0xe4dcf4, size: 0.08, speed: 1.2, up: 2.4, life: 1.4, spread: 0.4 });
    } else if (event === "mata") {
      audio.roar(1.2);
      this.shake = 0.7;
      this.bursts.emit(p.x, p.y + 1, p.z, { n: 40, color: 0x2a2430, size: 0.45, speed: 2.2, up: 1.6, life: 1.3, spread: 0.6 });
      this.tell("Você saiu da partida", "saiu");
      this.killPlayer("Não era um jogador. Agora ele tem o seu rosto.");
    } else {
      const kept = earnThread(this.save);
      this.puppeteer = null;
      this.say(kept ? "Você ficou com um Fio do Titereiro." : "Você já leva três fios.");
      audio.triumph();
      this.persist();
    }
  }

  private stepUnder(dt: number) {
    const p = this.player;
    for (let i=this.feed.length-1;i>=0;i--) if(this.feed[i].until<this.t)this.feed.splice(i,1);
    const chorus=this.chorus!;
    if (!this.turning && !p.dead && !document.hidden && !this.veiled && !isCorruptionTrial(this.save)) chorus.step(dt);
    if (this.kicked || p.dead) { this.watch!.step(0,p,true); return; }
    const puppets = this.puppets!;
    const sceneBusy = chorus.trial || !!chorus.fight || puppets.stage !== "espera" && puppets.stage !== "passeia";
    const occupied = this.watch!.step(dt,p,sceneBusy);
    // O Titereiro mantém sua luta e seus fios nos intervalos do primeiro ato.
    // Um disfarce antigo não pode perseguir o jogador no meio de um convite.
    const early = !chorus.trial && chorus.seconds>400 && chorus.seconds<1480 && !chorus.active && !this.byFire();
    if (!occupied && (this.summonPuppet || puppets.stage==="luta" || puppets.bare ||
          (early && (puppets.stage!=="espera" || this.t % 240 > 165)))) {
      puppets.step(dt);
      if (puppets.stage==="espera") this.summonPuppet=false;
    } else if (!early && !this.summonPuppet && !puppets.bare && puppets.stage!=="luta" && puppets.stage!=="espera") {
      puppets.withdraw();
    }
    if (this.puppets!.bare && !p.dead) {
      // A câmera vira sozinha: ninguém pode morrer sem ter visto o que era.
      const b = this.puppets!.body;
      const off = Math.atan2(p.x - b.x, p.z - b.z) - this.camYaw;
      const k = 1 - Math.exp(-dt * 8);
      this.camYaw += Math.atan2(Math.sin(off), Math.cos(off)) * k;
      this.camPitch += (0.06 - this.camPitch) * k;
    }
    if (this.relighting) {
      if (chorus.fight || p.dead || !this.byFire() || this.planar > 0.6 || p.hurt > 0 || this.puppets!.bare) this.relighting = false;
      else if ((this.relit += dt) >= RELIGHT) {
        this.relit = RELIGHT;
        this.relighting = false;
        this.cross(false);
      }
    } else if (this.turning <= 0) this.relit = Math.max(0, this.relit - dt * 1.5);
    // Na chegada, o jogo diz como se sai. Depois disso, silêncio.
    if (OWNER_EDITION && !this.greeted && chorus.trial && this.t > .35) {
      this.greeted=true;
      this.tell(this.mouseControls?"Ensaio · M para escolher a cena":"Ensaio · Escolha uma cena no menu","dica",6);
    }
    if (!this.greeted && !isCorruptionTrial(this.save) && this.t > 1.2 && !chorus.trial) {
      this.greeted = true;
      this.tell("É Valdória, muito tempo depois", "dica", 9);
      this.tell("Reacenda a fogueira para voltar", "dica", 9);
    }
  }
  private greeted = false;

  /** Só na edição do dono: ir, voltar e chamar a cena sem cavar até o fim do mundo. */
  testUnder(what: "atravessar" | "fantoche") {
    if (!isDeveloper(this.save.soul)) return;
    if (what === "atravessar") this.cross(!this.below);
    else { this.summonPuppet=true; this.puppets?.summon(); }
  }

  /** Avisa ao entrar numa das grandes construções. */
  private notePlace() {
    if(this.voyage)return;
    const here = (!this.below && this.world.useSky && islandHere(this.player)) ||
      (!this.world.useSky || this.player.y < 100 ? this.world.placeAt(this.player.x, this.player.z) : null);
    const id = here?.id ?? "";
    if (id !== this.place && here) this.say(this.below ? `Ruínas de ${here.name}` : here.name);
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
    const duel = this.horde.hunts.active;
    const enemy = this.horde.rival() ?? target;
    const hunter = enemy && this.horde.hunts.custom(enemy) ? enemy : null;
    const action = hunter?.action;
    const recovery = enemy?.act && enemy.act.t >= enemy.act.wind + enemy.act.mv.act;
    const opening = this.defense.riposte > 0 && this.defense.target === enemy?.id && enemy?.alive;
    const signal = enemy?.act && !enemy.boss && !action && enemy.act.basic && !enemy.act.mv.name ?
      enemy.act.t < enemy.act.wind ? "Preparando golpe" : "Golpe ativo" : "";
    const warning = opening ? "Riposta · ataque de perto" : recovery ? "Guarda baixa · ataque" : enemy?.daze || enemy?.stun ? "Vulnerável · ataque agora" : action ?
      (stage(action,action.t)==="recuperar" ? "Guarda baixa · ataque" : stage(action,action.t)==="eco" ? "Eco · saia da marca" : action.label) :
      signal || (enemy?.guard && enemy.guard>=2 ? "Guarda · use golpe pesado" : enemy?.act?.mv.name ?? "");
    const d = this.defense, load = equipment(this.save.gear,this.combat.cls);
    const safe = this.rollSafe();
    const state = d.stun ? (d.broken ? "Guarda quebrada" : "Sem postura") :
      d.exhausted ? "Exausto · +" + Math.max(1, Math.ceil(this.combat.stamMax*.18 - p.stamina)) : d.deflecting ? "Aparar" :
      this.swing ? (p.poseT < STRIKE_AT ? "Preparo" : p.poseT < .60 ? "Golpe" : "Recuperação") :
      this.t < this.noteUntil ? this.guardNote : d.guard ? "Defendendo" :
      this.chargeStart !== null && this.t - this.chargeStart >= .38 ? "Solte · pesado" :
      safe ? "Intocável" : p.rollT > 0 ? "Esquiva" : this.lowBreath > this.t ? "Sem fôlego" :
      this.sprinting ? "Correndo" : OWNER_EDITION && isSparring(this.save) ? (this.mouseControls ? "T · Defender" : "Treino") : "";
    const skills = this.combat.doms.map((def, i) => ({
      name: def.name,
      rank: this.save.soul.ranks[i],
      ult: i === 3,
      cd: this.combat.again(i) ? 0 : p.skillCd[i],
      again: this.combat.again(i),
      maxCd: this.combat.cdOf(i),
      cost: this.combat.costOf(i),
      paid: this.combat.again(i) || this.combat.canPay(i),
    }));
    const equipped = this.works.equipped();
    const { visible, page, pages } = this.buildBar();
    const isle = this.world.useSky ? islandHere(p) : undefined;
    const airspeed = this.flying ? Math.round(this.flight!.frame.speed) : 0;
    const front=this.tempest;
    const lakeFight=this.eclipse?.active && !p.dead ? this.eclipse : undefined;
    const stormFight=front?.hunting && !p.dead;
    const move=stormFight ? front.spell : undefined;
    const clock=skyLabel(this.air.day,this.air.hour);
    const trip=this.voyage ? this.travelReadout(this.voyage) : undefined;
    const airName = trip?.state ?? isle?.name ?? (p.y >= 460 ? "Espaço exterior" : p.y > 234 ? "Órbita" : p.y > 165 ? "Alta atmosfera" : p.y >= 94 ? "Céu de Valdória" : biome.name);
    this.onHud({
      bar: { visible, page, pages },
      firstPerson: this.firstPerson,
      precisionStep: this.steadyStep(),
      weaponName: equipped ? weaponName(equipped, this.works.held()) : birthWeapon(this.works.held()),
      weaponLife: equipped ? 1 - (equipped.wear ?? 0) / weaponLife(equipped) : null,
      defense: guardPercent(this.save.gear),
      refuge:this.calmAt(p),hunt:duel?({training:OWNER_EDITION ? "Treino" : "",lesson:"Duelo",boss:"Caçada",rival:"Revanche"})[duel.mode]:"",
      warning:stormFight || lakeFight ? "" : warning,
      flash:!!hunter && hunter.signal>0,
      charge:this.chargeStart===null?0:Math.min(1,(this.t-this.chargeStart)/0.38),rollCd:p.rollCd,counter:this.precision>this.t,
      hp: Math.max(0, p.hp),
      maxHp: p.maxHp,
      stamina: p.stamina / this.combat.stamMax,
      stamMax: this.combat.stamMax,
      duel: this.flying || this.build || p.dead ? undefined : {
        weight:load.weight, band:load.band, guard:d.guard, state, safe, tired:d.exhausted || this.lowBreath > this.t,
        delay:p.stamWait > 0, ready:d.deflecting,
        vulnerable:!!d.stun || !!this.swing && p.poseT >= .60,
        posture:d.stun ? 0 : Math.max(0, 1 - d.strain / load.poise),
      },
      hue: `#${this.combat.cls.hue.toString(16).padStart(6, "0")}`,
      locked: !!this.encounter?.locked || this.lock >= 0 || !!front?.locked || !!lakeFight?.locked,
      level: p.level,
      xp: p.xp,
      xpNeed: xpNeed(p.level),
      under: this.below ? {
        story: this.chorus && {
          typing:this.chorus.typing,name:this.chorus.name,chat:this.chorus.canReply,chaos:this.chorus.disturbance,
          final:this.chorus.fight?.final??0,hp:this.chorus.fight?.hp,hint:this.chorus.fight?.warning??"",
          voice:this.captionUntil>this.t?this.caption:"",steady:this.prefs.steady,
        },
        omen: this.puppets?.omen ?? "", feed: this.feed.map(({ id, text, kind }) => ({ id, text, kind })),
        fire: this.relighting ? Math.min(1, this.relit / RELIGHT) : 0, near: !p.dead && !this.relighting && !this.puppeteer?.alive && !this.chorus?.fight && !isChorusTrial(this.save) && this.byFire(),
      } : null,
      turning: this.crossed ? 1 : this.turning, inward: this.inward,
      biome: this.below ? "Mundo Invertido" : this.atLake() && !this.flying ? ECLIPSE_NAME + (this.build ? " · Y " + Math.floor(p.y) : "") : this.flying ? (this.build ? airName + " · Y " + Math.floor(p.y) : airName)
        : isle ? isle.name + (this.build ? " · Y " + Math.floor(p.y) : "") : caveLayer(p.y + 0.5)
        ? CAVE_NAME[caveLayer(p.y + 0.5)] + " · Y " + Math.floor(p.y)
        : (this.world.placeAt(p.x, p.z)?.name ?? biome.name) + (this.build ? " · Y " + Math.floor(p.y) : ""),
      biomeId,
      race: raceById(this.save.soul.race).name,
      cls: isDeveloper(this.save.soul) ? DEV_NAME : this.combat.cls.name,
      flying: this.flying,
      canFly: this.canFly,
      ultimateForm: this.combat?.ults?.form,
      classFlight: this.mountedAttack,
      stormLift:!!front?.lift,
      flightStats: this.flying ? { y: Math.floor(p.y), speed: airspeed,
        stage: this.flight!.frame.stage ?? 0,
        range:trip?.range,
        eta:trip?.eta, other:trip?.other,
        state:trip?.state ?? (this.build ? "Construção" : (this.flight!.frame.reentry ?? 0) > .05 ? "Reentrada" :
          airspeed >= SONIC_SPEED ? "Supersônico" : p.vy < -17 ? "Mergulho" :
          airspeed >= 25 ? "Impulso" : airspeed <= 1 ? "Pairando" : "Voo") } : undefined,
      ...this.combat.hud(),
      skills,
      target: target
        ? {
            name: target.name, rank: target.rank, hp: Math.max(0, target.hp), max: target.max, kind: target.kind, level: target.level,
            stage: STAGES[stageIndex(target.level)].name, skills: CLASSES[target.rank].skills,
            posture: target.boss || this.horde.hunts.custom(target) ? undefined :
              target.stun > 0 ? 0 : Math.max(0, 1 - target.strain/postureCap(target.poise)),
          }
        : null,
      reaction: this.build ? undefined : lakeFight?.reaction(p),
      boss: lakeFight ? lakeFight.hud(p) : stormFight ? {
        name:DRAGON,title:front.furious?"Fúria celeste":"Senhor do Trovão",rank:"SSS+",
        hp:front.hp,max:DRAGON_HP,charging:true,strain:front.charge,dazed:false,
        cue:move ? move.name+" · "+move.left.toFixed(1).replace(".",",")+" s · "+(move.marks.length>1?"Suba ou mergulhe":"Saia da marca") : "",
        form:front.hp.toLocaleString("pt-BR")+" PV · "+Math.round(front.range(p))+" m · "+(front.locked?"Mira travada":"Mira livre"),
      } : this.horde.bossHud(),
      banner: this.horde.banner,
      ail: this.horde.ailWord(),
      build: this.build,
      buildAction: this.buildAction,
      digging: this.build && !!this.dig,
      block: this.block,
      bag: this.save.bag.slice(),
      dead: p.dead,
      deadText: p.deadText,
      toast: this.toastT > 0 ? this.toast : "",
      kills: this.save.kills,
      deaths: this.save.deaths,
      hurt: p.hurt,
      buff: this.combat.buffName,
      ready: true,
      threat: this.save.threat.slice(),
      food: this.foodHud(),
      work: p.dead || !!this.combat?.ults?.form ? null : this.works.hud(),
      excavation: this.excavation(),
      stations: this.works.nearStations(),
      kiln: !!this.works.kiln(),
      zone: this.floorNotice() || this.works.zone(),
      clockLabel:this.below ? "O relógio não anda aqui" : front?.blood ? clock.replace(/[^·]+$/, " Lua de Sangue") : clock+(front?.label?" · "+front.label:""),
      hasPlot: this.works.mine() !== null,
      denied: this.build ? this.denied : "",
      swim: p.dead ? "" : this.swim.below ? "fundo" : this.swim.afloat ? "tona" : "",
      breath: this.swim.breath / BREATH,
      burn: p.dead ? 0 : this.moltenDepth > 0 ? -1 : Math.ceil(this.burning),
      rift: this.rift > 0 ? Math.min(1, this.rift / 1.5) : 0,
      aimAt: p.dead ? "" : this.sightOn,
      contact: this.nearby()?.id,
      door: this.doorAtHand()?.action,
      perf: this.prefs.meter ? `${Math.round(this.fps)} FPS · ${this.prefs.quality === "ultra" ? "Ultra" : TIERS[this.tier].name} · relevo ${this.terrain.reliefSize} px · ${this.world.activeChunks} trechos` : "",
    });
  }

  persist() {
    const p = this.player;
    this.save.level = p.level;
    this.save.xp = p.xp;
    this.save.hp = p.hp;
    // O de baixo é só cenário: lugar, obras, nascentes, relógio e mapa são do mundo vivo.
    if (this.below) return writeSave(this.save, false);
    // Já do outro lado: a posição de volta foi escolhida na travessia.
    if (this.crossed) return writeSave(this.save, this.world.changes !== this.kept);
    const home = !!this.horde.hunts.active || p.dead || p.y<MIN_Y;
    this.save.x = home ? SPAWN_X : p.x;
    this.save.y = home ? SPAWN_Y : p.y;
    if (this.flight) this.save.inFlight = !home && this.flying && (!!this.voyage || !!this.save.gear.items.asas || !!this.tempest?.lift || isDeveloper(this.save.soul));
    this.save.passage=!home && this.flying ? this.voyage?.snapshot(this.camPitch) : undefined;
    this.save.z = home ? SPAWN_Z : p.z;
    this.save.yaw = p.yaw;
    this.save.cam = this.camYaw;
    // Mundo muito construído pesa: as obras só vão para o disco quando mudam.
    const built = this.world.changes !== this.kept;
    if (built) Object.assign(this.save, this.world.exportEdits());
    this.save.springs = [...this.flow.mine];
    this.save.vents = [...this.lava.mine];
    this.save.portals = this.portals.list;
    this.save.clock = { hour: this.air.hour, day: this.air.day };
    if(this.tempest) this.save.tempest=this.tempest.save();
    if (!writeSave(this.save, built)) return false;
    this.kept = this.world.changes;
    return saveSeen(this.save.seed, this.terrain.seen, this.save);
  }
}



/** Lado do minimapa, em blocos. */
const MAP_SPAN = 240;
export const SITE_COLOR = { cidade: "#7fb0ff", bastilha: "#ff4a3c", santuario: "#ffd76a" } as const;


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
