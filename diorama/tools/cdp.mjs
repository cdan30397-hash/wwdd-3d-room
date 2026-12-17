// 通过 CDP 驱动 headless Chrome：截图 + 抓控制台错误 + 执行注入脚本。
// 用法：node cdp.mjs --port=9222 --match=4173 --out=shot.png [--wait=2500] [--eval="..."]
import { writeFile } from 'node:fs/promises';

const argv = process.argv.slice(2);
const args = {};
const evals = [];
for (const a of argv) {
  const m = a.match(/^--([^=]+)=([\s\S]*)$/);
  if (!m) { args[a.replace(/^--/, '')] = true; continue; }
  const [, k, v] = m;
  if (k === 'eval') evals.push(v);
  else if (k in args) args[k] = [].concat(args[k], v);
  else args[k] = v;
}
const PORT = Number(args.port || 9222);
const MATCH = args.match || '4173';
const OUT = args.out || 'shot.png';
const WAIT = Number(args.wait || 2500);
const EVALS = evals;
const EXPR_AFTER = args['eval-after'] || null;
const POST_WAIT = Number(args['post-wait'] || 400);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function findTarget() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === 'page' && String(t.url).includes(MATCH));
      if (page) return page;
    } catch {}
    await sleep(250);
  }
  throw new Error('no page target found');
}

const target = await findTarget();
const ws = new WebSocket(target.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const logs = [];

ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    return;
  }
  if (msg.method === 'Runtime.consoleAPICalled') {
    logs.push('[console.' + msg.params.type + '] ' + msg.params.args.map((a) => a.value ?? a.description ?? a.type).join(' '));
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails;
    logs.push('[exception] ' + (d.exception?.description || d.text) + ' @' + (d.url || '') + ':' + (d.lineNumber ?? ''));
  }
  if (msg.method === 'Log.entryAdded') {
    const e = msg.params.entry;
    if (e.level === 'error' || e.level === 'warning') logs.push('[log.' + e.level + '] ' + e.text + (e.url ? ' ' + e.url : ''));
  }
  if (msg.method === 'Network.loadingFailed') {
    logs.push('[net failed] ' + msg.params.errorText + ' type=' + msg.params.type);
  }
  if (msg.method === 'Network.responseReceived' && msg.params.response.status >= 400) {
    logs.push('[http ' + msg.params.response.status + '] ' + msg.params.response.url);
  }
});

await new Promise((res, rej) => {
  ws.addEventListener('open', res);
  ws.addEventListener('error', rej);
});

function send(method, params = {}) {
  const mid = ++id;
  return new Promise((resolve, reject) => {
    pending.set(mid, { resolve, reject });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
}

await send('Runtime.enable');
await send('Log.enable');
await send('Network.enable');
await send('Page.enable');
await sleep(WAIT);

for (const expr of EVALS) {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  logs.push('[eval] ' + JSON.stringify(r.result?.value ?? r.result?.description ?? null));
  await sleep(POST_WAIT);
}

if (EXPR_AFTER) {
  const r = await send('Runtime.evaluate', { expression: EXPR_AFTER, awaitPromise: true, returnByValue: true });
  logs.push('[eval-after] ' + JSON.stringify(r.result?.value ?? r.result?.description ?? null));
  await sleep(POST_WAIT);
}

const shot = await send('Page.captureScreenshot', { format: 'png' });
await writeFile(OUT, Buffer.from(shot.data, 'base64'));

// 直接从 WebGL 画布取像（绕开合成器，headless 软件渲染下更可靠）
if (args['canvas-out']) {
  const expr = `(() => {
    const d = window.__diorama || window.__room;
    if (!d) return 'no scene handle';
    d.apply(d.derive());
    if (window.__renderFrame) window.__renderFrame();
    else d.renderer.render(d.scene, d.camera);
    return d.renderer.domElement.toDataURL('image/png');
  })()`;
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
  const v = r.result?.value;
  if (typeof v === 'string' && v.startsWith('data:image')) {
    await writeFile(args['canvas-out'], Buffer.from(v.split(',')[1], 'base64'));
    console.log('--- canvas saved ' + args['canvas-out']);
  } else {
    console.log('--- canvas capture failed: ' + JSON.stringify(v));
  }
}

console.log('--- page log ---');
console.log(logs.length ? logs.join('\n') : '(no console output)');
console.log('--- saved ' + OUT);
ws.close();
process.exit(0);
