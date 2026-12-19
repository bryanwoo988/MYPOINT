// The blue locate button always answers: it turns while looking; blocked location says so at once with the steps
// for that device (Mac Safari, iPhone, others); a slow computer still gets there. Serve repo on :8766: node test/locate.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const MAC='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';
(async()=>{const b=await chromium.launch();
async function open(opts,init){const ctx=await b.newContext({viewport:{width:1280,height:800},locale:'zh-TW',serviceWorkers:'block',...opts});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
  await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
  if(init)await ctx.addInitScript(init);
  const p=await ctx.newPage();p.errs=[];p.on('pageerror',x=>p.errs.push(x.message));await p.goto('http://localhost:8766/');await sleep(2500);
  await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang('zh-TW');closeSheet();});await sleep(300);return p;}
const toastTxt=p=>p.evaluate(()=>$('#toast').classList.contains('on')?$('#toast').textContent:'');
// 1) Mac Safari, location blocked → at once, Safari steps
const fakeDenied=()=>{const deny=(ok,err)=>setTimeout(()=>err&&err({code:1,message:'denied'}),50);
  Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:deny,watchPosition:(a,e)=>{deny(a,e);return 1;},clearWatch(){}}});
  Object.defineProperty(navigator,'permissions',{value:{query:()=>Promise.resolve({state:'denied'})}});};
let p=await open({userAgent:MAC},fakeDenied);
await p.click('#locbtn');await sleep(600);
let tt=await toastTxt(p);
ok('Mac Safari, location off: says so at once, with the Safari steps',/定位被關掉了/.test(tt)&&/Safari「設定 → 網站 → 位置」/.test(tt),tt);
ok('… the message stays long enough to read',await p.evaluate(()=>new Promise(r=>setTimeout(()=>r($('#toast').classList.contains('on')),4500))));
await p.context().close();
// 2) Chrome on a PC, blocked (permissions API not answering 'denied', the request itself fails)
p=await open({},()=>{Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:(a,e)=>setTimeout(()=>e({code:1}),300),watchPosition:(a,e)=>{setTimeout(()=>e({code:1}),300);return 1;},clearWatch(){}}});
  Object.defineProperty(navigator,'permissions',{value:{query:()=>Promise.resolve({state:'prompt'})}});});
await p.click('#locbtn');await sleep(100);
ok('the button turns while looking',await p.evaluate(()=>$('#locbtn').classList.contains('busy')));
await sleep(800);tt=await toastTxt(p);
ok('Chrome, refused: address-bar steps, button stops turning',/網址列左邊/.test(tt)&&!await p.evaluate(()=>$('#locbtn').classList.contains('busy')),tt);
await p.context().close();
// 2b) Mac Safari: not blocked, but the Mac can't find a location (Location Services off for Safari / no Wi-Fi)
p=await open({userAgent:MAC},()=>{const un=(a,e)=>setTimeout(()=>e({code:2}),400);
  Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:un,watchPosition:(a,e)=>{un(a,e);return 1;},clearWatch(){}}});
  Object.defineProperty(navigator,'permissions',{value:{query:()=>Promise.resolve({state:'granted'})}});});
await p.click('#locbtn');await sleep(20800);tt=await toastTxt(p);
ok('Mac Safari, location not found: what to check on a Mac (Location Services + Safari, Wi-Fi)',/定位服務/.test(tt)&&/Safari/.test(tt)&&/Wi-Fi/.test(tt),tt);
await p.context().close();
// 2c) Chrome on a Mac, not found: names Chrome (not Safari)
p=await open({userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'},()=>{const un=(a,e)=>setTimeout(()=>e({code:2,message:'Position update is unavailable'}),400);
  Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:un,watchPosition:(a,e)=>{un(a,e);return 1;},clearWatch(){}}});
  Object.defineProperty(navigator,'permissions',{value:{query:()=>Promise.resolve({state:'granted'})}});});
await p.click('#locbtn');await sleep(20800);tt=await toastTxt(p);
ok('Chrome on a Mac: the steps name Google Chrome, and show what the browser said',/Google Chrome/.test(tt)&&!/Safari/.test(tt)&&/2 Position update is unavailable/.test(tt),tt);
await p.context().close();
// 3) location allowed: goes there
p=await open({permissions:['geolocation'],geolocation:{latitude:24.9536,longitude:121.2252,accuracy:40}});
await p.click('#locbtn');await sleep(2500);
let c=await p.evaluate(()=>map.getCenter());
ok('allowed: the map goes to where you are (Zhongli)',Math.abs(c.lat-24.9536)<0.002&&Math.abs(c.lng-121.2252)<0.002,c);
ok('… and the button stops turning',!await p.evaluate(()=>$('#locbtn').classList.contains('busy')));
await p.context().close();
// 3b) a Mac: asked the ordinary way (no "high accuracy", a recent answer is fine); if that times out, the easy retry gets it
p=await open({userAgent:MAC},()=>{window.ASKED=[];
  const g=(a,e,o)=>{ASKED.push(o);if(o.maximumAge===Infinity)setTimeout(()=>a({coords:{latitude:24.9536,longitude:121.2252,accuracy:80}}),300);else setTimeout(()=>e({code:3,message:'Timeout expired'}),1500);};
  Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:g,watchPosition:(a,e,o)=>{ASKED.push(o);return 1;},clearWatch(){}}});});
await p.evaluate(()=>map.setView([3.1,101.6],13,{animate:false}));
await p.click('#locbtn');await sleep(3500);
c=await p.evaluate(()=>map.getCenter());const asked=await p.evaluate(()=>ASKED);
ok('Mac: never asks for "high accuracy" (that is what timed out)',asked.length>=2&&asked.every(o=>o.enableHighAccuracy===false),asked);
ok('Mac: first try timed out -> the easy retry finds you, map goes there',Math.abs(c.lat-24.9536)<0.002,c);
ok('… button stops turning, no error message',!await p.evaluate(()=>$('#locbtn').classList.contains('busy'))&&!/定位|location/i.test(await toastTxt(p)),await toastTxt(p));
await p.context().close();
// 4) a slow computer (answer after 22 s): no "stuck" button; when it comes, the map still goes there
p=await open({},()=>{let w=[];const fire=()=>w.forEach(f=>f({coords:{latitude:24.9536,longitude:121.2252,accuracy:60}}));setTimeout(fire,24000);
  Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:a=>{w.push(a);},watchPosition:a=>{w.push(a);return 1;},clearWatch(){}}});
  Object.defineProperty(navigator,'permissions',{value:{query:()=>Promise.resolve({state:'granted'})}});});
await p.evaluate(()=>map.setView([3.1,101.6],13,{animate:false}));
await p.click('#locbtn');await sleep(21000);
tt=await toastTxt(p);
ok('slow computer: after waiting, tells you (no endless spinning)',/定位/.test(tt)&&!await p.evaluate(()=>$('#locbtn').classList.contains('busy')),tt);
await sleep(4000);c=await p.evaluate(()=>map.getCenter());
ok('… and when the location arrives a bit later, the map still goes there',Math.abs(c.lat-24.9536)<0.002,c);
ok('no page errors',!p.errs.length,p.errs);
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
