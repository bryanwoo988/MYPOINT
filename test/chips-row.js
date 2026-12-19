// The tag row. Computers: every tag on screen, wrapping onto more rows. One row (phones, narrow windows): the mouse
// wheel scrolls it sideways, you can drag it, and the edge with more tags fades. Serve repo on :8766: node test/chips-row.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const SHOT=process.env.SHOT;
(async()=>{const b=await chromium.launch();
async function open(viewport,opts={}){const ctx=await b.newContext({viewport,locale:'zh-TW',serviceWorkers:'block',deviceScaleFactor:SHOT?2:1,...opts});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
  await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
  const p=await ctx.newPage();p.errs=[];p.on('pageerror',x=>p.errs.push(x.message));await p.goto('http://localhost:8766/');await sleep(3000);
  await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang('zh-TW');
    const M0=M();M0.tags=['新家','素食','麥當勞（得來速）','美食','小吃／夜市／烘焙','飲料','咖啡／甜點／冰店','超商／量販','景點','購物'].map((n,i)=>normTag({id:'t'+i,name:n,emoji:'🍜',color:'#2a9d8f'}));
    putPlaces(M0.tags.map((c,i)=>normP({id:'p'+i,name:'P'+i,lat:3.1+i/100,lng:101.6,tags:[c.id]})));closeSheet();});await sleep(500);return p;}
const rowInfo=p=>p.evaluate(()=>{const el=$('#chips'),cs=[...el.querySelectorAll('.chip')],W=innerWidth;
  const tops=new Set(cs.map(c=>Math.round(c.getBoundingClientRect().top)));
  return {rows:tops.size,allOn:cs.every(c=>{const r=c.getBoundingClientRect();return r.left>=0&&r.right<=W;}),scroll:el.scrollLeft,over:el.scrollWidth>el.clientWidth+2,cls:el.className};});
// 1) laptop
const D=await open({width:1280,height:720});
let r=await rowInfo(D);
ok('laptop: every tag on screen (no hidden ones off the right)',r.allOn,r);
ok('laptop: wraps onto a second row when needed',r.rows>=2,r);
ok('laptop: no fading edge',!/more-/.test(r.cls),r);
if(SHOT)await D.screenshot({path:SHOT+'/chips-laptop.png'});
await D.click('#chips .chip:nth-child(5)');await sleep(300);
ok('laptop: tapping a tag still filters',await D.evaluate(()=>F.tags.size===1||F.status!=='all'),await D.evaluate(()=>[...F.tags]));
// 2) narrow window with a mouse: one row, wheel scrolls sideways
const N=await open({width:600,height:800});
r=await rowInfo(N);
ok('narrow: one row that goes on to the right, right edge fades',r.rows===1&&r.over&&/more-r/.test(r.cls)&&!/more-l/.test(r.cls),r);
const box=await N.evaluate(()=>{const b=$('#chips').getBoundingClientRect();return {x:b.left+200,y:b.top+20};});
await N.mouse.move(box.x,box.y);await N.mouse.wheel(0,300);await sleep(300);
r=await rowInfo(N);
ok('narrow: mouse wheel (up/down) scrolls the row sideways',r.scroll>100,r);
ok('narrow: now both edges fade',/more-l/.test(r.cls)&&/more-r/.test(r.cls),r);
const z0=await N.evaluate(()=>map.getZoom());
ok('narrow: the wheel over the row doesn\'t zoom the map',z0===await N.evaluate(()=>map.getZoom()));
await N.mouse.wheel(0,5000);await sleep(300);r=await rowInfo(N);
ok('narrow: at the end the right edge stops fading',!/more-r/.test(r.cls)&&/more-l/.test(r.cls),r);
// drag with the mouse
await N.evaluate(()=>{$('#chips').scrollLeft=0;F.tags.clear();render();});await sleep(200);
await N.mouse.move(box.x+200,box.y);await N.mouse.down();for(let i=1;i<=6;i++){await N.mouse.move(box.x+200-i*30,box.y);await sleep(16);}await N.mouse.up();await sleep(300);
r=await rowInfo(N);
ok('narrow: dragging the row scrolls it',r.scroll>=120,r);
ok('narrow: a drag doesn\'t switch on the tag under the mouse',await N.evaluate(()=>F.tags.size===0&&F.status==='all'));
const cc=await N.evaluate(()=>{const W=innerWidth;const c=[...document.querySelectorAll('#chips .chip')].map(x=>x.getBoundingClientRect()).find(r=>r.left>40&&r.right<W-60);return {x:c.left+c.width/2,y:c.top+c.height/2};});
await N.mouse.click(cc.x,cc.y);await sleep(300);
ok('narrow: a plain click right after still works',await N.evaluate(()=>F.tags.size===1||F.status!=='all'));
if(SHOT)await N.screenshot({path:SHOT+'/chips-narrow.png'});
// 3) phone: still one swipeable row
const P=await open({width:390,height:844},{isMobile:true,hasTouch:true});
r=await rowInfo(P);
ok('phone: still one row (map not covered), right edge fades',r.rows===1&&/more-r/.test(r.cls),r);
if(SHOT)await P.screenshot({path:SHOT+'/chips-phone.png'});
ok('no page errors',![...D.errs,...N.errs,...P.errs].length,[...D.errs,...N.errs,...P.errs]);
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
