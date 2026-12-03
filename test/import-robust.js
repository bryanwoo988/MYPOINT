// Import never hangs on a slow lookup server, saves as it goes, and "skip the rest" works. Serve repo on :8766, then: node test/import-robust.js
const {chromium}=require('playwright');const fs=require('fs'),os=require('os'),path=require('path');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const D=fs.mkdtempSync(path.join(os.tmpdir(),'imp-'))+'/';
const rows=Array.from({length:12},(_,i)=>`Shop ${i+1} @ Cheras,,https://www.google.com/maps/place/S${i}/data=!4m2!3m1!1s0x${i}:0x${i},,`);
rows[4]='Icon Brewings @ Cheras,,https://www.google.com/maps/place/Icon/data=!4m2!3m1!1s0x99:0x99,,';
fs.writeFileSync(D+'List.csv','Title,Note,URL,Tags,Comment\n,,,,\n'+rows.join('\n')+'\n');
(async()=>{const b=await chromium.launch();
async function run(){const ctx=await b.newContext({viewport:{width:390,height:844},locale:'zh-CN',serviceWorkers:'block'});
 await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
 await ctx.route(/photon\.komoot\.io\/api/,async r=>{const q=new URL(r.request().url()).searchParams.get('q');
   if(q.startsWith('Icon Brewings')) return;                       // this server never answers
   await sleep(300);r.fulfill({contentType:'application/json',body:JSON.stringify({features:[{geometry:{coordinates:[101.73,3.08]},properties:{name:q,city:'Cheras'}}]})});});
 const p=await ctx.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));await p.goto('http://localhost:8766/');await sleep(2500);p.e=e;return p;}
// 1) a request that never answers doesn't block the import
let p=await run();const t0=Date.now();
await p.evaluate(()=>showGImport());await p.setInputFiles('#fi',D+'List.csv');await sleep(300);await p.click('#cgo');
await sleep(3500);
const mid=await p.evaluate(()=>{const m=Object.values(DB.maps).find(m=>m.meta.name==='List');return m?live(m).length:0});
ok('places are saved while the import is still running',mid>=3,mid);
await p.waitForSelector('#sheet .empty .big:text("✅")',{timeout:60000});
const secs=Math.round((Date.now()-t0)/1000);
const fin=await p.evaluate(()=>live(Object.values(DB.maps).find(m=>m.meta.name==='List')).length);
ok('a lookup that never answers is given up after a few seconds; import finishes',fin===12&&secs<40,{places:fin,seconds:secs});
ok('the shop whose lookup hung is still imported (marked to check)',await p.evaluate(()=>live(M()).some(x=>x.name.startsWith('Icon Brewings')&&x.needsCheck)));
await p.close();
// 2) skip the rest
p=await run();await p.evaluate(()=>showGImport());await p.setInputFiles('#fi',D+'List.csv');await sleep(300);await p.click('#cgo');
await sleep(1500);await p.click('text=跳过剩下的');
await p.waitForSelector('#sheet .empty .big:text("✅")',{timeout:20000});
const sk=await p.evaluate(()=>{const ps=live(Object.values(DB.maps).find(m=>m.meta.name==='List'));return {n:ps.length,check:ps.filter(x=>x.needsCheck).length}});
ok('"skip the rest" finishes quickly; every place still imported and marked',sk.n===12&&sk.check===12,sk);
ok('no JS errors',p.e.length===0,p.e);console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();})();
