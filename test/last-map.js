// Reopening the app (after closing it) shows the map you last had open, even straight after switching.
// Needs the Firebase emulator (auth 9099, firestore 8080) and the repo on :8765. node test/last-map.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
const RUN=Date.now().toString(36);let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'zh-CN',hasTouch:true,isMobile:true});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:CFG}));
await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
const open=async()=>{const p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto('http://localhost:8765/');return p;};
let p=await open();await sleep(2500);
await p.evaluate(u=>CL.auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({sub:u,email:u+'@ex.com',name:'Lia',email_verified:true}))),'lia'+RUN);await sleep(3000);
await p.evaluate(()=>{const m=M();m.meta.name='Alpha';saveMeta(m);});
await p.evaluate(async()=>{await createMap('Beta','🍜',true,null,[normP({id:'b1',name:'Noodle',lat:3.2,lng:101.7})]);await createMap('Gamma','☕',true,null,[normP({id:'g1',name:'Cafe',lat:3.3,lng:101.8})]);closeSheet();});
await sleep(3000);
const id=n=>p.evaluate(n=>Object.values(DB.maps).find(m=>m.meta.name===n)?.meta.id,n);
const name=q=>q.evaluate(()=>M().meta.name);
// 1) switch, let everything settle, then close and reopen
await p.evaluate(i=>switchMap(i),await id('Beta'));await sleep(2500);
await p.close();p=await open();await sleep(600);
ok('reopen: the map you had open shows right away',await name(p)==='Beta',await name(p));
await sleep(4000);ok('… and stays after the cloud loads',await name(p)==='Beta',await name(p));
// 2) switch and close the app at once (before the cloud copy is saved)
await p.evaluate(i=>switchMap(i),await id('Gamma'));await sleep(100);
await p.close();p=await open();await sleep(600);
ok('switch then close at once: reopens on that map',await name(p)==='Gamma',await name(p));
await sleep(4000);ok('… and stays after the cloud loads',await name(p)==='Gamma',await name(p));
// 3) and back to the first map
await p.evaluate(i=>switchMap(i),await id('Alpha'));await sleep(100);
await p.close();p=await open();await sleep(5000);
ok('back to the first map, close, reopen: first map',await name(p)==='Alpha',await name(p));
ok('no page errors',!p.errs.length,p.errs);
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
