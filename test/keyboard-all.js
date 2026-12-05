// Every text box in the app, with the keyboard up (reported by the phone, and not — iPhone home-screen app): the box stays
// visible above the keyboard. Serve the repo on :8766, then: node test/keyboard-all.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'zh-CN',serviceWorkers:'block'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null;'}));
await ctx.route(/^https:/,r=>r.fulfill({status:404,body:''}));
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.dismiss());
await p.addInitScript(()=>{const v=new EventTarget();let H=null;Object.defineProperty(v,'height',{get:()=>H??innerHeight});v.offsetTop=0;v.width=390;v.scale=1;Object.defineProperty(window,'visualViewport',{value:v});
  window.__kb=(h,top=0)=>{H=h;v.offsetTop=top;v.dispatchEvent(new Event('resize'));};});
await p.goto('http://localhost:8766/');await sleep(1500);
await p.evaluate(()=>{const ps=[];for(let i=0;i<30;i++)ps.push(normP({id:'k'+i,name:'店 '+i,lat:3.2+i/100,lng:101.6,tags:['food'],note:'note'}));putPlaces(ps);
  const m=M();for(let i=0;i<6;i++)m.tags.push(normTag({id:'x'+i,name:'标签'+i,emoji:'🏷️',color:'#f00'}));saveTags();});
const cases=[['search','showAdd()','#q'],['list filter','showList()','#lf'],['edit name',"editPlace('k3')",'#f-name'],['edit note',"editPlace('k3')",'#f-note'],['edit link',"editPlace('k3')",'#f-gurl'],
 ['tags: last name','showTags()','#cl .catrow:last-child .nm'],['tags: last emoji','showTags()','#cl .catrow:last-child .em'],['new map name','showNewMap()','#nm-n'],['map settings name',"showMapSettings(DB.cur)",'#ms-n'],
 ['spot form name','showSpotForm()','#sf-n'],['spot picker search','showSpotPicker()','#hq'],['join code','showJoin()','#j-code'],['join name','showJoin()','#j-name']];
for(const [n,open,sel] of cases){
 for(const mode of ['reported','not reported']){
  await p.evaluate(()=>{document.activeElement?.blur();__kb(844);closeSheet();});await sleep(350);
  const okOpen=await p.evaluate(o=>{try{eval(o);return true}catch(e){return e.message}},open);await sleep(450);
  if(okOpen!==true||!(await p.$(sel))){ok(n+': opens',false,okOpen);break;}
  await p.evaluate(s=>{const el=document.querySelector(s);el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));el.focus();el.click();},sel);   // a finger tap on the box
  if(mode==='reported')await p.evaluate(()=>__kb(470));await sleep(500);
  const r=await p.evaluate(([s,mode])=>{const el=document.querySelector(s),e=el.getBoundingClientRect(),sh=$('#sheet').getBoundingClientRect(),H=mode==='reported'?470:844*0.5;
   const hd=$('#sheet .sh-h')?.getBoundingClientRect();const vis=e.top>=Math.max(0,sh.top)-1&&e.bottom<=Math.min(H,sh.bottom)+1;
   return {vis,top:Math.round(e.top),bot:Math.round(e.bottom),sTop:Math.round(sh.top),sBot:Math.round(sh.bottom),hdTop:hd?Math.round(hd.top):null,focus:document.activeElement===el,typing:document.documentElement.classList.contains('typing')};},[sel,mode]);
  ok(n+' ['+mode+' keyboard]: field visible above the keyboard',r.vis&&r.focus&&r.typing,r);
  if(n==='list filter')ok('list filter ['+mode+']: moves to the top of the sheet so results get the room',r.top-r.sTop<30,r);
 }}
ok('no JS errors',!errs.length,errs);console.log(fails?fails+' FAILED':'ALL PASSED');await b.close();process.exit(fails?1:0);})();
