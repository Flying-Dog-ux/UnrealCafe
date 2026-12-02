/**
 * 无风之地 · 游戏厅宿主（画中版）
 *
 * 关键点：游戏和选单都画在挂画自己的 CanvasTexture 上，画框比例始终不变。
 *  - 点击挂画 → 镜头推到画前；
 *  - 画里的六盘卡带可以用方向键切换，Enter 插入；
 *  - 插入后，游戏画面只出现在画布内，周围仍然是咖啡馆；
 *  - 左下角的「键位映射」是网页界面，暂停 / 结算也画在画里；
 *  - 退出时把挂画原本的 SVG 画作贴回去。
 */

import { CafeGameEngine } from '../PaintingGameTo2D.js';
import { GameRouter, gameRouter } from '../registry.js';
import { Keymap, keyLabel, RESERVED_CODES } from '../keymap.js';
import { formatTime } from '../utils.js';
import { ArcadeMenuScene } from './MenuScene.js';
import { drawPauseOverlay, drawResultOverlay } from './overlays.js';
import './console.css';

const VIEW_MENU = 'menu';
const VIEW_GAME = 'game';

const node = (tag, className = '', html = null) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (html != null) element.innerHTML = html;
  return element;
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export class GameConsole {
  constructor({ app, scene, router = gameRouter, onClose = () => {}, reducedMotion = false } = {}) {
    this.app = app;
    this.scene = scene;
    this.router = router instanceof GameRouter ? router : new GameRouter(router);
    this.onClose = onClose;
    this.reducedMotion = Boolean(reducedMotion);

    this.root = null;
    this.chrome = null;
    this.backButton = null;
    this.keymapButton = null;
    this.chromeHint = null;
    this.keysheet = null;
    this.toastEl = null;

    this.isOpen = false;
    this.view = VIEW_MENU;
    this.modal = null; // null | 'pause' | 'result'
    this.selectedIndex = 0;
    this.columns = 3;
    this.keymaps = new Map();
    this.keymap = null;
    this.keymapGame = null;
    this.keymapOpen = false;
    this.keymapReturn = 'menu';
    this.capture = null;
    this.loadingGame = false;
    this.openToken = 0;
    this.resultDetail = null;

    this.screen = null;
    this.engine = null;
    this.menuScene = null;
    this.active = null;

    this._timers = { toast: 0, close: 0, result: 0 };
    this._boundKeyDown = (event) => this._onKeyDown(event);
    this._boundClick = (event) => this._onSceneClick(event);
    this._boundStageClear = (event) => this._handleStageClear(event.detail);
  }

  /* ═══════════════════════════════════════════════════════════════════════
     生命周期
     ═══════════════════════════════════════════════════════════════════════ */

  mount() {
    if (this.root) return this;
    this._buildDom();
    this.app.append(this.root);
    this.selectedIndex = Math.max(0, this.router.list().findIndex((game) => game.status === 'playable'));
    window.addEventListener('keydown', this._boundKeyDown);
    this.scene?.canvas?.addEventListener('click', this._boundClick);
    return this;
  }

  open() {
    this.mount();
    if (this.isOpen) return;
    const screen = this.scene?.createPaintingScreen?.({ width: 720 });
    if (!screen) {
      console.warn('[arcade] the painting has no surface to draw on');
      return false;
    }

    this.isOpen = true;
    this.openToken += 1;
    this.screen = screen;
    this.view = VIEW_MENU;
    this.modal = null;
    this.resultDetail = null;
    this.loadingGame = false;
    this.selectedIndex = Math.max(0, this.router.list().findIndex((game) => game.status === 'playable'));

    this.root.hidden = false;
    this.app.dataset.mode = 'arcade';
    this.scene?.setArcadeActive?.(true);
    this._lockBackground(true);
    this._hideKeysheet(false);
    this._updateChrome();
    this.announce('卡带架已亮起。用方向键换卡带，按 Enter 插入，按 Esc 回到咖啡馆。');

    this.engine = new CafeGameEngine({
      texture: screen.texture,
      designWidth: screen.width,
      designHeight: screen.height,
      background: '#150d08',
      maxDpr: 1,
    });
    this.engine.events.addEventListener('game:stage-clear', this._boundStageClear);

    this.menuScene = new ArcadeMenuScene({
      games: this.router.list(),
      getKeymap: (game) => this._keymapFor(game),
      reducedMotion: this.reducedMotion,
    });
    this.menuScene.setSelected(this.selectedIndex);
    this.engine.setScene(this.menuScene);
    this.engine.start();
    this.menuScene.preload(this.engine).catch(() => {});

    requestAnimationFrame(() => {
      if (this.isOpen) this.root.classList.add('is-visible');
    });
    return true;
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.openToken += 1;
    clearTimeout(this._timers.close);
    clearTimeout(this._timers.result);
    this._hideKeysheet(false);
    this.active = null;
    this.modal = null;

    if (this.engine) {
      this.engine.dispose();
      this.engine = null;
    }
    this.menuScene = null;
    this.screen?.restore?.();
    this.screen = null;

    this.root.classList.remove('is-visible');
    this.app.dataset.mode = 'overview';
    this.scene?.setArcadeActive?.(false);
    this._lockBackground(false);
    this.announce('挂画又变回了一幅画。');
    this._timers.close = window.setTimeout(() => {
      if (!this.isOpen) this.root.hidden = true;
    }, this.reducedMotion ? 0 : 260);
    this.onClose?.();
  }

  /* ═══════════════════════════════════════════════════════════════════════
     卡带 → 游戏
     ═══════════════════════════════════════════════════════════════════════ */

  selectedGame() {
    return this.router.list()[this.selectedIndex] ?? null;
  }

  setSelected(index, { announce = true } = {}) {
    const games = this.router.list();
    if (!games.length) return;
    const next = clamp(index, 0, games.length - 1);
    this.selectedIndex = next;
    this.menuScene?.setSelected(next);
    const game = games[next];
    if (announce && game) {
      this.announce(`${game.title}${game.status === 'playable' ? '，可以插入' : '，还在准备中'}。`);
    }
  }

  _moveSelection(direction) {
    const games = this.router.list();
    if (!games.length) return;
    const col = this.selectedIndex % this.columns;
    let next = this.selectedIndex;
    if (direction === 'left' && col > 0) next -= 1;
    else if (direction === 'right' && col < this.columns - 1 && this.selectedIndex + 1 < games.length) next += 1;
    else if (direction === 'up' && this.selectedIndex - this.columns >= 0) next -= this.columns;
    else if (direction === 'down' && this.selectedIndex + this.columns < games.length) next += this.columns;
    if (next !== this.selectedIndex) this.setSelected(next);
  }

  _activateSelected() {
    const game = this.selectedGame();
    if (!game) return;
    if (game.status !== 'playable') {
      this._toast(`《${game.title}》的卡带还在准备中——先把键位调好，等它开门。`);
      return;
    }
    this.startGame(game.id);
  }

  async startGame(gameId) {
    if (!this.isOpen || this.loadingGame || !this.engine) return;
    const game = this.router.get(gameId);
    if (!game) return;
    if (game.status !== 'playable' || typeof game.load !== 'function') {
      this._toast(`《${game.title}》还没写好。`);
      return;
    }

    const token = ++this.openToken;
    this.loadingGame = true;
    this.modal = null;
    this.menuScene?.setSelected(this.selectedIndex);
    this.menuScene?.setLoading(game.title);
    this._updateChrome();
    this.announce(`正在把《${game.title}》插入画里。`);

    try {
      const module = await this.router.load(gameId);
      if (!this.isOpen || token !== this.openToken) return;
      const scene = module.createScene?.({ console: this });
      if (!scene) throw new Error('[arcade] createScene returned nothing');

      const keymap = this._keymapFor(game);
      this.engine.setDesignResolution(this.screen.width, this.screen.height);
      this.engine.input.setBindings(keymap.toBindings());

      if (typeof scene.preload === 'function') await scene.preload(this.engine);
      if (!this.isOpen || token !== this.openToken) return;

      this.active = { id: game.id, game, scene, keymap };
      this.keymap = keymap;
      this.keymapGame = game;
      this.menuScene.setLoading('');
      this.view = VIEW_GAME;
      this.modal = null;
      this.engine.setScene(scene);
      if (!this.engine.isRunning) this.engine.resume();
      this.loadingGame = false;
      this._updateChrome();
      this.announce(`${game.title}开始。按 Esc 暂停。`);
    } catch (error) {
      console.error('[arcade] failed to start game', error);
      this.loadingGame = false;
      this.menuScene?.setLoading('');
      if (this.isOpen && token === this.openToken) {
        this._toast('这盘卡带暂时读不出来，先回到卡带架。');
        this.backToMenu();
      }
    }
  }

  backToMenu() {
    if (!this.isOpen || !this.engine) return;
    const wasPaused = !this.engine.isRunning;
    this.active = null;
    this.modal = null;
    this.resultDetail = null;
    this.view = VIEW_MENU;
    this.loadingGame = false;
    this.menuScene?.setLoading('');
    this.menuScene?.setSelected(this.selectedIndex);
    this.engine.setScene(this.menuScene);
    if (wasPaused) this.engine.resume();
    this._updateChrome();
    this.announce('卡带架又回来了。');
  }

  /* ═══════════════════════════════════════════════════════════════════════
     暂停 / 结算（画在画布上）
     ═══════════════════════════════════════════════════════════════════════ */

  pauseGame() {
    if (this.view !== VIEW_GAME || !this.active || this.modal) return;
    this.modal = 'pause';
    this.engine?.pause();
    this._paintPause();
    this._updateChrome();
    this.announce('已暂停。按 Esc 继续，M 返回选单。');
  }

  resumeGame() {
    if (this.modal !== 'pause' || this.view !== VIEW_GAME || !this.active) return;
    this.modal = null;
    this.engine?.resume();
    this._updateChrome();
    this.announce('继续游戏。');
  }

  _handleStageClear(detail) {
    if (!this.isOpen || !this.active || this.modal === 'result') return;
    this.resultDetail = detail;
    this.modal = 'result';
    clearTimeout(this._timers.result);
    this._timers.result = window.setTimeout(() => {
      if (!this.isOpen || this.modal !== 'result') return;
      this.engine?.pause();
      this._paintResult(detail);
      this._updateChrome();
    }, 0);
    this.announce(`第 ${detail.stage} 关通过，用时 ${detail.timeLabel}。按 Enter 下一关，R 重试，M 返回选单。`);
  }

  _nextStage() {
    if (!this.active || this.modal !== 'result') return;
    this.modal = null;
    this.active.scene.startNextStage?.();
    this.engine?.resume();
    this._updateChrome();
    this.announce('下一关开始。');
  }

  _retryStage() {
    if (!this.active || this.modal !== 'result') return;
    this.modal = null;
    this.active.scene.restartStage?.();
    this.engine?.resume();
    this._updateChrome();
    this.announce('本关重新开始。');
  }

  _paintPause() {
    const screen = this.screen;
    if (!screen) return;
    const ctx = screen.canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawPauseOverlay(ctx, {
      width: screen.canvas.width,
      height: screen.canvas.height,
      gameTitle: this.active?.game?.title ?? '无风之地',
      stage: this.active?.scene?.stage ?? 1,
      timeLabel: formatTime(this.active?.scene?.raceTime ?? 0),
      score: this.active?.scene?.score ?? 0,
      controlHint: this.active?.scene?.controlHint ?? '',
    });
    screen.texture.needsUpdate = true;
  }

  _paintResult(detail) {
    const screen = this.screen;
    if (!screen) return;
    const ctx = screen.canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawResultOverlay(ctx, {
      ...detail,
      width: screen.canvas.width,
      height: screen.canvas.height,
    });
    screen.texture.needsUpdate = true;
  }

  /* ═══════════════════════════════════════════════════════════════════════
     键位映射
     ═══════════════════════════════════════════════════════════════════════ */

  _keymapFor(game) {
    if (!game) return null;
    if (!this.keymaps.has(game.id)) {
      this.keymaps.set(game.id, new Keymap({ gameId: game.id, actions: game.actions ?? [] }));
    }
    return this.keymaps.get(game.id);
  }

  openKeymap(context = 'menu') {
    if (this.keymapOpen) return;
    const game = this.active?.game ?? this.selectedGame();
    if (!game) return;
    this.keymapGame = game;
    this.keymap = this._keymapFor(game);
    this.keymapReturn = context;
    this.keymapOpen = true;
    this.capture = null;

    if (context === 'pause' && this.view === VIEW_GAME && this.active) {
      if (this.modal === 'result') {
        this.keymapReturn = 'result';
      } else {
        if (!this.modal) {
          this.engine?.pause();
          this.modal = 'pause';
          this._paintPause();
        }
        this.keymapReturn = 'pause';
      }
    }

    this.keysheet.hidden = false;
    this.root.classList.add('is-keysheet');
    this._renderKeysheet();
    const title = this.keysheet.querySelector('#keysheet-title');
    if (title) title.textContent = `${game.title} · 键位映射`;
    this._updateChrome();
    requestAnimationFrame(() => {
      this.keysheet.querySelector('.keysheet__close')?.focus?.({ preventScroll: true });
    });
    this.announce(`正在设置${game.title}的键位。`);
  }

  closeKeymap() {
    if (!this.keymapOpen) return;
    this.keymapOpen = false;
    this.capture = null;
    this.keysheet.hidden = true;
    this.root.classList.remove('is-keysheet');
    if (this.keymapReturn === 'pause' && this.view === VIEW_GAME && this.active) {
      this.modal = 'pause';
      this._paintPause();
    } else if (this.keymapReturn === 'result' && this.view === VIEW_GAME && this.active) {
      this.modal = 'result';
      if (this.resultDetail) this._paintResult(this.resultDetail);
    }
    this._updateChrome();
    this.announce('键位映射已关闭。');
  }

  _renderKeysheet() {
    if (!this.keymap || !this.keysheet) return;
    const body = this.keysheet.querySelector('#keysheet-body');
    const game = this.keymapGame;
    const isPlayable = game?.status === 'playable';
    const meta = `
      <p class="keysheet__meta">
        ${isPlayable ? '改键会立即生效；游戏内默认键位不会被覆盖。' : '这一页还没开放，但键位可以提前改好，等它开门时就是你的习惯。'}
        <span>界面键 <kbd>TAB</kbd> / <kbd>ESC</kbd> 保留。</span>
      </p>
    `;

    const groups = this.keymap.groups
      .map((group) => {
        const rows = group.actions
          .map((action) => {
            const chips = this.keymap
              .codes(action.id)
              .map((code, slot) => {
                const capturing = this.capture?.actionId === action.id && this.capture?.slot === slot;
                return `<button class="key-chip${capturing ? ' is-capturing' : ''}" type="button"
                  data-key-action="${action.id}" data-key-slot="${slot}"
                  aria-label="修改「${action.label}」的第 ${slot + 1} 个键位，当前 ${keyLabel(code)}">
                  ${capturing ? '<span class="key-chip__dots">按下…</span>' : keyLabel(code)}
                </button>`;
              })
              .join('');
            return `
              <li class="keysheet__row ${this.capture?.actionId === action.id ? 'is-listening' : ''}">
                <span class="keysheet__action">
                  <b>${action.label}</b>
                  <em>${action.id}</em>
                </span>
                <span class="keysheet__chips">${chips || '<span class="key-chip key-chip--empty">未绑定</span>'}</span>
              </li>
            `;
          })
          .join('');
        return `
          <section class="keysheet__group">
            <h3>${group.name}</h3>
            <ul>${rows}</ul>
          </section>
        `;
      })
      .join('');

    body.innerHTML = meta + groups;
  }

  _applyKeymap() {
    if (!this.keymap) return;
    if (this.active && this.active.id === this.keymapGame?.id) {
      this.active.keymap = this.keymap;
      this.engine?.input.setBindings(this.keymap.toBindings());
      this.active.scene.refreshControlHint?.(this.engine);
    }
    this.menuScene?.setSelected(this.selectedIndex);
    this._updateChrome();
  }

  _bindCaptured(event) {
    if (!this.capture || !this.keymap) return;
    const { actionId, slot } = this.capture;
    const code = event.code;

    if (code === 'Escape') {
      this.capture = null;
      this._renderKeysheet();
      this.announce('已取消改键。');
      return;
    }
    if (!code || RESERVED_CODES.has(code)) {
      this._toast('Tab 和 Esc 留给界面，换一个键吧。');
      return;
    }

    const result = this.keymap.bind(actionId, code, slot);
    if (!result.ok) {
      this._toast(result.reason === 'reserved' ? '这个键留给界面。' : '这个键暂时不能绑定。');
      return;
    }
    this.capture = null;
    this._applyKeymap();
    this._renderKeysheet();
    const action = this.keymap.action(actionId);
    this._toast(`${action?.label ?? actionId} → ${keyLabel(code)}${result.swapped ? '（与另一个动作交换）' : ''}`);
    this.announce(`${action?.label ?? actionId} 已改为 ${keyLabel(code)}。`);
    requestAnimationFrame(() => {
      this.keysheet
        ?.querySelector(`[data-key-action="${actionId}"][data-key-slot="${slot}"]`)
        ?.focus?.({ preventScroll: true });
    });
  }

  /* ═══════════════════════════════════════════════════════════════════════
     键盘 / 鼠标
     ═══════════════════════════════════════════════════════════════════════ */

  _onKeyDown(event) {
    if (!this.isOpen) return;

    if (this.keymapOpen) {
      if (this.capture) {
        event.preventDefault();
        event.stopImmediatePropagation();
        this._bindCaptured(event);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.closeKeymap();
        return;
      }
      return;
    }

    if (event.key === 'Escape') {
      if (this.modal === 'pause') {
        event.preventDefault();
        this.resumeGame();
        return;
      }
      if (this.modal === 'result') {
        event.preventDefault();
        this.backToMenu();
        return;
      }
      if (this.view === VIEW_GAME) {
        event.preventDefault();
        this.pauseGame();
        return;
      }
      if (this.view === VIEW_MENU && !this.loadingGame) {
        event.preventDefault();
        this.close();
        return;
      }
      return;
    }

    if (this.loadingGame) return;

    if (this.modal === 'pause') {
      if (event.key === 'm' || event.key === 'M') {
        event.preventDefault();
        this.backToMenu();
      }
      return;
    }

    if (this.modal === 'result') {
      if (event.key === 'Enter') {
        event.preventDefault();
        this._nextStage();
      } else if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();
        this._retryStage();
      } else if (event.key === 'm' || event.key === 'M') {
        event.preventDefault();
        this.backToMenu();
      }
      return;
    }

    if (this.view === VIEW_MENU) {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        this._moveSelection(event.key.replace('Arrow', '').toLowerCase());
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this._activateSelected();
      }
      return;
    }

    // 游戏中：只接 Esc，其余按键归 CafeGameEngine 的 Input。
  }

  _onSceneClick(event) {
    if (!this.isOpen || this.view !== VIEW_MENU || this.keymapOpen || this.loadingGame) return;
    const uv = this.scene?.pickPaintingUv?.(event.clientX, event.clientY);
    if (!uv || !this.menuScene) return;
    const x = uv.x * this.screen.width;
    const y = uv.y * this.screen.height;
    const index = this.menuScene.pickCart?.(x, y, this.engine);
    if (index == null) return;
    if (index === this.selectedIndex) {
      if (this.selectedGame()?.status === 'playable') this.startGame(this.selectedGame().id);
      else this._toast(`《${this.selectedGame()?.title}》还在准备中。`);
    } else {
      this.setSelected(index);
    }
  }

  /* ═══════════════════════════════════════════════════════════════════════
     DOM / chrome
     ═══════════════════════════════════════════════════════════════════════ */

  _buildDom() {
    this.root = node('section', 'arcade');
    this.root.id = 'arcade-root';
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', '无风之地 · 卡带架');

    const grain = node('div', 'arcade__grain');
    grain.setAttribute('aria-hidden', 'true');

    const chrome = node('div', 'arcade__chrome');
    this.backButton = node(
      'button',
      'arcade-btn arcade-chrome__back',
      '<span aria-hidden="true">←</span> <span data-label>返回全景</span> <kbd>ESC</kbd>',
    );
    this.backButton.type = 'button';
    this.backButton.id = 'arcade-back';
    this.keymapButton = node(
      'button',
      'arcade-btn arcade-chrome__keys',
      `<span class="arcade-chrome__key-icon" aria-hidden="true">
        <svg viewBox="0 0 20 20" fill="none"><rect x="2.2" y="5" width="15.6" height="10" rx="1.8" stroke="currentColor" stroke-width="1.1"/><path d="M5 8h1M8 8h1M11 8h1M14 8h1M6 11.5h8" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>
      </span> 键位映射`,
    );
    this.keymapButton.type = 'button';
    this.keymapButton.id = 'arcade-keymap';
    this.chromeHint = node('p', 'arcade-chrome__hint');
    chrome.append(this.backButton, this.keymapButton, this.chromeHint);
    this.chrome = chrome;

    this.keysheet = node('div', 'keysheet');
    this.keysheet.hidden = true;
    this.keysheet.innerHTML = `
      <div class="keysheet__scrim" data-keysheet-close></div>
      <div class="keysheet__panel" role="dialog" aria-modal="true" aria-labelledby="keysheet-title">
        <header class="keysheet__head">
          <div>
            <p class="keysheet__eyebrow">KEY BINDINGS · 键位映射</p>
            <h2 class="keysheet__title" id="keysheet-title">键位</h2>
            <p class="keysheet__sub">点击一个键，然后按下新键。Esc 取消；Tab / Esc 留给界面。</p>
          </div>
          <button class="keysheet__close" type="button" data-keysheet-close aria-label="关闭键位映射">×</button>
        </header>
        <div class="keysheet__body" id="keysheet-body"></div>
        <footer class="keysheet__foot">
          <button class="arcade-btn arcade-btn--quiet" type="button" data-keysheet-reset>恢复默认</button>
          <button class="arcade-btn arcade-btn--primary" type="button" data-keysheet-done>完成</button>
        </footer>
      </div>
    `;

    this.toastEl = node('div', 'arcade-toast');
    this.toastEl.setAttribute('role', 'status');
    this.toastEl.setAttribute('aria-live', 'polite');

    this.root.append(grain, chrome, this.keysheet, this.toastEl);

    this.backButton.addEventListener('click', () => this._onBack());
    this.keymapButton.addEventListener('click', () => {
      if (this.keymapOpen) this.closeKeymap();
      else if (this.view === VIEW_GAME) this.openKeymap(this.modal === 'result' ? 'result' : 'pause');
      else this.openKeymap('menu');
    });

    this.keysheet.addEventListener('click', (event) => {
      if (event.target.closest?.('[data-keysheet-close]') || event.target.closest?.('[data-keysheet-done]')) {
        this.closeKeymap();
        return;
      }
      if (event.target.closest?.('[data-keysheet-reset]')) {
        this.keymap?.reset();
        this._applyKeymap();
        this._renderKeysheet();
        this._toast('已恢复这一盘卡带的默认键位');
        return;
      }
      const chip = event.target.closest?.('[data-key-action]');
      if (chip) {
        this.capture = { actionId: chip.dataset.keyAction, slot: Number(chip.dataset.keySlot) || 0 };
        this._renderKeysheet();
      }
    });
  }

  _onBack() {
    if (this.loadingGame) return;
    if (this.view === VIEW_GAME) this.backToMenu();
    else this.close();
  }

  _updateChrome() {
    if (!this.backButton) return;
    const label = this.backButton.querySelector('[data-label]');
    const inGame = this.view === VIEW_GAME;
    if (label) label.textContent = inGame ? '返回选单' : '返回全景';
    let hint;
    if (this.modal === 'pause') hint = 'ESC 继续 · M 返回选单 · 左下角可改键';
    else if (this.modal === 'result') hint = 'ENTER 下一关 · R 重试 · M 返回选单';
    else if (inGame) hint = this.active?.scene?.controlHint || 'W / ↑ 油门 · S / ↓ 刹车 · SPACE 跳跃 · ESC 暂停';
    else hint = '↑↓←→ 换卡带 · ENTER 插入 · ESC 回到咖啡馆';
    this.chromeHint.textContent = hint;
    this.keymapButton.disabled = this.loadingGame;
  }

  _lockBackground(locked) {
    // 注意：不能把 #scene-root 设成 inert。inert 会连鼠标命中一起关掉，
    // 而画里的卡带正是靠 raycast 命中挂画来点击的。
    // 只锁住 HUD，并把 3D canvas 从 Tab 顺序里拿开。
    for (const selector of ['.hud--top', '.hud--bottom']) {
      const element = document.querySelector(selector);
      if (element) element.inert = locked;
    }
    const canvas = this.scene?.canvas;
    if (canvas) {
      if (locked) {
        this._sceneTabIndex = canvas.tabIndex;
        canvas.tabIndex = -1;
      } else {
        canvas.tabIndex = this._sceneTabIndex ?? 0;
      }
    }
  }

  _hideKeysheet(animate = true) {
    this.capture = null;
    this.keymapOpen = false;
    if (this.keysheet) this.keysheet.hidden = true;
    this.root?.classList.remove('is-keysheet');
    if (!animate) this.keysheet?.classList.remove('is-visible');
  }

  _toast(text, duration = 2400) {
    if (!this.toastEl) return;
    clearTimeout(this._timers.toast);
    this.toastEl.textContent = text;
    this.toastEl.classList.add('is-visible');
    this._timers.toast = window.setTimeout(() => {
      this.toastEl.classList.remove('is-visible');
    }, duration);
  }

  announce(text) {
    const live = document.getElementById('live-region');
    if (live) live.textContent = text;
  }

  getState() {
    return {
      isOpen: this.isOpen,
      view: this.view,
      modal: this.modal,
      keymapOpen: this.keymapOpen,
      selected: this.selectedGame()?.id ?? null,
      active: this.active?.id ?? null,
      stage: this.active?.scene?.stage ?? null,
      state: this.active?.scene?.state ?? null,
      score: this.active?.scene?.score ?? null,
      kartX: this.active?.scene?.kart?.x ?? null,
      screen: this.screen ? { width: this.screen.width, height: this.screen.height } : null,
      keymap: this.keymap?.toBindings() ?? null,
    };
  }
}
