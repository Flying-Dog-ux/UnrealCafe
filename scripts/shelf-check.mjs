/**
 * 置物柜（THE SHELF）验收脚本。
 *
 * 需要先启动站点（dev 或生产），然后：
 *   node scripts/shelf-check.mjs
 *   $env:BASE_URL='http://127.0.0.1:5174'; node scripts/shelf-check.mjs
 *
 * 覆盖：
 *   1. 全景里点置物柜 → 进入演奏模式（相机、键位表、模式标记）；
 *   2. 按键 → 弹幕起飞 → 命中（摇晃 + 音色 + 键位圆牌）；
 *   3. Esc / 面板按钮 / 路由跳转 都能退出演奏模式；
 *   4. 六种音色离线渲染后都不是静音，而且亮度各不相同；
 *   5. 竖屏 390×844：键位表不出画、被敲的那件一定在画内。
 */
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5173';
const OUT = '.artifacts/shelf-check';
fs.mkdirSync(OUT, { recursive: true });

let failures = 0;
const check = (condition, label, detail = '') => {
  if (condition) console.log(`  ok   ${label}`);
  else {
    failures += 1;
    console.error(`  FAIL ${label}${detail ? `  — ${detail}` : ''}`);
  }
};

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--hide-scrollbars'],
});

const openPage = async (viewport) => {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.getElementById('app')?.dataset.booted === 'true', null, { timeout: 45000 });
  await page.waitForTimeout(2000);
  return { page, errors };
};

const shelfRegionPoint = (page) =>
  page.evaluate(() => {
    const scene = window.__UC_APP__.scene;
    const v = scene.shelf.regionHitbox.position.clone();
    v.y += 0.06;
    v.project(scene.camera);
    return { x: ((v.x * 0.5 + 0.5) * innerWidth), y: ((-v.y * 0.5 + 0.5) * innerHeight) };
  });

try {
  /* ── 桌面 ─────────────────────────────────────────────────────────── */
  console.log(`\n置物柜验收 · ${BASE_URL}\n`);
  console.log('桌面 1600×900');
  const { page, errors } = await openPage({ width: 1600, height: 900 });

  // 悬停给出提示
  const region = await shelfRegionPoint(page);
  await page.mouse.move(region.x, region.y);
  await page.waitForTimeout(200);
  const hover = await page.evaluate(() => ({
    cue: document.getElementById('cue-text')?.textContent ?? '',
    cursor: document.getElementById('scene-canvas')?.style.cursor,
  }));
  check(hover.cue.includes('置物柜'), '悬停置物柜时底部提示会变', hover.cue);
  check(hover.cursor === 'pointer', '悬停置物柜时鼠标变成手型');

  // 点击进入
  await page.mouse.click(region.x, region.y);
  await page.waitForTimeout(2200);
  const entered = await page.evaluate(() => {
    const scene = window.__UC_APP__.scene;
    const shelf = scene.shelf;
    const project = (v) => {
      const p = v.clone().project(scene.camera);
      return { x: p.x * 0.5 + 0.5, y: -p.y * 0.5 + 0.5 };
    };
    const inFrame = shelf.props.filter((prop) => {
      const s = project(prop.center);
      return s.x > 0.02 && s.x < 0.98 && s.y > 0.02 && s.y < 0.98;
    }).length;
    return {
      mode: document.getElementById('app')?.dataset.mode,
      active: shelf.isActive(),
      props: shelf.props.length,
      inFrame,
      keys: document.querySelectorAll('.shelf-key').length,
      panelOpen: !!document.querySelector('.shelf-keys.is-open'),
      panelInert: document.querySelector('.shelf-keys')?.inert,
      fov: Math.round(scene.camera.fov),
      distance: +scene.rig.position.distanceTo(scene.rig.target).toFixed(2),
    };
  });
  await page.screenshot({ path: `${OUT}/desktop-shelf.png` });
  check(entered.mode === 'shelf', '点击置物柜后 app 进入 shelf 模式', entered.mode);
  check(entered.active && entered.panelOpen && entered.panelInert === false, '演奏面板打开且可交互');
  check(entered.props === 18, '认出十八件乐器', String(entered.props));
  check(entered.keys === 18, '键位表有十八个键', String(entered.keys));
  check(entered.inFrame >= 17, '桌面取景里十七件以上可见', `${entered.inFrame}/18`);
  check(entered.fov >= 30 && entered.fov <= 42, '演奏机位用中长焦', String(entered.fov));

  // 按键 → 弹幕 → 命中
  await page.keyboard.press('KeyA');
  await page.waitForTimeout(90);
  const flying = await page.evaluate(() => ({
    bullets: window.__UC_APP__.scene.shelf.bullets.length,
    dom: document.querySelectorAll('.shelf-bullet').length,
    text: document.querySelector('.shelf-bullet__text')?.textContent ?? '',
  }));
  check(flying.bullets >= 1 && flying.dom >= 1, '按键后弹幕出现在画面上', JSON.stringify(flying));
  check(flying.text.length > 0, '弹幕取自配置表', flying.text);

  await page.waitForFunction(
    () => window.__UC_APP__.scene.shelf.props.some((prop) => prop.wobble.t < prop.wobble.duration),
    null,
    { timeout: 3000 },
  ).catch(() => {});
  const hit = await page.evaluate(() => {
    const shelf = window.__UC_APP__.scene.shelf;
    const prop = shelf.props.find((item) => item.wobble.t < item.wobble.duration) ?? null;
    const q = prop?.pivot.quaternion;
    return {
      hit: Boolean(prop),
      tiltDeg: q ? +((2 * Math.acos(Math.min(1, Math.abs(q.w)))) * (180 / Math.PI)).toFixed(2) : 0,
      lift: prop ? +(prop.pivot.position.y - prop.baseY).toFixed(4) : 0,
      badge: document.querySelectorAll('.shelf-badge').length,
      shards: document.querySelectorAll('.shelf-shard').length,
      audio: shelf.audio?.context?.state,
      audioReady: shelf.audio?.ready,
      caption: document.querySelector('.shelf-keys__caption')?.textContent ?? '',
      hotKeys: document.querySelectorAll('.shelf-key.is-hot').length,
    };
  });
  await page.screenshot({ path: `${OUT}/desktop-hit.png` });
  check(hit.hit, '有器物被打中并开始摇晃');
  check(hit.tiltDeg > 0.05 && hit.tiltDeg < 6, '摇晃角度轻微（<6°）', `${hit.tiltDeg}°`);
  check(hit.lift >= 0, '倾斜时底座被抬起（不穿模）', String(hit.lift));
  check(hit.badge >= 1, '命中点落下键位圆牌');
  check(hit.audioReady && hit.audio === 'running', '音频上下文在用户手势后开始运行', hit.audio);
  check(hit.caption.includes('下层') || hit.caption.includes('上层'), '面板底部显示刚敲的那一件', hit.caption);

  // 键盘重复不会喷弹幕
  const beforeRepeat = await page.evaluate(() => window.__UC_APP__.scene.shelf.history.length);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyD');
  const afterRepeat = await page.evaluate(() => window.__UC_APP__.scene.shelf.history.length);
  check(afterRepeat - beforeRepeat <= 1, '按住不放只响一次（忽略 auto-repeat）', `${beforeRepeat}→${afterRepeat}`);

  // 数字键不应抢走选杯
  const digit = await page.evaluate(() => {
    const before = window.__UC_APP__.scene.focusedCup;
    const event = new KeyboardEvent('keydown', { key: '1', code: 'Digit1', bubbles: true, cancelable: true });
    window.dispatchEvent(event);
    return { prevented: event.defaultPrevented, focusedCup: window.__UC_APP__.scene.focusedCup, before };
  });
  check(digit.focusedCup === digit.before && !digit.prevented, '演奏模式里数字键不会误触咖啡杯');

  // Esc 退出
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1800);
  const exited = await page.evaluate(() => ({
    mode: document.getElementById('app')?.dataset.mode,
    active: window.__UC_APP__.scene.shelf.isActive(),
    panelOpen: !!document.querySelector('.shelf-keys.is-open'),
    panelInert: document.querySelector('.shelf-keys')?.inert,
    camera: window.__UC_APP__.scene.camera.position.toArray().map((n) => +n.toFixed(2)),
  }));
  await page.screenshot({ path: `${OUT}/desktop-back.png` });
  check(exited.mode === 'overview' && !exited.active, 'Esc 回到全景');
  check(!exited.panelOpen && exited.panelInert === true, '面板收起且不可 Tab 到');

  check(errors.length === 0, '桌面端没有控制台错误', errors.slice(0, 3).join(' | '));

  /* ── 音色离线渲染 ─────────────────────────────────────────────────── */
  console.log('\n音色（离线渲染）');
  const audioReport = await page.evaluate(async () => {
    const { createShelfAudio } = await import('/src/scene/shelfAudio.js');
    const materials = ['glass', 'jar', 'ceramic', 'tin', 'copper', 'brass'];
    const result = {};
    for (const material of materials) {
      const offline = new OfflineAudioContext(1, Math.floor(44100 * 1.4), 44100);
      const engine = createShelfAudio({ context: offline });
      engine.strike({ note: 60, material, gain: 1 });
      const buffer = await offline.startRendering();
      const data = buffer.getChannelData(0);
      let peak = 0;
      let sum = 0;
      let zcr = 0;
      let previous = 0;
      for (let i = 0; i < data.length; i += 1) {
        const value = data[i];
        peak = Math.max(peak, Math.abs(value));
        sum += value * value;
        if ((value >= 0) !== (previous >= 0)) zcr += 1;
        previous = value;
      }
      result[material] = {
        peak: +peak.toFixed(3),
        rms: +Math.sqrt(sum / data.length).toFixed(4),
        zcr: Math.round(zcr / (data.length / 44100)),
      };
    }
    return result;
  });
  const timbres = Object.entries(audioReport);
  check(timbres.every(([, v]) => v.peak > 0.05), '六种音色都有声音', JSON.stringify(audioReport));
  check(timbres.every(([, v]) => v.peak < 0.95), '六种音色都没有削顶', JSON.stringify(timbres.map(([k, v]) => [k, v.peak])));
  const zcrValues = timbres.map(([, v]) => v.zcr);
  check(Math.max(...zcrValues) - Math.min(...zcrValues) > 150, '六种音色的亮度确实不同', JSON.stringify(audioReport));

  /* ── 竖屏 ─────────────────────────────────────────────────────────── */
  console.log('\n竖屏 390×844');
  const mobile = await openPage({ width: 390, height: 844 });
  const mobileRegion = await shelfRegionPoint(mobile.page);
  await mobile.page.mouse.click(mobileRegion.x, mobileRegion.y);
  await mobile.page.waitForTimeout(2200);
  const mobileState = await mobile.page.evaluate(() => {
    const shelf = window.__UC_APP__.scene.shelf;
    const rect = document.querySelector('.shelf-keys')?.getBoundingClientRect();
    return {
      active: shelf.isActive(),
      panel: rect ? { left: Math.round(rect.left), right: Math.round(rect.right), bottom: Math.round(rect.bottom) } : null,
      overflowX: document.documentElement.scrollWidth > window.innerWidth,
      keys: document.querySelectorAll('.shelf-key').length,
    };
  });
  await mobile.page.screenshot({ path: `${OUT}/mobile-shelf.png` });
  check(mobileState.active, '竖屏也能进入演奏模式');
  check(!mobileState.overflowX, '竖屏没有横向滚动');
  check(mobileState.panel && mobileState.panel.left >= 0 && mobileState.panel.right <= 390, '键位表横向不出画', JSON.stringify(mobileState.panel));
  check(mobileState.panel && mobileState.panel.bottom <= 844, '键位表纵向不出画', JSON.stringify(mobileState.panel));

  // 敲最右边的一件：镜头应该跟过去，保证它在画内。
  // （先关掉「打偏」，否则弹幕可能改砸近处的一件，测的就不是镜头跟随了。）
  await mobile.page.evaluate(() => {
    window.__UC_APP__.scene.shelf.wanderChance = 0;
  });
  await mobile.page.keyboard.press('Quote');
  await mobile.page.waitForTimeout(1300);
  const panned = await mobile.page.evaluate(() => {
    const shelf = window.__UC_APP__.scene.shelf;
    const struck = shelf.lastStrike ?? shelf.props.find((item) => item.id === 'L11');
    const p = struck.center.clone().project(shelf.camera);
    return {
      id: struck.id,
      x: +(p.x * 0.5 + 0.5).toFixed(3),
      y: +(-p.y * 0.5 + 0.5).toFixed(3),
      targetX: +shelf.pose.target.x.toFixed(3),
    };
  });
  await mobile.page.screenshot({ path: `${OUT}/mobile-panned.png` });
  check(
    panned.x > 0.05 && panned.x < 0.95,
    '竖屏敲右侧器物时镜头跟过去，被敲中的那件仍在画内',
    JSON.stringify(panned),
  );
  check(mobile.errors.length === 0, '竖屏没有控制台错误', mobile.errors.slice(0, 3).join(' | '));

  /* ── 结论 ─────────────────────────────────────────────────────────── */
  console.log(`\n${failures === 0 ? '全部通过' : `${failures} 项未通过`} · 截图在 ${OUT}/\n`);
  if (failures > 0) process.exitCode = 1;
} catch (error) {
  console.error('\n验收脚本异常：', error);
  process.exitCode = 1;
} finally {
  await browser.close();
}
