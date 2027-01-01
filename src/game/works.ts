import * as THREE from "three";
import { MONSTERS, lootOf, type Rank } from "@/game/bestiary";
import { huntDrops, RELICS } from "@/game/hunt-loot";
import { baseTier, rarity } from "@/game/hunting-forge";
import { birthWeapon } from "@/game/class-gifts";
import { GroundItems } from "@/game/ground-drops";
import { CROWD_SHADOW } from "@/game/sculpt";
import { BLOCKS } from "@/game/content";
import { DEFS, M, ORE_BLOCK } from "@/game/blocks";
import { traceBlock } from "@/game/block-target";
import type { Weapon as ClassWeapon } from "@/game/classes";
import { acceptsShield, acceptsWeapon } from "@/game/loadout";
import {
  ARMS,
  canPay,
  CHARM_MAX,
  CHARM_SHELVES,
  charmCost,
  CHARMS,
  countOf,
  diggerFor,
  give,
  itemDef,
  makeBatch,
  mendCost,
  patchTool,
  pay,
  PLOT_COST,
  PLUS_MAX,
  plusCost,
  availableTo,
  forgedWeapon,
  RECIPES,
  ROMAN,
  STATION_NAME,
  STACK,
  refundStation,
  stow,
  TOOL_NAME,
  toolLeft,
  toolLevel,
  WEAPON_CAP,
  wearTool,
  weaponName,
  weaponStats,
  type Arm,
  type ArmCharm,
  type CharmId,
  type Cost,
  type EquipmentId,
  type Family,
  type Gear,
  type ItemId,
  type Recipe,
  type Station,
  type StationKind,
  type ToolCharm,
  type ToolKind,
  type Weapon,
} from "@/game/gear";
import {
  armorFor, BREWS, BREW_WAIT, guardHit, guardPercent, INFUSIONS, isBrew, RUNES,
  strength, weaponLife, type ArmorId, type Rune,
} from "@/game/kit";
import { digPlan, toolRate, type DigPlan } from "@/game/mining";
import { isDeveloper } from "./developer";
import { ORE_IDS, ORES, type OreId, type Vein } from "@/game/ores";
import { dropGroup, makeFalling, makeFence, makeMarker, makeStation, makeTool, veinOreGeo, veinRockGeo } from "@/game/props";
import { isDoor } from "@/game/door";
import { inPlot, judge, judgeClaim, MAX_CARVED, MAX_PLACED, PLOT_R, plotAt, plotOf, type Act, type Land, type Plot, type Verdict } from "@/game/rules";
import type { Save } from "@/game/save";
import { collect, fellSeconds, FUEL_IDS, ignite, kilnRecipe, nearbyKilns, trunkWeight, withFuel, type KilnFuel } from "@/game/homestead";
import { MIN_Y, cellAt, cellKey, SMITHY, SPAWN_X, SPAWN_Z, type World } from "@/game/world";

/** O que o trabalho precisa do motor. */
export type WorksHost = {
  save: Save;
  world: World;
  scene: THREE.Scene;
  player: { x: number; y: number; z: number; yaw: number };
  mark: (x: number, z: number) => void;
  say: (text: string) => void;
  float: (x: number, y: number, z: number, text: string, color: string) => void;
  chips: (x: number, y: number, z: number, color: number, n: number) => void;
  gainXp: (n: number) => void;
  /** A ferramenta acabou de ficar fraca ou gasta. */
  worn: (how: "gasta" | "fraca", name: string) => void;
  /** Arma da classe do jogador. */
  held: () => ClassWeapon;
  /** Algum corpo ocupa esta coluna? Nada renasce em cima de ninguém. */
  busy: (x: number, z: number, r: number) => boolean;
  lavaAt?: (x: number, y: number, z: number) => boolean;
};

export type WorkHud = {
  tool: "picareta" | "machado";
  name: string;
  detail: string;
  /** 0 a 1: quanto falta para soltar. */
  left: number;
  /** Aviso quando a ferramenta não serve. */
  why: string;
} | null;

export type Target =
  | { kind: "vein"; vein: Vein; x: number; y: number; z: number }
  /** Tronco, cristal ou rocha solta. */
  | { kind: "tree"; id: number; drop: number; x: number; y: number; z: number };


const CRYSTAL = 29;
/** Oficinas de todos: ao lado da fogueira e na ferraria de Valdória. */
const SHOPS = [{ x: Math.floor(SPAWN_X) - 6, z: Math.floor(SPAWN_Z) - 3 }, SMITHY];

const SIGHT = 44;
const TREE_BACK = 200;
const MAX_VEINS = 160;
const STATION_REACH = 3.6;

export type Done = { ok: boolean; text: string };
const fail = (text: string): Done => ({ ok: false, text });
const done = (text: string): Done => ({ ok: true, text });

export class Works {
  target: Target | null = null;
  readonly gear: Gear;
  private readonly spentVeins = new Map<number, number>();
  /** Batidas já dadas em cada veio ou árvore. */
  private readonly dents = new Map<number, number>();
  private readonly myBlocks = new Set<number>();
  /** A chave física inclui a altura real. O id salvo do veio usa o andar da caverna. */
  private readonly veinCells = new Map<number, Vein>();
  private near: Vein[] = [];
  private readonly rock: THREE.InstancedMesh;
  private readonly ores = new Map<OreId, THREE.InstancedMesh>();
  private readonly outline: THREE.LineSegments;
  private readonly fence: THREE.Mesh;
  private readonly stationMeshes: THREE.Group[] = [];
  private readonly markers: THREE.Group[] = [];
  private readonly falling: { g: THREE.Group; t: number; ax: number; az: number; duration: number; landed: boolean }[] = [];
  private ground?: GroundItems;
  private fullWarning = 0;
  private tick = 0;
  private seek = 0;
  private hitch = 0;
  private readonly publicStations: Station[];

  constructor(private readonly host: WorksHost) {
    this.gear = host.save.gear;
    this.reconcileLoadout();
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x7b766f, flatShading: true });
    this.rock = this.instanced(veinRockGeo(), rockMat);
    const oreGeo = veinOreGeo();
    for (const id of ORE_IDS) {
      const m = new THREE.MeshLambertMaterial({ color: ORES[id].color, flatShading: true });
      m.emissive.setHex(ORES[id].color).multiplyScalar(ORES[id].glow ? 0.55 : 0.12);
      this.ores.set(id, this.instanced(oreGeo, m));
    }
    this.outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.06, 1.06, 1.06)),
      new THREE.LineBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.85 }),
    );
    this.outline.visible = false;
    this.fence = makeFence();
    this.fence.visible = false;
    host.scene.add(this.outline, this.fence);

    const now = Date.now();
    for (const [id, at] of this.gear.veins) this.spentVeins.set(id, at);
    if (!host.world.ruined) for (const [id] of this.gear.trees) host.world.fell(id, true);
    this.publicStations = SHOPS.flatMap(({ x, z }): Station[] => {
      const y = host.world.groundColumn(x, z);
      return [
        { kind: "forja", x: x - 1, y, z: z - 1 },
        { kind: "bigorna", x, y, z },
        { kind: "bancada", x: x + 1, y, z: z - 1 },
      ];
    });
    if (!host.world.ruined) this.regrow(now);
    this.showStations();
    this.showPlots();
    this.look();
  }

  private instanced(geo: THREE.BufferGeometry, m: THREE.Material) {
    const mesh = new THREE.InstancedMesh(geo, m, MAX_VEINS);
    mesh.count = 0;
    mesh.castShadow = true;
    mesh.customDepthMaterial = CROWD_SHADOW;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    this.host.scene.add(mesh);
    return mesh;
  }

  dispose() {
    for (const k of this.myBlocks) this.host.world.blockers.delete(k);
    this.myBlocks.clear();
    this.veinCells.clear();
    this.rock.geometry.dispose();
    (this.rock.material as THREE.Material).dispose();
    for (const m of this.ores.values()) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    for (const g of [...this.stationMeshes, ...this.markers, ...this.falling.map((f) => f.g), this.outline, this.fence]) dropGroup(g);
  }

  /* ------------------------------ passo ------------------------------ */

  step(dt: number, calm: boolean, viewYaw = this.host.player.yaw) {
    this.hitch = Math.max(0, this.hitch - dt);
    // Nas ruínas não há o que colher, e o relógio dos veios do mundo vivo fica quieto.
    if (this.host.world.ruined) return;
    this.seek -= dt;
    this.tick -= dt;
    if (this.tick <= 0) {
      this.tick = 1;
      this.regrow(Date.now());
      this.look();
    }
    if (!calm) this.target = null;
    else if (this.seek <= 0) {
      this.seek = 0.1;
      this.target = this.findTarget(viewYaw);
    }
  }

  draw(dt: number, t: number, building: boolean) {
    const tg = this.target;
    this.outline.visible = tg !== null && !building;
    if (tg) {
      const pulse = 1 + Math.sin(t * 5) * 0.02 + this.hitch * 0.4;
      this.outline.position.set(tg.x + 0.5, tg.y + 0.5, tg.z + 0.5);
      this.outline.scale.setScalar(pulse);
    }
    const plot = this.mine();
    this.fence.visible = building && plot !== null;
    if (plot && this.fence.visible) {
      const side = plot.r * 2 + 1;
      this.fence.scale.set(side, 5, side);
      this.fence.position.set(plot.x + 0.5, plot.y + 1.7, plot.z + 0.5);
    }
    for (const m of this.markers) {
      const flag = m.getObjectByName("flag");
      if (flag) flag.rotation.y = Math.sin(t * 1.7 + m.position.x) * 0.16;
    }
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.t += dt;
      const u = Math.min(1, f.t / f.duration);
      const since = Math.max(0,f.t - f.duration);
      const angle = (1-Math.cos(u * 1.56))*1.56 - Math.sin(Math.min(1,since/.32)*Math.PI)*.085;
      f.g.quaternion.setFromAxisAngle(new THREE.Vector3(f.az,0,-f.ax),angle);
      if (u === 1 && !f.landed) {
        f.landed = true;
        for(let j=1;j<=5;j++) this.host.chips(f.g.position.x+j*f.ax,f.g.position.y+.6,f.g.position.z+j*f.az,j%2?0x968058:0x718750,5);
      }
      if(since>.32) f.g.scale.setScalar(Math.max(.01,1-(since-.32)*3));
      if (since > .66) {
        dropGroup(f.g);
        this.falling.splice(i, 1);
      }
    }
  }

  /** Atualiza quais veios existem perto do jogador e onde eles barram o corpo. */
  private look() {
    const { world, player } = this.host;
    // Grutas ficam embaixo dos veios de fora: conta também a altura.
    const far = (v: Vein) => Math.hypot(v.x - player.x, v.y - player.y, v.z - player.z);
    const candidates = world.ruined ? [] : world
      .veinsNear(player.x, player.z, SIGHT, player.y)
      .filter((v) => !this.spentVeins.has(v.id))
      .sort((a, b) => far(a) - far(b));
    for (const k of this.myBlocks) world.blockers.delete(k);
    this.myBlocks.clear();
    this.veinCells.clear();
    this.near.length = 0;
    const block = (x: number, y: number, z: number) => {
      const k = cellKey(x, y, z);
      this.myBlocks.add(k);
      world.blockers.add(k);
    };
    for (const s of this.stations()) block(s.x, s.y, s.z);
    for (const v of candidates) {
      const k = cellKey(v.x, v.y, v.z);
      // Ao renascer, respeite a obra que tomou o lugar do veio. Só consulte
      // terreno ao alcance do jogador para não gerar galerias distantes.
      if (world.placed.has(k) || world.blockers.has(k) || !world.inBounds(v.x, v.y, v.z)) continue;
      // Um túnel aberto sob o veio não pode ganhar uma rocha flutuante.
      const base = cellKey(v.x, v.y - 1, v.z);
      if (world.carved.has(base) && !world.placed.has(base)) continue;
      if (far(v) <= 12 && world.cell(v.x, v.y, v.z) !== M.AIR) continue;
      this.veinCells.set(k, v);
      this.near.push(v);
      block(v.x, v.y, v.z);
      if (this.near.length === MAX_VEINS) break;
    }
    this.paintVeins();
  }

  private paintVeins() {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const pos = new THREE.Vector3();
    const size = new THREE.Vector3();
    const used = new Map<OreId, number>();
    this.near.forEach((v, i) => {
      const dent = this.dents.get(v.id) ?? 0;
      q.setFromAxisAngle(up, ((v.x * 7 + v.z * 13) % 12) * 0.52);
      pos.set(v.x + 0.5, v.y, v.z + 0.5);
      size.setScalar(1.12 - Math.min(0.34, dent * 0.07));
      m.compose(pos, q, size);
      this.rock.setMatrixAt(i, m);
      const mesh = this.ores.get(v.ore)!;
      const n = used.get(v.ore) ?? 0;
      mesh.setMatrixAt(n, m);
      used.set(v.ore, n + 1);
    });
    this.rock.count = this.near.length;
    this.rock.instanceMatrix.needsUpdate = true;
    for (const [id, mesh] of this.ores) {
      mesh.count = used.get(id) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private regrow(now: number) {
    const { world, player, busy } = this.host;
    const held = new Set<number>();
    for (const v of world.veinsNear(player.x, player.z, SIGHT, player.y)) if (busy(v.x + 0.5, v.z + 0.5, 1.6)) held.add(v.id);
    for (const [id, at] of this.spentVeins) if (now >= at && !held.has(id)) this.spentVeins.delete(id);
    const kept: Gear["trees"] = [];
    for (const row of this.gear.trees) {
      const [id, at, x, z] = row;
      if (now < at || busy(x + 0.5, z + 0.5, 3.6)) kept.push(row);
      else {
        world.fell(id, false);
        this.touch(x, z);
      }
    }
    this.gear.trees = kept;
    this.gear.veins = [...this.spentVeins];
  }

  private touch(x: number, z: number) {
    for (const dx of [-7, 0, 7]) for (const dz of [-7, 0, 7]) this.host.mark(x + dx, z + dz);
  }

  /* ---------------------------- mineração ---------------------------- */

  /** Não acertar através de um muro nem na outra extremidade de um teleporte. */
  private reachable(x: number, y: number, z: number, building = false, sight?: THREE.Vector3) {
    const { world, player: p } = this.host;
    // A quina pode esconder o centro do veio e deixar o topo à vista.
    // Em primeira pessoa, confira a linha exata da mira até o primeiro sólido.
    if (building && sight) {
      const first = traceBlock({ x: p.x, y: p.y + 1.55, z: p.z }, sight, 0, 7,
        (a, b, c) => world.solid(a, b, c))?.hit;
      return !!first && first.x === x && first.y === y && first.z === z;
    }
    const dx = x + 0.5 - p.x, dy = y + 0.5 - (p.y + 1.25), dz = z + 0.5 - p.z;
    if (!building && (Math.hypot(dx, dz) > 2.55 || Math.abs(y - p.y) > 2.3)) return false;
    const first = traceBlock({ x: p.x, y: p.y + 1.25, z: p.z }, { x: dx, y: dy, z: dz },
      0, 1, (a, b, c) => world.solid(a, b, c))?.hit;
    return !first || (first.x === x && first.y === y && first.z === z);
  }

  private findTarget(yaw: number): Target | null {
    const p = this.host.player;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    let best: Target | null = null;
    let score = 1e9;
    const rate = (x: number, z: number, reach: number) => {
      const dx = x + 0.5 - p.x;
      const dz = z + 0.5 - p.z;
      const d = Math.hypot(dx, dz);
      if (d > reach) return 1e9;
      const dot = d < 0.01 ? 1 : (dx * fx + dz * fz) / d;
      return dot < -0.1 && d > 1.3 ? 1e9 : d - dot * 0.9;
    };
    for (const v of this.near) {
      if (Math.abs(v.y - p.y) > 2.2) continue;
      const s = rate(v.x, v.z, 2.3);
      if (s < score && this.reachable(v.x, v.y, v.z)) {
        score = s;
        best = { kind: "vein", vein: v, x: v.x, y: v.y, z: v.z };
      }
    }
    const py = Math.floor(p.y + 0.2);
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const x = Math.floor(p.x) + dx;
        const z = Math.floor(p.z) + dz;
        const s = rate(x, z, 2);
        if (s >= score) continue;
        for (const y of [py + 1, py]) {
          const tree = this.host.world.treeOf(x, y, z);
          if (!tree || !this.reachable(x, y, z)) continue;
          score = s;
          best = { kind: "tree", id: tree.id, drop: DEFS[this.host.world.cell(x, y, z)].drop, x, y, z };
          break;
        }
      }
    }
    return best;
  }

  private speed(tool:ToolKind) {
    return (1+toolLevel(this.gear,tool)*.07)*toolRate(this.gear,tool)*this.miningBoost();
  }

  private get bareHand() {
    return isDeveloper(this.host.save?.soul);
  }

  veinAt(x: number, y: number, z: number): Vein | undefined {
    return this.veinCells?.get(cellKey(x, y, z));
  }

  /** A construção e a exploração compartilham golpes, nível mínimo e desgaste. */
  private veinPlan(v: Vein): DigPlan {
    const plan = digPlan(this.gear, ORE_BLOCK[v.ore], undefined, this.bareHand);
    const def = ORES[v.ore];
    const hits = this.bareHand ? 1 : Math.max(2, def.hits - Math.max(0, plan.level - def.need));
    const done = Math.min(hits - 1, this.dents.get(v.id) ?? 0);
    plan.vein = { source: v, hits, done };
    plan.name = "Veio de " + def.name.toLowerCase();
    if (!plan.why && !this.bareHand) plan.seconds = hits * 0.62 / ((1 + plan.level * 0.07) * plan.rate);
    return plan;
  }

  // Tanto o modo Construir como o corte próximo usam a árvore inteira.
  planAt(x:number,y:number,z:number): DigPlan {
    const {world}=this.host;
    const m=world.cell(x,y,z);
    const vein = m === M.AIR && this.veinAt(x, y, z);
    if (vein) return this.veinPlan(vein);
    const plan=digPlan(this.gear,m,world.placed.get(cellKey(x,y,z)),this.bareHand);
    if(plan.seconds===0 || plan.placed!==undefined || plan.why || DEFS[m]?.kind!=="tree" || plan.tool!=="machado")return plan;
    const t=world.treeOf(x,y,z);
    if(!t)return plan;
    const seconds=fellSeconds(t.h,t.kind,plan.level,DEFS[m].hard)/Math.max(.5,plan.rate);
    return {...plan,seconds,name:plan.name+" · "+t.h+" m"+(t.kind===3?" · 2×2":"")};
  }

  private need(t: Target): { hits: number; why: string } {
    if (t.kind === "vein") {
      const { world, player } = this.host;
      if (!world.inBounds(t.x, t.y, t.z)) return { hits: 1, why: "Fora do mundo." };
      const law = judge("dig", t.x, t.y, t.z, { x: player.x, y: player.y, z: player.z, id: this.gear.me }, this.land(t.y));
      if (!law.ok) return { hits: 1, why: law.why };
      const plan = this.veinPlan(t.vein);
      return { hits: plan.vein!.hits, why: plan.why };
    }
    if (this.bareHand) {
      const law = this.may("dig", t.x, t.y, t.z);
      return { hits: 1, why: law.ok ? "" : law.why };
    }
    const tool=toolFor(t);
    if(this.gear.selectedTool!=="auto" && this.gear.selectedTool!==tool) return {hits:1,why:"Selecione "+TOOL_NAME[tool]+" na mochila."};
    const plan=this.planAt(t.x,t.y,t.z);
    if(plan.why) return {hits:1,why:plan.why};
    return { hits:Math.max(2,Math.ceil(plan.seconds*this.speed(tool)/(.62*this.miningBoost()))),why:"" };
  }

  hud(): WorkHud {
    const t = this.target;
    if (!t) return null;
    const { hits, why } = this.need(t);
    const id = t.kind === "tree" ? -1 - t.id : t.vein.id;
    const left = 1 - Math.min(hits - 1, this.dents.get(id) ?? 0) / hits;
    const tool=toolFor(t);
    return {
      tool,
      detail: this.bareHand ? "À mão · um golpe" :
        TOOL_NAME[tool]+" · "+Math.round((1-left)*100)+"% · "+(left*hits*.62/this.speed(tool)).toFixed(1)+" s",
      name: t.kind === "vein" ? ORES[t.vein.ore].name : tool==="machado" ? BLOCKS[t.drop].name : t.drop === CRYSTAL ? "Cristal" : "Rocha",
      left, why,
    };
  }

  /** O tempo dos efeitos corre apenas nos passos de jogo, nunca no menu. */
  tickKit(dt: number) {
    const kit = this.gear.kit;
    if (!Number.isFinite(dt) || dt <= 0) return;
    if (kit.wait > 0) kit.wait = Math.max(0, kit.wait - dt);
    for (const b of BREWS) if (kit.left[b] > 0) kit.left[b] = Math.max(0, kit.left[b] - dt);
  }

  miningBoost(): number {
    const left = this.gear.kit.left;
    return left.pressa_forte > 0 ? 1.4 : left.pressa > 0 ? 1.2 : 1;
  }

  drink(id: ItemId): Done {
    const { save } = this.host;
    const kit = this.gear.kit;
    if (!isBrew(id) || !countOf(save, id)) return fail("Infusão indisponível.");
    if (kit.wait > 0) return fail(`Espere ${Math.ceil(kit.wait)} s antes de beber outra infusão.`);
    if (kit.left[id] > 0 || (id === "pressa" && kit.left.pressa_forte > 0)) return fail("Esse efeito já está ativo.");
    if (countOf(save, "frasco") >= STACK) return fail("Libere espaço para o frasco vazio.");
    give(save, id, -1);
    give(save, "frasco", 1);
    if (id === "pressa_forte") kit.left.pressa = 0;
    kit.left[id] = INFUSIONS[id].seconds;
    kit.wait = BREW_WAIT;
    return done(`${INFUSIONS[id].name} · ${INFUSIONS[id].seconds} s. Frasco recuperado.`);
  }

  /** Aplica somente em dano direto que já passou pela esquiva e pelo bloqueio. */
  protect(damage: number): number {
    return guardHit(this.gear, damage, (name) => this.host.say(`${name} sem durabilidade. Repare na mochila.`));
  }

  canShield(): boolean {
    return acceptsShield(this.held());
  }

  /** A durabilidade é validada à parte para o painel indicar quando reparar. */
  canEquipWeapon(w: Weapon): boolean {
    return acceptsWeapon(this.held(), w);
  }

  /** Ao carregar ou renascer, libere só os espaços inválidos. As peças,
   * encantos e desgastes continuam na mochila até o jogador escolhê-los. */
  reconcileLoadout() {
    if (!this.equipped()) this.gear.equipped = -1;
    if (!this.canShield()) delete this.gear.kit.worn.escudo;
  }

  wearing(id: EquipmentId): boolean {
    if (typeof id === "number") return (this.equipped()?.id ?? -1) === id;
    if (id === "amuleto") return this.gear.kit.amulet;
    const a = armorFor(id);
    return !!a && this.gear.kit.worn[a.slot] === id;
  }

  /** O painel envia a intenção explícita. Repetir o toque, soltar no espaço
   * ou receber uma confirmação atrasada nunca inverte a troca anterior. */
  setEquipment(id: EquipmentId, wear: boolean): Done {
    if (this.wearing(id) === wear) return done(wear ? "Já está em uso." : "Já está na mochila.");
    if (typeof id === "number") return this.equip(wear ? id : -1);
    return id === "amuleto" ? this.amulet() : this.dress(id);
  }

  dress(id: ArmorId): Done {
    const a = armorFor(id);
    const { kit } = this.gear;
    if (!a || !countOf(this.host.save, id)) return fail("Peça ausente.");
    if (kit.worn[a.slot] === id) {
      delete kit.worn[a.slot];
      return done("Peça guardada.");
    }
    if (a.slot === "escudo" && !this.canShield()) return fail("Esta classe usa amuleto no lugar do escudo.");
    if (!strength(this.gear, a)) return fail("Conserte a peça antes de usar.");
    if (a.slot === "escudo") kit.amulet = false;
    kit.worn[a.slot] = id;
    return done(`${a.name} · defesa total de ${guardPercent(this.gear)}%.`);
  }

  amulet(): Done {
    if (!countOf(this.host.save, "amuleto")) return fail("Falta o amuleto.");
    const kit = this.gear.kit;
    kit.amulet = !kit.amulet;
    if (kit.amulet) delete kit.worn.escudo;
    return done(kit.amulet ? "Amuleto equipado." : "Amuleto guardado.");
  }

  revive(): boolean {
    if (!this.gear.kit.amulet || !countOf(this.host.save, "amuleto")) return false;
    give(this.host.save, "amuleto", -1);
    this.host.say("O amuleto se desfez. Você recuperou 30% da vida.");
    return true;
  }

  inscribe(id: ArmorId, rune: Rune): Done {
    const p = this.gear.kit.pieces[id];
    if (!p || !Object.hasOwn(RUNES, rune) || !countOf(this.host.save, id)) return fail("Peça ou encanto indisponível.");
    const level = p.rune?.id === rune ? p.rune.level + 1 : 1;
    if (level > CHARM_MAX) return fail("Nível máximo.");
    if (!this.nearStations().includes("mesa")) return fail("Chegue perto de uma mesa de encantar.");
    if (this.shelves() < CHARM_SHELVES[level]) return fail(`São necessárias ${CHARM_SHELVES[level]} estantes.`);
    if (!pay(this.host.save, charmCost(level))) return fail("Falta material.");
    p.rune = { id: rune, level };
    p.hits = 0;
    return done(`${RUNES[rune].name} ${ROMAN[level]}.`);
  }

  /** O último golpe ainda usa o bônus da arma. A arma permanece na mochila. */
  wearWeapon() {
    const w = this.equipped();
    if (!w) return false;
    const life = weaponLife(w);
    w.wear = (w.wear ?? 0) + 1;
    if (w.wear === Math.ceil(life * 0.9)) this.host.worn("fraca", "Arma");
    if (w.wear < life) return false;
    this.gear.equipped = -1;
    this.host.say("Arma sem durabilidade. Repare na mochila.");
    return true;
  }

  /** Armas e proteções conservam qualidade, reforço e encantamentos no reparo. */
  mendPiece(id: ArmorId | number, kit: boolean): Done {
    const w = typeof id === "number" ? this.gear.weapons.find((weapon) => weapon.id === id) : undefined;
    const a = typeof id === "string" ? armorFor(id) : undefined;
    const piece = w ?? (a && this.gear.kit.pieces[a.id]);
    if (!piece?.wear) return fail("A peça não precisa de reparos.");
    const life = w ? weaponLife(w) : a!.life;
    const metal = w ? w.metal : a!.metal;
    const at = metal === "pedra" ? "bancada" : "bigorna";
    if (!kit && !this.nearStations().includes(at)) return fail(`Chegue perto da ${at}.`);
    const cost: Cost = kit ? [["reparo", 1]] : metal === "pedra" ? [["b:pedra", 2]] : [[`barra_${metal}`, 1]];
    if (!pay(this.host.save, cost)) return fail("Falta material.");
    const fixed = kit ? Math.min(piece.wear, Math.ceil(life * 0.35)) : piece.wear;
    piece.wear -= fixed;
    return done(`Durabilidade recuperada · +${fixed}.`);
  }

  recycle(id: ArmorId): Done {
    const { save } = this.host;
    const a = armorFor(id);
    if (!a || !countOf(save, id)) return fail("Peça ausente.");
    if (this.gear.kit.worn[a.slot] === id) return fail("Guarde a peça antes de derreter.");
    if (!this.nearStations().includes("forja")) return fail("Chegue perto da forja.");
    const metal: ItemId = `barra_${a.metal}`;
    const n = Math.floor(a.bars / 2);
    if (countOf(save, metal) + n > STACK) return fail("Sem espaço para as barras.");
    give(save, id, -1);
    give(save, metal, n);
    return done(`${itemDef(metal).name} ×${n}.`);
  }

  /** Ferramenta na mão para o golpe, ou o motivo de não dar. */
  begin(): { tool: ToolKind; level: number; speed: number } | { why: string } | null {
    const t = this.target;
    if (!t) return null;
    const { why } = this.need(t);
    if (why) return { why };
    const tool = toolFor(t);
    if (this.bareHand) return { tool, level: 0, speed: 3 };
    const level = toolLevel(this.gear, tool);
    return { tool, level, speed: this.speed(tool) };
  }

  toolMesh(tool: ToolKind, level: number) {
    return makeTool(tool, Math.max(1, level));
  }

  /** Corte horizontal do samurai. Só retira relevo raso e natural, de cima para baixo.
   * O topo do chão onde o jogador está permanece intacto. Não escava veios ou túneis. */
  horizonCut(cx:number,cy:number,cz:number,radius:number) {
    const {world,chips}=this.host;
    if(world.ruined||!Number.isFinite(cx+cy+cz+radius))return;
    const base=Math.floor(cy), visited=new Set<number>();
    const natural=new Set<number>([M.GRASS,M.DIRT,M.MUD,M.STONE,M.SAND,M.SANDSTONE,M.SNOW]);
    const blocked=(x:number,z:number)=>this.landAt(x,z)||!!world.guard(x,z,base);
    for(let x=Math.floor(cx-radius);x<=cx+radius;x++)for(let z=Math.floor(cz-radius);z<=cz+radius;z++){
      if(Math.hypot(x+.5-cx,z+.5-cz)>radius||!world.inBounds(x,base,z)||blocked(x,z))continue;
      let top=base-1,skip=false;
      for(let y=base;y<=base+4;y++){
        const m=world.cell(x,y,z);
        if(m===M.AIR)continue;
        if(world.placed.has(cellKey(x,y,z))||world.guard(x,z,y)){skip=true;break;}
        if(DEFS[m]?.kind==="tree"){
          const tree=world.treeOf(x,y,z);
          if(tree && !visited.has(tree.id) && x===tree.x && z===tree.z && m===tree.log && diggerFor(DEFS[m].drop)==="machado"){
            visited.add(tree.id);
            this.strike({kind:"tree",id:tree.id,drop:DEFS[m].drop,x,y,z},true,undefined,true);
          }
          continue;
        }
        if(!natural.has(m)||DEFS[m]?.ore || y===base+4){skip=true;break;}
        top=y;
      }
      if(skip||top<base||world.solid(x,top+1,z))continue;
      let removed=0;
      for(let y=top;y>=base;y--){
        if(!natural.has(world.cell(x,y,z))||world.breakCell(x,y,z)===null)break;
        removed++;
      }
      if(removed){
        this.touch(x,z);
        if((x+z)%3===0)chips(x+.5,base+.34,z+.5,0xb69469,3);
      }
    }
  }

  /** A ferramenta bateu. Devolve o som: metal, madeira ou nada. */
  strike(t: Target, building = false, sight?: THREE.Vector3, blade=false): { metal: boolean; broke: boolean } | null {
    const { world, chips, player } = this.host;
    if (!building && !this.reachable(t.x, t.y, t.z)) return null;
    if (t.kind === "vein" && world.placed.has(cellKey(t.x, t.y, t.z))) return null;
    if (t.kind === "vein" && building && (this.veinAt(t.x, t.y, t.z)?.id !== t.vein.id ||
        !this.may("dig", t.x, t.y, t.z, sight).ok)) return null;
    const tree = t.kind === "tree" ? world.treeOf(t.x, t.y, t.z) : null;
    if (t.kind === "vein" ? this.spentVeins.has(t.vein.id) : tree?.id !== t.id) return null;
    const { hits, why } = blade&&tree ? {hits:1,why:null}:this.need(t);
    if (why) return null;
    const id = t.kind === "tree" ? -1 - t.id : t.vein.id;
    const dent = building && t.kind==="tree" ? Math.ceil(hits) : (this.dents.get(id) ?? 0) + 1;
    this.hitch = 0.2;
    // O desgaste é cobrado depois da coleta, preservando o bônus no último uso.
    if (!this.dents.has(id) && this.dents.size >= 128) this.dents.delete(this.dents.keys().next().value!);
    const cx = t.x + 0.5;
    const cz = t.z + 0.5;
    if (t.kind === "vein") {
      const def = ORES[t.vein.ore];
      chips(cx, t.y + 0.5, cz, def.color, 7);
      chips(cx, t.y + 0.5, cz, 0x8d877e, 6);
      if (dent < Math.ceil(hits)) {
        this.dents.set(id, dent);
        this.paintVeins();
        return { metal: true, broke: false };
      }
      this.dents.delete(id);
      this.spentVeins.set(id, Date.now() + def.back * 1000);
      this.gear.veins = [...this.spentVeins];
      chips(cx, t.y + 0.5, cz, def.color, 16);
      this.drop(def.id, 1 + (Math.random() < 0.3 + this.harvestBonus() ? 1 : 0) + this.bounty(), cx, t.y + 0.56, cz);
      this.wear("picareta");
      this.drop("b:pedra", 2, cx, t.y + 0.54, cz);
      this.host.gainXp(def.xp);
      this.target = null;
      this.look();
      return { metal: true, broke: true };
    }
    const wood = diggerFor(t.drop) === "machado";
    chips(cx, player.y + 0.9, cz, wood ? 0xb98a55 : 0x9a948a, 8);
    if (dent < Math.ceil(hits)) {
      this.dents.set(id, dent);
      return { metal: !wood, broke: false };
    }
    this.dents.delete(id);
    if (!tree) return null;
    const base = tree.y;
    // Bloco posto por alguém no meio da copa não cai junto.
    const blocks = tree.cells
      .filter((k) => !world.placed.has(k) && !world.carved.has(k))
      .map((k): [number, number, number, number] => {
        const [x, y, z] = cellAt(k);
        return [x - tree.x, y - base, z - tree.z, world.cell(x, y, z)];
      })
      .filter((b) => b[3]===tree.log || b[3]===tree.leaf);
    world.fell(tree.id, true);
    if(!blade)this.wear(toolFor(t));
    this.gear.trees.push([tree.id, Date.now() + TREE_BACK * 1000, tree.x, tree.z]);
    this.touch(tree.x, tree.z);
    this.host.gainXp(2);
    this.target = null;
    if (!wood) {
      chips(cx, t.y + 0.6, cz, 0x9a948a, 22);
      this.drop(`b:${BLOCKS[t.drop].id}`, 4 + Math.floor(Math.random() * 3), cx, t.y + 1.3, cz);
      return { metal: true, broke: true };
    }
    const away = Math.hypot(cx - player.x, cz - player.z) || 1;
    const g = makeFalling(blocks);
    g.position.set(tree.x + 0.5, base, tree.z + 0.5);
    this.host.scene.add(g);
    const duration=.6+Math.min(1.5,.06*tree.h+(tree.kind===3?.45:0));
    this.falling.push({ g, t: 0, ax: (cx - player.x) / away, az: (cz - player.z) / away, duration, landed:false });
    const logs=Math.max(1,Math.min(24,Math.ceil(trunkWeight(tree.h,tree.kind)*.55)));
    this.drop(`b:${BLOCKS[t.drop].id}`, logs, cx, t.y + 1.3, cz);
    this.drop("b:madeira", 1, cx, t.y + 0.58, cz);
    if (Math.random() < 0.4) this.drop("fruta", 1, cx, t.y + 1.8, cz);
    return { metal: false, broke: true };
  }

  get drops() {
    if (this.ground) return this.ground;
    const { save, world } = this.host;
    // Só a lista do chão muda. A travessia não desloca nem duplica peças do outro lado.
    const source = world.ruined ? { ...save, groundDrops: save.underDrops ??= [] } : save;
    return this.ground = new GroundItems(source);
  }

  drop(id: ItemId, count: number, x: number, y: number, z: number) {
    this.drops.spawn(id, count, x, y, z);
  }

  /** Só credita a parte que entrou na mochila ou no alforje. */
  stepDrops(dt: number): number {
    const { world, player, save } = this.host;
    if (!(world.ruined ? save.underDrops : save.groundDrops)?.length) return 0;
    let total = 0;
    const lines: string[] = [];
    this.fullWarning = Math.max(0, (this.fullWarning || 0) - dt);
    let full = false;
    this.drops.step(dt, world, player, (id, count) => {
      const bag = give(save, id, count);
      const reserve = bag < count ? stow(this.gear, id, count - bag) : 0;
      const got = bag + reserve;
      if (got < count) full = true;
      if (got) {
        total += got;
        lines.push("+" + got + " " + itemDef(id).name + (reserve ? " · alforje" : ""));
        if (id.startsWith("caca:") || id.startsWith("reliquia:"))
          this.host.float(player.x, player.y + 1.6, player.z, "+" + got + " " + itemDef(id).name, id.startsWith("reliquia:") ? "#ffce6a" : "#ffe2a8");
      }
      return got;
    });
    if (full && !this.fullWarning) {
      this.fullWarning = 3;
      this.host.say("Mochila e alforje cheios. O restante ficou no chão.");
    } else if (total) this.host.say(lines.length <= 2 ? lines.join("  ·  ") : "+" + total + " itens recolhidos");
    return total;
  }

  /** Pilha principal primeiro. O alforje só recebe o excedente que ainda cabe. */
  store(id: ItemId, n: number): number {
    if (!Number.isSafeInteger(n) || n <= 0) return 0;
    const got = give(this.host.save, id, n);
    if (got === n) return got;
    const kept = stow(this.gear, id, n - got);
    if (kept > 0) this.host.say(`${itemDef(id).name} ×${kept} no alforje.`);
    if (got + kept < n) this.host.say("Pilha e alforje cheios. Libere espaço na mochila.");
    return got + kept;
  }

  deposit(id: ItemId): Done {
    const n = stow(this.gear, id, countOf(this.host.save, id));
    if (!n) return fail("Não há espaço para esse item no alforje.");
    give(this.host.save, id, -n);
    return done(`${itemDef(id).name} ×${n} no alforje.`);
  }

  withdraw(index: number, expected: ItemId): Done {
    const stack = this.gear.reserve[index];
    if (!stack || stack.id !== expected) return fail("A pilha mudou.");
    const n = give(this.host.save, stack.id, stack.n);
    if (!n) return fail("Gaste parte da pilha na mochila antes de retirar.");
    if ((stack.n -= n) === 0) this.gear.reserve.splice(index, 1);
    return done(`${itemDef(expected).name} ×${n} na mochila.`);
  }

  /** Só arenas com retorno automático e o combate no céu entregam direto.
   * Se a reserva lotar, o excedente dessas lutas aguarda junto à fogueira. */
  treasure(kind: string, x: number, y: number, z: number, direct: boolean, rng = Math.random, rank: Rank = "F"): string {
    const { save, world } = this.host;
    const prizes: { id: ItemId; n: number }[] = huntDrops(kind, rng);
    const creature = MONSTERS[kind];
    if (creature?.ore && prizes.length < 2) {
      const [extra] = lootOf(creature, rank, 0, null, rng);
      if (extra) prizes.push({ id: extra.ore, n: extra.n });
    }
    const lucky = this.arm()?.perk === "fortuna";
    const receipt: string[] = [];
    for (const [index, { id, n }] of prizes.entries()) {
      const relic = id.startsWith("reliquia:");
      const amount = relic ? n : (n + (lucky && index === 0 && rng() < .1 ? 1 : 0)) *
        (save.soul.race === "goblin" ? 2 : 1);
      const name = itemDef(id).name;
      if (direct) {
        const received = this.store(id, amount);
        if (received < amount) {
          this.drop(id, amount - received, SPAWN_X, world.groundColumn(Math.floor(SPAWN_X), Math.floor(SPAWN_Z)) + .5, SPAWN_Z);
          receipt.push(name + " no chão da fogueira");
        } else receipt.push(name + (amount > 1 ? " ×" + amount : ""));
      } else {
        this.drop(id, amount, x, y + .45 + index * .25, z);
        if (relic) this.host.float(x, y + 2, z, name, "#ffce6a");
      }
    }
    return receipt.join(" · ");
  }

  /** Guarda na mochila com aviso na tela. Serve também para espólio de monstro. */
  gain(id: ItemId, n: number, x: number, y: number, z: number) {
    const got = this.store(id, n);
    const def = itemDef(id);
    if (got > 0) this.host.float(x, y, z, `+${got} ${def.name.toLowerCase()}`, "#ffe2a8");
    else this.host.float(x, y, z, "Pilha cheia", "#c44b3c");
  }

  /* ----------------------------- terreno ----------------------------- */

  land(y?:number): Land {
    return { plots: this.gear.plots, guard: (x, z) => this.host.world.guard(x, z, y) };
  }

  mine(): Plot | null {
    if (this.host.world.ruined) return null;
    return plotOf(this.gear.plots, this.gear.me);
  }

  /** Tem dono? Monstro não nasce dentro de terreno. */
  landAt(x: number, z: number): boolean {
    if (this.host.world.ruined) return false;
    return plotAt(this.gear.plots, x, z) !== null;
  }

  /** De quem é o chão embaixo do jogador, para o topo da tela. */
  zone(): string {
    const p = this.host.player;
    const x = Math.floor(p.x);
    const z = Math.floor(p.z);
    if (this.host.world.ruined) return "A mesma terra, muito tempo depois";
    const place = this.host.world.guard(x, z, p.y);
    if (place) return `${place} · obras bloqueadas`;
    const plot = plotAt(this.gear.plots, x, z);
    if (!plot) return "";
    return plot.owner === this.gear.me ? "Seu terreno" : `Terreno de ${plot.ownerName}`;
  }

  may(act: Act, x: number, y: number, z: number, sight?: THREE.Vector3): Verdict {
    const p = this.host.player;
    const { world } = this.host;
    if (this.bareHand && !world.inBounds(x, y, z)) return { ok: false, why: "Fora do mundo." };
    const own = world.placed.has(cellKey(x, y, z));
    const land = this.land(y);
    // O alargamento do covil pode ter alcançado blocos de uma partida antiga.
    // O dono ainda pode recolhê-los. O piso gerado continua protegido.
    if (own && act === "dig" && land.guard(x, z) === "Covil") land.guard = () => null;
    const v = judge(act, x, y, z, { id: this.gear.me, x: p.x, y: p.y, z: p.z }, land);
    if (!v.ok) return v;
    if (act === "dig") {
      const vein = this.veinAt(x, y, z);
      if (vein && !own && world.cell(x, y, z) === M.AIR) {
        const why = this.veinPlan(vein).why;
        if (why) return { ok: false, why };
        if (!this.reachable(x, y, z, true, sight)) return { ok: false, why: "O veio está atrás de um bloco." };
        return v;
      }
      if (this.stations().some((s) => s.x === x && s.z === z && s.y === y + 1)) return { ok: false, why: "Recolha a peça de cima antes." };
      const material = world.cell(x, y, z);
      if (y < MIN_Y) return { ok:false, why:"Só há vazio aqui." };
      if (!isDoor(material) && isDoor(world.cell(x, y + 1, z))) return { ok: false, why: "Desmonte a porta antes de tirar o piso." };
      if (material===M.FURNACE && this.host.save.burns?.some(b=>b.key===cellKey(x,y,z))) return {ok:false,why:"Recolha o lote em Fabricar antes de desmontar."};
      const plan = digPlan(this.gear, material, world.placed.get(cellKey(x, y, z)), this.bareHand);
      if (plan.why) return { ok: false, why: plan.why };
    }
    if (act === "place" && world.placed.size >= MAX_PLACED) return { ok: false, why: `Você já ergueu ${MAX_PLACED} blocos, o limite do mundo.` };
    if (act === "dig" && !own && world.carved.size >= MAX_CARVED) return { ok: false, why: "Você já cavou o máximo que o mundo guarda." };
    return v;
  }

  harvestBonus(): number {
    return toolLeft(this.gear, "picareta") > 0 ? this.gear.tools.picareta * 0.06 : 0;
  }

  digTime(x: number, y: number, z: number): number {
    return this.planAt(x, y, z).seconds;
  }

  /** Minério a mais do encantamento Fartura. */
  bounty(): number {
    const bonus = this.gear.kit.left.fortuna > 0 ? 1 : 0;
    return toolLeft(this.gear, "picareta") > 0 && Math.random() < ((this.gear.charms.picareta.fartura ?? 0) + bonus) * 0.25 ? 1 : 0;
  }

  /** A ferramenta trabalhou uma vez. */
  wear(tool: ToolKind) {
    if (this.bareHand) return;
    const w = wearTool(this.gear, tool);
    if (w) this.host.worn(w, TOOL_NAME[tool]);
  }

  /** Quanto um bloco cavado gasta: o que o jogador ergueu não gasta nada. */
  wearFor(m: number, own: boolean) {
    const def = DEFS[m];
    if (!own && def && def.hard > 0.2) this.wear(digPlan(this.gear, m).tool);
  }

  patch(tool: ToolKind): Done {
    const fixed = patchTool(this.host.save, tool);
    if (!fixed) return fail("Você precisa de um kit e uma ferramenta com desgaste.");
    return done(`${TOOL_NAME[tool]} recuperou ${fixed} ${fixed === 1 ? "uso" : "usos"}.`);
  }

  mend(tool: ToolKind): Done {
    const cost = mendCost(this.gear, tool);
    if (!cost.length) return fail("Está inteira.");
    const at: StationKind = this.gear.tools[tool] <= 2 ? "bancada" : "bigorna";
    if (!this.nearStations().includes(at)) return fail(`Chegue perto de uma ${STATION_NAME[at].toLowerCase()}.`);
    if (!pay(this.host.save, cost)) return fail("Falta material.");
    this.gear.wear[tool] = 0;
    return done(`${TOOL_NAME[tool]} como nova.`);
  }

  /** Estantes a até 3 blocos da mesa de encantar mais perto. */
  shelves(): number {
    const s = this.nearestStation("mesa", STATION_REACH);
    if (!s) return 0;
    let n = 0;
    for (let y = 0; y < 3; y++) for (let z = -3; z <= 3; z++) for (let x = -3; x <= 3; x++) if (this.host.world.cell(s.x + x, s.y + y, s.z + z) === M.SHELF) n++;
    return n;
  }

  /** Sobe um nível do encantamento. `on` é a ferramenta, ou o número da arma. */
  enchant(id: CharmId, on: ToolKind | number): Done {
    const weapon = typeof on === "number" ? this.gear.weapons.find((w) => w.id === on) : null;
    if (typeof on === "number" ? !weapon || CHARMS[id].on !== "arma" : !CHARMS[id].on.includes(on)) return fail("Não combina com esta peça.");
    if (typeof on !== "number" && this.gear.tools[on] < 1) return fail("Você ainda não tem esta ferramenta.");
    const now = weapon ? (weapon.charm?.id === id ? weapon.charm.level : 0) : (this.gear.charms[on as ToolKind][id as ToolCharm] ?? 0);
    if (now >= CHARM_MAX) return fail("Já está no nível máximo.");
    if (!this.nearStations().includes("mesa")) return fail("Chegue perto de uma mesa de encantar.");
    const books = CHARM_SHELVES[now + 1];
    if (this.shelves() < books) return fail(`O nível ${ROMAN[now + 1]} pede ${books} estantes em volta da mesa.`);
    if (!pay(this.host.save, charmCost(now + 1))) return fail("Falta material.");
    // A arma guarda um encantamento por vez; a ferramenta junta todos.
    if (weapon) weapon.charm = { id: id as ArmCharm, level: now + 1 };
    else this.gear.charms[on as ToolKind][id as ToolCharm] = now + 1;
    return done(`${CHARMS[id].name} ${ROMAN[now + 1]}.`);
  }

  claim(): Done {
    if (this.host.world.ruined) return fail("Volte ao mundo vivo para fincar um marco.");
    const p = this.host.player;
    const x = Math.floor(p.x);
    const z = Math.floor(p.z);
    const v = judgeClaim(x, z, PLOT_R[0], this.gear.me, this.land());
    if (!v.ok) return fail(v.why);
    this.gear.plots.push({ id: `${this.gear.me}-${Date.now()}`, owner: this.gear.me, ownerName: "você", x, y: Math.round(p.y), z, r: PLOT_R[0], friends: [] });
    this.showPlots();
    this.host.chips(x + 0.5, p.y + 0.6, z + 0.5, 0xffc26a, 26);
    const side = PLOT_R[0] * 2 + 1;
    return done(`Terreno seu: ${side} por ${side} blocos.`);
  }

  growCost(): Cost | null {
    const plot = this.mine();
    return plot ? (PLOT_COST[PLOT_R.indexOf(plot.r)] ?? null) : null;
  }

  grow(): Done {
    const plot = this.mine();
    const cost = this.growCost();
    if (!plot || !cost) return fail("O marco já está no máximo.");
    const r = PLOT_R[PLOT_R.indexOf(plot.r) + 1];
    const v = judgeClaim(plot.x, plot.z, r, this.gear.me, this.land(), true);
    if (!v.ok) return fail(v.why);
    if (!pay(this.host.save, cost)) return fail("Falta material.");
    plot.r = r;
    return done(`Terreno agora com ${r * 2 + 1} por ${r * 2 + 1} blocos.`);
  }

  /** Recolhe o marco: tudo volta para a mochila e o chão volta a ser como era. */
  abandon(): Done {
    const plot = this.mine();
    if (!plot) return fail("Você não tem terreno.");
    const { world, save } = this.host;
    const within=({key}:{key:number})=>{const [x,,z]=cellAt(key);return inPlot(plot,x,z)};
    if(save.burns?.some(within))return fail("Recolha os lotes das fornalhas antes de recolher o marco.");
    if(save.crops?.some(within))return fail("Colha o trigo antes de recolher o marco.");
    for (const s of this.gear.stations) refundStation(save, s.kind);
    this.gear.stations = [];
    // Sem teto de pilha aqui: ninguém perde bloco por mudar de casa.
    for (const block of world.restore(plot.x, plot.z, plot.r)) save.bag[block] = (save.bag[block] ?? 0) + 1;
    for (let z = plot.z - plot.r; z <= plot.z + plot.r; z++) for (let x = plot.x - plot.r; x <= plot.x + plot.r; x++) this.host.mark(x, z);
    this.gear.plots = this.gear.plots.filter((p) => p !== plot);
    this.showPlots();
    this.showStations();
    this.look();
    return done("Marco recolhido. Os blocos voltaram para a mochila.");
  }

  private showPlots() {
    for (const m of this.markers) dropGroup(m);
    this.markers.length = 0;
    if (this.host.world.ruined) return;
    for (const p of this.gear.plots) {
      const m = makeMarker(p.owner === this.gear.me ? 0xd06a32 : 0x4a6fa8);
      m.position.set(p.x + 0.5, p.y, p.z + 0.5);
      this.host.scene.add(m);
      this.markers.push(m);
    }
  }

  /* ----------------------------- estações ---------------------------- */

  // O raio de construção percorre várias células por quadro. Evite montar
  // uma cópia de todas as estações a cada consulta.
  stationAt(x: number, y: number, z: number): Station | undefined {
    if (this.host.world.ruined) return;
    for (const s of this.publicStations) if (s.x === x && s.y === y && s.z === z) return s;
    for (const s of this.gear.stations) if (s.x === x && s.y === y && s.z === z) return s;
  }

  stations(): Station[] {
    if (this.host.world.ruined) return [];
    return [...this.publicStations, ...this.gear.stations];
  }

  nearStations(): StationKind[] {
    const p = this.host.player;
    const out = new Set<StationKind>();
    for (const s of this.stations()) {
      if (Math.hypot(s.x + 0.5 - p.x, s.z + 0.5 - p.z) < STATION_REACH && Math.abs(s.y - p.y) < 2.5) out.add(s.kind);
    }
    return [...out];
  }

  private showStations() {
    for (const m of this.stationMeshes) dropGroup(m);
    this.stationMeshes.length = 0;
    for (const s of this.stations()) {
      const m = makeStation(s.kind);
      m.position.set(s.x + 0.5, s.y, s.z + 0.5);
      this.host.scene.add(m);
      this.stationMeshes.push(m);
    }
  }

  /** A mochila e a montagem usam a mesma posição e a mesma autorização. */
  stationSite(): { ok: true; x: number; y: number; z: number } | { ok: false; why: string } {
    const p = this.host.player;
    const x = Math.floor(p.x - Math.sin(p.yaw) * 1.7);
    const z = Math.floor(p.z - Math.cos(p.yaw) * 1.7);
    const { world } = this.host;
    const plot = this.mine();
    if (!plot) return { ok: false, why: "Finque seu marco primeiro." };
    if (!inPlot(plot, x, z)) return { ok: false, why: "Escolha um ponto dentro do seu terreno." };
    const y = world.floorY(x + 0.5, z + 0.5, p.y + 1);
    const v = this.may("station", x, y, z);
    if (!v.ok) return v;
    if (world.moltenAt?.(x,y,z) || this.host.lavaAt?.(x,y,z) || this.host.lavaAt?.(x,y+1,z))
      return { ok: false, why: "Há lava aqui. Escolha um chão seco." };
    if (Math.abs(y - p.y) > 1.1 || world.blockers.has(cellKey(x, y - 1, z)) ||
      world.solid(x, y, z) || world.solid(x, y + 1, z) || isDoor(world.cell(x, y, z)) || isDoor(world.cell(x, y + 1, z))) {
      return { ok: false, why: "Não cabe aí na frente. Vire para um chão livre." };
    }
    return { ok: true, x, y, z };
  }

  /** Alvo da interação no mundo. A mochila valida o alcance outra vez antes de cobrar. */
  workshopFocus?: number | StationKind;

  kilns() {
    const { world, player, save } = this.host;
    if (world.ruined || !world.placed?.size) return [];
    return nearbyKilns(world.placed, player).map(key => {
      const [x, y, z] = cellAt(key);
      return { key, x, y, z, burn: save.burns?.find(b => b.key === key) };
    });
  }

  kiln(key?: number) {
    const ovens = this.kilns();
    return key === undefined ? ovens[0] : ovens.find(o => o.key === key);
  }

  takeBatch(key?: number): Done {
    const oven = this.kiln(key);
    if (!oven?.burn) return fail("Chegue perto da fornalha ocupada.");
    const result = collect(this.host.save, oven.key);
    // Desmontar e recompor o mesmo bloco não rende experiência infinita.
    if (result.ok && !oven.burn.recipe.startsWith("reciclar_"))
      this.host.gainXp(oven.burn.batches);
    return result;
  }

  /** A primeira ferramenta precisa ser possível antes de encontrar uma oficina.
   * As receitas continuam usando os mesmos custos e moldes da bancada. */
  byHand(r: Recipe): boolean {
    if (r.at !== "bancada") return false;
    const m = r.make;
    if (m.kind === "tool") return m.level === 1;
    if (m.kind === "weapon") return m.metal === "pedra" && !m.model;
    if (m.kind === "station") return m.station === "bancada";
    return r.id.startsWith("serrar_") || r.id.startsWith("aparar_") ||
      ["b_pedra", "b_painel_carvalho", "b_tronco", "b_terra_arada", "b_sementes", "debulhar"].includes(r.id);
  }

  hasWorkshop(r: Recipe, near = this.nearStations(), oven?: boolean): boolean {
    return this.byHand(r) || near.includes(r.at) || (kilnRecipe(r) && (oven ?? !!this.kiln()));
  }

  private nearestStation(kind: StationKind, reach: number) {
    if (this.host.world.ruined) return;
    const p = this.host.player;
    let closest: Station | undefined;
    let distance = Infinity;
    for (const s of this.gear.stations) {
      if (s.kind !== kind || Math.abs(s.y - p.y) >= 2.5) continue;
      const radius = Math.hypot(s.x + 0.5 - p.x, s.z + 0.5 - p.z);
      if (radius >= reach) continue;
      const d = Math.hypot(radius, s.y - p.y);
      if (d < distance) {
        closest = s;
        distance = d;
      }
    }
    return closest;
  }

  /** Recolhe a peça sua mais perto. */
  takeStation(kind: StationKind): Done {
    const station = this.nearestStation(kind, STATION_REACH + 1);
    if (!station) return fail("Chegue perto da peça que é sua.");
    refundStation(this.host.save, station.kind);
    this.gear.stations.splice(this.gear.stations.indexOf(station), 1);
    this.showStations();
    this.look();
    return done(`${STATION_NAME[kind]} recolhida.`);
  }

  /* ---------------------------- fabricação --------------------------- */

  /** `score` de 0 a 1 vem das marteladas e decide a qualidade da arma. */
  craft(id: string, score = 0.5, times = 1, heat?: { at: number | "forja"; fuel: KilnFuel; enqueue?: boolean }): Done {
    const base = RECIPES.find((q) => q.id === id);
    if (!base) return fail("Receita desconhecida.");
    if (!availableTo(base, this.held())) return fail("Esta receita pertence a outra classe.");
    if (base.make.kind === "weapon" && (!Number.isFinite(score) || score < 0 || score > 1))
      return fail("Resultado de forja inválido.");
    const { save } = this.host;
    let r = base;
    if (kilnRecipe(base)) {
      const fuel = heat?.fuel ?? "carvao";
      if (!FUEL_IDS.includes(fuel)) return fail("Escolha um combustível.");
      if (heat?.at !== "forja") {
        const oven = this.kiln(heat?.at);
        if (oven) return ignite(save, oven.key, base, times, Date.now(), fuel, heat?.enqueue);
        if (heat) return fail("Chegue perto da fornalha escolhida.");
      }
      if (!this.nearStations().includes("forja")) return fail("Chegue perto de uma fornalha ou forja.");
      r = withFuel(base, fuel);
    } else if (!this.hasWorkshop(r)) return fail(`Chegue perto de uma ${STATION_NAME[r.at].toLowerCase()}.`);
    if (!canPay(save, r.cost)) return fail("Falta material.");
    const m = r.make;
    if (m.kind === "item") {
      const made = makeBatch(save, r, times);
      if (!made) return fail("O lote não cabe ou falta material.");
      const a = armorFor(m.id);
      if (a?.slot === "escudo" && !this.canShield()) return done(`${a.name} na mochila. Esta classe usa amuleto.`);
      if (a && !this.gear.kit.worn[a.slot] && !(a.slot === "escudo" && this.gear.kit.amulet)) return this.dress(a.id);
      if (r.id.startsWith("fundir_") || r.id.startsWith("assar_")) this.host.gainXp(times);
      return done(`${itemDef(m.id).name} ×${made} na mochila.`);
    }
    if (times !== 1) return fail("Faça uma peça por vez.");
    if (m.kind === "tool" && this.gear.tools[m.tool] >= m.level) return fail("A sua já é igual ou melhor.");
    if (m.kind === "weapon" && this.gear.weapons.length >= WEAPON_CAP) return fail("Mochila de armas cheia. Derreta alguma.");
    if (m.kind === "station") {
      const site = this.stationSite();
      if (!site.ok) return fail(site.why);
      this.gear.stations.push({ kind: m.station, x: site.x, y: site.y, z: site.z });
      this.showStations();
      this.look();
    }
    pay(save, r.cost);
    if (m.kind === "tool") {
      this.gear.tools[m.tool] = m.level;
      this.gear.wear[m.tool] = 0;
      return done(`${TOOL_NAME[m.tool]} de nível ${m.level} pronta.`);
    }
    if (m.kind === "station") return done(`${STATION_NAME[m.station]} montada.`);
    const w = forgedWeapon(m, this.held(), this.gear.nextWeapon++, score);
    this.gear.weapons.push(w);
    const held = this.equipped();
    if (!held || weaponStats(w).dmg > weaponStats(held).dmg) this.gear.equipped = w.id;
    return done(`${rarity(w).name} · ${weaponName(w, this.held())} ${this.gear.equipped === w.id ? "em uso" : "na mochila"}.`);
  }

  held(): ClassWeapon {
    return this.host.held();
  }

  family(): Family {
    return ARMS[this.held()].family;
  }

  equipped() {
    const w = this.gear.weapons.find((q) => q.id === this.gear.equipped);
    return w && this.canEquipWeapon(w) && (w.wear ?? 0) < weaponLife(w) ? w : null;
  }

  arm(): Arm | null {
    const w = this.equipped();
    return w ? weaponStats(w) : null;
  }

  equip(id: number): Done {
    if (id === -1 || id === this.gear.equipped) {
      this.gear.equipped = -1;
      return done(`${birthWeapon(this.held())} em uso.`);
    }
    const w = this.gear.weapons.find((q) => q.id === id);
    if (!w) return fail("Arma não encontrada.");
    if (!this.canEquipWeapon(w)) return fail(`Arma incompatível. Esta classe usa ${ARMS[this.held()].name.toLowerCase()}.`);
    if ((w.wear ?? 0) >= weaponLife(w)) return fail("Repare a arma antes de equipar.");
    this.gear.equipped = id;
    return done(`${weaponName(w, this.held())} em uso.`);
  }

  reinforce(id: number): Done {
    const w = this.gear.weapons.find((q) => q.id === id);
    if (!w) return fail("Arma não encontrada.");
    if (w.plus >= PLUS_MAX) return fail("Já está no reforço máximo.");
    if (!this.nearStations().includes("bigorna")) return fail("Chegue perto de uma bigorna.");
    if (!pay(this.host.save, plusCost(w))) return fail("Falta material.");
    w.plus += 1;
    return done(`${weaponName(w, this.held())}.`);
  }

  /** Só uma relíquia. Retirá-la devolve o item intacto, sem tocar no encanto. */
  inlay(id: number, kind: string | null): Done {
    const w = this.gear.weapons.find(q => q.id === id);
    if (!w || (kind !== null && !this.canEquipWeapon(w))) return fail("Escolha uma arma da sua classe.");
    if (!this.nearStations().includes("bigorna")) return fail("Chegue perto de uma bigorna.");
    if (baseTier(w) !== 3) return fail("Escolha uma arma épica.");
    if (kind === null) {
      const gem = w.relic && RELICS[w.relic];
      if (!gem) return fail("Esta arma não tem relíquia.");
      if (give(this.host.save, gem.id, 1) !== 1) return fail("Libere espaço para a relíquia.");
      delete w.relic;
      return done(gem.name + " voltou à mochila.");
    }
    if (w.relic) return fail("Retire a relíquia atual primeiro.");
    const gem = RELICS[kind];
    if (!gem || !pay(this.host.save, [[gem.id, 1]])) return fail("Falta a relíquia.");
    w.relic = kind;
    return done("Lendária · " + weaponName(w, this.held()) + " · " + gem.name);
  }

  /** Derrete e devolve metade do metal. */
  melt(id: number): Done {
    const i = this.gear.weapons.findIndex((q) => q.id === id);
    if (i < 0) return fail("Arma não encontrada.");
    if (!this.nearStations().includes("forja")) return fail("Chegue perto de uma forja.");
    const w = this.gear.weapons[i];
    if (w.relic) return fail("Retire a relíquia na bigorna antes de derreter.");
    const [material, amount] = w.metal === "pedra" ? ["b:pedra", 4] as const : [`barra_${w.metal}`, 2] as const;
    if (countOf(this.host.save, material) + amount > STACK) return fail("Libere espaço para o material antes de derreter.");
    this.gear.weapons.splice(i, 1);
    if (this.gear.equipped === id) this.gear.equipped = -1;
    give(this.host.save, material, amount);
    return done("Arma derretida. Metade do metal voltou.");
  }

  discard(id: ItemId, n: number): Done {
    if (!Number.isSafeInteger(n) || n < 1) return fail("Quantidade inválida.");
    if (id === "amuleto" && this.gear.kit.amulet) return fail("Guarde o amuleto antes de descartar.");
    if (armorFor(id)) return fail("Para recuperar o metal, derreta a peça na forja.");
    const had = countOf(this.host.save, id);
    if (had <= 0) return fail("Você não tem isso.");
    const out = -give(this.host.save, id, -Math.min(n, had));
    return done(`${out} ${itemDef(id).name.toLowerCase()} fora.`);
  }
}

const toolFor = (t: Target): "picareta" | "machado" => (t.kind === "tree" && diggerFor(t.drop) === "machado" ? "machado" : "picareta");
