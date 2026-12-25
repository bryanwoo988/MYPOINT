// Editing: one pin; moved → "new position", grey "was here", distance, put back; after saving five seconds to undo.
// Repo on :8766. node test/move-place.js  SHOT=dir
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms)),SHOT=process.env.SHOT;let F=0;
const ok=(n,c,x='')=>{if(!c)F++;console.log((c?'ok   ':'FAIL ')+n,x===''?'':JSON.stringify(x));};
(async()=>{const b=await chromium.launch();
await Promise.all([[402,874,true,'zh-CN'],[320,568,true,'en'],[1280,800,false,'zh-TW']].map(async([w,h,touch,lang])=>{const D=w+'px: ';
const ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:SHOT?2:1,isMobile:touch,hasTouch:touch,locale:lang,serviceWorkers:'block'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
await ctx.addInitScript(l=>localStorage.setItem('mapnote.lang',l),lang);
const p=await ctx.newPage();p.on('pageerror',e=>ok(D+'page error',false,e.message));await p.goto('http://localhost:8766/');await p.waitForFunction(()=>!$('#splash'),null,{timeout:9000});
await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();const T=M().tags;putPlaces([normP({id:'a',name:'金和饭店',lat:3.09905,lng:102.22003,tags:[T[0].id],status:'been',rating:5,note:'干捞面',addr:'x'}),normP({id:'b',name:'同一点',lat:3.09905,lng:102.22003,tags:[T[1].id],addr:'x'})]);map.setView([3.09905,102.22003],18,{animate:false});showPlace('a');editPlace('a');});await sleep(900);
const st=()=>p.evaluate(()=>({pins:[...document.querySelectorAll('.mk')].map(e=>e.className+':'+(e.querySelector('em,.ptag')?.textContent||'')),bar:$('#f-moved')&&!$('#f-moved').hidden?$('#f-moved').innerText:'',saved:[M().places.find(x=>x.id==='a').lat,M().places.find(x=>x.id==='a').lng],form:FORM&&[FORM.lat,FORM.lng]}));
let r=await st();ok(D+'editing: the place has one pin with its name; the other one stays',r.pins.length===2&&r.pins.filter(x=>x.includes('金和饭店')).length===1&&!r.bar,r.pins);
// tap the map
const pt=await p.evaluate(()=>{const q=draft.getElement().getBoundingClientRect(),W=$('#map').getBoundingClientRect(),sh=$('#sheet').getBoundingClientRect();return {x:q.x+19+70,y:Math.min(q.y+42+30,innerWidth<760?sh.top-14:1e9)};});
touch?await p.touchscreen.tap(pt.x,pt.y):await p.mouse.click(pt.x,pt.y);await sleep(400);r=await st();
const W={'zh-CN':['新位置','原来的位置','位置已移动'],'zh-TW':['新位置','原來的位置','位置已移動'],en:['New position','Was here','Moved']}[lang];
ok(D+'moved: "new position", grey "was here", how far, nothing saved yet',r.pins.some(x=>x.endsWith(':'+W[0]))&&r.pins.some(x=>x.includes('was')&&x.endsWith(W[1]))&&r.bar.includes(W[2])&&/\d/.test(r.bar)&&await p.evaluate(()=>!$('#f-hint').offsetHeight)&&r.saved[0]===3.09905,r);
if(SHOT)await p.screenshot({path:`${SHOT}/move-${w}.png`});
const fit=await p.evaluate(()=>{const x=$('#f-moved button').getBoundingClientRect(),s=$('#sheet').getBoundingClientRect(),q=$('#f-moved');return {h:Math.round(x.height),in:x.right<=s.right-8,over:q.scrollWidth>q.clientWidth+1};});ok(D+'the button is big enough and inside the panel',fit.h>=40&&fit.in&&!fit.over,fit);
// type a new name, put the position back: the name stays
await p.evaluate(()=>{$('#f-name').value='新名字';});await p.click('#f-moved button');await sleep(500);r=await st();
ok(D+'put back: original position, typed name kept, no grey pin',r.form[0]===3.09905&&r.form[1]===102.22003&&!r.bar&&!r.pins.some(x=>x.includes('was'))&&await p.evaluate(()=>$('#f-name').value==='新名字'),r.pins);
// drag it, then save
const q=await p.evaluate(()=>{const r=draft.getElement().getBoundingClientRect();return {x:r.x+19,y:r.y+15};});
await p.mouse.move(q.x,q.y);await p.mouse.down();await p.mouse.move(q.x-40,q.y+12,{steps:6});r=await st();ok(D+'while dragging it already says so',!!r.bar,r.bar);await p.mouse.up();await sleep(300);
if(SHOT)await p.screenshot({path:`${SHOT}/drag-${w}.png`});
await p.evaluate(()=>$('#f-save').click());const t0=Date.now();await sleep(500);r=await st();
ok(D+'saved: moved, renamed, no leftovers on the map',r.saved[1]<102.22003&&r.pins.length===2&&!r.pins.some(x=>x.includes('was')||x.includes(W[0])),r);
if(SHOT)await p.screenshot({path:`${SHOT}/saved-${w}.png`});
const to=await p.evaluate(()=>{const r=$('#toast').getBoundingClientRect(),b=$('#toast button')?.getBoundingClientRect();const e=b&&document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);const c=document.createRange();c.selectNode($('#toast').firstChild);const tx=c.getBoundingClientRect(),sh=$('#sheet').getBoundingClientRect();return {row:Math.abs(tx.y+tx.height/2-b.y-b.height/2)<6,clear:innerWidth>=760||r.bottom<=sh.top+2,on:$('#toast').classList.contains('on'),b:!!e&&e===$('#toast button'),in:r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight};});ok(D+'"saved" with Undo, in view and tappable',to.on&&to.b&&to.in&&to.row&&to.clear,to);
await sleep(Math.max(0,4300-(Date.now()-t0)));ok(D+'still there after 4.3 s',await p.evaluate(()=>$('#toast').classList.contains('on')));
await p.click('#toast button');await sleep(500);r=await st();const nm=await p.evaluate(()=>{const x=M().places.find(x=>x.id==='a');return [x.name,x.rating,x.note,x.status];});
ok(D+'undo: position, name and the rest as before',r.saved.join()==='3.09905,102.22003'&&nm.join()==='金和饭店,5,干捞面,been',[r.saved,nm]);
// not used: gone after five seconds. Saving without a change: no undo
await p.evaluate(()=>{editPlace('a');});await sleep(400);await p.evaluate(()=>$('#f-save').click());await sleep(200);ok(D+'nothing changed: plain "saved"',await p.evaluate(()=>!$('#toast button')));
await p.evaluate(()=>{editPlace('a');$('#f-note').value='x';$('#f-save').click();});await sleep(5400);ok(D+'undo goes away after 5 s',await p.evaluate(()=>!$('#toast').classList.contains('on')));
// cancelled: nothing moved, both pins back
await p.evaluate(()=>{editPlace('a');map.fire('click',{latlng:L.latLng(3.0985,102.2205)});});await sleep(300);await p.evaluate(()=>{closeSheet();map.setView([3.09905,102.22003],18,{animate:false});});await sleep(400);r=await st();
ok(D+'cancelled: as it was, both pins there',r.saved[0]===3.09905&&r.pins.length===2&&!r.pins.some(x=>x.includes('was')),r.pins);
// adding: a bare point has nothing to go back to
await p.evaluate(()=>{editForm({lat:3.1,lng:102.22,name:''});map.fire('click',{latlng:L.latLng(3.1002,102.2203)});});await sleep(300);ok(D+'new point on the map: no "was here"',await p.evaluate(()=>$('#f-moved').hidden&&!document.querySelector('.mk.was')));
await ctx.close();}));
await b.close();console.log(F?F+' FAILED':'ALL PASSED');process.exit(F?1:0);})();
