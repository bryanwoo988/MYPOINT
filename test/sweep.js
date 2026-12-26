// Serve repo on :8766 (CLOUD=1: emulator + :8765), then: node test/sweep.js
// Exploratory sweep: open every panel, tap every button in it, in each language / phone & desktop / light & dark.
// Collects page errors, console errors, "undefined"/"NaN" text, sideways overflow, things off-screen.
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const issues=[];const add=(ctx,what,x)=>{const k=ctx+' | '+what+' | '+JSON.stringify(x).slice(0,300);if(!issues.includes(k))issues.push(k);};
const VIEWS=['showList()','showFilter()','showMaps()','showNewMap()','showMapSettings()','showInvite()','showStyles()','showSettings()','showHome()','showSpots()','showSpotForm()',
 'showTags()','showTrash()','showShare()','showGImport()','exportAll()','showRestore()',"bkOpen('a.zip',{maps:[{name:'M',places:[{id:'zz',name:'Z',lat:3.1,lng:101.6}],tags:[]}]},null).then(()=>{BKI.mode='merge';showBkIn()})",'showCsvImport()','showAdd()',"showAdd('ramen')","showPlace('a')","showPlace('b')","editPlace('a')",
 "showNearby({name:'SS2',lat:3.118,lng:101.62})",...(process.env.CLOUD?["showMyName()","showNameChoice()"]:[]),"showSignInPrompt()","showSpotPicker()","showDelTag('food')","showBulkTags()",
 "showGPreview({gid:'g9',name:'Test G',addr:'1 Jalan Test',lat:3.12,lng:101.63,hours:[],rating:4.3,count:120,phone:'+60 3-1234 5678',web:'https://example.com'})"];
(async()=>{const b=await chromium.launch();
const CLOUD=!!process.env.CLOUD;const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
const MODES=CLOUD?[['zh-CN','phone',false]]:[['zh-CN','phone',false],['en','phone',true],['zh-TW','desktop',false]];
const job=async([lang,mode,dark],VS)=>{
  const phone=mode==='phone';
  const ctx=await b.newContext({viewport:phone?{width:375,height:740}:{width:1280,height:800},isMobile:phone,hasTouch:phone,colorScheme:dark?'dark':'light',locale:lang,serviceWorkers:'block',permissions:['geolocation'],geolocation:{latitude:3.12,longitude:101.62}});
  await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:CLOUD?CFG:'window.FIREBASE_CONFIG=null'}));
  if(!CLOUD)await ctx.route(/^https:\/\/(?!localhost)/,r=>r.fulfill({status:404,body:''}));
  await ctx.addInitScript(()=>{window.$$=q=>[...document.querySelectorAll(q)];});   // the app has no $$ of its own
  const p=await ctx.newPage();const tag=lang+'/'+mode+(dark?'/dark':'');
  let cur='load';p.on('pageerror',x=>add(tag,'PAGEERROR @'+cur,x.message));
  p.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load resource|ERR_/.test(m.text()))add(tag,'console @'+cur,m.text());});
  p.on('dialog',d=>d.dismiss());
  await p.goto(CLOUD?'http://localhost:8765/':'http://localhost:8766/');await sleep(3000);
  if(CLOUD){await p.waitForFunction(()=>typeof CL!=='undefined'&&CL.on,null,{timeout:15000});
    await p.evaluate(u=>CL.auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({sub:u,email:u+'@ex.com',name:'Sweep',email_verified:true}))),'sw'+Date.now().toString(36)+Math.random().toString(36).slice(2,6));await sleep(3000);}
  const seed=()=>p.evaluate((lang)=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang(lang);
    putPlaces([normP({id:'a',name:'Ramen A Very Long Restaurant Name That Goes On And On',lat:3.1301,lng:101.6201,tags:['food'],addr:'12, Jalan SS 2/24, SS2, 47300 Petaling Jaya, Selangor',note:'try the 🍜',status:'been',rating:4}),
      normP({id:'b',name:'Cafe B',lat:3.1305,lng:101.6195,tags:['cafe']}),normP({id:'c',name:'无地址 C',lat:3.2,lng:101.7,tags:[]})]);},lang);
  await seed();
  for(const v of VS){
    cur=v;
    const open=async()=>{await p.evaluate(()=>{try{closeSheet();}catch(e){}});await sleep(150);await seed();await p.evaluate(v=>{try{eval(v);}catch(e){window.__e=String(e);}},v);await sleep(450);};
    await open();
    const e=await p.evaluate(()=>{const x=window.__e;window.__e=null;return x;});if(e)add(tag,'throws: '+v,e);
    const n=await p.evaluate(()=>$('#sheet').classList.contains('open')?$$('#sheet button, #sheet .linkrow, #sheet a[onclick]').length:0).catch(()=>0);
    const check=async(where)=>{const r=await p.evaluate(()=>{const sh=$('#sheet'),txt=sh.innerText+' '+(document.querySelector('#toast')?.innerText||'');const W=innerWidth,H=innerHeight;
      const bad=/\bundefined\b|\bNaN\b|\[object|\bnull\b/.exec(txt);
      const over=sh.classList.contains('open')&&sh.scrollWidth>sh.clientWidth+2;
      const off=[...sh.querySelectorAll('button,input,select,textarea')].filter(el=>{const r=el.getBoundingClientRect();return r.width&&!el.closest('.hrow')&&sh.classList.contains('open')&&(r.right>W+1||r.left<-1);}).map(el=>(el.innerText||el.placeholder||el.className).slice(0,30));
      const page=document.documentElement.scrollWidth>W+1;
      return {bad:bad&&txt.slice(Math.max(0,bad.index-40),bad.index+30),over,off,page};});
      if(r.bad)add(tag,'bad text @'+where,r.bad);if(r.over)add(tag,'sideways scroll in panel @'+where,'');if(r.off.length)add(tag,'off-screen @'+where,r.off);if(r.page)add(tag,'page wider than screen @'+where,'');};
    await check(v);
    for(let i=0;i<n;i++){
      await open();
      const label=await p.evaluate(i=>{const el=$$('#sheet button, #sheet .linkrow, #sheet a[onclick]')[i];if(!el)return null;const s=(el.innerText||el.getAttribute('aria-label')||el.className).trim().slice(0,30);
        // skip things that leave the app / destroy / sign in
        if(/delete|删除|刪除|signOut|signIn|leave|退出|离开|離開|google/i.test((el.getAttribute('onclick')||'')+s))return '#skip '+s;el.click();return s;},i).catch(x=>'ERR '+x.message);
      cur=v+' → '+label;if(!label||label.startsWith('#skip'))continue;
      await sleep(400);await check(cur);
      const e2=await p.evaluate(()=>{const x=window.__e;window.__e=null;return x;}).catch(()=>null);if(e2)add(tag,'throws '+cur,e2);
    }
  }
  await ctx.close();
};
// a few pages side by side, each with its share of the screens
const N=CLOUD?4:6,jobs=[];for(const m of MODES)for(let k=0;k<N;k++)jobs.push([m,VIEWS.filter((_,i)=>i%N===k)]);
await Promise.all(Array.from({length:6},async()=>{for(let j;(j=jobs.shift());)await job(...j);}));
await b.close();console.log(issues.length?issues.join('\n')+'\n'+issues.length+' FAILED':'ALL PASSED');process.exit(issues.length?1:0);})();
