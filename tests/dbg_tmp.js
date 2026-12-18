// App test: receipt photos (attach on the Add tab, queued behind their entry, offline, refusals, History view / add / remove).
const {JSDOM}=require('jsdom'); const fs=require('fs'), path=require('path'); const FDB=require('fake-indexeddb'); const {webcrypto}=require('crypto');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..'); const dir=path.join(ROOT,'offline-app')+path.sep;
const rd=f=>fs.readFileSync(dir+f,'utf8'); const core=rd('core.js'), appjs=rd('app.js'), i18n=rd('i18n.js'), voice=rd('voice.js'), expjs=rd('export.js'), indexHtml=rd('index.html');
const html=indexHtml.replace('<script src="export.js"></script>','<script>'+expjs+'</script>').replace('<script src="voice.js"></script>','<script>'+voice+'</script>').replace('<script src="i18n.js"></script>','<script>'+i18n+'</script>').replace('<script src="core.js"></script>','<script>'+core+'</script>').replace('<script src="app.js"></script>','<script>'+appjs+'</script>');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=3000){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true;}catch(e){}await sleep(25);}return false;}
const pad=n=>String(n).padStart(2,'0'); const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const now=new Date(); const today=iso(now); const plus=n=>iso(new Date(now.getFullYear(),now.getMonth(),now.getDate()+n));
const API='https://script.google.com/macros/s/AKX/exec';

const S={offline:false,tokens:new Set(),n:0,calls:[],saved:[],receipts:{},recentSeed:[{id:'h1',date:today,time:'09:00',category:'Groceries 🛒',amount:200,payment:'Cash',remarks:'',deposit:false,transfer:false,receipt:true,person:'Ali',mine:true},{id:'h2',date:today,time:'09:30',category:'Groceries 🛒',amount:300,payment:'Cash',remarks:'',deposit:false,transfer:false,receipt:false,person:'Ali',mine:true},{id:'h3',date:today,time:'10:00',category:'Groceries 🛒',amount:-50,payment:'Fund transfer',remarks:'Transfer to X',deposit:true,transfer:true,receipt:false,person:'Ali',mine:true}],forceRcError:null};
S.receipts.h1={mime:'image/jpeg',data:Buffer.from([1,2,3,4]).toString('base64')};
function server(b){
  if(b.action==='otp_request') return {ok:true};
  if(b.action==='otp_verify'){ if(b.code==='123456'){const t='TOKEN-'+(++S.n)+'-'.padEnd(30,'x'); S.tokens.add(t); return {ok:true,token:t,person:'Ali'};} return {ok:false,error:'bad'}; }
  if(!S.tokens.has(b.token)) return {ok:false,error:'Not authorised'};
  switch(b.action||'save'){
    case 'config': return {ok:true,person:'Ali',currency:'PKR',categories:['Groceries 🛒','Transport 🚗'],types:{'Groceries 🛒':'Needs','Transport 🚗':'Needs'},fixed:[],kakeiboTypes:['Needs','Wants','Culture','Extra','Savings'],payments:['Physical Cash (PKR)'],paymentGroups:{},paymentNotes:{},people:[{name:'Ali'}],funds:[],allowances:[],householdHistory:true,loansDefaultShared:true,limits:{}};
    case 'recent': return {ok:true,entries:S.recentSeed.concat(S.saved.map(s=>({id:s.id,date:s.date,time:s.time||'11:00',category:s.category,amount:s.amount,payment:s.payment,remarks:s.remarks||'',deposit:false,transfer:false,receipt:!!S.receipts[s.id],person:'Ali',mine:true})))};
    case 'funds_overview': return {ok:true,v:1,funds:[],totals:{count:0,balance:0,target:0,remaining:0,behind:0}};
    case 'save': S.calls.push({action:'save',id:b.id}); if(!S.saved.some(x=>x.id===b.id)) S.saved.push(b); return {ok:true};
    case 'receipt_upload': {
      S.calls.push({action:'receipt_upload',id:b.id,entryId:b.entryId,mime:b.mime,data:b.data});
      if(S.forceRcError) return {ok:false,error:S.forceRcError};
      if(!S.saved.some(x=>x.id===b.entryId)&&!S.recentSeed.some(x=>x.id===b.entryId)) return {ok:false,error:'Entry not found'};
      S.receipts[b.entryId]={mime:b.mime,data:b.data}; return {ok:true}; }
    case 'receipt_get': S.calls.push({action:'receipt_get',entryId:b.entryId}); return S.receipts[b.entryId]?Object.assign({ok:true},S.receipts[b.entryId]):{ok:false,error:'No receipt'};
    case 'receipt_delete': S.calls.push({action:'receipt_delete',entryId:b.entryId}); delete S.receipts[b.entryId]; return {ok:true};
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
  w.Image=function(){ const o=this; Object.defineProperty(o,'src',{set(){setTimeout(()=>o.onerror&&o.onerror(),0);}}); };   // no picture decoder here: the app then keeps the original (it is small)
  const bytes=n=>new Uint8Array(n).map((_,i)=>i%251);
  const pick=async(input,len,type='image/jpeg',name='r.jpg')=>{ const f=new w.File([bytes(len)],name,{type}); Object.defineProperty(input,'files',{value:[f],configurable:true}); input.dispatchEvent(new w.Event('change',{bubbles:true})); await sleep(150); return f; };
  const b64=len=>Buffer.from(bytes(len)).toString('base64');
  const callsOf=a=>S.calls.filter(c=>c.action===a);

  ok(!!$('rcBtn')&&txtOf($('rcBtn')).includes('Attach a receipt photo')&&$('rcClear').hidden===true,'the Add tab has "Attach a receipt photo"; no Remove button yet');
  // ---- bad files
  await pick($('rcFile'),100,'text/plain','a.txt'); ok(txtOf($('rcMsg'))==='Choose a picture file (a photo).'&&$('rcClear').hidden===true,'a file that is not a picture is refused');
  await pick($('rcFile'),2600000); ok(txtOf($('rcMsg')).startsWith('That picture is too large.')&&$('rcClear').hidden===true,'a picture over about 2.4 MB (when it cannot be shrunk) is refused');
  // ---- attach, then clear
  await pick($('rcFile'),3000); ok(txtOf($('rcMsg'))==='Photo attached (3 KB). It uploads after the entry is saved and synced.'&&$('rcClear').hidden===false&&txtOf($('rcBtn')).includes('Change the photo'),'a picture is attached and its size shown');
  $('rcClear').click(); ok($('rcClear').hidden===true&&$('rcMsg').textContent===''&&txtOf($('rcBtn')).includes('Attach a receipt photo'),'Remove photo clears it');
  // ---- save with a photo, online: entry first, then the receipt, same entry id
  await pick($('rcFile'),3000); $('amount').value='450'; $('amount').dispatchEvent(new w.Event('input',{bubbles:true})); $('remarks').value='Milk'; $('save').click();
  await until(()=>callsOf('receipt_upload').length===1); await sleep(200);
  const order=S.calls.filter(c=>c.action==='save'||c.action==='receipt_upload').map(c=>c.action).join();
  const up=callsOf('receipt_upload')[0]; ok(order==='save,receipt_upload'&&up.entryId===callsOf('save')[0].id&&up.mime==='image/jpeg'&&up.data===b64(3000),'the entry is saved first and then the photo, for the same entry id, with the same bytes');
  ok($('rcClear').hidden===true&&txtOf($('rcMsg'))===''&&S.receipts[up.entryId],'the Add tab is cleared for the next entry, and the server has the photo');
  // ---- offline: both wait, in order, and go when online
  S.offline=true; S.calls.length=0; await pick($('rcFile'),1500); $('amount').value='99'; $('amount').dispatchEvent(new w.Event('input',{bubbles:true})); $('save').click(); await sleep(300);
  const q=Array.from(d.querySelectorAll('#qlist .qrow')); ok(q.length===2&&txtOf(q[1]).includes('Receipt photo')&&txtOf(q[1]).includes('Photo, 1 KB')&&!txtOf(q[0]).includes('Receipt photo'),'offline, the entry and its photo both wait in the queue (the photo is listed as "Receipt photo")');
  ok($('qsum').textContent.includes('2'),'the queue count includes the photo');
  S.offline=false; $('syncBtn').click(); await until(()=>callsOf('receipt_upload').length===1); await sleep(300);
  ok(S.calls.map(c=>c.action).filter(a=>a!=='receipt_get').join()==='save,receipt_upload'&&$('queueBox').hidden===true,'back online: entry then photo go up, and the queue is empty');
  // ---- a permanent refusal is flagged, not retried forever
  S.calls.length=0; S.forceRcError='Receipt picture is too large'; await pick($('rcFile'),800); $('amount').value='12'; $('amount').dispatchEvent(new w.Event('input',{bubbles:true})); $('save').click();
  await until(()=>callsOf('receipt_upload').length>=1); await sleep(400);
  const failedRow=Array.from(d.querySelectorAll('#qlist .qrow')).find(r=>r.textContent.includes('Receipt photo')); ok(failedRow&&failedRow.textContent.includes('Not saved: The receipt picture is too large')&&failedRow.querySelector('[data-act=retry]'),'a refused photo is flagged "Not saved: The receipt picture is too large" with Retry and Delete, and the entry itself is saved');
  const n1=callsOf('receipt_upload').length; await sleep(200); d.querySelector('#syncBtn').click(); await sleep(400); ok(callsOf('receipt_upload').length===n1,'it is not sent again on every sync');
  failedRow.querySelector('[data-act=del]').click(); await sleep(400); console.log('DBG',$('queueBox').hidden,$('qsum').textContent,(await w.Core.qAll()).map(e=>e.kind+':'+e.failed)); S.forceRcError=null; ok($('queueBox').hidden===true,'Delete removes it from the queue');
  // ---- History
  d.querySelector('[data-tab=history]').click(); await until(()=>d.querySelectorAll('#histList .qrow').length>=3); await sleep(200);
  const row=id=>Array.from(d.querySelectorAll('#histList .qrow')).find(r=>r.querySelector('[data-id="'+id+'"]'));
  ok(row('h1').querySelector('[data-act=rcview]')&&!row('h1').querySelector('[data-act=rcadd]'),'History: an entry with a photo has "Receipt" (view)');
  ok(row('h2').querySelector('[data-act=rcadd]')&&!row('h2').querySelector('[data-act=rcview]'),'an entry without one has "Add receipt"');
  const trRow=Array.from(d.querySelectorAll('#histList .qrow')).find(r=>r.textContent.includes('Transfer to X')); ok(trRow&&!trRow.querySelector('[data-act^=rc]'),'a transfer row has no receipt button');
  // view
  S.calls.length=0; row('h1').querySelector('[data-act=rcview]').click(); await until(()=>!$('rcView').hidden&&$('rcImg').getAttribute('src')); ok($('rcImg').getAttribute('src')==='data:image/jpeg;base64,'+S.receipts.h1.data&&callsOf('receipt_get')[0].entryId==='h1','View opens the picture full screen (fetched on demand, not stored on the phone)');
  $('rcClose').click(); ok($('rcView').hidden===true&&!$('rcImg').getAttribute('src'),'Close hides it and drops the picture');
  S.offline=true; row('h1').querySelector('[data-act=rcview]').click(); await sleep(200); ok($('rcView').hidden===true&&txtOf($('histNote')).includes('needs an internet connection'),'offline: viewing says it needs the internet'); S.offline=false;
  // remove
  w.confirm=()=>false; row('h1').querySelector('[data-act=rcview]').click(); await until(()=>!$('rcView').hidden&&$('rcImg').getAttribute('src')); $('rcRemove').click(); await sleep(150); ok(callsOf('receipt_delete').length===0&&!$('rcView').hidden,'Remove asks first; saying no keeps it');
  w.confirm=()=>true; $('rcRemove').click(); await until(()=>callsOf('receipt_delete').length===1); await sleep(250);
  ok($('rcView').hidden===true&&!S.receipts.h1&&row('h1').querySelector('[data-act=rcadd]'),'removing deletes it and the row now offers "Add receipt"');
  // add later
  S.calls.length=0; row('h2').querySelector('[data-act=rcadd]').click(); await pick($('rcAddFile'),2000); await until(()=>callsOf('receipt_upload').length===1); await sleep(300);
  ok(callsOf('receipt_upload')[0].entryId==='h2'&&callsOf('receipt_upload')[0].data===b64(2000)&&S.receipts.h2,'Add receipt on an older entry uploads a photo for that entry');
  ok(['rc.btn','rc.view','rc.add','rc.remove','rc.confirm.remove','q.receipt','err.Receipt picture is too large'].every(k=>w.I18N.has(k)),'the new texts exist');
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed'); process.exit(0);
})();
