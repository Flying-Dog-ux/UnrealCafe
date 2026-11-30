import fs from 'node:fs';
import { chromium } from 'playwright-core';

const URL = process.env.UC_URL || 'http://127.0.0.1:5173/';
const OUT = '.artifacts';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--use-angle=d3d11',
    '--enable-gpu',
    '--hide-scrollbars',
  ],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (msg) => logs.push(`[${msg.type()}] ${msg.text()}`));
page.on('pageerror', (err) => logs.push(`[pageerror] ${err.stack || err.message}`));
page.on('requestfailed', (req) => logs.push(`[requestfailed] ${req.url()} ${req.failure()?.errorText}`));

await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/00-loading.png` });
await page.waitForFunction(() => window.__UC_APP__ !== undefined, null, { timeout: 30000 }).catch(() => {});
await page.waitForTimeout(3500);
await page.screenshot({ path: `${OUT}/01-home.png` });

const info = await page.evaluate(() => {
  const app = document.getElementById('app');
  const canvas = document.getElementById('scene-canvas');
  return {
    state: app?.dataset.state,
    mode: app?.dataset.mode,
    booted: app?.dataset.booted,
    canvas: canvas ? { w: canvas.width, h: canvas.height } : null,
    hasApp: Boolean(window.__UC_APP__),
    sections: window.__UC_APP__?.sections?.map((s) => s.slug),
    webgl: canvas?.getContext('webgl2') ? 'webgl2' : canvas?.getContext('webgl') ? 'webgl' : 'none',
  };
});
console.log('INFO', JSON.stringify(info, null, 2));

// Focus the first cup to check camera + CSS3D menu.
await page.evaluate(() => window.__UC_APP__?.scene?.focusCup(0));
await page.waitForTimeout(1800);
await page.screenshot({ path: `${OUT}/02-focus-cup0.png` });
const menu = await page.evaluate(() => {
  const el = document.querySelector('.cup-menu');
  const links = [...document.querySelectorAll('.cup-menu__item')].map((a) => ({
    text: a.querySelector('.cup-menu__zh')?.textContent,
    href: a.getAttribute('href'),
    rect: a.getBoundingClientRect().toJSON(),
  }));
  return { visible: Boolean(el?.classList.contains('is-visible')), open: window.__UC_APP__?.scene?.menu?.isOpen(), links };
});
console.log('MENU', JSON.stringify(menu, null, 2));

// Navigate to a room via the real menu link.
const firstLink = page.locator('.cup-menu__item').first();
if (await firstLink.count()) {
  await firstLink.click({ force: true });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/03-ideas.png` });
  console.log('ROUTE', await page.evaluate(() => ({ path: location.pathname, mode: document.getElementById('app')?.dataset.mode })));
}

fs.writeFileSync(`${OUT}/console.log`, logs.join('\n'));
console.log('--- console (last 60) ---');
console.log(logs.slice(-60).join('\n'));
await browser.close();

