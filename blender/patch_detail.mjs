import fs from 'node:fs';

const p = 'blender/build_room.py';
let s = fs.readFileSync(p, 'utf8');
const rep = (a, b) => {
  if (!s.includes(a)) { console.error('MISS: ' + a.slice(0, 70)); return; }
  s = s.split(a).join(b);
};

// ── 1. 板条沙发：圆木条 + 圆腿，替掉方盒子 ──
rep(`    n_s = int(length / 0.072)
    for i in range(n_s):
        yy = cy - length / 2 + 0.05 + i * 0.072
        box("seat_slat", depth - 0.12, 0.046, 0.030, (x_mid, yy, 0.40), M_ROSE)
    for dy in (-1, 1):
        box("seat_end", depth, 0.05, 0.06, (x_mid, cy + dy * (length / 2 - 0.02), 0.37), M_ROSE)
    box("seat_rail", depth - 0.02, length - 0.04, 0.03, (x_mid, cy, 0.355), M_ROSE)
    n_b = int(length / 0.11)
    for i in range(n_b):
        yy = cy - length / 2 + 0.065 + i * 0.11
        box("back_slat", 0.045, 0.042, 0.44, (x_back + side * 0.015, yy, 0.655), M_ROSE)`,
`    n_s = int(length / 0.074)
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
        cyl("back_slat", 0.019, 0.44, (x_back + side * 0.02, yy, 0.655), M_ROSE, verts=10)`);

rep(`    for dy in (-1, 1):
        yy = cy + dy * (length / 2 - 0.02)
        box("arm", depth + 0.04, 0.055, 0.045, (x_mid + side * 0.01, yy, 0.655), M_ROSE)
        box("arm_post", 0.045, 0.055, 0.24, (x_mid + side * (depth / 2 - 0.03), yy, 0.53), M_ROSE)
    for dy in (-1, 1):
        for dx in (-1, 1):
            box("leg", 0.05, 0.05, 0.33, (x_mid + dx * (depth / 2 - 0.05), cy + dy * (length / 2 - 0.07), 0.165), M_ROSE)`,
`    for dy in (-1, 1):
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
                M_ROSE, verts=12)`);

// ── 2. 木器上光：加一层清漆 coat ──
rep(`    b.inputs["Roughness"].default_value = rough
    return m


def plaster():`,
`    b.inputs["Roughness"].default_value = rough
    if b.inputs.get("Coat Weight"):
        b.inputs["Coat Weight"].default_value = 0.25
        b.inputs["Coat Roughness"].default_value = 0.22
    return m


def plaster():`);

// ── 3. 落地扇：加护罩（圆环 + 辐条）──
rep(`cyl("ffan_head", 0.19, 0.23, (2.40, 4.45, 1.10), M_WHITE, rot=(0, math.pi / 2, 0), verts=24)`,
`cyl("ffan_head", 0.19, 0.23, (2.40, 4.45, 1.10), M_WHITE, rot=(0, math.pi / 2, 0), verts=24)
for rr in (0.205, 0.145, 0.085):
    bpy.ops.mesh.primitive_torus_add(location=(2.29, 4.45, 1.10), major_radius=rr, minor_radius=0.006,
                                     major_segments=28, minor_segments=6, rotation=(0, math.pi / 2, 0))
    bpy.context.object.data.materials.append(M_ALU)
for k in range(8):
    a = k * math.pi / 4
    cyl("ffan_spoke", 0.004, 0.20, (2.29, 4.45 + math.cos(a) * 0.10, 1.10 + math.sin(a) * 0.10),
        M_ALU, rot=(0, 0, 0), verts=6)
for k in range(3):
    a = k * 2 * math.pi / 3
    box("ffan_blade", 0.02, 0.075, 0.15,
        (2.33, 4.45 + math.cos(a) * 0.13, 1.10 + math.sin(a) * 0.13), M_WHITE, rot=(a, 0, 0))`);

// ── 4. 全场景倒角：让所有硬边吃到一点高光 ──
rep(`bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "room.blend"))`,
`# 统一倒角（Cycles 渲染与 GLB 导出都会应用）
for ob in bpy.data.objects:
    if ob.type == 'MESH' and not ob.name.startswith(("nb_", "street")):
        m = ob.modifiers.new("bevel", 'BEVEL')
        m.width = 0.0032
        m.segments = 2
        m.limit_method = 'ANGLE'
        m.angle_limit = math.radians(35)
        m.use_clamp_overlap = True

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "room.blend"))`);

fs.writeFileSync(p, s);
console.log('furniture detail patch ok');
