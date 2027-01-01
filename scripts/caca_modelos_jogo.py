# Modelagem de jogo: cada material e relíquia com silhueta própria.
import math

import bmesh
import bpy
from mathutils import Vector

from caca_escultura_jogo import (
    ICON, ITEMS, OUT,
    ball, blob, box, bronze, gold, lathe, mat, noise, pits,
    plinth, rnd, rock, roughen, sheet, silver, strand, sweep, torus, weld,
)


def shade(obj, smooth):
    for poly in obj.data.polygons:
        poly.use_smooth = smooth
    return obj


def apply_xf(obj):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.select_set(False)
    return obj


def curve(n, fn):
    pts, rads = [], []
    for i in range(n):
        t = i / (n - 1)
        p, r = fn(t)
        pts.append(p)
        rads.append(r)
    return pts, rads


def loft(name, nu, nv, fn, material, smooth=True, cap_u=False):
    """Superfície fechada em v. fn(u, ang) devolve um ponto."""
    bm = bmesh.new()
    rings = []
    for i in range(nu):
        u = i / (nu - 1)
        ring = []
        for j in range(nv):
            ang = j / nv * math.tau
            ring.append(bm.verts.new(fn(u, ang)))
        rings.append(ring)
    for i in range(nu - 1):
        for j in range(nv):
            bm.faces.new((
                rings[i][j], rings[i][(j + 1) % nv],
                rings[i + 1][(j + 1) % nv], rings[i + 1][j],
            ))
    if cap_u:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if material:
        obj.data.materials.append(material)
    shade(obj, smooth)
    return obj


def frames_along(points):
    pts = [Vector(p) for p in points]
    out = []
    normal = None
    for i, p in enumerate(pts):
        if i == 0:
            tangent = pts[1] - pts[0]
        elif i == len(pts) - 1:
            tangent = pts[-1] - pts[-2]
        else:
            tangent = pts[i + 1] - pts[i - 1]
        if tangent.length < 1e-8:
            tangent = Vector((0, 0, 1))
        tangent.normalize()
        if normal is None:
            up = Vector((0, 0, 1))
            if abs(tangent.dot(up)) > 0.92:
                up = Vector((0, 1, 0))
            normal = tangent.cross(up).normalized()
        else:
            normal = normal - tangent * normal.dot(tangent)
            if normal.length < 1e-6:
                up = Vector((0, 0, 1))
                if abs(tangent.dot(up)) > 0.92:
                    up = Vector((0, 1, 0))
                normal = tangent.cross(up)
            normal.normalize()
        bitangent = tangent.cross(normal).normalized()
        out.append((p, normal, bitangent, tangent))
    return out


def densify(points, radii, steps):
    pts, rads = [], []
    for i in range(len(points) - 1):
        a, b = Vector(points[i]), Vector(points[i + 1])
        ra, rb = radii[i], radii[i + 1]
        for s in range(steps):
            t = s / steps
            pts.append(a.lerp(b, t))
            rads.append(ra + (rb - ra) * t)
    pts.append(Vector(points[-1]))
    rads.append(radii[-1])
    return pts, rads


def tube(name, points, radii, material, sides=24, profile=None, steps=6, smooth=True):
    pts, rads = densify(points, radii, steps)
    built = frames_along(pts)
    bm = bmesh.new()
    rings = []
    n = len(built)
    for i, (p, normal, bitangent, _t) in enumerate(built):
        t = i / max(1, n - 1)
        radius = rads[i]
        ring = []
        for s in range(sides):
            ang = s / sides * math.tau
            px, py = profile(ang, t) if profile else (math.cos(ang), math.sin(ang))
            ring.append(bm.verts.new(p + normal * (px * radius) + bitangent * (py * radius)))
        rings.append(ring)
    for i in range(n - 1):
        for s in range(sides):
            bm.faces.new((
                rings[i][s], rings[i][(s + 1) % sides],
                rings[i + 1][(s + 1) % sides], rings[i + 1][s],
            ))
    if rads[0] > 1e-5:
        bm.faces.new(list(reversed(rings[0])))
    if rads[-1] > 1e-5:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if material:
        obj.data.materials.append(material)
    shade(obj, smooth)
    return obj


def fang_section(ang, t):
    front = math.cos(ang)
    px = front * (1.18 if front > 0 else 0.58)
    py = math.sin(ang) * 0.46
    ridge = 0.04 * math.sin(ang * 3.0)
    if front < -0.2:
        px -= 0.08 * max(0.0, math.sin(t * 42.0))
    if t > 0.82:
        k = max(0.08, (1.0 - t) / 0.18)
        px *= 0.28 + 0.72 * k
        py *= 0.32 + 0.68 * k
    return px + ridge * 0.15, py


def claw_section(ang, t):
    ridge = 0.55 * max(0.0, math.sin(ang)) ** 1.15
    px = math.cos(ang) * 0.34
    py = math.sin(ang) * (0.78 + ridge)
    if math.sin(ang) < -0.1:
        py *= 0.38
        px *= 1.35
    taper = 1.0 if t < 0.55 else max(0.05, (1.0 - t) / 0.45)
    px *= taper
    py *= taper ** 0.75
    py *= 1.0 + 0.035 * math.sin(t * 26.0)
    return px, py


def horn_section(ang, t):
    # Sulcos longitudinais e anéis de crescimento bem rasos; anel fundo vira rosca.
    ring = 0.008 * math.sin(t * 11.0) ** 2
    groove = 0.045 * math.sin(ang * 5.0 + t * 0.8)
    px = math.cos(ang) * (0.94 + ring + groove)
    py = math.sin(ang) * (0.72 + ring * 0.4)
    if t > 0.88:
        k = max(0.04, (1.0 - t) / 0.12)
        px *= k
        py *= k
    return px, py


def crystal(name, loc, height, radius, material, rot=(0, 0, 0), tip=0.32, sides=6):
    bm = bmesh.new()
    zs = [0.0, height * 0.06, height * 0.18, height * (1.0 - tip), height * (1.0 - tip * 0.35), height]
    rs = [radius * 0.72, radius, radius * 1.02, radius * 0.92, radius * 0.42, 0.0]
    rings = []
    for z, r in zip(zs, rs):
        ring = []
        count = 1 if r < 1e-5 else sides
        for s in range(count):
            ang = s / sides * math.tau + math.pi / sides
            jitter = 1.0 + 0.04 * math.sin(s * 2.3 + height * 40.0)
            ring.append(bm.verts.new((math.cos(ang) * r * jitter, math.sin(ang) * r * jitter, z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        if len(b) == 1:
            for s in range(sides):
                bm.faces.new((a[s], a[(s + 1) % sides], b[0]))
        else:
            for s in range(sides):
                bm.faces.new((a[s], a[(s + 1) % sides], b[(s + 1) % sides], b[s]))
    bm.faces.new(list(reversed(rings[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    if material:
        obj.data.materials.append(material)
    shade(obj, False)
    return apply_xf(obj)


def flame_card(name, origin, height, width, lean, material, twist=0.0):
    """Língua de chama em volume: base estreita, bojo e ponta curva."""
    def path(t):
        x = origin[0] + lean * t * t + math.sin(t * 4.6 + twist) * width * 1.6 * t
        y = origin[1] + math.cos(t * 3.2 + twist) * width * 0.85 * t
        z = origin[2] + t * height
        if t < 0.16:
            rad = width * (0.28 + 0.72 * (t / 0.16))
        elif t < 0.58:
            rad = width * (1.0 - 0.12 * ((t - 0.16) / 0.42))
        else:
            rad = width * 0.88 * max(0.03, (1.0 - t) / 0.42) ** 0.72
        return (x, y, z), rad

    pts, rads = curve(20, path)

    def profile(ang, t):
        lick = 1.0 + 0.14 * math.sin(ang * 2.0 + twist + t * 7.0)
        return math.cos(ang) * 1.08 * lick, math.sin(ang) * 0.68 * lick

    return tube(name, pts, rads, material, 16, profile, 3, True)


def chunk(name, loc, scale, material, seed=1.0):
    """Bloco quebrado, com faces planas e quinas."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0, location=(0, 0, 0))
    obj = bpy.context.object
    obj.name = name
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for vert in bm.verts:
        p = vert.co.normalized()
        n = noise(p.x * 2.6, p.y * 2.6, p.z * 2.6, seed)
        n2 = noise(p.x * 6.2, p.y * 6.2, p.z * 6.2, seed + 1.7)
        rad = 0.62 + 0.28 * n + 0.18 * abs(n2)
        # achata alguns hemisférios para parecer fratura
        cut = 0.0
        for k, axis in enumerate(((1, 0.2, 0.1), (-0.4, 1, 0.2), (0.2, -0.5, 1), (-0.7, -0.3, 0.6))):
            ax = Vector(axis).normalized()
            cut = max(cut, p.dot(ax) - (0.42 + 0.08 * math.sin(seed + k)))
        if cut > 0:
            rad *= 1.0 - cut * 0.55
        vert.co = Vector((p.x * rad * scale[0], p.y * rad * scale[1], p.z * rad * scale[2])) + Vector(loc)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    if material and obj.data.materials.find(material.name) < 0:
        obj.data.materials.append(material)
    shade(obj, False)
    return obj


# ---------------------------------------------------------------------------
# Materiais
# ---------------------------------------------------------------------------

def make_presa():
    esmalte = mat("esmalte", (0.78, 0.68, 0.46), 0.02, 0.16, coat=0.48, bump=0.12, bump_scale=48, sss=0.1)
    raiz = mat("raiz", (0.42, 0.3, 0.16), 0.0, 0.62, bump=0.34, bump_scale=16, sss=0.1)
    lasca = mat("lasca", (0.62, 0.5, 0.3), 0.0, 0.38)
    polpa = mat("polpa", (0.38, 0.1, 0.08), 0.0, 0.48, sss=0.36)
    gengiva = mat("gengiva", (0.42, 0.16, 0.14), 0.0, 0.38, sss=0.42, coat=0.1)
    osso = mat("alveolo", (0.64, 0.54, 0.36), 0.0, 0.44, bump=0.24, sss=0.1)

    def fang(prefix, origin, yaw, length, thick, arc):
        pts, rads = curve(26, lambda t: ((
            origin[0] + math.sin(yaw) * 0.006 + math.sin(t * arc) * length * 0.38 - (t ** 2.4) * length * 0.16,
            origin[1] + math.cos(yaw) * t * 0.012,
            origin[2] + (1.0 - math.cos(t * arc)) * length * 0.72 + t * length * 0.18,
        ), thick * (1.0 - t ** 1.08 * 0.97)))
        obj = tube(prefix, pts, rads, esmalte, 22, fang_section, 5, True)
        roughen(obj, thick * 0.016, 22, 2.2)
        root = pts[0]
        tube(prefix + "raiz", [
            (root[0], root[1], root[2] + thick * 0.04),
            (root[0] - thick * 0.12, root[1], root[2] - thick * 0.55),
            (root[0] + thick * 0.04, root[1] - thick * 0.03, root[2] - thick * 1.15),
        ], [thick * 0.7, thick * 0.38, thick * 0.1], raiz, 14, None, 4, True)
        tube(prefix + "canal", [
            (root[0], root[1], root[2] - thick * 0.02),
            (root[0] - thick * 0.02, root[1], root[2] - thick * 0.5),
        ], [thick * 0.13, thick * 0.05], polpa, 10, None, 3, True)
        gum = blob(prefix + "goma", (root[0], root[1], root[2] - thick * 0.12),
                   (thick * 0.7, thick * 0.55, thick * 0.28), gengiva, [
                       (0.2, 0.06, 0.04, 0.1, 0.22),
                   ], 1.2, 12)
        roughen(gum, thick * 0.03, 12, 1.6)
        return pts

    fang("presaA", (-0.016, -0.004, 0.042), 0.08, 0.15, 0.017, 1.35)
    fang("presaB", (0.02, 0.01, 0.036), -0.22, 0.112, 0.013, 1.5)
    def jaw_bit(u, ang):
        x = -0.034 + u * 0.07
        rad = 0.012 * (0.7 + 0.3 * math.sin(u * math.pi))
        ridge = 0.003 * max(0.0, math.sin(ang))
        return (
            x + math.cos(ang) * rad * 0.7,
            math.sin(ang) * (rad + ridge) * 0.85,
            0.016 + math.cos(ang) * rad * 0.35,
        )

    jaw = loft("alveolo", 22, 18, jaw_bit, osso, True, True)
    pits(jaw, 0.0009, 16, 2.0)
    roughen(jaw, 0.0006, 12, 1.4)


def make_garra():
    queratina = mat("queratina", (0.16, 0.09, 0.045), 0.0, 0.3, coat=0.32, bump=0.34, bump_scale=20)
    clara = mat("queratina_clara", (0.34, 0.2, 0.09), 0.0, 0.34, coat=0.14, bump=0.16)
    cuticula = mat("cuticula", (0.28, 0.14, 0.07), 0.0, 0.54, sss=0.14, bump=0.24)
    almofada = mat("almofada", (0.32, 0.15, 0.1), 0.0, 0.6, sss=0.28)
    pelo = mat("pelo_garra", (0.2, 0.11, 0.05), 0.0, 0.78)

    def claw(prefix, origin, length, thick, curl, yaw):
        pts, rads = curve(24, lambda t: ((
            origin[0] + math.sin(t * curl) * length * 0.92 + math.sin(yaw) * t * 0.01,
            origin[1] + math.sin(yaw) * length * 0.18 * t + math.cos(yaw) * t * 0.006,
            origin[2] + (1.0 - math.cos(t * curl)) * length * 0.55 - t * length * 0.22,
        ), thick * (1.0 - t ** 1.2 * 0.97)))
        obj = tube(prefix, pts, rads, queratina, 18, claw_section, 5, True)
        roughen(obj, thick * 0.028, 16, 3.1)
        tube(prefix + "sulco", [
            (p[0], p[1] + r * 0.12, p[2] - r * 0.16) for p, r in zip(pts[2:-3], rads[2:-3])
        ], [max(0.0004, r * 0.16) for r in rads[2:-3]], clara, 6, None, 2, True)
        base = pts[0]
        sheath = tube(prefix + "bainha", [
            (base[0] + thick * 0.06, base[1], base[2] + thick * 0.1),
            (base[0] - thick * 0.18, base[1], base[2] - thick * 0.28),
            (base[0] - thick * 0.42, base[1], base[2] - thick * 0.82),
        ], [thick * 1.22, thick * 1.05, thick * 0.52], cuticula, 14, None, 4, True)
        roughen(sheath, thick * 0.045, 14, 4.0)
        for i in range(4):
            strand(prefix + f"pelo{i}", (base[0] - thick * 0.28, base[1] + (i - 1.5) * thick * 0.16, base[2] - thick * 0.16),
                   (-0.35, (i - 1.5) * 0.18, 0.72), thick * 0.62, thick * 0.035, pelo, 0.28, 4)

    claw("garraA", (-0.016, -0.022, 0.046), 0.132, 0.02, 2.55, -0.55)
    claw("garraB", (-0.004, 0.0, 0.05), 0.15, 0.024, 2.7, 0.02)
    claw("garraC", (0.012, 0.024, 0.044), 0.118, 0.018, 2.45, 0.58)
    pad = blob("almofada", (-0.004, 0.0, 0.016), (0.028, 0.03, 0.012), almofada, [
        (0.28, 0.16, 0.12, 0.14, 0.26), (-0.22, -0.18, 0.08, 0.12, 0.22),
    ], 1.5, 18)
    roughen(pad, 0.0011, 12, 1.7)
    for i, y in enumerate((-0.016, 0.0, 0.016)):
        blob(f"dedo{i}", (-0.012, y, 0.022), (0.01, 0.008, 0.007), almofada, [
            (0.2, 0.1, 0.1, 0.1, 0.24),
        ], 2.0 + i, 12)


def make_chifre():
    queratina = mat("chifre", (0.32, 0.18, 0.08), 0.0, 0.38, coat=0.16, bump=0.34, bump_scale=12)
    nucleo = mat("nucleo_chifre", (0.46, 0.3, 0.16), 0.0, 0.52, sss=0.1, bump=0.2)
    ponta = mat("ponta_chifre", (0.58, 0.46, 0.28), 0.0, 0.28, coat=0.2)
    geada = mat("geada_chifre", (0.62, 0.74, 0.82), 0.0, 0.18, trans=0.32, coat=0.28)
    sulco = mat("sulco_chifre", (0.22, 0.12, 0.05), 0.0, 0.48)

    def horn_ridge(ang, t):
        ring = 0.07 * math.sin(t * 28.0) ** 2
        groove = 0.045 * math.sin(ang * 7.0 + t * 1.6)
        px = math.cos(ang) * (0.9 + ring + groove)
        py = math.sin(ang) * (0.68 + ring * 0.55)
        if t > 0.86:
            k = max(0.04, (1.0 - t) / 0.14)
            px *= k
            py *= k
        return px, py

    pts, rads = curve(32, lambda t: ((
        math.sin(t * 3.4) * 0.028 * (0.35 + t) + math.sin(t * 1.2) * 0.01,
        math.cos(t * 3.4) * 0.02 * t - 0.008,
        0.02 + t * 0.168 - (t ** 2) * 0.02,
    ), 0.026 * ((1.0 - t) ** 0.58) * (1.0 - 0.03 * t)))
    horn = tube("chifre", pts, rads, queratina, 24, horn_ridge, 6, True)
    roughen(horn, 0.0008, 14, 1.5)
    skull = blob("cranio", (0.0, 0.0, 0.014), (0.024, 0.018, 0.012), nucleo, [
        (0.3, 0.1, 0.1, 0.12, 0.26), (-0.24, -0.12, 0.06, 0.1, 0.22),
    ], 1.4, 16)
    pits(skull, 0.0008, 14, 2.1)
    tube("nucleo", [(0.0, 0.0, 0.006), (0.002, 0.0, 0.02)], [0.009, 0.005], nucleo, 12, None, 3, True)
    tip = pts[-1]
    tube("bico", [pts[-4], tip], [rads[-4] * 0.42, 0.00035], ponta, 12, None, 3, True)
    for i, t in enumerate((0.16, 0.3, 0.44, 0.58, 0.7)):
        p = pts[int(t * (len(pts) - 1))]
        r = rads[int(t * (len(rads) - 1))]
        crystal(f"geada{i}", (p[0] + r * 0.62, p[1] + r * 0.22, p[2] - 0.001), 0.007, 0.0018, geada, (0.7, 0.25 * i, 0.3), 0.4, 5)


def make_osso():
    osso = mat("osso", (0.78, 0.68, 0.48), 0.0, 0.34, bump=0.28, bump_scale=16, sss=0.16)
    poroso = mat("poroso", (0.58, 0.44, 0.26), 0.0, 0.64, bump=0.5, bump_scale=26)
    medula = mat("medula", (0.32, 0.1, 0.07), 0.0, 0.46, sss=0.28)
    talho = mat("talho", (0.4, 0.28, 0.14), 0.0, 0.5)
    cartilagem = mat("cartilagem", (0.74, 0.64, 0.46), 0.0, 0.22, sss=0.18)

    def shaft(t):
        x = -0.078 + t * 0.15
        y = 0.004 * math.sin(t * 2.2)
        z = 0.032 + 0.008 * math.sin(t * math.pi)
        if t < 0.12:
            rad = 0.007 + 0.006 * (t / 0.12)
        elif t < 0.22:
            rad = 0.013 - 0.005 * ((t - 0.12) / 0.1)
        elif t < 0.72:
            rad = 0.0074 + 0.0008 * math.sin((t - 0.22) / 0.5 * math.pi)
        elif t < 0.86:
            rad = 0.008 + 0.003 * ((t - 0.72) / 0.14)
            z += 0.01 * ((t - 0.72) / 0.14)
            x += 0.006 * ((t - 0.72) / 0.14)
        else:
            rad = 0.011 * math.sin(max(0.1, (1.0 - t) / 0.14) * math.pi * 0.5)
            z += 0.012
            x += 0.008
        return (x, y, z), rad

    def femur_sec(ang, t):
        ridge = 0.12 * max(0.0, -math.cos(ang)) ** 2
        return math.cos(ang) * (0.78 + ridge), math.sin(ang) * 0.7

    pts, rads = curve(32, shaft)
    bone = tube("femur", pts, rads, osso, 24, femur_sec, 5, True)
    pits(bone, 0.0005, 14, 1.6)
    roughen(bone, 0.0003, 10, 0.7)
    distal = pts[0]
    for name, side in (("condM", 1), ("condL", -1)):
        cond = blob(name, (distal[0] - 0.002, distal[1] + side * 0.009, distal[2] - 0.001),
                    (0.012, 0.009, 0.011), poroso, [(0.1, 0.04, 0.04, 0.05, 0.14)], 1.2, 16)
        pits(cond, 0.0006, 12, 2.0)
        ball(name + "cart", (distal[0] - 0.008, distal[1] + side * 0.009, distal[2] - 0.004),
             (0.006, 0.005, 0.0036), cartilagem, 12)
    tube("fossa", [(distal[0] + 0.006, distal[1], distal[2] + 0.004), (distal[0] - 0.008, distal[1], distal[2])],
         [0.0024, 0.0012], medula, 8, None, 2, True)
    head_at = (pts[-1][0] + 0.006, pts[-1][1] + 0.002, pts[-1][2] + 0.004)
    head = blob("cabeca", head_at, (0.015, 0.014, 0.014), poroso, [(0.08, 0.03, 0.03, 0.04, 0.12)], 1.1, 18)
    pits(head, 0.0006, 14, 2.0)
    ball("fovea", (head_at[0] + 0.01, head_at[1] + 0.003, head_at[2] + 0.003), (0.0028, 0.0022, 0.0024), medula, 8)
    tro = blob("trocanter", (pts[26][0], pts[26][1] - 0.012, pts[26][2] + 0.002),
               (0.01, 0.008, 0.009), osso, [(0.16, -0.08, 0.04, 0.06, 0.16)], 2.0, 14)
    pits(tro, 0.0005, 12, 1.7)
    tube("troMenor", [(pts[25][0], pts[25][1] + 0.006, pts[25][2] - 0.003),
                      (pts[27][0], pts[27][1] + 0.012, pts[27][2] - 0.006)],
         [0.0036, 0.0014], osso, 8, None, 2, True)
    for i in range(6):
        p = pts[10 + i * 3]
        tube(f"talho{i}", [(p[0], p[1] + 0.007, p[2] + 0.006), (p[0] + 0.01, p[1] + 0.008, p[2] + 0.003)],
             [0.00055, 0.00014], talho, 5, None, 2, True)
    for obj in list(bpy.context.scene.objects):
        if obj.type == "MESH":
            obj.rotation_euler[2] += 0.38
            obj.rotation_euler[0] += 0.12
            apply_xf(obj)


def make_ferrao():
    quitina = mat("ferrao", (0.22, 0.1, 0.03), 0.16, 0.2, coat=0.52, bump=0.22, bump_scale=26)
    farpa = mat("farpa", (0.08, 0.035, 0.012), 0.12, 0.26, coat=0.2)
    glandula = mat("glandula", (0.34, 0.42, 0.08), 0.0, 0.18, trans=0.22, coat=0.3, sss=0.2)
    veneno = mat("gota_veneno", (0.52, 0.68, 0.08), 0.0, 0.05, trans=0.52, coat=0.64, ior=1.36)
    junta = mat("junta", (0.12, 0.06, 0.02), 0.0, 0.48)
    pelo = mat("pelo_ferrao", (0.16, 0.08, 0.03), 0.0, 0.7)

    def segment(name, origin, length, rad, yaw, seed):
        def body(u, ang):
            # segmento de metassoma: bojo, quilha dorsal e lábio
            belly = 0.72 + 0.28 * math.sin(u * math.pi)
            keel = 0.22 * max(0.0, math.cos(ang)) ** 1.4
            lip = 0.1 * max(0.0, -math.cos(ang))
            groove = 0.04 * math.sin(ang * 5.0 + seed)
            rx = rad * belly * (1.0 + keel + lip + groove)
            ry = rad * belly * 0.7
            x = origin[0] + math.sin(yaw) * u * length
            z = origin[2] + math.cos(yaw) * u * length
            return (x + math.cos(ang) * rx, origin[1] + math.sin(ang) * ry, z)
        obj = loft(name, 22, 22, body, quitina, True, True)
        roughen(obj, 0.00035, 16, seed)
        return obj

    # cauda em arco, cinco segmentos e o télson
    poses = (
        ((-0.01, 0.0, 0.012), 0.028, 0.02, 0.15),
        ((-0.004, 0.0, 0.038), 0.026, 0.017, 0.42),
        ((0.008, 0.0, 0.06), 0.024, 0.0145, 0.78),
        ((0.024, 0.0, 0.076), 0.022, 0.0125, 1.15),
        ((0.04, 0.0, 0.084), 0.02, 0.011, 1.48),
    )
    for i, (origin, length, rad, yaw) in enumerate(poses):
        segment(f"seg{i}", origin, length, rad, yaw, 1.2 + i)
        tube(f"junta{i}", [
            (origin[0], origin[1], origin[2] + 0.002),
            (origin[0] + math.sin(yaw) * 0.004, 0.0, origin[2] + math.cos(yaw) * 0.004),
        ], [rad * 0.72, rad * 0.62], junta, 10, None, 2, True)
        strand(f"pelo{i}", (origin[0] - rad * 0.4, rad * 0.3, origin[2] + length * 0.4),
               (-0.4, 0.3, 0.6), rad * 0.7, rad * 0.04, pelo, 0.2, 4)

    def bulb(u, ang):
        rad = 0.013 * math.sin(max(0.04, min(0.96, u)) * math.pi) ** 0.55
        return (0.05 + math.cos(ang) * rad * 0.9, math.sin(ang) * rad * 0.78, 0.078 + u * 0.028)

    telson = loft("telson", 20, 20, bulb, glandula, True, True)
    roughen(telson, 0.0004, 12, 2.0)
    pts, rads = curve(24, lambda t: ((
        0.052 + math.sin(t * 2.3) * 0.028,
        -t * 0.003,
        0.1 - (t ** 1.25) * 0.055 + math.sin(t * math.pi) * 0.012,
    ), 0.0058 * (1.0 - t * 0.96)))
    tube("aguilhao", pts, rads, quitina, 16, lambda ang, t: (
        math.cos(ang) * 0.42, math.sin(ang) * (1.15 - 0.2 * t)
    ), 5, True)
    for i in range(6):
        t = 0.22 + i * 0.11
        p = pts[min(len(pts) - 2, int(t * (len(pts) - 1)))]
        side = 1 if i % 2 == 0 else -1
        tube(f"farpa{i}", [
            p,
            (p[0] + side * 0.004, p[1] + 0.001, p[2] - 0.005),
            (p[0] + side * 0.009, p[1], p[2] - 0.011),
        ], [0.0013, 0.0006, 0.00008], farpa, 5, None, 2, True)
    tip = pts[-1]
    tube("canal", [pts[-4], tip], [0.0011, 0.0003], farpa, 6, None, 2, True)
    def drop(u, ang):
        rad = 0.0036 * math.sin(max(0.05, u) * math.pi) ** 0.7
        if u > 0.55:
            rad *= max(0.08, (1.0 - u) / 0.45)
        return (tip[0] + math.cos(ang) * rad, tip[1] - 0.001 + math.sin(ang) * rad, tip[2] - 0.001 - u * 0.008)

    loft("gota", 14, 12, drop, veneno, True, True)
    for obj in list(bpy.context.scene.objects):
        if obj.type == "MESH":
            obj.rotation_euler[2] += 0.55
            apply_xf(obj)


def make_pele():
    pelo = mat("pelo", (0.26, 0.13, 0.06), 0.0, 0.8, bump=0.5, bump_scale=11, sss=0.08)
    carne = mat("carne", (0.5, 0.2, 0.15), 0.0, 0.44, sss=0.46)
    fio = mat("fio", (0.18, 0.09, 0.04), 0.0, 0.8)
    linha = mat("linha", (0.68, 0.52, 0.26), 0.0, 0.44)
    borda = mat("borda_pele", (0.22, 0.11, 0.05), 0.0, 0.68)

    def outline(ang):
        neck = 0.038 * max(0.0, math.cos(ang - 0.35)) ** 2
        tail = 0.034 * max(0.0, math.cos(ang + 2.5)) ** 3
        legs = 0.03 * max(0.0, math.cos(ang * 2.0 + 0.3)) ** 3
        jag = 0.016 * math.sin(ang * 5.0) + 0.01 * math.sin(ang * 11.0) + 0.005 * math.sin(ang * 19.0)
        return 0.086 + neck + tail + legs + jag

    def hide(u, v, side):
        ang = v * math.tau
        rad = u * outline(ang)
        x = math.cos(ang) * rad * 1.22
        y = math.sin(ang) * rad * 0.82
        fold = 0.018 * math.sin(u * 5.2 + ang * 1.4)
        if u > 0.68 and math.sin(ang) < -0.12:
            fold += 0.02
        z = 0.02 + 0.016 * (1.0 - u) + fold
        if side < 0:
            z -= 0.012
        return (x, y, z)

    sheet("couro", 36, 48, hide, pelo, 0.012, True)
    sheet("avesso", 20, 24, lambda u, v, side: (
        hide(0.1 + u * 0.7, v, 1)[0] * 0.9,
        hide(0.1 + u * 0.7, v, 1)[1] * 0.9,
        0.008 if side > 0 else 0.003,
    ), carne, 0.004, True)
    for i in range(280):
        u = 0.08 + rnd(i, 1.1) * 0.84
        v = rnd(i, 2.4)
        x, y, z = hide(u, v, 1)
        lean = (rnd(i, 3) - 0.5) * 0.85
        strand(f"pelo{i}", (x, y, z), (lean, (rnd(i, 4) - 0.5) * 0.65, 0.88),
               0.008 + rnd(i, 5) * 0.014, 0.0009, fio, 0.38, 4)
    for i in range(14):
        t = 0.06 + i * 0.068
        x, y, z = hide(0.4, t, -1)
        tube(f"ponto{i}", [(x, y, z - 0.001), (x + 0.008, y + 0.004, z - 0.003), (x + 0.016, y, z - 0.001)],
             [0.00075, 0.00095, 0.0004], linha, 5, None, 2, True)
    for i in range(24):
        ang = i / 24 * math.tau
        x, y, z = hide(0.99, i / 24, 1)
        strand(f"desfiado{i}", (x, y, z), (math.cos(ang), math.sin(ang), 0.18), 0.016, 0.00075, borda, 0.48, 4)


def make_seda():
    seda = mat("seda", (0.84, 0.8, 0.9), 0.0, 0.18, coat=0.5, bump=0.1, bump_scale=48)
    fio = mat("fio_seda", (0.92, 0.9, 0.96), 0.0, 0.12, coat=0.55)
    miolo = mat("miolo_seda", (0.52, 0.46, 0.6), 0.0, 0.4)

    body = blob("casulo", (0.0, 0.0, 0.048), (0.026, 0.02, 0.036), miolo, [
        (0.12, 0.08, 0.22, 0.06, 0.3),
    ], 1.0, 20)
    roughen(body, 0.00045, 8, 1.0)
    for band in range(48):
        pts, rads = [], []
        phase = band * 0.31
        turns = 1.9 + (band % 3) * 0.1
        for k in range(36):
            t = k / 35
            ang = t * math.tau * turns + phase
            z = 0.01 + t * 0.08
            rad = 0.03 * math.sin(min(1.0, t * 1.05) * math.pi) ** 0.52 + 0.0032
            pts.append((
                math.cos(ang) * rad,
                math.sin(ang) * rad * 0.74,
                z + 0.002 * math.sin(ang * 3.0 + band),
            ))
            rads.append(0.0008)
        tube(f"fio{band}", pts, rads, seda if band % 2 == 0 else fio, 5, None, 1, True)
    tube("soltoA", [(0.02, 0.01, 0.08), (0.042, 0.03, 0.098), (0.03, 0.052, 0.084), (0.054, 0.064, 0.066)],
         [0.00065, 0.0005, 0.00038, 0.00012], fio, 4, None, 3, True)
    tube("soltoB", [(-0.018, -0.01, 0.02), (-0.044, -0.032, 0.01), (-0.066, -0.02, 0.006), (-0.084, -0.036, 0.003)],
         [0.00065, 0.0005, 0.00032, 0.00012], fio, 4, None, 3, True)
    for ring, rad in enumerate((0.03, 0.04)):
        pts = []
        for k in range(28):
            ang = k / 27 * math.tau
            pts.append((math.cos(ang) * rad, math.sin(ang) * rad * 0.78, 0.018 - ring * 0.003))
        tube(f"teia{ring}", pts, [0.00026] * len(pts), fio, 4, None, 1, True)


def make_membrana():
    pele = mat("membrana", (0.42, 0.16, 0.2), 0.0, 0.28, trans=0.28, coat=0.14, sss=0.4, alpha=0.9)
    osso = mat("osso_asa", (0.74, 0.66, 0.5), 0.0, 0.36, sss=0.12, bump=0.12)
    veio = mat("veio", (0.32, 0.1, 0.16), 0.0, 0.34)
    garra = mat("garra_asa", (0.18, 0.1, 0.06), 0.0, 0.3)

    def wing(u, v, side):
        # asa de morcego: bordo de ataque reto, bordo livre recortado
        lead = -0.055 + v * 0.11
        span = 0.03 + u * 0.15
        scallop = abs(math.sin(v * math.pi * 4.0))
        trail = span * (0.55 + 0.45 * scallop)
        x = -0.04 + trail
        y = lead * (0.7 + 0.3 * u)
        if u > 0.7:
            x -= 0.02 * (u - 0.7) / 0.3 * (1.0 - scallop)
        z = 0.028 + 0.016 * math.sin(u * math.pi) + 0.01 * (v - 0.5) * u
        z += 0.0024 * math.sin(v * 14.0 + u * 4.0)
        if side < 0:
            z -= 0.002
        return (x, y, z)

    sheet("asa", 42, 40, wing, pele, 0.0022, True)
    tube("umero", [(-0.03, -0.01, 0.028), (-0.004, 0.0, 0.04), (0.03, 0.006, 0.046)],
         [0.0046, 0.0034, 0.002], osso, 12, None, 4, True)
    tube("radio", [(0.03, 0.006, 0.046), (0.07, 0.01, 0.05), (0.11, 0.008, 0.046)],
         [0.002, 0.0015, 0.0008], osso, 10, None, 3, True)
    for i, v in enumerate((0.08, 0.3, 0.52, 0.74, 0.94)):
        pts = [wing(0.08 + k * 0.11, v, 1) for k in range(8)]
        pts = [(p[0], p[1], p[2] + 0.0014) for p in pts]
        tube(f"dedo{i}", pts, [0.0032, 0.0028, 0.0024, 0.0019, 0.0014, 0.001, 0.00055, 0.00016],
             osso, 8, None, 2, True)
    for i in range(12):
        a = wing(0.16, 0.1 + i * 0.07, 1)
        b = wing(0.86, 0.14 + i * 0.064, 1)
        tube(f"veia{i}", [
            (a[0], a[1], a[2] + 0.001),
            ((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5 + 0.002),
            (b[0], b[1], b[2] + 0.001),
        ], [0.00055, 0.00034, 0.00014], veio, 4, None, 2, True)
    tube("polegar", [(-0.02, 0.02, 0.034), (-0.03, 0.032, 0.044), (-0.022, 0.04, 0.038)],
         [0.0018, 0.0011, 0.00016], garra, 7, None, 2, True)
    tube("rasgo", [wing(0.5, 0.48, 1), wing(0.78, 0.7, 1)], [0.0005, 0.00016], veio, 4, None, 2, True)
    for obj in list(bpy.context.scene.objects):
        if obj.type == "MESH":
            obj.rotation_euler[0] += 0.92
            obj.rotation_euler[2] += 0.28
            apply_xf(obj)


def make_tecido():
    pano = mat("pano", (0.38, 0.22, 0.1), 0.0, 0.78, bump=0.44, bump_scale=42)
    remendo = mat("remendo", (0.3, 0.18, 0.09), 0.0, 0.74, bump=0.28, bump_scale=30)
    linha = mat("linha_pano", (0.72, 0.6, 0.32), 0.0, 0.42)
    fio = mat("fio_pano", (0.56, 0.4, 0.2), 0.0, 0.7)

    def cloth(u, v, side):
        x = (u - 0.5) * 0.21
        y = (v - 0.5) * 0.154
        if u < 0.08 or u > 0.92 or v < 0.08 or v > 0.92:
            x += 0.01 * math.sin(v * 22.0)
            y += 0.009 * math.sin(u * 18.0)
        fold = 0.022 * math.sin(u * 10.0) + 0.014 * math.sin(v * 7.2 + u * 2.2)
        weave = 0.002 * math.sin(u * 72.0) * math.sin(v * 64.0)
        z = 0.02 + fold + weave + 0.014 * (u - 0.5) ** 2
        if side < 0:
            z -= 0.0042
        return (x, y, z)

    sheet("pano", 40, 34, cloth, pano, 0.0042, True)
    sheet("remendo", 14, 12, lambda u, v, side: (
        (u - 0.5) * 0.056 + 0.018,
        (v - 0.5) * 0.04 - 0.01,
        0.038 + 0.003 * math.sin(u * 8.0) + (0.002 if side > 0 else 0),
    ), remendo, 0.0024, True)
    for i in range(12):
        y = -0.026 + i * 0.0056
        tube(f"costura{i}", [(0.0, y, 0.04), (0.02, y + 0.002, 0.042), (0.042, y, 0.04)],
             [0.0005, 0.0007, 0.00032], linha, 4, None, 2, True)
    for i in range(28):
        x = -0.096 + i * 0.0072
        strand(f"franja{i}", (x, -0.076, 0.014), (0.04, -0.82, -0.12), 0.013 + rnd(i, 2) * 0.012, 0.0005, fio, 0.32, 4)
    for i in range(14):
        y = -0.06 + i * 0.009
        strand(f"lado{i}", (0.1, y, 0.016), (0.82, 0.08, -0.06), 0.012, 0.00045, fio, 0.26, 4)


def make_pena():
    raque = mat("raque", (0.9, 0.86, 0.72), 0.0, 0.22, coat=0.28)
    pena = mat("pena", (0.16, 0.4, 0.62), 0.0, 0.32, coat=0.14, sss=0.16)
    barba = mat("barba", (0.22, 0.48, 0.68), 0.0, 0.38, sss=0.12)
    calamo = mat("calamo", (0.92, 0.88, 0.76), 0.0, 0.16)
    frouxa = mat("frouxa", (0.7, 0.82, 0.9), 0.0, 0.46, sss=0.2)
    ponta = mat("ponta_pena", (0.78, 0.86, 0.9), 0.0, 0.3, sss=0.1)

    tube("calamo", [(0.0, 0.0, 0.008), (0.0, 0.0, 0.034)], [0.0024, 0.0032], calamo, 12, None, 3, True)
    tube("raque", [
        (0.0, 0.0, 0.032), (0.002, 0.001, 0.078), (0.004, 0.0, 0.124),
        (0.002, -0.002, 0.164), (0.0, -0.003, 0.188),
    ], [0.003, 0.0024, 0.0016, 0.0008, 0.00018], raque, 12, None, 5, True)

    def vane(side, width):
        def point(u, v, face):
            span = width * math.sin(max(0.015, u) * math.pi) ** 0.55
            span *= 0.42 + 0.58 * min(1.0, u * 1.35)
            # entalhe de pena de voo, perto da ponta
            if side > 0 and 0.7 < u < 0.82:
                span *= 0.62
            if u > 0.9:
                span *= max(0.05, (1.0 - u) / 0.1)
            x = side * v * span
            z = 0.036 + u * 0.15
            # curvatura e sulcos das barbas
            y = 0.006 * math.sin(u * math.pi) - 0.004 * u
            y += 0.0011 * math.sin(v * 70.0 + u * 14.0)
            y += 0.002 * math.sin(v * math.pi) * side
            if face < 0:
                y -= 0.0007
            return (x, y, z)
        sheet(f"vane{side}", 52, 16, point, pena if side > 0 else barba, 0.0007, True)

    vane(1, 0.062)
    vane(-1, 0.038)
    for i in range(34):
        t = 0.06 + i * 0.026
        span_e = 0.058 * math.sin(max(0.04, t) * math.pi) ** 0.5
        span_d = 0.034 * math.sin(max(0.04, t) * math.pi) ** 0.5
        z = 0.04 + t * 0.142
        strand(f"bordaE{i}", (span_e * 0.78, 0.002, z), (0.92, 0.02, 0.18), span_e * 0.26, 0.00018, barba, 0.05, 3)
        strand(f"bordaD{i}", (-span_d * 0.74, 0.002, z), (-0.92, 0.02, 0.16), span_d * 0.22, 0.00016, barba, 0.05, 3)
    for i in range(16):
        strand(f"penugem{i}", ((rnd(i, 2) - 0.5) * 0.008, (rnd(i, 5) - 0.5) * 0.006, 0.02),
               ((rnd(i, 3) - 0.5) * 0.8, (rnd(i, 4) - 0.5) * 0.6, -0.35), 0.018, 0.0005, frouxa, 0.4, 4)
    tube("bordaPonta", [(0.01, 0.0, 0.168), (0.004, -0.002, 0.184)], [0.0012, 0.0002], ponta, 6, None, 2, True)


def make_seiva():
    casca = mat("casca_seiva", (0.22, 0.12, 0.05), 0.0, 0.74, bump=0.58, bump_scale=8)
    madeira = mat("madeira_seiva", (0.5, 0.34, 0.16), 0.0, 0.46, bump=0.22)
    seiva = mat("seiva", (0.62, 0.38, 0.06), 0.0, 0.06, trans=0.42, coat=0.7, sss=0.18, ior=1.4)
    folha = mat("folha_seiva", (0.12, 0.34, 0.08), 0.0, 0.38, sss=0.28, bump=0.18)
    bolha = mat("bolha_seiva", (0.78, 0.58, 0.16), 0.0, 0.04, trans=0.5, coat=0.75)
    ferida = mat("ferida", (0.36, 0.2, 0.08), 0.0, 0.5, bump=0.2)

    def branch(u, ang):
        x = -0.09 + u * 0.19
        y = math.sin(u * 2.4) * 0.01
        z = 0.024 + math.sin(u * math.pi) * 0.01
        r = 0.02 * (0.82 + 0.22 * math.sin(u * math.pi))
        bark = 0.0028 * math.sin(ang * 8.0 + u * 16.0) + 0.0018 * math.sin(ang * 15.0)
        knot = 0.004 * max(0.0, math.cos(ang - 0.8)) ** 3 * math.sin(u * math.pi)
        # ferida aberta no meio do galho
        wound = 0.0
        if 0.38 < u < 0.62 and math.sin(ang) < -0.15:
            wound = 0.006 * math.sin((u - 0.38) / 0.24 * math.pi)
        return (
            x + math.cos(ang) * (r + bark + knot),
            y + math.sin(ang) * (r * 0.9 + bark) + wound,
            z,
        )

    galho = loft("galho", 36, 22, branch, casca, True, True)
    roughen(galho, 0.0014, 11, 1.5)
    tube("corte", [(0.09, 0.004, 0.022), (0.104, 0.004, 0.02)], [0.014, 0.012], madeira, 14, None, 2, True)
    ball("cerne", (0.104, 0.004, 0.02), (0.006, 0.006, 0.004), ferida, 10)

    ball("ferida", (0.0, -0.014, 0.03), (0.018, 0.01, 0.005), ferida, 12)

    def pool(u, ang):
        rad = 0.028 * math.sin(max(0.04, min(0.96, u)) * math.pi) ** 0.42
        return (
            math.cos(ang) * rad * 1.15,
            -0.022 + math.sin(ang) * rad * 0.62,
            0.028 + u * 0.016,
        )

    poco = loft("poco", 22, 26, pool, seiva, True, True)
    roughen(poco, 0.0004, 7, 0.6)

    def drip(u, ang):
        if u < 0.28:
            rad = 0.006 + u * 0.016
        else:
            rad = 0.014 * math.sin(max(0.05, (u - 0.12) / 0.88) * math.pi) ** 0.62
        if u > 0.82:
            rad *= max(0.08, (1.0 - u) / 0.18)
        return (0.002 + math.cos(ang) * rad, -0.03 + math.sin(ang) * rad * 0.9, 0.026 - u * 0.028)

    loft("pingo", 22, 18, drip, seiva, True, True)
    ball("bolhaA", (0.006, -0.02, 0.036), (0.0024, 0.002, 0.0022), bolha, 10)
    ball("bolhaB", (-0.005, -0.018, 0.032), (0.0018, 0.0016, 0.0016), bolha, 8)

    def leaf(u, v, side):
        taper = math.sin(max(0.04, u) * math.pi) ** 0.7
        x = -0.07 + u * 0.07
        y = 0.028 + (v - 0.5) * 0.04 * taper
        z = 0.03 + 0.01 * math.sin(u * math.pi) + (0.0012 if side > 0 else -0.0012)
        return (x, y, z)

    sheet("folha", 20, 14, leaf, folha, 0.0015, True)
    tube("peciolo", [(-0.04, 0.012, 0.028), (-0.062, 0.026, 0.034)], [0.0013, 0.00055], folha, 6, None, 2, True)
    tube("nervura", [leaf(0.06, 0.5, 1), leaf(0.94, 0.5, 1)], [0.0007, 0.00022], folha, 4, None, 2, True)
    for i, v in enumerate((0.28, 0.72)):
        tube(f"nervL{i}", [leaf(0.3, 0.5, 1), leaf(0.7, v, 1)], [0.0004, 0.00014], folha, 4, None, 2, True)
    for obj in list(bpy.context.scene.objects):
        if obj.type == "MESH":
            obj.rotation_euler[0] += 0.42
            apply_xf(obj)


def make_gel():
    gel = mat("gel", (0.06, 0.42, 0.2), 0.0, 0.08, trans=0.62, coat=0.42, sss=0.28, ior=1.34, alpha=0.78)
    nucleo = mat("nucleo_gel", (0.22, 0.72, 0.38), 0.0, 0.16, emit=0.7, trans=0.2)
    bolha = mat("bolha_gel", (0.62, 0.9, 0.7), 0.0, 0.04, trans=0.55, coat=0.75, alpha=0.45)

    def slime(u, ang):
        lat = (u - 0.5) * math.pi
        r = 0.026 * math.cos(lat)
        z = 0.034 + 0.032 * math.sin(lat)
        lobe = 1.0
        lobe += 0.55 * max(0.0, math.cos(ang - 0.4)) ** 1.4
        lobe += 0.42 * max(0.0, math.cos(ang + 2.1)) ** 1.5
        lobe += 0.34 * max(0.0, math.cos(ang - 2.8)) ** 1.45
        lobe += 0.18 * math.sin(ang * 4.0 + u * 5.0)
        x = math.cos(ang) * r * lobe * 1.08
        y = math.sin(ang) * r * lobe * 0.92
        if u < 0.22:
            z = 0.008 + u * 0.04
            x *= 1.18
            y *= 1.12
        return (x, y, z)

    body = loft("gel", 30, 30, slime, gel, True, False)
    roughen(body, 0.0014, 5.4, 1.5)
    ball("nucleo", (0.0, -0.004, 0.036), (0.013, 0.011, 0.014), nucleo, 16)
    for i, loc in enumerate((
        (0.018, 0.012, 0.036), (-0.016, 0.01, 0.034), (0.01, -0.016, 0.028),
        (-0.008, -0.006, 0.04), (0.022, -0.008, 0.03), (-0.02, -0.012, 0.026),
        (0.006, 0.016, 0.034), (0.012, 0.004, 0.024), (-0.004, 0.008, 0.038),
    )):
        r = 0.0034 + (i % 3) * 0.0011
        ball(f"bolha{i}", loc, (r, r * 0.9, r * 0.82), bolha, 10)
    tube("pseudopodeA", [(0.03, -0.01, 0.02), (0.052, -0.024, 0.014), (0.07, -0.03, 0.01), (0.078, -0.028, 0.008)],
         [0.012, 0.008, 0.005, 0.0032], gel, 12, None, 3, True)
    tube("pseudopodeB", [(-0.028, 0.018, 0.018), (-0.05, 0.034, 0.012), (-0.066, 0.03, 0.008)],
         [0.01, 0.006, 0.003], gel, 10, None, 3, True)
    tube("pseudopodeC", [(0.008, 0.03, 0.018), (0.014, 0.05, 0.012), (0.008, 0.064, 0.008)],
         [0.008, 0.005, 0.0026], gel, 10, None, 3, True)
    tube("pseudopodeD", [(-0.01, -0.03, 0.016), (-0.018, -0.048, 0.01), (-0.012, -0.06, 0.007)],
         [0.007, 0.004, 0.0022], gel, 10, None, 3, True)
    ball("pingo", (0.08, -0.028, 0.007), (0.007, 0.006, 0.005), gel, 10)


def make_veneno():
    membrana = mat("bolsa", (0.3, 0.42, 0.07), 0.0, 0.16, trans=0.28, coat=0.36, sss=0.34)
    fluido = mat("fluido", (0.36, 0.52, 0.07), 0.0, 0.1, trans=0.34, emit=0.12)
    ducto = mat("ducto", (0.42, 0.48, 0.16), 0.0, 0.3, sss=0.16)
    gota = mat("gota_v", (0.55, 0.7, 0.1), 0.0, 0.04, trans=0.55, coat=0.7)
    veia = mat("veia_v", (0.14, 0.24, 0.04), 0.0, 0.32)
    presa = mat("presa_v", (0.78, 0.7, 0.46), 0.02, 0.16, coat=0.34)
    gengiva = mat("gengiva_v", (0.42, 0.16, 0.12), 0.0, 0.4, sss=0.3)

    def sac(u, ang):
        # glândula pendurada: colo estreito em cima, bojo embaixo
        z = 0.028 + u * 0.07
        if u < 0.38:
            rad = 0.03 * math.sin((u / 0.38) * math.pi * 0.5) ** 0.75
        elif u < 0.72:
            rad = 0.03 - 0.008 * ((u - 0.38) / 0.34)
        else:
            rad = 0.022 * max(0.12, 1.0 - ((u - 0.72) / 0.28) ** 0.7)
        wobble = 1.0 + 0.05 * math.sin(ang * 3.0 + u * 5.0)
        return (
            math.cos(ang) * rad * wobble * 1.08 + 0.004 * math.sin(u * 3.0),
            math.sin(ang) * rad * wobble * 0.86,
            z,
        )

    body = loft("bolsa", 56, 48, sac, membrana, True, True)
    roughen(body, 0.00028, 11, 1.1)
    ball("fluido", (0.002, -0.002, 0.05), (0.018, 0.015, 0.02), fluido, 18)
    tube("pescoco", [
        (0.0, 0.0, 0.096), (0.002, 0.002, 0.108), (-0.002, 0.0, 0.118),
    ], [0.007, 0.005, 0.004], ducto, 12, None, 3, True)
    blob("goma", (0.0, -0.004, 0.12), (0.016, 0.01, 0.007), gengiva, [
        (0.16, -0.1, 0.08, 0.12, 0.2),
    ], 1.3, 14)
    tube("presaE", [
        (-0.012, -0.01, 0.118), (-0.02, -0.02, 0.092), (-0.024, -0.024, 0.064), (-0.02, -0.02, 0.04),
    ], [0.0064, 0.0044, 0.0022, 0.00032], presa, 16, fang_section, 4, True)
    tube("presaD", [
        (0.012, -0.01, 0.116), (0.022, -0.02, 0.09), (0.026, -0.024, 0.062), (0.022, -0.02, 0.038),
    ], [0.006, 0.004, 0.002, 0.00028], presa, 16, fang_section, 4, True)
    def bead(u, ang):
        rad = 0.0046 * math.sin(max(0.06, u) * math.pi) ** 0.65
        if u < 0.28:
            rad = 0.0022 + u * 0.006
        if u > 0.78:
            rad *= max(0.1, (1.0 - u) / 0.22)
        return (0.004 + math.cos(ang) * rad, -0.008 + math.sin(ang) * rad, 0.028 - u * 0.02)

    loft("gota", 16, 14, bead, gota, True, True)
    for i in range(8):
        ang = -0.9 + i * 0.24
        tube(f"veia{i}", [
            (math.sin(ang) * 0.004, -0.012, 0.078),
            (math.sin(ang) * 0.02, -0.018, 0.056),
            (math.sin(ang) * 0.012, -0.014, 0.038),
        ], [0.0011, 0.0007, 0.00022], veia, 4, None, 2, True)


def make_espectro():
    veu = mat("veu", (0.34, 0.22, 0.58), 0.0, 0.22, trans=0.4, emit=0.28, alpha=0.7, coat=0.12)
    veu2 = mat("veu2", (0.46, 0.32, 0.7), 0.0, 0.18, trans=0.36, emit=0.34, alpha=0.55)
    nucleo = mat("nucleo_esp", (0.7, 0.56, 0.96), 0.0, 0.08, emit=1.6, trans=0.2)
    fio = mat("fio_esp", (0.5, 0.38, 0.8), 0.0, 0.16, emit=0.42, alpha=0.65, trans=0.28)
    olho = mat("olho_esp", (0.86, 0.8, 1.0), 0.0, 0.08, emit=1.1)

    def shroud(u, ang):
        # manto com volume: barra rasgada, ombros largos e capuz fundo
        z = 0.016 + u * 0.148
        if u < 0.16:
            rad = 0.018 + 0.028 * (u / 0.16)
        elif u < 0.48:
            rad = 0.046 - 0.002 * ((u - 0.16) / 0.32)
        elif u < 0.72:
            rad = 0.044 - 0.008 * ((u - 0.48) / 0.24)
        else:
            rad = 0.036 * max(0.28, 1.0 - (u - 0.72) / 0.28)
        tear = 0.0
        if u < 0.28:
            tear = 0.018 * abs(math.sin(ang * 3.2 + 0.5)) * (0.28 - u) / 0.28
        hood = 0.0
        if u > 0.68:
            hood = 0.016 * max(0.0, -math.sin(ang)) * ((u - 0.68) / 0.32)
        fold = 0.005 * math.sin(ang * 5.0 + u * 7.0)
        shoulder = 0.008 * max(0.0, abs(math.cos(ang)) - 0.35) if 0.42 < u < 0.62 else 0.0
        return (
            math.cos(ang) * (rad + fold + shoulder),
            math.sin(ang) * rad * 0.82 - hood,
            z - tear,
        )

    body = loft("manto", 40, 36, shroud, veu, True, False)
    roughen(body, 0.0008, 9, 1.4)

    def hood(u, ang):
        rad = 0.03 * math.sin(max(0.06, min(0.94, u)) * math.pi) ** 0.5
        brim = 0.01 * max(0.0, -math.sin(ang)) * (1.0 - u)
        return (
            math.cos(ang) * rad,
            -0.006 + math.sin(ang) * rad * 0.78 - brim,
            0.112 + u * 0.038,
        )

    loft("capuz", 24, 28, hood, veu2, True, True)
    ball("nucleo", (0.0, -0.008, 0.078), (0.013, 0.011, 0.016), nucleo, 16)
    sombra = mat("sombra_esp", (0.06, 0.03, 0.12), 0.0, 0.45, emit=0.04)
    ball("vao", (0.0, -0.024, 0.124), (0.018, 0.012, 0.016), sombra, 14)
    ball("olhoE", (-0.009, -0.032, 0.124), (0.0048, 0.003, 0.004), olho, 10)
    ball("olhoD", (0.009, -0.032, 0.124), (0.0048, 0.003, 0.004), olho, 10)
    for i in range(8):
        ang = -1.1 + i * 0.32
        tube(f"farrapo{i}", [
            (math.sin(ang) * 0.02, -0.01, 0.03),
            (math.sin(ang) * 0.028, -0.016, 0.014),
            (math.sin(ang + 0.2) * 0.024, -0.012, 0.002),
        ], [0.0034, 0.0018, 0.0002], fio, 6, None, 3, True)
    for i, side in enumerate((-1, 1)):
        tube(f"braco{i}", [
            (side * 0.02, -0.004, 0.08),
            (side * 0.04, -0.012, 0.06),
            (side * 0.05, -0.008, 0.036),
            (side * 0.042, -0.002, 0.018),
        ], [0.006, 0.004, 0.0024, 0.0004], veu2, 8, None, 3, True)


def make_brasa():
    carvao = mat("carvao", (0.02, 0.016, 0.013), 0.0, 0.92, bump=0.7, bump_scale=10)
    fenda = mat("fenda", (0.95, 0.28, 0.03), 0.0, 0.3, emit=3.2)
    chama = mat("chama", (0.92, 0.32, 0.04), 0.0, 0.28, emit=0.45, trans=0.12, alpha=0.88)
    cinza = mat("cinza", (0.22, 0.18, 0.14), 0.0, 0.8)
    nucleo = mat("nucleo_brasa", (0.95, 0.46, 0.08), 0.0, 0.22, emit=2.4)

    pieces = (
        ("brasaA", (0.0, 0.0, 0.018), 0.026, 1.4),
        ("brasaB", (0.022, -0.01, 0.014), 0.016, 2.8),
        ("brasaC", (-0.02, 0.012, 0.013), 0.015, 3.6),
        ("brasaD", (0.006, 0.016, 0.016), 0.013, 4.4),
        ("brasaE", (-0.008, -0.014, 0.012), 0.012, 5.2),
        ("brasaF", (0.012, 0.004, 0.022), 0.011, 6.1),
    )
    for name, loc, radius, seed in pieces:
        rock(name, loc, radius, carvao, seed, 2)
    cracks = [
        [(-0.018, 0.004, 0.03), (-0.004, 0.01, 0.036), (0.012, 0.002, 0.034), (0.02, -0.006, 0.028)],
        [(0.004, -0.012, 0.026), (0.008, -0.002, 0.034), (0.002, 0.012, 0.032)],
        [(-0.012, 0.012, 0.026), (-0.002, 0.004, 0.034), (0.01, 0.014, 0.028)],
        [(0.016, -0.004, 0.024), (0.022, 0.004, 0.03), (0.018, 0.012, 0.026)],
        [(-0.006, -0.01, 0.028), (0.0, -0.004, 0.034), (0.006, 0.006, 0.03)],
    ]
    for i, pts in enumerate(cracks):
        tube(f"fenda{i}", pts, [0.002, 0.0028, 0.0018, 0.0008][:len(pts)], fenda, 5, None, 2, True)
    ball("nucleo", (0.002, 0.0, 0.03), (0.006, 0.005, 0.004), nucleo, 10)
    nucleo_chama = mat("nucleo_chama_b", (0.98, 0.72, 0.18), 0.0, 0.12, emit=2.8, trans=0.2, alpha=0.7)
    flame_card("chamaA", (-0.008, 0.002, 0.03), 0.055, 0.012, 0.006, chama, 0.2)
    flame_card("chamaB", (0.008, -0.003, 0.03), 0.068, 0.013, -0.005, chama, 1.1)
    flame_card("chamaC", (0.0, 0.006, 0.03), 0.046, 0.01, 0.003, chama, 2.0)
    flame_card("chamaD", (-0.002, -0.006, 0.03), 0.038, 0.008, 0.002, chama, 2.8)
    flame_card("nucleoA", (0.0, 0.0, 0.032), 0.036, 0.006, 0.001, nucleo_chama, 0.6)
    flame_card("nucleoB", (0.004, -0.002, 0.032), 0.028, 0.005, -0.001, nucleo_chama, 1.7)
    ball("cinzaA", (0.034, 0.016, 0.003), (0.005, 0.004, 0.0016), cinza, 8, False)
    ball("cinzaB", (-0.032, -0.014, 0.003), (0.0045, 0.0036, 0.0016), cinza, 8, False)


def make_luz():
    folha = mat("folha_luz", (0.1, 0.28, 0.08), 0.0, 0.42, sss=0.22, bump=0.22)
    nerv = mat("nerv_luz", (0.09, 0.24, 0.06), 0.0, 0.42)
    orvalho = mat("orvalho", (0.86, 0.76, 0.3), 0.0, 0.03, trans=0.8, coat=0.88, emit=0.32, ior=1.33)
    brilho = mat("brilho", (0.94, 0.88, 0.52), 0.0, 0.06, emit=1.3)

    def leaf(u, v, side):
        x = (u - 0.5) * 0.162
        taper = math.sin(max(0.02, u) * math.pi) ** 0.68
        serr = 0.005 * math.sin(v * 30.0) * (0.28 + 0.72 * u)
        y = (v - 0.5) * 0.086 * (0.22 + 0.78 * taper) + serr * (1 if v > 0.5 else -1)
        z = 0.018 + 0.012 * math.sin(u * math.pi) + 0.0034 * math.cos((v - 0.5) * math.pi)
        if side < 0:
            z -= 0.0014
        return (x, y, z)

    sheet("folha", 32, 18, leaf, folha, 0.0014, True)
    tube("nervura", [leaf(0.04, 0.5, 1), leaf(0.5, 0.5, 1), leaf(0.97, 0.5, 1)],
         [0.0009, 0.0007, 0.00026], nerv, 6, None, 2, True)
    for i, v in enumerate((0.24, 0.36, 0.64, 0.76)):
        tube(f"nerv{i}", [leaf(0.3, 0.5, 1), leaf(0.6, v, 1)], [0.0004, 0.00016], nerv, 4, None, 2, True)
    drops = ((0.28, 0.48, 0.012), (0.5, 0.62, 0.009), (0.68, 0.38, 0.008), (0.4, 0.3, 0.007), (0.58, 0.52, 0.006))
    for i, (u, v, r) in enumerate(drops):
        x, y, z = leaf(u, v, 1)
        # gota achatada, com menisco, sem parecer ovo
        ball(f"gota{i}", (x, y, z + r * 0.42), (r, r * 0.94, r * 0.62), orvalho, 16)
        ball(f"faisca{i}", (x - r * 0.22, y + r * 0.12, z + r * 0.78), (r * 0.16, r * 0.14, r * 0.12), brilho, 8)
    tube("caule", [leaf(0.02, 0.5, 1), (-0.1, 0.0, 0.012)], [0.0014, 0.0007], nerv, 6, None, 2, True)


def make_raio():
    fulgurito = mat("fulgurito", (0.18, 0.38, 0.78), 0.04, 0.12, emit=0.6, trans=0.28, coat=0.4)
    nucleo = mat("nucleo_raio", (0.46, 0.68, 0.94), 0.0, 0.08, emit=1.5)
    pedra = mat("pedra_raio", (0.14, 0.14, 0.16), 0.0, 0.78, bump=0.4)
    chamusco = mat("chamusco", (0.035, 0.03, 0.03), 0.0, 0.88)
    vidro = mat("vidro_raio", (0.52, 0.72, 0.92), 0.0, 0.04, trans=0.66, emit=0.38, coat=0.4)

    chunk("base", (0.0, 0.0, 0.012), (0.03, 0.024, 0.014), pedra, 4.2)
    chunk("baseB", (0.016, -0.01, 0.01), (0.016, 0.013, 0.01), pedra, 5.1)
    chunk("baseC", (-0.014, 0.012, 0.009), (0.014, 0.012, 0.009), pedra, 6.2)
    ball("marca", (0.0, 0.0, 0.02), (0.012, 0.01, 0.003), chamusco, 12)
    path = [
        (0.0, 0.0, 0.024), (0.016, -0.004, 0.046), (-0.012, 0.006, 0.068),
        (0.018, -0.002, 0.09), (-0.008, 0.004, 0.112), (0.014, -0.006, 0.134),
        (0.002, 0.002, 0.156),
    ]
    tube("fulgurito", path, [0.009, 0.008, 0.007, 0.006, 0.0046, 0.003, 0.0004], fulgurito, 8,
         lambda ang, t: (math.cos(ang) * (0.7 + 0.18 * math.sin(ang * 3.0 + t * 8.0)),
                         math.sin(ang) * (0.55 + 0.12 * math.cos(ang * 2.0))), 4, False)
    tube("nucleo", path, [0.0034, 0.003, 0.0026, 0.0022, 0.0016, 0.001, 0.0002], nucleo, 6, None, 3, True)
    tube("ramoA", [path[2], (path[2][0] - 0.018, path[2][1] + 0.01, path[2][2] + 0.016),
                   (path[2][0] - 0.028, path[2][1] + 0.014, path[2][2] + 0.028)],
         [0.004, 0.0022, 0.0003], vidro, 6, None, 3, False)
    tube("ramoB", [path[3], (path[3][0] + 0.016, path[3][1] - 0.008, path[3][2] + 0.012),
                   (path[3][0] + 0.026, path[3][1] - 0.01, path[3][2] + 0.02)],
         [0.0034, 0.0018, 0.00025], fulgurito, 6, None, 3, False)
    tube("ramoC", [path[4], (path[4][0] - 0.012, path[4][1] + 0.006, path[4][2] + 0.014)],
         [0.0026, 0.0003], vidro, 6, None, 3, False)
    crystal("baseLasca", (0.012, -0.01, 0.02), 0.02, 0.004, vidro, (0.3, 0.2, 0.4), 0.34, 5)


def make_casca():
    casca = mat("casca", (0.1, 0.055, 0.025), 0.0, 0.84, bump=0.7, bump_scale=7)
    cerne = mat("cerne", (0.48, 0.3, 0.14), 0.0, 0.5, bump=0.28, bump_scale=16)
    liquen = mat("liquen", (0.16, 0.28, 0.1), 0.0, 0.7, bump=0.3)
    fibra = mat("fibra", (0.3, 0.18, 0.08), 0.0, 0.7)

    def bark(u, v, side):
        x = (u - 0.5) * 0.164
        y = (v - 0.5) * 0.114
        if u < 0.06 or u > 0.94 or v < 0.06 or v > 0.94:
            x += 0.01 * math.sin(v * 19.0)
            y += 0.008 * math.sin(u * 15.0)
        curve_z = 0.022 * math.sin(u * math.pi)
        crack = 0.0
        for k, freq in ((0, 3.6), (1, 7.2), (2, 12.4), (3, 19.0)):
            crack -= 0.011 * max(0.0, math.sin(v * freq + u * (1.6 + k))) ** 4
        ridge = 0.014 * abs(math.sin(u * 4.6 + v * 1.3 + math.sin(v * 10.0)))
        z = 0.02 + curve_z + crack + ridge
        if side < 0:
            z -= 0.013
        return (x, y, z)

    placa = sheet("placa", 40, 28, bark, casca, 0.013, True)
    roughen(placa, 0.0015, 12, 1.5)
    sheet("cerne", 18, 14, lambda u, v, side: (
        (u - 0.5) * 0.116,
        (v - 0.5) * 0.078,
        0.005 + 0.0038 * math.sin(v * 16.0) + (0.002 if side > 0 else 0),
    ), cerne, 0.0032, True)
    for i in range(8):
        tube(f"lasca{i}", [
            (-0.054 + i * 0.018, 0.052, 0.032),
            (-0.04 + i * 0.018, 0.066, 0.04),
            (-0.028 + i * 0.016, 0.074, 0.028),
        ], [0.0028, 0.0018, 0.00045], fibra, 5, None, 2, True)
    for i, loc in enumerate(((0.044, -0.022, 0.038), (-0.036, 0.02, 0.036), (0.012, 0.032, 0.04))):
        patch = blob(f"liquen{i}", loc, (0.014, 0.01, 0.003), liquen, [
            (0.28, 0.18, 0.1, 0.16, 0.3), (-0.22, -0.1, 0.18, 0.12, 0.25),
        ], 2.0 + i, 12)
        roughen(patch, 0.00065, 16, 3.0 + i)


def make_quitina():
    casco = mat("quitina", (0.05, 0.26, 0.22), 0.22, 0.16, coat=0.7, bump=0.2, bump_scale=26)
    bordo = mat("bordo_q", (0.04, 0.16, 0.14), 0.14, 0.2, coat=0.4)
    poro = mat("poro", (0.035, 0.1, 0.08), 0.0, 0.38)
    cerda = mat("cerda", (0.12, 0.09, 0.05), 0.0, 0.5)
    ventre = mat("ventre_q", (0.12, 0.24, 0.2), 0.06, 0.32, coat=0.2)

    def elytron(u, v, side, sign):
        x = sign * (0.002 + u * 0.05)
        span = math.sin(max(0.03, u) * math.pi) ** 0.62
        y = (v - 0.4) * 0.126 * (0.32 + 0.68 * span)
        dome = 0.038 * math.sin(u * math.pi) * math.sin(max(0.04, v) * math.pi)
        groove = 0.0018 * math.sin(v * 24.0)
        z = 0.012 + dome + groove
        if side < 0:
            z -= 0.0036
        return (x, y, z)

    sheet("elitroE", 26, 22, lambda u, v, s: elytron(u, v, s, -1), casco, 0.0036, True)
    sheet("elitroD", 26, 22, lambda u, v, s: elytron(u, v, s, 1), casco, 0.0036, True)

    def pronotum(u, v, side):
        x = (u - 0.5) * 0.046
        y = -0.062 - v * 0.026
        z = 0.014 + 0.014 * math.sin(u * math.pi) * math.sin(v * math.pi)
        if side < 0:
            z -= 0.003
        return (x, y, z)

    sheet("pronoto", 16, 12, pronotum, casco, 0.003, True)
    ball("cabeca", (0.0, -0.09, 0.016), (0.012, 0.009, 0.007), bordo, 14)
    tube("mandE", [(-0.004, -0.096, 0.013), (-0.009, -0.108, 0.01)], [0.0015, 0.00028], bordo, 5, None, 2, True)
    tube("mandD", [(0.004, -0.096, 0.013), (0.009, -0.108, 0.01)], [0.0015, 0.00028], bordo, 5, None, 2, True)
    for i in range(16):
        sign = -1 if i < 8 else 1
        u = 0.18 + rnd(i, 1) * 0.64
        v = 0.18 + rnd(i, 2) * 0.62
        x, y, z = elytron(u, v, 1, sign)
        ball(f"poro{i}", (x, y, z + 0.0008), (0.0013, 0.0013, 0.00075), poro, 6)
        if i % 2 == 0:
            strand(f"cerda{i}", (x, y, z), (sign * 0.12, 0.08, 0.92), 0.005, 0.00028, cerda, 0.14, 4)
    for i, (sx, sy) in enumerate(((-1, -0.042), (1, -0.042), (-1, -0.006), (1, -0.006), (-1, 0.032), (1, 0.032))):
        tube(f"pata{i}", [
            (sx * 0.03, sy, 0.011),
            (sx * 0.05, sy + 0.01, 0.006),
            (sx * 0.06, sy + 0.014, 0.002),
        ], [0.0019, 0.0013, 0.00038], ventre, 6, None, 2, True)
    tube("antenaE", [(-0.005, -0.088, 0.018), (-0.013, -0.1, 0.024), (-0.009, -0.112, 0.02)],
         [0.00075, 0.0005, 0.0002], cerda, 5, None, 2, True)
    tube("antenaD", [(0.005, -0.088, 0.018), (0.013, -0.1, 0.024), (0.009, -0.112, 0.02)],
         [0.00075, 0.0005, 0.0002], cerda, 5, None, 2, True)


def make_escama():
    hide = mat("couro_escama", (0.22, 0.06, 0.045), 0.0, 0.56, bump=0.26, sss=0.12)
    escama = mat("escama", (0.62, 0.1, 0.06), 0.2, 0.14, coat=0.78, bump=0.08, bump_scale=32)
    quilha = mat("quilha", (0.76, 0.26, 0.08), 0.16, 0.12, coat=0.66)
    raiz = mat("raiz_escama", (0.3, 0.09, 0.05), 0.0, 0.46)

    def skin(u, v, side):
        x = (u - 0.5) * 0.162
        y = (v - 0.5) * 0.126
        if u < 0.06 or u > 0.94 or v < 0.06 or v > 0.94:
            x += 0.007 * math.sin(v * 20.0)
            y += 0.006 * math.sin(u * 17.0)
        z = 0.014 + 0.009 * math.sin(u * 5.0) * math.sin(v * 4.0)
        if side < 0:
            z -= 0.006
        return (x, y, z)

    sheet("pele", 22, 18, skin, hide, 0.006, True)

    def scale_plate(name, cx, cy, cz, yaw, size):
        def point(u, v, side):
            x = (u - 0.02) * size * 1.15
            width = size * 0.52 * math.sin(max(0.04, u) * math.pi) ** 0.7
            if u > 0.72:
                width *= (1.05 - u) / 0.33
            y = (v - 0.5) * width
            keel = 0.007 * math.sin(v * math.pi) * (1.0 - u * 0.4)
            z = cz + 0.0028 + keel + 0.008 * u
            if side < 0:
                z -= 0.0012
            xr = x * math.cos(yaw) - y * math.sin(yaw)
            yr = x * math.sin(yaw) + y * math.cos(yaw)
            return (cx + xr, cy + yr, z)
        sheet(name, 14, 10, point, escama, 0.0014, True)
        tube(name + "q", [
            (cx + math.cos(yaw) * size * 0.08, cy + math.sin(yaw) * size * 0.08, cz + 0.0075),
            (cx + math.cos(yaw) * size * 0.82, cy + math.sin(yaw) * size * 0.82, cz + 0.011),
        ], [0.0012, 0.00028], quilha, 5, None, 2, True)

    n = 0
    rows = ((0.14, 4, 0.0), (0.32, 5, 0.5), (0.5, 5, 0.0), (0.68, 5, 0.5), (0.86, 4, 0.0))
    for v, count, shift in rows:
        for i in range(count):
            u = 0.12 + (i + shift) * (0.74 / max(1, count))
            if u > 0.92:
                continue
            x, y, z = skin(u, v, 1)
            scale_plate(f"esc{n}", x, y, z, 0.12 * ((i % 2) - 0.5), 0.038)
            n += 1
    tube("raiz", [(-0.052, -0.034, 0.016), (-0.066, -0.044, 0.022)], [0.003, 0.0011], raiz, 8, None, 2, True)


def make_malha():
    aco = mat("aco", (0.62, 0.64, 0.68), 1.0, 0.18, coat=0.18, bump=0.04)
    rebite = mat("rebite", (0.38, 0.4, 0.44), 1.0, 0.28)
    couro = mat("couro_malha", (0.24, 0.13, 0.06), 0.0, 0.64, bump=0.28)
    fivela = mat("fivela_m", (0.52, 0.4, 0.16), 0.92, 0.24, coat=0.16)

    def pad(u, v, side):
        x = (u - 0.5) * 0.124
        y = (v - 0.5) * 0.106
        if u > 0.84 and v < 0.22:
            x -= 0.014
            y += 0.01
        if u < 0.08:
            y += 0.006 * math.sin(v * 16.0)
        z = 0.01 + 0.005 * math.sin(u * 4.0) + 0.003 * math.sin(v * 6.0)
        if side < 0:
            z -= 0.006
        return (x, y, z)

    sheet("forro", 18, 16, pad, couro, 0.006, True)
    rows, cols = 9, 10
    major, minor = 0.0064, 0.00115
    pitch_x, pitch_y = 0.0082, 0.0074
    for r in range(rows):
        for c in range(cols):
            if r == rows - 1 and c > 7:
                continue
            if c == 0 and r > 6:
                continue
            x = -0.048 + c * pitch_x + (pitch_x * 0.5 if r % 2 else 0)
            y = -0.038 + r * pitch_y
            if (r + c) % 2 == 0:
                rot = (0.12, 0.0, 0.06 * ((c % 3) - 1))
                z = 0.018
            else:
                rot = (math.pi / 2, 0.06, 0.1)
                z = 0.022
            torus(f"elo{r}_{c}", (x, y, z), major, minor, aco, rot, 16, 8)
    for i in range(5):
        ball(f"rebite{i}", (-0.052 + i * 0.028, 0.05, 0.016), (0.0019, 0.0019, 0.0014), rebite, 8)
    tube("tira", [(-0.06, -0.054, 0.012), (0.0, -0.06, 0.014), (0.054, -0.052, 0.012)],
         [0.0044, 0.005, 0.0044], couro, 8, None, 3, True)
    torus("fivela", (0.0, -0.062, 0.016), 0.0088, 0.0013, fivela, (1.15, 0, 0), 16, 8)
    box("lingueta", (0.0, -0.062, 0.016), (0.001, 0.0072, 0.001), fivela, bevel=0.25)


def make_cristal():
    quartzo = mat("quartzo", (0.34, 0.7, 0.82), 0.0, 0.03, trans=0.82, coat=0.46, emit=0.12, ior=1.54)
    nucleo = mat("nucleo_cristal", (0.44, 0.8, 0.92), 0.0, 0.05, emit=1.3, trans=0.38)
    matriz = mat("matriz", (0.18, 0.16, 0.14), 0.0, 0.8, bump=0.4)
    incluso = mat("incluso", (0.62, 0.84, 0.92), 0.0, 0.06, emit=0.65, trans=0.48)

    chunk("matriz", (-0.008, 0.004, 0.014), (0.032, 0.026, 0.016), matriz, 5.4)
    chunk("matrizB", (0.02, -0.014, 0.011), (0.02, 0.016, 0.012), matriz, 6.6)
    chunk("matrizC", (-0.022, -0.016, 0.01), (0.016, 0.014, 0.01), matriz, 7.3)
    specs = [
        ((0.0, 0.0, 0.018), 0.128, 0.016, (0.04, 0.02, 0.05)),
        ((0.022, 0.012, 0.016), 0.08, 0.0105, (0.38, -0.14, 0.42)),
        ((-0.022, 0.01, 0.015), 0.07, 0.01, (-0.32, 0.12, -0.34)),
        ((0.014, -0.018, 0.014), 0.054, 0.008, (0.46, 0.24, 0.7)),
        ((-0.014, -0.016, 0.013), 0.046, 0.0068, (-0.18, -0.34, 0.24)),
        ((0.006, 0.02, 0.014), 0.038, 0.0052, (0.16, 0.46, -0.16)),
        ((-0.004, -0.006, 0.016), 0.032, 0.0044, (0.28, -0.18, 0.48)),
    ]
    for i, (loc, h, r, rot) in enumerate(specs):
        crystal(f"prisma{i}", loc, h, r, quartzo, rot, 0.3)
    crystal("nucleo", (0.0, 0.0, 0.03), 0.07, 0.0062, nucleo, (0.04, 0.02, 0.05), 0.34)
    ball("incluso", (0.004, 0.002, 0.054), (0.003, 0.003, 0.004), incluso, 8)


# ---------------------------------------------------------------------------
# Relíquias
# ---------------------------------------------------------------------------

def make_galhardo():
    osso = mat("galhada", (0.74, 0.64, 0.44), 0.0, 0.34, bump=0.28, bump_scale=12, sss=0.12)
    ferro = mat("ferro", (0.14, 0.13, 0.12), 0.88, 0.32)
    placa = gold()
    vazio = mat("vazio_g", (0.04, 0.03, 0.025), 0.0, 0.5)
    madeira = mat("cerca", (0.28, 0.16, 0.07), 0.0, 0.58, bump=0.3)

    def skull_shape(u, ang):
        # crânio de cervo: caixa craniana, órbitas e focinho alongado
        z = 0.03 + u * 0.046
        if u < 0.28:
            rad = 0.012 + 0.012 * (u / 0.28)
        elif u < 0.62:
            rad = 0.024 + 0.004 * math.sin((u - 0.28) / 0.34 * math.pi)
        else:
            rad = 0.026 * max(0.18, 1.0 - (u - 0.62) / 0.38)
        front = max(0.0, -math.sin(ang))
        snout = 0.0
        if u < 0.5:
            snout = 0.028 * front * ((0.5 - u) / 0.5) ** 0.7
        cheek = 0.006 * abs(math.cos(ang)) * math.sin(u * math.pi)
        socket = 0.0
        if 0.42 < u < 0.68 and front > 0.15:
            socket = 0.007 * math.sin((u - 0.42) / 0.26 * math.pi) * front
        return (
            math.cos(ang) * (rad * 0.92 + cheek),
            math.sin(ang) * rad * 0.7 - snout + socket,
            z - 0.004 * front * (1.0 - u),
        )

    skull = loft("cranio", 36, 28, skull_shape, osso, True, True)
    pits(skull, 0.0007, 14, 1.8)
    roughen(skull, 0.0004, 11, 1.0)
    tube("focinho", [(0.0, -0.02, 0.038), (0.0, -0.04, 0.032), (0.0, -0.056, 0.028)],
         [0.01, 0.007, 0.0042], osso, 16, None, 3, True)
    ball("narinaE", (-0.0026, -0.058, 0.028), (0.002, 0.0015, 0.0016), vazio, 8)
    ball("narinaD", (0.0026, -0.058, 0.028), (0.002, 0.0015, 0.0016), vazio, 8)
    ball("orbitaE", (-0.013, -0.02, 0.05), (0.0064, 0.0036, 0.0054), vazio, 12)
    ball("orbitaD", (0.013, -0.02, 0.05), (0.0064, 0.0036, 0.0054), vazio, 12)
    tube("arcoE", [(-0.018, -0.012, 0.054), (-0.014, -0.022, 0.056), (-0.008, -0.02, 0.052)],
         [0.0016, 0.0018, 0.0012], osso, 8, None, 2, True)
    tube("arcoD", [(0.018, -0.012, 0.054), (0.014, -0.022, 0.056), (0.008, -0.02, 0.052)],
         [0.0016, 0.0018, 0.0012], osso, 8, None, 2, True)
    tube("mandibula", [(-0.014, -0.01, 0.026), (-0.006, -0.034, 0.02), (0.0, -0.046, 0.018),
                       (0.006, -0.034, 0.02), (0.014, -0.01, 0.026)],
         [0.0034, 0.0028, 0.0024, 0.0028, 0.0034], osso, 12, None, 3, True)
    for i, x in enumerate((-0.008, -0.004, 0.0, 0.004, 0.008)):
        tube(f"dente{i}", [(x, -0.036, 0.022), (x, -0.04, 0.016)], [0.0011, 0.00025], osso, 6, None, 2, True)

    def antler(prefix, sign):
        beam = tube(prefix, [
            (sign * 0.012, 0.004, 0.058),
            (sign * 0.028, 0.01, 0.1),
            (sign * 0.04, 0.002, 0.142),
            (sign * 0.03, 0.012, 0.18),
            (sign * 0.038, 0.006, 0.21),
        ], [0.009, 0.007, 0.005, 0.0028, 0.0005], osso, 16, horn_section, 5, True)
        roughen(beam, 0.00055, 12, 1.0 + sign)
        tube(prefix + "brow", [
            (sign * 0.02, 0.006, 0.078), (sign * 0.036, -0.006, 0.1), (sign * 0.03, -0.016, 0.118),
        ], [0.0036, 0.002, 0.0003], osso, 10, None, 3, True)
        tube(prefix + "bez", [
            (sign * 0.034, 0.006, 0.118), (sign * 0.052, 0.014, 0.142), (sign * 0.06, 0.01, 0.162),
        ], [0.0034, 0.0018, 0.0003], osso, 10, None, 3, True)
        tube(prefix + "trez", [
            (sign * 0.034, 0.004, 0.156), (sign * 0.05, -0.008, 0.176), (sign * 0.044, -0.012, 0.194),
        ], [0.0028, 0.0015, 0.00028], osso, 10, None, 3, True)
        tube(prefix + "coroa", [
            (sign * 0.032, 0.008, 0.188), (sign * 0.022, 0.016, 0.208), (sign * 0.028, 0.012, 0.22),
        ], [0.0022, 0.0012, 0.00022], osso, 8, None, 2, True)
        torus(prefix + "rosa", (sign * 0.014, 0.004, 0.06), 0.01, 0.0018, osso, (0.2, 0, 0), 16, 8)

    antler("galhoE", -1)
    antler("galhoD", 1)
    # lascas de cerca presas na galhada
    box("lascaE", (-0.028, 0.0, 0.1), (0.004, 0.003, 0.028), madeira, bevel=0.12)
    box("lascaD", (0.03, 0.002, 0.096), (0.004, 0.003, 0.026), madeira, bevel=0.12)
    torus("aroE", (-0.024, 0.002, 0.1), 0.012, 0.0016, placa, (1.1, 0.15, 0), 18, 8)
    torus("aroD", (0.026, 0.002, 0.096), 0.011, 0.0016, placa, (1.1, -0.12, 0), 18, 8)
    box("chapa", (0.0, -0.018, 0.03), (0.03, 0.003, 0.01), ferro, bevel=0.12)
    plinth(ferro, 0.032, 0.012)


def make_avo():
    jade = mat("jade", (0.1, 0.44, 0.26), 0.04, 0.14, coat=0.54, sss=0.24, bump=0.1)
    ouro = gold()
    perola = mat("perola", (0.86, 0.84, 0.76), 0.04, 0.08, coat=0.68, sss=0.16)
    nervura = mat("nervura_jade", (0.06, 0.28, 0.16), 0.02, 0.24)
    flor = mat("flor_jade", (0.82, 0.74, 0.66), 0.0, 0.26, sss=0.18)
    miolo = mat("miolo_flor", (0.66, 0.5, 0.14), 0.1, 0.28, coat=0.2)

    def pad(u, v, side):
        ang = v * math.tau
        rad = u * 0.078
        rad *= 0.9 + 0.1 * math.sin(ang * 12.0)
        if abs(((ang + 0.15) % (math.tau / 10.0)) - math.tau / 20.0) < 0.08 and u > 0.78:
            rad *= 0.78
        x = math.cos(ang) * rad
        y = math.sin(ang) * rad
        rim = 0.013 * max(0.0, u - 0.74) / 0.26
        z = 0.02 + 0.018 * (1.0 - u) + rim + 0.0024 * math.sin(ang * 10.0)
        if side < 0:
            z -= 0.005
        return (x, y, z)

    sheet("folha", 28, 48, pad, jade, 0.005, True)
    torus("aro", (0.0, 0.0, 0.014), 0.076, 0.0028, ouro, (0, 0, 0), 42, 8)
    torus("aro_int", (0.0, 0.0, 0.022), 0.062, 0.0013, ouro, (0, 0, 0), 36, 6)
    for i in range(14):
        ang = i / 14 * math.tau
        tube(f"nerv{i}", [(0, 0, 0.03), (math.cos(ang) * 0.058, math.sin(ang) * 0.058, 0.022)],
             [0.0012, 0.00035], nervura, 5, None, 2, True)
    for ring, count, reach, lift in ((0, 10, 0.02, 0.036), (1, 8, 0.012, 0.04)):
        for i in range(count):
            ang = i / count * math.tau + ring * 0.3
            def petal_pt(u, v, side, ang=ang, reach=reach, lift=lift):
                span = 0.007 * math.sin(max(0.05, u) * math.pi)
                x = math.cos(ang) * (0.006 + u * reach) - math.sin(ang) * (v - 0.5) * span * 2.0
                y = math.sin(ang) * (0.006 + u * reach) + math.cos(ang) * (v - 0.5) * span * 2.0
                z = lift + 0.01 * math.sin(u * math.pi) - 0.004 * u
                if side < 0:
                    z -= 0.001
                return (x, y, z)
            sheet(f"petala{ring}_{i}", 12, 8, petal_pt, flor, 0.001, True)
    ball("botao", (0.0, 0.0, 0.042), (0.006, 0.006, 0.0045), miolo, 12)
    for i in range(8):
        ang = i / 8 * math.tau
        ball(f"estame{i}", (math.cos(ang) * 0.005, math.sin(ang) * 0.005, 0.044), (0.0012, 0.0012, 0.002), miolo, 6)
    for i, loc in enumerate(((0.028, 0.012, 0.03), (-0.024, 0.016, 0.028), (0.01, -0.028, 0.029), (-0.012, -0.016, 0.028))):
        ball(f"perola{i}", loc, (0.0038, 0.0038, 0.003), perola, 10)
    for obj in list(bpy.context.scene.objects):
        if obj.type == "MESH":
            obj.rotation_euler[0] += 0.72
            apply_xf(obj)
    plinth(ouro, 0.03, 0.01)


def make_mask():
    terra = mat("terracota", (0.5, 0.24, 0.11), 0.0, 0.5, bump=0.34, bump_scale=12)
    pintura = mat("pintura", (0.06, 0.16, 0.34), 0.0, 0.38)
    ouro = gold()
    corda = mat("corda", (0.34, 0.2, 0.08), 0.0, 0.66)
    olho = mat("olho_mascara", (0.03, 0.025, 0.02), 0.0, 0.44)
    racha = mat("racha", (0.18, 0.09, 0.05), 0.0, 0.56)
    labio = mat("labio", (0.42, 0.16, 0.12), 0.0, 0.4, sss=0.16)

    def face(u, ang):
        # placa facial: testa larga, maçãs, queixo, órbitas fundas e nariz
        lat = (u - 0.5) * math.pi
        rx = 0.046 * math.cos(lat * 0.92) * (0.92 + 0.08 * math.cos(lat))
        z = 0.078 + 0.058 * math.sin(lat)
        front = max(0.0, math.cos(ang))
        sx = math.sin(ang)
        brow = 0.01 * front * math.exp(-((z - 0.108) ** 2) / 0.00018)
        cheek = 0.012 * front * math.exp(-((abs(sx) - 0.42) ** 2) / 0.05) * math.exp(-((z - 0.07) ** 2) / 0.0004)
        chin = 0.01 * front * math.exp(-((z - 0.032) ** 2) / 0.00016) * math.exp(-(sx ** 2) / 0.08)
        nose = 0.028 * front * math.exp(-((z - 0.068) ** 2) / 0.00028) * math.exp(-(sx ** 2) / 0.018)
        socket = 0.02 * front * (
            math.exp(-((sx + 0.34) ** 2) / 0.028) + math.exp(-((sx - 0.34) ** 2) / 0.028)
        ) * math.exp(-((z - 0.09) ** 2) / 0.00016)
        mouth = 0.008 * front * math.exp(-((z - 0.044) ** 2) / 0.00005) * math.exp(-(sx ** 2) / 0.06)
        y = -math.cos(ang) * (0.018 + brow + cheek + chin + nose) + socket + mouth
        if math.cos(ang) < 0.05:
            y = math.cos(ang) * 0.012
        return (sx * rx, y, z)

    obj = loft("rosto", 40, 42, face, terra, True, False)
    roughen(obj, 0.00055, 16, 2.0)
    ball("orbitaE", (-0.015, -0.028, 0.09), (0.009, 0.006, 0.0065), olho, 14)
    ball("orbitaD", (0.015, -0.028, 0.09), (0.009, 0.006, 0.0065), olho, 14)
    tube("nariz", [(0.0, -0.03, 0.084), (0.0, -0.05, 0.066), (0.0, -0.034, 0.052)],
         [0.004, 0.0085, 0.0034], terra, 14, None, 3, True)
    ball("asaE", (-0.007, -0.04, 0.056), (0.004, 0.003, 0.0026), terra, 8)
    ball("asaD", (0.007, -0.04, 0.056), (0.004, 0.003, 0.0026), terra, 8)
    tube("labioS", [(-0.014, -0.03, 0.046), (0.0, -0.036, 0.044), (0.014, -0.03, 0.046)],
         [0.002, 0.0028, 0.002], labio, 8, None, 2, True)
    tube("labioI", [(-0.012, -0.028, 0.038), (0.0, -0.034, 0.036), (0.012, -0.028, 0.038)],
         [0.0016, 0.0024, 0.0016], labio, 8, None, 2, True)
    ball("boca", (0.0, -0.032, 0.041), (0.009, 0.003, 0.0028), olho, 10)
    tube("sobrancelha", [(-0.028, -0.026, 0.102), (0.0, -0.034, 0.108), (0.028, -0.026, 0.102)],
         [0.0024, 0.0032, 0.0024], pintura, 6, None, 2, True)
    torus("filete", (0.0, -0.004, 0.074), 0.044, 0.0016, ouro, (1.22, 0, 0), 34, 8)
    tube("racha", [(0.012, -0.026, 0.098), (0.018, -0.024, 0.074), (0.012, -0.022, 0.05)],
         [0.0006, 0.0009, 0.00032], racha, 4, None, 2, True)
    tube("cordao", [(-0.03, 0.0, 0.128), (-0.034, 0.006, 0.142), (-0.022, 0.004, 0.15)],
         [0.0012, 0.0012, 0.0006], corda, 6, None, 3, True)
    ball("conta", (-0.022, 0.004, 0.15), (0.0026, 0.0026, 0.0026), ouro, 8)
    tube("orelhaE", [(-0.04, -0.004, 0.086), (-0.05, -0.002, 0.09), (-0.046, 0.0, 0.078)],
         [0.004, 0.003, 0.002], terra, 8, None, 2, True)
    tube("orelhaD", [(0.04, -0.004, 0.086), (0.05, -0.002, 0.088), (0.046, 0.0, 0.076)],
         [0.004, 0.003, 0.002], terra, 8, None, 2, True)
    ball("pupilaE", (-0.015, -0.034, 0.09), (0.0034, 0.002, 0.0034), pintura, 8)
    ball("pupilaD", (0.015, -0.034, 0.09), (0.0034, 0.002, 0.0034), pintura, 8)
    tube("marcaE", [(-0.026, -0.028, 0.074), (-0.02, -0.034, 0.06), (-0.024, -0.028, 0.048)],
         [0.0013, 0.0017, 0.0008], pintura, 5, None, 2, True)
    tube("marcaD", [(0.026, -0.028, 0.074), (0.02, -0.034, 0.06), (0.024, -0.028, 0.048)],
         [0.0013, 0.0017, 0.0008], pintura, 5, None, 2, True)
    # a face precisa olhar para a câmera de estúdio
    for obj in list(bpy.context.scene.objects):
        if obj.type == "MESH":
            obj.rotation_euler[2] += 0.64
            apply_xf(obj)
    plinth(ouro, 0.028, 0.01)


def make_lake_tear():
    prata = silver()
    perola = mat("lagrima", (0.62, 0.78, 0.88), 0.02, 0.04, trans=0.62, coat=0.8, sss=0.12, ior=1.42)
    fita = mat("fita", (0.08, 0.12, 0.28), 0.0, 0.34, coat=0.22)
    gota = mat("orvalho_lago", (0.66, 0.82, 0.94), 0.0, 0.03, trans=0.74, coat=0.84)
    nucleo = mat("nucleo_lagrima", (0.4, 0.66, 0.86), 0.0, 0.06, emit=0.4, trans=0.36)

    def tear(u, ang):
        # lágrima de joia: bojo baixo e ponta alta
        z = 0.024 + u * 0.1
        if u < 0.38:
            t = u / 0.38
            rad = 0.03 * math.sin(t * math.pi * 0.5) ** 0.58
        else:
            t = (u - 0.38) / 0.62
            rad = 0.03 * max(0.01, max(0.0, 1.0 - t) ** 1.55)
        facet = 1.0 + 0.03 * math.cos(ang * 8.0)
        return (math.cos(ang) * rad * facet, math.sin(ang) * rad * facet * 0.94, z)

    body = loft("lagrima", 52, 40, tear, perola, True, True)
    roughen(body, 0.00025, 8, 0.4)
    ball("nucleo", (0.0, -0.002, 0.048), (0.01, 0.009, 0.014), nucleo, 16)
    for i in range(6):
        ang = i / 6 * math.tau + 0.2
        tube(f"garra{i}", [
            (math.cos(ang) * 0.018, math.sin(ang) * 0.016, 0.026),
            (math.cos(ang) * 0.028, math.sin(ang) * 0.026, 0.042),
            (math.cos(ang) * 0.016, math.sin(ang) * 0.014, 0.06),
        ], [0.0018, 0.0013, 0.0004], prata, 8, None, 2, True)
    torus("cravacao", (0.0, 0.0, 0.028), 0.02, 0.0018, prata, (0, 0, 0), 24, 8)
    torus("colar", (0.0, 0.0, 0.122), 0.007, 0.0014, prata, (0, 0, 0), 18, 7)
    for i in range(5):
        torus(f"elo{i}", (0.0, 0.0, 0.13 + i * 0.007), 0.0042, 0.0009, prata,
              (1.2 if i % 2 == 0 else 0.2, 0, 0), 12, 6)
    tube("fita", [(0.0, 0.0, 0.164), (-0.012, 0.008, 0.176), (0.004, 0.014, 0.184)],
         [0.002, 0.0028, 0.001], fita, 6, None, 3, True)
    ball("orvalho", (0.014, -0.012, 0.04), (0.0028, 0.0024, 0.0034), gota, 10)
    plinth(prata, 0.026, 0.01)


def make_spur():
    aco = mat("aco_espora", (0.52, 0.54, 0.58), 1.0, 0.2, coat=0.16)
    ouro = gold()
    couro = mat("couro_espora", (0.18, 0.08, 0.045), 0.0, 0.58, bump=0.24)
    sombra = mat("sombra", (0.05, 0.03, 0.1), 0.0, 0.3, emit=0.22)
    gema = mat("gema_e", (0.38, 0.18, 0.64), 0.08, 0.06, trans=0.38, coat=0.48, emit=0.14)

    # espora de perfil: calcanhar, haste e roseta
    tube("haste", [(0.0, 0.028, 0.04), (0.0, 0.0, 0.044), (0.0, -0.036, 0.046)],
         [0.005, 0.0038, 0.0024], aco, 12, None, 4, True)
    torus("calcanhar", (0.0, 0.03, 0.04), 0.018, 0.0024, aco, (1.2, 0, 0), 20, 8)
    lathe("cubo", [(0.0, 0.0), (0.008, 0.0), (0.009, 0.004), (0.005, 0.007), (0.0, 0.007)], aco, 16)
    bpy.data.objects["cubo"].location = (0.0, -0.04, 0.046)
    bpy.data.objects["cubo"].rotation_euler = (1.2, 0, 0)
    apply_xf(bpy.data.objects["cubo"])
    for i in range(8):
        ang = i / 8 * math.tau
        tube(f"ponta{i}", [
            (math.cos(ang) * 0.008, -0.042, 0.046 + math.sin(ang) * 0.008),
            (math.cos(ang) * 0.02, -0.05, 0.046 + math.sin(ang) * 0.02),
        ], [0.0016, 0.00028], aco if i % 2 == 0 else ouro, 5, None, 2, False)
    ball("gema", (0.0, -0.044, 0.046), (0.004, 0.0024, 0.004), gema, 10)

    def strap(u, v, side):
        x = (u - 0.5) * 0.07
        y = 0.028 + (v - 0.5) * 0.016
        z = 0.036 + 0.01 * math.sin(u * math.pi)
        if side < 0:
            z -= 0.0024
        return (x, y, z)

    sheet("correia", 14, 8, strap, couro, 0.0024, True)
    torus("fivela", (0.03, 0.028, 0.04), 0.007, 0.0011, ouro, (0.2, 1.2, 0), 14, 7)
    ball("sombra", (0.0, 0.0, 0.012), (0.012, 0.008, 0.003), sombra, 10)
    plinth(aco, 0.026, 0.01)


def make_bell():
    marmore = mat("marmore", (0.8, 0.78, 0.72), 0.02, 0.24, coat=0.24, bump=0.1, bump_scale=8)
    ouro = gold()
    badalo = mat("badalo", (0.48, 0.4, 0.22), 0.8, 0.26)
    madeira = mat("jugo", (0.22, 0.13, 0.055), 0.0, 0.5, bump=0.18)
    veio = mat("veio_marmore", (0.64, 0.62, 0.56), 0.0, 0.32)

    lathe("sino", [
        (0.0, 0.118), (0.006, 0.114), (0.01, 0.104), (0.014, 0.09),
        (0.018, 0.074), (0.024, 0.058), (0.032, 0.042), (0.04, 0.026),
        (0.046, 0.016), (0.044, 0.01), (0.036, 0.008), (0.0, 0.008),
    ], marmore, 48, 0.008, 0.22)
    torus("labio", (0.0, 0.0, 0.012), 0.04, 0.0028, ouro, (0, 0, 0), 36, 8)
    torus("cinta", (0.0, 0.0, 0.052), 0.027, 0.0018, ouro, (0, 0, 0), 32, 7)
    torus("friso", (0.0, 0.0, 0.072), 0.02, 0.0012, ouro, (0, 0, 0), 28, 6)
    tube("haste_badalo", [(0.0, 0.0, 0.084), (0.0, 0.0, 0.034)], [0.0015, 0.0015], badalo, 8, None, 2, True)
    ball("badalo", (0.0, 0.0, 0.024), (0.0065, 0.0065, 0.0075), badalo, 12)
    box("jugo", (0.0, 0.0, 0.118), (0.034, 0.007, 0.007), madeira, bevel=0.2)
    torus("argola", (0.0, 0.0, 0.13), 0.0088, 0.0015, ouro, (1.2, 0, 0), 16, 8)
    for i in range(14):
        ang = i / 14 * math.tau
        ball(f"rebite{i}", (math.cos(ang) * 0.034, math.sin(ang) * 0.034, 0.016), (0.0015, 0.0015, 0.0015), ouro, 6)
    tube("veio", [(-0.01, -0.02, 0.042), (0.0, -0.028, 0.058), (0.012, -0.02, 0.074)],
         [0.0005, 0.0007, 0.00032], veio, 4, None, 2, True)
    plinth(ouro, 0.028, 0.01)


def make_lungs():
    basalto = mat("basalto", (0.09, 0.07, 0.07), 0.12, 0.48, bump=0.42, bump_scale=11)
    magma = mat("magma", (0.98, 0.3, 0.04), 0.0, 0.24, emit=2.6)
    bronze_m = bronze()
    ferro = mat("ferro_f", (0.1, 0.09, 0.08), 0.86, 0.32)

    def lobe(name, ox, tall, wide, deep, notch, seed):
        def lung(u, ang):
            # pulmão: base larga, ápice redondo, lado medial côncavo
            z = 0.032 + u * tall
            belly = math.sin(max(0.02, min(0.98, u)) * math.pi) ** 0.38
            rx = wide * belly * (1.12 - 0.22 * u)
            ry = deep * belly * 0.7
            if u < 0.12:
                k = 0.55 + 0.45 * (u / 0.12)
                rx *= k
                ry *= k
            if u > 0.88:
                k = 0.35 + 0.65 * ((1.0 - u) / 0.12)
                rx *= k
                ry *= k
            medial = 0.0
            if notch and math.cos(ang) > 0.15:
                medial = 0.42 * max(0.0, math.cos(ang)) * math.sin(u * math.pi)
            fissure = 0.1 * max(0.0, -math.sin(ang)) * math.sin(u * math.pi * 2.0) ** 2
            wobble = 1.0 + 0.03 * noise(math.cos(ang), math.sin(ang), u, seed)
            return (
                ox + math.cos(ang) * rx * wobble * (1.0 - medial),
                math.sin(ang) * ry * wobble * (1.0 - fissure),
                z,
            )
        obj = loft(name, 44, 36, lung, basalto, True, True)
        roughen(obj, 0.0007, 12, seed)
        pits(obj, 0.0009, 18, seed + 1.0)
        return obj

    lobe("lobuloE", -0.034, 0.1, 0.03, 0.02, True, 1.2)
    lobe("lobuloD", 0.036, 0.094, 0.028, 0.019, False, 2.4)
    tube("fissuraE", [(-0.034, -0.018, 0.09), (-0.03, -0.02, 0.06), (-0.036, -0.016, 0.04)],
         [0.0014, 0.002, 0.0008], magma, 5, None, 2, True)
    tube("fissuraD", [(0.036, -0.016, 0.08), (0.04, -0.018, 0.054), (0.032, -0.014, 0.036)],
         [0.0013, 0.0018, 0.0007], magma, 5, None, 2, True)
    tube("bronquioE", [(0.0, 0.0, 0.1), (-0.016, 0.002, 0.086), (-0.03, 0.0, 0.074)],
         [0.0046, 0.0034, 0.0024], bronze_m, 10, None, 3, True)
    tube("bronquioD", [(0.0, 0.0, 0.1), (0.016, 0.002, 0.084), (0.032, 0.0, 0.07)],
         [0.0046, 0.0034, 0.0024], bronze_m, 10, None, 3, True)
    tube("traqueia", [(0.0, 0.0, 0.1), (0.0, 0.002, 0.122), (0.002, 0.0, 0.142)],
         [0.0074, 0.0062, 0.005], bronze_m, 14, None, 4, True)
    for i in range(8):
        torus(f"anelT{i}", (0.0, 0.001, 0.106 + i * 0.0046), 0.0076, 0.0012, bronze_m, (0, 0, 0), 16, 6)
    lathe("diafragma", [(0.0, 0.016), (0.036, 0.018), (0.034, 0.024), (0.0, 0.024)], ferro, 28, 0.02, 0.4)
    plinth(ferro, 0.034, 0.012)


def make_root_crown():
    raiz = mat("raiz", (0.2, 0.11, 0.045), 0.0, 0.7, bump=0.46, bump_scale=9)
    folha = mat("folha_coroa", (0.11, 0.38, 0.1), 0.0, 0.36, sss=0.24)
    baga = mat("baga", (0.48, 0.05, 0.07), 0.0, 0.18, coat=0.46, sss=0.14)
    ouro = gold()
    musgo = mat("musgo", (0.13, 0.3, 0.09), 0.0, 0.78)

    for k in range(6):
        pts, rads = [], []
        for i in range(36):
            t = i / 35
            ang = t * math.tau
            pts.append((
                math.cos(ang) * (0.042 + 0.004 * math.sin(ang * 3.0 + k)),
                math.sin(ang) * (0.042 + 0.004 * math.cos(ang * 2.0 + k)),
                0.028 + 0.004 * math.sin(ang * 4.0 + k * 1.2) + k * 0.002,
            ))
            rads.append(0.0026)
        tube(f"tranca{k}", pts, rads, raiz, 6, None, 1, True)
    for i in range(12):
        ang = i / 12 * math.tau
        tube(f"raiz{i}", [
            (math.cos(ang) * 0.04, math.sin(ang) * 0.04, 0.03),
            (math.cos(ang + 0.18) * 0.034, math.sin(ang + 0.18) * 0.034, 0.058),
            (math.cos(ang - 0.12) * 0.022, math.sin(ang - 0.12) * 0.022, 0.09),
            (math.cos(ang + 0.06) * 0.01, math.sin(ang + 0.06) * 0.01, 0.122),
        ], [0.0052, 0.0038, 0.0024, 0.0006], raiz, 10, None, 4, True)
        roughen(bpy.data.objects[f"raiz{i}"], 0.00055, 12, 1.0 + i)

        def leaf(u, v, side, ang=ang):
            span = 0.022 * math.sin(max(0.05, u) * math.pi)
            x = math.cos(ang) * 0.028 + math.cos(ang) * u * 0.03 - math.sin(ang) * (v - 0.5) * span
            y = math.sin(ang) * 0.028 + math.sin(ang) * u * 0.03 + math.cos(ang) * (v - 0.5) * span
            z = 0.07 + u * 0.02 + 0.004 * math.sin(v * math.pi)
            return (x, y, z if side > 0 else z - 0.001)

        sheet(f"folha{i}", 14, 10, leaf, folha, 0.0014, True)
        tube(f"nervfolha{i}", [leaf(0.1, 0.5, 1), leaf(0.9, 0.5, 1)], [0.0004, 0.00015], folha, 4, None, 2, True)
    for i in range(10):
        ang = i / 10 * math.tau + 0.22
        ball(f"baga{i}", (math.cos(ang) * 0.036, math.sin(ang) * 0.036, 0.04), (0.004, 0.004, 0.004), baga, 8)
    torus("fio", (0.0, 0.0, 0.034), 0.046, 0.0014, ouro, (0, 0, 0), 34, 6)
    musgo_obj = blob("musgo", (0.022, -0.02, 0.03), (0.012, 0.009, 0.0035), musgo, [
        (0.28, 0.1, 0.18, 0.14, 0.28),
    ], 2.0, 12)
    roughen(musgo_obj, 0.00065, 14, 2.0)
    plinth(ouro, 0.028, 0.01)


def make_tongue():
    lingua = mat("lingua", (0.52, 0.12, 0.16), 0.0, 0.24, sss=0.46, coat=0.3, bump=0.18)
    papila = mat("papila", (0.66, 0.26, 0.28), 0.0, 0.32, sss=0.34)
    osso = mat("osso_lingua", (0.7, 0.62, 0.46), 0.0, 0.38, bump=0.16)
    veneno = mat("veneno_h", (0.38, 0.52, 0.07), 0.0, 0.08, trans=0.42, coat=0.4)
    escama = mat("escama_h", (0.12, 0.26, 0.12), 0.1, 0.24, coat=0.32)

    def tongue_sec(ang, t):
        # língua achatada, sulco central
        px = math.cos(ang) * 1.15
        py = math.sin(ang) * 0.55
        if math.sin(ang) > 0.4:
            py -= 0.12 * math.sin(ang)
        return px, py

    tube("lingua", [
        (0.0, 0.0, 0.032), (0.02, 0.0, 0.05), (0.044, 0.004, 0.07),
        (0.07, 0.0, 0.08), (0.096, -0.004, 0.07),
    ], [0.018, 0.015, 0.011, 0.0068, 0.0022], lingua, 18, tongue_sec, 5, True)
    tube("forquilhaA", [(0.084, 0.0, 0.076), (0.104, 0.014, 0.084), (0.122, 0.02, 0.08)],
         [0.0026, 0.0015, 0.00035], lingua, 8, None, 3, True)
    tube("forquilhaB", [(0.084, 0.0, 0.07), (0.104, -0.014, 0.064), (0.12, -0.02, 0.058)],
         [0.0026, 0.0015, 0.00035], lingua, 8, None, 3, True)
    for i in range(20):
        t = 0.08 + i * 0.042
        ball(f"papila{i}", (t * 0.09, (rnd(i, 1) - 0.5) * 0.01, 0.056 + t * 0.03),
             (0.0022, 0.0022, 0.0018), papila, 6)
    lathe("base", [(0.0, 0.0), (0.028, 0.0), (0.026, 0.01), (0.014, 0.02), (0.0, 0.022)], osso, 22, 0.04, 1.0)
    ball("glandula", (-0.016, 0.012, 0.03), (0.01, 0.007, 0.007), veneno, 12)
    for i in range(8):
        ball(f"esc{i}", (-0.014 + i * 0.006, -0.018, 0.018), (0.0032, 0.0024, 0.0014), escama, 6)
    torus("aro", (0.0, 0.0, 0.015), 0.024, 0.0016, gold(), (0, 0, 0), 22, 6)
    plinth(gold(), 0.026, 0.01)


def make_eye(iris, metal_color, dragon=False):
    pedra = mat("pedra_olho", metal_color, 0.24 if dragon else 0.08, 0.24, coat=0.24, bump=0.14)
    ouro = gold()
    branco = mat("esclera", (0.82, 0.8, 0.74), 0.0, 0.18, coat=0.36, sss=0.12)
    iris_m = mat("iris", iris, 0.06, 0.12, coat=0.54, emit=0.14)
    pupila = mat("pupila", (0.02, 0.02, 0.03), 0.0, 0.16, coat=0.44)
    gema = mat("gema_olho", (0.16, 0.3, 0.62), 0.1, 0.04, trans=0.5, coat=0.66)
    cilios = mat("cilios", (0.05, 0.035, 0.025), 0.0, 0.4)
    palpebra = mat("palpebra", metal_color, 0.18, 0.28, coat=0.16)

    lathe("medalhao", [
        (0.0, 0.014), (0.028, 0.016), (0.034, 0.024), (0.03, 0.032), (0.016, 0.036), (0.0, 0.036),
    ], pedra, 40, 0.01, 0.35)

    def globe(u, ang):
        lat = (u - 0.5) * math.pi
        rad = 0.024 * math.cos(lat)
        return (math.cos(ang) * rad, -0.01 + math.sin(ang) * rad * 0.62, 0.058 + 0.022 * math.sin(lat))

    loft("globo", 28, 28, globe, branco, True, True)
    ball("iris", (0.0, -0.024, 0.058), (0.013, 0.0036, 0.013), iris_m, 24)
    if dragon:
        box("pupila", (0.0, -0.0276, 0.058), (0.0018, 0.0015, 0.012), pupila, bevel=0.22)
        for i in range(8):
            ang = -0.9 + i * 0.26
            crystal(f"escama{i}", (math.sin(ang) * 0.026, -0.004, 0.058 + math.cos(ang) * 0.022),
                    0.012, 0.003, pedra, (1.1, 0.0, ang), 0.42, 5)
    else:
        ball("pupila", (0.0, -0.0274, 0.058), (0.0046, 0.0018, 0.0054), pupila, 12)
        for i in range(16):
            ang = i / 16 * math.tau
            ball(f"raio{i}", (math.cos(ang) * 0.0082, -0.0256, 0.058 + math.sin(ang) * 0.0082),
                 (0.0015, 0.0007, 0.0015), iris_m, 6)

    def lid(name, lift, thick):
        def point(u, v, side):
            x = (u - 0.5) * 0.048
            arch = math.sin(u * math.pi)
            y = -0.02 - 0.007 * arch
            z = 0.058 + lift * arch + (v - 0.5) * thick
            if side < 0:
                y += 0.002
            return (x, y, z)
        sheet(name, 18, 5, point, palpebra, 0.0016, True)

    lid("palpebraS", 0.014, 0.006)
    lid("palpebraI", -0.013, 0.005)
    for i in range(9):
        x = -0.016 + i * 0.004
        strand(f"cilio{i}", (x, -0.024, 0.07), (0.02, -0.2, 0.9), 0.008, 0.00024, cilios, 0.08, 3)
    torus("aro", (0.0, -0.004, 0.058), 0.034, 0.002, ouro, (1.2, 0, 0), 36, 8)
    for i in range(8):
        ang = i / 8 * math.tau
        ball(f"engaste{i}", (math.cos(ang) * 0.034, math.sin(ang) * 0.01 - 0.004, 0.028), (0.0028, 0.0028, 0.0022), gema, 8)
    plinth(ouro, 0.03, 0.012)


def make_winter_tooth():
    marfim = mat("marfim_gelo", (0.8, 0.86, 0.9), 0.02, 0.16, coat=0.38, sss=0.14)
    gelo = mat("gelo", (0.54, 0.74, 0.9), 0.0, 0.03, trans=0.74, coat=0.54, emit=0.14, ior=1.31)
    prata = silver()
    geada = mat("geada", (0.8, 0.88, 0.94), 0.0, 0.3, bump=0.28)

    tube("presa", [
        (0.0, 0.0, 0.034), (0.01, 0.002, 0.06), (0.022, 0.004, 0.088),
        (0.036, 0.0, 0.114), (0.048, -0.006, 0.132), (0.052, -0.01, 0.142),
    ], [0.015, 0.012, 0.009, 0.0055, 0.0024, 0.0005], marfim, 16, fang_section, 5, True)
    crystal("geloA", (0.01, 0.01, 0.05), 0.034, 0.0058, gelo, (0.4, 0.2, 0.3), 0.36)
    crystal("geloB", (0.024, -0.008, 0.074), 0.028, 0.0048, gelo, (-0.3, 0.4, 0.2), 0.36)
    crystal("geloC", (0.004, 0.008, 0.04), 0.02, 0.0038, gelo, (0.2, -0.3, 0.5), 0.38)
    crystal("geloD", (0.03, 0.006, 0.096), 0.016, 0.0032, gelo, (0.5, 0.1, -0.2), 0.38)
    torus("colar", (0.002, 0.0, 0.038), 0.017, 0.0024, prata, (1.1, 0.2, 0), 18, 8)
    frost = blob("geada", (0.0, 0.0, 0.026), (0.02, 0.015, 0.007), geada, [
        (0.28, 0.18, 0.1, 0.12, 0.28), (-0.18, -0.14, 0.18, 0.1, 0.24),
    ], 1.5, 14)
    roughen(frost, 0.0007, 16, 2.0)
    plinth(prata, 0.026, 0.012)


def make_black_flame():
    obsidiana = mat("obsidiana", (0.02, 0.016, 0.03), 0.24, 0.08, coat=0.5)
    chama = mat("chama_negra", (0.32, 0.06, 0.52), 0.0, 0.22, emit=0.55, trans=0.12, alpha=0.9)
    nucleo = mat("nucleo_chama", (0.62, 0.28, 0.9), 0.0, 0.08, emit=1.4)
    bronze_m = bronze()
    brasa = mat("brasa_c", (0.42, 0.07, 0.03), 0.0, 0.36, emit=1.0)

    lathe("incensario", [
        (0.0, 0.014), (0.03, 0.014), (0.036, 0.022), (0.032, 0.032),
        (0.034, 0.038), (0.024, 0.044), (0.0, 0.044),
    ], obsidiana, 32, 0.018, 0.7)
    torus("borda", (0.0, 0.0, 0.042), 0.03, 0.002, bronze_m, (0, 0, 0), 28, 8)
    ball("brasa", (0.0, 0.0, 0.046), (0.013, 0.013, 0.005), brasa, 12)
    flame_card("chamaA", (-0.01, 0.0, 0.046), 0.086, 0.013, 0.008, chama, 0.3)
    flame_card("chamaB", (0.01, 0.0, 0.046), 0.098, 0.014, -0.006, chama, 1.2)
    flame_card("chamaC", (0.0, 0.002, 0.046), 0.118, 0.015, 0.002, chama, 2.1)
    flame_card("chamaD", (-0.002, -0.004, 0.046), 0.07, 0.01, 0.003, chama, 0.8)
    flame_card("nucleoA", (0.0, 0.0, 0.05), 0.07, 0.006, 0.001, nucleo, 0.7)
    tube("nucleo", [(0.0, 0.0, 0.05), (0.002, 0.0, 0.08), (0.0, 0.0, 0.114)],
         [0.0024, 0.0014, 0.00022], nucleo, 6, None, 2, True)
    for i in range(3):
        ang = i / 3 * math.tau
        tube(f"pe{i}", [
            (math.cos(ang) * 0.016, math.sin(ang) * 0.016, 0.014),
            (math.cos(ang) * 0.03, math.sin(ang) * 0.03, 0.0),
        ], [0.0028, 0.0014], bronze_m, 6, None, 2, True)
    for i in range(10):
        ang = i / 10 * math.tau
        ball(f"rebite{i}", (math.cos(ang) * 0.028, math.sin(ang) * 0.028, 0.022), (0.0014, 0.0014, 0.0014), bronze_m, 6)


def make_dawn_plume():
    pena = mat("pluma", (0.9, 0.84, 0.64), 0.0, 0.26, coat=0.26, sss=0.16)
    ouro = gold()
    perola = mat("perola_p", (0.92, 0.88, 0.74), 0.04, 0.08, coat=0.64, emit=0.12)
    halo = mat("halo", (0.94, 0.82, 0.4), 0.5, 0.12, emit=0.7)
    barba = mat("barba_p", (0.84, 0.74, 0.5), 0.0, 0.32, sss=0.14)
    calamo = mat("calamo_p", (0.86, 0.78, 0.58), 0.0, 0.2)

    tube("calamo", [(0.0, 0.0, 0.028), (0.0, 0.0, 0.05)], [0.0026, 0.003], calamo, 10, None, 3, True)
    tube("raque", [
        (0.0, 0.0, 0.048), (0.002, 0.0, 0.096), (0.003, 0.0, 0.144), (0.0, 0.0, 0.196),
    ], [0.0028, 0.002, 0.0011, 0.00018], ouro, 10, None, 4, True)

    def vane(side, width):
        def point(u, v, face):
            span = width * math.sin(max(0.02, u) * math.pi) ** 0.52
            span *= 0.4 + 0.6 * min(1.0, u * 1.4)
            if side > 0 and 0.68 < u < 0.8:
                span *= 0.7
            if u > 0.9:
                span *= max(0.04, (1.0 - u) / 0.1)
            x = side * v * span
            z = 0.05 + u * 0.144
            y = 0.005 * math.sin(u * math.pi) + 0.001 * math.sin(v * 64.0 + u * 12.0)
            if face < 0:
                y -= 0.0007
            return (x, y, z)
        sheet(f"vane{side}", 44, 14, point, pena, 0.0007, True)

    vane(1, 0.052)
    vane(-1, 0.034)
    for i in range(32):
        t = 0.05 + i * 0.028
        span = 0.048 * math.sin(max(0.04, t) * math.pi) ** 0.5
        z = 0.054 + t * 0.136
        strand(f"barbaE{i}", (span * 0.7, 0.002, z), (0.94, 0.02, 0.16), span * 0.3, 0.0002, barba, 0.04, 3)
        strand(f"barbaD{i}", (-span * 0.48, 0.002, z), (-0.94, 0.02, 0.14), span * 0.22, 0.00018, barba, 0.04, 3)
    ball("perola", (0.0, 0.0, 0.03), (0.008, 0.008, 0.008), perola, 12)
    torus("halo", (0.0, 0.0, 0.14), 0.038, 0.0015, halo, (1.2, 0, 0), 32, 7)
    lathe("engaste", [(0.0, 0.014), (0.014, 0.016), (0.012, 0.026), (0.0, 0.028)], ouro, 18)
    plinth(ouro, 0.024, 0.012)


def make_heart():
    basalto = mat("coracao_pedra", (0.16, 0.05, 0.04), 0.08, 0.34, bump=0.3, bump_scale=14)
    magma = mat("magma_c", (0.98, 0.26, 0.03), 0.0, 0.18, emit=2.5)
    ouro = gold()
    cristal_m = mat("cristal_c", (0.86, 0.32, 0.1), 0.04, 0.05, trans=0.4, emit=0.55, coat=0.42)
    veia = mat("veia_c", (0.28, 0.06, 0.05), 0.0, 0.3)

    def heart_body(u, ang):
        # silhueta clássica de coração, extrudada em profundidade
        t = ang
        hx = 16.0 * math.sin(t) ** 3
        hy = 13.0 * math.cos(t) - 5.0 * math.cos(2.0 * t) - 2.0 * math.cos(3.0 * t) - math.cos(4.0 * t)
        depth = 0.55 + 0.45 * math.sin(max(0.04, min(0.96, u)) * math.pi)
        scale = 0.00215 * depth
        groove = 0.08 * max(0.0, math.cos(ang)) * math.sin(u * math.pi)
        return (
            hx * scale * (1.0 - groove),
            (u - 0.5) * 0.028,
            0.03 + (hy + 17.0) * scale * 0.92,
        )

    body = loft("coracao", 36, 32, heart_body, basalto, True, True)
    roughen(body, 0.0007, 11, 1.3)
    pits(body, 0.0008, 14, 2.0)
    tube("sulco", [
        (0.0, -0.016, 0.09), (0.002, -0.018, 0.066), (-0.002, -0.016, 0.044), (0.0, -0.012, 0.03),
    ], [0.0018, 0.0024, 0.0016, 0.0006], magma, 6, None, 3, True)
    blob("atrioE", (-0.016, 0.006, 0.104), (0.014, 0.011, 0.01), basalto, [
        (0.14, 0.06, 0.08, 0.08, 0.16),
    ], 1.3, 14)
    blob("atrioD", (0.018, 0.006, 0.1), (0.013, 0.01, 0.01), basalto, [
        (-0.12, 0.05, 0.06, 0.07, 0.14),
    ], 1.7, 14)
    tube("aorta", [
        (0.004, 0.0, 0.11), (0.016, 0.002, 0.13), (0.008, 0.004, 0.15),
        (-0.012, 0.002, 0.156), (-0.022, 0.0, 0.14),
    ], [0.009, 0.008, 0.007, 0.0055, 0.0034], basalto, 16, None, 4, True)
    tube("cava", [(0.022, 0.006, 0.098), (0.03, 0.008, 0.118), (0.022, 0.006, 0.134)],
         [0.0054, 0.0044, 0.0028], veia, 12, None, 3, True)
    tube("pulmonar", [(-0.008, 0.004, 0.108), (-0.02, 0.008, 0.126), (-0.012, 0.006, 0.14)],
         [0.005, 0.0038, 0.0024], veia, 12, None, 3, True)
    tube("coronaria", [(-0.018, -0.012, 0.08), (-0.004, -0.018, 0.064), (0.014, -0.016, 0.05)],
         [0.0014, 0.0018, 0.0008], magma, 5, None, 2, True)
    tube("coronariaB", [(0.016, -0.01, 0.078), (0.008, -0.016, 0.06), (-0.004, -0.014, 0.046)],
         [0.0011, 0.0014, 0.0006], magma, 5, None, 2, True)
    for i in range(4):
        ang = -0.7 + i * 0.46
        tube(f"garra{i}", [
            (math.sin(ang) * 0.026, -0.012, 0.028),
            (math.sin(ang) * 0.034, -0.018, 0.048),
            (math.sin(ang) * 0.018, -0.014, 0.066),
        ], [0.0024, 0.0016, 0.0005], ouro, 8, claw_section, 2, True)
    crystal("cristal", (0.0, -0.024, 0.046), 0.028, 0.007, cristal_m, (1.15, 0, 0.2), 0.32)
    for obj in list(bpy.context.scene.objects):
        if obj.type == "MESH":
            obj.rotation_euler[2] += 0.64
            apply_xf(obj)
    plinth(ouro, 0.032, 0.012)


def make_star():
    noite = mat("noite", (0.04, 0.04, 0.1), 0.28, 0.16, coat=0.32)
    prata = silver()
    corona = mat("corona", (0.8, 0.82, 0.9), 0.3, 0.08, emit=0.5, coat=0.32)
    eclipse = mat("eclipse", (0.02, 0.02, 0.035), 0.18, 0.2, emit=0.08)
    ouro = gold()

    lathe("disco", [(0.0, 0.016), (0.03, 0.018), (0.028, 0.026), (0.0, 0.028)], noite, 32)
    ball("sol", (0.0, -0.012, 0.058), (0.018, 0.007, 0.018), corona, 20)
    ball("lua", (0.01, -0.016, 0.06), (0.016, 0.006, 0.016), eclipse, 18)
    for i in range(8):
        ang = i / 8 * math.tau + 0.2
        length = 0.052 if i % 2 == 0 else 0.034
        thick = 0.0046 if i % 2 == 0 else 0.0032
        tube(
            f"ponta{i}",
            [
                (math.sin(ang) * 0.014, -0.012, 0.058 + math.cos(ang) * 0.014),
                (math.sin(ang) * (0.014 + length * 0.55), -0.014, 0.058 + math.cos(ang) * (0.014 + length * 0.55)),
                (math.sin(ang) * (0.014 + length), -0.016, 0.058 + math.cos(ang) * (0.014 + length)),
            ],
            [thick, thick * 0.45, 0.0002],
            prata if i % 2 == 0 else ouro,
            6,
            lambda a, t: (math.cos(a) * 0.35, math.sin(a) * 1.1),
            3,
            False,
        )
    torus("orbita", (0.0, 0.0, 0.058), 0.05, 0.0016, prata, (1.15, 0.2, 0), 36, 8)
    torus("orbitaB", (0.0, 0.0, 0.058), 0.04, 0.0012, ouro, (0.85, -0.35, 0.15), 32, 6)
    plinth(prata, 0.026, 0.012)


def make_jaw():
    osso = mat("osso_mand", (0.66, 0.56, 0.4), 0.0, 0.4, bump=0.26, sss=0.12)
    dente = mat("dente_d", (0.84, 0.78, 0.62), 0.02, 0.18, coat=0.32)
    ferro = mat("ferro_j", (0.09, 0.08, 0.07), 0.92, 0.26)
    brasa = mat("brasa_j", (0.92, 0.28, 0.03), 0.0, 0.26, emit=1.9)
    ouro = gold()

    def arch_pt(t):
        ang = math.pi * (0.08 + 0.84 * t)
        return (math.cos(ang) * 0.054, -math.sin(ang) * 0.032, 0.032 + 0.006 * math.sin(ang))

    def jaw_sec(ang, t):
        # corpo mandibular alto, com crista e face lingual
        px = math.cos(ang) * 0.62
        py = math.sin(ang) * 1.35
        if math.sin(ang) > 0.25:
            py += 0.22
        if math.cos(ang) < -0.2:
            px *= 0.82
        return px, py

    pts, rads = [], []
    for i in range(28):
        t = i / 27
        pts.append(arch_pt(t))
        rads.append(0.008 + 0.003 * math.sin(t * math.pi))
    arco = tube("arco", pts, rads, osso, 18, jaw_sec, 5, True)
    roughen(arco, 0.0006, 12, 1.5)
    pits(arco, 0.0007, 16, 1.4)
    left, right = pts[0], pts[-1]
    tube("ramoE", [
        left, (left[0] - 0.004, left[1] + 0.006, 0.058), (left[0] + 0.002, left[1] + 0.002, 0.086),
        (left[0] + 0.004, left[1] - 0.002, 0.1),
        (left[0] + 0.012, left[1] - 0.006, 0.112),
    ], [0.009, 0.007, 0.005, 0.0032, 0.0016], osso, 14, jaw_sec, 4, True)
    tube("ramoD", [
        right, (right[0] + 0.004, right[1] + 0.006, 0.056), (right[0] - 0.002, right[1] + 0.002, 0.084),
        (right[0] - 0.004, right[1] - 0.002, 0.098),
        (right[0] - 0.012, right[1] - 0.006, 0.11),
    ], [0.009, 0.007, 0.005, 0.0032, 0.0016], osso, 14, jaw_sec, 4, True)
    ball("condiloE", (left[0] + 0.012, left[1] - 0.006, 0.114), (0.004, 0.003, 0.003), osso, 10)
    ball("condiloD", (right[0] - 0.012, right[1] - 0.006, 0.112), (0.004, 0.003, 0.003), osso, 10)
    blob("mento", (0.0, -0.03, 0.028), (0.012, 0.007, 0.007), osso, [
        (0.08, -0.16, 0.06, 0.08, 0.16),
    ], 1.2, 14)
    for i, t in enumerate((0.16, 0.28, 0.4, 0.5, 0.6, 0.72, 0.84)):
        x, y, z = arch_pt(t)
        molar = i in (2, 3, 4)
        h = 0.014 if molar else (0.028 if i in (0, 6) else 0.02)
        thick = 0.0052 if molar else 0.0034
        if molar:
            blob(f"dente{i}", (x, y - 0.004, z + 0.014), (thick, thick * 0.8, h * 0.55), dente, [
                (0.2, 0.1, 0.08, 0.08, 0.16),
            ], 1.4 + i, 12)
        else:
            tube(f"dente{i}", [
                (x, y - 0.002, z + 0.008),
                (x * 0.98, y - 0.006, z + 0.008 + h * 0.5),
                (x * 0.94, y - 0.004, z + 0.008 + h),
            ], [thick, thick * 0.55, 0.00028], dente, 12, fang_section, 3, True)
    tube("presaE", [
        (left[0] + 0.006, left[1] - 0.004, 0.04),
        (left[0] + 0.002, left[1] - 0.012, 0.07),
        (left[0] + 0.008, left[1] - 0.008, 0.1),
    ], [0.0056, 0.003, 0.0003], dente, 12, fang_section, 3, True)
    tube("presaD", [
        (right[0] - 0.006, right[1] - 0.004, 0.04),
        (right[0] - 0.002, right[1] - 0.012, 0.068),
        (right[0] - 0.008, right[1] - 0.008, 0.098),
    ], [0.0056, 0.003, 0.0003], dente, 12, fang_section, 3, True)
    ball("fossaE", (left[0] + 0.008, left[1] + 0.002, 0.046), (0.0036, 0.003, 0.003), brasa, 8)
    ball("fossaD", (right[0] - 0.008, right[1] + 0.002, 0.046), (0.0036, 0.003, 0.003), brasa, 8)
    box("cinta", (0.0, -0.03, 0.028), (0.02, 0.003, 0.005), ferro, bevel=0.16)
    for i, x in enumerate((-0.02, 0.02)):
        ball(f"rebite{i}", (x, -0.032, 0.03), (0.0015, 0.0015, 0.0015), ouro, 6)
    for obj in list(bpy.context.scene.objects):
        if obj.type == "MESH":
            obj.rotation_euler[2] += 0.5
            apply_xf(obj)
    plinth(ferro, 0.03, 0.012)


def make_ice_prism():
    gelo = mat("prisma_gelo", (0.6, 0.78, 0.9), 0.0, 0.03, trans=0.86, coat=0.48, emit=0.12, ior=1.31)
    nucleo = mat("nucleo_gelo", (0.72, 0.86, 0.96), 0.0, 0.04, emit=1.0, trans=0.38)
    prata = silver()
    geada = mat("geada_p", (0.84, 0.9, 0.96), 0.0, 0.26, bump=0.2)

    crystal("alto", (0.0, 0.0, 0.02), 0.138, 0.018, gelo, (0.03, 0.02, 0.05), 0.26)
    crystal("meio", (0.026, 0.012, 0.016), 0.082, 0.012, gelo, (0.28, -0.14, 0.34), 0.28)
    crystal("baixo", (-0.024, 0.008, 0.014), 0.066, 0.01, gelo, (-0.22, 0.14, -0.24), 0.28)
    crystal("lado", (0.012, -0.02, 0.014), 0.046, 0.0078, gelo, (0.36, 0.26, 0.46), 0.3)
    crystal("fundo", (-0.008, -0.012, 0.014), 0.036, 0.0058, gelo, (-0.28, 0.18, 0.38), 0.32)
    crystal("nucleo", (0.0, 0.0, 0.032), 0.084, 0.0068, nucleo, (0.03, 0.02, 0.05), 0.3)
    lathe("base", [(0.0, 0.0), (0.034, 0.0), (0.032, 0.008), (0.02, 0.016), (0.0, 0.016)], prata, 24)
    for i in range(6):
        ang = i / 6 * math.tau + 0.2
        tube(f"garra{i}", [
            (math.cos(ang) * 0.022, math.sin(ang) * 0.022, 0.014),
            (math.cos(ang) * 0.016, math.sin(ang) * 0.016, 0.034),
            (math.cos(ang) * 0.01, math.sin(ang) * 0.01, 0.046),
        ], [0.0018, 0.0013, 0.00055], prata, 6, None, 2, True)
    ball("geada", (0.016, -0.01, 0.018), (0.007, 0.005, 0.0035), geada, 8)
    plinth(prata, 0.028, 0.01)


def make_pearl():
    ouro = gold()
    perola = mat("perola_t", (0.8, 0.82, 0.88), 0.06, 0.06, coat=0.76, sss=0.14)
    raio = mat("raio_p", (0.34, 0.58, 0.9), 0.0, 0.06, emit=1.5)
    garra = mat("garra_p", (0.58, 0.42, 0.14), 0.96, 0.18, coat=0.22)
    nucleo = mat("nucleo_p", (0.58, 0.74, 0.92), 0.0, 0.08, emit=0.5, trans=0.3)

    def pearl_shape(u, ang):
        lat = (u - 0.5) * math.pi
        lump = (
            1.0
            + 0.22 * math.sin(ang * 2.0 + 0.5) * math.cos(lat)
            + 0.14 * math.sin(ang * 3.0 - lat * 2.2)
            + 0.08 * math.cos(ang * 5.0 + u * 7.0)
        )
        rad = 0.032 * math.cos(lat) * lump
        z = 0.058 + 0.036 * math.sin(lat) * (1.0 + 0.06 * math.sin(ang * 2.0 + 0.3))
        ridge = 0.0016 * math.sin(u * 28.0 + ang)
        return (math.cos(ang) * (rad * 1.08 + ridge), math.sin(ang) * (rad * 0.86 + ridge), z)

    pearl = loft("perola", 36, 36, pearl_shape, perola, True, True)
    roughen(pearl, 0.0009, 8, 1.4)
    nacre = mat("nacre", (0.52, 0.62, 0.78), 0.22, 0.08, coat=0.72, emit=0.18)
    for i in range(6):
        z = 0.038 + i * 0.007
        rad = 0.026 + 0.004 * math.sin(i * 1.3)
        torus(f"nacre{i}", (0.002 * math.sin(i), -0.001 * i, z), rad, 0.00105, nacre, (0.22 * i, 0.12, 0.3), 28, 6)
    ball("nucleo", (0.0, -0.006, 0.056), (0.012, 0.01, 0.012), nucleo, 14)
    tube("faisca", [(-0.014, -0.022, 0.066), (0.0, -0.028, 0.054), (0.016, -0.022, 0.042), (0.006, -0.026, 0.034)],
         [0.001, 0.0014, 0.0009, 0.00032], raio, 5, None, 2, True)
    tube("faiscaB", [(0.012, -0.02, 0.068), (0.004, -0.026, 0.058), (-0.01, -0.022, 0.05)],
         [0.0007, 0.001, 0.00032], raio, 4, None, 2, True)
    for i in range(4):
        ang = i / 4 * math.tau + 0.4
        tube(f"garra{i}", [
            (math.cos(ang) * 0.032, math.sin(ang) * 0.032, 0.022),
            (math.cos(ang) * 0.038, math.sin(ang) * 0.038, 0.05),
            (math.cos(ang) * 0.02, math.sin(ang) * 0.02, 0.078),
        ], [0.003, 0.002, 0.00055], garra, 8, claw_section, 3, True)
    torus("aro", (0.0, 0.0, 0.056), 0.036, 0.0018, ouro, (1.12, 0.18, 0), 32, 8)
    lathe("copa", [(0.0, 0.0), (0.03, 0.0), (0.032, 0.008), (0.022, 0.018), (0.0, 0.02)], ouro, 26)
    ball("engaste", (0.0, 0.0, 0.022), (0.01, 0.01, 0.0055), ouro, 10)
    plinth(ouro, 0.028, 0.01)


BUILDERS = {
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
    "reliquia:bossGelo": make_winter_tooth,
    "reliquia:bossTrevas": make_black_flame,
    "reliquia:bossSagrado": make_dawn_plume,
    "reliquia:bossVulcao": make_heart,
    "reliquia:secretoDragao": make_star,
    "reliquia:secretoDemonio": make_jaw,
    "reliquia:secretoGelo": make_ice_prism,
    "reliquia:canglong": make_pearl,
    "reliquia:orvath": lambda: make_eye((0.06, 0.48, 0.44), (0.34, 0.42, 0.4), dragon=True),
    "reliquia:bossDeserto": lambda: make_eye((0.12, 0.32, 0.58), (0.64, 0.5, 0.18), dragon=False),
}


def build(kind):
    BUILDERS[kind]()
