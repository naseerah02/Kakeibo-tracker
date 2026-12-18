// Backend test: the loans and lending tracker: adding, repaying, who sees what, totals and status, sorting, deleting, reminders.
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
settings[0][0]='Setting';settings[0][1]='Value'; settings[1][0]='Summary email';settings[1][1]='';settings[2][0]='Currency';settings[2][1]='PKR';settings[3][0]='Warn';settings[3][1]=80; settings[4][0]='Show everyone';settings[4][1]='Yes'; settings[5][0]='Loans shared';settings[5][1]='Yes';
[['Ali','ali@x.com'],['Sara','sara@x.com'],['Noemail','']].forEach((x,i)=>{settings[1+i][7]=x[0];settings[1+i][8]=x[1];});
const sheets={Settings:sheet(settings),Expenses:sheet([['hdr']]),Plan:sheet([[]]),Funds:sheet([[]]),Devices:sheet([['h']]),Audit:sheet([['w']])};
const mail=[];
global.SpreadsheetApp={getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n]||null,insertSheet:n=>{sheets[n]=sheet([[]]);return sheets[n];},getSpreadsheetTimeZone:()=>'UTC'}),flush(){}};
global.LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})};
global.MailApp={sendEmail:m=>{mail.push(m);},getRemainingDailyQuota:()=>90};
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
const plus=n=>{const d=new RD(clock+n*864e5);return d.toISOString().slice(0,10);};

// ---- access and the empty start
ok(['loans_list','loan_save','loan_repay','loan_delete','loan_payment_delete'].every(a=>post('wrong',a).error==='Not authorised'),'every loan action needs a signed-in phone');
let l0=post(TA,'loans_list'); ok(l0.ok&&l0.loans.length===0&&l0.totals.owedToYou===0&&l0.totals.youOwe===0&&l0.defaultShared===true&&!!sheets.Loans&&!!sheets.LoanPayments,'the first call makes the Loans and LoanPayments tabs; no loans yet; new loans are shared by default');
ok(sheets.Loans.grid[0].join()==='ID,Direction,Person,Amount,Date,Due date,Notes,Visible to everyone,Owner,Created,Last reminder'&&sheets.LoanPayments.grid[0].join()==='ID,Loan ID,Date,Amount,Note,Recorded by','the tabs have their headings');
// ---- adding
let a=post(TA,'loan_save',{direction:'lent',person:'  Hamza  ',amount:'50,000',due:plus(30),notes:'for the shop'});
ok(a.ok&&a.loan.person==='Hamza'&&a.loan.direction==='lent'&&a.loan.amount===50000&&a.loan.date===plus(0)&&a.loan.due===plus(30)&&a.loan.notes==='for the shop'&&a.loan.shared===true&&a.loan.mine===true&&/^[a-f0-9]{8}$/.test(a.loan.id),'a loan: person trimmed, amount with a comma read, today\'s date by default, shared by default, an 8-character id');
ok(a.loan.repaid===0&&a.loan.outstanding===50000&&a.loan.status==='open'&&a.loan.daysToDue===30&&a.totals.owedToYou===50000&&a.totals.youOwe===0&&a.totals.open===1,'outstanding 50,000, open, 30 days to go; "owed to you" 50,000');
ok(sheets.Loans.grid[1].slice(1,9).join()==='Lent,Hamza,50000,'+plus(0)+','+plus(30)+',for the shop,Yes,Ali','it is stored in the Loans tab with its owner');
const bad=(b,m)=>post(TA,'loan_save',b).error===m;
ok(bad({direction:'x',person:'a',amount:5},'Invalid loan')&&bad({direction:'lent',person:'  ',amount:5},'Invalid loan')&&bad({person:'a',amount:5},'Invalid loan'),'a missing direction or person is refused');
ok(bad({direction:'lent',person:'a',amount:0},'Invalid amount')&&bad({direction:'lent',person:'a',amount:'-5'},'Invalid amount')&&bad({direction:'lent',person:'a',amount:'abc'},'Invalid amount')&&bad({direction:'lent',person:'a'},'Invalid amount')&&bad({direction:'lent',person:'a',amount:1e12},'Invalid amount'),'0, negative, text, missing and absurd amounts are refused');
ok(bad({direction:'lent',person:'a',amount:5,date:'31/02/2026'},'Invalid date')&&bad({direction:'lent',person:'a',amount:5,due:'nope'},'Invalid date')&&bad({direction:'lent',person:'a',amount:5,date:'2026-06-10',due:'2026-06-09'},'Invalid due date'),'a bad date, a bad due date, or a due date before the loan, is refused');
const long=post(TA,'loan_save',{direction:'borrowed',person:'p'.repeat(100),amount:'10.456',notes:'n'.repeat(500)}); ok(long.loan.person.length===60&&long.loan.notes.length===200&&long.loan.amount===10.46&&long.loan.due==='','long text is cut (60, 200), amounts keep 2 places, no due date is allowed'); post(TA,'loan_delete',{id:long.loan.id});
ok(sheets.Loans.grid.length===2,'refused loans leave nothing in the sheet');
// ---- who sees what
let b=post(TS,'loan_save',{direction:'borrowed',person:'Bilal',amount:20000,due:plus(3),shared:false}); ok(b.ok&&b.loan.shared===false&&b.loan.direction==='borrowed'&&b.totals.youOwe===20000,'Sara borrows 20,000, private (visible only to her)');
let la=post(TA,'loans_list'), ls=post(TS,'loans_list');
ok(la.loans.length===1&&la.loans[0].person==='Hamza'&&la.totals.youOwe===0&&la.totals.owedToYou===50000,'Ali sees his own and not Sara\'s private loan');
ok(ls.loans.length===2&&ls.loans.some(x=>x.person==='Hamza'&&x.mine===false)&&ls.totals.owedToYou===50000&&ls.totals.youOwe===20000,'Sara sees her own and Ali\'s shared loan (not hers to change: "mine" is false), and her totals include both');
ok(post(TA,'loan_repay',{id:b.loan.id,amount:100}).error==='Loan not found'&&post(TA,'loan_delete',{id:b.loan.id}).error==='Loan not found'&&post(TA,'loan_save',{id:b.loan.id,direction:'lent',person:'x',amount:5}).error==='Loan not found','a private loan answers "not found" to anyone else, so it does not even show that it exists');
ok(post(TS,'loan_repay',{id:a.loan.id,amount:100}).error==='Not your loan'&&post(TS,'loan_delete',{id:a.loan.id}).error==='Not your loan'&&post(TS,'loan_save',{id:a.loan.id,direction:'lent',person:'x',amount:5000}).error==='Not your loan','a shared loan can be seen by others but only its owner can repay, change or delete it');
settings[5][1]='No'; let n2=post(TA,'loan_save',{direction:'lent',person:'Zahid',amount:1000}); ok(n2.loan.shared===false&&post(TA,'loan_save',{direction:'lent',person:'Yusuf',amount:1000,shared:true}).loan.shared===true&&post(TA,'loans_list').defaultShared===false,'Settings B6 = No makes new loans private unless you say otherwise'); settings[5][1]='Yes';
post(TA,'loan_delete',{id:n2.loan.id}); post(TA,'loan_delete',{id:post(TA,'loans_list').loans.find(x=>x.person==='Yusuf').id});
// ---- repayments
let r1=post(TA,'loan_repay',{id:a.loan.id,amount:20000,note:'first part',date:plus(-1)}); ok(r1.ok&&r1.loan.repaid===20000&&r1.loan.outstanding===30000&&r1.loan.payments.length===1&&r1.loan.payments[0].note==='first part'&&r1.loan.payments[0].by==='Ali'&&r1.totals.owedToYou===30000,'a part repayment: 20,000 repaid, 30,000 outstanding, the repayment is listed with who recorded it');
ok(post(TA,'loan_repay',{id:a.loan.id,amount:30000.01}).error==='More than is outstanding'&&post(TA,'loan_repay',{id:a.loan.id,amount:0}).error==='Invalid amount'&&post(TA,'loan_repay',{id:a.loan.id,amount:5,date:'zzz'}).error==='Invalid date'&&post(TA,'loan_repay',{id:'nothere',amount:5}).error==='Loan not found','more than outstanding, nothing, a bad date or an unknown loan is refused');
let r2=post(TA,'loan_repay',{id:a.loan.id,amount:30000}); ok(r2.loan.status==='settled'&&r2.loan.outstanding===0&&r2.loan.daysToDue===null&&r2.totals.owedToYou===0&&r2.totals.open===0&&r2.totals.settled===1&&post(TA,'loan_repay',{id:a.loan.id,amount:1}).error==='More than is outstanding','paying the rest settles it: outstanding 0, no days to go, out of the totals; nothing more can be repaid');
// take back the second repayment
const pid=r2.loan.payments[1].id; let r3=post(TA,'loan_payment_delete',{id:pid}); ok(r3.loan.status==='open'&&r3.loan.outstanding===30000&&r3.loan.payments.length===1&&sheets.LoanPayments.grid.length===2,'taking back a repayment makes the loan open again');
ok(post(TS,'loan_payment_delete',{id:r3.loan.payments[0].id}).error==='Not your loan'&&post(TA,'loan_payment_delete',{id:'nothere'}).error==='Repayment not found','only the owner can take a repayment back; an unknown one is refused');
// ---- changing a loan
ok(post(TA,'loan_save',{id:a.loan.id,direction:'lent',person:'Hamza',amount:19000}).error==='Amount is less than already repaid','the amount cannot go below what has been repaid');
let u=post(TA,'loan_save',{id:a.loan.id,direction:'lent',person:'Hamza K.',amount:60000,date:a.loan.date,due:plus(45),notes:'raised',shared:false}); ok(u.ok&&u.loan.person==='Hamza K.'&&u.loan.amount===60000&&u.loan.outstanding===40000&&u.loan.due===plus(45)&&u.loan.shared===false&&u.loan.owner==='Ali'&&u.loan.payments.length===1&&sheets.Loans.grid.length===3,'changing a loan keeps its repayments and owner (60,000 less 20,000 = 40,000 outstanding)');
ok(post(TS,'loans_list').loans.every(x=>x.person!=='Hamza K.'),'and it is now private, so Sara no longer sees it'); post(TA,'loan_save',{id:a.loan.id,direction:'lent',person:'Hamza K.',amount:60000,date:a.loan.date,due:plus(45),shared:true});
// ---- status, totals and order
post(TA,'loan_save',{direction:'lent',person:'Overdue1',amount:1000,date:plus(-40),due:plus(-10)});
post(TA,'loan_save',{direction:'borrowed',person:'Soon',amount:2000,date:plus(-5),due:plus(5)});
post(TA,'loan_save',{direction:'lent',person:'DueToday',amount:3000,date:plus(-5),due:plus(0)});
post(TA,'loan_save',{direction:'lent',person:'NoDue',amount:4000,date:plus(-2)});
let sd=post(TA,'loan_save',{direction:'lent',person:'Settled',amount:500,date:plus(-60)}); post(TA,'loan_repay',{id:sd.loan.id,amount:500});
let lst=post(TA,'loans_list'); const order=lst.loans.map(x=>x.person).join();
ok(order==='Overdue1,DueToday,Soon,Hamza K.,NoDue,Settled','sorted: overdue first, then by due date, then those with no due date, settled last ('+order+')');
const byP=Object.fromEntries(lst.loans.map(x=>[x.person,x])); ok(byP.Overdue1.status==='overdue'&&byP.Overdue1.daysToDue===-10&&byP.DueToday.status==='open'&&byP.DueToday.daysToDue===0&&byP.Soon.daysToDue===5&&byP.NoDue.daysToDue===null&&byP.Settled.status==='settled','a loan due today is still open (0 days), one due 10 days ago is overdue');
ok(lst.totals.owedToYou===1000+3000+40000+4000&&lst.totals.youOwe===2000&&lst.totals.overdue===1&&lst.totals.dueSoon===2&&lst.totals.open===5&&lst.totals.settled===1,'totals: owed to you 48,000, you owe 2,000, 1 overdue, 2 due within a week (today and in 5 days), 5 open, 1 settled');
// ---- deleting
const hid=a.loan.id; const before=sheets.LoanPayments.grid.length; let del=post(TA,'loan_delete',{id:hid}); ok(del.ok&&del.deleted===hid&&del.loan===null&&!post(TA,'loans_list').loans.some(x=>x.id===hid)&&sheets.LoanPayments.grid.length===before-1,'deleting a loan removes it and its repayments');
ok(post(TA,'loan_delete',{id:hid}).error==='Loan not found','deleting it again says it is not found');
// ---- limit
LOAN_MAX=sheets.Loans.grid.length-1; ok(post(TA,'loan_save',{direction:'lent',person:'More',amount:5}).error==='Too many loans','there is a limit on how many loans there can be'); LOAN_MAX=2000;
// ---- audit
const au=sheets.Audit.grid.map(x=>x[2]); ok(['loan added','loan repayment','loan changed','loan deleted','loan repayment removed'].every(k=>au.includes(k)),'adding, repaying, changing, deleting and taking back a repayment are all written to the Audit tab');
// ---- reminders: to the owner only, once for each step
for(let i=sheets.Loans.grid.length-1;i>=1;i--) sheets.Loans.grid.splice(i,1); sheets.LoanPayments.grid.length=1; mail.length=0;
const R=post(TA,'loan_save',{direction:'lent',person:'Hamza <b>',amount:50000,due:plus(7),notes:'a & b'}).loan;
const S2=post(TS,'loan_save',{direction:'borrowed',person:'Bilal',amount:9000,due:plus(7),shared:false}).loan;
const N=post(TA,'loan_save',{direction:'lent',person:'Orphan',amount:1,due:plus(7)}).loan; sheets.Loans.grid.find(r=>r[0]===N.id)[8]='Noemail';
const nothing=post(TA,'loan_save',{direction:'lent',person:'Far',amount:5,due:plus(400)}).loan, nodue=post(TA,'loan_save',{direction:'lent',person:'Nodue',amount:5}).loan, done=post(TA,'loan_save',{direction:'lent',person:'Done',amount:5,due:plus(3)}).loan; post(TA,'loan_repay',{id:done.id,amount:5});
checkLoanReminders_();
ok(mail.length===2&&mail.map(m=>m.to).sort().join()==='ali@x.com,sara@x.com','7 days before: one email to each owner, at their own address (the private loan only to Sara; no address, a due date a year away, no due date or a settled loan: nothing)');
const ma=mail.find(m=>m.to==='ali@x.com'); ok(/Hamza &lt;b>/.test(ma.htmlBody)&&!/<b>Hamza/.test(ma.htmlBody)&&ma.htmlBody.includes('You lent PKR 50,000 to')&&ma.htmlBody.includes('is due in 7 days')&&ma.htmlBody.includes('PKR 50,000')&&ma.htmlBody.includes('a &amp; b')&&ma.subject==='Loan reminder: Hamza <b> due in 7 days','the email says what was lent, when it is due and what is outstanding, and escapes names and notes');
ok(!mail.some(m=>/Bilal/.test(m.htmlBody)&&m.to==='ali@x.com'),'Ali never receives anything about Sara\'s private loan');
mail.length=0; checkLoanReminders_(); ok(mail.length===0,'running the job again the same day sends nothing');
clock+=3*864e5; mail.length=0; checkLoanReminders_(); ok(mail.length===0,'4 days before: nothing (the next reminder is 1 day before)');
clock+=3*864e5; mail.length=0; checkLoanReminders_(); ok(mail.length===2&&/1 day/.test(mail[0].subject)&&!/1 days/.test(mail[0].subject),'1 day before: the next reminder ("1 day", not "1 days")');
clock+=864e5; mail.length=0; checkLoanReminders_(); ok(mail.length===2&&mail.every(m=>/is due today/.test(m.subject)),'on the due date: "due today"');
clock+=3*864e5; mail.length=0; checkLoanReminders_(); ok(mail.length===0,'3 days overdue: nothing yet');
clock+=4*864e5; mail.length=0; checkLoanReminders_(); ok(mail.length===2&&mail.every(m=>/is overdue/.test(m.subject))&&mail[0].htmlBody.includes('was due 7 days ago'),'7 days overdue: an overdue reminder');
clock+=23*864e5; mail.length=0; checkLoanReminders_(); ok(mail.length===2&&mail[0].htmlBody.includes('was due 30 days ago'),'30 days overdue: one more');
clock+=10*864e5; mail.length=0; checkLoanReminders_(); ok(mail.length===0,'after that, no more: each reminder goes out once');
post(TA,'loan_repay',{id:R.id,amount:50000}); clock+=864e5; mail.length=0; checkLoanReminders_(); ok(mail.every(m=>!/Hamza/.test(m.htmlBody)),'a settled loan is never mentioned again');
// the daily fund job runs loan reminders even with no summary email
const Q=post(TA,'loan_save',{direction:'lent',person:'Qasim',amount:700,due:plus(0)}).loan; mail.length=0; settings[1][1]=''; checkFundReminders(); ok(mail.some(m=>/Qasim/.test(m.htmlBody)),'the existing daily job (checkFundReminders) also sends loan reminders, even when no summary email address is set');
console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
