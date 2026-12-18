// App test: step 3: Reports period chips and donut, Funds chips and cards, History compact rows.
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
const S={offline:false,tokens:new Set(),n:0,posts:[],hasPlan:true,weekLeft:7000,monthLeft:35000,weekAllowance:9000,free:40000,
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
    case 'recent': return {ok:true,entries:S.recent||[]};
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
  S.recent=[{id:'e1',amount:350,category:'Groceries 🛒',date:today,time:'20:15',remarks:'Vegetables',receipt:false},{id:'e2',amount:1200,category:'Food & Dining 🍔',date:today,time:'21:00',remarks:'',receipt:true}];
  let dom=mkDom(link,idb); let V=view(dom); let {w,d,$}=V; await signIn(V);
  const txt=el=>el.textContent.replace(/\s+/g,' ').trim();

  // =============== Reports: chips ===============
  d.querySelector('[data-tab=month]').click(); await until(()=>$('monChips').children.length>0);
  const chips=()=>[...$('monChips').children];
  ok(chips().length===7&&chips().map(b=>b.textContent).join('|')==='This month|Last month|2 months ago|This year|Last year|Trends|Custom range','seven period chips, same choices as before: '+chips().map(b=>b.textContent).join('|'));
  ok($('monPeriod').hidden&&chips()[0].classList.contains('on')&&chips().filter(b=>b.classList.contains('on')).length===1,'the old list is hidden and "This month" is the chosen chip');
  chips()[1].click(); await sleep(150);
  ok($('monPeriod').value==='1'&&chips()[1].classList.contains('on')&&!chips()[0].classList.contains('on'),'tapping Last month selects it and moves the highlight');
  chips()[5].click(); await sleep(250); ok($('monPeriod').value==='5'&&chips()[5].classList.contains('on'),'Trends is a chip too');
  chips()[0].click(); await until(()=>$('monBody').querySelector('.donut'));

  // =============== Reports: donut ===============
  const dn=$('monBody').querySelector('.donut');
  ok(dn&&dn.querySelectorAll('circle').length>=1&&!$('monBody').querySelector('.stack'),'the Kakeibo split is a donut (and the old bar is gone)');
  ok(txt(dn).includes('PKR')||/\d/.test(txt(dn)),'the centre shows the total spent: '+txt(dn));
  ok(d.querySelectorAll('#monBody .donutw .legend span').length>=2&&txt($('monBody')).includes('Needs'),'the legend lists each type with its amount and share');
  const sum=[...dn.querySelectorAll('circle')].reduce((a,c)=>a+parseFloat(c.getAttribute('stroke-dasharray')),0);
  ok(Math.abs(sum-2*Math.PI*44)<0.5,'the donut segments add up to the full circle ('+sum.toFixed(1)+')');
  ok(d.querySelectorAll('#monBody .drillable').length>=1,'tap-to-view categories are still there');

  // =============== Funds: chips and cards ===============
  d.querySelector('[data-tab=funds]').click(); await until(()=>$('fsChips').children.length>0);
  const fc=()=>[...$('fsChips').children];
  ok($('fsPick').hidden&&fc().map(b=>b.textContent).join('|')==='All funds|Zakat','Funds shows chips: All funds and each fund (the other screens are in More): '+fc().map(b=>b.textContent));
  await until(()=>d.querySelector('#fsBody .fundcard'));
  ok(d.querySelectorAll('#fsBody .fundcard').length===1&&txt($('fsBody')).includes('Zakat')&&txt($('fsBody')).includes('135,000'),'the overview lists each fund as a card');
  d.querySelector('#fsBody .fundcard[data-fo=Zakat]').click(); await sleep(250);
  ok($('fsPick').value==='Zakat'&&[...$('fsChips').children].find(b=>b.textContent==='Zakat').classList.contains('on'),'tapping a card opens that fund and highlights its chip');
  fc()[0].click(); await sleep(250); ok($('fsPick').value==='__all'&&fc()[0].classList.contains('on'),'the All funds chip goes back');
  d.querySelector('[data-tab=more]').click(); d.querySelector('[data-more="f:__loans"]').click(); await until(()=>$('fsPick').value==='__loans');
  ok($('fsPick').value==='__loans'&&fc().every(b=>!b.classList.contains('on')),'on Loans (opened from More) no fund chip is highlighted');

  // =============== History: compact rows ===============
  d.querySelector('[data-tab=history]').click(); await until(()=>d.querySelectorAll('#histList .hrow').length===2);
  const rows=[...d.querySelectorAll('#histList .hrow')];
  ok(rows.length===2&&rows.every(r=>r.querySelector('.hact').hidden),'two compact rows, with the buttons tucked away');
  ok(txt(rows[0].querySelector('.hic'))==='🛒'&&txt(rows[0].querySelector('.hmid b'))==='Groceries'&&txt(rows[0].querySelector('.hamt'))==='PKR 350'&&txt(rows[0]).includes('Vegetables'),'icon from the category emoji, name without it, remarks and amount: '+txt(rows[0]));
  rows[0].querySelector('.hmain').click(); ok(!rows[0].querySelector('.hact').hidden&&rows[1].querySelector('.hact').hidden,'tapping a row opens its buttons');
  ok(rows[0].querySelector('[data-act=edit]')&&rows[0].querySelector('[data-act=del]')&&rows[0].querySelector('[data-act=rcadd]'),'Edit, Delete and Add receipt are inside');
  ok(rows[1].querySelector('[data-act=rcview]'),'an entry with a receipt offers View receipt');
  rows[0].querySelector('.hmain').click(); ok(rows[0].querySelector('.hact').hidden,'tapping again closes it');
  rows[0].querySelector('.hmain').click(); rows[0].querySelector('[data-act=edit]').click(); await sleep(200);
  ok(!$('editBar').hidden&&$('amount').value.includes('350')&&$('moreDetails').open,'Edit still works: the Add screen opens with the entry and all its fields');

  // =============== text ===============
  const src=fs.readFileSync(dir+'i18n.js','utf8'); ok(src.includes('Tap one to edit it, delete it or add a receipt.')&&src.includes('ترمیم، حذف یا رسید شامل کرنے'),'the History hint is updated in English and Urdu');
  w.close();
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
  process.exit(results.every(Boolean)?0:1);
})();
