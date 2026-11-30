import { chromium } from 'playwright-core';
const configs = [
  { name:'swiftshader', headless:true, args:['--enable-unsafe-swiftshader','--use-angle=swiftshader'] },
  { name:'d3d11-headless', headless:true, args:['--use-angle=d3d11','--enable-gpu'] },
  { name:'default-headless', headless:true, args:[] },
  { name:'headed-default', headless:false, args:['--window-position=20,20','--window-size=900,600'] },
];
for (const cfg of configs) {
  let browser;
  try {
    browser = await chromium.launch({ channel:'chrome', headless:cfg.headless, args:cfg.args, timeout:20000 });
    const page = await browser.newPage({ viewport:{width:800,height:500} });
    await page.goto('http://127.0.0.1:5173/', { waitUntil:'domcontentloaded', timeout:20000 });
    await page.waitForTimeout(1500);
    const result = await page.evaluate(async () => {
      const c=document.createElement('canvas');
      const gl=c.getContext('webgl2')||c.getContext('webgl');
      const dbg=gl?.getExtension('WEBGL_debug_renderer_info');
      const info=dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):null;
      let frames=0; const t0=performance.now();
      await new Promise(res=>{ const tick=()=>{ frames++; if(performance.now()-t0<2000) requestAnimationFrame(tick); else res(); }; requestAnimationFrame(tick); });
      return { renderer: info, fps: Math.round(frames/((performance.now()-t0)/1000)*10)/10, ready: Boolean(window.__UC_APP__?.scene?.ready), state: document.getElementById('app')?.dataset.state };
    });
    console.log(cfg.name, JSON.stringify(result));
  } catch(e) { console.log(cfg.name, 'ERROR', String(e).slice(0,400)); }
  finally { await browser?.close().catch(()=>{}); }
}
