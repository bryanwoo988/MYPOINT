// Settings → Appearance: 4 light + 4 dark themes. Serve the repo on :8766, then: node test/themes.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const lum=h=>{const c=h.match(/\d+/g).slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*c[0]+.7152*c[1]+.0722*c[2];};
const cr=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'zh-CN',serviceWorkers:'block',colorScheme:'light'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null;'}));await ctx.route(/^https:/,r=>r.fulfill({status:404,body:''}));
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8766/');await sleep(1500);
const st=()=>p.evaluate(()=>{const cs=getComputedStyle(document.documentElement);return {th:document.documentElement.dataset.th,dark:document.documentElement.classList.contains('dark'),
  accent:cs.getPropertyValue('--accent').trim(),surface:cs.getPropertyValue('--surface').trim(),meta:document.querySelector('meta[name=theme-color]').content,sbar:getComputedStyle($('#sbar')).backgroundColor};});
let s=await st();ok('iPhone status bar: see-through, with a theme-coloured strip behind it',await p.evaluate(()=>document.querySelector('meta[name=apple-mobile-web-app-status-bar-style]').content==='black-translucent')&&s.sbar==='rgb(255, 90, 54)',s);
ok('default: Classic (orange, white), like before',s.th==='classic'&&s.accent==='#ff5a36'&&!s.dark,s);
await p.evaluate(()=>showSettings());await sleep(300);
const cards=await p.$$eval('#sheet .thc:has(.sw)',x=>x.map(e=>e.textContent.trim()));
ok('Settings shows 8 theme cards in two rows',cards.join()==='Classic,Paper,Mint,Lavender,Midnight,OLED Black,Slate,Grape',cards);
ok('… with the hint and both headings',await p.evaluate(()=>{const t=$('#sheet').textContent;return t.includes('浅色主题')&&t.includes('深色主题')&&t.includes('跟随系统」时');}));
await p.click('#sheet .thc:has-text("Paper")');await sleep(300);s=await st();
ok('tap Paper: brown accent, paper background, brown status bar',s.th==='paper'&&s.accent==='#9b5b2c'&&s.surface==='#fffdf8'&&s.meta==='#9b5b2c'&&s.sbar==='rgb(155, 91, 44)',s);
ok('… Paper card is marked',await p.$eval('#sheet .thc.on',x=>x.textContent.trim())==='Paper');
ok('… saved with your settings (follows your account)',await p.evaluate(()=>PREFS.themeL==='paper'&&localStorage.getItem('mapnote.themeL')==='paper'));
await p.click('#sheet .seg button:has-text("深色")');await sleep(300);s=await st();
ok('Dark: default dark theme is Midnight',s.dark&&s.th==='midnight'&&s.accent==='#5cc49a',s);
await p.click('#sheet .thc:has-text("OLED")');await sleep(300);s=await st();
ok('tap OLED Black: pure black, black status bar',s.th==='oled'&&s.surface==='#000000'&&s.meta==='#000000'&&s.sbar==='rgb(0, 0, 0)',s);
await p.click('#sheet .thc:has-text("Mint")');await sleep(300);s=await st();
ok('tapping a light theme while dark shows it (switches to Light)',!s.dark&&s.th==='mint',s);
await p.click('#sheet .seg button:has-text("跟随系统")');await sleep(200);
await p.emulateMedia({colorScheme:'dark'});await sleep(300);s=await st();
ok('System + phone dark: your dark theme (OLED Black)',s.dark&&s.th==='oled',s);
await p.emulateMedia({colorScheme:'light'});await sleep(300);s=await st();
ok('System + phone light: your light theme (Mint)',!s.dark&&s.th==='mint',s);
await p.reload();await sleep(1200);s=await st();
ok('kept after reopening the app (no flash of the old look)',s.th==='mint'&&s.meta==='#2b7a5f',s);
await p.evaluate(()=>{PREFS={...PREFS,theme:'dark',themeD:'grape'};themeFromPrefs();});await sleep(200);s=await st();
ok('changed on your other phone: applied here',s.dark&&s.th==='grape',s);
// every theme: text and buttons readable
const bad=[];
for(const k of ['classic','paper','mint','lavender','midnight','oled','slate','grape']){
  const c=await p.evaluate(k=>{const h=document.documentElement;h.dataset.th=k;h.classList.toggle('dark',['midnight','oled','slate','grape'].includes(k));
    const cs=getComputedStyle(h),v=n=>cs.getPropertyValue(n).trim(),rgb=x=>{const d=document.createElement('i');d.style.color=x;document.body.appendChild(d);const r=getComputedStyle(d).color;d.remove();return r;};
    return {ink:rgb(v('--ink')),ink2:rgb(v('--ink-2')),ink3:rgb(v('--ink-3')),s:rgb(v('--surface')),s2:rgb(v('--surface-2')),a:rgb(v('--accent')),on:rgb(v('--on-accent')),seg:rgb(v('--seg-on'))};},k);
  const sb=await p.evaluate(()=>getComputedStyle($('#sbar')).backgroundColor);const r={statusBar:cr('rgb(255,255,255)',sb),text:cr(c.ink,c.s),text2:cr(c.ink2,c.s2),hint:cr(c.ink3,c.s),button:cr(c.on,c.a),accentText:cr(c.a,c.s)};
  if(r.statusBar<3||r.text<12||r.text2<4.5||r.hint<2.6||r.button<3||r.accentText<3)bad.push([k,Object.fromEntries(Object.entries(r).map(([a,x])=>[a,+x.toFixed(1)]))]);
}
ok('all 8 themes: text, buttons and accent readable (contrast; bold buttons ≥ 3:1)',!bad.length,bad);
ok('welcome page keeps the brand orange in any theme',await p.evaluate(()=>{document.documentElement.dataset.th='mint';const w=document.createElement('div');w.id='welcome';document.body.appendChild(w);const a=getComputedStyle(w).getPropertyValue('--accent').trim();w.remove();return a==='#ff5a36';}));
ok('no JS errors',!errs.length,errs);console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();process.exit(fails?1:0);})();
