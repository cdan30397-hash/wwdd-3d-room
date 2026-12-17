#!/usr/bin/env node
// 发布到 GitHub Pages：用 Git Data API 推送整棵树，不依赖 git push（本机到 github.com:443 的 schannel 不行）。
//
// 用法（在项目根目录）：node tools/deploy_pages.mjs -m "更新说明"
// 可选：--repo owner/name（默认 cdan30397-hash/wwdd-3d-room）  --version 20261217-140000-abcd
//
// 做的事：
//   1. bump 版本号：写 viewer/index.html 的 build-version meta 与 main/updater 的 ?v=，写根 version.json
//   2. git add -A && git commit（本地留一份历史；远程由下面的 API 更新）
//   3. POST blobs（与已有树相同的跳过）→ POST tree → POST commit → 更新 main ref
//   4. 确保 Pages 已开启（legacy: main 分支根目录），轮询到这次 commit 构建 built
//   5. 用 node fetch 验证站点 200 且线上版本号正确
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
let message = '';
let repo = 'cdan30397-hash/wwdd-3d-room';
let fixedVersion = '';
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '-m' || a === '--message') message = argv[++i] || '';
  else if (a.startsWith('--message=')) message = a.slice('--message='.length);
  else if (a === '--repo') repo = argv[++i] || repo;
  else if (a === '--version') fixedVersion = argv[++i] || '';
  else if (a === '-h' || a === '--help') {
    console.log('用法: node tools/deploy_pages.mjs -m "更新说明" [--repo owner/name] [--version xxx]');
    process.exit(0);
  } else throw new Error('未知参数: ' + a);
}
message = message || '更新 3D 场景';
const [owner, name] = repo.split('/');
const SITE = `https://${owner}.github.io/${name}/`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const git = (args) => execFileSync('git', ['-C', ROOT, ...args], { encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 });

function makeVersion() {
  if (fixedVersion) return fixedVersion;
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}-${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}`;
  return `${stamp}-${Math.random().toString(16).slice(2, 6)}`;
}

function stamp(version) {
  const indexPath = join(ROOT, 'viewer', 'index.html');
  let html = readFileSync(indexPath, 'utf8');
  const metaRe = /(<meta\s+name="build-version"\s+content=")[^"]*("\s*\/?>)/;
  if (!metaRe.test(html)) throw new Error('viewer/index.html 缺少 build-version meta');
  html = html.replace(metaRe, `$1${version}$2`);
  html = html.replace(/(src="\.\/src\/(?:main|updater)\.js)(?:\?v=[^"]*)?"/g, `$1?v=${version}"`);
  if (!html.includes(`./src/main.js?v=${version}`)) throw new Error('给 main.js 加版本号失败');
  if (!html.includes(`./src/updater.js?v=${version}`)) throw new Error('给 updater.js 加版本号失败');
  if (!html.includes(`content="${version}"`)) throw new Error('写 build-version meta 失败');
  writeFileSync(indexPath, html);
  writeFileSync(join(ROOT, 'version.json'), JSON.stringify({ version, builtAt: new Date().toISOString(), note: message }, null, 2) + '\n');
}

const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim();
if (!token) throw new Error('没有 GitHub token：先 gh auth login，或设置 GH_TOKEN');
const API = 'https://api.github.com';

async function api(method, path, body, { allow = [], tries = 5 } = {}) {
  for (let n = 0; n < tries; n++) {
    let res;
    try {
      res = await fetch(API + path, {
        method,
        headers: {
          Authorization: 'Bearer ' + token,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'wwdd-3d-room-deploy',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (e) {
      if (n === tries - 1) throw e;
      console.warn(`  network retry ${n + 1}/${tries}: ${e.message}`);
      await sleep(1500 * (n + 1));
      continue;
    }
    const text = await res.text();
    if (res.ok) return text ? JSON.parse(text) : null;
    if (res.status === 403 && /secondary rate limit|rate limit/i.test(text) && n < tries - 1) {
      // GitHub 的次级限流：必须等待（优先按 retry-after），不能立刻重试
      const retryAfter = Number(res.headers.get('retry-after')) || 0;
      const wait = Math.max(retryAfter * 1000, 60000 * (n + 1));
      console.warn(`  rate limited · wait ${Math.ceil(wait / 1000)}s · ${text.replace(/\s+/g, ' ').slice(0, 100)}`);
      await sleep(wait);
      continue;
    }
    if (allow.includes(res.status)) return { __status: res.status };
    if ([429, 500, 502, 503, 504].includes(res.status) && n < tries - 1) {
      await sleep(2000 * (n + 1));
      continue;
    }
    throw new Error(`${method} ${path} -> HTTP ${res.status}: ${text.slice(0, 500)}`);
  }
  throw new Error('unreachable');
}

// 0) 起始状态 / 版本号
if (!existsSync(join(ROOT, '.git'))) throw new Error('先 git init 并至少提交一次');
const dirty = git(['status', '--porcelain']).trim();
const version = makeVersion();
stamp(version);
console.log('repo   ', repo);
console.log('version', version);
console.log('message', message);

// 1) 本地提交（把代码和版本戳一起留在 git 历史里）
git(['add', '-A']);
git(['commit', '-m', message]);
const headShort = git(['rev-parse', '--short', 'HEAD']).trim();
console.log('local  ', headShort, dirty ? `(含 ${dirty.split('\n').length} 处未提交改动)` : '');

// 2) 只上传 git 跟踪的文件（.gitignore 已排除大体积截图）
const files = git(['ls-files', '-z']).split('\0').filter(Boolean);
for (const f of files) {
  if (f.startsWith('diorama/shots/') || f.startsWith('blender/renders/') || f.endsWith('.zip')) {
    throw new Error('大文件不该被跟踪：' + f + '（检查 .gitignore）');
  }
}
let totalBytes = 0;
// 进度文件：每个成功创建的 blob 记下 path→sha；中途被限流后重跑可跳过已上传的（未引用的 blob 也会留在仓库里）
mkdirSync(join(ROOT, '.work'), { recursive: true });
const progressPath = join(ROOT, '.work', `deploy-blobs-${owner}-${name}.json`);
let uploadedShas = {};
try { uploadedShas = JSON.parse(readFileSync(progressPath, 'utf8')); } catch { /* first run */ }

// 3) 仓库不存在就新建（public，GitHub Pages 免费版要求 public）
let info = await api('GET', `/repos/${repo}`, undefined, { allow: [404] });
if (info.__status === 404) {
  info = await api('POST', owner === 'cdan30397-hash' ? '/user/repos' : `/orgs/${owner}/repos`, {
    name,
    description: '广东老客厅 · 动漫风可交互 3D 场景',
    homepage: SITE,
    private: false,
    has_issues: false,
    has_wiki: false,
    has_projects: false,
  });
  uploadedShas = {};
  writeFileSync(progressPath, '{}');
  console.log('created repo', info.full_name, '· public');
} else {
  console.log('repo exists:', info.full_name, '· default branch', info.default_branch);
}

// 4) 取远程 main 的 head 与旧树；没变的文件直接复用 blob，省请求
let parent = null;
const oldByPath = new Map();
let ref = await api('GET', `/repos/${repo}/git/ref/heads/main`, undefined, { allow: [404, 409] });
if (ref.__status) {
  // 全新的空仓库不接受 Git Data API 的 POST blobs（会返回 409 "Git Repository is empty."）。
  // 先用 Contents API 写入一个初始 README，让仓库有第一个提交，再走整树快照流程。
  console.log('bootstrap: empty repository, creating initial commit via Contents API');
  const boot = Buffer.from('# wwdd-3d-room\n\n初始化仓库；本文件稍后会被项目 README 覆盖。\n', 'utf8').toString('base64');
  await api('PUT', `/repos/${repo}/contents/README.md`, {
    message: 'chore: bootstrap repository for Pages deployment',
    content: boot,
    branch: info.default_branch || 'main',
  });
  for (let i = 0; i < 15 && ref.__status; i++) {
    await sleep(1000);
    ref = await api('GET', `/repos/${repo}/git/ref/heads/main`, undefined, { allow: [404, 409] });
  }
  if (ref.__status) throw new Error('已创建初始 README，但 main 分支还不可用，请稍后重试');
}
if (!ref.__status) {
  parent = ref.object.sha;
  const oldTree = await api('GET', `/repos/${repo}/git/trees/${parent}?recursive=1`);
  for (const e of oldTree.tree || []) if (e.type === 'blob') oldByPath.set(e.path, e.sha);
}
console.log('remote ', parent ? parent.slice(0, 10) + ` · ${oldByPath.size} blobs in old tree` : '(empty repo: first commit)');

const blobSha = (buf) => createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
const entries = [];
let uploaded = 0;
// 串行上传并控制节奏：GitHub 对创建类请求有次级限流（约 80 次/分钟），并发会在约 200 个 blob 后 403
for (let i = 0; i < files.length; i++) {
  const rel = files[i];
  const buf = readFileSync(join(ROOT, rel));
  totalBytes += buf.length;
  let sha = blobSha(buf);
  if (oldByPath.get(rel) !== sha && uploadedShas[rel] !== sha) {
    const blob = await api('POST', `/repos/${repo}/git/blobs`, { content: buf.toString('base64'), encoding: 'base64' }, { tries: 6 });
    sha = blob.sha;
    uploaded++;
    uploadedShas[rel] = sha;
    writeFileSync(progressPath, JSON.stringify(uploadedShas));
    await sleep(150); // 请求本身约 1 秒 + 间隔 0.15 秒 ≈ 50 次/分钟，低于约 80 次/分钟的创建限流
  }
  entries.push({ path: rel, mode: '100644', type: 'blob', sha });
  const done = i + 1;
  if (done % 25 === 0 || done === files.length) console.log(`  ${done}/${files.length} files · uploaded ${uploaded} · ${(totalBytes / 1048576).toFixed(1)} MB`);
}

const newTree = await api('POST', `/repos/${repo}/git/trees`, { tree: entries });
const commit = await api('POST', `/repos/${repo}/git/commits`, { message, tree: newTree.sha, parents: parent ? [parent] : [] });
if (parent) await api('PATCH', `/repos/${repo}/git/refs/heads/main`, { sha: commit.sha, force: false });
else await api('POST', `/repos/${repo}/git/refs`, { ref: 'refs/heads/main', sha: commit.sha });
console.log('pushed ', commit.sha.slice(0, 10), `(${files.length} files, ${uploaded} blobs uploaded)`);

// 5) 首次开启 Pages（legacy：main 分支根目录，强制 HTTPS）
let pages = await api('GET', `/repos/${repo}/pages`, undefined, { allow: [404] });
if (pages.__status === 404) {
  await api('POST', `/repos/${repo}/pages`, { source: { branch: 'main', path: '/' } }, { allow: [409, 422] });
  pages = await api('GET', `/repos/${repo}/pages`, undefined, { allow: [404] });
  console.log('pages  enabled');
}
console.log('site   ', pages.html_url || SITE, '·', pages.status || 'queued', '·', pages.build_type || 'legacy');

let built = false;
let last = '';
for (let i = 0; i < 100; i++) {
  await sleep(i === 0 ? 2000 : 4000);
  const b = await api('GET', `/repos/${repo}/pages/builds/latest`, undefined, { allow: [404] });
  if (b.__status) continue;
  const state = `${b.status} ${b.commit === commit.sha ? '' : '(previous commit)'}`.trim();
  if (state !== last) {
    console.log('  build:', b.status, b.error && b.error.message ? '· ' + b.error.message : '');
    last = state;
  }
  if (b.commit === commit.sha && b.status === 'built') { built = true; break; }
  if (b.commit === commit.sha && b.status === 'errored') throw new Error('GitHub Pages build errored: ' + JSON.stringify(b.error));
}
if (!built) throw new Error('等待 Pages 构建超时（仍可在 GitHub 上查看 builds）');

// 6) 线上验证：URL 200、版本号一致、viewer 入口引用新版本
let live = null;
for (let i = 0; i < 6; i++) {
  try {
    const r = await fetch(SITE + '?v=' + encodeURIComponent(version), { headers: { 'User-Agent': 'wwdd-3d-room-deploy' } });
    const html = await r.text();
    const v = await (await fetch(SITE + 'version.json?t=' + Date.now())).json();
    const viewer = await fetch(SITE + 'viewer/index.html?v=' + encodeURIComponent(version));
    const viewerHtml = await viewer.text();
    live = { status: r.status, versionOk: v.version === version, viewerOk: viewer.status === 200 && viewerHtml.includes(`content="${version}"`) };
    if (live.status === 200 && live.versionOk && live.viewerOk) break;
  } catch (e) {
    console.warn('  live check retry:', e.message);
  }
  await sleep(3000);
}
if (!live || live.status !== 200 || !live.versionOk || !live.viewerOk) throw new Error('线上验证失败: ' + JSON.stringify(live));
console.log('live   ', SITE, '· HTTP 200 · version.json ✓ · viewer ✓');
console.log('scene  ', SITE + 'viewer/index.html');
