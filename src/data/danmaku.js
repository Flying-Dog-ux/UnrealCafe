/**
 * 弹幕库 · DANMAKU
 *
 * 每敲一次置物柜，镜头中心会飞出一条「弹幕」，砸在某一件瓶罐上。
 * 这里就是弹幕的全部文案（和 `sections.js` 一样，内容与实现分开放）：
 * 想加梗、换诗、改歌词，只动这个文件，不用碰场景代码。
 *
 * `pickDanmaku(material)`：
 *   - 六成概率从 `DANMAKU_COMMON` 里取，四成取材质专属那一组，
 *     让玻璃瓶听起来清亮、陶罐听起来憨厚；
 *   - 传进来的 `history`（最近说过的几句）会被跳过，避免连续弹同一句。
 *
 * 条目也可以写成 `{ text, tag }`，tag 只用于以后做筛选 / 统计；
 * 纯字符串同样合法，两边混用没问题。
 */

/** 通用弹幕：诗、咖啡、深夜、一点点梗。 */
export const DANMAKU_COMMON = [
  // ── 诗（都是公有领域的老句子） ──
  '举杯邀明月，对影成三人',
  '绿蚁新醅酒，红泥小火炉',
  '晚来天欲雪，能饮一杯无',
  '一曲新词酒一杯',
  '明月几时有，把酒问青天',
  '寒夜客来茶当酒',
  '且将新火试新茶',
  '花间一壶酒，独酌无相亲',
  '醉后不知天在水',
  '满船清梦压星河',
  '人间有味是清欢',
  '今宵剩把银釭照',
  // ── 深夜咖啡馆 ──
  '杯底的月亮没喝完',
  '把失眠兑进浓缩里',
  '凌晨两点，咖啡还在加班',
  '灯光比天亮得早',
  '一杯敬半夜还在线的人',
  '今天的糖加三勺',
  '苦是苦了点，但回甘',
  '蒸汽散了，话还没说完',
  '这间店开到你说困为止',
  '有人说咖啡是液体的专注',
  '听见杯壁在共振',
  // ── 梗 ──
  '这杯我先干为敬',
  '老板，续杯！',
  '此处应有掌声',
  '已加入今日歌单',
  '这个音准，可以出片',
  '这瓶是 432Hz 的',
  '被弹幕击中了',
  '瓶子：我没惹你们任何人',
  '请勿投喂咖啡因',
  '震一下，更入味',
  '别晃，洒了',
  '典中典',
  '给我也整一个',
  '锁死这个配方',
  '有点东西，但不多',
  '上班时间禁止演奏',
  '摸鱼新姿势：弹瓶子',
  '我妈问我为什么在网站上敲键盘',
  '程序员的第二件乐器',
  '这声音有点上头',
  '再来一瓶，谢谢',
  '叮——',
  '好听，但是为什么',
  '此处应有一声「叮」',
];

/** 按音色分组的小句子。 */
export const DANMAKU_BY_MATERIAL = {
  glass: [
    '清脆得像周五下班',
    '玻璃心，但很好听',
    '叮的一声，今天结束了',
    '瓶子说：轻一点',
    '空气里的泛音还没散',
  ],
  jar: [
    '里头的豆子跟着跳了一下',
    '罐子晃，豆子笑',
    '玻璃盖，木头声',
    '这一罐要留着过年',
  ],
  ceramic: [
    '闷闷的一声，像个句号',
    '陶瓷的音准很稳',
    '杯子说：再来一次',
    '瓷胎在笑',
    '这一下敲得很温柔',
  ],
  tin: [
    '铁皮的心跳',
    '金属的回声很长',
    '咣——',
    '罐子：我空了，但我很响',
  ],
  copper: [
    '铜壶低音，稳如老狗',
    '这个音低得很有教养',
    '黄铜色的嗡嗡声',
    '水还没开，先响一下',
  ],
  brass: [
    '黄铜的余音绕梁',
    '秤在响，人生在算',
    '一格一格地准',
    '铜的颤音，能听出斤两',
  ],
};

const lineText = (entry) => (typeof entry === 'string' ? entry : entry?.text ?? '');
const lineTag = (entry) => (typeof entry === 'string' ? 'line' : entry?.tag ?? 'line');

/**
 * 挑一句弹幕。
 *
 * @param {string} material  glass / jar / ceramic / tin / copper / brass
 * @param {object} [options]
 * @param {string[]} [options.history]  最近说过的句子（会被跳过）
 * @param {() => number} [options.random] 注入随机源，方便测试
 * @returns {{ text: string, tag: string, source: string }}
 */
export function pickDanmaku(material, { history = [], random = Math.random } = {}) {
  const specific = DANMAKU_BY_MATERIAL[material] ?? [];
  const useSpecific = specific.length > 0 && random() < 0.38;
  const source = useSpecific ? 'material' : 'common';
  const pool = useSpecific ? specific : DANMAKU_COMMON;

  const recent = new Set(history);
  const fresh = pool.filter((entry) => !recent.has(lineText(entry)));
  const bag = fresh.length ? fresh : pool;
  const entry = bag[Math.floor(random() * bag.length)] ?? '';
  return { text: lineText(entry), tag: lineTag(entry), source };
}
