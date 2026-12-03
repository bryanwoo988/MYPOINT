// "Google 清爽" map layer: Google roadmap with our own light / dark colours; falls back to Esri streets.
// Serve the repo on :8766, then: node test/gclean.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');
(async()=>{const b=await chromium.launch();
async function open(mode='ok',scheme='light'){
  const ctx=await b.newContext({viewport:{width:390,height:844},locale:'zh-CN',serviceWorkers:'block',colorScheme:scheme});
  ctx.bodies=[];ctx.tiles=[];
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null;window.GOOGLE_KEY="k";'}));
  await ctx.route(/arcgisonline\.com|tile\.openstreetmap\.org/,r=>{ctx.tiles.push(r.request().url());r.fulfill({contentType:'image/png',body:PNG});});
  await ctx.route(/tile\.googleapis\.com/,r=>{const u=r.request().url();
    if(u.includes('createSession')){ctx.bodies.push(JSON.parse(r.request().postData()));
      if(mode==='deny')return r.fulfill({status:403,body:'{}'});
      return r.fulfill({contentType:'application/json',body:JSON.stringify({session:'S'+ctx.bodies.length,expiry:String(Math.floor(Date.now()/1000)+86400)})});}
    if(u.includes('viewport'))return r.fulfill({contentType:'application/json',body:'{"copyright":"Map data ©2026 Google"}'});
    ctx.tiles.push(u);return r.fulfill({contentType:'image/png',body:PNG});});
  const p=await ctx.newPage();p.ctx=ctx;p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  await p.goto('http://localhost:8766/');await sleep(1500);return p;}
let p=await open();
await p.evaluate(()=>showStyles());await sleep(300);
const names=await p.$$eval('.styles button span:last-child',xs=>xs.map(x=>x.textContent));
ok('menu has Google 清爽 and still Google 卫星',names.includes('Google 清爽')&&names.includes('Google 卫星'),names);
await p.evaluate(()=>setStyle('gclean'));await sleep(1200);
let body=p.ctx.bodies.at(-1);
ok('session asks for a roadmap with our colours',body&&body.mapType==='roadmap'&&body.region==='MY'&&body.language==='zh-CN'&&!body.layerTypes&&body.styles.some(s=>s.featureType==='water'&&s.stylers[0].color==='#a5d5f2'),body);
ok('businesses hidden',body.styles.some(s=>s.featureType==='poi.business'&&s.stylers[0].visibility==='off'));
ok('Google tiles on the map, logo + attribution, no satellite look',await p.evaluate(()=>curStyle==='gclean'&&!!tileLayer&&!$('#glogo').hidden&&$('#map').classList.contains('raw')&&!$('#map').classList.contains('sat')&&!$('#map').classList.contains('gsat')));
ok('Google tiles requested',p.ctx.tiles.some(u=>u.includes('2dtiles')&&u.includes('session=S')));
await sleep(800);ok('Google attribution shown',await p.evaluate(()=>document.querySelector('.leaflet-control-attribution').textContent.includes('Google')));
// dark mode → dark colours, without the generic invert filter
await p.evaluate(()=>{localStorage.setItem('mapnote.theme','dark');applyTheme();});await sleep(1000);
body=p.ctx.bodies.at(-1);
ok('dark mode asks for the night colours',p.ctx.bodies.length===2&&body.styles.some(s=>s.featureType==='water'&&s.stylers[0].color==='#2a3f9a'),p.ctx.bodies.length);
ok('no invert filter on these tiles',await p.evaluate(()=>getComputedStyle(document.querySelector('.leaflet-tile-pane')).filter==='none'));
// back to light reuses the saved light session
await p.evaluate(()=>{localStorage.setItem('mapnote.theme','light');applyTheme();});await sleep(800);
ok('switching back reuses the light session',p.ctx.bodies.length===2&&await p.evaluate(()=>tileLayer._url.includes('session=S1')));
// thumbnail in the menu is the real Google look now
await p.evaluate(()=>showStyles());await sleep(300);
ok('menu thumbnail uses the Google tiles',await p.evaluate(()=>[...document.querySelectorAll('.styles button')].find(b=>b.textContent.includes('Google 清爽')).querySelector('img').src.includes('tile.googleapis.com')));
// remembered after reopening, satellite still works
await p.reload();await sleep(1500);
ok('remembered after reopen',await p.evaluate(()=>curStyle==='gclean'&&tileLayer._url.includes('googleapis')));
await p.evaluate(()=>setStyle('gsat'));await sleep(1000);
body=p.ctx.bodies.at(-1);
ok('Google 卫星 unchanged',body.mapType==='satellite'&&body.layerTypes[0]==='layerRoadmap'&&!body.styles&&await p.evaluate(()=>$('#map').classList.contains('sat')&&!$('#map').classList.contains('raw')),body);
ok('no page errors',p.errs.length===0,p.errs);
await p.context().close();
// Google refuses → Esri streets with a message
p=await open('deny');
await p.evaluate(()=>setStyle('gclean'));await sleep(1500);
ok('refused → streets map + message',await p.evaluate(()=>curStyle==='street'&&document.body.textContent.includes('Google 清爽地图暂时无法使用')));
await p.context().close();
// no Google key → option not offered
const ctx=await b.newContext({serviceWorkers:'block',locale:'zh-CN'});await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null;'}));
await ctx.route(/arcgisonline\.com|tile\.openstreetmap\.org/,r=>r.fulfill({contentType:'image/png',body:PNG}));
const q=await ctx.newPage();await q.goto('http://localhost:8766/');await sleep(1200);
ok('no Google key → no Google 清爽',await q.evaluate(()=>!STYLES.gclean));
await b.close();console.log(fails?`\n${fails} FAILED`:'\nALL PASS');process.exit(fails?1:0);})();
