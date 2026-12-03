// Tag editor: deleting always asks first, edits say "saved". Serve the repo on :8766, then: node test/tags.js
const {chromium}=require('playwright');const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fails=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(x!==''?'  '+JSON.stringify(x):''));if(!c)fails++;};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:+(process.env.W||390),height:844},locale:'zh-CN',serviceWorkers:'block'});
await ctx.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.FIREBASE_CONFIG=null;'}));
await ctx.route(/^https:/,r=>r.fulfill({status:404,body:''}));
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
let answer=false,asked=[];p.on('dialog',d=>{asked.push(d.message());answer?d.accept():d.dismiss();});
await p.goto('http://localhost:8766/');await sleep(1500);
await p.evaluate(()=>{putPlaces([normP({id:'a',name:'A',lat:3.1,lng:101.6,tags:['food']})]);showTags();});await sleep(300);
const names=()=>p.$$eval('#cl .nm',xs=>xs.map(x=>x.value));
const before=await names(), unused=before[1];
await p.click('#cl .catrow:nth-child(2) .del');await sleep(200);
ok('deleting an unused tag asks first',asked[0]===`删除「${unused}」标签？`,asked);
ok('… "cancel" keeps it',(await names()).join()===before.join());
answer=true;await p.click('#cl .catrow:nth-child(2) .del');await sleep(300);
ok('… "OK" deletes it',!(await names()).includes(unused));
// a tag in use: offer to move its places to another tag first
await p.evaluate(()=>{const m=M();putPlaces([normP({id:'b',name:'B',lat:3.1,lng:101.6,tags:['food','cafe']}),normP({id:'c',name:'C',lat:3.1,lng:101.6,tags:['cafe']})]);});
await p.evaluate(()=>showTags());await sleep(200);
await p.click('#cl .catrow:nth-child(1) .del');await sleep(300);
ok('deleting a tag in use opens "move them to…"',(await p.$eval('#sheet',x=>x.textContent)).includes('有 2 个地点使用这个标签'));
answer=false;await p.click('#sheet .item:has-text("咖啡")');await sleep(200);
ok('… picking a tag asks first; "cancel" changes nothing',asked.at(-1).includes('把 2 间从「美食」移到「咖啡」')&&await p.evaluate(()=>M().tags.some(c=>c.id==='food')));
answer=true;await p.click('#sheet .item:has-text("咖啡")');await sleep(300);
const mv=await p.evaluate(()=>({tags:M().tags.map(c=>c.id),a:M().places.find(x=>x.id==='a').tags,b:M().places.find(x=>x.id==='b').tags}));
ok('… "OK" moves the places and deletes the tag',!mv.tags.includes('food')&&mv.a.join()==='cafe'&&mv.b.join()==='cafe',mv);
ok('… and says so',(await p.$eval('#toast',x=>x.textContent)).includes('已把 2 间移到「咖啡」'));
// "just delete" path
await p.click('#cl .catrow:nth-child(1) .del');await sleep(300);
await p.click('#sheet .btn.danger');await sleep(300);
ok('"just delete" asks with the count, then places become uncategorized',asked.at(-1).includes('有 3 个地点')&&await p.evaluate(()=>M().places.every(p=>!p.tags.length)));
await p.evaluate(()=>{const m=M();m.tags.push({id:'t1',name:'日本',emoji:'🍣',color:'#f00'},{id:'t2',name:'中餐',emoji:'🥢',color:'#0f0'});saveTags();
  patchPlace('a',{tags:['t1']});patchPlace('b',{tags:['t1','t2']});patchPlace('c',{tags:[]});});
// bulk: list → select → Tags
await p.evaluate(()=>{closeSheet();showList();});await sleep(500);
await p.click('#sheet .selbtn');await p.click('#ls .item:has-text("A")');await p.click('#ls .item:has-text("B")');await sleep(150);
ok('list selection shows "Tags" next to "Share"',(await p.$eval('#selbar',x=>x.textContent)).includes('改标签'));
await p.click('#selbar button:has-text("改标签")');await sleep(300);
const st=await p.$$eval('#bt .item',xs=>xs.map(x=>x.textContent.trim()+':'+x.querySelector('.tck').className));
ok('tag sheet shows ✓ for all / – for some',st.some(x=>x.includes('日本')&&x.endsWith(' on'))&&st.some(x=>x.includes('中餐')&&x.endsWith(' mix')),st);
await p.screenshot({path:(process.env.SHOT||require('os').tmpdir())+'/t-bulk.png'});await p.click('#sheet .btn.soft');await sleep(300);await p.screenshot({path:(process.env.SHOT||require('os').tmpdir())+'/t-list.png'});
ok('"cancel" goes back to the list with the ticks kept',(await p.$$eval('#ls .pick.on',x=>x.length))===2);
await p.click('#selbar button:has-text("改标签")');await sleep(300);
await p.click('#bt .item:has-text("日本")');await p.click('#bt .item:has-text("中餐")');await sleep(150);   // 日本 off, 中餐 mix→all
answer=false;await p.click('#sheet .btn.primary');await sleep(200);
ok('"Done" asks first, listing what changes',asked.at(-1).includes('这 2 间')&&asked.at(-1).includes('加上「中餐」')&&asked.at(-1).includes('拿掉「日本」'),asked.at(-1));
ok('… "cancel" changes nothing',await p.evaluate(()=>M().places.find(x=>x.id==='a').tags.join()==='t1'));
answer=true;await p.click('#sheet .btn.primary');await sleep(300);
const bt=await p.evaluate(()=>['a','b','c'].map(id=>M().places.find(x=>x.id===id).tags.join()));
ok('… "OK" moves both to 中餐; the unticked one is untouched',bt.join('|')==='t2|t2|',bt);
ok('… back on the list with an undo',(await p.$eval('#toast',x=>x.textContent)).includes('已更新 2 间')&&!!(await p.$('#ls')));
await p.click('#toast button');await sleep(300);
ok('undo puts the old tags back',(await p.evaluate(()=>['a','b'].map(id=>M().places.find(x=>x.id===id).tags.join()))).join('|')==='t1|t1,t2');
// bulk been / want
await p.evaluate(()=>{closeSheet();showList();});await sleep(500);
await p.click('#sheet .selbtn');await p.click('#ls .item:has-text("A")');await p.click('#ls .item:has-text("B")');await sleep(150);
ok('list selection: "✓ 去过" button when they are not all been',(await p.$eval('#selbar',x=>x.textContent)).includes('✓ 去过'));
await p.screenshot({path:(process.env.SHOT||require('os').tmpdir())+'/t-mark.png'});
answer=false;await p.click('#selbar button:has-text("去过")');await sleep(200);
ok('… asks first; cancel changes nothing',asked.at(-1)==='把这 2 间标为「去过」？'&&await p.evaluate(()=>M().places.every(p=>p.status==='want')),asked.at(-1));
answer=true;await p.click('#selbar button:has-text("去过")');await sleep(300);
ok('… OK marks both as been, selection ends',(await p.evaluate(()=>['a','b','c'].map(id=>M().places.find(x=>x.id===id).status))).join()==='been,been,want'&&!(await p.$('#sheet.selmode')));
ok('… with an undo',(await p.$eval('#toast',x=>x.textContent)).includes('已把 2 间标为「去过」'));
await p.click('#toast button');await sleep(300);
ok('undo puts them back to want',await p.evaluate(()=>M().places.every(p=>p.status==='want')));
await p.evaluate(()=>{patchPlace('a',{status:'been'});patchPlace('b',{status:'been'});closeSheet();showList();});await sleep(400);
await p.click('#sheet .selbtn');await p.click('#ls .item:has-text("A")');await p.click('#ls .item:has-text("B")');await sleep(150);
ok('when all ticked are been, the button offers "♡ 想去"',(await p.$eval('#selbar',x=>x.textContent)).includes('♡ 想去'));
// bulk delete
await p.click('#ls .item:has-text("C")');await sleep(150);   // A, B (been) + C
await p.screenshot({path:(process.env.SHOT||require('os').tmpdir())+'/t-del.png'});
answer=false;await p.click('#selbar .ico');await sleep(200);
ok('delete asks first, mentions 30-day restore; cancel keeps them',asked.at(-1).startsWith('删除这 3 间？')&&asked.at(-1).includes('30 天')&&await p.evaluate(()=>live(M()).length===3),asked.at(-1));
answer=true;await p.click('#selbar .ico');await sleep(300);
ok('… OK moves them to "recently deleted"',await p.evaluate(()=>live(M()).length===0&&M().places.filter(p=>p.deleted).length===3));
ok('… with an undo',(await p.$eval('#toast',x=>x.textContent)).includes('已删除 3 间'));
await p.click('#toast button');await sleep(300);
ok('undo brings them back',await p.evaluate(()=>live(M()).length===3));
await p.evaluate(()=>showTags());await sleep(300);
await p.fill('#cl .catrow:nth-child(1) .nm','新名字');await p.press('#cl .catrow:nth-child(1) .nm','Enter');await p.click('#sheet .hint');await sleep(300);
const tt=await p.$eval('#toast',x=>x.textContent).catch(()=>'');
ok('renaming shows "saved"',tt.includes('已保存'),tt);
ok('… and the name is kept',await p.evaluate(()=>tagName(M().tags[0])==='新名字'));
// a tag used only by places in the trash: plain "delete?" (nothing to move), and those places drop it too
await p.evaluate(()=>{const m=M();m.tags.push({id:'tz',name:'垃圾',emoji:'🗑️',color:'#999'});saveTags();putPlaces([normP({id:'z',name:'Z',lat:3.1,lng:101.6,tags:['tz'],deleted:true,deletedAt:Date.now()})]);showTags();});await sleep(300);
await p.click('#cl .catrow:last-child .del');await sleep(300);
ok('tag used only in the trash: simple confirm, then gone from the trashed place too',asked.at(-1)==='删除「垃圾」标签？'&&await p.evaluate(()=>!M().tags.some(c=>c.id==='tz')&&!M().places.find(x=>x.id==='z').tags.length),asked.at(-1));
ok('"syncing" ignores maps you no longer have',await p.evaluate(()=>{CL.pend={gone:true,mgone:true};const a=pending();CL.pend={};return a===false;}));
ok('no page errors',!errs.length,errs);
await b.close();console.log(fails?`${fails} FAILED`:'ALL PASSED');process.exit(fails?1:0);})();
