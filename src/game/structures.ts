import { citadel, gatehouse, turret } from "@/game/citadel";
import { M } from "@/game/blocks";
import { setDoor } from "@/game/door";
import type { BiomeId, CoreBiomeId } from "@/game/content";
import { rng } from "@/game/noise";

/** Célula que a construção esvazia mesmo onde havia chão. */
export const CARVE = 255;

/**
 * Molde de construção, com coordenadas a partir do centro. y = 0 é a camada
 * do piso; quem anda ali pisa em y = 1.
 */
export class Blueprint {
  readonly v: Uint8Array;
  readonly side: number;
  readonly r: number;
  readonly low: number;
  readonly high: number;
  /** Material da fundação que desce até achar chão. 0 = sem fundação. */
  readonly base: number;

  constructor(r: number, low: number, high: number, base = 0) {
    this.r = r;
    this.low = low;
    this.high = high;
    this.base = base;
    this.side = r * 2 + 1;
    this.v = new Uint8Array(this.side * this.side * (high - low));
  }

  at(x: number, y: number, z: number): number {
    if (x < -this.r || x > this.r || z < -this.r || z > this.r || y < this.low || y >= this.high) return 0;
    return this.v[x + this.r + (z + this.r) * this.side + (y - this.low) * this.side * this.side];
  }

  set(x: number, y: number, z: number, m: number) {
    x = Math.round(x);
    y = Math.round(y);
    z = Math.round(z);
    if (x < -this.r || x > this.r || z < -this.r || z > this.r || y < this.low || y >= this.high) return;
    this.v[x + this.r + (z + this.r) * this.side + (y - this.low) * this.side * this.side] = m;
  }

  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: number) {
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, m);
  }

  /** Paredes sem piso nem teto. */
  shell(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: number) {
    this.box(x0, y0, z0, x1, y1, z0, m);
    this.box(x0, y0, z1, x1, y1, z1, m);
    this.box(x0, y0, z0, x0, y1, z1, m);
    this.box(x1, y0, z0, x1, y1, z1, m);
  }

  /** Disco ou anel, de y0 a y1. */
  ring(cx: number, cz: number, inner: number, outer: number, y0: number, y1: number, m: number) {
    const o = Math.ceil(outer);
    for (let z = -o; z <= o; z++) {
      for (let x = -o; x <= o; x++) {
        const d = Math.hypot(x, z);
        if (d > outer + 0.3 || d < inner) continue;
        for (let y = y0; y <= y1; y++) this.set(cx + x, y, cz + z, m);
      }
    }
  }

  cone(cx: number, cz: number, r: number, y0: number, h: number, m: number) {
    for (let i = 0; i <= h; i++) this.ring(cx, cz, 0, r * (1 - i / h), y0 + i, y0 + i, m);
  }

  /** Dentes de muralha em volta de um retângulo. */
  crown(x0: number, z0: number, x1: number, z1: number, y: number, m: number) {
    for (let x = x0; x <= x1; x++) {
      for (const z of [z0, z1]) if ((x - x0) % 3 !== 2) this.box(x, y, z, x, y + 1, z, m);
    }
    for (let z = z0; z <= z1; z++) {
      for (const x of [x0, x1]) if ((z - z0) % 3 !== 2) this.box(x, y, z, x, y + 1, z, m);
    }
  }

  /** Torre redonda e oca, com janelas, ameias e telhado de cone (se houver). */
  tower(cx: number, cz: number, r: number, h: number, wall: number, win: number, roof: number, spire: number) {
    this.ring(cx, cz, 0, r, 1, h, wall);
    this.ring(cx, cz, 0, r - 1.4, 1, h - 1, CARVE);
    for (let y = 5; y < h - 2; y += 6) {
      for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) this.box(cx + dx, y, cz + dz, cx + dx, y + 1, cz + dz, win);
    }
    this.ring(cx, cz, r - 0.6, r + 1, h, h, wall);
    if (roof) {
      this.ring(cx, cz, 0, r + 1, h + 1, h + 1, roof);
      this.cone(cx, cz, r + 1, h + 2, spire, roof);
      this.box(cx, h + 2 + spire, cz, cx, h + 4 + spire, cz, M.GOLD);
    } else {
      for (let a = 0; a < 16; a += 2) this.box(cx + Math.round(Math.cos((a / 8) * Math.PI) * (r + 0.8)), h + 1, cz + Math.round(Math.sin((a / 8) * Math.PI) * (r + 0.8)), cx + Math.round(Math.cos((a / 8) * Math.PI) * (r + 0.8)), h + 2, cz + Math.round(Math.sin((a / 8) * Math.PI) * (r + 0.8)), wall);
    }
  }

  lampPost(x: number, z: number, post: number, lamp: number = M.LAMP) {
    this.box(x, 1, z, x, 3, z, post);
    this.set(x, 4, z, lamp);
  }

  /** Árvore de jardim. */
  tree(x: number, z: number, y: number, h: number, log: number, leaf: number) {
    for (let dy = -2; dy <= 2; dy++) {
      const r = 2.7 - Math.abs(dy) * 0.75;
      this.ring(x, z, 0, r, y + h + dy, y + h + dy, leaf);
    }
    this.box(x, y, z, x, y + h, z, log);
  }
}

type HouseStyle = { wall: number; beam: number; roof: number; foot: number };

/** A empena olha para a rua. u percorre a fachada e v cresce dos fundos até a porta. */
function house(b: Blueprint, cx: number, cz: number, hw: number, hd: number, floors: number, s: HouseStyle, door: number, rnd: () => number) {
  const swap = door >= 2, sign = door % 2 ? -1 : 1;
  const w = swap ? hd : hw, d = swap ? hw : hd;
  const x = (u: number, v: number) => cx + (swap ? v * sign : u);
  const z = (u: number, v: number) => cz + (swap ? u : v * sign);
  const put = (u: number, y: number, v: number, m: number) => b.set(x(u, v), y, z(u, v), m);
  const fill = (u0: number, y0: number, v0: number, u1: number, y1: number, v1: number, m: number) => {
    const ax = x(u0, v0), bx = x(u1, v1), az = z(u0, v0), bz = z(u1, v1);
    b.box(Math.min(ax, bx), y0, Math.min(az, bz), Math.max(ax, bx), y1, Math.max(az, bz), m);
  };
  // Um único sorteio por casa preserva as quadras e os jardins nas mesmas posições.
  const roll = rnd();
  const top = floors * 4, front = floors > 1 ? d + 1 : d;
  const infill = s.wall === M.TIMBER ? M.PLASTER : s.wall;
  const cloth = (cx || roll - 0.5) < 0 ? M.CLOTHBLUE : M.CLOTHRED;
  fill(-w, 0, -d, w, 0, d, s.foot);
  fill(-w + 1, 0, -d + 1, w - 1, 0, d - 1, M.PLANK);
  fill(-w + 1, 1, -d + 1, w - 1, top - 1, d - 1, CARVE);
  for (let f = 0; f < floors; f++) {
    const y = f * 4, face = f ? front : d;
    // Pavimento superior em balanço, com travessas sob as janelas.
    fill(-w, y + 4, -d, w, y + 4, front, s.beam);
    fill(-w + 1, y + 4, -d + 1, w - 1, y + 4, front - 1, M.PLANK);
    for (const v of [-d, face]) {
      fill(-w, y + 1, v, w, y + 3, v, infill);
      fill(-w, y + 1, v, w, y + 1, v, f ? M.TIMBER : s.foot);
      fill(0, y + 1, v, 0, y + 3, v, s.beam);
      for (const side of [-1, 1]) {
        const u = side * (w - 1);
        fill(u, y + 2, v, u, y + 3, v, M.WINDOW);
        if (w >= 4) fill(side * (w - 2), y + 2, v, side * (w - 2), y + 3, v, M.WINDOW);
        if (v === face && (f || u < -1 || u > 2)) put(u, y + 1, face + 1, M.FLOWERBOX);
      }
    }
    for (const side of [-1, 1]) {
      const u = side * w;
      fill(u, y + 1, -d, u, y + 3, face, infill);
      fill(u, y + 1, -d, u, y + 1, face, f ? M.TIMBER : s.foot);
      for (const v of [-d, face]) fill(u, y + 1, v, u, y + 3, v, s.beam);
      for (const v of [-d + 1, face - 1]) put(u, y + 2, v, M.WINDOW);
      for (let h = 1; h <= 3; h++) for (const a of [-1, 1]) put(u, y + h, a * (h - 2), s.beam);
      put(u, y + 3, face + 1, s.beam);
    }

    // Mobiliário nas laterais. A passagem da soleira aos fundos fica livre.
    fill(-w + 1, y + 1, 1, -w + 1, y + 2, d - 1, f || roll > 0.4 ? M.SHELF : M.OAKPANEL);
    put(w - 1, y + 1, d - 1, f ? M.PALEPLANK : M.OAKPANEL);
    put(w - 1, y + 1, d - 2, f ? cloth : roll < 0.5 ? M.HAY : M.PLANK);
    put(0, y + 3, 1, M.LAMP);
    if (f > 0) {
      // Lances paralelos em sentidos opostos, com patamar e vão de três blocos.
      const row = -d + f, dir = f === 1 ? 1 : -1;
      for (let i = 1; i <= 4; i++) {
        const u = (i - 2) * dir;
        fill(u, y - 3, row, u, y - 4 + i, row, M.PINEPLANK);
        if (i < 4) put(u, y, row, CARVE);
      }
    }
  }
  fill(0, 0, d + 1, 1, 0, d + 1, s.foot);
  for (const u of [-1, 2]) fill(u, 1, d, u, 3, d, s.beam);
  fill(-1, 3, d, 2, 3, d, M.OAKPANEL);
  setDoor(b, x(0, d), 1, z(0, d), door, true);
  put(-1, 3, d + 1, M.LAMP);
  if (floors > 1 && roll < 0.4) {
    // Toldo sobre a vitrine, sob o primeiro andar.
    for (let u = -w + 1; u < w; u++) {
      if (u !== -1) put(u, 3, d + 1, s.beam);
      put(u, 3, d + 2, u % 2 ? M.PLASTER : cloth);
    }
    put(-w, 3, d + 2, M.LAMP);
  }

  // Duas águas, beirais de telha sobrepostos e sótão envidraçado.
  for (let i = 1; i <= w + 1; i++) {
    const r = w + 1 - i;
    for (const side of [-1, 1]) {
      for (const u of [side * r, side * (r + 1)]) fill(u, top + i, -d - 1, u, top + i, front + 1, s.roof);
    }
    for (const v of [-d, front]) for (let u = 1 - r; u < r; u++) {
      const trim = Math.abs(u) === r - 1 || !u;
      put(u, top + i, v, !u && i <= 2 ? M.WINDOW : trim ? s.beam : infill);
    }
  }
  if (w >= 4 && roll < 0.75) {
    // Pequena água-furtada perpendicular à cumeeira.
    const u = roll < 0.35 ? w : -w;
    for (let v = -1; v <= 1; v++) {
      put(u, top + 2, v, v ? s.beam : M.WINDOW);
      const h = top + (v ? 3 : 4);
      for (let a = w - 2; a <= w + 1; a++) put(Math.sign(u) * a, h, v, s.roof);
    }
    put(u, top + 3, 0, M.TIMBER);
  }
  if (roll < 0.85) {
    const cap = Math.min(b.high - 1, top + w + 3);
    fill(1, top + 1, -d + 1, 1, cap - 1, -d + 1, M.BRICK);
    put(1, cap, -d + 1, M.SLATEBRICK);
  }
}

const STYLES: HouseStyle[] = [
  { wall: M.PLASTER, beam: M.BEAM, roof: M.ROOFRED, foot: M.COBBLE },
  { wall: M.PLASTER, beam: M.BEAM, roof: M.ROOFRED, foot: M.BRICK },
  { wall: M.PALEPLANK, beam: M.BEAM, roof: M.ROOFBROWN, foot: M.STONEBRICK },
  { wall: M.PLASTER, beam: M.BEAM, roof: M.ROOFBLUE, foot: M.REDBRICK },
];

/** O povoado dos fantoches conserva a planta antiga e os vãos abertos. */
function hauntedHouse(b: Blueprint, cx: number, cz: number, hw: number, hd: number, floors: number, s: HouseStyle, door: number, rnd: () => number) {
  const top = floors * 4;
  const x0 = cx - hw;
  const x1 = cx + hw;
  const z0 = cz - hd;
  const z1 = cz + hd;
  b.box(x0, 0, z0, x1, 0, z1, s.foot);
  b.box(x0 + 1, 0, z0 + 1, x1 - 1, 0, z1 - 1, M.PLANK);
  b.box(x0 + 1, 1, z0 + 1, x1 - 1, top, z1 - 1, CARVE);
  b.shell(x0, 1, z0, x1, top, z1, s.wall);
  b.shell(x0, 1, z0, x1, 1, z1, s.foot);
  for (let f = 1; f < floors; f++) {
    b.box(x0, f * 4, z0, x1, f * 4, z1, M.PLANK);
    b.shell(x0, f * 4, z0, x1, f * 4, z1, s.beam);
    // Escada em bloco até o andar de cima.
    for (let i = 0; i < 4; i++) {
      b.box(x0 + 1 + i, f * 4 - 3, z0 + 1, x0 + 1 + i, f * 4 - 3 + i, z0 + 1, M.PLANK);
      if (i > 0) b.set(x0 + 1 + i - 1, f * 4, z0 + 1, CARVE);
    }
    b.set(x0 + 4, f * 4, z0 + 1, M.PLANK);
  }
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) b.box(x, 1, z, x, top, z, s.beam);
  for (let f = 0; f < floors; f++) {
    const y = f * 4 + 2;
    for (let x = x0 + 2; x <= x1 - 2; x += 3) {
      b.box(x, y, z0, x, y, z0, M.WINDOW);
      b.box(x, y, z1, x, y, z1, M.WINDOW);
    }
    for (let z = z0 + 2; z <= z1 - 2; z += 3) {
      b.set(x0, y, z, M.WINDOW);
      b.set(x1, y, z, M.WINDOW);
    }
    b.set(cx, f * 4 + 3, cz, M.LAMP);
  }
  // Porta de dois de largura: 0 sul, 1 norte, 2 leste, 3 oeste.
  if (door < 2) {
    const z = door === 0 ? z1 : z0;
    b.box(cx, 1, z, cx + 1, 3, z, CARVE);
    b.box(cx, 0, z + (door === 0 ? 1 : -1), cx + 1, 0, z + (door === 0 ? 1 : -1), s.foot);
  } else {
    const x = door === 2 ? x1 : x0;
    b.box(x, 1, cz, x, 3, cz + 1, CARVE);
    b.box(x + (door === 2 ? 1 : -1), 0, cz, x + (door === 2 ? 1 : -1), 0, cz + 1, s.foot);
  }
  b.set(x1 - 1, 1, z1 - 1, M.HAY);
  b.box(x0 + 1, 1, z1 - 1, x0 + 1, 1, z1 - 1, M.PLANK);
  const alongX = hw >= hd;
  const half = alongX ? hd : hw;
  for (let i = 0; i <= half + 1; i++) {
    const y = top + i;
    const o = half + 1 - i;
    for (let a = -(alongX ? hw : hd) - 1; a <= (alongX ? hw : hd) + 1; a++) {
      const end = Math.abs(a) >= (alongX ? hw : hd) + 1;
      for (let q = -o; q <= o; q++) {
        const rim = Math.abs(q) >= o - 1;
        if (!rim && (end || Math.abs(a) < (alongX ? hw : hd))) continue;
        b.set(alongX ? cx + a : cx + q, y + (rim ? 0 : 0), alongX ? cz + q : cz + a, rim ? s.roof : s.wall);
      }
    }
  }
  if (rnd() < 0.75) {
    const x = cx + (alongX ? hw - 1 : 1);
    const z = cz + (alongX ? 1 : hd - 1);
    b.box(x, top + 1, z, x, top + half + 3, z, M.COBBLE);
  }
}

const RUIN_STYLES: HouseStyle[] = [
  { wall: M.TIMBER, beam: M.BEAM, roof: M.ROOFRED, foot: M.COBBLE },
  { wall: M.PLASTER, beam: M.BEAM, roof: M.ROOFBROWN, foot: M.COBBLE },
  { wall: M.TIMBER, beam: M.BEAM, roof: M.ROOFBLUE, foot: M.BRICK },
  { wall: M.BRICK, beam: M.COBBLE, roof: M.ROOFRED, foot: M.COBBLE },
];

export const HUT_R = 7;
/** Casa solta da vila que só existe no Mundo Invertido. A porta olha para a fogueira. */
export function ruinedHouse(door: number, rnd: () => number): Blueprint {
  const b = new Blueprint(HUT_R, -1, 20, M.COBBLE);
  hauntedHouse(b, 0, 0, 4 + Math.floor(rnd() * 2), 3 + Math.floor(rnd() * 2), rnd() < 0.35 ? 2 : 1, RUIN_STYLES[Math.floor(rnd() * RUIN_STYLES.length)], door, rnd);
  return b;
}

export const CITY_WALL = 94;

/** Pés de cada relicário, em blocos locais. A interação usa a mesma posição que a planta. */
export const RELIQUARIES = {
  cidade: { x: -4, y: -6, z: -21, stone: M.GOLD },
  bastilha: { x: 0, y: 1, z: -38, stone: M.ROSE },
  santuario: { x: -25, y: 1, z: 25, stone: M.STAINED },
};

function reliquary(b: Blueprint, id: keyof typeof RELIQUARIES, rim: number, foot: number) {
  const { x, y, z, stone } = RELIQUARIES[id];
  b.ring(x, z, 1.5, 2, y - 1, y - 1, rim);
  b.box(x - 1, y, z, x + 1, y, z, foot);
  b.set(x, y, z, stone);
}

/** Valdória: muralha com fosso, quatro portões, bairros, feira e castelo no centro. */
function buildCity(): Blueprint {
  const b = new Blueprint(108, -8, 80);
  const rnd = rng(4021);
  const W = CITY_WALL;
  const R = 108;
  for (let z = -R; z <= R; z++) {
    for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x, z);
      const onAve = Math.min(Math.abs(x), Math.abs(z)) <= 3;
      if (d < W && (onAve || Math.abs(d - 58) <= 1.6 || Math.abs(d - 86) <= 1.5 || (Math.max(Math.abs(x), Math.abs(z)) <= 33 && Math.max(Math.abs(x), Math.abs(z)) >= 28))) b.set(x, 0, z, M.COBBLE);
      if (d < W - 4 && onAve) {
        const edge = Math.min(Math.abs(x), Math.abs(z));
        if (edge === 3) b.set(x, 0, z, M.STONEBRICK);
        else if (edge === 2 && (x + z) % 6 === 0) b.set(x, 0, z, M.CARVED);
      }
      if (d >= W - 4 && d <= W) {
        b.box(x, 0, z, x, 11, z, d > W - 0.9 || d < W - 3.2 ? M.BRICK : M.COBBLE);
        b.box(x, 1, z, x, 2, z, M.STONEBRICK);
        if (d > W - 1.2) {
          const along = Math.round(Math.atan2(z, x) * W);
          b.set(x, 3, z, M.MBRICK);
          b.set(x, 11, z, M.MBRICK);
          if (Math.abs(along) % 8 === 4) b.box(x, 6, z, x, 8, z, M.WINDOW);
          b.set(x, 12, z, M.BRICK);
          if (Math.floor((Math.atan2(z, x) * W) / 2 + 400) % 2) b.set(x, 13, z, M.BRICK);
        }
      }
      // Pontes sobre o fosso.
      if (d > W && onAve) {
        b.set(x, 0, z, M.PLANK);
        b.set(x, -1, z, M.BEAM);
        if (Math.min(Math.abs(x), Math.abs(z)) === 3 && d < W + 12) b.set(x, 1, z, M.COBBLE);
      }
    }
  }
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) / 12) * Math.PI * 2;
    turret(b, Math.round(Math.cos(a) * (W - 2)), Math.round(Math.sin(a) * (W - 2)), 5, 1, 23, 10, k % 2 ? M.ROOFBLUE : M.ROOFRED);
  }
  for (let g = 0; g < 4; g++) gatehouse(b, W, g);
  // Bairros.
  for (let gz = -5; gz <= 5; gz++) {
    for (let gx = -5; gx <= 5; gx++) {
      if (!gx || !gz) continue;
      const cx = Math.sign(gx) * (11 + (Math.abs(gx) - 1) * 15);
      const cz = Math.sign(gz) * (11 + (Math.abs(gz) - 1) * 15);
      if (Math.max(Math.abs(cx), Math.abs(cz)) < 40 || Math.hypot(cx, cz) > W - 13) continue;
      const plaza = Math.abs(cx) <= 11 && cz >= 56 && cz <= 71;
      if (plaza) continue;
      if (cx === SMITHY.dx && cz === SMITHY.dz) {
        smithy(b, cx, cz);
        continue;
      }
      const kind = rnd();
      if (kind < 0.12) {
        b.ring(cx, cz, 2.7, 4.3, 0, 0, M.COBBLE);
        b.tree(cx, cz, 1, 5, M.LOG, M.LEAF);
        b.tree(cx + 4, cz - 3, 1, 4, M.BIRCH, M.LEAF);
        b.box(cx - 4, 1, cz + 3, cx - 2, 1, cz + 3, M.PLANK);
        b.box(cx - 4, 1, cz + 4, cx - 2, 2, cz + 4, M.OAKPANEL);
        b.box(cx + 2, 1, cz + 3, cx + 4, 1, cz + 3, M.FLOWERBOX);
        b.lampPost(cx - 1, cz + 4, M.BEAM);
        continue;
      }
      const hw = 3 + Math.floor(rnd() * 3);
      const hd = 3 + Math.floor(rnd() * 3);
      const floors = rnd() < 0.3 ? 1 : rnd() < 0.72 ? 2 : 3;
      const door = Math.abs(cx) < Math.abs(cz) ? (cx > 0 ? 3 : 2) : cz > 0 ? 1 : 0;
      const style = STYLES[Math.floor(rnd() * STYLES.length)];
      if (Math.abs(cx) === 11 && cz === 41) {
        // Os dois sobrados de telha vermelha emolduram a entrada do castelo.
        house(b, cx + 2 * Math.sign(cx), cz, 4, 4, floors + 1, STYLES[0], door, rnd);
      } else {
        house(b, cx, cz, hw, hd, floors, style, door, rnd);
      }
    }
  }
  // Praça da feira, com fonte e barracas.
  b.ring(0, 63, 0, 13, 0, 0, M.BRICK);
  b.ring(0, 63, 3, 4, 1, 1, M.MBRICK);
  b.ring(0, 63, 0, 2.6, 1, 1, M.FOUNT);
  b.box(0, 1, 63, 0, 4, 63, M.MARBLE);
  b.ring(0, 63, 0, 1, 4, 4, M.MBRICK);
  b.set(0, 5, 63, M.FOUNT);
  b.ring(0, 63, 5.6, 6, 0, 0, M.MBRICK);
  b.ring(0, 63, 8.6, 9, 0, 0, M.STONEBRICK);
  for (const [x, z] of [[-4, 63], [4, 63], [0, 59], [0, 67]]) b.set(x, 1, z, M.CARVED);
  for (const [x, z] of [[-1, 63], [1, 63], [0, 62], [0, 64]]) {
    b.box(x, 2, z, x, 3, z, M.FOUNT);
    b.set(x, 4, z, M.FOUNT);
  }
  b.set(0, 6, 63, M.HOLYLAMP);
  stall(b, -10, 57, M.CLOTHBLUE, M.FRUITBOX, M.OAKPANEL);
  stall(b, 10, 57, M.CLOTHRED, M.LOG, M.PINEPLANK);
  stall(b, -10, 68, M.CLOTHRED, M.BREADBOX, M.HAY);
  stall(b, 10, 68, M.CLOTHBLUE, M.FLOWERBOX, M.SHELF);
  for (let d = 36; d < W - 8; d += 10) {
    for (const s of [-1, 1]) {
      if (Math.abs(d - 63) > 9) b.lampPost(s * (d === 36 ? 6 : 4), d, M.BEAM);
      b.lampPost(s * 4, -d, M.BEAM);
      b.lampPost(d, s * 4, M.BEAM);
      b.lampPost(-d, s * 4, M.BEAM);
    }
  }
  citadel(b);
  archive(b);
  return b;
}

/** Uma estante fora do alinhamento esconde a descida para o arquivo. */
function archive(b: Blueprint) {
  b.box(-12, 1, -6, -9, 4, -6, M.SHELF);
  b.box(-12, 1, -14, -12, 4, -8, M.SHELF);
  b.box(-8, 1, -14, -8, 4, -9, M.SHELF);
  b.box(-11, 1, -14, -9, 4, -14, M.SHELF);
  b.set(-9, 3, -6, M.LAMP);
  b.set(-8, 0, -7, M.GOLD);
  b.box(-11, 0, -8, -9, 0, -8, M.CLOTHBLUE);
  b.box(-14, -7, -25, 1, -7, -16, M.OAKPANEL);
  b.box(-14, -1, -25, 1, -1, -16, M.DARKPLANK);
  b.shell(-14, -6, -25, 1, -2, -16, M.SHELF);
  b.box(-13, -6, -24, 0, -2, -17, CARVE);
  for (const x of [-13, -8, 0]) {
    b.box(x, -1, -24, x, -1, -17, M.BEAM);
    for (const z of [-24, -17]) {
      b.box(x, -6, z, x, -2, z, M.BEAM);
      b.set(x, -4, z, M.LAMP);
    }
  }
  for (let i = 1; i <= 7; i++) {
    const z = -8 - i;
    b.box(-11, -i, z, -9, -i, z, M.OAKPANEL);
    b.set(-10, -i, z, M.CLOTHBLUE);
    b.box(-11, 1 - i, z, -9, i < 6 ? 0 : -1, z, CARVE);
    for (const x of [-12, -8]) b.box(x, -i, z, x, -1, z, M.STONEBRICK);
  }
  b.box(-11, -6, -16, -9, -2, -16, CARVE);
  b.set(-12, -3, -15, M.LAMP);
  for (const x of [-6, -2]) b.box(x, -5, -25, x, -3, -25, M.STAINED);
  reliquary(b, "cidade", M.CLOTHBLUE, M.CARVED);
}

/** Vão central voltado para a chegada pela avenida sul. O feirante fica em (x, z + 2). */
function stall(b: Blueprint, x: number, z: number, fabric: number, goods: number, stock: number) {
  b.box(x - 2, 0, z - 1, x + 2, 0, z + 2, M.PINEPLANK);
  b.box(x - 1, 1, z - 1, x + 1, 2, z - 1, stock);
  b.box(x - 1, 1, z, x + 1, 1, z, goods);
  for (const side of [-1, 1]) {
    const u = x + side * 2;
    for (const v of [z - 1, z + 2]) b.box(u, 1, v, u, 4, v, M.BEAM);
    b.box(u, 4, z, u, 4, z + 1, M.BEAM);
    b.set(u, 3, z + 3, M.LAMP);
    b.set(u, 1, z + 3, goods);
  }
  // Listras contínuas até a franja e cumeeira um bloco acima dos beirais.
  for (let dx = -3; dx <= 3; dx++) {
    const m = dx % 2 ? M.PLASTER : fabric;
    b.box(x + dx, 4, z - 2, x + dx, 4, z + 3, m);
    b.box(x + dx, 5, z, x + dx, 5, z + 1, m);
    if (dx % 2) b.set(x + dx, 3, z + 3, m);
  }
}

/** Ferraria aberta perto da feira. O miolo fica livre para bancada e bigorna. */
export const SMITHY = { dx: 26, dz: 56 };
function smithy(b: Blueprint, cx: number, cz: number) {
  b.box(cx - 5, 0, cz - 4, cx + 5, 0, cz + 4, M.SLATEBRICK);
  b.box(cx - 4, 0, cz - 3, cx + 4, 0, cz + 3, M.COBBLE);
  b.box(cx - 5, 1, cz - 4, cx + 5, 4, cz - 4, M.BRICK);
  b.shell(cx - 5, 5, cz - 4, cx + 5, 5, cz + 4, M.BEAM);
  for (const side of [-1, 1]) {
    const x = cx + side * 5;
    for (const v of [cz - 4, cz + 4]) {
      b.box(x, 1, v, x, 2, v, M.STONEBRICK);
      b.box(x, 3, v, x, 5, v, M.BEAM);
    }
    b.set(x - side, 4, cz + 4, M.LAMP);
    b.box(x, 5, cz, x, 10, cz, M.BEAM);
    b.box(cx + side * 2, 2, cz - 4, cx + side * 2, 3, cz - 4, M.WINDOW);
    for (let i = 0; i <= 5; i++) {
      const v = cz + side * (5 - i);
      b.box(cx - 6, 5 + i, v, cx + 6, 6 + i, v, M.ROOFBROWN);
      b.set(x, 6 + i, cz + side * (4 - i), M.BEAM);
    }
  }
  // Encontro de tijolo refratário e ferro em torno da boca da chaminé.
  b.box(cx + 3, 1, cz - 3, cx + 5, 5, cz - 1, M.REDBRICK);
  b.box(cx + 3, 2, cz - 2, cx + 4, 2, cz - 1, M.LAMP);
  b.box(cx + 3, 3, cz - 3, cx + 5, 3, cz - 1, M.IRONBLOCK);
  b.box(cx + 3, 6, cz - 3, cx + 4, 13, cz - 2, M.BRICK);
  b.box(cx + 3, 14, cz - 3, cx + 4, 14, cz - 2, M.SLATEBRICK);
  b.box(cx - 4, 1, cz - 3, cx - 3, 2, cz - 3, M.COKEBLOCK);
  b.box(cx - 4, 1, cz - 2, cx - 3, 1, cz - 2, M.COPPERBLOCK);
  b.box(cx - 4, 1, cz - 1, cx - 4, 1, cz + 1, M.OAKPANEL);
}

/** Praça do príncipe demônio, dentro da muralha: raio livre para a luta. */
export const DEMON_YARD = { dx: 0, dz: 25, r: 16 };
/** Praça aberta em frente ao santuário. */
export const HOLY_YARD = { dx: 0, dz: 75, r: 18 };

/** Bastilha do Abismo: fosso de lava, muralha de espinhos e cidadela com chifres. */
function buildDemon(): Blueprint {
  const b = new Blueprint(66, -4, 74);
  const R = 66;
  const oct = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z), (Math.abs(x) + Math.abs(z)) * 0.7071);
  for (let z = -R; z <= R; z++) {
    for (let x = -R; x <= R; x++) {
      const d = oct(x, z);
      if (d <= 48) b.set(x, 0, z, d < 44 && (x * 7 + z * 13) % 11 === 0 ? M.OBSIDIAN : M.DBRICK);
      if (d > 49 && d <= 57) {
        b.box(x, -1, z, x, 0, z, CARVE);
        b.set(x, -2, z, M.LAVA);
        b.box(x, -4, z, x, -3, z, M.BASALT);
      }
      if (d >= 44.5 && d <= 48.5) {
        b.box(x, 1, z, x, 14, z, M.DBRICK);
        if (d > 47.4) {
          const k = Math.abs(Math.floor(Math.atan2(z, x) * 24)) % 4;
          b.box(x, 15, z, x, 15 + (k === 0 ? 4 : k === 1 ? 2 : 0), z, M.OBSIDIAN);
        }
        if (d > 47.4 && (Math.abs(x) + Math.abs(z)) % 9 === 0) b.box(x, 7, z, x, 8, z, M.DWINDOW);
      }
    }
  }
  const horns = (cx: number, cz: number, r: number, y: number, h: number) => {
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      for (let i = 0; i <= h; i++) {
        const o = r + Math.sin((i / h) * Math.PI * 0.8) * h * 0.3;
        const px = cx + Math.cos(a) * o;
        const pz = cz + Math.sin(a) * o;
        b.set(px, y + i, pz, M.OBSIDIAN);
        if (i < h * 0.6) {
          b.set(px + 1, y + i, pz, M.OBSIDIAN);
          b.set(px, y + i, pz + 1, M.OBSIDIAN);
        }
      }
    }
  };
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * Math.PI * 2;
    const x = Math.round(Math.cos(a) * 50);
    const z = Math.round(Math.sin(a) * 50);
    const h = 26 + (k % 3) * 5;
    b.ring(x, z, 0, 6, -4, 8, M.DBRICK);
    b.tower(x, z, 5, h, M.DBRICK, M.DWINDOW, 0, 0);
    b.ring(x, z, 0, 3, h + 1, h + 4, M.DBRICK);
    b.cone(x, z, 3, h + 5, 9, M.OBSIDIAN);
    horns(x, z, 5, h, 9);
  }
  // Ponte e portão em forma de boca.
  b.box(-4, -1, 47, 4, -1, 66, M.OBSIDIAN);
  b.box(-4, 0, 47, 4, 0, 66, M.DBRICK);
  for (let z = 50; z <= 64; z += 4) for (const x of [-4, 4]) {
    b.box(x, 1, z, x, 2, z, M.OBSIDIAN);
    b.set(x, 3, z, z % 8 === 2 ? M.LAMP : M.BONE);
  }
  b.box(-10, 1, 43, 10, 22, 50, M.DBRICK);
  b.box(-4, 1, 43, 4, 9, 50, CARVE);
  for (let x = -4; x <= 4; x += 2) {
    b.box(x, 8, 50, x, 9, 50, M.BONE);
    b.set(x, 7, 50, Math.abs(x) === 4 ? M.BONE : CARVE);
  }
  for (const s of [-1, 1]) {
    b.box(s === 1 ? 3 : -6, 14, 51, s === 1 ? 6 : -3, 16, 51, M.DWINDOW);
    for (let i = 0; i < 13; i++) b.box(s * (8 + Math.round(Math.sin(i / 5) * 5)), 20 + i, 46, s * (8 + Math.round(Math.sin(i / 5) * 5)) + (i < 8 ? s : 0), 20 + i, 48, M.OBSIDIAN);
  }
  // Cidadela em degraus.
  const Z = -13;
  const block = (r: number, y0: number, y1: number) => {
    b.box(-r, y0, Z - r, r, y1, Z + r, M.DBRICK);
    for (let a = -r; a <= r; a += 4) for (const s of [-r, r]) {
      for (const [x, z] of [[a, Z + s], [s, Z + a]]) {
        b.box(x, y0, z, x, y1 + 3, z, M.OBSIDIAN);
        b.set(x, y1 + 4, z, M.OBSIDIAN);
      }
      if (a < r) for (const [x, z] of [[a + 2, Z + s], [s, Z + a + 2]]) for (let y = y0 + 6; y < y1 - 2; y += 7) b.box(x, y, z, x, y + 2, z, M.DWINDOW);
    }
  };
  block(20, 1, 19);
  block(14, 20, 31);
  b.ring(0, Z, 0, 9, 32, 50, M.DBRICK);
  for (const [x, z] of [[9, Z], [-9, Z], [0, Z + 9], [0, Z - 9]]) for (const y of [36, 43]) b.box(x, y, z, x, y + 3, z, M.DWINDOW);
  b.ring(0, Z, 8, 10, 50, 52, M.OBSIDIAN);
  b.cone(0, Z, 6, 51, 9, M.OBSIDIAN);
  horns(0, Z, 9, 51, 20);
  b.box(-2, 26, Z + 15, 2, 30, Z + 15, M.RUNE);
  // Salão: colunas, canais de lava e trono de ossos.
  b.box(-18, 1, Z - 18, 18, 15, Z + 18, CARVE);
  b.box(-18, 16, Z - 18, 18, 16, Z + 18, M.OBSIDIAN);
  b.box(-3, 1, Z + 18, 3, 9, Z + 21, CARVE);
  b.box(-2, 0, Z - 14, 2, 0, Z + 21, M.CLOTHRED);
  for (const x of [-9, 9]) {
    b.box(x - 1, 0, Z - 16, x + 1, 0, Z + 15, M.LAVA);
    for (let z = Z - 14; z <= Z + 14; z += 7) {
      b.ring(x + Math.sign(x) * 4, z, 0, 1, 1, 15, M.OBSIDIAN);
      b.box(x + Math.sign(x) * 2, 5, z, x + Math.sign(x) * 2, 6, z, M.DWINDOW);
    }
  }
  b.box(-6, 1, Z - 18, 6, 1, Z - 12, M.OBSIDIAN);
  b.box(-4, 2, Z - 18, 4, 2, Z - 14, M.OBSIDIAN);
  b.box(-2, 3, Z - 18, 2, 8, Z - 17, M.BONE);
  b.box(-1, 3, Z - 16, 1, 3, Z - 16, M.CLOTHRED);
  for (const x of [-3, 3]) b.box(x, 3, Z - 17, x, 11, Z - 17, M.BONE);
  b.box(-1, 11, Z - 18, 1, 13, Z - 18, M.RUNE);
  for (const x of [-20, 20]) for (const z of [15, 30]) {
    b.ring(x, z, 0, 1, 1, 3, M.OBSIDIAN);
    b.set(x, 4, z, M.LAVA);
  }
  ossuary(b);
  const { dx, dz, r } = DEMON_YARD;
  // Dentes de obsidiana gravados no piso. Toda a área de esquiva fica livre.
  b.ring(dx, dz, 0, r + 1, 0, 0, M.DBRICK);
  b.ring(dx, dz, r - 1.5, r + 1, 0, 0, M.OBSIDIAN);
  b.ring(dx, dz, r - 0.5, r, 0, 0, M.RUNE);
  b.ring(dx, dz, 5, 6, 0, 0, M.ONYXBRICK);
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * i / 6;
    for (let d = 9; d <= r; d++) {
      const x = dx + Math.sin(a) * d, z = dz + Math.cos(a) * d;
      for (const s of [-1, 1]) {
        const w = s * (d - 9) / 3;
        b.set(x + Math.cos(a) * w, 0, z - Math.sin(a) * w, M.OBSIDIAN);
      }
      if (d === 10 || d === 13) b.set(x, 0, z, M.RUNE);
    }
  }
  return b;
}

/** O muro falso atrás do trono dá numa galeria de costelas. */
function ossuary(b: Blueprint) {
  b.box(-8, 1, -43, 9, 9, -33, M.DBRICK);
  b.box(-7, 1, -42, 8, 7, -34, CARVE);
  b.crown(-8, -43, 9, -33, 10, M.OBSIDIAN);
  b.box(5, 1, -34, 7, 4, -31, CARVE);
  b.box(5, 0, -34, 7, 0, -30, M.OBSIDIAN);
  b.box(6, 0, -36, 6, 0, -30, M.BONE);
  b.set(6, 5, -31, M.RUNE);
  for (const z of [-41, -38, -35]) {
    for (const s of [-1, 1]) {
      b.box(s * 4, 1, z, s * 4, 4, z, M.BONE);
      b.set(s * 4, 2, z, M.RUNE);
      for (let i = 1; i <= 3; i++) b.set(s * (4 - i), 4 + i, z, M.BONE);
    }
    b.set(0, 7, z, M.RUNE);
  }
  b.box(-1, 2, -43, 1, 5, -43, M.ROSE);
  reliquary(b, "bastilha", M.RUNE, M.OBSIDIAN);
}

/** Santuário de Elísia: três terraços, templo de cúpula dourada e ilhas no ar. */
function buildHoly(): Blueprint {
  const b = new Blueprint(HOLY_YARD.dz + HOLY_YARD.r + 2, -3, 72);
  const tiers = [[52, 3], [41, 6], [28, 9]];
  tiers.forEach(([r, y], i) => {
    b.ring(0, 0, 0, r, i ? tiers[i - 1][1] + 1 : 0, y, M.MBRICK);
    b.ring(0, 0, r - 1, r, y, y, M.GOLD);
    b.ring(0, 0, 0, r - 2, y, y, i === 2 ? M.MARBLE : M.MBRICK);
    // Escadarias nos quatro lados.
    for (let s = 1; s <= 3; s++) {
      const o = r + 3 - s + 1;
      const top = y - 3 + s;
      for (let a = -4; a <= 4; a++) for (let q = r - 3; q <= o; q++) {
        for (const [x, z] of [[a, q], [a, -q], [q, a], [-q, a]]) {
          b.box(x, Math.max(0, top - 2), z, x, top, z, Math.abs(a) === 4 ? M.GOLD : M.MARBLE);
        }
      }
    }
  });
  const column = (x: number, z: number, y: number, h: number) => {
    b.box(x - 1, y, z - 1, x + 1, y, z + 1, M.MBRICK);
    b.box(x, y + 1, z, x, y + h, z, M.MARBLE);
    b.box(x - 1, y + h, z - 1, x + 1, y + h, z + 1, M.GOLD);
  };
  // Colunata do primeiro terraço, aberta nas escadas.
  for (let k = 0; k < 32; k++) {
    const a = ((k + 0.5) / 32) * Math.PI * 2;
    const x = Math.round(Math.cos(a) * 47);
    const z = Math.round(Math.sin(a) * 47);
    if (Math.min(Math.abs(x), Math.abs(z)) > 7) column(x, z, 4, 9);
  }
  for (let z = -49; z <= 49; z++) for (let x = -49; x <= 49; x++) {
    const d = Math.hypot(x, z);
    if (d < 45.4 || d > 48.6 || Math.min(Math.abs(x), Math.abs(z)) < 9) continue;
    b.box(x, 14, z, x, 14, z, M.MBRICK);
    if (d > 47.6 || d < 46.3) b.set(x, 15, z, M.GOLD);
  }
  // Espelhos d'água e árvores douradas no segundo terraço.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.ring(sx * 25, sz * 25, 0, 4, 6, 6, M.FOUNT);
    b.ring(sx * 25, sz * 25, 4, 5, 7, 7, M.MARBLE);
    b.tree(sx * 33, sz * 17, 7, 5, M.BIRCH, M.GOLDLEAF);
    b.tree(sx * 17, sz * 33, 7, 5, M.BIRCH, M.GOLDLEAF);
    const tx = sx * 40;
    const tz = sz * 40;
    b.ring(tx, tz, 0, 6, -3, 4, M.MBRICK);
    b.tower(tx, tz, 4, 30, M.MBRICK, M.HOLYLAMP, M.GOLD, 13);
    b.ring(tx, tz, 7, 8, 26, 26, M.GOLD);
    for (const [x, z] of [[5, 0], [-5, 0], [0, 5], [0, -5], [6, 0], [-6, 0], [0, 6], [0, -6]]) b.set(tx + x, 26, tz + z, M.GOLD);
  }
  // Templo.
  for (let k = 0; k < 24; k++) {
    const a = ((k + 0.5) / 24) * Math.PI * 2;
    column(Math.round(Math.cos(a) * 23), Math.round(Math.sin(a) * 23), 10, 13);
  }
  b.ring(0, 0, 16, 25, 24, 25, M.MBRICK);
  b.ring(0, 0, 24, 25.5, 26, 26, M.GOLD);
  b.ring(0, 0, 16, 17.6, 10, 27, M.MBRICK);
  for (let k = 0; k < 16; k++) {
    const a = ((k + 0.5) / 16) * Math.PI * 2;
    for (let y = 14; y <= 20; y++) b.set(Math.cos(a) * 17.4, y, Math.sin(a) * 17.4, M.HOLYLAMP);
  }
  for (const [x0, z0, x1, z1] of [[-3, 14, 3, 19], [-3, -19, 3, -14], [14, -3, 19, 3], [-19, -3, -14, 3]]) b.box(x0, 10, z0, x1, 17, z1, CARVE);
  const D = 18;
  for (let y = 0; y <= D; y++) for (let z = -D; z <= D; z++) for (let x = -D; x <= D; x++) {
    const d = Math.sqrt(x * x + y * y + z * z);
    if (d > D + 0.2 || d < D - 1.6) continue;
    const rib = Math.floor((Math.atan2(z, x) / Math.PI + 1) * 8 + 0.08) !== Math.floor((Math.atan2(z, x) / Math.PI + 1) * 8 - 0.08);
    b.set(x, 27 + y, z, rib || y < 2 ? M.GOLD : M.MARBLE);
  }
  b.ring(0, 0, 0, 4, 45, 46, M.GOLD);
  for (let k = 0; k < 8; k++) b.box(Math.round(Math.cos((k / 4) * Math.PI) * 3), 47, Math.round(Math.sin((k / 4) * Math.PI) * 3), Math.round(Math.cos((k / 4) * Math.PI) * 3), 51, Math.round(Math.sin((k / 4) * Math.PI) * 3), M.MARBLE);
  b.box(-1, 47, -1, 1, 50, 1, M.HOLYLAMP);
  b.cone(0, 0, 5, 52, 12, M.GOLD);
  b.ring(0, 0, 0, 5, 10, 10, M.MBRICK);
  b.ring(0, 0, 0, 3, 11, 11, M.GOLD);
  b.box(0, 12, 0, 0, 14, 0, M.HOLYLAMP);
  // Ilhas suspensas.
  for (const [cx, cz, y, r] of [[-66, -18, 34, 9], [62, -34, 44, 11], [66, 26, 30, 8], [-58, 44, 48, 10], [4, -68, 38, 12]]) {
    for (let d = 0; d <= r; d++) b.ring(cx, cz, 0, r * Math.sqrt(1 - (d / (r + 0.5)) ** 1.4), y - d, y - d, d === 0 ? M.HOLY : M.LIME);
    b.tree(cx - 2, cz + 1, y + 1, 5, M.BIRCH, M.GOLDLEAF);
    b.box(cx + 3, y + 1, cz - 2, cx + 3, y + 5, cz - 2, M.MARBLE);
    b.set(cx + 3, y + 6, cz - 2, M.HOLYLAMP);
  }
  mirrorCrypt(b);
  // Rosa dos ventos embutida no mármore. Os lampiões ficam fora do círculo.
  const { dx, dz, r } = HOLY_YARD;
  b.box(-4, 0, 55, 4, 0, 60, M.MBRICK);
  b.ring(dx, dz, 0, r + 1, 0, 0, M.MBRICK);
  b.ring(dx, dz, r - 1, r, 0, 0, M.GOLD);
  b.ring(dx, dz, 6, 7, 0, 0, M.GOLD);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const length = i % 2 ? 10 : 15;
    for (let d = 1; d <= length; d++) {
      const x = dx + Math.sin(a) * d, z = dz + Math.cos(a) * d;
      for (const s of [-1, 1]) {
        const w = s * Math.min(d, length - d) * 0.36;
        b.set(x + w * Math.cos(a), 0, z - w * Math.sin(a), M.GOLD);
      }
      if (d === length) b.set(x, 0, z, M.HOLYLAMP);
    }
    if (i % 4) b.lampPost(dx + Math.round(20 * Math.sin(a)), dz + Math.round(20 * Math.cos(a)), M.MARBLE, M.HOLYLAMP);
  }
  return b;
}

/** Sob o espelho sudoeste. O fundo da fonte é o teto da cripta. */
function mirrorCrypt(b: Blueprint) {
  b.box(-28, 1, 22, -22, 5, 28, CARVE);
  b.ring(-25, 25, 2, 3, 5, 5, M.GLASS);
  for (const x of [-28, -22]) for (const z of [22, 28]) {
    b.box(x, 1, z, x, 5, z, M.GOLD);
    b.set(x, 3, z, M.HOLYLAMP);
  }
  for (const x of [-27, -23]) {
    b.box(x, 1, 21, x, 5, 21, M.STAINED);
    b.set(x, 4, 36, M.GOLD);
    b.set(x, 5, 36, M.STAINED);
  }
  for (let i = 1; i <= 3; i++) {
    const z = 37 - i;
    b.box(-26, 3 - i, z, -24, 3 - i, z, M.MARBLE);
    b.box(-26, 4 - i, z, -24, 3, z, CARVE);
    b.set(-25, 3 - i, z, M.GOLD);
  }
  b.box(-26, 1, 29, -24, 3, 33, CARVE);
  b.box(-25, 0, 29, -25, 0, 33, M.GOLD);
  for (const x of [-27, -23]) b.set(x, 2, 31, M.HOLYLAMP);
  reliquary(b, "santuario", M.GOLD, M.MARBLE);
}

export type Site = {
  id: "cidade" | "bastilha" | "santuario";
  name: string;
  line: string;
  biome: BiomeId;
  x: number;
  z: number;
  /** Altura da camada de piso. */
  y: number;
  /** Raio aplainado em volta. */
  flat: number;
  /** Raio em que a construção é protegida e tem nome no topo da tela. */
  r: number;
  build: () => Blueprint;
};

/**
 * As três construções únicas. Mudar x/z aqui leva junto o terreno, o bioma em
 * volta, a estrada e o marcador do mapa.
 */
export const SITES: Site[] = [
  { id: "cidade", name: "Valdória", line: "A cidade dos homens, atrás de muralha e fosso.", biome: "floresta", x: 512, z: 400, y: 63, flat: 112, r: 106, build: buildCity },
  { id: "bastilha", name: "Bastilha do Abismo", line: "O castelo do príncipe demônio.", biome: "trevas", x: 148, z: 330, y: 66, flat: 68, r: 62, build: buildDemon },
  { id: "santuario", name: "Santuário de Elísia", line: "Onde os celestiais ainda descem.", biome: "sagrado", x: 876, z: 330, y: 69, flat: 86, r: 84, build: buildHoly },
];

type Mini = { name: string; r: number; make: () => (rnd: () => number) => Blueprint };
const mini = (name: string, r: number, high: number, base: number, draw: (b: Blueprint, rnd: () => number) => void): Mini => ({
  name,
  r,
  make: () => (rnd) => {
    const b = new Blueprint(r, -1, high, base);
    draw(b, rnd);
    return b;
  },
});

const ruin = (wall: number, floor: number, light: number) => (b: Blueprint, rnd: () => number) => {
  for (let z = -6; z <= 6; z++) for (let x = -6; x <= 6; x++) {
    if (rnd() < 0.75) b.set(x, 0, z, floor);
    const edge = Math.max(Math.abs(x), Math.abs(z)) === 6;
    if (!edge || (Math.abs(x) < 2 && z === 6)) continue;
    const h = Math.floor(rnd() * 3 + (Math.abs(x) === 6 && Math.abs(z) === 6 ? 5 : 1));
    if (h > 0) b.box(x, 0, z, x, h, z, wall);
  }
  for (const x of [-3, 3]) for (const z of [-3, 3]) b.box(x, 1, z, x, 2 + Math.floor(rnd() * 5), z, wall);
  b.set(0, 1, -4, light);
};
const watch = (wall: number, win: number, roof: number) => (b: Blueprint) => {
  b.ring(0, 0, 0, 4, 0, 0, wall);
  b.tower(0, 0, 4, 15, wall, win, roof, 8);
  b.box(0, 1, 3, 1, 3, 5, CARVE);
  for (let i = 0; i < 40; i++) {
    const a = i * 0.42;
    b.set(Math.cos(a) * 2.2, 1 + Math.floor(i / 3), Math.sin(a) * 2.2, M.PLANK);
  }
  b.set(0, 12, 0, M.LAMP);
};
const cabin = (b: Blueprint, rnd: () => number) => {
  house(b, 0, 0, 4, 3, 1, { wall: M.LOG, beam: M.LOG, roof: M.ROOFBROWN, foot: M.COBBLE }, 0, rnd);
  b.box(6, 1, -2, 7, 2, 1, M.LOG);
};
const well = (b: Blueprint, x: number, z: number) => {
  b.ring(x, z, 1.2, 2, 0, 1, M.STONEBRICK);
  b.ring(x, z, 0, 1, 0, 0, M.FOUNT);
  for (const s of [-2, 2]) b.box(x + s, 2, z, x + s, 4, z, M.BEAM);
  b.box(x - 2, 4, z, x + 2, 4, z, M.PLANK);
  b.set(x, 3, z, M.LAMP);
  for (let i = 0; i <= 2; i++) b.box(x - 3, 5 + i, z - 2 + i, x + 3, 5 + i, z + 2 - i, M.ROOFRED);
};
const village = (b: Blueprint, rnd: () => number) => {
  b.ring(0, 0, 1, 4.5, 0, 0, M.COBBLE);
  well(b, 0, 0);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.3;
    const x = Math.round(Math.cos(a) * 14);
    const z = Math.round(Math.sin(a) * 14);
    const alongX = Math.abs(x) > Math.abs(z), w = 3 + (k % 2);
    const door = alongX ? (x > 0 ? 3 : 2) : z > 0 ? 1 : 0;
    const dx = x - (alongX ? Math.sign(x) * (w + 1) : 0);
    const dz = z - (alongX ? 0 : Math.sign(z) * 4);
    const length = Math.hypot(dx, dz);
    for (let i = 4; i <= Math.ceil(length); i++) {
      const t = Math.min(1, i / length);
      b.ring(Math.round(dx * t), Math.round(dz * t), 0, 1, 0, 0, M.COBBLE);
    }
    house(b, x, z, w, 3, 1 + (k % 2), STYLES[k % STYLES.length], door, rnd);
  }
  for (const [x, z] of [[5, 5], [-5, -5], [5, -5], [-5, 5]]) b.lampPost(x, z, M.BEAM);
};
const pyramid = (b: Blueprint) => {
  for (let i = 0; i <= 13; i++) b.box(-14 + i, i, -14 + i, 14 - i, i, 14 - i, M.SANDSTONE);
  b.set(0, 14, 0, M.GOLD);
  b.box(-5, 1, -5, 5, 5, 5, CARVE);
  b.box(-1, 1, 6, 1, 4, 14, CARVE);
  for (const x of [-2, 2]) b.box(x, 1, 13, x, 7, 13, M.LIME);
  for (const x of [-4, 4]) for (const z of [-4, 4]) b.set(x, 3, z, M.LAMP);
  b.box(-1, 1, -4, 1, 1, -3, M.GOLD);
};
const oasis = (b: Blueprint, rnd: () => number) => {
  b.ring(0, 0, 0, 5, -1, -1, M.SAND);
  b.ring(0, 0, 0, 4, 0, 0, M.FOUNT);
  b.ring(0, 0, 4.4, 6.6, 0, 0, M.GRASS);
  for (let k = 0; k < 4; k++) {
    const a = k * 1.6 + rnd();
    const x = Math.round(Math.cos(a) * 6);
    const z = Math.round(Math.sin(a) * 6);
    b.box(x, 1, z, x, 6, z, M.LOG);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 0; i < 4; i++) b.set(x + dx * i, 7 - (i > 2 ? 1 : 0), z + dz * i, M.LEAF);
  }
  for (let i = 0; i <= 3; i++) b.box(-11 + i, 1 + i, 6, -5 - i, 1 + i, 11, M.CLOTHRED);
  b.box(-10, 1, 6, -6, 1, 11, CARVE);
};
const obelisks = (m: number, light: number) => (b: Blueprint) => {
  b.ring(0, 0, 0, 7, 0, 0, m);
  for (let k = 0; k < 6; k++) {
    const x = Math.round(Math.cos((k / 3) * Math.PI) * 6);
    const z = Math.round(Math.sin((k / 3) * Math.PI) * 6);
    b.box(x, 1, z, x, 4 + (k % 3) * 2, z, m);
  }
  b.box(-1, 1, -1, 1, 1, 1, m);
  b.set(0, 2, 0, light);
};
const stilts = (b: Blueprint, rnd: () => number) => {
  const up = new Blueprint(8, 0, 14);
  house(up, 0, 0, 4, 3, 1, { wall: M.PLANK, beam: M.DEADLOG, roof: M.HAY, foot: M.PLANK }, 0, rnd);
  for (let y = 0; y < 14; y++) for (let z = -8; z <= 8; z++) for (let x = -8; x <= 8; x++) if (up.at(x, y, z)) b.set(x, y + 4, z, up.at(x, y, z));
  b.box(-6, 4, 4, 6, 4, 6, M.PLANK);
  for (const x of [-5, 0, 5]) for (const z of [-3, 3, 6]) b.box(x, 0, z, x, 4, z, M.DEADLOG);
  for (let i = 0; i < 4; i++) b.box(5 - i, 0, 7, 5 - i, i + 1, 7, M.PLANK);
};
const graves = (b: Blueprint, rnd: () => number) => {
  for (let z = -7; z <= 7; z++) for (let x = -8; x <= 8; x++) if ((Math.abs(x) === 8 || Math.abs(z) === 7) && Math.abs(x) > 1) b.box(x, 0, z, x, x % 3 ? 1 : 2, z, x % 3 ? M.DARKLOG : M.COBBLE);
  for (let z = -5; z <= 5; z += 3) for (let x = -6; x <= 6; x += 3) if (x && rnd() < 0.8) b.box(x, 0, z, x, 1 + (rnd() < 0.3 ? 1 : 0), z, M.COBBLE);
  b.set(0, 1, -5, M.LAMP);
};
const igloo = (b: Blueprint) => {
  for (let y = 0; y <= 5; y++) {
    const r = Math.sqrt(30 - y * y);
    b.ring(0, 0, 0, r, y, y, y % 2 ? M.SNOW : M.ICE);
    if (y && y < 5) b.ring(0, 0, 0, r - 1.6, y, y, CARVE);
  }
  b.box(-1, 1, 3, 1, 3, 8, CARVE);
  for (const x of [-2, 2]) b.box(x, 0, 5, x, 3, 8, M.ICE);
  b.box(-2, 4, 5, 2, 4, 8, M.ICE);
  b.set(0, 1, 0, M.LAMP);
};
const altar = (b: Blueprint) => {
  b.ring(0, 0, 0, 8, 0, 0, M.DBRICK);
  b.ring(0, 0, 4, 5, 0, 0, M.RUNE);
  b.box(-1, 1, -1, 1, 1, 1, M.OBSIDIAN);
  b.set(0, 2, 0, M.LAVA);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    for (let i = 0; i < 9; i++) b.set(Math.cos(a) * (7.5 - (i * i) / 18), 1 + i, Math.sin(a) * (7.5 - (i * i) / 18), i > 6 ? M.BONE : M.OBSIDIAN);
  }
};
const shrine = (b: Blueprint) => {
  b.box(-7, 0, -9, 7, 0, 9, M.MBRICK);
  b.box(-6, 1, -8, 6, 1, 8, M.MARBLE);
  for (const x of [-5, 5]) for (let z = -7; z <= 7; z += 3) b.box(x, 2, z, x, 8, z, M.MARBLE);
  b.box(-6, 9, -8, 6, 9, 8, M.MBRICK);
  for (let i = 0; i <= 6; i++) b.box(-6 + i, 10 + (i >> 1), -8, 6 - i, 10 + (i >> 1), 8, i % 2 ? M.MBRICK : M.GOLD);
  b.box(0, 2, -5, 0, 4, -5, M.HOLYLAMP);
};
const forge = (b: Blueprint, rnd: () => number) => {
  ruin(M.BASALT, M.OBSIDIAN, M.LAVA)(b, rnd);
  b.ring(0, 0, 0, 2, 0, 0, M.LAVA);
  b.box(3, 1, -5, 5, 11, -3, M.CLAY);
  b.box(4, 11, -4, 4, 11, -4, M.LAVA);
};
const spire = (m: number, light: number) => (b: Blueprint, rnd: () => number) => {
  for (let k = 0; k < 7; k++) {
    const x = Math.round((rnd() - 0.5) * 11);
    const z = Math.round((rnd() - 0.5) * 11);
    b.cone(x, z, 1.8, 0, 6 + Math.floor(rnd() * 11), m);
  }
  b.set(0, 1, 0, light);
};

/** Obras menores das fronteiras. A primeira de cada par é a mais frequente. */
const nursery = (b: Blueprint, rnd: () => number) => {
  b.ring(0, 0, 0, 10, 0, 0, M.MULCH);
  house(b, 0, -3, 4, 3, 1, { wall: M.PINEPLANK, beam: M.LOG, roof: M.MOSS, foot: M.MOSSBRICK }, 0, rnd);
  b.box(0, 4, -6, 0, 4, 0, M.BEAM);
  for (const x of [-4, 4]) {
    b.box(x-1, 1, 3, x+1, 1, 7, M.BEAM);
    b.box(x, 1, 4, x, 1, 6, M.MULCH);
    for (const z of [4, 6]) b.set(x, 2, z, rnd() < 0.6 ? M.HEDGE : M.GLOW);
    b.tree(x*2, -1, 1, 8, M.LOG, M.LEAF);
  }
};
const treetop = (b: Blueprint, rnd: () => number) => {
  b.ring(0, 0, 0, 12, 0, 0, M.MULCH);
  b.box(-6, 8, -6, 6, 8, 4, M.PINEPLANK);
  for (let y = 1; y <= 8; y++) b.box(-1, 0, 12-y, 1, y, 12-y, M.LOG);
  for (const x of [-5, 5]) for (const z of [-5, 3]) {
    b.box(x, 1, z, x, 14, z, M.LOG);
    b.tree(x, z, 14, 4 + Math.floor(rnd()*4), M.LOG, M.LEAF);
    b.set(x, 12, z, M.GLOW);
  }
  b.box(-6, 15, -6, 6, 15, 4, M.MOSS);
  b.box(-3, 9, -4, 3, 10, -4, M.SHELF);
};
const quarry = (b: Blueprint, rnd: () => number) => {
  b.ring(0, 0, 0, 9, 0, 0, M.BLUE_SLATE);
  for (let x = -6; x <= 6; x += 3) {
    b.box(x-1, 1, -6, x+1, 2+Math.floor(rnd()*4), -3, M.BLUE_SLATE);
    b.box(x-1, 1, -2, x+1, 1, 0, M.SLATEBRICK);
  }
  for (const x of [-5, 5]) b.box(x, 1, 3, x, 7, 3, M.BEAM);
  b.box(-7, 8, 3, 7, 8, 3, M.BEAM);
  b.box(2, 4, 3, 2, 7, 3, M.IRONBLOCK);
  b.box(1, 2, 2, 3, 3, 4, M.BLUE_SLATE);
  b.set(-5, 6, 4, M.LAMP);
};
const tollgate = (b: Blueprint) => {
  b.box(-2, 0, -14, 2, 0, 14, M.BLUE_SLATE);
  for (const x of [-8, 8]) {
    b.ring(x, 0, 0, 5, 0, 0, M.BLUE_SLATE);
    b.tower(x, 0, 4, 16, M.GNEISSBRICK, M.GLASS, M.BLUE_SLATE, 6);
    b.box(x-1, 1, 2, x+1, 4, 5, CARVE);
    b.lampPost(x/2, 5, M.CARVED);
  }
  for (let i = 0; i < 4; i++) b.box(-6+i, 6+i, -2, 6-i, 6+i, 2, M.BLUE_SLATE);
  b.box(-2, 6, -2, 2, 8, 2, CARVE);
  b.set(0, 9, 2, M.GOLD);
};
const facets = (b: Blueprint, rnd: () => number) => {
  obelisks(M.QUARTZBRICK, M.PRISM)(b);
  for (const x of [-4, 4]) for (const z of [-4, 4]) {
    b.cone(x, z, 2, 1, 5+Math.floor(rnd()*6), M.PRISM);
    b.set(x, 1, z+2, M.AMETHYST);
  }
};
const lens = (b: Blueprint) => {
  b.ring(0, 0, 0, 12, 0, 0, M.ONYXBRICK);
  for (const x of [-8, 8]) {
    b.ring(x, 0, 0, 2, 1, 12, M.QUARTZBRICK);
    b.ring(x, 0, 0, 2, 13, 13, M.GOLD);
  }
  // A lente se vê de frente ao chegar pelo sul.
  for (let x = -9; x <= 9; x++) for (let y = -9; y <= 9; y++) {
    const d = Math.hypot(x, y);
    if (d <= 9) b.box(x, y+14, -1, x, y+14, 1, d > 7.4 ? M.GOLD : d < 3 ? M.AMETHYST : M.PRISM);
  }
  b.ring(0, 0, 0, 3, 1, 1, M.PRISM);
  b.set(0, 2, 0, M.HOLYLAMP);
};
const roundhouses = (b: Blueprint, rnd: () => number) => {
  b.ring(0, 0, 0, 11, 0, 0, M.OCHRE);
  for (const x of [-5, 5]) {
    const h = rnd() < 0.5 ? 4 : 6;
    b.ring(x, -2, 3, 4, 1, h, M.OCHRE);
    b.ring(x, -2, 3, 4, h-1, h-1, M.REDBRICK);
    b.box(x-1, 1, 0, x+1, 3, 3, CARVE);
    b.cone(x, -2, 5, h+1, 5, M.HAY);
    b.set(x, h, -2, M.LAMP);
  }
  well(b, 0, 6);
};
const granary = (b: Blueprint) => {
  b.box(-9, 0, -6, 9, 0, 6, M.OCHRE);
  for (let y = 1; y <= 4; y++) b.box(-2, 0, 10-y, 2, y, 10-y, M.SANDBRICK);
  b.box(-9, 4, -6, 9, 4, 5, M.PLANK);
  for (const x of [-8, 0, 8]) for (const z of [-5, 5]) {
    b.box(x, 1, z, x, 10, z, M.LOG);
    b.set(x, 8, z, M.LAMP);
  }
  for (const x of [-5, 5]) b.box(x-2, 5, -4, x+2, 7, 2, M.HAY);
  for (let t = 0; t <= 6; t++) b.box(-10, 11+t, -7+t, 10, 11+t, 7-t, t%2 ? M.OCHRE : M.CLAY);
};
const fishery = (b: Blueprint, rnd: () => number) => {
  b.ring(0, 0, 0, 10, 0, 0, M.BLUE_PEAT);
  b.box(-7, 0, -5, 7, 0, 5, M.FOUNT);
  stilts(b, rnd);
  b.box(0, 8, -3, 0, 8, 3, M.MANGROVE);
  for (const x of [-6, 6]) {
    b.box(x, 4, 5, x, 8, 5, M.MANGROVE);
    b.set(x, 9, 5, M.GLOW);
    b.box(x, 6, 0, x, 6, 4, M.BEAM);
    b.box(x, 1, 0, x, 5, 0, M.MANGROVE);
  }
};
const beacon = (b: Blueprint) => {
  b.ring(0, 0, 0, 11, 0, 0, M.BLUE_PEAT);
  for (let y = 0; y < 18; y++) {
    const r = 6 - Math.floor(y/6);
    b.ring(0, 0, r-1, r, y, y, y%6 < 3 ? M.MANGROVEPLANK : M.MBRICK);
  }
  b.box(-1, 1, 4, 1, 5, 7, CARVE);
  b.ring(0, 0, 0, 6, 18, 18, M.MANGROVEPLANK);
  b.ring(0, 0, 4, 4, 19, 23, M.GLASS);
  b.ring(0, 0, 0, 1, 19, 23, M.GLOW);
  b.cone(0, 0, 6, 24, 5, M.ROOFBLUE);
  for (const x of [-5, 5]) b.lampPost(x, 7, M.MANGROVE, M.GLOW);
};
const weighhouse = (b: Blueprint, rnd: () => number) => {
  house(b, 0, -3, 6, 3, 1, { wall: M.SALT, beam: M.BEAM, roof: M.ROOFRED, foot: M.TILE }, 0, rnd);
  b.box(0, 4, -6, 0, 4, 0, M.BEAM);
  for (const x of [-5, 5]) {
    b.box(x-2, 0, 3, x+2, 1, 7, M.TILE);
    b.cone(x, 5, 2, 2, rnd() < 0.5 ? 2 : 4, M.SALT);
  }
  b.lampPost(2, 2, M.BEAM);
};
const saltGallery = (b: Blueprint) => {
  b.box(-7, 0, -11, 7, 0, 11, M.SALT);
  for (const x of [-5, 5]) b.box(x-1, 0, -9, x+1, 0, 9, M.FOUNT);
  for (const z of [-9, -3, 3, 9]) {
    for (const s of [-1, 1]) {
      b.box(s*7-1, 1, z-1, s*7+1, 7, z+1, M.SALT);
      for (let h = 0; h < 7; h++) b.box(s*(7-h)-1, 8+h, z-1, s*(7-h)+1, 8+h, z+1, M.QUARTZBRICK);
    }
    b.set(0, 13, z, M.HOLYLAMP);
  }
  b.box(-1, 15, -10, 1, 15, 10, M.SALT);
};
const teaHouse = (b: Blueprint, rnd: () => number) => {
  house(b, 0, -2, 5, 4, 1, { wall: M.PLASTER, beam: M.BEAM, roof: M.ROOFRED, foot: M.AMBER }, 0, rnd);
  b.box(0, 4, -6, 0, 4, 2, M.BEAM);
  for (const x of [-6, 6]) {
    b.tree(x, 5, 1, 7, M.BIRCH, M.GOLDLEAF);
    b.box(x/2, 1, 4, x/2, 1, 8, M.OAKPANEL);
    b.set(x/2, 2, 6, M.LAMP);
  }
};
const amberGarden = (b: Blueprint, rnd: () => number) => {
  b.ring(0, 0, 0, 13, 0, 0, M.MOSS);
  b.ring(0, 0, 4, 7, 0, 0, M.FOUNT);
  b.box(-1, 1, 3, 1, 1, 8, M.BEAM);
  b.tree(0, 0, 1, 14, M.HOLYLOG, M.GOLDLEAF);
  for (const x of [-9, 9]) for (const z of [-6, 6]) b.tree(x, z, 1, 6+Math.floor(rnd()*5), M.BIRCH, M.GOLDLEAF);
  for (const x of [-3, 3]) b.box(x, 0, 9, x, 8, 9, M.AMBER);
  b.box(-5, 8, 9, 5, 8, 9, M.BEAM);
  b.box(-6, 9, 8, 6, 9, 10, M.ROOFRED);
  b.set(0, 7, 9, M.HOLYLAMP);
};

/** Mini construções sorteadas pelo mundo, por bioma. */
export const MINIS: Record<BiomeId, Mini[]> = {
  mata: [mini("Viveiro de ervas", 12, 15, M.MULCH, nursery), mini("Mirante do dossel", 13, 26, M.LOG, treetop)],
  pedral: [mini("Pedreira azul", 10, 10, M.BLUE_SLATE, quarry), mini("Portão dos canteiros", 15, 28, M.BLUE_SLATE, tollgate)],
  prisma: [mini("Pátio das facetas", 10, 13, M.QUARTZBRICK, facets), mini("Lente de ametista", 13, 25, M.ONYXBRICK, lens)],
  savana: [mini("Povoado de barro", 12, 14, M.OCHRE, roundhouses), mini("Celeiro da estação seca", 13, 19, M.OCHRE, granary)],
  brejoazul: [mini("Pesqueiro de turfa", 11, 20, M.MANGROVE, fishery), mini("Farol da maré azul", 12, 31, M.BLUE_PEAT, beacon)],
  salinas: [mini("Casa da balança", 11, 15, M.SALT, weighhouse), mini("Galeria de sal", 15, 17, M.SALT, saltGallery)],
  outono: [mini("Casa de chá", 12, 15, M.COBBLE, teaHouse), mini("Jardim do âmbar", 15, 19, M.MOSSBRICK, amberGarden)],
  floresta: [mini("Vila", 21, 20, M.COBBLE, village), mini("Cabana", 9, 14, M.COBBLE, cabin), mini("Torre de vigia", 7, 32, M.COBBLE, watch(M.COBBLE, M.WINDOW, M.ROOFRED)), mini("Ruína", 7, 12, M.COBBLE, ruin(M.COBBLE, M.BRICK, M.LAMP)), mini("Círculo de pedra", 8, 12, M.STONE, obelisks(M.STONE, M.CRYSTAL))],
  pantano: [mini("Palafita", 9, 22, M.DEADLOG, stilts), mini("Cemitério", 9, 6, M.COBBLE, graves), mini("Ruína afundada", 7, 12, M.COBBLE, ruin(M.COBBLE, M.COBBLE, M.LAMP))],
  deserto: [mini("Pirâmide", 15, 18, M.SANDSTONE, pyramid), mini("Oásis", 12, 12, M.SAND, oasis), mini("Ruína do deserto", 7, 12, M.SANDSTONE, ruin(M.SANDSTONE, M.SANDSTONE, M.LAMP)), mini("Obeliscos", 8, 12, M.SANDSTONE, obelisks(M.LIME, M.GOLD))],
  gelo: [mini("Iglu", 9, 8, M.ICE, igloo), mini("Torre congelada", 7, 32, M.STONE, watch(M.BRICK, M.CRYSTAL, M.ROOFBLUE)), mini("Agulhas de cristal", 8, 20, M.ICE, spire(M.CRYSTAL, M.CRYSTAL))],
  trevas: [mini("Altar profano", 9, 12, M.DBRICK, altar), mini("Torre sombria", 7, 32, M.DBRICK, watch(M.DBRICK, M.DWINDOW, M.OBSIDIAN)), mini("Cemitério", 9, 6, M.DBRICK, graves)],
  sagrado: [mini("Templo", 10, 16, M.MBRICK, shrine), mini("Círculo de luz", 8, 12, M.LIME, obelisks(M.MARBLE, M.HOLYLAMP)), mini("Ruína clara", 7, 12, M.LIME, ruin(M.MARBLE, M.MBRICK, M.HOLYLAMP))],
  vulcao: [mini("Forja abandonada", 7, 14, M.BASALT, forge), mini("Garras de obsidiana", 8, 20, M.BASALT, spire(M.OBSIDIAN, M.LAVA))],
};

/** Fortim com pátio, portão, adarve acessível por duas escadas e salão ao fundo. */
const fort = (b: Blueprint, rnd: () => number) => {
  const blue = rnd() < 0.5;
  const roof = blue ? M.ROOFBLUE : M.ROOFRED;
  const flag = blue ? M.CLOTHBLUE : M.CLOTHRED;
  b.box(-10, 0, -10, 10, 0, 10, M.COBBLE);
  b.box(-8, 0, -8, 8, 0, 8, M.GRASS);
  b.box(-2, 0, -3, 2, 0, 13, M.BRICK);
  b.shell(-10, 1, -10, 10, 5, 10, M.BRICK);
  b.crown(-10, -10, 10, 10, 6, M.COBBLE);
  b.box(-2, 1, 10, 2, 3, 10, CARVE);
  b.box(-1, 4, 10, 1, 4, 10, CARVE);
  b.set(0, 5, 10, M.GOLD);
  b.box(-9, 5, 8, 9, 5, 9, M.PLANK);
  for (const side of [-1, 1]) {
    const x = side * 10;
    for (const z of [-10, 10]) {
      b.ring(x, z, 0, 3, 0, 0, M.COBBLE);
      b.tower(x, z, 3, z < 0 ? 13 : 9, M.BRICK, M.WINDOW, z < 0 ? roof : 0, 5);
      b.box(x - side * 2, 1, z - Math.sign(z) * 2, x - side * 2, 3, z - Math.sign(z) * 2, CARVE);
    }
    const a = side * 5;
    for (let i = 1; i <= 5; i++) b.box(a - 1, 1, 2 + i, a + 1, i, 2 + i, M.COBBLE);
    b.box(a, 6, 9, a, 12, 9, M.BEAM);
    b.box(a + 1, 10, 9, a + 3, 12, 9, flag);
    b.set(a + 1, 9, 9, flag);
    b.set(side * 3, 0, 12, M.COBBLE);
    b.lampPost(side * 3, 12, M.BEAM);
  }
  house(b, 0, -6, 5, 3, 2, { wall: M.TIMBER, beam: M.BEAM, foot: M.BRICK, roof }, 0, rnd);
  b.box(0, 8, -6, 0, 11, -6, M.BEAM);
};

/** Moinho sobre estacas. A roda, o passadiço e o canal continuam na mesma grade. */
const mill = (b: Blueprint, rnd: () => number) => {
  b.box(-8, 0, -6, 8, 0, 6, M.MUD);
  b.box(4, 0, -8, 7, 0, 8, M.FOUNT);
  for (const x of [-6, -2, 2]) for (const z of [-4, 0, 5]) b.box(x, 0, z, x, 2, z, M.DEADLOG);
  b.box(-7, 3, -5, 3, 3, 6, M.PLANK);
  b.shell(-6, 4, -4, 2, 7, 3, M.TIMBER);
  b.box(-3, 4, 3, -1, 6, 3, CARVE);
  for (const x of [-6, 2]) {
    b.box(x, 4, -4, x, 7, -4, M.DEADLOG);
    b.box(x, 4, 3, x, 7, 3, M.DEADLOG);
    b.lampPost(x, 5, M.BEAM, M.GLOW);
  }
  for (let i = 0; i < 3; i++) b.box(-3, 0, 9 - i, -1, 1 + i, 9 - i, M.PLANK);
  for (let i = 0; i <= 5; i++) b.box(-7 + i, 8 + i, -5, 3 - i, 8 + i, 4, i % 2 ? M.ROOFBROWN : M.HAY);
  b.box(2, 5, 0, 7, 5, 0, M.BEAM);
  const angle = rnd() * Math.PI / 4;
  for (let i = 0; i < 8; i++) {
    const a = angle + i * Math.PI / 4;
    for (let r = 0; r <= 4; r += 0.5) b.set(5, 5 + r * Math.sin(a), r * Math.cos(a), M.DEADLOG);
    const y = 5 + Math.round(4 * Math.sin(a));
    const z = Math.round(4 * Math.cos(a));
    b.box(4, y, z, 6, y, z, M.PLANK);
  }
  for (let i = 0; i < 48; i++) b.set(5, 5 + 3.5 * Math.sin(i * Math.PI / 24), 3.5 * Math.cos(i * Math.PI / 24), M.BEAM);
};

/** Pouso de caravanas, com cisterna aberta e tendas listradas. */
const caravan = (b: Blueprint, rnd: () => number) => {
  b.box(-9, 0, -8, 9, 0, 8, M.SANDSTONE);
  b.shell(-9, 1, -8, 9, 2, 8, M.CLAY);
  b.box(-2, 1, 8, 2, 2, 8, CARVE);
  b.box(-4, 7, 7, 4, 8, 8, M.LIME);
  b.ring(0, -2, 0, 3, 0, 0, M.MBRICK);
  b.ring(0, -2, 0, 2, 0, 0, M.FOUNT);
  const shade = rnd() < 0.5 ? M.CLOTHRED : M.CLOTHBLUE;
  for (const side of [-1, 1]) {
    const x = side * 6;
    b.box(x - 2, 1, 7, x + 2, 9, 8, M.SANDSTONE);
    b.box(x - 3, 10, 6, x + 3, 10, 9, M.LIME);
    b.box(x - 1, 5, 9, x + 1, 9, 9, shade);
    b.set(x, 7, 9, M.GOLD);
    b.set(x - 2 * side, 6, 8, M.LAMP);
    for (const z of [-6, 4]) for (const dx of [-2, 2]) b.box(x + dx, 1, z, x + dx, 4, z, M.BEAM);
    b.box(x, 5, -6, x, 5, 4, M.BEAM);
    for (let z = -6; z <= 4; z++) {
      const y = z % 5 === 0 ? 6 : 5;
      b.box(x - 3, y, z, x + 3, y, z, z % 2 ? shade : M.PLASTER);
    }
    b.box(x - 1, 1, -3, x + 1, 1, 1, M.PLANK);
    b.box(x, 2, -2, x + 1, 2, -1, M.HAY);
  }
};

/** Abrigo alpino, com vigas inclinadas, chaminé e átrio de gelo. */
const snowHall = (b: Blueprint, rnd: () => number) => {
  b.box(-6, 0, -8, 6, 0, 8, M.COBBLE);
  b.box(-5, 0, -7, 5, 0, 7, M.PLANK);
  b.shell(-6, 1, -8, 6, 4, 8, M.LOG);
  b.box(-1, 1, 8, 1, 4, 8, CARVE);
  for (let i = 0; i <= 7; i++) {
    const y = i + 4;
    for (const z of [-8, 8]) b.box(-7 + i, y, z, 7 - i, y, z, M.TIMBER);
    for (const side of [-1, 1]) {
      const x = side * (7 - i);
      b.box(x, y, -9, x, y, 9, M.ROOFBLUE);
      b.box(x, y + 1, -9, x, y + 1, 9, M.SNOW);
    }
  }
  for (const x of [-3, 3]) {
    b.box(x, 2, 8, x, 3, 8, M.WINDOW);
    b.box(x, 1, 9, x, 5, 9, M.ICE);
    b.set(x, 6, 9, M.CRYSTAL);
  }
  b.box(-3, 5, 9, 3, 5, 9, M.BIRCH);
  b.box(0, 7, 8, 0, 9, 8, M.CRYSTAL);
  const x = rnd() < 0.5 ? -3 : 3;
  b.box(x - 1, 1, -6, x + 1, 13, -5, M.COBBLE);
  b.box(x - 1, 1, -4, x + 1, 1, -4, M.BRICK);
  b.set(x, 2, -4, M.LAMP);
};

/** Costelas de uma fera antiga formam uma nave sobre uma estrada de basalto. */
const boneVault = (b: Blueprint, rnd: () => number) => {
  b.box(-6, 0, -9, 6, 0, 9, M.DBRICK);
  b.box(-2, 0, -9, 2, 0, 9, M.OBSIDIAN);
  for (let z = -8; z <= 8; z += 4) {
    const h = z === 0 ? 10 : 10 - Math.abs(z) / 4;
    for (const side of [-1, 1]) {
      const x = side * 6;
      b.box(x - 1, 0, z - 1, x + 1, 2, z + 1, M.OBSIDIAN);
      b.set(x, 2, z + 1, M.RUNE);
      const broken = z !== 0 && rnd() < 0.3;
      for (let i = 0; i <= (broken ? 2 : 6); i++) {
        const a = side * (6 - i);
        b.box(a, i === 0 ? 3 : h - 6 + i, z, a, h - 5 + i, z + 1, M.BONE);
      }
    }
  }
  b.box(-1, 1, -7, 1, 2, -6, M.OBSIDIAN);
  b.set(0, 3, -6, M.GLOOMCAP);
};

/** Campanário aberto de Elísia, com sino suspenso e escadaria circular. */
const belfry = (b: Blueprint, rnd: () => number) => {
  for (let i = 0; i <= 2; i++) b.ring(0, 0, 0, 8 - i, i, i, i === 1 ? M.MBRICK : M.MARBLE);
  for (const x of [-4, 4]) for (const z of [-4, 4]) {
    b.box(x - 1, 3, z - 1, x + 1, 3, z + 1, M.MBRICK);
    b.box(x, 4, z, x, 11, z, M.MARBLE);
    b.box(x - 1, 12, z - 1, x + 1, 12, z + 1, M.GOLD);
    b.set(x, 4, z, M.HOLYLAMP);
  }
  b.box(-5, 13, -5, 5, 13, 5, M.MBRICK);
  b.cone(0, 0, 6, 14, 5, rnd() < 0.5 ? M.ROOFBLUE : M.MARBLE);
  b.box(0, 19, 0, 0, 21, 0, M.GOLD);
  b.set(0, 22, 0, M.HOLYLAMP);
  b.box(0, 9, 0, 0, 12, 0, M.BEAM);
  b.ring(0, 0, 0, 1, 8, 10, M.GOLD);
  b.ring(0, 0, 1, 2, 7, 8, M.GOLD);
  b.set(0, 7, 0, M.GOLD);
  b.set(0, 6, 0, M.HOLYLAMP);
};

/** Fundição com duas chaminés, bica de lava e passagem central de pedra. */
const smelter = (b: Blueprint, rnd: () => number) => {
  b.box(-8, 0, -7, 8, 0, 7, M.BASALT);
  b.box(-2, 0, -7, 2, 0, 7, M.DBRICK);
  for (const side of [-1, 1]) {
    const x = side * 5;
    const h = 12 + Math.floor(rnd() * 5);
    b.box(x - 2, 1, -6, x + 2, 6, -2, M.OBSIDIAN);
    b.box(x - 1, 7, -5, x + 1, h, -3, M.CLAY);
    for (const y of [6, 9, h]) b.box(x - 2, y, -6, x + 2, y, -2, M.DBRICK);
    b.set(x, h, -4, M.LAVA);
    b.box(x - 1, 2, -2, x + 1, 3, -2, M.DWINDOW);
    b.box(x, 0, -1, x, 2, -1, M.LAVA);
    b.box(x, 0, 0, x, 0, 6, M.LAVA);
    for (const i of [-1, 1]) b.box(x + i, 1, -1, x + i, 1, 6, M.OBSIDIAN);
    b.lampPost(side * 3, 5, M.BASALT, M.RUNE);
  }
  b.box(-3, 6, -5, 3, 7, -3, M.DBRICK);
  b.set(0, 5, -4, M.LAMP);
};

/** Tabela separada para nunca mudar o sorteio original de MINIS. */
export const LANDMARKS: Record<CoreBiomeId, Mini> = {
  floresta: mini("Forte do Carvalho", 16, 24, M.COBBLE, fort),
  pantano: mini("Moinho do Brejo", 10, 15, M.DEADLOG, mill),
  deserto: mini("Pouso das Caravanas", 11, 12, M.SANDSTONE, caravan),
  gelo: mini("Salão da Geada", 10, 15, M.COBBLE, snowHall),
  trevas: mini("Ossário das Feras", 10, 13, M.BASALT, boneVault),
  sagrado: mini("Campanário de Elísia", 9, 24, M.MARBLE, belfry),
  vulcao: mini("Fundição dos Gêmeos", 10, 18, M.BASALT, smelter),
};
