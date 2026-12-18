// Backend test: the custom date range report, the entries behind a category (drill-down) and the trends.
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
      const o={getValues:()=>{const out=[];for(let i=0;i<nr;i++){const row=[];for(let j=0;j<nc;j++)row.push(g(r+i,c+j));out.push(row);}return out;},getValue:()=>g(r,c),getNotes:()=>{const out=[];for(let i=0;i<nr;i++)out.push(Array(nc).fill(''));return out;},
        setValue(v){set(r,c,v);return px;},setValues(vs){vs.forEach((row,i)=>row.forEach((v,j)=>set(r+i,c+j,v)));return px;}};
      const px=new Proxy(o,{get:(t,k)=>k in t?t[k]:(()=>px)});return px;}};
  return new Proxy(base,{get:(t,k)=>k in t?t[k]:(()=>any)});}
const U=(y,m,d)=>new Date(Date.UTC(y,m-1,d)); const pad=(a,n)=>{while(a.length<n)a.push('');return a;};
const settings=[];for(let i=0;i<14;i++)settings.push(pad([],21));
settings[0][0]='Setting';settings[0][1]='Value';
settings[1][0]='Summary email';settings[1][1]='a@b.c'; settings[2][0]='Currency';settings[2][1]='PKR'; settings[3][0]='Warn';settings[3][1]=80; settings[4][0]="Show everyone's entries in the app";settings[4][1]='Yes';
const cats=[['Groceries 🛒','Needs',''],['Snacks 🍫','Wants',''],['Rent & Bills 🏠','Needs','Yes'],['Zakat 🤲','Savings',''],['Transport 🚗','Needs',''],['Fun 🎈','Culture','']]; cats.forEach((c,i)=>{settings[1+i][3]=c[0];settings[1+i][4]=c[1];settings[1+i][5]=c[2];});
[['Ali','ali@x.com'],['Sara','sara@x.com'],['Hamza','']].forEach((x,i)=>{settings[1+i][7]=x[0];settings[1+i][8]=x[1];});
[['Cash','Cash & Over-the-Counter'],['IBFT','Bank Transfers & Rails']].forEach((x,i)=>{settings[1+i][9]=x[0];settings[1+i][10]=x[1];});
const E=(d,person,cat,amt,type,device,fa,pay)=>{const r=[d,'M',0.5,cat,amt,pay||'Cash','',device||'Android',person,'id'+Math.random(),type];if(fa)r.push(fa);return r;};
const exp=[['hdr'],
  E(U(2026,6,3),'Sara','Snacks 🍫',1200,'Wants'),E(U(2026,6,10),'Sara','Snacks 🍫',800,'Wants'),E(U(2026,6,5),'Sara','Groceries 🛒',3000,'Needs'),E(U(2026,6,1),'Sara','Rent & Bills 🏠',40000,'Needs'),
  E(U(2026,6,12),'Sara','Zakat 🤲',2000,'Savings'),E(U(2026,5,20),'Sara','Snacks 🍫',4000,'Wants'),E(U(2026,6,14),'SARA ','Snacks 🍫',300,'Wants'),
  E(U(2026,6,4),'Ali','Snacks 🍫',500,'Wants'),E(U(2026,6,8),'Hamza','Snacks 🍫',3500,'Wants'),E(U(2026,6,9),'Ali','Zakat 🤲',4000,'Savings','Recurring'),E(U(2026,6,11),'Ali','Zakat 🤲',700,'Savings','Android','Deposit'),
  E(U(2026,5,2),'Ali','Groceries 🛒',2500,'Needs'),E(U(2026,5,10),'Ali','Transport 🚗',600,'Needs','Android','','IBFT'),E(U(2026,5,1),'Ali','Rent & Bills 🏠',40000,'Needs'),
  E(U(2026,4,15),'Ali','Groceries 🛒',1500,'Needs'),E(U(2026,4,5),'Sara','Snacks 🍫',100,'Wants'),E(U(2025,12,20),'Ali','Fun 🎈',900,'Culture')];
const sheets={Settings:sheet(settings),Expenses:sheet(exp),Plan:sheet([[],[],[],[U(2026,1,1),100000,40000,20000]]),Funds:sheet([[]]),Devices:sheet([['h']]),Audit:sheet([['w']])};
global.SpreadsheetApp={getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n]||null,getSpreadsheetTimeZone:()=>'UTC'}),flush(){}};
global.LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})};
global.MailApp={sendEmail:m=>{mail.push(m);}};
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
global.Utilities={formatDate:(d,tz,f)=>{const p=n=>String(n).padStart(2,'0');return f==='yyyy-MM-dd'?`${d.getUTCFullYear()}-${p(d.getUTCMonth()+1)}-${p(d.getUTCDate())}`:f==='HH:mm'?`${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`:MON[d.getUTCMonth()];},
  parseDate:s=>new Date(s+'T00:00:00Z'),getUuid:()=>crypto.randomUUID(),computeDigest:(a,s)=>Array.from(crypto.createHash('sha256').update(s,'utf8').digest()).map(b=>b>127?b-256:b),DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1}};
global.ContentService={createTextOutput:t=>({setMimeType(){return this;},getContent:()=>t}),MimeType:{JSON:1}};
global.CacheService={getScriptCache:()=>({get:()=>null,put(){},remove(){}})}; global.Logger={log(){}};
const RD=Date; let clock=Date.UTC(2026,5,15,10,0,0);
global.Date=class extends RD{constructor(...a){if(a.length)super(...a);else super(clock);}static now(){return clock;} static [Symbol.hasInstance](x){return x instanceof RD;}};
(0,eval)(src.replace(/^const /gm,'var '));
const TA='ali'.padEnd(40,'a'), TS='sara'.padEnd(40,'s');
sheets.Devices.grid.push(['d1','Ali','phone',sha256hex_(TA),new RD(),new RD(),'Active'],['d2','Sara','phone',sha256hex_(TS),new RD(),new RD(),'Active']);
const post=(tok,a,b={})=>JSON.parse(doPost({postData:{contents:JSON.stringify(Object.assign({action:a,token:tok},b))}}).getContent());
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};
const sara=a=>a.find(x=>x.person==='Sara'), hamza=a=>a.find(x=>x.person==='Hamza');


const near=(a,b)=>Math.abs(a-b)<0.5;
// ================= range_report =================
ok(post('wrong','range_report',{from:'2026-06-01',to:'2026-06-15'}).error==='Not authorised','the range report needs a signed-in phone');
ok(post(TA,'range_report',{from:'x',to:'2026-06-15'}).error==='Invalid date'&&post(TA,'range_report',{to:'2026-06-15'}).error==='Invalid date'&&post(TA,'range_report',{from:'2026-06-15',to:'2026-06-01'}).error==='Invalid range'&&post(TA,'range_report',{from:'2020-01-01',to:'2026-06-15'}).error==='Range too long','a bad or missing date, a start after the end, or more than about five years is refused');
let r=post(TA,'range_report',{from:'2026-06-01',to:'2026-06-15'});
ok(r.ok&&r.days===15&&r.elapsed===15&&r.stats.spent===9300&&r.stats.fixedPaid===40000&&r.stats.savingsPaid===6700&&r.stats.count===6,'June 1 to 15: spending 9,300 in 6 entries; the rent (40,000, a fixed cost) and the Zakat entries (6,700, Savings) are counted apart, as in the year report');
ok(r.stats.avgPerDay===620&&r.stats.avgPerEntry===1550,'an average of 620 a day and 1,550 an entry');
ok(r.byType.Wants===6300&&r.byType.Needs===3000&&r.byType.Culture===0,'by Kakeibo type: Wants 6,300, Needs 3,000');
ok(r.categories.map(c=>c.category+':'+c.amount+':'+c.pct).join()==='Snacks 🍫:6300:68,Groceries 🛒:3000:32','categories ranked with their share of the total (68% and 32%); fixed and Savings categories are not in the list');
ok(r.people.map(x=>x.person+':'+x.amount).join()==='Sara:5300,Hamza:3500,Ali:500','people ranked, with "SARA " (a different spelling) merged into Sara (5,300 = 1,200 + 800 + 3,000 + 300)');
ok(r.payGroups.map(x=>x.group+':'+x.amount).join()==='Cash & Over-the-Counter:9300'&&r.payments.map(x=>x.mode+':'+x.amount).join()==='Cash:9300','payment modes and their groups');
ok(r.series.kind==='daily'&&r.series.points.length===15&&r.series.points[0].key==='2026-06-01'&&r.series.points[14].key==='2026-06-15'&&r.series.points.filter(x=>x.spent>0).map(x=>x.key.slice(8)+':'+x.spent).join()==='03:1200,04:500,05:3000,08:3500,10:800,14:300','up to 62 days it gives a daily series, a point for every day (zero days included)');
ok(r.biggest.amount===3500&&r.biggest.person==='Hamza'&&r.biggest.date==='2026-06-08'&&r.biggest.category==='Snacks 🍫','the biggest single expense');
ok(r.prev.from==='2026-05-17'&&r.prev.to==='2026-05-31'&&r.prev.spent===4000,'the period just before, of the same length (17 to 31 May), for comparison: 4,000');
let lr=post(TA,'range_report',{from:'2026-04-01',to:'2026-06-15'}); ok(lr.days===76&&lr.series.kind==='monthly'&&lr.series.points.map(x=>x.key+':'+x.spent).join()==='2026-04:1600,2026-05:7100,2026-06:9300','over 62 days the series is monthly (Apr 1,600, May 7,100, Jun 9,300)');
let fr=post(TA,'range_report',{from:'2026-06-01',to:'2026-06-30'}); ok(fr.days===30&&fr.elapsed===15&&fr.stats.spent===9300&&fr.stats.avgPerDay===620,'a range that runs into the future is averaged over the days so far (30 days, 15 passed: 620 a day)');
let ff=post(TA,'range_report',{from:'2026-07-01',to:'2026-07-31'}); ok(ff.ok&&ff.elapsed===0&&ff.stats.spent===0&&ff.stats.avgPerDay===0&&ff.stats.avgPerEntry===0&&ff.categories.length===0&&ff.biggest===null,'a range wholly in the future is empty, with no division by zero');
let one=post(TA,'range_report',{from:'2026-06-08',to:'2026-06-08'}); ok(one.days===1&&one.stats.spent===3500&&one.series.points.length===1&&one.prev.from==='2026-06-07'&&one.prev.to==='2026-06-07','a single day works (3,500; the day before is compared)');
ok(post(TA,'range_report',{from:'2025-01-01',to:'2025-06-30'}).stats.spent===0,'a range with no entries is empty, not an error');
settings[4][1]='No'; let rp=post(TA,'range_report',{from:'2026-06-01',to:'2026-06-15'}); ok(rp.people.length===1&&rp.people[0].person==='Ali'&&rp.limitedToMine===true&&rp.stats.spent===9300,'with everyone\'s entries switched off, the people list shows only the caller (the totals stay as they are)');
let yr=post(TA,'year_report',{year:2026}); ok(yr.ok&&yr.people.length===1&&yr.people[0].person==='Ali'&&yr.limitedToMine===true,'the year report\'s people list follows the same rule'); settings[4][1]='Yes';
yr=post(TA,'year_report',{year:2026}); ok(yr.people.length>=3,'and shows everyone again when it is switched on');
// ================= category_entries =================
ok(post('wrong','category_entries',{category:'Snacks',from:'2026-06-01',to:'2026-06-30'}).error==='Not authorised','the drill-down needs a signed-in phone');
ok(post(TA,'category_entries',{from:'2026-06-01',to:'2026-06-30'}).error==='Invalid category'&&post(TA,'category_entries',{category:'Snacks',from:'x',to:'2026-06-30'}).error==='Invalid date'&&post(TA,'category_entries',{category:'Snacks',from:'2026-06-30',to:'2026-06-01'}).error==='Invalid range','a missing category, a bad date or a reversed range is refused');
let c=post(TA,'category_entries',{category:'Snacks 🍫',from:'2026-06-01',to:'2026-06-30'});
ok(c.ok&&c.scope==='all'&&c.limitedToMine===false&&c.count===5&&c.total===6300&&c.entries.map(e=>e.date.slice(8)+':'+e.amount+':'+e.person.trim()).join()==='14:300:SARA,10:800:Sara,08:3500:Hamza,04:500:Ali,03:1200:Sara','the entries behind Snacks in June, everyone\'s, newest first: 5 entries, 6,300 (as the report\'s total)');
ok(post(TA,'category_entries',{category:'snacks',from:'2026-06-01',to:'2026-06-30'}).count===5&&post(TA,'category_entries',{category:' SNACKS ',from:'2026-06-01',to:'2026-06-30'}).total===6300,'the category is found ignoring case, emoji and spaces');
let cm=post(TA,'category_entries',{category:'Snacks',from:'2026-06-01',to:'2026-06-30',scope:'mine'}); ok(cm.scope==='mine'&&cm.limitedToMine===false&&cm.count===1&&cm.total===500&&cm.entries[0].mine===true,'"mine" lists only the caller\'s (Ali: 500)');
ok(post(TA,'category_entries',{category:'Rent & Bills',from:'2026-06-01',to:'2026-06-30'}).total===40000&&post(TA,'category_entries',{category:'Zakat',from:'2026-06-01',to:'2026-06-30'}).count===3,'a fixed-cost or Savings category can be listed too (rent 40,000; the 3 Zakat entries)');
ok(post(TA,'category_entries',{category:'Snacks',from:'2026-06-04',to:'2026-06-04'}).count===1&&post(TA,'category_entries',{category:'Nothing',from:'2026-01-01',to:'2026-12-31'}).count===0&&post(TA,'category_entries',{category:'Nothing',from:'2026-01-01',to:'2026-12-31'}).entries.length===0,'dates are inclusive; no matches is an empty list');
settings[4][1]='No'; let co=post(TA,'category_entries',{category:'Snacks',from:'2026-06-01',to:'2026-06-30'}); ok(co.ok&&co.scope==='mine'&&co.limitedToMine===true&&co.count===1&&co.total===500&&co.entries.every(e=>e.mine),'with everyone\'s entries switched off, only your own are listed, and the reply says it was limited'); settings[4][1]='Yes';
DRILL_MAX=2; let cb=post(TA,'category_entries',{category:'Snacks',from:'2026-06-01',to:'2026-06-30'}); ok(cb.entries.length===2&&cb.count===5&&cb.total===6300&&cb.truncated===true&&cb.limit===2,'at the size limit it lists the newest and says so, but the count and total cover them all'); DRILL_MAX=300;
// ================= trends =================
ok(post('wrong','trends').error==='Not authorised','trends need a signed-in phone');
let t=post(TA,'trends'); ok(t.ok&&t.by==='category'&&t.months.join()==='2026-01,2026-02,2026-03,2026-04,2026-05,2026-06'&&t.includeFixed===false&&t.limitedToMine===false,'by default: by category, the last 6 months ending this month, fixed costs left out');
const row=(r,n)=>r.rows.find(x=>x.name===n);
ok(t.rows.map(x=>x.name).join()==='Snacks 🍫,Groceries 🛒,Transport 🚗'&&row(t,'Snacks 🍫').values.join()==='0,0,0,100,4000,6300'&&row(t,'Snacks 🍫').total===10400&&row(t,'Groceries 🛒').values.join()==='0,0,0,1500,2500,3000'&&row(t,'Transport 🚗').values.join()==='0,0,0,0,600,0','rows ranked by total, with a value for each month (Snacks 100, 4,000, 6,300)');
ok(t.totals.join()==='0,0,0,1600,7100,9300'&&t.grandTotal===18000,'monthly totals and the grand total (18,000): Savings entries are never counted, and neither is rent');
let tf=post(TA,'trends',{includeFixed:true}); ok(tf.includeFixed===true&&row(tf,'Rent & Bills 🏠').values.join()==='0,0,0,0,40000,40000'&&tf.rows[0].name==='Rent & Bills 🏠'&&post(TA,'trends',{includeFixed:'true'}).includeFixed===true,'with fixed costs included the rent shows (and ranks first); "true" as text works too');
ok(post(TA,'trends',{includeFixed:true}).rows.every(x=>x.name!=='Zakat 🤲'),'Savings categories never appear');
let t12=post(TA,'trends',{months:12}); ok(t12.months.length===12&&t12.months[0]==='2025-07'&&t12.months[11]==='2026-06'&&row(t12,'Fun 🎈').values[5]===900&&row(t12,'Fun 🎈').total===900,'12 months reaches back across the year end (July 2025 to June 2026, Fun in December)');
ok(post(TA,'trends',{months:1}).months.length===3&&post(TA,'trends',{months:100}).months.length===24&&post(TA,'trends',{months:'abc'}).months.length===6,'the number of months is kept between 3 and 24 (junk gives 6)');
let tp=post(TA,'trends',{by:'person'}); ok(tp.by==='person'&&tp.rows.map(x=>x.name).join()==='Sara,Ali,Hamza'&&row(tp,'Sara').values.join()==='0,0,0,100,4000,5300'&&row(tp,'Ali').values.join()==='0,0,0,1500,3100,500'&&row(tp,'Hamza').values.join()==='0,0,0,0,0,3500','by person: Sara, Ali, Hamza, with "SARA " merged into Sara');
settings[4][1]='No'; let tl=post(TA,'trends',{by:'person'}); ok(tl.limitedToMine===true&&tl.rows.length===1&&tl.rows[0].name==='Ali'&&tl.totals.join()==='0,0,0,1500,3100,500'&&post(TA,'trends',{by:'category'}).limitedToMine===false&&post(TA,'trends',{by:'category'}).rows.length===3,'with everyone\'s entries switched off, by person gives only the caller (and totals of only theirs); by category is unaffected'); settings[4][1]='Yes';
// more than eight rows: the rest together as "Other"
for(let i=1;i<=10;i++){ sheets.Expenses.grid.push(E(U(2026,6,2),'Ali','Cat'+i,i*10,'Wants')); }
let tb=post(TA,'trends'); const oth=tb.rows[tb.rows.length-1]; ok(tb.rows.length===9&&oth.name==='Other'&&oth.other===true&&tb.other===true&&tb.rows.slice(0,8).every(x=>!x.other),'more than 8 rows: the top 8 and the rest together as "Other"');
ok(tb.totals[5]===9300+550&&tb.rows.reduce((s,x)=>s+x.values[5],0)===tb.totals[5]&&oth.total===oth.values.reduce((a,b)=>a+b,0),'and the total for June still adds up (9,850) with "Other" included');
console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
