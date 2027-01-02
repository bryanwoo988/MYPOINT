// "Add photo" stays beside the title; deleting a place asks first. Plain server on :8766, then: node test/add-delete.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(n,c,x='')=>{console.log((c?'ok   ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch(),e=[];
await Promise.all([[390,844,'zh-CN'],[320,568,'en'],[1280,800,'zh-TW']].map(async([w,h,lang])=>{const T=`[${w}] `,c=await b.newContext({viewport:{width:w,height:h},isMobile:w<760,hasTouch:w<760,deviceScaleFactor:2,serviceWorkers:'block'});
await c.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));await c.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
const p=await c.newPage();p.on('pageerror',x=>e.push(x.message));await p.goto('http://localhost:8766/');await sleep(3000);const shot=n=>process.env.SHOT?p.screenshot({path:`${process.env.SHOT}/ad${w}-${n}.png`}):0;
await p.evaluate(async lang=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang(lang);await putPlaces([normP({id:'r',name:'素讚 滷炸麻辣燙 <b>x</b>',lat:24.95,lng:121.2,tags:[M().tags[0].id]})]);showPlace('r');setHalf(false);
 window.add=async(a,n)=>phAddFiles('r',await Promise.all(Array.from({length:n},(_,i)=>new Promise(r=>{const c=document.createElement('canvas');c.width=300;c.height=400;const x=c.getContext('2d');x.fillStyle=`hsl(${(a+i)*40},60%,45%)`;x.fillRect(0,0,300,400);c.toBlob(b=>r(new File([b],i+'.jpg',{type:'image/jpeg'})),'image/jpeg');}))));},lang);
ok(T+'no photos: the big tile, no small button',await p.evaluate(()=>!!$('#phs .add')&&!$('#phw .phadd')));
await p.evaluate(()=>add(0,6));await sleep(500);
const look=()=>p.evaluate(()=>{const a=$('#phw .phadd').getBoundingClientRect(),s=$('#phs').getBoundingClientRect(),q=$('#phw .phall')?.getBoundingClientRect(),W=$('#sheet').getBoundingClientRect();return {in:a.left>=W.left&&a.right<=W.right,above:a.bottom<=s.top+1,h:a.height,apart:!q||q.right+6<=a.left,big:!!$('#phs .add'),line:!q||Math.abs(q.top+q.height/2-a.top-a.height/2)<3};});
let r=await look();ok(T+'6 photos: button beside the title, in view, no tile at the end',r.in&&r.above&&r.h>=40&&!r.big,r);await p.evaluate(()=>$('#phw').scrollIntoView({block:'center'}));await shot('six');
const pick=async sel=>{const [f]=await Promise.all([p.waitForEvent('filechooser'),p.click(sel)]);return !!f;};ok(T+'it opens the photo chooser',await pick('#phw .phadd'));
await p.evaluate(()=>add(7,3));await sleep(500);r=await look();ok(T+'9 photos: "see all" and the button apart, on one line',r.in&&r.apart&&r.line,r);await shot('nine');
await p.click('.phall');await sleep(400);r=await p.evaluate(()=>{const a=$('.sh-h .phadd').getBoundingClientRect(),x=$('#sheet .x').getBoundingClientRect(),h=$('#sheet h3').getBoundingClientRect();return {apart:a.right+6<=x.left&&h.right<=a.left,none:!$('#phg .add'),side:$('#sheet').scrollWidth<=$('#sheet').clientWidth+1};});ok(T+'see all: button beside ✕, only photos below',r.apart&&r.none&&r.side,r);ok(T+'works there too',await pick('.sh-h .phadd'));await shot('all');
await p.evaluate(()=>add(20,21));await sleep(400);ok(T+'30: the button is gone',await p.evaluate(()=>PH.r.list.length===30&&!$('.phadd')));await p.click('#sheet .x');await sleep(300);ok(T+'30: gone on the card too',await p.evaluate(()=>!$('.phadd')));
// deleting
const del='.ghost.danger',gone=()=>p.evaluate(()=>!!M().places.find(x=>x.id==='r').deleted);
await p.click(del);await sleep(250);r=await p.evaluate(()=>{const a=$('.askb').getBoundingClientRect();return {t:$('#askt').textContent,p:$('#askp').textContent,in:a.left>=0&&a.right<=innerWidth&&a.top>=0&&a.bottom<=innerHeight,f:document.activeElement.id,tap:$('#asky').offsetHeight};});
ok(T+'delete asks: name, photos, how to get it back',!(await gone())&&r.t.includes('素讚 滷炸麻辣燙 <b>x</b>')&&/30/.test(r.p)&&r.in&&r.f==='askn'&&r.tap>=40,r);await shot('ask');
await p.click('#askn');await sleep(200);ok(T+'Cancel: nothing happened, the card is still there',!(await gone())&&await p.evaluate(()=>!$('#ask')&&openView?.pid==='r'));
await p.click(del);await p.mouse.click(5,5);await sleep(200);ok(T+'tap outside: nothing happened',!(await gone())&&await p.evaluate(()=>!$('#ask')&&openView?.pid==='r'));
await p.click(del);await p.keyboard.press('Escape');await sleep(200);ok(T+'Esc: nothing happened',!(await gone())&&await p.evaluate(()=>!$('#ask')&&openView?.pid==='r'));
await p.click(del);await p.click('#asky');await sleep(300);ok(T+'Delete: gone, with Undo',(await gone())&&await p.evaluate(()=>!$('#ask')&&!$('#sheet').classList.contains('open')&&!!$('#toast button')));
await p.click('#toast button');await sleep(300);ok(T+'Undo brings it back with its photos',!(await gone())&&await p.evaluate(()=>M().places.find(x=>x.id==='r').ph===30));await c.close();}));
ok('no errors',!e.length,e);await b.close();console.log(fails?fails+' FAILED':'ALL OK');process.exit(fails?1:0);})().catch(x=>{console.log('FAIL',x.message);process.exit(1);});
