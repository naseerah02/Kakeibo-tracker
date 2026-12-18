// App test: the Bills and committees screen, the coming-up list, past reflections, the update notice, and Zakat from loans.
const {JSDOM}=require('jsdom'); const fs=require('fs'), path=require('path'); const FDB=require('fake-indexeddb'); const {webcrypto}=require('crypto');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..'); const dir=path.join(ROOT,'offline-app')+path.sep;
const rd=f=>fs.readFileSync(dir+f,'utf8'); const core=rd('core.js'), appjs=rd('app.js'), i18n=rd('i18n.js'), voice=rd('voice.js'), expjs=rd('export.js'), indexHtml=rd('index.html');
const html=indexHtml.replace('<script src="export.js"></script>','<script>'+expjs+'</script>').replace('<script src="voice.js"></script>','<script>'+voice+'</script>').replace('<script src="i18n.js"></script>','<script>'+i18n+'</script>').replace('<script src="core.js"></script>','<script>'+core+'</script>').replace('<script src="app.js"></script>','<script>'+appjs+'</script>');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=3000){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true;}catch(e){}await sleep(25);}return false;}
const pad=n=>String(n).padStart(2,'0'); const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const now=new Date(); const today=iso(now); const plus=n=>iso(new Date(now.getFullYear(),now.getMonth(),now.getDate()+n));
const API='https://script.google.com/macros/s/AKX/exec';

const S={offline:false,tokens:new Set(),n:0,calls:[],bills:[],upcoming:[],reflections:[],defaultShared:true,forceError:null,seq:0,confirm:true,swController:false,zloans:{owedToYou:0,youOwe:0,count:0},zitems:[],zsaves:[]};
const ymNow=today.slice(0,7), ymNext=(()=>{const [y,m]=ymNow.split('-').map(Number);return m===12?(y+1)+'-01':y+'-'+String(m+1).padStart(2,'0');})();
const bv=o=>Object.assign({id:'b'+(++S.seq),kind:'bill',name:'B',amount:100,dueDay:20,remind:3,start:ymNow,months:0,payout:'',notes:'',shared:true,owner:'Ali',active:true,mine:true,status:'upcoming',nextMonth:ymNow,due:plus(10),daysToDue:10,unpaidMonths:1,paidThisMonth:false,payments:[]},o);
const totals=()=>{const a=S.bills.filter(b=>b.active&&b.status!=='done');return {overdue:a.filter(b=>b.status==='overdue').length,dueSoon:a.filter(b=>b.status==='soon').length,unpaidAmount:a.filter(b=>b.status!=='paid').reduce((s,b)=>s+b.amount*b.unpaidMonths,0),count:a.length};};
function server(b){
  if(b.action==='otp_request') return {ok:true};
  if(b.action==='otp_verify'){ if(b.code==='123456'){const t='TOKEN-'+(++S.n)+'-'.padEnd(30,'x'); S.tokens.add(t); return {ok:true,token:t,person:'Ali'};} return {ok:false,error:'bad'}; }
  if(!S.tokens.has(b.token)) return {ok:false,error:'Not authorised'};
  const list=()=>({ok:true,v:1,today,bills:S.bills,totals:totals(),defaultShared:S.defaultShared});
  switch(b.action||'save'){
    case 'config': return {ok:true,person:'Ali',currency:'PKR',categories:['Groceries 🛒','Snacks 🍫'],types:{'Groceries 🛒':'Needs','Snacks 🍫':'Wants'},fixed:[],kakeiboTypes:['Needs','Wants','Culture','Extra','Savings'],payments:['Cash'],paymentGroups:{},paymentNotes:{},people:[{name:'Ali'}],funds:[],allowances:[],householdHistory:true,loansDefaultShared:true,limits:{}};
    case 'recent': return {ok:true,entries:[]};
    case 'funds_overview': return {ok:true,v:1,funds:[],totals:{count:0,balance:0,target:0,remaining:0,behind:0}};
    case 'bills_list': S.calls.push(b); if(S.forceError) return {ok:false,error:S.forceError}; return list();
    case 'upcoming': { const items=S.upcoming; return {ok:true,v:1,today,items,total:items.reduce((s,x)=>s+x.amount,0),horizon:30}; }
    case 'reflections_list': S.calls.push(b); return {ok:true,v:1,items:S.reflections};
    case 'bill_save': case 'bill_pay': case 'bill_unpay': case 'bill_delete': {
      S.calls.push(b); if(S.forceError) return {ok:false,error:S.forceError};
      if(b.action==='bill_save'){ if(b.id){ const x=S.bills.find(y=>y.id===b.id); Object.assign(x,{kind:b.kind,name:b.name,amount:b.amount,dueDay:b.dueDay,remind:b.remind,start:b.start||x.start,months:b.months||0,payout:b.payout||'',notes:b.notes||'',shared:!!b.shared,active:b.active!==false}); }
        else if(!S.bills.some(y=>y.id===b.cid)) S.bills.push(bv({id:b.cid,kind:b.kind,name:b.name,amount:b.amount,dueDay:b.dueDay,remind:b.remind,start:b.start||ymNow,months:b.months||0,payout:b.payout||'',notes:b.notes||'',shared:b.shared,paidCount:0,paidTotal:0,left:b.months||null,leftTotal:(b.months||0)*b.amount,payoutIn:null})); }
      if(b.action==='bill_pay'){ const x=S.bills.find(y=>y.id===b.id); x.payments.unshift({id:'pp'+(++S.seq),month:x.nextMonth,date:b.date,amount:x.amount,by:'Ali'}); x.status='paid'; x.unpaidMonths=0; x.nextMonth=ymNext; x.paidThisMonth=true; if(x.kind==='committee'){x.paidCount++;x.left--;x.leftTotal=x.left*x.amount;} }
      if(b.action==='bill_unpay'){ S.bills.forEach(x=>{ const p=x.payments.find(q=>q.id===b.id); if(p){x.payments=x.payments.filter(q=>q!==p); x.status='upcoming'; x.unpaidMonths=1; x.nextMonth=p.month;} }); }
      if(b.action==='bill_delete'){ S.bills=S.bills.filter(y=>y.id!==b.id); }
      return Object.assign(list(),{bill:null}); }
    case 'zakat_get': return {ok:true,v:1,today,settings:{standard:'silver',goldPrice:0,silverPrice:0,goldGrams:0,silverGrams:0,zakatDate:'',paidFrom:'',zakatFund:'',paidElsewhere:0,fundsOut:[]},items:S.zitems,funds:[],zakatFund:'',paidFrom:plus(-365),paidFromFund:0,result:{},history:[],loans:S.zloans,constants:{nisabSilverGrams:612.36,nisabGoldGrams:87.48,rate:0.025}};
    case 'zakat_save': { S.zsaves.push(b); S.zitems=(b.items||[]).map((x,i)=>Object.assign({id:x.id||'z'+i,by:'Ali'},x)); return server({action:'zakat_get',token:b.token}); }
  }
  return {ok:false,error:'Unknown action'};
}
const mockFetch=(url,opts)=>S.offline?Promise.reject(new TypeError('Failed to fetch')):Promise.resolve({text:()=>Promise.resolve(JSON.stringify(server(JSON.parse(opts.body))))});

function mkDom(url,idb){
  return new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
    w.fetch=mockFetch; w.__sw=new w.EventTarget(); w.__sw.controller=S.swController?{}:null; w.__sw.register=()=>Promise.resolve({}); Object.defineProperty(w.navigator,'serviceWorker',{value:w.__sw,configurable:true}); w.indexedDB=idb; w.IDBKeyRange=FDB.IDBKeyRange; w.confirm=()=>S.confirm; w.prompt=()=>'x';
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

  const sleep2=sleep;
  const openBills=async()=>{ d.querySelector('[data-tab=funds]').click(); await sleep(200); $('fsPick').value='__bills'; $('fsPick').dispatchEvent(new w.Event('change')); await until(()=>!$('bnBody').hidden&&$('bnBody').textContent.length>20); await sleep(100); };
  const cards=()=>Array.from(d.querySelectorAll('#bnBody [data-bn]')); const card=name=>cards().find(c=>c.querySelector('.fchead b').textContent===name);
  const click=sel=>{const e=d.querySelector(sel);e.click();}; const setv=(id,v)=>{$(id).value=v;$(id).dispatchEvent(new w.Event('input',{bubbles:true}));};
  const kpis=()=>Array.from(d.querySelectorAll('#bnBody .kpis > div')).map(x=>x.querySelector('small').textContent+' '+x.querySelector('b').textContent).join(' | ');
  const calls=()=>S.calls.filter(c=>c.action!=='bills_list'&&c.action!=='reflections_list');
  const isOpen=c=>c&&(c.textContent.includes('Months paid')||c.textContent.includes('ادا شدہ مہینے')); const openCard=async name=>{ if(!isOpen(card(name))){ card(name).querySelector('.fchead').click(); await sleep(70); } };

  // ===== the update notice =====
  ok($('updBanner').hidden===true,'no "new version" notice at the start');
  w.__sw.dispatchEvent(new w.Event('controllerchange')); await sleep(30); ok($('updBanner').hidden===true,'the first worker taking over (a fresh install) shows no notice');
  w.__sw.dispatchEvent(new w.Event('controllerchange')); await sleep(30);
  ok($('updBanner').hidden===false&&txt($('updBanner'))==='A new version of the app is ready. Reload'&&$('updBtn').tagName==='BUTTON','a later change of worker (a newer version arrived) shows "A new version of the app is ready." with a Reload button, and does not reload by itself');

  // ===== empty start =====
  await openBills();
  ok(Array.from($('fsPick').options).map(o=>o.textContent).includes('Bills and committees')&&$('fsBody').hidden&&$('zkBody').hidden&&$('lnBody').hidden&&!$('bnBody').hidden,'the Funds picker has "Bills and committees"; choosing it hides the fund, Zakat and Loans screens');
  ok(txt($('bnBody')).includes('Monthly bills and committee (savings circle) instalments.')&&txt($('bnBody')).includes('does not add an expense')&&txt($('bnBody')).includes('No bills or committees yet.')&&txt($('bnBody')).includes('Nothing is due in the next 30 days.')&&kpis()==='To pay this month PKR 0 | Late 0 | Due soon 0','empty: the explanation, "No bills or committees yet", nothing coming up, totals at zero');
  // ===== validation =====
  click('[data-bnadd]'); await sleep(50);
  ok(!!$('bnForm')&&$('bnFkind').value==='bill'&&$('bnFremind').value==='3'&&$('bnFshared').checked===true&&$('bnCom').hidden===true&&!$('bnFactive'),'Add opens a form: a bill, remind 3 days before, visible to everyone, the committee fields hidden, no "Active" box yet');
  click('[data-bnsave]'); ok($('bnFmsg').textContent==='Enter a name.','no name: "Enter a name."');
  setv('bnFname','Electricity'); click('[data-bnsave]'); ok($('bnFmsg').textContent==='Enter an amount.','no amount: "Enter an amount."');
  setv('bnFamount','8,500'); click('[data-bnsave]'); ok($('bnFmsg').textContent==='Enter a due day from 1 to 31.','no due day');
  setv('bnFday','32'); click('[data-bnsave]'); ok($('bnFmsg').textContent==='Enter a due day from 1 to 31.','a due day of 32 is refused');
  setv('bnFday','20'); setv('bnFremind','45'); click('[data-bnsave]'); ok($('bnFmsg').textContent==='Reminder days must be from 0 to 30.'&&calls().length===0,'45 reminder days is refused, and nothing has been sent for any of these');
  $('bnFkind').value='committee'; $('bnFkind').dispatchEvent(new w.Event('change',{bubbles:true})); setv('bnFremind','3');
  ok($('bnCom').hidden===false,'choosing Committee shows the months and payout fields');
  click('[data-bnsave]'); ok($('bnFmsg').textContent==='Choose the month a committee starts.','a committee needs a start month');
  setv('bnFstart',ymNow); click('[data-bnsave]'); ok($('bnFmsg').textContent==='Enter the number of months, 1 to 60.'&&calls().length===0,'and a number of months');
  $('bnFkind').value='bill'; $('bnFkind').dispatchEvent(new w.Event('change',{bubbles:true})); ok($('bnCom').hidden===true,'switching back to Bill hides them again');
  // ===== add a bill =====
  setv('bnFstart',''); setv('bnFnotes','LESCO'); click('[data-bnsave]'); await until(()=>calls().length===1); await sleep(250);
  const c1=calls()[0]; ok(c1.action==='bill_save'&&c1.kind==='bill'&&c1.name==='Electricity'&&c1.amount===8500&&c1.dueDay===20&&c1.remind===3&&c1.notes==='LESCO'&&c1.shared===true&&c1.id===undefined&&/^[A-Za-z0-9_-]{8,40}$/.test(c1.cid),'Save sends the bill: 8,500 (the comma is read), day 20, remind 3, the note, shared, and a client id (cid) so a retry cannot add it twice; no id (it is new)');
  ok(!$('bnForm')&&txt($('bnNote'))==='Saved.'&&cards().length===1&&!!card('Electricity')&&txt(card('Electricity').querySelector('.fchead')).includes('PKR 8,500'),'the form closes, says "Saved." and the bill is listed');
  // a committee
  click('[data-bnadd]'); await sleep(50); $('bnFkind').value='committee'; $('bnFkind').dispatchEvent(new w.Event('change',{bubbles:true})); setv('bnFname','Family committee'); setv('bnFamount','10000'); setv('bnFday','10'); setv('bnFstart',ymNow); setv('bnFmonths','6'); setv('bnFpayout',ymNext); $('bnFshared').checked=false; click('[data-bnsave]'); await until(()=>calls().length===2); await sleep(250);
  const c2=calls()[1]; ok(c2.kind==='committee'&&c2.months===6&&c2.start===ymNow&&c2.payout===ymNext&&c2.shared===false&&c2.cid!==c1.cid,'a committee is sent with its start month, 6 months, the payout month, private, and its own client id');
  ok(!!card('Family committee')&&/Committee/.test(txt(card('Family committee').querySelector('.meta')))&&txt(card('Family committee')).includes('Paid 0 of 6')&&txt(card('Family committee')).includes('6 left (PKR 60,000)'),'the committee card shows its type, "Paid 0 of 6" and "6 left (PKR 60,000)"');
  // ===== the card states =====
  S.bills=[bv({id:'x1',name:'Rent',amount:30000,dueDay:10,status:'overdue',due:plus(-5),daysToDue:-5,unpaidMonths:3}),
           bv({id:'x2',name:'Internet',amount:3000,dueDay:17,status:'soon',due:plus(2),daysToDue:2}),
           bv({id:'x3',name:'Gas',amount:900,status:'upcoming',due:plus(12),daysToDue:12}),
           bv({id:'x4',name:'Today bill',amount:50,status:'soon',due:plus(0),daysToDue:0}),
           bv({id:'x5',name:'Water',amount:700,status:'paid',due:plus(25),daysToDue:25,unpaidMonths:0,paidThisMonth:true,nextMonth:ymNext}),
           bv({id:'x6',name:'Old gym',amount:2000,active:false,status:'paused'}),
           bv({id:'x7',name:'Committee A',kind:'committee',amount:10000,months:6,start:ymNow,payout:ymNext,status:'paid',paidCount:2,paidTotal:20000,left:4,leftTotal:40000,payoutIn:1,unpaidMonths:0,nextMonth:ymNext,due:plus(20),daysToDue:20}),
           bv({id:'x8',name:'Done committee',kind:'committee',amount:1000,months:3,status:'done',paidCount:3,left:0,leftTotal:0,unpaidMonths:0,nextMonth:'',due:'',daysToDue:null}),
           bv({id:'x9',name:'Sara bill',amount:400,owner:'Sara',mine:false,status:'upcoming',due:plus(9),daysToDue:9})];
  S.upcoming=[{type:'recurring',name:'Netflix',amount:1500,due:plus(3),daysToDue:3,category:'Fun',payment:'Cash',person:'Ali'},{type:'bill',name:'Internet',amount:3000,due:plus(2),daysToDue:2,status:'soon',id:'x2'},{type:'committee',name:'Committee A',amount:10000,due:plus(20),daysToDue:20,status:'paid',id:'x7'}];
  d.querySelector('[data-tab=history]').click(); await sleep(100); await w.Core.kvDel('bills'); await w.Core.kvDel('upcoming'); await openBills(); await until(()=>!!card('Rent'));
  const badge=n=>txt(card(n).querySelector('.lnbadge'));
  ok(badge('Rent')==='Late by 5 days'&&/over/.test(card('Rent').querySelector('.lnbadge').className)&&!!card('Rent').querySelector('.fchead b.neg')&&txt(card('Rent')).includes('3 months unpaid'),'a late bill: "Late by 5 days" in red, and "3 months unpaid"');
  ok(badge('Internet')==='Due in 2 days'&&/soon/.test(card('Internet').querySelector('.lnbadge').className)&&badge('Gas')==='Due in 12 days'&&badge('Today bill')==='Due today','due soon (amber), due later, and due today');
  ok(badge('Water').startsWith('Paid')&&badge('Water').includes('next '+plus(25))&&/ok/.test(card('Water').querySelector('.lnbadge').className),'a paid bill: "Paid · next <date>" in green');
  ok(badge('Old gym')==='Paused'&&badge('Done committee')==='Finished'&&txt(card('Committee A')).includes('Paid 2 of 6')&&txt(card('Committee A')).includes('4 left (PKR 40,000)')&&txt(card('Committee A')).includes('Payout: '+ymNext),'paused and finished labels; a committee shows "Paid 2 of 6", "4 left (PKR 40,000)" and its payout month');
  ok(!!card('Committee A').querySelector('.bar')&&/33%/.test(txt(card('Committee A').querySelector('.bar'))),'the committee has a progress bar at 33%');
  ok(kpis()==='To pay this month PKR 94,350 | Late 1 | Due soon 2','the totals: 94,350 to pay (Rent 3 months x 30,000 and the others not yet paid), 1 late, 2 due soon');
  ok(!!card('Rent').querySelector('[data-bnpay]')&&!!card('Internet').querySelector('[data-bnpay]')&&!card('Water').querySelector('[data-bnpay]')&&!card('Old gym').querySelector('[data-bnpay]')&&!card('Done committee').querySelector('[data-bnpay]')&&!card('Committee A').querySelector('[data-bnpay]'),'the Paid button is on every bill that can be paid, and not on paid, paused or finished ones');
  // the upcoming list
  ok(txt($('bnBody')).includes('Coming up in the next 30 days')&&txt($('bnBody')).includes('Netflix · PKR 1,500')&&/Netflix · PKR 1,500\d{4}-\d\d-\d\d · Due in 3 days · Recurring expense/.test(txt($('bnBody')))&&txt($('bnBody')).includes('Committee A · PKR 10,000')&&txt($('bnBody')).includes('Total: PKR 14,500'),'the coming-up list shows the recurring expense (marked "Recurring expense"), the bill, the committee and the total');
  ok(txt($('bnBody')).indexOf('Coming up')>txt($('bnBody')).indexOf('Sara bill'),'the coming-up list is below the bills');
  // ===== pay =====
  const nBefore=calls().length; card('Internet').querySelector('[data-bnpay]').click(); await until(()=>calls().length===nBefore+1); await sleep(250);
  const cp=calls()[nBefore]; ok(cp.action==='bill_pay'&&cp.id==='x2'&&cp.date===today,'Paid sends the bill id and today\'s date (the amount and month are the bill\'s own)');
  ok(txt($('bnNote'))==='Marked paid for '+ymNow+'.'&&badge('Internet').startsWith('Paid')&&!card('Internet').querySelector('[data-bnpay]'),'it says which month was marked paid; the card turns Paid and loses its button');
  await openCard('Internet'); ok(txt(card('Internet')).includes(ymNow+' · PKR 3,000')&&txt(card('Internet')).includes(today+' · Ali')&&!!card('Internet').querySelector('[data-bnunpay]'),'open the card: the month paid, the amount, the date and who marked it, with Remove');
  S.confirm=false; card('Internet').querySelector('[data-bnunpay]').click(); await sleep(120); ok(calls().length===nBefore+1,'Remove asks first: cancelling sends nothing');
  S.confirm=true; card('Internet').querySelector('[data-bnunpay]').click(); await until(()=>calls().length===nBefore+2); await sleep(250); ok(calls()[nBefore+1].action==='bill_unpay'&&!card('Internet').querySelector('[data-bnunpay]')&&!!card('Internet').querySelector('[data-bnpay]'),'confirming takes it back, and the Paid button returns');
  // ===== someone else\'s bill =====
  await openCard('Sara bill'); ok(txt(card('Sara bill')).includes('Added by Sara')&&!card('Sara bill').querySelector('[data-bnedit]')&&!card('Sara bill').querySelector('[data-bndel]')&&!!card('Sara bill').querySelector('[data-bnpay]'),'someone else\'s shared bill: "Added by Sara", no Change or Delete, but you can still mark it Paid');
  // ===== edit and delete =====
  await openCard('Gas'); card('Gas').querySelector('[data-bnedit]').click(); await sleep(60);
  ok($('bnFname').value==='Gas'&&$('bnFamount').value==='900'&&$('bnFday').value==='20'&&$('bnFremind').value==='3'&&$('bnFshared').checked===true&&$('bnFactive').checked===true,'Change fills the form, and shows the Active box');
  setv('bnFamount','1,200'); $('bnFactive').checked=false; const n3=calls().length; click('[data-bnsave]'); await until(()=>calls().length===n3+1); await sleep(250);
  ok(calls()[n3].id==='x3'&&calls()[n3].amount===1200&&calls()[n3].active===false&&calls()[n3].cid===undefined,'saving a change sends the id, the new amount and Active off (no client id)');
  await openCard('Gas'); S.confirm=false; card('Gas').querySelector('[data-bndel]').click(); await sleep(120); ok(!!card('Gas')&&calls().length===n3+1,'Delete asks first: cancelling keeps it and sends nothing');
  S.confirm=true; card('Gas').querySelector('[data-bndel]').click(); await until(()=>calls().length===n3+2); await sleep(250); ok(!card('Gas')&&calls()[n3+1].action==='bill_delete','confirming deletes it');
  // ===== errors and offline =====
  S.forceError='Not your bill'; const n4=calls().length; await openCard('Rent'); card('Rent').querySelector('[data-bnpay]').click(); await until(()=>calls().length===n4+1); await sleep(150);
  ok(txt($('bnNote'))==='Only the person who added a bill can change it'&&$('bnNote').className==='err','an error from the script is shown in words'); S.forceError=null;
  S.offline=true; card('Rent').querySelector('[data-bnpay]').click(); await sleep(150); ok(txt($('bnNote'))==='You need to be online to do this.'&&calls().length===n4+1,'offline: Paid says "You need to be online to do this." and sends nothing');
  d.querySelector('[data-tab=history]').click(); await sleep(100); await openBills(); ok(!!card('Rent')&&txt($('bnBody')).includes('Coming up in the next 30 days'),'offline: the bills and the coming-up list still show from the last time'); S.offline=false;

  // ===== past reflections =====
  S.reflections=[{date:'2026-06-14',kind:'Weekly',label:'Week 24',q1:'Cooked at home',q2:'Takeaway',q3:'Plan the week',numbers:'Spent 7'},{date:'2026-05-30',kind:'Monthly',label:'May 2026',q1:'Saved more',q2:'',q3:'<b>Walk</b>',numbers:'Spent 10'}];
  d.querySelector('[data-tab=reflect]').click(); await sleep(150); ok($('refPast').open===false&&txt($('refPast').querySelector('summary'))==='Past reflections','Reflect tab: a closed "Past reflections" section');
  $('refPast').open=true; $('refPast').dispatchEvent(new w.Event('toggle')); await until(()=>$('refPastBody').querySelectorAll('.fundcard').length===2); await sleep(100);
  const rc=$('refPastBody').querySelectorAll('.fundcard'); ok(rc.length===2&&txt(rc[0]).includes('Week 24')&&txt(rc[0]).includes('2026-06-14')&&txt(rc[0]).includes('Cooked at home')&&txt(rc[0]).includes('Takeaway')&&txt(rc[0]).includes('Spent 7'),'opening it lists your reflections, newest first, with the answers and the numbers of that day');
  ok(txt(rc[1]).includes('May 2026')&&rc[1].innerHTML.includes('&lt;b&gt;Walk&lt;/b&gt;')&&rc[1].querySelectorAll('.meta > b').length===2,'text that looks like HTML is shown as text, and an empty answer is skipped (2 of the 3 questions)');
  S.offline=true; $('refPast').open=false; $('refPastBody').innerHTML=''; $('refPast').open=true; $('refPast').dispatchEvent(new w.Event('toggle')); await until(()=>$('refPastBody').querySelectorAll('.fundcard').length===2); ok(true,'offline: the last list is shown from the saved copy'); S.offline=false;

  // ===== Zakat from loans =====
  const openZ=async()=>{ d.querySelector('[data-tab=funds]').click(); await sleep(150); await w.Core.kvDel('zakat'); $('fsPick').value='__zakat'; $('fsPick').dispatchEvent(new w.Event('change')); await until(()=>!$('zkBody').hidden&&!!$('zkResult')); await sleep(200); };
  await openZ(); ok(!$('zkLoanAsset')&&!$('zkLoanDebt')&&!txt($('zkBody')).includes('From your Loans'),'with no open loans there is no "From your Loans" block');
  S.zloans={owedToYou:40000,youOwe:20000,count:2}; await openZ();
  ok(txt($('zkBody')).includes('From your Loans')&&txt($('zkBody')).includes('Owed to you: PKR 40,000')&&txt($('zkBody')).includes('You owe: PKR 20,000')&&!!$('zkLoanAsset')&&!!$('zkLoanDebt')&&txt($('zkBody')).includes('ask a scholar'),'with loans: the block shows what is owed to you and what you owe, each with an Add button, and says it is your choice');
  ok(!txt($('zkItems')).includes('Loans I gave'),'nothing is added until you tap');
  $('zkLoanAsset').click(); await sleep(60);
  ok(txt($('zkItems')).includes('Loans I gave (owed to me)')&&txt($('zkItems')).includes('PKR 40,000')&&txt($('zkMsg')).includes('Added. Tap Save to keep it.'),'Add as asset puts "Loans I gave (owed to me)" 40,000 into your assets and says to tap Save');
  $('zkLoanDebt').click(); await sleep(60); ok(txt($('zkItems')).includes('Loans I took (I owe)')&&txt($('zkItems')).includes('PKR 20,000'),'Add as debt puts "Loans I took (I owe)" 20,000 into your debts');
  S.zloans.owedToYou=35000; w.Core.kvDel('zakat'); $('zkLoanAsset').click(); await sleep(60); ok(txt($('zkItems')).includes('Loans I gave (owed to me)')&&(txt($('zkItems')).match(/Loans I gave/g)||[]).length===1,'tapping again does not add a second line (the same line is updated)');
  $('zkSave').click(); await until(()=>S.zsaves.length===1); await sleep(200);
  const zs=S.zsaves[0]; const ia=(zs.items||[]).find(x=>x.description==='Loans I gave (owed to me)'), idb2=(zs.items||[]).find(x=>x.description==='Loans I took (I owe)');
  ok(!!ia&&ia.type==='asset'&&ia.group==='Money owed to you'&&ia.amount===40000&&!!idb2&&idb2.type==='debt'&&idb2.group==='Debts due'&&idb2.amount===20000,'Save sends them as an asset (Money owed to you) and a debt (Debts due) with the amounts that were added');
  // ===== Urdu =====
  await sleep(300); $('langBtn').click(); await until(()=>d.documentElement.dir==='rtl'); await sleep(300);
  d.querySelector('[data-tab=funds]').click(); await sleep(100); $('fsPick').value='__bills'; $('fsPick').dispatchEvent(new w.Event('change')); await until(()=>!$('bnBody').hidden&&$('bnBody').textContent.length>20); await sleep(150);
  ok(txt($('bnBody')).includes('بل اور کمیٹیاں')&&txt($('bnBody')).includes('اس مہینے ادا کرنا ہے')&&txt(card('Rent').querySelector('.lnbadge'))==='5 دن کی تاخیر'&&!!card('Rent').querySelector('[data-bnpay]')&&card('Rent').querySelector('[data-bnpay]').textContent==='ادا ہو گیا','in Urdu: the title, the totals, "5 دن کی تاخیر" and the "ادا ہو گیا" button');
  d.querySelector('[data-bnadd]').click(); await sleep(60); ok(d.querySelector('label[for=bnFname]').textContent==='نام'&&d.querySelector('[data-bnsave]').textContent==='محفوظ کریں','and the form is in Urdu');
  w.__sw.dispatchEvent(new w.Event('controllerchange')); await sleep(30); ok(txt($('updBanner')).includes('ایپ کا نیا ورژن تیار ہے۔'),'the update notice is in Urdu too');
  const keysIn=(t,re)=>{const s=new Set();let m;while((m=re.exec(t)))s.add(m[1]);return s;};
  const used=new Set([...keysIn(appjs,/\bt\('([A-Za-z0-9_.]+)'/g),...keysIn(indexHtml,/data-i18n(?:-html|-ph)?="([^"]+)"/g)].filter(k=>!k.endsWith('.')));
  ['bn.kind.bill','bn.kind.committee'].forEach(k=>used.add(k));
  const EN=w.I18N.STR.en, UR=w.I18N.STR.ur; const miss=[...used].filter(k=>EN[k]===undefined||UR[k]===undefined);
  ok(miss.length===0,'every text the app uses exists in English and Urdu ('+used.size+' keys)'+(miss.length?' MISSING '+miss:''));
  const ph=s=>(s.match(/\{(\w+)\}/g)||[]).sort().join(); ok(Object.keys(EN).every(k=>UR[k]===undefined||ph(EN[k])===ph(UR[k])),'placeholders match between the two languages');
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed'); process.exit(0);
})();
