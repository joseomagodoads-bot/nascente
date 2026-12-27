import { DOWN, GOLD, LIGHT, RELIC, WOOD } from "@/game/rites/matter";
import { into, lerp, look, out, smooth, type Rite } from "@/game/rites/stage";
import { Sculpt } from "@/game/sculpt";

/** Arco do Horizonte: um arco vivo se dobra por cima do arqueiro. É uma flecha só, que vai, faz a volta no céu e volta. */
const LEN = 1.85, SEGS = 5;

/** Um gomo do braço do arco, de x=0 a x=LEN, galho por fora e ouro por dentro. */
function limb() {
  const s = new Sculpt();
  s.tube([[-0.1, 0, 0], [LEN * 0.5, 0.06, 0], [LEN + 0.12, 0, 0]], [0.36, 0.32, 0.3], 0x6e5432, WOOD, 0, { segs: 9, steps: 4 }); s.tube([[0, 0.1, 0.24], [LEN * 0.5, 0.3, 0.2], [LEN, 0.08, 0.24]], [0.09], 0xd8b45c, GOLD, 0, { segs: 6, steps: 4 });
  s.ring([LEN * 0.5, 0.03, 0], [0.4, 0.4, 0.5], 0xd8b45c, RELIC, 0, [0, Math.PI / 2, 0]);
  for (let i = 0; i < 7; i++) { const x = 0.2 + i * 0.24, a = i * 2.1; s.grid(4, 3, (r, c) => { const v = r / 3, u = c - 1, w = Math.sin(v * 2.6 + 0.35) * 0.17; return [x + v * 0.35 + u * w * 0.4, Math.cos(a) * (0.3 + v * 0.55) + u * w * 0.4, Math.sin(a) * (0.3 + v * 0.55) + u * w * 0.8]; }, false, i % 2 ? 0x7cb84a : 0xa8dc70, DOWN, 0, true); }
  return s.build(false);
}
function grip() {
  const s = new Sculpt();
  s.ball([0, 0, 0], [0.75, 0.5, 0.5], 0x5a4226, WOOD); s.ring([0, 0, 0], [0.55, 0.55, 0.9], 0xd8b45c, RELIC, 0, [0, Math.PI / 2, 0]); s.ball([0, 0.35, 0.2], [0.28, 0.24, 0.24], 0xe8ffc8, LIGHT);
  // Galhada de cervo no centro do arco.
  for (const x of [-1, 1]) { s.tube([[x * 0.25, 0.4, 0], [x * 0.7, 1.1, -0.1], [x * 0.6, 1.9, 0.1], [x * 1, 2.5, 0]], [0.13, 0.11, 0.08, 0.01], 0xe4d6b4, WOOD, 0, { segs: 7 }); s.tube([[x * 0.68, 1.1, -0.1], [x * 1.25, 1.5, -0.2], [x * 1.4, 2, -0.1]], [0.09, 0.07, 0.01], 0xe4d6b4, WOOD, 0, { segs: 6 }); }
  return s.build(false);
}
/** Ponta para -z, encaixe em 0. */
function arrow() {
  const s = new Sculpt();
  s.tube([[0, 0, 0], [0, 0, -9]], [0.13, 0.1], 0x8a6a3c, WOOD, 0, { segs: 8, steps: 4 });
  s.cone([0, 0, -8.6], 0.55, 2, 0xf4ffe0, LIGHT, 0, [-Math.PI / 2, 0, 0], 0.35); for (const x of [-1, 1]) s.cone([x * 0.25, 0, -8.7], 0.16, 1.1, 0xd8b45c, GOLD, 0, [Math.PI / 2, 0, x * 0.5], 0.5);
  for (let k = 0; k < 3; k++) { const a = k * 2.094 + 1.571; for (let i = 0; i < 7; i++) s.grid(3, 3, (r, c) => { const v = r / 2, q = 0.1 + v * (0.95 - i * 0.06); return [Math.cos(a) * q, Math.sin(a) * q, -0.4 - i * 0.26 + v * 0.7 + (c - 1) * 0.13]; }, false, i % 2 ? 0xf4f0dc : 0x9cc860, DOWN, 0, true); }
  for (let i = 0; i < 4; i++) s.ring([0, 0, -2.6 - i * 1.4], [0.2, 0.2, 0.5], 0xd8b45c, GOLD);
  return s.build(false);
}
function string() { const s = new Sculpt(); s.tube([[0, 0, 0], [0, 1, 0]], [0.055], 0xf4ffe0, LIGHT, 0, { segs: 5, steps: 1 }); return s.build(false); }
/** O ar que a flecha arrasta: um cone aberto de vento. */
function gale() {
  const s = new Sculpt();
  for (let k = 0; k < 5; k++) s.grid(20, 2, (r, c) => { const v = r / 19, a = k * 1.257 + v * 5 + c * 0.16, q = 0.4 + v * 1.9; return [Math.cos(a) * q, Math.sin(a) * q, v * 13]; }, false, 0xe8ffd0, LIGHT, 0, true);
  return s.build(false);
}
function splinter() { const s = new Sculpt(); s.crystal([0, -0.5, 0], 0.14, 1.1, 0x7a5c34, WOOD); return s.build(false); }

export const arqueiro: Rite = {
  parts: { limb, grip, arrow, string, gale, splinter },
  *play(s) {
    s.fx.wide(1, 6.5);
    // De perfil, ao lado do alvo: é assim que se vê um arco vergar.
    const bow = s.group(), high = 6, far = -8;
    const pitch = Math.atan2(high - 1.5, -far);
    bow.rotation.order = "YXZ";
    bow.position.set(far, high, -1); bow.rotation.set(-pitch, -Math.PI / 2, Math.PI / 2);
    const parts = [s.part("grip", bow)];
    const arms = [-1, 1].map((d) => { let on = s.group(bow); on.scale.x = d; on.position.x = d * 0.3; const joints = [on]; for (let i = 0; i < SEGS; i++) { const m = s.part("limb", on); m.scale.set(1, 1 - i * 0.12, 1 - i * 0.12); parts.push(m); const g = s.group(on); g.position.x = LEN; joints.push(g); on = g; } return { d, joints }; });
    const cords = [s.part("string", bow), s.part("string", bow)], bolt = s.part("arrow", bow);
    // `draw` 0 solto, 1 no limite: os braços vergam e a corda segue as pontas.
    const bend = (draw: number, shiver = 0) => {
      const nock = 1.3 + draw * 3.6;
      for (const a of arms) a.joints.forEach((j, i) => { if (i <= SEGS) j.rotation.y = i === 0 ? 0.24 - 0.1 : -(0.1 + i * 0.035 + draw * (0.05 + i * 0.045) + shiver * Math.sin(s.t * 60 + i) * 0.03); });
      bow.updateMatrixWorld();
      cords.forEach((c, k) => {
        const tip = arms[k].joints[SEGS].getWorldPosition(c.position.clone()); bow.worldToLocal(tip);
        const dx = -tip.x, dy = -tip.y, dz = nock - tip.z, l = Math.hypot(dx, dy, dz);
        c.position.copy(tip); c.scale.set(1, l, 1); c.quaternion.setFromUnitVectors(c.up.clone().set(0, 1, 0), c.up.clone().set(dx / l, dy / l, dz / l));
      });
      bolt.position.set(0, 0, nock);
    };
    yield* s.go(0.7, (u) => { bow.scale.setScalar(out(u) * 0.95); bend(0); for (const p of parts) look(p, { heat: 0.7 * (1 - u) }); });
    yield* s.go(1.15, (u) => { const k = smooth(u); bend(k, into(u)); look(bolt, { heat: k * 0.7 }); bow.position.y = high + Math.sin(u * 3) * 0.2; if (Math.random() < 0.3) s.quake(0.05 + u * 0.12); });
    // Solta. O tiro atravessa e some no horizonte.
    s.hold = true;
    const shot = s.part("arrow"), wind = s.part("gale", shot, { alpha: 0.4 });
    bolt.visible = false;
    shot.rotation.order = "YXZ"; shot.rotation.set(-pitch, -Math.PI / 2, 0);
    const go = (x: number, y: number, z: number) => shot.position.set(x, y, z);
    s.also(s.go(0.5, (u) => { bend(-0.35 * Math.exp(-u * 5) * Math.cos(u * 30), 1 - u); }));
    s.quake(0.8, 0.05);
    yield* s.go(0.16, (u) => { go(lerp(far, 0, u), lerp(high, 1.5, u), lerp(-1, 0, u)); });
    s.hit(4.6, 3.6, { st: "slow", stT: 3, knock: 2 }); s.quake(0.6, 0.09);
    s.spill("splinter", 30, { r: 1.2, v: 9, up: 7, size: 0.8 });
    yield* s.go(0.5, (u) => { go(lerp(0, 34, u), lerp(1.5, 34, into(u) * 0.5 + u * 0.5), 0); shot.rotation.x = lerp(0.4, 0.95, u); });
    yield* s.go(0.45, (u) => { for (const p of [...parts, ...cords]) look(p, { gone: u }); });
    // A volta: pelo alto, em cima da mesma ferida.
    shot.scale.setScalar(1.7);
    shot.rotation.set(-Math.PI / 2 + 0.12, 0, 0);
    yield* s.go(0.34, (u) => { go(0, lerp(52, 15, u), lerp(-6, 0, u)); wind.rotation.z = s.t * 14; });
    s.quake(1, 0.15);
    s.hit(7, 7.4, { st: "stun", stT: 1.5, up: 2 });
    s.fx.impact(s.world(0, 1.2, 0), s.pal, 0.09);
    s.spill("splinter", 70, { r: 2, v: 12, up: 12, size: 1.1, dur: 2 }); s.dust(0, 0, 5, 0x8a9468, 16);
    look(wind, { gone: 0 });
    s.also(s.go(0.7, (u) => { wind.scale.set(1 + u * 2.4, 1 + u * 2.4, 1); wind.rotation.z += 0.3; look(wind, { gone: u }); }));
    yield* s.go(0.5, (u) => { shot.rotation.z = Math.sin(u * 26) * 0.03 * (1 - u); });
    yield 0.5;
    yield* s.go(0.8, (u) => { look(shot, { gone: u }); });
  },
};
