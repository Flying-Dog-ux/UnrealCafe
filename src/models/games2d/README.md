# 无风之地 · 2D 游戏引擎

> 一台藏在挂画里的游戏机。  
> 选单、卡带、游戏、暂停、结算，全都画在那幅画的 canvas 上；画框比例始终不变。

游戏引擎最初由 **Caster(magician) Li** 与他的助手 **DEEPSEEK** 写下一个原型：
一个挂载在主页挂画上的 `CanvasTexture` 游戏循环。现在它长成了一个小小的卡带架：

- 点击挂画 → 镜头正对画布 → 画里的卡带架亮起；
- `← ↑ ↓ →` 换卡带，`Enter` 插入；
- 游戏只出现在画布内，周围的咖啡馆还在；
- 左下角「键位映射」按游戏分别改键，默认键位永远保留；
- `Esc` 暂停，暂停/结算也是画里的画面，不是 DOM 弹窗；
- 退出时把挂画原本的 SVG 画作贴回去。

---

## 快速开始

```powershell
npm run dev
# 打开 http://127.0.0.1:5173
```

1. 点击墙上那幅黄昏挂画；
2. 镜头推近后，画里出现六盘「TV. GAME CARTRIDGE」；
3. 方向键换卡带，Enter 插入；
4. 当前可玩的是 **蛋壳卡丁车**：`W/S` 油门刹车，`A/D` 车身方向，`Space` 跳跃，`Esc` 暂停；
5. 左下角的「键位映射」随时可以改键；
6. 选单里按 `Esc` 回到咖啡馆，挂画会恢复成画。

调试入口：

```js
window.__UC_APP__.arcade.getState();
// {
//   isOpen, view, modal, keymapOpen, selected, active,
//   stage, state, score, kartX, screen, keymap
// }
```

---

## 它在网页里的位置

```text
点击挂画
  │
  ├─ CafeScene.focusPainting()           镜头正对画布（画框比例不变）
  │
  ├─ main.js openArcade()
  │    └─ 动态 import console/GameConsole.js
  │
  ├─ GameConsole.open()
  │    ├─ CafeScene.createPaintingScreen({ width: 720 })
  │    │    ├─ new Canvas(720 × 948)      高度由挂画实际长宽比算出来
  │    │    ├─ new THREE.CanvasTexture(canvas)
  │    │    ├─ 挂画材质临时换成 MeshBasicMaterial({ map: texture, toneMapped: false })
  │    │    └─ 原材质 / 原贴图存起来，close() 时 restore
  │    ├─ new CafeGameEngine({ texture })
  │    └─ engine.start() + ArcadeMenuScene  → 卡带架
  │
  ├─ Enter → registry.load(gameId) → game.createScene()
  │    ├─ scene.preload(engine)           预载图片 / 音效
  │    └─ engine.setScene(scene)          游戏开始画进同一张 canvas
  │
  ├─ Esc → engine.pause() + drawPauseOverlay(canvas)
  ├─ 冲线 → 'game:stage-clear' → engine.pause() + drawResultOverlay(canvas)
  │
  └─ 关闭 → engine.dispose() + restorePaintingScreen()
```

几个关键决定：

- **引擎画进纹理，而不是画进 DOM canvas。** `CafeGameEngine` 支持传入
  `THREE.CanvasTexture`，每帧把 `texture.needsUpdate = true`，所以 3D 挂画就是屏幕。
- **挂画比例不变。** 屏幕 canvas 的尺寸由挂画的真实长宽比决定（一般是 720 × 948），
  游戏自己适配 `engine.designWidth / designHeight`，不会去拉伸画框。
- **镜头正对画布。** 不是从当前全景机位斜着推近；竖屏手机上也不会把画里的字拉斜。
- **暂停 / 结算也画在画里。** 只有键位映射抽屉和左下角的实体按钮是网页 DOM。
- **菜单是场景，不是弹窗。** `ArcadeMenuScene` 是一个普通 `Scene`，由同一台引擎驱动，
  所以卡带切换有动画，选中卡带会抬起、发光，和游戏共用同一套渲染循环。

---

## 目录

```text
src/models/games2d/
├─ README.md                    ← 你正在看的这份
├─ PaintingGameTo2D.js          引擎核心：Input / Scene / Entity / ObjectPool / CafeGameEngine
├─ utils.js                     数学工具：clamp / damp / wrap / angleDelta / createRandom…
├─ keymap.js                    动作化键位、localStorage 持久化、默认键位与冲突交换
├─ registry.js                  卡带路由：manifest 列表 + 按需 import + GameRouter
├─ assets/
│  ├─ painting-sunset.svg       挂画原作的 SVG（同时被 3D 贴图和卡带架背景使用）
│  ├─ world-sunset.svg          可横向平铺的黄昏世界（卡丁车地图的背景）
│  └─ kart-body.svg             蛋壳卡丁车的车身（车轮由 canvas 单独画，能转）
├─ console/
│  ├─ GameConsole.js            宿主：打开/关闭、卡带路由、暂停、结算、键位抽屉、chrome
│  ├─ MenuScene.js              卡带架场景：六盘卡带、选中动效、标签画、详情
│  ├─ overlays.js               暂停 / 结算画面（直接画到挂画 canvas）
│  └─ console.css               画框外的实体按钮、键位抽屉、toast
└─ games/
   └─ kart/
      ├─ manifest.js            id / 标题 / 卡带标签 / 动作表 / 懒加载入口
      ├─ index.js               createScene()
      ├─ KartScene.js           物理、检查点、计分、输入、阶段
      ├─ track.js               关卡生成：地形曲线、道具、检查点、无限延伸
      └─ art.js                 画地形、卡丁车、道具、HUD、倒计时
```

---

## 引擎 API

### `CafeGameEngine`

```js
import { CafeGameEngine } from './PaintingGameTo2D.js';

const engine = new CafeGameEngine({
  texture,              // THREE.CanvasTexture（挂画屏幕）；也接受 canvas
  canvas,               // 与 texture 二选一
  designWidth: 720,     // 逻辑分辨率
  designHeight: 948,
  background: '#160e08',
  smoothing: true,
  maxDpr: 2,            // 只在 DOM canvas 模式下有意义
  timeStep: 1 / 60,
});

engine.setScene(scene);
engine.start();         // 挂 window 键鼠监听 + requestAnimationFrame
engine.pause();         // 取消循环、解绑输入、保留当前场景
engine.resume();
engine.stop();          // 停循环并 exit 当前场景
engine.dispose();       // 彻底释放（GameConsole 关闭时调用）
```

| 成员 | 说明 |
| --- | --- |
| `width / height` | 画布实际像素尺寸 |
| `designWidth / designHeight` | 游戏逻辑坐标系；场景应该读它，而不是写死 1280 |
| `viewport` | `{ x, y, w, h, scale }`，非 16:9 时自动居中留边 |
| `input` | 动作化输入（见下） |
| `assets` | `loadImage(url)` 的缓存 |
| `events` | `EventTarget`；游戏可以 `dispatchEvent(new CustomEvent('game:stage-clear', { detail }))` |
| `isRunning / isPaused` | 当前循环状态 |
| `elapsed` | 引擎运行时间（秒） |

固定步长是 `1/60` 秒；切后台回来最多补 5 步，然后丢弃累积时间，不会出现物理爆炸。
渲染时先完整清屏，再按 letterbox 变换到逻辑坐标系；所有场景都按逻辑坐标画。

### 输入：只认动作名

```js
update(dt, engine) {
  const input = engine.input;

  if (input.isDown('throttle')) this.speed += 600 * dt;
  if (input.pressed('jump')) this.vy = -640;       // 只触发一帧
  if (input.released('jump')) this.cutJump();      // 松手
  const steer = input.axis('left', 'right');       // -1 / 0 / 1
  const move = input.vector('up', 'down', 'left', 'right');
  if (input.anyPressed(['fire', 'bomb'])) { /* … */ }

  // 鼠标只有 DOM canvas 模式有意义；画布屏幕模式下请用键盘。
  // input.mouse.x / y / down / clicked / released
}
```

| 方法 | 说明 |
| --- | --- |
| `setBindings({ jump: ['Space'], throttle: ['KeyW', 'ArrowUp'] })` | 由 `Keymap.toBindings()` 生成；动作 → `KeyboardEvent.code[]` |
| `isDown(action)` | 当前是否按住 |
| `pressed(action)` | 本次固定步内是否刚按下 |
| `released(action)` | 本次固定步内是否刚松开 |
| `axis(neg, pos)` | 负方向 / 正方向 |
| `vector(up, down, left, right)` | `{ x, y }` |
| `anyDown / anyPressed` | 多动作查询 |
| `codesFor(action)` | 当前绑定的键，HUD 提示用 |
| `keys / keysPressed` | 原始键表，调试用；游戏逻辑不要依赖物理键位 |

`Escape` 和 `Tab` 保留给界面（暂停 / 键位面板），不会交给游戏。

### `Scene`

```js
import { Scene } from './PaintingGameTo2D.js';

export class MyScene extends Scene {
  async preload(engine) {}          // 可选；GameConsole 在 setScene 之前 await
  enter(engine) {}                  // 进入场景
  update(dt, engine) {}             // 固定 1/60
  render(ctx, engine) {}            // 逻辑坐标
  resize(engine) {}                 // 可选
  pause(engine) {}                  // 可选；engine.pause() 时调用
  resume(engine) {}                 // 可选
  exit(engine) {}                   // 离开时清理
}
```

引擎会在每帧把 `dt` 固定为 `1/60`；场景不要自己用 `performance.now()` 推物理。
`Scene` 还提供 `add / remove / clear / findByTag`，以及 `Entity` / `ObjectPool` 两个小工具。

### 与宿主的约定（可选，但暂停页会用）

`GameConsole` 的暂停页画这些字段：

| 字段 | 用途 |
| --- | --- |
| `scene.stage` | 显示 STAGE 01 |
| `scene.raceTime` | 显示用时 |
| `scene.score` | 显示得分 |
| `scene.controlHint` | 暂停页底部的操作提示 |
| `scene.startNextStage()` | 结算页「下一关」 |
| `scene.restartStage()` | 结算页「重试本关」 |
| `scene.refreshControlHint(engine)` | 键位变化后刷新操作提示 |

游戏在 `engine.events` 上派发：

```js
engine.events.dispatchEvent(new CustomEvent('game:stage-clear', {
  detail: {
    game: 'kart',
    stage: 1,
    time: 19.31,
    timeLabel: '00:19.31',
    score: 2730,
    stageScore: 1450,
    distance: 913,
    flips: 2,
    crashes: 0,
    checkpoints: 3,
    isBest: true,
    bestTime: null,
  },
}));
```

`GameConsole` 收到后暂停引擎、把结算页画到挂画上，并用 `Enter / R / M` 继续。
不派发这个事件也能玩；只是不会有结算页。

---

## 键位映射

每个游戏的 manifest 里声明动作和默认键：

```js
actions: [
  { id: 'throttle', label: '油门 / 前进', group: '驾驶', defaults: ['KeyW', 'ArrowUp'] },
  { id: 'brake', label: '刹车 / 后退', group: '驾驶', defaults: ['KeyS', 'ArrowDown'] },
  { id: 'jump', label: '跳跃', group: '动作', defaults: ['Space'] },
]
```

- 默认键位**永远不会被覆盖**；玩家改的只是这台机器上的覆盖值。
- 一个动作可以有多把键；面板里每一把都能单独点开重绑。
- 存储位置：`localStorage['uc.games.keymap.v1']`，按 game id 分组。
- 冲突时自动交换：把新键从别的动作手里拿过来，把被顶掉的旧键换过去。
- `Tab` / `Esc` 保留给界面。
- 游戏代码只写 `input.isDown('jump')`，不写 `e.code === 'Space'`；这样改键后才有效。
- 键位变化时 `GameConsole` 会调用 `scene.refreshControlHint(engine)`，并在暂停页重新画提示。
- 面板底部「恢复默认」只恢复当前游戏；`Keymap.resetAllGames()` 可清空全部。

---

## 添加一盘新卡带

以「星屑飞行」为例，四步。

### 1. 写 manifest

```js
// src/models/games2d/games/starfall/manifest.js
export const starfallManifest = {
  id: 'starfall',
  no: '07',
  title: '星屑飞行',
  en: 'STARFALL',
  genre: '纵版 · 射击',
  status: 'playable',        // 写 'soon' 就先占位，不能进入
  accent: '#9fb9b0',
  icon: 'plane',             // 决定卡带标签的插画类型，见下方说明
  blurb: '一架用稿纸折出来的飞机，穿过黄昏。',
  tags: ['纵版', '弹幕', '可改键'],
  actions: [
    { id: 'up', label: '上', group: '飞行', defaults: ['KeyW', 'ArrowUp'] },
    { id: 'down', label: '下', group: '飞行', defaults: ['KeyS', 'ArrowDown'] },
    { id: 'left', label: '左', group: '飞行', defaults: ['KeyA', 'ArrowLeft'] },
    { id: 'right', label: '右', group: '飞行', defaults: ['KeyD', 'ArrowRight'] },
    { id: 'fire', label: '射击', group: '战斗', defaults: ['KeyJ'] },
    { id: 'bomb', label: '清屏', group: '战斗', defaults: ['KeyK'] },
  ],
  load: () => import('./index.js'),
};
```

`icon` 现在是卡带标签画的类型，支持：
`kart / plane / contra / tetris / ace / touhou`。新类型在
`console/MenuScene.js` 的 `_drawLabelArt()` 里加一个分支；没匹配到会落到东方弹幕那一支。

### 2. 写场景

```js
// src/models/games2d/games/starfall/StarfallScene.js
import { Scene, ObjectPool } from '../../PaintingGameTo2D.js';
import { clamp } from '../../utils.js';

class Bullet {
  constructor() { this.active = false; this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; }
  init(x, y, vx, vy) { this.x = x; this.y = y; this.vx = vx; this.vy = vy; }
  update(dt) { this.x += this.vx * dt; this.y += this.vy * dt; }
  render(ctx) { ctx.fillRect(this.x - 2, this.y - 6, 4, 12); }
}

export class StarfallScene extends Scene {
  constructor() {
    super();
    this.name = 'starfall';
    this.stage = 1;
    this.score = 0;
    this.raceTime = 0;
    this.controlHint = 'WASD 移动 · J 射击 · K 清屏';
    this.bullets = new ObjectPool(() => new Bullet(), 80);
  }

  async preload(engine) {
    // 图片资源按需加载；没有图片也可以直接用 canvas 画
    // this.bg = await engine.loadImage(bgUrl);
  }

  enter(engine) {
    this.w = engine.designWidth;
    this.h = engine.designHeight;
    this.px = this.w / 2;
    this.py = this.h * 0.75;
    this.raceTime = 0;
  }

  update(dt, engine) {
    this.raceTime += dt;
    const input = engine.input;
    this.px += input.axis('left', 'right') * 320 * dt;
    this.py += input.axis('up', 'down') * 320 * dt;
    this.px = clamp(this.px, 24, this.w - 24);
    this.py = clamp(this.py, 24, this.h - 24);

    if (input.isDown('fire')) this.bullets.spawn(this.px, this.py - 20, 0, -700);
    this.bullets.forEachActive((bullet) => {
      bullet.update(dt);
      if (bullet.y < -20) bullet.active = false;
    });
  }

  render(ctx, engine) {
    ctx.fillStyle = '#0e1720';
    ctx.fillRect(0, 0, this.w, this.h);
    // …背景…
    this.bullets.forEachActive((bullet) => bullet.render(ctx));
    ctx.fillStyle = '#f3d391';
    ctx.beginPath();
    ctx.arc(this.px, this.py, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  refreshControlHint(engine) {
    this.controlHint = engine.input.codesFor('fire').join('/') + ' 射击';
  }
}
```

### 3. 导出 `createScene`

```js
// src/models/games2d/games/starfall/index.js
import { StarfallScene } from './StarfallScene.js';

export function createScene(context) {
  return new StarfallScene(context);
}
```

### 4. 挂到路由表

```js
// src/models/games2d/registry.js
import { starfallManifest } from './games/starfall/manifest.js';

export const GAME_MANIFESTS = [
  kartManifest,
  starfallManifest,
  // …
];
```

完成。卡带架会自动多出第 07 盘卡带，键位面板会自动出现上面声明的动作，
暂停页会在 `Esc` 后出现，结算页可以通过 `game:stage-clear` 触发。
卡带架默认按 3 列排；超过 6 盘时会自动加行并把卡带稍微压矮
（见 `MenuScene._layout()`），所以 07、08、09 不会压到底部的说明上。

---

## 画布与视觉约定

- **逻辑分辨率**：`engine.designWidth / designHeight`。当前挂画屏幕大约是
  `720 × 948`（竖幅）。不要写死 `1280 × 720`；横屏游戏也要自己决定是留黑边还是
  重排 HUD。
- **配色**：奶油 `#f7ecd6`、黄铜 `#d8ab5c`、亮铜 `#f3d391`、深褐 `#2a1a0f`。
  卡带用暖黄塑料、纸标签、深色标题条；画布内加一层细扫描线和暗角。
- **字体**：标题用 `Cormorant Garamond + 宋体`；标签/系统信息用等宽字体。
  Canvas 里直接写字体栈，不要依赖 CSS。
- **卡带架**：`MenuScene` 负责画六盘卡带；选中卡会抬起、描金边、发光，
  未选中的可进入卡带暗一档，未开放卡带盖上「准备中 · SOON」纸带。
- **不要用 DOM 做游戏内 UI**。游戏内 HUD、倒计时、暂停、结算都画在 canvas 里；
  只有键位映射抽屉和左下角的实体按钮在网页 DOM 里。
- **挂画屏幕的材质**：打开游戏厅时挂画临时切成 `MeshBasicMaterial`
  （`toneMapped: false`），所以颜色不会被咖啡馆灯光压暗；关闭时恢复原作材质。

---

## 已有游戏：蛋壳卡丁车

- 视角：竖幅横版，镜头跟着卡丁车向右无限延伸；背景是 `world-sunset.svg`
  切出来的一条竖窗。
- 物理：`W/S` 油门刹车，`A/D` 压车身（地面）/ 翻腾（空中），`Space` 跳跃；
  上坡减速、下坡加速、坡顶会飞起来。
- 关卡：每关 3 个检查点 + 终点；关卡长度和速度随 stage 增长；
  跑完自动进入下一关。翻车会回到最近检查点。
- 道具：咖啡豆加分；玻璃瓶会减速并打断连击。
- 计分：咖啡豆 + 检查点 + 终点 + 空翻奖励；最佳时间存在
  `localStorage['uc.kart.best.v1']`。
- 调试：`scene.kart.x`、`scene.track.finishX`、`scene.state`。

---

## 给未来五款游戏的考虑

| 游戏 | 画幅 | 动作表建议 | 引擎里要注意什么 |
| --- | --- | --- | --- |
| 纸飞机大作战 | 竖版射击，天然适合 720×948 | 上下左右 / 射击 / 炸弹 / 低速 | 子弹用 `ObjectPool`；每帧不要 new；背景可平铺；碰撞用圆/AABB |
| 咖啡馆突击队 | 横版跑射，竖幅偏窄 | 左右 / 抬头 / 趴下 / 开火 / 跳 / 换武器 | 镜头跟随 + 角色留在画面 1/3；地形用 AABB；考虑 2P 时再加第二套动作表 |
| 方糖俄罗斯方块 | 竖版，完美适配 | 左右 / 软降 / 顺时针 / 逆时针 / 硬降 / 暂存 | 用 `pressed` + 自己写 DAS；不需要物理；网格坐标可以取整 |
| 逆转咖啡馆 | 竖版文字/证据界面 | 继续 / 出示 / 追问 / 法庭记录 / 返回 | 文本换行、逐字显示；鼠标暂时只用于卡带选择，想点证据需要给 GameConsole 加 pointer→UV 转发（TODO） |
| 东方咖啡馆 | 竖版弹幕，天然适配 | 上下左右 / 射击 / 符卡 / 低速 | 对象池、子弹上限、命中判定、60fps；不要把每帧的渐变对象留到下一帧 |

共同建议：

- **先写 `manifest.actions`，再写场景**；这样键位面板从第一天就能用。
- **所有绘制用 `engine.designWidth/Height` 做相对布局**，不要假设桌面 16:9。
- **结算**：如果想让 `GameConsole` 自动画结算页，派发 `game:stage-clear`，
  并提供 `startNextStage()` / `restartStage()`。
- **暂停**：引擎会自己停循环；暂停页由宿主画。场景只要保证 `stage / raceTime /
  score / controlHint` 有值即可。
- **性能**：挂画纹理每帧上传；分辨率固定 720 宽，不要在 canvas 里做大面积
  `filter: blur()`、每帧创建大量渐变或 DOM。粒子/子弹请池化。
- **音频 / 触屏 / Gamepad**：目前都没有内置。需要时在游戏目录里自己接 WebAudio，
  或在 `GameConsole` 上增加触屏虚拟按键；不要污染引擎核心。

---

## 调试与验收

```js
const arcade = window.__UC_APP__.arcade;

arcade.getState();
arcade.openKeymap();          // 打开当前游戏的键位抽屉
arcade.closeKeymap();
arcade.startGame('kart');     // 跳过选单直接进游戏
arcade.active.scene.kart.x = arcade.active.scene.track.finishX - 10; // 冲线测试
```

Playwright 里的典型检查：

1. 点击挂画，等 `arcade.isOpen && scene.rig.tween === null`；
2. `Enter` 后等 `arcade.active.scene.state === 'race'`；
3. `ArrowRight` / `ArrowLeft` 换卡带，`Enter` 进入；
4. `Esc` 暂停，检查 `arcade.getState().modal === 'pause'`；
5. 点击 `#arcade-keymap`，点 `[data-key-action="jump"]`，按新键，检查
   `arcade.keymaps.get('kart').toBindings()`；
6. 关闭后检查 `scene.paintingScreen === null`、`scene.focusedPainting === false`；
7. 最后 `npm run build`，确保没有 console error。

仓库里已经有一份可重复跑的验收：

```powershell
npm run dev          # 另一个终端
npm run arcade:check
```

它会把菜单、游戏、暂停、结算、键位抽屉和还原后的截图写到
`.artifacts/arcade-check/`。

---

## 已知限制 / TODO

- 游戏需要键盘；触屏只能点卡带，不能玩（未来可加虚拟按键）。
- 没有音频系统；需要时按游戏接 WebAudio。
- 没有 Gamepad API。
- 没有通用存档，只有键位和卡丁车最佳时间；未来的存档建议放在
  `localStorage['uc.games.save.<id>']`。
- 鼠标在游戏内没有接入坐标系转换（菜单卡带已经可以通过 raycast 点击）；
  逆转裁判这类需要鼠标的证据点击要补一条 pointer → UV → design 坐标的通路。
- 没有 URL 深链；游戏厅是 3D 场景里的模态层，不打断 History。
- 新的卡带标签画需要手动加 `_drawLabelArt` 分支，暂时没有通用模板。
- 挂画屏幕分辨率固定 720 宽；4K 上会放大，但卡带/字体的风格是刻意做旧的。

---

## 致谢

最初那台「把游戏画进挂画」的引擎由 Caster(magician) Li 与 DEEPSEEK 写下。
现在的卡带架、键位映射、暂停/结算、蛋壳卡丁车和这份文档，是在那台引擎上继续长的。
谢谢你把它玩到这里。
