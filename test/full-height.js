// iPhone home-screen app: it opens one status bar too short and then grows to the whole screen (see the 100vh rule in
// index.html). iOS itself can't be run here: this checks that the rule is there, and that when the app grows the map
// and the buttons follow, without the map drifting. Plain server on :8766, then: node test/full-height.js
const {chromium}=require('playwright');const fs=require('fs');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const rule=html.match(/@supports \(-webkit-touch-callout:none\)\{@media \(display-mode:standalone\),\(display-mode:fullscreen\)\{(html,body\{height:100vh;overflow:hidden\})\}\}/);
ok('the rule for the iPhone home-screen app is there',!!rule);
const b=await chromium.launch();const e=[];
const ctx=await b.newContext({viewport:{width:375,height:762},isMobile:true,hasTouch:true,locale:'zh-CN',serviceWorkers:'block'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
const p=await ctx.newPage();p.on('pageerror',x=>e.push(x.message));
await p.goto('http://localhost:8766/');await p.addStyleTag({content:rule?rule[1]:''});await sleep(2500);
await p.evaluate(()=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();map.setView([3.1,101.6],12,{animate:false});});await sleep(500);
const m=()=>p.evaluate(()=>{const r=s=>$(s).getBoundingClientRect(),c=map.getCenter();return {h:innerHeight,map:r('#map').bottom,leaf:map.getSize().y,list:Math.round(innerHeight-r('#bottom').bottom),lat:c.lat,lng:c.lng,sy:scrollY};});
const a=await m();await p.setViewportSize({width:375,height:812});await sleep(900);const c=await m();
ok('grown to the full screen: the map reaches the bottom edge (and knows its new size)',c.h===812&&c.map===812&&c.leaf===812,c);
ok('the buttons keep their distance from the bottom edge',a.list===c.list,[a.list,c.list]);
ok('the map stays on the same spot',Math.abs(a.lat-c.lat)<0.0005&&Math.abs(a.lng-c.lng)<0.0005,[a,c]);
ok('nothing scrolls',c.sy===0);
await p.evaluate(()=>showList());await sleep(600);
ok('a panel opened after that sits on the bottom edge',await p.evaluate(()=>Math.abs($('#sheet').getBoundingClientRect().bottom-innerHeight)<1));
ok('no page errors',!e.length,e);
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
