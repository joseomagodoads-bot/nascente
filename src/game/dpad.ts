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

type Mode = "ground" | "ready" | "flying";
type Tap = { key: number; time: number; mode: Mode };
const DIRECTIONS: Record<string, number> = {
  KeyW: UP, ArrowUp: UP, KeyS: DOWN, ArrowDown: DOWN,
  KeyA: LEFT, ArrowLeft: LEFT, KeyD: RIGHT, ArrowRight: RIGHT,
};
export function keyDirection(code: string) {
  return DIRECTIONS[code] ?? 0;
}

// Na construção a decolagem fica no duplo Pular para preservar o passo seguro.
export function directionMode(flying: boolean, canFly: boolean, build: boolean): Mode {
  return flying ? "flying" : canFly && !build ? "ready" : "ground";
}

function flightGesture(key: number, mode: Mode) {
  return (mode !== "ground" && key === UP) || (mode === "flying" && key === DOWN);
}

export class DirectionInput<Id = number> {
  private fingers = new Map<Id, number>();
  private last?: Tap;
  private candidate?: Tap;
  private lift?: { id: Id; axis: 1 | -1 };

  get axis() {
    return this.lift?.axis ?? 0;
  }

  get keys() {
    let mask = 0;
    for (const keys of this.fingers.values()) mask |= keys;
    return mask;
  }

  // Devolve true só quando o gesto ainda deve acionar esquiva ou passo seguro.
  // Com asas em combate, dois toques à frente decolam em vez de rolar.
  press(id: Id, key: number, time: number, mode: Mode = "ground") {
    const single = !this.fingers.size && [UP, DOWN, LEFT, RIGHT].includes(key);
    const vertical = flightGesture(key, mode);
    const twice =
      single &&
      this.last?.key === key &&
      this.last.mode === mode && time >= this.last.time &&
      time - this.last.time < (vertical ? 320 : 300);
    this.last = undefined;
    this.candidate = single && !twice ? { key, time, mode } : undefined;
    this.fingers.set(id, key);
    if (twice && vertical) this.lift = { id, axis: key === UP ? 1 : -1 };
    return twice && !vertical && mode !== "flying";
  }

  move(id: Id, keys: number) {
    if (!this.fingers.has(id) || keys === this.fingers.get(id)) return false;
    this.candidate = undefined;
    // O mesmo dedo pode virar sem parar de subir. Centro, saída ou
    // inversão vertical encerram o comando, mesmo com outro dedo na tela.
    if (this.lift?.id === id && (!keys || keys & (this.lift.axis > 0 ? DOWN : UP))) {
      this.lift = undefined;
    }
    this.fingers.set(id, keys);
    return true;
  }

  release(id: Id, time: number, canceled = false) {
    if (!this.fingers.delete(id)) return false;
    if (this.lift?.id === id) this.lift = undefined;
    if (!canceled && this.candidate) {
      const { key, mode } = this.candidate;
      const vertical = flightGesture(key, mode);
      if (time - this.candidate.time < (vertical ? 240 : 220)) this.last = { key, mode, time };
    }
    this.candidate = undefined;
    return true;
  }

  cancelTap() {
    this.last = this.candidate = undefined;
  }

  reset() {
    this.fingers.clear();
    this.lift = undefined;
    this.cancelTap();
  }
}
