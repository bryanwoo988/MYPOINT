// Deleting a whole map: only after typing CONFIRM TO DELETE in capitals. Plain server on :8766 (or PORT), then: node test/delete-map.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(n,c,x='')=>{console.log((c?'ok   ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch(),e=[];
await Promise.all([[390,844,'zh-CN'],[320,568,'en'],[568,320,'zh-TW'],[1280,800,'zh-TW']].map(async([w,h,lang])=>{const T=`[${w}] `,c=await b.newContext({viewport:{width:w,height:h},isMobile:w<760,hasTouch:w<760,deviceScaleFactor:2,serviceWorkers:'block'});
await c.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));await c.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
const p=await c.newPage();p.on('pageerror',x=>e.push(x.message));p.on('dialog',d=>{e.push('native dialog');d.dismiss();});await p.goto(`http://localhost:${process.env.PORT||8766}/`);await sleep(3000);const shot=n=>process.env.SHOT?p.screenshot({path:`${process.env.SHOT}/dm${w}-${n}.png`}):0;
const id=await p.evaluate(async lang=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang(lang);createMap('中壢地圖','📍',false);await putPlaces([1,2,3].map(i=>normP({id:'q'+i,name:'P'+i,lat:24.9+i/100,lng:121.2,ph:i===1?2:0,tags:[]})));return M().meta.id;},lang);
const open=async()=>{await p.evaluate(id=>showMapSettings(id),id);await sleep(300);await p.click('#sheet .btn.danger >> nth=-1');await sleep(200);},there=()=>p.evaluate(id=>!!DB.maps[id],id),off=()=>p.evaluate(()=>$('#asky').disabled);
await open();let r=await p.evaluate(()=>{const a=$('.askb').getBoundingClientRect(),i=$('#askw');return {t:$('#askt').textContent,l:$('.lose').textContent,in:a.left>=0&&a.right<=innerWidth&&a.top>=0&&a.bottom<=innerHeight,cut:i.scrollWidth>i.clientWidth+1||$('.askb').scrollWidth>$('.askb').clientWidth+1,caps:i.autocapitalize,fs:parseFloat(getComputedStyle(i).fontSize)};});
ok(T+'says which map and what is lost',r.t.includes('中壢地圖')&&/^3\D+2\D+$/.test(r.l)&&r.in&&!r.cut&&r.caps==='characters'&&r.fs>=16,r);ok(T+'red button does not work yet',await off()&&await there());await shot('a');
for(const v of ['DELETE','confirm to delete','Confirm To Delete','CONFIRM TO DELET','CONFIRMTODELETE']){await p.fill('#askw',v);if(!await off())ok(T+'must not work: '+v,false);}
await p.fill('#askw','');await p.keyboard.press('Enter');await sleep(150);ok(T+'wrong words or Enter do nothing',await off()&&await there()&&await p.evaluate(()=>!!$('#ask')));
await p.click('#askn');await sleep(200);ok(T+'Cancel keeps the map',await there()&&!(await p.$('#ask')));
await open();await p.click('.askb .bk');await sleep(300);ok(T+'"backup first" opens the export, map still there',await there()&&!(await p.$('#ask'))&&await p.evaluate(()=>$('#sheet').textContent.includes(t('bkGo'))));
await open();await p.click('#askw');
// keyboard up: everything still reachable above it
if(w===390){await p.evaluate(()=>{const s=document.documentElement;s.classList.add('kb');s.style.setProperty('--vvh','500px');s.style.setProperty('--vvt','0px');});await sleep(100);r=await p.evaluate(()=>[$('.askb').getBoundingClientRect().top,$('.askb').getBoundingClientRect().bottom,$('#asky').getBoundingClientRect().bottom]);ok(T+'with the keyboard up: fits above it',r[0]>=0&&r[1]<=500,r);}
await p.keyboard.type('CONFIRM TO DELETE');await sleep(100);ok(T+'typed right: the button works, nothing deleted yet',!(await off())&&await there());await shot('b');
await p.click('#asky');await sleep(400);ok(T+'deleted',!(await there())&&!(await p.$('#ask')));await c.close();}));
ok('no errors',!e.length,e);await b.close();console.log(fails?fails+' FAILED':'ALL OK');process.exit(fails?1:0);})().catch(x=>{console.log('FAIL',x.message);process.exit(1);});
