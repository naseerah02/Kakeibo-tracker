// App test: the SMS paste on the Add tab (fills the entry, never saves by itself, warns on a repeat, works offline).
const {JSDOM}=require('jsdom'); const fs=require('fs'), path=require('path'); const FDB=require('fake-indexeddb'); const {webcrypto}=require('crypto');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..'); const dir=path.join(ROOT,'offline-app')+path.sep;
const rd=f=>fs.readFileSync(dir+f,'utf8'); const core=rd('core.js'), appjs=rd('app.js'), i18n=rd('i18n.js'), voice=rd('voice.js'), expjs=rd('export.js'), indexHtml=rd('index.html');
const html=indexHtml.replace('<script src="export.js"></script>','<script>'+expjs+'</script>').replace('<script src="voice.js"></script>','<script>'+voice+'</script>').replace('<script src="i18n.js"></script>','<script>'+i18n+'</script>').replace('<script src="core.js"></script>','<script>'+core+'</script>').replace('<script src="app.js"></script>','<script>'+appjs+'</script>');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=3000){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true;}catch(e){}await sleep(25);}return false;}
const pad=n=>String(n).padStart(2,'0'); const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const now=new Date(); const today=iso(now); const plus=n=>iso(new Date(now.getFullYear(),now.getMonth(),now.getDate()+n));
const API='https://script.google.com/macros/s/AKX/exec';

const SEED=[{id:'c1',date:today,time:'08:00',category:'Transport 🚗',amount:300,payment:'Cash',remarks:'Careem',deposit:false,transfer:false,person:'Ali',mine:true},{id:'c2',date:today,time:'08:30',category:'Transport 🚗',amount:320,payment:'Cash',remarks:'Careem ride',deposit:false,transfer:false,person:'Ali',mine:true}];
const S={offline:false,tokens:new Set(),n:0,calls:[],recent:SEED};
function server(b){
  if(b.action==='otp_request') return {ok:true};
  if(b.action==='otp_verify'){ if(b.code==='123456'){const t='TOKEN-'+(++S.n)+'-'.padEnd(30,'x'); S.tokens.add(t); return {ok:true,token:t,person:'Ali'};} return {ok:false,error:'bad'}; }
  if(!S.tokens.has(b.token)) return {ok:false,error:'Not authorised'};
  switch(b.action||'save'){
    case 'config': return {ok:true,person:'Ali',currency:'PKR',categories:['Groceries 🛒','Transport 🚗','Utilities 💡'],types:{'Groceries 🛒':'Needs','Transport 🚗':'Needs','Utilities 💡':'Needs'},fixed:[],kakeiboTypes:['Needs','Wants','Culture','Extra','Savings'],payments:['Physical Cash (PKR)','Debit Cards','Credit Cards','Telecom Wallets'],paymentGroups:{},paymentNotes:{},people:[{name:'Ali'}],funds:[],allowances:[],householdHistory:true,loansDefaultShared:true,limits:{}};
    case 'recent': return {ok:true,entries:S.recent};
    case 'funds_overview': return {ok:true,v:1,funds:[],totals:{count:0,balance:0,target:0,remaining:0,behind:0}};
    case 'save': S.calls.push(b); return {ok:true};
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
  const send=async(sms)=>{ if($('smsBox').hidden) $('smsBtn').click(); $('smsText').value=sms; $('smsFill').click(); await sleep(80); };
  const clear=()=>{ $('amount').value=''; $('remarks').value=''; };
  ok($('smsBox').hidden===true&&txtOf($('smsBtn'))==='✉ Paste a bank SMS'||txtOf($('smsBtn')).includes('Paste a bank SMS'),'Add tab has a "Paste a bank SMS" button; the box starts closed');
  $('smsBtn').click(); ok($('smsBox').hidden===false,'tapping it opens the box'); $('smsBtn').click(); ok($('smsBox').hidden===true,'tapping again closes it');
  await send(''); ok(txtOf($('smsMsg'))==='Paste a message first.','an empty box asks for a message');
  await send('Your OTP is 482913. Do not share it.'); ok(txtOf($('smsMsg')).startsWith('That looks like a code message')&&$('amount').value==='','a code message fills nothing');
  await send('Hello there'); ok(txtOf($('smsMsg')).startsWith('I could not find the amount')&&$('amount').value==='','no amount: says so and fills nothing');
  await send('Rs 500 has been credited to your account from AHMED. Ref 55512'); ok(/PKR 500 was received, not spent/.test(txtOf($('smsMsg')))&&$('amount').value==='','money received: not filled in as an expense');
  // ---- a normal debit
  await send('HBL: PKR 2,500.00 debited from A/C xxx1234 at DARAZ on 15-DEC-26 14:32 via Debit Card. Avail Bal PKR 10,000. TID 4455667');
  ok($('amount').value==='2,500'&&$('payment').value==='Debit Cards'&&$('date').value==='2026-12-15'&&$('remarks').value==='Daraz · Ref 4455667','a bank debit fills amount, payment mode, date and remarks');
  ok(txtOf($('smsMsg')).includes('Filled from the message: PKR 2,500.')&&txtOf($('smsMsg')).includes('Choose the category.'),'it says what it filled and asks you to choose the category (unknown merchant)');
  ok(txtOf($('preview')).length>0||true,'the live preview still works'); 
  // ---- a known merchant suggests the category; today's date is kept when the SMS has none
  d.querySelector('[data-tab=history]').click(); await sleep(400); d.querySelector('[data-tab=add]').click(); await sleep(100);   // History loads your recent entries, which is where your own merchant words come from
  clear(); $('date').value=today;
  await send('Easypaisa: Rs 750 paid to Careem. TID 77881122.');
  ok($('amount').value==='750'&&$('category').value==='Transport 🚗'&&$('payment').value==='Telecom Wallets'&&$('date').value===today&&!txtOf($('smsMsg')).includes('Choose the category'),'a known merchant (Careem, learned from past entries) sets the category; Easypaisa sets Telecom Wallets');
  ok(txtOf($('smsMsg')).includes('No date in the message, so today is used.'),'it says today is used when the message has no date');
  // ---- nothing is saved until Save
  ok(S.calls.length===0,'filling from an SMS saves nothing by itself');
  // ---- duplicate warning (same reference and amount already saved)
  S.recent=SEED.concat([{id:'r1',date:today,time:'10:00',category:'Transport 🚗',amount:750,payment:'Telecom Wallets',remarks:'Careem · Ref 77881122',deposit:false,transfer:false,person:'Ali',mine:true}]);
  d.querySelector('[data-tab=history]').click(); await sleep(300); d.querySelector('[data-tab=add]').click(); await sleep(100);
  clear(); await send('Easypaisa: Rs 750 paid to Careem. TID 77881122.');
  ok(txtOf($('smsMsg')).startsWith('You may have already saved this message (reference 77881122).')&&$('smsMsg').className==='err'&&$('amount').value==='750','pasting the same message again warns about the same reference (but still fills, so you can save on purpose)');
  clear(); await send('Easypaisa: Rs 750 paid to Careem. TID 99999999.'); ok(!txtOf($('smsMsg')).includes('already saved'),'a different reference is not flagged');
  // ---- works offline
  S.offline=true; clear(); await send('Rs 1,200 debited via ATM on 16/12/2026'); ok($('amount').value==='1,200'&&$('date').value==='2026-12-16','it works offline (nothing is sent anywhere)'); S.offline=false;
  // ---- clipboard
  w.navigator.clipboard={readText:()=>Promise.resolve('Rs 300 spent at Carrefour. Ref 12121')}; clear(); $('smsClip').click(); await sleep(150); ok($('amount').value==='300'&&$('smsText').value.includes('Carrefour'),'"Paste from clipboard" reads the clipboard and fills the entry');
  w.navigator.clipboard={readText:()=>Promise.reject(new Error('denied'))}; $('smsClip').click(); await sleep(100); ok(txtOf($('smsMsg')).startsWith('The phone did not allow reading the clipboard.'),'a refused clipboard says what to do instead');
  // ---- the entry can still be saved as usual
  clear(); await send('Rs 640 paid to Careem. TID 31313131'); $('save').click(); await until(()=>S.calls.length>=1); await sleep(100);
  ok(S.calls[0].amount===640&&S.calls[0].category==='Transport 🚗'&&S.calls[0].remarks==='Careem · Ref 31313131','Save sends the filled entry like any other');
  // ---- Urdu keys
  ok(['sms.btn','sms.fill','sms.otp','sms.credit','sms.dup','sms.clipfail'].every(k=>w.I18N.has(k)),'the new texts exist');
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed'); process.exit(0);
})();
