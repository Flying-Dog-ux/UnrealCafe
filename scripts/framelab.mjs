import fs from 'node:fs';
import { chromium } from 'playwright-core';
fs.mkdirSync('.artifacts/framelab', { recursive: true });
const browser = await chromium.launch({ channel:'chrome', headless:true, args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars'] });
const page = await browser.newPage({ viewport:{width:1600,height:900}, deviceScaleFactor:1 });
await page.goto('http://127.0.0.1:5175/debug-camera.html', {waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__READY__===true, null, {timeout:45000});
// A common, more contrasty warm look
await page.evaluate(()=>{
  const s=window.__DEBUG__.scene;
  s.n8aoPass.enabled=true; s.n8aoPass.configuration.intensity=3.6; s.n8aoPass.configuration.aoRadius=0.8;
  s.renderer.toneMappingExposure=0.94;
  s.scene.traverse(o=>{
    if(o.isHemisphereLight) o.intensity=0.22;
    else if(o.isDirectionalLight){ if(o.castShadow) o.intensity=4.6; else o.intensity=0.3; }
    else if(o.isRectAreaLight) o.intensity=0.7;
    else if(o.isSpotLight && !o.castShadow) o.intensity=10;
  });
  s.renderer.shadowMap.needsUpdate=true;
});
const variants = [
  { id:'c1', pos:[-0.51,1.65,1.89], target:[0.65,1.32,-2.0], fov:40.5 },
  { id:'c2', pos:[-0.72,1.68,2.05], target:[0.70,1.32,-2.05], fov:42 },
  { id:'c3', pos:[-0.90,1.70,2.20], target:[0.65,1.32,-2.10], fov:43 },
  { id:'c4', pos:[-0.72,1.68,2.05], target:[1.09,1.26,-2.0], fov:44 },
  { id:'c5', pos:[-0.85,1.75,2.20], target:[0.85,1.35,-2.10], fov:44 },
  { id:'c6', pos:[-0.51,1.65,1.89], target:[0.90,1.30,-2.0], fov:44 },
];
for (const v of variants) {
  await page.evaluate((v)=>{
    const s=window.__DEBUG__.scene;
    s.rig.basePosition.set(...v.pos);
    s.rig.baseTarget.set(...v.target);
    s.rig.baseFov=v.fov;
    s.rig.snapToOverview(); s.rig.enabled=false;
  }, v);
  await page.waitForTimeout(500);
  await page.screenshot({path:`.artifacts/framelab/${v.id}.png`});
  console.log('done',v.id);
}
await browser.close();
