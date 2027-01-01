# Escultura de jogo para materiais de caça e relíquias.
# Cada peça tem silhueta própria, partes separadas e material PBR.
import math
import os

import bmesh
import bpy
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "public", "caca")
ICON = os.path.join(OUT, "icones")
os.makedirs(ICON, exist_ok=True)

ITEMS = [
    "caca:presa", "caca:garra", "caca:chifre", "caca:osso", "caca:ferrao",
    "caca:pele", "caca:seda", "caca:membrana", "caca:tecido", "caca:pena",
    "caca:seiva", "caca:gel", "caca:veneno", "caca:espectro", "caca:brasa",
    "caca:luz", "caca:raio", "caca:casca", "caca:quitina", "caca:escama",
    "caca:malha", "caca:cristal",
    "reliquia:galhardo", "reliquia:avo", "reliquia:oleiro", "reliquia:viuvaLago",
    "reliquia:colecionador", "reliquia:sacristao", "reliquia:fornalha",
    "reliquia:bossFloresta", "reliquia:bossPantano", "reliquia:bossDeserto",
    "reliquia:bossGelo", "reliquia:bossTrevas", "reliquia:bossSagrado",
    "reliquia:bossVulcao", "reliquia:secretoDragao", "reliquia:secretoDemonio",
    "reliquia:secretoGelo", "reliquia:canglong", "reliquia:orvath",
]


def rnd(i, salt=0.0):
    x = math.sin(i * 127.1 + salt * 311.7) * 43758.5453
    return x - math.floor(x)


def noise(x, y, z, seed=0.0):
    return (
        math.sin(x * 1.7 + seed) * math.cos(y * 1.3 - seed * 0.4)
        + math.sin(y * 2.1 + z * 1.6 + seed * 1.7)
        + math.cos(z * 1.9 - x * 1.1 + seed)
    ) / 3.0


def mat(name, color, metal=0.0, rough=0.5, emit=0.0, trans=0.0, coat=0.0,
        bump=0.0, bump_scale=28.0, alpha=1.0, sss=0.0, ior=1.45):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*color, 1)
        bsdf.inputs["Emission Strength"].default_value = emit
    if "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = trans
    if trans > 0 and "IOR" in bsdf.inputs:
        bsdf.inputs["IOR"].default_value = ior
    if trans > 0.12 and "Thickness" in bsdf.inputs:
        bsdf.inputs["Thickness"].default_value = 0.04
    if coat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        if "Coat Roughness" in bsdf.inputs:
            bsdf.inputs["Coat Roughness"].default_value = 0.06
    if sss > 0 and "Subsurface Weight" in bsdf.inputs:
        bsdf.inputs["Subsurface Weight"].default_value = sss
        if "Subsurface Radius" in bsdf.inputs:
            bsdf.inputs["Subsurface Radius"].default_value = (0.4, 0.18, 0.1)
    if bump > 0:
        noise_n = m.node_tree.nodes.new("ShaderNodeTexNoise")
        noise_n.inputs["Scale"].default_value = bump_scale
        noise_n.inputs["Detail"].default_value = 10.0
        noise_n.inputs["Roughness"].default_value = 0.55
        bump_n = m.node_tree.nodes.new("ShaderNodeBump")
        bump_n.inputs["Strength"].default_value = bump
        m.node_tree.links.new(noise_n.outputs["Fac"], bump_n.inputs["Height"])
        m.node_tree.links.new(bump_n.outputs["Normal"], bsdf.inputs["Normal"])
    if alpha < 0.999 and "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if (trans > 0.05 or alpha < 0.999) and hasattr(m, "surface_render_method"):
        m.surface_render_method = "DITHERED"
    m.use_backface_culling = False
    return m


def gold():
    return mat("ouro", (0.78, 0.55, 0.16), 1.0, 0.18, coat=0.35)


def silver():
    return mat("prata", (0.68, 0.7, 0.74), 1.0, 0.16, coat=0.22)


def bronze():
    return mat("bronze", (0.46, 0.26, 0.1), 1.0, 0.28, coat=0.12)


def mesh_obj(name, bm, material, smooth=True):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if material:
        obj.data.materials.append(material)
    for poly in mesh.polygons:
        poly.use_smooth = smooth
    return obj


def frames(points):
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
            normal = (normal - tangent * normal.dot(tangent))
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
    if steps <= 1 or len(points) < 2:
        return [Vector(p) for p in points], list(radii)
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


def sweep(name, points, radii, material, sides=20, profile=None, smooth=True, cap=True, steps=5):
    pts, rads = densify(points, radii, steps)
    built = frames(pts)
    bm = bmesh.new()
    rings = []
    n = len(built)
    for i, (p, normal, bitangent, _tangent) in enumerate(built):
        t = i / max(1, n - 1)
        radius = rads[i]
        ring = []
        for s in range(sides):
            ang = s / sides * math.tau
            if profile:
                px, py = profile(ang, t)
            else:
                px, py = math.cos(ang), math.sin(ang)
            ring.append(bm.verts.new(p + normal * (px * radius) + bitangent * (py * radius)))
        rings.append(ring)
    for i in range(n - 1):
        for s in range(sides):
            bm.faces.new((
                rings[i][s], rings[i][(s + 1) % sides],
                rings[i + 1][(s + 1) % sides], rings[i + 1][s],
            ))
    if cap:
        if rads[0] > 1e-5:
            bm.faces.new(list(reversed(rings[0])))
        if rads[-1] > 1e-5:
            bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_obj(name, bm, material, smooth)


def lathe(name, profile, material, segments=36, wobble=0.0, seed=0.0, smooth=True):
    bm = bmesh.new()
    rings = []
    for i, (radius, z) in enumerate(profile):
        ring = []
        for s in range(segments):
            ang = s / segments * math.tau
            r = radius * (1.0 + wobble * noise(math.cos(ang), math.sin(ang), z, seed + i * 0.2))
            ring.append(bm.verts.new((math.cos(ang) * r, math.sin(ang) * r, z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for s in range(segments):
            bm.faces.new((
                rings[i][s], rings[i][(s + 1) % segments],
                rings[i + 1][(s + 1) % segments], rings[i + 1][s],
            ))
    if profile[0][0] > 1e-5:
        bm.faces.new(list(reversed(rings[0])))
    if profile[-1][0] > 1e-5:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_obj(name, bm, material, smooth)


def ball(name, loc, scale, material, seg=24, smooth=True):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=max(10, seg // 2), radius=1.0, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    if material and obj.data.materials.find(material.name) < 0:
        obj.data.materials.append(material)
    for p in obj.data.polygons:
        p.use_smooth = smooth
    return obj


def torus(name, loc, major, minor, material, rot=(0, 0, 0), segs=28, sides=12):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major, minor_radius=minor,
        major_segments=segs, minor_segments=sides, location=loc,
    )
    obj = bpy.context.object
    obj.name = name
    obj.rotation_euler = rot
    bpy.ops.object.transform_apply(rotation=True)
    if material:
        obj.data.materials.append(material)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def box(name, loc, scale, material, rot=(0, 0, 0), bevel=0.12):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    obj.rotation_euler = rot
    bpy.ops.object.transform_apply(scale=True, rotation=True)
    if bevel > 0:
        mod = obj.modifiers.new("chanfro", "BEVEL")
        mod.width = min(scale) * bevel
        mod.segments = 3
        mod.limit_method = "ANGLE"
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if material:
        obj.data.materials.append(material)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def sheet(name, nx, ny, point_fn, material, thick=0.006, smooth=True):
    verts = []
    faces = []
    for side in (1, -1):
        base = len(verts)
        for i in range(nx):
            for j in range(ny):
                u = i / (nx - 1)
                v = j / (ny - 1)
                x, y, z = point_fn(u, v, side)
                verts.append((x, y, z))
        for i in range(nx - 1):
            for j in range(ny - 1):
                a = base + i * ny + j
                b = a + 1
                c = a + ny + 1
                d = a + ny
                faces.append((a, b, c, d) if side > 0 else (a, d, c, b))

    def idx(side, i, j):
        return (0 if side > 0 else nx * ny) + i * ny + j

    for i in range(nx - 1):
        faces.append((idx(1, i, 0), idx(-1, i, 0), idx(-1, i + 1, 0), idx(1, i + 1, 0)))
        faces.append((idx(1, i, ny - 1), idx(1, i + 1, ny - 1), idx(-1, i + 1, ny - 1), idx(-1, i, ny - 1)))
    for j in range(ny - 1):
        faces.append((idx(1, 0, j), idx(1, 0, j + 1), idx(-1, 0, j + 1), idx(-1, 0, j)))
        faces.append((idx(1, nx - 1, j), idx(-1, nx - 1, j), idx(-1, nx - 1, j + 1), idx(1, nx - 1, j + 1)))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if material:
        obj.data.materials.append(material)
    for p in mesh.polygons:
        p.use_smooth = smooth
    return obj


def keep_shade(obj, flags):
    if len(flags) == len(obj.data.polygons):
        for poly, flag in zip(obj.data.polygons, flags):
            poly.use_smooth = flag


def roughen(obj, amp, freq, seed=0.0, mask=None):
    flags = [poly.use_smooth for poly in obj.data.polygons]
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()
    for v in bm.verts:
        w = 1.0 if mask is None else mask(v.co)
        n = noise(v.co.x * freq, v.co.y * freq, v.co.z * freq, seed)
        v.co += v.normal * (n * amp * w)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    keep_shade(obj, flags)


def pits(obj, amp, freq, seed=0.0):
    flags = [poly.use_smooth for poly in obj.data.polygons]
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()
    for v in bm.verts:
        n = noise(v.co.x * freq, v.co.y * freq, v.co.z * freq, seed)
        if n > 0.22:
            v.co -= v.normal * ((n - 0.22) * amp)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    keep_shade(obj, flags)


def strand(name, origin, direction, length, radius, material, curl=0.25, sides=5):
    d = Vector(direction).normalized()
    side = d.cross(Vector((0, 0, 1)))
    if side.length < 0.1:
        side = d.cross(Vector((1, 0, 0)))
    side.normalize()
    pts, rads = [], []
    for i in range(5):
        t = i / 4
        bend = side * (curl * length * t * t)
        pts.append(Vector(origin) + d * (length * t) + bend)
        rads.append(radius * (1.0 - 0.78 * t))
    return sweep(name, pts, rads, material, sides, None, True, True, 1)


def hex_crystal(name, loc, height, radius, material, rot=(0, 0, 0), tip=0.34):
    bm = bmesh.new()
    rings_z = [0.0, height * 0.08, height * (1.0 - tip), height]
    rings_r = [radius * 0.78, radius, radius * 0.94, 0.0]
    rings = []
    for z, r in zip(rings_z, rings_r):
        ring = []
        count = 1 if r < 1e-5 else 6
        for s in range(count):
            ang = s / 6 * math.tau + math.pi / 6
            ring.append(bm.verts.new((math.cos(ang) * r, math.sin(ang) * r, z)))
        rings.append(ring)
    for i in range(3):
        a, b = rings[i], rings[i + 1]
        if len(b) == 1:
            for s in range(6):
                bm.faces.new((a[s], a[(s + 1) % 6], b[0]))
        else:
            for s in range(6):
                bm.faces.new((a[s], a[(s + 1) % 6], b[(s + 1) % 6], b[s]))
    bm.faces.new(list(reversed(rings[0])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = mesh_obj(name, bm, material, False)
    obj.location = loc
    obj.rotation_euler = rot
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.select_set(False)
    return obj


def weld(name, objs, material, voxel=0.0015, smooth_iters=3):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    remesh = obj.modifiers.new("fundir", "REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = voxel
    remesh.adaptivity = 0.0
    bpy.ops.object.modifier_apply(modifier=remesh.name)
    if smooth_iters:
        smooth = obj.modifiers.new("suave", "SMOOTH")
        smooth.factor = 0.55
        smooth.iterations = smooth_iters
        bpy.ops.object.modifier_apply(modifier=smooth.name)
    obj.data.materials.clear()
    if material:
        obj.data.materials.append(material)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    obj.select_set(False)
    return obj


def rock(name, loc, scale, material, seed=1.0):
    obj = blob(name, loc, scale, material, [
        (0.4, 0.2, 0.3, 0.22, 0.28),
        (-0.35, -0.15, 0.1, 0.18, 0.24),
        (0.1, -0.4, -0.2, 0.16, 0.22),
        (-0.1, 0.35, -0.25, 0.14, 0.2),
    ], seed, 22)
    roughen(obj, min(scale) * 0.22, 7.0, seed)
    pits(obj, min(scale) * 0.1, 16, seed + 1.3)
    for poly in obj.data.polygons:
        poly.use_smooth = False
    return obj


def blob(name, loc, scale, material, lobes, seed=1.0, cuts=28):
    obj = ball(name, (0, 0, 0), (1, 1, 1), material, cuts, True)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for vert in bm.verts:
        p = vert.co.normalized()
        rad = 1.0
        for lx, ly, lz, amp, spread in lobes:
            d = (p.x - lx) ** 2 + (p.y - ly) ** 2 + (p.z - lz) ** 2
            rad += amp * math.exp(-d / max(1e-4, spread))
        rad += 0.05 * noise(p.x * 3.2, p.y * 3.2, p.z * 3.2, seed)
        vert.co = Vector((p.x * rad * scale[0], p.y * rad * scale[1], p.z * rad * scale[2])) + Vector(loc)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    # bmesh.to_mesh zera o sombreado; sem isto o gel e a pedra saem facetados.
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def plinth(material, radius=0.042, height=0.014):
    return lathe("plinto", [
        (0.0, 0.0), (radius, 0.0), (radius * 1.08, height * 0.28),
        (radius * 0.92, height * 0.72), (radius * 0.7, height), (0.0, height),
    ], material, 32, 0.015, 0.4)


def fang_profile(ang, t):
    # seção em D, gume interno e serrilha
    px = math.cos(ang) * (1.08 if math.cos(ang) > 0 else 0.72)
    py = math.sin(ang) * 0.62
    if math.cos(ang) < -0.15:
        serr = 0.1 * max(0.0, math.sin(t * 46))
        px -= serr
    if t > 0.78 and math.sin(ang) > 0.15:
        px *= 0.72
        py *= 0.8
    return px, py


def claw_profile(ang, t):
    px = math.cos(ang) * 0.55
    py = math.sin(ang) * (1.22 if math.sin(ang) > 0 else 0.7)
    if math.sin(ang) > 0.7:
        py += 0.16
    py *= 1.0 + 0.07 * math.sin(t * 34)
    if t > 0.86:
        px *= 0.7
    return px, py


def horn_profile(ang, t):
    px = math.cos(ang)
    py = math.sin(ang) * 0.88
    py += 0.07 * math.sin(ang * 6 + t * 3)
    px *= 1.0 + 0.04 * math.sin(ang * 4)
    # anéis de crescimento no próprio perfil
    ring = 0.08 * math.sin(t * 38)
    return px * (1 + ring), py * (1 + ring)


# ---------------------------------------------------------------------------
# Materiais de caça
# ---------------------------------------------------------------------------

def make_presa():
    esmalte = mat("esmalte", (0.78, 0.7, 0.52), 0.02, 0.22, coat=0.4, bump=0.1, bump_scale=42, sss=0.12)
    raiz = mat("raiz", (0.58, 0.44, 0.28), 0.0, 0.52, bump=0.28, bump_scale=22, sss=0.14)
    desgaste = mat("desgaste", (0.68, 0.56, 0.36), 0.0, 0.4, bump=0.16)
    polpa = mat("polpa", (0.38, 0.16, 0.12), 0.0, 0.55, sss=0.3)
    gengiva = mat("gengiva", (0.5, 0.18, 0.2), 0.0, 0.38, sss=0.45, coat=0.12)

    def fang(prefix, origin, yaw, length, thick):
        pts, rads = [], []
        for i in range(10):
            t = i / 9
            curve = t * t
            pts.append((
                origin[0] + math.sin(yaw) * 0.01 + curve * length * 0.62,
                origin[1] + math.cos(yaw) * t * 0.012,
                origin[2] + t * length * 0.95 - curve * length * 0.28,
            ))
            rads.append(thick * (1.0 - t ** 1.15 * 0.94))
        sweep(prefix, pts, rads, esmalte, 20, fang_profile, True, True, 4)
        root = pts[0]
        sweep(prefix + "raiz", [
            root,
            (root[0] - 0.004, root[1], root[2] - thick * 0.85),
            (root[0] - 0.002, root[1] + 0.002, root[2] - thick * 1.35),
        ], [thick * 0.78, thick * 0.55, thick * 0.22], raiz, 14, None, True, True, 2)
        sweep(prefix + "canal", [root, (root[0], root[1], root[2] - thick * 0.35)],
              [thick * 0.28, thick * 0.16], polpa, 10, None, True, True, 2)
        tip = pts[-1]
        sweep(prefix + "lasca", [tip, (tip[0] + 0.006, tip[1], tip[2] - 0.006)],
              [thick * 0.16, thick * 0.03], desgaste, 6, None, False, True, 2)
        return pts[0], thick

    base, thick = fang("presaA", (-0.012, 0.0, 0.034), 0.15, 0.17, 0.02)
    fang("presaB", (0.03, 0.016, 0.028), -0.55, 0.125, 0.015)
    # colares de gengiva, não bolas
    gum_a = lathe("gengivaA", [
        (0.0, 0.018), (0.018, 0.02), (0.024, 0.028), (0.02, 0.036), (0.012, 0.04), (0.0, 0.04),
    ], gengiva, 22, 0.12, 1.4)
    gum_a.location = (-0.012, 0.0, 0.0)
    bpy.context.view_layer.objects.active = gum_a
    gum_a.select_set(True)
    bpy.ops.object.transform_apply(location=True)
    gum_a.select_set(False)
    gum_b = lathe("gengivaB", [
        (0.0, 0.016), (0.014, 0.018), (0.018, 0.024), (0.014, 0.03), (0.0, 0.032),
    ], gengiva, 18, 0.14, 2.2)
    gum_b.location = (0.03, 0.016, 0.0)
    bpy.context.view_layer.objects.active = gum_b
    gum_b.select_set(True)
    bpy.ops.object.transform_apply(location=True)
    gum_b.select_set(False)
    roughen(gum_a, 0.0014, 12, 2.0)
    roughen(gum_b, 0.0012, 12, 3.1)


def make_garra():
    queratina = mat("queratina", (0.32, 0.2, 0.1), 0.0, 0.3, coat=0.32, bump=0.22, bump_scale=26)
    clara = mat("queratina_clara", (0.52, 0.38, 0.22), 0.0, 0.26, coat=0.22, bump=0.1)
    cuticula = mat("cuticula", (0.28, 0.16, 0.1), 0.0, 0.48, sss=0.18, bump=0.2)
    polpa = mat("polpa_garra", (0.5, 0.28, 0.22), 0.0, 0.48, sss=0.4)

    def claw(prefix, origin, length, thick, curl, yaw):
        pts, rads = [], []
        for i in range(11):
            t = i / 10
            ang = t * curl
            pts.append((
                origin[0] + math.sin(ang) * length * 0.78 + math.sin(yaw) * t * 0.01,
                origin[1] + math.cos(yaw) * t * 0.008,
                origin[2] + (1 - math.cos(ang)) * length * 0.42 + t * length * 0.22,
            ))
            rads.append(thick * (1.0 - t ** 1.2 * 0.94))
        obj = sweep(prefix, pts, rads, queratina, 18, claw_profile, True, True, 4)
        roughen(obj, thick * 0.04, 16, 3.1)
        sweep(prefix + "ventre",
              [(p[0], p[1] - thick * 0.12, p[2] - thick * 0.18) for p in pts[1:-1]],
              [r * 0.38 for r in rads[1:-1]], clara, 8, None, True, True, 2)
        sweep(prefix + "bainha", [
            (pts[0][0] + 0.004, pts[0][1], pts[0][2] + thick * 0.15),
            (pts[0][0] - 0.002, pts[0][1], pts[0][2] - thick * 0.35),
            (pts[0][0] - 0.006, pts[0][1], pts[0][2] - thick * 0.85),
        ], [thick * 1.05, thick * 0.95, thick * 0.55], cuticula, 14, None, True, True, 2)
        roughen(bpy.data.objects[prefix + "bainha"], thick * 0.08, 18, 4.0)

    claw("garraA", (-0.01, 0.0, 0.03), 0.16, 0.017, 1.85, 0.1)
    claw("garraB", (0.028, 0.014, 0.022), 0.12, 0.012, 1.65, -0.25)


def make_chifre():
    queratina = mat("chifre", (0.4, 0.27, 0.13), 0.0, 0.34, coat=0.2, bump=0.26, bump_scale=16)
    nucleo = mat("nucleo_chifre", (0.62, 0.5, 0.32), 0.0, 0.42, sss=0.12, bump=0.16)
    ponta = mat("ponta_chifre", (0.58, 0.48, 0.32), 0.0, 0.26, coat=0.28)

    pts, rads = [], []
    for i in range(14):
        t = i / 13
        pts.append((
            math.sin(t * 1.85) * 0.055,
            math.sin(t * 2.6) * 0.02,
            0.028 + t * 0.175,
        ))
        rads.append(0.026 * (1.0 - t * 0.9))
    horn = sweep("chifre", pts, rads, queratina, 22, horn_profile, True, False, 4)
    roughen(horn, 0.0012, 14, 1.1)
    # base oca com núcleo
    lathe("base", [
        (0.0, 0.0), (0.03, 0.0), (0.032, 0.008), (0.026, 0.016), (0.018, 0.022), (0.0, 0.022),
    ], queratina, 24, 0.05, 0.7)
    sweep("nucleo", [(0.0, 0.0, 0.004), (0.003, 0.0, 0.026)], [0.012, 0.009], nucleo, 12, None, True, True, 2)
    sweep("bico", [pts[-2], pts[-1], (pts[-1][0] + 0.004, pts[-1][1] - 0.004, pts[-1][2] + 0.01)],
          [rads[-2], rads[-1] * 0.6, 0.0015], ponta, 10, None, True, True, 2)


def make_osso():
    osso = mat("osso", (0.72, 0.62, 0.44), 0.0, 0.42, bump=0.2, bump_scale=28, sss=0.16)
    poroso = mat("poroso", (0.7, 0.58, 0.4), 0.0, 0.64, bump=0.38, bump_scale=46)
    medula = mat("medula", (0.36, 0.14, 0.1), 0.0, 0.5, sss=0.25)
    talho = mat("talho", (0.6, 0.5, 0.34), 0.0, 0.48)

    def femur_profile(ang, t):
        # diáfise oval; epífises alargam e a distal vira dois côndilos
        if t < 0.16:
            peanut = 0.62 + 0.55 * abs(math.cos(ang))
            px = math.cos(ang) * peanut
            py = math.sin(ang) * (0.78 + 0.18 * abs(math.sin(ang)))
        elif t > 0.84:
            px = math.cos(ang) * 1.15
            py = math.sin(ang) * 1.05
        else:
            px = math.cos(ang) * 0.9
            py = math.sin(ang) * 1.02
            if math.sin(ang) > 0.55:
                py += 0.12  # linha áspera
        if 0.38 < t < 0.58 and abs(math.sin(ang) - 0.15) < 0.22:
            px *= 0.88
        return px, py

    pts, rads = [], []
    for i in range(16):
        t = i / 15
        pts.append((
            -0.1 + t * 0.18,
            math.sin(t * math.pi) * 0.01,
            0.03 + math.sin(t * math.pi) * 0.008,
        ))
        flare = 0.7 + 0.55 * (abs(t - 0.5) * 2) ** 1.4
        rads.append(0.012 * flare)
    shaft = sweep("femur", pts, rads, osso, 24, femur_profile, True, True, 3)
    head = ball("cabeca", (0.1, 0.01, 0.046), (0.022, 0.02, 0.02), osso, 20)
    neck = sweep("colo", [(0.068, 0.004, 0.034), (0.086, 0.008, 0.041), (0.098, 0.01, 0.045)],
                 [0.012, 0.011, 0.014], osso, 14, None, True, True, 3)
    trochanter = ball("trocanter", (0.062, -0.016, 0.028), (0.014, 0.012, 0.013), osso, 16)
    cond_a = ball("condiloA", (-0.108, 0.012, 0.028), (0.016, 0.013, 0.014), osso, 16)
    cond_b = ball("condiloB", (-0.106, -0.012, 0.026), (0.015, 0.012, 0.013), osso, 16)
    fused = weld("osso", [shaft, head, neck, trochanter, cond_a, cond_b], osso, 0.00135, 4)
    pits(fused, 0.0018, 36, 2.4)
    roughen(fused, 0.0008, 18, 0.6)
    # canal medular na ponta distal
    sweep("canal", [(-0.118, 0.0, 0.028), (-0.098, 0.0, 0.03)], [0.0055, 0.0045], medula, 12, None, True, True, 2)
    torus("borda", (-0.114, 0.0, 0.028), 0.009, 0.0018, poroso, (0, 1.15, 0), 16, 8)
    for i in range(4):
        x = -0.03 + i * 0.026
        sweep(f"talho{i}", [(x, 0.012, 0.042), (x + 0.014, 0.013, 0.038)],
              [0.0012, 0.00045], talho, 5, None, True, True, 2)


def make_ferrao():
    quitina = mat("ferrao", (0.26, 0.14, 0.05), 0.06, 0.26, coat=0.42, bump=0.14, bump_scale=30)
    farpa = mat("farpa", (0.16, 0.08, 0.03), 0.04, 0.3, coat=0.22)
    glandula = mat("glandula", (0.4, 0.52, 0.1), 0.0, 0.16, trans=0.4, coat=0.4, sss=0.22)
    veneno = mat("gota_veneno", (0.55, 0.72, 0.1), 0.0, 0.06, trans=0.6, coat=0.65, ior=1.36)
    junta = mat("junta", (0.32, 0.2, 0.08), 0.0, 0.4)

    pts, rads = [], []
    for i in range(11):
        t = i / 10
        pts.append((
            math.sin(t * 1.5) * 0.028,
            -t * t * 0.012,
            0.036 + t * 0.135 - t * t * 0.02,
        ))
        rads.append(0.011 * (1.0 - t * 0.94))

    def barb_profile(ang, t):
        px = math.cos(ang) * 0.62
        py = math.sin(ang) * 1.08
        return px, py

    sweep("aguilhao", pts, rads, quitina, 16, barb_profile, True, True, 4)
    for i in range(7):
        t = 0.22 + i * 0.1
        p = pts[min(9, int(t * 10))]
        side = 1 if i % 2 == 0 else -1
        sweep(f"farpa{i}", [
            (p[0], p[1], p[2]),
            (p[0] + side * 0.01, p[1] + 0.003, p[2] - 0.007),
            (p[0] + side * 0.016, p[1] + 0.002, p[2] - 0.014),
        ], [0.0022, 0.0013, 0.00025], farpa, 6, None, True, True, 2)
    sac = blob("glandula", (0.0, 0.0, 0.022), (0.03, 0.026, 0.022), glandula, [
        (0.4, 0.2, 0.1, 0.18, 0.3), (-0.3, -0.2, 0.2, 0.12, 0.25),
    ], 2.0, 24)
    roughen(sac, 0.0016, 11, 2.0)
    sweep("duto", [(0.0, 0.0, 0.038), (0.003, 0.0, 0.05)], [0.006, 0.004], junta, 10, None, True, True, 2)
    ball("gota", (pts[-1][0], pts[-1][1], pts[-1][2] + 0.004), (0.005, 0.004, 0.007), veneno, 14)
    torus("anel_base", (0.0, 0.0, 0.038), 0.013, 0.0022, quitina, (0, 0, 0), 18, 8)


def make_pele():
    pelo = mat("pelo", (0.34, 0.18, 0.09), 0.0, 0.72, bump=0.42, bump_scale=16, sss=0.08)
    carne = mat("carne", (0.5, 0.22, 0.18), 0.0, 0.46, sss=0.42)
    fio = mat("fio", (0.2, 0.1, 0.05), 0.0, 0.74)
    linha = mat("linha", (0.72, 0.58, 0.34), 0.0, 0.46)
    borda = mat("borda_pele", (0.28, 0.14, 0.08), 0.0, 0.62)

    def outline(ang):
        base = 0.09
        neck = 0.022 * max(0.0, math.cos(ang - 0.4)) ** 2
        tail = 0.02 * max(0.0, math.cos(ang + 2.4)) ** 3
        legs = 0.016 * max(0.0, math.cos(ang * 2.0 + 0.4)) ** 4
        jag = 0.008 * math.sin(ang * 7) + 0.005 * math.sin(ang * 13)
        return base + neck + tail + legs + jag

    def hide(u, v, side):
        ang = v * math.tau
        rad = u * outline(ang)
        x = math.cos(ang) * rad * 1.15
        y = math.sin(ang) * rad * 0.85
        fold = 0.012 * math.sin(u * 6 + ang) + (0.018 if u > 0.72 and math.sin(ang) < -0.2 else 0)
        z = 0.016 + 0.01 * (1 - u) + fold + 0.004 * math.sin(ang * 5)
        if side < 0:
            z -= 0.009
        return (x, y, z)

    sheet("couro", 28, 36, hide, pelo, 0.009, True)
    sheet("avesso", 16, 20, lambda u, v, side: (
        hide(0.15 + u * 0.7, v, 1)[0],
        hide(0.15 + u * 0.7, v, 1)[1],
        0.007 if side > 0 else 0.003,
    ), carne, 0.004, True)
    for i in range(260):
        u = 0.12 + rnd(i, 1.1) * 0.8
        v = rnd(i, 2.4)
        x, y, z = hide(u, v, 1)
        lean = (rnd(i, 3) - 0.5) * 0.7
        strand(f"pelo{i}", (x, y, z), (lean, (rnd(i, 4) - 0.5) * 0.55, 0.9),
               0.008 + rnd(i, 5) * 0.01, 0.00115, fio, 0.32, 4)
    for i in range(9):
        t = 0.12 + i * 0.08
        x, y, z = hide(0.42, t, 1)
        sweep(f"ponto{i}", [(x, y, z + 0.001), (x + 0.01, y + 0.003, z + 0.004), (x + 0.018, y, z + 0.001)],
              [0.0009, 0.0011, 0.0005], linha, 5, None, True, True, 2)
    for i in range(16):
        ang = i / 16 * math.tau
        x, y, z = hide(0.98, i / 16, 1)
        strand(f"desfiado{i}", (x, y, z), (math.cos(ang), math.sin(ang), 0.15), 0.012, 0.0009, borda, 0.4, 4)


def make_seda():
    seda = mat("seda", (0.9, 0.86, 0.94), 0.0, 0.2, coat=0.5, bump=0.08, bump_scale=50)
    fio = mat("fio_seda", (0.97, 0.95, 0.99), 0.0, 0.16, coat=0.55)
    miolo = mat("miolo_seda", (0.7, 0.64, 0.76), 0.0, 0.42, sss=0.1)

    body = blob("casulo", (0.0, 0.0, 0.046), (0.03, 0.024, 0.04), miolo, [
        (0.2, 0.1, 0.3, 0.08, 0.3),
    ], 1.0, 22)
    roughen(body, 0.0008, 8, 1.0)
    for band in range(28):
        pts, rads = [], []
        phase = band * 0.41
        for k in range(28):
            t = k / 27
            ang = t * math.tau * 1.55 + phase
            z = 0.01 + t * 0.072
            rad = 0.028 * math.sin(t * math.pi) ** 0.62 + 0.005
            pts.append((
                math.cos(ang) * rad,
                math.sin(ang) * rad * 0.8,
                z + 0.003 * math.sin(ang * 2 + band * 0.3),
            ))
            rads.append(0.00105)
        sweep(f"fio{band}", pts, rads, seda if band % 2 == 0 else fio, 5, None, True, True, 1)
    # teia solta
    sweep("soltoA", [(0.018, 0.01, 0.08), (0.04, 0.028, 0.1), (0.028, 0.05, 0.088), (0.052, 0.062, 0.07)],
          [0.0009, 0.0007, 0.0005, 0.0002], fio, 5, None, True, True, 3)
    sweep("soltoB", [(-0.02, -0.01, 0.02), (-0.046, -0.03, 0.012), (-0.064, -0.018, 0.008), (-0.08, -0.034, 0.005)],
          [0.0009, 0.0007, 0.00045, 0.00018], fio, 5, None, True, True, 3)
    sweep("raio", [(0.0, 0.0, 0.05), (0.03, 0.02, 0.07), (0.055, 0.01, 0.06)],
          [0.0006, 0.00045, 0.0002], fio, 4, None, True, True, 2)


def make_membrana():
    pele = mat("membrana", (0.52, 0.24, 0.3), 0.0, 0.26, trans=0.38, coat=0.16, sss=0.38, alpha=0.82)
    osso = mat("osso_asa", (0.76, 0.68, 0.52), 0.0, 0.36, sss=0.12, bump=0.1)
    veio = mat("veio", (0.4, 0.16, 0.22), 0.0, 0.34)
    garra = mat("garra_asa", (0.28, 0.18, 0.12), 0.0, 0.32)

    def wing(u, v, side):
        x = (u - 0.05) * 0.2
        y = (v - 0.5) * 0.16
        if u > 0.62:
            y *= 0.72 + 0.28 * abs(math.sin(v * math.pi * 4))
            x += 0.01 * math.sin(v * math.pi * 4)
        z = 0.018 + 0.02 * math.sin(u * math.pi) * (0.3 + 0.7 * v)
        z += 0.004 * math.sin(v * 10 + u * 3)
        if side < 0:
            z -= 0.003
        return (x, y, z)

    sheet("asa", 30, 24, wing, pele, 0.003, True)
    sweep("umero", [(-0.012, 0.0, 0.02), (0.028, 0.008, 0.034), (0.058, 0.012, 0.038)],
          [0.0042, 0.003, 0.0018], osso, 10, None, True, True, 3)
    for i, v in enumerate((0.16, 0.34, 0.52, 0.7, 0.88)):
        pts = []
        for k in range(8):
            u = 0.08 + k * 0.12
            x, y, z = wing(u, v, 1)
            pts.append((x, y, z + 0.0014))
        sweep(f"dedo{i}", pts, [0.0024, 0.0021, 0.0018, 0.0014, 0.0011, 0.0008, 0.0005, 0.00025],
              osso, 7, None, True, True, 2)
    for i in range(7):
        x0, y0, z0 = wing(0.2, 0.22 + i * 0.1, 1)
        x1, y1, z1 = wing(0.74, 0.28 + i * 0.08, 1)
        sweep(f"veia{i}", [(x0, y0, z0 + 0.001), ((x0 + x1) / 2, (y0 + y1) / 2 + 0.006, (z0 + z1) / 2), (x1, y1, z1 + 0.001)],
              [0.00065, 0.00045, 0.00022], veio, 4, None, True, True, 2)
    sweep("polegar", [(-0.01, 0.012, 0.022), (-0.018, 0.02, 0.03), (-0.012, 0.028, 0.027)],
          [0.0018, 0.0012, 0.00025], garra, 6, None, True, True, 2)
    sweep("rasgo", [wing(0.52, 0.6, 1), wing(0.7, 0.72, 1)], [0.00055, 0.00025], veio, 4, None, True, True, 2)


def make_tecido():
    pano = mat("pano", (0.52, 0.34, 0.16), 0.0, 0.74, bump=0.36, bump_scale=42)
    remendo = mat("remendo", (0.38, 0.24, 0.12), 0.0, 0.7, bump=0.26, bump_scale=32)
    linha = mat("linha_pano", (0.76, 0.66, 0.4), 0.0, 0.44)
    fio = mat("fio_pano", (0.6, 0.44, 0.26), 0.0, 0.66)

    def cloth(u, v, side):
        x = (u - 0.5) * 0.2
        y = (v - 0.5) * 0.15
        if u < 0.07 or u > 0.93 or v < 0.07 or v > 0.93:
            x += 0.007 * math.sin(v * 22)
            y += 0.006 * math.sin(u * 18)
        fold = 0.016 * math.sin(u * 12) + 0.011 * math.sin(v * 8 + u * 2.2)
        weave = 0.0014 * math.sin(u * 70) * math.sin(v * 64)
        z = 0.016 + fold + weave + 0.012 * (u - 0.5) ** 2
        if side < 0:
            z -= 0.0045
        return (x, y, z)

    sheet("pano", 32, 26, cloth, pano, 0.0045, True)
    sheet("remendo", 12, 10, lambda u, v, side: (
        (u - 0.5) * 0.058 + 0.018,
        (v - 0.5) * 0.042 - 0.01,
        0.032 + 0.003 * math.sin(u * 8) + (0.0022 if side > 0 else 0),
    ), remendo, 0.0028, True)
    for i in range(8):
        y = -0.026 + i * 0.007
        sweep(f"costura{i}", [(0.0, y, 0.034), (0.016, y + 0.002, 0.036), (0.04, y, 0.034)],
              [0.00065, 0.00085, 0.00045], linha, 4, None, True, True, 2)
    for i in range(20):
        x = -0.09 + i * 0.0095
        strand(f"franja{i}", (x, -0.074, 0.012), (0.04, -0.75, -0.12), 0.013 + rnd(i, 2) * 0.008, 0.00065, fio, 0.28, 4)
    for i in range(12):
        y = -0.06 + i * 0.011
        strand(f"lado{i}", (0.098, y, 0.014), (0.78, 0.08, -0.08), 0.01, 0.00055, fio, 0.22, 4)


def make_pena():
    raque = mat("raque", (0.9, 0.86, 0.72), 0.0, 0.26, coat=0.22)
    barba = mat("barba", (0.28, 0.5, 0.72), 0.0, 0.34, coat=0.12, sss=0.1)
    pena = mat("pena", (0.22, 0.44, 0.66), 0.0, 0.38, sss=0.12, coat=0.08)
    calamo = mat("calamo", (0.92, 0.88, 0.74), 0.0, 0.22)
    frouxa = mat("frouxa", (0.68, 0.78, 0.88), 0.0, 0.46, sss=0.16)

    sweep("raque",
          [(-0.12, 0.0, 0.016), (-0.04, 0.001, 0.026), (0.04, 0.0, 0.024), (0.11, -0.002, 0.016), (0.145, -0.003, 0.01)],
          [0.0032, 0.0026, 0.0018, 0.001, 0.00025], raque, 10, None, True, True, 4)
    sweep("calamo", [(-0.148, 0.0, 0.012), (-0.12, 0.0, 0.016)], [0.0024, 0.003], calamo, 10, None, True, True, 2)

    # vexilo feito de barbas sobrepostas, não de uma lâmina lisa
    for i in range(64):
        t = i / 63
        x = -0.115 + t * 0.25
        z = 0.02 + 0.006 * math.sin(t * math.pi) - t * 0.006
        span_l = 0.058 * (math.sin(max(0.03, t) * math.pi) ** 0.55) * (0.35 + 0.65 * t)
        span_r = span_l * 0.58
        if 0.47 < t < 0.53:
            span_l *= 0.35
        lean = 0.012 + t * 0.01
        sweep(f"barbaE{i}", [(x, 0.001, z), (x + lean, span_l * 0.55, z + 0.002), (x + lean * 1.4, span_l, z - 0.001)],
              [0.0007, 0.00045, 0.00012], barba if i % 2 == 0 else pena, 4, None, True, True, 1)
        sweep(f"barbaD{i}", [(x, -0.001, z), (x + lean * 0.8, -span_r * 0.55, z + 0.0015), (x + lean * 1.2, -span_r, z - 0.001)],
              [0.00065, 0.0004, 0.0001], pena, 4, None, True, True, 1)
    for i in range(16):
        strand(f"penugem{i}", (-0.128, (rnd(i, 2) - 0.5) * 0.008, 0.012),
               ((rnd(i, 3) - 0.5), (rnd(i, 4) - 0.5), 0.55), 0.012, 0.0006, frouxa, 0.4, 4)


def make_seiva():
    casca = mat("casca_seiva", (0.3, 0.16, 0.07), 0.0, 0.66, bump=0.48, bump_scale=12)
    madeira = mat("madeira_seiva", (0.5, 0.34, 0.16), 0.0, 0.5, bump=0.2)
    seiva = mat("seiva", (0.22, 0.52, 0.1), 0.0, 0.05, trans=0.75, coat=0.7, sss=0.12, ior=1.36)
    folha = mat("folha_seiva", (0.16, 0.4, 0.1), 0.0, 0.36, sss=0.22, bump=0.16)
    bolha = mat("bolha_seiva", (0.55, 0.8, 0.22), 0.0, 0.04, trans=0.55, coat=0.7)

    sweep("galho", [(-0.07, 0.0, 0.02), (-0.02, 0.004, 0.026), (0.04, -0.002, 0.024), (0.08, 0.002, 0.02)],
          [0.016, 0.018, 0.015, 0.012], casca, 14, None, True, True, 3)
    roughen(bpy.data.objects["galho"], 0.0018, 12, 1.4)
    sweep("corte", [(0.078, 0.002, 0.02), (0.09, 0.002, 0.02)], [0.011, 0.01], madeira, 12, None, True, True, 2)
    drop = blob("gota", (0.01, 0.0, 0.04), (0.026, 0.02, 0.022), seiva, [
        (0.3, 0.1, -0.4, 0.22, 0.28), (-0.2, 0.2, 0.2, 0.1, 0.25),
    ], 0.8, 24)
    roughen(drop, 0.0012, 6, 0.8)
    ball("menisco", (0.01, 0.0, 0.026), (0.018, 0.014, 0.007), seiva, 16)
    ball("bolhaA", (0.018, 0.006, 0.042), (0.005, 0.005, 0.005), bolha, 12)
    ball("bolhaB", (0.002, -0.006, 0.036), (0.0035, 0.0035, 0.0035), bolha, 10)
    sweep("fio", [(0.02, -0.01, 0.03), (0.028, -0.016, 0.016), (0.03, -0.018, 0.008)],
          [0.003, 0.0022, 0.001], seiva, 8, None, True, True, 2)

    def leaf(u, v, side):
        x = (u - 0.15) * 0.07 - 0.045
        y = (v - 0.5) * 0.038 * math.sin(max(0.05, u) * math.pi) + 0.038
        z = 0.022 + 0.006 * math.sin(u * math.pi) + (0.001 if side > 0 else -0.001)
        return (x, y, z)

    sheet("folha", 14, 10, leaf, folha, 0.0018, True)
    sweep("peciolo", [(-0.05, 0.028, 0.02), (-0.03, 0.036, 0.024)], [0.0014, 0.0007], folha, 6, None, True, True, 2)


def make_gel():
    gel = mat("gel", (0.05, 0.32, 0.16), 0.0, 0.12, trans=0.38, coat=0.35, sss=0.28, ior=1.34)
    nucleo = mat("nucleo_gel", (0.28, 0.78, 0.42), 0.0, 0.18, emit=0.55, trans=0.25)
    bolha = mat("bolha_gel", (0.55, 0.9, 0.7), 0.0, 0.04, trans=0.72, coat=0.8, alpha=0.45)
    filme = mat("filme", (0.18, 0.55, 0.34), 0.0, 0.08, trans=0.55, alpha=0.5)

    body = blob("gel", (0.0, 0.0, 0.036), (0.046, 0.038, 0.03), gel, [
        (0.7, 0.15, 0.1, 0.7, 0.16), (-0.55, 0.4, -0.05, 0.55, 0.14),
        (0.1, -0.65, 0.15, 0.5, 0.14), (-0.15, -0.1, -0.7, 0.35, 0.14),
    ], 1.6, 32)
    bm = bmesh.new()
    bm.from_mesh(body.data)
    for v in bm.verts:
        # base achatada e lóbulos que quebram o oval
        if v.co.z < 0.018:
            v.co.z = 0.012 + (v.co.z - 0.012) * 0.35
        v.co.x += 0.01 * math.sin(v.co.y * 80 + v.co.z * 40)
        v.co.y += 0.008 * math.cos(v.co.x * 70)
    bm.to_mesh(body.data)
    bm.free()
    body.data.update()
    roughen(body, 0.0024, 5.2, 1.6)
    ball("nucleo", (0.004, -0.004, 0.034), (0.012, 0.01, 0.011), nucleo, 16)
    for i, loc in enumerate(((0.016, 0.01, 0.044), (-0.012, 0.008, 0.04), (0.008, -0.014, 0.028), (-0.006, -0.006, 0.048), (0.02, -0.006, 0.036))):
        ball(f"bolha{i}", loc, (0.0055, 0.005, 0.005), bolha, 12)
    ball("pingo", (0.032, -0.02, 0.014), (0.01, 0.008, 0.012), gel, 14)
    sweep("fio_gel", [(0.02, -0.012, 0.024), (0.03, -0.018, 0.016)], [0.0035, 0.0025], filme, 8, None, True, True, 2)


def make_veneno():
    membrana = mat("bolsa", (0.38, 0.55, 0.08), 0.0, 0.14, trans=0.5, coat=0.42, sss=0.22)
    fluido = mat("fluido", (0.28, 0.46, 0.04), 0.0, 0.1, trans=0.4, emit=0.12)
    ducto = mat("ducto", (0.5, 0.56, 0.22), 0.0, 0.28, sss=0.15)
    gota = mat("gota_v", (0.55, 0.74, 0.12), 0.0, 0.05, trans=0.62, coat=0.7)
    veia = mat("veia_v", (0.24, 0.36, 0.06), 0.0, 0.34)

    sac = blob("bolsa", (0.0, 0.0, 0.03), (0.034, 0.028, 0.03), membrana, [
        (0.3, 0.1, -0.2, 0.16, 0.28), (-0.25, 0.2, 0.15, 0.12, 0.24), (0.05, -0.3, 0.2, 0.1, 0.22),
    ], 2.2, 28)
    roughen(sac, 0.0014, 9, 2.2)
    ball("fluido", (0.0, 0.0, 0.026), (0.024, 0.02, 0.02), fluido, 20)
    sweep("pescoco", [(0.0, 0.0, 0.052), (0.003, 0.002, 0.07), (0.006, 0.0, 0.086), (0.004, -0.002, 0.098)],
          [0.009, 0.006, 0.0045, 0.0035], ducto, 12, None, True, True, 3)
    ball("gota", (0.004, -0.002, 0.106), (0.006, 0.005, 0.008), gota, 14)
    for i in range(6):
        ang = i / 6 * math.tau
        sweep(f"veia{i}", [
            (math.cos(ang) * 0.008, math.sin(ang) * 0.007, 0.042),
            (math.cos(ang) * 0.026, math.sin(ang) * 0.02, 0.03),
            (math.cos(ang) * 0.018, math.sin(ang) * 0.014, 0.016),
        ], [0.0011, 0.00075, 0.00035], veia, 5, None, True, True, 2)


def make_espectro():
    veu = mat("veu", (0.42, 0.28, 0.72), 0.0, 0.16, trans=0.5, emit=0.4, alpha=0.5, coat=0.18)
    nucleo = mat("nucleo_esp", (0.7, 0.58, 1.0), 0.0, 0.1, emit=1.6, trans=0.28)
    fio = mat("fio_esp", (0.55, 0.4, 0.88), 0.0, 0.18, emit=0.55, alpha=0.55, trans=0.32)

    body = blob("vulto", (0.0, 0.0, 0.062), (0.028, 0.024, 0.038), veu, [
        (0.2, 0.1, 0.4, 0.2, 0.3), (-0.3, 0.15, 0.1, 0.14, 0.25), (0.1, -0.25, -0.2, 0.12, 0.22),
    ], 3.0, 26)
    roughen(body, 0.003, 4.2, 3.0)
    ball("nucleo", (0.0, 0.0, 0.064), (0.011, 0.01, 0.013), nucleo, 16)

    def veil(u, v, side):
        x = (u - 0.5) * 0.07
        y = (v - 0.2) * 0.055
        z = 0.055 - v * 0.045 + 0.012 * math.sin(u * 9 + v * 5)
        if side < 0:
            z -= 0.0018
        return (x, y, z)

    sheet("manto", 18, 14, veil, veu, 0.0018, True)
    for i in range(8):
        ang = -0.9 + i * 0.26
        sweep(f"tentaculo{i}", [
            (math.sin(ang) * 0.01, math.cos(ang) * 0.008, 0.042),
            (math.sin(ang) * 0.02, math.cos(ang) * 0.016, 0.022),
            (math.sin(ang) * 0.03, math.cos(ang) * 0.022, 0.008),
            (math.sin(ang) * 0.034, math.cos(ang) * 0.026, 0.002),
        ], [0.0036, 0.0024, 0.0012, 0.0003], fio, 6, None, True, True, 3)


def make_brasa():
    carvao = mat("carvao", (0.07, 0.05, 0.04), 0.0, 0.8, bump=0.42, bump_scale=18)
    fenda = mat("fenda", (1.0, 0.28, 0.04), 0.0, 0.32, emit=5.0)
    chama = mat("chama", (1.0, 0.42, 0.06), 0.0, 0.18, emit=2.4, trans=0.45, alpha=0.5)
    cinza = mat("cinza", (0.32, 0.28, 0.24), 0.0, 0.72)

    rock_obj = rock("brasa", (0.0, 0.0, 0.03), (0.04, 0.034, 0.03), carvao, 2.4)
    pits(rock_obj, 0.0032, 13, 1.5)
    cracks = [
        [(-0.022, 0.0, 0.042), (-0.006, 0.007, 0.052), (0.012, 0.0, 0.048), (0.026, -0.004, 0.038)],
        [(0.0, -0.018, 0.036), (0.005, -0.004, 0.05), (0.0, 0.014, 0.052)],
        [(-0.016, 0.014, 0.034), (-0.006, 0.004, 0.046), (0.01, 0.016, 0.04)],
        [(0.008, 0.01, 0.04), (0.016, 0.002, 0.048), (0.02, -0.01, 0.036)],
    ]
    for i, pts in enumerate(cracks):
        sweep(f"fenda{i}", pts, [0.002, 0.0026, 0.0018, 0.001][:len(pts)], fenda, 6, None, True, True, 2)
    for i, (x, y) in enumerate(((-0.01, 0.004), (0.008, -0.003), (0.0, 0.012), (-0.002, -0.01))):
        sweep(f"chama{i}", [
            (x, y, 0.05), (x + 0.004, y, 0.07), (x - 0.003, y + 0.003, 0.092), (x + 0.002, y, 0.112 - i * 0.01),
        ], [0.007, 0.0055, 0.003, 0.0005], chama, 8, None, True, True, 3)
    ball("cinzaA", (0.032, 0.016, 0.007), (0.006, 0.005, 0.003), cinza, 8, False)
    ball("cinzaB", (-0.028, -0.014, 0.006), (0.005, 0.004, 0.003), cinza, 8, False)


def make_luz():
    folha = mat("folha_luz", (0.2, 0.38, 0.14), 0.0, 0.38, sss=0.22, bump=0.16)
    orvalho = mat("orvalho", (0.92, 0.86, 0.45), 0.0, 0.03, trans=0.8, coat=0.85, emit=0.7, ior=1.33)
    brilho = mat("brilho", (1.0, 0.95, 0.65), 0.0, 0.08, emit=2.2)

    def leaf(u, v, side):
        x = (u - 0.5) * 0.145
        taper = math.sin(max(0.02, u) * math.pi) ** 0.65
        y = (v - 0.5) * 0.078 * (0.28 + 0.72 * taper)
        z = 0.014 + 0.008 * math.sin(u * math.pi) + 0.003 * math.cos(v * math.pi)
        if side < 0:
            z -= 0.0018
        return (x, y, z)

    sheet("folha", 22, 14, leaf, folha, 0.0018, True)
    sweep("nervura", [leaf(0.06, 0.5, 1), leaf(0.5, 0.5, 1), leaf(0.94, 0.5, 1)],
          [0.0011, 0.0009, 0.00035], folha, 6, None, True, True, 2)
    for i, v in enumerate((0.28, 0.4, 0.6, 0.72)):
        sweep(f"nerv{i}", [leaf(0.35, 0.5, 1), leaf(0.55, v, 1)], [0.0005, 0.00025], folha, 4, None, True, True, 2)
    drops = ((0.28, 0.46, 0.011), (0.5, 0.62, 0.009), (0.66, 0.38, 0.008), (0.42, 0.3, 0.007), (0.58, 0.5, 0.006))
    for i, (u, v, r) in enumerate(drops):
        x, y, z = leaf(u, v, 1)
        ball(f"gota{i}", (x, y, z + r * 0.65), (r, r * 0.9, r * 0.72), orvalho, 16)
        ball(f"faisca{i}", (x, y, z + r * 1.05), (r * 0.26, r * 0.26, r * 0.26), brilho, 10)


def make_raio():
    fulgurito = mat("fulgurito", (0.4, 0.66, 0.95), 0.04, 0.1, emit=1.5, trans=0.38, coat=0.5)
    nucleo = mat("nucleo_raio", (0.78, 0.92, 1.0), 0.0, 0.06, emit=3.4)
    pedra = mat("pedra_raio", (0.2, 0.2, 0.22), 0.0, 0.72, bump=0.32)
    chamusco = mat("chamusco", (0.06, 0.05, 0.05), 0.0, 0.82)

    rock("base", (0.0, 0.0, 0.014), (0.03, 0.026, 0.012), pedra, 4.1)
    ball("marca", (0.0, 0.0, 0.022), (0.016, 0.014, 0.004), chamusco, 12)
    path = [
        (0.0, 0.0, 0.024), (0.014, -0.007, 0.05), (-0.01, 0.009, 0.076),
        (0.012, 0.004, 0.102), (-0.006, -0.007, 0.126), (0.008, 0.002, 0.15),
    ]
    sweep("raio", path, [0.009, 0.0075, 0.0065, 0.005, 0.0032, 0.0008], fulgurito, 8, None, False, True, 3)
    sweep("nucleo", path, [0.0036, 0.003, 0.0024, 0.0018, 0.001, 0.0003], nucleo, 6, None, True, True, 2)
    sweep("ramoA", [path[2], (0.022, 0.016, 0.088), (0.032, 0.022, 0.098)], [0.0032, 0.0018, 0.0004], fulgurito, 6, None, False, True, 2)
    sweep("ramoB", [path[3], (-0.018, -0.012, 0.112), (-0.028, -0.006, 0.122)], [0.0028, 0.0015, 0.00035], fulgurito, 6, None, False, True, 2)
    sweep("ramoC", [path[4], (0.016, 0.01, 0.136), (0.022, 0.014, 0.144)], [0.002, 0.001, 0.0003], fulgurito, 5, None, False, True, 2)


def make_casca():
    casca = mat("casca", (0.26, 0.14, 0.07), 0.0, 0.72, bump=0.52, bump_scale=11)
    cerne = mat("cerne", (0.52, 0.34, 0.16), 0.0, 0.48, bump=0.22, bump_scale=18)
    liquen = mat("liquen", (0.3, 0.4, 0.16), 0.0, 0.62, bump=0.22)
    fibra = mat("fibra", (0.38, 0.24, 0.1), 0.0, 0.64)

    def bark(u, v, side):
        x = (u - 0.5) * 0.18
        y = (v - 0.5) * 0.125
        curve = 0.022 * math.sin(u * math.pi)
        fissure = 0.012 * abs(math.sin(v * 18)) + 0.007 * abs(math.sin(u * 8 + v * 3))
        z = 0.02 + curve + fissure
        if side < 0:
            z -= 0.016
        return (x, y, z)

    placa = sheet("placa", 28, 20, bark, casca, 0.016, True)
    roughen(placa, 0.0016, 11, 1.3)
    sheet("cerne", 16, 12, lambda u, v, side: (
        (u - 0.5) * 0.12,
        (v - 0.5) * 0.08,
        0.006 + 0.003 * math.sin(v * 12) + (0.002 if side > 0 else 0),
    ), cerne, 0.004, True)
    for i in range(5):
        sweep(f"lasca{i}", [
            (-0.045 + i * 0.028, 0.05, 0.03),
            (-0.032 + i * 0.028, 0.064, 0.038),
            (-0.02 + i * 0.026, 0.072, 0.028),
        ], [0.0036, 0.0026, 0.0008], fibra, 6, None, True, True, 2)
    ball("liquen", (0.042, -0.022, 0.036), (0.016, 0.012, 0.004), liquen, 12)
    ball("liquenB", (-0.03, 0.02, 0.034), (0.01, 0.008, 0.003), liquen, 10)


def make_quitina():
    casco = mat("quitina", (0.12, 0.36, 0.32), 0.1, 0.2, coat=0.6, bump=0.16, bump_scale=24)
    bordo = mat("bordo_q", (0.08, 0.22, 0.2), 0.08, 0.26, coat=0.32)
    poro = mat("poro", (0.06, 0.14, 0.12), 0.0, 0.4)
    cerda = mat("cerda", (0.18, 0.14, 0.08), 0.0, 0.5)

    def plate(u, v, side, ox=0.0, oy=0.0, dome=0.03):
        x = (u - 0.5) * 0.09 + ox
        y = (v - 0.5) * 0.07 + oy
        z = 0.012 + dome * math.sin(u * math.pi) * math.sin(v * math.pi)
        z += 0.003 * math.sin(v * 16)
        if side < 0:
            z -= 0.005
        return (x, y, z)

    sheet("elitrosE", 18, 16, lambda u, v, s: plate(u, v, s, -0.028, 0.01, 0.028), casco, 0.005, True)
    sheet("elitrosD", 18, 16, lambda u, v, s: plate(u, v, s, 0.03, -0.006, 0.026), casco, 0.005, True)
    sheet("pronoto", 14, 12, lambda u, v, s: plate(u, v, s, 0.0, -0.04, 0.018), casco, 0.004, True)
    sweep("sutura", [plate(0.5, 0.08, 1, -0.028, 0.01), plate(0.5, 0.5, 1, -0.028, 0.01), plate(0.5, 0.92, 1, -0.028, 0.01)],
          [0.002, 0.0024, 0.0016], bordo, 6, None, True, True, 2)
    for i in range(12):
        u = 0.2 + rnd(i, 1) * 0.6
        v = 0.2 + rnd(i, 2) * 0.6
        x, y, z = plate(u, v, 1, -0.01, 0.0, 0.026)
        ball(f"poro{i}", (x, y, z + 0.001), (0.002, 0.002, 0.0012), poro, 8)
        if i % 2 == 0:
            strand(f"cerda{i}", (x, y, z), (0.1, 0.15, 0.9), 0.007, 0.00045, cerda, 0.18, 4)
    sweep("borda", [plate(0.05, 0.2, 1, 0.03, -0.006), plate(0.02, 0.5, 1, 0.03, -0.006), plate(0.08, 0.82, 1, 0.03, -0.006)],
          [0.0018, 0.0022, 0.0014], bordo, 6, None, True, True, 2)


def make_escama():
    hide = mat("couro_escama", (0.26, 0.08, 0.06), 0.0, 0.55, bump=0.22, sss=0.1)
    escama = mat("escama", (0.58, 0.1, 0.07), 0.14, 0.2, coat=0.7, bump=0.1, bump_scale=30)
    quilha = mat("quilha", (0.76, 0.26, 0.1), 0.1, 0.16, coat=0.55)
    raiz = mat("raiz_escama", (0.38, 0.14, 0.08), 0.0, 0.45)

    def skin(u, v, side):
        x = (u - 0.5) * 0.16
        y = (v - 0.5) * 0.125
        z = 0.012 + 0.006 * math.sin(u * 6) * math.sin(v * 5)
        if side < 0:
            z -= 0.006
        return (x, y, z)

    sheet("pele", 18, 14, skin, hide, 0.006, True)

    def scale_plate(name, cx, cy, cz, yaw, size):
        def point(u, v, side):
            x = (u - 0.12) * size
            y = (v - 0.5) * size * 0.7 * math.sin(max(0.04, u) * math.pi) ** 0.55
            keel = 0.0045 * math.sin(v * math.pi) * (1 - u * 0.7)
            z = cz + 0.003 + keel + 0.004 * u
            if side < 0:
                z -= 0.0018
            xr = x * math.cos(yaw) - y * math.sin(yaw)
            yr = x * math.sin(yaw) + y * math.cos(yaw)
            return (cx + xr, cy + yr, z)
        sheet(name, 12, 8, point, escama, 0.0018, True)
        sweep(name + "q", [
            (cx, cy, cz + 0.006),
            (cx + math.cos(yaw) * size * 0.72, cy + math.sin(yaw) * size * 0.72, cz + 0.009),
        ], [0.0015, 0.0004], quilha, 5, None, True, True, 2)

    rows = [(0.2, 4), (0.4, 5), (0.6, 5), (0.8, 4)]
    n = 0
    for v, count in rows:
        for i in range(count):
            u = 0.16 + i * (0.68 / max(1, count - 1))
            x, y, z = skin(u, v, 1)
            scale_plate(f"esc{n}", x, y, z, 0.12 * ((i % 2) - 0.5), 0.036)
            n += 1
    sweep("raiz", [(-0.05, -0.032, 0.016), (-0.062, -0.042, 0.022)], [0.0036, 0.0016], raiz, 8, None, True, True, 2)


def make_malha():
    aco = mat("aco", (0.58, 0.6, 0.64), 1.0, 0.2, coat=0.16, bump=0.05)
    rebite = mat("rebite", (0.42, 0.44, 0.48), 1.0, 0.26)
    couro = mat("couro_malha", (0.26, 0.14, 0.07), 0.0, 0.62, bump=0.22)
    fivela = mat("fivela_m", (0.5, 0.42, 0.22), 0.85, 0.28)

    def pad(u, v, side):
        x = (u - 0.5) * 0.12
        y = (v - 0.5) * 0.105
        # canto rasgado
        if u > 0.86 and v < 0.2:
            x -= 0.012
            y += 0.008
        z = 0.01 + 0.004 * math.sin(u * 5)
        if side < 0:
            z -= 0.006
        return (x, y, z)

    sheet("forro", 14, 12, pad, couro, 0.006, True)
    rows, cols = 7, 8
    major, minor = 0.0074, 0.00135
    pitch_x, pitch_y = 0.0092, 0.0084
    for r in range(rows):
        for c in range(cols):
            x = -0.048 + c * pitch_x + (pitch_x * 0.5 if r % 2 else 0)
            y = -0.038 + r * pitch_y
            # anéis deitados e anéis de pé se atravessam
            if (r + c) % 2 == 0:
                rot = (0.0, 0.0, 0.0)
                z = 0.018
            else:
                rot = (math.pi / 2, 0.0, 0.15)
                z = 0.022
            torus(f"elo{r}_{c}", (x, y, z), major, minor, aco, rot, 12, 6)
    for i in range(4):
        ball(f"rebite{i}", (-0.055 + i * 0.036, 0.05, 0.016), (0.0022, 0.0022, 0.0016), rebite, 8)
    sweep("tira", [(-0.06, -0.055, 0.012), (0.0, -0.06, 0.014), (0.055, -0.052, 0.012)],
          [0.005, 0.0055, 0.005], couro, 8, None, True, True, 2)
    torus("fivela", (0.0, -0.062, 0.016), 0.009, 0.0015, fivela, (1.15, 0, 0), 16, 8)
    box("lingueta", (0.0, -0.062, 0.016), (0.0012, 0.008, 0.0012), fivela, bevel=0.2)


def make_cristal():
    quartzo = mat("quartzo", (0.38, 0.72, 0.84), 0.0, 0.03, trans=0.82, coat=0.42, emit=0.18, ior=1.54)
    nucleo = mat("nucleo_cristal", (0.5, 0.88, 1.0), 0.0, 0.06, emit=1.9, trans=0.42)
    matriz = mat("matriz", (0.26, 0.24, 0.22), 0.0, 0.74, bump=0.3)
    incluso = mat("incluso", (0.7, 0.9, 0.95), 0.0, 0.08, emit=0.9, trans=0.5)

    rock("matriz", (-0.006, 0.004, 0.018), (0.028, 0.022, 0.016), matriz, 5.2)
    rock("matrizB", (0.016, -0.01, 0.014), (0.02, 0.016, 0.012), matriz, 6.4)
    rock("matrizC", (-0.018, -0.012, 0.012), (0.016, 0.014, 0.01), matriz, 7.1)
    specs = [
        ((0.0, 0.0, 0.02), 0.115, 0.017, (0.06, 0.03, 0.08)),
        ((0.022, 0.012, 0.018), 0.072, 0.011, (0.42, -0.18, 0.48)),
        ((-0.02, 0.01, 0.018), 0.062, 0.01, (-0.36, 0.14, -0.38)),
        ((0.012, -0.016, 0.016), 0.05, 0.0085, (0.5, 0.28, 0.78)),
        ((-0.012, -0.014, 0.016), 0.042, 0.0075, (-0.22, -0.38, 0.28)),
        ((0.006, 0.018, 0.016), 0.034, 0.006, (0.2, 0.5, -0.2)),
    ]
    for i, (loc, h, r, rot) in enumerate(specs):
        hex_crystal(f"prisma{i}", loc, h, r, quartzo, rot, 0.34)
    hex_crystal("nucleo", (0.0, 0.0, 0.03), 0.062, 0.007, nucleo, (0.06, 0.03, 0.08), 0.38)
    ball("incluso", (0.005, 0.002, 0.052), (0.0035, 0.0035, 0.005), incluso, 10)


# ---------------------------------------------------------------------------
# Relíquias
# ---------------------------------------------------------------------------

def make_galhardo():
    osso = mat("galhada", (0.7, 0.58, 0.38), 0.0, 0.36, bump=0.24, bump_scale=14, sss=0.08)
    madeira = mat("madeira", (0.26, 0.14, 0.07), 0.0, 0.55, bump=0.28)
    ferro = mat("ferro", (0.16, 0.16, 0.18), 0.85, 0.32)
    placa = gold()
    gema = mat("gema_g", (0.55, 0.06, 0.06), 0.08, 0.06, trans=0.45, coat=0.55, emit=0.15)

    box("tabua", (0.0, 0.018, 0.055), (0.085, 0.012, 0.075), madeira, (1.15, 0, 0), 0.1)
    box("moldura", (0.0, 0.01, 0.055), (0.092, 0.006, 0.082), ferro, (1.15, 0, 0), 0.08)

    def antler(prefix, sign):
        sweep(prefix, [
            (sign * 0.008, 0.0, 0.04),
            (sign * 0.018, 0.004, 0.09),
            (sign * 0.028, -0.002, 0.14),
            (sign * 0.02, 0.006, 0.185),
        ], [0.011, 0.0085, 0.0055, 0.0016], osso, 14, horn_profile, True, True, 4)
        sweep(prefix + "a", [(sign * 0.022, 0.002, 0.11), (sign * 0.042, 0.01, 0.145), (sign * 0.05, 0.008, 0.16)],
              [0.0045, 0.0028, 0.0008], osso, 10, None, True, True, 3)
        sweep(prefix + "b", [(sign * 0.026, 0.0, 0.15), (sign * 0.04, -0.01, 0.178), (sign * 0.036, -0.012, 0.195)],
              [0.0036, 0.0022, 0.0007], osso, 8, None, True, True, 3)
        sweep(prefix + "c", [(sign * 0.016, 0.004, 0.08), (sign * 0.03, 0.012, 0.1)],
              [0.0032, 0.0008], osso, 8, None, True, True, 2)
        # roseta na base
        torus(prefix + "rosa", (sign * 0.01, 0.0, 0.042), 0.012, 0.0024, osso, (1.15, 0, 0), 16, 8)

    antler("galhoE", -1)
    antler("galhoD", 1)
    roughen(bpy.data.objects["galhoE"], 0.0009, 14, 1.0)
    roughen(bpy.data.objects["galhoD"], 0.0009, 14, 2.2)
    torus("aroE", (-0.018, 0.0, 0.085), 0.012, 0.002, placa, (1.15, 0.15, 0), 18, 8)
    torus("aroD", (0.02, 0.0, 0.082), 0.011, 0.002, placa, (1.15, -0.15, 0), 18, 8)
    box("chapa", (0.0, -0.012, 0.032), (0.028, 0.004, 0.014), ferro, bevel=0.15)
    ball("rubi", (0.0, -0.016, 0.032), (0.006, 0.004, 0.006), gema, 12)
    for i, x in enumerate((-0.03, 0.03)):
        ball(f"prego{i}", (x, -0.01, 0.028), (0.002, 0.002, 0.002), ferro, 8)


def make_avo():
    jade = mat("jade", (0.16, 0.46, 0.3), 0.04, 0.16, coat=0.5, sss=0.22, bump=0.08)
    ouro = gold()
    perola = mat("perola", (0.9, 0.88, 0.8), 0.05, 0.1, coat=0.65, sss=0.15)
    nervura = mat("nervura_jade", (0.1, 0.34, 0.22), 0.02, 0.26)
    flor = mat("flor_jade", (0.85, 0.78, 0.7), 0.0, 0.28, sss=0.15)

    def pad(u, v, side):
        ang = v * math.tau
        rad = u * 0.072
        rad *= 0.9 + 0.1 * math.sin(ang * 10)
        # recorte da vitória-régia
        if abs(((ang + 0.2) % (math.tau / 8)) - math.tau / 16) < 0.08 and u > 0.82:
            rad *= 0.86
        x = math.cos(ang) * rad
        y = math.sin(ang) * rad
        rim = 0.008 * max(0.0, u - 0.78) / 0.22
        z = 0.016 + 0.012 * (1 - u) + rim + 0.002 * math.sin(ang * 8)
        if side < 0:
            z -= 0.005
        return (x, y, z)

    sheet("folha", 20, 36, pad, jade, 0.005, True)
    torus("aro", (0.0, 0.0, 0.014), 0.07, 0.0028, ouro, (0, 0, 0), 40, 8)
    for i in range(10):
        ang = i / 10 * math.tau
        sweep(f"nerv{i}", [(0, 0, 0.026), (math.cos(ang) * 0.052, math.sin(ang) * 0.052, 0.02)],
              [0.0015, 0.0005], nervura, 5, None, True, True, 2)
    # flor
    for i in range(6):
        ang = i / 6 * math.tau
        ball(f"petala{i}", (math.cos(ang) * 0.01, math.sin(ang) * 0.01, 0.03), (0.008, 0.005, 0.003), flor, 10)
    ball("botao", (0.0, 0.0, 0.032), (0.006, 0.006, 0.005), jade, 12)
    for i, loc in enumerate(((0.022, 0.012, 0.028), (-0.018, 0.016, 0.026), (0.008, -0.022, 0.027), (-0.01, -0.016, 0.026))):
        ball(f"perola{i}", loc, (0.0045, 0.0045, 0.0035), perola, 12)


def make_mask():
    terra = mat("terracota", (0.6, 0.3, 0.16), 0.0, 0.5, bump=0.24, bump_scale=16)
    pintura = mat("pintura", (0.12, 0.26, 0.42), 0.0, 0.38)
    ouro = gold()
    corda = mat("corda", (0.42, 0.3, 0.14), 0.0, 0.62)
    olho = mat("olho_mascara", (0.06, 0.04, 0.03), 0.0, 0.45)

    obj = ball("rosto", (0.0, 0.0, 0.07), (0.042, 0.028, 0.055), terra, 32, True)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for v in bm.verts:
        x, y, z = v.co
        # frente da máscara em -Y
        front = max(0.0, -y / 0.028)
        # órbitas
        for sx in (-0.016, 0.016):
            d = (x - sx) ** 2 + (z - 0.082) ** 2
            if d < 0.00018 and y < 0:
                v.co.y += 0.01 * (1 - d / 0.00018) * front
        # nariz
        nd = x * x + (z - 0.062) ** 2
        if nd < 0.0002 and y < 0:
            v.co.y -= 0.012 * (1 - nd / 0.0002)
        # boca
        if abs(z - 0.042) < 0.006 and abs(x) < 0.016 and y < 0:
            v.co.y += 0.004
        # achatar o verso
        if y > 0.004:
            v.co.y *= 0.35
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    roughen(obj, 0.0007, 14, 2.0)
    ball("orbitaE", (-0.016, -0.02, 0.082), (0.008, 0.004, 0.006), olho, 12)
    ball("orbitaD", (0.016, -0.02, 0.082), (0.008, 0.004, 0.006), olho, 12)
    sweep("nariz", [(0.0, -0.022, 0.072), (0.0, -0.034, 0.058), (0.0, -0.024, 0.05)],
          [0.004, 0.006, 0.0035], terra, 8, None, True, True, 3)
    sweep("boca", [(-0.014, -0.02, 0.04), (0.0, -0.024, 0.036), (0.014, -0.02, 0.04)],
          [0.0018, 0.0022, 0.0018], pintura, 6, None, True, True, 2)
    sweep("faixa", [(-0.036, -0.018, 0.098), (0.0, -0.024, 0.104), (0.036, -0.018, 0.098)],
          [0.0028, 0.0032, 0.0028], pintura, 6, None, True, True, 2)
    torus("filete", (0.0, -0.004, 0.07), 0.044, 0.0018, ouro, (1.15, 0, 0), 32, 8)
    sweep("racha", [(0.01, -0.022, 0.092), (0.016, -0.02, 0.072), (0.012, -0.018, 0.052)],
          [0.0007, 0.0009, 0.0004], olho, 4, None, True, True, 2)
    sweep("cordao", [(-0.028, 0.004, 0.118), (-0.04, 0.016, 0.138), (-0.018, 0.024, 0.15)],
          [0.0014, 0.0014, 0.0008], corda, 6, None, True, True, 3)
    ball("conta", (-0.018, 0.024, 0.15), (0.003, 0.003, 0.003), ouro, 8)


def make_lake_tear():
    prata = silver()
    perola = mat("lagrima", (0.68, 0.82, 0.9), 0.04, 0.05, trans=0.58, coat=0.75, sss=0.12, ior=1.4)
    fita = mat("fita", (0.1, 0.14, 0.28), 0.0, 0.38, coat=0.18)
    gota = mat("orvalho_lago", (0.7, 0.86, 0.96), 0.0, 0.03, trans=0.72, coat=0.8)

    lathe("lagrima", [
        (0.0, 0.118), (0.006, 0.11), (0.014, 0.096), (0.022, 0.074),
        (0.026, 0.052), (0.022, 0.034), (0.012, 0.02), (0.0, 0.014),
    ], perola, 32, 0.025, 0.6)
    for i in range(5):
        ang = i / 5 * math.tau
        sweep(f"haste{i}", [
            (math.cos(ang) * 0.018, math.sin(ang) * 0.018, 0.02),
            (math.cos(ang) * 0.028, math.sin(ang) * 0.028, 0.05),
            (math.cos(ang) * 0.02, math.sin(ang) * 0.02, 0.08),
            (math.cos(ang) * 0.01, math.sin(ang) * 0.01, 0.1),
        ], [0.0015, 0.0013, 0.0011, 0.0008], prata, 6, None, True, True, 3)
    torus("base", (0.0, 0.0, 0.016), 0.024, 0.002, prata, (0, 0, 0), 28, 8)
    torus("topo", (0.0, 0.0, 0.108), 0.01, 0.0015, prata, (0, 0, 0), 20, 8)
    ball("conta", (0.0, 0.0, 0.12), (0.004, 0.004, 0.004), prata, 10)
    sweep("fita", [(-0.008, 0.0, 0.118), (-0.02, 0.01, 0.136), (-0.008, 0.02, 0.15), (0.006, 0.016, 0.142)],
          [0.003, 0.004, 0.003, 0.0015], fita, 6, None, True, True, 2)
    ball("orvalho", (0.016, 0.01, 0.042), (0.0035, 0.0035, 0.0045), gota, 10)
    plinth(prata, 0.028, 0.01)


def make_spur():
    vidro = mat("vidro", (0.55, 0.62, 0.72), 0.0, 0.03, trans=0.85, coat=0.32, ior=1.5, alpha=0.35)
    esporo = mat("esporo", (0.06, 0.04, 0.08), 0.0, 0.28, emit=0.45)
    prata = silver()
    cera = mat("cera", (0.38, 0.06, 0.06), 0.0, 0.38, sss=0.12)
    rolha = mat("rolha", (0.3, 0.18, 0.08), 0.0, 0.55)

    lathe("frasco", [
        (0.0, 0.012), (0.016, 0.014), (0.018, 0.04), (0.016, 0.056),
        (0.01, 0.064), (0.008, 0.076), (0.0, 0.078),
    ], vidro, 28, 0.0, 0.0)
    ball("nuvem", (0.0, 0.0, 0.036), (0.01, 0.01, 0.012), esporo, 14)
    for i, loc in enumerate(((0.006, 0.004, 0.028), (-0.005, -0.003, 0.042), (0.003, -0.005, 0.034), (-0.004, 0.005, 0.03))):
        ball(f"grao{i}", loc, (0.0024, 0.0024, 0.0024), esporo, 8)
    lathe("tampa", [(0.0, 0.076), (0.011, 0.076), (0.012, 0.086), (0.008, 0.09), (0.0, 0.09)], prata, 18)
    ball("lacre", (0.01, 0.0, 0.072), (0.006, 0.005, 0.004), cera, 10)
    sweep("pavio", [(0.0, 0.0, 0.09), (0.0, 0.0, 0.1)], [0.0018, 0.0008], rolha, 6, None, True, True, 2)
    lathe("pe", [(0.0, 0.0), (0.022, 0.0), (0.02, 0.008), (0.014, 0.012), (0.0, 0.012)], prata, 22)
    torus("cinta", (0.0, 0.0, 0.04), 0.018, 0.0014, prata, (0, 0, 0), 22, 6)


def make_bell():
    marmore = mat("marmore", (0.84, 0.82, 0.76), 0.02, 0.26, coat=0.22, bump=0.08, bump_scale=10)
    ouro = gold()
    badalo = mat("badalo", (0.48, 0.42, 0.28), 0.75, 0.28)
    madeira = mat("jugo", (0.28, 0.16, 0.07), 0.0, 0.5, bump=0.16)

    lathe("sino", [
        (0.0, 0.1), (0.01, 0.098), (0.014, 0.086), (0.018, 0.07),
        (0.026, 0.05), (0.034, 0.03), (0.038, 0.018), (0.04, 0.012),
        (0.036, 0.008), (0.0, 0.008),
    ], marmore, 36, 0.012, 0.3)
    torus("labio", (0.0, 0.0, 0.012), 0.038, 0.0028, ouro, (0, 0, 0), 36, 8)
    torus("cinta", (0.0, 0.0, 0.048), 0.026, 0.0018, ouro, (0, 0, 0), 30, 8)
    sweep("haste_badalo", [(0.0, 0.0, 0.078), (0.0, 0.0, 0.032)], [0.0018, 0.0018], badalo, 8, None, True, True, 2)
    ball("badalo", (0.0, 0.0, 0.024), (0.007, 0.007, 0.008), badalo, 12)
    box("jugo", (0.0, 0.0, 0.11), (0.032, 0.008, 0.008), madeira, bevel=0.2)
    torus("argola", (0.0, 0.0, 0.122), 0.008, 0.0016, ouro, (1.2, 0, 0), 16, 8)
    for i in range(10):
        ang = i / 10 * math.tau
        ball(f"rebite{i}", (math.cos(ang) * 0.032, math.sin(ang) * 0.032, 0.016), (0.0018, 0.0018, 0.0018), ouro, 8)
    # inscrição em relevo
    torus("friso", (0.0, 0.0, 0.062), 0.02, 0.0012, ouro, (0, 0, 0), 28, 6)


def make_lungs():
    basalto = mat("basalto", (0.1, 0.09, 0.1), 0.05, 0.55, bump=0.32, bump_scale=14)
    magma = mat("magma", (1.0, 0.28, 0.04), 0.0, 0.28, emit=3.2)
    bronze_m = bronze()
    ferro = mat("ferro_f", (0.14, 0.13, 0.12), 0.82, 0.34)

    for side, x in (("E", -0.026), ("D", 0.026)):
        lobe = blob(f"lobulo{side}", (x, 0.0, 0.048), (0.024, 0.018, 0.034), basalto, [
            (0.2, 0.1, 0.3, 0.12, 0.3), (-0.2, -0.1, -0.2, 0.1, 0.25),
        ], 1.0 if side == "E" else 2.0, 24)
        roughen(lobe, 0.0014, 9, 1.0 if side == "E" else 2.0)
        pits(lobe, 0.0014, 16, 3.0)
        sweep(f"veia{side}", [
            (x, 0.012, 0.064), (x * 0.55, 0.014, 0.048), (x, 0.01, 0.03),
        ], [0.0018, 0.0022, 0.0012], magma, 6, None, True, True, 2)
        sweep(f"bronquio{side}", [(0.0, 0.0, 0.07), (x * 0.6, 0.004, 0.062), (x, 0.0, 0.055)],
              [0.004, 0.0032, 0.0024], bronze_m, 8, None, True, True, 2)
    sweep("traqueia", [(0.0, 0.0, 0.072), (0.0, 0.004, 0.094), (0.004, 0.0, 0.114)],
          [0.007, 0.006, 0.005], bronze_m, 12, None, True, True, 3)
    for i in range(4):
        torus(f"anelT{i}", (0.0, 0.002, 0.08 + i * 0.008), 0.007, 0.0012, bronze_m, (0, 0, 0), 14, 6)
    torus("anel", (0.0, 0.0, 0.02), 0.032, 0.0024, ferro, (0, 0, 0), 26, 8)
    plinth(ferro, 0.03, 0.012)


def make_root_crown():
    raiz = mat("raiz", (0.26, 0.16, 0.07), 0.0, 0.64, bump=0.38, bump_scale=12)
    folha = mat("folha_coroa", (0.16, 0.4, 0.12), 0.0, 0.38, sss=0.2)
    baga = mat("baga", (0.48, 0.06, 0.08), 0.0, 0.2, coat=0.45, sss=0.15)
    ouro = gold()
    musgo = mat("musgo", (0.18, 0.3, 0.1), 0.0, 0.72)

    # aro trançado de raízes, não um torus liso
    for k in range(3):
        pts, rads = [], []
        for i in range(28):
            t = i / 27
            ang = t * math.tau
            pts.append((
                math.cos(ang) * (0.04 + 0.003 * math.sin(ang * 3 + k)),
                math.sin(ang) * (0.04 + 0.003 * math.cos(ang * 2 + k)),
                0.028 + 0.004 * math.sin(ang * 4 + k * 1.2) + k * 0.003,
            ))
            rads.append(0.0032)
        sweep(f"tranca{k}", pts, rads, raiz, 7, None, True, True, 1)
    for i in range(8):
        ang = i / 8 * math.tau
        sweep(f"raiz{i}", [
            (math.cos(ang) * 0.038, math.sin(ang) * 0.038, 0.03),
            (math.cos(ang + 0.08) * 0.03, math.sin(ang + 0.08) * 0.03, 0.058),
            (math.cos(ang - 0.05) * 0.02, math.sin(ang - 0.05) * 0.02, 0.088),
            (math.cos(ang) * 0.012, math.sin(ang) * 0.012, 0.112),
        ], [0.0045, 0.0036, 0.0026, 0.001], raiz, 8, None, True, True, 3)

        def leaf(u, v, side, ang=ang):
            x = math.cos(ang) * 0.028 + (u - 0.2) * 0.022
            y = math.sin(ang) * 0.028 + (v - 0.5) * 0.012 * math.sin(max(0.05, u) * math.pi)
            z = 0.07 + u * 0.012
            return (x, y, z if side > 0 else z - 0.001)

        sheet(f"folha{i}", 8, 5, leaf, folha, 0.001, True)
    for i in range(6):
        ang = i / 6 * math.tau + 0.3
        ball(f"baga{i}", (math.cos(ang) * 0.034, math.sin(ang) * 0.034, 0.04), (0.0045, 0.0045, 0.0045), baga, 10)
    torus("fio", (0.0, 0.0, 0.034), 0.043, 0.0013, ouro, (0, 0, 0), 32, 6)
    ball("musgo", (0.02, -0.02, 0.03), (0.01, 0.008, 0.004), musgo, 10)


def make_tongue():
    lingua = mat("lingua", (0.52, 0.14, 0.18), 0.0, 0.26, sss=0.42, coat=0.28, bump=0.14)
    papila = mat("papila", (0.68, 0.26, 0.28), 0.0, 0.34, sss=0.32)
    osso = mat("osso_lingua", (0.7, 0.62, 0.46), 0.0, 0.4, bump=0.14)
    veneno = mat("veneno_h", (0.38, 0.52, 0.08), 0.0, 0.1, trans=0.42, coat=0.4)
    escama = mat("escama_h", (0.18, 0.26, 0.14), 0.08, 0.26, coat=0.32)

    sweep("lingua", [
        (0.0, 0.0, 0.03), (0.012, 0.0, 0.05), (0.032, 0.004, 0.07),
        (0.055, 0.0, 0.08), (0.078, -0.004, 0.072),
    ], [0.015, 0.013, 0.01, 0.0065, 0.0025], lingua, 16, None, True, True, 4)
    sweep("forquilhaA", [(0.072, 0.0, 0.074), (0.092, 0.01, 0.082), (0.11, 0.016, 0.078)],
          [0.0028, 0.0018, 0.0005], lingua, 8, None, True, True, 3)
    sweep("forquilhaB", [(0.072, 0.0, 0.07), (0.092, -0.01, 0.064), (0.108, -0.016, 0.058)],
          [0.0028, 0.0018, 0.0005], lingua, 8, None, True, True, 3)
    for i in range(12):
        t = 0.15 + i * 0.06
        ball(f"papila{i}", (t * 0.08, (rnd(i, 1) - 0.5) * 0.006, 0.052 + t * 0.032),
             (0.0018, 0.0018, 0.0014), papila, 8)
    lathe("base", [(0.0, 0.0), (0.026, 0.0), (0.024, 0.01), (0.016, 0.02), (0.0, 0.022)], osso, 22, 0.04, 1.0)
    ball("glandula", (-0.012, 0.012, 0.028), (0.01, 0.008, 0.008), veneno, 12)
    for i in range(5):
        ball(f"esc{i}", (-0.008 + i * 0.006, -0.014, 0.02), (0.0035, 0.0028, 0.0018), escama, 8)
    torus("aro", (0.0, 0.0, 0.016), 0.022, 0.0016, gold(), (0, 0, 0), 20, 6)


def make_eye(iris, metal_color, dragon=False):
    pedra = mat("pedra_olho", metal_color, 0.18 if dragon else 0.04, 0.26, coat=0.22, bump=0.1)
    ouro = gold()
    branco = mat("esclera", (0.88, 0.86, 0.8), 0.0, 0.2, coat=0.35, sss=0.12)
    iris_m = mat("iris", iris, 0.06, 0.14, coat=0.5, emit=0.18)
    pupila = mat("pupila", (0.02, 0.02, 0.03), 0.0, 0.18, coat=0.45)
    gema = mat("gema_olho", (0.18, 0.32, 0.68), 0.1, 0.05, trans=0.5, coat=0.65)
    cilios = mat("cilios", (0.08, 0.06, 0.05), 0.0, 0.4)

    lathe("medalhao", [
        (0.0, 0.01), (0.038, 0.012), (0.044, 0.018), (0.04, 0.026), (0.03, 0.03), (0.0, 0.03),
    ], pedra, 32, 0.015, 0.5)
    ball("globo", (0.0, -0.012, 0.042), (0.022, 0.016, 0.022), branco, 26)
    ball("iris", (0.0, -0.024, 0.042), (0.012, 0.005, 0.012), iris_m, 20)
    if dragon:
        box("pupila", (0.0, -0.028, 0.042), (0.0026, 0.0024, 0.01), pupila, bevel=0.25)
    else:
        ball("pupila", (0.0, -0.028, 0.042), (0.005, 0.0026, 0.006), pupila, 12)
    # pálpebras
    sweep("palpebraS", [(-0.02, -0.016, 0.054), (0.0, -0.022, 0.058), (0.02, -0.016, 0.054)],
          [0.003, 0.0036, 0.003], pedra, 8, None, True, True, 2)
    sweep("palpebraI", [(-0.018, -0.016, 0.03), (0.0, -0.02, 0.028), (0.018, -0.016, 0.03)],
          [0.0024, 0.0028, 0.0024], pedra, 8, None, True, True, 2)
    for i in range(7):
        x = -0.016 + i * 0.0055
        strand(f"cilio{i}", (x, -0.02, 0.054), (0.05, -0.4, 0.7), 0.008, 0.0004, cilios, 0.15, 4)
    torus("aro", (0.0, 0.0, 0.02), 0.042, 0.0028, ouro, (0, 0, 0), 32, 8)
    for i in range(8):
        ang = i / 8 * math.tau
        ball(f"engaste{i}", (math.cos(ang) * 0.038, math.sin(ang) * 0.038, 0.024), (0.0036, 0.0036, 0.0028), gema, 8)
    plinth(ouro, 0.03, 0.012)


def make_winter_tooth():
    marfim = mat("marfim_gelo", (0.84, 0.88, 0.9), 0.02, 0.18, coat=0.38, sss=0.12)
    gelo = mat("gelo", (0.62, 0.8, 0.95), 0.0, 0.04, trans=0.74, coat=0.55, emit=0.22, ior=1.31)
    prata = silver()
    geada = mat("geada", (0.86, 0.93, 0.98), 0.0, 0.32, bump=0.22)

    sweep("presa", [
        (0.0, 0.0, 0.03), (0.008, 0.0, 0.058), (0.02, 0.004, 0.088),
        (0.032, 0.0, 0.112), (0.038, -0.004, 0.128),
    ], [0.015, 0.012, 0.008, 0.004, 0.001], marfim, 16, fang_profile, True, True, 4)
    hex_crystal("geloA", (0.01, 0.01, 0.048), 0.032, 0.006, gelo, (0.4, 0.2, 0.3), 0.4)
    hex_crystal("geloB", (0.02, -0.008, 0.07), 0.026, 0.005, gelo, (-0.3, 0.4, 0.2), 0.4)
    hex_crystal("geloC", (0.004, 0.008, 0.038), 0.02, 0.004, gelo, (0.2, -0.3, 0.5), 0.4)
    hex_crystal("geloD", (0.026, 0.006, 0.09), 0.016, 0.0035, gelo, (0.5, 0.1, -0.2), 0.4)
    torus("colar", (0.002, 0.0, 0.036), 0.016, 0.0024, prata, (1.1, 0.2, 0), 18, 8)
    ball("geada", (0.0, 0.0, 0.026), (0.018, 0.016, 0.008), geada, 14)
    plinth(prata, 0.024, 0.012)


def make_black_flame():
    obsidiana = mat("obsidiana", (0.03, 0.025, 0.04), 0.18, 0.1, coat=0.45)
    chama = mat("chama_negra", (0.26, 0.05, 0.42), 0.0, 0.16, emit=2.6, trans=0.28, alpha=0.65)
    nucleo = mat("nucleo_chama", (0.58, 0.22, 0.85), 0.0, 0.08, emit=3.8)
    bronze_m = bronze()
    brasa = mat("brasa_c", (0.42, 0.08, 0.04), 0.0, 0.38, emit=1.3)

    lathe("incensario", [
        (0.0, 0.012), (0.028, 0.012), (0.034, 0.02), (0.03, 0.028),
        (0.032, 0.034), (0.024, 0.04), (0.0, 0.04),
    ], obsidiana, 28, 0.025, 0.8)
    torus("borda", (0.0, 0.0, 0.038), 0.028, 0.002, bronze_m, (0, 0, 0), 26, 8)
    ball("brasa", (0.0, 0.0, 0.042), (0.012, 0.012, 0.006), brasa, 12)
    for i, (dx, h) in enumerate(((-0.007, 0.072), (0.007, 0.082), (0.0, 0.1), (-0.002, 0.06))):
        sweep(f"chama{i}", [
            (dx, 0.0, 0.044), (dx + 0.004, 0.002, 0.044 + h * 0.4),
            (dx - 0.003, 0.0, 0.044 + h * 0.72), (dx, 0.0, 0.044 + h),
        ], [0.007, 0.0055, 0.0028, 0.0004], chama, 8, None, True, True, 3)
    sweep("nucleo", [(0.0, 0.0, 0.046), (0.002, 0.0, 0.074), (0.0, 0.0, 0.108)],
          [0.0028, 0.0018, 0.0003], nucleo, 6, None, True, True, 2)
    for i in range(3):
        ang = i / 3 * math.tau
        sweep(f"pe{i}", [
            (math.cos(ang) * 0.016, math.sin(ang) * 0.016, 0.012),
            (math.cos(ang) * 0.028, math.sin(ang) * 0.028, 0.0),
        ], [0.003, 0.0018], bronze_m, 6, None, True, True, 2)
    for i in range(6):
        ang = i / 6 * math.tau
        ball(f"rebite{i}", (math.cos(ang) * 0.026, math.sin(ang) * 0.026, 0.02), (0.0016, 0.0016, 0.0016), bronze_m, 8)


def make_dawn_plume():
    pena = mat("pluma", (0.94, 0.88, 0.72), 0.0, 0.3, coat=0.22, sss=0.12)
    ouro = gold()
    perola = mat("perola_p", (0.96, 0.92, 0.78), 0.04, 0.08, coat=0.6, emit=0.18)
    halo = mat("halo", (1.0, 0.9, 0.5), 0.45, 0.14, emit=0.9)
    barba = mat("barba_p", (0.9, 0.82, 0.62), 0.0, 0.34, sss=0.1)

    sweep("raque", [(-0.008, 0.0, 0.032), (0.0, 0.0, 0.08), (0.004, 0.0, 0.13), (0.0, 0.0, 0.175)],
          [0.0028, 0.0022, 0.0013, 0.00028], ouro, 8, None, True, True, 3)

    def vane(side, width):
        def point(u, v, face):
            span = width * math.sin(max(0.02, u) * math.pi) ** 0.55
            x = side * v * span
            z = 0.05 + u * 0.125
            y = 0.002 * math.sin(v * math.pi) + 0.001 * math.sin(v * 36 + u * 16)
            if face < 0:
                y -= 0.0009
            return (x, y, z)
        sheet(f"vane{side}", 24, 10, point, pena, 0.0009, True)

    vane(1, 0.042)
    vane(-1, 0.03)
    for i in range(22):
        t = i / 22
        strand(f"barba{i}", (0.0, 0.0, 0.055 + t * 0.11), (0.85, 0.08, 0.18),
               0.016 * math.sin(t * math.pi), 0.00035, barba, 0.08, 4)
        strand(f"barbaB{i}", (0.0, 0.0, 0.055 + t * 0.11), (-0.8, 0.06, 0.16),
               0.012 * math.sin(t * math.pi), 0.00032, barba, 0.08, 4)
    ball("perola", (0.0, 0.0, 0.028), (0.008, 0.008, 0.008), perola, 14)
    torus("halo", (0.0, 0.0, 0.125), 0.032, 0.0014, halo, (1.15, 0, 0), 28, 8)
    lathe("engaste", [(0.0, 0.012), (0.012, 0.014), (0.01, 0.022), (0.0, 0.024)], ouro, 16)
    plinth(ouro, 0.022, 0.01)


def make_heart():
    basalto = mat("coracao_pedra", (0.14, 0.07, 0.06), 0.06, 0.38, bump=0.24)
    magma = mat("magma_c", (1.0, 0.24, 0.04), 0.0, 0.22, emit=3.0)
    ouro = gold()
    cristal = mat("cristal_c", (0.9, 0.32, 0.12), 0.05, 0.06, trans=0.42, emit=0.7, coat=0.4)

    left = blob("ventriculoE", (-0.012, 0.0, 0.048), (0.024, 0.02, 0.03), basalto, [
        (0.2, 0.1, 0.2, 0.1, 0.3),
    ], 1.2, 24)
    right = blob("ventriculoD", (0.014, 0.004, 0.044), (0.02, 0.018, 0.026), basalto, [
        (-0.15, 0.1, 0.15, 0.1, 0.28),
    ], 2.4, 22)
    roughen(left, 0.0012, 8, 1.2)
    roughen(right, 0.0012, 8, 2.4)
    sweep("aorta", [(0.0, 0.0, 0.07), (0.004, 0.0, 0.09), (-0.006, 0.004, 0.106), (0.002, 0.0, 0.118)],
          [0.007, 0.006, 0.0045, 0.0035], basalto, 12, None, True, True, 3)
    sweep("veia", [(-0.012, 0.012, 0.052), (0.0, 0.014, 0.04), (0.014, 0.01, 0.034)],
          [0.0018, 0.0022, 0.0012], magma, 6, None, True, True, 2)
    sweep("fenda", [(0.0, -0.016, 0.05), (0.004, -0.018, 0.04), (-0.002, -0.016, 0.03)],
          [0.0016, 0.002, 0.001], magma, 5, None, True, True, 2)
    for i in range(5):
        ang = i / 5 * math.tau + 0.3
        sweep(f"garra{i}", [
            (math.cos(ang) * 0.028, math.sin(ang) * 0.022, 0.02),
            (math.cos(ang) * 0.034, math.sin(ang) * 0.028, 0.05),
            (math.cos(ang) * 0.022, math.sin(ang) * 0.016, 0.074),
        ], [0.002, 0.0017, 0.001], ouro, 6, None, True, True, 2)
    hex_crystal("cristal", (0.0, -0.018, 0.04), 0.026, 0.007, cristal, (1.15, 0, 0), 0.38)
    plinth(ouro, 0.03, 0.012)


def make_star():
    noite = mat("noite", (0.06, 0.06, 0.12), 0.22, 0.18, coat=0.32)
    prata = silver()
    corona = mat("corona", (0.88, 0.9, 0.96), 0.28, 0.1, emit=0.7, coat=0.32)
    eclipse = mat("eclipse", (0.03, 0.03, 0.05), 0.12, 0.22, emit=0.12)
    ouro = gold()

    lathe("disco", [(0.0, 0.014), (0.032, 0.016), (0.03, 0.024), (0.0, 0.026)], noite, 28)
    ball("sol", (0.0, -0.008, 0.042), (0.016, 0.007, 0.016), corona, 18)
    ball("lua", (0.007, -0.012, 0.044), (0.014, 0.006, 0.014), eclipse, 16)
    for i in range(8):
        ang = i / 8 * math.tau
        length = 0.036 if i % 2 == 0 else 0.022
        sweep(f"ponta{i}", [
            (math.cos(ang) * 0.012, -0.004, 0.042),
            (math.cos(ang) * length, math.sin(ang) * 0.004 - 0.004, 0.042),
        ], [0.0036, 0.0005], prata if i % 2 == 0 else ouro, 6, None, False, True, 2)
    torus("orbita", (0.0, 0.0, 0.042), 0.042, 0.0015, prata, (1.05, 0.28, 0), 32, 8)
    torus("orbitaB", (0.0, 0.0, 0.042), 0.034, 0.0011, ouro, (0.7, -0.4, 0.2), 28, 6)
    plinth(prata, 0.024, 0.012)


def make_jaw():
    osso = mat("osso_mand", (0.68, 0.58, 0.42), 0.0, 0.4, bump=0.18, sss=0.1)
    dente = mat("dente_d", (0.88, 0.82, 0.66), 0.02, 0.2, coat=0.32)
    ferro = mat("ferro_j", (0.12, 0.11, 0.1), 0.88, 0.28)
    brasa = mat("brasa_j", (1.0, 0.28, 0.04), 0.0, 0.28, emit=2.6)
    ouro = gold()

    sweep("arco", [
        (-0.052, 0.022, 0.04), (-0.042, -0.018, 0.034), (0.0, -0.042, 0.03),
        (0.042, -0.018, 0.034), (0.052, 0.022, 0.04),
    ], [0.01, 0.012, 0.014, 0.012, 0.01], osso, 14, None, True, True, 4)
    sweep("ramoE", [(-0.052, 0.022, 0.04), (-0.058, 0.032, 0.082), (-0.05, 0.028, 0.115)],
          [0.01, 0.008, 0.005], osso, 12, None, True, True, 3)
    sweep("ramoD", [(0.052, 0.022, 0.04), (0.058, 0.032, 0.08), (0.048, 0.026, 0.112)],
          [0.01, 0.008, 0.005], osso, 12, None, True, True, 3)
    for i, x in enumerate((-0.032, -0.016, 0.0, 0.016, 0.032)):
        h = 0.03 if i in (0, 4) else 0.02
        sweep(f"dente{i}", [(x, -0.032, 0.04), (x, -0.036, 0.04 + h * 0.6), (x * 0.98, -0.034, 0.04 + h)],
              [0.0045, 0.003, 0.0007], dente, 8, fang_profile, True, True, 2)
    sweep("presaE", [(-0.042, -0.02, 0.042), (-0.052, -0.03, 0.072), (-0.046, -0.028, 0.096)],
          [0.006, 0.0035, 0.0008], dente, 8, fang_profile, True, True, 3)
    sweep("presaD", [(0.042, -0.02, 0.042), (0.052, -0.03, 0.07), (0.046, -0.026, 0.094)],
          [0.006, 0.0035, 0.0008], dente, 8, fang_profile, True, True, 3)
    ball("fossaE", (-0.03, 0.0, 0.05), (0.006, 0.005, 0.005), brasa, 10)
    ball("fossaD", (0.03, 0.0, 0.05), (0.006, 0.005, 0.005), brasa, 10)
    torus("aro", (0.0, 0.01, 0.108), 0.012, 0.0018, ouro, (1.15, 0, 0), 16, 8)
    box("cinta", (0.0, -0.022, 0.03), (0.022, 0.004, 0.006), ferro, bevel=0.18)
    for i, x in enumerate((-0.02, 0.02)):
        ball(f"rebite{i}", (x, -0.024, 0.03), (0.0018, 0.0018, 0.0018), ferro, 8)
    pits(bpy.data.objects["arco"], 0.001, 22, 1.4)


def make_ice_prism():
    gelo = mat("prisma_gelo", (0.68, 0.84, 0.95), 0.0, 0.025, trans=0.86, coat=0.48, emit=0.18, ior=1.31)
    nucleo = mat("nucleo_gelo", (0.82, 0.93, 1.0), 0.0, 0.05, emit=1.5, trans=0.42)
    prata = silver()
    geada = mat("geada_p", (0.9, 0.95, 1.0), 0.0, 0.28, bump=0.16)

    hex_crystal("alto", (0.0, 0.0, 0.02), 0.125, 0.019, gelo, (0.04, 0.02, 0.08), 0.3)
    hex_crystal("meio", (0.022, 0.012, 0.018), 0.074, 0.012, gelo, (0.32, -0.18, 0.38), 0.32)
    hex_crystal("baixo", (-0.02, 0.008, 0.016), 0.058, 0.01, gelo, (-0.26, 0.18, -0.28), 0.32)
    hex_crystal("lado", (0.01, -0.016, 0.016), 0.04, 0.008, gelo, (0.4, 0.3, 0.5), 0.34)
    hex_crystal("nucleo", (0.0, 0.0, 0.032), 0.074, 0.007, nucleo, (0.04, 0.02, 0.08), 0.34)
    lathe("base", [(0.0, 0.0), (0.032, 0.0), (0.03, 0.008), (0.02, 0.016), (0.0, 0.016)], prata, 22)
    for i in range(4):
        ang = i / 4 * math.tau + 0.2
        sweep(f"garra{i}", [
            (math.cos(ang) * 0.02, math.sin(ang) * 0.02, 0.014),
            (math.cos(ang) * 0.016, math.sin(ang) * 0.016, 0.032),
            (math.cos(ang) * 0.01, math.sin(ang) * 0.01, 0.042),
        ], [0.002, 0.0014, 0.0008], prata, 6, None, True, True, 2)
    ball("geada", (0.012, -0.01, 0.02), (0.008, 0.006, 0.004), geada, 10)


def make_pearl():
    ouro = gold()
    perola = mat("perola_t", (0.88, 0.9, 0.94), 0.06, 0.06, coat=0.75, sss=0.14)
    raio = mat("raio_p", (0.42, 0.68, 1.0), 0.0, 0.08, emit=2.4)
    garra = mat("garra_p", (0.58, 0.42, 0.16), 0.92, 0.2, coat=0.22)

    ball("perola", (0.0, 0.0, 0.052), (0.028, 0.028, 0.028), perola, 32)
    sweep("faisca", [(-0.012, -0.02, 0.062), (0.0, -0.026, 0.05), (0.014, -0.02, 0.04), (0.006, -0.024, 0.034)],
          [0.0011, 0.0015, 0.001, 0.0005], raio, 5, None, True, True, 2)
    for i in range(4):
        ang = i / 4 * math.tau + 0.4
        sweep(f"garra{i}", [
            (math.cos(ang) * 0.03, math.sin(ang) * 0.03, 0.02),
            (math.cos(ang) * 0.036, math.sin(ang) * 0.036, 0.046),
            (math.cos(ang) * 0.022, math.sin(ang) * 0.022, 0.07),
        ], [0.003, 0.0022, 0.0008], garra, 8, claw_profile, True, True, 3)
    torus("aro", (0.0, 0.0, 0.052), 0.034, 0.0018, ouro, (1.12, 0.18, 0), 30, 8)
    lathe("copa", [(0.0, 0.0), (0.028, 0.0), (0.03, 0.008), (0.022, 0.018), (0.0, 0.02)], ouro, 24)
    ball("engaste", (0.0, 0.0, 0.022), (0.01, 0.01, 0.006), ouro, 12)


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
    "reliquia:orvath": lambda: make_eye((0.08, 0.48, 0.44), (0.42, 0.5, 0.48), dragon=True),
    "reliquia:bossDeserto": lambda: make_eye((0.12, 0.32, 0.62), (0.7, 0.55, 0.22), dragon=False),
}


def build(kind):
    BUILDERS[kind]()
