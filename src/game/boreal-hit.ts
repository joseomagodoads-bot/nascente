export type BorealWarning = {
  x: number;
  z: number;
  radius: number;
  progress: number;
  kind: "bite" | "wave" | "vortex";
};

/** O aviso no lago e o dano consultam o mesmo volume, à altura do peito. */
export function borealHit(
  warning: BorealWarning,
  feet: { x: number; y: number; z: number },
  surface: number,
): boolean {
  const d2 = (feet.x - warning.x) ** 2 + (feet.z - warning.z) ** 2;
  const r2 = warning.radius ** 2;
  if (d2 > r2) return false;
  const depth = surface - (feet.y + 1.1);
  switch (warning.kind) {
    case "bite":
      return d2 + depth * depth <= r2;
    case "wave":
      return depth <= 2.5 && depth >= -18;
    case "vortex":
      return depth > 1.5;
  }
}
