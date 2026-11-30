import { chromium } from 'playwright-core';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars']});
const page=await browser.newPage({viewport:{width:1876,height:881},deviceScaleFactor:1});
await page.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>document.getElementById('app')?.dataset.booted==='true',null,{timeout:45000});
await page.waitForTimeout(2200);
const shot=async(name)=>{await page.waitForTimeout(500);await page.screenshot({path:`.artifacts/art-${name}.png`});};
await shot('baseline');
// 1. disable composer
await page.evaluate(()=>{const s=window.__UC_APP__.scene; s.composer?.dispose?.(); s.composer=null;});
await shot('no-composer');
// restore? reload for clean state
await page.reload({waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>document.getElementById('app')?.dataset.booted==='true',null,{timeout:45000});
await page.waitForTimeout(2000);
await page.evaluate(()=>{const s=window.__UC_APP__.scene;
  for(const n of ['SunPatchBack','SunPatchRight']){const o=s.scene.getObjectByName(n); if(o) o.visible=false;}
});
await shot('no-sunpatch');
await page.evaluate(()=>{const s=window.__UC_APP__.scene; if(s.atmosphere?.group) s.atmosphere.group.visible=false;});
await shot('no-atmosphere');
await page.evaluate(()=>{const s=window.__UC_APP__.scene; if(s.contactShadows) s.contactShadows.visible=false;});
await shot('no-contact');
await page.evaluate(()=>{const s=window.__UC_APP__.scene; s.renderer.shadowMap.enabled=false; s.scene.traverse(o=>{if(o.isMesh) o.material && (o.material.needsUpdate=true);});});
await shot('no-shadows');
await page.evaluate(()=>{const s=window.__UC_APP__.scene; s.scene.traverse(o=>{if(o.isLight) o.visible=false;}); s.lights.visible=false;});
await shot('no-lights');
console.log('done');
await browser.close();
