import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel:'chrome', headless:true, args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars'] });
const page = await browser.newPage({ viewport:{width:1600,height:900}, deviceScaleFactor:1 });
page.on('pageerror',e=>console.log('PAGEERR',e.message));
page.on('console',m=>{ if(m.type()==='error') console.log('ERROR', m.text().slice(0,400)); });
await page.goto('http://127.0.0.1:5175/debug-camera.html', {waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>window.__READY__===true, null, {timeout:45000});
await page.waitForTimeout(1600);
await page.screenshot({path:'.artifacts/current-home-16x9.png'});
await page.evaluate(()=>window.__DEBUG__.scene.focusCup(0));
await page.waitForTimeout(2600);
await page.screenshot({path:'.artifacts/current-focus.png'});
console.log(await page.evaluate(()=>{
  const s=window.__DEBUG__.scene;
  const menu=document.querySelector('.cup-menu');
  return { mode:s.rig.mode, focused:s.focusedCup, menuOpen:s.menu.isOpen(), menuVisible:menu?.classList.contains('is-visible'),
    cam:s.camera.position.toArray(), fov:s.camera.fov, anchor:s.menu.anchor.toArray(), menuRect:menu?.getBoundingClientRect().toJSON(),
    items:[...document.querySelectorAll('.cup-menu__item')].map(a=>({t:a.querySelector('.cup-menu__zh')?.textContent, r:a.getBoundingClientRect().toJSON()})) };
}));
await browser.close();
