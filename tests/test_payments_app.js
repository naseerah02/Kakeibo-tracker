// App test: the grouped payment mode box, the usage note, remembering the last mode, editing an entry whose mode is no longer listed,
// an older script that sends only a plain list, and the year report's totals by payment group.
const {JSDOM}=require('jsdom'); const fs=require('fs'), path=require('path'); const FDB=require('fake-indexeddb'); const {webcrypto}=require('crypto');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..'); const dir=path.join(ROOT,'offline-app')+path.sep;
const core=fs.readFileSync(dir+'core.js','utf8'), appjs=fs.readFileSync(dir+'app.js','utf8'), i18n=fs.readFileSync(dir+'i18n.js','utf8'), indexHtml=fs.readFileSync(dir+'index.html','utf8');
const html=indexHtml.replace('<script src="export.js"></script>','<script>'+fs.readFileSync(dir+'export.js','utf8')+'</script>').replace('<script src="voice.js"></script>','<script>'+fs.readFileSync(dir+'voice.js','utf8')+'</script>').replace('<script src="i18n.js"></script>','<script>'+i18n+'</script>').replace('<script src="core.js"></script>','<script>'+core+'</script>').replace('<script src="app.js"></script>','<script>'+appjs+'</script>');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=3000){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true;}catch(e){}await sleep(25);}return false;}
const pad=n=>String(n).padStart(2,'0'); const now=new Date(); const today=now.getFullYear()+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate());
const API='https://script.google.com/macros/s/AKX/exec';
const GROUPS=[{group:'Cash & Over-the-Counter',modes:[{name:'Physical Cash (PKR)',note:'Primary mode for retail, markets, and everyday transactions.'},{name:'Cash on Delivery (COD)',note:'Dominant payment method for domestic e-commerce orders.'}]},
  {group:'Mobile Wallets & EMIs',modes:[{name:'Telecom Wallets',note:'JazzCash, Easypaisa, UPaisa, and Zindigi for transfers, bills, QR, and merchant checkouts.'},{name:'Tap-to-Pay / X-Pay',note:''}]},
  {group:'Raast & "quotes" <tags>',modes:[{name:'Raast (P2P & P2M)',note:'Instant, free payment rail.'}]}];
const FLAT=GROUPS.flatMap(g=>g.modes.map(m=>m.name));
const S={offline:false,tokens:new Set(),n:0,posts:[],updates:[],flatPay:false,recent:[]};
const month=(m,spent)=>({month:now.getFullYear()+'-'+pad(m),hasPlan:false,income:null,goal:null,allowance:null,spent,fixedPaid:0,savingsPaid:0,count:2,left:null,variance:null,goalMet:null,savingsRate:null});
function server(b){
  if(b.action==='otp_request') return {ok:true};
  if(b.action==='otp_verify'){ if(b.code==='123456'){const t='TOKEN-'+(++S.n)+'-'.padEnd(30,'x'); S.tokens.add(t); return {ok:true,token:t,person:'Ali'};} return {ok:false,error:'bad'}; }
  if(!S.tokens.has(b.token)) return {ok:false,error:'Not authorised'};
  switch(b.action||'save'){
    case 'config': return Object.assign({ok:true,person:'Ali',currency:'PKR',categories:['Groceries 🛒'],types:{'Groceries 🛒':'Needs'},fixed:[],kakeiboTypes:['Needs','Wants','Culture','Extra','Savings'],lockSeconds:60,warnAt:80,funds:[],fundTargets:[],budget:{hasPlan:false,ym:today.slice(0,7),limits:[]}},
      S.flatPay?{payments:['Cash','Easypaisa']}:{payments:FLAT,paymentGroups:GROUPS});
    case 'save': S.posts.push(b); return {ok:true,type:b.type,fixed:false,saving:false,budget:{hasPlan:false,ym:today.slice(0,7),limits:[]}};
    case 'update': S.updates.push(b); return {ok:true,budget:{hasPlan:false,ym:today.slice(0,7),limits:[]}};
    case 'recent': return {ok:true,entries:S.recent};
    case 'year_report': return {ok:true,v:1,year:b.year,months:[month(1,6000)],totals:{income:0,spent:6000,fixedPaid:0,savingsPaid:0,left:0,goal:0,savingsRate:null,monthsCounted:1,goalMonths:0,goalMet:0,overAllowance:0,avgSpent:6000,highest:{month:b.year+'-01',spent:6000},lowest:{month:b.year+'-01',spent:6000}},
      byType:{Needs:6000,Wants:0,Culture:0,Extra:0},categories:[{category:'Groceries 🛒',amount:6000,pct:100,avg:6000}],people:[{person:'Ali',amount:6000}],
      payGroups:[{group:'Cash & Over-the-Counter',amount:4000},{group:'Mobile Wallets & EMIs',amount:1500},{group:'Older names',amount:500}],
      payments:[{mode:'Physical Cash (PKR)',amount:3000},{mode:'Cash on Delivery (COD)',amount:1000},{mode:'Telecom Wallets',amount:1500},{mode:'Cash',amount:500}],biggest:null,funds:[],prev:null};
  }
  return {ok:false,error:'Unknown action'};
}
const mockFetch=(url,opts)=>S.offline?Promise.reject(new TypeError('Failed to fetch')):Promise.resolve({text:()=>Promise.resolve(JSON.stringify(server(JSON.parse(opts.body))))});
function mkDom(url,idb){
  return new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
    w.fetch=mockFetch; w.indexedDB=idb; w.IDBKeyRange=FDB.IDBKeyRange; w.confirm=()=>true; w.prompt=()=>'x';
    Object.defineProperty(w,'crypto',{value:webcrypto,configurable:true}); w.TextEncoder=TextEncoder; w.Uint8Array=Uint8Array;
    Object.defineProperty(w.navigator,'onLine',{get:()=>!S.offline,configurable:true}); }});
}
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};
(async()=>{
  const idb=new FDB.IDBFactory(); let dom=mkDom('https://app.example/expenses/?api='+encodeURIComponent(API)+'&person=Ali',idb); let w=dom.window,d=w.document,$=id=>d.getElementById(id);
  const shown=()=>['setup','activate','pinSet','lock','main'].filter(n=>!$(n).hidden)[0];
  await until(()=>shown()==='activate'); $('otpSend').click(); await until(()=>!$('otpBox').hidden); $('otpCode').value='123456'; $('otpVerify').click(); await until(()=>shown()==='pinSet');
  $('pin1').value='4821'; $('pin2').value='4821'; $('pinSave').click(); await until(()=>shown()==='main'); await until(()=>$('payment').options.length>0);
  const groups=()=>Array.from(d.querySelectorAll('#payment optgroup')).map(g=>g.label+': '+Array.from(g.children).map(o=>o.value).join(' | '));
  const choose=v=>{ $('payment').value=v; $('payment').dispatchEvent(new w.Event('change')); };

  // ---- the box
  ok(groups().length===3&&groups()[0]==='Cash & Over-the-Counter: Physical Cash (PKR) | Cash on Delivery (COD)'&&groups()[1]==='Mobile Wallets & EMIs: Telecom Wallets | Tap-to-Pay / X-Pay','the payment mode box shows the modes in groups, in the sheet\'s order ('+groups().length+' groups)');
  ok(groups()[2]==='Raast & "quotes" <tags>: Raast (P2P & P2M)'&&$('payment').options.length===5&&!d.querySelector('#payment script'),'names with &, quotes and angle brackets are shown as text, not as code');
  ok($('payment').value==='Physical Cash (PKR)'&&!$('payNote').hidden&&$('payNote').textContent==='Primary mode for retail, markets, and everyday transactions.','the first mode is chosen and what it is used for appears under the box');
  choose('Tap-to-Pay / X-Pay'); ok($('payNote').hidden&&$('payNote').textContent==='','a mode with no note shows no note');
  choose('Telecom Wallets'); ok($('payNote').textContent.startsWith('JazzCash, Easypaisa, UPaisa, and Zindigi'),'choosing another mode changes the note');

  // ---- saving, and remembering
  choose('Cash on Delivery (COD)'); $('amount').value='450'; $('save').click(); await until(()=>S.posts.length===1&&$('status').textContent.includes('Synced'));
  ok(S.posts[0].payment==='Cash on Delivery (COD)'&&$('payment').value==='Cash on Delivery (COD)','the entry is saved with the mode\'s own name, and the box keeps it for the next entry');
  w.close(); dom=mkDom('https://app.example/expenses/',idb); w=dom.window; d=w.document; await until(()=>shown()==='lock'); $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>shown()==='main'); await until(()=>$('payment').options.length>0);
  ok($('payment').value==='Cash on Delivery (COD)'&&$('payNote').textContent.startsWith('Dominant payment method'),'next time the app opens, the last mode used is chosen and its note shows');

  // ---- an entry whose mode is no longer in the list
  S.recent=[{id:'e1',date:today,time:'10:00',category:'Groceries 🛒',amount:300,payment:'Mystery mode',remarks:'old one',type:'Needs',device:'Android',deposit:false}];
  d.querySelector('[data-tab=history]').click(); await until(()=>$('histList').textContent.includes('old one'));
  d.querySelector('#histList [data-act=edit][data-id=e1]').click(); await sleep(150);
  ok($('payment').value==='Mystery mode'&&$('payNote').hidden&&$('save').textContent==='Save changes','editing an old entry whose mode is no longer listed still shows that mode, so it is not changed by accident');
  $('amount').value='350'; $('save').click(); await until(()=>S.updates.length>0); ok(S.updates[0].payment==='Mystery mode'&&S.updates[0].amount===350,'and saving the edit keeps the old mode');
  await sleep(150);
  // ---- an older script with a plain list
  S.flatPay=true; $('syncBtn').click(); await sleep(300);
  ok(d.querySelectorAll('#payment optgroup').length===0&&Array.from($('payment').options).map(o=>o.value).join()==='Cash,Easypaisa'&&$('payNote').hidden,'a script that sends only a plain list: an ordinary box with no groups, nothing broken');
  S.flatPay=false; $('syncBtn').click(); await sleep(300); ok(groups().length===3,'and the groups come back when the script sends them');

  // ---- year report
  d.querySelector('[data-tab=month]').click(); await sleep(100); $('monPeriod').value='3'; $('monPeriod').dispatchEvent(new w.Event('change')); await until(()=>$('monBody').textContent.includes('Scorecard'));
  const heads=Array.from(d.querySelectorAll('#monBody h3')).map(h=>h.textContent), body=$('monBody').textContent.replace(/\s+/g,' ');
  ok(heads.indexOf('By payment group')>=0&&heads.indexOf('By payment group')<heads.indexOf('By payment mode'),'the year report shows "By payment group" before "By payment mode"');
  ok(body.includes('Cash & Over-the-Counter')&&body.includes('4,000')&&body.includes('Mobile Wallets & EMIs')&&body.includes('Older names'),'with each group and its total');
  // ---- Urdu
  $('langBtn').click(); await sleep(300); d.querySelector('[data-tab=month]').click(); await until(()=>$('monBody').textContent.includes('ادائیگی کے گروپ کے لحاظ سے'));
  ok(Array.from(d.querySelectorAll('#monBody h3')).map(h=>h.textContent).includes('ادائیگی کے گروپ کے لحاظ سے')&&$('monBody').textContent.includes('Cash & Over-the-Counter'),'in Urdu the heading is translated and the group names are shown as written in the sheet');
  d.querySelector('[data-tab=add]').click(); ok(groups()[0].startsWith('Cash & Over-the-Counter'),'the box is the same in Urdu: the group and mode names come from the sheet');
  // ---- text coverage
  const keysIn=(txt,re)=>{const s=new Set();let m;while((m=re.exec(txt)))s.add(m[1]);return s;};
  const used=new Set([...keysIn(appjs,/\bt\('([A-Za-z0-9_.]+)'/g),...keysIn(indexHtml,/data-i18n(?:-html|-ph)?="([^"]+)"/g)].filter(k=>!k.endsWith('.')));
  const EN=w.I18N.STR.en, UR=w.I18N.STR.ur; const miss=[...used].filter(k=>EN[k]===undefined||UR[k]===undefined);
  ok(miss.length===0&&EN['yr.paygroup']==='By payment group'&&!!UR['yr.paygroup'],'every text the app uses exists in English and Urdu ('+used.size+' keys)'+(miss.length?' MISSING '+miss:''));
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed'); process.exit(0);
})();
