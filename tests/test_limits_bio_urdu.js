// App test: category limits, the fingerprint lock, and the Urdu interface (with a check that every text has a translation).
const {JSDOM}=require('jsdom'); const fs=require('fs'), path=require('path'); const FDB=require('fake-indexeddb'); const {webcrypto}=require('crypto');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..'); const dir=path.join(ROOT,'offline-app')+path.sep;
const core=fs.readFileSync(dir+'core.js','utf8'), appjs=fs.readFileSync(dir+'app.js','utf8'), i18n=fs.readFileSync(dir+'i18n.js','utf8'), indexHtml=fs.readFileSync(dir+'index.html','utf8');
const html=indexHtml.replace('<script src="export.js"></script>','<script>'+fs.readFileSync(dir+'export.js','utf8')+'</script>').replace('<script src="voice.js"></script>','<script>'+fs.readFileSync(dir+'voice.js','utf8')+'</script>').replace('<script src="i18n.js"></script>','<script>'+i18n+'</script>').replace('<script src="core.js"></script>','<script>'+core+'</script>').replace('<script src="app.js"></script>','<script>'+appjs+'</script>');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=3000){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true;}catch(e){}await sleep(25);}return false;}
const pad=n=>String(n).padStart(2,'0'); const now=new Date();
const today=now.getFullYear()+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate());
const ym=today.slice(0,7), wk=Math.floor((now.getDate()-1)/7)+1;
const API='https://script.google.com/macros/s/AKX/exec';
const S={offline:false,tokens:new Set(),n:0,posts:[],hasPlan:true,weekLeft:7000,monthLeft:35000,weekAllowance:9000,free:40000,
  limits:[{category:'Food & Dining 🍔',limit:10000,spent:2000},{category:'Groceries 🛒',limit:5000,spent:4500}],
  bioGets:[],bioFail:false,bioCreate:null,saveMode:'ok',summaryLabel:'October 2026'};
const budget=()=>S.hasPlan?{hasPlan:true,ym,week:wk,weekLeft:S.weekLeft,monthLeft:S.monthLeft,free:S.free,weekAllowance:S.weekAllowance,limits:S.limits}:{hasPlan:false,ym,limits:S.limits};
function server(b){
  if(b.action==='otp_request') return {ok:true};
  if(b.action==='otp_verify'){ if(b.code==='123456'){const t='TOKEN-'+(++S.n)+'-'.padEnd(30,'x'); S.tokens.add(t); return {ok:true,token:t,person:'Ali'};} return {ok:false,error:'That code is not correct or has expired.'}; }
  if(!S.tokens.has(b.token)) return {ok:false,error:'Not authorised'};
  switch(b.action||'save'){
    case 'config': return {ok:true,person:'Ali',currency:'PKR',categories:['Groceries 🛒','Food & Dining 🍔','Rent & Bills 🏠','Zakat 🤲'],
      types:{'Groceries 🛒':'Needs','Food & Dining 🍔':'Wants','Rent & Bills 🏠':'Needs','Zakat 🤲':'Savings'},fixed:['Rent & Bills 🏠'],
      kakeiboTypes:['Needs','Wants','Culture','Extra','Savings'],payments:['Cash','Easypaisa'],lockSeconds:60,warnAt:80,
      funds:[{name:'Zakat',category:'Zakat 🤲'}],fundTargets:[],budget:budget()};
    case 'save': S.posts.push(b);
      if(S.saveMode==='invalid') return {ok:false,error:'Invalid amount'};
      if(b.type!=='Savings'){ S.limits.forEach(l=>{ if(l.category===b.category) l.spent+=b.amount; }); if(b.category!=='Rent & Bills 🏠'){S.weekLeft-=b.amount;S.monthLeft-=b.amount;} }
      return {ok:true,type:b.type,fixed:false,saving:b.type==='Savings',budget:budget()};
    case 'recent': return {ok:true,entries:[]};
    case 'summary': { const stats={period:b.period,label:b.detail?S.summaryLabel:(b.period==='week'?'Week 4 (Oct 22-28)':'October 2026'),spent:5250,allowance:40000,remaining:34750,byType:{Needs:3000,Wants:1750,Culture:500,Extra:0},top:[{category:'Groceries 🛒',amount:3000}],hasPlan:true,income:100000,goal:20000,leftAfterSpending:54750,fixedPaid:0,savingsPaid:0,count:12};
      if(b.detail){ stats.byCategory=[{category:'Groceries 🛒',amount:3000}]; stats.daily=[{d:1,spent:100},{d:2,spent:0}]; stats.weeks=[{label:'1-7',spent:1000,allowance:9032}]; }
      return {ok:true,stats,prev:{label:'September 2026',spent:4000},funds:[],targets:[],limits:b.detail?S.limits:undefined}; }
    case 'reflect': return {ok:true};
  }
  return {ok:false,error:'Unknown action'};
}
const mockFetch=(url,opts)=>S.offline?Promise.reject(new TypeError('Failed to fetch')):Promise.resolve({text:()=>Promise.resolve(JSON.stringify(server(JSON.parse(opts.body))))});
function mkDom(url,idb,o={}){
  return new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
    w.fetch=mockFetch; w.indexedDB=idb; w.IDBKeyRange=FDB.IDBKeyRange; w.confirm=()=>true; w.prompt=()=>'Tea';
    Object.defineProperty(w,'crypto',{value:webcrypto,configurable:true}); w.TextEncoder=TextEncoder; w.Uint8Array=Uint8Array;
    Object.defineProperty(w.navigator,'onLine',{get:()=>!S.offline,configurable:true});
    Object.defineProperty(w.navigator,'language',{get:()=>o.lang||'en-US',configurable:true});
    if(o.bio!==false){
      w.PublicKeyCredential={isUserVerifyingPlatformAuthenticatorAvailable:async()=>o.bioAvail!==false};
      Object.defineProperty(w.navigator,'credentials',{configurable:true,value:{
        create:async(opt)=>{S.bioCreate=opt;return {rawId:new Uint8Array([9,8,7]).buffer};},
        get:async(opt)=>{S.bioGets.push(opt); if(S.bioFail) throw new Error('NotAllowedError'); return {id:'x'};}}});
    } }});
}
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};
const view=dom=>{const w=dom.window,d=w.document,$=id=>d.getElementById(id);return {w,d,$,shown:()=>['setup','activate','pinSet','lock','main'].filter(n=>!$(n).hidden)[0]};};
async function signIn(v){ await until(()=>v.shown()==='activate'); v.$('otpSend').click(); await until(()=>!v.$('otpBox').hidden); v.$('otpCode').value='123456'; v.$('otpVerify').click(); await until(()=>v.shown()==='pinSet');
  v.$('pin1').value='4821'; v.$('pin2').value='4821'; v.$('pinSave').click(); await until(()=>v.shown()==='main'); await until(()=>v.$('category').options.length===4); }
(async()=>{
  const idb=new FDB.IDBFactory(); const link='https://app.example/expenses/?api='+encodeURIComponent(API)+'&person=Ali';
  let dom=mkDom(link,idb); let V=view(dom); let {w,d,$}=V; await signIn(V);
  const refreshCfg=async()=>{ $('syncBtn').click(); await sleep(250); };
  const note=()=>$('limitNote'), ntxt=()=>$('limitNote').textContent.replace(/\s+/g,' ').trim();

  // =============== category limits ===============
  ok(!note().hidden&&ntxt().includes('Groceries 🛒: 90% of its PKR 5,000 monthly limit used')&&note().className==='banner warn','a category at 90% of its limit: amber note ('+ntxt()+')');
  ok(!ntxt().includes('Food'),'a category at 20% is not mentioned');
  S.limits[0].spent=12000; S.limits[1].spent=5200; await refreshCfg();
  ok(note().className==='banner over'&&ntxt().includes('Food & Dining 🍔: over its PKR 10,000 monthly limit by PKR 2,000')&&ntxt().includes('over its PKR 5,000 monthly limit by PKR 200'),'over the limit: red note, worst first ('+ntxt()+')');
  S.limits[0].spent=2000; S.limits[1].spent=1000; await refreshCfg(); ok(note().hidden,'all below the warning level: no note');
  S.hasPlan=false; S.limits[1].spent=4600; await refreshCfg();
  ok($('banner').hidden&&!note().hidden&&ntxt().includes('92%'),'limits work without a plan (the budget banner is hidden, the limit note is not)'); S.hasPlan=true; S.limits[1].spent=1000; await refreshCfg();
  $('category').value='Food & Dining 🍔'; $('category').dispatchEvent(new w.Event('change'));
  $('amount').value='1,000'; $('amount').dispatchEvent(new w.Event('input'));
  ok($('preview').textContent.includes('Food & Dining 🍔: PKR 7,000 left of its PKR 10,000 limit')&&$('preview').textContent.includes('After this: week'),'preview shows the limit left next to the week and month ('+$('preview').textContent+')');
  $('amount').value='6,500'; $('amount').dispatchEvent(new w.Event('input')); ok($('preview').className==='warn','85% of the limit: amber preview');
  $('amount').value='8,500'; $('amount').dispatchEvent(new w.Event('input')); ok($('preview').className==='err'&&$('preview').textContent.includes('over its PKR 10,000 limit by PKR 500'),'over the limit: red preview');
  $('category').value='Rent & Bills 🏠'; $('category').dispatchEvent(new w.Event('change')); ok($('preview').hidden,'a category without a limit, and fixed: no preview');
  $('category').value='Zakat 🤲'; $('category').dispatchEvent(new w.Event('change')); ok($('preview').hidden,'a Savings entry: no limit preview');
  S.offline=true; $('category').value='Food & Dining 🍔'; $('category').dispatchEvent(new w.Event('change')); $('amount').value='7,500'; $('save').click(); await sleep(250);
  ok(!note().hidden&&ntxt().includes('Food & Dining 🍔: 95% of its PKR 10,000'),'an entry waiting to sync counts towards the limit: '+ntxt());
  S.offline=false; w.dispatchEvent(new w.Event('online')); await until(()=>$('status').textContent.includes('Synced'));
  ok($('after').textContent.includes('Food & Dining 🍔: 9'),'after saving, the limit warning for that category appears under the button: '+$('after').textContent);
  S.limits[1].spent=5300; d.querySelector('[data-tab=month]').click(); await until(()=>$('monBody').textContent.includes('Category limits'));
  const mb=$('monBody').innerHTML, mt=$('monBody').textContent;
  ok(mt.includes('Category limits')&&mt.includes('9,500 / 10,000')&&mt.includes('5,300 / 5,000'),'Reports tab lists each limit with spent / limit ('+(mt.match(/\d[\d,]* \/ [\d,]+/g)||[]).join(', ')+')');
  ok(mb.includes('var(--err)')&&mb.includes('var(--warn)'),'amber for close, red for over');
  d.querySelector('[data-tab=add]').click();

  // =============== fingerprint ===============
  ok(!$('bioToggle').hidden&&$('bioToggle').textContent==='Turn on fingerprint','the fingerprint option is offered when the phone supports it');
  $('bioToggle').click(); await until(()=>$('bioToggle').textContent==='Turn off fingerprint');
  const co=S.bioCreate&&S.bioCreate.publicKey;
  ok(co&&co.authenticatorSelection.authenticatorAttachment==='platform'&&co.authenticatorSelection.userVerification==='required'&&co.rp.id==='app.example'&&co.attestation==='none','turning it on asks the phone to enrol a platform credential that requires user verification');
  ok((await w.Core.kvGet('bio')).id==='CQgH','the credential id is stored on the phone (base64url of 9,8,7)');
  ok($('status').textContent.includes('Fingerprint is on'),'confirmation: '+$('status').textContent);
  w.close();
  S.bioGets.length=0; dom=mkDom('https://app.example/expenses/',idb); V=view(dom); ({w,d,$}=V);
  await until(()=>V.shown()==='main',4000);
  const g=S.bioGets[0]&&S.bioGets[0].publicKey;
  ok(V.shown()==='main'&&g&&g.rpId==='app.example'&&g.userVerification==='required'&&Array.from(g.allowCredentials[0].id).join()==='9,8,7','reopening asks for the fingerprint first and opens without typing the PIN');
  w.close(); S.bioGets.length=0; S.bioFail=true; dom=mkDom('https://app.example/expenses/',idb); V=view(dom); ({w,d,$}=V);
  await until(()=>V.shown()==='lock'); await until(()=>$('bioMsg').textContent.length>0,2000);
  ok(V.shown()==='lock'&&$('bioMsg').textContent.includes('Enter your PIN')&&!$('bioBtn').hidden,'fingerprint not recognised: stays locked, says to use the PIN, offers the button');
  $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>V.shown()==='main'); ok(V.shown()==='main','the PIN still works');
  $('lockNow').click(); S.bioFail=false; S.bioGets.length=0; $('bioBtn').click(); await until(()=>V.shown()==='main'); ok(V.shown()==='main'&&S.bioGets.length>=1,'the fingerprint button unlocks once the phone accepts it');
  ok((await w.Core.kvGet('pin')).fails===0,'fingerprint failures do not count as wrong PINs');
  $('bioToggle').click(); await until(()=>$('bioToggle').textContent==='Turn on fingerprint'); ok((await w.Core.kvGet('bio'))===undefined,'turning it off removes it');
  w.close(); S.bioGets.length=0; dom=mkDom('https://app.example/expenses/',idb); V=view(dom); ({w,d,$}=V); await until(()=>V.shown()==='lock'); await sleep(700);
  ok(V.shown()==='lock'&&S.bioGets.length===0&&$('bioBtn').hidden,'with it off, the PIN is the only way and no prompt appears');
  $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>V.shown()==='main'); $('bioToggle').click(); await until(()=>$('bioToggle').textContent==='Turn off fingerprint');
  w.close(); S.bioGets.length=0; dom=mkDom('https://app.example/expenses/',idb,{bioAvail:false}); V=view(dom); ({w,d,$}=V); await until(()=>V.shown()==='lock'); await sleep(600);
  ok($('bioBtn').hidden&&S.bioGets.length===0,'no biometric on this phone: no button and no prompt');
  $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>V.shown()==='main'); ok($('bioToggle').hidden,'and no option to turn it on');
  w.close(); dom=mkDom('https://app.example/expenses/',idb,{bio:false}); V=view(dom); ({w,d,$}=V); await until(()=>V.shown()==='lock'); $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>V.shown()==='main');
  ok($('bioToggle').hidden,'a browser without WebAuthn: no fingerprint option');
  w.close(); dom=mkDom('https://app.example/expenses/',idb); V=view(dom); ({w,d,$}=V); S.bioFail=true; await until(()=>V.shown()==='lock');
  await w.Core.kvSet('bio',{id:'CQgH'}); $('forgotPin').click(); $('otpSend').click(); await until(()=>!$('otpBox').hidden); $('otpCode').value='123456'; $('otpVerify').click(); await until(()=>V.shown()==='pinSet');
  ok((await w.Core.kvGet('bio'))===undefined,'resetting the PIN also removes the fingerprint'); S.bioFail=false;

  // =============== Urdu ===============
  w.close();
  const idb2=new FDB.IDBFactory();
  dom=mkDom(link,idb2,{lang:'ur-PK'}); V=view(dom); ({w,d,$}=V);
  await until(()=>V.shown()==='activate');
  ok(d.documentElement.lang==='ur'&&d.documentElement.dir==='rtl'&&$('langBtn').textContent==='English','a phone set to Urdu starts in Urdu, right to left');
  ok(d.querySelector('h1').textContent==='خرچ ٹریکر'&&$('otpSend').textContent==='مجھے کوڈ ای میل کریں'&&$('who').textContent.startsWith('سائن اِن'),'sign-in screen in Urdu: '+$('who').textContent);
  $('otpSend').click(); await until(()=>!$('otpBox').hidden); ok($('otpMsg').textContent.includes('6 ہندسوں'),'the "code sent" message is in Urdu');
  $('otpCode').value='000000'; $('otpVerify').click(); await until(()=>$('otpMsg').textContent.includes('درست نہیں')); ok($('otpMsg').textContent==='یہ کوڈ درست نہیں یا اس کی مدت ختم ہو چکی ہے۔','a message from Google is translated: '+$('otpMsg').textContent);
  $('otpCode').value='123456'; $('otpVerify').click(); await until(()=>V.shown()==='pinSet');
  $('pin1').value='12'; $('pin2').value='12'; $('pinSave').click(); await sleep(60); ok($('pinSetMsg').textContent==='4 سے 6 ہندسے استعمال کریں۔','PIN message in Urdu');
  $('pin1').value='4821'; $('pin2').value='4821'; $('pinSave').click(); await until(()=>V.shown()==='main'); await until(()=>$('category').options.length===4);
  ok($('who').textContent==='Ali کے طور پر اندراج','main screen: '+$('who').textContent);
  ok(d.querySelector('[data-tab=add]').textContent==='شامل کریں'&&d.querySelector('[data-tab=history]').textContent==='ریکارڈ'&&d.querySelector('[data-tab=month]').textContent==='رپورٹس'&&d.querySelector('[data-tab=funds]').textContent==='فنڈز'&&d.querySelector('[data-tab=reflect]').textContent==='جائزہ','the five tabs are in Urdu');
  ok($('save').textContent==='ریکارڈ محفوظ کریں'&&d.querySelector('label[for=amount]').textContent.includes('رقم')&&d.querySelector('label[for=amount]').textContent.includes('PKR')&&$('remarks').placeholder.includes('راشن'),'form labels and the placeholder are in Urdu, the currency stays');
  const opts=Array.from($('type').options).map(o=>o.value+'='+o.textContent).join(' ');
  ok(opts.includes('Needs=ضروریات')&&opts.includes('Savings=بچت'),'Kakeibo types show Urdu names but keep their English values: '+opts);
  ok(Array.from($('category').options).map(o=>o.textContent).includes('Groceries 🛒'),'categories from the sheet are shown as written');
  const refreshCfg2=async()=>{ $('syncBtn').click(); await sleep(250); };
  ok($('banner').textContent.includes('ہفتہ')&&$('banner').textContent.includes('باقی')&&$('banner').textContent.includes('PKR'),'budget banner in Urdu: '+$('banner').textContent.replace(/\s+/g,' '));
  S.weekLeft=1500; await refreshCfg2(); ok($('banner').textContent.includes('اس ہفتے کی 83% حد استعمال ہو چکی'),'allowance warning in Urdu'); S.weekLeft=7000; await refreshCfg2();
  $('category').value='Food & Dining 🍔'; $('category').dispatchEvent(new w.Event('change')); $('amount').value='1,000'; $('amount').dispatchEvent(new w.Event('input'));
  ok($('preview').textContent.includes('اس کے بعد')&&$('preview').textContent.includes('حد'),'preview in Urdu: '+$('preview').textContent.slice(0,90));
  ok($('amount').value==='1,000','numbers typed in the amount stay as typed');
  $('save').click(); await until(()=>$('status').textContent.includes('ہو گیا')); ok($('status').textContent==='آپ کی شیٹ میں سنک ہو گیا ✓','status after saving: '+$('status').textContent);
  S.saveMode='invalid'; $('amount').value='10'; $('save').click(); await until(()=>$('status').textContent.includes('توجہ')); ok($('status').textContent==='1 اندراج پر توجہ درکار ہے','sync status in Urdu: '+$('status').textContent);
  ok($('qsum').textContent.includes('توجہ طلب')&&$('qlist').textContent.includes('محفوظ نہیں ہوا: رقم درست نہیں'),'the waiting list and the error from Google are in Urdu: '+$('qlist').textContent.replace(/\s+/g,' ').slice(0,100)); S.saveMode='ok';
  d.querySelector('#qlist [data-act=del]').click(); await sleep(150);
  d.querySelector('[data-tab=month]').click(); await until(()=>$('monBody').textContent.includes('کاکیبو'));
  const um=$('monBody').textContent;
  ok(um.includes('اکتوبر 2026')&&um.includes('کاکیبو تقسیم')&&um.includes('ضروریات')&&um.includes('زمرے کے لحاظ سے')&&um.includes('زمرے کی حدیں'),'Reports tab in Urdu, with the month name translated: '+um.slice(0,70));
  ok($('monBody').innerHTML.includes('aria-label="ہفتہ وار'),'chart labels are translated');
  d.querySelector('[data-tab=reflect]').click(); await until(()=>$('refStats').textContent.includes('خرچ'));
  ok($('q1l').textContent==='اس ہفتے پیسوں کے معاملے میں کیا اچھا رہا؟'&&$('refStats').textContent.includes('ہفتہ 4'),'Reflect questions and numbers in Urdu: '+$('refStats').textContent.slice(0,60));
  $('refSave').click(); await sleep(60); ok($('refStatus').textContent==='کم از کم ایک جواب لکھیں۔','Reflect message in Urdu');
  d.querySelector('[data-tab=history]').click(); await sleep(150); ok($('histNote').textContent===''&&d.querySelector('label[for=monPeriod]').textContent==='رپورٹ','History and labels in Urdu');
  $('langBtn').click(); await sleep(150);
  ok(d.documentElement.lang==='en'&&d.documentElement.dir==='ltr'&&d.querySelector('h1').textContent==='Expense Tracker'&&d.querySelector('[data-tab=add]').textContent==='Add'&&$('langBtn').textContent==='اردو','the switch returns to English and left to right');
  ok(Array.from($('type').options).map(o=>o.textContent).includes('Needs')&&(await w.Core.kvGet('lang'))==='en','type names are English again, the choice is saved');
  $('langBtn').click(); await sleep(150); ok(d.documentElement.dir==='rtl'&&$('save').textContent==='ریکارڈ محفوظ کریں','and back to Urdu');
  w.close(); dom=mkDom('https://app.example/expenses/',idb2,{lang:'en-US'}); V=view(dom); ({w,d,$}=V); await until(()=>V.shown()==='lock');
  ok(d.documentElement.dir==='rtl'&&$('lock').textContent.includes('اپنا پن درج کریں')&&$('who').textContent.startsWith('مقفل'),'the saved language wins over the phone setting, also on the lock screen: '+$('who').textContent);
  $('langBtn').click(); await sleep(100); ok($('lock').textContent.includes('Enter your PIN'),'the language can be changed from the lock screen too');

  // =============== every piece of text has a translation ===============
  const keysIn=(src,re)=>{const s=new Set();let m;while((m=re.exec(src)))s.add(m[1]);return s;};
  const used=new Set([...keysIn(appjs,/\bt\('([A-Za-z0-9_.]+)'/g),...keysIn(indexHtml,/data-i18n(?:-html|-ph)?="([^"]+)"/g)].filter(k=>!k.endsWith('.')));
  [...keysIn(appjs,/\btn\('([A-Za-z0-9_.]+)'/g)].forEach(k=>{used.add(k+'.one');used.add(k+'.other');});
  ['alert.over.week','alert.over.month','alert.near.week','alert.near.month','ref.q.w1','ref.q.w2','ref.q.w3','ref.q.m1','ref.q.m2','ref.q.m3','kind.Weekly','kind.Monthly','type.Needs','type.Wants','type.Culture','type.Extra','type.Savings','who.setup','who.activate','who.pinSet','who.lock'].forEach(k=>used.add(k));
  const EN=w.I18N.STR.en, UR=w.I18N.STR.ur;
  const missEn=[...used].filter(k=>EN[k]===undefined), missUr=[...used].filter(k=>UR[k]===undefined);
  ok(missEn.length===0&&missUr.length===0,'every text the app uses exists in English and Urdu ('+used.size+' keys)'+(missEn.length||missUr.length?' MISSING en:'+missEn+' ur:'+missUr:''));
  const ph=s=>(s.match(/\{(\w+)\}/g)||[]).sort().join();
  const mism=Object.keys(EN).filter(k=>UR[k]!==undefined&&ph(EN[k])!==ph(UR[k]));
  ok(mism.length===0,'placeholders match between the two languages'+(mism.length?' MISMATCH '+mism:''));
  const onlyEn=Object.keys(EN).filter(k=>UR[k]===undefined), onlyUr=Object.keys(UR).filter(k=>EN[k]===undefined&&!k.startsWith('err.'));   // err.* are Urdu translations of the script's own messages; English shows them as sent
  ok(onlyEn.length===0&&onlyUr.length===0,'the two languages have the same keys (apart from the translated server messages)'+(onlyEn.length||onlyUr.length?' (en only: '+onlyEn+' ur only: '+onlyUr+')':''));
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
  process.exit(0);
})();
