// App test: category drill-down (month, year, trends, range), the Trends view and the Custom range report.
const {JSDOM}=require('jsdom'); const fs=require('fs'), path=require('path'); const FDB=require('fake-indexeddb'); const {webcrypto}=require('crypto');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..'); const dir=path.join(ROOT,'offline-app')+path.sep;
const rd=f=>fs.readFileSync(dir+f,'utf8'); const core=rd('core.js'), appjs=rd('app.js'), i18n=rd('i18n.js'), voice=rd('voice.js'), expjs=rd('export.js'), indexHtml=rd('index.html');
const html=indexHtml.replace('<script src="export.js"></script>','<script>'+expjs+'</script>').replace('<script src="voice.js"></script>','<script>'+voice+'</script>').replace('<script src="i18n.js"></script>','<script>'+i18n+'</script>').replace('<script src="core.js"></script>','<script>'+core+'</script>').replace('<script src="app.js"></script>','<script>'+appjs+'</script>');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=3000){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true;}catch(e){}await sleep(25);}return false;}
const pad=n=>String(n).padStart(2,'0'); const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const now=new Date(); const Y=now.getFullYear(), M=now.getMonth()+1; const today=iso(now), ym=today.slice(0,7), first=ym+'-01', lastDay=ym+'-'+pad(new Date(Y,M,0).getDate());
const prevYm=iso(new Date(Y,M-2,1)).slice(0,7), prevFirst=prevYm+'-01', prevLast=prevYm+'-'+pad(new Date(Y,M-1,0).getDate());
const minusDays=n=>iso(new Date(Y,M-1,now.getDate()-n));
const API='https://script.google.com/macros/s/AKX/exec';
const S={offline:false,tokens:new Set(),n:0,calls:[],mode:{drill:'ok',trends:'ok',range:'ok',prev:'up'},downloads:[],blobs:[],prints:[]};
const monthKeys=n=>{const k=[];let y=Y,m=M;for(let i=0;i<n;i++){k.unshift(y+'-'+pad(m));m--;if(m===0){m=12;y--;}}return k;};
const ENT=[{date:ym+'-14',time:'18:00',person:'Sara',category:'Snacks 🍫',amount:300,payment:'Cash',remarks:'chips',type:'Wants',deposit:false,mine:false},{date:ym+'-10',time:'12:00',person:'Ali',category:'Snacks 🍫',amount:800,payment:'Cash',remarks:'',type:'Wants',deposit:false,mine:true},{date:ym+'-08',time:'09:00',person:'Hamza',category:'Snacks 🍫',amount:3500,payment:'IBFT',remarks:'party',type:'Wants',deposit:false,mine:false},{date:ym+'-04',time:'11:00',person:'Ali',category:'Snacks 🍫',amount:500,payment:'Cash',remarks:'',type:'Wants',deposit:false,mine:true},{date:ym+'-03',time:'10:00',person:'Sara',category:'Snacks 🍫',amount:1200,payment:'Cash',remarks:'',type:'Wants',deposit:false,mine:false}];
const days=(a,b)=>Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/864e5);
function server(b){
  if(b.action==='otp_request') return {ok:true};
  if(b.action==='otp_verify'){ if(b.code==='123456'){const t='TOKEN-'+(++S.n)+'-'.padEnd(30,'x'); S.tokens.add(t); return {ok:true,token:t,person:'Ali'};} return {ok:false,error:'bad'}; }
  if(!S.tokens.has(b.token)) return {ok:false,error:'Not authorised'};
  switch(b.action||'save'){
    case 'config': return {ok:true,person:'Ali',currency:'PKR',categories:['Groceries 🛒','Snacks 🍫'],types:{'Groceries 🛒':'Needs','Snacks 🍫':'Wants'},fixed:[],kakeiboTypes:['Needs','Wants','Culture','Extra','Savings'],payments:['Cash'],lockSeconds:60,warnAt:80,funds:[],fundTargets:[],budget:{hasPlan:false,ym,limits:[],allowances:[]},householdHistory:true};
    case 'recent': return {ok:true,entries:[]};
    case 'summary': return {ok:true,stats:{period:'month',label:'Test Month',spent:9300,allowance:40000,remaining:30700,byType:{Needs:3000,Wants:6300,Culture:0,Extra:0},top:[],hasPlan:true,income:100000,goal:20000,leftAfterSpending:50000,fixedPaid:40000,savingsPaid:0,count:6,byCategory:[{category:'Snacks 🍫',amount:6300},{category:'Groceries 🛒',amount:3000}],daily:[{d:1,spent:100},{d:2,spent:0}],weeks:[{label:'1-7',spent:1000,allowance:9032}]},prev:{label:'Before',spent:4000},funds:[],targets:[],limits:[],allowances:[]};
    case 'year_report': return {ok:true,v:1,year:b.year,months:[{month:b.year+'-01',hasPlan:true,income:100000,goal:20000,allowance:40000,spent:1500,fixedPaid:40000,savingsPaid:0,count:4,left:58500,variance:38500,goalMet:true,savingsRate:59}],totals:{income:100000,spent:1500,fixedPaid:40000,savingsPaid:0,left:58500,goal:20000,savingsRate:59,monthsCounted:1,goalMonths:1,goalMet:1,overAllowance:0,avgSpent:1500,highest:{month:b.year+'-01',spent:1500},lowest:{month:b.year+'-01',spent:1500}},byType:{Needs:0,Wants:1500,Culture:0,Extra:0},categories:[{category:'Snacks 🍫',amount:10400,pct:70,avg:1000}],people:[{person:'Sara',amount:1500}],payments:[],payGroups:[],biggest:null,funds:[],prev:null};
    case 'category_entries': { S.calls.push(b); const m=S.mode.drill; if(m==='error') return {ok:false,error:'Invalid range'};
      const list=m==='empty'?[]:ENT; return {ok:true,v:1,category:b.category,from:b.from,to:b.to,scope:m==='limited'?'mine':'all',limitedToMine:m==='limited',entries:m==='limited'?list.filter(e=>e.mine):list,count:m==='empty'?0:(m==='limited'?2:5),total:m==='empty'?0:(m==='limited'?1300:6300),truncated:m==='big',limit:300}; }
    case 'trends': { S.calls.push(b); const keys=monthKeys(b.months), mode=S.mode.trends; if(mode==='error') return {ok:false,error:'Invalid range'};
      if(mode==='empty') return {ok:true,v:1,by:b.by,months:keys,rows:[],totals:keys.map(()=>0),grandTotal:0,includeFixed:!!b.includeFixed,other:false,limitedToMine:false};
      const mk=(name,vals,extra)=>Object.assign({name,values:vals,total:vals.reduce((a,c)=>a+c,0)},extra||{}); const n=keys.length; const v=(a)=>keys.map((k,i)=>i===n-1?a[2]:(i===n-2?a[1]:(i===n-3?a[0]:0)));
      let rows=b.by==='person'?[mk('Sara',v([100,4000,5300])),mk('Ali',v([1500,3100,500]))]:[mk('Snacks 🍫',v([100,4000,6300])),mk('Groceries 🛒',v([1500,2500,3000])),mk('Other',v([5,5,5]),{other:true})];
      if(b.includeFixed&&b.by!=='person') rows.unshift(mk('Rent & Bills 🏠',v([0,40000,40000])));
      const totals=keys.map((k,i)=>rows.reduce((s,r)=>s+r.values[i],0)); return {ok:true,v:1,by:b.by,months:keys,rows,totals,grandTotal:totals.reduce((a,c)=>a+c,0),includeFixed:!!b.includeFixed,other:true,limitedToMine:mode==='limited'&&b.by==='person'}; }
    case 'range_report': { S.calls.push(b); if(S.mode.range==='error') return {ok:false,error:'Range too long'}; if(S.mode.range==='empty') return {ok:true,v:1,from:b.from,to:b.to,days:days(b.from,b.to)+1,elapsed:1,stats:{spent:0,fixedPaid:0,savingsPaid:0,count:0,avgPerDay:0,avgPerEntry:0},byType:{Needs:0,Wants:0,Culture:0,Extra:0},categories:[],people:[],payGroups:[],payments:[],series:{kind:'daily',points:[{key:b.from,spent:0}]},biggest:null,prev:{from:b.from,to:b.from,spent:0}};
      const dd=days(b.from,b.to)+1, el=b.from>today?0:days(b.from,b.to<today?b.to:today)+1, pv={up:4650,down:18600,same:9300,new:0}[S.mode.prev];
      const pts=dd<=62?Array.from({length:dd},(_,i)=>({key:iso(new Date(+b.from.slice(0,4),+b.from.slice(5,7)-1,+b.from.slice(8,10)+i)),spent:i===2?1200:0})):[{key:b.from.slice(0,7),spent:5000},{key:b.to.slice(0,7),spent:4300}];
      return {ok:true,v:1,from:b.from,to:b.to,days:dd,elapsed:el,stats:{spent:9300,fixedPaid:40000,savingsPaid:6700,count:6,avgPerDay:el?Math.round(9300/el):0,avgPerEntry:1550},byType:{Needs:3000,Wants:6300,Culture:0,Extra:0},categories:[{category:'Snacks 🍫',amount:6300,pct:68},{category:'Groceries 🛒',amount:3000,pct:32}],people:[{person:'Sara',amount:5300},{person:'Ali',amount:4000}],payGroups:[{group:'Cash & Over-the-Counter',amount:6000},{group:'Bank Transfers & Rails',amount:3300}],payments:[{mode:'Cash',amount:6000},{mode:'IBFT',amount:3300}],series:{kind:dd<=62?'daily':'monthly',points:pts},biggest:{amount:3500,date:b.from,category:'Snacks 🍫',remarks:'party',person:'Hamza'},prev:{from:minusDays(dd*2),to:minusDays(dd+1),spent:pv}}; }
  }
  return {ok:false,error:'Unknown action'};
}
const mockFetch=(url,opts)=>S.offline?Promise.reject(new TypeError('Failed to fetch')):Promise.resolve({text:()=>Promise.resolve(JSON.stringify(server(JSON.parse(opts.body))))});
function mkDom(url,idb){
  return new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
    w.fetch=mockFetch; w.indexedDB=idb; w.IDBKeyRange=FDB.IDBKeyRange; w.confirm=()=>true; w.prompt=()=>'x';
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
  const txt=el=>el.textContent.replace(/\s+/g,' ').trim(); const body=()=>$('monBody');
  const period=async v=>{ d.querySelector('[data-tab=month]').click(); await sleep(60); $('monPeriod').value=String(v); $('monPeriod').dispatchEvent(new w.Event('change')); await sleep(250); };
  const calls=a=>S.calls.filter(c=>c.action===a);
  const readCsv=async()=>{const fr=new w.FileReader();return new Promise(r=>{fr.onload=()=>r(fr.result);fr.readAsText(S.blobs[S.blobs.length-1]);});};

  // ===== drill-down from the month report =====
  await period(0); await until(()=>!!d.querySelector('#monBody .drillable'));
  const rows0=Array.from(d.querySelectorAll('#monBody .drillable'));
  ok(rows0.length===2&&rows0[0].getAttribute('data-drill')==='Snacks 🍫'&&rows0[0].getAttribute('data-from')===first&&rows0[0].getAttribute('data-to')===lastDay,'in the month report the category bars are tappable and carry the month\'s dates ('+first+' to '+lastDay+')');
  rows0[0].click(); await until(()=>calls('category_entries').length===1); await sleep(250);
  const c0=calls('category_entries')[0]; ok(c0.category==='Snacks 🍫'&&c0.from===first&&c0.to===lastDay&&c0.scope==='all','tapping Snacks asks for its entries for that month, everyone\'s');
  ok(!!d.querySelector('[data-drillback]')&&txt(d.querySelector('#monBody h3'))==='Snacks 🍫'&&txt(body()).includes(first+' to '+lastDay)&&txt(body()).includes('5 entries, PKR 6,300 in all'),'the entries view: Back, the category, the dates and "5 entries, PKR 6,300 in all"');
  const er=Array.from(d.querySelectorAll('#monBody .qrow')).map(r=>txt(r)); ok(er.length===5&&er[0].startsWith('PKR 300 · Sara · '+ym+'-14')&&er[0].includes('chips')&&er[1].startsWith('PKR 800 · You · ')&&er[2].includes('IBFT')&&er[2].includes('party'),'each entry: amount, who (You for your own), date, time, payment mode and remarks, newest first');
  ok(!txt(body()).includes('Only your own')&&!txt(body()).includes('Showing the newest'),'no limit notes when everyone\'s entries are shown and nothing is cut');
  d.querySelector('[data-drillback]').click(); await until(()=>!!d.querySelector('#monBody .drillable')); ok(txt(body()).includes('By category')&&!d.querySelector('[data-drillback]'),'Back returns to the report');
  // export from the drill
  d.querySelectorAll('#monBody .drillable')[0].click(); await until(()=>calls('category_entries').length===2); await sleep(250);
  d.querySelector('[data-exp=drill] [data-expact=csv]').click(); await sleep(200); const dcsv=await readCsv();
  ok(S.downloads.slice(-1)[0].name==='entries-snacks-'+first+'-to-'+lastDay+'.csv'&&dcsv.startsWith('Snacks 🍫: entries from '+first+' to '+lastDay)&&dcsv.includes('Total of all entries,6300')&&dcsv.includes(ym+'-14,18:00,Sara,Snacks 🍫,Wants,300,Cash,chips'),'Download CSV on the entries view: "entries-snacks-...csv", titled with the category, one row an entry, with totals');
  d.querySelector('[data-exp=drill] [data-expact=print]').click(); await sleep(100); ok(S.prints.length===1&&S.prints[0].includes('Snacks 🍫: entries from'),'and it prints'); d.defaultView.dispatchEvent(new w.Event('afterprint'));
  // last month
  await period(1); await until(()=>!!d.querySelector('#monBody .drillable')); d.querySelector('#monBody .drillable').click(); await until(()=>calls('category_entries').length===3); await sleep(150);
  ok(calls('category_entries')[2].from===prevFirst&&calls('category_entries')[2].to===prevLast,'for last month the dates are last month\'s ('+prevFirst+' to '+prevLast+')');
  // year
  await period(3); await until(()=>!!d.querySelector('#monBody .drillable')); const yr=d.querySelector('#monBody .drillable'); ok(yr.getAttribute('data-from')===Y+'-01-01'&&yr.getAttribute('data-to')===Y+'-12-31','in the year report the categories are tappable too, for the whole year ('+Y+'-01-01 to '+Y+'-12-31)');
  yr.click(); await until(()=>calls('category_entries').length===4); await sleep(150); ok(calls('category_entries')[3].from===Y+'-01-01'&&calls('category_entries')[3].to===Y+'-12-31','and ask for that year');
  // notes and errors
  const drillOf=async(mode,p)=>{ S.mode.drill=mode; await period(p||0); await until(()=>!!d.querySelector('#monBody .drillable')); const n=calls('category_entries').length; d.querySelector('#monBody .drillable').click(); await until(()=>calls('category_entries').length===n+1); await sleep(250); };
  await drillOf('limited'); ok(txt(body()).includes("Only your own entries are shown: everyone's entries are switched off in your sheet.")&&d.querySelectorAll('#monBody .qrow').length===2&&txt(body()).includes('2 entries, PKR 1,300 in all'),'when everyone\'s entries are switched off it says only yours are shown');
  await drillOf('big'); ok(txt(body()).includes('Showing the newest 300. Choose a shorter range to see the rest.'),'a list cut at 300 says so');
  await drillOf('empty'); ok(txt(body()).includes('No entries for this category in these dates.')&&txt(body()).includes('0 entries, PKR 0 in all'),'no entries: a clear message');
  await drillOf('error',2); ok(txt(body()).includes('The start date is after the end date'),'an error from the script is shown in words (for a month not saved from before)'); S.mode.drill='ok';
  await drillOf('ok'); S.offline=true; d.querySelector('[data-drillback]').click(); await sleep(200); d.querySelector('#monBody .drillable').click(); await sleep(300);
  ok(txt(body()).includes('5 entries')&&txt(body()).includes('Last loaded numbers.'),'offline, entries you looked at before still show ("Last loaded numbers")'); S.offline=false;

  // ===== trends =====
  await period(5); await until(()=>calls('trends').length>=1&&!!d.querySelector('#monBody .tbl')); await sleep(100);
  const t0=calls('trends')[0]; ok(t0.by==='category'&&t0.months===6&&t0.includeFixed===false,'Trends asks for 6 months by category, without fixed costs');
  const keys6=monthKeys(6); ok(Array.from(d.querySelectorAll('#monBody .tbl thead th')).map(h=>h.textContent).join('|')==='By category|'+keys6.map(k=>(+k.slice(5))+'/'+k.slice(2,4)).join('|')+'||Total','the table has a column for each month (m/yy), a small chart column, and the total');
  const tr=Array.from(d.querySelectorAll('#monBody .tbl tbody tr')).map(r=>Array.from(r.children).map(c=>c.textContent).join('|')); ok(tr[0].startsWith('Snacks 🍫|-|-|-|100|4k|6.3k||10.4k')&&tr[1].startsWith('Groceries 🛒|-|-|-|1.5k|2.5k|3k||7k')&&tr[2].startsWith('Other|')&&tr[tr.length-1].startsWith('Total|'),'rows by category with short amounts ("-" for none, "6.3k"), "Other" and a Total row ('+tr[0]+')');
  ok(d.querySelectorAll('#monBody .tbl svg.spark').length===3&&d.querySelector('#monBody .tbl svg.spark polyline').getAttribute('points').split(' ').length===6,'a small line chart for each row, with a point for each month');
  const dc=Array.from(d.querySelectorAll('#monBody .tbl td.drillable')); ok(dc.length===2&&dc[0].getAttribute('data-from')===keys6[0]+'-01'&&dc[0].getAttribute('data-to')===ym+'-'+lastDay.slice(8),'category names are tappable for the whole window ('+keys6[0]+'-01 to '+lastDay+'); "Other" is not');
  ok(txt(body()).includes('Tap a category to see its entries.'),'with a hint');
  dc[0].click(); await until(()=>calls('category_entries').length>=6); await sleep(200); const lastCall=S.calls.filter(c=>c.action==='category_entries').slice(-1)[0]; ok(lastCall.from===keys6[0]+'-01'&&lastCall.to===lastDay&&!!d.querySelector('[data-drillback]'),'tapping one opens its entries for those months, with Back'); d.querySelector('[data-drillback]').click(); await until(()=>!!d.querySelector('#monBody .tbl'));
  d.querySelector('[data-trby=person]').click(); await until(()=>calls('trends').some(c=>c.by==='person')); await sleep(250);
  ok(calls('trends').slice(-1)[0].by==='person'&&txt(d.querySelector('#monBody .tbl tbody tr')).startsWith('Sara')&&d.querySelectorAll('#monBody .tbl td.drillable').length===0&&!txt(body()).includes('Tap a category'),'By person: Sara, Ali; no tappable names (an entry list is by category)');
  d.querySelector('[data-trby=category]').click(); await sleep(300);
  $('trMonths').value='12'; $('trMonths').dispatchEvent(new w.Event('change',{bubbles:true})); await until(()=>calls('trends').some(c=>c.months===12)); await sleep(150); ok(d.querySelectorAll('#monBody .tbl thead th').length===1+12+2,'12 months gives 12 month columns');
  $('trFixed').checked=true; $('trFixed').dispatchEvent(new w.Event('change',{bubbles:true})); await until(()=>calls('trends').some(c=>c.includeFixed===true)); await sleep(150); ok(txt(d.querySelector('#monBody .tbl tbody tr')).startsWith('Rent & Bills 🏠')&&$('trFixed').checked===true&&$('trMonths').value==='12','"Include fixed costs" adds the rent row and keeps your other choices');
  S.mode.trends='limited'; d.querySelector('[data-trby=person]').click(); await sleep(300); ok(txt(body()).includes("Only your own spending is shown (everyone's entries are switched off)."),'with everyone\'s entries off, a note says by person shows only you');
  S.mode.trends='empty'; d.querySelector('[data-trby=category]').click(); await sleep(300); ok(txt(body()).includes('No spending in these months yet.')&&!d.querySelector('[data-exp=trends]'),'no spending: a message and no export bar');
  S.mode.trends='ok'; d.querySelector('[data-trby=category]').click(); await sleep(300);
  d.querySelector('[data-exp=trends] [data-expact=csv]').click(); await sleep(200); const tcsv=await readCsv(); ok(S.downloads.slice(-1)[0].name==='trends-category-12m-'+today+'.csv'&&tcsv.startsWith('Trends by category: last 12 months')&&tcsv.includes('Category,'+monthKeys(12)[0])&&tcsv.includes('Snacks 🍫,')&&tcsv.includes('Fixed costs are included.'),'Download CSV: "trends-category-12m-...csv" with a column for each month');
  S.offline=true; d.querySelector('[data-trby=person]').click(); await sleep(300); ok(txt(body()).includes('Last loaded numbers.')&&txt(body()).includes('Sara'),'offline, a view you opened before shows the saved copy ("Last loaded numbers")');
  $('trMonths').value='24'; $('trMonths').dispatchEvent(new w.Event('change',{bubbles:true})); await sleep(300); ok(txt(body()).includes('Connect to the internet to see the trends'),'offline, a view you have not opened before says it needs the internet'); S.offline=false;

  // ===== custom range =====
  await period(6); await until(()=>calls('range_report').length>=1&&!!d.querySelector('#monBody .kpis')); await sleep(100);
  ok($('rgFrom').value===first&&$('rgTo').value===today&&calls('range_report')[0].from===first&&calls('range_report')[0].to===today,'Custom range starts as the 1st of this month to today, and runs it');
  const k=Array.from(d.querySelectorAll('#monBody .kpis > div')).map(x=>x.querySelector('small').textContent+' '+x.querySelector('b').textContent).join(' | '); const el=days(first,today)+1;
  ok(k==='Spent PKR 9,300 | Average a day PKR '+Math.round(9300/el).toLocaleString('en-US')+' | Entries 6','the totals: spent 9,300, the average a day, 6 entries ('+k+')');
  ok(txt(body()).includes('Report: '+first+' to '+today)&&txt(body()).includes('100% more than the period before (PKR 4,650)')&&txt(body()).includes('Not counted above: fixed costs PKR 40,000, Savings entries PKR 6,700.'),'the title, the comparison with the period before ("100% more") and what is not counted');
  ok(d.querySelectorAll('#monBody .stack').length===1&&txt(body()).includes('Where the money went')&&d.querySelectorAll('#monBody .drillable').length===2&&d.querySelector('#monBody .drillable').getAttribute('data-from')===first&&d.querySelector('#monBody .drillable').getAttribute('data-to')===today,'the Kakeibo split, and categories that open their entries for the range');
  ok(txt(body()).includes('By person')&&txt(body()).includes('By payment group')&&txt(body()).includes('Biggest single expense: PKR 3,500 Snacks 🍫 on '+first),'people, payment groups and the biggest expense');
  ok(txt(body()).includes('By day')&&d.querySelectorAll('#monBody svg rect').length===el,'a daily chart, a bar for each day ('+el+')');
  const nbefore=calls('range_report').length;
  for(const [mode,txtWant] of [['down','50% less than the period before (PKR 18,600)'],['same','The same as the period before (PKR 9,300)'],['new','had no spending.']]){ S.mode.prev=mode; d.querySelector('[data-rgshow]').click(); await until(()=>calls('range_report').length>nbefore+['up','down','same','new'].indexOf(mode)-1); await sleep(200); ok(txt(body()).includes(txtWant),'the comparison when the period before was "'+mode+'": '+txtWant); } S.mode.prev='up';
  // presets
  const pre=async(k)=>{ const n=calls('range_report').length; d.querySelector('[data-rgp="'+k+'"]').click(); await until(()=>calls('range_report').length>n); await sleep(150); return calls('range_report').slice(-1)[0]; };
  let p7=await pre('7'); ok(p7.from===minusDays(6)&&p7.to===today&&$('rgFrom').value===minusDays(6),'"Last 7 days" runs the last 7 days including today ('+p7.from+' to '+p7.to+')');
  let p30=await pre('30'); ok(p30.from===minusDays(29)&&p30.to===today,'"Last 30 days"');
  let p90=await pre('90'); ok(p90.from===minusDays(89)&&p90.to===today&&d.querySelector('#monBody svg')&&/monthly|By month/.test(txt(body())),'"Last 90 days" (over 62 days the chart is monthly)');
  let py=await pre('year'); ok(py.from===Y+'-01-01'&&py.to===today,'"This year so far" runs 1 January to today');
  // typing dates
  const n1=calls('range_report').length; $('rgFrom').value=minusDays(5); $('rgTo').value=minusDays(1); d.querySelector('[data-rgshow]').click(); await until(()=>calls('range_report').length>n1); await sleep(150);
  ok(calls('range_report').slice(-1)[0].from===minusDays(5)&&calls('range_report').slice(-1)[0].to===minusDays(1),'Show report runs the dates you typed');
  const n2=calls('range_report').length; $('rgFrom').value=minusDays(1); $('rgTo').value=minusDays(5); d.querySelector('[data-rgshow]').click(); await sleep(250); ok(calls('range_report').length===n2&&txt(body()).includes('Choose a start date that is not after the end date.'),'a start date after the end is refused, and nothing is asked of the script');
  $('rgFrom').value=''; d.querySelector('[data-rgshow]').click(); await sleep(250); ok(calls('range_report').length===n2&&txt(body()).includes('Choose a start date'),'a missing date is refused the same way');
  // future part of a range
  $('rgFrom').value=first; $('rgTo').value=lastDay; if(lastDay===today){ $('rgTo').value=iso(new Date(Y,M-1,now.getDate()+20)); } d.querySelector('[data-rgshow]').click(); await sleep(350); ok(txt(body()).includes('Part of this range is still to come, so the averages use the days so far.'),'a range that runs into the future says the averages use the days so far');
  S.mode.range='empty'; $('rgFrom').value=first; $('rgTo').value=today; d.querySelector('[data-rgshow]').click(); await sleep(300); ok(txt(body()).includes('No spending between these dates.')&&!d.querySelector('[data-exp=range]'),'no spending: a message, no export bar');
  S.mode.range='error'; $('rgFrom').value=minusDays(2000); d.querySelector('[data-rgshow]').click(); await sleep(300); ok(txt(body()).includes('Choose a range of up to 5 years'),'"Range too long" is shown in words'); S.mode.range='ok';
  $('rgFrom').value=first; $('rgTo').value=today; d.querySelector('[data-rgshow]').click(); await sleep(350);
  d.querySelector('[data-exp=range] [data-expact=csv]').click(); await sleep(200); const rcsv=await readCsv(); ok(S.downloads.slice(-1)[0].name==='report-'+first+'-to-'+today+'.csv'&&rcsv.startsWith('Report: '+first+' to '+today)&&rcsv.includes('Spent,9300')&&rcsv.includes('By category')&&rcsv.includes('Snacks 🍫,6300,68'),'Download CSV: "report-...csv" with the summary and the tables');
  S.offline=true; $('rgFrom').value='2020-01-01'; $('rgTo').value='2020-02-01'; d.querySelector('[data-rgshow]').click(); await sleep(300); ok(txt(body()).includes('Connect to the internet to run a report for these dates.'),'offline, a range you have not run before says it needs the internet');
  $('rgFrom').value=first; $('rgTo').value=today; d.querySelector('[data-rgshow]').click(); await sleep(300); ok(txt(body()).includes('Last loaded numbers.')&&txt(body()).includes('PKR 9,300'),'offline, a range you have run shows the saved copy'); S.offline=false;
  // ===== Urdu =====
  await sleep(300); $('langBtn').click(); await until(()=>d.documentElement.dir==='rtl'); await sleep(300);
  ok(Array.from($('monPeriod').options).slice(5).map(o=>o.textContent).join('|')==='رجحانات|اپنی مدت','in Urdu the two new choices are "رجحانات" and "اپنی مدت"');
  ok(d.querySelector('[data-rgshow]').textContent==='رپورٹ دکھائیں'&&d.querySelector('label[for=rgFrom]').textContent==='سے'&&txt(body()).includes('پیسہ کہاں گیا'),'the range report is in Urdu'); await period(5); await sleep(300); ok(d.querySelector('[data-trby=category]').textContent==='زمرے کے لحاظ سے'&&d.querySelector('label[for=trMonths]').textContent==='مہینے','and so is Trends');
  const keysIn=(t,re)=>{const s=new Set();let m;while((m=re.exec(t)))s.add(m[1]);return s;};
  const used=new Set([...keysIn(appjs,/\bt\('([A-Za-z0-9_.]+)'/g),...keysIn(indexHtml,/data-i18n(?:-html|-ph)?="([^"]+)"/g)].filter(k=>!k.endsWith('.'))); ['rg.vs.up','rg.vs.down','rg.vs.same','rg.vs.new'].forEach(x=>used.add(x));
  const EN=w.I18N.STR.en, UR=w.I18N.STR.ur; const miss=[...used].filter(k=>EN[k]===undefined||UR[k]===undefined);
  ok(miss.length===0,'every text the app uses exists in English and Urdu ('+used.size+' keys)'+(miss.length?' MISSING '+miss:''));
  const ph=s=>(s.match(/\{(\w+)\}/g)||[]).sort().join(); ok(Object.keys(EN).every(k=>UR[k]===undefined||ph(EN[k])===ph(UR[k])),'placeholders match between the two languages');
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed'); process.exit(0);
})();
