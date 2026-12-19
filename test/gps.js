// Your location: follows GPS as it sharpens, accuracy circle, never reuses a stale position, warns when rough.
// Serve the repo on :8766, then: node test/gps.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN',serviceWorkers:'block',permissions:['geolocation'],
  geolocation:{latitude:3.1000,longitude:101.6000,accuracy:800}});   // first answer: a rough Wi-Fi guess
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
await ctx.route(/arcgisonline\.com|tile\.openstreetmap\.org/,r=>r.fulfill({contentType:'image/png',body:PNG}));
await ctx.route(/photon|osrm/,r=>r.abort());
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8766/');await sleep(2000);
const me=()=>p.evaluate(()=>({dot:meMarker&&meMarker.getLatLng(),circle:accCircle?Math.round(accCircle.getRadius()):0,center:map.getCenter()}));
let s=await me();
ok('launch: rough first position shown with an accuracy circle, map centered there',s.dot&&Math.abs(s.dot.lat-3.1)<1e-6&&s.circle===800&&Math.abs(s.center.lat-3.1)<1e-4,s);
await ctx.setGeolocation({latitude:3.1050,longitude:101.6050,accuracy:8});await sleep(1500);   // GPS settles
s=await me();
ok('GPS sharpens: dot moves, circle goes away, map follows (you haven\'t moved the map)',Math.abs(s.dot.lat-3.105)<1e-6&&s.circle===0&&Math.abs(s.center.lat-3.105)<1e-4,s);
await ctx.setGeolocation({latitude:3.2000,longitude:101.7000,accuracy:1500});await sleep(1200);   // cell-tower jump
s=await me();
ok('a much rougher jump right after a good fix is ignored',Math.abs(s.dot.lat-3.105)<1e-6,s);
// you walk: map was moved by hand → dot follows but the map stays where you put it
await p.mouse.move(200,400);await p.mouse.down();await p.mouse.move(120,300,{steps:8});await p.mouse.up();await sleep(300);
const c0=await p.evaluate(()=>map.getCenter());
await ctx.setGeolocation({latitude:3.1060,longitude:101.6060,accuracy:6});await sleep(1500);
s=await me();
ok('walking: the dot keeps following',Math.abs(s.dot.lat-3.106)<1e-6,s);
ok('…but the map stays where you moved it',Math.abs(s.center.lat-c0.lat)<1e-6);
// "add at my location" never uses an old position
await p.evaluate(()=>{GPS.at=Date.now()-120000});
await ctx.setGeolocation({latitude:3.1070,longitude:101.6070,accuracy:5});
await p.evaluate(()=>addAtMe());await sleep(2500);
const f=await p.evaluate(()=>FORM&&{lat:FORM.lat,lng:FORM.lng});
ok('"add at my location" waits for a fresh position (not the 2-minute-old one)',f&&Math.abs(f.lat-3.107)<1e-6,f);
await p.evaluate(()=>closeSheet());
// locate button with very rough location → explains how to turn on Precise Location
await ctx.setGeolocation({latitude:3.3,longitude:101.9,accuracy:3000});await sleep(300);
await p.evaluate(()=>{GPS=null});await p.evaluate(()=>locate());await sleep(300);
const tt=await p.$eval('#toast',x=>x.textContent);
ok('very rough location: says so and how to turn on Precise Location',tt.includes('精确位置')&&tt.includes('3 km'),[tt,await p.evaluate(()=>JSON.stringify(GPS))]);
ok('no JS errors',errs.length===0,errs);console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();})();
