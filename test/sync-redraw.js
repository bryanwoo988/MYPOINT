// Signed in: the server answers each edit several times. What really changed shows at once; nothing else is redrawn
// (a redraw under your finger can swallow a tap, and closes the opening hours you just unfolded).
// Firebase emulator + repo on :8765, then: node test/sync-redraw.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
let fails=0;const ok=(n,c,x='')=>{console.log((c?'ok   ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();const e=[];const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN',serviceWorkers:'block'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:CFG}));await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
const p=await ctx.newPage();p.on('pageerror',x=>e.push(x.message));
const ready=async()=>{await p.waitForFunction(()=>CL.user&&M().meta.cloud&&CL.gotMaps&&CL.gotPlaces[M().meta.id],null,{timeout:20000});await sleep(1200);await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();
  window.C={sheet:0,render:0};for(const k of ['sheet','render']){const o=eval(k);const w=function(...a){C[k]++;return o.apply(this,a);};Object.assign(w,o);eval(k+'=w');}});};
await p.goto('http://localhost:8765/');await p.waitForFunction(()=>typeof CL!=='undefined'&&CL.on,null,{timeout:15000});await sleep(500);await p.evaluate(()=>CL.auth.signInAnonymously());await ready();
await p.evaluate(async()=>{const T=M().tags.map(x=>x.id);await putPlaces(Array.from({length:40},(_,i)=>normP({id:'q'+i,name:'地点 '+i,lat:24.95+(i%8)*.0009,lng:121.22+(i/8|0)*.0011,tags:[T[i%3]]})));map.setView([24.953,121.222],16,{animate:false});});await sleep(1500);
const run=async(js,ms=1800)=>{await p.evaluate(()=>{C.sheet=C.render=0;});await p.evaluate(js);await sleep(ms);return p.evaluate(()=>({...C}));};
const srv=id=>p.evaluate(async id=>{const d=await placesRef(M().meta.id).doc(id).get({source:'server'});return d.exists?d.data():null;},id);
await p.evaluate(()=>showPlace('q3'));await sleep(1200);let c=await run(()=>quick('q3','rating',4));
ok('a star: the card is drawn once, the star is on the server',c.sheet===1&&c.render===1&&(await srv('q3')).rating===4,c);
c=await run(()=>{const s=$('#sheet .foot');s.dataset.mine='1';return placesRef(M().meta.id).doc('q3').update({rating:4});});
ok('a write that changes nothing: the card is left alone',c.sheet===0&&await p.evaluate(()=>$('#sheet .foot').dataset.mine==='1'),c);
c=await run(()=>placesRef(M().meta.id).doc('q3').update({note:'朋友写的',rating:2}));
ok('a friend changes the open place: it shows, drawn once',c.sheet===1&&await p.evaluate(()=>$('#sheet .note')?.textContent==='朋友写的'&&M().places.find(x=>x.id==='q3').rating===2),c);
c=await run(()=>placesRef(M().meta.id).doc('new1').set(clean(normP({id:'new1',name:'朋友加的',lat:24.9525,lng:121.2215}))));
ok('a friend adds a place: it is on the map and counted',await p.evaluate(()=>PINS.has('new1')&&$('#count').textContent==='41'),c);
c=await run(()=>placesRef(M().meta.id).doc('new1').delete());
ok('a friend removes it for good: gone',await p.evaluate(()=>!PINS.has('new1')&&$('#count').textContent==='40'),c);
await p.evaluate(()=>{closeSheet();showList();});await sleep(600);c=await run(()=>placesRef(M().meta.id).doc('q5').update({name:'改了名'}));
ok('the list is open: the new name shows, drawn once',c.sheet===1&&await p.evaluate(()=>$('#ls').textContent.includes('改了名')),c);
c=await run(()=>mapRef(M().meta.id).update({name:'新地图名'}));ok('the map is renamed: shown on top',await p.evaluate(()=>$('#mapName').textContent==='新地图名')&&c.render<=2,c);
c=await run(()=>mapRef(M().meta.id).update({name:'新地图名'}));ok('… the same name again: nothing drawn',c.render===0,c);
await p.evaluate(()=>closeSheet());c=await run(()=>removePlace('q6'));ok('deleting: gone at once and marked on the server',await p.evaluate(()=>!PINS.has('q6'))&&!!(await srv('q6')).deleted,c);
// an edit the server refuses goes back to what the server has
c=await run(()=>{const o=M().places.find(x=>x.id==='q8');Object.assign(o,{rating:5});return placesRef(M().meta.id).doc('q8').update({rating:3});});
ok('the server\'s value wins over this phone\'s',await p.evaluate(()=>M().places.find(x=>x.id==='q8').rating===3),c);
c=await run(()=>{PREFS.glow='white';savePrefs();});ok('settings: saved with the account, drawn once',c.render===1&&await p.evaluate(async()=>(await CL.db.collection('users').doc(CL.user.uid).get({source:'server'})).data().glow==='white'),c);
await p.reload();await p.waitForFunction(()=>typeof CL!=='undefined'&&CL.on,null,{timeout:15000});await ready();
ok('opened again: everything is there',await p.evaluate(()=>live(M()).length===39&&M().places.find(x=>x.id==='q3').note==='朋友写的'&&PREFS.glow==='white'));
ok('no page errors',!e.length,e);await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
