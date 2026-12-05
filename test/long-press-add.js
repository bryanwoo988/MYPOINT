// Long-press the map to add a place (phone): the form opens from the bottom and stays there, whole, when the app
// focuses the name by itself (iPhone shows no keyboard then). Tapping the name box moves it to the top for typing.
// Serve repo on :8766, then: node test/long-press-add.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'en',serviceWorkers:'block'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
const p=await ctx.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));
await p.goto('http://localhost:8766/');await sleep(3500);await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();});
const S=()=>p.evaluate(()=>{const r=$('#sheet').getBoundingClientRect(),h=document.documentElement.classList;
  return {top:Math.round(r.top),bot:Math.round(r.bottom),typing:h.contains('typing'),focus:document.activeElement?.id,save:!!$('#sheet .btn.primary, #f-save')};});
await p.evaluate(()=>map.fire('contextmenu',{latlng:map.getCenter()}));   // what a long press on the map fires
await sleep(1200);
let s=await S();
ok('long-press: Add place form is open',await p.evaluate(()=>!!$('#f-name')),s);
ok('… the name box got focus by itself',s.focus==='f-name',s);
ok('… but the form stays at the bottom (no keyboard came), not squeezed into the top half',!s.typing&&s.bot>=842&&s.top>844*0.3,s);
// you tap the name box: the keyboard comes, the form goes to the top
const clicks=()=>p.evaluate(()=>{const c=window.CK||[];window.CK=[];return c;});
await p.evaluate(()=>{window.CK=[];document.addEventListener('click',e=>CK.push(e.target.id||e.target.className||e.target.tagName),true);});
await p.tap('#f-name');await sleep(600);s=await S();
ok('tap the name box: form moves to the top for typing',s.typing&&s.top<80,s);
let ck=await clicks();ok('… and the tap itself lands on the box, not on the map under it after the move',ck.length&&ck.every(x=>x==='f-name')&&s.focus==='f-name',ck);
await p.evaluate(()=>{$('#f-name').blur();document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));});await sleep(400);s=await S();
ok('done typing: back at the bottom',!s.typing&&s.bot>=842,s);
// a box that wasn't focused yet (the note): tap it, the tap lands on it, then the form moves up
await p.tap('#f-note');await sleep(600);s=await S();ck=await clicks();
ok('tap the note box: tap lands on it, form moves to the top',s.typing&&s.top<80&&s.focus==='f-note'&&ck.every(x=>x==='f-note'),[s,ck]);
await p.evaluate(()=>{$('#f-note').blur();});await sleep(400);
// the phone reports the keyboard for a box focused by the app (Android): goes to the top too
await p.evaluate(()=>{closeSheet();editForm({lat:3.1,lng:101.6,name:''});});await sleep(900);
await p.evaluate(()=>{document.documentElement.classList.add('kb');window.typingNow();});await sleep(200);s=await S();
ok('keyboard reported for the auto-focused box: form at the top',s.typing&&s.top<80,s);
// a long press never starts selecting text (iPhone): the map's "Map data" line, panel titles, buttons; but what you
// type, and a place's address and notes (to copy), stay selectable
const us=await p.evaluate(()=>{const u=el=>el?getComputedStyle(el).userSelect||getComputedStyle(el).webkitUserSelect:'(none found)';
  editForm({lat:3.1,lng:101.6,name:''});
  const r={attribution:u($('.leaflet-control-attribution')),map:u($('#map')),title:u($('#sheet h3')),button:u($('#sheet .btn')),nameBox:u($('#f-name')),noteBox:u($('#f-note'))};
  closeSheet();putPlaces([normP({id:'cp',name:'Copy me',lat:3.1,lng:101.6,addr:'12 Jalan Test',note:'ask for the set lunch'})]);showPlace('cp');
  r.addr=u($('#sheet .addr'));r.note=u($('#sheet .note'));r.placeName=u($('#sheet h2'));return r;});
ok('long press can\'t select the map\'s "Map data", titles or buttons',us.attribution==='none'&&us.map==='none'&&us.title==='none'&&us.button==='none',us);
ok('… but typed text, a place\'s address and notes can still be selected (copy)',us.nameBox!=='none'&&us.noteBox!=='none'&&us.addr!=='none'&&us.note!=='none',us);
ok('no page errors',!e.length,e);
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
