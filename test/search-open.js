// Phones: tapping search opens the panel straight at the top (no rising from the bottom, then jumping up),
// with the search box focused at once. Desktop keeps the panel where it was. Serve repo on :8766, then: node test/search-open.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();
async function open(opts){const ctx=await b.newContext({locale:'zh-CN',serviceWorkers:'block',...opts});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
  await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
  const p=await ctx.newPage();p.errs=[];p.on('pageerror',x=>p.errs.push(x.message));await p.goto('http://localhost:8766/');await sleep(3500);
  await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();});return p;}
// watch the panel every frame from the tap on
const watch=p=>p.evaluate(()=>new Promise(res=>{const tops=[],H=innerHeight;let n=0;
  const f=()=>{const r=$('#sheet').getBoundingClientRect();if(r.top<H&&r.bottom>0)tops.push(Math.round(r.top));if(++n<40)requestAnimationFrame(f);else res({tops,H,focus:document.activeElement?.id});};
  $('#qbtn').click();f();}));
const P=await open({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
let w=await watch(P);
ok('phone: the panel is only ever seen at the top',w.tops.length&&Math.max(...w.tops)<w.H*0.25,w.tops.slice(0,12));
ok('phone: search box focused right away',w.focus==='q',w.focus);
await P.fill('#q','ramen');await sleep(300);
ok('phone: still at the top while typing',await P.evaluate(()=>$('#sheet').getBoundingClientRect().top<innerHeight*0.25));
// swiping the results puts the keyboard away; a tap doesn't; the search key does too
const cdp=await P.context().newCDPSession(P);
const swipe=async(x,y1,y2)=>{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:y1}]});
  for(let i=1;i<=5;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y1+(y2-y1)*i/5}]});await sleep(16);}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await sleep(300);};
const st=()=>P.evaluate(()=>({focus:document.activeElement?.id,typing:document.documentElement.classList.contains('typing'),top:$('#sheet').getBoundingClientRect().top<innerHeight*0.25}));
await P.evaluate(()=>{const r=$('#results');r.innerHTML='<div style="height:900px">results</div>';});
let r0=await P.evaluate(()=>{const r=$('#sheet .qsticky').getBoundingClientRect();return {x:195,y:Math.round(r.bottom+40)};});
// the page notes where the finger is and what has focus on each move (results may be redrawn under the finger)
await P.evaluate(()=>{window.TL=[];document.addEventListener('touchstart',e=>e.target.addEventListener('touchmove',e=>setTimeout(()=>TL.push([e.touches[0].clientY|0,document.activeElement.id])),{passive:true}),{passive:true})});
await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r0.x,y:r0.y}]});
for(const d of [2,4,6,8,10,30,45,60]){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:r0.x,y:r0.y+d}]});await sleep(16);}
await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await sleep(300);
const TL=await P.evaluate(()=>TL);
ok('a small wobble keeps the keyboard, moving on into a swipe puts it away',TL.length&&TL.filter(([y])=>y-r0.y<=12).every(([,f])=>f==='q')&&TL.at(-1)[1]!=='q',TL);
await P.evaluate(()=>{$('#q').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));$('#q').focus();$('#q').click();});await sleep(300);
await swipe(r0.x,r0.y+60,r0.y);
let s1=await st();
ok('swiping the results puts the keyboard away, panel stays up top (no drop to the bottom)',s1.focus!=='q'&&s1.top,s1);
ok('... with more room for the results',await P.evaluate(()=>{$('#results').innerHTML='<div style="height:1200px">r</div>';return 1;})&&await P.evaluate(()=>$('#sheet').getBoundingClientRect().height>innerHeight*0.6),await P.evaluate(()=>[document.documentElement.className,getComputedStyle($('#sheet')).maxHeight,$('#sheet').getBoundingClientRect().height]));
await P.evaluate(()=>{$('#q').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));$('#q').focus();$('#q').click();});await sleep(300);
const qb=await P.evaluate(()=>{const r=$('#q').getBoundingClientRect();return {x:r.left+40,y:r.top+r.height/2};});
await swipe(qb.x,qb.y,qb.y+30);
ok('a drag that starts on the search box itself keeps the keyboard',(await st()).focus==='q',await st());
await P.press('#q','Enter');await sleep(300);
s1=await st();
ok('the keyboard\'s search key puts the keyboard away, text kept, panel stays up top',s1.focus!=='q'&&s1.top&&await P.inputValue('#q')==='ramen',[s1,await P.inputValue('#q')]);
// closing it from up there: it fades where it is, nothing slides across the screen, and the next panel opens normally
const fade=await P.evaluate(()=>new Promise(res=>{const seen=[];closeSheet();let n=0;const f=()=>{const r=$('#sheet').getBoundingClientRect(),o=+getComputedStyle($('#sheet')).opacity;
  if(o>0.05&&r.top<innerHeight&&r.bottom>0)seen.push(Math.round(r.top));if(++n<30)requestAnimationFrame(f);else res({seen,typing:document.documentElement.classList.contains('typing')});};f();}));
ok('closing from up top: seen only up top while fading, then put away',fade.seen.every(y=>y<844*0.25)&&!fade.typing,fade);
await P.evaluate(()=>{$('#q').value='';showAdd('ramen');});await sleep(400);
await P.evaluate(()=>{$('#q').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));$('#q').focus();$('#q').click();});await sleep(300);
await P.press('#q','Enter');await sleep(300);
// a form (not a search box) keeps the keyboard while you scroll
await P.evaluate(()=>{closeSheet();putPlaces(Array.from({length:12},(_,i)=>normP({id:'p'+i,name:'Place '+i,lat:3.1+i/100,lng:101.6})));showList();});await sleep(600);
await P.focus('#lf');await sleep(300);
const lr=await P.evaluate(()=>{const r=$('#sheet').getBoundingClientRect();return {x:195,y:Math.round(r.bottom-60)};});
await swipe(lr.x,lr.y,lr.y-60);
ok('list filter box: swiping puts the keyboard away too',(await st()).focus!=='lf',await st());
ok('list: the panel goes back down (only search stays up top)',!(await st()).typing,await st());
await P.evaluate(()=>closeSheet());await sleep(500);
w=await watch(P);
ok('phone: opening it again also at the top',w.tops.length&&Math.max(...w.tops)<w.H*0.25,w.tops.slice(0,12));
await P.evaluate(()=>{closeSheet();$('#q')?.blur();});await sleep(500);
await P.evaluate(()=>showList());await sleep(600);
ok('phone: other panels (list) still open from the bottom',await P.evaluate(()=>$('#sheet').getBoundingClientRect().bottom>=innerHeight-2&&!document.documentElement.classList.contains('typing')));
ok('phone: no page errors',!P.errs.length,P.errs);
const D=await open({viewport:{width:1280,height:800}});
w=await watch(D);await sleep(500);
ok('desktop: panel stays in its usual corner',await D.evaluate(()=>{const r=$('#sheet').getBoundingClientRect();return r.bottom>=innerHeight-30&&r.right>=innerWidth-30;}));
ok('desktop: search box focused',w.focus==='q',w.focus);
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
