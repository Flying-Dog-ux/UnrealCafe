import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel:'chrome', headless:true, args:['--use-angle=d3d11','--enable-gpu'] });
const page = await browser.newPage({ viewport:{width:1600,height:900} });
page.on('pageerror', e=>console.log('PAGEERR', e.message));
page.on('console', m=>{ if(m.type()==='error') console.log('CONSOLE', m.text()); });
await page.goto('http://127.0.0.1:5173/', {waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__UC_APP__?.scene?.ready===true, null, {timeout:30000});
await page.waitForTimeout(1200);
const before = await page.evaluate(()=>{
  const s=window.__UC_APP__.scene;
  return { mode:s.rig.mode, cam:s.camera.position.toArray(), target:s.rig.target.toArray(), fov:s.camera.fov, tween: s.rig.tween? {time:s.rig.tween.time,duration:s.rig.tween.duration,to:s.rig.tween.to, from:s.rig.tween.from}:null, focused:s.focusedCup, suspended:s.suspended, looping:s._looping };
});
console.log('BEFORE', JSON.stringify(before,null,2));
await page.evaluate(()=>window.__UC_APP__.scene.focusCup(0));
await page.waitForTimeout(300);
const mid = await page.evaluate(()=>{
  const s=window.__UC_APP__.scene;
  return { mode:s.rig.mode, cam:s.camera.position.toArray(), target:s.rig.target.toArray(), fov:s.camera.fov, tween: s.rig.tween? {time:s.rig.tween.time,duration:s.rig.tween.duration,to:s.rig.tween.to}:null, focused:s.focusedCup, suspended:s.suspended, looping:s._looping, cups:s.cups.map(c=>c.position.toArray()), focusPose:s.rig.focusPose?{pos:s.rig.focusPose.position.toArray(),target:s.rig.focusPose.target.toArray()}:null };
});
console.log('MID', JSON.stringify(mid,null,2));
await page.waitForTimeout(1600);
const after = await page.evaluate(()=>{
  const s=window.__UC_APP__.scene;
  return { mode:s.rig.mode, cam:s.camera.position.toArray(), target:s.rig.target.toArray(), fov:s.camera.fov, tween: s.rig.tween? {time:s.rig.tween.time,duration:s.rig.tween.duration}:null, focused:s.focusedCup, suspended:s.suspended, looping:s._looping };
});
console.log('AFTER', JSON.stringify(after,null,2));
await page.screenshot({path:'.artifacts/debug-focus.png'});
await browser.close();

