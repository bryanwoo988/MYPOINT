// Places at one spot are drawn apart when zoomed in, every one can be tapped. Repo on :8766. node test/spread.js  SHOT=dir
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms)),SHOT=process.env.SHOT;let F=0;
const ok=(n,c,x='')=>{if(!c)F++;console.log((c?'ok   ':'FAIL ')+n,x===''?'':JSON.stringify(x));};
(async()=>{const b=await chromium.launch();
for(const [w,h,touch] of [[390,844,true],[1280,800,false]]){const D=w+'px: ';
const ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:SHOT?2:1,isMobile:touch,hasTouch:touch,locale:'zh-CN',serviceWorkers:'block'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
const p=await ctx.newPage();p.on('pageerror',e=>ok(D+'page error',false,e.message));await p.goto('http://localhost:8766/');await p.waitForFunction(()=>!$('#splash'),null,{timeout:9000});
await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();
  window.set=(n,extra=[])=>{closeSheet();clearTags();F.status='all';M().places.length=0;const T=M().tags,N=['新井茶-中壢長沙店','炸翻天','漢堡王','阿明麵包店','老街豆花'];putPlaces([...Array.from({length:n},(_,i)=>normP({id:'s'+i,name:N[i]||'店 '+i,lat:24.957,lng:121.226,tags:[T[i%T.length].id]})),...extra]);};
  window.see=()=>[...document.querySelectorAll('.mk')].map(e=>{const r=e.querySelector('.pin').getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,t=document.elementFromPoint(x,y);return {x,y,top:!!t&&e.contains(t),name:e.querySelector('em')?.textContent,em:!!e.querySelector('em')?.offsetWidth};});
  window.minD=a=>{let m=1e9;a.forEach((p,i)=>a.slice(i+1).forEach(q=>m=Math.min(m,Math.hypot(p.x-q.x,p.y-q.y))));return Math.round(m);};});
const tap=async s=>{touch?await p.touchscreen.tap(s.x,s.y):await p.mouse.click(s.x,s.y);await sleep(500);};
for(const n of [2,3,5,9,20])for(const z of n===2||n===5?[16,17,18,19]:[18]){
  const r=await p.evaluate(async([n,z])=>{set(n);map.setView([24.957,121.226],z,{animate:false});await new Promise(r=>setTimeout(r,250));const a=see(),d=document.querySelector('.spot0 circle').getBoundingClientRect(),q=map.latLngToContainerPoint([24.957,121.226]);
    return {n:a.length,top:a.filter(x=>x.top).length,names:a.filter(x=>x.em).length,d:minD(a),dot:Math.hypot(d.x+d.width/2-q.x,d.y+d.height/2-q.y)<1.5,lines:document.querySelectorAll('.spot0 line').length*(document.querySelector('.spot0').getBoundingClientRect().width>0)};},[n,z]);
  ok(D+n+' at one spot, zoom '+z+': all apart and on top, dot at the real spot',r.n===n&&r.top===n&&r.d>=33&&r.dot&&r.lines===n&&(n>5||r.names===n),r);}
if(SHOT){for(const n of [2,5,9]){await p.evaluate(n=>{set(n,[normP({id:'z',name:'彤媽媽麵食館',lat:24.95701,lng:121.22613,tags:[M().tags[2].id]})]);map.setView([24.957,121.226],19,{animate:false});},n);await sleep(300);await p.screenshot({path:`${SHOT}/spread-${w}-${n}.png`});}}
// tapping either opens that one; its data is not changed
await p.evaluate(()=>{set(2);map.setView([24.957,121.226],19,{animate:false});});await sleep(300);
for(const name of ['炸翻天','新井茶-中壢長沙店']){const s=(await p.evaluate(()=>see())).find(x=>x.name===name);await tap(s);const g=await p.evaluate(()=>[live(M()).find(x=>x.id===selId)?.name,live(M()).every(x=>x.lat===24.957&&x.lng===121.226)]);ok(D+'tapping '+name+' opens it, the place itself has not moved',g[0]===name&&g[1],g);
  await p.evaluate(()=>{closeSheet();map.setView([24.957,121.226],19,{animate:false});});await sleep(400);}
// only one left by a filter: it goes back to the real spot, no dot
const f=await p.evaluate(async()=>{toggleTag(live(M())[1].tags[0]);await new Promise(r=>setTimeout(r,200));const a=see(),q=map.latLngToContainerPoint([24.957,121.226]),r={n:a.length,x:Math.round(a[0].x-q.x),dots:document.querySelectorAll('.spot0').length};clearTags();render();await new Promise(r=>setTimeout(r,200));return {...r,back:see().length,dot2:document.querySelectorAll('.spot0').length};});
ok(D+'a filter leaves one: at its real spot; filter off: apart again',f.n===1&&Math.abs(f.x)<=1&&f.dots===0&&f.back===2&&f.dot2===1,f);
// next door (far enough apart): left alone. A neighbour in the way: still nobody covered
const nb=await p.evaluate(async()=>{const at=(x,y)=>{const l=map.containerPointToLatLng(map.latLngToContainerPoint([24.957,121.226]).add([x,y]));return {lat:l.lat,lng:l.lng};},P=(id,x,y)=>normP({id,name:id,...at(x,y),tags:[M().tags[0].id]}),o={};
  const w=async()=>{await new Promise(r=>setTimeout(r,250));return see();};
  set(0,[P('a',0,0),P('b',42,0)]);let a=await w();o.next=[minD(a),document.querySelectorAll('.spot0').length];
  set(2,[P('l',-24,-12),P('u',0,-44)]);a=await w();o.busy=[minD(a),a.filter(x=>x.top).length,a.length];return o;});
ok(D+'next door: not moved',nb.next[0]===42&&nb.next[1]===0,nb.next);const side=await p.evaluate(async()=>{const at=(x,y)=>{const l=map.containerPointToLatLng(map.latLngToContainerPoint([24.957,121.226]).add([x,y]));return {lat:l.lat,lng:l.lng};};set(2,[normP({id:'n',name:'彤媽媽麵食館',...at(42,-8),tags:[M().tags[2].id]})]);await new Promise(r=>setTimeout(r,250));const a=see(),s=a.filter(x=>x.name!=='彤媽媽麵食館');return [Math.round(s[0].y-s[1].y),minD(a),a.filter(x=>x.em).length];});
ok(D+'as in the recording (a shop 42px to the right): side by side, all named',side[0]===0&&side[1]>=34&&side[2]===3,side);
ok(D+'a neighbour close by: every pin still on top',nb.busy[1]===nb.busy[2]&&nb.busy[0]>=26,nb.busy);
// a street with hundreds
const st=await p.evaluate(async()=>{let s=7;const R=()=>(s=(s*16807)%2147483647)/2147483647;set(0,Array.from({length:3000},(_,i)=>normP({id:'q'+i,name:'大 '+i,lat:24.95+R()*.02,lng:121.22+R()*.02,tags:[M().tags[0].id]})));const o=[];for(const z of [16,17,18]){map.setView([24.957,121.226],15,{animate:false});await new Promise(r=>setTimeout(r,250));const t=performance.now();map.setView([24.957,121.226],z,{animate:false});o.push(Math.round(performance.now()-t));}return o;});
ok(D+'3000 places close together: still quick',Math.max(...st)<900,st);
await ctx.close();}
await b.close();console.log(F?F+' FAILED':'ALL PASSED');process.exit(F?1:0);})();
