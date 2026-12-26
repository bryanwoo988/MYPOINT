// The note is seen as soon as a place opens: under the name, above the buttons, with its label. Serve repo on :8766, then: node test/note-card.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(n,c,x='')=>{console.log((c?'ok   ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();const e=[];
for(const [w,h,lang] of [[390,844,'zh-CN'],[375,667,'zh-TW'],[320,568,'en'],[1280,800,'zh-CN']]){const T=`[${w}x${h}] `,c=await b.newContext({viewport:{width:w,height:h},isMobile:w<800,hasTouch:w<800,deviceScaleFactor:2,locale:'zh-CN',serviceWorkers:'block'});
await c.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));await c.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
const p=await c.newPage();p.on('pageerror',x=>e.push(x.message));await p.goto('http://localhost:8766/');await sleep(3200);
await p.evaluate(lang=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang(lang);const T=M().tags[0].id,q=(id,name,note,i)=>normP({id,name,note,addr:'高上里青年路9巷3號',lat:24.95+i*.002,lng:121.2,tags:[T]});
 PREFS.spots=[{id:'s1',name:'家',emoji:'🏠',lat:24.96,lng:121.21,kind:'home'}];
 putPlaces([q('s','郭元益糕餅博物館 桃園楊梅館','待確認店家定位 / 營業資訊',0),q('l','长备注','第一行：要先打电话订位，周末很多人，最好十一点前到，不然要等一个小时以上。\n第二行：牛肉面很好吃\n第三行：停车在后面\n<b>第四行</b>',1),q('n','没备注','',2)]);},lang);
const see=()=>p.evaluate(()=>{const s=$('#sheet').getBoundingClientRect(),n=$('#sheet .nbox')?.getBoundingClientRect(),a=$('#sheet .acts').getBoundingClientRect(),h=$('#sheet .ph').getBoundingClientRect();return {inView:!!n&&n.top>=s.top&&n.bottom<=Math.min(innerHeight,s.bottom)+1,order:!!n&&h.bottom<=n.top&&n.bottom<=a.top,half:$('#sheet').classList.contains('half'),fits:a.bottom<=innerHeight,acts:Math.round(innerHeight-a.top),label:$('#sheet .nl')?.textContent,more:$('#sheet .nmore')&&!$('#sheet .nmore').hidden,wide:$('#sheet').scrollWidth>$('#sheet').clientWidth+1};});
await p.evaluate(()=>showPlace('s'));await sleep(900);let r=await see();ok(T+'note in view as soon as the place opens, no scrolling, under the name',r.inView&&r.order&&!!r.label&&!r.more&&!r.wide,r);
if(process.env.SHOT)await p.screenshot({path:`${process.env.SHOT}/n${w}a.png`});
await p.evaluate(()=>showPlace('l'));await sleep(900);r=await see();if(w===390)ok(T+'the map buttons still fit whole',r.fits,r);ok(T+'long note: cut short, with a way to open it',r.inView&&r.more&&!r.wide,r);
if(process.env.SHOT)await p.screenshot({path:`${process.env.SHOT}/n${w}b.png`});
await p.click('.nmore');await sleep(700);ok(T+'tapped: all of it, as plain text',await p.evaluate(()=>{const n=$('#sheet .note');return n.scrollHeight<=n.clientHeight+2&&n.textContent.includes('<b>第四行</b>')&&!n.querySelector('b')&&!$('#sheet').classList.contains('half');}));
await p.evaluate(()=>quick('l','rating',4));await sleep(300);ok(T+'stays open when the card is redrawn',await p.evaluate(()=>$('#sheet .nbox').classList.contains('all')));
await p.click('.nmore');await sleep(200);ok(T+'closes again',await p.evaluate(()=>!$('#sheet .nbox').classList.contains('all')&&!$('#sheet .nmore').hidden));
await p.evaluate(()=>showPlace('n'));await sleep(700);ok(T+'no note: no empty box',await p.evaluate(()=>!$('#sheet .nbox')));await c.close();}
ok('no page errors',!e.length,e);await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
