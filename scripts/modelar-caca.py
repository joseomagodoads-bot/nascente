# Gera os GLB e os ícones de caça a partir da escultura de jogo.
import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
import caca_modelo_final
import caca_modelos_jogo as sculpt

caca_modelo_final.apply(sculpt)

OUT = sculpt.OUT
ICON = sculpt.ICON
ITEMS = sculpt.ITEMS


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def apply_mods(obj):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    for mod in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.select_set(False)


def settle(limit):
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not meshes:
        raise RuntimeError("nenhuma malha")
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        o.select_set(False)
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj = bpy.context.object
    tris = sum(max(0, len(p.vertices) - 2) for p in obj.data.polygons)
    guard = 0
    while tris > limit and guard < 4:
        mod = obj.modifiers.new("lod", "DECIMATE")
        mod.ratio = max(0.2, (limit / tris) * 0.96)
        apply_mods(obj)
        # Cristal e rocha ficam facetados; curva orgânica permanece lisa.
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(34))
        nxt = sum(max(0, len(p.vertices) - 2) for p in obj.data.polygons)
        if nxt >= tris:
            break
        tris = nxt
        guard += 1
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(34))
    # Carvão, casca e matriz de cristal precisam continuar facetados depois do join.
    flat = {"bra_c", "bra_z", "cri_r", "cas_c", "cas_b"}
    for poly in obj.data.polygons:
        slot = obj.data.materials[poly.material_index] if obj.data.materials else None
        if slot and slot.name in flat:
            poly.use_smooth = False
    print("tris", tris, flush=True)
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
    min_z = min((obj.matrix_world @ Vector(c)).z for c in obj.bound_box)
    obj.location.z -= min_z
    bpy.context.view_layer.update()
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return obj


def build_one(kind, limit):
    clear_scene()
    sculpt.build(kind)
    return settle(limit)


def export_item(kind):
    build_one(kind, 16000 if kind.startswith("reliquia:") else 14000)
    path = os.path.join(OUT, kind.replace(":", "_") + ".glb")
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_apply=True,
        export_materials="EXPORT",
    )
    print("exported", kind, flush=True)
    return path


def setup_studio():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 20 if os.environ.get("CACA_DRAFT") else 48
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.cycles.transmission_bounces = 6
    scene.render.film_transparent = True
    draft = bool(os.environ.get("CACA_DRAFT"))
    scene.render.resolution_x = 512 if draft else 768
    scene.render.resolution_y = 512 if draft else 768
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Filmic"
    scene.view_settings.look = "Medium High Contrast"
    scene.view_settings.exposure = -0.32
    world = bpy.data.worlds.new("estudio")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.28, 0.26, 0.24, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.26
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    bpy.context.collection.objects.link(cam)
    # Peças de caça cabem em poucos centímetros; o clip padrão de 0.1 corta a frente.
    cam.data.clip_start = 0.001
    cam.data.clip_end = 20
    scene.camera = cam
    lights = []
    for name, energy, size in (("key", 5.2, 1.4), ("fill", 1.7, 2.8), ("rim", 3.4, 1.1)):
        data = bpy.data.lights.new(name, "AREA")
        obj = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(obj)
        obj.data.energy = energy
        obj.data.size = size
        lights.append(obj)
    return cam, lights


def frame(cam, lights):
    from bpy_extras.object_utils import world_to_camera_view

    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    box = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
    center = sum(box, Vector()) / max(1, len(box))
    radius = max((v - center).length for v in box) or 0.2
    direction = Vector((0.78, -1.05, 0.52)).normalized()
    cam.data.lens = 70
    scene = bpy.context.scene
    dist = radius * 3.2
    verts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    step = max(1, len(verts) // 500)
    sample = verts[::step]
    for _ in range(8):
        cam.location = center + direction * dist
        cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()
        bpy.context.view_layer.update()
        xs, ys = [], []
        for point in sample:
            co = world_to_camera_view(scene, cam, point)
            xs.append(co.x)
            ys.append(co.y)
        span = max(max(xs) - min(xs), max(ys) - min(ys), 0.05)
        dist *= span / 0.78
        mid_x = (min(xs) + max(xs)) * 0.5 - 0.5
        mid_y = (min(ys) + max(ys)) * 0.5 - 0.5
        right = cam.matrix_world.to_quaternion() @ Vector((1, 0, 0))
        up = cam.matrix_world.to_quaternion() @ Vector((0, 1, 0))
        center = center + right * (mid_x * dist * 0.55) + up * (mid_y * dist * 0.55)
    cam.location = center + direction * dist
    cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()
    key, fill, rim = lights
    key.location = center + Vector((radius * 2.4, -radius * 1.8, radius * 2.8))
    fill.location = center + Vector((-radius * 2.4, -radius * 1.4, radius * 1.4))
    rim.location = center + Vector((radius * 0.2, radius * 2.4, radius * 1.8))
    for lamp in lights:
        lamp.rotation_euler = (center - lamp.location).to_track_quat("-Z", "Y").to_euler()


def render_icon(kind):
    build_one(kind, 16000 if kind.startswith("reliquia:") else 14000)
    cam, lights = setup_studio()
    frame(cam, lights)
    bpy.context.scene.render.filepath = os.path.join(ICON, kind.replace(":", "_") + ".png")
    bpy.ops.render.render(write_still=True)
    print("icon", kind, flush=True)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    icons_only = "--icons" in args
    export_only = "--export" in args
    only = [a for a in args if not a.startswith("--")]
    kinds = only or ITEMS
    for kind in kinds:
        if not icons_only:
            export_item(kind)
        if not export_only:
            render_icon(kind)
    print("done", flush=True)
