import { chromium } from 'playwright-core';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars']});
const page=await browser.newPage({viewport:{width:1876,height:881},deviceScaleFactor:1});
page.on('pageerror',e=>console.log('ERR',e.message));
await page.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>document.getElementById('app')?.dataset.booted==='true',null,{timeout:45000});
await page.waitForTimeout(2600);
await page.screenshot({path:'.artifacts/wide-home.png'});
console.log(await page.evaluate(()=>{
  const s=window.__UC_APP__.scene;
  const names=[];
  s.scene.traverse(o=>{ if(o.isMesh && !o.material?.visible) return; if(o.name) names.push(o.name); });
  return {cam:s.camera.position.toArray(), fov:s.camera.fov, aspect:s.camera.aspect, names:names.filter(n=>/Sun|Shadow|Halo|Dust|Steam|Ceiling|Hit/.test(n))};
}));
await browser.close();
