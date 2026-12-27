/** Shared between the collision checks and their visual effects. */
export const Zs = {
  Disc: 0,
  Cone: 1,
  Line: 2,
  Ring: 3,
  /** Arena inteira, menos os abrigos em `safe`. */
  Doom: 4,
} as const;
export type Zs = (typeof Zs)[keyof typeof Zs];
