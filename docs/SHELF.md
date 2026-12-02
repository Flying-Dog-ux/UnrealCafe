# 置物柜 · THE SHELF

> 墙上二层架子的瓶瓶罐罐，是这个主页里唯一一件「乐器」。
> 点一下架子，镜头推到正面、略高的长焦机位，两层架子的十八件器物横在画面里；
> 按下键盘，镜头中心飞出一条弹幕，顺着弹道斜斜地砸过去——砸中哪件，哪件就轻轻
> 摇一下、响一声，命中点炸开一团星芒和一枚写着键位的圆牌。

```
全景 ──点击架子──▶ 演奏模式 ──Esc / 面板「返回全景」──▶ 全景
                      │
                      ├─ 键位表（左下角）：上层 Q W E R T Y U / 下层 A S D F G H J K L ; '
                      └─ 弹幕：镜头中心 ──▶ 随机/指定的一件器物 ──▶ 摇晃 + 音色 + 星芒
```

## 1. 文件分工

| 文件 | 职责 |
| --- | --- |
| `src/data/shelf.js` | **乐器配置表**：物体名、键位、音高、音色、键帽色点、力度。改内容只动这里。 |
| `src/data/danmaku.js` | **弹幕文案表**：通用梗/诗 + 每种材质的小句子，`pickDanmaku()` 负责挑一句不重复的。 |
| `src/scene/shelfInstrument.js` | 主逻辑：认领物体、装转轴、命中盒、机位、键位表 DOM、弹幕飞行、摇晃、命中特效。 |
| `src/scene/shelfAudio.js` | WebAudio 合成器：六种材质 = 六种「分音 + 噪声 + 阻尼包络」配方。 |
| `src/scene/shelf.css` | 键位表、弹幕（去底板、粗描边文字）、键位圆牌、碎片的样式。 |
| `src/scene/cameraRig.js` | 新增 `hold(pose)`（任意机位）与 `kick(strength)`（命中时的镜头余震）。 |
| `src/scene/CafeScene.js` | 接线：命中盒、点击进入、指针悬停、键盘接管、resize、dispose。 |
| `src/main.js` | HUD：`data-mode="shelf"`、底部提示、标题、live-region 播报。 |
| `scripts/shelf-check.mjs` | 验收脚本（见第 6 节）。 |

## 2. 物体名的契约（重要）

`src/data/shelf.js` 里的 `parts` 用的是 **Blender 里的原名**：

```
BtlBody + BtlShoulder + BtlNeck + BtlCap（.001… 为复制体）   玻璃瓶
Jar_n + JarBeans_n + JarLid_n                                豆子罐
ShelfMug_n_body / _rim / _inner / _handle                    搁板瓷杯
Tin_n + TinLid_n                                             陶罐
KettleBody / KettleNeck / KettleLid / KettleHandle           铜壶
ScaleBase / ScalePost / ScaleFace                            黄铜秤
```

但 three.js 的 `GLTFLoader` 会用 `PropertyBinding.sanitizeNodeName()` 把节点名里的
`[ ] . : /` **删掉**（`BtlBody.004` → `BtlBody004`）。所以 `findPart()` 会两种名字都试一遍：

```js
model.getObjectByName(name) ?? model.getObjectByName(name.replace(/[[\].:/]/g, ''))
```

**改模型时**：先在 Blender 里按上表命名，再跑 `npm run assets:blender`；如果新增了一件器物，
在 `SHELF_ITEMS` 里加一条（`parts` 写原名），键位表会自动多一格，不需要动场景代码。

找不到的部件会 `console.warn`（`[uc] shelf prop part missing: …`），不会被静默吞掉。

## 3. 机位

机位不是写死的坐标，而是由「被认领的器物」的包围盒现算：

- 取景宽度 = 器物总宽 + 0.62 m，取景高度 = 器物总高 + 0.78 m；
- 按屏幕比例分四档（`VIEW_BANDS`）：宽屏 37° 长焦、平板 41°、方屏 45°、竖屏 52°；
- 相机永远在取景中心前上方 `sin/cos(pitch) * distance` 处，视线略微向下。

**为什么相机要抬到架子上面一点**：三盏吊灯挂在 z=-2.12、正好在架子（z=-2.64）前面。
相机高度取在「视线到下层器物时从灯罩**下方**穿过、到上层器物时从灯罩**上方**穿过」的那一段，
灯罩就正好落在两层之间的空档里，不会挡住东西。抬得太高会挡住上层，压得太低会挡住下层。

竖屏放不下整排：`maxDistance` 会把镜头卡在房间内，剩下的宽度靠「敲哪件，镜头就平移到哪件」
补齐（`_maybePanTo`），保证被打中的东西一定在画里。

## 4. 弹幕的视觉

- **没有底板**：一条弹幕就是一行字。字用粗描边（`.shelf-bullet__ink` 垫底）+ 奶油色填充，
  所以压在浅色墙、深色木板、黄铜灯罩上都读得出来；
- **朝向 = 弹道**：每帧用投影后的位移算出屏幕飞行角度，让整行字倾在弹道方向上
  （超过 ±90° 会翻面，永远不倒着读）；`--s` 让它边飞边长大；
- **拖影**：字后面三道渐隐的细线（局部坐标系里就是 -X 方向，所以跟着字一起转）；
- **命中**：字闪成金色、放大淡出；命中点出现星芒（3D 加法混合精灵）、光圈、
  一圈放射状碎片，以及一枚写着键位的圆牌；
- **镜头余震**：`cameraRig.kick()` 给相机加 0.012–0.022 m 的衰减抖动，真机上看是「砰」的一下。

`prefers-reduced-motion` 下：摇晃仍然有但更短、弹幕瞬移、没有碎片、没有镜头抖动。

## 5. 声音

全部是 WebAudio 现场合成，**没有任何音频文件**：

- 一次发声 = 若干分音（`ping`）+ 一段噪声瞬态（`hiss`）+（黄铜额外用 `bell` 做 FM），
  外面套一个 `DynamicsCompressor`，再分出 34% 送进一段用噪声生成的短混响；
- 六种材质（`RECIPES`）：`glass` 清亮长余音、`jar` 玻璃 + 豆子哗啦、`ceramic` 短闷、
  `tin` 金属多分音、`copper` 低音厚、`brass` FM 钟声；
- 音高来自配置表的 MIDI 编号（下层 C3–C5、上层 C4–E5 的五声音阶），
  所以从左到右敲过去是一条上行的旋律；
- 声像跟着器物在画面里的横向位置走（`_panFor`）；
- 同时发声上限 16，按住不放不会连发（键盘 auto-repeat 被忽略）；
- 面板右下角的 `♪ 声音 开/关` 会记住在 `localStorage['uc-shelf-muted']`。

**离线验证音色**：`createShelfAudio({ context: offlineAudioContext })` 允许塞一个
`OfflineAudioContext` 进去，脚本里渲染出来量 RMS / 过零率，确认六种音色都不是静音、
而且亮度确实不同（`scripts/shelf-check.mjs` 的「音色」一节）。

## 6. 摇晃（不穿模）

每件器物被 `Object3D.attach()` 挂到一个以**瓶底中心**为原点的小转轴上，命中时：

```js
振幅 = clamp(0.016 / 器物高度, 0.018, 0.045)   // 约 1°–2.6°，越高越收敛
角度 = 振幅 · e^(-3.1k) · sin(2π · 2.35k)        // k = 0..1，0.82 s 内衰减完
轴   = UP × (器物中心 - 相机)                     // 顶端朝“被推的方向”倒
```

倾斜时转轴会抬高 `sin(角度) × 底座半对角线`，保证底边**不会切进木板**——
这条是写死在 `_updateWobble()` 里的，不是调出来的感觉。

## 7. 验收

```powershell
npm run dev                       # 另开一个终端
node scripts/shelf-check.mjs      # 或 $env:BASE_URL='http://127.0.0.1:5174'
```

覆盖：悬停提示 / 点击进入 / 十八件器物与十八个键 / 桌面取景 / 按键出弹幕 /
命中摇晃角度与抬升 / 键位圆牌 / 音频上下文 / 按住不连发 / 数字键不误触 / Esc 退出 /
六种音色非静音且亮度不同 / 竖屏不出画与镜头跟随。

## 8. 调参速查

| 想改什么 | 改哪里 |
| --- | --- |
| 某一件器物的音高 / 键位 / 名字 | `src/data/shelf.js` 的 `SHELF_ITEMS` |
| 弹幕文案 | `src/data/danmaku.js` |
| 弹幕「打偏」的概率 | `shelfInstrument.js` `_strike()` 里的 `Math.random() < 0.16` |
| 飞行时长 / 起始位置 | `_spawnBullet()` 的 `0.42` 与 `duration` |
| 摇晃幅度 | `_hit()` 的 `clamp(0.016 / …)` |
| 命中特效大小 | `_updateImpact()` 的 `0.7` / `0.34` |
| 机位松紧 | `_computePose()` 的 `+ 0.62` / `+ 0.78`，以及 `VIEW_BANDS` |
| 音色 | `shelfAudio.js` 的 `RECIPES` |

## 9. 已知取舍

- 吊灯在架子前面，**个别器物会被灯罩切掉一角**（尤其是下层最左边几只的瓶盖）。
  这是场景本身的构图，官方参考图里也一样；命中闪光故意不做深度测试，所以即使
  被打中的东西在灯罩后面，那一下也看得见。
- 竖屏只能同屏看到 12 件左右，其余靠「敲哪件镜头跟到哪件」。
- 弹幕是 DOM，所以在 WebGL 画面上永远是最后绘制的——它不会被 3D 物体遮挡，
  这是「弹幕」这种媒介本来的读法。
