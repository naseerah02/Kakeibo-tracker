// App test: moving money between funds (the transfer screen, retry-safe ids, undo, errors, History labels).
const {JSDOM}=require('jsdom'); const fs=require('fs'), path=require('path'); const FDB=require('fake-indexeddb'); const {webcrypto}=require('crypto');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..'); const dir=path.join(ROOT,'offline-app')+path.sep;
const rd=f=>fs.readFileSync(dir+f,'utf8'); const core=rd('core.js'), appjs=rd('app.js'), i18n=rd('i18n.js'), voice=rd('voice.js'), expjs=rd('export.js'), indexHtml=rd('index.html');
const html=indexHtml.replace('<script src="export.js"></script>','<script>'+expjs+'</script>').replace('<script src="voice.js"></script>','<script>'+voice+'</script>').replace('<script src="i18n.js"></script>','<script>'+i18n+'</script>').replace('<script src="core.js"></script>','<script>'+core+'</script>').replace('<script src="app.js"></script>','<script>'+appjs+'</script>');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=3000){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true;}catch(e){}await sleep(25);}return false;}
const pad=n=>String(n).padStart(2,'0'); const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const now=new Date(); const today=iso(now); const plus=n=>iso(new Date(now.getFullYear(),now.getMonth(),now.getDate()+n));
const API='https://script.google.com/macros/s/AKX/exec';

const S={offline:false,tokens:new Set(),n:0,calls:[],transfers:[],forceError:null,seq:0,bal:{Zakat:10000,Hajj:2000,Qurbani:0},recent:[]};
const FUNDS=['Zakat','Hajj','Qurbani'].map((n,i)=>({name:n,category:n+' '+['🤲','🕋','🐐'][i],slot:i+1}));
const lst=()=>({ok:true,v:1,transfers:S.transfers.slice().reverse(),balances:Object.keys(S.bal).map(n=>({name:n,balance:S.bal[n]})),from:'',to:''});
function server(b){
  if(b.action==='otp_request') return {ok:true};
  if(b.action==='otp_verify'){ if(b.code==='123456'){const t='TOKEN-'+(++S.n)+'-'.padEnd(30,'x'); S.tokens.add(t); return {ok:true,token:t,person:'Ali'};} return {ok:false,error:'bad'}; }
  if(!S.tokens.has(b.token)) return {ok:false,error:'Not authorised'};
  switch(b.action||'save'){
    case 'config': return {ok:true,person:'Ali',currency:'PKR',categories:['Groceries 🛒','Snacks 🍫'],types:{'Groceries 🛒':'Needs','Snacks 🍫':'Wants'},fixed:[],kakeiboTypes:['Needs','Wants','Culture','Extra','Savings'],payments:['Cash'],paymentGroups:{},paymentNotes:{},people:[{name:'Ali'}],funds:FUNDS,allowances:[],householdHistory:true,loansDefaultShared:true,limits:{}};
    case 'recent': return {ok:true,entries:S.recent};
    case 'funds_overview': return {ok:true,v:1,funds:[],totals:{count:0,balance:0,target:0,remaining:0,behind:0}};
    case 'fund_transfers': S.calls.push(b); return lst();
    case 'fund_transfer': {
      S.calls.push(b); if(S.forceError) return {ok:false,error:S.forceError};
      if(S.transfers.some(t=>t.cid===b.cid)) return Object.assign(lst(),{duplicate:true});
      if(b.from===b.to) return {ok:false,error:'Choose two different funds'};
      if(S.bal[b.from]<b.amount) return {ok:false,error:'Not enough in the fund',balance:S.bal[b.from]};
      S.bal[b.from]-=b.amount; S.bal[b.to]+=b.amount; S.transfers.push({cid:b.cid,date:b.date,time:'10:00',amount:b.amount,by:'Ali',from:b.from,to:b.to,note:b.note||'',mine:true});
      return lst(); }
    case 'fund_transfer_undo': { S.calls.push(b); const t=S.transfers.find(x=>x.cid===b.cid); if(!t) return {ok:false,error:'Transfer not found'}; S.bal[t.from]+=t.amount; S.bal[t.to]-=t.amount; S.transfers=S.transfers.filter(x=>x!==t); return lst(); }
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
  const money=n=>'PKR '+Math.round(n).toLocaleString('en-US');
  const txtOf=el=>el.textContent.replace(/\s+/g,' ').trim();
  const openTr=async()=>{ d.querySelector('[data-tab=funds]').click(); await sleep(200); $('fsPick').value='__transfer'; $('fsPick').dispatchEvent(new w.Event('change')); await until(()=>!$('trBody').hidden&&$('trFrom')); await sleep(150); };
  const setv=(id,v)=>{$(id).value=v;$(id).dispatchEvent(new w.Event('change',{bubbles:true}));};
  const trCalls=()=>S.calls.filter(c=>c.action==='fund_transfer');
  const save=()=>$('trBody').querySelector('[data-trsave]').click();

  await openTr();
  ok(Array.from($('fsPick').options).map(o=>o.textContent).includes('Move money between funds')&&$('fsBody').hidden&&!$('trBody').hidden,'the Funds picker has "Move money between funds"; choosing it shows the transfer screen only');
  ok(Array.from($('trFrom').options).map(o=>o.textContent).join('|')==='|Zakat (PKR 10,000)|Hajj (PKR 2,000)|Qurbani (PKR 0)','"From fund" lists every fund with what it holds');
  ok($('trDate').value===today&&txtOf($('trBody')).includes('No transfers yet.'),'the date starts at today and the list is empty');
  save(); await sleep(60); ok($('trFmsg').textContent==='Choose both funds.'&&trCalls().length===0,'saving with no funds chosen says so and sends nothing');
  setv('trFrom','Zakat'); ok(!Array.from($('trTo').options).some(o=>o.value==='Zakat'),'the To list leaves out the From fund');
  setv('trTo','Hajj'); save(); await sleep(60); ok($('trFmsg').textContent==='Enter an amount above zero.'&&trCalls().length===0,'no amount: refused on the phone');
  $('trAmount').value='99,999'; save(); await until(()=>trCalls().length===1);
  await until(()=>$('trNote')&&txtOf($('trNote')).includes('Not enough')); ok(txtOf($('trNote'))==='Not enough money in that fund'&&$('trFrom').value==='Zakat'&&$('trTo').value==='Hajj'&&$('trAmount').value==='99,999','too much: the server refusal is shown in plain words and the form keeps what was typed');
  const cid1=trCalls()[0].cid; ok(/^[A-Za-z0-9_-]{6,40}$/.test(cid1)&&trCalls()[0].amount===99999&&trCalls()[0].date===today,'the request carries a clean client id, the amount as a number (commas removed) and the date');
  $('trAmount').value='3,000'; $('trNote').value='Hajj top-up'; save(); await until(()=>trCalls().length===2&&S.transfers.length===1);
  ok(trCalls()[1].cid===cid1&&trCalls()[1].from==='Zakat'&&trCalls()[1].to==='Hajj'&&trCalls()[1].amount===3000&&trCalls()[1].note==='Hajj top-up','after a refusal the retry uses the SAME id (so a double tap can never move the money twice)');
  await until(()=>/PKR 3,000 moved/.test(txtOf($('trBody')))); await sleep(150);
  ok(/PKR 3,000 moved from Zakat to Hajj\./.test(txtOf($('trBody'))),'the confirmation says what moved');
  ok(Array.from($('trFrom').options).map(o=>o.textContent).join('|')==='|Zakat (PKR 7,000)|Hajj (PKR 5,000)|Qurbani (PKR 0)','the balances in the pickers are updated');
  ok($('trFrom').value===''&&$('trAmount').value==='','the form is cleared for the next transfer');
  const rowT=Array.from(d.querySelectorAll('#trBody .qrow'))[0]; ok(rowT&&/PKR 3,000/.test(txtOf(rowT))&&txtOf(rowT).includes('Zakat')&&txtOf(rowT).includes('Hajj')&&txtOf(rowT).includes('You')&&txtOf(rowT).includes('Hajj top-up')&&rowT.querySelector('[data-trundo]'),'the list shows it with who made it, the note and an Undo button (it is mine)');
  setv('trFrom','Hajj'); setv('trTo','Qurbani'); $('trAmount').value='500'; save(); await until(()=>trCalls().length===3); ok(trCalls()[2].cid!==cid1,'the next transfer has a different id');
  await until(()=>S.transfers.length===2); await sleep(250);
  w.confirm=()=>false; d.querySelector('[data-trundo="'+cid1+'"]').click(); await sleep(100); ok(S.calls.filter(c=>c.action==='fund_transfer_undo').length===0,'Undo asks first; saying no does nothing');
  w.confirm=()=>true; d.querySelector('[data-trundo="'+cid1+'"]').click(); await until(()=>S.calls.some(c=>c.action==='fund_transfer_undo')); await until(()=>S.transfers.length===1); await sleep(300);
  ok(txtOf($('trBody')).includes('Transfer undone')&&S.bal.Zakat===10000&&!d.querySelector('[data-trundo="'+cid1+'"]'),'undo: the money goes back and the transfer leaves the list');
  S.offline=true; setv('trFrom','Zakat'); setv('trTo','Hajj'); $('trAmount').value='10'; const n0=trCalls().length; save(); await sleep(150);
  ok(txtOf($('trNote'))==='Moving money needs an internet connection. Nothing was moved; try again when you are online.'&&trCalls().length===n0&&S.transfers.length===1,'offline: it says so, sends nothing and queues nothing'); S.offline=false;
  $('fsPick').value='__all'; $('fsPick').dispatchEvent(new w.Event('change')); await until(()=>!$('fsBody').hidden&&$('fsBody').querySelector('[data-fstr]'));
  d.querySelector('#fsBody [data-fstr]').click(); await until(()=>!$('trBody').hidden&&$('trFrom')); await sleep(150); ok($('fsPick').value==='__transfer'&&$('trFrom').value==='','"Move money" on the all-funds view opens the screen with nothing chosen');
  S.recent=[{id:'tr-x-o',date:today,time:'10:00',category:'Zakat 🤲',amount:-500,payment:'Fund transfer',remarks:'Transfer to Hajj',deposit:true,transfer:true,person:'Ali',mine:true},{id:'e1',date:today,time:'09:00',category:'Groceries 🛒',amount:200,payment:'Cash',remarks:'',deposit:false,transfer:false,person:'Ali',mine:true}];
  d.querySelector('[data-tab=history]').click(); await until(()=>d.querySelectorAll('#histList .qrow').length>=2); await sleep(100);
  const hr=Array.from(d.querySelectorAll('#histList .qrow')); const tr=hr.find(r=>r.textContent.includes('Transfer to Hajj')), nr=hr.find(r=>r.textContent.includes('Groceries'));
  ok(tr&&!tr.querySelector('button')&&nr&&nr.querySelector('[data-act=edit]')&&nr.querySelector('[data-act=del]'),'History: a transfer row has no Edit or Delete; an ordinary entry still has both');
  ok(['xf.pick','xf.title','xf.save','xf.undo','xf.done','err.Not enough in the fund','err.Part of a fund transfer','err.Choose two different funds'].every(k=>w.I18N.has(k)),'the new texts exist');
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed'); process.exit(0);
})();
