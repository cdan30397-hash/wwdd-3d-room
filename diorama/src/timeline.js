// 隐形时间条：指针一动才浮现，2.6s 无操作后淡出
const MONTHS = ['三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '一', '二'];

export function createTimeline(state, onChange) {
  const wrap = document.getElementById('timeline');
  const track = document.getElementById('track');
  const fill = document.getElementById('fill');
  const knob = document.getElementById('knob');
  const label = document.getElementById('label');

  let hideTimer = null;
  let dragging = false;
  let wasPlaying = false;

  function show() {
    wrap.classList.add('show');
    label.classList.add('show');
    clearTimeout(hideTimer);
    if (!dragging) {
      hideTimer = setTimeout(() => {
        wrap.classList.remove('show');
        label.classList.remove('show');
      }, 2600);
    }
  }

  function setT(t) {
    state.t = ((t % 1) + 1) % 1;
    onChange?.(state.t);
    render();
  }

  function render() {
    const p = state.t * 100;
    fill.style.width = p + '%';
    knob.style.left = p + '%';

    // 由 t 反推大致日期
    const dayOfYear = Math.floor(((state.t * 365 + 80) % 365) + 1);
    const monthIdx = Math.min(11, Math.floor(dayOfYear / 30.4));
    const hh = Math.floor(state.hour);
    const mm = Math.floor((state.hour - hh) * 60);
    label.textContent = `${MONTHS[monthIdx]}月 · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  function tFromEvent(e) {
    const r = track.getBoundingClientRect();
    return (e.clientX - r.left) / r.width;
  }

  track.addEventListener('pointerdown', (e) => {
    dragging = true;
    wasPlaying = state.playing;
    state.playing = false;
    track.setPointerCapture(e.pointerId);
    setT(tFromEvent(e));
    show();
  });
  track.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    setT(tFromEvent(e));
  });
  const end = (e) => {
    if (!dragging) return;
    dragging = false;
    state.playing = wasPlaying;
    show();
    try { track.releasePointerCapture(e.pointerId); } catch {}
  };
  track.addEventListener('pointerup', end);
  track.addEventListener('pointercancel', end);

  window.addEventListener('pointermove', show, { passive: true });
  window.addEventListener('pointerdown', show, { passive: true });
  window.addEventListener('touchstart', show, { passive: true });

  render();
  return { render, show, setT };
}
