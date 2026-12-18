// Backend test: receipt photos (one picture per entry in a Drive folder: validation, retry safety, replace, remove, owner only, deleted with its entry).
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


// ---- pretend Drive and base64
const drive={files:{},folders:{},n:0};
global.DriveApp={createFolder:name=>{const id='fold'+(++drive.n);drive.folders[id]={name,trashed:false};return {getId:()=>id,isTrashed:()=>false,createFile:blob=>{const fid='file'+(++drive.n);drive.files[fid]={blob,trashed:false,folder:id};return {getId:()=>fid};}};},
  getFolderById:id=>{const f=drive.folders[id];if(!f)throw new Error('gone');return {getId:()=>id,isTrashed:()=>f.trashed,createFile:blob=>{const fid='file'+(++drive.n);drive.files[fid]={blob,trashed:false,folder:id};return {getId:()=>fid};}};},
  getFileById:id=>{const f=drive.files[id];if(!f)throw new Error('gone');return {setTrashed:v=>{f.trashed=v;},getBlob:()=>({getContentType:()=>f.blob.type,getBytes:()=>f.blob.bytes})};}};
Utilities.base64Decode=b=>Array.from(Buffer.from(b,'base64'));
Utilities.base64Encode=a=>Buffer.from(a).toString('base64');
Utilities.newBlob=(bytes,type,name)=>({bytes,type,name});
const EX=(d,cat,amt,person,id)=>[new RD(d),'June','10:00',cat,amt,'Cash','','Android',person,id,'Needs',''];
sheets.Expenses.grid.push(EX(Date.UTC(2026,5,10),'Groceries 🛒',900,'Ali','e1'),EX(Date.UTC(2026,5,11),'Groceries 🛒',400,'Sara','e2'),['x']);
sheets.Expenses.grid.pop();
sheets.Expenses.grid.push(EX(Date.UTC(2026,5,12),'Zakat 🤲',100,'Ali','t-o')); sheets.Expenses.grid[sheets.Expenses.grid.length-1][7]='Transfer';
const JPG=Buffer.from([0xff,0xd8,0xff,0xe0,1,2,3,4,5,6,7,8]).toString('base64');
const UP=(o,tok=TA)=>post(tok,'receipt_upload',Object.assign({id:'up1',entryId:'e1',mime:'image/jpeg',data:JPG},o));
const rrows=()=>(sheets.Receipts?sheets.Receipts.grid.slice(1):[]);
const live=()=>Object.values(drive.files).filter(f=>!f.trashed);

ok(['receipt_upload','receipt_get','receipt_delete'].every(a=>post('wrong',a).error==='Not authorised'),'every receipt action needs a signed-in phone');
ok(!sheets.Receipts&&post(TA,'recent').entries.find(e=>e.id==='e1').receipt===false,'before any photo there is no Receipts tab, and entries say receipt:false');
let r1=UP(); ok(r1.ok&&!r1.duplicate&&r1.size===12&&r1.replaced===false,'a photo is saved for your own entry');
ok(Object.keys(drive.folders).length===1&&drive.folders[Object.keys(drive.folders)[0]].name==='Expense Tracker receipts'&&live().length===1,'a Drive folder "Expense Tracker receipts" is made, with one file in it');
const f1=live()[0]; ok(f1.blob.type==='image/jpeg'&&/^2026-06-10 Groceries 900 e1\.jpg$/.test(f1.blob.name)&&f1.blob.bytes.length===12,'the file is named with date, category, amount and the id, and holds the same bytes');
ok(rrows().length===1&&rrows()[0][0]==='e1'&&rrows()[0][1]==='up1'&&rrows()[0][5]==='Ali','the Receipts tab records entry, upload id and who');
ok(post(TA,'recent').entries.find(e=>e.id==='e1').receipt===true&&post(TA,'recent').entries.filter(e=>e.receipt).length===1,'recent marks that entry with receipt:true (and only that one)');
// retry safety
let r2=UP(); ok(r2.ok&&r2.duplicate===true&&live().length===1&&rrows().length===1,'the same upload id again (a retry) adds nothing');
// replace
let r3=UP({id:'up2',data:Buffer.from([0xff,0xd8,9,9,9]).toString('base64')}); ok(r3.ok&&r3.replaced===true&&live().length===1&&rrows().length===1&&rrows()[0][1]==='up2'&&f1.trashed===true,'a new upload id replaces the picture: one row, one live file, the old file in the bin');
// get
let g=post(TA,'receipt_get',{entryId:'e1'}); ok(g.ok&&g.mime==='image/jpeg'&&Buffer.from(g.data,'base64').length===5,'receipt_get returns the picture as base64');
ok(post(TA,'receipt_get',{entryId:'e2'}).error==='Not your entry'&&post(TS,'receipt_get',{entryId:'e1'}).error==='Not your entry','only the owner can view it (not even other family members)');
ok(post(TA,'receipt_get',{entryId:'nope'}).error==='Entry not found','a missing entry says so');
// refusals
const n0=live().length;
ok(UP({entryId:'e2',id:'u9'}).error==='Not your entry'&&UP({entryId:'nope',id:'u9'}).error==='Entry not found'&&UP({entryId:'t-o',id:'u9'}).error==='Part of a fund transfer'&&live().length===n0,'cannot attach to someone else\'s entry, a missing entry, or a transfer row');
ok(UP({entryId:'e1',id:'u9',mime:'application/pdf'}).error==='Receipt must be a JPEG, PNG or WebP picture'&&UP({id:'u9',mime:'text/html'}).ok===false,'only JPEG, PNG or WebP');
ok(UP({id:'u9',data:''}).error==='Receipt picture is not valid'&&UP({id:'u9',data:'***not base64***'}).error==='Receipt picture is not valid'&&UP({id:'u9',data:undefined}).error==='Receipt picture is not valid','empty or non-base64 data is refused');
ok(UP({id:'u9',data:Buffer.alloc(2600000,1).toString('base64')}).error==='Receipt picture is too large'&&live().length===n0,'a picture over 2.5 MB is refused');
ok(UP({id:''}).error==='Receipt upload id missing'&&UP({id:'!!!'}).error==='Receipt upload id missing','an upload id is required');
ok(UP({id:'u9',data:'data:image/jpeg;base64,'+JPG}).ok===true,'a data: URL prefix is accepted and removed');
ok(UP({id:'png1',entryId:'e1',mime:'image/png'}).ok&&live().length===1,'PNG works (and replaces)');
// delete
ok(post(TS,'receipt_delete',{entryId:'e1'}).error==='Not your entry','someone else cannot remove it');
ok(post(TA,'receipt_delete',{entryId:'e1'}).ok===true&&live().length===0&&rrows().length===0&&post(TA,'recent').entries.find(e=>e.id==='e1').receipt===false,'removing it trashes the file, clears the row and the flag');
ok(post(TA,'receipt_delete',{entryId:'e1'}).none===true,'removing when there is none is fine');
// deleted with entry
UP({id:'z1',entryId:'e1'}); ok(live().length===1,'(photo again)');
let del=post(TA,'delete',{id:'e1'}); ok(del.ok&&live().length===0&&rrows().length===0&&!sheets.Expenses.grid.some(r=>r[9]==='e1'),'deleting the entry sends its photo to the bin too');
ok(sheets.Audit.grid.map(x=>x[2]).filter(a=>/^Receipt/.test(a)).join()==='Receipt added,Receipt replaced,Receipt replaced,Receipt replaced,Receipt removed,Receipt added','receipts added, replaced and removed are written to the Audit tab');
// folder remade if the Drive folder was deleted
sheets.Expenses.grid.push(EX(Date.UTC(2026,5,13),'Groceries 🛒',50,'Ali','e3')); const fid=PropertiesService.getScriptProperties().getProperty('RECEIPT_FOLDER_ID'); drive.folders[fid].trashed=true;
ok(UP({entryId:'e3',id:'q1'}).ok&&Object.keys(drive.folders).length===2,'if the Drive folder was deleted, a new one is made');
// one entry's trouble does not touch others
ok(live().length===1&&rrows().length===1&&rrows()[0][0]==='e3','only e3 has a picture now');
console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
