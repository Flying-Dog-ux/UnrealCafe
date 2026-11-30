import fs from 'node:fs';
import { chromium } from 'playwright-core';
fs.mkdirSync('.artifacts/mobilecam',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars']});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
await page.goto('http://127.0.0.1:5173/debug-camera.html',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__READY__===true,null,{timeout:45000});
const variants=[
 {id:'M0-current',pos:[-0.72,1.68,2.05],target:[0.7,1.32,-2.05],fov:62},
 {id:'M1',pos:[1.9,1.7,0.9],target:[1.35,1.2,-2.0],fov:58},
 {id:'M2',pos:[1.7,1.55,0.4],target:[1.45,1.2,-2.0],fov:58},
 {id:'M3',pos:[2.2,1.9,1.4],target:[1.2,1.3,-2.0],fov:60},
 {id:'M4',pos:[1.5,2.0,2.0],target:[1.0,1.2,-2.0],fov:55},
 {id:'M5',pos:[1.7,1.65,1.2],target:[1.5,1.18,-2.2],fov:52},
 {id:'M6',pos:[1.6,1.5,0.2],target:[1.5,1.15,-2.05],fov:55},
 {id:'M7',pos:[1.8,1.7,1.6],target:[1.3,1.2,-2.1],fov:50},
];
for(const v of variants){
 await page.evaluate(v=>{const s=window.__DEBUG__.scene;s.rig.basePosition.set(...v.pos);s.rig.baseTarget.set(...v.target);s.rig.baseFov=v.fov;s.rig.snapToOverview();s.rig.enabled=false;},v);
 await page.waitForTimeout(600);
 await page.screenshot({path:`.artifacts/mobilecam/${v.id}.png`});
 console.log(v.id);
}
await browser.close();
