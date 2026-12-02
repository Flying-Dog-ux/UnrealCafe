/**
 * Shared fallback menu (instant first paint, offline safe).
 * Mirrors server/content.mjs. The live app hydrates from /api/sections.
 */

export const SITE_FALLBACK = {
  name: 'UNREAL CAFE',
  nameZh: '虚幻咖啡馆',
  tagline: '咖啡与未完成之事',
  year: 2026,
  roomCount: 4,
};

export const SECTIONS_FALLBACK = [
  {
    id: 'ideas',
    slug: 'ideas',
    no: '01',
    title: '想法提案',
    latin: 'IDEAS',
    kicker: 'IDEA COUNTER',
    tagline: '把没说出口的灵感，先放进杯子里。',
    description: '一个收集社员奇思妙想的提案柜台。还没开工，但杯子已经热好了。',
    accent: '#d9a961',
    pageTheme: 'note',
  },
  {
    id: 'sorting',
    slug: 'sorting',
    no: '02',
    title: '分拣池',
    latin: 'SORTING POOL',
    kicker: 'SORTING POOL',
    tagline: '让好点子沉底，让坏点子先冒泡。',
    description: '对提案进行归类、拆解与筛选的水池。目前仍在布线，请勿伸手。',
    accent: '#6f9d8d',
    pageTheme: 'pool',
  },
  {
    id: 'wish',
    slug: 'wish',
    no: '03',
    title: '许愿祭坛',
    latin: 'WISHING ALTAR',
    kicker: 'WISHING ALTAR',
    tagline: '对着咖啡蒸汽许愿，据说会灵验一点点。',
    description: '社团的愿望将被供在这里，等待某一天被实现。祭坛还在点蜡烛。',
    accent: '#c9765b',
    pageTheme: 'altar',
  },
  {
    id: 'collection',
    slug: 'collection',
    no: '04',
    title: '收藏馆',
    latin: 'COLLECTION',
    kicker: 'COLLECTION',
    tagline: '收好每一次做过的梦，和每一只空杯。',
    description: '过往作品与记忆的陈列室。展柜已就位，藏品正在打包。',
    accent: '#b6a17c',
    pageTheme: 'museum',
  },
];

export const SECTIONS_FALLBACK_PAINTING = {
    id: 'painting',
    slug: 'painting',
    no: '01',
    title: '画廊',
    latin: 'GALLERY',
    kicker:'GALLERY',
    tagline:'随雨做一场约定，与风做一次旅行。',
    description:'亲爱的，这里记录着我们的点点滴滴；这里是一块无风之地。',
    accent: '#a8845a',
    pageTheme:'muse',
  };

export const CUP_META = SECTIONS_FALLBACK.map((section, i) => ({
  ...section,
  cupIndex: i,
  cupName: `BarCup_${i}`,
  cupLabel: `0${i + 1}`,
}));

export function findSection(slug) {
  return SECTIONS_FALLBACK.find((s) => s.slug === slug) ?? null;
}
