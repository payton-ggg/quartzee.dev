"""
The rotunda of the philosophers (Act I), lit by fire and the moon at night.

Run:  python3 build_hall.py [shot] [samples]
Writes render_<shot>.png and hall.blend next to this file. bake_hall.py runs
this with shot "build" to get the scene without rendering it.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403
import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

# ------------------------------------------------------------------ sizes (m)
R = 8.0            # inner radius of the drum
WALL = 1.8         # wall thickness
H = 7.2            # height of the drum wall
ENT = 1.1          # entablature height above the wall
DOME_Z = H + ENT   # where the dome springs
OCULUS = 1.7       # radius of the opening at the top
NICHES = 8         # around the drum; one is the doorway
DOOR = 0           # index of the doorway niche (opposite the wide camera)
NICHE_R = 1.35
NICHE_SILL = 0.0
NICHE_TOP = 5.2    # top of the niche's half-dome

def angle_of(i):
    return math.pi / 2 + i * 2 * math.pi / NICHES  # niche 0 at +Y


# ------------------------------------------------------------------ the drum
def build_drum():
    # wall ring with a base moulding, as one lathe (inner face at R)
    prof = [(R + WALL, 0), (R + 0.0, 0), (R - 0.12, 0.0), (R - 0.12, 0.35), (R - 0.05, 0.42),
            (R, 0.5), (R, H), (R + WALL, H)]
    wall = lathe("drum", prof + [prof[0]], M_WALL, segs=160, smooth=False)
    cutters = bpy.data.objects.new("cutters", None)
    link(cutters)
    for i in range(NICHES):
        a = angle_of(i)
        door = i == DOOR
        top = 6.0 if door else NICHE_TOP
        r = 1.6 if door else NICHE_R
        depth_c = R + (WALL / 2 if door else 0.25)
        bm = bmesh.new()
        if door:
            # an arch outline (rectangle with a round head) extruded through the wall
            pts = [(-r, -0.05), (r, -0.05)]
            for k in range(33):
                t = math.pi * k / 32
                pts.append((r * math.cos(t), top - r + r * math.sin(t)))
            vs = [bm.verts.new((x, -WALL * 1.5, z)) for x, z in pts]
            f = bm.faces.new(vs)
            ext = bmesh.ops.extrude_face_region(bm, geom=[f])
            bmesh.ops.translate(bm, vec=(0, WALL * 3, 0),
                                verts=[e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)])
        else:
            # an apse: a cylinder with a quarter-round head, spun as one closed solid
            prof = [(0, NICHE_SILL - 0.05), (r, NICHE_SILL - 0.05)]
            for k in range(17):
                t = math.pi / 2 * k / 16
                prof.append((r * math.cos(t), top - r + r * math.sin(t)))
            vs = [bm.verts.new((x, 0, z)) for x, z in prof]
            es = [bm.edges.new((vs[k], vs[k + 1])) for k in range(len(vs) - 1)]
            bmesh.ops.spin(bm, geom=vs + es, cent=(0, 0, 0), axis=(0, 0, 1), angle=2 * math.pi, steps=64)
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
            bmesh.ops.holes_fill(bm, edges=bm.edges)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(f"cut{i}")
        bm.to_mesh(me)
        bm.free()
        c = link(bpy.data.objects.new(f"cut{i}", me))
        c.location = polar(depth_c, a)
        c.rotation_euler = (0, 0, a - math.pi / 2)
        boolean(wall, c)
    apply_all(wall)
    for p in wall.data.polygons:
        p.use_smooth = False
    md = wall.modifiers.new("bevel", "BEVEL")
    md.width = 0.03
    md.segments = 2
    md.limit_method = "ANGLE"
    return wall

def build_entablature():
    # architrave, frieze, cornice: a profile spun around the hall
    z0 = H
    prof = [
        (R + 0.2, z0), (R - 0.1, z0), (R - 0.1, z0 + 0.22), (R - 0.14, z0 + 0.25), (R - 0.14, z0 + 0.42),
        (R - 0.18, z0 + 0.45), (R - 0.18, z0 + 0.62), (R - 0.12, z0 + 0.62), (R - 0.12, z0 + 0.72),
        (R - 0.3, z0 + 0.78), (R - 0.45, z0 + 0.9), (R - 0.45, z0 + 1.02), (R - 0.4, ENT + z0),
        (R + 0.2, ENT + z0),
    ]
    return lathe("entablature", prof, M_WALL, segs=160, smooth=False)

def build_dome():
    """Coffered hemisphere with an oculus: each quad inset and pushed into the dome."""
    rings = 9
    segs = 32
    top = math.asin(OCULUS / R)  # angle from the zenith where the oculus opens
    bm = bmesh.new()
    grid = []
    for j in range(rings + 1):
        lat = (math.pi / 2 - top) * j / rings  # 0 at the springing, up to the oculus
        row = [bm.verts.new((R * math.cos(lat) * math.cos(2 * math.pi * k / segs),
                             R * math.cos(lat) * math.sin(2 * math.pi * k / segs),
                             DOME_Z + R * math.sin(lat))) for k in range(segs)]
        grid.append(row)
    faces = []
    for j in range(rings):
        for k in range(segs):
            f = bm.faces.new((grid[j][k], grid[j][(k + 1) % segs], grid[j + 1][(k + 1) % segs], grid[j + 1][k]))
            faces.append(f)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:  # normals into the room
        if f.normal.dot(f.calc_center_median() - Vector((0, 0, DOME_Z))) > 0:
            f.normal_flip()
    coffers = [f for i, f in enumerate(faces) if (i // segs) < rings - 1]
    res = bmesh.ops.inset_individual(bm, faces=coffers, thickness=0.11, depth=0.0, use_even_offset=True)
    for f in coffers:  # step 1 back
        n = f.normal.copy()
        for v in f.verts:
            v.co -= n * 0.18
    res2 = bmesh.ops.inset_individual(bm, faces=coffers, thickness=0.07, depth=0.0, use_even_offset=True)
    for f in coffers:  # step 2 back
        n = f.normal.copy()
        for v in f.verts:
            v.co -= n * 0.12
    # shell thickness, so the oculus has a lip
    me = bpy.data.meshes.new("dome")
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new("dome", me))
    ob.data.materials.append(M_PLASTER)
    sol = ob.modifiers.new("solid", "SOLIDIFY")
    sol.thickness = 0.6
    sol.offset = -1  # outwards (normals face in)
    bev = ob.modifiers.new("bevel", "BEVEL")
    bev.width = 0.015
    bev.segments = 2
    bev.limit_method = "ANGLE"
    return ob

def build_floor():
    lathe("floor", [(0, 0), (R + 0.2, 0)], M_FLOOR, segs=128, smooth=False)
    # a band of grey marble squares with porphyry discs, framed by brass rings
    lathe("inlay_ring", [(4.6, 0.003), (3.8, 0.003)], M_INLAY, segs=160, smooth=False)
    for r in (3.78, 4.62, 1.32):
        lathe("brass_ring", [(r + 0.02, 0.004), (r - 0.02, 0.004)], M_BRASS, segs=160, smooth=False)
    n = 28
    for k in range(n):
        a = 2 * math.pi * (k + 0.5) / n
        p = polar(4.2, a)
        lathe("porphyry_disc", [(0.27, 0.005), (0.0, 0.005)], M_PORPHYRY, segs=48, smooth=False, loc=(p.x, p.y, 0))
        lathe("disc_rim", [(0.3, 0.0045), (0.27, 0.0045)], M_BRASS, segs=48, smooth=False, loc=(p.x, p.y, 0))
    lathe("inlay_disc", [(1.3, 0.003), (0.0, 0.003)], M_PORPHYRY, segs=128, smooth=False)

# ------------------------------------------------------------------ assemble
build_floor()
build_drum()
build_entablature()
build_dome()

# columns between the niches, standing just off the wall
col_h = H - 0.05
for i in range(NICHES):
    a = angle_of(i) + math.pi / NICHES
    import_model("column", col_h, polar(R - 0.55, a), mat=M_COLUMN)

# philosophers in the niches, on plinths; the other statues fill the rest
# the busts were scanned looking off to one side: turn them to face the room
FACE_FIX = {}
who = {1: ("thalia", 2.2, 0.6), 2: ("socrates", 0.95, 1.55), 3: ("discobolus", 2.1, 0.6),
       5: ("caryatid", 2.6, 0.45), 6: ("aristotle", 0.95, 1.55), 7: ("thalia", 2.2, 0.6)}
for i, (model, height, ph) in who.items():
    a = angle_of(i)
    p = polar(R + 0.35, a)
    top = plinth((p.x, p.y, 0), 0.8 if ph > 1 else 1.0, ph)
    yaw = math.degrees(a) - 90  # turn each statue to face the centre of the hall
    yaw += FACE_FIX.get(model, 0)
    import_model(model, height, (p.x, p.y, top), yaw)
    b = polar(R - 1.35, a + 0.38)
    brazier((b.x, b.y, 0), 0.8)

# the Parthenon frieze (cavalcade) running round the drum over the niches, bent to follow it.
# Off: the scan is too broken to read as relief at this size, and its shadow streaks the wall
FRIEZE = False
FRIEZE_W = 2 * math.pi * (R + 0.25) / NICHES * 0.985
for i in range(NICHES if FRIEZE else 0):
    if i == DOOR:
        continue
    a = angle_of(i)
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, "frieze.glb"))
    fr = [o for o in bpy.context.selected_objects if o.type == "MESH"][0]
    bpy.context.view_layer.objects.active = fr
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)  # bake the import's axis turn
    fr.parent = None
    me = fr.data
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    k = FRIEZE_W / (max(xs) - min(xs))
    # relief faces -Y: put the back of the slab at y=0, the face towards -Y
    me.transform(Matrix.Translation((-(max(xs) + min(xs)) / 2, -max(ys), -(max(zs) + min(zs)) / 2)))
    me.transform(Matrix.Scale(k, 4))
    # bend: x along the arc of radius R + 0.25 around the hall's centre
    rr = R + 0.25
    for v in me.vertices:
        th = v.co.x / rr
        rad = rr + v.co.y  # y is negative towards the room
        v.co.x = math.sin(th) * rad
        v.co.y = -math.cos(th) * rad
    fr.rotation_mode = "XYZ"
    fr.rotation_euler = (0, 0, a + math.pi / 2)
    fr.location = (0, 0, (NICHE_TOP + H) / 2 + 0.02)
    fr.name = "frieze"
    fr.data.materials.clear()
    fr.data.materials.append(M_FRIEZE)
    for p in fr.data.polygons:
        p.use_smooth = True

for i in range(NICHES):
    a = angle_of(i) + math.pi / NICHES  # between the panels, by the columns: light rakes sideways
    gl = bpy.data.lights.new("frieze_rake", "SPOT")
    gl.color = (1.0, 0.7, 0.45)
    gl.energy = 90
    gl.spot_size = math.radians(80)
    gl.spot_blend = 0.6
    gl.shadow_soft_size = 0.15
    go = link(bpy.data.objects.new("frieze_rake", gl))
    go.location = polar(R - 0.75, a, NICHE_TOP + 0.15)
    for side in (-1, 1):
        pass
    tgt = polar(R - 0.1, a + 0.35, (NICHE_TOP + H) / 2)
    go.rotation_euler = (tgt - go.location).to_track_quat("-Z", "Y").to_euler()

top = plinth((0, 0, 0), 0.85, 1.65)
import_model("plato", 1.25, (0, 0, top), 0)
for a in (math.radians(140), math.radians(40)):
    b = polar(2.1, a)
    brazier((b.x, b.y, 0), 1.0)

# beyond the doorway: a short passage with the warm glow of the next hall far off
a = angle_of(DOOR)
rot = a - math.pi / 2
far = R + WALL + 7.0
passage = box("passage_floor", (3.4, far - R, 0.1), polar((R + far) / 2, a, -0.05), M_FLOOR)
passage.rotation_euler = (0, 0, rot)
for side in (-1, 1):
    w = box("passage_wall", (0.4, far - R - WALL, 6.5), polar((R + WALL + far) / 2, a, 3.25), M_WALL)
    w.location += Vector((math.cos(rot), math.sin(rot), 0)) * side * 1.8
    w.rotation_euler = (0, 0, rot)
ceil = box("passage_ceiling", (4.0, far - R - WALL + 0.4, 0.4), polar((R + WALL + far) / 2, a, 6.3), M_WALL)
ceil.rotation_euler = (0, 0, rot)
# the next hall, glimpsed: a statue at the far end, standing against a warm glow
import_model("discobolus", 2.0, polar(far - 1.6, a), math.degrees(a) - 90)
glow = box("beyond", (3.6, 0.2, 6.5), polar(far, a, 3.25), M_BEYOND)
glow.rotation_euler = (0, 0, rot)
lamp = bpy.data.lights.new("beyond_fire", "POINT")
lamp.color = (1.0, 0.55, 0.28)
lamp.energy = 260
lamp.shadow_soft_size = 0.4
lo = link(bpy.data.objects.new("beyond_fire", lamp))
lo.location = polar(far - 0.6, a, 2.2)  # behind the statue: a rim of light around it

sun = bpy.data.lights.new("moon", "SUN")
sun.color = (0.55, 0.68, 1.0)
sun.energy = 10.0
sun.angle = math.radians(1.2)
so = link(bpy.data.objects.new("moon", sun))
so.rotation_euler = (math.radians(5), 0, 0)  # through the oculus, onto Plato's face

world = bpy.data.worlds.new("night")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.006, 0.01, 0.024, 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
scene.world = world

# a little haze so the fire and the moon beam have air to glow in
bm = bmesh.new()
bmesh.ops.create_cube(bm, size=1.0)
bmesh.ops.scale(bm, vec=(2 * R + 4, 2 * R + 4, DOME_Z + R + 1), verts=bm.verts)
bmesh.ops.translate(bm, vec=(0, 0, (DOME_Z + R + 1) / 2), verts=bm.verts)
haze_m = bpy.data.materials.new("haze")
haze_m.use_nodes = True
nt = haze_m.node_tree
nt.nodes.remove(nt.nodes["Principled BSDF"])
vol = nt.nodes.new("ShaderNodeVolumePrincipled")
vol.inputs["Density"].default_value = 0.022
vol.inputs["Anisotropy"].default_value = 0.35
nt.links.new(vol.outputs["Volume"], nt.nodes["Material Output"].inputs["Volume"])
HAZE = mesh_obj("haze", bm, haze_m)

beam_m = bpy.data.materials.new("beam_air")
bt = beam_m.node_tree
bt.nodes.remove(bt.nodes["Principled BSDF"])
bv = bt.nodes.new("ShaderNodeVolumePrincipled")
bv.inputs["Density"].default_value = 0.09
bv.inputs["Anisotropy"].default_value = 0.5
# thinner towards the edge of the beam, so it has no hard wall
bn = bt.nodes.new("ShaderNodeTexNoise")
bn.inputs["Scale"].default_value = 1.6
bm2 = bt.nodes.new("ShaderNodeMapRange")
bm2.inputs["To Min"].default_value = 0.03
bm2.inputs["To Max"].default_value = 0.13
bt.links.new(bn.outputs["Fac"], bm2.inputs["Value"])
bt.links.new(bm2.outputs["Result"], bv.inputs["Density"])
bt.links.new(bv.outputs["Volume"], bt.nodes["Material Output"].inputs["Volume"])
top_z = DOME_Z + R + 0.5
bm = bmesh.new()
bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=OCULUS * 1.1, radius2=OCULUS * 0.95, depth=top_z)
bmesh.ops.translate(bm, vec=(0, 0, top_z / 2), verts=bm.verts)
BEAM = mesh_obj("beam", bm, beam_m)
# lean it with the moon, pivoting at the oculus
BEAM.data.transform(Matrix.Translation((0, 0, -top_z)))
BEAM.location = (0, 0, top_z)
BEAM.rotation_euler = (math.radians(5), 0, 0)

if SHOT != "build":
    # ------------------------------------------------------------------ cameras
    SHOTS = {
        # from the doorway's opposite side, across Plato to the arch
        "wide": dict(pos=(0.0, -6.6, 1.65), look=(0.0, 4.0, 2.4), lens=22),
        # level and square on to Socrates
        "socrates": dict(pos=None, look=None, lens=50),
        "up": dict(pos=(0.0, -1.5, 1.6), look=(0.0, 0.6, 14.0), lens=16),
    }

    def camera(shot):
        c = SHOTS[shot]
        if shot == "socrates":
            a = angle_of(2)
            head = polar(R + 0.35, a, 1.55 + 0.7)
            pos = polar(R - 4.2, a, head.z)
            look = head
        else:
            pos, look = Vector(c["pos"]), Vector(c["look"])
        cam = bpy.data.cameras.new("cam")
        cam.lens = c["lens"]
        cam.sensor_width = 36
        cam.dof.use_dof = shot == "socrates"
        cam.dof.aperture_fstop = 2.8
        co = link(bpy.data.objects.new("cam", cam))
        co.location = pos
        d = Vector(look) - Vector(pos)
        co.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
        if shot == "socrates":
            cam.dof.focus_distance = d.length
        scene.camera = co

    camera(SHOT)

    # ------------------------------------------------------------------ render
    scene.render.engine = "CYCLES"
    cy = scene.cycles
    cy.device = "CPU"
    cy.samples = SAMPLES
    cy.use_denoising = True
    cy.max_bounces = 6
    cy.volume_bounces = 0
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.threads_mode = "AUTO"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0.2
    scene.render.filepath = os.path.join(HERE, f"render_{SHOT}.png")
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, "hall.blend"))
    bpy.ops.render.render(write_still=True)
    print("done", scene.render.filepath)
