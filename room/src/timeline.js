import { seasonWeights } from './state.js';

const SEASON_NAMES = ['春', '夏', '秋', '冬'];

// 把 0..1 的年轴拖到具体季节；两条细线：上面一年，下面一天
export function createTimeline(state) {
  const root = document.getElementById('timeline');
  const label = document.getElementById('label');
  root.innerHTML = '';

  const makeTrack = (cls) => {
    const track = document.createElement('div');
    track.className = 'track ' + cls;
    track.innerHTML = '<div class="fill"></div><div class="knob"></div>';
    root.appendChild(track);
    return track;
  };

  const yearTrack = makeTrack('year');
  const dayTrack = makeTrack('day');

  const yearFill = yearTrack.querySelector('.fill');
  const yearKnob = yearTrack.querySelector('.knob');
  const dayFill = dayTrack.querySelector('.fill');
  const dayKnob = dayTrack.querySelector('.knob');

  function bind(track, getVal, setVal, snap) {
    let dragging = false;
    const set = (clientX) => {
      const r = track.getBoundingClientRect();
      const v = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
      setVal(snap ? snap(v) : v);
    };
    track.addEventListener('pointerdown', (e) => {
      dragging = true;
      track.setPointerCapture(e.pointerId);
      state.playing = false;
      set(e.clientX);
      e.preventDefault();
    });
    track.addEventListener('pointermove', (e) => { if (dragging) set(e.clientX); });
    const end = (e) => {
      if (!dragging) return;
      dragging = false;
      try { track.releasePointerCapture(e.pointerId); } catch (_) {}
    };
    track.addEventListener('pointerup', end);
    track.addEventListener('pointercancel', end);
    return () => dragging;
  }

  const isDraggingYear = bind(yearTrack, () => state.t, (v) => { state.t = v; });
  const isDraggingDay = bind(dayTrack, () => state.hour / 24, (v) => { state.hour = v * 24; });

  let lastMove = 0;
  let hideTimer = 0;

  function poke() {
    root.classList.add('show');
    label.classList.add('show');
    lastMove = performance.now();
  }

  window.addEventListener('pointermove', poke, { passive: true });
  window.addEventListener('pointerdown', poke, { passive: true });

  function render() {
    const t = state.t - Math.floor(state.t);
    const h = ((state.hour % 24) + 24) % 24;
    yearFill.style.width = (t * 100).toFixed(2) + '%';
    yearKnob.style.left = (t * 100).toFixed(2) + '%';
    dayFill.style.width = (h / 24 * 100).toFixed(2) + '%';
    dayKnob.style.left = (h / 24 * 100).toFixed(2) + '%';

    const now = performance.now();
    const idle = now - lastMove;
    const dragging = isDraggingYear() || isDraggingDay();
    if (dragging) { root.classList.add('show'); label.classList.add('show'); }
    else if (idle > 1800) {
      root.classList.remove('show');
      label.classList.remove('show');
    }

    if (label.classList.contains('show')) {
      const w = seasonWeights(t);
      let max = 0, idx = 0;
      for (let i = 0; i < 4; i++) if (w[i] > max) { max = w[i]; idx = i; }
      const hh = String(Math.floor(h)).padStart(2, '0');
      const mm = String(Math.floor((h % 1) * 60)).padStart(2, '0');
      const weather = state.weather === 'auto' ? '' : state.weather;
      label.textContent = `${SEASON_NAMES[idx]}  ${hh}:${mm}${weather ? '  ·  ' + weather : ''}`;
    }
  }

  return { render, poke };
}
