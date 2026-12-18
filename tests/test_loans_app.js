// App test: the Loans screen (Funds tab > Loans): list, add, validate, repay, settle, edit, delete, other people's loans, overdue, offline, export, Urdu.
const {JSDOM}=require('jsdom'); const fs=require('fs'), path=require('path'); const FDB=require('fake-indexeddb'); const {webcrypto}=require('crypto');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..'); const dir=path.join(ROOT,'offline-app')+path.sep;
const rd=f=>fs.readFileSync(dir+f,'utf8'); const core=rd('core.js'), appjs=rd('app.js'), i18n=rd('i18n.js'), voice=rd('voice.js'), expjs=rd('export.js'), indexHtml=rd('index.html');
const html=indexHtml.replace('<script src="export.js"></script>','<script>'+expjs+'</script>').replace('<script src="voice.js"></script>','<script>'+voice+'</script>').replace('<script src="i18n.js"></script>','<script>'+i18n+'</script>').replace('<script src="core.js"></script>','<script>'+core+'</script>').replace('<script src="app.js"></script>','<script>'+appjs+'</script>');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=3000){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true;}catch(e){}await sleep(25);}return false;}
const pad=n=>String(n).padStart(2,'0'); const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const now=new Date(); const today=iso(now); const plus=n=>iso(new Date(now.getFullYear(),now.getMonth(),now.getDate()+n));
const API='https://script.google.com/macros/s/AKX/exec';
const S={offline:false,tokens:new Set(),n:0,calls:[],loans:[],defaultShared:true,forceError:null,seq:0,downloads:[],blobs:[],prints:[],confirm:true};
const dayDiff=(a,b)=>Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/864e5);
const view=(l,me)=>{const repaid=Math.round(l.payments.reduce((s,x)=>s+x.amount,0)*100)/100,out=Math.round((l.amount-repaid)*100)/100,settled=out<=0.005,dd=l.due?dayDiff(today,l.due):null;
  return {id:l.id,direction:l.direction,person:l.person,amount:l.amount,date:l.date,due:l.due,notes:l.notes,shared:l.shared,owner:l.owner,mine:l.owner===me,repaid,outstanding:settled?0:out,status:settled?'settled':(dd!==null&&dd<0?'overdue':'open'),daysToDue:settled?null:dd,payments:l.payments.slice()};};
const totals=v=>{const open=v.filter(x=>x.status!=='settled');const sum=d=>open.filter(x=>x.direction===d).reduce((s,x)=>s+x.outstanding,0);return {owedToYou:sum('lent'),youOwe:sum('borrowed'),overdue:open.filter(x=>x.status==='overdue').length,dueSoon:open.filter(x=>x.status==='open'&&x.daysToDue!==null&&x.daysToDue<=7).length,open:open.length,settled:v.length-open.length};};
const order=(a,b)=>{const r=v=>v.status==='overdue'?0:v.status==='open'&&v.due?1:v.status==='open'?2:3;return r(a)-r(b)||(r(a)<=1?(a.due||'').localeCompare(b.due||''):b.date.localeCompare(a.date));};
const visible=l=>l.shared||l.owner==='Ali';
function server(b){
  if(b.action==='otp_request') return {ok:true};
  if(b.action==='otp_verify'){ if(b.code==='123456'){const t='TOKEN-'+(++S.n)+'-'.padEnd(30,'x'); S.tokens.add(t); return {ok:true,token:t,person:'Ali'};} return {ok:false,error:'bad'}; }
  if(!S.tokens.has(b.token)) return {ok:false,error:'Not authorised'};
  const list=()=>{const v=S.loans.filter(visible).map(l=>view(l,'Ali')).sort(order);return {ok:true,v:1,today,loans:v,totals:totals(v),defaultShared:S.defaultShared};};
  switch(b.action||'save'){
    case 'config': return {ok:true,person:'Ali',currency:'PKR',categories:['Groceries 🛒','Snacks 🍫'],types:{'Groceries 🛒':'Needs','Snacks 🍫':'Wants'},fixed:[],kakeiboTypes:['Needs','Wants','Culture','Extra','Savings'],payments:['Cash'],lockSeconds:60,warnAt:80,funds:[{name:'Zakat',category:'Zakat 🤲'}],fundTargets:[],budget:{hasPlan:false,ym:today.slice(0,7),limits:[],allowances:[]},householdHistory:true};
    case 'recent': return {ok:true,entries:[]};
    case 'funds_overview': return {ok:true,v:1,funds:[],totals:{count:0,balance:0,target:0,remaining:0,behind:0}};
    case 'loans_list': S.calls.push(b); if(S.forceError) return {ok:false,error:S.forceError}; return list();
    case 'loan_save': case 'loan_repay': case 'loan_delete': case 'loan_payment_delete': {
      S.calls.push(b); if(S.forceError) return {ok:false,error:S.forceError};
      if(b.action==='loan_save'){ if(b.id){ const l=S.loans.find(x=>x.id===b.id); Object.assign(l,{direction:b.direction,person:b.person,amount:b.amount,date:b.date,due:b.due||'',notes:b.notes||'',shared:!!b.shared}); }
        else S.loans.push({id:'ln'+(++S.seq).toString().padStart(6,'0'),direction:b.direction,person:b.person,amount:b.amount,date:b.date,due:b.due||'',notes:b.notes||'',shared:b.shared===undefined?S.defaultShared:!!b.shared,owner:'Ali',payments:[]}); }
      if(b.action==='loan_repay'){ const l=S.loans.find(x=>x.id===b.id); l.payments.push({id:'pp'+(++S.seq),date:b.date,amount:b.amount,note:b.note||'',by:'Ali'}); }
      if(b.action==='loan_delete'){ S.loans=S.loans.filter(x=>x.id!==b.id); }
      if(b.action==='loan_payment_delete'){ S.loans.forEach(l=>{l.payments=l.payments.filter(x=>x.id!==b.id);}); }
      return Object.assign(list(),{loan:null}); }
  }
  return {ok:false,error:'Unknown action'};
}
const mockFetch=(url,opts)=>S.offline?Promise.reject(new TypeError('Failed to fetch')):Promise.resolve({text:()=>Promise.resolve(JSON.stringify(server(JSON.parse(opts.body))))});
function mkDom(url,idb){
  return new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
    w.fetch=mockFetch; w.indexedDB=idb; w.IDBKeyRange=FDB.IDBKeyRange; w.confirm=()=>S.confirm; w.prompt=()=>'x';
    Object.defineProperty(w,'crypto',{value:webcrypto,configurable:true}); w.TextEncoder=TextEncoder; w.Uint8Array=Uint8Array;
    Object.defineProperty(w.navigator,'onLine',{get:()=>!S.offline,configurable:true});
    w.print=()=>{S.prints.push(w.document.getElementById('printArea').innerHTML);}; w.URL.createObjectURL=b=>{S.blobs.push(b);return 'blob:'+S.blobs.length;}; w.URL.revokeObjectURL=()=>{};
    w.HTMLAnchorElement.prototype.click=function(){ if(this.hasAttribute('download')) S.downloads.push({name:this.download}); else w.HTMLElement.prototype.click.call(this); };
  }});
}
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};
(async()=>{
  const idb=new FDB.IDBFactory(); let dom=mkDom('https://app.example/expenses/?api='+encodeURIComponent(API)+'&person=Ali',idb); let w=dom.window,d=w.document,$=id=>d.getElementById(id);
  const shown=()=>['setup','activate','pinSet','lock','main'].filter(n=>!$(n).hidden)[0];
  await until(()=>shown()==='activate'); $('otpSend').click(); await until(()=>!$('otpBox').hidden); $('otpCode').value='123456'; $('otpVerify').click(); await until(()=>shown()==='pinSet'); $('pin1').value='4821'; $('pin2').value='4821'; $('pinSave').click(); await until(()=>shown()==='main'); await until(()=>$('category').options.length>0);
  const money=n=>'PKR '+Math.round(n).toLocaleString('en-US'); const txt=el=>el.textContent.replace(/\s+/g,' ').trim();
  const openLoans=async()=>{ d.querySelector('[data-tab=funds]').click(); await sleep(200); $('fsPick').value='__loans'; $('fsPick').dispatchEvent(new w.Event('change')); await until(()=>!$('lnBody').hidden&&$('lnBody').textContent.length>20); await sleep(100); };
  const cards=()=>Array.from(d.querySelectorAll('#lnBody [data-ln]')); const card=name=>cards().find(c=>c.querySelector('.fchead b').textContent===name);
  const click=sel=>{const e=d.querySelector(sel);e.click();}; const setv=(id,v)=>{$(id).value=v;$(id).dispatchEvent(new w.Event('input',{bubbles:true}));};
  const kpis=()=>Array.from(d.querySelectorAll('#lnBody .kpis > div')).map(x=>x.querySelector('small').textContent+' '+x.querySelector('b').textContent).join(' | ');
  const calls=()=>S.calls.filter(c=>c.action!=='loans_list');
  const isOpen=c=>c&&c.textContent.includes('Repayments')||c&&c.textContent.includes('واپسیاں'); const openCard=async name=>{ if(!isOpen(card(name))){ card(name).querySelector('.fchead').click(); await sleep(70); } };

  // ===== empty start =====
  await openLoans();
  ok(Array.from($('fsPick').options).map(o=>o.textContent).includes('Loans (lent and borrowed)')&&$('fsBody').hidden&&$('zkBody').hidden&&!$('lnBody').hidden,'the Funds picker has "Loans (lent and borrowed)"; choosing it shows the loans and hides the fund and Zakat screens');
  ok(txt($('lnBody')).includes('Loans and lending')&&txt($('lnBody')).includes('It is kept apart from your spending, so it never changes a budget.')&&txt($('lnBody')).includes('No loans yet. Tap "Add a loan" to start.')&&kpis()==='Owed to you PKR 0 | You owe PKR 0 | Overdue 0','empty: the explanation, "No loans yet", and totals of 0');
  // ===== validation =====
  click('[data-lnadd]'); await sleep(50);
  ok(!!$('lnForm')&&$('lnFdir').value==='lent'&&$('lnFdate').value===today&&$('lnFdue').value===''&&$('lnFshared').checked===true,'Add a loan opens a form: Lent, today\'s date, no due date, visible to everyone (the sheet\'s default)');
  click('[data-lnsave]'); ok($('lnFmsg').textContent==='Enter a name.','no name: "Enter a name."');
  setv('lnFperson','Hamza'); click('[data-lnsave]'); ok($('lnFmsg').textContent==='Enter an amount above 0.','no amount: "Enter an amount above 0."');
  setv('lnFamount','0'); click('[data-lnsave]'); ok($('lnFmsg').textContent==='Enter an amount above 0.','an amount of 0 is refused');
  setv('lnFamount','abc'); click('[data-lnsave]'); ok($('lnFmsg').textContent==='Enter an amount above 0.','text is refused');
  setv('lnFamount','50,000'); setv('lnFdue',plus(-3)); click('[data-lnsave]'); ok($('lnFmsg').textContent==='The due date cannot be before the loan date.'&&calls().length===0,'a due date before the loan date is refused, and nothing is sent for any of these');
  // ===== add =====
  setv('lnFdue',plus(30)); setv('lnFnotes','for the shop'); click('[data-lnsave]'); await until(()=>calls().length===1); await sleep(200);
  const c1=calls()[0]; ok(c1.action==='loan_save'&&c1.direction==='lent'&&c1.person==='Hamza'&&c1.amount===50000&&c1.date===today&&c1.due===plus(30)&&c1.notes==='for the shop'&&c1.shared===true&&c1.id===undefined,'Save sends the loan: lent, Hamza, 50,000 (the comma is read), today, due in 30 days, the note, shared; no id (it is new)');
  ok(!$('lnForm')&&txt($('lnNote'))==='Saved.'&&cards().length===1&&card('Hamza')&&txt(card('Hamza').querySelector('.fchead')).includes('PKR 50,000'),'the form closes, says "Saved." and the loan is listed with 50,000 outstanding');
  ok(txt(card('Hamza').querySelector('.meta')).startsWith('You lent PKR 50,000 · '+today+' · '+plus(30))&&txt(card('Hamza').querySelector('.lnbadge'))==='Due in 30 days'&&kpis()==='Owed to you PKR 50,000 | You owe PKR 0 | Overdue 0','the card: "You lent PKR 50,000", the dates, "Due in 30 days"; owed to you 50,000');
  // a borrowed, private loan with no due date
  click('[data-lnadd]'); await sleep(50); $('lnFdir').value='borrowed'; setv('lnFperson','Bilal'); setv('lnFamount','20000'); $('lnFshared').checked=false; click('[data-lnsave]'); await until(()=>calls().length===2); await sleep(200);
  ok(calls()[1].direction==='borrowed'&&calls()[1].shared===false&&txt(card('Bilal').querySelector('.meta')).startsWith('You borrowed PKR 20,000')&&txt(card('Bilal').querySelector('.lnbadge'))==='No due date'&&kpis()==='Owed to you PKR 50,000 | You owe PKR 20,000 | Overdue 0','a borrowed loan, private, no due date: "You borrowed", "No due date", and "You owe" 20,000');
  // ===== open a card =====
  card('Bilal').querySelector('.fchead').click(); await sleep(60);
  ok(txt(card('Bilal')).includes('Only you can see this')&&txt(card('Bilal')).includes('No repayments yet.')&&!!card('Bilal').querySelector('[data-lnrepay]')&&!!card('Bilal').querySelector('[data-lnedit]')&&!!card('Bilal').querySelector('[data-lndel]'),'tapping a card opens it: who can see it, no repayments yet, and Record a repayment / Edit / Delete');
  card('Bilal').querySelector('.fchead').click(); await sleep(60); ok(!card('Bilal').querySelector('[data-lnrepay]'),'tapping again closes it');
  // ===== repayments =====
  await openCard('Hamza'); card('Hamza').querySelector('[data-lnrepay]').click(); await sleep(60);
  ok(!!$('lnForm')&&$('lnFamount').value==='50000'&&$('lnFdate').value===today,'Record a repayment: the amount starts at what is outstanding, the date at today');
  setv('lnFamount','60000'); click('[data-lnsave]'); ok($('lnFmsg').textContent==='That is more than is outstanding (PKR 50,000).'&&calls().length===2,'more than is outstanding is refused with the amount, and nothing is sent');
  setv('lnFamount','20,000'); setv('lnFnotes','first part'); click('[data-lnsave]'); await until(()=>calls().length===3); await sleep(250);
  ok(calls()[2].action==='loan_repay'&&calls()[2].amount===20000&&calls()[2].note==='first part'&&!!calls()[2].id,'the repayment is sent: 20,000 with its note');
  ok(txt(card('Hamza').querySelector('.fchead')).includes('PKR 30,000')&&txt(card('Hamza').querySelector('.bar')).includes('40%')&&kpis().startsWith('Owed to you PKR 30,000'),'now 30,000 is outstanding, the bar shows 40% repaid, and the total follows');
  await openCard('Hamza'); ok(txt(card('Hamza')).includes('PKR 20,000')&&txt(card('Hamza')).includes('Ali · first part'),'the repayment is listed with who recorded it and the note');
  // settle
  await openCard('Hamza'); card('Hamza').querySelector('[data-lnrepay]').click(); await sleep(60); click('[data-lnsave]'); await until(()=>calls().length===4); await sleep(250);
  ok(!card('Hamza')&&kpis().startsWith('Owed to you PKR 0')&&txt($('lnBody')).includes('Show settled loans'),'paying the rest settles it: it leaves the list and the total (Show settled loans is off)');
  d.querySelector('[data-lnsettled]').checked=true; d.querySelector('[data-lnsettled]').dispatchEvent(new w.Event('change',{bubbles:true})); await sleep(60);
  ok(!!card('Hamza')&&txt(card('Hamza').querySelector('.lnbadge'))==='Settled'&&txt(card('Hamza').querySelector('.fchead')).includes('PKR 50,000'),'"Show settled loans" brings it back, marked Settled, with its full amount');
  // take a repayment back
  await openCard('Hamza'); const pays=card('Hamza').querySelectorAll('[data-lnpaydel]'); ok(pays.length===2,'a settled loan lists both repayments, each with Remove');
  S.confirm=false; pays[1].click(); await sleep(120); ok(calls().length===4,'Remove asks first: cancelling sends nothing');
  S.confirm=true; card('Hamza').querySelectorAll('[data-lnpaydel]')[1].click(); await until(()=>calls().length===5); await sleep(250);
  ok(calls()[4].action==='loan_payment_delete'&&txt(card('Hamza').querySelector('.lnbadge')).startsWith('Due in')&&kpis().startsWith('Owed to you PKR 30,000'),'confirming takes the repayment back: the loan is open again (30,000 outstanding)');
  // ===== edit =====
  await openCard('Hamza'); card('Hamza').querySelector('[data-lnedit]').click(); await sleep(60);
  ok($('lnFperson').value==='Hamza'&&$('lnFamount').value==='50000'&&$('lnFdue').value===plus(30)&&$('lnFnotes').value==='for the shop'&&$('lnFshared').checked===true&&$('lnFdir').value==='lent','Edit fills the form with the loan');
  setv('lnFperson','Hamza K.'); setv('lnFamount','60000'); click('[data-lnsave]'); await until(()=>calls().length===6); await sleep(250);
  ok(calls()[5].action==='loan_save'&&!!calls()[5].id&&calls()[5].person==='Hamza K.'&&calls()[5].amount===60000&&!!card('Hamza K.')&&txt(card('Hamza K.').querySelector('.fchead')).includes('PKR 40,000'),'saving an edit sends the id and the new values; 60,000 less the 20,000 already repaid = 40,000 outstanding');
  // ===== delete =====
  await openCard('Bilal'); S.confirm=false; card('Bilal').querySelector('[data-lndel]').click(); await sleep(120); ok(!!card('Bilal')&&calls().length===6,'Delete asks first: cancelling keeps the loan and sends nothing');
  S.confirm=true; card('Bilal').querySelector('[data-lndel]').click(); await until(()=>calls().length===7); await sleep(250); ok(!card('Bilal')&&calls()[6].action==='loan_delete'&&kpis().includes('You owe PKR 0'),'confirming deletes it (and "you owe" drops to 0)');
  // ===== filters, other people's loans, overdue =====
  S.loans.push({id:'sara0001',direction:'lent',person:'Zeeshan',amount:8000,date:plus(-30),due:plus(-10),notes:'',shared:true,owner:'Sara',payments:[]},{id:'ali00002',direction:'borrowed',person:'Soon',amount:3000,date:plus(-2),due:plus(1),notes:'',shared:true,owner:'Ali',payments:[]},{id:'ali00003',direction:'lent',person:'Today',amount:500,date:plus(-2),due:today,notes:'',shared:true,owner:'Ali',payments:[]},{id:'sara0004',direction:'lent',person:'Hidden',amount:1,date:today,due:'',notes:'',shared:false,owner:'Sara',payments:[]});
  d.querySelector('[data-tab=history]').click(); await sleep(100); await openLoans(); await until(()=>!!card('Zeeshan'));
  ok(!card('Hidden'),'another person\'s private loan is not shown');
  ok(cards().map(c=>c.querySelector('.fchead b').textContent).join()==='Zeeshan,Today,Soon,Hamza K.','sorted: overdue first, then by due date');
  ok(txt(card('Zeeshan').querySelector('.lnbadge'))==='Overdue by 10 days'&&/over/.test(card('Zeeshan').querySelector('.lnbadge').className)&&card('Zeeshan').querySelector('.fchead b.neg')&&txt(card('Today').querySelector('.lnbadge'))==='Due today'&&txt(card('Soon').querySelector('.lnbadge'))==='Due tomorrow'&&/soon/.test(card('Soon').querySelector('.lnbadge').className),'badges: "Overdue by 10 days" (red), "Due today", "Due tomorrow" (amber)');
  ok(/Overdue 1/.test(kpis())&&d.querySelector('#lnBody .kpis .neg'),'the overdue count in the totals is red');
  await openCard('Zeeshan');
  ok(txt(card('Zeeshan')).includes('Owner: Sara')&&txt(card('Zeeshan')).includes('Visible to everyone')&&!card('Zeeshan').querySelector('[data-lnrepay]')&&!card('Zeeshan').querySelector('[data-lnedit]')&&!card('Zeeshan').querySelector('[data-lndel]'),'someone else\'s shared loan: you can read it ("Owner: Sara") but there is no Repay, Edit or Delete');
  click('[data-lnf=borrowed]'); await sleep(40); ok(cards().map(c=>c.querySelector('.fchead b').textContent).join()==='Soon','the Borrowed filter');
  click('[data-lnf=lent]'); await sleep(40); ok(cards().map(c=>c.querySelector('.fchead b').textContent).join()==='Zeeshan,Today,Hamza K.','the Lent filter'); click('[data-lnf=all]'); await sleep(40);
  // ===== errors from the script =====
  const before=calls().length; S.forceError='More than is outstanding'; await openCard('Soon'); card('Soon').querySelector('[data-lnrepay]').click(); await sleep(60); click('[data-lnsave]'); await until(()=>calls().length===before+1); await sleep(200);
  ok(txt($('lnNote'))==='That is more than is outstanding'&&$('lnNote').className==='err','an error from the script is shown in words'); S.forceError='Not your loan'; click('[data-lnadd]'); await sleep(50); setv('lnFperson','X'); setv('lnFamount','5'); click('[data-lnsave]'); await until(()=>calls().length===before+2); await sleep(200);
  ok(txt($('lnNote'))==='Only the person who added a loan can change it','"Not your loan" in words'); S.forceError=null;
  // ===== offline =====
  S.offline=true; const c0=calls().length; click('[data-lnadd]'); await sleep(50); setv('lnFperson','Off'); setv('lnFamount','5'); click('[data-lnsave]'); await sleep(200);
  ok(calls().length===c0&&txt($('lnNote'))==='Connect to the internet to change loans.'&&$('lnNote').className==='err','offline, changing a loan says it needs the internet and sends nothing');
  d.querySelector('[data-tab=history]').click(); await sleep(60); await openLoans(); ok(cards().length>=4&&txt($('lnBody')).includes('Last loaded numbers.'),'offline the last list still shows, marked "Last loaded numbers"'); S.offline=false;
  // ===== export =====
  const nb=S.blobs.length; d.querySelector('[data-tab=history]').click(); await sleep(60); await openLoans(); d.querySelector('[data-exp=loans] [data-expact=csv]').click(); await sleep(200);
  const fr=new w.FileReader(); const csv=await new Promise(r=>{fr.onload=()=>r(fr.result);fr.readAsText(S.blobs[S.blobs.length-1]);});
  ok(S.downloads.slice(-1)[0].name==='loans-'+today+'.csv'&&csv.startsWith('Loans and lending')&&csv.includes('Owed to you,')&&csv.includes('Lent,Hamza K.,60000')&&csv.includes('Repayments'),'Download CSV: "loans-'+today+'.csv" with the summary, the loans and the repayments');
  d.querySelector('[data-exp=loans] [data-expact=print]').click(); await sleep(100); ok(S.prints.length===1&&S.prints[0].includes('Loans and lending')&&S.prints[0].includes('Hamza K.'),'and it prints'); d.defaultView.dispatchEvent(new w.Event('afterprint'));
  // ===== link, Urdu =====
  w.close(); dom=mkDom('https://app.example/expenses/#loans',idb); w=dom.window; d=w.document; $=id=>d.getElementById(id);
  await until(()=>shown()==='lock'); $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>shown()==='main'); await until(()=>!$('lnBody').hidden&&$('lnBody').textContent.length>20); await sleep(300);
  ok(!$('tabFunds').hidden&&$('fsPick').value==='__loans'&&!$('lnBody').hidden,'the link #loans opens the Loans screen');
  await sleep(500); $('langBtn').click(); await until(()=>d.documentElement.dir==='rtl'); await sleep(300);
  const oc=Array.from(d.querySelectorAll('#lnBody [data-ln]')); const cz=oc.find(c=>c.querySelector('.fchead b').textContent==='Zeeshan');
  ok(txt($('lnBody')).includes('قرض اور ادھار')&&txt($('lnBody')).includes('آپ کو ملنے ہیں')&&txt(cz.querySelector('.lnbadge'))==='10 دن کی تاخیر'&&txt(cz.querySelector('.meta')).startsWith('آپ نے دیے'),'in Urdu: the title, the totals, "10 دن کی تاخیر" and "آپ نے دیے"');
  d.querySelector('[data-lnadd]').click(); await sleep(60); ok(d.querySelector('label[for=lnFperson]').textContent==='کس کو / کس سے (نام)'&&d.querySelector('[data-lnsave]').textContent==='محفوظ کریں','and the form is in Urdu');
  const keysIn=(t,re)=>{const s=new Set();let m;while((m=re.exec(t)))s.add(m[1]);return s;};
  const used=new Set([...keysIn(appjs,/\bt\('([A-Za-z0-9_.]+)'/g),...keysIn(appjs,/t\(l\.direction === 'lent' \? '([a-z.]+)'/g),...keysIn(indexHtml,/data-i18n(?:-html|-ph)?="([^"]+)"/g)].filter(k=>!k.endsWith('.')));
  ['ln.f.all','ln.f.lent','ln.f.borrowed'].forEach(k=>used.add(k));
  const EN=w.I18N.STR.en, UR=w.I18N.STR.ur; const miss=[...used].filter(k=>EN[k]===undefined||UR[k]===undefined);
  ok(miss.length===0,'every text the app uses exists in English and Urdu ('+used.size+' keys)'+(miss.length?' MISSING '+miss:''));
  const ph=s=>(s.match(/\{(\w+)\}/g)||[]).sort().join(); ok(Object.keys(EN).every(k=>UR[k]===undefined||ph(EN[k])===ph(UR[k])),'placeholders match between the two languages');
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed'); process.exit(0);
})();
