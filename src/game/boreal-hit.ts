export const FRACTURE_CORE = 3;
export const FRACTURE_STEP = Math.PI / 3;
export const FRACTURE_HALF = FRACTURE_STEP / 4;

export type BorealWarning = {
  x: number;
  z: number;
  radius: number;
  progress: number;
  kind: "bite" | "wave" | "vortex" | "fracture";
  yaw?: number;
  echo?: boolean;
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
    case "fracture": {
      // Seis fendas atravessam a coluna de água. A segunda maré inverte os vãos.
      const a = Math.atan2(feet.z - warning.z, feet.x - warning.x) - (warning.yaw ?? 0);
      return depth >= -18 && (d2 <= FRACTURE_CORE ** 2 || Math.abs(a - FRACTURE_STEP * Math.round(a / FRACTURE_STEP)) <= FRACTURE_HALF);
    }
    case "bite":
      return d2 + depth * depth <= r2;
    case "wave":
      return depth <= 2.5 && depth >= -18;
    case "vortex":
      return depth > 1.5;
  }
}
