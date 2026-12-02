// Map styles incl. satellite + labels. Serve repo on :8766, then: node test/map-styles.js
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},locale:'zh-CN',serviceWorkers:'block'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
const tiles=new Set();await ctx.route(/arcgisonline\.com/,r=>r.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64')}));ctx.on('request',r=>{const u=r.url();if(u.includes('arcgisonline'))tiles.add(u.split('/MapServer')[0].split('/services/')[1]);});
const p=await ctx.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));await p.goto('http://localhost:8766/');await p.waitForTimeout(2000);
await p.evaluate(()=>showStyles());await p.waitForTimeout(300);
console.log('styles:',await p.$$eval('.styles button span:last-child',xs=>xs.map(x=>x.textContent)));
await p.evaluate(()=>setStyle('hybrid'));await p.waitForTimeout(1500);
console.log('hybrid layers on map:',await p.evaluate(()=>[curStyle,!!overlayLayer,overlayLayer.getLayers().length,document.getElementById('map').classList.contains('sat')]));
console.log('tile services requested:',[...tiles]);
await p.evaluate(()=>setStyle('std'));await p.waitForTimeout(300);
console.log('switching away removes overlays:',await p.evaluate(()=>overlayLayer===null));
await p.reload();await p.evaluate(()=>setStyle('hybrid'));await p.reload();await p.waitForTimeout(1500);
console.log('remembered after reopen:',await p.evaluate(()=>curStyle),'errors',e);await b.close();})();
