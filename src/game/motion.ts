/**
 * Pose do corpo inteiro. O herói olha para +z e a mão direita fica em -x.
 * Convenção: braço e coxa positivos vão para a FRENTE; `elbow` dobra o antebraço
 * para a frente; `sz` negativo abre o braço direito para fora.
 */
export type BodyPose = {
  sx: number;
  sy: number;
  sz: number;
  elbow: number;
  lx: number;
  lz: number;
  spineX: number;
  spineY: number;
  spineZ: number;
  thighL: number;
  thighR: number;
  /** Ângulo da lâmina no punho: 1.6 em guarda, 2.8 estendida no golpe. */
  sword: number;
};

export type Clip = { keys: { t: number; p: BodyPose }[] };

const REST: BodyPose = {
  sx: 0.3,
  sy: 0,
  sz: -0.22,
  elbow: 0.7,
  lx: 0.25,
  lz: 0.25,
  spineX: 0.1,
  spineY: -0.15,
  spineZ: 0,
  thighL: 0.25,
  thighR: -0.12,
  sword: 1.7,
};

function clip(...keys: ({ t: number } & Partial<BodyPose>)[]): Clip {
  return { keys: keys.map(({ t, ...p }) => ({ t, p: { ...REST, ...p } })) };
}

/** Momento do clipe (0 a 1) em que o golpe de espada acerta. */
export const STRIKE_AT = 0.42;
/** A partir daqui o golpe já pode ser cancelado no próximo golpe ou numa rolagem. */
export const CANCEL_AT = 0.62;

const CLIPS: Record<string, Clip> = {
  slash: clip(
    { t: 0 },
    { t: 0.28, sx: 1.15, sz: -1.35, elbow: 1, spineY: -0.95, spineX: 0.05, thighL: 0.1, thighR: 0.2, lx: 0.7, lz: 0.1, sword: 2 },
    { t: 0.48, sx: 1.3, sz: 0.55, elbow: 0.12, spineY: 0.75, spineX: 0.3, thighL: 0.8, thighR: -0.5, lx: -0.5, lz: 0.6, sword: 2.9 },
    { t: 0.66, sx: 1.05, sz: 0.85, elbow: 0.35, spineY: 0.85, spineX: 0.26, thighL: 0.75, thighR: -0.45, lx: -0.55, lz: 0.6, sword: 2.7 },
    { t: 1 },
  ),
  reverse: clip(
    { t: 0, sx: 1, sz: 0.8, elbow: 0.5, spineY: 0.7, sword: 2.5 },
    { t: 0.26, sx: 1.25, sz: 1, elbow: 1.1, spineY: 0.9, thighL: 0.2, thighR: 0.1, sword: 2.1 },
    { t: 0.48, sx: 1.4, sz: -1.1, elbow: 0.12, spineY: -0.7, spineX: 0.26, thighR: 0.8, thighL: -0.5, lx: 0.6, lz: 0.4, sword: 2.9 },
    { t: 0.66, sx: 1.15, sz: -1.4, elbow: 0.3, spineY: -0.85, spineX: 0.22, thighR: 0.75, thighL: -0.45, lx: 0.6, lz: 0.4, sword: 2.7 },
    { t: 1 },
  ),
  overhead: clip(
    { t: 0 },
    { t: 0.3, sx: 2.95, sz: -0.1, elbow: 0.8, spineX: -0.32, spineY: -0.2, thighL: 0.45, thighR: -0.2, lx: 2.6, lz: -0.2, sword: 2 },
    { t: 0.46, sx: 1.1, sz: 0.1, elbow: 0.1, spineX: 0.62, spineY: 0.12, thighL: 1.05, thighR: -0.6, lx: 1, lz: -0.2, sword: 2.7 },
    { t: 0.72, sx: 0.8, sz: 0.1, elbow: 0.15, spineX: 0.68, spineY: 0.12, thighL: 1.05, thighR: -0.6, lx: 0.8, lz: -0.1, sword: 2.7 },
    { t: 1 },
  ),
  minerar: clip(
    { t: 0 },
    { t: 0.24, sx: 2.7, sz: -0.15, elbow: 1.1, spineX: -0.22, spineY: -0.35, thighL: 0.4, thighR: -0.25, lx: 2.3, lz: -0.3, sword: 1.5 },
    { t: 0.42, sx: 1.25, sz: 0.1, elbow: 0.2, spineX: 0.48, spineY: 0.1, thighL: 0.75, thighR: -0.45, lx: 1.15, lz: -0.35, sword: 2 },
    { t: 0.56, sx: 1.4, sz: 0.1, elbow: 0.3, spineX: 0.4, spineY: 0.05, thighL: 0.7, thighR: -0.42, lx: 1.25, lz: -0.35, sword: 1.9 },
    { t: 1 },
  ),
  cortar: clip(
    { t: 0 },
    { t: 0.24, sx: 1.5, sz: -1.25, elbow: 1, spineX: 0.05, spineY: -0.95, thighL: 0.2, thighR: 0.2, lx: 1.2, lz: -0.6, sword: 1.7 },
    { t: 0.42, sx: 1.4, sz: 0.35, elbow: 0.15, spineX: 0.24, spineY: 0.55, thighL: 0.7, thighR: -0.45, lx: 1.1, lz: 0.2, sword: 2.2 },
    { t: 0.56, sx: 1.4, sz: 0.25, elbow: 0.25, spineX: 0.2, spineY: 0.45, thighL: 0.65, thighR: -0.4, lx: 1.1, lz: 0.15, sword: 2.1 },
    { t: 1 },
  ),
  cone: clip(
    { t: 0 },
    { t: 0.25, sx: 1.1, sz: -1.4, elbow: 0.9, spineY: -1, thighR: 0.2, sword: 2.1 },
    { t: 0.5, sx: 1.3, sz: 0.8, elbow: 0.1, spineY: 0.9, spineX: 0.25, thighL: 0.8, thighR: -0.5, lx: -0.5, sword: 2.9 },
    { t: 1 },
  ),
  bolt: clip(
    { t: 0 },
    { t: 0.2, lx: 0.6, lz: 0.7, spineY: -0.5, elbow: 0.8 },
    { t: 0.42, lx: 1.6, lz: -0.05, spineY: 0.45, spineX: 0.2, thighL: 0.65, thighR: -0.4 },
    { t: 1 },
  ),
  nova: clip(
    { t: 0 },
    { t: 0.28, sx: 2.8, elbow: 0.5, spineX: -0.35, lx: 2.6, lz: 0.3, sword: 2 },
    { t: 0.5, sx: 0.9, elbow: 0.2, spineX: 0.75, lx: 0.8, thighL: 1.2, thighR: 0.3, sword: 2.7 },
    { t: 1 },
  ),
  dash: clip(
    { t: 0, sx: -0.6, elbow: 0.4, spineX: 0.55, thighL: 0.9, thighR: -0.8, lx: 0.8 },
    { t: 0.5, sx: 1.4, sz: 0, elbow: 0.1, spineX: 0.45, thighL: 0.9, thighR: -0.8, lx: -0.6, sword: 3 },
    { t: 1 },
  ),
  buff: clip(
    { t: 0 },
    { t: 0.4, sx: 2.9, sz: -0.3, elbow: 0.15, spineX: -0.25, lx: 0.9, lz: 0.7, sword: 3 },
    { t: 0.7, sx: 2.9, sz: -0.3, elbow: 0.15, spineX: -0.25, lx: 0.9, lz: 0.7, sword: 3 },
    { t: 1 },
  ),
  heal: clip(
    { t: 0 },
    { t: 0.35, sx: 0.6, elbow: 1.2, spineX: 0.5, thighL: 1.3, thighR: 0.3, lx: 1, lz: -0.3 },
    { t: 0.7, sx: 0.6, elbow: 1.2, spineX: 0.4, thighL: 1.3, thighR: 0.3, lx: 1, lz: -0.3 },
    { t: 1 },
  ),
  storm: clip(
    { t: 0 },
    { t: 0.25, sx: 1.2, sz: -1.4, spineY: -1, elbow: 0.4, sword: 2.4 },
    { t: 0.6, sx: 1.4, sz: 0.8, spineY: 0.9, elbow: 0.1, thighL: 0.7, thighR: -0.4, sword: 2.9 },
    { t: 1 },
  ),
};
CLIPS.root = CLIPS.nova;
CLIPS.summon = CLIPS.buff;
CLIPS.execute = CLIPS.overhead;

export const SWORD_CLIPS = ["slash", "reverse", "overhead"] as const;

export function skillClipId(fx: string, ult: boolean) {
  if (ult && fx !== "execute") return fx === "storm" ? "storm" : fx === "buff" || fx === "summon" ? "buff" : fx === "heal" ? "heal" : "nova";
  if (CLIPS[fx]) return fx;
  return "slash";
}

export function sampleClip(id: string, t: number): BodyPose | null {
  const clip = CLIPS[id];
  if (!clip) return null;
  const keys = clip.keys;
  const u = Math.min(1, Math.max(0, t));
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1].t < u) i++;
  const a = keys[i];
  const b = keys[Math.min(keys.length - 1, i + 1)];
  const span = Math.max(0.0001, b.t - a.t);
  const lin = Math.min(1, Math.max(0, (u - a.t) / span));
  const k = lin * lin * (3 - 2 * lin);
  const out = { ...a.p };
  (Object.keys(out) as (keyof BodyPose)[]).forEach((key) => {
    out[key] = a.p[key] + (b.p[key] - a.p[key]) * k;
  });
  return out;
}

export const ROLL = {
  /** Rolagem: 0,62 s, cerca de 4,6 blocos, intocável na primeira parte. */
  dur: 0.62,
  dist: 4.6,
  safeFrom: 0.03,
  safeTo: 0.4,
  cost: 24,
};

export const BACKSTEP = { dur: 0.42, dist: 2.3, safeFrom: 0.02, safeTo: 0.22, cost: 14 };

/** Quanto do caminho já foi feito em `u` (0 a 1): arranca forte e assenta no fim. */
export function rollTravel(u: number) {
  const v = Math.min(1, Math.max(0, u));
  return 1 - (1 - v) ** 1.9;
}

/** Giro do corpo: a cambalhota termina antes do fim, o resto é levantar. */
export function rollSpin(u: number) {
  const v = Math.min(1, Math.max(0, (u - 0.04) / 0.74));
  return v * v * (3 - 2 * v) * Math.PI * 2;
}

/** 0 em pé, 1 encolhido como bola. */
export function rollTuck(u: number) {
  const up = Math.min(1, u / 0.16);
  const out = Math.min(1, Math.max(0, (1 - u) / 0.34));
  return Math.min(up, out * out * (3 - 2 * out));
}
