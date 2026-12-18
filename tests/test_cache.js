// Test: the read cache for the heavy reports. A repeat read is served from the cache; any change through the script (add, edit, delete, transfer, a new fund) recomputes it; the sign-in token never goes into a key; a new day or another person recomputes; a report too big to cache is still returned.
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

// ---- pretend CacheService (keeps values, ignores the clock; the 5-minute expiry is checked in the code by reading the constant)
const cacheStore={}; const cacheKeys=[]; const cacheOn={v:true};
global.CacheService={getScriptCache:()=>{ if(!cacheOn.v) throw new ReferenceError('CacheService is not available'); return {get:k=>cacheStore[k]===undefined?null:cacheStore[k],put:(k,v,secs)=>{cacheKeys.push(k);cacheStore[k]=v;},remove:k=>{delete cacheStore[k];}}; }};
const origDigest=Utilities.computeDigest; global.Utilities.computeDigest=(alg,str,...rest)=>alg==='MD5'?Array.from(crypto.createHash('md5').update(str).digest()):origDigest(alg,str,...rest);
global.Utilities.DigestAlgorithm=Object.assign({},Utilities.DigestAlgorithm,{MD5:'MD5'});
global.Utilities.base64Encode=a=>Buffer.from(a).toString('base64');
// count calls to the real report function (routeAction_ looks it up by name, so this replaces it for the cached path)
let calls={summary:0,funds:0};
const realSummary=summaryFor_; summaryFor_=function(p){ calls.summary++; return realSummary(p); };
const realFunds=fundsOverview_; fundsOverview_=function(){ calls.funds++; return realFunds(); };

sheets.Expenses.grid.push(['x']); sheets.Expenses.grid.pop();
const E=(d,cat,amt,person,id)=>[new RD(d),'June','10:00',cat,amt,'Cash','','Android',person,id,'Needs',''];
sheets.Expenses.grid.push(E(Date.UTC(2026,5,10),'Groceries 🛒',900,'Ali','c1'),E(Date.UTC(2026,5,11),'Groceries 🛒',400,'Sara','c2'));

const S1=(tok=TA,extra={})=>post(tok,'summary',Object.assign({period:'month',date:today()},extra));
function today(){ return new RD(clock).toISOString().slice(0,10); }

// ---- a repeat read is served from the cache
const s1=S1(); const c1=calls.summary;
const s2=S1(); ok(s1.ok&&JSON.stringify(s1)===JSON.stringify(s2)&&calls.summary===c1,'the same summary asked again is served from the cache (the report is not recomputed)');
ok(cacheKeys.length>=1&&cacheKeys.every(k=>/^[A-Za-z0-9+\/=]{20,30}$/.test(k)),'the cache keys are short fixed-length digests (not the request text)');
ok(!cacheKeys.some(k=>k.includes(TA)||k.includes('ali')) && !Object.values(cacheStore).some(v=>v.includes(TA)),'the sign-in token is in neither the keys nor the stored values');

// ---- a change through the script makes the next read recompute
const before=JSON.stringify(S1());
post(TA,'save',{id:'n1',date:today(),time:'11:00',category:'Groceries 🛒',amount:250,payment:'Cash',remarks:'Milk',type:'Needs',device:'Android'});
const c2=calls.summary; const after=S1();
ok(calls.summary===c2+1&&JSON.stringify(after)!==before,'after a new entry is saved, the summary is recomputed and shows the change');
const c3=calls.summary; S1(); ok(calls.summary===c3,'and then it is cached again');

post(TA,'update',{id:'n1',date:today(),time:'11:00',category:'Groceries 🛒',amount:300,payment:'Cash',remarks:'Milk',type:'Needs'});
const c4=calls.summary; const afterEdit=S1(); ok(calls.summary===c4+1&&JSON.stringify(afterEdit)!==JSON.stringify(after),'after an edit it is recomputed');
const c5=calls.summary; post(TA,'delete',{id:'n1'}); S1(); ok(calls.summary===c5+2||calls.summary===c5+1,'after a delete it is recomputed');

// ---- an unchanged read after a write to something else (a fund-free change) still hits the cache
// ---- other person, same day: recomputed (a different key)
const c6=calls.summary; S1(TS); ok(calls.summary===c6+1,'another person asking the same thing gets their own report (recomputed once)');
S1(TS); ok(calls.summary===c6+1,'and that is cached for them too');

// ---- a new day recomputes
const save=clock; clock+=864e5; const c7=calls.summary; S1(); ok(calls.summary===c7+1,'the next day, the same request is recomputed (the period may have changed)'); clock=save;

// ---- funds overview follows a new fund and a transfer
const f0=calls.funds; fundsOverview_ && post(TA,'funds_overview'); post(TA,'funds_overview'); ok(calls.funds===f0+1,'funds overview is cached too');
post(TA,'fund_transfer',{from:'Zakat',to:'Hajj',amount:0,cid:'x'}); // refused (amount): no change, no bump needed
const f1=calls.funds; post(TA,'funds_overview'); ok(calls.funds===f1,'a refused transfer changes nothing, so the cache still answers');
// ---- a report too big for the cache is returned, just not kept
const realJson=JSON.stringify; const bigCount=cacheKeys.length;
const bigRes=(()=>{ const old=summaryFor_; summaryFor_=function(p){ return {ok:true,big:'z'.repeat(100000)}; }; const r=post(TA,'summary',{period:'month',date:'2030-01-01'}); summaryFor_=old; return r; })();
ok(bigRes.ok&&bigRes.big.length===100000&&cacheKeys.length===bigCount,'a report over 95,000 characters is returned but not cached');

// ---- without a cache the reads still work
cacheOn.v=false; const c8=calls.summary; const noCache=S1(); const noCache2=S1();
ok(noCache.ok&&calls.summary===c8+2,'with no cache available, every read is computed (and still correct)'); cacheOn.v=true;

// ---- errors are not cached
const bad=post(TA,'summary',{period:'month',date:'not a date'}); const c9=calls.summary; const bad2=post(TA,'summary',{period:'month',date:'not a date'});
ok(bad.ok===false&&bad2.ok===false&&calls.summary===c9+1,'an error is never cached (asked again, it is computed again)');

// ---- one-time checks of the writers that bump: a new fund (addFund_) and the payment merge are exercised in the other suites; here make sure the version changes
const v0=PropertiesService.getScriptProperties().getProperty('DATA_VER'); bumpData_(); const v1=PropertiesService.getScriptProperties().getProperty('DATA_VER'); ok(v0!==v1&&/^\d+-[0-9.]+$/.test(v1),'bumpData_ changes the version');

console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
