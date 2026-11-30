import fs from 'node:fs';
import { chromium } from 'playwright-core';
fs.mkdirSync('.artifacts/lightfinal', { recursive: true });
const browser = await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars']});
const page = await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
await page.goto('http://127.0.0.1:5173/debug-camera.html',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__READY__===true,null,{timeout:45000});
const variants = [
  {id:'L0-current', keyPos:[-4.2,5.9,4.4], keyTgt:[1.15,0.65,-2.0], key:4.6, hemi:0.22, exposure:0.94, ao:3.6, patch:1},
  {id:'L1-backleft', keyPos:[-4.4,5.4,-1.4], keyTgt:[1.3,0.85,0.8], key:3.8, hemi:0.2, exposure:0.94, ao:3.6, patch:1},
  {id:'L2-backleft-strong', keyPos:[-4.4,5.4,-1.4], keyTgt:[1.3,0.85,1.2], key:4.8, hemi:0.16, exposure:0.9, ao:4.2, patch:1},
  {id:'L3-left-high', keyPos:[-4.8,5.0,1.6], keyTgt:[1.4,0.7,-0.6], key:4.2, hemi:0.18, exposure:0.92, ao:3.8, patch:1},
  {id:'L4-lower', keyPos:[-3.6,4.2,2.2], keyTgt:[1.4,0.9,-0.8], key:4.0, hemi:0.24, exposure:0.95, ao:3.4, patch:1},
  {id:'L5-backright', keyPos:[2.5,5.6,-1.6], keyTgt:[0.6,0.7,1.2], key:4.2, hemi:0.18, exposure:0.92, ao:3.8, patch:1},
];
for(const v of variants){
  await page.evaluate((v)=>{
    const s=window.__DEBUG__.scene;
    s.renderer.toneMappingExposure=v.exposure;
    s.n8aoPass.enabled=true; s.n8aoPass.configuration.intensity=v.ao; s.n8aoPass.configuration.aoRadius=0.8;
    s.scene.traverse(o=>{
      if(o.isHemisphereLight) o.intensity=v.hemi;
      else if(o.isDirectionalLight){ if(o.castShadow){o.intensity=v.key;o.position.set(...v.keyPos);o.target.position.set(...v.keyTgt);o.target.updateMatrixWorld();} else o.intensity=0.25; }
      else if(o.isRectAreaLight) o.intensity=0.6;
      else if(o.isSpotLight && !o.castShadow) o.intensity=8;
    });
    const patch=s.scene.getObjectByName('SunPatchBack'); if(patch) patch.material.opacity=0.9;
    const patch2=s.scene.getObjectByName('SunPatchRight'); if(patch2) patch2.material.opacity=0.5;
    s.renderer.shadowMap.needsUpdate=true;
  },v);
  await page.waitForTimeout(500);
  await page.screenshot({path:`.artifacts/lightfinal/${v.id}.png`});
  console.log(v.id);
}
await browser.close();

