"""Face polițistul din primul personaj:
blender --background --python tools/create_police_model.py
"""
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

root = Path(__file__).resolve().parent.parent
bpy.ops.wm.open_mainfile(filepath=str(root / "blender" / "chair-man.blend"))


def material(name, rgb, rough=0.7, metal=0.0, glow=0.0):
    m = bpy.data.materials.get(name)
    if m is None:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
    s = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    s.inputs["Base Color"].default_value = (*rgb, 1)
    s.inputs["Roughness"].default_value = rough
    s.inputs["Metallic"].default_value = metal
    if glow:
        s.inputs["Emission Color"].default_value = (*rgb, 1)
        s.inputs["Emission Strength"].default_value = glow
    return m


material("Shirt", (0.18, 0.36, 0.66))
material("Tie", (0.01, 0.015, 0.05))
material("Trousers", (0.012, 0.02, 0.06))
material("Fabric", (0.02, 0.05, 0.20))
extra = [
    material("Navy", (0.012, 0.025, 0.09)),
    material("Badge", (0.85, 0.58, 0.12), 0.25, 0.9),
    material("Visor", (0.01, 0.01, 0.012), 0.15),
]


def add(obj, pivot, shape, center, size, mat, tilt=0.0):
    """Adaugă o formă la un obiect; coordonatele sunt ale scenei."""
    if mat.name not in obj.data.materials:
        obj.data.materials.append(mat)
    t = bmesh.new()
    matrix = Matrix.Translation(Vector(center) - Vector(pivot)) @ Matrix.Rotation(tilt, 4, "X") @ Matrix.Diagonal((*size, 1))
    if shape == "ball":
        bmesh.ops.create_uvsphere(t, u_segments=24, v_segments=14, radius=1, matrix=matrix)
    elif shape == "disc":
        bmesh.ops.create_cone(t, cap_ends=True, segments=32, radius1=0.84, radius2=1, depth=1, matrix=matrix)
    else:
        bmesh.ops.create_cube(t, size=1, matrix=matrix)
    index = list(obj.data.materials).index(mat)
    for f in t.faces:
        f.material_index = index
        f.smooth = shape == "ball"
    tmp = bpy.data.meshes.new("tmp")
    t.to_mesh(tmp)
    t.free()
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.from_mesh(tmp)
    bm.to_mesh(obj.data)
    bm.free()
    bpy.data.meshes.remove(tmp)


head, upper = bpy.data.objects["Head"], bpy.data.objects["Upper"]
H, U = (0, 0.09, 1.12), (0, 0, 0.43)
navy, badge, visor = extra
hair = bpy.data.materials["Hair"]

# șapcă, mustață, insignă
add(head, H, "disc", (0, 0.07, 1.375), (0.138, 0.145, 0.06), navy)
add(head, H, "disc", (0, 0.06, 1.425), (0.185, 0.19, 0.055), navy, 0.12)
add(head, H, "ball", (0, -0.085, 1.355), (0.105, 0.075, 0.010), visor, 0.25)
add(head, H, "ball", (0, -0.093, 1.405), (0.026, 0.010, 0.030), badge)
for s in (-1, 1):
    add(head, H, "ball", (s * 0.03, -0.062, 1.222), (0.036, 0.018, 0.015), hair)
add(upper, U, "ball", (0.085, -0.008, 0.93), (0.028, 0.012, 0.034), badge)

# girofar pe spătar
add(upper, U, "box", (0, 0.275, 1.185), (0.34, 0.09, 0.035), visor)
for name, x, rgb in (("SirenRed", -0.09, (1.0, 0.02, 0.02)), ("SirenBlue", 0.09, (0.03, 0.12, 1.0))):
    me = bpy.data.meshes.new(name)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.parent = upper
    o.location = Vector((x, 0.275, 1.215)) - Vector(U)
    add(o, (0, 0, 0), "ball", (0, 0, 0), (0.068, 0.045, 0.055), material(name, rgb, 0.25, 0, 2.0))

bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(root / "blender" / "chair-police.blend"))
bpy.ops.export_scene.gltf(filepath=str(root / "public" / "models" / "chair-police.glb"), export_format="GLB", export_apply=True)
