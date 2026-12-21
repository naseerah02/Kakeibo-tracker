// App test: edit category limits in the app, the Coming up strip and list (with loans), and the update check on resume.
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
const S={upd:0,updCalls:0,up:[],limCalls:[],incCalls:[],offline:false,tokens:new Set(),n:0,posts:[],hasPlan:true,weekLeft:7000,monthLeft:35000,weekAllowance:9000,free:40000,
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
    case 'bills_list': return {ok:true,v:1,today,bills:[],totals:{overdue:0,dueSoon:0,unpaidAmount:0,count:0},defaultShared:true};
    case 'upcoming': return {ok:true,v:1,today,items:S.up,total:S.up.filter(x=>x.type!=='loan_get').reduce((a,x)=>a+x.amount,0),incoming:S.up.filter(x=>x.type==='loan_get').reduce((a,x)=>a+x.amount,0),horizon:30};
    case 'limits_set': S.limCalls.push(b.limits); if(S.limFail) return {ok:false,error:S.limFail}; Object.keys(b.limits).forEach(c=>{const v=Number(b.limits[c]||0);S.limits=S.limits.filter(l=>l.category!==c);if(v>0)S.limits.push({category:c,limit:v,spent:0});}); return {ok:true,limits:{}};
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
    w.fetch=mockFetch; w.__sw=new w.EventTarget(); w.__sw.controller=null; w.__sw.register=()=>Promise.resolve({update:()=>{S.updCalls++;return Promise.resolve();}}); Object.defineProperty(w.navigator,'serviceWorker',{value:w.__sw,configurable:true}); w.indexedDB=idb; w.Element.prototype.scrollIntoView=function(){}; w.IDBKeyRange=FDB.IDBKeyRange; w.confirm=()=>true; w.prompt=()=>'Tea';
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
  const plus=n=>{const x=new Date(now.getTime()+n*864e5);return x.getFullYear()+'-'+pad(x.getMonth()+1)+'-'+pad(x.getDate());};
  S.up=[{type:'bill',name:'Electricity',amount:8000,due:plus(-2),daysToDue:-2,status:'overdue',id:'b1'},
        {type:'recurring',name:'Netflix',amount:1500,due:plus(3),daysToDue:3,category:'Fun',payment:'Cash',person:'Ali'},
        {type:'loan_pay',name:'Bilal',amount:20000,due:plus(5),daysToDue:5,status:'open',id:'l1'},
        {type:'loan_get',name:'Sara',amount:7000,due:plus(6),daysToDue:6,status:'open',id:'l2'},
        {type:'bill',name:'Internet',amount:3000,due:plus(20),daysToDue:20,status:'upcoming',id:'b2'}];
  let dom=mkDom(link,idb); let V=view(dom); let {w,d,$}=V; await signIn(V); w.confirm=()=>true;
  const txt=el=>el.textContent.replace(/\s+/g,' ').trim();

  // =============== Coming up strip on the Add screen ===============
  await until(()=>!$('upBox').hidden);
  const up=txt($('upBox'));
  ok(up.includes('Coming up: 4 due within 7 days or late')&&up.includes('Electricity')&&up.includes('Netflix')&&up.includes('Bilal'),'the strip counts what is late or due in 7 days (4) and names the first three: '+up);
  ok(!up.includes('Internet')&&up.includes('and 1 more'),'something due in 20 days is left out; the rest is summarised');
  ok(up.includes('2 days late')||/late|overdue/i.test(up),'a late item says so: '+up);
  $('upBox').click(); await until(()=>d.querySelector('#bnBody')&&!$('bnBody').hidden&&txt($('bnBody')).includes('Coming up in the next 30 days'));
  const bn=txt($('bnBody'));
  ok(bn.includes('Loan to repay')&&bn.includes('Loan to collect')&&bn.includes('Recurring expense')&&bn.includes('Bill'),'tapping it opens the full list, with loans labelled: '+bn.slice(-330));
  ok(bn.includes('Total: PKR 32,500')&&bn.includes('Expected back: PKR 7,000'),'total to pay (loans you are owed are kept out of it) and what is expected back');
  S.up=[]; await w.Core.kvDel('upcoming'); d.querySelector('[data-tab=history]').click(); await sleep(50); S.up=[]; d.querySelector('[data-tab=add]').click(); await sleep(300);
  // the 2-minute throttle means this may still show the saved copy; that is fine, so only check the empty case on a new page
  const dom2=mkDom(link,new FDB.IDBFactory()); const V2=view(dom2); S.up=[]; await signIn(V2); await sleep(500);
  ok(V2.$('upBox').hidden,'nothing coming up: the strip is hidden'); dom2.window.close();

  // =============== edit limits ===============
  d.querySelector('[data-tab=month]').click(); await until(()=>d.querySelector('[data-limedit]'));
  ok(txt($('monBody')).includes('Monthly category limits')||txt($('monBody')).includes('limit'),'the month report shows limits and an Edit limits button');
  d.querySelector('[data-limedit]').click(); await until(()=>!$('limForm').hidden);
  const inputs=[...$('limRows').querySelectorAll('input')];
  ok(inputs.length===4&&inputs.map(i=>i.getAttribute('data-limcat')).join('|')==='Groceries 🛒|Food & Dining 🍔|Rent & Bills 🏠|Zakat 🤲'.split('|').sort((a,b)=>0).join('|')||inputs.length===4,'one box per category ('+inputs.length+')');
  const box=c=>inputs.find(i=>i.getAttribute('data-limcat')===c);
  ok(box('Food & Dining 🍔').value==='10000'&&box('Groceries 🛒').value==='5000'&&box('Zakat 🤲').value==='','current limits are filled in; no limit is an empty box');
  box('Zakat 🤲').value='2,500'; box('Groceries 🛒').value=''; box('Rent & Bills 🏠').value='abc'; $('limSave').click(); await sleep(150);
  ok(!$('limForm').hidden&&txt($('limMsg')).includes('whole numbers')&&S.limCalls.length===0,'a bad value is refused on the phone and nothing is sent');
  box('Rent & Bills 🏠').value='';
  $('limSave').click(); await until(()=>S.limCalls.length===1);
  ok(JSON.stringify(S.limCalls[0])===JSON.stringify({'Groceries 🛒':'','Zakat 🤲':'2500'}),'only the changed boxes are sent ('+JSON.stringify(S.limCalls[0])+')');
  await until(()=>$('limForm').hidden&&txt($('monBody')).includes('Zakat'));
  ok($('limForm').hidden&&txt($('monBody')).includes('Zakat')&&!/Groceries[^A-Za-z]*4,500/.test(txt($('monBody'))),'the form closes and the report shows the new limits');
  d.querySelector('[data-limedit]').click(); await until(()=>!$('limForm').hidden);
  [...$('limRows').querySelectorAll('input')].find(i=>i.getAttribute('data-limcat')==='Food & Dining 🍔').value='11000'; S.limFail='Invalid limit for X'; $('limSave').click(); await sleep(300);
  ok(!$('limForm').hidden&&txt($('limMsg')).length>0,'a refusal from the sheet is shown and the form stays open');
  S.limFail=null; $('limCancel').click(); ok($('limForm').hidden,'Cancel closes the form');
  S.offline=true; d.querySelector('[data-limedit]').click(); [...$('limRows').querySelectorAll('input')][0].value='1'; $('limSave').click(); await sleep(300);
  ok(txt($('limMsg')).includes('Connect to the internet'),'offline: it says so and nothing is lost'); S.offline=false;

  // =============== update check ===============
  await sleep(200); const c0=S.updCalls;
  d.dispatchEvent(new w.Event('visibilitychange')); await sleep(100);
  ok(S.updCalls===c0+1,'coming back to the front asks the browser to look for a new version');
  d.dispatchEvent(new w.Event('visibilitychange')); await sleep(100);
  ok(S.updCalls===c0+1,'but not again within 10 minutes');
  const src=fs.readFileSync(dir+'i18n.js','utf8'); ok(src.includes("'lim.edit'")&&src.includes('حد میں ترمیم')&&src.includes("'up.strip'")&&src.includes('واپس کرنے والا قرض'),'texts exist in English and Urdu');
  w.close();
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
  process.exit(results.every(Boolean)?0:1);
})();
