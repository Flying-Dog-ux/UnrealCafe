/**
 * ─────────────────────────────────────────────────────────────────────────────
 * UNREAL CAFE — coffee-vortex loader
 *
 * Contract A (docs/CONTRACTS.md):
 *
 *   export function createCoffeeLoader(options): Loader
 *
 *   options:
 *     mount: HTMLElement                — the #loader-root container (already in DOM)
 *     brand?: { name, nameZh, tagline } — optional copy overrides
 *     reducedMotion?: boolean           — force the reduced-motion treatment
 *
 *   Loader:
 *     setProgress(value: 0..1, label?): void
 *     playIntro(): void                 — scene ready: one last swirl
 *     finish(): Promise<void>           — swirl + fade; resolves after removal
 *     destroy(): void                   — immediate cleanup, no animation
 *
 * The centrepiece is a WebGL fragment-shader vortex: top-down espresso cup,
 * crema caught in a log-spiral swirl, warm key light, steam veils, foam specks.
 * A tiny Canvas2D per-pixel renderer is kept as a graceful fallback for
 * machines without WebGL. No libraries, fonts, images or network requests.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import './coffee-loader.css';

/* ── tuning ───────────────────────────────────────────────────────────────── */

const MIN_VORTEX_MS = 1600; // hard floor: never leave before this much vortex
const FADE_MS = 780; // contract: ~0.6–0.9 s fade
const REDUCED_FADE_MS = 360;
const DPR_CAP = 2;

const BRAND_FALLBACK = Object.freeze({
  name: 'UNREAL CAFE',
  nameZh: '虚幻咖啡馆',
  tagline: '咖啡与未完成之事',
});

/** Honest progress → barista status. Order matters. */
const STAGES = Object.freeze([
  { at: 0.0, en: 'GRINDING', zh: '研磨中' },
  { at: 0.15, en: 'BLOOMING', zh: '闷蒸' },
  { at: 0.34, en: 'EXTRACTING', zh: '萃取中' },
  { at: 0.58, en: 'STEAMING', zh: '打奶' },
  { at: 0.8, en: 'SETTLING', zh: '静置' },
  { at: 0.985, en: 'READY', zh: '完成' },
]);

const CUP_SVG = `
<svg viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">
  <circle cx="24" cy="24" r="21.5" stroke="currentColor" stroke-width=".8" opacity=".38"/>
  <path d="M13.5 18.5h17v9.2c0 4.4-3.8 8-8.5 8s-8.5-3.6-8.5-8v-9.2Z" stroke="currentColor" stroke-width="1.3"/>
  <path d="M30.5 20.5h2.8a3.7 3.7 0 0 1 0 7.4h-2.8" stroke="currentColor" stroke-width="1.3"/>
  <path d="M16 13.5c.9 1.1 2 1.6 3.2 1.6M21.5 12c.7 1.2 1.6 1.8 2.8 1.9" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" opacity=".75"/>
  <circle cx="24" cy="24" r="1.2" fill="currentColor"/>
</svg>`;

const MARKUP = `
  <div class="cl-atmosphere" aria-hidden="true">
    <span class="cl-atmosphere__warm"></span>
    <span class="cl-atmosphere__bloom"></span>
    <span class="cl-atmosphere__vignette"></span>
    <span class="cl-grain"></span>
    <span class="cl-dust" data-cl-dust></span>
  </div>

  <span class="cl-corner cl-corner--tl" aria-hidden="true">NO. 01 — ESPRESSO</span>
  <span class="cl-corner cl-corner--tr" aria-hidden="true">35°41′N · 139°41′E</span>

  <div class="cl-shell">
    <header class="cl-brand">
      <span class="cl-brand__mark">${CUP_SVG}</span>
      <span class="cl-brand__en" data-cl-brand-en></span>
      <span class="cl-brand__rule" aria-hidden="true"></span>
      <span class="cl-brand__zh" data-cl-brand-zh></span>
      <span class="cl-brand__tagline" data-cl-brand-tagline></span>
    </header>

    <div class="cl-stage" aria-hidden="true">
      <svg class="cl-dial" viewBox="0 0 100 100" focusable="false">
        <g class="cl-dial__ticks" data-cl-ticks></g>
        <circle class="cl-dial__track" cx="50" cy="50" r="48.5"></circle>
        <circle class="cl-dial__arc" cx="50" cy="50" r="48.5" pathLength="100"
          transform="rotate(-90 50 50)" data-cl-arc></circle>
        <circle class="cl-dial__bead-halo" cx="50" cy="1.5" r="2.4" data-cl-bead-halo></circle>
        <circle class="cl-dial__bead" cx="50" cy="1.5" r=".85" data-cl-bead></circle>
      </svg>

      <div class="cl-cup">
        <div class="cl-cup__surface">
          <canvas class="cl-canvas" data-cl-canvas></canvas>
          <span class="cl-cup__shade"></span>
        </div>
        <span class="cl-cup__ceramic"></span>
        <span class="cl-cup__lip"></span>
        <span class="cl-cup__rimlight"></span>
      </div>

      <div class="cl-steam">
        <svg viewBox="0 0 120 90" fill="none" aria-hidden="true">
          <path d="M38 84c-7-10 4-16 1-26s-9-14-3-27" />
          <path d="M60 88c-8-13 6-19 2-32s-8-16-2-30" />
          <path d="M84 84c-5-11 5-15 3-24s-7-13-2-24" />
        </svg>
      </div>
    </div>

    <footer class="cl-meter">
      <div class="cl-meter__top">
        <span class="cl-meter__status" data-cl-status>
          <span class="cl-meter__dot" aria-hidden="true"></span>
          <span class="cl-meter__en" data-cl-en>GRINDING</span>
          <span class="cl-meter__slash" aria-hidden="true">/</span>
          <span class="cl-meter__zh" data-cl-zh>研磨中</span>
        </span>
        <span class="cl-meter__count" aria-hidden="true">
          <span class="cl-meter__num" data-cl-num>000</span><span class="cl-meter__unit">%</span>
        </span>
      </div>
      <div class="cl-meter__line" aria-hidden="true">
        <span class="cl-meter__track"></span>
        <span class="cl-meter__fill" data-cl-fill></span>
        <span class="cl-meter__spark" data-cl-spark></span>
      </div>
      <span class="cl-meter__caption" aria-hidden="true">BREWING · 虚幻咖啡馆</span>
      <p class="cl-live" role="status" aria-live="polite" aria-atomic="true" data-cl-live></p>
    </footer>
  </div>
`;

/* ── small helpers ────────────────────────────────────────────────────────── */

const clamp01 = (v) => (v > 1 ? 1 : v < 0 ? 0 : v);

function stageIndexFor(p) {
  let idx = 0;
  for (let i = 0; i < STAGES.length; i += 1) {
    if (p >= STAGES[i].at) idx = i;
  }
  return idx;
}

/* ─────────────────────────────────────────────────────────────────────────────
 * WebGL renderer — the real thing.
 * ──────────────────────────────────────────────────────────────────────────── */

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG_SRC = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

varying vec2 vUv;

uniform float uTime;
uniform float uIntro;
uniform float uExit;
uniform float uReduced;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 5; i++) {
    v += amp * vnoise(p);
    p = mat2(0.80, 0.60, -0.60, 0.80) * p * 2.03 + vec2(13.7, 7.1);
    amp *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv * 2.0 - 1.0;
  uv.y = -uv.y;

  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float t = uTime;

  /* ── vortex: polar space with a log-spiral twist ── */
  float swirl = ang + 2.35 * log(max(r, 0.05)) - t * 0.50;
  float band = 0.50 + 1.65 * r;
  vec2 q = vec2(cos(swirl), sin(swirl)) * band;

  /* ── turbulent crema, advected in swirl space ── */
  float n1 = fbm(q * 1.15 + vec2(0.0, t * 0.05));
  float n2 = fbm(q * 2.20 + n1 * 1.25 + vec2(t * 0.032, -t * 0.022));
  float n3 = fbm(q * 4.40 + n2 * 1.70 - vec2(t * 0.052, 0.0));
  float n4 = fbm(q * 8.80 + n2 * 2.10 + vec2(0.0, t * 0.075));

  /* isotropic, screen-space foam grain (bubbles read as foam, not streaks) */
  float sp1 = vnoise(uv * 58.0 + vec2(t * 0.28, -t * 0.20));
  float sp2 = vnoise(uv * 24.0 + vec2(-t * 0.14, t * 0.21));
  float foamTex = sp1 * 0.6 + sp2 * 0.4;

  /* ── swirl: broad golden crema arms with darker coffee channels ── */
  float churn = n2 * 0.52 + n3 * 0.48;
  float crema = smoothstep(0.30, 0.53, churn + (n1 - 0.5) * 0.18);
  float channel = smoothstep(0.18, 0.54, n4 * 0.5 + n3 * 0.5 + (n2 - 0.5) * 0.35);
  crema = clamp(crema * mix(0.78, 1.02, channel) * 0.96 + 0.29, 0.0, 1.0);

  /* thinner coffee veins winding through the crema arms */
  float vein = smoothstep(0.55, 0.74, n3 * 0.55 + n4 * 0.45 + n2 * 0.22);
  crema = clamp(crema - vein * 0.08, 0.0, 1.0);

  /* pale foam gathers against the wall in calmer patches */
  float wall = smoothstep(0.70, 0.92, r) * (1.0 - smoothstep(0.945, 1.0, r));
  float foam = smoothstep(0.30, 0.70, foamTex + n3 * 0.3);
  crema = clamp(crema + wall * foam * 0.26, 0.0, 1.0);

  /* ── palette: espresso, golden crema, warm foam ── */
  vec3 coffeeDeep = vec3(0.040, 0.021, 0.009);
  vec3 coffeeMid  = vec3(0.155, 0.080, 0.035);
  vec3 cremaDark  = vec3(0.450, 0.250, 0.098);
  vec3 cremaMid   = vec3(0.760, 0.470, 0.195);
  vec3 cremaLight = vec3(0.940, 0.690, 0.370);
  vec3 cremaFoam  = vec3(1.000, 0.925, 0.770);

  vec3 liquid = mix(coffeeDeep, coffeeMid, smoothstep(0.15, 0.85, n3));
  vec3 cremaCol = mix(cremaDark, cremaMid, smoothstep(0.22, 0.72, n2 * 0.72 + sp2 * 0.30));
  cremaCol = mix(cremaCol, cremaLight, smoothstep(0.44, 0.86, n3 * 0.55 + sp1 * 0.30));
  cremaCol = mix(cremaCol, cremaFoam, smoothstep(0.58, 0.94, sp1 * 0.68 + n4 * 0.36) * 0.45);

  vec3 col = mix(liquid, cremaCol, crema);

  /* foam speckle + glossy bubbles */
  col *= mix(0.958, 1.028, sp1);
  float bubble = smoothstep(0.895, 0.985, sp2);
  col = mix(col, cremaFoam, bubble * crema * 0.30);

  /* espresso-ground specks */
  float grounds = smoothstep(0.80, 0.96, vnoise(uv * 38.0 + 3.7));
  col = mix(col, vec3(0.10, 0.055, 0.024), grounds * 0.26);

  /* ── light ── */
  /* glancing key from upper-left: bright face, deep shade at lower-right */
  float ld = dot(normalize(uv + 1e-4), normalize(vec2(-0.58, 0.815)));
  float face = 0.5 + 0.5 * ld;
  vec3 shade = mix(vec3(0.54, 0.46, 0.38), vec3(1.04, 1.00, 0.95), smoothstep(0.0, 1.0, face));
  col *= shade;

  /* broad warm highlight */
  vec2 keyPos = vec2(-0.38, 0.44);
  vec2 kd = uv - keyPos;
  float key = exp(-dot(kd, kd) * 3.0);
  col += (cremaCol * 0.78 + vec3(0.055, 0.030, 0.012)) * key * (0.25 + 0.75 * crema);

  /* soft diagonal window reflection, selling the wet surface */
  float diag = uv.x * 0.52 + uv.y * 0.85;
  float sheen = exp(-pow((diag - 0.16) / 0.26, 2.0));
  col += vec3(0.90, 0.78, 0.58) * sheen * (0.05 + 0.11 * crema);

  /* specular crescent on the upper-left wall */
  vec2 L = normalize(vec2(-0.55, 0.78));
  float rim = smoothstep(0.64, 0.84, r) * (1.0 - smoothstep(0.90, 1.0, r));
  float gloss = pow(max(dot(normalize(uv + 1e-4), L), 0.0), 10.0) * rim;
  col += vec3(1.0, 0.87, 0.66) * gloss * (0.34 + 0.52 * crema);

  /* vortex dip in the eye */
  float dip = 1.0 - smoothstep(0.03, 0.26, r);
  col = mix(col, coffeeDeep * 1.7 + vec3(0.03, 0.016, 0.006), dip * 0.32);
  float caustic = smoothstep(0.10, 0.15, r) * (1.0 - smoothstep(0.17, 0.27, r));
  col += vec3(0.60, 0.38, 0.16) * caustic * 0.28;

  /* ── contact shadow at the ceramic wall ── */
  float contact = smoothstep(0.90, 1.0, r);
  col *= 1.0 - 0.30 * contact;
  col += vec3(0.16, 0.09, 0.036) * smoothstep(0.915, 0.968, r)
       * (1.0 - smoothstep(0.968, 1.0, r)) * 0.34;

  /* ── drifting steam veil ── */
  float veil = fbm(vec2(uv.x * 0.9 + t * 0.06, uv.y * 0.5 - t * 0.19) * 1.6 + 4.0);
  float veilMask = smoothstep(0.55, 0.86, veil) * (1.0 - uReduced * 0.65);
  col = mix(col, col * 1.28 + vec3(0.04, 0.024, 0.010), veilMask * 0.12);

  /* ── vignette inside the cup ── */
  col *= 1.0 - 0.26 * smoothstep(0.55, 1.05, r);

  /* ── intro swell / exit glow ── */
  col += (cremaCol * 0.70 + vec3(0.04, 0.02, 0.008)) * uIntro * (0.10 + 0.25 * crema);
  col += (vec3(0.38, 0.21, 0.09) * crema + vec3(0.04, 0.024, 0.012)) * uExit * 0.8;
  col *= 1.0 - 0.14 * uExit;

  /* ── filmic curve, a little saturation, dither ── */
  col = col / (col + vec3(0.78)) * 1.48;
  col = pow(max(col, 0.0), vec3(0.92));
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(lum), col, 1.10);
  col += (hash21(gl_FragCoord.xy + fract(t) * 97.0) - 0.5) * 0.004;

  gl_FragColor = vec4(col, 1.0);
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function createGLRenderer(canvas) {
  let gl = null;
  try {
    gl =
      canvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'low-power',
        preserveDrawingBuffer: false,
      }) ||
      canvas.getContext('experimental-webgl', { alpha: false, antialias: false, depth: false });
  } catch (err) {
    gl = null;
  }
  if (!gl) return null;

  const vs = compile(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  const program = gl.createProgram();
  if (!vs || !fs || !program) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    if (program) gl.deleteProgram(program);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  // Full-screen triangle strip.
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const uTime = gl.getUniformLocation(program, 'uTime');
  const uIntro = gl.getUniformLocation(program, 'uIntro');
  const uExit = gl.getUniformLocation(program, 'uExit');
  const uReduced = gl.getUniformLocation(program, 'uReduced');

  let contextLost = false;
  canvas.addEventListener('webglcontextlost', onLost, false);
  function onLost(e) {
    e.preventDefault();
    contextLost = true;
  }

  return {
    kind: 'webgl',
    lost: () => contextLost,
    resize(w, h) {
      const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
      const bw = Math.max(1, Math.round(w * dpr));
      const bh = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      gl.viewport(0, 0, bw, bh);
    },
    render(state) {
      if (contextLost) return;
      gl.useProgram(program);
      gl.uniform1f(uTime, state.time);
      gl.uniform1f(uIntro, state.intro);
      gl.uniform1f(uExit, state.exit);
      gl.uniform1f(uReduced, state.reduce ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', onLost, false);
      try {
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      } catch (err) {
        /* context already gone */
      }
    },
  };
}

/* ─────────────────────────────────────────────────────────────────────────────
 * Canvas2D fallback — same picture, computed per pixel at low resolution and
 * smoothed up. Only used when WebGL is unavailable.
 * ──────────────────────────────────────────────────────────────────────────── */

function create2DRenderer(canvas) {
  let ctx = null;
  try {
    ctx = canvas.getContext('2d', { alpha: false });
  } catch (err) {
    ctx = null;
  }
  if (!ctx) return null;

  const N = 128;
  const off = document.createElement('canvas');
  off.width = N;
  off.height = N;
  const octx = off.getContext('2d', { alpha: false });
  if (!octx) return null;
  const image = octx.createImageData(N, N);
  const data = image.data;
  let renderSkip = false;

  const fract = (x) => x - Math.floor(x);
  function hash(x, y) {
    let px = fract(x * 0.1031);
    let py = fract(y * 0.1031);
    const pz = fract(x * 0.1031 + y * 0.1031);
    const d = px * (py + 33.33) + py * (pz + 33.33) + pz * (px + 33.33);
    px += d;
    py += d;
    return fract((px + py) * (px + py + 1.0) * 0.5);
  }
  function noise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy);
    const b = hash(ix + 1, iy);
    const c = hash(ix, iy + 1);
    const d = hash(ix + 1, iy + 1);
    const x1 = a + (b - a) * ux;
    const x2 = c + (d - c) * ux;
    return x1 + (x2 - x1) * uy;
  }
  function fbm(x, y, octaves) {
    let v = 0;
    let amp = 0.5;
    let px = x;
    let py = y;
    for (let i = 0; i < octaves; i += 1) {
      v += amp * noise(px, py);
      const nx = 0.8 * px - 0.6 * py;
      py = 0.6 * px + 0.8 * py;
      px = nx * 2.03 + 13.7;
      py = py * 2.03 + 7.1;
      amp *= 0.5;
    }
    return v;
  }
  function smooth(a, b, x) {
    const t = clamp01((x - a) / (b - a || 1e-5));
    return t * t * (3 - 2 * t);
  }
  const M = (v) => (v > 1 ? 1 : v < 0 ? 0 : v);

  return {
    kind: '2d',
    lost: () => false,
    resize(w, h) {
      const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
      const bw = Math.max(1, Math.round(w * dpr));
      const bh = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
    },
    render(state) {
      // The per-pixel fallback is expensive; 30 fps is plenty for a fade-in.
      renderSkip = !renderSkip;
      if (renderSkip) return;
      const t = state.time;
      const spin = t * 0.52;
      for (let j = 0; j < N; j += 1) {
        const uy = -((j + 0.5) / N * 2 - 1);
        for (let i = 0; i < N; i += 1) {
          const ux = ((i + 0.5) / N) * 2 - 1;
          const r = Math.hypot(ux, uy);
          const ang = Math.atan2(uy, ux);
          const swirl = ang + 2.55 * Math.log(Math.max(r, 0.045)) - spin;
          const band = 0.55 + 1.55 * r;
          const qx = Math.cos(swirl) * band;
          const qy = Math.sin(swirl) * band;

          const n1 = fbm(qx * 1.3, qy * 1.3 + t * 0.05, 3);
          const n2 = fbm(qx * 2.45 + n1 * 1.3, qy * 2.45 + n1 * 1.3 + t * 0.035, 3);
          const n3 = fbm(qx * 5.1 + n2 * 1.8 - t * 0.06, qy * 5.1 + n2 * 1.8, 2);
          const n4 = fbm(qx * 10.5 + n2 * 2.3, qy * 10.5 + n2 * 2.3 + t * 0.08, 2);

          const churn = n2 * 0.6 + n3 * 0.42 + n1 * 0.16;
          let crema = smooth(0.3, 0.57, churn);
          const filament = smooth(0.47, 0.6, n3 * 0.55 + n4 * 0.55);
          crema = M(crema * 0.84 + filament * 0.55);
          const wall = smooth(0.6, 0.9, r) * (1 - smooth(0.935, 1, r));
          crema = M(crema + wall * (0.28 + 0.26 * n3));
          const eye = 1 - smooth(0, 0.44, r);
          crema = M(crema + eye * (0.4 + 0.28 * n2));

          const mix3 = (a, b, k) => a + (b - a) * k;
          const liq = mix3(0.030, 0.105, smooth(0.1, 0.9, n3));
          let cr = mix3(0.255, 0.48, smooth(0.22, 0.78, n2));
          let cg = mix3(0.132, 0.27, smooth(0.22, 0.78, n2));
          let cb = mix3(0.058, 0.12, smooth(0.22, 0.78, n2));
          const lk = smooth(0.48, 0.88, n3 * 0.6 + n1 * 0.55);
          cr = mix3(cr, 0.76, lk);
          cg = mix3(cg, 0.52, lk);
          cb = mix3(cb, 0.285, lk);
          const mk = smooth(0.68, 0.98, n4) * 0.6;
          cr = mix3(cr, 0.93, mk);
          cg = mix3(cg, 0.8, mk);
          cb = mix3(cb, 0.605, mk);

          let R = mix3(liq, cr, crema);
          let G = mix3(liq * 0.56, cg, crema);
          let B = mix3(liq * 0.29, cb, crema);

          const kx = ux + 0.36;
          const ky = uy - 0.46;
          const key = Math.exp(-(kx * kx + ky * ky) * 2.9);
          const kk = key * (0.26 + 0.74 * crema);
          R += (cr * 0.62 + 0.05) * kk;
          G += (cg * 0.62 + 0.028) * kk;
          B += (cb * 0.62 + 0.012) * kk;

          const contact = smooth(0.84, 1, r);
          const dim = 1 - 0.52 * contact;
          R *= dim;
          G *= dim;
          B *= dim;
          const vig = 1 - 0.3 * smooth(0.55, 1.06, r);
          R *= vig;
          G *= vig;
          B *= vig;

          // filmic curve, matching the shader
          R = (R / (R + 0.72)) * 1.34;
          G = (G / (G + 0.72)) * 1.34;
          B = (B / (B + 0.72)) * 1.34;

          const p = (j * N + i) * 4;
          data[p] = Math.pow(R, 0.94) * 255;
          data[p + 1] = Math.pow(G, 0.94) * 255;
          data[p + 2] = Math.pow(B, 0.94) * 255;
          data[p + 3] = 255;
        }
      }
      octx.putImageData(image, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
    },
    dispose() {},
  };
}

/* ─────────────────────────────────────────────────────────────────────────────
 * build the dust motes (static positions, CSS-animated drift)
 * ──────────────────────────────────────────────────────────────────────────── */

function seedDust(host) {
  if (!host) return;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < 14; i += 1) {
    const mote = document.createElement('i');
    const x = 5 + Math.random() * 90;
    const y = 8 + Math.random() * 84;
    const size = 0.8 + Math.random() * 1.5;
    styleMote(mote, x, y, size);
    frag.append(mote);
  }
  host.append(frag);
}

function styleMote(mote, x, y, size) {
  mote.style.setProperty('--cl-x', `${x.toFixed(1)}%`);
  mote.style.setProperty('--cl-y', `${y.toFixed(1)}%`);
  mote.style.setProperty('--cl-w', `${size.toFixed(2)}px`);
  mote.style.setProperty('--cl-o', (0.05 + Math.random() * 0.12).toFixed(3));
  mote.style.setProperty('--cl-dur', `${(16 + Math.random() * 18).toFixed(1)}s`);
  mote.style.setProperty('--cl-delay', `${(-Math.random() * 20).toFixed(1)}s`);
  mote.style.setProperty('--cl-dx', `${(Math.random() * 16 - 8).toFixed(1)}px`);
  mote.style.setProperty('--cl-dy', `${(-34 - Math.random() * 46).toFixed(1)}px`);
}

/* ─────────────────────────────────────────────────────────────────────────────
 * public factory
 * ──────────────────────────────────────────────────────────────────────────── */

export function createCoffeeLoader({ mount, brand = {}, reducedMotion } = {}) {
  if (typeof document === 'undefined') {
    throw new Error('createCoffeeLoader() needs a DOM');
  }

  const mediaReduce =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
  const reduce = typeof reducedMotion === 'boolean' ? reducedMotion : mediaReduce;

  const copy = {
    name: typeof brand.name === 'string' && brand.name ? brand.name : BRAND_FALLBACK.name,
    nameZh:
      typeof brand.nameZh === 'string' && brand.nameZh ? brand.nameZh : BRAND_FALLBACK.nameZh,
    tagline:
      typeof brand.tagline === 'string' && brand.tagline ? brand.tagline : BRAND_FALLBACK.tagline,
  };

  const host =
    mount && mount.nodeType === 1
      ? mount
      : document.getElementById('loader-root') || document.body;

  /* ── DOM ── */
  const el = document.createElement('div');
  el.className = 'coffee-loader';
  el.setAttribute('data-cl-state', 'boot');
  el.setAttribute('aria-busy', 'true');
  if (reduce) el.setAttribute('data-cl-reduced', 'true');
  el.innerHTML = MARKUP;

  el.querySelector('[data-cl-brand-en]').textContent = copy.name;
  el.querySelector('[data-cl-brand-zh]').textContent = copy.nameZh;
  el.querySelector('[data-cl-brand-tagline]').textContent = copy.tagline;

  const q = {
    canvas: el.querySelector('[data-cl-canvas]'),
    ticks: el.querySelector('[data-cl-ticks]'),
    arc: el.querySelector('[data-cl-arc]'),
    bead: el.querySelector('[data-cl-bead]'),
    beadHalo: el.querySelector('[data-cl-bead-halo]'),
    num: el.querySelector('[data-cl-num]'),
    fill: el.querySelector('[data-cl-fill]'),
    spark: el.querySelector('[data-cl-spark]'),
    status: el.querySelector('[data-cl-status]'),
    en: el.querySelector('[data-cl-en]'),
    zh: el.querySelector('[data-cl-zh]'),
    slash: el.querySelector('[data-cl-slash]') || el.querySelector('.cl-meter__slash'),
    live: el.querySelector('[data-cl-live]'),
    steam: el.querySelector('.cl-steam'),
  };

  seedDust(el.querySelector('[data-cl-dust]'));

  // Dial ticks: 72 marks, every 6th one long. 12 o'clock is the start.
  if (q.ticks) {
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 72; i += 1) {
      const angle = (i / 72) * Math.PI * 2 - Math.PI / 2;
      const major = i % 6 === 0;
      const inner = major ? 46.0 : 46.85;
      const outer = 47.7;
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', (50 + Math.cos(angle) * inner).toFixed(2));
      line.setAttribute('y1', (50 + Math.sin(angle) * inner).toFixed(2));
      line.setAttribute('x2', (50 + Math.cos(angle) * outer).toFixed(2));
      line.setAttribute('y2', (50 + Math.sin(angle) * outer).toFixed(2));
      line.setAttribute('class', major ? 'cl-dial__tick cl-dial__tick--major' : 'cl-dial__tick');
      frag.append(line);
    }
    q.ticks.append(frag);
  }

  host.append(el);

  /* ── renderer (WebGL, then 2D fallback) ── */
  let renderer = null;
  try {
    renderer = createGLRenderer(q.canvas);
  } catch (err) {
    renderer = null;
  }
  if (!renderer) {
    try {
      renderer = create2DRenderer(q.canvas);
    } catch (err) {
      renderer = null;
    }
  }
  if (!renderer) {
    el.classList.add('cl-is-flat');
  }

  /* ── state ── */
  let destroyed = false;
  let removed = false;
  let finishing = false;
  let rafId = 0;
  let lastNow = 0;
  let bootRaf1 = 0;
  let bootRaf2 = 0;
  const startedAt = performance.now();
  let flow = 6; // start a little way into the swirl (already alive on frame 1)
  let intro = reduce ? 0.25 : 0.55;
  let exit = 0;
  let exiting = false;
  let target = 0;
  let shown = 0;
  let customLabel = '';
  let lastPct = -1;
  let lastStage = -1;
  let lastLivePct = -1;
  let lastLiveAt = 0;
  let finishPromise = null;
  const timers = new Set();

  const later = (fn, ms) => {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  };

  /* ── sizing ── */
  let ro = null;
  function resize() {
    if (!renderer || destroyed) return;
    const w = q.canvas.clientWidth;
    const h = q.canvas.clientHeight;
    if (w < 2 || h < 2) return;
    renderer.resize(w, h);
  }
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(resize);
    ro.observe(q.canvas);
  }
  window.addEventListener('resize', resize, { passive: true });

  /* ── status copy ── */
  function applyStage(index, animate) {
    const stage = STAGES[index] || STAGES[0];
    const hasCustom = customLabel.length > 0;
    q.en.textContent = hasCustom ? customLabel : stage.en;
    q.zh.textContent = hasCustom ? '' : stage.zh;
    if (q.slash) q.slash.hidden = hasCustom;
    if (q.zh) q.zh.hidden = hasCustom;
    if (animate && !reduce) {
      q.status.classList.remove('cl-is-swap');
      // force a reflow so the tiny swap animation replays
      void q.status.offsetWidth;
      q.status.classList.add('cl-is-swap');
    }
    announce(lastPct < 0 ? 0 : lastPct, index, true);
  }

  function announce(pct, stageIdx, force) {
    const stage = STAGES[stageIdx] || STAGES[0];
    const now = performance.now();
    const bucket = Math.floor(pct / 10);
    const bucketChanged = bucket !== Math.floor(lastLivePct / 10);
    if (!force && !bucketChanged && pct !== 100) return;
    if (!force && pct !== 100 && now - lastLiveAt < 280) return;
    const head = customLabel || `${stage.zh} ${stage.en}`;
    const text = `${head} ${pct}%`;
    if (q.live.textContent !== text) q.live.textContent = text;
    lastLivePct = pct;
    lastLiveAt = now;
  }

  /* ── per-frame UI ── */
  function updateUI() {
    const p = shown;
    const pct = Math.round(p * 100);
    const arcOffset = 100 - p * 100;

    if (q.arc) q.arc.style.strokeDashoffset = arcOffset.toFixed(2);
    if (q.fill) q.fill.style.transform = `scaleX(${p.toFixed(4)})`;
    if (q.spark) q.spark.style.left = `${(p * 100).toFixed(2)}%`;

    if (q.bead) {
      const a = -Math.PI / 2 + p * Math.PI * 2;
      const bx = 50 + Math.cos(a) * 48.5;
      const by = 50 + Math.sin(a) * 48.5;
      q.bead.setAttribute('cx', bx.toFixed(2));
      q.bead.setAttribute('cy', by.toFixed(2));
      if (q.beadHalo) {
        q.beadHalo.setAttribute('cx', bx.toFixed(2));
        q.beadHalo.setAttribute('cy', by.toFixed(2));
      }
    }

    if (pct !== lastPct) {
      lastPct = pct;
      if (q.num) q.num.textContent = String(pct).padStart(3, '0');
      const stageIdx = stageIndexFor(p);
      if (stageIdx !== lastStage) {
        lastStage = stageIdx;
        applyStage(stageIdx, true);
      }
      announce(pct, lastStage, false);
    }
  }

  /* ── main loop ── */
  function frame(now) {
    if (destroyed || removed) return;
    rafId = requestAnimationFrame(frame);

    const dt = lastNow ? Math.min(0.064, Math.max(0, (now - lastNow) / 1000)) : 0.016;
    lastNow = now;

    // Spring the display value towards the (monotonic) target.
    if (target > shown) {
      const k = reduce ? 30 : 7.2;
      shown += (target - shown) * (1 - Math.exp(-dt * k));
      if (target - shown < 0.0008) shown = target;
    } else if (target < shown) {
      shown = target;
    }

    const rate = (reduce ? 0.24 : 1) * (1 + intro * 1.25 + exit * 2.4);
    flow += dt * rate;
    intro = Math.max(0, intro - dt * 1.15);
    if (exiting) exit = Math.min(1, exit + dt * 3.4);

    updateUI();

    if (renderer) {
      if (renderer.lost && renderer.lost() && renderer.kind === 'webgl') {
        // Rare: GPU context dropped. Swap to the 2D fallback and keep going.
        try {
          renderer.dispose();
        } catch (err) {
          /* noop */
        }
        renderer = create2DRenderer(q.canvas);
        resize();
      }
      if (renderer) {
        renderer.render({ time: flow, progress: shown, intro, exit, reduce });
      }
    }
  }

  /* ── boot ── */
  bootRaf1 = requestAnimationFrame(() => {
    bootRaf1 = 0;
    bootRaf2 = requestAnimationFrame(() => {
      bootRaf2 = 0;
      if (destroyed || removed) return;
      el.setAttribute('data-cl-state', el.getAttribute('data-cl-ready') === 'true' ? 'ready' : 'live');
    });
  });
  rafId = requestAnimationFrame(frame);
  resize();
  applyStage(0, false);
  updateUI();

  /* ── visibility pause ── */
  function onVisibility() {
    if (destroyed || removed) return;
    if (document.hidden) {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      lastNow = 0;
    } else if (!rafId) {
      lastNow = 0;
      rafId = requestAnimationFrame(frame);
    }
  }
  document.addEventListener('visibilitychange', onVisibility);

  /* ── teardown ── */
  function teardown() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    if (bootRaf1) cancelAnimationFrame(bootRaf1);
    if (bootRaf2) cancelAnimationFrame(bootRaf2);
    bootRaf1 = 0;
    bootRaf2 = 0;
    ro?.disconnect();
    ro = null;
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVisibility);
    timers.forEach((id) => clearTimeout(id));
    timers.clear();
    try {
      renderer?.dispose();
    } catch (err) {
      /* noop */
    }
    renderer = null;
    el.setAttribute('aria-busy', 'false');
    el.setAttribute('data-cl-state', 'gone');
  }

  function removeEl() {
    if (removed) return;
    removed = true;
    if (el.parentNode) el.parentNode.removeChild(el);
  }

  let settle = null;
  function resolveFinish() {
    if (settle) settle();
  }

  /* ── public API ── */
  const api = {
    setProgress(value, label) {
      if (destroyed || finishing) return;
      const v = typeof value === 'number' && Number.isFinite(value) ? clamp01(value) : 0;
      // Progress is monotonic: late / out-of-order lower values are ignored.
      if (v > target) target = v;
      if (typeof label === 'string' && label.trim()) {
        customLabel = label.trim().slice(0, 64);
        if (lastStage >= 0) applyStage(lastStage, true);
      }
    },

    playIntro() {
      if (destroyed || finishing) return;
      intro = reduce ? 0.5 : 1.15;
      if (el.getAttribute('data-cl-state') === 'live') {
        el.setAttribute('data-cl-state', 'ready');
      } else {
        el.setAttribute('data-cl-ready', 'true');
      }
    },

    finish() {
      if (finishPromise) return finishPromise;
      finishPromise = new Promise((resolve) => {
        settle = resolve;
      });
      if (destroyed) {
        resolveFinish();
        return finishPromise;
      }

      finishing = true;
      target = 1; // the dial completes during the closing swirl

      const elapsed = performance.now() - startedAt;
      const vortexWait = Math.max(0, MIN_VORTEX_MS - elapsed);
      // Give the dial a moment to catch up if it was behind, but never add
      // more than a beat: this loader must not drag.
      const catchUp = shown > 0.992 ? 0 : 320;
      const wait = Math.max(vortexWait, catchUp);
      const fadeMs = reduce ? REDUCED_FADE_MS : FADE_MS;

      let faded = false;
      const endFade = () => {
        if (faded) return;
        faded = true;
        el.removeEventListener('transitionend', onFadeEnd);
        teardown();
        removeEl();
        resolveFinish();
      };
      const onFadeEnd = (e) => {
        if (e.target !== el || e.propertyName !== 'opacity') return;
        endFade();
      };

      later(() => {
        if (destroyed || removed) {
          endFade();
          return;
        }
        exiting = true; // the closing glow/spin belongs to the fade, not the wait
        el.addEventListener('transitionend', onFadeEnd);
        el.setAttribute('data-cl-state', 'leaving');
        // Safety net (reduced-motion CSS, interrupted transitions, old browsers).
        later(endFade, fadeMs + 200);
      }, wait);

      return finishPromise;
    },

    destroy() {
      if (destroyed) return;
      destroyed = true;
      teardown();
      removeEl();
      resolveFinish();
    },
  };

  return api;
}

export default createCoffeeLoader;
