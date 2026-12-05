// Place page: a copy button (next to share) opens a small menu: copy name / address / name + address, in the app's
// language. No address: it copies the name right away. Also on a Google place preview. Serve repo on :8766, then: node test/copy-place.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const SHOT=process.env.SHOT;
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:SHOT?2:1,isMobile:true,hasTouch:true,locale:'en',serviceWorkers:'block',permissions:['clipboard-read','clipboard-write']});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
const p=await ctx.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));
await p.goto('http://localhost:8766/');await sleep(3500);
const NAME='喜二糖水 Hey Yi Dessert • Setia Alam',ADDR='3G, Jalan Astaka 4A/KU2, Bandar Bukit Raja, Klang';
await p.evaluate(([n,a])=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang('en');
  putPlaces([normP({id:'hy',name:n,lat:3.09,lng:101.46,addr:a,tags:['food']}),normP({id:'na',name:'No Address Cafe',lat:3.1,lng:101.47,tags:['food']})]);showPlace('hy');},[NAME,ADDR]);await sleep(600);
const clip=()=>p.evaluate(()=>navigator.clipboard.readText());
const toastTxt=()=>p.evaluate(()=>$('#toast')?.textContent);
const btn=await p.evaluate(()=>{const c=$('#sheet .pcopy')?.getBoundingClientRect(),s=$('#sheet .pshare').getBoundingClientRect();return c&&{left:c.right<=s.left,same:Math.abs(c.top-s.top)<2,label:$('#sheet .pcopy').getAttribute('aria-label')};});
ok('copy button sits left of share, same row',btn&&btn.left&&btn.same,btn);
await p.tap('#sheet .pcopy');await sleep(300);
let menu=await p.$$eval('#cmenu button b',x=>x.map(e=>e.textContent));
ok('menu: copy name / copy address / copy name + address',menu.join('|')==='Copy name|Copy address|Copy name + address',menu);
const inView=await p.evaluate(()=>{const r=$('#cmenu').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0;});
ok('menu fits on screen',inView);
if(SHOT)await p.screenshot({path:SHOT+'/copy-menu.png'});
await p.tap('#cmenu button[data-i="1"]');await sleep(300);
ok('copy address: clipboard has the address, toast says so',await clip()===ADDR&&(await toastTxt())==='Address copied'&&!await p.$('#cmenu'),[await clip(),await toastTxt()]);
await p.tap('#sheet .pcopy');await sleep(300);await p.tap('#cmenu button[data-i="0"]');await sleep(300);
ok('copy name',await clip()===NAME&&(await toastTxt())==='Name copied',await clip());
await p.tap('#sheet .pcopy');await sleep(300);await p.tap('#cmenu button[data-i="2"]');await sleep(300);
ok('copy name + address: two lines',await clip()===NAME+'\n'+ADDR,await clip());
await p.tap('#sheet .pcopy');await sleep(300);await p.touchscreen.tap(40,780);await sleep(300);
ok('tapping elsewhere closes the menu (nothing copied)',!await p.$('#cmenu')&&await clip()===NAME+'\n'+ADDR);
await p.tap('#sheet .pcopy');await sleep(300);await p.evaluate(()=>closeSheet());await sleep(200);
ok('closing the page closes the menu',!await p.$('#cmenu'));
// languages
for(const [l,want] of [['zh-TW','複製名稱|複製地址|複製名稱＋地址'],['zh-CN','复制名称|复制地址|复制名称＋地址']]){
  await p.evaluate(l=>{setLang(l);showPlace('hy');},l);await sleep(400);await p.tap('#sheet .pcopy');await sleep(300);
  menu=await p.$$eval('#cmenu button b',x=>x.map(e=>e.textContent));ok('menu in '+l,menu.join('|')===want,menu);
  await p.tap('#cmenu button[data-i="1"]');await sleep(300);ok('… toast in '+l,(await toastTxt())===(l==='zh-TW'?'已複製地址':'已复制地址'),await toastTxt());}
await p.evaluate(()=>setLang('en'));
// no address: copies the name right away
await p.evaluate(()=>showPlace('na'));await sleep(400);await p.tap('#sheet .pcopy');await sleep(300);
ok('no address: copies the name at once, no menu',!await p.$('#cmenu')&&await clip()==='No Address Cafe'&&(await toastTxt())==='Name copied',await clip());
// Google place preview
await p.evaluate(()=>showGPreview({gid:'g1',name:'Village Park Restaurant',addr:'5, Jalan SS 21/37, Damansara Utama',lat:3.13,lng:101.62,hours:[]}));await sleep(500);
const g=await p.evaluate(()=>{const c=$('#sheet .pcopy').getBoundingClientRect(),x=$('#sheet .x.pclose, #sheet .pclose').getBoundingClientRect();return {left:c.right<=x.left,same:Math.abs(c.top-x.top)<2};});
ok('Google place preview: copy button next to close',g.left&&g.same,g);
await p.tap('#sheet .pcopy');await sleep(300);await p.tap('#cmenu button[data-i="2"]');await sleep(300);
ok('… copies its name + address',await clip()==='Village Park Restaurant\n5, Jalan SS 21/37, Damansara Utama',await clip());
// dark theme: menu readable
await p.evaluate(()=>{document.documentElement.classList.add('dark');showPlace('hy');});await sleep(300);await p.tap('#sheet .pcopy');await sleep(300);
const dk=await p.evaluate(()=>{const m=getComputedStyle($('#cmenu')),b=getComputedStyle($('#cmenu b'));return [m.backgroundColor,b.color];});
ok('dark theme: menu uses the dark surface',dk[0]!==dk[1]&&!/255, 255, 255\)$/.test(dk[0]),dk);
ok('no page errors',!e.length,e);
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
