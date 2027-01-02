// Every page opened from Settings, Activity or Maps has a ‹ that goes back to where it was opened from (✕ still closes all).
const {chromium}=require('playwright');let bad=0;const ok=(n,c,x)=>{console.log((c?'ok   ':'FAIL ')+n+(c?'':'  '+JSON.stringify(x)));if(!c)bad++;};const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CFG='window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};window.PUSH_URL="http://127.0.0.1:9";';
(async()=>{const b=await chromium.launch({args:['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests']}),errs=[];
for(const [w,h] of [[390,844],[1280,800]]){const T=w+': ',c=await b.newContext({viewport:{width:w,height:h},isMobile:w<760,hasTouch:w<760,deviceScaleFactor:2,locale:'zh-CN',serviceWorkers:'block'});
await c.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:CFG}));await c.route(/^https:/,r=>r.fulfill({status:404,body:''}));
await c.addInitScript(()=>Object.defineProperty(Notification,'permission',{get:()=>'default'}));
const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>errs.push(T+e.message));await p.goto('http://localhost:8765/');await p.waitForFunction(()=>CL.on);await p.evaluate(()=>CL.auth.signInAnonymously());
await p.waitForFunction(()=>CL.user&&M().meta.cloud&&CL.gotMaps&&talkAny(),null,{timeout:15000});await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang('zh-CN');closeSheet();});
const st=()=>p.evaluate(()=>({h:$('#sheet .sh-h h3')?.textContent,bk:!!$('#sheet .x.bk'),open:$('#sheet').classList.contains('open'),y:$('#sheet').scrollTop})),tap=s=>p.click('#sheet '+s),shot=n=>process.env.SHOT?p.screenshot({path:`${process.env.SHOT}/bk-${w}-${n}.png`}):0;
await p.evaluate(()=>showSettings());await sleep(350);let r=await st();ok(T+'Settings itself has no ‹',!r.bk&&r.h==='设置',r);
const subs=await p.evaluate(()=>[...document.querySelectorAll('#sheet button[onclick]')].map(b=>b.getAttribute('onclick')).filter(s=>/^(show[A-Z]\w*|exportAll)\(/.test(s)));ok(T+'all sub pages found',subs.length>=10,subs);
for(const s of subs){const y=await p.evaluate(s=>{const b=[...document.querySelectorAll('#sheet button')].find(b=>b.getAttribute('onclick')===s);b.scrollIntoView({block:'center'});return $('#sheet').scrollTop;},s);
 await tap(`button[onclick="${s}"]`);await sleep(350);const a=await st();if(!a.bk){ok(T+s+': has ‹',false,a);continue;}await tap('.x.bk');await sleep(150);const z=await st();ok(T+s+': ‹ back to the same spot in Settings',a.h!=='设置'&&a.y===0&&z.h==='设置'&&!z.bk&&Math.abs(z.y-y)<3,{a,z,y});}
await tap('button[onclick="showNotify()"]');await sleep(350);r=await p.evaluate(()=>{const b=$('#ntf-go')?.getBoundingClientRect(),k=$('#sheet .bk').getBoundingClientRect(),t=$('#sheet h3').getBoundingClientRect();return {go:$('#ntf-go')?.textContent,tall:b?.height>=40,left:k.right<=t.left,big:k.width>=36,side:$('#sheet').scrollWidth<=$('#sheet').clientWidth+1};});ok(T+'a clear button turns phone notifications on',r.go==='打开手机通知'&&r.tall&&r.left&&r.big&&r.side,r);await shot('ntf');
await tap('[role=switch] >> nth=0');await sleep(150);r=await st();ok(T+'after a switch: ‹ is still there',r.bk&&r.h==='通知设定',r);
await tap('.x:not(.bk)');await sleep(300);r=await st();ok(T+'✕ closes everything',!r.open,r);
// two levels down
await p.evaluate(()=>showSettings());await tap('button[onclick^="showMapSettings"]');await tap('button[onclick^="showInvite"]');await p.waitForFunction(()=>$('#sheet h3').textContent===t('invite'));await tap('.x.bk');r=await st();ok(T+'invite → map settings',r.h==='地图设置'&&r.bk,r);await tap('.x.bk');r=await st();ok(T+'→ Settings',r.h==='设置',r);
await tap('button[onclick="showSpots()"]');await tap('button[onclick="showSpotForm(\'\')"]');await sleep(200);r=await st();ok(T+'new spot has ‹',r.bk,r);await tap('.x.bk');r=await st();ok(T+'→ spots',r.h===await p.evaluate(()=>t('spots'))&&r.bk,r);
// from the bell
await p.evaluate(()=>closeSheet());await p.click('#bell');await sleep(300);r=await st();const a=r.bk;await tap('button[onclick="showNotify()"]');await sleep(200);r=await st();await tap('.x.bk');const z=await st();ok(T+'activity → notification settings → back',!a&&r.bk&&z.h===await p.evaluate(()=>t('feed')),[a,r,z]);
// nothing left over elsewhere
await p.evaluate(()=>{closeSheet();showTags();});r=await st();ok(T+'opened on its own: no ‹',!r.bk,r);await c.close();}
ok('no errors',!errs.length,errs);console.log(bad?bad+' FAILED':'ALL OK');await b.close();process.exit(bad?1:0);})().catch(e=>{console.log('CRASH',e.message);process.exit(1);});
