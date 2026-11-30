// Backend test: funds overview, year report and monthly scorecard, with expectations worked out independently from the data.
const fs=require('fs'); const crypto=require('crypto');
const src=fs.readFileSync(require('path').join(process.env.TRACKER_DIR||require('path').join(__dirname,'..'),'Code.gs'),'utf8');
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
  pad(['Summary email','a@b.c','','Groceries 🛒','Needs','No','','Ali','ali@x.com','Cash','','Zakat','Zakat 🤲',40000,U(2026,12,1)],16),
  pad(['Currency','PKR','','Food & Dining 🍔','Wants','No','','Sara','','Easypaisa','','Qurbani','Qurbani 🐐'],16),
  pad(['','','','Rent & Bills 🏠','Needs','Yes','','','','Bank Transfer'],16),
  pad(['','','','Education 📚','Culture','No'],16),pad(['','','','Other 📦','Extra','No'],16),
  pad(['','','','Zakat 🤲','Savings','No'],16),pad(['','','','Qurbani 🐐','Savings','No'],16)];
// Plan: Jan-Mar income 100,000 / fixed 40,000 / goal 20,000; from April 120,000 / 40,000 / 30,000. Column H = Zakat set-aside 2,000
const plan=[[],[],[],[U(2026,1,1),100000,40000,20000,'','','',2000],[U(2026,4,1),120000,40000,30000,'','','',2000]];
const planFor=m=>m>=4?{income:120000,fixed:40000,goal:30000}:{income:100000,fixed:40000,goal:20000};
// Expenses
const E=(d,cat,amt,person,pay,rem,type)=>[d,'M',0.5,cat,amt,pay,rem,'Android',person,'id'+Math.random(),type];
const data=[]; // {y,m,cat,amt,person,pay,rem,type}
const add=(y,m,d,cat,amt,person,pay,rem,type)=>data.push({y,m,d,cat,amt,person,pay,rem,type});
for(let m=1;m<=12;m++) add(2025,m,5,'Groceries 🛒',1000,'Ali','Cash','','Needs');
for(let m=1;m<=6;m++){ add(2026,m,3,'Groceries 🛒',m*1000,'Ali','Cash','','Needs'); add(2026,m,4,'Food & Dining 🍔',500,'Sara','Easypaisa','','Wants'); add(2026,m,1,'Rent & Bills 🏠',40000,'Ali','Bank Transfer','rent','Needs'); }
add(2026,3,9,'Education 📚',3000,'Ali','Cash','fees','Culture');
add(2026,4,12,'Other 📦',15000,'Ali','Cash','laptop repair','Extra');
add(2026,2,14,'Food & Dining 🍔',60000,'Sara','Bank Transfer','wedding hall','Wants');
add(2026,5,20,'Zakat 🤲',2000,'Ali','Cash','portion','Savings');
const exp=[['hdr']].concat(data.map(x=>E(U(x.y,x.m,x.d),x.cat,x.amt,x.person,x.pay,x.rem,x.type)));
// Funds ledger: opening B2.. ; rows Nov 2025 .. Jun 2026 ; collected B..I, spent J..Q, balance R..Y
const row=(d,c,sp,bl)=>{const r=[d];for(let i=0;i<8;i++)r.push(c[i]||0);for(let i=0;i<8;i++)r.push(sp[i]||0);for(let i=0;i<8;i++)r.push(bl[i]||0);for(let i=0;i<8;i++)r.push(0);return r;};
const zb=[12000,14000,16000,18000,20000,22000,22000,24000], qb=[1000,2000,3000,4000,5000,6000,7000,8000];
const months=[[2025,11],[2025,12],[2026,1],[2026,2],[2026,3],[2026,4],[2026,5],[2026,6]];
const funds=[[],['Opening balance',10000,0],[]].concat(months.map((ym,i)=>row(U(ym[0],ym[1],1),[2000,1000],[i===6?2000:0,0],[zb[i],qb[i]])));
const sheets={Settings:sheet(settings),Plan:sheet(plan),Expenses:sheet(exp),Funds:sheet(funds),Devices:sheet([['h']])};
global.SpreadsheetApp={getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n]||null,getSpreadsheetTimeZone:()=>'UTC'}),flush(){}};
global.LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})};
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
global.Utilities={formatDate:(d,tz,f)=>{const p=n=>String(n).padStart(2,'0');return f==='yyyy-MM-dd'?`${d.getUTCFullYear()}-${p(d.getUTCMonth()+1)}-${p(d.getUTCDate())}`:f==='HH:mm'?`${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`:MON[d.getUTCMonth()];},
  parseDate:s=>new Date(s+'T00:00:00Z'),getUuid:()=>crypto.randomUUID(),computeDigest:(a,s)=>Array.from(crypto.createHash('sha256').update(s,'utf8').digest()).map(b=>b>127?b-256:b),DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1}};
global.ContentService={createTextOutput:t=>({setMimeType(){return this;},getContent:()=>t}),MimeType:{JSON:1}};
global.CacheService={getScriptCache:()=>({get:()=>null,put(){},remove(){}})}; global.Logger={log(){}};
const RD=Date; let clock=Date.UTC(2026,5,15,10,0,0);   // today is 15 June 2026
global.Date=class extends RD{constructor(...a){if(a.length)super(...a);else super(clock);}static now(){return clock;} static [Symbol.hasInstance](x){return x instanceof RD;}};
(0,eval)(src.replace(/^const /gm,'var '));
const TOKEN='tok'.padEnd(40,'x'); sheets.Devices.grid.push(['dev1','Ali','phone',sha256hex_(TOKEN),new RD(),new RD(),'Active']);
const post=b=>JSON.parse(doPost({postData:{contents:JSON.stringify(b)}}).getContent());
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};
// independent expectations
const flex=(y,m)=>data.filter(x=>x.y===y&&x.m===m&&x.type!=='Savings'&&x.cat!=='Rent & Bills 🏠').reduce((s,x)=>s+x.amt,0);
const fixed=(y,m)=>data.filter(x=>x.y===y&&x.m===m&&x.cat==='Rent & Bills 🏠').reduce((s,x)=>s+x.amt,0);
const sav=(y,m)=>data.filter(x=>x.y===y&&x.m===m&&x.type==='Savings').reduce((s,x)=>s+x.amt,0);

ok(post({action:'year_report'}).error==='Not authorised'&&post({action:'funds_overview'}).error==='Not authorised','both reports need a signed-in phone');

// ======== funds overview ========
const fo=post({action:'funds_overview',token:TOKEN}); const fz=fo.funds[0], fq=fo.funds[1];
ok(fo.ok&&fo.funds.length===2&&fz.name==='Zakat'&&fq.name==='Qurbani','the overview lists every fund');
ok(fz.collectedToDate===10000+2000*8&&fz.spentToDate===2000&&fz.balance===24000,'Zakat: opening 10,000 + 8 months of 2,000 collected, 2,000 spent, balance 24,000 ('+[fz.collectedToDate,fz.spentToDate,fz.balance]+')');
ok(fz.thisMonthCollected===2000&&fz.thisMonthSpent===0&&fq.thisMonthCollected===1000,'this month\'s collection and spending for each fund');
ok(fq.collectedToDate===8000&&fq.spentToDate===0&&fq.balance===8000&&fq.status==='none'&&fq.target===0,'Qurbani: 8,000 collected, no target');
ok(fz.basis==='collected'&&fz.counted===26000&&fz.target===40000&&fz.targetDate==='2026-12-01'&&fz.status==='behind'&&fz.progress===65&&fz.remaining===14000&&fz.planned===2000&&fz.needed===Math.ceil(14000/6),'Zakat target counts what was collected (26,000): 65%, 14,000 to reach, behind (needs '+fz.needed+' a month against a plan of 2,000)');
ok(fo.totals.count===2&&fo.totals.balance===32000&&fo.totals.target===40000&&fo.totals.remaining===14000&&fo.totals.behind===1,'totals: balance 32,000, target 40,000, 14,000 to go, 1 behind');

// ======== year report 2026 ========
const y=post({action:'year_report',token:TOKEN,year:2026});
ok(y.ok&&y.year===2026&&y.months.length===6&&y.months[0].month==='2026-01'&&y.months[5].month==='2026-06','2026 lists January to June only (months to come are not shown)');
let allOk=true; const detail=[];
y.months.forEach((m,i)=>{ const mm=i+1, pl=planFor(mm), sp=flex(2026,mm), fx=fixed(2026,mm), left=pl.income-sp-fx;
  const good=m.spent===sp&&m.fixedPaid===fx&&m.savingsPaid===sav(2026,mm)&&m.income===pl.income&&m.goal===pl.goal&&m.left===left&&m.allowance===pl.income-pl.fixed-pl.goal&&m.variance===(pl.income-pl.fixed-pl.goal)-sp&&m.goalMet===(left>=pl.goal)&&m.savingsRate===Math.round(left/pl.income*100);
  if(!good){allOk=false;detail.push(JSON.stringify(m));} });
ok(allOk,'every month of the scorecard matches the independent calculation (spent, fixed, savings, income, left, allowance, variance, goal, savings rate)'+(allOk?'':' '+detail[0]));
const feb=y.months[1]; ok(feb.spent===62500&&feb.goalMet===false&&feb.variance<0&&feb.left===-2500,'February overspent: spent 62,500, over the allowance, goal not met, left -2,500');
ok(y.months[4].savingsPaid===2000&&y.months[4].spent===5500,'a Savings entry (the Zakat payment in May) is counted as savings, not as spending');
ok(y.months.every(m=>m.fixedPaid===40000),'fixed costs (rent) are kept apart in every month');
const T=y.totals, spentAll=[1,2,3,4,5,6].reduce((s,m)=>s+flex(2026,m),0), leftAll=[1,2,3,4,5,6].reduce((s,m)=>s+planFor(m).income-flex(2026,m)-fixed(2026,m),0), incAll=[1,2,3,4,5,6].reduce((s,m)=>s+planFor(m).income,0);
ok(T.spent===spentAll&&T.income===incAll&&T.left===leftAll&&T.fixedPaid===240000&&T.savingsPaid===2000,'year totals: spent '+spentAll+', income '+incAll+', left '+leftAll);
ok(T.savingsRate===Math.round(leftAll/incAll*100)&&T.avgSpent===Math.round(spentAll/6),'savings rate and the average month');
ok(T.monthsCounted===6&&T.goalMonths===6&&T.goalMet===5&&T.overAllowance===1,'goal met in 5 of 6 months; 1 month over its allowance');
ok(T.highest.month==='2026-02'&&T.highest.spent===62500&&T.lowest.month==='2026-01'&&T.lowest.spent===1500,'highest spending month is February, lowest is January');
ok(y.byType.Needs===21000&&y.byType.Wants===63000&&y.byType.Culture===3000&&y.byType.Extra===15000,'the Kakeibo split for the year ('+JSON.stringify(y.byType)+')');
ok(y.categories[0].category==='Food & Dining 🍔'&&y.categories[0].amount===63000&&y.categories[0].pct===Math.round(63000/spentAll*100)&&y.categories[0].avg===10500,'top category: Food & Dining 63,000 ('+y.categories[0].pct+'% of the year, 10,500 a month)');
ok(y.categories.map(c=>c.category).join('|')==='Food & Dining 🍔|Groceries 🛒|Other 📦|Education 📚','categories ranked: '+y.categories.map(c=>c.category).join('|'));
ok(!y.categories.some(c=>c.category==='Rent & Bills 🏠'||c.category==='Zakat 🤲'),'fixed-cost and Savings categories are not in the spending ranking');
ok(y.people[0].person==='Sara'&&y.people[0].amount===63000&&y.people[1].person==='Ali'&&y.people[1].amount===spentAll-63000,'by person: Sara 63,000, Ali the rest');
ok(y.payments[0].mode==='Bank Transfer'&&y.payments[0].amount===60000&&y.payments.reduce((s,p)=>s+p.amount,0)===spentAll,'by payment mode, adding up to the total');
ok(y.biggest.amount===60000&&y.biggest.date==='2026-02-14'&&y.biggest.remarks==='wedding hall'&&y.biggest.person==='Sara','the biggest single expense of the year');
ok(y.prev&&y.prev.year===2025&&y.prev.spent===12000,'the year before is there for comparison (2025: 12,000)');
const zf=y.funds.find(f=>f.name==='Zakat'), qf=y.funds.find(f=>f.name==='Qurbani');
ok(zf.startBalance===14000&&zf.collected===12000&&zf.spent===2000&&zf.endBalance===24000&&qf.startBalance===2000&&qf.collected===6000&&qf.spent===0&&qf.endBalance===8000,'funds in 2026: start balance + collected - spent = end balance for each');

// ======== 2025: no Plan that year, the full 12 months ========
const y25=post({action:'year_report',token:TOKEN,year:2025});
ok(y25.months.length===12&&y25.months.every(m=>m.spent===1000&&m.hasPlan===false&&m.left===null&&m.goalMet===null&&m.income===null),'2025: twelve months of 1,000, with no plan so no left / goal / rate');
ok(y25.totals.spent===12000&&y25.totals.income===0&&y25.totals.savingsRate===null&&y25.totals.goalMonths===0&&y25.totals.overAllowance===0&&y25.totals.avgSpent===1000,'2025 totals: spent 12,000, no income, no savings rate');
const z25=y25.funds.find(f=>f.name==='Zakat'); ok(z25&&z25.startBalance===10000&&z25.collected===4000&&z25.endBalance===14000&&y25.prev===null,'2025 funds start from the opening balance; no earlier year to compare');
// ======== edge cases ========
const y27=post({action:'year_report',token:TOKEN,year:2027}); ok(y27.ok&&y27.months.length===0&&y27.totals.spent===0&&y27.funds.length===0&&y27.biggest===null,'a future year is empty, not an error');
ok(post({action:'year_report',token:TOKEN,year:'abc'}).year===2026&&post({action:'year_report',token:TOKEN}).year===2026,'a missing or invalid year means the current year');
// the funds overview with the ledger missing
delete sheets.Funds; const fo2=post({action:'funds_overview',token:TOKEN}); ok(fo2.ok&&fo2.funds.length===2&&fo2.funds[0].balance===0,'without a Funds tab it still answers (zeros)');
const y2=post({action:'year_report',token:TOKEN,year:2026}); ok(y2.ok&&y2.funds.length===0&&y2.months.length===6,'and the year report still works');
console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
