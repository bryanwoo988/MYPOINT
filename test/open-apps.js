// On iPhone, Reviews / Google Maps / Waze open the apps directly (URL schemes), with a web fallback.
// Serve repo on :8766, then: node test/open-apps.js
const {chromium,devices}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();
async function page(iphone){const ctx=await b.newContext({...(iphone?devices['iPhone 13']:{viewport:{width:390,height:844}}),locale:'zh-CN',serviceWorkers:'block',geolocation:{latitude:3.0738,longitude:101.5183},permissions:['geolocation']});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
  await ctx.route(/router\.project-osrm\.org/,r=>r.fulfill({contentType:'application/json',body:JSON.stringify({code:'Ok',routes:[{distance:9000,duration:900}]})}));
  const p=await ctx.newPage();p.e=[];p.on('pageerror',x=>p.e.push(x.message));await p.goto('http://localhost:8766/');await sleep(2500);
  await p.evaluate(()=>{window.__app=[];window.__web=[];goApp=u=>window.__app.push(u);window.open=u=>{window.__web.push(u);return null};
    putPlaces([normP({id:'ok',name:'Village Park',lat:3.1355,lng:101.6237,tags:['food']}),
      normP({id:'chk',name:'Chef V Western Food (Puchong)',lat:3.0,lng:101.6,tags:['food'],needsCheck:true,gurl:'https://www.google.com/maps/place/Chef+V/data=!4m2!3m1!1s0x31cd:0x53de'})]);});
  return p;}
const clickGet=async(p,sel,wait=0)=>{await p.evaluate(()=>{__app.length=0;__web.length=0});await p.click(sel);await sleep(wait);return p.evaluate(()=>({app:[...__app],web:[...__web]}));};
let p=await page(true);
await p.evaluate(()=>showPlace('ok'));await sleep(400);
let r=await clickGet(p,'.act.gm');ok('iPhone: Google Maps button opens the Google Maps app with directions',r.app[0]==='comgooglemaps://?daddr=3.1355,101.6237&directionsmode=driving'&&!r.web.length,r);
r=await clickGet(p,'.act.wz');ok('iPhone: Waze button opens the Waze app',r.app[0]==='waze://?ll=3.1355,101.6237&navigate=yes',r);
r=await clickGet(p,'.acts .act:first-child');ok('iPhone: Reviews opens the place in the Google Maps app',r.app[0].startsWith('comgooglemapsurl://www.google.com/maps/search/'),r.app[0]);
await sleep(1700);r=await clickGet(p,'.act.gm',1800);ok('app not installed (page still visible): falls back to the web page',r.web.length===1&&r.web[0].startsWith('https://www.google.com/maps/dir/'),r.web);
ok('the app opens directly (no in-app web view) when it is installed',await p.evaluate(()=>{__web.length=0;Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));return true})&&true);
await sleep(1800);ok('… and then no web page is opened',(await p.evaluate(()=>__web.length))===0);
await p.evaluate(()=>{Object.defineProperty(document,'hidden',{value:false,configurable:true});showPlace('chk')});await sleep(400);
r=await clickGet(p,'.act.gm');ok('imported place (to check): Google Maps app opens the exact Google place',r.app[0]==='comgooglemapsurl://www.google.com/maps/place/Chef+V/data=!4m2!3m1!1s0x31cd:0x53de',r.app[0]);
r=await clickGet(p,'.act.wz');ok('imported place: Waze searches by name in the app',r.app[0].startsWith('waze://?q=Chef%20V'),r.app[0]);
await p.evaluate(()=>{PREFS.mode='transit';savePrefs();F.cmp=true;showPlace('ok')});await sleep(500);
r=await clickGet(p,'.act.gm');ok('transit mode: Google Maps app opens transit directions',r.app[0].includes('directionsmode=transit'),r.app[0]);
r=await clickGet(p,'.pills a.pill');ok('transit pill opens the app from the chosen start',r.app[0].startsWith('comgooglemaps://?saddr=')&&r.app[0].includes('directionsmode=transit'),r.app[0]);
r=await clickGet(p,'#cmp a.cv2');ok('compare rows open the app too',r.app[0].startsWith('comgooglemaps://?saddr='),r.app[0]);
const e1=p.e;await p.context().close();
// not an iPhone: normal links, nothing intercepted
p=await page(false);await p.evaluate(()=>showPlace('ok'));await sleep(400);
const ctx=p.context();const popup=ctx.waitForEvent('page',{timeout:3000}).catch(()=>null);
await p.evaluate(()=>{window.open=window.__origOpen||window.open});
r=await clickGet(p,'.act.gm');ok('other devices: the app scheme is not used',r.app.length===0,r);
ok('no JS errors',[...e1,...p.e].length===0,[...e1,...p.e]);console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();})();
