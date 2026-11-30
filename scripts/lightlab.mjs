import fs from 'node:fs';
import { chromium } from 'playwright-core';
fs.mkdirSync('.artifacts/lightlab', { recursive: true });
const browser = await chromium.launch({ channel:'chrome', headless:true, args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars'] });
const page = await browser.newPage({ viewport:{width:1200,height:675}, deviceScaleFactor:1 });
page.on('pageerror',e=>console.log('PAGEERR',e.message));
page.on('console',m=>{ if(m.type()==='error') console.log('ERROR',m.text().slice(0,300)); });
await page.goto('http://127.0.0.1:5175/debug-camera.html', {waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__READY__===true, null, {timeout:45000});
await page.waitForTimeout(500);
const variants = [
  { id:'v0-baseline', ao:1.85, aoRadius:0.62, key:3.2, hemi:0.36, fill:0.35, wall:18, exposure:0.98, env:0.42 },
  { id:'v1-noao', ao:0, aoRadius:0.62, key:3.2, hemi:0.36, fill:0.35, wall:18, exposure:0.98, env:0.42 },
  { id:'v2-ao3', ao:3.0, aoRadius:0.8, key:3.2, hemi:0.36, fill:0.35, wall:18, exposure:0.98, env:0.42 },
  { id:'v3-contrast', ao:2.5, aoRadius:0.8, key:5.5, hemi:0.12, fill:0.2, wall:8, exposure:0.92, env:0.3 },
  { id:'v4-sun', ao:2.5, aoRadius:0.9, key:7.0, hemi:0.15, fill:0.18, wall:0, exposure:0.85, env:0.25 },
  { id:'v5-ao-big', ao:4.0, aoRadius:1.4, key:4.5, hemi:0.18, fill:0.22, wall:12, exposure:0.9, env:0.3 },
  { id:'v6-bright', ao:2.0, aoRadius:0.7, key:4.0, hemi:0.3, fill:0.3, wall:20, exposure:1.0, env:0.38 },
];
for (const v of variants) {
  await page.evaluate((v)=>{
    const s=window.__DEBUG__.scene;
    s.n8aoPass.enabled = v.ao > 0;
    s.n8aoPass.configuration.intensity = v.ao;
    s.n8aoPass.configuration.aoRadius = v.aoRadius;
    s.renderer.toneMappingExposure = v.exposure;
    s.scene.environmentIntensity = v.env;
    s.scene.traverse(o=>{
      if (o.isHemisphereLight) o.intensity = v.hemi;
      else if (o.isDirectionalLight) { if (o.castShadow) o.intensity = v.key; else o.intensity = v.fill; }
      else if (o.isRectAreaLight) o.intensity = 0.7;
      else if (o.isSpotLight && !o.castShadow) o.intensity = v.wall;
    });
  }, v);
  await page.waitForTimeout(450);
  await page.screenshot({path:`.artifacts/lightlab/${v.id}.png`});
  console.log('done', v.id);
}
await browser.close();
