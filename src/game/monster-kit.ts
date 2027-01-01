import { finishParts, contactShade, releaseMicrostructure } from "./mob-relief";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";
import { design } from "./mob-design";
import { bindSkin } from "./mob-skin";
import type { PoseState } from "./monster-pose";
import { mimico, saltador } from "./corrupted-bodies";
import { caoOssario, mariposaLuto, sineiroOco } from "./ruin-monsters";
import { creatureSurface, patagium, roundedPath, sweep, type Ring } from "./mob-surface";
import { acquireBoss, hasBossModel, type BossActor } from "./boss-model";
import { portrait } from "./portrait-rig";
import { acquireHD, hasHD, prepareHD } from "./hd-model";
import * as THREE from "three";
import { BONE_SHADOW } from "@/game/sculpt";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Oficina dos monstros. Cada espécie é um `Look`: um corpo base (`a`) e os
 * detalhes que a distinguem. As peças de uma mesma junta viram uma malha só,
 * com a cor nos vértices, e a forma pronta fica guardada: nascer de novo é
 * barato e um monstro inteiro custa poucas chamadas de desenho.
 *
 * Todo corpo olha para +z, tem a altura de uma pessoa e o tamanho vem do motor.
 */
export type Body =
  | "fera" | "cervo" | "gente" | "bruto" | "gosma" | "arvore" | "aranha" | "sapo" | "cobra" | "alma" | "inseto"
  | "planta" | "ave" | "genio" | "nucleo" | "olho" | "dragao" | "hidra" | "abismo" | "tita" | "fungo" | "veio" | "lacraia" | "titereiro"
  | "caoOssario" | "sineiroOco" | "mariposaLuto" | "mimico" | "saltador";

export type Arms = "nada" | "garras" | "espada" | "duas" | "montante" | "machado" | "malho" | "lanca" | "tridente" | "cajado" | "arco";

export type Look = {
  a: Body;
  /** Cor do corpo, do detalhe e do que brilha. */
  c: number;
  b: number;
  g: number;
  skin?: number;
  arm?: Arms;
  cape?: number;
  /** Pares de asas (gente e fera) e pares de chifres. */
  wings?: number;
  horns?: number;
  legs?: number;
  mane?: number;
  tail?: number;
  bulk?: number;
  snout?: number;
  big?: number;
} & Partial<Record<Flag, boolean>>;

type Flag =
  | "hood" | "ears" | "bones" | "limp" | "robe" | "hat" | "wraps" | "plate" | "shield" | "beard" | "tailH" | "bare" | "halo" | "magma" | "mask" | "boss"
  | "tusks" | "moss" | "spikes" | "sun" | "beak" | "low" | "sting" | "claws" | "shell" | "horn" | "worm" | "veil" | "scythe" | "bald" | "face" | "bat" | "fire"
  | "fur" | "rock" | "crown" | "star";

export type Joint = {
  name: string;
  o: THREE.Object3D;
  /** Repouso. */
  rx: number; ry: number; rz: number;
  px: number; py: number; pz: number;
  /** Alvo deste quadro, somado ao repouso. */
  tx: number; ty: number; tz: number;
  mx: number; my: number; mz: number;
};

export type MonsterRig = {
  group: THREE.Group;
  look: Look;
  joints: Joint[];
  /** Uma chave pode mover várias juntas (os gomos do pescoço, os pares de asas). */
  tags: Map<string, Joint[]>;
  height: number;
  /** Espinhos que crescem com o estágio. */
  crest: THREE.Object3D[];
  solid: THREE.MeshLambertMaterial;
  glow: THREE.MeshBasicMaterial;
  glowColor: THREE.Color;
  aura: THREE.Mesh;
  bossBody?: (phase2: boolean) => BossActor;
  updatePortrait?: () => void;
  secondary?: (rig: MonsterRig, state: PoseState) => void;
  pulse?: (power: number) => void;
  /** Esmaece quem está no limite do que se enxerga: 0 sumido, 1 inteiro. */
  veil(alpha: number): void;
  /** Troca entre a malha de perto e a de longe. */
  near(on: boolean): void;
  /** Liga a sombra só de quem está perto. */
  shade(on: boolean): void;
  dispose(): void;
};

/* ---------- formas ---------- */

function indexed(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!g.index) {
    const n = g.getAttribute("position").count;
    g.setIndex(Array.from({ length: n }, (_, i) => i));
  }
  g.deleteAttribute("uv");
  return g;
}

const SHAPES = {
  ball: indexed(new THREE.SphereGeometry(0.5, 12, 9)),
  rock: indexed(new THREE.IcosahedronGeometry(0.5, 0)),
  rock2: indexed(new THREE.DodecahedronGeometry(0.5, 0)),
  box: indexed(new THREE.BoxGeometry(1, 1, 1)),
  cone: indexed(new THREE.ConeGeometry(0.5, 1, 8).translate(0, 0.5, 0)),
  cyl: indexed(new THREE.CylinderGeometry(0.5, 0.5, 1, 10)),
  gem: indexed(new THREE.OctahedronGeometry(0.5, 0)),
  ring: indexed(new THREE.TorusGeometry(0.5, 0.06, 6, 22)),
  skirt: indexed(new THREE.CylinderGeometry(0.3, 0.5, 1, 14, 3, true)),
  hood: indexed(new THREE.SphereGeometry(0.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.64)),
} as const;

type Shape = keyof typeof SHAPES;

// Inset each distinct corner along its incident faces. Their convex hull adds
// narrow facets that catch light on chipped stone, gems and forged fittings.
function bevel(shape: Shape, distance: number) {
  const src = SHAPES[shape], pos = src.getAttribute("position"), normal = src.getAttribute("normal");
  const points = new Map<string, THREE.Vector3>();
  for (let i = 0; i < pos.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i).multiplyScalar(1 - distance * 2);
    v.addScaledVector(new THREE.Vector3().fromBufferAttribute(normal, i), distance);
    points.set(v.toArray().map(x => Math.round(x * 10000)).join(","), v);
  }
  return indexed(new ConvexGeometry([...points.values()]));
}
const NEAR_SHAPES: Partial<Record<Shape, THREE.BufferGeometry>> = {
  rock: bevel("rock", 0.047), rock2: bevel("rock2", 0.042), gem: bevel("gem", 0.026),
  box: bevel("box", 0.041), ball: indexed(new THREE.SphereGeometry(0.5, 18, 12)),
  hood: indexed(new THREE.SphereGeometry(0.5, 20, 13, 0, Math.PI * 2, 0, Math.PI * 0.64)),
};


/** As mesmas formas com menos lados, para quem está longe. */
const ROUGH: Partial<Record<Shape, THREE.BufferGeometry>> = {
  ball: indexed(new THREE.SphereGeometry(0.51, 7, 5)),
  cone: indexed(new THREE.ConeGeometry(0.5, 1, 5).translate(0, 0.5, 0)),
  cyl: indexed(new THREE.CylinderGeometry(0.5, 0.5, 1, 6)),
  ring: indexed(new THREE.TorusGeometry(0.5, 0.06, 4, 12)),
  skirt: indexed(new THREE.CylinderGeometry(0.3, 0.5, 1, 9, 2, true)),
  hood: indexed(new THREE.SphereGeometry(0.5, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.64)),
};
type V3 = [number, number, number];

type JointPlan = { name: string; parent: string | null; pos: V3; rot: V3; tags: string[]; solid: THREE.BufferGeometry[]; glow: THREE.BufferGeometry[] };

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpC = new THREE.Color();

/** Pinta os vértices: mais claro em cima, mais escuro embaixo, com um grão leve. */
function paint(g: THREE.BufferGeometry, hex: number, flat: boolean) {
  tmpC.set(hex);
  g.userData.pigment = hex;
  const pos = g.getAttribute("position");
  const norm = g.getAttribute("normal");
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const grain = Math.sin(pos.getX(i) * 91.7 + pos.getY(i) * 47.3 + pos.getZ(i) * 71.9) * 0.05;
    const l = flat ? 1 : 0.94 + norm.getY(i) * 0.08 + grain * 0.38;
    col[i * 3] = tmpC.r * l;
    col[i * 3 + 1] = tmpC.g * l;
    col[i * 3 + 2] = tmpC.b * l;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

export class Kit {
  readonly plan: JointPlan[] = [];
  readonly crests: THREE.BufferGeometry[][] = [[], [], []];
  crestOn = "body";
  height = 1.8;

  constructor(readonly rough = false, private jointsOnly = false, readonly species = "") {}
  // Species replacing the entire skin only need the base pivots and rank crests.
  base(body: (kit: Kit, look: Look) => void, look: Look) {
    const skip = this.jointsOnly;
    if (design(this.species, look) && (look.a === "gosma" || look.a === "nucleo" || this.species === "mineiro" || this.species === "lacraia"))
      this.jointsOnly = true;
    body(this, look);
    this.jointsOnly = skip;
  }

  get close() { return !this.rough && !this.jointsOnly; }

  sweep(joint: string, color: number, path: Ring[], axis: 0|1|2 = 0, sides=9, flutes=0, light=false, preserveStations=false) {
    if(this.jointsOnly) return;
    const round = !preserveStations && this.close && !light && sides>=8 && Math.abs(flutes)<.10 && path.length>=3 && path.some(r=>r[3]>=.053);
    const g = sweep(round ? roundedPath(path) : path, this.rough ? Math.min(6,sides) : round && sides<14 ? sides+2 : sides, axis, flutes);
    this.at(joint)[light?"glow":"solid"].push(paint(g,color,light));
  }

  web(root: string, tip: string, side: number, h:number, color: number) {
    if(this.jointsOnly) return;
    const g=patagium(side,h,this.rough);
    const other=this.plan.findIndex(p=>p.name===tip);
    const a=g.getAttribute("position");
    const index=new Uint8Array(a.count*4),weight=new Uint8Array(a.count*4);
    const base=this.plan.findIndex(p=>p.name===root);
    for(let i=0;i<a.count;i++) {
      const u=THREE.MathUtils.smoothstep(side*a.getX(i),-.45*h,.45*h);
      const w=Math.round(u*255);
      index[4*i]=base;index[4*i+1]=other;
      weight[4*i]=255-w;weight[4*i+1]=w;
    }
    g.setAttribute("skinIndex",new THREE.BufferAttribute(index,4));
    g.setAttribute("skinWeight",new THREE.BufferAttribute(weight,4,true));
    g.userData.membrane = true;
    this.at(root).solid.push(paint(g,color,false));
  }

  j(name: string, parent: string | null, x: number, y: number, z: number, rot: V3 = [0, 0, 0], ...tags: string[]) {
    this.plan.push({ name, parent, pos: [x, y, z], rot, tags: [name, ...tags], solid: [], glow: [] });
    return name;
  }

  private at(name: string) {
    const p = this.plan.find((q) => q.name === name);
    if (!p) throw new Error(`junta ${name}`);
    return p;
  }

  private form(shape: Shape | THREE.BufferGeometry, s: V3, p: V3, r: V3) {
    const template = typeof shape === "string"
      ? (this.rough ? ROUGH[shape] : Math.max(...s) > 0.18 ? NEAR_SHAPES[shape] : undefined) ?? SHAPES[shape]
      : shape;
    const g = template.clone();
    tmpM.compose(new THREE.Vector3(...p), tmpQ.setFromEuler(tmpE.set(...r)), new THREE.Vector3(...s));
    if (typeof shape === "string") g.userData.form = shape;
    if ((shape === "rock" || shape === "rock2") && Math.max(...s) > 0.1) {
      const points = g.getAttribute("position");
      for (let i=0; i<points.count; i++) {
        const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
        const f = 1 + 0.082 * Math.sin(4*x + p[0]*22) * Math.cos(5*z - 4*y + p[1]*9 + p[2]*13);
        points.setXYZ(i,x*f,y*f,z*f);
      }
      g.computeVertexNormals();
    }
    g.applyMatrix4(tmpM);
    return g;
  }

  put(joint: string, shape: Shape | THREE.BufferGeometry, color: number, s: V3, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) {
    if (this.jointsOnly) return;
    this.at(joint).solid.push(paint(this.form(shape, s, p, r), color, false));
  }

  shine(joint: string, shape: Shape | THREE.BufferGeometry, color: number, s: V3, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) {
    if (this.jointsOnly) return;
    this.at(joint).glow.push(paint(this.form(shape, s, p, r), color, true));
  }

  // Muscle belly, tendon and joint ends in one continuous skin. A stalk
  // points up, so its profile must reverse direction with the bone.
  limb(joint: string, len: number, r0: number, r1: number, color: number) {
    if(this.jointsOnly) return;
    const sign=Math.sign(len), lower=joint.startsWith("shin")||joint.startsWith("fore");
    const path: Ring[] = [
      [0,.88*r0*sign,0,.27*r0], [0,.52*r0*sign,0,.86*r0],
      [0,0,0,r0], [0,-len*.28,lower?-r0*.15:r0*.12,r0*1.1,r0*1.18],
      [0,-len*.66,0,r1*1.18,r1*1.23],
      [0,-len,0,r1], [0,-len-r1*.64*sign,0,r1*.7], [0,-len-r1*.88*sign,0,r1*.21]
    ];
    this.sweep(joint,color,this.rough?[path[1],path[3],path[5],path[6]]:path,0,10);
  }

  spike(level: 1 | 2 | 3, color: number, len: number, p: V3, r: V3, fat = 0.35) {
    this.crests[level - 1].push(paint(this.form("cone", [len * fat, len, len * fat], p, r), color, false));
  }

  horn(joint: string, color: number, p: V3, r: V3, len: number, bend: number, fat = 0.05, n = 5) {
    const dir = new THREE.Vector3();
    const at = new THREE.Vector3(...p);
    const e = new THREE.Euler(...r);
    const path: Ring[] = [];
    for (let i = 0; i < n; i++) {
      const seg = len / n;
      const w = fat * 2 * (1 - i / (n + 0.4));
      path.push([at.x,at.y,at.z,w*.57]);
      dir.set(0, seg, 0).applyEuler(e);
      at.add(dir);
      e.x += bend / n;
      e.z *= 1 + 0.05 * i;
    }
    path.push([at.x,at.y,at.z,fat*.03]);
    this.sweep(joint,color,path,0,8,.055);
  }
}

const dim = (hex: number, m: number) => new THREE.Color(hex).multiplyScalar(m).getHex();
const mix = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

/* ---------- partes comuns ---------- */

type WingStyle = "couro" | "pena" | "luz";

function wing(k: Kit, parent: string, id: number, side: 1 | -1, at: V3, len: number, tilt: number, look: Look, style: WingStyle) {
  const s = side > 0 ? "L" : "R";
  const a = k.j(`wing${id}${s}`, parent, at[0] * side, at[1], at[2], [0, side * 0.35, side * tilt], `wing${s}`);
  const b = k.j(`tip${id}${s}`, a, len * 0.5 * side, 0, 0, [0, 0, 0], `tip${s}`);
  const h = len * 0.5;
  const w = side;
  if (style === "couro") {
    // Use a second reference at the elbow with the exact same pivot as
    // the tip so their weights work in this rig's joint-local coordinates.
    const elbow = k.j(`elbow${id}${s}`, a, w*h, 0, 0);
    k.web(elbow,b,w,h,mix(look.c,look.b,.52));
    k.sweep(a,look.c,[[0,0,0,.09*h],[w*h*.42,.02*h,0,.059*h],[w*h,0,0,.041*h]],1);
    k.sweep(b,look.c,[[0,0,0,.05*h],[w*h*.63,0,0,.035*h],[w*h*1.05,0,-.02*h,.004*h]],1);
    k.horn(b,look.b,[0,0,0],[.8,0,-w*.3],.18*h,.85,.035*h);
    if(k.close) for(let i=1;i<6;i++) {
      const t=i/6;
      const d=(.60+.48*Math.sin(t*Math.PI))*(1-t**6)+.018;
      const x=(2*t-1)*w*h;
      k.sweep(i<3?elbow:b,dim(look.c,.78),
        [[x*.95,0,0,.022*h],[x*.99,.068*h*d,-.5*d*h,.016*h],[x,0,-d*h,.005*h]],1,6);
    }
    return;
  }
  const fire = style === "luz";
  const quill = fire ? k.shine.bind(k) : k.put.bind(k);
  if(k.close) {
    k.sweep(a,look.c,[[0,0,0,.095*h],[w*.5*h,0,-.07*h,.102*h,.21*h],[w*h,0,-.02*h,.069*h,.10*h]],1);
    k.sweep(b,look.c,[[0,0,0,.074*h],[w*.51*h,0,-.03*h,.06*h,.135*h],[w*.95*h,0,-.1*h,.012*h]],1);
    for(const joint of [a,b])for(let row=0;row<2;row++) {
      const count=row===0?10:8;
      for(let i=0;i<count;i++){
        const u=i/(count-1), turn=joint===a ? .09:1.14*u;
        const x=w*h*(.045+u*.80);
        const len=h*(row ? .52:1)*(joint===b?1.12-.4*u*u:.74+.24*u);
        const y=(row*.052-.032*u)*h;
        const ps:Ring[]=[];
        for(const t of [0,.21,.62,.86,1]){
          const width=h*(row ? .103:.088)*(.06+Math.pow(Math.sin(t*Math.PI),.54));
          ps.push([x+w*Math.sin(turn)*len*t,y-.084*h*t*t,-Math.cos(turn)*len*t,width,h*.018]);
        }
        const col=mix(look.c,look.b,Math.min(1,(row ? .22:.32)+.1*(i%3)+u*.32));
        k.sweep(joint,fire?mix(col,look.g,.3+u*.35):col,ps,0,6,0,fire&&row===0);
      }
    }
    return;
  }
  k.put(a, "ball", look.c, [h * 1.1, h * 0.16, h * 0.24], [w * h * 0.5, 0, 0]);
  k.put(b, "ball", look.c, [h * 1.0, h * 0.13, h * 0.2], [w * h * 0.4, 0, 0]);
  for (let i = 0; i < 5; i++) {
    const u = i / 4;
    const l = h * (0.72 + u * 0.22);
    k.put(a, "ball", i % 2 ? look.c : mix(look.c, look.b, 0.25), [h * 0.24, 0.025, l], [w * h * (0.12 + u * 0.84), -0.015 * i, -l * 0.46], [0, w * -0.06, 0]);
  }
  for (let i = 0; i < 6; i++) {
    const u = i / 5;
    const turn = u * 1.25;
    const l = h * (0.95 + u * 0.25);
    const cx = w * h * (0.05 + u * 0.72);
    quill(b, "ball", style === "luz" ? mix(look.c, look.g, 0.6) : i > 3 ? look.b : look.c, [h * 0.22, 0.02, l], [cx + w * Math.sin(turn) * l * 0.42, -0.012 * i, -Math.cos(turn) * l * 0.42], [0, -w * turn, 0]);
  }
}

function eyes(k: Kit, joint: string, color: number, x: number, y: number, z: number, size: number) {
  for (const s of [1, -1]) {
    const iris = dim(color,.89);
    const cx=x*s;
    k.put(joint, "ball", 0x151015, [size*1.47,size*1.15,size], [cx,y,z-size*.19], [0,0,s*.21]);
    k.shine(joint, "ball", iris, [size*1.08,size*.87,size*.59], [cx,y,z+size*.1]);
    k.put(joint,"ball",0x130e0c,[size*.43,size*.75,size*.3],[cx-s*size*.075,y,z+size*.33]);
    if(k.close) {
      k.shine(joint,"ball",0xfff8d8,[size*.22,size*.22,size*.16],[cx-size*.18,y+size*.15,z+size*.466]);
      k.sweep(joint,0x201515,[[cx-s*.7*size,y+size*.19,z+size*.09,size*.08],
        [cx,y+size*.43,z+size*.13,size*.12],[cx+s*.67*size,y+size*.46,z-size*.17,size*.03]],1,6);
    }
  }
}

function teeth(k: Kit, joint: string, n: number, w: number, y: number, z: number, len: number, up: boolean) {
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    k.put(joint, "cone", 0xf0e6cc, [len * 0.45, len, len * 0.45], [u * w, y, z - Math.abs(u) * w * 0.7], [up ? 0 : Math.PI, 0, 0]);
  }
}

function weapon(k: Kit, hand: string, side: "L" | "R", look: Look) {
  const steel = look.magma ? 0x3a3030 : look.plate ? mix(look.c, 0xd8dce0, 0.6) : 0xb8bcc0;
  const kind = look.arm ?? "nada";
  if (kind === "nada") return;
  if (kind === "garras") {
    for (let i = -1; i <= 1; i++) k.put(hand, "cone", 0x1c1414, [0.035, 0.17, 0.035], [i * 0.04, -0.06, 0.02], [Math.PI * 0.9, 0, 0]);
    return;
  }
  const w = k.j(`weapon${side}`, hand, 0, -0.03, 0.02, [kind==="arco" ? .43:Math.PI*.5, 0, 0], "weapon");
  const wood = 0x4a3424;
  const hot = look.magma || look.boss;
  const blade = (len: number, wide: number) => {
    k.sweep(w,steel,[[0,.12,0,wide*.54,.017],[0,.19,0,wide*.75,.024],[0,.32,0,wide*.54,.018],
      [0,len+.09,0,wide*.39,.014],[0,len+.12+wide*1.5,0,.0006,.001]],0,4);
    for(const sign of [-1,1])k.sweep(w,look.b,[[0,.12,0,.03],[sign*wide*1.64,.1,0,.022],
      [sign*wide*1.88,.17,0,.006]],2,7);
    k.put(w, "box", look.b, [wide * 3.4, 0.05, 0.07], [0, 0.11, 0]);
    k.put(w, "cyl", wood, [0.045, 0.24, 0.045], [0, 0, 0]);
    k.put(w, "ball", look.b, [0.08, 0.08, 0.08], [0, -0.13, 0]);
    if (hot) k.shine(w, "box", look.g, [wide * 0.28, len * 0.86, 0.042], [0, len / 2 + 0.14, 0]);
  };
  if (kind === "espada" || kind === "duas") blade(0.72, 0.07);
  else if (kind === "montante") blade(1.25, 0.13);
  else if (kind === "machado") {
    k.put(w, "cyl", wood, [0.05, 1.0, 0.05], [0, 0.35, 0]);
    if(k.species==="kobold"){
      k.sweep(w,steel,[[-.31,.62,0,.004],[-.16,.74,0,.038],[0,.78,0,.056],[.16,.74,0,.038],[.31,.62,0,.005]],1,7);
    } else {
      k.sweep(w,steel,[[-.09,.76,0,.052,.04],[.04,.76,0,.082,.04],[.16,.76,0,.11,.026],[.25,.76,0,.19,.012],[.29,.76,0,.20,.003]],1,9);
    }
    k.put(w, "cone", steel, [0.08, 0.2, 0.05], [0, 0.84, 0]);
  } else if (kind === "malho") {
    k.put(w, "cyl", wood, [0.055, 1.05, 0.055], [0, 0.36, 0]);
    k.put(w, "box", look.magma ? 0x2c2220 : steel, [0.26, 0.24, 0.42], [0, 0.9, 0]);
    k.put(w, "box", look.b, [0.29, 0.07, 0.45], [0, 0.9, 0]);
    if (hot) k.shine(w, "box", look.g, [0.18, 0.16, 0.435], [0, 0.9, 0]);
  } else if (kind === "lanca") {
    k.put(w, "cyl", look.b, [0.04, 1.9, 0.04], [0, 0.35, 0]);
    k.shine(w, "gem", look.g, [0.13, 0.55, 0.05], [0, 1.45, 0]);
    k.put(w, "ring", look.b, [0.24, 0.24, 0.24], [0, 1.2, 0]);
  } else if (kind === "tridente") {
    k.put(w, "cyl", 0x2a1c18, [0.04, 1.2, 0.04], [0, 0.3, 0]);
    k.put(w, "box", 0x2a1c18, [0.24, 0.04, 0.04], [0, 0.9, 0]);
    for (const x of [-0.1, 0, 0.1]) k.shine(w, "cone", look.g, [0.045, 0.26, 0.045], [x, 0.9, 0]);
  } else if (kind === "cajado") {
    k.put(w, "cyl", wood, [0.045, 1.5, 0.045], [0, 0.25, 0]);
    k.put(w, "ring", wood, [0.26, 0.26, 0.3], [0, 1.08, 0]);
    k.shine(w, "gem", look.g, [0.15, 0.2, 0.15], [0, 1.08, 0]);
  } else if (kind === "arco") {
    for (const s of [1,-1]) {
      k.sweep(w,wood,[[0,0,0,.026],[0,.22*s,.078,.024],[0,.44*s,.13,.022],[0,.57*s,.115,.014],[0,.68*s,.16,.008]]);
      k.sweep(w,0xe8e0c8,[[0,.68*s,.16,.003],[0,0,-.18,.003]],0,5);
    }
    k.put(w,"cyl",look.b,[.057,.16,.057]);
  }
}

/* ---------- corpos ---------- */

// Peças de couro e tecido presas aos mesmos ossos do traje, só de perto.
function garment(k: Kit, l: Look, skin: number, H: number) {
  const trim = l.plate ? mix(l.c, 0xffdfab, .46) : 0xd6ac6d;
  const leather = l.plate ? l.b : mix(l.b, 0x422014,.48);
  const edge = mix(leather,trim,.27);
  const sash = k.species==="bandido" ? 0x883623 : l.b;
  if (!l.bones && !l.bare) {
    const f = l.plate ? 1.28 : 1;
    // Fivela vazada, lingueta e bolsa presa à lateral do cinto.
    for(const side of [-1,1]){
      k.put("chest","box",trim,[.012,.082,.015],[.047*side,.011,.158*f+.021]);
      k.put("chest","box",trim,[.098,.011,.015],[0,.011+.036*side,.158*f+.021]);
    }
    k.put("chest","box",leather,[.082,.064,.012],[0,.011,.158*f+.015]);
    k.put("chest","box",trim,[.065,.009,.011],[-.015,.01,.158*f+.03]);
    if(!l.plate){
      k.sweep("chest",sash,[[0,.047,0,.204,.157],[0,.079,0,.193,.15],[0,.1,0,.191,.149]],0,14,.031);
      k.sweep("chest",dim(sash,.64),[[0,.061,0,.203,.161],[0,.074,0,.199,.156]],0,14);
      k.sweep("body",sash,[[.078,-.302,.191,.016,.007],[.091,-.245,.19,.046,.019],
        [.13,-.102,.14,.042,.021],[.113,.095,.116,.046,.018]],0,7);
      k.sweep("body",leather,[[-.19,-.091,.109,.042,.025],[-.189,-.06,.109,.067,.043],
        [-.177,.067,.106,.064,.039],[-.17,.121,.09,.041,.032]],0,8);
      k.sweep("body",edge,[[-.182,.007,.139,.033,.019],[-.182,.06,.131,.068,.026],[-.17,.098,.114,.055,.023]],0,8);
      k.put("body","gem",trim,[.023,.026,.016],[-.181,.033,.157]);
      // Alça diagonal que contorna o ombro, com um fecho no peito.
      k.sweep("chest",leather,[[-.163,.061,.072,.036,.016],[-.093,.18,.131,.042,.017],
        [.018,.311,.164,.039,.016],[.12,.425,.134,.041,.022],[.166,.502,.043,.046,.017],
        [.16,.493,-.074,.042,.024],[.048,.341,-.157,.043,.015],[-.152,.05,-.08,.026,.013]],0,8);
      k.put("chest","cyl",trim,[.069,.022,.069],[.035,.322,.179],[Math.PI/2,0,0]);
      k.put("chest","gem",sash,[.044,.05,.026],[.035,.322,.193]);
      for(const sign of [-1,1]){
        k.sweep("chest",dim(l.c,.68),[[sign*.103,.101,.103,.011],[sign*.15,.248,.099,.021],
          [sign*.19,.315,.084,.012],[sign*.207,.411,.049,.004]],0,6);
        k.sweep("chest",edge,[[sign*.024,.381,.162,.011],[sign*.151,.447,.119,.016],
          [sign*.183,.504,.035,.016],[sign*.165,.47,-.095,.011]],1,6);
      }
      if(!l.robe) k.sweep("body",edge,[[0,-.265,0,.241,.196],[0,-.245,0,.239,.194]],0,20,.038);
    }
  }
  for(const [s,side] of [["L",1],["R",-1]] as const){
    if(!l.bones&&!l.bare){
      const boot = l.plate?l.c:dim(leather,.77);
      const shin="shin"+s;
      k.sweep(shin,boot,[[0,-.429,-.047,.051,.032],[0,-.415,.028,.081,.047],[0,-.422,.132,.074,.039],[0,-.425,.18,.046,.027]],0,9);
      k.sweep(shin,dim(boot,.49),[[0,-.465,.055,.075,.139],[0,-.441,.055,.081,.143]],0,11);
      k.sweep(shin,boot,[[0,-.409,.021,.073,.086],[0,-.295,0,.062,.069],[0,-.148,0,.081,.086],[0,-.107,0,.076,.079]],0,10);
      for(const y of [-.344,-.152]){
        k.sweep(shin,edge,[[0,y-.017,0,.081,.089],[0,y+.016,0,.084,.09]],0,10);
        k.put(shin,"box",trim,[.031,.037,.022],[side*.037,y,.079]);
      }
      if(!l.plate){
        const arm="arm"+s, fore="fore"+s;
        k.sweep(arm,dim(l.c,.76),[[0,-.231,0,.079],[0,-.171,0,.083],[0,-.062,0,.08],[0,.028,0,.078]],0,11,.068);
        k.sweep(arm,edge,[[0,-.242,0,.081],[0,-.212,0,.086]],0,11);
        if(!l.robe){
          k.sweep(fore,leather,[[0,-.233,0,.053],[0,-.174,0,.062],[0,-.084,0,.071]],0,9,.065);
          for(const y of [-.182,-.114])k.sweep(fore,edge,[[0,y-.009,0,.071],[0,y+.012,0,.072]],0,9);
        }
        if(side===-1)for(let i=0;i<2;i++){
          const y=.036-i*.073;
          k.sweep(arm,i?leather:edge,[[0,y-.071,0,.109,.119],[0,y-.017,0,.103,.111],[0,y+.047,0,.069,.071]],0,10);
          k.put(arm,"gem",trim,[.023,.021,.017],[0,y-.027,.115]);
        }
      }
    }
    if(!l.plate&&!l.bones){
      k.sweep("head",dim(skin,.32),[[.056*H*side,.592*H,.462*H,.006],
        [.212*H*side,.64*H,.451*H,.012],[.334*H*side,.67*H,.337*H,.003]],1,6);
      k.sweep("head",mix(skin,0x902e23,.12),[[.14*H*side,.386*H,.418*H,.008],
        [.256*H*side,.422*H,.349*H,.024],[.367*H*side,.422*H,.169*H,.007]],1,6);
      k.put("head","ball",dim(skin,.35),[.013,.008,.013],[side*.014,.317*H,.519*H]);
      if(l.hood){
        k.sweep("head",edge,[[side*H*.43,.026*H,.214*H,.009],[side*.39*H,H*.58,H*.37,.009],
          [side*.288*H,.833*H,.506*H,.008],[0,.84*H,.524*H,.008]],1,6);
        k.sweep("head",dim(l.c,.76),[[side*.37*H,.16*H,-.49*H,.029],[side*.471*H,.568*H,-.364*H,.025],
          [side*.398*H,.989*H,-.103*H,.023],[0,1.243*H,-.274*H,.013]],1,7);
      }
    }
  }
  if(l.hood){
    k.sweep("neck",sash,[[0,-.098,.016,.144,.13],[0,-.047,.017,.151,.16],[0,.028,.031,.127,.122]],0,16,.053);
    k.sweep("neck",dim(sash,.65),[[0,-.063,.025,.152,.156],[0,-.037,.026,.153,.151]],0,16,.048);
  }
}

function gente(k: Kit, l: Look) {
  const skin = l.bones ? l.c : (l.skin ?? l.c);
  const cloth = l.bare ? skin : l.c;
  const fat = l.bones ? 0.5 : l.plate ? 1.28 : 1;
  const hd = l.big ?? 1;
  k.crestOn = "chest";
  k.j("body", null, 0, 0.92, 0);
  if (!l.bones) k.put("body", "ball", dim(cloth, 0.8), [0.34 * fat, 0.26, 0.26 * fat]);
  else k.put("body", "box", skin, [0.26, 0.08, 0.14]);
  for (const [s, x] of [["L", 0.11], ["R", -0.11]] as const) {
    k.j(`leg${s}`, "body", x * (l.plate ? 1.2 : 1), -0.04, 0);
    k.limb(`leg${s}`, 0.42, 0.09 * fat, 0.065 * fat, l.robe ? dim(l.c, 0.6) : l.bare ? skin : dim(cloth, 0.7));
    k.j(`shin${s}`, `leg${s}`, 0, -0.42, 0, [0.06, 0, 0]);
    k.limb(`shin${s}`, 0.38, 0.062 * fat, 0.045 * fat, l.plate ? l.c : l.bare || l.bones ? skin : 0x2e261e);
    k.put(`shin${s}`, "ball", l.plate ? l.b : l.bare || l.bones ? dim(skin, 0.8) : 0x241c16, [0.12 * fat, 0.1, 0.26], [0, -0.41, 0.05]);
    if (l.plate) k.put(`shin${s}`, "ball", l.b, [0.16, 0.16, 0.14], [0, 0, 0.05]);
  }
  if (l.robe) {
    k.sweep("body",l.c,[[0,-.83,-.052,.353,.32],[0,-.64,-.04,.31,.26],[0,-.35,-.01,.237,.199],[0,.07,0,.184,.151]],0,28,.049);
    k.sweep("body",l.b,[[0,-.842,-.052,.36,.324],[0,-.795,-.052,.354,.318]],0,28,.049);
  } else if (!l.bones && !l.bare) {
    k.sweep("body",dim(l.b,.8),[[0,-.27,0,.236*fat,.19*fat],[0,-.11,0,.211*fat,.16*fat],[0,.07,0,.185*fat,.14*fat]],0,20,.038);
    if(l.plate)for(const s of ["L","R"]) {
      for(let i=0;i<3;i++){
        const y=-.055-.087*i;
        k.sweep("leg"+s, i===1?dim(l.c,.79):l.c,[[0,y-.08,.105,.126,.055],[0,y,.12,.132,.058],[0,y+.04,.10,.113,.041]],0,11);
      }
      k.sweep("shin"+s,l.c,[[0,-.357,.015,.07,.08],[0,-.15,.012,.105,.088],[0,-.07,.02,.091,.085]],0,10,.06);
    }
  }
  k.j("chest", "body", 0, 0.1, 0);
  if (l.bones) {
    // Spine, clavicles and sternum bridge the moving joints.
    k.sweep("chest",skin,[[0,-.134,-.014,.044],[0,.103,-.041,.031],[0,.321,-.077,.037],[0,.459,-.071,.043],[0,.545,0,.046]],0,10);
    k.sweep("chest",skin,[[0,.139,.073,.014],[0,.291,.109,.023],[0,.42,.109,.033],[0,.463,.076,.029]],0,8);
    for(const side of [-1,1]){
      k.sweep("chest",skin,[[0,.421,.072,.031],[side*.121,.46,.059,.028],[side*.222,.45,.005,.045],[side*.25,.424,0,.039]],1,8);
      for(let i=0;i<5;i++){
        const x=.168-.007*i,y=.418-i*.061;
        k.sweep("chest",skin,[[0,y,-.061,.016],[side*x*.59,y,-.092,.014],
          [side*x,y-.018,.004,.014],[side*x*.76,y-.026,.075,.016],
          [0,y-.013,.106-.003*i,.011]],1,8);
      }
    }
  } else {
    k.sweep("chest",cloth,[[0,-.08,0,.17*fat,.131*fat],[0,.04,0,.162*fat,.121*fat],
      [0,.2,0,.18*fat,.145*fat],[0,.36,.005,.23*fat,.158*fat],[0,.442,0,.242*fat,.122*fat],
      [0,.50,-.01,.156*fat,.096*fat],[0,.534,0,.085,.065]],0,18);
    if(!l.bare) {
      k.sweep("chest",l.b,[[0,-.036,0,.203*fat,.16*fat],[0,.055,0,.196*fat,.151*fat]],0,18);
      k.put("chest","box",l.plate?l.c:0xab8353,[.083,.071,.032],[0,.012,.157*fat]);
      if(k.close) for(const x of [-.105,.105])k.put("chest","gem",0xd9bc76,[.023,.032,.026],[x,.011,.131*fat]);
    }
  }
  if(l.plate) {
    for(let i=0;i<3;i++){
      const y=.054+.073*i;
      k.sweep("chest",dim(l.c,.87+.05*i),[[0,y,0,.234+.018*i,.201+.011*i],[0,y+.074,0,.216+.018*i,.183+.011*i]],0,12);
    }
    k.sweep("chest",l.c,[[0,.20,.01,.255,.198],[0,.34,.006,.309,.248],[0,.443,0,.323,.226],[0,.515,0,.209,.149]],0,16,.047);
    k.sweep("chest",l.b,[[0,.492,0,.187,.16],[0,.554,0,.164,.142],[0,.571,0,.174,.155]],0,14);
    for (const sign of [-1,1]) {
      k.sweep("chest",l.b,[[0,.25,.235,.014],[.085*sign,.347,.243,.023],[.186*sign,.433,.181,.029],[.262*sign,.458,.101,.011]],2,7);
      if(k.close)for(let j=0;j<3;j++) k.put("chest","gem",l.b,[.043,.075,.04],[sign*(.105+j*.038),.37+.026*j,.232-.025*j],[0,0,-sign*.47]);
    }
    k.put("chest","gem",l.b,[.117,.18,.093],[0,.332,.249]);
    k.shine("chest","gem",l.g,[.071,.113,.042],[0,.332,.286]);
  }
  if (l.wraps) for (let i = 0; i < 5; i++) k.put("chest", "ring", i % 2 ? l.b : dim(l.c, 1.1), [0.4, 0.3, 0.5], [0, 0.04 + i * 0.1, 0], [Math.PI / 2 + (i % 2 ? 0.2 : -0.2), 0.15, 0]);
  if (l.bare && !l.wraps) k.put("chest", "box", l.b, [0.05, 0.5, 0.3], [0, 0.26, 0], [0, 0, 0.6]);

  k.j("neck", "chest", 0, 0.54, 0);
  k.sweep("neck",skin,[[0,-.057,0,l.bones ? .044:.082],[0,.05,0,l.bones ? .033:.058],[0,.122,.015,.057]],0,10);
  k.j("head", "neck", 0, 0.08, 0.01);
  const H = 0.27 * hd;
  if (l.plate && !l.boss) {
    // A single closed bascinet. The visor sits on the same brow ridge.
    k.sweep("head",l.c,[[0,-.012,.044,.083,.088],[0,.083,.018,.143,.169],
      [0,.181,-.014,.164,.171],[0,.263,-.028,.141,.145],[0,.316,-.04,.084,.097],[0,.337,-.043,.013,.021]],0,16);
    const crest=l.horns ? .08:.166;
    k.sweep("head",l.b,[[0,.258,-.022,.032,.129],[0,.325,-.052,.035,.11],[0,.331+crest*.64,-.105,.027,.068],[0,.309+crest,-.201,.003,.011]],0,8);
    for(const side of [-1,1]){
      k.sweep("head",0x11141a,[[0,.13,.194,.022],[side*.082,.145,.152,.03],[side*.147,.158,.081,.013]],1,7);
      k.sweep("head",l.g,[[.018*side,.13,.207,.007],[.075*side,.145,.179,.009],[.138*side,.157,.11,.003]],1,6,0,true);
      k.sweep("head",l.b,[[0,.158,.194,.016],[.082*side,.177,.143,.021],[.151*side,.185,.083,.018],[.156*side,.17,-.025,.013]],1,7);
      if(k.close)for(let i=0;i<3;i++){
        const x=(.035+i*.024)*side;
        k.sweep("head",0x15161b,[[x,.044+i*.01,.17-.012*i,.004],[x,.095+i*.007,.191-.014*i,.006]],0,5);
      }
    }
    k.sweep("head",l.b,[[0,.005,.143,.015],[0,.117,.20,.019],[0,.177,.19,.024],[0,.269,.125,.021],[0,.31,.072,.012]]);
  } else {
    const face = l.mask ? l.b : skin;
    k.sweep("head",face,[[0,H*.02,H*.08,.246*H,.265*H],[0,H*.2,H*.09,H*.323,H*.359],
      [0,H*.425,0,H*.412,H*.479],[0,H*.675,-.02*H,H*.423,H*.494],[0,H*.877,-H*.071,.377*H,.411*H],
      [0,H*1.028,-.088*H,.2*H,.242*H],[0,H*1.05,-.09*H,.056*H,.065*H]],0,17);
    if(k.close)for(const side of [-1,1]) {
      k.sweep("head",dim(face,.68),[[side*.044*H,H*.56,H*.457,H*.042],[side*.215*H,H*.64,H*.425,H*.065],
        [side*.394*H,H*.667,H*.216,H*.041]],1,7);
      if(!l.ears&&!l.bones&&!l.hood)k.put("head","ball",face,[.047,.075,.05],[side*.4*H,.41*H,0]);
    }
    if (l.bones) {
      eyes(k, "head", l.g, H * 0.2, H * 0.55, H * 0.4, 0.055);
      k.put("head","ball",0x150c08,[.147,.068,.062],[0,H*.19,H*.345]);
      teeth(k,"head",6,.059,.057,H*.479,.033,false);
      k.j("jaw","head",0,.046,.031);
      k.sweep("jaw",skin,[[-.064,0,.035,.02],[-.052,-.039,.07,.019],[0,-.05,.084,.022],
        [.052,-.039,.07,.019],[.064,0,.035,.02]],1,7);
      teeth(k,"jaw",6,.051,-.03,.094,.024,true);
      k.put("head", "cone", 0x18120e, [0.03, 0.05, 0.03], [0, H * 0.3, H * 0.46]);
    } else eyes(k, "head", l.boss || l.mask || l.horns || l.halo || l.hood || l.arm === "nada" ? l.g : 0xf0e8d8, H * 0.19, H * 0.55, H * 0.42, 0.038 * hd);
    if (!l.mask && !l.bones) {
      k.sweep("head",dim(face,.93),[[0,.29*H,.455*H,.063*H],[0,.348*H,l.ears ? .588*H:.492*H,.092*H,.083*H],[0,.596*H,.441*H,.047*H]]);
      k.put("head","ball",dim(face,.24),[.089*hd,.015*hd,.021*hd],[0,.181*H,.44*H]);
      k.j("jaw", "head", 0, H * 0.16, H * 0.12);
      k.put("jaw", "ball", dim(face, 0.82), [H * 0.5, H * 0.2, H * 0.55], [0, -0.012, H * 0.14]);
    }
    if (l.mask) k.shine("head", "box", l.g, [0.02, H * 0.7, 0.02], [0, H * 0.45, H * 0.49]);
  }
  if (l.halo && l.bare) {
    // Cachos dourados.
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      const up = 0.95 - (i / 14) * 0.62;
      const wide = Math.sqrt(Math.max(0, 1 - (up - 0.45) ** 2 * 3)) * 0.44;
      const z = Math.cos(a) * H * wide - H * 0.1;
      if (z > H * 0.22 && up < 0.8) continue;
      k.put("head", "ball", i % 2 ? l.b : mix(l.b, 0xffffff, 0.25), [H * 0.46, H * 0.4, H * 0.46], [Math.sin(a) * H * wide, H * (up + 0.08), z]);
    }
  }
  if (l.hood) {
    k.sweep("head",l.c,[[0,.06*H,-.27*H,.51*H,.49*H],[0,H*.45,-.256*H,.527*H,.541*H],
      [0,H*.858,-H*.154,.536*H,.611*H],[0,H*1.12,-H*.061,.362*H,.419*H],[0,H*1.25,-H*.295,.038*H,.099*H]],0,18,.046);
    for(const sign of [-1,1])k.sweep("head",l.b,[[sign*H*.46,H*.011,H*.12,H*.107],
      [sign*.42*H,H*.58,H*.291,H*.091],[sign*.314*H,.845*H,.418*H,.089*H],[0,.899*H,.46*H,.081*H]]);
    k.put("chest", "ball", l.c, [0.5, 0.18, 0.36], [0, 0.5, -0.02]);
  }
  if (l.hat) {
    k.put("head", "cyl", l.b, [0.62, 0.03, 0.62], [0, H * 0.86, 0], [-0.1, 0, 0]);
    const brim = H*.86;
    k.sweep("head",l.b,[[0,brim-.022,0,.181],[0,brim+.055,-.01,.151],[-.032,brim+.194,-.032,.097],
      [-.078,brim+.27,-.071,.054],[-.168,brim+.317,-.118,.006]],0,13,.04);
    k.sweep("head",dim(l.b,.46),[[0,brim+.032,-.011,.171],[0,brim+.092,-.015,.147]],0,14);
    k.shine("head","gem",l.g,[.054,.056,.024],[0,brim+.054,.149]);
    for (let i = 0; i < 6; i++) k.put("head", "ball", 0x5a6448, [0.05, 0.42, 0.05], [Math.cos(i * 0.62 + 3.2) * 0.13, 0.02, Math.sin(i * 0.62 + 3.2) * 0.12]);
  }
  if(l.ears) for(const s of [-1,1]){
    k.sweep("head",skin,[[s*H*.29,.42*H,.004,.048,.025],[s*H*.53,H*.51,-.019,.065,.036],[s*H*.8,.679*H,-.045,.034,.019],[s*H*1.05,.88*H,-.08,.003,.002]],1);
    if(k.close)k.sweep("head",dim(skin,.53),[[s*H*.39,.42*H,.023,.017,.008],[s*H*.55,H*.51,.012,.035,.009],[s*H*.87,.742*H,-.043,.001,.002]],1);
  }
  if (l.beard) {
    k.put("head", "cone", l.boss ? 0xd8e8f0 : l.b, [0.2, l.boss ? 0.5 : 0.32, 0.12], [0, 0.07, 0.1], [Math.PI - 0.12, 0, 0]);
    k.put("head", "hood", l.boss ? 0xd8e8f0 : l.b, [H * 1.02, H * 1.1, H * 1.08], [0, H * 0.6, -0.02], [-0.5, 0, 0]);
  }
  for (let i = 0; i < (l.horns ?? 0); i++) {
    for (const s of [1, -1]) {
      const len = 0.42 - i * 0.1 + (l.boss ? 0.14 : 0);
      k.horn("head", l.boss && l.a === "gente" && l.beard ? 0xd8eef8 : mix(l.b, 0x181010, 0.4), [0.09 * s, H * (0.92 - i * 0.18), 0.03 - i * 0.06], [0.1 - i * 0.5, 0, -s * (0.6 + i * 0.35)], len, i % 2 ? 0.9 : -0.7, 0.045);
    }
  }
  if (l.halo) {
    k.j("halo", "head", 0, H * (l.boss ? 0.6 : 1.25), l.boss ? -0.2 : -0.02, [l.boss ? 0 : Math.PI / 2 - 0.12, 0, 0]);
    const R = l.boss ? 0.95 : 0.4;
    k.shine("halo", "ring", l.g, [R, R, R * 0.6]);
    if (l.boss) {
      k.shine("halo", "ring", l.b, [R * 0.72, R * 0.72, R * 0.5]);
      for (let i = 0; i < 12; i++) k.shine("halo", "gem", i % 3 ? l.b : l.g, [0.05, i % 3 ? 0.16 : 0.3, 0.03], [Math.sin((i / 12) * 6.283) * R * 0.6, Math.cos((i / 12) * 6.283) * R * 0.6, 0], [0, 0, (-i / 12) * 6.283]);
    }
  }
  for (const [s, x] of [["L", 0.25], ["R", -0.25]] as const) {
    k.j(`arm${s}`, "chest", x * (l.plate ? 1.22 : 1), 0.44, 0, [0, 0, x > 0 ? 0.12 : -0.12]);
    k.limb(`arm${s}`, 0.29, 0.068 * fat, 0.05 * fat, l.robe ? l.c : l.bare || l.bones ? skin : cloth);
    k.j(`fore${s}`, `arm${s}`, 0, -0.29, 0, [-0.35, 0, 0]);
    k.limb(`fore${s}`, 0.26, 0.052 * fat, 0.038 * fat, l.plate ? l.c : skin);
    if (l.robe) k.put(`fore${s}`, "skirt", l.c, [0.24, 0.24, 0.24], [0, -0.13, 0]);
    k.j(`hand${s}`, `fore${s}`, 0, -0.29, 0);
    const glove=l.plate?l.b:skin;
    const fingers=l.arm==="garras"||l.arm==="nada";
    const side=Math.sign(x);
    k.put("hand"+s,"ball",glove,[.104,.137,.111],[0,-.009,.008]);
    if(k.close) {
      for(let i=-1.5;i<=1.5;i++) {
        const z=i*.026+.014;
        k.sweep("hand"+s,glove,[[.032*side,-.014,z,.016],[.035*side,-.055,z,.016],
          [.007*side,fingers?-.103:-.074,z+.004,.013],[-.02*side,fingers?-.124:-.051,z+.008,.009]],2,6);
      }
      k.sweep("hand"+s,glove,[[-.012*side,.017,.039,.022],[-.044*side,-.006,.055,.02],[-.038*side,-.038,.06,.012]],2,7);
    }
    if(fingers)for(let i=-1;i<=1;i++)k.sweep("hand"+s,dim(skin,.36),[[0,-.079,.026*i,.012],[0,-.131,.032*i+.011,.013],[0,-.18,.04*i+.044,.001]],0,6);
    if(l.plate){
      for(let i=0;i<3;i++){
        const y=.114-i*.064, w=.11+i*.019;
        k.sweep("arm"+s,i===1?l.b:l.c,[[0,y-.068,0,w+.02,w+.018],[0,y,0,w,w],[0,y+.016,0,w*.76,w*.78]],0,12,.05);
      }
      k.sweep("fore"+s,l.c,[[0,-.239,0,.068],[0,-.125,0,.079],[0,-.038,.008,.096]],0,10,.07);
    }
    if(!l.bones&&!l.robe)k.put("fore"+s,"cyl",l.b,[.119*fat,.057,.119*fat],[0,-.219,0]);
  }
  if (k.close) garment(k, l, skin, H);
  weapon(k, "handR", "R", l);
  if (l.arm === "duas") weapon(k, "handL", "L", l);
  if (l.shield) {
    k.sweep("foreL",l.b,[[.101,-.53,.04,.022,.035],[.101,-.352,.04,.155,.043],
      [.101,-.091,.04,.242,.061],[.101,.139,.04,.23,.054],[.101,.219,.04,.126,.036]],2,10);
    for(const sign of [-1,1])k.sweep("foreL",l.b,[[.154,-.162,.04,.024],[.151,-.092,.04+.125*sign,.013],[.127,.102,.04+.145*sign,.011]],0,6);
    k.sweep("foreL",l.c,[[.121,-.467,.04,.017,.016],[.121,-.34,.04,.125,.037],
      [.121,-.088,.04,.207,.063],[.121,.122,.04,.192,.033],[.121,.188,.04,.099,.022]],2,10);
    k.shine("foreL", "gem", l.g, [0.06, 0.2, 0.12], [0.17, -0.14, 0.04]);
  }
  if (l.cape !== undefined) {
    let hook = "chest";
    for (let i = 0; i < 3; i++) {
      k.j(`cape${i}`, hook, 0, i === 0 ? 0.5 : -0.36, i === 0 ? -0.2 : 0, [i === 0 ? 0.12 : 0, 0, 0], "cape");
      const w=.244+.043*i;
      k.sweep("cape"+i,l.cape,[[0,-.372,0,w+.045,.051],[0,-.17,.011,w+.025,.055],[0,.015,0,w,.051]],0,24,.086);
      if(i===2)k.sweep("cape"+i,l.b,[[0,-.38,0,w+.049,.055],[0,-.341,0,w+.046,.058]],0,24,.086);
      hook = `cape${i}`;
    }
  }
  const wings = l.wings ?? 0;
  const bat = !!l.horns;
  if (wings > 0 && wings < 4) {
    for (let i = 0; i < wings; i++) for (const s of [1, -1] as const) wing(k, "chest", i, s, [0.1, 0.42 - i * 0.2, -0.16], (l.boss ? 2.1 : 1.5) - i * 0.4, 0.5 - i * 0.75, l, bat ? "couro" : "pena");
  } else if (wings >= 4) {
    for (let i = 0; i < 3; i++) for (const s of [1, -1] as const) wing(k, "chest", i, s, [0.1, 0.52 - i * 0.18, -0.18], [2.1, 2.4, 1.7][i], [1, 0.15, -0.6][i], l, i === 1 ? "luz" : "pena");
  }
  if (l.tailH) tail(k, "body", 4, [0, -0.02, -0.12], 0.26, 0.05, skin, l.g, true);
  const y = 0.4;
  k.spike(1, l.b, 0.2, [0.254 * fat, y, 0], [0, 0, -0.7]);
  k.spike(1, l.b, 0.2, [-0.254 * fat, y, 0], [0, 0, 0.7]);
  k.spike(2, l.b, 0.32, [0.27 * fat, y + 0.03, -0.09], [-0.3, 0, -0.45]);
  k.spike(2, l.b, 0.32, [-0.27 * fat, y + 0.03, -0.09], [-0.3, 0, 0.45]);
  for (let i = 0; i < 3; i++) k.spike(3, l.b, 0.42 - i * 0.07, [0, 0.42 - i * 0.16, -0.13], [-0.95, 0, 0]);
  k.height = 1.78 + (hd - 1) * 0.3 + (l.horns ? 0.25 : 0) + (l.hat ? 0.3 : 0) + (l.halo ? 0.25 : 0);
}

function tail(k: Kit, parent: string, n: number, at: V3, seg: number, r: number, color: number, tip: number, barb = false, tag = "tail") {
  let hook = parent;
  for (let i = 0; i < n; i++) {
    const name = `${tag}${i}`;
    k.j(name, hook, i ? 0 : at[0], i ? 0 : at[1], i ? -seg : at[2], [i ? 0 : -0.35, 0, 0], tag);
    const w = r * (1 - (i / n) * 0.7);
    const g = indexed(new THREE.CylinderGeometry(r * (1 - ((i + 1) / n) * 0.7), w, seg * 1.05, 8).rotateX(-Math.PI / 2));
    k.put(name, g, color, [1, 1, 1], [0, 0, -seg / 2]);
    k.put(name, "ball", color, [w * 2, w * 2, w * 2]);
    hook = name;
  }
  if (barb) k.put(hook, "cone", tip, [0.13, 0.2, 0.05], [0, 0, -seg], [-Math.PI / 2, 0, 0]);
  return hook;
}

function fera(k: Kit, l: Look) {
  const b = l.bulk ?? 1;
  const feline = k.species === "oncaLiquen", armadillo = k.species === "tatuLaje";
  const low = l.low ? 1 : 0;
  const hy = low ? 0.42 : 0.74;
  const belly = l.magma ? dim(l.c, 0.8) : mix(l.c, 0xffffff, 0.12);
  k.j("body", null, 0, hy, 0);
  // Narrow waist between the haunches and the deeper rib cage.
  k.sweep("body",l.c,[
    [0,.056,-.644,.055*b,.063*b],[0,.04,-.55,.16*b,.17*b],[0,.031,-.37,.211*b,.224*b],
    [0,.034,-.13,.186*b,.172*b],[0,.021,.079,.222*b,.234*b],[0,.043,.291,.243*b,.252*b],
    [0,.056,.492,.186*b,.218*b],[0,.081,.585,.122*b,.127*b]],0,14);
  k.sweep("body",belly,[[0,-.091*b,-.24,.066*b,.035*b],[0,-.12*b,-.084,.123*b,.047*b],
    [0,-.151*b,.165,.165*b,.084*b],[0,-.117*b,.386,.144*b,.085*b],[0,-.011,.55,.087*b,.051*b]],0,11);
  k.j("neck", "body", 0, 0.12, 0.48);
  k.put("neck", "ball", l.c, [0.3 * b, 0.34 * b, 0.42], [0, 0.06, 0.06], [-0.5, 0, 0]);
  k.j("head", "neck", 0, low ? 0.02 : 0.2, 0.18);
  const sn = l.snout ?? 1;
  k.put("head", "ball", l.c, [0.3 * Math.sqrt(b), 0.29, 0.34], [0, 0.03, 0.05]);
  if (l.beak) {
    k.put("head", "ball", l.b, [0.29, 0.28, 0.32], [0, 0.04, 0.04]);
    k.put("head", "cone", l.g, [0.15, 0.3, 0.17], [0, 0.03, 0.16], [Math.PI / 2 + 0.25, 0, 0]);
    k.j("jaw", "head", 0, -0.03, 0.12);
    k.put("jaw", "cone", dim(l.g, 0.8), [0.11, 0.17, 0.06], [0, 0, 0.03], [Math.PI / 2, 0, 0]);
  } else {
    const nose=.12+.28*sn, r=Math.sqrt(b);
    k.sweep("head",mix(l.c,l.b,.29),[[0,.034,.106,.125*r,.104],[0,.028,.175,.102*r,.086],
      [0,.009,.104+.19*sn,.079*r,.072],[0,.006,nose-.026,.084*r,.059],[0,.013,nose,.061*r,.043]],0,12);
    if(!l.tusks)k.sweep("head",0x191414,[[0,.045,nose-.048,.055,.023],
      [0,.046,nose,.053,.036],[0,.042,nose+.02,.032,.019]],0,9);
    const fang = .085 + .245 * sn;
    k.sweep("head",0x301a1b,[[0,-.025,.14,.077*r,.046],[0,-.041,.13+.155*sn,.079*r,.032],
      [0,-.029,nose-.044,.071*r,.029],[0,-.021,nose-.013,.04*r,.018]],0,9);
    if (!armadillo) teeth(k, "head", 4, .049*r, -.035, fang, .052, false);
    if(k.close && !l.tusks && !armadillo) for(const sign of [-1,1]){
      // Caninos curvos cravados na gengiva, vibrissas e narinas.
      const x=sign*r;
      k.sweep("head",0xe2d8bb,[[.064*x,-.024,fang-.028,.017],[.066*x,-.067,fang-.034,.012],[.061*x,-.111,fang-.056,.001]],0,7);
      k.sweep("head",0x080604,[[.021*sign,.059,nose,.011],[.028*sign,.052,nose+.016,.012],[.036*sign,.049,nose+.012,.005]],1,6);
      for(let j=0;j<4;j++){
        const z=nose-.057-j*.017;
        k.sweep("head",dim(belly,.81),[[.07*x,.018-j*.007,z,.003],[.103*x,.011-j*.008,z-.026,.002],[.156*x,-.013-j*.009,z-.077,.0004]],1,4);
      }
    }
    k.j("jaw", "head", 0, -0.05, 0.08);
    k.put("jaw", "ball", dim(l.c, 0.75), [0.14 * Math.sqrt(b), 0.07, 0.32 * sn], [0, -0.01, 0.13 * sn]);
    if (!armadillo) teeth(k, "jaw", 4, 0.05, 0, 0.22 * sn, 0.05, true);
  }
  for(const side of [-1,1]){
    const x=side*Math.sqrt(b);
    k.sweep("head",dim(l.c,.76),[[.024*x,.09,.187,.014],[.089*x,.124,.156,.029],
      [.139*x,.106,.079,.024],[.157*x,.082,.033,.003]],1,8);
    if(!low && !l.tusks)for(let i=0;i<(k.close?3:1);i++){
      const y=.07-i*.055;
      k.sweep("head",mix(l.c,belly,i*.31),[[.099*x,y,.112,.043],[.125*x,y-.028,.05,.055],
        [.16*x,y-.062,-.024,.04],[.194*x,y-.103,-.089,.002]],1,7);
    }
  }
  eyes(k, "head", l.g, .089*Math.sqrt(b), .082, .166, .049);
  if (l.moss || feline) {
    // Orelha arredondada do urso e da onça.
    for (const s of [1, -1]) {
      k.put("head", "ball", feline ? l.b : l.c, [0.14, 0.14, 0.07], [0.14 * s, 0.17, -0.01]);
      k.put("head", "ball", feline ? 0xf2bc76 : dim(l.c, 0.6), [0.08, 0.08, 0.05], [0.14 * s, 0.17, 0.02]);
    }
  } else if (l.tusks) {
    for (const s of [1, -1]) k.put("head", "cone", dim(l.c, 0.8), [0.12, 0.17, 0.05], [0.16 * s, 0.13, -0.02], [0.5, 0, -s * 1.15]);
    k.put("head", "cyl", 0xb08078, [0.15, 0.05, 0.13], [0, 0.03, 0.14 + 0.28 * sn], [Math.PI / 2, 0, 0]);
    for (const s of [1, -1]) k.put("head", "ball", 0x2a1614, [0.035, 0.05, 0.02], [0.033 * s, 0.03, 0.17 + 0.28 * sn]);
  } else if (!low) for (const s of [1, -1]) k.put("head", "cone", l.b, [0.1, l.sun ? 0.1 : 0.2, 0.06], [0.1 * s, 0.14, -0.01], [-0.15, 0, -s * 0.25]);
  if (l.tusks) for (const s of [1, -1]) k.horn("head", 0xf0e6cc, [0.08 * s, -0.02, 0.28], [1, 0, -s * 0.5], 0.24, -1.5, 0.028, 4);
  for (let i = 0; i < (l.horns ?? 0); i++) for (const s of [1, -1]) k.horn("head", 0x1a1212, [0.09 * s, 0.15, 0.04], [-0.3, 0, -s * 0.5], 0.36, -1.1, 0.04);
  if(k.close && !low && !l.beak) for(const side of [-1,1]){
    // O pelo segue o flanco. Os tufos mais claros recobrem a escápula.
    for(let n=0;n<27;n++){
      const t=(n%9)/8, tier=Math.floor(n/9);
      const z=.432-.901*t+.021*Math.sin(n*16);
      const y=(.17-.071*tier+.021*Math.cos(n*27))*b;
      const x=side*b*(.211+.015*tier-.038*t-.035*Math.sin(Math.PI*t));
      const h=(.047+.013*Math.sin(n*5.41))*b;
      const tint=feline && (n + tier) % 3 === 1 ? l.b : mix(l.c,tier===0?l.b:belly,.18+.24*(n%3)/3);
      k.sweep("body",tint,[[x*.67,y,z,.032*b,.051*b],[x*.92,y-.022,z-.047,.023*b,h],
        [x*1.04,y-.054,z-.089,.011*b,h*.66],[x*1.06,y-.081,z-.149,.001,.001]],0,5);
    }
    if(!l.moss&&!l.tusks&&!feline){
      const h=l.sun?.083:.161;
      k.sweep("head",mix(belly,l.b,.64),[[.102*side,.119,.011,.043,.022],[.113*side,.142+.38*h,.011,.033,.012],[.137*side,.15+h,-.021,.002]],0,7);
    }
  }
  const mane = l.mane ?? 0;
  if (mane) {
    const n = l.sun ? 18 : 12;
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n;
      const x=Math.sin(a)*b, y=Math.cos(a)*b;
      const r=(l.sun ? .302:.219)*(.84+.15*mane+.08*(i%3));
      k.sweep("neck",i%2?l.b:mix(l.b,l.c,.39),[[.088*x,.11+.088*y,.155,.067],
        [.153*x,.11+.153*y,.089,.092],[.78*r*x,.084+.78*r*y,.017,.061],
        [r*x,.051+r*y,-.112,.002]],2,7);
      if(l.sun&&k.close&&i%2) k.sweep("neck",l.g,[[.126*x,.11+.126*y,.173,.006],
        [.181*x,.108+.181*y,.168,.013],[.81*r*x,.105+.81*r*y,.05,.004]],2,5,0,true);
    }
    if (!l.sun) for (let i = 0; i < 5; i++) k.put("body", "cone", l.b, [0.14, 0.17 * mane, 0.13], [0, 0.22 * b + 0.02, 0.34 - i * 0.16], [-0.85, 0, 0]);
  }
  if (l.moss) for (let i = 0; i < 9; i++) k.put("body", "ball", i % 2 ? l.b : dim(l.b, 0.75), [0.24, 0.13, 0.26], [Math.sin(i * 2.4) * 0.2, 0.32 - (i % 3) * 0.05, 0.4 - i * 0.1]);
  if (l.magma) for (let i = 0; i < 8; i++) k.shine("body", "box", l.g, [0.025, 0.2, 0.03], [(i % 2 ? 1 : -1) * 0.205 * b, 0.02 + (i % 3) * 0.05, 0.4 - i * 0.12], [0.6 * (i % 2 ? 1 : -1), 0, 0]);
  if (l.spikes) for (let i = 0; i < 7; i++) (l.magma || low ? k.shine.bind(k) : k.put.bind(k))("body", "cone", low ? l.g : l.b, [0.07, 0.2, 0.07], [0, 0.2 * b, 0.42 - i * 0.14], [-0.6, 0, 0]);
  const T = low ? 0.2 : 0.36;
  const S = low ? 0.22 : 0.36;
  for (const [n, x, z] of [["FL", 0.17, 0.36], ["FR", -0.17, 0.36], ["BL", 0.16, -0.42], ["BR", -0.16, -0.42]] as const) {
    const back = n[0] === "B";
    k.j(`leg${n}`, "body", x * b, -0.04, z, [back ? 0.18 : 0, 0, low ? Math.sign(x) * 0.95 : 0]);
    k.limb(`leg${n}`, T, (back ? 0.105 : 0.085) * Math.sqrt(b), 0.055 * b, l.c);
    k.j(`shin${n}`, `leg${n}`, 0, -T, 0, [back ? -0.32 : 0, 0, low ? -Math.sign(x) * 0.95 : 0]);
    k.limb(`shin${n}`, S - 0.05, 0.05 * b, 0.036 * b, mix(l.c, l.b, 0.45));
    k.put(`shin${n}`, "ball", l.b, [0.12 * b, 0.08, 0.17], [0, -S + 0.03, 0.03]);
    for (let i = -1; i <= 1; i++) {
      const toe=i*.043*b;
      if (k.close) {
        k.sweep(`shin${n}`,mix(l.c,l.b,.75),[[toe*.82,-S+.029,.045,.032*b],[toe,-S+.028,.086,.031*b,.039],
          [toe*1.06,-S+.021,.121-.011*Math.abs(i),.023*b,.025],[toe,-S+.018,.133-.011*Math.abs(i),.009]],0,7);
        k.sweep(`shin${n}`,0x271c16,[[toe,-S+.025,.091,.014],[toe*1.08,-S+.021,.133,.011],[toe*1.12,-S+.005,.155,.001]],0,6);
      } else k.put(`shin${n}`,"cone",0x1a1412,[.025,.07,.025],[toe,-S+.02,.079],[Math.PI*.6,0,0]);
    }
  }
  if (l.wings) for (const s of [1, -1] as const) wing(k, "body", 0, s, [0.16, 0.24, 0.2], 1.9, 0.55, l, "pena");
  const tl = l.tail ?? 0.8;
  const end = tail(k, "body", low ? 5 : 3, [0, 0.08, -0.6], 0.19 * tl + 0.03, low ? 0.13 : 0.06 + (l.mane && !l.sun ? 0.02 * l.mane : 0), l.c, l.b);
  if (feline || armadillo) {
    const len = 0.19 * tl + 0.03;
    for (let i = 0; i < (low ? 5 : 3); i++) {
      const r = (low ? 0.13 : 0.06) * (1 - i * 0.7 / (low ? 5 : 3));
      k.put("tail" + i, "cyl", l.b, [r * 2.03, 0.045, r * 2.03], [0, 0, -len * 0.4], [Math.PI / 2, 0, 0]);
    }
    k.put(end, "ball", l.b, [0.062, 0.062, 0.1], [0, 0, -len]);
  } else if(k.close && !low && !l.tusks && !l.moss) {
    const len=.19*tl+.03;
    for(let j=0;j<3;j++) {
      const r=.064+.017*Math.sin(j*1.4);
      const joint="tail"+j;
      k.sweep(joint,j===2?l.b:l.c,[[0,0,.024,r*.79],[0,.001,-len*.46,r,r*1.23],[0,-.007,-len*.94,r*.8],[0,-.01,-len*1.26,j===2?.001:r*.51]],0,10);
      for(let i=0;i<7;i++){
        const a=i*.898+j*.56,x=r*Math.cos(a),y=r*Math.sin(a);
        k.sweep(joint,mix(l.c,l.b,.28*(j+1)),[[x*.67,y*.71,0,r*.37],[x,y,-len*.56,r*.39],[x*1.15,y*1.23,-len*1.14,.001]],0,5);
      }
    }
  } else k.put(end, "ball", l.b, [0.13, 0.13, 0.26], [0, 0, -0.1 - 0.08 * tl]);
  const top = 0.24 * b;
  k.spike(1, l.b, 0.2, [0, top, 0.32], [-0.5, 0, 0]);
  k.spike(1, l.b, 0.18, [0, top, 0.12], [-0.6, 0, 0]);
  for (const s of [1, -1]) {
    k.spike(2, l.b, 0.3, [0.14 * s * b, top - 0.06, 0.32], [-0.4, 0, -s * 0.6]);
    k.spike(3, l.b, 0.42, [0.16 * s * b, top - 0.08, 0.1], [-0.6, 0, -s * 0.55]);
  }
  k.spike(3, l.b, 0.34, [0, top, -0.1], [-0.8, 0, 0]);
  k.height = hy + 0.72;
}

function cervo(k: Kit, l: Look) {
  const bark = l.c;
  const leaf = l.b;
  k.j("body", null, 0, 1.0, 0);
  k.put("body", "ball", bark, [0.5, 0.56, 0.8], [0, 0.05, 0.3]);
  k.put("body", "ball", dim(bark, 0.85), [0.4, 0.44, 0.9], [0, 0, -0.1]);
  k.put("body", "ball", bark, [0.44, 0.48, 0.6], [0, 0.04, -0.45]);
  for (let i = 0; i < 16; i++) k.put("body", "ball", i % 3 ? leaf : dim(leaf, 0.7), [0.26, 0.15, 0.3], [Math.sin(i * 2.4) * 0.2, 0.27 - Math.abs(Math.sin(i * 2.4)) * 0.1, 0.5 - i * 0.075], [0, i, 0]);
  for (let i = 0; i < 9; i++) k.put("body", "cyl", dim(bark, 0.65), [0.035, 0.62, 0.035], [(i % 2 ? 1 : -1) * 0.2, 0, 0.42 - i * 0.12], [0.5, 0, (i % 2 ? 1 : -1) * 0.25]);
  for (let i = 0; i < 6; i++) k.shine("body", "ball", l.g, [0.05, 0.09, 0.05], [(i % 2 ? 1 : -1) * 0.235, -0.02 + (i % 3) * 0.07, 0.42 - i * 0.16]);
  k.j("neck0", "body", 0, 0.16, 0.58, [0.5, 0, 0], "neck");
  k.limb("neck0", -0.42, 0.18, 0.13, bark);
  k.j("neck1", "neck0", 0, 0.4, 0, [0.1, 0, 0], "neck");
  k.limb("neck1", -0.34, 0.13, 0.1, bark);
  for (let i = 0; i < 10; i++) k.put(i < 5 ? "neck0" : "neck1", "cone", i % 2 ? leaf : 0x7a7060, [0.12, 0.34, 0.08], [Math.sin(i * 1.7) * 0.09, 0.1 + (i % 5) * 0.06, 0.09], [Math.PI * 0.86, 0, Math.sin(i) * 0.2]);
  k.j("head", "neck1", 0, 0.36, 0.02, [0.3, 0, 0]);
  // Caveira de cervo.
  const bone = 0xe4dcc4;
  k.put("head", "ball", bone, [0.26, 0.26, 0.32], [0, 0.05, 0.03]);
  k.put("head", "ball", bone, [0.16, 0.15, 0.48], [0, -0.01, 0.26]);
  k.put("head", "ball", dim(bone, 0.6), [0.08, 0.06, 0.1], [0, 0.03, 0.46]);
  k.j("jaw", "head", 0, -0.06, 0.08);
  k.put("jaw", "ball", dim(bone, 0.85), [0.11, 0.06, 0.38], [0, -0.02, 0.15]);
  eyes(k, "head", l.g, 0.1, 0.08, 0.13, 0.075);
  for (const s of [1, -1]) {
    k.put("head", "cone", bark, [0.1, 0.26, 0.06], [0.14 * s, 0.08, -0.06], [0, 0, -s * 1.3]);
    // Galhada: haste que sobe curvando para trás, com pontas.
    const at = new THREE.Vector3(0.08 * s, 0.16, 0);
    const e = new THREE.Euler(-0.25, 0, -s * 0.75);
    const step = new THREE.Vector3();
    for (let i = 0; i < 7; i++) {
      const w = 0.09 * (1 - i / 9);
      k.put("head", "cone", dim(bark, 1.15), [w * 1.3, 0.3, w * 1.3], [at.x, at.y, at.z], [e.x, 0, e.z]);
      step.set(0, 0.18, 0).applyEuler(e);
      at.add(step);
      e.z += s * 0.13;
      e.x += i < 3 ? -0.12 : 0.2;
      if (i > 0) {
        k.put("head", "cone", dim(bark, 1.25), [0.05, 0.34 - i * 0.02, 0.05], [at.x, at.y, at.z], [0.75, 0, -s * 0.35]);
        k.shine("head", "ball", l.g, [0.045, 0.045, 0.045], [at.x, at.y + 0.02, at.z]);
        k.put("head", "ball", i % 2 ? leaf : dim(leaf, 0.75), [0.17, 0.1, 0.17], [at.x + s * 0.04, at.y + 0.05, at.z - 0.04]);
      }
    }
  }
  for (const [n, x, z] of [["FL", 0.17, 0.4], ["FR", -0.17, 0.4], ["BL", 0.16, -0.52], ["BR", -0.16, -0.52]] as const) {
    const back = n[0] === "B";
    k.j(`leg${n}`, "body", x, -0.08, z, [back ? 0.22 : 0, 0, 0]);
    k.limb(`leg${n}`, 0.46, back ? 0.13 : 0.11, 0.055, bark);
    k.j(`shin${n}`, `leg${n}`, 0, -0.46, 0, [back ? -0.38 : 0, 0, 0]);
    k.limb(`shin${n}`, 0.42, 0.052, 0.04, dim(bark, 0.8));
    k.put(`shin${n}`, "cone", 0x241a12, [0.13, 0.13, 0.16], [0, -0.46, 0.01]);
    k.shine(`shin${n}`, "ring", l.g, [0.13, 0.13, 0.14], [0, -0.32, 0], [Math.PI / 2, 0, 0]);
  }
  tail(k, "body", 3, [0, 0.14, -0.72], 0.14, 0.07, leaf, leaf);
  k.height = 2.55;
}

// Cristal central encaixado em placas de pedra com sulcos ramificados.
function stoneInlay(k: Kit, l: Look) {
  // Mesmo de longe, manter as placas que dão suporte às fissuras luminosas.
  const dark = dim(l.c,.41), edge = mix(l.c,l.b,.56);
  k.sweep("neck",dark,[[0,-.157,-.023,.177],[0,-.035,.032,.185],[0,.087,.041,.122]],0,8,.091);
  if(k.close) k.sweep("neck",edge,[[0,-.068,.027,.189],[0,-.014,.027,.185]],0,8,.058);
  k.put("chest","gem",dark,[.275,.398,.171],[0,.404,.271]);
  if(k.close) k.put("chest","gem",edge,[.217,.339,.142],[0,.404,.301]);
  k.shine("chest","gem",l.g,[.143,.242,.098],[0,.404,.344]);
  for(const [s,d] of [["L",1],["R",-1]] as const) {
    const fore="fore"+s, hand="hand"+s;
    k.sweep("head",dark,[[0,.074,.151,.027],[.076*d,.107,.144,.049],[.137*d,.123,.062,.034]],1,7);
    if(k.close) k.sweep("head",edge,[[0,.15,.163,.025],[.095*d,.184,.144,.052],[.158*d,.199,.034,.021]],1,6);
    k.sweep("chest",edge,[[.053*d,.453,.263,.072],[.149*d,.496,.219,.133,.116],
      [.277*d,.53,.18,.126,.092],[.42*d,.59,.082,.059]],1,7,.105);
    if(k.close) for(const sign of [-1,1]){
      const path:Ring[] = [[.067*d,.42+sign*.019,.327,.021],[.141*d,.421+sign*.096,.333,.019],
        [.212*d,.45+sign*.049,.316,.016],[.291*d,.454+sign*.103,.265,.014],[.351*d,.49+sign*.103,.185,.003]];
      k.sweep("chest",dark,path,2,6);
      k.sweep("chest",l.g,path.map(([x,y,z,r])=>[x,y,z+.015,r*.51]),2,6,0,true);
    }
    if(k.close) k.sweep(fore,dark,[[0,-.461,0,.107],[0,-.344,0,.146],[0,-.238,0,.135]],0,8);
    k.sweep(fore,edge,[[0,-.402,0,.148],[0,-.355,0,.171],[0,-.277,0,.147]],0,8,.086);
    k.sweep(fore,l.g,[[0,-.33,0,.162],[0,-.311,0,.154]],0,8,.094,true);
    k.sweep(fore,edge,[[0,-.278,.078,.078],[.02*d,-.171,.107,.115,.074],[.032*d,-.047,.086,.051]],0,7);
    if(!k.close) continue;
    k.sweep(fore,l.g,[[0,-.279,.152,.004],[.042*d,-.187,.179,.012],[-.01*d,-.142,.169,.009],
      [.028*d,-.07,.131,.004]],2,6,0,true);
    for(let i=-1;i<=1;i++)k.sweep(hand,i?l.c:edge,[[.092*d,-.042,i*.094,.062],[.087*d,-.141,i*.094,.063],
      [.016*d,-.197,i*.09,.054],[-.043*d,-.163,i*.082,.034]],2,6);
    k.sweep(hand,edge,[[-.079*d,-.024,.086,.071],[-.114*d,-.105,.114,.063],[-.064*d,-.156,.126,.035]],2,6);
  }
}

function bruto(k: Kit, l: Look) {
  const shape: Shape = l.rock ? "rock2" : "ball";
  k.crestOn = "chest";
  k.j("body", null, 0, 0.72, 0);
  k.put("body", shape, dim(l.c, 0.85), [0.58, 0.44, 0.44]);
  for (const [s, x] of [["L", 0.19], ["R", -0.19]] as const) {
    k.j(`leg${s}`, "body", x, -0.04, 0);
    k.put(`leg${s}`, shape, l.c, [0.27, 0.42, 0.29], [0, -0.15, 0]);
    k.j(`shin${s}`, `leg${s}`, 0, -0.32, 0);
    k.put(`shin${s}`, shape, dim(l.c, 0.85), [0.26, 0.38, 0.28], [0, -0.13, 0]);
    k.put(`shin${s}`, shape, l.rock ? l.c : l.b, [0.29, 0.15, 0.4], [0, -0.29, 0.06]);
  }
  k.j("chest", "body", 0, 0.16, 0, [0.12, 0, 0]);
  k.put("chest", shape, l.c, [0.78, 0.6, 0.56], [0, 0.18, 0]);
  k.put("chest", shape, l.c, [0.98, 0.52, 0.62], [0, 0.48, 0]);
  if (l.rock) {
    for (const [x, y, z, w] of [[0.3, 0.68, -0.08, 0.36], [-0.32, 0.66, -0.06, 0.4], [0, 0.72, -0.2, 0.34], [0.2, 0.2, 0.2, 0.28], [-0.22, 0.32, 0.22, 0.26]]) k.put("chest", "rock", mix(l.c, l.b, 0.35), [w, w * 0.9, w], [x, y, z], [x * 5, y * 7, z * 3]);
  }
  if (l.fur) for (let i = 0; i < 22; i++) k.put("chest", "cone", i % 3 ? l.c : dim(l.c, 0.88), [0.17, 0.3, 0.12], [Math.sin(i * 2.4) * 0.42, 0.68 - (i % 7) * 0.09, Math.cos(i * 2.4) * 0.24], [Math.PI * 0.92 - Math.cos(i * 2.4) * 0.35, 0, Math.sin(i * 2.4) * 0.35]);
  k.j("neck", "chest", 0, 0.64, 0.16);
  k.j("head", "neck", 0, 0.04, 0.06);
  if (l.fur) {
    k.put("head", "ball", l.c, [0.38, 0.4, 0.36], [0, 0.1, 0]);
    k.put("head", "ball", l.b, [0.26, 0.28, 0.14], [0, 0.07, 0.13]);
    for (const s of [1, -1]) k.horn("head", 0x3a3430, [0.14 * s, 0.22, 0], [0, 0, -s * 1], 0.3, -1, 0.045);
    k.j("jaw", "head", 0, -0.02, 0.08);
    k.put("jaw", "ball", dim(l.b, 0.8), [0.2, 0.09, 0.18], [0, -0.03, 0.06]);
    teeth(k, "jaw", 4, 0.07, 0, 0.13, 0.06, true);
  } else {
    k.put("head", "rock2", l.c, [0.32, 0.34, 0.32], [0, 0.1, 0]);
    k.put("head", "box", l.b, [0.3, 0.07, 0.1], [0, 0.18, 0.12]);
    if (l.crown) for (let i = 0; i < 7; i++) k.put("head", "cone", l.b, [0.06, 0.18, 0.06], [Math.sin((i / 7) * 6.28) * 0.14, 0.24, Math.cos((i / 7) * 6.28) * 0.14]);
  }
  if (k.species === "quebraFalha") {
    // Laje inteira sobre as órbitas. O som chega pelas duas forquilhas.
    k.put("head", "rock2", l.b, [0.4, 0.16, 0.21], [0, 0.12, 0.12]);
    for (const side of [-1, 1]) for (const offset of [0, 0.082]) {
      const x = side * (0.13 + offset);
      k.sweep("head", l.c, [[0.12 * side, 0.1, 0, 0.05], [x, 0.25, 0, 0.035], [x + side * 0.05, 0.39, -0.04, 0.025]], 2, 5);
    }
  } else eyes(k, "head", l.g, 0.075, 0.11, 0.17, 0.05);
  for (const [s, x] of [["L", 0.5], ["R", -0.5]] as const) {
    k.j(`arm${s}`, "chest", x, 0.52, 0.02, [0, 0, x > 0 ? 0.2 : -0.2]);
    k.put(`arm${s}`, shape, l.c, [0.36, 0.36, 0.36]);
    k.put(`arm${s}`, shape, l.c, [0.25, 0.46, 0.27], [0, -0.24, 0]);
    k.j(`fore${s}`, `arm${s}`, 0, -0.44, 0, [-0.3, 0, 0]);
    k.put(`fore${s}`, shape, mix(l.c, l.b, l.rock ? 0.25 : 0), [0.3, 0.48, 0.32], [0, -0.2, 0]);
    k.j(`hand${s}`, `fore${s}`, 0, -0.44, 0);
    k.put(`hand${s}`, l.rock ? "rock2" : "ball", l.fur ? l.b : l.c, [0.34, 0.3, 0.36], [0, -0.03, 0]);
    if (l.magma) k.shine(`fore${s}`, "ring", l.g, [0.31, 0.31, 0.4], [0, -0.28, 0], [Math.PI / 2, 0, 0]);
    if (l.fur) for (let i = 0; i < 6; i++) k.put(`fore${s}`, "cone", l.c, [0.12, 0.24, 0.1], [Math.sin(i) * 0.13, -0.12 - (i % 3) * 0.1, Math.cos(i) * 0.13], [Math.PI, 0, 0]);
  }
  if (l.rock) stoneInlay(k, l);
  const sc = l.rock ? l.b : 0x9fd8f0;
  for (const s of [1, -1]) {
    k.spike(1, sc, 0.26, [0.36 * s, 0.7, -0.04], [-0.1, 0, -s * 0.4]);
    k.spike(2, sc, 0.4, [0.22 * s, 0.72, -0.16], [-0.4, 0, -s * 0.25]);
    k.spike(3, sc, 0.55, [0.42 * s, 0.62, -0.12], [-0.3, 0, -s * 0.8]);
  }
  k.height = 1.95;
}

function gosma(k: Kit, l: Look) {
  k.j("body", null, 0, 0, 0);
  k.put("body", "ball", l.c, [1.15, 0.86, 1.15], [0, 0.4, 0]);
  k.put("body", "ball", dim(l.c, 0.8), [1.42, 0.3, 1.42], [0, 0.12, 0]);
  k.put("body", "ball", mix(l.c, 0xffffff, 0.35), [0.4, 0.16, 0.3], [-0.2, 0.74, 0.12], [0.3, 0, 0.4]);
  for (let i = 0; i < 7; i++) k.put("body", "ball", mix(l.c, l.b, 0.35), [0.2, 0.2, 0.2], [Math.sin(i * 0.9) * 0.6, 0.12 + (i % 3) * 0.08, Math.cos(i * 0.9) * 0.6]);
  if (l.bones) for (let i = 0; i < 5; i++) k.put("body", "cyl", l.b, [0.06, 0.42, 0.06], [Math.sin(i * 1.9) * 0.42, 0.46 + (i % 2) * 0.14, Math.cos(i * 1.9) * 0.42], [i, 0, i * 1.3]);
  // Cristais furando a pele.
  if (l.spikes) for (let i = 0; i < 10; i++) {
    const a = i * 2.4;
    const u = 0.2 + (i % 5) * 0.2;
    const n = 0.3 + (i % 3) * 0.12;
    const mk = i % 3 ? "put" : "shine";
    k[mk]("body", "gem", i % 2 ? l.b : l.g, [0.15, n, 0.15], [Math.sin(a) * u * 0.56, 0.42 + Math.sqrt(1 - u * u * 0.8) * 0.4, -0.12 + Math.cos(a) * u * 0.42], [Math.cos(a) * u * 1.2 - 0.2, 0, -Math.sin(a) * u * 1.2]);
  }
  if (l.magma) {
    for (let i = 0; i < 9; i++) k.put("body", "rock", 0x2a1610, [0.36, 0.2, 0.36], [Math.sin(i * 2.4) * 0.4, 0.62 - (i % 4) * 0.13, Math.cos(i * 2.4) * 0.42], [i, i * 2, 0]);
    for (let i = 0; i < 6; i++) k.shine("body", "box", l.g, [0.04, 0.34, 0.04], [Math.sin(i * 1.05) * 0.545, 0.4, Math.cos(i * 1.05) * 0.545], [0, 0, i % 2 ? 0.7 : -0.6]);
  }
  for (const s of [1, -1]) {
    k.put("body", "ball", 0x10100c, [0.17, 0.22, 0.1], [0.19 * s, 0.52, 0.49]);
    k.shine("body", "ball", l.g, [0.07, 0.09, 0.05], [0.17 * s, 0.56, 0.54]);
  }
  k.j("jaw", "body", 0, 0.32, 0.5);
  k.put("jaw", "ball", dim(l.c, 0.35), [0.4, 0.1, 0.16]);
  teeth(k, "jaw", 5, 0.13, 0.01, 0.07, 0.07, false);
  k.spike(1, l.b, 0.2, [0, 0.78, 0], [0, 0, 0]);
  for (const s of [1, -1]) {
    k.spike(2, l.b, 0.28, [0.26 * s, 0.7, 0], [0, 0, -s * 0.5]);
    k.spike(3, l.b, 0.36, [0.42 * s, 0.52, -0.1], [-0.2, 0, -s * 0.95]);
  }
  k.height = 1.0;
}

function arvore(k: Kit, l: Look) {
  k.crestOn = "chest";
  k.j("body", null, 0, 0.5, 0);
  k.put("body", "cyl", l.c, [0.5, 0.4, 0.5], [0, 0.02, 0]);
  for (const [s, x] of [["L", 0.24], ["R", -0.24]] as const) {
    k.j(`leg${s}`, "body", x, 0, 0);
    k.limb(`leg${s}`, 0.26, 0.13, 0.1, dim(l.c, 0.85));
    k.j(`shin${s}`, `leg${s}`, 0, -0.26, 0);
    for (let i = 0; i < 4; i++) k.put(`shin${s}`, "cone", dim(l.c, 0.7), [0.12, 0.36, 0.12], [0, -0.04, 0], [Math.PI / 2 + 0.55, i * 1.5 + 0.5, 0]);
  }
  k.j("chest", "body", 0, 0.12, 0);
  k.put("chest", indexed(new THREE.CylinderGeometry(0.24, 0.32, 1.05, 9)), l.c, [1, 1, 1], [0, 0.46, 0]);
  for (let i = 0; i < 9; i++) k.put("chest", "cyl", dim(l.c, 0.65), [0.05, 0.85, 0.05], [Math.sin(i * 0.7) * 0.27, 0.45, Math.cos(i * 0.7) * 0.27], [Math.cos(i * 0.7) * -0.08, 0, Math.sin(i * 0.7) * 0.08]);
  eyes(k, "chest", l.g, 0.11, 0.62, 0.27, 0.08);
  k.put("chest", "ball", 0x140c08, [0.34, 0.24, 0.12], [0, 0.32, 0.27]);
  teeth(k, "chest", 6, 0.13, 0.42, 0.32, 0.1, false);
  k.j("jaw", "chest", 0, 0.24, 0.24);
  k.put("jaw", "ball", dim(l.c, 0.8), [0.38, 0.12, 0.2], [0, -0.02, 0.03]);
  teeth(k, "jaw", 5, 0.12, 0.02, 0.11, 0.09, true);
  k.j("head", "chest", 0, 0.98, 0);
  for (let i = 0; i < 15; i++) {
    const r = i === 0 ? 0 : 0.42;
    k.put("head", "rock2", i % 3 === 0 ? dim(l.b, 0.72) : i % 3 === 1 ? l.b : mix(l.b, 0xffffa0, 0.14), [0.66, 0.5, 0.66], [Math.sin(i * 2.4) * r, 0.24 + (i % 4) * 0.13, Math.cos(i * 2.4) * r], [i, i * 2, i]);
  }
  for (const [s, x] of [["L", 0.27], ["R", -0.27]] as const) {
    k.j(`arm${s}`, "chest", x, 0.72, 0, [0, 0, x > 0 ? 0.55 : -0.55]);
    k.limb(`arm${s}`, 0.5, 0.1, 0.075, l.c);
    k.put(`arm${s}`, "rock2", l.b, [0.3, 0.24, 0.3], [0, -0.05, 0]);
    k.j(`fore${s}`, `arm${s}`, 0, -0.5, 0, [-0.4, 0, x > 0 ? -0.4 : 0.4]);
    k.limb(`fore${s}`, 0.46, 0.075, 0.06, l.c);
    for (let i = 0; i < 4; i++) k.put(`fore${s}`, "cone", dim(l.c, 0.75), [0.06, 0.32, 0.06], [0, -0.44, 0], [Math.PI + (i - 1.5) * 0.35, 0, i % 2 ? 0.25 : -0.25]);
  }
  for (const s of [1, -1]) {
    k.spike(1, 0x8a5a3a, 0.28, [0.24 * s, 0.86, 0.1], [0.3, 0, -s * 0.9]);
    k.spike(2, 0x8a5a3a, 0.38, [0.26 * s, 0.5, -0.12], [-0.5, 0, -s * 1]);
    k.spike(3, 0x9a3a4a, 0.5, [0.2 * s, 0.98, -0.2], [-0.8, 0, -s * 0.5]);
  }
  k.height = 2.5;
}

function aranha(k: Kit, l: Look) {
  const n = l.legs ?? 8;
  k.j("body", null, 0, 0.5, 0);
  k.put("body", "ball", l.c, [0.5, 0.34, 0.54], [0, 0, 0.12]);
  if (l.shell) {
    k.put("body", "ball", l.c, [0.86, 0.62, 1.0], [0, 0.12, -0.14]);
    k.put("body", "box", dim(l.c, 0.4), [0.02, 0.4, 0.92], [0, 0.26, -0.16]);
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) k.shine("body", "gem", l.g, [0.07, 0.03, 0.12], [0.24 * s, 0.36 - i * 0.05, 0.05 - i * 0.2], [0, 0, -s * 0.6]);
  }
  k.j("head", "body", 0, 0.02, 0.36);
  k.put("head", "ball", l.b, [0.36, 0.28, 0.32], [0, 0, 0.05]);
  if (l.mask) {
    // A rainha: busto humano com máscara de faraó.
    k.j("chest", "head", 0, 0.1, 0.02);
    k.put("chest", "ball", l.c, [0.3, 0.46, 0.24], [0, 0.18, 0]);
    k.put("chest", "ring", l.b, [0.4, 0.34, 0.7], [0, 0.36, 0], [Math.PI / 2, 0, 0]);
    k.put("chest", "ball", l.b, [0.24, 0.32, 0.22], [0, 0.56, 0.03]);
    for (let i = 0; i < 6; i++) for (const s of [1, -1]) k.put("chest", "box", i % 2 ? l.b : 0x2a4a7a, [0.07, 0.34, 0.12], [s * (0.13 + i * 0.014), 0.5 - i * 0.02, 0.02 - i * 0.03], [0, 0, s * 0.14]);
    k.horn("chest", l.b, [0, 0.7, 0.1], [0.3, 0, 0], 0.3, -1.6, 0.035);
    eyes(k, "chest", l.g, 0.05, 0.57, 0.13, 0.04);
    k.shine("chest", "gem", l.g, [0.08, 0.1, 0.05], [0, 0.3, 0.13]);
  } else {
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        const x=s*(.045+j*.048),y=.071-j*.014,r=.037-.006*j;
        const z=.05+.16*Math.sqrt(1-(x/.18)**2-(y/.14)**2);
        if(k.close)k.put("head","ball",0x191520,[2.4*r,2.5*r,2.1*r],[x,y,z-.012]);
        k.shine("head","ball",l.g,[1.76*r,1.9*r,1.68*r],[x,y,z+.004]);
      }
      k.sweep("head",dim(l.b,.6),[[.085*s,-.014,.119,.052],[.084*s,-.059,.188,.057],
        [.091*s,-.11,.221,.043],[.062*s,-.17,.211,.017],[.029*s,-.19,.171,.002]],0,8);
    }
  }
  if (l.horn) k.horn("head", dim(l.c, 0.6), [0, 0.06, 0.18], [1.1, 0, 0], 0.52, -1.1, 0.055);
  if (l.sting) {
    let hook = "body";
    for (let i = 0; i < 6; i++) {
      k.j(`tail${i}`, hook, 0, i ? 0.27 : 0.02, i ? 0 : -0.22, [i ? 0.42 : -1.15, 0, 0], "tail");
      const w = 0.27 - i * 0.027;
      k.put(`tail${i}`, "ball", i % 2 ? l.c : l.b, [w, 0.34, w], [0, 0.13, 0]);
      hook = `tail${i}`;
    }
    k.horn(hook, 0x1c1210, [0, 0.27, 0], [0.5, 0, 0], 0.36, 1, 0.06);
    k.shine(hook, "ball", l.g, [0.16, 0.18, 0.16], [0, 0.26, 0]);
  } else if (!l.shell) {
    k.j("abd", "body", 0, 0.06, -0.14, [0.2, 0, 0]);
    k.put("abd", "ball", l.c, [0.72, 0.6, 0.86], [0, 0.08, -0.36]);
    for(let i=0;i<4;i++){
      const z=-.148-i*.137;
      const y=.08+.30*Math.sqrt(1-((z+.36)/.43)**2);
      for(const s of [-1,1])k.sweep("abd",l.b,[[0,y-.012,z,.034],[s*.111,y-.027,z-.032,.031],
        [s*.192,y-.069,z-.069,.019],[s*.23,y-.125,z-.112,.003]],1,7);
    }
    k.shine("abd","gem",l.g,[.112,.068,.186],[0,.381,-.36]);
  }
  const half = n / 2;
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? -1 : 1;
    const row = Math.floor(i / 2);
    const a = 0.7 - (row / (half - 1)) * 1.4;
    k.j(`leg${i}`, "body", 0.18 * s, 0, 0.16 - row * 0.09, [0, -s * a, s * 0.7], s > 0 ? "legsL" : "legsR");
    k.sweep("leg"+i,l.c,[[0,0,0,.061],[.15*s,0,0,.069],[.36*s,.019,0,.047],[.5*s,0,0,.053]],2,8);
    k.j("shin"+i,"leg"+i,.5*s,0,0,[0,0,-s*.72]);
    k.sweep("shin"+i,dim(l.c,.83),[[0,.033,0,.042],[0,0,0,.069],[.067*s,-.168,0,.054],
      [.156*s,-.525,0,.034],[.178*s,-.726,.018,.023],[.197*s,-.832,.059,.002]],2,8);
    k.sweep("leg"+i,l.b,[[.402*s,.008,0,.049],[.49*s,.005,0,.078],[.551*s,.012,0,.052],
      [.591*s,.055,0,.003]],2,7);
  }
  if (l.claws) for (const s of [1, -1] as const) {
    const S = s > 0 ? "L" : "R";
    k.j(`arm${S}`, "body", 0.22 * s, 0.02, 0.34, [-1.2, 0, s * 0.6]);
    k.limb(`arm${S}`, 0.36, 0.08, 0.07, l.c);
    k.j(`fore${S}`, `arm${S}`, 0, -0.36, 0, [-0.25, 0, -s * 0.9]);
    k.limb(`fore${S}`, 0.22, 0.07, 0.08, l.c);
    k.put(`fore${S}`, "ball", l.b, [0.24, 0.32, 0.2], [0, -0.32, 0]);
    k.horn(`fore${S}`, dim(l.b, 0.7), [0.08, -0.4, 0], [Math.PI, 0, 0.35], 0.36, 0, 0.055, 4);
    k.horn(`fore${S}`, dim(l.b, 0.7), [-0.08, -0.4, 0], [Math.PI, 0, -0.35], 0.3, 0, 0.045, 4);
  }
  for (const s of [1, -1]) {
    k.spike(1, l.b, 0.2, [0.12 * s, 0.14, 0.18], [0.3, 0, -s * 0.5]);
    k.spike(2, l.b, 0.3, [0.2 * s, 0.14, 0.02], [0, 0, -s * 0.7]);
    k.spike(3, l.b, 0.42, [0.14 * s, 0.16, -0.12], [-0.4, 0, -s * 0.4]);
  }
  k.height = l.sting ? 1.6 : l.shell ? 1.1 : 1.15;
}

function sapo(k: Kit, l: Look) {
  k.j("body", null, 0, 0.42, 0, [-0.18, 0, 0]);
  k.put("body", "ball", l.c, [0.88, 0.66, 0.96]);
  k.put("body", "ball", l.b, [0.76, 0.52, 0.84], [0, -0.09, 0.08]);
  for (let i = 0; i < 12; i++) k.put("body", "ball", dim(l.c, i % 2 ? 0.7 : 1.2), [0.11, 0.08, 0.11], [Math.sin(i * 2.4) * 0.3, 0.27, Math.cos(i * 2.4) * 0.3 - 0.1]);
  k.j("head", "body", 0, 0.14, 0.32);
  k.put("head", "ball", l.c, [0.78, 0.36, 0.56], [0, 0.04, 0.04]);
  for (const s of [1, -1]) {
    k.put("head", "ball", l.c, [0.24, 0.26, 0.24], [0.24 * s, 0.2, 0.06]);
    k.shine("head", "ball", l.g, [0.16, 0.17, 0.12], [0.26 * s, 0.22, 0.13]);
    k.put("head", "ball", 0x0c0a08, [0.12, 0.04, 0.1], [0.265 * s, 0.22, 0.16]);
  }
  k.j("jaw", "head", 0, -0.04, -0.02);
  k.put("jaw", "ball", l.b, [0.74, 0.2, 0.56], [0, -0.05, 0.08]);
  k.put("jaw", "ball", 0xb8485a, [0.24, 0.08, 0.5], [0, 0.03, 0.14]);
  for (const [n, x, z] of [["FL", 0.3, 0.26], ["FR", -0.3, 0.26]] as const) {
    k.j(`leg${n}`, "body", x, -0.1, z, [0.18, 0, Math.sign(x) * 0.3]);
    k.limb(`leg${n}`, 0.2, 0.09, 0.07, l.c);
    k.j(`shin${n}`, `leg${n}`, 0, -0.2, 0);
    k.put(`shin${n}`, "ball", dim(l.c, 0.8), [0.24, 0.07, 0.26], [0, -0.08, 0.06]);
  }
  for (const [n, x] of [["BL", 0.38], ["BR", -0.38]] as const) {
    k.j(`leg${n}`, "body", x, -0.08, -0.24, [-0.9, 0, 0]);
    k.put(`leg${n}`, "ball", l.c, [0.26, 0.54, 0.32], [0, -0.12, 0]);
    k.j(`shin${n}`, `leg${n}`, 0, -0.28, 0, [1.08, 0, 0]);
    k.put(`shin${n}`, "ball", dim(l.c, 0.8), [0.26, 0.08, 0.46], [0, -0.1, 0.1]);
  }
  for (const s of [1, -1]) {
    k.spike(1, l.g, 0.18, [0.14 * s, 0.3, -0.1], [-0.4, 0, -s * 0.3]);
    k.spike(2, l.g, 0.26, [0.26 * s, 0.26, -0.2], [-0.5, 0, -s * 0.6]);
    k.spike(3, l.g, 0.36, [0.1 * s, 0.28, -0.3], [-0.9, 0, -s * 0.2]);
  }
  k.height = 1.05;
}

function neck(k: Kit, parent: string, id: string, n: number, at: V3, rot: V3, seg: number, r0: number, r1: number, l: Look, bend: number) {
  let hook = parent;
  for (let i = 0; i < n; i++) {
    const w = r0 + ((r1 - r0) * i) / n;
    const w1 = r0 + ((r1 - r0) * (i + 1)) / n;
    const name = `neck${id}${i}`;
    k.j(name, hook, i ? 0 : at[0], i ? seg : at[1], i ? 0 : at[2], i ? [bend, 0, 0] : rot, `neck${id}`, "neck");
    k.sweep(name,l.c,[[0,-.72*w,0,w*.64],[0,-.27*w,0,w*.98],[0,.12*seg,0,w*1.045],
      [0,seg*.64,0,(w+w1)*.503],[0,seg,0,w1],[0,seg+.41*w1,0,w1*.81]],0,13);
    k.sweep(name,l.b,[[0,-.04*seg,w*.798,.58*w,.249*w],[0,.31*seg,w*.839,.724*w,.306*w],
      [0,seg*.78,w1*.829,.633*w1,.26*w1],[0,seg*1.07,w1*.75,.483*w1,.207*w1]],0,11);
    k.sweep(name,dim(l.b,.7),[[0,seg*.47,-.81*w,.051],[0,seg*.709,-1.19*w,.047],
      [0,seg*1.17,-w-.13,.002]],0,7);
    if(k.close) for(const side of [-1,1])for(let row=0;row<3;row++){
      const a=seg*row/3, r=w+(w1-w)*row/3;
      k.sweep(name,mix(l.c,l.b,.16+row*.094),[[r*.82*side,a+.1*seg,.22*r,.31*r,.045],
        [r*side,a+.21*seg,.11*r,.35*r,.048],[r*1.02*side,a+.29*seg,-.29*r,.23*r,.034],
        [r*.87*side,a+.27*seg,-.81*r,.001]],1,6);
    }
    hook = name;
  }
  return hook;
}

function serpentHead(k: Kit, name: string, jaw: string, parent: string, y: number, l: Look, s: number, tilt: number) {
  k.j(name, parent, 0, y, 0, [tilt, 0, 0]);
  k.put(name, "ball", l.c, [0.32 * s, 0.24 * s, 0.4 * s], [0, 0.04, 0.08 * s]);
  k.put(name, "ball", mix(l.c, l.b, 0.2), [0.24 * s, 0.14 * s, 0.42 * s], [0, 0.03, 0.24 * s]);
  eyes(k, name, l.g, 0.11 * s, 0.1 * s, 0.2 * s, 0.06 * s);
  teeth(k, name, 2, 0.07 * s, -0.01, 0.42 * s, 0.13 * s, false);
  k.j(jaw, name, 0, -0.04, 0.04 * s, [0.12, 0, 0]);
  k.put(jaw, "ball", dim(l.b, 0.9), [0.22 * s, 0.09 * s, 0.44 * s], [0, -0.02, 0.17 * s]);
  teeth(k, jaw, 4, 0.07 * s, 0, 0.34 * s, 0.06 * s, true);
}

function cobra(k: Kit, l: Look) {
  if (l.worm) {
    k.j("body", null, 0, 0, 0);
    for (let i = 0; i < 9; i++) k.put("body", "rock", dim(l.c, 0.8), [0.34, 0.2, 0.34], [Math.sin(i * 0.7) * 0.44, 0.03, Math.cos(i * 0.7) * 0.44], [i, i, 0]);
    let hook = "body";
    for (let i = 0; i < 5; i++) {
      k.j(`neck${i}`, hook, 0, i ? 0.32 : -0.1, 0, [i === 0 ? -0.3 : 0.22, 0, 0], "neck");
      const w = 0.62 - i * 0.05;
      k.put(`neck${i}`, "ball", i % 2 ? l.c : dim(l.c, 0.85), [w, 0.5, w], [0, 0.16, 0]);
      k.put(`neck${i}`, "ring", l.b, [w * 0.98, w * 0.98, 0.7], [0, 0.3, 0], [Math.PI / 2, 0, 0]);
      hook = `neck${i}`;
    }
    k.j("head", hook, 0, 0.32, 0, [0.5, 0, 0]);
    k.put("head", "ball", l.c, [0.5, 0.46, 0.5], [0, 0.1, 0]);
    k.put("head", "ball", 0x3a0c10, [0.4, 0.14, 0.4], [0, 0.29, 0]);
    k.shine("head", "ball", l.g, [0.18, 0.08, 0.18], [0, 0.34, 0]);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      k.put("head", "cone", 0xf0e6cc, [0.07, 0.2, 0.07], [Math.sin(a) * 0.2, 0.28, Math.cos(a) * 0.2], [-Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3]);
    }
    k.crestOn = "neck2";
    for (const s of [1, -1]) {
      k.spike(1, l.b, 0.24, [0.2 * s, 0.2, -0.08], [-0.5, 0, -s * 0.8]);
      k.spike(2, l.b, 0.34, [0.12 * s, 0.2, -0.2], [-1, 0, -s * 0.4]);
      k.spike(3, l.b, 0.46, [0.24 * s, 0.1, 0], [0, 0, -s * 1.1]);
    }
    k.height = 1.95;
    return;
  }
  k.j("body", null, 0, 0.14, -0.1);
  k.put("body", "ball", l.c, [0.32, 0.28, 0.5]);
  tail(k, "body", 6, [0, 0, -0.12], 0.26, 0.15, l.c, l.b);
  const top = neck(k, "body", "", 4, [0, 0.02, 0.1], [-0.25, 0, 0], 0.22, 0.15, 0.11, l, 0.12);
  if (l.hood) for (const s of [1, -1]) k.put(top, "ball", mix(l.c, l.b, 0.3), [0.24, 0.4, 0.06], [0.13 * s, 0.1, -0.02], [0, 0, -s * 0.2]);
  serpentHead(k, "head", "jaw", top, 0.24, l, 0.9, 0.3);
  k.crestOn = "head";
  k.spike(1, l.b, 0.18, [0, 0.12, 0], [-0.7, 0, 0]);
  for (const s of [1, -1]) {
    k.spike(2, l.b, 0.26, [0.09 * s, 0.1, 0], [-0.9, 0, -s * 0.4]);
    k.spike(3, l.b, 0.36, [0.12 * s, 0.06, -0.02], [-1.1, 0, -s * 0.8]);
  }
  k.height = 1.4;
}

function hidra(k: Kit, l: Look) {
  k.j("body", null, 0, 0.5, 0);
  k.put("body", "ball", l.c, [1.05, 0.86, 1.5]);
  k.put("body", "ball", l.b, [0.8, 0.6, 1.3], [0, -0.14, 0.12]);
  for (let i = 0; i < 9; i++) k.put("body", "cone", dim(l.b, 0.7), [0.13, 0.28, 0.1], [0, 0.38 - Math.abs(i - 4) * 0.02, 0.5 - i * 0.13], [-0.8, 0, 0]);
  for (let i = 0; i < 12; i++) k.put("body", "ball", 0x3a5230, [0.26, 0.12, 0.26], [Math.sin(i * 2.4) * 0.38, 0.3, Math.cos(i * 2.4) * 0.5 - 0.1]);
  for (let i = 0; i < 8; i++) k.shine("body", "ball", l.g, [0.07, 0.07, 0.07], [(i % 2 ? 1 : -1) * 0.48, 0.08, 0.4 - i * 0.12]);
  for (const [n, x, z] of [["FL", 0.42, 0.36], ["FR", -0.42, 0.36], ["BL", 0.44, -0.4], ["BR", -0.44, -0.4]] as const) {
    k.j(`leg${n}`, "body", x, -0.1, z, [0, 0, Math.sign(x) * 0.4]);
    k.limb(`leg${n}`, 0.24, 0.16, 0.12, l.c);
    k.j(`shin${n}`, `leg${n}`, 0, -0.24, 0, [0, 0, -Math.sign(x) * 0.4]);
    k.put(`shin${n}`, "ball", dim(l.c, 0.8), [0.32, 0.16, 0.4], [0, -0.1, 0.08]);
    for (let i = -1; i <= 1; i++) k.put(`shin${n}`, "cone", 0x1c1a10, [0.05, 0.13, 0.05], [i * 0.09, -0.12, 0.25], [Math.PI * 0.6, 0, 0]);
  }
  for (const [id, x, z, yaw, size] of [["A", 0, 0.62, 0, 1.25], ["B", 0.3, 0.52, 0.42, 1.05], ["C", -0.3, 0.52, -0.42, 1.05]] as const) {
    const top = neck(k, "body", id, 5, [x, 0.16, z], [0.32, yaw, -x * 0.7], 0.3, 0.19, 0.12, l, id === "A" ? -0.02 : 0.03);
    serpentHead(k, `head${id}`, `jaw${id}`, top, 0.32, l, size, 0.5);
    const h = k.plan.find((p) => p.name === `head${id}`);
    h?.tags.push("head");
    k.plan.find((p) => p.name === `jaw${id}`)?.tags.push("jaw");
    for (const s of [1, -1]) k.horn(`head${id}`, 0x2a2818, [0.1 * s, 0.12, 0], [-1, 0, -s * 0.4], 0.34, -0.5, 0.04);
  }
  tail(k, "body", 6, [0, 0, -0.66], 0.3, 0.26, l.c, l.b, true);
  k.height = 2.4;
}

function alma(k: Kit, l: Look) {
  k.crestOn = "chest";
  k.j("body", null, 0, 0.8, 0);
  k.put("body", "skirt", l.c, [0.56, 0.6, 0.46], [0, -0.16, 0]);
  let hook = "body";
  for (let i = 0; i < 3; i++) {
    k.j(`tail${i}`, hook, 0, i ? -0.2 : -0.36, 0, [0.2, 0, 0], "tail");
    k.put(`tail${i}`, "ball", mix(l.c, l.b, 0.2 + i * 0.2), [0.46 - i * 0.13, 0.36, 0.36 - i * 0.1]);
    hook = `tail${i}`;
  }
  for (let i = 0; i < 7; i++) k.put("body", "cone", mix(l.c, l.b, 0.5), [0.16, 0.42, 0.05], [Math.sin(i * 0.9) * 0.24, -0.34, Math.cos(i * 0.9) * 0.2], [Math.PI, i * 0.9, 0]);
  k.j("chest", "body", 0, 0.08, 0);
  k.put("chest", "ball", l.c, [0.42, 0.5, 0.3], [0, 0.18, 0]);
  k.put("chest", "ball", l.b, [0.5, 0.2, 0.34], [0, 0.4, 0]);
  for (let i = 0; i < 4; i++) k.put("chest", "ring", mix(l.c, 0xffffff, 0.3), [0.3 - i * 0.02, 0.2, 0.3], [0, 0.32 - i * 0.07, 0.07], [Math.PI / 2, 0, 0]);
  k.j("neck", "chest", 0, 0.48, 0);
  k.j("head", "neck", 0, 0.04, 0.04);
  k.put("head", "ball", l.veil ? 0xf4faff : 0xd8d4c4, [0.23, 0.29, 0.24], [0, 0.12, 0]);
  eyes(k, "head", l.g, 0.055, 0.14, 0.1, 0.055);
  k.j("jaw", "head", 0, 0.03, 0.04);
  k.put("jaw", "ball", 0x14101a, [0.1, 0.09, 0.09], [0, -0.01, 0.06]);
  if(!l.fire){
    const cloak=l.robe?l.c:l.b;
    k.sweep("head",cloak,[[0,-.052,-.084,.159,.114],[0,.137,-.066,.168,.127],
      [0,.25,-.044,.151,.156],[0,.318,-.038,.102,.114],[0,.384,-.155,.017,.023]],0,18,.066);
    for(const side of [-1,1])k.sweep("head",dim(cloak,.81),[[side*.143,-.041,0,.038],
      [side*.126,.122,.06,.034],[side*.084,.226,.098,.04],[0,.242,.115,.028]],1,8);
  }
  if (l.veil) for (let i = 0; i < 7; i++) k.put("head", "ball", mix(l.c, 0xffffff, 0.5), [0.07, 0.72, 0.05], [Math.cos(i * 0.5 + 3.3) * 0.15, -0.16, Math.sin(i * 0.5 + 3.3) * 0.13]);
  for (const [s, x] of [["L", 0.24], ["R", -0.24]] as const) {
    k.j(`arm${s}`, "chest", x, 0.38, 0, [-0.4, 0, x > 0 ? 0.35 : -0.35]);
    k.limb(`arm${s}`, 0.3, 0.065, 0.05, l.c);
    k.j(`fore${s}`, `arm${s}`, 0, -0.3, 0, [-0.6, 0, 0]);
    k.limb(`fore${s}`, 0.3, 0.045, 0.028, 0xd8d4c4);
    k.put(`fore${s}`, "skirt", l.c, [0.28, 0.34, 0.26], [0, -0.12, 0]);
    k.j(`hand${s}`, `fore${s}`, 0, -0.31, 0);
    for (let i = 0; i < 4; i++) k.put(`hand${s}`, "cone", 0xd8d4c4, [0.022, 0.16, 0.022], [(i - 1.5) * 0.025, 0, 0], [Math.PI - 0.3, 0, (i - 1.5) * 0.14]);
  }
  if (l.fire) {
    // Lampião pendurado e capacete de mina.
    k.j("weaponL", "handL", 0, -0.08, 0.04, [0.9, 0, 0], "weapon");
    k.put("weaponL", "ring", 0x3a3430, [0.16, 0.2, 0.16], [0, -0.04, 0]);
    k.put("weaponL", "cone", 0x3a3430, [0.24, 0.12, 0.24], [0, -0.2, 0]);
    k.shine("weaponL", "ball", l.g, [0.17, 0.22, 0.17], [0, -0.29, 0]);
    k.put("weaponL", "cyl", 0x3a3430, [0.24, 0.05, 0.24], [0, -0.41, 0]);
    k.sweep("head",0xb88a30,[[0,.19,0,.206],[0,.247,0,.195],[0,.318,0,.149],[0,.344,0,.052]],0,16);
    k.put("head", "cyl", 0x8a6620, [0.5, 0.03, 0.54], [0, 0.19, 0.03]);
    k.shine("head", "ball", l.g, [0.1, 0.1, 0.07], [0, 0.27, 0.2]);
  }
  if (l.scythe) {
    k.j("weaponR", "handR", 0, -0.02, 0.02, [Math.PI * 0.5, 0, 0], "weapon");
    k.put("weaponR", "cyl", 0x3a2a20, [0.05, 1.9, 0.05], [0, 0.35, 0]);
    k.horn("weaponR", 0xc8ccd4, [0, 1.25, 0], [1.5, 0, 0], 0.95, 1.3, 0.09, 7);
    k.shine("weaponR", "gem", l.g, [0.09, 0.14, 0.09], [0, 1.25, 0]);
  }
  for (const s of [1, -1]) {
    k.spike(1, l.g, 0.2, [0.2 * s, 0.42, -0.02], [0, 0, -s * 0.8]);
    k.spike(2, l.g, 0.3, [0.14 * s, 0.42, -0.12], [-0.6, 0, -s * 0.5]);
    k.spike(3, l.g, 0.42, [0.24 * s, 0.36, -0.1], [-0.4, 0, -s * 1]);
  }
  k.height = 1.65;
}

function genio(k: Kit, l: Look) {
  k.crestOn = "chest";
  k.j("body", null, 0, 0.78, 0);
  let hook = "body";
  for (let i = 0; i < 5; i++) {
    k.j(`tail${i}`, hook, 0, i ? -0.16 : -0.06, 0, [i % 2 ? 0.25 : -0.12, 0, 0], "tail");
    k.put(`tail${i}`, "ball", mix(l.c, l.b, i / 5), [0.44 - i * 0.07, 0.24, 0.4 - i * 0.065]);
    k.shine(`tail${i}`, "ring", l.g, [0.46 - i * 0.07, 0.46 - i * 0.07, 0.3], [0, 0, 0], [Math.PI / 2 + 0.2, 0, 0]);
    hook = `tail${i}`;
  }
  k.j("chest", "body", 0, 0.06, 0);
  k.put("chest", "ball", l.c, [0.42, 0.42, 0.3], [0, 0.12, 0]);
  k.put("chest", "ball", l.c, [0.66, 0.42, 0.38], [0, 0.36, 0.01]);
  k.put("chest", "ring", l.b, [0.5, 0.4, 0.8], [0, 0.5, 0.02], [Math.PI / 2 + 0.2, 0, 0]);
  k.shine("chest", "gem", l.g, [0.1, 0.14, 0.06], [0, 0.4, 0.2]);
  k.j("neck", "chest", 0, 0.54, 0);
  k.j("head", "neck", 0, 0.06, 0.02);
  k.put("head", "ball", l.c, [0.25, 0.3, 0.27], [0, 0.13, 0]);
  k.put("head", "ball", l.b, [0.36, 0.2, 0.36], [0, 0.27, -0.02]);
  k.put("head", "cone", l.b, [0.14, 0.26, 0.14], [0, 0.32, -0.04], [-0.3, 0, 0]);
  k.put("head", "cone", 0x2a1c14, [0.1, 0.22, 0.08], [0, 0.05, 0.1], [Math.PI - 0.2, 0, 0]);
  eyes(k, "head", l.g, 0.06, 0.15, 0.12, 0.05);
  k.j("jaw", "head", 0, 0.04, 0.04);
  for (const [s, x] of [["L", 0.34], ["R", -0.34]] as const) {
    k.j(`arm${s}`, "chest", x, 0.44, 0, [-0.2, 0, x > 0 ? 0.35 : -0.35]);
    k.limb(`arm${s}`, 0.3, 0.1, 0.08, l.c);
    k.j(`fore${s}`, `arm${s}`, 0, -0.3, 0, [-0.8, 0, 0]);
    k.limb(`fore${s}`, 0.28, 0.08, 0.065, l.c);
    k.put(`fore${s}`, "cyl", l.b, [0.17, 0.12, 0.17], [0, -0.2, 0]);
    k.j(`hand${s}`, `fore${s}`, 0, -0.32, 0);
    k.put(`hand${s}`, "ball", l.c, [0.13, 0.15, 0.13]);
    k.shine(`hand${s}`, "gem", l.g, [0.08, 0.08, 0.08], [0, -0.13, 0]);
  }
  for (const s of [1, -1]) {
    k.spike(1, l.b, 0.24, [0.32 * s, 0.5, 0], [0, 0, -s * 0.6]);
    k.spike(2, l.b, 0.34, [0.22 * s, 0.52, -0.1], [-0.5, 0, -s * 0.3]);
    k.spike(3, l.b, 0.46, [0.34 * s, 0.42, -0.1], [-0.4, 0, -s * 1]);
  }
  k.height = 1.95;
}

function inseto(k: Kit, l: Look) {
  k.j("body", null, 0, 0.6, 0);
  k.put("body", "ball", l.c, [0.34, 0.34, 0.4]);
  k.j("abd", "body", 0, -0.04, -0.14, [0.45, 0, 0]);
  for (let i = 0; i < 4; i++) k.put("abd", "ball", i % 2 ? l.c : l.b, [0.36 - i * 0.05, 0.34 - i * 0.05, 0.3], [0, 0, -0.1 - i * 0.16]);
  k.j("head", "body", 0, 0.04, 0.2);
  k.put("head", "ball", l.c, [0.26, 0.24, 0.24], [0, 0, 0.05]);
  if (k.species !== "vespaVidro") k.put("head", "cone", 0x1c1210, [0.05, 0.6, 0.05], [0, -0.04, 0.12], [1.9, 0, 0]);
  for (const s of [1, -1]) {
    k.shine("head", "ball", l.g, [0.15, 0.17, 0.14], [0.1 * s, 0.05, 0.08]);
    k.put("head", "cone", l.c, [0.02, 0.24, 0.02], [0.05 * s, 0.1, 0.06], [0.6, 0, -s * 0.5]);
  }
  for (const s of [1, -1] as const) {
    const S = s > 0 ? "L" : "R";
    for (let i = 0; i < 2; i++) {
      k.j(`wing${i}${S}`, "body", 0.08 * s, 0.14, 0.02 - i * 0.12, [0, s * (0.2 + i * 0.5), s * 0.25], `wing${S}`);
      k.put(`wing${i}${S}`, "ball", 0xc8d0d0, [0.86 - i * 0.2, 0.012, 0.26], [0.42 * s, 0, -0.04]);
      k.put(`wing${i}${S}`, "box", l.c, [0.8 - i * 0.2, 0.02, 0.02], [0.4 * s, 0.005, 0.03]);
    }
    for (let i = 0; i < 3; i++) {
      k.j(`leg${i}${S}`, "body", 0.1 * s, -0.12, 0.1 - i * 0.1, [0.2 - i * 0.35, 0, s * 0.5], "legs");
      k.put(`leg${i}${S}`, "cone", l.c, [0.035, 0.5, 0.035], [0, 0, 0], [Math.PI, 0, 0]);
    }
    k.spike(1, l.g, 0.16, [0.08 * s, 0.14, 0.08], [0, 0, -s * 0.3]);
    k.spike(2, l.g, 0.22, [0.12 * s, 0.12, -0.02], [-0.4, 0, -s * 0.6]);
    k.spike(3, l.g, 0.32, [0.05 * s, 0.15, -0.1], [-0.9, 0, -s * 0.2]);
  }
  k.height = 1.0;
}

function ave(k: Kit, l: Look) {
  k.j("body", null, 0, 0.78, 0, [-0.25, 0, 0]);
  k.put("body", "ball", l.c, [0.4, 0.42, 0.66]);
  k.put("body", "ball", mix(l.c, l.b, 0.5), [0.32, 0.34, 0.46], [0, -0.04, 0.14]);
  k.j("neck", "body", 0, 0.12, 0.26, [0.2, 0, 0]);
  k.put("neck", "ball", l.bald ? 0xc8806a : l.c, [0.17, 0.32, 0.19], [0, 0.1, 0.04]);
  if (l.bald) for (let i = 0; i < 9; i++) k.put("neck", "ball", l.b, [0.15, 0.1, 0.15], [Math.sin(i * 0.7) * 0.12, 0.0, Math.cos(i * 0.7) * 0.12]);
  k.j("head", "neck", 0, 0.24, 0.06, [0.05, 0, 0]);
  const hc = l.bald ? 0xc8806a : l.face ? 0xe8d4c4 : l.c;
  k.put("head", "ball", hc, [0.23, 0.25, 0.26], [0, 0.05, 0.02]);
  eyes(k, "head", l.g, 0.07, 0.08, 0.11, 0.045);
  k.j("jaw", "head", 0, -0.01, 0.06);
  if (l.bat) {
    for (const s of [1, -1]) k.put("head", "cone", l.b, [0.15, 0.3, 0.05], [0.09 * s, 0.13, 0], [0, 0, -s * 0.3]);
    teeth(k, "head", 2, 0.04, 0, 0.14, 0.09, false);
    k.put("jaw", "ball", dim(l.c, 0.7), [0.12, 0.05, 0.13], [0, -0.02, 0.05]);
  } else if (l.face) {
    for (let i = 0; i < 9; i++) k.put("head", "ball", l.b, [0.08, 0.36, 0.07], [Math.cos(i * 0.4 + 3.1) * 0.12, 0, Math.sin(i * 0.4 + 3.1) * 0.12]);
    k.put("jaw", "ball", 0x5a1420, [0.07, 0.03, 0.05], [0, 0, 0.07]);
  } else {
    k.put("head", "cone", l.fire ? l.b : 0x3a2c20, [0.1, 0.27, 0.11], [0, 0.04, 0.1], [Math.PI / 2 + 0.3, 0, 0]);
    k.put("jaw", "cone", 0x3a2c20, [0.07, 0.15, 0.04], [0, 0, 0.03], [Math.PI / 2, 0, 0]);
  }
  if (l.fire) for (let i = 0; i < 5; i++) k.shine("head", "cone", l.g, [0.05, 0.28, 0.05], [0, 0.14, 0.02 - i * 0.04], [-0.3 - i * 0.3, 0, 0]);
  for (const s of [1, -1] as const) wing(k, "body", 0, s, [0.14, 0.14, 0.06], 1.9, 0.15, l, l.bat ? "couro" : l.fire ? "luz" : "pena");
  for (const [s, x] of [["L", 0.1], ["R", -0.1]] as const) {
    k.j(`leg${s}`, "body", x, -0.16, -0.06, [0.5, 0, 0]);
    k.limb(`leg${s}`, 0.18, 0.06, 0.035, l.c);
    k.j(`shin${s}`, `leg${s}`, 0, -0.18, 0, [-0.3, 0, 0]);
    k.limb(`shin${s}`, 0.14, 0.03, 0.025, 0x8a7040);
    for (let i = -1; i <= 2; i++) k.put(`shin${s}`, "cone", 0x1c1612, [0.04, 0.17, 0.04], [(i === 2 ? 0 : i) * 0.04, -0.14, 0], [i === 2 ? -2.3 : 2.3, 0, 0]);
  }
  if (!l.bat) {
    k.j("tail0", "body", 0, 0, -0.3, [0.1, 0, 0], "tail");
    for (let i = -2; i <= 2; i++) (l.fire ? k.shine.bind(k) : k.put.bind(k))("tail0", "ball", i % 2 ? l.b : l.c, [0.11, 0.02, l.fire ? 0.9 : 0.5], [i * 0.07, 0, l.fire ? -0.4 : -0.2], [0, i * 0.14, 0]);
  }
  for (const s of [1, -1]) {
    k.spike(1, l.b, 0.18, [0.08 * s, 0.17, 0.12], [-0.6, 0, -s * 0.3]);
    k.spike(2, l.b, 0.26, [0.12 * s, 0.15, 0], [-0.8, 0, -s * 0.4]);
    k.spike(3, l.b, 0.36, [0.06 * s, 0.17, -0.12], [-1.1, 0, -s * 0.2]);
  }
  k.height = 1.4;
}

function planta(k: Kit, l: Look) {
  k.j("body", null, 0, 0, 0);
  for (let i = 0; i < 9; i++) k.put("body", "ball", i % 2 ? l.c : dim(l.c, 0.75), [0.26, 0.05, 0.8], [Math.sin(i * 0.7) * 0.4, 0.13, Math.cos(i * 0.7) * 0.4], [-0.25, i * 0.7, 0]);
  if(k.close) for(let i=0;i<9;i++){
    const a=i*.7,x=Math.sin(a),z=Math.cos(a);
    k.sweep("body",mix(l.c,l.g,.22),[[x*.1,.104,z*.1,.025],[x*.33,.144,z*.33,.027],[x*.62,.211,z*.62,.017],[x*.79,.23,z*.79,.002]],1,6);
    for(const sign of [-1,1])k.sweep("body",dim(l.c,.82),[[x*.45,.18,z*.45,.012],[x*.56+z*.085*sign,.187,z*.56-x*.085*sign,.008],[x*.63+z*.106*sign,.192,z*.63-x*.106*sign,.001]],1,5);
  }
  k.put("body", "ball", dim(l.c, 0.7), [0.6, 0.4, 0.6], [0, 0.1, 0]);
  let hook = "body";
  for (let i = 0; i < 4; i++) {
    k.j(`neck${i}`, hook, 0, i ? 0.28 : 0.14, 0, [[-0.5, 0.15, 0.4, 0.35][i], 0, 0], "neck");
    k.put(`neck${i}`, "cyl", l.c, [0.2 - i * 0.02, 0.32, 0.2 - i * 0.02], [0, 0.14, 0]);
    k.put(`neck${i}`, "ball", l.c, [0.21, 0.21, 0.21]);
    k.put(`neck${i}`, "cone", l.b, [0.05, 0.14, 0.05], [0, 0.16, -0.08], [-1.3, 0, 0]);
    hook = `neck${i}`;
  }
  k.j("head", hook, 0, 0.28, 0.04, [0.2, 0, 0]);
  k.put("head", "ball", l.b, [0.76, 0.4, 0.86], [0, 0.12, 0.24]);
  k.put("head", "ball", 0x4a1024, [0.6, 0.2, 0.68], [0, 0.02, 0.28]);
  teeth(k, "head", 9, 0.3, 0.02, 0.64, 0.15, false);
  for (let i = 0; i < 7; i++) k.put("head", "ball", l.g, [0.09, 0.05, 0.09], [Math.sin(i * 2) * 0.24, 0.3 - (i % 3) * 0.02, 0.2 + Math.cos(i * 2) * 0.24]);
  k.j("jaw", "head", 0, -0.04, 0, [0.35, 0, 0]);
  k.put("jaw", "ball", l.b, [0.7, 0.24, 0.82], [0, -0.05, 0.28]);
  k.put("jaw", "ball", 0x7a2038, [0.3, 0.1, 0.6], [0, 0.04, 0.28]);
  teeth(k, "jaw", 8, 0.27, 0.02, 0.62, 0.13, true);
  if(k.close) for(const sign of [-1,1]){
    for(let i=0;i<6;i++){
      const a=(i+.2)*.25,x=.34*Math.sin(a)*sign,z=.36*Math.cos(a);
      k.sweep("head",mix(l.b,0x58112c,.42),[[0,.292,.24,.016],[x*.54,.277,.24+z*.54,.024],[x*.89,.211,.24+z*.89,.021],[x,.099,.24+z,.016],[x*.95,.051,.24+z*.95,.003]],0,6);
    }
    for(const joint of ["head","jaw"]){
      const r=joint==="head"?.355:.33;
      k.sweep(joint,mix(l.b,0xffd4a0,.23),Array.from({length:13},(_,i)=>{
        const a=i*.158;return [sign*r*Math.sin(a),.034-.02*Math.sin(a*2),.252+.4*Math.cos(a),.027+.006*Math.sin(i*3)] as Ring;
      }),1,7);
    }
  }
  for (let i = 0; i < 6; i++) k.put("head", "ball", dim(l.c, 1.2), [0.26, 0.04, 0.42], [Math.sin(i * 1.05) * 0.24, 0.1, -0.1 + Math.cos(i * 1.05) * 0.1], [0.5, i * 1.05, 0]);
  for (const [s, x] of [["L", 0.26], ["R", -0.26]] as const) {
    k.j(`arm${s}`, "body", x, 0.22, 0.06, [-0.9, 0, x > 0 ? 1.4 : -1.4]);
    k.limb(`arm${s}`, 0.5, 0.075, 0.055, l.c);
    k.j(`fore${s}`, `arm${s}`, 0, -0.5, 0, [-0.5, 0, x > 0 ? -1 : 1]);
    k.limb(`fore${s}`, 0.5, 0.05, 0.03, l.c);
    k.put(`fore${s}`, "ball", l.b, [0.14, 0.24, 0.14], [0, -0.54, 0]);
  }
  k.crestOn = "head";
  for (const s of [1, -1]) {
    k.spike(1, l.g, 0.2, [0.18 * s, 0.28, 0.08], [-0.5, 0, -s * 0.4]);
    k.spike(2, l.g, 0.3, [0.28 * s, 0.2, 0], [-0.7, 0, -s * 0.8]);
    k.spike(3, l.g, 0.42, [0.1 * s, 0.28, -0.08], [-1.1, 0, -s * 0.2]);
  }
  k.height = 1.65;
}

function nucleo(k: Kit, l: Look) {
  k.j("body", null, 0, 0.75, 0);
  k.shine("body", "gem", l.g, [0.4, 0.56, 0.4]);
  k.put("body", "rock", l.c, [0.46, 0.4, 0.46], [0, -0.16, 0]);
  k.put("body", "rock", l.b, [0.34, 0.3, 0.34], [0, 0.22, -0.03], [1, 1, 0]);
  for (const s of [1, -1]) k.put("body", "ball", 0x10141c, [0.08, 0.11, 0.05], [0.08 * s, 0.05, 0.19]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.j(`orb${i}`, "body", Math.sin(a) * 0.48, (i % 2 ? 0.14 : -0.12), Math.cos(a) * 0.48, [0.3, a, 0.3], "orb");
    k.put(`orb${i}`, "gem", i % 2 ? l.c : l.b, [0.16, 0.42, 0.16]);
    k.shine(`orb${i}`, "gem", l.g, [0.08, 0.5, 0.05]);
  }
  for (const s of [1, -1]) {
    k.spike(1, l.b, 0.3, [0.1 * s, 0.28, 0], [0, 0, -s * 0.4]);
    k.spike(2, l.b, 0.4, [0.18 * s, 0.16, 0], [0, 0, -s * 1.1]);
    k.spike(3, l.b, 0.55, [0, 0.26, -0.08 * s], [-s * 0.5, 0, 0]);
  }
  k.height = 1.35;
}

function olho(k: Kit, l: Look) {
  k.j("body", null, 0, 0.8, 0);
  k.put("body", "ball", l.c, [0.95, 0.9, 0.9], [0, 0, -0.05]);
  k.j("head", "body", 0, 0, 0);
  k.put("head", "ball", 0xe8dcd8, [0.78, 0.74, 0.74], [0, 0, 0.1]);
  if(k.close)for(let i=0;i<13;i++){
    const points: Ring[]=[];
    for(let j=0;j<6;j++){
      const a=i*2.4+Math.sin(i+j*2)*.067,r=.928-.094*j;
      points.push([.39*Math.sin(a)*r,.37*Math.cos(a)*r,.1+.37*Math.sqrt(1-r*r),.012-.0019*j]);
    }
    k.sweep("head",0x9c4057,points,2,5);
  }
  k.put("head","ball",dim(l.g,.23),[.45,.45,.202],[0,0,.397]);
  k.shine("head", "ball", l.g, [0.4, 0.4, 0.2], [0, 0, 0.42]);
  k.put("head", "ball", 0x08040c, [0.1, 0.32, 0.1], [0, 0, 0.5]);
  k.j("jaw", "body", 0, 0, 0);
  k.put("body", "ball", l.b, [1, 0.34, 0.78], [0, 0.36, 0.02], [0.25, 0, 0]);
  for (let i = 0; i < 6; i++) {
    const a = -1.25 + i * 0.5;
    k.j(`stalk${i}`, "body", Math.sin(a) * 0.34, 0.34, -0.1, [-0.2, 0, -a * 0.8], "stalk");
    k.limb(`stalk${i}`, -0.36, 0.045, 0.03, l.b);
    k.put(`stalk${i}`, "ball", 0xe8dcd8, [0.15, 0.15, 0.15], [0, 0.4, 0]);
    k.shine(`stalk${i}`, "ball", l.g, [0.08, 0.08, 0.06], [0, 0.4, 0.055]);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    k.j(`tent${i}a`, "body", Math.sin(a) * 0.22, -0.36, Math.cos(a) * 0.18, [0, 0, 0], "tail");
    k.limb(`tent${i}a`, 0.24, 0.05, 0.035, l.b);
    k.j(`tent${i}b`, `tent${i}a`, 0, -0.24, 0, [0, 0, 0], "tail");
    k.put(`tent${i}b`, "cone", l.b, [0.07, 0.3, 0.07], [0, 0, 0], [Math.PI, 0, 0]);
  }
  for (const s of [1, -1]) {
    k.spike(1, l.b, 0.24, [0.4 * s, 0.14, 0], [0, 0, -s * 1.3]);
    k.spike(2, l.b, 0.34, [0.42 * s, -0.1, 0], [0, 0, -s * 1.7]);
    k.spike(3, l.b, 0.46, [0.3 * s, 0.24, -0.26], [-0.9, 0, -s * 0.8]);
  }
  k.height = 1.65;
}

function dragao(k: Kit, l: Look) {
  const big = !!l.boss;
  k.j("body", null, 0, 0.82, 0);
  k.put("body", "ball", l.c, [0.66, 0.68, 0.8], [0, 0.03, 0.24]);
  k.put("body", "ball", l.c, [0.54, 0.54, 0.96], [0, 0, -0.16]);
  k.put("body", "ball", l.b, [0.46, 0.4, 1.15], [0, -0.16, 0.08]);
  for (let i = 0; i < 9; i++) k.put("body", "cone", dim(l.b, 0.8), [0.1, 0.24 - Math.abs(i - 3) * 0.015, 0.12], [0, 0.32 - Math.abs(i - 3) * 0.02, 0.5 - i * 0.13], [-0.65, 0, 0]);
  for (let i = 0; i < 18; i++) k.put("body", "rock", dim(l.c, i % 2 ? 0.75 : 1.25), [0.2, 0.09, 0.2], [(i % 2 ? 1 : -1) * (0.24 + (i % 3) * 0.03), 0.2 - (i % 3) * 0.13, 0.52 - i * 0.065], [0, i, (i % 2 ? -1 : 1) * 0.8]);
  if (big) for (let i = 0; i < 10; i++) k.shine("body", "box", l.g, [0.03, 0.26, 0.035], [(i % 2 ? 1 : -1) * 0.318, -0.02 + (i % 3) * 0.06, 0.45 - i * 0.09], [i % 2 ? 0.6 : -0.6, 0, 0]);
  const top = neck(k, "body", "", 4, [0, 0.16, 0.5], [0.55, 0, 0], 0.24, 0.19, 0.12, l, 0.02);
  k.j("head", top, 0, 0.26, 0, [0.45, 0, 0]);
  k.put("head", "ball", l.c, [0.32, 0.27, 0.36], [0, 0.03, 0.05]);
  k.put("head", "ball", l.c, [0.22, 0.17, 0.46], [0, 0.01, 0.27]);
  for (const s of [1, -1]) {
    k.put("head", "ball", dim(l.c, 0.6), [0.08, 0.06, 0.22], [0.1 * s, 0.13, 0.14], [0.2, 0, 0]);
    k.horn("head", dim(l.b, 0.8), [0.1 * s, 0.12, -0.04], [-1, 0, -s * 0.35], big ? 0.6 : 0.42, -0.7, 0.05);
    k.horn("head", dim(l.b, 0.7), [0.14 * s, 0.02, -0.03], [-1.2, 0, -s * 0.9], 0.26, -0.5, 0.032, 4);
    k.sweep("head",dim(l.c,.71),[[.04*s,.031,.397,.037],[.042*s,.054,.43,.029],[.044*s,.055,.455,.02]],0,8);
    k.shine("head", "ball", l.g, [.025,.021,.023], [.044*s,.055,.455]);
  }
  if(k.species==="dracoCego"){
    for(const s of [-1,1]) for(let i=0;i<3;i++)k.sweep("head",mix(l.b,l.c,i*.26),[
      [.071*s,.106,.194-.034*i,.022],[.122*s,.091,.134-.034*i,.041],
      [.165*s,.051,.096-.034*i,.012],[.179*s,.021,.075-.034*i,.002]],1,7);
  }else eyes(k,"head",l.g,.115,.082,.153,.054);
  teeth(k, "head", 6, 0.085, -0.03, 0.44, 0.08, false);
  k.j("jaw", "head", 0, -0.06, 0.04, [0.08, 0, 0]);
  k.put("jaw", "ball", mix(l.c, l.b, 0.4), [0.19, 0.08, 0.44], [0, -0.02, 0.2]);
  k.shine("jaw", "ball", l.g, [0.1, 0.03, 0.26], [0, 0.015, 0.14]);
  teeth(k, "jaw", 5, 0.07, 0.01, 0.37, 0.06, true);
  for (const [n, x, z] of [["FL", 0.27, 0.36], ["FR", -0.27, 0.36], ["BL", 0.26, -0.4], ["BR", -0.26, -0.4]] as const) {
    const back = n[0] === "B";
    k.j(`leg${n}`, "body", x, -0.08, z, [back ? 0.4 : 0.15, 0, Math.sign(x) * 0.12]);
    k.limb(`leg${n}`, 0.38, back ? 0.16 : 0.12, 0.075, l.c);
    k.j(`shin${n}`, `leg${n}`, 0, -0.38, 0, [back ? -0.7 : -0.25, 0, -Math.sign(x) * 0.12]);
    k.limb(`shin${n}`, 0.32, 0.075, 0.055, dim(l.c, 0.85));
    k.put(`shin${n}`, "ball", dim(l.c, 0.8), [0.2, 0.1, 0.26], [0, -0.34, 0.06]);
    for (let i = -1; i <= 1; i++) k.put(`shin${n}`, "cone", 0x18120e, [0.045, 0.14, 0.045], [i * 0.06, -0.35, 0.16], [Math.PI * 0.6, 0, 0]);
  }
  for (const s of [1, -1] as const) wing(k, "body", 0, s, [0.2, 0.3, 0.26], big ? 3.1 : 2.4, 0.55, l, "couro");
  tail(k, "body", 7, [0, 0.04, -0.58], 0.26, 0.2, l.c, l.b, true);
  if (l.star) {
    // Segundo par de asas, anel de eclipse nas costas e estrelas no corpo.
    for (const s of [1, -1] as const) wing(k, "body", 1, s, [0.2, 0.2, -0.16], 2.1, 0.2, l, "couro");
    k.j("halo", "body", 0, 0.95, -0.1);
    k.put("halo", "ring", 0x0a0814, [1.75, 1.75, 1.6]);
    k.shine("halo", "ring", l.g, [1.9, 1.9, 0.5]);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      k.shine("halo", "cone", i % 3 ? l.b : l.g, [0.07, i % 3 ? 0.24 : 0.5, 0.04], [Math.sin(a) * 0.96, Math.cos(a) * 0.96, 0], [0, 0, -a]);
    }
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const z = 0.6 - (i / 26) * 1.3;
      const w = 0.33 * Math.sqrt(Math.max(0.1, 1 - (z - 0.1) ** 2 * 1.2));
      k.shine("body", "gem", i % 4 ? l.g : 0xffe0a0, [0.035, 0.035, 0.035], [Math.sin(a) * w, 0.03 + Math.cos(a) * w, z]);
    }
    for (const s of [1, -1]) {
      k.horn("head", l.b, [0.07 * s, 0.14, 0.02], [-0.3, 0, -s * 0.2], 0.5, -0.9, 0.035);
      k.horn("head", l.b, [0.15 * s, -0.04, 0.02], [-1.5, 0, -s * 1.2], 0.3, -0.4, 0.03, 4);
    }
    k.shine("head", "gem", l.g, [0.09, 0.15, 0.06], [0, 0.17, 0.16]);
  }
  k.crestOn = "body";
  for (const s of [1, -1]) {
    k.spike(1, l.b, 0.26, [0.2 * s, 0.3, 0.4], [-0.3, 0, -s * 0.5]);
    k.spike(2, l.b, 0.36, [0.24 * s, 0.26, 0.1], [-0.5, 0, -s * 0.6]);
    k.spike(3, l.b, 0.5, [0.2 * s, 0.26, -0.2], [-0.7, 0, -s * 0.5]);
  }
  k.height = 2.05;
}

/** Azhgorath: tronco sem pernas, quatro braços e a boca no lugar da barriga. */
function abismo(k: Kit, l: Look) {
  k.crestOn = "chest";
  k.j("body", null, 0, 0.95, 0);
  let hook = "body";
  for (let i = 0; i < 6; i++) {
    const w = 0.5 - i * 0.07;
    k.j(`tail${i}`, hook, 0, i ? -0.17 : -0.05, 0, [i % 2 ? 0.2 : -0.1, 0, 0], "tail");
    k.put(`tail${i}`, "rock2", dim(l.c, 1 - i * 0.08), [w, 0.26, w * 0.9]);
    for (let j = 0; j < 4; j++) k.put(`tail${i}`, "cone", dim(l.b, 0.6), [0.05, 0.16, 0.05], [Math.sin(j * 1.57 + i) * w * 0.42, 0, Math.cos(j * 1.57 + i) * w * 0.4], [Math.cos(j * 1.57 + i) * 1.9, 0, -Math.sin(j * 1.57 + i) * 1.9]);
    hook = `tail${i}`;
  }
  k.j("chest", "body", 0, 0.05, 0);
  k.put("chest", "ball", l.c, [0.74, 0.8, 0.54], [0, 0.26, -0.04]);
  k.put("chest", "ball", l.c, [1.02, 0.5, 0.52], [0, 0.62, -0.03]);
  for (const s of [1, -1]) {
    k.put("chest", "ball", dim(l.b, 0.9), [0.34, 0.3, 0.36], [0.45 * s, 0.72, -0.02]);
    for (let i = 0; i < 3; i++) k.put("chest", "cone", 0x1a0a0c, [0.09, 0.3 - i * 0.05, 0.09], [(0.42 + i * 0.07) * s, 0.82 - i * 0.05, -0.08], [-0.5, 0, -s * (0.4 + i * 0.4)]);
    for (let i = 0; i < 3; i++) k.shine("chest", "box", l.g, [0.02, 0.2, 0.02], [0.3 * s, 0.5 + i * 0.11, 0.2 - i * 0.015], [0.2, 0, s * 0.9]);
  }
  // A boca: fundo em brasa, dentes em pé e a mandíbula que desce.
  k.shine("chest", "ball", l.g, [0.42, 0.5, 0.2], [0, 0.22, 0.16]);
  k.put("chest", "ball", 0x140406, [0.34, 0.42, 0.16], [0, 0.22, 0.22]);
  for (let i = 0; i < 7; i++) {
    const u = (i / 6) * 2 - 1;
    k.put("chest", "cone", 0xf0dcc0, [0.06, 0.24 - Math.abs(u) * 0.08, 0.06], [u * 0.25, 0.46 - u * u * 0.08, 0.24 - Math.abs(u) * 0.06], [Math.PI - 0.15, 0, 0]);
  }
  k.j("jaw", "chest", 0, 0.08, 0.1);
  k.put("jaw", "ball", l.b, [0.56, 0.16, 0.38], [0, -0.05, 0.1]);
  for (let i = 0; i < 7; i++) {
    const u = (i / 6) * 2 - 1;
    k.put("jaw", "cone", 0xf0dcc0, [0.06, 0.22 - Math.abs(u) * 0.06, 0.06], [u * 0.23, 0, 0.24 - Math.abs(u) * 0.09], [0.15, 0, 0]);
  }
  k.j("neck", "chest", 0, 0.84, 0.02);
  k.limb("neck", -0.12, 0.12, 0.1, l.c);
  k.j("head", "neck", 0, 0.16, 0.05);
  k.put("head", "ball", 0xd8c8b0, [0.32, 0.36, 0.34], [0, 0.1, 0.02]);
  k.put("head", "ball", 0xc0ae96, [0.2, 0.26, 0.26], [0, -0.05, 0.1]);
  eyes(k, "head", l.g, 0.075, 0.13, 0.15, 0.06);
  eyes(k, "head", l.g, 0.12, 0.22, 0.09, 0.035);
  for (let i = 0; i < 5; i++) k.put("head", "cone", 0xf0e6cc, [0.028, 0.11, 0.028], [(i - 2) * 0.035, -0.12, 0.19], [Math.PI, 0, 0]);
  for (let i = 0; i < (l.horns ?? 1); i++) for (const s of [1, -1]) k.horn("head", 0x1a0c0e, [0.13 * s, 0.24 - i * 0.12, -0.02 - i * 0.05], [0.2 - i * 0.7, 0, -s * (0.75 + i * 0.35)], 0.62 - i * 0.13, i % 2 ? 0.9 : -1, 0.055, 6);
  for (const [low, y, x, len] of [["", 0.68, 0.52, 0.42], ["low", 0.4, 0.4, 0.36]] as const) {
    for (const [S, s] of [["L", 1], ["R", -1]] as const) {
      const arm = k.j(`${low}arm${S}`, "chest", x * s, y, -0.02, [low ? -0.45 : -0.15, 0, s * (low ? 0.75 : 0.45)]);
      k.limb(arm, len, 0.12, 0.08, l.c);
      const fore = k.j(`${low}fore${S}`, arm, 0, -len, 0, [low ? -1.2 : -0.7, 0, 0]);
      k.limb(fore, len, 0.085, 0.07, mix(l.c, l.b, 0.4));
      k.shine(fore, "ring", l.g, [0.2, 0.2, 0.3], [0, -len * 0.6, 0], [Math.PI / 2, 0, 0]);
      const hand = k.j(`${low}hand${S}`, fore, 0, -len - 0.04, 0);
      k.put(hand, "ball", l.b, [0.2, 0.16, 0.16]);
      for (let i = 0; i < 4; i++) k.put(hand, "cone", 0x120a0a, [0.05, 0.28, 0.05], [(i - 1.5) * 0.055, -0.04, 0.02], [Math.PI - 0.25, 0, (i - 1.5) * -0.16]);
    }
  }
  if (l.boss) {
    // Coroa de ossos girando atrás da cabeça.
    k.j("halo", "chest", 0, 0.95, -0.34);
    k.put("halo", "ring", 0x2a1418, [1.5, 1.5, 1.4]);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      k.put("halo", "ball", 0xd8c8b0, [0.2, 0.22, 0.18], [Math.sin(a) * 0.75, Math.cos(a) * 0.75, 0.03]);
      for (const s of [1, -1]) k.shine("halo", "ball", l.g, [0.045, 0.05, 0.03], [Math.sin(a) * 0.75 + 0.045 * s, Math.cos(a) * 0.75, 0.125]);
    }
  }
  k.height = 2.25;
}

/** Ysmir: um torso de geleira flutuando, sem braços: as mãos andam sozinhas. */
function tita(k: Kit, l: Look) {
  const deep = l.b;
  const pale = mix(l.c, 0xffffff, 0.55);
  k.j("body", null, 0, 1.05, 0);
  k.j("chest", "body", 0, 0, 0);
  k.put("chest", "rock2", l.c, [1.1, 0.8, 0.74], [0, 0.52, 0], [0.2, 0.3, 0]);
  k.put("chest", "rock", deep, [0.72, 0.78, 0.56], [0, 0.12, 0], [0, 0.6, 0.2]);
  k.shine("chest", "gem", l.g, [0.24, 0.5, 0.2], [0, 0.42, 0.34]);
  for (let i = 0; i < 12; i++) {
    const s = i % 2 ? 1 : -1;
    const u = (i >> 1) / 5;
    k.put("chest", "cone", i % 3 ? l.c : pale, [0.2, 0.75 - u * 0.25, 0.2], [s * (0.3 + u * 0.3), 0.74 - u * 0.12, -0.12 - u * 0.05], [-0.35 - u * 0.2, i, -s * (0.3 + u * 0.75)]);
  }
  for (let i = 0; i < 6; i++) k.shine("chest", "box", l.g, [0.025, 0.3, 0.02], [(i % 2 ? 1 : -1) * (0.16 + i * 0.05), 0.5 - i * 0.05, 0.33 - i * 0.02], [0, 0, (i % 2 ? 1 : -1) * 0.7]);
  let hook = "body";
  for (let i = 0; i < 4; i++) {
    k.j(`tail${i}`, hook, 0, i ? -0.24 : -0.2, 0, [0, i * 0.4, 0], "tail");
    k.put(`tail${i}`, "rock2", mix(deep, l.c, i * 0.25), [0.5 - i * 0.1, 0.3, 0.44 - i * 0.09]);
    k.put(`tail${i}`, "cone", pale, [0.12, 0.3, 0.12], [0.14 - i * 0.03, -0.05, 0], [Math.PI, 0, 0]);
    hook = `tail${i}`;
  }
  k.j("neck", "chest", 0, 0.86, 0.06);
  k.j("head", "neck", 0, 0.1, 0.04);
  // Rosto liso rachado ao meio; a fenda é o olho.
  k.put("head", "ball", pale, [0.6, 0.78, 0.5], [0, 0.24, 0]);
  k.put("head", "gem", deep, [0.26, 0.74, 0.16], [0, 0.26, 0.2], [0.06, 0, 0.1]);
  k.shine("head", "gem", l.g, [0.15, 0.52, 0.12], [0, 0.26, 0.25], [0.06, 0, 0.1]);
  k.put("head", "ball", 0x0c1824, [0.05, 0.16, 0.05], [0, 0.26, 0.3], [0, 0, 0.1]);
  for (const s of [1, -1]) k.put("head", "box", l.c, [0.03, 0.26, 0.03], [0.17 * s, 0.12, 0.19], [0.2, 0, s * 0.5]);
  for (let i = 0; i < 9; i++) {
    const u = (i / 8) * 2 - 1;
    k.put("head", "cone", i % 2 ? pale : l.c, [0.12, 0.72 - Math.abs(u) * 0.3, 0.12], [u * 0.3, 0.5 - Math.abs(u) * 0.14, -0.04], [-0.15, 0, -u * 0.85]);
  }
  k.j("halo", "chest", 0, 0.95, -0.4);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    k.put("halo", "gem", i % 2 ? l.c : pale, [0.12, i % 2 ? 0.34 : 0.55, 0.1], [Math.sin(a) * 1, Math.cos(a) * 1, 0], [0, 0, -a]);
  }
  k.put("halo", "ring", deep, [1.6, 1.6, 0.9]);
  for (const [S, s] of [["L", 1], ["R", -1]] as const) {
    const h = k.j(`float${S}`, "body", 1.12 * s, 0.1, 0.42);
    k.put(h, "rock2", l.c, [0.5, 0.26, 0.52]);
    k.put(h, "rock", deep, [0.34, 0.3, 0.3], [0, 0.04, -0.28]);
    k.shine(h, "gem", l.g, [0.16, 0.06, 0.2], [0, 0.13, 0]);
    for (let i = 0; i < 4; i++) {
      k.put(h, "box", l.c, [0.1, 0.11, 0.24], [(i - 1.5) * 0.13, -0.02, 0.34], [0.35, 0, 0]);
      k.put(h, "cone", pale, [0.11, 0.3, 0.11], [(i - 1.5) * 0.14, -0.07, 0.44], [1.95, 0, 0]);
    }
    k.put(h, "cone", pale, [0.13, 0.34, 0.13], [-0.24 * s, -0.02, 0.1], [1.4, 0, s * 0.8]);
    k.put(h, "gem", pale, [0.12, 0.3, 0.12], [0.1 * s, 0.1, -0.42], [-0.9, 0, 0]);
  }
  k.height = 2.5;
}

/** Cogumelo de pernas curtas: o chapéu é metade do corpo. */
function fungo(k: Kit, l: Look) {
  k.crestOn = "head";
  k.j("body", null, 0, 0.34, 0);
  k.put("body", "ball", l.c, [0.56, 0.7, 0.52], [0, 0.18, 0]);
  k.put("body", "skirt", dim(l.c, 0.85), [0.8, 0.16, 0.8], [0, 0.4, 0]);
  eyes(k, "body", 0x1a1410, 0.11, 0.26, 0.22, 0.07);
  k.put("body", "ball", 0x4a2a2a, [0.2, 0.07, 0.08], [0, 0.12, 0.24]);
  k.j("head", "body", 0, 0.5, 0);
  k.sweep("head",l.b,[[0,.015,0,.47],[0,.005,0,.628],[0,.049,0,.65],[0,.126,0,.606],
    [0,.261,0,.492],[0,.361,0,.382],[0,.449,0,.151],[0,.46,0,.039]],0,28,.023);
  k.sweep("head",mix(l.c,0x8a6a5a,.4),[[0,-.066,0,.256],[0,-.014,0,.58],[0,.043,0,.618]],0,24);
  if(k.close)for(let i=0;i<22;i++){
    const x=Math.sin(i*Math.PI/11),z=Math.cos(i*Math.PI/11);
    k.sweep("head",l.c,[[x*.253,-.067,z*.253,.016],[x*.394,-.049,z*.394,.022],[x*.596,-.004,z*.596,.008]],1,5);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const u = 0.25 + (i / 9) * 0.62;
    const s = 0.24 - (i / 9) * 0.1;
    k.shine("head", "ball", l.g, [s, s * 0.45, s], [Math.sin(a) * u * 0.58, 0.02 + Math.sqrt(1 - u * u) * 0.44, Math.cos(a) * u * 0.58], [Math.cos(a) * u, 0, -Math.sin(a) * u]);
  }
  // Dois filhotes agarrados no pé.
  for (const [x, z, s] of [[0.24, -0.2, 0.7], [-0.27, -0.12, 0.5]]) {
    k.put("body", "cyl", l.c, [0.08 * s, 0.24 * s, 0.08 * s], [x, 0.02, z]);
    k.put("body", "hood", l.b, [0.3 * s, 0.24 * s, 0.3 * s], [x, 0.12 * s, z]);
  }
  for (const [S, s] of [["L", 1], ["R", -1]] as const) {
    k.j(`leg${S}`, "body", 0.15 * s, -0.06, 0);
    k.limb(`leg${S}`, 0.26, 0.11, 0.09, dim(l.c, 0.8));
    k.put(`leg${S}`, "ball", dim(l.c, 0.7), [0.2, 0.1, 0.28], [0, -0.26, 0.05]);
    k.j(`arm${S}`, "body", 0.25 * s, 0.24, 0.02, [0, 0, 0.5 * s]);
    k.limb(`arm${S}`, 0.26, 0.07, 0.06, l.c);
    k.put(`arm${S}`, "ball", l.c, [0.13, 0.13, 0.13], [0, -0.28, 0]);
  }
  k.height = 1.35;
}

/** Finge ser um veio de minério até abrir a boca. */
function veio(k: Kit, l: Look) {
  k.crestOn = "head";
  k.j("body", null, 0, 0.3, 0);
  k.put("body", "rock2", l.c, [1.05, 0.5, 0.95], [0, 0, 0], [0.2, 0.5, 0]);
  k.put("body", "rock", dim(l.c, 0.85), [0.6, 0.45, 0.6], [0.38, -0.04, -0.2]);
  k.put("body", "ball", 0x1c0a0c, [0.8, 0.2, 0.74], [0, 0.17, 0.04]);
  k.put("body", "ball", l.b, [0.32, 0.1, 0.66], [0, 0.24, 0.16]);
  k.j("jaw", "body", 0, 0.24, -0.36);
  k.put("jaw", "rock2", l.c, [1.02, 0.62, 0.92], [0, 0.24, 0.38], [0.1, 1.1, 0.1]);
  k.put("jaw", "rock", dim(l.c, 1.15), [0.5, 0.5, 0.45], [-0.3, 0.38, 0.22], [0.5, 0, 0.3]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 7 - 0.5) * 2.6;
    const at: [number, number, number] = [Math.sin(a) * 0.4, 0.16, 0.04 + Math.cos(a) * 0.38];
    k.put("body", "cone", 0xf0e4c4, [0.09, 0.22, 0.09], at);
    k.put("jaw", "cone", 0xf0e4c4, [0.08, 0.2, 0.08], [at[0] * 0.94, 0.04, at[2] + 0.34], [Math.PI, 0, 0]);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const s = 0.12 + (i % 3) * 0.05;
    k.shine("jaw", "gem", i % 4 === 3 ? 0xfff0b0 : l.g, [s, s * 1.5, s], [Math.sin(a) * 0.4, 0.3 + (i % 4) * 0.07, 0.36 + Math.cos(a) * 0.36], [Math.cos(a) * 0.8, i, -Math.sin(a) * 0.8]);
  }
  for (let i = 0; i < 4; i++) k.shine("body", "gem", l.g, [0.12, 0.17, 0.12], [Math.sin(i * 1.7 + 0.4) * 0.48, -0.02, Math.cos(i * 1.7 + 0.4) * 0.42], [0.6, i, 0.4]);
  for (const [z, Z] of [[0.28, "F"], [-0.3, "B"]] as const) {
    for (const [S, s] of [["L", 1], ["R", -1]] as const) {
      k.j(`leg${Z}${S}`, "body", 0.36 * s, -0.08, z, [0, 0, 0.35 * s]);
      k.limb(`leg${Z}${S}`, 0.24, 0.13, 0.08, dim(l.c, 0.7));
    }
  }
  k.j("head", "jaw", 0, 0.42, 0.34);
  k.height = 1.15;
}

/** Lacraia: gomos em fila, um par de pernas em cada, pinça na frente e atrás. */
function lacraia(k: Kit, l: Look) {
  k.crestOn = "body";
  k.j("body", null, 0, 0.34, 0.36);
  k.put("body", "ball", l.c, [0.42, 0.3, 0.42]);
  k.j("head", "body", 0, 0.05, 0.26);
  k.put("head", "ball", l.b, [0.4, 0.24, 0.36], [0, 0, 0.06]);
  eyes(k, "head", l.g, 0.1, 0.07, 0.19, 0.05);
  for (const [S, s] of [["L", 1], ["R", -1]] as const) {
    k.horn("head", dim(l.b, 0.7), [0.13 * s, -0.04, 0.18], [1.4, 0, -s * 0.5], 0.3, 0.9, 0.04, 4);
    k.horn("head", l.b, [0.07 * s, 0.1, 0.16], [0.9, 0, -s * 0.5], 0.66, -0.7, 0.016, 6);
    void S;
  }
  let hook = "body";
  for (let i = 0; i < 9; i++) {
    const w = 0.44 - Math.max(0, i - 4) * 0.045;
    if (i) {
      k.j(`tail${i}`, hook, 0, 0, i === 1 ? -0.24 : -0.23, [0, 0, 0], "tail");
      hook = `tail${i}`;
      k.put(hook, "ball", i % 2 ? l.b : l.c, [w, 0.27, 0.32]);
      k.sweep(hook,dim(l.c,.79),[[0,.092,.113,w*.29,.012],[0,.068,.044,w*.48,.084],
        [0,.066,-.059,w*.53,.096],[0,.104,-.137,w*.31,.045],[0,.152,-.194,w*.04,.004]],0,8);
      k.shine(hook, "ball", l.g, [0.05, 0.05, 0.05], [0, 0.15, 0]);
    }
    for (const s of [1, -1]) {
      const leg = k.j(`pata${i}${s}`, hook, w * 0.42 * s, -0.02, 0, [0, 0, 1.05 * s], i % 2 === (s > 0 ? 0 : 1) ? "legA" : "legB");
      k.sweep(leg,l.b,[[0,0,0,.036],[.063*s,-.178,0,.044],[.029*s,-.29,-.038,.029],
        [-.083*s,-.376,-.033,.019],[-.154*s,-.398,-.015,.002]],2,7);
    }
  }
  for (const s of [1, -1]) k.horn(hook, dim(l.b, 0.7), [0.07 * s, 0, -0.12], [-1.5, 0, -s * 0.3], 0.4, 0.8, 0.035, 4);
  k.height = 0.85;
}

/** Titereiro: alto, seco, quatro braços, dedos de agulha e um rosto de porcelana que não é dele. */
function titereiro(k: Kit, l: Look) {
  const bone = 0xe9e2d6;
  k.crestOn = "chest";
  k.j("body", null, 0, 1.34, 0);
  k.sweep("body", dim(l.c, 0.8), [[0, -0.1, 0, 0.1, 0.08], [0, 0.02, 0, 0.13, 0.1], [0, 0.16, -0.01, 0.08, 0.07]], 0, 10);
  for (const [s, x] of [["L", 0.1], ["R", -0.1]] as const) {
    k.j(`leg${s}`, "body", x, -0.03, 0, [-0.16, 0, 0]);
    k.limb(`leg${s}`, 0.66, 0.062, 0.04, l.c);
    k.j(`shin${s}`, `leg${s}`, 0, -0.66, 0, [0.3, 0, 0]);
    k.limb(`shin${s}`, 0.6, 0.042, 0.024, dim(l.c, 0.8));
    for (const i of [-1, 0, 1]) k.put(`shin${s}`, "cone", dim(l.c, 0.55), [0.04, 0.26, 0.04], [i * 0.03, -0.62, 0.02], [Math.PI * 0.58, 0, i * 0.35]);
  }
  // Trapos do manto, em tiras que terminam no ar.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2, r = 0.15, len = 0.5 + ((i * 7) % 5) * 0.09;
    k.sweep("body", i % 2 ? l.b : dim(l.b, 0.75), [[Math.sin(a) * r, 0.08, Math.cos(a) * r * 0.8, 0.075, 0.02], [Math.sin(a) * r * 1.6, -len * 0.5, Math.cos(a) * r * 1.4, 0.06, 0.016],
      [Math.sin(a + 0.15) * r * 1.9, -len, Math.cos(a + 0.15) * r * 1.6, 0.008, 0.006]], 0, 6);
  }
  k.j("chest", "body", 0, 0.16, 0, [0.34, 0, 0]);
  k.sweep("chest", l.c, [[0, -0.05, 0, 0.075, 0.07], [0, 0.18, -0.03, 0.15, 0.12], [0, 0.42, -0.05, 0.21, 0.15], [0, 0.55, -0.04, 0.17, 0.12], [0, 0.63, 0, 0.06, 0.06]], 0, 14);
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
    const y = 0.14 + i * 0.075, x = 0.1 + i * 0.022;
    k.sweep("chest", bone, [[0, y, -0.13, 0.012], [side * x * 1.1, y - 0.01, -0.03, 0.014], [side * x * 0.7, y - 0.05, 0.1, 0.012], [0.01 * side, y - 0.045, 0.12, 0.008]], 1, 6);
  }
  // Carretéis nas costas, de onde saem os fios.
  for (const side of [-1, 1]) {
    k.put("chest", "cyl", 0x3a2a20, [0.13, 0.2, 0.13], [side * 0.13, 0.42, -0.2], [0.2, 0, side * 0.5]);
    k.shine("chest", "cyl", l.g, [0.1, 0.12, 0.1], [side * 0.13, 0.42, -0.2], [0.2, 0, side * 0.5]);
  }
  k.j("neck", "chest", 0, 0.6, 0.02, [0.1, 0, 0]);
  k.sweep("neck", dim(l.c, 0.9), [[0, -0.04, 0, 0.05], [0, 0.14, 0.05, 0.034], [0, 0.3, 0.04, 0.038]], 0, 8);
  k.j("head", "neck", 0, 0.3, 0.04, [-0.3, 0, 0]);
  k.sweep("head", dim(l.c, 0.55), [[0, 0, -0.04, 0.07, 0.07], [0, 0.14, -0.06, 0.13, 0.13], [0, 0.28, -0.06, 0.11, 0.12], [0, 0.36, -0.05, 0.02, 0.02]], 0, 12);
  // Máscara lisa: dois buracos, um risco de sorriso e uma rachadura.
  k.sweep("head", bone, [[0, -0.06, 0.08, 0.035, 0.03], [0, 0.03, 0.08, 0.09, 0.06], [0, 0.16, 0.07, 0.125, 0.075], [0, 0.28, 0.05, 0.1, 0.06], [0, 0.34, 0.03, 0.03, 0.02]], 0, 16);
  for (const side of [-1, 1]) {
    k.put("head", "ball", 0x050308, [0.062, 0.085, 0.04], [side * 0.047, 0.185, 0.132], [0, 0, side * 0.18]);
    k.shine("head", "ball", l.g, [0.014, 0.018, 0.014], [side * 0.047, 0.185, 0.152]);
    k.sweep("head", 0x8c1c24, [[side * 0.047, 0.14, 0.142, 0.006], [side * 0.05, 0.07, 0.14, 0.004], [side * 0.052, 0.03, 0.13, 0.002]], 0, 5);
  }
  k.sweep("head", 0x120608, [[-0.062, 0.085, 0.124, 0.004], [-0.034, 0.055, 0.142, 0.008], [0, 0.046, 0.146, 0.009], [0.034, 0.055, 0.142, 0.008], [0.062, 0.085, 0.124, 0.004]], 1, 6);
  k.sweep("head", 0x2a2024, [[0.02, 0.34, 0.07, 0.003], [0.05, 0.28, 0.108, 0.004], [0.034, 0.24, 0.13, 0.003]], 0, 5);
  k.j("jaw", "head", 0, 0, 0.06);
  for (const [low, y, x, len] of [["", 0.5, 0.2, 0.6], ["low", 0.32, 0.17, 0.5]] as const) {
    for (const [S, s] of [["L", 1], ["R", -1]] as const) {
      const arm = k.j(`${low}arm${S}`, "chest", x * s, y, -0.03, [low ? -0.7 : -0.35, 0, s * (low ? 0.95 : 0.5)]);
      k.limb(arm, len, 0.048, 0.03, l.c);
      const fore = k.j(`${low}fore${S}`, arm, 0, -len, 0, [low ? -1.25 : -1.05, 0, 0]);
      k.limb(fore, len, 0.034, 0.022, dim(l.c, 0.85));
      const hand = k.j(`${low}hand${S}`, fore, 0, -len - 0.02, 0);
      k.put(hand, "ball", dim(l.c, 0.7), [0.08, 0.1, 0.05]);
      for (let i = 0; i < 4; i++) k.sweep(hand, dim(l.c, 0.55), [[(i - 1.5) * 0.02, -0.03, 0, 0.012], [(i - 1.5) * 0.045, -0.17, 0.03, 0.009], [(i - 1.5) * 0.05, -0.34, -0.01, 0.002]], 0, 5);
      k.shine(hand, "gem", l.g, [0.02, 0.03, 0.02], [0, -0.33, 0]);
    }
  }
  for (const s of [1, -1]) {
    k.spike(1, bone, 0.2, [0.17 * s, 0.56, -0.08], [-0.4, 0, -s * 0.6]);
    k.spike(2, bone, 0.26, [0.1 * s, 0.5, -0.16], [-0.9, 0, -s * 0.3]);
    k.spike(3, bone, 0.32, [0.2 * s, 0.36, -0.12], [-0.7, 0, -s * 0.9]);
  }
  k.height = 2.5;
}

const BODIES: Record<Body, (k: Kit, l: Look) => void> = {
  fera, cervo, gente, bruto, gosma, arvore, aranha, sapo, cobra, alma, inseto, planta, ave, genio, nucleo, olho, dragao, hidra, abismo, tita, fungo, veio, lacraia, titereiro,
  caoOssario, sineiroOco, mariposaLuto, mimico, saltador,
};

/** As peças acompanham os ossos nas duas resoluções, sem criar malhas por detalhe. */
function sculptSpecies(k: Kit, l: Look) {
  k.base(BODIES[l.a], l);
  switch (k.species) {
    case "oncaLiquen":
      for (const side of [-1, 1]) {
        // Focinho curto, bochechas claras e líquen nas omoplatas.
        k.put("head", "ball", 0xffe5b7, [0.124, 0.102, 0.125], [0.053 * side, 0.005, 0.208]);
        for (let j = 0; j < 5; j++) {
          const z = 0.47 - j * 0.11;
          k.sweep("body", j % 2 ? 0x587339 : 0x7d8f49, [[0.02 * side, 0.28, z, 0.03], [0.13 * side, 0.32, z - 0.04, 0.068, 0.04], [0.23 * side, 0.23, z - 0.14, 0.002]], 2, 6);
        }
        k.sweep("head", l.b, [[0.066 * side, 0.07, 0.18, 0.013], [0.088 * side, 0.028, 0.19, 0.019], [0.083 * side, -0.028, 0.22, 0.004]], 0, 6);
        for (let j = 0; j < 2; j++) k.horn("head", 0xfff2d4, [0.046 * side, -0.024, 0.225], [Math.PI, 0, side * 0.14], 0.12 - j * 0.04, 0.5 + j * 0.28, 0.019, 4);
      }
      break;
    case "bocaCipo":
      // Pétalas em torno da mandíbula e cipós que se fecham com os braços.
      for (let i = 0; i < 10; i++) {
        const a = Math.PI * i / 5, x = Math.cos(a), y = Math.sin(a);
        k.sweep("head", i % 2 ? 0xd65538 : 0xe8913b, [
          [x * 0.15, 0.04 + y * 0.09, 0, 0.035], [x * 0.42, 0.04 + y * 0.33, -0.03, 0.142, 0.045],
          [x * 0.56, 0.04 + y * 0.46, -0.12, 0.103, 0.03], [x * 0.62, 0.04 + y * 0.5, -0.24, 0.002],
        ], 2, 7);
      }
      for (const arm of ["foreL", "foreR"]) {
        k.sweep(arm, 0x6d9f41, Array.from({ length: 13 }, (_, i): Ring =>
          [0.082 * Math.sin(i * 0.8), -i * 0.048, 0.082 * Math.cos(i * 0.8), 0.028 - i * 0.001]), 0, 6);
        k.shine(arm, "ball", l.g, [0.078, 0.14, 0.078], [0, -0.62, 0]);
      }
      k.height = 1.82;
      break;
    case "tatuLaje":
      // Placas de ardósia sobrepostas, mais largas no centro do casco.
      for (let i = -3; i <= 3; i++) {
        const r = 0.395 - 0.012 * i * i;
        k.sweep("body", i % 2 ? 0x505b6d : 0x64788a, Array.from({ length: 11 }, (_, j): Ring => {
          const a = Math.PI * (j / 10 - 0.5) * 1.15;
          return [Math.sin(a) * r, 0.027 + Math.cos(a) * r, i * 0.15, 0.105, 0.063];
        }), 2, 6);
      }
      for (const side of [-1, 1]) {
        k.put("head", "ball", l.b, [0.085, 0.24, 0.084], [side * 0.09, 0.18, -0.026], [-0.53, 0, -0.3 * side]);
        for (let i = -1; i < 2; i++) k.put(side > 0 ? "shinFL" : "shinFR", "cone", 0xe9caa6, [0.052, 0.16, 0.048], [i * 0.056, -0.187, 0.09], [1.75, 0, 0]);
      }
      break;
    case "quebraFalha":
      for (const arm of ["handL", "handR"]) {
        k.put(arm, "cyl", l.b, [0.42, 0.53, 0.42], [0, -0.09, 0.03], [Math.PI / 2, 0, 0]);
        for (const sign of [-1, 1]) {
          k.put(arm, "rock2", l.c, [0.49, 0.49, 0.28], [0, -0.09, 0.28 * sign]);
          k.shine(arm, "ring", l.g, [0.415, 0.415, 0.31], [0, -0.09, 0.123 * sign]);
        }
      }
      k.height = 1.99;
      break;
    case "vespaVidro":
      k.sweep("abd", l.b, [[0, 0, -0.55, 0.092], [0, -0.033, -0.72, 0.048], [0, -0.19, -0.94, 0.001]], 0, 5);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 2; i++) {
          const wing = "wing" + i + (side > 0 ? "L" : "R");
          const length = 1.04 - i * 0.23;
          for (let j = 0; j < 3; j++) {
            k.put(wing, "gem", j % 2 ? 0x81abf4 : l.b, [length - 0.078 * j, 0.054, 0.147], [side * 0.5 * length, 0, -0.109 * j], [0, side * 0.12 * j, 0]);
          }
          k.shine(wing, "gem", l.g, [length, 0.02, 0.021], [side * 0.5 * length, 0.021, 0.032]);
        }
      }
      break;
    case "espelhoVivo":
      k.put("body", "ring", 0xffcc9e, [0.85, 0.85, 0.95], [0, 0.03, 0], [0.15, 0, 0]);
      k.shine("body", "ring", l.g, [0.73, 0.73, 0.47], [0, 0.03, 0], [0.15, 0, 0]);
      for (let i = 0; i < 6; i++) {
        const flip = i % 2 ? 1 : -1;
        k.put("orb" + i, "gem", 0x82bddd, [0.26, 0.45, 0.077], [0, 0.19 * flip, 0], [0, 0, 0.42 * flip]);
        k.shine("orb" + i, "gem", l.g, [0.089, 0.17, 0.047], [-0.074, 0.34 * flip, 0.012]);
      }
      k.height = 1.47;
      break;
  }
  design(k.species, l)?.sculpt(k, l);
}

/* ---------- montagem ---------- */

type Cut = {
  inverseBind: THREE.Matrix4[];
  farGlow: THREE.BufferGeometry | null;
  plan: { name: string; parent: string | null; pos: V3; rot: V3; tags: string[] }[];
  /** Todas as juntas numa malha só: cada vértice guarda a junta que o move. */
  solid: THREE.BufferGeometry | null;
  /** A malha de longe, com um terço dos lados. */
  rough: THREE.BufferGeometry | null;
  glow: THREE.BufferGeometry | null;
  crest: (THREE.BufferGeometry | null)[];
  height: number;
};

const cuts = new Map<string, Cut>();
let cancelCelestialWarmup: (() => void) | undefined;

function weld(list: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (!list.length) return null;
  const g = mergeGeometries(list, false);
  for (const old of list) old.dispose();
  return g;
}

/** Prende cada peça à sua junta. */
function tie(list: THREE.BufferGeometry[], joint: number) {
  for (const g of list) {
    if (g.hasAttribute("skinWeight")) continue;
    const n = g.getAttribute("position").count;
    const index = new Uint8Array(n * 4);
    const weight = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      index[i * 4] = joint;
      weight[i * 4] = 255;
    }
    g.setAttribute("skinIndex", new THREE.BufferAttribute(index, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(weight, 4, true));
  }
  return list;
}

function cutOf(kind: string, look: Look): Cut {
  const old = cuts.get(kind);
  if (old) return old;
  // A Celestial consome o mesmo esquema de articulações das outras
  // criaturas. A anatomia e as asas vêm apenas da malha 42.
  const k = new Kit(false, kind === "celestial", kind);
  sculptSpecies(k, look);
  finishParts(k, look);
  const { skin, inverses } = bindSkin(k.plan);
  const cut: Cut = {
    inverseBind: inverses,
    farGlow: null,
    plan: k.plan.map((p) => ({ name: p.name, parent: p.parent, pos: p.pos, rot: p.rot, tags: p.tags })),
    solid: contactShade(weld(k.plan.flatMap((p, i) => skin(tie(p.solid, i), i, true)))),
    rough: null,
    glow: weld(k.plan.flatMap((p, i) => skin(tie(p.glow, i), i))),
    crest: k.crests.map((list) => {
      const i = Math.max(0, k.plan.findIndex((p) => p.name === k.crestOn));
      return weld(skin(tie(list, i), i));
    }),
    height: k.height,
  };
  cuts.set(kind, cut);
  return cut;
}

/**
 * Molda a espécie antes de ela nascer, uma malha por chamada: fazer tudo na hora
 * do nascimento trava o quadro. Devolve false quando não falta nada.
 */
export function bake(kind: string, look: Look): boolean {
  const cut = cuts.get(kind);
  if (!cut) {
    cutOf(kind, look);
    if (kind === "celestial" && typeof Image !== "undefined" && !hasHD(42))
      cancelCelestialWarmup = prepareHD(42, () => {}, () => {});
    return true;
  }
  if (cut.rough || kind === "celestial") return false;
  const k = new Kit(true, false, kind);
  sculptSpecies(k, look);
  finishParts(k, look);
  const { skin } = bindSkin(k.plan);
  for (const g of k.crests.flat()) g.dispose();
  cut.farGlow = weld(k.plan.flatMap((p, i) => skin(tie(p.glow, i), i)));
  cut.rough = contactShade(weld(k.plan.flatMap((p, i) => skin(tie(p.solid, i), i, true))),true) ?? cut.solid;
  return true;
}

/** Joga fora as formas guardadas. Só quando o jogo fecha. */
export function clearKit() {
  cancelCelestialWarmup?.();
  cancelCelestialWarmup = undefined;
  for (const c of cuts.values()) {
    c.solid?.dispose();
    c.rough?.dispose();
    c.glow?.dispose();
    c.farGlow?.dispose();
    for (const g of c.crest) g?.dispose();
  }
  cuts.clear();
  releaseMicrostructure();
}

const auraGeo = new THREE.RingGeometry(0.15, 1, 28, 3).rotateX(-Math.PI / 2);
{
  // Anel que some para dentro e para fora: a transparência vai na cor, com mistura aditiva.
  const pos = auraGeo.getAttribute("position");
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getZ(i));
    col.fill(Math.max(0, 1 - Math.abs(r - 0.62) * 2.6), i * 3, i * 3 + 3);
  }
  auraGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
}

const FADE_HEAD = "#include <common>\nuniform float uFade;";
/** Some em pontilhado: não troca de material, então não recompila nada no meio da luta. */
const FADE = `#include <clipping_planes_fragment>
  if (uFade < 0.99) {
    ivec2 g = ivec2(mod(gl_FragCoord.xy, 4.0)); int bx = g.x ^ g.y;
    float grain = (float(((bx & 1) << 3) | ((g.y & 1) << 2) | (bx & 2) | ((g.y & 2) >> 1)) + 0.5) / 16.0;
    if (uFade < grain) discard;
  }`;

function fading<T extends THREE.Material>(mat: T, name: string, fade: { value: number }): T {
  mat.customProgramCacheKey = () => `cria-${name}`;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uFade = fade;
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", FADE_HEAD).replace("#include <clipping_planes_fragment>", FADE);
  };
  return mat;
}

const STILL = new THREE.Matrix4();

// Os chefes entram por este caminho antes de cutOf. Não construímos a malha
// procedural nem um segundo esqueleto para servir de suporte ao GLB.
function makeBoss(kind: string, look: Look): MonsterRig {
  const normal = acquireBoss(kind);
  const veil = kind === "bossSagrado" ? acquireBoss(kind, true) : undefined;
  const group = new THREE.Group();
  let current = normal;
  group.add(current.group);
  const fade = { value: 1 };
  for (const actor of [normal, veil]) {
    actor?.surfaces(mat => fading(mat, "chefe", fade));
  }
  // Canais de cor e estado do contrato MonsterRig. Não entram na cena.
  const solid = new THREE.MeshLambertMaterial();
  const glow = new THREE.MeshBasicMaterial();
  const aura = new THREE.Mesh(auraGeo, new THREE.MeshBasicMaterial());
  aura.visible = false;
  let shaded = true;
  return {
    group, look, height: normal.height, solid, glow, glowColor: new THREE.Color(),
    joints: [], tags: new Map(), crest: [], aura,
    bossBody(phase2) {
      const desired = phase2 && veil ? veil : normal;
      if (current !== desired) {
        current.group.removeFromParent();
        current = desired;
        group.add(current.group);
      }
      return current;
    },
    near() {},
    veil(alpha) { fade.value = alpha; normal.effectsVisible(alpha); veil?.effectsVisible(alpha); },
    shade(on) {
      if (on === shaded) return;
      shaded = on;
      normal.shade(on);
      veil?.shade(on);
    },
    dispose() {
      group.removeFromParent();
      normal.dispose();
      veil?.dispose();
      solid.dispose();
      glow.dispose();
      aura.material.dispose();
    },
  };
}

export function makeMonster(kind: string, look: Look): MonsterRig {
  if (hasBossModel(kind)) return makeBoss(kind, look);
  const cut = cutOf(kind, look);
  const group = new THREE.Group();
  const misty = look.a === "alma" && !look.scythe;
  const fade = { value: 1 };
  const solid = fading(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, forceSinglePass: true, transparent: misty, opacity: misty ? 0.82 : 1 }), "corpo", fade);
  const glow = fading(new THREE.MeshBasicMaterial({ vertexColors: true }), "brilho", fade);
  const joints: Joint[] = [];
  const tags = new Map<string, Joint[]>();
  const by = new Map<string, THREE.Bone>();
  const casters: THREE.Mesh[] = [];
  for (const p of cut.plan) {
    const o = new THREE.Bone();
    o.position.set(...p.pos);
    o.rotation.set(...p.rot);
    (p.parent ? by.get(p.parent)! : group).add(o);
    by.set(p.name, o);
    const j: Joint = {
      name: p.name, o,
      rx: p.rot[0], ry: p.rot[1], rz: p.rot[2], px: p.pos[0], py: p.pos[1], pz: p.pos[2],
      tx: 0, ty: 0, tz: 0, mx: 0, my: 0, mz: 0,
    };
    joints.push(j);
    for (const t of p.tags) {
      const list = tags.get(t);
      if (list) list.push(j);
      else tags.set(t, [j]);
    }
  }
  // O repouso é comum às duas resoluções e a todas as instâncias da espécie.
  const skeleton = new THREE.Skeleton(joints.map((j) => j.o as THREE.Bone), cut.inverseBind);
  const bounds = new THREE.Sphere(new THREE.Vector3(0, cut.height * 0.5, 0), cut.height * 2.4 + 1.5);
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, casts: boolean) => {
    const it = new THREE.SkinnedMesh(g, m);
    it.bind(skeleton, STILL);
    it.boundingSphere = bounds;
    it.customDepthMaterial = BONE_SHADOW;
    it.castShadow = casts;
    if (casts) casters.push(it);
    group.add(it);
    return it;
  };
  const flesh = cut.solid ? mesh(cut.solid, solid, !misty) : null;
  const light = cut.glow ? mesh(cut.glow, glow, false) : null;
  const crest = cut.crest.map((g) => {
    const it = g ? mesh(g, solid, true) : new THREE.Object3D();
    it.visible = false;
    return it;
  });
  const auraMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  const aura = new THREE.Mesh(auraGeo, auraMat);
  aura.position.y = 0.06;
  aura.visible = false;
  group.add(aura);
  let shaded = true;
  const shade = (on: boolean) => {
    if (on === shaded) return;
    shaded = on;
    for (const c of casters) c.castShadow = on;
  };
  let close = true;
  let model: ReturnType<typeof portrait> | undefined;
  let updatePortrait: (() => void) | undefined;
  let release: (() => void) | undefined;
  let cancel: (() => void) | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  if (kind === "celestial" && typeof Image !== "undefined") {
    // Os adornos de nível podem ser ativados pela horda durante o download.
    // Inclua-os na cena só quando o corpo estiver pronto.
    group.remove(...crest, aura);
    const named = new Map(joints.map(j => [j.name, j]));
    updatePortrait = () => model?.animate(named);
    const load = () => {
      cancel = prepareHD(42, () => {
        const parts = acquireHD(42, { tint: { flash: { value: solid.emissive }, fade } });
        release = parts.release;
        model = portrait(42, parts.body, parts.material);
        model.animate(named);
        model.near(close);
        model.mesh.castShadow = shaded;
        casters.push(model.mesh);
        if (model.weapon) {
          model.weapon.material.emissive = solid.emissive;
          fading(model.weapon.material, "lancaHD", fade);
        }
        group.add(model.mesh, ...crest, aura);
      }, () => {
        release?.();
        retry = setTimeout(load, 3000);
      });
    };
    load();
  }
  const style = design(kind, look);
  const detail = { value: 1 };
  return {
    secondary: style ? (rig, s) => style.pose(kind, rig, s) : undefined,
    updatePortrait,
    pulse: flesh ? creatureSurface(solid,look,detail) : undefined,
    veil: (alpha) => (fade.value = alpha), shade,
    near(on) {
      detail.value = on ? 1 : 0;
      close = on;
      model?.near(on);
      if (light && cut.glow && cut.farGlow) light.geometry = on ? cut.glow : cut.farGlow;
      if (flesh && cut.solid && cut.rough) flesh.geometry = on ? cut.solid : cut.rough;
    },
    group, look, joints, tags, height: cut.height, crest, solid, glow, glowColor: new THREE.Color(1, 1, 1), aura,
    dispose() {
      group.removeFromParent();
      cancel?.();
      clearTimeout(retry);
      model?.dispose();
      release?.();
      skeleton.dispose();
      solid.dispose();
      glow.dispose();
      auraMat.dispose();
    },
  };
}
