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
#  第 6 組｜收集物與裝飾：item_leaf、item_feather、item_glowstone、
#           deco_leaf_wreath、deco_feather_chime、deco_star_lamp、deco_string_lights（共 7 個）
#  收集物在遊戲裡會飄浮旋轉，原點在中心；兩面都有做細節。

def _leaf(at, length, rot, color, vein='woodD'):
    """一片葉子（長軸沿 X），有葉脈和葉柄"""
    M = _M(at, rot)
    ball(length / 2, at=at, scl=(1, 0.55, 0.09), rot=rot, color=color, seg=14, bump=length * 0.01,
         ns=length * 0.25)
    p = lambda x, z=0.0: tuple(M @ Vector((x, 0, z)))
    tube([p(-length * 0.62), p(-length * 0.45), p(0, length * 0.035), p(length * 0.42, 0.0)],
         length * 0.018, vein, smooth=3, radii=[1, 1, 0.8, 0.3])

def item_leaf():
    # 長 0.45：一片秋天落葉，微微捲起
    _leaf((0.02, 0, 0), 0.4, (0, -8, 15), 'orange')
    ball(0.1, at=(0.05, 0.0, 0.012), scl=(1, 0.5, 0.08), rot=(0, -8, 15), color='#e9b04f', seg=10)   # 葉面漸層

def _feather(at, length, rot, vane='white', tip='sky', quill='cream'):
    M = _M(at, rot)
    p = lambda x, y=0.0, z=0.0: tuple(M @ Vector((x, y, z)))
    ball(length * 0.42, at=p(0.04 * length), scl=(1, 0.3, 0.05), rot=rot, color=vane, seg=14)
    ball(length * 0.2, at=p(0.3 * length), scl=(1, 0.55, 0.06), rot=rot, color=tip, seg=12)
    for s in (-1, 1):                                                       # 羽毛分叉的小缺口感
        ball(length * 0.08, at=p(-0.12 * length, s * 0.11 * length, 0), scl=(1, 0.45, 0.05),
             rot=(rot[0], rot[1], rot[2] - s * 30), color=vane, seg=8)
    tube([p(-0.55 * length), p(-0.2 * length, 0, 0.01 * length), p(0.42 * length)], length * 0.014, quill,
         smooth=4, radii=[1.3, 1, 0.4])

def item_feather():
    # 長 0.5：淡藍尖端的白羽毛
    _feather((0, 0, 0), 0.5, (0, 0, 20))

def item_glowstone():
    # 寬 0.4：一大兩小的發光水晶
    lathe([(0, -0.2), (0.12, -0.06), (0.13, 0.06), (0, 0.22)], color='glowM', kind='glow', seg=6, sub=0, bev=0.015)
    lathe([(0, -0.08), (0.06, -0.02), (0.065, 0.04), (0, 0.12)], at=(0.13, 0.02, -0.08), rot=(0, 35, 20),
          color='glowM', kind='glow', seg=6, sub=0, bev=0.01)
    lathe([(0, -0.06), (0.05, -0.015), (0.05, 0.03), (0, 0.09)], at=(-0.12, -0.03, -0.1), rot=(10, -40, 0),
          color='#c9f7ea', kind='glow', seg=6, sub=0, bev=0.01)
    ball(0.1, at=(0, 0, -0.17), scl=(1.4, 1.1, 0.45), color='stoneD', seg=10, bump=0.01, ns=0.08)   # 底部小石座

def deco_leaf_wreath():
    # 直徑 0.8、厚 0.15，原點在背面中心（掛在柱子上，往 −Y 長出）
    torus(0.31, 0.045, at=(0, -0.06, 0), rot=(90, 0, 0), color='woodD', seg=36)
    torus(0.31, 0.03, at=(0, -0.06, 0), rot=(90, 12, 0), color='wood', seg=36)
    cols = ('orange', 'leaf', '#e9b04f', 'brick', 'green', 'orange', '#e9b04f')
    for k in range(16):
        a = k * 2 * math.pi / 16
        x, z = 0.33 * math.cos(a), 0.33 * math.sin(a)
        _leaf((x, -0.1 - (k % 2) * 0.015, z), 0.17, (90, -(math.degrees(a) + 60), 0),
              cols[k % len(cols)])
    for k in range(5):                                                      # 小莓果
        a = k * 1.25 + 0.3
        ball(0.025, at=(0.27 * math.cos(a), -0.13, 0.27 * math.sin(a)), color='rose', seg=8)
    for s in (-1, 1):                                                       # 底部蝴蝶結
        ball(0.075, at=(s * 0.07, -0.13, -0.33), scl=(1, 0.35, 0.65), rot=(0, s * 20, 0), color='pink')
        tube([(s * 0.02, -0.13, -0.35), (s * 0.06, -0.135, -0.43), (s * 0.04, -0.13, -0.39 - 0.1)], 0.018, 'pink',
             smooth=3)
    ball(0.03, at=(0, -0.14, -0.33), color='rose')

def deco_feather_chime():
    # 直徑 0.5、高 0.9，原點在頂部掛點（整個往 −Z 垂下）
    torus(0.03, 0.008, at=(0, 0, -0.03), rot=(90, 0, 0), color='woodD', seg=12)
    for k in range(3):                                                      # 吊繩
        a = k * 2.094
        tube([(0, 0, -0.06), (0.22 * math.cos(a), 0.22 * math.sin(a), -0.2)], 0.004, 'woodD', smooth=0)
    torus(0.22, 0.018, at=(0, 0, -0.2), color='wood', seg=32)
    ball(0.035, at=(0, 0, -0.06), color='butter')
    for k in range(6):
        a = k * math.pi / 3 + 0.3
        x, y = 0.22 * math.cos(a), 0.22 * math.sin(a)
        L = 0.22 + (k % 3) * 0.08
        tube([(x, y, -0.2), (x, y, -0.2 - L)], 0.004, 'cream', smooth=0)
        ball(0.022, at=(x, y, -0.2 - L * 0.45), color=('mint', 'pink', 'butter')[k % 3], seg=8)
        _feather((x, y, -0.2 - L - 0.11), 0.22, (0, 90, math.degrees(a)),
                 vane='white', tip=('sky', 'lav', 'mint')[k % 3])
    ball(0.045, at=(0, 0, -0.42), color='glowM', kind='glow', seg=12)
    tube([(0, 0, -0.06), (0, 0, -0.38)], 0.004, 'cream', smooth=0)

def deco_star_lamp():
    # 寬 0.4、高 1.1：石座 + 木柱 + 發光石燈籠 + 星星頂飾
    ball(0.2, at=(0, 0, 0.1), scl=(1, 1, 0.55), color='stoneD', seg=12, bump=0.015, ns=0.12, jitter=0.08)
    cyl(0.17, 0.08, at=(0, 0, 0.17), color='stone', bev=0.02, seg=16)
    cyl(0.045, 0.5, at=(0, 0, 0.24), color='woodD', bev=0.01, seg=10)
    cyl(0.13, 0.04, at=(0, 0, 0.72), color='woodD', bev=0.012, seg=16)
    for k in range(5):
        a = k * 2 * math.pi / 5
        cyl(0.012, 0.2, at=(0.11 * math.cos(a), 0.11 * math.sin(a), 0.76), color='woodD', bev=0.004, seg=6)
    lathe([(0, -0.09), (0.07, -0.03), (0.075, 0.03), (0, 0.1)], at=(0, 0, 0.86), color='glowM', kind='glow',
          seg=6, sub=0, bev=0.01)
    cyl(0.14, 0.04, at=(0, 0, 0.96), r2=0.1, color='woodD', bev=0.012, seg=16)
    star(0.07, 0.033, 0.03, at=(0, 0, 1.06), color='glowY')

def deco_string_lights():
    # 長 10、中間下垂 0.55，原點在左端掛點，往 +X 延伸
    sag = lambda x: -0.55 * (1 - ((x - 5) / 5) ** 2)
    tube([(x, 0, sag(x)) for x in [i * 0.5 for i in range(21)]], 0.012, 'iron', smooth=2)
    for s in (0, 10):
        ball(0.04, at=(s, 0, 0), color='iron', seg=8)
    cols = ('glowY', 'pink', 'glowM', 'glowW')
    for i in range(1, 20):
        x = i * 0.5
        z = sag(x)
        cyl(0.025, 0.05, at=(x, 0, z - 0.06), color='iron', bev=0.008, seg=8)
        ball(0.045, at=(x, 0, z - 0.1), scl=(1, 1, 1.25), color=cols[i % 4], kind='glow', seg=10)

run('Set_Collect', [
    ('item_leaf', item_leaf), ('item_feather', item_feather), ('item_glowstone', item_glowstone),
    ('deco_leaf_wreath', deco_leaf_wreath), ('deco_feather_chime', deco_feather_chime),
    ('deco_star_lamp', deco_star_lamp), ('deco_string_lights', deco_string_lights),
])
