// The add / edit form: title, cancel and save on top, in view while it scrolls; after a move both positions are in view.
// Plain server on :8766, then: node test/form-bar.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'ok   ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();const e=[];
await Promise.all([[402,815,'zh-CN'],[320,568,'en'],[844,390,'zh-CN'],[1280,640,'zh-TW']].map(async([w,h,lang])=>{const touch=w<1000,T=w+'px: ';
  const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
  const p=await ctx.newPage();p.on('pageerror',x=>e.push(w+' '+x.message));await p.goto('http://localhost:8766/');await p.waitForFunction(()=>!document.querySelector('#splash'),null,{timeout:12000});
  await p.evaluate(l=>{const x=$('#welcome');if(x&&!x.hidden)hideWelcome();setLang(l);map.setView([3.099,102.22],17,{animate:false});putPlaces([normP({id:'a',name:'金和饭店',note:'x',tags:[M().tags[0].id],lat:3.099,lng:102.22})]);showPlace('a');},lang);await sleep(500);
  await p.click('#sheet .pedit');await sleep(600);
  const at=await p.evaluate(()=>{const q=draft.getElement().getBoundingClientRect(),sh=$('#sheet').getBoundingClientRect();return {l:q.left,r:q.right,b:q.bottom,sl:sh.left,st:sh.top};});
  ok(T+'the place being edited is beside or above the panel, not under it',at.l>=0&&(w>=760?at.r<=at.sl:at.b<=at.st),at);
  const m=()=>p.evaluate(()=>{const r=x=>x.getBoundingClientRect(),S=$('#sheet'),sh=r(S),bar=S.querySelector('.fbar'),br=r(bar),el=[$('#f-cancel'),$('#f-save')],k=el.map(r),h=S.querySelector('h3');
    return {n:document.querySelectorAll('#sheet .btn.primary').length,x:!!S.querySelector('.x'),tap:el.every((x,i)=>x.contains(document.elementFromPoint(k[i].x+k[i].width/2,k[i].y+k[i].height/2))),tall:k.every(x=>x.height>=40),
      in:k.every(x=>x.left>=sh.left&&x.right<=sh.right&&x.top>=sh.top),apart:k[1].left-k[0].right>=6,title:h.scrollWidth<=h.clientWidth,side:S.scrollWidth<=S.clientWidth,stuck:bar.classList.contains('stuck'),
      cover:[...Array(8)].map((_,i)=>document.elementFromPoint(sh.x+sh.width/2,sh.y+3+i*(br.bottom-sh.y-6)/7)).every(x=>x===bar||bar.contains(x))};});
  const good=a=>a.n===1&&!a.x&&a.tap&&a.tall&&a.in&&a.apart&&a.title&&a.side;
  const a=await m();ok(T+'cancel and save beside the title, once',good(a)&&!a.stuck,a);
  await p.evaluate(()=>{$('#sheet').scrollTop=9999;});await sleep(300);const c=await m();ok(T+'scrolled to the end: still there, nothing shows through',good(c)&&c.stuck&&c.cover,c);
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/form-'+w+'-1.png'});
  // a field brought into view does not end up under the row
  const f=await p.evaluate(async()=>{const out=[];for(const s of ['#f-gurl','#f-note','#f-name']){$('#sheet').scrollTop=s==='#f-name'?9999:s==='#f-note'?9999:0;$(s).scrollIntoView({block:'nearest'});await new Promise(r=>setTimeout(r,60));const q=$(s).getBoundingClientRect(),br=$('#sheet .fbar').getBoundingClientRect();out.push(q.top>=br.bottom-1);}return out;});
  ok(T+'a field scrolled to is not under the row',f.every(Boolean),f);
  await p.evaluate(()=>{$('#sheet').scrollTop=0;});await sleep(150);
  // moves: tap on the map in each direction, near the edges of what is free
  const free=await p.evaluate(()=>{const sh=$('#sheet').getBoundingClientRect(),wide=innerWidth>=760,t=$('#chips').getBoundingClientRect().bottom;return {l:4,r:(wide?sh.left:innerWidth)-4,t:t+4,b:(wide?innerHeight:sh.top)-4};});
  const see=()=>p.evaluate(()=>{const f=[...document.querySelectorAll('.mk .ptag.new, .mk.was .ptag, .mk.was .pin')].filter(x=>x.offsetWidth).map(x=>x.getBoundingClientRect()),sh=$('#sheet').getBoundingClientRect(),wide=innerWidth>=760,t=$('#chips').getBoundingClientRect().bottom;
    return {n:f.length,ok:f.every(q=>q.top>=t-1&&q.bottom<=(wide?innerHeight:sh.top)+1&&q.left>=-1&&q.right<=(wide?sh.left:innerWidth)+1),f:f.map(q=>[q.x,q.y,q.right,q.bottom].map(Math.round)),sheet:Math.round(sh.top),t:Math.round(t)};});
  const room=free.b-free.t,wd=free.r-free.l,R=[];
  for(const [fx,fy] of room>190?[[.5,.02],[.5,.98],[w>1000?.06:.2,.5],[w>1000?.94:.8,.5]]:[[.5,.5]]){await p.evaluate(()=>putBack());await sleep(450);
    await p.evaluate(([x,y])=>{map.fire('click',{latlng:map.containerPointToLatLng([x,y])});},[free.l+wd*fx,free.t+room*fy]);await sleep(600);const q=await see();R.push(q);}
  if(room>190)ok(T+'moved up, down, left, right: new and old position both clear of the panel and bars',R.every(q=>q.n===3&&q.ok),R.filter(q=>!q.ok));
  else ok(T+'little room: the new position is in view',R[0].f.length>0&&await p.evaluate(()=>{const q=document.querySelector('.mk .ptag.new').getBoundingClientRect();return q.top>=0&&q.bottom<=innerHeight;}),R);
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/form-'+w+'-0.png'});
  ok(T+'the put-back arrow is a drawn icon',await p.evaluate(()=>!!$('#f-moved button svg')&&!$('#f-moved button').textContent.includes('↩')));
  await p.evaluate(()=>{$('#sheet').scrollTop=9999;});await sleep(150);await p.click('#f-cancel');await sleep(400);
  ok(T+'cancel closes, nothing changed',await p.evaluate(()=>!$('#sheet').classList.contains('open')&&!draft&&M().places[0].lat===3.099));
  await p.evaluate(()=>editForm({name:'',lat:3.0991,lng:102.2203}));await sleep(700);const n=await m();ok(T+'adding a place: the same row',good(n)&&!n.stuck,n);
  await p.click('#f-save');await sleep(300);ok(T+'no name: stays open and says so',await p.evaluate(()=>!!$('#f-save')&&$('#toast').classList.contains('on')));
  await p.fill('#f-name','新店');await p.click('#f-save');await sleep(500);ok(T+'saved',await p.evaluate(()=>M().places.some(x=>x.name==='新店')&&!$('#f-save')));
  await ctx.close();}));
ok('no page errors',!e.length,e);await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
