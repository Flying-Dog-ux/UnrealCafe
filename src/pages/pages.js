/**
 * ============================================================
 *  UNREAL CAFE — FOUR UNFINISHED ROOMS
 *  Owner: pages-smith
 *
 *  Contract (docs/CONTRACTS.md § Contract B):
 *    export const PAGE_SLUGS = ['ideas', 'sorting', 'wish', 'collection']
 *    export function mountSectionPage(slug, root, context): { destroy(): void }
 *
 *    context = {
 *      section, sections, backToCafe, navigate, reducedMotion
 *    }
 *
 *  Four genuinely separate art directions — a letterpress proposal
 *  counter, an industrial sorting pool, a candlelit wishing altar and
 *  a bone-quiet museum vitrine. Everything is inline SVG / CSS /
 *  Canvas2D: no images, no webfonts, no network.
 * ============================================================
 */

import './pages.css';
import {
  cupMarkSVG,
  poolWavesSVG,
  gaugeSVG,
  conveyorSVG,
  candelabraSVG,
  vitrineSVG,
  mountBubbles,
  mountEmbers,
  mountDust,
} from './illustrations.js';
import { mountNotebookPage } from './notebook.js';
import { mountCoffeePage } from './coffee.js';

export const PAGE_SLUGS = ['ideas', 'sorting', 'wish', 'collection'];
export const NOTE_PAGE_SLUGS = ['notebook', 'coffee'];

/* ══════════════════════════════════════════════════════════════
   Local mirror of src/data/sections.js — only used when the API /
   router has not supplied section data (offline or first paint).
   ══════════════════════════════════════════════════════════════ */

const ROOMS = {
  ideas: {
    no: '01',
    title: '想法提案',
    latin: 'IDEAS',
    kicker: 'IDEA COUNTER',
    tagline: '把没说出口的灵感，先放进杯子里。',
    description: '一个收集社员奇思妙想的提案柜台。还没开工，但杯子已经热好了。',
    accent: '#d9a961',
    pageTheme: 'note',
  },
  sorting: {
    no: '02',
    title: '分拣池',
    latin: 'SORTING POOL',
    kicker: 'SORTING POOL',
    tagline: '让好点子沉底，让坏点子先冒泡。',
    description: '对提案进行归类、拆解与筛选的水池。目前仍在布线，请勿伸手。',
    accent: '#6f9d8d',
    pageTheme: 'pool',
  },
  wish: {
    no: '03',
    title: '许愿祭坛',
    latin: 'WISHING ALTAR',
    kicker: 'WISHING ALTAR',
    tagline: '对着咖啡蒸汽许愿，据说会灵验一点点。',
    description: '社团的愿望将被供在这里，等待某一天被实现。祭坛还在点蜡烛。',
    accent: '#c9765b',
    pageTheme: 'altar',
  },
  collection: {
    no: '04',
    title: '收藏馆',
    latin: 'COLLECTION',
    kicker: 'COLLECTION',
    tagline: '收好每一次做过的梦，和每一只空杯。',
    description: '过往作品与记忆的陈列室。展柜已就位，藏品正在打包。',
    accent: '#b6a17c',
    pageTheme: 'museum',
  },
};

/* ══════════════════════════════════════════════════════════════
   Small helpers
   ══════════════════════════════════════════════════════════════ */

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ESCAPES[ch]);

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

function normalizeSection(slug, raw) {
  const key = typeof slug === 'string' ? slug : '';
  const fallback = ROOMS[key] || {
    no: '00',
    title: key || '未命名房间',
    latin: String(key || 'ROOM').toUpperCase(),
    kicker: 'ROOM',
    tagline: '',
    description: '',
    accent: '#c99a55',
    pageTheme: 'room',
  };
  const src = raw && typeof raw === 'object' ? raw : {};
  const text = (field, dflt) => {
    const value = src[field];
    return typeof value === 'string' && value.trim() ? value.trim() : dflt;
  };
  return {
    slug: key,
    id: text('id', key),
    no: text('no', fallback.no),
    title: text('title', fallback.title),
    latin: text('latin', fallback.latin),
    kicker: text('kicker', fallback.kicker),
    tagline: text('tagline', fallback.tagline),
    description: text('description', fallback.description),
    accent: HEX.test(src.accent || '') ? src.accent : fallback.accent,
    pageTheme: text('pageTheme', fallback.pageTheme),
  };
}

function prefersReducedMotion(context) {
  if (context && context.reducedMotion === true) return true;
  try {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch {
    return false;
  }
}

function roomLinks(context, currentSlug) {
  const found = new Map();
  const consider = (raw) => {
    if (!raw || typeof raw !== 'object') return;
    const slug = typeof raw.slug === 'string' ? raw.slug : '';
    if (!PAGE_SLUGS.includes(slug) || slug === currentSlug || found.has(slug)) return;
    found.set(slug, normalizeSection(slug, raw));
  };
  if (Array.isArray(context.sections)) context.sections.forEach(consider);
  for (const slug of PAGE_SLUGS) consider({ ...ROOMS[slug], slug });
  return [...found.values()].slice(0, 3);
}

/** Tiny cleanup ledger: track every listener / timer / RAF we create. */
function createDisposer() {
  const cleanups = new Set();
  let disposed = false;
  return {
    add(fn) {
      if (typeof fn === 'function') cleanups.add(fn);
    },
    listen(target, type, handler, options) {
      if (!target || typeof target.addEventListener !== 'function') return;
      target.addEventListener(type, handler, options);
      this.add(() => target.removeEventListener(type, handler, options));
    },
    timeout(fn, ms) {
      const id = setTimeout(() => {
        cleanups.delete(cancel);
        fn();
      }, ms);
      const cancel = () => clearTimeout(id);
      this.add(cancel);
      return id;
    },
    raf(fn) {
      const id = requestAnimationFrame((t) => {
        cleanups.delete(cancel);
        fn(t);
      });
      const cancel = () => cancelAnimationFrame(id);
      this.add(cancel);
      return id;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const fn of cleanups) {
        try {
          fn();
        } catch {
          /* keep disposing the rest */
        }
      }
      cleanups.clear();
    },
  };
}

function backControl(variant) {
  return `<a class="pg-back pg-back--${variant}" href="/" data-back aria-label="返回咖啡馆 BACK TO CAFÉ">
    <span class="pg-back__arrow" aria-hidden="true">←</span>
    <span class="pg-back__text">
      <span class="pg-back__zh">返回咖啡馆</span>
      <span class="pg-back__en">BACK TO CAFÉ</span>
    </span>
  </a>`;
}

function wireNavigation(el, context, slug, disposer) {
  const go = (event, action) => {
    if (event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    action();
  };
  el.querySelectorAll('[data-back]').forEach((node) => {
    disposer.listen(node, 'click', (event) => {
      go(event, () => {
        if (typeof context.backToCafe === 'function') context.backToCafe();
        else window.location.assign('/');
      });
    });
  });
  el.querySelectorAll('[data-room]').forEach((node) => {
    const target = node.getAttribute('data-room');
    if (!target || target === slug) return;
    disposer.listen(node, 'click', (event) => {
      go(event, () => {
        if (typeof context.navigate === 'function') context.navigate(target);
        else window.location.assign(`/${target}`);
      });
    });
  });
}

/* ══════════════════════════════════════════════════════════════
   01 · IDEAS — letterpress proposal counter
   ══════════════════════════════════════════════════════════════ */

function buildIdeas({ el, section, others }) {
  const s = section;
  el.innerHTML = `
    <div class="pg-ideas__scroll">
      <div class="pg-ideas__bg" aria-hidden="true">
        <span class="pg-ideas__fiber"></span>
        <span class="pg-ideas__vignette"></span>
        <span class="pg-ideas__reg pg-ideas__reg--tl"></span>
        <span class="pg-ideas__reg pg-ideas__reg--tr"></span>
        <span class="pg-ideas__reg pg-ideas__reg--bl"></span>
        <span class="pg-ideas__reg pg-ideas__reg--br"></span>
        <span class="pg-ideas__ruler"></span>
      </div>

      <header class="pg-ideas__head pg-enter" style="--d:30ms">
        <div class="pg-ideas__brand">
          <span class="pg-ideas__cupmark-wrap">${cupMarkSVG()}</span>
          <span class="pg-ideas__brand-text">
            <span class="pg-ideas__brand-en">UNREAL CAFE</span>
            <span class="pg-ideas__brand-zh">虚幻咖啡馆 · 未完成档案</span>
          </span>
        </div>
        <p class="pg-ideas__folio">
          <span>FILE ${esc(s.no)} / 04</span>
          <span class="pg-ideas__folio-dot" aria-hidden="true"></span>
          <span>${esc(s.kicker)}</span>
        </p>
      </header>

      <main class="pg-ideas__stage">
        <div class="pg-ideas__title-block pg-enter" style="--d:80ms">
          <p class="pg-ideas__eyebrow">PROPOSAL COUNTER / DEPT. ${esc(s.no)}</p>
          <h1 class="pg-ideas__title" id="pg-ideas-title">${esc(s.title)}</h1>
          <p class="pg-ideas__latin"><span>${esc(s.latin)}</span><i class="pg-ideas__latin-rule" aria-hidden="true"></i></p>
          <p class="pg-ideas__tagline">${esc(s.tagline)}</p>
          <div class="pg-ideas__note">
            <p class="pg-ideas__note-label">施工说明 / SITE NOTE</p>
            <p class="pg-ideas__note-body">${esc(s.description)}</p>
            <p class="pg-ideas__note-extra">我们正在给第一张提案纸<br />找一个不会被打翻的位置。</p>
          </div>
        </div>

        <figure class="pg-ideas__sheet pg-enter" style="--d:150ms">
          <span class="pg-ideas__sheet-under" aria-hidden="true"></span>
          <div class="pg-ideas__sheet-top">
            <span>提案表格 / FORM A—01</span>
            <span>第 1 页 · 共 0 页</span>
          </div>
          <div class="pg-ideas__sheet-main">
            <div class="pg-ideas__404" aria-hidden="true">404</div>
            <p class="pg-ideas__404-caption">
              <span class="sr-only">404 · </span>
              <span>PAGE NOT FILED</span>
              <i aria-hidden="true"></i>
              <span>提案尚未归档</span>
            </p>
            <span class="pg-ideas__stamp" aria-hidden="true">
              <span class="pg-ideas__stamp-zh">未完工</span>
              <span class="pg-ideas__stamp-en">ROOM NOT READY</span>
            </span>
            <div class="pg-ideas__ledger">
              <div class="pg-ideas__ledger-head">
                <span>提案柜台工程进度 / PROGRESS</span>
                <b>34%</b>
              </div>
              <div class="pg-ideas__bar" role="img" aria-label="提案柜台工程进度 34%"><i></i></div>
              <dl class="pg-ideas__facts">
                <div><dt>ETA</dt><dd>下周第一杯手冲之后（不承诺）</dd></div>
                <div><dt>DUST SHEET</dt><dd>防尘布 · 已覆盖 3 张未装订表格</dd></div>
              </dl>
            </div>
          </div>
          <div class="pg-ideas__sheet-foot">
            <span>归档编号 404—${esc(s.no)}</span>
            <span>REV. 0 · 待社长签字</span>
          </div>
          <span class="pg-ideas__pin pg-ideas__pin--l" aria-hidden="true"></span>
          <span class="pg-ideas__pin pg-ideas__pin--r" aria-hidden="true"></span>
        </figure>

        <aside class="pg-ideas__stickies" aria-hidden="true">
          <div class="pg-ideas__sticky pg-ideas__sticky--a">
            <span class="pg-ideas__sticky-pin"></span>
            <p>把 404<br />折成一扇门。</p>
            <span class="pg-ideas__sticky-meta">提案 No.004</span>
          </div>
          <div class="pg-ideas__sticky pg-ideas__sticky--b">
            <span class="pg-ideas__sticky-pin"></span>
            <p>杯子先热好，<br />页面慢慢来。</p>
            <span class="pg-ideas__sticky-meta">便签 / 请勿撕</span>
          </div>
          <div class="pg-ideas__sticky pg-ideas__sticky--c">
            <p>周一<br />再问。</p>
          </div>
        </aside>
      </main>

      <footer class="pg-ideas__foot pg-enter" style="--d:230ms">
        ${backControl('ideas')}
        <nav class="pg-ideas__rooms" aria-label="其他房间">
          <span class="pg-ideas__rooms-label">其余房间 / OTHER ROOMS</span>
          <ul>
            ${others
              .map(
                (o) => `<li>
                  <a class="pg-ideas__room" href="/${esc(o.slug)}" data-room="${esc(o.slug)}">
                    <span class="pg-ideas__room-no">${esc(o.no)}</span>
                    <span class="pg-ideas__room-title">${esc(o.title)}</span>
                    <span class="pg-ideas__room-latin">${esc(o.latin)}</span>
                  </a>
                </li>`,
              )
              .join('')}
          </ul>
        </nav>
      </footer>
    </div>`;
  return {};
}

/* ══════════════════════════════════════════════════════════════
   02 · SORTING — industrial sorting pool
   ══════════════════════════════════════════════════════════════ */

function buildSorting({ el, section, others, reduced, disposer }) {
  const s = section;
  el.innerHTML = `
    <div class="pg-sorting__scroll">
      <div class="pg-sorting__bg" aria-hidden="true">
        <span class="pg-sorting__grid"></span>
        <span class="pg-sorting__ticks pg-sorting__ticks--top"></span>
        <span class="pg-sorting__ticks pg-sorting__ticks--right"></span>
        <span class="pg-sorting__cross pg-sorting__cross--a"></span>
        <span class="pg-sorting__cross pg-sorting__cross--b"></span>
        <span class="pg-sorting__scan"></span>
      </div>

      <header class="pg-sorting__head pg-enter" style="--d:20ms">
        <div class="pg-sorting__id">
          <span class="pg-sorting__plate" aria-hidden="true">S–${esc(s.no)}</span>
          <span class="pg-sorting__id-text">
            <b>UNREAL CAFE / 虚幻咖啡馆</b>
            <i>INDUSTRIAL ANNEX — SECTION ${esc(s.no)}</i>
          </span>
        </div>
        <p class="pg-sorting__status">
          <span class="pg-sorting__status-dot" aria-hidden="true"></span>
          <span>WIRING / 布线中</span>
          <span class="pg-sorting__status-code" aria-hidden="true">SORT-404</span>
        </p>
      </header>

      <main class="pg-sorting__stage">
        <div class="pg-sorting__left">
          <p class="pg-sorting__kicker pg-enter" style="--d:70ms">SECTION ${esc(s.no)} — ${esc(s.kicker)} / ${esc(s.title)}</p>
          <h1 class="pg-sorting__title" id="pg-sorting-title">${esc(s.title)}</h1>
          <div class="pg-sorting__404-zone pg-enter" style="--d:110ms">
            <span class="pg-sorting__corner pg-sorting__corner--tl" aria-hidden="true"></span>
            <span class="pg-sorting__corner pg-sorting__corner--tr" aria-hidden="true"></span>
            <span class="pg-sorting__corner pg-sorting__corner--bl" aria-hidden="true"></span>
            <span class="pg-sorting__corner pg-sorting__corner--br" aria-hidden="true"></span>
            <div class="pg-sorting__404" aria-hidden="true">404</div>
            <div class="pg-sorting__404-caption">
              <span class="sr-only">404 · </span>
              <span class="pg-sorting__404-cn">未完工</span>
              <span class="pg-sorting__404-en">UNRESOLVED ROUTE · ROOM NOT READY</span>
            </div>
            <span class="pg-sorting__dim" aria-hidden="true"><i></i><b>404.0</b><i></i></span>
          </div>
          <div class="pg-sorting__memo pg-enter" style="--d:180ms">
            <p class="pg-sorting__memo-label">施工简报 / SITE MEMO</p>
            <p class="pg-sorting__memo-body">${esc(s.description)}</p>
            <p class="pg-sorting__memo-extra">管道工人说，水要先学会不着急，<br />才能分得清好点子与坏点子。</p>
          </div>
        </div>

        <aside class="pg-sorting__panel pg-enter" style="--d:140ms" aria-label="分拣池控制面板（尚未接通）">
          <div class="pg-sorting__panel-head"><span>控制面板 / CONTROL</span><span>UNIT ${esc(s.no)}</span></div>
          <div class="pg-sorting__gauge">
            ${gaugeSVG(17)}
            <p class="pg-sorting__gauge-read"><b>17%</b><span>PIPEWORK</span></p>
          </div>
          <dl class="pg-sorting__readouts">
            <div><dt>SORT RATE</dt><dd>0.00<i>/s</i></dd></div>
            <div><dt>POOL DEPTH</dt><dd>0.00<i>m</i></dd></div>
            <div><dt>BUBBLE TEST</dt><dd>PENDING</dd></div>
            <div><dt>ETA</dt><dd>UNSCHEDULED · 待排期</dd></div>
          </dl>
          <div class="pg-sorting__conveyor" aria-hidden="true">
            ${conveyorSVG()}
            <span class="pg-sorting__chip pg-sorting__chip--1">待分拣 · 007</span>
            <span class="pg-sorting__chip pg-sorting__chip--2">??</span>
            <span class="pg-sorting__chip pg-sorting__chip--3">灵感 · 012</span>
          </div>
          <p class="pg-sorting__dust">DUST SHEET NO.02 · 接口已覆布 6 处 · 请勿伸手</p>
        </aside>
      </main>

      <div class="pg-sorting__pool">
        <div class="pg-sorting__pool-waves" aria-hidden="true">${poolWavesSVG()}</div>
        <canvas class="pg-sorting__bubbles" aria-hidden="true"></canvas>
        <p class="pg-sorting__pool-meta" aria-hidden="true">
          <span>POOL DEPTH</span><span class="pg-sorting__pool-value">0.00 m</span>
        </p>
        <p class="pg-sorting__pool-note" aria-hidden="true">
          <span>SURFACE</span><b>NOT YET POURED · 尚未注水</b>
        </p>
      </div>

      <footer class="pg-sorting__foot pg-enter" style="--d:250ms">
        <nav class="pg-sorting__rooms" aria-label="其他房间">
          <span class="pg-sorting__rooms-label">OTHER CHAMBERS / 其他舱室</span>
          <div class="pg-sorting__rooms-links">
            ${others
              .map(
                (o) => `<a href="/${esc(o.slug)}" data-room="${esc(o.slug)}">
                  <span class="pg-sorting__room-no">${esc(o.no)}</span>
                  <span>${esc(o.title)}</span>
                  <i aria-hidden="true">→</i>
                </a>`,
              )
              .join('')}
          </div>
        </nav>
        ${backControl('sorting')}
      </footer>
    </div>`;

  return {
    activate() {
      const canvas = el.querySelector('.pg-sorting__bubbles');
      if (canvas) disposer.add(mountBubbles(canvas, { reduced, count: 40 }).destroy);
    },
  };
}

/* ══════════════════════════════════════════════════════════════
   03 · WISH — candlelit wishing altar
   ══════════════════════════════════════════════════════════════ */

function buildWish({ el, section, others, reduced, disposer }) {
  const s = section;
  el.innerHTML = `
    <div class="pg-wish__scroll">
      <div class="pg-wish__bg" aria-hidden="true">
        <span class="pg-wish__wall"></span>
        <span class="pg-wish__altar-glow"></span>
        <span class="pg-wish__floor"></span>
        <span class="pg-wish__vignette"></span>
      </div>
      <canvas class="pg-wish__embers" aria-hidden="true"></canvas>

      <header class="pg-wish__head pg-enter" style="--d:60ms">
        <p class="pg-wish__head-top"><span>UNREAL CAFE</span><i aria-hidden="true"></i><span>ROOM ${esc(s.no)} / 04</span></p>
        <p class="pg-wish__kicker">${esc(s.kicker)} · 第 ${esc(s.no)} 间</p>
      </header>

      <main class="pg-wish__stage">
        <aside class="pg-wish__side pg-wish__side--left pg-enter" style="--d:300ms" aria-hidden="true">
          <span>祭坛还在点蜡烛</span><span>CANDLES STILL BURNING</span>
        </aside>
        <aside class="pg-wish__side pg-wish__side--right pg-enter" style="--d:300ms" aria-hidden="true">
          <span>请勿许愿</span><span>DO NOT WISH YET</span>
        </aside>

        <div class="pg-wish__candelabra pg-wish__candelabra--left pg-enter" style="--d:200ms">${candelabraSVG('pgw-l')}</div>
        <div class="pg-wish__candelabra pg-wish__candelabra--right pg-enter" style="--d:200ms">${candelabraSVG('pgw-r')}</div>

        <div class="pg-wish__altar pg-enter" style="--d:120ms">
          <svg class="pg-wish__arch" viewBox="0 0 360 420" preserveAspectRatio="none" fill="none" aria-hidden="true">
            <path class="pg-wish__arch-outer" d="M6 414 V 210 C 6 104 84 26 180 26 C 276 26 354 104 354 210 V 414" />
            <path class="pg-wish__arch-inner" d="M26 414 V 214 C 26 116 96 46 180 46 C 264 46 334 116 334 214 V 414" />
            <path class="pg-wish__arch-base" d="M6 414 H 354" />
          </svg>
          <div class="pg-wish__niche">
            <h1 class="pg-wish__title" id="pg-wish-title">${esc(s.title)}</h1>
            <p class="pg-wish__latin">${esc(s.latin)}</p>
            <div class="pg-wish__404" aria-hidden="true">404</div>
            <p class="pg-wish__404-caption">
              <span class="sr-only">404 · </span>
              <span>WISH NOT FOUND</span>
              <i aria-hidden="true"></i>
              <span>愿望未达</span>
            </p>
            <p class="pg-wish__tagline">${esc(s.tagline)}</p>
            <span class="pg-wish__seal" aria-hidden="true"><span>未</span><span>完</span><span>工</span></span>
          </div>
        </div>

        <div class="pg-wish__memo pg-enter" style="--d:340ms">
          <p class="pg-wish__memo-label">祭坛施工记 / ALTAR NOTE</p>
          <p class="pg-wish__memo-body">${esc(s.description)}</p>
          <p class="pg-wish__memo-extra">第一根蜡烛已经点燃，第二根还在向风借火。</p>
        </div>

        <div class="pg-wish__ledger pg-enter" style="--d:380ms">
          <div class="pg-wish__ledger-cell">
            <span class="pg-wish__ledger-label">烛火已备 / CANDLES</span>
            <span class="pg-wish__ledger-value">03 <i>/ 108</i></span>
            <span class="pg-wish__ticks" aria-hidden="true"><i class="is-lit"></i><i class="is-lit"></i><i class="is-lit"></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
          </div>
          <div class="pg-wish__ledger-cell">
            <span class="pg-wish__ledger-label">已供愿望 / WISHES</span>
            <span class="pg-wish__ledger-value">000</span>
            <span class="pg-wish__ledger-note">尚未开始收集</span>
          </div>
          <div class="pg-wish__ledger-cell">
            <span class="pg-wish__ledger-label">ETA · 应验时间</span>
            <span class="pg-wish__ledger-value pg-wish__ledger-value--sm">等一颗流星经过</span>
            <span class="pg-wish__ledger-note">最近观测：无 · DUST SHEET 已覆布</span>
          </div>
        </div>
      </main>

      <footer class="pg-wish__foot pg-enter" style="--d:460ms">
        ${backControl('wish')}
        <nav class="pg-wish__rooms" aria-label="其他房间">
          <span class="pg-wish__rooms-label">其余房间 / OTHER ROOMS</span>
          <span class="pg-wish__rooms-links">
            ${others
              .map(
                (o) => `<a href="/${esc(o.slug)}" data-room="${esc(o.slug)}"><span>${esc(o.no)}</span>${esc(o.title)}</a>`,
              )
              .join('')}
          </span>
        </nav>
        <p class="pg-wish__foot-note">祭坛暂以白布覆盖 · 请勿许愿</p>
      </footer>
    </div>`;

  return {
    activate() {
      const canvas = el.querySelector('.pg-wish__embers');
      if (canvas) disposer.add(mountEmbers(canvas, { reduced, count: 46 }).destroy);
    },
  };
}

/* ══════════════════════════════════════════════════════════════
   04 · COLLECTION — bone-quiet museum vitrine
   ══════════════════════════════════════════════════════════════ */

function buildCollection({ el, section, others, reduced, disposer }) {
  const s = section;
  el.innerHTML = `
    <div class="pg-collection__scroll">
      <div class="pg-collection__bg" aria-hidden="true">
        <span class="pg-collection__light"></span>
        <span class="pg-collection__wall"></span>
        <span class="pg-collection__floor"></span>
        <span class="pg-collection__hairline"></span>
        <span class="pg-collection__reg pg-collection__reg--tl"></span>
        <span class="pg-collection__reg pg-collection__reg--br"></span>
      </div>
      <canvas class="pg-collection__dust" aria-hidden="true"></canvas>

      <header class="pg-collection__head pg-enter" style="--d:40ms">
        <p class="pg-collection__brand">UNREAL CAFE<span aria-hidden="true"> — </span>虚幻咖啡馆</p>
        <p class="pg-collection__acc">WEST WING · HALL ${esc(s.no)} &nbsp;/&nbsp; ACC. 2026.04</p>
      </header>

      <main class="pg-collection__stage">
        <div class="pg-collection__walltext pg-enter" style="--d:130ms">
          <p class="pg-collection__eyebrow">${esc(s.kicker)} <span aria-hidden="true">/</span> 展廊 ${esc(s.no)}</p>
          <h1 class="pg-collection__title" id="pg-collection-title">${esc(s.title)}</h1>
          <p class="pg-collection__latin">${esc(s.latin)}</p>
          <p class="pg-collection__tagline">${esc(s.tagline)}</p>
          <hr class="pg-collection__rule" />
          <p class="pg-collection__note-label">馆藏说明 / CURATORIAL NOTE</p>
          <p class="pg-collection__note">${esc(s.description)}</p>
          <p class="pg-collection__note pg-collection__note--extra">展柜里暂时只有光。<br />我们决定先这样展出一段时间。</p>
          <dl class="pg-collection__ledger">
            <div><dt>ACQUIRED</dt><dd>00 / 04</dd></div>
            <div><dt>STATUS</dt><dd>藏品打包中 · IN TRANSIT</dd></div>
            <div><dt>OPENING</dt><dd>TBA · 另行公告</dd></div>
            <div><dt>DUST SHEET</dt><dd>3 件待入藏作品已覆布</dd></div>
          </dl>
        </div>

        <figure class="pg-collection__frame-wrap pg-enter" style="--d:200ms">
          <p class="pg-collection__wall-caption">ROOM NOT READY<span aria-hidden="true">·</span>展厅尚未开放</p>
          <div class="pg-collection__frame">
            <div class="pg-collection__mat">
              <div class="pg-collection__404" aria-hidden="true">404</div>
              <p class="pg-collection__404-caption">
                <span class="sr-only">404 · </span>
                EXHIBIT ABSENT<br />
                <span>ROOM NOT READY · 未完工</span>
              </p>
            </div>
            <span class="pg-collection__frame-tag" aria-hidden="true">未完工</span>
          </div>
          <figcaption class="pg-collection__plaque">
            <span class="pg-collection__plaque-no">EXHIBIT 404</span>
            <span class="pg-collection__plaque-title">未抵达之物 · 暂未入藏</span>
            <span class="pg-collection__plaque-meta">布展中 · 请勿触摸展柜</span>
          </figcaption>
        </figure>

        <div class="pg-collection__vitrine pg-enter" style="--d:280ms" aria-hidden="true">${vitrineSVG()}</div>
      </main>

      <footer class="pg-collection__foot pg-enter" style="--d:280ms">
        <nav class="pg-collection__rooms" aria-label="其他展廊">
          <span class="pg-collection__rooms-label">OTHER GALLERIES / 其他展廊</span>
          <ul>
            ${others
              .map(
                (o) => `<li>
                  <a href="/${esc(o.slug)}" data-room="${esc(o.slug)}">
                    <span class="pg-collection__room-no">${esc(o.no)}</span>
                    <span class="pg-collection__room-title">${esc(o.title)}</span>
                    <span class="pg-collection__room-latin">${esc(o.latin)}</span>
                  </a>
                </li>`,
              )
              .join('')}
          </ul>
        </nav>
        ${backControl('collection')}
      </footer>
    </div>`;

  return {
    activate() {
      const canvas = el.querySelector('.pg-collection__dust');
      if (canvas) disposer.add(mountDust(canvas, { reduced, count: 28 }).destroy);
    },
  };
}

/* ══════════════════════════════════════════════════════════════
   Mount / destroy
   ══════════════════════════════════════════════════════════════ */

const BUILDERS = {
  ideas: buildIdeas,
  sorting: buildSorting,
  wish: buildWish,
  collection: buildCollection,
};

/** The two doors on the third table share the router but not the four rooms. */
const NOTE_BUILDERS = {
  notebook: mountNotebookPage,
  coffee: mountCoffeePage,
};

export function mountSectionPage(slug, root, context = {}) {
  const noteBuilder = NOTE_BUILDERS[slug];
  if (noteBuilder) return noteBuilder(root, context);

  const builder = BUILDERS[slug];
  if (!builder || !root || typeof root.replaceChildren !== 'function') {
    if (!builder) console.warn(`[pages] unknown room slug "${slug}" — the router should fall back to the café.`);
    return { destroy() {} };
  }

  const ctx = context && typeof context === 'object' ? context : {};
  const reduced = prefersReducedMotion(ctx);
  const section = normalizeSection(slug, ctx.section);
  const others = roomLinks(ctx, slug);
  const disposer = createDisposer();

  const el = document.createElement('section');
  el.className = `pg pg--${slug}${reduced ? ' pg--reduce' : ''} is-entering`;
  el.tabIndex = -1;
  el.setAttribute('role', 'region');
  el.setAttribute('aria-labelledby', `pg-${slug}-title`);
  el.style.setProperty('--pg-accent', section.accent);

  const result = builder({ el, section, others, context: ctx, reduced, disposer }) || {};

  root.replaceChildren(el);
  wireNavigation(el, ctx, slug, disposer);

  /* Move focus into the room for keyboard / SPA route changes. */
  try {
    el.focus({ preventScroll: true });
  } catch {
    try {
      el.focus();
    } catch {
      /* ignore */
    }
  }

  /* Entrance: 500–700 ms settle, skipped for reduced motion. */
  if (reduced) {
    el.classList.remove('is-entering');
    el.classList.add('is-entered');
  } else {
    disposer.raf(() => {
      disposer.raf(() => {
        el.classList.remove('is-entering');
        el.classList.add('is-entered');
      });
    });
  }

  /* Canvas atmospheres start after layout so they measure non-zero. */
  if (typeof result.activate === 'function') {
    disposer.raf(() => {
      if (el.isConnected) result.activate(disposer);
    });
  }

  let destroyed = false;
  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (typeof result.destroy === 'function') {
        try {
          result.destroy();
        } catch {
          /* ignore */
        }
      }
      disposer.dispose();
      el.remove();
    },
  };
}
