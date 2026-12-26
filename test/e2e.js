const {chromium}=require('playwright');
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const RUN=Date.now().toString(36);const ok=(name,cond,extra='')=>{console.log((cond?'PASS ':'FAIL ')+name+(extra?'  '+JSON.stringify(extra):''));if(!cond)fails++;};
(async()=>{const b=await chromium.launch();
 async function open(url='http://localhost:8765/',opts={},pre){
  const ctx=await b.newContext({viewport:{width:390,height:844},locale:'zh-CN',acceptDownloads:true,...opts});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:CFG}));
  const p=await ctx.newPage();p.ctx=ctx;p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  if(pre){await p.goto(url);await p.evaluate(pre);}
  await p.goto(url);await p.waitForFunction(()=>typeof CL!=='undefined'&&CL.on,null,{timeout:15000});return p;}
 const google=(p,n,u)=>p.evaluate(([n,u])=>CL.auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({sub:u,email:u+'@ex.com',name:n,email_verified:true}))),[n,u+RUN]);
 const err=(p,fn,arg)=>p.evaluate(async([src,a])=>{try{await (eval(src))(a);return 'ALLOWED'}catch(e){return /permission/i.test(e.code+e.message)?'denied':'ERR '+e.code+' '+e.message}},[fn.toString(),arg]);

 // ---------- setup ----------
 const A=await open();await google(A,'Alice','alice');await sleep(2500);
 const mapId=await A.evaluate(()=>DB.cur);
 await A.evaluate(()=>{putPlaces([normP({id:'p1',name:'Village Park',lat:3.15,lng:101.6,tags:['food']}),normP({id:'p2',name:'Jalan Alor',lat:3.14,lng:101.7,tags:['food']})]);});await sleep(1500);
 const code=await A.evaluate(()=>M().meta.joinCode);
 ok('owner got a first cloud map with invite code',!!code && await A.evaluate(()=>M().meta.cloud),code);
 const B=await open();await google(B,'Bob','bob');await sleep(1500);
 await B.evaluate(c=>{setPendingJoin(c);handleJoin()},code);await sleep(2500);
 ok('friend joined by code and sees places',(await B.evaluate(id=>live(DB.maps[id]||{places:[]}).length,mapId))===2);
 const G=await open(`http://localhost:8765/#join=${code}`);await sleep(1500);await G.click('.wcard .wbtn.gst');await G.fill('#w-name','Guest');await G.click('#w-go');await sleep(3500);
 ok('guest joined via link',(await G.evaluate(()=>M().meta.id))===mapId);
 const gUid=await G.evaluate(()=>CL.user.uid), aUid=await A.evaluate(()=>CL.user.uid), bUid=await B.evaluate(()=>CL.user.uid);

 // ---------- concurrent edits don't overwrite each other ----------
 await Promise.all([A.evaluate(()=>patchPlace('p1',{rating:5})), B.evaluate(id=>{DB.cur=id;patchPlace('p1',{note:'必吃'})},mapId)]);await sleep(2000);
 const p1=await A.evaluate(()=>M().places.find(p=>p.id==='p1'));
 ok('two people editing different fields: both kept',p1.rating===5&&p1.note==='必吃',{rating:p1.rating,note:p1.note});

 // ---------- soft delete, trash, undo ----------
 await B.evaluate(()=>removePlace('p2'));await sleep(1500);
 ok('friend delete → hidden for owner',!(await A.evaluate(()=>live(M()).some(p=>p.id==='p2'))));
 ok('… but kept in trash with who deleted it',await A.evaluate(()=>{const p=M().places.find(p=>p.id==='p2');return p&&p.deleted&&p.deletedBy==='Bob'}));
 await A.evaluate(()=>showTrash());await sleep(300);await A.screenshot({path:'/tmp/claude-0/test/f-trash.png'});
 await A.evaluate(()=>restorePlace('p2'));await sleep(1500);
 ok('owner restores → friend sees it again',await B.evaluate(()=>live(M()).some(p=>p.id==='p2')));
 await B.evaluate(()=>removePlace('p2'));await sleep(300);
 await B.click('#toast button');await sleep(1200);
 ok('undo button right after delete',await B.evaluate(()=>live(M()).some(p=>p.id==='p2')));

 // ---------- rules: what a member must NOT be able to do ----------
 ok('member cannot hard-delete a place',(await err(B,id=>CL.db.collection('maps').doc(id).collection('places').doc('p1').delete(),mapId))==='denied');
 ok('member cannot remove the owner',(await err(B,([id,u])=>CL.db.collection('maps').doc(id).update({members:firebase.firestore.FieldValue.arrayRemove(u)}),[mapId,aUid]))==='denied');
 ok('member cannot kick another member',(await err(B,([id,u])=>CL.db.collection('maps').doc(id).update({members:firebase.firestore.FieldValue.arrayRemove(u)}),[mapId,gUid]))==='denied');
 ok('member cannot take ownership',(await err(B,([id,u])=>CL.db.collection('maps').doc(id).update({owner:u}),[mapId,bUid]))==='denied');
 ok('member cannot delete the map',(await err(B,id=>CL.db.collection('maps').doc(id).delete(),mapId))==='denied');
 const X=await open();await google(X,'Mallory','mallory');await sleep(1500);
 ok('stranger cannot read map',(await err(X,id=>CL.db.collection('maps').doc(id).get(),mapId))==='denied');
 ok('stranger cannot read places',(await err(X,id=>CL.db.collection('maps').doc(id).collection('places').get(),mapId))==='denied');
 ok('stranger cannot join with wrong code',(await err(X,id=>CL.db.collection('maps').doc(id).update({members:firebase.firestore.FieldValue.arrayUnion(CL.user.uid),lastJoinCode:'WRONG1'}),mapId))==='denied');
 ok('stranger cannot list invite codes',(await err(X,()=>CL.db.collection('codes').get()))==='denied');

 // ---------- malicious content from a member is neutralized ----------
 await B.evaluate(id=>{const r=CL.db.collection('maps').doc(id);
   r.update({tags:[{id:"x');window.__x1=1;('",name:'<img src=x onerror="window.__x2=1">',emoji:'<img src=x onerror="window.__x3=1">',color:'red;" onmouseover="window.__x4=1'}]});
   r.collection('places').doc('evil').set({id:"e');window.__x5=1;('",name:'<b>x</b>',lat:3.1,lng:101.6,tags:[],gurl:'javascript:window.__x6=1',note:'<script>window.__x7=1</script>'});},mapId);
 await sleep(2000);
 await A.evaluate(()=>{render();showList();});await sleep(300);
 await A.evaluate(()=>{const p=M().places.find(p=>p.name==='<b>x</b>');showPlace(p.id)});await sleep(300);
 const hrefInfo=await A.$eval('.acts a',a=>a.getAttribute('href'));
 ok('no script ran from hostile data',await A.evaluate(()=>!window.__x1&&!window.__x2&&!window.__x3&&!window.__x4&&!window.__x5&&!window.__x6&&!window.__x7));
 ok('javascript: link replaced by a Google search',hrefInfo.startsWith('https://www.google.com/'),hrefInfo);
 await B.evaluate(id=>CL.db.collection('maps').doc(id).update({tags:defaultTags()}),mapId);await sleep(800);

 // ---------- membership management ----------
 await A.evaluate(([id,u])=>kick(id,u),[mapId,gUid]);await sleep(2000);
 ok('owner can remove a member',!(await G.evaluate(id=>!!DB.maps[id],mapId)));
 await B.evaluate(id=>leaveMap(id),mapId);await sleep(1500);
 ok('member can leave',!(await A.evaluate(id=>DB.maps[id].meta.members,mapId)).includes(bUid));
 await B.evaluate(c=>{setPendingJoin(c);handleJoin()},code);await sleep(2500);
 await A.evaluate(id=>leaveMap(id),mapId);await sleep(2000);
 const after=await B.evaluate(id=>DB.maps[id]&&{owner:DB.maps[id].meta.owner,members:DB.maps[id].meta.members,places:live(DB.maps[id]).length},mapId);
 ok('owner leaving hands the map to a friend, data kept',after&&after.owner===bUid&&after.places>=2,after);

 // ---------- offline ----------
 await B.ctx.setOffline(true);await B.evaluate(()=>dispatchEvent(new Event('offline')));
 await B.evaluate(id=>{DB.cur=id;putPlace(normP({id:'off1',name:'Offline add',lat:3.2,lng:101.6,tags:[]}))},mapId);await sleep(500);
 ok('offline banner shown',(await B.$eval('#sync',x=>x.classList.contains('on')&&x.textContent)) ,await B.$eval('#sync',x=>x.textContent));
 await B.ctx.setOffline(false);await B.evaluate(()=>dispatchEvent(new Event('online')));await sleep(4000);
 ok('offline edit synced after reconnect',await B.evaluate(id=>CL.db.collection('maps').doc(id).collection('places').doc('off1').get({source:'server'}).then(d=>d.exists),mapId));
 ok('banner hidden again',!(await B.$eval('#sync',x=>x.classList.contains('on'))));

 // ---------- local → cloud keeps the local copy until saved ----------
 const C=await open('http://localhost:8765/',{},()=>localStorage.setItem('mapnote.v2',JSON.stringify({cur:'L',home:null,maps:{L:{meta:{id:'L',name:'本机',emoji:'🍜',cloud:false},tags:[{id:'food',emoji:'🍜',color:'#f0563a',name:''}],places:[{id:'l1',name:'本机店',lat:3.1,lng:101.6,tags:['food']}]}}})));
 await google(C,'Carol','carol');await sleep(4000);
 const cs=await C.evaluate(()=>({maps:Object.values(DB.maps).map(m=>m.meta.name+(m.meta.cloud?'☁':'📱')),local:JSON.parse(localStorage.getItem('mapnote.v2')).maps}));
 ok('local map moved to cloud, local copy removed after confirm',cs.maps.join()==='本机☁'&&!cs.local.L,cs);

 // ---------- backup export / import ----------
 const [dl]=await Promise.all([A.waitForEvent('download').catch(()=>null),B.evaluate(()=>{exportAll();BKO.photos=false;window.showSaveFilePicker=null;return bkOut().then(()=>saveFile(BK.done.file))})]).catch(()=>[null]);
 const [d2]=await Promise.all([B.waitForEvent('download'),B.evaluate(()=>{exportAll();BKO.photos=false;window.showSaveFilePicker=null;return bkOut().then(()=>saveFile(BK.done.file))})]);
 const path=await d2.path();const backup=JSON.parse(require('fs').readFileSync(path,'utf8'));
 ok('export all contains maps+places',backup.maps.some(m=>m.places.length>=2),{maps:backup.maps.length});
 const D=await open();await google(D,'Dan','dan');await sleep(2500);
 await D.evaluate(async t=>{const f=new File([t],'b.json');await importFile(f);await bkIn()},JSON.stringify(backup));await sleep(2500);
 ok('import backup restores as cloud maps',await D.evaluate(()=>Object.values(DB.maps).filter(m=>m.meta.cloud&&live(m).length>=2).length>=1));

 // ---------- UI bits ----------
 await A.evaluate(()=>showAdd());await sleep(300);
 ok('search box is sticky',(await A.$eval('.qsticky',x=>getComputedStyle(x).position))==='sticky');
 for(const L of ['zh-CN','en','zh-TW']){await A.evaluate(l=>setLang(l),L);await sleep(200);const f=await A.evaluate(()=>{const e=document.getElementById('mapName');return [e.textContent,e.scrollWidth<=e.clientWidth]});ok('top bar map name fits ('+L+')',f[1],f);}

 // ---------- trash purge after 30 days ----------
 await B.evaluate(id=>CL.db.collection('maps').doc(id).collection('places').doc('off1').update({deleted:true,deletedAt:Date.now()-31*864e5}),mapId);await sleep(2500);
 ok('trash older than 30 days purged',!(await B.evaluate(id=>CL.db.collection('maps').doc(id).collection('places').doc('off1').get({source:'server'}).then(d=>d.exists),mapId)));

 // ---------- bulk changes on a shared map: one batch, friends see them ----------
 await A.evaluate(()=>createMap('Bulk','🍜',true));await sleep(2000);
 const bulkId=await A.evaluate(()=>DB.cur), bulkCode=await A.evaluate(()=>M().meta.joinCode);
 await B.evaluate(c=>{setPendingJoin(c);handleJoin()},bulkCode);await sleep(2500);
 await A.evaluate(()=>putPlaces([normP({id:'bk1',name:'Bulk 1',lat:3.15,lng:101.6,tags:['food']}),normP({id:'bk2',name:'Bulk 2',lat:3.15,lng:101.6,tags:['food']})]));await sleep(1500);
 const mapIdBulk=bulkId;
 await A.evaluate(()=>patchMany([['bk1',{status:'been',tags:['cafe']}],['bk2',{status:'been',tags:['cafe']}]]));await sleep(2000);
 ok('bulk change reaches a friend',await B.evaluate(id=>['bk1','bk2'].every(x=>{const p=DB.maps[id].places.find(q=>q.id===x);return p&&p.status==='been'&&p.tags.join()==='cafe';}),mapIdBulk));
 ok('… with who changed it',await B.evaluate(id=>DB.maps[id].places.find(q=>q.id==='bk1').updatedBy==='Alice',mapIdBulk));
 ok('… and nothing left "syncing"',!(await A.evaluate(()=>pending())));

 // ---------- opening the app / signing back in: maps show at once from the phone's copy ----------
 await A.evaluate(()=>{const id=Object.keys(DB.maps).find(k=>DB.maps[k].meta.cloud&&live(DB.maps[k]).length);switchMap(id);});await sleep(1500);
 const aCount=await A.evaluate(()=>live(M()).length), aName=await A.evaluate(()=>M().meta.name);
 await A.ctx.route('**/vendor/firebase-*',async r=>{await sleep(2500);r.continue();});   // Firebase slow to start
 // (the app keeps Firebase on the phone since v79; drop that copy so it really has to come slowly)
 await A.evaluate(()=>caches.keys().then(ks=>Promise.all(ks.map(k=>caches.open(k).then(c=>c.keys().then(rs=>Promise.all(rs.filter(r=>/firebase-/.test(r.url)).map(r=>c.delete(r)))))))));
 await A.reload({waitUntil:'domcontentloaded'});await sleep(400);
 const early=await A.evaluate(()=>({user:!!CL.user,n:live(M()).length,cloud:M().meta.cloud,sub:$('#mapSub').textContent}));
 ok('reopening: places show before Firebase has even started',!early.user&&early.cloud&&early.n===aCount,early);
 await A.waitForFunction(()=>CL.fresh,null,{timeout:20000});await A.ctx.unroute('**/vendor/firebase-*');
 ok('… then the cloud takes over (same places)',await A.evaluate(n=>live(M()).length===n&&!M().meta.cached,aCount));
 ok('editing works once connected',await A.evaluate(()=>{const p=live(M())[0];patchPlace(p.id,{rating:4});return M().places.find(x=>x.id===p.id).rating===4;}));
 // a phone that has never had this account: "Loading your maps…", never an empty "0 places · this device"
 const F2=await open();await F2.ctx.route(/127\.0\.0\.1:8080/,async r=>{await sleep(1500);r.continue().catch(()=>{});});
 google(F2,'Alice','alice');await F2.waitForFunction(()=>!!CL.user,null,{timeout:15000});await sleep(150);
 const ld=await F2.evaluate(()=>({name:$('#mapName').textContent,sub:$('#mapSub').textContent,spin:$('#mapEmoji').classList.contains('spin')}));
 ok('new phone: shows "loading your maps" while they come',/载入|Loading/.test(ld.name+ld.sub)&&ld.spin&&!/0 个地点|0 places/.test(ld.sub),ld);
 await F2.waitForFunction(()=>CL.fresh&&Object.values(DB.maps).some(m=>m.meta.cloud&&live(m).length),null,{timeout:20000});await sleep(1500);
 ok('… then the maps arrive',await F2.evaluate(()=>!$('#mapEmoji').classList.contains('spin')&&/\d+ (个地点|places)/.test($("#mapSub").textContent)));
 // signing out and back in on the same phone: instant
 await F2.evaluate(()=>CL.auth.signOut());await sleep(1000);await F2.ctx.unroute(/127\.0\.0\.1:8080/);
 await F2.ctx.route(/127\.0\.0\.1:8080/,async r=>{await sleep(2000);r.continue().catch(()=>{});});
 google(F2,'Alice','alice');await F2.waitForFunction(()=>!!CL.user,null,{timeout:15000});await sleep(100);
 ok('sign out → sign in again: maps are there right away',await F2.evaluate(()=>Object.values(DB.maps).some(m=>m.meta.cloud&&live(m).length)));
 F2.ctx.unroute(/127\.0\.0\.1:8080/);

 const all=[A,B,G,X,C,D,F2].flatMap(p=>p.errs);ok('no JS errors',all.length===0,all);
 console.log(fails?`\n${fails} FAILED`:'\nALL PASSED');await b.close();})().catch(e=>{console.error(e);process.exit(1)});
