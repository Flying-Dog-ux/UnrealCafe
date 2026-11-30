import fs from 'node:fs';
import { chromium } from 'playwright-core';
fs.mkdirSync('.artifacts/mobile', { recursive: true });
const browser = await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars']});
const errors=[];
for (const cfg of [
  { name:'m390', width:390, height:844, mobile:true },
  { name:'tab768', width:768, height:1024, mobile:true },
]) {
  const page = await browser.newPage({viewport:{width:cfg.width,height:cfg.height}, deviceScaleFactor:2, isMobile:cfg.mobile, hasTouch:cfg.mobile});
  page.on('pageerror',e=>{errors.push(`${cfg.name}: ${e.message}`);});
  page.on('console',m=>{if(m.type()==='error') errors.push(`${cfg.name}: ${m.text()}`);});
  await page.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.getElementById('app')?.dataset.booted==='true',null,{timeout:45000});
  await page.waitForTimeout(2800);
  await page.screenshot({path:`.artifacts/mobile/${cfg.name}-home.png`});
  // Open focus via debug API for deterministic framing check.
  await page.evaluate(()=>window.__UC_APP__.scene.focusCup(0));
  await page.waitForFunction(()=>{const s=window.__UC_APP__?.scene;return s&&s.rig.tween===null&&s.menu?.isOpen();},null,{timeout:20000});
  await page.waitForTimeout(900);
  await page.screenshot({path:`.artifacts/mobile/${cfg.name}-focus0.png`});
  const info = await page.evaluate(()=>{
    const feature=document.querySelector('.cup-feature');
    const r=feature?.getBoundingClientRect();
    return {
      mode:document.getElementById('app').dataset.mode,
      label:document.querySelector('.cup-feature__zh')?.textContent,
      feature:r?{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}:null,
      overflowX: document.documentElement.scrollWidth > innerWidth,
      innerWidth,
      cam: window.__UC_APP__.scene.camera.position.toArray().map(n=>Math.round(n*100)/100),
      navVisible: (()=>{const el=document.getElementById('next-cup');const rr=el?.getBoundingClientRect();return rr?{x:Math.round(rr.x),y:Math.round(rr.y),w:Math.round(rr.width)}:null;})(),
    };
  });
  console.log(cfg.name, JSON.stringify(info));
  // Switch via nav arrow, verify.
  await page.click('#next-cup');
  await page.waitForTimeout(2400);
  await page.screenshot({path:`.artifacts/mobile/${cfg.name}-focus1.png`});
  // Route page.
  await page.goto('http://127.0.0.1:5173/ideas',{waitUntil:'domcontentloaded'});
  await page.waitForTimeout(2600);
  await page.screenshot({path:`.artifacts/mobile/${cfg.name}-page-ideas.png`});
  console.log(cfg.name, 'page', await page.evaluate(()=>({
    path:location.pathname,
    mode:document.getElementById('app')?.dataset.mode,
    overflowX:document.documentElement.scrollWidth>innerWidth,
    scrollW:document.documentElement.scrollWidth, innerWidth,
  })));
  await page.close();
}
console.log('ERRORS', errors.slice(0,30));
await browser.close();
