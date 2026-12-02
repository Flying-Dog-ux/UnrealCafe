/**
 * 蛋壳卡丁车 · 入口
 *
 * 宿主（GameConsole）只在玩家选中时加载这个模块，所以游戏代码不会进首屏。
 * 约定：导出 createScene(context) → Scene，Scene 可提供 preload(engine)。
 */

import { KartScene } from './KartScene.js';

export function createScene(context = {}) {
  return new KartScene(context);
}

export { KartScene };
