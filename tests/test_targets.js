// Backend test: what a fund's target counts (Settings column Q): everything collected, or the balance. Paying money out must not lower
// the progress of a "Collected" fund, but does lower a "Balance" fund. Also the emails, the Dashboard formula and the settings parsing.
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
        setValue(v){set(r,c,v);return this;},setValues(vs){vs.forEach((row,i)=>row.forEach((v,j)=>set(r+i,c+j,v)));return this;}};
      const px=new Proxy(o,{get:(t,k)=>k in t?t[k]:(()=>px)});return px;}};
  return new Proxy(base,{get:(t,k)=>k in t?t[k]:(()=>any)});}
const U=(y,m,d)=>new Date(Date.UTC(y,m-1,d)); const pad=(a,n)=>{while(a.length<n)a.push('');return a;};
// Settings: Zakat (Q blank), Hajj (Q "Balance"), Wedding (Q "balance" in any case), Emergency (Q = something invalid)
const fundRow=(i,name,cat,target,date,q)=>{const r=pad([],17);r[11]=name;r[12]=cat;r[13]=target;r[14]=date;r[16]=q;return r;};
const settings=[pad(['Setting','Value'],17),pad(['Summary email','a@b.c','','Groceries 🛒','Needs','No'],17),pad(['Currency','PKR'],17),pad(['','','','Zakat 🤲','Savings','No'],17),pad(['','','','Hajj 🕋','Savings','No'],17),pad(['','','','Wedding 💍','Savings','No'],17),pad(['','','','Emergency 🆘','Savings','No'],17)];
const F=[['Zakat','Zakat 🤲',40000,U(2026,12,1),''],['Hajj','Hajj 🕋',40000,U(2026,12,1),'Balance'],['Wedding','Wedding 💍',40000,U(2026,12,1),'BALANCE'],['Emergency','Emergency 🆘',40000,U(2026,12,1),'Whatever']];
F.forEach((f,i)=>{const row=settings[1+i]; row[11]=f[0]; row[12]=f[1]; row[13]=f[2]; row[14]=f[3]; row[16]=f[4];});
// Plan: each of the four funds sets aside 2,000 a month (columns H..K)
const plan=[[],[],[],[U(2026,1,1),100000,40000,20000,'','','',2000,2000,2000,2000]];
// Funds ledger Nov 2025 .. Jun 2026: opening 10,000 each, 2,000 collected a month, 2,000 spent in May by every fund
const row=(d,c,sp,bl)=>{const r=[d];for(let i=0;i<8;i++)r.push(c[i]||0);for(let i=0;i<8;i++)r.push(sp[i]||0);for(let i=0;i<8;i++)r.push(bl[i]||0);for(let i=0;i<8;i++)r.push(0);return r;};
const months=[[2025,11],[2025,12],[2026,1],[2026,2],[2026,3],[2026,4],[2026,5],[2026,6]], bal=[12000,14000,16000,18000,20000,22000,22000,24000];
const funds=[[],['Opening balance',10000,10000,10000,10000],[]].concat(months.map((ym,i)=>row(U(ym[0],ym[1],1),[2000,2000,2000,2000],i===6?[2000,2000,2000,2000]:[],[bal[i],bal[i],bal[i],bal[i]])));
const sheets={Settings:sheet(settings),Plan:sheet(plan),Expenses:sheet([['hdr']]),Funds:sheet(funds),Devices:sheet([['h']])};
const mail=[];
global.SpreadsheetApp={getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n]||null,getSpreadsheetTimeZone:()=>'UTC'}),flush(){}};
global.LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})};
global.MailApp={sendEmail:m=>{mail.push(m);},getRemainingDailyQuota:()=>90};
global.Session={getEffectiveUser:()=>({getEmail:()=>'owner@x.com'})};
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
const ov=()=>Object.fromEntries(post({action:'funds_overview',token:TOKEN}).funds.map(f=>[f.name,f]));

// ---- what Settings column Q means
ok(getConfig_().funds.map(f=>f.basis).join()==='collected,balance,balance,collected','column Q: blank = collected, "Balance" in any case = balance, anything else = collected ('+getConfig_().funds.map(f=>f.basis)+')');
let o=ov(); const Z=o.Zakat,H=o.Hajj;
ok(Z.collectedToDate===26000&&Z.spentToDate===2000&&Z.balance===24000&&H.collectedToDate===26000&&H.balance===24000,'both funds hold 24,000 after collecting 26,000 and paying out 2,000');
ok(Z.basis==='collected'&&Z.counted===26000&&Z.progress===65&&Z.remaining===14000&&Z.needed===Math.ceil(14000/6)&&Z.status==='behind','a Collected fund counts the 26,000: 65% of 40,000, 14,000 to reach, needs 2,334 a month');
ok(H.basis==='balance'&&H.counted===24000&&H.progress===60&&H.remaining===16000&&H.needed===Math.ceil(16000/6)&&H.status==='behind','a Balance fund counts the 24,000 left: 60%, 16,000 to reach, needs 2,667 a month');
ok(Z.counted+0===26000&&Z.balance===24000,'both figures are reported side by side, so the app can show either');
ok(o.Wedding.basis==='balance'&&o.Emergency.basis==='collected','the other two funds follow their own column Q');

// ---- paying money out of each fund
const last=funds.length-1; const g=sheets.Funds.grid;
g[last][9+0]+=5000; g[last][17+0]-=5000; g[last][9+1]+=5000; g[last][17+1]-=5000;   // 5,000 more paid out of Zakat and of Hajj in June
o=ov();
ok(o.Zakat.balance===19000&&o.Zakat.progress===65&&o.Zakat.remaining===14000&&o.Zakat.needed===Math.ceil(14000/6)&&o.Zakat.status==='behind','paying 5,000 out of the Collected fund lowers its balance but NOT its progress (still 65%, still 14,000 to reach)');
ok(o.Hajj.balance===19000&&o.Hajj.progress===48&&o.Hajj.remaining===21000&&o.Hajj.needed===Math.ceil(21000/6),'the same payment out of the Balance fund lowers its progress (48%) and raises what is needed');
const cfgT=post({action:'config',token:TOKEN}).fundTargets; ok(cfgT[0].basis==='collected'&&cfgT[0].counted===26000&&cfgT[1].basis==='balance'&&cfgT[1].counted===19000,'the fund targets sent in the app\'s config carry the same figures');
const st=post({action:'fund_statement',token:TOKEN,fund:'Zakat'}).fund; ok(st.basis==='collected'&&st.counted===26000&&st.progress===65&&st.balance===19000&&st.collectedToDate===26000,'the fund statement carries them too');
// reaching the target
g[last][9+0]-=5000; g[last][17+0]+=5000; g[last][9+1]-=5000; g[last][17+1]+=5000;
sheets.Settings.grid[1][13]=25000; sheets.Settings.grid[2][13]=25000;
o=ov(); ok(o.Zakat.status==='reached'&&o.Zakat.progress===100&&o.Zakat.remaining===0&&o.Zakat.needed===0,'Collected reaches a 25,000 target with 26,000 collected, even though only 24,000 is left');
ok(o.Hajj.status!=='reached'&&o.Hajj.counted===24000&&o.Hajj.remaining===1000,'the Balance fund has 24,000 left and is not there yet (1,000 to go)');
sheets.Settings.grid[1][13]=40000; sheets.Settings.grid[2][13]=40000;

// ---- the reminder emails say what is being counted
sheets.Settings.grid[1][14]=U(2026,8,20); sheets.Settings.grid[2][14]=U(2026,8,20);   // 66 days to go: inside the 90-day reminder
checkFundReminders();
const zm=mail.find(m=>/^Zakat fund/.test(m.subject)), hm=mail.find(m=>/^Hajj fund/.test(m.subject));
ok(zm&&hm&&/26,000 collected of/.test(zm.htmlBody||zm.body||'')&&!/collected of/.test(hm.htmlBody||hm.body||'')&&/24,000 of/.test(hm.htmlBody||hm.body||''),'the Zakat reminder says "26,000 collected of ...", the Hajj one "24,000 of ..." ('+(mail.length)+' reminders)');
ok(/columns N, O and Q/.test(zm.htmlBody||zm.body||''),'and it points to Settings columns N, O and Q');

// ---- the Dashboard formula follows the same rule
{ const rec=[]; const chain=new Proxy({},{get:(t,p)=>p==='getValue'?()=>'':p==='getLastRow'?()=>0:p==='getCharts'?()=>[]:p==='setFormulas'?(f=>{f.forEach(r=>Array.isArray(r)&&r.forEach(x=>typeof x==='string'&&rec.push(x)));return chain;}):()=>chain});
  const rs=new Proxy({},{get:(t,p)=>p==='getLastRow'?()=>0:p==='getCharts'?()=>[]:p==='getRange'?()=>chain:()=>chain});
  const anyP=new Proxy(function(){},{get:()=>anyP,apply:()=>anyP}); global.Charts=anyP;
  const keep=global.SpreadsheetApp; let built=true;
  global.SpreadsheetApp={getActiveSpreadsheet:()=>({getSheetByName:n=>n==='Settings'?sheets.Settings:rs,insertSheet:()=>rs,getSpreadsheetTimeZone:()=>'UTC',getId:()=>'x'}),flush(){},newDataValidation:()=>chain,newConditionalFormatRule:()=>chain,newChart:()=>chain,getUi:()=>chain,newFilterCriteria:()=>chain};
  try { buildDashboard(); } catch(e){ built=false; console.log('   (buildDashboard could not run in the pretend sheet: '+e.message+')'); }
  global.SpreadsheetApp=keep;
  const needed=rec.filter(f=>/ROUNDUP\(\(F52-/.test(f));
  ok(built&&needed.length===1,'the Dashboard builds, and has one "Needed / month" formula for the first fund ('+needed.length+' found)');
  if(needed.length){ const f=needed[0];
    ok(/IF\(Settings!Q2="Balance",D52,B52\)/.test(f)&&!/[^A-Z]D52>=F52/.test(f)&&(f.match(/\(/g)||[]).length===(f.match(/\)/g)||[]).length,'it uses the balance (D) for a Balance fund and Collected to date (B) otherwise, and the formula is well formed'); } }
console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
