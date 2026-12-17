import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { state, tick, derive } from './state.js';
import { createSky } from './sky.js';
import { createTerrain } from './terrain.js';
import { createVegetation } from './vegetation.js';
import { createPost } from './postfx.js';
import { createTimeline } from './timeline.js';

const canvas = document.getElementById('c');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xbcd0dd, 0.0042);

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.5, 2400);
camera.position.set(47, 33, 53);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 3.2, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.rotateSpeed = 0.62;
controls.zoomSpeed = 0.8;
controls.enablePan = false;
controls.minDistance = 44;
controls.maxDistance = 160;
controls.minPolarAngle = 0.16;
controls.maxPolarAngle = 1.44;
controls.update();

const sky = createSky();
scene.add(sky.mesh);

const terrain = createTerrain();
scene.add(terrain.group);

const veg = createVegetation();
scene.add(veg.group);

const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 300 });
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.04;
scene.add(sun);
scene.add(sun.target);

const hemi = new THREE.HemisphereLight(0xbfd4e6, 0x4b4436, 0.9);
scene.add(hemi);

// 月光：夜里给一层冷色方向光，避免暗部死黑
const moon = new THREE.DirectionalLight(0xa9c0e8, 0);
scene.add(moon);
scene.add(moon.target);

const post = createPost(renderer, scene, camera);
post.setSize(window.innerWidth, window.innerHeight);

const timeline = createTimeline(state);

// 复用对象，避免每帧分配
const cSun = new THREE.Color();
const cWhite = new THREE.Color('#ffffff');
const cSkyFill = new THREE.Color();
const cGroundFill = new THREE.Color('#3a3428');

let lastSeasonT = -1;
let elapsed = 0;
const clock = new THREE.Clock();

function apply(d) {
  // 太阳
  sun.position.copy(d.dir).multiplyScalar(130);
  sun.target.position.set(0, 1, 0);
  sun.target.updateMatrixWorld();

  cSun.copy(d.sunColor).lerp(cWhite, 0.32);
  sun.color.copy(cSun);
  sun.intensity = d.sunIntensity * 0.58;

  // 天光：天空色 → 地面反照
  cSkyFill.copy(d.zenith).lerp(d.horizon, 0.45);
  hemi.color.copy(cSkyFill);
  hemi.groundColor.copy(cGroundFill).multiplyScalar(0.9 + 0.4 * d.day);
  hemi.intensity = d.ambientIntensity;

  // 月光
  moon.position.copy(d.moonDir).multiplyScalar(120);
  moon.target.position.set(0, 2, 0);
  moon.target.updateMatrixWorld();
  moon.intensity = 0.85 * d.night + 0.3 * (1 - d.day) * (1 - d.night);

  // 雾与曝光
  scene.fog.color.copy(d.fog);
  scene.fog.density = 0.0034 + 0.0022 * d.night;
  renderer.toneMappingExposure = d.exposure;

  sky.update(d, elapsed);
  terrain.update(d, elapsed);
  veg.update(d);
  post.update(d);

  // 季节相关的顶点色只在权重明显变化时重算
  if (Math.abs(state.t - lastSeasonT) > 0.0008) {
    terrain.setSeason(d.look);
    lastSeasonT = state.t;
  }

  timeline.render();
}

function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  tick(dt);
  const d = derive();
  apply(d);
  controls.update();
  if (window.__direct) renderer.render(scene, camera);
  else post.composer.render();
}

window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  post.setSize(w, h);
});

// 首帧
apply(derive());
loop();

// 便于调试/截图脚本控制
window.__renderFrame = () => {
  if (window.__direct) renderer.render(scene, camera);
  else post.composer.render();
};
window.__diorama = { state, derive, apply, renderer, scene, camera, controls, post, sky, terrain, veg };
