"""
Shared pieces for the museum's Blender scenes: materials, mesh helpers,
the scans, plinths and braziers, and the render settings.

Importing it resets Blender to an empty scene.
"""
import math
import os
import sys

import bpy  # noqa: I001  (bmesh needs bpy loaded first)
import bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, "tex")
MODELS = os.path.join(HERE, "models")
SHOT = sys.argv[1] if len(sys.argv) > 1 else "wide"
SAMPLES = int(sys.argv[2]) if len(sys.argv) > 2 else 96

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def polar(r, a, z=0.0):
    return Vector((math.cos(a) * r, math.sin(a) * r, z))

# ------------------------------------------------------------------ materials
def img(path, non_color=False):
    im = bpy.data.images.load(path, check_existing=True)
    if non_color:
        im.colorspace_settings.name = "Non-Color"
    return im

def pbr(name, tex_id, scale=2.5, tint=(1, 1, 1), rough_mul=1.0, bump=1.0, spec=0.5):
    """Poly Haven texture set, box-projected in object space (scale = metres per tile)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    n = nt.nodes
    l = nt.links
    bsdf = n["Principled BSDF"]
    coord = n.new("ShaderNodeTexCoord")
    mapping = n.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (1 / scale,) * 3
    l.new(coord.outputs["Object"], mapping.inputs["Vector"])

    def tex(kind, nc):
        t = n.new("ShaderNodeTexImage")
        t.image = img(os.path.join(TEX, f"{tex_id}_{kind}.jpg"), nc)
        t.projection = "BOX"
        t.projection_blend = 0.25
        l.new(mapping.outputs["Vector"], t.inputs["Vector"])
        return t

    diff = tex("diff", False)
    mix = n.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    mix.inputs["B"].default_value = (*tint, 1)
    l.new(diff.outputs["Color"], mix.inputs["A"])
    l.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    rough = tex("rough", True)
    rm = n.new("ShaderNodeMath")
    rm.operation = "MULTIPLY"
    rm.inputs[1].default_value = rough_mul
    l.new(rough.outputs["Color"], rm.inputs[0])
    l.new(rm.outputs["Value"], bsdf.inputs["Roughness"])
    nor = tex("nor", True)
    nm = n.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = bump
    l.new(nor.outputs["Color"], nm.inputs["Color"])
    l.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Specular IOR Level"].default_value = spec
    return m

def statue_marble():
    m = bpy.data.materials.new("statue_marble")
    m.use_nodes = True
    n = m.node_tree.nodes
    l = m.node_tree.links
    b = n["Principled BSDF"]
    # soft veining: warped noise into a colour ramp
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 2.2
    noise.inputs["Detail"].default_value = 9
    noise.inputs["Distortion"].default_value = 1.4
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.42
    ramp.color_ramp.elements[0].color = (0.62, 0.58, 0.53, 1)
    ramp.color_ramp.elements[1].position = 0.62
    ramp.color_ramp.elements[1].color = (0.86, 0.83, 0.78, 1)
    l.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    l.new(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.42
    b.inputs["Subsurface Weight"].default_value = 0.25
    b.inputs["Subsurface Radius"].default_value = (0.12, 0.09, 0.07)
    b.inputs["Subsurface Scale"].default_value = 0.05
    return m

def flat(name, color, rough=0.5, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    return m

M_WALL = pbr("travertine", "marble_01", scale=3.0, tint=(0.74, 0.72, 0.7), bump=0.6)
M_COLUMN = pbr("travertine_col", "marble_01", scale=3.0, tint=(0.66, 0.64, 0.62), bump=0.5)
def dark_marble():
    """Polished nero marble: near-black with fine pale veins, low roughness."""
    m = bpy.data.materials.new("nero_marble")
    nt = m.node_tree
    n = nt.nodes
    l = nt.links
    b = n["Principled BSDF"]
    coord = n.new("ShaderNodeTexCoord")
    warp = n.new("ShaderNodeTexNoise")
    warp.inputs["Scale"].default_value = 0.35
    warp.inputs["Detail"].default_value = 6
    wave = n.new("ShaderNodeTexWave")
    wave.inputs["Scale"].default_value = 0.6
    wave.inputs["Distortion"].default_value = 14
    wave.inputs["Detail"].default_value = 8
    wave.inputs["Detail Roughness"].default_value = 0.7
    add = n.new("ShaderNodeVectorMath")
    add.operation = "ADD"
    l.new(coord.outputs["Object"], add.inputs[0])
    l.new(warp.outputs["Color"], add.inputs[1])
    l.new(add.outputs["Vector"], wave.inputs["Vector"])
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.13, 0.125, 0.12, 1)
    ramp.color_ramp.elements[1].position = 0.035
    ramp.color_ramp.elements[1].color = (0.016, 0.015, 0.016, 1)
    l.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    l.new(ramp.outputs["Color"], b.inputs["Base Color"])
    # faint unevenness in the polish
    rn = n.new("ShaderNodeTexNoise")
    rn.inputs["Scale"].default_value = 3
    rr = n.new("ShaderNodeMapRange")
    rr.inputs["To Min"].default_value = 0.06
    rr.inputs["To Max"].default_value = 0.16
    l.new(rn.outputs["Fac"], rr.inputs["Value"])
    l.new(rr.outputs["Result"], b.inputs["Roughness"])
    b.inputs["Specular IOR Level"].default_value = 0.6
    return m

def porphyry():
    """Imperial red porphyry for the floor discs."""
    m = bpy.data.materials.new("porphyry")
    n = m.node_tree.nodes
    l = m.node_tree.links
    b = n["Principled BSDF"]
    v = n.new("ShaderNodeTexVoronoi")
    v.inputs["Scale"].default_value = 140
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.07, 0.01, 0.008, 1)
    ramp.color_ramp.elements[1].position = 0.9
    ramp.color_ramp.elements[1].color = (0.2, 0.06, 0.05, 1)
    l.new(v.outputs["Distance"], ramp.inputs["Fac"])
    l.new(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.14
    return m

M_FLOOR = dark_marble()
M_PORPHYRY = porphyry()
M_INLAY = pbr("grey_marble", "floor_tiles_02", scale=2.0, tint=(0.7, 0.7, 0.7), rough_mul=0.5, bump=0.3, spec=0.7)
M_PLASTER = pbr("plaster", "beige_wall_001", scale=2.0, tint=(0.9, 0.84, 0.76), bump=0.5)
M_STATUE = statue_marble()
M_FRIEZE = flat("frieze_marble", (0.42, 0.38, 0.34), rough=0.6)
M_BRASS = flat("brass", (0.55, 0.4, 0.2), rough=0.25, metal=1.0)
M_BRONZE = flat("bronze", (0.32, 0.2, 0.11), rough=0.35, metal=1.0)
def fire_material(root=(1.0, 0.82, 0.55), tip=(0.9, 0.22, 0.03)):
    m = bpy.data.materials.new("fire")
    nt = m.node_tree
    n = nt.nodes
    l = nt.links
    out = n["Material Output"]
    n.remove(n["Principled BSDF"])
    geo = n.new("ShaderNodeNewGeometry")
    lw = n.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.35
    coord = n.new("ShaderNodeTexCoord")
    sep = n.new("ShaderNodeSeparateXYZ")
    l.new(coord.outputs["Generated"], sep.inputs["Vector"])
    # hotter at the root, thinning to the tip; softer at grazing angles
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*root, 1)
    ramp.color_ramp.elements[1].position = 1.0
    ramp.color_ramp.elements[1].color = (*tip, 1)
    l.new(sep.outputs["Z"], ramp.inputs["Fac"])
    em = n.new("ShaderNodeEmission")
    em.inputs["Strength"].default_value = 14
    l.new(ramp.outputs["Color"], em.inputs["Color"])
    tr = n.new("ShaderNodeBsdfTransparent")
    alpha = n.new("ShaderNodeMath")
    alpha.operation = "MULTIPLY"
    inv = n.new("ShaderNodeMath")
    inv.operation = "SUBTRACT"
    inv.inputs[0].default_value = 1.0
    l.new(sep.outputs["Z"], inv.inputs[1])
    facing = n.new("ShaderNodeMath")
    facing.operation = "SUBTRACT"
    facing.inputs[0].default_value = 1.0
    l.new(lw.outputs["Facing"], facing.inputs[1])
    l.new(inv.outputs["Value"], alpha.inputs[0])
    l.new(facing.outputs["Value"], alpha.inputs[1])
    mix = n.new("ShaderNodeMixShader")
    l.new(alpha.outputs["Value"], mix.inputs["Fac"])
    l.new(tr.outputs["BSDF"], mix.inputs[1])
    l.new(em.outputs["Emission"], mix.inputs[2])
    l.new(mix.outputs["Shader"], out.inputs["Surface"])
    return m

M_FIRE = fire_material()
M_EMBER = flat("embers", (0.05, 0.02, 0.01), rough=0.9, emit=(1.0, 0.25, 0.04), strength=6)
M_BEYOND = flat("beyond", (0.02, 0.015, 0.01), emit=(1.0, 0.5, 0.22), strength=0.18)

# ------------------------------------------------------------------ helpers
def link(obj):
    scene.collection.objects.link(obj)
    return obj

def mesh_obj(name, bm, mat, smooth=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    ob.data.materials.append(mat)
    return link(ob)

def lathe(name, profile, mat, segs=96, smooth=True, loc=(0, 0, 0)):
    """Spins a profile [(r, z), ...] around Z."""
    bm = bmesh.new()
    verts = [bm.verts.new((r, 0, z)) for r, z in profile]
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)]
    bmesh.ops.spin(bm, geom=verts + edges, cent=(0, 0, 0), axis=(0, 0, 1),
                   angle=2 * math.pi, steps=segs, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = mesh_obj(name, bm, mat, smooth)
    ob.location = loc
    return ob

def box(name, size, loc, mat, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    ob = mesh_obj(name, bm, mat)
    ob.location = loc
    if bevel:
        md = ob.modifiers.new("bevel", "BEVEL")
        md.width = bevel
        md.segments = 3
        md.limit_method = "ANGLE"
    return ob

def boolean(target, cutter, op="DIFFERENCE"):
    md = target.modifiers.new("bool", "BOOLEAN")
    md.object = cutter
    md.operation = op
    md.solver = "EXACT"
    md.use_self = True
    cutter.hide_render = True
    cutter.hide_viewport = True

def apply_all(ob):
    bpy.context.view_layer.objects.active = ob
    for md in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=md.name)


# ------------------------------------------------------------------ props
def import_model(name, height, loc, yaw_deg=0.0, mat=None):
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, f"{name}.glb"))
    obs = [o for o in bpy.context.selected_objects if o.type == "MESH"]
    ob = obs[0]
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    ob.parent = None
    zs = [v.co.z for v in ob.data.vertices]
    xs = [v.co.x for v in ob.data.vertices]
    ys = [v.co.y for v in ob.data.vertices]
    s = height / (max(zs) - min(zs))
    cx = (max(xs) + min(xs)) / 2
    cy = (max(ys) + min(ys)) / 2
    ob.data.transform(Matrix.Translation((-cx, -cy, -min(zs))))
    ob.scale = (s, s, s)
    ob.location = loc
    ob.rotation_mode = "XYZ"  # the glTF importer leaves quaternions, which ignore rotation_euler
    ob.rotation_euler = (0, 0, math.radians(yaw_deg))
    ob["model"] = name
    ob.name = name
    ob.data.materials.clear()
    ob.data.materials.append(mat or M_STATUE)
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob

def plinth(loc, w, h, d=None):
    d = d or w
    x, y, z = loc
    box("plinth_base", (w + 0.16, d + 0.16, 0.18), (x, y, z + 0.09), M_INLAY, bevel=0.02)
    box("plinth", (w, d, h - 0.36), (x, y, z + 0.18 + (h - 0.36) / 2), M_INLAY, bevel=0.015)
    box("plinth_cap", (w + 0.12, d + 0.12, 0.18), (x, y, z + h - 0.09), M_INLAY, bevel=0.02)
    return z + h

FLAMES = []

def brazier(loc, scale=1.0, color=(1.0, 0.66, 0.42), energy=220, fire=None):
    x, y, z = loc
    s = scale
    # tripod-ish stand: a lathe of a bronze column with a foot, and a wide bowl
    stand = [(0, 0), (0.26 * s, 0), (0.26 * s, 0.04 * s), (0.12 * s, 0.1 * s), (0.05 * s, 0.16 * s),
             (0.04 * s, 0.9 * s), (0.07 * s, 0.95 * s), (0.05 * s, 1.0 * s), (0, 1.0 * s)]
    lathe("brazier_stand", stand, M_BRONZE, segs=48, loc=loc)
    bowl = [(0.05 * s, 1.0 * s), (0.22 * s, 1.03 * s), (0.36 * s, 1.12 * s), (0.42 * s, 1.24 * s),
            (0.45 * s, 1.27 * s), (0.4 * s, 1.26 * s), (0.34 * s, 1.16 * s), (0.0, 1.12 * s)]
    lathe("brazier_bowl", bowl, M_BRONZE, segs=48, loc=loc)
    lathe("embers", [(0.0, 1.2 * s), (0.36 * s, 1.2 * s)], M_EMBER, segs=32, loc=loc)
    # flame: a cluster of wavering tongues (noise-displaced teardrops)
    import random
    rnd = random.Random(int(x * 100 + y * 10))
    for k in range(7):
        a = rnd.uniform(0, 2 * math.pi)
        r0 = rnd.uniform(0.0, 0.17) * s
        h = rnd.uniform(0.28, 0.55) * s * (1.25 if k == 0 else 1.0)
        w = rnd.uniform(0.07, 0.12) * s
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=16, radius=1.0)
        for v in bm.verts:
            t = (v.co.z + 1) / 2  # 0 bottom .. 1 top
            narrow = (1 - t) ** 0.8 * (0.35 + 0.65 * min(1, t * 4))
            sway = math.sin(t * 5.0 + k) * 0.25 * t
            v.co.x = v.co.x * narrow + sway
            v.co.y = v.co.y * narrow + math.cos(t * 4.0 + k * 2) * 0.15 * t
            v.co.z = t
        bmesh.ops.scale(bm, vec=(w, w, h), verts=bm.verts)
        ob = mesh_obj("flame", bm, fire or M_FIRE, smooth=True)
        ob.location = (x + math.cos(a) * r0, y + math.sin(a) * r0, z + 1.17 * s)
        ob.rotation_euler = (rnd.uniform(-0.12, 0.12), rnd.uniform(-0.12, 0.12), rnd.uniform(0, 6.28))
        ob.visible_shadow = False
    light = bpy.data.lights.new("fire", "POINT")
    light.color = color
    light.energy = energy * s
    light.shadow_soft_size = 0.22 * s
    lo = bpy.data.objects.new("fire", light)
    lo.location = (x, y, z + 1.45 * s)
    link(lo)
    FLAMES.append(lo)



def render(path, cam_pos, look, lens=24, samples=96, blend=None, res=(1280, 720)):
    """A Cycles still from cam_pos towards look, AgX as the site grades it."""
    cam = bpy.data.cameras.new("cam")
    cam.lens = lens
    cam.sensor_width = 36
    co = link(bpy.data.objects.new("cam", cam))
    co.location = cam_pos
    co.rotation_euler = (Vector(look) - Vector(cam_pos)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = co
    scene.render.engine = "CYCLES"
    cy = scene.cycles
    cy.device = "CPU"
    cy.samples = samples
    cy.use_denoising = True
    cy.max_bounces = 6
    cy.volume_bounces = 0
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0.2
    scene.render.filepath = path
    if blend:
        bpy.ops.wm.save_as_mainfile(filepath=blend)
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(co)
