// The launch screen shows the name of the map last open, the logo never moves from where the iPhone's launch picture has it.
// Needs the Firebase emulator and the repo on :8765 (and :8766). node test/splash-name.js   SHOT=dir for pictures
const {chromium}=require('playwright'),fs=require('fs');const sleep=ms=>new Promise(r=>setTimeout(r,ms)),SHOT=process.env.SHOT;
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
const RUN=Date.now().toString(36);let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:393,height:852},locale:'zh-CN',hasTouch:true,isMobile:true,serviceWorkers:'block'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:CFG}));
await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
// what the launch screen said when it was first drawn
await ctx.addInitScript(()=>{const t=setInterval(()=>{const a=document.getElementById('sp-t'),b=document.getElementById('sp-s');if(a&&a.textContent){window.SP=[a.textContent,b.textContent];clearInterval(t);}},1);});
let errs=[];const open=async()=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto('http://localhost:8765/');await p.waitForFunction(()=>window.SP);return p;};
const sp=p=>p.evaluate(()=>SP);
let p=await open();ok('first time: the app name (a first visit is in English)',(await sp(p))[0]==='Map Notes',await sp(p));await sleep(2500);
const gone=()=>p.waitForFunction(()=>!$('#splash'),null,{timeout:6000});await gone();
ok('first time: the logo glides into the welcome page, launch screen gone',await p.evaluate(()=>!$('#splash')&&!!$('#welcome .wlogo')&&getComputedStyle($('#welcome .hero')).opacity==='1'));await p.evaluate(()=>localStorage.setItem('mapnote.lang','zh-CN'));
await p.evaluate(u=>CL.auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({sub:u,email:u+'@ex.com',name:'Lia',email_verified:true}))),'sp'+RUN);await sleep(3000);
await p.evaluate(async()=>{await createMap('中壢地圖','📍',true,null,[normP({id:'b1',name:'Noodle',lat:3.2,lng:101.7})]);await createMap('吉隆坡美食','☕',true,null,[normP({id:'g1',name:'Cafe',lat:3.3,lng:101.8})]);closeSheet();});await sleep(2500);
const id=n=>p.evaluate(n=>Object.values(DB.maps).find(m=>m.meta.name===n)?.meta.id,n);
await p.evaluate(i=>switchMap(i),await id('中壢地圖'));await p.close();p=await open();
ok('reopen: the map last open, the app name under it',(await sp(p)).join()==='中壢地圖,地图笔记',await sp(p));await sleep(3000);
await p.evaluate(i=>switchMap(i),await id('吉隆坡美食'));await p.close();p=await open();
ok('another map, closed at once: its name',(await sp(p))[0]==='吉隆坡美食',await sp(p));await sleep(3000);
await p.evaluate(()=>{M().meta.name='KL <b>food</b>';saveMeta(M());render();});await sleep(1500);await p.close();p=await open();
ok('renamed: the new name, as plain text',(await sp(p))[0]==='KL <b>food</b>',await sp(p));await sleep(3000);
await p.evaluate(()=>{localStorage.setItem('mapnote.lang','en');});await p.close();p=await open();ok('app in English: "Map Notes" under it',(await sp(p))[1]==='Map Notes',await sp(p));await sleep(3000);
await p.evaluate(()=>{window.confirm=()=>true;signOut();});await sleep(2000);ok('signed out: the name is forgotten',await p.evaluate(()=>!localStorage.getItem('mapnote.spn')));
await p.close();p=await open();ok('… and the launch screen shows the app name',(await sp(p))[0]==='Map Notes',await sp(p));await sleep(2500);
await gone();ok('launch screen gone, welcome page complete',await p.evaluate(()=>!!$('#welcome .wlogo')&&getComputedStyle($('#welcome .hero')).opacity==='1'));
ok('no page errors',!errs.length,errs);await ctx.close();
// layout: held on screen by a map script that never arrives
const pics={};for(const m of fs.readFileSync(__dirname+'/../index.html','utf8').matchAll(/device-width: (\d+)px\) and \(device-height: (\d+)px\)/g))pics[m[1]+'x'+m[2]]=1;
const names=['','中壢地圖','KL food','台北信義區好吃的餐廳和咖啡廳清單','Our family trip to Taiwan and Japan with everybody, winter 2026','一二三四五六七八九十一二三四五六七八九十一二三四五六七八九十一二三四五六七八九十'];
for(const s of [...Object.keys(pics),'568x320','844x390','1440x900']){const [w,h]=s.split('x').map(Number),bad=[];
  const c=await b.newContext({viewport:{width:w,height:h},locale:'zh-CN',serviceWorkers:'block'});await c.route('**/vendor/leaflet.js',()=>{});await c.route(/^https:/,r=>r.fulfill({status:404,body:''}));
  const q=await c.newPage();q.goto('http://localhost:8766/').catch(()=>{});await q.waitForFunction(()=>window.splashName);await sleep(320);
  for(const n of names){const r=await q.evaluate(n=>{splashName(n);const R=x=>document.querySelector('#splash '+x).getBoundingClientRect(),l=R('.logo'),t=R('.tt'),s=R('.ss'),d=R('.bb');return {top:l.top,mid:l.left+l.width/2,tl:t.left,tr:t.right,tb:t.bottom,st:s.top,sb:s.bottom,dt:d.top,fs:getComputedStyle(document.querySelector('#splash .tt')).fontSize};},n);
    if(Math.abs(r.top-(h*.42-98))>.6||Math.abs(r.mid-w/2)>.6)bad.push(['logo moved',n,r]);if(r.tl<8||r.tr>w-8)bad.push(['too wide',n,r]);if(r.sb>r.dt-4||r.st<r.tb)bad.push(['overlap',n,r]);
    if(SHOT&&s==='393x852'){await sleep(40);await q.screenshot({path:`${SHOT}/sp-${names.indexOf(n)}.png`});}}
  ok(`${s}: logo in place, every name fits`,!bad.length,bad.length?bad.slice(0,2):'');await c.close();}
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
