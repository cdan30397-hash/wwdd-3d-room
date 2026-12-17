import fs from 'node:fs';
const p = 'viewer/src/main.js';
let s = fs.readFileSync(p, 'utf8');

s = s.replace("teak:         { file: 'wood_teak.png',    scale: 0.9,  rough: 0.40 },",
              "teak:         { file: 'wood_teak.png',    scale: 2.4,  rough: 0.40 },");
s = s.replace("rosewood:     { file: 'wood_rose.png',    scale: 0.9,  rough: 0.36 },",
              "rosewood:     { file: 'wood_rose.png',    scale: 2.4,  rough: 0.36 },");
s = s.replace("floor_tile:   { file: 'tile_floor.png',   scale: 0.9,  rough: 0.22 },",
              "floor_tile:   { file: 'tile_floor.png',   scale: 0.45, rough: 0.20 },");
s = s.replace("wall_tile:    { file: 'wall_tile.png',    scale: 1.7,  rough: 0.34 },",
              "wall_tile:    { file: 'wall_tile.png',    scale: 2.3,  rough: 0.32 },");

s = s.replace('scene.environmentIntensity = 0.40;', 'scene.environmentIntensity = 0.28;');
s = s.replace("const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x6a5946, 0.32);",
              "const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x6a5946, 0.22);");
s = s.replace("new THREE.DirectionalLight(0xfff0dc, 3.6)", "new THREE.DirectionalLight(0xfff0dc, 4.6)");

// 阴影更细
s = s.replace(/sun\.shadow\.mapSize\.set\(\s*2048,\s*2048\s*\);/, 'sun.shadow.mapSize.set(4096, 4096);');

fs.writeFileSync(p, s);
console.log('lighting + uv scale tuned');
