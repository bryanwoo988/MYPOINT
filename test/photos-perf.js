// Photo housekeeping that keeps the app light: only the last few places' photos stay in memory; tiny pictures are
// kept out of the phone's small key-value storage (and come back after a restart); a shared map's photos are not
// downloaded again when nothing changed, but are when a friend changed something.
// Firebase emulator + repo on :8765, plain server on :8766, then: node test/photos-perf.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();const e=[];
const mk=await b.newPage();
const B64=await mk.evaluate(()=>{const c=document.createElement('canvas');c.width=1600;c.height=1200;const x=c.getContext('2d');
  for(let i=0;i<800;i++){x.fillStyle=`hsl(${(i*37)%360},70%,${30+(i*13)%50}%)`;x.fillRect((i*271)%1600,(i*173)%1200,120,90);}return c.toDataURL('image/jpeg',.9).split(',')[1];});
await mk.close();
const open=async(cfg,port)=>{const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN',serviceWorkers:'block'});
  await c.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:cfg}));
  const q=await c.newPage();q.on('pageerror',x=>e.push(x.message));q.on('dialog',d=>d.accept());
  await q.goto('http://localhost:'+port+'/');await sleep(2500);await q.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang('zh-CN');});return q;};
// add k photos to a place straight through the app's own code (as picking them would)
const add=(p,pid,k)=>p.evaluate(async([b64,pid,k])=>{const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
  await phAddFiles(pid,Array.from({length:k},(_,i)=>new File([bin],i+'.jpg',{type:'image/jpeg'})));},[B64,pid,k]);

/* ---------- on this phone ---------- */
let p=await open('window.FIREBASE_CONFIG=null',8766);
await p.evaluate(()=>{const L=[];for(let i=0;i<14;i++)L.push(normP({id:'p'+i,name:'Place '+i,lat:3.1+i/1000,lng:101.6}));putPlaces(L);});
for(let i=0;i<14;i++){await p.evaluate(i=>showPlace('p'+i),i);await add(p,'p'+i,2);}
await sleep(500);
let st=await p.evaluate(()=>({held:Object.keys(PH).length,open:!!PH[openView?.pid],thumbs:M().places.filter(x=>x.thumb).length}));
ok('photos of 14 places opened: only the last 8 stay in memory (the open one included)',st.held<=8&&st.open,st);
ok('… every place still has its tiny picture for the list',st.thumbs===14,st);
await p.evaluate(()=>showPlace('p0'));await p.waitForFunction(()=>document.querySelectorAll('#phs .pt img[decoding="async"]').length===2,null,{timeout:8000}).catch(()=>{});
ok('a place whose photos were let go shows them again when opened',await p.evaluate(()=>document.querySelectorAll('#phs .pt:not(.add):not(.ld):not(.wait)').length)===2);
st=await p.evaluate(()=>{const raw=localStorage.getItem(LKEY);return {thumbInStorage:raw.includes('data:image'),kb:Math.round(raw.length*2/1024)};});
ok('the phone\'s small storage holds no tiny pictures',!st.thumbInStorage,st);
await p.reload();await sleep(3000);
await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();showList();});await sleep(800);
st=await p.evaluate(()=>({thumbs:M().places.filter(x=>x.thumb).length,imgs:document.querySelectorAll('#ls img.lth').length}));
ok('after a restart the list shows the tiny pictures again (from the stored photos)',st.thumbs===14&&st.imgs===14,st);
// the viewer: only the picture shown and its neighbours are decoded now
await p.evaluate(()=>{closeSheet();showPlace('p3');});await add(p,'p3',4);await sleep(300);
await p.evaluate(()=>phView('p3',0));await sleep(300);
ok('full screen: pictures far from the one shown wait until you get near',await p.evaluate(()=>[...document.querySelectorAll('#pv img')].map(i=>i.loading==='lazy'?'L':'E').join(''))==='EELLLL');
await p.evaluate(()=>phClose());
ok('no page errors (phone)',!e.length,e);
await p.context().close();

/* ---------- a shared map: no second download when nothing changed ---------- */
const signIn=(q,u,n)=>q.evaluate(([u,n])=>CL.auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({sub:u,email:u+'@ex.com',name:n,email_verified:true}))),[u,n]);
const T=Date.now().toString(36);
const A=await open(CFG,8765);await signIn(A,'ra'+T,'Ann');
await A.waitForFunction(()=>Object.values(DB.maps).some(m=>m.meta.cloud&&!m.meta.pending),null,{timeout:15000});await sleep(1500);
const mapId=await A.evaluate(async()=>{const m=Object.values(DB.maps).find(m=>m.meta.cloud);DB.cur=m.meta.id;await putPlaces([normP({id:'mc',name:'McDonalds',lat:3.1,lng:101.6})]);showPlace('mc');return m.meta.id;});
await add(A,'mc',2);await sleep(2000);
// count reads that go to the server
await A.evaluate(()=>{window.SRV=0;const o=firebase.firestore.Query.prototype.get;firebase.firestore.Query.prototype.get=function(opt){if(!opt||opt.source!=='cache')SRV++;return o.call(this,opt);};});
await A.evaluate(()=>{closeSheet();phForget('mc');showPlace('mc');});await A.waitForFunction(()=>PH.mc?.list.length===2,null,{timeout:8000}).catch(()=>{});
const first=await A.evaluate(()=>SRV);
await A.evaluate(()=>{closeSheet();phForget('mc');showPlace('mc');});await A.waitForFunction(()=>PH.mc?.list.length===2,null,{timeout:8000}).catch(()=>{});
const second=await A.evaluate(()=>SRV)-first;
ok('opened again, nothing changed: the photos come from the phone\'s copy (no download)',second===0&&await A.evaluate(()=>PH.mc.list.length)===2,{first,second});
// a friend changes the words: Ann's phone fetches again and sees them
const B=await open(CFG,8765);await signIn(B,'rb'+T,'Ben');await sleep(2500);
const bUid=await B.evaluate(()=>CL.user.uid);
await A.evaluate(([id,u])=>mapRef(id).update({members:firebase.firestore.FieldValue.arrayUnion(u),[`memberInfo.${u}`]:{name:'Ben',photo:''}}),[mapId,bUid]);
await B.waitForFunction(id=>DB.maps[id]?.places.some(x=>x.id==='mc'&&x.ph===2),mapId,{timeout:15000});
await B.evaluate(id=>{DB.cur=id;render();showPlace('mc');},mapId);await B.waitForFunction(()=>PH.mc?.list.length===2,null,{timeout:10000}).catch(()=>{});
await add(B,'mc',1);await sleep(300);
await B.evaluate(()=>phView('mc',0));await sleep(200);await B.fill('#pvcap','好吃');await B.evaluate(()=>$('#pvcap').blur());await sleep(2500);
await A.evaluate(()=>closeSheet());await sleep(200);
await A.evaluate(()=>showPlace('mc'));await A.waitForFunction(()=>PH.mc?.list.length===3,null,{timeout:10000}).catch(()=>{});
st=await A.evaluate(()=>({n:PH.mc?.list.length,cap:PH.mc?.list.map(x=>x.cap).join('|')}));
ok('a friend added one and wrote a few words: Ann sees both (fetched again)',st.n===3&&/好吃/.test(st.cap),st);
ok('no page errors',!e.length,e);
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
