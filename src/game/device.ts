import { useSyncExternalStore } from "react";
import { loadPrefs, type DevicePref } from "@/game/prefs";

/** "touch": manche e botões na tela. "desk": teclado e mouse. */
export type Device = "touch" | "desk";

let current: Device = "touch";
let forced: DevicePref = "auto";
let started = false;
const listeners = new Set<() => void>();

function set(next: Device) {
  if (next === current) return;
  current = next;
  for (const fn of listeners) fn();
}

function guess(): Device {
  // Ponteiro fino que paira = mouse ou trackpad como entrada principal.
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches ? "desk" : "touch";
}

const GAME_KEYS = /^(Key[WASD]|Arrow(Up|Down|Left|Right)|Space|Shift(Left|Right))$/;

function start() {
  if (started) return;
  started = true;
  forced = loadPrefs().device;
  current = forced === "auto" ? guess() : forced;
  // Notebook com tela de toque e tablet com teclado trocam na hora do uso.
  const byPointer = (e: PointerEvent) => {
    if (forced !== "auto") return;
    if (e.pointerType !== "mouse") set("touch");
    else if (e.type === "pointerdown" || Math.abs(e.movementX) + Math.abs(e.movementY) > 2)
      set("desk");
  };
  const byKey = (e: KeyboardEvent) => {
    if (forced === "auto" && GAME_KEYS.test(e.code)) set("desk");
  };
  window.addEventListener("pointerdown", byPointer, true);
  window.addEventListener("pointermove", byPointer, { capture: true, passive: true });
  window.addEventListener("keydown", byKey, true);
}

export function forceDevice(pref: DevicePref) {
  start();
  forced = pref;
  set(pref === "auto" ? guess() : pref);
}

function subscribe(fn: () => void) {
  start();
  listeners.add(fn);
  // `start` pode ter mudado o valor lido na primeira pintura.
  fn();
  return () => {
    listeners.delete(fn);
  };
}

export function useDevice(): Device {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => "touch",
  );
}
