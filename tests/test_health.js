// Backend test: the version in the ping, the health check, the weekly backup (with a pretend Google Drive) and the scheduled jobs.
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
const pad=(a,n)=>{while(a.length<n)a.push('');return a;};
const sheets={Settings:sheet([pad(['Setting','Value'],16),pad(['Summary email','a@b.c'],16),pad(['Currency','PKR'],16)]),
  Expenses:sheet([['hdr'],[1],[2],[3]]),Plan:sheet([[]]),Funds:sheet([[]]),Recurring:sheet([[]]),Reflections:sheet([[]]),Devices:sheet([['h']]),Audit:sheet([['when','who','what','details']]),Dashboard:sheet([[]])};
const alerts=[], menu={items:[]}, mail=[];
global.SpreadsheetApp={getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n]||null,getSpreadsheetTimeZone:()=>'UTC',getId:()=>'SHEETID'}),flush(){},
  getUi:()=>({createMenu:()=>{const m={addItem:(l,f)=>{menu.items.push(l);return m;},addSeparator:()=>m,addToUi:()=>m};return m;},alert:(...a)=>{alerts.push(a);},ButtonSet:{OK:1,OK_CANCEL:2},Button:{OK:1}})};
global.LockService={getScriptLock:()=>({waitLock(){},releaseLock(){}})};
global.Session={getEffectiveUser:()=>({getEmail:()=>'owner@x.com'})};
const props={}; global.PropertiesService={getScriptProperties:()=>({getProperty:k=>k in props?props[k]:null,setProperty:(k,v)=>{props[k]=v;}})};
global.MailApp={sendEmail:m=>{mail.push(m);},getRemainingDailyQuota:()=>87};
const trig={list:[]};
global.ScriptApp={getProjectTriggers:()=>trig.list.map(h=>({getHandlerFunction:()=>h.fn,_h:h})),deleteTrigger:t=>{trig.list=trig.list.filter(x=>x!==t._h);},
  newTrigger:fn=>{const h={fn};const b={timeBased:()=>b,everyDays:n=>{h.kind='days';return b;},atHour:n=>{h.hour=n;return b;},onWeekDay:d=>{h.kind='week';h.day=d;return b;},onMonthDay:d=>{h.kind='month';h.dom=d;return b;},create:()=>{trig.list.push(h);return b;}};return b;},
  WeekDay:{SUNDAY:'SUNDAY'},getService:()=>({getUrl:()=>'https://script.google.com/macros/s/X/exec'})};
const RD=Date; let clock=Date.UTC(2026,10,29,2,0,0);   // Sunday 29 November 2026, 2am
global.Date=class extends RD{constructor(...a){if(a.length)super(...a);else super(clock);}static now(){return clock;} static [Symbol.hasInstance](x){return x instanceof RD;}};
// a pretend Google Drive
const drive={folders:[],files:[],id:1,failCopy:false};
const wrapFile=f=>({getId:()=>f.id,getName:()=>f.name,getDateCreated:()=>f.created,setTrashed:v=>{f.trashed=v;},makeCopy:(name,folder)=>{if(drive.failCopy)throw new Error('Drive is not available right now');
  const c={id:'file'+(drive.id++),name,created:new RD(clock),trashed:false,folder:folder.__id};drive.files.push(c);return wrapFile(c);}});
const wrapFolder=fo=>({__id:fo.id,getId:()=>fo.id,getUrl:()=>'https://drive.google.com/drive/folders/'+fo.id,isTrashed:()=>fo.trashed,
  getFiles:()=>{const l=drive.files.filter(f=>f.folder===fo.id&&!f.trashed);let i=0;return {hasNext:()=>i<l.length,next:()=>wrapFile(l[i++])};}});
global.DriveApp={createFolder:name=>{const fo={id:'folder'+(drive.id++),name,trashed:false};drive.folders.push(fo);return wrapFolder(fo);},
  getFolderById:id=>{const fo=drive.folders.find(x=>x.id===id);if(!fo)throw new Error('No folder with that id');return wrapFolder(fo);},
  getFileById:id=>wrapFile({id,name:'the sheet',created:new RD(clock)})};
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
global.Utilities={formatDate:(d,tz,f)=>{const p=n=>String(n).padStart(2,'0');return f==='yyyy-MM-dd'?`${d.getUTCFullYear()}-${p(d.getUTCMonth()+1)}-${p(d.getUTCDate())}`:f==='HH:mm'?`${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`:f==='yyyy-MM-dd HHmm'?`${d.getUTCFullYear()}-${p(d.getUTCMonth()+1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}${p(d.getUTCMinutes())}`:MON[d.getUTCMonth()];},
  parseDate:s=>new Date(s+'T00:00:00Z'),getUuid:()=>crypto.randomUUID(),computeDigest:(a,s)=>Array.from(crypto.createHash('sha256').update(s,'utf8').digest()).map(b=>b>127?b-256:b),DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1}};
global.ContentService={createTextOutput:t=>({setMimeType(){return this;},getContent:()=>t}),MimeType:{JSON:1}};
global.CacheService={getScriptCache:()=>({get:()=>null,put(){},remove(){}})}; global.Logger={log(){}};
(0,eval)(src.replace(/^const /gm,'var '));
const TOKEN='tok'.padEnd(40,'x'); sheets.Devices.grid.push(['dev1','Ali','phone',sha256hex_(TOKEN),new RD(),new RD(),'Active']);
const post=b=>JSON.parse(doPost({postData:{contents:JSON.stringify(b)}}).getContent());
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};
const live=()=>drive.files.filter(f=>!f.trashed);

// ---- the ping and the health check
const ping=JSON.parse(doGet().getContent());
ok(ping.ok===true&&ping.version==='2.18'&&Object.keys(ping).sort().join()==='message,ok,version','the ping says the script is running and its version, and nothing private ('+Object.keys(ping)+')');
ok(post({action:'health'}).error==='Not authorised','the health check needs a signed-in phone');
let h=post({action:'health',token:TOKEN});
ok(h.ok&&h.version==='2.18'&&h.tz==='UTC'&&h.expenseRows===3&&h.emailQuota===87&&h.lastBackup===null&&h.missingTabs.length===0,'health: version, time zone, 3 expense rows, email quota, no backup yet, no missing tab');
ok(h.payments&&h.payments.entriesNotInList===0&&h.payments.modes.length===0,'the health check also counts entries whose payment mode is not in the list (none here)');
ok(Object.values(h.triggers).every(v=>v===false)&&Object.keys(h.triggers).join()==='runRecurring,checkFundReminders,sendWeeklySummary,sendMonthlySummary,runBackup','before installing, none of the five scheduled jobs exist');
delete sheets.Dashboard; ok(post({action:'health',token:TOKEN}).missingTabs.join()==='Dashboard','a missing tab is named'); sheets.Dashboard=sheet([[]]);

// ---- scheduled jobs
installTriggers();
const bk=trig.list.find(t=>t.fn==='runBackup');
ok(trig.list.length===5&&bk&&bk.kind==='week'&&bk.day==='SUNDAY'&&bk.hour===2,'installTriggers adds the backup: every Sunday at 2am, next to the four existing jobs');
installTriggers(); ok(trig.list.length===5&&trig.list.filter(t=>t.fn==='runBackup').length===1,'running it again does not duplicate anything');
ok(Object.values(post({action:'health',token:TOKEN}).triggers).every(v=>v===true),'health now shows all five jobs installed');
onOpen(); ok(menu.items.includes('Back up now')&&menu.items.includes('Open the backup folder')&&menu.items.includes('Install the scheduled emails and reminders'),'the sheet menu has "Back up now" and "Open the backup folder"');

// ---- the backup
let r=runBackup();
ok(r.ok&&r.name==='Expense Tracker backup 2026-11-29 0200'&&drive.folders.length===1&&drive.folders[0].name==='Expense Tracker backups'&&live().length===1&&live()[0].folder===drive.folders[0].id,'the first backup creates the "Expense Tracker backups" folder and a dated copy in it ('+r.name+')');
ok(sheets.Audit.grid.slice(-1)[0][2]==='backup'&&sheets.Audit.grid.slice(-1)[0][1]==='system','the backup is written to the Audit tab');
h=post({action:'health',token:TOKEN}); ok(h.lastBackup.ok===true&&h.lastBackup.name===r.name&&h.lastBackup.kept===1,'health reports the last backup');
clock+=7*864e5; r=runBackup(); ok(drive.folders.length===1&&live().length===2,'the next backup reuses the same folder');
// keep only the newest 8
for(let i=0;i<9;i++){clock+=7*864e5; runBackup();}
const names=live().map(f=>f.name).sort(), all=drive.files.length;
ok(all===11&&live().length===8&&drive.files.filter(f=>f.trashed).length===3,'after 11 backups only the newest 8 are kept; the 3 oldest go to the bin ('+live().length+' kept)');
ok(live().every(f=>f.created>=drive.files.filter(x=>x.trashed).reduce((m,x)=>Math.max(m,+x.created),0)),'the ones removed are the oldest');
// other files in the folder are left alone
drive.files.push({id:'mine',name:'My own notes',created:new RD(clock-9e12),trashed:false,folder:drive.folders[0].id}); clock+=7*864e5; runBackup();
ok(drive.files.find(f=>f.id==='mine').trashed===false&&live().filter(f=>f.name.indexOf('Expense Tracker backup ')===0).length===8,'a file you put in the folder yourself is never removed');
// the folder is deleted
drive.folders[0].trashed=true; const before=drive.folders.length; clock+=7*864e5; r=runBackup();
ok(r.ok&&drive.folders.length===before+1&&props.BACKUP_FOLDER_ID===drive.folders[drive.folders.length-1].id,'if the folder was thrown away, a new one is made and remembered');
drive.folders.splice(0,drive.folders.length-1); drive.folders[0].trashed=false; props.BACKUP_FOLDER_ID='gone-forever'; clock+=7*864e5; r=runBackup();
ok(r.ok&&props.BACKUP_FOLDER_ID!=='gone-forever','if the remembered folder no longer exists, a new one is made');
// a failure
mail.length=0; drive.failCopy=true; clock+=7*864e5; let threw=false; try{r=runBackup();}catch(e){threw=true;}
ok(!threw&&r.ok===false&&/Drive is not available/.test(r.error),'a failing backup does not crash: it reports the reason ('+r.error+')');
ok(sheets.Audit.grid.slice(-1)[0][2]==='backup failed'&&/not available/.test(sheets.Audit.grid.slice(-1)[0][3]),'the failure is written to the Audit tab');
ok(mail.length===1&&mail[0].to==='a@b.c'&&/backup failed/.test(mail[0].subject)&&/installTriggers/.test(mail[0].body),'and emailed to the summary address, with what to do');
h=post({action:'health',token:TOKEN}); ok(h.lastBackup.ok===false&&/not available/.test(h.lastBackup.error),'health shows the failure');
drive.failCopy=false; clock+=7*864e5; mail.length=0; r=runBackup(); ok(r.ok&&mail.length===0&&post({action:'health',token:TOKEN}).lastBackup.ok===true,'the next good backup clears it, and sends no email');
// menu items
alerts.length=0; backupNow(); ok(alerts.length===1&&alerts[0][0]==='Backup made'&&/Expense Tracker backups/.test(alerts[0][1]),'"Back up now" says what it did');
alerts.length=0; drive.failCopy=true; backupNow(); ok(alerts[0][0]==='The backup did not work'&&/not available/.test(alerts[0][1]),'and says so when it fails'); drive.failCopy=false;
alerts.length=0; openBackupFolder(); ok(/drive\.google\.com\/drive\/folders\//.test(alerts[0][1]),'"Open the backup folder" shows its address');
console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
