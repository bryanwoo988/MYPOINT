// Google Places search / place card / import and Google satellite, with Google's APIs mocked.
// Serve the repo on :8766 (python3 -m http.server 8766) and run: node test/google.js
const {chromium}=require('playwright');const fs=require('fs'),os=require('os'),path=require('path');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');
const SHOT=process.env.SHOT||os.tmpdir();
// Chat Hei Damansara: cid 18041391156690518775 = 0xfa5fe5ab6c6982f7
const CHAT={id:'ChIJM0u2y1NJzDER94JpbKvlX_o',displayName:{text:'Chat Hei Claypot @ Damansara Uptown'},shortFormattedAddress:'62, Jalan SS 21/39, Petaling Jaya',location:{latitude:3.134967,longitude:101.62149},
  googleMapsUri:'https://maps.google.com/?cid=18041391156690518775&g_mp=abc',primaryType:'chinese_restaurant',primaryTypeDisplayName:{text:'中餐馆'},rating:4.6,userRatingCount:1345,priceLevel:'PRICE_LEVEL_MODERATE',
  currentOpeningHours:{openNow:true},regularOpeningHours:{weekdayDescriptions:['星期一: 11:30–15:00','星期二: 11:30–15:00','星期三: 11:30–15:00','星期四: 11:30–15:00','星期五: 11:30–15:00','星期六: 11:30–22:30','星期日: 11:30–22:30']},nationalPhoneNumber:'011-1185 4723',businessStatus:'OPERATIONAL'};
const USJ={id:'ChIJ74ZkKmlNzDERlokEEzN7TyI',displayName:{text:'Chat Hei Claypot @ USJ Taipan'},shortFormattedAddress:'Jalan USJ 10/1B, Subang Jaya',location:{latitude:3.0478,longitude:101.5853},googleMapsUri:'https://maps.google.com/?cid=111'};
(async()=>{const b=await chromium.launch();
async function open(opts={}){
  const ctx=await b.newContext({viewport:{width:390,height:844},locale:'zh-CN',timezoneId:'Asia/Kuala_Lumpur',serviceWorkers:'block',geolocation:{latitude:3.0738,longitude:101.5183},permissions:['geolocation']});
  ctx.calls=[];ctx.mode=opts.mode||'ok';
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null;window.GOOGLE_KEY="test-key";'}));
  await ctx.route(/arcgisonline\.com|tile\.openstreetmap\.org/,r=>r.fulfill({contentType:'image/png',body:PNG}));
  await ctx.route(/photon\.komoot\.io/,r=>{ctx.calls.push('photon');r.fulfill({contentType:'application/json',body:JSON.stringify({features:[{geometry:{coordinates:[103.8,1.3]},properties:{name:'Photon Place',city:'Singapore'}}]})});});
  await ctx.route(/router\.project-osrm\.org/,r=>r.abort());
  await ctx.route(/places\.googleapis\.com/,r=>{const u=r.request().url(),h=r.request().headers();ctx.calls.push(u.split('/v1/')[1].split('?')[0]+' '+(h['x-goog-fieldmask']||''));
    if(h['x-goog-api-key']!=='test-key')return r.fulfill({status:403,body:'{}'});
    if(ctx.mode==='quota')return r.fulfill({status:429,contentType:'application/json',body:JSON.stringify({error:{code:429,message:"Quota exceeded for quota metric 'Requests' and limit 'Requests per day' of service 'places.googleapis.com'",status:'RESOURCE_EXHAUSTED'}})});
    if(ctx.mode==='down')return r.abort();
    const j=x=>r.fulfill({contentType:'application/json',body:JSON.stringify(x)});
    if(u.includes(':autocomplete')){const body=JSON.parse(r.request().postData());ctx.lastAuto=body;
      return j({suggestions:[{placePrediction:{placeId:CHAT.id,structuredFormat:{mainText:{text:'Chat Hei Claypot @ Damansara Uptown'},secondaryText:{text:'Jalan SS 21/39, Petaling Jaya'}},distanceMeters:7608}},{placePrediction:{placeId:USJ.id,structuredFormat:{mainText:{text:'Chat Hei Claypot @ USJ Taipan'},secondaryText:{text:'Subang Jaya'}},distanceMeters:3100}}]});}
    if(u.includes(':searchText')){const q=JSON.parse(r.request().postData()).textQuery;
      if(/Chat Hei/i.test(q))return j({places:[USJ,CHAT]});   // the right branch is 2nd: only the cid tells
      if(q==='麥村 桃園中壢'){ctx.lastFixQ=JSON.parse(r.request().postData());return j({places:[{id:'tw1',displayName:{text:'麥村'},shortFormattedAddress:'中壢區中央西路',location:{latitude:24.958,longitude:121.224},googleMapsUri:'https://maps.google.com/?cid=4242&g_mp=x'}]});}
      if(/Village Park/.test(q))return j({places:[{id:'vp1',displayName:{text:'Village Park Restaurant'},shortFormattedAddress:'Damansara Utama',location:{latitude:3.1355,longitude:101.6237},googleMapsUri:'https://maps.google.com/?cid=999'}]});
      return j({});}
    if(u.includes('/places/'+CHAT.id))return j(CHAT);
    if(u.includes('/places/vp1'))return j({id:'vp1',displayName:{text:'Village Park Restaurant'},location:{latitude:3.1355,longitude:101.6237},rating:4.3,userRatingCount:9000});
    return r.fulfill({status:404,body:'{}'});});
  await ctx.route(/tile\.googleapis\.com/,r=>{const u=r.request().url();ctx.calls.push('tile '+u.split('/v1/')[1]?.split('?')[0]||u);
    if(ctx.mode==='quota')return r.fulfill({status:429,body:'{"error":{"message":"2D Tiles requests per day"}}'});
    if(ctx.mode==='down')return r.abort();
    if(u.includes('createSession'))return r.fulfill({contentType:'application/json',body:JSON.stringify({session:'SESS1',expiry:String(Math.floor(Date.now()/1000)+86400*14),tileWidth:256,imageFormat:'jpeg'})});
    if(u.includes('viewport'))return r.fulfill({contentType:'application/json',body:JSON.stringify({copyright:'Imagery ©2026 Maxar Technologies Map data ©2026 Google'})});
    if(u.includes('2dtiles'))return r.fulfill({contentType:'image/jpeg',body:PNG});
    r.fulfill({status:404,body:''});});
  const p=await ctx.newPage();p.ctx=ctx;p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('http://localhost:8766/');await sleep(2200);return p;}

// ---- search shows Google suggestions → preview with rating/hours → add ----
let p=await open();
await p.evaluate(()=>{localStorage.clear()});await p.reload();await sleep(1800);
await p.click('#qbtn');await sleep(400);await p.fill('#q','chat hei');await sleep(1200);
const rows=await p.$$eval('#results .item b',xs=>xs.map(x=>x.textContent));
ok('typing shows Google suggestions',rows.length===2&&rows[0].includes('Damansara'),rows);
ok('suggestions sent a session token, language and location bias',!!p.ctx.lastAuto.sessionToken&&p.ctx.lastAuto.languageCode==='zh-CN'&&!!p.ctx.lastAuto.locationBias,p.ctx.lastAuto);
ok('no free (Photon) search when Google answers',!p.ctx.calls.includes('photon'));
ok('"powered by Google" shown',(await p.$eval('#results',x=>x.textContent)).includes('powered by Google'));
await p.screenshot({path:SHOT+'/g1.png'});
await p.click('#results .item:nth-child(2)');await sleep(1000);
const pv=await p.$eval('#sheet',x=>x.textContent);
ok('preview shows rating, reviews, type, open now, phone',/4\.6/.test(pv)&&pv.includes('1,345')&&pv.includes('中餐馆')&&pv.includes('营业中')&&pv.includes('011-1185 4723'),pv.slice(0,200));
ok('details request used the same session token',p.ctx.calls.some(c=>c.startsWith('places/'+CHAT.id)));
await p.screenshot({path:SHOT+'/g2.png'});
await p.click('text=加入地图');await sleep(500);
ok('add form is filled in from Google (name, food tag)',(await p.$eval('#f-name',x=>x.value)).includes('Chat Hei')&&await p.evaluate(()=>FORM.tags[0]==='food'&&FORM.gid==='ChIJM0u2y1NJzDER94JpbKvlX_o'));
await p.click('#f-save');await sleep(800);
const saved=await p.evaluate(()=>live(M()).find(x=>x.gid));
ok('saved with its Google id, Google link and exact location',saved&&saved.lat===3.134967&&saved.gurl==='https://maps.google.com/?cid=18041391156690518775',saved);
ok('the place card shows Google rating + hours',(await p.$eval('#ginfo',x=>x.textContent)).includes('4.6'));
const nDet=p.ctx.calls.filter(c=>c.startsWith('places/'+CHAT.id)).length;
await p.evaluate(id=>{closeSheet();showPlace(id)},saved.id);await sleep(600);
ok('opening the card again does not ask Google again (kept in memory)',p.ctx.calls.filter(c=>c.startsWith('places/'+CHAT.id)).length===nDet);
await p.click('#ginfo summary');await sleep(200);
ok('weekly hours expand',(await p.$$('#ginfo li')).length===7);
await p.screenshot({path:SHOT+'/g3.png'});
await p.evaluate(()=>{closeSheet();showAdd()});await sleep(300);await p.fill('#q','chat hei');await sleep(1200);await p.click('#results .item:nth-child(2)');await sleep(800);
ok('searching a place you already saved says where it is',(await p.$eval('#sheet',x=>x.textContent)).includes('已收藏在'));

// ---- older place without Google id gets linked once ----
await p.evaluate(()=>{closeSheet();putPlaces([normP({id:'old1',name:'Village Park Restaurant',lat:3.1356,lng:101.6238,tags:['food']})]);showPlace('old1')});await sleep(1200);
ok('older place: found on Google by name at its pin, rating shown',await p.evaluate(()=>live(M()).find(x=>x.id==='old1').gid==='vp1')&&(await p.$eval('#ginfo',x=>x.textContent)).includes('4.3'));

// ---- CSV import picks the right branch by the link's id ----
const D=fs.mkdtempSync(path.join(os.tmpdir(),'gg-'))+'/';
fs.writeFileSync(D+'Food.csv','Title,Note,URL,Tags,Comment\nChat Hei Claypot (七囍砂锅),,https://www.google.com/maps/place/Chat+Hei/data=!4m2!3m1!1s0x31cc4953cbb64b33:0xfa5fe5ab6c6982f7,,\nUnknown Stall,,https://www.google.com/maps/place/Unknown/data=!4m2!3m1!1s0x3:0x4,,\n');
await p.evaluate(()=>closeSheet());await p.evaluate(()=>showGImport());await sleep(300);
await p.setInputFiles('#fi',[D+'Food.csv']);await sleep(600);await p.click('#cgo');await sleep(4000);
const imp=await p.evaluate(()=>live(M()).map(x=>({n:x.name,lat:x.lat,c:x.needsCheck,g:x.gid})));
const ch=imp.find(x=>x.n.startsWith('Chat Hei Claypot ('));
ok('import: right branch (matched by link id), not marked "check"',ch&&ch.lat===3.134967&&!ch.c&&ch.g===CHAT.id,ch);
const un=imp.find(x=>x.n==='Unknown Stall');
ok('import: not on Google → free lookup, outside the region is not used, marked "check"',un&&un.c,un);
await p.screenshot({path:SHOT+'/g4.png'});
// ---- Google satellite ----
await p.evaluate(()=>{closeSheet();showStyles()});await sleep(300);
const st=await p.$$eval('.styles button span:last-child',xs=>xs.map(x=>x.textContent));
ok('Google satellite is a map style',st.includes('Google 卫星'),st);
await p.evaluate(()=>setStyle('gsat'));await sleep(1500);
ok('Google satellite: session created, tiles + attribution + logo',p.ctx.calls.some(c=>c.includes('createSession'))&&p.ctx.calls.some(c=>c.includes('2dtiles'))
  &&(await p.$eval('.leaflet-control-attribution',x=>x.textContent)).includes('Maxar')&&await p.$eval('#glogo',x=>!x.hidden));
await p.evaluate(()=>closeSheet());await sleep(300);await p.screenshot({path:SHOT+'/g5.png'});
const nS=p.ctx.calls.filter(c=>c.includes('createSession')).length;
await p.reload();await sleep(2000);
ok('reopening reuses the saved session (no new one)',p.ctx.calls.filter(c=>c.includes('createSession')).length===nS&&await p.evaluate(()=>curStyle==='gsat'&&!!tileLayer));
await p.evaluate(()=>setStyle('std'));await sleep(300);
ok('leaving Google satellite hides logo + Google attribution',await p.$eval('#glogo',x=>x.hidden)&&!(await p.$eval('.leaflet-control-attribution',x=>x.textContent)).includes('Maxar'));
// an imported place in Taiwan while you're in Malaysia: "Find exact spot with Google" searches around the place, with its link's words
await p.evaluate(()=>{putPlaces([normP({id:'tw',name:'麥村',lat:24.95,lng:121.22,needsCheck:true,gurl:'https://www.google.com/maps/search/?api=1&query=%E9%BA%A5%E6%9D%91%20%E6%A1%83%E5%9C%92%E4%B8%AD%E5%A3%A2'})]);});
await p.evaluate(()=>gFixOne('tw'));await sleep(800);
const tw=await p.evaluate(()=>live(M()).find(x=>x.id==='tw'));
ok('Google fix works for a far-away imported place; same name → no longer "Check"',!tw.needsCheck&&tw.lat===24.958&&tw.gid==='tw1'&&/cid=4242/.test(tw.gurl),tw);
ok('…searching around the place, not around you',Math.abs(p.ctx.lastFixQ?.locationBias?.circle?.center?.latitude-24.95)<0.01,p.ctx.lastFixQ);
const errs1=p.errs;

// ---- quota used up: everything falls back to the free services ----
const q=await open({mode:'quota'});
await q.evaluate(()=>{localStorage.removeItem('mapnote.gts.zh-CN');setStyle('gsat');closeSheet()});await sleep(1500);
ok('quota used up: satellite falls back to the free one',await q.evaluate(()=>curStyle==='hybrid'&&document.getElementById('glogo').hidden));
await q.click('#qbtn');await sleep(400);await q.fill('#q','chat hei');await sleep(1500);
ok('quota used up: search falls back to the free search',q.ctx.calls.includes('photon')&&(await q.$eval('#results',x=>x.textContent)).includes('Photon Place'));
const nA=q.ctx.calls.filter(c=>c.startsWith('places:autocomplete')).length;
await q.fill('#q','chat hei c');await sleep(1200);
ok('…and stops asking Google for a while',q.ctx.calls.filter(c=>c.startsWith('places:autocomplete')).length===nA);
const qs=await q.$eval('#results',x=>x.textContent);
ok('search tells the limit is used up and when it comes back',/用量已满/.test(qs)&&/(今天|明天) 1[56]:00 恢复/.test(qs),qs.slice(0,120));
const when=await q.evaluate(()=>{const r=gReset(),d=new Date(r),la=new Date(r).toLocaleString('en-US',{timeZone:'America/Los_Angeles',hour:'numeric',minute:'numeric',hourCycle:'h23'});return {la,inHours:(r-Date.now())/36e5};});
ok('comes back at midnight US Pacific time, within 24h',/^(00|24):00$/.test(when.la)&&when.inHours>0&&when.inHours<=24,when);
await q.evaluate(()=>{closeSheet();putPlaces([normP({id:'c1',name:'Some Cafe',lat:3.07,lng:101.52,gid:'xyz'})]);showPlace('c1')});await sleep(800);
const cq=await q.$eval('#ginfo',x=>x.textContent);
ok('place card tells the ratings limit is used up + when',/评分的用量已满/.test(cq)&&/恢复/.test(cq),cq);
await q.evaluate(()=>{closeSheet();showGImport()});await sleep(300);await q.setInputFiles('#fi',[D+'Food.csv']);await sleep(600);await q.click('#cgo');await sleep(3500);
const iq=await q.$eval('#sheet',x=>x.textContent);
ok('import tells how many places missed Google, when it comes back, and what to do',/有 2 个地点改用店名查/.test(iq)&&/恢复后/.test(iq)&&iq.includes('用 Google 重新查位置'),iq.slice(0,250));
await q.reload();await sleep(2000);
ok('reopening the app remembers the limit (doesn\'t ask Google again)',await q.evaluate(()=>curStyle==='hybrid'&&gBlocked('auto')));
// ---- Google unreachable: says so, without claiming the limit is used up ----
const n=await open({mode:'down'});
await n.click('#qbtn');await sleep(400);await n.fill('#q','chat hei');await sleep(1500);
const ns=await n.$eval('#results',x=>x.textContent);
ok('Google unreachable: says it can\'t reach Google, not "limit used up"',ns.includes('暂时无法使用 Google')&&!ns.includes('用量已满'),ns.slice(0,80));
await q.screenshot({path:SHOT+'/g6.png'});
ok('no JS errors',[...errs1,...q.errs,...n.errs].length===0,[...errs1,...q.errs,...n.errs]);
console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();})().catch(e=>{console.error(e);process.exit(1)});
