import fs from 'node:fs';
const p = 'blender/build_room.py';
let s = fs.readFileSync(p, 'utf8');
const rep = (a, b) => { if (!s.includes(a)) { console.error('MISS: ' + a.slice(0, 50)); return; } s = s.split(a).join(b); };

// 落地扇：不要实心大圆柱，改成小电机 + 护罩；位置挪到靠窗角落
rep('cyl("ffan_head", 0.19, 0.23, (2.40, 3.86, 1.10), M_WHITE, rot=(0, math.pi / 2, 0), verts=24)',
    'cyl("ffan_head", 0.075, 0.16, (2.40, 3.86, 1.10), M_WHITE, rot=(0, math.pi / 2, 0), verts=20)');
s = s.replace(/2\.40, 3\.86/g, '1.45, 3.90');
s = s.replace(/2\.29, 3\.86/g, '1.34, 3.90');
s = s.replace(/2\.33, 3\.86/g, '1.38, 3.90');

fs.writeFileSync(p, s);
console.log('fan fixed');
