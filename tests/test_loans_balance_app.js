// App test: 'Balance per person' (settle-up) on the Loans screen.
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
  const mk=(id,direction,person,amount,paid)=>({id,direction,person,amount,date:today,due:'',notes:'',shared:true,owner:'Ali',payments:paid?[{id:'p'+id,amount:paid,date:today,note:''}]:[]});
  S.loans=[mk('1','lent','Bilal',20000,5000),mk('2','borrowed','bilal',4000,0),mk('3','borrowed','Sara',7000,0),mk('4','lent','Zain',3000,3000),mk('5','lent','Hamza',2500,0)];
  await openLoans();
  const net=txt($('lnBody'));
  ok(net.includes('Balance per person')&&net.includes('Bilal owes you PKR 11,000')&&net.includes('You owe Sara PKR 7,000')&&net.includes('Hamza owes you PKR 2,500'),'open loans are added up per person (Bilal: 15,000 lent after repayment minus 4,000 borrowed, any capitals): '+net.slice(net.indexOf('Balance'),net.indexOf('Balance')+170));
  ok(!net.includes('Zain owes')&&!net.includes('You owe Zain'),'a settled loan leaves no balance');
  ok(net.indexOf('Bilal owes')<net.indexOf('Sara PKR')&&net.indexOf('You owe Sara')<net.indexOf('Hamza owes'),'the biggest balance comes first');
  w.close();
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
  process.exit(results.every(Boolean)?0:1);
})();