import fs from 'node:fs';
const p = 'blender/build_room.py';
let s = fs.readFileSync(p, 'utf8');

const oldBlock = `# ───────────── 餐厅家具 ─────────────
TX, TY = 2.55, 6.35
bpy.ops.mesh.primitive_cylinder_add(radius=0.78, depth=0.05, location=(TX, TY, 0.75), vertices=48)
top = bpy.context.object
top.data.materials.append(M_MARBLE)
cyl("dtable_base", 0.11, 0.72, (TX, TY, 0.40), M_TEAK, verts=16)
cyl("dtable_foot", 0.32, 0.04, (TX, TY, 0.02), M_TEAK, verts=24)
for i in range(4):
    a = i * math.pi / 2 + math.pi / 4
    px, py = TX + math.cos(a) * 1.0, TY + math.sin(a) * 1.0
    box("dchair_seat", 0.44, 0.44, 0.04, (px, py, 0.44), M_TEAK, rot=(0, 0, a))
    box("dchair_back", 0.44, 0.05, 0.46, (px + math.cos(a) * 0.21, py + math.sin(a) * 0.21, 0.69), M_TEAK, rot=(0, 0, a))
    for dx in (-1, 1):
        for dy in (-1, 1):
            box("dchair_leg", 0.04, 0.04, 0.44,
                (px + dx * 0.18 * math.cos(a) - dy * 0.18 * math.sin(a),
                 py + dx * 0.18 * math.sin(a) + dy * 0.18 * math.cos(a), 0.22), M_TEAK)
    cyl("dchair_bottle", 0.028, 0.22, (px, py, 0.57), M_PET, verts=10)`;

const newBlock = `# ───────────── 餐厅家具 ─────────────
# 长方形全红木餐桌，靠东墙（客厅视角的右侧墙），长边沿南北
TX, TY = W - 0.52, 6.30
TL, TW = 1.50, 0.82      # 长(y) × 宽(x)
TH = 0.78                # 桌面上表面高度约 0.81
box("dtable_top", TW, TL, 0.055, (TX, TY, TH), M_ROSE)
box("dtable_apron", TW - 0.10, TL - 0.10, 0.09, (TX, TY, TH - 0.075), M_ROSE)
for dy in (-TL / 2 + 0.09, TL / 2 - 0.09):
    for dx in (-TW / 2 + 0.09, TW / 2 - 0.09):
        box("dtable_leg", 0.075, 0.075, TH - 0.03, (TX + dx, TY + dy, (TH - 0.03) / 2), M_ROSE)
for dy in (-TL / 2 + 0.09, TL / 2 - 0.09):
    box("dtable_stretcher", TW - 0.16, 0.035, 0.035, (TX, TY + dy, 0.16), M_ROSE)
# 桌面摆设（放在桌面上，不穿插）
TOPZ = TH + 0.0275
cyl("dtable_bowl", 0.075, 0.05, (TX - 0.12, TY + 0.28, TOPZ + 0.025), M_WHITE, verts=24)
box("dtable_phone", 0.075, 0.15, 0.008, (TX + 0.10, TY + 0.12, TOPZ + 0.004), mat("phone_dark", (0.03, 0.03, 0.035), 0.35))
for i, (dx, dy) in enumerate(((0.16, -0.42), (0.24, -0.34))):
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


# 桌位：西侧放两把朝 +x（面向桌子），南北两端各一把
dining_chair("dchair_w1", TX - TW / 2 - 0.30, TY - 0.36, 0)
dining_chair("dchair_w2", TX - TW / 2 - 0.30, TY + 0.36, 0)
dining_chair("dchair_s", TX, TY - TL / 2 - 0.30, math.pi / 2)
dining_chair("dchair_n", TX, TY + TL / 2 + 0.30, -math.pi / 2)`;

if (!s.includes(oldBlock)) {
  console.error('OLD BLOCK NOT FOUND');
  process.exit(1);
}
s = s.replace(oldBlock, newBlock);
fs.writeFileSync(p, s);
console.log('dining set replaced');
