// Backend test: bills and committees: adding, marking months paid, late and soon, committee progress, who sees what, reminders, upcoming list, reflections list.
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
const sheets={Settings:sheet(settings),Expenses:sheet([['hdr']]),Plan:sheet([[]]),Funds:sheet([[]]),Devices:sheet([['h']]),Audit:sheet([['w']]),Recurring:sheet([['Name','Amt','Cat','Pay','Rem','Person','Day','Start','End','Active','Last']]),Reflections:sheet([['When','Person','Kind','Label','q1','q2','q3','Numbers','Id']])};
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

// ---- month helpers
ok(ymAdd_('2026-12',1)==='2027-01'&&ymAdd_('2026-01',-1)==='2025-12'&&ymAdd_('2026-06',18)==='2027-12'&&ymDiff_('2026-06','2027-01')===7&&billDue_('2027-02',31)==='2027-02-28'&&billDue_('2028-02',31)==='2028-02-29'&&billDue_('2026-06',10)==='2026-06-10','month arithmetic across a year end, and a due day of 31 in a short month');
// ---- access and the empty start
ok(['bills_list','bill_save','bill_pay','bill_unpay','bill_delete','upcoming','reflections_list'].every(a=>post('wrong',a).error==='Not authorised'),'every bills action needs a signed-in phone');
let e0=post(TA,'bills_list'); ok(e0.ok&&e0.bills.length===0&&e0.totals.count===0&&e0.totals.overdue===0&&!!sheets.Bills&&!!sheets.BillPayments,'the first call makes the Bills and BillPayments tabs; no bills yet');
ok(sheets.Bills.grid[0].join()==='ID,Kind,Name,Amount,Due day,Remind days before,Start month,Months,Payout month,Notes,Visible to everyone,Owner,Active,Last reminder'&&sheets.BillPayments.grid[0].join()==='ID,Bill ID,Month,Date paid,Amount,Recorded by','the tabs have their headings');
// ---- adding a bill
const bill=(o)=>post(TA,'bill_save',Object.assign({kind:'bill',name:'B',amount:100,dueDay:20},o));
let el=bill({name:'  Electricity  ',amount:'8,500',dueDay:20,remind:3,notes:'LESCO',cid:'cid-el-1'});
ok(el.ok&&el.bill.name==='Electricity'&&el.bill.amount===8500&&el.bill.kind==='bill'&&el.bill.dueDay===20&&el.bill.remind===3&&el.bill.shared===true&&el.bill.mine===true&&el.bill.id==='cid-el-1','a bill: name trimmed, amount with a comma read, shared by default, it keeps the id the phone made');
ok(el.bill.status==='upcoming'&&el.bill.due==='2026-06-20'&&el.bill.daysToDue===5&&el.bill.unpaidMonths===1&&el.bill.paidThisMonth===false,'due 20 June, 5 days away, "upcoming" (reminder window is 3 days)');
let dup=bill({name:'Electricity',amount:8500,cid:'cid-el-1'}); ok(dup.ok&&dup.duplicate===true&&sheets.Bills.grid.length===2,'the same client id again (a retry) does not add a second row');
const bad=(b,m)=>post(TA,'bill_save',Object.assign({kind:'bill',name:'x',amount:5,dueDay:5},b)).error===m;
ok(bad({kind:'x'},'Invalid bill')&&bad({name:'  '},'Invalid bill')&&bad({amount:0},'Invalid amount')&&bad({amount:'abc'},'Invalid amount')&&bad({amount:1e12},'Invalid amount'),'a missing kind or name, and a bad amount, are refused');
ok(bad({dueDay:0},'Invalid due day')&&bad({dueDay:32},'Invalid due day')&&bad({dueDay:'x'},'Invalid due day')&&bad({remind:31},'Invalid reminder days')&&bad({remind:-1},'Invalid reminder days')&&bad({start:'2026-13'},'Invalid start month'),'a bad due day, reminder days or start month is refused');
ok(bad({kind:'committee'},'A committee needs a start month')&&bad({kind:'committee',start:'2026-05'},'A committee needs 1 to 60 months')&&bad({kind:'committee',start:'2026-05',months:61},'A committee needs 1 to 60 months')&&bad({kind:'committee',start:'2026-05',months:6,payout:'2027-01'},'Payout month is outside the committee')&&bad({kind:'committee',start:'2026-05',months:6,payout:'2026-04'},'Payout month is outside the committee'),'a committee needs a start month, 1 to 60 months, and a payout month inside it');
ok(sheets.Bills.grid.length===2,'refused bills leave nothing in the sheet');
const long=bill({name:'n'.repeat(100),notes:'z'.repeat(500)}); ok(long.bill.name.length===60&&long.bill.notes.length===200,'long text is cut (60 and 200)'); post(TA,'bill_delete',{id:long.bill.id});
// ---- status: late, soon, upcoming, due on the 31st
let rent=bill({name:'Rent',amount:30000,dueDay:10}), net=bill({name:'Internet',amount:3000,dueDay:17,remind:3}), water=bill({name:'Water',amount:700,dueDay:31,remind:0});
ok(rent.bill.status==='overdue'&&rent.bill.due==='2026-06-10'&&rent.bill.daysToDue===-5,'Rent (10th) is 5 days late: "overdue"');
ok(net.bill.status==='soon'&&net.bill.daysToDue===2,'Internet (17th, remind 3) is 2 days away: "soon"');
ok(water.bill.due==='2026-06-30'&&water.bill.status==='upcoming','a due day of 31 is the 30th in June');
let L=post(TA,'bills_list'); ok(L.bills.map(x=>x.name).join()==='Rent,Internet,Electricity,Water','sorted: late first, then soon, then by due date');
ok(L.totals.overdue===1&&L.totals.dueSoon===1&&L.totals.count===4&&L.totals.unpaidAmount===42200,'totals: 1 late, 1 soon, 4 bills, and PKR 42,200 still to pay this month (30,000 + 3,000 + 8,500 + 700)');
// ---- marking a month paid
let p1=post(TA,'bill_pay',{id:rent.bill.id,date:plus(-1)}); ok(p1.ok&&p1.bill.status==='paid'&&p1.bill.nextMonth==='2026-07'&&p1.bill.due==='2026-07-10'&&p1.bill.paidThisMonth===true&&p1.bill.payments.length===1&&p1.bill.payments[0].month==='2026-06'&&p1.bill.payments[0].amount===30000&&p1.bill.payments[0].by==='Ali','paying Rent: June is paid, the next one is 10 July, who paid is recorded, the amount defaults to the bill');
ok(sheets.BillPayments.grid.length===2&&p1.totals.overdue===0,'one row in BillPayments, and nothing is late any more');
let p1b=post(TS,'bill_pay',{id:rent.bill.id,month:'2026-06'}); ok(p1b.ok&&p1b.duplicate===true&&sheets.BillPayments.grid.length===2,'marking the same month again (a retry, or someone else) adds nothing');
ok(post(TA,'bill_pay',{id:rent.bill.id,month:'2026-08'}).error==='Month is too far ahead'&&post(TA,'bill_pay',{id:rent.bill.id,month:'zzz'}).error==='Invalid month','a month more than one ahead, or a month that is not a month, is refused');
ok(post(TA,'bill_pay',{id:rent.bill.id,date:'31/02/2026'}).error==='Invalid date'&&post(TA,'bill_pay',{id:rent.bill.id,month:'2026-07',amount:'abc'}).error==='Invalid amount'&&post(TA,'bill_pay',{id:'nothere'}).error==='Bill not found','a bad date, a bad amount and an unknown bill are refused');
let pa=post(TA,'bill_pay',{id:rent.bill.id,month:'2026-07',amount:'31,500'}); ok(pa.bill.payments[0].month==='2026-07'&&pa.bill.payments[0].amount===31500,'a different amount can be recorded (rent went up)'); post(TA,'bill_unpay',{id:pa.bill.payments[0].id});
let up=post(TA,'bill_unpay',{id:post(TA,'bills_list').bills.find(x=>x.id===rent.bill.id).payments[0].id}); ok(up.bill.status==='overdue'&&up.bill.payments.length===0&&sheets.BillPayments.grid.length===1,'taking June back by mistake-correction makes Rent late again');
ok(post(TA,'bill_unpay',{id:'nothere'}).error==='Payment not found','an unknown payment is refused');
// ---- several unpaid months
let old=bill({name:'School van',amount:4000,dueDay:5,start:'2026-04'}); ok(old.bill.unpaidMonths===3&&old.bill.nextMonth==='2026-04'&&old.bill.status==='overdue'&&old.bill.daysToDue===-71,'a bill since April with nothing paid: 3 months unpaid, the oldest (April) first');
ok(post(TA,'bills_list').totals.unpaidAmount===42200+12000,'the amount to pay counts every unpaid month (the four bills 42,200 + 3 x 4,000 for the van)');
let op=post(TA,'bill_pay',{id:old.bill.id}); ok(op.bill.payments[0].month==='2026-04'&&op.bill.unpaidMonths===2&&op.bill.nextMonth==='2026-05','"Paid" with no month pays the oldest unpaid month first');
ok(post(TA,'bill_pay',{id:old.bill.id,month:'2026-03'}).error==='Month is before the start','a month before the start is refused');
let fut=bill({name:'New school',amount:9000,dueDay:12,start:'2026-09'}); ok(fut.bill.status==='upcoming'&&fut.bill.nextMonth==='2026-09'&&fut.bill.unpaidMonths===0&&fut.bill.due==='2026-09-12','a bill that starts in September is not due yet');
// ---- committees
let cm=post(TA,'bill_save',{kind:'committee',name:'Family committee',amount:10000,dueDay:10,start:'2026-05',months:6,payout:'2026-09'});
ok(cm.ok&&cm.bill.kind==='committee'&&cm.bill.months===6&&cm.bill.payout==='2026-09'&&cm.bill.unpaidMonths===2&&cm.bill.status==='overdue'&&cm.bill.paidCount===0&&cm.bill.left===6&&cm.bill.leftTotal===60000&&cm.bill.payoutIn===3,'a committee from May for 6 months: May and June unpaid, 6 left (60,000), payout in 3 months');
post(TA,'bill_pay',{id:cm.bill.id}); let cm2=post(TA,'bill_pay',{id:cm.bill.id});
ok(cm2.bill.status==='paid'&&cm2.bill.paidCount===2&&cm2.bill.paidTotal===20000&&cm2.bill.left===4&&cm2.bill.leftTotal===40000&&cm2.bill.nextMonth==='2026-07'&&cm2.bill.due==='2026-07-10','paid May and June: 2 paid (20,000), 4 left (40,000), the next instalment is 10 July');
ok(post(TA,'bill_pay',{id:cm.bill.id,month:'2026-12'}).error==='Month is after the committee ends'&&post(TA,'bill_pay',{id:cm.bill.id,month:'2026-04'}).error==='Month is before the start','a committee cannot be paid before it starts');
let cend=post(TA,'bill_save',{kind:'committee',name:'Short one',amount:2000,dueDay:1,start:'2026-04',months:3}); ['2026-04','2026-05','2026-06'].forEach(m=>post(TA,'bill_pay',{id:cend.bill.id,month:m}));
let cd=post(TA,'bills_list').bills.find(x=>x.id===cend.bill.id); ok(cd.status==='done'&&cd.left===0&&cd.paidCount===3&&cd.nextMonth===''&&cd.due==='','a committee with every instalment paid is "done" and has no next date');
ok(post(TA,'bill_pay',{id:cend.bill.id,month:'2026-07'}).error==='Month is after the committee ends','and nothing can be paid after its last month');
ok(post(TA,'bills_list').bills[post(TA,'bills_list').bills.length-1].id===cend.bill.id,'finished committees are listed last');
let cfut=post(TA,'bill_save',{kind:'committee',name:'Autumn committee',amount:5000,dueDay:3,start:'2026-08',months:4}); ok(cfut.bill.status==='upcoming'&&cfut.bill.nextMonth==='2026-08'&&cfut.bill.unpaidMonths===0&&cfut.bill.left===4,'a committee that starts in August is not due yet');
// ---- who sees what
let sp=post(TS,'bill_save',{kind:'bill',name:'Sara private',amount:900,dueDay:25,shared:false}); ok(sp.ok&&sp.bill.shared===false,'Sara adds a private bill');
ok(post(TA,'bills_list').bills.every(x=>x.name!=='Sara private')&&post(TS,'bills_list').bills.some(x=>x.name==='Sara private')&&post(TS,'bills_list').bills.some(x=>x.name==='Electricity'&&x.mine===false),'Ali does not see it; Sara sees it and Ali\'s shared bills (not hers: "mine" is false)');
ok(post(TA,'bill_pay',{id:sp.bill.id}).error==='Bill not found'&&post(TA,'bill_delete',{id:sp.bill.id}).error==='Bill not found'&&post(TA,'bill_save',{id:sp.bill.id,kind:'bill',name:'x',amount:5,dueDay:5}).error==='Bill not found','a private bill answers "not found" to anyone else');
ok(post(TS,'bill_delete',{id:el.bill.id}).error==='Not your bill'&&post(TS,'bill_save',{id:el.bill.id,kind:'bill',name:'x',amount:5,dueDay:5}).error==='Not your bill','a shared bill can be seen by others but only its owner can change or delete it');
let sp2=post(TS,'bill_pay',{id:el.bill.id}); ok(sp2.ok&&sp2.bill.payments[0].by==='Sara','but anyone who can see a shared bill can mark it paid (Sara pays the electricity)'); post(TS,'bill_unpay',{id:sp2.bill.payments[0].id});
settings[5][1]='No'; let np=bill({name:'Default private',amount:50}); ok(np.bill.shared===false,'Settings B6 = No makes new bills private by default'); settings[5][1]='Yes'; post(TA,'bill_delete',{id:np.bill.id});
// ---- editing, pausing, deleting
let ed=post(TA,'bill_save',{id:rent.bill.id,kind:'bill',name:'House rent',amount:32000,dueDay:12,remind:5,notes:'raised'}); ok(ed.ok&&ed.bill.name==='House rent'&&ed.bill.amount===32000&&ed.bill.dueDay===12&&ed.bill.owner==='Ali'&&sheets.Bills.grid.filter(r=>r[0]===rent.bill.id).length===1,'changing a bill keeps its row and owner');
let ps=post(TA,'bill_save',{id:rent.bill.id,kind:'bill',name:'House rent',amount:32000,dueDay:12,active:false}); ok(ps.bill.status==='paused'&&ps.bill.active===false&&ps.totals.count<post(TA,'bills_list').totals.count+1,'a paused bill has the status "paused" and is not counted');
post(TA,'bill_save',{id:rent.bill.id,kind:'bill',name:'House rent',amount:32000,dueDay:12,active:true});
post(TA,'bill_pay',{id:rent.bill.id}); let dl=post(TA,'bill_delete',{id:rent.bill.id}); ok(dl.ok&&dl.deleted===rent.bill.id&&dl.bill===null&&!sheets.BillPayments.grid.some(r=>r[1]===rent.bill.id)&&!sheets.Bills.grid.some(r=>r[0]===rent.bill.id),'deleting a bill also deletes its payments');
// ---- upcoming: recurring expenses and bills in the next 30 days
sheets.Recurring.grid.push(['Netflix',1500,'Fun','Cards','','Ali',18,'','','Yes',''],['Mobile',900,'Phone','Cash','','Sara',16,'','','Yes',''],['Old gym',2000,'Gym','Cash','','Ali',17,'','','No',''],['Done this month',700,'Misc','Cash','','Ali',20,'','','Yes','2026-06'],['Next month',600,'Misc','Cash','','Ali',2,'','','Yes','2026-06']);
let ucl=post(TA,'upcoming'); const names=ucl.items.map(x=>x.name);
ok(ucl.ok&&names.includes('Netflix')&&names.includes('Mobile')&&!names.includes('Old gym')&&!names.includes('Done this month')&&names.includes('Next month'),'upcoming lists active recurring rows not yet added this month (and next month\'s first runs), and leaves out a paused or already-added one');
ok(ucl.items.every((x,i,a)=>!i||a[i-1].due<=x.due)&&ucl.items.every(x=>x.daysToDue<=30&&(x.daysToDue>=0||x.status==='overdue')),'sorted by date, all within the next 30 days (only a late unpaid bill can be earlier, and it says so)');
ok(ucl.items.some(x=>x.type==='bill'&&x.name==='Electricity')&&ucl.items.some(x=>x.type==='committee'&&x.name==='Autumn committee')===false&&!ucl.items.some(x=>x.name==='Family committee'&&x.due<plus(0)),'unpaid bills appear; a committee that starts after 30 days does not; paid months do not');
ok(Math.abs(ucl.total-ucl.items.reduce((s,x)=>s+x.amount,0))<0.001,'the total adds up the amounts');
// loans with a due date appear too: money to repay, money expected back, late ones; not settled, undated or far-off ones
const lnB=post(TA,'loan_save',{direction:'borrowed',person:'Bilal',amount:20000,due:plus(5)}), lnL=post(TA,'loan_save',{direction:'lent',person:'Hamza',amount:7000,due:plus(8)}), lnO=post(TA,'loan_save',{direction:'borrowed',person:'Late Lender',amount:1000,date:plus(-40),due:plus(-3)}), lnN=post(TA,'loan_save',{direction:'lent',person:'No Due',amount:100}), lnF=post(TA,'loan_save',{direction:'borrowed',person:'Far Away',amount:300,due:plus(60)}), lnS=post(TA,'loan_save',{direction:'borrowed',person:'Settled One',amount:500,due:plus(4)});
post(TA,'loan_repay',{id:lnS.loan.id,amount:500,date:plus(0)});
const u2=post(TA,'upcoming'), pick=n=>u2.items.find(x=>x.name===n);
ok(pick('Bilal')&&pick('Bilal').type==='loan_pay'&&pick('Bilal').amount===20000&&pick('Hamza').type==='loan_get'&&pick('Late Lender').status==='overdue'&&pick('Late Lender').daysToDue===-3,'upcoming includes loans: to repay, to collect, and a late one marked overdue');
ok(!pick('No Due')&&!pick('Far Away')&&!pick('Settled One'),'a loan with no due date, one due in 60 days and a settled one are left out');
ok(u2.incoming===7000&&Math.abs(u2.total-u2.items.filter(x=>x.type!=='loan_get').reduce((a,x)=>a+x.amount,0))<0.001,'the total counts only what you pay out; money expected back is reported separately (incoming)');
settings[4][1]='No'; ok(!post(TA,'upcoming').items.some(x=>x.name==='Mobile')&&post(TS,'upcoming').items.some(x=>x.name==='Mobile'),'with "everyone sees everything" off, a recurring expense that belongs to another person is not shown'); settings[4][1]='Yes';
// ---- reflections
const d0=new RD(Date.UTC(2026,4,30)); sheets.Reflections.grid.push([d0,'Ali','Monthly','May 2026','Saved more','Eating out','Cook more','Spent 10','r1'],[new RD(Date.UTC(2026,5,7)),'Sara','Weekly','Week 23','x','y','z','Spent 5','r2'],[new RD(Date.UTC(2026,5,14)),'Ali','Weekly','Week 24','a','b','c','Spent 7','r3']);
let rf=post(TA,'reflections_list'); ok(rf.ok&&rf.items.length===2&&rf.items[0].label==='Week 24'&&rf.items[1].label==='May 2026'&&rf.items[0].date==='2026-06-14'&&rf.items[1].q1==='Saved more','your own reflections, newest first, with the three answers; Sara\'s is not shown');
ok(post(TS,'reflections_list').items.length===1&&post(TS,'reflections_list').items[0].label==='Week 23','Sara sees only hers');
// ---- reminders: to the owner only, once for each step
for(let i=sheets.Bills.grid.length-1;i>=1;i--) sheets.Bills.grid.splice(i,1); sheets.BillPayments.grid.length=1; mail.length=0;
const B1=post(TA,'bill_save',{kind:'bill',name:'Gas <b>',amount:2500,dueDay:20,remind:3,notes:'a & b'}).bill, B2=post(TS,'bill_save',{kind:'bill',name:'Sara bill',amount:900,dueDay:20,remind:3,shared:false}).bill;
const B3=post(TA,'bill_save',{kind:'bill',name:'Orphan',amount:1,dueDay:20,remind:3}).bill; sheets.Bills.grid.find(r=>r[0]===B3.id)[11]='Noemail';
const B4=post(TA,'bill_save',{kind:'bill',name:'Far away',amount:5,dueDay:28,remind:3}).bill, B5=post(TA,'bill_save',{kind:'bill',name:'Paused',amount:5,dueDay:16,remind:3,active:false}).bill, B6=post(TA,'bill_save',{kind:'bill',name:'Paid one',amount:5,dueDay:16,remind:3}).bill; post(TA,'bill_pay',{id:B6.id});
const B7=post(TA,'bill_save',{kind:'committee',name:'Committee X',amount:7000,dueDay:20,remind:3,start:'2026-05',months:6,payout:'2026-10'}).bill; post(TA,'bill_pay',{id:B7.id,month:'2026-05'}); post(TA,'bill_pay',{id:B7.id,month:'2026-06'});
clock=Date.UTC(2026,5,16,10,0,0); mail.length=0; checkBillReminders_();
ok(mail.length===0,'5 days before: nothing yet (the reminder window is 3 days)');
clock=Date.UTC(2026,5,17,10,0,0); mail.length=0; checkBillReminders_();
ok(mail.length===2&&mail.map(m=>m.to).sort().join()==='ali@x.com,sara@x.com','3 days before: Gas to Ali and Sara\'s private bill to Sara (no address, too far away, paused, paid, and a committee already paid for the month: nothing)');
const mg=mail.find(m=>/Gas/.test(m.htmlBody)); ok(/Gas &lt;b>/.test(mg.htmlBody)&&!/Gas <b>/.test(mg.htmlBody)&&mg.htmlBody.includes('is due in 3 days')&&mg.htmlBody.includes('PKR 2,500')&&mg.htmlBody.includes('a &amp; b')&&/Bill reminder: Gas/.test(mg.subject),'the email escapes names and notes, says how long to go, and the amount');
ok(!mail.some(m=>/Sara bill/.test(m.htmlBody)&&m.to==='ali@x.com'),'Ali never receives anything about Sara\'s private bill');
mail.length=0; checkBillReminders_(); ok(mail.length===0,'running the job again the same day sends nothing');
clock+=864e5; mail.length=0; checkBillReminders_(); ok(mail.length===0,'2 days before: nothing (that step already went out)');
clock+=2*864e5; mail.length=0; checkBillReminders_(); ok(mail.length===2&&mail.every(m=>/is due today/.test(m.subject)),'on the due date: "due today"');
clock+=864e5; mail.length=0; checkBillReminders_(); ok(mail.length===0,'1 day late: nothing');
clock+=2*864e5; mail.length=0; checkBillReminders_(); ok(mail.length===2&&mail.every(m=>/is overdue/.test(m.subject))&&mail.some(m=>m.htmlBody.includes('was due 3 days ago')),'3 days late: one overdue email');
clock+=10*864e5; mail.length=0; checkBillReminders_(); ok(mail.every(m=>!/Gas|Sara bill/.test(m.htmlBody)),'after that no more for the same month (only "Far away", whose day came while the job was skipped, is caught up)');
post(TA,'bill_pay',{id:B1.id,month:'2026-06'}); clock+=864e5; mail.length=0; checkBillReminders_(); ok(mail.every(m=>!/Gas/.test(m.htmlBody)),'a bill marked paid is never mentioned again');
// the next month starts fresh
clock=Date.UTC(2026,6,18,10,0,0); mail.length=0; checkBillReminders_(); const jul=mail.slice();
ok(jul.some(m=>/Gas/.test(m.htmlBody)&&/due in 2 days/.test(m.htmlBody)),'in July the same bill is reminded again for July');
const mcc=jul.find(m=>/Committee X/.test(m.htmlBody)); ok(!!mcc&&mcc.htmlBody.includes('Instalments left: 4')&&mcc.htmlBody.includes('Payout month: October 2026')&&/Committee instalment reminder/.test(mcc.subject),'a committee email shows the instalments left and the payout month');
// the daily fund job runs bill reminders too
const Q=post(TA,'bill_save',{kind:'bill',name:'Qtest',amount:7,dueDay:19,remind:3}).bill; mail.length=0; settings[1][1]=''; checkFundReminders(); ok(mail.some(m=>/Qtest/.test(m.htmlBody)),'the existing daily job (checkFundReminders) also sends bill reminders, even when no summary email address is set');
const au=sheets.Audit.grid.map(x=>x[2]); ok(['bill added','committee added','bill paid','bill changed','bill deleted','bill payment removed'].every(k=>au.includes(k)),'adding, paying, changing, deleting and taking back a payment are all written to the Audit tab');
console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
