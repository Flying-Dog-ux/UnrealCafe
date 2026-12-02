/**
 * Two extra doors in the café, opened by the notebook and the coffee cup on
 * the third table. They are not rooms in the GLB (the four cups still own
 * `sections`), so they get their own tiny route table here.
 */

export const NOTE_SECTIONS = {
  notebook: {
    id: 'notebook',
    slug: 'notebook',
    no: '05',
    title: '笔记本',
    latin: 'NOTEBOOK',
    kicker: 'ADDRESS BOOK',
    tagline: '朋友们的地址，和一杯放凉了的咖啡。',
    description: '三号桌上摊着的本子。谁开了新店，谁把主页重做了一遍，都写在这里。',
    accent: '#b4634b',
    pageTheme: 'notebook',
  },
  coffee: {
    id: 'coffee',
    slug: 'coffee',
    no: '06',
    title: '咖啡终端',
    latin: 'COFFEE',
    kicker: 'JOURNAL',
    tagline: '一杯接一杯的日志，存在一台不肯关机的旧机器里。',
    description: '桌角那杯还温着的咖啡。喝之前，它先把你带到一台 Linux 和 Emacs 里。',
    accent: '#c99a55',
    pageTheme: 'terminal',
  },
};

export const NOTE_ROUTE_SLUGS = Object.keys(NOTE_SECTIONS);

export function findNoteSection(slug) {
  return NOTE_SECTIONS[slug] ?? null;
}
