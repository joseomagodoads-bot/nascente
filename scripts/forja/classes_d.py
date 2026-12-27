"""Conjuntos exclusivos, parte 4: pactos, natureza, fé, música, morte e tempo."""
from classes_a import PAD, PADR, back, lames, belt, skull, bonec
from classes_b import ALL, ground
from classes_c import CIRC, YB, lathe, crystal, cog
from forja import *


def sword_path(*p):
    return [np.asarray(x, float) for x in p]


def candle(k, p, h, rr, bone, flame=0x8affc8):
    p = np.asarray(p, float); lathe(k, [(h, rr * .8), (h - .004, rr), (h * .5, rr * .95), (0, rr * 1.25)], p, 0xe2d8ba, (.4, 0, .05, 0), bone, seg=9)
    for i in range(3): a = i * 2.2 + h * 90; q = p + [math.cos(a) * rr * .95, 0, math.sin(a) * rr * .95]; k.tube([q + [0, h - .003, 0], q + [0, h * (.45 + .15 * i), 0]], [rr * .22, rr * .34], 0xe2d8ba, (.4, 0, .05, 0), bone, 4, 2)
    k.tube([p + [0, h, 0], p + [.002, h + .014, 0], p + [0, h + .034, .002]], [.0055, .0085, .0008], flame, GLOW, bone, 6, 7)


def necromante(k):
    """Ossuário coroado: costelas de gigante abertas às costas, mãos mortas nos ombros e velas de fogo-fátuo."""
    b = k.b; r, T, S = ALL(b); BO, DK, GR = 0xd9cba6, 0x1c1a20, 0x66ffb8
    # Coluna do gigante e oito costelas curvas subindo como um trono.
    y0 = b.hip + .02; z = -.165
    for i in range(12):
        p = np.array([0, y0 + .042 * i, z + .014 * math.sin(i * .35) - .012 * (i > 8) * (i - 8)]); s = .85 + .035 * i
        k.ball(p, (.021 * s, .017, .019 * s), BO, BONE, "spine", seg=9); k.horn([p + [0, 0, -.012], p + [0, -.012, -.038 * s], p + [0, -.030, -.050 * s]], .010, BO, 0x8a7a58, "spine", rings=0, n=8, segs=6)
        for q in (1, -1): k.horn([p + [q * .014, 0, 0], p + [q * .040 * s, .008, -.010]], .009, BO, None, "spine", rings=0, n=5, segs=6)
    for i in range(6):
        p = np.array([0, y0 + .19 + .050 * i, z + .004]); L = 1.0 + .14 * i
        for q in (1, -1): k.horn([p + [q * .016, 0, -.004], p + [q * .115 * L, .060, -.075], p + [q * .215 * L, .100 + .020 * i, -.045], p + [q * .235 * L, .175 + .032 * i, .045], p + [q * .185 * L, .235 + .036 * i, .095]], .0155, BO, 0xf2e8cc, "spine", rings=0, n=26, segs=8, flat=1.5)
    # Mãos de esqueleto agarradas aos ombros, vindas de trás.
    for q in (1, -1):
        B = PAD if q > 0 else PADR; J = r["shoulderL"] * np.array([q, 1, 1]); w = J + [q * .015, .110, -.105]
        for e in (-1, 1): k.tube([w + [q * .010 * e, 0, 0], w + [q * .010 * e - q * .02, -.05, -.05], w + [q * .010 * e - q * .06, -.16, -.055]], [.0085, .007, .010], BO, BONE, B, 7, 10)
        k.ball(w, (.022, .015, .018), BO, BONE, B, seg=9)
        for f in range(5):
            x = q * (-.034 + .017 * f) if f < 4 else -q * .044; L = [.9, 1.05, 1.1, .95, .65][f]; P = [w + [x * .35, .004, .010], w + [x, .012, .045], w + [x * 1.35, .010, .045 + .050 * L], w + [x * 1.5, -.030 * L, .045 + .085 * L], w + [x * 1.5, -.075 * L, .045 + .092 * L]]
            for g in range(4):
                a, c = P[g], P[g + 1]; k.tube([a, a * .75 + c * .25, a * .25 + c * .75, c], [.0088, .0055, .0050, .0078], BO, BONE, B, 6, 6)
            k.horn([P[4], P[4] + [0, -.022, -.006]], .0062, 0x4a3f2c, 0x1c1a20, B, rings=0, n=5, segs=6)
        m = dome(J + np.array([q * .004, .002, 0]), (.100, .090, .110), (q, 1, 0)); k.plate([(-.9, .1), (-.5, .6), (.5, .6), (.9, .1), (.6, -.5), (0, -.7), (-.6, -.5)], m, DK, LACQ, B, .010, .012, .004, BO, BONE)
        for i, (dx, dz, h) in enumerate(((.055, -.030, .070), (.080, .010, .050), (.050, .040, .036))): candle(k, m(-dz * 8, .15 - i * .25, .004), h, .0115, B, GR)
    # Manto de mortalha esfarrapada com três caveiras em corrente.
    bk = back(b, .13, .25, .95, .022, 9, -.125, .05, .02, 2.); w = cape_bones(b); k.cloth(bk, 37, 24, 0x1f2a26, w, WOOL, .005, None, 0, S_DYE, tatter=.30, paint=lambda u, v, c: c * (1.2 - .5 * v)[:, None]); at = over(bk, -1)
    V, F = skull(600)
    for u, v, s in ((.20, .42, .62), (.80, .42, .62), (.5, .62, .85)): p = at(u, v, .030); k.solid(V, F, p, bonec(V), BONE, w, YB, scale=s); [k.ball(p + YB @ (np.array([.0145 * e, .002, .030]) * s), .0055 * s, GR, GLOW, w, seg=6) for e in (1, -1)]
    k.chain([at(.20, .40, .012), at(.5, .60, .026), at(.80, .40, .012)], .008, 0x4a4a50, IRON, w, n=20, segs=4)
    # Cinto de vértebras, lanterna de alma no quadril e esterno no peito.
    a = np.linspace(0, TAU, 27)[:-1]
    for p in T(a, .032, .018): R = ground(b, p * [1, 0, 1]); k.ball(p, (.016, .012, .012), BO, BONE, "body", R, 8); k.horn([p, p + R[:, 2] * .022 + [0, -.018, 0]], .0065, BO, 0x8a7a58, "body", rings=0, n=5, segs=5)
    p = S(1.05, -.11, .050); lathe(k, [(.062, .008), (.052, .030), (.044, .034), (.040, .028)], p, DK, IRON, "body", seg=8); lathe(k, [(-.040, .028), (-.046, .034), (-.056, .020)], p, DK, IRON, "body", seg=8); k.ball(p, (.018, .030, .018), GR, GLOW, "body", seg=9)
    for i in range(6): a0 = i / 6 * TAU; d = np.array([math.sin(a0), 0, math.cos(a0)]); k.tube([p + d * .030 + [0, .044, 0], p + d * .034, p + d * .030 + [0, -.044, 0]], .0036, BO, BONE, "body", 5, 5)
    k.chain([p + [0, .062, 0], S(.95, .02, .030)], .007, 0x5a5a60, IRON, "body", n=6, segs=4)


def bruxo(k):
    """Pacto do abismo: olho que tudo vê aberto nas costas, cercado de tentáculos, e grimório acorrentado."""
    b = k.b; r, T, S = ALL(b); FL, SK, EY, IRN = 0x3d1f4c, 0x8c5a8e, 0xa8ff4a, 0x3c3a42
    c = T(PI, .27, .050)
    k.ball(c, (.070, .062, .052), 0xe4ddc4, (.12, 0, .05, 0), "spine", seg=22); o = c + [0, .0, -.045]
    k.extrude(CIRC(.036, 26), o, .010, EY, GLOW, "spine", YB, dome=.004); k.extrude([(0, .034), (.009, .012), (.010, -.012), (0, -.034), (-.010, -.012), (-.009, .012)], o + [0, 0, -.011], .005, 0x08060a, LACQ, "spine", YB)
    for i in range(20): a = i / 20 * TAU; d = np.array([math.cos(a), math.sin(a), 0]); k.tube([o + d * .014 + [0, 0, -.012], o + d * .034 + [0, 0, -.010]], [.0014, .0022], 0x3f7a10, LACQ, "spine", 4, 2)
    for i in range(11): a = i / 11 * TAU + .3; d = np.array([math.cos(a), math.sin(a) * .88, 0]); k.tube([o + d * .040 + [0, 0, .004], o + d * .055 + [d[1] * .006, 0, .020], o + d * .068 + [0, 0, .040]], [.0008, .0013, .0022], 0xa02a30, LACQ, "spine", 4, 7)
    for sg in (1, -1):   # pálpebras de carne com cílios de espinho
        P = [c + np.array([math.cos(a) * .080, sg * math.sin(a) * (.056 if sg > 0 else .050), -.030 - .026 * math.sin(a)]) for a in np.linspace(0, PI, 13)]
        k.tube(P, [.012, .020, .024, .026, .024, .020, .012], FL, FLESH, "spine", 10, 30, ridges=lambda t, a: 1 + .07 * np.sin(t * 60 + a * 2))
        for i in range(9): q = P[2 + i] if i < 9 else P[-1]; d = q - c; d[2] *= .3; d = unit(d); k.horn([q, q + d * .030 + [0, 0, -.014], q + d * .058 + [0, .010 * sg, -.004]], .0068, 0x1c141e, 0x6a5a6a, "spine", rings=0, n=9, segs=6)
    # Oito tentáculos com ventosas, saindo das bordas.
    for i in range(8):
        q = 1 if i % 2 else -1; j = i // 2; a = [.30, .85, -.25, -.85][j]; d = np.array([q * math.cos(a), math.sin(a), 0]); L = [.36, .40, .30, .30][j]; cu = 1 if j < 2 else -1
        P = spline([c + d * .055, c + d * L * .45 + [0, .03 * cu, -.075], c + d * L * .85 + [0, .10 * cu, -.040], c + d * L + [-q * .010, .20 * cu, .010], c + d * L * .92 + [-q * .07, .245 * cu, .020], c + d * L * .82 + [-q * .055, .195 * cu, .015], c + d * L * .88 + [-q * .02, .185 * cu, .012]], 32)
        rad = np.linspace(.027, .0035, 32); k.tube(P, rad, lambda t, a_: srgb(FL) * (1 + .5 * (np.cos(a_) > .2))[:, None], (.28, 0, 0, 0), "spine", 10, raw=True)
        N = unit(np.gradient(P, axis=0)); up = unit(np.cross(N, [0, 0, 1.])) * cu * q * -1
        for m in range(3, 28, 2):
            for e in (-1, 1): pp = P[m] + (up[m] * .82 + np.array([0, 0, e * .5])) * rad[m]; X = up[m] * .85 + np.array([0, 0, e * .5]); k.ring(pp, rad[m] * .32, rad[m] * .13, SK, (.3, 0, 0, 0), "spine", ground(b, X), 7, 3)
    # Espinheiro vivo nos ombros.
    for q in (1, -1):
        J = r["shoulderL"] * np.array([q, 1, 1]); B = PAD if q > 0 else PADR; m = dome(J + np.array([q * .004, .002, 0]), (.104, .094, .114), (q, 1, 0))
        k.plate([(-.9, .0), (-.6, .55), (0, .75), (.6, .55), (.9, .0), (.55, -.45), (0, -.8), (-.55, -.45)], m, 0x2a1c34, HIDE, B, .010, .010, .004, IRN, IRON, sharp=True)
        for g in range(4):
            t = np.linspace(0, 1, 34); P = np.array([m(-.95 + 1.9 * x, .50 * math.sin(x * 8 + g * 1.6) + .08 * g - .15, .014 + .010 * math.sin(x * 14 + g)) for x in t]); k.tube(P, .0085, 0x33202a, WOOD, B, 6, raw=True)
            for x in range(2, 33, 3): n = unit(P[x] - J); k.horn([P[x], P[x] + n * .022 + [0, .004, 0], P[x] + n * .038 + [q * .006, .012, .004 * (-1) ** x]], .0062, 0x4a2c36, 0xd8b8c8, B, rings=0, n=6, segs=5)
        k.ball(m(0, .1, .018), .020, 0xd8d0b8, (.12, 0, .05, 0), B, seg=12); n = unit(m(0, .1, .1) - m(0, .1, 0.)); k.ball(m(0, .1, .032), .0095, EY, GLOW, B, seg=8)
    # Grimório acorrentado com boca, no quadril.
    a0 = 1.15; p = S(a0, -.09, .055); R = rot(0, a0, .10); W = lambda x, y, z: p + R @ np.array([x, y, z], float)
    k.extrude([(-.050, -.066), (.050, -.066), (.050, .066), (-.050, .066)], W(0, 0, -.018), .036, 0xd8c8a0, BONE, "body", R, bev=.02)
    for z in (-.026, .018): k.extrude([(-.056, -.072), (.055, -.072), (.055, .072), (-.056, .072)], W(0, 0, z), .008, 0x4a1c3a, HIDE, "body", R, bev=.2)
    for sg in (1, -1):
        k.tube([W(-.034, sg * .002, .028), W(0, sg * .022, .034), W(.034, sg * .002, .028)], .007, 0x7a3050, FLESH, "body", 7, 12)
        for i in range(5): x = -.022 + .011 * i; k.horn([W(x, sg * (.017 - abs(x) * .3), .032), W(x, sg * (.002 - abs(x) * .1), .036)], .0045, 0xf0e4c4, None, "body", rings=0, n=5, segs=5)
    k.ball(W(0, .046, .026), .012, EY, GLOW, "body", seg=9)
    for sx, sy in ((1, 1), (-1, 1), (1, -1), (-1, -1)): k.extrude([(0, 0), (.018, 0), (0, .018)], W(.056 * sx, .073 * sy, .027), .004, 0xa88a4a, GOLD, "body", R @ np.diag([-sx, -sy, 1.0]) if sx * sy > 0 else R @ rot(0, 0, PI / 2 if sx > 0 else -PI / 2) @ np.eye(3))
    for A, B2 in (((-.056, .03, .02), (.056, .055, .02)), ((-.056, -.03, .02), (.056, -.050, .02))): k.chain([W(*A), W((A[0] + B2[0]) / 2, (A[1] + B2[1]) / 2, .032), W(*B2)], .007, IRN, IRON, "body", n=9, segs=4)
    k.chain([W(0, .073, 0), T(a0, .03, .02)], .009, IRN, IRON, "body", n=6, segs=4); belt(k, .034, .018, 0x2a1c34, .016, HIDE, .5)
    # Escapulário de runas proibidas na frente.
    f = lambda u, v: S((u - .5) * .55, .02 - v * .42, .028 + .02 * v); k.cloth(f, 9, 12, 0x2a1638, "body", SILK, .005, 0x9a7a3a, .12, S_DYE, tatter=.12); at = over(f, 1); at = at if at(.5, .5, .1)[2] > at(.5, .5, 0.)[2] else over(f, -1)
    for i in range(4): v = .16 + .20 * i; k.filigree(at, [[(.3, v), (.5, v - .06), (.7, v), (.5, v + .06), (.3, v)], [(.5, v - .08), (.5, v + .09)], [(.42, v + .07), (.58, v + .07)]], EY, .0026, GLOW, "body", .004, n=10, segs=4)


def hemomante(k):
    """Rainha rubra: gola alta de morcego, cálice que transborda sangue vivo em fitas e coágulos cristalinos."""
    b = k.b; r, T, S = ALL(b); BL, HOT, BK, SV = 0xa00c1c, 0xff2a3a, 0x1c1216, 0xb8a090
    LQ = (.06, .15, .12, 0)
    # Gola de asa de morcego, com dedos ósseos.
    for q in (1, -1):
        def col(u, v, q=q): a = PI - q * (.10 + u * 1.75); rad = .092 + .105 * v; h = .19 + .14 * u * (1 - u) * 2 - .10 * u ** 2; sc = 1 - .20 * np.abs(np.sin(u * PI * 3)) * smooth(v, .6, 1); return np.stack([np.sin(a) * rad * 1.05, b.hip + .420 + v * h * sc, np.cos(a) * rad * .9 - .02], -1)
        k.cloth(col, 31, 9, BK, "spine", SILK, .005, None, 0, 0, paint=lambda u, v, c: srgb(BL) * (.35 + .75 * v)[:, None])
        for i in range(4): u = i / 3 * .999; k.tube([col(np.array(u), np.array(v)) for v in (0, .4, .8, 1.)], [.0075, .006, .005, .003], SV, STEEL, "spine", 6, 12); e = col(np.array(u), np.array(1.)); k.horn([e, e + (e - np.array([0, e[1] - .05, -.02])) * [.12, .5, .12]], .0055, SV, 0xf0e0d8, "spine", STEEL, rings=0, n=6, segs=6)
    # Cálice suspenso às costas.
    c = np.array([0, b.hip + .20, -.215])
    lathe(k, [(.118, .072), (.112, .078), (.085, .078), (.045, .062), (.015, .034), (-.005, .016), (-.030, .013), (-.038, .022), (-.046, .013), (-.075, .013), (-.088, .030), (-.100, .054), (-.108, .056)], c, 0xb08848, GOLD, "spine", seg=26, flute=.03, nf=13)
    k.ball(c + [0, .108, 0], (.070, .020, .070), HOT, LQ, "spine", seg=16)
    for i in range(6): a = i / 6 * TAU; k.gem(c + [math.sin(a) * .077, .066, math.cos(a) * .077], .012, .009, HOT, "spine", ground(b, [math.sin(a), 0, math.cos(a)]), n=6, oval=1.4)
    for q in (1, -1): k.tube([c + [q * .072, .080, 0], c + [q * .125, .070, .01], c + [q * .105, .010, .02], c + [q * .035, -.005, 0]], [.009, .010, .009, .006], 0xb08848, GOLD, "spine", 7, 16); k.chain([c + [q * .118, .065, .01], T(PI - q * .75, .38, .012)], .009, SV, STEEL, "spine", n=9, segs=4)
    # Sangue que se ergue e serpenteia em fitas por cima dos ombros.
    w = lambda V: [("spine", 1.)]
    for i in range(5):
        q = [1, -1, 1, -1, 1][i]; L = [1., 1., .8, .8, .5][i]; h = [.36, .33, .22, .20, .46][i]
        if i == 4: P = [c + [0, .11, 0], c + [.05, .24, -.05], c + [-.06, .36, -.02], c + [.045, .46, .01], c + [-.01, .55, .0]]
        else: P = [c + [q * .02, .11, 0], c + [q * .10, .11 + h * .7, -.06], c + [q * .26 * L, .11 + h, .02], c + [q * .36 * L, h * .75, .13], c + [q * .30 * L, h * .30 + .02, .22], c + [q * .38 * L, h * .15 - .06, .26]]
        k.tube(P, [.026, .017, .021, .015, .012, .002] if i < 4 else [.026, .019, .014, .010, .001], BL, LQ, w, 9, 40, ridges=lambda t, a: 1 + .22 * np.sin(t * 34 + a * 2))
        e = np.asarray(P[-1])
        for j in range(4): k.ball(np.asarray(P[-2]) + (np.array([noise(i * 7 + j), noise(i * 3 + j * 5), noise(i + j * 9)]) - .5) * .13, .0055 + .006 * noise(j * 3 + i), HOT, LQ, "spine", seg=8)
    # Coágulos cristalinos nos ombros, em leque para fora.
    for q in (1, -1):
        J = r["shoulderL"] * np.array([q, 1, 1]); B = PAD if q > 0 else PADR; m = dome(J + np.array([q * .004, .002, 0]), (.096, .088, .106), (q, .9, 0)); k.plate([(-.9, .1), (-.45, .7), (0, .45), (.45, .7), (.9, .1), (.5, -.4), (0, -.9), (-.5, -.4)], m, BK, LACQ, B, .010, .010, .004, SV, STEEL, sharp=True)
        for i in range(7): x = -.6 + .2 * i; h = 1 - abs(i - 3) / 4.5; crystal(k, m(x, .05, -.002), [q * 1., .55, x * 1.1], .05 + .13 * h, .010 + .012 * h, BL, HOT, B, (.07, .1, .25, 0), 5, i)
        k.gem(m(0, -.30, .012), .016, .010, HOT, B, ground(b, unit([q, .3, 0])), n=8, setting=SV)
    # Rosário de gotas e renda de espinhos na saia.
    belt(k, .036, .013, SV, .018, STEEL, .6)
    for i in range(18): a = (i + .5) / 18 * TAU; p = S(a, .015, .030); L = .05 + .05 * (i % 2); k.chain([p, p + [0, -L, 0]], .005, SV, STEEL, "body", n=5, segs=4); lathe(k, [(.018, .001), (.008, .005), (-.004, .009), (-.012, .006)], p + [0, -L - .016, 0], HOT, LQ, "body", seg=8)
    fl = lambda u, v, o=0.: T(np.asarray(u) / .15, .28 + np.asarray(v), .006 + o); k.gem(T(0., .28, .014), .020, .014, HOT, "spine", n=8, oval=1.4, setting=SV)
    for q in (1, -1): k.filigree(fl, [[(q * .02, .02), (q * .06, .07), (q * .10, .05), (q * .085, .02), (q * .065, .035)], [(q * .02, -.02), (q * .055, -.07), (q * .10, -.06), (q * .085, -.03)], [(0, -.03), (q * .02, -.09), (0, -.15)]], SV, .0036, STEEL, "body", n=18, segs=5)


def leafy(k, p, d, L, c, bone, n=None, w=.42):
    p = np.asarray(p, float); d = unit(np.asarray(d, float)); k.feather(p, p + d * L, L * w, c, shade(c, 1.3), bone, curl=.10, normal=n if n is not None else unit(np.cross(d, [.3, .2, 1])), n=4, surf=(.6, 0, 0, LEATHER), thick=.002)


def druida(k):
    """Bosque ambulante: árvore viva enraizada nas costas, cogumelos, coruja no oco e musgo em flor."""
    b = k.b; r, T, S = ALL(b); BA, LF, LG, MS = 0x5a4028, 0x4c7a2a, 0x86a83a, 0x4a5e26; rng = np.random.default_rng(11)
    c = T(PI, .10, .035)
    bark = lambda t, a: 1 + .13 * np.sin(a * 5 + np.sin(t * 9) * 2) + .05 * np.sin(t * 60 + a * 3)
    trunk = spline([c + [0, -.12, .005], c + [.015, .06, -.035], c + [-.012, .22, -.050], c + [0, .36, -.065]], 20); k.tube(trunk, np.interp(np.linspace(0, 1, 20), [0, .2, .7, 1], [.075, .060, .052, .044]), BA, WOOD, "spine", 14, raw=True, ridges=bark)
    # Galhos: dois mestres e muitos ramos, com copa de folhas.
    def branch(p, d, L, rad, dep, seed):
        rg = np.random.default_rng(seed); p = np.asarray(p, float); d = unit(np.asarray(d, float)); side = unit(rg.random(3) - .5) * [1, .5, .5]; P = spline([p, p + d * L * .4 + side * L * .10, p + d * L * .75 - side * L * .08 + [0, L * .05, 0], p + d * L + [0, L * .10, 0]], 12)
        k.tube(P, np.linspace(rad, rad * .42, 12), BA, WOOD, "spine", max(4, 9 - dep * 2), raw=True, ridges=bark)
        if dep < 2:
            for i in range(3 if dep == 0 else 2): j = [5, 8, 11][i] if dep == 0 else [6, 11][i]; nd = d + unit(rg.random(3) - [.5, .35, .55]) * .95; nd[2] = min(nd[2], .25); branch(P[j], nd, L * (.55 + .15 * rg.random()), rad * .5, dep + 1, seed * 3 + i + 1)
        if dep >= 1:
            for i in range(6): j = 4 + int(rg.random() * 8); dd = unit(rg.random(3) - [.5, .4, .5]) + d * .3; leafy(k, P[j], dd, .052 + .026 * rg.random(), LF if rg.random() < .6 else LG if rg.random() < .8 else 0xc88a34, "spine")
    for q in (1, -1): branch(trunk[-2], [q * .85, .75, -.10], .27, .030, 0, 5 + q); branch(trunk[-5] + [q * .02, 0, 0], [q * 1.1, .15, -.15], .20, .022, 0, 15 + q)
    branch(trunk[-1], [.05, 1, -.25], .22, .024, 0, 33)
    # Oco com coruja.
    o = c + [.004, .115, -.090]; k.ring(o, .034, .012, BA, WOOD, "spine", None, 22, 7, oval=1.25, ridges=lambda t, a: 1 + .15 * np.sin(t * 40)); k.extrude(CIRC(.032, 18, .040), o + [0, 0, .012], .004, 0x140e0a, WOOD, "spine", YB)
    k.ball(o + [0, -.010, .000], (.022, .028, .016), 0x9a7a52, PELT, "spine", seg=12)
    for q in (1, -1): k.extrude(CIRC(.0105, 14), o + [q * .0095, .002, -.014], .003, 0xe8d8b0, BONE, "spine", YB); k.ball(o + [q * .0095, .002, -.0175], .0058, 0xffc02a, GLOW, "spine", seg=7); k.horn([o + [q * .010, .012, -.006], o + [q * .020, .032, -.008]], .007, 0x7a5a38, None, "spine", PELT, rings=0, n=5, segs=5)
    k.horn([o + [0, -.004, -.017], o + [0, -.014, -.021]], .004, 0x2a2018, None, "spine", rings=0, n=5, segs=5)
    # Raízes que abraçam o corpo pela cintura e pelo peito.
    for q in (1, -1):
        for g, (y0, y1, y2) in enumerate(((.03, .02, .05), (.16, .20, .14), (.28, .36, .30))):
            a = np.linspace(PI, PI - q * 2.6, 22); y = np.interp(np.linspace(0, 1, 22), [0, .5, 1], [y0, y1, y2]); k.tube(T(a, y, .012 + .006 * np.sin(np.linspace(0, 14, 22))), np.linspace(.019, .004, 22), BA, WOOD, "body", 8, raw=True, ridges=bark)
    for i in range(16):
        a0 = (i + .5) / 16 * TAU; L = .14 + .14 * noise(i * 2.7); P = [S(a0, .02, .02), S(a0 + .15 * math.sin(i), -L * .4, .034), S(a0 - .15 * math.sin(i * 2), -L * .8, .026), S(a0 + .1, -L * 1.1, .040)]; k.tube(P, [.012, .009, .006, .001], BA, WOOD, "body", 6, 12, ridges=bark)
        if i % 2: leafy(k, P[2], [math.sin(a0), .4, math.cos(a0)], .045, LG, "body")
    # Ombros: musgo, cogumelos à esquerda, flores à direita.
    for q in (1, -1):
        J = r["shoulderL"] * np.array([q, 1, 1]); B = PAD if q > 0 else PADR; m = dome(J + np.array([q * .006, .006, 0]), (.112, .100, .122), (q * .8, 1, 0)); k.plate(CIRC(.95, 28, .85), m, BA, WOOD, B, .012, .006, .006, MS, PELT, relief=lambda u, v: .007 * np.sin(v * 30 + np.sin(u * 7) * 2))
        for i in range(30): u, v = (rng.random(2) - .5) * 1.5; leafy(k, m(u, v, .006), unit(m(u, v, .1) - m(u, v, 0.)) + (rng.random(3) - .5) * 1.6, .020 + .014 * rng.random(), MS if i % 3 else LF, B, w=.5)
        if q > 0:
            for u, v, h, s in ((0, .15, .085, .046), (-.42, .0, .055, .032), (.40, .05, .062, .036), (.12, -.35, .040, .026), (-.2, .45, .045, .026)):
                p = m(u, v, 0); d = unit(unit(m(u, v, .1) - m(u, v, 0.)) + [0, .9, 0]); X = unit(np.cross(d, [0, 0, 1])); R = np.stack([X, d, np.cross(X, d)], 1)
                k.tube([p, p + d * h], [s * .34, s * .22], 0xd8cbb0, FLESH, B, 8, 4); lathe(k, [(s * .62, s * .10), (s * .56, s * .45), (s * .36, s * .82), (s * .05, s), (-.004, s * .92), (.002, s * .3)], p + d * h, lambda V: np.where((noise(np.round(V[:, 0] * 60) * 3 + np.round(V[:, 2] * 60) * 7) > .8)[:, None], srgb(0xf0e4cc), srgb(0xb0382a)), (.35, 0, 0, 0), B, R, 16)
        else:
            for i in range(7):
                u, v = [(0, .2), (-.45, .1), (.42, .1), (-.2, -.35), (.25, -.35), (-.15, .55), (.3, .5)][i]; p = m(u, v, .014); n = unit(m(u, v, .1) - m(u, v, 0.)); R = ground(b, n); s = .026 + .010 * noise(i * 3)
                for e in range(6): a = e / 6 * TAU; d = R @ np.array([math.cos(a), math.sin(a), .35]); k.feather(p, p + d * s, s * .42, [0xe8dff0, 0x9a6ad0, 0xe8a0b8][i % 3], None, B, normal=n, curl=.16, n=4, surf=SILK, thick=.002)
                k.ball(p + n * .006, .0075, 0xffc83a, EMBER, B, seg=7)
    k.gem(T(0., .33, .024), .017, .014, 0x9cff6a, "spine", n=5, setting=0x8a6a3a)


def totem(k, p, kind, s):
    """Um andar do totem, olhando para trás (−z)."""
    p = np.asarray(p, float); RD, TL, WH, BK, WD = 0xa8321e, 0x1f7a78, 0xe8dcc0, 0x1c1614, 0x8a5630
    lathe(k, [(.050, .040), (.046, .050), (-.046, .050), (-.050, .040)], p, WD, WOOD, "spine", seg=14); W = lambda x, y, z: p + np.array([x, y, -z])
    for q in (1, -1): k.ball(W(q * .022, .016, .046), (.0135, .0135, .008), WH, WOOD, "spine", seg=10); k.ball(W(q * .022, .015, .054), .0062, 0x5affd8, GLOW, "spine", seg=7); k.tube([W(q * .005, .034, .050), W(q * .024, .036, .052), W(q * .042, .024, .040)], [.007, .008, .005], [RD, TL, 0xd89a2a][kind], LACQ, "spine", 6, 8)
    if kind == 0:   # urso
        k.ball(W(0, -.012, .054), (.020, .015, .020), WD, WOOD, "spine", seg=10); k.ball(W(0, -.004, .074), .0075, BK, LACQ, "spine", seg=7); k.tube([W(-.026, -.034, .046), W(0, -.030, .056), W(.026, -.034, .046)], .0065, RD, LACQ, "spine", 6, 8)
        for q in (1, -1): k.ball(W(q * .044, .046, .006), (.017, .017, .010), WD, WOOD, "spine", seg=9); k.horn([W(q * .013, -.032, .056), W(q * .014, -.050, .058)], .005, WH, None, "spine", rings=0, n=5, segs=6)
    elif kind == 1:   # rã
        k.tube([W(-.044, -.012, .030), W(-.020, -.024, .052), W(0, -.022, .057), W(.020, -.024, .052), W(.044, -.012, .030)], .0085, RD, LACQ, "spine", 7, 14); k.tube([W(0, -.028, .056), W(0, -.048, .066), W(.004, -.066, .058)], [.009, .008, .006], 0xd84a4a, LACQ, "spine", 7, 8)
        for q in (1, -1): k.ball(W(q * .030, .046, .020), .016, TL, LACQ, "spine", seg=10); k.tube([W(q * .048, -.030, .010), W(q * .072, -.010, .010), W(q * .060, -.044, .030)], [.010, .010, .007], TL, LACQ, "spine", 7, 10)
    else:   # águia de asas abertas
        k.horn([W(0, .008, .048), W(0, .004, .082), W(0, -.022, .092)], .015, 0xe0a02e, BK, "spine", LACQ, rings=0, n=12, segs=9)
        for q in (1, -1):
            for i in range(9): a = .62 - i * .13; k.feather(W(q * .040, .024 - .006 * i, .0), W(q * (.040 + math.cos(a) * (.24 - .012 * i)), .024 - .006 * i + math.sin(a) * .22, .022), .023, [RD, WH, TL][i % 3], BK, "spine", normal=(0, 0, -1), n=6, surf=LACQ, thick=.005)


def xama(k):
    """Voz dos ancestrais: totem de três espíritos às costas, cocar de penas, tambor e máscara de ombro."""
    b = k.b; r, T, S = ALL(b); RD, TL, WH, BK, WD, OC = 0xa8321e, 0x1f7a78, 0xe8dcc0, 0x1c1614, 0x6a4226, 0xd89a2a
    c = T(PI, .06, .080)
    for i, kd in enumerate((0, 1, 2)): totem(k, c + [0, .105 * i, 0], kd, 1)
    for y in (-.054, .0525, .1575): k.ring(c + [0, y, 0], .046, .009, 0xb99a62, WOOL, "spine", rot(PI / 2, 0, 0), 26, 6, ridges=lambda t, a: 1 + .2 * np.sin(t * 150 + a))
    # Cocar aberto atrás da cabeça.
    h = np.array([0, r["head"][1] - .02, -.130])
    for lay in range(2):
        n = 19 - 4 * lay
        for i in range(n):
            a = (i - (n - 1) / 2) * (3.5 / n); d = np.array([math.sin(a), math.cos(a) * .95 + .10, -.22 + .10 * lay]); L = (.32 - .10 * lay) * (1 - .10 * abs(a)); p0 = h + d * .070 + [0, 0, .012 * lay]
            k.feather(p0, p0 + d * L, .024 - .004 * lay, WH if lay == 0 else TL, (BK if i % 2 else RD) if lay == 0 else OC, "spine", normal=(0, 0, 1), n=8, curl=.10, thick=.003, split=.2)
            k.ball(p0 + d * .010, (.010, .013, .008), RD if i % 2 else OC, SILK, "spine", seg=7)
    k.tube([h + np.array([math.sin(a) * .078, math.cos(a) * .074, .016]) for a in np.linspace(-1.85, 1.85, 24)], .015, 0x7a4a2a, HIDE, "spine", 7, raw=True, flat=.6)
    # Ombro esquerdo: máscara ritual com juba de palha. Direito: crânio de búfalo pequeno e penas.
    J = r["shoulderL"]; o = J + np.array([.085, .040, .015]); R = rot(-.25, 1.15, 0); W = lambda x, y, z: o + R @ np.array([x, y, z], float)
    k.plate([(0, .105), (.045, .092), (.062, .045), (.055, -.020), (.030, -.075), (0, -.095), (-.030, -.075), (-.055, -.020), (-.062, .045), (-.045, .092)], bent(o, R, 9, 3), WD, WOOD, PAD, .012, .010, .006, OC, LACQ, n=30, rings=5)
    for q in (1, -1):
        k.plate([(q * .010, .026), (q * .030, .040), (q * .050, .028), (q * .030, .014)], bent(o, R, 9, 3), 0x5affd8, GLOW, PAD, .004, .005, .002, BK, LACQ, lift=.010, n=14, rings=2, back=False)
        for j in range(3): k.filigree(bent(o, R, 9, 3), [[(q * .018, -.002 - .014 * j), (q * .048, .006 - .016 * j)]], [WH, RD, WH][j], .0042, LACQ, PAD, .012, n=5, segs=5, taper=False)
    k.tube([W(0, .075, .014), W(0, .03, .030), W(0, -.012, .036)], [.007, .009, .013], WD, WOOD, PAD, 8, 8); k.ring(W(0, -.048, .018), .015, .0065, RD, LACQ, PAD, R, 16, 6, oval=1.2)
    for i in range(30): a = i / 30 * TAU; d = R @ np.array([math.cos(a) * .058, math.sin(a) * .098, -.004]); k.feather(o + d, o + d * (1.75 + .3 * noise(i)) + R @ np.array([0, -.015, -.012]), .011, 0xc8a456, 0x8a6a30, PAD, normal=R[:, 2], n=4, surf=PELT, thick=.003)
    m = dome(r["shoulderR"] + np.array([-.006, .004, 0]), (.106, .096, .116), (-.8, 1, 0)); k.plate([(-.9, .0), (-.5, .6), (.5, .6), (.9, .0), (.5, -.5), (-.5, -.5)], m, 0x7a4a2a, HIDE, PADR, .010, .012, .005, OC, SILK, relief=lambda u, v: .002 * np.sin(u * 40))
    s = Sdf((-.05, -.08, -.03), (.05, .06, .05), 54); s.ell((0, .015, 0), (.034, .030, .024), .008); s.cap((0, 0, .008), (0, -.058, .012), .022, .013, .015); s.ell((.022, .004, .018), (.010, .010, .012), .003, cut=True, both=True); s.ell((.007, -.052, .022), (.004, .010, .006), .002, cut=True, both=True)
    V, F = s.mesh(800); R = rot(-.45, -1.0, 0); o = m(0, .05, .012); k.solid(V, F, o, bonec(V), BONE, PADR, R, scale=1.15)
    for q in (1, -1): k.horn([o + R @ np.array(x) for x in [(.032 * q, .030, 0), (.080 * q, .030, .008), (.115 * q, .065, .012), (.110 * q, .110, .010)]], .015, 0xb8a888, BK, PADR, rings=6, n=18, segs=8)
    for i in range(6): p = m(-.75 + .3 * i, -.45, .004); k.chain([p, p + [-.012, -.045, 0]], .004, OC, GOLD, PADR, n=4, segs=4); k.feather(p + [-.012, -.045, 0], p + [-.022, -.140 - .02 * (i % 2), 0], .014, [WH, TL, RD][i % 3], BK, PADR, normal=(-1, 0, 0), n=5)
    # Tambor no quadril e colar de contas e ossos.
    p = S(1.05, -.08, .055); R = ground(b, p * [1, 0, 1]); k.tube([p - R[:, 2] * .030, p, p + R[:, 2] * .030], [.066, .072, .066], RD, WOOD, "body", 24, 5)
    k.extrude(CIRC(.064, 26), p + R[:, 2] * .030, .004, 0xe2cfa4, HIDE, "body", R); k.ring(p + R[:, 2] * .030, .066, .007, OC, WOOL, "body", R, 30, 6)
    for i in range(12): a = i / 12 * TAU; d = R @ np.array([math.cos(a), math.sin(a), 0]); d2 = R @ np.array([math.cos(a + .26), math.sin(a + .26), 0]); k.tube([p + d * .070 + R[:, 2] * .028, p + d2 * .070 - R[:, 2] * .028], .0026, WH, WOOL, "body", 4, 2)
    k.filigree(flatmap(p + R[:, 2] * .035, R), [[(math.cos(a) * .022, math.sin(a) * .022) for a in np.linspace(0, TAU, 12)], [(-.044, 0), (-.022, 0)], [(.022, 0), (.044, 0)], [(0, .022), (0, .044)], [(0, -.022), (0, -.044)]], TL, .0032, GLOW, "body", n=22, segs=4, taper=False)
    for lay in range(3):
        a = np.linspace(-1.25, 1.25, 19); P = T(a, .395 - (.05 + .038 * lay) * np.cos(a), .012)
        for i, q in enumerate(P): k.ball(q, .0085, [TL, OC, RD][(i + lay) % 3], LACQ, "spine", seg=6)
        if lay == 2:
            for i in range(2, 17, 2): k.horn([P[i], P[i] + [0, -.045, .006]], .008, WH, 0x8a7a58, "spine", rings=0, n=6, segs=6)
    for i in range(20): a0 = (i + .5) / 20 * TAU; p = S(a0, .0, .030); k.feather(p, S(a0, -.15 - .05 * (i % 2), .050), .021, [WH, RD, TL, OC][i % 4], BK, "body", normal=unit(p * [1, 0, 1]), n=6)
    belt(k, .024, .022, 0x7a4a2a, .022, HIDE, .5)
