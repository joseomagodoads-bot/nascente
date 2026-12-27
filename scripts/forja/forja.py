"""Bigorna: ferramentas de modelagem das peças de Nascente, sobre o Blender (bpy) e numpy.

Cada peça nasce sobre a superfície medida do corpo da classe (medidas.mjs), com
espessura, chanfro, aro e relevo de verdade. No fim, a oclusão e o desgaste das
quinas são calculados por raios e gravados na cor de cada vértice.
"""
import gzip, json, math, os
import numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.ndimage import gaussian_filter, maximum_filter, median_filter, map_coordinates
from skimage.measure import marching_cubes

PI, TAU = math.pi, math.tau
REF = os.environ.get("FORJA_REF", "/tmp/bl/ref")
_all = json.load(open(REF + "/elenco.json"))
BONES = _all["bones"]
ID = {b: i for i, b in enumerate(BONES)}
CAST = {c["cls"]: c for c in _all["list"]}

# Desenho da superfície no shader do herói (PAT em races.ts).
SCALES, FUR, BARK, CLOTH, LEATHER, METAL, STONE, MAIL = 1, 2, 3, 4, 5, 6, 7, 9
# [aspereza, metal, brilho, desenho]
STEEL = (.30, .62, 0, METAL); GOLD = (.24, .72, 0, METAL); IRON = (.5, .5, 0, METAL); POLISH = (.17, .7, 0, 0)
HIDE = (.68, .02, 0, LEATHER); WOOL = (.93, 0, 0, CLOTH); SILK = (.5, .05, 0, CLOTH); PELT = (.9, 0, 0, FUR)
BONE = (.55, 0, 0, LEATHER); WOOD = (.85, 0, 0, BARK); ROCK = (.8, 0, 0, STONE); GLASS = (.08, .1, .25, 0)
GLOW = (.35, 0, 1.5, 0); EMBER = (.4, 0, .8, 0); ICE = (.1, .1, .3, 0); FLESH = (.6, 0, 0, 0); PLAIN = (.6, 0, 0, 0)
SCALE = (.4, .1, 0, SCALES); LACQ = (.2, .15, 0, 0); LINK = (.45, .55, 0, MAIL)
# Quem manda na cor: 0 a própria peça, 1 pano tingível, 2 cabelo, 3 pele, 4 olhos,
# 5 pano principal da classe, 6 forro, 7 acabamento, 8 luz da classe.
S_NONE, S_DYE, S_HAIR, S_SKIN, S_EYE, S_MAIN, S_SECOND, S_TRIM, S_HUE = range(9)


def srgb(h):
    if not isinstance(h, (int, np.integer)):
        return np.asarray(h, float)
    return np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255.


def mix(a, b, t):
    return srgb(a) * (1 - t) + srgb(b) * t


def shade(c, k):
    return np.clip(srgb(c) * k, 0, 1)


def smooth(x, a, b):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise(n):
    s = np.sin(np.asarray(n, float) * 127.1 + 311.7) * 43758.5453
    return s - np.floor(s)


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def rot(ax, ay, az):
    cx, sx, cy, sy, cz, sz = math.cos(ax), math.sin(ax), math.cos(ay), math.sin(ay), math.cos(az), math.sin(az)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return X @ Y @ Z


def spline(path, n, closed=False):
    """Catmull-Rom centrípeta reamostrada por comprimento."""
    p = np.asarray(path, float)
    if len(p) == 2 and not closed:
        t = np.linspace(0, 1, n)[:, None]
        return p[0] * (1 - t) + p[1] * t
    if closed:
        q = np.vstack([p[-1:], p, p[:2]])
    else:
        q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1:i + 3]
        t = np.linspace(0, 1, 13)[:-1, None]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(q[-2:-1])
    o = np.vstack(out)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(o, axis=0), axis=1))]
    s = np.linspace(0, L[-1], n + 1)[:-1] if closed else np.linspace(0, L[-1], n)
    return np.stack([np.interp(s, L, o[:, k]) for k in range(o.shape[1])], 1)


# ---------------------------------------------------------------- corpo medido

class Body:
    """Superfície de repouso de uma classe e tabelas de raio alisadas por membro."""

    def __init__(self, cls):
        c = self.c = CAST[cls]
        n, t = c["n"], c["tris"]
        raw = open(f"{REF}/{c['id']}.bin", "rb").read()
        o = 0
        def take(kind, count):
            nonlocal o
            a = np.frombuffer(raw, kind, count, o)
            o += a.nbytes
            return a
        self.p = take("<f4", n * 3).reshape(n, 3).astype(float)
        self.f = take("<u4", t * 3).reshape(t, 3).astype(int)
        self.si = take("u1", n * 4).reshape(n, 4)
        self.sw = take("<f4", n * 4).reshape(n, 4)
        self.surface = take("u1", n * 3).reshape(n, 3)
        self.part = take("u1", n)
        self.rest = {k: np.array(v, float) for k, v in c["rest"].items()}
        self.d = c["dims"]
        self.hip = self.rest["hips"][1]
        self._t = {}

    def tree(self, bones, mask=1 | 64 | 2 | 4):
        ids = [ID[b] for b in bones]
        ok = np.isin(self.si[:, 0], ids) & ((self.part & mask) > 0)
        f = self.f[ok[self.f].all(1)]
        return BVHTree.FromPolygons(self.p.tolist(), f.tolist())

    def table(self, name, bones, a, b, na=48, nb=40, blur=1.1, mask=1 | 64 | 2 | 4, pct=0):
        """Raio até a superfície mais externa em volta do eixo a→b."""
        if name in self._t:
            return self._t[name]
        a, b = np.array(a, float), np.array(b, float)
        axis = unit(b - a)
        z = np.array([0, 0, 1.]); z = unit(z - axis * z.dot(axis))
        x = np.cross(z, axis) * (1 if axis[1] < 0 else -1)
        tr = self.tree(bones, mask)
        R = np.full((nb, na), np.nan)
        for i in range(nb):
            c = a + (b - a) * i / (nb - 1)
            for j in range(na):
                t = TAU * j / na
                d = x * math.sin(t) + z * math.cos(t)
                hit = tr.ray_cast(Vector(c + d * .6), Vector(-d), .6)
                if hit[0] is not None:
                    R[i, j] = .6 - hit[3]
        for i in range(nb):
            row = R[i]
            if np.isnan(row).all():
                continue
            bad = np.isnan(row)
            row[bad] = np.interp(np.flatnonzero(bad), np.flatnonzero(~bad), row[~bad], period=na)
        good = np.flatnonzero(~np.isnan(R[:, 0]))
        for i in range(nb):
            if np.isnan(R[i, 0]):
                R[i] = R[good[np.argmin(abs(good - i))]]
        W = np.concatenate([R[:, -8:], R, R[:, :8]], 1)
        W = median_filter(W, 3)
        W = gaussian_filter(maximum_filter(W, 3), blur)
        self._t[name] = (a, b, axis, x, z, W, na, nb)
        return self._t[name]

    def on(self, tab):
        """Mapa (ângulo, 0..1 ao longo do eixo, afastamento) → ponto."""
        a, b, axis, x, z, W, na, nb = tab
        def f(ang, t, off=0.):
            ang, t = np.broadcast_arrays(np.asarray(ang, float), np.asarray(t, float))
            u = (ang / TAU % 1) * na + 8
            v = np.clip(t, 0, 1) * (nb - 1)
            r = map_coordinates(W, [v.ravel(), u.ravel()], order=1, mode="nearest").reshape(ang.shape) + off
            c = a + (b - a) * t[..., None]
            return c + (x * np.sin(ang)[..., None] + z * np.cos(ang)[..., None]) * r[..., None]
        return f

    def torso(self):
        """Do quadril ao pescoço. y de 0 (quadril) a .5 (gola)."""
        h = self.hip
        f = self.on(self.table("torso", ["hips", "waist", "spine"], (0, h - .02, 0), (0, h + .5, 0), 64, 52))
        return lambda ang, y, off=0.: f(ang, (np.asarray(y, float) + .02) / .52, off)

    def skirt(self):
        """Da cintura para baixo, saia ou pernas juntas. y negativo desce."""
        h = self.hip
        f = self.on(self.table("skirt", ["hips", "waist", "thighL", "thighR", "shinL", "shinR"], (0, h + .1, 0), (0, h - .7, 0), 64, 60, 2))
        return lambda ang, y, off=0.: f(ang, (.1 - np.asarray(y, float)) / .8, off)

    def limb(self, a, b, pad=0):
        r = self.rest
        A, B = r[a], r[b]
        return self.on(self.table(a + b, [a], A, B, 32, 28))

    def skull(self, hat=True):
        """Cabeça em volta de um centro: (azimute, elevação 0 topo → π queixo)."""
        key = "skull" + str(hat)
        if key not in self._t:
            c = self.rest["head"] + np.array([0, .105 * self.d["headR"], -.005])
            # O elmo, o capuz e o cabelo contam só quando a peça fica por cima deles.
            ok = np.isin(self.si[:, 0], [3, 4]) & ((self.part & (6 if hat else 2)) > 0)
            f = self.f[ok[self.f].all(1)]
            tr = BVHTree.FromPolygons(self.p.tolist(), f.tolist())
            na, nb = 48, 26
            R = np.full((nb, na), .1)
            for i in range(nb):
                th = PI * .85 * i / (nb - 1)
                for j in range(na):
                    t = TAU * j / na
                    d = np.array([math.sin(th) * math.sin(t), math.cos(th), math.sin(th) * math.cos(t)])
                    hit = tr.ray_cast(Vector(c + d * .5), Vector(-d), .5)
                    if hit[0] is not None:
                        R[i, j] = .5 - hit[3]
            W = np.concatenate([R[:, -8:], R, R[:, :8]], 1)
            self._t[key] = (c, gaussian_filter(median_filter(W, 5), 1.1), na, nb)
        c, W, na, nb = self._t[key]
        def f(ang, th, off=0.):
            ang, th = np.broadcast_arrays(np.asarray(ang, float), np.asarray(th, float))
            u = (ang / TAU % 1) * na + 8
            v = np.clip(th / (PI * .85), 0, 1) * (nb - 1)
            r = map_coordinates(W, [v.ravel(), u.ravel()], order=1, mode="nearest").reshape(ang.shape) + off
            d = np.stack([np.sin(th) * np.sin(ang), np.cos(th), np.sin(th) * np.cos(ang)], -1)
            return c + d * r[..., None]
        return f


# ---------------------------------------------------------------- escultura por campo de distância

class Sdf:
    """Volume esculpido por uniões suaves. Vira malha por marching cubes e é reduzido no Blender."""

    def __init__(self, lo, hi, res=56):
        self.lo, self.hi = np.array(lo, float), np.array(hi, float)
        self.h = (self.hi - self.lo).max() / res
        n = np.ceil((self.hi - self.lo) / self.h).astype(int) + 1
        ax = [self.lo[i] + self.h * np.arange(n[i]) for i in range(3)]
        self.P = np.stack(np.meshgrid(*ax, indexing="ij"), -1)
        self.v = np.full(self.P.shape[:3], 9.)

    def _join(self, d, k, cut):
        a = -self.v if cut else self.v
        h = np.clip(.5 + .5 * (a - d) / max(k, 1e-6), 0, 1)
        r = a * (1 - h) + d * h - k * h * (1 - h)
        self.v = -r if cut else r

    def ell(self, c, r, k=.01, R=None, cut=False, both=False):
        for s in ([1, -1] if both else [1]):
            q = self.P * np.array([s, 1, 1]) - np.asarray(c, float)
            if R is not None:
                q = q @ R
            r3 = np.broadcast_to(np.asarray(r, float), (3,))
            L = np.linalg.norm(q / r3, axis=-1)
            M = np.linalg.norm(q / r3 ** 2, axis=-1)
            self._join(np.where(M > 1e-9, L * (L - 1) / np.maximum(M, 1e-9), -r3.min()), k, cut)
        return self

    def cap(self, a, b, ra, rb=None, k=.01, cut=False, both=False):
        rb = ra if rb is None else rb
        a, b = np.asarray(a, float), np.asarray(b, float)
        for s in ([1, -1] if both else [1]):
            P = self.P * np.array([s, 1, 1])
            ab = b - a
            t = np.clip(((P - a) @ ab) / ab.dot(ab), 0, 1)
            self._join(np.linalg.norm(P - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t), k, cut)
        return self

    def mesh(self, tris=900):
        V, F, _, _ = marching_cubes(np.pad(self.v, 1, constant_values=1), 0)
        V = (V - 1) * self.h + self.lo
        F = F[:, ::-1]
        if np.einsum("ij,ij->", V[F[:, 0]], np.cross(V[F[:, 1]], V[F[:, 2]])) < 0:
            F = F[:, ::-1]
        return decimate(V, F, tris)


def _object(V, F):
    m = bpy.data.meshes.new("p")
    m.from_pydata(np.asarray(V).tolist(), [], [list(map(int, f)) for f in F])
    o = bpy.data.objects.new("p", m)
    bpy.context.scene.collection.objects.link(o)
    return o


def _read(o):
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    e = o.evaluated_get(dg)
    m = e.to_mesh()
    m.calc_loop_triangles()
    V = np.empty(len(m.vertices) * 3); m.vertices.foreach_get("co", V)
    F = np.empty(len(m.loop_triangles) * 3, int); m.loop_triangles.foreach_get("vertices", F)
    e.to_mesh_clear()
    me = o.data
    bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    return V.reshape(-1, 3), F.reshape(-1, 3)


def decimate(V, F, tris):
    if len(F) <= tris:
        return V, F
    o = _object(V, F)
    s = o.modifiers.new("s", "SMOOTH"); s.factor = .5; s.iterations = 3
    d = o.modifiers.new("d", "DECIMATE"); d.ratio = tris / len(F)
    return _read(o)


def bevel(V, F, w=.004, seg=2, sub=0, angle=.6):
    """Chanfro e subdivisão reais do Blender para blocos de quina viva."""
    o = _object(V, F)
    b = o.modifiers.new("b", "BEVEL"); b.width = w; b.segments = seg; b.limit_method = "ANGLE"; b.angle_limit = angle
    if sub:
        s = o.modifiers.new("u", "SUBSURF"); s.levels = sub
    return _read(o)


# ---------------------------------------------------------------- conjunto

SWAP = {ID[b]: ID[b[:-1] + ("R" if b[-1] == "L" else "L")] if b[-1] in "LR" and b[:-1] + "R" in ID else ID[b] for b in BONES}


class Kit:
    def __init__(self, cls):
        self.b = Body(cls)
        self.c = self.b.c
        self.V, self.F, self.C, self.S, self.W, self.K = [], [], [], [], [], []
        self.n = 0
        self._near = None

    # ---- base
    def add(self, V, F, color, surf=STEEL, bone="spine", slot=0, mirror=False):
        V = np.asarray(V, float); F = np.asarray(F, int)
        C = color(V) if callable(color) else np.broadcast_to(srgb(color), V.shape) if np.ndim(color) < 2 else np.asarray(color)
        S = np.broadcast_to(np.asarray(surf, float), (len(V), 4)) if np.ndim(surf) < 2 else np.asarray(surf)
        J, W = self.weigh(V, bone)
        K = np.broadcast_to(np.asarray(slot), (len(V),))
        self.V.append(V); self.F.append(F + self.n); self.C.append(np.clip(C, 0, 1)); self.S.append(S); self.W.append((J, W)); self.K.append(K)
        self.n += len(V)
        if mirror:
            M = np.array([-1, 1, 1])
            self.V.append(V * M); self.F.append(F[:, ::-1] + self.n); self.C.append(np.clip(C, 0, 1)); self.S.append(S)
            self.W.append((np.vectorize(SWAP.get)(J), W)); self.K.append(K)
            self.n += len(V)

    def weigh(self, V, bone):
        n = len(V)
        J = np.zeros((n, 4), int); W = np.zeros((n, 4))
        if isinstance(bone, str) and bone != "body":
            J[:, 0] = ID[bone]; W[:, 0] = 1
        elif bone == "body":
            if self._near is None:
                from scipy.spatial import cKDTree
                # Em repouso as mãos encostam na saia: braço nenhum puxa a roupa do tronco.
                ok = ((self.b.part & (1 | 64)) > 0) & ~np.isin(self.b.si[:, 0], range(5, 13))
                self._near = (cKDTree(self.b.p[ok]), self.b.si[ok].astype(int), self.b.sw[ok])
            t, si, sw = self._near
            d, i = t.query(V, k=6)
            w = 1 / (d + .01)
            acc = np.zeros((n, len(BONES)))
            for q in range(6):
                for k in range(4):
                    np.add.at(acc, (np.arange(n), si[i[:, q], k]), sw[i[:, q], k] * w[:, q])
            # Pano que cruza o meio estica entre as pernas em vez de rasgar.
            side = smooth(V[:, 0], -.085, .085)
            for l, r in ((ID["thighL"], ID["thighR"]), (ID["shinL"], ID["shinR"])):
                both = acc[:, l] + acc[:, r]
                acc[:, l], acc[:, r] = both * side, both * (1 - side)
            J = np.argsort(-acc, 1)[:, :4]
            W = np.take_along_axis(acc, J, 1)
        else:
            acc = np.zeros((n, len(BONES)))
            for name, w in bone(V):
                acc[:, ID[name]] += np.broadcast_to(w, n)
            J = np.argsort(-acc, 1)[:, :4]
            W = np.take_along_axis(acc, J, 1)
        return J, W / np.maximum(W.sum(1, keepdims=True), 1e-9)

    # ---- chapas
    def plate(self, outline, at, color, surf=STEEL, bone="spine", thick=.009, rim=.010, crown=.0, rimc=None, rims=GOLD,
              relief=None, mirror=False, slot=0, rings=3, n=28, paint=None, lift=.0, back=True, rimh=.0045, sharp=False):
        """Chapa forjada. `outline` são pontos (u, v) em volta; `at(u, v, off)` leva ao espaço.
        O aro é uma moldura arredondada, o miolo sobe em `crown` e `relief(u, v)` grava o desenho."""
        O = np.asarray(outline, float)
        if sharp:   # preserva os cantos: reamostra em segmentos retos
            q = np.vstack([O, O[:1]]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
            s = np.unique(np.r_[np.linspace(0, L[-1], n - len(O) + 1)[:-1], L[:-1]])
            O = np.stack([np.interp(s, L, q[:, k]) for k in (0, 1)], 1)
        else:
            O = spline(O, n, True)
        n = len(O)
        c = O.mean(0)
        # Tamanho real, para que o aro tenha sempre a mesma largura em metros.
        E = at(O[:, 0], O[:, 1], lift); ce = at(c[0], c[1], lift)
        reach = np.maximum(np.linalg.norm(E - ce, axis=1), 1e-4)
        w = np.minimum(rim / reach, .45)
        rows = [(1 - 0 * w, 0.), (1 - .12 * w, rimh * .75), (1 - .5 * w, rimh), (1 - .88 * w, rimh * .55), (1 - w, -.0012), (1 - 1.25 * w, .0)]
        nr = len(rows)
        for i in range(1, rings + 1):
            t = i / rings
            rows.append(((1 - 1.25 * w) * (1 - t) + .03 * t, None))
        P, H, T = [], [], []
        for k, (s, h) in enumerate(rows):
            uv = c + (O - c) * np.asarray(s)[..., None] if np.ndim(s) else c + (O - c) * s
            inner = k >= nr - 1
            rr = np.clip(np.linalg.norm(uv - c, axis=1) / np.maximum(np.linalg.norm(O - c, axis=1), 1e-9), 0, 1)
            hh = np.full(n, 0. if h is None else h)
            if inner:
                hh = hh + crown * (1 - rr ** 2)
                if relief is not None:
                    hh = hh + relief(uv[:, 0], uv[:, 1]) * smooth(1 - rr, .02, .12)
            P.append(at(uv[:, 0], uv[:, 1], thick + lift + hh)); H.append(uv); T.append(np.full(n, k))
        UV = np.vstack(H); K = np.concatenate(T)
        V = np.vstack(P)
        F = []
        R = len(rows)
        i = np.arange(n); j = (i + 1) % n
        for r in range(R - 1):
            a, b = r * n, (r + 1) * n
            F += [np.stack([a + i, a + j, b + i], 1), np.stack([a + j, b + j, b + i], 1)]
        V = np.vstack([V, V[(R - 1) * n:].mean(0)]); m = len(V) - 1
        F.append(np.stack([(R - 1) * n + i, (R - 1) * n + j, np.full(n, m)], 1))
        UV = np.vstack([UV, c]); K = np.r_[K, R]
        col = np.array(color(V)) if callable(color) else np.array(np.broadcast_to(srgb(color), V.shape))
        if paint is not None:
            col = paint(UV[:, 0], UV[:, 1], col)
        if relief is not None:
            rv = relief(UV[:, 0], UV[:, 1])
            col = col * (1 + np.clip(rv * 90, -.45, .5))[:, None]
        rc = srgb(rimc if rimc is not None else shade(color, 1.25))
        edge = K <= 3
        col[edge] = rc
        col[K == 4] = col[K == 4] * .35
        S = np.array(np.broadcast_to(np.asarray(surf, float), (len(V), 4)))
        if rimc is not None:
            S[edge] = rims
        sl = np.where(edge & (rimc is not None), 0, slot)
        V, F = V, np.vstack(F)
        if back:
            m0 = len(V)
            bk = at(O[:, 0], O[:, 1], lift); inn = c + (O - c) * .55; bi = at(inn[:, 0], inn[:, 1], lift)
            V = np.vstack([V, bk, bi])
            B0, B1 = m0, m0 + n
            G = [np.stack([i, B0 + i, j], 1), np.stack([j, B0 + i, B0 + j], 1), np.stack([B0 + i, B1 + i, B0 + j], 1), np.stack([B0 + j, B1 + i, B1 + j], 1)]
            F = np.vstack([F] + G)
            col = np.vstack([col, np.tile(rc * .6, (n, 1)), np.tile(srgb(color) * .3, (n, 1))])
            S = np.vstack([S, np.tile(np.asarray(surf, float), (2 * n, 1))]); sl = np.r_[sl, np.zeros(2 * n, int)]
        F = self._out(V, F, at, c, lift)
        self.add(V, F, col, S, bone, sl, mirror)

    @staticmethod
    def _out(V, F, at, c, lift):
        n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        d = at(c[0], c[1], lift + .05) - at(c[0], c[1], lift)
        k = max(8, len(F) // 3)
        return F if (n[:k] @ d).sum() + (n[k:2*k] @ d).sum() > 0 else F[:, ::-1]

    def filigree(self, at, curves, color=0xd9b04a, r=.0028, surf=GOLD, bone="spine", off=.0, mirror=False, n=22, taper=True, segs=6, slot=0):
        """Arabescos em relevo: fios que seguem curvas (u, v) sobre a chapa."""
        for c in curves:
            uv = spline(c, n)
            p = at(uv[:, 0], uv[:, 1], off)
            t = np.linspace(0, 1, n)
            rad = r * (np.minimum(1, 5 * np.minimum(t + .04, 1.04 - t)) if taper else np.ones(n))
            self.tube(p, rad, color, surf, bone, segs=segs, mirror=mirror, raw=True, slot=slot)

    # ---- sólidos
    def tube(self, path, radii, color, surf=STEEL, bone="spine", segs=8, n=None, flat=1., mirror=False, raw=False, twist=0., ridges=None, slot=0, up=None, square=1.):
        p = np.asarray(path, float) if raw else spline(path, n or max(6, len(path) * 5))
        m = len(p)
        radii = np.atleast_1d(np.asarray(radii, float))
        rad = radii if len(radii) == m else np.interp(np.linspace(0, 1, m), np.linspace(0, 1, len(radii)), radii)
        T = unit(np.gradient(p, axis=0))
        N = np.zeros_like(p)
        u = np.array(up if up is not None else ([0, 1, 0] if abs(T[0][1]) < .8 else [0, 0, 1]), float)
        for i in range(m):
            u = u - T[i] * u.dot(T[i]); u = u / max(np.linalg.norm(u), 1e-9); N[i] = u
        B = np.cross(T, N)
        a = np.arange(segs) / segs * TAU
        t = np.linspace(0, 1, m)
        A = a[None] + (twist * t)[:, None]
        R = rad[:, None] * np.ones(segs)[None]
        if ridges is not None:
            R = R * ridges(t[:, None], a[None])
        ca, sa = np.cos(A), np.sin(A)
        if square != 1:
            ca, sa = np.sign(ca) * abs(ca) ** square, np.sign(sa) * abs(sa) ** square
        V = p[:, None] + N[:, None] * (ca * R * flat)[..., None] + B[:, None] * (sa * R)[..., None]
        V = V.reshape(-1, 3)
        i = np.arange(segs); j = (i + 1) % segs
        F = []
        for r in range(m - 1):
            q, w = r * segs, (r + 1) * segs
            F += [np.stack([q + i, w + i, q + j], 1), np.stack([q + j, w + i, w + j], 1)]
        V = np.vstack([V, p[:1], p[-1:]]); k = m * segs
        F += [np.stack([np.full(segs, k), i, j], 1), np.stack([np.full(segs, k + 1), (m - 1) * segs + j, (m - 1) * segs + i], 1)]
        F = np.vstack(F)
        n_ = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
        if np.einsum("ij,ij->", n_, V[F].mean(1) - np.repeat(p, 1, 0).mean(0)) < 0 and self._vol(V, F) < 0:
            F = F[:, ::-1]
        elif self._vol(V, F) < 0:
            F = F[:, ::-1]
        col = color
        if callable(color):
            tt = np.r_[np.repeat(t, segs), 0, 1]; aa = np.r_[np.tile(a, m), 0, 0]
            col = color(tt, aa)
        self.add(V, F, col, surf, bone, slot, mirror)

    @staticmethod
    def _vol(V, F):
        c = V.mean(0)
        return np.einsum("ij,ij->", V[F[:, 0]] - c, np.cross(V[F[:, 1]] - c, V[F[:, 2]] - c))

    def horn(self, path, r, color, tip=None, bone="head", surf=BONE, rings=9, segs=10, n=22, mirror=False, depth=.05, flat=1., slot=0):
        """Chifre, espinho ou garra: anéis de crescimento e ponta mais clara ou escura."""
        t2 = srgb(tip if tip is not None else shade(color, .4)); c0 = srgb(color)
        self.tube(path, r * np.maximum(1 - np.linspace(0, 1, n) ** 1.5, .02),
                  lambda t, a: (c0 + (t2 - c0) * smooth(t, .35, 1)[:, None]) * (1 - .16 * (np.sin(t * rings * TAU) < -.3) * (t < .8))[:, None],
                  surf, bone, segs, n, flat, mirror, ridges=lambda t, a: 1 + depth * np.sin(t * rings * TAU) * (1 - t), slot=slot)

    def ball(self, c, r, color, surf=STEEL, bone="spine", R=None, seg=12, mirror=False, slot=0):
        th = np.linspace(0, PI, seg // 2 + 2)[1:-1]; a = np.arange(seg) / seg * TAU
        T, A = np.meshgrid(th, a, indexing="ij")
        V = np.stack([np.sin(T) * np.sin(A), np.cos(T), np.sin(T) * np.cos(A)], -1).reshape(-1, 3)
        V = np.vstack([V, [0, 1, 0], [0, -1, 0]])
        m = len(th); i = np.arange(seg); j = (i + 1) % seg; F = []
        for q in range(m - 1):
            F += [np.stack([q * seg + i, (q + 1) * seg + i, q * seg + j], 1), np.stack([q * seg + j, (q + 1) * seg + i, (q + 1) * seg + j], 1)]
        F += [np.stack([np.full(seg, m * seg), i, j], 1), np.stack([np.full(seg, m * seg + 1), (m - 1) * seg + j, (m - 1) * seg + i], 1)]
        F = np.vstack(F)
        self.solid(V * np.broadcast_to(r, (3,)), F, c, color, surf, bone, R, mirror, slot)

    def solid(self, V, F, c, color, surf=STEEL, bone="spine", R=None, mirror=False, slot=0, scale=1.):
        V = np.asarray(V, float) * scale
        if R is not None:
            V = V @ np.asarray(R).T
        V = V + np.asarray(c, float)
        F = np.asarray(F)
        if self._vol(V, F) < 0:
            F = F[:, ::-1]
        self.add(V, F, color, surf, bone, slot, mirror)

    def gem(self, c, r, h, color, bone="spine", R=None, n=6, setting=0xd9b04a, surf=GLOW, mirror=False, claw=True, slot=0, oval=1.):
        """Pedra facetada: mesa, coroa e cintura, presa por garras. Aponta para +z antes do giro."""
        a = np.arange(n) / n * TAU + PI / n
        ring = lambda q, z: np.stack([np.cos(a) * r * q, np.sin(a) * r * q * oval, np.full(n, z)], 1)
        V = np.vstack([ring(1, 0), ring(.93, h * .55), ring(.55, h), [[0, 0, h]], [[0, 0, -h * .4]]])
        i = np.arange(n); j = (i + 1) % n; F = []
        for q in range(2):
            F += [np.stack([q * n + i, q * n + j, (q + 1) * n + i], 1), np.stack([q * n + j, (q + 1) * n + j, (q + 1) * n + i], 1)]
        F += [np.stack([2 * n + i, 2 * n + j, np.full(n, 3 * n)], 1), np.stack([j, i, np.full(n, 3 * n + 1)], 1)]
        F = np.vstack(F)
        # Facetas vivas e cor variando por faceta.
        P = V[F].reshape(-1, 3); G = np.arange(len(P)).reshape(-1, 3)
        k = np.repeat(.75 + .5 * noise(np.arange(len(F)) * 3.1), 3)
        self.solid(P, G, c, np.clip(srgb(color)[None] * k[:, None], 0, 1), surf, bone, R, mirror, slot)
        if setting is not None:
            t = np.linspace(0, TAU, 25)[:-1]
            ringp = np.stack([np.cos(t) * r * 1.06, np.sin(t) * r * 1.06 * oval, np.full(24, h * .1)], 1)
            RR = np.eye(3) if R is None else np.asarray(R)
            self.loop(ringp @ RR.T + np.asarray(c), r * .17, setting, GOLD, bone, mirror=mirror, segs=6)
            if claw:
                for q in range(4):
                    t0 = q * PI / 2 + PI / 4
                    p = np.array([[math.cos(t0) * r * s, math.sin(t0) * r * s * oval, z] for s, z in [(1.1, 0), (1.02, h * .6), (.8, h * .85)]])
                    self.tube(p @ RR.T + np.asarray(c), [r * .13, r * .1, r * .05], setting, GOLD, bone, 5, 5, mirror=mirror)

    def loop(self, pts, r, color, surf=GOLD, bone="spine", segs=6, mirror=False, slot=0, flat=1., ridges=None):
        """Aro fechado por uma sequência de pontos."""
        p = np.asarray(pts, float); m = len(p)
        T = unit(np.roll(p, -1, 0) - np.roll(p, 1, 0))
        c = p.mean(0)
        N = p - c; N = unit(N - T * (N * T).sum(1, keepdims=True))
        B = np.cross(T, N)
        a = np.arange(segs) / segs * TAU
        rr = np.broadcast_to(np.asarray(r, float), (m,))[:, None]
        if ridges is not None:
            t = np.arange(m) / m; rr = rr * (ridges(t)[:, None] if ridges.__code__.co_argcount == 1 else ridges(t[:, None], a[None]))
        V = (p[:, None] + N[:, None] * (np.cos(a)[None] * rr * flat)[..., None] + B[:, None] * (np.sin(a)[None] * rr)[..., None]).reshape(-1, 3)
        i = np.arange(segs); j = (i + 1) % segs; F = []
        for q in range(m):
            w = (q + 1) % m
            F += [np.stack([q * segs + i, w * segs + i, q * segs + j], 1), np.stack([q * segs + j, w * segs + i, w * segs + j], 1)]
        F = np.vstack(F)
        nn = np.cross(V[F[0, 1]] - V[F[0, 0]], V[F[0, 2]] - V[F[0, 0]])
        if nn.dot(V[F[0]].mean(0) - p[0]) < 0:
            F = F[:, ::-1]
        self.add(V, F, color, surf, bone, slot, mirror)

    def ring(self, c, r, thick, color, surf=GOLD, bone="spine", R=None, n=28, segs=6, mirror=False, oval=1., ridges=None, flat=1., slot=0):
        t = np.arange(n) / n * TAU
        p = np.stack([np.cos(t) * r, np.sin(t) * r * oval, 0 * t], 1)
        self.loop((p if R is None else p @ np.asarray(R).T) + np.asarray(c, float), thick, color, surf, bone, segs, mirror, slot, flat, ridges)

    def extrude(self, poly, c, h, color, surf=GOLD, bone="spine", R=None, bev=.12, mirror=False, holes=None, side=None, dome=0., slot=0):
        """Emblema recortado com chanfro: contorno 2D em metros, espessura h, frente em +z."""
        from mathutils.geometry import tessellate_polygon
        P = np.asarray(poly, float); n = len(P)
        T = np.array(tessellate_polygon([[Vector((x, y, 0)) for x, y in P]]), int)
        d = np.roll(P, -1, 0) - np.roll(P, 1, 0)
        area = .5 * np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1])
        nr = unit(np.stack([d[:, 1], -d[:, 0]], 1)) * (1 if area > 0 else -1)
        ins = P - nr * h * bev * 2
        z = lambda q, v: np.c_[q, np.full(len(q), v)]
        V = np.vstack([z(P, 0), z(P, h * .7), z(ins, h)])
        if dome:
            r = np.linalg.norm(ins, axis=1); V[2 * n:, 2] += dome * (1 - np.clip(r / r.max(), 0, 1) ** 2)
        i = np.arange(n); j = (i + 1) % n
        F = [T + 2 * n, T[:, ::-1]]
        for q in range(2):
            F += [np.stack([q * n + i, q * n + j, (q + 1) * n + i], 1), np.stack([q * n + j, (q + 1) * n + j, (q + 1) * n + i], 1)]
        F = np.vstack(F)
        # A triangulação pode vir horária: alinhar a tampa com +z.
        def fix(G, sgn):
            nz = np.cross(V[G[:, 1]] - V[G[:, 0]], V[G[:, 2]] - V[G[:, 0]])[:, 2]
            G = G.copy(); G[nz * sgn < 0] = G[nz * sgn < 0][:, ::-1]; return G
        k = len(T)
        F[:k] = fix(F[:k], 1); F[k:2 * k] = fix(F[k:2 * k], -1)
        if area < 0:
            F[2 * k:] = F[2 * k:, ::-1]
        col = np.array(color(V)) if callable(color) else np.array(np.broadcast_to(srgb(color), V.shape))
        if side is not None:
            col[:n] = srgb(side)
        if R is not None:
            V = V @ np.asarray(R).T
        self.add(V + np.asarray(c, float), F, col, surf, bone, slot, mirror)

    def feather(self, a, b, w, color, tip=None, bone="spine", curl=.12, normal=(0, 0, 1), mirror=False, surf=(.75, 0, 0, FUR), n=7, slot=0, split=.0, thick=.0016):
        """Pena: raque em relevo, lâmina arqueada e barbas com cortes."""
        a, b = np.asarray(a, float), np.asarray(b, float)
        L = np.linalg.norm(b - a); T = (b - a) / L
        N = np.asarray(normal, float); N = unit(N - T * N.dot(T)); B = np.cross(T, N)
        t = np.linspace(0, 1, n)
        width = w * np.sin(np.clip(t * 1.02 + .06, 0, 1) ** .62 * PI) ** .7 * (1 - .25 * t) + w * .02
        width[-1] = w * .04
        cols = np.array([-1, -.5, 0, .5, 1])
        V, C = [], []
        c0, c1 = srgb(color), srgb(tip if tip is not None else shade(color, .55))
        for i, ti in enumerate(t):
            c = a + T * L * ti + N * curl * L * math.sin(ti * PI * .5) ** 2
            for q in cols:
                cut = split * (noise(i * 7 + q * 3) - .3) if abs(q) == 1 and 0 < i < n - 1 else 0
                V.append(c + B * q * width[i] - T * (abs(q) * .10 - cut) * w * 2 - N * (q * q) * width[i] * .28 + N * (abs(q) < .1) * .0022)
                C.append((c0 * (1 - ti) + c1 * ti) * (1.16 if q == 0 else .84 + .28 * noise(i * 3.7 + q)))
        V, C = np.array(V), np.array(C)
        F = []
        for i in range(n - 1):
            for q in range(4):
                x = i * 5 + q
                F += [[x, x + 5, x + 1], [x + 1, x + 5, x + 6]]
        F = np.array(F)
        nn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]).sum(0)
        if nn.dot(N) < 0:
            F = F[:, ::-1]
        m = len(V)
        V = np.vstack([V, V - N * thick]); C = np.vstack([C, C * .7])
        self.add(V, np.vstack([F, F[:, ::-1] + m]), C, surf, bone, slot, mirror)

    def cloth(self, fn, nu, nv, color, bone="body", surf=WOOL, thick=.004, border=None, borderw=.12, slot=0, mirror=False, tatter=0., paint=None, seed=0):
        """Pano com frente, verso e barra. fn(u 0..1 de lado, v 0..1 de cima a baixo) → ponto."""
        u, v = np.linspace(0, 1, nu), np.linspace(0, 1, nv)
        vv = np.tile(v[:, None], (1, nu)); uu = np.tile(u[None], (nv, 1))
        if tatter:
            cut = 1 - tatter * (noise(np.arange(nu) * 2.3 + seed) ** 1.5)
            vv = vv * cut[None]
        P = fn(uu, vv)
        du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0)
        N = unit(np.cross(dv, du))
        V = np.concatenate([(P + N * thick / 2).reshape(-1, 3), (P - N * thick / 2).reshape(-1, 3)])
        i, j = np.meshgrid(np.arange(nv - 1), np.arange(nu - 1), indexing="ij"); q = (i * nu + j).ravel()
        F = np.vstack([np.stack([q, q + nu, q + 1], 1), np.stack([q + 1, q + nu, q + nu + 1], 1)])
        m = nu * nv
        E = np.r_[np.arange(nu - 1), np.arange(nu - 1) * 0]
        edge = [*range(nu)] + [r * nu + nu - 1 for r in range(1, nv)] + [(nv - 1) * nu + c for c in range(nu - 2, -1, -1)] + [r * nu for r in range(nv - 2, 0, -1)]
        e = np.array(edge); g = np.roll(e, -1)
        side = np.vstack([np.stack([e, g, e + m], 1), np.stack([g, g + m, e + m], 1)])
        F2 = np.vstack([F, F[:, ::-1] + m, side])
        nn = np.cross(V[F2[0, 1]] - V[F2[0, 0]], V[F2[0, 2]] - V[F2[0, 0]])
        if nn.dot(N.reshape(-1, 3)[F2[0, 0]]) < 0:
            F2 = F2[:, ::-1]
        col = np.array(np.broadcast_to(srgb(color), (m, 3)))
        # Dobras: o fundo escurece, a crista clareia.
        lap = P - (np.roll(P, 1, 1) + np.roll(P, -1, 1)) / 2; lap[:, 0] = lap[:, -1] = 0
        col = col * (1 + np.clip((lap * N).sum(-1).ravel() * 55, -.45, .35))[:, None]
        K = np.full(m, slot)
        if paint is not None:
            col = paint(uu.ravel(), vv.ravel(), col)
        if border is not None:
            bd = np.minimum(np.minimum(uu, 1 - uu) * borderw * nu / 2 / (borderw * nu / 2), 9)
            hem = (uu < borderw * .5) | (uu > 1 - borderw * .5) | (vv > vv.max(0, keepdims=True) - borderw * .45)
            hem = hem.ravel(); col[hem] = srgb(border); K = np.where(hem, 0, K)
        self.add(V, F2, np.vstack([col, col * .62]), surf, bone, np.r_[K, K], mirror)

    def tuft(self, roots, dirs, L, r, color, tip=None, bone="spine", surf=PELT, droop=.5, segs=4, seed=0, mirror=False, slot=0, n=5):
        """Pelagem em mechas afiladas que caem com o peso."""
        c0, c1 = srgb(color), srgb(tip if tip is not None else shade(color, 1.5))
        for i, (p, d) in enumerate(zip(np.atleast_2d(roots), np.atleast_2d(dirs))):
            k = .75 + .5 * noise(i * 1.7 + seed); d = unit(d + (noise(np.arange(3) + i * 5.1 + seed) - .5) * .5)
            l = L * k
            path = np.array([p + d * l * t + np.array([0, -1, 0]) * droop * l * t * t for t in np.linspace(0, 1, n)])
            tone = .7 + .6 * noise(i * 2.9 + seed)
            self.tube(path, r * k * np.array([.75, 1, .85, .5, .04])[:n] if n == 5 else [r * k, .001], lambda t, a, tone=tone: np.clip((c0 + (c1 - c0) * t[:, None]) * tone, 0, 1), surf, bone, segs, raw=True, flat=.45, mirror=mirror, slot=slot)

    def chain(self, path, r, color, surf=IRON, bone="spine", wire=.28, mirror=False, segs=5, n=10):
        p = np.asarray(path, float)
        L = np.linalg.norm(np.diff(p, axis=0), axis=1).sum() if len(p) == 2 else np.linalg.norm(np.diff(spline(p, 40), axis=0), axis=1).sum()
        m = max(2, int(L / (r * 1.75)))
        q = spline(p, m + 1)
        for i in range(m):
            c = (q[i] + q[i + 1]) / 2; T = unit(q[i + 1] - q[i])
            u = np.array([0, 0, 1.]) if abs(T[2]) < .8 else np.array([1., 0, 0])
            N = unit(np.cross(T, u)); B = np.cross(T, N)
            if i % 2:
                N, B = B, N
            t = np.arange(n) / n * TAU
            pts = c + T * (np.cos(t) * r * 1.35)[:, None] + N * (np.sin(t) * r * .8)[:, None]
            self.loop(pts, r * wire, color, surf, bone, segs, mirror)

    def rivets(self, pts, r, color=0xd9b04a, surf=GOLD, bone="spine", normals=None, mirror=False):
        for i, p in enumerate(np.atleast_2d(pts)):
            self.ball(p, r, color, surf, bone, seg=6, mirror=mirror)

    # ---- acabamento
    def finish(self, path=None, ao=True, rays=20, reach=.11, wear=1.):
        V, F = np.vstack(self.V), np.vstack(self.F)
        C, S, K = np.vstack(self.C).copy(), np.vstack(self.S).copy(), np.concatenate(self.K)
        J, W = np.vstack([w[0] for w in self.W]), np.vstack([w[1] for w in self.W])
        A, B, D = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
        n = np.cross(B - A, D - A); area = np.linalg.norm(n, axis=1)
        ok = area > 1e-10
        F, n, area = F[ok], n[ok], area[ok]
        fn = n / area[:, None]
        # Soldar para as normais e separar nas quinas de mais de 48°.
        key = np.unique(np.round(V * 20000).astype(np.int64), axis=0, return_inverse=True)[1].ravel()
        corner = key[F].ravel(); fc = np.repeat(np.arange(len(F)), 3)
        order = np.argsort(corner, kind="stable"); start = np.flatnonzero(np.r_[True, np.diff(corner[order]) > 0]); end = np.r_[start[1:], len(order)]
        CN = np.empty((len(corner), 3)); cv = np.zeros(len(corner))
        cen = V[F].mean(1); cos = math.cos(math.radians(48))
        for a, b in zip(start, end):
            g = order[a:b]; f = fc[g]; m = fn[f]
            M = (m @ m.T) > cos
            nn = (M * area[f][None]) @ m
            CN[g] = nn / np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-12)
            # Curvatura: vizinhos abaixo da tangente indicam quina exposta.
            avg = unit((m * area[f][:, None]).sum(0))
            q = V[F[f[0], g[0] % 3]]
            dd = cen[f] - q
            cv[g] = -(dd @ avg / np.maximum(np.linalg.norm(dd, axis=1), 1e-9)).mean()
        flat = F.ravel()
        U, first, inv = np.unique(np.c_[flat, np.round(CN * 60).astype(int)], axis=0, return_index=True, return_inverse=True)
        idx = flat[first]
        V2, N2, C2, S2, K2, J2, W2, cv2 = V[idx], CN[first], C[idx], S[idx], K[idx], J[idx], W[idx], cv[first]
        F2 = inv.ravel().reshape(-1, 3)
        k = np.ones(len(V2))
        if ao:
            bodyok = (self.b.part & (1 | 2 | 4 | 64)) > 0
            bf = self.b.f[bodyok[self.b.f].all(1)]
            tree = BVHTree.FromPolygons(np.vstack([V, self.b.p]).tolist(), np.vstack([F, bf + len(V)]).tolist())
            g = (1 + 5 ** .5) / 2
            i = np.arange(rays) + .5
            z = 1 - i / rays * .97; th = TAU * i / g; rr = np.sqrt(1 - z * z)
            H = np.stack([rr * np.cos(th), rr * np.sin(th), z], 1); wt = z / z.sum()
            _, u, back = np.unique(np.c_[np.round(V2 * 400), np.round(N2 * 3)], axis=0, return_index=True, return_inverse=True)
            val = np.empty(len(u))
            for q, v in enumerate(u):
                N = N2[v]; t = np.array([1., 0, 0]) if abs(N[0]) < .7 else np.array([0, 1., 0])
                X = unit(np.cross(t, N)); Y = np.cross(N, X)
                dirs = H[:, :1] * X + H[:, 1:2] * Y + H[:, 2:] * N
                o = Vector(V2[v] + N * .0018); s = 0.
                for r in range(rays):
                    hit = tree.ray_cast(o, Vector(dirs[r]), reach)
                    if hit[0] is not None:
                        s += wt[r] * (1 - hit[3] / reach) ** .7
                val[q] = 1 - s
            k = val[back.ravel()]
        glow = S2[:, 2] > .2
        dark = np.where(glow, 1, .28 + .72 * np.clip(k, 0, 1) ** 1.15)
        metal = S2[:, 1] > .3
        lift = np.where(metal, np.clip(cv2 * 1.5, -.35, .55), np.clip(cv2 * .5, -.25, .2)) * wear
        C2 = np.clip(C2 * dark[:, None] * (1 + np.where(glow, 0, lift))[:, None], 0, 1)
        # O desgaste também dá brilho à quina.
        S2[:, 0] = np.clip(S2[:, 0] - np.where(metal, np.clip(cv2, 0, .3) * .5, 0), .06, 1)
        self.out = (V2, N2, C2, S2, K2, J2, W2, F2)
        if path:
            write(path, *self.out)
        return len(V2), len(F2)


def write(path, V, N, C, S, K, J, W, F, extra=b""):
    """NRG1: colunas em diferenças, gzip. Lido por src/game/regalia.ts."""
    n = len(V)
    assert n < 65536, n
    # Ordem de uso dos vértices: diferenças menores, arquivo menor.
    order = np.full(n, -1); seen, first = np.unique(F.ravel(), return_index=True)
    used = seen[np.argsort(first)]; order[used] = np.arange(len(used))
    V, N, C, S, K, J, W = (x[used] for x in (V, N, C, S, K, J, W)); F = order[F]; n = len(V)
    W8 = np.floor(W * 255 + .5).astype(int); W8[:, 0] += 255 - W8.sum(1)
    J = np.where(W8 > 0, J, 0)
    d16 = lambda a: np.diff(np.r_[0, a.astype(np.int64)]).astype(np.int64).astype(np.uint16).tobytes()
    q = np.round(V * 12000).astype(int)
    assert abs(q).max() < 32768
    buf = b"".join([d16(q[:, i]) for i in range(3)])
    buf += np.round(N * 127).astype(np.int8).T.tobytes()
    buf += np.round(np.clip(C, 0, 1) * 255).astype(np.uint8).T.tobytes()
    s = np.stack([S[:, 0] * 255, S[:, 1] * 255, S[:, 2] * 100, S[:, 3]], 1)
    buf += np.round(s).astype(np.uint8).T.tobytes() + K.astype(np.uint8).tobytes()
    buf += J.astype(np.uint8).T.tobytes() + W8.astype(np.uint8).T.tobytes() + d16(F.ravel())
    z = gzip.compress(buf, 9, mtime=0)
    with open(path, "wb") as f:
        f.write(b"NRG1" + np.array([n, F.size], "<u4").tobytes() + z)


# ---------------------------------------------------------------- mapas para chapas

def dome(center, radii, pole, up=(0, 1, 0)):
    """Calota em volta de um centro: (u, v) são graus de arco a partir do polo."""
    c, r = np.asarray(center, float), np.broadcast_to(np.asarray(radii, float), (3,))
    Z = unit(np.asarray(pole, float)); Y = np.asarray(up, float); Y = unit(Y - Z * Y.dot(Z)); X = np.cross(Y, Z)
    def f(u, v, off=0.):
        u, v, off = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float), np.asarray(off, float))
        th = np.hypot(u, v); k = np.where(th > 1e-6, np.sin(th) / np.maximum(th, 1e-6), 1)
        d = X * (u * k)[..., None] + Y * (v * k)[..., None] + Z * np.cos(th)[..., None]
        nn = unit(d / r)
        return c + d * r + nn * off[..., None]
    return f


def flatmap(center, R=None):
    """Plano: (u, v) em metros, frente em +z antes do giro."""
    c = np.asarray(center, float); R = np.eye(3) if R is None else np.asarray(R)
    def f(u, v, off=0.):
        u, v, off = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float), np.asarray(off, float))
        return c + np.stack([u, v, off], -1) @ R.T
    return f


def bent(center, R=None, kx=0., ky=0.):
    """Plano arqueado: kx e ky são curvaturas em 1/m."""
    g = flatmap((0, 0, 0))
    c = np.asarray(center, float); R = np.eye(3) if R is None else np.asarray(R)
    def f(u, v, off=0.):
        u, v, off = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float), np.asarray(off, float))
        return c + np.stack([u, v, off - kx * u * u / 2 - ky * v * v / 2], -1) @ R.T
    return f


def over(fn, flip=1):
    """Mapa por cima de um pano ou de qualquer superfície fn(u, v): permite bordar chapas e fios nele."""
    def f(u, v, off=0.):
        u, v, off = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float), np.asarray(off, float))
        p, e = fn(u, v), 2e-3
        n = unit(np.cross(fn(u, v + e) - p, fn(u + e, v) - p)) * flip
        return p + n * off[..., None]
    return f


def star(n, r, q, a0=PI / 2):
    a = a0 + np.arange(2 * n) / (2 * n) * TAU
    rr = np.where(np.arange(2 * n) % 2, q, r)
    return np.stack([np.cos(a) * rr, np.sin(a) * rr], 1)


def gear(n, r, tooth, w=.5):
    P = []
    for i in range(n):
        a = i / n * TAU; s = TAU / n
        for d, q in [(-.5 * w, r), (-.32 * w, r + tooth), (.32 * w, r + tooth), (.5 * w, r)]:
            P.append([math.cos(a + d * s) * q, math.sin(a + d * s) * q])
    return np.array(P)


def cape_bones(b, side=None):
    """Pesos ao longo dos quatro ossos da capa."""
    y0 = b.rest["cape0"][1]
    def w(V):
        t = np.clip((y0 - V[:, 1]) / .21, 0, 3.999)
        out = []
        for i in range(4):
            out.append((f"cape{i}", np.clip(1 - abs(t - i - .5), 0, 1) if 0 < i < 3 else (np.clip(1.5 - t, 0, 1) if i == 0 else np.clip(t - 2.5, 0, 1))))
        return out
    return w
