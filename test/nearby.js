// "Meeting a friend in SS2": search an area → your saved places there and nearby → tick a few → share.
// Serve the repo on :8766, then: node test/nearby.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');
const SHOT=process.env.SHOT||require('os').tmpdir();
const SS2={id:'ss2id',displayName:{text:'SS2'},formattedAddress:'SS2, Petaling Jaya',location:{latitude:3.1180,longitude:101.6200},
  viewport:{low:{latitude:3.1120,longitude:101.6130},high:{latitude:3.1240,longitude:101.6270}},primaryType:'sublocality_level_1'};
(async()=>{const b=await chromium.launch();
async function open(google=true){
  const ctx=await b.newContext({viewport:{width:390,height:844},locale:'zh-CN',serviceWorkers:'block',permissions:['geolocation'],geolocation:{latitude:3.07,longitude:101.52}});
  ctx.calls=[];
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null;'+(google?'window.GOOGLE_KEY="k";':'')}));
  await ctx.route(/arcgisonline\.com|tile\.openstreetmap\.org/,r=>r.fulfill({contentType:'image/png',body:PNG}));
  await ctx.route(/router\.project-osrm\.org/,r=>{const pts=new URL(r.request().url()).pathname.split('/').pop().split(';').map(x=>x.split(',').map(Number));
    const d=(a,c)=>Math.hypot(a[0]-c[0],a[1]-c[1])*111000*1.3;r.fulfill({contentType:'application/json',body:JSON.stringify({code:'Ok',durations:[pts.map(p=>d(pts[0],p)/9)],distances:[pts.map(p=>d(pts[0],p))]})});});
  await ctx.route(/photon\.komoot\.io/,r=>r.fulfill({contentType:'application/json',body:JSON.stringify({features:[{geometry:{coordinates:[101.62,3.118]},properties:{name:'SS2',osm_key:'place',osm_value:'suburb',city:'Petaling Jaya',extent:[101.613,3.124,101.627,3.112]}}]})}));
  await ctx.route(/places\.googleapis\.com/,r=>{const u=r.request().url();ctx.calls.push(u.split('/v1/')[1].split('?')[0]+' '+(r.request().headers()['x-goog-fieldmask']||''));
    const j=x=>r.fulfill({contentType:'application/json',body:JSON.stringify(x)});
    if(u.includes(':autocomplete'))return j({suggestions:[{placePrediction:{placeId:'ss2id',structuredFormat:{mainText:{text:'SS2'},secondaryText:{text:'Petaling Jaya, Selangor'}},types:['sublocality_level_1','sublocality','political','geocode']}},
      {placePrediction:{placeId:'rest1',structuredFormat:{mainText:{text:'SS2 Durian Stall'},secondaryText:{text:'SS2'}},types:['restaurant','food','point_of_interest','establishment']}}]});
    if(u.includes('/places/ss2id'))return j(SS2);
    if(u.includes('/places/rest1'))return j({id:'rest1',displayName:{text:'SS2 Durian Stall'},location:{latitude:3.1185,longitude:101.6205},rating:4.1,userRatingCount:20});
    if(u.includes('/places/g_in1'))return j({id:'g_in1',displayName:{text:'In One'},location:{latitude:3.1170,longitude:101.6190},rating:4.6,userRatingCount:1345});
    return r.fulfill({status:404,body:'{}'});});
  const p=await ctx.newPage();p.ctx=ctx;p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.addInitScript(()=>{navigator.share=async d=>{window.__shared=d;};});
  await p.goto('http://localhost:8766/');await sleep(1800);
  // food map (current) + cafe map (another list)
  await p.evaluate(()=>{
    putPlaces([normP({id:'in1',name:'In One',lat:3.1170,lng:101.6190,tags:['food'],gid:'g_in1',gurl:'https://maps.google.com/?cid=1'}),
      normP({id:'in2',name:'In Two',lat:3.1200,lng:101.6230,tags:['food']}),
      normP({id:'inBeen',name:'Been There',lat:3.1190,lng:101.6210,tags:['food'],status:'been'}),
      normP({id:'near1',name:'Uptown Near',lat:3.1350,lng:101.6230,tags:['food']}),
      normP({id:'far1',name:'Far Away',lat:3.2500,lng:101.7500,tags:['food']})]);
    createMap('Cafe list','☕',false);putPlaces([normP({id:'cafe1',name:'Cafe In SS2',lat:3.1150,lng:101.6160,tags:['cafe']})]);
    DB.cur=Object.keys(DB.maps)[0];persist();render();});
  return p;}

const p=await open();
await p.click('#qbtn');await sleep(300);await p.fill('#q','ss2');await sleep(1200);
await p.click('#results .item:has-text("Petaling Jaya, Selangor")');await sleep(1500);
const sec=await p.$$eval('#sheet .sec',xs=>xs.map(x=>x.textContent));
const names=await p.$$eval('#sheet .item.nr b',xs=>xs.map(x=>x.textContent));
ok('tapping an area goes straight to the list (no "add to map")',!(await p.$('text=加入地图'))&&(await p.$eval('#sheet h3',x=>x.textContent)).includes('SS2'));
ok('two groups: in SS2 / near SS2',sec.length===2&&sec[0].includes('在 SS2 里')&&sec[1].includes('SS2 附近'),sec);
ok('in SS2: "want to go" from all maps, nearest first; been + far left out',names.join()==='In One,In Two,Cafe In SS2,Uptown Near',names);
ok('area lookup used the cheap basic details (no ratings)',p.ctx.calls.some(c=>c.startsWith('places/ss2id')&&!c.includes('rating')));
await sleep(800);
const dd=await p.$eval('#sheet [data-d="near1"]',x=>x.textContent);
ok('nearby ones show driving time',/开车 \d+ 分钟/.test(dd),dd);
ok('the other map\'s place gets a pin while the list is open',await p.evaluate(()=>nearLayer.getLayers().length===3));
await p.screenshot({path:SHOT+'/n1.png'});
await p.click('text=也显示去过的');await sleep(300);
ok('"also show been" adds it',(await p.$$eval('#sheet .item.nr b',xs=>xs.map(x=>x.textContent))).includes('Been There'));
// open one, come back
await p.click('#sheet .item.nr:has-text("In Two") .t');await sleep(600);
ok('tapping a place opens its card with a way back',(await p.$eval('#sheet',x=>x.textContent)).includes('回到「SS2」附近'));
await p.click('text=回到「SS2」附近');await sleep(400);
ok('back to the list',!!(await p.$('#sheet .item.nr')));
// "Select" → tick 2 → share
ok('no circles until you tap "Select"',!(await p.$eval('#sheet .pick',x=>getComputedStyle(x).display!=='none')));
await p.click('#sheet .selbtn');await sleep(200);
ok('"Select" shows circles and turns into "Cancel"',await p.$eval('#sheet .pick',x=>getComputedStyle(x).display!=='none')&&(await p.$eval('#sheet .selbtn',x=>x.textContent))==='取消');
await p.click('#sheet .item.nr:has-text("In One")');await p.click('#sheet .item.nr:has-text("Cafe In SS2") .t');await sleep(200);
ok('while selecting, tapping a row ticks it (doesn\'t open it)',(await p.$$eval('#sheet .pick.on',xs=>xs.length))===2&&!(await p.$('text=回到「SS2」附近')));
const bar=await p.$eval('#selbar',x=>x.textContent);ok('share button counts the picks',bar.includes('分享 2 间给朋友'),bar);
await p.screenshot({path:SHOT+'/n2.png'});
await p.click('#selbar button.primary');await sleep(800);
const sh=await p.evaluate(()=>window.__shared&&window.__shared.text);
ok('shared text: heading, names, Google rating, Google Maps links',sh&&sh.startsWith('SS2 附近，想去哪一间？')&&sh.includes('1. In One ⭐4.6')&&sh.includes('https://maps.google.com/?cid=1')&&sh.includes('2. Cafe In SS2')&&sh.includes('google.com/maps/search'),sh);
ok('each place: labelled Google Maps + Waze links',sh.includes('📍 Google Maps: https://maps.google.com/?cid=1')&&sh.includes('🚗 Waze: https://waze.com/ul?ll=3.117,101.619&navigate=yes'),sh);
ok('several places: no app link or intro',!sh.includes('localhost')&&!sh.includes('地图笔记'),sh);
ok('long Google Maps links are shared as a short cid link',await p.evaluate(()=>gShare({name:'ABC',gurl:'https://www.google.com/maps/place/ABC/data=!4m2!3m1!1s0x31ce935b61661ea3:0x6a131652936ba6fb'})==='https://maps.google.com/?cid='+BigInt('0x6a131652936ba6fb').toString()
  &&gShare({name:'X',gurl:'https://maps.app.goo.gl/abc'})==='https://maps.app.goo.gl/abc'));
ok('after sharing, selecting ends',!(await p.$('#sheet.selmode'))&&(await p.$eval('#sheet .selbtn',x=>x.textContent))==='选择');
// search: select saved places, ticks kept across searches, Google results can't be ticked
await p.evaluate(()=>{closeSheet();showAdd()});await sleep(300);await p.fill('#q','In ');await sleep(1200);
await p.click('#sheet .selbtn');await sleep(200);
await p.click('#mine .item:has-text("In Two")');await sleep(150);
await p.fill('#q','cafe');await sleep(1200);
await p.click('#mine .item:has-text("Cafe In SS2")');await sleep(150);
ok('search: ticks kept while searching something else',(await p.$eval('#selbar',x=>x.textContent)).includes('分享 2 间'));
ok('search: Google results greyed out while selecting',await p.$eval('#results',x=>getComputedStyle(x).pointerEvents==='none'));
await p.screenshot({path:SHOT+'/n4.png'});
await p.click('#selbar button.primary');await sleep(800);
const sh2=await p.evaluate(()=>window.__shared.text);
ok('search share: generic heading, both places',sh2.startsWith('想去哪一间？')&&sh2.includes('In Two')&&sh2.includes('Cafe In SS2'),sh2);
// list: select + share
await p.evaluate(()=>{closeSheet();showList()});await sleep(600);
await p.click('#sheet .selbtn');await sleep(200);await p.click('#ls .item:has-text("Far Away")');await sleep(150);
ok('list: select + tick works',(await p.$eval('#selbar',x=>x.textContent)).includes('分享 1 间'));
await p.click('#selbar button.primary');await sleep(800);
const sh3=await p.evaluate(()=>window.__shared.text);
ok('one place: no app link (WhatsApp keeps the Google Maps card)',sh3.includes('Far Away')&&!sh3.includes('地图笔记')&&!sh3.includes('localhost'),sh3);
await p.click('#sheet .selbtn');await sleep(200);await p.click('#ls .item:has-text("Far Away")');await sleep(150);
await p.click('#sheet .selbtn');await sleep(150);
ok('list: "Cancel" clears ticks and hides circles',!(await p.$('#sheet.selmode'))&&(await p.$$eval('#ls .pick.on',x=>x.length))===0);
await p.click('#ls .item:has-text("Far Away")');await sleep(500);
ok('list: not selecting → tapping opens the place',(await p.$eval('#sheet',x=>x.textContent)).includes('Far Away')&&!!(await p.$('.acts')));
// a restaurant: preview mentions saved places nearby
await p.evaluate(()=>{closeSheet();showAdd()});await sleep(300);await p.fill('#q','ss2');await sleep(1200);
await p.click('#results .item:has-text("SS2 Durian Stall")');await sleep(800);
const lr=await p.$eval('#sheet',x=>x.textContent);
ok('a restaurant: "N of your saved places nearby" in its preview',/附近还有 \d+ 个你的收藏/.test(lr),lr.slice(0,160));
await p.click('.linkrow');await sleep(800);
ok('…which opens the list with walking-distance group',(await p.$$eval('#sheet .sec',xs=>xs.map(x=>x.textContent))).some(x=>x.includes('走路就到')));
await p.screenshot({path:SHOT+'/n3.png'});
// no Google key: free search knows areas too
const f=await open(false);
await f.click('#qbtn');await sleep(300);await f.fill('#q','ss2');await sleep(1200);await f.click('#results .item:has-text("SS2")');await sleep(1000);
ok('without Google: area from the free search works the same',(await f.$$eval('#sheet .sec',xs=>xs.map(x=>x.textContent))).some(x=>x.includes('在 SS2 里')));
ok('no JS errors',[...p.errs,...f.errs].length===0,[...p.errs,...f.errs]);
console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();})().catch(e=>{console.error(e);process.exit(1)});
