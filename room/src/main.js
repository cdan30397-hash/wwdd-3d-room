import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { state, tick, derive } from './state.js';
import { makeMaterials } from './mats.js';
import { createShell } from './shell.js';
import { createFurniture } from './furniture.js';
import { createOutdoor } from './outdoor.js';
import { createLights } from './light.js';
import { createTimeline } from './timeline.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.05, 200);
camera.position.set(-1.12, 1.64, 2.92);

const controls = new OrbitControls(camera, canvas);
controls.target.set(1.55, 1.05, -1.0);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.rotateSpeed = 0.55;
controls.zoomSpeed = 0.7;
controls.enablePan = false;
controls.minDistance = 1.3;
controls.maxDistance = 5.2;
controls.minPolarAngle = 0.45;
controls.maxPolarAngle = 1.52;
controls.update();

// 室内环境反射，让木器/瓷砖有层次
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.32;

const mats = makeMaterials();
const shell = createShell(mats);
scene.add(shell.group);

const furniture = createFurniture(mats, shell);
scene.add(furniture.group);

const outdoor = createOutdoor(mats);
scene.add(outdoor.group);

const lights = createLights(scene, shell, furniture.candleWorld);

// ── 后期 ──
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.55 },
    uWarm: { value: 0.0 },
    uSat: { value: 1.04 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */`
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D tDiffuse;
    uniform float uVignette, uWarm, uSat;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float lum = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(lum), c.rgb, uSat);
      c.rgb.r *= 1.0 + 0.05 * uWarm;
      c.rgb.b *= 1.0 - 0.05 * uWarm;
      vec2 q = vUv - 0.5;
      float vig = smoothstep(0.95, 0.25, length(q * vec2(1.05, 1.0)));
      c.rgb *= mix(1.0 - uVignette, 1.0, vig);
      gl_FragColor = c;
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.22, 0.7, 0.86);
composer.addPass(bloom);
const grade = new ShaderPass(GradeShader);
composer.addPass(grade);
composer.addPass(new OutputPass());

const timeline = createTimeline(state);

// 复用对象
const cTmp = new THREE.Color();
let lastSeasonT = -1;

let elapsed = 0;
let last = performance.now();

function apply(d) {
  renderer.toneMappingExposure = d.exposureFinal * 0.82;
  scene.environmentIntensity = 0.08 + 0.30 * d.day + 0.015 * d.night;
  lights.update(d, elapsed, Math.min(0.05, (performance.now() - last) / 1000));
  outdoor.update(d, elapsed);
  furniture.fan.hub.rotation.y += 0.09;
  furniture.ffan.blades.rotation.z += 0.25;

  // 光柱暖度
  grade.uniforms.uWarm.value = d.golden * 0.9;
  grade.uniforms.uSat.value = 1.02 + 0.08 * d.golden - 0.06 * d.cloud;
  bloom.strength = 0.16 + 0.28 * d.night + 0.12 * d.golden;

  timeline.render();
}

function loop() {
  requestAnimationFrame(loop);
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  elapsed += dt;
  tick(dt);
  const d = derive();
  apply(d);
  controls.update();
  if (window.__direct) renderer.render(scene, camera);
  else composer.render();
}

window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloom.setSize(w, h);
});

apply(derive());
loop();

window.__renderFrame = () => {
  if (window.__direct) renderer.render(scene, camera);
  else composer.render();
};
window.__room = { state, derive, apply, renderer, scene, camera, controls, composer, shell, furniture, outdoor, lights, mats };
