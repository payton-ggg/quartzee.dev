"""
The enfilade above the colonnade: four halls, one for each part of life,
and the doors out into the dawn.

The camera rises out of the colonnade through a well in the floor of the
first hall, then walks on through arches: Sport (a long gallery of columns,
orange fire), School (a low vaulted library, candlelight), Code (tall and
narrow, cold light from high windows), Business (a domed rotunda, gold).
Each chapter is an arched niche with a fire beside it: the site shows the
photo there, first as a shadow on the niche's back wall.

Blender axes: +Y is the way the camera walks (the site's -z), +Z up, the
well's centre at the origin, the floor at z = 0.

Run:  python3 build_halls.py [shot] [samples]   (shot: sport, school, code,
business, niche, all, or build)
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403
import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

BUILD = SHOT == "build"   # the scene for the bake: doors shut, no dawn light
T = 1.2            # wall thickness
WELL = 3.0         # radius of the opening the colonnade comes up through
DOOR_W, DOOR_H = 3.4, 5.4
NICHE_W, NICHE_H, NICHE_D, NICHE_SILL = 2.3, 3.5, 0.7, 0.55

ORANGE = (1.0, 0.56, 0.26)
CANDLE = (1.0, 0.74, 0.46)
COLD = (0.62, 0.76, 1.0)
GOLD = (1.0, 0.72, 0.34)

M_COLD_FIRE = fire_material(root=(0.75, 0.88, 1.0), tip=(0.12, 0.3, 0.95))
M_GOLD = flat("gold", (0.75, 0.55, 0.22), rough=0.22, metal=1.0)
M_WOOD = flat("wood", (0.12, 0.06, 0.03), rough=0.6)
M_SCROLL = flat("scroll", (0.62, 0.52, 0.36), rough=0.8)
M_DAWN = flat("dawn", (0, 0, 0), emit=(1.0, 0.86, 0.68), strength=9.0)

# The halls, one after another along +Y: name, length, width, height
PLAN = [("sport", 30.0, 10.0, 8.0), ("school", 16.0, 9.0, 5.6), ("code", 16.0, 6.5, 14.0)]
BIZ_R, BIZ_H = 7.0, 6.6   # the round hall: radius, height of its drum

HALLS = {}
y = -4.0
for name, length, width, height in PLAN:
    HALLS[name] = dict(y0=y, y1=y + length, w=width, h=height)
    y += length + T
BIZ_C = y + 0.6 + BIZ_R   # the round hall's centre, a short passage after the last wall
HALLS["business"] = dict(y0=BIZ_C - BIZ_R, y1=BIZ_C + BIZ_R, w=2 * BIZ_R, h=BIZ_H)
EXIT_Y = BIZ_C + BIZ_R + 1.4

CHAPTERS = []   # (hall, wall side -1 left / +1 right, y): the niches the site puts photos in
FIRE_COLOURS = []


def prism(name, outline, depth):
    """A flat outline in local XZ extruded along local +Y by depth, as a boolean cutter."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, 0, z)) for x, z in outline]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, depth, 0),
                        verts=[e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = mesh_obj(name, bm, M_WALL)
    return ob


def arch_outline(w, top, sill=0.0, segs=24):
    r = w / 2
    pts = [(-r, sill - 0.05), (r, sill - 0.05)]
    for k in range(segs + 1):
        t = math.pi * k / segs
        pts.append((r * math.cos(t), top - r + r * math.sin(t)))
    return pts


def cut_arch(wall, y, w=DOOR_W, h=DOOR_H):
    c = prism("arch_cut", arch_outline(w, h), 6 * T)
    c.location = (0, y - 3 * T, 0)
    boolean(wall, c)


def cut_niche(wall, side, x_face, y):
    """An arched niche with a flat back, cut into a side wall (side -1 = left, +1 = right)."""
    c = prism("niche_cut", arch_outline(NICHE_W, NICHE_SILL + NICHE_H, NICHE_SILL), NICHE_D + 0.1)
    c.rotation_euler = (0, 0, -side * math.pi / 2)   # local +Y into the wall
    c.location = (x_face - side * 0.1, y, 0)
    boolean(wall, c)


def niche_fire(side, x_face, y, colour, fire=None, energy=200):
    """A brazier beside a niche, a step out from the wall, so it lights the niche but leaves it in view."""
    brazier((x_face - side * 1.5, y - 1.7, 0), 0.8, colour, energy, fire)
    FIRE_COLOURS.append(colour)


def side_walls(name, h):
    """Both long walls of a hall, solid, ready for niches."""
    d = HALLS[name]
    length = d["y1"] - d["y0"]
    walls = []
    for side in (-1, 1):
        x = side * (d["w"] / 2 + T / 2)
        walls.append(box(f"{name}_wall", (T, length + 2 * T, h), (x, (d["y0"] + d["y1"]) / 2, h / 2), M_WALL))
    return walls


def floor(name, mat=None):
    d = HALLS[name]
    return box(f"{name}_floor", (d["w"] + 2 * T, d["y1"] - d["y0"] + T, 0.4),
               (0, (d["y0"] + d["y1"] + T) / 2, -0.2), mat or M_FLOOR)


def cross_wall(y, w, h, door=True):
    wall = box("cross_wall", (w + 2 * T, T, h), (0, y + T / 2, h / 2), M_WALL)
    if door:
        cut_arch(wall, y + T / 2)
    return wall


def skirting(name):
    """A low dark band along the foot of both walls, so they sit on the floor."""
    d = HALLS[name]
    for side in (-1, 1):
        box("skirting", (0.08, d["y1"] - d["y0"], 0.32), (side * (d["w"] / 2 - 0.04), (d["y0"] + d["y1"]) / 2, 0.16),
            M_INLAY)


def cornice(name, z):
    d = HALLS[name]
    for side in (-1, 1):
        box("cornice", (0.34, d["y1"] - d["y0"], 0.3), (side * (d["w"] / 2 - 0.17), (d["y0"] + d["y1"]) / 2, z - 0.15),
            M_COLUMN, bevel=0.03)


# ------------------------------------------------------------------ Sport: a long gallery of columns
def build_sport():
    d = HALLS["sport"]
    fl = floor("sport")
    hole = lathe("well_cut", [(0, -1), (WELL, -1), (WELL, 1), (0, 1)], M_WALL, segs=64, smooth=False)
    boolean(fl, hole)
    # the well's lip: a low marble kerb with a bronze rail
    lathe("well_kerb", [(WELL, -0.4), (WELL, 0.45), (WELL + 0.35, 0.45), (WELL + 0.35, 0)], M_INLAY, segs=96,
          smooth=False)
    lathe("well_rail", [(WELL + 0.15, 0.45), (WELL + 0.15, 0.95), (WELL + 0.2, 0.95), (WELL + 0.2, 0.45)],
          M_BRONZE, segs=96, smooth=False)
    walls = side_walls("sport", d["h"])
    box("sport_back", (d["w"] + 2 * T, T, d["h"]), (0, d["y0"] - T / 2, d["h"] / 2), M_WALL)
    # columns down both sides, standing off the walls; the niches between them
    step = 3.75
    n = int((d["y1"] - d["y0"] - 2) / step)
    for side in (-1, 1):
        for k in range(n + 1):
            yy = d["y0"] + 1.5 + k * step
            import_model("column", d["h"] - 0.75, (side * (d["w"] / 2 - 1.0), yy, 0), mat=M_COLUMN)
    for side, yy in ((-1, d["y0"] + 1.5 + 2.5 * step), (1, d["y0"] + 1.5 + 5.5 * step)):
        x_face = side * d["w"] / 2
        cut_niche(walls[(side + 1) // 2], side, x_face, yy)
        niche_fire(side, x_face, yy, ORANGE)
        CHAPTERS.append(("sport", side, yy))
    # more fire down the gallery, between the columns
    for side, yy in ((1, d["y0"] + 1.5 + 1.5 * step), (-1, d["y0"] + 1.5 + 4.5 * step), (1, d["y0"] + 1.5 + 3 * step),
                     (-1, d["y0"] + 1.5 + 0.5 * step)):
        brazier((side * (d["w"] / 2 - 2.1), yy, 0), 0.8, ORANGE, 200)
        FIRE_COLOURS.append(ORANGE)
    # the athlete, at the end of the gallery by the arch
    top = plinth((-3.0, d["y1"] - 2.2, 0), 1.0, 0.7)
    import_model("discobolus", 2.2, (-3.0, d["y1"] - 2.2, top), 160)
    top = plinth((3.0, d["y1"] - 2.2, 0), 1.0, 0.7)
    import_model("discobolus", 2.2, (3.0, d["y1"] - 2.2, top), -160)
    # flat coffered ceiling: deep beams across and along
    cz = d["h"]
    box("sport_ceiling", (d["w"] + 2 * T, d["y1"] - d["y0"] + 2 * T, 0.6), (0, (d["y0"] + d["y1"]) / 2, cz + 0.3),
        M_PLASTER)
    for k in range(n + 2):
        yy = d["y0"] + 1.5 + (k - 0.5) * step
        if d["y0"] < yy < d["y1"]:
            box("beam", (d["w"], 0.4, 0.55), (0, yy, cz - 0.27), M_COLUMN)
    for xx in (-d["w"] / 6, d["w"] / 6):
        box("beam", (0.4, d["y1"] - d["y0"], 0.55), (xx, (d["y0"] + d["y1"]) / 2, cz - 0.27), M_COLUMN)
    cornice("sport", cz - 0.5)
    skirting("sport")
    return walls


# ------------------------------------------------------------------ School: a low vaulted library
def vault(name, spring, rise, mat, y0=None, y1=None, thick=0.5):
    """A segmental barrel vault over a hall (or a slice of it), springing from both walls."""
    d = dict(HALLS[name])
    if y0 is not None:
        d["y0"], d["y1"] = y0 + 0.05, y1 - 0.05
    half = d["w"] / 2
    rad = (half * half + rise * rise) / (2 * rise)
    cz = spring + rise - rad
    a0 = math.asin(half / rad)
    bm = bmesh.new()
    rows = []
    for j in range(2):
        yy = d["y0"] - 0.05 + j * (d["y1"] - d["y0"] + 0.1)
        row = []
        for k in range(33):
            a = -a0 + 2 * a0 * k / 32
            row.append(bm.verts.new((rad * math.sin(a) * 1.0, yy, cz + rad * math.cos(a))))
        rows.append(row)
    for k in range(32):
        bm.faces.new((rows[0][k], rows[0][k + 1], rows[1][k + 1], rows[1][k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = mesh_obj(f"{name}_vault", bm, mat, smooth=True)
    sol = ob.modifiers.new("solid", "SOLIDIFY")
    sol.thickness = thick
    sol.offset = 1
    return ob


def shelves(x_face, side, y0, y1, top):
    """Shelves of scrolls against a wall: a dark wooden case, scrolls laid in rows."""
    import random
    rnd = random.Random(int(y0 * 10 + side))
    depth = 0.45
    x = x_face - side * depth / 2
    box("case", (depth, y1 - y0, 0.06), (x, (y0 + y1) / 2, top), M_WOOD)
    rows = 5
    for r in range(rows + 1):
        z = 0.3 + r * (top - 0.3) / rows
        box("shelf", (depth, y1 - y0, 0.05), (x, (y0 + y1) / 2, z), M_WOOD)
        if r == rows:
            break
        yy = y0 + 0.12
        while yy < y1 - 0.12:
            if rnd.random() < 0.85:
                rr = rnd.uniform(0.035, 0.055)
                bm = bmesh.new()
                bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=rr, radius2=rr, depth=depth * 0.9)
                ob = mesh_obj("scroll", bm, M_SCROLL)
                ob.rotation_euler = (0, math.pi / 2, rnd.uniform(-0.08, 0.08))
                ob.location = (x, yy, z + 0.025 + rr)
            yy += rnd.uniform(0.1, 0.13)
    for yy in (y0, y1):
        box("upright", (depth, 0.06, top), (x, yy, top / 2), M_WOOD)


def build_school():
    d = HALLS["school"]
    floor("school", M_INLAY)
    spring = 3.7
    walls = side_walls("school", spring + 0.2)
    vault("school", spring, d["h"] - spring, M_PLASTER)
    for k in range(1, 4):
        yy = d["y0"] + k * (d["y1"] - d["y0"]) / 4
        rib = vault("school", spring - 0.18, d["h"] - spring, M_COLUMN, yy - 0.25, yy + 0.25, thick=0.2)
        rib.name = "rib"
    niches = [(-1, d["y0"] + 5.0), (1, d["y0"] + 11.0)]
    for side, yy in niches:
        x_face = side * d["w"] / 2
        cut_niche(walls[(side + 1) // 2], side, x_face, yy)
        niche_fire(side, x_face, yy, CANDLE, energy=150)
        CHAPTERS.append(("school", side, yy))
        # shelves either side of the niche, the length of the wall
        shelves(x_face, side, d["y0"] + 0.4, yy - NICHE_W / 2 - 0.4, 3.2)
        shelves(x_face, side, yy + NICHE_W / 2 + 0.4, d["y1"] - 0.4, 3.2)
    # candles: small warm lights along the shelves, and a long table down the middle
    box("table", (1.4, 7.0, 0.08), (0, (d["y0"] + d["y1"]) / 2, 0.82), M_WOOD)
    for yy in ((d["y0"] + d["y1"]) / 2 - 3.2, (d["y0"] + d["y1"]) / 2 + 3.2):
        for xx in (-0.55, 0.55):
            box("table_leg", (0.1, 0.1, 0.8), (xx, yy, 0.4), M_WOOD)
    for k in range(5):
        yy = d["y0"] + 4.0 + k * 2.0
        lathe("candle", [(0, 0.86), (0.035, 0.86), (0.035, 1.08), (0, 1.08)], M_SCROLL, segs=12,
              loc=(0.3 * (1 if k % 2 else -1), yy, 0))
        lamp = bpy.data.lights.new("candle", "POINT")
        lamp.color = CANDLE
        lamp.energy = 14
        lamp.shadow_soft_size = 0.02
        lo = link(bpy.data.objects.new("candle", lamp))
        lo.location = (0.3 * (1 if k % 2 else -1), yy, 1.15)
        FLAMES.append(lo)
    # the student, by the way out, turned to the reader coming in
    x = -(d["w"] / 2 - 1.3)
    top = plinth((x, d["y1"] - 1.8, 0), 0.7, 1.4)
    import_model("aristotle", 0.95, (x, d["y1"] - 1.8, top), 225)
    skirting("school")
    return walls


# ------------------------------------------------------------------ Code: tall and narrow, cold light
def build_code():
    d = HALLS["code"]
    floor("code")
    walls = side_walls("code", d["h"])
    # high slit windows on the left wall; the moon falls through them
    for k in range(4):
        yy = d["y0"] + 2.6 + k * 3.6
        c = prism("window_cut", arch_outline(0.9, 12.6, 8.4, 12), 4 * T)
        c.rotation_euler = (0, 0, math.pi / 2)
        c.location = (-d["w"] / 2 + T, yy, 0)
        boolean(walls[0], c)
    for side, yy in ((-1, d["y0"] + 5.4), (1, d["y0"] + 11.0)):
        x_face = side * d["w"] / 2
        cut_niche(walls[(side + 1) // 2], side, x_face, yy)
        niche_fire(side, x_face, yy, COLD, M_COLD_FIRE, energy=170)
        CHAPTERS.append(("code", side, yy))
    # thin pilasters up the walls, so the height reads
    for side in (-1, 1):
        for k in range(5):
            yy = d["y0"] + 0.8 + k * 3.6
            box("pilaster", (0.22, 0.5, d["h"] - 0.6), (side * (d["w"] / 2 - 0.11), yy, (d["h"] - 0.6) / 2), M_COLUMN)
    box("code_ceiling", (d["w"] + 2 * T, d["y1"] - d["y0"] + 2 * T, 0.6), (0, (d["y0"] + d["y1"]) / 2, d["h"] + 0.3),
        M_PLASTER)
    cornice("code", d["h"] - 0.6)
    skirting("code")
    moon = bpy.data.lights.new("code_moon", "SUN")
    moon.color = COLD
    moon.energy = 10.0
    moon.angle = math.radians(1.5)
    mo = link(bpy.data.objects.new("code_moon", moon))
    mo.rotation_euler = Vector((0.9, 0.15, -0.55)).to_track_quat("-Z", "Y").to_euler()
    return walls


# ------------------------------------------------------------------ Business: a domed rotunda, gold
def build_business():
    c = BIZ_C
    floor_ob = lathe("business_floor", [(0, -0.4), (BIZ_R + T, -0.4), (BIZ_R + T, 0), (0, 0)], M_FLOOR, segs=96,
                     smooth=False, loc=(0, c, 0))
    floor_ob.name = "business_floor"
    lathe("biz_disc", [(2.2, 0.004), (0.0, 0.004)], M_PORPHYRY, segs=96, smooth=False, loc=(0, c, 0))
    lathe("biz_ring", [(2.35, 0.0045), (2.2, 0.0045)], M_GOLD, segs=96, smooth=False, loc=(0, c, 0))
    prof = [(BIZ_R + T, 0), (BIZ_R - 0.12, 0), (BIZ_R - 0.12, 0.35), (BIZ_R, 0.45), (BIZ_R, BIZ_H),
            (BIZ_R + T, BIZ_H)]
    drum = lathe("business_drum", prof + [prof[0]], M_WALL, segs=128, smooth=False, loc=(0, c, 0))
    cut_arch(drum, c - BIZ_R - T / 2)                  # in from Code
    big = prism("exit_cut", arch_outline(4.4, 6.0), 6 * T)  # out into the dawn
    big.location = (0, c + BIZ_R - 2 * T, 0)
    boolean(drum, big)
    x_face = BIZ_R   # the chapter niche on the right, square to the centre
    cut_niche(drum, 1, x_face, c)
    brazier((x_face - 1.5, c - 1.7, 0), 0.8, GOLD, 220)
    FIRE_COLOURS.append(GOLD)
    CHAPTERS.append(("business", 1, c))
    # gold fire round the hall, and the caryatids flanking the doors
    for ang in (-0.6, 0.6, math.pi - 0.75, math.pi + 0.75):
        p = Vector((math.sin(ang) * (BIZ_R - 1.6), c - math.cos(ang) * (BIZ_R - 1.6), 0))
        brazier(p, 0.85, GOLD, 220)
        FIRE_COLOURS.append(GOLD)
    for side in (-1, 1):
        x, yy = side * 3.2, c + BIZ_R - 1.1
        top = plinth((x, yy, 0), 0.8, 0.45)
        import_model("caryatid", 2.6, (x, yy, top), 180)
    lathe("biz_entablature", [(BIZ_R + 0.3, BIZ_H), (BIZ_R - 0.25, BIZ_H), (BIZ_R - 0.25, BIZ_H + 0.5),
                              (BIZ_R - 0.4, BIZ_H + 0.7), (BIZ_R + 0.3, BIZ_H + 0.7)], M_COLUMN, segs=128,
          smooth=False, loc=(0, c, 0))
    # a coffered dome, gilded ribs
    rings = 12
    bm = bmesh.new()
    pts = []
    for j in range(rings + 1):
        lat = (math.pi / 2) * j / rings
        pts.append((BIZ_R * math.cos(lat), BIZ_H + 0.7 + BIZ_R * math.sin(lat) * 0.85))
    vs = [bm.verts.new((r, 0, z)) for r, z in pts]
    es = [bm.edges.new((vs[i], vs[i + 1])) for i in range(len(vs) - 1)]
    bmesh.ops.spin(bm, geom=vs + es, cent=(0, 0, 0), axis=(0, 0, 1), angle=2 * math.pi, steps=96, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    dome = mesh_obj("business_dome", bm, M_PLASTER, smooth=True)
    dome.location = (0, c, 0)
    sol = dome.modifiers.new("solid", "SOLIDIFY")
    sol.thickness = 0.5
    sol.offset = 1
    for k in range(16):
        ang = 2 * math.pi * k / 16
        bmr = bmesh.new()
        prev = None
        for j in range(rings + 1):
            lat = (math.pi / 2) * j / rings * 0.97
            r = BIZ_R * math.cos(lat) - 0.12
            z = BIZ_H + 0.7 + BIZ_R * math.sin(lat) * 0.85 - 0.12
            v = bmr.verts.new((math.cos(ang) * r, math.sin(ang) * r, z))
            if prev:
                bmr.edges.new((prev, v))
            prev = v
        ob = mesh_obj("dome_rib", bmr, M_GOLD)
        ob.location = (0, c, 0)
        sk = ob.modifiers.new("skin", "SKIN")
        for sv in ob.data.skin_vertices[0].data:
            sv.radius = (0.09, 0.09)
    # the passage in from Code, and the doors out
    for side in (-1, 1):
        box("passage", (T, 2.4, DOOR_H + 0.6), (side * (DOOR_W / 2 + T / 2), c - BIZ_R - 0.2, (DOOR_H + 0.6) / 2), M_WALL)
    box("passage_top", (DOOR_W + 2 * T, 2.4, 0.6), (0, c - BIZ_R - 0.2, DOOR_H + 0.3), M_WALL)
    # the doors: shut for the bake (the site swings them open in the finale), open for a still
    for side in (-1, 1):
        if BUILD:
            box("door_leaf", (2.2, 0.15, 6.0), (side * 1.1, c + BIZ_R + T / 2, 3.0), M_BRONZE)
        else:
            door = box("door_leaf", (2.3, 0.15, 5.8), (side * 3.4, c + BIZ_R + 0.9, 2.9), M_BRONZE, bevel=0.02)
            door.rotation_euler = (0, 0, side * 1.15)
    return drum


def dawn():
    """Beyond the open doors: the dawn, a wall of warm light the site will fade the screen into."""
    y = EXIT_Y + 4
    box("dawn", (30, 0.2, 18), (0, y, 7), M_DAWN)
    box("terrace", (8, 6, 0.4), (0, EXIT_Y + 1.5, -0.2), M_INLAY)
    if BUILD:
        return
    lamp = bpy.data.lights.new("dawn_light", "AREA")
    lamp.shape = "RECTANGLE"
    lamp.size, lamp.size_y = 4.4, 6.0
    lamp.color = (1.0, 0.86, 0.7)
    lamp.energy = 2200
    lo = link(bpy.data.objects.new("dawn_light", lamp))
    lo.location = (0, BIZ_C + BIZ_R + 0.4, 3.0)
    lo.rotation_euler = (math.radians(90), 0, math.radians(180))


def assemble():
    sport_walls = build_sport()
    build_school()
    build_code()
    build_business()
    dawn()
    for a, b in zip(PLAN, PLAN[1:]):
        d = HALLS[a[0]]
        h = max(a[3], b[3])
        w = max(a[2], b[2])
        cross_wall(d["y1"], w, h)
    d = HALLS["code"]
    cross_wall(d["y1"], d["w"], d["h"])
    for ob in list(scene.objects):
        if ob.type == "MESH" and ob.modifiers and any(m.type == "BOOLEAN" for m in ob.modifiers):
            apply_all(ob)
    for ob in list(scene.objects):
        if ob.type == "MESH" and ob.hide_render and ob.name.split(".")[0].endswith("_cut"):
            bpy.data.objects.remove(ob)

    world = bpy.data.worlds.new("night")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.002, 0.003, 0.006, 1)
    scene.world = world


assemble()


def haze():
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    length = EXIT_Y + 8
    bmesh.ops.scale(bm, vec=(30, length + 8, 22), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, length / 2 - 4, 10), verts=bm.verts)
    m = bpy.data.materials.new("haze")
    nt = m.node_tree
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    vol.inputs["Density"].default_value = 0.012
    vol.inputs["Anisotropy"].default_value = 0.4
    nt.links.new(vol.outputs["Volume"], nt.nodes["Material Output"].inputs["Volume"])
    return mesh_obj("haze", bm, m)


if SHOT != "build":
    haze()
    s, sc, co, b = HALLS["sport"], HALLS["school"], HALLS["code"], HALLS["business"]
    ch = CHAPTERS[0]
    SHOTS = {
        "sport": ((0, s["y0"] + 0.6, 1.7), (0, s["y1"], 2.6), 22),
        "school": ((0, sc["y0"] + 0.8, 1.7), (0, sc["y1"], 2.2), 22),
        "code": ((0, co["y0"] + 0.6, 1.7), (0, co["y1"], 4.5), 18),
        "business": ((0, b["y0"] + 0.8, 1.7), (0, EXIT_Y, 2.6), 20),
        "niche": ((ch[1] * (HALLS["sport"]["w"] / 2 - 5.5), ch[2], 2.4), (ch[1] * 5.0, ch[2], 2.4), 30),
    }
    names = list(SHOTS) if SHOT == "all" else [SHOT]
    for name in names:
        pos, look, lens = SHOTS[name]
        render(os.path.join(HERE, f"render_{name}.png"), pos, look, lens, SAMPLES,
               blend=os.path.join(HERE, "halls.blend"), res=(1280, 720))
        print("done", name)
