import { M } from "@/game/blocks";
import { CARVE, type Blueprint } from "@/game/structures";

// Todas as medidas partem do piso da cidade, inclusive as ferragens de city-trim.
export const KEEP_WALL = 25;
export const TOWER_X = 9;
export const GATE_FRONT = 4;
export const ARCH_R = 4;
export const archHeight = (a: number) => 10 - Math.abs(a);

/** Um só molde para o acesso do palácio e os quatro acessos sobre o fosso. */
export function gatehouse(b: Blueprint, radius: number, face: number) {
  const put = (x: number, y: number, depth: number, block: number) => {
    const z = radius + depth;
    if (face < 2) b.set(x, y, face === 0 ? z : -z, block);
    else b.set(face === 2 ? z : -z, y, x, block);
  };
  for (let x = -12; x <= 12; x++) {
    const a = Math.abs(x);
    const tower = a >= 6;
    const top = tower ? 18 : 14;
    for (let d = -5; d <= (tower ? GATE_FRONT : 1); d++) {
      put(x, 0, d, a < 4 ? M.BRICK : M.STONEBRICK);
      for (let y = 1; y <= top; y++) {
        let block: number = M.BRICK;
        if (a <= ARCH_R && y <= archHeight(a)) block = CARVE;
        else if (y < 3 || y === top - 1) block = M.STONEBRICK;
        else if (y === 3 || y === top || (tower && (a === 6 || a === 12) && (d === GATE_FRONT || d === -5))) block = M.MBRICK;
        else if (tower && a === TOWER_X && (d === -5 || d === GATE_FRONT) && y >= 9 && y <= 12) block = M.WINDOW;
        else if (tower && a === 12 && (d === 0 || d === 2) && y >= 10 && y <= 12) block = M.WINDOW;
        put(x, y, d, block);
      }
      if ((d === -5 || (!tower && d === 1)) && a % 3 !== 1) {
        put(x, top + 1, d, M.BRICK);
        put(x, top + 2, d, M.MBRICK);
      }
    }
    // Arco ogival em três planos, com aduelas claras e uma pedra-chave.
    if (!tower) {
      const h = archHeight(a);
      for (let i = 0; i < 3; i++) {
        const mat = i === 1 ? M.STONEBRICK : M.QUARTZBRICK;
        const z = i + 1;
        put(x, h + i + 1, z, !a && i === 2 ? M.CARVED : mat);
        put(x, h + i + 2, z, mat);
        if (a === 5) for (let y = 1; y <= h + i; y++) put(x, y, z, y === 5 ? M.CARVED : mat);
      }
      if (a % 2 === 0) put(x, 14, 2, M.CARVED);
    }
  }
  for (const side of [-1, 1]) {
    const cx = TOWER_X * side;
    // Coruchéus quadrados sobre mísulas. Os merlões têm massa e parapeito.
    for (let x = -4; x <= 4; x++) for (let d = -6; d <= 5; d++) {
      if (Math.abs(x) !== 4 && d !== -6 && d !== 5) continue;
      const tooth = (Math.abs(x) === 4 ? d + 6 : x + 4) % 3 !== 2;
      if (tooth) put(cx + x, 17, d, M.CARVED);
      put(cx + x, 18, d, M.MBRICK);
      put(cx + x, 19, d, M.BRICK);
      if (tooth) put(cx + x, 20, d, M.MBRICK);
    }
    for (const a of [7, 11]) {
      for (let i = 0; i <= 2; i++) for (let h = 1; h <= 6 - 2 * i; h++) {
        put(a * side, h, 5 + i, h === 6 - 2 * i ? M.MBRICK : M.STONEBRICK);
      }
    }
    for (const d of [-4, -1, 4]) {
      const x = 5 * side;
      put(x, 3, d, M.CARVED);
      put(x, 4, d, M.LAMP);
      put(x, 5, d, M.SLATEBRICK);
    }
    if (radius === KEEP_WALL) continue;
    // Tabuleiro de nove blocos com pilares que chegam ao fundo do fosso.
    for (let d = 2; d <= 13; d++) {
      for (let a = 0; a <= 4; a++) {
        put(side * a, 0, d, a === 4 ? M.MBRICK : (d % 4 === 0 ? M.STONEBRICK : M.PLANK));
        put(side * a, -1, d, M.BEAM);
      }
      put(side * 3, 1, d, CARVE);
      put(side * 4, 1, d, M.BRICK);
      if (d === 6 || d === 11) {
        for (let y = -8; y <= 2; y++) put(side * 4, y, d, M.STONEBRICK);
        put(side * 4, 3, d, M.LAMP);
        put(side * 4, 4, d, M.SLATEBRICK);
      }
    }
  }
}

/** Torres facetadas com cornijas, frestas, galeria projetada e flecha de ardósia. */
export function turret(b: Blueprint, cx: number, cz: number, r: number, base: number, top: number, spire: number, roof: number = M.ROOFBLUE) {
  const limit = r + 1;
  for (let x = -limit; x <= limit; x++) for (let z = -limit; z <= limit; z++) {
    const d = Math.max(Math.abs(x), Math.abs(z), (Math.abs(x) + Math.abs(z)) * 0.7);
    const X = cx + x, Z = cz + z;
    if (d > limit + 0.2) continue;
    if (d <= r + 0.2) {
      b.box(X, base, Z, X, top, Z, M.BRICK);
      if (d >= r - 1) for (let y = base + 2; y < top - 3; y += 8) {
        b.set(X, y, Z, M.MBRICK);
        if (y + 5 > top - 2) continue;
        if (!x || !z || (Math.abs(x) === Math.abs(z) && d > r - 0.7)) {
          b.box(X, y + 2, Z, X, y + 4, Z, M.WINDOW);
        }
      }
    } else {
      if (base === 1) b.box(X, 0, Z, X, 2, Z, M.STONEBRICK);
      if ((x + z) % 2 === 0) b.set(X, top - 2, Z, M.CARVED);
    }
    b.set(X, top - 1, Z, M.MBRICK);
    b.set(X, top, Z, M.SLATEBRICK);
    // Progressão ligeiramente côncava: beiral largo e agulha estreita.
    const height = Math.floor(spire * (1 - Math.pow(d / (limit + 0.3), 0.76)));
    b.box(X, top + 1, Z, X, top + 1 + height, Z, roof);
  }
  b.box(cx, top + spire + 2, cz, cx, top + spire + 3, cz, M.GOLD);
}

function ramparts(b: Blueprint) {
  const S = KEEP_WALL;
  b.box(-S, 0, -S, S, 0, S, M.BRICK);
  for (const side of [-1, 1]) {
    for (let u = -S; u <= S; u++) {
      const put = (h: number, t: number, m: number) => {
        b.set(u, h, side * (S + t), m);
        b.set(side * (S + t), h, u, m);
      };
      for (let h = 1; h <= 12; h++) {
        for (let t = -2; t <= 0; t++) put(h, t, h <= 2 ? M.STONEBRICK : M.BRICK);
        if (h === 3 || h === 11) put(h, 0, M.MBRICK);
        if (u !== 0 && u % 5 === 0 && h <= 10) {
          put(h, 1, h === 10 ? M.MBRICK : M.STONEBRICK);
          if (h <= 5) put(h, 2, h === 5 ? M.CARVED : M.STONEBRICK);
        }
        if (h >= 6 && h <= 8 && Math.abs(u) % 5 === 2) put(h, 0, M.WINDOW);
      }
      if (u % 2 === 0) put(11, 1, M.CARVED);
      put(12, 1, M.MBRICK);
      put(13, 1, M.BRICK);
      if (Math.abs(u) % 3 !== 1) put(14, 1, M.MBRICK);
    }
    for (const end of [-1, 1]) turret(b, side * S, end * S, 5, 1, end > 0 ? 26 : 33, end > 0 ? 10 : 13);

    // Do pátio aos dois passeios laterais, doze degraus de dois blocos.
    for (let step = 1; step <= 12; step++) {
      const z = 14 - step;
      for (const x of [21, 22]) b.box(side * x, 1, z, side * x, step, z, M.STONEBRICK);
      if (step % 4 === 0) b.set(side * 23, Math.min(12, step + 2), z, M.LAMP);
    }
    for (const z of [-12, 14, 17]) {
      const x = side * 17;
      b.ring(x, z, 0, 1, 1, 1, M.HEDGE);
      b.box(x, 2, z, x, 5, z, M.NEEDLE);
    }
  }
  gatehouse(b, S, 0);
}

/** Salão, galeria do andar superior, telhados das alas e torre da coroa. */
export function citadel(b: Blueprint) {
  ramparts(b);
  b.box(-14, 1, -18, 14, 25, 7, M.BRICK);
  b.box(-12, 1, -16, 12, 13, 5, CARVE);
  b.box(-12, 0, -16, 12, 0, 5, M.MARBLE);
  b.box(-12, 14, -16, 12, 14, 5, M.OAKPANEL);
  b.box(-12, 15, -16, 12, 23, 5, CARVE);
  for (const h of [3, 13, 14, 23, 25]) b.shell(-15, h, -19, 15, h, 8, h === 13 ? M.CARVED : M.MBRICK);

  // Alas com telhados de duas águas e lanternins, recuadas a cada piso.
  for (const side of [-1, 1]) {
    const x = side * 14;
    for (let z = -14; z <= 3; z += 4) for (const y of [5, 9, 17]) {
      b.box(x, y, z, x, y + (y === 17 ? 3 : 1), z, M.WINDOW);
    }
    for (let t = -6; t <= 6; t++) {
      const px = x + t;
      b.box(px, 25, -18, px, 30 - Math.abs(t), 5, M.MBRICK);
      b.box(px, 31 - Math.abs(t), -19, px, 31 - Math.abs(t), 6, M.ROOFRED);
      if (Math.abs(t) <= 4 && Math.abs(px) > 14) b.box(px, 18, -17, px, 24, 5, M.BRICK);
    }
    // Galerias laterais do último pavimento sobre contrafortes.
    for (let z = -16; z <= 4; z += 4) {
      b.box(side * 18, 1, z, side * 18, 23, z, M.STONEBRICK);
      b.set(side * 18, 4, z, M.LAMP);
      b.box(side * 18, 20, z + 1, side * 18, 22, z + 1, M.WINDOW);
    }
    for (const z of [-17, 6]) turret(b, side * 16, z, 3, 1, z > 0 ? 35 : 40, 11);
    for (let u = 4; u <= 10; u += 3) {
      for (const z of [-18, 7]) {
        for (const y of [5, 17]) b.box(side * u, y, z, side * u, y + 4, z, M.WINDOW);
        b.box(side * (u + 1), 1, z > 0 ? 8 : -19, side * (u + 1), 22, z > 0 ? 8 : -19, M.MBRICK);
      }
    }
    // Colunas com bases e capitéis. Livre o acesso à estante a oeste.
    for (let z = -13; z <= 3; z += 5) {
      const px = side * 7;
      b.box(px, 1, z, px, 13, z, M.MARBLE);
      b.set(px, 1, z, M.CARVED);
      b.set(px, 5, z, M.LAMP);
      b.box(px - 1, 12, z - 1, px + 1, 12, z + 1, M.MBRICK);
      b.box(px - 2, 13, z - 2, px + 2, 13, z + 2, M.CARVED);
    }
    for (const z of [-12, -6, 0, 4]) b.set(side * 12, 17, z, M.LAMP);
    b.box(side * 4 - 1, 6, -16, side * 4 + 1, 12, -16, M.CLOTHBLUE);
    b.set(side * 4, 9, -16, M.GOLD);
    b.set(side * 4, 5, -16, M.CLOTHBLUE);
    for (const z of [11, 20]) {
      const px = side * 10;
      b.box(px, 1, z, px, 2, z, M.CARVED);
      b.set(px, 3, z, M.LAMP);
      b.set(px, 4, z, M.SLATEBRICK);
    }
  }
  // Escada leste e galeria panorâmica sobre a nave.
  for (let i = 1; i <= 14; i++) {
    const z = 4 - i;
    b.box(10, 1, z, 11, i, z, M.OAKPANEL);
    if (i < 14) b.box(10, i + 1, z, 11, 15, z, CARVE);
  }
  b.box(-4, 14, -11, 4, 14, 2, CARVE);
  b.shell(-5, 15, -12, 5, 15, 3, M.CARVED);
  for (let x = -3; x <= 3; x++) {
    const h = 9 - Math.abs(x);
    b.box(x, 1, 6, x, h, 8, CARVE);
    b.set(x, h + 1, 8, M.MBRICK);
    b.set(x, h + 2, 8, M.CARVED);
    b.box(x, 16, 7, x, h + 14, 7, x % 2 === 0 ? M.WINDOW : M.STAINED);
  }
  // Tapete vermelho bordado e trono de encosto escalonado.
  for (let z = -13; z <= 25; z++) {
    b.box(-1, 0, z, 1, 0, z, M.CLOTHRED);
    for (const x of [-2, 2]) b.set(x, 0, z, z % 5 === 0 ? M.GOLD : M.CARVED);
  }
  b.box(-4, 1, -16, 4, 1, -13, M.MBRICK);
  for (let x = -2; x <= 2; x++) {
    b.box(x, 2, -16, x, 8 - Math.abs(x) * 2, -16, M.GOLD);
    b.set(x, 9 - Math.abs(x) * 2, -16, M.HOLYLAMP);
    b.box(x, 2, -15, x, Math.abs(x) === 2 ? 3 : 2, -15, Math.abs(x) === 2 ? M.GOLD : M.CLOTHRED);
  }
  b.box(-1, 3, -16, 1, 5, -16, M.CLOTHRED);

  // Três pisos acima das alas, com arcos independentes.
  for (let i = 0; i < 3; i++) {
    const r = 10 - 2 * i, y = 25 + 9 * i;
    b.box(-r, y, -7 - r, r, y + 8, -7 + r, M.BRICK);
    for (let x = -r + 2; x <= r - 2; x++) {
      const h = 7 - Math.abs(x);
      if (Math.abs(x) < 3 || Math.abs(x) === r - 2) {
        const height = Math.abs(x) < 3 ? h : 5;
        b.box(x, y + 2, -7 + r, x, y + height, -7 + r, x === 0 ? M.HOLYLAMP : M.WINDOW);
        b.set(x, y + height + 1, -6 + r, M.MBRICK);
        b.box(x, y + 2, -7 - r, x, y + height, -7 - r, M.WINDOW);
      }
    }
    for (const s of [-1, 1]) {
      for (let z = -7 - r + 2; z <= -7 + r - 2; z += 3) b.box(s * r, y + 2, z, s * r, y + 5, z, M.WINDOW);
    }
    b.shell(-r - 1, y + 8, -8 - r, r + 1, y + 8, -6 + r, M.MBRICK);
    b.crown(-r, -7 - r, r, -7 + r, y + 9, M.MBRICK);
  }
  for (const s of [-1, 1]) for (const t of [-1, 1]) turret(b, s * 7, -7 + t * 7, 2, 34, 51, 9);
  turret(b, 0, -7, 5, 52, 57, 14);
  b.box(0, 74, -7, 0, 78, -7, M.GOLD);
  for (let i = 1; i <= 9; i++) {
    const h = 78 - Math.floor(i / 4);
    b.box(i, h - 2, -7, i, h, -7, M.CLOTHBLUE);
    b.set(i, h, -7, M.GOLD);
  }
}
