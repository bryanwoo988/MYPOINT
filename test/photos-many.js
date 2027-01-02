// Up to 30 photos per place: the first six are fetched, the rest when swiped to; "See all"; two people adding at once; an
// older version of the app adding or removing some; space per map in Settings.
// Firebase emulator + repo on :8765, then: node test/photos-many.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(n,c,x='')=>{console.log((c?'ok   ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
(async()=>{const b=await chromium.launch(),e=[];
const open=async(w=390,h=844)=>{const c=await b.newContext({viewport:{width:w,height:h},isMobile:w<760,hasTouch:w<760,deviceScaleFactor:2,locale:'zh-CN',serviceWorkers:'block'});
 await c.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:CFG}));await c.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
 const p=await c.newPage();p.on('pageerror',x=>e.push(x.message));await p.goto('http://localhost:8765/');await p.waitForFunction(()=>CL.on,null,{timeout:15000});await p.evaluate(()=>CL.auth.signInAnonymously());
 await p.waitForFunction(()=>CL.user&&M().meta.cloud&&CL.gotMaps,null,{timeout:15000});await sleep(700);await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang('zh-CN');
  window.pic=(n,h=n*13)=>new Promise(r=>{const c=document.createElement('canvas');c.width=300;c.height=400;const x=c.getContext('2d');x.fillStyle=`hsl(${h%360},60%,45%)`;x.fillRect(0,0,300,400);x.fillStyle='#fff';x.font='120px sans-serif';x.fillText(n,80,240);c.toBlob(b=>r(new File([b],n+'.jpg',{type:'image/jpeg'})),'image/jpeg');});});return p;};
const A=await open(),B=await open(),D=await open(1280,800);const shot=(p,n)=>process.env.SHOT?p.screenshot({path:`${process.env.SHOT}/pm-${n}.png`}):0;
const st=p=>p.evaluate(()=>({n:PH.r?.list.length,have:PH.r?.list.filter(x=>!x.later).length,ph:M().places.find(x=>x.id==='r').ph,phx:Object.keys(M().places.find(x=>x.id==='r').phx||{}).length,order:PH.r?.list.every((x,i,a)=>!i||phIsMenu(a[i-1])>phIsMenu(x)||phIsMenu(a[i-1])===phIsMenu(x)&&a[i-1].at>=x.at)}));
const id=await A.evaluate(()=>M().meta.id),us=await Promise.all([B,D].map(p=>p.evaluate(()=>CL.user.uid)));
await A.evaluate(async us=>{await putPlaces([normP({id:'r',name:'巷口麵店',lat:24.95,lng:121.2,tags:[M().tags[0].id]})]);await mapRef(M().meta.id).update({members:firebase.firestore.FieldValue.arrayUnion(...us)});},us);
const add=(p,a,n)=>p.evaluate(async([a,n])=>{await phAddFiles('r',await Promise.all(Array.from({length:n},(_,i)=>pic(a+i))));},[a,n]);
await A.evaluate(()=>showPlace('r'));await add(A,1,6);await sleep(300);let s=await st(A);ok('six: as before, no list, no "see all"',s.n===6&&s.phx===0&&!(await A.$('.phall')),s);
await add(A,7,12);await A.waitForFunction(()=>M().places.find(x=>x.id==='r').ph===18,null,{timeout:8000}).catch(()=>{});s=await st(A);ok('18 photos on one place',s.n===18&&s.ph===18&&s.phx===18&&s.order,s);
await A.evaluate(()=>{const l=PH.r.list;phSetCap(M(),'r',l[17],'📖 ');phSetCap(M(),'r',l[10],'📖 饮料');phSetCap(M(),'r',l[3],'牛肉面');phSort(l);phRedraw('r');});await sleep(1200);
for(const p of [B,D]){await p.waitForFunction(id=>DB.maps[id]&&CL.gotPlaces[id]&&live(DB.maps[id])[0]?.ph===18,id,{timeout:15000});}
// a friend opens it: only six are fetched
await B.evaluate(id=>{window.GOT=[];const f=phFetchSome;phFetchSome=async(m,p,ids)=>{GOT.push(ids.length);await new Promise(r=>setTimeout(r,500));return f(m,p,ids);};const g=phFetch;phFetch=(m,p)=>{GOT.push('all');return g(m,p);};switchMap(id);showPlace('r');showPlace('r',false);refreshSheet();setHalf(false);},id).catch(x=>e.push(x.message));
await B.waitForFunction(()=>PH.r?.list.length===18,null,{timeout:10000});await sleep(500);s=await st(B);let g=await B.evaluate(()=>GOT);
ok('friend: first six only',s.have===6&&JSON.stringify(g)==='[6]'&&s.order,{s,g});
ok('menus first, then the newest',await B.evaluate(()=>{const l=PH.r.list;return phIsMenu(l[0])&&phIsMenu(l[1])&&!phIsMenu(l[2])&&l[2].at===Math.max(...l.map(x=>x.at));}));
await B.evaluate(()=>$('#phw').scrollIntoView({block:'center'}));await shot(B,'card');
for(let i=0;i<8;i++){await B.evaluate(()=>$('#phs').scrollLeft+=450);await sleep(250);}await sleep(500);s=await st(B);ok('swiped to the end: the rest came',s.have===18,s);
ok('still at the end of the row, all pictures drawn',await B.evaluate(()=>$('#phs').scrollLeft>2000&&document.querySelectorAll('#phs img').length===18&&!document.querySelector('#phs .ld')));
// see all
await B.evaluate(()=>{phForget('r');showPlace('r');setHalf(false);});await B.waitForFunction(()=>document.querySelectorAll('#phs img').length===6,null,{timeout:8000});await B.click('.phall');await sleep(900);
let r=await B.evaluate(()=>({t:$('#sheet h3').textContent,h:[...document.querySelectorAll('#phg .phl')].map(x=>x.textContent),cols:getComputedStyle($('#phg .pg')).gridTemplateColumns.split(' ').length,side:$('#sheet').scrollWidth<=$('#sheet').clientWidth+1,x:$('#sheet .x').getBoundingClientRect().height}));
ok('see all: title, menus and dishes',r.t.startsWith('照片 · 18')&&r.h[0]==='📖 菜单 · 2'&&r.h[1]==='菜色 · 16'&&r.cols===3&&r.side,r);await shot(B,'all');
for(let i=0;i<6;i++){await B.evaluate(()=>$('#sheet').scrollTop+=400);await sleep(200);}await sleep(500);ok('scrolled down: all there',(await st(B)).have===18&&!(await B.$('#phg .ld')));
await B.evaluate(()=>{$('#phg .pg:last-child .ptw:last-child .pt').click();});await sleep(300);ok('a photo opens full screen',await B.evaluate(()=>$('#pvn').textContent==='18 / 18'));await B.evaluate(()=>phClose());await sleep(200);
ok('closed: back in "see all"',await B.evaluate(()=>!!$('#phg')&&$('#sheet').scrollTop>100));await B.click('#sheet .x');await sleep(300);ok('✕: back at the place, not the map',await B.evaluate(()=>openView?.pid==='r'&&!!$('#phw')&&!$('#phg')));
// full screen swiping into ones not fetched yet
await B.evaluate(()=>{phForget('r');showPlace('r');});await B.waitForFunction(()=>document.querySelectorAll('#phs img').length===6,null,{timeout:8000});await B.evaluate(()=>phView('r',5));
for(let i=0;i<6;i++){await B.evaluate(()=>{const s=$('#pvs');s.scrollTo({left:(PV.i+1)*s.firstElementChild.offsetWidth,behavior:'instant'});});await sleep(350);}
r=await B.evaluate(()=>({i:PV.i,img:!!$('#pvs').children[PV.i].querySelector('img')?.naturalWidth,m:$('#pvm').textContent}));ok('full screen: swiping on fetches them',r.i===11&&r.img&&/加的/.test(r.m),r);await B.evaluate(()=>phClose());
// add from "see all"; name one there
await A.evaluate(()=>phAll('r'));await sleep(300);await add(A,30,1);await sleep(300);ok('added from "see all": stays there',await A.evaluate(()=>!!$('#phg')&&$('#sheet h3').textContent.startsWith('照片 · 19')));
await A.click('#phg .ptn >> nth=0');await sleep(300);await A.keyboard.type('新菜');await A.keyboard.press('Enter');await sleep(400);ok('named from "see all": back there',await A.evaluate(()=>!!$('#phg')&&$('#phg').textContent.includes('新菜')));
// two people at the same moment
await B.waitForFunction(()=>M().places.find(x=>x.id==='r').ph===19,null,{timeout:8000});await B.evaluate(()=>showPlace('r'));await sleep(900);
await Promise.all([add(A,40,2),add(B,50,2)]);await sleep(2500);for(const p of [A,B])await p.evaluate(()=>{phForget('r');showPlace('r');});await sleep(1200);s=[await st(A),await st(B)];ok('both added at once: nobody\'s is lost',s.every(x=>x.n===23&&x.phx===23),s);
// an older version: writes only the count, and removes without telling the list
await A.evaluate(async()=>{const m=M(),f=PH.r.list.find(x=>!x.later&&!phIsMenu(x));await photosRef(m.meta.id).doc(f.id).delete();await placesRef(m.meta.id).doc('r').update({ph:22,phAt:Date.now()});});await sleep(900);
await B.evaluate(()=>{phForget('r');showPlace('r');});await sleep(1500);s=await st(B);ok('older app removed one: put right',s.n===22&&s.phx===22&&s.ph===22,s);
await A.evaluate(async()=>{const m=M(),f=await pic(77),i=await phShrink(f);await phSave(m,{id:'old1',pid:'r',cap:'',at:Date.now(),by:CL.user.uid,byName:'A',...i});await placesRef(m.meta.id).doc('r').update({ph:23,phAt:Date.now()});});await sleep(900);
await B.evaluate(()=>{phForget('r');showPlace('r');});await sleep(1500);s=await st(B);ok('older app added one: shown and put right',s.n===23&&s.phx===23,s);
// a made-up id can't get into the page
await A.evaluate(async()=>{await placesRef(M().meta.id).doc('r').update({phAt:Date.now(),[`phx`]:{...M().places.find(x=>x.id==='r').phx,"x');alert(1)//":5}});});await sleep(700);await B.evaluate(()=>{phForget('r');showPlace('r');});await sleep(900);ok('odd ids are ignored',await B.evaluate(()=>PH.r.list.length===23&&!$('#sheet').innerHTML.includes('alert(1)')));
// limit, delete
await A.evaluate(()=>{phForget('r');showPlace('r');});await sleep(900);await add(A,60,9);await sleep(800);s=await st(A);ok('30 is the most',s.n===30&&!(await A.$('#phw .phadd')),s);
await A.evaluate(()=>{window.confirm=()=>true;const i=PH.r.list.findIndex(x=>!phIsMenu(x));phView('r',i);phDelCur();phClose();});await sleep(800);s=await st(A);ok('deleted one: 29 and room again',s.n===29&&s.ph===29&&!!(await A.$('#phw .phadd')),s);
// computer
await D.evaluate(id=>{switchMap(id);showPlace('r');},id);await D.waitForFunction(()=>document.querySelectorAll('#phs img').length>=6,null,{timeout:9000});await sleep(500);r=await D.evaluate(()=>({seen:[...document.querySelectorAll('#phs .ptw,#phs .ld')].filter(x=>x.offsetWidth).length,have:PH.r.list.filter(x=>!x.later).length}));ok('computer: six, and "see all"',r.seen===6&&r.have===6&&!!(await D.$('.phall')),r);
await D.evaluate(()=>$('#phw').scrollIntoView());await shot(D,'pc');await D.click('.phall');await sleep(900);await shot(D,'pcall');
// settings
await B.evaluate(()=>{showSettings();$('#phsp').scrollIntoView({block:'center'});});await sleep(300);r=await B.evaluate(()=>$('#phsp').textContent);ok('settings: each map, no "left"',/照片 29 张/.test(r)&&/约 5 MB/.test(r)&&/还没有照片|不到/.test(r)&&!/剩/.test(r),r);await shot(B,'set');
// backup has them all
r=await B.evaluate(async()=>{const m=M(),l=await phFetch(m,m.places.find(x=>x.id==='r'));return [l.length,'phx' in bareP(m.places[0])];});ok('a backup still gets every photo',r[0]===29&&!r[1],r);
ok('no errors',!e.length,e);await b.close();console.log(fails?fails+' FAILED':'ALL OK');process.exit(fails?1:0);})().catch(x=>{console.log('FAIL',x.message);process.exit(1);});
