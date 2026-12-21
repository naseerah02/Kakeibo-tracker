// Backend test: income (private per person, no duplicates on retry, month totals, delete only your own).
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
ok(!sheets.Income,'before the first income there is no Income tab');
const inc1=post(TA,'income_add',{id:'i1',amount:80000,source:'Salary',date:'2026-06-01',remarks:'June'});
ok(inc1.ok===true&&!!sheets.Income&&sheets.Income.grid[0][0]==='Date'&&sheets.Income.grid.length===2,'the first income makes the tab (with a header) and adds one row, no setup() needed');
ok(post(TA,'income_add',{id:'i1',amount:80000,source:'Salary',date:'2026-06-01'}).duplicate===true&&sheets.Income.grid.length===2,'sending the same id again (a retry) is accepted but adds nothing');
post(TA,'income_add',{id:'i2',amount:5000.5,source:'Rent',date:'2026-06-10'}); post(TA,'income_add',{id:'i3',amount:70000,source:'Salary',date:'2026-05-01'}); post(TS,'income_add',{id:'s1',amount:30000,source:'Job',date:'2026-06-03'});
const m=post(TA,'income_month',{ym:'2026-06'});
ok(m.ok&&m.total===85000.5&&m.items.length===2&&m.items[0].source==='Rent'&&m.items[1].source==='Salary','your June total and entries, newest first ('+m.total+')');
ok(post(TA,'income_month',{ym:'2026-05'}).total===70000&&post(TA,'income_month',{ym:'2026-04'}).total===0,'other months are separate; an empty month is 0');
ok(post(TS,'income_month',{ym:'2026-06'}).total===30000&&!post(TS,'income_month',{ym:'2026-06'}).items.some(x=>x.id==='i1'),'Sara sees only her own income');
ok(post(TA,'income_add',{id:'x',amount:0,date:'2026-06-01'}).error==='Invalid amount'&&post(TA,'income_add',{id:'x',amount:-5}).error==='Invalid amount'&&post(TA,'income_add',{id:'x',amount:'abc'}).error==='Invalid amount','zero, negative and text amounts are refused');
ok(post(TA,'income_add',{id:'x',amount:5,date:'31/02/2026'}).error==='Invalid date'&&post(TA,'income_add',{amount:5}).error==='Invalid income entry','a bad date or a missing id is refused');
ok(post(TA,'income_month',{ym:'June'}).error==='Invalid month','a bad month is refused');
ok(post(TA,'income_add',{id:'i4',amount:1}).ok&&post(TA,'income_month',{ym:'2026-06'}).items.find(x=>x.id==='i4').source==='Income','no source gives the name "Income"');
ok(post(TS,'income_delete',{id:'i1'}).error==='Not your entry'&&post(TA,'income_month',{ym:'2026-06'}).items.some(x=>x.id==='i1'),'you cannot delete someone else\'s income');
ok(post(TA,'income_delete',{id:'i1'}).ok&&!post(TA,'income_month',{ym:'2026-06'}).items.some(x=>x.id==='i1')&&post(TA,'income_month',{ym:'2026-06'}).total===5001.5,'deleting your own removes it and the total drops');
ok(post(TA,'income_delete',{id:'nope'}).error==='Entry not found','an unknown id says so');
ok(post('bad'.padEnd(40,'b'),'income_add',{id:'z',amount:5}).error==='Not authorised'&&post('bad'.padEnd(40,'b'),'income_month',{ym:'2026-06'}).error==='Not authorised','a phone that is not signed in is refused');
ok(sheets.Audit.grid.some(r=>r[2]==='income_add')&&sheets.Audit.grid.some(r=>r[2]==='income_delete'),'adds and deletes are written to the Audit tab');
console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed'); process.exit(results.every(Boolean)?0:1);
