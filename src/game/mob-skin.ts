import { Euler, Matrix4, type BufferGeometry } from "three";
import type { Kit } from "./monster-kit";

type Plan = Kit["plan"];

// Convert every part to the same bind space once. The normal Three.js skinning
// path now works across pivots, including on the CPU for picking and framing.
export function bindSkin(plan: Plan) {
  const indices = new Map(plan.map((p, i) => [p.name, i]));
  const rest: Matrix4[] = [];
  const bend: { parent: number; radius: number; child: number }[] = [];
  for (const j of plan) {
    const index = rest.length;
    const parent = j.parent === null ? -1 : indices.get(j.parent)!;
    const frame = new Matrix4().makeRotationFromEuler(new Euler(...j.rot)).setPosition(...j.pos);
    if (parent >= 0) frame.premultiply(rest[parent]);
    rest.push(frame);
    // Leave teeth, heads, armour accessories, weapons and rigid plates alone.
    const radius = /^(?:low)?(?:fore|shin)/.test(j.name)
      ? 0.114
      : /^(?:neck|tail|tent|vertebra|cape)/.test(j.name)
        ? 0.105
        : /^(?:low)?(?:leg|arm)/.test(j.name)
          ? 0.122
          : 0;
    bend.push({ parent, radius: Math.min(radius, Math.hypot(...j.pos) * 0.45), child: -1 });
    if (bend[index].radius && parent >= 0 && bend[parent].radius) bend[parent].child = index;
  }
  function skin(parts: BufferGeometry[], bone: number, smooth = false) {
    const { parent, radius, child } = bend[bone];
    const end = child >= 0 ? plan[child].pos : null;
    for (const g of parts) {
      // Membranes already have hand-painted weights at a shared elbow.
      if (smooth && radius > 0 && parent >= 0 && !g.userData.membrane) {
        const p = g.getAttribute("position"),
          ids = g.getAttribute("skinIndex"),
          w = g.getAttribute("skinWeight");
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            y = p.getY(i),
            z = p.getZ(i);
          let d = (x * x + y * y + z * z) / (radius * radius),
            other = parent;
          if (end) {
            const r = bend[child].radius;
            const q = ((x - end[0]) ** 2 + (y - end[1]) ** 2 + (z - end[2]) ** 2) / (r * r);
            if (q < d) {
              d = q;
              other = child;
            }
          }
          if (d >= 1) continue;
          const amount = Math.round(127 * (1 - d) * (1 - d) * (1 + 2 * d)) / 255;
          ids.setY(i, other);
          w.setXY(i, 1 - amount, amount);
        }
      }
      g.applyMatrix4(rest[bone]);
    }
    return parts;
  }
  return { skin, inverses: rest.map((m) => m.clone().invert()) };
}
