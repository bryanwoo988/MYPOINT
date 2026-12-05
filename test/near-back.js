// A Google place you haven't saved → "N of your places nearby" → a back button returns to that place
// (so you can still add it). Also from an area search → back to your search. Serve repo on :8766, then: node test/near-back.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const SHOT=process.env.SHOT;
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:SHOT?2:1,isMobile:true,hasTouch:true,locale:'zh-CN',serviceWorkers:'block'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
const p=await ctx.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));
await p.goto('http://localhost:8766/');await sleep(3500);
await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang('zh-CN');
  putPlaces([normP({id:'a',name:'Ramen A',lat:3.1301,lng:101.6201,tags:['food']}),normP({id:'b',name:'Cafe B',lat:3.1305,lng:101.6195,tags:['food']}),normP({id:'c',name:'Sushi C',lat:3.1295,lng:101.621,tags:['food']})]);
  showGPreview({gid:'g1',name:'官兵衛',addr:'Jalan SS 21',lat:3.13,lng:101.62,hours:[]});});await sleep(600);
const txt=()=>p.evaluate(()=>$('#sheet').innerText);
ok('preview shows the nearby link',(await txt()).includes('附近还有 3 个你的收藏'),(await txt()).slice(0,200));
await p.evaluate(()=>[...document.querySelectorAll('#sheet .linkrow')].find(x=>x.textContent.includes('附近还有')).click());await sleep(600);
ok('nearby view has a back button named after the place',await p.evaluate(()=>$('#sheet .nback')?.textContent.trim())==='‹ 官兵衛',await p.evaluate(()=>$('#sheet .nback')?.textContent));
if(SHOT)await p.screenshot({path:SHOT+'/near-back.png'});
// open a saved place from the list, come back, the button is still there
const opened=await p.evaluate(()=>{const r=[...document.querySelectorAll('#sheet [onclick*="nearOpen"]')][0];r&&r.click();return !!r;});await sleep(500);
await p.evaluate(()=>$('#sheet .pill.back')?.click());await sleep(500);
ok('after opening a place and coming back, still there',opened&&!!await p.$('#sheet .nback'),opened);
await p.tap('#sheet .nback');await sleep(600);
const t2=await txt();
ok('back returns to the Google place with its add button',t2.includes('官兵衛')&&t2.includes('加入地图'),t2.slice(0,160));
ok('nearby circle removed from the map',await p.evaluate(()=>!nearLayer&&!NEAR));
// from an area search → back to the search, text kept
await p.evaluate(()=>{closeSheet();showAdd('SS2');showNearby({name:'SS2',lat:3.13,lng:101.62},nearFromSearch());});await sleep(500);
ok('from search: button says back to search',(await p.evaluate(()=>$('#sheet .nback')?.textContent.trim()))==='‹ 返回搜索');
await p.tap('#sheet .nback');await sleep(500);
ok('back to search with the text kept',await p.evaluate(()=>$('#q')?.value)==='SS2');
// opened another way (no origin): no button
await p.evaluate(()=>{closeSheet();showNearby({name:'X',lat:3.13,lng:101.62});});await sleep(400);
ok('no origin, no back button',!await p.$('#sheet .nback'));
ok('no page errors',!e.length,e);
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
