"""广东老宅 客餐厅 —— Blender 场景 v4
尺寸：东西宽 6.5 m，南北长 8.0 m，层高 3.1 m（用户给出：长 8 米多、宽 6-7 米）。
分区：南半是客厅（y 0-4.6），北半是餐厅（y 4.6-8.0）。
北墙（y=8）东端是入户门 —— 进门面向南，左手边（东墙）就是神台。
y=4.6 处是一道博古架隔断（x 0-4.2，中间可看穿），东段敞开连通餐厅。
东墙（x=6.5）是一整排带防盗网的窗，长板条沙发背靠东墙；窗下南端有绿黄矮柜。
"""
import bpy, math, os, random, sys
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "blender", "renders")
os.makedirs(OUT, exist_ok=True)

W, D, H = 6.5, 8.0, 3.1
T = 0.14
SILL, HEAD = 0.95, 2.35
WIN_Y0, WIN_Y1 = 1.55, 4.22        # 西墙长窗（停在隔断 y=4.6 之前）
ENT_X0, ENT_X1, ENT_H = 4.45, 5.40, 2.10   # 入户门（北墙东端）
PART_Y = 4.60                       # 隔断所在平面
PART_X1 = 4.20                      # 隔断西段宽度
OPEN_X0, OPEN_X1 = 0.35, 3.80       # 隔断视口
OPEN_Z0, OPEN_Z1 = 1.00, 1.95
ALT_Y0, ALT_Y1 = 2.90, 4.00         # 神台在东墙中部（远离门）

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'


def principled(m):
    return m.node_tree.nodes.get("Principled BSDF")


def mat(name, base, rough=0.6, metal=0.0, alpha=1.0, trans=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = principled(m)
    b.inputs["Base Color"].default_value = (*base, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
        m.blend_method = 'BLEND'
    if trans > 0:
        b.inputs["Transmission Weight"].default_value = trans
        m.blend_method = 'BLEND'
    return m


def floor_tiles():
    m = bpy.data.materials.new("floor_tile")
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = principled(m)
    coord = n.new("ShaderNodeTexCoord")
    mapping = n.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (1 / 0.8, 1 / 0.8, 1)
    brick = n.new("ShaderNodeTexBrick")
    brick.offset = 0.0
    brick.inputs["Color1"].default_value = (0.71, 0.67, 0.59, 1)
    brick.inputs["Color2"].default_value = (0.64, 0.60, 0.52, 1)
    brick.inputs["Mortar"].default_value = (0.33, 0.31, 0.28, 1)
    brick.inputs["Scale"].default_value = 1.0
    brick.inputs["Mortar Size"].default_value = 0.0035
    brick.inputs["Brick Width"].default_value = 1.0
    brick.inputs["Row Height"].default_value = 1.0
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 55
    noise.inputs["Detail"].default_value = 5
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.42
    ramp.color_ramp.elements[1].position = 0.66
    l.new(coord.outputs["Object"], mapping.inputs["Vector"])
    l.new(mapping.outputs["Vector"], brick.inputs["Vector"])
    l.new(brick.outputs["Color"], b.inputs["Base Color"])
    l.new(coord.outputs["Object"], noise.inputs["Vector"])
    l.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    mix = n.new("ShaderNodeMix")
    mix.data_type = 'FLOAT'
    mix.inputs[0].default_value = 0.5
    mix.inputs[2].default_value = 0.07
    mix.inputs[3].default_value = 0.30
    l.new(ramp.outputs["Color"], mix.inputs[0])
    l.new(mix.outputs[0], b.inputs["Roughness"])
    grout = n.new("ShaderNodeBump")
    grout.inputs["Strength"].default_value = 0.35
    grout.inputs["Distance"].default_value = 0.004
    l.new(brick.outputs["Fac"], grout.inputs["Height"])
    l.new(grout.outputs["Normal"], b.inputs["Normal"])
    return m


def wood(name, light, dark, rough=0.42, scale=9.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = principled(m)
    coord = n.new("ShaderNodeTexCoord")
    mapping = n.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (1.0, scale, scale)
    wave = n.new("ShaderNodeTexWave")
    wave.wave_type = 'BANDS'
    wave.bands_direction = 'Y'
    wave.inputs["Scale"].default_value = 1.1
    wave.inputs["Distortion"].default_value = 2.5
    wave.inputs["Detail"].default_value = 2.0
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*dark, 1)
    ramp.color_ramp.elements[0].position = 0.32
    ramp.color_ramp.elements[1].color = (*light, 1)
    l.new(coord.outputs["Object"], mapping.inputs["Vector"])
    l.new(mapping.outputs["Vector"], wave.inputs["Vector"])
    l.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    l.new(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    if b.inputs.get("Coat Weight"):
        b.inputs["Coat Weight"].default_value = 0.25
        b.inputs["Coat Roughness"].default_value = 0.22
    return m


def plaster():
    m = bpy.data.materials.new("wall_plaster")
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = principled(m)
    b.inputs["Roughness"].default_value = 0.93
    coord = n.new("ShaderNodeTexCoord")
    noise = n.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 2.8
    noise.inputs["Detail"].default_value = 10
    noise.inputs["Roughness"].default_value = 0.75
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.56, 0.55, 0.49, 1)
    ramp.color_ramp.elements[0].position = 0.36
    ramp.color_ramp.elements[1].color = (0.84, 0.82, 0.77, 1)
    # 低频水渍
    grit = n.new("ShaderNodeTexNoise")
    grit.inputs["Scale"].default_value = 0.55
    grit.inputs["Detail"].default_value = 6
    grit.inputs["Roughness"].default_value = 0.8
    grit_ramp = n.new("ShaderNodeValToRGB")
    grit_ramp.color_ramp.elements[0].position = 0.46
    grit_ramp.color_ramp.elements[0].color = (0.62, 0.60, 0.54, 1)
    grit_ramp.color_ramp.elements[1].position = 0.72
    grit_ramp.color_ramp.elements[1].color = (0.86, 0.84, 0.79, 1)
    # 极细颗粒凹凸
    fine = n.new("ShaderNodeTexNoise")
    fine.inputs["Scale"].default_value = 210
    fine.inputs["Detail"].default_value = 8
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.006
    l.new(coord.outputs["Object"], noise.inputs["Vector"])
    l.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    l.new(coord.outputs["Object"], grit.inputs["Vector"])
    l.new(grit.outputs["Fac"], grit_ramp.inputs["Fac"])
    l.new(coord.outputs["Object"], fine.inputs["Vector"])
    l.new(fine.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], b.inputs["Normal"])
    mixc = n.new("ShaderNodeMix")
    mixc.data_type = 'RGBA'
    mixc.blend_type = 'MULTIPLY'
    mixc.inputs[0].default_value = 0.55
    l.new(ramp.outputs["Color"], mixc.inputs[6])
    l.new(grit_ramp.outputs["Color"], mixc.inputs[7])
    l.new(mixc.outputs[2], b.inputs["Base Color"])
    return m


M_WALL = plaster()
M_FLOOR = floor_tiles()
M_TEAK = wood("teak", (0.43, 0.24, 0.10), (0.28, 0.14, 0.05), 0.42, 6.5)
M_ROSE = wood("rosewood", (0.25, 0.065, 0.042), (0.115, 0.028, 0.019), 0.30, 12.0)
M_DARK = mat("dark_metal", (0.03, 0.03, 0.035), 0.45, 0.5)
M_ALU = mat("aluminum", (0.60, 0.61, 0.62), 0.28, 0.9)
M_GLASS = mat("glass", (0.97, 0.99, 1.0), 0.01, 0.0, 1.0, 1.0)
M_TILE = mat("wall_tile", (0.81, 0.80, 0.76), 0.16)
M_RED = mat("altar_red", (0.33, 0.025, 0.025), 0.5)
M_GOLD = mat("gold", (0.56, 0.38, 0.11), 0.26, 0.95)
M_CERAMIC = mat("ceramic", (0.86, 0.85, 0.81), 0.2)
M_GREEN = mat("cabinet_green", (0.11, 0.13, 0.055), 0.5)
M_YELLOW = mat("cabinet_yellow", (0.58, 0.42, 0.10), 0.5)
M_WHITE = mat("white_plastic", (0.82, 0.82, 0.80), 0.45)
M_PET = mat("bottle_pet", (0.72, 0.82, 0.78), 0.12, 0.0, 1.0, 0.55)
M_CLOTH = mat("curtain", (0.46, 0.46, 0.45), 0.9)
M_MARBLE = mat("marble_top", (0.30, 0.31, 0.32), 0.16)
M_BASE = mat("baseboard", (0.10, 0.10, 0.11), 0.6)


def box(name, sx, sy, sz, loc, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = (sx, sy, sz)
    o.data.materials.append(material)
    return o


def cyl(name, r, h, loc, material, rot=(0, 0, 0), verts=24):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=loc, rotation=rot, vertices=verts)
    o = bpy.context.object
    o.name = name
    o.data.materials.append(material)
    return o


def boolean_cut(target, cutter):
    bpy.context.view_layer.objects.active = target
    m = target.modifiers.new("cut", 'BOOLEAN')
    m.operation = 'DIFFERENCE'
    m.object = cutter
    bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.data.objects.remove(cutter, do_unlink=True)


# ───────────── 地面 / 天花 ─────────────
bpy.ops.mesh.primitive_plane_add(size=1, location=(W / 2, D / 2, 0))
floor = bpy.context.object
floor.name = "floor"
floor.scale = (W, D, 1)
floor.data.materials.append(M_FLOOR)

bpy.ops.mesh.primitive_plane_add(size=1, location=(W / 2, D / 2, H), rotation=(math.pi, 0, 0))
ceil = bpy.context.object
ceil.name = "ceiling"
ceil.scale = (W, D, 1)
ceil.data.materials.append(M_WALL)

# 南墙 / 西墙
box("wall_south", W + 2 * T, T, H, (W / 2, -T / 2, H / 2), M_WALL)

# 西墙 + 长窗（进门右手边）
west = box("wall_west", T, D + 2 * T, H, (-T / 2, D / 2, H / 2), M_WALL)
boolean_cut(west, box("cut_win", T + 0.6, WIN_Y1 - WIN_Y0, HEAD - SILL,
                      (-T / 2, (WIN_Y0 + WIN_Y1) / 2, (SILL + HEAD) / 2), M_WALL))
box("tile_band", 0.012, WIN_Y1 - WIN_Y0 + 0.04, SILL, (0.009, (WIN_Y0 + WIN_Y1) / 2, SILL / 2), M_TILE)

# 东墙（整面，神台所在）
box("wall_east", T, D + 2 * T, H, (W + T / 2, D / 2, H / 2), M_WALL)

# 北墙 + 入户门洞
north = box("wall_north", W + 2 * T, T, H, (W / 2, D + T / 2, H / 2), M_WALL)
boolean_cut(north, box("cut_ent", ENT_X1 - ENT_X0, T + 0.6, ENT_H,
                       ((ENT_X0 + ENT_X1) / 2, D + T / 2, ENT_H / 2), M_WALL))

# 隔断墙所在平面 y=PART_Y：只有西段是隔断，东段敞开
# 隔断上方的过梁（贴墙，厚 0.1 不与墙面共面）
box("part_beam", PART_X1, 0.30, 0.22, (PART_X1 / 2, PART_Y + 0.10, 2.72), M_TEAK)

# 北侧入户小厅（封闭）
box("hall_floor", 2.4, 2.0, 0.02, ((ENT_X0 + ENT_X1) / 2, D + 1.0, 0.01), M_FLOOR)
box("hall_back", 2.4, 0.12, H, ((ENT_X0 + ENT_X1) / 2, D + 2.0, H / 2), M_WALL)
box("hall_left", 0.12, 2.0, H, (ENT_X0 - 0.06, D + 1.0, H / 2), M_WALL)
box("hall_right", 0.12, 2.0, H, (ENT_X1 + 0.06, D + 1.0, H / 2), M_WALL)
box("hall_ceil", 2.4, 2.0, 0.02, ((ENT_X0 + ENT_X1) / 2, D + 1.0, 2.55), M_WALL)

# 入户门套 + 门槛石
for dx in (-1, 1):
    box("ent_jamb", 0.10, T + 0.02, ENT_H,
        ((ENT_X0 + ENT_X1) / 2 + dx * ((ENT_X1 - ENT_X0) / 2 - 0.05), D + T / 2, ENT_H / 2), M_TEAK)
box("ent_head", ENT_X1 - ENT_X0, T + 0.02, 0.10, ((ENT_X0 + ENT_X1) / 2, D + T / 2, ENT_H - 0.05), M_TEAK)
box("ent_sill", ENT_X1 - ENT_X0, T + 0.06, 0.02, ((ENT_X0 + ENT_X1) / 2, D + T / 2, 0.01), M_MARBLE)

# 踢脚线
box("skirt_south", W, 0.02, 0.12, (W / 2, 0.012, 0.06), M_BASE)
box("skirt_west", 0.02, D, 0.12, (0.012, D / 2, 0.06), M_BASE)
box("skirt_east", 0.02, D, 0.12, (W - 0.012, D / 2, 0.06), M_BASE)
box("skirt_north", W, 0.02, 0.12, (W / 2, D - 0.012, 0.06), M_BASE)

# ───────────── 西墙窗（进门右手） ─────────────
fz = (SILL + HEAD) / 2
fy = (WIN_Y0 + WIN_Y1) / 2
box("win_top", 0.11, WIN_Y1 - WIN_Y0, 0.05, (-0.02, fy, HEAD - 0.025), M_ALU)
box("win_bot", 0.13, WIN_Y1 - WIN_Y0, 0.05, (-0.01, fy, SILL + 0.035), M_ALU)
for yy in (WIN_Y0, WIN_Y1):
    box("win_side", 0.11, 0.05, HEAD - SILL, (-0.02, yy, fz), M_ALU)
n_m = 4
for k in range(1, n_m):
    yy = WIN_Y0 + (WIN_Y1 - WIN_Y0) * k / n_m
    box("win_mullion", 0.09, 0.045, HEAD - SILL, (-0.02, yy, fz), M_ALU)
box("win_glass", 0.006, WIN_Y1 - WIN_Y0 - 0.05, HEAD - SILL - 0.05, (-0.02, fy, fz), M_GLASS)
n = int((WIN_Y1 - WIN_Y0) / 0.16)
for i in range(n + 1):
    yy = WIN_Y0 + (WIN_Y1 - WIN_Y0) * i / n
    cyl("grille_v", 0.007, HEAD - SILL, (-0.14, yy, fz), M_DARK, verts=8)
for zz in (SILL + 0.15, fz, HEAD - 0.15):
    cyl("grille_h", 0.007, WIN_Y1 - WIN_Y0, (-0.14, fy, zz), M_DARK, rot=(math.pi / 2, 0, 0), verts=8)

# 窗帘（窗两端各一片）
for y0, sgn in ((WIN_Y0 + 0.20, 1), (WIN_Y1 - 0.30, -1)):
    for k in range(4):
        box("curtain_%d" % k, 0.05, 0.16, 1.45, (0.14, y0 + sgn * k * 0.15, HEAD - 0.75), M_CLOTH,
            rot=(0, 0, math.radians(-3 * sgn)))
    box("curtain_rod", 0.04, 0.9, 0.04, (0.14, y0 + sgn * 0.25, HEAD + 0.06), M_DARK)

# ───────────── 博古架隔断（y=PART_Y，x 0-PART_X1，面朝南） ─────────────
PY = PART_Y
box("part_counter", PART_X1, 0.60, 0.06, (PART_X1 / 2, PY, 0.94), M_TEAK)
box("part_body", PART_X1, 0.54, 0.88, (PART_X1 / 2, PY, 0.47), M_TEAK)
for i in range(5):
    px = 0.42 + i * 0.78
    if px > PART_X1 - 0.3:
        break
    box("part_door", 0.70, 0.02, 0.64, (px, PY - 0.28, 0.50), M_TEAK)
    box("part_knob", 0.02, 0.03, 0.05, (px + 0.28, PY - 0.30, 0.50), M_GOLD)

for px in (0.07, PART_X1 - 0.07):
    box("part_post", 0.14, 0.62, 2.60, (px, PY, 1.30), M_TEAK)
box("part_head", PART_X1, 0.62, 0.18, (PART_X1 / 2, PY, OPEN_Z1 + 0.09), M_TEAK)
box("part_sill", PART_X1, 0.62, 0.06, (PART_X1 / 2, PY, OPEN_Z0 - 0.03), M_TEAK)
# 视口上方的两层格架
for zz in (2.12, 2.44):
    box("part_shelf", PART_X1 - 0.30, 0.50, 0.04, (PART_X1 / 2, PY, zz), M_TEAK)
for px in (1.10, 2.10, 3.10):
    box("part_div", 0.03, 0.50, 0.64, (px, PY, 2.28), M_TEAK)

random.seed(19)
for i in range(16):
    px = 0.30 + random.random() * (PART_X1 - 0.6)
    zz = random.choice([2.14, 2.46])
    r = 0.04 + random.random() * 0.032
    hh = 0.10 + random.random() * 0.15
    cyl("part_jar_%d" % i, r, hh, (px, PY + 0.02, zz + hh / 2), random.choice([M_CERAMIC, M_RED, M_GOLD]), verts=14)
box("part_redbox", 0.26, 0.20, 0.10, (2.10, PY - 0.05, 0.99), M_RED)
cyl("part_tissue", 0.06, 0.10, (0.90, PY - 0.10, 1.00), M_WHITE, verts=16)
box("part_paper", 0.22, 0.30, 0.01, (2.55, PY - 0.06, 0.97), M_WHITE)

# 餐厅格栅吊顶（y 4.6-8.0）
for i in range(11):
    box("lat_x", W - 0.6, 0.04, 0.06, (W / 2, PART_Y + 0.35 + i * 0.30, 2.78), M_TEAK)
for j in range(21):
    box("lat_y", 0.04, 3.2, 0.06, (0.35 + j * 0.30, D - 1.7, 2.84), M_TEAK)

# ───────────── 神台（东墙，入户门左手边） ─────────────
AY = (ALT_Y0 + ALT_Y1) / 2
AX = W - 0.26
box("altar_body", 0.46, ALT_Y1 - ALT_Y0, 1.96, (AX, AY, 0.98), M_ROSE)
box("altar_back", 0.02, (ALT_Y1 - ALT_Y0) - 0.12, 1.16, (AX - 0.23, AY, 1.34), M_RED)
box("altar_frame", 0.04, (ALT_Y1 - ALT_Y0) - 0.06, 1.22, (AX - 0.225, AY, 1.34), M_GOLD)
box("altar_mantel", 0.74, (ALT_Y1 - ALT_Y0) + 0.06, 0.05, (AX - 0.11, AY, 0.96), M_ROSE)
box("altar_plaque", 0.01, 0.34, 0.46, (AX - 0.225, AY, 1.46), M_GOLD)
cyl("censer", 0.08, 0.10, (AX - 0.34, AY, 1.035), M_GOLD, verts=20)
for dy in (-0.26, 0.26):
    cyl("candle", 0.021, 0.16, (AX - 0.34, AY + dy, 1.065), M_RED, verts=12)
    cyl("flame", 0.010, 0.05, (AX - 0.34, AY + dy, 1.17), M_GOLD, verts=8)
for dy in (-0.42, 0.42):
    cyl("fruit_plate", 0.10, 0.03, (AX - 0.34, AY + dy, 1.0), M_GOLD, verts=20)
    for k in range(3):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.038, location=(AX - 0.34 + (k - 1) * 0.076, AY + dy, 1.053))
        fr = bpy.context.object
        fr.data.materials.append(M_GOLD)

# ───────────── 板条沙发（背靠东墙，面朝西） ─────────────
def slat_sofa(cy, length, x_back=W - 0.34, depth=0.70, side=1):
    """side=+1 背靠东墙（朝西），side=-1 背靠西墙（朝东）"""
    x_mid = x_back - side * depth / 2
    n_s = int(length / 0.074)
    for i in range(n_s):
        yy = cy - length / 2 + 0.05 + i * 0.074
        cyl("seat_slat", 0.021, depth - 0.11, (x_mid, yy, 0.405), M_ROSE,
            rot=(0, math.pi / 2, 0), verts=10)
    for dy in (-1, 1):
        cyl("seat_end", 0.030, depth, (x_mid, cy + dy * (length / 2 - 0.018), 0.372), M_ROSE,
            rot=(0, math.pi / 2, 0), verts=14)
    box("seat_rail", depth - 0.02, length - 0.04, 0.03, (x_mid, cy, 0.352), M_ROSE)
    n_b = int(length / 0.108)
    for i in range(n_b):
        yy = cy - length / 2 + 0.062 + i * 0.108
        cyl("back_slat", 0.019, 0.44, (x_back + side * 0.02, yy, 0.655), M_ROSE, verts=10)
    box("back_top", 0.075, length, 0.05, (x_back + side * 0.015, cy, 0.875), M_ROSE)
    box("back_rail", 0.06, length, 0.045, (x_back + side * 0.015, cy, 0.435), M_ROSE)
    for dy in (-1, 1):
        yy = cy + dy * (length / 2 - 0.02)
        # 扶手：圆木 + 前端下弯的立柱
        cyl("arm", 0.026, depth + 0.02, (x_mid + side * 0.02, yy, 0.660), M_ROSE,
            rot=(0, math.pi / 2, 0), verts=12)
        cyl("arm_post", 0.024, 0.26, (x_mid + side * (depth / 2 - 0.02), yy, 0.52), M_ROSE, verts=12)
        cyl("arm_bend", 0.026, 0.10, (x_mid + side * (depth / 2 - 0.02), yy, 0.665), M_ROSE,
            rot=(math.pi / 2, 0, 0), verts=12)
    for dy in (-1, 1):
        for dx in (-1, 1):
            cyl("leg", 0.023, 0.33, (x_mid + dx * (depth / 2 - 0.05), cy + dy * (length / 2 - 0.07), 0.165),
                M_ROSE, verts=12)


slat_sofa(cy=2.86, length=2.48, x_back=0.34, side=-1)   # 最长的椅子：靠西窗（y 1.62 - 4.10）
slat_sofa(cy=3.00, length=1.35, x_back=3.92, side=1)    # 小椅子：茶几东侧，面向窗（y 2.325 - 3.675）

# 长椅北端的玻璃小几（照片里靠墙那个，放纸巾盒）
STX, STY = 0.78, 3.94
box("stbl_glass", 0.52, 0.46, 0.016, (STX, STY, 0.52), M_GLASS)
for dx in (-1, 1):
    for dy in (-1, 1):
        box("stbl_leg", 0.04, 0.04, 0.50, (STX + dx * 0.22, STY + dy * 0.18, 0.25), M_ROSE)
box("stbl_rim", 0.52, 0.03, 0.03, (STX, STY - 0.23, 0.50), M_ROSE)
box("stbl_rim", 0.52, 0.03, 0.03, (STX, STY + 0.23, 0.50), M_ROSE)
box("tissue", 0.13, 0.10, 0.09, (STX + 0.05, STY, 0.57), M_WHITE)

# 茶几
CX, CY = 2.45, 3.00
box("tbl_glass", 0.72, 1.05, 0.018, (CX, CY, 0.46), M_GLASS)
for dx in (-1, 1):
    for dy in (-1, 1):
        box("tbl_leg", 0.05, 0.05, 0.45, (CX + dx * 0.32, CY + dy * 0.48, 0.225), M_ROSE)
for dy in (-1, 1):
    box("tbl_rail", 0.66, 0.05, 0.05, (CX, CY + dy * 0.48, 0.42), M_ROSE)
for dx in (-1, 1):
    box("tbl_rail2", 0.05, 0.99, 0.05, (CX + dx * 0.32, CY, 0.42), M_ROSE)
box("tbl_shelf", 0.64, 0.97, 0.018, (CX, CY, 0.10), M_ROSE)
cyl("bowl", 0.10, 0.05, (CX, CY - 0.12, 0.49), M_CERAMIC, verts=24)

# 绿黄矮柜（东墙南端，窗下）
LCX, LCY = 2.55, 0.26
box("lowcab", 0.95, 0.42, 0.62, (LCX, LCY, 0.31), M_GREEN)
box("lowcab_top", 1.00, 0.46, 0.03, (LCX, LCY, 0.63), M_YELLOW)
for i in range(2):
    box("drawer", 0.88, 0.02, 0.16, (LCX, LCY + 0.21, 0.20 + i * 0.21), M_YELLOW)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.15, location=(LCX + 0.28, LCY + 0.02, 0.80))
buddha = bpy.context.object
buddha.scale = (0.85, 1.0, 1.15)
buddha.data.materials.append(mat("buddha", (0.09, 0.075, 0.065), 0.55))

# 西墙边柜 + 杂物
box("sideboard", 0.42, 1.20, 0.80, (W - 0.24, 5.20, 0.40), M_TEAK)
box("sideboard_top", 0.46, 1.24, 0.04, (W - 0.24, 5.20, 0.82), M_TEAK)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.22, location=(W - 0.26, 5.30, 1.06))
cloth = bpy.context.object
cloth.scale = (0.8, 1.3, 0.6)
cloth.data.materials.append(mat("cloth_pile", (0.11, 0.10, 0.11), 0.85))
bpy.ops.object.shade_smooth()

# 吊扇
FX, FY = 3.10, 2.70
cyl("fan_rod", 0.018, 0.26, (FX, FY, H - 0.13), M_DARK, verts=10)
cyl("fan_motor", 0.085, 0.09, (FX, FY, H - 0.28), M_DARK, verts=20)
for i in range(3):
    a = i * 2 * math.pi / 3
    bpy.ops.mesh.primitive_cube_add(size=1, location=(FX + math.cos(a) * 0.42, FY + math.sin(a) * 0.42, H - 0.31),
                                    rotation=(0, 0, a))
    bl = bpy.context.object
    bl.name = "fan_blade"
    bl.scale = (0.60, 0.12, 0.009)
    bl.data.materials.append(M_TEAK)

# 落地扇
bpy.ops.mesh.primitive_cylinder_add(radius=0.16, depth=0.03, location=(1.45, 3.90, 0.015))
base = bpy.context.object
base.data.materials.append(M_WHITE)
cyl("ffan_pole", 0.013, 1.05, (1.45, 3.90, 0.54), M_WHITE, verts=12)
cyl("ffan_head", 0.075, 0.16, (1.45, 3.90, 1.10), M_WHITE, rot=(0, math.pi / 2, 0), verts=20)
for rr in (0.205, 0.145, 0.085):
    bpy.ops.mesh.primitive_torus_add(location=(1.34, 3.90, 1.10), major_radius=rr, minor_radius=0.006,
                                     major_segments=28, minor_segments=6, rotation=(0, math.pi / 2, 0))
    bpy.context.object.data.materials.append(M_ALU)
for k in range(8):
    a = k * math.pi / 4
    cyl("ffan_spoke", 0.004, 0.20, (1.34, 3.90 + math.cos(a) * 0.10, 1.10 + math.sin(a) * 0.10),
        M_ALU, rot=(0, 0, 0), verts=6)
for k in range(3):
    a = k * 2 * math.pi / 3
    box("ffan_blade", 0.02, 0.075, 0.15,
        (1.38, 3.90 + math.cos(a) * 0.13, 1.10 + math.sin(a) * 0.13), M_WHITE, rot=(a, 0, 0))

# 杂物：矿泉水瓶、红塑料袋
cyl("bottle", 0.030, 0.22, (1.80, 3.55, 0.48), M_PET, verts=12)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.19, location=(1.35, 3.86, 0.12))
bag = bpy.context.object
bag.scale = (1.0, 0.9, 0.45)
bag.data.materials.append(mat("red_bag", (0.45, 0.03, 0.04), 0.65))
bpy.ops.object.shade_smooth()

# ───────────── 餐厅家具 ─────────────
# 长方形全红木餐桌，靠北侧（餐厅北墙、入户门西侧），长边沿东西
TX, TY = 2.70, 7.53
TL, TW = 1.50, 0.82      # 长(x) × 宽(y)
TH = 0.78
box("dtable_top", TL, TW, 0.055, (TX, TY, TH), M_ROSE)
box("dtable_apron", TL - 0.10, TW - 0.10, 0.09, (TX, TY, TH - 0.075), M_ROSE)
for dx in (-TL / 2 + 0.09, TL / 2 - 0.09):
    for dy in (-TW / 2 + 0.09, TW / 2 - 0.09):
        box("dtable_leg", 0.075, 0.075, TH - 0.03, (TX + dx, TY + dy, (TH - 0.03) / 2), M_ROSE)
for dx in (-TL / 2 + 0.09, TL / 2 - 0.09):
    box("dtable_stretcher", 0.035, TW - 0.16, 0.035, (TX + dx, TY, 0.16), M_ROSE)
TOPZ = TH + 0.0275
cyl("dtable_bowl", 0.075, 0.05, (TX + 0.28, TY + 0.12, TOPZ + 0.025), M_WHITE, verts=24)
box("dtable_phone", 0.075, 0.15, 0.008, (TX + 0.12, TY - 0.10, TOPZ + 0.004), mat("phone_dark", (0.03, 0.03, 0.035), 0.35))
for i, (dx, dy) in enumerate(((0.42, 0.16), (0.34, 0.24))):
    cyl("dtable_bottle", 0.028, 0.20, (TX + dx, TY + dy, TOPZ + 0.10), M_PET, verts=12)


def dining_chair(name, px, py, face_angle):
    """红木靠背餐椅；face_angle 为椅子朝向（弧度，0 = 朝 +x）"""
    ca, sa = math.cos(face_angle), math.sin(face_angle)

    def L(dx, dy, z):
        return (px + dx * ca - dy * sa, py + dx * sa + dy * ca, z)

    box(name + "_seat", 0.42, 0.42, 0.04, L(0, 0, 0.45), M_ROSE, rot=(0, 0, face_angle))
    for dx in (-1, 1):
        for dy in (-1, 1):
            box(name + "_leg", 0.038, 0.038, 0.45, L(dx * 0.18, dy * 0.18, 0.225), M_ROSE, rot=(0, 0, face_angle))
    for dy in (-1, 1):
        box(name + "_post", 0.038, 0.038, 0.52, L(-0.20, dy * 0.18, 0.71), M_ROSE, rot=(0, 0, face_angle))
    box(name + "_toprail", 0.05, 0.42, 0.06, L(-0.20, 0, 0.94), M_ROSE, rot=(0, 0, face_angle))
    box(name + "_splat", 0.022, 0.16, 0.36, L(-0.20, 0, 0.70), M_ROSE, rot=(0, 0, face_angle))
    box(name + "_seat_rail", 0.42, 0.03, 0.03, L(0, 0.18, 0.44), M_ROSE, rot=(0, 0, face_angle))


# 桌位：桌子靠北墙，3 把红木椅排在南侧，面朝北（+y）
for i, dx in enumerate((-0.45, 0.0, 0.45)):
    dining_chair("dchair_n%d" % i, TX + dx, TY - TW / 2 - 0.30, math.pi / 2)

# 厨房门洞（餐厅西墙）
box("kitchen_dark", 0.04, 0.95, 2.0, (0.05, 7.30, 1.00), mat("kitchen_void", (0.045, 0.045, 0.05), 0.9))
box("kitchen_frame", 0.06, 1.03, 2.06, (0.075, 7.30, 1.03), M_TEAK)
box("kitchen_hole", 0.02, 0.89, 1.94, (0.10, 7.30, 0.97), mat("kitchen_void2", (0.03, 0.03, 0.035), 0.9))

# ───────────── 室外 ─────────────
box("nb_wall", 0.4, 12.0, 3.0, (-4.0, 3.2, 1.5), mat("nb_concrete", (0.36, 0.35, 0.33), 0.88))
for i in range(4):
    for j in range(2):
        box("nb_win", 0.05, 0.9, 1.1, (-3.83, 0.2 + i * 1.9, 0.95 + j * 1.25),
            mat("nb_glass", (0.04, 0.05, 0.06), 0.15))
box("street", 0.02, 12.0, 0.02, (-3.6, 3.2, -0.05), mat("street_ground", (0.12, 0.12, 0.12), 0.7))


# ───────────── 细节补充（线脚 / 雕饰 / 烛火 / 插座 / 挂历） ─────────────
M_FLAME = bpy.data.materials.new("flame")
M_FLAME.use_nodes = True
_bf = M_FLAME.node_tree.nodes["Principled BSDF"]
_bf.inputs["Base Color"].default_value = (1.0, 0.72, 0.36, 1)
_bf.inputs["Emission Color"].default_value = (1.0, 0.58, 0.20, 1)
_bf.inputs["Emission Strength"].default_value = 4.0

# 隔断：顶部线脚、托角、层板前缘线
box("part_cornice", PART_X1, 0.70, 0.07, (0.10 + PART_X1 / 2, PY, 2.62), M_TEAK)
box("part_cornice2", PART_X1 - 0.06, 0.64, 0.04, (0.10 + (PART_X1 - 0.06) / 2, PY, 2.57), M_TEAK)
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
    cyl("incense_%d" % k, 0.0035, 0.13, (AX - 0.34 + (k - 1) * 0.018, AY + (k - 1) * 0.012, 1.125), M_DARK, verts=6)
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

# ───────────── 灯光 ─────────────
world = bpy.data.worlds.new("W")
scene.world = world
world.use_nodes = True
nt = world.node_tree
bg = nt.nodes["Background"]
sky = nt.nodes.new("ShaderNodeTexSky")
sky.sky_type = 'MULTIPLE_SCATTERING'
sky.sun_elevation = math.radians(20)
sky.sun_rotation = math.radians(195)
bg.inputs["Strength"].default_value = 0.09
nt.links.new(sky.outputs["Color"], bg.inputs["Color"])

bpy.ops.object.light_add(type='AREA', location=(-0.34, fy, fz), rotation=(0, math.radians(90), 0))
wl = bpy.context.object
wl.data.energy = 12
wl.data.size = (WIN_Y1 - WIN_Y0) * 0.92
wl.data.size_y = (HEAD - SILL) * 0.92
wl.data.color = (0.77, 0.86, 1.0)

bpy.ops.object.light_add(type='SUN', location=(-18.0, fy - 3.6, 4.2))
sun = bpy.context.object
sun.rotation_euler = (Vector((4.2, fy - 2.6, 0.10)) - sun.location).to_track_quat('-Z', 'Y').to_euler()
sun.data.energy = 12.0
sun.data.angle = math.radians(0.9)
sun.data.color = (1.0, 0.90, 0.75)

bpy.ops.object.light_add(type='AREA', location=(2.05, 1.25, H - 0.08), rotation=(0, 0, 0))
tube = bpy.context.object
tube.data.energy = 40
tube.data.size = 1.20
tube.data.size_y = 0.11
tube.data.color = (1.0, 0.96, 0.90)
box("tube_fixture", 1.24, 0.11, 0.05, (2.05, 1.25, H - 0.04), M_WHITE)

bpy.ops.object.light_add(type='AREA', location=(3.2, 1.0, H - 0.10), rotation=(math.radians(-72), 0, math.radians(180)))
fill = bpy.context.object
fill.data.energy = 10
fill.data.size = 2.6
fill.data.color = (1.0, 0.94, 0.86)
fill.data.shape = 'RECTANGLE'
fill.data.size_y = 1.8

bpy.ops.object.light_add(type='POINT', location=(AX - 0.27, AY, 1.10))
cand = bpy.context.object
cand.data.energy = 7
cand.data.color = (1.0, 0.56, 0.24)
cand.data.shadow_soft_size = 0.04

bpy.ops.object.light_add(type='AREA', location=(TX, TY, 2.55))
dl = bpy.context.object
dl.data.energy = 55
dl.data.size = 2.2
dl.data.color = (1.0, 0.88, 0.72)

bpy.ops.object.light_add(type='AREA', location=((ENT_X0 + ENT_X1) / 2, D + 1.2, 2.4))
hl = bpy.context.object
hl.data.energy = 30
hl.data.size = 0.9
hl.data.color = (1.0, 0.85, 0.65)

# ───────────── 相机 ─────────────
def add_cam(name, loc, target, lens):
    bpy.ops.object.camera_add(location=loc)
    c = bpy.context.object
    c.name = name
    c.data.lens = lens
    c.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return c


cam1 = add_cam("cam_photo1", (5.30, 1.15, 1.58), (0.90, 3.80, 1.12), 18)    # 照片1：小椅子侧看向长椅+窗
cam2 = add_cam("cam_photo2", (4.90, 7.40, 1.60), (1.10, 4.55, 1.30), 18)    # 照片2：进门看隔断
cam3 = add_cam("cam_photo3", (4.10, 2.10, 1.55), (0.10, 3.05, 1.28), 17)    # 照片3：正对窗

scene.render.engine = 'CYCLES'
scene.cycles.samples = 160
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 10
scene.cycles.caustics_reflective = False
scene.cycles.sample_clamp_indirect = 3.0
scene.render.resolution_x = 1600
scene.render.resolution_y = 1200
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'

EXPORT = "--export" in sys.argv
NORENDER = "--no-render" in sys.argv

FLAT = {
    "floor_tile": (0.62, 0.58, 0.50, 1, 0.35),
    "wall_plaster": (0.80, 0.78, 0.73, 1, 0.92),
    "teak": (0.36, 0.20, 0.08, 1, 0.42),
    "rosewood": (0.21, 0.058, 0.038, 1, 0.30),
    "dark_metal": (0.05, 0.05, 0.05, 1, 0.45),
    "aluminum": (0.60, 0.61, 0.62, 1, 0.28),
    "glass": (0.88, 0.93, 0.98, 0.22, 0.05),
    "wall_tile": (0.80, 0.79, 0.75, 1, 0.16),
    "altar_red": (0.33, 0.03, 0.03, 1, 0.50),
    "gold": (0.55, 0.37, 0.11, 1, 0.26),
    "ceramic": (0.86, 0.85, 0.81, 1, 0.20),
    "cabinet_green": (0.11, 0.13, 0.055, 1, 0.50),
    "cabinet_yellow": (0.58, 0.42, 0.10, 1, 0.50),
    "white_plastic": (0.82, 0.82, 0.80, 1, 0.45),
    "bottle_pet": (0.72, 0.82, 0.78, 0.35, 0.12),
    "curtain": (0.42, 0.42, 0.41, 1, 0.90),
    "marble_top": (0.30, 0.31, 0.32, 1, 0.16),
    "baseboard": (0.10, 0.10, 0.11, 1, 0.60),
    "buddha": (0.09, 0.075, 0.065, 1, 0.55),
    "nb_concrete": (0.36, 0.35, 0.33, 1, 0.88),
    "nb_glass": (0.04, 0.05, 0.06, 1, 0.15),
    "street_ground": (0.12, 0.12, 0.12, 1, 0.70),
    "cloth_pile": (0.11, 0.10, 0.11, 1, 0.85),
    "red_bag": (0.45, 0.03, 0.04, 1, 0.65),
    "kitchen_void": (0.045, 0.045, 0.05, 1, 0.90),
    "kitchen_void2": (0.03, 0.03, 0.035, 1, 0.90),
}
if EXPORT:
    for _m in bpy.data.materials:
        if _m.name in FLAT:
            r, g, b, a, rough = FLAT[_m.name]
            if not _m.use_nodes:
                _m.use_nodes = True
            _b = _m.node_tree.nodes.get("Principled BSDF")
            if _b is None:
                continue
            for _l in list(_m.node_tree.links):
                if _l.to_socket == _b.inputs["Base Color"]:
                    _m.node_tree.links.remove(_l)
            _b.inputs["Base Color"].default_value = (r, g, b, 1)
            _b.inputs["Roughness"].default_value = rough
            if a < 1:
                _b.inputs["Alpha"].default_value = a
                _m.blend_method = 'BLEND'

# 统一倒角（Cycles 渲染与 GLB 导出都会应用）
for ob in bpy.data.objects:
    if ob.type == 'MESH' and not ob.name.startswith(("nb_", "street")):
        m = ob.modifiers.new("bevel", 'BEVEL')
        m.width = 0.0032
        m.segments = 2
        m.limit_method = 'ANGLE'
        m.angle_limit = math.radians(35)
        m.use_clamp_overlap = True

if EXPORT:
    for _c in [o for o in bpy.data.objects if o.type == 'CAMERA']:
        bpy.data.objects.remove(_c, do_unlink=True)
    for _l in [o for o in bpy.data.objects if o.type == 'LIGHT']:
        bpy.data.objects.remove(_l, do_unlink=True)
    os.makedirs(os.path.join(ROOT, "blender", "exports"), exist_ok=True)
    glb = os.path.join(ROOT, "blender", "exports", "room.glb")
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', export_apply=True,
                              export_yup=True, use_selection=False)
    print("GLB", glb, os.path.getsize(glb))

ONLY1 = "--only1" in sys.argv
for cam, fn in (((cam1 if not EXPORT else None), "room_v4_cam1.png"),
                ((cam2 if not (EXPORT or ONLY1) else None), "room_v4_cam2.png"),
                ((cam3 if not (EXPORT or ONLY1) else None), "room_v4_cam3.png")):
    if cam is None or NORENDER or EXPORT:
        continue
    scene.camera = cam
    scene.render.filepath = os.path.join(OUT, fn)
    bpy.ops.render.render(write_still=True)
    print("DONE", scene.render.filepath)


# ───────────── 打开 .blend 时的默认视角 ─────────────
try:
    scene.camera = cam1
    scene.frame_set(1)
    for _scr in bpy.data.screens:
        for _area in _scr.areas:
            if _area.type == 'VIEW_3D':
                _sp = _area.spaces[0]
                _sp.shading.type = 'MATERIAL'
                _sp.shading.use_scene_lights = True
                _sp.shading.use_scene_world = True
                _sp.region_3d.view_perspective = 'CAMERA'
    scene.render.filepath = os.path.join(OUT, "room_v4_cam1.png")
except Exception as _e:
    print("viewport preset skipped:", _e)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "room.blend"))
print("SAVED", os.path.join(ROOT, "blender", "room.blend"))
