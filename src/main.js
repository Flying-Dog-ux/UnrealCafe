import './styles/base.css';
import { CafeScene } from './scene/CafeScene.js';
import { AppRouter } from './router.js';
import { createCoffeeLoader } from './fx/coffee-loader.js';
import { SECTIONS_FALLBACK, SITE_FALLBACK } from './data/sections.js';

const app = document.getElementById('app');
const canvas = document.getElementById('scene-canvas');
const loaderRoot = document.getElementById('loader-root');
const pageRoot = document.getElementById('page-root');
const cueText = document.getElementById('cue-text');
const cuePips = [...document.querySelectorAll('#cue-pips i')];
const focusLabel = document.getElementById('focus-label');
const liveRegion = document.getElementById('live-region');
const clock = document.getElementById('clock');
const backButton = document.getElementById('back-to-overview');
const prevButton = document.getElementById('prev-cup');
const nextButton = document.getElementById('next-cup');
const cupIndexEl = document.getElementById('cup-index');
const focusChrome = document.getElementById('focus-chrome');
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const SITE = SITE_FALLBACK;
let loader = null;
let scene = null;
let router = null;
let sections = SECTIONS_FALLBACK;
let booted = false;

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
  default: '轻移鼠标环视 · 点击吧台上的咖啡杯',
  hover: (section) => `点击 · ${section.title} · ${section.latin}`,
  focus: '← → 切换咖啡杯 · 点击相邻的杯子也可以',
};

function setCue(mode, section = null) {
  if (!cueText) return;
  cueText.textContent = mode === 'hover' && section ? HINTS.hover(section) : mode === 'focus' ? HINTS.focus : HINTS.default;
  cuePips.forEach((pip, index) => pip.classList.toggle('is-active', section ? index === section.index : false));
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

function setOverviewUI() {
  app.dataset.mode = 'overview';
  if (focusChrome) focusChrome.inert = true;
  setCue('default');
  liveRegion.textContent = '已返回咖啡馆全景。';
}

function onHover(index, section) {
  if (app.dataset.mode === 'focus') return;
  if (index >= 0 && section) setCue('hover', section);
  else setCue('default');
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
    scene = new CafeScene(canvas, {
      sections,
      reducedMotion,
      onProgress: (progress, label) => loader?.setProgress(progress, label),
      onHover,
      onFocus: (index, section) => {
        setFocusUI(index, section);
      },
      onBlur: () => {
        setOverviewUI();
        setCue('default');
      },
      onMenuNavigate: (slug, event) => {
        event?.preventDefault?.();
        event?.stopPropagation?.();
        router?.navigate(slug);
      },
      onStatus: (status) => {
        if (status) liveRegion.textContent = status;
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
        scene.clearFocus();
        scene.setSuspended(true);
        app.dataset.mode = 'route';
        app.dataset.route = slug;
        document.title = `${findTitle(slug)} · UNREAL CAFE`;
      },
      onLeave: () => {
        app.dataset.mode = 'overview';
        delete app.dataset.route;
        document.title = 'UNREAL CAFE · 虚幻咖啡馆';
        scene.setSuspended(false);
        scene.rig?.snapToOverview();
      },
    });

    app.dataset.state = 'ready';
    scene.playIntro();
    loader?.playIntro?.();

    // Debug/automation handle is available as soon as the scene is live.
    window.__UC_APP__ = {
      scene,
      router,
      get sections() {
        return sections;
      },
      get loader() {
        return loader;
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
  return sections.find((section) => section.slug === slug)?.title ?? '未完工的房间';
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

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (app.dataset.mode === 'route') {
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
  if (!booted || app.dataset.mode === 'route') return;
  if (event.key === 'Enter' && document.activeElement === canvas && !scene.menu?.isOpen()) {
    scene.focusFirstCup();
  }
});

boot();
