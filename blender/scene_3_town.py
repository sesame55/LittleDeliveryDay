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
#  第 3 組｜小鎮建築：bld_bakery、bld_house_cream、bld_house_mint、bld_house_sage、
#           bld_vega_hut、bld_platform、prop_bread_crates（共 7 個）
#  房子都是外殼（一般封閉網格），正面朝 −Y，原點在底部中央。

def _gable_roof(w, d, wall_h, rise, color, over=0.35, th=0.22):
    """山牆面朝前（屋脊沿 Y 方向）：兩片斜屋頂 + 屋脊蓋"""
    ang = math.atan2(rise, w / 2)
    half = w / 2 + over
    L = half / math.cos(ang)
    for s in (-1, 1):
        box(L + 0.12, d + over * 2, th, at=(s * half / 2, 0, wall_h + rise - half / 2 * math.tan(ang)),
            rot=(0, s * math.degrees(ang), 0), color=color, r=0.08, bump=0.015, ns=0.5)
    box(0.42, d + over * 2 + 0.05, 0.26, at=(0, 0, wall_h + rise - 0.06), color=color, r=0.1)

def _gable_wall(w, d, wall_h, rise, color):
    prism([(-w / 2, 0), (w / 2, 0), (0, rise)], d, at=(0, 0, wall_h), color=color, bev=0.04, bump=0.01, ns=0.5)

def _window(x, z, y_face, w=0.9, h=1.0, frame='white', shutter=None, box_color=None):
    """y_face = 牆面的 y（前牆是 −d/2）。窗戶往 −Y 突出一點"""
    box(w + 0.16, 0.1, h + 0.16, at=(x, y_face - 0.03, z - 0.08), color=frame, r=0.04)
    box(w, 0.06, h, at=(x, y_face - 0.07, z), color='sky', r=0.03)
    box(0.06, 0.06, h, at=(x, y_face - 0.1, z), color=frame, r=0.015)
    box(w, 0.06, 0.06, at=(x, y_face - 0.1, z + h / 2 - 0.03), color=frame, r=0.015)
    if shutter:
        for s in (-1, 1):
            box(w * 0.45, 0.06, h + 0.1, at=(x + s * (w / 2 + w * 0.26), y_face - 0.04, z - 0.05), color=shutter,
                r=0.03, bump=0.004, ns=0.15)
    if box_color:                                                         # 花台
        box(w + 0.2, 0.28, 0.2, at=(x, y_face - 0.16, z - 0.3), color=box_color, r=0.04)
        for k in range(5):
            xx = x - w / 2 + 0.05 + k * (w - 0.1) / 4
            ball(0.09, at=(xx, y_face - 0.17, z - 0.08), color='leaf', seg=10)
            ball(0.045, at=(xx + 0.03, y_face - 0.25, z - 0.02), color=('pink', 'butter', 'white', 'rose', 'lav')[k],
                 seg=8)

def _door(x, y_face, w=1.0, h=1.9, color='woodD', arch=True):
    box(w + 0.2, 0.1, h + 0.1, at=(x, y_face - 0.02, 0), color='cream' if color != 'cream' else 'white', r=0.04)
    box(w, 0.1, h - w / 2 if arch else h, at=(x, y_face - 0.06, 0), color=color, r=0.03, bump=0.004, ns=0.2)
    if arch:
        cyl(w / 2, 0.1, at=(x, y_face - 0.01, h - w / 2), rot=(90, 0, 0), color=color, bev=0.02, sub=1)
    for k in (-0.25, 0.25):
        box(0.03, 0.02, h - w / 2 - 0.2, at=(x + k * w, y_face - 0.12, 0.1), color='wood', r=0.01)
    ball(0.05, at=(x + w * 0.32, y_face - 0.15, 0.95), color='butter')
    box(w + 0.5, 0.7, 0.12, at=(x, y_face - 0.35, 0), color='stoneD', r=0.04)          # 門前台階

def _house(w, d, wall_h, rise, wall, roof, trim, shutter, flower, chimney=True):
    box(w + 0.2, d + 0.2, 0.3, color='stoneD', r=0.06, bump=0.012)               # 基座
    box(w, d, wall_h - 0.3, at=(0, 0, 0.3), color=wall, r=0.08, bump=0.018, ns=0.6)
    _gable_wall(w, d, wall_h, rise, wall)
    _gable_roof(w, d, wall_h, rise, roof)
    for s in (-1, 1):                                                     # 轉角柱
        for t in (-1, 1):
            box(0.2, 0.2, wall_h - 0.3, at=(s * (w / 2 - 0.02), t * (d / 2 - 0.02), 0.3), color=trim, r=0.06)
    yf = -d / 2
    _door(-w * 0.18, yf)
    _window(w * 0.24, 1.25, yf, w=0.85, h=0.95, shutter=shutter, box_color=flower)
    cyl(0.32, 0.1, at=(0, yf - 0.02, wall_h + rise * 0.38), rot=(90, 0, 0), color='white', bev=0.03)   # 圓窗
    cyl(0.24, 0.1, at=(0, yf - 0.06, wall_h + rise * 0.38), rot=(90, 0, 0), color='sky', bev=0.02)
    for s in (-1, 1):                                                     # 側面窗
        _window_side(s * w / 2, 0, 1.3)
    if chimney:
        box(0.55, 0.55, rise * 0.75, at=(w * 0.24, d * 0.18, wall_h + rise * 0.35), color='brick', r=0.06,
            bump=0.01, ns=0.3)
        box(0.68, 0.68, 0.14, at=(w * 0.24, d * 0.18, wall_h + rise * 1.1), color='stoneD', r=0.05)

def _window_side(x_face, y, z, w=0.85, h=0.9):
    s = math.copysign(1, x_face)
    box(0.1, w + 0.16, h + 0.16, at=(x_face + s * 0.03, y, z - 0.08), color='white', r=0.04)
    box(0.06, w, h, at=(x_face + s * 0.07, y, z), color='sky', r=0.03)
    box(0.06, 0.06, h, at=(x_face + s * 0.1, y, z), color='white', r=0.015)

def bld_house_cream():
    _house(5, 5, 3.1, 2.0, 'cream', 'brick', 'woodL', 'sage', 'woodD')

def bld_house_mint():
    _house(5, 5, 3.3, 2.1, 'mint', 'blue', 'white', 'cream', 'terra')

def bld_house_sage():
    _house(4.5, 4.5, 2.9, 1.8, 'sage', 'woodD', 'cream', 'butter', 'cream')

def bld_bakery():
    # 寬 6 × 深 6 × 高 6.5（含煙囪）
    w = d = 6
    wall_h, rise = 3.5, 2.4
    box(w + 0.2, d + 0.2, 0.3, color='stoneD', r=0.06, bump=0.012)
    box(w, d, wall_h - 0.3, at=(0, 0, 0.3), color='#f6e7c8', r=0.08, bump=0.018, ns=0.6)
    box(w + 0.05, d + 0.05, 1.0, at=(0, 0, 0.3), color='terra', r=0.06, bump=0.012)          # 下半磚色
    _gable_wall(w, d, wall_h, rise, '#f6e7c8')
    _gable_roof(w, d, wall_h, rise, 'terra')
    for s in (-1, 1):
        for t in (-1, 1):
            box(0.22, 0.22, wall_h - 0.3, at=(s * (w / 2 - 0.02), t * (d / 2 - 0.02), 0.3), color='woodD', r=0.06)
    yf = -d / 2
    _door(1.6, yf, w=1.1, h=2.1, color='sage')
    box(2.8, 0.14, 1.6, at=(-1.0, yf - 0.03, 0.9), color='woodD', r=0.05)                # 大櫥窗
    box(2.5, 0.08, 1.3, at=(-1.0, yf - 0.08, 1.05), color='sky', r=0.03)
    for x in (-1.0,):
        box(0.07, 0.07, 1.3, at=(x, yf - 0.12, 1.05), color='woodD', r=0.02)
    for i, x in enumerate((-1.9, -1.45, -0.55, -0.1)):                       # 櫥窗裡的麵包
        ball(0.17, at=(x, yf + 0.05, 1.15), scl=(1.3, 0.8, 0.7), color='bread' if i % 2 else 'breadD', seg=12)
    for i in range(7):                                                      # 條紋遮陽棚
        x = -2.4 + (i + 0.5) * (2.8 / 7)
        box(2.8 / 7, 1.0, 0.05, at=(x, yf - 0.5, 2.62), rot=(28, 0, 0), color='pink' if i % 2 else 'white',
            r=0.02, bump=0.004, ns=0.2)
        ball(0.2, at=(x, yf - 0.95, 2.36), scl=(1, 0.15, 0.6), color='pink' if i % 2 else 'white', seg=12)
    box(1.9, 0.12, 0.7, at=(0, yf - 0.05, 2.95), color='woodL', r=0.08)                 # 空白招牌（文字遊戲貼）
    box(1.7, 0.06, 0.5, at=(0, yf - 0.12, 3.05), color='cream', r=0.05)
    for s in (-1, 1):                                                       # 招牌兩側小可頌
        ball(0.1, at=(s * 1.15, yf - 0.1, 3.3), scl=(1.6, 0.8, 0.9), color='bread', seg=12)
        for k in (-1, 1):
            ball(0.065, at=(s * 1.15 + k * 0.16, yf - 0.1, 3.26), scl=(1.2, 0.8, 0.9), rot=(0, k * 30, 0),
                 color='breadD', seg=10)
    cyl(0.35, 0.1, at=(0, yf - 0.02, wall_h + rise * 0.4), rot=(90, 0, 0), color='woodD', bev=0.03)
    cyl(0.26, 0.1, at=(0, yf - 0.06, wall_h + rise * 0.4), rot=(90, 0, 0), color='glowW', kind='glow', bev=0.02)
    for s in (-1, 1):
        _window_side(s * w / 2, -0.8, 1.4)
        _window_side(s * w / 2, 1.2, 1.4)
    cyl(0.38, 2.0, at=(1.6, 1.2, wall_h + 0.9), color='terra', bev=0.06, bump=0.01, seg=20)      # 烤爐煙囪
    cyl(0.46, 0.18, at=(1.6, 1.2, wall_h + 2.85), color='stoneD', bev=0.06, seg=20)
    for k, z in enumerate((6.35, 6.55)):
        ball(0.18 - k * 0.04, at=(1.6 + k * 0.12, 1.2, z - 0.15), color='white', seg=12)

def bld_vega_hut():
    # 寬 2.4 × 深 2.2 × 高 3.8（含屋頂星星），原點在底部中央
    box(2.4, 2.2, 0.15, color='stoneD', r=0.05, bump=0.006)
    lathe([(0, 0), (1.0, 0), (1.0, 2.0), (0, 2.0)], at=(0, 0.05, 0.15), scl=(1.12, 1.0, 1), color='night',
          seg=28, bev=0.06, bump=0.012, ns=0.4)
    lathe([(0, 0), (1.32, 0), (1.25, 0.12), (0.5, 0.85), (0.12, 1.12), (0, 1.15)], at=(0, 0.05, 2.1),
          color='nightD', seg=28, bev=0.04, bump=0.012, ns=0.4)
    cyl(0.04, 0.35, at=(0, 0.05, 3.2), color='butter', bev=0.01)
    star(0.24, 0.11, 0.1, at=(0, 0.05, 3.55), color='glowY')
    for k in range(7):                                                      # 牆上小星點
        a = 3.4 + k * 0.35
        z = 0.6 + (k % 3) * 0.45
        ball(0.035, at=(1.12 * math.cos(a) * 1.02, 0.05 + math.sin(a) * 1.02, z), color='glowW', seg=8, sub=0)
    yf = -0.95
    box(0.8, 0.14, 1.0, at=(-0.35, yf, 0.15), color='woodD', r=0.04)                 # 圓頂門
    cyl(0.4, 0.14, at=(-0.35, yf + 0.07, 1.15), rot=(90, 0, 0), color='woodD', bev=0.03)
    ball(0.04, at=(-0.1, yf - 0.1, 0.75), color='butter')
    cyl(0.26, 0.2, at=(0.62, -0.76, 1.35), rot=(90, 0, 0), color='butter', bev=0.03)   # 圓窗（暖光）
    cyl(0.19, 0.2, at=(0.62, -0.8, 1.35), rot=(90, 0, 0), color='glowW', kind='glow', bev=0.02)
    tube([(0.75, 0.3, 2.45), (0.95, 0.15, 2.85), (1.12, 0.0, 3.25)], 0.12, 'butter', smooth=0,
         radii=[0.75, 0.95, 1.1])                                          # 屋頂望遠鏡
    ball(0.12, at=(1.13, 0.0, 3.27), scl=(1, 1, 0.5), rot=(0, 25, 0), color='sky')
    tube([(0.8, 0.3, 2.4), (0.9, 0.35, 2.2)], 0.035, 'woodD', smooth=0)

def bld_platform():
    # 高台 6 × 6 × 2，樓梯寬 4、長 5、8 階往 −Y，原點在高台底部中央
    box(6, 6, 1.85, color='stone', r=0.1, bump=0.03, ns=0.6)
    box(6.2, 6.2, 0.18, at=(0, 0, 1.82), color='stoneD', r=0.06, bump=0.01)
    rnd = random.Random(7)
    for i in range(16):                                                     # 側面石塊紋
        side = i % 4
        t = rnd.uniform(-2.4, 2.4)
        z = rnd.uniform(0.3, 1.5)
        pos = [(t, -3.02), (3.02, t), (t, 3.02), (-3.02, t)][side]
        box(rnd.uniform(0.5, 0.9), 0.06, rnd.uniform(0.25, 0.4), at=(pos[0], pos[1], z),
            rot=(0, 0, 90 if side % 2 else 0), color='stoneD', r=0.05)
    run_len, n = 5.0, 8
    for k in range(n):
        y0 = -3 - run_len + k * run_len / n
        box(4, -3 - y0 + 0.05, 2 * (k + 1) / n, at=(0, (y0 + (-3 + 0.05)) / 2, 0), color='stone' if k % 2 else 'stoneD',
            r=0.05, bump=0.008, ns=0.3)
    for s in (-1, 1):                                                       # 樓梯扶手
        x = s * 2.05
        pts = []
        for k in range(5):
            y = -7.6 + k * 1.15
            z = min(2.0, 0.25 * (math.floor((y + 8.0) / 0.625) + 1))   # 該位置的階梯高度
            cyl(0.07, 0.85, at=(x, y, z - 0.05), color='woodD', bev=0.02, seg=12)
            pts.append((x, y, z + 0.8))
        tube(pts, 0.06, 'wood', smooth=3)
    for s in (-1, 1):                                                       # 平台欄杆（左右與後側）
        tube([(s * 3.0, -3.0, 2.8), (s * 3.0, 3.0, 2.8), ], 0.06, 'wood', smooth=0)
        for y in (-3.0, -1.0, 1.0, 3.0):
            cyl(0.07, 0.85, at=(s * 3.0, y, 1.98), color='woodD', bev=0.02, seg=12)
    tube([(-3.0, 3.0, 2.8), (3.0, 3.0, 2.8)], 0.06, 'wood', smooth=0)
    for x in (-1.0, 1.0):
        cyl(0.07, 0.85, at=(x, 3.0, 1.98), color='woodD', bev=0.02, seg=12)

def prop_bread_crates():
    # 寬 0.9 × 深 1.4 × 高 1.2：兩層木箱 + 麵包
    def crate(w, d, h, z):
        for t in (-1, 1):
            box(w, 0.05, h, at=(0, t * (d / 2 - 0.025), z), color='wood', r=0.015, bump=0.003, ns=0.1)
            box(0.05, d, h, at=(t * (w / 2 - 0.025), 0, z), color='wood', r=0.015, bump=0.003, ns=0.1)
            box(w + 0.02, 0.06, 0.06, at=(0, t * (d / 2 - 0.02), z + h * 0.55), color='woodD', r=0.015)
        box(w, d, 0.04, at=(0, 0, z), color='woodD', r=0.012)
    crate(0.9, 1.4, 0.42, 0.0)
    for i, y in enumerate((-0.45, -0.15, 0.15, 0.45)):                        # 下層：圓麵包
        ball(0.15, at=(-0.18 + (i % 2) * 0.36, y, 0.38), scl=(1, 1, 0.75), color='bread' if i % 2 else 'breadD',
             bump=0.004, ns=0.06, seg=14)
    crate(0.78, 1.0, 0.36, 0.42)
    for i in range(3):                                                       # 上層：長棍麵包斜插
        x = -0.22 + i * 0.22
        ball(0.075, at=(x, 0.1 - i * 0.05, 0.88), scl=(1, 5.0, 1), rot=(62 - i * 6, 0, 4 + i * 8),
             color='bread' if i != 1 else 'breadD', bump=0.004, ns=0.05, seg=12)

run('Set_Town', [
    ('bld_bakery', bld_bakery), ('bld_house_cream', bld_house_cream), ('bld_house_mint', bld_house_mint),
    ('bld_house_sage', bld_house_sage), ('bld_vega_hut', bld_vega_hut), ('bld_platform', bld_platform),
    ('prop_bread_crates', prop_bread_crates),
])
