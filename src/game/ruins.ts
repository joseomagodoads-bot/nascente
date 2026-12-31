import { DEFS, M, type Rgb } from "@/game/blocks";
import { isDoor } from "@/game/door";
import { clamp, fbm, hash01, smooth } from "@/game/noise";
import { Blueprint, CARVE } from "@/game/structures";

/**
 * O Mundo Invertido é a mesma Valdória, da mesma semente, séculos depois.
 * O relevo não muda; o que alguém ergueu, inclusive o jogador, aparece gasto.
 * Tudo aqui é função pura de posição e semente: a linha à parte que gera o
 * mundo precisa chegar às mesmas ruínas.
 */
export const UNDER_NAME = "Mundo Invertido";
/** Casas da vila em volta da fogueira apagada. */
export const HUTS = 9;

const AIR = 0;
/** Tudo que ilumina ou reflete se foi. */
const DARK: Partial<Record<number, number>> = {
  [M.LAMP]: AIR, [M.HOLYLAMP]: AIR, [M.GLOWSTONE]: AIR, [M.WINDOW]: AIR, [M.DWINDOW]: AIR, [M.GLASS]: AIR, [M.STAINED]: AIR, [M.ROSE]: AIR, [M.FURNACE]: M.COBBLE,
  [M.CLOTHRED]: AIR, [M.CLOTHBLUE]: AIR, [M.HEDGE]: AIR, [M.HAY]: AIR, [M.GOLD]: M.COBBLE,
  [M.FLOWERBOX]: AIR, [M.FRUITBOX]: AIR, [M.BREADBOX]: AIR,
};
/** O que o tempo fez com cada material. O segundo valor é a chance, por célula. */
const AGED: Partial<Record<number, [number, number]>> = {
  [M.COBBLE]: [M.MOSS, 0.4], [M.STONEBRICK]: [M.MOSSBRICK, 0.7], [M.BRICK]: [M.CHARBRICK, 0.72], [M.PLASTER]: [M.TIMBER, 0.3],
  [M.TIMBER]: [M.CINDERLOG, 0.72], [M.PLANK]: [M.DARKPLANK, 0.75], [M.ROOFRED]: [M.ROOFBROWN, 0.8], [M.ROOFBLUE]: [M.ROOFBROWN, 0.8], [M.MARBLE]: [M.BONESTONE, 0.58],
};

/** Chão morto. O horizonte e o pedaço de perto passam pelo mesmo lugar. */
export function deadGround(top: number, x: number, z: number, seed: number): number {
  const patch = smooth(x * 0.09, z * 0.09, seed + 911);
  if (top === M.LAVA || top === M.AIR) return top;
  // Um veio estreito corta tanto o chão queimado quanto os caminhos antigos.
  const crack = Math.abs(smooth(x * 0.046, z * 0.046, seed + 910) - 0.5);
  if (crack < 0.013 && patch > 0.52) return M.RIFT;
  if (crack < 0.05 && patch > 0.43 && top !== M.PATH) return M.BLIGHT;
  if (top === M.GRASS || top === M.SOIL || top === M.PODZOL || top === M.MUD || top === M.DIRT || top === M.GLOOM)
    return patch > 0.68 ? M.ASH : patch < 0.26 ? M.PEAT : patch < 0.43 ? M.BLIGHT : M.PODZOL;
  if (top === M.SAND || top === M.REDSAND || top === M.WHITESAND) return patch < 0.52 ? M.BLACKSAND : M.ASH;
  if (top === M.HOLY) return patch > 0.5 ? M.LIME : M.ASH;
  if (top === M.SNOW) return patch > 0.42 ? M.ASH : M.HAIL;
  if (top === M.PATH) return hash01(x, z, seed + 912) < 0.45 ? M.GRAVEL : M.PATH;
  return top;
}

export function deadTint(x: number, z: number, seed: number): Rgb {
  const n = 0.7 + fbm(x * 0.03, z * 0.03, seed + 77) * 0.5;
  return [0.36 * n, 0.32 * n, 0.3 * n];
}

/** Só o esqueleto da árvore ficou em pé. Pedra e cristal continuam como eram. */
export function deadTree<T extends { kind: number; h: number; r: number; log: number; leaf: number }>(t: T): T {
  if (!t.leaf) return t;
  return { ...t, kind: 5, h: clamp(t.h, 4, 9), r: Math.min(3, t.r), log: M.DEADLOG, leaf: 0 };
}

/** Até que altura acima do chão a obra ainda está de pé nesta coluna. */
export function wornHeight(x: number, z: number, seed: number): number {
  const slab = smooth(x * 0.16, z * 0.16, seed + 921);
  const edge = hash01(x, z, seed + 922);
  // Quase tudo sobrevive até a cintura; paredes inteiras são exceção.
  return 1.4 + slab ** 2 * 13 + edge * 1.5;
}

/** O material que restou da obra em (x, y, z), `rise` blocos acima do chão. */
export function worn(m: number, x: number, y: number, z: number, rise: number, seed: number, scale = 1): number {
  // Portas quebradas não podem deixar meia folha bloqueando o caminho.
  if (isDoor(m)) return AIR;
  const dark = DARK[m];
  if (dark !== undefined) m = dark;
  if (!m) return AIR;
  if (rise > wornHeight(x, z, seed) * scale) return AIR;
  if (rise > 0 && smooth(x * 0.37 + y * 0.31, z * 0.37 - y * 0.23, seed + 923) > 0.8) return AIR;
  const old = AGED[m];
  return old && hash01(x * 3 + y, z * 5 - y, seed + 924) < old[1] ? old[0] : m;
}

const SIDE = 16;
const LAYER = SIDE * SIDE;
const queue = new Int32Array(LAYER * 144);

/**
 * Gasta as obras de um pedaço já montado e derruba o que ficou no ar.
 * Terreno e árvore ficam: só conta o que está acima do chão natural e não cresceu ali.
 */
export function wear(vox: Uint8Array, col: Uint8Array, x0: number, z0: number, seed: number) {
  const built = (i: number) => {
    const m = vox[i];
    if (!m) return false;
    const k = DEFS[m].kind;
    return k !== "leaf" && k !== "tree";
  };
  let any = false;
  for (let i = 0; i < LAYER; i++) {
    const x = x0 + (i & 15);
    const z = z0 + (i >> 4);
    for (let y = Math.max(1, col[i] - 1); y < 144; y++) {
      const at = i + y * LAYER;
      if (!built(at)) continue;
      const rise = y - col[i];
      if (rise < 0 && DEFS[vox[at]].kind === "ground") continue;
      any = true;
      vox[at] = worn(vox[at], x, y, z, rise, seed, rise > 22 ? 2.6 : 1);
    }
  }
  if (!any) return;

  // Só fica de pé o que se liga ao chão. Na divisa o vizinho decide, então conta como apoio.
  const held = new Uint8Array(vox.length);
  let tail = 0;
  const hold = (at: number) => {
    if (!held[at] && vox[at]) {
      held[at] = 1;
      queue[tail++] = at;
    }
  };
  for (let i = 0; i < LAYER; i++) {
    const rim = (i & 15) === 0 || (i & 15) === 15 || i < 16 || i >= 240;
    for (let y = Math.max(0, col[i] - 1); y < 144; y++) if (y <= col[i] || rim) hold(i + y * LAYER);
  }
  for (let head = 0; head < tail; head++) {
    const at = queue[head];
    const x = at & 15;
    const z = (at >> 4) & 15;
    if (at >= LAYER) hold(at - LAYER);
    if (at + LAYER < vox.length) hold(at + LAYER);
    if (x > 0) hold(at - 1);
    if (x < 15) hold(at + 1);
    if (z > 0) hold(at - 16);
    if (z < 15) hold(at + 16);
  }
  for (let i = 0; i < LAYER; i++) {
    const x = x0 + (i & 15);
    const z = z0 + (i >> 4);
    let fell = 0;
    for (let y = col[i]; y < 144; y++) {
      const at = i + y * LAYER;
      if (vox[at] && !held[at]) {
        fell++;
        vox[at] = AIR;
      }
    }
    // Entulho no pé do que caiu, baixo o bastante para se passar por cima.
    const foot = i + col[i] * LAYER;
    if (fell > 1 && !vox[foot] && vox[foot - LAYER] && hash01(x, z, seed + 925) < 0.3) vox[foot] = hash01(z, x, seed + 926) < 0.5 ? M.MOSS : M.GRAVEL;
  }
}

/** O molde gasto das três grandes construções, para o horizonte combinar com o que se vê de perto. */
export function wornPlan(p: Blueprint, ox: number, oz: number, seed: number): Blueprint {
  const out = new Blueprint(p.r, p.low, p.high, p.base);
  for (let y = p.low; y < p.high; y++) for (let z = -p.r; z <= p.r; z++) for (let x = -p.r; x <= p.r; x++) {
    const m = p.at(x, y, z);
    if (!m) continue;
    // Muralha e torre caem menos do que casa, senão a cidade some no horizonte.
    out.set(x, y, z, m === CARVE ? CARVE : y < 1 ? (DARK[m] ?? m) || CARVE : worn(m, x + ox, y, z + oz, y - 1, seed, y > 22 ? 2.6 : 1.35));
  }
  return out;
}
