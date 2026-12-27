import type * as THREE from "three";
import type { ClassDef, Offhand, Weapon } from "@/game/classes";
import { PAT } from "@/game/races";
import { Sculpt, type Paint, type Surf, type Vec3 } from "@/game/sculpt";

/**
 * Armas esculpidas. A mão fecha em (0, 0, 0), a lâmina sobe por +y e o fio
 * corre em z. `tip` e `root` dizem onde o rastro do golpe começa e termina.
 */
export type WeaponModel = {
  main: THREE.BufferGeometry;
  /** Cópia ou peça da outra mão. */
  off: THREE.BufferGeometry | null;
  tip: number;
  root: number;
  /** Onde a mão esquerda segura, em armas de duas mãos. */
  grip2: number | null;
  /** A arma principal fica na mão esquerda (arco) ou presa ao peito (alaúde). */
  hold: "right" | "left" | "chest";
};

const STEEL: Surf = [0.24, 0.55, 0, PAT.metal];
const EDGE: Surf = [0.12, 0.6, 0.06, 0];
const DARK: Surf = [0.45, 0.35, 0, PAT.metal];
const GOLD: Surf = [0.28, 0.55, 0, PAT.metal];
const GRIP: Surf = [0.85, 0, 0, PAT.leather];
const WOOD: Surf = [0.85, 0, 0, PAT.bark];
const BONE: Surf = [0.7, 0, 0, PAT.leather];
const CLOTH: Surf = [0.95, 0, 0, PAT.cloth];
const GLOW: Surf = [0.3, 0, 1.5, 0];
const GEM: Surf = [0.08, 0.1, 0.9, 0];
const GLASS: Surf = [0.06, 0.05, 0.4, 0];

const C = { steel: 0x837c75, edge: 0xd4cdc0, iron: 0x74777e, dark: 0x34363e, gold: 0xaa7950, grip: 0x4a3222, wood: 0x6a4a30, bone: 0xe0d6b8 };

/** Lâmina com vinco no meio e ponta. `curve` dobra para trás, como numa katana. */
function blade(s: Sculpt, y0: number, y1: number, w: number, thick: number, body: number, edge: number, o: { curve?: number; one?: boolean; tip?: number; taper?: number; rune?: number } = {}) {
  const n = 32;
  const tip = o.tip ?? 0.14;
  const mid: Paint = (x, y, z, out) => {
    const polish=.80+.16*Math.sin(y*48+x*53)+.09*Math.cos(z*153+y*403);
    out.set(Math.abs(x) > thick * 0.34 ? body : edge).multiplyScalar(polish);
  };
  s.grid(
    n + 1,
    6,
    (r, c) => {
      const t = r / n;
      const y = y0 + (y1 - y0) * t;
      const near = Math.min(1, (1 - t) / tip);
      const half = (w / 2) * (1 - (o.taper ?? 0.18) * t) * Math.max(0.01, near ** 0.6);
      const bend = (o.curve ?? 0) * t * t;
      const side: [number, number][] = o.one
        ? [[0, 1], [0.5, 0.35], [0.5, -0.9], [0, -1], [-0.5, -0.9], [-0.5, 0.35]]
        : [[0, 1], [0.5, 0.16], [0.5, -0.16], [0, -1], [-0.5, -0.16], [-0.5, 0.16]];
      const [x, z] = side[c];
      const point = o.one ? half * (1 - near) * -0.8 : 0;
      return [x * thick * Math.max(0.15, near), y, z * half - bend + point];
    },
    true,
    mid,
    EDGE,
  );
  if (o.rune) for (const side of [-1,1]) {
    // Engaste longitudinal e filamento que acompanha o sulco da lâmina.
    const path:Vec3[]=[];
    for(let j=0;j<=24;j++) {
      const t=.02+j*.034;
      path.push([side*thick*.5, y0+(y1-y0)*t, -(o.curve??0)*t*t]);
    }
    s.tube(path,[.002,.006,.0035,.001],0x222730,DARK,0,{steps:1,segs:5});
    s.tube(path.map(([x,y,z])=>[x+side*.004,y,z]),[.001,.0027,.002,.0003],o.rune,GEM,0,{steps:1,segs:5});
  }
}

function hilt(s: Sculpt, len: number, down: number, color: number, metal: number, guard: number) {
  s.cyl([0, down + len / 2, 0], 0.0155, len, color, GRIP);
  for (let i = 0; i < Math.round(len / 0.028); i++) s.ring([0, down + 0.014 + i * 0.028, 0], [0.0165, 0.0165, 0.022], color === C.grip ? 0x2e2018 : 0xe8e0d0, GRIP, 0, [Math.PI / 2 + 0.3, 0, 0]);
  s.ball([0, down - 0.012, 0], [0.023, 0.021, 0.023], metal, GOLD);
  if (guard) {
    s.tube([[0, down + len + 0.022, -guard], [0, down + len + 0.002, 0], [0, down + len + 0.022, guard]], [0.011, 0.018, 0.011], metal, GOLD);
    for (const z of [-guard, guard]) s.ball([0, down + len + 0.023, z], 0.016, metal, GOLD, 0, [0, 0, 0], true);
  }
}

/** Aros finos e hastes com entalhes em vez de perfis maciços nos focos mágicos. */
function orbit(s: Sculpt, y: number, radius: number, tilt: number, wire: number, tint: number, tiltY = 0) {
  const pts: Vec3[] = [];
  for (let j=0; j<=40; j++) {
    const a=j*Math.PI/20, u=radius*Math.cos(a), v=radius*Math.sin(a);
    pts.push([u*Math.sin(tilt) + v*Math.cos(tilt)*Math.sin(tiltY), y+v*Math.cos(tiltY),
      u*Math.cos(tilt)-v*Math.sin(tilt)*Math.sin(tiltY)]);
  }
  s.tube(pts,[wire],tint,GOLD,0,{steps:1,segs:6});
}

function globe(s: Sculpt, hue: number, at: number, r: number, veins: number) {
  const paint: Paint=(x,y,z,out)=>{
    const h=(y-at)/r;
    const flecks = Math.sin(133*x+111*z+5*h)*Math.sin(19*h-87*z);
    out.set(hue).multiplyScalar(.08+.19*(1-h*h)+.13*flecks+.4*Math.max(0,h)**8);
  };
  s.ball([0,at,0],r,paint,[.085,.21,.28,0]);
  for(let k=0;k<veins;k++) {
    const path: Vec3[]=[];
    for(let j=0;j<=12;j++) {
      const t=j/12;
      const a=k*Math.PI*2/veins+.19*Math.sin(3*j+k)+t*1.25;
      const v=(.04+.92*t)*Math.PI, w=Math.sin(v)*r*1.022;
      path.push([w*Math.sin(a),at+r*Math.cos(v)*1.022,w*Math.cos(a)]);
    }
    s.tube(path,[.00055,.0018,.001,.00025],k%2 ? hue : 0xffeed6,GEM,0,{segs:4,steps:1});
  }
}

function helix(s: Sculpt, from: number, to: number, radius: number, width: number, turns: number, color: number, surface: Surf, offset=0) {
  const path: Vec3[]=[];
  for (let i=0,n=Math.ceil(turns*15); i<=n; i++) {
    const t=i/n, a=offset+2*Math.PI*t*turns;
    path.push([Math.sin(a)*radius, from+(to-from)*t, Math.cos(a)*radius]);
  }
  s.tube(path,[width],color,surface,0,{steps:1,segs:6});
}

function shaft(s: Sculpt, y0: number, y1: number, r: number, color: number, surf: Surf, bands: number, bandColor: number) {
  const pts: Vec3[] = surf === WOOD ? [[0, y0, 0], [0.008, y0 * 0.4, -0.006], [-0.006, y1 * 0.45, 0.007], [0, y1, 0]] : [[0, y0, 0], [0, 0, 0], [0, y1, 0]];
  s.tube(pts, [r * 0.85, r, r, r * 1.05], color, surf, 0, { segs: 9, steps: 4 });
  for (let i = 0; i < bands; i++) s.cyl([0, y0 + ((y1 - y0) * (i + 0.5)) / bands, 0], r * 1.28, 0.022, bandColor, GOLD);
  s.cyl([0, 0, 0], r * 1.18, 0.16, C.grip, GRIP);
  helix(s,-.078,.078,r*1.16,.0024,7,0x24191a,GRIP);
  for (const y of [y0+.012, y1-.024]) {
    s.cyl([0,y,0],r*1.31,.036,0x5d4530,DARK);
    for(const d of [-.016,.016]) s.cyl([0,y+d,0],r*1.38,.006,bandColor || 0x9d7950,GOLD);
  }
}

/** Folha de machado: meia-lua para um dos lados de z. */
function axeBlade(s: Sculpt, y: number, side: number, size: number, body: number) {
  s.grid(
    29,
    8,
    (r, c) => {
      const t = r / 28;
      const [k, th] = [[0, 0.016], [0.45, 0.011], [0.86, 0.007], [1, 0], [1, 0], [0.86, -0.007], [0.45, -0.011], [0, -0.016]][c];
      const open = (t - 0.5) * 2;
      const h = 0.053 + k ** 2.2 * size * 1.08;
      return [th, y + open * h - k * 0.02, side * (0.014 + k * size * (1 - open * open * 0.355))];
    },
    true,
    (x, y, z, o) => o.set(Math.abs(x) < .002 ? C.edge : body).multiplyScalar(.72 + .21*Math.sin(74*y+73*z) + .15*Math.sin(223*y-53*z)),
    STEEL,
  );
}

export function buildWeapon(cls: ClassDef): WeaponModel {
  const s = new Sculpt();
  const hue = cls.hue;
  let tip = 0.95;
  let root = 0.2;
  let grip2: number | null = null;
  let hold: WeaponModel["hold"] = "right";
  let off: THREE.BufferGeometry | null = null;
  const w: Weapon = cls.weapon;
  switch (w) {
    case "sword":
      hilt(s, 0.15, -0.075, C.grip, C.gold, 0.105);
      blade(s, 0.09, 0.932, 0.061, 0.015, C.steel, C.edge, { tip: 0.105, taper: 0.33 });
      s.cyl([0, 0.084, 0], 0.021, 0.023, 0xb68d48, GOLD);
      for (const sign of [-1, 1]) {
        s.tube([[sign * 0.008, 0.105, 0], [sign * 0.007, 0.28, 0], [sign * 0.007, 0.786, 0]],
          [0.001, 0.0026, 0.0004], 0x6a6870, DARK, 0, { segs: 5, steps: 2 });
        s.ball([sign * 0.02, 0.085, 0], [0.005, 0.009, 0.009], 0x902d22, STEEL);
      }
      tip = 0.932;
      break;
    case "greatsword":
      hilt(s, 0.34, -0.26, 0x2a2a34, C.iron, 0.17);
      blade(s, 0.1, .946, 0.104, 0.028, 0x5c6672, 0xb8d8d4, { rune: hue, taper: 0.3, tip: 0.18 });
      for (const z of [-1, 1]) s.crystal([0, 0.12, z * 0.075], 0.022, 0.12, C.iron, DARK, 0, [z * 1.0, 0, 0]);
      s.ball([0, 0.085, 0], 0.034, C.bone, BONE);
      for (const x of [-1, 1]) for (const z of [-1, 1]) s.ball([x * 0.026, 0.088, z * 0.012], 0.0085, hue, GLOW, 0, [0, 0, 0], true);
      tip = .946;
      root = 0.3;
      grip2 = -0.2;
      break;
    case "katana":
      hilt(s, 0.26, -0.17, 0x2a2030, C.gold, 0);
      s.cyl([0, 0.1, 0], 0.046, 0.01, 0x2a2420, GOLD);
      blade(s, 0.105, .824, 0.036, 0.012, 0xb4bac4, 0xffffff, { curve: 0.1, one: true, taper: 0.1, tip: 0.07 });
      s.tube([[0.012, -0.17, 0], [0.03, -0.24, 0.02], [0.02, -0.32, 0.01]], [0.008, 0.007, 0.012], 0xc03040, CLOTH);
      tip = .824;
      grip2 = -0.13;
      break;
    case "ninjato":
      hilt(s, 0.15, -0.075, 0x1c1c22, C.iron, 0);
      s.box([0, 0.085, 0], [0.034, 0.012, 0.07], C.dark, DARK);
      blade(s, 0.09, .48, .031, 0.012, 0x8a929c, 0xf0f6ff, { one: true, taper: 0.05, tip: 0.1 });
      tip = .48;
      root = 0.12;
      break;
    case "dagger":
      hilt(s, 0.12, -0.06, 0x2c2028, 0x7d6b51, 0.045);
      blade(s, 0.07, .345, 0.042, 0.014, 0x9aa0a8, 0xf4f6f0, { curve: -0.05, one: true, taper: 0.1, tip: 0.35 });
      s.cyl([0,.07,0],.014,.024,0x51432d,GOLD);
      tip = .345;
      root = 0.08;
      break;
    case "fist":
      // As ataduras acompanham o pulso em vez da rotação da arma.
      // A malha das mãos é a superfície de impacto.
      // Os nós em couro ficam na lateral da faixa, fora da palma.
      for(let i=0;i<3;i++) s.ball([0,.006*i,.028],[.005,.004,.004],0x9f7249,GRIP);
      tip = -0.08;
      root = 0.1;
      break;
    case "hammer":
      shaft(s, -0.12, 0.62, 0.0165, C.wood, WOOD, 2, C.gold);
      s.box([0, 0.66, 0], [0.12, 0.14, 0.27], C.steel, STEEL);
      for (const z of [-1, 1]) {
        s.box([0, 0.66, z * 0.13], [0.145, 0.165, 0.045], C.gold, GOLD);
        s.ball([z * 0.062, 0.66, 0], [0.012, 0.036, 0.036], hue, GLOW);
      }
      // Quinas protegidas por cantoneiras e cravos rebatidos.
      for (const side of [-1,1]) {
        for (const end of [-1,1]) {
          s.box([.061*side,.66,.093*end],[.011,.15,.014],0x876236,GOLD);
          for(const y of [.60,.66,.72]) s.ball([.068*side,y,.092*end],.006,0xe7c58f,GOLD,0,[0,0,0],true);
        }
        for (let i=0;i<8;i++) {
          const a=i*Math.PI/4;
          s.tube([[.063*side,.66,0],[.064*side,.66+.04*Math.sin(a),.04*Math.cos(a)],[.064*side,.66+.057*Math.sin(a),.057*Math.cos(a)]],
            [.005,.006,.0008],0xb48240,GOLD,0,{steps:1,segs:5});
        }
        s.box([0,.66,.155*side],[.128,.147,.01],0x747a81,STEEL);
      }
      s.cone([0, 0.73, 0], 0.03, 0.09, C.gold, GOLD);
      tip = 0.74;
      root = 0.4;
      break;
    case "greataxe":
      // Machado de uma só lâmina, com o olho atravessado pelo cabo e
      // contrapeso quadrado. O gume é voltado para fora no repouso.
      shaft(s,-.71,.39,.023,0x422919,WOOD,6,0x594b3f);
      helix(s,-.65,.28,.025,.004,19,0x382720,GRIP);
      axeBlade(s,.32,1,.194,0x736862);
      s.loft([[.231,.022,.023],[.25,.045,.037],[.362,.045,.037],[.382,.028,.026]],
        0x433b39,STEEL,0,{square:4.2});
      s.box([0,.313,-.052],[.055,.08,.07],0x665850,STEEL);
      for(const y of [.258,.362]) {
        s.cyl([0,y,0],.049,.012,0x786956,STEEL);
        for(const side of [-1,1]) s.ball([side*.045,y+.001,0],.009,0xb39472,GOLD,0,[0,0,0],true);
      }
      s.cyl([0,-.708,0],.031,.052,0x6c5946,GOLD);
      tip=.518;
      root=.2;
      grip2=-.32;
      break;
    case "lance":
      shaft(s,-.90,.765,.016,0x25232a,STEEL,3,0x777373);
      blade(s,.76,1.035,.061,.018,0x888384,0xc2bdb6,{tip:.97});
      for(const y of [.664,.708,.746]) s.cyl([0,y,0],.023,.017,0x938573,GOLD);
      s.cone([0,-.90,0],.014,.053,C.iron,STEEL,0,[Math.PI,0,0]);
      tip=1.035;
      root=.7;
      grip2=.42;
      break;
    case "trident":
      shaft(s, -.888, .721, .02, 0x412e20, WOOD, 4, 0x90714b);
      s.tube([[0,.904,-.088],[0,.768,-.085],[0,.721,0],[0,.768,.085],[0,.904,.088]],[.009,.012,.018,.012,.009],0xbcb6a9,STEEL);
      blade(s, .712, 1.04, .037, 0.014, C.steel, C.edge, { tip: 0.5 });
      for (const z of [-.088, .088]) s.cone([0, .881, z], .018, .103, C.edge, STEEL, 0, [0, 0, 0], 1.4);
      tip = 1.04;
      root = .68;
      grip2 = 0.38;
      break;
    case "rapier":
      hilt(s, 0.12, -0.06, 0x2a2030, C.gold, 0.08);
      s.cyl([0,.073,0],.024,.018,C.gold,GOLD);
      for (let i=0;i<3;i++) orbit(s,.039,.056,i*1.02,.0034,0xb28d56,i*.36);
      s.tube([[0, 0.06, 0.054], [0, 0, 0.074], [0, -0.06, 0.02]], [0.006, 0.006, 0.006], C.gold, GOLD);
      blade(s, 0.08, .823, 0.019, 0.012, C.steel, 0xffffff, { taper: 0.6, tip: 0.05 });
      tip = .823;
      break;
    case "bow": {
      hold = "left";
      const limb = (k: number): Vec3[] => [[0, k * 0.08, 0.02], [0, k * 0.34, 0.075], [0, k * 0.58, -0.02], [0, k * 0.68, -0.115], [0, k * 0.74, -0.09]];
      for (const k of [-1, 1]) {
        s.tube(limb(k), [0.02, 0.019, 0.014, 0.01, 0.005], C.wood, WOOD, 0, { segs: 8, steps: 4, flat: 0.75 });
        s.tube([[0, k * 0.12, 0.045], [0, k * 0.33, 0.092], [0, k * 0.5, 0.034]], [0.006, 0.007, 0.004], C.gold, GOLD);
        for (let i = 0; i < 3; i++) s.ring([0, k * (0.2 + i * 0.13), [0.052, 0.076, 0.022][i]], 0.021 - i * 0.002, hue, CLOTH, 0, [Math.PI / 2, 0, 0]);
      }
      s.cyl([0, 0, 0.012], 0.02, 0.18, C.grip, GRIP);
      tip = 0.7;
      root = -0.7;
      const a = new Sculpt();
      arrow(a, hue);
      off = a.build(false);
      break;
    }
    case "pistol":
      s.cyl([0, 0.17, 0], 0.0195, 0.3, 0x5a5e68, STEEL);
      s.cyl([0, 0.31, 0], 0.024, 0.03, C.gold, GOLD);
      s.cyl([0, 0.326, 0], 0.013, 0.008, 0x08080a, DARK);
      s.box([0, 0.1, 0.018], [0.034, 0.17, 0.045], C.wood, WOOD);
      s.cyl([0, 0.075, 0.004], 0.032, 0.062, C.gold, GOLD);
      s.tube([[0, 0.05, 0.01], [0, 0.005, 0.03], [0, -0.03, 0.085]], [0.02, 0.018, 0.022], C.wood, WOOD, 0, { flat: 0.8 });
      s.box([0, 0.035, -0.022], [0.012, 0.03, 0.03], C.iron, DARK, 0, [0.4, 0, 0]);
      s.ring([0, 0.04, 0.045], [0.022, 0.022, 0.02], C.gold, GOLD, 0, [0, Math.PI / 2, 0]);
      for (const y of [.118,.132,.195,.269,.283]) s.cyl([0,y,0],.022,.004,0xae7641,GOLD);
      for (const x of [-1,1]) {
        s.tube([[x*.015,.02,.016],[x*.021,.112,.024],[x*.014,.213,.019]],[.0025],0xc78746,GOLD);
        s.ball([x*.026,.069,.004],.011,0x674229,DARK);
      }
      s.tube([[.015,.03,-.005],[.022,.012,-.045],[.023,.034,-.051]],[.009,.006,.013],0x4e3c35,DARK);
      tip = 0.34;
      root = 0.1;
      break;
    case "wrench":
      // Chave de boca em aço gasto, recortada por uma curva contínua.
      shaft(s,-.224,.181,.022,0x60422c,STEEL,5,0xad7447);
      for (const y of [-.207,-.178,.144,.172]) s.cyl([0,y,0],.032,.016,0x9e6d43,GOLD);
      for(const side of [-1,1]) {
        s.tube([[0,.174,0],[0,.194,side*.044],[0,.23,side*.069],[0,.272,side*.064],[0,.31,side*.042]],
          [.027,.031,.026,.019,.001],0x807777,STEEL,0,{segs:11,steps:5,flat:.68});
        s.ball([side*.029,.189,0],[.01,.011,.011],0x89674d,GOLD);
      }
      s.cyl([0,-.229,0],.031,.014,C.iron,STEEL);
      s.cyl([0,-.237,0],.019,.004,0x191714,DARK);
      tip=.31;
      root=.15;
      break;
    case "whip":
      hilt(s, 0.18, -0.09, C.grip, C.gold, 0);
      s.ring([0, 0.09, 0], 0.024, C.gold, GOLD, 0, [Math.PI / 2, 0, 0]);
      s.tube([[0,.079,0],[0,.115,0],[0,.123,0]],[.019,.013,.008],C.grip,GRIP);
      tip = 0.12;
      root = 0;
      break;
    case "staffFire":
      shaft(s, -0.72, 0.72, 0.019, 0x4a2a20, WOOD, 3, C.gold);
      // Braseiro com linguetas torcidas em torno de um núcleo incandescente.
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2;
        const pt = (r: number, y: number, twist: number): Vec3 =>
          [Math.sin(a+twist)*r, y, Math.cos(a+twist)*r];
        s.tube([pt(.008,.68,0),pt(.064,.735,.18),pt(.088,.8,.35),pt(.081,.875,.59)], [.015,.014,.01,.001], 0xb47a38, GOLD, 0, {segs:8});
        s.tube([pt(.019,.736,.38),pt(.057,.802,.61),pt(.035,.862,.83),pt(.055,.915+.018*i,1.4)],
          [.011,.027,.019,.001], i%2 ? 0xff6c11 : 0xe83a0b, GLOW, 0, {segs:9});
      }
      s.loft([[.71,.006,.006],[.758,.045,.046],[.82,.052,.049,.006,0],
        [.879,.035,.029,-.014,.007],[.944,.018,.017,.013,.009],[1.016,.001,.001,-.024,.018]],
        (_x,y,_z,out)=>out.set(y<.795 ? 0xffed9c : y<.87 ? 0xffb32b : 0xff490b), GLOW, 0,{segs:12,steps:3});
      tip = 0.86;
      root = 0.5;
      break;
    case "staffIce":
      shaft(s,-.812,.658,.017,0x4b4645,WOOD,1,0x615c57);
      for(const k of [0,1]) helix(s,-.783,.65,.017,.006,3.2,0x918681,STEEL,k*Math.PI);
      for(let k=0;k<8;k++) {
        const a=k*Math.PI/4, x=Math.sin(a), z=Math.cos(a);
        s.tube([[.015*x,.54,.015*z],[.066*x,.67,.066*z],[.084*x,.768,.084*z],[.071*x,.80,.071*z]],
          [.008,.013,.008,.0005],0x888484,STEEL);
        s.crystal([x*.032,.661,z*.032],.024,.125+.047*Math.sin(k*4)**2,k%2?0x81aacf:0xd5e8ec,GLASS,0,[z*.3,0,-x*.3]);
      }
      s.loft([[.632,.005,.005],[.733,.047,.047],[.837,.038,.037],[.91,.001,.001,.006,.01]],
        (x,y,z,col)=>col.set(0x91bddd).multiplyScalar(.62+.28*Math.sin(137*y+113*x)*Math.cos(83*z+y*29)),GLASS,0,{segs:7,steps:4});
      tip=.91;
      root=.59;
      break;
    case "staffBolt":
      shaft(s,-.72,.715,.018,0x392738,STEEL,4,0xbd8742);
      helix(s,.12,.68,.019,.0023,5,0xa77c49,GOLD);
      for (const z of [-1,1]) {
        s.tube([[0,.675,0],[0,.747,z*.092],[0,.787,z*.102],[0,.869,z*.08],[0,.94,z*.112],[0,1.01,z*.094]],
          [.013,.018,.014,.009,.008,.0006],0xb88547,GOLD,0,{steps:4,segs:9});
        for(let i=0;i<3;i++) s.ball([0,.755+i*.012,z*(.093+i*.003)], [.022,.004,.019], 0xd9af71,GOLD);
        const arc:Vec3[]=[];
        for(let j=0;j<14;j++) arc.push([.005*Math.sin(j*z),.982-.009*j,z*(.098-.0065*j+.011*Math.cos(j*2.1))]);
        s.tube(arc,[.0013,.003,.001],0xcbb3ff,GLOW,0,{steps:1,segs:5});
      }
      globe(s,0xc994ff,.858,.019,4);
      tip=.9;
      root=.5;
      break;
    case "staffBone":
      shaft(s,-.72,.685,.013,0x463327,WOOD,0,0);
      for (const k of [0,1]) {
        helix(s,-.69,.64,.016,.0095,1.9,k ? 0xb09876 : 0xd2c3a2,BONE,Math.PI*k);
        const d=k*2-1;
        s.tube([[0,.612,d*.016],[0,.738,-d*.05],[.009*d,.79,-d*.081],[0,.904,-d*.046]],
          [.014,.017,.011,.001],0xbeb18c,BONE,0,{segs:8,steps:5});
      }
      s.crystal([0,.828,0],.041,.119,0x65e8ac,GEM);
      s.crystal([0,.828,0],.041,.091,0x36926c,GEM,0,[Math.PI,0,0]);
      tip=.84;
      root=.5;
      break;
    case "staffRoot":
      shaft(s, -0.74, 0.66, 0.021, 0x6a4a2c, WOOD, 0, 0);
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + 0.4;
        s.tube([[0, 0.62, 0], [Math.sin(a) * 0.09, 0.74, Math.cos(a) * 0.09], [Math.sin(a + 0.8) * 0.085, 0.88, Math.cos(a + 0.8) * 0.085], [Math.sin(a + 1.6) * 0.03, 0.97, Math.cos(a + 1.6) * 0.03]], [0.018, 0.016, 0.011, 0.002], 0x6a4a2c, WOOD);
      }
      s.ball([0, 0.8, 0], 0.045, hue, GLOW);
      for (let i = 0; i < 8; i++) s.ball([Math.sin(i * 2.4) * 0.06, 0.5 + i * 0.05, Math.cos(i * 2.4) * 0.06], [0.03, 0.009, 0.018], i % 2 ? 0x6fa84a : 0x9ad05a, CLOTH, 0, [0.5, i * 2.4, 0.3], true);
      tip = 0.86;
      root = 0.5;
      break;
    case "staffClock":
      shaft(s,-.72,.70,.0175,0x313141,STEEL,5,0xb07934);
      helix(s,.13,.69,.018,.0022,6,0xc59151,GOLD);
      orbit(s,.835,.139,.25,.005,0xd49c58);
      orbit(s,.835,.109,.25,.003,0xc99051);
      orbit(s,.835,.094,1.14,.0045,0xa56532,.81);
      orbit(s,.835,.152,1.01,.0025,0xf0c272,1.2);
      for(let i=0;i<24;i++){
        const a=i*Math.PI/12;
        s.ball([.033*Math.sin(a),.835+.136*Math.cos(a),.132*Math.sin(a)],
          i%6 ? .0048 : .011,i%6 ? 0xa36226 : 0xffd78f,GOLD,0,[0,0,0],true);
      }
      globe(s,hue,.835,.031,4);
      s.ball([.08,.868,.098],.017,0xb7794a,GOLD);
      tip=.88;
      root=.5;
      break;
    case "wand":
      s.tube([[0, -0.08, 0], [0, 0.1, 0.004], [0, 0.4, 0]], [0.016, 0.014, 0.007], 0x3a2a5a, WOOD, 0, { segs: 8 });
      s.cyl([0, 0.1, 0], 0.021, 0.02, C.gold, GOLD);
      s.crystal([0, 0.4, 0], 0.024, 0.09, hue, GLOW);
      s.crystal([0, 0.41, 0], 0.024, 0.035, hue, GLOW, 0, [Math.PI, 0, 0]);
      tip = 0.47;
      root = 0.15;
      break;
    case "hexblade":
      hilt(s, 0.13, -0.065, 0x241830, 0x837459, 0.06);
      blade(s, 0.07, 0.62, 0.06, 0.016, 0x343137, 0xccc7ba, { curve: 0.095, tip: 0.35, rune: 0x458860 });
      tip = 0.62;
      root = 0.12;
      break;
    case "ritual":
      hilt(s, 0.13, -0.065, 0x3a1218, C.gold, 0.05);
      s.grid(37,4,(i,j)=>{
        const u=i/36, z=.013*Math.sin(u*16.5), a=j*Math.PI/2;
        return [.008*Math.sin(a)*(1-u),.073+.286*u,z+.021*Math.cos(a)*(1-u**4)];
      },true,(x,_y,_z,c)=>c.set(Math.abs(x)<.001?0xc6bdb5:0x564940),STEEL);
      s.ball([0, 0.08, 0], [0.02, 0.026, 0.026], 0xe02a3a, GLOW);
      tip = .36;
      root = 0.1;
      break;
    case "scepter":
      shaft(s,-.68,.531,.015,0x8e6038,STEEL,5,0xe2b46c);
      orbit(s,.601,.075,.36,.008,0xce9347);
      orbit(s,.601,.060,.36,.003,0xffdc96);
      for (let i=0;i<16;i++) {
        const a=i*Math.PI/8;
        const ray=(r:number):Vec3=>[.352*Math.sin(a)*r,.601+Math.cos(a)*r,.936*Math.sin(a)*r];
        s.tube([ray(.069),ray(.09),ray(i%2?.12:.169)],[.005,.008,.0005],0xe4ac52,GOLD,0,{segs:7,steps:2});
      }
      tip=.66;
      root=.3;
      break;
    case "totem":
      shaft(s,-.435,.548,.019,0x654127,WOOD,3,0x957347);
      // Ave esculpida com bico curvo e olhos de pedra, presa à vara.
      s.loft([[.526,.016,.022],[.59,.061,.051],[.68,.068,.057,0,.025],
        [.755,.047,.042,0,.046],[.781,.055,.059,0,.08],[.82,.035,.035,0,.076],[.831,.002,.003,0,.08]],
        0x65422a,WOOD,0,{segs:17,steps:3});
      s.tube([[0,.793,.101],[0,.789,.141],[0,.766,.16],[0,.738,.151]],[.022,.016,.009,.0005],0xb38951,BONE);
      for(const side of [-1,1]) {
        s.ball([side*.049,.79,.102],.014,0xe5bd6b,GOLD);
        s.ball([side*.058,.791,.104],.008,0x253033,GLASS);
        for (let j=0;j<6;j++) {
          const z=j*.011;
          s.tube([[side*.044,.706,.054-z],[side*.068,.641,.024-z*1.5],[side*.036,.529-j*.016,-.022-z*1.8]],
            [.018,.013,.001],j%2?0x906236:0x693c21,WOOD,0,{flat:.46,segs:6,steps:4});
        }
        for(let j=0;j<3;j++) {
          const x=side*(.049+.016*j), y=.276-.059*j;
          s.tube([[0,.502,0],[x,.419,-.034],[x,y,-.022]],[.003],0x5a3924,GRIP);
          s.ball([x,y,-.022],[.015,.028,.014],j%2?0x7dc3b2:0xd2b585,BONE);
          s.tube([[x,y,-.021],[x*1.17,y-.072,-.033],[x*1.34,y-.139,-.066]],[.003,.021,.0005],0x9c805b,CLOTH,0,{flat:.23});
        }
      }
      tip=.84;
      root=.4;
      break;
    case "lute":
      hold = "chest";
      s.loft([[-0.2, 0.02, 0.02], [-0.17, 0.12, 0.06], [-0.06, 0.155, 0.085], [0.06, 0.115, 0.066], [0.15, 0.03, 0.03]], 0x8a4a24, WOOD, 0, { segs: 20 });
      s.loft([[-0.19, 0.05, 0.01], [-0.16, 0.112, 0.012], [-0.06, 0.148, 0.012], [0.06, 0.108, 0.012], [0.14, 0.03, 0.01]], 0xd8a868, WOOD, 0, { segs: 20, at: [0, 0, 0.066] });
      s.cyl([0, -0.03, 0.08], 0.036, 0.006, 0x1a100a, WOOD, 0, [Math.PI / 2, 0, 0]);
      s.ring([0, -0.03, 0.082], 0.04, C.gold, GOLD);
      s.box([0, 0.33, 0.062], [0.036, 0.42, 0.024], 0x3a2418, WOOD);
      s.box([0, 0.57, 0.04], [0.05, 0.12, 0.02], 0x3a2418, WOOD, 0, [-0.7, 0, 0]);
      for (let i = -1; i <= 1; i++) {
        s.box([i * 0.009, 0.19, 0.082], [0.0018, 0.66, 0.0018], 0xfff0c0, GLOW);
        for (const x of [-1, 1]) s.ball([x * 0.034, 0.57 + i * 0.03, 0.036], 0.009, C.gold, GOLD, 0, [0, 0, 0], true);
      }
      s.box([0, -0.13, 0.082], [0.07, 0.014, 0.012], 0x3a2418, WOOD);
      for (let i=0;i<12;i++) {
        const a=i*Math.PI/6;
        s.tube([[0,-.03,.084],[.021*Math.cos(a+.32),-.03+.021*Math.sin(a+.32),.085],[.037*Math.cos(a),-.03+.037*Math.sin(a),.085]],[.0016],0xc89b5c,WOOD);
        s.box([0,.15+.027*i,.076],[.038,.0025,.0025],C.iron,STEEL);
      }
      tip = 0.5;
      root = 0;
      break;
    case "scythe": {
      shaft(s, -0.72, 1.0, 0.018, 0x2a2a2e, WOOD, 3, C.iron);
      const arcPts = 34;
      s.grid(arcPts, 4, (r, c) => {
        const t = r / (arcPts - 1);
        const a = t * 1.18;
        const wide = 0.075 * (1 - t) ** 0.75 + 0.001;
        const R = 0.52;
        const [k, th] = [[-1, 0], [0, 0.012 * (1 - t)], [1, 0.006 * (1 - t)], [0, -0.012 * (1 - t)]][c];
        const rad = R + k * wide;
        return [th, 1.0 + 0.06 + Math.cos(a) * rad - R, Math.sin(a) * rad * 1.35];
      }, true, (_x, y, z, o) => o.set(Math.hypot(y - 0.54, z / 1.35) < 0.5 ? C.edge : 0x5a6268), EDGE);
      s.ball([0, 1.02, 0], 0.045, C.bone, BONE);
      for (const x of [-1, 1]) s.ball([x * 0.035, 1.03, 0.022], 0.011, hue, GLOW, 0, [0, 0, 0], true);
      for(const d of [-1,1]) {
        s.tube([[0,.94,0],[d*.031,.998,-.02],[d*.026,1.047,.043],[d*.017,1.047,.11]],
          [.012,.016,.01,.001],0x877868,STEEL);
        s.tube([[d*.022,1,-.012],[d*.017,1.071,-.044],[0,1.089,-.084]],
          [.012,.007,.0005],0x9a886a,BONE);
      }
      tip = 1.05;
      root = 0.6;
      grip2 = -0.42;
      break;
    }
    case "runeblade":
      hilt(s, 0.24, -0.15, 0x2a3048, C.iron, 0.11);
      blade(s, 0.1, .808, 0.082, 0.018, 0x575d6a, 0xc3cad0, { rune: hue, taper: 0.1, tip: 0.16 });
      s.crystal([0, 0.075, 0], 0.024, 0.08, hue, GLOW);
      for(const d of [-1,1]) {
        for(let j=0;j<5;j++) {
          const y=.17+.099*j;
          const x=d*(.009-.004*j/5);
          const side=j%2 ? 1:-1;
          s.tube([[x,y,0],[x,y+.031,.015*side],[x,y+.055,-.01*side],[x,y+.09,0]],
            [.0008,.0026,.002,.001],0x6ab8ea,GLOW,0,{segs:5,steps:1});
        }
        s.tube([[0,.084,0],[0,.089,d*.063],[0,.121,d*.082],[0,.169,d*.07]],
          [.013,.011,.007,.001],0xb3894a,GOLD);
      }
      s.ball([0,-.155,0],.029,0xb77932,GOLD);
      s.ball([0,-.162,0],.024,0x6fbdff,GEM);
      tip = .808;
      grip2 = -0.11;
      break;
    case "flask":
      s.loft([[-.027,.003,.003],[-.021,.031,.031],[.012,.055,.055],[.035,.052,.052],[.063,.03,.03],[.08,.017,.017]],
        (_x,y,z,col)=>col.set(y>.057?0xc7d3b9:0xaec818).multiplyScalar(.55+.39*Math.sin(y*93+z*32)),GLASS,0,{segs:24});
      for(let j=0;j<8;j++) s.ball([.046*Math.cos(j*2),.024+.009*Math.sin(j),.046*Math.sin(j*2)],.004,0xdaf16c,GEM,0,[0,0,0],true);
      s.cyl([0, 0.092, 0], 0.018, 0.05, 0xd8e8d0, GLASS);
      s.cyl([0, 0.123, 0], 0.017, 0.024, 0xa8804a, BONE);
      s.ring([0, 0.075, 0], 0.021, C.gold, GOLD, 0, [Math.PI / 2, 0, 0]);
      tip = 0.12;
      root = 0;
      break;
  }
  if (cls.off === "twin") off = null;
  else if (cls.off !== "none") off = buildOff(cls.off, cls);
  const main = s.build(false);
  // The fingers of the alchemist grip the lip of the vial.
  if (w==="flask") { main.translate(0,-.08,0); tip-=.08; root-=.08; }
  if (w==="pistol") main.translate(0,0,-.03);
  const scale = w==="hammer" ? .73 : w==="wrench" ? .78 : w==="pistol" ? .86 : 1;
  if(scale!==1) {
    main.scale(scale,scale,scale);
    tip*=scale;
    root*=scale;
    if(grip2!==null) grip2*=scale;
  }
  return { main, off, tip, root, grip2, hold };
}

function arrow(s: Sculpt, hue: number) {
  s.cyl([0, 0.3, 0], 0.0055, 0.62, 0xb89a6a, WOOD);
  s.crystal([0, 0.6, 0], 0.016, 0.07, C.steel, STEEL);
  for (let i = 0; i < 3; i++) s.box([Math.sin(i * 2.1) * 0.014, 0.05, Math.cos(i * 2.1) * 0.014], [0.004, 0.09, 0.024], hue, CLOTH, 0, [0, i * 2.1, 0]);
}

/** Tábua convexa com verso, aro rebatido, rebites e umbo. O brasão acompanha a curvatura. */
function roundShield(s: Sculpt) {
  const tau = 2 * Math.PI;
  const radius = 0.238;
  const face: Surf = [0.64, 0.06, 0, PAT.leather];
  const aged: Surf = [0.31, 0.69, 0, PAT.metal];
  const depth = (r: number) => 0.039 * (1 - (r / radius) ** 2);
  const circle = (r: number, a: number, offset = 0): Vec3 =>
    [r * Math.cos(a), r * Math.sin(a) * 1.083, depth(r) + offset];
  // Pátina estável no couro, inclusive nos vértices da quina e do brasão.
  const rubbed = (color: number): Paint => (x,y,_z,out) => {
    const grain = (Math.sin(x*401 + y*77) * Math.cos(y*207-x*46) + Math.sin(y*73-x*91))*.5;
    const edge = Math.min(1, Math.hypot(x,y/1.083)/radius);
    out.set(color).multiplyScalar(.83 + grain*.28 + .15*edge);
  };
  for (const back of [false, true]) {
    s.grid(12, 56, (j, i) => circle(0.001 + j * (radius - 0.001) / 11, tau * i / 56, back ? -0.019 : 0),
      true, back ? 0x49291c : rubbed(0x711d1b), back ? WOOD : face, 0, true);
  }
  const rolled: [number, number][] = [
    [0.215, -0.022], [0.218, -0.026], [0.236, -0.022], [0.241, -0.018],
    [0.241, 0.004], [0.238, 0.008], [0.22, 0.008], [0.215, 0.004], [0.215, -0.001],
  ];
  s.grid(rolled.length, 64, (j, i) => circle(rolled[j][0], tau * i / 64, rolled[j][1]), true, 0xb3a798, aged);
  for (let i = 0; i < 28; i++) {
    const a = tau * (i + 0.5) / 28;
    s.ball(circle(0.228, a, 0.008), [0.0055, 0.0055, 0.004], i % 2 ? 0x837766 : 0x948678, aged, 0, [0, 0, 0], true);
  }
  // Losango em degraus, sem interpolar cores entre o símbolo e o couro.
  for (let row = -5; row <= 5; row++) {
    const w = (5.5 - Math.abs(row)) * 0.026;
    s.grid(3, 11, (j, i) => {
      const x = w * (i / 5 - 1);
      const y = 0.031 * (row + j / 2 - 0.5);
      return [x, y, depth(Math.hypot(x, y / 1.083)) + 0.0015];
    }, false, rubbed(0xd3bb8f), face, 0, true);
  }
  const turn: Vec3 = [Math.PI / 2, 0, 0];
  s.cyl([0, 0, 0.043], 0.061, 0.011, 0x514638, DARK, 0, turn);
  s.grid(13, 32, (j,i) => {
    const a = tau*i/32, b = j*Math.PI/24;
    const r = Math.max(.0001,.055*Math.cos(b));
    return [r*Math.cos(a),r*Math.sin(a),.047+.044*Math.sin(b)];
  }, true, rubbed(0xb0a899), aged, 0, true);
  for (let i = 0; i < 8; i++) {
    const a = tau * i / 8;
    s.ball([0.056 * Math.cos(a), 0.056 * Math.sin(a), 0.049], 0.003, C.gold, GOLD, 0, [0, 0, 0], true);
  }
  // O centro da empunhadura é a origem usada pelo pulso.
  s.cyl([0, 0, -0.069], 0.015, 0.154, C.grip, GRIP);
  for (const sign of [-1, 1]) s.box([0, sign * 0.069, -0.027], [0.028, 0.018, 0.095], C.iron, DARK);
}

function buildOff(kind: Offhand, cls: ClassDef): THREE.BufferGeometry {
  const s = new Sculpt();
  const hue = cls.hue;
  const o = cls.outfit;
  switch (kind) {
    // O escudo olha para +z e a mão fica atrás dele.
    case "shield":
      roundShield(s);
      break;
    case "tower": {
      const tall = 0.36;
      const wide = 0.222;
      const rows = 15;
      const cols = 15;
      const edge = (u: number, v: number) => Math.max(Math.abs(u), Math.abs(v));
      s.grid(
        rows,
        cols,
        (r, c) => {
          const v = (r / (rows - 1)) * 2 - 1;
          const u = (c / (cols - 1)) * 2 - 1;
          const narrow = 1 - Math.max(0, v) ** 3 * 0.35;
          return [u * wide * narrow, -v * tall, 0.05 * (1 - u * u) - 0.02 * v * v];
        },
        false,
        (x, y, _z, out) => {
          const v = -y / tall;
          const narrow = 1 - Math.max(0, v) ** 3 * 0.35;
          const u = x / (wide * narrow);
          const faded = 0.88 + Math.sin(178*x+43*y)*Math.cos(201*y)*.07;
          out.set(edge(u, v) > 0.87 ? 0xc19954 : 0xeee0bd).multiplyScalar(faded);
        },
        STEEL,
        0,
        true,
      );
      // O sol do paladino acompanha o abaulamento do escudo.
      for (let j=0;j<16;j++) {
        const a=j*Math.PI/8;
        const ray=(r:number,t:number):Vec3=>{
          const x=r*Math.sin(t), y=.026+1.36*r*Math.cos(t);
          return [x,y,.061-.05*(x/wide)**2-.02*(y/tall)**2];
        };
        s.tube([ray(.044,a),ray(.081,a),ray(j % 2 ? .123 : .175,a)],
          [.015,.012,.001],0xc69b4a,GOLD,0,{segs:6,steps:1});
      }
      s.ball([0,.026,.065],[.071,.087,.028],0xb68a4a,GOLD);
      s.ball([0,.026,.081],[.056,.067,.024],0xd5b469,GOLD);
      for (const sign of [-1, 1]) {
        for (let i = -5; i <= 5; i++) {
          const v = i / 5.5;
          const u = sign * 0.944;
          s.ball([wide * (1 - Math.max(0, v) ** 3 * 0.35) * u, -v * tall, 0.05 * (1 - u * u) - 0.02 * v * v],
            0.008, C.iron, STEEL, 0, [0, 0, 0], true);
        }
        s.box([0, sign * 0.075, -0.01], [0.032, 0.018, 0.13], C.iron, STEEL);
      }
      s.cyl([0, 0, -0.069], 0.014, 0.16, C.grip, GRIP);
      break;
    }
    case "tome": {
      if(cls.id!=="arcanista") {
        const holy=cls.id==="sacerdote";
        const leather=holy ? 0x7c482a : 0x2d1c27;
        const trim=holy ? 0xdbac5e : 0x837459;
        s.box([.003,0,0],[.144,.204,.047],0xbd9b6a,CLOTH);
        s.cyl([-.073,0,0],.029,.222,leather,GRIP);
        for(const d of [-1,1]) {
          s.box([0,0,d*.026],[.162,.221,.009],leather,GRIP);
          s.box([.065*d,0,.031],[.002,.19,.002],trim,GOLD);
          s.box([0,.095*d,.031],[.129,.002,.002],trim,GOLD);
          for(const e of [-1,1]) {
            s.box([.064*d,.095*e,.031],[.029,.028,.005],trim,GOLD);
            s.ball([.064*d,.095*e,.035],.004,C.iron,STEEL);
            s.cyl([-.073,e*(.068+.015*d),0],.03,.006,trim,GOLD);
          }
        }
        if(holy) {
          for(let i=0;i<12;i++) {
            const a=i*Math.PI/6;
            s.box([.033*Math.sin(a),.033*Math.cos(a),.032],[.005,i%3?.018:.034,.005],trim,GOLD,0,[0,0,-a]);
          }
          s.ball([0,0,.034],[.018,.018,.006],trim,GOLD);
        } else {
          for(let i=0;i<3;i++) s.box([0,0,.032],[.006,.108,.005],trim,GOLD,0,[0,0,i*2.094]);
          s.ball([0,0,.036],[.016,.024,.009],0x52765b,GEM);
        }
        break;
      }
      for (const x of [-1, 1]) {
        s.box([x * 0.07, 0, 0], [0.135, 0.012, 0.19], o.second, GRIP, 0, [0, 0, x * 0.22]);
        for(const d of [-1,1]) {
          s.box([x*.07,-.007,.078*d],[.116,.003,.005],0xc69246,GOLD,0,[0,0,x*.22]);
          s.box([x*.07,-.008,0],[.005,.003,.08],0xc69246,GOLD,0,[0,d*.74,x*.22]);
        }
        s.box([x * 0.066, 0.017, 0], [0.12, 0.024, 0.17], 0xb79f79, CLOTH, 0, [0, 0, x * 0.22]);
        for (let i = 0; i < 4; i++) s.box([x * 0.066, 0.03, -0.05 + i * 0.032], [0.08, 0.003, 0.008], i === 1 ? hue : 0x5a4a3a, i === 1 ? GLOW : CLOTH, 0, [0, 0, x * 0.22]);
        for (const z of [-1, 1]) s.box([x * 0.13, 0.012, z * 0.086], [0.03, 0.018, 0.03], C.gold, GOLD, 0, [0, 0, x * 0.22]);
      }
      s.tube([[0, 0.012, 0.09], [0.01, -0.03, 0.14], [0, -0.09, 0.15]], [0.008, 0.008, 0.004], hue, CLOTH);
      break;
    }
    case "orb":
      globe(s, cls.id==="eletromante" ? 0x9565f0 : hue, 0, .066, 7);
      if (cls.id === "cronomante") {
        orbit(s,0,.081,.21,.0025,0xdfa65b,.66);
        orbit(s,0,.090,1.18,.002,0xf1c785);
      }
      break;
    case "skull":
      s.loft([[-.066,.033,.03,0,.025],[-.036,.042,.036,0,.021],[-.019,.055,.053,0,.013],
        [.003,.061,.061],[.032,.069,.070,0,-.003],[.069,.049,.052,0,-.009],[.085,.003,.004,0,-.009]],
        0xc6ad85,BONE,0,{segs:24,steps:4});
      for (const x of [-1,1]) {
        s.ball([.028*x,.008,.055],[.021,.019,.011],0x140f0b,CLOTH);
        s.ball([.028*x,.008,.065],.005,hue,GEM,0,[0,0,0],true);
        s.tube([[.008*x,.022,.063],[.033*x,.031,.054],[.053*x,.021,.033]],[.005,.009,.004],0xe2c7a3,BONE);
        s.ball([.043*x,-.019,.039],[.014,.013,.019],0xd9bf98,BONE);
        s.ball([.005*x,-.02,.064],[.005,.013,.005],0x211912,CLOTH,0,[0,0,.21*x]);
      }
      for(let j=-3;j<=3;j++) s.ball([j*.009,-.052,.061-.0011*j*j],[.004,.009,.005],0xe0c8a0,BONE,0,[0,0,0],true);
      break;
    case "net":
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        s.tube([[0, 0, 0], [Math.sin(a) * 0.06, -0.16, Math.cos(a) * 0.06], [Math.sin(a) * 0.1, -0.38, Math.cos(a) * 0.1]], [0.006, 0.005, 0.005], 0xb8a070, CLOTH, 0, { segs: 4 });
        s.ball([Math.sin(a) * 0.1, -0.39, Math.cos(a) * 0.1], 0.016, C.iron, DARK, 0, [0, 0, 0], true);
      }
      for(let i=0;i<7;i++) {
        const a=i*Math.PI*2/7;
        for(const d of [-1,1]){
          const rope:Vec3[]=[];
          for(let j=0;j<=8;j++) {
            const angle=a+d*(j%2)*Math.PI/7, r=.011+.011*j;
            rope.push([r*Math.sin(angle),-.047*j,r*Math.cos(angle)]);
          }
          s.tube(rope,[.0032],0x96704d,CLOTH,0,{segs:4,steps:1});
        }
        s.ball([.098*Math.sin(a),-.378,.098*Math.cos(a)],.012,0xd1a56c,GOLD);
      }
      break;
    default:
      break;
  }
  return s.build(false);
}
