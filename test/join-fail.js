// A new account that arrives with a wrong invite code still gets its own first shared map; the join page is in
// the app's language (no stray English "or"). Firebase emulator + repo on :8765, then: node test/join-fail.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'zh-CN'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:CFG}));
const p=await ctx.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));
await p.goto('http://localhost:8765/');await p.waitForFunction(()=>typeof CL!=='undefined'&&CL.on,null,{timeout:15000});
await p.evaluate(()=>{setLang('zh-CN');hideWelcome();showJoin('');});await sleep(400);
ok('join page: "或", not "or"',await p.evaluate(()=>$('#sheet .or')?.textContent)==='或',await p.evaluate(()=>$('#sheet .or')?.textContent));
// arrive with a code that doesn't exist, then sign in
await p.evaluate(()=>{closeSheet();setPendingJoin('ZZZZZZ');});
await p.evaluate(u=>CL.auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({sub:u,email:u+'@ex.com',name:'New',email_verified:true}))),'jf'+Date.now().toString(36));
await p.waitForFunction(()=>Object.values(DB.maps).some(m=>m.meta.cloud),null,{timeout:12000}).catch(()=>{});
const st=await p.evaluate(()=>({cloud:Object.values(DB.maps).filter(m=>m.meta.cloud).length,joining:!!CL.joining,cur:M().meta.cloud}));
ok('wrong code: still gets one shared map of its own, and it is the one shown',st.cloud===1&&st.cur,st);
ok('the join is over (not left "joining")',!st.joining,st);
ok('no page errors',!e.length,e);
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
