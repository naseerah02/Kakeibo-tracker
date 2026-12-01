// Backend test: payment modes in groups: reading them, loading the grouped list without losing older names, merging an older mode,
// the year report's totals by group, and the Dashboard's group table.
const fs=require('fs'), path=require('path'), crypto=require('crypto');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..');
const src=fs.readFileSync(path.join(ROOT,'Code.gs'),'utf8');
const cn=s=>s.split('').reduce((n,c)=>n*26+c.charCodeAt(0)-64,0);
function a1(a){const m=a.match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/);const c1=cn(m[1]),r1=+m[2];return [r1,c1,m[4]?+m[4]-r1+1:1,m[3]?cn(m[3])-c1+1:1];}
function sheet(grid){const notes={};const g=(r,c)=>{const v=(grid[r-1]||[])[c-1];return v===undefined?'':v;};
  const set=(r,c,v)=>{while(grid.length<r)grid.push([]);const row=grid[r-1];while(row.length<c)row.push('');row[c-1]=v;};
  const any=new Proxy(function(){},{get:()=>any,apply:()=>any});
  const base={grid,notes,getLastRow:()=>grid.length,appendRow:r=>grid.push(r.slice()),
    getRange:(...args)=>{let r,c,nr,nc;if(typeof args[0]==='string')[r,c,nr,nc]=a1(args[0]);else{r=args[0];c=args[1];nr=args[2]||1;nc=args[3]||1;}
      const o={getValues:()=>{const out=[];for(let i=0;i<nr;i++){const row=[];for(let j=0;j<nc;j++)row.push(g(r+i,c+j));out.push(row);}return out;},getValue:()=>g(r,c),
        getNotes:()=>{const out=[];for(let i=0;i<nr;i++){const row=[];for(let j=0;j<nc;j++)row.push(notes[(r+i)+','+(c+j)]||'');out.push(row);}return out;},
        setNotes(vs){vs.forEach((row,i)=>row.forEach((v,j)=>{notes[(r+i)+','+(c+j)]=v;}));return px;},
        setValue(v){set(r,c,v);return px;},setValues(vs){vs.forEach((row,i)=>row.forEach((v,j)=>set(r+i,c+j,v)));return px;}};
      const px=new Proxy(o,{get:(t,k)=>k in t?t[k]:(()=>px)});return px;}};
  return new Proxy(base,{get:(t,k)=>k in t?t[k]:(()=>any)});}
const U=(y,m,d)=>new Date(Date.UTC(y,m-1,d)); const pad=(a,n)=>{while(a.length<n)a.push('');return a;};
const settings=[pad(['Setting','Value'],17),pad(['Summary email','a@b.c','','Groceries 🛒','Needs','No'],17),pad(['Currency','PKR','','Food & Dining 🍔','Wants','No'],17),pad(['Warn','80'],17)];
const setPay=(rows)=>{ rows.forEach((r,i)=>{ while(settings.length<2+i+1) settings.push(pad([],17)); settings[1+i][9]=r[0]; settings[1+i][10]=r[1]; }); };
// an older list: no groups yet
setPay([['Cash',''],['Debit Card',''],['Bank Transfer',''],['Other','']]);
const E=(d,cat,amt,person,pay)=>[d,'M',0.5,cat,amt,pay,'', 'Android',person,'id'+Math.random(),'Needs'];
const exp=[['hdr'],E(U(2026,3,2),'Groceries 🛒',1000,'Ali','Cash'),E(U(2026,3,3),'Groceries 🛒',2000,'Ali','cash'),E(U(2026,3,4),'Food & Dining 🍔',500,'Sara','Easypaisa'),
  E(U(2026,3,5),'Food & Dining 🍔',700,'Sara','Bank Transfer'),E(U(2026,3,6),'Groceries 🛒',300,'Ali','Physical Cash (PKR)'),E(U(2026,3,7),'Groceries 🛒',900,'Ali','Mystery mode')];
const rec=[['Name','Amount','Category','Payment mode'],['Rent',40000,'Groceries 🛒','JazzCash'],['Gym',2000,'Groceries 🛒','Cash']];
const sheets={Settings:sheet(settings),Expenses:sheet(exp),Recurring:sheet(rec),Plan:sheet([[],[],[],[U(2026,1,1),100000,40000,20000]]),Funds:sheet([[]]),Devices:sheet([['h']]),Audit:sheet([['w']])};
const alerts=[], script={answers:[], prompts:[]};
global.SpreadsheetApp={getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n]||null,getSpreadsheetTimeZone:()=>'UTC'}),flush(){},
  getUi:()=>({alert:(t,m,b)=>{alerts.push([t,m]);return script.answers.length?script.answers.shift():'OK';},
              prompt:(t,m,b)=>{alerts.push([t,m]);const a=script.prompts.shift();return {getSelectedButton:()=>a===undefined?'CANCEL':'OK',getResponseText:()=>a||''};},
              ButtonSet:{YES_NO:1,OK:2,OK_CANCEL:3},Button:{YES:'YES',NO:'NO',OK:'OK',CANCEL:'CANCEL'}})};
global.LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})};
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
global.Utilities={formatDate:(d,tz,f)=>{const p=n=>String(n).padStart(2,'0');return f==='yyyy-MM-dd'?`${d.getUTCFullYear()}-${p(d.getUTCMonth()+1)}-${p(d.getUTCDate())}`:f==='HH:mm'?`${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`:MON[d.getUTCMonth()];},
  parseDate:s=>new Date(s+'T00:00:00Z'),getUuid:()=>crypto.randomUUID(),computeDigest:(a,s)=>Array.from(crypto.createHash('sha256').update(s,'utf8').digest()).map(b=>b>127?b-256:b),DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1}};
global.ContentService={createTextOutput:t=>({setMimeType(){return this;},getContent:()=>t}),MimeType:{JSON:1}};
global.CacheService={getScriptCache:()=>({get:()=>null,put(){},remove(){}})}; global.Logger={log(){}};
const RD=Date; let clock=Date.UTC(2026,5,15,10,0,0);
global.Date=class extends RD{constructor(...a){if(a.length)super(...a);else super(clock);}static now(){return clock;} static [Symbol.hasInstance](x){return x instanceof RD;}};
(0,eval)(src.replace(/^const /gm,'var '));
const TOKEN='tok'.padEnd(40,'x'); sheets.Devices.grid.push(['dev1','Ali','phone',sha256hex_(TOKEN),new RD(),new RD(),'Active']);
const post=b=>JSON.parse(doPost({postData:{contents:JSON.stringify(b)}}).getContent());
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};
const col=(c,from=2,to=40)=>sheets.Settings.grid.slice(from-1,to).map(r=>r[c-1]||'').filter(x=>x!=='');

// ---- the default list itself
ok(DEFAULT_PAYMENT_GROUPS.length===18&&new Set(DEFAULT_PAYMENT_GROUPS.map(r=>r[0])).size===6,'the built-in list has 18 modes in 6 groups');
ok(['Cash & Over-the-Counter','Cards','Bank Transfers & Rails','Mobile Wallets & EMIs','Billing & E-Commerce','International & Remittances'].join()===[...new Set(DEFAULT_PAYMENT_GROUPS.map(r=>r[0]))].join(),'the groups are in your order');
ok(DEFAULT_PAYMENT_GROUPS.every(r=>r[2].length>20)&&DEFAULT_PAYMENT_GROUPS.find(r=>r[1]==='Raast (P2P & P2M)')[2].startsWith('State Bank of Pakistan’s instant, free payment rail'),'every mode has its note, word for word');

// ---- reading groups
ok(getConfig_().paymentGroups.length===1&&getConfig_().paymentGroups[0].group==='Other'&&getConfig_().payments.join()==='Cash,Debit Card,Bank Transfer,Other','an older list with no groups: everything under "Other", the names unchanged');
setPay([['A','G1'],['B','G2'],['C','G1'],['D',''],['','ignored']]);
sheets.Settings.notes['2,10']='note for A';
let cfg=getConfig_();
ok(cfg.paymentGroups.map(g=>g.group+':'+g.modes.map(m=>m.name)).join(' | ')==='G1:A,C | G2:B | Other:D','groups in the order they first appear; a mode with no group goes to "Other"; blank rows are skipped ('+cfg.paymentGroups.map(g=>g.group+':'+g.modes.map(m=>m.name)).join(' | ')+')');
ok(cfg.payments.join()==='A,C,B,D'&&cfg.paymentGroups[0].modes[0].note==='note for A'&&cfg.paymentGroups[0].modes[1].note==='','the flat list follows the group order, and a mode\'s note comes from its cell note');
setPay([['Cash',''],['Debit Card',''],['Bank Transfer',''],['Other',''],['','']]); for(let r=2;r<8;r++){settings[r-1][10]=''; if(r>5)settings[r-1][9]='';} settings[1][10]='';

// ---- loading the grouped list
alerts.length=0; script.answers=['NO']; loadPaymentGroups(); ok(col(10).join()==='Cash,Debit Card,Bank Transfer,Other','answering No to the question changes nothing');
script.answers=['YES']; loadPaymentGroups();
const names=col(10), groupsCol=col(11);
ok(names.slice(0,18).join()===DEFAULT_PAYMENT_GROUPS.map(r=>r[1]).join()&&groupsCol.slice(0,18).join()===DEFAULT_PAYMENT_GROUPS.map(r=>r[0]).join(),'the 18 modes and their groups are in Settings J and K, in order');
const older=names.slice(18);
ok(older.join()==='Cash,Debit Card,Bank Transfer,Other,Easypaisa,Mystery mode,JazzCash'&&groupsCol.slice(18).every(g=>g==='Older names'),'every mode still in use (the old list, the entries, the recurring rows) is kept under "Older names", even one nobody listed ('+older+')');
ok(sheets.Settings.notes['2,10'].startsWith('Primary mode for retail')&&sheets.Settings.notes['19,10']!==undefined&&sheets.Settings.notes['20,10']==='','each new mode has its note; the older names have none');
ok(alerts.some(a=>/7 older names kept/.test(a[1])),'the message says how many older names were kept');
cfg=getConfig_(); ok(cfg.paymentGroups.length===7&&cfg.paymentGroups[6].group==='Older names'&&cfg.payments.length===25,'the config now has the 6 groups and "Older names" last (25 modes)');
const before=col(10).join('|'); script.answers=['YES']; loadPaymentGroups(); ok(col(10).join('|')===before,'loading it again changes nothing (no duplicates)');
ok(sheets.Expenses.grid[1][5]==='Cash'&&sheets.Expenses.grid[6][5]==='Mystery mode','the entries themselves are never touched by loading the list');

// ---- saving with the new names
let r=post({action:'save',token:TOKEN,amount:'100',category:'Groceries',payment:'raast (p2p & p2m)',id:'p1',date:'2026-06-10'});
ok(r.ok&&sheets.Expenses.grid.slice(-1)[0][5]==='Raast (P2P & P2M)','a mode is matched in any case and saved the way it is written in the list');
r=post({action:'save',token:TOKEN,amount:'100',category:'Groceries',payment:'Something else',id:'p2',date:'2026-06-10'}); ok(r.ok&&sheets.Expenses.grid.slice(-1)[0][5]==='Other','a mode that is not in the list is saved as "Other"');
r=post({action:'save',token:TOKEN,amount:'100',category:'Groceries',payment:'Cash',id:'p3',date:'2026-06-10'}); ok(r.ok&&sheets.Expenses.grid.slice(-1)[0][5]==='Cash','an older name that is kept in the list is still accepted');
const c2=post({action:'config',token:TOKEN}); ok(c2.paymentGroups.length===7&&c2.payments.length===25&&c2.paymentGroups[0].modes[0].name==='Physical Cash (PKR)','the app\'s config carries the groups and the flat list');

// ---- merging an older mode
let m=mergePaymentMode_('cash','Physical Cash (PKR)');
ok(m.error===undefined&&m.expenses===3&&m.recurring===1&&m.removed===true&&m.into==='Physical Cash (PKR)','merging "Cash" into "Physical Cash (PKR)": 3 entries and 1 recurring row updated, "Cash" removed from the list ('+JSON.stringify(m)+')');
ok(sheets.Expenses.grid.slice(1).filter(x=>x[5]==='Cash'||x[5]==='cash').length===0&&sheets.Expenses.grid[1][5]==='Physical Cash (PKR)'&&sheets.Expenses.grid[2][5]==='Physical Cash (PKR)'&&sheets.Recurring.grid[2][3]==='Physical Cash (PKR)','no entry or recurring row says Cash any more');
ok(!col(10).includes('Cash')&&col(10).length===24&&sheets.Settings.grid[1][9]==='Physical Cash (PKR)'&&col(10).join().indexOf(',,')<0,'the gap in the list is closed (24 modes left, none missing)');
ok(sheets.Settings.notes['3,10'].startsWith('Dominant payment method')&&sheets.Settings.notes['2,10'].startsWith('Primary mode'),'the notes stayed with their modes after the list moved up');
ok(mergePaymentMode_('Debit Card','Nothing like it').error==='The new payment mode is not in your list in Settings.'&&mergePaymentMode_('','Cards').error==='Type the older payment mode.'&&mergePaymentMode_('IBFT','ibft').error==='Those are the same payment mode.','the tool refuses an unknown target, an empty name, and merging a mode into itself');
alerts.length=0; script.prompts=['Easypaisa','Telecom Wallets']; script.answers=['YES']; mergePaymentMode();
ok(alerts.slice(-1)[0][0]==='Merged'&&/1 entries and 0 recurring rows now use "Telecom Wallets"/.test(alerts.slice(-1)[0][1]),'the menu item asks two questions and a confirmation, then says what it did ('+alerts.slice(-1)[0][1]+')');
alerts.length=0; script.prompts=['JazzCash','Telecom Wallets']; script.answers=['NO']; const keep=col(10).join(); mergePaymentMode(); ok(col(10).join()===keep&&sheets.Recurring.grid[1][3]==='JazzCash','answering No at the end changes nothing');
script.prompts=[]; mergePaymentMode(); ok(col(10).join()===keep,'cancelling the first question changes nothing');

// ---- year report by payment group
sheets.Expenses.grid.push(E(U(2026,3,8),'Groceries 🛒',250,'Ali','Brand new thing'));   // a mode that is in no list at all
const y=post({action:'year_report',token:TOKEN,year:2026}); const grp=Object.fromEntries(y.payGroups.map(g=>[g.group,g.amount]));
ok(grp['Cash & Over-the-Counter']===1000+2000+300+100&&grp['Mobile Wallets & EMIs']===500&&grp['Bank Transfers & Rails']===100&&grp['Older names']===700+900+100&&grp['Other']===250,'the year report adds the payment modes up by group ('+JSON.stringify(grp)+')');
ok(y.payGroups.reduce((s,g)=>s+g.amount,0)===y.totals.spent&&y.payments.reduce((s,p)=>s+p.amount,0)===y.totals.spent,'both the groups and the modes add up to the year\'s spending');
ok(y.payGroups[0].amount>=y.payGroups[y.payGroups.length-1].amount,'groups are ranked, biggest first');

// ---- the Dashboard
{ const recd=[], titles=[]; const chain=new Proxy({},{get:(t,p)=>p==='getValue'?()=>'':p==='getLastRow'?()=>0:p==='getCharts'?()=>[]:p==='setOption'?((k,v)=>{if(k==='title')titles.push(v);return chain;}):p==='setFormulas'?(f=>{f.forEach(r=>Array.isArray(r)&&r.forEach(x=>typeof x==='string'&&recd.push(x)));return chain;}):p==='setValues'?(v=>{v.forEach(r=>r.forEach(x=>typeof x==='string'&&recd.push('VALUE:'+x)));return chain;}):()=>chain});
  const rs=new Proxy({},{get:(t,p)=>p==='getLastRow'?()=>0:p==='getCharts'?()=>[]:p==='getRange'?()=>chain:()=>chain});
  const anyP=new Proxy(function(){},{get:()=>anyP,apply:()=>anyP}); global.Charts=anyP;
  const keepSA=global.SpreadsheetApp; global.SpreadsheetApp={getActiveSpreadsheet:()=>({getSheetByName:n=>n==='Settings'?sheets.Settings:rs,insertSheet:()=>rs,getSpreadsheetTimeZone:()=>'UTC',getId:()=>'x'}),flush(){},newDataValidation:()=>chain,newConditionalFormatRule:()=>chain,newChart:()=>chain,getUi:()=>chain,newFilterCriteria:()=>chain};
  let built=true; try{ buildDashboard(); }catch(e){ built=false; console.log('   (buildDashboard: '+e.message+')'); } global.SpreadsheetApp=keepSA;
  const grpF=recd.filter(f=>/UNIQUE\(FILTER\(Settings!\$K\$2:\$K\$40/.test(f)), valF=recd.filter(f=>/SUMPRODUCT\(\(Settings!\$K\$2:\$K\$40=G2\d\)/.test(f)), otherF=recd.find(f=>/-SUM\(H21:H27\)/.test(f));
  ok(built&&recd.includes('VALUE:Payment group')&&grpF.length===7&&valF.length===7,'the Dashboard builds a "Payment group" table with seven group rows and a value formula for each ('+grpF.length+', '+valF.length+')');
  ok(otherF&&/^=SUMIFS\(/.test(otherF)&&recd.includes('Other (no group)'),'the last row is "Other (no group)": the month\'s total minus the seven groups');
  ok(valF.every(f=>(f.match(/\(/g)||[]).length===(f.match(/\)/g)||[]).length)&&valF.every(f=>/Settings!\$J\$2:\$J\$40<>""/.test(f)&&/SUMIFS\(/.test(f)),'each group formula is well formed and ignores empty mode rows');
  ok(titles.includes('Spending by payment group')&&!titles.includes('Spending by payment mode'),'the chart is titled "Spending by payment group"'); }
console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
