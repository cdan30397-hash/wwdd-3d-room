import fs from 'node:fs';
const p = 'blender/build_room.py';
let s = fs.readFileSync(p, 'utf8');
const rep = (a, b) => {
  if (!s.includes(a)) { console.error('MISS: ' + a.slice(0, 60)); return; }
  s = s.split(a).join(b);
};

// 1) 窗缩短到隔断之前（原来 5.05 越过隔断 4.60，窗帘和隔断立柱打架）
rep('WIN_Y0, WIN_Y1 = 1.55, 5.05        # 东墙长窗',
    'WIN_Y0, WIN_Y1 = 1.55, 4.32        # 西墙长窗（停在隔断 y=4.6 之前）');

// 2) 长沙发缩短，别插进隔断柜体（原来 y 1.60-4.40，柜体从 4.33 开始）
rep('slat_sofa(cy=3.00, length=2.80, x_back=0.34, side=-1)   # 最长的椅子：靠西窗（y 1.60 - 4.40）',
    'slat_sofa(cy=2.86, length=2.48, x_back=0.34, side=-1)   # 最长的椅子：靠西窗（y 1.62 - 4.10）');

// 3) 落地扇从隔断台面里挪出来（原来 y=4.45 直接插进台面 4.30-4.90）
rep('cyl("ffan_pole", 0.013, 1.05, (2.40, 4.45, 0.54), M_WHITE, verts=12)',
    'cyl("ffan_pole", 0.013, 1.05, (2.40, 3.86, 0.54), M_WHITE, verts=12)');
s = s.replace('primitive_cylinder_add(radius=0.16, depth=0.03, location=(2.40, 4.45, 0.015))', 'primitive_cylinder_add(radius=0.16, depth=0.03, location=(2.40, 3.86, 0.015))');
s = s.replace(/\(2\.40, 4\.45, 1\.10\)/g, '(2.40, 3.86, 1.10)');
  s = s.replace('(1.35, 4.45, 0.12)', '(1.35, 3.86, 0.12)');
s = s.replace(/2\.29, 4\.45/g, '2.29, 3.86');
s = s.replace(/4\.45 \+ math\.cos\(a\)/g, '3.86 + math.cos(a)');
s = s.replace(/4\.45 \+ math\.sin\(a\)/g, '3.86 + math.sin(a)');

// 4) 小玻璃几挪到隔断前面，别压住柜体（原来 y 4.78 落在 4.33-4.87 内）
s = s.replace(/STX, STY = 0\.78, 4\.78/g, 'STX, STY = 0.78, 3.94');

fs.writeFileSync(p, s);
console.log('overlap fixes applied');
