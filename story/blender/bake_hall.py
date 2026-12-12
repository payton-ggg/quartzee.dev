import json
import math
import os
import sys

import numpy as np
import pyoidn

HERE = os.path.dirname(os.path.abspath(__file__))
SAMPLES = int(sys.argv[1]) if len(sys.argv) > 1 else 256
# DRAFT=1: a quick, noisy bake to check the shapes; the light is redone properly at the end
DRAFT = os.environ.get("DRAFT") == "1"
VSAMPLES = 48 if DRAFT else 512
ROOM_SAMPLES = 32 if DRAFT else 384
if DRAFT:
    SAMPLES = min(SAMPLES, 32)
ONLY = sys.argv[2] if len(sys.argv) > 2 else None
SCENE = os.environ.get("SCENE", "hall")   # hall: the rotunda; halls: the enfilade
OUT = os.path.join(HERE, "out") if SCENE == "hall" else os.path.join(HERE, "out", SCENE)
os.makedirs(OUT, exist_ok=True)

sys.argv = ["build_hall.py", "build", "1"]
exec(open(os.path.join(HERE, f"build_{SCENE}.py")).read())  # noqa: S102 - our own scene script

import bmesh  # noqa: E402
import bpy  # noqa: E402

STATUES = {"socrates", "aristotle", "thalia", "discobolus", "caryatid"}
GROUPS = {
    # name: (how, resolution, decimate ratio)
    #   light:    lightmap of the light alone; the colour comes from tiling
    #             textures on the site (material id in COLOR_0)
    #   planar:   light x colour, mapped straight down (the floor)
    #   combined: light x colour in a lightmap
    #   vertex:   light x colour per vertex (dense scans: no UV seams)
    #   vlight:   light per vertex; colour from a tiling texture on the site
    #   vroom:    as vlight, with the stone's id in the alpha (the walls: the
    #             mesh is cut finely first so the light has vertices to sit on)
    "room": ("vroom", 0, 1.0),
    "floor": ("planar", 4096, 1.0),
    "columns": ("vlight", 0, 1.0),
    "frieze": ("vertex", 0, 0.12),
    "braziers": ("combined", 1024, 1.0),
    "statues": ("vertex", 0, 0.6),
}
if SCENE == "halls":
    #   plain: geometry only, lit live on the site (metal)
    GROUPS = {
        # the walls by hall, so a change to one hall rebakes only that hall
        **{f"room_{h}": ("vroom", 0, 1.0) for h in ("sport", "school", "code", "business")},
        "floor": ("combined", 4096, 1.0),
        "columns": ("vlight", 0, 1.0),
        # the light alone, the stuff's id in the alpha: the site lays real wood and leather on it
        "props": ("vroom", 0, 1.0),
        "statues": ("vertex", 0, 0.85),
        "braziers": ("plain", 0, 1.0),
        "metal": ("plain", 0, 1.0),
    }
# material → id of the tiling texture the site paints it with (see Hall.tsx)
MATERIAL_ID = {"travertine": 0, "plaster": 1, "grey_marble": 2, "beyond": 3, "travertine_col": 4,
               # the lecterns and their books
               "lectern_marble": 0, "wax": 1, "wood": 6, "leather": 7, "page": 8}
# per-vertex light is stored / this (16-bit), it can run hotter than the maps
VRANGE = 16.0
# light is stored divided by this, so highlights survive 8 bits; the site multiplies back
RANGE = 4.0


def group_of(o):
    if o.type != "MESH":
        return None
    if SCENE == "halls":
        return halls_group_of(o)
    n = o.name
    m = o.get("model")
    if m == "plato":
        return None
    if m == "column":
        return "columns"
    if m in STATUES:
        return "statues"
    if n.startswith("frieze"):
        return "frieze"
    if n.startswith(("floor", "inlay", "brass_ring", "porphyry", "disc_rim", "passage_floor")):
        return "floor"
    if n.startswith("embers"):
        return None  # the glowing coals are drawn live on the site
    if n.startswith("brazier"):
        return "braziers"
    if n.startswith(("drum", "entablature", "dome", "passage_wall", "passage_ceiling", "plinth", "beyond")):
        return "room"
    return None


def halls_group_of(o):
    n = o.name.split(".")[0]
    m = o.get("model")
    if m == "column":
        return "columns"
    if m in STATUES:
        return "statues"
    if n.endswith("_floor") or n in ("biz_disc", "school_disc", "terrace"):
        return "floor"
    if n in ("lectern", "desk", "book_cover", "book_ribbon", "page", "candle"):
        return "props"
    if n.startswith("brazier"):
        return "braziers"
    if n in ("dome_rib", "well_rail", "biz_ring", "school_ring", "book_gold"):
        return "metal"
    if n in ("embers", "flame", "door_leaf", "dawn", "haze") or n.endswith("_cut"):
        return None
    return "room_" + hall_at(o)


def hall_at(o):
    """The hall an object belongs to, by the middle of its bounds along the enfilade (a cross wall goes with the hall before it)."""
    ys = [(o.matrix_world @ Vector(c)).y for c in o.bound_box]
    y = (min(ys) + max(ys)) / 2
    for name in ("business", "code", "school"):
        if y >= HALLS[name]["y0"] - 0.3:
            return name
    return "sport"


def facing_void(bm, ob):
    """Faces whose front looks out into nothing (the outsides of the walls, the
    tops of the ceilings): no one ever sees them, so they need no light."""
    dg = bpy.context.evaluated_depsgraph_get()
    mw = ob.matrix_world
    out = []
    for f in bm.faces:
        c = mw @ f.calc_center_median()
        nrm = (mw.to_3x3() @ f.normal).normalized()
        hit = scene.ray_cast(dg, c + nrm * 0.02, nrm, distance=200)[0]
        if not hit:
            out.append(f)
    return out


def site(v):
    """Blender (x, y, z), Z up → glTF / three (x, z, -y), Y up."""
    return [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]


def info():
    fires = [site(o.location) for o in bpy.data.objects if o.type == "LIGHT" and o.name.startswith("fire")]
    plato = next(o for o in bpy.data.objects if o.get("model") == "plato")
    statues = []
    for o in bpy.data.objects:
        if o.get("model") in STATUES:
            zs = [(o.matrix_world @ v.co).z for v in o.data.vertices]
            statues.append({
                "model": o["model"],
                "pos": site(o.location),
                "top": round(max(zs), 4),
                "yaw": round(o.rotation_euler.z, 4),
            })
    zs = [(plato.matrix_world @ v.co).z for v in plato.data.vertices]
    return {
        "R": R, "wall": H, "domeZ": DOME_Z, "oculus": OCULUS, "doorAngle": angle_of(DOOR),
        "fires": fires,
        "plato": {"pos": site(plato.location), "height": round(max(zs) - min(zs), 4)},
        "statues": statues,
        "range": RANGE,
    }


def halls_info():
    fires = [{"pos": site(o.location), "color": [round(c, 3) for c in o.data.color]}
             for o in bpy.data.objects if o.type == "LIGHT" and o.name.startswith("fire")]
    candles = [site(o.location) for o in bpy.data.objects if o.type == "LIGHT" and o.name.startswith("candle")]
    statues = [{"model": o["model"], "pos": site(o.location), "yaw": round(o.rotation_euler.z, 4)}
               for o in bpy.data.objects if o.get("model") in STATUES]
    chapters = []
    for hall, side, y in CHAPTERS:
        if side == "book":
            chapters.append({"hall": hall, "kind": "book", "centre": site(y["centre"]),
                             **{k: [round(c, 4) for c in site(y[k])] for k in ("right", "up", "normal", "reader")},
                             "w": PAGE_W, "h": PAGE_H})
            continue
        x_face = side * (HALLS[hall]["w"] / 2) if hall != "business" else BIZ_R
        yy = y if hall != "business" else BIZ_C
        back = x_face + side * NICHE_D
        chapters.append({"hall": hall, "back": site((back, yy, NICHE_SILL + NICHE_H / 2 - 0.25)),
                         "face": site((x_face, yy, NICHE_SILL + NICHE_H / 2 - 0.25)),
                         "kind": "niche", "normal": [-side, 0, 0], "w": NICHE_W, "h": NICHE_H, "sill": NICHE_SILL})
    doors = [site(o.location) for o in bpy.data.objects if o.name.startswith("door_leaf")]
    return {
        "halls": {k: {"z0": round(-v["y0"], 4), "z1": round(-v["y1"], 4), "w": v["w"], "h": v["h"]}
                  for k, v in HALLS.items()},
        "well": WELL, "business": {"centre": site((0, BIZ_C, 0)), "r": BIZ_R, "h": BIZ_H},
        "exit": site((0, EXIT_Y, 0)), "door": {"w": 4.4, "h": 6.0, "leaves": doors},
        "fires": fires, "candles": candles, "statues": statues, "chapters": chapters,
        "range": RANGE, "vrange": VRANGE,
    }


HALL_INFO = info() if SCENE == "hall" else halls_info()  # before the groups are joined away
for name in ("dawn",):
    if name in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects[name])

# volumes don't bake; the site fakes the haze and the beam
for name in ("haze", "beam"):
    if name in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects[name])

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.max_bounces = 6
scene.render.bake.margin = 16
scene.render.bake.margin_type = "EXTEND"


def select_only(objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def join_group(group):
    objs = [o for o in bpy.data.objects if group_of(o) == group]
    select_only(objs)
    bpy.ops.object.convert(target="MESH")  # applies bevels, solidify, booleans
    bpy.ops.object.make_single_user(object=True, obdata=True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = f"bake_{group}"
    return ob


def unwrap(ob, margin, shrink=None):
    """Smart UV project; faces for which shrink(face) gives a factor get that
    much less texel density (the dome, seen only from far below)."""
    me = ob.data
    uv = me.uv_layers.new(name="bake")
    me.uv_layers.active = uv
    select_only([ob])
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=1.0)
    if shrink:
        bm = bmesh.from_edit_mesh(me)
        layer = bm.loops.layers.uv["bake"]
        for f in bm.faces:
            k = shrink(f)
            if k:
                for l in f.loops:
                    l[layer].uv *= k
        bmesh.update_edit_mesh(me)
    bpy.ops.uv.pack_islands(margin=margin, rotate=True, scale=True)
    bpy.ops.object.mode_set(mode="OBJECT")


def planar(ob):
    """UV straight down over the object's bounds (a floor)."""
    me = ob.data
    uv = me.uv_layers.new(name="bake")
    me.uv_layers.active = uv
    co = np.array([v.co[:] for v in me.vertices])
    lo, hi = co[:, :2].min(0), co[:, :2].max(0)
    idx = np.array([l.vertex_index for l in me.loops])
    st = (co[idx, :2] - lo) / (hi - lo)
    uv.data.foreach_set("uv", st.ravel())


def material_ids(ob):
    """COLOR_0 = id / 8 per face, so the site knows which stone to paint where."""
    me = ob.data
    attr = me.color_attributes.new("id", "FLOAT_COLOR", "CORNER")
    names = [s.material.name if s.material else "" for s in ob.material_slots]
    cols = np.zeros((len(me.loops), 4), dtype=np.float32)
    cols[:, 3] = 1
    for p in me.polygons:
        mid = MATERIAL_ID.get(names[p.material_index] if p.material_index < len(names) else "", 5)
        cols[p.loop_start:p.loop_start + p.loop_total, 0] = mid / 8
    attr.data.foreach_set("color", cols.ravel())
    me.color_attributes.active_color = attr


def bake_vertex(ob, kind, samples):
    """Bake into a point colour attribute and return it as an (n, 3) array."""
    me = ob.data
    attr = me.color_attributes.new(f"bake_{kind}", "FLOAT_COLOR", "POINT")
    me.color_attributes.active_color = attr
    for slot in ob.material_slots:
        if slot.material is None:
            slot.material = M_WALL
    scene.cycles.samples = samples
    b = scene.render.bake
    if kind == "light":
        b.use_pass_direct, b.use_pass_indirect, b.use_pass_color = True, True, False
    else:
        b.use_pass_direct, b.use_pass_indirect, b.use_pass_color = False, False, True
    select_only([ob])
    bpy.ops.object.bake(type="DIFFUSE", target="VERTEX_COLORS", use_clear=True)
    a = np.empty(len(me.vertices) * 4, dtype=np.float32)
    attr.data.foreach_get("color", a)
    me.color_attributes.remove(attr)
    return a.reshape(-1, 4)[:, :3]


def smooth_vertex(ob, c, rounds=2):
    """Average each vertex a little with its neighbours: takes out the sampling noise."""
    e = np.empty(len(ob.data.edges) * 2, dtype=np.int64)
    ob.data.edges.foreach_get("vertices", e)
    e = e.reshape(-1, 2)
    for _ in range(rounds):
        acc = np.zeros_like(c)
        n = np.zeros(len(c))
        np.add.at(acc, e[:, 0], c[e[:, 1]])
        np.add.at(acc, e[:, 1], c[e[:, 0]])
        np.add.at(n, e[:, 0], 1)
        np.add.at(n, e[:, 1], 1)
        c = np.where(n[:, None] > 0, 0.5 * c + 0.5 * acc / np.maximum(n, 1)[:, None], c)
    return c


def stone_ids(ob):
    """Per vertex: the id of the stone of its faces (edges between stones are split)."""
    me = ob.data
    names = [s.material.name if s.material else "" for s in ob.material_slots]
    ids = np.full(len(me.vertices), 5.0)
    for p in me.polygons:
        mid = MATERIAL_ID.get(names[p.material_index] if p.material_index < len(names) else "", 5)
        for v in p.vertices:
            ids[v] = mid
    return ids


def store_vertex(ob, c, ids=None):
    me = ob.data
    attr = me.color_attributes.new("light", "FLOAT_COLOR", "POINT")
    alpha = np.ones((len(c), 1)) if ids is None else (ids / 8)[:, None]
    rgba = np.concatenate([np.clip(c / VRANGE, 0, 1), alpha], 1).astype(np.float32)
    attr.data.foreach_set("color", rgba.ravel())
    me.color_attributes.active_color = attr


def bake_image(ob, name, res, kind, samples):
    img = bpy.data.images.new(name, res, res, alpha=False, float_buffer=True)
    nodes = []
    for slot in ob.material_slots:
        if slot.material is None:  # an empty slot left by a join: give it plain stone
            slot.material = M_WALL
        nt = slot.material.node_tree
        if any(n.image and n.image.name == name for n in nt.nodes if n.type == "TEX_IMAGE"):
            continue  # a material used twice in this object
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = img
        nt.nodes.active = n
        nodes.append((nt, n))
    scene.cycles.samples = samples
    b = scene.render.bake
    if kind == "light":
        b.use_pass_direct, b.use_pass_indirect, b.use_pass_color = True, True, False
    else:
        b.use_pass_direct, b.use_pass_indirect, b.use_pass_color = False, False, True
    select_only([ob])
    bpy.ops.object.bake(type="DIFFUSE", uv_layer="bake", use_clear=True)
    for nt, n in nodes:
        nt.nodes.remove(n)
    a = np.empty(res * res * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    bpy.data.images.remove(img)
    return a.reshape(res, res, 4)[..., :3]


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def export(ob, group, how):
    me = ob.data
    for uv in list(me.uv_layers):
        if uv.name != "bake":
            me.uv_layers.remove(uv)
    select_only([ob])
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT, f"{group}.glb"),
        use_selection=True,
        export_materials="NONE",
        export_normals=how in ("light", "vlight", "vroom", "plain"),  # the site's tiling needs them
        export_texcoords=how in ("light", "planar", "combined"),
        export_vertex_color="ACTIVE" if how in ("light", "vlight", "vroom", "vertex") else "NONE",
        export_yup=True,
    )


from PIL import Image  # noqa: E402


def save_map(a, name):
    Image.fromarray((np.flipud(srgb(a / RANGE)) * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, f"{name}.png"))


def denoise(a):
    return np.asarray(pyoidn.denoise(np.ascontiguousarray(a), filter_type=pyoidn.OIDN_FILTER_TYPE_RT_LIGHTMAP))


def is_dome(f):
    return 0.35 if f.calc_center_median().z > DOME_Z - 0.1 else None


for group, (how, res, dec) in GROUPS.items():
    if ONLY and group not in ONLY.split(","):
        continue
    print(f"== {group} ({how})", flush=True)
    ob = join_group(group)
    if how == "plain":
        export(ob, group, how)
        print(f"   done {group}", flush=True)
        continue
    if SCENE == "halls" and (group.startswith("room") or group == "floor"):
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        dead = facing_void(bm, ob)
        bmesh.ops.delete(bm, geom=dead, context="FACES")
        bm.to_mesh(ob.data)
        bm.free()
        print(f"   dropped {len(dead)} faces facing the void", flush=True)
    if how in ("vertex", "vlight"):
        # the scans come in as loose triangles: weld them first, or the
        # decimation pulls each triangle in on its own and opens gaps
        select_only([ob])
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.remove_doubles(threshold=0.0005)
        bpy.ops.object.mode_set(mode="OBJECT")
    if dec < 1:
        md = ob.modifiers.new("dec", "DECIMATE")
        md.ratio = dec
        select_only([ob])
        bpy.ops.object.modifier_apply(modifier="dec")
    print(f"   {len(ob.data.polygons)} faces, {len(ob.data.vertices)} verts", flush=True)
    if how in ("vertex", "vlight", "vroom"):
        # long thin triangles (a column shaft) have vertices only at their
        # ends, buried in the base and the capital: cut them so there is a
        # vertex every 25 cm to carry the light
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        if how == "vroom" and SCENE == "hall":
            # the outsides of the drum and the dome are never seen: drop them
            def outside(f):
                c = f.calc_center_median()
                n = f.normal
                in_passage = abs(c.x) < 2.4 and c.y > 0
                r = math.hypot(c.x, c.y)
                if c.z < DOME_Z - 0.3:
                    return not in_passage and r > R + 0.6 and (n.x * c.x + n.y * c.y) > 0.3 * r
                d = (c - Vector((0, 0, DOME_Z)))
                return d.length > R + 0.25 and n.dot(d) > 0.3 * d.length
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if outside(f)], context="FACES")
            # each stone keeps its own vertices, so a vertex has one id
            bmesh.ops.triangulate(bm, faces=bm.faces[:])
            seams = [e for e in bm.edges if len({f.material_index for f in e.link_faces}) > 1]
            bmesh.ops.split_edges(bm, edges=seams)
        step = 0.3 if how == "vroom" else 0.25
        for _ in range(10 if how == "vroom" else 4):
            long = [e for e in bm.edges if e.calc_length() > step]
            if not long:
                break
            bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=False)
            bmesh.ops.triangulate(bm, faces=bm.faces[:])
        bm.to_mesh(ob.data)
        bm.free()
        print(f"   welded: {len(ob.data.vertices)} verts", flush=True)
        light = smooth_vertex(ob, bake_vertex(ob, "light", VSAMPLES if how != "vroom" else ROOM_SAMPLES))
        if how == "vertex":
            light = light * bake_vertex(ob, "albedo", 1)
        store_vertex(ob, light, stone_ids(ob) if how == "vroom" else None)
    else:
        if how == "planar":
            planar(ob)
        else:
            unwrap(ob, 2.5 / res * 4, shrink=is_dome if group == "room" else None)
        light = denoise(bake_image(ob, f"{group}_light", res, "light", SAMPLES))
        if how != "light":
            light = light * bake_image(ob, f"{group}_albedo", res, "albedo", 1)
        else:
            material_ids(ob)
        save_map(light, group)
    export(ob, group, how)
    print(f"   done {group}", flush=True)


with open(os.path.join(OUT, f"{SCENE}.json"), "w") as f:
    json.dump(HALL_INFO, f, indent=1)
print("all done", flush=True)
