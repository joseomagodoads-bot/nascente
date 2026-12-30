import { fbm, hash01, ridge, smooth, step01 } from "./noise.ts";

/** Um só lago, entre as duas cidades possíveis ao norte de Valdória. */
export const BOREAL_LAKE = { x: 1110, z: -380, r: 370 } as const;
export const BOREAL_OPEN_RADIUS = 225;
export const BOREAL_LANDING = { x: BOREAL_LAKE.x, z: BOREAL_LAKE.z + 80 } as const;

export function inBorealLake(x: number, z: number, margin = 0) {
  const dx = x - BOREAL_LAKE.x, dz = z - BOREAL_LAKE.z;
  return dx * dx + dz * dz <= (BOREAL_LAKE.r + margin) ** 2;
}

// Uma passagem de neve liga a serra principal à descida pela margem sul.
// Preserva a parte já ocupada do continente e as crateras dos dois covis.
function pass(x: number, z: number) {
  const dist = Math.hypot(Math.max(830 - x, 0, x - BOREAL_LAKE.x), z + 23 - (x - 830) * 0.041);
  return 1 - step01(9, 43, dist);
}

export function borealWeight(x: number, z: number) {
  if (!inBorealLake(x, z, 155) || z >= 34) return 0;
  const d = Math.hypot(x - BOREAL_LAKE.x, z - BOREAL_LAKE.z);
  const rim = 1 - step01(BOREAL_LAKE.r, BOREAL_LAKE.r + 47, d);
  const trail = z < -70 || x > BOREAL_LAKE.x + 48 ? 0 : pass(x, z);
  return Math.max(rim, trail) * step01(0, 20, Math.max(-z, x - 1023));
}

// A travessia tem trechos de nado entre placas. A borda de cada placa é
// baixa para o nadador subir, o miolo seco comporta o jogador e a câmera.
function shelf(dx: number, dz: number, seed: number) {
  const i = Math.round((dz - 80) / 26);
  if (i < 0 || i > 10 || Math.abs(dx) > 24) return Infinity;
  const cx = i === 0 ? 0 : Math.sin(i * 1.7) * 7;
  const sx = i === 0 ? 10 : 5 + hash01(i, 1, seed) * 4;
  const sz = i === 0 ? 8 : 4 + hash01(i, 2, seed) * 3;
  const cut = smooth(dx * 0.24, dz * 0.24, seed + 719) * 0.22;
  return Math.hypot((dx - cx) / sx, (dz - 80 - i * 26) / sz) + cut;
}

/** Um cume por célula, sempre longe da borda da célula. A faixa de aproximação fica livre. */
function iceberg(dx: number, dz: number, seed: number) {
  if (dz > 0 && Math.abs(dx) < 31) return -60;
  // Torce a grade para que os icebergs não se alinhem em filas.
  const wx = dx * 0.86 - dz * 0.51 + (smooth(dx * 0.012, dz * 0.012, seed + 708) - 0.5) * 53;
  const wz = dz * 0.86 + dx * 0.51 + (smooth(dx * 0.014, dz * 0.014, seed + 709) - 0.5) * 51;
  const a = Math.floor(wx / 54), b = Math.floor(wz / 54);
  if (hash01(a, b, seed + 715) < 0.21) return -60;
  const x = wx - (a * 54 + 21 + hash01(a, b, seed + 710) * 12);
  const z = wz - (b * 54 + 21 + hash01(a, b, seed + 711) * 12);
  const size = 6 + hash01(a, b, seed + 712) * 13;
  const h = 7 + hash01(a, b, seed + 713) * 28;
  const edge = Math.max(Math.abs(x), Math.abs(z), Math.abs(x + z) * 0.78, Math.abs(x - z) * 0.67);
  const u = edge / size + 0.32 * smooth(dx * 0.15, dz * 0.15, seed + 714);
  // Desníveis e paredões verticais, sem uma torre perfeitamente cônica.
  const channel = dz > 0 ? 1 - step01(31, 52, Math.abs(dx)) : 0;
  return h * (1 - u) - Math.max(0, u - 1) * 57 - channel * 84;
}

/** Elevação em relação à linha d'água. O fundo central fica 40 a 47 blocos abaixo dela. */
export function borealElevation(x: number, z: number, seed: number) {
  const dx = x - BOREAL_LAKE.x, dz = z - BOREAL_LAKE.z;
  const d = Math.hypot(dx, dz);
  const bed = -40 - fbm(dx * 0.023, dz * 0.023, seed + 700) * 7;
  const ledge = shelf(dx, dz, seed);
  if (ledge < 1) return ledge < 0.73 ? 1 : 0;
  if (ledge < 1.5) return bed * step01(1, 1.5, ledge);
  if (d <= BOREAL_OPEN_RADIUS) return bed;
  const fjord = smooth(x * 0.009, z * 0.009, seed + 701);
  const coast = BOREAL_LAKE.r - 2 - fjord * fjord * 34 - fbm(x * 0.032, z * 0.032, seed + 704) * 11;
  const bank = step01(231, coast + 23, d);
  const slope = bed + (4 - bed) * bank;
  const crag = ridge(x * 0.029, z * 0.022, seed + 702);
  const wall = step01(coast - 7, coast + 16, d) * (9 + crag * 45);
  const ice = d < 345 ? (iceberg(dx, dz, seed) - bed) * step01(BOREAL_OPEN_RADIUS, 251, d) * (1 - step01(327, 345, d)) + bed : bed;
  const shore = Math.max(slope + wall, ice);
  if (z < -70) return shore;
  const trail = pass(x, z);
  return shore + trail * (1 + 3 * smooth(x * 0.038, z * 0.038, seed + 703) - shore);
}
