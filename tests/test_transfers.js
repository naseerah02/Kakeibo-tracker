// Backend test: transfers between funds (two rows that travel together, never counted as spending, undo, retry safety) and the evening reminder email.
const fs=require('fs'), path=require('path'), crypto=require('crypto');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..');
const src=fs.readFileSync(path.join(ROOT,'Code.gs'),'utf8');
const cn=s=>s.split('').reduce((n,c)=>n*26+c.charCodeAt(0)-64,0);
function a1(a){const m=a.match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/);const c1=cn(m[1]),r1=+m[2];return [r1,c1,m[4]?+m[4]-r1+1:1,m[3]?cn(m[3])-c1+1:1];}
function sheet(grid){const g=(r,c)=>{const v=(grid[r-1]||[])[c-1];return v===undefined?'':v;};
  const set=(r,c,v)=>{while(grid.length<r)grid.push([]);const row=grid[r-1];while(row.length<c)row.push('');row[c-1]=v;};
  const any=new Proxy(function(){},{get:()=>any,apply:()=>any});
  const base={grid,getLastRow:()=>grid.length,appendRow:r=>grid.push(r.slice()),deleteRow:n=>{grid.splice(n-1,1);},
    getRange:(...args)=>{let r,c,nr,nc;if(typeof args[0]==='string')[r,c,nr,nc]=a1(args[0]);else{r=args[0];c=args[1];nr=args[2]||1;nc=args[3]||1;}
      const o={getValues:()=>{const out=[];for(let i=0;i<nr;i++){const row=[];for(let j=0;j<nc;j++)row.push(g(r+i,c+j));out.push(row);}return out;},getValue:()=>g(r,c),getNotes:()=>{const out=[];for(let i=0;i<nr;i++)out.push(Array(nc).fill(''));return out;},
        setValue(v){set(r,c,v);return px;},setValues(vs){vs.forEach((row,i)=>row.forEach((v,j)=>set(r+i,c+j,v)));return px;}};
      const px=new Proxy(o,{get:(t,k)=>k in t?t[k]:(()=>px)});return px;}};
  return new Proxy(base,{get:(t,k)=>k in t?t[k]:(()=>any)});}
const U=(y,m,d)=>new Date(Date.UTC(y,m-1,d)); const pad=(a,n)=>{while(a.length<n)a.push('');return a;};
const settings=[];for(let i=0;i<12;i++)settings.push(pad([],21));
settings[0][0]='Setting';settings[0][1]='Value'; settings[1][0]='Summary email';settings[1][1]='';settings[2][0]='Currency';settings[2][1]='PKR';settings[3][0]='Warn';settings[3][1]=80; settings[4][0]='Show everyone';settings[4][1]='Yes'; settings[5][0]='Loans shared';settings[5][1]='Yes'; settings[6][0]='Evening reminder';settings[6][1]='No';
[['Zakat','Zakat 🤲'],['Hajj','Hajj 🕋'],['Qurbani','Qurbani 🐐']].forEach((x,i)=>{settings[1+i][11]=x[0];settings[1+i][12]=x[1];});
['Zakat 🤲','Hajj 🕋','Qurbani 🐐','Groceries 🛒'].forEach((c,i)=>{settings[1+i][3]=c;settings[1+i][4]=i<3?'Savings':'Needs';settings[1+i][5]='No';}); settings[1][9]='Cash';
[['Ali','ali@x.com'],['Sara','sara@x.com'],['Noemail',''],['Tag<b>','tag@x.com']].forEach((x,i)=>{settings[1+i][7]=x[0];settings[1+i][8]=x[1];});
const sheets={Settings:sheet(settings),Expenses:sheet([['hdr']]),Plan:sheet([[]]),Funds:sheet([[]]),Devices:sheet([['h']]),Audit:sheet([['w']]),Recurring:sheet([['Name','Amt','Cat','Pay','Rem','Person','Day','Start','End','Active','Last']]),Reflections:sheet([['When','Person','Kind','Label','q1','q2','q3','Numbers','Id']])};
const mail=[];
global.SpreadsheetApp={getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n]||null,insertSheet:n=>{sheets[n]=sheet([[]]);return sheets[n];},getSpreadsheetTimeZone:()=>'UTC'}),flush(){}};
global.LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})};
global.MailApp={sendEmail:m=>{mail.push(m);},getRemainingDailyQuota:()=>90};
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
global.Utilities={formatDate:(d,tz,f)=>{const p=n=>String(n).padStart(2,'0');return f==='yyyy-MM-dd'?`${d.getUTCFullYear()}-${p(d.getUTCMonth()+1)}-${p(d.getUTCDate())}`:f==='HH:mm'?`${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`:MON[d.getUTCMonth()];},
  parseDate:s=>new Date(s+'T00:00:00Z'),getUuid:()=>crypto.randomUUID(),computeDigest:(a,s)=>Array.from(crypto.createHash('sha256').update(s,'utf8').digest()).map(b=>b>127?b-256:b),DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1}};
global.ContentService={createTextOutput:t=>({setMimeType(){return this;},getContent:()=>t}),MimeType:{JSON:1}};
const props={}; global.PropertiesService={getScriptProperties:()=>({getProperty:k=>k in props?props[k]:null,setProperty:(k,v)=>{props[k]=v;}})};
global.CacheService={getScriptCache:()=>({get:()=>null,put(){},remove(){}})}; global.Logger={log(){}};
const RD=Date; let clock=Date.UTC(2026,5,15,10,0,0);
global.Date=class extends RD{constructor(...a){if(a.length)super(...a);else super(clock);}static now(){return clock;} static [Symbol.hasInstance](x){return x instanceof RD;}};
(0,eval)(src.replace(/^const /gm,'var '));
const TA='ali'.padEnd(40,'a'), TS='sara'.padEnd(40,'s');
sheets.Devices.grid.push(['d1','Ali','phone',sha256hex_(TA),new RD(),new RD(),'Active'],['d2','Sara','phone',sha256hex_(TS),new RD(),new RD(),'Active']);
const post=(tok,a,b={})=>JSON.parse(doPost({postData:{contents:JSON.stringify(Object.assign({action:a,token:tok},b))}}).getContent());
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};
const plus=n=>{const d=new RD(clock+n*864e5);return d.toISOString().slice(0,10);};

// The Funds ledger is formulas in the real sheet; here the same balances are worked out from the entries (a deposit adds, anything else in the fund's category takes away).
const balOf=cat=>sheets.Expenses.grid.slice(1).filter(r=>r[3]===cat).reduce((s,r)=>s+((String(r[11])==='Deposit'||String(r[7])==='Recurring')?Number(r[4]):-Number(r[4])),0);
getFundInfo_=function(category){const f=getConfig_().funds.find(x=>norm_(x.category)===norm_(category));return f?{name:f.name,balance:Math.round(balOf(f.category))}:null;};
fundBalances_=function(){return getConfig_().funds.map(f=>({name:f.name,balance:Math.round(balOf(f.category))}));};
const E=(d,cat,amt,person,dev,act,id)=>[new RD(d),'June','10:00',cat,amt,'Cash','',dev,person,id,'Savings',act];
sheets.Expenses.grid.push(E(Date.UTC(2026,4,10),'Zakat 🤲',10000,'Naseer','Recurring','','seed1'),E(Date.UTC(2026,4,12),'Hajj 🕋',2000,'Ali','Android','Deposit','seed2'),E(Date.UTC(2026,4,14),'Groceries 🛒',900,'Ali','Android','','seed3'));
sheets.Expenses.grid[3][10]='Needs';
const exRows=()=>sheets.Expenses.grid.length;
const T=(o,tok=TA)=>post(tok,'fund_transfer',Object.assign({from:'Zakat',to:'Hajj',amount:3000,cid:'tr-1'},o));

// ---- access and a first transfer
ok(['fund_transfer','fund_transfer_undo','fund_transfers'].every(a=>post('wrong',a).error==='Not authorised'),'every transfer action needs a signed-in phone');
ok(balOf('Zakat 🤲')===10000&&balOf('Hajj 🕋')===2000,'(setup: Zakat holds 10,000 and Hajj 2,000)');
const n0=exRows(); let t1=T({note:'Hajj top-up'});
ok(t1.ok&&exRows()===n0+2&&t1.from==='Zakat'&&t1.to==='Hajj'&&t1.balances.find(b=>b.name==='Zakat').balance===7000&&t1.balances.find(b=>b.name==='Hajj').balance===5000,'3,000 moves from Zakat to Hajj: two rows added, Zakat 7,000 and Hajj 5,000');
const ro=sheets.Expenses.grid[n0], ri=sheets.Expenses.grid[n0+1];
ok(ro[3]==='Zakat 🤲'&&ro[4]===-3000&&ro[11]==='Deposit'&&ro[7]==='Transfer'&&ro[9]==='tr-1-o'&&ro[10]==='Savings'&&ro[8]==='Ali'&&ro[6]==='Transfer to Hajj - Hajj top-up','the first row: a negative deposit in the Zakat category, marked Transfer, id tr-1-o, type Savings, "Transfer to Hajj - Hajj top-up"');
ok(ri[3]==='Hajj 🕋'&&ri[4]===3000&&ri[11]==='Deposit'&&ri[7]==='Transfer'&&ri[9]==='tr-1-i'&&ri[10]==='Savings'&&ri[6]==='Transfer from Zakat - Hajj top-up','the second row: a positive deposit in the Hajj category, id tr-1-i, "Transfer from Zakat - Hajj top-up"');
ok(ro[4]+ri[4]===0&&sheets.Expenses.grid.slice(1).filter(r=>r[7]==='Transfer').every(r=>r[10]==='Savings'),'the pair adds up to zero, and both rows are Savings, so no report counts it as spending or saving');
ok(ro[0] instanceof RD&&ro[0].toISOString().slice(0,10)==='2026-06-15'&&ro[1]==='June','dated today by default');
// ---- retry safety
let t1b=T({note:'Hajj top-up'}); ok(t1b.ok&&t1b.duplicate===true&&exRows()===n0+2&&t1b.balances.find(b=>b.name==='Zakat').balance===7000,'the same cid again (a retry) moves nothing a second time');
// ---- refusals
const bad=(o,m,extra)=>{const n=exRows(),r=T(Object.assign({cid:'bad'+Math.random()},o)); return r.ok===false&&r.error===m&&exRows()===n;};
ok(bad({to:'Zakat'},'Choose two different funds')&&bad({from:'  zakat ',to:'ZAKAT'},'Choose two different funds')&&bad({to:'Nowhere'},'Fund not found')&&bad({from:''},'Fund not found'),'the same fund twice (names matched loosely), or an unknown fund, is refused');
ok(bad({amount:0},'Invalid amount')&&bad({amount:'abc'},'Invalid amount')&&bad({amount:-5},'Invalid amount')&&bad({amount:1e12},'Invalid amount')&&bad({date:'31/02/2026'},'Invalid date'),'a bad amount or date is refused, and nothing is written');
const big=T({amount:7001,cid:'big1'}); ok(big.ok===false&&big.error==='Not enough in the fund'&&big.balance===7000&&exRows()===n0+2,'more than the fund holds is refused (and says what it holds)');
ok(T({amount:7000,cid:'all1'}).ok===true,'the whole balance can be moved'); post(TA,'fund_transfer_undo',{cid:'all1'});
let t2=T({amount:'1,500',cid:'tr-2',from:'hajj',to:'QURBANI',date:'2026-06-10'}); ok(t2.ok&&t2.from==='Hajj'&&t2.to==='Qurbani'&&sheets.Expenses.grid[exRows()-1][4]===1500&&sheets.Expenses.grid[exRows()-1][0].toISOString().slice(0,10)==='2026-06-10','a comma in the amount, loosely typed fund names and a chosen date all work');
const longNote=T({cid:'tr-3',amount:10,note:'n'.repeat(300)}); ok(sheets.Expenses.grid[exRows()-2][6].length<=200,'a long note is cut so the remark stays within 200');
// ---- the list
let L=post(TA,'fund_transfers'); ok(L.ok&&L.transfers.length===3&&L.transfers[0].cid==='tr-1'||L.transfers.some(t=>t.cid==='tr-1'),'the list shows the transfers');
const l1=L.transfers.find(t=>t.cid==='tr-1'); ok(l1.from==='Zakat'&&l1.to==='Hajj'&&l1.amount===3000&&l1.by==='Ali'&&l1.note==='Hajj top-up'&&l1.mine===true&&l1.date==='2026-06-15','each has from, to, amount, who, the note and the date');
ok(post(TS,'fund_transfers').transfers.find(t=>t.cid==='tr-1').mine===false&&L.balances.length===3,'Sara sees it too (funds are shared) but it is not hers; the list carries every fund\'s balance');
ok(L.transfers.every((t,i,a)=>!i||(a[i-1].date+a[i-1].time)>=(t.date+t.time)),'newest first');
// ---- the rows cannot be changed one by one
const d1=post(TA,'delete',{id:'tr-1-o'}); ok(d1.ok===false&&d1.error==='Part of a fund transfer'&&exRows()>n0,'deleting one row of a transfer is refused');
const u1=post(TA,'update',{id:'tr-1-i',amount:5,category:'Hajj 🕋',payment:'Cash',date:'2026-06-15',time:'10:00'}); ok(u1.ok===false&&u1.error==='Part of a fund transfer'&&sheets.Expenses.grid.find(r=>r[9]==='tr-1-i')[4]===3000,'editing one row is refused too, and the amount is unchanged');
// ---- entries are marked
const rec=post(TA,'recent'); ok(rec.entries.filter(e=>e.transfer).length>=2&&rec.entries.find(e=>e.id==='tr-1-o').deposit===true&&rec.entries.find(e=>e.id==='seed3').transfer===false,'History marks the rows as transfers (and as deposits)');
const r1=post(TA,'recent',{limit:1}), rAll=post(TA,'recent',{limit:999}), rBad=post(TA,'recent',{limit:'abc'});
ok(r1.entries.length===1&&rAll.entries.length===rec.entries.length&&rBad.entries.length===rec.entries.length,'recent takes an optional limit (1 gives one entry; huge or junk values fall back safely)');
// ---- undo
ok(post(TS,'fund_transfer_undo',{cid:'tr-1'}).error==='Not your transfer'&&post(TA,'fund_transfer_undo',{cid:'nothere'}).error==='Transfer not found'&&post(TA,'fund_transfer_undo',{cid:''}).error==='Transfer not found','only the person who made it can undo it; unknown ones are refused');
sheets.Expenses.grid.push(E(Date.UTC(2026,5,14),'Hajj 🕋',4500,'Ali','Android','','spend1')); sheets.Expenses.grid[exRows()-1][11]='';
const nb=exRows(); const un0=post(TA,'fund_transfer_undo',{cid:'tr-1'}); ok(un0.ok===false&&un0.error==='Not enough in the fund'&&exRows()===nb,'undo is refused when the fund that received the money no longer holds it (Hajj has spent it)');
sheets.Expenses.grid.pop();
const un=post(TA,'fund_transfer_undo',{cid:'tr-1'}); ok(un.ok&&!sheets.Expenses.grid.some(r=>/^tr-1-/.test(String(r[9])))&&un.balances.find(b=>b.name==='Zakat').balance===9990&&post(TA,'fund_transfers').transfers.every(t=>t.cid!=='tr-1'),'undo removes both rows and puts both balances back (Zakat 9,990: the other 10 transfer is still there)');
const half=sheets.Expenses.grid.findIndex(r=>r[9]==='tr-2-i'); sheets.Expenses.grid.splice(half,1); ok(post(TA,'fund_transfer_undo',{cid:'tr-2'}).ok&&!sheets.Expenses.grid.some(r=>/^tr-2-/.test(String(r[9]))),'a transfer with one row missing can still be undone');
const au=sheets.Audit.grid.map(x=>x[2]); ok(au.includes('fund transfer')&&au.includes('fund transfer undone'),'making and undoing are written to the Audit tab');
// ---- never Zakat paid
const zp=post(TA,'zakat_paid',{fund:'Zakat',from:'2026-01-01'}); ok(zp.ok&&zp.paid===0,'a transfer out of the Zakat fund is not counted as Zakat paid');
ok(post(TA,'save',{amount:100,category:'Groceries 🛒',payment:'Cash',id:'norm1'}).ok===true,'ordinary entries still save');

// ===== the evening reminder =====
mail.length=0; const bef=sheets.Settings.grid[6][1];
let n1=sendLoggingNudge(); ok(n1.off===true&&mail.length===0,'with Settings B7 = No nothing is sent');
sheets.Settings.grid[6][1]='yes';
const todayD=new RD(clock); const todayRow=(person,dev,id)=>[todayD,'June','10:00','Groceries 🛒',50,'Cash','',dev,person,id,'Needs',''];
sheets.Expenses.grid.push(todayRow('Ali','Android','nd1'),todayRow('Sara','Recurring','nd2'),todayRow('Sara','Transfer','nd3'));
let n2=sendLoggingNudge(); const to=mail.map(m=>m.to).sort().join();
ok(n2.sent===2&&to==='sara@x.com,tag@x.com'&&mail.every(m=>/Have you logged today/.test(m.subject)),'Ali logged something so he gets nothing; Sara has only a recurring row and a transfer (neither counts as logging) so she gets one; a person with no email is skipped');
ok(/Tag&lt;b>/.test(mail.find(m=>m.to==='tag@x.com').htmlBody)&&!/Tag<b>/.test(mail.find(m=>m.to==='tag@x.com').htmlBody),'the name in the email is escaped');
mail.length=0; let n3=sendLoggingNudge(); ok(n3.already===true&&mail.length===0,'running it again the same day sends nothing');
clock+=864e5; mail.length=0; let n4=sendLoggingNudge(); ok(n4.sent===3&&mail.length===3,'the next evening it runs again (nobody logged yet that day: Ali, Sara and Tag)');
sheets.Settings.grid[6][1]=''; clock+=864e5; mail.length=0; ok(sendLoggingNudge().off===true&&mail.length===0,'a blank switch means off');
console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
