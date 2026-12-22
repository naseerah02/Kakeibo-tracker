// Backend test: personal allowances (pocket money) and the household history: settings, what counts, who sees what, paging, the emails.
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
// Settings: B2 email, categories D:G, people H:I, allowances S:U, B5 household switch
const settings=[];for(let i=0;i<12;i++)settings.push(pad([],21));
settings[0][0]='Setting';settings[0][1]='Value';
settings[1][0]='Summary email';settings[1][1]='a@b.c'; settings[2][0]='Currency';settings[2][1]='PKR'; settings[3][0]='Warn';settings[3][1]=80; settings[4][0]="Show everyone's entries in the app";settings[4][1]='Yes';
const cats=[['Groceries 🛒','Needs',''],['Snacks 🍫','Wants',''],['Rent & Bills 🏠','Needs','Yes'],['Zakat 🤲','Savings','']]; cats.forEach((c,i)=>{settings[1+i][3]=c[0];settings[1+i][4]=c[1];settings[1+i][5]=c[2];});
const people=[['Ali','ali@x.com'],['Sara','sara@x.com'],['Hamza','']]; people.forEach((x,i)=>{settings[1+i][7]=x[0];settings[1+i][8]=x[1];});
const allow=[['Sara',5000,'Groceries'],['Hamza',3000,''],['Nobody',0,''],['',900,'x']]; allow.forEach((x,i)=>{settings[1+i][18]=x[0];settings[1+i][19]=x[1];settings[1+i][20]=x[2];});
const E=(d,person,cat,amt,type,device,fa)=>{const r=[d,'M',0.5,cat,amt,'Cash','',device||'Android',person,'id'+Math.random(),type];if(fa)r.push(fa);return r;};
const exp=[['hdr'],
  E(U(2026,6,3),'Sara','Snacks 🍫',1200,'Wants'),E(U(2026,6,10),'Sara','Snacks 🍫',800,'Wants'),E(U(2026,6,5),'Sara','Groceries 🛒',3000,'Needs'),E(U(2026,6,1),'Sara','Rent & Bills 🏠',40000,'Needs'),
  E(U(2026,6,12),'Sara','Zakat 🤲',2000,'Savings'),E(U(2026,5,20),'Sara','Snacks 🍫',4000,'Wants'),E(U(2026,6,14),'SARA ','Snacks 🍫',300,'Wants'),
  E(U(2026,6,4),'Ali','Snacks 🍫',500,'Wants'),E(U(2026,6,8),'Hamza','Snacks 🍫',3500,'Wants'),E(U(2026,6,9),'Ali','Zakat 🤲',4000,'Savings','Recurring'),E(U(2026,6,11),'Ali','Zakat 🤲',700,'Savings','Android','Deposit')];
const sheets={Settings:sheet(settings),Expenses:sheet(exp),Plan:sheet([[],[],[],[U(2026,1,1),100000,40000,20000]]),Funds:sheet([[]]),Devices:sheet([['h']]),Audit:sheet([['w']])};
const mail=[];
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

// ---- settings
let cfg=getConfig_();
ok(cfg.allowances.length===2&&cfg.allowances[0].person==='Sara'&&cfg.allowances[0].amount===5000&&cfg.allowances[0].excluded.join()==='Groceries'&&cfg.allowances[1].person==='Hamza'&&cfg.allowances[1].amount===3000&&cfg.allowances[1].excluded.length===0,'allowances are read from Settings S to U; a row with no person or an amount of 0 is ignored ('+cfg.allowances.map(a=>a.person+':'+a.amount).join()+')');
ok(cfg.householdHistory===true,'"Yes" in B5 shows everyone\'s entries');
settings[4][1]='  NO '; ok(getConfig_().householdHistory===false,'"No" in any case or spacing switches it off'); settings[4][1]=''; ok(getConfig_().householdHistory===true,'a blank cell means on'); settings[4][1]='Yes';
ok(plainKey_('Groceries 🛒')==='groceries'&&plainKey_(' SARA ')==='sara'&&plainKey_('Rent & Bills 🏠')==='rentbills','names are compared ignoring case, emoji, spaces and punctuation');

// ---- what counts towards an allowance
const rows=readExpenses_(); let al=personalAllowances_(rows,'2026-06',getConfig_());
ok(sara(al).spent===2300&&sara(al).left===2700&&sara(al).pct===46&&sara(al).allowance===5000,'Sara: Snacks 1,200 + 800 + 300 (her name in capitals and with a space still counts) = 2,300 of 5,000, 2,700 left, 46%');
ok(hamza(al).spent===3500&&hamza(al).left===-500&&hamza(al).pct===117,'Hamza is over: 3,500 of 3,000, 500 over');
ok(sara(al).spent===2300,'what does NOT count: her Groceries (listed as not counted), her rent (a fixed cost), her Zakat payment (Savings) and last month\'s Snacks');
settings[1][20]=''; ok(sara(personalAllowances_(rows,'2026-06',getConfig_())).spent===5300,'with nothing in "not counted", her Groceries 3,000 count as well (5,300)'); settings[1][20]='Groceries';
settings[1][20]='groceries, snacks'; ok(sara(personalAllowances_(rows,'2026-06',getConfig_())).spent===0,'several categories can be listed, in any case and without the emoji'); settings[1][20]='Groceries';
ok(sara(personalAllowances_(rows,'2026-05',getConfig_())).spent===4000,'another month gives that month\'s figures (May: 4,000)');
ok(personalAllowances_(rows,'2026-06',getConfig_()).every(a=>a.person!=='Ali'),'a person with no allowance has no figures');

// ---- what the app receives
let c=post(TA,'config');
ok(c.budget.allowances.length===2&&c.budget.allowances.some(a=>a.person==='Sara'&&a.spent===2300),'the budget in the app\'s config carries every allowance (household view is on)');
let sv=post(TS,'save',{amount:'100',category:'Snacks',payment:'Cash',id:'s1',date:'2026-06-15'}); ok(sv.ok&&sara(sv.budget.allowances).spent===2400&&sara(sv.budget.allowances).left===2600,'saving an entry updates her allowance in the reply (2,400 spent, 2,600 left)');
sv=post(TS,'save',{amount:'700',category:'Groceries',payment:'Cash',id:'s2',date:'2026-06-15'}); ok(sara(sv.budget.allowances).spent===2400,'a Groceries entry (not counted) leaves it unchanged');
ok(post(TS,'save',{amount:'0',category:'Snacks',id:'s3'}).ok===false,'an entry of 0 is refused, as always');
// ---- summary detail
let sm=post(TA,'summary',{period:'month',detail:true,date:'2026-06-15'}); ok(sm.ok&&sm.allowances.length===2&&sara(sm.allowances).spent===2400,'the month report carries the allowances');
sm=post(TA,'summary',{period:'month',detail:true,date:'2026-06-15'}); ok(Array.isArray(sm.prev.byCategory),'the month report carries last month\'s categories'); sm=post(TA,'summary',{period:'month',date:'2026-06-15'}); ok(sm.prev.byCategory===undefined,'the plain summary does not'); 
// ---- household switch off: each phone only receives its own person's figures
settings[4][1]='No';
c=post(TA,'config'); ok(c.budget.allowances.length===0,'with everyone\'s entries switched off, Ali (no allowance) receives none');
c=post(TS,'config'); ok(c.budget.allowances.length===1&&c.budget.allowances[0].person==='Sara','and Sara receives only her own');
sm=post(TS,'summary',{period:'month',detail:true,date:'2026-06-15'}); ok(sm.allowances.length===1&&sm.allowances[0].person==='Sara','the month report is scoped the same way');
sv=post(TS,'save',{amount:'50',category:'Snacks',id:'s4',date:'2026-06-15'}); ok(sv.budget.allowances.length===1&&sv.budget.allowances[0].person==='Sara','and so is the reply to a save');
ok(post(TA,'household').error==='Household history is off','the household history refuses when it is off');
settings[4][1]='Yes';

// ---- the household history
ok(post('wrong','household').error==='Not authorised','the household history needs a signed-in phone');
let h=post(TA,'household');
ok(h.ok&&h.total===14&&h.entries.length===14&&h.entries.every((e,i,a)=>i===0||(a[i-1].date+a[i-1].time)>=(e.date+e.time)),'everyone\'s entries come newest first ('+h.total+' entries)');
ok(h.entries.slice(0,3).every(e=>e.date==='2026-06-15'&&e.person==='Sara')&&h.entries.slice(0,3).map(e=>e.amount).sort((a,b)=>a-b).join()==='50,100,700'&&h.entries[3].date==='2026-06-14','the three entries made today come first, then the 14th');
const mineAli=h.entries.filter(e=>e.mine); ok(mineAli.length>0&&mineAli.every(e=>/^ali/i.test(e.person)&&e.person==='Ali'),'the "mine" flag marks the caller\'s own entries (Ali sees his as his)');
ok(post(TS,'household').entries.filter(e=>e.mine).every(e=>/^sara/i.test(e.person)),'and Sara sees hers as hers (her "SARA " entry too)');
ok(h.people.join()==='Ali,Hamza,Sara','the people in the list are those who have entries ('+h.people.join('|')+')');
const dep=h.entries.concat(post(TA,'household',{limit:60}).entries).filter(e=>e.deposit); ok(dep.length>=2&&dep.every(e=>e.person==='Ali'&&e.type==='Savings'),'deposits to a fund (Recurring and manual) are flagged');
h=post(TA,'household',{person:'hamza'}); ok(h.total===1&&h.entries[0].person==='Hamza'&&h.entries[0].amount===3500&&h.entries[0].remarks===''&&h.entries[0].payment==='Cash','filtering by person works in any case and keeps the details');
h=post(TA,'household',{person:'sara'}); ok(h.total>=7&&h.entries.every(e=>/^sara/i.test(e.person)),'filtering by Sara includes "SARA " too');
const all=post(TA,'household',{limit:60}); ok(all.total===14&&all.entries.length===14&&all.hasMore===false,'a page holds up to 60: all 14 fit and there is no more');
let p1=post(TA,'household',{limit:5}), p2=post(TA,'household',{limit:5,offset:5});
ok(p1.entries.length===5&&p1.hasMore===true&&p2.entries.length===5&&p2.offset===5&&JSON.stringify(p1.entries)!==JSON.stringify(p2.entries)&&p1.entries.concat(p2.entries).every((e,i,a)=>i===0||(a[i-1].date+a[i-1].time)>=(e.date+e.time)),'paging with offset gives the next entries, still in order');
const last=post(TA,'household',{limit:5,offset:Math.floor((p1.total-1)/5)*5}); ok(last.hasMore===false&&last.entries.length>=1,'the last page says there is no more');
ok(post(TA,'household',{offset:9999}).entries.length===0&&post(TA,'household',{limit:1000}).entries.length<=60&&post(TA,'household',{limit:-4}).entries.length===1&&post(TA,'household',{offset:'abc'}).offset===0,'an offset past the end gives nothing; limit is kept between 1 and 60; junk is ignored');

// ---- emails
const html=summaryHtml_('Your monthly summary',computeStats_(rows,'month','2026-06-15',getConfig_()),{label:'May',spent:0},[],null,[],[],personalAllowances_(rows,'2026-06',getConfig_()));
ok(html.includes('Personal allowances')&&html.includes('Sara: PKR 2,300 of PKR 5,000 (46%)')&&html.includes('Hamza: PKR 3,500 of PKR 3,000 (117%)')&&html.includes('over by PKR 500'),'the summary email lists each allowance and flags the one that is over');
ok(!summaryHtml_('t',computeStats_(rows,'month','2026-06-15',getConfig_()),{label:'May',spent:0},[],null,[],[],[]).includes('Personal allowances'),'with no allowances the section is left out');
mail.length=0; sendWeeklySummary(); ok(mail.length===1&&mail[0].htmlBody.includes('Personal allowances')&&/Sara: PKR/.test(mail[0].htmlBody),'the weekly email includes them (month so far)');
mail.length=0; sendMonthlySummary(); ok(mail.length===1&&mail[0].htmlBody.includes('Personal allowances')&&/Sara: PKR 4,000 of PKR 5,000 \(80%\)/.test(mail[0].htmlBody),'the monthly email uses the month that ended (May: Sara 4,000 of 5,000)');
// ---- the monthly email carries the report as a PDF
Utilities.newBlob=(c,t,n)=>({getAs:ty=>({setName:nm=>({name:nm,type:ty,from:n,html:c})})});
mail.length=0; sendMonthlySummary(); ok(mail.length===1&&mail[0].attachments&&mail[0].attachments.length===1&&/^Monthly summary 2026-\d\d\.pdf$/.test(mail[0].attachments[0].name)&&mail[0].attachments[0].type==='application/pdf'&&mail[0].attachments[0].html.includes('Personal allowances'),'the monthly email has the report attached as a PDF');
mail.length=0; sendWeeklySummary(); ok(mail.length===1&&!mail[0].attachments,'the weekly email has no PDF');
Utilities.newBlob=()=>{throw new Error('no converter');};
mail.length=0; sendMonthlySummary(); ok(mail.length===1&&!mail[0].attachments&&mail[0].htmlBody.includes('Personal allowances'),'if the PDF cannot be made the email still goes out without it');
delete Utilities.newBlob;
// ---- export of a date range
ok(post('wrong','export_entries',{from:'2026-06-01',to:'2026-06-30'}).error==='Not authorised','the export needs a signed-in phone');
ok(post(TA,'export_entries',{from:'x',to:'2026-06-30'}).error==='Invalid date'&&post(TA,'export_entries',{to:'2026-06-30'}).error==='Invalid date'&&post(TA,'export_entries',{from:'2026-06-30',to:'2026-06-01'}).error==='Invalid range','a bad or missing date, or a start after the end, is refused');
let ex1=post(TA,'export_entries',{from:'2026-06-01',to:'2026-06-30'});
ok(ex1.ok&&ex1.scope==='mine'&&ex1.entries.length===3&&ex1.entries.every(e=>e.person==='Ali'&&e.mine)&&ex1.total===3&&ex1.truncated===false,'by default it exports your own entries (Ali: 3 in June)');
ok(ex1.entries.map(e=>e.date).join()==='2026-06-04,2026-06-09,2026-06-11'&&ex1.entries.map(e=>e.amount).join()==='500,4000,700'&&ex1.entries[1].deposit===true&&ex1.entries[2].deposit===true&&ex1.entries[0].deposit===false,'oldest first, with the amount, type and the deposit flag (the recurring and the manual deposit)');
let exa=post(TA,'export_entries',{from:'2026-06-01',to:'2026-06-30',scope:'all'});
ok(exa.ok&&exa.scope==='all'&&exa.total===13&&new Set(exa.entries.map(e=>e.person.trim().toLowerCase())).size===3&&exa.entries.every((e,i,a)=>i===0||(a[i-1].date+a[i-1].time)<=(e.date+e.time)),'"all" exports everyone\'s (13 in June, three people), oldest first');
ok(post(TS,'export_entries',{from:'2026-06-01',to:'2026-06-30'}).entries.every(e=>/^sara/i.test(e.person))&&post(TS,'export_entries',{from:'2026-06-01',to:'2026-06-30'}).total>=7,'Sara\'s own export includes her entry written as "SARA " too');
ok(post(TA,'export_entries',{from:'2026-06-04',to:'2026-06-04',scope:'all'}).entries.map(e=>e.amount).join()==='500'&&post(TA,'export_entries',{from:'2026-06-03',to:'2026-06-04',scope:'all'}).total===2,'both dates are included (a single day, and a two-day range)');
ok(post(TA,'export_entries',{from:'2026-05-01',to:'2026-05-31',scope:'all'}).entries.map(e=>e.amount).join()==='4000'&&post(TA,'export_entries',{from:'2030-01-01',to:'2030-12-31'}).total===0,'another month gives that month (May: Sara\'s 4,000); a range with nothing gives an empty list, not an error');
EXPORT_MAX=3; let tr=post(TA,'export_entries',{from:'2026-06-01',to:'2026-06-30',scope:'all'}); ok(tr.entries.length===3&&tr.total===13&&tr.truncated===true&&tr.limit===3,'at the size limit it returns the first entries and says it was cut ('+tr.entries.length+' of '+tr.total+')'); EXPORT_MAX=5000;
settings[4][1]='No'; ok(post(TA,'export_entries',{from:'2026-06-01',to:'2026-06-30',scope:'all'}).error==='Household history is off'&&post(TA,'export_entries',{from:'2026-06-01',to:'2026-06-30'}).ok===true,'with everyone\'s entries switched off, "all" is refused but your own still export'); settings[4][1]='Yes';
console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
