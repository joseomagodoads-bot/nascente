import type { QualityPref } from "@/game/quality";

const KEY = "nascente-prefs-v1";
export type DevicePref = "auto" | "touch" | "desk";

export type Prefs = {
  look: number;
  invertY: boolean;
  follow: boolean;
  device: DevicePref;
  padPosition: "bottom" | "side";
  quality: QualityPref;
  meter: boolean;
  fluid: boolean;
  compactHud: boolean;
  /** Degrau de desempenho lembrado pelo modo automático. */
  rung: number;
  /** Volumes independentes, preservados mesmo com o jogo em silêncio. */
  effects: number;
  ambience: number;
  music: number;
  muted: boolean;
  /** Reduz tremores, mudança de campo de visão e movimento do menu. */
  steady: boolean;
  /** Ajuste em graus sobre o campo de visão ideal para a orientação da tela. */
  fov: number;
};

export const LOOK_MIN = 0.4;
export const LOOK_MAX = 2;
export function initialPrefs(): Prefs {
  return {
    look: 1, invertY: false, follow: true, device: "auto", padPosition: "bottom", quality: "auto", meter: false, fluid: true, compactHud: true, rung: -1,
    effects: 0.85, ambience: 0.62, music: 0.5, muted: false,
    steady: typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches,
    fov: 0,
  };
}

export function loadPrefs(): Prefs {
  const base = initialPrefs();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>;
    const number = (key: "look" | "effects" | "music" | "ambience" | "fov", min: number, max: number) => {
      const value = raw[key];
      if (typeof value === "number" && Number.isFinite(value)) base[key] = Math.min(max, Math.max(min, value));
    };
    number("look", LOOK_MIN, LOOK_MAX);
    number("fov", -6, 15);
    for (const key of ["effects", "music", "ambience"] as const) number(key, 0, 1);
    for (const key of ["invertY", "follow", "meter", "fluid", "compactHud", "muted", "steady"] as const) {
      if (typeof raw[key] === "boolean") base[key] = raw[key];
    }
    if (raw.quality && ["ultra", "alta", "media", "leve", "minima"].includes(raw.quality)) base.quality = raw.quality;
    if (typeof raw.rung === "number" && Number.isInteger(raw.rung) && raw.rung >= 0 && raw.rung < 8) base.rung = raw.rung;
    if (raw.padPosition === "side") base.padPosition = "side";
    if (raw.device === "touch" || raw.device === "desk") base.device = raw.device;
  } catch {
    /* Armazenamento desativado ou ilegível. */
  }
  return base;
}

export function savePrefs(prefs: Prefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* vale só até fechar */
  }
}
