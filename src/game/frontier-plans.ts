import { M } from "@/game/blocks";
import type { FrontierId } from "@/game/content";
import { Blueprint, CARVE } from "@/game/structures";

type Monument = { name: string; r: number; plan: () => Blueprint };

function monument(name: string, r: number, high: number, base: number, draw: (b: Blueprint) => void): Monument {
  return { name, r, plan: () => {
    const b = new Blueprint(r, 0, high, base);
    draw(b);
    return b;
  } };
}

const sides = [-1, 1];

/** Escadaria voltada para a clareira ao sul. O último degrau já é o patamar. */
function stair(b: Blueprint, x: number, z: number, w: number, h: number, m: number) {
  for (let y = 1; y <= h; y++) b.box(x - w, 0, z + h - y, x + w, y, z + h - y, m);
}

/** Três cabanas dividem a varanda de uma árvore oca. */
function canopy(b: Blueprint) {
  b.ring(0, 0, 0, 25, 0, 0, M.MULCH);
  b.box(-2, 0, -30, 2, 0, 30, M.PATH);
  b.box(-23, 0, -2, 23, 0, 2, M.PATH);
  for (const i of sides) for (const j of sides) {
    // Sapopemas, galhos e copas em alturas diferentes.
    for (let t = 0; t < 10; t++) {
      const x = i * (t + 2), z = j * (t + 2);
      b.box(x - 1, 1, z - 1, x + 1, 10 - t, z + 1, M.LOG);
      b.box(x - 1, 15 + t, z - 1, x + 1, 18 + t, z + 1, M.LOG);
    }
    const y = 26 + 2 * i + j;
    for (let dy = -3; dy <= 3; dy++) b.ring(11*i, 11*j, 0, 10 - dy*dy/2, y+dy, y+dy, M.LEAF);
    for (const d of [4, 9, 13]) {
      b.box(i*d, y-d, j*18, i*d, y, j*18, M.SWAMPLEAF);
      b.set(i*d, y-d-1, j*18, M.GLOW);
    }
    b.tree(18*i, 15*j, 1, 9, M.BIRCH, M.LEAF);
  }
  b.ring(0, 0, 0, 10, 10, 10, M.PLANK);
  b.box(-18, 10, -2, 18, 10, 2, M.PLANK);
  b.box(-2, 10, -18, 2, 10, 0, M.PLANK);
  stair(b, 0, 10, 2, 10, M.PINEPLANK);
  for (const [x, z] of [[17, 0], [-17, 0], [0, -17]]) {
    for (const i of sides) for (const j of sides) {
      b.box(x + 4*i, 0, z + 4*j, x + 4*i, 16, z + 4*j, M.BEAM);
      b.set(x + 4*i, 15, z + 4*j, M.LAMP);
    }
    b.ring(x, z, 0, 8, 10, 10, M.PINEPLANK);
    b.ring(x, z, 4.8, 5.8, 11, 16, M.TIMBER);
    b.ring(x, z, 4.8, 5.8, 13, 14, M.GLASS);
    if (z) b.box(-1, 11, z + 4, 1, 15, z + 7, CARVE);
    else b.box(x - Math.sign(x)*5 - 2, 11, -1, x - Math.sign(x)*5 + 2, 15, 1, CARVE);
    b.box(x-3, 11, z-3, x+3, 11, z-3, M.SHELF);
    b.box(x-1, 11, z+2, x+1, 11, z+2, M.HAY);
    b.cone(x, z, 7, 17, 6, z ? M.ROOFRED : M.ROOFBROWN);
    b.set(x, 16, z, M.LAMP);
    b.set(x, 24, z, M.GOLD);
  }
  b.ring(0, 0, 0, 4, 0, 27, M.LOG);
  for (const y of [1, 11]) {
    b.box(-5, y, -1, 5, y+4, 1, CARVE);
    b.box(-1, y, -5, 1, y+4, 5, CARVE);
    b.set(0, y+4, 0, M.LAMP);
  }
  for (let dy = -4; dy <= 4; dy++) b.ring(0, 0, 0, 12 - dy*dy/2, 31+dy, 31+dy, M.LEAF);
  for (const i of sides) b.lampPost(4*i, 21, M.LOG);
}

/** Dois níveis de arcadas. A galeria inferior dá acesso às duas torres de inspeção. */
function aqueduct(b: Blueprint) {
  b.box(-29, 0, -5, 29, 0, 5, M.BLUE_SLATE);
  b.box(-2, 0, -27, 2, 0, 30, M.STONEBRICK);
  for (let x = -28; x <= 28; x++) {
    const d = (x + 28) % 8;
    const column = Math.min(d, 8-d);
    const foot = [0, 7, 9, 10, 11][column];
    b.box(x, foot, -3, x, 12, 3, M.GNEISSBRICK);
    b.box(x, 13, -4, x, 13, 4, M.BLUE_SLATE);
    b.box(x, column ? 18 + Math.floor(column/2) : 14, -1, x, 21, 1, M.SLATEBRICK);
    b.box(x, 22, -2, x, 22, 2, M.BLUE_SLATE);
    b.box(x, 22, -1, x, 22, 1, M.FOUNT);
    for (const s of sides) {
      b.set(x, 23, s*2, M.STONEBRICK);
      if (column) {
        b.set(x, foot, s*3, column === 4 ? M.CARVED : M.BLUE_SLATE);
        if (column === 4) b.set(x, foot-1, s*3, M.LAMP);
      } else {
        b.box(x-1, 0, s*4, x+1, 6, s*4, M.BLUE_SLATE);
        b.box(x, 7, s*4, x, 12, s*4, M.CARVED);
      }
    }
  }
  for (const s of sides) {
    stair(b, 16*s, 4, 1, 13, M.STONEBRICK);
    const x = 26*s;
    b.ring(x, 0, 0, 4, 0, 13, M.GNEISSBRICK);
    b.ring(x, 0, 0, 5, 13, 13, M.BLUE_SLATE);
    for (const dx of sides) for (const dz of sides) {
      b.box(x+dx*3, 14, dz*3, x+dx*3, 22, dz*3, M.BLUE_SLATE);
      b.set(x+dx*3, 20, dz*3, M.HOLYLAMP);
    }
    b.cone(x, 0, 5, 23, 7, M.ROOFBLUE);
    b.set(x, 31, 0, M.COPPERBLOCK);
    b.ring(12*s, -14, 0, 9, 0, 1, M.BLUE_SLATE);
    b.ring(12*s, -14, 0, 8, 1, 1, M.FOUNT);
    b.box(12*s, 22, -14, 12*s, 22, -2, M.FOUNT);
    // A bica elevada despeja água no tanque.
    b.box(12*s-1, 21, -13, 12*s+1, 21, -2, M.BLUE_SLATE);
    b.box(12*s, 2, -14, 12*s, 22, -14, M.FOUNT);
    for (const dx of sides) b.box(12*s+dx, 22, -13, 12*s+dx, 22, -2, M.CARVED);
    b.lampPost(4*s, 18, M.CARVED);
  }
}

/** Cúpula nervurada aberta no topo, com um prisma pendente sobre o disco solar. */
function observatory(b: Blueprint) {
  b.box(-3, 0, -28, 3, 0, 28, M.QUARTZBRICK);
  for (let y = 0; y <= 6; y++) b.ring(0, 0, 0, 24-y, y, y, y%2 ? M.ONYXBRICK : M.QUARTZBRICK);
  b.ring(0, 0, 11, 12, 6, 6, M.GOLD);
  b.ring(0, 0, 0, 7, 6, 6, M.ONYX);
  b.ring(0, 0, 3, 4, 6, 6, M.PRISM);
  for (let i = 0; i < 12; i++) {
    const a = (2*i+1) * Math.PI/12;
    const x = Math.round(Math.sin(a)*16), z = Math.round(Math.cos(a)*16);
    b.ring(x, z, 0, 2, 7, 8, M.ONYXBRICK);
    b.ring(x, z, 0, 1, 9, 17, M.MARBLE);
    b.set(x, 14, z, M.PRISM);
    b.ring(x, z, 0, 2, 18, 18, M.GOLD);
    for (let r = 6; r <= 11; r++) b.set(r*Math.sin(a), 6, r*Math.cos(a), M.GOLD);
  }
  b.ring(0, 0, 14, 18, 19, 19, M.ONYXBRICK);
  for (let y = 0; y <= 13; y++) {
    const r = Math.sqrt(17**2 - y**2);
    b.ring(0, 0, r-1.25, r, y+20, y+20, M.GLASS);
    for (let i = 0; i < 12; i++) {
      const a = (2*i+1)*Math.PI/12;
      b.ring(Math.round(r*Math.sin(a)), Math.round(r*Math.cos(a)), 0, 1, y+20, y+20, M.QUARTZBRICK);
    }
  }
  b.ring(0, 0, 5, 11, 34, 34, M.GOLD);
  for (const d of sides) b.box(-5, 34, d, 5, 34, d, M.ONYXBRICK);
  b.box(0, 29, 0, 0, 34, 0, M.GOLD);
  for (let y = 11; y <= 28; y++) {
    const r = Math.min(y-11, 28-y)*0.65;
    b.ring(0, 0, 0, r, y, y, M.PRISM);
    b.set(0, y, 0, M.AMETHYST);
  }
  for (const x of sides) for (const z of sides) {
    b.ring(x*18, z*18, 0, 3, 0, 2, M.ONYXBRICK);
    b.cone(x*18, z*18, 2, 3, 15, M.PRISM);
    b.set(x*18, 19, z*18, M.HOLYLAMP);
  }
}

/** Feira sob toldos listrados, entre celeiros de barro e a tribuna do poente. */
function bazaar(b: Blueprint) {
  b.ring(0, 0, 0, 29, 0, 0, M.OCHRE);
  b.box(-3, 0, -22, 3, 0, 30, M.PATH);
  b.ring(0, 0, 3, 5, 0, 0, M.REDBRICK);
  for (const s of sides) {
    for (const z of [-6, 6, 17]) {
      const x = s*10;
      for (const dx of sides) for (const dz of sides) {
        b.box(x+4*dx, 0, z+3*dz, x+4*dx, 6, z+3*dz, M.BEAM);
      }
      for (let i = -5; i <= 5; i++) {
        const y = 6 + Math.floor((5-Math.abs(i))/2);
        b.box(x+i, y-1, z-4, x+i, y, z+4, i%2 ? M.PLASTER : z === 6 ? M.CLOTHBLUE : M.CLOTHRED);
      }
      b.box(x-2*s, 1, z-2, x-2*s, 1, z+2, M.PLANK);
      b.box(x+s, 1, z-2, x+s, 2, z, z === 6 ? M.HAY : M.OAKPANEL);
      b.set(x-2*s, 2, z-2, M.LAMP);
    }
    for (const z of [-8, 8]) {
      const x = 22*s;
      b.ring(x, z, 0, 5, 0, 9, M.OCHRE);
      b.ring(x, z, 0, 4, 1, 9, CARVE);
      b.ring(x, z, 4, 5, 7, 7, M.REDBRICK);
      b.box(x-5*s-1, 1, z-1, x-5*s+1, 4, z+1, CARVE);
      b.box(x-2, 1, z-2, x+2, 2, z-1, M.HAY);
      b.cone(x, z, 6, 10, 8, M.HAY);
      b.box(x, 18, z, x, 20, z, M.BEAM);
    }
    for (let i = 0; i <= 3; i++) {
      const x = s*10;
      b.box(x-5+i, i*5, -21+i, x+5-i, i*5+4, -12-i, M.OCHRE);
      b.box(x-5+i, i*5+4, -21+i, x+5-i, i*5+4, -12-i, M.REDBRICK);
      b.box(x-1, i*5+1, -12-i, x+1, i*5+3, -12-i, M.CLOTHRED);
      b.set(x, i*5+2, -12-i, M.GOLD);
    }
    b.lampPost(5*s, 24, M.SANDBRICK);
  }
  stair(b, 0, -13, 3, 8, M.SANDBRICK);
  b.box(-7, 0, -23, 7, 8, -14, M.OCHRE);
  b.box(-7, 8, -23, 7, 8, -14, M.REDBRICK);
  b.box(-9, 15, -20, 9, 16, -18, M.BEAM);
  for (let y = -6; y <= 6; y++) {
    const w = Math.round(Math.sqrt(36-y*y));
    b.box(-w, 19+y, -19, w, 19+y, -18, M.GOLD);
    if (w >= 2) b.box(2-w, 19+y, -18, w-2, 19+y, -18, M.OCHRE);
  }
}

/** Palafitas, guindastes de carga e um veleiro de dois mastros amarrado ao cais. */
function harbor(b: Blueprint) {
  b.ring(0, 0, 0, 29, 0, 0, M.BLUE_PEAT);
  b.box(-24, 0, -15, 24, 0, 2, M.FOUNT);
  b.box(-23, 4, 2, 23, 4, 7, M.MANGROVEPLANK);
  b.box(-3, 4, 8, 3, 4, 19, M.MANGROVEPLANK);
  stair(b, 0, 20, 2, 4, M.MANGROVEPLANK);
  for (const s of sides) {
    for (let i = 1; i <= 22; i += 7) for (const z of [2, 7]) {
      b.box(s*i, 0, z, s*i, 4, z, M.MANGROVE);
    }
    for (const z of [9, 15, 19]) {
      b.box(3*s, 0, z, 3*s, 7, z, M.MANGROVE);
      b.set(3*s, 8, z, M.GLOW);
    }
    const x = 16*s;
    b.box(x-1, 4, 4, x+1, 16, 6, M.BEAM);
    b.box(x, 16, -5, x, 16, 10, M.BEAM);
    b.box(x, 10, -4, x, 15, -4, M.IRONBLOCK);
    b.box(x-1, 8, -5, x+1, 9, -3, M.OAKPANEL);
    b.box(x-1, 14, 8, x+1, 16, 10, M.BLUE_SLATE);
    b.set(x, 17, 5, M.LAMP);
    for (let i = 1; i <= 5; i++) b.box(x, 10+i, 4-i, x, 11+i, 4-i, M.BEAM);
    for (const z of [11, 17]) b.tree(17*s, z, 1, 7, M.MANGROVE, M.SWAMPLEAF);
  }
  for (let x = -21; x <= 21; x++) {
    const w = Math.min(5, 21-Math.abs(x));
    b.box(x, 1, -7-w, x, 3, -7+w, M.DARKPLANK);
    b.box(x, 4, -7-w, x, 4, -7+w, M.PINEPLANK);
    for (const s of sides) {
      b.set(x, 5, -7+s*w, M.BEAM);
      if (x % 5 === 0) b.set(x, 6, -7+s*w, M.LAMP);
    }
  }
  b.box(-2, 4, -2, 2, 4, 2, M.PLANK);
  b.box(-2, 5, -2, 2, 6, -2, CARVE);
  for (const [x, top] of [[-8, 23], [5, 30]]) {
    b.box(x, 4, -7, x, top, -7, M.BEAM);
    b.box(x+1, top-2, -7, x+5, top, -7, M.CLOTHRED);
    b.set(x+6, top, -7, M.CLOTHRED);
    for (const y of [top-4, top-12]) {
      b.box(x-6, y, -7, x+6, y, -7, M.BEAM);
      for (let i = 1; i <= 7; i++) {
        const z = -7 + Math.round(2*Math.sin(i*Math.PI/8));
        b.box(x-5, y-i, z, x+5, y-i, z, i === 7 || i === 1 ? M.CLOTHBLUE : M.PLASTER);
        b.box(x, y-i, -7, x, y-i, z, M.CLOTHBLUE);
      }
    }
  }
}

/** Tanques de evaporação e moinho de vento, com depósito e mezanino. */
function saltworks(b: Blueprint) {
  b.ring(0, 0, 0, 28, 0, 0, M.SALT);
  b.box(-2, 0, -1, 2, 0, 30, M.TILE);
  for (const s of sides) {
    const x = s*14;
    for (const z of [4, 16]) {
      b.box(x-6, 0, z-5, x+6, 1, z+5, M.QUARTZBRICK);
      b.box(x-5, 1, z-4, x+5, 1, z+4, z === 4 ? M.FOUNT : M.SALT);
      for (const d of sides) b.set(x+5*d, 2, z-5, M.HOLYLAMP);
    }
    for (let i = 0; i < 3; i++) b.cone(s*(14+4*i), -15+5*i, 5, 1, 5+i, M.SALT);
    b.lampPost(4*s, 23, M.PINEBEAM);
  }
  for (let y = 0; y <= 24; y++) {
    const r = 9-Math.floor(y/7);
    const stripe = y%7 === 0 || y%7 === 6;
    b.ring(0, -9, r-1.5, r, y, y, stripe ? M.REDBRICK : M.SALT);
    for (const s of sides) if (y%7 === 3) b.box((r-1)*s-1, y, -10, (r-1)*s+1, y+1, -8, M.GLASS);
  }
  b.box(-2, 1, -3, 2, 5, 1, CARVE);
  b.ring(0, -9, 0, 7, 7, 7, M.PINEPLANK);
  b.box(-5, 7, -11, -3, 7, -5, CARVE);
  stair(b, -4, -12, 1, 7, M.BEAM);
  b.box(3, 1, -12, 5, 2, -8, M.OAKPANEL);
  b.box(0, 9, -9, 0, 20, -9, M.BEAM);
  b.ring(0, -9, 0, 3, 8, 9, M.GRANITE);
  b.cone(0, -9, 8, 25, 9, M.ROOFRED);
  b.box(-1, 19, -9, 1, 21, 2, M.BEAM);
  for (const [dx, dy] of [[1,0], [0,1], [-1,0], [0,-1]]) {
    for (let i = 1; i <= 16; i++) {
      const x = dx*i, y = 20+dy*i;
      b.set(x, y, 2, M.BEAM);
      if (i < 4) continue;
      for (let j = 1; j <= 4; j++) b.set(x-j*dy, y+j*dx, 2, j === 4 || i === 16 ? M.CLOTHRED : M.PLASTER);
    }
  }
  b.set(0, 20, 3, M.GOLD);
}

/** Arquivo em três andares, com escadas alternadas e beirais recurvos. */
function archive(b: Blueprint) {
  b.box(-3, 0, -8, 3, 0, 30, M.TILE);
  b.box(-14, 0, -20, 14, 0, 8, M.STONEBRICK);
  for (const s of sides) {
    for (const z of [-12, 0, 12, 21]) {
      b.tree(18*s, z, 1, 8, M.BIRCH, M.GOLDLEAF);
      b.lampPost(7*s, z, M.BEAM);
    }
    b.box(5*s-1, 0, 22, 5*s+1, 10, 23, M.REDBRICK);
    b.box(5*s-1, 9, 22, 5*s+1, 9, 23, M.AMBER);
  }
  b.box(-8, 8, 22, 8, 8, 23, M.BEAM);
  b.box(-10, 11, 21, 10, 11, 24, M.ROOFRED);
  for (let floor = 0; floor < 3; floor++) {
    const r = 11-2*floor, base = floor*8;
    b.box(-r, base, -6-r, r, base, -6+r, M.PINEPLANK);
    for (const i of sides) for (const j of sides) {
      b.box(i*r, base, -6+j*r, i*r, base+7, -6+j*r, M.REDBRICK);
      b.set(i*r, base+6, -6+j*r, M.LAMP);
      b.box(i*(r-2), base+1, -6+j*(r-2), i*(r-2), base+7, -6+j*(r-2), M.AMBER);
    }
    for (const s of sides) {
      b.box(s*r, base+1, -6-r+1, s*r, base+4, -6+r-1, M.SHELF);
      b.box(s*r, base+5, -6-r+1, s*r, base+6, -6+r-1, M.STAINED);
      b.box(3*s, base+1, -8, 3*s, base+1, -4, M.OAKPANEL);
    }
    for (let x = -r-3; x <= r+3; x++) for (let z = -r-3; z <= r+3; z++) {
      const d = Math.max(Math.abs(x), Math.abs(z));
      if (floor < 2 && d < r-2) continue;
      const lip = Math.max(0, Math.min(Math.abs(x), Math.abs(z))-r);
      const y = base+7+Math.floor((r+3-d)/2)+lip;
      b.box(x, y-1, z-6, x, y, z-6, d === r+3 ? M.AMBER : M.ROOFRED);
    }
    if (floor > 0) {
      const x = floor === 1 ? -5 : 5;
      b.box(x-1, base-2, -9, x+1, base+3, -2, CARVE);
      for (let i = 1; i <= 8; i++) b.box(x-1, base-9+i, -1-i, x+1, base-8+i, -1-i, M.PINEPLANK);
    }
  }
  b.box(0, 21, -6, 0, 34, -6, M.BEAM);
  b.ring(0, -6, 0, 2, 20, 22, M.AMBER);
  b.set(0, 19, -6, M.HOLYLAMP);
  b.set(0, 35, -6, M.GOLD);
}

export const FRONTIER_PLANS: Record<FrontierId, Monument> = {
  mata: monument("Vila das Copas", 32, 36, M.COBBLE, canopy),
  pedral: monument("Aqueduto dos Sete Arcos", 32, 32, M.BLUE_SLATE, aqueduct),
  prisma: monument("Observatório de Vidro", 30, 35, M.QUARTZBRICK, observatory),
  savana: monument("Feira do Sol Poente", 32, 26, M.OCHRE, bazaar),
  brejoazul: monument("Cais das Lanternas", 32, 31, M.BLUE_PEAT, harbor),
  salinas: monument("Engenho de Sal", 32, 37, M.SALT, saltworks),
  outono: monument("Arquivo das Folhas", 32, 36, M.STONEBRICK, archive),
};
