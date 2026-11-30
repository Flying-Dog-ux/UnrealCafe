import fs from 'node:fs';
import { chromium } from 'playwright-core';
fs.mkdirSync('.artifacts/verify',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars']});
const errors=[];
const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1});
page.on('pageerror',e=>{errors.push(e.message);});
page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
await page.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded'});
// loader first paint
await page.waitForTimeout(250);
await page.screenshot({path:'.artifacts/verify/00-loader.png'});
await page.waitForFunction(()=>document.getElementById('app')?.dataset.booted==='true',null,{timeout:45000});
await page.waitForTimeout(3200);
await page.screenshot({path:'.artifacts/verify/01-home.png'});
// click cup 0
let pt=await page.evaluate(()=>{const s=window.__UC_APP__.scene;const v=s.cups[0].position.clone().project(s.camera);return {x:(v.x*.5+.5)*innerWidth,y:(-v.y*.5+.5)*innerHeight};});
await page.mouse.click(pt.x,pt.y);
await page.waitForFunction(()=>{const s=window.__UC_APP__?.scene;return s&&s.focusedCup===0&&s.rig.tween===null&&s.menu?.isOpen();},null,{timeout:20000});
await page.waitForTimeout(800);
console.log('FOCUS0', await page.evaluate(()=>({label:document.querySelector('.cup-feature__zh')?.textContent, cam:window.__UC_APP__.scene.camera.position.toArray().map(n=>Math.round(n*100)/100), rect:(()=>{const r=document.querySelector('.cup-feature').getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};})()})));
await page.screenshot({path:'.artifacts/verify/02-cup0.png'});
// click neighbouring cup 2 (skip 1 maybe visible)
pt=await page.evaluate(()=>{const s=window.__UC_APP__.scene;const v=s.cups[1].position.clone();v.y+=0.033;v.project(s.camera);return {x:(v.x*.5+.5)*innerWidth,y:(-v.y*.5+.5)*innerHeight};});
console.log('CUP2 SCREEN', pt);
await page.mouse.click(pt.x,pt.y);
await page.waitForFunction(()=>{const s=window.__UC_APP__?.scene;return s&&s.focusedCup===1&&s.rig.tween===null;},null,{timeout:20000});
await page.waitForTimeout(900);
console.log('AFTER NEIGHBOUR CLICK', await page.evaluate(()=>({focus:window.__UC_APP__.scene.focusedCup,label:document.querySelector('.cup-feature__zh')?.textContent})));
await page.screenshot({path:'.artifacts/verify/03-cup2.png'});
// arrows wrap
await page.keyboard.press('ArrowRight'); await page.waitForTimeout(2000);
console.log('ARROW RIGHT', await page.evaluate(()=>({focus:window.__UC_APP__.scene.focusedCup,label:document.querySelector('.cup-feature__zh')?.textContent})));
await page.keyboard.press('ArrowRight'); await page.waitForTimeout(2000);
console.log('ARROW RIGHT2', await page.evaluate(()=>({focus:window.__UC_APP__.scene.focusedCup,label:document.querySelector('.cup-feature__zh')?.textContent})));
await page.screenshot({path:'.artifacts/verify/04-arrow-cup0.png'});
// route via link
await page.click('.cup-feature__link',{force:true});
await page.waitForTimeout(1200);
console.log('ROUTE', await page.evaluate(()=>({path:location.pathname,mode:document.getElementById('app').dataset.mode,h1:document.querySelector('#page-root h1')?.textContent?.trim()})));
await page.screenshot({path:'.artifacts/verify/05-page-ideas.png'});
// back
const back=page.locator('#page-root a,#page-root button').filter({hasText:'返回咖啡馆'}).first();
await back.click({force:true}); await page.waitForTimeout(1100);
console.log('BACK', await page.evaluate(()=>({path:location.pathname,mode:document.getElementById('app').dataset.mode})));
await page.screenshot({path:'.artifacts/verify/06-back.png'});
// all page routes desktop screenshots
for(const slug of ['ideas','sorting','wish','collection']){
  await page.goto(`http://127.0.0.1:5173/${slug}`,{waitUntil:'domcontentloaded'});
  await page.waitForTimeout(2500);
  await page.screenshot({path:`.artifacts/verify/page-${slug}.png`});
  console.log('PAGE', slug, await page.evaluate(()=>({mode:document.getElementById('app').dataset.mode,h1:document.querySelector('#page-root h1')?.textContent?.trim(),overflow:document.documentElement.scrollWidth>innerWidth})));
}
// invalid slug normalises to home
await page.goto('http://127.0.0.1:5173/not-a-room',{waitUntil:'domcontentloaded'});
await page.waitForTimeout(3000);
console.log('INVALID', await page.evaluate(()=>({path:location.pathname,mode:document.getElementById('app').dataset.mode})));
console.log('ERRORS', errors.slice(0,20));
await browser.close();

