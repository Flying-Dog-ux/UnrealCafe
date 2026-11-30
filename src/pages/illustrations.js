/**
 * ============================================================
 *  UNREAL CAFE — inline art & micro-effects for the room pages
 *  Owner: pages-smith · imported only by src/pages/pages.js
 *
 *  Nothing here touches the network: every mark is generated SVG,
 *  CSS or Canvas2D. All exports are side-effect free except the
 *  `mount*` particle helpers, which return `{ destroy }`.
 * ============================================================
 */

let uidCounter = 0;
function uid(prefix) {
  uidCounter += 1;
  return `${prefix}${uidCounter}`;
}

const TAU = Math.PI * 2;

/* ══════════════════════════════════════════════════════════════
   01 · IDEAS — letterpress cup mark
   ══════════════════════════════════════════════════════════════ */

export function cupMarkSVG() {
  return `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true" class="pg-ideas__cupmark">
    <circle cx="24" cy="24" r="21.5" stroke="currentColor" stroke-width="1" opacity=".5"/>
    <path d="M13.5 18.5h17v9.2c0 4.4-3.8 8-8.5 8s-8.5-3.6-8.5-8v-9.2Z" stroke="currentColor" stroke-width="1.4"/>
    <path d="M30.5 20.5h2.8a3.7 3.7 0 0 1 0 7.4h-2.8" stroke="currentColor" stroke-width="1.4"/>
    <path d="M16 13.5c.9 1.1 2 1.6 3.2 1.6M21.5 12c.7 1.2 1.6 1.8 2.8 1.9" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>
    <path d="M15.5 32.5h17" stroke="currentColor" stroke-width="1" stroke-linecap="round" opacity=".45"/>
  </svg>`;
}

/* ══════════════════════════════════════════════════════════════
   02 · SORTING — technical drawing fragments
   ══════════════════════════════════════════════════════════════ */

/** Stratified pool surface, generated so the waves never quite repeat. */
export function poolWavesSVG() {
  const g = uid('pgw');
  const waves = [];
  for (let i = 0; i < 5; i += 1) {
    const baseY = 58 + i * 47;
    const amp = 9 + i * 2.4;
    const freq = 1.35 + i * 0.42;
    const phase = i * 1.9;
    const pts = [];
    for (let x = 0; x <= 1600; x += 20) {
      const y =
        baseY +
        Math.sin((x / 1600) * Math.PI * 2 * freq + phase) * amp +
        Math.sin((x / 1600) * Math.PI * 2 * (freq * 2.7) + phase * 0.6) * (amp * 0.32);
      pts.push(`${x},${y.toFixed(1)}`);
    }
    waves.push(
      `<path class="pg-sorting__wave pg-sorting__wave--${i}" d="M${pts.join(' L')}" fill="none" stroke="url(#${g}-line)" stroke-width="${(1.5 - i * 0.14).toFixed(2)}" stroke-linecap="round"/>`,
    );
  }
  const shimmer = [];
  for (let i = 0; i < 26; i += 1) {
    const x = 40 + ((i * 97) % 1520);
    const y = 24 + ((i * 53) % 250);
    const w = 8 + ((i * 13) % 30);
    shimmer.push(
      `<rect x="${x}" y="${y}" width="${w}" height="1" rx=".5" fill="#bfe3dc" opacity="${(0.06 + ((i % 5) * 0.035)).toFixed(3)}"/>`,
    );
  }
  return `<svg class="pg-sorting__waves-art" viewBox="0 0 1600 300" preserveAspectRatio="none" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="${g}-line" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#9fd3c7" stop-opacity=".05"/>
        <stop offset=".35" stop-color="#9fd3c7" stop-opacity=".34"/>
        <stop offset=".7" stop-color="#6f9d8d" stop-opacity=".2"/>
        <stop offset="1" stop-color="#9fd3c7" stop-opacity=".04"/>
      </linearGradient>
      <linearGradient id="${g}-deep" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#0b3033" stop-opacity=".0"/>
        <stop offset=".55" stop-color="#08262a" stop-opacity=".55"/>
        <stop offset="1" stop-color="#04181b" stop-opacity=".92"/>
      </linearGradient>
    </defs>
    ${shimmer.join('')}
    ${waves.join('')}
    <rect x="0" y="0" width="1600" height="300" fill="url(#${g}-deep)"/>
  </svg>`;
}

/** Dial: 17 % pipework. Ticks are generated so the dial reads as engineering. */
export function gaugeSVG(percent = 17) {
  const ticks = [];
  const total = 48;
  for (let i = 0; i < total; i += 1) {
    const a = (i / total) * TAU - Math.PI / 2;
    const major = i % 6 === 0;
    const r1 = major ? 57 : 63;
    const r2 = 69;
    const x1 = 100 + Math.cos(a) * r1;
    const y1 = 100 + Math.sin(a) * r1;
    const x2 = 100 + Math.cos(a) * r2;
    const y2 = 100 + Math.sin(a) * r2;
    ticks.push(
      `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#9fd3c7" stroke-opacity="${major ? 0.62 : 0.24}" stroke-width="${major ? 1.4 : 0.8}"/>`,
    );
  }
  const angle = (percent / 100) * 360;
  return `<svg class="pg-sorting__gauge-art" viewBox="0 0 200 200" fill="none" aria-hidden="true">
    <circle cx="100" cy="100" r="86" stroke="#9fd3c7" stroke-opacity=".14" stroke-width="1"/>
    <circle cx="100" cy="100" r="74" stroke="#9fd3c7" stroke-opacity=".1" stroke-width="1" stroke-dasharray="2 5"/>
    ${ticks.join('')}
    <g transform="rotate(${angle.toFixed(2)} 100 100)">
      <path d="M100 106 L100 40" stroke="#e3f2ed" stroke-opacity=".82" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M100 106 L95.5 62 L100 46 L104.5 62 Z" fill="#e3f2ed" fill-opacity=".18"/>
    </g>
    <circle cx="100" cy="100" r="4" fill="#0b3033" stroke="#9fd3c7" stroke-opacity=".8" stroke-width="1.2"/>
    <circle cx="100" cy="100" r="1.4" fill="#e3f2ed" fill-opacity=".9"/>
    <path d="M100 14 v6 M36 100 h-6 M164 100 h6" stroke="#9fd3c7" stroke-opacity=".35" stroke-width="1"/>
  </svg>`;
}

/** Conveyor / sorting rig, line-art. Chips are HTML layered above it. */
export function conveyorSVG() {
  const rollers = [];
  for (let x = 44; x <= 516; x += 46) {
    rollers.push(
      `<circle cx="${x}" cy="92" r="7.5" stroke="#9fd3c7" stroke-opacity=".3" stroke-width="1"/>
       <circle cx="${x}" cy="92" r="1.2" fill="#9fd3c7" fill-opacity=".4"/>`,
    );
  }
  return `<svg class="pg-sorting__conveyor-art" viewBox="0 0 560 132" fill="none" aria-hidden="true">
    <path d="M20 70 H540" stroke="#9fd3c7" stroke-opacity=".34" stroke-width="1"/>
    <path d="M20 108 H540" stroke="#9fd3c7" stroke-opacity=".2" stroke-width="1"/>
    <path d="M20 70 v38 M540 70 v38" stroke="#9fd3c7" stroke-opacity=".22" stroke-width="1"/>
    ${rollers.join('')}
    <path d="M96 70 l-14 -22 M96 70 l-14 20" stroke="#9fd3c7" stroke-opacity=".3" stroke-width="1" stroke-linecap="round"/>
    <path d="M470 70 l-14 -22 M470 70 l-14 20" stroke="#9fd3c7" stroke-opacity=".3" stroke-width="1" stroke-linecap="round"/>
    <g stroke="#9fd3c7" stroke-opacity=".42">
      <path d="M262 14 v42" stroke-dasharray="3 4"/>
      <rect x="244" y="8" width="36" height="12" rx="1.5"/>
      <path d="M256 20 h12 M262 20 v14" stroke-opacity=".5"/>
    </g>
    <path d="M300 20 h26 m-6 -5 6 5 -6 5" stroke="#9fd3c7" stroke-opacity=".3" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="20" y="128" fill="#9fd3c7" fill-opacity=".34" font-size="8" letter-spacing="2.2" font-family="monospace">BELT 02 / UNPOWERED</text>
  </svg>`;
}

/* ══════════════════════════════════════════════════════════════
   03 · WISH — candelabra
   ══════════════════════════════════════════════════════════════ */

export function candelabraSVG(idPrefix = 'pgw') {
  const g = uid(idPrefix);
  const flame = (cx, cy, delay, scale) => `
    <g class="pg-wish__flame" style="--flick:${(3.4 + (delay % 1.7)).toFixed(2)}s; --flick-delay:${delay}s; transform-origin:${cx}px ${cy + 16}px">
      <circle cx="${cx}" cy="${cy + 2}" r="${(40 * scale).toFixed(1)}" fill="url(#${g}-halo)"/>
      <ellipse cx="${cx}" cy="${cy}" rx="${(6.4 * scale).toFixed(1)}" ry="${(15.5 * scale).toFixed(1)}" fill="url(#${g}-flame)"/>
      <ellipse cx="${cx}" cy="${cy + 4}" rx="${(2.6 * scale).toFixed(1)}" ry="${(7 * scale).toFixed(1)}" fill="#fff4d8" fill-opacity=".85"/>
    </g>`;

  return `<svg class="pg-wish__candelabra-art" viewBox="0 0 240 460" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="${g}-metal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f0c58e"/><stop offset=".45" stop-color="#c98a5a"/><stop offset="1" stop-color="#6b3f27"/>
      </linearGradient>
      <linearGradient id="${g}-wax" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#f7e3bb"/><stop offset="1" stop-color="#c99f6c"/>
      </linearGradient>
      <radialGradient id="${g}-halo">
        <stop offset="0" stop-color="#ffcf8f" stop-opacity=".8"/>
        <stop offset=".45" stop-color="#ff9a4d" stop-opacity=".22"/>
        <stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${g}-flame">
        <stop offset="0" stop-color="#fff6dd"/><stop offset=".42" stop-color="#ffd07a"/>
        <stop offset=".82" stop-color="#ff8a3d" stop-opacity=".9"/><stop offset="1" stop-color="#ff6a1f" stop-opacity="0"/>
      </radialGradient>
    </defs>

    <g stroke="url(#${g}-metal)" stroke-width="1.5" stroke-linecap="round">
      <ellipse cx="120" cy="447" rx="72" ry="7" stroke-opacity=".38"/>
      <ellipse cx="120" cy="438" rx="47" ry="8"/>
      <path d="M120 438 V 322"/>
      <path d="M92 438 h56" stroke-opacity=".5"/>
      <circle cx="120" cy="397" r="5.5" stroke-width="1.2"/>
      <circle cx="120" cy="362" r="4" stroke-width="1.2"/>
      <path d="M120 380 C 86 386 56 370 44 346"/>
      <path d="M120 380 C 154 386 184 370 196 346"/>
      <circle cx="74" cy="373" r="2.4" stroke-width="1"/>
      <circle cx="166" cy="373" r="2.4" stroke-width="1"/>
      <path d="M100 320 h40 v6 c0 7 -9 11 -20 11 s-20 -4 -20 -11 z"/>
      <path d="M32 344 h24 v4 c0 6 -5 9 -12 9 s-12 -3 -12 -9 z"/>
      <path d="M184 344 h24 v4 c0 6 -5 9 -12 9 s-12 -3 -12 -9 z"/>
    </g>

    <g fill="url(#${g}-wax)">
      <rect x="113" y="250" width="14" height="74" rx="2"/>
      <rect x="37.5" y="286" width="13" height="58" rx="2"/>
      <rect x="189.5" y="286" width="13" height="58" rx="2"/>
    </g>
    <g stroke="#f7e3bb" stroke-opacity=".38" stroke-width=".9" fill="none">
      <path d="M116 254 c 2.4 5 1.6 11 -.6 15"/>
      <path d="M40 290 c 2 4 1 10 -.4 14"/>
      <path d="M192 290 c 2 4 1 10 -.4 14"/>
      <path d="M120 254 v 68 M44 290 v 52 M196 290 v 52" stroke-opacity=".14"/>
    </g>
    <g fill="url(#${g}-metal)">
      <path d="M117 244 c 3 0 5 3 5 6 h-10 c 0 -3 2 -6 5 -6z"/>
      <path d="M41 280 c 3 0 5 3 5 6 h-10 c 0 -3 2 -6 5 -6z"/>
      <path d="M193 280 c 3 0 5 3 5 6 h-10 c 0 -3 2 -6 5 -6z"/>
    </g>

    ${flame(120, 232, 0.2, 1)}
    ${flame(44, 268, 1.1, 0.86)}
    ${flame(196, 268, 1.9, 0.82)}
  </svg>`;
}

/* ══════════════════════════════════════════════════════════════
   04 · COLLECTION — vitrine line-art
   ══════════════════════════════════════════════════════════════ */

export function vitrineSVG() {
  return `<svg class="pg-collection__vitrine-art" viewBox="0 0 340 420" fill="none" aria-hidden="true">
    <g stroke="#4a4438" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">
      <ellipse cx="170" cy="392" rx="118" ry="9" stroke-opacity=".14"/>
      <path d="M18 380 H322" stroke-opacity=".22"/>
      <rect x="56" y="314" width="228" height="58" rx="1.5" stroke-opacity=".52"/>
      <rect x="44" y="116" width="252" height="10" rx="1" stroke-opacity=".48"/>
      <path d="M62 126 V 314 M278 126 V 314" stroke-opacity=".36"/>
      <path d="M74 134 V 306 M266 134 V 306" stroke-opacity=".16"/>
      <path d="M64 304 H276" stroke-opacity=".18"/>
      <rect x="138" y="336" width="64" height="16" rx="1" stroke-opacity=".42"/>
      <path d="M146 344 h48" stroke-opacity=".2"/>
      <path d="M90 314 C 96 286 122 246 152 214 C 164 202 178 196 170 178 C 166 168 172 160 182 160 C 194 160 198 170 194 180 C 188 194 202 204 214 216 C 244 248 266 284 274 314" stroke-opacity=".5"/>
      <path d="M90 314 C 116 306 138 314 152 304 M274 314 C 248 306 226 314 212 304" stroke-opacity=".24"/>
      <path d="M152 214 C 148 240 156 258 162 278 M214 216 C 218 240 210 258 204 278" stroke-opacity=".18"/>
      <path d="M120 314 C 132 292 146 282 164 280 C 184 278 198 290 208 314" stroke-opacity=".18"/>
    </g>
    <g stroke="#4a4438" stroke-opacity=".28" stroke-width=".8">
      <path d="M44 116 l 12 10 M296 116 l -12 10"/>
      <circle cx="170" cy="125" r="1.6"/>
    </g>
    <text x="170" y="262" text-anchor="middle" fill="#4a4438" fill-opacity=".22" font-size="7" letter-spacing="3.4" font-family="monospace">DUST SHEET</text>
  </svg>`;
}

/* ══════════════════════════════════════════════════════════════
   Canvas atmospheres — bubbles / embers / dust
   All respect reduced motion and fully tear down on destroy().
   ══════════════════════════════════════════════════════════════ */

function canvasEnv(canvas) {
  const ctx = canvas.getContext('2d');
  const state = { w: 1, h: 1, dpr: 1, ctx };
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.w = Math.max(1, Math.round(rect.width));
    state.h = Math.max(1, Math.round(rect.height));
    canvas.width = Math.max(1, Math.round(state.w * state.dpr));
    canvas.height = Math.max(1, Math.round(state.h * state.dpr));
    if (ctx) ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  };
  resize();
  return { state, resize };
}

function loop(canvas, reduced, draw, { fps = 30 } = {}) {
  const { state, resize } = canvasEnv(canvas);
  let raf = 0;
  let last = 0;
  let alive = true;
  let onResize = () => {
    resize();
    if (reduced) draw(0, state, 0);
  };
  window.addEventListener('resize', onResize);

  draw(0, state, 0);
  if (!reduced) {
    const frame = (now) => {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      const step = last ? Math.min(now - last, 1000 / 12) : 16;
      if (now - (frame.lastDraw || 0) >= 1000 / fps) {
        frame.lastDraw = now;
        draw(step, state, now);
      }
      last = now;
    };
    frame.lastDraw = 0;
    raf = requestAnimationFrame(frame);
  }

  return {
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    },
  };
}

/** Cool teal bubbles rising through the pool water. */
export function mountBubbles(canvas, { reduced = false, count = 36 } = {}) {
  const bubbles = Array.from({ length: count }, (_, i) => ({
    x: ((i * 0.6180339887 + 0.13) % 1),
    y: Math.random(),
    r: 1.1 + Math.random() * 5.2,
    speed: 0.012 + Math.random() * 0.03,
    wobble: 3 + Math.random() * 13,
    phase: Math.random() * TAU,
    alpha: 0.1 + Math.random() * 0.26,
    ring: i % 4 === 0,
  }));
  let t = 0;

  return loop(canvas, reduced, (step, state, now) => {
    const { ctx, w, h } = state;
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    if (!reduced) t += step / 1000;
    t = Math.max(t, 0);

    for (const b of bubbles) {
      if (!reduced) {
        b.y -= b.speed * (step / 1000);
        if (b.y < -0.08) {
          b.y = 1.06;
          b.x = Math.random();
          b.r = 1.1 + Math.random() * 5.2;
          b.alpha = 0.1 + Math.random() * 0.26;
        }
      }
      const wob = Math.sin(t * 0.9 + b.phase + now * 0.00002) * b.wobble;
      const x = b.x * w + wob;
      const y = b.y * h;
      const fade = Math.min(1, Math.min(b.y, (1 - b.y) * 3) * 4);
      const a = b.alpha * Math.max(0, fade);
      ctx.beginPath();
      ctx.arc(x, y, b.r, 0, TAU);
      ctx.strokeStyle = `rgba(190, 232, 221, ${(a + 0.1).toFixed(3)})`;
      ctx.lineWidth = 0.9;
      ctx.stroke();
      if (b.ring) {
        ctx.beginPath();
        ctx.arc(x - b.r * 0.25, y - b.r * 0.28, Math.max(0.6, b.r * 0.32), 0, TAU);
        ctx.fillStyle = `rgba(223, 246, 238, ${(a * 0.9).toFixed(3)})`;
        ctx.fill();
      }
    }
  }, { fps: 26 });
}

/** Warm embers drifting up from the altar candles. */
export function mountEmbers(canvas, { reduced = false, count = 42 } = {}) {
  const clusters = [0.16, 0.5, 0.84];
  const make = (fresh) => {
    const cluster = clusters[Math.floor(Math.random() * clusters.length)];
    return {
      x: cluster + (Math.random() - 0.5) * 0.16,
      y: fresh ? Math.random() * 1.1 - 0.05 : 1.02 + Math.random() * 0.08,
      r: 0.7 + Math.random() * 1.7,
      speed: 0.026 + Math.random() * 0.052,
      drift: (Math.random() - 0.5) * 0.022,
      phase: Math.random() * TAU,
      warm: Math.random() > 0.62,
      twinkle: 0.6 + Math.random() * 1.8,
    };
  };
  const embers = Array.from({ length: count }, () => make(true));
  let t = 0;

  const sprite = document.createElement('canvas');
  sprite.width = 32;
  sprite.height = 32;
  const sctx = sprite.getContext('2d');
  if (sctx) {
    const grad = sctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255, 236, 197, 1)');
    grad.addColorStop(0.22, 'rgba(255, 181, 96, .85)');
    grad.addColorStop(0.55, 'rgba(255, 120, 45, .28)');
    grad.addColorStop(1, 'rgba(255, 100, 30, 0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 32, 32);
  }

  return loop(canvas, reduced, (step, state, now) => {
    const { ctx, w, h } = state;
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    if (!reduced) t += step / 1000;

    for (const e of embers) {
      if (!reduced) {
        e.y -= e.speed * (step / 1000);
        e.x += (e.drift + Math.sin(t * 0.8 + e.phase) * 0.006) * (step / 1000);
        if (e.y < -0.06) Object.assign(e, make(false));
      }
      const x = e.x * w + Math.sin(t * 1.2 + e.phase) * 6;
      const y = e.y * h;
      const progress = Math.min(1, Math.max(0, 1 - y / Math.max(1, h)));
      const fadeIn = Math.min(1, progress * 6);
      const fadeOut = Math.min(1, (1.05 - e.y) * 3);
      const flicker = 0.72 + 0.28 * Math.sin(t * e.twinkle * 2.4 + e.phase);
      const alpha = Math.max(0, fadeIn * fadeOut * flicker) * (e.warm ? 0.6 : 0.4);
      if (alpha <= 0.004) continue;
      const size = e.r * 7;
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
      ctx.globalAlpha = 1;
    }
  }, { fps: 30 });
}

/** Dust motes turning in the vitrine light. Almost invisible, on purpose. */
export function mountDust(canvas, { reduced = false, count = 26 } = {}) {
  const motes = Array.from({ length: count }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.5 + Math.random() * 1.25,
    vx: 0.004 + Math.random() * 0.006,
    vy: 0.002 + Math.random() * 0.005,
    phase: Math.random() * TAU,
    alpha: 0.05 + Math.random() * 0.12,
  }));
  let t = 0;

  return loop(canvas, reduced, (step, state, now) => {
    const { ctx, w, h } = state;
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    if (!reduced) t += step / 1000;
    for (const m of motes) {
      if (!reduced) {
        m.x += m.vx * (step / 1000);
        m.y += m.vy * (step / 1000);
        if (m.x > 1.05) m.x = -0.05;
        if (m.y > 1.05) m.y = -0.05;
      }
      const x = m.x * w + Math.sin(t * 0.35 + m.phase) * 8;
      const y = m.y * h;
      const a = m.alpha * (0.7 + 0.3 * Math.sin(t * 0.6 + m.phase));
      ctx.beginPath();
      ctx.arc(x, y, m.r, 0, TAU);
      ctx.fillStyle = `rgba(84, 71, 48, ${Math.max(0, a).toFixed(3)})`;
      ctx.fill();
    }
  }, { fps: 22 });
}
