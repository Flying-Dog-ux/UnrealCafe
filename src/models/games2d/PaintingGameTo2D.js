/*
 * ─────────────────────────────────────────────────────────────────────────────
 *  无风之地 · 2D 游戏引擎
 *  PaintingGameTo2D.js
 *
 *  最初由 Caster(magician) Li 与他的助手 DEEPSEEK 写下；
 *  现在它仍然是「挂画里的游戏机」的底层：一只 canvas、一条固定步长的循环、
 *  一个动作化的输入层，以及足够小的场景 / 实体 / 对象池。
 *
 *  设计约束（给未来的飞机大战、魂斗罗、俄罗斯方块、逆转裁判、东方 project）：
 *  - 游戏逻辑只读动作名（throttle / jump / shoot），不读物理键位；
 *    键位映射由 keymap.js 与底部「键位映射」面板负责，默认键位永远可用。
 *  - 固定 1/60 步长，切后台回来不会物理爆炸。
 *  - 设计分辨率与画布分辨率解耦，画布任意尺寸都居中留边。
 *  - Scene 只负责 update / render；暂停、菜单、键位面板属于宿主（GameConsole）。
 *  - 音频、存档、关卡数据都不塞进引擎，未来按需加在游戏目录里。
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { clamp, lerp, damp, wrap, TAU } from './utils.js';

/* ═══════════════════════════════════════════════════════════════════════════
   1 · 输入管理器
   ═══════════════════════════════════════════════════════════════════════════ */

const FORM_TAGS = /^(INPUT|TEXTAREA|SELECT)$/;

/**
 * Keyboard + mouse input, expressed in game actions.
 *
 *   input.isDown('throttle')
 *   input.pressed('jump')          // true for one simulation step
 *   input.axis('left', 'right')    // -1 / 0 / 1
 *   input.vector('up', 'down', 'left', 'right')
 *   input.mouse.x / input.mouse.y  // design-space coordinates
 *   input.mouse.clicked            // one-frame click flag
 *
 * Raw `keys` / `keysPressed` are kept for debugging and compatibility, but game
 * code should prefer actions so that rebinding keeps working.
 */
export class Input {
  constructor() {
    this.keys = Object.create(null);
    this.keysPressed = Object.create(null);
    this.keysReleased = Object.create(null);

    this.mouse = {
      x: 0,
      y: 0,
      down: false,
      clicked: false,
      released: false,
      inside: false,
      button: -1,
    };

    this.enabled = true;
    this._attached = false;
    this._pointerTarget = null;
    this._viewportProvider = null;

    this._codeToActions = new Map();
    this._actionCodes = new Map();
    this._actionDown = new Set();
    this._actionPressed = new Set();
    this._actionReleased = new Set();

    this._boundKeyDown = (event) => this._onKeyDown(event);
    this._boundKeyUp = (event) => this._onKeyUp(event);
    this._boundBlur = () => this.clear();
    this._boundPointerMove = (event) => this._onPointerMove(event);
    this._boundPointerDown = (event) => this._onPointerDown(event);
    this._boundPointerUp = (event) => this._onPointerUp(event);
    this._boundPointerLeave = () => {
      this.mouse.inside = false;
    };
  }

  /**
   * Attach listeners. Call with the canvas so mouse coordinates can be mapped;
   * keyboard listeners still live on window so the game works without focus.
   */
  attach(pointerTarget = null) {
    if (pointerTarget) this._pointerTarget = pointerTarget;
    if (this._attached) return;
    this._attached = true;
    window.addEventListener('keydown', this._boundKeyDown, { passive: false });
    window.addEventListener('keyup', this._boundKeyUp);
    window.addEventListener('blur', this._boundBlur);
    document.addEventListener('visibilitychange', this._boundBlur);

    if (this._pointerTarget) {
      this._pointerTarget.addEventListener('pointermove', this._boundPointerMove, { passive: true });
      this._pointerTarget.addEventListener('pointerdown', this._boundPointerDown);
      window.addEventListener('pointerup', this._boundPointerUp);
      this._pointerTarget.addEventListener('pointerleave', this._boundPointerLeave);
    }
  }

  detach() {
    if (!this._attached) return;
    this._attached = false;
    window.removeEventListener('keydown', this._boundKeyDown);
    window.removeEventListener('keyup', this._boundKeyUp);
    window.removeEventListener('blur', this._boundBlur);
    document.removeEventListener('visibilitychange', this._boundBlur);
    window.removeEventListener('pointerup', this._boundPointerUp);
    if (this._pointerTarget) {
      this._pointerTarget.removeEventListener('pointermove', this._boundPointerMove);
      this._pointerTarget.removeEventListener('pointerdown', this._boundPointerDown);
      this._pointerTarget.removeEventListener('pointerleave', this._boundPointerLeave);
    }
    this.clear();
  }

  /** Give the input a way to translate client pixels into design coordinates. */
  setViewportProvider(provider) {
    this._viewportProvider = provider;
  }

  /**
   * Bind action names to arrays of KeyboardEvent.code values.
   * `{ jump: ['Space'], throttle: ['KeyW', 'ArrowUp'] }`
   */
  setBindings(bindings) {
    this._codeToActions.clear();
    this._actionCodes.clear();

    const entries =
      bindings instanceof Map
        ? [...bindings.entries()]
        : Object.entries(bindings ?? {});

    for (const [action, codes] of entries) {
      const list = (Array.isArray(codes) ? codes : [codes]).filter(
        (code) => typeof code === 'string' && code.length > 0,
      );
      if (!list.length) continue;
      this._actionCodes.set(action, list);
      for (const code of list) {
        if (!this._codeToActions.has(code)) this._codeToActions.set(code, new Set());
        this._codeToActions.get(code).add(action);
      }
    }

    // Drop pressed state for actions that just got unbound.
    for (const action of [...this._actionDown]) {
      if (!this._actionCodes.has(action)) this._actionDown.delete(action);
    }
  }

  /** Keys currently assigned to an action (for HUD hints). */
  codesFor(action) {
    return this._actionCodes.get(action) ?? [];
  }

  isDown(action) {
    return this._actionDown.has(action);
  }

  /** True for exactly one simulation step after the action went down. */
  pressed(action) {
    return this._actionPressed.has(action);
  }

  released(action) {
    return this._actionReleased.has(action);
  }

  anyDown(actions) {
    for (const action of actions) if (this._actionDown.has(action)) return true;
    return false;
  }

  anyPressed(actions) {
    for (const action of actions) if (this._actionPressed.has(action)) return true;
    return false;
  }

  axis(negative, positive) {
    return (this.isDown(positive) ? 1 : 0) - (this.isDown(negative) ? 1 : 0);
  }

  vector(up, down, left, right) {
    return {
      x: this.axis(left, right),
      y: this.axis(up, down),
    };
  }

  /** Raw key state, mostly for debug overlays. */
  down(code) {
    return Boolean(this.keys[code]);
  }

  pressedCode(code) {
    return Boolean(this.keysPressed[code]);
  }

  /** Forget everything (window blur / pause). */
  clear() {
    this.keys = Object.create(null);
    this.keysPressed = Object.create(null);
    this.keysReleased = Object.create(null);
    this._actionDown.clear();
    this._actionPressed.clear();
    this._actionReleased.clear();
    this.mouse.down = false;
    this.mouse.clicked = false;
    this.mouse.released = false;
  }

  /** Run at the end of each fixed update: clear one-shot flags. */
  lateUpdate() {
    this.keysPressed = Object.create(null);
    this.keysReleased = Object.create(null);
    this._actionPressed.clear();
    this._actionReleased.clear();
    this.mouse.clicked = false;
    this.mouse.released = false;
  }

  _onKeyDown(event) {
    if (!this.enabled) return;
    const target = event.target;
    if (target instanceof HTMLElement && (FORM_TAGS.test(target.tagName) || target.isContentEditable)) return;

    const code = event.code;
    if (!code) return;

    const actions = this._codeToActions.get(code);
    const shouldPrevent =
      (actions && actions.size > 0) ||
      code === 'Space' ||
      code.startsWith('Arrow');
    // Don't fight browser shortcuts (Ctrl+R, Cmd+W…). Shift is a legit binding.
    const commandKey = event.ctrlKey || event.metaKey || event.altKey;
    if (shouldPrevent && !commandKey) event.preventDefault();
    if (commandKey) return;

    if (!this.keys[code]) {
      this.keysPressed[code] = true;
      if (actions) {
        for (const action of actions) {
          if (!this._actionDown.has(action)) this._actionPressed.add(action);
        }
      }
    }

    this.keys[code] = true;
    if (actions) for (const action of actions) this._actionDown.add(action);
  }

  _onKeyUp(event) {
    const code = event.code;
    if (!code) return;
    this.keys[code] = false;
    this.keysReleased[code] = true;

    const actions = this._codeToActions.get(code);
    if (!actions) return;
    for (const action of actions) {
      const codes = this._actionCodes.get(action) ?? [];
      const stillDown = codes.some((other) => this.keys[other]);
      if (!stillDown) {
        this._actionDown.delete(action);
        this._actionReleased.add(action);
      }
    }
  }

  _pointerPosition(event) {
    const target = this._pointerTarget;
    if (!target) return null;
    const rect = target.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const px = ((event.clientX - rect.left) / rect.width) * target.width;
    const py = ((event.clientY - rect.top) / rect.height) * target.height;
    const viewport = this._viewportProvider?.();
    if (!viewport || !viewport.scale) return { x: px, y: py };
    return {
      x: (px - viewport.x) / viewport.scale,
      y: (py - viewport.y) / viewport.scale,
    };
  }

  _onPointerMove(event) {
    const point = this._pointerPosition(event);
    if (!point) return;
    this.mouse.x = point.x;
    this.mouse.y = point.y;
    this.mouse.inside = true;
  }

  _onPointerDown(event) {
    const point = this._pointerPosition(event);
    if (point) {
      this.mouse.x = point.x;
      this.mouse.y = point.y;
    }
    this.mouse.down = true;
    this.mouse.clicked = true;
    this.mouse.button = event.button ?? 0;
    this.mouse.inside = true;
  }

  _onPointerUp(event) {
    if (!this.mouse.down) return;
    this.mouse.down = false;
    this.mouse.released = true;
    this.mouse.button = event.button ?? 0;
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
   2 · 基础实体（Entity）
   ═══════════════════════════════════════════════════════════════════════════ */

export class Entity {
  constructor(x = 0, y = 0, w = 10, h = 10) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.vx = 0;
    this.vy = 0;
    this.active = true;
    this.tags = [];
  }

  update(dt, engine) {}

  render(ctx, engine) {}

  /** AABB rectangle collision. */
  intersects(other) {
    return (
      this.x < other.x + other.w &&
      this.x + this.w > other.x &&
      this.y < other.y + other.h &&
      this.y + this.h > other.y
    );
  }

  distanceTo(other) {
    const dx = this.x + this.w / 2 - (other.x + other.w / 2);
    const dy = this.y + this.h / 2 - (other.y + other.h / 2);
    return Math.hypot(dx, dy);
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
   3 · 对象池（Object Pool）—— 弹幕游戏的关键
   ═══════════════════════════════════════════════════════════════════════════ */

export class ObjectPool {
  constructor(factoryFn, initialSize = 50) {
    this.factoryFn = factoryFn;
    this.pool = [];
    for (let i = 0; i < initialSize; i += 1) {
      const obj = this.factoryFn();
      obj.active = false;
      this.pool.push(obj);
    }
  }

  spawn(...args) {
    let obj = this.pool.find((item) => !item.active);
    if (!obj) {
      obj = this.factoryFn();
      this.pool.push(obj);
    }
    obj.active = true;
    obj.init?.(...args);
    return obj;
  }

  /** Mark everything inactive and let the GC keep the objects. */
  clear() {
    for (const item of this.pool) item.active = false;
  }

  forEachActive(fn) {
    for (const item of this.pool) if (item.active) fn(item);
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
   4 · 场景（Scene）
   ═══════════════════════════════════════════════════════════════════════════ */

export class Scene {
  constructor() {
    this.entities = [];
    this.bgColor = '#1a1a24';
    this.name = 'scene';
  }

  enter(engine) {}

  exit(engine) {}

  update(dt, engine) {
    for (const entity of this.entities) {
      if (entity.active) entity.update(dt, engine);
    }
    this.entities = this.entities.filter((entity) => entity.active);
  }

  render(ctx, engine) {
    ctx.fillStyle = this.bgColor;
    ctx.fillRect(0, 0, engine.designWidth, engine.designHeight);
    for (const entity of this.entities) {
      if (entity.active) entity.render(ctx, engine);
    }
  }

  /** Optional hooks the host / engine call when useful. */
  resize(engine) {}

  pause(engine) {}

  resume(engine) {}

  add(entity) {
    this.entities.push(entity);
    return entity;
  }

  remove(entity) {
    entity.active = false;
  }

  clear() {
    for (const entity of this.entities) entity.active = false;
    this.entities.length = 0;
  }

  findByTag(tag) {
    return this.entities.filter((entity) => entity.active && entity.tags.includes(tag));
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
   5 · 引擎主体
   ═══════════════════════════════════════════════════════════════════════════ */

export class CafeGameEngine {
  /**
   * New API:
   *   new CafeGameEngine({ canvas, designWidth: 1280, designHeight: 720 })
   *
   * Legacy API (kept because the first prototype used it):
   *   new CafeGameEngine(width, height, texture)
   * `texture` is a THREE.CanvasTexture; the engine paints into its image and
   * marks it dirty, so a game can be projected straight onto the 3D painting.
   */
  constructor(options = {}) {
    if (typeof options === 'number') {
      const [designWidth, designHeight, texture] = arguments;
      options = { designWidth, designHeight, texture };
    }

    this.texture = options.texture ?? null;
    this.canvas = options.canvas ?? this.texture?.image ?? null;
    if (!this.canvas) throw new Error('[uc-games] CafeGameEngine needs a canvas or a THREE.CanvasTexture');
    this.ctx = this.canvas.getContext('2d');
    if (!this.ctx) throw new Error('[uc-games] 2D canvas context unavailable');

    this.width = this.canvas.width;
    this.height = this.canvas.height;
    this.designWidth = options.designWidth ?? this.width ?? 800;
    this.designHeight = options.designHeight ?? this.height ?? 600;
    this.background = options.background ?? '#1a1512';
    this.smoothing = options.smoothing ?? true;
    this.maxDpr = options.maxDpr ?? 2;

    this.input = new Input();
    this.input.setViewportProvider(() => this.viewport);

    this.assets = new Map();
    this.events = new EventTarget();
    this.viewport = { x: 0, y: 0, w: this.width, h: this.height, scale: 1 };

    this.currentScene = null;
    this.isRunning = false;
    this.isPaused = false;
    this.elapsed = 0;

    this.timeStep = options.timeStep ?? 1 / 60;
    this.accumulator = 0;
    this.lastTime = 0;
    this.maxFrameTime = 0.1;

    this.frame = 0;
    this._raf = 0;
    this._boundLoop = (time) => this._loop(time);
    this._disposed = false;

    this._boundResize = () => this.resize();
    if (!this.texture) window.addEventListener('resize', this._boundResize);

    this.resize();
  }

  /* ── canvas / viewport ─────────────────────────────────────────────── */

  setCanvas(canvas) {
    if (!canvas || canvas === this.canvas) return;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input.detach();
    this.input.attach(canvas);
    this.resize();
  }

  setDesignResolution(width, height) {
    this.designWidth = Math.max(1, width);
    this.designHeight = Math.max(1, height);
    this.resize();
  }

  /** Size the backing store from the CSS box, keeping the design letterbox. */
  resize() {
    if (!this.canvas) return;
    if (this.texture) {
      this.width = this.canvas.width;
      this.height = this.canvas.height;
    } else {
      const rect = this.canvas.getBoundingClientRect();
      const parent = this.canvas.parentElement;
      const cssWidth = rect.width || parent?.clientWidth || 1280;
      const cssHeight = rect.height || parent?.clientHeight || 720;
      const dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);
      const width = Math.max(1, Math.round(cssWidth * dpr));
      const height = Math.max(1, Math.round(cssHeight * dpr));
      if (this.canvas.width !== width) this.canvas.width = width;
      if (this.canvas.height !== height) this.canvas.height = height;
      this.width = width;
      this.height = height;
    }
    this._updateViewport();
    this.currentScene?.resize?.(this);
  }

  _updateViewport() {
    const canvasAspect = this.width / this.height;
    const designAspect = this.designWidth / this.designHeight;

    if (canvasAspect > designAspect) {
      this.viewport.h = this.height;
      this.viewport.w = this.height * designAspect;
      this.viewport.x = (this.width - this.viewport.w) / 2;
      this.viewport.y = 0;
    } else {
      this.viewport.w = this.width;
      this.viewport.h = this.width / designAspect;
      this.viewport.x = 0;
      this.viewport.y = (this.height - this.viewport.h) / 2;
    }
    this.viewport.scale = this.viewport.w / this.designWidth;
  }

  /* ── scenes / lifecycle ────────────────────────────────────────────── */

  setScene(scene) {
    if (this.currentScene === scene) return;
    this.currentScene?.exit?.(this);
    this.currentScene = scene ?? null;
    this.accumulator = 0;
    this.elapsed = 0;
    this.currentScene?.enter?.(this);
    this.currentScene?.resize?.(this);
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.isPaused = false;
    this.input.attach(this.canvas);
    this.lastTime = performance.now();
    this.accumulator = 0;
    this._raf = requestAnimationFrame(this._boundLoop);
  }

  pause() {
    if (!this.isRunning) return;
    this.isRunning = false;
    this.isPaused = true;
    cancelAnimationFrame(this._raf);
    this._raf = 0;
    this.input.detach();
    this.currentScene?.pause?.(this);
  }

  resume() {
    if (this.isRunning || !this.currentScene) return;
    this.isRunning = true;
    this.isPaused = false;
    this.lastTime = performance.now();
    this.accumulator = 0;
    this.input.attach(this.canvas);
    this.currentScene?.resume?.(this);
    this._raf = requestAnimationFrame(this._boundLoop);
  }

  /** Stop for good and detach the active scene. */
  stop() {
    this.isRunning = false;
    this.isPaused = false;
    cancelAnimationFrame(this._raf);
    this._raf = 0;
    this.input.detach();
    const scene = this.currentScene;
    this.currentScene = null;
    scene?.exit?.(this);
    this.accumulator = 0;
  }

  /* ── assets ────────────────────────────────────────────────────────── */

  loadImage(url) {
    if (!url) return Promise.reject(new Error('[uc-games] missing image url'));
    if (this.assets.has(url)) return this.assets.get(url);
    const promise = new Promise((resolve, reject) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`[uc-games] failed to load ${url}`));
      image.src = url;
    });
    this.assets.set(url, promise);
    return promise;
  }

  /** Load a map of `{ key: url }` and return `{ key: Image }`. */
  async loadImages(map) {
    const entries = Object.entries(map);
    const images = await Promise.all(entries.map(([, url]) => this.loadImage(url)));
    return Object.fromEntries(entries.map(([key], index) => [key, images[index]]));
  }

  /* ── loop ──────────────────────────────────────────────────────────── */

  _loop(time) {
    if (!this.isRunning) return;
    this._raf = requestAnimationFrame(this._boundLoop);

    let delta = (time - this.lastTime) / 1000;
    this.lastTime = time;
    if (!Number.isFinite(delta) || delta < 0) delta = 0;
    if (delta > this.maxFrameTime) delta = this.maxFrameTime;
    this.elapsed += delta;

    this.accumulator += delta;
    let steps = 0;
    while (this.accumulator >= this.timeStep && steps < 5) {
      const scene = this.currentScene;
      if (!scene) break;
      scene.update(this.timeStep, this);
      this.input.lateUpdate();
      this.accumulator -= this.timeStep;
      steps += 1;
    }
    if (steps >= 5) this.accumulator = 0;

    this.render();
    this.frame += 1;
  }

  render() {
    if (!this.ctx) return;
    const { ctx } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = this.background;
    ctx.fillRect(0, 0, this.width, this.height);

    const scene = this.currentScene;
    if (scene) {
      ctx.save();
      ctx.translate(this.viewport.x, this.viewport.y);
      ctx.scale(this.viewport.scale, this.viewport.scale);
      ctx.imageSmoothingEnabled = this.smoothing;
      scene.render(ctx, this);
      ctx.restore();
    }

    if (this.texture) this.texture.needsUpdate = true;
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    this.stop();
    window.removeEventListener('resize', this._boundResize);
    this.assets.clear();
  }
}

export { clamp, lerp, damp, wrap, TAU };
