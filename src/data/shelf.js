/**
 * 置物柜音阶 · THE SHELF KEYMAP
 *
 * 二层架子上那排瓶瓶罐罐在这个文件里被认领成一台乐器：一件物体 = 一个琴键。
 * 和 `sections.js` 一样，这里只有数据：物体名、键位、音高、音色、键帽色点都在
 * 这张表里，场景代码只负责按名字找到物体、把它们挂到一个以瓶底为轴的转轴上。
 *
 * 命名契约（与 Blender 导出的节点名一一对应，改模型时要同步改这里）：
 *
 *   BtlBody + BtlShoulder + BtlNeck + BtlCap（.001… 为同族复制）  玻璃瓶
 *   Jar_n + JarBeans_n + JarLid_n                                  豆子罐
 *   ShelfMug_n_body / _rim / _inner / _handle                      搁板瓷杯
 *   Tin_n + TinLid_n                                               陶罐
 *   KettleBody / KettleNeck / KettleLid / KettleHandle             铜壶
 *   ScaleBase / ScalePost / ScaleFace                              黄铜秤
 *
 * 两层架子 = 两排琴键（像双排键手风琴）：
 *   上层 UPPER → Q W E R T Y U
 *   下层 LOWER → A S D F G H J K L ; '
 */

/** 五声音阶（大调五声：宫 商 角 徵 羽），按半音偏移。 */
export const PENTATONIC = [0, 2, 4, 7, 9];

/** MIDI 音高 → 频率（A4 = 69 = 440 Hz）。 */
export function noteHz(note) {
  return 440 * Math.pow(2, (note - 69) / 12);
}

/** 音名，给面板上那一行小字用。 */
export function noteName(note) {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  return `${names[((note % 12) + 12) % 12]}${Math.floor(note / 12) - 1}`;
}

const bottle = (suffix) => ['BtlBody', 'BtlShoulder', 'BtlNeck', 'BtlCap'].map((name) => name + suffix);
const jar = (index) => [`Jar_${index}`, `JarBeans_${index}`, `JarLid_${index}`];
const mug = (index) => [
  `ShelfMug_${index}_body`,
  `ShelfMug_${index}_rim`,
  `ShelfMug_${index}_inner`,
  `ShelfMug_${index}_handle`,
];
const tin = (index) => [`Tin_${index}`, `TinLid_${index}`];

/** 两层琴键的标签。 */
export const SHELF_DECKS = [
  { id: 'upper', title: '上层', latin: 'UPPER DECK', keys: 'Q W E R T Y U', shelf: 1 },
  { id: 'lower', title: '下层', latin: 'LOWER DECK', keys: 'A S D F G H J K L ; \'', shelf: 0 },
];

/**
 * 十八件乐器，按从左到右的视觉顺序排列。
 *
 * material → 音色（见 scene/shelfAudio.js）：glass / jar / ceramic / tin / copper / brass
 * note     → MIDI 音高（下层是低音排，上层高一档）
 * strike   → 敲击力度，影响音量与摇晃幅度（0.55–1）
 */
export const SHELF_ITEMS = [
  /* ── 上层 · UPPER DECK（Shelf_1，台面 y≈2.098） ───────────────────── */
  {
    id: 'U1', deck: 'upper', code: 'KeyQ', key: 'Q',
    name: '薄荷瓶', en: 'MINT BOTTLE', material: 'glass', tint: '#418950', note: 60, strike: 0.92,
    parts: bottle('.004'),
  },
  {
    id: 'U2', deck: 'upper', code: 'KeyW', key: 'W',
    name: '琥珀瓶', en: 'AMBER BOTTLE', material: 'glass', tint: '#d8882f', note: 62, strike: 0.9,
    parts: bottle('.005'),
  },
  {
    id: 'U3', deck: 'upper', code: 'KeyE', key: 'E',
    name: '苔藓瓶', en: 'MOSS BOTTLE', material: 'glass', tint: '#418950', note: 64, strike: 0.9,
    parts: bottle('.006'),
  },
  {
    id: 'U4', deck: 'upper', code: 'KeyR', key: 'R',
    name: '铜壶', en: 'COPPER KETTLE', material: 'copper', tint: '#bf7b48', note: 67, strike: 1,
    parts: ['KettleBody', 'KettleNeck', 'KettleLid', 'KettleHandle'],
  },
  {
    id: 'U5', deck: 'upper', code: 'KeyT', key: 'T',
    name: '焦陶罐', en: 'RUST TIN', material: 'tin', tint: '#a34b33', note: 69, strike: 0.95,
    parts: tin(0),
  },
  {
    id: 'U6', deck: 'upper', code: 'KeyY', key: 'Y',
    name: '赤陶罐', en: 'RED TIN', material: 'tin', tint: '#a34b33', note: 72, strike: 0.95,
    parts: tin(1),
  },
  {
    id: 'U7', deck: 'upper', code: 'KeyU', key: 'U',
    name: '黄铜秤', en: 'BRASS SCALE', material: 'brass', tint: '#d1ab59', note: 76, strike: 0.85,
    parts: ['ScaleBase', 'ScalePost', 'ScaleFace'],
  },

  /* ── 下层 · LOWER DECK（Shelf_0，台面 y≈1.638） ───────────────────── */
  {
    id: 'L1', deck: 'lower', code: 'KeyA', key: 'A',
    name: '蜂蜜瓶', en: 'HONEY BOTTLE', material: 'glass', tint: '#d8882f', note: 48, strike: 0.88,
    parts: bottle(''),
  },
  {
    id: 'L2', deck: 'lower', code: 'KeyS', key: 'S',
    name: '薄荷瓶', en: 'MINT BOTTLE', material: 'glass', tint: '#418950', note: 50, strike: 0.88,
    parts: bottle('.001'),
  },
  {
    id: 'L3', deck: 'lower', code: 'KeyD', key: 'D',
    name: '焦糖瓶', en: 'CARAMEL BOTTLE', material: 'glass', tint: '#d8882f', note: 52, strike: 0.88,
    parts: bottle('.002'),
  },
  {
    id: 'L4', deck: 'lower', code: 'KeyF', key: 'F',
    name: '苔藓瓶', en: 'MOSS BOTTLE', material: 'glass', tint: '#418950', note: 55, strike: 0.88,
    parts: bottle('.003'),
  },
  {
    id: 'L5', deck: 'lower', code: 'KeyG', key: 'G',
    name: '豆罐', en: 'BEAN JAR', material: 'jar', tint: '#dbeaef', note: 57, strike: 0.8,
    parts: jar(0),
  },
  {
    id: 'L6', deck: 'lower', code: 'KeyH', key: 'H',
    name: '豆罐', en: 'BEAN JAR', material: 'jar', tint: '#dbeaef', note: 60, strike: 0.8,
    parts: jar(1),
  },
  {
    id: 'L7', deck: 'lower', code: 'KeyJ', key: 'J',
    name: '白瓷杯', en: 'WHITE MUG', material: 'ceramic', tint: '#f4efe5', note: 62, strike: 0.72,
    parts: mug(0),
  },
  {
    id: 'L8', deck: 'lower', code: 'KeyK', key: 'K',
    name: '青瓷杯', en: 'TEAL MUG', material: 'ceramic', tint: '#336b62', note: 64, strike: 0.72,
    parts: mug(1),
  },
  {
    id: 'L9', deck: 'lower', code: 'KeyL', key: 'L',
    name: '赭瓷杯', en: 'RUST MUG', material: 'ceramic', tint: '#a34b33', note: 67, strike: 0.72,
    parts: mug(2),
  },
  {
    id: 'L10', deck: 'lower', code: 'Semicolon', key: ';',
    name: '白瓷杯', en: 'WHITE MUG', material: 'ceramic', tint: '#f4efe5', note: 69, strike: 0.72,
    parts: mug(3),
  },
  {
    id: 'L11', deck: 'lower', code: 'Quote', key: '\'',
    name: '青瓷杯', en: 'TEAL MUG', material: 'ceramic', tint: '#336b62', note: 72, strike: 0.72,
    parts: mug(4),
  },
];

/** 键位查找表：KeyboardEvent.code → 索引。 */
export const SHELF_KEYMAP = SHELF_ITEMS.reduce((map, item, index) => {
  map[item.code] = index;
  return map;
}, {});
