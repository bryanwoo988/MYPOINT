// The things found in the code review before v110 stay fixed.
const {chromium}=require('playwright');let bad=0;const ok=(n,c,x)=>{console.log((c?'ok   ':'FAIL ')+n+(c?'':'  '+JSON.stringify(x)));if(!c)bad++;};const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CFG='window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};';
(async()=>{const b=await chromium.launch({args:['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests']});const errs=[];
const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});await c.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:CFG}));await c.route(/^https:/,r=>r.abort());
const open=async()=>{const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto('http://localhost:8765/');await p.waitForFunction(()=>CL.on,null,{timeout:15000});return p;};
const ready=p=>p.waitForFunction(()=>CL.user&&M().meta.cloud&&CL.gotMaps&&CL.fresh,null,{timeout:15000});
const tools=p=>p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();window.confirm=()=>true;window.pic=n=>new Promise(r=>{const c=document.createElement('canvas');c.width=300;c.height=400;const x=c.getContext('2d');x.fillStyle=`hsl(${n*40%360},60%,45%)`;x.fillRect(0,0,300,400);c.toBlob(b=>r(new File([b],n+'.jpg',{type:'image/jpeg'})),'image/jpeg');});});
let p=await open();await p.evaluate(()=>CL.auth.signInAnonymously());await ready(p);await sleep(600);await tools(p);
// the photo on the screen stays the one you act on
let r=await p.evaluate(async()=>{await putPlaces([normP({id:'r',name:'A',lat:25,lng:121,tags:[M().tags[0].id]})]);showPlace('r');await phAddFiles('r',[await pic(1),await pic(2),await pic(3)]);
 const want=PH.r.list[1].id,top=PH.r.list[0].id;phView('r',1);await phAddFiles('r',[await pic(4)]);$('#pvcap').value='对的';phCapSave();const named=PH.r.list.filter(x=>x.cap==='对的').map(x=>x.id);phDelCur();phClose();return {want,named,left:PH.r.list.map(x=>x.id),top};});
ok('viewer: named and deleted the photo on the screen',r.named.length===1&&r.named[0]===r.want&&!r.left.includes(r.want)&&r.left.includes(r.top)&&r.left.length===3,r);
await sleep(900);r=await p.evaluate(async()=>{const q=await photosRef(M().meta.id).get({source:'server'});return {n:q.size,ph:M().places.find(x=>x.id==='r').ph};});ok('the cloud agrees',r.n===3&&r.ph===3,r);
r=await p.evaluate(async()=>{const a=phAddFiles('r',[await pic(5),await pic(6)]);await phAddFiles('r',[await pic(7)]);await a;return PH.r.list.length;});ok('a second lot waits its turn',r===5,r);
r=await p.evaluate(()=>{const was=M().places.find(x=>x.id==='r').ph;closeSheet();phForget('r');phSum(M(),'r');return [was,M().places.find(x=>x.id==='r').ph];});ok('not loaded is never written as "none"',r[0]===5&&r[1]===5,r);
// words on a photo: only that photo is read again
r=await p.evaluate(async()=>{const m=M();await new Promise(r=>setTimeout(r,800));await phLoad(m,m.places.find(x=>x.id==='r'));const x=PH.r.list[0],urls=PH.r.list.slice(1).map(x=>x.url);await CL.db.batch().update(photosRef(m.meta.id).doc(x.id),{cap:'新'}).update(placesRef(m.meta.id).doc('r'),{phAt:Date.now(),['phc.'+x.id]:Date.now()}).commit();await new Promise(r=>setTimeout(r,700));
 let asked=0;const f=phFetchSome;phFetchSome=(a,b,ids)=>{asked+=ids.length;return f(a,b,ids);};await phLoad(m,m.places.find(x=>x.id==='r'));phFetchSome=f;return {asked,cap:PH.r.list.find(y=>y.id===x.id).cap,same:urls.every(u=>PH.r.list.some(y=>y.url===u))};});
ok('one caption changed: one photo read, the others stay',r.asked===1&&r.cap==='新'&&r.same,r);
// share links carry no photo fields
r=await p.evaluate(()=>Object.keys(snapshot(M()).places[0]));ok('share link: no photo fields',!r.some(k=>/^(ph|thumb|phAt|phx|phc)$/.test(k)),r);
// a map delete that was cut off goes on at the next start, and the map never shows again
const gone=await p.evaluate(async()=>{const id=M().meta.id;await createMap('留下','🍜',true);DROP.ids.add(id);DROP.save();return id;});await sleep(700);await p.close();
p=await open();await ready(p);r=await p.evaluate(id=>!DB.maps[id],gone);ok('half-deleted map does not come back',r);await p.waitForFunction(()=>!DROP.ids.size,null,{timeout:10000}).catch(()=>{});await sleep(600);r=await p.evaluate(id=>({left:[...DROP.ids],maps:Object.keys(DB.maps),has:!!DB.maps[id]}),gone);ok('and the deleting is finished',!r.left.length&&!r.has&&r.maps.length===1,r);
// moving up: photos that fail keep the phone's copy; going on uses the same cloud map
await tools(p);r=await p.evaluate(async()=>{createMap('手机的','🏠',false,null,[normP({id:'L1',name:'B',lat:25,lng:121})]);const id=DB.cur;await phAddFiles('L1',[await pic(8),await pic(9)]);const f=phSave;phSave=()=>Promise.reject(new Error('x'));const n0=Object.keys(DB.maps).length,a=moveUp(id);const ok1=await a[1];const kept=!!DB.maps[id];phSave=f;const b=moveUp(id),ok2=await b[1];return {ok1,kept,ok2,same:a[0]===b[0],gone:!DB.maps[id],n0,n:Object.keys(DB.maps).length,ph:DB.maps[b[0]].places[0]?.ph};});
ok('photos failed: the phone keeps its map, then it goes on with the same one',!r.ok1&&r.kept&&r.ok2&&r.same&&r.gone&&r.n===r.n0&&r.ph===2,r);
ok('no errors',!errs.length,errs);console.log(bad?bad+' FAILED':'ALL OK');await b.close();process.exit(bad?1:0);})().catch(e=>{console.log('CRASH',e.message);process.exit(1);});
