# 小小送貨日：Vega（觀星的幽靈）一鍵建模＋綁骨＋動作腳本（v3 精緻版做法）
# 用法：Blender → File → New → Scripting → New → 貼上 → Run Script
# 建議 Blender 4.x（3.6 也可以）

import bpy
import bmesh
import math
import os
from mathutils import Matrix, Vector

# ===== 可以調整的參數 =====
P = {
    "name": "char_vega",          # 物件名稱，也是匯出的檔名
    "body_color": "#DCD6F2",      # 身體顏色（淡紫色）
    "cap_color": "#3E4A6B",       # 睡帽顏色（夜空藍）
    "cap_dots": "#F7E08F",        # 睡帽上小星星的顏色
    "cuff_color": "#F3E6D0",      # 帽緣顏色（奶油色）
    "star_color": "#FFD27A",      # 帽尖發光星星的顏色
    "star_glow": 3.0,             # 星星發光強度；0 = 不發光
    "scope_color": "#C9A45C",     # 望遠鏡顏色（黃銅）
    "head_radius": 0.63,          # 頭（圓頂）的半徑，公尺（Vega 頭比較大）
    "head_squash": 0.95,          # 頭頂扁度；1 = 正圓
    "head_z": 1.10,               # 頭中心的高度（身體比較矮）
    "belly": 0.02,                # 肚子鼓起的程度
    "hem_radius": 0.74,           # 裙擺最寬處的半徑
    "hem_flare": 0.035,           # 裙擺尖端往外翹的程度
    "lobes": 8,                   # 裙擺波浪數
    "lobe_depth": 0.12,           # 波浪的深度
    "lobe_variation": 0.16,       # 每片裙擺大小的差異
    "hem_thickness": 0.08,        # 裙擺邊緣厚度
    "arm_radius": 0.11,           # 手臂粗細
    "hand_radius": 0.16,          # 手掌大小
    "shoulder_x": 0.50,           # 肩膀左右位置
    "shoulder_z": 0.88,           # 肩膀高度
    "hand_x": 0.46,               # 手掌左右位置
    "hand_forward": 0.74,         # 手掌往前的距離
    "hand_z": 0.66,               # 手掌高度
    "thumb": True,                # 手上要不要有小拇指
    "cap_fit": 0.47,              # 睡帽戴在頭上的位置（帽緣半徑，越大戴越低）
    "cap_height": 0.42,           # 睡帽往上長的高度
    "cap_droop": 0.42,            # 帽尖往旁邊垂的距離
    "telescope": True,            # 右手要不要拿望遠鏡
    "segments": 48,               # 身體一圈的面數
    "subdiv": 1,                  # 細分次數；0 = 最省面，2 = 最平滑但很重
    "clay_bumps": 0.005,          # 黏土表面凹凸；0 = 完全光滑
    "baked_shading": 0.30,        # 烘焙陰影強度；0 = 不要
    "fps": 24,                    # 動畫每秒格數
    "export": True,               # 是否自動匯出 GLB
}
# =========================

NAME = P["name"]
RIG = NAME + "_rig"
TAG = "ghost_rig"


# ---------- 小工具 ----------
def lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def color(hex_str):
    h = hex_str.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return (lin(r), lin(g), lin(b), 1.0)


def smoothstep(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def sp(x, e):
    return math.copysign(abs(x) ** e, x)


def make_material(name, hex_str, rough):
    """材質直接讀取頂點顏色（顏色＋烘焙陰影都在裡面），Three.js 也看得到。"""
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    for n in [n for n in nodes if n.bl_idname == "ShaderNodeVertexColor"]:
        nodes.remove(n)
    bsdf = nodes.get("Principled BSDF")
    vc = nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    vc.location = (-300, 300)
    if bsdf:
        links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = 0.0
    m.diffuse_color = color(hex_str)
    m.roughness = rough
    return m


def make_glow_material(name, hex_str, strength):
    """會發光的材質（帽尖星星），匯出 GLB 後 Three.js 也會發光。"""
    m = make_material(name, hex_str, 0.5)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf and strength > 0:
        for key_name in ("Emission Color", "Emission"):
            if key_name in bsdf.inputs:
                bsdf.inputs[key_name].default_value = color(hex_str)
                break
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = strength
    return m


def remove_object(n):
    ob = bpy.data.objects.get(n)
    if not ob:
        return
    data = ob.data
    bpy.data.objects.remove(ob, do_unlink=True)
    if data is None or data.users:
        return
    if isinstance(data, bpy.types.Mesh):
        bpy.data.meshes.remove(data)
    elif isinstance(data, bpy.types.Armature):
        bpy.data.armatures.remove(data)


# ---------- 輪廓 ----------
def hem_z(th):
    """裙擺下緣：每片大小略有不同，0 在最低點。"""
    d = P["lobe_depth"] * (1 + P["lobe_variation"] * math.sin(th * 3 + 1.3))
    return d * (1 - math.cos(P["lobes"] * th)) / 2


def body_radius_at(z):
    """身體外輪廓（不含裙擺翹起），給圍巾、手臂定位用。"""
    R, zc = P["head_radius"], P["head_z"]
    if z >= zc:
        hd = R * P["head_squash"]
        u = min(1.0, (z - zc) / hd)
        return R * math.sqrt(max(0.0, 1 - u * u))
    t = max(0.0, min(1.0, (zc - z) / zc))
    return R + (P["hem_radius"] - R) * t ** 1.8 + P["belly"] * math.sin(math.pi * t)


def profile(th):
    """某個角度上，從頭頂往下、繞過裙擺邊緣、再往內收到底部的輪廓點 (r, z)。"""
    R, zc, Rh, tk = P["head_radius"], P["head_z"], P["hem_radius"], P["hem_thickness"]
    hd = R * P["head_squash"]
    zb = hem_z(th)
    tip = 1 - min(1.0, zb / (P["lobe_depth"] * 0.9))      # 1 = 裙擺尖端
    pts = []
    n_dome, n_body, n_in = 10, 16, 5
    for i in range(n_dome, 0, -1):
        phi = (i / n_dome) * math.pi / 2 * 0.94
        pts.append((R * math.cos(phi), zc + hd * math.sin(phi)))
    for i in range(n_body + 1):
        t = i / n_body
        z = zc - (zc - zb) * t
        r = R + (Rh - R) * t ** 1.8 + P["belly"] * math.sin(math.pi * t) + P["hem_flare"] * tip * t ** 8
        pts.append((r, z))
    r_end = pts[-1][0]
    pts.append((r_end - tk * 0.45, zb - tk * 0.12))
    pts.append((r_end - tk * 0.95, zb + tk * 0.3))
    z0, ztop = zb + tk * 0.3, 0.42
    for k in range(1, n_in + 1):
        s = k / (n_in + 1)
        pts.append(((r_end - tk * 0.95) * (1 - s), z0 + (ztop - z0) * math.sin(s * math.pi / 2)))
    return pts


# ---------- 網格工具 ----------
def add_tube(bm, rings, start=None, end=None, closed=False):
    V = [[bm.verts.new(p) for p in ring] for ring in rings]
    n = len(V[0])
    last = len(V) if closed else len(V) - 1
    for k in range(last):
        a, b = V[k], V[(k + 1) % len(V)]
        for j in range(n):
            bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    if start is not None:
        c = bm.verts.new(start)
        for j in range(n):
            bm.faces.new((c, V[0][(j + 1) % n], V[0][j]))
    if end is not None:
        c = bm.verts.new(end)
        for j in range(n):
            bm.faces.new((c, V[-1][j], V[-1][(j + 1) % n]))


def add_sphere(bm, r, loc, scale=(1, 1, 1), segs=16, rings=8):
    m = Matrix.Translation(Vector(loc)) @ Matrix.Diagonal((*scale, 1.0))
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=r, matrix=m)


def bm_to_object(bm, name, coll):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.00005)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    return ob


def bake_modifiers(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    ob.modifiers.clear()
    old = ob.data
    ob.data = me
    if old.users == 0:
        bpy.data.meshes.remove(old)
    return me


def refine(ob, bumps):
    """細分讓表面圓滑，再加一層很淡的凹凸做出手捏黏土的感覺。"""
    if P["subdiv"] > 0:
        sd = ob.modifiers.new("Subdiv", "SUBSURF")
        sd.levels = sd.render_levels = P["subdiv"]
    if bumps > 0:
        tex = bpy.data.textures.get("ghost_clay") or bpy.data.textures.new("ghost_clay", "CLOUDS")
        tex.noise_scale = 0.22
        tex.noise_depth = 2
        dp = ob.modifiers.new("Clay", "DISPLACE")
        dp.texture = tex
        dp.strength = bumps
        dp.mid_level = 0.5
    for p in ob.data.polygons:
        p.use_smooth = True
    return bake_modifiers(ob)


def tri_count(me):
    return sum(len(p.vertices) - 2 for p in me.polygons)


# ---------- 造型 ----------
def build_body(bm):
    seg = P["segments"]
    profs = [profile(2 * math.pi * j / seg) for j in range(seg)]
    rows = len(profs[0])
    rings = []
    for k in range(rows):
        ring = []
        for j in range(seg):
            th = 2 * math.pi * j / seg
            r, z = profs[j][k]
            ring.append(Vector((r * math.cos(th), r * math.sin(th), z)))
        rings.append(ring)
    top = Vector((0, 0, P["head_z"] + P["head_radius"] * P["head_squash"]))
    add_tube(bm, rings, start=top, end=Vector((0, 0, 0.44)))


def arm_path(sx):
    # Blender 的正面是 -Y（匯出 GLB 後是遊戲裡的 +Z）；雙手在胸前，右手拿望遠鏡
    S = Vector((sx * P["shoulder_x"], -0.08, P["shoulder_z"]))
    H = Vector((sx * P["hand_x"], -P["hand_forward"], P["hand_z"]))
    C = (S + H) / 2 + Vector((sx * 0.08, 0, 0.03))
    return S, C, H


def bez(S, C, H, t):
    return S * (1 - t) ** 2 + C * (2 * (1 - t) * t) + H * (t * t)


def bez_d(S, C, H, t):
    return (C - S) * (2 * (1 - t)) + (H - C) * (2 * t)


def frame(T):
    T = T.normalized()
    N = T.cross(Vector((0, 0, 1)))
    if N.length < 1e-4:
        N = Vector((1, 0, 0))
    N.normalize()
    B = N.cross(T).normalized()
    return T, N, B


def ring_at(c, N, B, r, flat, sides=16):
    return [c + N * (r * math.cos(2 * math.pi * a / sides)) + B * (r * flat * math.sin(2 * math.pi * a / sides))
            for a in range(sides)]


def build_arm(bm, sx):
    S, C, H = arm_path(sx)
    ar, hr = P["arm_radius"], P["hand_radius"]
    rings = []
    n = 12
    for i in range(n + 1):
        t = i / n
        T, N, B = frame(bez_d(S, C, H, t))
        h = smoothstep(0.55, 1.0, t)
        r = ar * (1 - 0.12 * t) * (1 - h) + hr * h
        rings.append(ring_at(bez(S, C, H, t), N, B, r, 1 - 0.16 * h))
    T, N, B = frame(bez_d(S, C, H, 1))
    for c in range(1, 5):
        al = c / 5 * math.pi / 2
        rings.append(ring_at(H + T * (hr * 0.95 * math.sin(al)), N, B, hr * math.cos(al), 0.84))
    T0, _, _ = frame(bez_d(S, C, H, 0))
    add_tube(bm, rings, start=S - T0 * 0.04, end=H + T * hr * 0.95)
    if P["thumb"]:
        inward = Vector((-sx, 0, 0))
        add_sphere(bm, 1.0, H + inward * hr * 0.78 + Vector((0, 0, hr * 0.3)) - T * 0.01,
                   scale=(0.065, 0.075, 0.1), segs=14, rings=8)


def lathe(bm, prof, mat, segs=48):
    """把 (r, z) 輪廓轉一圈做成封閉的旋轉體，mat 決定位置與傾斜。"""
    rings = []
    for r, z in prof[1:-1]:
        rings.append([mat @ Vector((r * math.cos(2 * math.pi * j / segs), r * math.sin(2 * math.pi * j / segs), z))
                      for j in range(segs)])
    add_tube(bm, rings, start=mat @ Vector((0, 0, prof[0][1])), end=mat @ Vector((0, 0, prof[-1][1])))


def seat_z(radius):
    """找出頭頂半徑剛好等於 radius 的高度，讓帽子「戴」在頭上。"""
    z = P["head_z"] + P["head_radius"] * P["head_squash"]
    while z > P["head_z"] and body_radius_at(z) < radius:
        z -= 0.002
    return z


def cap_curve():
    """睡帽的中心線：從頭頂往上，再彎向右邊垂下來（三次貝茲曲線）。"""
    z0 = seat_z(P["cap_fit"])
    h, d = P["cap_height"], P["cap_droop"]
    p0 = Vector((0, 0.03, z0))
    p1 = Vector((0, 0.03, z0 + h * 0.85))
    p2 = Vector((d * 0.55, 0.05, z0 + h * 1.25))
    p3 = Vector((d, 0.08, z0 + h * 0.8))

    def at(t):
        u = 1 - t
        return p0 * u ** 3 + p1 * (3 * u * u * t) + p2 * (3 * u * t * t) + p3 * t ** 3

    def tangent(t):
        u = 1 - t
        return (p1 - p0) * (3 * u * u) + (p2 - p1) * (6 * u * t) + (p3 - p2) * (3 * t * t)
    return at, tangent, z0


def build_cap(bm):
    at, tangent, z0 = cap_curve()
    Y = Vector((0, 1, 0))
    rings = []
    n, sides = 22, 24
    for i in range(n + 1):
        t = i / n
        T = tangent(t).normalized()
        N = T.cross(Y).normalized()
        B = T.cross(N).normalized()
        r = (P["cap_fit"] + 0.02) * (1 - t) ** 0.85 + 0.03
        c = at(t)
        rings.append([c + N * (r * math.cos(2 * math.pi * j / sides)) + B * (r * math.sin(2 * math.pi * j / sides))
                      for j in range(sides)])
    add_tube(bm, rings, start=at(0) + Vector((0, 0, 0.03)), end=at(1) + tangent(1).normalized() * 0.02)


def build_cuff(bm):
    z0 = seat_z(P["cap_fit"])
    rings = []
    for i in range(56):
        a = 2 * math.pi * i / 56
        ring = []
        for j in range(10):
            b = 2 * math.pi * j / 10
            r = P["cap_fit"] + 0.035 + 0.045 * math.cos(b) + 0.006 * math.cos(16 * a) * max(0, math.cos(b))
            ring.append(Vector((r * math.cos(a), 0.03 + r * math.sin(a), z0 + 0.015 + 0.05 * math.sin(b))))
        rings.append(ring)
    add_tube(bm, rings, closed=True)


def build_star(bm):
    """帽尖的五角星：有厚度的星形，細分後會變得圓圓胖胖。"""
    at, tangent, _ = cap_curve()
    c = at(1) + tangent(1).normalized() * 0.08
    outer, inner, th = 0.11, 0.05, 0.045
    front, back = [], []
    for k in range(10):
        a = math.pi / 2 + k * math.pi / 5
        r = outer if k % 2 == 0 else inner
        x, z = r * math.cos(a), r * math.sin(a)
        front.append(bm.verts.new(c + Vector((x, -th, z))))
        back.append(bm.verts.new(c + Vector((x, th, z))))
    cf, cb = bm.verts.new(c + Vector((0, -th * 1.6, 0))), bm.verts.new(c + Vector((0, th * 1.6, 0)))
    for k in range(10):
        j = (k + 1) % 10
        bm.faces.new((cf, front[j], front[k]))
        bm.faces.new((cb, back[k], back[j]))
        bm.faces.new((front[k], front[j], back[j], back[k]))


def scope_axis():
    S, C, H = arm_path(-1)
    D = (bez_d(S, C, H, 1).normalized() + Vector((0, 0, 0.9))).normalized()
    return H + D * 0.02, D


def build_telescope(bm):
    """右手拿的黃銅小望遠鏡：三節，越前面越粗。"""
    base, D = scope_axis()
    T, N, B = frame(D)
    secs = [(-0.10, 0.035), (0.05, 0.045), (0.06, 0.045), (0.2, 0.052), (0.21, 0.058), (0.36, 0.062), (0.37, 0.07), (0.42, 0.07)]
    rings = [ring_at(base + D * d, N, B, r, 1.0, 16) for d, r in secs]
    add_tube(bm, rings, start=base + D * -0.11, end=base + D * 0.42)


# ---------- 骨架 ----------
def build_rig(coll):
    arm_data = bpy.data.armatures.new(RIG)
    rig = bpy.data.objects.new(RIG, arm_data)
    coll.objects.link(rig)
    rig.show_in_front = True
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones
    hz, hr = P["head_z"], P["head_radius"]
    front = Vector((0, -1, 0))
    up = Vector((0, 0, 1))

    def bone(name, head, tail, parent=None, roll_to=front):
        b = eb.new(name)
        b.head, b.tail = Vector(head), Vector(tail)
        b.align_roll(roll_to)
        if parent:
            b.parent = eb[parent]
        return b

    bone("root", (0, 0, 0), (0, 0, 0.25))
    bone("body", (0, 0, 0.3), (0, 0, hz - 0.12), "root")
    bone("head", (0, 0, hz - 0.12), (0, 0, hz + hr), "body")
    bone("skirt", (0, 0, 0.55), (0, 0, 0.05), "body")
    for side, sx in (("L", 1), ("R", -1)):
        S, C, H = arm_path(sx)
        bone("arm." + side, S, H, "body", roll_to=up)
    bpy.ops.object.mode_set(mode="OBJECT")
    return rig


def dots(co):
    n = math.sin(co.x * 31 + 0.4) * math.sin(co.y * 29 + 1.1) * math.sin(co.z * 33 + 2.3)
    return 1.0 if n > 0.82 else 0.0


def apply_colors_and_weights(ob, rig, parts):
    """parts：[(種類, 起始頂點, 結束頂點)]。寫入頂點顏色（含烘焙陰影、帽上小星星）與骨頭權重。"""
    me = ob.data
    names = ["root", "body", "head", "skirt", "arm.L", "arm.R"]
    groups = {n: ob.vertex_groups.new(name=n) for n in names}
    col = me.color_attributes.get("Col") or me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    body_c = color(P["body_color"])
    cols = {"body": body_c, "arm.L": body_c, "arm.R": body_c, "cap": color(P["cap_color"]),
            "cuff": color(P["cuff_color"]), "star": color(P["star_color"]), "telescope": color(P["scope_color"])}
    dot_c = color(P["cap_dots"])
    base_pt, D = scope_axis()
    hz, k = P["head_z"], P["baked_shading"]
    for kind, a, b in parts:
        for i in range(a, b):
            v = me.vertices[i]
            co, z, nz = v.co, v.co.z, v.normal.z
            base = cols[kind]
            if kind == "cap" and dots(co):
                base = dot_c
            if kind == "telescope":
                d = (co - base_pt).dot(D)
                if abs(d - 0.055) < 0.012 or abs(d - 0.205) < 0.012 or d > 0.36:
                    base = [c * 0.6 for c in base[:3]]          # 接縫與鏡頭端較暗
            shade_k = 0 if kind == "star" else k
            light = 0.5 * (0.5 + 0.5 * nz) + 0.5 * smoothstep(0.0, 0.7, z)
            shade = 1 - shade_k + shade_k * light
            col.data[i].color = (min(1, base[0] * shade), min(1, base[1] * shade), min(1, base[2] * shade), 1.0)
            if kind in ("arm.L", "arm.R", "telescope"):
                groups["arm.R" if kind == "telescope" else kind].add([i], 1.0, "REPLACE")
                continue
            if kind in ("cap", "cuff", "star"):
                groups["head"].add([i], 1.0, "REPLACE")
                continue
            head = smoothstep(hz - 0.32, hz + 0.02, z)
            skirt = smoothstep(0.6, 0.12, z)
            body = max(0.0, 1 - head - skirt)
            for n, w in (("head", head), ("skirt", skirt), ("body", body)):
                if w > 0.001:
                    groups[n].add([i], w, "REPLACE")
    try:
        me.color_attributes.active_color = col
    except Exception:
        pass
    ob.parent = rig
    mod = ob.modifiers.new("Armature", "ARMATURE")
    mod.object = rig


# ---------- 動作 ----------
def key(pb, f, rot=None, loc=None):
    if rot is not None:
        pb.rotation_euler = rot
        pb.keyframe_insert("rotation_euler", frame=f)
    if loc is not None:
        pb.location = loc
        pb.keyframe_insert("location", frame=f)


def wave(f, length, amp, phase=0.0, cycles=1):
    return amp * math.sin(2 * math.pi * (cycles * (f - 1) / length + phase))


def make_action(rig, name, length, fill):
    old = bpy.data.actions.get(name)
    if old and old.get(TAG):
        bpy.data.actions.remove(old)
    act = bpy.data.actions.new(name)
    act[TAG] = True
    act.use_fake_user = True
    rig.animation_data.action = act
    pbs = rig.pose.bones
    for pb in pbs:
        pb.rotation_mode = "XYZ"
        pb.location = (0, 0, 0)
        pb.rotation_euler = (0, 0, 0)
    # 每組動作的頭尾都把所有骨頭記一次靜止姿勢，切換動作時才不會卡住
    for pb in pbs:
        for f in (1, length + 1):
            key(pb, f, rot=(0, 0, 0), loc=(0, 0, 0))
    fill(pbs, length)
    return act


# 說明：直立的骨頭（root、body、head）
#   location 的 Y = 往上；rotation X = 往前傾；Y = 左右轉頭；Z = 左右歪頭
# 手臂骨頭：rotation X = 舉高；Y = 左右揮動
def anim_idle(b, L):
    # Vega 慢慢飄、有點害羞地左右張望
    for f in range(1, L + 2, 4):
        key(b["root"], f, loc=(0, 0.04 + wave(f, L, 0.05), 0))
        key(b["skirt"], f, rot=(wave(f, L, 0.05, 0.25), 0, wave(f, L, 0.04)))
        key(b["head"], f, rot=(wave(f, L, 0.03, 0, 2), wave(f, L, 0.12), wave(f, L, 0.04, 0.25)))
        key(b["arm.L"], f, rot=(0.05 + wave(f, L, 0.04), 0, 0))
        key(b["arm.R"], f, rot=(0.05 + wave(f, L, 0.04, 0.2), 0, 0))


def anim_happy(b, L):
    # 輕輕往上飄、慢慢轉半圈再轉回來
    for f in range(1, L + 2, 2):
        t = (f - 1) / L
        air = math.sin(math.pi * t)
        key(b["root"], f, loc=(0, 0.35 * air, 0), rot=(0, 0.9 * math.sin(2 * math.pi * t), 0))
        up = smoothstep(1, 8, f) * (1 - smoothstep(L - 8, L + 1, f))
        key(b["arm.L"], f, rot=(1.2 * up, 0, 0))
        key(b["arm.R"], f, rot=(0.9 * up, 0, 0))
        key(b["head"], f, rot=(-0.15 * up, 0, wave(f, L, 0.08, 0, 2)))
        key(b["skirt"], f, rot=(-0.15 * air, 0, wave(f, L, 0.06, 0, 2)))


def anim_wave(b, L):
    # 害羞地用左手小小揮一下，頭往旁邊歪
    for f in range(1, L + 2, 2):
        up = smoothstep(1, 9, f) * (1 - smoothstep(L - 9, L + 1, f))
        key(b["arm.L"], f, rot=(1.3 * up, wave(f, L, 0.25, 0, 4) * up, 0))
        key(b["head"], f, rot=(0.06 * up, 0, 0.14 * up))
        key(b["body"], f, rot=(0, 0, -0.04 * up))
        key(b["root"], f, loc=(0, wave(f, L, 0.02, 0, 2), 0))
        key(b["skirt"], f, rot=(wave(f, L, 0.04, 0, 2), 0, 0))


def anim_look(b, L):
    # 看星星：舉起望遠鏡到眼前、頭往上仰、停一下再放下
    for f in range(1, L + 2, 2):
        up = smoothstep(1, 14, f) * (1 - smoothstep(L - 12, L + 1, f))
        key(b["arm.R"], f, rot=(0.95 * up, 0.25 * up, 0))
        key(b["arm.L"], f, rot=(0.6 * up, -0.15 * up, 0))
        key(b["head"], f, rot=(-0.35 * up, wave(f, L, 0.08, 0, 2) * up, 0))
        key(b["body"], f, rot=(-0.08 * up, 0, 0))
        key(b["root"], f, loc=(0, 0.05 * up, 0))
        key(b["skirt"], f, rot=(0.05 * up, 0, 0))


ACTIONS = [("Vega_Idle", 60, anim_idle), ("Vega_Happy", 40, anim_happy), ("Vega_Wave", 44, anim_wave), ("Vega_Look", 72, anim_look)]


# ---------- 主程式 ----------
def main():
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    temp = [NAME + s for s in ("_body", "_cap", "_cuff", "_star", "_telescope", "_arm.L", "_arm.R")]
    for n in [NAME, RIG] + temp:
        remove_object(n)
    coll = bpy.context.scene.collection
    scene = bpy.context.scene
    scene.render.fps = P["fps"]

    # 1. 各部位分開建，細分＋黏土凹凸
    pieces = []
    bm = bmesh.new()
    build_body(bm)
    ob = bm_to_object(bm, NAME + "_body", coll)
    refine(ob, P["clay_bumps"])
    pieces.append(("body", ob, 0))
    for side, sx in (("L", 1), ("R", -1)):
        bm = bmesh.new()
        build_arm(bm, sx)
        ob = bm_to_object(bm, NAME + "_arm." + side, coll)
        refine(ob, P["clay_bumps"] * 0.6)
        pieces.append(("arm." + side, ob, 0))
    extras = [("cap", build_cap, 1, True), ("cuff", build_cuff, 1, True), ("star", build_star, 2, True),
              ("telescope", build_telescope, 1, P["telescope"])]
    for kind, fn, mi, on in extras:
        if not on:
            continue
        bm = bmesh.new()
        fn(bm)
        ob = bm_to_object(bm, NAME + "_" + kind, coll)
        refine(ob, 0 if kind in ("star", "telescope") else P["clay_bumps"] * 0.4)
        pieces.append((kind, ob, mi))

    # 2. 合成一個物件，記下每個部位的頂點範圍
    bm = bmesh.new()
    parts = []
    for kind, ob, mi in pieces:
        v0, f0 = len(bm.verts), len(bm.faces)
        bm.from_mesh(ob.data)
        bm.faces.ensure_lookup_table()
        for f in bm.faces[f0:]:
            f.material_index = mi
            f.smooth = True
        parts.append((kind, v0, len(bm.verts)))
    me = bpy.data.meshes.new(NAME)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(make_material(NAME + "_mat_body", P["body_color"], 0.8))
    me.materials.append(make_material(NAME + "_mat_cloth", P["cap_color"], 0.95))
    me.materials.append(make_glow_material(NAME + "_mat_star", P["star_color"], P["star_glow"]))
    for n in temp:
        remove_object(n)
    ob = bpy.data.objects.new(NAME, me)
    coll.objects.link(ob)

    # 3. 骨架、權重、頂點顏色
    rig = build_rig(coll)
    apply_colors_and_weights(ob, rig, parts)

    # 4. 動作
    rig.animation_data_create()
    acts = [make_action(rig, n, L, fn) for n, L, fn in ACTIONS]
    rig.animation_data.action = acts[0]
    scene.frame_start, scene.frame_end = 1, ACTIONS[0][1]
    scene.frame_set(1)
    print(f"[vega] 完成：{tri_count(me)} 個三角面，動作：{', '.join(a.name for a in acts)}")

    # 5. 匯出 GLB（含骨架、動作、頂點顏色）
    if not P["export"]:
        return
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    ob.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    folder = os.path.dirname(bpy.data.filepath) if bpy.data.filepath else os.path.expanduser("~")
    path = os.path.join(folder, NAME + ".glb")
    common = dict(filepath=path, export_format="GLB", use_selection=True, export_apply=False,
                  export_yup=True, export_animations=True, export_skins=True)
    try:
        bpy.ops.export_scene.gltf(export_animation_mode="ACTIONS", **common)
    except TypeError:
        # Blender 3.6：用 NLA 軌道匯出每一組動作
        tracks = []
        for a in acts:
            tr = rig.animation_data.nla_tracks.new()
            tr.name = a.name
            tr.strips.new(a.name, 1, a)
            tracks.append(tr)
        rig.animation_data.action = None
        bpy.ops.export_scene.gltf(export_nla_strips=True, export_colors=True, **common)
        for tr in tracks:
            rig.animation_data.nla_tracks.remove(tr)
        rig.animation_data.action = acts[0]
    print(f"[vega] 已匯出：{path}")
    try:
        bpy.context.window_manager.popup_menu(
            lambda self, ctx: self.layout.label(text=path), title="已匯出 GLB", icon="CHECKMARK")
    except Exception:
        pass


main()
