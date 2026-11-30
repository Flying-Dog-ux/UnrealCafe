import fs from 'node:fs';
import { chromium } from 'playwright-core';
fs.mkdirSync('.artifacts/shadows', { recursive: true });
const browser = await chromium.launch({ channel:'chrome', headless:true, args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars'] });
const page = await browser.newPage({ viewport:{width:1200,height:675}, deviceScaleFactor:1 });
page.on('pageerror',e=>console.log('PAGEERR',e.message));
await page.goto('http://127.0.0.1:5175/debug-camera.html', {waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__READY__===true, null, {timeout:45000});
const variants = [
  { id:'harsh-top', keyPos:[0.7,6.5,1.0], keyTarget:[0.7,0.4,-1.2], key:7, hemi:0.05, ao:0, exposure:0.75, shadow:true },
  { id:'harsh-backleft', keyPos:[-3.5,6,-1.5], keyTarget:[1.0,0.7,0.6], key:7, hemi:0.05, ao:0, exposure:0.75, shadow:true },
  { id:'harsh-frontleft', keyPos:[-3.5,6,4.5], keyTarget:[1.0,0.7,-1.5], key:7, hemi:0.05, ao:0, exposure:0.75, shadow:true },
  { id:'harsh-top-ao8', keyPos:[0.7,6.5,1.0], keyTarget:[0.7,0.4,-1.2], key:7, hemi:0.05, ao:8, exposure:0.75, shadow:true },
  { id:'warm-backleft', keyPos:[-3.5,5.5,-1.5], keyTarget:[1.2,0.8,0.6], key:4.5, hemi:0.18, ao:3, exposure:0.9, shadow:true },
];
for (const v of variants) {
  await page.evaluate((v)=>{
    const s=window.__DEBUG__.scene;
    s.n8aoPass.enabled = v.ao>0;
    s.n8aoPass.configuration.intensity = v.ao;
    s.n8aoPass.configuration.aoRadius = 0.9;
    s.renderer.toneMappingExposure = v.exposure;
    s.scene.traverse(o=>{
      if (o.isHemisphereLight) o.intensity = v.hemi;
      if (o.isDirectionalLight) {
        if (o.castShadow) {
          o.intensity = v.key;
          o.position.set(...v.keyPos);
          o.target.position.set(...v.keyTarget);
          o.target.updateMatrixWorld();
          o.castShadow = v.shadow;
        } else o.intensity = 0.1;
      }
      if (o.isSpotLight && !o.castShadow) o.intensity = 3;
      if (o.isRectAreaLight) o.intensity = 0.35;
    });
    s.renderer.shadowMap.needsUpdate = true;
  }, v);
  await page.waitForTimeout(500);
  await page.screenshot({path:`.artifacts/shadows/${v.id}.png`});
  console.log('done', v.id);
}
await browser.close();
