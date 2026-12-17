import fs from 'node:fs';

let t = fs.readFileSync('tools/make_textures.mjs', 'utf8');
t = t.replace(
  'const r = lerp(150, 196, t), g = lerp(101, 145, t), b = lerp(58, 92, t);',
  'const r = lerp(170, 208, t), g = lerp(132, 170, t), b = lerp(96, 128, t);'
);
t = t.replace('const grout = edge < 0.012 ? 1 : 0;', 'const grout = edge < 0.008 ? 1 : 0;');
t = t.replace('const r = grout ? 92 : base + 6;', 'const r = grout ? 138 : base + 6;');
t = t.replace('const g = grout ? 88 : base;', 'const g = grout ? 132 : base;');
t = t.replace('const b = grout ? 82 : base - 12;', 'const b = grout ? 124 : base - 12;');
fs.writeFileSync('tools/make_textures.mjs', t);

let v = fs.readFileSync('viewer/src/main.js', 'utf8');
v = v.replace("cabinet_yel:  { file: 'wood_teak.png',    scale: 1.1,  rough: 0.45 },",
              "cabinet_yellow: { file: 'wood_teak.png',  scale: 1.1,  rough: 0.45 },");
v = v.replace("floor_tile:   { file: 'tile_floor.png',   scale: 1.25, rough: 0.26 },",
              "floor_tile:   { file: 'tile_floor.png',   scale: 0.9,  rough: 0.22 },");
fs.writeFileSync('viewer/src/main.js', v);
console.log('tuned');
