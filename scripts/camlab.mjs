import fs from 'node:fs';
import { chromium } from 'playwright-core';
fs.mkdirSync('.artifacts/camlab', { recursive: true });
const candidates = [
  { id:'A', pos:[1.8,2.6,3.0], target:[0.7,1.35,-2.2], fov:45 },
  { id:'B', pos:[1.8,2.35,2.6], target:[0.7,1.35,-2.2], fov:50 },
  { id:'C', pos:[1.6,2.2,2.5], target:[0.7,1.35,-2.2], fov:55 },
  { id:'D', pos:[2.0,2.45,2.2], target:[0.9,1.35,-2.2], fov:50 },
  { id:'E', pos:[2.2,2.3,2.8], target:[0.9,1.3,-2.2], fov:52 },
  { id:'F', pos:[1.8,3.3,2.45], target:[0.763,1.842,-0.142], fov:42.55 },
  { id:'G', pos:[1.5,2.6,3.2], target:[0.5,1.5,-2.2], fov:50 },
  { id:'H', pos:[2.0,2.8,3.5], target:[0.8,1.5,-2.2], fov:45 },
  { id:'I', pos:[1.9,2.5,2.2], target:[0.95,1.4,-2.2], fov:55 },
  { id:'J', pos:[2.2,2.6,2.4], target:[1.0,1.4,-2.2], fov:57 },
];
const browser = await chromium.launch({ channel:'chrome', headless:true, args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars'] });
const page = await browser.newPage({ viewport:{width:1663,height:1000}, deviceScaleFactor:1 });
const errs=[]; page.on('pageerror',e=>errs.push(e.message)); page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await page.goto('http://127.0.0.1:5173/debug-camera.html', {waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__READY__===true, null, {timeout:45000});
const ref = page.locator('#ref');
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
  await page.waitForTimeout(700);
  await page.screenshot({path:`.artifacts/camlab/${c.id}-clean.png`});
  await ref.evaluate(el=>el.classList.add('on'));
  await page.waitForTimeout(200);
  await page.screenshot({path:`.artifacts/camlab/${c.id}-overlay.png`});
  await ref.evaluate(el=>el.classList.remove('on'));
  console.log('done', c.id);
}
console.log('errors', errs.slice(0,10));
await browser.close();
