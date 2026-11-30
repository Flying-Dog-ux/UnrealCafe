# UNREAL CAFE · 虚幻咖啡馆

一个属于 **UnrealCafe 虚幻咖啡馆** 社团的 3D 主页：先用一杯手冲漩涡把页面冲煮出来，然后进入
由真实 Blender 场景导出的咖啡馆。点击吧台上的四只咖啡杯，镜头会贴近杯沿，对应的未完工房间名字
悬浮在杯口上方；用方向键或点击相邻的杯子切换镜头，点名字进入那个房间。

> 当前四个房间都是风格完全不同的「未完工 / 404」页面，这是有意为之的一套「施工中美术馆」。

## 快速开始

```powershell
npm install
npm run dev          # Express + Vite 中间件，http://127.0.0.1:5173
```

生产构建：

```powershell
npm run build
$env:PORT=5174; npm start     # 生产模式，读取 dist/
```

要重新从 Blender 源文件生成场景（需要本机安装 Blender 4.5）：

```powershell
npm run assets:blender
```

验证（需要先启动 dev 或生产服务器，且本机有 Chrome）：

```powershell
npm run verify
# 或指定生产地址：
$env:BASE_URL='http://127.0.0.1:5174'; npm run verify
```

## 操作

| 操作 | 行为 |
| --- | --- |
| 鼠标轻移 | 全景轻微视差环视 |
| 点击任意咖啡杯 / 按 `1`–`4` | 镜头贴近该杯（每只杯子有独立机位），杯口上方浮出对应房间名 |
| 点击相邻的咖啡杯 | 切换特写镜头 |
| `←` `→` / `↑` `↓` | 循环切换四只杯子 |
| 点击悬浮文字 / `Enter` | 进入对应房间（`/ideas` `/sorting` `/wish` `/collection`） |
| `Esc` / 左下角「返回全景」 | 回到咖啡馆全景 |
| 房间内「返回咖啡馆」/ `Esc` | 回到 3D 咖啡馆 |

四个房间分别对应：**想法提案**、**分拣池**、**许愿祭坛**、**收藏馆**。

## 技术栈

- **前端**：原生 ES Modules + three.js（WebGL2）、CSS3DRenderer（把真实 DOM 文字放进 3D 场景）、
  Vite 构建。没有前端框架，组件边界按「场景 / 相机 / 材质 / 氛围 / 菜单 / 页面」拆分。
- **后端**：Node.js + Express。生产环境托管 `dist/` 并做 SPA fallback；开发环境把 Vite
  作为 Express 中间件挂载，因此 `npm run dev` 一个进程就能同时提供 API 和热更新页面。
- **资产**：Blender 源文件 → glTF（`.glb`）导出；浏览器加载 glTF。Blender 的 `.blend`
  不能被浏览器直接读取，所以 `scripts/export-scene.mjs` + `scripts/blender/export_scene.py`
  是资产管线的入口。
- **后处理**：three.js `GTAOPass` 环境光遮蔽 + `OutputPass`；`?nopost` 可关闭后处理（低端设备 /
  截图对比 / 排障）。

## 目录

```text
咖啡馆1.blend                 原始 Blender 场景（源资产）
public/models/cafe.glb       由 Blender 导出的运行时场景（约 1.8 MB）
server/
  index.mjs                  Express：API、Vite 中间件（dev）、静态托管（prod）
  content.mjs                四个房间的权威文案
src/
  main.js                    启动、加载进度、HUD、路由接线
  router.js                  History API 迷你路由 + 页面挂载/卸载
  data/sections.js           与 API 同步的离线兜底文案
  fx/coffee-loader.js/css    咖啡液漩涡加载动画（WebGL shader + Canvas2D 兜底）
  scene/
    CafeScene.js             场景、加载、灯光、交互、相机、渲染循环
    cameraRig.js             全景 / 特写相机与缓动
    materials.js             为 Blender 程序化材质在 three.js 里重新着色 / 注入木纹
    atmosphere.js            蒸汽、尘埃、灯光光晕、杯口光晕
    menuPanel.js             悬浮文字菜单（CSS3D，无底板）
    menu.css
  pages/                     四个房间的 mount / destroy 与视觉
  styles/base.css            HUD、字体、色板、电影感覆层
scripts/
  export-scene.mjs           Blender → glb 一键脚本
  verify.mjs                 Playwright 端到端验证
docs/
  ARCHITECTURE.md            架构决策与后续演进建议
  CONTRACTS.md               开发期间各模块的接口契约
```

## 为什么 Blender 材质要在 three.js 里重做

`咖啡馆1.blend` 里的木纹、大理石、画布是 Blender 程序化节点；glTF 只能携带 PBR 因子/贴图，
不能携带 Blender shader graph，而且这份导出没有 UV。于是：

- `src/scene/materials.js` 按材质名重新设定颜色/粗糙度/清漆，并用注入式 world-space 木纹
  shader 产生地板、柜体、搁板、椅腿的木纹；
- 两幅画用 Canvas 重新绘制（夕阳海面 / 抽象色域）后贴回画框；
- 窗户、玻璃、灯罩等单独处理透明与发光；
- 咖啡杯沿、咖啡液面、蒸汽、杯底光环等交互线索在 three.js 里补充。

如果你希望 100% 还原 Blender 视口里的程序化材质，下一阶段应做 **烘焙**：在 Blender 里
Smart UV + Cycles bake 出 BaseColor / Roughness / Normal，再导出贴图版 glTF。详见
`docs/ARCHITECTURE.md`。

## 性能与可访问性

- 渲染分辨率上限 DPR 1.5；GTAO 后处理；静态场景阴影只烘焙一次后冻结。
- 加载器会在 WebGL 不可用时降级到 Canvas2D 漩涡。
- `prefers-reduced-motion`：加载动画、镜头缓动、菜单入场、页面粒子全部降级/停用。
- 键盘可达：数字键选杯、方向键换杯、Esc 返回、Enter 进入当前房间；菜单是真实链接。
- 移动端（390×844 / 768×1024）有独立竖屏机位，保证四只杯子都在取景内。

## 已知限制 / 下一步

- 场景材质是运行时重制的风格化版本，不是 Blender 程序化节点的逐像素烘焙；如需「一模一样」
  请走烘焙管线。
- 未加入音频；未做服务器端渲染；四个「404」房间是唯一的路由页面。
- 没有 CMS。房间文案目前是 `server/content.mjs` 与 `src/data/sections.js` 的静态数据。
- 模型约 400 个独立 mesh；若要上更复杂的场景，建议合并静态网格、Draco/meshopt 压缩、KTX2 纹理。

## 架构讨论

`docs/ARCHITECTURE.md` 里写了我们建议的长期架构、备选方案（React Three Fiber / 烘焙管线 /
headless CMS）以及为什么目前选择现在的轻量方案。也欢迎直接改这份文档和代码，一起把它做成
社团真正的客厅。
