import fs from 'node:fs';

const p = 'blender/build_room.py';
let s = fs.readFileSync(p, 'utf8');

const block = String.raw`
# ───────────── 造型细节：挂落拱线 / 格栅柜门 / 龛门 / 圆润扶手 ─────────────
def arch_valance(name, x0, x1, z_end, rise, z_top, y, mat, thick=0.028, seg=26):
    """挂落：下缘为拱形的薄板，挂在隔断横枋下面。"""
    pts = []
    for i in range(seg + 1):
        t = i / seg
        pts.append((x0 + (x1 - x0) * t, z_end + rise * math.sin(math.pi * t)))
    poly = pts + [(x1, z_top), (x0, z_top)]
    me = bpy.data.meshes.new(name)
    me.from_pydata([(x, 0.0, z) for (x, z) in poly], [], [list(range(len(poly)))])
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.location = (0, y, 0)
    ob.data.materials.append(mat)
    m = ob.modifiers.new('sol', 'SOLIDIFY')
    m.thickness = thick
    m.offset = 0
    return ob

# 隔断挂落（拱形下缘，压住长条开口）
arch_valance("part_valance", OPEN_X0, OPEN_X1, OPEN_Z1 - 0.30, 0.17, OPEN_Z1 + 0.02, PY - 0.30, M_TEAK)
# 挂落下的垂柱
for k in range(1, 6):
    px = OPEN_X0 + (OPEN_X1 - OPEN_X0) * k / 6
    drop = 0.30 - 0.17 * math.sin(math.pi * k / 6)
    box("part_pendant", 0.035, 0.035, drop, (px, PY - 0.30, OPEN_Z1 - drop / 2), M_TEAK)

# 格栅柜门：五扇门改成框 + 竖条
for i in range(5):
    px = 0.42 + i * 0.78
    if px > PART_X1 - 0.3:
        break
    zc = 0.50
    box("part_door_l", 0.03, 0.03, 0.50, (px - 0.26, PY - 0.315, zc), M_TEAK)
    box("part_door_r", 0.03, 0.03, 0.50, (px + 0.26, PY - 0.315, zc), M_TEAK)
    box("part_door_t", 0.52, 0.03, 0.03, (px, PY - 0.315, zc + 0.24), M_TEAK)
    box("part_door_b", 0.52, 0.03, 0.03, (px, PY - 0.315, zc - 0.24), M_TEAK)
    for k in range(4):
        box("part_door_slat", 0.018, 0.02, 0.44, (px - 0.18 + k * 0.12, PY - 0.312, zc), M_TEAK)

# 神台：龛内凹 + 两扇格栅龛门
box("altar_niche", 0.03, (ALT_Y1 - ALT_Y0) - 0.34, 1.02, (AX - 0.205, AY, 1.36), M_RED)
for dy in (-1, 1):
    yc = AY + dy * 0.20
    box("altar_ndoor_l", 0.02, 0.03, 0.94, (AX - 0.20, yc - 0.19, 1.36), M_ROSE)
    box("altar_ndoor_r", 0.02, 0.03, 0.94, (AX - 0.20, yc + 0.19, 1.36), M_ROSE)
    box("altar_ndoor_t", 0.02, 0.41, 0.03, (AX - 0.20, yc, 1.82), M_ROSE)
    box("altar_ndoor_b", 0.02, 0.41, 0.03, (AX - 0.20, yc, 0.90), M_ROSE)
    for k in range(3):
        box("altar_nslat", 0.015, 0.02, 0.86, (AX - 0.198, yc - 0.12 + k * 0.12, 1.36), M_ROSE)

# 沙发扶手前端：加球头，圆润过渡
for cy, ln, xb, sd in ((2.86, 2.48, 0.34, -1), (3.00, 1.35, 3.92, 1)):
    for dy in (-1, 1):
        yy = cy + dy * (ln / 2 - 0.02)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.030, location=(xb - sd * 0.28, yy, 0.660))
        sp = bpy.context.object
        sp.name = "arm_knob"
        sp.data.materials.append(M_ROSE)
        bpy.ops.object.shade_smooth()

# 隔断立柱：加竖向线脚（凹槽感）
for px in (0.07, PART_X1 - 0.07):
    box("part_flute_l", 0.012, 0.05, 2.50, (px - 0.045, PY - 0.315, 1.30), M_TEAK)
    box("part_flute_r", 0.012, 0.05, 2.50, (px + 0.045, PY - 0.315, 1.30), M_TEAK)
`;

const anchor = '# ───────────── 灯光 ─────────────';
if (!s.includes(anchor)) { console.error('MISS anchor'); process.exit(1); }
s = s.replace(anchor, block + '\n' + anchor);
fs.writeFileSync(p, s);
console.log('shape detail block inserted');
