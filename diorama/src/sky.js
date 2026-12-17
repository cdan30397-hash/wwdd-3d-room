import * as THREE from 'three';

// 天空穹顶：渐变 + 太阳/月亮 + 星空 + 地平线雾带，全部在着色器里算。
const vert = /* glsl */`
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const frag = /* glsl */`
  precision highp float;
  varying vec3 vDir;

  uniform vec3  uZenith;
  uniform vec3  uHorizon;
  uniform vec3  uSunDir;
  uniform vec3  uSunColor;
  uniform vec3  uMoonDir;
  uniform float uNight;
  uniform float uGolden;
  uniform float uTime;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, -1.0, 1.0);

    // 天顶 → 地平线渐变，地平线以下压暗
    float t = pow(clamp(h * 0.5 + 0.5, 0.0, 1.0), 0.75);
    vec3 col = mix(uHorizon, uZenith, smoothstep(0.10, 0.62, t));
    col = mix(col, uHorizon * 0.55, smoothstep(0.5, 0.0, t));

    // 太阳：小圆盘 + 大气辉光
    float sd = max(dot(d, normalize(uSunDir)), 0.0);
    float disc = smoothstep(0.99965, 0.99985, sd);
    float glow = pow(sd, 220.0) * 0.55 + pow(sd, 12.0) * 0.12;
    col += uSunColor * (disc * 5.5 + glow) * (0.35 + 0.65 * (1.0 - uNight));

    // 月亮：另一侧的淡冷光盘
    float md = max(dot(d, normalize(uMoonDir)), 0.0);
    float moon = smoothstep(0.9990, 0.9996, md);
    col += vec3(0.72, 0.80, 0.95) * moon * (1.6 * uNight);
    col += vec3(0.30, 0.38, 0.55) * pow(md, 90.0) * 0.35 * uNight;

    // 星空：网格哈希，只在夜晚出现，带轻微闪烁
    if (uNight > 0.01 && h > -0.02) {
      vec3 g = floor(d * 320.0);
      float r = hash(g);
      float star = smoothstep(0.9965, 1.0, r) * smoothstep(-0.02, 0.25, h);
      float tw = 0.65 + 0.35 * sin(uTime * 2.1 + r * 90.0);
      col += vec3(0.85, 0.90, 1.0) * star * tw * uNight * 2.2;
    }

    // 金色时刻的地平线加温
    col += uSunColor * uGolden * pow(1.0 - abs(h), 8.0) * 0.35;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createSky() {
  const geo = new THREE.SphereGeometry(600, 48, 32);
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color('#4f7fb5') },
      uHorizon: { value: new THREE.Color('#cfd9e2') },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color('#fff0d6') },
      uMoonDir: { value: new THREE.Vector3(0, -1, 0) },
      uNight: { value: 0 },
      uGolden: { value: 0 },
      uTime: { value: 0 },
    },
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;

  return {
    mesh,
    update(d, time) {
      const u = mat.uniforms;
      u.uZenith.value.copy(d.zenith);
      u.uHorizon.value.copy(d.horizon);
      u.uSunDir.value.copy(d.dir);
      u.uSunColor.value.copy(d.sunColor);
      u.uMoonDir.value.copy(d.moonDir);
      u.uNight.value = d.night;
      u.uGolden.value = d.golden;
      u.uTime.value = time;
    },
  };
}
