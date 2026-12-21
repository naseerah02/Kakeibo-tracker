// App test: income and savings on the Reports month tab (add, offline queue, list, delete, rate).
const {JSDOM}=require('jsdom'); const fs=require('fs'), path=require('path'); const FDB=require('fake-indexeddb'); const {webcrypto}=require('crypto');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..'); const dir=path.join(ROOT,'offline-app')+path.sep;
const core=fs.readFileSync(dir+'core.js','utf8'), appjs=fs.readFileSync(dir+'app.js','utf8'), i18n=fs.readFileSync(dir+'i18n.js','utf8'), indexHtml=fs.readFileSync(dir+'index.html','utf8');
const html=indexHtml.replace('<script src="export.js"></script>','<script>'+fs.readFileSync(dir+'export.js','utf8')+'</script>').replace('<script src="voice.js"></script>','<script>'+fs.readFileSync(dir+'voice.js','utf8')+'</script>').replace('<script src="i18n.js"></script>','<script>'+i18n+'</script>').replace('<script src="core.js"></script>','<script>'+core+'</script>').replace('<script src="app.js"></script>','<script>'+appjs+'</script>');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=3000){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true;}catch(e){}await sleep(25);}return false;}
const pad=n=>String(n).padStart(2,'0'); const now=new Date();
const today=now.getFullYear()+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate());
const ym=today.slice(0,7), wk=Math.floor((now.getDate()-1)/7)+1;
const API='https://script.google.com/macros/s/AKX/exec';
const S={inc:[],incCalls:[],offline:false,tokens:new Set(),n:0,posts:[],hasPlan:true,weekLeft:7000,monthLeft:35000,weekAllowance:9000,free:40000,
  limits:[{category:'Food & Dining 🍔',limit:10000,spent:2000},{category:'Groceries 🛒',limit:5000,spent:4500}],
  bioGets:[],bioFail:false,bioCreate:null,saveMode:'ok',summaryLabel:'October 2026'};
const budget=()=>S.hasPlan?{hasPlan:true,ym,week:wk,weekLeft:S.weekLeft,monthLeft:S.monthLeft,free:S.free,weekAllowance:S.weekAllowance,limits:S.limits}:{hasPlan:false,ym,limits:S.limits};
function server(b){
  if(b.action==='otp_request') return {ok:true};
  if(b.action==='otp_verify'){ if(b.code==='123456'){const t='TOKEN-'+(++S.n)+'-'.padEnd(30,'x'); S.tokens.add(t); return {ok:true,token:t,person:'Ali'};} return {ok:false,error:'That code is not correct or has expired.'}; }
  if(!S.tokens.has(b.token)) return {ok:false,error:'Not authorised'};
  switch(b.action||'save'){
    case 'config': return {ok:true,person:'Ali',currency:'PKR',categories:['Groceries 🛒','Food & Dining 🍔','Rent & Bills 🏠','Zakat 🤲'],
      types:{'Groceries 🛒':'Needs','Food & Dining 🍔':'Wants','Rent & Bills 🏠':'Needs','Zakat 🤲':'Savings'},fixed:['Rent & Bills 🏠'],
      kakeiboTypes:['Needs','Wants','Culture','Extra','Savings'],payments:['Cash','Easypaisa'],lockSeconds:60,warnAt:80,
      funds:[{name:'Zakat',category:'Zakat 🤲'}],fundTargets:[],budget:budget()};
    case 'save': S.posts.push(b);
      if(S.saveMode==='invalid') return {ok:false,error:'Invalid amount'};
      if(b.type!=='Savings'){ S.limits.forEach(l=>{ if(l.category===b.category) l.spent+=b.amount; }); if(b.category!=='Rent & Bills 🏠'){S.weekLeft-=b.amount;S.monthLeft-=b.amount;} }
      return {ok:true,type:b.type,fixed:false,saving:b.type==='Savings',budget:budget()};
    case 'income_month': S.incCalls.push(b.ym); { const it=S.inc.filter(x=>x.date.slice(0,7)===b.ym); return {ok:true,ym:b.ym,total:it.reduce((a,x)=>a+x.amount,0),items:it}; }
    case 'income_add': if(S.incOffline) throw new Error('x'); S.posts.push(b); if(!S.inc.some(x=>x.id===b.id)) S.inc.push({id:b.id,date:b.date,source:b.source,amount:b.amount,remarks:b.remarks||''}); return {ok:true};
    case 'income_delete': S.inc=S.inc.filter(x=>x.id!==b.id); return {ok:true};
    case 'recent': S.recentCalls.push(b.limit); return {ok:true,entries:(S.recent||[]).slice(0,b.limit||40)};
    case 'funds_overview': return {ok:true,v:1,totals:{balance:135000,target:200000,remaining:65000,behind:1},funds:[{name:'Zakat',balance:135000,target:200000,targetDate:'2027-02-02',progress:68,status:'behind',counted:135000,basis:'collected',needed:32500,planned:15000,collectedToDate:135000,spentToDate:0,thisMonthCollected:15000,thisMonthSpent:0}]};
    case 'summary': { const stats={period:b.period,label:b.detail?S.summaryLabel:(b.period==='week'?'Week 4 (Oct 22-28)':'October 2026'),spent:5250,allowance:40000,remaining:34750,byType:{Needs:3000,Wants:1750,Culture:500,Extra:0},top:[{category:'Groceries 🛒',amount:3000}],hasPlan:true,income:100000,goal:20000,leftAfterSpending:54750,fixedPaid:0,savingsPaid:0,count:12};
      if(b.detail){ stats.byCategory=[{category:'Groceries 🛒',amount:3000}]; stats.daily=[{d:1,spent:100},{d:2,spent:0}]; stats.weeks=[{label:'1-7',spent:1000,allowance:9032}]; }
      return {ok:true,stats,prev:{label:'September 2026',spent:4000},funds:[],targets:[],limits:b.detail?S.limits:undefined}; }
    case 'reflect': return {ok:true};
  }
  return {ok:false,error:'Unknown action'};
}
const mockFetch=(url,opts)=>S.offline?Promise.reject(new TypeError('Failed to fetch')):Promise.resolve({text:()=>Promise.resolve(JSON.stringify(server(JSON.parse(opts.body))))});
function mkDom(url,idb,o={}){
  return new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
    w.fetch=mockFetch; w.indexedDB=idb; w.IDBKeyRange=FDB.IDBKeyRange; w.confirm=()=>true; w.prompt=()=>'Tea';
    Object.defineProperty(w,'crypto',{value:webcrypto,configurable:true}); w.TextEncoder=TextEncoder; w.Uint8Array=Uint8Array;
    Object.defineProperty(w.navigator,'onLine',{get:()=>!S.offline,configurable:true});
    Object.defineProperty(w.navigator,'language',{get:()=>o.lang||'en-US',configurable:true});
    if(o.bio!==false){
      w.PublicKeyCredential={isUserVerifyingPlatformAuthenticatorAvailable:async()=>o.bioAvail!==false};
      Object.defineProperty(w.navigator,'credentials',{configurable:true,value:{
        create:async(opt)=>{S.bioCreate=opt;return {rawId:new Uint8Array([9,8,7]).buffer};},
        get:async(opt)=>{S.bioGets.push(opt); if(S.bioFail) throw new Error('NotAllowedError'); return {id:'x'};}}});
    } }});
}
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};
const view=dom=>{const w=dom.window,d=w.document,$=id=>d.getElementById(id);return {w,d,$,shown:()=>['setup','activate','pinSet','lock','main'].filter(n=>!$(n).hidden)[0]};};
async function signIn(v){ await until(()=>v.shown()==='activate'); v.$('otpSend').click(); await until(()=>!v.$('otpBox').hidden); v.$('otpCode').value='123456'; v.$('otpVerify').click(); await until(()=>v.shown()==='pinSet');
  v.$('pin1').value='4821'; v.$('pin2').value='4821'; v.$('pinSave').click(); await until(()=>v.shown()==='main'); await until(()=>v.$('category').options.length===4); }
(async()=>{
  const idb=new FDB.IDBFactory(); const link='https://app.example/expenses/?api='+encodeURIComponent(API)+'&person=Ali';
  S.inc=[{id:'a1',date:today.slice(0,7)+'-01',source:'Salary',amount:100000,remarks:'monthly'}];
  let dom=mkDom(link,idb); let V=view(dom); let {w,d,$}=V; await signIn(V);
  w.confirm=()=>true;
  const txt=el=>el.textContent.replace(/\s+/g,' ').trim();
  d.querySelector('[data-tab=month]').click(); await until(()=>$('incBox')&&txt($('incBox')).includes('Salary'));
  let box=txt($('incBox'));
  ok(box.includes('Income and savings')&&box.includes('PKR 100,000')&&box.includes('PKR 5,250')&&box.includes('PKR 94,750'),'income, spent and left over: '+box);
  ok(box.includes('You kept 95% of your income.'),'the savings rate (95%)');
  ok(S.incCalls.includes(ym),'it asked the sheet for this month: '+S.incCalls);
  ok($('incForm').hidden&&$('incAdd'),'the form is hidden and "+ Add income" is there');
  $('incAdd').click(); ok(!$('incForm').hidden&&$('incDate').value===today&&$('incSrc').value==='Salary','Add income opens the form with today\'s date');
  $('incAmt').value='0'; $('incSave').click(); await sleep(100); ok(!$('incForm').hidden&&txt($('incMsg')).includes('above zero')&&S.posts.length===0,'a zero amount is refused with a message');
  $('incAmt').value='2,500'; $('incSrc').value='Tutoring'; $('incNote').value='two kids'; $('incSave').click();
  await until(()=>S.posts.length===1&&txt($('incBox')).includes('Tutoring'));
  ok(S.posts[0].action==='income_add'&&S.posts[0].amount===2500&&S.posts[0].source==='Tutoring'&&S.posts[0].date===today&&S.posts[0].id.length>8,'saved with a client id, amount 2500 (comma accepted), source and date');
  ok($('incForm').hidden&&txt($('incBox')).includes('PKR 102,500')&&txt($('incBox')).includes('two kids'),'the form closes and the total updates: '+txt($('incBox')).slice(0,120));
  ok($('qbox')?$('qbox').hidden:true,'nothing is left waiting after it synced');
  // offline: queued, shown as waiting, synced later without duplicates
  S.incOffline=true; $('incAdd').click(); $('incAmt').value='700'; $('incSrc').value='Gift'; $('incSave').click(); await sleep(400);
  ok(S.inc.length===2&&txt($('incBox')).includes('Gift')&&txt($('incBox')).includes('Waiting to sync')&&txt($('incBox')).includes('PKR 103,200'),'offline: the income is queued, shown as waiting, and counted');
  ok(txt($('qlist')).includes('Income PKR 700'),'the waiting list names it: '+txt($('qlist')));
  ok(!$('incBox').querySelector('[data-incdel]')||$('incBox').querySelectorAll('[data-incdel]').length===2,'a waiting entry has no Delete button');
  S.incOffline=false; await w.dispatchEvent(new w.Event('online')); $('syncBtn').click(); await until(()=>S.inc.length===3); 
  ok(S.inc.filter(x=>x.source==='Gift').length===1,'after reconnecting it is saved exactly once');
  // the income queue item must not count as an expense
  ok(!/Spent.*7,?950/.test(txt($('banner'))||''),'income does not change the spending figures');
  // delete
  d.querySelector('[data-tab=month]').click(); await until(()=>$('incBox').querySelector('[data-incdel="a1"]'));
  $('incBox').querySelector('[data-incdel="a1"]').click(); await until(()=>!S.inc.some(x=>x.id==='a1'));
  await until(()=>!txt($('incBox')).includes('monthly')); ok(!txt($('incBox')).includes('Salary'),'Delete removes it from the sheet and the list');
  // other months
  $('monPeriod').value='1'; $('monPeriod').dispatchEvent(new w.Event('change')); await until(()=>S.incCalls.some(y=>y!==ym));
  ok(txt($('incBox')).includes('No income recorded'),'last month: no income recorded');
  const src=fs.readFileSync(dir+'i18n.js','utf8'); ok(src.includes("'inc.title'")&&src.includes('آمدنی اور بچت')&&src.includes("'q.income'"),'texts exist in English and Urdu');
  w.close();
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
  process.exit(results.every(Boolean)?0:1);
})();
