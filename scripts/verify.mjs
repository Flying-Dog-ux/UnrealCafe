/**
 * End-to-end verification for UNREAL CAFE.
 *
 * Start the site first (dev or production):
 *   npm run dev
 *   npm run verify
 *
 * Optional:
 *   $env:BASE_URL='http://127.0.0.1:5174'; npm run verify
 */
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:5173';
const OUT = '.artifacts/final';
fs.mkdirSync(OUT, { recursive: true });

let failures = 0;
const check = (condition, label, detail = '') => {
  if (condition) console.log(`  ✓ ${label}`);
  else {
    failures += 1;
    console.error(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`);
  }
};

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--hide-scrollbars'],
});

const newPage = async (viewport, options = {}) => {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, ...options });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return { page, errors };
};

try {
  /* ── Desktop ─────────────────────────────────────────────────────── */
  console.log(`\nUNREAL CAFE verification · ${BASE_URL}\n`);
  console.log('Desktop 1600×900');
  const { page, errors } = await newPage({ width: 1600, height: 900 });
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.getElementById('app')?.dataset.booted === 'true', null, {
    timeout: 45000,
  });
  await page.waitForTimeout(1600);
  await page.screenshot({ path: `${OUT}/desktop-home.png` });

  check((await page.getAttribute('#app', 'data-state')) === 'ready', 'app becomes ready');
  check((await page.locator('#loader-root .coffee-loader, #loader-root .cl-root').count()) === 0, 'loader removed');
  check(await page.evaluate(() => Boolean(window.__UC_APP__?.scene?.ready)), 'WebGL scene ready');

  const cupPoint = await page.evaluate(() => {
    const scene = window.__UC_APP__.scene;
    const p = scene.cups[0].position.clone().project(scene.camera);
    return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight };
  });
  await page.mouse.click(cupPoint.x, cupPoint.y);
  await page.waitForFunction(
    () => {
      const scene = window.__UC_APP__?.scene;
      return scene && scene.focusedCup === 0 && scene.rig.tween === null && scene.menu?.isOpen();
    },
    null,
    { timeout: 20000 },
  );
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/desktop-cup-01.png` });

  const focus = await page.evaluate(() => {
    const scene = window.__UC_APP__.scene;
    const cup = scene.cups[0].position;
    const feature = document.querySelector('.cup-feature__zh');
    return {
      label: feature?.textContent,
      href: document.querySelector('.cup-feature__link')?.getAttribute('href'),
      menuOpen: scene.menu.isOpen(),
      camDistance: scene.camera.position.distanceTo(cup),
      mode: document.getElementById('app').dataset.mode,
      cupIndex: document.getElementById('cup-index')?.textContent,
    };
  });
  check(focus.menuOpen, 'clicking a cup opens its floating menu');
  check(focus.label === '想法提案', 'first cup maps to 想法提案', JSON.stringify(focus.label));
  check(focus.href === '/ideas', 'first cup routes to /ideas', JSON.stringify(focus.href));
  check(focus.camDistance < 1.1, 'camera is in a macro close-up', `${focus.camDistance.toFixed(2)}m`);
  check(focus.mode === 'focus', 'focus mode is active');

  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => window.__UC_APP__?.scene?.focusedCup === 1 && window.__UC_APP__.scene.rig.tween === null, null, {
    timeout: 20000,
  });
  await page.waitForTimeout(500);
  check(
    (await page.locator('.cup-feature__zh').textContent()) === '分拣池',
    'arrow keys switch to the next cup',
  );
  await page.screenshot({ path: `${OUT}/desktop-cup-02.png` });

  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => window.__UC_APP__?.scene?.focusedCup === 2 && window.__UC_APP__.scene.rig.tween === null, null, {
    timeout: 20000,
  });
  await page.waitForTimeout(500);
  check((await page.locator('.cup-feature__zh').textContent()) === '许愿祭坛', 'second arrow reaches 许愿祭坛');

  await page.locator('.cup-feature__link').click({ force: true });
  await page.waitForTimeout(900);
  check((await page.evaluate(() => location.pathname)) === '/wish', 'menu link navigates to /wish');
  check((await page.evaluate(() => document.getElementById('app').dataset.mode)) === 'route', 'page mode active');
  check((await page.locator('#page-root h1').first().textContent()).includes('许愿祭坛'), 'room page renders');
  await page.screenshot({ path: `${OUT}/desktop-page-wish.png` });

  const back = page.locator('#page-root a, #page-root button').filter({ hasText: '返回咖啡馆' }).first();
  await back.click({ force: true });
  await page.waitForTimeout(1000);
  check((await page.evaluate(() => location.pathname)) === '/', 'back control returns home');
  check((await page.evaluate(() => document.getElementById('app').dataset.mode)) === 'overview', 'overview restored');

  let directRoutesOk = true;
  for (const slug of ['ideas', 'sorting', 'wish', 'collection']) {
    await page.goto(`${BASE_URL}/${slug}`, { waitUntil: 'domcontentloaded' });
    await page
      .waitForFunction(
        () => document.getElementById('app')?.dataset.booted === 'true' && document.getElementById('app').dataset.mode === 'route',
        null,
        { timeout: 30000 },
      )
      .catch(() => {});
    const result = await page.evaluate(() => ({
      mode: document.getElementById('app')?.dataset.mode,
      h1: document.querySelector('#page-root h1')?.textContent?.trim(),
      overflow: document.documentElement.scrollWidth > innerWidth,
    }));
    if (result.mode !== 'route' || !result.h1 || result.overflow) directRoutesOk = false;
    await page.screenshot({ path: `${OUT}/desktop-route-${slug}.png` });
  }
  check(directRoutesOk, 'all four routes deep-link correctly');
  check(errors.length === 0, 'no desktop console errors', errors.slice(0, 3).join(' | '));
  await page.close();

  /* ── Mobile ──────────────────────────────────────────────────────── */
  console.log('\nMobile 390×844');
  const { page: mobile, errors: mobileErrors } = await newPage(
    { width: 390, height: 844 },
    { isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  );
  await mobile.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await mobile.waitForFunction(() => document.getElementById('app')?.dataset.booted === 'true', null, {
    timeout: 45000,
  });
  await mobile.waitForTimeout(1500);
  await mobile.screenshot({ path: `${OUT}/mobile-home.png` });

  const cupsVisible = await mobile.evaluate(() => {
    const scene = window.__UC_APP__.scene;
    return scene.cups.map((cup) => {
      const p = cup.position.clone().project(scene.camera);
      return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight };
    });
  });
  check(
    cupsVisible.every((p) => p.x > 0 && p.x < 390 && p.y > 0 && p.y < 844),
    'all four cups are reachable in the portrait overview',
    JSON.stringify(cupsVisible),
  );

  await mobile.evaluate(() => window.__UC_APP__.scene.focusCup(0));
  await mobile.waitForFunction(() => window.__UC_APP__?.scene?.menu?.isOpen() && window.__UC_APP__.scene.rig.tween === null, null, {
    timeout: 20000,
  });
  await mobile.waitForTimeout(700);
  await mobile.screenshot({ path: `${OUT}/mobile-cup-01.png` });
  const mobileLabel = await mobile.evaluate(() => {
    const r = document.querySelector('.cup-feature')?.getBoundingClientRect();
    return { x: r?.x, right: r?.right, width: innerWidth };
  });
  check(
    mobileLabel.x >= 0 && mobileLabel.right <= mobileLabel.width,
    'floating menu fits the phone viewport',
    JSON.stringify(mobileLabel),
  );
  check(mobileErrors.length === 0, 'no mobile console errors', mobileErrors.slice(0, 3).join(' | '));
  await mobile.close();

  /* ── Reduced motion ──────────────────────────────────────────────── */
  console.log('\nReduced motion');
  const { page: reduced, errors: reducedErrors } = await newPage({ width: 1280, height: 720 }, { reducedMotion: 'reduce' });
  await reduced.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await reduced.waitForFunction(() => document.getElementById('app')?.dataset.booted === 'true', null, {
    timeout: 45000,
  });
  await reduced.waitForTimeout(800);
  await reduced.evaluate(() => window.__UC_APP__.scene.focusCup(0));
  await reduced.waitForTimeout(900);
  check(await reduced.evaluate(() => window.__UC_APP__.scene.focusedCup === 0), 'reduced-motion focus works');
  check(reducedErrors.length === 0, 'no reduced-motion console errors', reducedErrors.slice(0, 3).join(' | '));
  await reduced.close();
} catch (error) {
  failures += 1;
  console.error('\nVerification aborted:', error);
} finally {
  await browser.close();
}

if (failures > 0) {
  console.error(`\n${failures} check(s) failed.`);
  process.exit(1);
}
console.log('\nAll checks passed. Screenshots in .artifacts/final/.\n');
