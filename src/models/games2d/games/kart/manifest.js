/**
 * 蛋壳卡丁车 · manifest
 *
 * 这个文件只放「菜单 / 键位面板」需要立刻知道的东西：标题、题材、动作表。
 * 真正的游戏代码在 index.js → KartScene.js 里，只有玩家选中时才加载。
 */

export const kartManifest = {
  id: 'kart',
  no: '01',
  title: '蛋壳卡丁车',
  en: 'EGG KART',
  genre: '横版 · 闯关',
  status: 'playable',
  accent: '#e0b266',
  icon: 'kart',
  blurb:
    '一只把自己塞进蛋壳里的小鸡，沿着无风之地的沙丘一路向前。三个检查点，一段逆风的黄昏；按 W 出发，按空格起跳。',
  tags: ['3 个检查点', '无限延伸', '可改键'],
  actions: [
    { id: 'throttle', label: '油门 / 前进', group: '驾驶', defaults: ['KeyW', 'ArrowUp'] },
    { id: 'brake', label: '刹车 / 后退', group: '驾驶', defaults: ['KeyS', 'ArrowDown'] },
    { id: 'leanBack', label: '压车尾 / 后仰', group: '驾驶', defaults: ['KeyA', 'ArrowLeft'] },
    { id: 'leanForward', label: '压车头 / 前倾', group: '驾驶', defaults: ['KeyD', 'ArrowRight'] },
    { id: 'jump', label: '跳跃', group: '动作', defaults: ['Space'] },
    { id: 'restart', label: '重开本关', group: '系统', defaults: ['KeyR'], hintHidden: true },
  ],
  load: () => import('./index.js'),
};
