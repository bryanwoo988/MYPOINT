// A place's top row (back, edit, copy, share, close) stays in view while the card scrolls; delete stays at the bottom.
// Plain server on :8766, then: node test/card-bar.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'ok   ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();const e=[];
await Promise.all([[390,700,'zh-CN'],[320,568,'en'],[844,390,'zh-CN'],[1280,560,'zh-TW']].map(async([w,h,lang])=>{const touch=w<1000,T=w+'px: ';
  const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
  const p=await ctx.newPage();p.on('pageerror',x=>e.push(w+' '+x.message));await p.goto('http://localhost:8766/');await p.waitForFunction(()=>!document.querySelector('#splash'),null,{timeout:12000});
  await p.evaluate(l=>{const x=$('#welcome');if(x&&!x.hidden)hideWelcome();setLang(l);
    putPlaces([normP({id:'a',name:'荳荳多肉植物與小雜貨中壢長沙店',addr:'建安里建明路一段168-1號',note:Array(30).fill('干撈麵').join('\n'),lat:3.1073,lng:101.4567})]);showPlace('a');},lang);await sleep(600);
  const m=()=>p.evaluate(()=>{const q=s=>document.querySelector('#sheet '+s),r=x=>x.getBoundingClientRect(),sh=r($('#sheet')),bar=q('.pbar'),br=r(bar),el=[...bar.querySelectorAll('button')],k=el.map(r);
    const top=[...Array(8)].map((_,i)=>document.elementFromPoint(sh.x+sh.width/2,sh.y+3+i*(br.bottom-sh.y-6)/7)).every(x=>x&&(x===bar||bar.contains(x)));
    return {stuck:bar.classList.contains('stuck'),name:+getComputedStyle(q('.pn')).opacity,n:el.length,tap:el.every((x,i)=>x.contains(document.elementFromPoint(k[i].x+k[i].width/2,k[i].y+k[i].height/2))),
     apart:k.every((x,i)=>!i||x.left>=k[i-1].right+4),in:k.every(x=>x.left>=sh.left&&x.right<=sh.right&&x.top>=sh.top),gap:Math.round(br.top-sh.top),cover:top,side:$('#sheet').scrollWidth<=$('#sheet').clientWidth,
     wide:Math.round(r(q('.pn')).width),edits:document.querySelectorAll('#sheet [onclick^="editPlace"]').length,del:!!q('.foot .danger')};});
  const scroll=y=>p.evaluate(y=>{$('#sheet').scrollTop=y;},y).then(()=>sleep(350));
  const a=await m();ok(T+'edit, copy, share, close on top; edit only there, delete at the bottom',a.n===4&&a.tap&&a.apart&&a.in&&a.side&&!a.stuck&&a.name===0&&a.edits===1&&a.del,a);
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/bar-'+w+'-0.png'});
  await scroll(320);const c=await m();ok(T+'scrolled: still there and tappable, with the name; nothing shows through above it',c.stuck&&c.name===1&&c.n===4&&c.tap&&c.in&&c.cover&&c.side&&c.wide>60,c);
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/bar-'+w+'-1.png'});
  await p.evaluate(()=>quick('a','rating',4));await sleep(300);const d=await m();ok(T+'a star given while scrolled: the row keeps its look',d.stuck&&d.name===1,d);
  await scroll(0);const f=await m();ok(T+'back at the top: as before',!f.stuck&&f.name===0,f.stuck);
  await scroll(320);await p.click('#sheet .pedit');await sleep(500);ok(T+'edit opens the form',await p.evaluate(()=>!!$('#f-name')||!!FORM));
  await p.evaluate(()=>{closeSheet();showList();});await sleep(400);await p.evaluate(()=>fromList('a'));await sleep(500);
  const g=await m();await scroll(320);const i=await m();
  ok(T+'from the list: back too, at the top and scrolled',g.n===5&&g.tap&&g.apart&&g.in&&i.n===5&&i.tap&&i.apart&&i.in&&i.cover,{g,i});
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+'/bar-'+w+'-2.png'});
  await p.click('#sheet .pill.back');await sleep(400);ok(T+'back goes to the list',await p.evaluate(()=>!$('#sheet .pbar')&&$('#sheet').classList.contains('open')));
  await p.evaluate(()=>showPlace('a'));await sleep(400);await scroll(320);await p.click('#sheet .pclose');await sleep(400);ok(T+'close works while scrolled',await p.evaluate(()=>!$('#sheet').classList.contains('open')));
  await ctx.close();}));
ok('no page errors',!e.length,e);await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
