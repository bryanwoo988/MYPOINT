// Welcome page after signing out: the launch screen slides the welcome card in. If the page is drawn again in the
// middle of that (the sign-in state arrives), the card must still come up, not stay below the screen (all orange).
// Needs the Firebase emulator (auth 9099, firestore 8080) and the repo on :8766. node test/welcome-race.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();
async function run(when){
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-TW',serviceWorkers:'block'});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:CFG}));
  await ctx.addInitScript(()=>{try{localStorage.setItem('mapnote.welcome','show');localStorage.setItem('mapnote.v2','{}');}catch(e){}});   // just signed out
  await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
  const p=await ctx.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));
  await p.goto('http://localhost:8766/');
  // wait for the moment, then draw the welcome page again (what the sign-in answer does)
  await p.waitForFunction(w=>{const sp=$('#splash');return w==='before'?!!sp:w==='glide'?(sp?.classList.contains('out')&&sp.style.backgroundColor==='transparent'):w==='fade'?sp?.classList.contains('out'):!sp;},when,{timeout:8000});
  await p.evaluate(()=>showWelcome());
  await p.waitForFunction(()=>!$('#splash'),null,{timeout:8000});await sleep(800);
  const r=await p.evaluate(()=>{const c=$('#welcome .wcard')?.getBoundingClientRect(),h=$('#welcome .hero');
    return {card:c&&Math.round(c.top),bottom:c&&Math.round(c.bottom),H:innerHeight,hero:h&&getComputedStyle(h).opacity,splash:!!$('#splash'),google:!!$('#welcome .wbtn.g')};});
  ok(`redrawn ${when}: the card with the sign-in buttons is on screen`,r.card!=null&&r.card<r.H*0.7&&r.bottom<=r.H+1&&r.google,r);
  ok(`redrawn ${when}: logo and title visible, launch screen gone`,r.hero==='1'&&!r.splash,r);
  ok(`redrawn ${when}: no page errors`,!e.length,e);
  await ctx.close();
}
for(const w of ['before','glide','fade','after'])await run(w);
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
