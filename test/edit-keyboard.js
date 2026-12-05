// Edit form on a phone: the Google Maps link box stays usable with the keyboard up, and 「粘贴」 fills it without typing.
// Serve the repo on :8766, then: node test/edit-keyboard.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'zh-CN',serviceWorkers:'block',permissions:['clipboard-read','clipboard-write']});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null;'}));
await ctx.route(/^https:/,r=>r.fulfill({status:404,body:''}));
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{const v=new EventTarget();let H=null;Object.defineProperty(v,'height',{get:()=>H??innerHeight});v.offsetTop=0;v.width=390;v.scale=1;Object.defineProperty(window,'visualViewport',{value:v});
  window.__kb=(h,top=0)=>{H=h;v.offsetTop=top;v.dispatchEvent(new Event('resize'));};});
await p.goto('http://localhost:8766/');await sleep(1500);
await p.evaluate(()=>{putPlaces([normP({id:'k1',name:'金和饭店',lat:3.2,lng:101.6,tags:['food'],note:'干捞面👍👍👍',status:'been',rating:5})]);editPlace('k1');});await sleep(500);
const R=()=>p.evaluate(()=>{const g=$('#f-gurl').getBoundingClientRect(),s=$('#sheet').getBoundingClientRect(),h=document.documentElement.classList;return {gTop:g.top,gBot:g.bottom,sTop:s.top,sBot:s.bottom,kb:h.contains('kb'),typing:h.contains('typing')};});
// 1) the phone reports the keyboard: sheet sits above it and the link box is visible inside it
await p.evaluate(()=>{$('#f-gurl').focus();__kb(470);});await sleep(300);
let r=await R();
ok('keyboard reported: sheet at the top, fits above it, link box visible',r.kb&&r.typing&&r.sTop<70&&r.sBot<=470&&r.gTop>=r.sTop&&r.gBot<=r.sBot,r);
await p.evaluate(()=>{document.activeElement.blur();__kb(844);});await sleep(300);
// 2) the phone doesn't report it (iPhone home-screen app bug): sheet moves to the top half, link box visible there
await p.evaluate(()=>{$('#sheet').scrollTop=0;$('#f-gurl').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));$('#f-gurl').focus();$('#f-gurl').click();});await sleep(50);
r=await R();
ok('keyboard not reported: sheet moves to the top half right away, link box visible',r.typing&&!r.kb&&r.sTop<70&&r.sBot<=844*0.44+70&&r.gTop>=r.sTop&&r.gBot<=r.sBot,r);
await p.evaluate(()=>document.activeElement.blur());await sleep(400);
r=await R();
ok('done typing: back to the bottom',!r.typing&&Math.abs(r.sBot-844)<2,r);
// 3) paste button
await p.evaluate(()=>navigator.clipboard.writeText('金和饭店 https://maps.app.goo.gl/AbC123xyz'));
await p.tap('.paste');await sleep(300);
ok('「粘贴」 does not open the keyboard',await p.evaluate(()=>document.activeElement.id!=='f-gurl'&&!document.documentElement.classList.contains('typing')));
ok('「粘贴」 fills the link from the clipboard',await p.evaluate(()=>$('#f-gurl').value)==='https://maps.app.goo.gl/AbC123xyz');
await p.evaluate(()=>$('#f-save').click());await sleep(400);
ok('saved with the link',await p.evaluate(()=>M().places.find(x=>x.id==='k1').gurl)==='https://maps.app.goo.gl/AbC123xyz');
await p.evaluate(()=>{navigator.clipboard.writeText('');editPlace('k1');$('#f-gurl').value='';});await sleep(300);
await p.click('.paste');await sleep(300);
ok('empty clipboard: tells you how to copy the link',await p.evaluate(()=>document.body.textContent.includes('剪贴板是空的')));
await p.evaluate(()=>{navigator.clipboard.readText=()=>Promise.reject(new DOMException('no','NotAllowedError'));});await p.tap('.paste');await sleep(300);
ok('clipboard refused: a hint, still no keyboard',await p.evaluate(()=>document.body.textContent.includes('长按输入框')&&document.activeElement.id!=='f-gurl'));
await p.evaluate(()=>{closeSheet();putPlaces(Array.from({length:10},(_,i)=>normP({id:'s'+i,name:'Gombak '+i,lat:3.2,lng:101.6+i/100,tags:['food']})));});await sleep(300);
await p.tap('#qbtn');await sleep(500);await p.evaluate(()=>$('#q').focus());await p.keyboard.type('Gombak');await sleep(800);
const q=await p.evaluate(()=>{const a=$('#q').getBoundingClientRect(),s=$('#sheet').getBoundingClientRect();return {qTop:a.top,qBot:a.bottom,sTop:s.top,sBot:s.bottom,n:document.querySelectorAll('#mine .item').length};});
ok('search on a phone: box at the top, results under it, above where the keyboard is',q.sTop<70&&q.qTop>=q.sTop&&q.qBot<200&&q.sBot<=844*0.44+70&&q.n>3,q);
ok('no page errors',!errs.length,errs);
await b.close();console.log(fails?`${fails} FAILED`:'ALL PASSED');process.exit(fails?1:0);})();
