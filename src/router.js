import { findSection } from './data/sections.js';

const ROUTES = new Set(['ideas', 'sorting', 'wish', 'collection']);

function normalizePath(pathname) {
  let path = pathname.replace(/\/+$/, '');
  if (!path) return '/';
  if (!path.startsWith('/')) path = `/${path}`;
  return path;
}

export function slugFromPath(pathname) {
  const path = normalizePath(pathname);
  if (path === '/') return null;
  const slug = path.slice(1).split('/')[0];
  return ROUTES.has(slug) ? slug : null;
}

/**
 * Tiny History-API router for the four sub pages. The 3D café is a single
 * route; each page is code-split and mounted into #page-root.
 */
export class AppRouter {
  constructor({ pageRoot, sections, onEnter, onLeave, getSections }) {
    this.pageRoot = pageRoot;
    this.sections = sections;
    this.onEnter = onEnter;
    this.onLeave = onLeave;
    this.getSections = getSections;

    this.currentSlug = null;
    this.mounted = null;
    this.started = false;

    this._onPopState = () => this._sync();
    this._onDocumentClick = (event) => {
      if (event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      const home = event.target.closest?.('a[data-route-home]');
      if (home) {
        event.preventDefault();
        this.navigate(null);
        return;
      }
      const routeLink = event.target.closest?.('a[data-route]');
      if (!routeLink) return;
      const slug = routeLink.dataset.route;
      if (!ROUTES.has(slug)) return;
      event.preventDefault();
      this.navigate(slug);
    };
  }

  get currentSection() {
    return this.currentSlug ? findSectionIn(this.getSections?.() ?? this.sections, this.currentSlug) : null;
  }

  start() {
    if (this.started) return;
    this.started = true;
    window.addEventListener('popstate', this._onPopState);
    document.addEventListener('click', this._onDocumentClick);
    this._sync({ initial: true });
  }

  navigate(slug, { replace = false } = {}) {
    const path = slug ? `/${slug}` : '/';
    if (normalizePath(window.location.pathname) === path) {
      this._sync();
      return;
    }
    if (replace) window.history.replaceState({ slug }, '', path);
    else window.history.pushState({ slug }, '', path);
    this._sync();
  }

  backToCafe() {
    this.navigate(null);
  }

  async _sync({ initial = false } = {}) {
    const slug = slugFromPath(window.location.pathname);
    if (!slug) {
      await this._leavePage();
      if (normalizePath(window.location.pathname) !== '/') {
        window.history.replaceState({ slug: null }, '', '/');
      }
      if (!initial || !this.currentSlug) this.currentSlug = null;
      return;
    }

    const sections = this.getSections?.() ?? this.sections ?? [];
    const section = findSectionIn(sections, slug);
    if (!section) {
      this.navigate(null, { replace: true });
      return;
    }
    if (slug === this.currentSlug && this.mounted) return;

    await this._leavePage({ silent: true });
    this.currentSlug = slug;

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

    this.onEnter?.(slug, section);
    const context = {
      section,
      sections,
      backToCafe: () => this.backToCafe(),
      navigate: (nextSlug) => this.navigate(nextSlug),
      reducedMotion:
        typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    };

    const page = pages.mountSectionPage(slug, this.pageRoot, context);
    this.mounted = page?.destroy ? page : null;
    this.pageRoot.focus?.({ preventScroll: true });
    this._announce(`已进入${section.title}，${section.tagline}`);
  }

  async _leavePage({ silent = false } = {}) {
    if (!this.currentSlug) return;
    this.mounted?.destroy?.();
    this.mounted = null;
    this.pageRoot.replaceChildren();
    this.currentSlug = null;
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
