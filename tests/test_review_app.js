// App test: month-end review (income line under the monthly numbers, reminder on Add near month end) and the corrected left-over figure.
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
const S={refl:[],fixed:0,reflPosts:[],upd:0,updCalls:0,up:[],limCalls:[],incCalls:[],offline:false,tokens:new Set(),n:0,posts:[],hasPlan:true,weekLeft:7000,monthLeft:35000,weekAllowance:9000,free:40000,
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
    case 'summary': { const stats={period:b.period,label:b.detail?S.summaryLabel:(b.period==='week'?'Week 4 (Oct 22-28)':'October 2026'),spent:5250,allowance:40000,remaining:34750,byType:{Needs:3000,Wants:1750,Culture:500,Extra:0},top:[{category:'Groceries 🛒',amount:3000}],hasPlan:true,income:100000,goal:20000,leftAfterSpending:54750,fixedPaid:S.fixed,savingsPaid:0,count:12,from:(b.date||today).slice(0,7)+'-01'};
      if(b.detail){ stats.byCategory=[{category:'Groceries 🛒',amount:3000}]; stats.daily=[{d:1,spent:100},{d:2,spent:0}]; stats.weeks=[{label:'1-7',spent:1000,allowance:9032}]; }
      return {ok:true,stats,prev:{label:'September 2026',spent:4000},funds:[],targets:[],limits:b.detail?S.limits:undefined}; }
    case 'reflect': S.reflPosts.push(b); S.refl.unshift({date:b.date,kind:b.kind,label:['January','February','March','April','May','June','July','August','September','October','November','December'][+b.date.slice(5,7)-1]+' '+b.date.slice(0,4),q1:b.q1,q2:'',q3:'',numbers:''}); return {ok:true};
    case 'reflections_list': return {ok:true,v:1,items:S.refl};
  }
  return {ok:false,error:'Unknown action'};
}
const mockFetch=(url,opts)=>S.offline?Promise.reject(new TypeError('Failed to fetch')):Promise.resolve({text:()=>Promise.resolve(JSON.stringify(server(JSON.parse(opts.body))))});
function mkDom(url,idb,o={}){
  return new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
    if(o.now){const RD=w.Date; w.Date=class extends RD{constructor(...a){ if(a.length) super(...a); else super(o.now); } static now(){return o.now;}};}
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
  const link='https://app.example/expenses/?api='+encodeURIComponent(API)+'&person=Ali';
  const txt=el=>el.textContent.replace(/\s+/g,' ').trim();
  const boot=async o=>{const dom=mkDom(link,new FDB.IDBFactory(),o); const V=view(dom); await signIn(V); V.w.confirm=()=>true; return V;};

  // =============== left over now counts fixed bills ===============
  S.inc=[{id:'a1',date:today.slice(0,7)+'-01',source:'Salary',amount:100000,remarks:''}]; S.fixed=40000;
  let V=await boot({}); let {w,d,$}=V;
  d.querySelector('[data-tab=month]').click(); await until(()=>$('incBox')&&txt($('incBox')).includes('Salary'));
  let box=txt($('incBox'));
  ok(box.includes('Spent (with fixed bills)')&&box.includes('PKR 45,250')&&box.includes('PKR 54,750')&&box.includes('You kept 55%'),'income box: spent includes the 40,000 fixed bills (45,250), left over 54,750, kept 55%: '+box.slice(0,150));
  w.close();

  // =============== month-end prompt: last 3 days of the month, no review yet ===============
  S.fixed=0; S.refl=[];
  V=await boot({now:new Date(2026,11,30,12).getTime()}); ({w,d,$}=V);
  await until(()=>!$('revBox').hidden);
  ok(txt($('revBox'))==='Month-end review: how was December 2026? Tap to take two minutes.','on 30 December the Add screen offers the December review: '+txt($('revBox')));
  $('revBox').click(); await until(()=>!$('tabReflect').hidden);
  ok($('refPeriod').value==='month0'&&!$('tabReflect').hidden,'tapping it opens Reflect on "This month"');
  // reflect: income line
  await until(()=>!$('refInc').hidden);
  const ri=txt($('refInc'));
  ok(ri.includes('Income recorded: PKR 100,000')&&ri.includes('You kept PKR 94,750 (95%)'),'under the numbers: income, spending and what you kept: '+ri);
  ok(ri.includes('meets your savings goal of PKR 20,000'),'compared with the savings goal');
  S.inc=[{id:'a1',date:'2026-12-01',source:'Salary',amount:20000,remarks:''}]; S.fixed=10000; await w.Core.kvDel('income:2026-12');
  $('refPeriod').value='week0'; $('refPeriod').dispatchEvent(new w.Event('change')); await sleep(200); ok($('refInc').hidden,'a weekly review has no income line');
  $('refPeriod').value='month0'; $('refPeriod').dispatchEvent(new w.Event('change')); await until(()=>!$('refInc').hidden&&txt($('refInc')).includes('PKR 20,000'));
  ok(txt($('refInc')).includes('short of your savings goal')&&txt($('refInc')).includes('PKR 15,250 short'),'below the goal it says by how much: '+txt($('refInc')));
  // saving the review hides the prompt
  $('q1').value='Kept to the plan'; $('refSave').click(); await until(()=>S.reflPosts.length===1); await sleep(400);
  d.querySelector('[data-tab=add]').click(); await sleep(300);
  ok($('revBox').hidden&&S.reflPosts[0].kind==='Monthly','after saving the December review the prompt is gone');
  w.close();

  // =============== already reviewed (on the sheet) ===============
  S.refl=[{date:'2026-12-30',kind:'Monthly',label:'December 2026',q1:'x',q2:'',q3:'',numbers:''}];
  V=await boot({now:new Date(2026,11,30,12).getTime()}); ({w,d,$}=V); await sleep(600);
  ok($('revBox').hidden,'if the December review is already saved, there is no prompt'); w.close();

  // =============== first days of the next month: review the month just ended ===============
  S.refl=[];
  V=await boot({now:new Date(2027,0,3,12).getTime()}); ({w,d,$}=V);
  await until(()=>!$('revBox').hidden);
  ok(txt($('revBox')).includes('how was December 2026?')&&$('revBox').getAttribute('data-sel')==='month1','on 3 January it asks about December and opens "Last month"');
  w.close();

  // =============== mid-month: nothing ===============
  V=await boot({now:new Date(2026,11,15,12).getTime()}); ({w,d,$}=V); await sleep(600);
  ok($('revBox').hidden,'mid-month there is no prompt'); w.close();
  V=await boot({now:new Date(2026,11,28,12).getTime()}); ({w,d,$}=V); await sleep(600);
  ok($('revBox').hidden,'28 December is not yet in the last 3 days (29 to 31)'); w.close();
  V=await boot({now:new Date(2026,1,26,12).getTime()}); ({w,d,$}=V); await until(()=>!$('revBox').hidden);
  ok(txt($('revBox')).includes('February 2026'),'February (28 days): the prompt starts on the 26th'); w.close();
  const src=fs.readFileSync(dir+'i18n.js','utf8'); ok(src.includes("'rev.prompt'")&&src.includes('ماہ کے آخر کا جائزہ')&&src.includes("'inc.spent'"),'texts exist in English and Urdu');
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
  process.exit(results.every(Boolean)?0:1);
})();
