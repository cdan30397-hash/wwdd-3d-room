# 广东老客厅 · 可交互 3D 场景

**在线地址：<https://cdan30397-hash.github.io/wwdd-3d-room/>**

纯静态站点，托管在 GitHub Pages（public 仓库 `cdan30397-hash/wwdd-3d-room`，main 分支根目录，legacy Pages + 强制 HTTPS）。打开就能看，不需要本机常开服务。

- 主入口：`index.html` → `viewer/index.html`
- 操作：左键拖动旋转 · 滚轮缩放 · 右键平移 · 数字键 `1`–`4` 切机位 · `T` 切时间光效 · `L` 开关灯 · 面板上可切清晨 / 午后 / 黄昏 / 夜晚、灯管、自动旋转
- 旧版室外四季微缩景观：`diorama/index.html`

## 本地预览

在项目根目录执行（不要直接双击 `file://`，浏览器会拦 ES module 与 GLB）：

```powershell
node diorama/tools/serve.mjs . 4173
# 打开 http://127.0.0.1:4173/viewer/index.html
```

## 目录

```
index.html                 场景索引页
viewer/index.html          老客厅交互入口
viewer/src/main.js         three.js 场景：载入 GLB、光效、机位
viewer/src/updater.js      自动更新检查
viewer/tex/                纹理贴图（相对 viewer/index.html）
blender/exports/room.glb   场景模型（由 build_room.py 导出）
diorama/vendor/            three.js（importmap 指向这里，不走外网 CDN）
diorama/                   旧的室外四季微缩景观
blender/                   Blender 工程与建模脚本
tools/deploy_pages.mjs     发布 / 更新脚本
version.json               当前线上版本号（部署脚本生成）
```

大体积截图和渲染图（`diorama/shots/`、`blender/renders/`）留在本地，不提交。

## 更新网站（一条命令）

```powershell
$env:GH_TOKEN = (gh auth token)   # 避免 Node 再去启动 gh 子进程
node tools/deploy_pages.mjs -m "这次改了什么"
```

在 DSH 的沙箱终端里，脚本需要提权（`danger-full-access`）运行：Node 启动 `git` 子进程以及上传到 GitHub 都要放行；普通 PowerShell 窗口直接运行即可。不要用 `git push`（本机 git 的 HTTPS 传输不通），发布只走脚本里的 GitHub API。

脚本会：

1. 生成新版本号（UTC 时间戳 + 随机后缀），写进 `viewer/index.html` 的 `build-version` meta、`main.js` / `updater.js` 的 `?v=` 查询串，并更新根目录 `version.json`；
2. 本地 `git commit`；
3. 用 GitHub Git Data API 把当前 git 跟踪的文件推成 main 上的一个新提交（token 取 `GH_TOKEN`；没设置时才回退到 `gh auth token`）。空仓库会先用 Contents API 写一个初始 README，否则 Git Data API 的 `POST blobs` 会返回 409；
4. 等 GitHub Pages 为这次提交构建完成，再 `fetch` 线上地址核对 HTTP 200 和版本号。

GitHub 对创建 blob 有次级限流（并发上传约 200 个后会 403）。脚本现在是**串行上传，每个 blob 完成后再间隔约 0.15 秒**（加上请求耗时实测约 0.8 个/秒，仍低于约 80 次/分钟的创建限流），并把已成功的 path→sha 记在 `.work/deploy-blobs-*.json`；中途失败重跑会跳过已上传的，403 时会按 `retry-after` 等待后重试。

首次建仓库、开 Pages 也由脚本自动完成；站点地址不变，以后每次只需重新运行脚本。

## 为什么不用手动刷新

- 模型 URL 带 `?v=<版本号>`，新版一部署，浏览器不会拿旧模型。
- `viewer/src/updater.js` 每 60 秒、以及切回窗口时用 `cache: 'no-store'` 读一次根目录 `version.json`（带时间戳绕开 CDN 的 10 分钟缓存）。
- 发现版本变化：你正看着页面 → 右下角出现「场景已更新 / 载入新版」提示，不打断观看；切走标签页时 → 在后台自动换到新版，回来就是新的。
- 新页面的 HTML 通过 `?v=<新版本号>` 请求，绕过 GitHub Pages 对 HTML 的缓存；新 HTML 再引用新版本的 JS。
