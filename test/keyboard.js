// iPhone keyboard: the search sheet follows the visible area so the search box stays on screen.
// visualViewport is faked (Chromium has no on-screen keyboard). Serve the repo on :8766, then: node test/keyboard.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},locale:'zh-CN',serviceWorkers:'block'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null;'}));
await ctx.route(/^https:\/\/photon/,r=>r.fulfill({contentType:'application/json',body:JSON.stringify({features:Array.from({length:8},(_,i)=>({geometry:{coordinates:[101.6+i/100,3.2]},properties:{name:'Gombak '+i,city:'Selangor'}}))})}));
await ctx.route(/^https:/,r=>r.fulfill({status:404,body:''}));
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{const v=new EventTarget();v.height=innerHeight;v.offsetTop=0;v.width=innerWidth;v.scale=1;Object.defineProperty(window,'visualViewport',{value:v});
  window.__kb=(h,top=0)=>{v.height=h;v.offsetTop=top;v.dispatchEvent(new Event('resize'));};});
await p.goto('http://localhost:8766/');await sleep(1500);
await p.evaluate(()=>putPlaces(Array.from({length:12},(_,i)=>normP({id:'g'+i,name:'Gombak saved '+i,lat:3.2,lng:101.6+i/100,tags:['food']}))));
await p.click('#qbtn');await sleep(400);
await p.evaluate(()=>__kb(480));await p.fill('#q','Gombak');await sleep(1200);
const r=await p.evaluate(()=>{const q=$('#q').getBoundingClientRect(),s=$('#sheet').getBoundingClientRect();return {qTop:q.top,qBot:q.bottom,sTop:s.top,sBot:s.bottom,kb:document.documentElement.classList.contains('kb')};});
ok('keyboard open: the sheet sits right above it',r.kb&&Math.abs(r.sBot-480)<2,r);
ok('… and the search box is on screen with results',r.qTop>=0&&r.qBot<=480&&(await p.$$eval('#mine .item',x=>x.length))>5,r);
await p.evaluate(()=>{$('#sheet').scrollTop=400;});await sleep(100);
const r2=await p.evaluate(()=>{const q=$('#q').getBoundingClientRect();return {qTop:q.top,qBot:q.bottom};});
ok('scrolling the results keeps the search box in view',r2.qTop>=0&&r2.qBot<=480,r2);
await p.evaluate(()=>__kb(480,200));await sleep(100);   // Safari also scrolled the page by 200 px
const r3=await p.evaluate(()=>{const q=$('#q').getBoundingClientRect(),s=$('#sheet').getBoundingClientRect();return {qTop:q.top,sBot:s.bottom};});
ok('Safari scrolled the page: the sheet still ends at the keyboard',Math.abs(r3.sBot-680)<2&&r3.qTop>=200,r3);
await p.evaluate(()=>__kb(844));await sleep(100);
ok('keyboard closed: back to normal',!(await p.evaluate(()=>document.documentElement.classList.contains('kb')))&&Math.abs((await p.evaluate(()=>$('#sheet').getBoundingClientRect().bottom))-844)<2);
// iPhone home-screen app: the page itself gets shorter instead (no part of it is covered)
await p.click('#sheet .x');await sleep(300);await p.click('#qbtn');await sleep(400);
await p.setViewportSize({width:390,height:430});await p.evaluate(()=>__kb(430));await p.fill('#q','Gombak');await sleep(1200);
const r4=await p.evaluate(()=>{const q=$('#q').getBoundingClientRect(),s=$('#sheet').getBoundingClientRect();return {qTop:q.top,qBot:q.bottom,sTop:s.top,sBot:s.bottom,kb:document.documentElement.classList.contains('kb')};});
ok('page got shorter: the sheet fits it and the search box is on screen',r4.kb&&r4.sTop>=0&&r4.sBot<=431&&r4.qTop>=0&&r4.qBot<=430,r4);
await p.evaluate(()=>{$('#sheet').scrollTop=500;});await sleep(100);
const r5=await p.evaluate(()=>$('#q').getBoundingClientRect().top);
ok('… and stays there while scrolling the results',r5>=0&&r5<100,r5);
await p.setViewportSize({width:390,height:844});await p.evaluate(()=>__kb(844));await sleep(100);
ok('keyboard closed again: normal',!(await p.evaluate(()=>document.documentElement.classList.contains('kb'))));
ok('no page errors',!errs.length,errs);
await b.close();console.log(fails?`${fails} FAILED`:'ALL PASSED');process.exit(fails?1:0);})();
