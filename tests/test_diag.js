// App test: the "Check connection" screen: every step, every failure it can explain, the report, and Urdu.
const {JSDOM}=require('jsdom'); const fs=require('fs'), path=require('path'); const FDB=require('fake-indexeddb'); const {webcrypto}=require('crypto');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..'); const dir=path.join(ROOT,'offline-app')+path.sep;
const core=fs.readFileSync(dir+'core.js','utf8'), appjs=fs.readFileSync(dir+'app.js','utf8'), i18n=fs.readFileSync(dir+'i18n.js','utf8'), indexHtml=fs.readFileSync(dir+'index.html','utf8');
const html=indexHtml.replace('<script src="export.js"></script>','<script>'+fs.readFileSync(dir+'export.js','utf8')+'</script>').replace('<script src="voice.js"></script>','<script>'+fs.readFileSync(dir+'voice.js','utf8')+'</script>').replace('<script src="i18n.js"></script>','<script>'+i18n+'</script>').replace('<script src="core.js"></script>','<script>'+core+'</script>').replace('<script src="app.js"></script>','<script>'+appjs+'</script>');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=3000){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true;}catch(e){}await sleep(25);}return false;}
const API='https://script.google.com/macros/s/AKX/exec';
const allTriggers={runRecurring:true,checkFundReminders:true,sendWeeklySummary:true,sendMonthlySummary:true,runBackup:true};
const S={offline:false,tokens:new Set(),n:0,saveErr:null,ping:{mode:'ok',version:'2.20'},health:null};
const okHealth=()=>({ok:true,version:'2.20',now:new Date().toISOString(),tz:'Asia/Karachi',triggers:Object.assign({},allTriggers),emailQuota:90,lastBackup:{at:new Date().toISOString(),ok:true,name:'Expense Tracker backup x',kept:3},missingTabs:[],expenseRows:10,payments:{entriesNotInList:0,modes:[]}});
function server(b){
  if(b.action==='otp_request') return {ok:true};
  if(b.action==='otp_verify'){ if(b.code==='123456'){const t='TOKEN-'+(++S.n)+'-'.padEnd(30,'x'); S.tokens.add(t); return {ok:true,token:t,person:'Ali'};} return {ok:false,error:'bad'}; }
  if(!S.tokens.has(b.token)) return {ok:false,error:'Not authorised'};
  switch(b.action||'save'){
    case 'config': return {ok:true,person:'Ali',currency:'PKR',categories:['Groceries 🛒'],types:{'Groceries 🛒':'Needs'},fixed:[],kakeiboTypes:['Needs','Wants','Culture','Extra','Savings'],payments:['Cash'],lockSeconds:60,warnAt:80,funds:[],fundTargets:[],budget:{hasPlan:false,ym:'2026-11',limits:[]}};
    case 'health': return S.health?S.health():okHealth();
    case 'save': return S.saveErr?{ok:false,error:S.saveErr}:{ok:true,type:b.type,fixed:false,saving:false,budget:{hasPlan:false,ym:'2026-11',limits:[]}};
    case 'recent': return {ok:true,entries:[]};
  }
  return {ok:false,error:'Unknown action'};
}
const resp=t=>Promise.resolve({text:()=>Promise.resolve(t)});
const mockFetch=(url,opts)=>{
  if(/[?&]ping=1/.test(url)){
    if(S.offline||S.ping.mode==='reject') return Promise.reject(new TypeError('Failed to fetch'));
    if(S.ping.mode==='abort'){const e=new Error('aborted');e.name='AbortError';return Promise.reject(e);}
    if(S.ping.mode==='page') return resp('<html><body>Sign in - Google Accounts</body></html>');
    return resp(JSON.stringify(Object.assign({ok:true,message:'running'},S.ping.version?{version:S.ping.version}:{})));
  }
  if(S.offline) return Promise.reject(new TypeError('Failed to fetch'));
  const b=JSON.parse(opts.body); const r=server(b); return resp(r==='PAGE'?'<html>x</html>':JSON.stringify(r));
};
function mkDom(url,idb,o={}){
  return new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
    w.fetch=mockFetch; w.indexedDB=idb; w.IDBKeyRange=FDB.IDBKeyRange; w.confirm=()=>true; w.prompt=()=>'x';
    Object.defineProperty(w,'crypto',{value:webcrypto,configurable:true}); w.TextEncoder=TextEncoder; w.Uint8Array=Uint8Array;
    Object.defineProperty(w.navigator,'onLine',{get:()=>!S.offline,configurable:true});
    if(o.clipboard) Object.defineProperty(w.navigator,'clipboard',{configurable:true,value:{writeText:async t=>{o.clipboard.text=t;}}});
  }});
}
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};
(async()=>{
  const idb=new FDB.IDBFactory(); let dom=mkDom('https://app.example/expenses/',idb); let w=dom.window,d=w.document,$=id=>d.getElementById(id);
  const shown=()=>['setup','activate','pinSet','lock','main'].filter(n=>!$(n).hidden)[0];
  const rows=()=>Array.from(d.querySelectorAll('#diagList .drow')).map(r=>({s:r.className.replace('drow ',''),t:r.querySelector('b').textContent,x:r.querySelector('.meta').textContent}));
  const row=t=>rows().find(r=>r.t===t);
  const run=async()=>{ $('diagRun').click(); await until(()=>!$('diagRun').disabled&&$('diagList').children.length>0); await sleep(30); };
  const open=async()=>{ $('diagLink').click(); await until(()=>!$('diag').hidden&&!$('diagRun').disabled&&$('diagList').children.length>0); await sleep(30); };

  // ---- a phone with no link yet
  await until(()=>shown()==='setup'); ok(!!$('diagLink')&&$('diagLink').textContent==='Check connection','the footer has "Check connection" on the first-time setup screen');
  await open();
  ok(!$('diag').hidden&&shown()===undefined&&row('Your link').s==='bad'&&row('Your link').x.includes('no link yet'),'it opens over the setup screen and says there is no link yet');
  ok(row('Google script').s==='skip'&&row('Script version').s==='skip'&&row('Sign-in').s==='skip','the steps that depend on the link are skipped');
  ok($('diagSummary').textContent==='1 problem found. Start with the first item marked with a cross.','the summary counts the problems ('+$('diagSummary').textContent+')');
  $('diagBack').click(); ok($('diag').hidden&&shown()==='setup','Back returns to the screen you came from');
  w.close();

  // ---- a link that is not a web app address
  dom=mkDom('https://app.example/expenses/?api='+encodeURIComponent('https://script.google.com/macros/s/AKX/dev')+'&person=Ali',idb); w=dom.window; d=w.document; $=id=>d.getElementById(id);
  await until(()=>shown()==='activate'); await open();
  ok(row('Your link').s==='bad'&&row('Your link').x.includes('must start with https://script.google.com/macros/s/ and end with /exec')&&row('Google script').s==='skip','a link ending in /dev is caught before anything is tried ('+row('Your link').x.slice(0,50)+')');
  w.close();

  // ---- a good link, signed in
  dom=mkDom('https://app.example/expenses/?api='+encodeURIComponent(API)+'&person=Ali',idb); w=dom.window; d=w.document; $=id=>d.getElementById(id);
  await until(()=>shown()==='activate'); await open();
  ok(row('Your link').s==='ok'&&row('Internet').s==='ok'&&row('Google script').s==='ok'&&row('Google script').x==='The script answered (version 2.20).'&&row('Script version').s==='ok'&&row('Sign-in').s==='warn'&&row('Sign-in').x==='This phone is not signed in yet.','before signing in: link, internet, script and version are fine; sign-in is a warning');
  $('diagBack').click(); $('otpSend').click(); await until(()=>!$('otpBox').hidden); $('otpCode').value='123456'; $('otpVerify').click(); await until(()=>shown()==='pinSet');
  $('pin1').value='4821'; $('pin2').value='4821'; $('pinSave').click(); await until(()=>shown()==='main');
  ok(!!$('diagLink')&&!$('diagLink').hidden,'the link is there on the main screen too');
  await open(); const all=rows();
  ok(all.every(r=>r.s==='ok')&&all.length===12&&$('diagSummary').textContent==='Everything looks fine.','everything healthy: all 12 steps pass ('+all.map(r=>r.t).join(', ')+')');
  ok(row('Sign-in').x==='Signed in as Ali.'&&row('Scheduled jobs').x==='The daily, weekly and monthly jobs are installed.'&&row('Backup').x==='Last backup today.'&&row('Email').x==='90 emails can still be sent today.'&&row('Nothing is waiting to sync.')===undefined&&row('Waiting entries').x==='Nothing is waiting to sync.','the details: signed in, jobs, last backup, email left, queue');

  // ---- each failure explained
  S.ping={mode:'reject'}; await run(); ok(row('Google script').s==='bad'&&row('Google script').x.includes('could not be reached')&&row('Google script').x.includes('access is set to Anyone')&&row('Script version').s==='skip'&&row('Sign-in').s==='skip','the script cannot be reached (usually the access setting): says so, and skips the rest');
  S.ping={mode:'page'}; await run(); ok(row('Google script').s==='bad'&&row('Google script').x.includes('web page instead of data'),'Google answers with a web page instead of data');
  S.ping={mode:'abort'}; await run(); ok(row('Google script').x==='The script did not answer in time. Try again in a minute.','no answer in time');
  S.ping={mode:'ok',version:''}; await run(); ok(row('Script version').s==='bad'&&row('Script version').x.includes('older than this app (version unknown)')&&row('Script version').x.includes('Paste the latest Code.gs'),'a script with no version is too old: says what to do');
  S.ping={mode:'ok',version:'2.8'}; await run(); ok(row('Script version').x.includes('(version 2.8)'),'an older version number is named');
  S.ping={mode:'ok',version:'2.21'}; await run(); ok(row('Script version').s==='ok','2.21 counts as newer than 2.20 (numbers, not text)');
  S.ping={mode:'ok',version:'2.9'}; await run(); ok(row('Script version').s==='bad'&&row('Script version').x.includes('(version 2.9)'),'2.9 is older than 2.20 even though 9 is more than 1 as text');
  S.ping={mode:'ok',version:'2.20'};
  S.health=()=>({ok:false,error:'Unknown action'}); await run(); ok(row('Sign-in').s==='bad'&&row('Sign-in').x.includes('older than this app'),'a deployment that does not know the health check is an old version');
  S.health=()=>({ok:false,error:'Not authorised'}); await run(); ok(row('Sign-in').s==='bad'&&row('Sign-in').x.includes('not signed in, or it was removed'),'a phone the script no longer accepts');
  S.health=()=>({ok:false,error:'Locked'}); await run(); ok(row('Sign-in').s==='bad','another error from the script is shown as a problem');
  S.health=()=>Object.assign(okHealth(),{triggers:Object.assign({},allTriggers,{runBackup:false,sendWeeklySummary:false})}); await run();
  ok(row('Scheduled jobs').s==='warn'&&row('Scheduled jobs').x==='Not installed: weekly email, weekly backup. In the sheet use Expense Tracker > Install the scheduled emails and reminders.','missing scheduled jobs are named in plain words');
  S.health=()=>Object.assign(okHealth(),{lastBackup:null}); await run(); ok(row('Backup').s==='warn'&&row('Backup').x.includes('No backup has run yet'),'no backup yet');
  S.health=()=>Object.assign(okHealth(),{lastBackup:{at:new Date().toISOString(),ok:false,error:'Drive is not available'}}); await run(); ok(row('Backup').s==='bad'&&row('Backup').x==='The last backup failed: Drive is not available','a failed backup shows the reason');
  S.health=()=>Object.assign(okHealth(),{lastBackup:{at:new Date(Date.now()-12*864e5).toISOString(),ok:true,name:'x'}}); await run(); ok(row('Backup').s==='warn'&&row('Backup').x.startsWith('The last backup was 12 days ago.'),'a backup older than 10 days is a warning');
  S.health=()=>Object.assign(okHealth(),{lastBackup:{at:new Date(Date.now()-3*864e5).toISOString(),ok:true,name:'x'}}); await run(); ok(row('Backup').s==='ok'&&row('Backup').x==='Last backup 3 days ago.','a recent one is fine ("3 days ago")');
  S.health=()=>Object.assign(okHealth(),{emailQuota:5}); await run(); ok(row('Email').s==='warn'&&row('Email').x==='Only 5 emails can still be sent today.','few emails left');
  S.health=()=>Object.assign(okHealth(),{missingTabs:['Funds','Audit']}); await run(); ok(row('Sheet tabs').s==='bad'&&row('Sheet tabs').x==='Missing tabs: Funds, Audit. Run setup() in Apps Script.','missing sheet tabs');
  S.health=()=>Object.assign(okHealth(),{payments:{entriesNotInList:9,modes:['Cash','Easypaisa']}}); await run();
  ok(row('Payment modes').s==='warn'&&row('Payment modes').x==='9 entries use a payment mode that is not in your list (Cash, Easypaisa), so the reports cannot group them. In the sheet use Expense Tracker > Fix older payment names.'&&$('diagSummary').textContent==='It works, but look at the items marked with !.','payment names that are not in the list are a warning that names them and says which menu item fixes it');
  S.health=()=>{const h=okHealth(); delete h.payments; return h;}; await run(); ok(row('Payment modes')===undefined&&rows().length===11,'a script that is not new enough to send the count: no line, nothing broken');
  S.health=null;
  // entries waiting, and entries that failed
  S.offline=true; $('diagBack').click(); $('amount').value='10'; $('save').click(); await sleep(300); await open(); 
  ok(row('Internet').s==='bad'&&row('Internet').x.includes('offline')&&row('Google script').s==='skip'&&row('Waiting entries').s==='warn'&&row('Waiting entries').x==='1 waiting to sync.','offline: the phone is offline, the script is skipped, one entry is waiting');
  S.offline=false; S.saveErr='Invalid amount'; w.dispatchEvent(new w.Event('online')); await until(async()=>(await w.Core.qAll()).some(e=>e.failed)); await run();
  ok(row('Waiting entries').s==='bad'&&row('Waiting entries').x.startsWith('1 could not be saved.'),'an entry the script refused is flagged as a problem'); S.saveErr=null;

  // ---- the report
  await run(); const rpt0=null;
  $('diagCopy').click(); await sleep(60);
  ok(!$('diagText').hidden&&$('diagText').value.startsWith('Expense tracker connection report')&&$('diagMsg').textContent==='Press and hold the text below to copy it.','without clipboard access the report is shown in a box to copy');
  const rep=$('diagText').value;
  ok(rep.includes('[OK] Google script: The script answered (version 2.20).')&&rep.includes('[PROBLEM] Waiting entries')&&rep.includes('App '+/APP_VERSION = '([\d.]+)'/.exec(fs.readFileSync(path.join(ROOT,'offline-app','app.js'),'utf8'))[1]),'the report lists every step with OK / PROBLEM / CHECK');
  ok(!rep.includes('AKX')&&rep.includes('/macros/s/...id.../exec')&&!rep.includes('TOKEN'),'the script id and the sign-in key are not in the report');
  w.close();
  const clip={}; dom=mkDom('https://app.example/expenses/',idb,{clipboard:clip}); w=dom.window; d=w.document; $=id=>d.getElementById(id);
  await until(()=>shown()==='setup'||shown()==='lock'||shown()==='activate'); await open(); $('diagCopy').click(); await sleep(80);
  ok($('diagMsg').textContent==='Copied. You can paste it into a message.'&&$('diagText').hidden&&clip.text&&clip.text.startsWith('Expense tracker connection report'),'with clipboard access the report is copied directly');

  // ---- Urdu, with the screen open
  $('langBtn').click(); await sleep(250);
  ok(!$('diag').hidden&&d.querySelector('#diag h2').textContent==='کنکشن چیک کریں'&&$('diagLink').textContent==='کنکشن چیک کریں'&&d.documentElement.dir==='rtl','switching language keeps the check open and translates it');
  ok(row('کنکشن چیک کریں')===undefined&&rows().some(r=>r.t==='آپ کا لنک')&&rows().some(r=>r.t==='انٹرنیٹ'),'the step names are in Urdu: '+rows().map(r=>r.t).join(' | '));
  ok($('diagSummary').textContent.includes('مسئلہ'),'the summary is in Urdu: '+$('diagSummary').textContent);
  ok(/Check connection|کنکشن چیک کریں/.test(w.I18N.STR.en['cfg.unreachable'])&&w.I18N.STR.ur['cfg.unreachable'].includes('کنکشن چیک کریں')&&w.I18N.STR.en['otp.unreach.long'].includes('Check connection')&&w.I18N.STR.ur['otp.unreach.long'].includes('کنکشن چیک کریں'),'the "could not reach your Google script" messages now point to the check, in both languages');
  $('diagBack').click(); ok($('diag').hidden&&shown()!==undefined,'Back works in Urdu too');

  // ---- every text exists in both languages
  const keysIn=(txt,re)=>{const s=new Set();let m;while((m=re.exec(txt)))s.add(m[1]);return s;};
  const used=new Set([...keysIn(appjs,/\bt\('([A-Za-z0-9_.]+)'/g),...keysIn(indexHtml,/data-i18n(?:-html|-ph)?="([^"]+)"/g)].filter(k=>!k.endsWith('.')));
  [...keysIn(appjs,/\btn\('([A-Za-z0-9_.]+)'/g)].forEach(k=>{used.add(k+'.one');used.add(k+'.other');});
  ['diag.mail.ok','diag.mail.low','diag.job.runRecurring','diag.job.checkFundReminders','diag.job.sendWeeklySummary','diag.job.sendMonthlySummary','diag.job.runBackup'].forEach(k=>used.add(k));
  const EN=w.I18N.STR.en, UR=w.I18N.STR.ur; const miss=[...used].filter(k=>EN[k]===undefined||UR[k]===undefined);
  ok(miss.length===0,'every text the app uses exists in English and Urdu ('+used.size+' keys)'+(miss.length?' MISSING '+miss:''));
  const ph=s=>(s.match(/\{(\w+)\}/g)||[]).sort().join(); ok(Object.keys(EN).every(k=>UR[k]===undefined||ph(EN[k])===ph(UR[k])),'placeholders match between the two languages');
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed'); process.exit(0);
})();
