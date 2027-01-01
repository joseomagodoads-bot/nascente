import { M } from "@/game/blocks";
import type { Blueprint } from "@/game/structures";

// Dezesseis formas no byte do terreno. O índice da mochila guarda a variante.
const TOP = 1, OPEN = 2, RIGHT = 4, ALONG_Z = 8;
export const isDoor = (m: number) => m >= M.DOOR && m <= M.DOOR_Z_RIGHT_OPEN_TOP;
export const doorTop = (m: number) => isDoor(m) && !!((m - M.DOOR) & TOP);
export const doorOpen = (m: number) => isDoor(m) && !!((m - M.DOOR) & OPEN);
export const doorRight = (m: number) => !!((m - M.DOOR) & RIGHT);
export const doorAlongZ = (m: number) => !!((m - M.DOOR) & ALONG_Z);
export const swingDoor = (m: number) => M.DOOR + ((m - M.DOOR) ^ OPEN);
export const doorMaterial = (alongZ: boolean, right = false) => M.DOOR + (alongZ ? ALONG_Z : 0) + (right ? RIGHT : 0);

/** Posição da soleira, orientação da fachada (sul, norte, leste, oeste). */
export function setDoor(b: Blueprint, x: number, y: number, z: number, side: number, paired = false) {
  const alongZ = side >= 2;
  for (let i = 0; i < (paired ? 2 : 1); i++) {
    const m = doorMaterial(alongZ, i === 1);
    for (let h = 0; h < 2; h++) b.set(x + (alongZ ? 0 : i), y + h, z + (alongZ ? i : 0), m + h);
  }
}
