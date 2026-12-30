// Cada seta ocupa um bit. Um dedo no canto pode acionar as duas setas vizinhas.
export const UP = 1,
  DOWN = 2,
  LEFT = 4,
  RIGHT = 8;

type Bounds = { left: number; top: number; width: number; height: number };

export function keysAt(x: number, y: number, bounds: Bounds) {
  const u = (x - bounds.left) / bounds.width;
  const v = (y - bounds.top) / bounds.height;
  // Tolera o polegar um pouco além da tecla, mas para quando sai do direcional.
  if (u < -0.12 || v < -0.12 || u > 1.12 || v > 1.12) return 0;
  return (u < 1 / 3 ? LEFT : u > 2 / 3 ? RIGHT : 0) | (v < 1 / 3 ? UP : v > 2 / 3 ? DOWN : 0);
}

export function direction(keys: number) {
  const x = Number(!!(keys & RIGHT)) - Number(!!(keys & LEFT));
  const y = Number(!!(keys & UP)) - Number(!!(keys & DOWN));
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}

type Tap = { key: number; time: number };

export class DirectionInput {
  private fingers = new Map<number, number>();
  private last?: Tap;
  private candidate?: Tap;

  get keys() {
    let mask = 0;
    for (const keys of this.fingers.values()) mask |= keys;
    return mask;
  }

  // Só repetir a mesma seta dispara esquiva ou passo seguro. Uma diagonal
  // com dois dedos, um arrasto ou um cancelamento nunca conta como toque.
  press(id: number, key: number, time: number) {
    const single = !this.fingers.size && [UP, DOWN, LEFT, RIGHT].includes(key);
    const twice = single && this.last?.key === key && time - this.last.time < 300;
    this.last = undefined;
    this.candidate = single && !twice ? { key, time } : undefined;
    this.fingers.set(id, key);
    return twice;
  }

  move(id: number, keys: number) {
    if (!this.fingers.has(id) || keys === this.fingers.get(id)) return false;
    this.candidate = undefined;
    this.fingers.set(id, keys);
    return true;
  }

  release(id: number, time: number, canceled = false) {
    if (!this.fingers.delete(id)) return false;
    if (!canceled && this.candidate && time - this.candidate.time < 220) {
      this.last = { key: this.candidate.key, time };
    }
    this.candidate = undefined;
    return true;
  }

  reset() {
    this.fingers.clear();
    this.last = this.candidate = undefined;
  }
}
