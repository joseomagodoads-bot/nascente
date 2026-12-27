import { SPRITE, type Rgb } from "@/game/blocks";
import { clamp, rng } from "@/game/noise";

/** As doze camadas originais conservam seus endereços. Cada espécie nova
 * usa a mesma malha e o mesmo material das originais. */
export const FLORA = {
  field: 12, fine: 13, lawn: 14, plume: 15, clover: 16, bracken: 17,
  bluebell: 18, yarrow: 19, brush: 20, spruce: 21, birch: 22, aloe: 23,
  broadTree: 24, pineTree: 25, frostTree: 26, palmTree: 27,
} as const;

export const LEAF_SIZE = 256;

/** Pinta uma planta na inicialização, com origem na borda inferior.
 * Desenho determinístico em 256 unidades, independente da resolução dos blocos. */
export function paintPlant(g: CanvasRenderingContext2D, layer: number) {
  const rnd = rng(6401 + layer * 9173);
  const angle = Math.PI * 2;
  const green: Rgb = [134, 175, 67];
  const straw: Rgb = [248, 199, 101];
  const white: Rgb = [245, 255, 214];
  const color = (c: Rgb, m: number) => `rgb(${c[0] * m | 0},${c[1] * m | 0},${c[2] * m | 0})`;
  const spot = (x: number, y: number, r: number, tint: string) => {
    g.fillStyle = tint;
    g.beginPath();
    g.arc(x, y, r, 0, angle);
    g.fill();
  };
  const stroke = (x: number, y: number, u: number, v: number, w: number, tint: string, bow = 0) => {
    g.lineWidth = w;
    g.strokeStyle = tint;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo((x + u) * 0.5 + bow, (y + v) * 0.5, u, v);
    g.stroke();
  };

  // Duas faces em torno da nervura. A curva central também orienta os folíolos.
  function leaf(x: number, y: number, a: number, length: number, width: number, c: Rgb, light: number) {
    const dx = Math.cos(a) * length, dy = Math.sin(a) * length;
    const nx = -Math.sin(a) * width, ny = Math.cos(a) * width;
    const curl = rnd() * 0.54 - 0.27;
    const u = x + dx * 0.57 + nx * curl, v = y + dy * 0.57 + ny * curl;
    for (let side = -1; side <= 1; side += 2) {
      g.fillStyle = color(c, light * (side > 0 ? 0.8 : 1.04));
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(u + nx * side, v + ny * side, x + dx, y + dy);
      g.quadraticCurveTo(u, v, x, y);
      g.fill();
    }
    if (width > 4) {
      stroke(x, y, x + dx * 0.83, y + dy * 0.83, width * 0.065, color(c, light * 1.24), nx * curl);
      if (width > 9) for (let i = 0; i < 3; i++) {
        const t = 0.17 + i * 0.16;
        const m = Math.sin(Math.PI * (t + 0.22)) * 0.41;
        const k = color(c, light * 0.92);
        stroke(x + dx * t, y + dy * t, x + dx * (t + 0.22) - nx * m, y + dy * (t + 0.22) - ny * m, 0.62, k);
      }
    }
  }

  function grass(count: number, height: number, width: number, c: Rgb, lean: number, bend: number) {
    const clumps = 4 + Math.floor(rnd() * 4);
    const phase = rnd() * angle;
    // Cada raiz abre um leque. As lâminas das bordas são curtas e curvas.
    for (let i = 0; i < count; i++) {
      const group = (i % clumps) / (clumps - 1);
      const fan = rnd() * 2 - 1;
      const base = 43 + group * 170 + (rnd() - 0.5) * 14;
      const h = height * (0.21 + rnd() * 0.78) * (0.53 + Math.sin(group * Math.PI) * 0.47);
      const dx = clamp(fan * bend + lean + 13 * Math.sin(phase + group * 8), 4 - base, 252 - base);
      const ty = 256 - h + Math.abs(fan) * h * 0.31;
      const tx = base + dx;
      const cp = base + dx * 0.22 + (rnd() - 0.5) * 0.2 * bend;
      const cy = Math.max(6, 256 - h * (0.75 + Math.abs(fan) * 0.39));
      const w = width * (0.65 + 0.67 * rnd());
      const light = 0.67 + rnd() * 0.42;
      const faded = rnd() < 0.09 ? [255, 215, 124] as Rgb : c;
      const gradient = g.createLinearGradient(base, 257, tx, ty);
      gradient.addColorStop(0, color(c, light * 0.42));
      gradient.addColorStop(0.55, color(c, light * 0.88));
      gradient.addColorStop(1, color(faded, light * 1.14));
      g.fillStyle = gradient;
      g.beginPath();
      g.moveTo(base - w * 0.12, 259);
      g.quadraticCurveTo(cp - w * 0.6, cy, tx, ty);
      g.quadraticCurveTo(cp + w * 0.7, cy + 1, base + w * 0.13, 259);
      g.fill();
      g.beginPath();
      g.moveTo(base, 259);
      g.quadraticCurveTo(cp, cy, tx, ty);
      g.quadraticCurveTo(cp + w * 0.7, cy + 1, base + w * 0.13, 259);
      g.fillStyle = "rgba(14,28,12,0.23)";
      g.fill();
    }
  }

  function panicles(wheat: boolean, dry: boolean) {
    const n = wheat ? 18 : dry ? 9 : 5;
    for (let i = 0; i < n; i++) {
      const x = 34 + (i + rnd()) * 182 / n;
      const y = 54 + rnd() * (wheat ? 48 : 84);
      const a = -1.7 + 0.65 * (rnd() - 0.5);
      const m = 0.64 + rnd() * 0.35;
      const c: Rgb = wheat ? straw : dry ? [238, 189, 132] : [255, 235, 170];
      stroke(x + rnd() * 44 - 22, 258, x, y, wheat ? 2.7 : 1.8, color(c, m * 0.91), 16);
      for (let k = 0; k < 13; k++) {
        const t = k / 13;
        const u = x + Math.cos(a) * t * 36, v = y + Math.sin(a) * t * 36;
        const dir = a + (k % 2 ? 1 : -1) * (0.78 - t * 0.59);
        const len = (wheat ? 16 : 9) * (1 - t * 0.4);
        leaf(u, v, dir, len, wheat ? 6.5 : 3, c, m + rnd() * 0.25);
        stroke(u + Math.cos(dir) * len, v + Math.sin(dir) * len, u + Math.cos(dir) * (len + 5), v + Math.sin(dir) * (len + 7), 0.95, color(c, 1.05));
      }
    }
  }

  function canopy(conifer: boolean, pale: boolean) {
    const n = conifer ? 17 : pale ? 19 : 15;
    for (let k = 0; k < n; k++) {
      const a = k * 2.4 + rnd() * 0.28;
      const dx = Math.cos(a), dy = Math.sin(a);
      const len = 78 + rnd() * 31;
      const bend = conifer ? 16 : 6;
      const light = 0.39 + k / n * 0.24 + rnd() * 0.12 - 0.1 * dy;
      const count = conifer ? 48 : 15;
      for (let j = 0; j < count; j++) {
        const t = j / count;
        const x = 128 + dx * len * t, y = 121 + dy * len * t + bend * t * t;
        const dir = a + (j % 2 ? -1 : 1) * (1.34 - t * 0.62 + rnd() * 0.41);
        const l = (1 - t * 0.48) * (26 + rnd() * (conifer ? 19 : 11));
        const m = light + t * 0.18 + rnd() * 0.14;
        stroke(x, y, x + dx * len / count, y + (dy * len + 2 * t * bend) / count, 4.4 - t * 2, color([124, 98, 61], m));
        if (conifer) {
          const tx = x + Math.cos(dir) * l, ty = y + Math.sin(dir) * l + 6;
          const c: Rgb = pale ? [171, 202, 218] : [175, 219, 188];
          stroke(x, y, tx, ty, 3.8 - t * 1.5, color(c, m * 0.84));
          for (let i = 1; i <= 5; i++) {
            const u = x + (tx - x) * i / 6, v = y + (ty - y) * i / 6;
            const d = dir + (i % 2 ? 0.63 : -0.64);
            stroke(u, v, u + Math.cos(d) * 10, v + Math.sin(d) * 10 + 2, 1.9, color(c, m * (0.87 + rnd() * 0.4)));
          }
        } else {
          leaf(x, y, dir, l, l * (pale ? 0.43 : 0.6), pale ? [248, 252, 163] : [220, 255, 191], m);
        }
      }
    }
  }

  function fern(pale: boolean) {
    for (let k = 0; k < 9; k++) {
      const s = (k % 2 ? -1 : 1) * (0.08 + k * 0.115);
      const dx = 121 * s;
      const height = (214 - Math.abs(s) * 102) * (0.8 + 0.2 * rnd());
      const arch = 63 + s * s * 56;
      const n = pale ? 21 : 16;
      const c: Rgb = pale ? [192, 240, 157] : [230, 254, 186];
      for (let i = 1; i < n; i++) {
        const t = i / n;
        const x = 128 + dx * t, y = 257 - (height + arch * (1 - t)) * t;
        const dy = -height - arch + 2 * arch * t;
        const m = 0.43 + 0.42 * t + rnd() * 0.16;
        stroke(x - dx / n, y - dy / n + arch / (n * n), x, y, 3.1 - t * 1.7, color(c, m));
        if (t < 0.15) continue;
        const len = (pale ? 28 : 35) * Math.sin(Math.PI * Math.pow(t, 1.31)) + 6;
        for (const side of [-1, 1]) leaf(x, y, Math.atan2(dy, dx) + side * (1.25 - t * 0.55), len, pale ? 5.2 : 8.3, c, m);
      }
    }
  }

  function flowers() {
    grass(36, 80, 4.2, green, -5, 36);
    const poppy = layer === SPRITE.poppy, daisy = layer === SPRITE.daisy;
    const bells = layer === FLORA.bluebell || layer === SPRITE.bell;
    const c: Rgb = poppy ? [250, 56, 29] : daisy ? [251, 251, 235] : layer === FLORA.bluebell ? [159, 126, 255] : [255, 194, 59];
    const count = poppy ? 4 : daisy ? 6 : 5;
    for (let i = 0; i < count; i++) {
      const x = 30 + (i + rnd() * 0.56) * (196 / (count - 0.4));
      const y = (bells ? 28 : 42) + rnd() * 83;
      const root = x * 0.54 + 57 + rnd() * 20;
      const bend = (rnd() - 0.5) * 50;
      const stem = (t: number) => root + (x - root) * t + 2 * t * (1 - t) * bend;
      stroke(root, 258, x, y, 3.1, "#456425", bend);
      stroke(root + 0.8, 258, x + 0.8, y, 1.1, "#a7be50", bend);
      for (let k = 0; k < 7; k++) {
        const t = 0.13 + k * 0.104;
        leaf(stem(t), 258 + (y - 258) * t, -1.57 + (k % 2 ? -1 : 1) * (0.63 + rnd() * 0.72), 42 - 24 * t, 14 - 7 * t, green, 0.66 + rnd() * 0.38);
      }
      if (bells) {
        for (let j = 0; j < 7; j++) {
          const t = 1 - j * 0.043;
          const u = stem(t), v = 258 + (y - 258) * t;
          const side = j % 2 ? -1 : 1;
          const neck = u + side * 10;
          stroke(u, v, neck, v - 9, 2, "#708134");
          for (let k = -1; k <= 1; k++) leaf(neck, v - 9, 1.57 + k * 0.44 - side * 0.44, 12 + j * 1.5, 8, c, 1.12 - 0.15 * k);
        }
      } else if (layer === FLORA.yarrow) {
        for (let j = 0; j < 7; j++) {
          const dx = (j - 3) * 7, dy = 26 - Math.abs(dx) * 0.37;
          stroke(x, y, x + dx, y - dy, 1.4, "#76903d");
          for (let k = 0; k < 9; k++) spot(x + dx + rnd() * 10 - 5, y - dy + rnd() * 9 - 4, 2.6, color([252, 241, 209], 0.78 + 0.31 * rnd()));
        }
      } else {
        const n = poppy ? 6 : 13;
        const size = (poppy ? 21 : 15) * (0.69 + rnd() * 0.51);
        g.save();
        g.translate(x, y);
        g.rotate(rnd() * 0.86 - 0.43);
        g.scale(1, 0.58 + rnd() * 0.37);
        for (let k = 0; k < n; k++) {
          const a = angle * k / n;
          const m = 0.94 + rnd() * 0.16 - Math.sin(a) * 0.17;
          g.fillStyle = color(c, m);
          g.beginPath();
          g.ellipse(Math.cos(a) * size * 0.56, Math.sin(a) * size * 0.56, 0.56 * size, (poppy ? 0.54 : 0.18) * size, a, 0, angle);
          g.fill();
        }
        spot(0, 0, size * 0.33, poppy ? "#301916" : "#df8011");
        for (let k = 0; k < 13; k++) spot(Math.cos(k * 2.4) * size * 0.25, Math.sin(k * 2.4) * size * 0.23, 1.5, poppy ? "#ac6021" : "#ffe458");
        g.restore();
      }
    }
  }

  // No horizonte uma árvore completa cabe em dois planos. Os vazios entre
  // galhos e os ramos terminais continuam recortados mesmo vista contra o céu.
  function tree() {
    const pine = layer === FLORA.pineTree || layer === FLORA.frostTree;
    const snow = layer === FLORA.frostTree;
    const palm = layer === FLORA.palmTree;
    const top = pine ? 14 : 69;
    const trunk = pine ? 12 : 22;
    stroke(128, 261, 126, top, trunk, "#503327", -3);
    stroke(132, 261, 127, top, trunk * 0.4, "#845831", -4);
    if (pine) {
      // Opacidade mais alta junto ao eixo. Os últimos ramos se separam
      // em tufos cada vez menores, alguns cobertos por neve na crista.
      for (let k = 23; k >= 0; k--) {
        const t = k / 23;
        const base = 12 + 169 * t;
        const length = (14 + 96 * t) * (k % 2 ? 0.82 : 1);
        for (const side of [-1, 1]) {
          const reach = length * (0.78 + rnd() * 0.24);
          const drop = 15 + rnd() * 8 + t * 23;
          const n = Math.ceil(reach * 0.29);
          const lit = 0.57 + 0.13 * rnd() - 0.16 * t + 0.07 * side;
          stroke(126, base, 126 + side * reach, base + drop, 3.8, "#4d402a");
          for (let i = 0; i <= n; i++) {
            const u = i / n;
            const x = 126 + u * reach * side, y = base + drop * u;
            const size = 7 + (1 - u) * 12;
            const m = lit + 0.24 * u;
            spot(x, y, size * 0.65, color([158, 202, 166], m));
            for (let j = 0; j < 4; j++) {
              const dx = (0.24 + rnd() * 0.86) * size * side;
              const dy = (rnd() * 2.1 - 0.48) * size;
              stroke(x, y, x + dx, y + dy, 1.8 + rnd() * 3.1, color([192, 234, 198], m + rnd() * 0.21));
            }
            if (snow && rnd() > 0.15) spot(x + side * 2, y - 4, 3 + rnd() * 4, color([235, 246, 255], 0.77 + 0.25 * rnd()));
          }
        }
      }
      stroke(127, 3, 126, 21, 4.5, "#bcd7bc");
      return;
    }
    if (palm) {
      for (let k = 0; k < 22; k++) {
        const side = k % 2 === 0 ? -1 : 1;
        const len = 32 + rnd() * 76;
        const rise = 46 + rnd() * 128;
        const drop = 5 + rnd() * 133;
        for (let j = 0; j < 28; j++) {
          const t = j / 28;
          const x = 126 + side * len * t;
          const y = 71 - rise * t * (1 - t) + drop * t * t;
          const m = 0.95 - y * 0.0024 + rnd() * 0.14;
          const size = 11 + Math.sin(t * Math.PI) * 39;
          leaf(x, y, side > 0 ? 0.57 + t * 0.74 : 2.57 - t * 0.74, size, 8, [193, 223, 165], m);
          spot(x, y, 3.9, color([201, 230, 174], m));
        }
      }
      return;
    }
    // Laços de folhas de tamanhos diferentes, escuros debaixo da copa.
    for (let k = 0; k < 32; k++) {
      const a = k * 2.4;
      const r = k < 17 ? 0.74 + 0.24 * rnd() : rnd() * 0.57;
      const x = 127 + 88 * r * Math.cos(a);
      const y = 97 + 67 * r * Math.sin(a);
      const size = 19 + 15 * rnd();
      const m = 0.69 - 0.0018 * y + 0.16 * rnd() + x * 0.00065;
      if (k < 17) stroke(126, 169, x, y, 6.4, "#51392b", 21 * Math.sin(a));
      spot(x, y, size * 0.9, color([169, 188, 146], m));
      for (let i = 0; i < 85; i++) {
        const dir = i * 2.4;
        const d = Math.sqrt(rnd()) * size;
        const dx = d * Math.cos(dir), dy = d * Math.sin(dir);
        const light = m - dy * 0.006 + rnd() * 0.36;
        spot(x + dx, y + dy, 2 + rnd() * 5.4, color([228, 245, 204], light));
      }
    }
  }

  g.lineCap = "round";
  if (layer >= FLORA.broadTree) return tree();
  switch (layer) {
    case SPRITE.leaf: case FLORA.birch: return canopy(false, layer === FLORA.birch);
    case SPRITE.needle: case FLORA.spruce: return canopy(true, layer === FLORA.spruce);
    case SPRITE.grass: return grass(117, 237, 4.2, white, -11, 72);
    case FLORA.field: return grass(102, 229, 4.8, [219, 241, 168], 15, 86);
    case FLORA.fine: return grass(152, 241, 3.4, [240, 243, 178], 4, 56);
    case FLORA.lawn: return grass(141, 247, 4.6, [213, 245, 201], -5, 97);
    case SPRITE.tall: return grass(81, 249, 5.4, white, 21, 62);
    case FLORA.plume:
      grass(89, 188, 4.6, white, -2, 44);
      return panicles(false, false);
    case SPRITE.fern: case FLORA.bracken: return fern(layer === FLORA.bracken);
    case SPRITE.wheat:
      grass(75, 207, 5, straw, 5, 33);
      return panicles(true, false);
    case SPRITE.dry: case FLORA.brush:
      grass(71, 207, 3.5, [211, 161, 95], -12, 79);
      if (layer === FLORA.brush) panicles(false, true);
      return;
    case SPRITE.reed:
      grass(55, 228, 7, green, -3, 64);
      for (let i = 0; i < 5; i++) {
        const x = 39 + 42 * i + rnd() * 14, y = 54 + rnd() * 70;
        const rest = Math.sin(i * 13) * 6;
        stroke(x + rnd() * 27 - 14, 256, x, y, 3.6, "#94a64e", 7);
        stroke(x, y, x + rest, y - 44, 2.4, "#936035");
        stroke(x, y, x + rest, y - 35, 9, "#603d23");
        stroke(x + 2, y, x + rest + 2, y - 35, 2.7, "#a97244");
      }
      return;
    case FLORA.clover:
      for (let i = 0; i < 43; i++) {
        const x = 27 + rnd() * 202, y = 46 + rnd() * 201, r = 12 + rnd() * 12;
        stroke(x + rnd() * 48 - 24, 258, x, y, 2.2, "#90bf60");
        for (let k = 0; k < 3; k++) leaf(x, y, k * 2.094 + i * 0.86, r, r * 0.92, [182, 247, 162], 0.79 + rnd() * 0.29);
      }
      return;
    case FLORA.aloe: case SPRITE.thorn:
      for (let i = 0; i < 39; i++) {
        const a = -1.57 + (rnd() - 0.5) * 2.41;
        const h = 59 + rnd() * 57 + Math.pow(Math.sin(a), 4) * 111;
        const x = 128 + Math.cos(a) * h, y = 258 + Math.sin(a) * h;
        if (layer === SPRITE.thorn) {
          stroke(128, 258, x, y, 4, "#493448", 11);
          for (let j = 0; j < 9; j++) {
            const t = j / 9;
            leaf(128 + (x - 128) * t + 22 * t * (1 - t), 258 + (y - 258) * t, a + (j % 2 ? -1 : 1), 18, 7, [153, 73, 156], 0.49 + rnd() * 0.75);
          }
          spot(x, y, 4.5, "#e786dc");
        } else leaf(128, 258, a, h, 31, [125, 172, 147], 0.63 + rnd() * 0.46);
      }
      return;
    default: return flowers();
  }
}
