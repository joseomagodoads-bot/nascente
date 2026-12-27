"""Conjuntos exclusivos, parte 2: lâminas, distância e os primeiros magos."""
from classes_a import PAD, PADR, back, lames, belt, skull, bonec
from forja import *

ALL = lambda b: (b.rest, b.torso(), b.skirt())


def ground(b, n):
    """Eixos locais numa superfície: frente n, para cima perto de y."""
    n = unit(np.asarray(n, float)); X = unit(np.cross([0, 1, 0], n)); return np.stack([X, np.cross(n, X), n], 1)


def monge(k):
    """Oito portões: rosário colossal que gira no corpo, sino de bronze às costas e braceletes de ferro."""
    b = k.b; r, T, S = ALL(b)
    WD, BZ, SF = 0x4a2616, 0xa8753a, 0xb5571f
    # Rosário de contas grandes, do ombro esquerdo ao quadril direito, frente e costas.
    n = 26
    a = np.arange(n) / n * TAU
    front = np.cos(a)
    ang = np.where(np.abs(front) >= 0, a, a)
    yy = .235 + .185 * np.sin(a + .15)
    P = T(a, yy, .030); P2 = T(a, np.clip(yy + .05, .06, .42), .030); P[:, [0, 2]] = np.maximum(np.abs(P[:, [0, 2]]), np.abs(P2[:, [0, 2]])) * np.sign(P[:, [0, 2]])
    P[:, 0] = np.clip(P[:, 0], -.150, .150); P[:, 2] += .012 * np.sign(P[:, 2])
    for i, p in enumerate(P):
        big = i % 6 == 0
        nrm = unit(p * np.array([1, 0, 1]))
        k.ball(p, .031 if big else .0215, BZ if big else WD, GOLD if big else LACQ, "body", ground(b, nrm), 14)
        if big:
            k.ring(p, .031, .004, 0x5a3a18, GOLD, "body", ground(b, nrm), 18, 5)
            k.filigree(flatmap(p + nrm * .030, ground(b, nrm)), [[(-.012, 0), (.012, 0)], [(0, -.013), (0, .013)], [(-.009, .009), (-.011, .003)], [(.009, -.009), (.011, -.003)]], 0xffd070, .0022, GLOW, "body", n=4, segs=4)
    q = P[int(n * .60)] if False else P[np.argmin(P[:, 1])]
    for i in range(9):
        t = (i - 4) * .0045
        k.tube([q + np.array([t * .4, -.025, 0]), q + np.array([t, -.07, .006]), q + np.array([t * 1.6, -.135 - .01 * noise(i), .004])], [.0035, .004, .002], SF, SILK, "body", 4, 5)
    # Sino de templo às costas, com alça de dragão e badalo.
    C = T(PI, .15, .100)
    prof = [(.105, .010), (.104, .030), (.092, .042), (.070, .050), (.030, .053), (-.020, .057), (-.060, .062), (-.082, .070), (-.092, .076), (-.090, .064), (-.060, .052)]
    t = np.linspace(0, TAU, 29)[:-1]
    V = np.vstack([np.stack([np.cos(t) * rr, np.full(28, y), np.sin(t) * rr], 1) for y, rr in prof]); F = []
    i = np.arange(28); j = (i + 1) % 28
    for m in range(len(prof) - 1):
        F += [np.stack([m * 28 + i, m * 28 + j, (m + 1) * 28 + i], 1), np.stack([m * 28 + j, (m + 1) * 28 + j, (m + 1) * 28 + i], 1)]
    F += [np.stack([np.zeros(26, int), i[2:], i[1:-1]], 1)]
    verd = lambda V: mix(BZ, BZ, 0) * np.ones((len(V), 1)) * (1 - .45 * smooth(noise(np.round(V[:, 0] * 90) + np.round(V[:, 1] * 70) * 3.1), .6, .9))[:, None] + srgb(0x3f7a68) * (.5 * smooth(noise(np.round(V[:, 0] * 90) + np.round(V[:, 1] * 70) * 3.1), .6, .9))[:, None]
    k.solid(V, np.vstack(F), C, verd, GOLD, "spine")
    for y, rr in ((.036, .050), (-.052, .062), (-.066, .066)):
        k.loop(C + np.stack([np.cos(t) * rr, np.full(28, y), np.sin(t) * rr], 1), .0035, shade(BZ, 1.2), GOLD, "spine", 5)
    for m in range(4):
        for g in range(3):
            a0 = m * PI / 2 + PI / 4 + (g - 1) * .28
            for y in (.018, -.002):
                k.ball(C + np.array([math.sin(a0) * .055, y, math.cos(a0) * .055]), .0055, shade(BZ, 1.15), GOLD, "spine", seg=6)
    k.tube([C + np.array([-.030, .098, 0]), C + np.array([-.026, .130, 0]), C + np.array([0, .146, 0]), C + np.array([.026, .130, 0]), C + np.array([.030, .098, 0])], [.011, .009, .012, .009, .011], shade(BZ, 1.1), GOLD, "spine", 8, 16, ridges=lambda t, a: 1 + .14 * np.sin(t * 50))
    k.tube([C + np.array([0, -.03, 0]), C + np.array([0, -.10, 0])], [.004, .004], WD, WOOD, "spine", 6, 3); k.ball(C + np.array([0, -.110, 0]), .018, WD, WOOD, "spine", seg=10)
    for sx in (1, -1):
        rope = [C + np.array([sx * .012, .140, .0]), C + np.array([sx * .07, .175, .05]), np.array([sx * .095, b.hip + .432, -.03]), np.array([sx * .10, b.hip + .432, .04]), T(sx * .75, .34, .010)]
        k.tube(rope, .0095, 0xb9a06a, WOOL, "spine", 6, 28, ridges=lambda t, a: 1 + .22 * np.sin(t * 150 + a))
    # Braceletes de ferro empilhados, como nos treinos do templo.
    A = b.limb("elbowL", "wristL"); a = np.linspace(0, TAU, 25)[:-1]
    for i in range(6):
        k.loop(A(a, np.full(24, .12 + .115 * i), .006), .0105, 0x5e5a56 if i % 2 else BZ, IRON if i % 2 else GOLD, "elbowL", 7, True)
    for i in range(3):
        U = b.limb("shoulderL", "elbowL"); k.loop(U(a, np.full(24, .46 + .10 * i), .007), .009, BZ if i % 2 else 0x5e5a56, GOLD, "shoulderL", 7, True)
    # Pétalas de lótus de pano no quadril, em duas camadas, e faixa com nó.
    for lay in range(2):
        for i in range(8 - lay):
            a0 = (i + .5 * lay) / 8 * TAU + .2; w = .40
            L = .19 + .05 * lay
            k.plate([(a0 - w * .55, .015), (a0 + w * .55, .015), (a0 + w * .62, -L * .5), (a0, -L * 1.25), (a0 - w * .62, -L * .5)], lambda u, v, o=0.: S(u, v, o + np.clip(-v, 0, 1) * .16), SF if lay == 0 else 0x7c2418, WOOL, "body", .004, .007, .004, 0xd89c4a, SILK, lift=.018 - .010 * lay + .004 * (i % 2), slot=S_DYE)
    ro = np.linspace(0, TAU, 61)[:-1]
    for ph in (0, PI):
        k.loop(T(ro, .035 + .008 * np.sin(ro * 16 + ph), .022 + .006 * np.cos(ro * 16 + ph)), .010, 0xb9a06a, WOOL, "body", 6)
    # Ombro direito nu: tatuagem de mantra em relevo aceso.
    U = b.limb("shoulderR", "elbowR")
    k.filigree(U, [[(a0, .18), (a0 + .5, .30), (a0 + .1, .44), (a0 + .6, .56)] for a0 in (-.6, .5, 1.6, 2.7, 3.8)], 0x8af0dc, .0028, GLOW, "shoulderR", .004, n=12, segs=4)
    # Coroa de três chamas de lótus na testa.
    H = b.skull(True)
    for i in (-1, 0, 1):
        p = H(np.array([i * .32]), np.array([1.05]), .003)[0]; R = ground(b, p - np.array([0, p[1], 0]))
        k.extrude([(0, -.012), (.010, .004), (.007, .020), (0, .036 - .009 * abs(i)), (-.007, .020), (-.010, .004)], p, .006, BZ, GOLD, "head", R, bev=.3)




def lanceiro(k):
    """Cavaleiro dragão azul: asas de aço e membrana presas às costas, elmo-dragão no ombro e saia de escamas."""
    b = k.b; r, T, S = ALL(b)
    BL, SV, GO, ME = 0x2c4f86, 0x99a2ae, 0xb98a40, 0x8c2f2a
    # Asas dobradas: três dedos cada, membrana com nervuras.
    for q in (1, -1):
        W = "wingL" if q > 0 else "wingR"
        B = r[W] + np.array([0, .0, -.05])
        elbow = B + np.array([q * .13, .20, -.06]); wrist = B + np.array([q * .20, .34, -.09])
        k.tube([B, B + np.array([q * .07, .09, -.05]), elbow, wrist], [.022, .020, .016, .013], BL, STEEL, W, 9, 14, ridges=lambda t, a: 1 + .08 * np.sin(t * 34))
        k.horn([wrist, wrist + np.array([q * .015, .05, .01]), wrist + np.array([-q * .010, .095, .03])], .014, SV, 0xe8eef4, W, STEEL, rings=0, segs=7, n=9)
        tips = [B + np.array([q * .46, .10, -.14]), B + np.array([q * .42, -.16, -.12]), B + np.array([q * .28, -.36, -.09]), B + np.array([q * .06, -.30, -.04])]
        root = [wrist, wrist, elbow, B]
        curves = []
        for i, (a0, t0) in enumerate(zip(root, tips)):
            mid = (a0 + t0) / 2 + np.array([q * (.045 - .02 * i), .055 - .015 * i, -.035])
            c = spline([a0, mid, t0], 16); curves.append(c)
            k.tube(c, np.linspace(.010, .003, 16), SV, STEEL, W, 6, raw=True)
            k.horn([t0, t0 + unit(t0 - mid) * .035], .005, SV, 0xf0f4f8, W, STEEL, rings=0, segs=5, n=5)
        for i in range(3):
            c0, c1 = curves[i], curves[i + 1]
            def memb(u, v, c0=c0, c1=c1, i=i):
                t = np.clip(v, 0, 1) * 15; f = np.floor(t).astype(int); g = np.minimum(f + 1, 15); w = (t - f)[..., None]
                A = c0[f] * (1 - w) + c0[g] * w; C = c1[f] * (1 - w) + c1[g] * w
                P = A * (1 - u[..., None]) + C * u[..., None]
                sag = (u * (1 - u) * 4)[..., None]
                return P + sag * (np.array([0, 0, 1.]) * .030 * v[..., None] - (P - B) * .16 * (v ** 3)[..., None])
            k.cloth(memb, 9, 14, ME, W, (.55, .02, .04, LEATHER), .003, slot=0, paint=lambda u, v, c: c * (.65 + .55 * abs(u - .5) * 2)[:, None] * (1.15 - .35 * v)[:, None])
    # Cabeça de dragão no ombro esquerdo.
    s = Sdf((-.08, -.075, -.09), (.08, .10, .17), 76)
    s.ell((0, .01, -.01), (.045, .044, .056), .01); s.cap((0, -.004, .03), (0, -.018, .118), .034, .021, .02); s.ell((.013, -.004, .125), (.010, .010, .012), .008, both=True)
    s.cap((.022, .032, .034), (.036, .036, -.020), .012, .012, .008, both=True); s.ell((.036, -.012, -.004), (.022, .030, .036), .014, both=True)
    s.cap((0, -.050, -.01), (0, -.060, .095), .024, .011, .012); s.ell((0, -.037, .085), (.028, .007, .060), .004, cut=True); s.ell((.028, .015, .042), (.010, .007, .011), .003, cut=True, both=True)
    for i in range(5): s.ell((0, .046 - .005 * i, -.03 + .030 * i), (.006, .010, .012), .004)
    V, F = s.mesh(1900); J = r["shoulderL"]; at = J + np.array([.045, .100, .020]); R = rot(-.05, .70, 0) * 1.45
    W_ = lambda *p: at + R @ np.array(p, float)
    c = srgb(BL) * (.75 + .6 * smooth(V[:, 1], -.04, .05))[:, None]; c = np.where((abs(V[:, 1] + .037) < .007)[:, None] & (V[:, 2] > .03)[:, None], srgb(0x5c1a18), c)
    k.solid(V, F, at, c, STEEL, PAD, R)
    for q in (1, -1):
        k.ball(W_(.026 * q, .015, .040), .007, 0x8fd4ff, GLOW, PAD, seg=8)
        k.horn([W_(.028 * q, .040, -.020), W_(.045 * q, .070, -.070), W_(.050 * q, .070, -.125), W_(.045 * q, .095, -.170)], .014, SV, 0xe8eef6, PAD, STEEL, rings=8, n=18)
        k.horn([W_(.050 * q, -.010, -.030), W_(.075 * q, -.008, -.065), W_(.080 * q, .010, -.105)], .010, SV, 0xe8eef6, PAD, STEEL, rings=5, n=11, segs=7)
        for i in range(6):
            for up in (0, 1):
                z = .118 - .013 * i; x = (.013 + .0022 * i) * q
                k.horn([W_(x, -.032 if up else -.044, z), W_(x, (-.046 if up else -.030), z + .003)], .0034, 0xe9e2cc, None, PAD, n=4, segs=5, rings=0)
    # Ombreiras de escamas grandes.
    for q in (1, -1):
        B = PAD if q > 0 else PADR; J = r["shoulderL"] * np.array([q, 1, 1])
        for row in range(5):
            m = dome(J + np.array([q * .006, -.006, 0]), (.104, .095, .118), (q, .95, 0)); n = 5 + (row % 2)
            for i in range(n):
                u = (i - (n - 1) / 2) * .34; v = .46 - .27 * row
                k.plate([(u - .19, v + .14), (u, v + .20), (u + .19, v + .14), (u + .17, v - .08), (u, v - .24), (u - .17, v - .08)], m, BL if (i + row) % 3 else shade(BL, 1.35), STEEL, B, .006, .005, .004, SV, STEEL, lift=.004 + .0035 * (4 - row), n=14, rings=2, back=False)
    # Quilha do peito e saia de escamas com cauda de placas.
    k.plate([(-.60, .385), (0, .415), (.60, .385), (.50, .20), (.26, .10), (0, .04), (-.26, .10), (-.50, .20)], T, BL, STEEL, "body", .012, .010, .003, SV, STEEL, rings=6, n=32, relief=lambda u, v: .010 * np.exp(-(u / .06) ** 2) + .004 * np.sin((v * 1. + abs(u) * .22) * 90) * (abs(u) > .08))
    k.gem(T(0., .33, .026), .017, .014, 0x6ab8ff, "spine", n=6, oval=1.4, setting=GO)
    for row in range(4):
        n = 13
        for i in range(n):
            a0 = (i + .5 * (row % 2)) / n * TAU
            if abs(math.sin(a0 / 2)) < .16 and row > 2: continue
            y0 = .02 - .055 * row
            k.plate([(a0 - .22, y0), (a0 + .22, y0), (a0 + .22, y0 - .045), (a0, y0 - .085), (a0 - .22, y0 - .045)], lambda u, v, o=0.: S(u, v, o), BL if (i + row) % 4 else shade(BL, 1.3), STEEL, "body", .006, .005, .003, SV if row == 3 else shade(BL, 1.5), STEEL, lift=.018 + .003 * row, n=12, rings=1, back=False)
    for y in (.045,): belt(k, y, .013, SV, .016, STEEL)
    A = b.limb("elbowL", "wristL")
    for i in range(4):
        p = A(np.array([PI / 2 + .2]), np.array([.08 + .24 * i]), .002)[0]
        k.horn([p, p + np.array([.035, .012, -.02]), p + np.array([.055, .05, -.045])], .012, SV, 0xe8eef6, "elbowL", STEEL, rings=0, segs=6, n=8, mirror=True)
    m = dome(r["shinL"] + np.array([0, 0, .014]), (.072, .080, .078), (0, .1, 1))
    k.plate([(-.7, .1), (-.35, .5), (0, 1.15), (.35, .5), (.7, .1), (.3, -.5), (0, -.9), (-.3, -.5)], m, BL, STEEL, "shinL", .010, .008, .006, SV, STEEL, sharp=True, mirror=True)


def duelista(k):
    """Rosa de aço: meia capa com alamares, colarinho em leque, rosas esculpidas e plumas no chapéu."""
    b = k.b; r, T, S = ALL(b)
    WI, GO, IV = 0x6e1830, 0xc89038, 0xddd2bd
    # Meia capa no ombro esquerdo, caindo em pregas até o joelho.
    y0 = r["cape0"][1]
    def mant(u, v):
        a = -.30 + 2.75 * u     # do peito, por fora do braço, até o meio das costas
        rad = .150 + .11 * v ** .8 + .016 * np.sin(u * 34) * smooth(v, .08, .7)
        cx = .070
        return np.stack([cx + np.sin(a) * rad * 1.02, y0 + .040 - v * .70 - .030 * np.sin(u * PI) * 0, np.cos(a) * rad * .82 - .02 - .06 * v * smooth(u, .4, 1)], -1)
    wM = lambda V: [("shoulderL", .30 * smooth(V[:, 0], .10, .22) * (1 - smooth(y0 - V[:, 1], .25, .6))), ("spine", .55 * (1 - smooth(y0 - V[:, 1], .1, .6)) + .12)] + [(n, w * .85) for n, w in cape_bones(b)(V)]
    k.cloth(mant, 45, 20, WI, wM, SILK, .005, GO, .05, S_DYE)
    lin = lambda u, v: mant(u, v)
    at = over(mant, 1); at = at if np.dot(at(.5, .5, .1) - at(.5, .5, 0.), [1, 0, 0]) > 0 else over(mant, -1)
    for i in range(7):
        u = .10 + .13 * i
        k.filigree(at, [[(u, .97), (u - .035, .86), (u + .03, .78), (u, .70)], [(u, .84), (u + .05, .82), (u + .04, .90)]], GO, .0032, GOLD, wM, .003, n=12, segs=5)
    # Dragona dourada com franja e alamares.
    J = r["shoulderL"]; m = dome(J + np.array([.006, .010, 0]), (.095, .082, .105), (.8, 1.2, 0))
    k.plate([(.85 * math.cos(a), .70 * math.sin(a)) for a in np.linspace(0, TAU, 21)[:-1]], m, GO, GOLD, PAD, .010, .013, .006, shade(GO, 1.2), relief=lambda u, v: .0022 * np.sin(np.arctan2(v, u) * 22) + .004 * np.exp(-((np.hypot(u, v) - .35) / .05) ** 2), rings=5)
    for i in range(23):
        a = -.2 - i / 22 * (PI - .4); p = m(.86 * math.cos(a), .72 * math.sin(a), .008)
        k.tube([p, p + np.array([.012, -.030, 0]), p + np.array([.014, -.078, 0])], [.0050, .0048, .0042], GO, GOLD, PAD, 5, 6, ridges=lambda t, a: 1 + .16 * np.sin(t * 40 + a))
    for i in range(3):
        p0 = m(.45, -.30, .012); p1 = T(np.array([.34]), np.array([.375 - .03 * i]), .020)[0]
        mid = (p0 + p1) / 2 + np.array([.02, -.035 - .03 * i, .085])
        k.tube([p0, mid, p1], .0050, GO, GOLD, lambda V: [("spine", 1.)], 6, 26, ridges=lambda t, a: 1 + .2 * np.sin(t * 90 + a))
    # Colarinho em leque de renda engomada.
    for lay in range(2):
        def ruff(u, v, lay=lay):
            a = PI + (u - .5) * 3.9; w = np.sin(u * 60) * .010 * v
            rad = .078 + (.105 - .02 * lay) * v
            return np.stack([np.sin(a) * rad, b.hip + .468 + .02 * lay + v * (.115 - .02 * lay) * (1 - .45 * abs(u - .5) * 2) + w, np.cos(a) * rad * .88 - .014], -1)
        k.cloth(ruff, 61, 6, IV if lay else WI, "spine", SILK, .003, GO if not lay else 0xf3ead8, .06, 0)
    # Rosas: pétalas em espiral, no ombro, no peito e no cinto.
    def rose(c, n, sz, bone, col=0xb01f3c):
        R = ground(b, n); c = np.asarray(c, float)
        for i in range(15):
            a = i * 2.4; f = (i + 1) / 15; rad = sz * (.18 + .72 * f)
            d = R @ np.array([math.cos(a), math.sin(a), 0]); nn = R[:, 2]
            q = c + d * rad * .55 + nn * sz * (.55 - .42 * f)
            up = unit(nn * (1.15 - f) + d * (.25 + f * .8))
            m = bent(q, np.stack([np.cross(up, d * -1 + nn * .2) / np.linalg.norm(np.cross(up, d * -1 + nn * .2)), up, unit(np.cross(np.cross(up, -d + nn * .2), up))], 1), -26 / (sz * 26), 0)
            w = sz * (.30 + .38 * f); h = sz * (.42 + .26 * f)
            k.plate([(-w * .5, -h * .5), (w * .5, -h * .5), (w, h * .25), (w * .5, h * .72), (0, h * .62), (-w * .5, h * .72), (-w, h * .25)], m, shade(col, .75 + .5 * f), SILK, bone, .0012, .003, .0015, shade(col, 1.25), SILK, n=10, rings=1, rimh=.001)
        for i in range(3):
            a = i * 2.1 + .5; d = R @ np.array([math.cos(a), math.sin(a), 0])
            k.feather(c + d * sz * .5, c + d * sz * 1.55 - R[:, 2] * sz * .1, sz * .36, 0x2f5a30, 0x5c8a44, bone, normal=R[:, 2], surf=SILK, n=6)
    rose(m(-.1, .05, .012), (.55, 1, .25), .044, PAD); rose(m(.42, .10, .012), (.7, .6, .8), .030, PAD, 0xd9cfc0)
    p = T(-.42, .335, .012); rose(p, p * np.array([1, 0, 1]), .030, "spine")
    p = T(.55, .035, .016); rose(p, p * np.array([1, 0, 1]), .034, "body")
    # Faixa e laço no quadril, com pontas compridas.
    belt(k, .032, .018, WI, .012, SILK, .4)
    for i, (a0, L) in enumerate([(-.95, .40), (-1.25, .52)]):
        sash = lambda u, v, a0=a0, L=L: S(a0 + (u - .5) * .26 * (1 + v), .03 - v * L, .022 + .014 * np.sin(v * 7 + u * 3 + i) + .02 * v)
        k.cloth(sash, 7, 14, WI, "body", SILK, .004, GO, .16, S_DYE)
    # Plumas de avestruz no tricórnio.
    H = b.skull(True); p = H(np.array([-.95]), np.array([.92]), .002)[0]
    for i in range(4):
        path = spline([p, p + np.array([-.03, .11 + .02 * i, -.05 - .02 * i]), p + np.array([-.02 + .02 * i, .135 + .02 * i, -.17 - .03 * i]), p + np.array([.0 + .03 * i, .04 + .03 * i, -.27 - .02 * i])], 24)
        T_ = unit(np.gradient(path, axis=0))
        for j in range(2, 24):
            for sd in (1, -1):
                d = unit(np.cross(T_[j], [0, 1, 0])) * sd; L = .042 * math.sin((j / 24) ** .7 * PI * .92) + .012
                k.feather(path[j], path[j] + d * L + T_[j] * L * .7 + np.array([0, -.010, 0]), .0065, [IV, WI, IV, 0xa8304c][i], None, "head", normal=(0, 1, 0), curl=-.25, n=4, surf=(.8, 0, 0, FUR), slot=0)
        k.tube(path, np.linspace(.003, .001, 24), 0xcdbf9f, BONE, "head", 4, raw=True)
    k.gem(p, .013, .009, 0xff4060, "head", ground(b, p - np.array([0, p[1], 0])), n=8, setting=GO)


def gladiador(k):
    """Campeão da arena: górgona no peito, manica de anéis, galero curvo, crina de guerra e rede de troféus."""
    b = k.b; r, T, S = ALL(b)
    BZ, RD, LE = 0x9a6a34, 0x8f1f1c, 0x4a2a1a
    # Galero: escudo de ombro alto e curvo, com louros e golfinhos em relevo.
    J = r["shoulderL"]
    m = bent(J + np.array([.070, .060, .0]), np.stack([[0, 0, -1.], unit([-.35, 1, 0]), unit([1, .35, 0])], 1), 6.5, 2.0)
    k.plate([(-.130, -.115), (-.150, .02), (-.135, .13), (-.05, .185), (.05, .185), (.135, .13), (.150, .02), (.130, -.115), (0, -.150)], m, BZ, GOLD, PAD, .012, .014, .006, shade(BZ, 1.35), n=34, rings=6, relief=lambda u, v: .005 * np.exp(-((np.hypot(u, v - .02) - .095) / .008) ** 2))
    for sd in (1, -1):
        for i in range(9):
            a = -1.2 + .29 * i; c = np.array([math.cos(a) * .083 * sd, .02 + math.sin(a) * .083])
            p0 = m(c[0], c[1], .016); p1 = m(c[0] * (1.30 if i % 2 else .74), .02 + (c[1] - .02) * (1.30 if i % 2 else .74) + .016, .020)
            k.feather(p0, p1, .0095, shade(BZ, 1.45), shade(BZ, 1.1), PAD, normal=m(0, 0, .1) - m(0, 0, 0), surf=GOLD, n=5, thick=.004)
    # Touro de bronze no centro do galero.
    s = Sdf((-.05, -.05, -.02), (.05, .05, .05), 52)
    s.ell((0, .010, 0), (.026, .024, .020), .008); s.ell((0, -.018, .016), (.015, .018, .017), .012); s.ell((0, -.032, .022), (.014, .009, .011), .006)
    V, F = s.mesh(700); Rm = np.stack([[0, 0, -1.], unit([-.35, 1, 0]), unit([1, .35, 0])], 1); c = m(0, .02, .016)
    k.solid(V, F, c, shade(BZ, 1.4), GOLD, PAD, Rm, scale=1.25)
    for q in (1, -1):
        k.horn([c + Rm @ np.array(p) for p in [(.024 * q, .022, .008), (.050 * q, .030, .016), (.056 * q, .058, .022)]], .009, 0xe3d5b2, 0x5a3a20, PAD, n=9, segs=7, rings=0)
        k.ball(c + Rm @ np.array([.016 * q, .010, .023]), .0038, 0xff5a2a, GLOW, PAD, seg=6)
    # Manica: doze anéis de aço no braço direito.
    U, A = b.limb("shoulderR", "elbowR"), b.limb("elbowR", "wristR")
    for i in range(6):
        k.plate([(-1.5, .12 + .15 * i), (0, .07 + .15 * i), (1.5, .12 + .15 * i), (1.45, .26 + .15 * i), (0, .30 + .15 * i), (-1.45, .26 + .15 * i)], lambda u, v, o=0.: U(u - PI / 2, v, o), 0x8a8580, STEEL, "shoulderR", .006, .006, .003, BZ, lift=.010 + .002 * (6 - i), n=22, rings=2)
        if i < 5: k.plate([(-1.5, .06 + .17 * i), (0, .02 + .17 * i), (1.5, .06 + .17 * i), (1.45, .22 + .17 * i), (0, .26 + .17 * i), (-1.45, .22 + .17 * i)], lambda u, v, o=0.: A(u - PI / 2, v, o), 0x8a8580, STEEL, "elbowR", .006, .006, .003, BZ, lift=.008 + .002 * (5 - i), n=22, rings=2)
    # Górgona no peito: rosto e serpentes.
    s = Sdf((-.05, -.06, -.02), (.05, .06, .05), 60)
    s.ell((0, 0, -.004), (.034, .042, .026), .008); s.ell((0, -.006, .022), (.007, .013, .010), .006); s.cap((.005, .013, .020), (.026, .014, .012), .005, .004, .004, both=True); s.ell((.014, .004, .022), (.007, .004, .008), .002, cut=True, both=True)
    s.ell((0, -.024, .020), (.013, .006, .010), .003, cut=True); s.ell((.02, -.012, .012), (.011, .012, .010), .008, both=True)
    V, F = s.mesh(1000); c = T(0., .30, .012); k.solid(V, F, c, shade(BZ, 1.3), GOLD, "spine", scale=1.2)
    k.ring(c, .070, .006, BZ, GOLD, "spine", None, 36, 6, oval=1.05); k.plate([(.072 * math.cos(a), .074 * math.sin(a)) for a in np.linspace(0, TAU, 25)[:-1]], flatmap(c + np.array([0, 0, -.018])), shade(BZ, .7), GOLD, "spine", .008, .006, .010, BZ)
    for q in (1, -1): k.ball(c + np.array([.0168 * q, .005, .024]), .0042, 0xb8ff6a, GLOW, "spine", seg=6)
    for i in range(12):
        a = i / 12 * TAU + .26; d = np.array([math.sin(a), math.cos(a), 0]); sd = np.array([d[1], -d[0], 0])
        k.tube([c + d * .034 + [0, 0, .010], c + d * .054 + sd * .012 + [0, 0, .026], c + d * .070 - sd * .008 + [0, 0, .024], c + d * .088 + sd * .006 + [0, 0, .036]], [.0068, .0062, .0052, .0072, .003], lambda t, a: srgb(BZ) * (1.2 + .3 * np.sin(t * 40))[:, None], GOLD, "spine", 6, 16)
    for q in (1, -1):
        for i in range(2):
            c2 = T(q * (.50 + .1 * i), .345 - .12 * i, .012); k.extrude([(math.cos(a) * .026, math.sin(a) * .026) for a in np.linspace(0, TAU, 21)[:-1]], c2, .008, BZ, GOLD, "body", ground(b, c2 * [1, 0, 1]), bev=.2, dome=.008); k.extrude(star(6, .017, .009), c2 + ground(b, c2 * [1, 0, 1])[:, 2] * .012, .005, shade(BZ, 1.5), GOLD, "body", ground(b, c2 * [1, 0, 1]))
            k.tube([c2, T(q * .28, .335 - .06 * i, .012), c], .006, LE, HIDE, "spine", 6, 10, flat=.5)
    # Pteruges: tiras de couro com pontas de bronze, duas camadas.
    for lay in range(2):
        n = 18
        for i in range(n):
            a0 = (i + .5 * lay) / n * TAU; L = .185 + .05 * lay; w = .125
            st = lambda u, v, a0=a0, L=L, w=w, lay=lay: S(a0 + (u - .5) * w * 2, .02 - v * L, .026 - .009 * lay + .03 * v)
            k.cloth(st, 3, 6, LE if lay else RD, "body", HIDE, .006, None)
            m2 = over(st, -1); k.plate([(0.05, .84), (.95, .84), (.95, 1.0), (.5, 1.14), (.05, 1.0)], m2, BZ, GOLD, "body", .003, .003, .002, n=10, rings=1, sharp=True)
            if not lay: k.ball(m2(.5, .35, .006), .0065, BZ, GOLD, "body", seg=6)
    belt(k, .040, .024, LE, .010, HIDE, .4); 
    for i in range(9):
        a0 = (i - 4) * .33; c2 = T(a0, .040, .022); k.extrude([(-.013, -.018), (.013, -.018), (.013, .018), (-.013, .018)], c2, .007, BZ, GOLD, "body", ground(b, c2 * [1, 0, 1]), bev=.25)
    # Crina de guerra vermelha: do elmo às costas.
    H = b.skull(True)
    for i in range(30):
        t = i / 29; th = .55 - t * 2.1
        d = np.array([0, math.cos(th), math.sin(th)])
        base = H(np.array([0. if th > 0 else PI]), np.array([abs(th)]), .0)[0]
        L = .115 + .045 * math.sin(t * PI)
        for x in (-.010, 0, .010):
            k.feather(base + [x, 0, 0], base + d * L + np.array([x * 2.2, 0, -.03 - .03 * t]), .012, RD, 0xc4482c, "head", normal=(1, 0, 0), curl=.10 * (1 if x >= 0 else -1), n=5, surf=PELT, thick=.003)
    k.tube([H(0. if q > 0 else PI, abs(q), .004) for q in np.linspace(.62, -1.6, 14)], .012, BZ, GOLD, "head", 7, 20)
    # Capa curta de rede com troféus de bronze nas costas.
    bk = back(b, .16, .20, .55, .010, 7, -.150, .03, .03)
    w = cape_bones(b); at = over(bk, -1)
    N = 9
    for i in range(N):
        for sg in (1, -1):
            u0 = i / (N - 1); u1 = u0 + sg * .55
            t = np.linspace(0, 1, 18); uu = u0 + (u1 - u0) * t; uu = np.abs(((uu + 1) % 2) - 1) if False else 1 - np.abs(1 - np.abs(uu) % 2)
            k.tube(at(uu, t, .004 * sg), .0035, 0xb09a6a, WOOL, w, 4, raw=True)
    k.cloth(bk, 19, 12, RD, w, WOOL, .005, BZ, .08, S_DYE, tatter=.10)
    for i in range(7):
        p = at(i / 6, 1.0, 0); k.ball(p + np.array([0, -.014, 0]), (.009, .016, .009), 0x6a6660, IRON, w, seg=8)
