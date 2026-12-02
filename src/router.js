import { findSection } from './data/sections.js';
import { NOTE_SECTIONS } from './data/notes.js';

const ROOM_SLUGS = new Set(['ideas', 'sorting', 'wish', 'collection']);
const NOTE_SLUGS = new Set(Object.keys(NOTE_SECTIONS));

function normalizePath(pathname) {
  let path = String(pathname ?? '/').replace(/\/+$/, '');
  if (!path) return '/';
  if (!path.startsWith('/')) path = `/${path}`;
  return path;
}

/**
 * Parse a pathname into an app route.
 * `/` → café, `/ideas` → a room, `/notebook/ali` → the address book entry.
 * Anything under a friend (`/notebook/ali/blog`) is kept in `rest` so the
 * notebook can answer with its own 404 instead of pretending a page exists.
 * Returns null for paths the app does not own.
 */
export function parsePath(pathname) {
  const path = normalizePath(pathname);
  if (path === '/') return { slug: null, param: null, rest: [], path: '/' };
  const parts = path.slice(1).split('/').filter(Boolean);
  const slug = parts[0];
  if (ROOM_SLUGS.has(slug)) {
    return { slug, param: null, rest: [], path: `/${slug}` };
  }
  if (NOTE_SLUGS.has(slug)) {
    const param = parts[1] ? decodeURIComponent(parts[1]) : null;
    const rest = parts.slice(2).map((part) => decodeURIComponent(part));
    const suffix = rest.length ? `/${rest.map((part) => encodeURIComponent(part)).join('/')}` : '';
    return {
      slug,
      param,
      rest,
      path: `/${slug}${param ? `/${encodeURIComponent(param)}` : ''}${suffix}`,
    };
  }
  return null;
}

export function slugFromPath(pathname) {
  return parsePath(pathname)?.slug ?? null;
}

/**
 * History-API router for the café and its two note-sized side doors.
 *
 * The 3D café lives at `/`; rooms and notes pages are code-split and mounted
 * into `#page-root`. Every internal link is intercepted, so pages can use
 * ordinary `<a href="/notebook/ali">` markup.
 */
export class AppRouter {
  constructor({ pageRoot, sections, onEnter, onLeave, getSections }) {
    this.pageRoot = pageRoot;
    this.sections = sections;
    this.onEnter = onEnter;
    this.onLeave = onLeave;
    this.getSections = getSections;

    this.currentSlug = null;
    this.currentParam = null;
    this.currentRest = [];
    this.currentPath = '/';
    this.mounted = null;
    this.started = false;

    this._onPopState = () => this._sync();
    this._onDocumentClick = (event) => this._handleDocumentClick(event);
  }

  get currentSection() {
    return this.currentSlug ? this._sectionFor(this.currentSlug) : null;
  }

  _sectionFor(slug) {
    if (NOTE_SLUGS.has(slug)) return NOTE_SECTIONS[slug];
    return findSectionIn(this.getSections?.() ?? this.sections, slug);
  }

  start() {
    if (this.started) return;
    this.started = true;
    window.addEventListener('popstate', this._onPopState);
    document.addEventListener('click', this._onDocumentClick);
    this._sync({ initial: true });
  }

  /**
   * Accepts either a slug (`'notebook'`), a path (`'/notebook/ali'`), or
   * `null` for the café. `options.state` is merged into the history entry.
   */
  navigate(target, { replace = false, state = null } = {}) {
    const path = target ? normalizePath(target) : '/';
    if (normalizePath(window.location.pathname) === path) {
      this._sync();
      return;
    }
    const nextState = { ...(state ?? {}), route: path };
    if (replace) window.history.replaceState(nextState, '', path);
    else window.history.pushState(nextState, '', path);
    this._sync();
  }

  backToCafe() {
    this.navigate(null);
  }

  _handleDocumentClick(event) {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const anchor = event.target.closest?.('a[href]');
    if (!anchor) {
      // `data-route-home` is also used on non-anchor elements in older markup.
      const home = event.target.closest?.('[data-route-home]');
      if (home) {
        event.preventDefault();
        this.navigate(null);
      }
      return;
    }
    if (anchor.target && anchor.target !== '_self') return;
    if (anchor.hasAttribute('download')) return;

    let url;
    try {
      url = new URL(anchor.getAttribute('href'), window.location.href);
    } catch {
      return;
    }
    if (url.origin !== window.location.origin) return;
    if (url.hash && url.pathname === window.location.pathname) return;

    const route = parsePath(url.pathname);
    if (!route || (route.slug === null && url.pathname !== '/')) return;

    event.preventDefault();
    this.navigate(route.path);
  }

  async _sync({ initial = false } = {}) {
    const route = parsePath(window.location.pathname);

    if (!route || route.slug === null) {
      await this._leavePage();
      if (normalizePath(window.location.pathname) !== '/') {
        window.history.replaceState({ route: '/' }, '', '/');
      }
      if (!initial || !this.currentSlug) {
        this.currentSlug = null;
        this.currentParam = null;
        this.currentRest = [];
        this.currentPath = '/';
      }
      return;
    }

    const section = this._sectionFor(route.slug);
    if (!section) {
      this.navigate(null, { replace: true });
      return;
    }

    if (route.path === this.currentPath && this.mounted) {
      return;
    }

    await this._leavePage({ silent: true });
    this.currentSlug = route.slug;
    this.currentParam = route.param;
    this.currentRest = route.rest;
    this.currentPath = route.path;

    let pages;
    try {
      pages = await import('./pages/pages.js');
    } catch (error) {
      console.error('[router] failed to load page module', error);
      this.navigate(null, { replace: true });
      return;
    }

    if (typeof pages.mountSectionPage !== 'function') {
      console.error('[router] pages module does not export mountSectionPage');
      this.navigate(null, { replace: true });
      return;
    }

    this.onEnter?.(route.slug, section, route);

    const sections = this.getSections?.() ?? this.sections ?? [];
    const context = {
      section,
      sections,
      slug: route.slug,
      param: route.param,
      rest: route.rest,
      path: route.path,
      backToCafe: () => this.backToCafe(),
      navigate: (nextTarget) => this.navigate(nextTarget),
      reducedMotion:
        typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    };

    const page = pages.mountSectionPage(route.slug, this.pageRoot, context);

    this.mounted = page?.destroy ? page : null;
    this.pageRoot.scrollTop = 0;
    this.pageRoot.focus?.({ preventScroll: true });
    this._announce(`已进入${section.title}，${section.tagline}`);
  }

  async _leavePage({ silent = false } = {}) {
    if (!this.currentSlug) return;
    this.mounted?.destroy?.();
    this.mounted = null;
    this.pageRoot.replaceChildren();
    this.currentSlug = null;
    this.currentParam = null;
    this.currentRest = [];
    this.currentPath = '/';
    if (!silent) this.onLeave?.();
  }

  _announce(text) {
    const region = document.getElementById('live-region');
    if (region) region.textContent = text;
  }

  dispose() {
    window.removeEventListener('popstate', this._onPopState);
    document.removeEventListener('click', this._onDocumentClick);
    this.mounted?.destroy?.();
    this.mounted = null;
  }
}

function findSectionIn(sections, slug) {
  return sections?.find((section) => section.slug === slug) ?? findSection(slug);
}
