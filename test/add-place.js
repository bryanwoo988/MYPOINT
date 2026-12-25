const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,locale:'zh-CN'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null'}));
const p=await ctx.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));
await p.goto('http://localhost:8766/');await sleep(3500);
// inputs
for (const open of ['showAdd()','showList()','editForm({lat:3.1,lng:101.6,name:""})','showJoin()','showMapSettings(M().meta.id)']){
  await p.evaluate(o=>{closeSheet();eval(o)},open);await sleep(300);
  const small=await p.$$eval('#sheet input:not([type=color]):not([type=file]), #sheet textarea',xs=>xs.filter(x=>parseFloat(getComputedStyle(x).fontSize)<16).map(x=>x.id||x.className));
  ok('no tiny inputs (iOS won\'t zoom) in '+open.split('(')[0],small.length===0,small);
}
await p.evaluate(()=>closeSheet());
ok('page zoom locked in viewport',(await p.$eval('meta[name=viewport]',m=>m.content)).includes('maximum-scale=1'));
// edit form keeps zoom & shows pin above sheet
await p.evaluate(()=>map.setView([3.1083,101.463],15));await sleep(300);
await p.evaluate(()=>editForm({lat:3.1083,lng:101.463,name:'Test'}));await sleep(600);
const z=await p.evaluate(()=>map.getZoom());ok('editing does not force-zoom (stays 15)',z===15,z);
const geo=async()=>p.evaluate(()=>{const pin=draft.getElement().getBoundingClientRect(),sh=document.getElementById('sheet').getBoundingClientRect();return {pinTop:Math.round(pin.top),pinBottom:Math.round(pin.bottom),sheetTop:Math.round(sh.top)}});
let g=await geo();ok('pin visible above the edit sheet',g.pinBottom<g.sheetTop&&g.pinTop>100,g);
ok('map not dimmed while editing',!(await p.$eval('#scrim',x=>x.classList.contains('on'))));
// tap map moves pin
const before=await p.evaluate(()=>[FORM.lat,FORM.lng]);
await p.touchscreen.tap(120,200);await sleep(400);
const after=await p.evaluate(()=>[FORM.lat,FORM.lng,document.querySelector('.mk.sel .ptag').textContent]);
ok('tapping the map moves the pin',after[0]!==before[0]&&after[1]!==before[1],after[2]);
// far out → zooms in to place precisely
await p.evaluate(()=>{closeSheet();map.setView([3.1,101.6],9)});await sleep(300);
await p.evaluate(()=>editForm({lat:3.1083,lng:101.463,name:''}));await sleep(500);
ok('far out → zooms in so pin can be placed',(await p.evaluate(()=>map.getZoom()))===16);
// save → place sheet, pin visible above it
await p.fill('#f-name','新店');await p.click('#f-save');await sleep(600);
g=await p.evaluate(()=>{const el=[...document.querySelectorAll('.mk.sel')][0].getBoundingClientRect(),sh=document.getElementById('sheet').getBoundingClientRect();return {pinBottom:Math.round(el.bottom),sheetTop:Math.round(sh.top)}});
ok('after save, pin visible above place card',g.pinBottom<g.sheetTop,g);
await p.screenshot({path:'/tmp/claude-0/test/add-after.png'});
// open existing place from list
await p.evaluate(()=>{closeSheet();map.setView([3.3,101.9],12);showList()});await sleep(300);await p.click('#ls .item');await sleep(600);
g=await p.evaluate(()=>{const el=document.querySelector('.mk.sel').getBoundingClientRect(),sh=document.getElementById('sheet').getBoundingClientRect();return {pinTop:Math.round(el.top),pinBottom:Math.round(el.bottom),sheetTop:Math.round(sh.top)}});
ok('opening a place from the list shows its pin above the card',g.pinBottom<g.sheetTop&&g.pinTop>100,g);
await p.evaluate(()=>editPlace(live(M())[0].id));await sleep(500);await p.screenshot({path:'/tmp/claude-0/test/add-edit.png'});
ok('no JS errors',e.length===0,e);console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();})();
