import * as THREE from "three";
import type { AllyId } from "@/game/classes";
import { Hero } from "@/game/hero";
import type { Soulful } from "@/game/hero-body";
import { rollLook } from "@/game/looks";
import { PAT } from "@/game/races";
import { Sculpt, makeHeroMaterial, type HeroMaterial, type Surf } from "@/game/sculpt";

/** O corpo de um aliado: gente (usa o mesmo `Hero`) ou peça esculpida. */
export type AllyBody = {
  group: THREE.Group;
  size: number;
  /** Fica parado e atira, ou anda e morde. */
  still: boolean;
  strike: string;
  pose: (o: { t: number; dt: number; speed: number; phase: number; hit: number; fade: number }) => void;
  dispose: () => void;
};

const FUR: Surf = [0.95, 0, 0, PAT.fur];
const WOOD: Surf = [0.9, 0, 0, PAT.bark];
const IRON: Surf = [0.35, 0.45, 0, PAT.metal];
const GLOW: Surf = [0.3, 0, 1.5, 0];

function wolf(hue: number): AllyBody {
  const mat = makeHeroMaterial();
  const group = new THREE.Group();
  const s = new Sculpt();
  const coat = 0x8a8378;
  const dark = 0x4a443e;
  const pale = 0xcfc6b4;
  // Corpo ao longo de z, focinho em +z.
  s.tube([[0, 0.6, -0.5], [0, 0.66, -0.3], [0, 0.64, 0], [0, 0.7, 0.28], [0, 0.82, 0.46]], [0.1, 0.17, 0.165, 0.215, 0.15], (_x, y, _z, o) => o.set(y > 0.74 ? dark : y < 0.56 ? pale : coat), FUR, 0, { segs: 14, steps: 4 });
  for (let i = 0; i < 9; i++) s.cone([((i % 3) - 1) * 0.05, 0.84 - Math.abs(i - 5) * 0.012, 0.42 - i * 0.07], 0.05, 0.13, dark, FUR, 0, [-1.1, 0, ((i % 3) - 1) * -0.4]);
  s.ball([0, 0.92, 0.58], [0.125, 0.12, 0.15], coat, FUR);
  s.tube([[0, 0.9, 0.64], [0, 0.875, 0.76], [0, 0.865, 0.86]], [0.075, 0.055, 0.036], pale, FUR, 0, { segs: 10 });
  s.ball([0, 0.882, 0.885], [0.024, 0.018, 0.018], 0x14100e, [0.2, 0, 0, 0]);
  for (const x of [-1, 1]) {
    s.cone([x * 0.07, 0.99, 0.54], 0.045, 0.14, dark, FUR, 0, [-0.1, 0, -x * 0.2], 0.5);
    s.ball([x * 0.06, 0.945, 0.695], 0.017, hue, GLOW);
  }
  s.ring([0, 0.8, 0.44], [0.16, 0.18, 0.12], hue, IRON, 0, [0.9, 0, 0]);
  const body = new THREE.Mesh(s.build(false), mat);
  const l = new Sculpt();
  l.tube([[0, 0.05, 0], [0, -0.2, 0.03], [0, -0.34, -0.03], [0, -0.52, 0.01]], [0.075, 0.055, 0.036, 0.034], coat, FUR, 0, { segs: 9 });
  l.ball([0, -0.55, 0.04], [0.045, 0.03, 0.065], dark, FUR);
  const legGeo = l.build(false);
  const legs = [[-0.11, 0.3], [0.11, 0.3], [0.1, -0.36], [-0.1, -0.36]].map(([x, z]) => {
    const m = new THREE.Mesh(legGeo, mat);
    m.position.set(x, 0.58, z);
    return m;
  });
  const tg = new Sculpt();
  tg.tube([[0, 0, 0], [0, -0.05, -0.2], [0, -0.16, -0.4]], [0.05, 0.08, 0.01], dark, FUR, 0, { segs: 9 });
  const tail = new THREE.Mesh(tg.build(false), mat);
  tail.position.set(0, 0.66, -0.48);
  group.add(body, tail, ...legs);
  for (const m of [body, ...legs]) m.castShadow = true;
  return {
    group, size: 1, still: false, strike: "",
    pose: ({ t, speed, phase, hit, fade }) => {
      const run = Math.min(1, speed / 4);
      legs.forEach((g, i) => (g.rotation.x = Math.sin(phase + [0, 0.6, 3.4, 3.9][i]) * 0.75 * run));
      body.position.y = Math.abs(Math.sin(phase)) * 0.05 * run + Math.sin(t * 2) * 0.004;
      body.rotation.x = -hit * 0.35;
      body.position.z = hit * 0.35;
      tail.rotation.set(-0.3 + run * 0.5, Math.sin(t * 7) * 0.3, 0);
      mat.tint.fade.value = fade;
    },
    dispose: () => {
      body.geometry.dispose();
      legGeo.dispose();
      tail.geometry.dispose();
      mat.dispose();
    },
  };
}

function machine(kind: "torreta" | "totem", hue: number): AllyBody {
  const mat = makeHeroMaterial();
  const group = new THREE.Group();
  const s = new Sculpt();
  const top = new Sculpt();
  if (kind === "torreta") {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094;
      s.tube([[0, 0.55, 0], [Math.sin(a) * 0.26, 0.3, Math.cos(a) * 0.26], [Math.sin(a) * 0.34, 0, Math.cos(a) * 0.34]], [0.045, 0.035, 0.05], 0x6a6e78, IRON);
    }
    s.cyl([0, 0.56, 0], 0.13, 0.12, 0xb87a3a, IRON);
    top.box([0, 0.14, -0.02], [0.3, 0.24, 0.34], 0xb87a3a, IRON);
    for (const x of [-1, 1]) {
      top.cyl([x * 0.07, 0.15, 0.32], 0.036, 0.42, 0x4a4e58, IRON, 0, [Math.PI / 2, 0, 0]);
      top.cyl([x * 0.17, 0.14, -0.04], 0.09, 0.05, 0x8a8e98, IRON, 0, [0, 0, Math.PI / 2]);
    }
    top.ball([0, 0.29, 0.02], 0.06, hue, GLOW);
    top.cyl([0.08, 0.34, -0.14], 0.025, 0.2, 0x4a4e58, IRON);
  } else {
    s.cyl([0, 0.05, 0], 0.26, 0.1, 0x6d6a66, [0.95, 0, 0, PAT.stone]);
    for (let i = 0; i < 3; i++) {
      const y = 0.3 + i * 0.38;
      s.box([0, y, 0], [0.34 - i * 0.03, 0.35, 0.32 - i * 0.03], [0x8a5a34, 0x4a7a7a, 0xa8482e][i], WOOD);
      for (const x of [-1, 1]) s.ball([x * 0.08, y + 0.04, 0.155 - i * 0.012], [0.04, 0.03, 0.02], hue, GLOW);
      s.box([0, y - 0.09, 0.16 - i * 0.012], [0.17, 0.04, 0.03], 0xf0e6d0, WOOD);
    }
    for (const x of [-1, 1]) for (let i = 0; i < 4; i++) s.cone([x * 0.13, 1.08, 0], 0.045, 0.42 - i * 0.05, i % 2 ? 0xf0e6d0 : 0xb03a2a, FUR, 0, [(i - 1.5) * 0.35, 0, -x * (0.7 + i * 0.2)], 0.25);
    top.crystal([0, 0, 0], 0.09, 0.26, hue, GLOW);
  }
  const base = new THREE.Mesh(s.build(false), mat);
  const head = new THREE.Mesh(top.build(false), mat);
  head.position.y = kind === "torreta" ? 0.62 : 1.45;
  base.castShadow = head.castShadow = true;
  group.add(base, head);
  return {
    group, size: 1, still: true, strike: "",
    pose: ({ t, hit, fade }) => {
      if (kind === "totem") {
        head.rotation.y = t * 1.6;
        head.position.y = 1.45 + Math.sin(t * 2.4) * 0.06;
      } else head.position.z = -hit * 0.1;
      mat.tint.fade.value = fade;
    },
    dispose: () => {
      base.geometry.dispose();
      head.geometry.dispose();
      mat.dispose();
    },
  };
}

/** Esqueleto, sombra, golem e demônio usam o corpo inteiro do herói, com outra pele. */
function person(kind: AllyId, hue: number, owner: Soulful): AllyBody {
  const soul: Soulful =
    kind === "sombra"
      ? owner
      : kind === "esqueleto"
        ? { race: "renascido", cls: "guerreiro", look: { ...rollLook("renascido"), head: 1, cape: 3, dye: 1 } }
        : kind === "golem"
          ? { race: "forjado", cls: "monge", look: { ...rollLook("forjado"), head: 0, cape: 0, bulk: 4, tall: 4 } }
          : { race: "infernal", cls: "berserker", look: { ...rollLook("infernal"), head: 0, cape: 0, bulk: 4, tall: 4 } };
  const hero = new Hero(soul, kind === "sombra" ? { ghost: hue } : { summoned: true });
  const size = kind === "golem" ? 1.45 : kind === "demonio" ? 1.4 : 1;
  hero.group.scale.multiplyScalar(size);
  const tint = (hero.material as HeroMaterial).tint;
  if (kind === "esqueleto") tint.rim.value.set(hue).multiplyScalar(0.8);
  const strike = kind === "golem" ? "cross" : kind === "demonio" ? "heavyChop" : kind === "sombra" ? "twinA" : "slash";
  return {
    group: hero.group, size, still: false, strike,
    pose: ({ t, dt, speed, phase, hit, fade }) => {
      if (kind !== "sombra") hero.tint(0, 0, 0, fade);
      hero.pose({ t, dt, phase, speed, grounded: true, vy: 0, roll: "none", rollU: 0, clip: hit > 0 ? { id: strike, u: 1 - hit } : null });
    },
    dispose: () => hero.dispose(),
  };
}

export function makeAlly(kind: AllyId, hue: number, owner: Soulful): AllyBody {
  if (kind === "lobo") return wolf(hue);
  if (kind === "torreta" || kind === "totem") return machine(kind, hue);
  return person(kind, hue, owner);
}
