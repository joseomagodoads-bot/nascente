"""Conjuntos exclusivos, parte 3: caça, máquina e magia. Cada classe carrega às costas o seu próprio monumento."""
from classes_a import PAD, PADR, back, lames, belt, skull, bonec
from classes_b import ALL, ground
from forja import *

CIRC = lambda r, n=24, ry=None: [(math.cos(a) * r, math.sin(a) * (ry or r)) for a in np.linspace(0, TAU, n + 1)[:-1]]
YB = rot(0, PI, 0)


def lathe(k, prof, C, color, surf=GOLD, bone="spine", R=None, seg=20, slot=0, flute=0., nf=8):
    """Sólido de torno. Perfil de cima para baixo: (altura, raio)."""
    t = np.linspace(0, TAU, seg + 1)[:-1]; fl = 1 + flute * np.cos(t * nf)
    V = np.vstack([np.stack([np.cos(t) * r * fl, np.full(seg, y), np.sin(t) * r * fl], 1) for y, r in prof] + [[[0, prof[0][0], 0]], [[0, prof[-1][0], 0]]])
    i = np.arange(seg); j = (i + 1) % seg; F = []; m = len(prof)
    for a in range(m - 1):
        F += [np.stack([a * seg + i, a * seg + j, (a + 1) * seg + i], 1), np.stack([a * seg + j, (a + 1) * seg + j, (a + 1) * seg + i], 1)]
    F += [np.stack([np.full(seg, m * seg), j, i], 1), np.stack([np.full(seg, m * seg + 1), (m - 1) * seg + i, (m - 1) * seg + j], 1)]
    k.solid(V, np.vstack(F), C, color, surf, bone, R, slot=slot)


def crystal(k, p, d, L, r, color, tip=None, bone="spine", surf=ICE, n=6, seed=0, base=.75, flat=1.):
    """Prisma facetado com ponta assimétrica."""
    d = unit(np.asarray(d, float)); X = unit(np.cross(d, [.13, .2, 1.])); Y = np.cross(d, X); p = np.asarray(p, float)
    a = np.arange(n) / n * TAU + seed; q = 1 + .22 * (noise(a * 7 + seed) - .5)
    ring = lambda h, s: p + d * h + (X * (np.cos(a) * q * s)[:, None] + Y * (np.sin(a) * q * s * flat)[:, None])
    top = p + d * L + X * r * .25 * math.sin(seed * 5); mid = ring(L * .74, r) + d * ((noise(a * 3 + seed) - .5) * L * .12)[:, None]
    P = np.vstack([ring(0, r * base), mid, [top], [p]]); i = np.arange(n); j = (i + 1) % n
    F = np.vstack([np.stack([i, j, n + i], 1), np.stack([j, n + j, n + i], 1), np.stack([n + i, n + j, np.full(n, 2 * n)], 1), np.stack([j, i, np.full(n, 2 * n + 1)], 1)])
    Q = P[F].reshape(-1, 3); t = np.clip(((Q - p) @ d) / L, 0, 1)[:, None]
    C = srgb(color) * (1 - t) + srgb(tip or color) * t; C = C * np.repeat(.75 + .6 * noise(np.arange(len(F)) * 3.7 + seed), 3)[:, None]
    G = np.arange(len(Q)).reshape(-1, 3)
    if np.einsum("ij,ij->i", Q[G[:, 0]] - p, np.cross(Q[G[:, 1]] - p, Q[G[:, 2]] - p)).sum() < 0: G = G[:, ::-1]
    k.add(Q, G, C, surf, bone)


def arqueiro(k):
    """Guardião da mata: falcão no ombro, manto de folhas vivas, broche de galhada e vinhas nos braços."""
    b = k.b; r, T, S = ALL(b); GR, OL, AU, WD = 0x3f5a26, 0x6f7a2c, 0xb86a24, 0x5a3c22
    # Manto de folhas: sete fileiras, do outono nas pontas ao verde nos ombros.
    bk = back(b, .165, .25, .74, .012, 8, -.135, .05, .035); w = cape_bones(b); at = over(bk, -1)
    k.cloth(bk, 17, 16, 0x26321a, w, WOOL, .004, None, 0, S_DYE)
    for row in range(8, -1, -1):
        n = 9 + row % 2
        for i in range(n):
            u = (i + .5 * (1 - row % 2)) / (n - .5) + .02 * (noise(i * 3 + row) - .5); v = .01 + row * .108
            t = row / 8 + .3 * (noise(i + row * 7.) - .5); c = mix(GR, OL, min(1, max(0, t * 1.6))) if t < .55 else mix(OL, AU, min(1, (t - .55) * 2.2))
            p0 = at(min(max(u, 0), 1), v, .010); p1 = at(min(max(u + .05 * (noise(i * 9 + row) - .5), 0), 1.), v + .20, .026 + .012 * noise(i * 5. + row))
            nn = at(.5, v, .02) - at(.5, v, 0.); k.feather(p0, p1, .050, c, np.asarray(c) * .8, w, curl=.10, normal=nn, surf=(.55, 0, 0, LEATHER), n=7, thick=.003)
            k.tube([p0 + nn * .1, (p0 + p1) / 2 + nn * .5, p1], [.0024, .002, .001], np.asarray(c) * 1.5, SILK, w, 3, 4)
    # Gola de folhas em pé e broche de galhada.
    for i in range(15):
        a = PI + (i - 7) * .235; p = T(np.array([a]), np.array([.405]), .012)[0]; d = unit(p * [1, 0, 1])
        k.feather(p, p + d * .055 + np.array([0, .085 + .02 * (i % 2), 0]), .026, GR if i % 2 else OL, None, "spine", normal=d, curl=.12, surf=(.55, 0, 0, LEATHER), n=6, thick=.003)
    c = T(0., .375, .018); k.gem(c, .016, .012, 0x7dff8a, "spine", n=7, setting=0xb98a40)
    for q in (1, -1):
        main = [c + [q * .012, .004, 0], c + [q * .050, .022, .012], c + [q * .085, .062, .010], c + [q * .080, .108, .004]]
        k.horn(main, .009, 0xb89a6a, 0xe6d6b0, "spine", rings=0, n=16)
        P = spline(main, 20)
        for j, L in ((6, .040), (10, .048), (14, .036)): k.horn([P[j], P[j] + [q * .012, L * .6, .010], P[j] + [q * .006, L, .014]], .0055, 0xb89a6a, 0xe6d6b0, "spine", rings=0, n=7, segs=6)
    # Falcão pousado no ombro esquerdo.
    J = r["shoulderL"]; o = J + np.array([.030, .215, .0]); R = rot(0, .45, 0); W = lambda *p: o + R @ np.array(p, float)
    s = Sdf((-.06, -.13, -.09), (.06, .11, .09), 78)
    s.ell((0, -.01, -.004), (.034, .062, .036), .01); s.ell((0, .058, .012), (.023, .025, .026), .016); s.cap((0, -.05, -.02), (0, -.115, -.055), .024, .012, .02)
    s.ell((.012, .066, .030), (.010, .006, .008), .003, both=True); s.ell((.014, -.075, .008), (.013, .022, .014), .008, both=True)
    V, F = s.mesh(1500); fl = noise(np.floor(V[:, 1] * 120) * 3 + np.floor(V[:, 0] * 150)); c0 = np.where((V[:, 2] > .012)[:, None], srgb(0xd8c39a) * (.72 + .4 * fl)[:, None], srgb(0x6a4526) * (.7 + .6 * fl)[:, None])
    k.solid(V, F, o, c0, PELT, PAD, R)
    k.horn([W(0, .056, .034), W(0, .052, .048), W(0, .038, .051)], .008, 0xd8a03a, 0x2a2018, PAD, n=8, rings=0, segs=7)
    for q in (1, -1):
        k.ball(W(.015 * q, .062, .030), .0052, 0xffb020, GLOW, PAD, seg=7)
        for rw in range(3):
            for i in range(7 - rw):
                a = W(q * (.030 + .003 * i), .030 - .010 * i, -.004 - .008 * i); L = .055 + .042 * (2 - rw) + .010 * i
                k.feather(a + R @ np.array([q * .004 * rw, 0, 0]), a + R @ np.array([q * (.010 + .004 * rw), -L, -.030 - .012 * i]), .013, [0x3a2616, 0x5c3a20, 0x8a5c30][rw], [0x1e150e, 0x3a2616, 0x6a4526][rw], PAD, normal=R @ np.array([q, .2, 0]), n=5)
        for j in (-1, 0, 1): k.horn([W(.014 * q, -.092, .010), W(.014 * q + .007 * j, -.100, .026), W(.014 * q + .009 * j, -.113, .034)], .0055, 0xd8a03a, 0x201812, PAD, n=6, rings=0, segs=5)
    for i in range(5): k.feather(W((i - 2) * .006, -.10, -.045), W((i - 2) * .016, -.185, -.085), .014, 0x5c3a20, 0x2a1c12, PAD, normal=R @ np.array([0, .3, -1]), n=5)
    m = dome(J + np.array([.006, .006, 0]), (.098, .090, .110), (.6, 1.2, 0)); k.plate(CIRC(.85, 24, .72), m, WD, HIDE, PAD, .010, .010, .004, 0x8a6a3a, HIDE, relief=lambda u, v: .003 * np.sin(u * 40))
    # Vinhas com folhas, em volta dos braços e coxas.
    for A, B2, bn in (("elbowL", "wristL", "elbowL"), ("elbowR", "wristR", "elbowR"), ("shoulderR", "elbowR", "shoulderR")):
        L = b.limb(A, B2); t = np.linspace(0, 1, 40); k.tube(L(t * 11, .10 + t * .78, .006), .0062, WD, WOOD, bn, 6, raw=True)
        for i in range(9):
            tt = (i + .5) / 9; p = L(np.array([tt * 11]), np.array([.10 + tt * .78]), .008)[0]; q2 = L(np.array([tt * 11 + .5]), np.array([.16 + tt * .78]), .035)[0]
            k.feather(p, q2, .014, GR if i % 3 else AU, None, bn, normal=unit(p - q2 + np.array([0, .3, 0])), n=5, surf=(.55, 0, 0, LEATHER), thick=.002)


def musket(k, p, d, L, bone, up=(0, 0, -1)):
    d = unit(np.asarray(d, float)); u = unit(np.asarray(up, float) - d * np.dot(up, d)); x = np.cross(u, d); R = np.stack([x, u, d], 1); P = lambda a, bb, c: np.asarray(p) + R @ np.array([a, bb, c], float)
    k.tube([P(0, -.012, -L * .46), P(0, -.030, -L * .40), P(0, -.012, -L * .24), P(0, 0, -L * .15), P(0, 0, L * .30)], [.018, .028, .017, .015, .012], 0x5a2c18, WOOD, bone, 9, 18, flat=1.5)
    k.tube([P(0, .013, -L * .15), P(0, .013, L * .52)], [.0098, .0082], 0x4a4c52, STEEL, bone, 9, 4); k.tube([P(0, .013, L * .52), P(0, .013, L * .56)], [.010, .0165], 0xb98a40, GOLD, bone, 10, 3)
    for z in (-.02, .10, .22): k.ring(P(0, .004, L * z), .0175, .0035, 0xb98a40, GOLD, bone, np.stack([x, u, d], 1), 14, 5)
    k.tube([P(0, .026, -L * .12), P(0, .046, -L * .16), P(0, .040, -L * .20)], [.006, .007, .005], 0xb98a40, GOLD, bone, 6, 6); k.ring(P(0, -.024, -L * .13), .016, .003, 0xb98a40, GOLD, bone, np.stack([d, u, x], 1), 14, 5)


def pistoleiro(k):
    """Tambor do trovão: revólver colossal no ombro, dois mosquetes cruzados e casaca de pirata."""
    b = k.b; r, T, S = ALL(b); BR, IRN, RD, LE = 0xb5822e, 0x4b4d55, 0x7a1f22, 0x4a2c1a
    # Ombreira: tambor de seis tiros com cano serrado.
    J = r["shoulderL"]; o = J + np.array([.050, .070, .0]); d = unit([.55, .25, .8]); X = unit(np.cross([0, 1, 0], d)); Y = np.cross(d, X); R = np.stack([X, Y, d], 1); W = lambda x, y, z: o + R @ np.array([x, y, z], float)
    a = np.linspace(0, TAU, 73)[:-1]; rad = .062 - .010 * np.exp(-((((a * 6 / TAU) % 1) - .5) / .16) ** 2)
    k.extrude(np.stack([np.cos(a) * rad, np.sin(a) * rad], 1), W(0, 0, -.055), .110, IRN, STEEL, PAD, R, bev=.06)
    for i in range(6):
        t = i / 6 * TAU; c = (math.cos(t) * .040, math.sin(t) * .040)
        k.ring(W(*c, .056), .0135, .0035, BR, GOLD, PAD, R, 14, 5); k.ball(W(*c, .050), (.0115, .0115, .012), 0xff8a2a if i % 2 else 0xc89038, EMBER if i % 2 else GOLD, PAD, R, 10)
        k.tube([W(*c, -.054), W(*c, -.068)], [.013, .0145], BR, GOLD, PAD, 10, 2)
    k.ring(W(0, 0, -.050), .064, .006, BR, GOLD, PAD, R, 32, 6); k.ring(W(0, 0, .050), .064, .006, BR, GOLD, PAD, R, 32, 6); k.extrude(star(6, .020, .010), W(0, 0, .055), .008, BR, GOLD, PAD, R)
    m = dome(J + np.array([.004, -.004, 0]), (.100, .090, .112), (.8, .8, 0))
    k.plate([(-.9, .4), (0, .8), (.9, .4), (.8, -.35), (0, -.6), (-.8, -.35)], m, LE, HIDE, PAD, .010, .010, .004, BR, relief=lambda u, v: .002 * np.sin(v * 40))
    k.rivets([m(u, -.30, .012) for u in np.linspace(-.7, .7, 7)], .006, BR, GOLD, PAD)
    # Mosquetes cruzados e suporte.
    c = T(PI, .22, .040)
    for q in (1, -1): musket(k, c + np.array([0, .02, -.012 - .020 * (q > 0)]), (q * .62, .78, 0), .80, "spine")
    k.extrude(CIRC(.034, 20), c + [0, .02, -.052], .010, BR, GOLD, "spine", YB, bev=.2); V, F = skull(500, True); k.solid(V, F, c + [0, .018, -.064], bonec(V, 0xe8d9ae), BONE, "spine", YB, scale=.62)
    # Bandoleiras cheias de cartuchos, cruzadas na frente e atrás.
    for q in (1, -1):
        t = np.linspace(0, TAU, 64)[:-1]; P = T(t, .225 + .165 * np.sin(t) * q, .014 + (.006 if q > 0 else 0)); k.loop(P, .017, LE, HIDE, "body", 6, flat=.35)
        for i in range(0, 63, 2):
            if abs(math.sin(t[i])) > .86: continue
            n = unit(P[i] * [1, 0, 1]); tan = unit(P[(i + 1) % 63] - P[i - 1]); e = np.cross(n, tan) * -1; p = P[i] + n * .010
            k.tube([p - e * .017, p + e * .010], .0062, BR, GOLD, "body", 7, 2, raw=True); k.tube([p + e * .010, p + e * .017, p + e * .024], [.0056, .005, .001], 0xb0603a, GOLD, "body", 7, 3, raw=True)
    # Abas da casaca com galões, abertas na frente.
    fn = lambda u, v: S(.55 + u * (TAU - 1.1), .02 - v * .30, .016 + .055 * v + .016 * np.sin(u * 30) * v)
    k.cloth(fn, 56, 9, RD, "body", WOOL, .006, BR, .07, S_DYE)
    at = over(fn, -1)
    if np.dot(at(.5, .5, .1) - at(.5, .5, 0.), [0, 0, -1]) < 0: at = over(fn, 1)
    for u in np.linspace(.06, .94, 9): k.filigree(at, [[(u, .92), (u - .012, .76), (u + .008, .62), (u, .5)], [(u, .84), (u + .018, .74), (u + .012, .66)], [(u, .84), (u - .02, .74)]], BR, .0032, GOLD, "body", .003, n=10, segs=5)
    belt(k, .038, .022, LE, .016, HIDE, .4)
    c = T(0., .038, .030); k.extrude(CIRC(.036, 24), c, .008, BR, GOLD, "body", bev=.15); V, F = skull(700); k.solid(V, F, c + [0, .002, .014], bonec(V, 0xe8d9ae), BONE, "body", scale=.58)
    # Bússola aberta e garrucha na cintura.
    p = S(np.array([.95]), np.array([-.05]), .036)[0]; R2 = ground(b, p * [1, 0, 1]); k.extrude(CIRC(.030, 22), p, .010, BR, GOLD, "body", R2, bev=.2); k.extrude(CIRC(.024, 20), p + R2[:, 2] * .010, .002, 0xf0e2c0, BONE, "body", R2)
    k.extrude([(0, .021), (.005, 0), (0, -.021), (-.005, 0)], p + R2[:, 2] * .013, .003, 0xff4a30, GLOW, "body", R2); k.chain([p + [0, .03, 0], T(.8, .035, .02)], .006, BR, GOLD, "body", n=5, segs=4)
    p = S(-.95, -.02, .034); k.tube([p + [0, .05, 0], p + [0, .03, .006], p + [-.02, -.13, .01]], [.016, .015, .010], 0x5a2c18, WOOD, "body", 8, 8, flat=1.3); k.ball(p + [0, .058, 0], .018, BR, GOLD, "body", seg=9)


def cog(k, c, r, h, col, bone, R, teeth=14, spokes=5, surf=GOLD):
    k.extrude(gear(teeth, r, r * .16), c, h, col, surf, bone, R, bev=.12); N = np.asarray(R)[:, 2]
    k.ring(c + N * h, r * .74, r * .055, shade(col, 1.25), surf, bone, R, 28, 5); k.extrude(CIRC(r * .22, 14), c + N * h * .6, h * .9, shade(col, .7), IRON, bone, R, bev=.2)
    for i in range(spokes):
        a = i / spokes * TAU; d = np.asarray(R) @ np.array([math.cos(a), math.sin(a), 0]); k.tube([c + N * h + d * r * .2, c + N * h + d * r * .74], r * .065, shade(col, 1.25), surf, bone, 5, 2)


def engenheiro(k):
    """Fornalha ambulante: caldeira com vigia acesa, chaminés, manômetros e dois braços mecânicos."""
    b = k.b; r, T, S = ALL(b); BR, CU, IRN, LE = 0xb08030, 0xa8562c, 0x44464c, 0x4a2c1a
    c = T(PI, .20, .110)
    lathe(k, [(.150, .012), (.146, .040), (.128, .068), (.10, .078), (-.10, .078), (-.128, .068), (-.146, .040)], c, CU, GOLD, "spine", seg=24)
    for y in (.098, 0, -.098):
        k.ring(c + [0, y, 0], .080, .0075, BR, GOLD, "spine", rot(PI / 2, 0, 0), 32, 6); k.rivets([c + [math.sin(a) * .088, y, math.cos(a) * .088] for a in np.linspace(0, TAU, 17)[:-1]], .0052, BR, GOLD, "spine")
    # Vigia com grade e fogo.
    o = c + [0, -.005, -.074]; k.ring(o, .044, .010, IRN, IRON, "spine", None, 28, 7); k.extrude(CIRC(.040, 22), o, .006, 0xff7a1e, GLOW, "spine", YB, dome=.012)
    for x in (-.022, 0, .022): k.tube([o + [x, .040, -.014], o + [x, -.040, -.014]], .0045, IRN, IRON, "spine", 5, 2)
    # Chaminés com coroas e brasas.
    for q, h in ((1, .30), (-1, .22)):
        p = c + [q * .046, .115, .0]
        lathe(k, [(h, .030), (h - .012, .034), (h - .035, .034), (h - .045, .024), (.05, .022), (.02, .030), (0, .030)], p, IRN, IRON, "spine", seg=16)
        for y in (.09, .14): k.ring(p + [0, y, 0], .024, .004, BR, GOLD, "spine", rot(PI / 2, 0, 0), 18, 5)
        k.ball(p + [0, h - .001, 0], (.023, .008, .023), 0xff8a30, GLOW, "spine", seg=9)
    # Engrenagens expostas e manômetros.
    cog(k, c + [.075, -.06, -.045], .050, .014, BR, "spine", rot(0, PI - .7, 0)); cog(k, c + [-.082, .045, -.040], .036, .012, 0x8a8c92, "spine", rot(0, PI + .7, 0), 11, 4, STEEL)
    for x, y in ((-.055, -.055), (.060, .060)):
        R = rot(0, PI + (.7 if x < 0 else -.6), 0); p = c + [x, y, -.062]; k.extrude(CIRC(.024, 18), p, .010, BR, GOLD, "spine", R, bev=.2); k.extrude(CIRC(.019, 16), p + R[:, 2] * .010, .002, 0xf2e6c8, BONE, "spine", R); k.extrude([(-.002, 0), (.002, 0), (.009, .015)], p + R[:, 2] * .013, .002, 0xc02a1a, LACQ, "spine", R)
    # Braços mecânicos: chave à esquerda, garra acesa à direita.
    for q in (1, -1):
        p0 = c + [q * .080, .060, .0]; p1 = p0 + [q * .150, .150, -.050]; p2 = p1 + [q * .090, .145, .110]; p3 = p2 + [q * .010, .015, .120]
        k.ball(p0, .032, IRN, IRON, "spine", seg=12)
        for A, B2, rr in ((p0, p1, .015), (p1, p2, .012), (p2, p3, .010)):
            n = unit(np.cross(B2 - A, [0, 0, 1])) * rr * 1.25
            for e in (1, -1): k.tube([A + n * e, B2 + n * e * .8], rr * .62, BR if e > 0 else IRN, GOLD if e > 0 else IRON, "spine", 7, 2)
            M = (A + B2) / 2; k.tube([A * .62 + B2 * .38, B2 * .72 + A * .28], [rr * 1.25] * 2, CU, GOLD, "spine", 9, 2)
        for P in (p1, p2):
            R = rot(0, .4 * q, 0); k.extrude(CIRC(.026, 16), P - R[:, 2] * .014, .028, IRN, IRON, "spine", R, bev=.12); k.extrude(CIRC(.013, 10), P - R[:, 2] * .018, .036, BR, GOLD, "spine", R, bev=.1)
        k.tube([p0, p1 + [0, .03, -.03], p2 + [q * .01, .02, -.02], p3], .0065, 0x241c1a, HIDE, "spine", 6, 24, ridges=lambda t, a: 1 + .16 * np.sin(t * 160))
        f = unit(p3 - p2); X = np.array([1., 0, 0])
        if q > 0:
            R = np.stack([X, f, np.cross(X, f)], 1); k.extrude([(-.012, -.01), (.012, -.01), (.014, .030), (.034, .046), (.034, .085), (.015, .095), (.015, .060), (-.015, .060), (-.015, .095), (-.034, .085), (-.034, .046), (-.014, .030)], p3 - R[:, 2] * .009, .018, 0x9a9ca2, STEEL, "spine", R, bev=.12)
        else:
            k.ball(p3, .022, IRN, IRON, "spine", seg=10); k.ball(p3 + f * .016, .012, 0xffa040, GLOW, "spine", seg=8)
            for i in range(3):
                a = i / 3 * TAU + .5; dd = X * math.cos(a) + np.cross(X, f) * math.sin(a); k.horn([p3 + dd * .016, p3 + dd * .044 + f * .030, p3 + dd * .030 + f * .072, p3 + dd * .006 + f * .092], .0095, 0x9a9ca2, 0xd8dade, "spine", STEEL, rings=0, n=12, segs=7)
    # Correias, mangueira para o braço e cinto de ferramentas.
    for q in (1, -1): k.tube([T(PI - q * .7, .32, .010), np.array([q * .10, b.hip + .432, -.02]), np.array([q * .10, b.hip + .432, .05]), T(q * .55, .30, .010), T(q * .55, .10, .010)], .017, LE, HIDE, "body", 6, 24, flat=.35)
    c2 = T(0., .28, .012); cog(k, c2, .038, .012, BR, "spine", np.eye(3), 12, 6); k.ball(c2 + [0, 0, .016], .012, 0x68e0ff, GLOW, "spine", seg=9)
    belt(k, .030, .024, LE, .014, HIDE, .4)
    for i, a0 in enumerate((-1.5, -1.05, -.6, .6, 1.05, 1.5)):
        p = S(np.array([a0]), np.array([-.02]), .034)[0]; R = ground(b, p * [1, 0, 1])
        k.extrude([(-.020, .02), (.020, .02), (.018, -.035), (-.018, -.035)], p, .012, LE, HIDE, "body", R, bev=.2)
        k.tube([p + R[:, 2] * .006 + [0, .0, 0], p + R[:, 2] * .006 + [0, .055 + .012 * (i % 3), 0]], [.0065, .0055], [0x9a9ca2, BR, 0x8a3a20][i % 3], [STEEL, GOLD, WOOD][i % 3], "body", 7, 2); k.ball(p + R[:, 2] * .006 + [0, .06 + .012 * (i % 3), 0], (.011, .008, .008), 0x9a9ca2, STEEL, "body", seg=7)
    # Ombreiras de placa rebitada.
    for q in (1, -1): lames(k, q, 3, lambda i: CU if i % 2 == 0 else BR, IRN, [(-.85, .15), (-.6, .5), (.6, .5), (.85, .15), (.8, -.38), (-.8, -.38)], rims=IRON, paint=None, m=22)


def domador(k):
    """Senhor das feras: pele inteira de tigre-dentes-de-sabre, trompa de guerra e troféus de garra."""
    b = k.b; r, T, S = ALL(b); OR, CRM, BLK, LE = 0xc06a24, 0xe8d6b0, 0x1d1613, 0x4a2c1a
    bk = back(b, .17, .235, .72, .014, 7, -.150, .05, .045); w = cape_bones(b); at = over(bk, -1)
    def fur(u, v, c=None):
        x = abs(u - .5) * 2; st = np.sin(v * 46 + 3.5 * np.sin(u * 9) + x * 5) - .15 - .4 * (x < .10); C = np.where((st > .25)[..., None], srgb(BLK), srgb(OR) * (1.15 - .25 * x)[..., None])
        return np.where((x > .86)[..., None], srgb(CRM), C)
    k.cloth(bk, 33, 40, OR, w, PELT, .010, None, 0, 0, paint=lambda u, v, c: fur(u, v), tatter=.05)
    rng = np.random.default_rng(4); pts = rng.random((560, 2)); pts[:, 1] *= .97
    for u, v in pts:
        p = at(u, v, .002); p1 = at(u + .01 * (u - .5), min(v + .055, 1.06), .016 + .010 * abs(u - .5)); c = fur(np.array([u]), np.array([v]))[0]
        k.feather(p, p1, .011, c, c * 1.15, w, normal=at(u, v, .1) - at(u, v, 0.), n=3, surf=PELT, thick=.002)
    # Patas com garras que descem dos lados, e cauda.
    for q in (1, -1):
        for v0, L in ((.10, .19), (.82, .20)):
            u = .5 + .5 * q; a = at(u, v0, .0); P = [a, a + [q * .05, -.04, -.02], a + [q * .075, -L * .7, 0], a + [q * .08, -L, .02]]
            k.tube(P, [.034, .030, .025, .031], lambda t, a_: np.where((np.sin(t * 24) > .2)[:, None], srgb(BLK), srgb(OR)), PELT, w, 9, 16, flat=.65); e = P[-1]
            for j in (-1, 0, 1): k.ball(e + [q * .012 * j + .0, -.020, .010], (.012, .014, .015), CRM, PELT, w, seg=7); k.horn([e + [.013 * j, -.024, .020], e + [.015 * j, -.044, .032], e + [.015 * j, -.058, .024]], .0062, 0xe9dcc0, 0x5a4630, w, n=7, rings=0, segs=6)
    # Cabeça da fera no ombro direito, com presas longas.
    s = Sdf((-.11, -.10, -.10), (.11, .11, .14), 80)
    s.ell((0, .01, 0), (.060, .054, .064), .01); s.ell((0, -.014, .062), (.032, .026, .044), .02); s.ell((.018, -.026, .088), (.020, .018, .020), .008, both=True); s.ell((0, .000, .104), (.013, .009, .008), .004)
    s.ell((0, -.056, .050), (.027, .013, .044), .008); s.ell((0, -.042, .078), (.024, .009, .040), .004, cut=True); s.cap((.014, .036, .054), (.044, .030, .036), .011, .009, .008, both=True); s.ell((.028, .015, .062), (.013, .008, .012), .004, cut=True, both=True)
    s.ell((.050, .058, -.012), (.020, .024, .010), .008, both=True); s.ell((.050, .060, -.002), (.012, .014, .008), .004, cut=True, both=True)
    V, F = s.mesh(2600); J = r["shoulderR"]; o = J + np.array([-.040, .100, .025]); R = rot(-.05, -.55, .10) * 1.12; W = lambda *p: o + R @ np.array(p, float)
    st = np.sin(V[:, 1] * 150 + np.abs(V[:, 0]) * 90 + V[:, 2] * 60); C = np.where(((st > .45) & (V[:, 2] < .058))[:, None], srgb(BLK), srgb(OR)); C = np.where(((V[:, 1] < -.018) & (V[:, 2] > .02) | (np.abs(V[:, 0]) > .062))[:, None], srgb(CRM), C)
    C = np.where(((V[:, 2] > .102) & (V[:, 1] > -.008))[:, None], srgb(0x8a4038), C); C = np.where(((np.abs(V[:, 1] + .042) < .007) & (V[:, 2] > .045))[:, None], srgb(0x5a1614), C)
    k.solid(V, F, o, C, PELT, PADR, R)
    for q in (1, -1):
        k.ball(W(.028 * q, .014, .058), .0082, 0xffd23a, GLOW, PADR, seg=8); k.horn([W(.019 * q, -.034, .096), W(.021 * q, -.070, .104), W(.017 * q, -.108, .090)], .0095, 0xf2e6c8, 0xd8c39a, PADR, n=12, rings=0, segs=8)
        for i in range(10):
            a = -.9 + i * .28; p = (.052 * math.cos(a) * q, .052 * math.sin(a) - .006, .012); k.feather(W(*p), W(p[0] * 1.75, p[1] * 1.7 - .02, -.030), .016, CRM if i < 5 else OR, OR if i < 5 else BLK, PADR, normal=R @ np.array([0, 0, 1.]), n=4, surf=PELT, thick=.003)
    # Trompa de guerra na anca, gola de garras e cinto de caveira de lobo.
    p = S(1.0, -.04, .050); k.horn([p + [0, .03, .07], p + [.03, -.03, .055], p + [.04, -.075, -.01], p + [.025, -.06, -.09], p + [.01, .01, -.13]], .036, 0xcbb488, 0x3a2a1c, "body", rings=6, n=26, segs=12)
    k.ring(p + [0, .032, .073], .036, .007, 0xb98a40, GOLD, "body", rot(-1.1, .3, 0), 24, 6); k.tube([p + [0, .03, .06], T(.7, .06, .02), T(1.6, .06, .02), p + [.01, .01, -.12]], .006, LE, HIDE, "body", 5, 18)
    a = np.linspace(-1.5, 1.5, 15); P = T(a, .385 - .115 * np.cos(a), .012); k.tube(P, .0065, LE, HIDE, "spine", 5, raw=True)
    for i in range(1, 14): k.horn([P[i], P[i] + [0, -.024, .014], P[i] + [0, -.052 - .012 * (i % 2), .004]], .0095, 0xeadcb8, 0x6a4a2a, "spine", n=8, rings=0, segs=7); k.ring(P[i], .0095, .003, 0xb98a40, GOLD, "spine", rot(PI / 2, 0, 0), 10, 4)
    m = dome(r["shoulderL"] + np.array([.006, 0, 0]), (.102, .094, .115), (1, .9, 0)); k.plate([(-.85, .1), (-.4, .6), (.4, .6), (.85, .1), (.5, -.5), (-.5, -.5)], m, LE, HIDE, PAD, .010, .012, .004, 0x8a6a3a, HIDE)
    for i in range(4): p = m(-.45 + .3 * i, .05, .008); k.horn([p, p + [.040, .035, 0], p + [.055, .085, -.01]], .013, 0xeadcb8, 0x6a4a2a, PAD, n=10, rings=0, segs=8)


def piromante(k):
    """Coração do vulcão: ombros de obsidiana com lava viva, coroa de chamas de ferro e manto que queima na barra."""
    b = k.b; r, T, S = ALL(b); OB, LV, HOT, RD, IRN = 0x1e1718, 0xff5a14, 0xffc04a, 0x7a1c14, 0x3a2622
    # Coroa solar de labaredas forjadas, atrás da cabeça.
    c = np.array([0, r["head"][1] + .055, -.150])
    k.ring(c, .125, .011, IRN, IRON, "spine", None, 48, 7); k.ring(c + [0, 0, -.004], .108, .0045, LV, GLOW, "spine", None, 40, 5)
    for i in range(17):
        a = -2.15 + i * 4.3 / 16; d = np.array([math.sin(a), math.cos(a), 0]); s = np.array([d[1], -d[0], 0]) * (1 if i % 2 else -1); L = (.20 if i % 2 == 0 else .125) * (1.1 - .15 * abs(a))
        P = spline([c + d * .122, c + d * (.122 + L * .35) + s * L * .20, c + d * (.122 + L * .70) - s * L * .12, c + d * (.122 + L) + s * L * .06], 12)
        k.tube(P, np.array([.020, .025, .026, .025, .023, .020, .017, .014, .011, .008, .005, .001]) * (1 if i % 2 == 0 else .75), IRN, IRON, "spine", 8, raw=True, flat=.38, up=(0, 0, 1))
        k.tube(P[1:10] + [0, 0, -.010], np.linspace(.0065, .002, 9), lambda t, a_: srgb(HOT) * (1 - t)[:, None] + srgb(LV) * t[:, None], GLOW, "spine", 5, raw=True); k.tube(P[1:10] + [0, 0, .010], np.linspace(.005, .002, 9), LV, GLOW, "spine", 4, raw=True)
    # Obsidiana nos ombros: lascas facetadas sobre lava.
    for q in (1, -1):
        J = r["shoulderL"] * np.array([q, 1, 1]); B = PAD if q > 0 else PADR; m = dome(J + np.array([q * .004, .0, 0]), (.098, .090, .110), (q * .8, 1, 0))
        k.plate(CIRC(.95, 26, .85), m, LV, GLOW, B, .006, .003, .004, HOT, GLOW, rings=3)
        rng = np.random.default_rng(7 + q)
        for i in range(26):
            u, v = (rng.random(2) - .5) * [1.75, 1.6]; p = m(u, v, .004); n = unit(m(u, v, .05) - m(u, v, 0.)); L = .035 + .055 * rng.random() * (1.4 - abs(u)); crystal(k, p - n * .006, n * 1.1 + np.array([q * .25, .5, -.25]) + (rng.random(3) - .5) * .5, L, .019 + .010 * rng.random(), OB, 0x4a3836, B, (.12, .25, 0, 0), 5, i)
        for i in range(3): crystal(k, m(-.35 + .35 * i, .15, 0), [q * .55, 1, -.3 + .3 * i - .3], .15 - .03 * abs(i - 1), .028, OB, 0xff6a20, B, (.12, .25, 0, 0), 6, i + 3)
    # Manto com barra em brasa.
    bk = back(b, .14, .30, .98, .024, 11, -.130, .07, .03, 1.3); w = cape_bones(b)
    def burn(u, v, c):
        e = v + .10 * noise(np.floor(u * 40)) + .05 * np.sin(u * 37); C = c * (1 - .85 * smooth(e, .68, .90))[:, None]; return np.where(((e > .93) & (e < 1.12))[:, None], srgb(LV) * 1.2, C)
    k.cloth(bk, 45, 26, RD, w, WOOL, .006, None, 0, S_DYE, tatter=.16, paint=burn)
    at = over(bk, -1)
    for i in range(12):
        u = (i + .5) / 12; h = .12 + .16 * noise(i * 3.1); k.filigree(at, [[(u, .99), (u + .02, .99 - h * .4), (u - .015, .99 - h * .7), (u + .005, .99 - h)]], LV, .0045, GLOW, w, .003, n=12, segs=5)
    # Núcleo no peito, com veias de lava.
    c = T(0., .30, .012); k.extrude(CIRC(.044, 9), c - [0, 0, .006], .014, IRN, IRON, "spine", bev=.2); k.ball(c + [0, 0, .010], (.028, .028, .016), HOT, GLOW, "spine", seg=12)
    for i in range(9):
        a = i / 9 * TAU + .2; k.filigree(lambda u, v, o=0.: T(np.asarray(u) / .15, .30 + np.asarray(v), .003 + o), [[(math.sin(a) * .045, math.cos(a) * .045), (math.sin(a + .25) * .075, math.cos(a + .25) * .075), (math.sin(a - .05) * .11, math.cos(a - .05) * .105)]], LV, .0036, GLOW, "body", n=9, segs=4)
        crystal(k, c + [math.sin(a) * .034, math.cos(a) * .034, .002], [math.sin(a), math.cos(a), .5], .034, .010, OB, 0x4a3836, "spine", (.12, .25, 0, 0), 5, i)
    belt(k, .030, .020, IRN, .016, IRON, .5)
    for i in range(10):
        a0 = (i + .5) / 10 * TAU; p = T(np.array([a0]), np.array([.030]), .026)[0]; crystal(k, p, unit(p * [1, 0, 1]) + np.array([0, -.9, 0]), .075, .015, OB, 0xff6a20, "body", (.12, .25, 0, 0), 5, i)


def criomante(k):
    """Trono do inverno: mandala de neve às costas, geleira no ombro e saia de estalactites."""
    b = k.b; r, T, S = ALL(b); IC, DP, WH, SV = 0x7cc4e8, 0x2f6fa8, 0xe6f7ff, 0x9fb2c4
    # Floco de neve gigante, atrás dos ombros.
    c = np.array([0, r["head"][1] - .02, -.215])
    k.gem(c + [0, 0, -.004], .040, .026, 0xbff0ff, "spine", YB, n=6, setting=SV)
    for i in range(6):
        a = i / 6 * TAU; d = np.array([math.sin(a), math.cos(a), 0]); s = np.array([d[1], -d[0], 0]); L = .40
        crystal(k, c + d * .035, d, L, .017, IC, WH, "spine", ICE, 6, i)
        for t, l in ((.30, .095), (.52, .125), (.74, .075)):
            for q in (1, -1): crystal(k, c + d * L * t, d * .55 + s * q, l, .0105, IC, WH, "spine", ICE, 5, i + t * 9 + q)
        e = c + d * .125; e2 = c + np.array([math.sin(a + TAU / 6), math.cos(a + TAU / 6), 0]) * .125; k.tube([e, e2], .0085, WH, ICE, "spine", 5, 2)
        m = c + np.array([math.sin(a + TAU / 12), math.cos(a + TAU / 12), 0]) * .108; crystal(k, m, m - c, .115, .013, DP, IC, "spine", ICE, 4, i, flat=.5)
    # Geleira no ombro esquerdo, lascas menores no direito.
    rng = np.random.default_rng(3)
    for q, n, sc in ((1, 26, 1.), (-1, 15, .62)):
        J = r["shoulderL"] * np.array([q, 1, 1]); B = PAD if q > 0 else PADR; m = dome(J + np.array([q * .004, .004, 0]), (.106, .098, .118), (q * .7, 1, 0))
        k.plate([(-.9, -.2), (-.7, .5), (0, .8), (.7, .5), (.9, -.2), (.45, -.55), (0, -.75), (-.45, -.55)], m, SV, STEEL, B, .010, .010, .004, WH, ICE, sharp=True)
        for i in range(n):
            u, v = (rng.random(2) - .5) * 1.25; h = 1 - math.hypot(u, v) * .75; p = m(u, v, -.004); nn = unit(m(u, v, .05) - m(u, v, 0.)); crystal(k, p, nn * .9 + np.array([q * .35, 1., -.12]) + (rng.random(3) - .5) * .5, sc * (.06 + .23 * h * rng.random() ** .6), sc * (.014 + .020 * h), DP if i % 3 == 0 else IC, WH, B, ICE, 6, i)
        for i in range(8): p = m(-.7 + .2 * i, -.42 + .03 * (i % 2), .004); crystal(k, p, [q * .12, -1, 0], .05 + .04 * noise(i), .009, IC, WH, B, ICE, 5, i)
    # Estalactites na cintura e geada no peito.
    belt(k, .034, .020, SV, .020, STEEL, .5)
    for i in range(22):
        a0 = (i + .5) / 22 * TAU; p = S(np.array([a0]), np.array([.018]), .034)[0]; crystal(k, p, unit(p * [1, 0, 1]) * .16 + [0, -1, 0], .08 + .13 * noise(i * 3.3), .014, IC, WH, "body", ICE, 5, i)
    c = T(0., .29, .016); k.gem(c, .030, .020, 0x9fe8ff, "spine", n=6, oval=1.3, setting=SV)
    fl = lambda u, v, o=0.: T(np.asarray(u) / .16, .29 + np.asarray(v), .006 + o)
    for i in range(6):
        a = i / 6 * TAU + PI / 6; D = lambda t, e=0.: (math.sin(a) * t + math.cos(a) * e, math.cos(a) * t - math.sin(a) * e); k.filigree(fl, [[D(.036), D(.115)], [D(.062), D(.085, .024)], [D(.062), D(.085, -.024)], [D(.085), D(.102, .018)], [D(.085), D(.102, -.018)]], 0xd8f4ff, .0036, ICE, "body", n=6, segs=5)
    for sd in "LR":
        L = b.limb("elbow" + sd, "wrist" + sd)
        for i in range(7): t = i / 7; p = L(np.array([(1 if sd == "L" else -1) * (PI / 2) + .7 * math.sin(i * 2.)]), np.array([.12 + .75 * t]), -.002)[0]; crystal(k, p, unit((p - (r["elbow" + sd] + r["wrist" + sd]) / 2) * [1, 0, 1]) + [0, .7, 0], .06 + .045 * noise(i * 2.), .012, IC, WH, "elbow" + sd, ICE, 5, i)


def arc(k, a, b2, n, amp, seed, bone, r=.0042, col=0xbfd8ff):
    a, b2 = np.asarray(a, float), np.asarray(b2, float); rng = np.random.default_rng(seed); t = np.linspace(0, 1, n)[:, None]
    P = a + (b2 - a) * t + (rng.random((n, 3)) - .5) * amp * np.sin(t * PI); k.tube(P, r, col, GLOW, bone, 4, raw=True)
    for i in range(2, n - 2, 3): d = (rng.random(3) - .5) * amp * 1.3; k.tube([P[i], P[i] + d * .6, P[i] + d * 1.2 + (rng.random(3) - .5) * amp * .5], [r * .6, r * .4, .0006], col, GLOW, bone, 3, 4, raw=False)


def eletromante(k):
    """Dínamo vivo: duas bobinas de Tesla às costas, isoladores nos ombros e raios saltando entre os polos."""
    b = k.b; r, T, S = ALL(b); CU, BR, PO, DK, EL = 0xb0602c, 0xb98a3c, 0xd8d2c4, 0x262230, 0xb8c8ff
    c = T(PI, .20, .070); k.extrude([(-.10, .07), (-.06, .11), (.06, .11), (.10, .07), (.10, -.07), (.06, -.11), (-.06, -.11), (-.10, -.07)], c, .040, DK, LACQ, "spine", YB, bev=.15)
    k.extrude(CIRC(.052, 26), c + [0, 0, -.036], .012, BR, GOLD, "spine", YB, bev=.2); k.ball(c + [0, 0, -.050], (.036, .036, .022), 0x9a86ff, GLOW, "spine", seg=14)
    for i in range(3): k.ring(c + [0, 0, -.052], .040, .003, BR, GOLD, "spine", rot(0, 0, i * PI / 3) @ rot(1.2, 0, 0), 28, 5)
    tips = []
    for q in (1, -1):
        d = unit([q * .42, 1, -.16]); X = unit(np.cross(d, [0, 0, 1])); R = np.stack([X, d, np.cross(X, d)], 1); p = c + [q * .070, .075, -.018]
        lathe(k, [(.05, .020), (.045, .030), (.0, .034), (-.02, .030)], p, DK, LACQ, "spine", R)
        k.tube([p + d * .04, p + d * .30], .019, CU, GOLD, "spine", 14, 90, ridges=lambda t, a: 1 + .12 * np.sin(t * TAU * 26 + a))
        for h in (.05, .295): lathe(k, [(.008, .026), (0, .030), (-.008, .026)], p + d * h, BR, GOLD, "spine", R, 18)
        t = p + d * .335; tips.append(t); k.ring(t, .050, .020, 0xb8bcc8, POLISH, "spine", R @ rot(PI / 2, 0, 0), 32, 10); k.ring(t - d * .038, .034, .009, BR, GOLD, "spine", R @ rot(PI / 2, 0, 0), 26, 7); k.ball(t + d * .018, (.020, .030, .020), EL, GLOW, "spine", R, 10)
        k.tube([p + d * .04, p + [q * .03, -.05, -.05], c + [q * .085, -.08, -.02], T(PI - q * .9, .06, .02)], .0085, DK, HIDE, "spine", 7, 22, ridges=lambda t, a: 1 + .13 * np.sin(t * 130))
    arc(k, tips[0], tips[1], 17, .11, 5, "spine"); arc(k, tips[0] + [0, .03, 0], tips[1] + [0, .03, 0], 15, .16, 9, "spine", .003, 0xd8b8ff)
    for q, t in ((1, tips[0]), (-1, tips[1])): arc(k, t, c + [q * .02, .06, -.05], 11, .07, 3 + q, "spine", .003, 0xa89cff)
    # Isoladores de porcelana empilhados nos ombros.
    for q in (1, -1):
        J = r["shoulderL"] * np.array([q, 1, 1]); B = PAD if q > 0 else PADR; d = unit([q * .75, .75, 0]); X = np.array([0, 0, 1.]); R = np.stack([X, d, np.cross(X, d)], 1); m = dome(J, (.100, .094, .112), (q, .9, 0))
        k.plate([(-.9, .1), (-.55, .6), (.55, .6), (.9, .1), (.7, -.5), (-.7, -.5)], m, DK, LACQ, B, .010, .010, .004, BR, relief=lambda u, v: .003 * (np.sin(u * 26) > .3))
        for i in range(4): lathe(k, [(.013, .016), (.010, .024), (-.004, .058 - .009 * i), (-.011, .060 - .009 * i), (-.009, .030)], J + d * (.092 + .024 * i), PO, POLISH, B, R, 22)
        t = J + d * .195; k.ball(t, .017, BR, GOLD, B, seg=10); k.tube([t, t + d * .035], [.009, .002], EL, GLOW, B, 6, 3); arc(k, t + d * .02, m(.65, -.2, .01), 9, .05, 21 + q, B, .0028); arc(k, t + d * .02, m(-.65, -.2, .01), 9, .05, 31 + q, B, .0028)
    # Enrolamentos de cobre nos braços e cinto de capacitores.
    for sd in "LR":
        L = b.limb("elbow" + sd, "wrist" + sd); t = np.linspace(0, 1, 150); k.tube(L(t * TAU * 9, .14 + t * .50, .006), .0062, CU, GOLD, "elbow" + sd, 5, raw=True)
        for v in (.10, .69): k.loop(L(np.linspace(0, TAU, 25)[:-1], np.full(24, v), .006), .009, BR, GOLD, "elbow" + sd, 7, flat=.7)
    belt(k, .030, .022, DK, .014, HIDE, .4)
    for i in range(12):
        a0 = (i + .5) / 12 * TAU; p = S(np.array([a0]), np.array([-.008]), .034)[0]; lathe(k, [(.036, .006), (.034, .012), (.024, .013), (.022, .015), (-.026, .015), (-.030, .012)], p, [0x4a3a8a, CU][i % 2], LACQ, "body", seg=12); k.ball(p + [0, .040, 0], .006, EL, GLOW, "body", seg=6); k.ring(p + [0, .010, 0], .0155, .0024, BR, GOLD, "body", rot(PI / 2, 0, 0), 14, 4)
    c = T(0., .30, .012); k.extrude(CIRC(.034, 22), c, .008, BR, GOLD, "spine", bev=.2); k.extrude([(.004, .026), (-.015, -.002), (-.002, -.002), (-.007, -.026), (.015, .005), (.002, .005)], c + [0, 0, .010], .006, 0xe8dcff, GLOW, "spine")


def openbook(k, c, R, s, cover, bone="spine", glow=0x9fd8ff, seed=0):
    R = np.asarray(R); m = lambda q: (lambda u, v, o=0.: np.asarray(c) + (np.stack([np.asarray(u) * q, np.asarray(v), .010 * s * 10 * np.sin(np.clip(np.asarray(u) / (.11 * s * 10), 0, 1) * PI) * .55 + np.asarray(u) * .28 + o], -1) @ R.T))
    for q in (1, -1):
        M = m(q); w, h = .115 * s, .080 * s
        M2 = lambda u, v, o=0., M=M: M(u, v, o - .012 * s)
        k.plate([(0, -h * 1.06), (w * 1.05, -h * 1.06), (w * 1.05, h * 1.06), (0, h * 1.06)], M2, cover, HIDE, bone, .006 * s, .005 * s, .0, 0xb98a40, sharp=True, n=20, rings=2)
        for g in range(3): k.plate([(0, -h), (w * (1 - .04 * g), -h), (w * (1 - .04 * g), h), (0, h)], lambda u, v, o=0., M=M, g=g: M(u, v, o + (g * .005) * s), 0xe6d8b4 if g < 2 else 0xf2e8cc, BONE, bone, .004 * s, .0015, .0, 0xd8c498, BONE, sharp=True, n=18, rings=2, back=False)
        for j in range(6): k.filigree(M, [[(w * .12, h * (.72 - .27 * j)), (w * (.62 + .26 * noise(j + seed)), h * (.72 - .27 * j))]], glow, .0018 * s, GLOW, bone, .014 * s, n=5, segs=3, taper=False)


def arcanista(k):
    """Biblioteca errante: três tomos abertos em órbita, anel de runas e estola de constelações."""
    b = k.b; r, T, S = ALL(b); PU, GO, NV, MG = 0x3c2468, 0xc89a3c, 0x181c44, 0xb890ff
    c = np.array([0, b.hip + .30, -.02]); tilt = rot(.32, 0, .20); R0 = .40
    # Anel de runas inclinado, passando atrás das costas (aberto na frente).
    t = np.linspace(.95, TAU - .95, 90); P = c + np.stack([np.sin(t) * R0, np.zeros(90), np.cos(t) * R0], 1) @ tilt.T
    for dy, rr in ((.020, .0042), (-.020, .0042)): k.tube(P + tilt[:, 1] * dy, rr, GO, GOLD, "spine", 5, raw=True)
    rng = np.random.default_rng(2)
    for i in range(23):
        a = .98 + (TAU - 1.96) * (i + .5) / 23; n = tilt @ np.array([math.sin(a), 0, math.cos(a)]); x = tilt @ np.array([math.cos(a), 0, -math.sin(a)]); R = np.stack([x, tilt[:, 1], n], 1); p = c + n * R0
        g = [(-.007, -.013), (-.007, .013), (.007, .013), (.007, -.013), (0, .0), (-.007, 0), (.007, 0), (0, .013), (0, -.013)]; q = rng.permutation(9)[:4]
        k.filigree(flatmap(p, R), [[g[q[j]], g[q[j + 1]]] for j in range(3)], MG, .0026, GLOW, "spine", n=4, segs=4, taper=False)
    for i, (a, h, s, yaw) in enumerate(((PI, .21, 1.25, 0), (PI - 1.05, .04, .95, -.5), (PI + 1.05, .09, .95, .5))):
        p = c + tilt @ np.array([math.sin(a) * (R0 - .04), h, math.cos(a) * (R0 - .04)]); openbook(k, p, rot(0, PI + yaw, 0) @ rot(-.55, 0, .12 * (i - 1)), s, [0x5a1c2c, 0x1c4a4a, 0x4a3a14][i], seed=i * 7)
        for j in range(4): a2 = j * 1.7 + i; k.gem(p + [math.cos(a2) * .11 * s, .06 + .035 * j * s, math.sin(a2) * .04], .0065, .010, MG, "spine", n=4, setting=GO, claw=False)
    # Estola de constelações: duas faixas na frente e capa curta estrelada atrás.
    for q in (1, -1):
        f = lambda u, v, q=q: T(q * (.42 + (u - .5) * .42), .405 - v * .40, .020 + .004 * np.sin(v * 9)); low = lambda u, v, q=q: S(q * (.36 + (u - .5) * .34), .01 - v * .42, .030 + .02 * v)
        for g in (f, low):
            k.cloth(g, 7, 14, NV, "body", SILK, .005, GO, .14, S_DYE); at = over(g, 1); at = at if at(.5, .5, .1)[2] > at(.5, .5, 0.)[2] else over(g, -1)
            st = [(.5 + .24 * math.sin(i * 2.3 + q), .1 + i * .16) for i in range(6)]; k.filigree(at, [[st[i], st[i + 1]] for i in range(5)], 0x8a9ae0, .0016, GLOW, "body", .004, n=4, segs=3, taper=False)
            for u, v in st: k.ball(at(u, v, .005), .0055, 0xfff0c0, GLOW, "body", seg=6)
    bk = back(b, .155, .21, .42, .010, 8, -.120, .04, .03); w = cape_bones(b); k.cloth(bk, 25, 12, NV, w, SILK, .005, GO, .07, S_DYE); at = over(bk, -1)
    st = rng.random((16, 2)) * [.86, .8] + [.07, .1]
    for u, v in st: k.ball(at(u, v, .004), .0036 + .0035 * noise(u * 90), 0xfff0c0, GLOW, w, seg=5)
    order = np.argsort(st[:, 0]); k.filigree(at, [[st[order[i]], st[order[i + 1]]] for i in range(0, 15) if abs(st[order[i], 1] - st[order[i + 1], 1]) < .38], 0x8a9ae0, .0016, GLOW, w, .004, n=4, segs=3, taper=False)
    # Ombreiras em lua crescente com esfera armilar, e tubos de pergaminho.
    for q in (1, -1):
        J = r["shoulderL"] * np.array([q, 1, 1]); B = PAD if q > 0 else PADR; m = dome(J + np.array([q * .004, .004, 0]), (.100, .090, .110), (q * .8, 1, 0)); a = np.linspace(-1.25, 1.25, 18)
        O = [(math.sin(x) * .95, -math.cos(x) * .85 + .15) for x in a] + [(math.sin(x) * .70, -math.cos(x) * .42 + .10) for x in a[::-1]]; k.plate([(u, -v) for u, v in O], m, GO, GOLD, B, .012, .010, .003, shade(GO, 1.3), sharp=True, n=44)
        k.plate(CIRC(.62, 20, .5), lambda u, v, o=0., m=m: m(u, v - .22, o), PU, SILK, B, .008, .008, .004, GO); p = J + np.array([q * .075, .135, 0])
        for i in range(3): k.ring(p, .034, .0028, GO, GOLD, B, rot(i * 1.1, i * .8, .3), 26, 5)
        k.ball(p, .014, MG, GLOW, B, seg=10); k.tube([p - [q * .004, .034, 0], m(0, .1, .0)], .005, GO, GOLD, B, 5, 2)
    belt(k, .036, .020, 0x4a2c1a, .018, HIDE, .4)
    for i, a0 in enumerate((1.25, 1.55, 1.85)):
        p = S(a0, -.03, .040); d = unit([.25, 1, .1 * i]); k.tube([p - d * .075, p + d * .075], .017, 0xe2d2a6, BONE, "body", 10, 3); k.ball(p + d * .080, (.019, .009, .019), GO, GOLD, "body", seg=9); k.ball(p - d * .080, (.019, .009, .019), GO, GOLD, "body", seg=9); k.tube([p - d * .012, p + d * .012], .0185, [0xa02a3a, PU, 0x1c6a6a][i], SILK, "body", 10, 2)
