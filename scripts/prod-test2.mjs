import { chromium } from 'playwright-core';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars']});
for (const url of ['http://127.0.0.1:5174/?nopost','http://127.0.0.1:5174/']) {
  const page=await browser.newPage({viewport:{width:1000,height:600},deviceScaleFactor:1});
  const logs=[]; page.on('pageerror',e=>logs.push(e.message)); page.on('console',m=>{if(m.type()==='error'||m.type()==='warning') logs.push(`[${m.type()}] ${m.text().slice(0,200)}`);});
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForTimeout(5000);
  await page.screenshot({path:'.artifacts/prod'+(url.includes('nopost')?'-nopost':'-normal')+'.png'});
  console.log(url, 'state', await page.evaluate(()=>({state:document.getElementById('app')?.dataset.state,booted:document.getElementById('app')?.dataset.booted,errors:document.querySelectorAll('.fatal-error').length})), 'logs', logs.slice(0,6));
  await page.close();
}
await browser.close();
