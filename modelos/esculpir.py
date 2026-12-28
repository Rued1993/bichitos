"""Esculpe con Blender todas las piezas 3D de Bichitos y las exporta a assets/modelos.glb.

Uso:  blender -b -P modelos/esculpir.py      (o con el módulo bpy:  python modelos/esculpir.py)
Convención: frente = -Y, arriba = +Z, pies en Z=0. Los nombres terminan en __<material>.
"""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'modelos.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)
COL = bpy.context.scene.collection
random.seed(7)

# ---------- utilidades ----------
def obj_from(name, verts, faces):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    o = bpy.data.objects.new(name, me); COL.objects.link(o)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    return o

def ball(c, r, rot=(0, 0, 0), seg=32):
    r = (r, r, r) if isinstance(r, (int, float)) else r
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1)
    m = Matrix.Translation(c) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Diagonal((*r, 1))
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('b', me); COL.objects.link(o); return o

def catmull(pts, n):
    P = [Vector(p) for p in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; out = []
    k = len(P) - 3
    for i in range(n):
        t = i / (n - 1) * k; s = min(int(t), k - 1); u = t - s; a, b, c, d = P[s:s + 4]
        out.append(0.5 * ((2 * b) + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return out

def lerp_list(v, t):
    x = t * (len(v) - 1); i = min(int(x), len(v) - 2); f = x - i; f = f * f * (3 - 2 * f)
    return v[i] + (v[i + 1] - v[i]) * f

def loft(name, pts, w, d=None, n=36, seg=24, side=(1, 0, 0), ridge=None):
    """Tubo de sección elíptica a lo largo de una curva: w = medio ancho, d = medio grosor."""
    d = d or w; path = catmull(pts, n); V = []; F = []
    for i, p in enumerate(path):
        t = i / (n - 1); tan = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        s = Vector(side); s = (s - tan * s.dot(tan)).normalized(); q = tan.cross(s)
        cap = min(1, math.sqrt(max(0.0, 1 - (1 - min(1, t / .06)) ** 2)) + .02) * min(1, math.sqrt(max(0.0, 1 - (1 - min(1, (1 - t) / .06)) ** 2)) + .02)
        k = cap * (1 + (ridge(t) if ridge else 0)); a, b = lerp_list(w, t) * k, lerp_list(d, t) * k
        for j in range(seg):
            an = 2 * math.pi * j / seg; V.append(p + s * math.cos(an) * a + q * math.sin(an) * b)
    for i in range(n - 1):
        for j in range(seg): F.append((i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j))
    F.append(tuple(range(seg))); F.append(tuple((n - 1) * seg + j for j in range(seg)))
    return obj_from(name, V, F)

def fan(name, a0, a1, R, fingers, dip=.2, thick=.03, wave=.05, r0=.04, nu=60, nv=16, rfun=None):
    """Membrana en abanico en el plano XZ, con radios marcados y borde festoneado."""
    V = []; F = []
    for face in (1, -1):
        for i in range(nu + 1):
            u = i / nu; an = math.radians(a0 + (a1 - a0) * u); ph = u * fingers
            sc = 1 - dip * abs(math.sin(math.pi * ph)) ** .8
            rr = R * sc * (rfun(u) if rfun else 1); rib = math.exp(-((ph - round(ph)) / .13) ** 2)
            for j in range(nv + 1):
                v = j / nv; r = r0 + (rr - r0) * v
                edge = math.sqrt(max(0, 1 - v ** 6)) * math.sqrt(max(0, 1 - abs(2 * u - 1) ** 14))
                y = wave * math.sin(math.pi * ph) ** 2 * v + face * thick * (.35 + rib * 1.1) * (1.15 - .7 * v) * edge
                V.append((math.cos(an) * r, y, math.sin(an) * r))
    m = (nu + 1) * (nv + 1); ix = lambda s, i, j: s * m + i * (nv + 1) + j
    for s in (0, 1):
        for i in range(nu):
            for j in range(nv): F.append((ix(s, i, j), ix(s, i + 1, j), ix(s, i + 1, j + 1), ix(s, i, j + 1)))
    o = obj_from(name, V, F)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0015)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    return o

def puffy(name, outline, depth, n=9):
    """Figura plana inflada (estrella, rayo, llama…) a partir de su contorno en XZ."""
    c = Vector((sum(p[0] for p in outline) / len(outline), 0, sum(p[1] for p in outline) / len(outline))); V = []; F = []; L = len(outline)
    for face in (1, -1):
        for i in range(n):
            t = i / n
            for x, z in outline: V.append(Vector((c.x + (x - c.x) * (1 - t), face * depth * math.sqrt(1 - (1 - t) ** 2), c.z + (z - c.z) * (1 - t))))
        V.append(Vector((c.x, face * depth, c.z)))
    m = n * L + 1
    for s in (0, 1):
        for i in range(n - 1):
            for j in range(L): F.append((s * m + i * L + j, s * m + i * L + (j + 1) % L, s * m + (i + 1) * L + (j + 1) % L, s * m + (i + 1) * L + j))
        for j in range(L): F.append((s * m + (n - 1) * L + j, s * m + (n - 1) * L + (j + 1) % L, s * m + n * L))
    o = obj_from(name, V, F); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.001); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o

def smooth_outline(pts, n):
    P = [Vector((x, 0, z)) for x, z in pts]; N = len(P); out = []
    for i in range(N):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % N], P[(i + 2) % N]
        for k in range(n):
            u = k / n; q = 0.5 * ((2 * b) + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3); out.append((q.x, q.z))
    return out

def modify(o, kind, **kw):
    m = o.modifiers.new(kind, kind)
    for k, v in kw.items(): setattr(m, k, v)
    return m

def bake(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me

def clay(name, parts, voxel=.035, iters=14, tris=9000, deform=None):
    """Funde piezas como arcilla: unión, remallado por vóxeles, alisado y reducción."""
    bm = bmesh.new()
    for p in parts: bm.from_mesh(p.data); bpy.data.objects.remove(p)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); COL.objects.link(o)
    modify(o, 'REMESH', mode='VOXEL', voxel_size=voxel); modify(o, 'SMOOTH', factor=.5, iterations=iters); bake(o)
    if deform:
        for v in o.data.vertices: v.co = deform(v.co)
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > tris: modify(o, 'DECIMATE', ratio=tris / n); bake(o)
    return o

def join(name, parts):
    bm = bmesh.new()
    for p in parts: bm.from_mesh(p.data); bpy.data.objects.remove(p)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); COL.objects.link(o); return o

def sphere_dirs(n):
    g = math.pi * (3 - math.sqrt(5)); return [Vector((math.cos(g * i) * math.sqrt(1 - z * z), math.sin(g * i) * math.sqrt(1 - z * z), z)) for i in range(n) for z in [1 - 2 * (i + .5) / n]]
DIRS = sphere_dirs(72)

def finish(o, name, ao=.75, dist=.7, ground=False):
    """Sombreado suave y oclusión ambiental horneada en el color de vértice."""
    o.name = name; o.data.name = name; me = o.data
    for p in me.polygons: p.use_smooth = True
    me.update(); tree = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices for p in me.polygons]); vals = []
    for v in me.vertices:
        n = v.normal; hit = tot = 0; org = v.co + n * .012
        for d in DIRS:
            c = d.dot(n)
            if c <= .05: continue
            tot += c; h = tree.ray_cast(org, d, dist)
            if h[0]: hit += c * (1 - h[3] / dist)
            elif ground and d.z < 0 and org.z / -d.z < dist: hit += c * .6 * (1 - org.z / -d.z / dist)
        vals.append(1 - ao * hit / max(tot, .001))
    nb = [[] for _ in vals]
    for e in me.edges: a, b = e.vertices; nb[a].append(b); nb[b].append(a)
    for _ in range(3): vals = [(vals[i] + sum(vals[j] for j in nb[i])) / (1 + len(nb[i])) for i in range(len(vals))]
    at = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    for i, x in enumerate(vals): at.data[i].color = (x, x, x, 1)
    me.color_attributes.active_color = at
    try: me.color_attributes.render_color_index = 0
    except Exception: pass
    return o

def empty(name, loc, normal=None):
    e = bpy.data.objects.new(name, None); COL.objects.link(e); e.location = loc
    if normal: e['n'] = [normal[0], normal[2], -normal[1]]
    return e

# ---------- cuerpos con esqueleto ----------
def S(c, r, rot=(0, 0, 0)):  # pieza simétrica
    return [ball(c, r, rot), ball((-c[0], c[1], c[2]), r, (rot[0], -rot[1], -rot[2]))]

def arm_parts(c):
    x, y, z = c
    hand = [ball((x + .13 + i * .055, y - .1, z - .3 + abs(i) * .02), (.05, .06, .07)) for i in (-1, 0, 1)]
    return [ball((x, y, z), (.135, .145, .29), (14, -24, 0)), ball((x - .07, y, z + .16), .13), ball((x + .1, y - .05, z - .2), (.135, .14, .13))] + hand

def limbs(legx, foot=(.2, .3, .13), leg=.2):
    l = S((legx, 0, .24), (leg, leg * 1.1, .26)) + S((legx + .03, -.13, .125), foot)
    for i in (-1, 0, 1): l += S((legx + .03 + i * .105, -.37, .1), (.068, .085, .075))
    return l

BODIES = {
    'redondo': dict(neck=.86, eye=(.31, 1.1), mouth=.87, arm=(.76, -.12, .8), leg=.36, ear=(.4, .03), tail=.5, chest=.52, cheek=(.55, .92), back=.95,
        parts=lambda: [ball((0, 0, .95), (.80, .72, .76)), ball((0, -.04, .72), (.78, .70, .56)), ball((0, -.62, .93), (.24, .17, .15))] + S((.43, -.36, .92), (.31, .3, .27))),
    'cabezon': dict(neck=.9, eye=(.35, 1.47), mouth=1.2, arm=(.47, -.1, .68), leg=.25, ear=(.46, .03), tail=.34, chest=.58, cheek=(.6, 1.28), back=.72,
        parts=lambda: [ball((0, 0, 1.45), (.88, .76, .70)), ball((0, -.1, 1.28), (.80, .68, .48)), ball((0, .02, .58), (.44, .39, .48)), ball((0, -.03, .42), (.48, .43, .34)), ball((0, -.71, 1.26), (.22, .15, .13))] + S((.48, -.38, 1.27), (.31, .3, .25))),
    'gota': dict(neck=.8, eye=(.3, 1.02), mouth=.8, arm=(.74, -.12, .72), leg=.36, ear=(.52, .0), tail=.45, chest=.46, cheek=(.54, .85), back=.9,
        parts=lambda: [ball((0, 0, .8), (.80, .71, .68)), ball((0, 0, 1.12), (.63, .57, .55)), ball((0, .03, 1.45), (.41, .38, .42)), ball((.01, .06, 1.74), (.24, .23, .3)), ball((.05, .12, 1.98), (.135, .13, .2), (0, 20, 0)), ball((.13, .18, 2.13), (.09, .09, .11)), ball((0, -.62, .86), (.22, .15, .13))] + S((.42, -.36, .84), (.3, .28, .25))),
    'largo': dict(neck=1.12, eye=(.27, 1.56), mouth=1.32, arm=(.61, -.12, .92), leg=.31, ear=(.38, .03), tail=.4, chest=.72, cheek=(.43, 1.38), back=.95,
        parts=lambda: [ball((0, .02, .6), (.67, .59, .56)), ball((0, .01, 1.05), (.58, .52, .6)), ball((0, 0, 1.52), (.62, .55, .52)), ball((0, -.5, 1.37), (.21, .15, .13))] + S((.33, -.28, 1.36), (.27, .26, .23))),
}

def ss(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)

def body(kind, B):
    ax, ay, az = B['arm']
    o = clay('body_' + kind, B['parts']() + limbs(B['leg']), voxel=.03, iters=16, tris=15000)
    zmin = min(v.co.z for v in o.data.vertices)
    for v in o.data.vertices:
        v.co.z -= zmin
        if v.co.z < .035: v.co.z = .035 * (v.co.z / .035) ** 2   # planta del pie plana
    finish(o, f'body_{kind}__p', ao=.8, ground=True)
    A = clay('arm', arm_parts(B["arm"]), voxel=.02, iters=7, tris=2600)
    for v in A.data.vertices: v.co.z -= zmin
    finish(A, f'arm_{kind}__p')
    sh = Vector((ax - .05, ay, az + .2)); hip = Vector((B['leg'], .02, .36))
    arm = bpy.data.armatures.new('rig_' + kind); rig = bpy.data.objects.new('rig_' + kind, arm); COL.objects.link(rig)
    bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
    pos = {'root': (0, 0, 0), 'head': (0, 0, B['neck']), 'armL': sh, 'armR': (-sh.x, sh.y, sh.z), 'legL': hip, 'legR': (-hip.x, hip.y, hip.z)}; eb = {}
    for n, p in pos.items():
        b = arm.edit_bones.new(f'{n}_{kind}'); b.head = p; b.tail = Vector(p) + Vector((0, 0, .2)); b.roll = 0; eb[n] = b
        if n != 'root': b.parent = eb['root']
    bpy.ops.object.mode_set(mode='OBJECT')
    g = {n: o.vertex_groups.new(name=f'{n}_{kind}') for n in pos}
    for v in o.data.vertices:
        p = v.co; w = {}
        for s, side in ((1, 'L'), (-1, 'R')):
            q = Vector((p.x * s, p.y, p.z))
            dl = math.hypot(q.x - B['leg'] - .02, (q.y + .1) * .6); w['leg' + side] = (1 - ss(.2, .36, dl)) * (1 - ss(.2, .44, q.z))
        rest = max(0, 1 - sum(w.values())); h = ss(B['neck'] - .26, B['neck'] + .24, p.z); w['head'] = rest * h; w['root'] = rest * (1 - h)
        for n, x in w.items():
            if x > .001: g[n].add([v.index], x, 'REPLACE')
    o.parent = rig; m = o.modifiers.new('Armature', 'ARMATURE'); m.object = rig
    # anclajes sobre la superficie, para colocar cara, orejas y cola
    tree = BVHTree.FromPolygons([v.co for v in o.data.vertices], [p.vertices for p in o.data.polygons])
    def ray(name, org, d): h = tree.ray_cast(Vector(org), Vector(d)); assert h[0], (kind, name); empty(f'{name}_{kind}', h[0], h[1])
    ray('eye', (B['eye'][0], -3, B['eye'][1]), (0, 1, 0)); ray('mouth', (0, -3, B['mouth']), (0, 1, 0)); ray('nose', (0, -3, B['mouth'] + .11), (0, 1, 0))
    ray('chest', (0, -3, B['chest']), (0, 1, 0)); ray('ear', (B['ear'][0], B['ear'][1], 4), (0, 0, -1)); ray('top', (0, .03, 4), (0, 0, -1))
    ray('tail', (0, 3, B['tail']), (0, -1, 0)); ray('back', (.2, 3, B['back']), (0, -1, 0)); ray('cheek', (B['cheek'][0], -3, B['cheek'][1]), (0, 1, 0))

for k, B in BODIES.items(): body(k, B)

# ---------- orejas (base en el origen, lado +X) ----------
Q = lambda n: smooth_outline
finish(clay('e', [loft('l', [(0, 0, -.1), (.04, 0, .2), (.12, .03, .55), (.26, .06, .95)], [.07, .2, .25, .16, .01], [.06, .075, .07, .05, .01], n=48)], .018, 5, 2600), 'ear_hojas__a')
finish(loft('v', [(.0, -.062, 0), (.045, -.077, .25), (.13, -.045, .58), (.22, .01, .8)], [.018, .022, .016, .006], n=24, seg=8), 'ear_hojas_v__s')
def cat(c): c = c.copy(); k = math.exp(-(c.x - .03) ** 2 / .02) * ss(.0, .12, c.z) * (1 - ss(.36, .56, c.z)); c.y += .07 * k * (1 if c.y < 0 else .4); return c
finish(clay('e', [loft('l', [(0, 0, -.14), (.02, 0, .18), (.09, .02, .45), (.17, .04, .68)], [.27, .25, .15, .035], [.13, .11, .08, .03], n=40)], .018, 7, 3000, cat), 'ear_gato__p')
finish(clay('e', [loft('l', [(.01, -.045, .02), (.035, -.055, .2), (.08, -.035, .38), (.12, -.01, .5)], [.14, .14, .08, .015], [.03, .035, .03, .01], n=30)], .012, 5, 1200), 'ear_gato_in__a')
finish(clay('e', [loft('l', [(-.1, 0, -.04), (.1, 0, .13), (.36, -.03, .08), (.5, -.06, -.22), (.5, -.08, -.6)], [.12, .15, .19, .24, .19, .06], [.09, .09, .08, .08, .07, .04], n=54, side=(0, 1, 0))], .022, 8, 3000), 'ear_caidas__a')
finish(loft('l', [(0, 0, -.12), (.1, 0, .16), (.22, .02, .4), (.2, .02, .66)], [.17, .15, .1, .015], n=70, seg=28, ridge=lambda t: .09 * math.sin(t * 46) * (1 - t)), 'ear_cuernos__h')
finish(loft('l', [(0, 0, -.08), (.03, 0, .25), (.13, -.02, .5), (.28, -.05, .62)], [.045, .032, .028, .03], n=30, seg=12), 'ear_antenas__p')
finish(ball((.31, -.055, .64), .125), 'ear_antenas_b__g')
o = fan('f', -28, 88, .62, 4, .2, .032, .05, rfun=lambda u: .8 + .28 * math.sin(math.pi * min(1, u * .85 + .15))); finish(o, 'ear_aletas__a', dist=.2)

# ---------- colas (base en el origen, hacia +Y) ----------
sp = [(0, -.1, 0), (0, .2, -.06), (0, .5, .05)]
for i in range(15): a = -.9 + i * .52; r = .34 * (1 - i / 17); sp.append((.012 * i, .5 + math.cos(a) * r, .4 + math.sin(a) * r))
finish(loft('t', sp, [.13, .12, .11, .1, .085, .07, .055, .03], n=130, seg=18, side=(1, 0, 0)), 'tail_espiral__a')
finish(loft('t', [(0, -.1, 0), (0, .15, 0), (0, .32, .12)], [.09, .075, .07], n=20), 'tail_pompon__p')
finish(clay('t', [ball((0, .44, .25), .25)] + [ball(Vector((0, .44, .25)) + d * .2, .1) for d in sphere_dirs(26)], .022, 3, 3500), 'tail_pompon_b__s')
finish(loft('t', [(0, -.1, 0), (0, .2, -.02), (0, .4, .12), (0, .5, .3)], [.06, .05, .04, .035], n=24, seg=12), 'tail_hoja__p')
finish(clay('t', [loft('l', [(0, .45, .22), (0, .55, .45), (0, .72, .75), (0, 1.0, 1.0)], [.05, .24, .3, .17, .01], [.04, .06, .06, .045, .01], n=44, side=(1, 0, 0))], .018, 5, 2400), 'tail_hoja_l__a')
finish(clay('t', [loft('l', [(0, -.1, 0), (0, .2, 0), (0, .45, .06)], [.17, .13, .07], n=20)], .02, 6, 1200), 'tail_aleta__p')
o = fan('t', -62, 62, .62, 6, .16, .032, .03, rfun=lambda u: .62 + .55 * abs(2 * u - 1) ** 1.4)
for v in o.data.vertices: x, y, z = v.co; v.co = (y, x + .38, z + .06)
finish(o, 'tail_aleta_f__a', dist=.2)
finish(loft('t', [(0, -.1, 0), (0, .2, -.04), (0, .42, .08), (0, .5, .26)], [.075, .06, .05, .045], n=24, seg=14), 'tail_estrella__p')
star = [(math.sin(i * math.pi / 5) * (.36 if i % 2 == 0 else .19), .52 + math.cos(i * math.pi / 5) * (.36 if i % 2 == 0 else .19)) for i in range(10)]
o = clay('t', [puffy('s', smooth_outline(star, 8), .13)], .018, 6, 2600)
for v in o.data.vertices: v.co.y += .5
finish(o, 'tail_estrella_s__g')

# ---------- alas, melena y elementos ----------
o = fan('w', 2, 82, 1.0, 4, .24, .035, .09, r0=.05, nu=80, rfun=lambda u: .72 + .42 * math.sin(math.pi * (u * .75 + .2))); finish(o, 'wing__s', dist=.2)
tuft = []
for i in range(7): a = math.radians(-66 + i * 22); L = .34 - abs(i - 3) * .035; tuft.append(loft('m', [(math.sin(a) * .06, 0, -math.cos(a) * .04), (math.sin(a) * L * .6, -.09, -math.cos(a) * L * .55), (math.sin(a) * L, -.05, -math.cos(a) * L)], [.09, .1, .012], [.07, .07, .01], n=20, seg=12))
finish(clay('m', tuft, .018, 4, 2400), 'ruff__s')
finish(clay('m', [loft('m', [(x * .25, 0, -.06), (x * .6, .02, .14), (x * 1.5, .1, z)], [.08, .075, .01], n=18, seg=12) for x, z in ((-.13, .26), (0, .4), (.13, .28))], .016, 4, 1500), 'tuft__a')
EL = {
    'brasa': [(0, .55), (.1, .33), (.24, .12), (.25, -.12), (.12, -.29), (-.12, -.29), (-.25, -.12), (-.22, .1), (-.12, .2), (-.08, .32)],
    'trueno': [(.1, .5), (-.24, -.04), (-.03, -.02), (-.12, -.48), (.26, .1), (.05, .1)],
}
finish(clay('x', [puffy('x', smooth_outline(EL['brasa'], 6), .19)], .02, 4, 1600), 'el_brasa__e')
bolt = []
for i, p in enumerate(EL['trueno']): q = EL['trueno'][(i + 1) % 6]; bolt += [(p[0] + (q[0] - p[0]) * k / 6, p[1] + (q[1] - p[1]) * k / 6) for k in range(6)]
finish(clay('x', [puffy('x', bolt, .12)], .016, 2, 1600), 'el_trueno__e')
finish(clay('x', [ball((0, 0, -.08), .25), loft('l', [(0, 0, 0), (0, 0, .25), (.02, 0, .52)], [.23, .12, .01], n=24)], .02, 6, 1500), 'el_marea__e')
finish(clay('x', [ball((-.2, 0, -.05), (.18, .15, .15)), ball((.2, 0, -.05), (.2, .16, .16)), ball((0, 0, .06), (.24, .19, .22)), ball((0, 0, -.1), (.3, .15, .1))], .02, 3, 1600), 'el_niebla__e')
finish(clay('x', [loft('l', [(0, 0, -.35), (0, 0, -.1), (0, 0, .05)], [.035, .035, .03], n=12, seg=10)] + [loft('l', [(0, 0, .0), (s * .16, -.02, .16), (s * .4, 0, .24)], [.04, .14, .01], [.03, .045, .01], n=24, side=(0, 0, 1)) for s in (1, -1)], .016, 3, 1600), 'el_brote__e')
def crystal(x, h, r, tilt):
    V = [(math.cos(i * math.pi / 3) * r * k, math.sin(i * math.pi / 3) * r * k, z) for k, z in ((.7, -.25), (1, h * .55)) for i in range(6)] + [(0, 0, h), (0, 0, -.25)]
    F = [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)] + [(6 + i, 6 + (i + 1) % 6, 12) for i in range(6)] + [((i + 1) % 6, i, 13) for i in range(6)]
    m = Matrix.Translation((x, 0, 0)) @ Euler((0, tilt, 0)).to_matrix().to_4x4(); return obj_from('c', [m @ Vector(v) for v in V], F)
o = join('x', [crystal(0, .5, .15, 0), crystal(.14, .3, .1, .45), crystal(-.14, .34, .11, -.4)]); modify(o, 'BEVEL', width=.014, segments=2); bake(o)
finish(o, 'el_roca__e')
for p in o.data.polygons: p.use_smooth = p.area < .003

# ---------- la casa: una calabaza-tetera con tejado de pétalos ----------
def ribbed(c, n=10, k=.05): a = math.atan2(c.y, c.x); f = 1 + k * (abs(math.cos(a * n / 2)) ** .6 - .6); return Vector((c.x * f, c.y * f, c.z))
finish(clay('h', [ball((0, 0, .95), (1.24, 1.1, 1.0)), ball((0, 0, 1.6), (1.02, .92, .6)), ball((0, 0, .4), (1.12, 1.02, .5))], .05, 6, 9000, lambda c: Vector((ribbed(c).x, ribbed(c).y, max(0, c.z)))), 'house_wall__wall', ground=True)
petals = []
for ring, (n, r0, r1, z0, z1, w) in enumerate(((12, .35, 1.5, 2.3, 1.55, .37), (12, .3, 1.24, 2.46, 1.86, .31), (9, .2, .92, 2.62, 2.12, .3), (7, .05, .56, 2.78, 2.42, .25))):
    for i in range(n):
        a = 2 * math.pi * (i + ring * .5) / n; d = Vector((math.cos(a), math.sin(a) * .93, 0)); m = (r0 + r1) / 2
        petals.append(loft('p', [d * r0 + Vector((0, 0, z0)), d * (m + .12) + Vector((0, 0, (z0 + z1) / 2 + .16)), d * r1 + Vector((0, 0, z1)), d * (r1 + .09) + Vector((0, 0, z1 - .02))], [w * .45, w, w * 1.02, w * .5], [.09, .085, .075, .05], n=26, seg=16, side=(-d.y, d.x, 0)))
finish(join('r', petals), 'house_roof__roof', dist=.5)
finish(loft('s', [(0, 0, 2.55), (.02, 0, 2.95), (.12, 0, 3.2), (.3, 0, 3.3)], [.16, .1, .08, .09], n=30, ridge=lambda t: .05 * math.sin(t * 60)), 'house_stem__wood')
# puerta redonda, marco, ventana y farol
def disc(cx, cz, r, y, th, bulge=0, seg=40):
    V = []; F = []; R = 8
    for s in (0, 1):
        for i in range(R + 1):
            t = i / R
            for j in range(seg): an = 2 * math.pi * j / seg; V.append((cx + math.cos(an) * r * t, y + (th if s else -bulge * (1 - t * t)), cz + math.sin(an) * r * t))
    for s in (0, 1):
        for i in range(R):
            for j in range(seg): b = s * (R + 1) * seg; F.append((b + i * seg + j, b + i * seg + (j + 1) % seg, b + (i + 1) * seg + (j + 1) % seg, b + (i + 1) * seg + j))
    for j in range(seg): b = (R + 1) * seg; F.append((R * seg + j, R * seg + (j + 1) % seg, b + R * seg + (j + 1) % seg, b + R * seg + j))
    o = obj_from('d', V, F); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0005); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def ringo(cx, cz, R, r, y, seg=64):
    V = [(cx + math.cos(a) * (R + r * math.cos(b)), y + r * 1.2 * math.sin(b), cz + math.sin(a) * (R + r * math.cos(b))) for i in range(seg) for a in [2 * math.pi * i / seg] for j in range(14) for b in [2 * math.pi * j / 14]]
    return obj_from('t', V, [(i * 14 + j, i * 14 + (j + 1) % 14, (i + 1) % seg * 14 + (j + 1) % 14, (i + 1) % seg * 14 + j) for i in range(seg) for j in range(14)])
DY = -1.2
finish(disc(0, .72, .6, DY + .03, .16), 'house_dark__dark')
finish(ringo(0, .72, .62, .085, DY), 'house_frame__wood')
o = disc(0, .72, .57, DY - .02, .07, .05); 
for v in o.data.vertices:
    if v.co.y < DY - .01: v.co.y += .018 * (abs(math.sin(v.co.x * 14)) < .16)
    v.co.x += .57   # bisagra en el borde izquierdo
o = finish(o, 'house_door__door'); o.location = (-.57, 0, 0)
k = finish(ball((.98, DY - .12, .72), .06), 'house_knob__gold'); k.parent = o
for i, (x, z, r) in enumerate(((.86, 1.02, .2), (-.86, 1.02, .2))):
    y = -math.sqrt(max(.01, 1 - (x / 1.24) ** 2 - ((z - .95) / 1.0) ** 2)) * 1.1
    for f, nm in ((lambda: disc(0, 0, r, 0, .05, .05), f'house_glass{i}__glass'), (lambda: join('t', [ringo(0, 0, r + .015, .045, -.01), loft('b', [(-r, -.05, 0), (0, -.075, 0), (r, -.05, 0)], [.02, .02], n=10, seg=8, side=(0, 0, 1)), loft('b', [(0, -.05, -r), (0, -.075, 0), (0, -.05, r)], [.02, .02], n=10, seg=8)]), f'house_win{i}__wood')):
        q = finish(f(), nm); q.location = (x, y, z); q.rotation_euler = (0, 0, math.atan2(x * 1.0, -y * 1.15))
stones = [ball((math.sin(i * 1.3) * .16, -1.45 - i * .26, .02), (.27 - i * .02, .17, .05), (0, 0, i * 20)) for i in range(3)]
finish(join('s', stones), 'house_path__stone', ground=True)
bush = [ball((s * (1.18 + i * .16), -.62 - (i % 2) * .16, .16 + (i == 1) * .1), .24 - i * .03) for s in (1, -1) for i in range(3)]
finish(clay('b', bush, .03, 3, 3500), 'house_bush__leaf', ground=True)
finish(join('f', [ball((s * x, y, z), .055) for s in (1, -1) for x, y, z in ((1.2, -.9, .3), (1.42, -.95, .24), (1.05, -.86, .16), (1.5, -.8, .1))]), 'house_flower__roof')

bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_extras=True, export_yup=True, export_apply=False, export_materials='NONE', export_texcoords=False,
    export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_skins=True, export_all_influences=False)
print('OK', os.path.getsize(OUT) // 1024, 'KB', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'), 'caras')
