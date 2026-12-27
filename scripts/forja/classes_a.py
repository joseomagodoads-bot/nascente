"""Conjuntos exclusivos, parte 1: linha de frente e lâminas. Um tema por classe, sem peça repetida."""
from forja import *

PAD = lambda V: [("shoulderL", .55), ("spine", .45)]
PADR = lambda V: [("shoulderR", .55), ("spine", .45)]


def back(b, w0=.155, w1=.28, L=.86, fold=.02, waves=10.5, z=-.118, out=.035, top=.035, seed=0., curl=0.):
    """Caimento de pano nas costas: (u, v) → ponto, preso na linha dos ombros."""
    y0 = b.rest["cape0"][1]
    def f(u, v):
        x = (u - .5) * 2
        w = w0 + (w1 - w0) * np.clip(v, 0, 1.2) ** .8
        fo = fold * (np.cos(x * waves + seed) + .5 * np.cos(x * waves * 2.2 + 1 + seed)) * smooth(v, .02, .5)
        return np.stack([x * w, y0 + top - v * L - .02 * (1 - x * x) * (1 - v),
                         z - .052 * (1 - abs(x) ** 2.6) * (.55 + .6 * v) - fo - out * v - curl * smooth(v, .6, 1.1) ** 2], -1)
    return f


def lames(k, side, n, color, rim, outline, r=(.100, .092, .112), step=.032, tilt=.9, dt=.33, surf=STEEL, rims=GOLD, out=.0, relief=None, crown=.003, thick=.007, rimw=.008, paint=None, slot=0, m=28, sharp=False, grow=0., lift=.0):
    """Lâminas sobrepostas do ombro para o braço. O contorno de cada classe é que dá a forma."""
    J = k.b.rest["shoulderL" if side > 0 else "shoulderR"]
    for i in range(n):
        f = 1 + grow * i
        at = dome(J + np.array([side * (out + .004 * i), -.004 - step * i, 0]), (r[0] * f, r[1] * f, r[2] * f), (side, tilt - dt * i, .02))
        k.plate(outline(i) if callable(outline) else outline, at, color(i) if callable(color) else color, surf, PAD if side > 0 else PADR, thick, rimw, crown, rim, rims,
                relief=relief, lift=lift + .0035 * (n - 1 - i), paint=paint, slot=slot, n=m, sharp=sharp)
    return J


def belt(k, y, r, color, off=.014, surf=HIDE, flat=.5, m=36):
    a = np.linspace(0, TAU, m + 1)[:-1]
    k.loop(k.b.torso()(a, y, off - .012), r, color, surf, "body", flat=flat)


def guerreiro(k):
    """Leão de Valdória: cabeça de leão em ouro, juba de lâminas, manto de campanha vermelho."""
    b, r = k.b, k.b.rest
    ST, GO, RED = 0x918d8a, 0xc88a34, 0x961c1c
    sh = r["shoulderL"]
    # Cabeça de leão no ombro esquerdo.
    s = Sdf((-.11, -.11, -.07), (.11, .11, .15), 74)
    s.ell((0, .012, .0), (.066, .064, .062), .01)
    s.ell((0, -.018, .066), (.034, .027, .042), .018)
    s.ell((0, -.048, .054), (.026, .017, .036), .012)
    s.cap((0, .03, .058), (0, .0, .102), .015, .013, .01)
    s.ell((0, -.004, .106), (.017, .011, .009), .005)
    s.ell((.017, -.021, .096), (.019, .016, .016), .006, both=True)
    s.cap((.012, .037, .058), (.05, .03, .04), .012, .009, .008, both=True)
    s.ell((.028, .014, .066), (.014, .010, .012), .006, cut=True, both=True)
    s.ell((0, -.036, .088), (.022, .006, .022), .004, cut=True)
    s.ell((.05, .062, .0), (.018, .022, .011), .008, both=True)
    s.ell((.052, .064, .01), (.010, .013, .008), .004, cut=True, both=True)
    V, F = s.mesh(1500)
    R = rot(0, .72, 0) @ rot(-.12, 0, 0)
    at = sh + np.array([.068, .032, .052])
    tone = np.clip(.8 + (V[:, 2] * 3), .55, 1.2)[:, None]
    k.solid(V, F, at, srgb(0xc4822c) * tone, GOLD, PAD, R)
    for q in (1, -1):
        k.ball(at + R @ np.array([.026 * q, .015, .066]), .0075, 0xffb52e, GLOW, PAD, seg=8)
        k.horn([at + R @ np.array(p) for p in [(.014 * q, -.028, .098), (.015 * q, -.042, .101), (.012 * q, -.054, .094)]], .0055, 0xf4e8cf, 0xd8c39a, PAD, n=6, segs=6, rings=0)
    # Juba: três coroas de lâminas curvas.
    for ring_, (cnt, L, z, w) in enumerate([(13, .085, -.004, .019), (13, .105, -.022, .023), (11, .12, -.043, .027)]):
        for i in range(cnt):
            a = (i + .5 * (ring_ % 2)) / cnt * TAU
            L2 = L * (.86 + .3 * noise(i + ring_ * 9)) * (1.12 if math.cos(a) < 0 else .92)
            d = np.array([math.sin(a), math.cos(a), 0])
            p0 = d * .052 + np.array([0, 0, z + .012]); p1 = p0 + d * L2 + np.array([0, 0, -.03 - .02 * ring_])
            k.feather(at + R @ p0, at + R @ p1, w, shade(GO, 1.05 - .2 * ring_), shade(0x8a4a16, 1), PAD, curl=.14, normal=R @ np.array([0, 0, 1.]), surf=GOLD, n=6, thick=.003)
    # Ombro direito: quatro lâminas sobrepostas com quilha.
    shape = lambda i: [(-.95, .10), (-.62, .46), (0, .60 - .1 * i), (.62, .46), (.95, .10), (.86, -.16), (.4, -.33), (0, -.46), (-.4, -.33), (-.86, -.16)]
    lames(k, -1, 4, ST, GO, shape, relief=lambda u, v: .006 * np.exp(-(u / .07) ** 2) + .002 * np.exp(-((abs(u) - .45) / .05) ** 2))
    c = r["shoulderR"]
    m = dome(c + np.array([.012, .038, 0]), (.075, .10, .115), (-.7, 1, 0))
    k.plate([(-.75, 0), (-.5, .55), (0, .78), (.5, .55), (.75, 0), (0, -.12)], m, ST, STEEL, PADR, .008, .009, .003, GO)
    # Peitoral: gola em V com brasão.
    T = b.torso()
    k.plate([(-.95, .435), (-.5, .40), (0, .315), (.5, .40), (.95, .435), (.8, .375), (.42, .325), (0, .225), (-.42, .325), (-.8, .375)][::1], lambda u, v, o=0.: T(u, v, o), ST, STEEL, "body", .011, .008, .003, GO, n=48, relief=lambda u, v: .004 * np.exp(-((v - .28 - abs(u) * .1) / .008) ** 2))
    p = T(np.array([0.]), np.array([.285]), .022)[0]
    k.extrude(star(8, .036, .020), p, .010, GO, GOLD, "spine", bev=.2)
    k.gem(p + np.array([0, 0, .010]), .013, .010, 0xff3b1e, "spine", n=8)
    # Faldas de placas e saiote vermelho.
    S = b.skirt()
    for q in (1, -1):
        for i in range(3):
            y0 = -.02 - i * .062
            for a0 in (.62, 1.45):
                k.plate([(q * (a0 - .36), y0), (q * (a0 + .36), y0), (q * (a0 + .40), y0 - .05), (q * a0, y0 - .088), (q * (a0 - .40), y0 - .05)], lambda u, v, o=0.: S(u, v, o), ST, STEEL, "body", .008, .008, .003, GO, lift=.016 + .001 * i, relief=lambda u, v, a0=a0, q=q: .005 * np.exp(-((u - q * a0) / .05) ** 2), n=28, rings=3)
    tab = lambda u, v: S((u - .5) * (.62 - .1 * v), .0 - v * .40, .022 + .014 * v + .006 * np.sin(u * 9) * v)
    k.cloth(tab, 11, 14, RED, border=GO, slot=S_DYE)
    k.plate([(.46, .30), (.54, .30), (.54, .42), (.72, .42), (.72, .47), (.54, .47), (.54, .80), (.5, .88), (.46, .80), (.46, .47), (.28, .47), (.28, .42), (.46, .42)], over(tab, -1), GO, GOLD, "body", .003, .003, .001, sharp=True, n=26, back=False)
    # Cinto com fivela de escudo.
    for y, rr in ((.052, .007), (.022, .007)):
        a = np.linspace(0, TAU, 41)[:-1]; k.loop(T(a, y, .014), rr, 0x5a2e1a, HIDE, "body", flat=.5)
    p = T(np.array([0.]), np.array([.037]), .022)[0]
    k.extrude([(-.03, .026), (0, .034), (.03, .026), (.028, -.008), (0, -.04), (-.028, -.008)], p, .012, GO, GOLD, "waist", bev=.22)
    k.extrude([(-.017, .015), (0, .02), (.017, .015), (.016, -.005), (0, -.023), (-.016, -.005)], p + np.array([0, 0, .010]), .007, RED, LACQ, "waist")
    # Capa de campanha presa pelo leão, com barra dourada e mastro nas costas não.
    y0 = r["cape0"][1]
    def cape(u, v):
        x = (u - .5) * 2
        w = .155 + .125 * v ** .8
        fold = (.020 * np.cos(x * 10.5) + .010 * np.cos(x * 23 + 1)) * smooth(v, .02, .5)
        return np.stack([x * w + .012 * v, y0 + .035 - v * .86 - .02 * (1 - x * x) * (1 - v), -.118 - .052 * (1 - abs(x) ** 2.6) * (.55 + .6 * v) - fold - .035 * v], -1)
    k.cloth(cape, 27, 24, RED, cape_bones(b), SILK, .006, GO, .07, S_DYE, tatter=.05)
    # Brasão bordado: juba, focinho e coroa em aplique dourado.
    at = over(cape, -1); w = cape_bones(b)
    sun = [(.5 + .30 * math.sin(a) * q, .47 + .115 * math.cos(a) * q) for a, q in ((i / 28 * TAU, 1 if i % 2 else .72) for i in range(28))]
    k.plate(sun, at, GO, GOLD, w, .003, .004, .002, 0xf2c969, sharp=True, n=28, back=False)
    k.plate([(.5 + .15 * x, .475 + .062 * y) for x, y in [(-.9, -.8), (-.5, -1), (0, -.8), (.5, -1), (.9, -.8), (.8, .1), (.45, .9), (0, 1.15), (-.45, .9), (-.8, .1)]], at, RED, SILK, w, .008, .004, .002, GO, back=False)
    for q in (1, -1):
        k.plate([(.5 + q * .035, .455), (.5 + q * .095, .445), (.5 + q * .08, .462)], at, GO, GOLD, w, .012, .002, .001, back=False, n=9, sharp=True)
    k.plate([(.465, .485), (.535, .485), (.5, .505)], at, GO, GOLD, w, .012, .002, .001, back=False, n=9, sharp=True)
    k.filigree(at, [[(.5, .505), (.5, .52), (.46, .53)], [(.5, .52), (.54, .53)]], GO, .003, GOLD, w, .012, n=6)
    for q in (1, -1):
        p = np.array([q * .125, y0 + .038, -.085]); k.ball(p, (.02, .02, .012), GO, GOLD, "spine", seg=12)
        k.gem(p + np.array([0, 0, -.010]), .008, .006, 0xff3b1e, "spine", R=rot(0, PI, 0), n=6)
    # Manoplas aladas e joelheiras de leão.
    L = b.limb("elbowL", "wristL")
    k.plate([(-1.1, .12), (0, -.10), (1.1, .12), (1.25, .5), (.8, .92), (0, 1.0), (-.8, .92), (-1.25, .5)], lambda u, v, o=0.: L(u + PI / 2, v, o), ST, STEEL, "elbowL", .008, .008, .003, GO, relief=lambda u, v: .005 * np.exp(-(u / .16) ** 2), mirror=True)
    for i in range(3):
        p = L(np.array([PI / 2]), np.array([.1 + .1 * i]), .016)[0]
        k.feather(p, p + np.array([.055 + .012 * i, .055 - .02 * i, -.02]), .016, ST, GO, "elbowL", normal=(0, .3, 1), surf=STEEL, n=5, thick=.004, mirror=True)
    sn = r["shinL"]
    m = dome(sn + np.array([0, .0, .012]), (.072, .075, .078), (0, .1, 1))
    k.plate([(-.8, 0), (-.55, .55), (0, .95), (.55, .55), (.8, 0), (.45, -.5), (0, -.8), (-.45, -.5)], m, ST, STEEL, "shinL", .009, .009, .004, GO, mirror=True, relief=lambda u, v: .006 * np.exp(-(u / .1) ** 2))
    k.extrude(star(4, .022, .010), m(0, 0, .02), .008, GO, GOLD, "shinL", bev=.2, mirror=True)


def skull(tris=700, jaw=True, R=1.):
    """Crânio humano de uns 9 cm, frente em +z."""
    s = Sdf((-.05, -.065, -.055), (.05, .055, .055), 62)
    s.ell((0, .012, -.006), (.036, .036, .043), .01)
    s.ell((0, -.018, .018), (.024, .024, .022), .012)
    s.cap((.018, -.006, .030), (.034, -.008, .004), .007, .005, .006, both=True)
    if jaw:
        s.cap((0, -.047, .026), (.024, -.038, .0), .0085, .006, .006, both=True); s.cap((.024, -.038, 0), (.027, -.012, -.008), .006, .005, .005, both=True)
    s.ell((.0145, .002, .036), (.0105, .0098, .014), .003, cut=True, both=True)
    s.ell((0, -.014, .040), (.0045, .008, .009), .002, cut=True)
    s.ell((0, -.033, .040), (.018, .0025, .010), .002, cut=True)
    for i in (-2, -1, 0, 1, 2):
        s.cap((i * .0068, -.026, .040), (i * .0068, -.041, .038), .0011, .0011, .001, cut=True)
    return s.mesh(tris)


def bonec(V, base=0xd9cba6):
    deep = smooth(V[:, 2], -.03, .034) * .3 + .75
    return np.clip(srgb(base) * deep[:, None], 0, 1)


def berserker(k):
    """Urso da tundra: a pele e o crânio do urso inteiro vestidos nas costas, presas e correntes."""
    b, r = k.b, k.b.rest
    FURC, BO, IR = 0x4a3222, 0xdcccA6, 0x5a5552
    J = r["shoulderL"]
    # Cabeça de urso sobre o ombro direito, de boca aberta.
    s = Sdf((-.12, -.13, -.10), (.12, .12, .19), 78)
    s.ell((0, .015, 0), (.082, .075, .085), .01); s.ell((0, -.005, .085), (.042, .034, .070), .03)
    s.ell((0, .006, .150), (.018, .014, .010), .008); s.ell((.045, .0, .045), (.035, .035, .040), .02, both=True)
    s.ell((.062, .082, -.012), (.027, .029, .014), .012, both=True); s.ell((.063, .086, .0), (.016, .018, .012), .006, cut=True, both=True)
    s.cap((0, -.058, .005), (0, -.080, .105), .036, .020, .014)
    s.ell((0, -.047, .105), (.028, .017, .062), .006, cut=True); s.ell((.034, .032, .072), (.012, .010, .012), .005, cut=True, both=True)
    V, F = s.mesh(2000)
    R = rot(-.28, -.62, .10); at = r["shoulderR"] + np.array([-.030, .070, .030])
    c = np.array([mix(FURC, 0x1b120d, t) for t in smooth(V[:, 2], .07, .15)]) * (.75 + .5 * noise(np.round(V[:, 0] * 160) + np.round(V[:, 1] * 60) * 7))[:, None]
    c = np.where(((abs(V[:, 0]) < .03) & (V[:, 1] < -.032) & (V[:, 1] > -.068) & (V[:, 2] > .03))[:, None], srgb(0x5e1614), c)
    k.solid(V, F, at, c, PELT, PADR, R)
    W = lambda p: at + R @ np.array(p, float)
    for q in (1, -1):
        k.ball(W((.035 * q, .031, .075)), .0085, 0xff4a22, GLOW, PADR, seg=8)
        k.horn([W((.021 * q, -.026, .142)), W((.024 * q, -.050, .146)), W((.021 * q, -.070, .137))], .0075, BO, 0xa08a62, PADR, n=8, segs=7, rings=0)
        k.horn([W((.018 * q, -.072, .108)), W((.020 * q, -.052, .118)), W((.017 * q, -.036, .118))], .0065, BO, 0xa08a62, PADR, n=8, segs=7, rings=0)
        for i in range(4):
            k.horn([W(((.028 + .002 * i) * q, -.030, .118 - .017 * i)), W(((.029 + .002 * i) * q, -.045, .118 - .017 * i))], .0045, BO, None, PADR, n=5, segs=5, rings=0)
    # Pelagem que desce pelas costas em camadas, com as patas cruzadas no peito.
    T = b.torso(); y0 = r["cape0"][1]
    bk = back(b, .17, .235, .62, .010, 7, -.13, .03, .055)
    k.cloth(bk, 15, 14, shade(FURC, .7), cape_bones(b), PELT, .012, slot=0, tatter=.12)
    N = lambda n, d: np.tile(np.array(d, float), (n, 1))
    for row in range(9):
        n = 19 - row // 2
        u = (np.arange(n) + .5 * (row % 2) + .1) / n; v = np.full(n, .02 + row * .105)
        p = over(bk, -1)(u, v, .004)
        k.tuft(p, np.stack([(u - .5) * .7, np.full(n, -.75), np.full(n, -.6)], 1), .135, .0125, shade(FURC, .80 + .04 * row), 0x7a5a3c, cape_bones(b), droop=.25, seed=row * 31)
    for q, B in ((1, PAD), (-1, PADR)):
        S = r["shoulderL"] * np.array([q, 1, 1])
        for row in range(3):
            a = np.linspace(-1.2, 1.2, 12); el = .95 - .45 * row
            d = np.stack([q * np.cos(a) * math.cos(el), np.full(12, math.sin(el)), np.sin(a) * math.cos(el)], 1)
            k.tuft(S + d * np.array([.085, .075, .10]), d + np.array([q * .3, -.5, 0]), .105, .012, FURC, 0x7a5a3c, B, droop=.6, seed=row * 17 + q)
    # Ombro esquerdo: placa de ferro batido com três presas de mamute.
    m = dome(J + np.array([.004, 0, 0]), (.112, .10, .12), (1, .85, .05))
    k.plate([(-.8, .1), (-.35, .62), (.25, .66), (.8, .2), (.72, -.45), (.1, -.78), (-.6, -.5)], m, IR, IRON, PAD, .010, .014, .004, 0x7a4a26, IRON, relief=lambda u, v: .003 * np.sin(u * 19 + 3 * np.sin(v * 13)))
    for i, (u, v, L) in enumerate([(-.42, .12, .13), (.0, .22, .17), (.42, .1, .13)]):
        p = m(u, v, .012); d = m(u, v, .10) - p; d = d / np.linalg.norm(d)
        k.horn([p, p + d * L * .5 + np.array([.0, .01, 0]), p + d * L * .8 + np.array([-.01, .07, 0])], .019, BO, 0x7c5b36, PAD, rings=6)
        k.loop(np.array([p + d * .006 + .021 * (np.cos(t) * unit(np.cross(d, [0, 0, 1])) + np.sin(t) * unit(np.cross(d, unit(np.cross(d, [0, 0, 1]))))) for t in np.linspace(0, TAU, 13)[:-1]]), .005, 0x7a4a26, IRON, PAD)
    # Garras do urso no colar e mandíbula de troféu no cinto.
    a = np.linspace(-1.0, 1.0, 11); yy = .40 - .10 * np.cos(a * 1.5)
    path = T(a, yy, .012); k.tube(path, .0045, 0x3a2517, HIDE, "body", 6, raw=True)
    for i in range(1, 10):
        p = path[i]; k.horn([p, p + np.array([0, -.028, .016]), p + np.array([0, -.055, .008])], .0085, BO, 0x3c2a1c, "spine", n=9, segs=6, rings=0)
        k.ball(p, .009, 0x8a2a1c if i % 2 else 0xb98b4a, LACQ, "spine", seg=8)
    belt(k, .035, .015, 0x3a2417, .016)
    V, F = skull(700); Rk = np.eye(3)
    for a0, sc in ((0, 1.15), (.72, .8), (-.72, .8)):
        p = T(np.array([a0]), np.array([.022]), .030)[0]
        k.solid(V, F, p, bonec(V), BONE, "body", rot(0, a0, 0), scale=sc)
    # Corrente enrolada nos antebraços, com elos partidos.
    for n1, n2, q in (("elbowL", "wristL", 1), ("elbowR", "wristR", -1)):
        A = b.limb(n1, n2); t = np.linspace(0, 1, 34)
        k.chain(A(t * 5.4 * TAU / 2 * q, .22 + .56 * t, .010), .0125, 0x7d7a78, IRON, n1, .30, n=8, segs=4)
        e = A(np.array([2.]), np.array([.8]), .012)[0]
        k.chain([e, e + np.array([q * .015, -.10, -.02])], .012, 0x7d7a78, IRON, n1, .30, n=8, segs=4)


def paladino(k):
    """Sol da Aurora: disco solar às costas, ombreiras em domo com raios e selos de juramento."""
    b, r = k.b, k.b.rest
    WH, GO, BL = 0xcfc4ac, 0xcb8f34, 0x24427a
    T, S = b.torso(), b.skirt()
    # Disco solar: três aros, raios ondulados e retos, coração de luz.
    y = r["shoulderL"][1] + .14; C = np.array([0, y, -.235 - .05 * b.d["bulk"]]); Rb = rot(-.10, PI, 0)
    k.ring(C, .150, .011, GO, GOLD, "spine", Rb, 44, 8, flat=.6); k.ring(C, .118, .005, 0xfff0c0, GLOW, "spine", Rb, 40, 5)
    k.ring(C, .176, .004, WH, STEEL, "spine", Rb, 44, 5)
    P = Rb.T
    for i in range(24):
        a = i / 24 * TAU; long = i % 2 == 0
        L = .105 if i % 6 == 0 else .075 if long else .045
        d = Rb @ np.array([math.sin(a), math.cos(a), 0]); sd = Rb @ np.array([math.cos(a), -math.sin(a), 0]); f = Rb @ np.array([0, 0, 1.])
        w = .016 if long else .009
        wob = .010 if (long and i % 6) else 0
        base = C + d * .158
        pts = [base + sd * w, base + d * L * .5 + sd * (w * .8 + wob), base + d * L + sd * wob * -1, base + d * L * .5 + sd * (-w * .8 + wob), base - sd * w]
        V = np.array(pts + [base + d * L * .4 + f * .012 + sd * wob * .6, base + d * L * .4 - f * .012 + sd * wob * .6])
        F = [[i0, (i0 + 1) % 5, q] for q in (5, 6) for i0 in range(5)]
        F = [f0 if q < 5 else f0[::-1] for q, f0 in enumerate(F)]
        k.solid(V[np.array(F)].reshape(-1, 3), np.arange(30).reshape(-1, 3), (0, 0, 0), GO if long else 0xe8c070, GOLD, "spine")
    for i in range(8):
        a = i / 8 * TAU + PI / 8; d = Rb @ np.array([math.sin(a), math.cos(a), 0])
        k.tube([C + d * .03, C + d * .15], [.007, .004], GO, GOLD, "spine", 6, 4)
    k.gem(C + Rb @ np.array([0, 0, .004]), .034, .020, 0xffdc7a, "spine", Rb, 10, GO); k.gem(C - Rb @ np.array([0, 0, .004]), .034, .020, 0xffdc7a, "spine", rot(-.10, 0, 0), 10, GO)
    k.tube([C + np.array([0, -.03, .01]), C + np.array([0, -.10, .06]), T(PI, .33, .0)], [.013, .014, .018], GO, GOLD, "spine", 8, 8)
    # Ombreiras: domo inteiriço, sol gravado em relevo e lâmina de baixo.
    for q in (1, -1):
        J = r["shoulderL"] * np.array([q, 1, 1]); B = PAD if q > 0 else PADR
        m = dome(J + np.array([q * .012, -.012, 0]), (.125, .118, .135), (q, 1.05, 0))
        o = [(1.0 * math.cos(a), .92 * math.sin(a)) for a in np.linspace(0, TAU, 25)[:-1]]
        ray = lambda u, v: .0045 * (np.cos(np.arctan2(v, u) * 12) > .2) * smooth(np.hypot(u, v), .30, .36) * (1 - smooth(np.hypot(u, v), .62, .74)) + .008 * (1 - smooth(np.hypot(u, v), .20, .25))
        k.plate(o, m, WH, STEEL, B, .010, .014, .004, GO, relief=ray, n=40, rings=7, paint=lambda u, v, c: np.where(((np.cos(np.arctan2(v, u) * 12) > .2) & (np.hypot(u, v) > .32) & (np.hypot(u, v) < .72) | (np.hypot(u, v) < .22))[:, None], srgb(GO), c))
        m2 = dome(J + np.array([q * .016, -.030, 0]), (.122, .120, .134), (q, .30, 0))
        k.plate([(-1.0, .15), (0, .12), (1.0, .15), (.95, -.22), (.5, -.34), (0, -.44), (-.5, -.34), (-.95, -.12)], m2, WH, STEEL, B, .008, .010, .003, GO)
        k.gem(m(0, 0, .020), .017, .012, 0xffdf80, B, R=rot(-PI / 4 * 1.0, q * PI / 2, 0) if False else np.stack([np.cross([0, 0, 1], unit(np.array([q, 1.05, 0]))), [0, 0, 1], unit(np.array([q, 1.05, 0]))], 1), n=8)
        # Selos de cera com fitas de juramento.
        for i, (u, v) in enumerate([(.35, -.82), (-.35, -.82)]):
            p = m(u, v, .016)
            k.ball(p, (.013, .013, .013), 0x9c1f22, LACQ, B, seg=10)
            for e in (-1, 1):
                k.cloth(lambda uu, vv, p=p, e=e, q=q: np.stack([p[0] + q * .010 + (uu - .5) * 0 + .008 * vv * q, p[1] - .13 * vv, p[2] + e * .011 + (uu - .5) * .018 + .006 * np.sin(vv * 7 + e)], -1), 3, 8, 0xe8dcbc, B, WOOL, .002, border=None,
                        paint=lambda uu, vv, c: np.where(((np.sin(vv * 60) > .3) & (abs(uu - .5) < .4))[:, None], srgb(0x6a4a30), c))
    # Gorjal alto e estola azul com sóis.
    a = np.linspace(0, TAU, 33)[:-1]
    for i, (yy, rx, rz) in enumerate([(.432, .125, .105), (.455, .108, .094), (.478, .094, .086)]):
        k.loop(np.stack([np.sin(a) * rx, np.full(32, b.hip + yy), np.cos(a) * rz - .012], 1), .0095, GO if i % 2 else WH, GOLD if i % 2 else STEEL, "spine")
    for q in (1, -1):
        st = lambda u, v, q=q: T(q * (.26 + (u - .5) * .34 * (1 - .15 * v)), .425 - v * .40, .014 + .002 * np.sin(v * 9))
        k.cloth(st, 7, 14, BL, "body", SILK, .005, GO, .16, S_DYE)
        for v in (.35, .62, .88):
            c = over(st, 1 if False else -1)
            p0, p1 = st(np.array([.5]), np.array([v]))[0], None
            nrm = unit(np.array([math.sin(q * .26), .1, math.cos(q * .26)])); X = unit(np.cross([0, 1, 0], nrm)); Y = np.cross(nrm, X)
            k.extrude(star(8, .017, .009), p0 + nrm * .003, .005, GO, GOLD, "body", np.stack([X, Y, nrm], 1), bev=.2)
    # Tabardo: painéis de placa branca em leque na saia.
    for q in (1, -1):
        for a0, w, L in ((.62, .30, .20), (1.25, .30, .17), (1.88, .28, .15)):
            k.plate([(q * (a0 - w), .0), (q * (a0 + w), .0), (q * (a0 + w * 1.05), -L * .72), (q * a0, -L * 1.25), (q * (a0 - w * 1.05), -L * .72)], lambda u, v, o=0.: S(u, v, o), WH, STEEL, "body", .009, .010, .004, GO, lift=.020, relief=lambda u, v, a0=a0, q=q: .005 * np.exp(-((u - q * a0) / .05) ** 2))
    p = T(np.array([0.]), np.array([.03]), .024)[0]
    k.extrude(star(12, .044, .030), p, .012, GO, GOLD, "waist", bev=.2); k.gem(p + np.array([0, 0, .012]), .018, .012, 0xffd76a, "waist", n=8)
    A = b.limb("elbowL", "wristL")
    k.plate([(1.3 * math.cos(a), .5 + .52 * math.sin(a)) for a in np.linspace(0, TAU, 17)[:-1]], lambda u, v, o=0.: A(u + PI / 2, v, o), WH, STEEL, "elbowL", .009, .010, .004, GO, mirror=True, relief=lambda u, v: .006 * np.exp(-((np.hypot(u / 1.2, (v - .5) * 1.6) - .35) / .08) ** 2))
    # Asinhas de luz nas têmporas do elmo já existem: aqui só a coroa de raios.


def cavaleiroMorte(k):
    """Trono de gelo negro: ombreiras em garra rachadas de luz, espinhaço de runas e corações presos."""
    b, r = k.b, k.b.rest
    BK, ED, CY = 0x23262d, 0x77808c, 0x5fe6ff
    T, S = b.torso(), b.skirt()
    crack = lambda u, v: np.minimum(abs(np.sin(u * 7 + 2.2 * np.sin(v * 6 + 1))), abs(np.sin(v * 8 + 1.7 * np.sin(u * 5))))
    for q in (1, -1):
        J = r["shoulderL"] * np.array([q, 1, 1]); B = PAD if q > 0 else PADR
        for i in range(3):
            m = dome(J + np.array([q * (.004 + .008 * i), .008 - .042 * i, 0]), (.115 + .006 * i, .105, .125 + .004 * i), (q, 1.0 - .45 * i, 0))
            o = [(-1.05, .02), (-.62, .30), (-.40, .66 - .15 * i), (-.12, .42), (.10, .72 - .15 * i), (.34, .42), (.66, .52 - .15 * i), (1.05, .02), (.8, -.24), (.35, -.40), (0, -.62), (-.35, -.40), (-.8, -.24)]
            k.plate(o, m, BK, STEEL, B, .010, .009, .003, ED, STEEL, sharp=True, n=34, rings=6, lift=.006 * (2 - i),
                    relief=lambda u, v: -.0035 * (crack(u, v) < .16), paint=lambda u, v, c: np.where((crack(u, v) < .13)[:, None], srgb(CY), c))
        # Garras que sobem e se fecham em direção à cabeça.
        for i, (z, L) in enumerate([(.075, .16), (.028, .22), (-.026, .25), (-.080, .18)]):
            p = J + np.array([q * .070, .078, z]); 
            k.horn([p, p + np.array([q * .050, L * .45, z * .2]), p + np.array([q * .020, L * .85, z * .1]), p + np.array([-q * .030, L * 1.05, 0])], .025, BK, ED, B, STEEL, rings=4, depth=.07, segs=8, n=16, flat=.6)
        for z in (.05, .0, -.05):
            k.gem(J + np.array([q * .088, .068, z]), .009, .010, CY, B, R=np.stack([[0, 0, 1], unit([-1 * q, 1, 0]), unit([q, 1, 0])], 1), n=5, setting=None)
    # Capa em farrapos, com brilho de gelo na barra.
    bk = back(b, .165, .30, .98, .016, 13, -.15, .06, .03)
    k.cloth(bk, 31, 26, 0x1c1d24, cape_bones(b), WOOL, .005, slot=S_DYE, tatter=.34, seed=5,
            paint=lambda u, v, c: c * (1 - .3 * smooth(v, .5, 1))[:, None] + srgb(CY) * (smooth(v, .72, 1.) * .22)[:, None])
    at, w = over(bk, -1), cape_bones(b)
    for j in range(5):
        v = .16 + .125 * j; x = .5; q = .085 - .008 * j
        k.filigree(at, [[(x, v - .05), (x, v + .05)], [(x - q, v - .035), (x, v - .005), (x + q, v - .035)][:: 1 if j % 2 else -1],
                        [(x - q * (.6 + .4 * (j % 2)), v + .03), (x, v + .012 * (j % 3))], [(x + q * (1 - .4 * (j % 2)), v + .035), (x, v + .02)]], CY, .0034, GLOW, w, .004, n=7, segs=4)
    k.filigree(at, [[(.24, .06), (.16, .3), (.22, .55), (.12, .8)], [(.76, .06), (.84, .3), (.78, .55), (.88, .8)]], ED, .003, STEEL, w, .003, n=18, segs=4)
    # Couraça: placa em V invertido com uma ferida aberta de gelo.
    k.plate([(-.62, .36), (-.3, .405), (0, .33), (.3, .405), (.62, .36), (.45, .20), (.2, .13), (0, .06), (-.2, .13), (-.45, .20)], T, BK, STEEL, "body", .012, .009, .003, ED, STEEL, sharp=True, n=36, rings=6,
            relief=lambda u, v: -.005 * (crack(u * 1.2, v * 6) < .15), paint=lambda u, v, c: np.where((crack(u * 1.2, v * 6) < .12)[:, None], srgb(CY), c))
    V, F = skull(900)
    p = T(np.array([0.]), np.array([.255]), .022)[0]; k.solid(V, F, p, bonec(V, 0xb9bec2), BONE, "spine", rot(.1, 0, 0), scale=1.05)
    for q in (1, -1):
        k.ball(p + np.array([.0152 * q, .002, .030]), .006, CY, GLOW, "spine", seg=8)
        k.horn([p + np.array([q * .035, .03, .0]), p + np.array([q * .085, .065, .012]), p + np.array([q * .085, .115, .02])], .012, BK, ED, "spine", STEEL, rings=3, n=12)
        for i in range(3):
            y1 = -.01 - .055 * i
            k.plate([(q * .30, y1), (q * 1.0, y1 + .01), (q * 1.05, y1 - .06), (q * .72, y1 - .115), (q * .42, y1 - .065)], lambda u, v, o=0.: S(u, v, o), BK, STEEL, "body", .008, .007, .003, ED, STEEL, sharp=True, n=24, lift=.018)
    # Coroa de lâminas sobre o elmo.
    H = b.skull(True)
    for i in range(9):
        a = (i - 4) * .36; L = .075 + .055 * math.cos(a * 1.2)
        p = H(np.array([a]), np.array([.95]), -.004)[0]; d = np.array([math.sin(a) * .35, 1, math.cos(a) * .12])
        k.horn([p, p + d * L * .6, p + d * L + np.array([0, 0, -.018])], .013, BK, CY if i % 2 == 0 else ED, "head", STEEL, rings=0, segs=6, n=9, flat=.35)
    A = b.limb("elbowL", "wristL")
    for i in range(3):
        p = A(np.array([PI / 2 + .1]), np.array([.12 + .24 * i]), .002)[0]
        k.horn([p, p + np.array([.045, .03, -.01]), p + np.array([.060, .085, -.02])], .014, BK, ED, "elbowL", STEEL, rings=0, segs=6, n=9, flat=.5, mirror=True)


def samurai(k):
    """Pagode em chamas: sode laqueados, três nobori às costas, corda sagrada e máscara de oni."""
    b, r = k.b, k.b.rest
    LQ, RD, GO, CO = 0x7e1f1e, 0xa02622, 0xc88f3a, 0x241c1e
    T, S = b.torso(), b.skirt()
    for q in (1, -1):
        J = r["shoulderL"] * np.array([q, 1, 1]); B = PAD if q > 0 else PADR
        # Sode: seis tábuas laqueadas amarradas por cordões, abrindo para baixo.
        for i in range(6):
            y0 = .055 - .037 * i; w = .088 + .006 * i
            m = bent(J + np.array([q * (.092 + .006 * i + .0009 * i * i), y0, 0]), np.stack([[0, 0, -q], unit([.18 * q, 1, 0]), unit([q, -.18, 0])], 1).astype(float), 5.5, 0)
            k.plate([(-w, .020), (w, .020), (w * 1.02, -.020), (-w * 1.02, -.020)], m, LQ if i else CO, LACQ, B, .007, .004, .001, GO, sharp=True, n=20, rings=2, slot=0)
            if i:
                for z in np.linspace(-.8, .8, 6):
                    for e in (-1, 1):
                        k.tube([m(z * w + e * .004, .030, .010), m(z * w - e * .004, -.004, .012)], .0024, 0xd8b060 if i % 2 else 0xd9d2c4, SILK, B, 4, 2, raw=True)
        m = dome(J + np.array([q * .012, .012, 0]), (.085, .072, .098), (q, 1.3, 0))
        k.plate([(-.9, .1), (-.4, .62), (.4, .62), (.9, .1), (.6, -.45), (-.6, -.45)], m, CO, LACQ, B, .009, .009, .004, GO)
        k.extrude([(math.cos(a) * (.018 + .009 * math.cos(5 * a)), math.sin(a) * (.018 + .009 * math.cos(5 * a))) for a in np.linspace(0, TAU, 41)[:-1]], m(0, .05, .012), .005, GO, GOLD, B, np.stack([[0, 0, 1.], unit([-1.3 * q, 1, 0]), unit([q, 1.3, 0])], 1), bev=.15)
        k.chain([m(0, -.44, .01), m(0, -.44, .01) + np.array([q * .02, -.05, 0])], .006, GO, GOLD, B, n=6, segs=4)
    # Três estandartes estreitos em leque, com o sol nascente.
    base = T(PI, .20, .012) + np.array([0, 0, -.012])
    k.extrude([(-.05, .03), (.05, .03), (.06, 0), (.04, -.05), (-.04, -.05), (-.06, 0)], base, .022, CO, LACQ, "spine", rot(0, PI, 0))
    for i, tilt in enumerate((-.30, 0, .30)):
        d = np.array([math.sin(tilt), math.cos(tilt), -.10]); d = d / np.linalg.norm(d); L = .72 if i == 1 else .62
        p0 = base + np.array([.035 * (i - 1), -.03, -.018]); tip = p0 + d * L
        k.tube([p0, tip], [.0075, .006], CO, LACQ, "spine", 7, 4); k.ball(tip, (.011, .016, .011), GO, GOLD, "spine", seg=8)
        sd = unit(np.cross(d, [0, 0, 1])) * (1 if i != 0 else -1) * -1
        k.tube([p0 + d * (L - .012), p0 + d * (L - .012) + sd * .105], [.0045, .004], CO, LACQ, "spine", 6, 3)
        def flag(u, v, p0=p0, d=d, sd=sd, L=L, i=i):
            o = p0 + d * (L - .016) + sd * .006
            return o + sd * (u * .095)[..., None] - d * (v * (L - .24))[..., None] + np.array([0, 0, 1.]) * (.012 * np.sin(v * 8 + i + u * 2) * (.3 + v))[..., None]
        k.cloth(flag, 6, 18, RD if i == 1 else 0xd9cfba, "spine", SILK, .003, GO, .2, S_DYE if i == 1 else 0)
        at = over(flag)
        for sg in (1, -1):
            at = over(flag, sg)
            cc = [(.5 + .33 * math.cos(a), .22 + .33 * .095 / (L - .24) * math.sin(a)) for a in np.linspace(0, TAU, 17)[:-1]]
            k.plate(cc, at, 0xd9cfba if i == 1 else RD, SILK, "spine", .002, .002, .001, back=False, n=16, rings=1)
            for j in range(3):
                v = .48 + .16 * j
                k.filigree(at, [[(.25, v), (.75, v - .01)], [(.5, v - .05), (.5, v + .06)], [(.3, v + .06), (.5, v + .02), (.72, v + .065)]], 0x1c1718 if i != 1 else GO, .0028, LACQ, "spine", .003, n=5, segs=4)
    # Corda sagrada trançada com papéis em raio.
    a = np.linspace(0, TAU, 73)[:-1]
    for ph in (0, PI):
        k.loop(T(a, .030 + .010 * np.sin(a * 14 + ph), .020 + .008 * np.cos(a * 14 + ph)), .0125, 0xd8c8a0, WOOL, "body", segs=6)
    for a0 in (.45, 1.1, -1.1, 2.2, -2.2, PI):
        p = S(np.array([a0]), np.array([.0]), .034)[0]; X = np.array([math.cos(a0), 0, -math.sin(a0)])
        zz = [(-.012, 0), (.012, 0), (.012, -.030), (.026, -.030), (.026, -.062), (.040, -.062), (.040, -.105), (.012, -.105), (.012, -.070), (-.002, -.070), (-.002, -.036), (-.012, -.036)]
        k.extrude(zz, p, .003, 0xe9e3d4, WOOL, "body", rot(0, a0, 0), bev=.1)
    # Oni no quadril esquerdo.
    s = Sdf((-.06, -.075, -.03), (.06, .075, .06), 66)
    s.ell((0, 0, -.004), (.045, .055, .034), .008); s.ell((0, -.004, .032), (.012, .013, .014), .008); s.ell((.022, -.012, .024), (.015, .013, .014), .008, both=True)
    s.cap((.006, .018, .032), (.036, .034, .018), .008, .006, .005, both=True); s.ell((.019, .012, .034), (.011, .006, .012), .003, cut=True, both=True)
    s.ell((0, -.034, .030), (.025, .010, .016), .004, cut=True); s.cap((0, -.054, .022), (.026, -.046, .01), .008, .006, .006, both=True)
    V, F = s.mesh(1300); a0 = 1.02; p = S(np.array([a0]), np.array([-.06]), .040)[0]; R = rot(0, a0, .12)
    k.solid(V, F, p, RD, LACQ, "body", R)
    for q in (1, -1):
        k.horn([p + R @ np.array(x) for x in [(.024 * q, .045, .012), (.034 * q, .075, .022), (.030 * q, .105, .020)]], .009, GO, 0xf0dca0, "body", GOLD, n=10, segs=7)
        k.ball(p + R @ np.array([.019 * q, .012, .027]), .0055, 0xffc23a, GLOW, "body", seg=6)
        for y1, y2, x in ((-.028, -.048, .016), (-.043, -.022, .021)):
            k.horn([p + R @ np.array([x * q, y1, .034]), p + R @ np.array([x * q * 1.05, y2, .040])], .0042, 0xf0e6cc, None, "body", n=5, segs=5, rings=0)
    # Chifres do kabuto: lua crescente alta com sol no meio.
    H = b.skull(True); p = H(np.array([0.]), np.array([.93]), .004)[0]
    for q in (1, -1):
        pts = [(q * .008, 0), (q * .050, .030), (q * .088, .090), (q * .096, .165), (q * .082, .215), (q * .076, .150), (q * .058, .090), (q * .030, .050), (q * .008, .030)]
        k.extrude(np.array(pts), p + np.array([0, .0, .004]), .007, GO, GOLD, "head", rot(-.12, 0, 0), bev=.25)
    k.extrude(star(12, .024, .017), p + np.array([0, .018, .008]), .009, GO, GOLD, "head", bev=.2)
    # Peitoral: dragão bordado em fio de ouro.
    t = np.linspace(0, 1, 9)
    k.filigree(T, [[(-.55 + 1.05 * i, .20 + .16 * i + .035 * math.sin(i * 12)) for i in t]], GO, .0065, GOLD, "body", .010, n=44, segs=7)
    k.filigree(T, [[(-.55 + 1.05 * i, .20 + .16 * i + .035 * math.sin(i * 12)), (-.55 + 1.05 * i + .05, .235 + .16 * i + .035 * math.sin(i * 12))] for i in t[1:-1]] + [[(.5, .355), (.62, .40), (.55, .42)], [(.5, .36), (.66, .37), (.72, .345)]], GO, .003, GOLD, "body", .014, n=6, segs=5)


def ninja(k):
    """Sombra das nove caudas: cachecol de duas pontas, fuuma shuriken às costas e máscara de raposa."""
    b, r = k.b, k.b.rest
    CL, VI, IR = 0x2a2834, 0x4f3080, 0x6c707c
    T, S = b.torso(), b.skirt()
    # Shuriken gigante de quatro lâminas dobráveis.
    C = T(PI, .25, .075); R = rot(0, PI, 0) @ rot(0, 0, .35)
    k.tube([C, T(PI, .25, .0)], [.016, .022], 0x18161d, HIDE, "spine", 8, 4)
    for i in range(4):
        a = i * PI / 2; c, s_ = math.cos(a), math.sin(a)
        P = np.array([(.022, -.012), (.10, -.040), (.255, -.018), (.16, .012), (.10, .044), (.030, .026)])
        P = np.stack([P[:, 0] * c - P[:, 1] * s_, P[:, 0] * s_ + P[:, 1] * c], 1)
        k.extrude(P, C, .013, IR, STEEL, "spine", R, bev=.32)
        k.extrude(np.stack([P[:, 0] * .62 + .02 * c, P[:, 1] * .62 + .02 * s_], 1), C + R @ np.array([0, 0, .012]), .004, 0x34303c, STEEL, "spine", R, bev=.2)
    k.ring(C + R @ np.array([0, 0, .008]), .030, .008, VI, LACQ, "spine", R, 20, 6); k.gem(C + R @ np.array([0, 0, .010]), .016, .010, 0xb070ff, "spine", R, 8, None)
    # Cachecol: três voltas no pescoço e duas caudas que voam.
    a = np.linspace(0, TAU, 41)[:-1]; y = b.hip
    for i, (yy, rx, rz) in enumerate([(.445, .118, .102), (.470, .100, .092), (.492, .090, .085)]):
        k.loop(np.stack([np.sin(a) * rx, y + yy + .010 * np.sin(a + i), np.cos(a) * rz - .006 + .012 * np.cos(a)], 1), .021 - .002 * i, shade(VI, .85 + .12 * i), WOOL, "spine", 8, slot=S_DYE, ridges=lambda t, i=i: 1 + .12 * np.sin(t * 60 + i))
    for q, L in ((1, .86), (-1, .70)):
        def tail(u, v, q=q, L=L):
            y0 = r["cape0"][1] + .035
            w = .050 + .020 * np.sin(v * PI)
            return np.stack([q * .135 + (u - .5) * w * 1.7 + q * .09 * v + .020 * np.sin(v * 7 + q), y0 - v * L, -.105 - .06 * np.sin(np.clip(v * 3, 0, 1) * PI / 2) - .05 * v - .018 * np.sin(v * 9 + u * 3 + q)], -1)
        k.cloth(tail, 9, 26, VI, cape_bones(b), WOOL, .005, 0x2a1a3c, .18, S_DYE, tatter=.14, seed=q * 3 + 4)
        k.filigree(over(tail, -1), [[(.5, .60), (.3, .66), (.5, .72), (.7, .78), (.5, .84)]], 0xb88cf0, .003, SILK, cape_bones(b), .003, segs=4)
    # Máscara de raposa presa na lateral da cabeça.
    s = Sdf((-.05, -.06, -.03), (.05, .075, .05), 60)
    s.ell((0, 0, -.004), (.036, .036, .024), .008); s.ell((0, -.022, .018), (.014, .013, .022), .014); s.cap((.022, .024, -.004), (.031, .058, -.008), .013, .003, .008, both=True)
    s.ell((.017, .004, .021), (.011, .0045, .010), .002, cut=True, both=True)
    V, F = s.mesh(1000); H = b.skull(False); p = H(np.array([1.45]), np.array([1.0]), .016)[0]; Rm = rot(0, 1.35, 0) @ rot(-.25, 0, .15)
    red = (abs(abs(V[:, 0]) - .024) < .004) & (V[:, 1] < -.004) & (V[:, 1] > -.022) | (V[:, 1] > .040) & (V[:, 2] > -.006) & (abs(abs(V[:, 0]) - .028) < .007) | (V[:, 2] > .036)
    k.solid(V, F, p, np.where(red[:, None], srgb(0xa8242c), srgb(0xd9d2c8)), LACQ, "head", Rm)
    # Bandoleira de kunais e ombro único de lâminas.
    st = lambda t: T(-1.0 + 2.0 * t, .40 - .27 * t, .011)
    t = np.linspace(0, 1, 26); k.tube(st(t), .011, 0x18161d, HIDE, "body", 6, raw=True, flat=.45)
    for i in range(5):
        p = st(np.array([.16 + .16 * i]))[0]; n = unit(p * np.array([1, 0, 1])); R = np.stack([unit(np.cross([0, 1, 0], n)), [0, 1, 0], n], 1)
        k.extrude([(0, -.052), (.010, -.018), (.0045, -.004), (.0045, .018), (-.0045, .018), (-.0045, -.004), (-.010, -.018)], p + n * .004, .006, IR, STEEL, "body", R @ rot(0, 0, -.6), bev=.3)
        k.ring(p + n * .007 + R @ rot(0, 0, -.6) @ np.array([0, .024, 0]), .007, .002, IR, STEEL, "body", R, 10, 4)
    shape = lambda i: [(-.7 - .1 * i, .18), (-.2, .40), (.55, .30), (.95, .05), (.62, -.10), (.3, -.36), (-.12, -.22), (-.55, -.30)]
    lames(k, 1, 4, CL, VI, shape, r=(.078, .072, .090), step=.034, surf=LACQ, rims=LACQ, sharp=True, m=24, thick=.006)
    lames(k, -1, 2, CL, VI, shape, r=(.078, .072, .090), step=.034, surf=LACQ, rims=LACQ, sharp=True, m=24, thick=.006)
    # Lâminas de antebraço.
    A = b.limb("elbowL", "wristL")
    k.plate([(-1, .1), (0, .0), (1, .1), (.9, .9), (0, 1), (-.9, .9)], lambda u, v, o=0.: A(u + PI / 2, v, o), CL, LACQ, "elbowL", .006, .006, .002, VI, LACQ, mirror=True)
    for i in range(3):
        p = A(np.array([PI / 2]), np.array([.2 + .25 * i]), .008)[0]
        k.extrude([(0, -.014), (.030, .010), (.052, .055), (.020, .030), (0, .020)], p, .005, IR, STEEL, "elbowL", bev=.4, mirror=True)
    # Pergaminho selado e faixa com pontas.
    for q in (1, -1):
        sash = lambda u, v, q=q: S(q * (.75 + (u - .5) * .30 + .1 * v), .02 - .30 * v, .016 + .01 * np.sin(v * 8 + u))
        k.cloth(sash, 6, 12, VI, "body", SILK, .004, 0x2a1a3c, .2, S_DYE, tatter=.1, seed=q + 2)


def ladino(k):
    """Víbora do mercado negro: serpente viva enrolada no braço, frascos de veneno e penas de corvo."""
    b, r = k.b, k.b.rest
    LE, GR, BR = 0x3c3324, 0x587a2c, 0xa87a3c
    T, S = b.torso(), b.skirt()
    J = r["shoulderL"]
    # Serpente: do antebraço direito ao ombro, com capelo aberto.
    A, U = b.limb("elbowR", "wristR"), b.limb("shoulderR", "elbowR")
    t = np.linspace(0, 1, 26); a = -PI / 2 + t * TAU * 2.0
    up = U(a, .92 - .72 * t, .016)
    JR = r["shoulderR"]
    head = np.array([JR + np.array(p) for p in [(-.075, .055, -.01), (-.055, .100, .035), (-.085, .150, .045), (-.082, .195, .070), (-.075, .215, .110)]])
    path = np.vstack([up, head])
    n = 74
    cs = lambda tt, aa: np.where((np.cos(aa) > .55)[:, None], srgb(0x8a8450), np.where((np.sin(tt * 74) > .35)[:, None], srgb(0x182812), srgb(0x3c5a20)))
    hood = lambda tt, aa: 1 + 1.25 * np.exp(-((tt - .90) / .035) ** 2) * abs(np.sin(aa)) ** 1.5
    B = lambda V: [("shoulderR", np.where(V[:, 1] > JR[1] - .02, .6, 1.)), ("spine", np.where(V[:, 1] > JR[1] - .02, .4, 0.))]
    k.tube(spline(path, n), np.interp(np.linspace(0, 1, n), [0, .08, .3, .8, .95, 1], [.003, .010, .017, .018, .014, .016]), cs, SCALE, B, 10, raw=True, ridges=hood)
    e = path[-1]; s = Sdf((-.03, -.02, -.035), (.03, .02, .045), 52)
    s.ell((0, .002, 0), (.021, .012, .024), .006); s.ell((0, -.001, .022), (.014, .009, .017), .008); s.ell((.013, .008, .010), (.006, .005, .008), .004, both=True); s.ell((0, -.006, .028), (.013, .002, .014), .002, cut=True)
    V, F = s.mesh(700); Rs = rot(.25, -.15, 0)
    k.solid(V, F, e, np.where((V[:, 1] < -.004)[:, None], srgb(0xc9c07a), srgb(0x5f8a2e)), SCALE, B, Rs, scale=1.25)
    for q in (1, -1):
        k.ball(e + Rs @ np.array([.017 * q, .010, .018]), .0042, 0xffe04a, GLOW, B, seg=6)
        k.horn([e + Rs @ np.array([.007 * q, -.006, .040]), e + Rs @ np.array([.007 * q, -.024, .038])], .0026, 0xf2ead2, None, B, n=5, segs=5, rings=0)
        k.tube([e + Rs @ np.array([0, -.006, .045]), e + Rs @ np.array([0, -.010, .062]), e + Rs @ np.array([.007 * q, -.008, .074])], [.0016, .0014, .0006], 0xb0202c, FLESH, B, 4, 6)
    # Ombro esquerdo: penas de corvo sobre couro rebitado.
    for row in range(4):
        n = 9 - row; el = 1.0 - .36 * row
        for i in range(n):
            a0 = (i - (n - 1) / 2) * .30
            d = np.array([math.cos(a0) * math.cos(el), math.sin(el), math.sin(a0) * math.cos(el)])
            p = J + d * np.array([.075, .068, .09]) + np.array([.008, -.012 * row, 0])
            k.feather(p, p + np.array([.055 + .03 * math.cos(a0), -.075 - .012 * row, math.sin(a0) * .055]), .020, 0x1a1a20, 0x2c3440, PAD, normal=d, curl=.10, surf=(.42, .12, 0, FUR), n=6)
    m = dome(J, (.080, .076, .092), (.55, 1, 0)); k.plate([(-.8, 0), (-.4, .55), (.4, .55), (.8, 0), (.35, -.45), (-.35, -.45)], m, LE, HIDE, PAD, .010, .010, .004, BR)
    # Arreio cruzado com seis frascos e três adagas nas costas.
    for q in (1, -1):
        st = lambda t, q=q: T(q * (.75 - 1.35 * t), .41 - .33 * t, .010)
        k.tube(st(np.linspace(0, 1, 24)), .011, 0x2a2018, HIDE, "body", 6, raw=True, flat=.4)
        st2 = lambda t, q=q: T(PI + q * (.8 - 1.5 * t), .41 - .33 * t, .010); k.tube(st2(np.linspace(0, 1, 24)), .011, 0x2a2018, HIDE, "body", 6, raw=True, flat=.4)
    p = T(np.array([0.1]), np.array([.245]), .015)[0]; k.ring(p, .020, .005, BR, GOLD, "spine", None, 18, 6)
    k.extrude([(-.007, .014), (.007, .014), (.012, 0), (0, -.022), (-.012, 0)], p, .008, GR, LACQ, "spine", bev=.25)
    COL = [0x9be03a, 0xc05af0, 0x4ac0f0, 0xf0b03a]
    for i in range(7):
        a0 = -1.05 + .35 * i
        if abs(a0) < .1: continue
        p = T(np.array([a0]), np.array([.025]), .026)[0]
        k.tube([p + np.array([0, -.026, 0]), p + np.array([0, -.022, 0]), p + np.array([0, .006, 0]), p + np.array([0, .014, 0]), p + np.array([0, .026, 0])], [.008, .0125, .0125, .006, .006], COL[i % 4], (.08, .1, .55, 0), "body", 8, 9)
        k.tube([p + np.array([0, .024, 0]), p + np.array([0, .034, 0])], .0065, 0x8a6238, WOOD, "body", 6, 2); k.loop(p + np.stack([np.cos(np.arange(9) / 9 * TAU) * .014, np.full(9, -.004), np.sin(np.arange(9) / 9 * TAU) * .014], 1), .0028, 0x2a2018, HIDE, "body", 4)
    belt(k, .040, .012, 0x2a2018, .012)
    for i in range(3):
        p = T(np.array([PI + (i - 1) * .45]), np.array([.30 - .02 * i]), .024)[0]; R = rot(0, PI, 0) @ rot(0, 0, 2.55 - .25 * i)
        k.extrude([(-.012, 0), (.012, 0), (.013, .11), (0, .155), (-.013, .11)], p, .014, LE, HIDE, "spine", R, bev=.2)
        k.tube([p + R @ np.array([0, -.004, .007]), p + R @ np.array([0, -.062, .007])], .008, 0x4a2c1c, HIDE, "spine", 7, 6, ridges=lambda t, a: 1 + .1 * np.sin(t * 40))
        k.tube([p + R @ np.array([-.028, -.004, .007]), p + R @ np.array([.028, -.004, .007])], .0055, BR, GOLD, "spine", 6, 3); k.ball(p + R @ np.array([0, -.068, .007]), .011, BR, GOLD, "spine", seg=8)
    # Capuz-manto curto recortado em dentes.
    bk = back(b, .165, .24, .52, .014, 9, -.128, .02, .038)
    k.cloth(bk, 23, 16, 0x3a4024, cape_bones(b), WOOL, .006, 0x23261a, .08, S_DYE, tatter=.30, seed=11)
    k.filigree(over(bk, -1), [[(.5, .85), (.30, .70), (.62, .55), (.40, .40), (.58, .25), (.5, .12)]], 0x93b84a, .0055, SCALE, cape_bones(b), .004, n=36)
    p = over(bk, -1)(np.array([.5]), np.array([.10]), .008)[0]; k.extrude([(0, -.018), (.013, .002), (.007, .016), (-.007, .016), (-.013, .002)], p, .006, 0x93b84a, SCALE, cape_bones(b), rot(0, PI, 0), bev=.3)
