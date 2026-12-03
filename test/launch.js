// Open on your current location / last view. Serve repo on :8766, then: node test/launch.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();
const mk=async(opts)=>{const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block',...opts});await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));return ctx;};
// 1) location allowed → opens centered on me
let ctx=await mk({geolocation:{latitude:3.0738,longitude:101.5183},permissions:['geolocation']});let p=await ctx.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));
await p.goto('http://localhost:8766/');await sleep(2500);
let c=await p.evaluate(()=>{const c=map.getCenter();return {lat:+c.lat.toFixed(4),lng:+c.lng.toFixed(4),z:map.getZoom(),dot:!!meMarker}});
ok('opens centered on my location with the blue dot',c.lat===3.0738&&c.lng===101.5183&&c.dot,c);
ok('blue dot is in the middle of the screen',await p.evaluate(()=>{const r=document.querySelector('.me').getBoundingClientRect();return Math.abs(r.x+r.width/2-innerWidth/2)<3&&Math.abs(r.y+r.height/2-innerHeight/2)<3}));
// 2) after a kill & reopen with location off → stays where I last looked, not Taiwan
await p.evaluate(()=>map.setView([1.4927,103.7414],13));await sleep(500);await ctx.close();
ctx=await mk({});p=await ctx.newPage();p.on('pageerror',x=>e.push(x.message));
await p.goto('http://localhost:8766/');await p.evaluate(()=>localStorage.setItem('mapnote.view',JSON.stringify({lat:1.4927,lng:103.7414,z:13})));await p.reload();await sleep(2000);
c=await p.evaluate(()=>{const c=map.getCenter();return {lat:+c.lat.toFixed(4),lng:+c.lng.toFixed(4),z:map.getZoom()}});
ok('location off: reopens where I last looked',c.lat===1.4927&&c.lng===103.7414&&c.z===13,c);
await ctx.close();
// 3) very first run, no location → Kuala Lumpur, not Taipei
ctx=await mk({});p=await ctx.newPage();await p.goto('http://localhost:8766/');await sleep(1500);
c=await p.evaluate(()=>{const c=map.getCenter();return {lat:+c.lat.toFixed(2),lng:+c.lng.toFixed(2)}});
ok('first run without location: Kuala Lumpur',c.lat===3.14&&c.lng===101.69,c);await ctx.close();
// 4) if I start dragging before GPS answers, it doesn't yank the map
ctx=await mk({geolocation:{latitude:3.0738,longitude:101.5183},permissions:['geolocation']});p=await ctx.newPage();
await p.addInitScript(()=>{const g=navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);navigator.geolocation.getCurrentPosition=(ok,no,o)=>setTimeout(()=>g(ok,no,o),5000);const w=navigator.geolocation.watchPosition.bind(navigator.geolocation);navigator.geolocation.watchPosition=(ok,no,o)=>{setTimeout(()=>w(ok,no,o),5000);return 1;};});
await p.goto('http://localhost:8766/');await p.waitForFunction(()=>!document.getElementById('splash'),null,{timeout:8000});
await p.mouse.move(200,500);await p.mouse.down();await p.mouse.move(100,400,{steps:5});await p.mouse.up();
const before=await p.evaluate(()=>map.getCenter());await sleep(4500);
const after=await p.evaluate(()=>[map.getCenter(),!!meMarker]);
ok('dragging first: GPS shows the dot but does not pull the map to it',Math.abs(after[0].lat-3.0738)>0.02&&after[1]);
ok('no JS errors',e.length===0,e);console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();})();
