import { CLASSES, type Weapon as ClassWeapon } from "@/game/classes";
import { ARMS, type Weapon } from "@/game/gear";

// Além dos escudos nativos, o broquel cabe no antebraço livre de quem
// luta com uma só mão. A postura vem da classe, não do metal da arma.
const shieldWeapons = new Set(
  CLASSES.filter(({ off, stance }) =>
    off === "shield" || off === "tower" || (off === "none" && (stance === "fence" || stance === "casual")),
  ).map(({ weapon }) => weapon),
);

export function acceptsShield(held: ClassWeapon): boolean {
  return shieldWeapons.has(held);
}

/** Armas de ofício antigas não têm especialidade. Continuam compartilháveis. */
export function acceptsWeapon(held: ClassWeapon, weapon: Weapon): boolean {
  return ARMS[held].family === weapon.family && (!weapon.specialty || weapon.specialty === held);
}
