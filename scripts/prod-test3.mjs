import { chromium } from 'playwright-core';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--hide-scrollbars']});
const page=await browser.newPage({viewport:{width:1000,height:600},deviceScaleFactor:1});
const logs=[]; page.on('pageerror',e=>logs.push('ERR '+e.message)); page.on('console',m=>{if(m.type()==='error'||m.type()==='warning') logs.push(`[${m.type()}] ${m.text().slice(0,200)}`);});
await page.goto('http://127.0.0.1:5174/',{waitUntil:'domcontentloaded'});
await page.waitForTimeout(5000);
await page.screenshot({path:'.artifacts/prod-nomin.png'});
console.log('state', await page.evaluate(()=>({state:document.getElementById('app')?.dataset.state,booted:document.getElementById('app')?.dataset.booted})), 'logs', logs.slice(0,5));
await browser.close();
