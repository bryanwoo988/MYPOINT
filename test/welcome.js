// Welcome page (first visit): English by default with a language switch, Google or guest (with a name),
// invite links, keeping one name after linking Google, and a single reminder for guests.
// Needs the Firebase emulator (auth 9099, firestore 8080) and the repo on :8765. node test/welcome.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
const RUN=Date.now().toString(36);let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const SHOT=process.env.SHOT;
(async()=>{const b=await chromium.launch();
async function open(url='http://localhost:8765/',opts={}){
  const ctx=await b.newContext({viewport:{width:390,height:844},locale:'zh-CN',hasTouch:true,isMobile:true,...opts});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:CFG}));
  await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
  const p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto(url);return p;}
const google=(p,n,u)=>p.evaluate(([n,u])=>CL.auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({sub:u,email:u+'@ex.com',name:n,email_verified:true}))),[n,u+RUN]);
const W=p=>p.evaluate(()=>{const w=$('#welcome');if(!w||w.hidden)return null;const r=s=>w.querySelector(s)?.getBoundingClientRect();
  return {logo:Math.round(r('.wlogo')?.top),title:Math.round(r('.tt')?.top),card:Math.round(r('.wcard')?.top),text:w.querySelector('.wcard').innerText,lang:w.querySelector('.wlang').innerText};});

// 1) first visit
const p=await open();await sleep(3200);
let w=await W(p);
ok('first visit: welcome page, in English',w&&w.text.includes('Welcome')&&w.text.includes('Continue with Google')&&w.text.includes('Continue as guest')&&w.lang.includes('English'),w);
ok('launch screen gone, welcome stays',await p.evaluate(()=>!$('#splash')));
if(SHOT)await p.screenshot({path:SHOT+'/w1.png'});
const pos=[];pos.push([w.logo,w.title,w.card]);
// 2) language
await p.click('.wlang');await sleep(200);
ok('language menu: English / 繁體中文 / 简体中文',(await p.$$eval('.wmenu button',x=>x.map(e=>e.textContent)).then(a=>a.join('|')))==='English ✓|繁體中文|简体中文');
await p.click('.wmenu button:nth-child(2)');await sleep(200);w=await W(p);pos.push([w.logo,w.title,w.card]);
ok('switched to 繁體中文 (whole app)',w.text.includes('用 Google 登入')&&w.lang.includes('繁體中文')&&await p.evaluate(()=>lang==='zh-TW'&&localStorage.getItem('mapnote.lang')==='zh-TW'));
await p.click('.wlang');await p.click('.wmenu button:nth-child(3)');await sleep(200);w=await W(p);pos.push([w.logo,w.title,w.card]);
ok('switched to 简体中文',w.text.includes('用 Google 登录')&&w.text.includes('以访客身份继续'));
await p.click('.wlang');await p.click('.wmenu button:nth-child(1)');await sleep(200);
// 3) guest
await p.click('text=Continue as guest');await sleep(200);w=await W(p);pos.push([w.logo,w.title,w.card]);
ok('guest step: name, disabled until typed',w.text.includes('What should we call you?')&&await p.evaluate(()=>$('#w-go').disabled));
ok('logo, title and card stay in the same place on every step and language',pos.every(x=>x.join()===pos[0].join()),pos);
await p.fill('#w-name','Ming');
ok('preview shows the name',(await p.textContent('#w-prev')).includes('Added by Ming'));
await p.tap('#w-go');await sleep(3500);
ok('guest signed in with that name, welcome gone',await p.evaluate(()=>!!CL.user&&CL.user.isAnonymous&&CL.user.displayName==='Ming'&&$('#welcome').hidden));
await p.reload();await sleep(3000);
ok('next start: straight to the map',!(await W(p))&&await p.evaluate(()=>!!CL.user));
// 4) places remember who added them; renaming updates them
await p.waitForFunction(()=>M().meta.cloud&&!M().meta.pending,null,{timeout:15000}).catch(()=>{});await sleep(500);
await p.evaluate(()=>putPlaces([normP({id:'w1',name:'Kedai Ming',lat:3.2,lng:101.6,tags:[M().tags[0].id]})]));await sleep(1200);
ok('place keeps the adder\'s account',await p.evaluate(()=>{const x=M().places.find(q=>q.id==='w1');return x.byUid===CL.user.uid&&x.by==='Ming';}));
await p.evaluate(()=>setMyName('Ming Ming'));await sleep(1200);
await p.evaluate(()=>showPlace('w1',false));await sleep(300);
ok('renamed: old places show the new name',(await p.textContent('#sheet .by')).includes('Ming Ming'));
// 5) linking Google keeps the guest name, then asks
await p.evaluate(u=>{CL.user.linkWithPopup=()=>CL.user.linkWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({sub:u,email:u+'@ex.com',name:'Ming Tan',email_verified:true})));},'ming'+RUN);
await p.evaluate(()=>linkGoogle());await sleep(2500);
ok('after linking: still "Ming Ming", asked which name',await p.evaluate(()=>CL.user.displayName==='Ming Ming'&&!CL.user.isAnonymous)&&(await p.textContent('#sheet')).includes('Ming Tan'));
if(SHOT)await p.screenshot({path:SHOT+'/w-name.png'});
await p.click('#sheet .menu button:nth-child(2)');await sleep(1500);
ok('chose the Google name: used everywhere',await p.evaluate(()=>CL.user.displayName==='Ming Tan'&&M().meta.memberInfo[CL.user.uid].name==='Ming Tan'));
// 6) sign out asks first: Cancel keeps you signed in, OK signs out → welcome again
p.removeAllListeners('dialog');let asked='';p.once('dialog',d=>{asked=d.message();d.dismiss();});
await p.evaluate(()=>signOut());await sleep(800);
ok('sign out asks to confirm; cancel keeps you signed in',/Sign out\?/.test(asked)&&await p.evaluate(()=>!!CL.user&&!CL.user.isAnonymous),asked);
p.on('dialog',d=>d.accept());
await p.evaluate(()=>signOut());await sleep(1500);
ok('signed out: welcome page again',!!(await W(p)));
await p.context().close();

// 7) invite link
const A=await open();await sleep(2500);await google(A,'Alice','alice');await sleep(3000);
const code=await A.evaluate(()=>M().meta.joinCode),url=await A.evaluate(()=>inviteURL(M().meta.joinCode,M()));
ok('invite link carries map name and who invites',url.includes('#join='+code)&&url.includes('by=Alice'),url);
const G=await open(url.replace(/^https?:\/\/[^/]+/,'http://localhost:8765'));await sleep(3500);
w=await W(G);
ok('invite: welcome shows who invited and the map',w&&w.text.includes('Alice invited you to')&&w.text.includes('Join as guest'),w&&w.text);
// an invite left in this browser long ago (joined elsewhere) no longer turns every visit into an invite
await G.evaluate(()=>{localStorage.setItem('mapnote.joinAt',Date.now()-2*3600e3);});await G.goto('http://localhost:8765/');await sleep(3000);
const st=await W(G);
ok('old leftover invite: plain visit shows the normal welcome, and the leftover is cleared',st&&!st.text.includes('invited')&&await G.evaluate(()=>!localStorage.getItem('mapnote.join')),st&&st.text);
await G.goto(url.replace(/^https?:\/\/[^/]+/,'http://localhost:8765'));await G.reload();await sleep(3000);
ok('… a fresh invite link still shows the invite',(await W(G))?.text.includes(code));
if(SHOT)await G.screenshot({path:SHOT+'/w-invite.png'});
await G.click('text=/Join as guest|以访客身份加入/');await G.fill('#w-name','Guesty');await G.tap('#w-go');await sleep(4500);
ok('joined the map as a guest',await G.evaluate(c=>M().meta.cloud&&M().meta.joinCode===c&&M().meta.memberInfo[CL.user.uid]?.name==='Guesty',code));
// 8) one reminder after 10 places
await G.evaluate(()=>putPlaces(Array.from({length:10},(_,i)=>normP({id:'g'+i,name:'G'+i,lat:3.2,lng:101.6+i/100,tags:[M().tags[0].id]}))));await sleep(2000);
ok('guest with 10 places: one reminder to link Google',(await G.textContent('#sheet')).includes('10')&&await G.evaluate(()=>localStorage.getItem('mapnote.nag')==='1'));
// 9) someone already using the app (returning, never signed in): no welcome, language follows the phone
const R=await open('http://localhost:8765/');await R.evaluate(()=>{localStorage.clear();localStorage.setItem('mapnote.view',JSON.stringify({lat:3.1,lng:101.6,z:13}));});
await R.reload();await sleep(3000);
ok('existing user: no welcome page, Chinese as before',!(await W(R))&&await R.evaluate(()=>lang==='zh-CN'));
for(const x of [p,A,G,R])if(x.errs&&x.errs.length)ok('no page errors',false,x.errs);
await b.close();console.log(fails?`${fails} FAILED`:'ALL PASSED');process.exit(fails?1:0);})();
