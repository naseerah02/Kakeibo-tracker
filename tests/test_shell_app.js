// App test: the step 1 shell: Teal theme, bottom bar, More menu, and the fingerprint-first lock screen.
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
  const tabs=[...d.querySelectorAll('.tabs .tab')], keys=tabs.map(b=>b.getAttribute('data-tab'));
  const label=k=>(d.querySelector('.tab[data-tab='+k+'] span')||{}).textContent;

  // =============== bottom bar ===============
  ok(keys.join()==='add,history,month,funds,reflect,more','the bar has Add, History, Reports, Funds, More (Reflect stays in the page for the More menu): '+keys);
  ok(label('add')==='Add'&&label('history')==='History'&&label('month')==='Reports'&&label('funds')==='Funds'&&label('more')==='More','English labels');
  ok(tabs.slice(0,4).concat(tabs[5]).every(b=>b.querySelector('svg')),'each visible item has an icon');
  ok(d.body.classList.contains('in-main')&&d.querySelector('.tab[data-tab=add]').classList.contains('on'),'on the main screen the footer links are tucked away and Add is selected');
  ok(/\.tab\[data-tab="reflect"\]\s*\{\s*display:\s*none/.test(indexHtml),'the Reflect button is hidden in the bar by CSS');
  ok(indexHtml.includes('content="#085041"')&&/"theme_color":\s*"#085041"/.test(fs.readFileSync(dir+'manifest.webmanifest','utf8')),'the Teal theme colour is set on the page and in the manifest');
  ok($('tabHistory').hidden&&(d.querySelector('[data-tab=history]').click(),!$('tabHistory').hidden),'tapping History opens it');
  d.querySelector('[data-tab=add]').click();

  // =============== More menu ===============
  ok($('moreSheet').hidden,'the More sheet is closed at first');
  d.querySelector('[data-tab=more]').click();
  const mi=()=>[...d.querySelectorAll('#moreGrid [data-more]')].map(b=>b.getAttribute('data-more'));
  ok(!$('moreSheet').hidden&&['reflect','f:__loans','f:__bills','f:__transfer','f:__zakat','langBtn','lockNow','diagLink','resetLink'].every(k=>mi().includes(k)),'More lists Reflect, Loans, Bills, Move money, Zakat, language, Lock, Check connection, Reset: '+mi());
  ok(mi().includes('bioToggle'),'and the fingerprint option when the phone supports it');
  ok(d.querySelector('#moreGrid .mi.danger [data-more]')===null&&d.querySelector('#moreGrid [data-more=resetLink]').classList.contains('danger'),'Reset this app is drawn as a danger item');
  d.querySelector('[data-moreclose]').click(); ok($('moreSheet').hidden,'Close shuts it');
  d.querySelector('[data-tab=more]').click(); $('moreSheet').dispatchEvent(new w.MouseEvent('click',{bubbles:true})); ok($('moreSheet').hidden,'tapping outside the sheet shuts it');
  d.querySelector('[data-tab=more]').click(); d.querySelector('[data-more="f:__loans"]').click(); await until(()=>!$('tabFunds').hidden);
  ok($('moreSheet').hidden&&!$('tabFunds').hidden&&$('fsPick').value==='__loans','Loans opens the Funds tab on the Loans screen');
  d.querySelector('[data-tab=more]').click(); d.querySelector('[data-more="f:__zakat"]').click(); await until(()=>$('fsPick').value==='__zakat');
  ok($('fsPick').value==='__zakat'&&!$('zkBody').hidden,'Zakat opens the calculator');
  d.querySelector('[data-tab=more]').click(); d.querySelector('[data-more="f:__transfer"]').click(); await until(()=>$('fsPick').value==='__transfer');
  ok($('fsPick').value==='__transfer','Move money opens the transfer screen');
  d.querySelector('[data-tab=more]').click(); d.querySelector('[data-more=reflect]').click();
  ok(!$('tabReflect').hidden&&d.querySelector('.tab[data-tab=more]').classList.contains('on'),'Reflect opens, and More is the highlighted item in the bar');
  d.querySelector('[data-tab=add]').click();

  // =============== Urdu ===============
  d.querySelector('[data-tab=more]').click(); d.querySelector('[data-more=langBtn]').click(); await sleep(150);
  ok(label('more')==='مزید'&&label('add')!==''&&d.documentElement.dir==='rtl','in Urdu the bar is translated and the page is right-to-left: '+label('more'));
  d.querySelector('[data-tab=more]').click(); ok(d.querySelector('#moreGrid .mi span')&&/[\u0600-\u06FF]/.test(d.querySelector('#moreGrid .mi span').textContent),'the More items are in Urdu');
  d.querySelector('[data-moreclose]').click();
  d.querySelector('[data-tab=more]').click(); d.querySelector('[data-more=langBtn]').click(); await sleep(150); ok(label('more')==='More','and back to English');

  // =============== lock screen: fingerprint first ===============
  d.querySelector('[data-tab=more]').click(); d.querySelector('[data-more=bioToggle]').click(); await until(()=>$('bioToggle').textContent==='Turn off fingerprint');
  S.bioFail=true; S.bioGets.length=0;
  d.querySelector('[data-tab=more]').click(); d.querySelector('[data-more=lockNow]').click();
  ok(V.shown()==='lock'&&$('pinWrap').classList.contains('collapsed')&&!$('pinToggle').hidden&&!$('bioBtn').hidden,'with a fingerprint set up, the lock shows the fingerprint button and tucks the PIN box away');
  await until(()=>!$('pinWrap').classList.contains('collapsed'),3000);
  ok(!$('pinWrap').classList.contains('collapsed')&&$('pinToggle').hidden&&$('bioMsg').textContent.includes('Enter your PIN'),'when the fingerprint is not recognised, the PIN box opens by itself and says so');
  $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>V.shown()==='main'); ok(V.shown()==='main','the PIN still unlocks');
  S.bioFail=false; S.bioGets.length=0;
  d.querySelector('[data-tab=more]').click(); d.querySelector('[data-more=lockNow]').click();
  ok($('pinWrap').classList.contains('collapsed'),'locked again: PIN box tucked away'); $('pinToggle').click();
  ok(!$('pinWrap').classList.contains('collapsed')&&$('pinToggle').hidden,'"Use PIN instead" opens the PIN box'); await sleep(600);
  // after the prompt succeeds the app opens; lock with fingerprint off
  await until(()=>V.shown()==='main'); d.querySelector('[data-tab=more]').click(); d.querySelector('[data-more=bioToggle]').click(); await until(()=>$('bioToggle').textContent==='Turn on fingerprint');
  d.querySelector('[data-tab=more]').click(); d.querySelector('[data-more=lockNow]').click();
  ok(V.shown()==='lock'&&!$('pinWrap').classList.contains('collapsed')&&$('pinToggle').hidden&&$('bioBtn').hidden,'with no fingerprint, the PIN box is simply there');
  $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>V.shown()==='main');

  // =============== text and version ===============
  const i18nSrc=fs.readFileSync(dir+'i18n.js','utf8');
  ok((i18nSrc.match(/'tab\.more'/g)||[]).length===2&&(i18nSrc.match(/'lock\.pin'/g)||[]).length===2&&(i18nSrc.match(/'more\.close'/g)||[]).length===2,'the three new texts exist in English and Urdu');
  ok(/expense-app-v(2[4-9]|[3-9]\d)/.test(fs.readFileSync(dir+'sw.js','utf8')),'the service worker cache name was bumped (v24 or later)');
  ok(/APP_VERSION = '(2\.2[2-9]|2\.[3-9]\d)'/.test(appjs),'the app version is 2.22 or later');
  w.close();
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
  process.exit(results.every(Boolean)?0:1);
})();
