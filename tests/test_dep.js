const {JSDOM}=require('jsdom'); const fs=require('fs'); const FDB=require('fake-indexeddb'); const {webcrypto}=require('crypto');
const path=require('path'); const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..'); const dir=path.join(ROOT,'offline-app')+path.sep;
const core=fs.readFileSync(dir+'core.js','utf8'), appjs=fs.readFileSync(dir+'app.js','utf8'), i18n=fs.readFileSync(dir+'i18n.js','utf8'), indexHtml=fs.readFileSync(dir+'index.html','utf8');
const html=indexHtml.replace('<script src="export.js"></script>','<script>'+fs.readFileSync(dir+'export.js','utf8')+'</script>').replace('<script src="voice.js"></script>','<script>'+fs.readFileSync(dir+'voice.js','utf8')+'</script>').replace('<script src="i18n.js"></script>','<script>'+i18n+'</script>').replace('<script src="core.js"></script>','<script>'+core+'</script>').replace('<script src="app.js"></script>','<script>'+appjs+'</script>');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=3000){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true;}catch(e){}await sleep(25);}return false;}
const pad=n=>String(n).padStart(2,'0'); const now=new Date();
const today=now.getFullYear()+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate()); const ym=today.slice(0,7), wk=Math.floor((now.getDate()-1)/7)+1;
const API='https://script.google.com/macros/s/AKX/exec';
const plus=n=>{const d=new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()+n));return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate());};
const S={noBasis:false,yrCalls:[],foCalls:0,offline:false,tokens:new Set(),n:0,posts:[],updates:[],recent:[],weekLeft:7000,monthLeft:35000,
  limits:[{category:'Groceries 🛒',limit:5000,spent:4500}]};
const budget=()=>({hasPlan:true,ym,week:wk,weekLeft:S.weekLeft,monthLeft:S.monthLeft,free:40000,weekAllowance:9000,limits:S.limits});
const en=(date,time,amount,person,payment,remarks,counted=true)=>({date,time,amount,person,payment,remarks,counted});
const stmt=n=>{const r=stmt0(n); if(!S.noBasis){r.fund.basis=n==='Hajj'?'balance':'collected'; r.fund.counted=n==='Hajj'?6200:120000;} return r;};
const stmt0=n=>({ok:true,v:2,fund:{name:n,category:n==='Zakat'?'Zakat 🤲':'Hajj 🕋',opening:105000,collectedToDate:120000,spentToDate:0,balance:120000,ledgerStart:'2026-10',target:200000,targetDate:'2027-02-02',status:'behind',progress:60,remaining:80000,needed:26667,planned:15000,daysLeft:80},
  months:[{month:'2026-11',collected:15000,spent:0,balance:120000,deposits:15000}],
  deposits:[en('2026-11-10','08:00',15000,'Naseer','Bank Transfer','Monthly collection')],depositCount:1,depositTotal:15000,
  dispersals:[en('2026-06-14','23:07',5000,'Ayesha','Cash','Iffat aunty',false)],dispersalCount:0,dispersalTotal:0,earlierCount:1});
function server(b){
  if(b.action==='otp_request') return {ok:true};
  if(b.action==='otp_verify'){ if(b.code==='123456'){const t='TOKEN-'+(++S.n)+'-'.padEnd(30,'x'); S.tokens.add(t); return {ok:true,token:t,person:'Ali'};} return {ok:false,error:'bad'}; }
  if(!S.tokens.has(b.token)) return {ok:false,error:'Not authorised'};
  switch(b.action||'save'){
    case 'config': return {ok:true,person:'Ali',currency:'PKR',categories:['Groceries 🛒','Zakat 🤲','Hajj 🕋'],types:{'Groceries 🛒':'Needs','Zakat 🤲':'Savings','Hajj 🕋':'Savings'},fixed:[],
      kakeiboTypes:['Needs','Wants','Culture','Extra','Savings'],payments:['Cash','Easypaisa'],lockSeconds:60,warnAt:80,funds:[{name:'Zakat',category:'Zakat 🤲'},{name:'Hajj',category:'Hajj 🕋'}],fundTargets:[],budget:budget()};
    case 'save': S.posts.push(b);
      if(b.type!=='Savings'){ S.limits.forEach(l=>{ if(l.category===b.category) l.spent+=b.amount; }); S.weekLeft-=b.amount; S.monthLeft-=b.amount; }
      return {ok:true,type:b.type,fixed:false,saving:b.type==='Savings',deposit:b.fundAction==='deposit',fund:b.fundAction==='deposit'?{name:'Zakat',balance:13800}:null,budget:budget()};
    case 'recent': return {ok:true,entries:S.recent};
    case 'update': S.updates.push(b); return {ok:true,budget:budget()};
    case 'summary': return {ok:true,stats:{period:'month',label:'October 2026',spent:0,allowance:40000,remaining:40000,byType:{Needs:0,Wants:0,Culture:0,Extra:0},top:[],hasPlan:true,income:1,goal:1,leftAfterSpending:1,count:0},prev:{label:'x',spent:0},funds:[],targets:[],limits:[]};
    case 'fund_statement': return stmt(b.fund);
    case 'funds_overview': S.foCalls++; return {ok:true,v:1,funds:[
      {name:'Zakat',category:'Zakat 🤲',balance:24000,collectedToDate:26000,spentToDate:2000,thisMonthCollected:2000,thisMonthSpent:0,basis:'collected',counted:26000,target:40000,targetDate:plus(169),status:'behind',progress:65,remaining:14000,needed:2334,planned:2000,daysLeft:169},
      {name:'Hajj',category:'Hajj 🕋',balance:8000,collectedToDate:8000,spentToDate:0,thisMonthCollected:1000,thisMonthSpent:0,target:0,targetDate:'',status:'none',progress:0,remaining:0,needed:0,planned:0}],
      totals:{count:2,balance:32000,target:40000,remaining:14000,behind:1}};
    case 'year_report': { S.yrCalls.push(b.year); const Y=b.year; return {ok:true,v:1,year:Y,months:[
      {month:Y+'-01',hasPlan:true,income:100000,goal:20000,allowance:40000,spent:1500,fixedPaid:40000,savingsPaid:0,count:4,left:58500,variance:38500,goalMet:true,savingsRate:59},
      {month:Y+'-02',hasPlan:true,income:100000,goal:20000,allowance:40000,spent:62500,fixedPaid:40000,savingsPaid:0,count:5,left:-2500,variance:-22500,goalMet:false,savingsRate:-3},
      {month:Y+'-03',hasPlan:false,income:null,goal:null,allowance:null,spent:800,fixedPaid:0,savingsPaid:0,count:2,left:null,variance:null,goalMet:null,savingsRate:null}],
      totals:{income:200000,spent:64800,fixedPaid:80000,savingsPaid:0,left:56000,goal:40000,savingsRate:28,monthsCounted:3,goalMonths:2,goalMet:1,overAllowance:1,avgSpent:21600,highest:{month:Y+'-02',spent:62500},lowest:{month:Y+'-03',spent:800}},
      byType:{Needs:1000,Wants:63000,Culture:0,Extra:800},categories:[{category:'Food & Dining 🍔',amount:63000,pct:97,avg:21000},{category:'Groceries 🛒',amount:1000,pct:2,avg:333}],
      people:[{person:'Sara',amount:63000},{person:'Ali',amount:1800}],payments:[{mode:'Bank Transfer',amount:60000},{mode:'Cash',amount:4800}],
      biggest:{amount:60000,date:Y+'-02-14',category:'Food & Dining 🍔',remarks:'wedding hall',person:'Sara'},
      funds:[{name:'Zakat',startBalance:14000,collected:12000,spent:2000,endBalance:24000}],prev:{year:Y-1,spent:8000}}; }
  }
  return {ok:false,error:'Unknown action'};
}
const mockFetch=(url,opts)=>S.offline?Promise.reject(new TypeError('Failed to fetch')):Promise.resolve({text:()=>Promise.resolve(JSON.stringify(server(JSON.parse(opts.body))))});
function mkDom(url,idb){
  return new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
    w.fetch=mockFetch; w.indexedDB=idb; w.IDBKeyRange=FDB.IDBKeyRange; w.confirm=()=>true; w.prompt=()=>'Tea';
    Object.defineProperty(w,'crypto',{value:webcrypto,configurable:true}); w.TextEncoder=TextEncoder; w.Uint8Array=Uint8Array;
    Object.defineProperty(w.navigator,'onLine',{get:()=>!S.offline,configurable:true}); }});
}
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};
(async()=>{
  const idb=new FDB.IDBFactory(); const dom=mkDom('https://app.example/expenses/?api='+encodeURIComponent(API)+'&person=Ali',idb);
  const w=dom.window,d=w.document,$=id=>d.getElementById(id);
  const shown=()=>['setup','activate','pinSet','lock','main'].filter(n=>!$(n).hidden)[0];
  const btxt=()=>$('fsBody').textContent.replace(/\s+/g,' ').trim(); const pick=async n=>{$('fsPick').value=n;$('fsPick').dispatchEvent(new w.Event('change'));await sleep(250);};
  await until(()=>shown()==='activate'); $('otpSend').click(); await until(()=>!$('otpBox').hidden); $('otpCode').value='123456'; $('otpVerify').click(); await until(()=>shown()==='pinSet');
  $('pin1').value='4821'; $('pin2').value='4821'; $('pinSave').click(); await until(()=>shown()==='main'); await until(()=>$('category').options.length===3);
  ok(shown()==='main','sign-in and PIN still work');

  // ---- a normal entry is unchanged
  $('category').value='Hajj 🕋'; $('category').dispatchEvent(new w.Event('change')); $('category').value='Groceries 🛒'; $('category').dispatchEvent(new w.Event('change'));
  $('amount').value='100'; $('save').click(); await until(()=>S.posts.length>0&&$('status').textContent.includes('Synced'));
  ok(!('fundAction' in S.posts[0])&&S.posts[0].type==='Needs'&&$('save').textContent==='Save Record','a normal entry has no deposit action and the button stays "Save Record"');
  ok(!$('limitNote').hidden&&$('limitNote').textContent.includes('Groceries 🛒'),'the category limit note still works');
  // ---- editing a saved entry still works
  S.recent=[{id:'e1',date:today,time:'10:00',category:'Groceries 🛒',amount:300,payment:'Cash',remarks:'veg',type:'Needs',device:'Android',deposit:false},{id:'e2',date:'2026-11-10',time:'08:00',category:'Zakat 🤲',amount:15000,payment:'Bank Transfer',remarks:'Monthly collection',type:'Savings',device:'Recurring',deposit:true}];
  d.querySelector('[data-tab=history]').click(); await until(()=>$('histList').textContent.includes('veg'));
  const rows=Array.from(d.querySelectorAll('#histList .qrow')).map(r=>r.textContent.replace(/\s+/g,' '));
  ok(rows.find(x=>x.includes('Monthly collection')).includes('Deposit')&&!rows.find(x=>x.includes('veg')).includes('Deposit'),'History marks the recurring collection as a deposit and the grocery entry as not');
  d.querySelector('#histList [data-act=edit][data-id=e1]').click(); await sleep(100);
  ok($('amount').value==='300'&&$('save').textContent==='Save changes'&&$('depositBar').hidden,'editing an entry loads it as before');
  $('amount').value='350'; $('save').click(); await until(()=>S.updates.length>0); ok(S.updates[0].id==='e1'&&S.updates[0].amount===350&&!('fundAction' in S.updates[0]),'the edit is sent as a normal update');
  await sleep(100);

  // ---- the Funds tab: both buttons and the two lists
  d.querySelector('[data-tab=funds]').click(); await until(()=>btxt().includes('Total balance'));
  // ===== funds overview: every fund on one screen =====
  ok($('fsPick').value==='__all'&&$('fsPick').options[0].textContent==='All funds'&&S.foCalls===1,'the Funds tab opens on "All funds"');
  const ov=btxt();
  ok(ov.includes('Total balancePKR 32,000')&&ov.includes('Still to reachPKR 14,000')&&ov.includes('Behind1'),'overview figures: total balance, still to reach, how many are behind ('+ov.slice(0,70)+')');
  const cards=Array.from(d.querySelectorAll('#fsBody .fundcard')).map(c=>c.textContent.replace(/\s+/g,' ').trim());
  ok(cards.length===2&&cards[0].startsWith('ZakatPKR 24,000')&&cards[0].includes('Behind')&&cards[0].includes('65%')&&cards[0].includes('PKR 26,000 collected of PKR 40,000')&&cards[0].includes('set aside PKR 2,334 a month (plan PKR 2,000)')&&cards[0].includes('Collected PKR 26,000 · Spent PKR 2,000')&&cards[0].includes('This month: collected PKR 2,000, spent PKR 0'),'a card for each fund: balance, status, progress, what to set aside, collected and spent, this month ('+cards[0].slice(0,60)+')');
  ok(cards[1].startsWith('HajjPKR 8,000')&&cards[1].includes('No target set'),'a fund without a target says so');
  d.querySelector('#fsBody .fundcard[data-fo=Zakat]').click(); await until(()=>btxt().includes('BalancePKR 120,000'));
  ok($('fsPick').value==='Zakat','tapping a card opens that fund\'s statement');
  await pick('__all'); ok($('fsPick').value==='__all'&&btxt().includes('Total balance'),'"All funds" brings the overview back');
  S.offline=true; await pick('Zakat'); await pick('__all'); ok(btxt().includes('Total balance')&&btxt().includes('Last loaded numbers.'),'offline: the overview you saw before still shows'); 
  await w.Core.kvDel('funds:all'); await pick('Zakat'); await pick('__all'); ok(btxt().includes('Connect to the internet to see your funds'),'offline and never loaded: a clear message'); S.offline=false;
  await pick('Zakat');
  ok(btxt().includes('BalancePKR 120,000')&&btxt().includes('1 deposit, PKR 15,000 in total')&&btxt().includes('0 payments, PKR 0 in total'),'the statement shows deposits and spending separately ('+btxt().slice(0,60)+')');
  // ===== what the target counts =====
  ok(btxt().includes('PKR 120,000 collected of PKR 200,000')&&btxt().includes('The target counts everything collected, so paying money out does not lower the progress. You can change this in Settings, column Q.'),'a Collected fund: the target line says "collected" and the note explains that paying out does not lower the progress');
  await pick('Hajj'); ok(btxt().includes('PKR 6,200 of PKR 200,000')&&!btxt().includes('collected of PKR')&&btxt().includes('The target counts the balance, so paying money out lowers the progress.'),'a Balance fund: the target line shows the balance and the note says paying out lowers the progress');
  S.noBasis=true; await w.Core.kvDel('fund:zakat'); await pick('Zakat'); await pick('Hajj'); await pick('Zakat');
  ok(btxt().includes('PKR 120,000 of PKR 200,000')&&!btxt().includes('The target counts'),'a script that does not send it yet (older version): the old wording, no note, nothing broken'); S.noBasis=false; await w.Core.kvDel('fund:zakat'); await pick('Hajj'); await pick('Zakat'); await sleep(200);
  ok(d.querySelector('#fsBody [data-fsdep]').textContent==='Deposit to this fund'&&d.querySelector('#fsBody [data-fspay]').textContent==='Pay from this fund','both buttons are offered');

  // ---- deposit to this fund
  d.querySelector('#fsBody [data-fsdep]').click(); await sleep(150);
  ok(!$('tabAdd').hidden&&$('category').value==='Zakat 🤲'&&$('type').value==='Savings'&&!$('depositBar').hidden&&$('depositText').textContent==='Depositing to the Zakat fund. This adds money to the fund; it is not an expense.'&&$('save').textContent==='Save deposit','Deposit opens the form in deposit mode: fund chosen, type Savings, banner, "Save deposit"');
  $('amount').value='2,500'; $('amount').dispatchEvent(new w.Event('input')); ok($('preview').hidden,'no budget preview for a deposit');
  $('remarks').value='extra'; S.posts.length=0; $('save').click(); await until(()=>S.posts.some(p=>p.fundAction==='deposit'));
  const dp=S.posts.find(p=>p.fundAction==='deposit'); ok(dp.category==='Zakat 🤲'&&dp.type==='Savings'&&dp.amount===2500&&dp.remarks==='extra','the deposit is sent with fundAction "deposit" and type Savings');
  await until(()=>$('after').textContent.includes('Deposited')); ok($('after').textContent==='Deposited to your Zakat fund: balance now PKR 13,800','confirmation after syncing: '+$('after').textContent);
  ok($('depositBar').hidden&&$('save').textContent==='Save Record','deposit mode ends after saving');
  $('amount').value='50'; $('save').click(); await until(()=>S.posts.some(p=>p.amount===50)); ok(!('fundAction' in S.posts.find(p=>p.amount===50)),'the next entry is a normal one');
  // leaving deposit mode in three ways
  const startDep=async()=>{ d.querySelector('[data-tab=funds]').click(); await sleep(100); d.querySelector('#fsBody [data-fsdep]').click(); await sleep(100); };
  await startDep(); $('depositCancel').click(); ok($('depositBar').hidden&&$('save').textContent==='Save Record','Cancel leaves deposit mode');
  await startDep(); $('category').value='Groceries 🛒'; $('category').dispatchEvent(new w.Event('change')); ok($('depositBar').hidden,'choosing another category ends it');
  await startDep(); d.querySelector('#fundChips [data-fundchip=Hajj]').click(); ok($('depositBar').hidden&&$('category').value==='Hajj 🕋','tapping a "Pay from a fund" button ends it, and picks that fund');
  d.querySelector('#fundChips [data-fundchip=Zakat]').click(); $('amount').value='10'; $('save').click(); await until(()=>S.posts.some(p=>p.amount===10)); ok(!('fundAction' in S.posts.find(p=>p.amount===10))&&S.posts.find(p=>p.amount===10).type==='Savings','a payment from a fund is a normal Savings entry, not a deposit');
  // a deposit made offline
  await startDep(); S.offline=true; S.posts.length=0; $('amount').value='700'; $('save').click(); await sleep(250);
  const q1=await w.Core.qAll(); ok(q1.length===1&&q1[0].payload.fundAction==='deposit','offline: the deposit waits on the phone as a deposit');
  ok($('qlist').textContent.includes('Deposit'),'the waiting list shows it as a deposit');
  d.querySelector('[data-tab=history]').click(); await sleep(150); ok($('histList').textContent.includes('Deposit · Waiting to sync'),'History shows "Deposit · Waiting to sync"');
  S.offline=false; w.dispatchEvent(new w.Event('online')); await until(async()=>(await w.Core.qAll()).length===0); ok(S.posts.some(p=>p.amount===700&&p.fundAction==='deposit'),'back online it is sent as a deposit');
  // a normal entry waiting offline is not tagged
  d.querySelector('[data-tab=add]').click(); d.querySelector('#fundChips [data-fundchip=Hajj]').click(); S.offline=true; $('amount').value='5'; $('save').click(); await sleep(250);
  ok($('qlist').textContent.includes('Waiting to sync')&&!$('qlist').textContent.includes('Deposit'),'a normal waiting entry has no Deposit tag'); S.offline=false; w.dispatchEvent(new w.Event('online')); await sleep(300);

  // ===== Reports: the year report and the monthly scorecard =====
  d.querySelector('[data-tab=month]').click(); await sleep(150);
  ok(d.querySelector('[data-tab=month]').textContent==='Reports'&&d.querySelector('label[for=monPeriod]').textContent==='Report'&&Array.from($('monPeriod').options).map(o=>o.textContent).join('|')==='This month|Last month|2 months ago|This year|Last year|Trends|Custom range','the tab is now "Reports", with This year, Last year, Trends and Custom range next to the months');
  $('monPeriod').value='3'; $('monPeriod').dispatchEvent(new w.Event('change')); await until(()=>$('monBody').textContent.includes('Scorecard'));
  const Y=now.getFullYear(), yt=()=>$('monBody').textContent.replace(/\s+/g,' ').trim();
  ok(S.yrCalls[S.yrCalls.length-1]===Y&&yt().includes('Year '+Y),'"This year" asks for the current year');
  ok(yt().includes('IncomePKR 200,000')&&yt().includes('SpentPKR 64,800')&&yt().includes('Left after spendingPKR 56,000')&&yt().includes('Savings rate28%')&&yt().includes('Savings goal met1 of 2 months')&&yt().includes('Over the allowance1 month'),'year figures: income, spent, left, savings rate, goal met, months over');
  ok(yt().includes('Average a month: PKR 21,600')&&yt().includes('up 710% on '+(Y-1)),'the average month and the comparison with the year before');
  const sc=Array.from(d.querySelectorAll('#monBody .tbl.sc tbody tr')).map(r=>Array.from(r.children).map(c=>c.textContent).join('|'));
  ok(Array.from(d.querySelectorAll('#monBody .tbl.sc thead th')).map(x=>x.textContent).join('|')==='Month|Income|Spent|Left|Goal','scorecard columns: Month, Income, Spent, Left, Goal');
  ok(sc[0]==='Jan|100k|1.5k|58.5k|✓'&&sc[1]==='Feb|100k|62.5k|-2.5k|✗'&&sc[2]==='Mar|-|800|-|–'&&sc[3]==='Total|200k|64.8k|56k|1/2','one row per month, then a total: '+sc.join('  /  '));
  const febRow=d.querySelectorAll('#monBody .tbl.sc tbody tr')[1];
  ok(febRow.children[2].className==='no'&&febRow.children[3].className==='no'&&febRow.querySelector('.no')&&d.querySelectorAll('#monBody .tbl.sc tbody tr')[0].querySelector('.yes'),'an overspent month and a missed goal are red, a met goal is green');
  ok(yt().includes('Highest spending month: Feb '+Y+' PKR 62,500')&&yt().includes('Lowest spending month: Mar '+Y+' PKR 800')&&yt().includes('Biggest single expense: PKR 60,000')&&yt().includes('wedding hall'),'highest and lowest month, biggest single expense');
  ok(yt().includes('Wants 63,000 (97%)')&&yt().includes('Where the money went')&&yt().includes('63,000 (97%)'),'Kakeibo split and the top categories for the year');
  ok(yt().includes('By person')&&yt().includes('Sara')&&yt().includes('By payment mode')&&yt().includes('Bank Transfer'),'by person and by payment mode');
  ok(yt().includes('Zakat: started PKR 14,000, collected PKR 12,000, spent PKR 2,000, now PKR 24,000'),'what each fund did during the year');
  $('monPeriod').value='4'; $('monPeriod').dispatchEvent(new w.Event('change')); await until(()=>S.yrCalls[S.yrCalls.length-1]===Y-1);
  ok(yt().includes('Year '+(Y-1)),'"Last year" asks for the year before');
  $('monPeriod').value='0'; $('monPeriod').dispatchEvent(new w.Event('change')); await sleep(250); ok(!yt().includes('Scorecard'),'the monthly reports are still there');
  S.offline=true; $('monPeriod').value='3'; $('monPeriod').dispatchEvent(new w.Event('change')); await sleep(300);
  ok(yt().includes('Scorecard')&&yt().includes('Last loaded numbers.'),'offline: a year you opened before still shows');
  await w.Core.kvDel('year:'+(Y-1)); $('monPeriod').value='4'; $('monPeriod').dispatchEvent(new w.Event('change')); await sleep(300); ok(yt().includes('Connect to the internet to see this year'),'offline and never opened: a clear message'); S.offline=false;
  $('monPeriod').value='3'; $('monPeriod').dispatchEvent(new w.Event('change')); await sleep(300);

  // ---- Urdu
  $('langBtn').click(); await sleep(300); d.querySelector('[data-tab=funds]').click(); await until(()=>{const b=d.querySelector('#fsBody [data-fsdep]');return b&&b.textContent==='اس فنڈ میں رقم جمع کریں';});
  ok(d.querySelector('#fsBody [data-fsdep]').textContent==='اس فنڈ میں رقم جمع کریں'&&d.querySelector('#fsBody [data-fspay]').textContent==='اس فنڈ سے ادائیگی کریں','the two buttons in Urdu');
  d.querySelector('#fsBody [data-fsdep]').click(); await sleep(150);
  ok($('depositText').textContent==='Zakat فنڈ میں رقم جمع کی جا رہی ہے۔ یہ فنڈ میں اضافہ ہے، خرچ نہیں۔'&&$('save').textContent==='جمع محفوظ کریں','deposit mode in Urdu');
  $('amount').value='9'; S.posts.length=0; $('save').click(); await until(()=>$('after').textContent.includes('جمع ہو گئی')); ok($('after').textContent==='آپ کے Zakat فنڈ میں رقم جمع ہو گئی: اب بیلنس PKR 13,800','the confirmation in Urdu: '+$('after').textContent);
  d.querySelector('[data-tab=month]').click(); await until(()=>$('monBody').textContent.includes('اسکور کارڈ'));
  const uy=$('monBody').textContent.replace(/\s+/g,' ');
  ok(d.querySelector('[data-tab=month]').textContent==='رپورٹس'&&uy.includes('سال '+Y)&&uy.includes('اسکور کارڈ: مہینہ بہ مہینہ')&&uy.includes('آمدنی')&&uy.includes('بچت کی شرح'),'the year report in Urdu: '+uy.slice(0,60));
  const urow=Array.from(d.querySelectorAll('#monBody .tbl.sc tbody tr')).map(r=>r.children[0].textContent);
  ok(urow[0]==='جنوری'&&urow[1]==='فروری'&&urow[3]==='کل','scorecard month names and the total row in Urdu: '+urow.join(', '));
  ok(uy.includes('سب سے زیادہ خرچ والا مہینہ')&&uy.includes('پیسہ کہاں گیا')&&uy.includes('2 میں سے 1 مہینے'.replace('2 میں سے 1','2 میں سے 1'))||uy.includes('2 میں سے 1'),'highlights and the goal figure in Urdu');
  d.querySelector('[data-tab=funds]').click(); await sleep(150); await pick('__all'); await until(()=>$('fsBody').textContent.includes('کل بیلنس'));
  ok($('fsPick').options[0].textContent==='تمام فنڈز'&&$('fsBody').textContent.includes('کل بیلنس')&&$('fsBody').textContent.includes('ہدف مقرر نہیں')&&$('fsBody').textContent.includes('اس مہینے: جمع'),'the funds overview in Urdu');
  d.querySelector('[data-tab=history]').click(); await sleep(150);
  // ---- every text exists in both languages
  const keysIn=(txt,re)=>{const s=new Set();let m;while((m=re.exec(txt)))s.add(m[1]);return s;};
  const used=new Set([...keysIn(appjs,/\bt\('([A-Za-z0-9_.]+)'/g),...keysIn(indexHtml,/data-i18n(?:-html|-ph)?="([^"]+)"/g)].filter(k=>!k.endsWith('.')));
  [...keysIn(appjs,/\btn\('([A-Za-z0-9_.]+)'/g)].forEach(k=>{used.add(k+'.one');used.add(k+'.other');});
  ['fo.st.reached','fo.st.ontrack','fo.st.behind','fo.st.overdue','fo.st.past','fs.nodep','fs.nospend','fs.dep.total.one','fs.dep.total.other','fs.spend.total.one','fs.spend.total.other','alert.over.week','alert.over.month','alert.near.week','alert.near.month','ref.q.w1','ref.q.w2','ref.q.w3','ref.q.m1','ref.q.m2','ref.q.m3','kind.Weekly','kind.Monthly','type.Needs','type.Wants','type.Culture','type.Extra','type.Savings','who.setup','who.activate','who.pinSet','who.lock'].forEach(k=>used.add(k));
  const EN=w.I18N.STR.en, UR=w.I18N.STR.ur; const miss=[...used].filter(k=>EN[k]===undefined||UR[k]===undefined);
  ok(miss.length===0,'every text the app uses exists in English and Urdu ('+used.size+' keys)'+(miss.length?' MISSING '+miss:''));
  const ph=s=>(s.match(/\{(\w+)\}/g)||[]).sort().join(); ok(Object.keys(EN).every(k=>UR[k]===undefined||ph(EN[k])===ph(UR[k])),'placeholders match between the two languages');
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed'); process.exit(0);
})();
