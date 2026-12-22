// Serve repo on :8766, then: node test/list-filter.js     (SHOT=dir saves pictures)
// The list's filters: photos, tags, the filter page; the map follows; camera sign + small picture on places with photos.
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));let F=0;
const ok=(n,c,x='')=>{if(!c)F++;console.log((c?'ok   ':'FAIL ')+n,x===''?'':JSON.stringify(x));};
(async()=>{const b=await chromium.launch();
for(const [w,h,touch,dark] of [[390,844,true,false],[320,568,true,true],[1280,800,false,false]]){const D=w+'px: ';
const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,locale:'zh-CN',colorScheme:dark?'dark':'light',serviceWorkers:'block',deviceScaleFactor:process.env.SHOT?2:1});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
const p=await ctx.newPage();p.on('pageerror',e=>ok(D+'page error',false,e.message));await p.goto('http://localhost:8766/');await sleep(2000);
await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();const c=document.createElement('canvas');c.width=c.height=80;c.getContext('2d').fillStyle='#d98';c.getContext('2d').fillRect(0,0,80,80);const th=c.toDataURL('image/jpeg');
  const T=M().tags.map(x=>x.id),ps=[];for(let i=0;i<30;i++)ps.push(normP({id:'p'+i,name:i===3?'一个名字特别特别特别长的餐厅中坜环南总店':'地点 '+i,lat:3.13+i*.001,lng:101.62,tags:[T[i%3]],status:i%2?'been':'want',ph:i%5===3?(i===3?3:1):0,thumb:i%5===3?th:'',phAt:1}));
  PREFS.spots=[['a','宿舍'],['b','家'],['c','公司']].map(([id,name],i)=>({id,name,emoji:'🏠',lat:3.1+i/100,lng:101.6}));putPlaces(ps);map.setView([3.145,101.62],16,{animate:false});render();closeSheet();});
const n=()=>p.evaluate(()=>({rows:document.querySelectorAll('#ls .item').length,head:document.querySelector('.sh-h h3')?.innerText.replace(/\s+/g,' '),vis:visible().length,badge:document.querySelector('.fbtn em')?.textContent||'',count:$('#count').textContent}));
const tap=s=>touch?p.tap(s):p.click(s);
await tap('.listbtn');await sleep(500);
if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/lf-'+w+'-1.png'});
let r=await p.evaluate(()=>{const it=[...document.querySelectorAll('#ls .item')],big=it.find(x=>/特别长/.test(x.innerText)),plain=it.find(x=>/地点 1\b/.test(x.innerText)),pi=big.querySelector('.pi').getBoundingClientRect(),d=big.querySelector('.d').getBoundingClientRect(),o=document.querySelector('.origin'),ic=document.querySelector('.fbtn').getBoundingClientRect(),iw=document.querySelector('.srow .inwrap').getBoundingClientRect();
  return {signs:document.querySelectorAll('#ls .pi').length,imgs:document.querySelectorAll('#ls .lth').length,cnt:big.querySelector('.pi').textContent,plain:!!plain.querySelector('.pi,.lth'),fits:pi.width>10&&pi.right<=d.left+1,oneRow:o.offsetHeight<46,btn:Math.abs(ic.height-iw.height)<2,wide:document.documentElement.scrollWidth>innerWidth||$('#sheet').scrollWidth>$('#sheet').clientWidth+1};});
ok(D+'places with photos have the camera sign and the small picture, others none',r.signs===6&&r.imgs===6&&!r.plain&&r.cnt==='3',r);
ok(D+'a long name leaves room for the sign; rows on one line; nothing sticks out',r.fits&&r.oneRow&&r.btn&&!r.wide,r);
await tap('#lrow .chip.cam');await sleep(300);r=await n();ok(D+'"With photos": 6 places, in the list and on the map',r.rows===6&&r.vis===6&&r.count==='6'&&r.badge==='1'&&/6/.test(r.head),r);
await tap('#lrow .chip:nth-of-type(2)');await sleep(300);r=await n();ok(D+'… plus a tag: both must match',r.rows===2&&r.badge==='2',r);
if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/lf-'+w+'-2.png'});
await p.evaluate(()=>closeSheet());await sleep(400);ok(D+'the same buttons are on above the map',await p.evaluate(()=>document.querySelectorAll('#chips .chip.sel').length===2&&!!document.querySelector('#chips .chip.cam.sel')));
await p.click('#chips .chip.cam');await sleep(200);ok(D+'… and can be turned off there',await p.evaluate(()=>!F.photo&&visible().length===10));
await tap('.listbtn');await sleep(400);await tap('.fbtn');await sleep(400);
if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/lf-'+w+'-3.png'});
r=await p.evaluate(()=>({sel:document.querySelectorAll('.fpage .chip.sel').length,all:document.querySelectorAll('.fpage .chip').length,want:M().tags.length+3,go:document.querySelector('.fgo .btn:last-child').innerText}));ok(D+'filter page: every tag, the picked one is on',r.sel===1&&r.all===r.want&&/10/.test(r.go),r);
await tap('.fpage .chip.cam');await sleep(200);await tap('.fpage .chip.st:nth-of-type(2)');await sleep(250);const go=await p.evaluate(()=>document.querySelector('.fgo .btn:last-child').innerText),v=await p.evaluate(()=>visible().length);ok(D+'… the button says how many are left',go.includes(String(v)),[go,v]);
await tap('.fgo .btn:last-child');await sleep(400);r=await n();ok(D+'… and goes back to the list, filtered',r.rows===v&&r.badge==='3',r);
await tap('.fbtn');await sleep(300);await tap('.fgo .btn.clr');await sleep(250);await tap('.sh-h .x');await sleep(400);r=await n();ok(D+'clear filters, ✕ goes back to the list',r.rows===30&&r.badge==='',r);
// nothing matches
await p.evaluate(()=>{F.photo=true;F.tags.add(M().tags[5].id);render();showList();});await sleep(300);ok(D+'nothing matches: says so, with a way out',await p.evaluate(()=>!!document.querySelector('#sheet .empty .pill')&&!!document.querySelector('.fbtn')));
await tap('#sheet .empty .pill');await sleep(300);ok(D+'… back to all 30',(await n()).rows===30);
// the row keeps its place when a far tag is tapped; a mouse wheel moves it
await p.evaluate(()=>{$('#lrow').scrollLeft=9999;});await sleep(150);const x0=await p.evaluate(()=>$('#lrow').scrollLeft);await tap('#lrow .chip:last-child');await sleep(300);const x1=await p.evaluate(()=>$('#lrow').scrollLeft);ok(D+'the row stays where it was',x0>0&&Math.abs(x0-x1)<3,[x0,x1]);
if(!touch){await p.evaluate(()=>{$('#lrow').scrollLeft=0;});const q=await p.evaluate(()=>{const r=$('#lrow').getBoundingClientRect();return {x:r.x+80,y:r.y+25};});await p.mouse.move(q.x,q.y);await p.mouse.wheel(0,120);await sleep(300);ok(D+'mouse wheel slides the row',await p.evaluate(()=>$('#lrow').scrollLeft>50));}
// words + filter together; a new map starts without filters
await p.evaluate(()=>{clearFilters();F.photo=true;render();showList();});await p.fill('#lf','特别长');await sleep(150);ok(D+'words and filter work together',await p.evaluate(()=>[...document.querySelectorAll('#ls .item')].filter(x=>x.offsetHeight).length===1));
await p.evaluate(()=>{F.q='';clearTags();render();});ok(D+'clearing works',await p.evaluate(()=>!F.photo&&!F.tags.size));
await ctx.close();}
await b.close();console.log(F?F+' FAILED':'ALL PASSED');process.exit(F?1:0);})();
