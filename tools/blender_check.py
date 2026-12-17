import bpy, itertools
from mathutils import Vector

def bbox(o):
    pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return mn, mx

objs = [o for o in bpy.data.objects if o.type == 'MESH']
data = {}
for o in objs:
    data[o.name] = bbox(o)

def group(n):
    # 取名字主干，同组内的接触算正常；洞口/墙体/框套归同一外壳组
    if n.startswith(("dtable", "dchair")):
        return "dining"
    if n.startswith(("sideboard", "lowcab")):
        return "cabinet"
    if n.startswith(("hall_", "ent_", "win_", "kitchen_", "wall_", "door", "floor", "ceiling")):
        return "shell"
    for key in ("slat", "seat", "back", "arm", "leg", "lat_", "nb_", "socket", "candle",
                "flame", "incense", "fruit", "part", "altar", "ffan", "fan_",
                "curtain", "stbl", "tbl", "mug", "ashtray"):
        if n.startswith(key):
            return key
    return n

pairs = []
for a, b in itertools.combinations(objs, 2):
    if group(a.name) == group(b.name):
        continue
    (amn, amx), (bmn, bmx) = data[a.name], data[b.name]
    ox = min(amx.x, bmx.x) - max(amn.x, bmn.x)
    oy = min(amx.y, bmx.y) - max(amn.y, bmn.y)
    oz = min(amx.z, bmx.z) - max(amn.z, bmn.z)
    if ox > 0.02 and oy > 0.02 and oz > 0.02:
        vol = ox * oy * oz
        if vol > 0.0004:
            pairs.append((vol, a.name, b.name, round(ox, 2), round(oy, 2), round(oz, 2)))

pairs.sort(reverse=True)
print("=== overlaps:", len(pairs), "===")
for vol, an, bn, ox, oy, oz in pairs[:30]:
    print(f"{vol*1e4:7.1f}dm3  {an:22s} x {bn:22s}  {ox}x{oy}x{oz}")
