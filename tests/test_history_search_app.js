// App test: History search (words, >amount, <amount), longer list fetched once, offline use.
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
const S={recentCalls:[],offline:false,tokens:new Set(),n:0,posts:[],hasPlan:true,weekLeft:7000,monthLeft:35000,weekAllowance:9000,free:40000,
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
  const mk=(i,c,a,r,d)=>({id:'e'+i,amount:a,category:c,date:d,time:'10:00',remarks:r,payment:'Cash',receipt:false});
  S.recent=[mk(1,'Groceries 🛒',350,'Vegetables','2026-12-18'),mk(2,'Food & Dining 🍔',1200,'Biryani with family','2026-12-17'),mk(3,'Food & Dining 🍔',90,'Tea','2026-11-30')];
  for(let i=4;i<=60;i++) S.recent.push(mk(i,'Groceries 🛒',100+i,'Item '+i,'2026-10-'+pad(1+i%28)));
  let dom=mkDom(link,idb); let V=view(dom); let {w,d,$}=V; await signIn(V);
  const txt=el=>el.textContent.replace(/\s+/g,' ').trim(); const rows=()=>d.querySelectorAll('#histList .hrow');
  const type=async v=>{$('histQ').value=v;$('histQ').dispatchEvent(new w.Event('input',{bubbles:true}));await sleep(250);};
  d.querySelector('[data-tab=history]').click(); await until(()=>rows().length>0);
  ok(rows().length===40&&S.recentCalls.every(x=>x===undefined)&&$('histCount').hidden,'without a search: 40 rows, the normal short list is fetched, no count line');
  await type('biryani'); await until(()=>S.recentCalls.includes(300));
  ok(S.recentCalls.includes(300),'the first search asks the sheet for up to 300 entries (once)');
  ok(rows().length===1&&txt(rows()[0]).includes('Biryani')&&txt($('histCount'))==='1 found','a word in the remarks finds it: '+txt($('histCount')));
  const n=S.recentCalls.length; await type('birya'); await type('tea'); ok(S.recentCalls.length===n,'more typing does not fetch again');
  await type('food'); ok(rows().length===2,'a word in the category matches ('+rows().length+')');
  await type('2026-11'); ok(rows().length===1&&txt(rows()[0]).includes('Tea'),'a date part matches');
  await type('food >500'); ok(rows().length===1&&txt(rows()[0]).includes('Biryani'),'words combine, and >500 compares the amount');
  await type('food <500'); ok(rows().length===1&&txt(rows()[0]).includes('Tea'),'<500 works too');
  await type('item'); ok(rows().length===57&&txt($('histCount'))==='57 found','a long search shows more than 40 rows: '+txt($('histCount')));
  await type('zzz'); ok(rows().length===0&&txt($('histList')).includes('No entries match'),'no match shows a clear message');
  await type(''); ok(rows().length===40&&$('histCount').hidden,'clearing the box goes back to the short list');
  const src=fs.readFileSync(dir+'i18n.js','utf8'); ok(/'hist\.search'/.test(src)&&src.includes('تلاش کریں')&&src.includes("'hist.nomatch'"),'search texts exist in English and Urdu');
  w.close();
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
  process.exit(results.every(Boolean)?0:1);
})();
