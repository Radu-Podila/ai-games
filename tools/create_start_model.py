"""Creează modelul de test: blender --background --python tools/create_start_model.py"""
from pathlib import Path

import bpy

root = Path(__file__).resolve().parent.parent
blend_path = root / "blender" / "start.blend"
glb_path = root / "public" / "models" / "start.glb"
blend_path.parent.mkdir(parents=True, exist_ok=True)
glb_path.parent.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_monkey_add(size=2, location=(0, 0, 1))
monkey = bpy.context.object
monkey.name = "Start"
bpy.ops.object.shade_smooth()

material = bpy.data.materials.new("Portocaliu")
material.use_nodes = True
shader = next(n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
shader.inputs["Base Color"].default_value = (1.0, 0.25, 0.03, 1.0)
shader.inputs["Roughness"].default_value = 0.4
monkey.data.materials.append(material)

bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))
bpy.ops.export_scene.gltf(filepath=str(glb_path), export_format="GLB")
