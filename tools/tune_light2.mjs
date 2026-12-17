import fs from 'node:fs';
const p = 'viewer/src/main.js';
let s = fs.readFileSync(p, 'utf8');

s = s.replace('scene.environmentIntensity = 0.28;', 'scene.environmentIntensity = 0.34;');
s = s.replace("const sun = new THREE.DirectionalLight(0xfff0dc, 4.6);",
              "const sun = new THREE.DirectionalLight(0xfff0dc, 4.2);");
s = s.replace("scene.add(hemi);",
              "scene.add(hemi);\nscene.add(new THREE.AmbientLight(0xbfc9d8, 0.35));");
s = s.replace("marble_top:   { file: 'marble.png',       scale: 0.9,  rough: 0.18 },",
              "marble_top:   { file: 'marble.png',       scale: 1.9,  rough: 0.16 },");
fs.writeFileSync(p, s);
console.log('balance tuned');
