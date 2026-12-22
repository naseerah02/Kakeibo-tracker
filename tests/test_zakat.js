// Backend test: the Zakat helper: the calculation (nisab, 2.5%, debts, funds, payments), saving, the yearly records and setting the fund target.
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
        getNotes:()=>{const out=[];for(let i=0;i<nr;i++)out.push(Array(nc).fill(''));return out;},
        setValue(v){set(r,c,v);return px;},setValues(vs){vs.forEach((row,i)=>row.forEach((v,j)=>set(r+i,c+j,v)));return px;}};
      const px=new Proxy(o,{get:(t,k)=>k in t?t[k]:(()=>px)});return px;}};
  return new Proxy(base,{get:(t,k)=>k in t?t[k]:(()=>any)});}
const U=(y,m,d)=>new Date(Date.UTC(y,m-1,d)); const pad=(a,n)=>{while(a.length<n)a.push('');return a;};
const fundRow=(name,cat)=>{const r=pad([],17);r[11]=name;r[12]=cat;return r;};
const settings=[pad(['Setting','Value'],17),pad(['Summary email','a@b.c','','Groceries 🛒','Needs','No'],17),pad(['Currency','PKR','','Hajj 🕋','Savings','No'],17),pad(['Warn','80','','Zakat 🤲','Savings','No'],17)];
const F=[['Zakat','Zakat 🤲'],['Hajj','Hajj 🕋']]; F.forEach((f,i)=>{settings[1+i][11]=f[0];settings[1+i][12]=f[1];});
const row=(d,c,sp,bl)=>{const r=[d];for(let i=0;i<8;i++)r.push(c[i]||0);for(let i=0;i<8;i++)r.push(sp[i]||0);for(let i=0;i<8;i++)r.push(bl[i]||0);for(let i=0;i<8;i++)r.push(0);return r;};
const funds=[[],['Opening balance',0,0],[],row(U(2026,5,1),[1000,1000],[0,0],[23000,49000]),row(U(2026,6,1),[1000,1000],[0,0],[24000,50000])];
const E=(d,cat,amt,device,fa)=>{const r=[d,'M',0.5,cat,amt,'Cash','x',device,'Ali','id'+Math.random(),'Savings'];if(fa)r.push(fa);return r;};
const exp=[['hdr'],E(U(2026,3,10),'Zakat 🤲',10000,'Android'),E(U(2025,5,1),'Zakat 🤲',5000,'Android'),E(U(2026,2,10),'Zakat 🤲',4000,'Recurring'),E(U(2026,4,1),'Zakat 🤲',2000,'Android','Deposit'),E(U(2026,3,12),'Hajj 🕋',7000,'Android')];
const sheets={Settings:sheet(settings),Funds:sheet(funds),Expenses:sheet(exp),Plan:sheet([[],[],[],[U(2026,1,1),100000,40000,20000]]),Devices:sheet([['h']]),Audit:sheet([['w']])};
global.SpreadsheetApp={getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n]||null,insertSheet:n=>{sheets[n]=sheet([[]]);return sheets[n];},getSpreadsheetTimeZone:()=>'UTC'}),flush(){}};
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
const post=(a,b={})=>JSON.parse(doPost({postData:{contents:JSON.stringify(Object.assign({action:a,token:TOKEN},b))}}).getContent());
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};

// ---- the calculation on its own
const S0={standard:'silver',goldPrice:0,silverPrice:200,goldGrams:0,silverGrams:0,paidElsewhere:0,fundsOut:[]};
const A=(amount)=>({type:'asset',amount}), D=(amount)=>({type:'debt',amount});
let c=zakatCalc_(S0,[A(1000000),D(100000)],[],0);
ok(NISAB_SILVER_G===612.36&&NISAB_GOLD_G===87.48,'the nisab weights are 612.36 g of silver and 87.48 g of gold (52.5 and 7.5 tola)');
ok(c.nisab===Math.round(612.36*200)&&c.nisab===122472&&c.net===900000&&c.status==='due'&&c.due===22500,'silver at 200 a gram: nisab 122,472; net 900,000 after 100,000 of debts; Zakat 22,500 (2.5%)');
c=zakatCalc_(S0,[A(100000)],[],0); ok(c.status==='below'&&c.due===0&&c.net===100000,'wealth below the nisab: no Zakat due');
c=zakatCalc_(S0,[A(122472)],[],0); ok(c.status==='due'&&c.due===3062,'exactly the nisab counts as reaching it; 122,472 / 40 = 3,061.8, rounded up to 3,062');
c=zakatCalc_(S0,[A(122471)],[],0); ok(c.status==='below','one rupee less does not');
c=zakatCalc_(S0,[A(1000001)],[],0); ok(c.due===25001,'rounded up to the rupee (1,000,001 gives 25,001)');
c=zakatCalc_(S0,[A(4000000)],[],0); ok(c.due===100000,'no floating point drift (4,000,000 gives exactly 100,000)');
c=zakatCalc_(S0,[A(50000),D(900000)],[],0); ok(c.net===0&&c.status==='below'&&c.due===0,'debts larger than assets leave net 0, not a negative number');
c=zakatCalc_(Object.assign({},S0,{silverPrice:0}),[A(1000000)],[],0); ok(c.status==='need-price'&&c.nisab===null&&c.due===0&&c.dueSilver===null,'with no silver price the nisab is unknown: "need-price", nothing is guessed');
const SG=Object.assign({},S0,{goldPrice:25000});
c=zakatCalc_(SG,[A(1000000)],[],0); ok(c.nisabGold===2187000&&c.dueSilver===25000&&c.dueGold===0&&c.status==='due','silver standard: due 25,000; the gold standard (nisab 2,187,000) would say none ('+c.dueSilver+' / '+c.dueGold+')');
c=zakatCalc_(Object.assign({},SG,{standard:'gold'}),[A(1000000)],[],0); ok(c.standard==='gold'&&c.nisab===2187000&&c.status==='below'&&c.due===0,'choosing the gold standard changes the result');
c=zakatCalc_(Object.assign({},SG,{goldGrams:10,silverGrams:100}),[],[],0); ok(c.goldValue===250000&&c.silverValue===20000&&c.assets===270000,'gold and silver owned are valued at their prices (10 g and 100 g)');
c=zakatCalc_(S0,[A(100000)],[{name:'Hajj',balance:50000},{name:'Zakat',balance:24000}],0); ok(c.fundsTotal===74000&&c.assets===174000,'fund balances are added');
c=zakatCalc_(Object.assign({},S0,{fundsOut:['zakat']}),[A(100000)],[{name:'Hajj',balance:50000},{name:'Zakat',balance:24000}],0); ok(c.fundsTotal===50000&&c.assets===150000,'a fund that is left out is not counted (matching in any case)');
c=zakatCalc_(Object.assign({},S0,{paidElsewhere:2000}),[A(1000000)],[],10000); ok(c.due===25000&&c.paid.total===12000&&c.remaining===13000,'what was paid (10,000 from the fund and 2,000 elsewhere) is taken off: 13,000 still to pay');
c=zakatCalc_(Object.assign({},S0,{paidElsewhere:50000}),[A(1000000)],[],0); ok(c.remaining===0&&c.paid.total===50000,'paying more than is due leaves nothing remaining, never a negative');
ok(zakatParse_('1,500.5')===1500.5&&zakatParse_('')===0&&isNaN(zakatParse_('-5'))&&isNaN(zakatParse_('abc'))&&isNaN(zakatParse_('1e99')),'numbers: commas allowed, blank is 0, negative or text is refused');

// ---- the Zakat tab, saved state and the app's data
for(const a of ['zakat_get','zakat_save','zakat_paid','zakat_snapshot','zakat_apply_target']) if(post(a,{token:'x'}).error!=='Not authorised'){ ok(false,'unauthorised '+a); }
ok(['zakat_get','zakat_save','zakat_paid','zakat_snapshot','zakat_apply_target'].every(a=>post(a,{token:'wrong'}).error==='Not authorised'),'every Zakat action needs a signed-in phone');
let g=post('zakat_get');
ok(g.ok&&!!sheets.Zakat&&g.settings.standard==='silver'&&g.settings.zakatFund==='Zakat'&&g.zakatFund==='Zakat'&&g.settings.fundsOut.join()==='Zakat'&&g.items.length===0,'the first call makes the Zakat tab: silver standard, the Zakat fund found, and left out of the total by default');
ok(g.funds.map(f=>f.name+':'+f.balance).join()==='Zakat:24000,Hajj:50000','the funds and their balances are listed');
ok(g.paidFromFund===10000&&g.paidFrom==='2025-06-15','Zakat paid from the fund counts spending only, since a year ago (older, deposit and other-fund entries are not counted)');
ok(g.result.status==='need-price'&&g.constants.rate===0.025&&g.constants.nisabSilverGrams===612.36,'with no price yet the result says so');
ok(post('zakat_snapshot').error==='Enter the metal price first','a yearly record cannot be saved without the metal price');

// saving
const items=[{type:'asset',group:'Cash and bank',description:'Savings account',amount:'300,000'},{type:'asset',group:'Business',description:'Stock in the shop',amount:150000,note:'at cost'},{type:'debt',group:'Whatever',description:'Loan instalment due',amount:80000},{type:'asset',group:'Not a group',description:'Misc',amount:0}];
const settingsIn={standard:'silver',goldPrice:25000,silverPrice:200,goldGrams:10,silverGrams:100,zakatDate:'2026-08-20',paidFrom:'2025-06-15',zakatFund:'zakat',paidElsewhere:2000,fundsOut:['Zakat']};
g=post('zakat_save',{settings:settingsIn,items});
ok(g.ok&&g.items.length===4&&g.items.every(i=>/^[a-z0-9]{8}$/.test(i.id))&&g.items[0].amount===300000&&g.items[2].group==='Debts due'&&g.items[3].group==='Other'&&g.items.every(i=>i.by==='Ali'),'items are saved with ids, the right group (a debt is always "Debts due", an unknown group is "Other") and who saved them');
ok(g.settings.zakatDate==='2026-08-20'&&g.settings.zakatFund==='Zakat'&&g.settings.goldPrice===25000&&g.settings.silverGrams===100&&g.settings.paidElsewhere===2000,'the settings are saved as typed (the fund name is tidied to its real name)');
const r=g.result; const expectAssets=10*25000+100*200+300000+150000+0+50000, expectNet=expectAssets-80000;
ok(r.assets===expectAssets&&r.debts===80000&&r.net===expectNet&&r.status==='due'&&r.due===Math.ceil(expectNet/40),'the result matches the calculation worked out separately: assets '+expectAssets+', net '+expectNet+', Zakat '+r.due);
ok(r.paid.fromFund===10000&&r.paid.elsewhere===2000&&r.remaining===r.due-12000,'paid so far 12,000, remaining '+r.remaining);
const g2=post('zakat_get'); ok(JSON.stringify(g2.items)===JSON.stringify(g.items)&&JSON.stringify(g2.settings)===JSON.stringify(g.settings),'reading it back gives exactly what was saved');
ok(sheets.Zakat.grid[3][1]==='silver'&&sheets.Zakat.grid[8][1]==='2026-08-20'&&sheets.Zakat.grid[15][3]==='Savings account'&&sheets.Zakat.grid[15][6]==='Ali','the values are in the Zakat tab where the README says they are');
let again=post('zakat_save',{settings:Object.assign({},settingsIn,{fundsOut:[]}),items:g.items}); ok(again.result.fundsTotal===74000&&again.result.net===expectNet+24000,'including the Zakat fund adds its 24,000 to the wealth');
again=post('zakat_save',{settings:settingsIn,items:g.items.slice(0,2)}); ok(again.items.length===2&&sheets.Zakat.grid[17].every(x=>x===''),'removing items clears their rows');
again=post('zakat_save',{settings:settingsIn,items:g.items.slice(0,2).map(i=>Object.assign({},i,{amount:i.amount+1}))}); ok(again.items.map(i=>i.id).join()===g.items.slice(0,2).map(i=>i.id).join(),'an item keeps its id when it is saved again');
// refusals change nothing
const keep=JSON.stringify(post('zakat_get').items), keepS=JSON.stringify(post('zakat_get').settings);
const refuse=(b,msg,what)=>{const rr=post('zakat_save',b); ok(rr.ok===false&&rr.error===msg&&JSON.stringify(post('zakat_get').items)===keep&&JSON.stringify(post('zakat_get').settings)===keepS,what+' is refused and nothing changes ('+rr.error+')');};
refuse({settings:Object.assign({},settingsIn,{silverPrice:'-5'}),items:[]},'Invalid amount','a negative price');
refuse({settings:Object.assign({},settingsIn,{goldGrams:'ten'}),items:[]},'Invalid amount','a word where a number goes');
refuse({settings:Object.assign({},settingsIn,{standard:'platinum'}),items:[]},'Invalid standard','an unknown nisab standard');
refuse({settings:Object.assign({},settingsIn,{zakatDate:'31/02/2026'}),items:[]},'Invalid date','an impossible date');
refuse({settings:Object.assign({},settingsIn,{zakatFund:'Nope'}),items:[]},'Fund not found','a fund that does not exist');
refuse({settings:settingsIn,items:[{type:'asset',description:'',amount:5}]},'Invalid item','an item with no description');
refuse({settings:settingsIn,items:[{type:'gift',description:'x',amount:5}]},'Invalid item','an item that is neither asset nor debt');
refuse({settings:settingsIn,items:[{type:'asset',description:'x',amount:'-1'}]},'Invalid amount','a negative item amount');
refuse({settings:settingsIn,items:Array.from({length:101},(_,i)=>({type:'asset',description:'i'+i,amount:1}))},'Too many items','more than 100 items');
const long=post('zakat_save',{settings:settingsIn,items:[{type:'asset',description:'d'.repeat(200),amount:5,note:'n'.repeat(500)}]}); ok(long.items[0].description.length===80&&long.items[0].note.length===200,'long text is cut to 80 and 200 characters');
post('zakat_save',{settings:settingsIn,items:g.items.slice(0,2)});

// ---- payments window
ok(post('zakat_paid',{fund:'Zakat',from:'2026-01-01'}).paid===10000&&post('zakat_paid',{fund:'Zakat',from:'2026-03-11'}).paid===0&&post('zakat_paid',{fund:'Zakat',from:'2025-01-01'}).paid===15000,'payments from a date: the 10,000 on 10 March counts from January, not from 11 March; the one in May 2025 counts from January 2025');
ok(post('zakat_paid',{fund:'Hajj',from:'2026-01-01'}).paid===7000&&post('zakat_paid',{from:'garbage'}).error==='Invalid date','another fund has its own payments; a bad date is refused');

// ---- yearly records
let sn=post('zakat_snapshot'); ok(sn.ok&&sn.history.length===1&&sn.history[0].zakatDate==='2026-08-20'&&sn.history[0].standard==='silver'&&sn.history[0].by==='Ali'&&sn.history[0].due===post('zakat_get').result.due,'a yearly record keeps the Zakat date, wealth, nisab, standard, Zakat due, paid and who saved it');
sn=post('zakat_snapshot'); ok(sn.history.length===1,'saving again for the same Zakat date replaces the record');
post('zakat_save',{settings:Object.assign({},settingsIn,{zakatDate:'2027-08-09'}),items:g.items.slice(0,2)}); sn=post('zakat_snapshot');
ok(sn.history.length===2&&sn.history[0].zakatDate==='2027-08-09'&&sn.history[1].zakatDate==='2026-08-20','a new Zakat date adds a record, newest first');
for(let i=0;i<62;i++){ const dd=new RD(Date.UTC(2030,0,1+i)).toISOString().slice(0,10); post('zakat_save',{settings:Object.assign({},settingsIn,{zakatDate:dd}),items:g.items.slice(0,2)}); post('zakat_snapshot'); }
const hist=post('zakat_get').history; ok(hist.length===60&&hist[0].zakatDate==='2030-03-03'&&!hist.some(h=>h.zakatDate==='2026-08-20'),'at most 60 records are kept: the newest 60 stay, the oldest are dropped ('+hist.length+')');
post('zakat_save',{settings:settingsIn,items:g.items.slice(0,2)});

// ---- setting the Zakat fund's target
const before=post('zakat_get').result; const N=r=>sheets.Settings.grid[r-1];
let at=post('zakat_apply_target',{date:'2026-08-20'});
ok(at.ok&&at.fund==='Zakat'&&at.target===before.remaining&&at.date==='2026-08-20'&&at.basis==='balance','the target is set to what is still to be paid ('+at.target+')');
ok(N(2)[13]===before.remaining&&N(2)[14]==='2026-08-20'&&N(2)[15]===''&&N(2)[16]==='Balance','Settings N (target), O (date) and Q (counts the balance) are written, and the old reminder mark is cleared');
const tg=fundTargets_('2026-06-15')[0]; ok(tg.basis==='balance'&&tg.target===before.remaining&&tg.counted===24000&&before.remaining<24000&&tg.status==='reached'&&tg.progress===100,'the fund counts its balance: 24,000 is already more than the '+before.remaining+' still to pay, so it shows as reached');
ok(post('zakat_apply_target',{date:'2026-01-01'}).error==='Invalid date'&&post('zakat_apply_target',{date:'nope'}).error==='Invalid date'&&post('zakat_apply_target',{}).error==='Invalid date','a past, bad or missing date is refused');
post('zakat_save',{settings:Object.assign({},settingsIn,{paidElsewhere:9999999}),items:g.items.slice(0,2)}); ok(post('zakat_apply_target',{date:'2026-08-20'}).error==='Nothing is due','when nothing is left to pay there is nothing to set');
post('zakat_save',{settings:Object.assign({},settingsIn,{silverPrice:0,goldPrice:0}),items:g.items.slice(0,2)}); ok(post('zakat_apply_target',{date:'2026-08-20'}).error==='Enter the metal price first','no price, no target');
post('zakat_save',{settings:settingsIn,items:g.items.slice(0,2)});
ok(sheets.Audit.grid.some(x=>x[2]==='Zakat calculator saved')&&sheets.Audit.grid.some(x=>x[2]==='Zakat record saved')&&sheets.Audit.grid.some(x=>x[2]==='Zakat fund target set'&&/Zakat: /.test(x[3])),'saving, records and target changes are in the Audit tab');
// no Zakat fund at all
sheets.Settings.grid[1][12]='Savings 1'; sheets.Settings.grid[1][11]='Cushion'; sheets.Settings.grid[2][12]='Wedding 💍'; sheets.Settings.grid[2][11]='Wedding';
ok(post('zakat_get').zakatFund===''&&post('zakat_get').paidFromFund===0&&post('zakat_apply_target',{date:'2026-08-20'}).error==='No Zakat fund','without a Zakat fund the helper still works; there is just nothing to pay from or to set a target on');
// ---- Zakat from loans: your own open loans only
{ const who=post('zakat_get'); const person=sheets.Devices.grid.find(r=>r[6]==='Active')[1];
  ok(who.loans&&who.loans.owedToYou===0&&who.loans.youOwe===0&&who.loans.count===0,'with no loans, the Zakat reply shows nothing owed either way');
  const l1=post('loan_save',{direction:'lent',person:'Hamza',amount:50000}).loan, l2=post('loan_save',{direction:'borrowed',person:'Bilal',amount:20000}).loan;
  post('loan_repay',{id:l1.id,amount:10000});
  let z=post('zakat_get'); ok(z.loans.owedToYou===40000&&z.loans.youOwe===20000&&z.loans.count===2,'the Zakat reply carries what is still owed to you (50,000 less 10,000 repaid) and what you owe');
  post('loan_repay',{id:l2.id,amount:20000}); z=post('zakat_get'); ok(z.loans.youOwe===0&&z.loans.count===1,'a settled loan drops out');
  sheets.Loans.grid.push(['zz1','Lent','Other person',99999,'2026-06-01','','','Yes','Somebody else','2026-06-01','']);
  ok(post('zakat_get').loans.owedToYou===40000,'a loan that belongs to someone else (even a shared one) is not counted in your Zakat'); }
// ---- Zakat date reminder (30 days, 7 days, the day), once per stage
{ const mailZ=[], propsZ={}; global.MailApp={sendEmail:m=>{mailZ.push(m);},getRemainingDailyQuota:()=>90};
  global.PropertiesService={getScriptProperties:()=>({getProperty:k=>k in propsZ?propsZ[k]:null,setProperty:(k,v)=>{propsZ[k]=v;}})};
  post('zakat_save',{settings:Object.assign({},settingsIn,{zakatDate:'2026-08-20'}),items:[]});
  const at=(y,m,d)=>{ clock=Date.UTC(y,m-1,d,10,0,0); mailZ.length=0; checkZakatReminder_(); return mailZ.length; };
  ok(at(2026,6,15)===0,'55 days before: no reminder');
  ok(at(2026,7,21)===1&&/Zakat date in 30 days/.test(mailZ[0].subject)&&mailZ[0].htmlBody.includes('20 Aug 2026'),'30 days before: one reminder with the date');
  ok(at(2026,7,22)===0&&at(2026,8,5)===0,'the same stage is not sent twice');
  ok(at(2026,8,13)===1&&/in 7 days/.test(mailZ[0].subject),'7 days before: a second reminder');
  ok(at(2026,8,20)===1&&/today/.test(mailZ[0].subject),'on the day: a third reminder');
  ok(at(2026,8,21)===0,'after the date nothing more is sent');
  ok(at(2027,7,21)===1&&/20 Aug 2027/.test(mailZ[0].htmlBody),'next year the same date comes round again and is reminded again');
  post('zakat_save',{settings:Object.assign({},settingsIn,{zakatDate:''}),items:[]}); ok(at(2027,8,10)===0,'with no Zakat date set there is no reminder');
  delete sheets.Zakat; ok(at(2027,8,10)===0&&!sheets.Zakat,'with no Zakat tab nothing is sent and the tab is not created');
  clock=Date.UTC(2026,5,15,10,0,0); }
console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
