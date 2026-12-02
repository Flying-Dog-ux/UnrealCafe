/**
 * ============================================================
 *  /coffee — 咖啡终端
 *
 *  一杯咖啡的时间：先看这台旧机器启动，再落进一个 Emacs 风格
 *  的只读文件查看器里。日志正文在 src/data/journal.js。
 *
 *  查看器只做最基础的事：
 *    RET 打开 / n p 移动 / q 返回 / C-v M-v 翻页 / C-x C-c 离开。
 *  没有文件系统，没有编辑，没有 M-x。它只是一个能翻页的终端。
 * ============================================================
 */

import './coffee.css';
import { ENTRIES, JOURNAL_META } from '../data/journal.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ESCAPES[ch]);

const BOOT_LINES = [
  { text: 'SeaBIOS (version 1.16.3-1)', cls: 'is-dim', wait: 90 },
  { text: 'Machine: UNREAL CAFE / TABLE-03', cls: 'is-dim', wait: 45 },
  { text: 'CPU: Intel(R) Pentium(R) III 1000MHz', cls: 'is-dim', wait: 35 },
  { text: 'Memory: 262144K/262144K available', cls: 'is-dim', wait: 170 },
  { text: '', wait: 30 },
  { text: 'Loading Linux 6.9.7-cafe ...', cls: 'is-title', wait: 180 },
  { text: '[    0.000000] Linux version 6.9.7-cafe (barista@table-03) #1 SMP', cls: 'is-kernel', wait: 40 },
  { text: '[    0.041220] ACPI: Core revision 20230628', cls: 'is-kernel', wait: 35 },
  { text: '[    0.108244] Memory: 248812K/262144K available', cls: 'is-kernel', wait: 35 },
  { text: '[    0.226011] Serial: 8250/16550 driver, 4 ports, IRQ sharing enabled', cls: 'is-kernel', wait: 40 },
  { text: '[    0.334882] ttyS0 at I/O 0x3f8 (irq = 4) is a 16550A', cls: 'is-kernel', wait: 35 },
  { text: '[    0.512004] loop: module loaded', cls: 'is-kernel', wait: 30 },
  { text: '[    0.688201] EXT4-fs (sda1): mounted filesystem with ordered data mode', cls: 'is-kernel', wait: 38 },
  { text: '[    0.914552] systemd[1]: Reached target Local File Systems.', cls: 'is-kernel', wait: 40 },
  { text: '[    1.022118] systemd[1]: Started Café Brew Daemon.', cls: 'is-kernel', wait: 55 },
  { text: '[    1.140905] systemd[1]: Started Note Sync (table 03).', cls: 'is-kernel', wait: 55 },
  { text: '[    1.261330] systemd[1]: Reached target Multi-User System.', cls: 'is-kernel', wait: 200 },
  { text: '', wait: 60 },
  { text: 'UNREAL CAFE note console  tty1', cls: 'is-accent', wait: 150 },
  { text: 'table-03 login: barista', wait: 200 },
  { text: 'Password: ********', cls: 'is-dim', wait: 180 },
  { text: 'Last login: Mon Nov 30 21:04:12 on tty1', cls: 'is-dim', wait: 80 },
  { text: '', wait: 45 },
  { text: 'Welcome to Unreal Cafe (GNU/Linux 6.9.7-cafe x86_64)', wait: 100 },
  { text: 'The notebook is open. The coffee is still warm.', cls: 'is-accent', wait: 300 },
  { text: '', wait: 40 },
  { text: 'barista@table-03:~$ emacs -nw journal/index.org', cls: 'is-cmd', wait: 360 },
  { text: '', wait: 55 },
  { text: 'GNU Emacs 29.4 (build 1, x86_64-pc-linux-gnu) of 2026-08-12', cls: 'is-dim', wait: 90 },
  { text: 'Loading /home/barista/journal/index.org...done', cls: 'is-dim', wait: 280 },
];

function bootMarkup() {
  return `
    <div class="cf__boot" data-boot>
      <div class="cf__boot-inner" data-boot-inner aria-hidden="true"></div>
      <button class="cf__skip" type="button" data-skip>按任意键跳过启动 <span aria-hidden="true">→</span></button>
      <p class="cf__boot-sr sr-only" role="status">正在启动咖啡终端。按任意键跳过。</p>
    </div>`;
}

function emacsMarkup() {
  return `
    <div class="cf__emacs" data-emacs hidden>
      <div class="cf__menubar" aria-hidden="true">
        <span class="cf__menubar-title">GNU Emacs</span>
        <span class="cf__menu">File</span>
        <span class="cf__menu">Edit</span>
        <span class="cf__menu">Options</span>
        <span class="cf__menu">Buffers</span>
        <span class="cf__menu">Tools</span>
        <span class="cf__menu">Help</span>
        <span class="cf__menubar-spacer"></span>
        <span class="cf__menubar-host">barista@table-03</span>
        <button class="cf__menubar-btn" type="button" data-reboot title="重新播放启动过程">↻ 重启</button>
        <button class="cf__menubar-btn" type="button" data-quit title="退出 Emacs，回到咖啡馆">离开 <span aria-hidden="true">×</span></button>
      </div>

      <div class="cf__buffer" data-buffer tabindex="0" role="application"
           aria-label="Emacs 风格咖啡馆日志查看器。使用上下键或 n、p 移动，回车打开，q 返回，Ctrl+X Ctrl+C 离开。"></div>

      <div class="cf__modeline" aria-hidden="true">
        <span class="cf__modeline-flags">-UUU:%%--F1</span>
        <span class="cf__modeline-buffer" data-mode-buffer>index.org</span>
        <span class="cf__modeline-pos" data-mode-pos>All L1</span>
        <span class="cf__modeline-mode" data-mode-mode>(Org)</span>
        <span class="cf__modeline-right" data-mode-right>barista@unreal-cafe</span>
      </div>

      <div class="cf__minibuffer">
        <span class="cf__minibuffer-prompt" data-prompt></span>
        <span class="cf__minibuffer-echo" data-echo role="status" aria-live="polite"></span>
      </div>

      <div class="cf__keys" aria-label="触摸按键">
        <button type="button" data-key="RET">RET</button>
        <button type="button" data-key="p">p ↑</button>
        <button type="button" data-key="n">n ↓</button>
        <button type="button" data-key="q">q 返回</button>
        <button type="button" data-key="PgDn">PgDn</button>
        <button type="button" data-key="C-x C-c">C-x C-c</button>
      </div>
    </div>`;
}

/* ── Org-ish syntax colouring ───────────────────────────────────────── */

function highlightOrg(line) {
  let html = esc(line);
  if (!html) return ' ';

  if (/^#\+(\S+):/.test(line)) {
    html = html.replace(/^(#\+\S+:)(.*)$/, '<span class="cf-org-key">$1</span><span class="cf-org-value">$2</span>');
  } else if (/^\*+\s/.test(line)) {
    html = html.replace(/^(\*+)(\s.*)$/, '<span class="cf-org-star">$1</span><span class="cf-org-heading">$2</span>');
  } else if (/^\s*[-+]\s/.test(line)) {
    html = html.replace(/^(\s*[-+]\s)(.*)$/, '<span class="cf-org-bullet">$1</span><span class="cf-org-body">$2</span>');
  } else if (/^#\s/.test(line)) {
    html = `<span class="cf-org-comment">${html}</span>`;
  } else if (/^>\s/.test(line)) {
    html = html.replace(/^(>\s)(.*)$/, '<span class="cf-org-bullet">$1</span><span class="cf-org-quote">$2</span>');
  } else {
    html = html.replace(/(&lt;\d{4}-\d{2}-\d{2}[^&]*?&gt;)/g, '<span class="cf-org-timestamp">$1</span>');
    html = html.replace(/(:[\w\u4e00-\u9fa5-]+:)(\s*)$/, '<span class="cf-org-tags">$1</span>$2');
  }
  return html;
}

function entryLine(entry) {
  return `<span class="cf-org-date">${esc(entry.date)}</span> <span class="cf-org-title">${esc(entry.title)}</span><span class="cf-org-dots" aria-hidden="true"></span><span class="cf-org-tags">:${esc(entry.tags.join(':'))}:</span>`;
}

function buildIndexLines() {
  const lines = [];
  const push = (value) => lines.push(typeof value === 'string' ? { html: highlightOrg(value), selectable: false } : value);

  push(`#+TITLE:      ${JOURNAL_META?.title ?? '咖啡馆手记'} · JOURNAL`);
  push('#+AUTHOR:     barista');
  push(`#+DATE:       <2026-11-30 Mon 21:04>`);
  push('#+FILETAGS:   :手记:日志:');
  push('');
  push(JOURNAL_META.intro);
  push('按 RET 打开光标所在的那一行，n / p 上下移动，q 回到这里。');
  push('');
  push('* 手记目录 / ENTRIES');
  push('');

  for (const entry of ENTRIES) {
    lines.push({
      html: entryLine(entry),
      selectable: true,
      entryId: entry.id,
      cls: 'cf-line--entry',
    });
  }

  push('');
  push(JOURNAL_META.outro);
  push('');
  lines.push({ html: '~', selectable: false, cls: 'cf-line--eof' });
  return lines;
}

function buildArticleLines(entry) {
  const raw = entry.org.split('\n');
  const lines = [];
  for (const line of raw) {
    lines.push({ html: highlightOrg(line), selectable: true });
  }
  lines.push({ html: '~', selectable: false, cls: 'cf-line--eof' });
  return lines;
}

/* ── Mount ───────────────────────────────────────────────────────────── */

export function mountCoffeePage(root, context = {}) {
  const reduced = Boolean(context.reducedMotion);
  const el = document.createElement('section');
  el.className = 'cf';
  el.tabIndex = -1;
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', '咖啡终端 · 咖啡馆日志');

  el.innerHTML = `${bootMarkup()}${emacsMarkup()}<span class="cf__scanlines" aria-hidden="true"></span>`;
  root.replaceChildren(el);
  document.title = '咖啡终端 · 咖啡馆手记 · UNREAL CAFE';

  const bootEl = el.querySelector('[data-boot]');
  const bootInner = el.querySelector('[data-boot-inner]');
  const skipButton = el.querySelector('[data-skip]');
  const emacsEl = el.querySelector('[data-emacs]');
  const bufferEl = el.querySelector('[data-buffer]');
  const echoEl = el.querySelector('[data-echo]');
  const promptEl = el.querySelector('[data-prompt]');
  const modeBufferEl = el.querySelector('[data-mode-buffer]');
  const modePosEl = el.querySelector('[data-mode-pos]');
  const modeModeEl = el.querySelector('[data-mode-mode]');
  const modeRightEl = el.querySelector('[data-mode-right]');
  const rebootButton = el.querySelector('[data-reboot]');
  const quitButton = el.querySelector('[data-quit]');
  const keyButtons = [...el.querySelectorAll('[data-key]')];

  const state = {
    kind: 'index',
    entry: null,
    cursor: 0,
    indexCursor: 0,
    lines: [],
    prefix: null,
    metaPending: false,
    quitting: false,
    booting: false,
  };

  let closed = false;
  let bootToken = 0;
  let messageTimer = 0;
  let booting = false;
  let emacsMounted = false;
  let bootTimer = 0;
  const timers = new Set();

  const wait = (ms) =>
    new Promise((resolve) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        resolve();
      }, ms);
      timers.add(id);
    });

  function remember(ms, fn) {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  }

  /* ── Minibuffer ─────────────────────────────────────────────────── */

  function idleHint() {
    if (state.kind === 'article') {
      return 'q 返回目录 · n/p 移动 · C-v/M-v 翻页 · C-x C-c 离开';
    }
    return 'RET 打开 · n/p 移动 · C-x C-c 离开';
  }

  function updatePrompt() {
    promptEl.textContent = state.prefix === 'C-x' ? 'C-x-' : '';
    promptEl.classList.toggle('is-active', Boolean(state.prefix));
  }

  function message(text, { sticky = false, tone = '' } = {}) {
    if (!echoEl) return;
    window.clearTimeout(messageTimer);
    echoEl.textContent = text;
    echoEl.classList.toggle('is-accent', tone === 'accent');
    echoEl.classList.toggle('is-warn', tone === 'warn');
    if (!sticky) {
      messageTimer = window.setTimeout(() => {
        if (closed || state.prefix) return;
        echoEl.textContent = idleHint();
        echoEl.classList.remove('is-accent', 'is-warn');
      }, 2800);
    }
  }

  /* ── Rendering ──────────────────────────────────────────────────── */

  function render(lines) {
    state.lines = lines;
    bufferEl.innerHTML = lines
      .map((line, index) => {
        const cls = ['cf-line', line.cls || ''].filter(Boolean).join(' ');
        const entry = line.entryId ? ` data-entry="${esc(line.entryId)}"` : '';
        return `<div class="${cls}" data-line="${index}"${entry}>${line.html || '&nbsp;'}</div>`;
      })
      .join('');
  }

  function cursorLine() {
    return bufferEl.querySelector(`[data-line="${state.cursor}"]`);
  }

  function updateModeLine() {
    const entryName = state.kind === 'article' && state.entry ? state.entry.file : 'index.org';
    modeBufferEl.textContent = entryName;
    modeModeEl.textContent = '(Org)';
    modeRightEl.textContent = 'barista@unreal-cafe';

    const maxScroll = Math.max(0, bufferEl.scrollHeight - bufferEl.clientHeight);
    let position = 'All';
    if (maxScroll > 2) {
      if (bufferEl.scrollTop <= 2) position = 'Top';
      else if (bufferEl.scrollTop >= maxScroll - 2) position = 'Bot';
      else position = `${Math.round((bufferEl.scrollTop / maxScroll) * 100)}%`;
    }
    modePosEl.textContent = `${position} L${state.cursor + 1}`;
  }

  function scrollCursorIntoView() {
    const line = cursorLine();
    if (!line) return;
    const padding = 10;
    const top = line.offsetTop;
    const bottom = top + line.offsetHeight;
    if (top < bufferEl.scrollTop + padding) {
      bufferEl.scrollTop = Math.max(0, top - padding);
    } else if (bottom > bufferEl.scrollTop + bufferEl.clientHeight - padding) {
      bufferEl.scrollTop = bottom - bufferEl.clientHeight + padding;
    }
  }

  function applyCursor({ scroll = true } = {}) {
    bufferEl.querySelector('.cf-line.is-cursor')?.classList.remove('is-cursor');
    const line = cursorLine();
    if (line) {
      line.classList.add('is-cursor');
      if (scroll) scrollCursorIntoView();
    }
    updateModeLine();
  }

  function moveCursor(delta) {
    const lines = state.lines;
    if (!lines.length) return;
    let next = state.cursor;
    let remaining = Math.abs(delta);
    const step = delta >= 0 ? 1 : -1;

    while (remaining > 0) {
      let candidate = next + step;
      while (candidate >= 0 && candidate < lines.length) {
        if (state.kind === 'article' || lines[candidate].selectable) break;
        candidate += step;
      }
      if (candidate < 0 || candidate >= lines.length) break;
      next = candidate;
      remaining -= 1;
    }
    state.cursor = next;
    applyCursor();
  }

  function jumpTo(where) {
    if (where === 'top') {
      state.cursor = state.kind === 'article' ? 0 : firstSelectable(0);
      bufferEl.scrollTop = 0;
      applyCursor();
      return;
    }
    if (where === 'bottom') {
      state.cursor = state.lines.length - 1;
      applyCursor();
      bufferEl.scrollTop = bufferEl.scrollHeight;
      updateModeLine();
    }
  }

  function firstSelectable(from = 0) {
    for (let i = from; i < state.lines.length; i += 1) {
      if (state.lines[i].selectable) return i;
    }
    return 0;
  }

  function page(direction) {
    bufferEl.scrollTop += direction * Math.max(120, bufferEl.clientHeight * 0.82);
    updateModeLine();
  }

  function setIndex() {
    state.kind = 'index';
    state.entry = null;
    state.prefix = null;
    state.metaPending = false;
    updatePrompt();
    render(buildIndexLines());
    state.cursor = firstSelectable(0);
    bufferEl.scrollTop = 0;
    applyCursor();
    message('Loading /home/barista/journal/index.org...done');
    window.setTimeout(() => {
      if (!closed && state.kind === 'index' && !state.prefix) message(idleHint(), { sticky: true });
    }, 2600);
  }

  function openEntry(entryId) {
    const entry = ENTRIES.find((item) => item.id === entryId);
    if (!entry) {
      message(`File not found: ${entryId}`, { tone: 'warn' });
      return;
    }
    state.indexCursor = state.cursor;
    state.kind = 'article';
    state.entry = entry;
    state.prefix = null;
    state.metaPending = false;
    updatePrompt();
    render(buildArticleLines(entry));
    state.cursor = 0;
    bufferEl.scrollTop = 0;
    applyCursor();
    message(`打开 ${entry.file} · ${entry.date} · ${entry.title}`, { tone: 'accent' });
  }

  function backToIndex() {
    state.kind = 'index';
    state.entry = null;
    render(buildIndexLines());
    state.cursor = Math.min(state.indexCursor, state.lines.length - 1);
    bufferEl.scrollTop = 0;
    applyCursor();
    message('已回到手记目录 · index.org');
  }

  function openCurrent() {
    if (state.kind !== 'index') {
      message('这一行没有链接。q 可以回到目录。');
      return;
    }
    const line = state.lines[state.cursor];
    if (!line?.entryId) {
      message('这一行不是文件。用 n / p 移到有标题的行。');
      return;
    }
    openEntry(line.entryId);
  }

  /* ── Commands / keys ────────────────────────────────────────────── */

  async function quitEmacs() {
    if (state.quitting || closed) return;
    state.quitting = true;
    message('Saving file /home/barista/journal/index.org...done', { sticky: true });
    promptEl.textContent = '';
    await wait(360);
    if (closed) return;
    message('Quit', { sticky: true });
    el.classList.add('is-quitting');
    await wait(260);
    if (closed) return;
    if (typeof context.backToCafe === 'function') context.backToCafe();
    else window.location.assign('/');
  }

  function handleAction(action) {
    if (state.quitting) return;
    switch (action) {
      case 'RET':
        openCurrent();
        break;
      case 'n':
        moveCursor(1);
        break;
      case 'p':
        moveCursor(-1);
        break;
      case 'q':
        if (state.kind === 'article') backToIndex();
        else message('这是手记目录本身。按 C-x C-c 离开终端，或 RET 打开一篇。', { tone: 'accent' });
        break;
      case 'g':
        jumpTo('top');
        break;
      case 'G':
        jumpTo('bottom');
        break;
      case 'PgDn':
        page(1);
        break;
      case 'PgUp':
        page(-1);
        break;
      case 'C-x C-c':
        quitEmacs();
        break;
      case 'help':
        message('RET 打开 · n/p 移动 · q 返回 · g/G 首尾 · C-v/M-v 翻页 · C-x C-c 离开', {
          sticky: true,
          tone: 'accent',
        });
        break;
      default:
        break;
    }
  }

  function isModifier(key) {
    return ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab', 'Dead'].includes(key);
  }

  function onKeyDown(event) {
    if (state.quitting) return;
    // Menu-bar buttons and the touch key bar keep their native keyboard
    // activation; the viewer only owns keys typed into the buffer.
    if (event.target instanceof HTMLElement && event.target.closest('button')) return;
    if (!emacsMounted) {
      if (booting) {
        if (isModifier(event.key) || event.key === 'Tab') return;
        event.preventDefault();
        skipBoot();
      }
      return;
    }

    const key = event.key;
    const ctrl = event.ctrlKey || event.metaKey;
    const handled = () => {
      event.preventDefault();
      event.stopPropagation();
    };

    // A modifier press of its own must not eat the C-x prefix.
    if (['Control', 'Shift', 'Alt', 'Meta', 'CapsLock'].includes(key)) return;

    if (state.prefix === 'C-x') {
      handled();
      state.prefix = null;
      updatePrompt();
      if (ctrl && key.toLowerCase() === 'c') {
        quitEmacs();
        return;
      }
      message(`C-x ${key} is undefined`, { tone: 'warn' });
      return;
    }

    if (ctrl && key.toLowerCase() === 'x') {
      handled();
      state.prefix = 'C-x';
      updatePrompt();
      message('C-x-', { sticky: true, tone: 'accent' });
      return;
    }

    if (event.altKey && key.toLowerCase() === 'v') {
      handled();
      page(-1);
      return;
    }

    if (ctrl && key.toLowerCase() === 'v') {
      handled();
      page(1);
      return;
    }

    if (ctrl && key.toLowerCase() === 'n') {
      handled();
      moveCursor(1);
      return;
    }

    if (ctrl && key.toLowerCase() === 'p') {
      handled();
      moveCursor(-1);
      return;
    }

    if (key === 'Escape') {
      handled();
      message('ESC- (Meta 前缀) · 离开请按 C-x C-c', { sticky: true, tone: 'accent' });
      return;
    }

    if (isModifier(key) || ctrl) return;

    switch (key) {
      case 'Enter':
        handled();
        handleAction('RET');
        break;
      case 'ArrowDown':
      case 'n':
        handled();
        handleAction('n');
        break;
      case 'ArrowUp':
      case 'p':
        handled();
        handleAction('p');
        break;
      case 'q':
        handled();
        handleAction('q');
        break;
      case 'g':
        handled();
        handleAction('g');
        break;
      case 'G':
        handled();
        handleAction('G');
        break;
      case 'PageDown':
        handled();
        handleAction('PgDn');
        break;
      case 'PageUp':
        handled();
        handleAction('PgUp');
        break;
      case ' ':
        handled();
        page(event.shiftKey ? -1 : 1);
        break;
      case 'Home':
        handled();
        handleAction('g');
        break;
      case 'End':
        handled();
        handleAction('G');
        break;
      case '?':
        handled();
        handleAction('help');
        break;
      default:
        break;
    }
  }

  /* ── Boot sequence ──────────────────────────────────────────────── */

  function renderBootLines() {
    bootInner.innerHTML = BOOT_LINES.map(
      (line) => `<p class="cf__boot-line ${line.cls || ''}">${line.text ? esc(line.text) : '&nbsp;'}</p>`,
    ).join('');
    bootEl.scrollTop = bootEl.scrollHeight;
  }

  function skipBoot() {
    if (!booting) return;
    bootToken += 1;
    booting = false;
    state.booting = false;
    renderBootLines();
    skipButton.hidden = true;
    remember(160, () => showEmacs({ instant: false }));
  }

  async function runBoot({ instant = false } = {}) {
    bootToken += 1;
    const token = bootToken;
    booting = true;
    state.booting = true;
    bootInner.innerHTML = '';
    bootEl.hidden = false;
    bootEl.classList.remove('is-hidden');
    skipButton.hidden = false;
    emacsEl.hidden = true;
    emacsEl.classList.remove('is-on');
    emacsMounted = false;
    el.classList.remove('is-quitting');

    if (instant) {
      renderBootLines();
      booting = false;
      state.booting = false;
      skipButton.hidden = true;
      await wait(reduced ? 40 : 260);
      if (token !== bootToken || closed) return;
      showEmacs({ instant: true });
      return;
    }

    for (const line of BOOT_LINES) {
      if (token !== bootToken || closed) return;
      const p = document.createElement('p');
      p.className = `cf__boot-line ${line.cls || ''}`;
      p.innerHTML = line.text ? esc(line.text) : '&nbsp;';
      bootInner.append(p);
      bootEl.scrollTop = bootEl.scrollHeight;
      await wait(line.wait);
    }

    if (token !== bootToken || closed) return;
    booting = false;
    state.booting = false;
    skipButton.hidden = true;
    await wait(220);
    if (token !== bootToken || closed) return;
    showEmacs({ instant: false });
  }

  function showEmacs({ instant = false } = {}) {
    if (closed) return;
    emacsMounted = true;
    bootEl.classList.add('is-hidden');
    skipButton.hidden = true;
    const delay = instant ? 0 : 300;
    remember(delay + 40, () => {
      if (closed) return;
      bootEl.hidden = true;
      emacsEl.hidden = false;
      if (instant) {
        emacsEl.classList.add('is-on');
      } else {
        requestAnimationFrame(() => {
          if (!closed) emacsEl.classList.add('is-on');
        });
      }
      setIndex();
      try {
        bufferEl.focus({ preventScroll: true });
      } catch {
        /* ignore */
      }
    });
  }

  /* ── Events ─────────────────────────────────────────────────────── */

  const onBufferClick = (event) => {
    const line = event.target.closest?.('[data-line]');
    if (!line) return;
    const index = Number(line.dataset.line);
    if (!Number.isFinite(index)) return;
    state.cursor = index;
    applyCursor({ scroll: false });
    bufferEl.focus({ preventScroll: true });
    if (line.dataset.entry && state.kind === 'index') {
      openEntry(line.dataset.entry);
    }
  };

  const onBufferScroll = () => updateModeLine();

  const onSkip = (event) => {
    event.preventDefault();
    event.stopPropagation();
    skipBoot();
  };

  const onBootClick = () => skipBoot();

  const onQuit = (event) => {
    event.preventDefault();
    quitEmacs();
  };

  const onReboot = async (event) => {
    event.preventDefault();
    if (state.quitting) return;
    state.quitting = false;
    emacsMounted = false;
    el.classList.remove('is-quitting');
    bootEl.hidden = false;
    bootEl.classList.remove('is-hidden');
    emacsEl.classList.remove('is-on');
    emacsEl.hidden = true;
    await wait(160);
    if (closed) return;
    runBoot({ instant: false });
  };

  window.addEventListener('keydown', onKeyDown, true);
  bufferEl.addEventListener('click', onBufferClick);
  bufferEl.addEventListener('scroll', onBufferScroll, { passive: true });
  skipButton.addEventListener('click', onSkip);
  bootEl.addEventListener('click', onBootClick);
  quitButton.addEventListener('click', onQuit);
  rebootButton.addEventListener('click', onReboot);
  keyButtons.forEach((button) => {
    button.addEventListener('click', () => {
      handleAction(button.dataset.key);
      try {
        bufferEl.focus({ preventScroll: true });
      } catch {
        /* ignore */
      }
    });
  });

  /* ── Start ──────────────────────────────────────────────────────── */

  // Every entry to /coffee replays the boot + login. The skip button and
  // any key still cut it short; the menu bar's "重启" replays it again.
  runBoot({ instant: reduced });

  try {
    el.focus({ preventScroll: true });
  } catch {
    /* ignore */
  }

  return {
    destroy() {
      closed = true;
      bootToken += 1;
      window.clearTimeout(messageTimer);
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
      window.removeEventListener('keydown', onKeyDown, true);
      bufferEl.removeEventListener('click', onBufferClick);
      bufferEl.removeEventListener('scroll', onBufferScroll);
      skipButton.removeEventListener('click', onSkip);
      bootEl.removeEventListener('click', onBootClick);
      quitButton.removeEventListener('click', onQuit);
      rebootButton.removeEventListener('click', onReboot);
      el.remove();
    },
  };
}
