// Satellite close-ups missing in the countryside: show the closest zoom that has photos (enlarged), never grey
// tiles, and never switch to another map style. Serve the repo on :8766, then: node test/sat-zoom.js
const {chromium}=require('playwright');let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},locale:'zh-CN',serviceWorkers:'block'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
const asked=[];
await ctx.route(/arcgisonline\.com|tile\.openstreetmap\.org/,r=>{const u=r.request().url();const m=u.match(/World_Imagery\/MapServer\/tile\/(\d+)\//);
  if(m){asked.push(+m[1]);if(!u.includes('blankTile=false'))return r.fulfill({contentType:'image/png',body:PNG});   // would be the grey picture
    if(+m[1]>=18)return r.fulfill({status:404,body:''});}
  r.fulfill({contentType:'image/png',body:PNG});});
const p=await ctx.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));await p.goto('http://localhost:8766/');await p.waitForTimeout(1500);
await p.evaluate(()=>{setStyle('sat');closeSheet();map.setView([2.98,102.08],19)});await p.waitForTimeout(2500);
const s=await p.evaluate(()=>({style:curStyle,nat:tileLayer.options.maxNativeZoom,z:map.getZoom(),
  shown:[...document.querySelectorAll('.leaflet-tile-loaded')].length}));
ok('asks Esri for a real "missing" instead of its grey picture',asked.length>0);
ok('missing close-up: uses zoom 17 photos enlarged, stays on satellite',s.style==='sat'&&s.nat===17&&s.z===19&&s.shown>0,s);
await p.evaluate(()=>{setStyle('hybrid');closeSheet()});await p.waitForTimeout(2500);
ok('satellite + labels too',await p.evaluate(()=>curStyle==='hybrid'&&tileLayer.options.maxNativeZoom===17));
ok('no JS errors',e.length===0,e);console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();})();
