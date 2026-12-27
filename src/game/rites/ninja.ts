import { IRON, LIGHT, PAPER, STEEL } from "@/game/rites/matter";
import { into, lerp, look, out, put, rnd, type Rite } from "@/game/rites/stage";
import { Sculpt } from "@/game/sculpt";

/** Shuriken do Eclipse: a lâmina do tamanho de uma casa ricocheteia em cinco pontas e desenha o selo que explode. */
const R = 5.6, RAY = 7.2;

function star() {
  const s = new Sculpt();
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    for (const f of [1, -1]) s.grid(12, 7, (r, c) => {
      const u = r / 11, v = c / 6, len = 0.7 + u * (R - 0.7), bend = a + u * u * 0.62;
      const w = (1.35 * (1 - u) ** 0.75 + 0.02) * (v - 0.35), x = Math.cos(bend) * len - Math.sin(bend) * w, z = Math.sin(bend) * len + Math.cos(bend) * w;
      return [x, f * (0.3 * (1 - u) * Math.sin(v * Math.PI) + 0.012), z];
    }, false, (x, _y, z, o) => { const l = Math.hypot(x, z), g = Math.sin(Math.atan2(z, x) * 4 + l); o.set(l > R * 0.82 ? 0xf0ecff : g > 0.8 ? 0x7a5cc0 : 0x1c1826); }, STEEL, 0, true);
    s.box([Math.cos(a + 0.14) * 1.9, 0, Math.sin(a + 0.14) * 1.9], [0.75, 0.38, 0.08], 0xffffff, LIGHT, 0, [0, -a - 0.2, 0]);
  }
  s.ring([0, 0, 0], [1.1, 1.1, 1.8], 0x3a3448, IRON, 0, [Math.PI / 2, 0, 0]);
  s.ring([0, 0, 0], [0.8, 0.8, 1.4], 0xb48aff, LIGHT, 0, [Math.PI / 2, 0, 0]);
  return s.build(false);
}
/** Sulco que a lâmina deixa: tinta preta com o fio ainda aceso. */
function groove() {
  const s = new Sculpt();
  s.grid(24, 4, (r, c) => { const v = r / 23, w = Math.sin(v * Math.PI) ** 0.35 * (0.34 + 0.1 * Math.sin(v * 40)); return [(c / 3 - 0.5) * 2 * w, 0.1, v - 0.5]; }, false, 0x0c0814, PAPER, 0, true);
  s.grid(24, 2, (r, c) => { const v = r / 23, w = Math.sin(v * Math.PI) * 0.09; return [(c - 0.5) * 2 * w, 0.15, v - 0.5]; }, false, 0xd8b8ff, LIGHT, 0, true);
  return s.build(false);
}
/** Papel de selo, com a escrita em relevo. */
function ofuda() {
  const s = new Sculpt();
  s.grid(9, 3, (r, c) => [(c - 1) * 0.24, (r / 8 - 0.5) * 1.3, Math.sin((r / 8) * 3) * 0.1], false, 0xf0e6cc, PAPER, 0, true);
  for (let i = 0; i < 5; i++) s.box([Math.sin(i * 3) * 0.04, 0.42 - i * 0.2, 0.1 - Math.abs(i - 2) * 0.012], [0.3 - (i % 2) * 0.12, 0.05, 0.02], 0xa01838, PAPER, 0, [0, 0, Math.sin(i * 5) * 0.3]);
  s.box([0, 0.02, 0.1], [0.04, 0.95, 0.02], 0xa01838, PAPER);
  return s.build(false);
}

export const ninja: Rite = {
  parts: { star, groove, ofuda },
  *play(s) {
    s.fx.wide(0.95, 6.5);
    const top = s.group(), disc = s.part("star", top), cuts: ReturnType<typeof s.part>[] = [];
    let spin = 0, speed = 26;
    s.each((dt) => { spin += speed * dt; disc.rotation.y = spin; });
    const h = s.hero;
    // Cresce acima da cabeça de quem lançou.
    yield* s.go(0.6, (u) => { top.position.set(h.x, 5.2, h.z); top.scale.setScalar(out(u)); top.rotation.set(0.25, 0, 0.2); look(disc, { heat: 0.5 * (1 - u) }); });
    const at = (i: number) => { const a = Math.PI + i * ((Math.PI * 4) / 5); return { x: Math.sin(a) * RAY, z: Math.cos(a) * RAY }; };
    let from = { x: h.x, z: h.z };
    for (let i = 0; i <= 5; i++) {
      const to = at(i), first = i === 0;
      const cut = first ? null : s.part("groove");
      if (cut) { cut.position.set((from.x + to.x) / 2, 0, (from.z + to.z) / 2); cut.rotation.y = Math.atan2(to.x - from.x, to.z - from.z); cuts.push(cut); }
      const len = Math.hypot(to.x - from.x, to.z - from.z);
      let hit = false;
      yield* s.go(first ? 0.4 : 0.3, (u) => {
        top.position.set(lerp(from.x, to.x, u), lerp(first ? 5.2 : 1.5, 1.5, u), lerp(from.z, to.z, u));
        top.rotation.set(Math.sin(i * 2) * 0.2, 0, Math.cos(i * 2) * 0.24);
        if (cut) { cut.scale.set(1, 1, Math.max(0.01, len * u)); cut.position.set(lerp(from.x, to.x, u / 2), 0, lerp(from.z, to.z, u / 2)); }
        if (!hit && u > 0.5) { hit = true; s.hit(R + 0.8, 1.15, { st: "bleed", stT: 3 }); s.quake(0.35, 0.035); const w = s.world(top.position.x, 1.5, top.position.z); s.fx.spikes(w.x, w.y, w.z, s.pal, { n: 16, r: 4, w: 0.03, dur: 0.24, dir: { x: to.x - from.x, y: 2, z: to.z - from.z }, spread: 0.5 }); }
      });
      from = to;
      s.quake(0.18);
    }
    s.hold = true;
    // A estrela está completa: os papéis saem dos sulcos e se juntam em volta do alvo.
    const n = 60, notes = s.swarm("ofuda", n), seat = Array.from({ length: n }, (_, i) => { const e = i % 5, a = at(e), b = at(e + 1), k = ((i * 0.618) % 1); return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), a: i * 2.4, y: 0.6 + ((i * 0.377) % 1) * 5.4, s: rnd(0.8, 1.3) }; });
    speed = 40;
    s.also(s.go(0.95, (u) => { top.position.set(0, lerp(1.5, 9, out(u)), 0); top.rotation.set(0, 0, 0); }));
    yield* s.go(0.95, (u) => {
      const k = out(u);
      seat.forEach((p, i) => { const g = p.a + k * 5, rr = lerp(5, 2.3, k); put(notes, i, lerp(p.x, Math.sin(g) * rr, k), p.y * k + 0.2, lerp(p.z, Math.cos(g) * rr, k), p.s * Math.min(1, u * 4), 0, g + Math.PI * (1 - k), 0); });
      for (const c of cuts) look(c, { heat: u });
      look(notes, { heat: into(u) });
    });
    yield* s.go(0.13, (u) => { top.position.y = lerp(9, 0.6, into(u)); });
    s.quake(1, 0.13);
    s.hit(8, 5.4, { st: "bleed", stT: 6, up: 1.6, knock: 2 });
    s.fx.impact(s.world(0, 1, 0), s.pal, 0.09);
    for (let i = 0; i < 5; i++) { const p = at(i), w = s.world(p.x, 0, p.z); s.fx.smoke(w.x, w.y, w.z, 2.4, 0x140e20, 8, { up: 5, dur: 1.4 }); }
    yield* s.go(0.95, (u) => {
      seat.forEach((p, i) => { const g = p.a + 5 + u, rr = 2.3 + out(u) * 7; put(notes, i, Math.sin(g) * rr, p.y + out(u) * 3 - u * u * 5, Math.cos(g) * rr, p.s, u * 6, g, u * 5); });
      look(notes, { heat: 1 - u, gone: into(u) });
      for (const c of cuts) look(c, { gone: u });
      look(disc, { gone: u });
    });
  },
};
