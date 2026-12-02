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
BAKE_AO = True   # 把角落、縫隙的陰影烘進頂點顏色（看起來更像迷你模型；大型物件要多等幾秒）
AO_DIST = 1.2    # 陰影影響距離（公尺）
AO_STRENGTH = 0.55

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
MOVES = []          # 這一棟的可動零件（門、百葉窗）
_GROUP = None       # 目前正在做的可動零件；None = 固定不動的部分
SPOTS = []          # 道具擺放點（遊戲載入時在這些位置放上獨立的道具 GLB）
EXTRAS = {}         # 寫在 GLB 根物件上的額外資訊（例如道具的接觸陰影半徑）

def spot(prop, at, rz=0.0, s=1.0):
    """記下一個道具擺放點：prop = 道具名稱（例如 'pot_lemon'），at = 位置，rz = 朝向角，s = 縮放"""
    SPOTS.append((prop, tuple(at), float(rz), float(s)))

class movable:
    """把 with 區塊裡做出來的零件變成一個「可動零件」，匯出成建築底下的子物件（原點在轉軸上）。
       mode = 'toggle'：在兩個狀態之間轉（門、百葉窗），swing = 轉幾度，state = 匯出時的狀態
              'sway'  ：來回擺動（吊牌、拉繩），swing = 擺幅（度）
              'spin'  ：持續或隨風轉動（風向標、觀星塔圓頂），swing = 每秒幾度
       axis = 轉軸方向（Blender 座標，預設垂直）。資訊會寫進 GLB，three.js 從 userData 讀取。"""
    def __init__(self, kind, pivot, swing=80.0, state='closed', mode='toggle', axis=(0, 0, 1)):
        self.kind, self.pivot, self.swing, self.state = kind, tuple(pivot), float(swing), state
        L = math.sqrt(sum(c * c for c in axis)) or 1.0
        self.mode, self.axis = mode, tuple(c / L for c in axis)
        self.name = '%s%d' % (kind, sum(1 for m in MOVES if m.kind == kind))
        MOVES.append(self)

    def __enter__(self):
        global _GROUP
        self.prev, _GROUP = _GROUP, self
        return self

    def __exit__(self, *a):
        global _GROUP
        _GROUP = self.prev
        return False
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

def _finish_part(o, M, color, kind, bev, bseg, sub, simple, bump, ns, smooth=True):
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
    PARTS.append((o, C(color), kind, smooth, _GROUP))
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
    r = min(r, 0.45 * min(sx, sy, sz))

    def steps(s):
        """沿一個軸的切分位置（0～1）：靠邊多一圈支撐線，讓圓角只影響邊緣、大面保持平整"""
        n = max(1, min(24, int(round(s / cell * DETAIL)))) if bump > 0 else 1
        t = [i / n for i in range(n + 1)]
        e = min(r * 1.6, s * 0.3) / s if r > 0 else 0
        if e > 0:
            t = sorted(set([round(x, 6) for x in t + [e, 1 - e]]))
        return t
    tx, ty, tz = steps(sx), steps(sy), steps(sz)

    def grid(o, u, v, tu, tv):
        rows = [[bm.verts.new(o + u * a + v * b) for a in tu] for b in tv]
        for j in range(len(tv) - 1):
            for i in range(len(tu) - 1):
                bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))

    grid(V((-hx, -hy, 0)), V((sx, 0, 0)), V((0, 0, sz)), tx, tz)
    grid(V((-hx, hy, 0)), V((sx, 0, 0)), V((0, 0, sz)), tx, tz)
    grid(V((-hx, -hy, 0)), V((0, sy, 0)), V((0, 0, sz)), ty, tz)
    grid(V((hx, -hy, 0)), V((0, sy, 0)), V((0, 0, sz)), ty, tz)
    grid(V((-hx, -hy, 0)), V((sx, 0, 0)), V((0, sy, 0)), tx, ty)
    grid(V((-hx, -hy, sz)), V((sx, 0, 0)), V((0, sy, 0)), tx, ty)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    ns = ns or max(0.05, min(1.0, max(sx, sy, sz) * 0.3))
    return _finish_part(_new_obj('box', bm), _M(at, rot), color, kind, r, bseg, 0, False, bump, ns, smooth=r > 0)

def lathe(prof, at=(0, 0, 0), rot=(0, 0, 0), scl=(1, 1, 1), color='cream', seg=24, bev=0.0, sub=1,
          bump=0.0, ns=None, kind='clay', closed=False, jitter=0.0, seed=1, wave=None):
    """旋轉體（wave=(褶數, 深度) 會做出波浪褶，例如燈罩）。prof = [(半徑, 高度), ...] 由下往上、由外往內都可"""
    seg = max(5, int(round(seg * DETAIL)))
    rnd = random.Random(seed)
    jit = [1 + rnd.uniform(-jitter, jitter) for _ in range(seg)]
    if wave:
        jit = [j * (1 + wave[1] * math.cos(wave[0] * 2 * math.pi * i / seg)) for i, j in enumerate(jit)]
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
    e = min(bev * 1.6, r * 0.3)
    prof = [(0, 0)] + ([(r - e, 0)] if bev > 0 else []) + [(r + (r2 - r) * k / n, h * k / n) for k in range(n + 1)]
    if r2 < 1e-6:
        prof = prof[:-1] + [(0, h)]
    else:
        prof += ([(r2 - min(bev * 1.6, r2 * 0.3), h)] if bev > 0 else []) + [(0, h)]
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
    return _finish_part(_new_obj('prism', bm), _M(at, rot), color, kind, bev, 2, 0, False, bump, ns or 0.3,
                        smooth=False)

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
    for o, *_ in PARTS:
        try:
            _remove_obj(o)
        except Exception:
            pass
    PARTS.clear()

def _bake_ao(bm, cl, skip):
    """用光線投射估算每個頂點被周圍遮住的程度，把顏色壓暗"""
    try:
        from mathutils.bvhtree import BVHTree
    except Exception:
        return
    bm.normal_update()
    tree = BVHTree.FromBMesh(bm)
    n_rays = max(6, int(10 * DETAIL))
    dirs = []
    for i in range(n_rays):                        # 餘弦分布的半球方向
        u = (i + 0.5) / n_rays
        a = i * 2.39996
        rr = math.sqrt(u)
        dirs.append((rr * math.cos(a), rr * math.sin(a), math.sqrt(max(0.0, 1 - u))))
    for v in bm.verts:
        if v.index in skip:
            continue
        nrm = v.normal
        if nrm.length < 0.5:
            continue
        t = nrm.orthogonal().normalized()
        b = nrm.cross(t)
        o = v.co + nrm * 0.006
        hit = 0
        for x, y, z in dirs:
            if tree.ray_cast(o, t * x + b * y + nrm * z, AO_DIST)[0] is not None:
                hit += 1
        k = 1 - AO_STRENGTH * (hit / n_rays) ** 1.2
        c = v[cl]
        v[cl] = (c[0] * k, c[1] * k, c[2] * k, 1.0)

def _merge(parts, name, origin=None):
    """把一組零件合成一個物件（上色、材質、環境光遮蔽）。origin = 物件原點的世界座標"""
    dg = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new()
    mats = []
    cl = None
    skip = set()
    shift = Matrix.Translation(-Vector(origin)) if origin else Matrix()
    for o, col, kind, smooth in parts:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        me.transform(shift @ o.matrix_world)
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
            k = 1 + 0.05 * noise.noise((shift.inverted() @ v.co) * 3.0)      # 黏土手捏的深淺斑駁
            v[cl] = (col[0] * k, col[1] * k, col[2] * k, 1.0)
            if kind in ('glow', 'glass'):
                skip.add(i)
        for i in range(nf, len(bm.faces)):
            f = bm.faces[i]
            f.material_index = mi
            f.smooth = smooth
    bm.verts.index_update()
    if BAKE_AO and cl is not None:
        _bake_ao(bm, cl, skip)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    try:
        me.color_attributes.active_color = me.color_attributes['Col']
    except Exception:
        pass
    obj = bpy.data.objects.new(name, me)
    COLL.objects.link(obj)
    return obj

def finish(name):
    """固定部分合成一個物件；每個可動零件各自合成，當成它的子物件（原點在轉軸上）"""
    bpy.context.view_layer.update()
    groups = {}
    for o, col, kind, smooth, grp in PARTS:
        groups.setdefault(grp, []).append((o, col, kind, smooth))
    old = bpy.data.objects.get(name)
    if old:
        for c in list(old.children):
            _remove_obj(c)
        _remove_obj(old)
    obj = _merge(groups.pop(None, []), name)
    for g in MOVES:
        if g not in groups:
            continue
        child = _merge(groups[g], name + '_' + g.name, g.pivot)
        child.parent = obj
        child.location = g.pivot
        child['move'] = g.kind
        child['mode'] = g.mode
        child['swing'] = g.swing
        child['state'] = g.state
        ax = g.axis
        child['axis'] = [ax[0], ax[2], -ax[1]]           # 換成 three.js 座標（Y 朝上）
    for i, (prop, at, rz, sc) in enumerate(SPOTS):
        e = bpy.data.objects.new('%s_spot%d' % (name, i), None)
        e.empty_display_type = 'PLAIN_AXES'
        e.empty_display_size = 0.3
        COLL.objects.link(e)
        e.parent = obj
        e.location = at
        e.rotation_euler = (0, 0, math.radians(rz))
        e.scale = (sc, sc, sc)
        e['prop'] = prop
    for k, v in EXTRAS.items():
        obj[k] = v
    _clear_parts()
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
    for c in obj.children:
        c.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.export_scene.gltf(filepath=os.path.join(folder, obj.name + '.glb'),
                              export_format='GLB', use_selection=True, export_apply=True, export_extras=True)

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
            MOVES.clear()
            SPOTS.clear()
            EXTRAS.clear()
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

# =================== 地中海建築零件包 ===================
PAL.update(
    stucco='#f1dfc0', trim='#f7ecd8', lime='#dcc8a4', limeD='#c4ad86',
    tile1='#c86a4a', tile2='#b95c3f', tile3='#d47d57', tileD='#9c4c35', tileR='#a9533a',
    shutter='#6e4a35', shutterL='#86603f', ironM='#3a3433', canvas='#fbf3e2', canvasB='#e6cfa2',
    potT='#c9714f', potD='#a95a3d', fol='#7f9a4f', folD='#62803f', folL='#9bb65e',
    flP='#e77fa0', flR='#d9534f', flW='#fff4f0', flM='#c86fb5', bougain='#e0569a', lemon='#f4d34a', flowY='#f2c94c', crust='#c9883f', crustD='#a9672c', crumb='#f4dfb3', flour='#f7f1e6', wickerD='#a77c48', kraft='#c9a477',
    clothR='#d9564f', clothW='#f7efe3', bread='#dc9d55', breadL='#f2cd8e', breadD='#b5743c', wicker='#c9a26a', parcel='#c99a63', twine='#efe2c4',
    soil='#5a4232', lav='#9b85c9', lavDry='#a59fae', folDD='#4a6532', oliveG='#6f8a58', oliveL='#8c9f6c', oliveD='#4f6440', lavG='#9aa58f', leafAu='#c9a24a', leafRd='#b0573c',
    floorT='#d39a72', floorC='#ecdcc0', winG='#6f7f86', warm='#f0c27a',
)

def _vadd(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
def _vsub(a, b): return (a[0] - b[0], a[1] - b[1], a[2] - b[2])
def _vmul(a, k): return (a[0] * k, a[1] * k, a[2] * k)
def _cross(a, b): return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def _len(a): return math.sqrt(a[0] ** 2 + a[1] ** 2 + a[2] ** 2)
def _norm(a):
    l = _len(a) or 1.0
    return (a[0] / l, a[1] / l, a[2] / l)

def frame_matrix(origin, ydir, up=(0, 0, 1)):
    """建立一個本地座標：本地 +Y 指向 ydir，本地 +Z 盡量朝上"""
    y = _norm(ydir)
    x = _cross(y, up)
    x = _norm(x) if _len(x) > 1e-6 else (1.0, 0.0, 0.0)
    z = _cross(x, y)
    o = origin
    return Matrix(((x[0], y[0], z[0], o[0]), (x[1], y[1], z[1], o[1]), (x[2], y[2], z[2], o[2]), (0, 0, 0, 1)))

# ---------- 批次零件：很多小零件合成一個網格，生成速度快、面數省 ----------
class Batch:
    def __init__(self, color, kind='clay', bev=0.0, bseg=1, sub=0, smooth=False):
        self.grp = _GROUP                  # 建立時所在的可動零件，合成時要放回同一組
        self.bm = bmesh.new()
        self.color, self.kind, self.bev, self.bseg, self.sub, self.smooth = color, kind, bev, bseg, sub, smooth
        self.n = 0

    def _add(self, verts, faces, M):
        vs = [self.bm.verts.new(M @ Vector(v)) for v in verts]
        for f in faces:
            try:
                self.bm.faces.new([vs[i] for i in f])
            except ValueError:
                pass
        self.n += 1

    def box(self, sx, sy, sz, at=(0, 0, 0), rot=(0, 0, 0), M=None):
        hx, hy = sx / 2, sy / 2
        V = [(-hx, -hy, 0), (hx, -hy, 0), (hx, hy, 0), (-hx, hy, 0),
             (-hx, -hy, sz), (hx, -hy, sz), (hx, hy, sz), (-hx, hy, sz)]
        F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        self._add(V, F, (M or Matrix()) @ _M(at, rot))

    def cyl(self, r, h, at=(0, 0, 0), rot=(0, 0, 0), seg=8, r2=None, M=None):
        r2 = r if r2 is None else r2
        V = [(0, 0, 0), (0, 0, h)]
        V += [(r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), 0) for i in range(seg)]
        V += [(r2 * math.cos(2 * math.pi * i / seg), r2 * math.sin(2 * math.pi * i / seg), h) for i in range(seg)]
        F = []
        for i in range(seg):
            j = (i + 1) % seg
            F += [(0, 2 + j, 2 + i), (1, 2 + seg + i, 2 + seg + j), (2 + i, 2 + j, 2 + seg + j, 2 + seg + i)]
        self._add(V, F, (M or Matrix()) @ _M(at, rot))

    def blob(self, r, at=(0, 0, 0), scl=(1, 1, 1), rot=(0, 0, 0), seg=6, M=None):
        n = max(2, seg // 2)
        V = [(0, 0, -r)]
        for k in range(1, n):
            ph = math.pi * k / n
            V += [(r * math.sin(ph) * math.cos(2 * math.pi * i / seg), r * math.sin(ph) * math.sin(2 * math.pi * i / seg),
                   -r * math.cos(ph)) for i in range(seg)]
        V.append((0, 0, r))
        top = len(V) - 1
        F = []
        for i in range(seg):
            j = (i + 1) % seg
            F.append((0, 1 + j, 1 + i))
            F.append((top, 1 + (n - 2) * seg + i, 1 + (n - 2) * seg + j))
            for k in range(n - 2):
                a, b = 1 + k * seg, 1 + (k + 1) * seg
                F.append((a + i, a + j, b + j, b + i))
        self._add(V, F, (M or Matrix()) @ _M(at, rot, scl))

    def leaf(self, L, W, M, curl=0.25, fold=0.18, th=0.006, shape='leaf'):
        """一片葉子（或花瓣）：沿本地 +Y 長 L、寬 W，葉面朝本地 +Z。
           細分網格：中肋隆起、葉緣微翹、葉尖下垂。shape = leaf（尖葉）/ narrow（橄欖葉）/ round（常春藤）/ petal（花瓣）"""
        R = max(5, int(round(7 * DETAIL)))
        cols = (-1.0, -0.55, 0.0, 0.55, 1.0)
        def half_w(t):
            if shape == 'petal':
                return W * 0.5 * math.sin(math.pi * min(1.0, t ** 0.55)) ** 0.7
            if shape == 'round':
                return W * 0.5 * math.sin(math.pi * t) ** 0.6 * (1.05 - 0.2 * t)
            k = 0.42 if shape == 'narrow' else 0.5
            return W * k * math.sin(math.pi * t ** 0.85) ** 0.9
        def z_at(t, c):
            return (-curl * L * 0.75 * t * t                       # 葉尖下垂
                    + fold * W * 0.35 * (1 - abs(c)) * math.sin(math.pi * t)   # 中肋隆起
                    + fold * W * 0.12 * c * c * math.sin(math.pi * t))         # 葉緣微翹
        top = [(0.0, 0.0, 0.0)]
        rows = []
        for r_ in range(1, R):
            t = r_ / R
            hw = half_w(t)
            rows.append([len(top) + k for k in range(len(cols))])
            for c in cols:
                top.append((c * hw, t * L, z_at(t, c)))
        top.append((0.0, L, z_at(1.0, 0)))
        tip = len(top) - 1
        n = len(top)
        F = []
        for k in range(len(cols) - 1):
            F.append((0, rows[0][k + 1], rows[0][k]))
            F.append((tip, rows[-1][k], rows[-1][k + 1]))
        for A, B in zip(rows, rows[1:]):
            for k in range(len(cols) - 1):
                F.append((A[k], A[k + 1], B[k + 1], B[k]))
        V = top + [(x, y, z - th) for x, y, z in top]
        F += [tuple(v + n for v in reversed(f)) for f in F]
        loop = [0] + [r[0] for r in rows] + [tip] + [r[-1] for r in reversed(rows)]
        for k in range(len(loop)):
            p, q = loop[k], loop[(k + 1) % len(loop)]
            F.append((p, p + n, q + n, q))
        self._add(V, F, M)

    def tile(self, L, r, M, taper=0.85, t=0.022, n=5):
        """一片筒瓦：沿本地 +Y 長 L，往 +Z 拱起"""
        V = []
        for e, rr in ((0.0, r), (L, r * taper)):
            V += [(rr * math.cos(math.pi * i / n), e, rr * math.sin(math.pi * i / n)) for i in range(n + 1)]
            V += [((rr - t) * math.cos(math.pi * i / n), e, (rr - t) * math.sin(math.pi * i / n)) for i in range(n + 1)]
        m = n + 1
        o0, i0, o1, i1 = 0, m, 2 * m, 3 * m
        F = []
        for i in range(n):
            F.append((o0 + i, o0 + i + 1, o1 + i + 1, o1 + i))
            F.append((i0 + i, i1 + i, i1 + i + 1, i0 + i + 1))
            F.append((o0 + i, i0 + i, i0 + i + 1, o0 + i + 1))
            F.append((o1 + i, o1 + i + 1, i1 + i + 1, i1 + i))
        for i in (0, n):
            F.append((o0 + i, o1 + i, i1 + i, i0 + i))
        self._add(V, F, M)

    def done(self):
        if self.n == 0:
            self.bm.free()
            return None
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces[:])
        global _GROUP
        keep, _GROUP = _GROUP, self.grp
        try:
            return _finish_part(_new_obj('batch', self.bm), Matrix(), self.color, self.kind, self.bev, self.bseg,
                                self.sub, False, 0, 0.3, smooth=self.smooth)
        finally:
            _GROUP = keep

_BATS = {}
def bat(key, color=None, **kw):
    """取得（或建立）一組批次零件，例如 bat('iron', 'ironM')"""
    k = (id(_GROUP), key)                  # 可動零件用自己的一組批次，才不會和牆黏在一起
    if k not in _BATS:
        _BATS[k] = Batch(color or key, **kw)
    return _BATS[k]

def bats_done():
    for b in _BATS.values():
        b.done()
    _BATS.clear()

def foliage():  return bat('fol', 'fol', sub=1, smooth=True)
def foliageD(): return bat('folD', 'folD', sub=1, smooth=True)
def foliageL(): return bat('folL', 'folL', sub=1, smooth=True)
def flowers(c): return bat('fl_' + c, c, sub=1, smooth=True)
def iron():     return bat('iron', 'ironM', bev=0.004, smooth=False)
def stone():    return bat('stone', 'lime', bev=0.018, bseg=2, smooth=False)

# ---------- 牆 ----------
class Wall:
    """一面牆。沿本地 X 從 0 到 length；外牆面在本地 y = 0、朝本地 −Y；牆身往 +Y 長 th。
       start = 外牆面起點（底部）的世界座標，rz = 牆的方向角"""
    def __init__(self, start, rz, length, h, th=0.3):
        self.M = _M(start, (0, 0, rz))
        self.rz, self.L, self.h, self.th, self.z0 = rz, length, h, th, start[2]

    def P(self, x, z, out=0.0):
        """牆上一點：x 沿牆、z 從牆底算起、out 往外為正"""
        return tuple(self.M @ Vector((x, -out, z)))

    def R(self, rx=0.0, ry=0.0):
        return (rx, ry, self.rz)

def build_wall(W, openings, color='stucco', r=0.012):
    """依開口清單蓋牆：拱形開口 dict(x, w, zb, h, arch=True)，方形開口 arch=False"""
    th = W.th
    cur = 0.0
    for o in sorted(openings, key=lambda o: o['x']):
        x0, x1 = o['x'] - o['w'] / 2, o['x'] + o['w'] / 2
        if x0 - cur > 0.01:
            box(x0 - cur, th, W.h, at=W.P((cur + x0) / 2, 0, -th / 2), rot=W.R(), color=color, r=r)
        if o['zb'] > 0.01:
            box(o['w'], th, o['zb'], at=W.P(o['x'], 0, -th / 2), rot=W.R(), color=color, r=r)
        top_open = o['zb'] + o['h']
        if o.get('arch', True):
            R_ = o['w'] / 2
            spring = top_open - R_
            H = W.h - spring
            n = max(8, int(14 * DETAIL))
            pts = [(-R_, H), (-R_, 0)] + [(R_ * math.cos(math.pi * (1 - i / n)), R_ * math.sin(math.pi * (1 - i / n)))
                                          for i in range(1, n)] + [(R_, 0), (R_, H)]
            prism(pts, th, at=W.P(o['x'], spring, -th / 2), rot=W.R(), color=color, bev=r)
        elif W.h - top_open > 0.01:
            box(o['w'], th, W.h - top_open, at=W.P(o['x'], top_open, -th / 2), rot=W.R(), color=color, r=r)
        cur = x1
    if W.L - cur > 0.01:
        box(W.L - cur, th, W.h, at=W.P((cur + W.L) / 2, 0, -th / 2), rot=W.R(), color=color, r=r)

def arch_surround(W, x, w, zb, h, rad=0.07, key=True):
    """拱門外框石雕線腳 + 拱心石"""
    R_ = w / 2
    spring = zb + h - R_
    n = 16
    pts = [W.P(x - R_ - rad * 0.4, zb, 0.02), W.P(x - R_ - rad * 0.4, spring, 0.02)]
    pts += [W.P(x - (R_ + rad * 0.4) * math.cos(math.pi * i / n), spring + (R_ + rad * 0.4) * math.sin(math.pi * i / n), 0.02)
            for i in range(1, n)]
    pts += [W.P(x + R_ + rad * 0.4, spring, 0.02), W.P(x + R_ + rad * 0.4, zb, 0.02)]
    tube(pts, rad, 'lime', smooth=0)
    if key:
        stone().box(0.26, 0.12, 0.32, at=W.P(x, spring + R_ - 0.06, 0.02), rot=W.R())
    for s in (-1, 1):                                                       # 拱腳石
        stone().box(0.3, 0.1, 0.14, at=W.P(x + s * (R_ + 0.05), spring - 0.07, 0.03), rot=W.R())

def shutter_pair(W, x, w, zb, h, open_=True, color='shutter', slat='shutterL'):
    """一對木製百葉窗（打開貼在牆上），葉片是斜的；color／slat 可以換成別的顏色"""
    sw = w / 2 + 0.04
    for s in (-1, 1):
        cx = x + s * (w / 2 + sw / 2 + 0.04)
        # 可動：鉸鏈在靠窗那一邊；匯出時是打開貼牆的，轉 ∓178° 會關起來蓋住窗
        with movable('shutter', W.P(x + s * (w / 2 + 0.04), zb, 0.06), swing=-s * 178, state='open'):
            B = bat('shutter_' + color, color, bev=0.006, smooth=False)
            S = bat('slat_' + slat, slat, smooth=False)
            for dx, ww in ((-sw / 2 + 0.035, 0.07), (sw / 2 - 0.035, 0.07)):
                B.box(ww, 0.05, h, at=W.P(cx + dx, zb, 0.035), rot=W.R())
            for zz in (0.0, h - 0.07, h * 0.5 - 0.035):
                B.box(sw, 0.05, 0.07, at=W.P(cx, zb + zz, 0.035), rot=W.R())
            n = int((h - 0.14) / 0.075)
            for k in range(n):
                z = zb + 0.08 + k * (h - 0.16) / n
                S.box(sw - 0.1, 0.07, 0.012, at=W.P(cx, z, 0.03), rot=W.R(35))
        iron().box(0.04, 0.03, 0.06, at=W.P(x + s * (w / 2 + 0.02), zb + h * 0.25, 0.02), rot=W.R())
        iron().box(0.04, 0.03, 0.06, at=W.P(x + s * (w / 2 + 0.02), zb + h * 0.75, 0.02), rot=W.R())

def window(W, x, w, zb, h, arch=False, shutters=True, glass='winG', lit=False, sill=True, flowerbox=None, seed=0,
           sh_col='shutter', sh_slat='shutterL'):
    """裝在牆開口裡的窗：凹進去的玻璃 + 窗框格條 + 石窗台／過梁 + 百葉窗 + 花台。lit=True 玻璃透出暖光"""
    th = W.th
    F = bat('frame', 'trim', bev=0.006, smooth=False)
    kind = 'glow' if lit else 'clay'
    col = 'warm' if lit else glass
    G = bat('glass_%s_%s' % (col, kind), col, kind=kind, smooth=False)
    depth = th * 0.55
    if arch:
        R_ = w / 2
        spring = zb + h - R_
        G.box(w, 0.04, spring - zb, at=W.P(x, zb, -depth), rot=W.R())
        G.cyl(R_, 0.04, at=W.P(x, spring, -depth + 0.02), rot=(90, 0, W.rz), seg=20)
        F.box(0.05, 0.06, h - 0.03, at=W.P(x, zb, -depth + 0.04), rot=W.R())
        F.box(w, 0.06, 0.05, at=W.P(x, spring, -depth + 0.04), rot=W.R())
        sh = spring - zb + 0.15
    else:
        G.box(w, 0.04, h, at=W.P(x, zb, -depth), rot=W.R())
        F.box(0.05, 0.06, h, at=W.P(x, zb, -depth + 0.04), rot=W.R())
        F.box(w, 0.06, 0.05, at=W.P(x, zb + h * 0.55, -depth + 0.04), rot=W.R())
        stone().box(w + 0.24, 0.08, 0.16, at=W.P(x, zb + h, 0.02), rot=W.R())        # 石過梁
        sh = h
    for sgn in (-1, 1):                                                     # 內框
        F.box(0.06, depth, sh if arch else h, at=W.P(x + sgn * (w / 2 - 0.03), zb, -depth / 2), rot=W.R())
    if sill:
        stone().box(w + 0.22, 0.2, 0.08, at=W.P(x, zb - 0.06, 0.06), rot=W.R())
    if shutters:
        shutter_pair(W, x, w, zb, sh, color=sh_col, slat=sh_slat)
    if flowerbox:
        flower_box(W, x, w + 0.1, zb - 0.28, flowerbox, seed)

# ---------- 屋頂 ----------
def hip_roof(cx, cy, w, d, z, pitch=26.0, over=0.45, tile_w=0.3, tile_l=0.42, seed=1):
    """四坡屋頂 + 一片片筒瓦 + 斜脊與屋脊蓋瓦。w 必須 ≥ d（屋脊沿 X）。z = 牆頂高度"""
    t = math.tan(math.radians(pitch))
    W2, D2 = w / 2 + over, d / 2 + over
    rl = W2 - D2
    ze = z - over * t
    zr = ze + D2 * t
    # 屋頂實體（瓦片底下的深色底板）
    bm = bmesh.new()
    P = [(-W2, -D2, ze - 0.12), (W2, -D2, ze - 0.12), (W2, D2, ze - 0.12), (-W2, D2, ze - 0.12),
         (-W2, -D2, ze), (W2, -D2, ze), (W2, D2, ze), (-W2, D2, ze), (-rl, 0, zr), (rl, 0, zr)]
    v = [bm.verts.new((p[0] + cx, p[1] + cy, p[2])) for p in P]
    for f in ((0, 3, 2, 1), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7),
              (4, 5, 9, 8), (6, 7, 8, 9), (5, 6, 9), (7, 4, 8)):
        bm.faces.new([v[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    _finish_part(_new_obj('roof', bm), Matrix(), 'tileD', 'clay', 0.02, 1, 0, False, 0, 0.3, smooth=False)
    # 瓦片
    rnd = random.Random(seed)
    B = [bat('tile1', 'tile1', smooth=True), bat('tile2', 'tile2', smooth=True), bat('tile3', 'tile3', smooth=True)]
    cp = math.cos(math.radians(pitch))
    sp = math.sin(math.radians(pitch))
    S = D2 / cp                                       # 坡長
    lift = 0.035
    tilt = math.degrees(math.atan2(lift, tile_l))
    for phi, half in ((0, W2), (90, D2), (180, W2), (270, D2)):
        Rz = _M((cx, cy, 0), (0, 0, phi))
        e = D2 if phi in (0, 180) else W2
        s = 0.0
        while s < S - 0.12:
            hw = half - (s + tile_l * 0.5) * cp - 0.03
            if hw < tile_w * 0.5:
                break
            n = int(2 * hw / tile_w)
            x0 = -n * tile_w / 2 + tile_w / 2
            for i in range(n):
                x = x0 + i * tile_w + rnd.uniform(-0.01, 0.01)
                Pl = (x, -e + s * cp, ze + s * sp + lift)
                M = Rz @ _M(Pl, (pitch - tilt + rnd.uniform(-1.2, 1.2), 0, rnd.uniform(-1.5, 1.5)))
                rnd.choice(B).tile(tile_l, tile_w * 0.5, M)
            s += tile_l * 0.8
    # 斜脊、屋脊蓋瓦
    RB = bat('ridge', 'tileR', smooth=True)
    def cap_line(a, b, step=0.36):
        L = _len(_vsub(b, a))
        d = _norm(_vsub(b, a))
        k = 0.0
        while k < L - 0.05:
            p = _vadd(a, _vmul(d, k))
            RB.tile(step * 1.15, 0.12, frame_matrix(_vadd(p, (0, 0, 0.05)), d))
            k += step
    corners = [(-W2, -D2), (W2, -D2), (W2, D2), (-W2, D2)]
    ends = [(-rl, 0), (rl, 0), (rl, 0), (-rl, 0)]
    for (x, y), (ex, ey) in zip(corners, ends):
        cap_line((x + cx, y + cy, ze), (ex + cx, ey + cy, zr))
    if rl > 0.05:
        cap_line((-rl + cx, cy, zr), (rl + cx, cy, zr))
    for ex in (-rl, rl):
        ball(0.13, at=(ex + cx, cy, zr + 0.1), scl=(1, 1, 0.7), color='tileR', seg=10)
    return zr

def chimney(x, y, z0, h, w=0.6):
    box(w, w, h, at=(x, y, z0), color='stucco', r=0.03)
    box(w + 0.12, w + 0.12, 0.1, at=(x, y, z0 + h), color='lime', r=0.02)
    lathe([(0, 0), (0.17, 0), (0.2, 0.25), (0.23, 0.27), (0.23, 0.32), (0.18, 0.32), (0.17, 0.3), (0, 0.3)],
          at=(x, y, z0 + h + 0.1), color='potT', seg=18, bev=0.01)

# ---------- 鐵欄杆、燈、遮陽棚 ----------
def railing(p0, p1, h=1.0, spacing=0.13, rings=True):
    """直線鐵欄杆，p0、p1 是底部兩端的世界座標"""
    I = iron()
    d = _vsub(p1, p0)
    L = _len(d)
    u = _norm(d)
    rz = math.degrees(math.atan2(u[1], u[0]))
    for zz, rr in ((h, 0.03), (0.08, 0.02), (h - 0.2, 0.015)):
        tube([_vadd(p0, (0, 0, zz)), _vadd(p1, (0, 0, zz))], rr, 'ironM', smooth=0)
    n = max(1, int(L / spacing))
    for k in range(n + 1):
        p = _vadd(p0, _vmul(u, L * k / n))
        I.cyl(0.011, h - 0.08, at=_vadd(p, (0, 0, 0.08)), seg=6)
    if rings:
        for k in range(1, int(L / 0.5)):
            p = _vadd(p0, _vmul(u, k * 0.5))
            torus(0.075, 0.009, at=_vadd(p, (0, 0, h - 0.1 - 0.0)), rot=(90, 0, rz), color='ironM', seg=14)

def lantern(base, out_dir_deg, z_extra=0.0):
    """壁燈：鐵臂 + 發光燈籠。base = 牆上安裝點，out_dir_deg = 往外的方向角"""
    a = math.radians(out_dir_deg)
    o = lambda d, z: (base[0] + d * math.cos(a), base[1] + d * math.sin(a), base[2] + z)
    tube([o(0, 0), o(0.12, 0.08), o(0.25, 0.12), o(0.33, 0.05)], 0.018, 'ironM', smooth=4)
    I = iron()
    p = o(0.33, -0.3)
    I.box(0.2, 0.2, 0.03, at=p, rot=(0, 0, out_dir_deg))
    for sx in (-1, 1):
        for sy in (-1, 1):
            q = (p[0] + 0.085 * sx, p[1] + 0.085 * sy, p[2])
            I.box(0.018, 0.018, 0.26, at=q)
    box(0.15, 0.15, 0.22, at=_vadd(p, (0, 0, 0.03)), rot=(0, 0, out_dir_deg), color='glowY', kind='glow', r=0.02)
    lathe([(0, 0), (0.15, 0), (0.03, 0.12), (0, 0.13)], at=_vadd(p, (0, 0, 0.25)), rot=(0, 0, out_dir_deg + 45),
          color='ironM', seg=4, sub=0, bev=0.01)
    ball(0.025, at=_vadd(p, (0, 0, 0.4)), color='ironM', seg=8)

def awning(W, x, w, z, depth=1.1, drop=0.5, stripes=8, c1='canvas', c2='canvasB'):
    """條紋遮陽棚（斜面 + 波浪垂邊 + 鐵支架）"""
    L = math.hypot(depth, drop)
    ang = math.degrees(math.atan2(drop, depth))
    sw = w / stripes
    for i in range(stripes):
        col = c1 if i % 2 == 0 else c2
        xs = x - w / 2 + sw * (i + 0.5)
        box(sw + 0.002, L, 0.03, at=W.P(xs, z - drop / 2 - 0.015, depth / 2), rot=W.R(ang), color=col, r=0.008)
        box(sw + 0.002, 0.025, 0.16, at=W.P(xs, z - drop - 0.17, depth + 0.01), rot=W.R(), color=col, r=0.006)
        bat('scal_' + col, col, sub=1, smooth=True).blob(sw * 0.5, at=W.P(xs, z - drop - 0.17, depth + 0.01),
                                                         scl=(1, 0.12, 0.55), rot=W.R())
    for s in (-1, 1):
        tube([W.P(x + s * (w / 2 - 0.05), z - drop - 0.35, 0.0), W.P(x + s * (w / 2 - 0.05), z - drop - 0.05, depth)],
             0.015, 'ironM', smooth=0)

# ---------- 石牆角、盆栽、藤蔓 ----------
def quoins(corner, dir_a, dir_b, z0, z1, course=0.34):
    """建築轉角交錯的石塊。dir_a、dir_b = 兩面牆從轉角往內延伸的方向（水平單位向量）"""
    S = stone()
    za = math.degrees(math.atan2(dir_a[1], dir_a[0]))
    zb = math.degrees(math.atan2(dir_b[1], dir_b[0]))
    k = 0
    z = z0 + 0.02
    while z + course - 0.04 <= z1 + 0.01:
        la, lb = (0.55, 0.32) if k % 2 == 0 else (0.32, 0.55)
        ca = (corner[0] + dir_a[0] * la / 2 - dir_b[0] * 0.025, corner[1] + dir_a[1] * la / 2 - dir_b[1] * 0.025, z)
        cb = (corner[0] + dir_b[0] * lb / 2 - dir_a[0] * 0.025, corner[1] + dir_b[1] * lb / 2 - dir_a[1] * 0.025, z)
        S.box(la + 0.05, 0.06, course - 0.04, at=ca, rot=(0, 0, za))
        S.box(lb + 0.05, 0.06, course - 0.04, at=cb, rot=(0, 0, zb))
        z += course
        k += 1

def floor_tiles(x0, x1, y0, y1, z, size=0.5, c1='floorT', c2='floorC', pattern='checker'):
    A = bat('ft1', c1, bev=0.008, smooth=False)
    Bb = bat('ft2', c2, bev=0.008, smooth=False)
    nx, ny = int((x1 - x0) / size), int((y1 - y0) / size)
    sx, sy = (x1 - x0) / nx, (y1 - y0) / ny
    for i in range(nx):
        for j in range(ny):
            ((A if (i + j) % 2 == 0 else Bb) if pattern == 'checker' else A).box(
                sx - 0.025, sy - 0.025, 0.03, at=(x0 + sx * (i + 0.5), y0 + sy * (j + 0.5), z))

# ---------- 植物（精緻版）：一片片的葉子、有花瓣的小花 ----------
def _rng(seed): return random.Random(seed)

def _basis(n):
    """給一個方向 n，回傳兩個和它垂直的單位向量"""
    n = _norm(n)
    a = (1.0, 0.0, 0.0) if abs(n[0]) < 0.9 else (0.0, 1.0, 0.0)
    u = _norm(_cross(n, a))
    v = _cross(n, u)
    return u, v

def leaf_batch(k):
    return bat('leaf_' + k, k, smooth=True)

def put_leaf(p, d, up, L, W, col='fol', curl=0.25, fold=0.18, shape='leaf'):
    """在點 p 放一片葉子：葉尖朝 d，葉面朝 up"""
    leaf_batch(col).leaf(L, W, frame_matrix(p, d, up), curl=curl, fold=fold, shape=shape)

def put_flower(p, n, r, col, center='flowY', petals=5, cup=0.35):
    """一朵有花瓣的小花，花面朝 n：圓頭花瓣 + 花心 + 一圈小花蕊"""
    u, v = _basis(n)
    for i in range(petals):
        a = 2 * math.pi * i / petals
        d = _norm(_vadd(_vadd(_vmul(u, math.cos(a)), _vmul(v, math.sin(a))), _vmul(n, cup)))
        leaf_batch(col).leaf(r, r * 0.9, frame_matrix(p, d, n), curl=-0.2, fold=0.08, th=0.003, shape='petal')
    B = bat('fc_' + center, center, smooth=True)
    B.blob(r * 0.24, at=_vadd(p, _vmul(n, r * 0.1)), scl=(1, 1, 0.7), seg=10)
    for i in range(6):
        a = 2 * math.pi * i / 6
        q = _vadd(_vadd(p, _vmul(n, r * 0.2)), _vadd(_vmul(u, math.cos(a) * r * 0.18), _vmul(v, math.sin(a) * r * 0.18)))
        B.blob(r * 0.05, at=q, seg=6)

def leaf_ball(c, r, rnd, cols=('fol', 'folL', 'folD'), n=None, half=False, leaf_l=None, shape='leaf', wr=0.55,
              core='folDD'):
    """用很多片葉子堆成的一顆圓灌木（half=True 只長上半球）。
       外層葉子貼著球面像鱗片一樣排，裡面再塞一層深色葉子補空隙，看不到中間的芯"""
    n = n or int(190 * DETAIL * (r / 0.3) ** 1.3)
    n = max(30, min(n, 700))
    L = leaf_l or r * 0.36
    zs = 0.6 if half else 1.0
    bat('core_' + core, core, sub=1, smooth=True).blob(r * 0.62, at=c, scl=(1, 1, 0.5 if half else 1), seg=12)
    ga = math.pi * (3 - math.sqrt(5))
    for layer, cnt, rad, cl in ((0, int(n * 0.35), (0.6, 0.78), ('folD', core)), (1, n, (0.84, 1.02), cols)):
        for i in range(cnt):
            y = 1 - (i + 0.5) / cnt * (1 if half else 2)
            rr = math.sqrt(max(0.0, 1 - y * y))
            a = ga * i + layer * 0.7
            dirn = (math.cos(a) * rr, math.sin(a) * rr, y)
            if half and dirn[2] < -0.05:
                continue
            k = rnd.uniform(*rad)
            p = (c[0] + dirn[0] * r * k, c[1] + dirn[1] * r * k, c[2] + dirn[2] * r * k * zs)
            u, v = _basis(dirn)
            t = rnd.uniform(0, 2 * math.pi)
            d = _norm(_vadd(_vmul(dirn, 0.3), _vadd(_vmul(u, math.cos(t)), _vmul(v, math.sin(t)))))
            upv = _norm(_vadd(dirn, (rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), rnd.uniform(-0.1, 0.3))))
            Ls = L * rnd.uniform(0.8, 1.15)
            put_leaf(p, d, upv, Ls, Ls * wr, cl[i % len(cl)], curl=rnd.uniform(0.15, 0.4), shape=shape)

def trailing(p0, length, rnd, col='folD', out=(0, -1, 0), leaf=0.07):
    """從盆緣垂下來的藤（常春藤）：細藤莖 + 每個節點一對圓葉，越往下葉子越小"""
    steps = max(4, int(length / 0.05))
    p = p0
    pts = [p0]
    u, v = _basis(out)
    for i in range(steps):
        t = i / steps
        drift = _vmul(out, 0.035 * (1 - t) ** 1.5)
        p = (p[0] + drift[0] + rnd.uniform(-0.008, 0.008), p[1] + drift[1] + rnd.uniform(-0.008, 0.008),
             p[2] - 0.05 * (0.4 + 0.6 * min(1.0, t * 3)))
        pts.append(p)
    tube(pts, 0.006, 'folDD', smooth=2)
    for i, q in enumerate(pts[1:]):
        t = i / steps
        side = 1 if i % 2 else -1
        d = _norm(_vadd(_vadd(_vmul(u, side * 0.9), _vmul(out, 0.5)), (0, 0, -0.35)))
        L = leaf * (1 - t * 0.45) * rnd.uniform(0.85, 1.1)
        put_leaf(q, d, _norm(_vadd(out, (0, 0, 0.4))), L, L * 0.95, col, curl=0.2, fold=0.22, shape='round')

def geranium(c, rnd, col='flR', blooms=7, r=0.09):
    """天竺葵的一團花：半球形排列的小花"""
    for i in range(blooms):
        a = rnd.uniform(0, 2 * math.pi)
        e = rnd.uniform(0.25, 1.0)
        n = (math.cos(a) * (1 - e) * 0.9, math.sin(a) * (1 - e) * 0.9, 0.4 + e)
        n = _norm(n)
        put_flower(_vadd(c, _vmul(n, r)), n, r * 0.55, col)

def lavender(c, rnd, stems=14, h=0.45, bud='lav', stem='folL'):
    for i in range(stems):
        a = rnd.uniform(0, 2 * math.pi)
        lean = rnd.uniform(0.05, 0.3)
        d = (math.cos(a) * lean, math.sin(a) * lean, 1.0)
        hh = h * rnd.uniform(0.8, 1.15)
        top = _vadd(c, _vmul(_norm(d), hh))
        bat('lav_stem_' + stem, stem, smooth=False).cyl(0.006, hh, at=c, rot=(math.degrees(-d[1] * 0.9), math.degrees(d[0] * 0.9), 0), seg=4)
        for k in range(6):
            q = _vadd(c, _vmul(_norm(d), hh * (0.7 + k * 0.06)))
            bat('lav_bud_' + bud, bud, smooth=True).blob(0.018 - k * 0.0015, at=q, scl=(1, 1, 1.5), seg=10)

def pot(at, r=0.3, h=0.5, plant='shrub', seed=0, colors=('flP', 'flW'), season='ss'):
    """陶盆 + 植物。plant = shrub（圓灌木）/ flower（天竺葵）/ lemon（小檸檬樹）/
       trailing（垂藤）/ lavender（薰衣草）/ olive（小橄欖樹）
       season = 'ss'（春夏：開花、翠綠）或 'aw'（秋冬：花少、葉子轉紅轉黃）。常綠的灌木、檸檬、橄欖不分季節"""
    aw = season == 'aw'
    x, y, z = at
    rnd = _rng(seed)
    plant = {'fern': 'trailing'}.get(plant, plant)
    lathe([(0, 0), (r * 0.8, 0), (r * 0.88, 0.035), (r * 0.84, 0.045), (r * 0.74, 0.015), (0, 0.015)],
          at=(x, y, z), color='potD', seg=48, bev=0.004)                                   # 盆底托盤
    lathe([(0, 0), (r * 0.7, 0), (r * 0.73, 0.02), (r * 0.84, h * 0.45), (r * 0.95, h * 0.82), (r * 0.99, h * 0.84),
           (r * 1.05, h * 0.86), (r * 1.08, h * 0.93), (r * 1.06, h), (r * 0.97, h * 1.005), (r * 0.9, h * 0.97),
           (r * 0.88, h * 0.9), (0, h * 0.9)], at=(x, y, z + 0.03), color='potT', seg=48, bev=0.006,
          bump=0.003, ns=0.08)
    torus(r * (0.72 + 0.23 * 0.55 / 0.82) + 0.006, 0.016, at=(x, y, z + 0.03 + h * 0.55), color='potD', seg=48)   # 貼著盆身的腰線
    top = z + 0.03 + h * 0.9
    cyl(r * 0.87, 0.025, at=(x, y, top - 0.01), color='soil', bev=0.008, seg=36, sub=1, bump=0.012, ns=0.05)
    if plant == 'shrub':
        cyl(0.025, r * 0.6, at=(x, y, top), color='shutter', bev=0.006, seg=8)
        leaf_ball((x, y, top + r * 1.05), r * 0.85, rnd)
    elif plant == 'flower':
        leaf_ball((x, y, top + r * 0.12), r * 0.75, rnd, cols=('folD', 'leafAu') if aw else ('fol', 'folD'), half=True,
                  leaf_l=r * 0.34)
        for k in range(2 if aw else 4):
            a = k * 1.57 + rnd.uniform(-0.3, 0.3)
            geranium((x + math.cos(a) * r * 0.38, y + math.sin(a) * r * 0.38, top + r * 0.55 + rnd.uniform(0, 0.06)),
                     rnd, colors[k % len(colors)], blooms=3 if aw else 6, r=r * 0.2)
        for k in range(3):
            a = k * 2.1 + 0.5
            trailing((x + math.cos(a) * r * 0.95, y + math.sin(a) * r * 0.95, top + 0.02), h * 0.55, rnd,
                     col='leafRd' if aw else 'folD', out=(math.cos(a), math.sin(a), 0))
    elif plant == 'lemon':
        tube([(x, y, top - 0.05), (x + 0.03, y, top + 0.4), (x - 0.02, y + 0.02, top + 0.75)], 0.032, 'shutter',
             radii=[1.2, 1, 0.8])
        cc = (x, y, top + 1.0)
        leaf_ball(cc, 0.36, rnd, leaf_l=0.085, wr=0.5)
        for k in range(9):
            a = rnd.uniform(0, 6.28)
            e = rnd.uniform(-0.6, 0.6)
            q = (cc[0] + math.cos(a) * 0.37 * math.cos(e), cc[1] + math.sin(a) * 0.37 * math.cos(e), cc[2] + 0.37 * math.sin(e))
            bat('lemon', 'lemon', smooth=True).blob(0.05, at=q, scl=(1, 1, 1.3), seg=16)
            bat('lemon', 'lemon', smooth=True).blob(0.013, at=(q[0], q[1], q[2] - 0.065), seg=8)
            bat('stalk', 'folDD', smooth=True).blob(0.008, at=(q[0], q[1], q[2] + 0.068), scl=(1, 1, 2), seg=6)
    elif plant == 'trailing':
        leaf_ball((x, y, top + r * 0.1), r * 0.6, rnd, cols=('leafRd', 'leafAu') if aw else ('folD', 'fol'), half=True,
                  leaf_l=r * 0.3)
        for k in range(7):
            a = k * 0.9 + rnd.uniform(-0.2, 0.2)
            trailing((x + math.cos(a) * r * 0.95, y + math.sin(a) * r * 0.95, top + 0.03), h * rnd.uniform(0.6, 1.1),
                     rnd, col=('leafRd', 'leafAu')[k % 2] if aw else 'folD', out=(math.cos(a), math.sin(a), 0), leaf=0.06)
    elif plant == 'lavender':
        leaf_ball((x, y, top + 0.03), r * 0.55, rnd, cols=('lavG',) if aw else ('folL',), half=True, leaf_l=r * 0.25)
        for k in range(5):
            a = k * 1.26
            lavender((x + math.cos(a) * r * 0.4, y + math.sin(a) * r * 0.4, top + 0.05), rnd, stems=6,
                     h=r * (1.2 if aw else 1.5), bud='lavDry' if aw else 'lav', stem='lavG' if aw else 'folL')
    elif plant == 'olive':
        tube([(x, y, top - 0.05), (x + 0.06, y + 0.02, top + 0.35), (x - 0.03, y + 0.05, top + 0.7),
              (x + 0.02, y - 0.02, top + 0.95)], 0.035, '#8a7a64', radii=[1.3, 1.0, 0.85, 0.6])
        for k, (dx, dy, dz, rr) in enumerate(((0, 0, 1.05, 0.3), (0.22, 0.05, 0.85, 0.2), (-0.2, -0.06, 0.9, 0.22))):
            leaf_ball((x + dx, y + dy, top + dz), rr, rnd, cols=('oliveL', 'oliveG', 'oliveL'), leaf_l=0.085,
                      shape='narrow', wr=0.28, core='oliveD', n=int(260 * DETAIL * rr / 0.3))
        for k in range(8):
            a = rnd.uniform(0, 6.28)
            bat('olive', '#3d3a3a', smooth=True).blob(0.022, at=(x + math.cos(a) * 0.28, y + math.sin(a) * 0.28, top + rnd.uniform(0.85, 1.2)),
                                                    scl=(1, 1, 1.35), seg=12)

def flower_box(W, x, w, z, colors=('flP',), seed=0, out=0.14):
    """窗台花箱：葉叢 + 天竺葵 + 垂下的常春藤"""
    box(w, 0.22, 0.2, at=W.P(x, z, out), rot=W.R(), color='potT', r=0.02)
    box(w + 0.04, 0.24, 0.04, at=W.P(x, z + 0.18, out), rot=W.R(), color='potD', r=0.01)
    rnd = _rng(seed)
    n = max(2, int(w / 0.28))
    outv = _norm(_vsub(W.P(0, 0, 1), W.P(0, 0, 0)))
    for k in range(n):
        xx = x - w / 2 + 0.14 + k * (w - 0.28) / max(1, n - 1)
        c = W.P(xx, z + 0.22, out)
        leaf_ball(c, 0.12, rnd, cols=('fol', 'folD'), half=True, leaf_l=0.06)
        geranium(_vadd(c, (0, 0, 0.08)), rnd, colors[k % len(colors)], blooms=4, r=0.05)
        if k % 2 == 0:
            trailing(W.P(xx + 0.05, z + 0.2, out + 0.1), rnd.uniform(0.25, 0.45), rnd, out=outv, leaf=0.05)

def vine(path, seed=0, bloom='bougain', density=1.0):
    """沿牆攀爬的九重葛：藤莖 + 一片片葉子 + 三瓣的苞片花"""
    tube(path, 0.028, 'shutter', smooth=4)
    rnd = _rng(seed)
    P, _ = _catmull([Vector(p) for p in path], 8, False, None)
    for i, p in enumerate(P):
        p = (p.x, p.y, p.z)
        for _k in range(int(4 * density)):
            q = (p[0] + rnd.uniform(-0.18, 0.18), p[1] + rnd.uniform(-0.12, 0.02), p[2] + rnd.uniform(-0.12, 0.12))
            d = _norm((rnd.uniform(-1, 1), rnd.uniform(-0.6, -0.1), rnd.uniform(-0.6, 0.8)))
            put_leaf(q, d, (0, -1, 0.3), rnd.uniform(0.06, 0.09), 0.05, 'fol' if rnd.random() < 0.6 else 'folD')
        if bloom and rnd.random() < 0.55 * density:
            q = (p[0] + rnd.uniform(-0.16, 0.16), p[1] - rnd.uniform(0.05, 0.14), p[2] + rnd.uniform(-0.1, 0.1))
            for j in range(rnd.randint(2, 4)):
                qq = _vadd(q, (rnd.uniform(-0.05, 0.05), rnd.uniform(-0.03, 0.0), rnd.uniform(-0.05, 0.05)))
                put_flower(qq, _norm((rnd.uniform(-0.4, 0.4), -1, rnd.uniform(-0.2, 0.4))), 0.035, bloom, center='flW', petals=3, cup=0.5)


# ---------- 可重複使用的道具（盆栽、木箱、麵包籃…）----------
PROPS_SEPARATE = True   # True：地上的盆栽、木箱、麵包籃不做進建築，只留「擺放點」，由遊戲放上獨立的道具 GLB
                        # False：像以前一樣直接做進建築（不需要遊戲端擺放）

# ---------- 麵包（有割紋、有翻起的麵包耳、割紋裡露出淺色麵包心）----------
def _bread(M, rx, ry, rz, pw=2.0, cuts=(), gw=0.012, depth=0.006, ear=0.004, crust='crust', flour=0.0, seed=0):
    """一個麵包。本地座標：沿 X 長 2·rx、寬 2·ry、高 rz（底部略平）。
       cuts = 割紋線段 [((x0, y0), (x1, y1)), ...]（俯視座標）。pw 越大兩端越方（法國長棍用 5）"""
    nT = max(16, int(round((40 if pw > 3 else 26) * DETAIL)))
    nA = max(14, int(round(28 * DETAIL)))
    def f(t):
        return max(0.0, 1 - abs(t) ** pw) ** 0.5
    def surf(t, a):
        k = f(t)
        y, z = ry * k * math.cos(a), rz * k * math.sin(a)
        if z < 0:
            z *= 0.35                                   # 底部壓平
        return [rx * t, y, z]
    def seg_d(x, y, c):
        (x0, y0), (x1, y1) = c
        dx, dy = x1 - x0, y1 - y0
        L2 = dx * dx + dy * dy or 1e-9
        u = max(0.0, min(1.0, ((x - x0) * dx + (y - y0) * dy) / L2))
        px, py = x0 + u * dx, y0 + u * dy
        side = (dx * (y - y0) - dy * (x - x0))
        return math.hypot(x - px, y - py), side, u
    rnd = random.Random(seed)
    ts = [-math.cos(math.pi * i / nT) for i in range(1, nT)]              # 兩端比較密
    V = [(-rx, 0.0, 0.0)]
    for t in ts:
        for i in range(nA):
            a = 2 * math.pi * i / nA - math.pi / 2
            x, y, z = surf(t, a)
            if z > rz * 0.25:
                for c in cuts:
                    d, side, u = seg_d(x, y, c)
                    taper = math.sin(math.pi * u) ** 0.5
                    if d < gw * taper:
                        z -= depth * (1 - (d / (gw * taper + 1e-9)) ** 2) * taper
                    elif side > 0 and d < gw * 2.2 * taper:
                        z += ear * math.sin(math.pi * (d - gw * taper) / (gw * 1.2 * taper + 1e-9)) * taper
            z += rnd.uniform(-1, 1) * rz * 0.006
            V.append((x, y, z))
    V.append((rx, 0.0, 0.0))
    last = len(V) - 1
    F = []
    for i in range(nA):
        j = (i + 1) % nA
        F.append((0, 1 + j, 1 + i))
        b = 1 + (len(ts) - 1) * nA
        F.append((last, b + i, b + j))
        for k in range(len(ts) - 1):
            a0, a1 = 1 + k * nA, 1 + (k + 1) * nA
            F.append((a0 + i, a0 + j, a1 + j, a1 + i))
    bat('br_' + crust, crust, smooth=True)._add(V, F, M)
    # 割紋裡的淺色麵包心：沿割紋排幾片細長的「葉片」，順著表面
    C = leaf_batch('crumb')
    for c in cuts:
        (x0, y0), (x1, y1) = c
        n = 5
        for k in range(n):
            u0, u1 = (k + 0.15) / n, (k + 0.85) / n
            pa = (x0 + (x1 - x0) * u0, y0 + (y1 - y0) * u0)
            pb = (x0 + (x1 - x0) * u1, y0 + (y1 - y0) * u1)
            def on(px, py):
                t = max(-0.999, min(0.999, px / rx))
                k_ = f(t)
                q = 1 - (py / (ry * k_ + 1e-9)) ** 2
                return (px, py, rz * k_ * math.sqrt(max(0.0, q)) - depth * 0.55)
            A, B_ = on(*pa), on(*pb)
            mid = ((A[0] + B_[0]) / 2, (A[1] + B_[1]) / 2, (A[2] + B_[2]) / 2)
            dirv = _vsub(B_, A)
            L = _len(dirv)
            if L < 1e-4:
                continue
            nrm = _norm((mid[0] / rx ** 2, mid[1] / ry ** 2, mid[2] / rz ** 2))
            w = gw * 1.5 * math.sin(math.pi * (k + 0.5) / n) ** 0.5
            start = _vsub(mid, _vmul(_norm(dirv), L * 0.5))
            Mw = M @ frame_matrix(start, _norm(dirv), nrm)
            C.leaf(L * 1.05, w, Mw, curl=0.0, fold=0.1, th=0.002, shape='narrow')
    if flour > 0:                                                            # 撒在表面的麵粉
        Fl = bat('flour', 'flour', smooth=True)
        for k in range(int(flour)):
            t, a = rnd.uniform(-0.8, 0.8), rnd.uniform(0.3, math.pi - 0.3)
            x, y, z = surf(t, a)
            Fl.blob(rz * rnd.uniform(0.03, 0.06), at=tuple(M @ Vector((x, y, z + 0.001))), scl=(1, 1, 0.3), seg=6)

def _bread_M(p, rz=0.0, tilt=(0, 0)):
    return _M(p, (tilt[0], tilt[1], rz))

def batard(p, rz=0.0, s=1.0, seed=0):
    """橢圓的鄉村麵包，三道斜割紋"""
    rx, ry, h = 0.17 * s, 0.095 * s, 0.085 * s
    cuts = [((-0.1 * s + k * 0.09 * s, -0.04 * s), (-0.05 * s + k * 0.09 * s, 0.04 * s)) for k in range(3)]
    _bread(_bread_M(p, rz), rx, ry, h, pw=2.2, cuts=cuts, gw=0.012 * s, depth=0.012 * s, ear=0.006 * s, flour=10, seed=seed)

def boule(p, rz=0.0, s=1.0, seed=0):
    """圓形的大麵包，井字割紋，撒麵粉"""
    r, h = 0.13 * s, 0.09 * s
    c = 0.035 * s
    cuts = [((-0.09 * s, -c), (0.09 * s, -c)), ((-0.09 * s, c), (0.09 * s, c)),
            ((-c, -0.09 * s), (-c, 0.09 * s)), ((c, -0.09 * s), (c, 0.09 * s))]
    _bread(_bread_M(p, rz), r, r, h, pw=2.0, cuts=cuts, gw=0.01 * s, depth=0.012 * s, ear=0.004 * s,
           crust='crustD', flour=26, seed=seed)

def roll(p, rz=0.0, s=1.0, seed=0):
    """小餐包，一道直割紋"""
    _bread(_bread_M(p, rz), 0.07 * s, 0.05 * s, 0.045 * s, pw=2.0, cuts=[((-0.045 * s, 0), (0.045 * s, 0))],
           gw=0.008 * s, depth=0.008 * s, ear=0.004 * s, seed=seed)

def baguette(p, rz=0.0, tilt=(0, 0), L=0.62, s=1.0, seed=0):
    """法國長棍：細長、兩端圓鈍，頂上 6 道幾乎平行、前後重疊的斜割紋（每道都翻起麵包耳）"""
    rx, ry, h = L / 2 * s, 0.033 * s, 0.03 * s
    n = 6
    cuts = []
    span = rx * 1.55
    for k in range(n):
        cx = -span / 2 + (k + 0.5) * span / n
        cuts.append(((cx - 0.055 * s, -0.012 * s), (cx + 0.055 * s, 0.012 * s)))
    _bread(_bread_M(p, rz, tilt), rx, ry, h, pw=5.0, cuts=cuts, gw=0.0075 * s, depth=0.008 * s, ear=0.005 * s,
           seed=seed)

def croissant(p, rz=0.0, s=1.0):
    """可頌：沿弧線排列、越往兩端越細的一節一節"""
    n = 7
    for i in range(n):
        t = i / (n - 1)
        a = math.radians(200 + 140 * t)
        rr = (0.028 + 0.034 * math.sin(math.pi * t)) * s
        c = (0.09 * s * math.cos(a), 0.09 * s * math.sin(a) + 0.07 * s, 0)
        Mw = _M(p, (0, 0, rz)) @ _M(c, (0, 0, math.degrees(a) + 90))
        _bread(Mw, rr * 0.9, rr * 1.15, rr * 1.2, pw=2.0, crust=('crust', 'crustD')[i % 2], seed=i)

def loaf(p, rz=0.0, s=1.0, col='bread'):
    """（相容舊名稱）一個橢圓鄉村麵包"""
    batard(p, rz=rz, s=s * 0.85)

def _weave(p, r0, r1, h, rows=6, col='wicker', colD='wickerD'):
    """編織籃身：一圈一圈鼓起的藤條，上下兩排交錯；外加直立的骨架"""
    for k in range(rows):
        z0 = h * k / rows
        t0, t1 = k / rows, (k + 1) / rows
        ra, rb = r0 + (r1 - r0) * t0, r0 + (r1 - r0) * t1
        hh = h / rows
        lathe([(ra * 0.97, 0), (ra * 1.02 + (rb - ra) * 0.3, hh * 0.3), (rb * 1.02 - (rb - ra) * 0.3, hh * 0.7),
               (rb * 0.97, hh)], at=(p[0], p[1], p[2] + z0), rot=(0, 0, 180 / 28 * (k % 2)),
              color=(col, colD)[k % 2 if k % 3 == 2 else 0], seg=56, wave=(28, 0.025), bev=0.0)

def _napkin(p, R, H, S=None, seed=0, c1='clothR', c2='clothW', n=18):
    """鋪在籃子裡、四角垂出籃緣的格子布"""
    S = S or R * 1.18
    rnd = random.Random(seed)
    def zf(x, y):
        d = math.hypot(x, y)
        a = math.atan2(y, x)
        fold = 0.012 * math.sin(5 * a + seed) * min(1.0, d / R)
        if d < R * 0.8:
            return H * 0.35 + H * 0.65 * (d / (R * 0.8)) ** 3 + fold
        if d < R * 1.08:
            return H + 0.018 + fold * 0.3
        return max(H * 0.45, H + 0.018 - (d - R * 1.08) * 1.25) + fold
    def pt(x, y):
        z = zf(x, y)
        d = math.hypot(x, y)
        if d > R * 1.08:                                    # 垂下的部分往外推，不會穿進籃壁
            k = (R * 1.08 + (d - R * 1.08) * 0.45) / d
            x, y = x * k, y * k
        return (p[0] + x, p[1] + y, p[2] + z)
    A = bat('nap_' + c1, c1, smooth=True)
    B = bat('nap_' + c2, c2, smooth=True)
    step = 2 * S / n
    for i in range(n):
        for j in range(n):
            x0, y0 = -S + i * step, -S + j * step
            q = [pt(x0, y0), pt(x0 + step, y0), pt(x0 + step, y0 + step), pt(x0, y0 + step)]
            band = (i // 2 + j // 2) % 2
            T = A if band else B
            T._add(q + [(a, b, c - 0.003) for a, b, c in q], [(0, 1, 2, 3), (7, 6, 5, 4)], Matrix())

def basket(p, r=0.22, h=0.16, breads=3, seed=0):
    """麵包籃：編織籃身 + 麻花籃緣 + 紅白格子布 + 圓麵包、鄉村麵包、餐包、可頌"""
    rnd = random.Random(seed)
    lathe([(0, 0), (r * 0.82, 0), (r * 0.82, 0.02), (0, 0.02)], at=p, color='wickerD', seg=40)
    _weave(p, r * 0.85, r * 1.1, h)
    for k in range(2):                                                  # 兩股絞在一起的籃緣
        pts = [(p[0] + (r * 1.12 + 0.012 * math.cos(6 * a + k * math.pi)) * math.cos(a),
                p[1] + (r * 1.12 + 0.012 * math.cos(6 * a + k * math.pi)) * math.sin(a),
                p[2] + h + 0.012 * math.sin(6 * a + k * math.pi)) for a in [2 * math.pi * i / 72 for i in range(72)]]
        tube(pts, 0.014, ('wicker', 'wickerD')[k], cyclic=True, smooth=0)
    _napkin(p, r * 1.02, h, seed=seed)
    z = p[2] + h * 0.5
    boule((p[0] - r * 0.25, p[1] + r * 0.15, z), rz=rnd.uniform(0, 90), s=0.95, seed=seed)
    batard((p[0] + r * 0.32, p[1] + r * 0.05, z + 0.01), rz=70 + rnd.uniform(-10, 10), s=0.8, seed=seed + 1)
    roll((p[0] + r * 0.05, p[1] - r * 0.45, z + 0.02), rz=rnd.uniform(0, 180), seed=seed + 2)
    croissant((p[0] - r * 0.45, p[1] - r * 0.35, z + 0.03), rz=30, s=0.9)

def baguettes(p, n=4, seed=0):
    """長棍麵包桶：編織高籃 + 包在中段的牛皮紙 + 4 根斜插的法國長棍"""
    rnd = random.Random(seed)
    r, h = 0.13, 0.3
    lathe([(0, 0), (r * 0.95, 0), (r * 0.95, 0.02), (0, 0.02)], at=p, color='wickerD', seg=40)
    _weave(p, r, r * 1.08, h, rows=8)
    torus(r * 1.09, 0.012, at=(p[0], p[1], p[2] + h), color='wickerD', seg=40)
    for k in range(n):
        a = 2 * math.pi * k / n + rnd.uniform(-0.2, 0.2)
        off = 0.045
        bp = (p[0] + math.cos(a) * off, p[1] + math.sin(a) * off, p[2] + 0.03)
        tilt = rnd.uniform(6, 13)
        L = rnd.uniform(0.6, 0.68)
        # 讓長棍的長軸（本地 X）立起來、往外斜，割紋朝外
        Mw = (_M(bp, (0, 0, math.degrees(a))) @ _M((0, 0, 0), (0, -(90 - tilt), 0)) @ _M((L / 2, 0, 0))
              @ _M((0, 0, 0), (180, 0, 0)))
        rx = L / 2
        span = rx * 1.55
        cuts = []
        for j in range(6):
            cx = -span / 2 + (j + 0.5) * span / 6
            cuts.append(((cx - 0.055, -0.012), (cx + 0.055, 0.012)))
        _bread(Mw, rx, 0.031, 0.028, pw=5.0, cuts=cuts, gw=0.0075, depth=0.008, ear=0.005, seed=seed + k)
        if k % 2 == 0:                                                  # 一半的長棍套著牛皮紙袋
            kp = bat('paper', 'kraft', smooth=False)
            kp.cyl(0.04, 0.24, r2=0.044, at=(-rx + 0.12, 0, 0), rot=(0, 90, 0), seg=16, M=Mw)

def crate(p, w=0.55, d=0.4, h=0.32, rz=0.0):
    """木箱：三層木條（中間留縫）、四角立柱、箱底、釘頭"""
    B = bat('crate', 'wood', bev=0.008, bseg=2, smooth=False)
    D = bat('crateD', 'woodD', bev=0.006, bseg=2, smooth=False)
    N = bat('nail', 'ironM', smooth=True)
    a = math.radians(rz)
    ca, sa = math.cos(a), math.sin(a)
    P = lambda dx, dy, z: (p[0] + dx * ca - dy * sa, p[1] + dx * sa + dy * ca, p[2] + z)
    D.box(w - 0.04, d - 0.04, 0.02, at=P(0, 0, 0.02), rot=(0, 0, rz))                       # 箱底
    sh = h / 3 - 0.025
    for k in range(3):
        z = 0.01 + k * h / 3
        for sy in (-1, 1):
            B.box(w - 0.02, 0.022, sh, at=P(0, sy * (d / 2 - 0.011), z), rot=(0, 0, rz))
        for sx in (-1, 1):
            B.box(0.022, d - 0.06, sh, at=P(sx * (w / 2 - 0.011), 0, z), rot=(0, 0, rz))
        for sx in (-1, 1):
            for sy in (-1, 1):
                N.blob(0.006, at=P(sx * (w / 2 - 0.06), sy * (d / 2 + 0.001), z + sh / 2), seg=6)
    for sx in (-1, 1):
        for sy in (-1, 1):
            D.box(0.045, 0.045, h, at=P(sx * (w / 2 - 0.035), sy * (d / 2 - 0.035), 0), rot=(0, 0, rz))
    for sx in (-1, 1):                                                                  # 兩側提把
        D.box(0.03, d * 0.5, 0.035, at=P(sx * (w / 2 + 0.005), 0, h * 0.72), rot=(0, 0, rz))

def crate_bread(p, rz=0.0):
    crate(p, rz=rz)
    crate((p[0] + 0.02, p[1], p[2] + 0.33), w=0.5, rz=rz - 13)
    a = math.radians(rz)
    for k in range(3):
        o = (k - 1) * 0.15
        loaf((p[0] + math.cos(a) * o, p[1] + math.sin(a) * o + (k % 2) * 0.06 - 0.03, p[2] + 0.63), rz=rz + 20 + k * 40, s=0.85)

def parcels(p, rz=0.0):
    a = math.radians(rz)
    R_ = lambda dx, dy: (p[0] + dx * math.cos(a) - dy * math.sin(a), p[1] + dx * math.sin(a) + dy * math.cos(a))
    stack = [((0, 0, 0), 0.55, 0.45, 0.4, 8), ((0.1, 0.02, 0.4), 0.42, 0.36, 0.3, -12),
             ((0.55, 0.1, 0), 0.38, 0.38, 0.3, 20), ((0.05, 0.04, 0.7), 0.3, 0.26, 0.2, 5)]
    for (dx, dy, z), w, d, h, r in stack:
        q = R_(dx, dy) + (p[2] + z,)
        box(w, d, h, at=q, rot=(0, 0, rz + r), color='parcel', r=0.015)
        T = bat('twine', 'twine', smooth=False)
        T.box(w + 0.01, 0.03, h + 0.01, at=(q[0], q[1], q[2] - 0.005), rot=(0, 0, rz + r))
        T.box(0.03, d + 0.01, h + 0.01, at=(q[0], q[1], q[2] - 0.005), rot=(0, 0, rz + r))

def bench(p, rz=0.0, L=1.5):
    a = math.radians(rz)
    off = lambda dx, dy, z: (p[0] + dx * math.cos(a) - dy * math.sin(a), p[1] + dx * math.sin(a) + dy * math.cos(a), p[2] + z)
    W_ = bat('bench', 'woodL', bev=0.008, smooth=False)
    for k in range(3):
        W_.box(L, 0.12, 0.04, at=off(0, -0.15 + k * 0.14, 0.44), rot=(0, 0, rz))
    for k in range(2):
        W_.box(L, 0.1, 0.04, at=off(0, 0.24, 0.62 + k * 0.17), rot=(-12, 0, rz))
    for s in (-1, 1):
        x = s * (L / 2 - 0.12)
        tube([off(x, -0.18, 0), off(x, -0.16, 0.44), off(x, 0.2, 0.44), off(x, 0.27, 0.9)], 0.02, 'ironM', smooth=3)
        tube([off(x, 0.2, 0), off(x, 0.2, 0.44)], 0.02, 'ironM', smooth=0)
        tube([off(x, -0.2, 0.44), off(x, -0.22, 0.6), off(x, 0.1, 0.62), off(x, 0.2, 0.62)], 0.016, 'ironM', smooth=3)

def lantern_post(p, rz=0.0, h=2.2):
    I = iron()
    cyl(0.12, 0.1, at=p, color='ironM', seg=12, bev=0.02)
    I.cyl(0.035, h, at=p, seg=10)
    for k in (0.4, h - 0.3):
        torus(0.05, 0.015, at=(p[0], p[1], p[2] + k), color='ironM', seg=12)
    q = (p[0], p[1], p[2] + h)
    I.box(0.24, 0.24, 0.03, at=q, rot=(0, 0, rz + 45))
    for sx in (-1, 1):
        for sy in (-1, 1):
            I.box(0.018, 0.018, 0.3, at=(q[0] + 0.1 * sx, q[1] + 0.1 * sy, q[2]))
    box(0.18, 0.18, 0.26, at=(q[0], q[1], q[2] + 0.03), color='glowY', kind='glow', r=0.02)
    lathe([(0, 0), (0.18, 0), (0.04, 0.14), (0, 0.15)], at=(q[0], q[1], q[2] + 0.29), rot=(0, 0, 45),
          color='ironM', seg=4, sub=0, bev=0.01)
    ball(0.03, at=(q[0], q[1], q[2] + 0.46), color='ironM', seg=8)

# 道具名稱 → (做法, 接觸陰影半徑)。盆栽的 _ss/_aw 是春夏／秋冬版本
POT_SIZE = dict(shrub=(0.3, 0.52), flower=(0.24, 0.4), lemon=(0.3, 0.58), lavender=(0.2, 0.32), olive=(0.3, 0.55),
                trailing=(0.22, 0.38))
PROP_LIB = {}
for _pl, (_r, _h) in POT_SIZE.items():
    for _se in (('ss', 'aw') if _pl in ('flower', 'trailing', 'lavender') else ('',)):
        _nm = 'pot_' + _pl + ('_' + _se if _se else '')
        PROP_LIB[_nm] = ((lambda pl, r, h, se: lambda at, rz=0.0, s=1.0, seed=0, **kw:
                          pot(at, r * s, h * s, plant=pl, seed=seed, season=se or 'ss', **kw))(_pl, _r, _h, _se),
                         _r * 1.25)
PROP_LIB.update({
    'crate':           (lambda at, rz=0.0, s=1.0, **kw: crate(at, rz=rz), 0.4),
    'crate_bread':     (lambda at, rz=0.0, s=1.0, **kw: crate_bread(at, rz=rz), 0.42),
    'basket_bread':    (lambda at, rz=0.0, s=1.0, seed=0, **kw: basket(at, breads=4, seed=seed), 0.3),
    'basket_baguette': (lambda at, rz=0.0, s=1.0, seed=0, **kw: baguettes(at, seed=seed), 0.2),
    'parcels':         (lambda at, rz=0.0, s=1.0, **kw: parcels(at, rz=rz), 0.6),
    'bench':           (lambda at, rz=0.0, s=1.0, **kw: bench(at, rz=rz), 0.85),
    'lantern_post':    (lambda at, rz=0.0, s=1.0, **kw: lantern_post(at, rz=rz), 0.25),
})

def place(prop, at, rz=0.0, s=1.0, seed=0, **kw):
    """擺一個道具。PROPS_SEPARATE = True 時只記擺放點（遊戲依季節換 _ss/_aw）；否則直接做進建築。
       盆栽可以只寫 'pot_flower'，不用寫季節"""
    if PROPS_SEPARATE:
        spot(prop, at, rz, s)
        return
    key = prop if prop in PROP_LIB else prop + '_ss'
    PROP_LIB[key][0](at, rz=rz, s=s, seed=seed, **kw)

# =================== 以下是這一組的物件 ===================
#  地中海風格｜角色的家（六棟）
#  每個 GLB 的原點都在「建築底面中央」，正面朝 −Y（匯入 three.js 後朝 +Z）。
#    bld_bakery            Pip 的麵包店：6×6 m，拱形櫥窗、粉色條紋遮陽棚、屋頂大可頌、圓磚煙囪、蝴蝶餅招牌
#    bld_mori_house        Mori 的家：圓形小屋（半徑 2.4），綠色毛氈帽屋頂、羽毛、帽緣上的鴿子、紅旗信箱
#    bld_juno_studio       Juno 的畫室：5×5 m，屋頂天窗、五顏六色的百葉窗、牆上的顏料點、畫架、調色盤招牌
#    bld_lulu_house        Lulu 的家：圓形小屋（半徑 2.2），百褶燈罩屋頂、半掩窗簾的圓窗、串燈、發光蘑菇
#    bld_vega_observatory  Vega 的觀星塔：圓塔（半徑 1.48），圓頂開縫、黃銅望遠鏡、發光星星風向標
#    bld_post_office       郵局：4×4 m，四坡瓦頂、拱門、紅色郵筒、包裹堆、信封招牌與風向標

PAL.update(
    bread='#dc9d55', breadL='#f2cd8e', breadD='#b5743c', wicker='#c9a26a', awnP='#f2a9b9',
    doorG='#5f8a63', shutG='#6f9a72', brick='#b5654a', brickD='#8f4c37',
    postR='#d9483b', postB='#4a78b0', parcel='#c99a63', twine='#efe2c4',
    hatG='#5d8058', hatGD='#4a6946', hatBand='#7a4b3a', feather='#ea7458', featherL='#f6b26b', stitch='#e9e1c4',
    pigeon='#aab3be', pigeonD='#7f8995', pigeonN='#7fb3a4', beakO='#e3a35a', ink='#2c2a2e',
    shade='#f6dccf', shadeT='#e3a89f', curtain='#f2b3c1', lulD='#8a6fa8',
    inside='#7d5c49', insideD='#4a3530',
    navy='#33456f', navyD='#1e2848', domeW='#e7ebf1', brass='#d6ad55', woodL='#d3a873',
)
GLOW_W, GLOW_T, GLOW_P = '#ffd98a', '#8ff0dc', '#ffa8d6'

# ---------------- 共用小工具 ----------------
def ring_wall(cx, cy, z0, R, th, h=3.0):
    """圓牆上某個方向角 th（度，−90 = 正面）的一小片「牆」，可以沿用 Wall.P / Wall.R"""
    a = math.radians(th)
    return Wall((cx + R * math.cos(a), cy + R * math.sin(a), z0), th + 90, 0.0, h)

def arch_path(W, x, w, zb, h, out, n=12, closed=True):
    R_ = w / 2
    sp = zb + h - R_
    pts = [W.P(x - R_, zb, out)]
    for i in range(n + 1):
        a = math.pi - math.pi * i / n
        pts.append(W.P(x + R_ * math.cos(a), sp + R_ * math.sin(a), out))
    pts.append(W.P(x + R_, zb, out))
    return pts

def applied_window(W, w, zb, h=None, shape='arch', lit=False, glass='winG', frame='trim', out=0.05, sill=True,
                   mull=True, x=0.0):
    """貼在牆面上的窗（給圓牆用）：玻璃 + 窗框 + 格條 + 石窗台。shape = arch / round / rect"""
    kind = 'glow' if lit else 'clay'
    col = 'warm' if lit else glass
    G = bat('ag_%s_%s' % (col, kind), col, kind=kind, smooth=False)
    F = bat('af_' + frame, frame, bev=0.006, smooth=False)
    rot = (90, 0, W.rz)
    R_ = w / 2
    if shape == 'round':
        zc = zb + R_
        G.cyl(R_ - 0.02, 0.05, at=W.P(x, zc, out), rot=rot, seg=20)
        torus(R_, 0.055, at=W.P(x, zc, out + 0.03), rot=rot, color=frame, seg=28)
        if mull:
            F.box(0.04, 0.05, w - 0.06, at=W.P(x, zb + 0.03, out + 0.045), rot=W.R())
            F.box(w - 0.06, 0.05, 0.04, at=W.P(x, zc - 0.02, out + 0.045), rot=W.R())
        h = w
    elif shape == 'arch':
        sp = zb + h - R_
        G.box(w - 0.04, 0.05, sp - zb, at=W.P(x, zb, out + 0.025), rot=W.R())
        G.cyl(R_ - 0.02, 0.05, at=W.P(x, sp, out), rot=rot, seg=20)
        tube(arch_path(W, x, w, zb, h, out + 0.045), 0.045, frame, cyclic=True, smooth=0)
        if mull:
            F.box(0.04, 0.05, h - 0.05, at=W.P(x, zb, out + 0.05), rot=W.R())
            F.box(w - 0.06, 0.05, 0.04, at=W.P(x, sp, out + 0.05), rot=W.R())
    else:
        G.box(w - 0.04, 0.05, h, at=W.P(x, zb, out + 0.025), rot=W.R())
        p = [W.P(x - R_, zb, out + 0.045), W.P(x - R_, zb + h, out + 0.045), W.P(x + R_, zb + h, out + 0.045),
             W.P(x + R_, zb, out + 0.045)]
        tube(p, 0.045, frame, cyclic=True, smooth=0)
        if mull:
            F.box(0.04, 0.05, h, at=W.P(x, zb, out + 0.05), rot=W.R())
            F.box(w - 0.06, 0.05, 0.04, at=W.P(x, zb + h * 0.55, out + 0.05), rot=W.R())
    if sill:
        stone().box(w + 0.22, 0.18, 0.07, at=W.P(x, zb - 0.08, out + 0.04), rot=W.R())
    return h

def ring_shutters(cx, cy, z0, R, th, w, zb, h, color='shutter', slat='shutterL', out=0.04):
    """圓牆窗戶兩側的百葉窗（各自順著圓牆轉一點角度，才不會插進牆裡）。每一片都是可動零件"""
    sw = w * 0.5
    for side in (-1, 1):
        d = math.degrees((w / 2 + sw / 2 + 0.06) / R)
        W = ring_wall(cx, cy, z0, R, th + d * side)
        # 鉸鏈往外移一點，關起來時才會蓋在凸出的窗框前面
        with movable('shutter', W.P(-side * sw / 2, zb, out + 0.11), swing=-side * (178 + d), state='open'):
            S = bat('rsh_' + color, color, bev=0.006, smooth=False)
            L = bat('rsl_' + slat, slat, smooth=False)
            S.box(sw, 0.05, h, at=W.P(0, zb, out), rot=W.R())
            n = int(h / 0.1)
            for k in range(1, n):
                L.box(sw - 0.08, 0.03, 0.035, at=W.P(0, zb + k * h / n, out + 0.035), rot=W.R(-25))

def doorway(W, x, w, h, inset=True, depth=1.0, arch=True):
    """門打開後看到的裡面。嵌在牆洞裡的門 → 後面做一個小玄關（地板、牆、暖燈）；
       貼在圓牆上的門 → 牆面畫一個深色門洞，門往外開時就像真的通到屋裡"""
    if inset:
        th = W.th
        box(w + 0.4, depth, 0.03, at=W.P(x, 0, -(th + depth / 2)), rot=W.R(), color='floorT', r=0.005)
        box(w + 0.4, 0.06, h + 0.25, at=W.P(x, 0, -(th + depth)), rot=W.R(), color='inside', r=0.01)
        for s_ in (-1, 1):
            box(0.06, depth, h + 0.25, at=W.P(x + s_ * (w / 2 + 0.2), 0, -(th + depth / 2)), rot=W.R(), color='inside', r=0.01)
        box(w + 0.4, depth, 0.06, at=W.P(x, h + 0.2, -(th + depth / 2)), rot=W.R(), color='insideD', r=0.01)
        bat('inlamp', GLOW_W, kind='glow', smooth=True).blob(0.09, at=W.P(x, h * 0.7, -(th + depth - 0.12)), seg=8)
    else:
        D = bat('hole', 'insideD', smooth=False)
        R_ = w / 2 - 0.02
        sp = h - w / 2 if arch else h
        D.box(w - 0.04, 0.02, sp, at=W.P(x, 0, 0.012), rot=W.R())
        if arch:
            D.cyl(R_, 0.02, at=W.P(x, sp, 0.002), rot=(90, 0, W.rz), seg=18)

def door_panel(W, x, w, h, col, out=0.03, arch=True, frame='lime', knob='brass', straps=True, peep=False):
    """木板門：一條條直木板 + 拱頂 + 鐵條 + 門把（out < 0 = 嵌在牆洞裡）"""
    R_ = w / 2
    sp = h - R_ if arch else h
    inset = out < 0
    doorway(W, x, w, h, inset=inset, arch=arch)
    # 門板是可動零件：門軸在左邊。嵌在牆洞裡的門往內開，貼在圓牆上的門往外開
    mv = movable('door', W.P(x - w / 2, 0, out if inset else out + 0.07), swing=80 if inset else -80, state='closed')
    mv.__enter__()
    D = bat('door_' + col, col, bev=0.008, smooth=False)
    n = max(3, int(w / 0.19))
    for i in range(n):
        xx = x - w / 2 + (i + 0.5) * w / n
        D.box(w / n - 0.014, 0.07, sp, at=W.P(xx, 0, out + 0.035), rot=W.R())
    if arch:
        D.cyl(R_, 0.07, at=W.P(x, sp, out), rot=(90, 0, W.rz), seg=20)
    if straps:
        for z in (0.35, sp - 0.3):
            iron().box(w * 0.78, 0.02, 0.05, at=W.P(x - w * 0.08, z, out + 0.075), rot=W.R())
    ball(0.05, at=W.P(x + w * 0.32, h * 0.45, out + 0.11), color=knob, seg=10)
    if peep:
        zc = sp + R_ * 0.35 if arch else h * 0.75
        bat('peep', GLOW_W, kind='glow').cyl(0.08, 0.03, at=W.P(x, zc, out + 0.07), rot=(90, 0, W.rz), seg=14)
        torus(0.09, 0.022, at=W.P(x, zc, out + 0.09), rot=(90, 0, W.rz), color=knob, seg=18)
    mv.__exit__()
    if frame:
        tube(arch_path(W, x, w + 0.14, 0, h + 0.07, out + 0.03, closed=False)[1:-1] if arch else
             [W.P(x - R_ - 0.07, 0, out + 0.03), W.P(x - R_ - 0.07, h + 0.07, out + 0.03),
              W.P(x + R_ + 0.07, h + 0.07, out + 0.03), W.P(x + R_ + 0.07, 0, out + 0.03)],
             0.07, frame, smooth=0)
        if arch:
            for s in (-1, 1):
                box(0.14, 0.14, sp, at=W.P(x + s * (R_ + 0.07), 0, out + 0.03), rot=W.R(), color=frame, r=0.02)

def square_shell(w, d, H, G0, front, back=(), left=(), right=(), color='stucco'):
    """方形房子：地基 + 四面牆（含開口）+ 牆腳 + 轉角石 + 屋簷線腳。回傳四面牆"""
    hw, hd = w / 2, d / 2
    box(w + 0.32, d + 0.32, G0, at=(0, 0, 0), color='limeD', r=0.03)
    F = Wall((-hw, -hd, G0), 0, w, H)
    B = Wall((hw, hd, G0), 180, w, H)
    L = Wall((-hw, hd, G0), -90, d, H)
    R = Wall((hw, -hd, G0), 90, d, H)
    for W, ops in ((F, front), (B, back), (L, left), (R, right)):
        build_wall(W, list(ops), color)
        if W is not F:
            box(W.L - 0.1, 0.07, 0.45, at=W.P(W.L / 2, 0, 0.03), rot=W.R(), color='lime', r=0.02)
    for c, da, db in (((-hw, -hd), (1, 0), (0, 1)), ((hw, -hd), (0, 1), (-1, 0)),
                      ((hw, hd), (-1, 0), (0, -1)), ((-hw, hd), (0, -1), (1, 0))):
        quoins(c, da, db, G0 + 0.45, G0 + H)
    zt = G0 + H
    box(w + 0.25, d + 0.25, 0.2, at=(0, 0, zt - 0.34), color='lime', r=0.03)
    box(w + 0.4, d + 0.4, 0.08, at=(0, 0, zt - 0.42), color='trim', r=0.02)
    return F, B, L, R

def round_shell(R, H, G0, color='stucco', plinth='lime', cornice='trim'):
    cyl(R + 0.14, G0, at=(0, 0, 0), color='limeD', seg=48, bev=0.03)
    cyl(R, H, at=(0, 0, G0), color=color, seg=48, bev=0.02, bump=0.004, ns=0.5)
    cyl(R + 0.05, 0.42, at=(0, 0, G0), color=plinth, seg=48, bev=0.02)
    torus(R + 0.06, 0.07, at=(0, 0, G0 + H - 0.22), color=cornice, seg=48)

def pigeon(p, facing=0.0, s=1.0):
    a = math.radians(facing)
    f = (math.cos(a), math.sin(a))
    q = lambda fw, z, side=0.0: (p[0] + f[0] * fw - f[1] * side, p[1] + f[1] * fw + f[0] * side, p[2] + z)
    ball(0.13 * s, at=q(0, 0.12 * s), scl=(1.45, 1, 0.95), rot=(0, -8, facing), color='pigeon', seg=14)
    ball(0.085 * s, at=q(0.12 * s, 0.2 * s), color='pigeonN', seg=12)
    ball(0.075 * s, at=q(0.16 * s, 0.27 * s), color='pigeon', seg=12)
    cyl(0.02 * s, 0.07 * s, at=q(0.22 * s, 0.265 * s), r2=0.004, rot=(0, 90, facing), color='beakO', seg=8, bev=0)
    for sd in (-1, 1):
        ball(0.013 * s, at=q(0.2 * s, 0.29 * s, sd * 0.05 * s), color='ink', seg=6)
        ball(0.08 * s, at=q(-0.02 * s, 0.14 * s, sd * 0.08 * s), scl=(1.5, 0.45, 0.8), rot=(0, -10, facing),
             color='pigeonD', seg=10)
        cyl(0.01 * s, 0.05 * s, at=q(0.02 * s, 0.0, sd * 0.04 * s), color='beakO', seg=6, bev=0)
    box(0.18 * s, 0.11 * s, 0.03 * s, at=q(-0.2 * s, 0.1 * s), rot=(0, 15, facing), color='pigeonD', r=0.01)

def splash(W, x, z, col, r=0.1, seed=0):
    rnd = random.Random(seed)
    B = bat('spl_' + col, col, smooth=False)
    B.cyl(r, 0.012, at=W.P(x, z, 0.004), rot=(90, 0, W.rz), seg=12)
    for k in range(5):
        a = rnd.uniform(0, 6.28)
        d = r * rnd.uniform(1.2, 1.9)
        B.cyl(r * rnd.uniform(0.15, 0.3), 0.012, at=W.P(x + math.cos(a) * d, z + math.sin(a) * d, 0.004),
              rot=(90, 0, W.rz), seg=8)
    B.box(r * 0.25, 0.012, r * rnd.uniform(1.0, 2.2), at=W.P(x + rnd.uniform(-0.3, 0.3) * r, z - r * 2.0, 0.004 + 0.006),
          rot=W.R())

def weathervane(p):
    """風向標的桿子和十字（不動）。回傳頂點；上面的指標請包在 movable('vane', ..., mode='spin') 裡"""
    I = iron()
    I.cyl(0.025, 0.9, at=p, seg=8)
    I.box(0.6, 0.03, 0.03, at=(p[0], p[1], p[2] + 0.45))
    I.box(0.03, 0.6, 0.03, at=(p[0], p[1], p[2] + 0.45))
    ball(0.06, at=(p[0], p[1], p[2] + 0.9), color='brass', seg=10)
    return (p[0], p[1], p[2] + 0.95)

def gable_box(W, x, z, w, h, col, out=0.06):
    box(w, 0.06, h, at=W.P(x, z, out), rot=W.R(), color=col, r=0.02)

# ---------------- Pip 的麵包店 ----------------
def bld_bakery():
    G0, H, w = 0.2, 3.3, 6.0
    disp = dict(x=2.0, w=2.2, zb=0.6, h=2.2, arch=True)
    door = dict(x=4.6, w=1.15, zb=0, h=2.45, arch=True)
    sides = [dict(x=2.0, w=0.95, zb=1.0, h=1.4, arch=False), dict(x=4.2, w=0.95, zb=1.0, h=1.4, arch=False)]
    F, B, L, R = square_shell(w, w, H, G0, [disp, door], [dict(x=3.0, w=0.95, zb=1.0, h=1.4)], sides, sides)
    window(F, disp['x'], disp['w'], disp['zb'], disp['h'], arch=True, lit=True, shutters=False)
    arch_surround(F, disp['x'], disp['w'], disp['zb'], disp['h'])
    arch_surround(F, door['x'], door['w'], 0, door['h'])
    door_panel(F, door['x'], door['w'], door['h'] - 0.05, 'doorG', out=-0.16, frame=None)
    window(B, 3.0, 0.95, 1.0, 1.4, sh_col='shutG', sh_slat='shutG')
    for W, sd in ((L, 1), (R, 2)):
        for i, o in enumerate(sides):
            window(W, o['x'], o['w'], o['zb'], o['h'], lit=(i == 1), sh_col='shutG', sh_slat='shutG',
                   flowerbox=('flP', 'flW'), seed=sd * 10 + i)
    # 粉色條紋遮陽棚 + 櫥窗下的麵包架
    awning(F, disp['x'], 2.7, 2.95, depth=1.0, drop=0.45, c1='canvas', c2='awnP')
    bx, by = F.P(disp['x'], 0, 0)[0], -3.42
    for s in (-1, 1):
        box(0.07, 0.4, 0.62, at=(bx + s * 1.0, by, 0), color='wood', r=0.015)
    box(2.25, 0.5, 0.07, at=(bx, by, 0.62), color='woodL', r=0.02)
    box(2.15, 0.06, 0.07, at=(bx, by, 0.25), color='wood', r=0.01)
    place('basket_bread', (bx - 0.65, by, 0.69), seed=1)
    place('basket_bread', (bx + 0.05, by, 0.69), rz=40, seed=2)
    place('basket_baguette', (bx + 0.72, by, 0.69), seed=3)
    # 門邊的麵包箱
    place('crate_bread', (2.6, -3.5, 0), rz=8)
    lantern(F.P(5.55, 2.45, 0), -90)
    # 蝴蝶餅招牌（鐵臂吊著）
    arm = F.P(3.55, 2.95, 0)
    I = iron()
    I.box(0.04, 0.85, 0.04, at=(arm[0], arm[1] - 0.42, arm[2]))
    tube([(arm[0], arm[1] - 0.05, arm[2] - 0.35), (arm[0], arm[1] - 0.45, arm[2] - 0.05)], 0.018, 'ironM', smooth=0)
    pc = (arm[0], arm[1] - 0.7, arm[2] - 0.42)
    sway = movable('sign', (pc[0], pc[1], arm[2]), swing=7, mode='sway', axis=(0, 1, 0))   # 吊牌隨風擺動
    sway.__enter__()
    for s in (-1, 1):
        iron().box(0.012, 0.012, 0.42, at=(pc[0] + s * 0.12, pc[1], pc[2]))
    pts = []
    for i in range(36):
        t = 2 * math.pi * i / 36
        pts.append((pc[0] + 0.085 * (math.sin(t) + 2 * math.sin(2 * t)),
                    pc[1] + 0.03 * math.sin(3 * t), pc[2] + 0.085 * (math.cos(t) - 2 * math.cos(2 * t)) * -0.85))
    tube(pts, 0.042, 'breadD', cyclic=True, smooth=2)
    sway.__exit__()
    # 屋頂、圓磚煙囪、屋頂上的大可頌
    zt = G0 + H
    zr = hip_roof(0, 0, w, w, zt + 0.06, pitch=27, over=0.45, seed=21)
    cx, cy, ch = 1.55, 1.35, zr - zt + 0.7
    cyl(0.34, ch, at=(cx, cy, zt - 0.3), color='brick', seg=20, bev=0.02, bump=0.01, ns=0.12)
    for k in range(int(ch / 0.22)):
        torus(0.345, 0.018, at=(cx, cy, zt - 0.3 + k * 0.22 + 0.11), color='brickD', seg=20)
    lathe([(0, 0), (0.4, 0), (0.42, 0.12), (0.36, 0.16), (0.3, 0.16), (0.3, 0.04), (0, 0.04)],
          at=(cx, cy, zt - 0.3 + ch), color='brickD', seg=20)
    cyl(0.05, 0.55, at=(0, 0, zr - 0.1), color='ironM', seg=8)
    for i in range(7):
        t = i / 6
        a = math.radians(205 + t * 130)
        rr = 0.12 + 0.14 * math.sin(math.pi * t)
        cpos = (0.5 * math.cos(a), -0.1, zr + 0.95 + 0.5 * math.sin(a))
        ball(rr, at=cpos, scl=(0.75, 1, 1), rot=(0, -math.degrees(a) - 90, 0), color=('bread', 'breadL')[i % 2], seg=14)
    # 盆栽、藤蔓
    place('pot_olive', (-2.7, -3.6, 0), s=1.0, seed=22)
    place('pot_lavender', (0.55, -3.45, 0), s=1.0, seed=23)
    vine([(-2.85, -3.12, 0.1), (-2.95, -3.14, 1.4), (-2.7, -3.14, 2.5), (-2.9, -3.14, 3.2), (-2.3, -3.16, 3.45)], seed=25)
    bats_done()

# ---------------- Mori 的家（帽子屋）----------------
def bld_mori_house():
    G0, H, R = 0.15, 2.5, 2.4
    round_shell(R, H, G0)
    zt = G0 + H
    W = ring_wall(0, 0, G0, R, -90)
    door_panel(W, 0, 1.0, 2.05, 'doorG', out=0.03)
    box(1.5, 0.7, G0, at=(0, -R - 0.25, 0), color='lime', r=0.03)
    lantern(ring_wall(0, 0, G0, R, -112).P(0, 1.95, 0.0), -112)
    for th, lit in ((-35, True), (-145, False), (35, False), (145, True), (90, False)):
        Wt = ring_wall(0, 0, G0, R, th)
        applied_window(Wt, 0.85, 0.95, shape='round', lit=lit)
        ring_shutters(0, 0, G0, R, th, 0.85, 0.95, 0.85, color='shutG', slat='shutG')
        if th < 0:
            flower_box(Wt, 0, 1.0, 0.62, ('flR', 'flP', 'flW'), seed=int(th) + 200, out=0.2)
    # 綠色毛氈帽屋頂：帽簷（邊緣上翹）+ 帽冠（頂部凹摺）+ 帽帶 + 羽毛 + 縫線
    lathe([(0, 0), (3.05, 0), (3.28, 0.1), (3.3, 0.2), (3.18, 0.2), (2.9, 0.12), (0, 0.12)],
          at=(0, 0, zt - 0.05), color='hatG', seg=56, bev=0.01, bump=0.006, ns=0.3)
    lathe([(2.0, 0), (2.06, 0.6), (1.98, 1.25), (1.72, 1.7), (1.25, 1.92), (0.7, 1.85), (0.3, 1.62), (0, 1.58)],
          at=(0, 0, zt + 0.05), color='hatG', seg=48, bev=0.01, bump=0.006, ns=0.3)
    cyl(2.1, 0.36, at=(0, 0, zt + 0.12), color='hatBand', seg=48, bev=0.02)
    torus(2.1, 0.025, at=(0, 0, zt + 0.48), color='hatGD', seg=48)
    S = bat('stitch', 'stitch', smooth=False)
    for i in range(70):
        a = 2 * math.pi * i / 70
        S.box(0.11, 0.025, 0.015, at=(2.75 * math.cos(a), 2.75 * math.sin(a), zt + 0.07), rot=(0, 0, math.degrees(a) + 90))
    fa = math.radians(-55)
    fp = (2.13 * math.cos(fa), 2.13 * math.sin(fa), zt + 0.32)
    outd = (math.cos(fa), math.sin(fa), 0)
    put_leaf(fp, _norm((math.cos(fa + 1.2) * 0.7, math.sin(fa + 1.2) * 0.7, 0.75)), outd, 1.15, 0.32, 'feather', curl=0.35, fold=0.1)
    put_leaf(_vadd(fp, (0, 0, -0.04)), _norm((math.cos(fa + 1.5) * 0.8, math.sin(fa + 1.5) * 0.8, 0.5)), outd, 0.8, 0.24,
             'featherL', curl=0.3, fold=0.1)
    torus(0.09, 0.03, at=fp, rot=(90, 0, math.degrees(fa) + 90), color='brass', seg=14)
    # 帽簷上的兩隻鴿子
    for a_deg, face in ((-118, -20), (-70, 200)):
        a = math.radians(a_deg)
        pigeon((2.6 * math.cos(a), 2.6 * math.sin(a), zt + 0.13), facing=a_deg + face, s=1.2)
    # 紅旗信箱、步道邊的盆栽
    mx, my = -1.55, -3.1
    cyl(0.05, 1.0, at=(mx, my, 0), color='wood', seg=8, bev=0.01)
    box(0.34, 0.5, 0.26, at=(mx, my, 1.0), color='postB', r=0.1)
    box(0.04, 0.04, 0.3, at=(mx + 0.19, my + 0.05, 1.08), color='ironM', r=0.01)
    box(0.04, 0.16, 0.11, at=(mx + 0.19, my - 0.02, 1.27), color='postR', r=0.01)
    place('pot_shrub', (0.95, -2.95, 0), s=0.93, seed=31)
    place('pot_flower', (-0.95, -2.95, 0), s=0.92, seed=32)
    place('pot_lavender', (1.7, -2.4, 0), s=1.0, seed=33)
    vine([(1.75, -1.62, 0.2), (1.95, -1.35, 1.2), (1.7, -1.7, 2.0), (1.95, -1.4, 2.45)], seed=34, bloom='flP')
    bats_done()

# ---------------- Juno 的畫室 ----------------
def bld_juno_studio():
    G0, H, w = 0.2, 3.2, 5.0
    SH = ['#e07a5f', '#3d9ec2', '#f2cc5b', '#81b29a', '#c77dff', '#f28ab2']
    big = dict(x=1.6, w=2.0, zb=0.75, h=1.85, arch=False)       # 畫室大窗（不裝百葉窗，免得擋到門、超出牆角）
    door = dict(x=3.75, w=1.05, zb=0, h=2.35, arch=True)
    side = [dict(x=2.5, w=1.0, zb=0.95, h=1.45, arch=True)]
    F, B, L, R = square_shell(w, w, H, G0, [big, door], [dict(x=2.5, w=1.0, zb=0.95, h=1.3)], side, side)
    window(F, big['x'], big['w'], big['zb'], big['h'], lit=True, shutters=False, flowerbox=('flM', 'flP', 'flW'), seed=41)
    for s_ in (-1, 1):                                                      # 用彩色窗框代替百葉窗
        box(0.1, 0.08, big['h'] + 0.1, at=F.P(big['x'] + s_ * (big['w'] / 2 + 0.05), big['zb'] - 0.05, 0.04), rot=F.R(),
            color=SH[0], r=0.015)
    box(big['w'] + 0.2, 0.08, 0.1, at=F.P(big['x'], big['zb'] + big['h'], 0.04), rot=F.R(), color=SH[0], r=0.015)
    arch_surround(F, door['x'], door['w'], 0, door['h'])
    door_panel(F, door['x'], door['w'], door['h'] - 0.05, '#3d9ec2', out=-0.16, frame=None)
    window(B, 2.5, 1.0, 0.95, 1.3, sh_col=SH[2], sh_slat=SH[2])
    window(L, 2.5, 1.0, 0.95, 1.45, arch=True, sh_col=SH[3], sh_slat=SH[3], flowerbox=('flR',), seed=42)
    window(R, 2.5, 1.0, 0.95, 1.45, arch=True, lit=True, sh_col=SH[4], sh_slat=SH[4], flowerbox=('flP',), seed=43)
    # 牆上的顏料點
    for k, (W, x, z) in enumerate(((F, 0.3, 1.3), (F, 3.05, 0.55), (F, 4.6, 2.9), (L, 0.8, 0.7), (L, 4.2, 2.6),
                                   (R, 0.9, 2.7), (R, 4.3, 0.6), (B, 1.0, 2.4))):
        splash(W, x, z, SH[k % len(SH)], r=0.07 + 0.03 * (k % 3), seed=k)
    # 屋頂 + 前坡的玻璃天窗
    zt = G0 + H
    pitch = 28
    zr = hip_roof(0, 0, w, w, zt + 0.06, pitch=pitch, over=0.45, seed=44)
    t = math.tan(math.radians(pitch))
    ze, D2 = zt + 0.06 - 0.45 * t, w / 2 + 0.45
    for sx in (-0.75, 0.75):
        y0 = -1.25
        base = (sx, y0, ze + (y0 + D2) * t + 0.04)
        box(1.05, 1.25, 0.14, at=base, rot=(pitch, 0, 0), color='trim', r=0.02)
        n = (0, -math.sin(math.radians(pitch)), math.cos(math.radians(pitch)))
        bat('sky', GLOW_W, kind='glow').box(0.88, 1.08, 0.04, at=_vadd(base, _vmul(n, 0.12)), rot=(pitch, 0, 0))
        box(0.04, 1.1, 0.05, at=_vadd(base, _vmul(n, 0.15)), rot=(pitch, 0, 0), color='trim', r=0)
    chimney(-1.35, 1.2, zt - 0.3, zr - zt + 0.4, w=0.5)
    # 調色盤招牌
    arm = F.P(2.92, 2.85, 0)
    iron().box(0.04, 0.8, 0.04, at=(arm[0], arm[1] - 0.4, arm[2]))
    pc = (arm[0], arm[1] - 0.68, arm[2] - 0.5)
    sway = movable('sign', (pc[0], pc[1], arm[2]), swing=6, mode='sway', axis=(0, 1, 0))
    sway.__enter__()
    for s in (-1, 1):
        iron().box(0.012, 0.012, 0.3, at=(pc[0], pc[1] + s * 0.15, pc[2] + 0.2))
    pal = [(0.32 * math.cos(a) * (1 - 0.12 * math.cos(2 * a)), 0.24 * math.sin(a) * (1 + 0.1 * math.sin(a)))
           for a in [2 * math.pi * i / 20 for i in range(20)]]
    prism(pal, 0.05, at=pc, rot=(0, 0, 90), color='woodL', bev=0.01)
    for k, (dy, dz) in enumerate(((-0.15, 0.12), (0.0, 0.16), (0.15, 0.1), (0.2, -0.05), (-0.18, -0.06))):
        for s in (-1, 1):
            ball(0.045, at=(pc[0] + s * 0.03, pc[1] + dy, pc[2] + dz), scl=(0.6, 1, 1), color=SH[k], seg=8)
    cyl(0.05, 0.06, at=(pc[0] - 0.04, pc[1] + 0.02, pc[2] - 0.12), rot=(0, 90, 0), color='ink', seg=10, bev=0)
    sway.__exit__()
    # 畫架 + 畫布
    ex, ey = -1.15, -3.25
    top = (ex, ey + 0.1, 1.75)
    for fx, fy in ((-0.35, -0.2), (0.35, -0.2), (0, 0.45)):
        tube([(ex + fx, ey + fy, 0), top], 0.025, 'wood', smooth=0)
    box(0.85, 0.06, 0.04, at=(ex, ey - 0.12, 0.72), color='wood', r=0.01)
    box(0.9, 0.05, 0.7, at=(ex, ey - 0.12, 0.76), rot=(-10, 0, 0), color='canvas', r=0.01)
    for k, (z, c) in enumerate(((0.8, '#81b29a'), (0.96, '#3d9ec2'), (1.12, '#f2cc5b'))):
        box(0.82, 0.03, 0.16, at=(ex, ey - 0.15 + (z - 0.76) * 0.18, z), rot=(-10, 0, 0), color=c, r=0)
    cyl(0.1, 0.02, at=(ex + 0.22, ey - 0.12, 1.25), rot=(80, 0, 0), color='#e07a5f', seg=14, bev=0)
    # 門邊的顏料罐
    for k, (dx, dy) in enumerate(((0, 0), (0.22, 0.05), (0.1, -0.2))):
        p = (2.05 + dx, -2.85 + dy, 0)
        cyl(0.09, 0.17, at=p, color='#c7ccd1', seg=14, bev=0.01)
        cyl(0.08, 0.02, at=(p[0], p[1], 0.17), color=SH[k + 2], seg=14, bev=0.005)
        box(0.03, 0.012, 0.09, at=(p[0], p[1] - 0.09, 0.08), color=SH[k + 2], r=0.005)
    place('pot_flower', (-2.25, -3.05, 0), s=1.08, seed=45)
    place('pot_lemon', (0.38, -3.1, 0), s=0.73, seed=47)
    bats_done()

# ---------------- Lulu 的家（燈罩屋）----------------
def bld_lulu_house():
    G0, H, R = 0.15, 2.35, 2.2
    round_shell(R, H, G0, color='#f3e3d3', cornice='shadeT')
    zt = G0 + H
    W = ring_wall(0, 0, G0, R, -90)
    door_panel(W, 0, 0.95, 2.0, 'lulD', out=0.03, peep=True, frame='shadeT')
    box(1.4, 0.65, G0, at=(0, -R - 0.22, 0), color='lime', r=0.03)
    for th in (-35, -145, 40, 140):
        Wt = ring_wall(0, 0, G0, R, th)
        applied_window(Wt, 0.8, 0.95, shape='round', lit=True, frame='shadeT')
        C_ = bat('curtain', 'curtain', bev=0.01, smooth=False)
        for k in range(4):                                                  # 下半截的窗簾（打摺）
            C_.box(0.17, 0.05, 0.34, at=Wt.P(-0.27 + k * 0.18, 0.99, 0.1), rot=Wt.R())
            C_.cyl(0.03, 0.34, at=Wt.P(-0.27 + k * 0.18, 0.99, 0.13), rot=(0, 0, Wt.rz), seg=6)
        iron().box(0.78, 0.02, 0.02, at=Wt.P(0, 1.34, 0.15), rot=Wt.R())
    # 百褶燈罩屋頂 + 流蘇 + 頂上的拉鍊
    zb = zt - 0.1
    lathe([(2.95, 0), (2.9, 0.06), (1.2, 1.75), (1.1, 1.8), (0, 1.8), (0, 1.6), (1.05, 1.6), (2.75, 0.02)],
          at=(0, 0, zb), color='shade', seg=72, wave=(26, 0.035), bev=0.0, closed=True)
    torus(2.95, 0.06, at=(0, 0, zb + 0.02), color='shadeT', seg=72)
    torus(1.16, 0.05, at=(0, 0, zb + 1.78), color='shadeT', seg=40)
    T = bat('tassel', 'shadeT', smooth=True)
    for i in range(36):
        a = 2 * math.pi * i / 36
        p = (2.98 * math.cos(a), 2.98 * math.sin(a), zb - 0.04)
        T.blob(0.035, at=p, seg=6)
        T.blob(0.05, at=(p[0], p[1], p[2] - 0.13), scl=(0.8, 0.8, 1.4), seg=6)
    cyl(0.18, 0.18, at=(0, 0, zb + 1.8), color='brass', seg=16, bev=0.02)
    ball(0.12, at=(0, 0, zb + 2.08), color='brass', seg=12)
    tube([(0.12, 0, zb + 1.95), (0.5, -0.1, zb + 1.5), (0.95, -0.2, zb + 1.05)], 0.012, 'brass', smooth=4)
    ball(0.06, at=(0.95, -0.2, zb + 0.99), color='brass', seg=10)
    # 屋簷下的串燈
    Wb = bat('wire', 'ink', smooth=False)
    pts_ring = [math.radians(a) for a in range(-170, 11, 30)]
    for a0, a1 in zip(pts_ring[:-1], pts_ring[1:]):
        p0 = (2.6 * math.cos(a0), 2.6 * math.sin(a0), zb - 0.02)
        p1 = (2.6 * math.cos(a1), 2.6 * math.sin(a1), zb - 0.02)
        seg = []
        for k in range(9):
            t = k / 8
            q = _vadd(_vmul(p0, 1 - t), _vmul(p1, t))
            q = (q[0], q[1], q[2] - 0.32 * 4 * t * (1 - t))
            seg.append(q)
            if 0 < k < 8 and k % 2 == 1:
                bat('bulb_%d' % (k % 3), (GLOW_W, GLOW_P, GLOW_T)[k % 3], kind='glow', smooth=True).blob(
                    0.055, at=(q[0], q[1], q[2] - 0.07), scl=(1, 1, 1.25), seg=8)
        tube(seg, 0.01, 'ink', smooth=0)
    # 發光蘑菇
    rnd = random.Random(51)
    for k in range(9):
        a = math.radians(rnd.uniform(-170, 120))
        rr = R + rnd.uniform(0.35, 0.9)
        p = (rr * math.cos(a), rr * math.sin(a), 0)
        s = rnd.uniform(0.6, 1.2)
        if abs(p[0]) < 0.8 and p[1] < 0:
            continue
        cyl(0.035 * s, 0.2 * s, at=p, color='cream', seg=8, bev=0.01)
        lathe([(0, 0), (0.13 * s, 0), (0.12 * s, 0.05 * s), (0.08 * s, 0.1 * s), (0, 0.12 * s)],
              at=(p[0], p[1], p[2] + 0.18 * s), color=(GLOW_T, GLOW_P)[k % 2], kind='glow', seg=14)
    place('pot_lavender', (0.95, -2.75, 0), s=1.1, seed=52)
    place('pot_trailing', (-0.95, -2.75, 0), s=1.09, seed=53)
    vine([(-1.6, -1.55, 0.2), (-1.85, -1.2, 1.1), (-1.6, -1.55, 1.9), (-1.85, -1.25, 2.35)], seed=54, bloom='flM')
    bats_done()

# ---------------- Vega 的觀星塔 ----------------
def bld_vega_observatory():
    G0, H, R = 0.2, 3.4, 1.48
    round_shell(R, H, G0, color='navy', plinth='limeD', cornice='brass')
    zt = G0 + H
    torus(R + 0.03, 0.035, at=(0, 0, G0 + 1.4), color='brass', seg=40)
    W = ring_wall(0, 0, G0, R, -90)
    door_panel(W, 0, 0.85, 1.95, 'navyD', out=0.03, frame='brass', knob='brass')
    star(0.13, 0.055, 0.03, at=W.P(0, 2.28, 0.1), rot=(0, 0, W.rz), color=GLOW_W)              # 門上方的星星
    box(1.2, 0.6, G0, at=(0, -R - 0.22, 0), color='lime', r=0.03)
    for th, z in ((-20, 2.15), (-160, 2.15), (90, 1.6)):
        applied_window(ring_wall(0, 0, G0, R, th), 0.62, z, shape='round', lit=True, frame='brass', sill=False)
    rnd = random.Random(61)
    for k in range(16):
        th = rnd.uniform(-180, 180)
        z = rnd.uniform(0.6, H - 0.4)
        if abs(th + 90) < 25 and z < 2.3:
            continue
        Wt = ring_wall(0, 0, G0, R, th)
        s = rnd.uniform(0.04, 0.08)
        star(s, s * 0.45, 0.012, at=Wt.P(0, z, 0.008), rot=(0, 0, Wt.rz), color=(GLOW_W, '#cfe3ff')[k % 2], bev=0.004)
    # 圓頂 + 開縫 + 黃銅肋條
    Rd = R + 0.12
    lathe([(Rd * math.cos(math.radians(a)), Rd * math.sin(math.radians(a))) for a in range(0, 91, 6)] + [(0, Rd)],
          at=(0, 0, zt - 0.05), color='domeW', seg=48, bev=0.0)
    torus(Rd + 0.02, 0.06, at=(0, 0, zt - 0.03), color='brass', seg=48)
    dome = movable('dome', (0, 0, zt - 0.05), swing=4, mode='spin')        # 晚上整組慢慢轉向星星
    dome.__enter__()
    slit = [(0, -(Rd + 0.01) * math.cos(math.radians(a)), zt - 0.05 + (Rd + 0.01) * math.sin(math.radians(a)))
            for a in range(12, 95, 6)]
    tube(slit, 0.13, 'navyD', smooth=0)
    for s in (-1, 1):
        tube([(s * 0.19, p[1] * 1.01, p[2]) for p in slit], 0.035, 'brass', smooth=0)
    for a in (0, 90, 180):
        aa = math.radians(a)
        tube([(Rd * 1.01 * math.cos(math.radians(e)) * math.cos(aa), Rd * 1.01 * math.cos(math.radians(e)) * math.sin(aa),
               zt - 0.05 + Rd * 1.01 * math.sin(math.radians(e))) for e in range(0, 84, 7)], 0.025, 'brass', smooth=0)
    # 黃銅望遠鏡從開縫伸出來
    e = math.radians(50)
    tp = (0, -(Rd - 0.25) * math.cos(e), zt - 0.05 + (Rd - 0.25) * math.sin(e))
    cyl(0.11, 1.35, at=tp, r2=0.14, rot=(52, 0, 0), color='brass', seg=18, bev=0.01)
    d = (0, -math.sin(math.radians(52)), math.cos(math.radians(52)))
    for k in (0.35, 0.9):
        torus(0.13 + 0.02 * k, 0.025, at=_vadd(tp, _vmul(d, 1.35 * k)), rot=(52, 0, 0), color='navyD', seg=18)
    end = _vadd(tp, _vmul(d, 1.35))
    torus(0.145, 0.03, at=end, rot=(52, 0, 0), color='brass', seg=18)
    bat('lens', '#bfe4ff', kind='glow').cyl(0.12, 0.02, at=_vadd(end, _vmul(d, -0.03)), rot=(52, 0, 0), seg=16)
    dome.__exit__()
    # 頂上的星星風向標
    top = (0, 0, zt - 0.05 + Rd)
    p = weathervane(top)
    with movable('vane', p, swing=20, mode='spin'):
        star(0.24, 0.1, 0.05, at=(p[0], p[1], p[2] + 0.25), color=GLOW_W)
        iron().box(0.03, 0.03, 0.06, at=p)
    place('pot_lavender', (0.85, -2.0, 0), s=1.0, seed=62)
    place('pot_shrub', (-0.85, -2.0, 0), s=0.67, seed=63)
    bats_done()

# ---------------- 郵局 ----------------
def bld_post_office():
    G0, H, w = 0.2, 3.0, 4.0
    door = dict(x=2.0, w=1.2, zb=0, h=2.4, arch=True)
    sw = [dict(x=2.0, w=0.9, zb=1.0, h=1.3, arch=False)]
    F, B, L, R = square_shell(w, w, H, G0, [door], sw, sw, sw)
    arch_surround(F, door['x'], door['w'], 0, door['h'])
    door_panel(F, door['x'], door['w'], door['h'] - 0.05, 'postB', out=-0.16, frame=None)
    for W, sd in ((B, 1), (L, 2), (R, 3)):
        window(W, 2.0, 0.9, 1.0, 1.3, lit=(sd == 2), sh_col='postB', sh_slat='postB',
               flowerbox=('flW', 'flR') if W is not B else None, seed=70 + sd)
    # 門上方的信封招牌
    sz = 2.62
    box(1.3, 0.07, 0.62, at=F.P(2.0, sz, 0.05), rot=F.R(), color='postB', r=0.03)
    box(1.05, 0.05, 0.46, at=F.P(2.0, sz + 0.08, 0.1), rot=F.R(), color='canvas', r=0.02)
    tube([F.P(1.5, sz + 0.52, 0.14), F.P(2.0, sz + 0.27, 0.14), F.P(2.5, sz + 0.52, 0.14)], 0.018, 'postB', smooth=0)
    bat('stamp', 'postR').box(0.14, 0.02, 0.16, at=F.P(2.38, sz + 0.3, 0.13), rot=F.R())
    lantern(F.P(0.85, 2.2, 0), -90)
    lantern(F.P(3.15, 2.2, 0), -90)
    # 紅色郵筒
    mx, my = -1.25, -2.75
    cyl(0.26, 0.12, at=(mx, my, 0), color='limeD', seg=18, bev=0.02)
    cyl(0.22, 1.0, at=(mx, my, 0.12), color='postR', seg=22, bev=0.02)
    ball(0.225, at=(mx, my, 1.12), scl=(1, 1, 0.6), color='postR', seg=18)
    torus(0.225, 0.025, at=(mx, my, 1.0), color='brass', seg=22)
    box(0.24, 0.06, 0.05, at=(mx, my - 0.2, 0.9), color='ink', r=0.01)
    box(0.16, 0.03, 0.12, at=(mx, my - 0.215, 0.6), color='canvas', r=0.01)
    # 包裹堆
    rnd = random.Random(71)
    place('parcels', (1.2, -2.7, 0))
    # 屋頂 + 風向標（信封）
    zt = G0 + H
    zr = hip_roof(0, 0, w, w, zt + 0.06, pitch=28, over=0.42, seed=72)
    p = weathervane((0, 0, zr + 0.05))
    with movable('vane', p, swing=20, mode='spin'):
        box(0.42, 0.03, 0.28, at=(p[0] + 0.16, p[1], p[2] + 0.02), color='canvas', r=0.01)
        tube([(p[0] - 0.04, p[1] - 0.02, p[2] + 0.29), (p[0] + 0.16, p[1] - 0.02, p[2] + 0.15),
              (p[0] + 0.36, p[1] - 0.02, p[2] + 0.29)], 0.012, 'postB', smooth=0)
        iron().box(0.3, 0.02, 0.02, at=(p[0] - 0.2, p[1], p[2] + 0.13))
        prism([(-0.42, 0.1), (-0.3, 0.2), (-0.3, 0.0)], 0.02, at=(p[0], p[1], p[2] + 0.04), color='ironM', bev=0.004)
    chimney(1.0, 0.9, zt - 0.3, zr - zt + 0.25, w=0.45)
    place('pot_flower', (-1.95, -2.55, 0), s=1.0, seed=73)
    place('pot_shrub', (2.4, -2.55, 0), s=0.67, seed=74)
    vine([(1.92, -2.12, 0.1), (2.02, -2.14, 1.3), (1.85, -2.14, 2.4), (1.3, -2.16, 2.9)], seed=75)
    bats_done()

run('Set_MedTown', [
    ('bld_bakery', bld_bakery), ('bld_mori_house', bld_mori_house), ('bld_juno_studio', bld_juno_studio),
    ('bld_lulu_house', bld_lulu_house), ('bld_vega_observatory', bld_vega_observatory),
    ('bld_post_office', bld_post_office),
])
