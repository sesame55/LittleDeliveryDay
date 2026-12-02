# ---------------------------------------------------------------
#  使用方式：Blender → Scripting 分頁 → 開新文字 → 貼上整支腳本 → 按 ▶ 執行
#  每個物件會各自匯出一個 GLB，檔名和提示詞文件一樣。
#  建議先把 .blend 存在 little-delivery-day 資料夾裡，GLB 就會直接進 models/。
#  支援 Blender 3.6 ～ 4.x
# ---------------------------------------------------------------
import bpy, bmesh, math, os, random, traceback
from mathutils import Vector, Matrix, Euler, noise

OUT_DIR = ""     # 空白＝存到 .blend 旁的 models 資料夾；還沒存檔就放到 家目錄/little_delivery_models
ONLY = []        # 只想重做其中幾個就填檔名（不含 .glb），例如 ["cup_latte", "top_foam"]
EXPORT = True    # False＝只在場景裡生成，不匯出
DETAIL = 1.0     # 細緻度：0.6 面數較少、1.0 標準、1.5 更圓滑

# ---------- 顏色（和遊戲 three.js 版本一致） ----------
PAL = dict(
    cream='#f4ecdc', white='#fffaf2', brick='#c97b63', terra='#d9785f',
    wood='#bf9165', woodL='#d8b088', woodD='#8a6242',
    sage='#8fae92', sageD='#5f8466', green='#7fa58a', leaf='#86b56f', leafD='#5f8f55',
    grass='#a7c39a', grassD='#8fb083', stone='#e2d6bd', stoneD='#c9bca2', rock='#b9b2a6',
    dark='#4a4a52', iron='#3e3f46', chrome='#c8cfcc', blue='#7c9ee6', sky='#bfe3f2',
    water='#8fcbe0', latte='#c98a5b', cocoa='#7a4a35', matcha='#8bb174', foam='#fff6ea',
    mint='#b9dccb', pink='#f2b8b0', rose='#e98a8f', butter='#f6d98b', bread='#d9a05b',
    breadD='#b8783e', night='#3b4a7a', nightD='#2a3560', glowY='#ffe08a', glowW='#fff1c9',
    glowM='#a8f0dc', lav='#c7b6e8', orange='#e0904f', chalk='#3e4c45', soil='#6b4c3a',
    bean='#5a3a2a', glass='#d8eef2', dirt='#9b7a5a',
)

def C(c):
    """'#rrggbb' 或 PAL 名稱 → 線性 RGBA"""
    if isinstance(c, (tuple, list)):
        return tuple(c) if len(c) == 4 else (c[0], c[1], c[2], 1.0)
    h = PAL.get(c, c).lstrip('#')
    f = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)

def _hex(col):
    g = lambda v: v * 12.92 if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055
    return ''.join('%02x' % max(0, min(255, int(round(g(v) * 255)))) for v in col[:3])

# ---------- 材質 ----------
def _set_in(node, names, val):
    for n in ([names] if isinstance(names, str) else names):
        if n in node.inputs:
            node.inputs[n].default_value = val
            return

def _mat(kind, col):
    name = {'clay': 'Clay', 'water': 'ClayWater', 'glass': 'ClayGlass'}.get(kind) or 'Glow_' + _hex(col)
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(b.outputs[0], out.inputs[0])
    _set_in(b, 'Metallic', 0.0)
    _set_in(b, ['Specular IOR Level', 'Specular'], 0.25)
    _set_in(b, 'Roughness', {'clay': 0.9, 'water': 0.15, 'glass': 0.1}.get(kind, 0.6))
    if kind == 'glow':
        b.inputs['Base Color'].default_value = col
        _set_in(b, ['Emission Color', 'Emission'], col)
        _set_in(b, 'Emission Strength', 2.5)
    else:
        vc = nt.nodes.new('ShaderNodeVertexColor')
        vc.layer_name = 'Col'
        nt.links.new(vc.outputs['Color'], b.inputs['Base Color'])
    if kind == 'glass':
        _set_in(b, 'Alpha', 0.35)
        for attr, val in (('blend_method', 'BLEND'), ('surface_render_method', 'BLENDED')):
            try:
                setattr(m, attr, val)
            except Exception:
                pass
    return m

# ---------- 基本形狀（全部用 bottom-center 定位，ball 例外用中心） ----------
COLL = None
PARTS = []
_TEX = {}

def _noise_tex(scale):
    k = round(scale, 3)
    if k not in _TEX:
        t = bpy.data.textures.get('ClayNoise_%s' % k) or bpy.data.textures.new('ClayNoise_%s' % k, 'CLOUDS')
        t.noise_scale = k
        t.noise_depth = 1
        _TEX[k] = t
    return _TEX[k]

def _M(at=(0, 0, 0), rot=(0, 0, 0), scl=(1, 1, 1)):
    R = Euler([math.radians(a) for a in rot]).to_matrix().to_4x4()
    return Matrix.Translation(Vector(at)) @ R @ Matrix.Diagonal((scl[0], scl[1], scl[2], 1.0))

def _finish_part(o, M, color, kind, bev, bseg, sub, simple, bump, ns):
    COLL.objects.link(o)
    o.matrix_world = M
    if bev > 0:
        m = o.modifiers.new('Bevel', 'BEVEL')
        m.width = bev
        m.segments = bseg
        m.limit_method = 'ANGLE'
        m.angle_limit = math.radians(30)
    if sub > 0:
        m = o.modifiers.new('Sub', 'SUBSURF')
        m.levels = m.render_levels = sub
        if simple:
            m.subdivision_type = 'SIMPLE'
    if bump > 0:
        m = o.modifiers.new('Clay', 'DISPLACE')
        m.texture = _noise_tex(ns)
        m.texture_coords = 'GLOBAL'
        m.strength = bump * 2
        m.mid_level = 0.5
    PARTS.append((o, C(color), kind))
    return o

def _new_obj(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return bpy.data.objects.new(name, me)

def box(sx, sy, sz, at=(0, 0, 0), rot=(0, 0, 0), color='cream', r=0.03, bump=0.0, ns=None,
        kind='clay', cell=0.6, bseg=3):
    """圓角方塊。at = 底面中心"""
    bm = bmesh.new()
    V = Vector
    hx, hy = sx / 2, sy / 2
    n = lambda s: max(1, min(24, int(round(s / cell * DETAIL)))) if bump > 0 else 1
    nx, ny, nz = n(sx), n(sy), n(sz)

    def grid(o, u, v, nu, nv):
        rows = [[bm.verts.new(o + u * (i / nu) + v * (j / nv)) for i in range(nu + 1)] for j in range(nv + 1)]
        for j in range(nv):
            for i in range(nu):
                bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))

    grid(V((-hx, -hy, 0)), V((sx, 0, 0)), V((0, 0, sz)), nx, nz)
    grid(V((-hx, hy, 0)), V((sx, 0, 0)), V((0, 0, sz)), nx, nz)
    grid(V((-hx, -hy, 0)), V((0, sy, 0)), V((0, 0, sz)), ny, nz)
    grid(V((hx, -hy, 0)), V((0, sy, 0)), V((0, 0, sz)), ny, nz)
    grid(V((-hx, -hy, 0)), V((sx, 0, 0)), V((0, sy, 0)), nx, ny)
    grid(V((-hx, -hy, sz)), V((sx, 0, 0)), V((0, sy, 0)), nx, ny)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    r = min(r, 0.45 * min(sx, sy, sz))
    ns = ns or max(0.05, min(1.0, max(sx, sy, sz) * 0.3))
    return _finish_part(_new_obj('box', bm), _M(at, rot), color, kind, r, bseg, 0, False, bump, ns)

def lathe(prof, at=(0, 0, 0), rot=(0, 0, 0), scl=(1, 1, 1), color='cream', seg=24, bev=0.0, sub=1,
          bump=0.0, ns=None, kind='clay', closed=False, jitter=0.0, seed=1):
    """旋轉體。prof = [(半徑, 高度), ...] 由下往上、由外往內都可"""
    seg = max(5, int(round(seg * DETAIL)))
    rnd = random.Random(seed)
    jit = [1 + rnd.uniform(-jitter, jitter) for _ in range(seg)]
    bm = bmesh.new()
    rings = []
    for r, z in prof:
        if r < 1e-6:
            rings.append([bm.verts.new((0, 0, z))])
        else:
            rings.append([bm.verts.new((r * jit[i] * math.cos(2 * math.pi * i / seg),
                                        r * jit[i] * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)])
    pairs = list(zip(rings, rings[1:]))
    if closed:
        pairs.append((rings[-1], rings[0]))
    for A, B in pairs:
        if len(A) == 1 and len(B) == 1:
            continue
        for i in range(seg):
            j = (i + 1) % seg
            if len(A) == 1:
                bm.faces.new((A[0], B[j], B[i]))
            elif len(B) == 1:
                bm.faces.new((A[i], A[j], B[0]))
            else:
                bm.faces.new((A[i], A[j], B[j], B[i]))
    if closed or (prof[0][0] < 1e-6 and prof[-1][0] < 1e-6):
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    size = max(max(p[0] for p in prof) * 2, max(p[1] for p in prof) - min(p[1] for p in prof))
    ns = ns or max(0.04, min(1.0, size * max(scl) * 0.3))
    return _finish_part(_new_obj('lathe', bm), _M(at, rot, scl), color, kind, bev, 2, sub, False, bump, ns)

def cyl(r, h, at=(0, 0, 0), rot=(0, 0, 0), color='wood', r2=None, seg=24, bev=0.02, sub=1, bump=0.0,
        ns=None, kind='clay', scl=(1, 1, 1), jitter=0.0, seed=1):
    """圓柱／圓錐（r2 = 頂部半徑）。at = 底面中心"""
    r2 = r if r2 is None else r2
    n = max(1, int(h / 0.4)) if bump > 0 else 1
    prof = [(0, 0)] + [(r + (r2 - r) * k / n, h * k / n) for k in range(n + 1)] + [(0, h)]
    if r2 < 1e-6:
        prof = prof[:-1]
    return lathe(prof, at, rot, scl, color, seg, min(bev, r * 0.4, h * 0.4), sub, bump, ns, kind,
                 jitter=jitter, seed=seed)

def ball(rad, at=(0, 0, 0), scl=(1, 1, 1), rot=(0, 0, 0), color='cream', seg=16, sub=1, bump=0.0,
         ns=None, kind='clay', jitter=0.0, seed=1):
    """球（at = 中心）"""
    n = max(3, int(round(seg / 2)))
    prof = [(rad * math.sin(math.pi * i / n), -rad * math.cos(math.pi * i / n)) for i in range(n + 1)]
    return lathe(prof, at, rot, scl, color, seg, 0, sub, bump, ns, kind, jitter=jitter, seed=seed)

def _catmull(P, steps, cyclic, radii):
    n = len(P)
    out, rout = [], []
    rng = range(n) if cyclic else range(n - 1)
    for i in rng:
        p0 = P[(i - 1) % n] if (cyclic or i > 0) else P[i]
        p1, p2 = P[i], P[(i + 1) % n]
        p3 = P[(i + 2) % n] if (cyclic or i + 2 < n) else P[(i + 1) % n]
        r1 = radii[i] if radii else 1
        r2 = radii[(i + 1) % n] if radii else 1
        for s in range(steps):
            t = s / steps
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
            rout.append(r1 + (r2 - r1) * t)
    if not cyclic:
        out.append(P[-1])
        rout.append(radii[-1] if radii else 1)
    return out, rout

def tube(pts, rad, color='woodD', cyclic=False, smooth=6, radii=None, kind='clay'):
    """沿路徑的圓管（手把、樹枝、電線）。radii 可讓粗細變化"""
    P = [Vector(p) for p in pts]
    R = list(radii) if radii else None
    if smooth and len(P) > 2:
        P, R = _catmull(P, max(1, int(smooth * DETAIL)), cyclic, R)
    cu = bpy.data.curves.new('tube', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = rad
    cu.bevel_resolution = max(1, int(round(2 * DETAIL)))
    cu.use_fill_caps = True
    sp = cu.splines.new('POLY')
    sp.points.add(len(P) - 1)
    for i, p in enumerate(P):
        sp.points[i].co = (p.x, p.y, p.z, 1.0)
        if R:
            sp.points[i].radius = R[i]
    sp.use_cyclic_u = cyclic
    o = bpy.data.objects.new('tube', cu)
    return _finish_part(o, Matrix(), color, kind, 0, 1, 0, False, 0, 0.1)

def torus(R, r, at=(0, 0, 0), rot=(0, 0, 0), color='woodD', seg=32, kind='clay'):
    """圓環（預設躺在 XY 平面）"""
    M = _M(at, rot)
    seg = max(8, int(seg * DETAIL))
    pts = [M @ Vector((R * math.cos(2 * math.pi * i / seg), R * math.sin(2 * math.pi * i / seg), 0)) for i in range(seg)]
    return tube(pts, r, color, cyclic=True, smooth=0, kind=kind)

def prism(pts, depth, at=(0, 0, 0), rot=(0, 0, 0), color='cream', bev=0.03, kind='clay', bump=0.0, ns=None):
    """把 XZ 平面上的多邊形往 Y 方向擠出（山牆、招牌板）。pts = [(x, z), ...]"""
    bm = bmesh.new()
    f = [bm.verts.new((x, -depth / 2, z)) for x, z in pts]
    b = [bm.verts.new((x, depth / 2, z)) for x, z in pts]
    bm.faces.new(f)
    bm.faces.new(list(reversed(b)))
    k = len(pts)
    for i in range(k):
        bm.faces.new((f[i], f[(i + 1) % k], b[(i + 1) % k], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return _finish_part(_new_obj('prism', bm), _M(at, rot), color, kind, bev, 2, 0, False, bump, ns or 0.3)

def star(ro, ri, th, at=(0, 0, 0), rot=(0, 0, 0), color='glowY', points=5, kind='glow', bev=0.02):
    """立體星星，站在 XZ 平面、面向 −Y。at = 星星中心"""
    bm = bmesh.new()
    n = points * 2
    ring = [((ro if i % 2 == 0 else ri) * math.sin(math.pi * i / points),
             (ro if i % 2 == 0 else ri) * math.cos(math.pi * i / points)) for i in range(n)]
    cf = bm.verts.new((0, -th / 2, 0))
    cb = bm.verts.new((0, th / 2, 0))
    f = [bm.verts.new((x, -th * 0.25, z)) for x, z in ring]
    b = [bm.verts.new((x, th * 0.25, z)) for x, z in ring]
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((cf, f[j], f[i]))
        bm.faces.new((cb, b[i], b[j]))
        bm.faces.new((f[i], f[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return _finish_part(_new_obj('star', bm), _M(at, rot), color, kind, bev, 2, 0, False, 0, 0.1)

# ---------- 合併、上色、匯出 ----------
def _remove_obj(o):
    data = o.data
    bpy.data.objects.remove(o, do_unlink=True)
    if data is not None and data.users == 0:
        if isinstance(data, bpy.types.Mesh):
            bpy.data.meshes.remove(data)
        elif isinstance(data, bpy.types.Curve):
            bpy.data.curves.remove(data)

def _clear_parts():
    for o, _, _ in PARTS:
        try:
            _remove_obj(o)
        except Exception:
            pass
    PARTS.clear()

def finish(name):
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new()
    mats = []
    cl = None
    for o, col, kind in PARTS:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        me.transform(o.matrix_world)
        nv, nf = len(bm.verts), len(bm.faces)
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
        if cl is None:
            cl = bm.verts.layers.float_color.get('Col') or bm.verts.layers.float_color.new('Col')
        mat = _mat(kind, col)
        if mat not in mats:
            mats.append(mat)
        mi = mats.index(mat)
        bm.verts.ensure_lookup_table()
        bm.faces.ensure_lookup_table()
        for i in range(nv, len(bm.verts)):
            v = bm.verts[i]
            k = 1 + 0.05 * noise.noise(v.co * 3.0)          # 黏土手捏的深淺斑駁
            v[cl] = (col[0] * k, col[1] * k, col[2] * k, 1.0)
        for i in range(nf, len(bm.faces)):
            bm.faces[i].material_index = mi
    _clear_parts()
    old = bpy.data.objects.get(name)
    if old:
        _remove_obj(old)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    try:
        me.color_attributes.active_color = me.color_attributes['Col']
    except Exception:
        pass
    obj = bpy.data.objects.new(name, me)
    COLL.objects.link(obj)
    return obj

def _out_dir():
    if OUT_DIR:
        d = bpy.path.abspath(OUT_DIR)
    elif bpy.data.filepath:
        d = os.path.join(os.path.dirname(bpy.data.filepath), 'models')
    else:
        d = os.path.join(os.path.expanduser('~'), 'little_delivery_models')
    os.makedirs(d, exist_ok=True)
    return d

def _export(obj, folder):
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(filepath=os.path.join(folder, obj.name + '.glb'),
                              export_format='GLB', use_selection=True, export_apply=True)

def run(set_name, builders):
    global COLL
    COLL = bpy.data.collections.get(set_name)
    if COLL is None:
        COLL = bpy.data.collections.new(set_name)
        bpy.context.scene.collection.children.link(COLL)
    elif not ONLY:
        for o in list(COLL.objects):
            _remove_obj(o)
    folder = _out_dir() if EXPORT else None
    ok, bad = [], []
    x = 0.0
    for name, fn in builders:
        if ONLY and name not in ONLY:
            continue
        try:
            PARTS.clear()
            fn()
            obj = finish(name)
            if EXPORT:
                _export(obj, folder)
            xs = [v.co.x for v in obj.data.vertices] or [0]
            obj.location.x = x - min(xs)          # 匯出後才排開展示，GLB 原點不受影響
            x += (max(xs) - min(xs)) + 1.0
            ok.append(name)
        except Exception:
            traceback.print_exc()
            _clear_parts()
            bad.append(name)
    msg = '完成 %d 個%s' % (len(ok), ('，失敗：' + '、'.join(bad)) if bad else '')
    if EXPORT:
        msg += '｜匯出到 ' + folder
    print('[%s] %s' % (set_name, msg))

    def draw(self, context):
        self.layout.label(text=msg)
        if bad:
            self.layout.label(text='失敗原因在 Window → Toggle System Console')
    try:
        bpy.context.window_manager.popup_menu(draw, title=set_name, icon='ERROR' if bad else 'CHECKMARK')
    except Exception:
        pass

# =================== 以下是這一組的物件 ===================
#  第 5 組｜自然與地形：ground_island、nature_tree_round、nature_tree_pine、nature_grass、
#           nature_flowers、nature_rock、sky_cloud（共 7 個）

def ground_island():
    # 直徑 45，草地表面在 Z = 0，原點在島面正中央。底下是倒錐形的土層和岩石
    lathe([(0, -0.7), (22.2, -0.7), (22.5, -0.65), (22.6, -0.3), (22.3, -0.05), (20.5, 0), (17, 0), (12, 0),
           (6, 0), (0, 0)],
          color='grass', seg=56, bev=0.0, sub=1, jitter=0.015, seed=21)
    for k in range(10):                                                     # 草皮邊緣垂下的波浪
        a = k * math.pi / 5 + 0.2
        ball(1.6, at=(22.3 * math.cos(a), 22.3 * math.sin(a), -0.6), scl=(1, 1, 0.35), rot=(0, 0, math.degrees(a)),
             color='grassD', seg=12)
    lathe([(0, -14.5), (3, -13.5), (8, -10.5), (13, -7.2), (17.5, -4.2), (21, -1.8), (22.2, -0.75), (21.5, -0.6), (0, -0.6)],
          color='dirt', seg=40, bev=0.0, sub=1, bump=0.35, ns=2.5, jitter=0.07, seed=22)
    lathe([(0, -5.2), (14.2, -5.2), (14.6, -4.6), (17.9, -3.6), (17.6, -3.2), (0, -3.2)], color='#8a6a4c', seg=40,
          sub=1, jitter=0.07, seed=22)                                    # 深色土層帶
    rnd = random.Random(23)
    for k in range(14):                                                     # 嵌在土裡的石頭
        a = rnd.uniform(0, 6.28)
        z = rnd.uniform(-11, -2)
        rr = (22 * (1 - (-z) / 14.5) + 1.2)
        ball(rnd.uniform(0.8, 1.6), at=(rr * math.cos(a), rr * math.sin(a), z), scl=(1, 1, 0.75),
             color='stoneD' if k % 2 else 'rock', seg=10, bump=0.12, ns=0.8, seed=k)
    for k in range(5):                                                      # 底部垂下的小樹根
        a = k * 1.25
        tube([(2.5 * math.cos(a), 2.5 * math.sin(a), -13.6), (3.2 * math.cos(a), 3.4 * math.sin(a), -15.0),
              (2.6 * math.cos(a), 2.6 * math.sin(a), -16.0)], 0.18, 'woodD', smooth=4, radii=[1, 0.7, 0.3])

def nature_tree_round():
    # 高 3.5，樹冠寬 2.6，原點在樹幹底部中央
    lathe([(0, 0), (0.3, 0), (0.2, 0.15), (0.17, 1.0), (0.14, 1.7), (0, 1.7)], color='woodD', seg=14, bev=0.02,
          bump=0.015, ns=0.3, jitter=0.05)
    tube([(0, 0, 1.3), (0.35, 0.05, 1.65), (0.55, 0.1, 1.85)], 0.07, 'woodD', radii=[1, 0.8, 0.5])
    blobs = [((0, 0, 2.45), 1.0, 'leaf'), ((0.6, 0.15, 2.2), 0.65, 'green'), ((-0.6, -0.1, 2.25), 0.7, 'green'),
             ((0.15, -0.55, 2.15), 0.6, 'leafD'), ((-0.1, 0.5, 2.8), 0.6, 'leaf')]
    for i, (c, r, col) in enumerate(blobs):
        ball(r, at=c, scl=(1, 1, 0.95), color=col, seg=16, bump=0.06, ns=0.5, seed=i)

def nature_tree_pine():
    # 高 4.2，底寬 2.5
    cyl(0.2, 0.8, r2=0.15, color='woodD', bev=0.03, seg=12)
    for i, (r, z, h) in enumerate(((1.25, 0.6, 1.6), (0.98, 1.55, 1.45), (0.68, 2.45, 1.35))):
        lathe([(0, 0), (r, 0), (r * 0.92, 0.12), (r * 0.2, h * 0.88), (0, h)], at=(0, 0, z),
              color='sageD' if i % 2 == 0 else 'green', seg=18, bev=0.03, bump=0.04, ns=0.4, jitter=0.06, seed=i)
    ball(0.12, at=(0, 0, 4.05), color='sageD')

def nature_grass():
    # 寬 0.4、高 0.35，低面數草叢
    rnd = random.Random(31)
    for k in range(7):
        a = k * 0.9
        tilt = rnd.uniform(8, 28)
        h = rnd.uniform(0.24, 0.35)
        cyl(0.035, h, r2=0.0, at=(0.06 * math.cos(a), 0.06 * math.sin(a), 0), color='grassD' if k % 2 else 'leaf',
            rot=(-tilt * math.sin(a), tilt * math.cos(a), 0), seg=4, bev=0.0, sub=0, scl=(1.6, 0.6, 1))

def nature_flowers():
    # 寬 0.8、高 0.4
    for i, (x, y, r) in enumerate(((-0.15, 0.05, 0.22), (0.17, -0.02, 0.2), (0.0, 0.12, 0.18))):
        ball(r, at=(x, y, r * 0.45), scl=(1, 1, 0.6), color='leaf' if i % 2 else 'green', seg=10, bump=0.015,
             ns=0.15)
    cols = ('pink', 'butter', 'white', 'lav', 'rose')
    for k, (x, y) in enumerate(((-0.28, -0.08), (-0.05, -0.15), (0.22, -0.16), (0.3, 0.08), (-0.1, 0.22))):
        z = 0.3 + (k % 2) * 0.05
        tube([(x * 0.6, y * 0.6, 0.12), (x, y, z - 0.02)], 0.012, 'leafD', smooth=0)
        for p in range(5):
            a = p * 2 * math.pi / 5
            ball(0.035, at=(x + 0.04 * math.cos(a), y + 0.04 * math.sin(a), z), scl=(1, 1, 0.5), color=cols[k],
                 seg=8, sub=0)
        ball(0.022, at=(x, y, z + 0.012), color='butter' if cols[k] != 'butter' else 'orange', seg=8, sub=0)

def nature_rock():
    # 寬 1.0、高 0.6
    ball(0.42, at=(-0.12, 0, 0.26), scl=(1.15, 0.95, 0.75), color='rock', seg=12, bump=0.06, ns=0.35, jitter=0.1,
         seed=41)
    ball(0.26, at=(0.28, -0.1, 0.16), scl=(1, 0.9, 0.7), color='stoneD', seg=10, bump=0.04, ns=0.3, jitter=0.1,
         seed=42)
    ball(0.12, at=(0.3, 0.22, 0.06), scl=(1, 1, 0.6), color='rock', seg=8, jitter=0.1, seed=43)
    ball(0.16, at=(-0.2, -0.15, 0.55), scl=(1.4, 1, 0.25), color='leafD', seg=10, bump=0.02, ns=0.1)  # 青苔

def sky_cloud():
    # 寬 6、高 3，原點在中央
    puffs = [((0, 0, 0.1), 1.35), ((-1.5, 0.1, -0.25), 1.0), ((1.6, -0.1, -0.2), 1.05), ((-0.6, -0.3, 0.7), 0.9),
             ((0.8, 0.2, 0.55), 0.95), ((-2.4, 0, -0.55), 0.55), ((2.45, 0, -0.55), 0.55)]
    for i, (c, r) in enumerate(puffs):
        ball(r, at=c, scl=(1, 0.8, 0.9), color='white', seg=16, bump=0.05, ns=0.8, seed=i)
    ball(2.6, at=(0, 0, -0.75), scl=(1.1, 0.45, 0.14), color='#eef3f7', seg=16)            # 平底

run('Set_Nature', [
    ('ground_island', ground_island), ('nature_tree_round', nature_tree_round), ('nature_tree_pine', nature_tree_pine),
    ('nature_grass', nature_grass), ('nature_flowers', nature_flowers), ('nature_rock', nature_rock),
    ('sky_cloud', sky_cloud),
])
