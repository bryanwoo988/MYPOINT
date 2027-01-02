// Backup with photos: one ZIP out, everything back in, each photo at its own place; merge, stop and go on, 6-photo limit,
// ZIPs packed again on a computer, damaged files, old backups, saving one photo.
// Firebase emulator + repo on :8765, plain server on :8766, then: node test/backup.js
const {chromium}=require('playwright');const fs=require('fs'),os=require('os'),path=require('path'),{execFileSync}=require('child_process');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
let fails=0;const ok=(n,c,x='')=>{console.log((c?'ok   ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bk-'));const b=await chromium.launch({args:['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests']});const e=[];
const open=async(cloud,phone=true)=>{const c=await b.newContext({viewport:phone?{width:390,height:844}:{width:1280,height:800},isMobile:phone,hasTouch:phone,locale:'zh-CN',serviceWorkers:'block'});
 await c.route(u=>u.pathname==='/',async r=>{const a=await r.fetch();await r.fulfill({response:a,body:(await a.text()).replace('PH_MAX = 30','PH_MAX = 6')});});   // a full place, with few pictures (30: photos-many.js)

 await c.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:cloud?CFG:'window.FIREBASE_CONFIG=null'}));await c.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
 const p=await c.newPage();p.on('pageerror',x=>e.push(x.message));p.on('dialog',d=>d.accept());await p.goto(`http://localhost:${cloud?8765:8766}/`);await sleep(1500);
 if(cloud){await p.waitForFunction(()=>CL.on,null,{timeout:15000});await p.evaluate(()=>CL.auth.signInAnonymously());await p.waitForFunction(()=>CL.user&&M().meta.cloud&&CL.gotMaps,null,{timeout:15000});await sleep(1000);}
 await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang('zh-CN');window.showSaveFilePicker=undefined;
  window.pic=async(h,n)=>{const c=document.createElement('canvas');c.width=900;c.height=700;const x=c.getContext('2d');for(let i=0;i<300;i++){x.fillStyle=`hsl(${h+i%40},70%,${30+i%40}%)`;x.fillRect(i*37%900,i*53%700,90,70);}return new File([await new Promise(r=>c.toBlob(r,'image/jpeg',.9))],n+'.jpg',{type:'image/jpeg'});};
  // every photo of every place, as a short fingerprint
  window.look=async m=>{const o={};for(const p of live(m)){const l=await phFetch(m,p);o[p.name+'@'+p.lat.toFixed(4)]=await Promise.all(l.map(async x=>x.cap+'|'+x.at+'|'+crc32(new Uint8Array(await x.blob.arrayBuffer()))));}return o;};});return p;};
const fill=p=>p.evaluate(async()=>{M().meta.name='中壢地圖';saveMeta(M());const T=M().tags.map(x=>x.id);
 await putPlaces([normP({id:'a1',name:'金和饭店',lat:24.951,lng:121.22,tags:[T[0]],rating:4,note:'好吃',status:'been'}),normP({id:'a2',name:'同名/店: "A"?',lat:24.952,lng:121.221,tags:[T[1]]}),normP({id:'a3',name:'同名/店: "A"?',lat:24.96,lng:121.23,tags:[T[1]]}),normP({id:'a4',name:'没照片',lat:24.953,lng:121.223})]);
 for(const [id,n] of [['a1',3],['a2',1],['a3',2]])await phAddFiles(id,await Promise.all(Array.from({length:n},(_,i)=>pic(id.charCodeAt(1)*60+i*20,id+i))));
 await new Promise(r=>setTimeout(r,1200));const x=(await phLoad(M(),M().places.find(p=>p.id==='a1')))[0];await(M().meta.cloud?photosRef(M().meta.id).doc(x.id).update({cap:'牛肉面'}):phTx('readwrite',s=>{const g=s.get(x.id);g.onsuccess=()=>s.put({...g.result,cap:'牛肉面'});}));await new Promise(r=>setTimeout(r,500));});
const out=async(p,file)=>{await p.evaluate(()=>{exportAll();return bkOut();});const [d]=await Promise.all([p.waitForEvent('download'),p.click('#sheet .btn.primary')]);await d.saveAs(file);return d.suggestedFilename();};
const pick=async(p,file)=>{await p.evaluate(()=>showRestore());await p.setInputFiles('#bfi',file);await sleep(900);};
const run=async p=>{await p.click('#sheet .btn.primary');await p.waitForFunction(()=>BK?.done,null,{timeout:40000});return p.evaluate(()=>({...BK.done}));};

for(const cloud of process.env.ONLY?[process.env.ONLY==='cloud']:[true,false]){const w=cloud?'[shared] ':'[this phone] ';
 const A=await open(cloud);await fill(A);const before=await A.evaluate(()=>look(M())),zip=path.join(dir,cloud+'.zip');
 const name=await out(A,zip);ok(w+'one ZIP with today\'s date',/^map-notes-backup-\d{4}-\d\d-\d\d\.zip$/.test(name),name);
 const list=execFileSync('python3',['-I','-c','import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print("\\n".join(z.namelist()))',zip]).toString().trim().split('\n');
 ok(w+'other programs can open it: backup.json and 6 photos in folders by map and place',list.length===7&&list[0]==='backup.json'&&list.filter(x=>x.startsWith('photos/中壢地圖/金和饭店/')).length===3,list);
 ok(w+'two places with the same name get their own folder',new Set(list.slice(1).map(x=>x.split('/')[2])).size===3);
 const B=cloud?await open(true):A;await pick(B,zip);
 ok(w+'what is inside is shown first, nothing is changed yet',await B.evaluate(()=>$('#sheet').textContent.includes('6 张照片')&&$('#sheet').textContent.includes('4 个地点')),await B.evaluate(()=>Object.keys(DB.maps).length));
 let r=await run(B);const after=await B.evaluate(()=>look(DB.maps[BK.done.first]));
 ok(w+'restored as a new map: every photo at its own place, same picture, words and date',JSON.stringify(after)===JSON.stringify(before)&&r.photos===6&&r.places===4,{r,after});
 ok(w+'rating, note, status and tags are back too',await B.evaluate(()=>{const m=DB.maps[BK.done.first],p=m.places.find(x=>x.name==='金和饭店');return p.rating===4&&p.note==='好吃'&&p.status==='been'&&p.ph===3&&!!p.thumb&&!!m.tags.find(t=>t.id===p.tags[0]);}));
 if(!cloud)ok(w+'the first map still has its own photos',JSON.stringify(await A.evaluate(()=>look(Object.values(DB.maps)[0])))===JSON.stringify(before));
 await B.click('#sheet .btn.primary');await sleep(900);await B.evaluate(()=>showPlace(M().places.find(x=>x.name==='金和饭店').id));await B.waitForFunction(()=>document.querySelectorAll('#phs .pt:not(.ld) img').length===3,null,{timeout:8000}).catch(()=>{});
 ok(w+'the place\'s album shows them',await B.evaluate(()=>document.querySelectorAll('#phs .pt:not(.ld) img').length)===3);
 // the same file again, merged: nothing twice
 await pick(B,zip);await B.evaluate(()=>{BKI.mode='merge';BKI.to=[M().meta.id];showBkIn();});r=await run(B);ok(w+'merged into the same map again: nothing added twice',r.photos===0&&r.places===0&&r.had===4&&r.hadPh===6,r);
 // changed since: my own words stay, the missing place and photo come back
 await B.evaluate(async()=>{const m=M(),p=m.places.find(x=>x.name==='金和饭店');patchPlace(p.id,{note:'我改的'});removePlace(m.places.find(x=>x.name==='没照片').id);const l=await phLoad(m,p),x=l[0];if(m.meta.cloud)await photosRef(m.meta.id).doc(x.id).delete();else await phTx('readwrite',s=>s.delete(x.id));l.splice(0,1);phSum(m,p.id,[x.id]);await new Promise(r=>setTimeout(r,900));});
 await pick(B,zip);await B.evaluate(()=>{BKI.mode='merge';BKI.to=[M().meta.id];showBkIn();});r=await run(B);
 ok(w+'merge puts back what was missing and keeps my changes',r.photos===1&&r.places===1&&await B.evaluate(()=>M().places.find(x=>x.name==='金和饭店').note==='我改的'&&live(M()).length===4&&M().places.find(x=>x.name==='金和饭店').ph===3),r);
 // no more than six
 await B.evaluate(async()=>{const p=M().places.find(x=>x.name==='金和饭店'),l=await phLoad(M(),p);const gone=l.splice(0);for(const x of gone){if(M().meta.cloud)await photosRef(M().meta.id).doc(x.id).delete();else await phTx('readwrite',s=>s.delete(x.id));}phSum(M(),p.id,gone.map(x=>x.id));await phAddFiles(p.id,await Promise.all([1,2,3,4,5].map(i=>pic(i*50,'n'+i))));await new Promise(r=>setTimeout(r,1200));});
 await pick(B,zip);await B.evaluate(()=>{BKI.mode='merge';BKI.to=[M().meta.id];showBkIn();});r=await run(B);
 ok(w+'a place with 5 photos takes one more, and it says 2 did not fit',r.photos===1&&r.over.length===1&&/金和饭店 \(2\)/.test(r.over[0])&&await B.evaluate(()=>M().places.find(x=>x.name==='金和饭店').ph===6),r);
 // stopped half way, then on
 await B.evaluate(()=>{window._s=phSave;let n=0;phSave=async(m,x)=>{if(++n===3)setTimeout(()=>BK.halt());if(n>=3)await new Promise(r=>setTimeout(r,900));return _s(m,x);};});
 await pick(B,zip);r=await run(B);const maps=await B.evaluate(()=>Object.keys(DB.maps).length);ok(w+'stopped half way: it says so',r.stopped&&r.photos<6,r);await B.evaluate(()=>{phSave=_s;});await sleep(1500);
 await B.click('#sheet .row2 .btn:first-child');await B.waitForFunction(()=>BK?.done&&!BK.done.stopped,null,{timeout:30000});
 ok(w+'going on fills the same map: all photos, none twice',JSON.stringify(await B.evaluate(()=>look(DB.maps[BK.done.first])))===JSON.stringify(before)&&await B.evaluate(()=>Object.keys(DB.maps).length)===maps);
 if(cloud){ // packed again on a computer: compressed, inside a folder; one photo damaged
  const re=path.join(dir,'re.zip'),bad=path.join(dir,'bad.zip');execFileSync('python3',['-I','-c',`
import zipfile,sys
z=zipfile.ZipFile(sys.argv[1])
with zipfile.ZipFile(sys.argv[2],'w',zipfile.ZIP_DEFLATED) as o:
    for n in z.namelist(): o.writestr('My backup/'+n,z.read(n))
    o.writestr('__MACOSX/My backup/._backup.json',b'x')
with zipfile.ZipFile(sys.argv[3],'w') as o:
    k=0
    for n in z.namelist():
        d=z.read(n)
        if n.endswith('.jpg'):
            k+=1
            if k==1: d=b'not a picture'
        o.writestr(n,d)`,zip,re,bad]);
  await pick(B,re);r=await run(B);ok('packed again on a computer: still restores',JSON.stringify(await B.evaluate(()=>look(DB.maps[BK.done.first])))===JSON.stringify(before),r);
  await pick(B,bad);r=await run(B);ok('one unreadable photo: the others come back, and the place is named',r.photos===5&&r.bad.length===1&&!r.stopped,r);
  const n=await B.evaluate(()=>Object.keys(DB.maps).length);for(const [f,t] of [['cut.zip',fs.readFileSync(zip).subarray(0,5000)],['x.zip',Buffer.from('PK nothing')],['x.json',Buffer.from('{"maps":[]}')]]){const q=path.join(dir,f);fs.writeFileSync(q,t);await pick(B,q);}
  ok('broken files: a message, nothing changed',await B.evaluate(()=>$('#toast').textContent)==='文件格式不正确'&&await B.evaluate(()=>Object.keys(DB.maps).length)===n);
  // no connection: photos that can't be fetched are named, not silently left out
  const C=await open(true);await pick(C,zip);await run(C);await C.evaluate(()=>switchMap(BK.done.first));await C.evaluate(()=>{phFetch=async(m,p)=>{if(p.name==='金和饭店')throw new Error('offline');return [];};exportAll();return bkOut();});
  ok('photos that could not be fetched are listed',await C.evaluate(()=>$('#sheet .gq')?.textContent.includes('金和饭店')));await C.context().close();}
 else{ // places only, one map left out, an old backup, one photo
  await A.evaluate(()=>{exportAll();BKO.photos=false;return bkOut();});ok('places only: a small JSON without photos',await A.evaluate(async()=>{const d=JSON.parse(await BK.done.file.text());return /\.json$/.test(BK.done.file.name)&&d.maps.every(m=>!m.photos.length&&m.places.every(p=>!('ph' in p)&&!('thumb' in p)));}));
  await A.evaluate(()=>{exportAll();BKO.off.add(Object.keys(DB.maps)[1]);return bkOut();});ok('a map that is not ticked stays out',await A.evaluate(()=>BK.done.file.size>0&&BK.done.places)===await A.evaluate(()=>Object.values(DB.maps).filter((_,i)=>i!==1).reduce((a,m)=>a+live(m).length,0)));
  const old=path.join(dir,'old.json');fs.writeFileSync(old,JSON.stringify({app:'map-notes',version:1,maps:[{name:'旧',emoji:'🍜',tags:[],places:[{id:'o1',name:'老店',lat:3.1,lng:101.6,ph:3,thumb:'data:image/png;base64,AA',phAt:5}]}]}));
  await A.evaluate(()=>closeSheet());await pick(A,old);r=await run(A);ok('a backup from before still works, and claims no photos it has not got',await A.evaluate(()=>{const m=DB.maps[BK.done.first];return m.meta.name==='旧'&&m.places[0].name==='老店'&&!m.places[0].ph&&!m.places[0].thumb;}),r);
  await A.evaluate(()=>{window.SH=[];navigator.canShare=d=>!!d.files;navigator.share=async d=>{SH.push([d.files[0].name,d.files[0].type,d.files[0].size,Object.keys(d).join()]);};});
  await A.evaluate(async()=>{switchMap(Object.keys(DB.maps)[0]);showPlace('a1');await phLoad(M(),M().places.find(p=>p.id==='a1'));phView('a1',0);});await A.click('#pvs1');await sleep(300);
  ok('full-screen photo: save opens the phone\'s menu with the picture',await A.evaluate(()=>SH.length===1&&/^金和饭店 .*\.jpg$/.test(SH[0][0])&&SH[0][1]==='image/jpeg'&&SH[0][2]>5000),await A.evaluate(()=>SH));
  await A.evaluate(()=>{phClose();exportAll();return bkOut();});const bt=await A.textContent('#sheet .btn.primary');await A.click('#sheet .btn.primary');await sleep(300);ok('a phone: choose where to save, in the phone\'s own menu',bt.includes('选择要存在哪里')&&await A.evaluate(()=>/\.zip$/.test(SH[1]?.[0])&&SH[1][3]==='files'),bt);
  await A.evaluate(()=>{closeSheet();showSettings();});const st=await A.textContent('#sheet');ok('settings: export, import, and Google Maps on its own',st.includes('导出备份')&&st.includes('导入备份')&&st.includes('从 Google 地图导入'));}
 if(B!==A)await B.context().close();await A.context().close();}
ok('no page errors',!e.length,e);await b.close();fs.rmSync(dir,{recursive:true});console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})().catch(x=>{console.log('FAIL crash',x.message);process.exit(1);});
