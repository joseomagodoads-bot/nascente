"""Cabelos, crinas, barbas, diadema e capas. Modelados no crânio do Duelista e reassentados em cada cabeça pelo jogo."""
from classes_a import back
from classes_b import ground
from classes_c import lathe
from forja import *

PIECES = {}
MODEL = "duelista"


def peca(name):
    def deco(fn):
        PIECES[name] = (MODEL, fn); return fn
    return deco


def hairline(a):
    """Elevação em que o cabelo termina, por azimute: testa alta, costeleta, nuca baixa."""
    a = np.abs((np.asarray(a, float) + PI) % TAU - PI)
    return np.interp(a, [0, .45, .85, 1.15, 1.35, 1.75, 2.1, PI], [.80, .86, 1.08, 1.50, 1.62, 1.55, 2.12, 2.22])


def hair_w(b):
    """Cabeça em cima; abaixo da nuca, os três ossos do cabelo."""
    y = b.rest["head"][1]
    def w(V):
        t = np.clip((y + .02 - V[:, 1]) / .13, 0, 2.2); return [("head", np.clip(1 - t, 0, 1)), ("hair1", np.clip(1 - np.abs(t - 1), 0, 1)), ("hair2", np.clip(t - 1, 0, 1))]
    return w


class Hair:
    def __init__(self, k, seed=1):
        self.k = k; self.H = k.b.skull(False); self.w = hair_w(k.b); self.rng = np.random.default_rng(seed); self.c = k.b.rest["head"] + np.array([0, .105 * k.b.d["headR"], -.005]); self.n = 0

    def cap(self, off=.009, tone=.30, stub=False):
        nu, nv = 56, 14; u, v = np.meshgrid(np.arange(nu + 1) / nu, np.linspace(0, 1, nv)); a = u * TAU; th = v * hairline(a)
        P = self.H(a, np.maximum(th, .001), off * (1 - .75 * smooth(v, .82, 1.))); V = P.reshape(-1, 3); i = np.arange(len(V)).reshape(v.shape)
        F = np.vstack([np.stack([i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[:-1, 1:].ravel()], 1), np.stack([i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()], 1)])
        q = tone * (.75 + .5 * noise(np.round(a.ravel() * 40) + (np.round(v.ravel() * 14) * 7 if stub else 0))); self.k.add(V, F, np.repeat(q[:, None], 3, 1), (.8, 0, 0, FUR), "head", S_HAIR)

    def lock(self, P, w, tone=None, flat=.42, n=9, segs=5, bone=None, raw=False):
        """Mecha: larga no meio, ponta fina, sulcos ao longo do fio."""
        P = np.asarray(P, float) if raw else spline(np.asarray(P, float), n); m = len(P); t = np.linspace(0, 1, m); self.n += 1
        tone = tone if tone is not None else .62 + .42 * self.rng.random(); r = w * np.interp(t, [0, .12, .45, .75, 1], [.55, .9, 1, .72, .05]); up = P.mean(0) - self.c
        self.k.tube(P, r, lambda t, a: np.repeat((tone * (.55 + .75 * t) * (1 + .16 * np.cos(a * 3 + self.n)))[:, None], 3, 1), (.46, .03, 0, FUR), bone or self.w, segs, raw=True, flat=flat, slot=S_HAIR, up=up)

    def on(self, a, th, off=.014):
        return self.H(a, th, off)

    def roots(self, rows, per, lo=.12):
        """Raízes espalhadas em anéis do alto até a linha do cabelo."""
        for j in range(rows):
            f = lo + (1 - lo) * j / (rows - 1); n = max(4, int(per * (.35 + .65 * math.sin(min(1, f) * PI * .55))))
            for i in range(n): a = (i + .5 * (j % 2)) / n * TAU + (self.rng.random() - .5) * .12; yield a, f * float(hairline(a)) * .97, f


def seg(a):
    return (a + PI) % TAU - PI


@peca("cabelo-0")
def raspado(k):
    Hair(k).cap(.0045, .16, True)


@peca("cabelo-1")
def curto(k):
    """Curto penteado para trás, em camadas."""
    h = Hair(k, 2); h.cap()
    for a, th, f in h.roots(7, 24):
        s = seg(a); L = .30 + .20 * h.rng.random(); q = np.linspace(0, 1, 5); lift = .012 + .012 * (1 - f) + .010 * math.exp(-(s / .7) ** 2) * (f > .5)
        if abs(s) < 1.2 and f > .45: P = [h.on(s * (1 - .1 * x), max(.05, th - x * (.55 + L)), .010 + lift * math.sin(x * PI * .8) * 1.8) for x in q]
        else: P = [h.on(s + .10 * x * np.sign(s), min(th + x * L, float(hairline(s)) + .10), .009 + lift * math.sin(x * PI) * .7) for x in q]
        h.lock(P, .0145)


@peca("cabelo-2")
def espetado(k):
    h = Hair(k, 3); h.cap()
    for a, th, f in h.roots(7, 21):
        p = h.on(a, th, .004); n = unit(p - h.c); s = .055 + .055 * h.rng.random() * (1.25 - f * .8); d = unit(n * [1, .9, 1] + [0, .85 - .45 * f, -.35] + (h.rng.random(3) - .5) * .45); h.lock([p, p + (n + d) * s * .30, p + d * s * .95 + [0, .006, 0], p + d * s * 1.35 + [0, .016, -.004]], .0165, flat=.6, n=7)


@peca("cabelo-3")
def longo(k):
    """Longo e solto, repartido no meio, caindo além dos ombros."""
    h = Hair(k, 4); h.cap(); y0 = h.c[1]
    for i in range(74):
        x = (i % 37) / 36; sd = 1 if i < 37 else -1; z = .55 - 1.75 * x                     # raiz ao longo da risca
        a0, t0 = (.06 * sd, max(.03, z)) if z > 0 else (PI - .06 * sd, max(.03, -z)); aim = sd * (1.22 + 2.0 * x + .10 * (h.rng.random() - .5)); L = .20 + .20 * x + .05 * h.rng.random()
        p0 = h.on(a0, t0, .012); mid = h.on(aim * .80 if z > 0 else aim, .80 + .25 * x, .020 + .010 * h.rng.random()); low = h.on(aim, 1.62, .018 + .012 * h.rng.random()); o = unit((low - h.c) * [1, 0, 1]); w = .010 * math.sin(i * 2.7)
        e = low + o * .006 + [w, -L * .5, -.012]; h.lock([p0, mid, low, e, e + [w * -1.5, -L * .5, -.004 + .012 * h.rng.random()]], .0195 + .004 * h.rng.random(), n=13)


def gather(h, tie, rows=6, per=26, w=.0135):
    """Puxa todas as mechas até o ponto do laço."""
    d = unit(tie - h.c); at, tt = math.atan2(d[0], d[2]), math.acos(d[1])
    for a, th, f in h.roots(rows, per):
        p = h.on(a, th, .008); v = unit(p - h.c); P = []
        for x in (0, .3, .6, .85):
            q = unit(v * (1 - x) + d * x + [0, .001, 0]); P.append(h.on(math.atan2(q[0], q[2]), math.acos(np.clip(q[1], -1, 1)), .013 + .005 * h.rng.random()))
        h.lock(P + [tie], w)


def braid(h, P, r, n=None, bone=None, tone=.8, slot=S_HAIR):
    """Trança de três mechas ao longo de um caminho."""
    P = np.asarray(P, float); L = np.linalg.norm(np.diff(spline(P, 30), axis=0), axis=1).sum(); m = max(14, int(L / r * 1.9)); C = spline(P, m); T_ = unit(np.gradient(C, axis=0)); N = unit(np.cross(T_, [0.02, .1, 1.])); B = np.cross(T_, N); t = np.linspace(0, 1, m); w = np.interp(t, [0, .1, .8, 1], [1, 1.05, .8, .35]) * r; ph = t * L / r * 1.15
    for g in range(3):
        a = ph + g * TAU / 3; Q = C + N * (np.sin(a) * w * .72)[:, None] + B * (np.sin(a * 2) * w * .34)[:, None]; h.k.tube(Q, w * .62, lambda t_, a_, g=g: np.repeat((tone * (.72 + .16 * g) * (1 + .18 * np.cos(a_ * 3)))[:, None], 3, 1), (.46, .03, 0, FUR), bone or h.w, 5, raw=True, slot=slot)
    e = C[-1]; d = T_[-1]; h.k.loop(e + (np.cos(np.linspace(0, TAU, 11)[:-1])[:, None] * N[-1] + np.sin(np.linspace(0, TAU, 11)[:-1])[:, None] * B[-1]) * r * .48, r * .24, 0xd0a04a, GOLD, bone or h.w, 6)
    for i in range(5): h.lock([e, e + d * r * 1.5 + (N[-1] * math.cos(i * 1.26) + B[-1] * math.sin(i * 1.26)) * r * .45, e + d * r * 3.2 + N[-1] * math.cos(i * 1.26) * r * .3], r * .34, n=5, bone=bone)


@peca("cabelo-4")
def rabo(k):
    h = Hair(k, 5); h.cap(); tie = h.on(PI, .95, .030); gather(h, tie)
    d = unit(tie - h.c); k.ring(tie + d * .004, .020, .007, 0xd0a04a, GOLD, "head", ground(k.b, d), 18, 6)
    for i in range(24):
        a = i * 2.4; r = .017 * math.sqrt((i + .5) / 24); X = ground(k.b, d); o = X @ np.array([math.cos(a) * r, math.sin(a) * r, 0]); L = .28 + .10 * h.rng.random(); s = o * 2.4
        h.lock([tie + o * .6, tie + d * .050 + [0, .016, 0] + s, tie + d * .078 + [0, -.06, 0] + s * 1.3, tie + d * .058 + [0, -.06 - L * .5, 0] + s * 1.5, tie + d * .070 + [.008 * math.sin(i), -.06 - L, 0] + s * .5], .0125, n=13)
    for sd in (1, -1): p = h.on(sd * .55, .86, .010); h.lock([p, h.on(sd * .85, .9, .030), h.on(sd * 1.05, 1.35, .026), h.on(sd * 1.0, 1.85, .018)], .0085)


@peca("cabelo-5")
def moicano(k):
    h = Hair(k, 6); h.cap(.0045, .16, True)
    for i in range(34):
        t = i / 33; th = .72 - 2.65 * t; a, e = (0, th) if th > 0 else (PI, -th); s = (.115 + .035 * math.sin(t * PI)) * (1 - .35 * t)
        for x in (-1, 0, 1):
            p = h.on(a, e, .004) + [x * .010, 0, 0]; d = unit(unit(p - h.c) + [x * .10, .10, -.38]); h.lock([p, p + d * s * .4 + [x * .004, 0, 0], p + d * s * .8 + [0, .006, 0], p + d * s * (1.05 + .18 * h.rng.random()) + [0, .012, -.006]], .0125, n=6, flat=.55)


@peca("cabelo-6")
def trancas(k):
    """Nagô: nove fileiras rentes que viram tranças soltas com contas."""
    h = Hair(k, 7); h.cap(.0045, .20)
    for i in range(9):
        x = (i - 4) / 4; P = []
        for t in np.linspace(0, 1, 7):
            z = math.cos(t * PI * .98); lat = x * .92 * (.62 + .38 * math.sin(t * PI)); v = unit(np.array([lat, .30 + 1.05 * math.sin(t * PI) - .42 * t, z * .95])); a = math.atan2(v[0], v[2]); P.append(h.on(a, min(math.acos(v[1]), float(hairline(a)) * (1 if t < .5 else 1.05)), .009))
        o = unit((P[-1] - h.c) * [1, 0, 1]); L = .17 + .05 * (i % 2); braid(h, P + [P[-1] + o * .018 + [0, -.05, 0], P[-1] + o * .014 + [0, -L, 0]], .0115, tone=.75)
        for j in (.55, .8): q = P[-1] + o * .016 + [0, -L * j, 0]; k.ball(q, (.0135, .010, .0135), [0xd0a04a, 0x2c8a8a, 0xb03a2c][(i + int(j * 10)) % 3], LACQ, h.w, seg=8)


@peca("cabelo-7")
def coque(k):
    h = Hair(k, 8); h.cap(); tie = h.on(PI, .42, .022); gather(h, tie); d = unit(tie - h.c); c = tie + d * .030; X = ground(k.b, d)
    for g in range(9): a0 = g * TAU / 9; h.lock([c + X @ np.array([math.cos(a0 + q * 2.2) * r, math.sin(a0 + q * 2.2) * r, z]) for q, r, z in ((0, .020, -.030), (.35, .041, -.012), (.7, .040, .012), (1., .020, .028), (1.25, .002, .030))], .0165, n=11, flat=.55, bone="head")
    k.ball(c, .031, 0x606060, (.8, 0, 0, FUR), "head", seg=12, slot=S_HAIR); k.ring(tie + d * .006, .026, .0055, 0xb03a2c, SILK, "head", X, 22, 6)
    for sg in (1, -1): v = X @ unit(np.array([1., .32 * sg, .12])); k.tube([c - v * .075, c + v * .075], [.0022, .0036], 0xd0a04a, GOLD, "head", 6, 3); k.ball(c + v * .080, .0085, 0xd0404a, LACQ, "head", seg=8); k.chain([c + v * .078, c + v * .078 - [0, .036, 0]], .0035, 0xd0a04a, GOLD, "head", n=5, segs=4)
    for sd in (1, -1): p = h.on(sd * .62, .88, .010); h.lock([p, h.on(sd * .9, 1.0, .026), h.on(sd * 1.02, 1.5, .022), h.on(sd * .98, 1.95, .016)], .0065)


@peca("cabelo-8")
def desgrenhado(k):
    h = Hair(k, 9); h.cap(.011)
    for a, th, f in h.roots(8, 26):
        s = seg(a); g = lambda e: (h.rng.random() - .5) * e; L = .45 + .35 * h.rng.random(); front = abs(s) < .8
        P = [h.on(s, th, .006), h.on(s + g(.5), th + L * .35, .034 + .016 * h.rng.random()), h.on(s + g(.7), min(th + L * .8, 1.15 if front else 2.35), .034 + .016 * h.rng.random()), h.on(s + g(.8), min(th + L * 1.15, 1.32 if front else 2.6), .022 + .034 * h.rng.random())]; h.lock(P, .0155, n=8, flat=.5)


@peca("cabelo-9")
def de_lado(k):
    """Onda larga jogada para um lado, laterais aparadas."""
    h = Hair(k, 10); h.cap(.0055, .20, True)
    for j in range(4):
        for i in range(19):
            x = i / 18; z = .62 - 1.75 * x; a0, t0 = (-.62 + .1 * j, .62 + .20 * abs(z)) if z > 0 else (PI + .62 - .1 * j, .45 + .55 * abs(z)); p = h.on(a0, min(t0, float(hairline(a0)) * .95), .006 + .003 * j)
            u = 1.0 - .25 * j; mid = h.on(.0 if z > 0 else PI, max(.05, abs(z) * .85), .034 + .010 * j); e = h.on((.95 - .15 * j) if z > .15 else (1.65 if z > -.35 else 2.3), (.72 + .10 * h.rng.random()) * (1.15 if z < .15 else 1.) + .22 * u, .034 - .004 * j); tip = h.on((1.02 if z > .15 else 1.75 if z > -.35 else 2.4), 1.32 + .22 * h.rng.random() if z < .15 else 1.12, .024); h.lock([p, (p + mid) / 2 + unit(mid - h.c) * .010, mid, e, tip], .0150, n=11)


@peca("cabelo-10")
def cacheado(k):
    """Cachos em mola, volume redondo."""
    h = Hair(k, 11); h.cap(.012)
    for a, th, f in h.roots(7, 21, .05):
        s = seg(a); p = h.on(s, th, .006); n = unit(p - h.c); d = unit(n + [0, -.35 * f, 0]); X = ground(k.b, d); L = .050 + .022 * h.rng.random(); t = np.linspace(0, 1, 13); R = .0135 + .004 * h.rng.random(); q = h.rng.random() * 6; sg = 1 if h.rng.random() > .5 else -1
        C = p + d * (t * L)[:, None] + np.array([0, -1, 0]) * (t ** 2 * (.018 + .05 * max(0, f - .6)))[:, None]; h.lock(C + (X[:, 0] * np.cos(sg * t * 13 + q)[:, None] + X[:, 1] * np.sin(sg * t * 13 + q)[:, None]) * (R * np.sin(np.clip(t * 1.15 + .12, 0, 1) * PI) ** .5)[:, None], .0100, raw=True, flat=.8, segs=4)


@peca("cabelo-11")
def tranca_longa(k):
    h = Hair(k, 12); h.cap(); tie = h.on(PI, 1.75, .026); gather(h, tie); braid(h, [tie + [0, .012, .006], tie + [0, -.05, -.030], tie + [0, -.18, -.040], tie + [0, -.32, -.030], tie + [0, -.44, -.040]], .0265)
    k.ring(tie + [0, -.012, -.012], .025, .006, 0xd0a04a, GOLD, h.w, rot(PI / 2 - .4, 0, 0), 20, 6)
    for i in range(5): k.ball(tie + [.004 * (-1) ** i, -.08 - .065 * i, -.062], .0085, 0xd0a04a, GOLD, h.w, seg=7)
    for sd in (1, -1): p = h.on(sd * .55, .86, .010); h.lock([p, h.on(sd * .85, .95, .028), h.on(sd * 1.02, 1.5, .024), h.on(sd * .98, 2.05, .018), h.on(sd * .95, 2.4, .030)], .0075)


# ------------------------------------------------------------ crinas
def mane(kind, v):
    """v: 0 baixa, 1 média, 2 alta, 3 dupla."""
    def fn(k):
        h = Hair(k, 20 + v); size = [.62, 1., 1.5, 1.][v]; lanes = [-.34, .34] if v == 3 else [0.]
        if kind == "leaf":
            for a, th, f in h.roots(8, [15, 19, 21, 19][v], .05):
                p = h.on(a, th, .002); n = unit(p - h.c); L = .058 * size * (.8 + .5 * h.rng.random()); lift = [.35, .55, 1.1, .7][v]
                if v == 3: lift += .8 * (abs(abs(seg(a)) - PI / 2) < .7)
                d = unit(n * lift + unit(np.cross(np.cross(n, [0, -1, .001]), n)) * .8 + (h.rng.random(3) - .5) * .5); k.feather(p, p + d * L, L * .34, 0x8a8a8a, 0xe8e8e8, h.w, normal=n, curl=.16, n=6, surf=(.55, 0, 0, LEATHER), slot=S_HAIR, thick=.003); 
            for i in range(5): p = h.on(i * 1.3, .5 + .1 * i, .02 * size); [k.feather(p, p + unit(ground(k.b, p - h.c) @ np.array([math.cos(x), math.sin(x), .5])) * .020, .009, 0xf2d8e4, None, "head", normal=unit(p - h.c), n=4, surf=SILK, thick=.002) for x in np.linspace(0, TAU, 6)[:-1]]; k.ball(p, .006, 0xffd04a, EMBER, "head", seg=6)
        elif kind == "feather":
            for a, th, f in h.roots(7, 18, .10):
                p = h.on(a, th, .002); n = unit(p - h.c); L = .055 * (.8 + .4 * h.rng.random()); d = unit(n * .30 + unit(np.cross(np.cross(n, [0, -.4, -1]), n))); k.feather(p, p + d * L, L * .28, 0x9a9a9a, 0xd8d8d8, h.w, normal=n, curl=.1, n=5, slot=S_HAIR, thick=.003)
            for x in lanes:
                for i in range(13):
                    t = i / 12; th = .62 - 1.7 * t; a, e = (x, th) if th > 0 else (PI - x, -th); p = h.on(a if th > 0 else a, max(e, .12 if v == 3 else .02), .002); L = .15 * size * (.75 + .4 * math.sin(t * PI)); d = unit(unit(p - h.c) + [x * .4, .15, -.75]); k.feather(p, p + d * L, L * .13, 0xc8c8c8, 0x4a4a4a if i % 2 else 0xffffff, "head", normal=(1, 0, .1), curl=.12 * (-1) ** i, n=8, slot=S_HAIR, split=.15, thick=.003)
        elif kind == "fin":
            h.cap(.007, .34, True)
            for x in ([0.] if v < 3 else [-.5, .5]):
                T_ = np.linspace(.66, -2.0, 22); B = np.array([h.on(x if t > 0 else PI - x, max(abs(t), .30 if v == 3 else .01), .0) for t in T_]); N_ = unit(B - h.c); H_ = .115 * size * np.interp(np.linspace(0, 1, 22), [0, .12, .45, .8, 1], [.15, .8, 1, .7, .1])
                def f(u, w_, B=B, N_=N_, H_=H_): i = np.clip(u * 21, 0, 20.999); j = i.astype(int); q = (i - j)[..., None]; b_ = B[j] * (1 - q) + B[j + 1] * q; n_ = N_[j] * (1 - q) + N_[j + 1] * q; hh = H_[j] * (1 - q[..., 0]) + H_[j + 1] * q[..., 0]; return b_ + (n_ + np.array([0, 0, -.45]) * w_[..., None]) * (hh * w_ * (1 - .20 * w_ * np.abs(np.sin(u * PI * 9))))[..., None]
                k.cloth(f, 46, 6, 0xc0c0c0, h.w, (.3, .05, .06, 0), .004, None, 0, S_HAIR, paint=lambda u, w_, c: np.repeat((.30 + .75 * w_)[:, None], 3, 1))
                for i in range(10): u = np.array(i / 9.); k.tube([f(u, np.array(q)) for q in (0, .4, .8, 1.10)], [.0065, .005, .003, .0008], 0xe0e0e0, (.3, .1, 0, 0), h.w, 5, 9, slot=S_HAIR)
            for sd in (1, -1):
                for i in range(3): p = h.on(sd * (2.1 + .28 * i), 1.5 + .16 * i, -.002); k.horn([p, p + [sd * .022, .006, -.018], p + [sd * .030, .012, -.050 * size]], .007, 0xb0b0b0, None, "head", SCALE, rings=0, n=8, segs=6, slot=S_HAIR)
        else:
            for x in ([-.32, 0, .32] if v < 3 else [-.62, -.30, .30, .62]):
                for i in range(9):
                    t = i / 8; th = .60 - 2.45 * t; a, e = (x, max(th, abs(x) * .9)) if th > 0 else (PI - x, max(-th, abs(x) * .9)); p = h.on(a, e, -.004); n = unit(p - h.c); L = .085 * size * (.70 + .5 * math.sin(t * PI)) * (1 if abs(x) < .1 or v == 3 else .62); k.horn([p, p + n * L * .5 + [0, .1 * L, -.12 * L], p + n * L * .8 + [0, 0, -.65 * L]], L * .20, 0xb8b8b8, 0x303030, h.w, BONE, rings=4, n=11, segs=7, depth=.09, slot=S_HAIR)
    return fn


for _k in ("leaf", "feather", "fin", "spikes"):
    for _v in range(4): PIECES["crina-%s-%d" % (_k, _v)] = (MODEL, mane(_k, _v))


# ------------------------------------------------------------ barbas
def beard(v):
    def fn(k):
        h = Hair(k, 40 + v); on = h.on; chin = on(0., 2.42, .0)
        def drop(a, th, L, w, wave=0.):
            p = on(a, th, .001); q = on(a, min(th + .15, 2.6), .016); o = unit((q - h.c) * [1, 0, 1]); h.lock([p, q, q + [-a * .010 + wave, -L * .5, o[2] * .010], q + [-a * .028 - wave, -L, o[2] * .004]], w, n=8, bone="head")
        def stache(L, w):
            for sd in (1, -1):
                for j in range(6): p = on(sd * (.03 + .035 * j), 1.80 + .012 * j, .004); h.lock([p, on(sd * (.16 + .03 * j), 1.86, .013), on(sd * (.33 + .02 * j), 1.98 + .02 * j, .013), on(sd * (.36 + .03 * j), 1.98 + L + .02 * j, .015)], w, n=8, bone="head")
        if v == 1:
            for i in range(16): drop((i % 8 - 3.5) * .062, 2.14 + .10 * (i // 8), .045 + .02 * h.rng.random(), .0085)
            stache(.12, .0048)
        elif v == 5:
            for sd in (1, -1):
                for j in range(8): p = on(sd * (.02 + .03 * j), 1.79 + .010 * j, .004); q = on(sd * .42, 1.97, .016); h.lock([p, on(sd * .20, 1.86 + .008 * j, .017), q + [0, .003 * j - .010, 0], q + [sd * .034, -.006 + .002 * j, -.004], q + [sd * .050, .022, -.002], q + [sd * .036, .032, 0]], .0070, n=13, bone="head")
        else:
            L = {2: .060, 3: .215, 4: .070}[v]
            for r in range(4):
                n = 17
                for i in range(n):
                    a = (i / (n - 1) - .5) * 2 * 1.18; e = abs(a) / 1.18; th = 1.62 + (.62 - .10 * r) * (1 - e ** 2.2) + .14 * r * (1 - e); fall = L * (1 - .72 * e ** 1.4) * (.80 + .35 * h.rng.random()) + .012
                    if abs(a) < .30 and th < 2.10: th = 2.10 + .05 * r
                    drop(a, th, fall, .0125, .006 * math.sin(i * 3 + r))
            stache(.20, .0062)
            if v == 4:
                for x in (-1, 0, 1): p = on(x * .30, 2.38, .014); braid(h, [p + [0, .012, 0], p + [x * .010, -.05, .010], p + [x * .016, -.12, .006], p + [x * .012, -.185 - .03 * (x == 0), 0]], .0150, bone="head"); k.ring(p + [x * .010, -.055, .009], .0145, .0045, 0xd0a04a, GOLD, "head", rot(PI / 2, 0, 0), 14, 5)
    return fn


for _v in range(1, 6): PIECES["barba-%d" % _v] = (MODEL, beard(_v))


@peca("diadema")
def diadema(k):
    H = k.b.skull(False); GO = 0xd8a840; a = np.linspace(0, TAU, 65)[:-1]; th = 1.02 - .20 * np.cos(a) + .06 * np.cos(2 * a)
    for d, r in ((0, .0062), (.075, .0038)): k.loop(H(a, th + d, .026), r, GO, GOLD, "head", 7)
    for i in range(28): x = i / 28 * TAU; t0 = 1.02 - .20 * math.cos(x) + .06 * math.cos(2 * x); k.tube([H(x - .055, t0, .026), H(x, t0 + .038, .030), H(x + .055, t0 + .075, .026)], .0024, GO, GOLD, "head", 4, 5); k.tube([H(x + .055, t0, .026), H(x, t0 + .038, .030), H(x - .055, t0 + .075, .026)], .0024, GO, GOLD, "head", 4, 5)
    f = lambda u, v, o=0.: H(np.asarray(u) / .10, .86 - np.asarray(v) / .10, .027 + o); 
    for q in (1, -1): k.filigree(f, [[(q * .010, .012), (q * .028, .034), (q * .046, .022), (q * .036, .010), (q * .026, .018)], [(q * .004, .030), (q * .014, .056), (0, .078)]], GO, .0036, GOLD, "head", .002, n=18, segs=6)
    p = f(0., .022, .003); R = ground(k.b, p - H(0., .86, -.1)); k.gem(p, .0125, .010, 0xc4c4c4, "head", R, n=8, oval=1.4, setting=GO, slot=S_HUE)
    for x in (-.62, -.34, .34, .62): p = H(x, 1.02 - .20 * math.cos(x) + .06 * math.cos(2 * x) + .038, .029); k.gem(p, .0072, .006, 0xc4c4c4, "head", ground(k.b, p - H(x, 1., -.1)), n=6, setting=GO, slot=S_HUE)


# ------------------------------------------------------------ capas
def clasp(k, T, x, s=1.):
    p = T(x, .372, .020); R = ground(k.b, p * [1, 0, 1]); k.extrude(star(8, .024 * s, .017 * s), p, .007, 0xc4c4c4, GOLD, "spine", R, bev=.15, slot=S_TRIM); k.gem(p + R[:, 2] * .006, .011 * s, .008, 0xc4c4c4, "spine", R, n=8, slot=S_HUE)
    return p


def cloak(v):
    def fn(k):
        b = k.b; T = b.torso(); w = cape_bones(b); G = 0xc0c0c0; TR = 0xc4c4c4
        if v == 4:   # cachecol: duas voltas e duas pontas longas
            for g in range(2):
                a = np.linspace(0, TAU, 49)[:-1]; P = T(a, .425 - .030 * g + .012 * np.sin(a * 2 + g), 0.); P = P * [.62 + .10 * g, 1, .70 + .10 * g] + [0, .012, 0]; k.loop(P, .030, G, WOOL, "spine", 9, slot=S_MAIN, ridges=lambda t, a: 1 + .13 * np.sin(a * 3 + t * 40), flat=.9)
            for i, (x, L) in enumerate(((-.035, .62), (.040, .50))):
                f = lambda u, q, x=x, L=L, i=i: np.stack([x + (u - .5) * (.075 + .030 * q) + .018 * np.sin(q * 6 + i), b.rest["cape0"][1] + .045 - q * L, -.105 - .045 * np.sin(np.minimum(q * 6, PI / 2)) - .03 * q + .010 * np.sin(u * 9 + q * 7)], -1); k.cloth(f, 9, 22, G, w, WOOL, .006, None, 0, S_MAIN)
                at = over(f, 1); at = at if at(.5, .5, .1)[2] < at(.5, .5, 0.)[2] else over(f, -1)
                for q in (.70, .76, .88): k.filigree(at, [[(.02, q), (.98, q)]], TR, .0050, SILK, w, .002, n=12, segs=5, taper=False, slot=S_TRIM)
                for j in range(9): p = f(np.array((j + .5) / 9), np.array(1.)); k.tube([p + [0, .004, 0], p - [0, .045, .004]], [.0042, .0052], G, WOOL, w, 5, 3, slot=S_SECOND)
            return
        L, w0, w1 = {1: (.98, .165, .29), 2: (.66, .165, .24), 3: (.92, .165, .27)}[v]
        bk = back(b, w0, w1, L, .020, 10.5, -.128, .045, .040, .5 * v, 1. if v != 2 else 0.)
        if v == 2:   # meia capa: só o lado esquerdo, por cima do ombro
            f0 = bk; J = b.rest["shoulderL"]; bk = lambda u, q: np.where((u < .72)[..., None], f0(.42 + u / .72 * .58, q), f0(np.ones_like(u), q) + np.stack([.055 * np.sin((u - .72) / .28 * PI / 2) + 0 * q, 0 * q, .21 * ((u - .72) / .28)], -1))
        nu, nv = (49, 30); k.cloth(bk, nu, nv, G, w, WOOL, .007, None, 0, S_MAIN, tatter=.34 if v == 3 else 0., paint=lambda u, q, c: c * (1.12 - .38 * q)[:, None])
        at = over(bk, 1); at = at if at(.4, .5, .1)[2] < at(.4, .5, 0.)[2] else over(bk, -1)
        if v == 3:
            for i in range(9): u = .06 + .11 * i; q = .25 + .5 * noise(i * 3.3); k.filigree(at, [[(u, q), (u + .02, q + .05), (u - .01, q + .11)]] + [[(u - .025, q + .02 * j), (u + .03, q + .02 * j + .012)] for j in range(1, 5)], 0x707070, .0026, WOOL, w, .002, n=6, segs=4, slot=S_SECOND)
            for i in range(26): a = PI + (i - 12.5) * .16; p = T(a, .39, .004); d = unit(p * [1, 0, 1]); k.feather(p, p + d * .055 + [0, -.02 + .05 * noise(i), 0], .021, 0x8a8a8a, 0xd0d0d0, "spine", normal=(0, 1, .2), n=5, surf=PELT, slot=S_SECOND, thick=.005)
        else:
            x = np.linspace(.012, .988, 40)
            for q0, r in ((.985, .0085), (.945, .0040)): k.tube(at(x, np.full(40, q0), .002), r, TR, GOLD, w, 6, raw=True, slot=S_TRIM)
            for u0 in (.012, .988): t = np.linspace(.03, .985, 26); k.tube(at(np.full(26, u0), t, .002), .0065, TR, GOLD, w, 5, raw=True, slot=S_TRIM)
            n = 7 if v == 1 else 5
            for i in range(n): u = (i + .5) / n; s = .055; k.filigree(at, [[(u, .92), (u, .74)]] + [[(u, .90 - .05 * j), (u + e * s * (1 - .2 * j), .87 - .05 * j), (u + e * s * .8 * (1 - .2 * j), .825 - .05 * j), (u + e * s * .35, .845 - .05 * j)] for j in range(3) for e in (1, -1)], TR, .0036, GOLD, w, .003, n=11, segs=5, slot=S_TRIM)
            if v == 1:   # sol de bordado no meio das costas e gola alta
                k.filigree(at, [[(.5 + math.cos(a) * .13, .42 + math.sin(a) * .055) for a in np.linspace(0, TAU, 20)]] + [[(.5 + math.cos(a) * .16, .42 + math.sin(a) * .068), (.5 + math.cos(a + .1) * .22, .42 + math.sin(a + .1) * .094), (.5 + math.cos(a) * (.31 if i % 2 else .26), .42 + math.sin(a) * (.13 if i % 2 else .11))] for i, a in enumerate(np.linspace(0, TAU, 17)[:-1])], TR, .0048, GOLD, w, .003, n=26, segs=5, slot=S_TRIM)
                k.gem(at(.5, .42, .004), .020, .013, TR, w, YBACK, n=8, slot=S_HUE)
            def col(u, q): a = PI + (u - .5) * 3.3; return np.stack([np.sin(a) * (.100 + .030 * q), b.hip + .425 + q * (.075 if v == 1 else .040) * (1 - .4 * (abs(u - .5) * 2) ** 2), np.cos(a) * (.090 + .032 * q) - .010], -1)
            k.cloth(col, 31, 5, G, "spine", WOOL, .008, None, 0, S_SECOND); k.tube(col(np.linspace(0, 1, 31), np.ones(31)), .0055, TR, GOLD, "spine", 6, raw=True, slot=S_TRIM)
        xs = (.62, -.62) if v != 2 else (.62,)
        P = [clasp(k, T, x) for x in xs]
        for x in xs: k.tube([T(x, .372, .014), np.array([np.sign(x) * .120, b.hip + .440, .02]), at(1. if x > 0 else 0., .02, 0.) if v != 2 else np.array([.150, b.hip + .43, -.05])], .010, G, WOOL, "spine", 7, 14, flat=.6, slot=S_SECOND)
        if len(P) == 2: k.chain([P[0], (P[0] + P[1]) / 2 + [0, -.035, .030], P[1]], .008, TR, GOLD, "spine", n=16, segs=5)
        else: q = T(-.75, .10, .016); k.tube([P[0], T(.0, .27, .018), q, T(-2.2, .10, .016)], .010, G, HIDE, "body", 6, 22, flat=.4, slot=S_SECOND)
    return fn


YBACK = rot(0, PI, 0)
for _v in range(1, 5): PIECES["capa-%d" % _v] = (MODEL, cloak(_v))
