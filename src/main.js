import './styles/base.css';
import { createLightRise } from './fx/light-rise.js';
import { AppRouter, parsePath } from './router.js';
import { createCoffeeLoader } from './fx/coffee-loader.js';
import { SECTIONS_FALLBACK, SECTIONS_FALLBACK_PAINTING, SITE_FALLBACK } from './data/sections.js';
import { NOTE_SECTIONS } from './data/notes.js';

const app = document.getElementById('app');
const canvas = document.getElementById('scene-canvas');
const loaderRoot = document.getElementById('loader-root');
const pageRoot = document.getElementById('page-root');
const cueText = document.getElementById('cue-text');
const cuePips = [...document.querySelectorAll('#cue-pips i')];
const focusLabel = document.getElementById('focus-label');
const paintingHint = document.getElementById('painting-hint');
const liveRegion = document.getElementById('live-region');
const clock = document.getElementById('clock');
const backButton = document.getElementById('back-to-overview');
const prevButton = document.getElementById('prev-cup');
const nextButton = document.getElementById('next-cup');
const cupIndexEl = document.getElementById('cup-index');
const focusChrome = document.getElementById('focus-chrome');
const notesChrome = document.getElementById('notes-chrome');
const notesBack = document.getElementById('notes-back');
const notesHint = document.getElementById('notes-hint');
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const SITE = SITE_FALLBACK;
let loader = null;
let scene = null;
let router = null;
let sections = SECTIONS_FALLBACK;
let booted = false;
let arcade = null;
let arcadePromise = null;

/** Warm the page chunk so the first notebook / coffee click feels instant. */
const warmPages = () => import('./pages/pages.js').catch(() => {});

/* ── Data ─────────────────────────────────────────────────────────────── */

async function fetchSections() {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 2400);
  try {
    const response = await fetch('/api/sections', { signal: controller.signal, headers: { accept: 'application/json' } });
    if (!response.ok) throw new Error(`API ${response.status}`);
    const data = await response.json();
    if (Array.isArray(data?.sections) && data.sections.length === SECTIONS_FALLBACK.length) {
      return { sections: data.sections, site: data.site ?? SITE };
    }
  } catch (error) {
    console.warn('[uc] using bundled room data:', error.message);
  } finally {
    window.clearTimeout(timeout);
  }
  return { sections: SECTIONS_FALLBACK, site: SITE };
}

/* ── HUD ──────────────────────────────────────────────────────────────── */

const HINTS = {
  default: '轻移鼠标环视 · 四处看看吧',
  hover: (section) => `点击 · ${section.title} · ${section.latin}`,
  focus: '← → 切换咖啡杯 · 点击相邻的杯子也可以',
  paintingHover: '点击 · 挂画 · 无风之地',
  painting: '挂画 · 无风之地 · 点击空白处或按 Esc 返回全景',
  shelf: '点击 · 置物柜 · 十八件瓶罐都是琴键',
  table: '点击 · 三号桌 · 翻开咖啡馆手记',
};

function setCue(mode, section = null) {
  if (!cueText) return;
  let text = HINTS.default;
  if (mode === 'hover' && section) text = HINTS.hover(section);
  else if (mode === 'focus') text = HINTS.focus;
  else if (mode === 'paintingHover') text = HINTS.paintingHover;
  else if (mode === 'painting') text = HINTS.painting;
  else if (mode === 'shelf') text = HINTS.shelf;
  else if (mode === 'table') text = HINTS.table;
  cueText.textContent = text;
  cuePips.forEach((pip, index) => pip.classList.toggle('is-active', section ? index === section.index : false));
}

/**
 * One truth for the bottom-left cue: whichever hotspot the pointer is on.
 * All hover callbacks land here so priority stays (cup > shelf > table).
 */
function refreshCue() {
  if (
    !scene ||
    app.dataset.mode === 'focus' ||
    app.dataset.mode === 'painting' ||
    app.dataset.mode === 'arcade' ||
    app.dataset.mode === 'shelf' ||
    app.dataset.mode === 'notes'
  ) {
    return;
  }
  if (scene.hoveredCup >= 0 && scene.cups[scene.hoveredCup]) {
    setCue('hover', scene.cups[scene.hoveredCup].section);
  } else if (scene.shelfHovered) {
    setCue('shelf');
  } else if (scene.tableHovered) {
    setCue('table');
  } else if (scene.paintingHovered) {
    setCue('paintingHover');
  } else {
    setCue('default');
  }
}

function markPips() {
  // The API sections carry a stable order; derive indexes once.
  sections = sections.map((section, index) => ({ ...section, index }));
}

function setFocusUI(index, section) {
  app.dataset.mode = 'focus';
  if (focusChrome) focusChrome.inert = false;
  if (focusLabel) focusLabel.textContent = `NO. ${section.no} — ${section.latin}`;
  const count = String(sections.length || 4).padStart(2, '0');
  if (cupIndexEl) cupIndexEl.textContent = `${String(index + 1).padStart(2, '0')} / ${count}`;
  setCue('focus', section);
  liveRegion.textContent = `${section.title}已选中。← → 切换咖啡杯，按 Esc 返回全景。`;
}

/**
 * The painting is a focus target without a menu or a route. It still needs the
 * same back chrome as a cup, minus the cup switcher, plus a line telling people
 * how to leave.
 */
function setPaintingUI(section = SECTIONS_FALLBACK_PAINTING) {
  app.dataset.mode = 'painting';
  if (focusChrome) focusChrome.inert = false;
  if (focusLabel) focusLabel.textContent = `NO. ${section.no} — ${section.latin}`;
  if (paintingHint) paintingHint.textContent = HINTS.painting;
  setCue('painting', section);
  liveRegion.textContent = `${section.title}已选中。点击空白处或按 Esc 返回全景。`;
}

function setOverviewUI() {
  app.dataset.mode = 'overview';
  if (focusChrome) focusChrome.inert = true;
  setCue('default');
  liveRegion.textContent = '已返回咖啡馆全景。';
}

/* ── The painting arcade ─────────────────────────────────────────────── */

/**
 * Lazy-mount the game console the first time somebody focuses the painting.
 * The 3D painting stays exactly where the camera put it; GameConsole measures
 * that rectangle and places the menu on top of it, so the painting itself
 * becomes the screen instead of a floating dialog.
 */
async function openArcade(section = SECTIONS_FALLBACK_PAINTING) {
  app.dataset.mode = 'arcade';
  if (focusChrome) focusChrome.inert = true;
  // 在加载游戏厅模块的瞬间就交给它接管键盘，避免这中间按 Esc 把镜头收回去。
  scene?.setArcadeActive?.(true);
  document.title = '无风之地 · 卡带架 · UNREAL CAFE';
  liveRegion.textContent = '挂画里的卡带架正在亮起来。';

  if (!arcadePromise) {
    arcadePromise = import('./models/games2d/console/GameConsole.js')
      .then(({ GameConsole }) => {
        arcade = new GameConsole({
          app,
          scene,
          reducedMotion,
          onClose: () => {
            document.title = 'UNREAL CAFE · 虚幻咖啡馆';
            setOverviewUI();
            scene?.clearFocus();
            refreshCue();
          },
        });
        arcade.mount();
        return arcade;
      })
      .catch((error) => {
        console.error('[uc] failed to load the painting arcade', error);
        arcadePromise = null;
        throw error;
      });
  }

  try {
    const consoleApp = await arcadePromise;
    const opened = consoleApp.open();
    if (!opened) {
      scene?.setArcadeActive?.(false);
      setPaintingUI(section);
    }
  } catch (error) {
    // If the arcade chunk cannot load, keep the old “just focus the painting”
    // behaviour instead of trapping the visitor in a dead hotspot.
    console.error('[uc] arcade open failed', error);
    scene?.setArcadeActive?.(false);
    setPaintingUI(section);
  }
}

/* ── The third table ──────────────────────────────────────────────────── */

const NOTES_HINT_DEFAULT = '<b>点击</b> 笔记本，或端起咖啡';

function setNotesUI(active) {
  if (active) {
    app.dataset.mode = 'notes';
    if (focusChrome) focusChrome.inert = true;
    if (notesChrome) notesChrome.inert = false;
    document.title = '咖啡馆手记 · UNREAL CAFE';
    liveRegion.textContent = '已来到三号桌。点击笔记本或咖啡；按 Esc 返回全景。';
  } else {
    app.dataset.mode = 'overview';
    if (notesChrome) notesChrome.inert = true;
    document.title = 'UNREAL CAFE · 虚幻咖啡馆';
    liveRegion.textContent = '已返回咖啡馆全景。';
    canvas?.focus?.({ preventScroll: true });
  }
  if (notesHint) notesHint.innerHTML = NOTES_HINT_DEFAULT;
  setCue('default');
}

function setNotesHover(target) {
  if (!notesHint) return;
  if (target === 'notebook') notesHint.innerHTML = '<b>翻开</b> 朋友们的地址';
  else if (target === 'coffee') notesHint.innerHTML = '<b>端起</b> 一杯接一杯的日志';
  else notesHint.innerHTML = NOTES_HINT_DEFAULT;
}

function onHover() {
  refreshCue();
}

/* ── Boot ─────────────────────────────────────────────────────────────── */

async function boot() {
  loader = createCoffeeLoader({
    mount: loaderRoot,
    brand: { name: SITE.name, nameZh: SITE.nameZh, tagline: SITE.tagline },
    reducedMotion,
  });
  loader.setProgress(0.02, '预热中');

  const sectionsPromise = fetchSections().then((data) => {
    sections = data.sections;
    markPips();
    return data;
  });

  try {
    const { CafeScene } = await import('./scene/CafeScene.js');
    scene = new CafeScene(canvas, {
      sections,
      reducedMotion, // :false
      onProgress: (progress, label) => loader?.setProgress(progress, label),
      onHover,
      onFocus: (index, section) => {
        setFocusUI(index, section);
      },
      onPaintingFocus: (section) => {
        openArcade(section);
      },
      onPaintingHover: () => {
        refreshCue();
      },
      onBlur: () => {
        setOverviewUI();
        refreshCue();
      },
      onMenuNavigate: (slug, event) => {
        event?.preventDefault?.();
        event?.stopPropagation?.();
        router?.navigate(slug);
      },
      onStatus: (status) => {
        if (status) liveRegion.textContent = status;
      },
      onShelfEnter: () => {
        app.dataset.mode = 'shelf';
        if (focusChrome) focusChrome.inert = true;
        document.title = '置物柜琴键 · UNREAL CAFE';
      },
      onShelfExit: () => {
        setOverviewUI();
        document.title = 'UNREAL CAFE · 虚幻咖啡馆';
      },
      onShelfHover: () => {
        refreshCue();
      },
      onTableHover: () => {
        refreshCue();
      },
      onNotesChange: (active) => setNotesUI(active),
      onNotesHover: (target) => setNotesHover(target),
      onNotesOpen: (target) => {
        router?.navigate(target === 'coffee' ? '/coffee' : '/notebook');
      },
    });

    const data = await sectionsPromise;
    if (scene.setSections) scene.setSections(data.sections);
    markPips();

    await scene.init();

    router = new AppRouter({
      pageRoot,
      sections: () => sections,
      getSections: () => sections,
      onEnter: (slug) => {
        // 从三号桌出门时，保留那张桌子，回来还坐在原处。
        if (!scene.isNotesActive()) scene.clearFocus();
        scene.setSuspended(true);
        app.dataset.mode = 'route';
        app.dataset.route = slug;
        document.title = `${findTitle(slug)} · UNREAL CAFE`;
      },
      onLeave: () => {
        delete app.dataset.route;
        document.title = 'UNREAL CAFE · 虚幻咖啡馆';
        scene.setSuspended(false);
        // setSuspended(false) 会把三号桌放回来；否则回全景。
        if (!scene.isNotesActive()) {
          app.dataset.mode = 'overview';
          scene.rig?.snapToOverview();
        }
      },
    });

    scene._prepareLightRise(); // rise some light

    const lightRise = createLightRise({ host: document.body, reducedMotion  });
    app.dataset.state = 'ready';

    // Debug/automation handle is available as soon as the scene is live.
    window.__UC_APP__ = {
      scene,
      router,
      lightRise,
      get shelf() {
        return scene?.shelf;
      },
      get notes() {
        return scene?.notes;
      },
      get sections() {
        return sections;
      },
      get loader() {
        return loader;
      },
      get arcade() {
        return arcade;
      },
    };

    // Deep links can paint the page while the loader is still dissolving.
    router.start();

    try {
      await Promise.race([
        loader.finish(),
        new Promise((resolve) => window.setTimeout(resolve, 7000)),
      ]);
    } catch (error) {
      console.warn('[uc] loader exit failed, continuing', error);
    }
    loader?.destroy?.();
    loader = null;

    scene.playIntro();
    lightRise.play();

    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(warmPages, { timeout: 4000 });
    } else {
      window.setTimeout(warmPages, 2400);
    }

    if (!router.currentSlug) {
      app.dataset.mode = 'overview';
      setCue('default');
    }
    app.dataset.booted = 'true';
    booted = true;
  } catch (error) {
    console.error('[uc] boot failed', error);
    showFatalError(error);
  }
}

function findTitle(slug) {
  return (
    NOTE_SECTIONS[slug]?.title ??
    sections.find((section) => section.slug === slug)?.title ??
    '未完工的房间'
  );
}

function showFatalError(error) {
  app.dataset.state = 'error';
  loader?.destroy?.();
  const panel = document.createElement('div');
  panel.className = 'fatal-error';
  panel.innerHTML = `
    <p class="fatal-error__mark">UNREAL CAFE</p>
    <h1>咖啡机出了点问题</h1>
    <p>3D 场景没能煮出来。请刷新页面，或检查 WebGL 是否可用。</p>
    <pre>${String(error?.message ?? error).replace(/[<>&]/g, '')}</pre>
    <button type="button">重新加载</button>
  `;
  panel.querySelector('button').addEventListener('click', () => window.location.reload());
  document.body.append(panel);
}

/**
 * Direct `/notebook...` or `/coffee...` loads should not sit behind the 3D
 * loader. The page router runs on its own; going back to the café hands the
 * browser a normal full load of `/`.
 */
function startStandaloneRouter() {
  app.dataset.state = 'standalone';
  app.dataset.mode = 'route';
  app.dataset.standalone = 'true';

  const sceneRoot = document.getElementById('scene-root');
  if (sceneRoot) sceneRoot.style.display = 'none';
  const grade = document.querySelector('.scene-grade');
  if (grade) grade.style.display = 'none';
  document.getElementById('loader-root')?.replaceChildren();

  router = new AppRouter({
    pageRoot,
    sections: () => sections,
    getSections: () => sections,
    onEnter: (slug) => {
      app.dataset.mode = 'route';
      app.dataset.route = slug;
      document.title = `${findTitle(slug)} · UNREAL CAFE`;
    },
    onLeave: () => {
      window.location.assign('/');
    },
  });

  window.__UC_APP__ = {
    router,
    get sections() {
      return sections;
    },
  };

  router.start();
}

/* ── Interactions ─────────────────────────────────────────────────────── */

backButton?.addEventListener('click', () => {
  scene?.clearFocus();
});

prevButton?.addEventListener('click', () => {
  scene?.focusAdjacent(-1);
});

nextButton?.addEventListener('click', () => {
  scene?.focusAdjacent(1);
});

notesBack?.addEventListener('click', () => {
  scene?.exitNotes();
});

// 在三号桌上点品牌标记 = 回到全景，而不是留在原地。
// 挂画聚焦时同理：品牌标记是通用出口，不该被「当前就在 /」吃掉。
document.querySelector('.brand')?.addEventListener('click', (event) => {
  if (scene?.isNotesActive()) {
    event.preventDefault();
    scene.exitNotes();
    return;
  }
  if (scene?.isPaintingFocused?.()) {
    event.preventDefault();
    scene.clearFocus();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (app.dataset.mode === 'route') {
    // Emacs 用 Esc 作 Meta 前缀，咖啡终端自己处理键盘。
    if (app.dataset.route === 'coffee') return;
    router?.backToCafe();
  }
});

const clockEl = clock;
function updateClock() {
  if (!clockEl) return;
  const now = new Date();
  clockEl.textContent = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
}
updateClock();
window.setInterval(updateClock, 20_000);
window.addEventListener('keydown', (event) => {
  if (!booted || app.dataset.mode === 'route' || app.dataset.mode === 'arcade') return;
  if (scene.isShelfActive?.() || scene.isNotesActive?.()) return;
  if (event.key === 'Enter' && document.activeElement === canvas && !scene.menu?.isOpen()) {
    scene.focusFirstCup();
  }
  if ((event.key === 'n' || event.key === 'N') && app.dataset.mode === 'overview' && !scene.menu?.isOpen()) {
    event.preventDefault();
    scene.enterNotes();
  }
});

const initialRoute = parsePath(window.location.pathname);
if (initialRoute?.slug) startStandaloneRouter();
else boot();
