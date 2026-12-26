// Photos carry the dish's name, like Google Maps; a menu can be marked and comes first; on shared maps friends see it but
// can't change it. Firebase emulator + repo on :8765, plain server on :8766, then: node test/dish-name.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(n,c,x='')=>{console.log((c?'ok   ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
(async()=>{const b=await chromium.launch();const e=[];
const open=async(w,h,lang,cloud)=>{const c=await b.newContext({viewport:{width:w,height:h},isMobile:w<760,hasTouch:w<760,deviceScaleFactor:2,locale:'zh-CN',serviceWorkers:'block'});
 await c.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:cloud?CFG:'window.FIREBASE_CONFIG=null'}));await c.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
 const p=await c.newPage();p.on('pageerror',x=>e.push(x.message));await p.goto(`http://localhost:${cloud?8765:8766}/`);await sleep(cloud?1500:3200);
 if(cloud){await p.waitForFunction(()=>CL.on,null,{timeout:15000});await p.evaluate(()=>CL.auth.signInAnonymously());await p.waitForFunction(()=>CL.user&&M().meta.cloud&&CL.gotMaps,null,{timeout:15000});await sleep(900);}
 await p.evaluate(lang=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang(lang);},lang);return p;};
const fill=p=>p.evaluate(async()=>{await putPlaces([normP({id:'r',name:'巷口麵店',addr:'路 9 號',note:'现金',lat:24.95,lng:121.2,tags:[M().tags[0].id]})]);
 const pic=(h,n)=>new Promise(r=>{const c=document.createElement('canvas');c.width=600;c.height=800;const x=c.getContext('2d');x.fillStyle=`hsl(${h},70%,45%)`;x.fillRect(0,0,600,800);c.toBlob(b=>r(new File([b],n,{type:'image/jpeg'})),'image/jpeg');});
 showPlace('r');await phAddFiles('r',await Promise.all([pic(20,'a.jpg'),pic(120,'b.jpg'),pic(220,'c.jpg')]));await new Promise(r=>setTimeout(r,900));showPlace('r',false);setHalf(false);$('#phw').scrollIntoView({block:'center'});});
const see=p=>p.evaluate(()=>[...document.querySelectorAll('#phs .ptw')].map(x=>x.querySelector('.nm')?.textContent||x.querySelector('.ptn')?.textContent||'date:'+x.querySelector('.d')?.textContent));
await Promise.all([[390,844,'zh-CN'],[320,568,'en'],[1280,800,'zh-TW']].map(async([w,h,lang])=>{const T=`[${w}] `,p=await open(w,h,lang),shot=n=>process.env.SHOT?p.screenshot({path:`${process.env.SHOT}/dn${w}-${n}.png`}):0;await fill(p);
 let r=await see(p);ok(T+'three photos, each asks for a name',r.length===3&&r.every(x=>x.startsWith('＋')),r);await shot(1);
 const big=await p.evaluate(()=>{const a=$('#phs .ptw').getBoundingClientRect(),q=$('#phs .ptn').getBoundingClientRect();return {w:a.width,h:a.height,tap:q.height,side:$('#sheet').scrollWidth<=$('#sheet').clientWidth+1};});ok(T+'big photos, easy to tap, nothing pushed sideways',(w>760||big.w===150)&&big.h>120&&big.tap>=40&&big.side,big);
 if(w<760)await p.evaluate(()=>$('#phs').scrollLeft=170);await sleep(150);const y0=await p.evaluate(()=>$('#sheet').scrollTop);
 await p.click('#phs .ptw:nth-child(2) .ptn');await sleep(400);ok(T+'tapped: the photo and a field, ready to type',await p.evaluate(()=>document.activeElement.id==='dishn'&&!!$('.dishr img').src&&!$('#pv')));await shot(2);
 await p.keyboard.type('餛飩油麵 <b>x</b>');await p.keyboard.press('Enter');await sleep(500);r=await see(p);
 ok(T+'saved: the name is on that photo, as plain text',r[1]==='餛飩油麵 <b>x</b>'&&r[0].startsWith('＋')&&r[2].startsWith('＋'),r);
 const back=await p.evaluate(()=>[$('#sheet').scrollTop,$('#phs').scrollLeft,$('#sheet').classList.contains('half')]);ok(T+'back at the same spot of the card',Math.abs(back[0]-y0)<30&&!back[2]&&(w>760||back[1]>100),{y0,back});
 const th0=await p.evaluate(()=>M().places[0].thumb);
 await p.evaluate(()=>$('#phs').scrollLeft=999);await p.click('#phs .ptw:nth-child(3) .ptn');await sleep(300);await p.click('.dishm');await p.click('#dish .btn.primary');await sleep(500);r=await see(p);
 ok(T+'marked as the menu: comes first, with its label',/^📖 (菜单|菜單|Menu)$/.test(r[0])&&r[2]==='餛飩油麵 <b>x</b>',r);await shot(3);
 ok(T+'the list still shows food, not the menu',await p.evaluate(()=>{const l=PH.r.list;return M().places[0].thumb!==l[0].th&&l.some(x=>x.th===M().places[0].thumb);}));
 await p.click('#phs .ptw:nth-child(2) .ptn');await sleep(300);await p.click('#sheet .x');await sleep(400);ok(T+'✕ goes back to the place, nothing changed',await p.evaluate(()=>openView?.pid==='r')&&(await see(p))[1].startsWith('＋'));
 // full screen
 await p.click('#phs .ptw:nth-child(3) .pt');await sleep(500);ok(T+'full screen shows the name',await p.evaluate(()=>$('#pvcap').value)==='餛飩油麵 <b>x</b>');await shot(4);
 await p.fill('#pvcap','滷肉飯');await p.evaluate(()=>$('#pvcap').blur());await sleep(150);await p.click('#pvmenu');await sleep(200);ok(T+'mark as menu keeps the name',await p.evaluate(()=>$('#pvmenu').classList.contains('on')&&$('#pvcap').value==='滷肉飯'&&PH.r.list[PV.i].cap==='📖 滷肉飯'));
 await p.click('#pvmenu');await sleep(200);await p.evaluate(()=>phClose());await sleep(300);r=await see(p);ok(T+'and taken off again',r.includes('滷肉飯')&&r[0].startsWith('📖'),r);
 // full screen → menu → closed: order and picture still match
 await p.reload();await sleep(3200);await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();showPlace('r');});await p.waitForFunction(()=>document.querySelectorAll('#phs .ptw').length===3,null,{timeout:8000}).catch(()=>{});
 ok(T+'after a restart: the same names, menu first',JSON.stringify(await see(p))===JSON.stringify(r),await see(p));await p.context().close();}));
// shared map
const A=await open(390,844,'zh-CN',true),B=await open(390,844,'zh-CN',true);await fill(A);
const id=await A.evaluate(()=>M().meta.id),u=await B.evaluate(()=>CL.user.uid);await A.evaluate(async u=>{await mapRef(M().meta.id).update({members:firebase.firestore.FieldValue.arrayUnion(u)});},u);
await B.waitForFunction(id=>DB.maps[id]&&CL.gotPlaces[id]&&live(DB.maps[id]).length,id,{timeout:15000});
await A.click('#phs .ptw:nth-child(1) .ptn');await sleep(300);await A.keyboard.type('牛肉麵');await A.click('#dish .btn.primary');await sleep(2000);
await B.evaluate(id=>{switchMap(id);showPlace('r');},id);await B.waitForFunction(()=>document.querySelectorAll('#phs .ptw').length===3,null,{timeout:10000}).catch(()=>{});let r=await see(B);
ok('shared: a friend sees the name; no "+ dish" on photos that are not theirs, the date instead',r[0]==='牛肉麵'&&r[1].startsWith('date:'),r);
await B.evaluate(()=>phView('r',0));await sleep(300);ok('… and cannot change it or mark a menu',await B.evaluate(()=>$('#pvcap').hidden&&$('#pvmenu').hidden&&$('#pvtxt').textContent==='牛肉麵'));await B.evaluate(()=>phClose());
await A.evaluate(()=>{phView('r',1);phMenuCur();phClose();});await sleep(2500);await B.waitForFunction(()=>/📖/.test($('#phs .nm')?.textContent),null,{timeout:8000}).catch(()=>{});r=await see(B);ok('shared: the menu mark reaches the friend, first in the row',r[0]==='📖 菜单'&&r.includes('牛肉麵'),r);
ok('no page errors',!e.length,e);await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})().catch(x=>{console.log('FAIL crash',x.message);process.exit(1);});
