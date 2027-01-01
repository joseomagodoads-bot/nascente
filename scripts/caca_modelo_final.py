# Remodelagem de jogo: cada material e relíquia com silhueta própria e partes reais.
import math

import bmesh
import bpy
from mathutils import Vector

from caca_escultura_jogo import (
    ball, blob, box, gold, lathe, mat, noise, pits, rnd, roughen,
    sheet, silver, strand, torus,
)
from caca_modelos_jogo import (
    apply_xf, claw_section, crystal, curve, fang_section, horn_section, loft, tube,
)


def turn(yaw=0.0, pitch=0.0, roll=0.0):
    for obj in list(bpy.context.scene.objects):
        if obj.type == "MESH":
            obj.rotation_euler[2] += yaw
            obj.rotation_euler[0] += pitch
            obj.rotation_euler[1] += roll
            apply_xf(obj)


def fang(name, origin, length, radius, bend, yaw, material, root=None):
    c, s = math.cos(yaw), math.sin(yaw)

    def path(t):
        along = t * length
        curve_y = bend * (t ** 1.28)
        x = origin[0] + c * along - s * curve_y
        y = origin[1] + s * along + c * curve_y
        z = origin[2] + length * 0.22 * math.sin(t * math.pi) - t * length * 0.04
        if t < 0.18:
            rad = radius * (1.12 - 0.16 * (t / 0.18))
        else:
            rad = radius * max(0.04, (1.0 - t) / 0.82) ** 0.62
        # Desgaste longitudinal.
        rad *= 1.0 - 0.04 * math.sin(t * 18.0) ** 2
        return (x, y, z), rad

    pts, rads = curve(26, path)
    body = tube(name, pts, rads, material, 18, fang_section, 3, True)
    roughen(body, radius * 0.03, 32.0, yaw + 1.7)
    if root:
        p0, r0 = path(0.0)
        p1, r1 = path(0.16)
        tube(
            name + "raiz",
            [p0, ((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, (p0[2] + p1[2]) * 0.5 - radius * 0.15), p1],
            [r0 * 1.18, r0 * 1.08, r1 * 0.98],
            root, 14, None, 2, True,
        )
    return body


def claw(name, origin, reach, radius, hook, yaw, material):
    c, s = math.cos(yaw), math.sin(yaw)

    def path(t):
        along = t * reach
        drop = hook * (t ** 0.95)
        x = origin[0] + c * along * (1.0 - 0.18 * t)
        y = origin[1] + s * along
        z = origin[2] - drop + radius * 0.15 + hook * 0.55 * math.sin(t * math.pi)
        rad = radius * (1.08 - 0.04 * t) * (1.0 if t < 0.32 else max(0.06, (1.0 - t) / 0.68) ** 0.58)
        return (x, y, z), rad

    pts, rads = curve(22, path)
    body = tube(name, pts, rads, material, 16, claw_section, 3, True)
    roughen(body, radius * 0.035, 26.0, yaw)
    # Quilha dorsal.
    ridge_pts, ridge_rads = [], []
    for i in range(12):
        t = 0.08 + 0.78 * i / 11
        p, r = path(t)
        ridge_pts.append((p[0], p[1], p[2] + r * 0.72))
        ridge_rads.append(r * 0.22)
    tube(name + "quilha", ridge_pts, ridge_rads, material, 6, None, 2, True)
    return body


def horn_path(origin, length, radius, bend, yaw, rings=True):
    c, s = math.cos(yaw), math.sin(yaw)

    def path(t):
        along = t * length
        curve_y = bend * math.sin(t * math.pi * 0.78)
        twist = 0.16 * bend * t
        x = origin[0] + c * along - s * curve_y
        y = origin[1] + s * along + c * curve_y + twist * 0.12
        z = origin[2] + length * 0.28 * t + bend * 0.18 * math.sin(t * math.pi)
        rad = radius * (1.0 - 0.82 * t) ** 0.78
        if rings:
            rad *= 1.0 + 0.07 * math.sin(t * 34.0) ** 2
        if t > 0.9:
            rad *= max(0.08, (1.0 - t) / 0.1)
        return (x, y, z), max(rad, radius * 0.035)

    return path


def horn(name, origin, length, radius, bend, yaw, material, rings=True):
    path = horn_path(origin, length, radius, bend, yaw, rings)
    pts, rads = curve(32, path)
    body = tube(name, pts, rads, material, 20, horn_section, 3, True)
    roughen(body, radius * 0.028, 20.0, yaw + 0.4)
    return body, path


def feather(prefix, vane, rachis, quill, length=0.12, width=0.026, bend=0.01, notch=True, gold_tip=False,
            origin=(0.0, 0.0, 0.0), yaw=0.0, serration=0.14):
    # notch fica no parâmetro para a pluma; a pena de caça usa a borda inteira.
    c, s = math.cos(yaw), math.sin(yaw)

    def place(x, y, z):
        return (
            origin[0] + c * x - s * y,
            origin[1] + s * x + c * y,
            origin[2] + z,
        )

    def spine_local(t):
        x = -length * 0.48 + t * length
        y = bend * math.sin(t * math.pi)
        z = 0.014 + 0.008 * math.sin(t * math.pi * 0.85)
        return x, y, z

    def spine(t):
        return place(*spine_local(t))

    def vane_width(t, side):
        grow = math.sin(min(1.0, max(0.0, t)) * math.pi) ** 0.62
        if t < 0.16:
            grow *= 0.22 + 0.78 * (t / 0.16)
        if notch and side > 0 and 0.68 < t < 0.82:
            grow *= 0.55
        narrow = 0.58 if side < 0 else 1.0
        # Ondulação suave na borda: serrilha forte vira recorte de papel no ícone.
        serr = (1.0 - serration) + serration * (0.55 + 0.45 * abs(math.sin(t * 18.0)))
        return width * grow * narrow * serr

    def half(side):
        def point(u, v, face):
            t = u
            x, y, z = spine_local(t)
            reach = vane_width(t, side) * v
            barb = 0.0007 * math.sin(v * 16.0 + t * 14.0) * v
            curl = 0.0028 * (v ** 1.15) * math.sin(t * math.pi)
            return place(
                x + (t - 0.5) * reach * 0.12,
                y + side * reach,
                z + curl + barb + face * 0.00045,
            )

        return sheet(prefix + ("va" if side > 0 else "vb"), 36, 14, point, vane, 0.0007, True)

    half(1)
    half(-1)
    # Barbas soltas na borda, legíveis no ícone.
    for i in range(16):
        t = 0.18 + 0.7 * i / 15
        x, y, z = spine(t)
        for side in (-1, 1):
            reach = vane_width(t, side)
            lx, ly, lz = spine_local(t)
            tube(
                f"{prefix}barba{i}{'d' if side > 0 else 'e'}",
                [
                    place(lx, ly + side * reach * 0.72, lz + 0.0004),
                    place(lx + 0.002, ly + side * reach * 0.92, lz + 0.0012),
                    place(lx + 0.0034, ly + side * reach * 1.04, lz + 0.0006),
                ],
                [0.00042, 0.00028, 0.00008],
                vane, 4, None, 1, True,
            )
    pts, rads = [], []
    for i in range(24):
        t = i / 23
        x, y, z = spine(t)
        pts.append((x, y, z + 0.0007))
        rads.append(0.0022 * (1.0 - 0.7 * t) + 0.0003)
    tube(prefix + "raque", pts, rads, rachis, 8, None, 2, True)
    qx, qy, qz = spine_local(0.0)
    tube(
        prefix + "cano",
        [place(qx - length * 0.12, qy, qz - 0.001), place(qx, qy, qz), place(qx + length * 0.08, qy, qz)],
        [0.0024, 0.0025, 0.0016], quill, 8, None, 2, True,
    )
    for i in range(8):
        side = -1 if i % 2 == 0 else 1
        strand(
            f"{prefix}pelo{i}",
            place(qx + 0.004 + i * 0.002, qy + side * 0.002, qz),
            (-0.2 * c - side * 0.7 * s, -0.2 * s + side * 0.7 * c, 0.35),
            0.008 + 0.003 * rnd(i, 1.2),
            0.00035,
            vane,
            0.4,
            4,
        )
    if gold_tip:
        tx, ty, tz = spine(0.92)
        ball(prefix + "gema", (tx, ty, tz + 0.002), (0.0026, 0.002, 0.0022), gold(), 10)


def leaf(name, length, width, material, curl=0.006):
    def point(u, v, side):
        t = u
        s = v * 2.0 - 1.0
        # Base estreita e ponta afilada: a silhueta precisa ler como folha, não como hexágono.
        edge = math.sin(max(0.0, min(1.0, t)) * math.pi) ** 0.92
        if t < 0.14:
            edge *= 0.28 + 0.72 * (t / 0.14)
        if t > 0.7:
            edge *= max(0.06, (1.0 - t) / 0.3) ** 0.55
        margin = 1.0 + 0.035 * math.sin(t * 18.0 + s * 4.0)
        x = (t - 0.38) * length
        y = s * width * edge * margin
        midrib = 0.0024 * (1.0 - abs(s)) ** 2 * edge
        z = 0.01 + curl * math.sin(t * math.pi) + midrib - abs(s) * 0.0012 * edge + side * 0.0005
        z += 0.00055 * math.sin((t * 7.0 + abs(s) * 2.4) * math.pi) * edge
        return (x, y, z)

    return sheet(name, 28, 18, point, material, 0.0008, True)


def charcoal_chunk(name, loc, scale, material, seed=1.0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    apply_xf(obj)
    roughen(obj, min(scale) * 0.88, 2.4, seed)
    pits(obj, min(scale) * 0.22, 7.5, seed + 1.4)
    if material and obj.data.materials.find(material.name) < 0:
        obj.data.materials.append(material)
    for poly in obj.data.polygons:
        poly.use_smooth = False
    return obj


def vapor_ribbon(name, path, width, material, twist=0.0):
    def point(u, v, side):
        t = u
        s = v * 2.0 - 1.0
        x, y, z = path(t)
        ahead = path(min(1.0, t + 0.04))
        dx, dy = ahead[0] - x, ahead[1] - y
        span = math.hypot(dx, dy) or 1.0
        nx, ny = -dy / span, dx / span
        taper = math.sin(t * math.pi) ** 0.55
        wave = 0.42 * math.sin(t * 7.0 + twist)
        reach = width * taper * (0.55 + 0.45 * abs(s))
        lift = width * 0.7 * math.sin(t * math.pi * 1.6 + twist) * s
        return (
            x + nx * s * reach,
            y + ny * s * reach + wave * width * 0.18,
            z + lift + side * 0.00028,
        )

    return sheet(name, 18, 8, point, material, 0.00045, True)


def face_camera_disc(name, center, radius, thick, material):
    cam = Vector((0.78, -1.05, 0.52)).normalized()
    obj = ball(name, center, (radius, radius, thick), material, 20)
    obj.rotation_euler = cam.to_track_quat("Z", "Y").to_euler()
    return apply_xf(obj)


def hide(name, length, width, thick, material, seed=1.0, fur=None, strands=0):
    def point(u, v, side):
        # Contorno irregular, não um retângulo.
        pinch_u = 0.08 * math.sin(v * math.pi * 2.0 + seed) + 0.04 * noise(u * 3.0, v * 2.0, 0.2, seed)
        pinch_v = 0.07 * math.sin(u * math.pi * 1.6 + seed * 0.7)
        x = (u - 0.5) * length * (1.0 - 0.08 * abs(v - 0.5))
        y = (v - 0.5) * width * (1.0 - 0.1 * abs(u - 0.45))
        x += pinch_u * length * 0.15
        y += pinch_v * width * 0.12
        tear = 0.0
        if u < 0.1 or u > 0.9 or v < 0.1 or v > 0.9:
            tear = 0.005 * noise(u * 10.0, v * 9.0, seed, seed)
        fold = 0.008 * math.sin(u * math.pi * 1.5) * math.sin(v * math.pi * 1.1)
        wrinkle = 0.0018 * noise(u * 8.0, v * 7.0, 0.2, seed)
        z = 0.012 + fold + wrinkle + tear + side * thick * 0.55
        return (x, y, z)

    obj = sheet(name, 22, 16, point, material, thick, True)
    roughen(obj, thick * 0.4, 12.0, seed)
    if fur and strands:
        for i in range(strands):
            u = 0.14 + 0.72 * rnd(i, seed)
            v = 0.14 + 0.72 * rnd(i, seed + 3.1)
            x = (u - 0.5) * length
            y = (v - 0.5) * width
            strand(
                f"{name}pelo{i}",
                (x, y, 0.018),
                (0.18 * (rnd(i, 2.0) - 0.5), 0.22 * (rnd(i, 4.0) - 0.5), 1.0),
                0.006 + 0.004 * rnd(i, 5.0),
                0.0005,
                fur,
                0.5,
                4,
            )
    return obj


def scale_plate(name, origin, yaw, length, width, material):
    c, s = math.cos(yaw), math.sin(yaw)

    def point(u, v, side):
        along = (u - 0.08) * length
        across = (v - 0.5) * width * (0.22 + 0.78 * math.sin(max(0.02, u) * math.pi) ** 0.6)
        keel = (1.0 - abs(v - 0.5) * 2.0) ** 1.2 * 0.0032
        arch = math.sin(u * math.pi) * 0.0036 + keel
        rim = 0.0011 if v < 0.1 or v > 0.9 or u > 0.88 else 0.0
        x = origin[0] + c * along - s * across
        y = origin[1] + s * along + c * across
        z = origin[2] + arch + rim + side * 0.0007
        return (x, y, z)

    return sheet(name, 12, 8, point, material, 0.0012, True)


def flame_tongue(name, origin, height, width, lean, material, twist=0.0):
    def path(t):
        x = origin[0] + lean * t * t + math.sin(t * 6.4 + twist) * width * 0.62 * t
        y = origin[1] + math.cos(t * 4.4 + twist) * width * 0.32 * t
        z = origin[2] + t * height
        if t < 0.12:
            rad = width * (0.4 + 0.6 * (t / 0.12))
        elif t < 0.48:
            rad = width * (1.05 - 0.14 * ((t - 0.12) / 0.36))
        else:
            rad = width * 0.92 * max(0.02, (1.0 - t) / 0.52) ** 0.85
        return (x, y, z), rad

    pts, rads = curve(20, path)

    def profile(ang, t):
        lick = 1.0 + 0.2 * math.sin(ang * 3.0 + twist + t * 9.0)
        return math.cos(ang) * 0.72 * lick, math.sin(ang) * 0.4 * lick

    return tube(name, pts, rads, material, 12, profile, 3, True)


def rock(name, loc, scale, material, seed=1.0):
    obj = blob(name, loc, scale, material, [
        (0.5, 0.15, 0.2, 0.28, 0.34),
        (-0.42, 0.3, -0.12, 0.22, 0.3),
        (0.08, -0.48, 0.1, 0.2, 0.28),
        (-0.1, -0.05, 0.5, 0.16, 0.26),
        (0.22, 0.18, -0.4, 0.14, 0.24),
    ], seed, 22)
    roughen(obj, min(scale) * 0.2, 14.0, seed)
    pits(obj, min(scale) * 0.09, 18.0, seed + 1.7)
    return obj


def eye_relic(iris_rgb, metal_rgb, dragon=False, slit=False):
    esclera = mat("olho_e", (0.86, 0.8, 0.7) if not dragon else (0.42, 0.5, 0.48), 0.0, 0.24, coat=0.32, sss=0.16)
    iris = mat("olho_i", iris_rgb, 0.04, 0.14, coat=0.5, emit=0.06)
    pupila = mat("olho_p", (0.03, 0.025, 0.03), 0.0, 0.1, coat=0.28)
    cornea = mat("olho_c", (0.72, 0.84, 0.9), 0.0, 0.03, trans=0.62, coat=0.85, alpha=0.28)
    palpebra = mat(
        "olho_l",
        (0.55, 0.34, 0.22) if not dragon else (0.18, 0.28, 0.26),
        0.0, 0.4, sss=0.14, bump=0.18, bump_scale=16,
    )
    metal = mat("olho_m", metal_rgb, 0.88, 0.2, coat=0.32)
    brilho = mat("olho_b", (0.95, 0.97, 1.0), 0.0, 0.04, emit=0.2)

    ball("esclera", (0.0, 0.0, 0.03), (0.024, 0.021, 0.022), esclera, 28)
    ball("iris", (0.0, -0.017, 0.03), (0.012, 0.0048, 0.012), iris, 24)
    if slit or dragon:
        ball("pupila", (0.0004, -0.0204, 0.03), (0.0022, 0.002, 0.0072), pupila, 16)
    else:
        ball("pupila", (0.0005, -0.0204, 0.0302), (0.005, 0.0022, 0.005), pupila, 16)
    ball("cornea", (0.0, -0.015, 0.03), (0.0145, 0.0075, 0.0145), cornea, 20)
    ball("brilho", (-0.0034, -0.021, 0.034), (0.0018, 0.0008, 0.0015), brilho, 10)

    def lid(name, sign):
        def point(u, v, side):
            ang = (u - 0.5) * math.pi * 0.98
            x = math.sin(ang) * 0.022
            lift = sign * (0.0055 + v * 0.008)
            z = 0.03 + lift + math.cos(ang) * 0.002 * sign
            y = -math.sqrt(max(0.0001, 0.021 ** 2 - x * x)) * 0.92 - 0.001 - v * 0.0015 + side * 0.0011
            return (x, y, z)
        return sheet(name, 20, 6, point, palpebra, 0.0016, True)

    lid("palpebra_sup", 1)
    lid("palpebra_inf", -1)
    torus("aro", (0.0, -0.001, 0.03), 0.026, 0.0018, metal, (math.pi / 2, 0.06, 0.0), 32, 8)
    for i in range(8):
        ang = -0.85 + i * 0.24
        x = math.sin(ang) * 0.021
        z = 0.03 + 0.017 + 0.002 * math.sin(i * 1.3)
        length = 0.006 + 0.0025 * rnd(i, 1.4)
        strand(f"cilio{i}", (x, -0.013, z), (math.sin(ang) * 0.25, -0.2, 1.0), length, 0.0004, palpebra, 0.3, 4)
    if dragon:
        horn("chifre_olho", (0.018, 0.006, 0.042), 0.03, 0.0034, 0.009, 0.65, metal)
        horn("chifre_olho_b", (-0.016, 0.005, 0.04), 0.02, 0.0024, 0.006, -0.8, metal)
        torus("eclipse", (0.0, 0.004, 0.03), 0.03, 0.0011, metal, (math.pi / 2, 0.2, 0.1), 28, 6)
    turn(0.12, 0.06)


def make_presa():
    esmalte = mat("presa_e", (0.82, 0.74, 0.56), 0.02, 0.14, coat=0.46, bump=0.12, bump_scale=36, sss=0.08)
    raiz = mat("presa_r", (0.42, 0.28, 0.16), 0.0, 0.5, bump=0.28, bump_scale=14, sss=0.06)
    gengiva = mat("presa_g", (0.46, 0.16, 0.15), 0.0, 0.4, sss=0.24)
    osso = mat("presa_o", (0.5, 0.4, 0.28), 0.0, 0.46, bump=0.28, bump_scale=11, sss=0.08)
    fratura = mat("presa_f", (0.62, 0.52, 0.38), 0.0, 0.38, bump=0.16, bump_scale=16)

    def jaw(t):
        x = -0.038 + t * 0.03
        y = 0.005 * math.sin(t * math.pi * 1.1)
        z = 0.011 + 0.0024 * math.sin(t * math.pi)
        rad = 0.0062 * (0.72 + 0.28 * math.sin(t * math.pi))
        return (x, y, z), rad

    pts, rads = curve(18, jaw)
    bone = tube("mandibula", pts, rads, osso, 12, None, 2, True)
    roughen(bone, 0.00055, 13.0, 0.5)
    broken, br = jaw(0.0)
    ball("fratura", (broken[0] - 0.001, broken[1], broken[2]), (br * 0.72, br * 0.86, br * 0.7), fratura, 10)
    gum_pts = [(p[0], p[1], p[2] + r * 0.55) for p, r in (jaw(i / 17) for i in range(18))]
    tube("gengiva", gum_pts, [0.0034] * len(gum_pts), gengiva, 8, None, 2, True)
    # Duas presas longas saindo de alvéolos, sem colar curto que vira cubo.
    for tag, y, length, radius, bend, yaw in (
        ("a", -0.007, 0.09, 0.0074, 0.028, -0.18),
        ("b", 0.008, 0.08, 0.0066, 0.024, 0.28),
    ):
        origin = (-0.026, y, 0.018)
        ball("alveolo" + tag, origin, (0.0052, 0.0042, 0.0034), gengiva, 12)
        fang("presa_" + tag, origin, length, radius, bend, yaw, esmalte)
        ball("colo" + tag, (origin[0] + 0.004, origin[1], origin[2] + 0.002), (0.0046, 0.0038, 0.0032), raiz, 10)
    turn(0.5, 0.12)


def talon(name, origin, reach, radius, hook, yaw, material):
    # Seção redonda e gancho forte: a silhueta precisa ler como garra, não como lâmina.
    c, s = math.cos(yaw), math.sin(yaw)

    def path(t):
        along = t * reach
        drop = hook * (t ** 1.18)
        x = origin[0] + c * along * (1.0 - 0.08 * t)
        y = origin[1] + s * along
        z = origin[2] + radius * 0.35 - drop + hook * 0.42 * math.sin(t * math.pi)
        if t < 0.22:
            rad = radius * (1.08 - 0.06 * (t / 0.22))
        else:
            rad = radius * max(0.045, (1.0 - t) / 0.78) ** 0.62
        return (x, y, z), rad

    def section(ang, t):
        ridge = 0.08 * max(0.0, math.sin(ang))
        return math.cos(ang) * 0.92, math.sin(ang) * (0.78 + ridge)

    pts, rads = curve(28, path)
    body = tube(name, pts, rads, material, 18, section, 3, True)
    roughen(body, radius * 0.028, 22.0, yaw)
    return body, path


def make_garra():
    # Garra curva: duas unhas de toupeira, a maior na frente e a menor atrás.
    queratina = mat("gar_q", (0.028, 0.014, 0.008), 0.02, 0.42, coat=0.04, bump=0.26, bump_scale=28)
    carne = mat("gar_s", (0.38, 0.14, 0.12), 0.0, 0.42, sss=0.22, bump=0.12, bump_scale=14)
    cuticula = mat("gar_u", (0.42, 0.28, 0.18), 0.0, 0.36, sss=0.08)
    sulco = mat("gar_g", (0.03, 0.016, 0.01), 0.04, 0.32, coat=0.12)
    claws = (
        ("a", (-0.03, -0.01, 0.03), 0.084, 0.0104, 0.05, -0.16),
        ("b", (-0.022, 0.012, 0.026), 0.068, 0.0084, 0.04, 0.28),
    )
    for tag, origin, reach, radius, hook, yaw in claws:
        _body, path = talon("unha" + tag, origin, reach, radius, hook, yaw, queratina)
        root, r0 = path(0.0)
        neck, r1 = path(0.16)
        tube("bainha" + tag, [root, ((root[0] + neck[0]) * 0.5, (root[1] + neck[1]) * 0.5, root[2]), neck],
             [r0 * 1.16, r0 * 1.06, r1], queratina, 12, None, 2, True)
        ball("base" + tag, (root[0] - 0.005, root[1], root[2] - 0.002), (0.01, 0.0074, 0.007), carne, 12)
        ball("cuticula" + tag, (root[0] + 0.002, root[1], root[2] + 0.0034), (0.0062, 0.0046, 0.004), cuticula, 10)
        groove = []
        for i in range(7):
            t = 0.2 + 0.58 * i / 6
            p, r = path(t)
            groove.append((p[0], p[1] - r * 0.5, p[2] - r * 0.12))
        tube("fenda" + tag, groove, [0.00048] * 6 + [0.00016], sulco, 5, None, 1, True)
    turn(0.38, 0.2)


def make_chifre():
    # Chifre de cabra: arco de queratina âmbar, cristas, base oca e ponta lascada.
    queratina = mat("chi_q", (0.22, 0.1, 0.035), 0.0, 0.34, coat=0.18, bump=0.26, bump_scale=18)
    base = mat("chi_b", (0.1, 0.05, 0.02), 0.0, 0.48, bump=0.18, bump_scale=12)
    nucleo = mat("chi_n", (0.02, 0.01, 0.005), 0.0, 0.84)
    lasca = mat("chi_l", (0.4, 0.24, 0.09), 0.0, 0.28, bump=0.1, bump_scale=12)
    sulco = mat("chi_s", (0.1, 0.045, 0.016), 0.0, 0.44, bump=0.1, bump_scale=16)

    def path(t):
        # Curva em C bem aberta, para o arco continuar legível de frente.
        x = -0.062 + t * 0.118
        y = 0.028 * math.sin(t * math.pi * 0.92) + 0.01 * t
        z = 0.016 + 0.046 * math.sin(t * math.pi * 0.78) - 0.008 * t
        rad = 0.018 * ((1.0 - 0.84 * t) ** 0.62)
        rad *= 1.0 + 0.055 * (math.sin(t * 24.0) ** 6)
        if t < 0.07:
            rad *= 1.1 - 0.1 * (t / 0.07)
        if t > 0.88:
            rad *= max(0.04, (1.0 - t) / 0.12)
        return (x, y, z), max(rad, 0.00045)

    def section(ang, t):
        groove = 0.07 * math.sin(ang * 6.0 + t * 0.8)
        ridge = 0.03 * (math.sin(t * 24.0) ** 4)
        px = math.cos(ang) * (1.04 + groove + ridge)
        py = math.sin(ang) * (0.68 + ridge * 0.3)
        if t > 0.88:
            k = max(0.06, (1.0 - t) / 0.12)
            px *= k
            py *= k
        return px, py

    pts, rads = curve(42, path)
    body = tube("chifre", pts, rads, queratina, 24, section, 3, True)
    roughen(body, 0.00032, 14.0, 0.6)

    root, r0 = path(0.0)
    neck, _r1 = path(0.08)
    axis = (Vector(neck) - Vector(root)).normalized()
    # O tubo fecha a base; sem abrir a tampa a boca oca some.
    bm = bmesh.new()
    bm.from_mesh(body.data)
    target = Vector(root)
    caps = []
    for face in bm.faces:
        center = face.calc_center_median()
        if len(face.verts) > 8 and (center - target).length < r0 * 1.15 and abs((center - target).dot(axis)) < r0 * 0.4:
            caps.append(face)
    if caps:
        bmesh.ops.delete(bm, geom=caps, context="FACES")
    bm.to_mesh(body.data)
    bm.free()
    body.data.update()
    rot = axis.to_track_quat("Z", "Y").to_euler()
    lip = Vector(root) - axis * (r0 * 0.02)
    torus("labio", (lip.x, lip.y, lip.z), r0 * 0.84, r0 * 0.1, base, rot, 24, 8)
    inner_a = Vector(root) + axis * (r0 * 0.02)
    inner_b = Vector(root) + axis * (r0 * 1.15)
    tube(
        "oco",
        [(inner_a.x, inner_a.y, inner_a.z), (inner_b.x, inner_b.y, inner_b.z)],
        [r0 * 0.58, r0 * 0.26],
        nucleo, 18, None, 2, True,
    )
    for i, side in enumerate((-0.62, -0.18, 0.28, 0.7)):
        groove = []
        rads_g = []
        for k in range(20):
            t = 0.1 + 0.74 * k / 19
            p, r = path(t)
            groove.append((p[0], p[1] + side * r * 0.42, p[2] + r * 0.66))
            rads_g.append(0.00038 * (1.0 - 0.5 * t))
        tube(f"sulco{i}", groove, rads_g, sulco, 5, None, 1, True)
    chip, rc = path(0.97)
    ball("quebra", (chip[0], chip[1] + rc * 0.3, chip[2] + rc * 0.2), (0.0024, 0.0014, 0.0012), lasca, 8)
    # A base oca fica de frente; o arco sobe para a direita.
    turn(1.15, 0.22, 0.04)


def make_osso():
    osso = mat("oss_o", (0.16, 0.11, 0.06), 0.0, 0.68, bump=0.74, bump_scale=7, sss=0.01)
    cart = mat("oss_c", (0.2, 0.14, 0.08), 0.0, 0.52, sss=0.02, bump=0.28, bump_scale=12)
    medula = mat("oss_m", (0.12, 0.03, 0.025), 0.0, 0.4, sss=0.08)
    talho = mat("oss_t", (0.08, 0.05, 0.03), 0.0, 0.5)
    poro = mat("oss_p", (0.1, 0.07, 0.04), 0.0, 0.74)
    crista = mat("oss_r", (0.22, 0.15, 0.08), 0.0, 0.56, bump=0.3, bump_scale=10)

    def shaft(t):
        x = -0.052 + t * 0.104
        y = 0.006 * math.sin(t * math.pi)
        z = 0.02 + 0.006 * math.sin(t * math.pi)
        rad = 0.0066 + 0.0016 * math.sin(t * math.pi)
        if t < 0.14:
            rad *= 1.18
        if t > 0.84:
            rad *= 1.34
        return (x, y, z), rad

    pts, rads = curve(30, shaft)
    body = tube("diafise", pts, rads, osso, 20, None, 3, True)
    roughen(body, 0.001, 11.0, 1.1)
    pits(body, 0.0009, 13.0, 0.4)
    ball("cabeca", (-0.058, 0.002, 0.03), (0.014, 0.011, 0.01), cart, 18)
    tube("colo", [(-0.046, 0.0, 0.02), (-0.057, 0.002, 0.028)], [0.0068, 0.0084], osso, 12, None, 2, True)
    ball("trocanter", (-0.04, -0.012, 0.026), (0.008, 0.0054, 0.006), osso, 12)
    ball("trocanter_b", (-0.044, 0.01, 0.024), (0.0054, 0.004, 0.0046), osso, 10)
    ball("cond_e", (0.054, -0.008, 0.016), (0.0092, 0.0064, 0.0068), cart, 14)
    ball("cond_d", (0.053, 0.008, 0.0155), (0.0086, 0.0058, 0.0064), cart, 14)
    ball("entalhe", (0.054, 0.0004, 0.015), (0.003, 0.004, 0.0032), talho, 10)
    # Extremidade serrada com canal medular aberto.
    ball("fratura", (0.06, 0.001, 0.017), (0.0046, 0.006, 0.0048), talho, 10)
    ball("canal", (0.063, 0.001, 0.017), (0.0026, 0.0034, 0.0026), medula, 8)
    ball("forame", (-0.004, -0.007, 0.022), (0.0016, 0.001, 0.0011), medula, 8)
    tube("linha", [(-0.03, 0.0, 0.026), (0.0, 0.001, 0.028), (0.03, 0.0, 0.024)],
         [0.0011, 0.0014, 0.0008], crista, 6, None, 2, True)
    for i in range(10):
        t = 0.16 + i * 0.068
        p, r = shaft(t)
        ball(f"poro{i}", (p[0], p[1] - r * 0.9, p[2] + r * 0.18), (0.0012, 0.0007, 0.0009), poro, 6)
    tube("talho", [(-0.018, -0.006, 0.024), (0.0, -0.007, 0.026), (0.016, -0.006, 0.023)],
         [0.0007, 0.0009, 0.0005], talho, 5, None, 1, True)
    tube("talho_b", [(-0.01, 0.006, 0.024), (0.012, 0.0065, 0.024)], [0.00055, 0.0004], talho, 5, None, 1, True)
    turn(0.22, 0.28)


def make_ferrao():
    quitina = mat("fer_q", (0.42, 0.22, 0.07), 0.12, 0.24, coat=0.38, bump=0.18, bump_scale=20)
    escuro = mat("fer_e", (0.14, 0.07, 0.03), 0.1, 0.28, coat=0.24)
    veneno = mat("fer_v", (0.55, 0.72, 0.12), 0.0, 0.08, trans=0.32, coat=0.55, emit=0.08)
    junta = mat("fer_j", (0.28, 0.14, 0.05), 0.06, 0.36)

    def spine(t):
        # Metassoma curto de escorpião, arqueado para cima e depois para a frente.
        ang = -0.35 + t * 2.15
        x = -0.018 + math.sin(ang) * 0.028
        y = 0.003 * math.sin(t * math.pi)
        z = 0.016 + (1.0 - math.cos(ang)) * 0.018
        return x, y, z

    for i in range(5):
        t0 = i / 5
        t1 = min(1.0, (i + 1.12) / 5)
        pts, rads = [], []
        for k in range(6):
            t = t0 + (t1 - t0) * k / 5
            x, y, z = spine(t)
            rad = 0.0076 * (1.0 - 0.28 * t) * (1.12 if 0.18 < (k / 5) < 0.82 else 0.9)
            pts.append((x, y, z))
            rads.append(rad)
        tube(f"seg{i}", pts, rads, quitina if i % 2 == 0 else escuro, 14, None, 2, True)
        mid = spine((t0 + t1) * 0.5)
        rad = 0.0076 * (1.0 - 0.28 * (t0 + t1) * 0.5)
        box(f"quilha{i}", (mid[0], mid[1], mid[2] + rad * 0.9), (0.0036, 0.0012, 0.0014), escuro, (0.1, 0.2, 0.04), 0.16)
        joint = spine(t1 if t1 < 1 else 0.98)
        ball(f"junta{i}", joint, (0.002, 0.0018, 0.0018), junta, 8)

    bulb = spine(1.0)
    ball("bulbo", (bulb[0] + 0.004, bulb[1], bulb[2] + 0.002), (0.0084, 0.007, 0.0072), quitina, 16)

    def telson(t):
        x = bulb[0] + 0.008 + t * 0.028
        y = bulb[1] - 0.001 * t
        z = bulb[2] + 0.004 - 0.01 * t - 0.022 * t * t
        rad = 0.0038 * (1.0 - 0.9 * t) + 0.0002
        return (x, y, z), rad

    pts, rads = curve(20, telson)
    tube("aculeo", pts, rads, escuro, 12, claw_section, 3, True)
    for i, t in enumerate((0.42, 0.62, 0.8)):
        p, r = telson(t)
        tube(
            f"farpa{i}",
            [(p[0], p[1], p[2] - r * 0.2), (p[0] - 0.003, p[1] + 0.001, p[2] - 0.005 - i * 0.0004)],
            [0.001, 0.00012], escuro, 6, None, 2, True,
        )
    drop, _r = telson(1.0)
    ball("gota", (drop[0] + 0.001, drop[1], drop[2] - 0.0014), (0.002, 0.0016, 0.0024), veneno, 10)
    turn(0.22, 0.08)


def make_pele():
    # Pele de urso aberta: cabeça com focinho e orelhas, quatro patas, pelo e avesso rosado.
    couro = mat("pel_c", (0.28, 0.15, 0.07), 0.0, 0.58, bump=0.18, bump_scale=12, sss=0.08)
    carne = mat("pel_n", (0.7, 0.34, 0.3), 0.0, 0.32, sss=0.5, bump=0.05, bump_scale=14)
    pelo = mat("pel_p", (0.11, 0.055, 0.024), 0.0, 0.92, bump=0.5, bump_scale=26)
    ponta = mat("pel_t", (0.18, 0.09, 0.038), 0.0, 0.86, bump=0.18, bump_scale=20)
    focinho = mat("pel_f", (0.2, 0.1, 0.045), 0.0, 0.46, sss=0.12, bump=0.08, bump_scale=14)
    nariz = mat("pel_z", (0.03, 0.016, 0.012), 0.0, 0.24, sss=0.04)
    olho = mat("pel_o", (0.02, 0.012, 0.008), 0.0, 0.18)
    musgo = mat("pel_m", (0.12, 0.2, 0.07), 0.0, 0.84, bump=0.36, bump_scale=14)
    garra = mat("pel_g", (0.22, 0.14, 0.07), 0.0, 0.38, bump=0.08, bump_scale=12)
    almofada = mat("pel_a", (0.32, 0.16, 0.12), 0.0, 0.4, sss=0.18)

    def body_half(u):
        # Pescoço estreito, ombro largo, cintura e anca.
        if u < 0.08:
            return 0.018
        if u < 0.18:
            return 0.02 + 0.016 * ((u - 0.08) / 0.1)
        if u < 0.34:
            return 0.036
        if u < 0.5:
            return 0.032
        if u < 0.68:
            return 0.034
        if u < 0.84:
            return 0.028
        return 0.016

    def leg_reach(u, s):
        reach = 0.0
        for center, length, width in ((0.3, 0.042, 0.08), (0.7, 0.044, 0.082)):
            along = 1.0 - abs(u - center) / width
            if along > 0.0 and abs(s) > 0.18:
                paw = 1.0 - 0.08 * max(0.0, (abs(s) - 0.92) / 0.08)
                reach = max(reach, length * (along ** 0.28) * ((abs(s) - 0.18) / 0.82) * paw)
        return reach

    def pelt(u, v, side):
        s = v * 2.0 - 1.0
        ear = 0.0
        if 0.08 < u < 0.18 and abs(s) > 0.42:
            ear = 0.016 * math.sin((u - 0.08) / 0.1 * math.pi) * ((abs(s) - 0.42) / 0.58)
        tail = 0.0
        if u > 0.9 and abs(s) < 0.26:
            tail = 0.012 * ((u - 0.9) / 0.1) * (1.0 - abs(s) / 0.26)
        half = body_half(u) + leg_reach(u, s) + ear
        tear = 0.0016 * math.sin(u * 17.0 + s * 5.0) + 0.0011 * noise(u * 6.0, v * 5.0, 0.2, 1.4)
        x = (u - 0.46) * 0.168 - tail * 0.15
        y = s * (half + tear)
        fold = 0.0032 * math.sin(u * math.pi) * (1.0 - abs(s) * 0.3)
        curl = 0.0
        if s < -0.58 and 0.24 < u < 0.76:
            t = ((-s - 0.58) / 0.42) ** 1.05
            curl = t * 0.016
            y += t * 0.01
        z = 0.008 + fold + curl + 0.0011 * noise(u * 7.0, v * 6.0, 0.3, 2.0) + side * 0.0018
        return (x, y, z)

    sheet("couro", 36, 28, pelt, couro, 0.0022, True)

    def fur_coat(u, v, side):
        uu = 0.05 + u * 0.88
        vv = 0.1 + v * 0.8
        x, y, z = pelt(uu, vv, 1)
        tuft = 0.0026 * abs(noise(u * 16.0, v * 14.0, 0.4, 3.4))
        ridge = 0.0011 * math.sin(u * 22.0 + v * 7.0)
        return (x, y, z + 0.0018 + tuft + ridge + side * 0.00055)

    sheet("pelagem", 34, 26, fur_coat, pelo, 0.002, True)
    # Poucos pelos longos na borda e no pescoço; o volume do pelo vem da manta.
    for i in range(28):
        u = 0.12 + 0.74 * rnd(i, 1.7)
        v = 0.18 + 0.64 * rnd(i, 3.9)
        x, y, z = fur_coat(u, v, 1)
        strand(
            f"fio{i}", (x, y, z),
            (0.96, -0.02 + 0.12 * (rnd(i, 2.4) - 0.5), 0.05),
            0.0062 + 0.002 * rnd(i, 5.1), 0.0004, ponta, 0.5, 3,
        )
    for i in range(20):
        u = 0.06 + 0.86 * (i / 19)
        for edge, sign in ((0.015, -1.0), (0.985, 1.0)):
            x, y, z = pelt(u, edge, 1)
            strand(
                f"borda{i}{'b' if sign > 0 else 'a'}",
                (x, y, z + 0.0008),
                (0.12, sign * 0.9, 0.04),
                0.005 + 0.0018 * rnd(i, sign + 2.0),
                0.00038, ponta, 0.4, 3,
            )

    hx, hy, hz = pelt(0.08, 0.5, 1)
    ball("cabeca", (hx - 0.002, hy, hz + 0.008), (0.02, 0.017, 0.01), pelo, 16)
    ball("bochecha_e", (hx - 0.008, hy - 0.01, hz + 0.006), (0.008, 0.006, 0.005), pelo, 10)
    ball("bochecha_d", (hx - 0.008, hy + 0.01, hz + 0.006), (0.008, 0.006, 0.005), pelo, 10)
    tube(
        "focinho",
        [(hx - 0.014, hy, hz + 0.006), (hx - 0.028, hy, hz + 0.005), (hx - 0.038, hy, hz + 0.0042)],
        [0.008, 0.0062, 0.0038],
        focinho, 12, None, 2, True,
    )
    ball("nariz", (hx - 0.041, hy, hz + 0.0044), (0.0036, 0.003, 0.0024), nariz, 10)
    for side, tag in ((-1.0, "e"), (1.0, "d")):
        ball("olho" + tag, (hx - 0.012, hy + side * 0.0072, hz + 0.012), (0.0022, 0.0018, 0.0016), olho, 8)
        ball("orelha" + tag, (hx + 0.004, hy + side * 0.015, hz + 0.014), (0.0062, 0.0052, 0.0074), pelo, 12)
        ball("orelha_in" + tag, (hx + 0.003, hy + side * 0.015, hz + 0.0156), (0.0032, 0.0028, 0.0036), carne, 8)
    for i, (u, v) in enumerate(((0.42, 0.46), (0.6, 0.55))):
        mx, my, mz = fur_coat(u, v, 1)
        patch = ball(f"musgo{i}", (mx, my, mz + 0.0003), (0.005, 0.0024, 0.00045), musgo, 8)
        patch.rotation_euler = (0.0, 0.0, 0.4 * i)
    for i, (u, edge) in enumerate(((0.3, 0.02), (0.3, 0.98), (0.7, 0.02), (0.7, 0.98))):
        px, py, pz = pelt(u, edge, 1)
        out = 1.0 if edge > 0.5 else -1.0
        root = pelt(u, 0.5 + out * 0.28, 1)
        tube(
            f"perna{i}",
            [(root[0], root[1], root[2] + 0.001), (px, py - out * 0.004, pz + 0.002), (px, py, pz + 0.0024)],
            [0.0064, 0.0052, 0.0044],
            pelo, 10, None, 2, True,
        )
        ball(f"pata{i}", (px - 0.001, py + out * 0.004, pz + 0.0028), (0.0092, 0.0056, 0.0028), couro, 10)
        ball(f"alma{i}", (px - 0.0004, py + out * 0.0044, pz + 0.004), (0.0038, 0.0024, 0.0011), almofada, 8)
        for k in range(4):
            ball(
                f"dedo{i}{k}",
                (px - 0.004, py + out * 0.005 + (k - 1.5) * 0.0018, pz + 0.003),
                (0.0022, 0.0014, 0.0012), couro, 7,
            )
            strand(
                f"unha{i}{k}",
                (px - 0.005, py + out * 0.0055 + (k - 1.5) * 0.0018, pz + 0.003),
                (-0.15, out * 0.55, -0.08),
                0.0042, 0.00042, garra, 0.3, 4,
            )

    def flesh(u, v, side):
        s = -0.55 - v * 0.38
        x, y, z = pelt(0.26 + u * 0.48, (s + 1.0) * 0.5, -1)
        lift = 0.004 * math.sin(u * math.pi) * v
        return (x, y + 0.0015, z + 0.001 + lift + side * 0.00035)

    sheet("carne", 26, 8, flesh, carne, 0.001, True)
    # Pele aberta de frente: cabeça, quatro patas e a dobra do avesso.
    turn(0.22, 0.5, 0.0)


def make_seda():
    # Meada cheia: voltas grossas empilhadas, amarra no meio e pontas soltas.
    seda = mat("sed_s", (0.72, 0.6, 0.84), 0.02, 0.2, coat=0.44, bump=0.1, bump_scale=30)
    fio = mat("sed_f", (0.5, 0.36, 0.64), 0.02, 0.26, coat=0.28)
    brilho = mat("sed_b", (0.88, 0.8, 0.95), 0.04, 0.14, coat=0.52)
    no = mat("sed_n", (0.36, 0.22, 0.44), 0.02, 0.34, coat=0.2)
    for i in range(34):
        layer = (i % 7) - 3
        phase = i * 0.37

        def loop(t, layer=layer, phase=phase, i=i):
            ang = t * math.tau
            swell = 1.0 + 0.03 * math.sin(phase)
            x = math.cos(ang) * 0.028 * swell
            y = math.sin(ang) * 0.012 * swell + layer * 0.0015
            z = 0.018 + layer * 0.0017 + 0.0034 * math.sin(ang * 2.0 + phase)
            return (x, y, z), 0.00115 + 0.00012 * (i % 3)

        pts, rads = curve(32, loop)
        tube(f"volta{i}", pts, rads, brilho if i % 6 == 0 else (seda if i % 2 == 0 else fio), 6, None, 1, True)
    for k, xoff in enumerate((-0.003, 0.0, 0.0032)):
        def wrap(t, xoff=xoff):
            ang = t * math.tau
            y = math.cos(ang) * 0.014
            z = 0.018 + math.sin(ang) * 0.009
            return (xoff, y, z), 0.00105

        pts, rads = curve(22, wrap)
        tube(f"amarra{k}", pts, rads, no, 6, None, 1, True)
    ball("no", (0.001, -0.012, 0.02), (0.0032, 0.0024, 0.0026), no, 8)
    for i, pts in enumerate((
        [(0.026, 0.006, 0.02), (0.038, 0.012, 0.016), (0.048, 0.008, 0.01)],
        [(0.024, -0.008, 0.016), (0.036, -0.014, 0.012), (0.046, -0.01, 0.007)],
        [(-0.026, 0.007, 0.019), (-0.038, 0.013, 0.014), (-0.048, 0.006, 0.008)],
        [(-0.022, -0.006, 0.015), (-0.034, -0.012, 0.011), (-0.042, -0.008, 0.006)],
    )):
        tube(f"solto{i}", pts, [0.0007, 0.00042, 0.0001], fio, 5, None, 2, True)
    turn(0.42, 0.55)


def make_membrana():
    # Asa de morcego: membrana translúcida e quatro dedos ósseos bem marcados.
    pele = mat("mem_p", (0.12, 0.03, 0.045), 0.0, 0.4, sss=0.08, bump=0.22, bump_scale=16, alpha=0.82)
    osso = mat("mem_o", (0.46, 0.32, 0.2), 0.0, 0.34, sss=0.04)
    veia = mat("mem_v", (0.22, 0.04, 0.07), 0.0, 0.36, sss=0.1)
    unha = mat("mem_u", (0.18, 0.1, 0.06), 0.04, 0.3)

    def wing(u, v, side):
        span = u
        chord = 0.02 + 0.056 * math.sin(max(0.04, span) * math.pi) ** 0.58
        scallop = 0.012 * abs(math.sin(span * math.pi * 3.2)) * (v ** 1.3)
        if span > 0.84:
            chord *= 1.0 - 0.5 * ((span - 0.84) / 0.16)
        x = -0.03 + span * 0.096
        y = -0.03 + v * chord - scallop
        z = 0.012 + 0.011 * math.sin(span * math.pi) * (1.0 - 0.3 * v) + side * 0.00055
        z += 0.0005 * math.sin(v * 14.0 + span * 5.0)
        return (x, y, z)

    sheet("asa", 34, 22, wing, pele, 0.001, True)
    fingers = (0.18, 0.4, 0.62, 0.84)
    for i, reach in enumerate(fingers):
        pts, rads = [], []
        for k in range(8):
            t = k / 7
            u = 0.06 + reach * t
            v = 0.08 + 0.78 * t
            x, y, z = wing(u, v, 1)
            pts.append((x, y, z + 0.0014))
            rads.append(0.0036 * (1.0 - 0.72 * t) + 0.0005)
        tube(f"dedo{i}", pts, rads, osso, 8, None, 2, True)
        ball(f"junta{i}", pts[3], (0.0028, 0.0022, 0.002), osso, 8)
        tip = pts[-1]
        tube(f"unha{i}", [tip, (tip[0] + 0.004, tip[1] + 0.002, tip[2] - 0.001)],
             [0.0009, 0.00012], unha, 5, None, 1, True)
    wrist = wing(0.04, 0.12, 1)
    tube("braco", [(-0.028, -0.02, 0.014), wrist, wing(0.22, 0.2, 1)],
         [0.0048, 0.0036, 0.0024], osso, 8, None, 2, True)
    ball("pulso", wrist, (0.0034, 0.0028, 0.0026), osso, 8)
    for i in range(7):
        a = wing(0.2, 0.2 + i * 0.08, 1)
        b = wing(0.55, 0.28 + i * 0.07, 1)
        c = wing(0.82, 0.36 + i * 0.05, 1)
        tube(f"veia{i}", [a, b, c], [0.0007, 0.00042, 0.00012], veia, 5, None, 1, True)
    turn(0.22, 0.46)


def make_tecido():
    # Tecido trançado: retalho dobrado em três, com trama, listra e franja.
    pano = mat("tec_p", (0.62, 0.42, 0.22), 0.0, 0.7, bump=0.28, bump_scale=40)
    trama = mat("tec_t", (0.4, 0.24, 0.12), 0.0, 0.62, bump=0.12, bump_scale=22)
    fio = mat("tec_f", (0.5, 0.32, 0.16), 0.0, 0.56)
    costura = mat("tec_c", (0.24, 0.14, 0.07), 0.0, 0.5)
    faixa = mat("tec_a", (0.22, 0.28, 0.42), 0.0, 0.55)

    def cloth(u, v, side):
        x = (u - 0.5) * 0.07
        y = (v - 0.5) * 0.046
        fold = 0.008 * math.sin(u * math.pi * 3.0) * math.sin(v * math.pi)
        weave = 0.0008 * math.sin(u * math.pi * 20.0) * math.sin(v * math.pi * 16.0)
        z = 0.012 + fold + weave + side * 0.001
        return (x, y, z)

    sheet("pano", 28, 20, cloth, pano, 0.0016, True)

    def fold(u, v, side):
        x = -0.006 + (u - 0.5) * 0.05
        y = 0.004 + (v - 0.5) * 0.03
        z = 0.02 + 0.005 * math.sin(u * math.pi) + side * 0.0008
        return (x, y, z)

    sheet("dobra", 16, 12, fold, pano, 0.0012, True)

    def fold2(u, v, side):
        x = 0.008 + (u - 0.5) * 0.036
        y = -0.002 + (v - 0.5) * 0.024
        z = 0.026 + 0.003 * math.sin(u * math.pi) + side * 0.0007
        return (x, y, z)

    sheet("dobra2", 12, 10, fold2, pano, 0.0011, True)
    for i in range(10):
        u = 0.08 + i * 0.09
        pts = [cloth(u, v / 8, 1) for v in range(9)]
        tube(f"urdume{i}", pts, [0.00034] * 9, trama, 4, None, 1, True)
    for j in range(7):
        v = 0.12 + j * 0.12
        pts = [cloth(u / 10, v, 1) for u in range(11)]
        tube(f"trama{j}", pts, [0.0003] * 11, trama, 4, None, 1, True)
    tube("listra", [cloth(0.16, 0.5, 1), cloth(0.5, 0.52, 1), cloth(0.84, 0.48, 1)],
         [0.0012, 0.0013, 0.0011], faixa, 5, None, 2, True)
    for i in range(8):
        strand(f"franja{i}", (-0.028 + i * 0.008, -0.024, 0.012), (0.02, -0.9, -0.12), 0.012, 0.00036, fio, 0.4, 4)
    tube("bainha", [(-0.03, 0.02, 0.014), (0.0, 0.022, 0.016), (0.028, 0.018, 0.014)],
         [0.00048, 0.00048, 0.0004], costura, 5, None, 2, True)
    turn(0.18, 0.42)


def make_pena():
    vane = mat("pen_v", (0.28, 0.5, 0.68), 0.02, 0.34, coat=0.16, bump=0.2, bump_scale=32, sss=0.05)
    raque = mat("pen_r", (0.72, 0.66, 0.5), 0.0, 0.28, coat=0.18)
    cano = mat("pen_c", (0.48, 0.38, 0.24), 0.0, 0.42)
    feather("pena", vane, raque, cano, 0.15, 0.038, 0.01, False, serration=0.028)
    # A largura da pena corre em Y; o pitch vira a face para a câmera do ícone.
    turn(0.42, 1.18, 0.18)


def make_seiva():
    casca = mat("sei_c", (0.22, 0.12, 0.055), 0.0, 0.72, bump=0.7, bump_scale=7)
    seiva = mat("sei_s", (0.72, 0.42, 0.08), 0.0, 0.06, trans=0.28, coat=0.7, emit=0.06)
    folha = mat("sei_f", (0.16, 0.38, 0.1), 0.0, 0.34, sss=0.16, bump=0.16, bump_scale=16)
    cerne = mat("sei_n", (0.5, 0.34, 0.18), 0.0, 0.46, bump=0.18, bump_scale=14)
    nervura = mat("sei_v", (0.28, 0.42, 0.12), 0.0, 0.32)

    def bark(ang, t):
        ridge = 0.12 * math.sin(ang * 5.0 + t * 8.0)
        return math.cos(ang) * (1.0 + ridge), math.sin(ang) * (0.86 + ridge * 0.4)

    def branch(t):
        x = -0.046 + t * 0.09
        y = 0.006 * math.sin(t * math.pi * 1.2)
        z = 0.016 + 0.004 * math.sin(t * math.pi)
        rad = 0.0084 * (0.78 + 0.22 * math.sin(t * math.pi))
        if t > 0.9:
            rad *= 0.82
        return (x, y, z), rad

    pts, rads = curve(22, branch)
    wood = tube("galho", pts, rads, casca, 14, bark, 3, True)
    roughen(wood, 0.0007, 10.0, 1.3)
    pits(wood, 0.00045, 14.0, 0.7)
    cut, cr = branch(1.0)
    ball("corte", (cut[0] + 0.001, cut[1], cut[2]), (0.0024, cr * 0.78, cr * 0.78), cerne, 12)
    wound, wr = branch(0.46)
    ball("ferida", (wound[0], wound[1] - wr * 0.2, wound[2] + wr * 0.55), (0.0044, 0.0032, 0.0022), cerne, 10)
    ball("gota", (wound[0] + 0.001, wound[1] - 0.006, wound[2] + 0.01), (0.0064, 0.0052, 0.0056), seiva, 14)
    tube("fio", [
        (wound[0] + 0.001, wound[1] - 0.007, wound[2] + 0.006),
        (wound[0] + 0.002, wound[1] - 0.009, 0.01),
        (wound[0] + 0.001, wound[1] - 0.008, 0.004),
    ], [0.0016, 0.0011, 0.00035], seiva, 8, None, 2, True)
    ball("pingo", (wound[0] + 0.001, wound[1] - 0.008, 0.0024), (0.0024, 0.0021, 0.0028), seiva, 10)
    leaf_obj = leaf("folha", 0.046, 0.011, folha, 0.003)
    leaf_obj.location = (-0.008, 0.012, 0.024)
    leaf_obj.rotation_euler = (0.95, 0.08, 0.55)
    apply_xf(leaf_obj)
    tube("nervura", [(-0.018, 0.01, 0.028), (-0.006, 0.016, 0.032), (0.008, 0.018, 0.03)],
         [0.0007, 0.00042, 0.00014], nervura, 5, None, 1, True)
    turn(0.3, 0.14)


def make_gel():
    # Gota alta de slime: corpo em pera, núcleo, bolhas e um fio que escorre.
    gel = mat("gel_g", (0.1, 0.62, 0.3), 0.0, 0.04, trans=0.42, coat=0.86, alpha=0.72, emit=0.05)
    nucleo = mat("gel_n", (0.04, 0.28, 0.12), 0.0, 0.14, emit=0.18, alpha=0.8, trans=0.2)
    bolha = mat("gel_b", (0.82, 0.98, 0.86), 0.0, 0.03, coat=0.64, alpha=0.62, trans=0.28)
    gota = lathe("gota", [
        (0.0004, 0.0), (0.011, 0.004), (0.017, 0.012), (0.0185, 0.022),
        (0.015, 0.034), (0.01, 0.044), (0.005, 0.052), (0.002, 0.058), (0.0003, 0.062),
    ], gel, 28, 0.025, 1.3)
    gota.location = (0.0, 0.0, 0.003)
    apply_xf(gota)
    blob("poca", (0.001, -0.001, 0.003), (0.02, 0.016, 0.0032), gel, [
        (0.36, 0.08, 0.04, 0.2, 0.28),
        (-0.28, -0.14, 0.03, 0.16, 0.24),
    ], 1.1, 18)
    ball("nucleo", (-0.001, -0.002, 0.024), (0.0072, 0.0064, 0.009), nucleo, 14)
    for i, loc in enumerate((
        (0.007, -0.004, 0.03), (-0.007, 0.004, 0.028), (0.002, 0.007, 0.034),
        (0.008, 0.003, 0.02), (-0.008, -0.005, 0.018),
    )):
        ball(f"bolha{i}", loc, (0.0028 - i * 0.00015, 0.0024, 0.0026), bolha, 10)
    tube("escorre", [(0.014, -0.01, 0.012), (0.018, -0.014, 0.006), (0.016, -0.012, 0.002)],
         [0.0022, 0.0014, 0.00035], gel, 8, None, 2, True)
    ball("pingo", (0.016, -0.012, 0.0012), (0.0022, 0.0019, 0.0016), gel, 10)
    turn(0.26, 0.1)


def make_veneno():
    # Bolsa de veneno: um saco em pera, gargalo estreito e gota pendurada.
    bolsa = mat("ven_b", (0.42, 0.58, 0.08), 0.0, 0.14, trans=0.16, coat=0.56, sss=0.22, alpha=0.92)
    duto = mat("ven_d", (0.22, 0.3, 0.06), 0.0, 0.28, sss=0.1)
    gota = mat("ven_g", (0.72, 0.9, 0.14), 0.0, 0.05, trans=0.28, coat=0.7, emit=0.1)
    vaso = mat("ven_v", (0.12, 0.2, 0.04), 0.0, 0.32)
    sac = lathe("bolsa", [
        (0.0004, 0.0), (0.008, 0.004), (0.013, 0.014), (0.014, 0.026),
        (0.011, 0.036), (0.006, 0.044), (0.0034, 0.05), (0.0026, 0.056), (0.0003, 0.058),
    ], bolsa, 22, 0.04, 1.2)
    sac.location = (0.0, 0.0, 0.012)
    apply_xf(sac)
    ball("tampa", (0.0, 0.0, 0.068), (0.0042, 0.0038, 0.003), duto, 10)
    tube("duto", [(0.0, -0.001, 0.014), (0.001, -0.003, 0.006), (0.0, -0.002, 0.0)],
         [0.0026, 0.0016, 0.0007], duto, 10, None, 2, True)
    ball("gota", (0.0, -0.002, -0.006), (0.0036, 0.0032, 0.0048), gota, 12)
    tube("fio", [(0.0, -0.002, 0.0), (0.0, -0.002, -0.002)], [0.001, 0.00055], gota, 6, None, 1, True)
    for i, pts in enumerate((
        [(-0.008, -0.01, 0.04), (0.0, -0.013, 0.034), (0.008, -0.01, 0.028)],
        [(-0.007, 0.008, 0.038), (0.0, 0.011, 0.03), (0.007, 0.008, 0.024)],
        [(-0.006, -0.009, 0.026), (0.002, -0.012, 0.02), (0.006, -0.008, 0.016)],
    )):
        tube(f"vaso{i}", pts, [0.0008, 0.0005, 0.00016], vaso, 5, None, 2, True)
    turn(0.22, 0.08)


def make_espectro():
    # Vulto espectral: cabeça, peito, olhos acesos e cauda de névoa, sem pernas.
    nevoa = mat("esp_n", (0.58, 0.42, 0.92), 0.0, 0.08, trans=0.55, emit=0.38, alpha=0.52)
    veu = mat("esp_v", (0.76, 0.62, 1.0), 0.0, 0.05, emit=0.28, alpha=0.34, trans=0.62)
    olho = mat("esp_o", (0.95, 0.92, 1.0), 0.0, 0.03, emit=1.8, alpha=0.9)
    nucleo = mat("esp_c", (0.86, 0.74, 1.0), 0.0, 0.04, emit=0.9, alpha=0.7, trans=0.18)
    ball("cabeca", (0.0, -0.001, 0.05), (0.013, 0.011, 0.013), nevoa, 16)
    ball("peito", (0.0, 0.0, 0.034), (0.016, 0.012, 0.014), nevoa, 16)
    ball("nucleo", (0.0, -0.003, 0.036), (0.006, 0.005, 0.007), nucleo, 12)
    ball("olho_e", (-0.0046, -0.009, 0.052), (0.0022, 0.0014, 0.0024), olho, 8)
    ball("olho_d", (0.0048, -0.009, 0.0516), (0.0021, 0.0013, 0.0023), olho, 8)

    def mist(t):
        x = 0.004 * math.sin(t * math.pi * 1.4)
        y = 0.003 * math.cos(t * math.pi)
        z = 0.028 - t * 0.024
        rad = 0.012 * (1.0 - 0.78 * t) + 0.0012
        return (x, y, z), rad

    pts, rads = curve(16, mist)
    tube("cauda", pts, rads, veu, 12, None, 2, True)

    def veil(seed, yaw, drop, lean):
        c, s = math.cos(yaw), math.sin(yaw)

        def path(t):
            curl = 0.01 * math.sin(t * math.pi * 1.6 + seed)
            return (
                c * lean * t + s * curl,
                s * lean * t * 0.7 - c * curl * 0.5,
                0.03 - t * drop + 0.006 * math.sin(t * math.pi),
            )

        return path

    for i, (yaw, drop, lean, width, twist) in enumerate((
        (0.4, 0.028, 0.016, 0.008, 0.3),
        (1.8, 0.024, 0.014, 0.007, 1.1),
        (3.3, 0.03, 0.015, 0.0075, 2.0),
        (4.8, 0.022, 0.013, 0.0065, 2.8),
    )):
        vapor_ribbon(f"veu{i}", veil(i * 0.5, yaw, drop, lean), width, veu if i % 2 else nevoa, twist)
    turn(0.18, 0.08)


def make_brasa():
    carvao = mat("bra_c", (0.028, 0.022, 0.02), 0.0, 0.88, bump=0.55, bump_scale=14)
    cinza = mat("bra_z", (0.08, 0.06, 0.05), 0.0, 0.8, bump=0.4, bump_scale=16)
    fenda = mat("bra_f", (1.0, 0.28, 0.04), 0.0, 0.22, emit=2.6)
    chama = mat("bra_h", (1.0, 0.38, 0.05), 0.0, 0.14, emit=1.2, alpha=0.8)
    nucleo = mat("bra_n", (1.0, 0.78, 0.28), 0.0, 0.1, emit=2.2)
    charcoal_chunk("carvao", (0.0, 0.0, 0.016), (0.022, 0.017, 0.013), carvao, 2.4)
    charcoal_chunk("lasca", (0.014, -0.008, 0.011), (0.01, 0.008, 0.007), cinza, 3.6)
    charcoal_chunk("lasca_b", (-0.015, 0.007, 0.01), (0.009, 0.007, 0.006), carvao, 4.2)
    charcoal_chunk("lasca_c", (0.004, 0.012, 0.012), (0.008, 0.006, 0.005), cinza, 5.1)
    for i, pts in enumerate((
        [(-0.012, -0.008, 0.02), (0.0, -0.01, 0.026), (0.012, -0.006, 0.02)],
        [(-0.008, 0.006, 0.022), (0.006, 0.008, 0.027), (0.012, 0.002, 0.02)],
        [(0.0, -0.002, 0.028), (0.002, 0.0, 0.018)],
        [(-0.01, 0.0, 0.016), (0.008, -0.004, 0.018)],
        [(-0.006, -0.008, 0.023), (0.004, -0.01, 0.016), (0.01, -0.006, 0.014)],
        [(0.01, 0.004, 0.018), (0.016, -0.002, 0.014)],
    )):
        tube(f"fenda{i}", pts, [0.00105, 0.00125, 0.00055][: len(pts)], fenda, 5, None, 2, True)
    flame_tongue("chama_a", (0.0, 0.0, 0.026), 0.026, 0.006, 0.005, chama, 0.2)
    flame_tongue("chama_b", (0.004, -0.002, 0.024), 0.016, 0.0036, -0.003, nucleo, 1.1)
    flame_tongue("chama_c", (-0.004, 0.002, 0.024), 0.013, 0.003, 0.002, chama, 2.0)
    turn(0.28, 0.08)


def make_luz():
    # Orvalho de luz: gotas grandes e brilhantes sobre uma folha inclinada para a câmera.
    orvalho = mat("luz_o", (1.0, 0.78, 0.16), 0.0, 0.03, trans=0.42, coat=0.94, emit=0.7, alpha=0.78)
    nucleo = mat("luz_n", (1.0, 0.94, 0.48), 0.0, 0.02, emit=1.05, coat=0.22, alpha=0.74, trans=0.18)
    brilho = mat("luz_b", (1.0, 0.99, 0.92), 0.0, 0.02, emit=0.55)
    haste = mat("luz_h", (0.16, 0.28, 0.07), 0.0, 0.38, sss=0.1)
    folha_m = mat("luz_f", (0.12, 0.36, 0.1), 0.0, 0.3, sss=0.18, bump=0.14, bump_scale=18)
    nervura = mat("luz_v", (0.22, 0.42, 0.12), 0.0, 0.28)
    tube("talo", [(0.0, 0.002, 0.002), (0.001, 0.0, 0.012), (-0.001, 0.001, 0.02)],
         [0.0014, 0.0011, 0.0007], haste, 7, None, 2, True)
    leaf_obj = leaf("folha", 0.056, 0.013, folha_m, 0.0035)
    leaf_obj.location = (0.0, 0.0, 0.014)
    leaf_obj.rotation_euler = (1.05, 0.06, 0.28)
    apply_xf(leaf_obj)
    tube("nervura", [(-0.012, -0.004, 0.022), (0.0, -0.01, 0.03), (0.012, -0.014, 0.034)],
         [0.00055, 0.00038, 0.00014], nervura, 5, None, 1, True)
    drops = (
        ((-0.001, -0.007, 0.033), 0.0056),
        ((0.01, -0.011, 0.03), 0.0038),
        ((-0.01, -0.005, 0.029), 0.0032),
        ((0.005, -0.015, 0.027), 0.0026),
        ((-0.005, -0.013, 0.026), 0.0022),
    )
    for i, (loc, rad) in enumerate(drops):
        ball(f"gota{i}", loc, (rad, rad * 0.9, rad * 1.08), orvalho, 16)
        ball(f"nucleo{i}", (loc[0], loc[1] - rad * 0.12, loc[2] + rad * 0.04), (rad * 0.36, rad * 0.28, rad * 0.34), nucleo, 8)
        ball(f"brilho{i}", (loc[0] - rad * 0.3, loc[1] - rad * 0.42, loc[2] + rad * 0.3),
             (rad * 0.16, rad * 0.1, rad * 0.14), brilho, 8)
    turn(0.18, 0.08)


def make_raio():
    faisca = mat("rai_f", (0.18, 0.5, 1.0), 0.02, 0.05, emit=1.15, coat=0.55)
    nucleo = mat("rai_n", (0.86, 0.94, 1.0), 0.0, 0.03, emit=1.6)
    halo = mat("rai_h", (0.28, 0.62, 1.0), 0.0, 0.08, emit=0.35, alpha=0.32, trans=0.22)
    vidro = mat("rai_v", (0.28, 0.56, 0.88), 0.0, 0.04, trans=0.64, coat=0.8, alpha=0.4)
    bolt = [
        (-0.004, 0.0, 0.07),
        (0.01, -0.004, 0.06),
        (-0.002, 0.002, 0.052),
        (0.014, -0.006, 0.042),
        (-0.008, 0.004, 0.034),
        (0.008, -0.006, 0.024),
        (-0.004, 0.003, 0.016),
        (0.006, -0.002, 0.008),
        (0.0, 0.001, 0.003),
    ]

    tube("raio", bolt, [0.0011, 0.0015, 0.0012, 0.0016, 0.0013, 0.0014, 0.001, 0.0007, 0.0002], faisca, 8, None, 2, True)
    tube("nucleo", bolt, [0.0004, 0.00055, 0.00045, 0.0006, 0.00048, 0.0005, 0.00036, 0.00024, 0.00008], nucleo, 6, None, 2, True)
    tube("halo", bolt, [0.0018, 0.0022, 0.0018, 0.0023, 0.0019, 0.002, 0.0014, 0.001, 0.00028], halo, 6, None, 2, True)
    tube("ramo", [(-0.008, 0.004, 0.034), (0.002, 0.012, 0.03), (0.01, 0.014, 0.022), (0.016, 0.01, 0.016)],
         [0.001, 0.0007, 0.0004, 0.0001], faisca, 6, None, 2, True)
    tube("ramo_b", [(0.008, -0.006, 0.024), (0.016, -0.012, 0.02), (0.022, -0.008, 0.014)],
         [0.0008, 0.00045, 0.00008], faisca, 6, None, 2, True)
    tube("ramo_c", [(0.01, -0.006, 0.042), (0.018, -0.012, 0.038), (0.022, -0.008, 0.032)],
         [0.0007, 0.0004, 0.00008], faisca, 6, None, 2, True)
    ball("centelha", (-0.006, 0.001, 0.07), (0.0026, 0.0022, 0.0024), nucleo, 10)
    crystal("lasca", (0.0, 0.0, 0.003), 0.01, 0.0032, vidro, (0.18, 0.1, 0.35), 0.28, 6)
    turn(0.22, 0.1)


def bark_plate(name, origin, length, width, yaw, curl, material, seed):
    c, s = math.cos(yaw), math.sin(yaw)

    def point(u, v, side):
        # Placa curva de casca, com cantos recolhidos e borda rasgada.
        su = (u - 0.5) * 2.0
        sv = (v - 0.5) * 2.0
        pinch = 0.22 * (abs(su) ** 2.4) * (0.35 + 0.65 * abs(sv))
        pinch += 0.16 * (abs(sv) ** 2.2) * (0.3 + 0.7 * abs(su))
        tear = 0.08 * noise(u * 7.0, v * 6.0, seed, seed)
        along = su * length * 0.5 * (1.0 - pinch + tear * 0.25)
        across = sv * width * 0.5 * (1.0 - pinch * 0.7 + tear * 0.2)
        ang = across / max(0.004, width * 0.5) * curl
        furrow = 0.0036 * math.sin(v * math.pi * 6.0 + seed + 0.8 * math.sin(u * 9.0)) ** 2
        crack = -0.0018 if abs(math.sin(u * math.pi * 3.4 + v * 1.6 + seed)) < 0.08 else 0.0
        x = origin[0] + c * along - s * math.sin(ang) * width * 0.42
        y = origin[1] + s * along + c * math.sin(ang) * width * 0.42
        z = origin[2] + math.cos(ang) * width * 0.28 + furrow + crack + side * 0.0026
        z += 0.0014 * noise(u * 8.0, v * 7.0, 0.3, seed)
        return (x, y, z)

    obj = sheet(name, 22, 16, point, material, 0.0038, True)
    roughen(obj, 0.0011, 8.0, seed)
    pits(obj, 0.0008, 11.0, seed + 0.4)
    return obj


def make_casca():
    casca = mat("cas_c", (0.16, 0.08, 0.035), 0.0, 0.86, bump=0.86, bump_scale=5)
    casca_b = mat("cas_b", (0.22, 0.11, 0.05), 0.0, 0.8, bump=0.72, bump_scale=6)
    cerne = mat("cas_n", (0.46, 0.26, 0.1), 0.0, 0.42, bump=0.28, bump_scale=14)
    musgo = mat("cas_m", (0.08, 0.2, 0.06), 0.0, 0.82, bump=0.4, bump_scale=16)
    liquen = mat("cas_l", (0.38, 0.42, 0.16), 0.0, 0.56)
    bark_plate("placa_a", (0.0, 0.0, 0.018), 0.074, 0.04, 0.22, 1.45, casca, 1.2)
    bark_plate("placa_b", (0.014, 0.012, 0.026), 0.05, 0.028, -0.5, 1.25, casca_b, 2.4)
    bark_plate("placa_c", (-0.018, -0.01, 0.024), 0.044, 0.026, 0.78, 1.15, casca, 3.1)
    bark_plate("placa_d", (0.004, -0.014, 0.03), 0.036, 0.02, -0.2, 1.05, casca_b, 4.0)

    def inner(u, v, side):
        ang = (v - 0.5) * 1.8
        x = -0.004 + (u - 0.5) * 0.038
        y = math.sin(ang) * 0.014
        z = 0.016 + math.cos(ang) * 0.012 + side * 0.0012
        return (x, y, z)

    sheet("cerne", 14, 12, inner, cerne, 0.0018, True)
    for i, loc in enumerate(((-0.014, 0.006, 0.036), (-0.008, 0.01, 0.034), (-0.018, 0.002, 0.033), (0.01, 0.008, 0.035))):
        blob(f"musgo{i}", loc, (0.005 + 0.001 * i, 0.004, 0.0024), musgo, [
            (0.3, 0.2, 0.2, 0.22, 0.32),
            (-0.2, -0.15, 0.1, 0.16, 0.26),
        ], 0.6 + i, 10)
    ball("liquen", (0.018, -0.006, 0.032), (0.0044, 0.0036, 0.0018), liquen, 10)
    ball("liquen_b", (-0.02, -0.012, 0.028), (0.0034, 0.0028, 0.0015), liquen, 8)
    turn(0.42, 0.22)


def make_quitina():
    casco = mat("qui_c", (0.1, 0.42, 0.34), 0.16, 0.18, coat=0.62, bump=0.14, bump_scale=22)
    sutura = mat("qui_s", (0.05, 0.16, 0.14), 0.08, 0.3, coat=0.28)
    bordo = mat("qui_b", (0.28, 0.58, 0.46), 0.2, 0.14, coat=0.66)
    furo = mat("qui_f", (0.04, 0.1, 0.08), 0.04, 0.44)
    crista = mat("qui_r", (0.16, 0.5, 0.4), 0.18, 0.16, coat=0.5)

    def elytron(u, v, side):
        x = (u - 0.42) * 0.09
        width = 0.026 * math.sin(max(0.04, u) * math.pi) ** 0.42
        if u < 0.14:
            width *= 0.42 + 0.58 * (u / 0.14)
        if u > 0.86:
            width *= 0.55 + 0.45 * ((1.0 - u) / 0.14)
        y = (v - 0.5) * 2.0 * width
        dome = 0.016 * math.sin(u * math.pi) ** 0.8 * math.sin(v * math.pi)
        ridge = 0.0022 * math.sin(v * math.pi * 7.0) ** 2 * math.sin(u * math.pi)
        z = 0.012 + dome + ridge + side * 0.0016
        return (x, y, z)

    sheet("elitro", 32, 22, elytron, casco, 0.0024, True)
    tube("sutura", [(-0.03, 0.0, 0.02), (-0.004, 0.0, 0.028), (0.03, 0.0, 0.018)],
         [0.0011, 0.0014, 0.0007], sutura, 6, None, 2, True)
    for i, yoff in enumerate((-0.012, -0.006, 0.006, 0.012)):
        tube(
            f"crista{i}",
            [(-0.024, yoff * 0.7, 0.02), (0.0, yoff, 0.028), (0.026, yoff * 0.65, 0.018)],
            [0.0007, 0.0009, 0.0004], crista, 5, None, 2, True,
        )
    for row in range(4):
        for col in range(6):
            u = 0.18 + col * 0.12
            v = 0.22 + row * 0.18
            x = (u - 0.42) * 0.086
            width = 0.024 * math.sin(max(0.04, u) * math.pi) ** 0.46
            y = (v - 0.5) * 2.0 * width * 0.72
            z = 0.014 + 0.015 * math.sin(u * math.pi) ** 0.8 * math.sin(v * math.pi)
            ball(f"ponto{row}_{col}", (x, y, z + 0.0012), (0.00145, 0.00145, 0.0007), furo, 6)
    tube("bordo", [(-0.028, -0.02, 0.014), (0.004, -0.026, 0.016), (0.032, -0.012, 0.013)],
         [0.0011, 0.0013, 0.0006], bordo, 6, None, 2, True)
    tube("bordo_b", [(-0.026, 0.018, 0.014), (0.006, 0.024, 0.016), (0.03, 0.012, 0.013)],
         [0.001, 0.0012, 0.00055], bordo, 6, None, 2, True)
    turn(0.18, 0.52)


def make_escama():
    pele = mat("esc_p", (0.28, 0.06, 0.05), 0.0, 0.5, sss=0.08, bump=0.16, bump_scale=14)
    escama = mat("esc_e", (0.62, 0.1, 0.07), 0.14, 0.2, coat=0.5, bump=0.12, bump_scale=22)
    quilha = mat("esc_q", (0.78, 0.18, 0.08), 0.16, 0.16, coat=0.44)
    hide("pele", 0.074, 0.052, 0.0032, pele, 2.6, None, 0)
    rows, cols = 6, 7
    for r in range(rows):
        for c in range(cols):
            x = -0.03 + c * 0.01 + (0.005 if r % 2 else 0.0)
            y = -0.022 + r * 0.0086
            yaw = 0.12 * math.sin(r + c * 0.7)
            scale_plate(
                f"esc{r}_{c}", (x, y, 0.015 + r * 0.0006), yaw, 0.016, 0.011,
                escama if (r + c) % 3 else quilha,
            )
    turn(0.12, 0.5)


def make_malha():
    aco = mat("mal_a", (0.55, 0.58, 0.62), 0.94, 0.2, coat=0.2)
    couro = mat("mal_c", (0.26, 0.16, 0.09), 0.0, 0.56, bump=0.18, bump_scale=12)
    rebite = mat("mal_r", (0.46, 0.48, 0.5), 0.88, 0.26)
    hide("forro", 0.066, 0.048, 0.0026, couro, 0.9, None, 0)
    rows, cols = 7, 8
    major, minor = 0.004, 0.00078
    for r in range(rows):
        for c in range(cols):
            x = -0.024 + c * 0.0064 + (0.0032 if r % 2 else 0.0)
            y = -0.018 + r * 0.0052
            if r % 2 == 0:
                torus(f"elo{r}_{c}", (x, y, 0.017), major, minor, aco, (math.pi / 2, 0.0, 0.08 * rnd(r * 7 + c, 1.0)), 14, 7)
            else:
                torus(f"elo{r}_{c}", (x, y, 0.017), major, minor, aco, (math.pi / 2, math.pi / 2, 0.05), 14, 7)
    torus("solto", (0.03, -0.014, 0.015), major, minor, aco, (0.7, 0.35, 0.25), 14, 7)
    ball("rebite", (-0.028, 0.02, 0.016), (0.0017, 0.0017, 0.0011), rebite, 8)
    turn(0.08, 0.52)


def make_cristal():
    gelo = mat("cri_g", (0.32, 0.74, 0.84), 0.0, 0.05, trans=0.48, coat=0.68, emit=0.04)
    claro = mat("cri_c", (0.62, 0.88, 0.94), 0.0, 0.04, trans=0.38, coat=0.72, emit=0.05)
    rocha = mat("cri_r", (0.28, 0.26, 0.24), 0.0, 0.7, bump=0.42, bump_scale=10)
    charcoal_chunk("matriz", (0.0, 0.0, 0.01), (0.02, 0.016, 0.01), rocha, 1.5)
    charcoal_chunk("lasca", (0.013, -0.007, 0.008), (0.009, 0.007, 0.006), rocha, 2.4)
    charcoal_chunk("lasca_b", (-0.012, 0.006, 0.008), (0.008, 0.0065, 0.005), rocha, 3.1)
    specs = (
        ("a", (0.0, 0.0, 0.014), 0.054, 0.0076, (0.04, 0.02, 0.1), gelo, 6),
        ("b", (0.012, 0.004, 0.013), 0.034, 0.0052, (0.18, -0.12, 0.7), claro, 6),
        ("c", (-0.011, 0.003, 0.013), 0.03, 0.0048, (-0.2, 0.16, -0.5), gelo, 6),
        ("d", (0.004, -0.01, 0.013), 0.024, 0.0038, (0.3, 0.2, 1.1), claro, 5),
        ("e", (-0.004, -0.008, 0.013), 0.018, 0.0032, (-0.25, -0.1, 0.3), gelo, 6),
    )
    for name, loc, height, radius, rot, material, sides in specs:
        crystal("cristal" + name, loc, height, radius, material, rot, 0.28, sides)
    turn(0.26, 0.04)


def make_galhardo():
    chifre_m = mat("gal_c", (0.46, 0.32, 0.16), 0.0, 0.4, bump=0.4, bump_scale=12, coat=0.08)
    burr = mat("gal_b", (0.34, 0.22, 0.12), 0.0, 0.56, bump=0.36, bump_scale=11)
    corte = mat("gal_k", (0.28, 0.18, 0.1), 0.0, 0.62, bump=0.2, bump_scale=14)
    veludo = mat("gal_v", (0.3, 0.18, 0.1), 0.0, 0.74, bump=0.22, bump_scale=18)
    origin, length, radius, bend, yaw = (-0.012, 0.0, 0.012), 0.096, 0.0082, 0.022, 0.18
    _trunk, path = horn("tronco", origin, length, radius, bend, yaw, chifre_m, rings=False)
    root, r0 = path(0.0)
    neck, _r = path(0.12)
    axis = (Vector(neck) - Vector(root)).normalized()
    # Pedículo cortado: cilindro ósseo curto, com a face do corte à mostra.
    heel = Vector(root) - axis * (r0 * 0.28)
    ball("corte", (heel.x, heel.y, heel.z), (r0 * 0.7, r0 * 0.58, r0 * 0.34), corte, 12)
    # Coroa óssea irregular, sem cabo de madeira.
    side = axis.cross(Vector((0.0, 0.0, 1.0)))
    if side.length < 1e-4:
        side = Vector((0.0, 1.0, 0.0))
    side.normalize()
    up = axis.cross(side).normalized()
    for i in range(9):
        ang = i / 9 * math.tau + 0.2
        reach = r0 * (0.78 + 0.1 * math.sin(i * 1.7))
        offset = side * math.cos(ang) * reach + up * math.sin(ang) * reach * 0.88
        along = axis * (r0 * 0.08 * math.sin(i * 0.9))
        ball(
            f"burr{i}",
            (root[0] + offset.x + along.x, root[1] + offset.y + along.y, root[2] + offset.z + along.z),
            (r0 * 0.38, r0 * 0.32, r0 * 0.28),
            burr, 8,
        )
    tines = (
        (0.26, 0.044, 0.0042, 0.012, 1.15),
        (0.44, 0.036, 0.0035, 0.009, -0.62),
        (0.6, 0.03, 0.0029, 0.008, 1.42),
        (0.76, 0.024, 0.0024, 0.006, -0.28),
        (0.16, 0.026, 0.0028, 0.007, 2.35),
    )
    for i, (t, reach, rad, curve_b, tine_yaw) in enumerate(tines):
        p, r = path(t)
        horn(f"galho{i}", (p[0], p[1], p[2] + r * 0.12), reach, rad, curve_b, yaw + tine_yaw, chifre_m, rings=False)
    ball("veludo", (neck[0], neck[1], neck[2] + 0.0016), (0.0036, 0.003, 0.0026), veludo, 10)
    turn(0.28, 0.2)


def make_avo():
    jade = mat("avo_j", (0.2, 0.46, 0.28), 0.0, 0.3, coat=0.3, sss=0.12, bump=0.12, bump_scale=14)
    nervura = mat("avo_n", (0.14, 0.34, 0.2), 0.0, 0.36)
    petala = mat("avo_p", (0.86, 0.9, 0.78), 0.0, 0.26, sss=0.18, coat=0.24)
    petala_b = mat("avo_q", (0.74, 0.84, 0.62), 0.0, 0.28, sss=0.14, coat=0.2)
    miolo = mat("avo_m", (0.86, 0.7, 0.18), 0.0, 0.3, emit=0.06)
    agua = mat("avo_a", (0.62, 0.82, 0.88), 0.0, 0.04, trans=0.55, coat=0.82, alpha=0.38)

    def pad(u, v, side):
        ang = u * math.tau
        rad = v * 0.038
        notch = 0.008 if abs(((ang + 0.2) % math.tau) - 0.15) < 0.14 and v > 0.66 else 0.0
        rim = 0.0036 * v ** 3
        x = math.cos(ang) * (rad - notch)
        y = math.sin(ang) * (rad - notch)
        z = 0.01 + rim + 0.0012 * math.sin(ang * 8.0) * v + side * 0.0009
        return (x, y, z)

    sheet("folha", 36, 14, pad, jade, 0.0013, True)
    for i in range(10):
        ang = i / 10 * math.tau
        tube(
            f"nerv{i}",
            [(0.0, 0.0, 0.012), (math.cos(ang) * 0.018, math.sin(ang) * 0.018, 0.013),
             (math.cos(ang) * 0.034, math.sin(ang) * 0.034, 0.014)],
            [0.0008, 0.00055, 0.00022], nervura, 5, None, 2, True,
        )
    for i in range(10):
        ang = i / 10 * math.tau + 0.05
        petal = ball(
            f"pet{i}",
            (math.cos(ang) * 0.016, math.sin(ang) * 0.016, 0.016),
            (0.013, 0.0044, 0.0016),
            petala, 12,
        )
        petal.rotation_euler = (0.42, 0.0, ang)
        apply_xf(petal)
    for i in range(7):
        ang = i / 7 * math.tau + 0.38
        petal = ball(
            f"petb{i}",
            (math.cos(ang) * 0.0085, math.sin(ang) * 0.0085, 0.019),
            (0.0086, 0.0032, 0.0014),
            petala_b, 12,
        )
        petal.rotation_euler = (0.28, 0.0, ang)
        apply_xf(petal)
    ball("miolo", (0.0, 0.0, 0.023), (0.0054, 0.0054, 0.0034), miolo, 12)
    for i in range(8):
        ang = i / 8 * math.tau
        strand(f"estame{i}", (math.cos(ang) * 0.002, math.sin(ang) * 0.002, 0.022),
               (math.cos(ang) * 0.4, math.sin(ang) * 0.4, 1.0), 0.006, 0.00028, miolo, 0.2, 4)
    for i in range(6):
        ball(f"gota{i}", (math.cos(i * 1.3) * 0.018, math.sin(i * 1.7) * 0.016, 0.016),
             (0.0021, 0.0018, 0.0016), agua, 8)
    turn(0.08, 0.88)


def make_mask():
    barro = mat("mas_b", (0.62, 0.28, 0.14), 0.0, 0.48, bump=0.22, bump_scale=14, sss=0.06)
    sombra = mat("mas_s", (0.12, 0.06, 0.04), 0.0, 0.58)
    tinta = mat("mas_t", (0.32, 0.1, 0.06), 0.0, 0.38)
    crack = mat("mas_c", (0.22, 0.1, 0.06), 0.0, 0.62)
    corda = mat("mas_k", (0.28, 0.16, 0.08), 0.0, 0.62, bump=0.18, bump_scale=16)

    def plate(u, v, side):
        # Disco oval: cada vértice fica dentro da máscara, sem borda serrilhada.
        ang = u * math.tau
        rad = v ** 0.92
        x = math.cos(ang) * 0.026 * rad
        z = 0.032 + math.sin(ang) * 0.03 * rad
        nose = math.exp(-((x / 0.006) ** 2 + ((z - 0.03) / 0.012) ** 2))
        brow = math.exp(-(((abs(x) - 0.01) / 0.008) ** 2 + ((z - 0.044) / 0.004) ** 2))
        socket = 0.0
        for sx in (-0.011, 0.0115):
            socket += math.exp(-(((x - sx) / 0.005) ** 2 + ((z - 0.037) / 0.004) ** 2))
        lip = math.exp(-((x / 0.01) ** 2 + ((z - 0.016) / 0.003) ** 2))
        dome = 0.008 * (1.0 - rad * rad)
        y = -0.004 - dome - 0.012 * nose - 0.004 * brow + 0.007 * socket - 0.0035 * lip + side * 0.0016
        return (x, y, z)

    obj = sheet("mascara", 48, 18, plate, barro, 0.0032, True)
    roughen(obj, 0.0003, 16.0, 0.7)
    ball("orbita_e", (-0.011, -0.012, 0.037), (0.0042, 0.0022, 0.0032), sombra, 12)
    ball("orbita_d", (0.0115, -0.012, 0.0366), (0.004, 0.0021, 0.003), sombra, 12)
    tube("nariz", [(0.0, -0.012, 0.034), (0.0, -0.016, 0.028), (0.0, -0.014, 0.022)],
         [0.0022, 0.0028, 0.0016], barro, 8, None, 2, True)
    tube("boca", [(-0.008, -0.012, 0.016), (0.0, -0.014, 0.0145), (0.008, -0.012, 0.0162)],
         [0.0009, 0.0011, 0.0008], sombra, 6, None, 2, True)
    tube("fenda", [(-0.006, -0.01, 0.05), (0.002, -0.012, 0.042), (0.008, -0.009, 0.033)],
         [0.0004, 0.0005, 0.00028], crack, 5, None, 2, True)
    ball("tinta", (-0.014, -0.009, 0.024), (0.0034, 0.0012, 0.0024), tinta, 8)
    tube("corda", [(-0.022, 0.002, 0.04), (-0.028, 0.006, 0.034), (-0.024, 0.004, 0.026)],
         [0.0007, 0.0007, 0.0005], corda, 6, None, 2, True)
    turn(0.18, 0.08)


def make_lake_tear():
    gema = mat("lag_g", (0.32, 0.7, 0.86), 0.0, 0.04, trans=0.55, coat=0.84, emit=0.05)
    nucleo = mat("lag_n", (0.7, 0.9, 0.96), 0.0, 0.03, trans=0.38, emit=0.08)
    metal = silver()

    def drop(t):
        z = 0.01 + t * 0.044
        if t < 0.52:
            rad = 0.013 * math.sin((t / 0.52) * math.pi * 0.5) ** 0.68
        else:
            rad = 0.013 * max(0.035, (1.0 - t) / 0.48) ** 0.82
        return (0.0, 0.0, z), max(rad, 0.0004)

    pts, rads = curve(22, drop)
    tube("lagrima", pts, rads, gema, 22, None, 3, True)
    ball("nucleo", (0.0, -0.002, 0.022), (0.0055, 0.0042, 0.0065), nucleo, 14)
    torus("engaste", (0.0, 0.0, 0.012), 0.011, 0.0014, metal, (0.0, 0.0, 0.0), 28, 8)
    ball("base", (0.0, 0.0, 0.008), (0.006, 0.006, 0.003), metal, 12)
    for i in range(4):
        ang = i / 4 * math.tau + 0.25
        tube(
            f"garra{i}",
            [(math.cos(ang) * 0.011, math.sin(ang) * 0.011, 0.013),
             (math.cos(ang) * 0.0085, math.sin(ang) * 0.0085, 0.022),
             (math.cos(ang) * 0.004, math.sin(ang) * 0.004, 0.028)],
            [0.0012, 0.00085, 0.00028], metal, 6, None, 2, True,
        )
    turn(0.24, 0.08)


def make_spur():
    # Espora sem sombra: cogumelos baixos de esporos em volta de um núcleo escuro.
    casca = mat("eso_c", (0.38, 0.16, 0.52), 0.0, 0.38, coat=0.16, bump=0.18, bump_scale=18, emit=0.04)
    poro = mat("eso_p", (0.06, 0.02, 0.09), 0.0, 0.4, emit=0.12)
    nucleo = mat("eso_n", (0.12, 0.04, 0.2), 0.0, 0.3, emit=0.14, coat=0.18)
    micelio = mat("eso_m", (0.18, 0.09, 0.26), 0.0, 0.52, bump=0.2, bump_scale=16)
    haste = mat("eso_s", (0.24, 0.12, 0.32), 0.0, 0.42, bump=0.14, bump_scale=14)
    ball("nucleo", (0.0, 0.0, 0.01), (0.007, 0.007, 0.006), nucleo, 14)
    ball("base", (0.0, 0.0, 0.004), (0.012, 0.011, 0.003), micelio, 12)
    for i in range(7):
        ang = i / 7 * math.tau + 0.15
        rad = 0.0062 - (i % 3) * 0.0005
        loc = (math.cos(ang) * 0.016, math.sin(ang) * 0.014, 0.0)
        tube(
            f"talo{i}",
            [(loc[0] * 0.4, loc[1] * 0.4, 0.006), (loc[0] * 0.8, loc[1] * 0.8, 0.01), (loc[0], loc[1], 0.013)],
            [0.0013, 0.0015, 0.0017], haste, 6, None, 2, True,
        )
        ball(f"chapeu{i}", (loc[0], loc[1], 0.016), (rad, rad * 0.92, rad * 0.62), casca, 12)
        ball(f"ostiole{i}", (loc[0], loc[1], 0.0192), (rad * 0.28, rad * 0.24, rad * 0.16), poro, 8)
    for i in range(12):
        ang = i / 12 * math.tau + 0.08
        reach = 0.018 + 0.01 * rnd(i, 1.3)
        tube(
            f"hifa{i}",
            [(0.0, 0.0, 0.003),
             (math.cos(ang) * reach * 0.5, math.sin(ang) * reach * 0.42, 0.0024),
             (math.cos(ang) * reach, math.sin(ang) * reach * 0.8, 0.0012)],
            [0.0009, 0.00048, 0.0001], micelio, 5, None, 2, True,
        )
    turn(0.2, 0.5)


def make_bell():
    # Sino de mármore: coroa, cintura, boca oca, badalo pendurado e trinca.
    marmore = mat("sin_m", (0.82, 0.8, 0.74), 0.02, 0.22, coat=0.28, bump=0.06, bump_scale=20)
    veio = mat("sin_v", (0.46, 0.44, 0.38), 0.02, 0.34, bump=0.04, bump_scale=16)
    dentro = mat("sin_d", (0.045, 0.04, 0.035), 0.02, 0.62, bump=0.03, bump_scale=12)
    ouro = gold()
    rachadura = mat("sin_r", (0.34, 0.32, 0.28), 0.0, 0.46)
    badalo = mat("sin_b", (0.18, 0.18, 0.2), 0.88, 0.2)

    def open_mouth(obj):
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        mouth = min(v.co.z for v in bm.verts)
        caps = [
            f for f in bm.faces
            if all(abs(v.co.z - mouth) < 0.0014 for v in f.verts) and len(f.verts) > 8
        ]
        if caps:
            bmesh.ops.delete(bm, geom=caps, context="FACES")
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.update()

    # Casca externa aberta na boca; o vão escuro fica por dentro.
    casca = lathe("sino", [
        (0.0, 0.056), (0.0052, 0.056), (0.0072, 0.051), (0.0062, 0.045),
        (0.0094, 0.038), (0.0134, 0.032), (0.0166, 0.026), (0.021, 0.02),
        (0.027, 0.013), (0.033, 0.007), (0.037, 0.002), (0.0355, -0.001),
    ], marmore, 42, 0.005, 0.4)
    open_mouth(casca)
    vao = lathe("vao", [
        (0.0, 0.05), (0.0046, 0.046), (0.008, 0.038), (0.012, 0.03),
        (0.017, 0.022), (0.023, 0.014), (0.029, 0.006), (0.032, 0.0004),
    ], dentro, 36, 0.0, 0.2)
    open_mouth(vao)
    torus("labio", (0.0, 0.0, 0.0002), 0.0354, 0.0023, ouro, (0.0, 0.0, 0.0), 42, 8)
    torus("faixa", (0.0, 0.0, 0.02), 0.0196, 0.0013, ouro, (0.0, 0.0, 0.0), 34, 7)
    torus("ombro", (0.0, 0.0, 0.034), 0.0124, 0.001, ouro, (0.0, 0.0, 0.0), 26, 6)
    torus("coroa", (0.0, 0.0, 0.055), 0.0062, 0.0015, ouro, (math.pi / 2, 0.0, 0.0), 18, 8)
    ball("badalo", (0.0, 0.0, -0.001), (0.006, 0.006, 0.0064), badalo, 14)
    tube("haste", [(0.0, 0.0, 0.042), (0.0002, 0.0, 0.006)], [0.0011, 0.00095], badalo, 8, None, 2, True)
    tube("trinca", [
        (0.004, -0.006, 0.04), (0.01, -0.014, 0.03), (0.016, -0.022, 0.018), (0.023, -0.028, 0.006),
    ], [0.0005, 0.00058, 0.00046, 0.00024], rachadura, 5, None, 2, True)
    tube("veio", [(0.002, 0.008, 0.044), (0.009, 0.015, 0.032), (0.016, 0.02, 0.018), (0.023, 0.024, 0.006)],
         [0.0004, 0.00048, 0.00034, 0.00018], veio, 5, None, 2, True)
    tube("veio_b", [(-0.003, 0.007, 0.042), (-0.011, 0.014, 0.028), (-0.018, 0.018, 0.012)],
         [0.00032, 0.00038, 0.00016], veio, 5, None, 2, True)
    # Três quartos: a boca mostra o vão e o badalo, e o perfil do sino continua legível.
    turn(0.38, -0.7, 0.04)


def make_lungs():
    basalto = mat("pul_b", (0.08, 0.06, 0.055), 0.08, 0.58, bump=0.42, bump_scale=10)
    brasa = mat("pul_f", (1.0, 0.28, 0.04), 0.0, 0.18, emit=2.2)
    traqueia = mat("pul_t", (0.22, 0.16, 0.12), 0.02, 0.44, bump=0.2, bump_scale=14)
    anel_m = mat("pul_a", (0.12, 0.09, 0.08), 0.1, 0.4, bump=0.16, bump_scale=16)
    for side, tag, scale in ((-1, "e", 1.0), (1, "d", 0.92)):
        lobe = blob(
            "lobo" + tag,
            (side * 0.015, 0.001, 0.024),
            (0.013 * scale, 0.011 * scale, 0.026 * scale),
            basalto,
            [
                (0.18, 0.08, 0.42, 0.16, 0.34),
                (-0.28, -0.12, -0.18, 0.14, 0.3),
                (0.08, 0.22, 0.12, 0.12, 0.26),
                (side * 0.2, -0.1, -0.36, 0.12, 0.24),
            ],
            1.3 + side, 24,
        )
        roughen(lobe, 0.0008, 10.0, side)
        pits(lobe, 0.00055, 14.0, side + 1.2)
        # Fissura oblíqua: o pulmão se lê pelos lobos, não por dois ovos.
        tube(
            "fissura" + tag,
            [(side * 0.006, -0.011, 0.038), (side * 0.014, -0.012, 0.03),
             (side * 0.016, -0.012, 0.02), (side * 0.01, -0.011, 0.012)],
            [0.0008, 0.0012, 0.001, 0.0004], brasa, 6, None, 2, True,
        )
        tube(
            "fenda" + tag,
            [(side * 0.008, -0.011, 0.028), (side * 0.016, -0.012, 0.024), (side * 0.018, -0.011, 0.018)],
            [0.0006, 0.0008, 0.00028], brasa, 5, None, 2, True,
        )
        tube(
            "fenda2" + tag,
            [(side * 0.01, -0.01, 0.034), (side * 0.018, -0.011, 0.028)],
            [0.0005, 0.00022], brasa, 5, None, 1, True,
        )
        ball("apice" + tag, (side * 0.012, 0.0, 0.044), (0.007 * scale, 0.006 * scale, 0.006), basalto, 12)
        ball("base" + tag, (side * 0.014, 0.0, 0.01), (0.01 * scale, 0.008 * scale, 0.006), basalto, 12)
    tube("traqueia", [(0.0, 0.0, 0.062), (0.0, 0.0, 0.05), (0.0, 0.0, 0.04)],
         [0.0038, 0.004, 0.0036], traqueia, 12, None, 2, True)
    for i in range(6):
        torus(f"anel{i}", (0.0, 0.0, 0.06 - i * 0.0036), 0.0042, 0.0007, anel_m, (0.0, 0.0, 0.0), 14, 6)
    tube("bronq_e", [(0.0, 0.0, 0.04), (-0.008, 0.001, 0.036), (-0.014, 0.0, 0.032)],
         [0.0028, 0.0022, 0.0018], traqueia, 8, None, 2, True)
    tube("bronq_d", [(0.0, 0.0, 0.04), (0.008, 0.001, 0.036), (0.013, 0.0, 0.031)],
         [0.0028, 0.0022, 0.0017], traqueia, 8, None, 2, True)
    turn(0.22, 0.04)


def make_root_crown():
    raiz = mat("cor_r", (0.2, 0.11, 0.05), 0.0, 0.76, bump=0.58, bump_scale=7)
    raiz_b = mat("cor_s", (0.26, 0.14, 0.06), 0.0, 0.7, bump=0.44, bump_scale=9)
    broto = mat("cor_b", (0.18, 0.42, 0.1), 0.0, 0.34, sss=0.16)
    musgo = mat("cor_m", (0.08, 0.2, 0.06), 0.0, 0.82)
    # Coroa de raízes: anel baixo e pontas que sobem, com brotos pequenos.
    for i in range(7):
        phase = i / 7 * math.tau

        def ring(t, phase=phase, i=i):
            ang = phase + t * math.tau * 0.55
            rad = 0.022 + 0.004 * math.sin(t * math.pi * 2.0 + i)
            z = 0.012 + 0.004 * math.sin(t * math.pi)
            rad_t = 0.0056 * (0.82 + 0.18 * math.sin(t * math.pi))
            return (math.cos(ang) * rad, math.sin(ang) * rad, z), rad_t

        pts, rads = curve(24, ring)
        body = tube(f"aro{i}", pts, rads, raiz if i % 2 == 0 else raiz_b, 12, None, 3, True)
        roughen(body, 0.0006, 10.0, i)
        rise = phase + 0.2
        tube(
            f"ponta{i}",
            [
                (math.cos(rise) * 0.02, math.sin(rise) * 0.02, 0.014),
                (math.cos(rise + 0.08) * 0.018, math.sin(rise + 0.08) * 0.018, 0.028),
                (math.cos(rise + 0.14) * 0.012, math.sin(rise + 0.14) * 0.012, 0.042),
                (math.cos(rise + 0.18) * 0.008, math.sin(rise + 0.18) * 0.008, 0.05),
            ],
            [0.0042, 0.003, 0.0016, 0.0003], raiz_b, 8, None, 2, True,
        )
        if i % 2 == 0:
            sprout = leaf(f"broto{i}", 0.012, 0.0044, broto, 0.002)
            sprout.location = (math.cos(rise + 0.14) * 0.012, math.sin(rise + 0.14) * 0.012, 0.04)
            sprout.rotation_euler = (0.85, 0.1, rise)
            apply_xf(sprout)
        tube(
            f"radicula{i}",
            [
                (math.cos(phase) * 0.02, math.sin(phase) * 0.02, 0.01),
                (math.cos(phase + 0.18) * 0.03, math.sin(phase + 0.18) * 0.03, 0.005),
                (math.cos(phase + 0.32) * 0.036, math.sin(phase + 0.32) * 0.036, 0.002),
            ],
            [0.0026, 0.0014, 0.00025], raiz, 7, None, 2, True,
        )
    blob("musgo", (0.003, -0.003, 0.014), (0.01, 0.008, 0.003), musgo, [(0.2, 0.1, 0.2, 0.22, 0.3)], 0.5, 10)
    turn(0.16, 0.22)


def make_tongue():
    carne = mat("lin_c", (0.5, 0.2, 0.18), 0.0, 0.24, sss=0.34, bump=0.18, bump_scale=16)
    papila = mat("lin_p", (0.62, 0.28, 0.22), 0.0, 0.2, sss=0.26)
    base = mat("lin_b", (0.32, 0.1, 0.1), 0.0, 0.36, sss=0.18)
    baba = mat("lin_s", (0.55, 0.78, 0.22), 0.0, 0.06, trans=0.34, coat=0.52, alpha=0.68)
    veneno = mat("lin_v", (0.42, 0.7, 0.12), 0.0, 0.08, trans=0.28, coat=0.46, emit=0.08)

    def path(t):
        x = -0.042 + t * 0.04
        y = 0.003 * math.sin(t * math.pi)
        z = 0.016 + 0.008 * math.sin(t * math.pi * 0.8)
        rad = 0.012 * (0.78 + 0.22 * math.sin(t * math.pi))
        return (x, y, z), rad

    pts, rads = curve(24, path)

    def profile(ang, _t):
        return math.cos(ang) * 1.45, math.sin(ang) * 0.42

    body = tube("lingua", pts, rads, carne, 16, profile, 3, True)
    roughen(body, 0.00034, 14.0, 0.8)
    ball("base", (-0.044, 0.0, 0.016), (0.013, 0.011, 0.007), base, 12)
    # Três pontas grossas e abertas, vistas de cima.
    forks = ((-1.0, 0.058, 0.01), (0.0, 0.07, 0.0), (1.0, 0.058, -0.01))
    for i, (side, reach, lift) in enumerate(forks):
        tube(
            f"ponta{i}",
            [(-0.004, 0.0, 0.02),
             (0.016, side * 0.014, 0.022 + lift * 0.2),
             (0.034, side * 0.028, 0.02 + lift * 0.55),
             (0.004 + reach, side * 0.04, 0.016 + lift)],
            [0.007, 0.005, 0.0028, 0.0004], carne, 10, profile, 3, True,
        )
        ball(f"gota{i}", (0.004 + reach, side * 0.04, 0.014 + lift), (0.0024, 0.002, 0.0026), veneno, 8)
        for k in range(8):
            t = 0.2 + k * 0.09
            ball(
                f"pap{i}_{k}",
                (0.004 + reach * t, side * 0.04 * t, 0.024 + lift * t),
                (0.0015, 0.0012, 0.0011), papila, 6,
            )
    for i in range(28):
        t = 0.1 + 0.8 * rnd(i, 1.2)
        p, r = path(t)
        ball(f"pap{i}", (p[0], p[1], p[2] + r * 0.42), (0.0016, 0.0013, 0.0012), papila, 6)
    tube("baba", [(0.0, -0.008, 0.012), (0.008, -0.012, 0.006), (0.006, -0.01, 0.002)],
         [0.0018, 0.0012, 0.00028], baba, 6, None, 2, True)
    turn(0.08, 0.42)


def make_desert_eye():
    # Olho da rainha: globo âmbar em engaste de ouro e quitina, sem cílios de desenho.
    esclera = mat("des_e", (0.78, 0.62, 0.32), 0.04, 0.22, coat=0.36, sss=0.08)
    iris = mat("des_i", (0.86, 0.42, 0.06), 0.08, 0.12, coat=0.52, emit=0.08)
    pupila = mat("des_p", (0.04, 0.02, 0.02), 0.0, 0.1, coat=0.3)
    cornea = mat("des_c", (0.9, 0.78, 0.42), 0.0, 0.03, trans=0.55, coat=0.88, alpha=0.3)
    quitina = mat("des_q", (0.42, 0.22, 0.08), 0.12, 0.28, coat=0.3, bump=0.2, bump_scale=16)
    metal = gold()
    brilho = mat("des_b", (1.0, 0.96, 0.82), 0.0, 0.04, emit=0.22)
    ball("esclera", (0.0, 0.0, 0.03), (0.02, 0.016, 0.018), esclera, 28)
    ball("iris", (0.0, -0.013, 0.03), (0.011, 0.0042, 0.011), iris, 22)
    ball("pupila", (0.0004, -0.0164, 0.03), (0.002, 0.0018, 0.0074), pupila, 14)
    ball("cornea", (0.0, -0.012, 0.03), (0.013, 0.006, 0.013), cornea, 18)
    ball("brilho", (-0.003, -0.016, 0.034), (0.0016, 0.0007, 0.0013), brilho, 8)
    torus("engaste", (0.0, -0.001, 0.03), 0.022, 0.0022, metal, (math.pi / 2, 0.04, 0.0), 32, 8)
    torus("aro", (0.0, 0.002, 0.03), 0.026, 0.0014, quitina, (math.pi / 2, 0.08, 0.0), 28, 7)
    for i in range(6):
        ang = -0.7 + i * 0.28
        tube(
            f"placa{i}",
            [
                (math.sin(ang) * 0.02, 0.004, 0.03 + math.cos(ang) * 0.018),
                (math.sin(ang) * 0.028, 0.006, 0.03 + math.cos(ang) * 0.026),
            ],
            [0.0022, 0.0004], quitina, 5, None, 1, True,
        )
    ball("gema", (0.0, -0.002, 0.05), (0.0034, 0.0022, 0.003), iris, 10)
    turn(0.16, 0.08)


def make_orvath():
    # Íris do eclipse: disco escuro com crescente ciano, sem a faixa do olho do deserto.
    noite = mat("orv_n", (0.03, 0.05, 0.06), 0.1, 0.22, coat=0.28)
    iris = mat("orv_i", (0.05, 0.42, 0.4), 0.04, 0.12, coat=0.46, emit=0.12)
    crescente = mat("orv_c", (0.45, 0.95, 0.88), 0.02, 0.08, emit=0.55, coat=0.5)
    metal = mat("orv_m", (0.22, 0.55, 0.52), 0.86, 0.18, coat=0.3)
    brilho = mat("orv_b", (0.9, 1.0, 0.98), 0.0, 0.04, emit=0.35)
    ball("disco", (0.0, 0.0, 0.03), (0.02, 0.008, 0.02), noite, 28)
    ball("iris", (0.0, -0.006, 0.03), (0.013, 0.004, 0.013), iris, 24)
    ball("crescente", (-0.006, -0.009, 0.034), (0.008, 0.0024, 0.01), crescente, 18)
    ball("nucleo", (0.003, -0.009, 0.028), (0.004, 0.002, 0.004), noite, 12)
    ball("brilho", (-0.008, -0.01, 0.036), (0.0016, 0.0007, 0.0014), brilho, 8)
    torus("aro", (0.0, 0.0, 0.03), 0.022, 0.0015, metal, (math.pi / 2, 0.1, 0.0), 32, 8)
    torus("halo", (0.0, 0.001, 0.03), 0.027, 0.0008, crescente, (math.pi / 2, 0.16, 0.06), 28, 6)
    for i in range(6):
        ang = i / 6 * math.tau + 0.2
        tube(
            f"raio{i}",
            [
                (math.cos(ang) * 0.022, 0.0, 0.03 + math.sin(ang) * 0.022),
                (math.cos(ang) * 0.03, 0.001, 0.03 + math.sin(ang) * 0.03),
            ],
            [0.0009, 0.00012], metal, 5, None, 1, True,
        )
    turn(0.18, 0.06)


def make_winter_tooth():
    # Dente de inverno: presa com colo, raízes e cristais nascendo do esmalte.
    esmalte = mat("inv_e", (0.86, 0.92, 0.98), 0.02, 0.08, coat=0.72, sss=0.05)
    raiz = mat("inv_r", (0.52, 0.62, 0.72), 0.0, 0.34, bump=0.18, bump_scale=14)
    gelo = mat("inv_g", (0.34, 0.74, 0.96), 0.0, 0.04, trans=0.56, coat=0.76, emit=0.1)
    geada = mat("inv_f", (0.8, 0.92, 0.98), 0.0, 0.16, bump=0.14, bump_scale=18)
    origin, length, radius, bend, yaw = (-0.032, 0.0, 0.03), 0.092, 0.0104, 0.036, 0.04
    fang("dente", origin, length, radius, bend, yaw, esmalte)
    c, s = math.cos(yaw), math.sin(yaw)

    def tooth(t):
        along = t * length
        curve_y = bend * (t ** 1.28)
        x = origin[0] + c * along - s * curve_y
        y = origin[1] + s * along + c * curve_y
        z = origin[2] + length * 0.22 * math.sin(t * math.pi) - t * length * 0.04
        rad = radius * (1.12 - 0.16 * (t / 0.18)) if t < 0.18 else radius * max(0.04, (1.0 - t) / 0.82) ** 0.62
        return (x, y, z), rad

    ball("colo", (-0.03, 0.0, 0.026), (0.0074, 0.0058, 0.0052), raiz, 12)
    tube("raiz_a", [(-0.032, 0.003, 0.024), (-0.038, 0.006, 0.014), (-0.043, 0.004, 0.006)],
         [0.0032, 0.0018, 0.0004], raiz, 10, None, 2, True)
    tube("raiz_b", [(-0.03, -0.003, 0.024), (-0.036, -0.006, 0.013), (-0.041, -0.004, 0.005)],
         [0.0028, 0.0016, 0.00035], raiz, 10, None, 2, True)
    for i, (t, side, height, rad, tilt) in enumerate((
        (0.28, -1.0, 0.016, 0.0028, 0.4),
        (0.42, -0.7, 0.013, 0.0024, -0.2),
        (0.36, 0.85, 0.012, 0.0022, 0.55),
        (0.52, -0.4, 0.01, 0.0018, 0.15),
    )):
        p, r = tooth(t)
        crystal(
            f"gelo{i}",
            (p[0], p[1] + side * r * 0.72, p[2] - r * 0.15),
            height, rad, gelo, (tilt, 0.1 * side, 0.3 * i), 0.28, 6 if i % 2 == 0 else 5,
        )
        ball(f"geada{i}", (p[0], p[1] + side * r * 0.55, p[2] + r * 0.2),
             (0.0028, 0.0014, 0.0022), geada, 8)
    turn(0.38, 0.12)


def make_black_flame():
    osso = mat("neg_o", (0.05, 0.04, 0.045), 0.0, 0.56, bump=0.3, bump_scale=12)
    chama = mat("neg_c", (0.02, 0.005, 0.04), 0.0, 0.18, emit=0.35, alpha=0.92)
    nucleo = mat("neg_n", (0.28, 0.04, 0.55), 0.0, 0.1, emit=1.6)
    borda = mat("neg_b", (0.12, 0.02, 0.22), 0.0, 0.14, emit=0.7, alpha=0.86)
    rock("base", (0.0, 0.0, 0.011), (0.016, 0.013, 0.008), osso, 3.1)
    horn("chifre", (-0.01, 0.002, 0.012), 0.026, 0.0036, 0.007, 0.4, osso, rings=False)
    flame_tongue("chama_a", (0.0, 0.0, 0.018), 0.046, 0.009, 0.006, chama, 0.4)
    flame_tongue("chama_b", (-0.003, 0.002, 0.017), 0.032, 0.0052, -0.004, nucleo, 1.3)
    flame_tongue("chama_c", (0.005, -0.002, 0.016), 0.026, 0.004, 0.003, borda, 2.1)
    turn(0.16, 0.05)


def make_dawn_plume():
    # Pluma da alvorada: a mesma silhueta de pena, dourada, com olho de pavão.
    vane = mat("plu_v", (0.94, 0.74, 0.24), 0.04, 0.28, coat=0.3, bump=0.16, bump_scale=30, emit=0.05)
    raque = mat("plu_r", (0.9, 0.74, 0.34), 0.22, 0.2, coat=0.32)
    cano = mat("plu_c", (0.66, 0.46, 0.16), 0.08, 0.28)
    olho = mat("plu_o", (0.05, 0.4, 0.55), 0.04, 0.1, coat=0.5, emit=0.14)
    iris = mat("plu_i", (0.94, 0.72, 0.18), 0.14, 0.12, coat=0.46, emit=0.1)
    pupila = mat("plu_p", (0.04, 0.03, 0.02), 0.06, 0.14, coat=0.32)
    halo = mat("plu_h", (0.98, 0.84, 0.36), 0.18, 0.14, coat=0.36, emit=0.08)
    feather("pluma", vane, raque, cano, 0.16, 0.046, 0.01, False, gold_tip=False, serration=0.024)
    # Olho de pavão assentado na face da pena, antes do giro que a mostra à câmera.
    eye = (0.028, 0.0, 0.024)
    ball("olho", eye, (0.015, 0.015, 0.0024), olho, 22)
    ball("iris", (eye[0], eye[1], eye[2] + 0.0018), (0.0084, 0.0084, 0.0016), iris, 16)
    ball("pupila", (eye[0], eye[1], eye[2] + 0.0028), (0.0036, 0.0036, 0.0012), pupila, 12)
    torus("halo", (eye[0], eye[1], eye[2] + 0.0012), 0.0162, 0.0012, halo, (0.0, 0.0, 0.0), 24, 6)
    turn(0.2, 1.12, 0.08)


def make_heart():
    carne = mat("cora_c", (0.42, 0.05, 0.04), 0.0, 0.28, sss=0.28, bump=0.14, bump_scale=14)
    arteria = mat("cora_a", (0.28, 0.04, 0.04), 0.0, 0.26, sss=0.18)
    magma = mat("cora_m", (1.0, 0.28, 0.04), 0.0, 0.18, emit=1.6)
    # Dois ventrículos e ápice, silhueta de coração.
    ball("vent_e", (-0.006, 0.0, 0.024), (0.012, 0.01, 0.013), carne, 18)
    ball("vent_d", (0.007, 0.001, 0.022), (0.011, 0.009, 0.012), carne, 18)
    ball("apice", (0.001, -0.001, 0.012), (0.008, 0.007, 0.008), carne, 14)
    ball("atrio_e", (-0.008, 0.002, 0.034), (0.007, 0.006, 0.006), carne, 14)
    ball("atrio_d", (0.008, 0.001, 0.033), (0.0065, 0.0055, 0.0055), carne, 14)
    tube("aorta", [(0.0, 0.0, 0.038), (0.002, -0.002, 0.048), (-0.003, 0.0, 0.056), (0.004, 0.002, 0.06)],
         [0.0036, 0.0032, 0.0025, 0.0016], arteria, 10, None, 3, True)
    tube("ramo", [(0.0, 0.0, 0.048), (0.009, -0.002, 0.052), (0.013, 0.0, 0.05)],
         [0.0019, 0.0014, 0.0006], arteria, 8, None, 2, True)
    tube("veia", [(-0.007, 0.002, 0.038), (-0.011, 0.004, 0.046), (-0.009, 0.002, 0.052)],
         [0.0021, 0.0015, 0.0007], arteria, 8, None, 2, True)
    tube("fenda", [(-0.007, -0.011, 0.028), (0.0, -0.013, 0.021), (0.007, -0.011, 0.016)],
         [0.00055, 0.00075, 0.00042], magma, 5, None, 2, True)
    turn(0.24, 0.06)


def star_prism(name, loc, radius, thick, material, points=6):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    top, bot = [], []
    for i in range(points * 2):
        ang = i / (points * 2) * math.tau - math.pi / 2
        rad = radius if i % 2 == 0 else radius * 0.4
        x = loc[0] + math.cos(ang) * rad
        z = loc[2] + math.sin(ang) * rad
        top.append(bm.verts.new((x, loc[1] - thick, z)))
        bot.append(bm.verts.new((x, loc[1] + thick, z)))
    bm.faces.new(top)
    bm.faces.new(list(reversed(bot)))
    for i in range(points * 2):
        j = (i + 1) % (points * 2)
        bm.faces.new((top[i], bot[i], bot[j], top[j]))
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(material)
    return obj


def make_star():
    prata = mat("est_p", (0.7, 0.72, 0.84), 0.82, 0.14, coat=0.32, emit=0.08)
    eclipse = mat("est_e", (0.03, 0.025, 0.06), 0.1, 0.16, emit=0.03)
    corona = mat("est_c", (0.52, 0.42, 0.95), 0.04, 0.1, emit=0.85, coat=0.4)
    crescente = mat("est_r", (0.78, 0.7, 1.0), 0.06, 0.08, emit=0.7, coat=0.36)
    star_prism("estrela", (0.0, 0.0, 0.03), 0.024, 0.0036, prata, 6)
    ball("eclipse", (0.003, -0.004, 0.03), (0.012, 0.0036, 0.012), eclipse, 22)
    ball("crescente", (-0.006, -0.005, 0.032), (0.0064, 0.0022, 0.0074), crescente, 14)
    torus("corona", (0.0, 0.0, 0.03), 0.016, 0.0012, corona, (math.pi / 2, 0.04, 0.0), 28, 7)
    for i in range(6):
        ang = i / 6 * math.tau - math.pi / 2
        tube(
            f"raio{i}",
            [
                (math.cos(ang) * 0.02, 0.0, 0.03 + math.sin(ang) * 0.02),
                (math.cos(ang) * 0.03, 0.001, 0.03 + math.sin(ang) * 0.03),
                (math.cos(ang) * 0.036, 0.0, 0.03 + math.sin(ang) * 0.036),
            ],
            [0.0014, 0.0007, 0.00008],
            corona if i % 2 == 0 else prata, 6, None, 2, True,
        )
    turn(0.08, 0.04)


def make_jaw():
    osso = mat("man_o", (0.18, 0.1, 0.07), 0.0, 0.42, bump=0.34, bump_scale=10, sss=0.04)
    dente = mat("man_d", (0.78, 0.68, 0.5), 0.02, 0.14, coat=0.46)
    gengiva = mat("man_g", (0.46, 0.08, 0.08), 0.0, 0.32, sss=0.24)
    chifre_m = mat("man_c", (0.05, 0.028, 0.024), 0.08, 0.28, bump=0.18, bump_scale=16)

    def mandible(t):
        # U aberto: dois ramos e o queixo, para ler como mandíbula e não como banana.
        ang = -1.05 + t * 2.1
        x = math.sin(ang) * 0.038
        y = -math.cos(ang) * 0.028 - 0.004
        z = 0.016 + 0.006 * (1.0 - math.cos(ang))
        rad = 0.0068 * (0.78 + 0.22 * math.sin(t * math.pi))
        if t < 0.08 or t > 0.92:
            rad *= 1.18
        return (x, y, z), rad

    pts, rads = curve(32, mandible)
    jaw = tube("mandibula", pts, rads, osso, 16, None, 3, True)
    roughen(jaw, 0.0005, 13.0, 0.8)
    gum_pts = [(p[0], p[1], p[2] + r * 0.62) for p, r in (mandible(i / 31) for i in range(32))]
    tube("gengiva", gum_pts, [0.0036] * len(gum_pts), gengiva, 10, None, 2, True)
    for i in range(11):
        t = 0.08 + i * 0.084
        p, r = mandible(t)
        tusk = i in (1, 9)
        h = 0.026 if tusk else (0.016 if i in (0, 10) else 0.013)
        rad = 0.0036 if tusk else 0.0022
        tube(
            f"dente{i}",
            [(p[0], p[1], p[2] + r * 0.4), (p[0] * 0.99, p[1] - 0.001, p[2] + r * 0.4 + h * 0.55), (p[0] * 0.97, p[1] - 0.002, p[2] + r * 0.4 + h)],
            [rad, rad * 0.58, 0.00024],
            dente, 8, None, 2, True,
        )
        ball(f"alveolo{i}", (p[0], p[1], p[2] + r * 0.48), (rad * 1.2, rad, rad * 0.7), gengiva, 8)
    for side, tag in ((-1, "e"), (1, "d")):
        root, _r = mandible(0.02 if side < 0 else 0.98)
        ball("condilo" + tag, (root[0], root[1] + 0.002, root[2] + 0.002), (0.0054, 0.0044, 0.0046), osso, 10)
        horn("chifre" + tag, (root[0], root[1], root[2] + 0.006), 0.034, 0.0042, 0.012, 0.9 * side, chifre_m, rings=False)
        tube(
            "ramo" + tag,
            [root, (root[0] * 0.92, root[1] + 0.01, root[2] + 0.01), (root[0] * 0.8, root[1] + 0.016, root[2] + 0.016)],
            [0.005, 0.0036, 0.0022], osso, 8, None, 2, True,
        )
    turn(0.12, 0.42)


def make_ice_prism():
    gelo = mat("pri_g", (0.42, 0.78, 0.92), 0.0, 0.04, trans=0.55, coat=0.78, emit=0.04)
    nucleo = mat("pri_n", (0.76, 0.92, 0.98), 0.0, 0.03, trans=0.34, emit=0.06)
    geada = mat("pri_f", (0.74, 0.86, 0.92), 0.0, 0.24, bump=0.16, bump_scale=20)
    crystal("prisma", (0.0, 0.0, 0.006), 0.062, 0.011, gelo, (0.02, 0.01, 0.08), 0.22, 6)
    crystal("satelite", (0.012, 0.005, 0.006), 0.03, 0.005, nucleo, (0.16, -0.12, 0.7), 0.26, 6)
    crystal("lasca", (-0.011, -0.004, 0.006), 0.02, 0.0036, gelo, (-0.22, 0.18, -0.4), 0.32, 5)
    crystal("agulha", (0.006, -0.008, 0.006), 0.024, 0.0028, nucleo, (0.3, 0.1, 1.2), 0.3, 5)
    ball("geada", (-0.003, -0.008, 0.02), (0.005, 0.0024, 0.0062), geada, 8)
    ball("geada_b", (0.005, 0.006, 0.03), (0.0034, 0.0018, 0.0044), geada, 8)
    tube("trinca", [(-0.002, -0.008, 0.034), (0.002, -0.009, 0.026), (-0.001, -0.008, 0.018)],
         [0.00035, 0.00045, 0.0002], geada, 5, None, 1, True)
    turn(0.3, 0.06)


def make_pearl():
    nacar = mat("per_n", (0.78, 0.82, 0.88), 0.04, 0.05, coat=0.92, emit=0.03)
    faixa = mat("per_f", (0.42, 0.62, 0.78), 0.04, 0.08, coat=0.4, emit=0.06)
    raio = mat("per_r", (0.28, 0.72, 1.0), 0.0, 0.04, emit=1.2, coat=0.36)
    nucleo = mat("per_u", (0.9, 0.96, 1.0), 0.0, 0.04, emit=0.45)
    pearl = ball("perola", (0.0, 0.0, 0.03), (0.02, 0.02, 0.02), nacar, 32)
    roughen(pearl, 0.00018, 10.0, 0.4)
    ball("brilho", (-0.007, -0.014, 0.04), (0.0044, 0.0022, 0.0036), nucleo, 10)
    torus("faixa", (0.0, 0.0, 0.03), 0.0194, 0.0011, faixa, (1.1, 0.2, 0.3), 28, 6)

    def wrap(start, sweep, tilt, zig, lift=0.0):
        pts = []
        for i in range(11):
            t = i / 10
            ang = start + sweep * t
            wobble = zig * math.sin(t * math.pi * 5.0)
            rad = 0.0216 + lift * math.sin(t * math.pi)
            pts.append((
                math.cos(ang) * rad + wobble * 0.35,
                math.sin(ang) * rad * math.cos(tilt) + wobble,
                0.03 + math.sin(ang) * rad * math.sin(tilt) + 0.002 * math.sin(t * math.pi * 3.0),
            ))
        return pts

    for i, (start, sweep, tilt, zig, lift) in enumerate((
        (-0.4, 2.4, 0.7, 0.0034, 0.004),
        (1.6, 2.1, -0.55, 0.003, 0.003),
        (3.4, 1.8, 1.15, 0.0026, 0.005),
        (0.6, 1.5, -1.2, 0.0022, 0.002),
    )):
        pts = wrap(start, sweep, tilt, zig, lift)
        tube(f"arco{i}", pts, [0.0018, 0.0016, 0.0014, 0.0012, 0.001, 0.0008, 0.0006, 0.00045, 0.0003, 0.00018, 0.00008],
             raio, 6, None, 1, True)
        tube(f"nucleo{i}", pts, [0.0007, 0.00062, 0.00054, 0.00046, 0.00038, 0.0003, 0.00022, 0.00016, 0.0001, 0.00006, 0.00003],
             nucleo, 5, None, 1, True)
    tube("salto", [(0.018, -0.01, 0.04), (0.026, -0.016, 0.046), (0.03, -0.01, 0.04), (0.034, -0.014, 0.034)],
         [0.0014, 0.001, 0.0006, 0.0001], raio, 6, None, 1, True)
    turn(0.28, 0.08)


OVERRIDES = {
    "caca:presa": make_presa,
    "caca:garra": make_garra,
    "caca:chifre": make_chifre,
    "caca:osso": make_osso,
    "caca:ferrao": make_ferrao,
    "caca:pele": make_pele,
    "caca:seda": make_seda,
    "caca:membrana": make_membrana,
    "caca:tecido": make_tecido,
    "caca:pena": make_pena,
    "caca:seiva": make_seiva,
    "caca:gel": make_gel,
    "caca:veneno": make_veneno,
    "caca:espectro": make_espectro,
    "caca:brasa": make_brasa,
    "caca:luz": make_luz,
    "caca:raio": make_raio,
    "caca:casca": make_casca,
    "caca:quitina": make_quitina,
    "caca:escama": make_escama,
    "caca:malha": make_malha,
    "caca:cristal": make_cristal,
    "reliquia:galhardo": make_galhardo,
    "reliquia:avo": make_avo,
    "reliquia:oleiro": make_mask,
    "reliquia:viuvaLago": make_lake_tear,
    "reliquia:colecionador": make_spur,
    "reliquia:sacristao": make_bell,
    "reliquia:fornalha": make_lungs,
    "reliquia:bossFloresta": make_root_crown,
    "reliquia:bossPantano": make_tongue,
    "reliquia:bossDeserto": make_desert_eye,
    "reliquia:bossGelo": make_winter_tooth,
    "reliquia:bossTrevas": make_black_flame,
    "reliquia:bossSagrado": make_dawn_plume,
    "reliquia:bossVulcao": make_heart,
    "reliquia:secretoDragao": make_star,
    "reliquia:secretoDemonio": make_jaw,
    "reliquia:secretoGelo": make_ice_prism,
    "reliquia:canglong": make_pearl,
    "reliquia:orvath": make_orvath,
}


def apply(sculpt):
    sculpt.BUILDERS.update(OVERRIDES)
