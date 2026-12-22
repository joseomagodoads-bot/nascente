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
  sword: number;
};

export type Clip = { dur: number; keys: { t: number; p: BodyPose }[] };

function pose(p: Partial<BodyPose>): BodyPose {
  return {
    sx: 0,
    sy: 0,
    sz: 0,
    elbow: 0.4,
    lx: 0.3,
    lz: 0.2,
    spineX: 0,
    spineY: 0,
    spineZ: 0,
    thighL: 0,
    thighR: 0,
    sword: -1.1,
    ...p,
  };
}

function clip(keys: { t: number; p: Partial<BodyPose> }[]): Clip {
  return { dur: 1, keys: keys.map((k) => ({ t: k.t, p: pose(k.p) })) };
}

const CLIPS: Record<string, Clip> = {
  slash: clip([
    { t: 0, p: { sx: -0.2, sz: -0.55, elbow: 0.85, spineY: -0.25, thighR: 0.15 } },
    { t: 0.2, p: { sx: -0.55, sz: -0.7, elbow: 1.05, spineY: -0.4, thighR: 0.3 } },
    { t: 0.46, p: { sx: -0.35, sz: 0.65, elbow: 0.45, spineY: 0.4, thighL: 0.35, thighR: -0.1 } },
    { t: 1, p: { sx: 0.15, sz: -0.15, elbow: 0.45, spineY: 0.05 } },
  ]),
  reverse: clip([
    { t: 0, p: { sx: -0.3, sz: 0.6, elbow: 0.5, spineY: 0.3 } },
    { t: 0.22, p: { sx: -1.15, sz: 0.45, elbow: 0.35, spineY: 0.4, spineX: -0.15 } },
    { t: 0.5, p: { sx: -0.2, sz: -0.65, elbow: 0.9, spineY: -0.4, thighR: 0.4 } },
    { t: 1, p: { sx: 0.15, sz: -0.15, elbow: 0.45 } },
  ]),
  overhead: clip([
    { t: 0, p: { sx: -1.6, sz: 0, elbow: 0.25, spineX: -0.3, thighR: -0.15 } },
    { t: 0.28, p: { sx: -2.15, sz: 0.05, elbow: 0.15, spineX: -0.4, thighR: -0.25 } },
    { t: 0.52, p: { sx: 0.15, sz: 0, elbow: 0.55, spineX: 0.35, thighL: 0.55, thighR: 0.1 } },
    { t: 1, p: { sx: 0.2, sz: -0.1, elbow: 0.4, spineX: 0.05 } },
  ]),
  cone: clip([
    { t: 0, p: { sx: -0.4, sz: -0.6, elbow: 0.9, spineY: -0.35 } },
    { t: 0.45, p: { sx: -0.5, sz: 0.7, elbow: 0.4, spineY: 0.45, thighL: 0.4 } },
    { t: 1, p: { sx: 0.1, sz: 0.1, elbow: 0.45 } },
  ]),
  bolt: clip([
    { t: 0, p: { sx: -0.5, sz: -0.2, elbow: 1.1, spineY: -0.1 } },
    { t: 0.4, p: { sx: -1.35, sz: 0.05, elbow: 0.15, spineX: 0.2, thighR: 0.55 } },
    { t: 1, p: { sx: -0.2, sz: -0.1, elbow: 0.5 } },
  ]),
  nova: clip([
    { t: 0, p: { sx: -2.0, elbow: 0.2, spineX: -0.45, lx: -1.4, lz: 0.3 } },
    { t: 0.55, p: { sx: 0.25, elbow: 0.6, spineX: 0.45, thighL: 0.6, thighR: 0.6 } },
    { t: 1, p: { sx: 0.15, elbow: 0.4 } },
  ]),
  dash: clip([
    { t: 0, p: { sx: 0.2, sz: -0.2, elbow: 0.4, spineX: 0.25, thighR: 0.6 } },
    { t: 0.5, p: { sx: -1.1, sz: 0, elbow: 0.2, spineX: 0.4, thighR: 0.9 } },
    { t: 1, p: { spineX: 0.05, thighR: 0.1 } },
  ]),
  buff: clip([
    { t: 0.45, p: { sx: -2.1, elbow: 0.2, spineX: -0.2, lx: -1.8, lz: 0.35 } },
    { t: 1, p: { sx: -0.8, elbow: 0.4 } },
  ]),
  heal: clip([
    { t: 0.4, p: { sx: 0.3, elbow: 0.7, spineX: 0.45, thighL: 1.1, thighR: 1.1 } },
    { t: 1, p: { spineX: 0.05, thighL: 0.1 } },
  ]),
  root: clip([
    { t: 0.35, p: { sx: -1.8, elbow: 0.2, spineX: -0.25 } },
    { t: 0.6, p: { sx: 0.35, elbow: 0.35, spineX: 0.5, thighL: 0.3, thighR: 0.3 } },
    { t: 1, p: { sx: 0.15, elbow: 0.4 } },
  ]),
  storm: clip([
    { t: 0, p: { sx: -0.8, sz: -0.55, spineY: -0.5, elbow: 0.6 } },
    { t: 0.35, p: { sx: -0.9, sz: 0.1, spineY: 0.1, elbow: 0.5 } },
    { t: 0.7, p: { sx: -0.8, sz: 0.6, spineY: 0.5, elbow: 0.55 } },
    { t: 1, p: { sx: 0.15, sz: -0.1, spineY: 0, elbow: 0.4 } },
  ]),
  summon: clip([
    { t: 0.4, p: { sx: -1.9, lx: -1.7, lz: 0.4, elbow: 0.25, spineX: -0.25 } },
    { t: 1, p: { sx: -0.4, elbow: 0.4 } },
  ]),
  execute: clip([
    { t: 0.25, p: { sx: -2.15, elbow: 0.15, spineX: -0.45, spineY: -0.2, thighR: -0.2 } },
    { t: 0.55, p: { sx: 0.2, elbow: 0.5, spineX: 0.4, spineY: 0.35, thighL: 0.6 } },
    { t: 1, p: { sx: 0.15, elbow: 0.4, spineX: 0 } },
  ]),
};

export const SWORD_CLIPS = ["slash", "reverse", "overhead"] as const;

export function skillClipId(fx: string, ult: boolean) {
  if (ult && fx !== "execute") return fx === "storm" ? "storm" : "execute";
  if (CLIPS[fx]) return fx;
  return "slash";
}

export function sampleClip(id: string, t: number): BodyPose | null {
  const clip = CLIPS[id];
  if (!clip) return null;
  const keys = clip.keys;
  const u = Math.min(1, Math.max(0, t));
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].t < u) i++;
  const a = keys[i];
  const b = keys[Math.min(keys.length - 1, i + 1)];
  const span = Math.max(0.0001, b.t - a.t);
  const k = Math.min(1, Math.max(0, (u - a.t) / span));
  const out = { ...a.p };
  (Object.keys(out) as (keyof BodyPose)[]).forEach((key) => {
    out[key] = a.p[key] + (b.p[key] - a.p[key]) * k;
  });
  return out;
}
