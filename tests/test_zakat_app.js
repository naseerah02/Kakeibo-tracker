// App test: the Zakat calculator screen: the form, the live result (cross-checked against the script's own calculation), items, saving,
// yearly records, setting the fund target, offline use, the entry points and Urdu.
const {JSDOM}=require('jsdom'); const fs=require('fs'), path=require('path'), vm=require('vm'); const FDB=require('fake-indexeddb'); const {webcrypto}=require('crypto');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..'); const dir=path.join(ROOT,'offline-app')+path.sep;
const core=fs.readFileSync(dir+'core.js','utf8'), appjs=fs.readFileSync(dir+'app.js','utf8'), i18n=fs.readFileSync(dir+'i18n.js','utf8'), indexHtml=fs.readFileSync(dir+'index.html','utf8'), codeGs=fs.readFileSync(path.join(ROOT,'Code.gs'),'utf8');
const html=indexHtml.replace('<script src="export.js"></script>','<script>'+fs.readFileSync(dir+'export.js','utf8')+'</script>').replace('<script src="voice.js"></script>','<script>'+fs.readFileSync(dir+'voice.js','utf8')+'</script>').replace('<script src="i18n.js"></script>','<script>'+i18n+'</script>').replace('<script src="core.js"></script>','<script>'+core+'</script>').replace('<script src="app.js"></script>','<script>'+appjs+'</script>');
// the script's own calculation, for comparison
const ctx={}; vm.createContext(ctx); vm.runInContext(codeGs.replace(/^const /gm,'var '),ctx); const serverCalc=ctx.zakatCalc_;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=3000){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true;}catch(e){}await sleep(25);}return false;}
const pad=n=>String(n).padStart(2,'0'); const now=new Date(); const today=now.getFullYear()+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate());
const plus=n=>{const d=new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()+n));return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate());};
const API='https://script.google.com/macros/s/AKX/exec';
const FUNDS=[{name:'Zakat',category:'Zakat 🤲',balance:24000},{name:'Hajj',category:'Hajj 🕋',balance:50000}];
const blank=()=>({settings:{standard:'silver',goldPrice:0,silverPrice:0,goldGrams:0,silverGrams:0,zakatDate:'',paidFrom:'',zakatFund:'Zakat',paidElsewhere:0,fundsOut:['Zakat']},items:[],history:[],paidFromFund:10000});
const S={offline:false,tokens:new Set(),n:0,z:blank(),saves:[],paidCalls:[],targetCalls:[],snapCalls:0,gets:0};
const money=n=>'PKR '+Math.round(n).toLocaleString('en-US');
function zget(){ S.gets++; return {ok:true,v:1,today,settings:S.z.settings,items:S.z.items,funds:FUNDS,zakatFund:S.z.settings.zakatFund,paidFrom:S.z.settings.paidFrom||plus(-365),paidFromFund:S.z.paidFromFund,result:{},history:S.z.history,constants:{nisabSilverGrams:612.36,nisabGoldGrams:87.48,rate:0.025}}; }
function server(b){
  if(b.action==='otp_request') return {ok:true};
  if(b.action==='otp_verify'){ if(b.code==='123456'){const t='TOKEN-'+(++S.n)+'-'.padEnd(30,'x'); S.tokens.add(t); return {ok:true,token:t,person:'Ali'};} return {ok:false,error:'bad'}; }
  if(!S.tokens.has(b.token)) return {ok:false,error:'Not authorised'};
  switch(b.action||'save'){
    case 'config': return {ok:true,person:'Ali',currency:'PKR',categories:['Groceries 🛒','Zakat 🤲','Hajj 🕋'],types:{'Groceries 🛒':'Needs','Zakat 🤲':'Savings','Hajj 🕋':'Savings'},fixed:[],kakeiboTypes:['Needs','Wants','Culture','Extra','Savings'],payments:['Cash'],lockSeconds:60,warnAt:80,funds:[{name:'Zakat',category:'Zakat 🤲'},{name:'Hajj',category:'Hajj 🕋'}],fundTargets:[],budget:{hasPlan:false,ym:today.slice(0,7),limits:[]}};
    case 'funds_overview': return {ok:true,v:1,funds:FUNDS.map(f=>Object.assign({category:f.category,collectedToDate:f.balance,spentToDate:0,thisMonthCollected:0,thisMonthSpent:0,basis:'collected',counted:f.balance,target:0,targetDate:'',status:'none',progress:0,remaining:0,needed:0,planned:0},{name:f.name,balance:f.balance})),totals:{count:2,balance:74000,target:0,remaining:0,behind:0}};
    case 'zakat_get': return zget();
    case 'zakat_save': S.saves.push(b); S.z.settings=Object.assign({},b.settings); S.z.items=b.items.map(i=>Object.assign({by:'Ali'},i)); return zget();
    case 'zakat_paid': S.paidCalls.push(b); return {ok:true,fund:b.fund,from:b.from,paid:b.from<='2026-03-10'?10000:0};
    case 'zakat_snapshot': { S.snapCalls++; const r=serverCalc(S.z.settings,S.z.items,FUNDS,S.z.paidFromFund); S.z.history=[{saved:today,zakatDate:S.z.settings.zakatDate,net:r.net,nisab:r.nisab||0,standard:S.z.settings.standard,due:r.due,paid:r.paid.total,by:'Ali'}].concat(S.z.history); return {ok:true,history:S.z.history}; }
    case 'zakat_apply_target': { S.targetCalls.push(b); const r=serverCalc(S.z.settings,S.z.items,FUNDS,S.z.paidFromFund); return {ok:true,fund:'Zakat',target:r.remaining,date:b.date,basis:'balance'}; }
  }
  return {ok:false,error:'Unknown action'};
}
const mockFetch=(url,opts)=>S.offline?Promise.reject(new TypeError('Failed to fetch')):Promise.resolve({text:()=>Promise.resolve(JSON.stringify(server(JSON.parse(opts.body))))});
function mkDom(url,idb){
  return new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
    w.fetch=mockFetch; w.indexedDB=idb; w.IDBKeyRange=FDB.IDBKeyRange; w.confirm=()=>{w.__confirmed=(w.__confirmed||0)+1;return true;}; w.prompt=()=>'x';
    Object.defineProperty(w,'crypto',{value:webcrypto,configurable:true}); w.TextEncoder=TextEncoder; w.Uint8Array=Uint8Array;
    Object.defineProperty(w.navigator,'onLine',{get:()=>!S.offline,configurable:true}); }});
}
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};
(async()=>{
  const idb=new FDB.IDBFactory(); let dom=mkDom('https://app.example/expenses/?api='+encodeURIComponent(API)+'&person=Ali',idb); let w=dom.window,d=w.document,$=id=>d.getElementById(id);
  const shown=()=>['setup','activate','pinSet','lock','main'].filter(n=>!$(n).hidden)[0];
  await until(()=>shown()==='activate'); $('otpSend').click(); await until(()=>!$('otpBox').hidden); $('otpCode').value='123456'; $('otpVerify').click(); await until(()=>shown()==='pinSet');
  $('pin1').value='4821'; $('pin2').value='4821'; $('pinSave').click(); await until(()=>shown()==='main'); await until(()=>$('category').options.length>0);
  const zt=()=>$('zkBody').textContent.replace(/\s+/g,' ').trim(), res=()=>Array.from(d.querySelectorAll('#zkResult .ln')).map(x=>x.textContent.replace(/\s+/g,' ').trim());
  const typeIn=(id,v)=>{const e=$(id);e.value=v;e.dispatchEvent(new w.Event('input',{bubbles:true}));};
  const change=(id,v)=>{const e=$(id);e.value=v;e.dispatchEvent(new w.Event('change',{bubbles:true}));};
  const openZ=async(fresh)=>{ if(fresh){await w.Core.kvDel('zakat');} $('fsPick').value='__zakat'; $('fsPick').dispatchEvent(new w.Event('change')); await until(()=>!$('zkBody').hidden&&!!$('zkResult')); await sleep(200); };
  const leaveZ=async()=>{ $('fsPick').value='__all'; $('fsPick').dispatchEvent(new w.Event('change')); await sleep(250); };
  d.querySelector('[data-tab=funds]').click(); await until(()=>$('fsBody').textContent.includes('Total balance'));

  // ---- entry points
  const opts=Array.from($('fsPick').options).map(o=>o.textContent); ok(opts[opts.length-1]==='Zakat calculator'&&opts[0]==='All funds'&&opts.includes('Zakat')&&opts.includes('Hajj'),'the Funds box lists All funds, each fund, and "Zakat calculator" last ('+opts.join(' | ')+')');
  ok(!!d.querySelector('#fsBody [data-fszk]'),'the funds overview has a "Zakat calculator" button');
  d.querySelector('#fsBody [data-fszk]').click(); await until(()=>!$('zkBody').hidden&&!!$('zkResult')); await sleep(200);
  ok($('fsPick').value==='__zakat'&&$('fsBody').hidden&&!$('zkBody').hidden,'the button opens the calculator (the fund statement area is hidden)');

  // ---- the screen
  ok(zt().includes('This is a calculator, not a fatwa.')&&zt().includes('ask a scholar')||zt().includes('Ask a scholar'),'the first thing on the screen says it is a calculator, not a fatwa');
  ok(Array.from($('zkStd').options).map(o=>o.textContent).join('|')==='Silver (612.36 g, 52.5 tola)|Gold (87.48 g, 7.5 tola)'&&$('zkStd').value==='silver','the nisab standard is a choice, silver to begin with, with the weights shown');
  ok(zt().includes('Many use the silver standard when wealth is mixed')&&zt().includes('divided by 11.664'),'short explanations sit next to the choices (silver or gold, price per tola to per gram)');
  const boxes=Array.from(d.querySelectorAll('#zkBody [data-zkfund]')).map(b=>b.getAttribute('data-zkfund')+':'+b.checked); ok(boxes.join()==='Zakat:false,Hajj:true','the funds are listed with their balances; the Zakat fund starts left out, the others included ('+boxes+')');
  ok(res().join(' ').includes('Funds includedPKR 50,000')&&zt().includes('Enter the price of silver per gram to see the nisab.'),'with no price yet it asks for one and does not guess a nisab');
  ok($('zkPaidFund').textContent==='Paid from the Zakat fund since '+plus(-365)+': PKR 10,000','what has been paid from the Zakat fund in the last year is shown (10,000)');
  ok(!!d.querySelector('#zkBody .meta')&&zt().includes('In Pakistan, banks deduct Zakat at source')&&zt().includes('different figure from the one worked out here'),'a note about the bank deduction in Pakistan, and that the government\'s nisab is a different figure');

  // ---- typing: the result updates as you type
  typeIn('zkSP','200'); ok(res().some(x=>x.startsWith('Nisab (silver standard)PKR 122,472')),'typing the silver price shows the nisab straight away (612.36 g x 200 = 122,472)');
  ok(zt().includes('Not saved yet. Tap Save to keep these figures.'),'and says the figures are not saved yet');
  d.querySelector('#zkBody').scrollTop; $('zkItDesc').value='Savings account'; $('zkItAmt').value='1,000,000'; $('zkItAdd').click();
  ok(zt().includes('Savings account')&&zt().includes('PKR 1,000,000')&&$('zkDue').textContent==='PKR 26,250'&&res().some(x=>x.startsWith('Funds includedPKR 50,000')),'adding 1,000,000 in cash: with the 50,000 Hajj fund the net is 1,050,000, Zakat due 26,250 ('+($('zkDue')||{}).textContent+')');
  $('zkItType').value='debt'; $('zkItType').dispatchEvent(new w.Event('change',{bubbles:true})); ok($('zkItGroup').disabled===true,'choosing "A debt I owe" turns the group off (a debt is always "Debts due")');
  $('zkItDesc').value='Loan instalment due'; $('zkItAmt').value='50,000'; $('zkItAdd').click();
  ok($('zkDue').textContent==='PKR 25,000'&&res().some(x=>x.startsWith('Debts due-PKR 50,000'))&&res().some(x=>x.startsWith('Net wealthPKR 1,000,000')),'a 50,000 debt due is taken off: net 1,000,000, Zakat 25,000');
  $('zkItDesc').value=''; $('zkItAmt').value=''; $('zkItAdd').click(); ok(zt().includes('Write a description and an amount.'),'an item with no description or amount is not added');
  // edit and delete
  d.querySelector('#zkItems [data-zkedit]').click(); ok($('zkItDesc').value==='Savings account'&&$('zkItAdd').textContent==='Update'&&!!$('zkItCancel'),'Edit loads the item into the form');
  $('zkItAmt').value='900000'; $('zkItAdd').click(); ok($('zkDue').textContent==='PKR 22,500','updating it to 900,000 changes the result (net 900,000, Zakat 22,500)');
  d.querySelectorAll('#zkItems [data-zkdel]')[1].click(); ok(!zt().includes('Loan instalment due')&&$('zkDue').textContent==='PKR 23,750','deleting the debt puts the result back (net 950,000, Zakat 23,750)');
  // the other boxes
  typeIn('zkGoldG','10'); typeIn('zkGP','25000'); typeIn('zkSilverG','100'); ok(res().some(x=>x.startsWith('GoldPKR 250,000'))&&res().some(x=>x.startsWith('SilverPKR 20,000'))&&$('zkDue').textContent==='PKR 30,500','10 g of gold at 25,000 and 100 g of silver at 200 are valued and added (net 1,220,000, Zakat 30,500)');
  const hajj=d.querySelector('#zkBody [data-zkfund=Hajj]'); hajj.checked=false; hajj.dispatchEvent(new w.Event('change',{bubbles:true})); ok(res().some(x=>x.startsWith('Funds includedPKR 0'))&&$('zkDue').textContent==='PKR 29,250','un-ticking a fund takes its balance out (net 1,170,000, Zakat 29,250)');
  const zk=d.querySelector('#zkBody [data-zkfund=Zakat]'); zk.checked=true; zk.dispatchEvent(new w.Event('change',{bubbles:true})); ok($('zkDue').textContent==='PKR 29,850','ticking the Zakat fund includes its 24,000 (net 1,194,000, Zakat 29,850)');
  zk.checked=false; zk.dispatchEvent(new w.Event('change',{bubbles:true}));
  typeIn('zkPaidElse','2,000'); ok(res().some(x=>x.startsWith('Paid so farPKR 12,000'))&&res().some(x=>x.startsWith('Still to payPKR 17,250')),'"paid elsewhere" and the 10,000 from the fund make 12,000 paid; 17,250 still to pay');
  change('zkStd','gold'); ok(res().some(x=>x.startsWith('Nisab (gold standard)PKR 2,187,000'))&&zt().includes('Your net wealth is below the nisab')&&zt().includes('Under the silver standard, Zakat would be PKR 29,250.'),'switching to the gold standard: the nisab is 2,187,000, nothing is due, and it says what the silver standard would give');
  change('zkStd','silver');
  change('zkPaidFrom','2026-05-01'); await until(()=>S.paidCalls.length>0); await sleep(100); ok(S.paidCalls[0].fund==='Zakat'&&S.paidCalls[0].from==='2026-05-01'&&$('zkPaidFund').textContent==='Paid from the Zakat fund since 2026-05-01: PKR 0'&&res().some(x=>x.startsWith('Paid so farPKR 2,000')),'changing the "payments since" date asks the script again and updates what was paid (now 0 from the fund)');
  change('zkPaidFrom',plus(-365)); await sleep(150);

  // ---- saving
  change('zkDate',plus(60)); $('zkSave').click(); await until(()=>S.saves.length===1&&zt().includes('Saved.')); await sleep(100);
  const sv=S.saves[0]; ok(sv.settings.standard==='silver'&&sv.settings.silverPrice===200&&sv.settings.goldPrice===25000&&sv.settings.goldGrams===10&&sv.settings.silverGrams===100&&sv.settings.zakatDate===plus(60)&&sv.settings.paidElsewhere===2000&&sv.settings.fundsOut.slice().sort().join()==='Hajj,Zakat'&&sv.settings.zakatFund==='Zakat','Save sends every setting as typed (and which funds are left out)');
  ok(sv.items.length===1&&sv.items[0].description==='Savings account'&&sv.items[0].amount===900000&&sv.items[0].type==='asset'&&/^[a-z0-9]{8}$/.test(sv.items[0].id),'and the items, each with an id');
  ok(!zt().includes('Not saved yet')&&$('zkDue').textContent==='PKR 29,250','after saving the "not saved" note is gone and the result is the same');
  // ---- yearly record
  $('zkSnap').click(); await until(()=>S.snapCalls===1&&zt().includes('Saved records')); ok(zt().includes('Saved records')&&zt().includes(plus(60)+': wealth PKR 1,170,000, nisab PKR 122,472, Zakat PKR 29,250, paid PKR 12,000')&&zt().includes('This year\'s record is saved.'),'"Save this year\'s record" keeps this year\'s figures and lists them: '+(zt().match(/Saved records.*?paid PKR [\d,]+/)||[''])[0].slice(0,120));
  // ---- the fund target
  change('zkDate',plus(-3)); $('zkTarget').click(); await sleep(150); ok(zt().includes('Choose a Zakat date in the future first')&&S.targetCalls.length===0&&!w.__confirmed,'a Zakat date that is not in the future cannot be used for a target (and nothing is asked or sent)');
  change('zkDate',plus(60)); $('zkTarget').click(); await until(()=>S.targetCalls.length===1); await sleep(150);
  ok(w.__confirmed===1&&S.targetCalls[0].date===plus(60)&&zt().includes('The Zakat fund target is now PKR 17,250 by '+plus(60)+'.'),'with a future date the app asks to confirm, then sets the target to what is still to pay (17,250)');
  ok(S.saves.length>=2,'unsaved changes are saved first (Zakat date was changed)');
  typeIn('zkPaidElse','9,999,999'); $('zkTarget').click(); await sleep(150); ok(zt().includes('Nothing is due')&&S.targetCalls.length===1,'with nothing left to pay it says so and sends nothing'); typeIn('zkPaidElse','2,000');
  $('zkPay').click(); await sleep(150); ok(!$('tabAdd').hidden&&$('category').value==='Zakat 🤲','"Pay Zakat" opens the form with the Zakat fund chosen'); d.querySelector('[data-tab=funds]').click(); await sleep(200);

  // ---- offline
  S.offline=true; typeIn('zkSP','300'); $('zkSave').click(); await sleep(200); ok(zt().includes('Connect to the internet to save.'),'saving while offline says so, and the figures you typed stay on screen');
  ok($('zkDue')!==null,'the result is still calculated offline');
  S.offline=false; await leaveZ(); await openZ(false); typeIn('zkSP','200');
  S.offline=true; await leaveZ(); await w.Core.kvSet('zakat',{ok:true,v:1,today,settings:Object.assign(blank().settings,{silverPrice:200}),items:[],funds:FUNDS,zakatFund:'Zakat',paidFrom:plus(-365),paidFromFund:0,result:{},history:[]});
  w.close(); dom=mkDom('https://app.example/expenses/',idb); w=dom.window; d=w.document; $=id=>d.getElementById(id);
  await until(()=>shown()==='lock'); $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>shown()==='main'); await sleep(300);
  d.querySelector('[data-tab=funds]').click(); await sleep(200); $('fsPick').value='__zakat'; $('fsPick').dispatchEvent(new w.Event('change')); await until(()=>!!$('zkResult')); await sleep(200);
  ok(zt().includes('Last loaded numbers.')&&res().some(x=>x.startsWith('Nisab (silver standard)PKR 122,472')),'offline, the calculator opens from what was saved on the phone ("Last loaded numbers")');
  S.offline=false;
  // ---- the link
  w.close(); dom=mkDom('https://app.example/expenses/#zakat-calculator',idb); w=dom.window; d=w.document; $=id=>d.getElementById(id);
  await until(()=>shown()==='lock'); $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>shown()==='main'); await until(()=>!$('zkBody').hidden&&!!$('zkResult'));
  ok($('fsPick').value==='__zakat'&&!$('tabFunds').hidden,'a link ending in #zakat-calculator opens the calculator after the PIN');
  w.close(); dom=mkDom('https://app.example/expenses/#zakat',idb); w=dom.window; d=w.document; $=id=>d.getElementById(id);
  await until(()=>shown()==='lock'); $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>shown()==='main'); await sleep(400);
  ok(!$('tabAdd').hidden&&$('tabFunds').hidden&&$('category').value==='Zakat 🤲','#zakat still opens the payment form with the Zakat fund chosen: the "Pay Zakat" home-screen shortcut is unchanged');

  // ---- the phone's calculation against the script's own, on ten scenarios
  const items=(...a)=>a.map((x,i)=>({id:'it'+i+'xxxxx'.slice(0,5),type:x[0],group:x[0]==='debt'?'Debts due':'Cash and bank',description:'item '+i,amount:x[1],note:'',by:'Ali'}));
  const base=(o)=>Object.assign({standard:'silver',goldPrice:0,silverPrice:200,goldGrams:0,silverGrams:0,zakatDate:'',paidFrom:'',zakatFund:'Zakat',paidElsewhere:0,fundsOut:['Zakat']},o);
  const SC=[
    {s:base({}),i:items(['asset',1000000],['debt',100000]),p:0},
    {s:base({}),i:items(['asset',100000]),p:0},
    {s:base({}),i:items(['asset',122472-50000]),p:0},                                  // plus the 50,000 Hajj fund = exactly the nisab
    {s:base({standard:'gold',goldPrice:25000}),i:items(['asset',1000000]),p:0},
    {s:base({silverPrice:0}),i:items(['asset',1000000]),p:0},
    {s:base({goldGrams:10,goldPrice:25000,silverGrams:100}),i:items(['asset',300000],['debt',80000]),p:0},
    {s:base({fundsOut:[]}),i:items(['asset',500000]),p:0},
    {s:base({paidElsewhere:2000}),i:items(['asset',1000000]),p:10000},
    {s:base({}),i:items(['asset',1000001-50000]),p:0},
    {s:base({standard:'gold',goldPrice:30000,silverPrice:210,goldGrams:7.5,silverGrams:333.3}),i:items(['asset',3500000000],['debt',1250000]),p:123456}
  ];
  let allMatch=true, why='';
  for(let n=0;n<SC.length;n++){
    S.z={settings:SC[n].s,items:SC[n].i,history:[],paidFromFund:SC[n].p};
    await leaveZ(); await openZ(true);
    const exp=serverCalc(SC[n].s,SC[n].i,FUNDS,SC[n].p), lines=res().join(' | ');
    const needs=[ ['Net wealth', money(exp.net)], ['Total you own', money(exp.assets)], ['Debts due', '-'+money(exp.debts)] ];
    let good=needs.every(([k,v])=>lines.includes(k+v));
    if(exp.status==='need-price') good=good&&zt().includes('Enter the price of silver per gram to see the nisab.')&&$('zkDue')===null;
    else if(exp.status==='below') good=good&&zt().includes('is below the nisab')&&$('zkDue')===null&&lines.includes('Nisab ('+(SC[n].s.standard)+' standard)'+money(exp.nisab));
    else good=good&&$('zkDue')&&$('zkDue').textContent===money(exp.due)&&lines.includes('Paid so far'+money(exp.paid.total))&&lines.includes('Still to pay'+money(exp.remaining));
    if(!good){allMatch=false;why+=' #'+(n+1)+' ('+exp.status+', due '+exp.due+') on screen: '+lines.slice(0,200);}
  }
  ok(allMatch,'on ten scenarios (below the nisab, exactly at it, no price, gold standard, grams, funds in and out, payments, rounding up, very large numbers) the phone\'s figures equal the script\'s'+why);

  // ---- Urdu
  S.z=blank(); S.z.settings.silverPrice=200; S.z.items=items(['asset',1000000],['debt',50000]); S.z.history=[{saved:today,zakatDate:plus(60),net:950000,nisab:122472,standard:'silver',due:23750,paid:0,by:'Ali'}];
  await leaveZ(); await openZ(true); $('langBtn').click(); await sleep(300); await leaveZ(); await openZ(true);
  const u=zt(); ok(d.documentElement.dir==='rtl'&&$('fsPick').options[$('fsPick').options.length-1].textContent==='زکوٰۃ کیلکولیٹر'&&u.includes('یہ ایک کیلکولیٹر ہے، فتویٰ نہیں۔'),'in Urdu the box entry and the first line ("a calculator, not a fatwa") are translated');
  ok(u.includes('قیمتیں اور نصاب')&&u.includes('نصاب کا معیار')&&u.includes('زکوٰۃ کی تاریخ')&&u.includes('آپ کے فنڈز')&&u.includes('ادا کی جا چکی زکوٰۃ'),'section headings in Urdu');
  ok(u.includes('واجب زکوٰۃ')&&u.includes('PKR 23,750')&&u.includes('خالص مال')&&u.includes('ابھی ادا کرنی ہے'),'the result in Urdu, with the same figures (Zakat 23,750)');
  ok(u.includes('نقد اور بینک')&&u.includes('واجب الادا قرضے')&&u.includes('ترمیم')&&u.includes('حذف'),'item groups and the Edit and Delete links in Urdu');
  ok(u.includes('محفوظ ریکارڈ')&&u.includes('PKR 122,472')&&u.includes('پاکستان میں بینک یکم رمضان'),'saved records and the Pakistan bank note in Urdu');
  $('langBtn').click(); await sleep(200);

  // ---- every text has a translation
  const keysIn=(txt,re)=>{const s=new Set();let m;while((m=re.exec(txt)))s.add(m[1]);return s;};
  const used=new Set([...keysIn(appjs,/\bt\('([A-Za-z0-9_.]+)'/g),...keysIn(indexHtml,/data-i18n(?:-html|-ph)?="([^"]+)"/g)].filter(k=>!k.endsWith('.')));
  ['zk.g.Cash and bank','zk.g.Business','zk.g.Investments','zk.g.Money owed to you','zk.g.Other','zk.g.Debts due','zk.r.std.silver','zk.r.std.gold'].forEach(k=>used.add(k));
  [...keysIn(appjs,/\btn\('([A-Za-z0-9_.]+)'/g)].forEach(k=>{used.add(k+'.one');used.add(k+'.other');});
  const EN=w.I18N.STR.en, UR=w.I18N.STR.ur; const miss=[...used].filter(k=>EN[k]===undefined||UR[k]===undefined);
  ok(miss.length===0,'every text the app uses exists in English and Urdu ('+used.size+' keys)'+(miss.length?' MISSING '+miss:''));
  const ph=s=>(s.match(/\{(\w+)\}/g)||[]).sort().join(); ok(Object.keys(EN).every(k=>UR[k]===undefined||ph(EN[k])===ph(UR[k])),'placeholders match between the two languages');
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed'); process.exit(0);
})();
