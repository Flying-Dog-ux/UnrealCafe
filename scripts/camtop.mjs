import fs from 'node:fs';
import { chromium } from 'playwright-core';
fs.mkdirSync('.artifacts/camtop', { recursive: true });
const cands = [
  { id:'s09', pos:[-0.26,1.95,2.42], target:[0.89,1.22,-2.26], fov:41.9 },
  { id:'s32', pos:[-0.51,1.65,1.89], target:[1.09,1.26,-2.0], fov:40.5 },
  { id:'s03', pos:[-0.51,1.65,1.92], target:[1.09,1.23,-2.35], fov:41.3 },
  { id:'s35', pos:[-0.95,1.67,1.79], target:[0.91,1.26,-2.27], fov:39.0 },
  { id:'s11', pos:[-1.0,1.85,2.33], target:[0.6,1.27,-2.04], fov:39.5 },
  { id:'s24', pos:[-0.63,1.81,1.81], target:[0.56,1.2,-2.15], fov:42.8 },
  { id:'s26', pos:[-0.85,1.84,1.75], target:[0.72,1.29,-2.13], fov:45.3 },
];
const browser = await chromium.launch({ channel:'chrome', headless:true, args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars'] });
const page = await browser.newPage({ viewport:{width:1663,height:1000}, deviceScaleFactor:1 });
await page.goto('http://127.0.0.1:5175/debug-camera.html', {waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__READY__===true, null, {timeout:45000});
for (const c of cands) {
  await page.evaluate((c)=>{
    const s=window.__DEBUG__.scene;
    s.rig.basePosition.set(...c.pos);
    s.rig.baseTarget.set(...c.target);
    s.rig.baseFov=c.fov;
    s.rig.snapToOverview(); s.rig.enabled=false;
  }, c);
  await page.waitForTimeout(500);
  await page.screenshot({path:`.artifacts/camtop/${c.id}.png`});
  console.log(c.id);
}
await browser.close();
