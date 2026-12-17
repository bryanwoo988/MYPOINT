// Your picture follows Google's latest: after a new Google picture (seen at the next sign-in) the app shows it,
// and friends on your shared maps see it too. Firebase emulator + repo on :8765, then: node test/avatar.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'zh-CN'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:CFG}));
await ctx.route('https://pics.example/**',r=>r.fulfill({contentType:'image/png',body:PNG}));
const p=await ctx.newPage();const e=[];p.on('pageerror',x=>e.push(x.message));p.on('dialog',d=>d.accept());
await p.goto('http://localhost:8765/');await p.waitForFunction(()=>typeof CL!=='undefined'&&CL.on,null,{timeout:15000});
const U='av'+Date.now().toString(36);
const signIn=pic=>p.evaluate(([u,pic])=>CL.auth.signInWithCredential(firebase.auth.GoogleAuthProvider.credential(JSON.stringify({sub:u,email:u+'@ex.com',name:'Tiger Fan',picture:pic,email_verified:true}))),[U,pic]);
await signIn('https://pics.example/tiger.png');
await p.waitForFunction(()=>Object.values(DB.maps).some(m=>m.meta.cloud&&!m.meta.pending),null,{timeout:15000});await sleep(1500);
const st=()=>p.evaluate(()=>{const m=Object.values(DB.maps).find(m=>m.meta.cloud);return {acct:$('#acct img')?.src||'',info:m.meta.memberInfo[CL.user.uid]?.photo,id:m.meta.id};});
let s=await st();
ok('signed in: the top-right button shows my Google picture',s.acct.endsWith('/tiger.png'),s);
// Google picture changed: next sign-in brings the new one
await p.evaluate(()=>CL.auth.signOut());await sleep(1500);
await signIn('https://pics.example/new.png');await sleep(4000);
s=await st();
ok('after a new Google picture: the app shows the new one',s.acct.endsWith('/new.png'),s);
const server=await p.evaluate(id=>mapRef(id).get({source:'server'}).then(d=>d.data().memberInfo[CL.user.uid].photo),s.id);
ok('… and my shared map has it too (friends see the new picture)',server&&server.endsWith('/new.png'),server);
await p.evaluate(()=>showSettings());await sleep(400);
ok('Settings shows the new picture',(await p.evaluate(()=>$('#sheet .av img')?.src||'')).endsWith('/new.png'));
ok('no page errors',!e.length,e);
await b.close();console.log(fails?fails+' FAILED':'ALL PASSED');process.exit(fails?1:0);})();
