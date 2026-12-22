const KEY = "nascente-prefs-v1";

/** "auto" segue o que o jogador está usando. */
export type DevicePref = "auto" | "touch" | "desk";

export type Prefs = {
  /** Multiplica o arrasto da câmera. 1 = padrão. */
  look: number;
  /** Arrastar para baixo olha para cima. */
  invertY: boolean;
  /** Correr de lado gira a câmera junto, de leve. */
  follow: boolean;
  device: DevicePref;
};

export const LOOK_MIN = 0.4;
export const LOOK_MAX = 2;

export function loadPrefs(): Prefs {
  const base: Prefs = { look: 1, invertY: false, follow: true, device: "auto" };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>;
    if (typeof raw.look === "number" && Number.isFinite(raw.look)) base.look = Math.min(LOOK_MAX, Math.max(LOOK_MIN, raw.look));
    if (typeof raw.invertY === "boolean") base.invertY = raw.invertY;
    if (typeof raw.follow === "boolean") base.follow = raw.follow;
    if (raw.device === "touch" || raw.device === "desk") base.device = raw.device;
  } catch {
    /* sem armazenamento, vale o padrão */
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
