// 自动更新：新版本部署后，已打开的页面不需要手动刷新。
// viewer/index.html 的 <meta name="build-version"> 与站点根目录 version.json 的 version 一致。
const meta = document.querySelector('meta[name="build-version"]');
const current = (meta && meta.content ? meta.content : '').trim();

if (current && !current.includes('BUILD_VERSION')) {
  let pending = '';
  let toast = null;

  const css = document.createElement('style');
  css.textContent = `
    #site-update-toast { position: fixed; right: 18px; bottom: 18px; z-index: 9999; display: flex; align-items: center; gap: 10px;
      padding: 10px 12px 10px 14px; border-radius: 12px; background: rgba(26,20,16,.92); color: #f6e7d2;
      border: 1px solid rgba(255,224,180,.25); box-shadow: 0 8px 28px rgba(0,0,0,.4);
      font: 12px/1.5 "PingFang SC","Microsoft YaHei",system-ui,sans-serif; }
    #site-update-toast button { border: 0; border-radius: 8px; padding: 5px 10px; cursor: pointer; font: inherit; font-weight: 600;
      color: #2b1a0b; background: #ffbe6e; }
    #site-update-toast button:hover { background: #ffd08f; }
  `;
  document.head.appendChild(css);

  const target = (v) => {
    const u = new URL(location.href);
    u.searchParams.set('v', v);
    return u.href;
  };
  const load = (v) => location.replace(target(v));

  const showToast = (v) => {
    if (toast) return;
    toast = document.createElement('div');
    toast.id = 'site-update-toast';
    toast.setAttribute('role', 'status');
    const label = document.createElement('span');
    label.textContent = '场景已更新';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = '载入新版';
    btn.addEventListener('click', () => load(v));
    toast.append(label, btn);
    document.body.appendChild(toast);
  };

  const check = async () => {
    try {
      const r = await fetch('../version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const data = await r.json();
      const v = data && typeof data.version === 'string' ? data.version : '';
      if (!v || v === current) return;
      pending = v;
      // 正在看：只提示，不打断；切走标签页时在后台换到新版，回来直接就是新的。
      if (document.hidden) load(v);
      else showToast(v);
    } catch {
      /* 本地 file:// 或暂时离线：忽略 */
    }
  };

  window.__siteUpdater = { check, version: current, get pending() { return pending; } };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (pending) load(pending);
    } else {
      check();
    }
  });
  window.addEventListener('focus', check);
  setInterval(check, 60000);
  setTimeout(check, 3000);
}
