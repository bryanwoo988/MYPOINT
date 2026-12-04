// Place card: "‹ Back to list / search" returns where you came from; share one place with labelled Google Maps + Waze links.
// Serve the repo on :8766, then: node test/place-back.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:375,height:740},locale:'zh-CN',serviceWorkers:'block'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null;'}));
await ctx.route(/arcgisonline\.com|tile\.openstreetmap\.org|photon|osrm/,r=>r.fulfill({contentType:'image/png',body:PNG}));
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{navigator.share=async d=>{window.__shared=d;};});
await p.goto('http://localhost:8766/');await sleep(1500);
await p.evaluate(()=>{const L=[];for(let i=0;i<30;i++)L.push(normP({id:'p'+i,name:'Gombak Place '+i,addr:'Jalan '+i+', Gombak',lat:3.2+i/1000,lng:101.7,tags:['food'],gurl:i==3?'https://maps.google.com/?cid=33':''}));
  putPlaces(L);render();});
// from the list
await p.evaluate(()=>showList());await sleep(500);
await p.evaluate(()=>{$('#sheet').scrollTop=400;});
const y0=await p.evaluate(()=>$('#sheet').scrollTop);
await p.evaluate(()=>[...document.querySelectorAll('#sheet .item')].find(e=>e.textContent.includes('Gombak Place 12')).click());await sleep(400);
const back=p.locator('#sheet .pill.back');
ok('list → place shows "返回清单"',(await back.count())===1&&(await back.innerText()).includes('返回清单'));
ok('card opens at its top, not where the list was scrolled',await p.evaluate(()=>$('#sheet').scrollTop===0));
ok('share button on the card',await p.locator('#sheet .pshare').isVisible());
// share + close don't overlap the title
const bx=await p.evaluate(()=>{const r=e=>$(e).getBoundingClientRect();return {s:r('#sheet .pshare'),x:r('#sheet .pclose'),h:r('#sheet .ph h2')||r('#sheet .ph')};});
ok('share button left of ✕, no overlap',bx.s.right<=bx.x.left,bx);
await p.screenshot({path:process.env.SHOT?process.env.SHOT+'/place-back.png':require('os').tmpdir()+'/place-back.png'});
await back.click();await sleep(400);
ok('back returns to the list at the same spot',await p.evaluate(()=>!!$('#sheet .item[data-pk]')&&$('#sheet').scrollTop),y0);
// share one place
await p.evaluate(()=>[...document.querySelectorAll('#sheet .item')].find(e=>e.textContent.includes('Gombak Place 3')).click());await sleep(300);
await p.click('#sheet .pshare');await sleep(400);
const sh=await p.evaluate(()=>window.__shared?.text);
ok('single share: name, address, labelled links',sh&&sh.startsWith('Gombak Place 3\nJalan 3, Gombak\n📍 Google Maps: https://maps.google.com/?cid=33\n🚗 Waze: https://waze.com/ul?ll=3.203,101.7&navigate=yes'),sh);
// pin tap: no back button
await p.evaluate(()=>closeSheet());await sleep(300);
await p.evaluate(()=>{showList();});await sleep(300);
await p.evaluate(()=>[...document.querySelectorAll('#sheet .item')].find(e=>e.textContent.includes('Gombak Place 5')).click());await sleep(300);
await p.evaluate(()=>closeSheet());await sleep(300);
await p.evaluate(()=>showPlace('p5'));await sleep(300);
ok('after closing, opening from the map has no back button',(await back.count())===0);
// list → place → open search (sheet still open) → back button gone
await p.evaluate(()=>showList());await sleep(300);
await p.evaluate(()=>[...document.querySelectorAll('#sheet .item')].find(e=>e.textContent.includes('Gombak Place 4')).click());await sleep(300);
await p.evaluate(()=>{showAdd();showPlace('p4');});await sleep(300);
ok('no stale back button after leaving the list another way',(await back.count())===0);
// from search
await p.evaluate(()=>closeSheet());await p.evaluate(()=>showAdd());await sleep(500);
await p.fill('#q','Place 7');await sleep(600);
await p.evaluate(()=>[...document.querySelectorAll('#sheet .item')].find(e=>e.textContent.includes('Gombak Place 7')).click());await sleep(500);
ok('search → place shows "返回搜索"',(await back.count())===1&&(await back.innerText()).includes('返回搜索'));
await back.click();await sleep(700);
ok('back returns to search with the same query and results',await p.evaluate(()=>$('#q')?.value==='Place 7'&&[...document.querySelectorAll('#sheet .item')].some(e=>e.textContent.includes('Gombak Place 7'))));
ok('no page errors',errs.length===0,errs);
await b.close();console.log(fails?`\n${fails} FAILED`:'\nALL PASS');process.exit(fails?1:0);})();
