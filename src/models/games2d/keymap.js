/**
 * 键位映射 · 默认键位 + 玩家覆盖
 *
 * 默认键位写在每个游戏的 manifest 里，永远不会被改写；这里只保存「玩家
 * 在这一台机器上改过什么」。localStorage 里的格式是：
 *
 *   { version: 1, games: { kart: { throttle: ['KeyW', 'ArrowUp'], … } } }
 *
 * 每个动作可以有多把键（比如 W 和 ↑ 都是油门）；面板里每一把都能单独改。
 */

export const KEYMAP_STORAGE_KEY = 'uc.games.keymap.v1';
export const KEYMAP_VERSION = 1;

/** Keys the console itself needs; a game cannot steal them from the UI. */
export const RESERVED_CODES = new Set(['Escape', 'Tab']);

const CODE_LABELS = {
  Space: '空格',
  Enter: 'Enter',
  Backspace: '退格',
  Delete: 'Del',
  Insert: 'Ins',
  Home: 'Home',
  End: 'End',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  ShiftLeft: '左Shift',
  ShiftRight: '右Shift',
  ControlLeft: '左Ctrl',
  ControlRight: '右Ctrl',
  AltLeft: '左Alt',
  AltRight: '右Alt',
  MetaLeft: '左Win',
  MetaRight: '右Win',
  CapsLock: 'Caps',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  NumpadAdd: '小键盘+',
  NumpadSubtract: '小键盘-',
  NumpadMultiply: '小键盘*',
  NumpadDivide: '小键盘/',
  NumpadEnter: '小键盘Enter',
  NumpadDecimal: '小键盘.',
  Numpad0: '小键盘0',
  Numpad1: '小键盘1',
  Numpad2: '小键盘2',
  Numpad3: '小键盘3',
  Numpad4: '小键盘4',
  Numpad5: '小键盘5',
  Numpad6: '小键盘6',
  Numpad7: '小键盘7',
  Numpad8: '小键盘8',
  Numpad9: '小键盘9',
};

/** Human label for a KeyboardEvent.code. */
export function keyLabel(code) {
  if (!code) return '—';
  if (CODE_LABELS[code]) return CODE_LABELS[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return code.replace('Numpad', '小键盘');
  if (code.startsWith('F') && /^F\d{1,2}$/.test(code)) return code;
  return code;
}

export function keyLabels(codes) {
  return (codes ?? []).map(keyLabel);
}

/** `{ actionId: [default codes] }` from a manifest's action list. */
export function defaultsFromActions(actions) {
  const defaults = {};
  for (const action of actions ?? []) {
    const codes = (action.defaults ?? []).filter(Boolean);
    defaults[action.id] = codes.length ? [...new Set(codes)] : [];
  }
  return defaults;
}

function cloneBindings(bindings) {
  const copy = {};
  for (const [action, codes] of Object.entries(bindings ?? {})) copy[action] = [...codes];
  return copy;
}

function storageAvailable() {
  try {
    const probe = '__uc_keymap_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

/**
 * Persistent, per-game key bindings.
 *
 *   const keymap = new Keymap({ gameId: 'kart', actions: manifest.actions });
 *   engine.input.setBindings(keymap.toBindings());
 *   keymap.bind('jump', 'KeyJ');
 */
export class Keymap {
  constructor({ gameId, actions = [], storage = null } = {}) {
    this.gameId = gameId || 'unknown';
    this.actions = (actions ?? []).map((action) => ({
      id: action.id,
      label: action.label ?? action.id,
      group: action.group ?? '操作',
      hint: action.hint ?? '',
      defaults: [...(action.defaults ?? [])],
    }));
    this.groups = [];
    for (const action of this.actions) {
      let group = this.groups.find((item) => item.name === action.group);
      if (!group) {
        group = { name: action.group, actions: [] };
        this.groups.push(group);
      }
      group.actions.push(action);
    }

    this.defaults = defaultsFromActions(this.actions);
    this._storage = storage ?? (typeof window !== 'undefined' && storageAvailable() ? window.localStorage : null);
    this.bindings = this._read();
  }

  get actionIds() {
    return this.actions.map((action) => action.id);
  }

  action(actionId) {
    return this.actions.find((item) => item.id === actionId) ?? null;
  }

  codes(actionId) {
    return this.bindings[actionId] ?? [];
  }

  primary(actionId) {
    return this.codes(actionId)[0] ?? null;
  }

  labels(actionId) {
    return keyLabels(this.codes(actionId));
  }

  /** One-line hint, e.g. `W / ↑ 油门 · S / ↓ 刹车`. Used by the chrome. */
  hint(maxActions = 4) {
    return this.actions
      .filter((action) => !action.hintHidden && this.codes(action.id).length)
      .slice(0, maxActions)
      .map((action) => `${this.labels(action.id).join('/')} ${action.label.replace(/\s*\/.*$/, '')}`)
      .join(' · ');
  }

  /** Serializable object accepted by `engine.input.setBindings`. */
  toBindings() {
    return cloneBindings(this.bindings);
  }

  /**
   * Assign `code` to one slot of `actionId`.
   * If another action owns the key, the two slots swap — nobody ends up with
   * an invisible duplicate binding.
   */
  bind(actionId, code, slot = 0) {
    if (!code) return { ok: false, reason: 'empty' };
    if (RESERVED_CODES.has(code)) return { ok: false, reason: 'reserved', code };
    const target = this.bindings[actionId];
    if (!target) return { ok: false, reason: 'unknown-action', actionId };

    const safeSlot = Math.max(0, Math.min(slot, Math.max(0, target.length - 1)));
    const previous = target[safeSlot] ?? null;
    if (previous === code) return { ok: true, changed: false };

    // Find who else is using this code before we strip it out.
    let conflict = null;
    for (const [otherId, codes] of Object.entries(this.bindings)) {
      if (otherId === actionId) continue;
      const index = codes.indexOf(code);
      if (index >= 0) {
        conflict = { actionId: otherId, slot: index, code };
        break;
      }
    }

    // Strip the incoming code from every action (including this one), then
    // replace the *slot* rather than appending — editing a chip should not
    // leave the old key behind as an invisible extra alias.
    for (const codes of Object.values(this.bindings)) {
      const index = codes.indexOf(code);
      if (index >= 0) codes.splice(index, 1);
    }

    const list = this.bindings[actionId];
    const previousIndex = previous ? list.indexOf(previous) : -1;
    if (previousIndex >= 0) list.splice(previousIndex, 1, code);
    else if (safeSlot >= list.length) list.push(code);
    else list.splice(safeSlot, 0, code);

    let swapped = null;
    if (conflict) {
      const otherList = this.bindings[conflict.actionId];
      if (previous && !otherList.includes(previous)) {
        otherList.splice(Math.min(conflict.slot, otherList.length), 0, previous);
        swapped = { ...conflict, replacedWith: previous };
      } else {
        swapped = { ...conflict, replacedWith: null };
      }
    }

    // Never leave an action with zero keys just because of a swap.
    for (const action of this.actions) {
      if (!this.bindings[action.id]?.length) {
        const fallback = this.defaults[action.id]?.find(
          (candidate) => !Object.entries(this.bindings).some(([id, codes]) => id !== action.id && codes.includes(candidate)),
        );
        if (fallback) this.bindings[action.id] = [fallback];
      }
    }

    this._write();
    return { ok: true, changed: true, previous, swapped };
  }

  reset(actionId = null) {
    if (actionId) {
      this.bindings[actionId] = [...(this.defaults[actionId] ?? [])];
    } else {
      this.bindings = cloneBindings(this.defaults);
    }
    this._write();
    return this;
  }

  resetAllGames() {
    if (!this._storage) return;
    try {
      const all = this._readAll();
      delete all.games[this.gameId];
      this._storage.setItem(KEYMAP_STORAGE_KEY, JSON.stringify(all));
    } catch {
      /* ignore */
    }
    this.reset();
  }

  _readAll() {
    if (!this._storage) return { version: KEYMAP_VERSION, games: {} };
    try {
      const raw = this._storage.getItem(KEYMAP_STORAGE_KEY);
      if (!raw) return { version: KEYMAP_VERSION, games: {} };
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return { version: KEYMAP_VERSION, games: {} };
      if (!parsed.games || typeof parsed.games !== 'object') parsed.games = {};
      parsed.version = KEYMAP_VERSION;
      return parsed;
    } catch {
      return { version: KEYMAP_VERSION, games: {} };
    }
  }

  _read() {
    const all = this._readAll();
    const stored = all.games?.[this.gameId];
    const bindings = cloneBindings(this.defaults);

    if (stored && typeof stored === 'object') {
      const seen = new Set();
      for (const action of this.actions) {
        const candidate = stored[action.id];
        if (!Array.isArray(candidate)) continue;
        const codes = candidate.filter(
          (code) => typeof code === 'string' && code.length > 0 && !RESERVED_CODES.has(code) && !seen.has(code),
        );
        if (!codes.length) continue;
        codes.forEach((code) => seen.add(code));
        bindings[action.id] = codes;
      }
    }
    return bindings;
  }

  _write() {
    if (!this._storage) return;
    try {
      const all = this._readAll();
      all.games[this.gameId] = cloneBindings(this.bindings);
      this._storage.setItem(KEYMAP_STORAGE_KEY, JSON.stringify(all));
    } catch {
      /* localStorage can be full / private; the game still plays this session */
    }
  }
}

/** Remove every stored game binding (debug / “恢复全部默认”). */
export function clearAllKeymaps(storage = null) {
  try {
    (storage ?? window.localStorage).removeItem(KEYMAP_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
