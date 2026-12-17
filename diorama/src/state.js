import * as THREE from 'three';
import { clamp, lerp, smoothstep, wrap } from './noise.js';

const DEG = Math.PI / 180;

// ─────────────────────────────────────────────────────────────
// 全局状态：一条“年”轴 + 一个独立的“日”时钟，两者叠算光照。
// ─────────────────────────────────────────────────────────────
export const state = {
  t: 0.13,            // 年进度 0..1（0 = 春分）
  hour: 7.4,          // 当地时刻 0..24
  lat: 35 * DEG,      // 纬度，决定太阳轨迹
  playing: true,
  yearSpeed: 1 / 210, // 一年 ≈ 210 秒（拖动时间条时暂停）
  daySpeed: 1 / 42,   // 一天 ≈ 42 秒
  weather: 'clear',   // clear | rain | snow | fog
  weatherT: 0,        // 0..1 过渡权重
  seed: 7,
};

export function tick(dt) {
  if (!state.playing) return;
  state.t = wrap(state.t + dt * state.yearSpeed, 1);
  state.hour = wrap(state.hour + dt * state.daySpeed * 24, 24);
}

// 太阳方向：+X 东，-Z 北，Y 上
export function sunDirection(t, hour, lat = state.lat) {
  const dayOfYear = wrap(t, 1) * 365 + 80;                 // ≈ 春分起算
  const decl = 23.44 * DEG * Math.sin(2 * Math.PI * (dayOfYear - 81) / 365);
  const H = (hour - 12) * 15 * DEG;                        // 时角
  const sinEl = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(H);
  const el = Math.asin(clamp(sinEl, -1, 1));
  const az = Math.atan2(
    -Math.cos(decl) * Math.sin(H),
    Math.sin(decl) * Math.cos(lat) - Math.cos(decl) * Math.sin(lat) * Math.cos(H)
  );                                                        // 从北顺时针
  const ce = Math.cos(el);
  return new THREE.Vector3(ce * Math.sin(az), Math.sin(el), -ce * Math.cos(az));
}

// ─────────────────────────────────────────────────────────────
// 四季权重：四个中心点的帐篷函数，始终和为 1。
// 顺序固定 [春, 夏, 秋, 冬]。
// ─────────────────────────────────────────────────────────────
export function seasonWeights(t) {
  const p = wrap(t, 1) * 4;
  const w = [0, 0, 0, 0];
  let sum = 0;
  for (let i = 0; i < 4; i++) {
    let d = Math.abs(p - (i + 0.5));
    d = Math.min(d, 4 - d);           // 环形距离
    const x = clamp(1 - d, 0, 1);     // 帐篷
    const s = x * x * (3 - 2 * x);    // 平滑
    w[i] = s;
    sum += s;
  }
  if (sum > 1e-5) for (let i = 0; i < 4; i++) w[i] /= sum;
  return w;
}

// 季节关键色
const PAL = {
  grass: ['#7ba64b', '#4a7a30', '#9c8039', '#8d937c'],   // 春夏秋冬
  leaf:  ['#7fb04a', '#3a6b2e', '#c06a28', '#6f6252'],
  accent:['#e9a7c4', '#2c6b2a', '#b3411f', '#cfd6e0'],   // 春樱 / 夏深绿 / 秋枫 / 冬雪
};

export function seasonLook(w) {
  const pick = (arr) => {
    const c = new THREE.Color(0, 0, 0);
    const tmp = new THREE.Color();
    for (let i = 0; i < 4; i++) c.add(tmp.set(arr[i]).multiplyScalar(w[i]));
    return c;
  };
  return { grass: pick(PAL.grass), leaf: pick(PAL.leaf), accent: pick(PAL.accent) };
}

// ─────────────────────────────────────────────────────────────
// 天空调色：按太阳高度角分段插值
// ─────────────────────────────────────────────────────────────
const SKY_STOPS = [
  // el,   zenith,     horizon,    sun,        ambient,    fog
  [-0.45, '#04060f', '#0a1020', '#3a4a6a', '#0b1020', '#05070d'],
  [-0.16, '#0a1430', '#26314f', '#5b6a8c', '#141b2e', '#0b1220'],
  [-0.04, '#243a63', '#c07a52', '#e0a070', '#2a3040', '#1c2230'],
  [ 0.06, '#3f6395', '#f0a969', '#ffc48a', '#5a6070', '#8a7a72'],
  [ 0.20, '#4f7fb5', '#cfd9e2', '#fff0d6', '#9fb2c4', '#b9c6d0'],
  [ 0.55, '#3f74b0', '#c8dced', '#fffaf0', '#a9c0d6', '#bcd0dd'],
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
  const stops = SKY_STOPS;
  if (el <= stops[0][0]) return toColors(stops[0]);
  if (el >= stops[stops.length - 1][0]) return toColors(stops[stops.length - 1]);
  for (let i = 0; i < stops.length - 1; i++) {
    if (el >= stops[i][0] && el <= stops[i + 1][0]) {
      const k = smoothstep(stops[i][0], stops[i + 1][0], el);
      return [
        null,
        new THREE.Color(stops[i][1]).lerp(new THREE.Color(stops[i + 1][1]), k),
        new THREE.Color(stops[i][2]).lerp(new THREE.Color(stops[i + 1][2]), k),
        new THREE.Color(stops[i][3]).lerp(new THREE.Color(stops[i + 1][3]), k),
        new THREE.Color(stops[i][4]).lerp(new THREE.Color(stops[i + 1][4]), k),
        new THREE.Color(stops[i][5]).lerp(new THREE.Color(stops[i + 1][5]), k),
      ];
    }
  }
  return toColors(stops[0]);
}

// 由 state 派生出这一帧的全部外观参数
export function derive() {
  const w = seasonWeights(state.t);
  const dir = sunDirection(state.t, state.hour);
  const el = Math.asin(clamp(dir.y, -1, 1));
  const s = sampleStops(el);

  const day = smoothstep(-0.02, 0.12, el);            // 白昼强度
  const night = 1 - smoothstep(-0.10, 0.02, el);      // 夜晚强度
  const golden = Math.exp(-Math.pow((el - 0.045) / 0.075, 2)); // 金色时刻

  const sunIntensity = 0.35 + 3.15 * smoothstep(-0.06, 0.18, el) * (1 + 0.5 * golden);
  const ambientIntensity = 0.34 + 0.50 * day + 0.20 * night;

  const snow = w[3] * 1.0;

  return {
    weights: w,
    dir,
    el,
    day, night, golden,
    zenith: s[1], horizon: s[2], sunColor: s[3], ambient: s[4], fog: s[5],
    sunIntensity, ambientIntensity, snow,
    look: seasonLook(w),
    moonDir: dir.clone().negate(),
    exposure: lerp(0.72, 1.0, day) + 0.42 * night,
  };
}
