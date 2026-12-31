import { Sculpt, type Ring, type Surf, type Vec3 } from "./sculpt";
import type { TravelActor } from "./travelers-view";

// Dois lotes por pessoa. A gola e a trança ficam no corpo para não girar
// através dos ombros quando o viajante olha na direção do jogador.
export const NECK = 1.49;
const tau = Math.PI * 2;
const fabric: Surf = [0.87, 0, 0, 4];
const hide: Surf = [0.68, 0, 0, 5];
const metal: Surf = [0.34, 0.58, 0, 6];
const hair: Surf = [0.76, 0, 0, 2];
const skin: Surf = [0.72, 0, 0, 0];
const gleam: Surf = [0.21, 0.08, 0.14, 0];
const glow: Surf = [0.2, 0.1, 1.6, 0];
const brass = 0xe2b464, bronze = 0xa67640, silver = 0xb2b7bd;
const strap = 0x503329, boot = 0x412c26, leather = 0x845437, linen = 0xe3cead;
const steel = 0x89929e, ink = 0x1f1820, indigo = 0x29426e;
const short = { steps: 1, segs: 14 };
const smooth = { steps: 2, segs: 20 };
const sides = [-1, 1];

type Identity = {
  height: number;
  shoulder: number;
  face: number;
  locks: number;
  iris: number;
  coat: number;
  masculine?: boolean;
  beard?: number;
};

const cast: Record<string, Identity> = {
  lia:   { height: 0.98, shoulder: 0.177, face: 0xe7a984, locks: 0x914127, iris: 0x6e824b, coat: 0x4d5b35 },
  nilo:  { height: 0.95, shoulder: 0.186, face: 0xbb825d, locks: 0xdcd6c7, iris: 0x617673, coat: 0x98512e, masculine: true, beard: 0.10 },
  rute:  { height: 0.93, shoulder: 0.198, face: 0xb8744f, locks: 0x352525, iris: 0x523229, coat: 0xa64c2c },
  iris:  { height: 0.99, shoulder: 0.177, face: 0xe1aa83, locks: 0x39221c, iris: 0x45726c, coat: 0x325956 },
  bento: { height: 1.05, shoulder: 0.233, face: 0xb97858, locks: 0x362627, iris: 0x5c3722, coat: 0xc1a184, masculine: true, beard: 0.056 },
  mara:  { height: 1.01, shoulder: 0.182, face: 0x9f5e3f, locks: 0x271a1c, iris: 0x4b2c24, coat: indigo },
  dario: { height: 1.07, shoulder: 0.219, face: 0xc18258, locks: 0x473332, iris: 0x594230, coat: 0x233974, masculine: true, beard: 0.035 },
  elsa:  { height: 0.95, shoulder: 0.172, face: 0xdba57f, locks: 0x716056, iris: 0x56452a, coat: 0x542f49 },
  joca:  { height: 1, shoulder: 0.192, face: 0xe8b18a, locks: 0x613425, iris: 0x568090, coat: indigo, masculine: true },
  ivo:   { height: 1.02, shoulder: 0.199, face: 0xcd8961, locks: 0x302322, iris: 0x477272, coat: 0x683238, masculine: true, beard: 0.009 },
  sira:  { height: 1.02, shoulder: 0.172, face: 0xeac3a4, locks: 0xe9dcc3, iris: 0x927549, coat: 0xd49d49 },
};

// Os novos habitantes vestem a cor da sua corporação no brasão ou na túnica.
// Um rosto por pessoa, com largura do corpo, estatura e barba independentes.
type Features = [height: number, shoulder: number, skin: number, hair: number, iris: number, beard?: number];
const features: Record<string, Features> = {
  dante: [1.08, .225, 0x9c613f, 0x38211d, 0x594027, .04],
  yara:  [1.06, .208, 0xdd986a, 0x8a4325, 0x604325],
  caio:  [1.05, .218, 0xc88a62, 0x624130, 0x7b6430, .07],
  talia: [1.04, .197, 0xfaaf8b, 0x261a12, 0x64765a],
  omar:  [1.07, .225, 0x975329, 0x241916, 0x42311d, .06],
  maia:  [1.03, .182, 0xb17856, 0x49271f, 0x493024],
  breno: [1.01, .214, 0xeeba95, 0x9e763f, 0x416276, .03],
  salma: [1.02, .194, 0x874b34, 0x2b1611, 0x412d1e],
  rui:   [1.06, .193, 0xd0936b, 0x4b2d25, 0x58431f, .013],
  agnes: [.995, .179, 0xb57151, 0x31221f, 0x473328],
  nero:  [1.03, .223, 0xe8ad82, 0x8d5832, 0x4b4d27, .07],
  bela:  [.967, .186, 0xf1b38b, 0x7d391f, 0x516b5f],
  saul:  [1.01, .201, 0xb47d59, 0x9a8c7f, 0x3a2d26, .085],
  nara:  [1.03, .196, 0xc78158, 0x2b1815, 0x76512a],
  gil:   [1.04, .208, 0xedb683, 0x8e5531, 0x548077, .026],
  levi:  [.998, .199, 0x965737, 0x291d18, 0x412822, 0],
  zelia: [1.02, .183, 0xefad81, 0x7a4223, 0x526330],
  cora:  [.957, .186, 0xc47a5b, 0x4b251b, 0x64421a],
  tomas: [1.03, .225, 0xd79b6f, 0x543422, 0x644230, .071],
  luzia: [.942, .175, 0x986244, 0x282022, 0x4e3520],
  noe:   [1.01, .188, 0xcc8963, 0xbcb2a7, 0x626b68, .035],
  dalva: [.978, .193, 0xf0b08c, 0x803624, 0x566942],
  dimas: [.964, .222, 0xab6a45, 0x312222, 0x382a1e, .027],
  elis:  [1.01, .174, 0xe8bd93, 0xb5773a, 0x659684],
  teo:   [.967, .199, 0xc08050, 0x2b1919, 0x3e2618, 0],
  elias: [.987, .199, 0xdd946d, 0x955132, 0x566039, .049],
  luan:  [1.04, .232, 0xd2936d, 0x3a221d, 0x59392a, .083],
  ines:  [.936, .179, 0xac7652, 0x311916, 0x462a20],
  filipe:[1.07, .228, 0x9f6040, 0x24201b, 0x372b1e, .022],
  ira:   [.975, .193, 0xe5b185, 0xa1998b, 0x577062],
  bina:  [.949, .182, 0x955b3b, 0x241719, 0x36271c],
  aline: [.985, .172, 0xe2976f, 0x812c15, 0x66472c],
  raoni: [1.02, .196, 0xb87a56, 0x27191a, 0x402e23, 0],
};
function identity(a: TravelActor): Identity {
  if (cast[a.id]) return cast[a.id];
  const f = features[a.id];
  if (!f) return { ...cast.joca, coat: a.color };
  const [height, shoulder, face, locks, iris, beard] = f;
  return { height, shoulder, face, locks, iris, beard, masculine: beard !== undefined, coat: a.color };
}
const royal = new Set(["dante", "yara", "caio", "talia", "omar", "maia"]);

// Pequenos volumes e filetes com poucos segmentos. A silhueta externa
// (capuz, rosto, manto) recebe mais amostras que as fivelas e rebites.
function oval(s: Sculpt, p: Vec3, r: Vec3 | number, c: number, m: Surf, tilt = 0) {
  s.ball(p, r, c, m, 0, [0, 0, tilt], true);
}
function cord(s: Sculpt, path: Vec3[], r: number | number[], c: number, m: Surf, segs = 6, steps = 2) {
  s.tube(path, typeof r === "number" ? [r] : r, c, m, 0, { segs, steps });
}
function strip(s: Sculpt, points: Vec3[], half: number, c: number, m: Surf, alongX = true) {
  s.grid(points.length, 2, (i, j) => {
    const [x, y, z] = points[i];
    const u = (j * 2 - 1) * half;
    return [x + (alongX ? u : 0), y + (alongX ? 0 : u), z];
  }, false, c, m, 0, true);
}
function hoop(s: Sculpt, p: Vec3, r: number, wire: number, c: number) {
  s.grid(18, 5, (i, j) => {
    const a = tau * i / 17, k = tau * j / 5;
    const radius = r + Math.cos(k) * wire;
    return [p[0] + Math.cos(a) * radius, p[1] + Math.sin(a) * radius, p[2] + Math.sin(k) * wire];
  }, true, c, metal);
}
function stud(s: Sculpt, p: Vec3, r: number, c = brass) {
  oval(s, p, [r, r, 0.55 * r], c, metal);
}

function portrait(h: Sculpt, id: string, who: Identity) {
  const { face, locks, masculine, iris, beard } = who;
  const jaw = id === "bento" ? 0.078 : masculine ? 0.067 : id === "rute" ? 0.065 : id === "mara" ? 0.061 : 0.053;
  const cheeks = id === "rute" || id === "bento" ? 0.092 : id === "sira" || id === "iris" ? 0.081 : 0.086;
  const chin = id === "iris" || id === "sira" ? 0.008 : id === "rute" || id === "joca" ? -0.004 : 0;
  const nose = id === "nilo" || id === "dario" ? 0.009 : id === "lia" ? -0.003 : 0;
  const mouth = masculine || id === "rute" ? 0.027 : id === "sira" ? 0.02 : 0.024;
  const lips = id === "mara" || id === "rute" ? 0x783630 : masculine ? 0x985643 : 0xb25f54;
  const brow = id === "sira" ? 0x916e52 : locks;
  const smile = ["rute", "iris", "lia", "nilo", "elsa"].includes(id) ? 0.0045 : 0.001;
  // Maçãs do rosto, mandíbula e órbitas compartilham a mesma superfície.
  h.loft([
    [1.482 - chin, 0.008, 0.011, 0, 0.045], [1.491 - chin, jaw * 0.57, 0.048, 0, 0.039],
    [1.521, jaw, 0.079, 0, 0.013], [1.558, (jaw + cheeks) * 0.52, 0.093, 0, 0.005],
    [1.581, cheeks, 0.099, 0, 0.001], [1.606, 0.086, 0.098, 0, -0.003],
    [1.63, 0.087, 0.106, 0, -0.003], [1.664, 0.086, 0.101, 0, -0.005],
    [1.702, 0.07, 0.084, 0, -0.009], [1.72, 0.037, 0.054, 0, -0.012], [1.725, 0.001, 0.001, 0, -0.012],
  ], (_x, y, z, col) => {
    const eye = Math.max(0, 1 - Math.abs(y - 1.606) * 44);
    const cheek = Math.max(0, 1 - Math.hypot(y - 1.573, Math.abs(_x) - 0.052) * 33);
    const shade = Math.max(0, Math.min(1, (y - 1.618) * 21));
    col.set(face).multiplyScalar((z > 0.062 ? 1 - eye * 0.28 : 0.85) * (y < 1.505 ? 0.8 : 1) * (1 - shade * 0.34));
    col.g *= 1 - cheek * 0.18;
    col.b *= 1 - cheek * 0.08;
  }, skin, 0, { steps: 2, segs: 32, square: 2.35 });
  h.loft([[1.552, 0.005, 0.007, 0, 0.1], [1.559, id === "mara" ? 0.019 : 0.015, 0.011, 0, 0.104 + nose * 0.5],
    [1.567, 0.012, 0.015, 0, 0.108 + nose], [1.593, 0.009, 0.012, 0, 0.096 + nose * 0.4],
    [1.618, 0.012, 0.008, 0, 0.093], [1.63, 0.019, 0.005, 0, 0.089]], face, skin, 0, { segs: 10, steps: 2 });
  for (const d of sides) {
    oval(h, [d * 0.081, 1.58, 0.003], [0.016, 0.033, 0.018], face, skin, -d * 0.16);
    oval(h, [d * 0.009, 1.558, 0.112 + nose * 0.5], [0.0035, 0.0017, 0.002], 0x61382c, skin);
    if (!masculine) stud(h, [d * 0.089, 1.55, 0.009], 0.005);
    const x = d * (id === "elsa" || id === "nilo" ? 0.033 : id === "joca" || id === "mara" ? 0.036 : 0.035);
    const eye = (u: number, y: number, dz = 0): Vec3 =>
      [x + d * u * 0.018, 1.601 + y + (id === "nilo" || id === "elsa" ? -0.001 : id === "sira" ? 0.003 : 0.0013) * u, 0.0945 - 0.006 * u - 0.002 * u * u + dz];
    // Pálpebras em arco, íris, pupila e reflexo da luz.
    h.grid(3, 9, (i, j) => {
      const u = j / 4 - 1;
      return eye(u, (1 - u * u) * (i - 1) * 0.0074, (i === 1 ? 0.004 : 0.001) * (1 - u * u));
    }, false, 0xd7c4af, skin, 0, true);
    oval(h, eye(0, 0, 0.004), [0.0067, 0.0064, 0.0038], iris, gleam);
    oval(h, eye(0, 0, 0.007), [0.0038, 0.0045, 0.002], ink, gleam);
    oval(h, eye(-d * 0.15, 0.0026, 0.009), 0.0016, 0xffffff, gleam);
    cord(h, [eye(-1, 0), eye(-0.5, 0.006), eye(0.28, 0.008, 0.001), eye(1.16, 0.001)], [0.0006, 0.0016, 0.0023, 0.0004], ink, skin, 5);
    cord(h, [eye(-1, 0), eye(-0.42, -0.006, 0.001), eye(0.36, -0.007, 0.001), eye(1, 0)], [0.0006, 0.0011, 0.0011, 0.0006], lips, skin, 5);
    cord(h, [eye(-1.14, smile > 0.003 ? 0.023 : 0.019, 0.002), eye(0.25, 0.024, 0.006), eye(1.5, 0.021, 0.006)], [0.003, masculine ? 0.006 : 0.004, 0.0007], brow, hair);
    if (id === "nilo" || id === "elsa") {
      cord(h, [eye(-0.74, -0.008), eye(0, -0.012, 0.003), eye(1.25, -0.01, 0.001)], [0.0003, 0.0014, 0.0003], lips, skin);
      cord(h, [[d * 0.016, 1.554, 0.102], [d * 0.029, 1.544, 0.093], [d * 0.037, 1.525, 0.087]], [0.0003, 0.0013, 0.0003], lips, skin);
    }
    if (id === "elsa") {
      hoop(h, [x, 1.599, 0.119], 0.028, 0.002, bronze);
      cord(h, [[x * 1.78, 1.606, 0.119], [d * 0.091, 1.607, 0.007]], 0.002, bronze, metal);
    }
    if (beard) {
      for (let i = 0; i < 6; i++) {
        const u = i / 5, w = d * (0.006 + 0.068 * u);
        cord(h, [[w, 1.521 + u * u * 0.058, 0.084 - 0.044 * u * u],
          [w * 0.96, 1.497 + 0.032 * u, 0.089 - 0.039 * u * u],
          [w * 0.55, 1.482 - beard * (1 - u * u), 0.08 + beard * 0.37 - u * 0.023]],
        [0.014, 0.017, 0.001], locks, hair);
      }
      cord(h, [[0, 1.546, 0.098], [d * 0.02, 1.539, 0.103], [d * 0.045, 1.509, 0.09]], [0.008, 0.011, 0.001], locks, hair);
    }
  }
  if (id === "elsa") cord(h, [[-0.008, 1.601, 0.12], [0, 1.608, 0.123], [0.008, 1.601, 0.12]], 0.002, bronze, metal);
  for (const a of [-1, 1, 0]) {
    cord(h, [[-mouth, 1.531 + smile, 0.091], [-0.011, 1.531 + 0.0035 * a, 0.097], [0.011, 1.531 + 0.0035 * a, 0.097],
      [mouth, 1.531 + smile, 0.091]], [0.0004, a ? 0.0037 : 0.001, a ? 0.0037 : 0.001, 0.0004], a ? lips : 0x47252a, skin);
  }
  // Touca de cabelo com implantação mais baixa na nuca do que na testa.
  h.grid(8, 24, (i, j) => {
    const a = tau * j / 24, u = i / 7;
    const polar = 0.008 + u * (1.84 - 0.7 * Math.cos(a));
    const r = Math.sin(polar) * (1 + 0.02 * Math.cos(10 * a + 4 * u));
    return [Math.sin(a) * 0.1 * r, 1.599 + Math.cos(polar) * 0.14, Math.cos(a) * 0.124 * r - 0.006];
  }, true, locks, hair);
  for (const d of sides) {
    for (let j = 0; j < 3; j++) {
      const a = 0.24 + j * 0.34;
      cord(h, [[d * 0.014, 1.726, 0.026], [d * Math.sin(a) * 0.074, 1.685, Math.cos(a) * 0.082],
        [d * 0.086, 1.643, 0.045 - j * 0.017], [d * 0.083, 1.561 - j * 0.019, 0.025 - j * 0.025]],
      [0.021, 0.026, 0.018, 0.001], locks, hair);
    }
  }
  if (id === "bento" || id === "nilo") {
    for (let j = 0; j < 14; j++) {
      const a = tau * j / 14;
      const forward = Math.max(0, Math.cos(a));
      oval(h, [0.088 * Math.sin(a), 1.655 + 0.046 * forward + 0.01 * Math.sin(a * 3), 0.093 * Math.cos(a)], [0.026, 0.032, 0.025], locks, hair, a);
    }
  }
  if (!masculine && id !== "lia") h.ball([0, 1.552, -0.102], [0.077, 0.063, 0.064], locks, hair);
}

function headwear(h: Sculpt, a: TravelActor, who: Identity) {
  const { id, kind } = a, { coat } = who;
  if (kind === "ranger") {
    // O capuz acompanha o rosto sem atravessar as bochechas.
    const hood = (i: number, j: number): Vec3 => {
      const t = i / 9, angle = (0.8 + 0.38 * Math.sin(t * Math.PI)) * Math.sin(Math.PI * Math.min(1, 0.4 + t * 0.62));
      const u = angle + (tau - 2 * angle) * j / 24;
      const r = Math.min(1, 0.006 + 1.65 * Math.sqrt(1 - t)) * (1 + 0.03 * Math.cos(6 * u));
      return [Math.sin(u) * r * 0.143, 1.394 + t * 0.409, Math.cos(u) * r * 0.178 + t * t * 0.048 - 0.025];
    };
    h.grid(10, 25, hood, false, coat, fabric, 0, true);
    for (const j of [0, 24]) cord(h, Array.from({ length: 10 }, (_, i) => hood(i, j)), 0.006, id === "lia" ? 0xb2985a : 0x884f42, hide);
  } else if (kind === "guard") {
    const cap = id === "dario";
    const crest = cap ? brass : coat;
    h.loft([[1.638, 0.117, 0.143], [1.691, 0.109, 0.128], [1.752, 0.081, 0.087], [1.78, 0.008, 0.008]], steel, metal, 0, smooth);
    h.loft([[1.636, 0.12, 0.147], [1.654, 0.119, 0.146]], brass, metal, 0, smooth);
    for (const d of sides) {
      h.loft([[1.496, 0.021, 0.034, d * 0.085, 0.022], [1.589, 0.016, 0.058, d * 0.102], [1.652, 0.019, 0.06, d * 0.094]], steel, metal, 0, short);
      stud(h, [d * 0.096, 1.619, 0.054], 0.009);
    }
    if (royal.has(id)) {
      // Viseira com fenda horizontal e proteção nasal da guarda de honra.
      h.loft([[1.502,.091,.103],[1.57,.118,.142],[1.605,.124,.154]], silver, metal, 0, smooth);
      h.loft([[1.604,.115,.139],[1.638,.12,.14]], ink, metal, 0, short);
      h.box([0,1.594,.152],[.022,.108,.014],brass,metal);
      h.loft([[1.703,.103,.126],[1.766,.073,.084],[1.811,.007,.011]], silver,metal,0,short);
      return;
    }
    for (let i = 0; i < 10; i++) {
      const t = i * 0.214;
      cord(h, [[0, 1.683 + Math.cos(t) * 0.068, 0.052 - Math.sin(t) * 0.157],
        [0, 1.697 + Math.cos(t) * (cap ? 0.249 : 0.199), 0.073 - Math.sin(t) * 0.27]],
      [0.014, 0.032, 0.034, 0.005], i % 2 && cap ? 0xc88938 : crest, fabric, 8, 4);
    }
    h.box([0, 1.671, 0.137], [0.031, 0.031, 0.009], brass, metal, 0, [0, 0, Math.PI / 4]);
  } else if (kind === "merchant") {
    h.loft([[1.642, 0.222, 0.218], [1.655, 0.214, 0.21], [1.697, 0.112, 0.133], [1.75, 0.109, 0.129], [1.781, 0.082, 0.1], [1.782, 0.002, 0.002]],
      (_x, y, _z, c) => c.set(y < 1.69 ? 0xd9ae6f : coat), fabric, 0, { segs: 26, steps: 2, both: true });
    h.loft([[1.696, 0.12, 0.139], [1.722, 0.118, 0.138]], bronze, hide, 0, smooth);
  } else if (id === "sira") {
    h.loft([[1.644, 0.111, 0.13], [1.681, 0.116, 0.135], [1.72, 0.105, 0.128], [1.79, 0.052, 0.066], [1.821, 0.002, 0.003]], coat, fabric, 0, smooth);
    for (const y of [1.644, 1.673]) h.cyl([0, y, 0], 0.12, 0.007, brass, metal, 0, [0, 0, 0], 1.22);
    h.box([0, 1.638, 0.146], [0.022, 0.022, 0.008], brass, metal, 0, [0, 0, Math.PI / 4]);
  } else if (kind === "scribe") {
    h.ball([-0.021, 1.711, 0], [0.158, 0.062, 0.145], coat, fabric, 0, [0, 0, 0.22]);
    h.cyl([0, 1.655, 0], 0.113, 0.036, coat, fabric, 0, [0, 0, 0], 1.19);
  } else if (kind === "keeper") {
    h.loft([[1.653, 0.114, 0.131], [1.697, 0.126, 0.138], [1.752, 0.092, 0.096], [1.8, 0.064, 0.053, 0, -0.046], [1.784, 0.006, 0.006, 0, -0.141]],
      coat, fabric, 0, smooth);
    h.cyl([0, 1.672, 0], 0.129, 0.043, 0x763b28, fabric, 0, [0, 0, 0], 1.15);
  } else {
    h.cyl([0, 1.643, 0], 0.122, 0.041, 0x773722, fabric, 0, [0, 0, 0], 1.24);
    for (const d of sides) cord(h, [[0, 1.64, -0.131], [d * 0.028, 1.557, -0.129], [d * 0.057, 1.369, -0.154]], [0.018, 0.022, 0.009], 0x773722, fabric);
  }
}

export type Strides = [Sculpt, Sculpt];
function legs(body: Sculpt, armor: boolean, long: boolean, wide: number, step: number, strides?: Strides) {
  for (const d of sides) {
    const b = strides ? strides[d < 0 ? 0 : 1] : body;
    const x = d * wide;
    const stride = d * step;
    const shoe: Ring[] = [[0.002, 0.002, 0.002, x], [0.005, 0.067, 0.131, x, 0.055],
      [0.033, 0.069, 0.133, x, 0.055], [0.068, 0.067, 0.124, x, 0.051], [0.104, 0.061, 0.083, x, 0.014],
      [0.142, 0.055, 0.061, x], [0.245, 0.064, 0.073, x], [0.34, 0.079, 0.085, x, -0.008], [0.425, 0.073, 0.08, x]];
    if (armor) shoe.splice(6, 3, [0.21, 0.051, 0.052, x]);
    for (const ring of shoe) {
      const toe = ring[4] ?? 0;
      ring[3] = x + d * toe * 0.44;
      ring[4] = toe + stride * Math.min(1, (0.485 - ring[0]) / 0.3);
    }
    b.loft(shoe, (_a, y, _z, c) => c.set(y < 0.035 ? 0x241919 : boot), hide, 0, { ...short, square: 2.56 });
    if (long) continue;
    b.loft([[0.395, 0.061, 0.063, x, stride * 0.3], [0.473, 0.074, 0.078, x, 0.016],
      [0.543, 0.081, 0.086, x * 0.98], [0.773, 0.104, 0.107, d * 0.096], [0.918, 0.096, 0.117, d * 0.083]],
    0x443534, fabric, 0, { ...short, bump: (y, a) => 0.003 * Math.sin(y * 86 + 2 * a) });
    for (const [y, r] of [[0.142, 0.064], [0.389, 0.083]]) {
      const z = stride * Math.min(1, (0.485 - y) / 0.3);
      b.cyl([x, y, z], r * 1.07, 0.032, strap, hide, 0, [0, 0, 0], 1.13);
      b.cyl([x, y + 0.015, z], r * 1.09, 0.006, bronze, metal, 0, [0, 0, 0], 1.14);
      stud(b, [x, y, z + r * 1.19], 0.009);
    }
    if (armor) {
      b.loft([[0.122, 0.066, 0.072, x, stride], [0.324, 0.084, 0.091, x, 0.545 * stride], [0.427, 0.082, 0.099, x, 0.186 * stride]], steel, metal, 0, short);
      oval(b, [x, 0.464, 0.069], [0.083, 0.09, 0.047], bronze, metal);
      oval(b, [x, 0.467, 0.074], [0.077, 0.086, 0.052], silver, metal);
    }
  }
}

function dress(b: Sculpt, a: TravelActor, who: Identity, strides?: Strides) {
  const { shoulder: w, coat, face } = who;
  const { kind, id } = a;
  const armor = kind === "guard", sage = id === "sira" || id === "elsa";
  const long = sage || (kind === "merchant" && !who.masculine) || kind === "keeper";
  const apron = id === "rute" || id === "cora" || id === "dalva" || kind === "smith";
  const waist = w * 0.77, depth = id === "bento" ? 0.143 : 0.122;
  const torso = armor ? steel : kind === "ranger" ? leather : coat;
  const hem = sage ? 0.07 : kind === "merchant" && long ? 0.184 : kind === "keeper" ? 0.262 : armor ? 0.553 : 0.718;
  const edge = long ? 0.315 : 0.234;
  legs(b, armor, long, Math.min(w * 0.645, 0.137), strides ? 0 : id === "lia" || id === "joca" ? -0.061 : armor ? 0.043 : long ? 0.022 : 0.055, strides);
  b.loft([[1.361, 0.081, 0.078], [1.462, 0.056, 0.061], [1.553, 0.054, 0.056]], face, skin, 0, short);
  b.loft([[0.875, 0.184, 0.133], [1.019, waist, depth], [1.144, waist * 1.045, 0.126], [1.298, w, 0.144, 0, 0.012],
    [1.365, w, 0.126], [1.408, w * 0.97, 0.099], [1.45, 0.068, 0.074]], torso, armor ? metal : fabric, 0, smooth);
  b.loft([[1.402, 0.13, 0.112], [1.445, 0.091, 0.084], [1.475, 0.082, 0.083]],
    armor ? indigo : sage ? linen : strap, fabric, 0, smooth);
  if (armor) {
    // Friso do peitoral, com rebites e fivelas nas correias de ombro.
    for (const d of sides) {
      cord(b, [[d * 0.116, 1.414, 0.098], [d * 0.064, 1.381, 0.128], [0, 1.366, 0.14]], 0.005, brass, metal);
      cord(b, [[d * 0.122, 1.138, 0.075], [d * 0.069, 1.116, 0.119], [0, 1.101, 0.13]], 0.005, bronze, metal);
      strip(b, [[d * 0.126, 1.311, 0.129], [d * 0.165, 1.39, 0.112], [d * 0.143, 1.439, 0], [d * 0.124, 1.338, -0.122],
        [d * 0.104, 1.246, -0.132], [d * 0.074, 1.036, -0.132]], 0.019, strap, hide);
      stud(b, [d * 0.131, 1.324, 0.137], 0.011);
    }
  }
  // A barra acompanha os vincos da saia. As faixas seguem os mesmos
  // ângulos do tecido para evitar flutuação em torno do quadril.
  const drape = (u: number, angle: number, add = 0): Vec3 => {
    const k = Math.min(1, (1 - u) * (long ? 5.7 : 2));
    const fold = Math.sin(angle * 12 + u * 1.83);
    const width = waist * (1 - k) + k * (0.193 + (edge - 0.193) * (1 - u)) + 0.005 - (armor ? 0.018 * u : 0);
    const r = width + add + k * (long ? 0.014 : 0.003) * fold;
    return [Math.sin(angle) * r, hem + (1.024 - hem) * u + (1 - u) * (0.006 * fold - 0.023 * Math.cos(angle * 2)),
      Math.cos(angle) * (r * (long ? 0.81 : 0.79) + u * (depth - waist * 0.79 + 0.004))];
  };
  const under = sage ? linen : kind === "ranger" ? torso : id === "bento" ? 0x43352f : coat;
  b.grid(8, 48, (i, j) => drape(i / 7, tau * j / 48), true, (x, y, z, c) => {
    const t = (y - hem) / (1.024 - hem), angle = Math.atan2(x, z / 0.81);
    const fold = Math.sin(angle * 12 + t * 1.83);
    c.set(under).multiplyScalar(0.85 + fold * (long ? 0.21 : 0.08) - Math.max(0, t - 0.72));
  }, fabric);
  const band = (start: number, arc: number, bottom: number, col: number, m: Surf) => {
    const segments = Math.max(10, Math.ceil(arc * 8));
    const p = (i: number, j: number) => drape(bottom + (1 - bottom) * i / 7, start + arc * j / segments, 0.014);
    b.grid(8, segments + 1, p, false, (x, y, z, c) => {
      const t = (y - hem) / (1.024 - hem);
      const fold = Math.sin(Math.atan2(x, z / 0.81) * 12 + t * 1.83);
      c.set(col).multiplyScalar(0.85 + fold * (long ? 0.24 : 0.08) - Math.max(0, t - 0.75));
    }, m, 0, true);
    if (sage || armor || id === "lia") {
      for (const j of [0, segments]) cord(b, Array.from({ length: 8 }, (_, i) => p(i, j)), 0.004, brass, hide, 4, 1);
      cord(b, Array.from({ length: segments + 1 }, (_, j) => p(0, j)), 0.005, brass, hide, 4, 1);
    }
  };
  if (sage || armor) band(0.3, tau - 0.6, 0.099, coat, fabric);
  if (id === "lia") band(0.19, tau - 0.38, 0.12, coat, fabric);
  if (apron) {
    band(-0.97, 1.94, kind === "smith" ? -0.62 : 0.15, kind === "smith" ? strap : linen, kind === "smith" ? hide : fabric);
    const top = kind === "smith" ? strap : linen;
    b.grid(5, 14, (i, j) => {
      const q = j / 6.5 - 1, t = i / 4;
      return [q * (waist + 0.012 - 0.04 * t), 1.033 + 0.276 * t, 0.139 + 0.026 * t - 0.034 * q * q];
    }, false, top, kind === "smith" ? hide : fabric, 0, true);
  }
  if (armor) {
    for (let i = 0; i < 3; i++) {
      const y = 0.789 + i * 0.076, x = 0.259 - i * 0.013;
      b.loft([[y, x, 0.218 - 0.012 * i], [y + 0.086, x - 0.018, 0.191 - 0.011 * i]],
        steel, metal, 0, { ...smooth, open: 0.534, both: true });
      b.loft([[y, x + 0.001, 0.22 - 0.012 * i], [y + 0.008, x, 0.218 - 0.012 * i]], brass, metal, 0, { ...short, open: 0.534 });
    }
    for (const d of sides) b.box([d * 0.12, 0.695, 0.175], [0.049, 0.049, 0.009], brass, metal, 0, [0, d * 0.43, 0.785]);
  }
  b.loft([[0.979, armor ? 0.233 : waist + 0.051, armor ? 0.194 : depth + 0.041], [1.005, armor ? 0.224 : waist + 0.037, armor ? 0.187 : depth + 0.031], [1.053, waist + 0.026, depth + 0.028]],
    id === "sira" || id === "rute" ? linen : strap, hide, 0, smooth);
  b.box([0, 1.016, armor ? 0.192 : depth + 0.038], [0.089, 0.072, 0.02], brass, metal);
  b.box([0, 1.016, armor ? 0.201 : depth + 0.047], [0.068, 0.053, 0.011], strap, hide);
  stud(b, [0.018, 1.014, armor ? 0.207 : depth + 0.053], 0.008);
  if (sage) for (const d of sides) {
    const seam: Vec3[] = [[d * 0.047, 1.051, 0.143], [d * 0.062, 1.182, 0.14], [d * 0.074, 1.284, 0.153], [d * 0.071, 1.411, 0.101], [d * 0.049, 1.47, 0.071]];
    strip(b, seam, 0.023, linen, fabric);
    cord(b, seam, 0.005, bronze, hide);
  }
}

type Pose = [Vec3, Vec3];
const hands: Record<string, Pose> = {
  lia: [[-0.346, 1.054, 0.305], [0.262, 1.196, 0.296]],
  ivo: [[-0.276, 0.83, 0.112], [0.337, 1.053, 0.269]],
  nilo: [[-0.317, 1.138, 0.306], [0.302, 0.834, 0.138]],
  sira: [[-0.333, 1.191, 0.284], [0.337, 0.857, 0.115]],
  bento: [[-0.303, 1.105, 0.296], [0.332, 0.843, 0.134]],
  elsa: [[-0.211, 1.225, 0.33], [0.151, 1.056, 0.294]],
  rute: [[-0.122, 1.085, 0.321], [0.132, 1.077, 0.321]],
  iris: [[-0.077, 1.177, 0.322], [0.094, 1.163, 0.324]],
};
const guardPose: Pose = [[-0.319, 1.104, 0.306], [0.316, 1.021, 0.257]];

function arms(b: Sculpt, a: TravelActor, who: Identity, grip: Pose) {
  const { kind, id } = a;
  const armor = kind === "guard", smith = kind === "smith";
  const glove = armor || kind === "ranger";
  const rolled = smith || kind === "merchant";
  const sleeve = kind === "ranger" ? 0x78543c : id === "sira" ? linen : who.coat;
  const r = smith ? 0.094 : 0.073;
  for (const d of sides) {
    const s = who.shoulder * d;
    const p: Vec3 = [s * 0.94, 1.361, -0.001];
    const [x, y, z] = grip[d < 0 ? 0 : 1];
    const rest = y < 0.92;
    const elbow: Vec3 = [s + d * (rest ? 0.097 : 0.073), 1.084 + (rest ? -0.017 : 0), z * 0.24];
    const wrist: Vec3 = [x + (elbow[0] - x) * 0.18, y + (elbow[1] - y) * 0.18, z + (elbow[2] - z) * 0.19];
    cord(b, [p, [s + d * 0.033, 1.264, 0], elbow], [r * 0.84, r * 1.19, r, r * 0.97, r * 0.82], sleeve, fabric, 12, 4);
    b.ball(p, [r * 1.12, r * 0.82, r * 1.16], sleeve, fabric);
    oval(b, elbow, [r * 0.90, r * 0.90, r * 0.90], rolled ? who.face : sleeve, rolled ? skin : fabric);
    cord(b, [elbow, wrist], [r * 0.84, r * 0.96, r * 0.72, r * 0.48], rolled ? who.face : glove ? (armor ? steel : strap) : sleeve, rolled ? skin : armor ? metal : glove ? hide : fabric, 12, 6);
    if (rolled) {
      const [ex, ey, ez] = elbow;
      b.loft([[ey - 0.005, r * 0.96, r * 0.97, ex, ez], [ey + 0.008, r * 1.14, r * 1.13, ex, ez],
        [ey + 0.038, r * 1.11, r * 1.13, ex - d * 0.007, ez * 0.84], [ey + 0.079, r * 1.18, r * 1.19, ex - d * 0.016, ez * 0.67],
        [ey + 0.082, r * 1.03, r, ex - d * 0.015, ez * 0.66]], linen, fabric, 0, short);
    } else {
      for (const q of [0.18, 0.89]) {
        const along = (t: number): Vec3 => [elbow[0] + (wrist[0] - elbow[0]) * t, elbow[1] + (wrist[1] - elbow[1]) * t, elbow[2] + (wrist[2] - elbow[2]) * t];
        const rad = (q > 0.5 ? 0.63 : 1) * r;
        cord(b, [along(q - 0.055), along(q + 0.055)], [rad * 0.92, rad, rad, rad * 0.9], armor || kind === "scribe" || id === "sira" ? brass : leather, armor ? metal : hide, 10, 3);
      }
    }
    if (id === "sira" || id === "elsa") {
      // Punhos de tecido pendentes sob o antebraço.
      b.grid(6, 12, (i, j) => {
        const t = i / 5, k = tau * j / 12;
        const depth = 0.066 + t * 0.116;
        return [elbow[0] + (wrist[0] - elbow[0]) * t + Math.cos(k) * depth * 0.52,
          elbow[1] + (wrist[1] - elbow[1]) * t + Math.sin(k) * depth - t * 0.121, elbow[2] + (wrist[2] - elbow[2]) * t];
      }, true, sleeve, fabric, 0, true);
    }
    const hand = glove ? boot : who.face, surf = glove ? hide : skin;
    oval(b, wrist, 0.038, hand, surf);
    oval(b, [x + d * 0.008, y + (rest ? 0.026 : 0), z - 0.011], [0.044, 0.054, 0.039], hand, surf);
    for (let i = 0; i < 4; i++) {
      const f = (i - 1.5) * 0.021;
      if (rest && !smith) {
        cord(b, [[x, y, z + f], [x - d * 0.006, y - 0.043, z + f], [x - d * 0.014, y - 0.066 + 0.014 * Math.abs(i - 1), z + f]],
          [0.012, 0.01, 0.003], hand, surf);
      } else {
        cord(b, [[x + d * 0.032, y + f, z], [x + d * 0.016, y + f, z + 0.035], [x - d * 0.024, y + f, z + 0.028]],
          [0.014, 0.012, 0.007], hand, surf);
      }
    }
    oval(b, [x - d * 0.03, y + 0.021, z + 0.009], [0.016, 0.031, 0.02], hand, surf, -0.63 * d);
    if (armor) {
      for (let i = 0; i < 3; i++) {
        const x = s + d * (0.056 - i * 0.021), y = 1.247 + i * 0.061;
        const r = 0.107 + i * 0.004;
        b.loft([[y, r, 0.128, x], [y + 0.047, r * 0.9, 0.119, x], [y + 0.088, 0.055, 0.075, x - d * 0.025], [y + 0.096, 0.004, 0.01, x - d * 0.032]], steel, metal, 0, short);
        b.loft([[y, r, 0.13, x], [y + 0.009, r, 0.13, x]], brass, metal, 0, short);
        stud(b, [x, y + 0.023, 0.126], 0.006);
      }
    }
  }
}

// Escudo ogival azul, com uma estrela de quatro pontas em alto-relevo.
function royalShield(b: Sculpt, simple: boolean) {
  const [x,y,z] = guardPose[1];
  for (const inset of [0, .027]) {
    b.grid(5,5,(i,j) => {
      const u = j/2 - 1, w = [.018,.165,.248,.251,.239][i];
      return [x + w*u*(1-4*inset),y + [-.563,-.394,-.184,.249,.401][i]*(1-2.7*inset) - (i===4 ? .045*Math.abs(u) : 0), z+.144+inset*.4-.059*u*u*w/.25];
    },false,inset ? 0x13347e : brass, inset ? hide : metal,0,true);
  }
  const star = [[0,.242],[.047,.063],[.153,0],[.047,-.063],[0,-.242],[-.047,-.063],[-.153,0],[-.047,.063],[0,.242]];
  b.grid(2,star.length,(i,j) => [x+star[j][0]*i,y+star[j][1]*i,z+.194-.038*i],false,0xffc949,metal,0,true);
  if (!simple) for (const d of sides) for (let i=-1;i<=2;i++) stud(b,[x+d*.231,y+i*.127,z+.096],.009);
  // As pregas da capa terminam atrás das botas.
  b.grid(5,simple ? 7 : 25,(i,j) => {
    const t = i/4, u = 2*j/(simple ? 6 : 24)-1;
    return [u*(.225+.149*t),1.417-t*1.296+.038*u*u,-.144-.178*t+.047*u*u+.027*Math.cos(u*14)];
  },false,0x173984,fabric,0,true);
}

function guards(b: Sculpt, id: string, coat: number, propsOnly = false) {
  const [x, , z] = guardPose[0];
  b.cyl([x, 1.006, z], 0.019, 2.005, boot, hide);
  for (const y of [0.056, 0.97, 1.201, 1.92, 1.96]) b.cyl([x, y, z], 0.024, 0.023, brass, metal);
  b.loft([[1.951, 0.019, 0.013, x, z], [2.019, 0.052, 0.019, x, z], [2.223, 0.001, 0.001, x, z]], silver, metal, 0, { segs: 4, steps: 1 });
  cord(b, [[x, 1.965, z + 0.017], [x, 2.19, z + 0.005]], [0.005, 0.001], brass, metal);
  if (royal.has(id)) {
    royalShield(b, false);
    b.box([0,1.24,.156],[.168,.284,.023],coat,fabric);
    b.box([0,1.269,.174],[.081,.081,.012],brass,metal,0,[0,0,Math.PI/4]);
    return;
  }
  const [u, v, w] = guardPose[1];
  // Escudo curvo, guarnição contínua e umbos em relevo.
  for (const [size, dz, col] of [[1, 0.071, brass], [0.973, 0.075, steel], [0.881, 0.082, coat]]) {
    b.grid(7, 13, (i, j) => {
      const q = (j / 6 - 1) * size, t = (i / 3 - 1) * size;
      return [u + 0.191 * q, v + t * (0.347 - 0.019 * q ** 6), w + dz - q * q * 0.045];
    }, false, col, size < 0.9 ? hide : metal, 0, true);
  }
  for (const d of sides) for (let i = -2; i <= 2; i++) stud(b, [u + d * 0.176, v + 0.144 * i, w + 0.038], 0.007);
  b.loft([[v - 0.188, 0.001, 0.001, u, w + 0.087], [v, 0.092, 0.048, u, w + 0.083], [v + 0.188, 0.001, 0.001, u, w + 0.087]],
    brass, metal, 0, { steps: 1, segs: 4 });
  if (id === "dario" && !propsOnly) {
    for (const d of sides) stud(b, [d * 0.162, 1.39, 0.119], 0.034);
    b.grid(12, 26, (i, j) => {
      const t = i / 11, x = (j / 25 - 0.5) * 2;
      return [x * (0.213 + 0.11 * t), 1.425 - t * (0.912 + Math.cos(x * 2) * 0.071) - (1 - x * x) * 0.05,
        -0.17 - 0.13 * t + 0.083 * x * x + Math.cos(x * 15) * (0.016 + 0.019 * t)];
    }, false, coat, fabric, 0, true);
    b.box([0, 1.275, 0.163], [0.062, 0.062, 0.012], brass, metal, 0, [0, 0, 0.785]);
  } else if (id === "joca") {
    hoop(b, [-0.102, 0.967, 0.174], 0.047, 0.006, brass);
    for (let j = -1; j <= 1; j++) {
      const k = -0.102 + 0.034 * j;
      hoop(b, [k, 0.932, 0.185], 0.017, 0.004, brass);
      b.cyl([k, 0.868, 0.186], 0.006, 0.11, brass, metal);
      b.box([k + 0.009, 0.822, 0.188], [0.019, 0.019, 0.008], brass, metal);
    }
  }
}

function mantle(b: Sculpt, color: number, leaf: boolean) {
  const edge = (u: number, t: number): Vec3 => {
    const a = (t - 0.5) * tau;
    const r = 0.108 + 0.242 * Math.sin(u * 1.83) + 0.006 * Math.cos(10 * a);
    return [Math.sin(a) * r, 1.482 - u * (0.293 - Math.cos(a) * 0.079 - (leaf ? Math.cos(18 * a) * 0.018 : 0)), Math.cos(a) * (0.103 + u * 0.088)];
  };
  b.grid(8, 72, (i, j) => edge(i / 7, j / 72), true, color, fabric, 0, true);
  cord(b, Array.from({ length: 73 }, (_, i) => edge(1, i / 72)), 0.005, bronze, hide, 4, 1);
  for (const d of sides) strip(b, [[d * 0.051, 1.398, 0.142], [d * 0.151, 1.411, 0.109], [d * 0.219, 1.404, 0.043], [d * 0.167, 1.405, -0.122]], 0.025, strap, hide, false);
  for (const d of sides) stud(b, [d * 0.054, 1.395, 0.148], 0.019);
  b.box([0, 1.396, 0.147], [0.11, 0.014, 0.009], brass, metal);
}

function pouch(b: Sculpt, d: number) {
  const x = d * 0.196;
  b.loft([[0.789, 0.012, 0.013, x, 0.105], [0.812, 0.075, 0.06, x, 0.105], [0.914, 0.074, 0.063, x, 0.105], [0.993, 0.05, 0.015, x, 0.101]], leather, hide, 0, { ...short, square: 3.1 });
  b.box([x, 0.922, 0.163], [0.131, 0.088, 0.024], strap, hide);
  stud(b, [x, 0.886, 0.181], 0.012);
}

function rangers(b: Sculpt, id: string, pose: Pose, coat: number, propsOnly = false) {
  const lia = id === "lia";
  if (!propsOnly) mantle(b, coat, lia);
  if (!propsOnly) pouch(b, lia ? 1 : -1);
  const [x, y, z] = pose[lia ? 0 : 1], d = lia ? -1 : 1;
  const curve: Vec3[] = [[x + d * 0.036, y - 0.596, z - 0.202], [x + d * 0.063, y - 0.475, z - 0.105], [x + d * 0.03, y - 0.239, z + 0.015], [x, y, z],
    [x + d * 0.03, y + 0.239, z + 0.015], [x + d * 0.063, y + 0.475, z - 0.105], [x + d * 0.036, y + 0.596, z - 0.202]];
  cord(b, curve, [0.006, 0.013, 0.022, 0.018, 0.022, 0.013, 0.006], leather, hide, 7, 5);
  cord(b, [curve[0], curve[6]], 0.002, linen, fabric);
  for (const side of sides) b.cyl([x, y + side * 0.085, z + 0.015], 0.024, 0.019, bronze, metal);
  // A costura do modelo de Lia já traz a correia cruzando o tórax.
  const side = propsOnly && lia ? 1 : d;
  cord(b, [[0.124 * side, 1.03, -0.192], [-0.179 * side, 1.412, -0.213]], [0.047, 0.066], strap, hide, 12);
  for (let j = 0; j < 5; j++) {
    const q = -0.21 * side + 0.019 * (j - 2), v = 1.607 + Math.sin(j * 4) * 0.035;
    cord(b, [[-0.088 * side, 1.24, -0.204], [q, v, -0.231]], 0.006, leather, hide, 5);
    oval(b, [q, v - 0.025, -0.23], [0.012, 0.046, 0.014], linen, fabric, 0.56 * side);
  }
  if (!propsOnly) {
    strip(b, [[0.139 * d, 1.037, 0.106], [0.055 * d, 1.134, 0.138], [-0.105 * d, 1.288, 0.163], [-0.167 * d, 1.402, 0.103]], 0.027, strap, hide);
    for (const u of [1.115, 1.163, 1.211]) stud(b, [0.007, u, 0.145], 0.006);
  }
  if (lia) {
    if (!propsOnly) {
      for (let i = 0; i < 9; i++) oval(b, [-0.098 + 0.014 * (i % 2), 1.521 - i * 0.047, 0.104 + Math.sin(i * 0.308) * 0.084], [0.029, 0.041, 0.029], 0x8f3d1f, hair, i % 2 ? 0.58 : -0.58);
      b.cyl([-0.096, 1.112, 0.16], 0.027, 0.023, brass, metal);
    }
    b.box([0.272, 1.273, 0.29], [0.166, 0.116, 0.019], linen, fabric, 0, [0, 0, 0.31]);
    cord(b, [[0.183, 1.301, 0.301], [0.276, 1.272, 0.301], [0.327, 1.345, 0.301]], 0.002, bronze, hide, 4, 1);
    stud(b, [0.276, 1.272, 0.306], 0.023, 0x87231b);
    stud(b, [0.276, 1.272, 0.319], 0.009);
  }
}

function keepers(b: Sculpt, id: string, [grip]: Pose, coat: number, propsOnly = false) {
  const [x, , z] = grip;
  const sira = id === "sira";
  b.cyl([x, 0.88, z], 0.02, 1.748, leather, hide);
  for (const y of [0.043, 0.668, 1.033, 1.316, 1.719]) b.cyl([x, y, z], 0.024, 0.051, brass, metal);
  hoop(b, [x, 1.836, z], 0.113, 0.012, brass);
  if (sira) {
    b.loft([[1.734, 0.001, 0.001, x, z], [1.836, 0.049, 0.049, x, z], [1.938, 0.001, 0.001, x, z]], 0xffbc37, glow, 0, { segs: 5, steps: 1 });
    if (!propsOnly) for (const d of sides) for (let i = 0; i < 3; i++) {
      const k = d * (0.084 + i * 0.009);
      cord(b, [[k * 0.79, 1.664, 0.049], [k, 1.59, 0.059], [k, 1.423, 0.1], [k * 0.87, 1.301, 0.153], [k * 0.67, 1.194, 0.141]], [0.011, 0.018, 0.017, 0.002], 0xede2c6, hair);
    }
    stud(b, [0, 1.015, 0.169], 0.031, brass);
  } else {
    if (!propsOnly) mantle(b, coat, false);
    pouch(b, -1);
    for (let i = 0; i < 3; i++) cord(b, [[x, 1.767, z], [x + (i - 1) * 0.021, 1.815, z], [x + 0.018 * i, 1.899 - i * 0.013, z]],
      [0.003, 0.025, 0.001], i ? 0xed5c12 : 0xffbd40, glow, 7, 4);
    for (const y of [1.089, 1.189, 1.296]) {
      b.box([0, y, 0.164], [0.102, 0.012, 0.015], linen, fabric);
      stud(b, [0.051, y, 0.168], 0.012);
    }
    hoop(b, [0.153, 0.95, 0.139], 0.048, 0.006, bronze);
    b.cyl([0.153, 0.83, 0.139], 0.045, 0.123, 0xff8e1a, glow);
    for (const y of [0.768, 0.893]) b.cyl([0.153, y, 0.139], 0.061, 0.026, bronze, metal);
    for (const d of sides) b.cyl([0.153 + d * 0.041, 0.831, 0.155], 0.006, 0.125, bronze, metal);
  }
}

function marketBasket(b: Sculpt, id: string) {
  b.loft([[1,.102,.066,0,.239],[1.164,.193,.109,0,.239],[1.168,.003,.003,0,.239]],leather,hide,0,short);
  for (let i = 0; i < 4; i++) {
    const y = 1.04 + i*.041, w = .131 + i*.022;
    b.loft([[y,w,.086+i*.009,0,.239],[y+.012,w+.007,.089+i*.009,0,.239]],0xc38c55,hide,0,short);
  }
  if (id === "dalva") {
    b.cyl([0,1.183,.239],.119,.047,0xd58838,fabric,0,[0,0,0],.76);
    for (let i=-2;i<=2;i++) b.box([i*.039,1.207,.239],[.012,.007,.157-i*i*.009],0xf3c879,fabric);
  } else if (id === "cora") {
    for (let i=-1;i<=1;i++) for (const d of sides) {
      const x = .091*i + d*.008, y = 1.193 - .019*Math.abs(i), z = .236 + d*.039;
      oval(b,[x,y,z],.052,i*d<0 ? 0xd96e27 : 0xb42921,gleam);
      oval(b,[x+.014,y+.049,z],[.026,.01,.018],0x536633,fabric,.42);
    }
  } else {
    for (let i=-4;i<=4;i++) {
      const x = i*.036, y = 1.307 - .028*Math.abs(i);
      cord(b,[[x*.6,1.16,.238],[x,y,.238]],.006,0x907036,fabric,4,1);
      oval(b,[x,y,.238],[.023,.076,.019],id === "bina" ? 0xedbf5b : 0x759335,fabric,-i*.18);
    }
  }
}

function merchants(b: Sculpt, id: string, propsOnly = false) {
  const rute = id === "rute";
  if (!propsOnly) {
    pouch(b, -1);
    b.loft([[0.872, 0.148, 0.033, 0, -0.187], [0.936, 0.191, 0.118, 0, -0.216], [1.291, 0.193, 0.125, 0, -0.213],
      [1.339, 0.111, 0.024, 0, -0.211]], strap, hide, 0, { ...short, square: 3.9 });
    b.box([0, 1.204, -0.328], [0.369, 0.214, 0.053], leather, hide);
    b.box([0, 1.167, -0.356], [0.047, 0.193, 0.017], strap, hide);
    b.box([0, 1.103, -0.367], [0.062, 0.048, 0.013], brass, metal);
    b.box([0, 1.104, -0.371], [0.046, 0.033, 0.015], strap, hide);
    for (const d of sides) stud(b, [d * 0.149, 1.124, -0.36], 0.008);
    b.cyl([0, 1.385, -0.226], 0.079, 0.438, linen, fabric, 0, [0, 0, 1.571]);
    for (const d of sides) {
      const x = 0.126 * d;
      b.cyl([x, 1.385, -0.226], 0.083, 0.029, strap, hide, 0, [0, 0, 1.571]);
      strip(b, [[x, 1.061, 0.105], [x, 1.277, 0.13], [x, 1.407, 0.084], [x, 1.432, 0], [x, 1.36, -0.144]], 0.023, strap, hide);
      stud(b, [x, 1.306, 0.132], 0.012);
    }
  }
  if (rute) {
    b.loft([[1.021, 0.064, 0.065, 0, 0.231], [1.096, 0.168, 0.104, 0, 0.241], [1.15, 0.186, 0.113, 0, 0.233]], linen, fabric, 0, smooth);
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.094;
      b.ball([x, 1.217 - Math.abs(i) * 0.046, 0.241], [0.079, 0.161, 0.074], 0xd5853e, fabric, 0, [0, 0, -0.31]);
      for (let j = -1; j <= 1; j++) oval(b, [x + j * 0.017, 1.223 + j * 0.053 - Math.abs(i) * 0.046, 0.311], [0.049, 0.01, 0.009], 0xffcd79, fabric, 0.37);
    }
  } else {
    b.ball([0, 1.216, 0.27], [0.089, 0.089, 0.077], 0x1ea5ab, gleam);
    b.cyl([0, 1.3, 0.27], 0.029, 0.076, 0x44b8ad, gleam);
    for (const y of [1.289, 1.336]) b.cyl([0, y, 0.27], 0.036, 0.016, brass, metal);
    b.cyl([0, 1.355, 0.27], 0.022, 0.025, leather, hide);
    for (let i = 0; i < 3; i++) {
      const x = 0.062 + i * 0.047, z = 0.188 - 0.022 * i;
      b.cyl([x, 0.965, z], 0.021, 0.085, [0x3e7171, 0x794134, 0x596b28][i], gleam);
      b.cyl([x, 1.015, z], 0.017, 0.023, brass, metal);
    }
    for (let i = -2; i <= 2; i++) oval(b, [-0.098 + i * 0.018, 0.882 + 0.019 * i, 0.196], [0.016, 0.076, 0.013], i % 2 ? 0x73953c : 0x416525, fabric, i * 0.36);
  }
}

function smith(b: Sculpt, [hammer, tongs]: Pose) {
  const [x, , z] = hammer;
  b.cyl([x, 1.149, z], 0.023, 0.492, leather, hide);
  b.box([x, 1.338, z], [0.242, 0.116, 0.105], 0x414146, metal);
  for (const d of sides) {
    b.box([x + d * 0.12, 1.338, z], [0.026, 0.119, 0.112], steel, metal);
    strip(b, [[d * 0.146, 1.023, -0.158], [-d * 0.162, 1.393, -0.14], [-d * 0.151, 1.438, 0],
      [-d * 0.133, 1.305, 0.146], [-d * 0.121, 1.21, 0.14]], 0.024, strap, hide);
    stud(b, [d * 0.134, 1.287, 0.148], 0.012);
    const [u, , w] = tongs;
    cord(b, [[u + d * 0.017, 0.911, w], [u, 0.73, w], [u - d * 0.043, 0.648, w], [u - d * 0.014, 0.578, w]],
      [0.01, 0.012, 0.012, 0.009], steel, metal, 7);
  }
  b.box([0, 0.781, 0.219], [0.208, 0.183, 0.017], leather, hide);
  b.box([0, 0.862, 0.23], [0.213, 0.026, 0.01], strap, hide);
  for (const d of sides) {
    stud(b, [d * 0.089, 0.862, 0.237], 0.006);
    cord(b, [[d * 0.097, 0.846, 0.231], [d * 0.097, 0.703, 0.231], [0, 0.699, 0.231]], 0.002, linen, fabric, 4);
  }
}

function scribe(b: Sculpt, [[x, y, z]]: Pose) {
  for (const d of sides) b.box([0.151, 1.225, 0.223 + d * 0.044], [0.237, 0.314, 0.012], 0x6b2c30, hide);
  b.box([0.155, 1.225, 0.223], [0.212, 0.295, 0.078], linen, fabric);
  b.box([0.042, 1.225, 0.223], [0.024, 0.314, 0.096], strap, hide);
  for (const d of sides) {
    b.box([0.15, 1.226 + d * 0.129, 0.274], [0.18, 0.005, 0.006], brass, metal);
    b.box([0.15 + d * 0.089, 1.226, 0.274], [0.005, 0.258, 0.006], brass, metal);
    for (const j of sides) stud(b, [0.15 + d * 0.09, 1.226 + j * 0.129, 0.275], 0.01);
  }
  b.box([0.15, 1.231, 0.275], [0.079, 0.079, 0.009], brass, metal, 0, [0, 0, 0.785]);
  cord(b, [[x + 0.023, y - 0.062, z], [x - 0.122, y + 0.272, z]], [0.005, 0.002], bronze, hide);
  for (let i = 0; i < 14; i++) {
    const t = i / 14, u = x - 0.035 - 0.084 * t, v = y + 0.08 + t * 0.185;
    const size = 0.041 * Math.sin(t * Math.PI);
    for (const d of sides) cord(b, [[u, v, z], [u + d * size - 0.018, v + 0.039 + d * size * 0.4, z]], [0.009, 0.002], linen, fabric, 4, 1);
  }
  oval(b, [-0.132, 0.889, 0.174], [0.053, 0.062, 0.053], ink, gleam);
  b.cyl([-0.132, 0.954, 0.174], 0.031, 0.045, brass, metal);
}

export function residentHeight(id: string) {
  return cast[id]?.height ?? features[id]?.[0] ?? 1;
}

export function resident(a: TravelActor, propsOnly = false, strides?: Strides): [Sculpt, Sculpt] {
  const body = new Sculpt(), head = new Sculpt();
  const who = identity(a);
  const basket = a.id === "cora" || a.id === "dalva" || a.id === "bina" || a.id === "elias";
  const cargo = a.id === "tomas" || a.id === "dimas" || a.id === "filipe";
  const pose = hands[a.id] ?? (basket || cargo ? hands.rute : a.kind === "scribe" ? hands.elsa :
    a.kind === "smith" ? hands.bento : a.kind === "ranger" ? hands.ivo : a.kind === "keeper" ? hands.nilo :
    a.kind === "merchant" ? hands.iris : guardPose);
  if (!propsOnly) {
    portrait(head, a.id, who);
    headwear(head, a, who);
    dress(body, a, who, strides);
    arms(body, a, who, pose);
  }
  if (a.id === "elis") {
    body.box([0,1.223,.274],[.226,.303,.03],0x60b7ba,gleam);
    for (const x of [-.115,0,.115]) body.box([x,1.223,.274],[.017,.328,.044],leather,hide);
    for (const y of [1.066,1.29,1.38]) body.box([0,y,.274],[.24,.017,.044],leather,hide);
    return [body, head];
  }
  if (basket || cargo) {
    if (basket) marketBasket(body, a.id);
    else {
      const wood = a.id === "tomas", tile = a.id === "dimas";
      for (let j = 0; j < 3; j++) {
        const y = 1.047 + j * .062;
        body.box([0,y,.243],[wood ? .52 : .33,.06,.16],wood ? 0xb77c43 : tile ? 0xb54c2d : 0x959184,wood ? hide : metal);
        if (wood) for (const x of [-.18, .18]) body.box([x,y,.243],[.019,.065,.167],strap,hide);
      }
    }
    return [body, head];
  }
  switch (a.kind) {
    case "guard": guards(body, a.id, who.coat, propsOnly); break;
    case "ranger": rangers(body, a.id, pose, who.coat, propsOnly); break;
    case "keeper": keepers(body, a.id, pose, who.coat, propsOnly); break;
    case "merchant": merchants(body, a.id, propsOnly); break;
    case "smith": smith(body, pose); break;
    case "scribe": scribe(body, pose); break;
  }
  return [body, head];
}

/** Silhuetas distantes mantêm os adereços do ofício em uma única malha.
 * Só as pessoas em movimento precisam de pernas separadas. */
export function distantResident(a: TravelActor, strides?: Strides) {
  const b = new Sculpt();
  const who = identity(a), { coat, face, locks } = who;
  const armored = a.kind === "guard", merchant = a.kind === "merchant";
  const keeper = a.kind === "keeper", smith = a.kind === "smith", ranger = a.kind === "ranger";
  const long = keeper || (merchant && !who.masculine);
  const small = { segs: 8, steps: 1 };
  for (const d of sides) {
    const x = d * .116;
    const leg = strides ? strides[d < 0 ? 0 : 1] : b;
    leg.loft([[0,.064,.105,x,.047],[.08,.06,.102,x,.04],[.16,.052,.069,x],[.4,.08,.085,x],
      [.5,.076,.079,x],[.89,.072,.084,d*.073]],(_x,y,_z,c) => c.set(y < .15 ? boot : armored ? steel : strap),hide,0,small);
    const elbow = d * (who.shoulder+.077);
    const palm = armored || keeper || ranger ? d * .32 : d * .129;
    const wrist: Vec3 = [palm,1.09, .277];
    cord(b,[[who.shoulder*d,1.385,0],[elbow,1.12,.066],wrist], [.1,.077,.045], armored ? steel : coat,armored ? metal : fabric,6,1);
    oval(b,wrist,.056,armored ? boot : face,hide);
    if (armored) oval(b,[d*.219,1.34,0],[.122,.128,.154],silver,metal);
  }
  b.loft([[long ? .18 : .65, long ? .325 : .239, long ? .283 : .199],[.96,.182,.148],[.98,.184,.152],[1.032,.18,.155],[1.042,.171,.135],
    [1.325,who.shoulder,.157],[1.398,who.shoulder,.123],[1.458,.086,.073],[1.537,.057,.061]],
    (_x,y,_z,c)=>c.set(y>1.46 ? face : y>.975 && y<1.04 ? strap : armored && y>1.04 ? steel : coat),fabric,0,small);
  oval(b,[0,1.604,0],[.101,.133,.124],face,skin);
  oval(b,[0,1.644,-.043],[.114,.112,.11],locks,hair);
  if (!royal.has(a.id)) {
    for (const d of sides) b.box([d*.034,1.6,.11],[.032,.009,.007],ink,skin);
    if (who.beard) b.loft([[1.488-who.beard,.019,.028,0,.07],[1.554,.081,.098,0,.012]],locks,hair,0,small);
  }
  if (armored) {
    b.loft([[1.634,.124,.146],[1.668,.12,.142],[1.748,.094,.107],[1.801,.004,.004]],silver,metal,0,small);
    b.cyl([-.319,1,.306],.022,2,boot,hide);
    b.cone([-.319,1.982,.306],.06,.247,silver,metal);
    if (royal.has(a.id)) {
      b.box([0,1.576,.105],[.177,.14,.061],silver,metal);
      b.box([0,1.616,.14],[.18,.022,.015],ink,metal);
      royalShield(b,true);
    } else {
      oval(b,[0,1.78,-.059],[.039,.114,.177],coat,fabric);
      b.box([.316,1.021,.324],[.38,.684,.041],brass,metal);
      b.box([.316,1.021,.348],[.345,.651,.034],coat,hide);
      oval(b,[.316,1.021,.386],[.079,.171,.041],brass,metal);
    }
  } else if (keeper) {
    b.cone([0,1.668,0],.142,.153,coat,fabric);
    b.cyl([-.316,.884,.298],.026,1.745,leather,hide);
    oval(b,[-.316,1.824,.298],[.066,.095,.058],0xff9b32,glow);
  } else if (ranger) {
    oval(b,[0,1.607,-.064],[.154,.193,.164],coat,fabric);
    cord(b,[[.35,.464,.062],[.35,1.055,.29],[.35,1.661,.061]],.026,leather,hide,5,3);
  } else if (a.kind === "scribe") {
    oval(b,[-.02,1.703,0],[.154,.077,.149],coat,fabric);
    b.box([.126,1.23,.237],[.243,.32,.103],0x76282a,hide);
  } else {
    if (merchant) b.loft([[1.648,.226,.221],[1.69,.121,.132],[1.771,.103,.116],[1.78,.005,.005]],
      (_x,y,_z,c)=>c.set(y<1.69 ? 0xd9ae6f : coat),fabric,0,small);
    b.box([0,1.105,.25],[smith ? .4 : .311,.207,.169],smith ? leather : 0xb67530,hide);
  }
  return b;
}
