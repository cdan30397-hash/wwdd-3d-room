import fs from 'node:fs';

const p = 'blender/build_room.py';
let s = fs.readFileSync(p, 'utf8');

const rep = (a, b) => {
  if (!s.includes(a)) { console.error('MISS: ' + a.slice(0, 60)); return; }
  s = s.split(a).join(b);
};

rep("ALT_Y0, ALT_Y1 = 5.85, 6.95         # 神台在东墙的位置",
    "ALT_Y0, ALT_Y1 = 2.90, 4.00         # 神台在东墙中部（远离门）");

rep("(1.55, 1.55, 0.40))", "(3.35, 1.25, 0.40))");
rep("(1.28, 1.55, 0.66))", "(3.62, 1.25, 0.66))");
rep("(1.55 + dx * 0.25, 1.55 + dy * 0.25, 0.20)", "(3.35 + dx * 0.25, 1.25 + dy * 0.25, 0.20)");
rep("(1.55, 1.55 + dy * 0.28, 0.63)", "(3.35, 1.25 + dy * 0.28, 0.63)");

rep("CX, CY = 4.35, 2.35", "CX, CY = 2.05, 3.00");

rep(`LCY = 5.05
box("lowcab", 0.42, 0.95, 0.62, (W - 0.23, LCY, 0.31), M_GREEN)
box("lowcab_top", 0.46, 1.00, 0.03, (W - 0.23, LCY, 0.63), M_YELLOW)
for i in range(2):
    box("drawer", 0.02, 0.88, 0.16, (W - 0.43, LCY, 0.20 + i * 0.21), M_YELLOW)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.15, location=(W - 0.25, LCY + 0.28, 0.80))`,
`LCX, LCY = 2.55, 0.26
box("lowcab", 0.95, 0.42, 0.62, (LCX, LCY, 0.31), M_GREEN)
box("lowcab_top", 1.00, 0.46, 0.03, (LCX, LCY, 0.63), M_YELLOW)
for i in range(2):
    box("drawer", 0.88, 0.02, 0.16, (LCX, LCY + 0.21, 0.20 + i * 0.21), M_YELLOW)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.15, location=(LCX + 0.28, LCY + 0.02, 0.80))`);

rep('box("sideboard", 0.42, 1.20, 0.80, (0.24, 1.60, 0.40), M_TEAK)',
    'box("sideboard", 0.42, 1.20, 0.80, (W - 0.24, 5.20, 0.40), M_TEAK)');
rep('box("sideboard_top", 0.46, 1.24, 0.04, (0.24, 1.60, 0.82), M_TEAK)',
    'box("sideboard_top", 0.46, 1.24, 0.04, (W - 0.24, 5.20, 0.82), M_TEAK)');
rep('location=(0.26, 1.70, 0.95))', 'location=(W - 0.26, 5.30, 0.95))');

rep("FX, FY = 3.30, 2.56", "FX, FY = 3.10, 2.70");
rep("location=(0.95, 3.95, 0.015))", "location=(3.90, 4.05, 0.015))");
rep('cyl("ffan_pole", 0.013, 1.05, (0.95, 3.95, 0.54)', 'cyl("ffan_pole", 0.013, 1.05, (3.90, 4.05, 0.54)');
rep('cyl("ffan_head", 0.19, 0.23, (0.95, 3.95, 1.10)', 'cyl("ffan_head", 0.19, 0.23, (3.90, 4.05, 1.10)');
rep('cyl("bottle", 0.030, 0.22, (5.35, 2.95, 0.48)', 'cyl("bottle", 0.030, 0.22, (1.80, 3.55, 0.48)');
rep("location=(1.15, 4.35, 0.12))", "location=(1.35, 4.45, 0.12))");

fs.writeFileSync(p, s);
console.log('patched ok');
