"""Anatomia das 20 raças: o que cresce no corpo e atravessa qualquer roupa. Nasce no doador da raça e é ajustada ao corpo."""
import json
from classes_b import ground
from classes_c import crystal, lathe, cog, CIRC, YB, arc
from forja import *

PIECES = {}
G, G2, GD = 0xc4c4c4, 0x8a8a8a, 0x5a5a5a     # cinzas das partes que recebem a cor de pele ou cabelo


def raca(base):
    def deco(fn):
        PIECES["raca-" + fn.__name__] = (base, fn)
        return fn
    return deco


# Raio mediano dos trinta corpos: (altura no membro, raio).
UPPER = ([.1, .35, .6, .85], [.080, .074, .065, .052])
FORE = ([.1, .35, .6, .85], [.057, .057, .048, .041])
CALF = ([0, .25, .7, 1], [.062, .068, .056, .050])


class Limbs:
    """Pontos do lado esquerdo; as peças saem espelhadas."""
    def __init__(self, k):
        b = self.b = k.b; self.r = b.rest
        q = b.d["bulk"] ** .5
        self.fore = self.cone(b.rest["elbowL"], b.rest["wristL"], FORE, q); self.up = self.cone(b.rest["shoulderL"], b.rest["elbowL"], UPPER, q); self.calf = self.cone(b.rest["shinL"], b.rest["ankleL"], CALF); self.T = b.torso()

    @staticmethod
    def cone(A, B, R, q=1.):
        """Membro médio do elenco: manga boca de sino e barra de manto não contam como corpo."""
        def f(a, v, off=0.):
            a, v = np.broadcast_arrays(np.asarray(a, float), np.asarray(v, float)); r = np.interp(v, *R) * q + off
            return A + (B - A) * v[..., None] + np.stack([np.sin(a) * r, 0 * r, np.cos(a) * r], -1)
        return f

    def out(self, f, a, v):
        """Ponto na pele e a normal para fora."""
        p, q = f(np.array([a]), np.array([v]), 0.)[0], f(np.array([a]), np.array([v]), .05)[0]
        return p, unit(q - p)

    def spine(self, y):
        p = self.T(PI, y, 0.); return p, np.array([0, 0, -1.])


def fin(k, base, tip, col, ray, bone, slot=S_SKIN, n=6, surf=(.3, .05, .05, 0), mirror=True):
    """Barbatana entre duas curvas, com raios."""
    base, tip = spline(np.asarray(base, float), 24), spline(np.asarray(tip, float), 24)
    def f(u, v):
        i = np.clip((u * 23), 0, 22.999); j = i.astype(int); w = (i - j)[..., None]; A = base[j] * (1 - w) + base[j + 1] * w; B = tip[j] * (1 - w) + tip[j + 1] * w
        return A + (B - A) * (v * (1 - .16 * np.abs(np.sin(u * PI * n)) * v))[..., None]
    k.cloth(f, n * 4 + 1, 5, col, bone, surf, .003, None, 0, slot, mirror, paint=lambda u, v, c: c * (.55 + .8 * v)[:, None])
    for i in range(n + 1):
        u = np.array(i / n); k.tube([f(u, np.array(x)) for x in (0, .5, 1., 1.06)], [.005, .004, .0025, .0008], ray, (.3, .1, 0, 0), bone, 5, 8, mirror=mirror, slot=slot)


def spikes(k, L, f, a, vs, size, bone, col=0xd8ccb0, tip=0x4a3e30, bend=(0, .5, 0), r=.24, mirror=True, slot=0, surf=BONE):
    for i, v in enumerate(vs):
        p, n = L.out(f, a, v); s = size[i] if np.ndim(size) else size
        k.horn([p - n * .012, p + n * s * .5 + np.array(bend) * s * .15, p + n * s * .85 + np.array(bend) * s * .75], s * r, col, tip, bone, surf, rings=3, segs=7, n=9, mirror=mirror, slot=slot)


def band(k, f, v, r, col, surf, bone, off=.004, flat=.6, mirror=True, segs=7, ridges=None):
    k.loop(f(np.linspace(0, TAU, 25)[:-1], np.full(24, v), off), r, col, surf, bone, segs, mirror, flat=flat, ridges=ridges)


def tail(b):
    return spline([b.rest["tail%d" % i] for i in range(4)] + [b.rest["tail3"] + (b.rest["tail3"] - b.rest["tail2"]) * 1.4], 40)


def tail_w(b):
    J = np.array([b.rest["tail%d" % i] for i in range(4)])
    def w(V):
        t = np.clip((J[0][2] - V[:, 2]) / max(.05, J[0][2] - J[3][2]) * 3, 0, 3); return [("tail%d" % i, np.clip(1 - np.abs(t - i), 0, 1)) for i in range(4)]
    return w


@raca("samurai")
def humano(k):
    """Peregrino: fitas de promessa, contas e patuás de cada cidade por onde passou."""
    L = Limbs(k); b = k.b; COL = [0xa83a2c, 0x2c6a8a, 0xd8a23a, 0xd8d0bc]
    for i in range(4): band(k, L.up, .60 + .055 * i, .0065, COL[i], SILK, "shoulderL", .010, .8, mirror=False, ridges=lambda t, a: 1 + .18 * np.sin(t * 160 + a))
    for i in range(4):
        p, n = L.out(L.up, 1.9 + .12 * i, .66); k.cloth(lambda u, v, p=p, n=n, i=i: p + n * .012 + np.stack([(u - .5) * .014 + v * .02 + .010 * np.sin(v * 7 + i), -v * (.17 + .03 * i), (i - 1.5) * .012 - .05 * v + .016 * np.sin(v * 6 + i * 2)], -1), 3, 12, COL[i], lambda V: [("shoulderL", 1.)], SILK, .002, None)
    for v, c in ((.80, 0x8a4a2a), (.88, 0x2c6a8a)):
        for i in range(14): p, n = L.out(L.fore, i / 14 * TAU, v); k.ball(p + n * .005, .0085, c if i % 3 else 0xd8b060, LACQ, "elbowL", seg=6, mirror=True)
    p, n = L.out(L.T, .30, .16); k.chain([L.T(.42, .33, .016), L.T(.33, .24, .022), p + n * .018], .0045, 0xc89a40, GOLD, "body", n=9, segs=4); k.extrude(star(8, .024, .011), p + n * .018, .005, 0xd8a840, GOLD, "body", ground(b, n)); k.gem(p + n * .024, .009, .007, 0x6ad0ff, "body", ground(b, n), n=8)


@raca("arqueiro")
def elfo(k):
    """Primogênito da clareira: veios de seiva luminosa, folhas de prata e brincos longos."""
    L = Limbs(k); SV = 0xc8d4d0
    for f, bn, s in ((L.fore, "elbowL", 1), (L.up, "shoulderL", -1)):
        t = np.linspace(0, 1, 34); k.tube(f(1.2 + s * t * 5.2, .10 + .80 * t, .003), .0042, SV, STEEL, bn, 5, raw=True, mirror=True)
        for i in range(7):
            x = .08 + i * .13; p, n = L.out(f, 1.2 + s * x * 5.2, .10 + .80 * x); d = unit(np.cross(n, [0, 1, 0]) * s + [0, .8 * (-1) ** i, 0]); k.feather(p + n * .004, p + n * .012 + d * .038, .011, 0xdce8e4, 0x9ab8b0, bn, normal=n, surf=STEEL, n=5, mirror=True, thick=.002); k.ball(p + n * .008, .0045, 0x9affc0, GLOW, bn, seg=5, mirror=True)
    for v in (.12, .92): band(k, L.fore, v, .006, SV, STEEL, "elbowL", mirror=True)
    H = k.b.skull(False)
    p = H(PI / 2, 1.62, .012); k.chain([p, p + [.006, -.050, 0]], .004, SV, STEEL, "head", n=6, segs=4, mirror=True); k.feather(p + [.006, -.045, 0], p + [.012, -.100, 0], .010, 0xdce8e4, 0x8ad8a8, "head", normal=(1, 0, 0), surf=STEEL, n=6, mirror=True, thick=.002)
    for i in range(5): p, n = L.out(L.calf, PI + .3 * (i - 2), .16 + .04 * abs(i - 2)); k.feather(p, p + n * .040 + [0, .085 - .012 * abs(i - 2), 0], .015, 0xdce8e4, 0x8ab0a0, "shinL", normal=n, surf=STEEL, n=6, mirror=True, thick=.003)


@raca("paladino")
def anao(k):
    """Filho da bigorna: anéis de clã trançados em bronze e runas de forja ainda quentes."""
    L = Limbs(k); BZ = 0xb07a34
    band(k, L.fore, .30, .008, BZ, GOLD, "elbowL", .008); band(k, L.fore, .86, .008, BZ, GOLD, "elbowL", .008)
    a = np.linspace(0, TAU, 49)[:-1]
    for ph in (0, TAU / 3, 2 * TAU / 3): k.loop(L.fore(a, .58 + .16 * np.sin(a * 4 + ph), .010 + .005 * np.cos(a * 8 + ph * 2)), .0065, BZ if ph else 0xd0a050, GOLD, "elbowL", 6, True)
    for i in range(6): p, n = L.out(L.fore, i / 6 * TAU, .58); k.gem(p + n * .010, .0085, .006, 0xff9a3a, "elbowL", ground(k.b, n), n=4, mirror=True, claw=False)
    for v in (.70, .82): band(k, L.up, v, .010, BZ, GOLD, "shoulderL", .008, ridges=lambda t, a: 1 + .20 * np.sin(t * 190 + a))
    for i, (x, h) in enumerate(((.14, .10), (.30, .075))):   # martelinhos de clã no cinto
        p = L.T(x * 4, .0, .030); k.chain([p, p - [0, h * .5, 0]], .0055, BZ, GOLD, "body", n=5, segs=4, mirror=True); k.tube([p - [0, h * .5, 0], p - [0, h * 1.1, 0]], .005, 0x5a3420, WOOD, "body", 6, 2, mirror=True); k.tube([p - [.020, h * 1.1, 0], p - [-.020, h * 1.1, 0]], .012, BZ, GOLD, "body", 4, 2, mirror=True)
    spikes(k, L, L.fore, PI, [.02], .045, "elbowL", 0xb07a34, 0xe8c070, (0, .2, 0), .42, surf=GOLD)


@raca("berserker")
def orc(k):
    """Sangue de guerra: espinhos de osso nos cotovelos, presas a mais e troféus de batalha."""
    L = Limbs(k)
    spikes(k, L, L.fore, PI, [-.02, .16, .32], [.115, .080, .055], "elbowL"); spikes(k, L, L.up, PI * .62, [.35, .52, .68], [.050, .060, .045], "shoulderL")
    for i in range(5): p, n = L.spine(.06 + .055 * i); k.horn([p - n * .01, p + n * .035 + [0, .012, 0], p + n * .062 + [0, .034, 0]], .018, 0xd8ccb0, 0x4a3e30, "body", rings=2, segs=7, n=8)
    H = k.b.skull(False)
    for a0, s in ((.24, 1.), (.40, .7)): p = H(a0, 1.98, -.010); d = H(a0, 1.98, .04) - p; k.horn([p, p + d * .5 + [0, .012 * s, 0], p + d * .55 + [.004, .045 * s, 0]], .0085 * s, 0xeadfc0, 0xb89a68, "head", rings=0, n=9, segs=8, mirror=True)
    k.ring(H(.24, 1.98, .010) + [.001, .004, 0], .010, .0032, 0xc89040, GOLD, "head", rot(PI / 2, 0, 0), 14, 5)
    band(k, L.fore, .80, .013, 0x5a3420, HIDE, "elbowL", .004, .4)
    for i in range(7): p, n = L.out(L.fore, i / 7 * TAU, .80); k.horn([p + n * .006, p + n * .030 + [0, -.006, 0]], .008, 0x9a9aa0, None, "elbowL", STEEL, rings=0, segs=6, n=5, mirror=True)
    spikes(k, L, L.calf, PI, [.12, .30], [.060, .045], "shinL")


@raca("lanceiro")
def draconato(k):
    """Linhagem do fogo: crista de espinhos da nuca à ponta da cauda, barbelas e garras de couraça."""
    L = Limbs(k); b = k.b; P = tail(b); w = tail_w(b)
    for i in range(9): j = 3 + i * 4; s = .070 - .0045 * i; q = P[j] + [0, .052 - .0045 * i, 0]; k.horn([q - [0, .012, 0], q + [0, s * .6, -s * .25], q + [0, s, -s * .75]], s * .30, G, 0x3a3a3a, w, SCALE, rings=3, n=10, segs=7, flat=1.6, slot=S_SKIN)
    e = P[-1]; k.extrude([(0, -.03), (.045, .02), (.075, .085), (.022, .062), (0, .125), (-.022, .062), (-.075, .085), (-.045, .02)], P[-4], .012, G2, SCALE, "tail3", ground(b, [0, .9, .25]) @ rot(0, 0, PI), bev=.3, slot=S_SKIN)
    for i in range(6): p, n = L.spine(.03 + .052 * i); s = .060 + .006 * i; k.horn([p - n * .01, p + n * s * .6 + [0, .012, 0], p + n * s + [0, -s * .35, 0]], s * .32, G, 0x3a3a3a, "body", SCALE, rings=2, n=9, segs=7, slot=S_SKIN)
    B = [L.out(L.fore, PI, v)[0] for v in (.02, .28, .56)]; n = np.array([0, 0, -1.]); fin(k, B, [B[0] + n * .095 + [0, .070, 0], B[1] + n * .065 + [0, .03, 0], B[2] + n * .020], G, G2, "elbowL", n=4)
    spikes(k, L, L.fore, PI * .62, [.30, .48, .66], .040, "elbowL", G, 0x3a3a3a, (0, .8, 0), .34, slot=S_SKIN, surf=SCALE); spikes(k, L, L.calf, PI, [.10, .26, .42], [.075, .06, .045], "shinL", G, 0x3a3a3a, (0, .7, 0), .30, slot=S_SKIN, surf=SCALE)


@raca("ninja")
def sombrio(k):
    """Cria da penumbra: estilhaços de noite presos à carne e fumaça que escapa dos braços."""
    L = Limbs(k); VO, GL = 0x1a1426, 0xb06aff
    for i in range(9): a = PI + .55 * math.sin(i * 2.3); v = .02 + .085 * i; p, n = L.out(L.fore, a, v); crystal(k, p - n * .006, n + [0, .55, 0], .080 - .006 * i, .012, VO, GL, "elbowL", (.12, .2, .15, 0), 5, i)
    for i in range(9): a = PI - .55 * math.sin(i * 2.3); v = .02 + .085 * i; p, n = L.out(b_r(k), a, v); crystal(k, p - n * .006, n + [0, .55, 0], .060 - .004 * i, .010, VO, GL, "elbowR", (.12, .2, .15, 0), 5, i)
    for g in range(3):
        a0 = PI + (g - 1) * .8; p, n = L.out(L.up, a0, .55 + .12 * g); P = [p, p + n * .055 + [0, .045, 0], p + n * .050 + [.02 * (g - 1), .11, .0], p + n * .095 + [0, .175, .01], p + n * .080 + [0, .235, 0]]; k.tube(P, [.012, .017, .013, .008, .0008], lambda t, a: srgb(0x1a1426) * (1 - t[:, None]) + srgb(0x6a3aa8) * t[:, None], (.8, 0, .25, 0), "shoulderL", 6, 18, mirror=True)
    k.filigree(L.fore, [[(a0, .18), (a0 + .35, .34), (a0 - .1, .5), (a0 + .3, .72)] for a0 in (.4, 1.7, 5.0)], GL, .0030, GLOW, "elbowL", .003, True, n=12, segs=4)
    for i in range(4): p, n = L.out(L.calf, PI + .5 * math.sin(i * 2.), .10 + .13 * i); crystal(k, p - n * .004, n + [0, .6, 0], .060, .010, VO, GL, "shinL", (.12, .2, .15, 0), 5, i)


def b_r(k):
    return Limbs.cone(k.b.rest["elbowR"], k.b.rest["wristR"], FORE, k.b.d["bulk"] ** .5)


@raca("guerreiro")
def acolito(k):
    """Tocado pela luz: auréola partida sobre a cabeça, plumas nos punhos e orações acesas na pele."""
    L = Limbs(k); GO = 0xe8c05a; c = k.b.rest["head"] + [0, .105 * k.b.d["headR"] + .185, -.03]; R = rot(PI / 2 - .25, 0, 0)
    for i in range(4): a = np.linspace(i / 4 * TAU + .16, (i + 1) / 4 * TAU - .16, 12); k.tube(c + np.stack([np.cos(a) * .092, np.sin(a) * .092, 0 * a], 1) @ R.T, .0075, 0xffe08a, GLOW, "head", 6, raw=True, flat=1.6); q = c + R @ np.array([math.cos(i / 4 * TAU) * .092, math.sin(i / 4 * TAU) * .092, 0]); k.gem(q, .010, .012, 0xfff2c0, "head", R, n=4, claw=False, setting=GO)
    for i in range(9): a = i / 9 * TAU; p, n = L.out(L.fore, a, .84); k.feather(p, p + n * .035 + [0, .095, 0], .017, 0xf4eee0, 0xe8c878, "elbowL", normal=n, n=6, mirror=True, thick=.002)
    band(k, L.fore, .85, .008, GO, GOLD, "elbowL", .006)
    # Asas de luz: três ordens de penas sobre um arco dourado.
    J = k.b.rest["wingL"]; A = spline([J + [0, 0, -.03], J + [.07, .10, -.07], J + [.17, .17, -.09], J + [.27, .13, -.08], J + [.33, .03, -.07]], 24); k.tube(A, np.linspace(.015, .006, 24), GO, GOLD, "wingL", 8, raw=True, mirror=True)
    for row in range(3):
        n = [15, 13, 10][row]
        for i in range(n):
            t = i / (n - 1); p = A[int(2 + t * 21)] + [0, 0, .010 * row - .006]; d = unit([.10 + .85 * t ** 1.4, -1 + .55 * t ** 2, -.10]); s = [.40, .25, .13][row] * (.62 + .55 * math.sin(.35 + t * 2.2)); k.feather(p, p + d * s, s * [.075, .10, .15][row], [0xf6ecd2, 0xfff6e2, 0xffffff][row], [0xe8b860, 0xf4d89a, 0xfff0c8][row], "wingL", normal=(.15, 0, -1), curl=.05, n=7, surf=(.6, 0, .14, FUR), mirror=True, thick=.003, split=.10)
    k.filigree(L.up, [[(a0, .45), (a0, .75)] for a0 in np.linspace(0, TAU, 9)[:-1]] + [[(a0 - .16, .60), (a0 + .16, .60)] for a0 in np.linspace(0, TAU, 9)[:-1]], 0xffe08a, .0026, GLOW, "shoulderL", .003, True, n=4, segs=4)
    for i in range(5): p, n = L.out(L.calf, PI + (i - 2) * .35, .20); k.feather(p, p + n * .040 + [0, .09 - .012 * abs(i - 2), 0], .016, 0xf4eee0, 0xe8c878, "shinL", normal=n, n=6, mirror=True, thick=.002)


@raca("xama")
def pantano(k):
    """Senhor do lodo: crista dorsal, barbatanas, cracas, lodo escorrido e cogumelos do brejo."""
    L = Limbs(k); rng = np.random.default_rng(4)
    q = [L.spine(y)[0] for y in (.0, .10, .20, .28)]; n = np.array([0, 0, -1.]); fin(k, q, [q[0] + n * .030, q[1] + n * .085 + [0, .02, 0], q[2] + n * .095 + [0, .04, 0], q[3] + n * .050 + [0, .05, 0]], G, G2, "body", n=6, mirror=False)
    B = [L.out(L.fore, PI, v)[0] for v in (.0, .35, .72)]; fin(k, B, [B[0] + n * .085 + [0, .05, 0], B[1] + n * .075, B[2] + n * .018], G, G2, "elbowL", n=5)
    B = [L.out(L.calf, PI, v)[0] for v in (.08, .35, .65)]; fin(k, B, [B[0] + n * .065 + [0, .035, 0], B[1] + n * .055, B[2] + n * .012], G, G2, "shinL", n=4)
    for i in range(9): p, n2 = L.out(L.up, rng.random() * 3 + .6, .35 + .5 * rng.random()); s = .012 + .008 * rng.random(); lathe(k, [(s * .9, s * .35), (s * 1.0, s * .5), (0, s)], p, 0xb8b09a, ROCK, "shoulderL", ground(k.b, n2) @ rot(PI / 2, 0, 0), 9, flute=.10, nf=5)
    for i in range(3): p, n2 = L.out(L.up, 1.2 + i * .5, .30 + .1 * i); d = unit(n2 + [0, 1.1, 0]); X = unit(np.cross(d, [0, 0, 1])); R = np.stack([X, d, np.cross(X, d)], 1); s = .030 - .005 * i; k.tube([p, p + d * s * 1.6], [s * .3, s * .2], 0xc8d0a0, FLESH, "shoulderL", 7, 3); lathe(k, [(s * .55, s * .1), (s * .4, s * .7), (0, s), (.002, s * .3)], p + d * s * 1.6, 0x9aff8a if i == 1 else 0x7a9a3a, (.4, 0, .35, 0), "shoulderL", R, 12)
    for i in range(8): a = i / 8 * TAU; p, n2 = L.out(L.fore, a, .70); k.tube([p + n2 * .003, p + n2 * .010 - [0, .03, 0], p + n2 * .006 - [0, .055 + .03 * noise(i), 0]], [.010, .007, .001], 0x4a6a2a, (.25, 0, 0, 0), "elbowL", 6, 8, mirror=True)


@raca("criomante")
def gelo(k):
    """Montanha andante: geleiras nos cotovelos e joelhos, costas de gelo e veias que brilham."""
    L = Limbs(k); IC, WH = 0x7cc4e8, 0xe6f7ff; rng = np.random.default_rng(8)
    for f, bn, vs in ((L.fore, "elbowL", (.0, .10, .20, .32, .45)), (L.calf, "shinL", (.02, .12, .24, .38))):
        for i, v in enumerate(vs):
            for e in (-.45, .15, .6): p, n = L.out(f, PI + e, v + .04 * rng.random()); crystal(k, p - n * .008, n + [0, .75, 0], (.115 - .014 * i) * (.7 + .5 * rng.random()), .015, IC, WH, bn, ICE, 6, i + e)
    M = L.b.limb("thighL", "shinL"); 
    for e in (-.5, 0, .5): p, n = L.out(L.calf, e, .02); crystal(k, p - n * .006, n + [0, .9, 0], .075 - .03 * abs(e), .016, IC, WH, "shinL", ICE, 6, e)
    for sd in (1, -1):
        for i in range(9): p, n = L.out(L.T, PI + sd * (.12 + .10 * i), .02 + .035 * i); crystal(k, p - n * .008, n + [0, .7, 0], .05 + .05 * rng.random(), .013, IC, WH, "body", ICE, 6, i)
    for sd, f in (("L", L.fore), ("R", b_r(k))): k.filigree(f, [[(a0, .10), (a0 + .3, .3), (a0 - .1, .55), (a0 + .25, .85)] for a0 in (.2, 1.4, 5.2)], 0xa8f0ff, .0034, ICE, "elbow" + sd, .002, n=14, segs=4)


@raca("monge")
def espirito(k):
    """Meio vento, meio lembrança: fitas de aura que giram nos membros e fogos-fátuos em órbita."""
    L = Limbs(k); C = [0x9af8ea, 0xd0b8ff, 0xffe8b0]
    for f, bn, sg in ((L.fore, "elbowL", 1), (L.calf, "shinL", -1)):
        for g in range(2): t = np.linspace(0, 1, 30); k.tube(f(g * PI + sg * t * 7, .02 + .92 * t, .012 + .018 * np.sin(t * PI)), np.maximum(.0006, .0065 * np.sin(t * PI)), C[g], (.5, 0, .8, 0), bn, 5, raw=True, mirror=True, flat=.4)
    c = np.array([0, k.b.hip + .30, -.02]); rng = np.random.default_rng(3)
    for i in range(7):
        a = PI + (i - 3) * .62; h = .16 * math.sin(i * 1.9); R0 = .33 + .03 * (i % 2); p = c + [math.sin(a) * R0, h, math.cos(a) * R0]; t = np.array([math.cos(a), .15, -math.sin(a)]); s = .019 + .006 * noise(i * 3)
        k.ball(p, s, C[i % 3], GLOW, "spine", seg=9); k.tube([p, p - t * .045 + [0, .012, 0], p - t * .095 - [0, .006, 0], p - t * .15 + [0, .016, 0]], [s * .95, s * .65, s * .35, .0008], C[i % 3], (.5, 0, .8, 0), "spine", 7, 12)
    for i in range(3): p, n = L.out(L.up, PI + (i - 1) * .7, .5); k.tube([p, p + n * .05 + [0, .05, 0], p + n * .045 + [0, .11, .02], p + n * .10 + [0, .17, 0]], [.004, .011, .008, .0006], C[i], (.5, 0, .7, 0), "shoulderL", 6, 14, mirror=True)


def fur(k, L, f, a0, spread, vs, size, bone, seed=0, col=G, tip=0xf0f0f0, slot=S_SKIN, mirror=True, up=.55, n=7):
    for j, v in enumerate(vs):
        for i in range(n):
            a = a0 + spread * (i / (n - 1) - .5) * 2 + .1 * math.sin(i * 7 + j * 3); p, nn = L.out(f, a, v); s = size * (.7 + .6 * noise(i * 3.1 + j * 7 + seed)) * (1 - .10 * j); d = unit(nn * .8 + np.array([0, up, 0]) + (noise(np.arange(3) + i + j * 5 + seed) - .5) * .5)
            k.feather(p - nn * .008, p + d * s, s * .22, shade(col, .55), tip, bone, normal=nn, curl=-.18 if up > 0 else .1, n=4, surf=PELT, slot=slot, mirror=mirror, thick=.004, split=.2)


@raca("domador")
def licano(k):
    """Fera da lua: tufos de pelo que rasgam a roupa, garras e colar de presas de alcateia."""
    L = Limbs(k)
    fur(k, L, L.fore, PI, 1.1, (.02, .14, .26, .38, .50), .095, "elbowL"); fur(k, L, L.calf, PI, 1.1, (.05, .17, .29, .41), .085, "shinL", 5); fur(k, L, L.up, PI * .7, 1.2, (.42, .56), .070, "shoulderL", 9)
    fur(k, L, L.T, PI, .95, (.02, .09, .16, .23), .095, "body", 14, mirror=False, up=-.6, n=11)
    k.gem(L.T(-.30, .12, .024), .016, .010, 0xbfe0ff, "body", ground(k.b, L.T(-.30, .12, .024) * [1, 0, 1]), n=10, setting=0xb8bcc4)
    for i in range(3): p, n = L.out(L.fore, PI / 2 + (i - 1) * .5, .93); k.horn([p, p + n * .018 - [0, .030, 0], p + n * .012 - [0, .055, 0]], .007, 0x2a2420, 0x8a7a68, "elbowL", rings=0, n=7, segs=6, mirror=True)


@raca("ladino")
def felinar(k):
    """Sangue do deserto: braceletes de ouro em espiral, guizo na cauda e tufos nas patas."""
    L = Limbs(k); GO = 0xd8a23a; b = k.b; P = tail(b); w = tail_w(b)
    t = np.linspace(0, 1, 60); k.tube(L.fore(.4 + t * TAU * 3, .22 + .5 * t, .006), np.interp(t, [0, .06, .94, 1], [.003, .0075, .0075, .003]), GO, GOLD, "elbowL", 7, raw=True, mirror=True)
    p, n = L.out(L.fore, .4 + TAU * 3, .72); k.gem(p + n * .010, .011, .009, 0x3affc0, "elbowL", ground(b, n), n=6, mirror=True); band(k, L.up, .72, .009, GO, GOLD, "shoulderL", .006, .8); k.gem(L.out(L.up, PI / 2, .72)[0] + [.010, 0, 0], .010, .007, 0xff4a5a, "shoulderL", ground(b, [1, 0, 0]), n=6, mirror=True)
    for j in (14, 17, 20): T_ = unit(P[j + 1] - P[j - 1]); k.ring(P[j], .040, .007, GO, GOLD, w, ground(b, T_), 24, 6)
    q = P[17] - [0, .048, 0]; k.ball(q - [0, .016, 0], .017, GO, GOLD, w, seg=11); k.ring(q - [0, .016, 0], .017, .0025, shade(GO, .5), GOLD, w, rot(PI / 2, 0, 0), 14, 4)
    for i in range(2): k.cloth(lambda u, v, i=i: P[20] + np.stack([(u - .5) * .022 + (i - .5) * .05 * v + .012 * np.sin(v * 7 + i), .035 - v * .15, -.02 * v + 0 * u], -1), 4, 10, 0xb0304a, w, SILK, .003, GO, .2)
    fur(k, L, L.fore, PI, .8, (.02, .12), .060, "elbowL", 3); fur(k, L, L.calf, PI, .9, (.06, .16), .055, "shinL", 6); band(k, L.calf, .82, .009, GO, GOLD, "shinL", .010, .8)
    for i in range(7): p, n = L.out(L.calf, i / 7 * TAU, .86); k.ball(p + n * .014 - [0, .008, 0], .009, GO, GOLD, "shinL", seg=7, mirror=True)


@raca("gladiador")
def minotauro(k):
    """Fera do labirinto: grilhões arrebentados, argola de bronze, cascos e crina no dorso."""
    L = Limbs(k); IR, BZ = 0x4a4a50, 0xb07a34; H = k.b.skull(False)
    band(k, L.fore, .86, .017, IR, IRON, "elbowL", .008, .7); band(k, L.fore, .74, .006, IR, IRON, "elbowL", .008)
    for i in range(6): p, n = L.out(L.fore, i / 6 * TAU, .86); k.ball(p + n * .018, .007, BZ, GOLD, "elbowL", seg=6, mirror=True)
    p, n = L.out(L.fore, PI * .8, .86); k.chain([p + n * .018, p + n * .035 - [0, .07, 0], p + n * .030 - [0, .15, 0]], .013, IR, IRON, "elbowL", n=6, segs=5, mirror=True)
    c = H(0., 1.95, .004); k.ring(c - [0, .016, -.004], .020, .0045, BZ, GOLD, "head", None, 22, 6)
    fur(k, L, L.fore, PI, 1.2, (.02, .14, .26), .075, "elbowL"); fur(k, L, L.calf, PI, 2.6, (.60, .70, .80), .080, "shinL", 4, up=-.7, n=11)
    fur(k, L, L.T, PI, .5, (.05, .12, .19, .26), .095, "body", 14, mirror=False, up=-.4, n=9)
    spikes(k, L, L.fore, PI, [.0], .075, "elbowL", 0x5a4a3a, 0x1e1814, (0, .5, 0), .30)


@raca("piromante")
def infernal(k):
    """Contrato gravado na carne: chifres nos cotovelos, dorso de espinhos e rachaduras em brasa."""
    L = Limbs(k); LV, DK = 0xff6a2a, 0x2a1c20; b = k.b; P = tail(b)
    spikes(k, L, L.fore, PI, [-.02, .15], [.120, .075], "elbowL", DK, 0x8a6a60, (0, .7, 0), .20); spikes(k, L, L.calf, PI, [.10, .26], [.080, .055], "shinL", DK, 0x8a6a60, (0, .7, 0), .22)
    for i in range(6): p, n = L.spine(.02 + .05 * i); k.horn([p - n * .01, p + n * .045 + [0, .02, 0], p + n * .065 + [0, .065, 0]], .014, DK, 0x8a6a60, "body", rings=3, n=10, segs=7)
    for f, bn in ((L.fore, "elbowL"), (L.up, "shoulderL")): k.filigree(f, [[(a0, .16), (a0 + .4, .30), (a0 + .05, .44), (a0 + .45, .62), (a0 + .2, .80)] for a0 in (.3, 1.5, 4.6, 5.6)] + [[(a0 + .05, .44), (a0 - .35, .52)] for a0 in (.3, 1.5, 4.6)], LV, .0034, GLOW, bn, .002, True, n=14, segs=4)
    k.extrude([(0, -.02), (.030, .010), (.050, .055), (.018, .042), (0, .105), (-.018, .042), (-.050, .055), (-.030, .010)], P[-3], .010, DK, BONE, "tail3", ground(b, [0, .9, .25]) @ rot(0, 0, PI), bev=.3)
    for j in (12, 18, 24): k.ring(P[j], .020, .005, 0xb08a40, GOLD, tail_w(b), ground(b, unit(P[j + 1] - P[j - 1])), 16, 5)


@raca("cavaleiroMorte")
def renascido(k):
    """Devolvido pela cova: ossos expostos, pregos do caixão, faixas podres e alma vazando."""
    L = Limbs(k); BO, GR = 0xd9cba6, 0x7affc0
    spikes(k, L, L.fore, PI, [-.02], .070, "elbowL", BO, 0x9a8a68, (0, .4, 0), .30)
    for i in range(6): p, n = L.out(L.up, .5 + i * .42, .44 + .05 * (i % 2)); k.tube([p - n * .002 + [0, .042, 0], p + n * .010, p - n * .002 - [0, .042, 0]], [.004, .0075, .004], BO, BONE, "shoulderL", 6, 8, mirror=True)
    for g in range(3): t = np.linspace(0, 1, 26); k.tube(L.fore(g * 2 + t * TAU * 1.1, .30 + .17 * g + .05 * t + .02 * np.sin(t * 9), .006), .011, 0xb8aa88, WOOL, "elbowL", 5, raw=True, mirror=True, flat=.3)
    p, n = L.out(L.fore, PI * .8, .72); k.cloth(lambda u, v: p + n * .008 + np.stack([(u - .5) * .022 + .02 * v, -v * .16, -.03 * v + .012 * np.sin(v * 8)], -1), 4, 10, 0xb8aa88, "elbowL", WOOL, .003, None, mirror=True, tatter=.3)
    for i, (y, a) in enumerate(((.10, PI - .35), (.18, PI + .30), (.26, PI - .20))): p, n = L.out(L.T, a, y); d = unit(n + [0, .35 * (-1) ** i, 0]); k.tube([p - d * .01, p + d * .055], .0055, 0x5a4a40, IRON, "body", 5, 2); k.ball(p + d * .057, (.012, .012, .006), 0x5a4a40, IRON, "body", ground(k.b, d), 7)
    for i in range(3): p, n = L.out(L.fore, PI + (i - 1) * .8, .22 + .15 * i); k.tube([p, p + n * .03 + [0, .035, 0], p + n * .022 + [.004, .075, 0], p + n * .045 + [0, .12, 0]], [.004, .010, .006, .0006], GR, (.5, 0, .8, 0), "elbowL", 6, 12, mirror=True)


@raca("runico")
def forjado(k):
    """Ferro desperto: engrenagens nos cotovelos, pistões nos braços e respiros acesos nas pernas."""
    L = Limbs(k); b = k.b; BZ, ST = 0xb08038, 0x8a8e96
    e = b.rest["elbowL"]; r0 = L.out(L.fore, PI / 2, .02)[0][0] - e[0]; cog(k, e + [r0 + .004, 0, 0], .042, .014, BZ, "elbowL", ground(b, [1, 0, 0]), 12, 5); e = b.rest["elbowR"]; cog(k, e - [r0 + .004, 0, 0], .042, .014, BZ, "elbowR", ground(b, [-1, 0, 0]), 12, 5)
    for a in (PI * .72, PI * 1.28): p0, n = L.out(L.fore, a, .10); p1, _ = L.out(L.fore, a, .85); p0 = p0 + n * .014; p1 = p1 + n * .012; m = (p0 + p1) / 2; k.tube([p0, m], .0115, BZ, GOLD, "elbowL", 9, 2, mirror=True); k.tube([m, p1], .0065, ST, POLISH, "elbowL", 8, 2, mirror=True); k.ball(p0, .015, ST, STEEL, "elbowL", seg=8, mirror=True); k.ball(p1, .013, ST, STEEL, "elbowL", seg=8, mirror=True)
    for i in range(3):
        p, n = L.out(L.calf, PI, .16 + .15 * i); R = ground(b, n); k.extrude([(-.030, -.014), (.030, -.014), (.022, .014), (-.022, .014)], p, .016, ST, STEEL, "shinL", R, bev=.2, mirror=True); k.extrude([(-.020, -.006), (.020, -.006), (.016, .006), (-.016, .006)], p + n * .016, .003, 0x7ae8ff, GLOW, "shinL", R, mirror=True)
    for i in range(5): p, n = L.spine(.03 + .055 * i); R = ground(b, n); k.extrude([(-.026, -.018), (.026, -.018), (.020, .018), (-.020, .018)], p, .018, BZ if i % 2 else ST, STEEL, "body", R, bev=.25); k.ball(p + n * .018, .0075, 0x7ae8ff, GLOW, "body", seg=7)
    H = b.skull(False)
    for i in range(3): p = H(PI / 2 + .25 * (i - 1), 1.35, -.004); k.tube([p, p + [.022, .010 + .004 * i, 0], p + [.026, .040 + .020 * (2 - abs(i - 1)), 0]], [.0065, .0065, .005], BZ, GOLD, "head", 6, 8, mirror=True)


@raca("bardo")
def tritao(k):
    """Realeza do recife: barbatanas de vela, corais, pérolas e linhas de luz abissal."""
    L = Limbs(k); n = np.array([0, 0, -1.]); CO = 0xe86a5a
    B = [L.out(L.fore, PI, v)[0] for v in (-.02, .3, .62, .85)]; fin(k, B, [B[0] + n * .13 + [0, .085, 0], B[1] + n * .105 + [0, .01, 0], B[2] + n * .055 - [0, .02, 0], B[3] + n * .01], G, G2, "elbowL", n=6)
    B = [L.out(L.calf, PI, v)[0] for v in (.05, .32, .62)]; fin(k, B, [B[0] + n * .105 + [0, .055, 0], B[1] + n * .08, B[2] + n * .02], G, G2, "shinL", n=5)
    q = [L.spine(y)[0] for y in (.0, .10, .20, .27)]; fin(k, q, [q[0] + n * .04, q[1] + n * .105 + [0, .03, 0], q[2] + n * .09 + [0, .05, 0], q[3] + n * .035 + [0, .03, 0]], G, G2, "body", n=6, mirror=False)
    def coral(p, d, s, dep, bone, seed):
        rg = np.random.default_rng(seed); e = p + d * s; k.tube([p, (p + e) / 2 + (rg.random(3) - .5) * s * .3, e], [s * .16, s * .13, s * .12], CO, (.6, 0, .08, STONE), bone, 6, 5, mirror=True); k.ball(e, s * .15, 0xffd0c0, (.5, 0, .2, 0), bone, seg=6, mirror=True)
        if dep: [coral(e, unit(d + (rg.random(3) - .5) * 1.5), s * .68, dep - 1, bone, seed * 3 + i) for i in range(2)]
    for i in range(3): p, nn = L.out(L.up, 1.1 + .6 * i, .36 + .05 * i); coral(p, unit(nn + [0, .8, 0]), .042, 2, "shoulderL", i + 2)
    for v, a in ((.20, .8), (.27, 1.5), (.34, 2.2)): p, nn = L.out(L.up, a, v + .32); k.ball(p + nn * .008, .012, 0xf4ece4, (.12, .1, .05, 0), "shoulderL", seg=9, mirror=True)
    for i in range(10): p, nn = L.out(L.fore, .9, .12 + .075 * i); k.ball(p + nn * .002, .0052, 0x7affea, GLOW, "elbowL", seg=5, mirror=True)


@raca("eletromante")
def aviano(k):
    """Filho das correntes de ar: leques de penas nos braços e nas pernas e peito de penugem."""
    L = Limbs(k)
    for row in range(3):
        for i in range(9): v = .0 + .095 * i; p, n = L.out(L.fore, PI + .16 * (row - 1), v); s = (.165 - .035 * row) * (1 - .075 * i); k.feather(p, p + n * s * .80 + [0, s * (.55 - .11 * i), 0], .018, [G2, G, 0xe8e8e8][row], [GD, G2, G][row], "elbowL", normal=(1, .1, 0), n=6, slot=S_SKIN, mirror=True, thick=.002, curl=.06, split=.15)
    for row in range(2):
        for i in range(6): v = .06 + .10 * i; p, n = L.out(L.calf, PI + .3 * (row - .5), v); s = (.115 - .03 * row) * (1 - .10 * i); k.feather(p, p + n * s * .75 + [0, s * .6, 0], .016, [G2, G][row], [GD, G2][row], "shinL", normal=(1, .1, 0), n=5, slot=S_SKIN, mirror=True, thick=.002)
    fur(k, L, L.up, PI * .7, 1.3, (.44, .56, .68), .060, "shoulderL", 9, up=-.8)
    band(k, L.fore, .90, .007, 0xc89a40, GOLD, "elbowL", .006)
    for i in range(3): p, n = L.out(L.fore, .5 + .5 * i, .91); k.chain([p + n * .010, p + n * .012 - [0, .030, 0]], .004, 0xc89a40, GOLD, "elbowL", n=4, segs=4, mirror=True); k.gem(p + n * .012 - [0, .036, 0], .006, .005, 0x5ad0ff, "elbowL", n=5, mirror=True, claw=False)


@raca("druida")
def silvano(k):
    """Broto antigo: galhos nos cotovelos, casca nos braços, musgo e folhas nos joelhos."""
    L = Limbs(k); BA = 0x6a4c30; LF = [0x5a8a30, 0x86a83a, 0x4c7a2a]; bark = lambda t, a: 1 + .14 * np.sin(a * 4 + t * 9)
    for g, (a0, v, s) in enumerate(((PI, .0, .15), (PI + .5, .14, .11), (PI - .5, .20, .10), (PI, .36, .075))):
        p, n = L.out(L.fore, a0, v); P = spline([p - n * .012, p + n * s * .45 + [0, s * .25, 0], p + n * s * .70 + [.01, s * .75, 0], p + n * s * .95 + [0, s * 1.2, 0]], 14); k.tube(P, np.linspace(s * .13, s * .03, 14), BA, WOOD, "elbowL", 7, raw=True, mirror=True, ridges=bark)
        for j in (6, 9, 12, 13): d = unit(np.array([math.sin(j * 2.), .5, math.cos(j * 2.) - .4])); k.tube([P[j], P[j] + d * s * .25], [s * .045, s * .02], BA, WOOD, "elbowL", 4, 2, mirror=True); k.feather(P[j] + d * s * .22, P[j] + d * (s * .22 + .045), .016, LF[(g + j) % 3], None, "elbowL", normal=np.cross(d, [.3, 1, .2]), n=5, surf=(.6, 0, 0, LEATHER), mirror=True, thick=.002)
    for i in range(5): a = np.linspace(0, 1, 18); k.tube(L.fore(i * 1.26 + a * 1.6, .10 + .82 * a, .004), np.linspace(.0105, .004, 18), BA, WOOD, "elbowL", 6, raw=True, mirror=True, ridges=bark)
    for i in range(6): a = np.linspace(0, 1, 16); k.tube(L.calf(i * 1.05 + a * 1.2, .95 - .75 * a, .004 + .006 * np.sin(a * 9)), np.linspace(.015, .004, 16), BA, WOOD, "shinL", 6, raw=True, mirror=True, ridges=bark)
    for i in range(14): p, n = L.out(L.calf, i * .9, .10 + .10 * noise(i)); d = unit(n + [0, .6 * math.sin(i * 3.), 0]); k.feather(p, p + d * .045, .015, LF[i % 3], None, "shinL", normal=np.cross(d, [.2, 1, .1]), n=5, surf=(.6, 0, 0, LEATHER), mirror=True, thick=.002)
    for i in range(3): p, n = L.out(L.up, .9 + i * .6, .55 + .08 * i); [k.feather(p, p + unit(ground(k.b, n) @ np.array([math.cos(x), math.sin(x), .4])) * .024, .010, 0xf0d8e8, None, "shoulderL", normal=n, n=4, surf=SILK, mirror=True, thick=.002) for x in np.linspace(0, TAU, 6)[:-1]]; k.ball(p + n * .006, .006, 0xffd04a, EMBER, "shoulderL", seg=6, mirror=True)


@raca("pistoleiro")
def goblin(k):
    """Rei do ferro-velho: joelheiras de sucata, colares de moeda, brincos demais e chaves roubadas."""
    L = Limbs(k); b = k.b; GO, IR = 0xd8a23a, 0x7a7a80; H = b.skull(False)
    m = dome(b.rest["elbowL"], (.058, .058, .060), (0.2, .1, -1)); k.plate([(-.7, -.5), (-.75, .45), (.1, .7), (.75, .5), (.7, -.55), (0, -.7)], m, IR, IRON, "elbowL", .007, .007, .004, GO, IRON, sharp=True, n=18, mirror=True)
    for u, v in ((-.4, .3), (.4, .3), (0, -.4)): p = m(u, v, .010); k.horn([p, p + unit(p - b.rest["elbowL"]) * .034], .009, IR, None, "elbowL", STEEL, rings=0, n=5, segs=6, mirror=True)
    for i in range(3): p = H(PI / 2 + .1, 1.35 + .16 * i, .02 + .010 * i); k.ring(p, .011, .003, GO, GOLD, "head", rot(0, PI / 2, 0), 14, 5, mirror=True)
    for i in range(7): a0 = (i - 3) * .26; p = L.T(a0, .345 - .045 * math.cos(a0 * 1.5), .018); k.extrude(CIRC(.014, 12), p, .003, GO, GOLD, "spine", ground(b, p * [1, 0, 1]), bev=.2)
    p = L.T(-1.35, .0, .030); k.ring(p, .022, .004, IR, IRON, "body", ground(b, p * [1, 0, 1]), 18, 5)
    for i in range(4): d = np.array([.10 * (i - 1.5), -1, .06 * (i % 2)]); d = unit(d); q = p - [0, .020, 0]; k.tube([q, q + d * .065], .0036, [GO, IR][i % 2], GOLD, "body", 5, 2); k.extrude([(-.012, 0), (0, 0), (0, .016), (-.012, .016), (-.012, .011), (-.005, .011), (-.005, .005), (-.012, .005)], q + d * .065, .004, [GO, IR][i % 2], GOLD, "body", ground(b, p * [1, 0, 1]))
    band(k, L.fore, .55, .012, 0x5a3420, HIDE, "elbowL", .004, .4); band(k, L.fore, .75, .012, 0x5a3420, HIDE, "elbowL", .004, .4)
    p, n = L.out(L.fore, PI / 2, .65); R = ground(b, n); k.plate([(-.030, -.045), (.030, -.045), (.034, .0), (.026, .045), (-.028, .045)], bent(p + n * .008, R, 12, 0), 0x9a5a32, IRON, "elbowL", .006, .005, .003, IR, IRON, sharp=True, n=16, mirror=True); k.rivets([p + n * .018 + R @ np.array([x, y, 0]) for x in (-.02, .02) for y in (-.034, .034)], .0045, GO, GOLD, "elbowL", mirror=True)
    m = bent(L.out(L.calf, 0, .02)[0] + [0, 0, .010], np.eye(3), 9, 3); k.plate([(-.045, -.04), (-.050, .03), (0, .055), (.050, .03), (.045, -.04), (0, -.065)], m, 0x9a5a32, IRON, "shinL", .007, .006, .004, IR, IRON, sharp=True, n=20, mirror=True)
