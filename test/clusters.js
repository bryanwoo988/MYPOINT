// Serve repo on :8766, then: node test/clusters.js
// Crowded maps: places too close together become one circle with a number, and names never cover each other.
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));let F=0;
const ok=(n,c,x='')=>{if(!c)F++;console.log((c?'ok   ':'FAIL ')+n,x===''?'':JSON.stringify(x));};
(async()=>{const b=await chromium.launch();
for(const [w,h,touch] of [[390,844,true],[1280,800,false]]){const D=w+'px: ';
const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,locale:'zh-CN',serviceWorkers:'block'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
const p=await ctx.newPage();p.on('pageerror',e=>ok(D+'page error',false,e.message));await p.goto('http://localhost:8766/');await sleep(2000);
await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();let s=7;const R=()=>(s=(s*16807)%2147483647)/2147483647,G=()=>R()+R()+R()+R()-2;const ps=[];
  const add=(a,o)=>{const i=ps.length;ps.push(normP({id:'p'+i,name:'地点名字 '+i,lat:a,lng:o,tags:[i%3?'food':'cafe'],status:i%4?'want':'been'}));};
  for(let i=0;i<22;i++)add(24.9505-i*.00033+G()*.00012,121.229+i*.00009+G()*.0005);
  for(let i=0;i<150;i++)add(24.957+G()*.013,121.226+G()*.016);for(let i=0;i<56;i++)add(24.975+G()*.05,121.23+G()*.06);
  putPlaces(ps);closeSheet();map.setView([24.957,121.226],11,{animate:false});
  window.ST=()=>{const nums=[...document.querySelectorAll('.mc')].map(e=>+e.textContent),box=[...document.querySelectorAll('.mc,.mk .pin')].map(e=>{const r=e.getBoundingClientRect(),q=e.classList.contains('mc');return {x:r.x+r.width/2,y:r.y+r.height/2,r:q?r.width/2:17};});
    let touch=0;for(let i=0;i<box.length;i++)for(let j=i+1;j<box.length;j++)if(Math.hypot(box[i].x-box[j].x,box[i].y-box[j].y)<box[i].r+box[j].r-2)touch++;
    return {groups:nums.length,sum:nums.reduce((a,c)=>a+c,0)+document.querySelectorAll('.mk').length,touch};};});await sleep(500);
for(const z of [8,11,13,14,15]){await p.evaluate(z=>map.setView([24.962,121.226],z,{animate:false}),z);await sleep(200);const r=await p.evaluate('ST()');
  ok(D+'zoom '+z+': circles, nothing touches',r.groups>0&&r.touch===0,r);if(z<=11)ok(D+'zoom '+z+': the numbers add up to every place',r.sum===228,r.sum);}
// circles stay put while moving
const still=await p.evaluate(async()=>{map.setView([24.962,121.226],13,{animate:false});const g=()=>[...PINS].filter(([k])=>k.startsWith('group:')).map(([k,x])=>k+'='+x.sig.length);const a=new Set(g());map.panBy([60,40],{animate:false});const c=g();return {n:c.length,same:c.filter(k=>a.has(k)).length};});
ok(D+'circles stay the same while you move the map',still.n>0&&still.same>=still.n*.8,still);
// a filter: only matching places are counted
const f=await p.evaluate(()=>{map.setView([24.962,121.226],10,{animate:false});F.tags.add('cafe');render();const r=ST(),n=visible().length;F.tags.clear();render();return {sum:r.sum,n,back:ST().sum};});
ok(D+'with a tag picked the numbers count only that tag',f.sum===f.n&&f.n<228&&f.back===228,f);
// tap circles until pins with names are reached
let taps=0,z=[10];while(await p.evaluate(()=>map.getZoom())<16&&taps<9){const c=await p.evaluate(()=>{const l=[...document.querySelectorAll('.mc')].map(e=>({n:+e.textContent,r:e.getBoundingClientRect()})).filter(q=>q.r.top>130&&q.r.bottom<innerHeight-100&&q.r.left>0&&q.r.right<innerWidth-80).sort((a,b)=>b.n-a.n)[0];return l&&{x:l.r.x+l.r.width/2,y:l.r.y+l.r.height/2};});
  if(!c)break;touch?await p.touchscreen.tap(c.x,c.y):await p.mouse.click(c.x,c.y);taps++;await sleep(900);z.push(await p.evaluate(()=>map.getZoom()));}
ok(D+'tapping circles zooms in every time, down to single pins',z.every((v,i)=>!i||v>z[i-1])&&z.at(-1)>=16,z);
ok(D+'no circles when zoomed in',await p.evaluate(()=>!document.querySelector('.mc')));
// places at the very same spot: tapping their circle still works
const same=await p.evaluate(async()=>{const keep=live(M()).map(x=>x);putPlaces([normP({id:'s1',name:'楼上',lat:25.2,lng:121.5}),normP({id:'s2',name:'楼下',lat:25.2,lng:121.5})]);map.setView([25.2,121.5],12,{animate:false});const c=[...document.querySelectorAll('.mc')].find(e=>{const r=e.getBoundingClientRect();return Math.abs(r.x+r.width/2-innerWidth/2)<30&&Math.abs(r.y+r.height/2-innerHeight/2)<40;}),n=c?.textContent;c?.click();await new Promise(r=>setTimeout(r,900));return {n,z:map.getZoom(),pins:['s1','s2'].filter(i=>PINS.has(i)).length};});
ok(D+'two places at one spot: circle, then two pins',same.n==='2'&&same.z>=16&&same.pins===2,same);
// names
for(const zz of [16,17,18]){const n=await p.evaluate(async zz=>{map.setView([24.9478,121.2297],zz,{animate:false});await new Promise(r=>setTimeout(r,300));
  const on=r=>r.right>0&&r.left<innerWidth&&r.bottom>0&&r.top<innerHeight,ems=[...document.querySelectorAll('.mk em')].filter(e=>e.offsetWidth).map(e=>({e,r:e.getBoundingClientRect()})).filter(x=>on(x.r)),pins=[...document.querySelectorAll('.mk')].map(e=>({e,r:e.getBoundingClientRect()})).filter(x=>on(x.r));
  let over=0,cov=0;const hit=(a,b,m)=>a.left<b.right-m&&b.left<a.right-m&&a.top<b.bottom-m&&b.top<a.bottom-m;for(let i=0;i<ems.length;i++){for(let j=i+1;j<ems.length;j++)if(hit(ems[i].r,ems[j].r,2))over++;for(const q of pins)if(!q.e.contains(ems[i].e)&&hit(ems[i].r,{left:q.r.left+4,right:q.r.right-4,top:q.r.top,bottom:q.r.top+38},3))cov++;}
  return {names:ems.length,pins:pins.length,over,cov};},zz);ok(D+'zoom '+zz+': names show and never cover each other or a pin',n.names>0&&!n.over&&!n.cov&&(zz<17||n.names>=n.pins*.6),n);}
// the open place always shows its name, zoomed in or out, on its own pin
const sel=await p.evaluate(async()=>{const o=[];for(const z of [17,12]){map.setView([24.948,121.2295],z,{animate:false});showPlace('p9',false);await new Promise(r=>setTimeout(r,500));const e=document.querySelector('.mk.sel em');o.push(!!e&&e.offsetWidth>0);closeSheet();}map.fire('click',{latlng:map.getCenter()});return {o,back:!document.querySelector('.mk.sel')};});
ok(D+'the open place always shows its name',sel.o.every(Boolean)&&sel.back,sel);
// speed with a very big map
const sp=await p.evaluate(()=>{const ps=[];for(let i=0;i<3000;i++)ps.push(normP({id:'q'+i,name:'大地图 '+i,lat:24.9+(i*7919%3000)/10000,lng:121.1+(i*104729%3000)/10000}));putPlaces(ps);let m=0;for(const z of [9,12,14,16]){const t0=performance.now();map.setView([25.05,121.25],z,{animate:false});m=Math.max(m,performance.now()-t0);}return Math.round(m);});
ok(D+'3000 places: redraw stays quick',sp<700,sp+' ms');
await ctx.close();}
await b.close();console.log(F?F+' FAILED':'ALL PASSED');process.exit(F?1:0);})();
