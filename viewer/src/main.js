import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// ───────────────────────── 渲染器 ─────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0c0e);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.05, 200);
const state = { time: 'golden', lamp: false, autoRotate: false };

// ───────────────────────── 后期：泛光 + 调色 + 暗角 ─────────────────────────
const composerRT = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, composerRT);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.26, 0.55, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSat: { value: 1.10 },
    uWarm: { value: 0.02 },
    uVig: { value: 0.24 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uSat, uWarm, uVig; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126,0.7152,0.0722));
      c.rgb = mix(vec3(l), c.rgb, uSat);
      c.rgb += vec3(uWarm*0.6, uWarm*0.25, -uWarm*0.4) * l;
      vec2 q = vUv - 0.5;
      c.rgb *= 1.0 - uVig * smoothstep(0.28, 0.86, length(q) * 1.45);
      gl_FragColor = c;
    }`,
};
composer.addPass(new ShaderPass(GradeShader));

// ───────────────────────── 灯光 ─────────────────────────
const hemi = new THREE.HemisphereLight(0xcfe6ff, 0xf2cfa5, 0.95);
scene.add(hemi);
const amb = new THREE.AmbientLight(0xdfe6f2, 0.34);
scene.add(amb);

// 太阳 / 月亮：从西窗（x=0 墙）照进来
const sun = new THREE.DirectionalLight(0xfff0d4, 3.2);
sun.position.set(-16, 9.5, 1.5);
sun.target.position.set(4.2, 0.5, -2.8);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 60;
sun.shadow.camera.left = -11;
sun.shadow.camera.right = 11;
sun.shadow.camera.top = 11;
sun.shadow.camera.bottom = -11;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.025;
scene.add(sun, sun.target);

// 窗外天光（无阴影的柔和方向光）
const winDir = new THREE.DirectionalLight(0xcfe4ff, 0.9);
winDir.position.set(-8, 4.5, -2.9);
winDir.target.position.set(3.0, 1.0, -2.9);
scene.add(winDir, winDir.target);

// 室内灯管（白天关，夜晚开）
const tubeLight = new THREE.PointLight(0xffe2b4, 0, 16, 2);
tubeLight.position.set(2.05, 2.86, -1.25);
scene.add(tubeLight);

// 神台烛光
const candle = new THREE.PointLight(0xff9a40, 1.2, 4.0, 1.8);
candle.position.set(5.95, 1.28, -3.45);
scene.add(candle);

// ───────────────────────── 天空穹顶 ─────────────────────────
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uTop: { value: new THREE.Color('#3d7fd0') },
    uMid: { value: new THREE.Color('#8cc2f2') },
    uHorizon: { value: new THREE.Color('#ffe8c6') },
    uSunDir: { value: new THREE.Vector3(-0.86, 0.42, 0.22).normalize() },
    uSunColor: { value: new THREE.Color('#fff3d0') },
    uSunI: { value: 1.2 },
    uCloud: { value: 0.85 },
    uCloudCol: { value: new THREE.Color('#fff7ee') },
    uStars: { value: 0.0 },
  },
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    varying vec3 vDir;
    uniform vec3 uTop, uMid, uHorizon, uSunDir, uSunColor, uCloudCol;
    uniform float uSunI, uCloud, uStars;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){
      vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y);
    }
    float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.03; a*=0.5; } return v; }
    void main(){
      vec3 d = normalize(vDir);
      float h = d.y;
      vec3 c = mix(uHorizon, uMid, smoothstep(-0.02, 0.30, h));
      c = mix(c, uTop, smoothstep(0.22, 0.78, h));
      if (uCloud > 0.001 && h > 0.0) {
        vec2 uv = d.xz / (h + 0.28) * 1.5;
        float n = fbm(uv + vec2(3.1, 1.7));
        float n2 = fbm(uv * 2.1 + vec2(-1.3, 4.2));
        float m = smoothstep(0.50, 0.78, n * 0.7 + n2 * 0.45);
        m *= smoothstep(0.0, 0.16, h) * uCloud;
        c = mix(c, uCloudCol, clamp(m, 0.0, 1.0));
      }
      vec3 sd = normalize(uSunDir);
      float s = max(dot(d, sd), 0.0);
      c += uSunColor * (pow(s, 1200.0) * 4.5 + pow(s, 26.0) * 0.35) * uSunI;
      if (uStars > 0.001 && h > 0.0) {
        vec3 p = d * 140.0;
        vec2 q = floor(p.xz + p.y * 0.37);
        float st = step(0.9975, hash(q));
        float tw = 0.7 + 0.3 * hash(q + 7.3);
        c += vec3(0.9, 0.95, 1.0) * st * tw * uStars * 1.3 * smoothstep(0.02, 0.2, h);
      }
      gl_FragColor = vec4(c, 1.0);
    }`,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(90, 48, 32), skyMat);
skyDome.renderOrder = -10;
scene.add(skyDome);

// ───────────────────────── 控制 & 机位 ─────────────────────────
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 0.4;
controls.maxDistance = 24;
controls.maxPolarAngle = Math.PI * 0.52;
controls.target.set(2.6, 1.15, -4.0);

// Blender 是 Z-up、+Y 朝北；glTF 转成 Y-up 后 世界 z = -北向
const VIEWS = [
  { name: '进门视角', pos: [4.70, 1.62, -7.30], tgt: [2.20, 1.25, -3.20] },
  { name: '客厅全景', pos: [5.90, 1.68, -0.70], tgt: [1.60, 1.20, -4.60] },
  { name: '窗墙', pos: [4.30, 1.60, -2.10], tgt: [0.10, 1.25, -3.10] },
  { name: '俯视全景', pos: [3.20, 7.20, -2.60], tgt: [3.20, 0.60, -4.10] },
];
let currentView = 0;
function goView(i) {
  const v = VIEWS[i];
  if (!v) return;
  currentView = i;
  controls.target.set(...v.tgt);
  camera.position.set(...v.pos);
  controls.update();
  document.querySelectorAll('[data-view]').forEach((b) =>
    b.classList.toggle('on', +b.dataset.view === i));
}

// ───────────────────────── 时间 / 光效预设 ─────────────────────────
const TIMES = {
  morning: {
    label: '清晨', sunPos: [-12, 7.2, 6.5], target: [4.2, 0.8, -3.2],
    sunColor: 0xfff4e6, sunInt: 1.9,
    sky: { top: '#5c8fd8', mid: '#b7d3f2', hor: '#fff6e2', cloud: 0.5, stars: 0, sunColor: '#fff2d0', sunI: 0.9, sunDir: [-0.80, 0.45, 0.55] },
    hemi: { sky: 0xd7e8ff, ground: 0xe6d2b8, int: 1.0 }, amb: 0.42,
    win: { color: 0xdfeeff, int: 0.9 }, exposure: 1.06,
    lamp: false, candle: 0.8, shafts: 0.35, bloom: 0.22, litNb: false,
  },
  afternoon: {
    label: '午后', sunPos: [-16, 9.5, 1.5], target: [4.2, 0.5, -2.8],
    sunColor: 0xfff0d4, sunInt: 3.2,
    sky: { top: '#3d7fd0', mid: '#8cc2f2', hor: '#ffe8c6', cloud: 0.85, stars: 0, sunColor: '#fff3d0', sunI: 1.2, sunDir: [-0.86, 0.42, 0.22] },
    hemi: { sky: 0xcfe6ff, ground: 0xf2cfa5, int: 0.95 }, amb: 0.34,
    win: { color: 0xcfe4ff, int: 0.9 }, exposure: 1.04,
    lamp: false, candle: 0.9, shafts: 0.75, bloom: 0.26, litNb: false,
  },
  golden: {
    label: '黄昏', sunPos: [-17, 4.2, -0.4], target: [4.4, 0.25, -2.2],
    sunColor: 0xffb168, sunInt: 3.6,
    sky: { top: '#3b4f9a', mid: '#f08c6a', hor: '#ffd48a', cloud: 0.9, stars: 0, sunColor: '#ffd28a', sunI: 1.05, sunDir: [-0.95, 0.18, 0.18] },
    hemi: { sky: 0xffc9a8, ground: 0x7a5a4a, int: 0.78 }, amb: 0.28,
    win: { color: 0xffb877, int: 0.8 }, exposure: 1.06,
    lamp: true, candle: 1.4, shafts: 1.25, bloom: 0.30, litNb: true,
  },
  night: {
    label: '夜晚', sunPos: [-10, 10, 2], target: [4.2, 0.6, -2.6],
    sunColor: 0x9fb8ff, sunInt: 0.28,
    sky: { top: '#070d24', mid: '#15224a', hor: '#2c3966', cloud: 0.32, stars: 1, sunColor: '#dfe9ff', sunI: 0.2, sunDir: [-0.70, 0.50, 0.20] },
    hemi: { sky: 0x2b3a6b, ground: 0x1c1712, int: 0.30 }, amb: 0.14,
    win: { color: 0x6f8fd8, int: 0.22 }, exposure: 1.10,
    lamp: true, candle: 2.2, shafts: 0.0, bloom: 0.36, litNb: true,
  },
};

const shaftGroup = new THREE.Group();
scene.add(shaftGroup);
const shaftMaterials = [];

function makeShaftMaterial(color) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: 0.1 },
      uTime: { value: 0 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity, uTime; varying vec2 vUv;
      void main(){
        float along = vUv.y;
        float body = smoothstep(0.0, 0.06, along) * pow(1.0 - along, 1.6);
        float side = smoothstep(0.0, 0.4, vUv.x) * smoothstep(1.0, 0.6, vUv.x);
        float flick = 0.9 + 0.1 * sin(uTime * 0.7 + along * 9.0);
        gl_FragColor = vec4(uColor, body * side * uOpacity * flick);
      }`,
  });
  shaftMaterials.push(m);
  return m;
}

function buildShafts(lightDir, colorHex, amount) {
  shaftGroup.clear();
  shaftMaterials.length = 0;
  if (amount <= 0.001) return;
  const dir = lightDir.clone().normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const starts = [
    [0.08, 1.40, -2.00, 0.50], [0.08, 1.90, -2.55, 0.70], [0.08, 1.25, -3.10, 0.55],
    [0.08, 2.10, -3.65, 0.62], [0.08, 1.62, -2.35, 0.42], [0.08, 1.80, -3.35, 0.48],
  ];
  const L = 7.6;
  const c = new THREE.Color(colorHex);
  for (let i = 0; i < starts.length; i++) {
    const [sx, sy, sz, w] = starts[i];
    const geo = new THREE.PlaneGeometry(w, L, 1, 1);
    const mat = makeShaftMaterial(c);
    mat.uniforms.uOpacity.value = 0.032 * amount;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.quaternion.setFromUnitVectors(up, dir);
    mesh.rotateOnAxis(up, (i - 2.5) * 0.3);
    const start = new THREE.Vector3(sx, sy, sz);
    mesh.position.copy(start).addScaledVector(dir, L / 2);
    mesh.renderOrder = 10;
    mesh.frustumCulled = false;
    shaftGroup.add(mesh);
  }
}

// 对面楼亮的窗（夜晚/黄昏）
const nbLitGroup = new THREE.Group();
nbLitGroup.visible = false;
scene.add(nbLitGroup);
{
  const warmA = new THREE.MeshBasicMaterial({ color: 0xffd489 });
  const warmB = new THREE.MeshBasicMaterial({ color: 0xffe9b8 });
  const cells = [[0, 0, 0], [1, 1, 0], [2, 0, 1], [3, 2, 1], [4, 1, 0], [5, 0, 0], [6, 2, 1], [1, 0, 0], [3, 0, 1], [5, 1, 1]];
  for (const [i, j, m] of cells) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.66), m ? warmA : warmB);
    p.position.set(-3.795, 0.95 + j * 1.25, -(0.2 + i * 1.9));
    p.rotation.y = Math.PI / 2;
    nbLitGroup.add(p);
  }
}

// 光束里的浮尘
let dustPoints = null;
{
  const N = 160;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = 0.2 + Math.random() * 4.5;
    pos[i * 3 + 1] = 0.4 + Math.random() * 2.6;
    pos[i * 3 + 2] = -1.6 - Math.random() * 3.4;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xfff0d0, size: 0.018, transparent: true, opacity: 0.55,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  dustPoints = new THREE.Points(geo, mat);
  dustPoints.renderOrder = 11;
  scene.add(dustPoints);
}

let tubeMat = null;
const nbMats = [];

function applyTime(key, keepLamp = false) {
  const T = TIMES[key];
  if (!T) return;
  state.time = key;
  sun.position.set(...T.sunPos);
  sun.target.position.set(...T.target);
  sun.target.updateMatrixWorld();
  sun.color.set(T.sunColor);
  sun.intensity = T.sunInt;
  hemi.color.set(T.hemi.sky);
  hemi.groundColor.set(T.hemi.ground);
  hemi.intensity = T.hemi.int;
  amb.intensity = T.amb;
  winDir.color.set(T.win.color);
  winDir.intensity = T.win.int;
  renderer.toneMappingExposure = T.exposure;
  state.lamp = keepLamp ? state.lamp : T.lamp;
  tubeLight.intensity = state.lamp ? 9 : 0;
  document.getElementById('btnLamp')?.classList.toggle('on', state.lamp);
  if (tubeMat) {
    tubeMat.emissive.setHex(state.lamp ? 0xffd28a : 0x000000);
    tubeMat.emissiveIntensity = state.lamp ? 0.75 : 0;
  }
  candle.intensity = T.candle;
  skyMat.uniforms.uTop.value.set(T.sky.top);
  skyMat.uniforms.uMid.value.set(T.sky.mid);
  skyMat.uniforms.uHorizon.value.set(T.sky.hor);
  skyMat.uniforms.uCloud.value = T.sky.cloud;
  skyMat.uniforms.uStars.value = T.sky.stars;
  skyMat.uniforms.uSunColor.value.set(T.sky.sunColor);
  skyMat.uniforms.uSunI.value = T.sky.sunI;
  skyMat.uniforms.uSunDir.value.set(...T.sky.sunDir).normalize();
  bloom.strength = T.bloom;
  nbLitGroup.visible = T.litNb;
  const nightF = key === 'night' ? 0.26 : key === 'golden' ? 0.72 : 1.0;
  for (const e of nbMats) e.m.color.copy(e.c).multiplyScalar(nightF);
  if (dustPoints) dustPoints.material.opacity = 0.08 + 0.3 * T.shafts;
  const lightDir = new THREE.Vector3(...T.target).sub(new THREE.Vector3(...T.sunPos));
  buildShafts(lightDir, T.sky.sunColor, T.shafts);
  document.querySelectorAll('[data-time]').forEach((b) =>
    b.classList.toggle('on', b.dataset.time === key));
}

goView(0);

// ───────────────────────── UI ─────────────────────────
addEventListener('keydown', (e) => {
  if (e.key >= '1' && e.key <= '4') goView(+e.key - 1);
  if (e.key === 'l' || e.key === 'L') toggleLamp();
  if (e.key === 't' || e.key === 'T') {
    const order = Object.keys(TIMES);
    applyTime(order[(order.indexOf(state.time) + 1) % order.length]);
  }
});
function toggleLamp() {
  state.lamp = !state.lamp;
  tubeLight.intensity = state.lamp ? 9 : 0;
  if (tubeMat) {
    tubeMat.emissive.setHex(state.lamp ? 0xffd28a : 0x000000);
    tubeMat.emissiveIntensity = state.lamp ? 0.75 : 0;
  }
  document.getElementById('btnLamp')?.classList.toggle('on', state.lamp);
}
document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => goView(+b.dataset.view)));
document.querySelectorAll('[data-time]').forEach((b) => b.addEventListener('click', () => applyTime(b.dataset.time)));
document.getElementById('btnLamp')?.addEventListener('click', toggleLamp);
document.getElementById('btnRot')?.addEventListener('click', (e) => {
  state.autoRotate = !state.autoRotate;
  controls.autoRotate = state.autoRotate;
  controls.autoRotateSpeed = 0.6;
  e.currentTarget.classList.toggle('on', state.autoRotate);
});
document.getElementById('btnTop')?.addEventListener('click', () => goView(3));

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  bloom.setSize(innerWidth, innerHeight);
});

// ───────────────────────── 材质：贴图 + 卡通着色 ─────────────────────────
const TEX_DEF = {
  teak:         { file: 'wood_teak.png',    scale: 2.4,  rough: 0.40 },
  rosewood:     { file: 'wood_rose.png',    scale: 2.4,  rough: 0.36 },
  floor_tile:   { file: 'tile_floor.png',   scale: 0.45, rough: 0.20 },
  wall_plaster: { file: 'wall_plaster.png', scale: 0.55, rough: 0.94 },
  wall_tile:    { file: 'wall_tile.png',    scale: 2.3,  rough: 0.32 },
  marble_top:   { file: 'marble.png',       scale: 1.9,  rough: 0.16 },
  cabinet_yellow: { file: 'wood_teak.png',  scale: 1.1,  rough: 0.45 },
};
const texLoader = new THREE.TextureLoader();
const texCache = {};
function getTex(file) {
  if (!texCache[file]) {
    const t = texLoader.load('tex/' + file);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    texCache[file] = t;
  }
  return texCache[file];
}
function boxUV(geo, scale) {
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  if (!pos || !nor) return;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let u, v;
    if (nx >= ny && nx >= nz) { u = z * scale; v = y * scale; }
    else if (ny >= nx && ny >= nz) { u = x * scale; v = z * scale; }
    else { u = x * scale; v = y * scale; }
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// 4 阶卡通明暗
function makeGradientMap(steps) {
  const data = new Uint8Array(steps.length * 4);
  steps.forEach((v, i) => {
    const b = Math.round(v * 255);
    data[i * 4] = b; data[i * 4 + 1] = b; data[i * 4 + 2] = b; data[i * 4 + 3] = 255;
  });
  const t = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}
const TOON_GRAD = makeGradientMap([0.30, 0.55, 0.80, 1.0]);

const KEEP_PBR = new Set(['glass', 'bottle_pet', 'gold', 'aluminum', 'dark_metal', 'flame', 'kitchen_void', 'kitchen_void2', 'nb_glass']);
const OUTLINE_BASES = new Set(['teak', 'rosewood', 'marble_top', 'ceramic', 'white_plastic', 'cabinet_yellow', 'cabinet_green', 'gold', 'red_bag', 'cloth_pile', 'buddha', 'bottle_pet', 'dark_metal', 'aluminum', 'altar_red']);
const SKIP_OUTLINE_NAME = /^(grille_|win_|curtain_rod|hall_|wall_|tile_band|floor_|nb_|street_|kitchen|ceiling)/;

const outlineMat = new THREE.ShaderMaterial({
  uniforms: {
    uColor: { value: new THREE.Color(0x33200f) },
    uThick: { value: 0.0065 },
  },
  vertexShader: `
    uniform float uThick;
    void main(){
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vec3 n = normalize(normalMatrix * normal);
      mv.xyz += n * uThick;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, 1.0); }`,
  side: THREE.BackSide,
});

// 合并重合顶点（仅按位置），再平滑法线，让描边在硬边处连续不断
function weldForOutline(geo, eps = 1e-4) {
  const pos = geo.attributes.position;
  if (!pos) return null;
  const map = new Map();
  const remap = new Int32Array(pos.count);
  const positions = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = Math.round(x / eps) + ',' + Math.round(y / eps) + ',' + Math.round(z / eps);
    let idx = map.get(k);
    if (idx === undefined) {
      idx = positions.length / 3;
      map.set(k, idx);
      positions.push(x, y, z);
    }
    remap[i] = idx;
  }
  const srcIndex = geo.index ? Array.from(geo.index.array) : Array.from({ length: pos.count }, (_, i) => i);
  const idx2 = [];
  for (let i = 0; i < srcIndex.length; i += 3) {
    const a = remap[srcIndex[i]], b = remap[srcIndex[i + 1]], c = remap[srcIndex[i + 2]];
    if (a !== b && b !== c && a !== c) idx2.push(a, b, c);
  }
  if (!idx2.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(idx2);
  g.computeVertexNormals();
  return g;
}

function animefy(root) {
  const cache = new Map();
  const outlineTargets = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const src = o.material;
    const fullName = src.name || '';
    const base = fullName.split('.')[0];
    let m = cache.get(fullName);

    if (base === 'flame') {
      o.material = new THREE.MeshBasicMaterial({ color: 0xffd98a, name: fullName, toneMapped: false });
      return;
    }
    if (base === 'glass') {
      o.material = new THREE.MeshPhysicalMaterial({
        name: fullName, color: 0xdfeeff, transparent: true, opacity: 0.13,
        roughness: 0.02, metalness: 0, depthWrite: false, side: THREE.DoubleSide,
      });
      const mm = o.material;
      mm.envMapIntensity = 0.8;
      o.castShadow = false;
      return;
    }
    if (KEEP_PBR.has(base)) {
      if (!m) {
        m = new THREE.MeshStandardMaterial({
          name: fullName,
          color: src.color ? src.color.clone() : new THREE.Color(0xffffff),
          roughness: Math.min(src.roughness ?? 0.5, 0.4),
          metalness: src.metalness ?? 0.0,
        });
        const def = TEX_DEF[base];
        if (def) { m.map = getTex(def.file); m.color.set(0xffffff); }
        if (base === 'bottle_pet') { m.transparent = true; m.opacity = 0.5; m.depthWrite = false; }
        if (base === 'nb_glass') { m.color.set(0x243248); m.roughness = 0.15; m.metalness = 0.2; }
        m.envMapIntensity = 0.7;
        cache.set(fullName, m);
        if (base === 'nb_glass' || base === 'nb_concrete' || base === 'street_ground') nbMats.push({ m, base, c: m.color.clone() });
      }
      o.material = m;
      if (base === 'bottle_pet') o.castShadow = false;
      return;
    }

    // ── 卡通材质 ──
    if (!m) {
      const def = TEX_DEF[base];
      m = new THREE.MeshToonMaterial({
        name: fullName,
        color: src.color ? src.color.clone() : new THREE.Color(0xffffff),
        gradientMap: TOON_GRAD,
        transparent: !!src.transparent,
        opacity: src.opacity ?? 1,
        side: src.side,
      });
      if (def) {
        m.map = getTex(def.file);
        m.color.set(0xffffff);
      }
      // 稍微暖一点，接近手绘色板
      if (base === 'teak') m.color.multiplyScalar(1.06);
      if (base === 'wall_plaster') m.color.set(0xfff3e2);
      if (base === 'floor_tile') m.color.set(0xfff2e0);
      cache.set(fullName, m);
      if (base === 'nb_glass' || base === 'nb_concrete' || base === 'street_ground') nbMats.push({ m, base, c: m.color.clone() });
    }
    const def = TEX_DEF[base];
    if (def && o.geometry && !o.geometry.userData.uvDone) {
      boxUV(o.geometry, def.scale);
      o.geometry.userData.uvDone = true;
    }
    // 灯管做自发光备选
    if (/^tube_fixture/.test(o.name)) {
      const tm = m.clone();
      tm.emissive.setHex(0x000000);
      tubeMat = tm;
      o.material = tm;
    } else {
      o.material = m;
    }
    if (OUTLINE_BASES.has(base)) outlineTargets.push(o);
  });

  // ── 描边（背面外扩的壳）──
  root.updateMatrixWorld(true);
  for (const o of outlineTargets) {
    if (SKIP_OUTLINE_NAME.test(o.name)) continue;
    const geo = o.geometry;
    if (!geo || !geo.attributes.position) continue;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    const sphere = geo.boundingSphere;
    const s = new THREE.Vector3();
    o.getWorldScale(s);
    const maxS = Math.max(Math.abs(s.x), Math.abs(s.y), Math.abs(s.z));
    if (!sphere || sphere.radius * maxS < 0.035) continue;
    const hullGeo = weldForOutline(geo);
    if (!hullGeo) continue;
    const hull = new THREE.Mesh(hullGeo, outlineMat);
    hull.name = o.name + '_outline';
    hull.applyMatrix4(o.matrixWorld);
    hull.castShadow = false;
    hull.receiveShadow = false;
    hull.frustumCulled = false;
    scene.add(hull);
  }
}

// ───────────────────────── 载入模型 ─────────────────────────
let ceilingMesh = null;
const loader = new GLTFLoader();
const buildMeta = document.querySelector('meta[name="build-version"]');
const buildVersion = buildMeta && !/BUILD_VERSION/.test(buildMeta.content) ? buildMeta.content : String(Date.now());
const GLB = '../blender/exports/room.glb?v=' + encodeURIComponent(buildVersion);
loader.load(GLB, (gltf) => {
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    if (/ceiling/i.test(o.name)) ceilingMesh = o;
  });
  animefy(root);
  scene.add(root);

  const box = new THREE.Box3().setFromObject(root);
  window.__roomInfo = {
    size: box.getSize(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2)),
    center: box.getCenter(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2)),
  };
  applyTime(state.time);
  document.getElementById('loading')?.remove();
}, undefined, (err) => {
  const el = document.getElementById('loading');
  if (el) el.textContent = '载入失败：' + err;
});

// ───────────────────────── 主循环 ─────────────────────────
const clock = new THREE.Clock();
function tick() {
  const t = clock.getElapsedTime();
  candle.intensity = (TIMES[state.time]?.candle ?? 1.2) * (0.86 + 0.14 * Math.sin(t * 7.3) + 0.06 * Math.sin(t * 13.1));
  for (const m of shaftMaterials) m.uniforms.uTime.value = t;
  if (dustPoints) dustPoints.rotation.y = Math.sin(t * 0.05) * 0.03;
  controls.update();
  if (ceilingMesh) ceilingMesh.visible = camera.position.y < 2.55 && currentView !== 3;
  composer.render();
  requestAnimationFrame(tick);
}
tick();

window.__viewer = { scene, camera, controls, renderer, goView, applyTime, toggleLamp, sun, hemi, state, TIMES };
