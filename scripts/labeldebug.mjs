import { chromium } from 'playwright-core';
const browser = await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars']});
const page = await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1});
page.on('pageerror',e=>console.log('PAGEERR',e.message));
await page.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>document.getElementById('app')?.dataset.booted==='true',null,{timeout:45000});
await page.waitForTimeout(2600);
const point = await page.evaluate(()=>{const s=window.__UC_APP__.scene;const v=s.cups[0].position.clone().project(s.camera);return {x:(v.x*.5+.5)*innerWidth,y:(-v.y*.5+.5)*innerHeight};});
await page.mouse.click(point.x,point.y);
await page.waitForFunction(()=>{const s=window.__UC_APP__?.scene;return s&&s.rig.tween===null&&s.menu?.isOpen();},null,{timeout:20000});
await page.waitForTimeout(1100);
await page.screenshot({path:'.artifacts/focus-row.png'});
const info=await page.evaluate(()=>{
  const s=window.__UC_APP__.scene;
  const row=document.querySelector('.cup-menu');
  return {cam:s.camera.position.toArray(), fov:s.camera.fov, focused:s.focusedCup,
    row: row? row.getBoundingClientRect().toJSON():null,
    labels:[...document.querySelectorAll('.cup-label')].map(el=>({t:el.querySelector('.cup-label__zh')?.textContent,cur:el.classList.contains('is-current'),r:el.getBoundingClientRect().toJSON()})),
    cups:s.cups.map(c=>{const v=c.position.clone();v.y+=0.033;v.project(s.camera);return {x:Math.round((v.x*.5+.5)*innerWidth),y:Math.round((-v.y*.5+.5)*innerHeight)};})};
});
console.log(JSON.stringify(info,null,2));
await browser.close();
