// iPhone sometimes leaves the page pushed up after the keyboard goes away: buttons look fine but taps miss them.
// The app puts the page straight back whenever nothing is being typed. Serve repo on :8766, then: node test/page-shift.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-CN',serviceWorkers:'block'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
const p=await ctx.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));
await p.goto('http://localhost:8766/');await sleep(3500);
await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();
  // let the page scroll at all (like Safari does while the keyboard is up)
  const pad=document.createElement('div');pad.id='pad';pad.style.cssText='height:2000px';document.body.appendChild(pad);});
// pushed up while typing: left alone (Safari is showing the box)
await p.evaluate(()=>showAdd());await sleep(500);
await p.evaluate(()=>{$('#q').focus();scrollTo(0,200);});await sleep(200);
// keyboard goes away, page left pushed up → put back
await p.evaluate(()=>{$('#q').blur();scrollTo(0,200);});await sleep(600);
ok('keyboard gone: page put straight back',await p.evaluate(()=>scrollY)===0,await p.evaluate(()=>scrollY));
await p.evaluate(()=>closeSheet());await sleep(500);
// pushed up with nothing being typed (e.g. coming back to the app) → put back at once
await p.evaluate(()=>scrollTo(0,300));await sleep(200);
ok('nothing typed: any push is undone',await p.evaluate(()=>scrollY)===0,await p.evaluate(()=>scrollY));
// and the buttons are where they look: a tap on the search button opens search
await p.evaluate(()=>$('#pad').remove());
const r=await p.evaluate(()=>{const b=$('#qbtn').getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2};});
await p.touchscreen.tap(r.x,r.y);await sleep(600);
ok('the search button works',await p.evaluate(()=>$('#sheet').classList.contains('open')&&!!$('#q')));
ok('no page errors',!e.length,e);
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
