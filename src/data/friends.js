/**
 * ============================================================
 *  咖啡馆手记 · 友邻录
 *
 *  目前只保留「阿栗」一位演示朋友。其他朋友的地址还没交上来，
 *  所以任何未收录的 `/notebook/<id>` 都会落到撕纸 404，而不是
 *  打开一页拼凑出来的假博客。
 *
 *  新增一位朋友：复制一个对象，改 id / name / profile 即可。
 *  - url 留空 → 友邻录走进内部旧主页，页面显示「现在的网址还没交上来」
 *  - url 填上 → 列表行右侧出现 ↗，直接在新窗口打开朋友现在的站，
 *    内部旧主页仍然保留在 /notebook/<id>
 *  - 未知 id 与 `/notebook/<id>/<子路径>` 都进 404
 * ============================================================
 */

export const NOTEBOOK_META = {
  eyebrow: 'UNREAL CAFE · ADDRESS BOOK',
  title: '友邻录',
  latin: 'THE ADDRESS BOOK',
  intro:
    '三号桌上一直摊着这本本子。谁在城里开了新店、谁把主页重新做了一遍、谁的域名又忘了续费，都写在这里。',
  hint: '名字下面有地址。带 ↗ 的，已经可以直接去了；没有的，是在等朋友把网址发过来。',
  lastUpdated: '2026.11.30',
  visits: 8842,
  handover: '想把地址写进这一页？把网址留在吧台，或者直接找那个总坐在窗边的人。',
  webring: {
    name: 'CAFÉ WEBRING',
    label: '咖啡馆互链',
    note: '上一站 / 随机 / 下一站，都是朋友。',
  },
};

export const FRIENDS = [
  {
    id: 'ali',
    name: '阿栗',
    latin: 'ALI',
    siteTitle: '纸箱设计室',
    siteLatin: 'CARDBOARD BOX',
    handle: 'ali',
    url: '',
    blurb: '把旧杂志剪碎，再贴回生活里。',
    tags: ['平面设计', '旧杂志', '拼贴'],
    accent: '#2f6f5e',
    accentSoft: '#d9e8df',
    theme: 'grid',
    mark: '栗',
    est: '2003',
    archived: '2004.06.18',
    marquee: '★ 欢迎光临纸箱设计室 ★ 本站正在缓慢施工中 ★ 请用 800×600 浏览 ★',
    nowTitle: '最近在做',
    now: '给一家旧书店做招牌，字体从一本 1978 年的样本册里拆出来。',
    profile: {
      headline: '把东西剪下来，再贴回去。',
      about: [
        '我是阿栗，视觉传达二年级。白天在教室画版式，晚上在出租屋剪杂志。',
        '这台电脑是表哥淘汰下来的，Photoshop 5.5 启动要十四秒，够我泡一杯茶。',
        '喜欢的东西都很便宜：糖纸、车票、别人不要的旧杂志。贵的东西我看看就好。',
      ],
      updates: [
        { date: '2004.06.18', text: '换了新背景。绿色的，像学校后墙的爬山虎。' },
        { date: '2004.05.02', text: '扫描了十三张车票，贴在「纸片」那一页。' },
        { date: '2004.03.11', text: '主页开张。计数器是从别的站偷来的。' },
      ],
      loves: ['《idea》过刊', '透明胶带', '下北泽的二手店', '把 A4 纸裁成奇怪的比例'],
      guestbook: [
        { name: '豆子', date: '2004.06.20', text: '背景太绿了，眼睛疼。但是好看。' },
        { name: '十七', date: '2004.06.19', text: '路过。你的车票比我的小说好看。' },
      ],
    },
  },
];

export function findFriend(id) {
  return FRIENDS.find((friend) => friend.id === id) ?? null;
}
