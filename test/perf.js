// Speed: saved map tiles show at once on the next start (service worker), tile servers without CORS still work,
// and a map with many places only redraws pins that changed. Serve the repo on :8766, then: node test/perf.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');
(async()=>{const b=await chromium.launch();
// 1) tiles saved by the service worker
{const ctx=await b.newContext({viewport:{width:390,height:844}});let n=0;
 await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null;'}));
 await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
 await ctx.route(/tile\.openstreetmap\.org/,async r=>{n++;await sleep(100);r.fulfill({contentType:'image/png',headers:{'access-control-allow-origin':'*'},body:PNG});});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8766/');await p.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:10000}).catch(()=>{});
 await p.reload();await sleep(2500);
 const n1=n,saved=await p.evaluate(async()=>(await (await caches.open('tiles')).keys()).length);
 ok('tiles are saved on the phone',saved>4,{saved,n1});
 await ctx.unroute(/tile\.openstreetmap\.org/);await ctx.route(/tile\.openstreetmap\.org/,r=>{n++;r.abort();});   // no network for tiles now
 await p.reload();await sleep(1500);
 ok('next start: saved tiles show even with no network',await p.evaluate(()=>document.querySelectorAll('.leaflet-tile-loaded').length)>=8&&await p.evaluate(()=>curStyle==='std'),{n});
 ok('tile layer uses CORS',await p.evaluate(()=>tileLayer.options.crossOrigin==='anonymous'));
 ok('no page errors',!errs.length,errs);await ctx.close();}
// 2) a tile server that doesn't allow CORS: falls back to plain images, same style
{const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null;'}));
 await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
 // (Playwright adds CORS headers by itself, so refuse requests made in CORS mode instead)
 await ctx.route(/tile\.openstreetmap\.org/,r=>r.request().headers().origin?r.abort('accessdenied'):r.fulfill({contentType:'image/png',body:PNG}));
 const p=await ctx.newPage();await p.goto('http://localhost:8766/');await sleep(2500);
 ok('no CORS: still the same map style, tiles shown',await p.evaluate(()=>curStyle==='std'&&!tileLayer.options.crossOrigin&&document.querySelectorAll('.leaflet-tile-loaded').length>4),await p.evaluate(()=>[curStyle,tileLayer.options.crossOrigin]));
 await ctx.close();}
// 3) many places: only changed pins are redrawn
{const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null;'}));
 await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({contentType:'image/png',body:PNG}));
 const p=await ctx.newPage();await p.goto('http://localhost:8766/');await sleep(1200);
 const r=await p.evaluate(()=>{const L=[];for(let i=0;i<1000;i++)L.push(normP({id:'p'+i,name:'Place '+i,lat:3+((i*37)%400)/50000,lng:101.5+((i*91)%400)/50000,tags:['food']}));map.setView([3.004,101.504],16,{animate:false});putPlaces(L);
   const el=document.querySelector('.leaflet-marker-pane').children.length;
   const icons=new Set([...document.querySelectorAll('.leaflet-marker-icon')]);
   const a=performance.now();render();render();render();const t=(performance.now()-a)/3;
   showPlace('p5',false);const same=[...document.querySelectorAll('.leaflet-marker-icon')].filter(x=>icons.has(x)).length;
   const sel=document.querySelectorAll('.mk.sel').length;
   patchPlace('p9',{name:'Renamed'});const named=[...document.querySelectorAll('.mk em')].some(e=>e.textContent==='Renamed');
   F.status='been';render();const been=document.querySelectorAll('.leaflet-marker-icon').length;F.status='all';render();
   return {el,t:Math.round(t),same,sel,named,been,back:document.querySelectorAll('.leaflet-marker-icon').length};});
 ok('1000 pins shown',r.el>=1000,r);
 ok('redrawing an unchanged map is quick',r.t<15,r.t);
 ok('opening a place redraws only its pin (others kept)',r.same>=998&&r.sel===1,r);
 ok('a renamed place updates its pin',r.named);
 ok('filters still hide / show pins',r.been===0&&r.back>=1000,r);
 // zoomed in, only pins on or near the screen are on the map (smooth zoom/pan with many places); moving brings the rest
 const z=await p.evaluate(()=>new Promise(res=>{closeSheet();selId=null;const L=[];for(let i=0;i<1000;i++)L.push(normP({id:'p'+i,name:'Place '+i,lat:3+((i*37)%400)/1000,lng:101.5+((i*91)%400)/1000,tags:['food']}));putPlaces(L);render();map.setView([3.2,101.7],16,{animate:false});
   setTimeout(()=>{const near=document.querySelectorAll('.leaflet-marker-icon').length;
     const inView=live(M()).filter(q=>map.getBounds().contains([q.lat,q.lng])).length,shown=new Set([...document.querySelectorAll('.mk em')].map(e=>e.textContent));
     const allInView=live(M()).filter(q=>map.getBounds().contains([q.lat,q.lng])).every(q=>shown.has(q.name));
     map.setView([3.05,101.55],16,{animate:false});
     setTimeout(()=>{const moved=live(M()).filter(q=>map.getBounds().contains([q.lat,q.lng])).every(q=>shown.has(q.name)||[...document.querySelectorAll('.mk em')].some(e=>e.textContent===q.name));
       showPlace('p400',false);const far=[...document.querySelectorAll('.mk.sel em')].map(e=>e.textContent);
       res({near,inView,allInView,moved,far});},300);},300);}));
 ok('zoomed in: far fewer pins on the map, but every one on screen is there',z.near<200&&z.inView>0&&z.allInView,z);
 ok('moving the map brings the pins there',z.moved,z);
 ok('an opened place always has its pin',z.far.length===1,z);
 await ctx.close();}
await b.close();console.log(fails?`${fails} FAILED`:'ALL PASSED');process.exit(fails?1:0);})();
