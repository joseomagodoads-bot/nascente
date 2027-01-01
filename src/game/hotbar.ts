import { isDoorSlot } from "@/game/blocks";
import { BLOCKS, WATER_BLOCK, LAVA_BLOCK, shelf } from "@/game/content";

export const SLOT_COUNT = 9;
// -1 recebe descobertas. -2 é uma vaga que o jogador deixou livre de propósito.
const VACANT = -2;
/** A posição de cada material é fixa, mesmo com a pilha zerada. Só vagas recebem descobertas. */
export function quickSlots(bag: number[], stored?: number[]): number[] {
  const slots: number[] = [];
  for (let i = 0; i < SLOT_COUNT; i++) {
    const id = Array.isArray(stored) ? stored[i] : -1;
    slots.push(id === VACANT ? VACANT : Number.isInteger(id) && BLOCKS[id] && !slots.includes(id) ? id : -1);
  }
  for (const id of shelf(bag, LAVA_BLOCK)) {
    const gap = slots.indexOf(-1);
    if (gap < 0) break;
    if (!slots.includes(id)) slots[gap] = id;
  }
  return slots;
}

/** Retirar um atalho nunca altera a pilha. As outras vagas não devem puxá-la de volta. */
export function clearSlot(slots: number[], position: number): number[] {
  if (!Number.isInteger(position) || position < 0 || position >= SLOT_COUNT || !BLOCKS[slots[position]]) {
    return slots.slice();
  }
  return slots.map((id, i) => i === position || id === -1 ? VACANT : id);
}

export function bindSlot(slots: number[], material: number, position: number) {
  const result = slots.slice();
  if (!Number.isInteger(position) || position < 0 || position >= SLOT_COUNT ||
      !Number.isInteger(material) || !BLOCKS[material]) return result;
  const previous = slots.indexOf(material);
  if (previous >= 0) result[previous] = slots[position];
  result[position] = material;
  return result;
}

/** Uma só lista para a roda, teclas e toques. A primeira página é personalizável. */
export function buildBar(bag: number[], held: number, slots: number[]) {
  const rest = shelf(bag, held);
  if (!rest.includes(LAVA_BLOCK)) rest.push(LAVA_BLOCK);
  const all = slots.map(id => id === VACANT ? -1 : id).concat(rest.filter(i => !slots.includes(i)));
  const page = Math.floor(Math.max(0, all.indexOf(held)) / SLOT_COUNT);
  const visible = all.slice(page * SLOT_COUNT, (page + 1) * SLOT_COUNT);
  while (visible.length < SLOT_COUNT) visible.push(-1);
  return { all, page, pages: Math.ceil(all.length / SLOT_COUNT), visible };
}

export function adjacentSlot(all: number[], held: number, direction: number, byPage = false) {
  if (!direction || !all.length) return held;
  if (byPage) {
    const pages = Math.ceil(all.length / SLOT_COUNT);
    if (pages === 1) return held;
    const page = (Math.floor(all.indexOf(held) / SLOT_COUNT) + Math.sign(direction) + pages) % pages;
    return all.slice(page * SLOT_COUNT, (page + 1) * SLOT_COUNT).find(i => i >= 0) ?? held;
  }
  const choices = all.filter(i => i >= 0);
  const index = choices.indexOf(held);
  return choices[(index + Math.sign(direction) + choices.length) % choices.length] ?? held;
}

/** O passo de precisão segue a borda por eixo e não impede um salto ou um empurrão. */
export function carefulStep(x: number, z: number, dx: number, dz: number, support: (x: number, z: number) => boolean) {
  if (!support(x + dx, z)) dx = 0;
  if (!support(x + dx, z + dz)) dz = 0;
  return { dx, dz };
}

export function repeatable(block: number) {
  return block !== WATER_BLOCK && block !== LAVA_BLOCK && BLOCKS[block]?.id !== "sementes" && !isDoorSlot(block);
}
