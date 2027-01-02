// Photos on a place: shrunk on the phone, shown on the card and in the list, opened full screen, a few words,
// deleted; kept on the phone for a local map (IndexedDB) and in the cloud for a shared one (with its rules).
// Firebase emulator + repo on :8765, plain server on :8766, then: node test/photos.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch({args:['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests']});
// a big, detailed "camera" picture (3000 x 2000) made in a page
const mk=await b.newPage();
const big=Buffer.from((await mk.evaluate(()=>{const c=document.createElement('canvas');c.width=3000;c.height=2000;const x=c.getContext('2d');
  for(let i=0;i<4000;i++){x.fillStyle=`hsl(${(i*37)%360},70%,${30+(i*13)%50}%)`;x.fillRect((i*271)%3000,(i*173)%2000,90,70);}return c.toDataURL('image/jpeg',.95);})).split(',')[1],'base64');
await mk.close();
const pick=async(p,files)=>{const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.click('#phs .pt.add, #phw .phadd')]);await fc.setFiles(files);};
const jpg=n=>({name:n+'.jpg',mimeType:'image/jpeg',buffer:big});
const tiles=p=>p.evaluate(()=>document.querySelectorAll('#phs .pt:not(.add):not(.ld):not(.wait)').length);
const toastTxt=p=>p.evaluate(()=>$('#toast').classList.contains('on')?$('#toast').textContent:'');

/* ---------- a map kept on this phone ---------- */
let ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN',serviceWorkers:'block'});
 await ctx.route(u=>u.pathname==='/',async r=>{const a=await r.fetch();await r.fulfill({response:a,body:(await a.text()).replace('PH_MAX = 30','PH_MAX = 6')});});   // a full place, with few pictures (30: photos-many.js)

await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
let p=await ctx.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));p.on('dialog',d=>d.accept());
await p.goto('http://localhost:8766/');await sleep(2500);
await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang('zh-CN');
  putPlaces([normP({id:'mc',name:'McDonalds',lat:3.1073,lng:101.4567,status:'been'}),normP({id:'x2',name:'Other',lat:3.11,lng:101.46})]);showPlace('mc');});await sleep(600);
ok('card: a "加照片" tile, no photos yet',await p.evaluate(()=>!!$('#phw .add,#phw .phadd')&&/加照片/.test($('#phs').textContent))&&await tiles(p)===0);
await p.evaluate(()=>{window.SAW=0;new MutationObserver(()=>{if(document.querySelector('#phs .pt.wait'))SAW++;}).observe($('#sheet'),{childList:true,subtree:true});});
await pick(p,[jpg('burger')]);await p.waitForFunction(()=>document.querySelectorAll('#phs .pt:not(.add):not(.wait)').length===1,null,{timeout:15000});await sleep(300);
ok('while the picture is being made ready: a turning "处理中…" tile, gone when it is done',await p.evaluate(()=>SAW>0&&!document.querySelector('#phs .pt.wait')),await p.evaluate(()=>SAW));
let st=await p.evaluate(async()=>{const pl=M().places.find(x=>x.id==='mc'),x=PH.mc.list[0];const im=new Image();im.src=x.url;await im.decode();
  return {ph:pl.ph,thumb:(pl.thumb||'').slice(0,23),thLen:(pl.thumb||'').length,size:x.blob.size,w:im.naturalWidth,h:im.naturalHeight,type:x.blob.type};});
ok('one photo on the card; the place knows (count + tiny picture)',st.ph===1&&st.thumb==='data:image/jpeg;base64,'&&st.thLen<6000,st);
ok('shrunk: long side 1200 px, under 280 KB, JPEG (3000x2000 came in at '+Math.round(big.length/1024)+' KB)',st.w===1200&&st.h===800&&st.size<=280000&&st.type==='image/jpeg',st);
ok('the tile asks for the dish\'s name',/菜名/.test(await p.evaluate(()=>$('#phs .ptn').textContent)));
// full screen + a few words
await p.click('#phs .pt:not(.add)');await sleep(300);
ok('tap: opens full screen',await p.evaluate(()=>!!$('#pv')&&$('#pv img').naturalWidth===1200));
if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/r-view0.png'});await p.fill('#pvcap','大麦克套餐');await p.evaluate(()=>$('#pvcap').blur());await sleep(300);
await p.click('#pv .pvb');await sleep(300);
ok('closed; the words are kept',await p.evaluate(()=>!$('#pv')&&PH.mc.list[0].cap==='大麦克套餐'));
// stays after closing and opening the app again
await p.reload();await sleep(2500);await p.evaluate(()=>showPlace('mc'));
await p.waitForFunction(()=>document.querySelectorAll('#phs .pt:not(.add):not(.ld)').length===1,null,{timeout:8000}).catch(()=>{});
ok('after reopening the app: photo and words are still there',await tiles(p)===1&&await p.evaluate(()=>PH.mc?.list[0]?.cap==='大麦克套餐'));
// the list shows the tiny picture
await p.evaluate(()=>{closeSheet();showList();});await sleep(500);
ok('list: the place with a photo shows a small picture, the other one none',await p.evaluate(()=>{const it=[...document.querySelectorAll('#ls .item')];return it.find(x=>/McDonalds/.test(x.textContent)).querySelector('img.lth')&&!it.find(x=>/Other/.test(x.textContent)).querySelector('img.lth');}));
// at most 6
await p.evaluate(()=>showPlace('mc'));await sleep(500);
await pick(p,[1,2,3,4,5,6,7].map(i=>jpg('f'+i)));
await p.waitForFunction(()=>document.querySelectorAll('#phs .pt:not(.add):not(.wait)').length===6&&!document.querySelector('#phs .pt.wait'),null,{timeout:30000}).catch(()=>{});await sleep(300);
ok('7 more picked: stops at 6, says so, and the add tile is gone',await tiles(p)===6&&await p.evaluate(()=>!$('#phw .add,#phw .phadd')&&M().places.find(x=>x.id==='mc').ph===6));
// swipe to the next, delete it
if(process.env.SHOT){await p.evaluate(()=>{const s=$('#sheet');s.scrollTop=s.scrollHeight;});await sleep(300);await p.screenshot({path:process.env.SHOT+'/r-card.png'});}await p.click('#phs .ptw:nth-child(2) .pt');await sleep(300);if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/r-view.png'});
ok('opens on the one tapped (2 / 6)',await p.evaluate(()=>$('#pvn').textContent)==='2 / 6');
await p.click('#pvd');await sleep(500);
ok('delete: 5 left, still looking at photos',await p.evaluate(()=>PH.mc.list.length===5&&!!$('#pv')&&M().places.find(x=>x.id==='mc').ph===5));
await p.keyboard.press('Escape');await sleep(300);
ok('Esc closes; the card shows 5 and the add tile is back',await p.evaluate(()=>!$('#pv'))&&await tiles(p)===5&&await p.evaluate(()=>!!$('#phw .add,#phw .phadd')));
// not a picture
await pick(p,[{name:'notes.txt',mimeType:'text/plain',buffer:Buffer.from('hello')}]);await sleep(800);
ok('a file that is not a picture: told so, nothing added',/不是可用的图片/.test(await toastTxt(p))&&await tiles(p)===5,await toastTxt(p));
// could not be stored: taken back
await p.evaluate(()=>{window.phSave=()=>Promise.reject({code:'permission-denied'});});
await pick(p,[jpg('no')]);await sleep(2500);
ok('cannot be stored (rules not updated): taken back, and says why',await tiles(p)===5&&/还没开通/.test(await toastTxt(p))&&await p.evaluate(()=>M().places.find(x=>x.id==='mc').ph===5),await toastTxt(p));
ok('no page errors (local)',!e.length,e);
await ctx.close();

/* ---------- a shared map (cloud) ---------- */
const open=async()=>{const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN',serviceWorkers:'block'});
 await c.route(u=>u.pathname==='/',async r=>{const a=await r.fetch();await r.fulfill({response:a,body:(await a.text()).replace('PH_MAX = 30','PH_MAX = 6')});});   // a full place, with few pictures (30: photos-many.js)
  await c.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:CFG}));
  const q=await c.newPage();q.on('pageerror',x=>e.push(x.message));q.on('dialog',d=>d.accept());
  await q.goto('http://localhost:8765/');await q.waitForFunction(()=>typeof CL!=='undefined'&&CL.on,null,{timeout:15000});await q.evaluate(()=>setLang('zh-CN'));return q;};
const signIn=(q,u,name)=>q.evaluate(([u,name])=>CL.auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({sub:u,email:u+'@ex.com',name,email_verified:true}))),[u,name]);
const T=Date.now().toString(36);
const A=await open();await signIn(A,'pa'+T,'Ann');
await A.waitForFunction(()=>Object.values(DB.maps).some(m=>m.meta.cloud&&!m.meta.pending),null,{timeout:15000});await sleep(1500);
const mapId=await A.evaluate(async()=>{const m=Object.values(DB.maps).find(m=>m.meta.cloud);DB.cur=m.meta.id;await putPlaces([normP({id:'mc',name:'McDonalds',lat:3.1073,lng:101.4567})]);showPlace('mc');return m.meta.id;});await sleep(600);
await pick(A,[jpg('burger')]);await A.waitForFunction(()=>document.querySelectorAll('#phs .pt:not(.add)').length===1,null,{timeout:15000});await sleep(1500);
let sv=await A.evaluate(async id=>{const q=await photosRef(id).get({source:'server'});const d=q.docs[0]?.data();const pl=(await placesRef(id).doc('mc').get({source:'server'})).data();
  return {n:q.size,bytes:d?.data.toUint8Array().length,by:d?.by===CL.user.uid,name:d?.byName,ph:pl.ph,thumb:!!pl.thumb};},mapId);
ok('cloud: the photo is on the server (small), and the place carries count + tiny picture',sv.n===1&&sv.bytes>1000&&sv.bytes<=280000&&sv.by&&sv.ph===1&&sv.thumb,sv);
// a friend in the map sees it; a stranger does not
const B=await open();await signIn(B,'pb'+T,'Ben');await sleep(2500);
const bUid=await B.evaluate(()=>CL.user.uid);
ok('someone not in the map cannot read its photos',await B.evaluate(id=>photosRef(id).get({source:'server'}).then(()=>false,x=>x.code==='permission-denied'),mapId));
await A.evaluate(([id,u])=>mapRef(id).update({members:firebase.firestore.FieldValue.arrayUnion(u),[`memberInfo.${u}`]:{name:'Ben',photo:''}}),[mapId,bUid]);
await B.waitForFunction(id=>!!DB.maps[id]&&DB.maps[id].places.some(x=>x.id==='mc'&&x.ph===1),mapId,{timeout:15000});
await B.evaluate(id=>{DB.cur=id;render();showPlace('mc');},mapId);
await B.waitForFunction(()=>document.querySelectorAll('#phs .pt:not(.add):not(.ld)').length===1,null,{timeout:10000}).catch(()=>{});
ok('a friend in the map sees the photo on the card',await tiles(B)===1);
await B.click('#phs .pt:not(.add)');await sleep(400);
ok('… full screen says who added it; the friend cannot change the words or delete it',await B.evaluate(()=>/Ann 加的/.test($('#pvm').textContent)&&$('#pvcap').hidden&&$('#pvd').hidden),await B.evaluate(()=>$('#pvm').textContent));
const pid=await B.evaluate(()=>PH.mc.list[0].id);
ok('rules: the friend cannot delete or reword it behind the app either',await B.evaluate(async([id,pid])=>{const r=photosRef(id).doc(pid);
  const a=await r.delete().then(()=>'ok',x=>x.code),c=await r.update({cap:'x'}).then(()=>'ok',x=>x.code);return a==='permission-denied'&&c==='permission-denied';},[mapId,pid]));
ok('rules: a photo that is too big, or in someone else\'s name, is refused',await B.evaluate(async([id])=>{const Bl=firebase.firestore.Blob,base={pid:'mc',th:'',cap:'',at:1,byName:'Ben',w:1,h:1};
  const big=await photosRef(id).doc('big').set({...base,by:CL.user.uid,data:Bl.fromUint8Array(new Uint8Array(400000))}).then(()=>'ok',x=>x.code);
  const fake=await photosRef(id).doc('fake').set({...base,by:'someone',data:Bl.fromUint8Array(new Uint8Array(10))}).then(()=>'ok',x=>x.code);return big==='permission-denied'&&fake==='permission-denied';},[mapId]));
await B.keyboard.press('Escape');await sleep(200);
// the friend adds one too; Ann (owner) sees both and may delete the friend's
await pick(B,[jpg('fries')]);await B.waitForFunction(()=>document.querySelectorAll('#phs .pt:not(.add)').length===2,null,{timeout:15000});await sleep(2000);
await A.waitForFunction(()=>M().places.find(x=>x.id==='mc')?.ph===2,null,{timeout:10000}).catch(()=>{});
await A.evaluate(()=>showPlace('mc'));
await A.waitForFunction(()=>document.querySelectorAll('#phs .pt:not(.add):not(.ld)').length===2,null,{timeout:10000}).catch(()=>{});
ok('the owner sees the friend\'s new photo too (2)',await tiles(A)===2);
await A.click('#phs .pt:not(.add)');await sleep(400);   // newest first = Ben's
ok('the owner may delete a friend\'s photo, but not reword it',await A.evaluate(()=>/Ben 加的/.test($('#pvm').textContent)&&!$('#pvd').hidden&&$('#pvcap').hidden));
await A.click('#pvd');await sleep(2000);
sv=await A.evaluate(async id=>({n:(await photosRef(id).get({source:'server'})).size,ph:(await placesRef(id).doc('mc').get({source:'server'})).data().ph}),mapId);
ok('deleted on the server; the place says 1',sv.n===1&&sv.ph===1,sv);
// slow network: the place's new count reaches Ann before the friend's photo does
await A.evaluate(()=>closeSheet());
await B.evaluate(async id=>{await placesRef(id).doc('mc').update({ph:2,phAt:Date.now()});},mapId);
await A.waitForFunction(()=>M().places.find(x=>x.id==='mc')?.ph===2,null,{timeout:10000});await A.evaluate(()=>showPlace('mc'));await sleep(700);
await B.evaluate(async id=>{const h=(await photosRef(id).get()).docs[0].data();await photosRef(id).doc('late').set({...h,cap:'',at:Date.now(),by:CL.user.uid,byName:'Ben'});},mapId);
await A.waitForFunction(()=>document.querySelectorAll('#phs .pt:not(.add):not(.ld)').length>0,null,{timeout:10000}).catch(()=>{});
ok('a photo that arrives after its count is not missed',await tiles(A)===2,await tiles(A));
await B.evaluate(async id=>{await photosRef(id).doc('late').delete();await placesRef(id).doc('mc').update({ph:1,phAt:Date.now()+1});},mapId);
await A.waitForFunction(()=>M().places.find(x=>x.id==='mc')?.ph===1,null,{timeout:10000});await sleep(500);
// deleting the whole map takes the photos with it
await A.evaluate(()=>{$('#pv')?.remove();PV=null;});
await A.evaluate(id=>{deleteMap(id);},mapId);await A.fill('#askw','CONFIRM TO DELETE');await A.click('#asky');await sleep(3000);
ok('deleting the map removes its photos',await A.evaluate(id=>photosRef(id).get({source:'server'}).then(q=>q.size,x=>x.code),mapId).then(x=>x===0||x==='permission-denied'));
ok('no page errors',!e.length,e);
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
