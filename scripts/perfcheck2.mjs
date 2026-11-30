import { chromium } from 'playwright-core';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars']});
for (const cfg of [{w:1600,h:900,dpr:1},{w:1440,h:900,dpr:2}]) {
  const page=await browser.newPage({viewport:{width:cfg.w,height:cfg.h},deviceScaleFactor:cfg.dpr});
  await page.goto('http://127.0.0.1:5174/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.getElementById('app')?.dataset.booted==='true',null,{timeout:45000});
  await page.waitForTimeout(2000);
  const perf=await page.evaluate(async()=>{
    let frames=0; const start=performance.now();
    await new Promise(res=>{const tick=()=>{frames++; if(performance.now()-start<2500) requestAnimationFrame(tick); else res();}; requestAnimationFrame(tick);});
    const s=window.__UC_APP__.scene;
    return {fps:Math.round(frames/((performance.now()-start)/1000)*10)/10, pixelRatio:s.renderer.getPixelRatio(), size:[s.renderer.domElement.width,s.renderer.domElement.height], composer:!!s.composer, gtao:!!s.gtaoPass};
  });
  console.log(cfg, perf);
  await page.close();
}
await browser.close();
