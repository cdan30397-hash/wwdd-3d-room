import fs from 'node:fs';
const p = 'blender/build_room.py';
let s = fs.readFileSync(p, 'utf8');
const rep = (a, b) => {
  if (!s.includes(a)) { console.error('MISS: ' + JSON.stringify(a.slice(0, 70))); return; }
  s = s.split(a).join(b);
};

rep('WIN_Y0, WIN_Y1 = 1.55, 4.32        # 西墙长窗（停在隔断 y=4.6 之前）',
    'WIN_Y0, WIN_Y1 = 1.55, 4.22        # 西墙长窗（停在隔断 y=4.6 之前）');

rep('box("part_cornice", PART_X1 + 0.14, 0.70, 0.07, (PART_X1 / 2, PY, 2.62), M_TEAK)',
    'box("part_cornice", PART_X1, 0.70, 0.07, (0.10 + PART_X1 / 2, PY, 2.62), M_TEAK)');
rep('box("part_cornice2", PART_X1 + 0.06, 0.64, 0.04, (PART_X1 / 2, PY, 2.57), M_TEAK)',
    'box("part_cornice2", PART_X1 - 0.06, 0.64, 0.04, (0.10 + (PART_X1 - 0.06) / 2, PY, 2.57), M_TEAK)');

rep('box("altar_mantel", 0.50, (ALT_Y1 - ALT_Y0) + 0.06, 0.05, (AX, AY, 0.96), M_ROSE)',
    'box("altar_mantel", 0.74, (ALT_Y1 - ALT_Y0) + 0.06, 0.05, (AX - 0.11, AY, 0.96), M_ROSE)');
rep('cyl("censer", 0.08, 0.10, (AX - 0.27, AY, 1.02), M_GOLD, verts=20)',
    'cyl("censer", 0.08, 0.10, (AX - 0.34, AY, 1.035), M_GOLD, verts=20)');

rep(`for dy in (-0.26, 0.26):
    cyl("candle", 0.021, 0.16, (AX - 0.27, AY + dy, 1.05), M_RED, verts=12)
    cyl("flame", 0.010, 0.05, (AX - 0.27, AY + dy, 1.16), M_GOLD, verts=8)`,
`for dy in (-0.26, 0.26):
    cyl("candle", 0.021, 0.16, (AX - 0.34, AY + dy, 1.065), M_RED, verts=12)
    cyl("flame", 0.010, 0.05, (AX - 0.34, AY + dy, 1.17), M_GOLD, verts=8)`);

rep(`for dy in (-0.45, 0.45):
    cyl("fruit_plate", 0.10, 0.03, (AX - 0.27, AY + dy, 0.995), M_GOLD, verts=20)
    for k in range(3):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.045, location=(AX - 0.27 + (k - 1) * 0.06, AY + dy + 0.03 * (k % 2), 1.04))
        fr = bpy.context.object
        fr.data.materials.append(M_GOLD)`,
`for dy in (-0.42, 0.42):
    cyl("fruit_plate", 0.10, 0.03, (AX - 0.34, AY + dy, 1.0), M_GOLD, verts=20)
    for k in range(3):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.038, location=(AX - 0.34 + (k - 1) * 0.076, AY + dy, 1.053))
        fr = bpy.context.object
        fr.data.materials.append(M_GOLD)`);

s = s.replace(/\(AX - 0\.27 \+ \(k - 1\) \* 0\.018, AY \+ \(k - 1\) \* 0\.012, 1\.11\)/g,
              '(AX - 0.34 + (k - 1) * 0.018, AY + (k - 1) * 0.012, 1.125)');

rep('radius=0.22, location=(W - 0.26, 5.30, 0.95))',
    'radius=0.22, location=(W - 0.26, 5.30, 1.06))');
rep('cyl("dtable_base", 0.11, 0.72, (TX, TY, 0.37), M_TEAK, verts=16)',
    'cyl("dtable_base", 0.11, 0.72, (TX, TY, 0.40), M_TEAK, verts=16)');
rep('cyl("dchair_bottle", 0.028, 0.22, (px - 0.12, py, 0.57), M_PET, verts=10)',
    'cyl("dchair_bottle", 0.028, 0.22, (px, py, 0.57), M_PET, verts=10)');

fs.writeFileSync(p, s);
console.log('overlap pass 2 applied');
