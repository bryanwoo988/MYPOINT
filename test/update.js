// New versions arrive without closing the app (real service worker). Serves a copy of the repo on :8767,
// then "publishes" a new version into it. Run: node test/update.js
const {chromium}=require('playwright');const fs=require('fs'),os=require('os'),path=require('path'),{spawn,execSync}=require('child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const SRC=path.join(__dirname,'..'),D=fs.mkdtempSync(path.join(os.tmpdir(),'upd-'));
for(const f of ['index.html','sw.js','config.js','manifest.webmanifest','icon.svg','icon-180.png','icon-192.png','icon-512.png'])if(fs.existsSync(path.join(SRC,f)))fs.copyFileSync(path.join(SRC,f),path.join(D,f));
execSync(`cp -r "${SRC}/vendor" "${D}/vendor"`);fs.writeFileSync(path.join(D,'config.js'),'window.FIREBASE_CONFIG=null;');
const V0=fs.readFileSync(path.join(D,'index.html'),'utf8').match(/APP_VERSION = '(\d+)'/)[1];let cur=+V0;
const publish=()=>{cur++;for(const f of ['index.html','sw.js']){const p=path.join(D,f);fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace(/APP_VERSION = '\d+'/,`APP_VERSION = '${cur}'`).replace(/mapnote-v\d+/,'mapnote-v'+cur));}};
const srv=spawn('python3',['-m','http.server','8767'],{cwd:D,stdio:'ignore'});
(async()=>{await sleep(800);const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'zh-CN'});
await ctx.route(/^https:/,r=>r.fulfill({status:404,body:''}));
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{let H=false;Object.defineProperty(document,'hidden',{get:()=>H,configurable:true});Object.defineProperty(document,'visibilityState',{get:()=>H?'hidden':'visible',configurable:true});
  window.__vis=h=>{H=h;document.dispatchEvent(new Event('visibilitychange'));};});
const ver=()=>p.evaluate(()=>APP_VERSION);
await p.goto('http://localhost:8767/');await p.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:15000});await sleep(500);
ok('first open: running version '+V0,(await ver())===V0);
// 1) cold start after a new version: one launch is enough (newest page from the server)
publish();await p.goto('http://localhost:8767/');await sleep(2500);
ok('reopening after an update: new version on the first launch, no second reload needed',(await ver())===String(cur),await ver());
const n1=await p.evaluate(()=>performance.getEntriesByType('navigation').length);
await sleep(2000);ok('… and it does not reload again by itself',(await ver())===String(cur)&&await p.evaluate(()=>!sessionStorage.getItem('x'))&&n1===1);
// Settings card: version, publish date, "up to date"; tap to check now
await p.evaluate(()=>{UPD.seen=0;showSettings();});await sleep(300);
const card=await p.$eval('#verc',x=>x.textContent);
ok('Settings shows the version card at the top: version, date, "已是最新"',card.includes('Map Notes v'+cur)&&/\d+月\d+日/.test(card)&&card.includes('已是最新')&&await p.evaluate(()=>$('#sheet .sh-h').nextElementSibling?.id==='verc'||$('#sheet #verc')===$('#sheet button')),card);
await p.click('#verc');await sleep(200);
const chk=await p.$eval('#verc',x=>x.textContent);
const said=await p.waitForFunction(()=>$('#toast').textContent.includes('已是最新版本'),null,{timeout:10000}).then(()=>true).catch(()=>false);
ok('tap with no new version: "检查中…" then "已是最新版本"',chk.includes('检查中')&&said,[chk,await p.$eval('#toast',x=>x.textContent)]);
publish();await p.click('#verc');await p.waitForFunction(()=>UPD.ready,null,{timeout:15000}).catch(()=>{});await sleep(500);
ok('tap after a new version is out: card offers "有新版本 · 更新"',(await p.$eval('#verc',x=>x.textContent)).includes('有新版本 · 更新'));
await Promise.all([p.waitForNavigation({timeout:10000}).catch(()=>{}),p.click('#verc')]);await sleep(2000);
ok('… tap it: updated',(await ver())===String(cur));
// 2) in use (not just opened): small "update" bar, no reload in your face
await p.evaluate(()=>{UPD.seen=0;sessionStorage.setItem('x','still here');});publish();
await p.evaluate(()=>checkUpdate());await p.waitForFunction(()=>UPD.ready,null,{timeout:15000}).catch(()=>{});await sleep(300);
ok('in use: shows "有新版本 · 更新", page not reloaded',await p.evaluate(()=>$('#upd').classList.contains('on')&&$('#upd').textContent.includes('有新版本')&&APP_VERSION!=='x'));
ok('… still the old page until you choose',(await ver())===String(cur-1));
await Promise.all([p.waitForNavigation({timeout:10000}).catch(()=>{}),p.click('#upd button')]);await sleep(2000);
ok('tap "更新": new version',(await ver())===String(cur));
ok('… with "已更新到新版本"',(await p.$eval('#toast',x=>x.textContent).catch(()=>'')).includes('已更新到新版本'));
// 3) editing a place when an update arrives: never reloads over the form, not even in the background
await p.evaluate(()=>{putPlaces([normP({id:'u1',name:'测试店',lat:3.1,lng:101.6,tags:['food']})]);editPlace('u1');UPD.seen=0;});await sleep(400);
publish();await p.evaluate(()=>checkUpdate());await p.waitForFunction(()=>UPD.ready,null,{timeout:15000}).catch(()=>{});
await p.evaluate(()=>__vis(true));await sleep(1500);
ok('editing: going to the background does not reload over the form',(await ver())===String(cur-1)&&await p.evaluate(()=>!!$('#f-name')));
await p.evaluate(()=>{__vis(false);closeSheet();});await sleep(300);
// 4) app goes to the background with an update waiting → updated unseen
await Promise.all([p.waitForNavigation({timeout:10000}).catch(()=>{}),p.evaluate(()=>__vis(true))]);await sleep(1500);
ok('background with an update waiting: updates unseen',(await ver())===String(cur));
await p.evaluate(()=>__vis(false));await sleep(1600);
ok('… and says so when you come back',(await p.$eval('#toast',x=>x.textContent).catch(()=>'')).includes('已更新到新版本'));
// 5) coming back from the background: checks, and applies right away
await p.evaluate(()=>__vis(true));publish();
await Promise.all([p.waitForNavigation({timeout:15000}).catch(()=>{}),p.evaluate(()=>__vis(false))]);await sleep(2000);
ok('coming back to the app: new version applied right away',(await ver())===String(cur),await ver());
// 6) server unreachable (offline): still opens at once from the saved copy
srv.kill();await sleep(300);const t0=Date.now();await p.goto('http://localhost:8767/').catch(()=>{});await p.waitForFunction(()=>typeof APP_VERSION!=='undefined',null,{timeout:8000}).catch(()=>{});
ok('offline: the app still opens from the saved copy',(await ver().catch(()=>''))===String(cur)&&Date.now()-t0<4000,Date.now()-t0);
ok('no JS errors',!errs.length,errs);
await b.close();srv.kill();fs.rmSync(D,{recursive:true,force:true});console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})().catch(e=>{console.error(e);srv.kill();process.exit(1);});
