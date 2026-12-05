// Welcome page → Continue with Google: the card shows a spinner while Google's window is open, then "loading your
// maps", then the app fades in. A second tap can't start a second sign-in (that cancelled the first one and fell
// back to a page redirect, which fails in an iPhone home-screen app). Closing Google's window brings the buttons back.
// Needs the Firebase emulator (auth 9099, firestore 8080) and the repo on :8765. node test/google-signin.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
const RUN=Date.now().toString(36);let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const SHOT=process.env.SHOT;
(async()=>{const b=await chromium.launch();
async function open(){
  const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:SHOT?2:1,locale:'zh-TW',hasTouch:true,isMobile:true});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:CFG}));
  await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
  await ctx.addInitScript(()=>{try{if(!sessionStorage.getItem('seeded')){localStorage.setItem('mapnote.welcome','show');localStorage.setItem('mapnote.lang','zh-TW');sessionStorage.setItem('seeded','1');}}catch(e){}});
  const p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));await p.goto('http://localhost:8765/');
  await p.waitForFunction(()=>!$('#splash')&&!!$('#welcome .wbtn.g'),null,{timeout:10000});
  // Google's window, under our control: finish() signs in, fail(code) is what Firebase reports
  await p.evaluate(()=>{window.POP={calls:0,redirects:0};
    CL.auth.signInWithPopup=()=>{POP.calls++;return new Promise((res,rej)=>{POP.finish=async u=>{const r=await CL.auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({sub:u,email:u+'@ex.com',name:'Gina',email_verified:true})));res(r);};POP.fail=code=>{const e=new Error(code);e.code=code;rej(e);};});};
    CL.auth.signInWithRedirect=()=>{POP.redirects++;return new Promise(()=>{});};});
  return p;}
const card=p=>p.evaluate(()=>({text:$('#welcome .wcard')?.innerText||'',spin:!!$('#welcome .wspin'),google:!!$('#welcome .wbtn.g'),shown:W.shown,welcome:!$('#welcome').hidden}));
// 1) cancelled: buttons come back
let p=await open();
await p.tap('#welcome .wbtn.g');await sleep(200);let c=await card(p);
ok('tap Google: spinner and "signing in" on the card, no buttons',c.spin&&c.text.includes('正在用 Google 登入')&&!c.google,c);
if(SHOT)await p.screenshot({path:SHOT+'/g-signing.png'});
await p.evaluate(()=>W.busy&&welcomeGoogle($('#welcome .wcard')));await p.touchscreen.tap(195,700);await sleep(200);
ok('a second tap does not start another sign-in',await p.evaluate(()=>POP.calls)===1,await p.evaluate(()=>POP.calls));
await p.evaluate(()=>POP.fail('auth/popup-closed-by-user'));await sleep(300);c=await card(p);
ok('Google window closed: the buttons are back',c.google&&!c.spin,c);
// 2) a cancelled request (double start) never turns into a page redirect
await p.tap('#welcome .wbtn.g');await sleep(200);await p.evaluate(()=>POP.fail('auth/cancelled-popup-request'));await sleep(300);c=await card(p);
ok('cancelled request: no page redirect, buttons back',await p.evaluate(()=>POP.redirects)===0&&c.google,[await p.evaluate(()=>POP.redirects),c]);
// 3) back from Google's window: "finishing sign-in" (no more "pick your account"), then loading your maps, then the app
await p.tap('#welcome .wbtn.g');await sleep(900);
await p.evaluate(()=>dispatchEvent(new Event('focus')));await sleep(500);c=await card(p);
ok('back from Google\'s window: "finishing sign-in", hint gone',c.spin&&c.text.includes('正在完成登入')&&!c.text.includes('選擇你的 Google'),c);
await p.evaluate(u=>POP.finish(u),'gina'+RUN);
await p.waitForFunction(()=>W.busy==='maps'||!W.shown,null,{timeout:5000});c=await card(p);
ok('signed in: "loading your maps" while they load',!c.shown||(c.spin&&c.text.includes('正在載入你的地圖')),c);
if(SHOT&&c.shown)await p.screenshot({path:SHOT+'/g-maps.png'});
await p.waitForFunction(()=>!W.shown,null,{timeout:9000}).catch(()=>{});c=await card(p);
ok('… then the app (welcome page gone, map there)',!c.shown&&!c.welcome&&await p.evaluate(()=>!!CL.user&&!CL.user.isAnonymous),c);
ok('map loaded with a cloud map',await p.evaluate(()=>Object.values(DB.maps).some(m=>m.meta.cloud)));
ok('no page errors',!p.errs.length,p.errs);
// launch screen: no text in the page itself (so nothing shows in the wrong language before it's set), then the app's language
const html=await (await fetch('http://localhost:8765/')).text();
ok('launch screen has no built-in title text',/id="sp-t"><\/div>/.test(html)&&/id="sp-b"><\/div>/.test(html));
const sp=await b.newPage({locale:'zh-TW'});await sp.addInitScript(()=>{try{localStorage.setItem('mapnote.lang','zh-TW');localStorage.setItem('mapnote.v2','{}');}catch(e){}});
await sp.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
await sp.goto('http://localhost:8765/',{waitUntil:'domcontentloaded'});
const st=await sp.evaluate(()=>[$('#sp-t')?.textContent,$('#sp-b')?.textContent,$('#sp-s')?.textContent]);
ok('launch screen in the app\'s language (繁體)',st[0]==='地圖筆記'&&st[1]==='收藏 · 分享 · 出發'&&st[2]==='Map Notes',st);
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
