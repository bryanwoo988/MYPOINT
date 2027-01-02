// Comments, reactions, activity, notification settings and the sender in worker/ (run here, with the emulator as Firebase).
// Firebase emulator + repo on :8765, then: node test/talk.js   (SHOT=dir also saves pictures)
const {chromium}=require('playwright');const http=require('http');const wc=require('crypto').webcrypto;const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;
const ok=(n,c,x='')=>{console.log((c?'ok   ':'FAIL ')+n+(c?'':'  '+JSON.stringify(x)));if(!c)fails++;};
const PORT=8797,CFG=`window.FIREBASE_CONFIG={apiKey:"demo-key",authDomain:"demo-mapnote.firebaseapp.com",projectId:"demo-mapnote",appId:"1:1:web:1",emulatorHost:"127.0.0.1"};`;
const b64=u=>Buffer.from(u).toString('base64url'),un=s=>new Uint8Array(Buffer.from(s,'base64url'));
// a phone: its keys, and reading what is sent to it (RFC 8291, written separately from the sender)
const phone=async n=>{const k=await wc.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']),pub=new Uint8Array(await wc.subtle.exportKey('raw',k.publicKey)),auth=wc.getRandomValues(new Uint8Array(16));
 const hk=async(salt,ikm,info,len)=>new Uint8Array(await wc.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},await wc.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']),len*8));
 return {sub:{endpoint:'https://web.push.apple.com/'+n,keys:{p256dh:b64(pub),auth:b64(auth)}},read:async body=>{const salt=body.slice(0,16),as=body.slice(21,86),ct=body.slice(86),te=new TextEncoder();
  const sh=new Uint8Array(await wc.subtle.deriveBits({name:'ECDH',public:await wc.subtle.importKey('raw',as,{name:'ECDH',namedCurve:'P-256'},false,[])},k.privateKey,256));
  const ikm=await hk(auth,sh,Buffer.concat([te.encode('WebPush: info\0'),pub,as]),32),cek=await hk(salt,ikm,te.encode('Content-Encoding: aes128gcm\0'),16),iv=await hk(salt,ikm,te.encode('Content-Encoding: nonce\0'),12);
  const p=new Uint8Array(await wc.subtle.decrypt({name:'AES-GCM',iv},await wc.subtle.importKey('raw',cek,'AES-GCM',false,['decrypt']),ct));return JSON.parse(Buffer.from(p.slice(0,-1)).toString());}};};
(async()=>{
const W=await import('../worker/src/index.js'),KV=new Map(),sent=[];let answer=201;
const env={PROJECT:'demo-mapnote',ORIGINS:'http://localhost:8765',FIRESTORE:'http://127.0.0.1:8080/v1/projects/demo-mapnote/databases/(default)/documents',
 KV:{get:async(k,t)=>{const v=KV.get(k)??null;return v&&t==='json'?JSON.parse(v):v;},put:async(k,v)=>{KV.set(k,v);},delete:async k=>{KV.delete(k);}},
 SEND:async(u,o)=>{sent.push({u,h:o.headers,body:new Uint8Array(o.body)});return new Response(null,{status:answer});}};
const srv=http.createServer(async(q,r)=>{const c=[];for await(const x of q)c.push(x);const a=await W.default.fetch(new Request('http://x'+q.url,{method:q.method,headers:q.headers,...(c.length?{body:Buffer.concat(c)}:{})}),env);r.writeHead(a.status,Object.fromEntries(a.headers));r.end(Buffer.from(await a.arrayBuffer()));}).listen(PORT);
const b=await chromium.launch({args:['--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests']}),e=[];
const open=async(name,w=390,h=844,push=true)=>{const c=await b.newContext({viewport:{width:w,height:h},isMobile:w<760,hasTouch:w<760,deviceScaleFactor:2,locale:'zh-CN',serviceWorkers:'block'});
 await c.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:CFG+(push?`window.PUSH_URL="http://127.0.0.1:${PORT}";`:'')}));await c.route(/^https:/,r=>r.fulfill({status:404,body:''}));
 const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',x=>e.push(name+': '+x.message));await p.goto('http://localhost:8765/');await p.waitForFunction(()=>CL.on,null,{timeout:15000});await p.evaluate(()=>CL.auth.signInAnonymously());
 await p.waitForFunction(()=>CL.user&&M().meta.cloud&&CL.gotMaps,null,{timeout:15000});await sleep(500);await p.evaluate(async n=>{const w=$('#welcome');if(w&&!w.hidden)hideWelcome();setLang('zh-CN');await CL.user.updateProfile({displayName:n});
  window.pic=(n,h=n*50)=>new Promise(r=>{const c=document.createElement('canvas');c.width=600;c.height=800;const x=c.getContext('2d');x.fillStyle=`hsl(${h%360},55%,45%)`;x.fillRect(0,0,600,800);x.font='260px serif';x.textAlign='center';x.fillText(['🍜','🍲','🥟'][n%3],300,480);c.toBlob(b=>r(new File([b],n+'.jpg',{type:'image/jpeg'})),'image/jpeg');});},name);return p;};
const [A,B,X]=await Promise.all([open('小明'),open('小美'),open('路人',1280,800)]),shot=(p,n)=>process.env.SHOT?p.screenshot({path:`${process.env.SHOT}/tk-${n}.png`}):0;
const id=await A.evaluate(()=>M().meta.id),ua=await A.evaluate(()=>CL.user.uid),ub=await B.evaluate(()=>CL.user.uid);
await A.evaluate(async()=>{await putPlaces([normP({id:'r',name:'素讚 滷炸麻辣燙',lat:24.95,lng:121.2,tags:[M().tags[0].id]})]);});
await A.evaluate(u=>mapRef(M().meta.id).update({name:'中壢地圖',members:firebase.firestore.FieldValue.arrayUnion(u),['memberInfo.'+u]:{name:'小美',photo:''}}),ub);
await B.waitForFunction(id=>DB.maps[id]?.places.length&&TALK[id]?.ok,id,{timeout:15000});await B.evaluate(id=>switchMap(id),id);await A.waitForFunction(()=>talkOn());await sleep(600);
ok('bell shows, nothing new',await B.evaluate(()=>!$('#bell').hidden&&!$('#bell em')));
// photos and a comment from A
await A.evaluate(async()=>{showPlace('r');await phAddFiles('r',[await pic(1),await pic(2)]);});
await A.evaluate(()=>setHalf(false));await A.fill('#sheet .cmf textarea','麻辣汤底可以选小辣 <b>x</b>');await A.click('#sheet .cmf .go');
await B.waitForFunction(()=>feed().length===2,null,{timeout:8000}).catch(()=>{});let r=await B.evaluate(()=>({f:feed().map(x=>x.k+x.n),n:$('#bell em')?.textContent}));
ok('B: two things in activity; the comment counts, photos are off at first',r.f.sort().join()==='c1,p2'&&r.n==='1',r);
await B.click('#bell');await sleep(300);await shot(B,'feed');r=await B.evaluate(()=>$('#sheet').innerText);ok('activity page says it',/小明 在 素讚 滷炸麻辣燙 留言：麻辣汤底可以选小辣 <b>x<\/b>/.test(r)&&/加了 2 张照片/.test(r),r);
await B.click('.fd >> nth=0');await sleep(900);r=await B.evaluate(()=>({pid:openView?.pid,t:$('#sheet .cml').innerText,b:!!$('#sheet .cml .bb b + b')}));ok('tap: the place, its comment, no HTML from others',r.pid==='r'&&r.t.includes('<b>x</b>'),r);
await sleep(500);ok('looked at: number gone',await B.evaluate(()=>!$('#bell em')));
// reply, reaction to the comment
await B.click('.cm .cf button >> nth=0');await B.keyboard.type('好，星期六去？');await B.keyboard.press('Enter');await B.click('.cm .cf button[aria-label="按表情"] >> nth=0');await B.click('#emp button >> nth=0');
await A.waitForFunction(()=>document.querySelectorAll('#sheet .cm').length===2&&$('#sheet .rx'),null,{timeout:8000}).catch(()=>{});r=await A.evaluate(()=>({n:document.querySelectorAll('#sheet .cm').length,q:$('#sheet .cq')?.textContent,rx:$('#sheet .rx')?.textContent,bell:$('#bell em')?.textContent,f:feed().map(x=>x.k)}));
ok('A: the answer with what it answers, and the 👍',r.n===2&&/^小明: 麻辣/.test(r.q)&&r.rx==='👍 1'&&r.bell==='2'&&r.f.join()==='r,c',r);await A.evaluate(()=>$('#sheet').scrollTop=9999);await sleep(300);await shot(A,'place');
// typing isn't disturbed by what arrives
await A.fill('#sheet .cmf textarea','写到一半');await B.fill('#sheet .cmf textarea','又一条');await B.click('#sheet .cmf .go');await A.waitForFunction(()=>document.querySelectorAll('#sheet .cm').length===3,null,{timeout:8000});ok('what I am writing stays',await A.evaluate(()=>$('#sheet .cmf textarea').value==='写到一半'));
await A.evaluate(()=>{document.activeElement.blur();showPlace('r',false);});ok('also when the card is drawn again',await A.evaluate(()=>$('#sheet .cmf textarea').value==='写到一半'));
// on a photo
await B.evaluate(async()=>{await phLoad(M(),M().places.find(x=>x.id==='r'));phView('r',0);});await sleep(300);await B.click('#pvx button >> nth=1');await sleep(300);r=await B.evaluate(()=>$('#pvx .mine')?.textContent);ok('photo: reacted',r==='😍1',r);
await B.click('#pvx button >> nth=2');await sleep(300);r=await B.evaluate(()=>[...document.querySelectorAll('#pvx .mine')].map(x=>x.textContent).join());ok('photo: another one takes its place',r==='😋1',r);
await B.click('#pvx .tk');await B.fill('#pvp textarea','看起来很好吃');await B.click('#pvp .go');await sleep(600);r=await B.evaluate(()=>({t:$('#pvp').innerText,n:$('#pvx .tk small')?.textContent}));ok('photo: comment in its panel',/看起来很好吃/.test(r.t)&&/😋 小美/.test(r.t)&&r.n==='1',r);await shot(B,'photo');
await A.waitForFunction(()=>/😋 1/.test($('#phs')?.innerText)&&/💬 1/.test($('#phs').innerText),null,{timeout:8000}).catch(()=>{});r=await A.evaluate(()=>({t:$('#phs').innerText,f:feed().slice(0,2).map(x=>x.k+(x.ph?'p':''))}));ok('A: on the tile and in activity',/😋 1/.test(r.t)&&/💬 1/.test(r.t)&&r.f.join()==='cp,rp',r);await A.evaluate(()=>$('#phw').scrollIntoView());await shot(A,'tiles');
await A.evaluate(()=>showFeed());await shot(A,'feed2');await A.click('.fd >> nth=0');await sleep(900);ok('A: tap opens that photo and its comments',await A.evaluate(()=>PV&&!$('#pvp').hidden&&/看起来很好吃/.test($('#pvp').innerText)));
await A.keyboard.press('Escape');ok('Escape closes the panel first',await A.evaluate(()=>!!PV&&$('#pvp').hidden));await A.evaluate(()=>phClose());
// only members; only as yourself
r=await X.evaluate(async([id,ub])=>{const t=async f=>{try{await f();return 'yes';}catch(e){return e.code;}};return [await t(()=>talkRef(id).get({source:'server'})),await t(()=>talkRef(id).doc('z').set({k:'c',pid:'r',t:'hi',by:CL.user.uid,at:1}))];},[id,ub]);ok('strangers: no reading, no writing',r.every(x=>x==='permission-denied'),r);
r=await B.evaluate(async([id,ua])=>{const t=async f=>{try{await f();return 'yes';}catch(e){return e.code;}},c=TALK[id].last.find(x=>x.k==='c'&&x.by===ua),me=CL.user.uid,T=talkRef(id);return [await t(()=>T.doc('z1').set({k:'c',pid:'r',t:'hi',by:ua,at:1})),await t(()=>T.doc(c.id).update({t:'x'})),await t(()=>T.doc(c.id).delete()),await t(()=>T.doc('z2').set({k:'c',pid:'r',t:'x'.repeat(1001),by:me,at:1})),await t(()=>T.doc('z3').set({k:'c',pid:'r',t:'x',by:me,at:1,more:1}))];},[id,ua]);ok('nobody writes, changes or removes for somebody else',r.every(x=>x==='permission-denied'),r);
// the phones
const PA=await phone('a'),PB=await phone('b'),on=(p,sub,o={})=>p.evaluate(async([sub,o])=>{const t=await CL.user.getIdToken();const r=await fetch(PUSH_URL+'/sub',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+t},body:JSON.stringify({sub,lang:'zh-CN',off:[],mute:[],...o})});return r.status;},[sub,o]);
sent.length=0;r=[await on(A,PA.sub),await on(B,PB.sub),await on(B,{...PB.sub,endpoint:'https://evil.example/x'})];ok('phones are known; only real push addresses',r.join()==='200,200,400',r);
await A.evaluate(()=>talkPut(M(),{k:'c',pid:'r',t:'要先订位吗'}));for(let i=0;i<40&&!sent.length;i++)await sleep(100);await sleep(300);
r=sent.length===1&&await PB.read(sent[0].body);ok('B’s phone gets it, A’s own doesn’t',sent.length===1&&sent[0].u===PB.sub.endpoint&&r.title==='素讚 滷炸麻辣燙'&&r.body==='小明：要先订位吗'&&r.go===id+'~r~',[sent.map(x=>x.u),r]);
{const [,tk,k]=/^vapid t=(.+), k=(.+)$/.exec(sent[0].h.authorization),[h,p,s]=tk.split('.'),pub=await wc.subtle.importKey('raw',un(k),{name:'ECDSA',namedCurve:'P-256'},false,['verify']),c=JSON.parse(Buffer.from(p,'base64url'));ok('signed for that push service',await wc.subtle.verify({name:'ECDSA',hash:'SHA-256'},pub,un(s),Buffer.from(h+'.'+p))&&c.aud==='https://web.push.apple.com'&&/^https?:/.test(c.sub),c);}
sent.length=0;await B.evaluate(()=>rxSet('r',PH.r.list[0].id,'','👍'));for(let i=0;i<40&&!sent.length;i++)await sleep(100);r=sent[0]&&await PA.read(sent[0].body);ok('a reaction goes to whoever added the photo',sent.length===1&&r.body==='小美 对你的照片按了 👍'&&r.title==='中壢地圖'&&r.go.split('~')[2],r);
sent.length=0;await on(B,PB.sub,{off:['c']});await A.evaluate(()=>talkPut(M(),{k:'c',pid:'r',t:'x'}));await sleep(700);await on(B,PB.sub,{mute:[id]});await A.evaluate(()=>talkPut(M(),{k:'c',pid:'r',t:'y'}));await sleep(700);ok('turned-off kinds and maps stay quiet',sent.length===0,sent.length);
r=await X.evaluate(async([id,c])=>{const t=await CL.user.getIdToken();return (await fetch(PUSH_URL+'/notify',{method:'POST',headers:{authorization:'Bearer '+t},body:JSON.stringify({map:id,id:c})})).status;},[id,await A.evaluate(()=>TALK[M().meta.id].last[0].id)]);ok('a stranger can’t send to the map',r===403&&!sent.length,r);
await on(B,PB.sub);answer=410;await A.evaluate(()=>talkPut(M(),{k:'c',pid:'r',t:'z'}));await sleep(800);ok('a phone that is gone is forgotten',!KV.has('u:'+ub)&&KV.has('u:'+ua),[...KV.keys()]);answer=201;
// switch in the app, with this browser's push service played by the test
await B.evaluate(sub=>{const s={endpoint:sub.endpoint,toJSON:()=>sub,unsubscribe:async()=>{window.SUB=null;return true;}};window.SUB=null;Object.defineProperty(navigator.serviceWorker,'ready',{get:()=>Promise.resolve({pushManager:{getSubscription:async()=>window.SUB,subscribe:async()=>window.SUB=s}})});Object.defineProperty(Notification,'permission',{get:()=>'granted',configurable:true});Notification.requestPermission=async()=>'granted';phClose();showSettings();},PB.sub);await sleep(200);await shot(B,'settings');
await B.evaluate(()=>showNotify());await shot(B,'ntf-off');await B.click('#ntf-go');await sleep(700);r=await B.evaluate(()=>({on:NTF.on,sw:$('[role=switch]').getAttribute('aria-checked')}));ok('switched on',r.on&&r.sw==='true'&&KV.has('u:'+ub),r);await shot(B,'ntf');
await B.evaluate(()=>ntfFlip('off','r'));await sleep(1900);r=JSON.parse(KV.get('u:'+ub));ok('choices reach the sender',r.length===1&&r[0].off.sort().join()==='n,p,r',r);
await B.evaluate(()=>pushOff());ok('switched off',!KV.has('u:'+ub)&&!await B.evaluate(()=>NTF.on||!!window.SUB));
// delete: a comment, a photo with what was said about it, the map
await B.evaluate(()=>showPlace('r'));await sleep(300);const n0=await B.evaluate(()=>TALK[M().meta.id].last.filter(x=>x.k==='c'&&!x.ph).length);r=await B.evaluate(()=>{const x=TALK[M().meta.id].last.find(x=>x.k==='c'&&x.by===CL.user.uid&&!x.ph);talkDel(x.id);return x.id;});await sleep(200);await B.click('#ask .danger, #ask button >> nth=-1');await sleep(700);r=await A.evaluate(i=>[TALK[M().meta.id].last.some(x=>x.id===i),TALK[M().meta.id].last.filter(x=>x.k==='c'&&!x.ph).length],r);ok('own comment removed for everyone',!r[0]&&r[1]===n0-1,[r,n0]);
await A.evaluate(()=>{window.confirm=()=>true;const c=TALK[M().meta.id].last.find(x=>x.k==='c'&&x.ph).ph;phView('r',PH.r.list.findIndex(x=>x.id===c));phDelCur();phClose();});await sleep(1500);r=await A.evaluate(()=>TALK[M().meta.id].last.filter(x=>x.ph&&x.k!=='p').length);ok('photo removed: what was said about it goes too',r===0,r);
await A.evaluate(()=>dropMap(M().meta.id,''));await sleep(900);r=await B.evaluate(id=>({m:!!DB.maps[id],t:!!TALK[id],f:feed().length}),id);ok('map removed: nothing left',!r.m&&!r.t&&!r.f,r);
// opened by a tapped notification
const [mx]=await X.evaluate(async()=>{await putPlaces([normP({id:'q',name:'巷口',lat:25,lng:121.5,tags:[M().tags[0].id]})]);return [M().meta.id];});await sleep(700);await X.goto('about:blank');await X.goto('http://localhost:8765/#go='+mx+'~q~');await X.waitForFunction(()=>openView?.pid==='q',null,{timeout:12000}).catch(()=>{});ok('opened from a notification: the place',await X.evaluate(()=>openView?.pid==='q'&&!location.hash));
await sleep(900);await X.fill('#sheet .cmf textarea','电脑也可以');await X.keyboard.press('Enter');await sleep(600);ok('computer: Enter sends',await X.evaluate(()=>/电脑也可以/.test($('#sheet .cml').innerText)&&document.querySelector('#sheet .cm:last-child .bb').getBoundingClientRect().bottom<=$('#sheet .cmf').getBoundingClientRect().top+2));await shot(X,'pc');
ok('no errors',!e.length,e);console.log(fails?fails+' FAILED':'ALL OK');srv.close();await b.close();process.exit(fails?1:0);})().catch(x=>{console.log('CRASH',x.message);process.exit(1);});
