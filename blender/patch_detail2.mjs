import fs from 'node:fs';

const p = 'blender/build_room.py';
let s = fs.readFileSync(p, 'utf8');

const insert = `
# ───────────── 细节补充（线脚 / 雕饰 / 烛火 / 插座 / 挂历） ─────────────
M_FLAME = bpy.data.materials.new("flame")
M_FLAME.use_nodes = True
_bf = M_FLAME.node_tree.nodes["Principled BSDF"]
_bf.inputs["Base Color"].default_value = (1.0, 0.72, 0.36, 1)
_bf.inputs["Emission Color"].default_value = (1.0, 0.58, 0.20, 1)
_bf.inputs["Emission Strength"].default_value = 4.0

# 隔断：顶部线脚、托角、层板前缘线
box("part_cornice", PART_X1 + 0.14, 0.70, 0.07, (PART_X1 / 2, PY, 2.62), M_TEAK)
box("part_cornice2", PART_X1 + 0.06, 0.64, 0.04, (PART_X1 / 2, PY, 2.57), M_TEAK)
for px in (0.11, PART_X1 - 0.11):
    box("part_corbel", 0.15, 0.62, 0.11, (px, PY, OPEN_Z1 + 0.035), M_TEAK)
for zz in (2.12, 2.44):
    box("part_shelf_edge", PART_X1 - 0.30, 0.03, 0.055, (PART_X1 / 2, PY - 0.25, zz), M_TEAK)
# 柜门：加凸起面板
for i in range(5):
    px = 0.42 + i * 0.78
    if px > PART_X1 - 0.3:
        break
    box("part_panel", 0.56, 0.012, 0.50, (px, PY - 0.295, 0.50), M_TEAK)

# 神台：帽檐、立柱、香枝、果盘
box("altar_crown1", 0.54, (ALT_Y1 - ALT_Y0) + 0.16, 0.06, (AX, AY, 2.03), M_ROSE)
box("altar_crown2", 0.42, (ALT_Y1 - ALT_Y0) + 0.02, 0.05, (AX, AY, 2.09), M_ROSE)
box("altar_crown_gold", 0.55, (ALT_Y1 - ALT_Y0) + 0.18, 0.012, (AX, AY, 1.995), M_GOLD)
for dy in (-1, 1):
    box("altar_pillar", 0.06, 0.06, 1.10, (AX - 0.225, AY + dy * ((ALT_Y1 - ALT_Y0) / 2 - 0.04), 1.52), M_ROSE)
    box("altar_pillar_gold", 0.07, 0.018, 1.10, (AX - 0.225, AY + dy * ((ALT_Y1 - ALT_Y0) / 2 - 0.075), 1.52), M_GOLD)
for k in range(3):
    cyl("incense_%d" % k, 0.0035, 0.13, (AX - 0.27 + (k - 1) * 0.018, AY + (k - 1) * 0.012, 1.11), M_DARK, verts=6)
for dy in (-0.26, 0.26):
    cyl("flame_e", 0.011, 0.055, (AX - 0.27, AY + dy, 1.155), M_FLAME, verts=8)
for dy in (-0.45, 0.45):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.05, location=(AX - 0.27, AY + dy, 1.05))
    bpy.context.object.data.materials.append(M_RED)
    bpy.ops.object.shade_smooth()

# 矮柜：面板 + 圆形拉手
box("lowcab_panel", 0.86, 0.012, 0.44, (LCX, LCY + 0.225, 0.33), M_YELLOW)
for dx in (-1, 1):
    cyl("lowcab_knob", 0.014, 0.02, (LCX + dx * 0.10, LCY + 0.24, 0.33), M_ROSE,
        rot=(math.pi / 2, 0, 0), verts=10)

# 墙面：插座、开关、挂历
box("socket1", 0.085, 0.012, 0.085, (5.9, 0.02, 1.30), M_WHITE)
box("socket1b", 0.09, 0.014, 0.09, (5.9, 0.012, 1.30), M_WHITE)
box("socket2", 0.085, 0.085, 0.012, (W - 0.01, 6.10, 1.30), M_WHITE)
box("calendar", 0.30, 0.012, 0.42, (3.30, 0.013, 1.62), M_WHITE)
box("calendar_top", 0.31, 0.016, 0.06, (3.30, 0.016, 1.86), M_RED)
box("door_wire", 0.010, 0.010, 1.30, (4.72, D - 0.06, 1.60), M_DARK)

# 桌面小物：茶杯、打火机、纸巾
cyl("mug1", 0.038, 0.085, (CX + 0.18, CY + 0.20, 0.505), M_CERAMIC, verts=18)
cyl("mug2", 0.036, 0.080, (CX - 0.22, CY - 0.28, 0.503), M_CERAMIC, verts=18)
box("ashtray", 0.11, 0.09, 0.025, (CX - 0.02, CY + 0.30, 0.487), M_MARBLE)
`;

const anchor = '# ───────────── 灯光 ─────────────';
if (!s.includes(anchor)) {
  console.error('MISS anchor');
  process.exit(1);
}
s = s.replace(anchor, insert + '\n' + anchor);
fs.writeFileSync(p, s);
console.log('detail block inserted');
