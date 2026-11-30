import fs from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = process.env.UC_URL || 'http://127.0.0.1:5173';
const OUT = '.artifacts/e2e';
fs.mkdirSync(OUT, { recursive: true });

const logs = [];
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--hide-scrollbars'],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
page.on('console', (msg) => {
  if (['error', 'warning'].includes(msg.type())) logs.push(`[${msg.type()}] ${msg.text()}`);
});
page.on('pageerror', (err) => logs.push(`[pageerror] ${err.stack || err.message}`));
page.on('requestfailed', (req) => logs.push(`[requestfailed] ${req.url()} ${req.failure()?.errorText}`));

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.getElementById('app')?.dataset.booted === 'true', null, { timeout: 45000 }).catch(() => {});
await page.waitForTimeout(3800);

const boot = await page.evaluate(() => {
  const app = document.getElementById('app');
  return {
    state: app?.dataset.state,
    mode: app?.dataset.mode,
    booted: app?.dataset.booted,
    canvas: (() => {
      const c = document.getElementById('scene-canvas');
      return c ? { w: c.width, h: c.height } : null;
    })(),
    sections: window.__UC_APP__?.sections?.map((s) => s.slug),
    loaderInDom: Boolean(document.querySelector('.coffee-loader, .cl-root')),
    pointerAtCenter: (() => {
      const c = document.getElementById('scene-canvas');
      const r = c?.getBoundingClientRect();
      if (!r) return null;
      const el = document.elementFromPoint(r.width / 2, r.height / 2);
      return el ? `${el.tagName}.${el.className}`.slice(0, 80) : null;
    })(),
  };
});
console.log('BOOT', JSON.stringify(boot, null, 2));
await page.screenshot({ path: `${OUT}/01-home.png` });

// Project the first cup and click it like a user.
const cupPoint = await page.evaluate(() => {
  const scene = window.__UC_APP__?.scene;
  if (!scene) return null;
  const cup = scene.cups[0];
  const v = cup.position.clone();
  v.project(scene.camera);
  return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
});
console.log('CUP POINT', cupPoint);
await page.mouse.move(cupPoint.x, cupPoint.y);
await page.waitForTimeout(300);
await page.mouse.click(cupPoint.x, cupPoint.y);
await page.waitForTimeout(3000);
await page.screenshot({ path: `${OUT}/02-focus.png` });

const focus = await page.evaluate(() => {
  const scene = window.__UC_APP__?.scene;
  const labels = [...document.querySelectorAll('.cup-label')].map((el) => ({
    text: el.querySelector('.cup-label__zh')?.textContent,
    href: el.getAttribute('href'),
    visible: el.classList.contains('is-visible'),
    rect: (() => {
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    })(),
  }));
  return {
    mode: document.getElementById('app')?.dataset.mode,
    camera: scene?.camera.position.toArray().map((n) => Math.round(n * 100) / 100),
    fov: scene?.camera.fov,
    focused: scene?.focusedCup,
    menuOpen: scene?.menu?.isOpen(),
    labels,
  };
});
console.log('FOCUS', JSON.stringify(focus, null, 2));

// Click the third label from the actual DOM label (CSS3D).
const label = page.locator('.cup-label').nth(2);
if (await label.count()) {
  await label.click({ force: true });
  await page.waitForTimeout(1200);
  console.log('ROUTE AFTER LABEL', await page.evaluate(() => ({ path: location.pathname, mode: document.getElementById('app')?.dataset.mode })));
  await page.screenshot({ path: `${OUT}/03-wish.png` });
}

// Back to the café.
const back = page.locator('a,button').filter({ hasText: '返回咖啡馆' }).first();
if (await back.count()) {
  await back.click({ force: true });
  await page.waitForTimeout(900);
  console.log('BACK', await page.evaluate(() => ({ path: location.pathname, mode: document.getElementById('app')?.dataset.mode })));
  await page.screenshot({ path: `${OUT}/04-back-home.png` });
} else {
  console.log('BACK control not found');
}

// All four routes quickly.
for (const slug of ['ideas', 'sorting', 'wish', 'collection']) {
  await page.goto(`${BASE}/${slug}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${OUT}/route-${slug}.png` });
  const info = await page.evaluate(() => ({
    path: location.pathname,
    mode: document.getElementById('app')?.dataset.mode,
    h1: document.querySelector('#page-root h1')?.textContent?.trim().slice(0, 40),
    back: Boolean([...document.querySelectorAll('#page-root a, #page-root button')].find((el) => el.textContent.includes('返回咖啡馆'))),
  }));
  console.log('ROUTE', slug, JSON.stringify(info));
}

fs.writeFileSync(`${OUT}/console.log`, logs.join('\n'));
console.log('CONSOLE ISSUES', logs.slice(0, 40));
await browser.close();
