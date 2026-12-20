// The place card's top: copy / share / close have the top row to themselves, so a long name gets the full width
// and is never covered by them — with or without a "back" button. Plain server on :8766, then: node test/card-head.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();const e=[];
const NAME='荳荳多肉植物與小雜貨荳荳多肉植物與小雜貨';
for(const [label,vp,touch] of [['phone',{width:390,height:844},true],['small phone',{width:320,height:640},true],['computer',{width:1280,height:800},false]]){
  const ctx=await b.newContext({viewport:vp,isMobile:touch,hasTouch:touch,locale:'zh-CN',serviceWorkers:'block'});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
  const p=await ctx.newPage();p.on('pageerror',x=>e.push(x.message));
  await p.goto('http://localhost:8766/');await sleep(2500);
  await p.evaluate(n=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang('zh-CN');
    putPlaces([normP({id:'a',name:n,addr:'建安里建明路一段168-1號',lat:3.1073,lng:101.4567}),normP({id:'b',name:'Short',lat:3.108,lng:101.457})]);showPlace('a');},NAME);await sleep(700);
  const m=()=>p.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),h=r('#sheet .ph h2'),hit=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
    const bt=['#sheet .pcopy','#sheet .pshare','#sheet > .x, #sheet .x:not(.pcopy):not(.pshare)'].map(r),sh=r('#sheet');
    return {covered:bt.some(x=>hit(x,h)),below:bt.every(x=>h.top>=x.bottom-1),right:Math.round(sh.right-h.right),top:Math.round(h.top-sh.top),lines:Math.round(h.height/parseFloat(getComputedStyle(document.querySelector('#sheet .ph h2')).lineHeight)),inside:h.right<=sh.right};});
  let a=await m();
  ok(label+': a long name is not covered by copy / share / close; it starts under them',!a.covered&&a.below&&a.inside,a);
  ok(label+': the name uses the width up to the card\'s edge (no empty strip kept for buttons)',a.right<=32,a);
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/head-'+label.replace(' ','')+'.png'});
  // from the list: a "back" button on the left of the same row; the name stays in the same place
  await p.evaluate(()=>{showList();});await sleep(400);await p.evaluate(()=>fromList('a'));await sleep(700);
  const c=await m(),back=await p.evaluate(()=>{const k=document.querySelector('#sheet .pill.back');if(!k)return null;const r=k.getBoundingClientRect(),c=document.querySelector('#sheet .pcopy').getBoundingClientRect();return {clear:r.right<c.left,sameRow:r.top<c.bottom&&c.top<r.bottom};});
  ok(label+': opened from the list: the back button shares the top row with them, nothing overlaps',back&&back.clear&&back.sameRow&&!c.covered,{back,c});
  ok(label+': the name sits at the same height with or without the back button',Math.abs(c.top-a.top)<=3,{without:a.top,with:c.top});
  await ctx.close();}
ok('no page errors',!e.length,e);
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
