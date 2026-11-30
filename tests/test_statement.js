// Backend test: the fund statement, deposits (Recurring tab and the Deposit button) kept apart from spending, and the Funds ledger formulas.
const fs=require('fs'), path=require('path'), crypto=require('crypto');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..');
const src=fs.readFileSync(path.join(ROOT,'Code.gs'),'utf8');
const cn=s=>s.split('').reduce((n,c)=>n*26+c.charCodeAt(0)-64,0);
function a1(a){const m=a.match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/);const c1=cn(m[1]),r1=+m[2];return [r1,c1,m[4]?+m[4]-r1+1:1,m[3]?cn(m[3])-c1+1:1];}
function sheet(grid){const g=(r,c)=>{const v=(grid[r-1]||[])[c-1];return v===undefined?'':v;};
  const set=(r,c,v)=>{while(grid.length<r)grid.push([]);const row=grid[r-1];while(row.length<c)row.push('');row[c-1]=v;};
  const any=new Proxy(function(){},{get:()=>any,apply:()=>any});
  const base={grid,getLastRow:()=>grid.length,appendRow:r=>grid.push(r.slice()),
    getRange:(...args)=>{let r,c,nr,nc;if(typeof args[0]==='string')[r,c,nr,nc]=a1(args[0]);else{r=args[0];c=args[1];nr=args[2]||1;nc=args[3]||1;}
      const o={getValues:()=>{const out=[];for(let i=0;i<nr;i++){const row=[];for(let j=0;j<nc;j++)row.push(g(r+i,c+j));out.push(row);}return out;},getValue:()=>g(r,c),
        setValue(v){set(r,c,v);return this;},setValues(vs){vs.forEach((row,i)=>row.forEach((v,j)=>set(r+i,c+j,v)));return this;}};
      const px=new Proxy(o,{get:(t,k)=>k in t?t[k]:(()=>px)});return px;}};
  return new Proxy(base,{get:(t,k)=>k in t?t[k]:(()=>any)});}
const U=(y,m,d)=>new Date(Date.UTC(y,m-1,d)); const pad=(a,n)=>{while(a.length<n)a.push('');return a;};
const settings=[pad(['Setting','Value'],16),
  pad(['Summary email','a@b.c','','Groceries 🛒','Needs','No','','Ali','ali@x.com','Cash','','Zakat','Zakat 🤲',20000,U(2026,3,1),'','Balance'],17),
  pad(['Currency','PKR','','Zakat 🤲','Savings','No','','Sara','','Easypaisa','','Qurbani','Qurbani 🐐'],16),
  pad(['','','','Qurbani 🐐','Savings','No','','','','Other','','Hajj','Hajj 🕋',100000,U(2027,6,1)],16),
  pad(['','','','Hajj 🕋','Savings','No'],16),pad(['','','','Other 📦','Extra','No'],16)];
// Funds ledger: opening in row 2 (B..I); per month: collected B..I, spent J..Q, balance R..Y, deposits Z..AG
const row=(d,col,sp,bl,dp)=>{const r=[d];for(let i=0;i<8;i++)r.push(col[i]||0);for(let i=0;i<8;i++)r.push(sp[i]||0);for(let i=0;i<8;i++)r.push(bl[i]||0);for(let i=0;i<8;i++)r.push(dp[i]||0);return r;};
const funds=[[],['Opening balance',6000,0,500],[],
  row(U(2025,10,1),[4000,1000,1500],[0,0,0],[10000,1000,2000],[4000]),
  row(U(2025,11,1),[4000,1000,1500],[0,0,0],[14000,2000,3500],[4000]),
  row(U(2025,12,1),[4000,1000,1500],[500,0,0],[17500,3000,5000],[4000]),
  row(U(2026,1,1),[4000,1000,1500],[10200,0,300],[11300,4000,6200],[4000]),
  row(U(2026,2,1),[4000,1000,1500],[0],[15300,5000,7700],[0]),         // still to come: must not be counted
  row(U(2026,3,1),[4000,1000,1500],[0],[19300,6000,9200],[0])];
const E=(d,cat,amt,person,pay,rem,device,time=0.5)=>[d,'M',time,cat,amt,pay,rem,device,person,'id'+Math.random(),'Savings'];
const dep=(d,amt)=>E(d,'Zakat 🤲',amt,'Naseer','Bank Transfer','Monthly collection','Recurring',0.33);
const exp=[['hdr'],
  dep(U(2025,10,10),4000),dep(U(2025,11,10),4000),dep(U(2025,12,10),4000),dep(U(2026,1,10),4000),
  E(U(2026,1,10),'Zakat 🤲',10000,'Ali','Cash','portion 1','Android',0.5),
  E(U(2026,1,10),'Zakat 🤲',200,'Sara','Cash','later same day','Android',0.75),
  E(U(2025,12,5),'Zakat 🤲',500,'Sara','Easypaisa','small','Android',0.25),
  E(U(2025,6,14),'Zakat 🤲',5000,'Ayesha','Cash','Iffat aunty','Android',0.96),     // before the ledger starts
  E(U(2026,1,12),'Hajj 🕋',300,'Ali','Cash','booking','Android'),
  E(U(2026,1,3),'Groceries 🛒',900,'Ali','Cash','','Android')];
const sheets={Settings:sheet(settings),Funds:sheet(funds),Expenses:sheet(exp),Plan:sheet([[],[],[],[U(2025,10,1),100000,40000,20000]]),Devices:sheet([['h']])};
global.SpreadsheetApp={getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n]||null,getSpreadsheetTimeZone:()=>'UTC'}),flush(){}};
global.LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})};
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
global.Utilities={formatDate:(d,tz,f)=>{const p=n=>String(n).padStart(2,'0');return f==='yyyy-MM-dd'?`${d.getUTCFullYear()}-${p(d.getUTCMonth()+1)}-${p(d.getUTCDate())}`:f==='HH:mm'?`${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`:MON[d.getUTCMonth()];},
  parseDate:s=>new Date(s+'T00:00:00Z'),getUuid:()=>crypto.randomUUID(),computeDigest:(a,s)=>Array.from(crypto.createHash('sha256').update(s,'utf8').digest()).map(b=>b>127?b-256:b),DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1}};
global.ContentService={createTextOutput:t=>({setMimeType(){return this;},getContent:()=>t}),MimeType:{JSON:1}};
global.CacheService={getScriptCache:()=>({get:()=>null,put(){},remove(){}})}; global.Logger={log(){}};
const RD=Date; let clock=Date.UTC(2026,0,15,10,0,0);   // today is 15 January 2026
global.Date=class extends RD{constructor(...a){if(a.length)super(...a);else super(clock);}static now(){return clock;} static [Symbol.hasInstance](x){return x instanceof RD;}};
(0,eval)(src.replace(/^const /gm,'var '));
const TOKEN='tok'.padEnd(40,'x'); sheets.Devices.grid.push(['dev1','Ali','phone',sha256hex_(TOKEN),new RD(),new RD(),'Active']);
const post=b=>JSON.parse(doPost({postData:{contents:JSON.stringify(b)}}).getContent());
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};

ok(post({action:'fund_statement',fund:'Zakat'}).error==='Not authorised','a statement needs a signed-in phone');
ok(post({action:'fund_statement',token:TOKEN,fund:'Nothing'}).error==='Fund not found','an unknown fund is refused');
const z=post({action:'fund_statement',token:TOKEN,fund:'zakat'}); const f=z.fund;
ok(z.ok&&z.v===2&&f.name==='Zakat'&&f.category==='Zakat 🤲'&&f.ledgerStart==='2025-10','found by name in any case; reports the month the ledger starts');
ok(f.opening===6000&&f.collectedToDate===6000+16000&&f.spentToDate===10700&&f.balance===11300,'Zakat: opening 6,000 + collected 16,000 - spent 10,700 = balance 11,300 ('+JSON.stringify([f.opening,f.collectedToDate,f.spentToDate,f.balance])+')');
ok(f.collectedToDate-f.spentToDate===f.balance,'collected minus spent equals the balance');
ok(z.months.length===4&&z.months[0].month==='2025-10'&&z.months[3].month==='2026-01','only months up to today (February and March are still to come)');
ok(z.months[3].collected===4000&&z.months[3].spent===10200&&z.months[3].deposits===4000&&z.months[3].balance===11300,'each month: collected, spent, deposits and balance');
ok(z.depositCount===4&&z.depositTotal===16000&&z.deposits.length===4,'DEPOSITS: the four monthly collections made by the Recurring tab (4 deposits, 16,000)');
ok(z.deposits.every(d=>d.person==='Naseer'&&d.payment==='Bank Transfer'&&d.remarks==='Monthly collection'&&d.counted),'a deposit shows who, how and the remarks, and is counted');
ok(z.deposits[0].date==='2026-01-10'&&z.deposits[3].date==='2025-10-10','deposits are newest first');
ok(z.dispersalCount===3&&z.dispersalTotal===10700,'SPENDING: three payments totalling 10,700 are counted ('+z.dispersalCount+', '+z.dispersalTotal+')');
ok(z.dispersals.map(x=>x.remarks).join('|')==='later same day|portion 1|small|Iffat aunty','spending newest first, the time of day ordering the same day ('+z.dispersals.map(x=>x.remarks).join('|')+')');
ok(!z.dispersals.some(x=>x.remarks==='Monthly collection')&&!z.deposits.some(x=>x.remarks==='portion 1'),'a deposit never appears as spending, and spending never as a deposit');
const old=z.dispersals[3]; ok(old.counted===false&&old.person==='Ayesha'&&z.earlierCount===1&&z.dispersals.filter(x=>x.counted).length===3,'a payment from before the ledger started is listed but not counted ("earlier": 1)');
const q=post({action:'fund_statement',token:TOKEN,fund:'Qurbani'});
ok(q.fund.opening===0&&q.fund.collectedToDate===4000&&q.fund.spentToDate===0&&q.fund.balance===4000&&q.depositCount===0&&q.dispersalCount===0&&q.fund.status==='none','Qurbani: no deposits recorded, so the Plan\'s 1,000 a month is what was collected (4,000)');
const h=post({action:'fund_statement',token:TOKEN,fund:'Hajj'}); const hf=h.fund;
ok(hf.opening===500&&hf.collectedToDate===500+6000&&hf.spentToDate===300&&hf.balance===6200&&h.dispersalCount===1&&h.dispersals[0].remarks==='booking'&&h.depositCount===0,'a third fund (slot 2) reads its own columns: 500 + 6,000 - 300 = 6,200');
ok(f.basis==='balance'&&f.counted===11300&&f.target===20000&&f.targetDate==='2026-03-01'&&f.progress===Math.round(11300/20000*100)&&f.remaining===8700&&f.status==='behind','Zakat target counts the balance (set to Balance): 11,300 of 20,000 ('+f.progress+'%), 8,700 to reach');
ok(hf.basis==='collected'&&hf.counted===6500&&hf.progress===7,'a fund with no choice in Settings column Q counts everything collected: Hajj 6,500 of 100,000');
sheets.Funds.getMaxColumns=()=>26;
const old26=post({action:'fund_statement',token:TOKEN,fund:'Zakat'}); const oq=post({action:'fund_statement',token:TOKEN,fund:'Qurbani'});
ok(old26.ok&&old26.months[3].deposits===4000&&oq.ok&&oq.months[3].deposits===0,'a sheet with fewer columns (not rebuilt yet) does not break the statement');
delete sheets.Funds.getMaxColumns;
clock=Date.UTC(2025,8,1,10,0,0);
const early=post({action:'fund_statement',token:TOKEN,fund:'Zakat'});
ok(early.ok&&early.months.length===0&&early.fund.balance===6000&&early.fund.collectedToDate===6000&&early.fund.spentToDate===0&&early.depositCount===0&&early.dispersalCount===0&&early.earlierCount===8,'before the first Plan month: just the opening balance, all 8 entries listed as not counted');

// ===== manual deposits: the "Deposit to this fund" button =====
clock=Date.UTC(2026,0,15,10,0,0);
const nRows=()=>sheets.Expenses.grid.length, lastRow=()=>sheets.Expenses.grid[sheets.Expenses.grid.length-1];
let n0=nRows();
let r=post({action:'save',token:TOKEN,amount:'2,500',category:'Zakat',payment:'cash',remarks:'extra contribution',id:'dep-1',fundAction:'deposit',type:'Wants'});
ok(r.ok&&r.deposit===true&&r.type==='Savings'&&r.fund&&r.fund.name==='Zakat','a deposit is saved as type Savings (even if another type was sent) and the reply says it was a deposit');
ok(nRows()===n0+1&&lastRow()[11]==='Deposit'&&lastRow()[7]==='Android'&&lastRow()[10]==='Savings'&&lastRow()[3]==='Zakat 🤲','the row keeps the phone as Device Name and is marked Deposit in the Fund Action column');
ok(post({action:'save',token:TOKEN,amount:'2500',category:'Zakat',id:'dep-1',fundAction:'deposit'}).duplicate===true&&nRows()===n0+1,'retrying the same deposit does not add it twice');
ok(post({action:'save',token:TOKEN,amount:'100',category:'Groceries',id:'dep-2',fundAction:'deposit'}).error==='Invalid deposit'&&nRows()===n0+1,'a deposit to a category that is not a fund is refused (nothing saved)');
r=post({action:'save',token:TOKEN,amount:'300',category:'Zakat',payment:'cash',id:'sp-1'});
ok(r.ok&&r.deposit===false&&lastRow()[11]===''&&r.fund.name==='Zakat','a normal payment from the fund is not a deposit');
const z2=post({action:'fund_statement',token:TOKEN,fund:'Zakat'});
ok(z2.depositCount===5&&z2.depositTotal===16000+2500&&z2.deposits[0].remarks==='extra contribution'&&z2.deposits[0].person==='Ali'&&z2.deposits[0].payment==='Cash','the manual deposit is listed with the recurring ones: 5 deposits, total 18,500 ('+z2.depositCount+', '+z2.depositTotal+')');
ok(z2.dispersalCount===4&&z2.dispersalTotal===10700+300&&!z2.dispersals.some(x=>x.remarks==='extra contribution'),'and it is not in the spending list (spending only gained the 300 payment)');
const rec=post({action:'recent',token:TOKEN}); const byId=Object.fromEntries(rec.entries.map(e=>[e.id,e]));
ok(byId['dep-1'].deposit===true&&byId['sp-1'].deposit===false,'History marks which of your entries are deposits');
const up=post({action:'update',token:TOKEN,id:'dep-1',amount:3000,category:'Zakat 🤲',payment:'Cash',remarks:'corrected',date:'2026-01-15',time:'10:00'});
ok(up.ok&&sheets.Expenses.grid.find(x=>x[9]==='dep-1')[4]===3000&&sheets.Expenses.grid.find(x=>x[9]==='dep-1')[11]==='Deposit','editing a deposit keeps it a deposit');
ok(post({action:'fund_statement',token:TOKEN,fund:'Zakat'}).depositTotal===16000+3000,'and the corrected amount is what the statement counts');
ok(post({action:'fund_statement',token:TOKEN,fund:'Zakat'}).deposits.filter(x=>x.remarks==='Monthly collection').length===4,'monthly collections made before the Fund Action column existed are still deposits');

// ---- the ledger formulas (recorded, not run in Google Sheets)
{ const recd=[]; const chain=new Proxy({},{get:(t,p)=>p==='getValue'?()=>'':p==='getLastRow'?()=>0:p==='setFormulas'?(f=>{f.flat().forEach(x=>typeof x==='string'&&recd.push(x));return chain;}):p==='setFormula'?(f=>{recd.push(f);return chain;}):()=>chain});
  const rs=new Proxy({},{get:(t,p)=>p==='getLastRow'?()=>0:p==='getRange'?()=>chain:p==='getCharts'?()=>[]:()=>chain});
  const keep=global.SpreadsheetApp; global.SpreadsheetApp={getActiveSpreadsheet:()=>({getSheetByName:()=>rs,insertSheet:()=>rs,getSpreadsheetTimeZone:()=>'UTC'}),flush(){},newDataValidation:()=>chain,newConditionalFormatRule:()=>chain};
  buildFundsSheet_(global.SpreadsheetApp.getActiveSpreadsheet());
  let bad=0; recd.forEach(fm=>{const o=(fm.match(/\(/g)||[]).length,c=(fm.match(/\)/g)||[]).length,q2=(fm.match(/"/g)||[]).length; if(fm.startsWith('=')&&(o!==c||q2%2)){bad++;console.log('BAD',fm);}});
  ok(bad===0&&recd.length===36*33+32,'the Funds tab formulas are well formed ('+recd.length+' checked)');
  const setF=recd[32+1], paidF=recd[32+9], depF=recd[32+25], setF3=recd[32+3], depF3=recd[32+27];
  ok(/IF\(N\(Z4\)>0,Z4,/.test(setF)&&/Plan!\$H\$4:\$H\$39/.test(setF),'collected = this month\'s deposits (column Z) if there are any, otherwise the Plan\'s set-aside (column H)');
  ok(/-N\(Z4\)\)$/.test(paidF)&&/Settings!\$M2/.test(paidF),'spent = every entry in the category minus the deposits');
  ok(/Expenses!\$H\$2:\$H,"Recurring"/.test(depF)&&/Expenses!\$L\$2:\$L,"Deposit"/.test(depF)&&/Settings!\$M2/.test(depF),'deposits = entries with Device Name "Recurring" plus entries marked "Deposit" in the Fund Action column');
  ok(/IF\(N\(AB4\)>0,AB4,/.test(setF3)&&/Plan!\$J\$4:\$J\$39/.test(setF3)&&/Settings!\$M4/.test(depF3),'the third fund uses its own deposit column (AB) and Plan column (J)');
  global.SpreadsheetApp=keep; }
console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
