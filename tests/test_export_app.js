// App test: the export buttons (print / PDF, CSV, share) on each report, and the History "Export entries" range.
const {JSDOM}=require('jsdom'); const fs=require('fs'), path=require('path'); const FDB=require('fake-indexeddb'); const {webcrypto}=require('crypto');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..'); const dir=path.join(ROOT,'offline-app')+path.sep;
const rd=f=>fs.readFileSync(dir+f,'utf8'); const core=rd('core.js'), appjs=rd('app.js'), i18n=rd('i18n.js'), voice=rd('voice.js'), expjs=rd('export.js'), indexHtml=rd('index.html');
const html=indexHtml.replace('<script src="export.js"></script>','<script>'+expjs+'</script>').replace('<script src="voice.js"></script>','<script>'+voice+'</script>').replace('<script src="i18n.js"></script>','<script>'+i18n+'</script>').replace('<script src="core.js"></script>','<script>'+core+'</script>').replace('<script src="app.js"></script>','<script>'+appjs+'</script>');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=3000){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true;}catch(e){}await sleep(25);}return false;}
const pad=n=>String(n).padStart(2,'0'); const now=new Date(); const today=now.getFullYear()+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate()); const ym=today.slice(0,7), first=ym+'-01';
const API='https://script.google.com/macros/s/AKX/exec';
const S={offline:false,tokens:new Set(),n:0,hh:true,exportCalls:[],exportMode:'ok',prints:[],downloads:[],blobs:[],shared:[],canShare:true,shareErr:null};
const monthStats={period:'month',label:'October 2026',spent:5250,allowance:40000,remaining:34750,byType:{Needs:3000,Wants:1750,Culture:500,Extra:0},top:[],hasPlan:true,income:100000,goal:20000,leftAfterSpending:54750,fixedPaid:40000,savingsPaid:2000,count:12,byCategory:[{category:'Groceries 🛒',amount:3000}],daily:[{d:1,spent:100},{d:2,spent:0}],weeks:[{label:'1-7',spent:1000,allowance:9032}]};
const yearD=y=>({ok:true,v:1,year:y,months:[{month:y+'-01',hasPlan:true,income:100000,goal:20000,allowance:40000,spent:1500,fixedPaid:40000,savingsPaid:0,count:4,left:58500,variance:38500,goalMet:true,savingsRate:59},{month:y+'-02',hasPlan:true,income:100000,goal:20000,allowance:40000,spent:62500,fixedPaid:40000,savingsPaid:0,count:5,left:-2500,variance:-22500,goalMet:false,savingsRate:-3}],
  totals:{income:200000,spent:64000,fixedPaid:80000,savingsPaid:0,left:56000,goal:40000,savingsRate:28,monthsCounted:2,goalMonths:2,goalMet:1,overAllowance:1,avgSpent:32000,highest:{month:y+'-02',spent:62500},lowest:{month:y+'-01',spent:1500}},byType:{Needs:1000,Wants:63000,Culture:0,Extra:0},categories:[{category:'Food & Dining 🍔',amount:63000,pct:98,avg:31500}],people:[{person:'Sara',amount:63000}],payments:[{mode:'IBFT',amount:60000}],payGroups:[{group:'Bank Transfers & Rails',amount:60000}],biggest:null,funds:[],prev:null});
const stmt=n=>({ok:true,v:2,fund:{name:n,category:'Zakat 🤲',opening:6000,collectedToDate:22000,spentToDate:10700,balance:11300,ledgerStart:'2025-10',basis:'collected',counted:22000,target:40000,targetDate:'2026-12-01',status:'behind',progress:55,remaining:18000,needed:3000,planned:2000,daysLeft:100},months:[{month:'2025-10',collected:4000,spent:0,balance:10000,deposits:4000}],deposits:[{date:'2026-01-10',time:'08:00',amount:4000,person:'Naseer',payment:'IBFT',remarks:'Monthly collection',counted:true}],depositCount:1,depositTotal:4000,dispersals:[],dispersalCount:0,dispersalTotal:0,earlierCount:0});
const over={ok:true,v:1,funds:[{name:'Zakat',category:'Zakat 🤲',balance:24000,collectedToDate:26000,spentToDate:2000,thisMonthCollected:2000,thisMonthSpent:0,basis:'collected',counted:26000,target:40000,targetDate:'2026-12-01',status:'behind',progress:65,remaining:14000,needed:2334,planned:2000,daysLeft:100}],totals:{count:1,balance:24000,target:40000,remaining:14000,behind:1}};
const zget=()=>({ok:true,v:1,today,settings:{standard:'silver',goldPrice:0,silverPrice:200,goldGrams:0,silverGrams:0,zakatDate:'',paidFrom:'',zakatFund:'Zakat',paidElsewhere:0,fundsOut:['Zakat']},items:[{id:'it1xxxxx',type:'asset',group:'Cash and bank',description:'Savings',amount:1000000,note:'',by:'Ali'}],funds:[{name:'Zakat',category:'Zakat 🤲',balance:24000}],zakatFund:'Zakat',paidFrom:today,paidFromFund:0,result:{},history:[],constants:{}});
const ENT=[{date:ym+'-02',time:'09:00',person:'Ali',category:'Snacks 🍫',type:'Wants',amount:120.5,payment:'Cash',remarks:'=HYPERLINK("http://x")',deposit:false,mine:true},{date:ym+'-03',time:'10:30',person:'Sara',category:'Zakat 🤲',type:'Savings',amount:1000,payment:'IBFT',remarks:'a, "quoted"',deposit:true,mine:false}];
function server(b){
  if(b.action==='otp_request') return {ok:true};
  if(b.action==='otp_verify'){ if(b.code==='123456'){const t='TOKEN-'+(++S.n)+'-'.padEnd(30,'x'); S.tokens.add(t); return {ok:true,token:t,person:'Ali'};} return {ok:false,error:'bad'}; }
  if(!S.tokens.has(b.token)) return {ok:false,error:'Not authorised'};
  switch(b.action||'save'){
    case 'config': return Object.assign({ok:true,person:'Ali',currency:'PKR',categories:['Groceries 🛒','Snacks 🍫','Zakat 🤲'],types:{'Groceries 🛒':'Needs','Snacks 🍫':'Wants','Zakat 🤲':'Savings'},fixed:[],kakeiboTypes:['Needs','Wants','Culture','Extra','Savings'],payments:['Cash','IBFT'],lockSeconds:60,warnAt:80,funds:[{name:'Zakat',category:'Zakat 🤲'}],fundTargets:[],budget:{hasPlan:false,ym,limits:[],allowances:[]}},S.hh===undefined?{}:{householdHistory:S.hh});
    case 'recent': return {ok:true,entries:[]};
    case 'summary': return {ok:true,stats:monthStats,prev:{label:'September 2026',spent:4000},funds:[{name:'Zakat',balance:24000}],targets:[],limits:[],allowances:[]};
    case 'year_report': return yearD(b.year);
    case 'funds_overview': return over;
    case 'fund_statement': return stmt(b.fund);
    case 'zakat_get': return zget();
    case 'household': return {ok:true,entries:[],total:0,offset:0,hasMore:false,people:[]};
    case 'export_entries': { S.exportCalls.push(b);
      if(S.exportMode==='error') return {ok:false,error:'Household history is off'};
      if(S.exportMode==='empty') return {ok:true,entries:[],total:0,truncated:false,limit:5000};
      return {ok:true,entries:ENT.filter(e=>b.scope==='all'||e.mine),total:2,truncated:S.exportMode==='big',limit:5000,from:b.from,to:b.to,scope:b.scope}; }
  }
  return {ok:false,error:'Unknown action'};
}
const mockFetch=(url,opts)=>S.offline?Promise.reject(new TypeError('Failed to fetch')):Promise.resolve({text:()=>Promise.resolve(JSON.stringify(server(JSON.parse(opts.body))))});
function mkDom(url,idb){
  return new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
    w.fetch=mockFetch; w.indexedDB=idb; w.IDBKeyRange=FDB.IDBKeyRange; w.confirm=()=>true; w.prompt=()=>'x';
    Object.defineProperty(w,'crypto',{value:webcrypto,configurable:true}); w.TextEncoder=TextEncoder; w.Uint8Array=Uint8Array;
    Object.defineProperty(w.navigator,'onLine',{get:()=>!S.offline,configurable:true});
    w.print=()=>{ S.prints.push({html:w.document.getElementById('printArea').innerHTML,printing:w.document.body.classList.contains('printing'),hidden:w.document.getElementById('printArea').hidden}); };
    w.URL.createObjectURL=b=>{S.blobs.push(b);return 'blob:'+S.blobs.length;}; w.URL.revokeObjectURL=()=>{};
    w.HTMLAnchorElement.prototype.click=function(){ if(this.hasAttribute('download')) S.downloads.push({name:this.download,href:this.href}); else w.HTMLElement.prototype.click.call(this); };   // only a download link is intercepted
    w.navigator.canShare=o=>S.canShare&&!!o&&Array.isArray(o.files); w.navigator.share=async o=>{ S.shared.push(o); if(S.shareErr) throw S.shareErr; };
  }});
}
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};
(async()=>{
  const idb=new FDB.IDBFactory(); let dom=mkDom('https://app.example/expenses/?api='+encodeURIComponent(API)+'&person=Ali',idb); let w=dom.window,d=w.document,$=id=>d.getElementById(id);
  const shown=()=>['setup','activate','pinSet','lock','main'].filter(n=>!$(n).hidden)[0];
  await until(()=>shown()==='activate'); $('otpSend').click(); await until(()=>!$('otpBox').hidden); $('otpCode').value='123456'; $('otpVerify').click(); await until(()=>shown()==='pinSet'); $('pin1').value='4821'; $('pin2').value='4821'; $('pinSave').click(); await until(()=>shown()==='main'); await until(()=>$('category').options.length>0);
  const readText=b=>new Promise(res=>{const fr=new w.FileReader();fr.onload=()=>res(fr.result);fr.readAsText(b);}), readBytes=b=>new Promise(res=>{const fr=new w.FileReader();fr.onload=()=>res(Array.from(new Uint8Array(fr.result).slice(0,3)));fr.readAsArrayBuffer(b);});
  const btn=(kind,act)=>d.querySelector('[data-exp="'+kind+'"] [data-expact="'+act+'"]'), msg=kind=>d.querySelector('[data-exmsg="'+kind+'"]');
  const lastBlob=()=>S.blobs[S.blobs.length-1];

  // ===== month report =====
  d.querySelector('[data-tab=month]').click(); await until(()=>!!btn('month','csv')); 
  ok(btn('month','print').textContent==='Print / Save as PDF'&&btn('month','csv').textContent==='Download CSV'&&btn('month','share')&&btn('month','share').textContent==='Share CSV','the month report ends with Print / Save as PDF, Download CSV and (on a phone that can share files) Share CSV');
  btn('month','csv').click(); await sleep(150);
  const dl=S.downloads[0]; const txt=await readText(lastBlob());
  ok(dl&&dl.name==='month-report-october-2026.csv'&&lastBlob().type==='text/csv;charset=utf-8'&&msg('month').textContent==='Downloaded month-report-october-2026.csv','Download CSV saves "month-report-october-2026.csv" and says so');
  ok((await readBytes(lastBlob())).join()==='239,187,191'&&txt.startsWith('Month report: October 2026')&&txt.includes('\r\nSpent,5250\r\n')&&txt.includes('Groceries 🛒,3000')&&txt.includes('Needs,3000'),'the file starts with the byte order mark, then the title, the summary and the tables, as plain numbers');
  btn('month','print').click(); await sleep(100);
  const pr=S.prints[0]; ok(S.prints.length===1&&pr.printing&&!pr.hidden&&pr.html.includes('Month report: October 2026')&&pr.html.includes('Family Expense Tracker')&&pr.html.includes('dir="ltr"')&&pr.html.includes('5,250')&&pr.html.includes('<table>'),'Print builds a print page (app name, title, tables with 5,250 formatted) and opens the print dialog while the app is hidden');
  ok(msg('month').textContent==='To keep a PDF, choose "Save as PDF" as the printer.','and reminds you how to keep a PDF');
  d.defaultView.dispatchEvent(new w.Event('afterprint')); ok(!d.body.classList.contains('printing')&&$('printArea').hidden&&$('printArea').innerHTML==='','when the print dialog closes the app comes back and the print page is cleared');
  // share
  btn('month','share').click(); await sleep(150);
  const sh=S.shared[0]; ok(S.shared.length===1&&sh.files[0].name==='month-report-october-2026.csv'&&sh.files[0].type==='text/csv'&&sh.title==='Month report: October 2026'&&msg('month').textContent==='Shared.','Share CSV hands the file to Android\'s share sheet with the right name, type and title');
  const dls=S.downloads.length; S.shareErr=Object.assign(new Error('closed'),{name:'AbortError'}); msg('month').textContent=''; btn('month','share').click(); await sleep(150);
  ok(S.downloads.length===dls&&msg('month').textContent==='','closing the share sheet is not an error: nothing is downloaded and no message appears');
  S.shareErr=new Error('boom'); btn('month','share').click(); await sleep(150); ok(S.downloads.length===dls+1&&msg('month').textContent==='Sharing was not possible here, so the file was downloaded instead.','if sharing fails, the file is downloaded instead and it says so'); S.shareErr=null;

  // ===== year report =====
  $('monPeriod').value='3'; $('monPeriod').dispatchEvent(new w.Event('change')); await until(()=>!!btn('year','csv'));
  btn('year','csv').click(); await sleep(150); const ytxt=await readText(lastBlob());
  ok(S.downloads.slice(-1)[0].name==='year-report-'+now.getFullYear()+'.csv'&&ytxt.includes('Scorecard: month by month')&&ytxt.includes('Month,Income,Spent,Fixed costs,Savings entries,Left,Goal met')&&ytxt.includes(now.getFullYear()+'-01,100000,1500,40000,0,58500,Yes')&&ytxt.includes(now.getFullYear()+'-02,100000,62500,40000,0,-2500,No'),'the year report CSV has the scorecard, a row per month, with Yes and No for the goal and negative numbers as numbers');
  btn('year','print').click(); await sleep(100); ok(S.prints.slice(-1)[0].html.includes('Year report '+now.getFullYear())&&S.prints.slice(-1)[0].html.includes('58,500'),'the year report prints too'); d.defaultView.dispatchEvent(new w.Event('afterprint'));

  // ===== funds =====
  d.querySelector('[data-tab=funds]').click(); await until(()=>!!btn('overview','csv'));
  btn('overview','csv').click(); await sleep(150); const otxt=await readText(lastBlob());
  ok(S.downloads.slice(-1)[0].name==='funds-overview-'+today+'.csv'&&otxt.includes('Zakat,24000,26000,2000,40000,')&&otxt.includes('Total balance,24000'),'the funds overview CSV: a row per fund and the totals');
  $('fsPick').value='Zakat'; $('fsPick').dispatchEvent(new w.Event('change')); await until(()=>!!btn('fund','csv'));
  btn('fund','csv').click(); await sleep(150); const ftxt=await readText(lastBlob());
  ok(S.downloads.slice(-1)[0].name==='fund-zakat-'+today+'.csv'&&ftxt.startsWith('Fund statement: Zakat')&&ftxt.includes('Deposits')&&ftxt.includes('2026-01-10,08:00,IBFT,4000,Naseer,Monthly collection')&&ftxt.includes('Everything collected'),'the fund statement CSV: summary, month by month, deposits (with who, how and the remarks)');
  $('fsPick').value='__zakat'; $('fsPick').dispatchEvent(new w.Event('change')); await until(()=>!!btn('zakat','csv'));
  btn('zakat','csv').click(); await sleep(150); const ztxt=await readText(lastBlob());
  ok(S.downloads.slice(-1)[0].name==='zakat-'+today+'.csv'&&ztxt.includes('Zakat due')&&ztxt.includes('Savings,1000000')&&ztxt.includes('This is a calculator, not a fatwa'),'the Zakat CSV: the result, the items, and the "calculator, not a fatwa" line');

  // ===== History: export entries =====
  d.querySelector('[data-tab=history]').click(); await sleep(250);
  ok($('expEntries').tagName==='DETAILS'&&!$('expEntries').open,'History has an "Export entries" panel, closed to begin with');
  $('expEntries').open=true; $('expEntries').dispatchEvent(new w.Event('toggle'));
  ok($('exFrom').value===first&&$('exTo').value===today&&$('exWho').value==='mine'&&!$('exWho').querySelector('option[value=all]').disabled,'opening it fills the dates (the 1st of this month to today) and offers Mine and Everyone');
  btn('entries','csv').click(); await until(()=>S.exportCalls.length===1); await sleep(150); const etxt=await readText(lastBlob());
  ok(S.exportCalls[0].from===first&&S.exportCalls[0].to===today&&S.exportCalls[0].scope==='mine'&&S.downloads.slice(-1)[0].name==='entries-'+first+'-to-'+today+'-mine.csv','it asks the script for those dates and your own entries, and names the file by the dates');
  ok(etxt.startsWith('Entries from '+first+' to '+today)&&etxt.includes('Whose entries,Mine')&&etxt.includes(ym+'-02,09:00,Ali,Snacks 🍫,Wants,120.5,Cash,')&&etxt.includes('Total excluding Savings entries,120.5'),'the file has a row per entry with the type, the numbers as numbers, and totals');
  ok(etxt.includes("'=HYPERLINK(\"\"http://x\"\")"),'a remark that starts with = is made safe for spreadsheets (a quote in front)');
  $('exWho').value='all'; btn('entries','csv').click(); await until(()=>S.exportCalls.length===2); await sleep(150); const atxt=await readText(lastBlob());
  ok(S.exportCalls[1].scope==='all'&&S.downloads.slice(-1)[0].name==='entries-'+first+'-to-'+today+'-everyone.csv'&&atxt.includes('Whose entries,Everyone')&&atxt.includes('Sara')&&atxt.includes('Yes')&&atxt.includes('"a, ""quoted"""'),'choosing Everyone exports everyone\'s (with a Yes for deposits) and the file name says "everyone"');
  btn('entries','print').click(); await until(()=>S.exportCalls.length===3); await sleep(150); ok(S.prints.slice(-1)[0].html.includes('Entries from')&&S.prints.slice(-1)[0].html.includes('Sara')&&S.prints.slice(-1)[0].html.includes('1,000'),'the entries print too'); d.defaultView.dispatchEvent(new w.Event('afterprint'));
  const calls=S.exportCalls.length;
  $('exFrom').value=today; $('exTo').value=first; btn('entries','csv').click(); await sleep(150); ok(S.exportCalls.length===calls&&msg('entries').textContent==='Choose a start date that is not after the end date.'&&msg('entries').className==='err','a start date after the end date is refused before asking the script');
  $('exFrom').value=''; btn('entries','csv').click(); await sleep(150); ok(S.exportCalls.length===calls&&msg('entries').textContent==='Choose a start date that is not after the end date.','a missing date is refused the same way'); $('exFrom').value=first; $('exTo').value=today;
  S.offline=true; btn('entries','csv').click(); await sleep(150); ok(S.exportCalls.length===calls&&msg('entries').textContent==='Connect to the internet to export entries.','offline it says it needs the internet, and sends nothing'); S.offline=false;
  S.exportMode='empty'; const dls2=S.downloads.length; btn('entries','csv').click(); await sleep(250); ok(msg('entries').textContent==='There is nothing to export yet.'&&S.downloads.length===dls2,'a range with no entries says so and saves no file'); 
  S.exportMode='big'; btn('entries','csv').click(); await sleep(250); ok(S.downloads.length===dls2+1&&msg('entries').textContent==='Downloaded entries-'+first+'-to-'+today+'-everyone.csv More than 5000 entries in that range: only the first 5000 are exported. Choose a shorter range.'&&msg('entries').className==='err','if there are more than 5,000, the first 5,000 are saved and it tells you to choose a shorter range');
  S.exportMode='error'; btn('entries','csv').click(); await sleep(250); ok(msg('entries').textContent==='Household history is off'&&msg('entries').className==='err','an error from the script is shown'); S.exportMode='ok';
  // household switched off
  w.close(); S.hh=false; dom=mkDom('https://app.example/expenses/',idb); w=dom.window; d=w.document; $=id=>d.getElementById(id);
  await until(()=>shown()==='lock'); $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>shown()==='main'); d.querySelector('[data-tab=history]').click(); await sleep(300);
  $('expEntries').open=true; $('expEntries').dispatchEvent(new w.Event('toggle'));
  ok($('exWho').querySelector('option[value=all]').disabled===true&&$('exWho').value==='mine','when everyone\'s entries are switched off, "Everyone" cannot be chosen for the export');
  const c4=S.exportCalls.length; $('exWho').value='all'; btn('entries','csv').click(); await until(()=>S.exportCalls.length===c4+1); ok(S.exportCalls[c4].scope==='mine','and even if it were forced, the request still asks only for your own');
  // no share on a phone that cannot share files
  w.close(); S.hh=true; S.canShare=false; dom=mkDom('https://app.example/expenses/',idb); w=dom.window; d=w.document; $=id=>d.getElementById(id);
  await until(()=>shown()==='lock'); $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>shown()==='main'); d.querySelector('[data-tab=month]').click(); await until(()=>!!btn('month','csv'));
  ok(!btn('month','share')&&!!btn('month','csv'),'on a phone that cannot share files there is no Share button, only Print and Download');
  d.querySelector('[data-tab=history]').click(); await sleep(200); $('expEntries').open=true; $('expEntries').dispatchEvent(new w.Event('toggle')); ok(btn('entries','share').hidden===true,'the same in the History panel'); S.canShare=true;
  // ===== Urdu =====
  w.close(); dom=mkDom('https://app.example/expenses/',idb); w=dom.window; d=w.document; $=id=>d.getElementById(id);
  await until(()=>shown()==='lock'); $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>shown()==='main'); await until(()=>$('category').options.length>0); await sleep(500); $('langBtn').click(); await until(()=>d.documentElement.dir==='rtl');
  d.querySelector('[data-tab=month]').click(); await until(()=>!!btn('month','csv')); ok(btn('month','csv').textContent==='CSV ڈاؤن لوڈ کریں'&&btn('month','print').textContent==='پرنٹ / PDF محفوظ کریں','in Urdu the buttons are Urdu');
  btn('month','csv').click(); await sleep(150); const utxt=await readText(lastBlob()); ok(utxt.startsWith('ماہانہ رپورٹ: October 2026')&&utxt.includes('خلاصہ'),'the Urdu CSV has Urdu title and headings (data as written)');
  btn('month','print').click(); await sleep(100); ok(S.prints.slice(-1)[0].html.includes('dir="rtl"')&&S.prints.slice(-1)[0].html.includes('فیملی خرچ ٹریکر'),'the Urdu print page is right to left'); d.defaultView.dispatchEvent(new w.Event('afterprint'));
  d.querySelector('[data-tab=history]').click(); await sleep(200); $('expEntries').open=true; $('expEntries').dispatchEvent(new w.Event('toggle')); ok(d.querySelector('#expEntries summary').textContent==='اندراجات برآمد کریں'&&d.querySelector('label[for=exFrom]').textContent==='سے','the Export entries panel is in Urdu');
  // coverage
  const keysIn=(t,re)=>{const s=new Set();let m;while((m=re.exec(t)))s.add(m[1]);return s;};
  const used=new Set([...keysIn(appjs,/\bt\('([A-Za-z0-9_.]+)'/g),...keysIn(indexHtml,/data-i18n(?:-html|-ph)?="([^"]+)"/g)].filter(k=>!k.endsWith('.')));
  const EN=w.I18N.STR.en, UR=w.I18N.STR.ur; const miss=[...used].filter(k=>EN[k]===undefined||UR[k]===undefined);
  ok(miss.length===0,'every text the app uses exists in English and Urdu ('+used.size+' keys)'+(miss.length?' MISSING '+miss:''));
  const ph=s=>(s.match(/\{(\w+)\}/g)||[]).sort().join(); ok(Object.keys(EN).every(k=>UR[k]===undefined||ph(EN[k])===ph(UR[k])),'placeholders match between the two languages');
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed'); process.exit(0);
})();
