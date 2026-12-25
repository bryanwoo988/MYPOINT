// Opening a place: the card opens half way with the place glowing above it, swipe up for the rest, swipe down to close,
// then the place is in the middle of the map and keeps glowing. How it glows is chosen in Settings (2 x 4 looks).
// Plain server on :8766, then: node test/place-view.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'ok   ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};const SHOT=process.env.SHOT;
(async()=>{const b=await chromium.launch();const e=[];
const open=async(w,h,lang)=>{const touch=w<1000,ctx=await b.newContext({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
  const p=await ctx.newPage();p.on('pageerror',x=>e.push(w+' '+x.message));await p.goto('http://localhost:8766/');await p.waitForFunction(()=>!document.querySelector('#splash'),null,{timeout:15000});
  await p.evaluate(l=>{const x=$('#welcome');if(x&&!x.hidden)hideWelcome();setLang(l);closeSheet();const T=M().tags,N=['Bean There Station','The 3C Cafe','Restoran Sri Melur','喜二糖水','Cas & Stan Cafe','Menya Hanabi','老街茶室','Ramen','金和饭店','阿明面包店'];
    PREFS.spots=[['a','宿舍'],['b','家']].map(([id,name],i)=>({id,name,emoji:'🏠',lat:3.1+i/100,lng:101.4}));
    putPlaces(N.map((name,i)=>normP({id:'p'+i,name,tags:[T[i%2].id],addr:'Jalan Setia Murni U13/51',note:i?'':Array(20).fill('干撈麵').join('\n'),lat:3.1+[0,.0011,.0016,.0004,-.0002,.0024,-.0009,-.001,-.0016,-.002][i],lng:101.45+[0,-.0008,.0009,.0011,-.0016,.0003,-.0009,.0012,.0003,-.0017][i]})));map.setView([3.13,101.5],17,{animate:false});},lang);await sleep(300);
  const cdp=touch&&await ctx.newCDPSession(p);
  p.swipe=async(x,y0,y1,x1=x)=>{const T=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});await T('touchStart',x,y0);for(let i=1;i<=8;i++){await T('touchMove',x+(x1-x)*i/8,y0+(y1-y0)*i/8);await sleep(16);}await T('touchEnd');await sleep(550);};
  p.st=()=>p.evaluate(()=>{const S=$('#sheet'),r=S.getBoundingClientRect(),mk=document.querySelector('#map .mk.here'),q=mk?.querySelector('.pin').getBoundingClientRect(),em=mk?.querySelector('em').getBoundingClientRect(),g=document.querySelector('#map .glow'),cb=$('#chips').getBoundingClientRect().bottom;
    const o=[...document.querySelectorAll('#map .mk:not(.sel)')][0];return {open:S.classList.contains('open'),half:S.classList.contains('half'),top:Math.round(r.top),scrim:$('#scrim').classList.contains('on'),name:mk?.querySelector('em').textContent,n:document.querySelectorAll('#map .mk.here').length,
     lit:g?g.className.match(/g-(\w+)/)[1]:'',cy:q&&Math.round(q.y+q.height/2),clear:!!q&&q.top>=cb&&em.bottom<=(S.classList.contains('open')&&innerWidth<760?r.top:innerHeight),others:o?+getComputedStyle(o).opacity:null,cb:Math.round(cb),acts:$('#sheet .acts')?Math.round($('#sheet .acts').getBoundingClientRect().bottom):0};});
  return p;};
await Promise.all([[402,815,'zh-CN'],[320,568,'en'],[430,932,'zh-TW']].map(async([w,h,lang])=>{const T=w+'px: ',p=await open(w,h,lang);
  await p.evaluate(()=>showList());await sleep(400);await p.evaluate(()=>fromList('p0'));await sleep(800);let r=await p.st();
  ok(T+'from the list: half way, map not dimmed, the place glows in the free part',r.open&&r.half&&!r.scrim&&r.n===1&&r.lit==='gold'&&r.others<.5&&r.clear&&r.name==='Bean There Station'&&r.top>h*.36,r);
  if(w>=400)ok(T+'the map buttons are not cut off',r.acts<=h,r.acts);
  if(SHOT)await p.screenshot({path:SHOT+'/pv-'+w+'-half.png'});
  await p.swipe(w/2,h-60,h-260);r=await p.st();ok(T+'swipe up: all of the card',r.open&&!r.half&&r.scrim&&r.top<h*.3,r);
  if(SHOT)await p.screenshot({path:SHOT+'/pv-'+w+'-full.png'});
  await p.swipe(w/2,h*.35,h*.35+160);r=await p.st();ok(T+'swipe down: back to half',r.open&&r.half&&!r.scrim,r);
  await p.swipe(w/2,r.top+60,r.top+90);r=await p.st();ok(T+'a small pull springs back',r.open&&r.half,r.top);
  await p.swipe(w/2,r.top+40,Math.min(h-5,r.top+220));await sleep(300);r=await p.st();ok(T+'swipe down again: closed, the place in the middle and still glowing',!r.open&&r.lit==='gold'&&r.clear&&r.cy>h*.38&&r.cy<h*.62&&r.others<.5,r);
  if(SHOT)await p.screenshot({path:SHOT+'/pv-'+w+'-closed.png'});
  // moved the map yourself: closing leaves it alone
  await p.evaluate(()=>showPlace('p0'));await sleep(700);await p.swipe(w/2,200,150,w/2+60);const c0=await p.evaluate(()=>map.getCenter());r=await p.st();ok(T+'the map can be moved above the card',r.open&&r.half);
  await p.evaluate(()=>closeSheet());await sleep(500);const c1=await p.evaluate(()=>map.getCenter());ok(T+'moved by you: closing does not move it back',Math.abs(c0.lat-c1.lat)<1e-6&&Math.abs(c0.lng-c1.lng)<1e-6);
  // another pin: its card, its glow
  await p.evaluate(()=>showPlace('p4'));await sleep(700);r=await p.st();ok(T+'another place: only that one glows, half way again',r.half&&r.n===1&&r.name.startsWith('Cas'),r.name);
  // a tap on the empty map: card away, then light off
  const spot=await p.evaluate(()=>{const cb=$('#chips').getBoundingClientRect().bottom;for(let y=cb+12;y<innerHeight*.45;y+=8)for(let x=10;x<innerWidth-10;x+=12){const q=document.elementFromPoint(x,y);if(q&&q.closest('#map')&&!q.closest('.leaflet-marker-icon,button'))return {x,y};}});
  await p.touchscreen.tap(spot.x,spot.y);await sleep(900);r=await p.st();ok(T+'a tap on the map: the card goes, the light stays',!r.open&&r.n===1,r);
  const sp2=await p.evaluate(()=>{const cb=$('#chips').getBoundingClientRect().bottom;for(let y=cb+12;y<innerHeight*.6;y+=8)for(let x=10;x<innerWidth-80;x+=12){const q=document.elementFromPoint(x,y);if(q&&q.closest('#map')&&!q.closest('.leaflet-marker-icon,button'))return {x,y};}});
  await p.touchscreen.tap(sp2.x,sp2.y);await sleep(700);r=await p.st();ok(T+'one more tap: all as usual',r.n===0&&!r.lit&&r.others===1,r);
  // zoomed out it stays on its own; far away the light is off
  await p.evaluate(()=>{showPlace('p0');closeSheet();map.setZoom(12,{animate:false});});await sleep(500);r=await p.st();ok(T+'zoomed out: on its own, still glowing, not in a circle',r.n===1&&!!r.lit&&r.name==='Bean There Station',r);
  await p.evaluate(()=>{map.setView([3.1,101.45],17,{animate:false});map.panBy([1500,0],{animate:false});});await sleep(400);ok(T+'moved far away: light out',await p.evaluate(()=>$('#map').classList.contains('far')));
  await p.evaluate(()=>map.setView([3.1,101.45],17,{animate:false}));await sleep(400);ok(T+'back in view: on again',await p.evaluate(()=>!$('#map').classList.contains('far')&&!!document.querySelector('#map .glow')));
  // editing and adding: no glow in the way
  await p.evaluate(()=>editPlace('p0'));await sleep(500);r=await p.evaluate(()=>[document.querySelectorAll('#map .glow').length,$('#map').classList.contains('focus')]);ok(T+'while editing: no glow, nothing faded',!r[0]&&!r[1],r);await p.evaluate(()=>closeSheet());await sleep(400);
  // Settings: every mix
  await p.evaluate(()=>{showPlace('p0');closeSheet();showSettings();});await sleep(500);
  const all=await p.evaluate(async()=>{const o=[];for(const m of ['focus','glow'])for(const g of GLOWS){const S=$('#sheet');S.querySelector(`[onclick="setGlow('sel','${m}')"]`).click();S.querySelector(`[onclick="setGlow('glow','${g}')"]`).click();await new Promise(r=>setTimeout(r,60));
    const G=document.querySelector('#map .glow'),n=[...document.querySelectorAll('#map .mk:not(.sel)')][0],pv=S.querySelector('.gpv');o.push(G.classList.contains('g-'+g)&&(getComputedStyle(n).opacity<.5)===(m==='focus')&&!!pv.querySelector('.g-'+g)&&pv.classList.contains('focus')===(m==='focus')&&S.querySelectorAll('.thc.on .g-'+g).length===1);}return o;});
  ok(T+'settings: all 8 mixes work at once on the map and in the preview',all.length===8&&all.every(Boolean),all);
  const fit=await p.evaluate(()=>{const S=$('#sheet'),b=[...S.querySelectorAll('[onclick^="setGlow"]')];return b.every(x=>x.scrollWidth<=x.clientWidth+1&&x.getBoundingClientRect().height>=36)&&S.scrollWidth<=S.clientWidth;});ok(T+'settings: nothing cut off',fit);
  ok(T+'the choice is remembered',await p.evaluate(()=>{const q=normPrefs(JSON.parse(localStorage.getItem(PKEY)));return q.sel==='glow'&&q.glow==='spot';}));
  if(SHOT){await p.evaluate(()=>{setGlow('glow','gold');setGlow('sel','focus');const S=$('#sheet');S.scrollTop=S.querySelector('.gpv').offsetTop-90;});await sleep(3300);await p.screenshot({path:SHOT+'/pv-'+w+'-set.png'});
    if(w===402){for(const g of ['ring','white','spot']){await p.evaluate(g=>{setGlow('glow',g);setGlow('sel',g==='white'?'focus':'glow');closeSheet();showPlace('p0');closeSheet();},g);await sleep(3600);await p.screenshot({path:SHOT+'/pv-g-'+g+'.png'});}}}
  await p.context().close();}));
{const p=await open(1280,800,'zh-CN');await p.evaluate(()=>showPlace('p0'));await sleep(700);const r=await p.st();ok('1280px: the card is beside the map as before, the place glows',r.open&&!r.half&&r.n===1&&r.clear&&!!r.lit,r);
 const c=await p.evaluate(async()=>{const a=map.getCenter();closeSheet();await new Promise(r=>setTimeout(r,500));return map.getCenter().distanceTo(a)<.01;});ok('1280px: closing does not move the map, it still glows',c&&(await p.st()).n===1);if(SHOT)await p.screenshot({path:SHOT+'/pv-1280.png'});await p.context().close();}
ok('no page errors',!e.length,e);await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
