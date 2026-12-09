// Not a pass/fail test: prints timings. Serve repo on :8766, then: N=800 node test/profile.js
// Profiling: phone-like CPU (4x slower), N places. Times the common actions.
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const N=+process.env.N||800;
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN',serviceWorkers:'block'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
const p=await ctx.newPage();const cdp=await ctx.newCDPSession(p);
await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
// seed N places into storage, then measure a cold start
await p.goto('http://localhost:8766/');await sleep(2500);
await p.evaluate(N=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();const tags=['food','cafe','drink','sight','shop'];
  const L=[];for(let i=0;i<N;i++)L.push(normP({id:'p'+i,name:'Place '+i+' '+['Ramen','Cafe','Nasi Lemak','Dim Sum','Bak Kut Teh'][i%5],lat:2.9+Math.random()*0.5,lng:101.4+Math.random()*0.5,tags:[tags[i%5]],addr:'No '+i+', Jalan SS '+(i%30)+', Petaling Jaya',note:i%3?'':'good',status:i%4?'want':'been',rating:i%5}));
  putPlaces(L);map.setView([3.12,101.62],12);},N);await sleep(1500);
await p.evaluate(()=>{const w=$('#welcome');w.hidden=true;});
const t0=Date.now();await p.reload({waitUntil:'load'});const load=Date.now()-t0;
await p.waitForFunction(()=>document.querySelectorAll('.leaflet-marker-icon').length>0,null,{timeout:30000}).catch(()=>{});const firstPins=Date.now()-t0;
await sleep(2000);
const nav=await p.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0];return {dcl:Math.round(n.domContentLoadedEventEnd),load:Math.round(n.loadEventEnd)};});
const res={N,reloadMs:load,firstPinsMs:firstPins,nav};
await p.evaluate(()=>{window.LT=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>LT.push([Math.round(e.duration),window.__act||'']))).observe({type:'longtask',buffered:false});const w=$('#welcome');if(w&&!w.hidden)hideWelcome();});
const time=async(name,fn,wait=600)=>{await p.evaluate(n=>window.__act=n,name);const t=await p.evaluate(fn);await sleep(wait);res[name]=t;};
res.pins=await p.evaluate(()=>document.querySelectorAll('.leaflet-marker-icon').length);
await time('render()',()=>{const t=performance.now();render();return Math.round(performance.now()-t);});
await time('showList()',()=>{const t=performance.now();showList();return Math.round(performance.now()-t);});
await time('list filter typing (5 keys)',async()=>{const el=$('#lf');let tot=0;for(const s of ['r','ra','ram','rame','ramen']){const t=performance.now();el.value=s;el.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));tot+=performance.now()-t;}return Math.round(tot/5);});
await time('closeSheet',()=>{const t=performance.now();closeSheet();return Math.round(performance.now()-t);});
await time('search sheet + typing (5 keys)',async()=>{showAdd();const el=$('#q');let tot=0;for(const s of ['n','na','nas','nasi','nasi ']){const t=performance.now();el.value=s;el.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));tot+=performance.now()-t;}return Math.round(tot/5);},1200);
await p.evaluate(()=>closeSheet());await sleep(400);
await time('toggle tag filter',()=>{const t=performance.now();toggleTag('food');const d=performance.now()-t;toggleTag('food');return Math.round(d);});
await time('open place',()=>{const t=performance.now();showPlace('p7');return Math.round(performance.now()-t);});
await time('edit form',()=>{const t=performance.now();editPlace('p7');return Math.round(performance.now()-t);});
await p.evaluate(()=>closeSheet());await sleep(300);
await time('nearby view',()=>{const t=performance.now();showNearby({name:'X',lat:3.12,lng:101.62});return Math.round(performance.now()-t);});
await p.evaluate(()=>closeSheet());await sleep(300);
await time('patch one place (edit save)',()=>{const t=performance.now();patchPlace('p9',{note:'x'});return Math.round(performance.now()-t);});
// pan / zoom: frames
await time('zoom out+in (frame stats)',()=>new Promise(res=>{const f=[];let last=performance.now(),run=true;const tick=n=>{f.push(n-last);last=n;if(run)requestAnimationFrame(tick);};requestAnimationFrame(tick);
  map.setZoom(10);setTimeout(()=>map.setZoom(13),900);setTimeout(()=>{run=false;f.sort((a,b)=>a-b);res({frames:f.length,p50:Math.round(f[f.length>>1]),p95:Math.round(f[Math.floor(f.length*.95)]),max:Math.round(f.at(-1))});},2000);}),300);
await time('pan (frame stats)',()=>new Promise(res=>{const f=[];let last=performance.now(),run=true;const tick=n=>{f.push(n-last);last=n;if(run)requestAnimationFrame(tick);};requestAnimationFrame(tick);
  let i=0;const iv=setInterval(()=>{map.panBy([40,10],{animate:false});if(++i>30){clearInterval(iv);run=false;f.sort((a,b)=>a-b);res({frames:f.length,p50:Math.round(f[f.length>>1]),p95:Math.round(f[Math.floor(f.length*.95)]),max:Math.round(f.at(-1))});}},33);}),300);
res.longtasks=await p.evaluate(()=>LT.filter(x=>x[0]>80));
res.heapMB=await p.evaluate(()=>performance.memory?Math.round(performance.memory.usedJSHeapSize/1e6):null);
res.dom=await p.evaluate(()=>document.getElementsByTagName('*').length);
res.storageKB=await p.evaluate(()=>Math.round(Object.keys(localStorage).reduce((s,k)=>s+(localStorage.getItem(k)||'').length,0)/1024));
console.log(JSON.stringify(res,null,1));await b.close();})();
