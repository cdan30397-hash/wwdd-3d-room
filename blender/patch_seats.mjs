import fs from 'node:fs';

const p = 'blender/build_room.py';
let s = fs.readFileSync(p, 'utf8');

const rep = (a, b) => {
  if (!s.includes(a)) { console.error('MISS: ' + a.slice(0, 70)); return; }
  s = s.split(a).join(b);
};

// 三个座位重排：小椅子（近门一侧，背朝东）— 茶几 — 最长的椅子（靠西窗）
rep('slat_sofa(cy=3.00, length=2.80, x_back=0.34, side=-1)   # 长沙发靠西窗（y 1.60 - 4.40）\nslat_sofa(cy=0.85, length=0.95)                          # 单人靠东墙南端（y 0.375 - 1.325）',
    'slat_sofa(cy=3.00, length=2.80, x_back=0.34, side=-1)   # 最长的椅子：靠西窗（y 1.60 - 4.40）\nslat_sofa(cy=3.00, length=1.35, x_back=4.15, side=1)    # 小椅子：茶几东侧，面向窗（y 2.325 - 3.675）');

// 原来的单椅换成窗边长椅旁的玻璃小几（照片里放纸巾盒那个）
rep(`# 单人板条椅（西侧，面朝东）
bpy.ops.mesh.primitive_cube_add(size=1, location=(3.35, 1.25, 0.40))
seat = bpy.context.object
seat.name = "chair_seat"
seat.scale = (0.60, 0.60, 0.035)
seat.data.materials.append(M_ROSE)
bpy.ops.mesh.primitive_cube_add(size=1, location=(3.62, 1.25, 0.66))
back = bpy.context.object
back.name = "chair_back"
back.scale = (0.05, 0.60, 0.46)
back.data.materials.append(M_ROSE)
for dy in (-1, 1):
    for dx in (-1, 1):
        box("chair_leg", 0.045, 0.045, 0.40, (3.35 + dx * 0.25, 1.25 + dy * 0.25, 0.20), M_ROSE)
    box("chair_arm", 0.58, 0.045, 0.045, (3.35, 1.25 + dy * 0.28, 0.63), M_ROSE)`,
`# 长椅北端的玻璃小几（照片里靠墙那个，放纸巾盒）
STX, STY = 0.78, 4.78
box("stbl_glass", 0.52, 0.46, 0.016, (STX, STY, 0.52), M_GLASS)
for dx in (-1, 1):
    for dy in (-1, 1):
        box("stbl_leg", 0.04, 0.04, 0.50, (STX + dx * 0.22, STY + dy * 0.18, 0.25), M_ROSE)
box("stbl_rim", 0.52, 0.03, 0.03, (STX, STY - 0.23, 0.50), M_ROSE)
box("stbl_rim", 0.52, 0.03, 0.03, (STX, STY + 0.23, 0.50), M_ROSE)
box("tissue", 0.13, 0.10, 0.09, (STX + 0.05, STY, 0.57), M_WHITE)`);

// 茶几夹在两个椅子之间
rep("CX, CY = 2.05, 3.00", "CX, CY = 2.45, 3.00");

fs.writeFileSync(p, s);
console.log('patched ok');
