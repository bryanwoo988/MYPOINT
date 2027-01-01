// Shared map: a place from an imported file says "imported by", one added by hand says "added by"; older imports too.
// Firebase emulator + repo on :8765, then: node test/imported-by.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(n,c,x='')=>{console.log((c?'ok   ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
(async()=>{const b=await chromium.launch(),e=[];const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,locale:'zh-CN',serviceWorkers:'block'});
await c.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:CFG}));await c.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
const p=await c.newPage();p.on('pageerror',x=>e.push(x.message));await p.goto('http://localhost:8765/');await p.waitForFunction(()=>CL.on,null,{timeout:15000});await p.evaluate(()=>CL.auth.signInAnonymously());
await p.waitForFunction(()=>CL.user&&M().meta.cloud&&CL.gotMaps,null,{timeout:15000});await sleep(900);await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang('zh-CN');});
const foot=n=>p.evaluate(n=>{const x=live(M()).find(x=>x.name===n);if(!x)return 'no place';showPlace(x.id);return $('#sheet .by').textContent;},n);
// the real ways in
await p.evaluate(()=>applyKML([{name:'地图店',lat:24.95,lng:121.2,note:'',url:'',folder:'吃'}]));await sleep(400);
await p.evaluate(()=>importFile(new File([JSON.stringify({type:'FeatureCollection',features:[[121.3,24.9,'收藏店'],[-58.4,-34.6,'南边店']].map(([x,y,n])=>({geometry:{coordinates:[x,y]},properties:{Title:n}}))})],'s.json')));await sleep(600);
await p.evaluate(()=>{putPlaces([normP({id:'gs'+hashStr('x|y'),name:'清单店',lat:24.96,lng:121.21})]);});
await p.evaluate(()=>editForm({lat:24.97,lng:121.22,name:'手动店',tags:[],status:'want'}));await sleep(300);await p.click('#f-save');await sleep(600);
for(const n of ['地图店','收藏店','南边店','清单店']){const s=await foot(n);ok(n+': imported',/^由 .+ 导入$/.test(s),s);}
let s=await foot('手动店');ok('added by hand: added',/^由 .+ 添加$/.test(s),s);
if(process.env.SHOT){await foot('地图店');await p.evaluate(()=>{setHalf(false);});await sleep(600);await p.screenshot({path:process.env.SHOT+'/imp.png'});}
// editing an import doesn't change who brought it in
await p.evaluate(()=>patchPlace(live(M()).find(x=>x.name==='地图店').id,{note:'好吃',rating:3}));s=await foot('地图店');ok('edited: still imported',/导入$/.test(s),s);
for(const [l,i,a] of [['zh-TW',/匯入$/,/新增$/],['en',/^Imported by /,/^Added by /]]){await p.evaluate(l=>setLang(l),l);const x=await foot('地图店'),y=await foot('手动店');ok(l,i.test(x)&&a.test(y),[x,y]);}
await p.waitForTimeout(800);await p.reload();await p.waitForFunction(()=>CL.user&&M().meta.cloud&&live(M()).length>=5,null,{timeout:15000});await sleep(500);s=await foot('地图店');ok('after a restart',/^Imported by /.test(s),s);
ok('no errors',!e.length,e);await b.close();console.log(fails?fails+' FAILED':'ALL OK');process.exit(fails?1:0);})();
