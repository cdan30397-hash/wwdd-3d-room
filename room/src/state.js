import * as THREE from 'three';

const DEG = Math.PI / 180;

// ── 全局状态：一条年轴 + 一个独立的日时钟 ──
export const state = {
  t: 0.41,             // 年进度 0..1（0 = 春分）
  hour: 17.4,          // 当地时刻 0..24
  lat: 23.13 * DEG,    // 广东（广州）纬度
  playing: true,
  yearSpeed: 1 / 260,  // 一年 ≈ 260 秒
  daySpeed: 1 / 70,    // 一天 ≈ 70 秒
  weather: 'auto',     // auto | clear | rain | storm
  weatherBias: 0,      // -1 晴 … +1 雨
};

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
};
export const wrap = (v, n) => ((v % n) + n) % n;

export function tick(dt) {
  if (!state.playing) return;
  state.t = wrap(state.t + dt * state.yearSpeed, 1);
  state.hour = wrap(state.hour + dt * state.daySpeed * 24, 24);
}

// ── 太阳方向：+X 东，-Z 南（窗户朝南），Y 上 ──
export function sunDirection(t, hour, lat = state.lat) {
  const dayOfYear = wrap(t, 1) * 365 + 80;
  const decl = 23.44 * DEG * Math.sin((2 * Math.PI * (dayOfYear - 81)) / 365);
  const H = (hour - 12) * 15 * DEG;
  const sinEl = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(H);
  const el = Math.asin(clamp(sinEl, -1, 1));
  const az = Math.atan2(
    -Math.cos(decl) * Math.sin(H),
    Math.sin(decl) * Math.cos(lat) - Math.cos(decl) * Math.sin(lat) * Math.cos(H)
  );
  const ce = Math.cos(el);
  return new THREE.Vector3(ce * Math.sin(az), Math.sin(el), -ce * Math.cos(az)).normalize();
}

// ── 四季权重：环上四个帐篷函数，恒和为 1，顺序 [春, 夏, 秋, 冬] ──
export function seasonWeights(t) {
  const p = wrap(t, 1) * 4;
  const w = [0, 0, 0, 0];
  let sum = 0;
  for (let i = 0; i < 4; i++) {
    let d = Math.abs(p - (i + 0.5));
    d = Math.min(d, 4 - d);
    const x = clamp(1 - d, 0, 1);
    const s = x * x * (3 - 2 * x);
    w[i] = s;
    sum += s;
  }
  if (sum > 1e-5) for (let i = 0; i < 4; i++) w[i] /= sum;
  return w;
}

// 广东的天气节奏：春天回南天、夏天台风、秋冬天晴
export function rainAmount(t, w) {
  if (state.weather === 'clear') return 0;
  if (state.weather === 'rain') return 0.75;
  if (state.weather === 'storm') return 1;
  const a = 0.5 + 0.5 * Math.sin(wrap(t, 1) * Math.PI * 2 * 2.0 + 1.1);
  const b = 0.5 + 0.5 * Math.sin(wrap(t, 1) * Math.PI * 2 * 5.0 + 0.3);
  const seasonal = w[0] * 0.55 + w[1] * 0.75 + w[2] * 0.12 + w[3] * 0.18;
  const v = (a * 0.6 + b * 0.4) * seasonal * 1.5 - 0.25;
  return clamp(v + state.weatherBias * 0.5, 0, 1);
}

// ── 天空与光的配色：按太阳高度角分段（全部返回 THREE.Color）──
const STOPS = [
  // el,     zenith,     horizon,    sun,        ambient,    fog
  [-0.50, '#05060d', '#0b1222', '#40496b', '#0a0f1c', '#05070d'],
  [-0.18, '#0a1330', '#2a2f4e', '#6b6f90', '#121a2e', '#0a1120'],
  [-0.05, '#2a3a63', '#c07a52', '#e89a68', '#2c3040', '#1e2230'],
  [ 0.05, '#4a6ea8', '#f2b078', '#ffd0a0', '#6a6a72', '#9a8676'],
  [ 0.18, '#4f7fb6', '#d8dfe6', '#fff2dc', '#a8b6c6', '#c6cfd6'],
  [ 0.55, '#3f74b0', '#cbdce8', '#fffaf0', '#adc2d6', '#c2d2dd'],
];

function toColors(stop) {
  return [
    null,
    new THREE.Color(stop[1]),
    new THREE.Color(stop[2]),
    new THREE.Color(stop[3]),
    new THREE.Color(stop[4]),
    new THREE.Color(stop[5]),
  ];
}

function sampleStops(el) {
  const s = STOPS;
  if (el <= s[0][0]) return toColors(s[0]);
  if (el >= s[s.length - 1][0]) return toColors(s[s.length - 1]);
  for (let i = 0; i < s.length - 1; i++) {
    if (el >= s[i][0] && el <= s[i + 1][0]) {
      const k = smoothstep(s[i][0], s[i + 1][0], el);
      const a = toColors(s[i]);
      const b = toColors(s[i + 1]);
      const out = [null];
      for (let j = 1; j < 6; j++) out[j] = a[j].clone().lerp(b[j], k);
      return out;
    }
  }
  return toColors(s[0]);
}

const _dir = new THREE.Vector3();

export function derive() {
  const w = seasonWeights(state.t);
  const dir = sunDirection(state.t, state.hour);
  _dir.copy(dir);
  const el = Math.asin(clamp(dir.y, -1, 1));
  const s = sampleStops(el);

  const day = smoothstep(-0.03, 0.12, el);
  const night = 1 - smoothstep(-0.10, 0.02, el);
  const golden = Math.exp(-Math.pow((el - 0.035) / 0.07, 2));

  const rain = rainAmount(state.t, w);
  const cloud = clamp(rain * 1.15 + w[0] * 0.12, 0, 1);

  // 阴雨天：光和天光都被压平、压冷
  const sunIntensity = (0.3 + 3.3 * smoothstep(-0.05, 0.22, el) * (1 + 0.35 * golden)) * (1 - 0.72 * cloud);
  const skyLight = (0.55 + 2.1 * Math.max(0, el) / Math.PI + 0.5 * day) * (1 - 0.15 * cloud);
  const exposure = lerp(0.92, 1.0, day) - 0.14 * night - 0.08 * cloud;

  const sunColor = s[3].clone();
  if (cloud > 0.01) sunColor.lerp(new THREE.Color('#cfd6de'), cloud * 0.85);

  const sky = s[1].clone().lerp(new THREE.Color('#9aa6b2'), cloud * 0.65);
  const horizon = s[2].clone().lerp(new THREE.Color('#b9c1c9'), cloud * 0.6);

  return {
    weights: w,
    dir,
    el,
    day, night, golden,
    rain, cloud, wet: rain,
    zenith: s[1], horizon: s[2], sunColor, ambient: s[4], fog: s[5],
    sunIntensity, skyLight, exposure,
    sky, skyHorizon: horizon,
    // 室内的灯：傍晚后逐渐点起来
    lamp: clamp(1 - day * 1.35 + night * 0.5, 0, 1),
    exposureFinal: exposure,
  };
}
