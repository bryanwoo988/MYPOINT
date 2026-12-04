// Region-limited lookups, KML (Google My Maps) location fix, recheck. Serve repo on :8766, then: node test/kml-import.js
const {chromium}=require('playwright');const fs=require('fs'),os=require('os'),path=require('path');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const D=fs.mkdtempSync(path.join(os.tmpdir(),'kml-'))+'/';
fs.writeFileSync(D+'JOHOR ROUTE (Dealer).csv','Title,Note,URL,Tags,Comment\n,,,,\nSpecialty Dealer,,https://www.google.com/maps/place/Specialty+Dealer/data=!4m2!3m1!1s0x31da:0x11,,\nAuto Parts JB,,https://www.google.com/maps/place/Auto+Parts+JB/data=!4m2!3m1!1s0x31da:0x22,,\n');
// what Google My Maps exports (KML, default namespace, one Folder per imported layer)
fs.writeFileSync(D+'route.kml',`<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Untitled map</name>
<Folder><name>JOHOR ROUTE (Dealer)</name>
<Placemark><name>Specialty Dealer</name><ExtendedData><Data name="Title"><value>Specialty Dealer</value></Data><Data name="URL"><value>https://www.google.com/maps/place/Specialty+Dealer/data=!4m2!3m1!1s0x31da:0x11</value></Data></ExtendedData><Point><coordinates>103.7414,1.4927,0</coordinates></Point></Placemark>
<Placemark><name>Auto Parts JB</name><Point><coordinates>
            103.7600,1.5100,0
          </coordinates></Point></Placemark>
<Placemark><name>New Dealer Kulai</name><ExtendedData><Data name="URL"><value>https://www.google.com/maps/place/X/data=!1s0x9:0x9</value></Data></ExtendedData><Point><coordinates>103.60,1.66,0</coordinates></Point></Placemark>
</Folder></Document></kml>`);
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({locale:'zh-CN',geolocation:{latitude:3.05,longitude:101.49},permissions:['geolocation']});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
const urls=[];await ctx.route('**/photon.komoot.io/api/**',r=>{const u=new URL(r.request().url());urls.push(u.search);const q=u.searchParams.get('q');
 const bb=u.searchParams.get('bbox');let feats=[];
 if(q.startsWith('Specialty Dealer')) feats=[{geometry:{coordinates:[120.15,30.27]},properties:{city:'Hangzhou'}}];      // the China match
 if(q==='Auto Parts JB') feats=[{geometry:{coordinates:[103.75,1.50]},properties:{city:'Johor Bahru'}}];
 r.fulfill({contentType:'application/json',body:JSON.stringify({features:feats})});});
const p=await ctx.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));await p.goto('http://localhost:8766/');await sleep(3000);
await p.evaluate(()=>showGImport());await p.setInputFiles('#fi',D+'JOHOR ROUTE (Dealer).csv');await sleep(300);await p.click('#cgo');
await p.waitForSelector('#sheet .empty .big:text("✅")',{timeout:60000});
const after1=await p.evaluate(()=>live(M()).map(x=>({n:x.name,lat:+x.lat.toFixed(2),lng:+x.lng.toFixed(2),c:x.needsCheck,a:x.addr})));
ok('lookups are limited to your region (bbox sent)',urls.every(s=>s.includes('bbox=')));
const sd=after1.find(x=>x.n==='Specialty Dealer');
ok('a China match is rejected (not placed in Hangzhou)',sd.lng<110&&!/Hangzhou/.test(sd.a),sd);
ok('in-region match used',after1.find(x=>x.n==='Auto Parts JB').lat===1.5);
// switch to another map, then import the KML → fixes places in the Johor map
await p.evaluate(()=>{createMap('其他','🗺️',false);closeSheet()});
await p.evaluate(()=>showGImport());await p.setInputFiles('#fi',D+'route.kml');await sleep(800);
const toastTxt=await p.$eval('#toast',x=>x.textContent);
const jm=await p.evaluate(()=>{const m=Object.values(DB.maps).find(m=>m.meta.name==='JOHOR ROUTE (Dealer)');return live(m).map(x=>({n:x.name,lat:x.lat,lng:x.lng,c:x.needsCheck}))});
ok('KML moves "Specialty Dealer" to its exact spot and clears the check',jm.find(x=>x.n==='Specialty Dealer').lat===1.4927&&!jm.find(x=>x.n==='Specialty Dealer').c,jm[0]);
ok('KML match by name works too (no URL, coordinates with whitespace)',jm.find(x=>x.n==='Auto Parts JB').lat===1.51&&!jm.find(x=>x.n==='Auto Parts JB').c);
const cur=await p.evaluate(()=>({name:M().meta.name,places:live(M()).map(x=>x.name+'|'+tagName(mainTag(x)))}));
ok('new KML place added to current map with its layer as tag',cur.places.length===1&&cur.places[0]==='New Dealer Kulai|JOHOR ROUTE (Dealer)',cur);
ok('summary toast',/2/.test(toastTxt)&&/1/.test(toastTxt),toastTxt);
await p.setInputFiles('#fi',D+'route.kml').catch(()=>{});await p.evaluate(async t=>applyKML(parseKML(t)),fs.readFileSync(D+'route.kml','utf8'));await sleep(300);
ok('importing the same KML again adds nothing',(await p.evaluate(()=>live(M()).length))===1);
// recheck nearby
await p.evaluate(()=>{const m=Object.values(DB.maps).find(m=>m.meta.name==='JOHOR ROUTE (Dealer)');switchMap(m.meta.id);putPlace(normP({id:'x1',name:'Auto Parts JB',lat:30,lng:120,needsCheck:true}));});
await p.evaluate(()=>{F.onlyCheck=true;showList()});await sleep(300);
ok('list shows "look up again nearby" + My Maps buttons',(await p.$$eval('#sheet .pill',xs=>xs.map(x=>x.textContent))).some(t=>t.includes('重新查位置')));
await p.screenshot({path:'/tmp/claude-0/test/k1.png'});
await p.evaluate(()=>recheckNearby());await sleep(2500);
ok('recheck moves a far-off place back into the region',(await p.evaluate(()=>live(M()).find(x=>x.id==='x1').lat))===1.5);
// iPhone Safari saves the My Maps download as "name.kml.xml" → must still be pickable and import
fs.writeFileSync(D+'zhongli.kml.xml',`<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>中壢地圖</name>
<Folder><name>新家地址</name><Placemark><name>新家</name><Point><coordinates>121.2250,24.9570,0</coordinates></Point></Placemark></Folder>
<Folder><name>中壢地圖</name><Placemark><name>中壢夜市</name><Point><coordinates>121.2300,24.9600,0</coordinates></Point></Placemark></Folder></Document></kml>`);
await p.evaluate(()=>{createMap('中壢','🗺️',false);closeSheet()});
await p.evaluate(()=>showGImport());ok('file picker accepts .xml',/\.xml/.test(await p.$eval('#fi',x=>x.accept)));await p.setInputFiles('#fi',D+'zhongli.kml.xml');await sleep(800);
const zl=await p.evaluate(()=>live(M()).map(x=>x.name+'|'+tagName(mainTag(x))).sort());
ok('.kml.xml file imports both layers as tags',zl.join()==='中壢夜市|中壢地圖,新家|新家地址',zl);
// My Maps layer imported from a sheet: placemarks with only <address>/links, no coordinates → looked up by name near the file's own pin
fs.writeFileSync(D+'addr.kml.xml',`<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Test Town Map</name>
<Folder><name>Home</name><Placemark><name>Our Home</name><Point><coordinates>121.2250,24.9570,0</coordinates></Point></Placemark></Folder>
<Folder><name>Test Town Map</name>
<Placemark><name>Green Veg Shop</name><address>Green Veg Shop https://www.google.com/maps/search/?api=1&amp;query=Green%20Veg%20Shop%20Testtown</address>
<ExtendedData><Data name="\uFEFF分類"><value>素食</value></Data><Data name="備註"><value>check hours</value></Data></ExtendedData></Placemark>
<Placemark><name>Bread Corner</name><address>Bread Corner Testtown</address><ExtendedData><Data name="分類"><value>烘焙</value></Data></ExtendedData></Placemark>
<Placemark><name>A Route</name><LineString><coordinates>121,24 121.1,24.1</coordinates></LineString></Placemark>
</Folder></Document></kml>`);
urls.length=0;
await p.evaluate(()=>showGImport());await p.setInputFiles('#fi',D+'addr.kml.xml');await sleep(800);
ok('address-only KML opens the lookup import',(await p.$eval('#sheet',x=>x.innerText)).includes('Test Town Map'));
await p.click('#cgo');await p.waitForSelector('#sheet .empty .big:text("✅")',{timeout:60000});
const am=await p.evaluate(()=>({map:M().meta.name,ps:live(M()).map(x=>({n:x.name,c:!!x.needsCheck,t:x.tags.map(i=>tagName(M().tags.find(t=>t.id===i))).join(),note:x.note,lat:x.lat})).sort((a,b)=>a.n<b.n?-1:1)}));
ok('all 3 places (not the route) go into a new map named after the file',am.map==='Test Town Map'&&am.ps.length===3,am);
ok('pinned place keeps its exact spot',am.ps.find(x=>x.n==='Our Home').lat===24.957&&!am.ps.find(x=>x.n==='Our Home').c);
ok('category becomes the tag; note kept',am.ps.find(x=>x.n==='Green Veg Shop').t==='素食'&&am.ps.find(x=>x.n==='Bread Corner').t==='烘焙'&&am.ps.find(x=>x.n==='Green Veg Shop').note==='check hours',am.ps);
ok('lookups use the link text and search around the file, not around you',urls.some(s=>s.includes('Green+Veg+Shop+Testtown')||s.includes('Green%20Veg%20Shop%20Testtown'))&&urls.every(s=>/bbox=115\.7/.test(s)),urls.slice(0,2));
ok('no JS errors',e.length===0,e);console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();})();
