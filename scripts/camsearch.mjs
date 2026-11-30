import fs from 'node:fs';
import { chromium } from 'playwright-core';
fs.mkdirSync('.artifacts/camsearch', { recursive: true });
// Deterministic quasi-random candidates around the calibrated pose.
let seed = 20261105;
const rand = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const candidates = [];
for (let i = 0; i < 40; i++) {
  candidates.push({
    id: `s${String(i).padStart(2,'0')}`,
    pos: [-1.15 + rand()*0.9, 1.48 + rand()*0.5, 1.7 + rand()*0.8],
    target: [0.55 + rand()*0.95, 1.2 + rand()*0.4, -2.45 + rand()*0.6],
    fov: 39 + rand()*7,
  });
}
// include K anchor
candidates.push({ id:'anchor', pos:[-0.74,1.67,2.10], target:[1.19,1.43,-2.42], fov:44.4 });
const browser = await chromium.launch({ channel:'chrome', headless:true, args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars'] });
const page = await browser.newPage({ viewport:{width:832,height:500}, deviceScaleFactor:1 });
page.on('pageerror',e=>console.log('PAGEERR',e.message));
await page.goto('http://127.0.0.1:5175/debug-camera.html', {waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__READY__===true, null, {timeout:45000});
fs.writeFileSync('.artifacts/camsearch/candidates.json', JSON.stringify(candidates));
for (const c of candidates) {
  await page.evaluate((c)=>{
    const s=window.__DEBUG__.scene;
    s.rig.basePosition.set(...c.pos);
    s.rig.baseTarget.set(...c.target);
    s.rig.baseFov=c.fov;
    s.rig.snapToOverview();
    s.rig.enabled=false;
  }, c);
  await page.waitForTimeout(120);
  await page.screenshot({path:`.artifacts/camsearch/${c.id}.png`});
}
console.log('rendered', candidates.length);
await browser.close();

