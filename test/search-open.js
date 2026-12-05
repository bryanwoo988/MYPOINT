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
