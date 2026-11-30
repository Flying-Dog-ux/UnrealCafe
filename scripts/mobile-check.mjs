import fs from 'node:fs';
import { chromium } from 'playwright-core';
fs.mkdirSync('.artifacts/mobile2',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars']});
const errors=[];
for(const cfg of [{name:'m390',w:390,h:844},{name:'tab768',w:768,h:1024}]){
  const page=await browser.newPage({viewport:{width:cfg.w,height:cfg.h},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  page.on('pageerror',e=>errors.push(`${cfg.name} ${e.message}`));
  await page.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.getElementById('app')?.dataset.booted==='true',null,{timeout:45000});
  await page.waitForTimeout(2600);
  await page.screenshot({path:`.artifacts/mobile2/${cfg.name}-home.png`});
  // Tap cup via real touchscreen tap at projected point.
  const pt=await page.evaluate(()=>{const s=window.__UC_APP__.scene;const v=s.cups[0].position.clone().project(s.camera);return {x:(v.x*.5+.5)*innerWidth,y:(-v.y*.5+.5)*innerHeight};});
  await page.touchscreen.tap(pt.x,pt.y);
  await page.waitForFunction(()=>{const s=window.__UC_APP__?.scene;return s&&s.focusedCup>=0&&s.rig.tween===null&&s.menu?.isOpen();},null,{timeout:20000}).catch(()=>{});
  await page.waitForTimeout(900);
  await page.screenshot({path:`.artifacts/mobile2/${cfg.name}-focus.png`});
  const info=await page.evaluate((pt)=>{
    const f=document.querySelector('.cup-feature'); const r=f?.getBoundingClientRect();
    const s=window.__UC_APP__.scene;
    return {mode:document.getElementById('app').dataset.mode, focus:s.focusedCup, label:document.querySelector('.cup-feature__zh')?.textContent,
      rect:r?{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}:null,
      withinViewport: r ? (r.left>=-1 && r.right<=innerWidth+1) : null, tapPoint:pt,
      overflow:document.documentElement.scrollWidth>innerWidth};
  }, pt);
  console.log(cfg.name, JSON.stringify(info));
  // Arrow switch and touch nav switch.
  await page.evaluate(()=>document.body.focus());
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(2200);
  console.log(cfg.name,'after arrow', await page.evaluate(()=>({focus:window.__UC_APP__.scene.focusedCup,label:document.querySelector('.cup-feature__zh')?.textContent})));
  await page.close();
}
console.log('ERRORS', errors);
await browser.close();

