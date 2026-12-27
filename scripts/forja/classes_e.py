"""Conjuntos exclusivos, parte 5: fé, música, morte, pedra, alquimia e tempo."""
from classes_a import PAD, PADR, back, lames, belt, skull, bonec
from classes_b import ALL, ground
from classes_c import CIRC, YB, lathe, crystal, cog
from forja import *


def sacerdote(k):
    """Catedral viva: rosácea de vitral atrás da cabeça, ombros em arco ogival e turíbulos acesos."""
    b = k.b; r, T, S = ALL(b); GO, IV, WH = 0xc8963a, 0xe8dcc0, 0xf4ecd8; GL = [0xd8283c, 0x2a62d8, 0xf0a828, 0x2aa86a, 0x8a3ac8]; VI = (.1, .1, .7, 0)
    c = np.array([0, r["head"][1] + .07, -.165]); P2 = lambda a, rr, z=0.: c + np.array([math.sin(a) * rr, math.cos(a) * rr, z])
    for rr, th in ((.245, .013), (.150, .008), (.066, .008)): k.ring(c, rr, th, GO, GOLD, "spine", None, 60 if rr > .2 else 40, 7)
    k.extrude(CIRC(.060, 24), c - [0, 0, .003], .006, GL[2], VI, "spine"); k.extrude(star(8, .050, .020), c + [0, 0, .004], .006, GO, GOLD, "spine"); k.extrude(star(8, .050, .020), c - [0, 0, .004], .006, GO, GOLD, "spine", YB)
    for i in range(12):
        a = i / 12 * TAU; k.tube([P2(a, .066), P2(a, .245)], [.006, .008], GO, GOLD, "spine", 6, 3); h = TAU / 24
        # Pétala de vidro com arco, e losango no anel de fora.
        O = [(math.sin(a + h + e) * q, math.cos(a + h + e) * q) for e, q in ((-.17, .076), (.17, .076), (.19, .115), (.11, .138), (0, .145), (-.11, .138), (-.19, .115))]
        k.extrude(O, c - [0, 0, .002], .004, GL[i % 5], VI, "spine")
        O = [(math.sin(a + h + e) * q, math.cos(a + h + e) * q) for e, q in ((0, .160), (.20, .197), (0, .234), (-.20, .197))]; k.extrude(O, c - [0, 0, .002], .004, GL[(i + 2) % 5], VI, "spine")
        for e in (-.215, .215): k.extrude([(math.sin(a + h + e + math.cos(x) * .038 / .2) * (.205 + math.sin(x) * .030), math.cos(a + h + e + math.cos(x) * .038 / .2) * (.205 + math.sin(x) * .030)) for x in np.linspace(0, TAU, 9)[:-1]] if False else [(math.sin(a + h + e) * .222 + math.cos(x) * .014, math.cos(a + h + e) * .222 + math.sin(x) * .014) for x in np.linspace(0, TAU, 11)[:-1]], c - [0, 0, .002], .004, GL[(i + 3) % 5], VI, "spine")
        k.tube([P2(a + h - .24, .150), P2(a + h, .197), P2(a + h + .24, .150)], .0045, GO, GOLD, "spine", 5, 8)
        d = P2(a, 1.) - c; k.extrude([(-.010, 0), (.010, 0), (.004, .030), (0, .062 if i % 3 == 0 else .040), (-.004, .030)], P2(a, .252, -.005), .010, GO, GOLD, "spine", rot(0, 0, -a), bev=.2); k.ball(P2(a + h, .262), .0105, GO, GOLD, "spine", seg=8)
    k.tube([c - [0, .24, 0], T(PI, .24, .012)], [.013, .017], GO, GOLD, "spine", 8, 5)
    # Ombros: três arcos ogivais sobrepostos com vitral no vão.
    for q in (1, -1):
        J = r["shoulderL"] * np.array([q, 1, 1]); B = PAD if q > 0 else PADR
        lames(k, q, 3, lambda i: WH if i % 2 == 0 else IV, GO, [(-.85, -.35), (-.80, .20), (-.45, .55), (0, .92), (.45, .55), (.80, .20), (.85, -.35), (.4, -.5), (-.4, -.5)], sharp=True, m=36, surf=(.35, .15, 0, 0))
        m = dome(J + np.array([q * .010, .010, 0]), (.106, .100, .118), (q, .9, 0)); k.plate([(-.30, -.32), (-.30, .14), (0, .56), (.30, .14), (.30, -.32)], m, GL[1 if q > 0 else 0], VI, B, .006, .008, .004, GO, sharp=True)
        k.filigree(m, [[(0, -.30), (0, .45)], [(-.28, .05), (0, .25), (.28, .05)], [(-.28, -.15), (.28, -.15)]], GO, .004, GOLD, B, .010, n=6, segs=5, taper=False)
        p = m(0, .85, .0); k.tube([p, p + [q * .01, .055, 0]], [.006, .005], GO, GOLD, B, 6, 2); k.extrude([(-.005, -.02), (.005, -.02), (.005, .008), (.020, .008), (.020, .018), (.005, .018), (.005, .038), (-.005, .038), (-.005, .018), (-.020, .018), (-.020, .008), (-.005, .008)], p + [q * .01, .065, -.004], .008, GO, GOLD, B, rot(0, 0, 0), bev=.1)
    # Turíbulos em corrente nos dois lados do quadril.
    for q in (1, -1):
        p = S(q * 1.25, -.20, .065)
        lathe(k, [(.056, .003), (.046, .010), (.034, .016), (.022, .029), (.004, .034)], p, GO, GOLD, "body", seg=16, flute=.05); lathe(k, [(-.006, .036), (-.022, .032), (-.038, .018), (-.046, .010), (-.054, .020), (-.058, .020)], p, GO, GOLD, "body", seg=16, flute=.05)
        k.ball(p - [0, .001, 0], (.031, .010, .031), 0xffb84a, GLOW, "body", seg=12); top = T(q * 1.2, .03, .030)
        for i in range(3): a = i / 3 * TAU; d = np.array([math.sin(a), 0, math.cos(a)]); k.chain([p + d * .034, p + d * .020 + [0, .08, 0], top], .0058, GO, GOLD, "body", n=11, segs=4)
        k.tube([p + [0, .05, 0], p + [.015, .10, .02], p + [-.012, .155, .012], p + [.010, .215, .025]], [.004, .010, .007, .0008], 0xffe8b0, (.6, 0, .45, 0), "body", 6, 18)
    # Estola longa bordada e casula às costas com sol.
    for q in (1, -1):
        f = lambda u, v, q=q: T(q * (.40 + (u - .5) * .36), .405 - v * .40, .018); g = lambda u, v, q=q: S(q * (.36 + (u - .5) * .30), .01 - v * .58, .026 + .02 * v)
        for h, fn in enumerate((f, g)):
            k.cloth(fn, 7, 16, 0xa82a2e, "body", SILK, .005, GO, .13, S_DYE); at = over(fn, 1); at = at if at(.5, .5, .1)[2] > at(.5, .5, 0.)[2] else over(fn, -1)
            for v in (.18, .5, .82): k.filigree(at, [[(.5, v - .07), (.5, v + .07)], [(.24, v - .02), (.76, v - .02)]] + [[(.5 + math.cos(a) * .10, v - .02 + math.sin(a) * .02), (.5 + math.cos(a) * .24, v - .02 + math.sin(a) * .05)] for a in (.8, 2.3, 3.9, 5.4)], GO, .0036, GOLD, "body", .003, n=5, segs=5, taper=False)
        for i in range(7): p = g(np.array((i + .5) / 7), np.array(1.)); k.tube([p, p + [0, -.045, .004]], [.0035, .0045], GO, GOLD, "body", 5, 3)
    belt(k, .032, .015, GO, .024, GOLD, .7); c = T(0., .30, .022); k.extrude(star(12, .046, .026), c, .007, GO, GOLD, "spine", bev=.1); k.gem(c + [0, 0, .006], .019, .012, 0xffe07a, "spine", n=10, setting=GO)


def bardo(k):
    """Orquestra de um só: leque de tubos de órgão às costas, gola de rufos, mangas de arlequim e pauta acesa."""
    b = k.b; r, T, S = ALL(b); TE, OR, GO, IV, PL = 0x14605c, 0xd8742a, 0xc8963a, 0xf0e6cc, 0x7a2a5a
    c = T(PI, .10, .045)
    # Órgão: treze tubos com bocas, em leque, com foles e caixa entalhada.
    k.extrude([(-.115, -.045), (.115, -.045), (.135, .030), (.095, .055), (-.095, .055), (-.135, .030)], c, .060, 0x6a3420, WOOD, "spine", YB, bev=.12)
    k.filigree(flatmap(c + [0, 0, -.060], YB), [[(q * .010, -.02), (q * .05, .025), (q * .095, .010), (q * .080, -.022), (q * .055, -.006)] for q in (1, -1)], GO, .0042, GOLD, "spine", .003, n=20, segs=5)
    k.gem(c + [0, .0, -.062], .014, .010, 0x5affd0, "spine", YB, n=8, setting=GO)
    for i in range(13):
        x = i - 6; a = x * .115; d = np.array([math.sin(a), math.cos(a), -.10]); d = d / np.linalg.norm(d); L = .54 - .036 * abs(x) + .015 * (i % 2); p = c + [x * .0165, .045, -.030 - .012 * (i % 2)]; rr = .0145 - .0005 * abs(x); X = unit(np.cross(d, [0, 0, 1])); R = np.stack([X, d, np.cross(X, d)], 1)
        k.tube([p, p + d * .035, p + d * .055, p + d * L], [rr * .45, rr * .8, rr, rr], 0xd8b45a if i % 2 else 0xb8bcc4, GOLD if i % 2 else STEEL, "spine", 12, 8); k.ring(p + d * L, rr, .0030, GO, GOLD, "spine", R @ rot(PI / 2, 0, 0), 14, 5)
        k.extrude(CIRC(rr * .8, 10), p + d * (L + .0002), .001, 0x0c0a0a, WOOL, "spine", R @ rot(-PI / 2, 0, 0)); k.extrude([(-rr * .7, 0), (rr * .7, 0), (rr * .6, .020), (0, .030), (-rr * .6, .020)], p + d * .075 - R[:, 2] * 0 + np.array([0, 0, -rr * .92]), .003, 0x0c0a0a, WOOL, "spine", YB)
    for t in (.24, .38): P = [c + [math.sin(x) * (t + .05), .045 + math.cos(x) * (t + .05) - .05, -.030 - t * .10 - .022] for x in np.linspace(-.72, .72, 16)]; k.tube(P, .0075, GO, GOLD, "spine", 6, raw=True)
    # Pauta musical luminosa em volta do corpo, com notas.
    n = 90; t = np.linspace(0, 1, n); a = .9 + t * TAU * 1.05; rad = .34 + .03 * np.sin(t * 13); y = b.hip - .02 + t * .34 + .025 * np.sin(t * 17)
    for l in range(4): k.tube(np.stack([np.sin(a) * rad, y + l * .014, np.cos(a) * rad * .92], 1), .0014, 0x7affe0, GLOW, "spine", 3, raw=True)
    for i in range(12):
        j = 4 + i * 7; p = np.array([math.sin(a[j]) * rad[j], y[j] + .014 * (i * 5 % 4), math.cos(a[j]) * rad[j] * .92]); R = rot(0, a[j], .3); col = [0xffd27a, 0x7affe0, 0xff9ac0][i % 3]; k.ball(p, (.0125, .009, .006), col, GLOW, "spine", R, 8); k.tube([p + R @ np.array([.011, 0, 0]), p + R @ np.array([.011, .048, 0])], .0022, col, GLOW, "spine", 4, 2)
        k.tube([p + R @ np.array([.011, .048, 0]), p + R @ np.array([.024, .036, 0]), p + R @ np.array([.024, .020, 0])], [.0045, .0035, .0008], col, GLOW, "spine", 4, 6)
    # Rufos: gola plissada em dois andares.
    for lay in range(2):
        def ruff(u, v, lay=lay): A = u * TAU; rad = .070 + (.105 - .022 * lay) * v; return np.stack([np.sin(A) * rad, b.hip + .420 + .022 * lay + .012 * v + np.sin(u * TAU * 18 + lay) * .012 * v, np.cos(A) * rad * .92 - .006], -1)
        k.cloth(ruff, 109, 4, [OR, IV][lay], "spine", SILK, .003, GO, .16, 0)
    # Mangas bufantes de arlequim com guizos.
    for q in (1, -1):
        J = r["shoulderL"] * np.array([q, 1, 1]); B = PAD if q > 0 else PADR; o = J + np.array([q * .018, -.022, 0])
        A, H = np.meshgrid(np.linspace(0, TAU, 65), np.linspace(.02, PI - .30, 15)); bump = 1 + .075 * np.abs(np.sin(A * 6)); V = np.stack([np.sin(H) * np.sin(A) * .100 * bump, np.cos(H) * .100, np.sin(H) * np.cos(A) * .108 * bump], -1).reshape(-1, 3); i = np.arange(15 * 65).reshape(15, 65); F = np.vstack([np.stack([i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[:-1, 1:].ravel()], 1), np.stack([i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()], 1)])
        col = np.where((np.floor(A / TAU * 12 + .001) % 2 == 0)[..., None], srgb(TE), srgb(OR)).reshape(-1, 3); k.add(V @ rot(0, 0, -.20 * q).T + o, F, col, SILK, B)
        L = b.limb("shoulder" + "LR"[q < 0], "elbow" + "LR"[q < 0]); k.loop(L(np.linspace(0, TAU, 25)[:-1], np.full(24, .42), .010), .011, GO, GOLD, "shoulder" + "LR"[q < 0], 7)
        for j in range(8): a0 = j / 8 * TAU; p = L(np.array([a0]), np.array([.46]), .018)[0]; k.ball(p, .0125, GO, GOLD, "shoulder" + "LR"[q < 0], seg=9); k.ring(p, .0125, .002, shade(GO, .6), GOLD, "shoulder" + "LR"[q < 0], rot(PI / 2, 0, 0), 12, 4)
    # Saiote de losangos com guizos nas pontas.
    for lay in range(2):
        for i in range(12):
            a0 = (i + .5 * lay) / 12 * TAU; L = .15 + .045 * lay; m = lambda u, v, o=0.: S(u, v, o + .10 * np.clip(-v, 0, 1)); k.plate([(a0 - .27, .012), (a0 + .27, .012), (a0 + .24, -L * .45), (a0, -L * 1.2), (a0 - .24, -L * .45)], m, [TE, OR, PL, IV][(i * 2 + lay) % 4], SILK, "body", .004, .006, .003, GO, GOLD, lift=.024 - .008 * lay, slot=0, n=16, rings=3); k.ball(m(a0, -L * 1.2 - .012, .030), .0115, GO, GOLD, "body", seg=8)
    belt(k, .030, .020, PL, .024, SILK, .6)


def ceifador(k):
    """Última hora: ampulheta colossal de almas às costas, manto de penas de corvo e dois corvos à espreita."""
    b = k.b; r, T, S = ALL(b); BK, SL, SI, GH = 0x16161c, 0x2c3140, 0x868c98, 0x8ae8ff; rng = np.random.default_rng(6)
    c = T(PI, .24, .205); R = rot(0, 0, .20)
    for h in (.165, -.165): lathe(k, [(.014, .070), (.008, .084), (-.008, .084), (-.014, .070)], c + R @ np.array([0, h, 0]), SI, STEEL, "spine", R, 8); k.ring(c + R @ np.array([0, h, 0]), .084, .006, 0x4a4e58, IRON, "spine", R @ rot(PI / 2, 0, 0), 8, 5)
    prof = [(.148, .030), (.138, .056), (.105, .062), (.062, .050), (.025, .022), (0, .010), (-.025, .022), (-.062, .050), (-.105, .062), (-.138, .056), (-.148, .030)]
    lathe(k, prof[:6], c, lambda V: np.where((((V - c) @ R)[:, 1] < .080)[:, None], srgb(GH), srgb(0x2c4a5a)), (.06, .1, .65, 0), "spine", R, 20); lathe(k, prof[5:], c, lambda V: np.where((((V - c) @ R)[:, 1] < -.070)[:, None], srgb(GH), srgb(0x2c4a5a)), (.06, .1, .65, 0), "spine", R, 20)
    for i in range(4):
        a = i / 4 * TAU + PI / 4; d = np.array([math.sin(a), 0, math.cos(a)]); k.tube([c + R @ (d * .070 + [0, h, 0]) for h in np.linspace(.155, -.155, 40)], .0085, SI, STEEL, "spine", 7, raw=True, ridges=lambda t, a: 1 + .28 * np.sin(t * 60)); V, F = skull(260); k.solid(V, F, c + R @ (d * .078 + [0, .168, 0]), bonec(V, 0xc8c4b8), BONE, "spine", R @ rot(0, a, 0), scale=.42)
    for q in (1, -1): k.chain([c + R @ np.array([q * .06, .165, .02]), T(PI - q * .85, .40, .020), T(PI - q * 1.7, .36, .020)], .010, SI, IRON, "spine", n=10, segs=5)
    # Manto de penas de corvo, denso nos ombros e longo nas costas.
    bk = back(b, .16, .27, .92, .015, 8, -.135, .05, .03, 1.); w = cape_bones(b); k.cloth(bk, 25, 20, BK, w, WOOL, .005, None, 0, S_DYE, tatter=.2); at = over(bk, -1)
    for row in range(9, -1, -1):
        n = 11 + row % 2
        for i in range(n):
            u = min(1, max(0, (i + .5 * (row % 2)) / (n - .5) + .03 * (rng.random() - .5))); v = .10 * row; p0 = at(u, v, .006); p1 = at(min(1, max(0, u + .04 * (rng.random() - .5))), v + .19 + .05 * rng.random(), .022 + .02 * rng.random()); nn = at(u, v, .1) - at(u, v, 0.)
            k.feather(p0, p1, .026, BK if rng.random() < .7 else SL, 0x3a4660, w, curl=.12, normal=nn, surf=(.35, .15, 0, FUR), n=6, split=.12, thick=.002)
    for q in (1, -1):
        J = r["shoulderL"] * np.array([q, 1, 1]); B = PAD if q > 0 else PADR
        for row in range(4):
            m = dome(J + np.array([q * .004, .006, 0]), (.100 + .004 * (3 - row), .092, .112), (q * .6, 1, 0)); n = 13
            for i in range(n):
                a = i / n * TAU + row * .25; u, v = math.cos(a), math.sin(a); s0, s1 = .75 - .22 * row, 1.28 - .22 * row; p0 = m(u * s0, v * s0, .004 + .004 * row); p1 = m(u * s1, v * s1, .028 + .006 * row) + [q * .012, -.01, 0]; k.feather(p0, p1, .025, BK if (i + row) % 3 else SL, 0x3a4660, B, curl=.14, normal=m(u * s0, v * s0, .1) - m(u * s0, v * s0, 0.), surf=(.35, .15, 0, FUR), n=5, thick=.002)
        # Corvo pousado.
        o = J + np.array([q * .020, .165, -.010]); Ra = rot(0, q * .55, 0); W = lambda *p: o + Ra @ np.array(p, float)
        s = Sdf((-.05, -.08, -.08), (.05, .10, .09), 56); s.ell((0, 0, -.005), (.028, .036, .044), .01); s.ell((0, .048, .022), (.019, .020, .022), .016); s.cap((0, -.010, -.035), (0, -.030, -.078), .016, .008, .012); V, F = s.mesh(700); k.solid(V, F, o, BK, (.3, .2, 0, FUR), B, Ra)
        k.horn([W(0, .050, .038), W(0, .048, .062), W(0, .034, .076)], .0085, 0x2c2c32, 0x0e0e12, B, LACQ, rings=0, n=9, segs=7)
        for e in (1, -1):
            k.ball(W(.014 * e, .054, .034), .0045, GH, GLOW, B, seg=6)
            for i in range(6): k.feather(W(.026 * e, .016 - .008 * i, .010 - .010 * i), W(.024 * e, -.030 - .010 * i, -.062 - .010 * i), .013, BK, 0x3a4660, B, normal=Ra @ np.array([e, .2, 0]), n=4, surf=(.35, .15, 0, FUR))
        for i in range(5): k.feather(W((i - 2) * .005, -.022, -.070), W((i - 2) * .013, -.045, -.135), .012, BK, 0x3a4660, B, normal=(0, 1, 0), n=4, surf=(.35, .15, 0, FUR))
    # Lanterna de almas e foices miúdas pendentes no cinto.
    belt(k, .032, .020, 0x2a2420, .020, HIDE, .5)
    p = S(-1.05, -.16, .060); lathe(k, [(.080, .004), (.066, .016), (.050, .040), (.044, .040)], p, 0x3a3c44, IRON, "body", seg=6); lathe(k, [(-.046, .040), (-.054, .044), (-.064, .024)], p, 0x3a3c44, IRON, "body", seg=6); k.tube([p + [0, -.04, 0], p + [.012, -.005, .004], p + [-.006, .02, 0], p + [.002, .046, 0]], [.016, .024, .014, .001], GH, GLOW, "body", 9, 14)
    for i in range(6): a = i / 6 * TAU; d = np.array([math.sin(a), 0, math.cos(a)]) * .038; k.tube([p + d + [0, .046, 0], p + d + [0, -.048, 0]], .004, 0x3a3c44, IRON, "body", 5, 2)
    k.chain([p + [0, .082, 0], T(-1.0, .035, .022)], .008, SI, IRON, "body", n=6, segs=4); V, F = skull(700)
    for a0, sc in ((0, .85), (.42, .6), (-.42, .6)): p = T(a0, .030, .034); k.solid(V, F, p, bonec(V, 0xc8c4b8), BONE, "body", ground(b, p * [1, 0, 1]), scale=sc)


def slab(k, p, R, w, h, d, bone, seed, rune=0x5ad8ff, col=0x5c6068, runes=2):
    """Laje de pedra lascada com runas acesas dos dois lados."""
    rng = np.random.default_rng(seed); j = lambda s: (rng.random() - .5) * s
    O = [(-w + j(.2) * w, -h), (-w * .3, -h * 1.12 + j(.1) * h), (w * .5, -h * 1.02), (w, -h * .8), (w * (1 + j(.2)), h * .2), (w * .9, h * .85), (w * .4, h * (1.08 + j(.15))), (-w * .2, h * (1.0 + j(.1))), (-w * .85, h * .9), (-w * 1.04, h * .1)]
    k.extrude(O, np.asarray(p) - np.asarray(R)[:, 2] * d / 2, d, lambda V: srgb(col) * (.75 + .5 * noise(np.round(V[:, 0] * 50) + np.round(V[:, 1] * 50) * 3 + seed))[:, None], ROCK, bone, R, bev=.14)
    g = [(-.4, -.8), (-.4, .8), (.4, .4), (.4, -.4), (0, 0), (0, .8), (0, -.8), (.4, .8), (-.4, 0)]
    for side in (1, -1):
        RR = np.asarray(R) @ (np.eye(3) if side > 0 else YB); F_ = flatmap(np.asarray(p) + RR[:, 2] * (d / 2 + .0015), RR)
        for i in range(runes):
            cy = h * (.75 - 1.5 * (i + .5) / runes); q = rng.permutation(9)[:4]; s = min(w * .85, h / runes * .75); k.filigree(F_, [[(g[q[a]][0] * s, cy + g[q[a]][1] * s * .75), (g[q[a + 1]][0] * s, cy + g[q[a + 1]][1] * s * .75)] for a in range(3)], rune, max(.0026, w * .055), GLOW, bone, n=4, segs=4, taper=False)


def runico(k):
    """Círculo de pedras: sete menires rúnicos flutuando às costas, ombros de rocha partida e placas de juramento."""
    b = k.b; r, T, S = ALL(b); ST, RU, BR = 0x5c6068, 0x5ad8ff, 0xa8763a
    c = np.array([0, b.hip + .34, -.21])
    for i in range(7):
        a = (i - 3) * .56; L = .36 + .04 * math.cos(a); h = [.085, .10, .115, .135, .115, .10, .085][i]; p = c + [math.sin(a) * L, math.cos(a) * L * 1.02, .05 * abs(math.sin(a)) - .03]; R = rot(0, 0, -a) @ rot(-.12, 0, 0); slab(k, p, R, .042 + .006 * (i == 3), h, .034, "spine", 10 + i)
        for j in range(3): q = c + (p - c) * (.52 + .11 * j) + [.018 * math.sin(i * 3 + j * 2), .012 * math.cos(j * 4 + i), 0]; k.ball(q, .0095 + .005 * noise(i * 3 + j), ST, ROCK, "spine", rot(i, j, i * j), 5)
    k.extrude(CIRC(.075, 8), c + [0, -.04, .01], .030, ST, ROCK, "spine", YB, bev=.15); k.gem(c + [0, -.04, -.022], .034, .024, RU, "spine", YB, n=8, setting=BR)
    k.ring(c + [0, -.04, -.004], .150, .006, RU, GLOW, "spine", None, 48, 4)
    for i in range(16): a = i / 16 * TAU; d = np.array([math.sin(a), math.cos(a), 0]); k.tube([c + [0, -.04, -.004] + d * .150, c + [0, -.04, -.004] + d * (.178 if i % 2 else .198)], [.0045, .001], RU, GLOW, "spine", 4, 2)
    k.tube([c + [0, -.04, .01], T(PI, .27, .0)], [.030, .045], BR, GOLD, "spine", 8, 3)
    # Ombros: rocha partida com fendas acesas.
    for q in (1, -1):
        J = r["shoulderL"] * np.array([q, 1, 1]); B = PAD if q > 0 else PADR; rng = np.random.default_rng(3 + q); m = dome(J + np.array([q * .004, .002, 0]), (.106, .096, .116), (q * .8, 1, 0)); k.plate(CIRC(.92, 24, .85), m, RU, GLOW, B, .006, .003, .004, RU, GLOW, rings=3)
        for i, (u, v, s) in enumerate(((0, .02, .062), (-.55, .10, .050), (.55, .08, .050), (-.28, .52, .044), (.28, .54, .046), (-.32, -.48, .046), (.30, -.46, .044), (0, -.80, .038), (.72, -.35, .034), (-.72, -.32, .034))):
            p = m(u, v, .010 + .012 * rng.random()); n = unit(m(u, v, .1) - m(u, v, 0.)); R = ground(b, n) @ rot(0, 0, rng.random() * 2); O = [(math.cos(a) * s * (.86 + .28 * rng.random()), math.sin(a) * s * (.86 + .28 * rng.random())) for a in np.linspace(0, TAU, 8)[:-1]]
            k.extrude(O, p - n * .010, .028 + .014 * rng.random(), lambda V: srgb(ST) * (.8 + .4 * noise(np.round(V[:, 0] * 60) + np.round(V[:, 1] * 60) * 3))[:, None], ROCK, B, R, bev=.25, dome=.006)
        slab(k, J + np.array([q * .085, .125, 0]), rot(0, PI / 2, 0) @ rot(0, 0, 0) @ rot(-.35 * q, 0, 0), .036, .070, .028, B, 40 + q)
    # Placas de juramento no quadril e runas no peito e braços.
    belt(k, .034, .020, BR, .018, GOLD, .6)
    for i in range(9):
        a0 = (i + .5) / 9 * TAU + .001; p = S(a0, -.095, .040); R = ground(b, p * [1, 0, 1]) @ rot(.16, 0, 0); slab(k, p, R, .040, .078 + .012 * (i % 2), .018, "body", 60 + i, runes=2); [k.ring(S(a0 + e, -.004, .034), .010, .003, BR, GOLD, "body", R @ rot(0, PI / 2, 0), 12, 4) for e in (-.10, .10)]
    fl = lambda u, v, o=0.: T(np.asarray(u) / .16, .27 + np.asarray(v), .008 + o)
    k.filigree(fl, [[(0, .10), (-.055, .03), (0, -.05), (.055, .03), (0, .10)], [(0, .13), (0, -.10)], [(-.085, .08), (-.055, .03), (-.085, -.02)], [(.085, .08), (.055, .03), (.085, -.02)]], RU, .0050, GLOW, "body", n=20, segs=5, taper=False)
    for sd in "LR":
        L = b.limb("elbow" + sd, "wrist" + sd)
        for i in range(4): a0 = (PI / 2 if sd == "L" else -PI / 2) + (i - 1.5) * .7; p = L(np.array([a0]), np.array([.42]), .010)[0]; R = ground(b, (p - (r["elbow" + sd] + r["wrist" + sd]) / 2) * [1, 0, 1]); slab(k, p, R, .022, .060, .014, "elbow" + sd, 80 + i, runes=1)


def flask(k, p, s, liquid, bone, R=None, level=.35, cork=True):
    R = np.eye(3) if R is None else np.asarray(R); p = np.asarray(p, float)
    lathe(k, [(1.35 * s, .24 * s), (1.30 * s, .32 * s), (1.22 * s, .24 * s), (.85 * s, .24 * s), (.62 * s, .60 * s), (.30 * s, .92 * s), (0, 1. * s), (-.35 * s, .92 * s), (-.70 * s, .66 * s), (-.88 * s, .30 * s)], p, lambda V: np.where((((V - p) @ R)[:, 1] < level * s)[:, None], srgb(liquid), srgb(0xa8c4c0) * .7), (.05, .1, .55, 0), bone, R, 16)
    if cork: k.tube([p + R @ np.array([0, 1.28 * s, 0]), p + R @ np.array([0, 1.62 * s, 0])], [.20 * s, .26 * s], 0x9a6a3a, WOOD, bone, 8, 2)
    k.ring(p + R @ np.array([0, .84 * s, 0]), .26 * s, .05 * s, 0xb08a40, GOLD, bone, R @ rot(PI / 2, 0, 0), 14, 5)


def alquimista(k):
    """Laboratório às costas: alambique fervente, serpentina de cobre, retortas e cartucheira de elixires."""
    b = k.b; r, T, S = ALL(b); CU, BR, WD, LE = 0xb0602c, 0xb98a3c, 0x5a3620, 0x4a2c1a; LQ = [0x7dff3a, 0xff5ac8, 0x3ac8ff, 0xffa02a, 0xb05aff]
    c = T(PI, .16, .070)
    # Armação de madeira com tampo.
    for x in (-.115, .115): k.tube([c + [x, -.17, 0], c + [x, .24, 0]], .011, WD, WOOD, "spine", 7, 6); k.ball(c + [x, .245, 0], .016, BR, GOLD, "spine", seg=8)
    for y in (-.13, .055, .20): k.tube([c + [-.125, y, 0], c + [.125, y, 0]], .009, WD, WOOD, "spine", 7, 4)
    k.extrude([(-.125, -.012), (.125, -.012), (.125, .012), (-.125, .012)], c + [0, -.135, .02], .105, WD, WOOD, "spine", YB, bev=.05)
    # Caldeirão de cobre com fogo e balão de vidro gigante.
    o = c + [.045, -.045, -.052]; flask(k, o + [0, .055, 0], .064, LQ[0], "spine", level=.2, cork=False); k.ring(o, .058, .008, BR, GOLD, "spine", rot(PI / 2, 0, 0), 26, 6)
    for i in range(3): a = i / 3 * TAU + .3; k.tube([o + [math.sin(a) * .058, 0, math.cos(a) * .058], o + [math.sin(a) * .066, -.082, math.cos(a) * .050]], .006, 0x3a3a40, IRON, "spine", 6, 2)
    for i in range(5): a = i * 1.3; k.tube([o + [math.sin(a) * .018, -.078, math.cos(a) * .018], o + [math.sin(a) * .024, -.055, math.cos(a) * .022], o + [math.sin(a) * .006, -.022 + .01 * (i % 2), 0]], [.010, .013, .001], 0xff9a2a, GLOW, "spine", 6, 8)
    for i in range(9): k.ball(o + np.array([(noise(i * 3) - .5) * .08, .050 + noise(i * 7) * .025, -.052 - noise(i) * .010]), .004 + .004 * noise(i * 5), 0xd8ffb0, GLOW, "spine", seg=6)
    # Bico em cisne, serpentina e frasco coletor.
    p = o + [0, .150, 0]; k.tube([p - [0, .016, 0], p + [0, .035, 0], p + [-.02, .085, 0], p + [-.075, .092, -.004], p + [-.100, .050, -.004], p + [-.100, .020, 0]], [.017, .020, .017, .012, .009, .008], CU, GOLD, "spine", 10, 30)
    q0 = p + [-.100, .020, 0]; t = np.linspace(0, 1, 100); k.tube(np.stack([q0[0] + np.sin(t * TAU * 6) * .028, q0[1] - t * .125, q0[2] + np.cos(t * TAU * 6) * .028 - .010], 1), .0062, CU, GOLD, "spine", 6, raw=True); flask(k, q0 + [0, -.185, -.008], .040, LQ[1], "spine", level=.1, cork=False)
    # Estante de cima com tubos de ensaio e chaminé com fumaça.
    for i in range(7): x = -.09 + .03 * i; h = c + [x, .205, -.012]; lathe(k, [(.050, .0095), (.046, .0115), (.040, .0095), (-.022, .0095), (-.030, .005)], h, LQ[i % 5], (.05, .1, .6, 0), "spine", seg=10); k.tube([h + [0, .046, 0], h + [0, .062, 0]], [.008, .0095], 0x9a6a3a, WOOD, "spine", 7, 2)
    for i in range(3):
        base = p + [-.02 + .012 * i, .090, -.01]; k.tube([base, base + [.015 * (i - 1), .07, -.02], base + [-.02 * (i - 1), .13, -.01], base + [.03 * (i - 1), .20, -.03]], [.007, .014, .012, .001], 0xc8ffa0, (.7, 0, .4, 0), "spine", 7, 16)
    # Mangueiras até o punho com seringa-injetor.
    L = b.limb("elbowR", "wristR"); sh = r["shoulderR"]
    k.tube([c + [-.10, .02, -.02], c + [-.18, .10, -.02], sh + [-.075, .085, -.04], sh + [-.105, .02, .01]], .0085, 0x3a2a20, HIDE, PADR, 7, 28, ridges=lambda t, a: 1 + .16 * np.sin(t * 170))
    for i in range(3): p2 = L(np.array([-PI / 2 + (i - 1) * .62]), np.array([.45]), .016)[0]; k.tube([p2 + [0, .055, 0], p2 - [0, .045, 0]], .0125, LQ[i + 1], (.05, .1, .6, 0), "elbowR", 9, 2); [k.ring(p2 + [0, y, 0], .0135, .0035, BR, GOLD, "elbowR", rot(PI / 2, 0, 0), 12, 5) for y in (.055, 0, -.045)]
    for v in (.22, .66): k.loop(L(np.linspace(0, TAU, 25)[:-1], np.full(24, v), .006), .009, LE, HIDE, "elbowR", 6, flat=.5)
    # Ombros: almofariz com pilão à esquerda e dome de cobre à direita.
    for q in (1, -1):
        J = r["shoulderL"] * np.array([q, 1, 1]); B = PAD if q > 0 else PADR; m = dome(J + np.array([q * .004, .0, 0]), (.098, .090, .110), (q * .8, 1, 0)); k.plate([(-.9, .1), (-.5, .62), (.5, .62), (.9, .1), (.6, -.5), (-.6, -.5)], m, CU if q < 0 else LE, GOLD if q < 0 else HIDE, B, .010, .010, .005, BR); k.rivets([m(u, -.36, .012) for u in np.linspace(-.5, .5, 6)], .006, BR, GOLD, B)
        if q > 0:
            o = J + np.array([.020, .125, 0]); lathe(k, [(.040, .034), (.046, .046), (.036, .046), (.0, .038), (-.026, .022), (-.034, .032), (-.040, .032)], o, 0x8a8c84, ROCK, B, rot(0, 0, -.2), 18); k.ball(o + [.008, .036, 0], (.034, .008, .034), LQ[4], GLOW, B, seg=10); k.tube([o + [.0, .030, 0], o + [.045, .10, .02]], [.008, .012], 0x8a8c84, ROCK, B, 8, 3)
        else: flask(k, J + np.array([-.030, .135, 0]), .030, LQ[2], B, rot(0, 0, .3))
    # Cartucheira de frascos em diagonal e cinto de elixires.
    t = np.linspace(0, TAU, 60)[:-1]; P = T(t, .23 + .16 * np.sin(t), .014); k.loop(P, .018, LE, HIDE, "body", 6, flat=.35)
    for i in range(0, 59, 4):
        if abs(math.sin(t[i])) > .84 or math.cos(t[i]) < 0: continue
        n = unit(P[i] * [1, 0, 1]); tan = unit(P[(i + 1) % 59] - P[i - 1]); e = -np.cross(n, tan); R = np.stack([np.cross(e, n), e, n], 1); flask(k, P[i] + n * .016, .015, LQ[i % 5], "body", R)
    belt(k, .030, .020, LE, .016, HIDE, .4)
    for i in range(9): a0 = -2.0 + i * .5; p = S(a0, -.030, .046); flask(k, p, .026 + .006 * (i % 2), LQ[(i * 2) % 5], "body"); k.tube([p + [0, .03, 0], T(a0, .032, .020)], .004, LE, HIDE, "body", 5, 3)


def cronomante(k):
    """Relojoeiro do infinito: mostrador colossal às costas com ponteiros, engrenagens, ampulheta e planetário."""
    b = k.b; r, T, S = ALL(b); GO, BR, NV, SV, TM = 0xcf9c3e, 0x9a6428, 0x161a3a, 0xa8b0c0, 0x8ad8ff
    c = np.array([0, b.hip + .43, -.205]); R0 = .285; P = lambda a, q, z=0.: c + np.array([math.sin(a) * q, math.cos(a) * q, z])
    for q, th in ((R0, .015), (R0 * .80, .006), (R0 * .30, .008)): k.ring(c, q, th, GO, GOLD, "spine", None, 64 if q > .2 else 30, 7)
    k.ring(c, R0 * .90, .0025, NV, LACQ, "spine", None, 64, 8, flat=9)
    # Doze algarismos romanos em relevo, nas duas faces.
    ROM = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"]
    for side in (1, -1):
        for i, tx in enumerate(ROM):
            a = i / 12 * TAU * side; o = P(a, R0 * .90, .0055 * side); R = (np.eye(3) if side > 0 else YB) @ rot(0, 0, -i / 12 * TAU); x = -.0065 * (len(tx) - 1)
            for ch in tx: k.filigree(flatmap(o, R), {"I": [[(x, -.016), (x, .016)]], "V": [[(x - .006, .016), (x, -.016)], [(x, -.016), (x + .006, .016)]], "X": [[(x - .006, .016), (x + .006, -.016)], [(x - .006, -.016), (x + .006, .016)]]}[ch], TM, .0024, GLOW, "spine", n=2, segs=4, taper=False); x += .013
    for i in range(60): a = i / 60 * TAU; k.tube([P(a, R0 * 1.03), P(a, R0 * (1.12 if i % 5 == 0 else 1.065))], [.0065 if i % 5 == 0 else .003, .002], GO, GOLD, "spine", 4, 2)
    for i in range(4): a = i / 4 * TAU; k.extrude([(-.018, 0), (.018, 0), (.010, .020), (0, .060), (-.010, .020)], P(a, R0 * 1.04, -.006), .012, GO, GOLD, "spine", rot(0, 0, -a), bev=.2); k.gem(P(a, R0 * 1.02, -.010), .015, .012, TM, "spine", YB, n=8, setting=SV)
    # Ponteiros filigranados e raios.
    for a, L, z in ((-.95, .235, -.022), (.75, .160, -.028), (2.6, .200, -.034)):
        d = P(a, 1.) - c; s = np.array([d[1], -d[0], 0]); o = c + [0, 0, z]; k.tube([o - d * .05, o + d * L * .62], [.0085, .005], SV, STEEL, "spine", 6, 4, flat=.6); k.ring(o + d * L * .68, .017, .0045, SV, STEEL, "spine", None, 18, 5); k.extrude([(-.014, 0), (.014, 0), (0, L * .26)], o + d * L * .74 + [0, 0, -.003], .006, SV, STEEL, "spine", rot(0, 0, -a), bev=.2)
    k.extrude(CIRC(.024, 18), c + [0, 0, -.016], .024, GO, GOLD, "spine", YB, bev=.2); k.ball(c + [0, 0, -.042], (.015, .015, .010), TM, GLOW, "spine", seg=10)
    for i in range(6): a = i / 6 * TAU + .26; k.tube([P(a, R0 * .30), P(a + .18, R0 * .55, .006), P(a, R0 * .80)], .0055, GO, GOLD, "spine", 6, 12)
    # Engrenagens atrás do mostrador.
    for x, y, q, h in ((.10, -.10, .080, .018), (-.085, -.125, .062, .012), (-.13, .05, .050, .022), (.02, .125, .058, .014), (.135, .055, .042, .010)): cog(k, c + [x, y, .030 + h * .3], q, .012, BR if q > .055 else GO, "spine", YB, int(q * 220), 5)
    k.tube([c + [0, 0, .02], T(PI, .36, .0)], [.022, .030], BR, GOLD, "spine", 8, 3)
    # Ampulheta no ombro esquerdo, planetário no direito.
    for q in (1, -1):
        J = r["shoulderL"] * np.array([q, 1, 1]); B = PAD if q > 0 else PADR; lames(k, q, 3, NV, GO, [(-.9, .05), (-.55, .52), (0, .66), (.55, .52), (.9, .05), (.55, -.30), (0, -.50), (-.55, -.30)], m=30, surf=LACQ, relief=lambda u, v: .003 * np.exp(-((np.hypot(u, v * 1.3) - .5) / .05) ** 2)); o = J + np.array([q * .030, .165, 0]); R = rot(0, 0, -.22 * q)
        if q > 0:
            for h in (.062, -.062): lathe(k, [(.007, .032), (0, .040), (-.007, .032)], o + R @ np.array([0, h, 0]), GO, GOLD, B, R, 14)
            lathe(k, [(.056, .014), (.050, .028), (.026, .024), (.006, .006), (-.006, .006), (-.026, .024), (-.050, .028), (-.056, .014)], o, lambda V: np.where((np.abs(((V - o) @ R)[:, 1] + .02) < .034)[:, None], srgb(0xffd88a), srgb(0x5a88a0)), (.05, .1, .6, 0), B, R, 16)
            for i in range(3): a = i / 3 * TAU; d = np.array([math.sin(a) * .034, 0, math.cos(a) * .034]); k.tube([o + R @ (d + [0, .06, 0]), o + R @ (d - [0, .06, 0])], .004, GO, GOLD, B, 5, 3)
        else:
            k.ball(o, .019, 0xffc84a, GLOW, B, seg=12); k.tube([o - [0, .07, 0], o], .005, GO, GOLD, B, 6, 2)
            for i, (rr, sz, cl) in enumerate(((.036, .006, 0xc05a3a), (.054, .009, 0x3a8ad8), (.076, .012, 0xd8b070))): Q = rot(PI / 2 + .3 * i, .25 * i, 0); k.ring(o, rr, .0022, GO, GOLD, B, Q, 32, 4); a = 1.9 * i + .5; k.ball(o + Q @ np.array([math.cos(a) * rr, math.sin(a) * rr, 0]), sz, cl, LACQ, B, seg=9)
    # Relógios de bolso e pêndulo na cintura; engrenagem no peito.
    belt(k, .032, .017, GO, .020, GOLD, .7)
    for i, a0 in enumerate((-1.7, -1.15, -.55, .55, 1.15, 1.7)):
        L = .09 + .05 * (i % 3); p = S(a0, .01 - L, .044); R = ground(b, p * [1, 0, 1]); k.chain([S(a0, .02, .030), p + [0, .028, 0]], .0055, GO, GOLD, "body", n=6, segs=4); k.extrude(CIRC(.026, 20), p - R[:, 2] * .005, .010, GO, GOLD, "body", R, bev=.2); k.extrude(CIRC(.021, 18), p + R[:, 2] * .005, .002, 0xf0e6cc, BONE, "body", R); k.filigree(flatmap(p + R[:, 2] * .009, R), [[(0, 0), (0, .015)], [(0, 0), (.010, -.004)]], NV, .0018, LACQ, "body", n=2, segs=4, taper=False)
    f = lambda u, v: S((u - .5) * .42, .015 - v * .50, .026 + .02 * v); k.cloth(f, 9, 14, NV, "body", SILK, .005, GO, .12, S_DYE); at = over(f, 1); at = at if at(.5, .5, .1)[2] > at(.5, .5, 0.)[2] else over(f, -1)
    k.filigree(at, [[(.5 + .30 * math.cos(x), .5 + .16 * math.sin(x) * 1.0) for x in np.linspace(0, TAU, 14)], [(.5, .5), (.5, .38)], [(.5, .5), (.66, .53)]] + [[(.5, .72 + .05 * i), (.5 + .12 * (-1) ** i, .745 + .05 * i), (.5, .77 + .05 * i)] for i in range(4)], TM, .0030, GLOW, "body", .003, n=26, segs=4, taper=False)
    q = T(0., .30, .014); cog(k, q, .042, .010, GO, "spine", np.eye(3), 14, 6); k.gem(q + [0, 0, .010], .015, .012, TM, "spine", n=10, setting=SV)
