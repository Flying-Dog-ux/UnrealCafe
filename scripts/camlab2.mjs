import fs from 'node:fs';
import { chromium } from 'playwright-core';
fs.mkdirSync('.artifacts/camlab2', { recursive: true });
const candidates = [
  { id:'K', pos:[-0.74,1.67,2.10], target:[1.19,1.43,-2.42], fov:46.7 },
  { id:'L', pos:[-0.74,1.67,2.10], target:[0.9,1.35,-2.0], fov:46.7 },
  { id:'M', pos:[-0.6,1.8,2.0], target:[0.9,1.4,-2.0], fov:45 },
  { id:'N', pos:[-1.0,1.7,2.2], target:[1.0,1.4,-2.2], fov:47 },
  { id:'O', pos:[-0.74,1.67,2.1], target:[1.5,1.5,-2.6], fov:46.7 },
  { id:'P', pos:[-0.74,2.0,2.0], target:[1.0,1.5,-2.2], fov:47 },
  { id:'Q', pos:[-0.55,1.75,1.8], target:[0.9,1.4,-2.2], fov:48 },
  { id:'R', pos:[-0.9,1.62,2.35], target:[1.15,1.4,-2.5], fov:46 },
];
const browser = await chromium.launch({ channel:'chrome', headless:true, args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars'] });
const page = await browser.newPage({ viewport:{width:1663,height:1000}, deviceScaleFactor:1 });
page.on('pageerror',e=>console.log('PAGEERR',e.message));
await page.goto('http://127.0.0.1:5173/debug-camera.html', {waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__READY__===true, null, {timeout:45000});
for (const c of candidates) {
  await page.evaluate((c)=>{
    const s=window.__DEBUG__.scene;
    s.rig.basePosition.set(...c.pos);
    s.rig.baseTarget.set(...c.target);
    s.rig.baseFov=c.fov;
    s.rig.snapToOverview();
    s.rig.enabled=false;
    document.getElementById('ref').classList.remove('on');
  }, c);
  await page.waitForTimeout(600);
  await page.screenshot({path:`.artifacts/camlab2/${c.id}-clean.png`});
  await page.locator('#ref').evaluate(el=>el.classList.add('on'));
  await page.waitForTimeout(150);
  await page.screenshot({path:`.artifacts/camlab2/${c.id}-overlay.png`});
  console.log('done', c.id);
}
await browser.close();
