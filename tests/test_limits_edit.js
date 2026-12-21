// Backend test: monthly category limits set from the app (checked first, written together, reports refreshed).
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
const st=sheets.Settings.grid, lim=c=>{const r=st.find(x=>x[3]===c);return r?r[6]:undefined;};
const cfg0=post(TA,'config');
ok(cfg0.ok&&(cfg0.budget.limits||[]).length===0,'to begin with no category has a limit');
const r1=post(TA,'limits_set',{limits:{'Groceries 🛒':12000,'Zakat 🤲':'5,000'.replace(',','')}});
ok(r1.ok&&lim('Groceries 🛒')===12000&&lim('Zakat 🤲')===5000&&r1.limits['Groceries 🛒']===12000,'two limits saved to Settings column G and returned');
ok(post(TA,'config').budget.limits.some(l=>l.category==='Groceries 🛒'&&l.limit===12000),'the app\'s config now shows the limit');
ok(post(TS,'limits_set',{limits:{'Groceries 🛒':15000}}).ok&&lim('Groceries 🛒')===15000,'any signed-in person can change limits (they are for the household)');
ok(post(TA,'limits_set',{limits:{'Zakat 🤲':''}}).ok&&lim('Zakat 🤲')===''&&lim('Groceries 🛒')===15000,'an empty value removes just that limit');
ok(post(TA,'limits_set',{limits:{'Hajj 🕋':0}}).ok&&lim('Hajj 🕋')==='','0 also means no limit');
const before=JSON.stringify(st);
const bad1=post(TA,'limits_set',{limits:{'Groceries 🛒':20000,'Nope':100}}), bad2=post(TA,'limits_set',{limits:{'Groceries 🛒':-5}}), bad3=post(TA,'limits_set',{limits:{'Groceries 🛒':'abc'}}), bad4=post(TA,'limits_set',{limits:'x'}), bad5=post(TA,'limits_set',{});
ok(/^Invalid category/.test(bad1.error)&&/^Invalid limit/.test(bad2.error)&&/^Invalid limit/.test(bad3.error)&&bad4.error==='Invalid limits'&&bad5.error==='Invalid limits','unknown category, negative, text and malformed requests are refused with "Invalid ..." (never retried)');
ok(JSON.stringify(st)===before,'a refused request changes nothing, even the valid part of it');
ok(post(TA,'limits_set',{limits:JSON.parse('{"__proto__":5}')}).error&&post(TA,'limits_set',{limits:{'constructor':5}}).error,'odd names like __proto__ are refused');
ok(post('bad'.padEnd(40,'b'),'limits_set',{limits:{'Groceries 🛒':1}}).error==='Not authorised','a phone that is not signed in is refused');
ok(sheets.Audit.grid.some(r=>r[2]==='limits changed'),'the change is written to the Audit tab');
console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed'); process.exit(results.every(Boolean)?0:1);
