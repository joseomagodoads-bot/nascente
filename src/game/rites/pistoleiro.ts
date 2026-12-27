import { GOLD, IRON, LIGHT, RELIC, STEEL, WOOD } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, put, smooth, type Rite } from "@/game/rites/stage";
import { Sculpt } from "@/game/sculpt";

/** Juízo de Seis Tiros: um revólver do tamanho de uma diligência, com tambor, cão e recuo de verdade. Cano para -z. */
function frame() {
  const s = new Sculpt();
  s.tube([[0, 0.62, -1.7], [0, 0.62, -8]], [0.42, 0.34], 0x8c929c, STEEL, 0, { segs: 8, steps: 3 }); s.box([0, 0.98, -4.9], [0.2, 0.3, 6.4], 0x7a808a, STEEL); s.tube([[0, 0.12, -1.7], [0, 0.12, -6]], [0.2], 0x6a707a, STEEL, 0, { segs: 7 });
  s.ring([0, 0.62, -8], [0.36, 0.36, 0.6], 0xe0a848, GOLD); s.box([0, 1.25, -7.7], [0.09, 0.34, 0.4], 0xe0a848, GOLD); s.cyl([0, 0.62, -8.02], 0.24, 0.06, 0x0c0c10, IRON, 0, [Math.PI / 2, 0, 0]);
  s.box([0, 1.08, 0], [0.34, 0.3, 3.6], 0x8c929c, STEEL); s.box([0, -0.8, -0.1], [0.36, 0.34, 3.6], 0x8c929c, STEEL); s.box([0, 0.1, 1.75], [0.62, 2.1, 0.5], 0x8c929c, STEEL); s.box([0, 0.12, -1.7], [0.5, 2, 0.36], 0x8c929c, STEEL);
  for (const x of [-1, 1]) for (let i = 0; i < 4; i++) s.ring([x * 0.3, 0.7 - i * 0.42, 1.8], [0.2, 0.2, 0.3], 0xe0a848, GOLD, 0, [0, Math.PI / 2, 0]);
  // Cabo curvo de marfim com estrela de xerife.
  s.tube([[0, -0.5, 1.7], [0, -1.3, 2.3], [0, -2.5, 2.7], [0, -3.4, 3.2]], [0.46, 0.5, 0.52, 0.62], 0xefe4cc, WOOD, 0, { segs: 12, steps: 4, flat: 0.62 }); s.ring([0, -3.35, 3.15], [0.5, 0.5, 1], 0xe0a848, GOLD, 0, [1.1, 0, 0]);
  for (const x of [-1, 1]) { for (let i = 0; i < 5; i++) s.cone([x * 0.32, -1.9, 2.52], 0.16, 0.5, 0xe0a848, GOLD, 0, [i * 1.257, 0, 0], 1); s.ball([x * 0.34, -1.9, 2.52], [0.12, 0.2, 0.2], 0xffd87a, LIGHT); }
  s.tube([[0, -0.9, -0.6], [0, -1.75, -0.2], [0, -1.7, 0.9], [0, -0.95, 1.4]], [0.09], 0xe0a848, GOLD, 0, { segs: 6, steps: 5 }); s.tube([[0, -0.9, 0.4], [0, -1.3, 0.3], [0, -1.55, 0.05]], [0.1, 0.08, 0.05], 0x9aa0aa, STEEL, 0, { segs: 6 });
  return s.build(false);
}
function drum() {
  const s = new Sculpt();
  s.loft([[-1.45, 0.92, 0.92], [-1.3, 1, 1], [1.3, 1, 1], [1.45, 0.92, 0.92]], (_x, y, _z, o) => { o.set(Math.abs(Math.abs(y) - 1.1) < 0.12 ? 0xe0a848 : 0x9aa0aa); }, STEEL, 0, { segs: 36, steps: 5, bump: (y, a) => (y < 0.9 ? -0.16 * clamp(Math.cos(a * 6) * 2.4 - 1.2) : 0) });
  for (let i = 0; i < 6; i++) { const a = i * 1.0472, x = Math.sin(a) * 0.62, z = Math.cos(a) * 0.62; for (const y of [-1.46, 1.46]) { s.cyl([x, y, z], 0.25, 0.05, 0x101014, IRON); s.ring([x, y, z], [0.26, 0.26, 0.3], 0xe0a848, GOLD, 0, [Math.PI / 2, 0, 0]); } s.cyl([x, 1.47, z], 0.17, 0.08, 0xffcf60, LIGHT); }
  const g = s.build(false);
  g.rotateX(Math.PI / 2);
  return g;
}
function dog() { const s = new Sculpt(); s.tube([[0, 0, 0], [0, 0.45, 0.12], [0, 0.8, 0.35], [0, 0.88, 0.65]], [0.24, 0.2, 0.15, 0.13], 0x9aa0aa, STEEL, 0, { segs: 8, flat: 0.7 }); s.box([0, 0.93, 0.55], [0.34, 0.1, 0.5], 0xe0a848, GOLD, 0, [0.3, 0, 0]); s.cone([0, 0.5, 0.1], 0.12, 0.45, 0xe0a848, GOLD, 0, [-1.6, 0, 0]); return s.build(false); }
function shell() { const s = new Sculpt(); s.cyl([0, 0, 0], 0.24, 1.3, 0xd89a3c, GOLD); s.cyl([0, -0.65, 0], 0.29, 0.1, 0xe8b458, GOLD); s.cyl([0, 0.66, 0], 0.19, 0.03, 0x1a1410, IRON); return s.build(false); }
/** Bala com o ar rasgado atrás. */
function slug() { const s = new Sculpt(); s.loft([[-0.8, 0.3, 0.3], [0.1, 0.3, 0.3], [0.6, 0.2, 0.2], [0.9, 0.02, 0.02]], 0xc87840, GOLD, 0, { segs: 12 }); for (const k of [0, 1, 2]) s.cone([Math.sin(k * 2.1) * 0.14, -0.8, Math.cos(k * 2.1) * 0.14], 0.24, 5.5 - k, 0xffe0a0, LIGHT, 0, [Math.PI, 0, 0]); const g = s.build(false); g.rotateX(-Math.PI / 2); return g; }
/** Fogo da boca do cano: estrela de cinco línguas. */
function muzzle() { const s = new Sculpt(); for (let i = 0; i < 10; i++) { const a = i * 0.628, big = i % 2 ? 1.5 : 2.7; s.cone([0, 0, 0], 0.36, big, i % 2 ? 0xffa030 : 0xfff0b0, LIGHT, 0, [0, 0, a], 0.6); } s.cone([0, 0, 0], 0.8, 5, 0xfff4c8, LIGHT, 0, [-Math.PI / 2, 0, 0]); return s.build(false); }
function badge() { const s = new Sculpt(); for (let i = 0; i < 6; i++) { const a = i * 1.0472; s.cone([0, 0, 0], 0.5, 1.35, 0xe8b458, GOLD, 0, [0, 0, a], 0.3); s.ball([-Math.sin(a) * 1.35, Math.cos(a) * 1.35, 0], 0.13, 0xe8b458, GOLD); } s.ball([0, 0, 0.1], [0.42, 0.42, 0.14], 0xffd87a, RELIC); return s.build(false); }

export const pistoleiro: Rite = {
  parts: { frame, drum, dog, shell, slug, muzzle, badge },
  *play(s) {
    s.fx.wide(0.9, 6.5);
    const h = s.hero, arm = s.group(), gun = s.group(arm), body = s.part("frame", gun), cyl = s.part("drum", gun), cock = s.part("dog", gun), fire = s.part("muzzle", gun);
    cyl.position.set(0, 0.12, -0.05); cock.position.set(0, 0.7, 2); fire.position.set(0, 0.62, -8.2); fire.visible = false;
    arm.position.set(h.x - 4.4, 5.4, h.z - 1);
    const aim = () => { arm.rotation.set(0, 0, 0); const dx = -arm.position.x, dz = -arm.position.z, y = 2 - arm.position.y; arm.rotation.order = "YXZ"; arm.rotation.y = Math.atan2(-dx, -dz); arm.rotation.x = Math.atan2(y, Math.hypot(dx, dz)); };
    aim();
    gun.scale.setScalar(1.05);
    // Entra girando no dedo.
    yield* s.go(0.7, (u) => { gun.rotation.x = -(1 - out(u)) * Math.PI * 4; gun.position.y = (1 - out(u)) * -5; for (const m of [body, cyl, cock]) look(m, { show: u * 2 }); });
    const stars = Array.from({ length: 6 }, (_, i) => { const b = s.part("badge", s.root, { show: 0 }); const a = (i - 2.5) * 0.5; b.position.set(Math.sin(a) * 6.4, 4.4 + Math.cos(a) * 1.6, -3); b.rotation.y = -a * 0.3; return b; });
    let turn = 0;
    const waits = [0.3, 0.2, 0.2, 0.3, 0.2, 0.7];
    for (let k = 0; k < 6; k++) {
      const last = k === 5, from = turn;
      yield* s.go(waits[k], (u) => { cock.rotation.x = smooth(u * 1.4) * 0.85; cyl.rotation.z = lerp(from, from + 1.0472, smooth(u * 1.3)); if (last) { look(body, { heat: u * 0.35 }); look(cyl, { heat: u * 0.8 }); gun.position.z = u * 0.5; } });
      turn += 1.0472;
      cock.rotation.x = 0;
      fire.visible = true; fire.scale.setScalar(last ? 1.7 : 1); fire.rotation.z = k * 1.3;
      const b = s.part("slug"), a0 = arm.position, len = 0.09;
      b.scale.setScalar(last ? 2 : 1.1); b.rotation.copy(arm.rotation);
      s.also((function* () { yield* s.go(len, (u) => { b.position.set(lerp(a0.x * 0.35, 0, u), lerp(3.2, 2, u), lerp(a0.z * 0.35, 0, u)); }); b.visible = false; })());
      s.after(len, () => {
        s.quake(last ? 1 : 0.5, last ? 0.16 : 0.05);
        s.hit(last ? 6 : 3.4, last ? 5.2 : 1.35, { st: last ? "stun" : "bleed", stT: last ? 1.4 : 3, knock: last ? 3 : 0.5, up: last ? 1.4 : 0.2 });
        // Cada tiro acende e quebra uma estrela.
        const w = s.world(0, 2, 0), v = s.world(-a0.x, 2, -a0.z); s.fx.spikes(w.x, w.y, w.z, s.pal, { n: last ? 50 : 20, r: last ? 11 : 6, w: 0.05, dur: 0.3, dir: { x: v.x - w.x, y: 0.6, z: v.z - w.z }, spread: 0.45 });
        s.also(s.go(0.5, (u) => { look(stars[k], { heat: 1, gone: u }); stars[k].position.y += s.dt * 6 * u; }));
      });
      for (let i = k; i < 6; i++) look(stars[i], { show: 1 });
      const kick = last ? 0.95 : 0.42;
      yield* s.go(last ? 0.45 : 0.17, (u) => { gun.rotation.x = kick * Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.5) * (1 - into(u)); gun.position.z = (1 - u) * (last ? 1.8 : 0.8); if (u > 0.3) fire.visible = false; });
      const m = s.world(arm.position.x * 0.45, 4.2, arm.position.z * 0.45); s.fx.smoke(m.x, m.y, m.z, last ? 1.8 : 0.9, 0xb8b0a4, last ? 10 : 4, { up: 1.6, a: 0.5 });
    }
    // Abre o tambor e despeja os seis cartuchos.
    const hulls = s.swarm("shell", 6), at = arm.position;
    yield* s.go(1.1, (u) => { gun.rotation.x = 0.7 * smooth(u * 2); cyl.position.x = -1.5 * smooth(u * 2.4); for (let i = 0; i < 6; i++) { const f = Math.max(0, u - 0.18 - i * 0.02) * 1.1; put(hulls, i, at.x - 1.6 + Math.sin(i * 1.05) * (0.6 + f * 2), Math.max(0.3, at.y - 0.6 + f * 3 - f * f * 15), at.z + 1.6 + Math.cos(i * 1.05) * (0.6 + f * 2), u > 0.18 ? 1 : 0, 1.4 + f * 7, i, f * 5); } });
    yield* s.go(0.7, (u) => { for (const m of [body, cyl, cock]) look(m, { gone: u }); look(hulls, { gone: into(u) }); });
  },
};
