# UNREAL CAFE · 虚幻咖啡馆

一个属于 **UnrealCafe 虚幻咖啡馆** 社团的 3D 主页：先用一杯手冲漩涡把页面冲煮出来，然后进入
由真实 Blender 场景导出的咖啡馆。点击吧台上的四只咖啡杯，镜头会贴近杯沿，对应的未完工房间名字
悬浮在杯口上方；用方向键或点击相邻的杯子切换镜头，点名字进入那个房间。

墙上二层置物柜是一台可以弹的乐器：点一下架子，镜头推到正面，瓶瓶罐罐变成两排琴键（十八件），
按下键盘就有弹幕顺着弹道飞过去、砸中、摇晃、发声。详见 [`docs/SHELF.md`](docs/SHELF.md)。

左下角三号桌上还摊着一本没合上的本子。点桌子，镜头会降到桌面俯视，然后从两件东西分出两条路：
**笔记本**是朋友们的地址簿（`/notebook`，目前只留阿栗一位演示；直接打开 `/notebook` 不会经过
3D 加载器，适合把这一页单独挂出去），**咖啡**会启动一台旧 Linux（`/coffee`），落进一个
Emacs 风格的只读日志查看器。点错地址时会得到一页从本子上撕下来的 404。详见
[`docs/NOTES.md`](docs/NOTES.md)。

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

# 挂画游戏厅：卡带切换、卡丁车、跳跃、暂停、结算、改键、退出还原
npm run arcade:check

# 只看置物柜演奏模式（取景 / 弹幕 / 摇晃 / 音色 / 竖屏）：
node scripts/shelf-check.mjs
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
| 鼠标悬停墙上的挂画 | 左下角提示变为「点击 · 挂画 · 无风之地」 |
| **点击墙上的挂画** | 镜头正对画布，画里亮起「无风之地」卡带架；方向键换卡带，`Enter` 插入 |
| 卡带架 · `← ↑ ↓ →` / `Enter` / `Esc` | 换卡带 / 插入 / 回到咖啡馆 |
| 游戏内 · `Esc` / `M` | 暂停 / 从暂停或结算返回选单 |
| 游戏内 · 左下角「键位映射」 | 按游戏改键；默认键位保留，可随时恢复 |
| 蛋壳卡丁车 · `W` `S` / `A` `D` / `Space` | 油门、刹车 / 车身方向 / 跳跃 |
| 卡带架 · 点卡带 / 再点一次 | 选中 / 插入已选中的可玩卡带（触屏可点） |
| 房间内「返回咖啡馆」/ `Esc` | 回到 3D 咖啡馆 |
| **点击墙上的置物柜** | 进入演奏模式：镜头推到置物柜正面，左下角浮出键位映射表 |
| `Q W E R T Y U` | 敲上层七件（玻璃瓶 ×3、铜壶、陶罐 ×2、黄铜秤） |
| `A S D F G H J K L ; '` | 敲下层十一件（玻璃瓶 ×4、豆罐 ×2、瓷杯 ×5） |
| 鼠标点器物 / 点键位表上的键 | 同样能敲响（触屏可用） |
| `Esc` / 面板「返回全景」 | 退出演奏模式 |
| **点击左下角三号桌上摊开的本子** / `N` | 镜头降到桌面，打开「咖啡馆手记」 |
| 手记桌 · 点笔记本 | 进入友邻录 `/notebook`；点朋友进 `/notebook/<id>` 的早期主页 |
| 友邻录 · 未知地址 / 多级路径 | `/notebook/*` 进「这一页被撕掉了」404 |
| 手记桌 · 点咖啡 | 进入 `/coffee`：Linux 启动日志 → Emacs 风格日志查看器 |
| 手记桌 · 点击笔记本 / 咖啡以外的空白处 | 收回镜头，回到咖啡馆全景 |
| 咖啡终端 · `RET` / `n` `p` / `q` / `C-x C-c` | 打开 / 移动 / 返回目录 / 离开终端 |
| 手记桌 / 子页面 · `Esc` | 返回全景 / 返回友邻录 |

四个房间分别对应：**想法提案**、**分拣池**、**许愿祭坛**、**收藏馆**。

## 挂画里的游戏厅

点击墙上那幅黄昏挂画，镜头会**正对画布**推近——不是另开一个全屏页面，
而是把挂画本身变成一块 720×948 的游戏屏幕：

- 画里出现六盘黄色的「TV. GAME CARTRIDGE」，方向键换卡带，`Enter` 插入；
- 游戏只画在挂画的 canvas 里，周围仍然是咖啡馆，**画框比例始终不变**；
- 左下角有「返回全景 / 返回选单」和**「键位映射」**；默认键位定义不丢、随时可恢复，
  玩家改的键按游戏分别存进 `localStorage`；
- `Esc` 暂停、冲线结算也都是画里的画面，不是 DOM 弹窗；
- 当前可玩：**蛋壳卡丁车**——无限延伸的黄昏沙丘、三个检查点、跳跃与空翻。

引擎、加新游戏的方法、键位约定和未来五款游戏的注意事项都在
[`src/models/games2d/README.md`](src/models/games2d/README.md)。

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
  data/notes.js              手记桌两条路由（笔记本 / 咖啡）的标题与描述
  data/friends.js            友邻录：朋友、外链、旧主页内容与主题
  data/journal.js            咖啡终端的日志文件（org 子集）与站点信息
  data/shelf.js              置物柜音阶：物体名 → 键位 → 音高 → 音色 → 色点
  data/danmaku.js            弹幕文案库（梗 / 诗 / 材质专属句子）
  fx/coffee-loader.js/css    咖啡液漩涡加载动画（WebGL shader + Canvas2D 兜底）
  scene/
    CafeScene.js             场景、加载、灯光、交互、相机、渲染循环
    cameraRig.js             全景 / 特写 / 任意机位（hold / snapTo）与缓动、命中余震
    materials.js             为 Blender 程序化材质在 three.js 里重新着色 / 注入木纹
    atmosphere.js            蒸汽、尘埃、灯光光晕、杯口光晕
    notesTable.js            三号桌热区、俯视机位、标注、桌面木纹与咖啡
    notes.css                手记桌标注 / 引导线 / 底部 chrome
    menuPanel.js             悬浮文字菜单（CSS3D，无底板）
    menu.css
    shelfInstrument.js       置物柜乐器：认领器物、机位、弹幕、摇晃、命中特效
    shelfAudio.js            WebAudio 合成器（六种材质，无音频文件）
    shelf.css                键位表 / 弹幕 / 命中特效的样式
  pages/                     四个房间 + 友邻录 / 旧主页 / 404 / 咖啡终端的 mount / destroy 与视觉
    notebook.js/css          活页友邻录、早期个人主页、撕页 404
    coffee.js/css            Linux 启动日志、Emacs 风格日志查看器
  models/games2d/             挂画里的 2D 游戏引擎与卡带架（见该目录 README）
    PaintingGameTo2D.js       Input / Scene / Entity / ObjectPool / CafeGameEngine
    keymap.js                 动作化键位、默认键位与 localStorage
    registry.js               卡带路由与按需加载
    console/                  GameConsole、卡带架选单、暂停/结算、bottom-left chrome
    games/kart/               蛋壳卡丁车（manifest / 赛道 / 物理 / 画）
    assets/                   挂画 SVG、世界背景 SVG、卡丁车 SVG
  styles/base.css            HUD、字体、色板、电影感覆层
scripts/
  export-scene.mjs           Blender → glb 一键脚本
  verify.mjs                 Playwright 端到端验证
  shelf-check.mjs            置物柜演奏模式验收（取景 / 弹幕 / 摇晃 / 音色 / 竖屏）
docs/
  ARCHITECTURE.md            架构决策与后续演进建议
  CONTRACTS.md               开发期间各模块的接口契约
  SHELF.md                   置物柜乐器的设计、配置表与调参速查
  NOTES.md                   咖啡馆手记：入口、路由、404、友邻录与咖啡终端
```

## 为什么 Blender 材质要在 three.js 里重做

`咖啡馆1.blend` 里的木纹、大理石、画布是 Blender 程序化节点；glTF 只能携带 PBR 因子/贴图，
不能携带 Blender shader graph，而且这份导出没有 UV。于是：

- `src/scene/materials.js` 按材质名重新设定颜色/粗糙度/清漆，并用注入式 world-space 木纹
  shader 产生地板、柜体、搁板、椅腿的木纹；
- 两幅画用 Canvas 重新绘制（夕阳海面 / 抽象色域）后贴回画框；其中后墙的
  《无风之地》现在以 `src/models/games2d/assets/painting-sunset.svg` 为准，
  同一份 SVG 也被游戏厅用作卡带架背景；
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
- 挂画游戏厅：挂画 canvas 就是屏幕，画框比例不变；卡带架可用方向键 + Enter，
  游戏内左下角有「键位映射」，暂停/结算画在画里；目前游戏需要键盘。
- 置物柜：十八个键位都是真实 `<button>`（Tab 可达、带 `aria-label` 与 `aria-keyshortcuts`），
  演奏模式里 Esc 退出；声音可以一键静音并记住选择。
- 移动端（390×844 / 768×1024）有独立竖屏机位，保证四只杯子都在取景内。

## 已知限制 / 下一步

- 场景材质是运行时重制的风格化版本，不是 Blender 程序化节点的逐像素烘焙；如需「一模一样」
  请走烘焙管线。
- 未做服务器端渲染；四个「404」房间、手记桌的友邻录 / 咖啡终端都是客户端路由。友邻录的
  未知地址会在页面上显示 404，但生产环境的 HTTP 状态码仍是 SPA fallback 的 200。
- 手记桌的入口是 3D 里的三号桌（也可以按 `N`）。竖屏全景是贴近吧台的四杯构图，看不到那张
  桌子，所以纯触屏手机暂时没有点桌子的入口；移动端取舍见 `docs/NOTES.md`。
- 友邻录里的朋友和旧主页是示例内容，存放在 `src/data/friends.js`；填入真实的 `url` 后会出现
  外链箭头，旧主页仍作为备份保留。日志示例在 `src/data/journal.js`。
- 声音只有置物柜的合成器（WebAudio 现场合成，没有音频文件）；还没有 BGM / 环境声。
- 没有 CMS。房间文案目前是 `server/content.mjs` 与 `src/data/sections.js` 的静态数据；
  置物柜的键位与弹幕文案是 `src/data/shelf.js` / `src/data/danmaku.js`。
- 游戏厅还差：触屏虚拟按键、游戏内音频、Gamepad、通用存档与 URL 深链。卡带路由是内部的
  `GameRouter`（按 id 懒加载），不是 `/painting/<game>` 这样的页面路由；见
  `src/models/games2d/README.md` 的「已知限制 / TODO」。
- 吊灯挂在架子前面，演奏模式里个别器物会被灯罩切掉一角（参考构图如此）；
  竖屏一屏约能看全 12 件，其余的靠「敲哪件镜头跟到哪件」。
- 模型约 400 个独立 mesh；若要上更复杂的场景，建议合并静态网格、Draco/meshopt 压缩、KTX2 纹理。

## 架构讨论

`docs/ARCHITECTURE.md` 里写了我们建议的长期架构、备选方案（React Three Fiber / 烘焙管线 /
headless CMS）以及为什么目前选择现在的轻量方案。也欢迎直接改这份文档和代码，一起把它做成
社团真正的客厅。
