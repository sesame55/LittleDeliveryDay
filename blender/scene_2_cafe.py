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
#  第 2 組｜咖啡店：bld_cafe、cafe_espresso、cafe_grinder、cafe_pastry_case、cafe_topping_station、
#           cafe_counter、cafe_chalkboard、cafe_wall_shelf、cafe_table、cafe_stool、cafe_plant、
#           cafe_aframe_sign、cafe_sconce（共 13 個）

def bld_cafe():
    # 寬 10 × 深 7 × 高 3.8，正面開放朝 −Y，原點在地板正面邊緣中央（地板往 +Y 延伸）
    box(10, 7, 0.18, at=(0, 3.5, 0), color='woodD', r=0.05, bump=0.01)
    for i in range(8):                                                     # 地板木條
        box(9.6, 0.8, 0.03, at=(0, 0.45 + i * 0.86, 0.18), color='wood' if i % 2 else 'woodL', r=0.02,
            bump=0.006, ns=0.4)
    box(10, 0.2, 3.6, at=(0, 6.9, 0.18), color='cream', r=0.05, bump=0.015)                    # 後牆
    box(9.6, 0.06, 1.1, at=(0, 6.78, 0.18), color='sage', r=0.03, bump=0.008)                 # 護牆板
    box(9.6, 0.08, 0.08, at=(0, 6.76, 1.28), color='woodD', r=0.03)
    for x in (-4.9, 4.9):                                                  # 側牆 + 窗
        box(0.2, 6.6, 3.6, at=(x, 3.6, 0.18), color='cream', r=0.05, bump=0.015)
        box(0.08, 6.2, 1.1, at=(x - math.copysign(0.12, x), 3.6, 0.18), color='sage', r=0.03, bump=0.008)
        s = math.copysign(1, x)
        box(0.12, 2.0, 1.4, at=(x + s * 0.12, 3.8, 1.5), color='white', r=0.05)                # 窗框
        box(0.06, 1.7, 1.1, at=(x + s * 0.17, 3.8, 1.65), color='sky', r=0.03)                 # 玻璃
        box(0.08, 0.06, 1.1, at=(x + s * 0.19, 3.8, 1.65), color='white', r=0.02)
        box(0.3, 2.1, 0.1, at=(x + s * 0.2, 3.8, 1.42), color='woodD', r=0.03)                 # 窗台
    for x in (-4.65, 4.65):                                                # 前柱
        cyl(0.25, 3.45, at=(x, 0.35, 0.18), color='wood', bev=0.06, bump=0.01, seg=20)
        cyl(0.32, 0.2, at=(x, 0.35, 0.18), color='woodD', bev=0.06, seg=20)
    box(10.4, 7.4, 0.22, at=(0, 3.5, 3.58), color='woodD', r=0.08, bump=0.012)                 # 屋頂板
    box(10.6, 0.3, 0.3, at=(0, -0.05, 3.5), color='cream', r=0.08)                             # 前簷
    n = 10                                                                 # 條紋遮陽棚（往 −Y 斜出）
    for i in range(n):
        x = -5 + (i + 0.5) * 1.0
        box(1.0, 1.35, 0.06, at=(x, -0.6, 3.15), rot=(26, 0, 0), color='brick' if i % 2 else 'cream',
            r=0.02, bump=0.006, ns=0.3)
        ball(0.5, at=(x, -1.23, 2.8), scl=(1, 0.12, 0.42), color='brick' if i % 2 else 'cream')

def cafe_espresso():
    # 寬 2.3 × 高 1.9 × 深 1.3，原點在機身底部中央。刻意做大、配色醒目
    for x in (-0.95, 0.95):
        for y in (-0.35, 0.45):
            cyl(0.07, 0.08, at=(x, y, 0), color='iron', bev=0.02)
    box(2.3, 1.1, 1.35, at=(0, 0.1, 0.08), color='brick', r=0.14, bump=0.008)
    box(2.2, 0.06, 0.5, at=(0, -0.46, 0.85), color='cream', r=0.03)                        # 前面板
    box(2.35, 1.15, 0.08, at=(0, 0.1, 1.43), color='chrome', r=0.03)                       # 頂部溫杯盤
    box(2.0, 0.32, 0.16, at=(0, -0.58, 0.8), color='chrome', r=0.05)                       # 沖煮頭橫桿
    for x in (-0.75, 0.75):                                               # 壓力錶
        cyl(0.17, 0.06, at=(x * 0.55, -0.48, 1.08), rot=(90, 0, 0), color='chrome', bev=0.02)
        cyl(0.13, 0.03, at=(x * 0.55, -0.52, 1.08), rot=(90, 0, 0), color='white', bev=0.01)
        box(0.015, 0.012, 0.1, at=(x * 0.55, -0.56, 1.06), rot=(0, 35, 0), color='rose', r=0.005)
    for x in (-0.6, 0.6):                                                 # 沖煮頭 + 把手
        cyl(0.16, 0.18, at=(x, -0.62, 0.62), color='chrome', bev=0.03)
        cyl(0.13, 0.1, at=(x, -0.62, 0.54), color='iron', bev=0.03)
        tube([(x, -0.66, 0.58), (x, -0.85, 0.57), (x, -1.0, 0.55)], 0.04, 'iron', smooth=3)
        box(0.35, 0.4, 0.06, at=(x, -0.45, 0.08), color='chrome', r=0.02)               # 托盤
        cyl(0.07, 0.11, at=(x, -0.6, 0.14), r2=0.085, color='white', bev=0.015)        # 小杯
    for x in (-1.05, 1.05):                                               # 蒸氣管
        tube([(x, -0.42, 0.95), (x + math.copysign(0.05, x), -0.6, 0.85), (x + math.copysign(0.07, x), -0.62, 0.5)],
             0.025, 'chrome', smooth=4)
        ball(0.055, at=(x, -0.48, 0.97), color='iron')
    for i, (x, z) in enumerate(((-0.6, 1.51), (0, 1.51), (0.6, 1.51), (-0.3, 1.7), (0.3, 1.7))):   # 頂上杯子
        lathe([(0, 0), (0.09, 0), (0.11, 0.19), (0.095, 0.19), (0.08, 0.03), (0, 0.03)], at=(x, 0.1, z),
              color=('cream', 'mint', 'pink', 'butter', 'white')[i], seg=20, bev=0.008)

def cafe_grinder():
    # 寬 0.55 × 高 1.2 × 深 0.55
    box(0.5, 0.5, 0.08, color='woodD', r=0.03)
    box(0.42, 0.42, 0.52, at=(0, 0.02, 0.08), color='mint', r=0.08, bump=0.004, ns=0.1)
    box(0.3, 0.12, 0.22, at=(0, -0.22, 0.12), color='chrome', r=0.04)                     # 出粉口
    lathe([(0, 0), (0.13, 0), (0.12, 0.12), (0, 0.12)], at=(0, -0.24, 0.1), color='latte', seg=16, bev=0.01)
    cyl(0.12, 0.16, at=(0, 0.02, 0.6), color='chrome', bev=0.03)
    lathe([(0.11, 0), (0.25, 0.32), (0.24, 0.34), (0.1, 0.02)], at=(0, 0.02, 0.76), color='glass', kind='glass',
          seg=28, bev=0.006, closed=True)
    rnd = random.Random(3)
    for i in range(22):                                                     # 咖啡豆
        a = rnd.uniform(0, 6.28)
        rr = rnd.uniform(0, 0.15)
        z = 0.8 + rnd.uniform(0, 0.15) + rr * 0.4
        ball(0.028, at=(rr * math.cos(a), 0.02 + rr * math.sin(a), z), scl=(1, 0.7, 0.55), rot=(0, 0, a * 57),
             color='bean', seg=8, sub=0)
    cyl(0.255, 0.05, at=(0, 0.02, 1.1), color='brick', bev=0.02)
    ball(0.05, at=(0, 0.02, 1.17), color='brick')

def cafe_pastry_case():
    # 寬 1.65 × 高 0.7 × 深 0.85
    box(1.65, 0.85, 0.36, color='wood', r=0.05, bump=0.006)
    for x in (-0.55, 0, 0.55):
        box(0.48, 0.03, 0.24, at=(x, -0.43, 0.06), color='woodL', r=0.02)
    box(1.62, 0.82, 0.04, at=(0, 0, 0.36), color='white', r=0.015)
    box(1.58, 0.8, 0.3, at=(0, 0, 0.4), color='glass', kind='glass', r=0.04)
    box(1.65, 0.85, 0.04, at=(0, 0, 0.66), color='woodD', r=0.02)
    cols = ('pink', 'butter', 'cocoa', 'mint', 'bread')
    for i, x in enumerate((-0.6, -0.3, 0, 0.3, 0.6)):                       # 甜點
        cyl(0.11, 0.012, at=(x, 0.05, 0.4), color='white', bev=0.004)
        if i == 4:
            ball(0.08, at=(x, 0.05, 0.47), scl=(1.4, 0.8, 0.7), color='bread', bump=0.003, ns=0.04)
        else:
            cyl(0.085, 0.1, at=(x, 0.05, 0.412), color=cols[i], bev=0.02)
            ball(0.022, at=(x, 0.05, 0.53), color='rose' if i != 0 else 'white')

def cafe_topping_station():
    # 寬 0.9 × 高 0.65 × 深 0.5：小櫃 + 三個配料罐
    box(0.9, 0.5, 0.42, color='wood', r=0.04, bump=0.004, ns=0.12)
    for x in (-0.22, 0.22):
        box(0.38, 0.03, 0.16, at=(x, -0.255, 0.18), color='woodL', r=0.015)
        ball(0.022, at=(x, -0.285, 0.26), color='woodD')
    box(0.92, 0.52, 0.03, at=(0, 0, 0.42), color='cream', r=0.012)
    for x, fill, lid in ((-0.27, 'foam', 'mint'), (0, '#c08a5a', 'brick'), (0.27, 'pink', 'butter')):
        lathe([(0, 0), (0.09, 0), (0.095, 0.15), (0.075, 0.17), (0, 0.17)], at=(x, 0.02, 0.45), color='glass',
              kind='glass', seg=20, bev=0.008)
        cyl(0.08, 0.1, at=(x, 0.02, 0.455), color=fill, bev=0.02)
        cyl(0.085, 0.04, at=(x, 0.02, 0.615), color=lid, bev=0.012)
        ball(0.022, at=(x, 0.02, 0.66), color=lid)

def cafe_counter():
    # 寬 7.3 × 高 1.15 × 深 1.25
    box(7.0, 1.05, 0.12, at=(0, 0.05, 0), color='woodD', r=0.03)                       # 踢腳
    box(7.0, 1.0, 0.92, at=(0, 0.05, 0.1), color='wood', r=0.05, bump=0.008)
    for i in range(6):                                                      # 前面板
        x = -2.9 + i * 1.16
        box(1.0, 0.04, 0.7, at=(x, -0.46, 0.2), color='woodL', r=0.03, bump=0.004)
        for k in (-0.3, -0.1, 0.1, 0.3):
            box(0.03, 0.02, 0.62, at=(x + k, -0.49, 0.24), color='wood', r=0.008)
    box(7.3, 1.25, 0.12, at=(0, 0, 1.03), color='cream', r=0.05, bump=0.006)          # 檯面

def cafe_chalkboard():
    # 寬 1.5 × 高 1.4 × 厚 0.1，原點在背面底部中央（板子往 −Y 長出）
    box(1.5, 0.08, 1.4, at=(0, -0.04, 0), color='woodD', r=0.04, bump=0.004, ns=0.2)
    box(1.3, 0.03, 1.2, at=(0, -0.09, 0.1), color='chalk', r=0.015)
    box(1.1, 0.06, 0.04, at=(0, -0.1, 0.06), color='woodD', r=0.015)                  # 粉筆架
    for x, c in ((-0.25, 'white'), (-0.12, 'pink'), (0.1, 'butter')):
        cyl(0.012, 0.09, at=(x, -0.11, 0.115), rot=(0, 90, 10), color=c, bev=0.004)
    for x in (-0.35, 0.35):                                                 # 角落小花
        ball(0.03, at=(x, -0.11, 1.18), scl=(1, 0.4, 1), color='pink')

def cafe_wall_shelf():
    # 寬 2.6 × 高 0.45 × 深 0.35，原點在背面底部中央（壁面在 Y = 0，往 −Y 長出）
    for x in (-1.05, 1.05):                                                 # L 形支架
        box(0.04, 0.04, 0.16, at=(x, -0.02, 0), color='woodD', r=0.012)
        box(0.04, 0.24, 0.04, at=(x, -0.13, 0.04), rot=(38, 0, 0), color='woodD', r=0.012)
    box(2.6, 0.35, 0.05, at=(0, -0.175, 0.14), color='wood', r=0.015, bump=0.003, ns=0.2)
    z0 = 0.19
    for x, c in ((-1.0, 'mint'), (-0.82, 'pink'), (-0.64, 'butter')):      # 小杯
        lathe([(0, 0), (0.065, 0), (0.08, 0.12), (0.07, 0.12), (0.06, 0.02), (0, 0.02)], at=(x, -0.17, z0),
              color=c, seg=16, bev=0.006)
    for x, fill in ((-0.25, 'bean'), (0.0, 'latte'), (0.25, 'matcha')):      # 罐子
        cyl(0.075, 0.2, at=(x, -0.17, z0), color='glass', kind='glass', bev=0.015)
        cyl(0.065, 0.13, at=(x, -0.17, z0 + 0.01), color=fill, bev=0.015)
        cyl(0.08, 0.04, at=(x, -0.17, z0 + 0.2), color='woodD', bev=0.012)
    cyl(0.09, 0.13, at=(0.85, -0.17, z0), r2=0.105, color='terra', bev=0.015)       # 小盆栽
    for k in range(5):
        a = k * 1.26
        ball(0.05, at=(0.85 + 0.045 * math.cos(a), -0.17 + 0.045 * math.sin(a), z0 + 0.19), scl=(0.6, 0.6, 1.2),
             rot=(25 * math.sin(a), 25 * math.cos(a), 0), color='leaf', seg=10)

def cafe_table():
    # 直徑 1.2 × 高 1.0
    cyl(0.32, 0.06, color='iron', bev=0.03, seg=28)
    cyl(0.06, 0.86, at=(0, 0, 0.06), color='iron', bev=0.02, seg=16)
    cyl(0.6, 0.08, at=(0, 0, 0.92), color='woodL', bev=0.03, seg=40, bump=0.004, ns=0.2)
    cyl(0.12, 0.04, at=(0, 0, 0.88), color='iron', bev=0.015)

def cafe_stool():
    # 直徑 0.55 × 高 0.7
    for k in range(3):
        a = k * 2.094 + 0.5
        tube([(0.24 * math.cos(a), 0.24 * math.sin(a), 0.0), (0.14 * math.cos(a), 0.14 * math.sin(a), 0.6)],
             0.025, 'woodD', smooth=0)
    torus(0.19, 0.016, at=(0, 0, 0.22), color='woodD', seg=24)
    cyl(0.25, 0.06, at=(0, 0, 0.58), color='wood', bev=0.02, seg=28)
    ball(0.26, at=(0, 0, 0.64), scl=(1, 1, 0.24), color='brick', bump=0.004, ns=0.08)

def cafe_plant():
    # 盆直徑 0.6、總高 1.3，原點在盆底中央
    lathe([(0, 0), (0.22, 0), (0.27, 0.36), (0.3, 0.37), (0.3, 0.45), (0.25, 0.45), (0.25, 0.41), (0, 0.41)],
          color='terra', seg=28, bev=0.015, bump=0.004, ns=0.1)
    cyl(0.25, 0.02, at=(0, 0, 0.41), color='soil', bev=0.005)
    rnd = random.Random(5)
    for k in range(7):                                                      # 大葉子（龜背芋感）
        a = k * 0.9 + rnd.uniform(-0.2, 0.2)
        tilt = 28 + rnd.uniform(-8, 12)
        L = 0.85 + rnd.uniform(-0.1, 0.15)
        ex = (math.sin(math.radians(tilt)) * L * 0.7, math.cos(math.radians(tilt)) * L * 0.75)
        tube([(0, 0, 0.42), (ex[0] * 0.5 * math.cos(a), ex[0] * 0.5 * math.sin(a), 0.42 + ex[1] * 0.6),
              (ex[0] * math.cos(a), ex[0] * math.sin(a), 0.42 + ex[1])], 0.012, 'leafD', smooth=3)
        ball(0.2, at=(ex[0] * 1.25 * math.cos(a), ex[0] * 1.25 * math.sin(a), 0.42 + ex[1] + 0.06),
             scl=(1, 0.75, 0.12), rot=(0, tilt + 25, math.degrees(a)), color='leaf' if k % 2 else 'green',
             bump=0.005, ns=0.08)

def cafe_aframe_sign():
    # 寬 0.9 × 高 1.3 × 深 0.6：A 字立牌（板面空白，文字由遊戲貼）
    t = math.tan(math.radians(12.5))
    for s in (-1, 1):                                                       # 前後兩片往中間靠
        box(0.9, 0.05, 1.32, at=(0, s * 0.29, 0), rot=(s * 12.5, 0, 0), color='woodD', r=0.03, bump=0.004, ns=0.2)
        box(0.74, 0.02, 1.0, at=(0, s * (0.29 - 0.2 * t + 0.03), 0.2), rot=(s * 12.5, 0, 0), color='chalk', r=0.01)
    box(0.92, 0.1, 0.06, at=(0, 0, 1.25), color='wood', r=0.03)
    tube([(-0.38, 0.2, 0.42), (-0.38, 0, 0.37), (-0.38, -0.2, 0.42)], 0.01, 'woodD', smooth=3)   # 防開合拉繩
    ball(0.03, at=(0.3, -(0.29 - 1.05 * t) - 0.04, 1.05), scl=(1, 0.4, 1), color='pink')

def cafe_sconce():
    # 寬 0.3 × 高 0.45 × 深 0.3，原點在背面中央（壁面在 Y = 0）
    box(0.13, 0.03, 0.22, at=(0, -0.015, -0.11), color='woodD', r=0.012)
    tube([(0, -0.02, -0.02), (0, -0.12, 0.0), (0, -0.16, 0.05)], 0.018, 'iron', smooth=4)
    cyl(0.03, 0.05, at=(0, -0.16, 0.04), color='iron', bev=0.01)
    ball(0.055, at=(0, -0.16, 0.13), scl=(1, 1, 1.15), color='glowY', kind='glow')
    lathe([(0.15, 0), (0.06, 0.15), (0.03, 0.18), (0.025, 0.17), (0.055, 0.14), (0.14, -0.005)],
          at=(0, -0.16, 0.06), color='cream', seg=24, bev=0.005, closed=True)
    ball(0.02, at=(0, -0.16, 0.245), color='iron')

run('Set_Cafe', [
    ('bld_cafe', bld_cafe), ('cafe_espresso', cafe_espresso), ('cafe_grinder', cafe_grinder),
    ('cafe_pastry_case', cafe_pastry_case), ('cafe_topping_station', cafe_topping_station),
    ('cafe_counter', cafe_counter), ('cafe_chalkboard', cafe_chalkboard), ('cafe_wall_shelf', cafe_wall_shelf),
    ('cafe_table', cafe_table), ('cafe_stool', cafe_stool), ('cafe_plant', cafe_plant),
    ('cafe_aframe_sign', cafe_aframe_sign), ('cafe_sconce', cafe_sconce),
])
