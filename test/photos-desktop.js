// Photos on a computer (mouse + keyboard, no touch): rows instead of sideways scrolling, arrows, click beside the
// picture to close, drop files on the place, paste a picture. Also the housekeeping: editing a place keeps its
// photos, the trash and deleting a map clear them, and uploading a phone-only map takes them to the cloud.
// Firebase emulator + repo on :8765, plain server on :8766, then: node test/photos-desktop.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch({args:['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests']});
const mk=await b.newPage();
const B64=await mk.evaluate(()=>{const c=document.createElement('canvas');c.width=1600;c.height=1200;const x=c.getContext('2d');
  for(let i=0;i<600;i++){x.fillStyle=`hsl(${(i*37)%360},70%,${30+(i*13)%50}%)`;x.fillRect((i*271)%1600,(i*173)%1200,160,120);}return c.toDataURL('image/jpeg',.9).split(',')[1];});
await mk.close();const big=Buffer.from(B64,'base64');
const jpg=n=>({name:n+'.jpg',mimeType:'image/jpeg',buffer:big});
const pick=async(p,files)=>{const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.click('#phs .pt.add, #phw .phadd')]);await fc.setFiles(files);};
const n=p=>p.evaluate(()=>document.querySelectorAll('#phs .pt:not(.add):not(.ld):not(.wait)').length);
const until=(p,k)=>p.waitForFunction(k=>document.querySelectorAll('#phs .pt:not(.add):not(.ld):not(.wait)').length===k&&!document.querySelector('#phs .pt.wait'),k,{timeout:30000}).catch(()=>{});
const toastTxt=p=>p.evaluate(()=>$('#toast').classList.contains('on')?$('#toast').textContent:'');
const e=[];
const open=async(cfg,port)=>{const c=await b.newContext({viewport:{width:1280,height:800},locale:'zh-TW',serviceWorkers:'block'});
 await c.route(u=>u.pathname==='/',async r=>{const a=await r.fetch();await r.fulfill({response:a,body:(await a.text()).replace('PH_MAX = 30','PH_MAX = 6')});});   // a full place, with few pictures (30: photos-many.js)
  await c.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:cfg}));
  const q=await c.newPage();q.on('pageerror',x=>e.push(x.message));q.on('dialog',d=>d.accept());
  await q.goto('http://localhost:'+port+'/');await sleep(2500);return q;};

/* ---------- on a computer, map kept on this device ---------- */
let p=await open('window.FIREBASE_CONFIG=null',8766);
await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang('zh-TW');
  putPlaces([normP({id:'mc',name:'McDonalds',lat:3.1073,lng:101.4567,status:'been'}),normP({id:'x2',name:'Other',lat:3.11,lng:101.46})]);showPlace('mc');});await sleep(700);
await pick(p,[1,2,3,4,5].map(i=>jpg('f'+i)));await until(p,5);
let g=await p.evaluate(()=>{const s=$('#phs'),r=[...s.children].map(x=>x.getBoundingClientRect());return {fits:s.scrollWidth<=s.clientWidth+1,rows:new Set(r.map(x=>Math.round(x.top))).size,sq:Math.abs(r[0].width/r[0].height-.8)<.02,in:r.every(x=>x.right<=s.getBoundingClientRect().right+1)};});
ok('computer: 5 photos + the add tile sit in two rows, nothing hidden off to the side',g.fits&&g.rows===2&&g.sq&&g.in,g);
// full screen with a mouse
await p.click('#phs .pt:not(.add)');await sleep(400);
ok('opens; the left arrow is hidden on the first one, the right one shows',await p.evaluate(()=>!!$('#pv')&&$('#pvl').hidden&&!$('#pvr').hidden&&getComputedStyle($('#pvr')).display==='flex'));
await p.click('#pvr');await sleep(800);
ok('click the right arrow: next photo (2 / 5)',await p.evaluate(()=>$('#pvn').textContent)==='2 / 5',await p.evaluate(()=>$('#pvn').textContent));
await p.keyboard.press('ArrowRight');await sleep(800);await p.keyboard.press('ArrowLeft');await sleep(800);await p.click('#pvl');await sleep(800);
ok('arrow keys and the left arrow work too (back at 1 / 5)',await p.evaluate(()=>$('#pvn').textContent)==='1 / 5',await p.evaluate(()=>$('#pvn').textContent));
for(let i=0;i<4;i++){await p.click('#pvr');await sleep(700);}
ok('on the last one the right arrow is hidden',await p.evaluate(()=>$('#pvn').textContent==='5 / 5'&&$('#pvr').hidden));
// typing the words with a keyboard: arrows move the text cursor, not the photo; Enter saves
await p.click('#pvcap');await p.keyboard.type('薯條');await p.keyboard.press('ArrowLeft');await sleep(300);
ok('arrow keys while typing do not change the photo',await p.evaluate(()=>$('#pvn').textContent)==='5 / 5');
await p.keyboard.press('Enter');await sleep(300);
ok('Enter saves the words',await p.evaluate(()=>PH.mc.list[4].cap==='薯條'&&document.activeElement!==$('#pvcap')));
await p.mouse.click(150,300);await sleep(300);
ok('click beside the picture closes it; the place stays open',await p.evaluate(()=>!$('#pv')&&$('#sheet').classList.contains('open')&&openView?.pid==='mc'));
await p.click('#phs .pt:not(.add)');await sleep(300);await p.keyboard.press('Escape');await sleep(300);
ok('Esc closes only the photo, not the place',await p.evaluate(()=>!$('#pv')&&$('#sheet').classList.contains('open')));
// drop a file on the place
const drop=(sel,type,name)=>p.evaluate(async([sel,b64,type,name])=>{const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const dt=new DataTransfer();dt.items.add(new File([bin],name,{type}));
  const el=document.querySelector(sel);const o=new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt});el.dispatchEvent(o);const marked=!!document.querySelector('#phw.over');
  const d=new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt});el.dispatchEvent(d);return {marked,stopped:o.defaultPrevented&&d.defaultPrevented};},[sel,B64,type,name]);
let d=await drop('#sheet','image/jpeg','drop.jpg');await until(p,6);
ok('drag a picture onto the place: marked while over it, added when dropped (6)',d.marked&&d.stopped&&await n(p)===6,d);
ok('full (6): the add tile is gone',await p.evaluate(()=>!$('#phw .add,#phw .phadd')));
d=await drop('#map','image/jpeg','x.jpg');await sleep(600);
ok('dropped on the map instead: nothing added, and the browser does not open the file',d.stopped&&!d.marked&&await n(p)===6,d);
// delete one, then paste a picture
await p.click('#phs .pt:not(.add)');await sleep(300);await p.click('#pvd');await sleep(400);await p.keyboard.press('Escape');await sleep(300);
ok('deleted one with the mouse (5)',await n(p)===5);
await p.evaluate(b64=>{const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const dt=new DataTransfer();dt.items.add(new File([bin],'shot.png',{type:'image/jpeg'}));
  document.body.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:dt}));},B64);await until(p,6);
ok('paste a picture while the place is open: added (6)',await n(p)===6);
// editing the place keeps its photos
await p.evaluate(()=>editPlace('mc'));await sleep(500);
await p.fill('#sheet input[type="text"], #sheet input:not([type])','McDonalds 2');await sleep(200);
await p.evaluate(()=>{const bt=[...document.querySelectorAll('#sheet button')].find(x=>/儲存|保存|Save/.test(x.textContent));bt.click();});await sleep(700);
let st=await p.evaluate(()=>{const pl=M().places.find(x=>x.id==='mc');return {name:pl.name,ph:pl.ph,thumb:!!pl.thumb};});
ok('rename the place: photos, count and small picture stay',st.name==='McDonalds 2'&&st.ph===6&&st.thumb,st);
await p.evaluate(()=>showPlace('mc'));await sleep(500);ok('… and the card still shows them',await n(p)===6);
// list on a computer
await p.evaluate(()=>showList());await sleep(500);
g=await p.evaluate(()=>{const it=[...document.querySelectorAll('#ls .item')].find(x=>/McDonalds/.test(x.textContent)),im=it.querySelector('img.lth'),r=im.getBoundingClientRect(),ir=it.getBoundingClientRect();return {w:r.width,h:r.height,inside:r.right<=ir.right+1&&r.left>=ir.left};});
ok('list: small square picture inside its row',g.w===44&&g.h===44&&g.inside,g);
// trash: photos stay while the place can be restored, go when it is erased for good
const idb=()=>p.evaluate(()=>phTx('readonly',s=>s.count()));
await p.evaluate(()=>{showPlace('mc');delPlace('mc');});await p.click('#asky');await sleep(500);
ok('deleted place (in the trash): its photos are kept for a restore',await idb()===6);
await p.evaluate(()=>{const pl=M().places.find(x=>x.id==='mc');pl.deletedAt=Date.now()-40*864e5;persist();});
await p.reload();await sleep(3000);
ok('after 30 days in the trash: the place and its photos are erased from the device',await p.evaluate(()=>!M().places.some(x=>x.id==='mc'))&&await idb()===0,await idb());
// deleting a whole map kept on the device
await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();showPlace('x2');});await sleep(500);
await pick(p,[jpg('a'),jpg('b')]);await until(p,2);
ok('two photos on another place',await idb()===2);
await p.evaluate(()=>{createMap('Second','🍜',false);});await sleep(300);
const firstId=await p.evaluate(()=>Object.values(DB.maps).find(m=>m.places.some(x=>x.id==='x2')).meta.id);
await p.evaluate(id=>{deleteMap(id);},firstId);await p.fill('#askw','CONFIRM TO DELETE');await p.click('#asky');await sleep(800);
ok('delete that map: its photos are erased from the device',await idb()===0,await idb());
ok('no page errors (computer, local)',!e.length,e);
await p.context().close();

/* ---------- a map on this device with photos, then put in the cloud ---------- */
p=await open(CFG,8765);await p.waitForFunction(()=>typeof CL!=='undefined'&&CL.on,null,{timeout:15000});
await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang('zh-TW');createMap('Mine','🍔',false);
  putPlaces([normP({id:'mc',name:'McDonalds',lat:3.1073,lng:101.4567})]);showPlace('mc');});await sleep(700);
const localId=await p.evaluate(()=>DB.cur);
await pick(p,[jpg('a'),jpg('b')]);await until(p,2);
await p.click('#phs .pt:not(.add)');await sleep(300);await p.fill('#pvcap','大麥克');await p.keyboard.press('Enter');await sleep(200);await p.keyboard.press('Escape');await sleep(200);
await p.evaluate(u=>CL.auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({sub:u,email:u+'@ex.com',name:'Ann',email_verified:true}))),'pd'+Date.now().toString(36));
await p.waitForFunction(()=>!!CL.user,null,{timeout:15000});await sleep(3000);
// signing in moves a device map to the cloud by itself: its photos must go with it
await p.waitForFunction(id=>!DB.maps[id]&&Object.values(DB.maps).some(m=>m.meta.cloud&&m.meta.name==='Mine'),localId,{timeout:20000}).catch(()=>{});await sleep(2500);
const up=await p.evaluate(async()=>{const m=Object.values(DB.maps).find(m=>m.meta.cloud&&m.meta.name==='Mine');if(!m)return null;const q=await photosRef(m.meta.id).get({source:'server'});
  return {n:q.size,caps:q.docs.map(d=>d.data().cap).sort(),by:q.docs.every(d=>d.data().by===CL.user.uid),ph:m.places.find(x=>x.id==='mc')?.ph,left:await phTx('readonly',s=>s.count()),id:m.meta.id};});
ok('signed in, the device map moved to the cloud: both photos (and the words) went up, the device copy is cleared',up&&up.n===2&&up.caps.join()===',大麥克'&&up.by&&up.ph===2&&up.left===0,up);
await p.evaluate(id=>{DB.cur=id;for(const k in PH)delete PH[k];render();showPlace('mc');},up.id);await until(p,2);
ok('… and the card of the cloud map shows them',await n(p)===2);
ok('no page errors',!e.length,e);
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
