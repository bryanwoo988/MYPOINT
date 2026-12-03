// Close-ups missing (countryside): every map style shows the closest zoom that has tiles, enlarged — never
// grey "Map data not yet available" tiles, never a switch to another style. A provider that is really down
// still switches to the backup style. Serve the repo on :8766, then: node test/sat-zoom.js
const {chromium}=require('playwright');let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await chromium.launch();
async function open(cap){   // cap(url) → deepest zoom that exists for that url, or -1 = provider down
  const ctx=await b.newContext({viewport:{width:390,height:844},locale:'zh-CN',serviceWorkers:'block'});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null;window.GOOGLE_KEY="k";'}));
  ctx.grey=0;
  await ctx.route(/arcgisonline\.com|tile\.openstreetmap\.org|tile\.googleapis\.com/,r=>{const u=r.request().url();
    if(u.includes('createSession'))return r.fulfill({contentType:'application/json',body:JSON.stringify({session:'S',expiry:String(Date.now()/1000+9e5|0)})});
    if(u.includes('viewport'))return r.fulfill({contentType:'application/json',body:'{"copyright":"Google"}'});
    const m=u.match(/\/(\d+)\/\d+\/\d+(?:\.png)?(?:\?|$)/);const z=m?+m[1]:0,c=cap(u);
    if(z>c){if(u.includes('arcgisonline')&&!u.includes('blankTile=false')){ctx.grey++;return r.fulfill({contentType:'image/png',body:PNG});}
      return r.fulfill({status:404,body:''});}
    r.fulfill({contentType:'image/png',body:PNG});});
  const p=await ctx.newPage();p.errs=[];p.on('pageerror',x=>p.errs.push(x.message));p.ctx=ctx;await p.goto('http://localhost:8766/');await sleep(1500);return p;}
const p=await open(u=>u.includes('Reference')?16:17);   // countryside: base tiles to 17, labels to 16
const all=await p.evaluate(()=>Object.keys(STYLES));ok('checking every style',all.length===7,all);
for(const k of all){
  await p.evaluate(([k])=>{setStyle(k);closeSheet();map.setView([2.98,102.08],Math.min(19,STYLES[k].max))},[k]);await sleep(2500);
  const s=await p.evaluate(()=>({style:curStyle,nat:tileLayer.options.maxNativeZoom,z:map.getZoom(),shown:document.querySelectorAll('.leaflet-tile-loaded').length,
    ov:overlayLayer?overlayLayer.getLayers().map(l=>l.options.maxNativeZoom):null}));
  ok(`${k}: zoomed in past the last close-up → zoom 17 enlarged, same style`,s.style===k&&s.nat===17&&s.shown>0&&(!s.ov||s.ov.every(n=>n===16)),s);}
ok('never asks Esri in a way that returns its grey picture',p.ctx.grey===0,p.ctx.grey);
await p.evaluate(()=>{setStyle('gsat');closeSheet();map.setView([2.98,102.08],21)});await sleep(2500);
ok('Google satellite zooms in to 21',await p.evaluate(()=>map.getZoom()===21&&curStyle==='gsat'));
await p.evaluate(()=>{setStyle('std');closeSheet()});await sleep(1500);
ok('switching from Google (21) to a style that stops at 19 zooms out to 19',await p.evaluate(()=>map.getZoom()===19));
const f=await open(()=>14);   // remote area: nothing closer than zoom 14
for(const k of ['sat','hybrid','street','topo','std','gsat']){
  await f.evaluate(([k])=>{setStyle(k);closeSheet();map.setView([4.5,102.5],19)},[k]);await sleep(2500);
  const s=await f.evaluate(()=>({style:curStyle,nat:tileLayer&&tileLayer.options.maxNativeZoom}));
  ok(`${k}: 5 zoom levels without close-ups → still ${k}, zoom 14 enlarged`,s.style===k&&s.nat===14,s);}
const errs=[...p.errs,...f.errs];
// a provider that is really down still switches to the backup style
const d=await open(u=>u.includes('openstreetmap')?-1:30);
await d.evaluate(()=>{localStorage.setItem('mapnote.style','std')});await d.reload();await sleep(3000);
ok('provider down (even zoomed in): switches to the backup style',await d.evaluate(()=>curStyle==='street'),await d.evaluate(()=>curStyle));
await d.evaluate(()=>{setStyle('std');closeSheet();map.setView([3.1,101.6],17)});await sleep(4000);
ok('…also when it goes down while zoomed in',await d.evaluate(()=>curStyle==='street'),await d.evaluate(()=>curStyle));
ok('no JS errors',[...errs,...d.errs].length===0,[...errs,...d.errs]);console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();})();
