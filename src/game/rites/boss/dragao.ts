import { GLASS, LIGHT } from "@/game/rites/matter";
import { clamp, into, lerp, look, out, put, rnd, smooth, spring, type Rite } from "@/game/rites/stage";
import { Sculpt, type Vec3 } from "@/game/sculpt";
import * as THREE from "three";

/** Constelação do Dragão: o céu mostra o desenho; as estrelas caem uma a uma, as linhas acendem entre elas, e o dragão percorre o próprio mapa. */
const COLD = 0xc8dcff, BLUE = 0x5a82ff, GOLDEN = 0xffd346;

/** Estrela de oito pontas em cristal, com coração de luz. */
function star() { const s = new Sculpt(); s.ball([0, 0, 0], 0.34, 0xffffff, LIGHT, 0, [0, 0, 0], true); for (let i = 0; i < 6; i++) { const r: Vec3[] = [[0, 0, 0], [Math.PI, 0, 0], [Math.PI / 2, 0, 0], [-Math.PI / 2, 0, 0], [0, 0, Math.PI / 2], [0, 0, -Math.PI / 2]]; s.cone([0, 0, 0], 0.24, i < 2 ? 1.7 : 1.2, i % 2 ? COLD : GOLDEN, LIGHT, 0, r[i]); } for (let i = 0; i < 8; i++) { const a = i * 0.785; s.cone([0, 0, 0], 0.13, 0.85, BLUE, GLASS, 0, [Math.PI / 4 * (i % 2 ? 1 : 3), a, 0]); } return s.build(false); }
/** Linha entre estrelas: 1 de comprimento em +z, fio duplo com contas. */
function line() { const s = new Sculpt(); s.tube([[0, 0, 0], [0, 0, 1]], [0.09], 0xffffff, LIGHT, 0, { segs: 6 }); for (let k = 0; k < 2; k++) s.tube(Array.from({ length: 25 }, (_, i) => { const u = i / 24, a = u * 19 + k * Math.PI; return [Math.sin(a) * 0.22, Math.cos(a) * 0.22, u] as Vec3; }), [0.035], k ? GOLDEN : BLUE, LIGHT, 0, { segs: 4, steps: 1 }); return s.build(false); }
/** Cabeça do dragão, feita só de facetas de vidro estrelado. Olha para +z. */
function head() { const s = new Sculpt(); const f = (rows: Vec3[][], c: number) => s.grid(rows.length, rows[0].length, (r, k) => rows[r][k], false, c, GLASS, 0, true); for (const d of [-1, 1]) { f([[[0, 1, -1.3], [d * 0.7, 0.75, -1.2], [d * 0.85, 0, -1.1], [d * 0.4, -0.5, -1]], [[0, 1.05, 0.1], [d * 0.62, 0.85, 0.3], [d * 0.72, 0.05, 0.3], [d * 0.36, -0.3, 0.3]], [[0, 0.62, 1.3], [d * 0.36, 0.5, 1.3], [d * 0.44, 0.1, 1.3], [d * 0.24, -0.08, 1.3]], [[0, 0.5, 2.5], [d * 0.26, 0.42, 2.4], [d * 0.24, 0.1, 2.4], [0, 0.06, 2.4]]], BLUE); f([[[0, -0.65, -0.9], [d * 0.55, -0.45, -0.9]], [[0, -0.75, 0.9], [d * 0.36, -0.55, 0.9]], [[0, -0.55, 2.1], [d * 0.12, -0.45, 2.1]]], 0x3a56c8); s.crystal([d * 0.45, 0.8, -0.9], 0.2, 2.4, COLD, GLASS, 0, [-1.2, 0, -d * 0.4]); s.crystal([d * 0.75, 0.2, -1], 0.15, 1.5, GOLDEN, GLASS, 0, [-1.3, 0, -d * 1]); s.ball([d * 0.55, 0.62, 0.55], [0.12, 0.1, 0.2], GOLDEN, LIGHT); for (let i = 0; i < 5; i++) s.cone([d * 0.3, 0.05, 0.9 + i * 0.32], 0.06, 0.34, 0xffffff, LIGHT, 0, [Math.PI, 0, 0]); s.tube([[0, 1, -1.2], [d * 0.7, 0.75, 0.2], [d * 0.36, 0.5, 1.3], [0, 0.5, 2.5]], [0.035], 0xffffff, LIGHT, 0, { segs: 4, steps: 2 }); } return s.build(false); }
/** Vértebra: um diamante com asa de cometa. */
function link() { const s = new Sculpt(); s.crystal([0, 0, -0.1], 0.62, 0.95, BLUE, GLASS, 0, [Math.PI / 2, 0, 0]); s.crystal([0, 0, 0.1], 0.62, 0.7, 0x3a56c8, GLASS, 0, [-Math.PI / 2, 0, 0]); s.ball([0, 0, 0], 0.22, 0xffffff, LIGHT, 0, [0, 0, 0], true); s.crystal([0, 0.45, -0.1], 0.16, 1.1, COLD, GLASS, 0, [-0.8, 0, 0]); for (const d of [-1, 1]) s.crystal([d * 0.5, 0, 0], 0.12, 1.3, GOLDEN, GLASS, 0, [-0.9, 0, -d * 1.2]); return s.build(false); }
function wing() { const s = new Sculpt(); const tip: Vec3[] = [[1.6, 1.8, 0], [4.2, 1.2, -0.6], [4.6, 0, -1.6], [3.4, -0.4, -2.4], [1.8, -0.4, -2.6]]; s.tube([[0, 0, 0], tip[0], tip[1]], [0.12, 0.09, 0.03], COLD, LIGHT, 0, { segs: 5, steps: 1 }); for (let i = 0; i < 4; i++) { s.grid(2, 2, (r, c) => (r ? tip[i + c] : c ? tip[0] : [0, 0, 0]), false, i % 2 ? BLUE : 0x4a6ae0, GLASS, 0, true); s.tube([tip[0], tip[i + 1]], [0.05, 0.02], 0xffffff, LIGHT, 0, { segs: 4 }); s.ball(tip[i + 1], 0.11, GOLDEN, LIGHT, 0, [0, 0, 0], true); s.crystal([tip[i + 1][0] * 0.6 + 0.4, tip[i + 1][1] * 0.6 + 0.7, tip[i + 1][2] * 0.6], 0.07, 0.3, 0xffffff, LIGHT); } return s.build(false); }
function glint() { const s = new Sculpt(); s.crystal([0, -0.35, 0], 0.13, 0.7, COLD, LIGHT); s.crystal([0, 0, 0], 0.09, 0.6, GOLDEN, LIGHT, 0, [0, 0, 1.57]); return s.build(false); }

export const secretoDragao: Rite = {
  parts: { star, line, head, link, wing, glint },
  *play(s) {
    s.fx.wide(1, 8.2); s.fx.dim(0.9, 7, s.pal);
    const R = s.reach, N = 8, far = -R - 4;
    // O desenho no céu: focinho, chifre, nuca, dorso, cauda.
    const sky: Vec3[] = ([[-9, 11], [-6, 14], [-3.2, 11], [0.5, 13.4], [4, 11.4], [6.4, 15], [9.2, 12.4], [11.6, 17]] as const).map(([x, y]) => [x * 1.7, y * 1.35 - 3, far]);
    const pins = s.swarm("star", N), web = s.swarm("line", N - 1), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), F = new THREE.Vector3(0, 0, 1), D = new THREE.Vector3();
    const join = (i: number, a: Vec3, b: Vec3, k: number, w: number) => { D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = D.length(); web.setMatrixAt(i, M.compose(new THREE.Vector3(...a), Q.setFromUnitVectors(F, D.normalize()), new THREE.Vector3(w, w, Math.max(0.001, l * k)))); web.instanceMatrix.needsUpdate = true; };
    const at: Vec3[] = sky.map((p) => [...p]), size = new Array<number>(N).fill(0);
    s.each(() => at.forEach((p, i) => put(pins, i, p[0], p[1], p[2], size[i] * (1 + Math.sin(s.t * 5 + i) * 0.1), 0, s.t * 1.5 + i, 0)));
    yield* s.go(1, (u) => { for (let i = 0; i < N; i++) size[i] = spring(clamp(u * 2 - i * 0.12)) * 2.2; for (let i = 0; i < N - 1; i++) join(i, sky[i], sky[i + 1], smooth(u * 2.4 - 0.5 - i * 0.12), 2); });
    // Elas despencam em volta do herói, em ziguezague.
    const ground: Vec3[] = [];
    for (let i = 0; i < N; i++) {
      const h = s.hero, side = i % 2 ? 1 : -1; let x = h.x, z = h.z;
      if (i % 3) { const a = i * 1.9; x += Math.sin(a) * 6.5; z += Math.cos(a) * 5 + side; }
      const l = Math.hypot(x, z); if (l > R - 2) { x *= (R - 2) / l; z *= (R - 2) / l; }
      ground.push([x, 1, z]); s.mark(x, z, 2.2, 1, 1);
      if (i) web.setMatrixAt(i - 1, M.makeScale(0, 0, 0)); web.instanceMatrix.needsUpdate = true;
      s.also((function* () { yield 0.55; yield* s.go(0.42, (u) => { const k = into(u); at[i] = [lerp(sky[i][0], x, u), lerp(sky[i][1], 1, k), lerp(sky[i][2], z, u)]; }); s.quake(0.4); size[i] = 1.8; s.spill("glint", 14, { x, z, v: 7, up: 8, g: 10, dur: 1.1 }); s.dust(x, z, 1.4, BLUE, 4, 0, { a: 0.6 }); yield* s.go(0.3, (u) => { size[i] = 1.8 - 0.8 * u; }); })());
      yield 0.32;
    }
    yield 0.75;
    // As linhas acendem todas juntas.
    const links = ground.slice(1).map((b, i) => { const a = ground[i]; return { a, b, yaw: Math.atan2(b[0] - a[0], b[2] - a[2]), l: Math.hypot(b[0] - a[0], b[2] - a[2]) }; });
    for (const l of links) s.lane(l.a[0], l.a[2], l.yaw, l.l, 1.7, 1.1, 1, { dur: 0.3 });
    yield* s.go(1, (u) => { links.forEach((l, i) => join(i, l.a, l.b, out(u), 0.35)); });
    s.quake(0.6, 0.05); yield* s.go(0.35, (u) => { links.forEach((l, i) => join(i, l.a, l.b, 1, lerp(5, 1, out(u)))); look(web, { heat: 1 - u }); });
    // E o dragão voa por cima do mapa, uma perna de cada vez.
    const path = new THREE.CatmullRomCurve3([new THREE.Vector3(ground[0][0], 14, ground[0][2] - 12), ...ground.map((p) => new THREE.Vector3(p[0], 1.5, p[2])), new THREE.Vector3(ground[N - 1][0], 20, ground[N - 1][2] + 14)], false, "catmullrom", 0.3), T = 2.1;
    links.forEach((l, i) => s.lane(l.a[0], l.a[2], l.yaw, l.l, 2.8, 1.15, 0.85 + ((i + 1.4) / (N + 1)) * T, { dur: 0.22 }));
    yield 0.75;
    const beast = s.group(), face = s.part("head", beast), wings = [1, -1].map((d) => { const g = s.group(beast); g.position.set(d * 0.5, 0.4, -2.2); g.scale.set(d * 0.8, 0.8, 0.8); return { d, g, m: s.part("wing", g, { alpha: 0.8 }) }; }), body = s.swarm("link", 26), P = new THREE.Vector3(), A = new THREE.Vector3(); beast.scale.setScalar(1.35);
    yield* s.go(T + 0.35, (u) => { const v = u * 1.12, lead = Math.min(1, v); path.getPoint(lead, P); path.getPoint(Math.min(1, lead + 0.01), A); beast.position.copy(P); if (lead < 0.99) beast.rotation.set(-Math.atan2(A.y - P.y, Math.hypot(A.x - P.x, A.z - P.z)), Math.atan2(A.x - P.x, A.z - P.z), 0, "YXZ"); for (const w of wings) w.g.rotation.z = w.d * (0.3 + Math.sin(s.t * 9) * 0.5); for (let i = 0; i < 26; i++) { const q = v - 0.02 - i * 0.0125; if (q <= 0 || q >= 1) { put(body, i, 0, -20, 0, 0); continue; } path.getPoint(q, P); path.getPoint(q + 0.008, A); put(body, i, P.x, P.y + Math.sin(s.t * 6 - i * 0.6) * 0.2, P.z, 1.3 - i * 0.035, -Math.atan2(A.y - P.y, Math.hypot(A.x - P.x, A.z - P.z)), Math.atan2(A.x - P.x, A.z - P.z), 0); } const k = Math.floor(v * (N + 1)); if (k !== Math.floor((v - (s.dt / (T + 0.35)) * 1.12) * (N + 1)) && k > 0 && k <= N) { size[k - 1] = 0; s.quake(0.4); s.spill("glint", 16, { x: ground[k - 1][0], z: ground[k - 1][2], v: 8, up: 8, g: 9, dur: 1 }); if (k < N) web.setMatrixAt(k - 1, M.makeScale(0, 0, 0)); web.instanceMatrix.needsUpdate = true; } });
    face.visible = body.visible = false; for (const w of wings) w.m.visible = false;
    const e = ground[N - 1]; s.quake(0.8, 0.08); s.fx.impact(s.world(e[0], 1, e[2]), s.pal, 0.08); s.wave(e[0], e[2], 16, 0.8); s.spill("glint", 60, { x: e[0], z: e[2], v: 11, up: 13, g: 8, size: 1.6, dur: 1.6 });
    yield* s.go(0.5, (u) => { for (let i = 0; i < N; i++) size[i] *= 1 - u; });
    yield rnd(0.2, 0.3);
  },
};
