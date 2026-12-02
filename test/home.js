// Home address search + add at my location. Serve repo on :8766, then: node test/home.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-TW',serviceWorkers:'block',geolocation:{latitude:3.0738,longitude:101.5183},permissions:['geolocation']});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
await ctx.route(/photon\.komoot\.io\/api/,r=>r.fulfill({contentType:'application/json',body:JSON.stringify({features:[
 {geometry:{coordinates:[101.4630,3.1083]},properties:{name:'Setia Alam',city:'Shah Alam',postcode:'40170'}},
 {geometry:{coordinates:[101.5000,3.0700]},properties:{street:'Jalan Setia Prima',housenumber:'12',city:'Shah Alam'}}]})}));
const p=await ctx.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));await p.goto('http://localhost:8766/');await sleep(3000);
// home sheet
await p.evaluate(()=>showHome());await sleep(300);
const btns=await p.$$eval('#sheet .btn',xs=>xs.map(x=>x.textContent.trim()));
ok('home sheet: search box + "use my location", no "map center"',!!(await p.$('#hq'))&&btns.includes('使用目前定位')&&!btns.some(x=>x.includes('地圖中心')),btns);
await p.fill('#hq','Jalan Setia Prima 12');await sleep(800);
const res=await p.$$eval('#hres .item b',xs=>xs.map(x=>x.textContent));ok('address search shows results',res.length===2,res);
await p.screenshot({path:'/tmp/claude-0/test/h1.png'});
await p.click('#hres .item:nth-child(2)');await sleep(400);
const h=await p.evaluate(()=>DB.home);ok('picking a result sets home there (with address)',h.lat===3.07&&h.lng===101.5&&/Jalan Setia Prima/.test(h.label),h);
ok('home saved after reload',await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('mapnote.v2'));return d.home.lat===3.07}));
await p.evaluate(()=>showHome());await sleep(300);ok('home sheet shows current home address',(await p.$eval('#sheet',x=>x.textContent)).includes('Jalan Setia Prima'));
await p.screenshot({path:'/tmp/claude-0/test/h2.png'});
// paste Google Maps link
await p.fill('#hq','https://www.google.com/maps/place/X/@3.1500,101.6000,17z');await sleep(500);await p.click('#hres .item');await sleep(300);
ok('pasting a Google Maps link sets home to its location',(await p.evaluate(()=>DB.home.lat))===3.15);
// GPS
await p.evaluate(()=>{showHome();});await sleep(200);await p.click('text=使用目前定位');await sleep(800);
ok('"use my location" sets home to GPS',(await p.evaluate(()=>DB.home.lat))===3.0738);
// add place at my location
await p.evaluate(()=>{closeSheet();map.setView([5,100],12);showAdd()});await sleep(300);
const addBtns=await p.$$eval('#sheet .btn',xs=>xs.map(x=>x.textContent.trim()));
ok('add sheet: "在我目前的位置新增", no map-center button',addBtns.includes('在我目前的位置新增')&&!addBtns.some(x=>x.includes('地圖中心')),addBtns);
ok('search placeholder fits',await p.$eval('#q',x=>{x.value='';return x.scrollWidth<=x.clientWidth}),await p.$eval('#q',x=>x.placeholder));
await p.click('text=在我目前的位置新增');await sleep(800);
ok('opens the add form at my GPS location',await p.evaluate(()=>FORM&&Math.abs(FORM.lat-3.0738)<1e-6&&Math.abs(FORM.lng-101.5183)<1e-6));
await p.screenshot({path:'/tmp/claude-0/test/h3.png'});
ok('no JS errors',e.length===0,e);console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();})();
