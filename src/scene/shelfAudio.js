/**
 * 置物柜的合成器 · shelfAudio
 *
 * 全部用 WebAudio 现场合成：没有音频文件、没有网络请求、不需要用户下载。
 * 六种音色对应六种材质——玻璃、豆罐、瓷杯、陶罐、铜壶、黄铜，每一种都由
 * “若干分音 + 一段噪声瞬态 + 一个阻尼包络”拼出来，音高由 `data/shelf.js`
 * 的 MIDI 编号决定。
 *
 * 设计约束：
 * - 第一次真正发声必须发生在用户手势之后（键盘/点击），所以 AudioContext
 *   是懒创建的；`strike()` 里会顺手 resume()。
 * - 同时发声数有上限，狂敲键盘不会把 CPU 敲爆。
 * - `context` 参数允许传一个 OfflineAudioContext 进来离线渲染，脚本里靠它
 *   量响度做验证（见 scripts/shelf-check.mjs）。
 */
import { noteHz } from '../data/shelf.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function createShelfAudio({ reducedMotion = false, context = null, volume = 1.35 } = {}) {
  let ctx = context;
  let bus = null;
  let master = null;
  let noiseBuffer = null;
  let muted = false;
  let disposed = false;
  let voices = 0;

  const MAX_VOICES = 16;
  const NOISE_SECONDS = 2;

  /* ── 基础设施 ────────────────────────────────────────────────────── */

  function ensure() {
    if (disposed) return null;
    if (ctx) return ctx;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor({ latencyHint: 'interactive' });
    } catch (error) {
      console.warn('[uc] WebAudio unavailable, the shelf will stay silent', error);
      ctx = null;
    }
    return ctx;
  }

  function makeNoise() {
    const length = Math.floor(ctx.sampleRate * NOISE_SECONDS);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      data[i] = last;
    }
    return buffer;
  }

  /** 一小段“房间”：噪声尾巴 + 单调衰减，够暖、够短。 */
  function makeImpulse(seconds = 1.9, decay = 3.4) {
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      let lowpassed = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const white = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
        lowpassed = lowpassed * 0.84 + white * 0.16;
        data[i] = lowpassed;
      }
    }
    return buffer;
  }

  function ensureGraph() {
    if (!ensure()) return null;
    if (bus) return bus;

    noiseBuffer = makeNoise();

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 20;
    compressor.ratio.value = 3.4;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.22;

    const dry = ctx.createGain();
    dry.gain.value = 0.92;

    const send = ctx.createGain();
    send.gain.value = 0.34;

    const reverb = ctx.createConvolver();
    reverb.buffer = makeImpulse();

    master = ctx.createGain();
    master.gain.value = muted ? 0.0001 : volume;

    bus = ctx.createGain();
    bus.gain.value = 0.9;

    bus.connect(dry);
    dry.connect(compressor);
    bus.connect(send);
    send.connect(reverb);
    reverb.connect(compressor);
    compressor.connect(master);
    master.connect(ctx.destination);

    return bus;
  }

  /* ── 声音零件 ────────────────────────────────────────────────────── */

  /** 若干个正弦/三角分音，按 ratio 叠成“打击体”。 */
  function ping({ freq, t0, out, partials, decay, type = 'sine', bend = 1 }) {
    for (const [ratio, level] of partials) {
      const partialFreq = freq * ratio;
      const partialDecay = decay / Math.pow(ratio, 0.42);
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(partialFreq, t0);
      if (bend !== 1) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, partialFreq * bend), t0 + partialDecay * 0.7);
      }
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.exponentialRampToValueAtTime(level, t0 + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + partialDecay);
      osc.connect(env);
      env.connect(out);
      osc.start(t0);
      osc.stop(t0 + partialDecay + 0.04);
    }
  }

  /** 一段被带通/高通塑形的噪声：敲击的“咔”、豆子的“哗啦”。 */
  function hiss({ t0, out, duration, freq, q = 1, level = 0.08, type = 'bandpass', delay = 0 }) {
    if (!noiseBuffer) return;
    const start = t0 + delay;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(level, start + Math.min(0.012, duration * 0.25));
    env.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    source.connect(filter);
    filter.connect(env);
    env.connect(out);
    source.start(start, Math.random() * (NOISE_SECONDS - 0.2));
    source.stop(start + duration + 0.02);
  }

  /** FM 铃声：黄铜、金属那一下“铛”。 */
  function bell({ freq, t0, out, ratio = 1.41, index = 2.2, decay = 1.4, level = 0.4 }) {
    const carrier = ctx.createOscillator();
    carrier.type = 'sine';
    carrier.frequency.value = freq;

    const modulator = ctx.createOscillator();
    modulator.type = 'sine';
    modulator.frequency.value = freq * ratio;

    const modulation = ctx.createGain();
    modulation.gain.setValueAtTime(freq * index, t0);
    modulation.gain.exponentialRampToValueAtTime(Math.max(1, freq * 0.02), t0 + decay * 0.6);

    modulator.connect(modulation);
    modulation.connect(carrier.frequency);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(level, t0 + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);

    carrier.connect(env);
    env.connect(out);
    carrier.start(t0);
    carrier.stop(t0 + decay + 0.05);
    modulator.start(t0);
    modulator.stop(t0 + decay + 0.05);
  }

  /* ── 六种材质 ────────────────────────────────────────────────────── */

  const RECIPES = {
    /** 玻璃瓶：清亮、余音长，一点点玻璃的“汽”。 */
    glass({ freq, t0, out }) {
      const decay = clamp(1.35 - (freq - 200) / 1600, 0.7, 1.35);
      ping({ freq, t0, out, decay, partials: [[1, 0.42], [2.76, 0.13], [5.4, 0.045]], bend: 0.996 });
      hiss({ t0, out, duration: 0.05, freq: clamp(freq * 8, 2600, 9500), q: 4, level: 0.05 });
      return decay + 0.3;
    },

    /** 豆罐：玻璃盖 + 里头的豆子哗啦一下。 */
    jar({ freq, t0, out }) {
      ping({ freq, t0, out, decay: 0.62, partials: [[1, 0.34], [2.4, 0.1], [4.1, 0.04]], bend: 0.99 });
      for (let i = 0; i < 4; i++) {
        hiss({
          t0,
          out,
          duration: 0.06 + Math.random() * 0.05,
          freq: 2200 + Math.random() * 1800,
          q: 2,
          level: 0.05 + Math.random() * 0.035,
          delay: 0.012 + i * 0.035 + Math.random() * 0.012,
        });
      }
      return 0.95;
    },

    /** 陶瓷杯：短、闷、带一点瓷片的高频。 */
    ceramic({ freq, t0, out }) {
      ping({ freq, t0, out, decay: 0.5, partials: [[1, 0.36], [1.94, 0.12], [3.1, 0.055]], bend: 0.988 });
      hiss({ t0, out, duration: 0.055, freq: clamp(freq * 4.4, 1800, 7200), q: 3.4, level: 0.085 });
      return 0.8;
    },

    /** 陶罐 / 铁皮罐：分音多、余音带金属味。 */
    tin({ freq, t0, out }) {
      ping({
        freq,
        t0,
        out,
        decay: 0.9,
        partials: [[1, 0.3], [2.02, 0.13], [3.94, 0.07], [5.22, 0.035]],
        bend: 0.994,
      });
      hiss({ t0, out, duration: 0.04, freq: 5200, q: 2.2, level: 0.06, type: 'highpass' });
      return 1.2;
    },

    /** 铜壶：低音厚一点，带极轻的颤音。 */
    copper({ freq, t0, out }) {
      ping({ freq, t0, out, decay: 1.1, partials: [[1, 0.4], [2.02, 0.1], [3.02, 0.05]], bend: 0.985 });
      const body = ctx.createOscillator();
      body.type = 'sawtooth';
      body.frequency.setValueAtTime(freq * 0.5, t0);
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(620, t0);
      lowpass.Q.value = 1.2;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.exponentialRampToValueAtTime(0.1, t0 + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.7);
      body.connect(lowpass);
      lowpass.connect(env);
      env.connect(out);
      body.start(t0);
      body.stop(t0 + 0.75);
      hiss({ t0, out, duration: 0.05, freq: 1400, q: 1.4, level: 0.05 });
      return 1.4;
    },

    /** 黄铜秤：FM 钟声，最亮的一件。 */
    brass({ freq, t0, out }) {
      bell({ freq, t0, out, ratio: 1.41, index: 2.4, decay: 1.25, level: 0.34 });
      ping({ freq, t0, out, decay: 1.5, partials: [[1, 0.16], [2.41, 0.07], [3.9, 0.035]], bend: 0.999 });
      return 1.6;
    },
  };

  /* ── 对外接口 ────────────────────────────────────────────────────── */

  function strike({ note = 60, material = 'glass', gain = 1, pan = 0, at = 0 } = {}) {
    const graph = ensureGraph();
    if (!graph || muted || disposed) return 0;
    if (voices >= MAX_VOICES) return 0;
    const offline = typeof ctx.startRendering === 'function';
    if (!offline && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }

    const t0 = (ctx.currentTime || 0) + Math.max(0, at) + 0.01;
    const freq = noteHz(note);

    const out = ctx.createGain();
    out.gain.value = clamp(0.92 * gain, 0.02, 1.4);

    let panner = null;
    if (typeof ctx.createStereoPanner === 'function') {
      panner = ctx.createStereoPanner();
      panner.pan.value = clamp(pan, -1, 1);
      out.connect(panner);
      panner.connect(graph);
    } else {
      out.connect(graph);
    }

    const recipe = RECIPES[material] ?? RECIPES.glass;
    const life = recipe({ freq, t0, out }) || 1;

    voices += 1;
    const release = () => {
      voices = Math.max(0, voices - 1);
      try {
        out.disconnect();
        panner?.disconnect();
      } catch {
        /* disconnected twice is fine */
      }
    };
    if (offline) {
      // 离线渲染：不需要计时器，整张图会跟着上下文一起销毁。
    } else {
      window.setTimeout(release, Math.max(120, (life + 0.35) * 1000));
    }
    return life;
  }

  /** 弹幕飞出去时的一点风声（很轻，只是给延迟一个交代）。 */
  function whoosh({ pan = 0 } = {}) {
    const graph = ensureGraph();
    if (!graph || muted || disposed) return;
    if (typeof ctx.startRendering !== 'function' && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }
    const t0 = (ctx.currentTime || 0) + 0.005;
    const out = ctx.createGain();
    out.gain.value = 0.5;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = clamp(pan, -1, 1);
      out.connect(panner);
      panner.connect(graph);
      window.setTimeout(() => {
        try {
          out.disconnect();
          panner.disconnect();
        } catch {
          /* noop */
        }
      }, 600);
    } else {
      out.connect(graph);
      window.setTimeout(() => out.disconnect(), 600);
    }

    if (!noiseBuffer) return;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(2600, t0);
    filter.frequency.exponentialRampToValueAtTime(680, t0 + 0.16);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(0.035, t0 + 0.05);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.19);
    source.connect(filter);
    filter.connect(env);
    env.connect(out);
    source.start(t0, Math.random());
    source.stop(t0 + 0.22);
  }

  function setMuted(next) {
    muted = Boolean(next);
    if (master && ctx) {
      const now = ctx.currentTime || 0;
      master.gain.cancelScheduledValues?.(now);
      master.gain.setTargetAtTime(muted ? 0.0001 : volume, now, 0.03);
    }
    return muted;
  }

  function resume() {
    if (!ensureGraph()) return Promise.resolve();
    if (typeof ctx.startRendering === 'function') return Promise.resolve();
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') return ctx.resume().catch(() => {});
    return Promise.resolve();
  }

  function dispose() {
    disposed = true;
    try {
      master?.disconnect();
      bus?.disconnect();
    } catch {
      /* noop */
    }
    if (ctx && ctx !== context && typeof ctx.close === 'function') ctx.close().catch(() => {});
    ctx = null;
    bus = null;
    master = null;
    noiseBuffer = null;
  }

  return {
    strike,
    whoosh,
    resume,
    setMuted,
    isMuted: () => muted,
    dispose,
    get context() {
      return ctx;
    },
    get ready() {
      return Boolean(bus);
    },
    /** 离线验证用：把“音色 + 音高”拆开给测试脚本。 */
    recipes: Object.keys(RECIPES),
    reducedMotion,
  };
}
