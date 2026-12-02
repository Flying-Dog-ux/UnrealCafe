/**
 * 无风之地 · 游戏路由表
 *
 * 添加一款新游戏只需要两步：
 *   1. 在 src/models/games2d/games/<id>/ 下写游戏（导出 createScene）；
 *   2. 在下面 GAME_MANIFESTS 里加一条 manifest，把 load 指向那个模块。
 *
 * 未开放的游戏也可以先把 manifest 写好（status: 'soon'），菜单会显示
 * 「准备中」，键位面板也能提前看到它需要的动作；等游戏写完把 status 改成
 * 'playable'、补上 load 即可。不要给还没写的模块写 load：
 * 打包器会认真地去解析那个路径。
 */

import { kartManifest } from './games/kart/manifest.js';

export const GAME_MANIFESTS = [
  kartManifest,

  {
    id: 'plane',
    no: '02',
    title: '纸飞机大作战',
    en: 'PAPER SKY',
    genre: '纵版 · 射击',
    status: 'soon',
    accent: '#9fb9b0',
    icon: 'plane',
    blurb: '用一页没写完的稿纸折一架飞机。它穿过黄昏，也穿过不该出现在这里的弹幕。',
    tags: ['纵版弹幕', '蓄力', '计划中'],
    actions: [
      { id: 'up', label: '上', group: '飞行', defaults: ['KeyW', 'ArrowUp'] },
      { id: 'down', label: '下', group: '飞行', defaults: ['KeyS', 'ArrowDown'] },
      { id: 'left', label: '左', group: '飞行', defaults: ['KeyA', 'ArrowLeft'] },
      { id: 'right', label: '右', group: '飞行', defaults: ['KeyD', 'ArrowRight'] },
      { id: 'fire', label: '射击', group: '战斗', defaults: ['KeyJ'] },
      { id: 'bomb', label: '清屏 / 炸弹', group: '战斗', defaults: ['KeyK'] },
      { id: 'focus', label: '低速 / 精确移动', group: '战斗', defaults: ['ShiftLeft'] },
    ],
  },

  {
    id: 'contra',
    no: '03',
    title: '咖啡馆突击队',
    en: 'CAFE COMMANDO',
    genre: '横版 · 跑射',
    status: 'soon',
    accent: '#c47a56',
    icon: 'contra',
    blurb: '吧台后面的第三扇门通向哪里？带上咖啡豆与一把水枪，跑过整间打烊的咖啡馆。',
    tags: ['横版跑射', '双人待定', '计划中'],
    actions: [
      { id: 'left', label: '左', group: '移动', defaults: ['KeyA', 'ArrowLeft'] },
      { id: 'right', label: '右', group: '移动', defaults: ['KeyD', 'ArrowRight'] },
      { id: 'up', label: '抬头 / 上', group: '移动', defaults: ['KeyW', 'ArrowUp'] },
      { id: 'down', label: '趴下 / 下', group: '移动', defaults: ['KeyS', 'ArrowDown'] },
      { id: 'fire', label: '开火', group: '战斗', defaults: ['KeyJ'] },
      { id: 'jump', label: '跳跃', group: '战斗', defaults: ['KeyK'] },
      { id: 'switch', label: '换武器', group: '战斗', defaults: ['KeyL'] },
    ],
  },

  {
    id: 'tetris',
    no: '04',
    title: '方糖俄罗斯方块',
    en: 'SUGAR TETRIS',
    genre: '落块 · 解谜',
    status: 'soon',
    accent: '#d5c9a8',
    icon: 'tetris',
    blurb: '把一块块方糖叠进杯口。叠满了就化成咖啡，杯沿会记得你消掉过多少行。',
    tags: ['经典落块', '暂存', '计划中'],
    actions: [
      { id: 'left', label: '左移', group: '方块', defaults: ['KeyA', 'ArrowLeft'] },
      { id: 'right', label: '右移', group: '方块', defaults: ['KeyD', 'ArrowRight'] },
      { id: 'softDrop', label: '软降', group: '方块', defaults: ['KeyS', 'ArrowDown'] },
      { id: 'rotateCW', label: '顺时针旋转', group: '方块', defaults: ['KeyW', 'ArrowUp'] },
      { id: 'rotateCCW', label: '逆时针旋转', group: '方块', defaults: ['KeyQ'] },
      { id: 'hardDrop', label: '硬降', group: '方块', defaults: ['Space'] },
      { id: 'hold', label: '暂存', group: '方块', defaults: ['KeyC', 'ShiftLeft'] },
    ],
  },

  {
    id: 'ace',
    no: '05',
    title: '逆转咖啡馆',
    en: 'TURNAROUND CAFÉ',
    genre: '法庭 · 辩论',
    status: 'soon',
    accent: '#b46b5e',
    icon: 'ace',
    blurb: '“异议！”——谁说一杯咖啡不能在打烊前翻案？翻证据、拍桌子、把矛盾摆到台面上。',
    tags: ['文字冒险', '证据链', '计划中'],
    actions: [
      { id: 'advance', label: '继续 / 确认', group: '法庭', defaults: ['Space', 'Enter'] },
      { id: 'present', label: '出示证据', group: '法庭', defaults: ['KeyZ'] },
      { id: 'press', label: '追问', group: '法庭', defaults: ['KeyX'] },
      { id: 'record', label: '法庭记录', group: '法庭', defaults: ['KeyC'] },
      { id: 'back', label: '返回', group: '法庭', defaults: ['Backspace'] },
    ],
  },

  {
    id: 'touhou',
    no: '06',
    title: '东方咖啡馆',
    en: 'WINDLESS DANMAKU',
    genre: '弹幕 · 射击',
    status: 'soon',
    accent: '#c9a7c4',
    icon: 'touhou',
    blurb: '无风之地也会有弹幕。把茶杯当作符卡，在黄昏的弹幕缝里找到一条只属于你的路。',
    tags: ['弹幕', '符卡', '计划中'],
    actions: [
      { id: 'up', label: '上', group: '移动', defaults: ['KeyW', 'ArrowUp'] },
      { id: 'down', label: '下', group: '移动', defaults: ['KeyS', 'ArrowDown'] },
      { id: 'left', label: '左', group: '移动', defaults: ['KeyA', 'ArrowLeft'] },
      { id: 'right', label: '右', group: '移动', defaults: ['KeyD', 'ArrowRight'] },
      { id: 'shoot', label: '射击', group: '战斗', defaults: ['KeyZ'] },
      { id: 'bomb', label: '符卡 / 炸弹', group: '战斗', defaults: ['KeyX'] },
      { id: 'focus', label: '低速 / 精确', group: '战斗', defaults: ['ShiftLeft'] },
    ],
  },
];

/**
 * 小型路由：按 id 找到 manifest，按需 import 游戏模块。
 * 不是 URL 路由——挂画游戏是 3D 场景里的一个模态层，不打断 History；
 * 这样可以随时退回咖啡馆，也不会让 `/painting` 成为一个半死的深链。
 */
export class GameRouter {
  constructor(manifests = GAME_MANIFESTS) {
    this.games = [...manifests];
    this._cache = new Map();
    this.currentId = null;
  }

  list() {
    return this.games;
  }

  playable() {
    return this.games.filter((game) => game.status === 'playable' && typeof game.load === 'function');
  }

  get(id) {
    return this.games.find((game) => game.id === id) ?? null;
  }

  firstPlayable() {
    return this.playable()[0] ?? null;
  }

  register(manifest) {
    if (!manifest?.id) throw new Error('[uc-games] a game needs an id');
    const index = this.games.findIndex((game) => game.id === manifest.id);
    if (index >= 0) this.games[index] = manifest;
    else this.games.push(manifest);
    this._cache.delete(manifest.id);
    return manifest;
  }

  async load(id) {
    const game = this.get(id);
    if (!game) throw new Error(`[uc-games] unknown game: ${id}`);
    if (game.status !== 'playable' || typeof game.load !== 'function') {
      throw new Error(`[uc-games] ${id} is not playable yet`);
    }
    if (!this._cache.has(id)) {
      const promise = game.load().then((module) => {
        if (typeof module.createScene !== 'function') {
          throw new Error(`[uc-games] ${id} does not export createScene`);
        }
        return module;
      });
      this._cache.set(id, promise);
    }
    this.currentId = id;
    return this._cache.get(id);
  }
}

export const gameRouter = new GameRouter();
