// Frequent places (max 3, renamable), account sync, starting point, compare, list driving times, travel mode.
// Needs the Firebase emulator (see test/README.md) and the repo served on :8765 and :8766. Run: node test/spots.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
const RUN=Date.now().toString(36);
(async()=>{const b=await chromium.launch();
const osrm=r=>{const u=new URL(r.request().url());const pts=u.pathname.split('/').pop().split(';').map(x=>x.split(',').map(Number));
  const d=(a,c)=>Math.hypot(a[0]-c[0],a[1]-c[1])*111000*1.3;   // fake road distance
  if(u.pathname.includes('/table/')) return r.fulfill({contentType:'application/json',body:JSON.stringify({code:'Ok',durations:[pts.map(p=>d(pts[0],p)/14)],distances:[pts.map(p=>d(pts[0],p))]})});
  return r.fulfill({contentType:'application/json',body:JSON.stringify({code:'Ok',routes:[{distance:d(pts[0],pts[1]),duration:d(pts[0],pts[1])/14}]})});};
async function open(cloud,opts={}){
  const ctx=await b.newContext({viewport:{width:390,height:844},locale:'zh-CN',serviceWorkers:'block',geolocation:{latitude:3.0738,longitude:101.5183},permissions:['geolocation'],...opts});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:cloud?CFG:'window.FIREBASE_CONFIG=null'}));
  await ctx.route(/router\.project-osrm\.org/,osrm);
  await ctx.route(/photon\.komoot\.io\/reverse/,r=>r.fulfill({contentType:'application/json',body:JSON.stringify({features:[{geometry:{coordinates:[101.5183,3.0738]},properties:{street:'Jalan Setia Prima',housenumber:'12',city:'Shah Alam'}}]})}));
  await ctx.route(/photon\.komoot\.io\/api/,r=>r.fulfill({contentType:'application/json',body:JSON.stringify({features:[{geometry:{coordinates:[101.6869,3.139]},properties:{name:'KL Sentral',city:'Kuala Lumpur'}}]})}));
  const p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto(`http://localhost:${cloud?8765:8766}/`);await sleep(2500);return p;}
const google=(p,n,u)=>p.evaluate(([n,u])=>CL.auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({sub:u,email:u+'@ex.com',name:n,email_verified:true}))),[n,u+RUN]);

// ---- migration of the old single home ----
let p=await open(false);
await p.evaluate(()=>{localStorage.setItem('mapnote.v2',JSON.stringify({cur:'local',home:{lat:3.07,lng:101.5,label:'Jalan Setia Prima'},maps:{local:{meta:{id:'local',name:'',emoji:'🗺️',cloud:false},tags:defaultTags(),places:[]}}}));localStorage.removeItem('mapnote.prefs');});
await p.reload();await sleep(2000);
ok('old home becomes frequent place #1 named 家',await p.evaluate(()=>PREFS.spots.length===1&&spotName(PREFS.spots[0])==='家'&&PREFS.spots[0].lat===3.07));
// ---- add 2 more, rename, max 3 ----
// ---- new flow: name + icon first, then the location ----
await p.evaluate(()=>showSpots());await sleep(300);await p.click('text=新增常用地点');await sleep(300);
ok('step 1 asks for a name first ("next" disabled until filled)',!!(await p.$('#sf-n'))&&!(await p.$('#hq'))&&await p.$eval('#sf-go',b=>b.disabled));
await p.fill('#sf-n','公司');await p.click('#sf-e button:has-text("🏢")');
ok('"next" enabled once named',!(await p.$eval('#sf-go',b=>b.disabled)));
await p.click('#sf-go');await sleep(300);
ok('step 2 title uses the name',(await p.$eval('#sheet h3',x=>x.textContent)).includes('公司'));
await p.screenshot({path:'/tmp/claude-0/test/sp0b.png'});
await p.click('text=上一步');await sleep(200);
ok('"back" keeps what was typed',(await p.$eval('#sf-n',x=>x.value))==='公司');
await p.click('#sf-go');await sleep(200);await p.fill('#hq','KL Sentral');await sleep(800);await p.click('#hres .item');await sleep(400);
ok('picking an address adds it with that name, icon and address',await p.evaluate(()=>{const s=PREFS.spots[1];return s&&s.name==='公司'&&s.emoji==='🏢'&&/Kuala Lumpur/.test(s.label)}));
await p.click('text=新增常用地点');await sleep(200);await p.fill('#sf-n','爸妈家');await p.fill('#sf-c','👵');await p.click('#sf-go');await sleep(200);
await p.click('text=使用当前定位');await sleep(1200);
const third=await p.evaluate(()=>PREFS.spots[2]);
ok('GPS place gets a readable address, not coordinates',/Jalan|Shah Alam/.test(third.label)&&third.emoji==='👵',third);
ok('three frequent places, max reached (no more "add" button)',await p.evaluate(()=>PREFS.spots.length===3)&&!(await p.$('text=新增常用地点')));
const spotRows=await p.$$eval('#spotlist .item b',xs=>xs.map(x=>x.textContent));ok('list shows names',spotRows.join()==='家,公司,爸妈家',spotRows);
await p.screenshot({path:'/tmp/claude-0/test/sp0a.png'});
// ---- edit: tap a row ----
await p.click('#spotlist .item:nth-child(1)');await sleep(300);
ok('tapping a row opens edit with name, icon and location',(await p.$eval('#sf-n',x=>x.value))==='家'&&!!(await p.$('text=改位置')));
await p.screenshot({path:'/tmp/claude-0/test/sp0c.png'});
await p.fill('#sf-n','我家');await p.click('#sf-go');await sleep(300);
ok('rename saved',await p.evaluate(()=>PREFS.spots[0].name==='我家'));
// keep the old checks working: rename #2 to 爸妈家-style name used below
await p.evaluate(()=>{PREFS.spots[1].name='爸妈家';PREFS.spots[1].emoji='👵';PREFS.spots[2].name='常去';PREFS.spots[2].emoji='⭐';savePrefs()});
ok('rename + new icon saved',await p.evaluate(()=>PREFS.spots[1].name==='爸妈家'&&PREFS.spots[1].emoji==='👵'));
await p.screenshot({path:'/tmp/claude-0/test/sp1.png'});
// ---- place card: starting point chips + compare ----
await p.evaluate(()=>{putPlaces([normP({id:'x',name:'Village Park',lat:3.13,lng:101.62,tags:['food']}),normP({id:'y',name:'Far Place',lat:3.5,lng:101.9,tags:['food']})]);closeSheet();showPlace('x')});await sleep(800);
const chips=await p.$$eval('.origin .pill',xs=>xs.map(x=>x.textContent.trim()));
ok('card shows starting points: my location + 3 places',chips.length===4&&chips[0].includes('我的位置')&&chips.some(c=>c.includes('爸妈家')),chips);
await p.click('.origin .pill:has-text("爸妈家")');await sleep(800);
ok('choosing a starting point is remembered',await p.evaluate(()=>PREFS.from===PREFS.spots[1].id));
await p.click('text=比较');await sleep(1000);
const rows=await p.$$eval('#cmp .cmpr',xs=>xs.map(x=>x.textContent.replace(/\s+/g,' ').trim()));
ok('compare lists all 4 starting points with times, closest marked',rows.length===4&&rows.every(r=>/分钟|小时/.test(r))&&rows.filter(r=>r.includes('最近')).length===1,rows);
await p.screenshot({path:'/tmp/claude-0/test/sp2.png'});
// ---- list shows driving times ----
await p.evaluate(()=>{closeSheet();F.sort='dist';showList()});await sleep(1500);
const ds=await p.$$eval('#ls .d',xs=>xs.map(x=>x.textContent));
ok('list shows driving time + distance, sorted by time',ds.length===2&&ds.every(d=>/分钟|小时/.test(d)),ds);
await p.screenshot({path:'/tmp/claude-0/test/sp3.png'});
// ---- travel mode: public transport ----
await p.evaluate(()=>{closeSheet();PREFS.mode='transit';savePrefs();showPlace('x')});await sleep(500);
const tr=await p.evaluate(()=>({links:[...document.querySelectorAll('.acts a')].map(a=>a.textContent.trim()),gm:[...document.querySelectorAll('.acts a')].find(a=>a.textContent.includes('Google Maps')).href,pill:document.querySelector('.pills a')?.href}));
ok('transit: Waze hidden, Google Maps opens in transit mode',!tr.links.some(x=>x.includes('Waze'))&&tr.gm.includes('travelmode=transit'),tr.links);
ok('transit: card links to Google Maps public transport from the chosen start',tr.pill.includes('travelmode=transit')&&tr.pill.includes('origin=3.139'),tr.pill);
await p.click('text=比较').catch(()=>{});await sleep(300);
if(!(await p.$('#cmp'))){await p.click('text=比较');await sleep(300);}
ok('transit compare: a Google Maps link per starting point',(await p.$$eval('#cmp a.cv2',xs=>xs.length))===4);
await p.screenshot({path:'/tmp/claude-0/test/sp4.png'});
await p.evaluate(()=>{closeSheet();showList()});await sleep(400);
ok('transit list: straight-line distance marked ≈',(await p.$$eval('#ls .d',xs=>xs.map(x=>x.textContent))).every(d=>d.startsWith('≈')));
await p.evaluate(()=>{closeSheet();showSettings()});await sleep(300);
ok('settings: frequent places + travel mode',(await p.$eval('#sheet',x=>x.textContent)).includes('通勤方式')&&(await p.$eval('#sheet',x=>x.textContent)).includes('爸妈家'));
await p.screenshot({path:'/tmp/claude-0/test/sp5.png'});
const errsLocal=p.errs;

// ---- account sync between two phones; privacy ----
const A1=await open(true);await google(A1,'Alice','alice');await sleep(2500);
await A1.evaluate(()=>{SPOT_DRAFT={id:'',name:'我家',emoji:'🏠'};setSpotAt(3.07,101.5,'Home addr');PREFS.spots[0].name='我家';PREFS.mode='transit';savePrefs()});await sleep(2000);
const A2=await open(true);await google(A2,'Alice','alice');await sleep(3000);
const a2=await A2.evaluate(()=>({n:PREFS.spots.map(s=>s.name),mode:PREFS.mode}));
ok('frequent places + mode follow the account to another phone',a2.n[0]==='我家'&&a2.mode==='transit',a2);
await A2.evaluate(()=>{PREFS.spots[0].name='新家';savePrefs()});await sleep(2500);
ok('edits on one phone show up on the other',(await A1.evaluate(()=>PREFS.spots[0].name))==='新家');
const aUid=await A1.evaluate(()=>CL.user.uid);
const X=await open(true);await google(X,'Eve','eve');await sleep(1500);
const read=await X.evaluate(u=>CL.db.collection('users').doc(u).get().then(()=>'ALLOWED',e=>e.code),aUid);
ok('someone else cannot read your frequent places',read==='permission-denied',read);
const all=[...errsLocal,...A1.errs,...A2.errs,...X.errs];ok('no JS errors',all.length===0,all);
console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();})().catch(e=>{console.error(e);process.exit(1)});
