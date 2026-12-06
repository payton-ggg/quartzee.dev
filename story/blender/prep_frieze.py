"""Frieze for the hall: the Parthenon cavalcade, welded, then decimated."""
import os, sys
import bpy  # noqa: I001
HERE = os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(HERE, "dl", "cavalcade.glb"))
obs = [o for o in bpy.data.objects if o.type == "MESH"]
bpy.ops.object.select_all(action="DESELECT")
for o in obs: o.select_set(True)
bpy.context.view_layer.objects.active = obs[0]
bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
# the scan's relief faces +Y; build_hall.py wants it facing -Y (into the hall)
import math
from mathutils import Matrix
ob.data.transform(Matrix.Rotation(math.pi, 4, "Z"))
diag = max(ob.dimensions)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=diag * 2e-5)
bpy.ops.object.mode_set(mode="OBJECT")
md = ob.modifiers.new("dec", "DECIMATE")
md.ratio = 180000 / len(ob.data.polygons)
bpy.ops.object.modifier_apply(modifier="dec")
print("frieze", len(ob.data.polygons), "faces", flush=True)
bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, "models", "frieze.glb"), use_selection=True, export_materials="NONE", export_yup=True)
