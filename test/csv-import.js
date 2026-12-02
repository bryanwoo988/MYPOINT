// Google Maps list (Takeout CSV) import. Serve the repo on :8766 (python3 -m http.server 8766) and run: node test/csv-import.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const os=require('os'),fs=require('fs'),path=require('path');
const D=fs.mkdtempSync(path.join(os.tmpdir(),'gcsv-'))+'/';
fs.writeFileSync(D+'MY Restaurant Bucket List.csv','﻿Title,Note,URL,Tags,Comment\n,,,,\nVillage Park Restaurant,Nasi lemak 必吃,https://www.google.com/maps/place/Village+Park+Restaurant/data=!4m2!3m1!1s0x31cc4f:0xabc,,\n"Restoran Rebung, Chef Ismail","Note with ""quotes""\nand newline",https://www.google.com/maps/place/Restoran+Rebung/data=!4m2!3m1!1s0x1:0x2,,\nDropped pin,,"https://www.google.com/maps/search/3.1390,101.6869",,\nSome Unknown Stall,,https://www.google.com/maps/place/Unknown/data=!4m2!3m1!1s0x3:0x4,,\n');
fs.writeFileSync(D+'Want to go.csv','Title,Note,URL,Tags,Comment\n');
fs.writeFileSync(D+'Klinik.csv','Title,Note,URL,Tags,Comment\nKlinik Mediviron,,https://www.google.com/maps/place/Klinik+Mediviron/data=!4m2!3m1!1s0x5:0x6,,\n');

(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'zh-CN'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
const geo={'Village Park Restaurant':[3.1355,101.6237,'Petaling Jaya'],'Restoran Rebung, Chef Ismail':[3.1546,101.7143,'Kuala Lumpur'],'Klinik Mediviron':[3.07,101.52,'Shah Alam']};
let calls=0;await ctx.route('**/photon.komoot.io/api/**',r=>{calls++;const q=new URL(r.request().url()).searchParams.get('q');const g=geo[q];
 r.fulfill({contentType:'application/json',body:JSON.stringify({features:g?[{geometry:{coordinates:[g[1],g[0]]},properties:{name:q,city:g[2]}}]:[]})});});
const p=await ctx.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));
await p.goto('http://localhost:8766/');await sleep(3000);
// parser
const parsed=await p.evaluate(t=>parseGoogleList('x',t),require('fs').readFileSync(D+'MY Restaurant Bucket List.csv','utf8'));
ok('CSV parser: BOM, empty row, quoted comma/quote/newline',parsed.items.length===4&&parsed.items[1].title==='Restoran Rebung, Chef Ismail'&&parsed.items[1].note.includes('"quotes"\nand newline'),parsed.items.map(i=>i.title));
// open guide from settings and choose 3 files
await p.evaluate(()=>showSettings());await sleep(300);await p.click('text=从 Google Maps 导入');await sleep(300);
await p.screenshot({path:'/tmp/claude-0/test/g1.png'});
await p.setInputFiles('#fi',[D+'MY Restaurant Bucket List.csv',D+'Want to go.csv',D+'Klinik.csv']);await sleep(600);
ok('empty list (Want to go) left out',(await p.$$eval('#cq button',xs=>xs.length))===2);
await p.screenshot({path:'/tmp/claude-0/test/g2.png'});
const mapsBefore=await p.evaluate(()=>Object.keys(DB.maps).length);
await p.click('#cgo');await sleep(4000);
await p.screenshot({path:'/tmp/claude-0/test/g3.png'});
const st=await p.evaluate(()=>Object.values(DB.maps).map(m=>({name:m.meta.name,emoji:m.meta.emoji,places:live(m).map(x=>({n:x.name,c:x.needsCheck,lat:+x.lat.toFixed(3),g:!!x.gurl,note:x.note}))})));
ok('one map per list',(await p.evaluate(()=>Object.keys(DB.maps).length))===mapsBefore+2,st.map(m=>m.emoji+' '+m.name));
const r=st.find(m=>m.name==='MY Restaurant Bucket List');
ok('all 4 places imported, Google link kept',r&&r.places.length===4&&r.places.every(x=>x.g));
ok('dropped pin uses its exact coordinates, not marked',r.places.find(x=>x.n==='Dropped pin')?.c===false&&r.places.find(x=>x.n==='Dropped pin').lat===3.139);
ok('looked-up places marked to check',r.places.filter(x=>x.c).length===3);
ok('unknown stall still imported (placed near the others, marked)',r.places.some(x=>x.n==='Some Unknown Stall'&&x.c));
ok('notes kept',r.places.find(x=>x.n==='Village Park Restaurant').note==='Nasi lemak 必吃');
// place card behaviour
await p.evaluate(()=>{switchMap(Object.values(DB.maps).find(m=>m.meta.name==='MY Restaurant Bucket List').meta.id);showPlace(live(M()).find(x=>x.name==='Village Park Restaurant').id)});await sleep(500);
const links=await p.$$eval('.acts a',as=>as.map(a=>a.getAttribute('href')));
ok('unconfirmed place: Google Maps button opens the real Google place',links[1].includes('/maps/place/Village+Park'),links[1]);
ok('unconfirmed place: Waze searches by name',links[2].includes('waze.com/ul?q='),links[2]);
await p.screenshot({path:'/tmp/claude-0/test/g4.png'});
await p.click('text=位置正确');await sleep(300);
ok('"location is right" clears the mark',await p.evaluate(()=>!live(M()).find(x=>x.name==='Village Park Restaurant').needsCheck));
ok('confirmed place navigates by coordinates',(await p.$$eval('.acts a',as=>as[1].getAttribute('href'))).includes('destination='));
// list filter
await p.evaluate(()=>{F.onlyCheck=true;showList()});await sleep(300);
ok('list "only to check" shows the 2 left',(await p.$$eval('#ls .item',xs=>xs.length))===2);
await p.screenshot({path:'/tmp/claude-0/test/g5.png'});
// re-import doesn't duplicate
const before=await p.evaluate(()=>live(M()).length);
await p.evaluate(()=>closeSheet());await p.evaluate(()=>showGImport());await sleep(200);
await p.setInputFiles('#fi',[D+'MY Restaurant Bucket List.csv']);await sleep(400);
await p.click('#cm button[data-v="tags"]');await p.click('#cgo');await sleep(1500);
ok('re-import into same map: no duplicates',(await p.evaluate(()=>live(M()).length))===before,await p.$eval('#sheet .empty b',x=>x.textContent));
// tag mode into a fresh map
await p.evaluate(()=>{createMap('测试','🗺️',false);closeSheet()});
await p.evaluate(()=>showGImport());await sleep(200);await p.setInputFiles('#fi',[D+'MY Restaurant Bucket List.csv',D+'Klinik.csv']);await sleep(400);
await p.click('#cm button[data-v="tags"]');await p.click('#cgo');await sleep(3500);
const tg=await p.evaluate(()=>({name:M().meta.name,tags:M().tags.map(c=>c.emoji+tagName(c)),n:live(M()).length,tagged:live(M()).every(x=>x.tags.length===1)}));
ok('tag mode: all into current map, list names become tags',tg.n===5&&tg.tagged&&tg.tags.includes('🍜MY Restaurant Bucket List')&&tg.tags.includes('🏥Klinik'),tg);
ok('no JS errors',e.length===0,e);console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();})();
