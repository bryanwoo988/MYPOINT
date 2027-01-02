// Every screen on every kind of device: small and big phones, a phone on its side, tablets both ways, a narrow
// computer window, laptop and big monitor. On each: the welcome page, the map with its buttons, every panel, the
// place card with photos and the full-screen photo. Checks that nothing is cut off, off-screen, overlapping or
// unreachable. Plain server on :8766, then: node test/devices.js   (SHOT=dir also saves pictures)
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const DEVICES=[['phone-320 (iPhone SE 1)',320,568,1],['phone-360 (small Android)',360,640,1],['phone-390 (iPhone)',390,844,1],['phone-430 (big iPhone)',430,932,1],
  ['phone-sideways',844,390,1],['small-phone-sideways',568,320,1],['tablet-upright',768,1024,1],['tablet-sideways',1024,768,1],['big-tablet',1366,1024,1],
  ['narrow-window',480,700,0],['split-window',760,600,0],['laptop',1280,720,0],['monitor',1920,1080,0],['short-window',1100,480,0]];
const VIEWS=['showList()','showFilter()','showMaps()','showNewMap()','showMapSettings()','showInvite()','showStyles()','showSettings()','showFeed()','showNotify()','showHome()','showSpots()','showSpotForm()',
 'showTags()','showTrash()','showShare()','showGImport()','showCsvImport()','showAdd()',"showAdd('ramen')","showPlace('a')","editPlace('a')",
 "showNearby({name:'SS2',lat:3.118,lng:101.62})","showSignInPrompt()","showSpotPicker()","showDelTag('food')","showBulkTags()",
 "showGPreview({gid:'g9',name:'Test G',addr:'1 Jalan Test',lat:3.12,lng:101.63,hours:[],rating:4.3,count:120,phone:'+60 3-1234 5678',web:'https://example.com'})"];
const issues=[];const add=(dev,what,x='')=>{const k=dev+' | '+what+(x!==''?' | '+JSON.stringify(x).slice(0,260):'');if(!issues.includes(k))issues.push(k);};
const ONLY=process.env.ONLY;
async function run(b,[name,w,h,touch]){
  for(const lang of ['zh-CN','en']){
  const dev=name+' '+w+'x'+h+' '+lang;
  const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:!!touch,hasTouch:!!touch,locale:lang,serviceWorkers:'block'});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
  await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
  const p=await ctx.newPage();let cur='load';p.on('pageerror',x=>add(dev,'PAGE ERROR @'+cur,x.message));p.on('dialog',d=>d.accept());
  await p.goto('http://localhost:8766/');await sleep(2500);
  const shot=async n=>{if(process.env.SHOT&&lang==='zh-CN')await p.screenshot({path:process.env.SHOT+'/'+name.split(' ')[0]+'-'+n+'.png'});};
  // helpers living in the page
  await p.evaluate(()=>{window.VIS=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'&&+s.opacity>0.05;};
    window.NAME=el=>(el.id?'#'+el.id:'')+'.'+String(el.className?.baseVal??el.className).split(' ')[0]+' "'+(el.innerText||el.getAttribute('aria-label')||el.placeholder||'').trim().slice(0,24)+'"';
    window.OUT=(els,box)=>els.filter(VIS).filter(el=>{const r=el.getBoundingClientRect();return r.left<box.left-1.5||r.right>box.right+1.5||r.top<box.top-1.5||r.bottom>box.bottom+1.5;}).map(NAME);
    // can it be tapped: its middle is not under something else
    window.COVERED=els=>els.filter(VIS).filter(el=>{const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(x<0||y<0||x>innerWidth||y>innerHeight)return false;const t=document.elementFromPoint(x,y);return t&&!el.contains(t)&&!t.contains(el);}).map(el=>{const r=el.getBoundingClientRect();return NAME(el)+' under '+NAME(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));});
    window.HIT=(a,b)=>{const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();return x.left<y.right-1&&y.left<x.right-1&&x.top<y.bottom-1&&y.top<x.bottom-1;};});
  const screenBox='({left:0,top:0,right:innerWidth,bottom:innerHeight})';
  // ---- welcome page (first visit) ----
  cur='welcome';
  let r=await p.evaluate(sb=>{const w=$('#welcome');if(!w||w.hidden)return null;const box=eval(sb),bt=[...w.querySelectorAll('button,a,input')];
    return {out:OUT(bt,box),covered:COVERED(bt),wide:document.documentElement.scrollWidth>innerWidth+1,card:(()=>{const c=w.querySelector('.wcard');if(!c)return null;const q=c.getBoundingClientRect();return {top:Math.round(q.top),bottom:Math.round(q.bottom),scroll:c.scrollHeight>c.clientHeight+2&&getComputedStyle(c).overflowY==='visible'};})()};},screenBox);
  if(r){if(r.out.length)add(dev,'welcome: off-screen',r.out);if(r.covered.length)add(dev,'welcome: cannot be tapped',r.covered);if(r.wide)add(dev,'welcome: page wider than screen');
    if(r.card&&(r.card.top<-1||r.card.scroll))add(dev,'welcome: card does not fit',r.card);}
  await shot('0welcome');
  // ---- the map and its buttons ----
  cur='map';
  await p.evaluate(lang=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang(lang);
    putPlaces([normP({id:'a',name:'Ramen A Very Long Restaurant Name That Goes On And On 荳荳多肉植物與小雜貨',lat:3.1301,lng:101.6201,tags:['food'],addr:'12, Jalan SS 2/24, SS2, 47300 Petaling Jaya, Selangor',note:'try the 🍜 — a note that is long enough to wrap onto a second line on a small phone',status:'been',rating:4}),
      normP({id:'b',name:'Cafe B',lat:3.1305,lng:101.6195,tags:['cafe']}),normP({id:'c',name:'无地址 C',lat:3.2,lng:101.7,tags:[]})]);map.setView([3.13,101.62],14,{animate:false});closeSheet();},lang);await sleep(900);
  r=await p.evaluate(sb=>{const box=eval(sb),top=[...document.querySelectorAll('#top button, #top .chip, #top > *')],bot=[...document.querySelectorAll('#bottom button, #bottom > *')];
    const chips=document.querySelector('#chips, .chips');const topB=[...document.querySelectorAll('#top > *')].filter(VIS),botB=[...document.querySelectorAll('#bottom button')].filter(VIS);
    const clash=[];for(const a of topB)for(const c of botB)if(HIT(a,c))clash.push(NAME(a)+' × '+NAME(c));
    const side=[...document.querySelectorAll('#bottom button')].filter(VIS);const among=[];for(let i=0;i<side.length;i++)for(let j=i+1;j<side.length;j++)if(HIT(side[i],side[j]))among.push(NAME(side[i])+' × '+NAME(side[j]));
    return {out:OUT(bot,box).concat(OUT([...document.querySelectorAll('#top > *:not(.chips):not(#chips)')],box)),covered:COVERED(botB),clash,among,wide:document.documentElement.scrollWidth>innerWidth+1,
      mapFull:(()=>{const m=$('#map').getBoundingClientRect();return m.width===innerWidth&&m.height===innerHeight;})(),small:botB.filter(el=>{const q=el.getBoundingClientRect();return Math.min(q.width,q.height)<40;}).map(NAME)};},screenBox);
  if(r.out.length)add(dev,'map: off-screen',r.out);if(r.covered.length)add(dev,'map: button cannot be tapped',r.covered);if(r.clash.length)add(dev,'map: top bar and bottom buttons overlap',r.clash);
  if(r.among.length)add(dev,'map: bottom buttons overlap each other',r.among);if(r.wide)add(dev,'map: page wider than screen');if(!r.mapFull)add(dev,'map: does not fill the screen');
  if(touch&&r.small.length)add(dev,'map: button smaller than a fingertip (40px)',r.small);
  await shot('1map');
  // ---- every panel ----
  for(const v of VIEWS){cur=v;
    await p.evaluate(v=>{try{closeSheet();}catch(e){}window.__e=null;try{eval(v);}catch(e){window.__e=String(e);}},v);await sleep(430);
    r=await p.evaluate(sb=>{const sh=$('#sheet');if(window.__e)return {err:window.__e};if(!sh.classList.contains('open'))return {closed:true};
      const box=eval(sb),q=sh.getBoundingClientRect(),ctl=[...sh.querySelectorAll('button,input,select,textarea,a[href],.linkrow')].filter(VIS);
      // a row that slides sideways: every button must come fully into view when slid to
      const slide=ctl.filter(el=>{const row=el.closest('.hrow');if(!row)return false;const x0=row.scrollLeft;el.scrollIntoView({block:'nearest',inline:'nearest'});const r=el.getBoundingClientRect(),bad=r.left<q.left-1.5||r.right>q.right+1.5;row.scrollLeft=x0;return bad;}).map(NAME);
      const side=ctl.filter(el=>!el.closest('.hrow')).filter(el=>{const r=el.getBoundingClientRect();return r.left<q.left-1.5||r.right>q.right+1.5;}).map(NAME).concat(slide);
      const x=sh.querySelector('#f-cancel, .x:not(.pcopy):not(.pshare):not(.pedit)');
      // text cut off inside a button (no room): its words are wider than it
      const cut=ctl.filter(el=>el.tagName==='BUTTON'&&el.scrollWidth>el.clientWidth+3&&getComputedStyle(el).textOverflow!=='ellipsis'&&!el.closest('.phs,.seg')).map(NAME);
      // things on top of each other inside the panel (buttons only)
      const bt=ctl.filter(el=>el.tagName==='BUTTON'||el.tagName==='A');const over=[];for(let i=0;i<bt.length&&over.length<4;i++)for(let j=i+1;j<bt.length;j++)if(!bt[i].contains(bt[j])&&!bt[j].contains(bt[i])&&HIT(bt[i],bt[j])){const a=bt[i].getBoundingClientRect(),c=bt[j].getBoundingClientRect();
        const ox=Math.min(a.right,c.right)-Math.max(a.left,c.left),oy=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top);if(ox>4&&oy>4){over.push(NAME(bt[i])+' × '+NAME(bt[j]));break;}}
      return {top:Math.round(q.top),bottom:Math.round(q.bottom),left:Math.round(q.left),right:Math.round(q.right),H:innerHeight,W:innerWidth,sideways:sh.scrollWidth>sh.clientWidth+2,side,cut,over,
        canScroll:(()=>{const h=sh.classList.contains('half');if(h)setHalf(false);const y=sh.scrollHeight<=sh.clientHeight+2||/auto|scroll/.test(getComputedStyle(sh).overflowY);if(h)setHalf(true);return y;})(),xOut:x?OUT([x],box):['no close button'],xCov:x?COVERED([x]):[],
        wide:document.documentElement.scrollWidth>innerWidth+1,bad:(/\bundefined\b|\bNaN\b|\[object/.exec(sh.innerText)||[''])[0]};},screenBox);
    if(r.err){add(dev,'throws: '+v,r.err);continue;}if(r.closed)continue;
    if(r.top<-1||r.bottom>r.H+1.5||r.left<-1||r.right>r.W+1.5)add(dev,'panel sticks out of the screen: '+v,{top:r.top,bottom:r.bottom,left:r.left,right:r.right,H:r.H,W:r.W});
    if(r.sideways)add(dev,'panel scrolls sideways: '+v);if(r.side.length)add(dev,'cut off at the panel\'s side: '+v,r.side);if(r.cut.length)add(dev,'button text cut off: '+v,r.cut);
    if(r.over.length)add(dev,'buttons on top of each other: '+v,r.over);if(!r.canScroll)add(dev,'panel taller than it can show and does not scroll: '+v);
    if(r.xOut.length)add(dev,'close button off-screen / missing: '+v,r.xOut);if(r.xCov.length)add(dev,'close button covered: '+v,r.xCov);
    if(r.wide)add(dev,'page wider than screen: '+v);if(r.bad)add(dev,'bad text: '+v,r.bad);
    // the last control can be reached by scrolling the panel
    const reach=await p.evaluate(()=>{const sh=$('#sheet'),bad=[];for(const el of [...sh.querySelectorAll('button,input,select,textarea,a[href]')].filter(VIS)){el.scrollIntoView({block:'nearest'});const r=el.getBoundingClientRect();
      if(r.bottom>innerHeight+1.5||r.top<-1.5){bad.push(NAME(el)+' '+Math.round(r.top)+'..'+Math.round(r.bottom)+' / '+innerHeight);if(bad.length>2)break;}}sh.scrollTop=0;scrollTo(0,0);return bad.length?bad:true;});
    if(reach!==true)add(dev,'control cannot be scrolled into view: '+v,reach);
    if(v==="showPlace('a')")await shot('2card');if(v==='showList()')await shot('3list');if(v==='showSettings()')await shot('4settings');if(v==="editPlace('a')")await shot('5edit');
  }
  // ---- photos: card + full screen ----
  cur='photos';
  await p.evaluate(async()=>{closeSheet();const c=document.createElement('canvas');c.width=1600;c.height=1200;const x=c.getContext('2d');x.fillStyle='#fb7';x.fillRect(0,0,1600,1200);x.fillStyle='#253';x.fillRect(300,200,900,700);
    const tall=document.createElement('canvas');tall.width=900;tall.height=1600;const y=tall.getContext('2d');y.fillStyle='#7bf';y.fillRect(0,0,900,1600);
    const f=async(cv,n)=>new File([await new Promise(r=>cv.toBlob(r,'image/jpeg',.9))],n,{type:'image/jpeg'});
    showPlace('a');await phAddFiles('a',[await f(c,'a.jpg'),await f(tall,'b.jpg'),await f(c,'c.jpg'),await f(c,'d.jpg'),await f(c,'e.jpg')]);});await sleep(600);
  r=await p.evaluate(()=>{const sh=$('#sheet'),s=$('#phs'),q=sh.getBoundingClientRect();if(!s)return {none:true};sh.scrollTop=s.offsetTop;const t=[...s.children],rs=t.map(x=>x.getBoundingClientRect());
    // every photo is either visible in the panel or reachable by sliding the row
    const reach=s.scrollWidth<=s.clientWidth+1||/auto|scroll/.test(getComputedStyle(s).overflowX);
    const ab=document.querySelector('#phw .phadd')?.getBoundingClientRect(),hb=document.querySelector('#phw').getBoundingClientRect();
    return {add:!!ab&&ab.height>=40&&ab.left>=hb.left-1&&ab.right<=hb.right+1,n:t.length,reach,rowOut:rs.some(x=>x.left<q.left-1)||(s.scrollWidth<=s.clientWidth+1&&rs.some(x=>x.right>q.right+1)),shape:rs.every(x=>Math.abs(x.width/x.height-.8)<.02)&&t.every(x=>{const a=x.getBoundingClientRect();return [...x.querySelectorAll('.pt,.ptn span,.nm')].every(y=>{const b=y.getBoundingClientRect();return b.left>=a.left-1&&b.right<=a.right+1&&b.top>=a.top-1&&b.bottom<=a.bottom+1;});}),sideways:sh.scrollWidth>sh.clientWidth+2};});
  if(r.none)add(dev,'photos: no photo row on the card');else{if(r.n!==5)add(dev,'photos: expected 5 photos',r.n);if(!r.add)add(dev,'photos: the add button is missing, too small or cut off');if(!r.reach)add(dev,'photos: some cannot be reached');if(r.rowOut)add(dev,'photos: row sticks out of the card');if(!r.shape)add(dev,'photos: tiles not 4:5, or a label sticks out');if(r.sideways)add(dev,'photos: card scrolls sideways');}
  await shot('6photos');
  for(const i of [0,3]){   // a wide one and the tall one
    await p.evaluate(i=>phView('a',i),i);await sleep(450);
    r=await p.evaluate(sb=>{const box=eval(sb),v=$('#pv');if(!v)return {none:true};const im=v.querySelectorAll('img')[PV.i].getBoundingClientRect(),bt=[...v.querySelectorAll('.pvb,.pvnav,#pvcap')].filter(VIS);
      const capTop=$('#pv .pvc').getBoundingClientRect().top,barBottom=$('#pv .pvt').getBoundingClientRect().bottom;
      return {out:OUT(bt,box),covered:COVERED(bt),img:{w:Math.round(im.width),h:Math.round(im.height),top:Math.round(im.top),bottom:Math.round(im.bottom),left:Math.round(im.left),right:Math.round(im.right)},
        imgOut:im.left<-1||im.right>innerWidth+1||im.top<barBottom-1.5||im.bottom>capTop+1.5,tiny:im.height<Math.min(120,innerHeight*.25),capBottom:Math.round($('#pv .pvc').getBoundingClientRect().bottom),H:innerHeight};},screenBox);
    if(r.none){add(dev,'photo full screen: did not open');continue;}
    if(r.out.length)add(dev,'photo full screen: control off-screen',r.out);if(r.covered.length)add(dev,'photo full screen: control covered',r.covered);
    if(r.imgOut)add(dev,'photo full screen: picture cut off or under the bars',r.img);if(r.tiny)add(dev,'photo full screen: picture too small to see',r.img);if(r.capBottom>r.H+1.5)add(dev,'photo full screen: words below the screen',r);
    if(i===0)await shot('7viewer');
    await p.evaluate(()=>phClose());await sleep(150);
  }
  await ctx.close();}
}
// the first-visit welcome page (sign-in choices) needs the cloud switched on: emulator + repo on :8765
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
async function welcome(b,[name,w,h,touch]){
  for(const lang of ['zh-CN','en']){const dev=name+' '+w+'x'+h+' '+lang;
  const ctx=await b.newContext({viewport:{width:w,height:h},isMobile:!!touch,hasTouch:!!touch,locale:lang,serviceWorkers:'block'});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:CFG}));
  const p=await ctx.newPage();p.on('pageerror',x=>add(dev,'PAGE ERROR @welcome',x.message));
  await p.goto('http://localhost:8765/');await p.waitForFunction(()=>{const w=document.querySelector('#welcome');return w&&!w.hidden;},null,{timeout:12000}).catch(()=>{});await sleep(4500);   // the opening animation plays first
  await p.addStyleTag({content:'.firebase-emulator-warning{display:none!important}'});
  const check=async step=>{const r=await p.evaluate(()=>{const w=document.querySelector('#welcome');if(!w||w.hidden)return null;const c=w.querySelector('.wcard'),q=c.getBoundingClientRect();
    const vis=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none';};
    const nm=el=>'.'+String(el.className).split(' ')[0]+' "'+(el.innerText||el.placeholder||'').trim().slice(0,22)+'"';
    const ctl=[...w.querySelectorAll('button,a,input')].filter(vis),bad=[];
    for(const el of ctl){el.scrollIntoView({block:'nearest'});const r=el.getBoundingClientRect();if(r.bottom>innerHeight+1.5||r.top<-1.5||r.left<-1.5||r.right>innerWidth+1.5)bad.push(nm(el)+' '+Math.round(r.top)+'..'+Math.round(r.bottom)+'/'+innerHeight);
      else{const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(t&&!el.contains(t)&&!t.contains(el))bad.push(nm(el)+' covered by '+nm(t));}}
    scrollTo(0,0);
    return {bad,top:Math.round(q.top),bottom:Math.round(q.bottom),H:innerHeight,n:ctl.length,wide:document.documentElement.scrollWidth>innerWidth+1,
      clip:[...c.querySelectorAll('button')].filter(vis).filter(el=>el.scrollWidth>el.clientWidth+3).map(nm)};});
    if(!r)return add(dev,'welcome ('+step+'): not shown');
    if(r.bad.length)add(dev,'welcome ('+step+'): cannot be reached / tapped',r.bad);if(r.top<-1.5)add(dev,'welcome ('+step+'): card taller than the screen',r);
    if(r.wide)add(dev,'welcome ('+step+'): page wider than screen');if(r.clip.length)add(dev,'welcome ('+step+'): button text cut off',r.clip);if(!r.n)add(dev,'welcome ('+step+'): no buttons');};
  await check('first page');if(process.env.SHOT&&lang==='zh-CN')await p.screenshot({path:process.env.SHOT+'/'+name.split(' ')[0]+'-0welcome.png'});
  // the "continue without an account" name step, when there is one
  const went=await p.evaluate(()=>{const bt=[...document.querySelectorAll('#welcome button')].find(x=>/游客|訪客|guest|不登录|不登入|without/i.test(x.innerText));if(bt){bt.click();return true;}return false;});
  if(went){await sleep(1200);if(await p.evaluate(()=>{const w=document.querySelector('#welcome');return w&&!w.hidden;})){await check('name step');if(process.env.SHOT&&lang==='zh-CN')await p.screenshot({path:process.env.SHOT+'/'+name.split(' ')[0]+'-0welcome2.png'});}}
  await ctx.close();}
}
(async()=>{const b=await chromium.launch();const list=DEVICES.filter(d=>!ONLY||ONLY.split('|').some(o=>d[0].includes(o)));if(!list.length){console.log('no such device');process.exit(1);}
for(let i=0;i<list.length;i+=4)await Promise.all(list.slice(i,i+4).map(d=>run(b,d).catch(e=>add(d[0],'TEST CRASHED',String(e).slice(0,200)))));
for(let i=0;i<list.length;i+=5)await Promise.all(list.slice(i,i+5).map(d=>welcome(b,d).catch(e=>add(d[0],'WELCOME TEST CRASHED',String(e).slice(0,200)))));
await b.close();
console.log(issues.length?issues.join('\n'):'');console.log(issues.length?issues.length+' ISSUES ('+list.length+' devices x 2 languages) FAILED':'ALL PASSED ('+list.length+' devices x 2 languages)');process.exit(issues.length?1:0);})();
