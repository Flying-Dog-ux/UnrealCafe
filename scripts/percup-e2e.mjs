import { chromium } from 'playwright-core';
import fs from 'node:fs';
fs.mkdirSync('.artifacts/percup', { recursive: true });

const browser = await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars']});
const page = await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1});
const errors=[];
page.on('pageerror',e=>{errors.push(e.message); console.log('PAGEERR',e.message);});
page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()); });
await page.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>document.getElementById('app')?.dataset.booted==='true',null,{timeout:45000});
await page.waitForTimeout(3200);
await page.screenshot({path:'.artifacts/percup/00-home.png'});

async function waitFocus() {
  await page.waitForFunction(()=>{
    const s=window.__UC_APP__?.scene;
    return s && s.focusedCup>=0 && s.rig.tween===null && s.menu?.isOpen();
  },null,{timeout:20000});
  await page.waitForTimeout(900);
}

// Click the first cup via projected coordinates.
const pt = await page.evaluate(()=>{const s=window.__UC_APP__.scene;const v=s.cups[0].position.clone().project(s.camera);return {x:(v.x*.5+.5)*innerWidth,y:(-v.y*.5+.5)*innerHeight};});
await page.mouse.click(pt.x,pt.y);
await waitFocus();
await page.screenshot({path:'.artifacts/percup/01-cup0.png'});
console.log('CUP0', await page.evaluate(()=>({
  mode:document.getElementById('app').dataset.mode,
  label:document.querySelector('.cup-feature__zh')?.textContent,
  href:document.querySelector('.cup-feature__link')?.getAttribute('href'),
  idx:document.getElementById('cup-index')?.textContent,
  cam:window.__UC_APP__.scene.camera.position.toArray().map(n=>Math.round(n*100)/100),
  focusLabel:document.getElementById('focus-label')?.textContent,
})));

// Arrow right → next cup.
await page.keyboard.press('ArrowRight');
await waitFocus();
await page.screenshot({path:'.artifacts/percup/02-cup1.png'});
console.log('CUP1', await page.evaluate(()=>({
  label:document.querySelector('.cup-feature__zh')?.textContent,
  idx:document.getElementById('cup-index')?.textContent,
  focused:window.__UC_APP__.scene.focusedCup,
  cam:window.__UC_APP__.scene.camera.position.toArray().map(n=>Math.round(n*100)/100),
})));

// HUD next button.
await page.click('#next-cup');
await waitFocus();
await page.screenshot({path:'.artifacts/percup/03-cup2.png'});
console.log('CUP2', await page.evaluate(()=>({
  label:document.querySelector('.cup-feature__zh')?.textContent,
  idx:document.getElementById('cup-index')?.textContent,
  focused:window.__UC_APP__.scene.focusedCup,
})));

// Click the feature link → route.
await page.click('.cup-feature__link', {force:true});
await page.waitForTimeout(1200);
console.log('ROUTE', await page.evaluate(()=>({path:location.pathname, mode:document.getElementById('app').dataset.mode, h1:document.querySelector('#page-root h1')?.textContent?.trim()})));
await page.screenshot({path:'.artifacts/percup/04-route.png'});

// Back to café → overview.
const back = page.locator('#page-root a,#page-root button').filter({hasText:'返回咖啡馆'}).first();
if(await back.count()){ await back.click({force:true}); await page.waitForTimeout(1000); }
console.log('BACK', await page.evaluate(()=>({path:location.pathname, mode:document.getElementById('app').dataset.mode, focus:window.__UC_APP__.scene.focusedCup})));
await page.screenshot({path:'.artifacts/percup/05-back-home.png'});

console.log('ERRORS', errors.slice(0,20));
await browser.close();
