# 架构与演进建议

> 这份文档是「一起商量」的起点，不是不可更改的定论。当前版本刻意保持小、薄、可读，
> 同时把最容易变化的部分（资产、文案、镜头）做成可替换的边界。

## 1. 当前架构

```text
                    ┌────────────────────────────────────┐
  浏览器  ──────────▶│ Express (Node)                      │
                    │  /api/sections, /api/scene, ...     │
                    │  dev: Vite middleware               │
                    │  prod: express.static(dist) + SPA   │
                    └──────────────┬─────────────────────┘
                                   │
                    ┌──────────────▼─────────────────────┐
                    │ Vite SPA (原生 ES Modules)          │
                    │  main.js ─ App shell / HUD / router  │
                    │    ├─ fx/coffee-loader (WebGL shader)│
                    │    ├─ scene/CafeScene (three.js)     │
                    │    │    ├─ cameraRig                 │
                    │    │    ├─ materials (转译 Blender)  │
                    │    │    ├─ atmosphere                │
                    │    │    ├─ menuPanel (CSS3D)         │
                    │    │    ├─ notesTable（三号桌）       │
                    │    │    └─ shelfInstrument + shelfAudio│
                    │    └─ pages/*  四房间 + 手记两页     │
                    └─────────────────────────────────────┘
                                   │
                    public/models/cafe.glb (Blender → glTF)
```

### 关键决策

1. **单一 Node 进程同时服务 API 与前端**
   开发时 Express 把 Vite 的 `middlewares` 挂载进来，生产时托管 `dist/`。没有额外 Nginx
   或第二个 dev server，路由和 API 的 origin 一致，CORS 相关问题为零。

2. **原生 three.js，而不是 React Three Fiber**
   当前只有一个 3D 场景 + 少量 DOM UI，原生代码可以让资产管线、着色器注入和 CSS3D
   菜单的边界非常清楚；加载时间、Bundle 体积也最小。页面层是独立的 `mountSectionPage`，
   以后增加页面不需要改 3D 代码。

3. **CSS3DRenderer 做悬浮文字**
   需求是「文字在竖直面上、横向排列、没有背景」。CSS3D 把真实 DOM 放进 3D 场景：
   - 文字是矢量渲染，始终清晰；
   - 每个名字都是真实 `<a>`，天然键盘可达、可测试、可右键；
   - 文字随相机透视自然缩放，但不会被 WebGL 材质/光照弄脏；
   - 菜单不占用 WebGL 透明排序。

   代价是 CSS3D 在 WebGL canvas 之上合成，不能与场景做逐像素遮挡；当前把文字保持在
   吧台上方、无遮挡的位置，规避了这一限制。

4. **每个杯子一套机位**
   机位不是写死在场景里，而是 `CafeScene.focusSettings.variations` 的四个偏移
   （side / up / forward / fov），并以杯子的世界坐标作为锚点。新增杯子 = 加一个
   `BarCup_<n>` 命名的模型组 + 数据项 + 一条 variation。这个设计让「给每个杯子的镜头」
   可以继续细调而不影响交互代码。

5. **Blender 是源，glTF 是运行时格式**
   浏览器不能加载 `.blend`。因此资产管线是：
   `咖啡馆1.blend → scripts/blender/export_scene.py → public/models/cafe.glb`。
   导出脚本保留相机、灯光、物体名（`BarCup_0…3` 的命名是交互逻辑的契约）。

6. **材质在 three.js 转译**
   `.blend` 的木纹/大理石/画布是程序化节点，glTF 无法承载，且网格无 UV。当前做法在
   `src/scene/materials.js`：按材质名配置 PBR 颜色/粗糙度/清漆，用世界坐标程序化木纹
   shader 代替贴图，两幅画用 Canvas 重绘。视觉是「风格化还原」，不是逐像素烘焙。

7. **后处理的独立故障域**
   GTAOPass + OutputPass 放在 `EffectComposer` 里，若初始化或渲染失败会捕获并回退到
   直接渲染；`?nopost` 手动关闭。这样低端 GPU / 驱动异常不会让整站黑屏。

8. **置物柜乐器：数据表驱动 + 现场合成**
   二层架子上的十八件器物被做成一台键盘乐器：物体、键位、音高、音色写在
   `src/data/shelf.js`，弹幕文案写在 `src/data/danmaku.js`，场景代码只负责按名字认领、
   挂转轴、算机位、画弹幕。三个理由：
   - **不加音频资产**：声音全部用 WebAudio 合成（分音 + 噪声瞬态 + 卷积混响），
     页面的网络请求数和首屏体积不变；离线 `OfflineAudioContext` 还能在脚本里量响度，
     「有声音」这件事是可以被自动验证的，不靠耳朵。
   - **摇晃不穿模**：每件器物被 `attach()` 到一个以**瓶底中心**为原点的转轴，
     倾斜时同时抬升 `sin(角度) × 底座半对角线`，几何上保证底边不会切进木板。
   - **机位由包围盒现算**：相机高度取在「视线到下层器物流过灯罩下方、到上层器物流过
     灯罩上方」的那一段，三盏吊灯正好落在两层架子的空档里。改模型不需要重调机位。

   细节与调参速查见 `docs/SHELF.md`。

9. **三号桌：把手记收进 3D 里的一处近景**
   桌面热区、俯视机位、标注和引导线都在 `src/scene/notesTable.js`，没有新增资产：它认领
   `cafe.glb` 里已有的 `TblTop` / `BookPage_*` / `TableCup_*`。全景里点桌子（或按 `N`）
   进入手记桌，再分叉到 `/notebook` 与 `/coffee` 两条路由。
   - `/notebook` 是活页友邻录，`/notebook/<id>` 是朋友寄存的旧主页；未知 id 与多级路径
     由页面渲染一枚撕页 404，不假装有内容。
   - `/coffee` 是一个纯 DOM 的「启动日志 → Emacs 风格只读查看器」；日志是 org 子集文件，
     编辑入口在 `src/data/journal.js`，不引入编辑器库。
   - 相机共用 `cameraRig.hold`；标注要等镜头停稳后才 `is-revealed`，避免运动中被 DOM
     引导线提前框住。细节见 `docs/NOTES.md`。

## 2. 可演进方向（按推荐顺序）

### A. 把 Blender 资产管线升级为「烘焙 + 压缩」（最推荐）

当前最大瓶颈是「精确还原 Blender 视口材质」和 400 个独立 mesh 的绘制调用。建议：

1. 在 Blender 中给木作/地面/大理石做 Smart UV Unwrap；
2. Cycles Bake BaseColor / Roughness / Normal / AO 到 1K–2K 图集；
3. 导出时用 `gltf-transform` 做：
   - Draco 或 meshopt 压缩；
   - KTX2/Basis 纹理；
   - 合并同材质静态网格、保留四只杯子和需要动效的物体；
4. 在 three.js 中删除对应的程序化 re-material 代码（或保留 fallback）。

交付物可以是 `public/models/cafe.optimized.glb`，前端用 `?asset=optimized` 做 A/B。

**为什么现在没做**：这个场景只有约 7.8 万三角形，运行时视觉已经成立；烘焙需要解决 UV、
图集与纹理预算，属于值得单独开工的一轮。

### B. 如果 UI 会持续长大：迁移到 React Three Fiber

适合出现以下情况时：

- 房间页面要与 3D 场景共享状态（例如许愿数、收藏列表实时显示在场景里）；
- 需要多个 3D 场景/路由切换；
- 多人协作、组件库与设计系统成为主要工作。

推荐组合：`@react-three/fiber` + `@react-three/drei` + `zustand`，页面用 Next.js 或
TanStack Router。代价是增加依赖与抽象层，首屏 JS 会变大。当前没有这个必要。

### C. 内容层：从静态文案到 CMS

现在四个房间的文案在 `server/content.mjs`，前端有离线兜底。社团规模上来后：

- **轻量**：管理员改 JSON/YAML，后台加一个简单签名验证的上传接口；
- **标准**：Sanity / Directus / Strapi + SQLite/Postgres；
- **静态**：如果文案不常改，保持现状，用 PR 修改是成本最低的。

建议先把「房间状态 / 进度 / ETA」抽成一个可编辑对象，页面只负责表现；不要过早做后台。

### D. 镜头与菜单数据化

把每个杯子的 `variation`、菜单锚点偏移、页面 slug、英文名整理到
`src/data/scene-shots.js`（或由后端 `/api/scene` 返回），而不是散落在场景代码里。
这样美术/策划可以调整运镜，不用碰渲染器；也方便做「同一杯子的多个版本镜头」。

### E. 可观测性与质量

- 已有 `scripts/verify.mjs`：Playwright 覆盖首屏、四杯特写、方向键、菜单跳转、四个深链、
  移动端取景、reduced motion；
- 下一步可加 `page.screenshot` 的视觉回归基线（Chromium headless 固定尺寸/DPR）；
- 记录 `first-contentful-paint`、GLB 下载时间、WebGL context lost 次数；
- 增加 WebGL context lost 的自动恢复提示（当前依赖浏览器默认）。

## 3. 数据与接口

```text
GET /api/health              → { ok, mode, uptime, time }
GET /api/sections            → { site, sections[4] }   // 房间文案权威数据
GET /api/sections/:slug      → { section } | 404
GET /api/scene               → glb 文件大小/修改时间，用于运维探针
```

前端在 `src/data/sections.js` 保留同一份 fallback：API 2.4s 超时/失败时仍然能进入四个房间。

## 4. 部署建议

- 单机：`npm run build && PORT=5174 npm start`，Node 20+。
- 反向代理：Nginx/Caddy 将 `/*` 全部反向代理到 Node 即可，SPA fallback 已由 Express 处理。
- 静态资源：`dist/assets` 带 hash，可长缓存；`public/models/cafe.glb` 建议走 CDN 或加上
  immutable 缓存（当前 Express 已对 `.glb` 设 `max-age=31536000, immutable`）。
- Blender 源文件（623 KB）不应进入生产镜像；只在构建/美术机器上保留。

## 5. 约定的「命名契约」

- Blender 中四只交互杯必须以 `BarCup_0` … `BarCup_3` 命名（导出为同名节点）；
- 每只杯子依次对应 `sections[0..3]`：想法提案 / 分拣池 / 许愿祭坛 / 收藏馆；
- 路由 slug 固定为 `ideas` / `sorting` / `wish` / `collection`；
- 三号桌的道具沿用 `TblTop` / `BookPage_*` / `TableCup_*` 命名；手记路由是
  `/notebook`、`/notebook/<friend-id>`、`/coffee`，朋友数据在 `src/data/friends.js`；
- 修改杯子顺序时，同步修改 Blender 物体名与 `server/content.mjs` 顺序，并跑 `npm run verify`。
