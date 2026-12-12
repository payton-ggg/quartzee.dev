import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403
import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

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
PLAN = [("sport", 30.0, 10.0, 8.0), ("school", 16.0, 16.0, 9.0), ("code", 16.0, 6.5, 14.0)]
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
        walls.append(box(f"{name}_wall", (T, length + 2 * T - 0.04, h), (x, (d["y0"] + d["y1"]) / 2, h / 2), M_WALL))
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


def build_sport():
    d = HALLS["sport"]
    fl = floor("sport")
    hole = lathe("well_cut", [(0, -1), (WELL, -1), (WELL, 1), (0, 1)], M_WALL, segs=64, smooth=False)
    boolean(fl, hole)
    lathe("well_kerb", [(WELL, -0.4), (WELL, 0.45), (WELL + 0.35, 0.45), (WELL + 0.35, 0)], M_INLAY, segs=96,
          smooth=False)
    lathe("well_rail", [(WELL + 0.15, 0.45), (WELL + 0.15, 0.95), (WELL + 0.2, 0.95), (WELL + 0.2, 0.45)],
          M_BRONZE, segs=96, smooth=False)
    walls = side_walls("sport", d["h"])
    box("sport_back", (d["w"] + 2 * T, T, d["h"]), (0, d["y0"] - T / 2, d["h"] / 2), M_WALL)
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
    for side, yy in ((1, d["y0"] + 1.5 + 1.5 * step), (-1, d["y0"] + 1.5 + 4.5 * step), (1, d["y0"] + 1.5 + 3 * step),
                     (-1, d["y0"] + 1.5 + 0.5 * step)):
        brazier((side * (d["w"] / 2 - 2.1), yy, 0), 0.8, ORANGE, 200)
        FIRE_COLOURS.append(ORANGE)
    top = plinth((-3.0, d["y1"] - 2.2, 0), 1.0, 0.7)
    import_model("discobolus", 2.2, (-3.0, d["y1"] - 2.2, top), 160)
    top = plinth((3.0, d["y1"] - 2.2, 0), 1.0, 0.7)
    import_model("discobolus", 2.2, (3.0, d["y1"] - 2.2, top), -160)
    cz = d["h"]
    box("sport_ceiling", (d["w"] + 2 * T, d["y1"] - d["y0"] + 2 * T - 0.04, 0.6), (0, (d["y0"] + d["y1"]) / 2, cz + 0.3),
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


TIERS = 6
TIER_R0, TIER_D, TIER_H = 3.4, 0.75, 0.42   # innermost radius, depth and rise of a step
AISLE = DOOR_W / 2                         # half-width of the way out through the steps
BOOK_TILT = math.radians(35)
PAGE_W, PAGE_H = 0.7, 1.0
# the thickness of the leaves under the open spread, seen along their edges
PAGE_BLOCK = 0.022
M_PAGE = flat("page", (0.8, 0.72, 0.56), rough=0.85)
M_LEATHER = flat("leather", (0.16, 0.05, 0.03), rough=0.55)
M_LECTERN = flat("lectern_marble", (0.6, 0.56, 0.5), rough=0.3)
M_WAX = flat("wax", (0.42, 0.34, 0.22), rough=0.6)


def quad(bm, pts, want):
    """A face through four points, turned to face `want`."""
    f = bm.faces.new([bm.verts.new(p) for p in pts])
    f.normal_update()
    if f.normal.dot(Vector(want)) < 0:
        f.normal_flip()
    return f


def tier(k, ys, yc):
    """One step of the horseshoe: straight along both sides from the entry, round the far end,
    parted in the middle at the back for the aisle."""
    a, b = TIER_R0 + k * TIER_D, TIER_R0 + (k + 1) * TIER_D
    if k == TIERS - 1:
        b += 0.6   # the top step runs into the walls
    z0, z1 = k * TIER_H, (k + 1) * TIER_H
    bm = bmesh.new()
    n_arc = 28

    def ring(r):
        """The step's edge at radius r, from the entry round to the aisle, on one side (left)."""
        pts = [(-r, ys), (-r, yc)]
        edge = math.acos(-AISLE / r)
        for j in range(1, n_arc + 1):
            t = math.pi + (edge - math.pi) * j / n_arc
            pts.append((r * math.cos(t), yc + r * math.sin(t)))
        return pts

    for side in (-1, 1):
        inner, outer = ring(a), ring(b)
        if side == 1:
            inner = [(-x, y) for x, y in inner]
            outer = [(-x, y) for x, y in outer]
        for j in range(len(inner) - 1):
            p0, p1, q0, q1 = inner[j], inner[j + 1], outer[j], outer[j + 1]
            quad(bm, [(*p0, z1), (*p1, z1), (*q1, z1), (*q0, z1)], (0, 0, 1))
            mid = ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2)
            to_c = (-mid[0], yc - mid[1] if mid[1] > yc else 0, 0)
            quad(bm, [(*p0, z0), (*p1, z0), (*p1, z1), (*p0, z1)], to_c)
        # the end at the entry, and the cut side along the aisle
        quad(bm, [(*inner[0], 0), (*outer[0], 0), (*outer[0], z1), (*inner[0], z1)], (0, -1, 0))
        quad(bm, [(*inner[-1], 0), (*outer[-1], 0), (*outer[-1], z1), (*inner[-1], z1)], (-side, 0, 0))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    return mesh_obj("tier", bm, M_COLUMN)


def arc_wall(name, cy, r_in, r_out, h, mat):
    """A half-round wall (the far half of a circle about (0, cy)), as a closed solid."""
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in ((r_in, 0, 0), (r_out, 0, 0), (r_out, 0, h), (r_in, 0, h))]
    f = bm.faces.new(vs)
    bmesh.ops.spin(bm, geom=[f] + vs + list(f.edges), cent=(0, 0, 0), axis=(0, 0, 1), angle=math.pi, steps=64,
                   use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = mesh_obj(name, bm, mat)
    ob.location = (0, cy, 0)
    return ob


def lectern(x, y, yaw):
    """A marble lectern with a great open book on it, turned to the reader (who stands at yaw's -Y)."""
    rot = Matrix.Rotation(yaw, 4, "Z")
    at = Matrix.Translation((x, y, 0)) @ rot
    parts = []
    # a turned marble stand: stepped base, an urn-shaped belly, a ringed neck and a wide cap under the desk
    parts.append(lathe("lectern", [(0, 0), (0.42, 0), (0.42, 0.05), (0.4, 0.06), (0.4, 0.09), (0.36, 0.1),
                                   (0.37, 0.13), (0.35, 0.16), (0.3, 0.17), (0.27, 0.19), (0.27, 0.22), (0.23, 0.24),
                                   (0.19, 0.3), (0.2, 0.42), (0.23, 0.52), (0.22, 0.6), (0.17, 0.68), (0.13, 0.74),
                                   (0.12, 0.84), (0.15, 0.86), (0.15, 0.88), (0.12, 0.9), (0.12, 0.93), (0.18, 0.96),
                                   (0.26, 0.99), (0.28, 1.01), (0.28, 1.04), (0.0, 1.04)], M_LECTERN, segs=64))
    for z, rad in ((0.1, 0.375), (0.215, 0.285), (0.87, 0.16)):
        parts.append(lathe("book_gold", [(rad - 0.012, z - 0.012), (rad + 0.004, z - 0.008), (rad + 0.008, z),
                                         (rad + 0.004, z + 0.008), (rad - 0.012, z + 0.012)], M_GOLD, segs=64))
    desk_c = Vector((0, 0.05, 1.2))
    tilt = Matrix.Translation(desk_c) @ Matrix.Rotation(BOOK_TILT, 4, "X")
    def part(name, size, loc, mat, bevel=0.0):
        ob = box(name, size, (0, 0, 0), mat, bevel=bevel)
        ob.matrix_world = tilt @ Matrix.Translation(loc)
        parts.append(ob)

    # a dark wooden desk framed by a raised moulding, a rest along its foot for the book to lean on
    DW, DH = 1.82, 1.3
    part("desk", (DW, DH, 0.07), (0, 0, -0.045), M_WOOD, bevel=0.014)
    part("desk", (DW - 0.06, DH - 0.06, 0.03), (0, 0, -0.095), M_WOOD, bevel=0.01)
    for sx in (-1, 1):
        part("desk", (0.05, DH - 0.02, 0.035), (sx * (DW / 2 - 0.035), 0, 0.005), M_WOOD, bevel=0.012)
    part("desk", (DW - 0.02, 0.05, 0.035), (0, DH / 2 - 0.035, 0.005), M_WOOD, bevel=0.012)
    part("desk", (DW - 0.02, 0.07, 0.075), (0, -DH / 2 + 0.045, 0.025), M_WOOD, bevel=0.016)
    for sx in (-1, 1):
        for sy in (-1, 1):
            part("book_gold", (0.05, 0.05, 0.012), (sx * (DW / 2 - 0.035), sy * (DH / 2 - 0.04), 0.027), M_GOLD,
                 bevel=0.004)
    # a carved block seats the desk on the cap of the stand
    bm = bmesh.new()
    for yl in (-0.2, 0.34):
        for xx in (-0.22, 0.22):
            top = tilt @ Vector((xx, yl, -0.1))
            bm.verts.new(top)
            bm.verts.new((xx, top.y, 1.02))
    bmesh.ops.convex_hull(bm, input=bm.verts)
    seat = mesh_obj("desk", bm, M_WOOD)
    md = seat.modifiers.new("bevel", "BEVEL")
    md.width, md.segments, md.limit_method = 0.02, 3, "ANGLE"
    parts.append(seat)
    # boards in leather, overhanging the pages, the spine rounded under the fold
    cw = PAGE_W + 0.06
    for side in (-1, 1):
        part("book_cover", (cw, PAGE_H + 0.1, 0.03), (side * (cw / 2 + 0.03), 0, 0.012), M_LEATHER, bevel=0.008)
    spine = lathe("book_cover", [(0.0, -(PAGE_H + 0.1) / 2), (0.05, -(PAGE_H + 0.1) / 2),
                                 (0.05, (PAGE_H + 0.1) / 2), (0.0, (PAGE_H + 0.1) / 2)], M_LEATHER, segs=16)
    spine.matrix_world = tilt @ Matrix.Translation((0, 0, -0.02)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    parts.append(spine)
    for sx in (-1, 1):
        for sy in (-1, 1):
            ob = box("book_gold", (0.1, 0.1, 0.038), (0, 0, 0), M_GOLD, bevel=0.006)
            ob.matrix_world = tilt @ Matrix.Translation((sx * (cw + 0.03 - 0.045), sy * ((PAGE_H + 0.1) / 2 - 0.045), 0.012))
            parts.append(ob)
    for side in (-1, 1):
        bm = bmesh.new()
        n = 10
        top, bot = [], []
        for i in range(n + 1):
            u = i / n
            xx = side * (0.02 + u * PAGE_W)
            zz = 0.03 + PAGE_BLOCK + 0.035 * math.sin(math.pi * (0.15 + 0.85 * u)) * (1 - u * 0.6)
            top.append((xx, zz))
            bot.append((xx, 0.03))
        for i in range(n):
            quad(bm, [(top[i][0], -PAGE_H / 2, top[i][1]), (top[i + 1][0], -PAGE_H / 2, top[i + 1][1]),
                      (top[i + 1][0], PAGE_H / 2, top[i + 1][1]), (top[i][0], PAGE_H / 2, top[i][1])], (0, 0, 1))
            for yy, want in ((-PAGE_H / 2, (0, -1, 0)), (PAGE_H / 2, (0, 1, 0))):
                quad(bm, [(top[i][0], yy, bot[i][1]), (top[i + 1][0], yy, bot[i + 1][1]),
                          (top[i + 1][0], yy, top[i + 1][1]), (top[i][0], yy, top[i][1])], want)
        quad(bm, [(top[n][0], -PAGE_H / 2, 0.03), (top[n][0], PAGE_H / 2, 0.03),
                  (top[n][0], PAGE_H / 2, top[n][1]), (top[n][0], -PAGE_H / 2, top[n][1])], (side, 0, 0))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        parts.append(mesh_obj("page", bm, M_PAGE, smooth=True))
        parts[-1].matrix_world = tilt
    for ob in parts:
        ob.matrix_world = at @ ob.matrix_world
    cx, cy, _ = at @ Vector((-1.05, -0.2, 0))
    lathe("brazier_candle", [(0, 0), (0.16, 0), (0.16, 0.03), (0.05, 0.08), (0.025, 0.12), (0.025, 1.3),
                             (0.09, 1.34), (0.0, 1.36)], M_BRONZE, segs=24, loc=(cx, cy, 0))
    lathe("candle", [(0, 1.36), (0.04, 1.36), (0.04, 1.58), (0, 1.58)], M_WAX, segs=16, loc=(cx, cy, 0))
    lamp = bpy.data.lights.new("candle", "POINT")
    lamp.color = CANDLE
    lamp.energy = 9
    lamp.shadow_soft_size = 0.03
    lo = link(bpy.data.objects.new("candle", lamp))
    lo.location = (cx, cy, 1.66)
    FLAMES.append(lo)
    # where the site lays the photo (left page) and the text (right page)
    page = at @ tilt
    return {
        "centre": page @ Vector((0, 0, 0.075 + PAGE_BLOCK)),
        "right": (page.to_3x3() @ Vector((1, 0, 0))).normalized(),
        "up": (page.to_3x3() @ Vector((0, 1, 0))).normalized(),
        "normal": (page.to_3x3() @ Vector((0, 0, 1))).normalized(),
        "reader": (rot.to_3x3() @ Vector((0, -1, 0))).normalized(),
    }


def build_school():
    d = HALLS["school"]
    yc = d["y0"] + 6.5                 # the centre of the orchestra
    ys = d["y0"] + 1.2                 # where the steps begin, just in from the door
    floor("school", M_INLAY)
    for r0, r1 in ((2.15, 2.6), (0.0, 0.55)):
        lathe("school_disc", [(r1, 0.004), (r0, 0.004)], M_PORPHYRY, segs=96, smooth=False, loc=(0, yc, 0))
    for r0 in (2.6, 2.05, 0.55):
        lathe("school_ring", [(r0 + 0.07, 0.0045), (r0, 0.0045)], M_GOLD, segs=96, smooth=False, loc=(0, yc, 0))
    walls = side_walls("school", d["h"])
    for k in range(TIERS):
        tier(k, ys, yc)
    top = TIERS * TIER_H
    back = arc_wall("school_exedra", yc, d["w"] / 2, d["w"] / 2 + T, d["h"], M_WALL)
    cut_arch(back, yc + d["w"] / 2 + T / 2)
    for side in (-1, 1):
        box("passage", (T, d["y1"] - yc - d["w"] / 2 - T, DOOR_H + 0.6),
            (side * (DOOR_W / 2 + T / 2), (yc + d["w"] / 2 + T + d["y1"]) / 2, (DOOR_H + 0.6) / 2), M_WALL)
        box("aisle_wall", (0.2, yc + d["w"] / 2 - (yc + TIER_R0), top + 0.25),
            (side * (AISLE + 0.07), (yc + TIER_R0 + yc + d["w"] / 2) / 2, (top + 0.25) / 2), M_INLAY)
    box("passage_top", (DOOR_W + 2 * T, d["y1"] - yc - d["w"] / 2 - T, 0.6),
        (0, (yc + d["w"] / 2 + T + d["y1"]) / 2, DOOR_H + 0.3), M_WALL)
    for k in range(9):
        t = math.pi * (0.06 + 0.88 * k / 8)
        r = d["w"] / 2 - 0.55
        if abs(r * math.cos(t)) < AISLE + 0.6:
            continue
        import_model("column", d["h"] - top - 0.6, (r * math.cos(t), yc + r * math.sin(t), top), mat=M_COLUMN)
    for side in (-1, 1):
        for yy in (ys + 1.2, (ys + yc) / 2 + 0.6):
            import_model("column", d["h"] - top - 0.6, (side * (d["w"] / 2 - 0.55), yy, top), mat=M_COLUMN)
    ceil = box("school_ceiling", (d["w"] + 2 * T, d["y1"] - d["y0"] + 2 * T - 0.04, 0.6),
               (0, (d["y0"] + d["y1"]) / 2, d["h"] + 0.3), M_PLASTER)
    hole = lathe("oculus_cut", [(0, -1), (1.9, -1), (1.9, 1), (0, 1)], M_WALL, segs=64, smooth=False)
    hole.location = (0, yc, d["h"])
    boolean(ceil, hole)
    lathe("school_oculus", [(1.9, d["h"] - 0.05), (2.25, d["h"] - 0.05), (2.25, d["h"] + 1.6), (1.9, d["h"] + 1.6)],
          M_COLUMN, segs=64, smooth=False, loc=(0, yc, 0))
    for k in range(-3, 4):
        if k:
            box("beam", (d["w"], 0.35, 0.5), (0, yc + k * 2.2, d["h"] - 0.25), M_COLUMN)
    for xx in (-5.2, -2.6, 2.6, 5.2):
        box("beam", (0.35, d["y1"] - d["y0"], 0.5), (xx, (d["y0"] + d["y1"]) / 2, d["h"] - 0.25), M_COLUMN)
    cornice("school", d["h"] - 0.5)
    moon = bpy.data.lights.new("school_moon", "SPOT")
    moon.color = (0.72, 0.8, 1.0)
    moon.energy = 6000
    moon.spot_size = math.radians(26)
    moon.spot_blend = 0.4
    moon.shadow_soft_size = 0.4
    mo = link(bpy.data.objects.new("school_moon", moon))
    mo.location = (0.6, yc + 1.0, d["h"] + 8)
    mo.rotation_euler = Vector((-0.6, -1.0, -8)).to_track_quat("-Z", "Y").to_euler()
    for x, y, yaw in ((-1.9, yc - 1.4, math.radians(25)), (1.9, yc + 0.6, math.radians(-25))):
        CHAPTERS.append(("school", "book", lectern(x, y, yaw)))
    for p in ((-2.5, ys + 1.0), (2.5, ys + 1.0), (-2.0, yc + 2.3), (2.0, yc + 2.3)):
        brazier((*p, 0), 0.8, ORANGE, 190)
        FIRE_COLOURS.append(ORANGE)
    r = d["w"] / 2 - 1.2
    for t, model, height, yaw in ((math.pi * 0.72, "aristotle", 1.0, 0), (math.pi * 0.28, "thalia", 1.5, 0)):
        x, y = r * math.cos(t), yc + r * math.sin(t)
        # the bust looks back at you as you come in; the muse at the orchestra
        tx, ty = (0, d["y0"] + 1.0) if model == "aristotle" else (0, yc)
        face = math.degrees(math.atan2(ty - y, tx - x)) - 90
        if model == "aristotle":
            face += 180   # the bust's scan looks down its -Y
        top_p = plinth((x, y, top), 0.7, 1.1 if model == "aristotle" else 0.5)
        import_model(model, height, (x, y, top_p), face)
    skirting("school")
    return walls


def build_code():
    d = HALLS["code"]
    floor("code")
    walls = side_walls("code", d["h"])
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
    niches = [(side, yy) for h, side, yy in CHAPTERS if h == "code"]
    for side in (-1, 1):
        for k in range(5):
            yy = d["y0"] + 0.8 + k * 3.6
            if any(s == side and abs(yy - ny) < NICHE_W / 2 + 0.5 for s, ny in niches):
                continue
            box("pilaster", (0.22, 0.5, d["h"] - 0.6), (side * (d["w"] / 2 - 0.11), yy, (d["h"] - 0.6) / 2), M_COLUMN)
    box("code_ceiling", (d["w"] + 2 * T, d["y1"] - d["y0"] + 2 * T - 0.04, 0.6), (0, (d["y0"] + d["y1"]) / 2, d["h"] + 0.3),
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


def build_business():
    c = BIZ_C
    floor_ob = lathe("business_floor", [(0, -0.4), (BIZ_R + T, -0.4), (BIZ_R + T, 0), (0, 0)], M_FLOOR, segs=96,
                     smooth=False, loc=(0, c, 0))
    floor_ob.name = "business_floor"
    for r0, r1 in ((1.7, 2.2), (0.0, 0.7)):
        lathe("biz_disc", [(r1, 0.004), (r0, 0.004)], M_PORPHYRY, segs=96, smooth=False, loc=(0, c, 0))
    for r0 in (2.2, 1.6, 0.7):
        lathe("biz_ring", [(r0 + 0.08, 0.0045), (r0, 0.0045)], M_GOLD, segs=96, smooth=False, loc=(0, c, 0))
    prof = [(BIZ_R + T, 0), (BIZ_R - 0.12, 0), (BIZ_R - 0.12, 0.35), (BIZ_R, 0.45), (BIZ_R, BIZ_H),
            (BIZ_R + T, BIZ_H)]
    drum = lathe("business_drum", prof + [prof[0]], M_WALL, segs=128, smooth=False, loc=(0, c, 0))
    cut_arch(drum, c - BIZ_R - T / 2, w=DOOR_W + 0.04, h=DOOR_H + 0.02)
    big = prism("exit_cut", arch_outline(4.4, 6.0), 6 * T)  # out into the dawn
    big.location = (0, c + BIZ_R - 2 * T, 0)
    boolean(drum, big)
    x_face = BIZ_R   # the chapter niche on the right, square to the centre
    cut_niche(drum, 1, x_face, c)
    brazier((x_face - 1.5, c - 1.7, 0), 0.8, GOLD, 220)
    FIRE_COLOURS.append(GOLD)
    CHAPTERS.append(("business", 1, c))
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
        "school": ((0, sc["y0"] + 0.3, 1.8), (0, sc["y1"], 2.6), 18),
        "book": ((-1.9 + 0.42 * 1.6, sc["y0"] + 5.1 - 0.9 * 1.6, 2.1), (-1.9, sc["y0"] + 5.1, 1.2), 30),
        "steps": ((0, sc["y0"] + 9.0, 1.7), (0, sc["y0"] - 2, 3.5), 16),
        "code": ((0, co["y0"] + 0.6, 1.7), (0, co["y1"], 4.5), 18),
        "business": ((0, b["y0"] + 0.8, 1.7), (0, EXIT_Y, 2.6), 20),
        "niche": ((ch[1] * (HALLS["sport"]["w"] / 2 - 5.5), ch[2], 2.4), (ch[1] * 5.0, ch[2], 2.4), 30),
    }
    names = list(SHOTS) if SHOT == "all" else SHOT.split(",")
    for name in names:
        pos, look, lens = SHOTS[name]
        render(os.path.join(HERE, f"render_{name}.png"), pos, look, lens, SAMPLES,
               blend=os.path.join(HERE, "halls.blend"), res=(1280, 720))
        print("done", name)
