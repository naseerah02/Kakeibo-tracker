// App test: step 2: the Add screen (amount first, More details fold, sticky Save) and the sign-in screens (six code boxes, icons).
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
  let dom=mkDom(link,idb); let V=view(dom); let {w,d,$}=V;

  // =============== sign-in screens ===============
  await until(()=>V.shown()==='activate');
  ok(d.querySelectorAll('#activate .aicon svg').length===1&&d.querySelectorAll('#pinSet .aicon svg').length===1&&d.querySelectorAll('#setup .aicon svg').length===1,'the setup, code and PIN screens each have an icon');
  ok($('otpBoxes').children.length===6,'six boxes for the emailed code');
  $('otpSend').click(); await until(()=>!$('otpBox').hidden);
  $('otpCode').value='12'; $('otpCode').dispatchEvent(new w.Event('input'));
  ok([...$('otpBoxes').children].map(i=>i.textContent).join('')==='12','typing fills the boxes: '+[...$('otpBoxes').children].map(i=>i.textContent||'_').join(''));
  $('otpCode').value='123456'; $('otpCode').dispatchEvent(new w.Event('input')); await until(()=>V.shown()==='pinSet');
  ok(V.shown()==='pinSet'&&[...$('otpBoxes').children].every(i=>i.textContent===''),'six digits verify straight away, and the boxes are cleared afterwards');
  $('pin1').value='4821'; $('pin2').value='4821'; $('pinSave').click(); await until(()=>V.shown()==='main'); await until(()=>$('category').options.length===4);

  // =============== Add screen layout ===============
  const det=$('moreDetails'), inside=id=>det.contains($(id)), order=ids=>ids.map(id=>$(id).compareDocumentPosition($(ids[0]))); 
  ok(['type','payment','date','time','rcBtn','device','payNote'].every(inside),'More details holds Kakeibo type, payment mode, date, time, receipt photo and device');
  ok(['amount','category','remarks','save','micBtn','smsBtn'].every(id=>!inside(id)),'amount, category, remarks, Save and the Speak / SMS buttons stay on top');
  const pos=id=>[...d.querySelectorAll('#tabAdd *')].indexOf($(id));
  ok(pos('amount')<pos('category')&&pos('category')<pos('remarks')&&pos('remarks')<pos('moreDetails')&&pos('moreDetails')<pos('save'),'order: amount, category, remarks, More details, Save');
  ok(!det.open,'More details starts closed');
  ok(/#save\s*\{[^}]*position:\s*sticky/.test(indexHtml),'Save sticks above the bottom bar');
  ok($('moreSum').textContent.includes('Cash')||$('moreSum').textContent.length>0,'the closed fold still says what is chosen: '+$('moreSum').textContent);
  $('payment').value='Easypaisa'; $('payment').dispatchEvent(new w.Event('change'));
  ok($('moreSum').textContent.includes('Easypaisa'),'changing the payment mode updates that line: '+$('moreSum').textContent);
  $('date').value='2026-01-05'; $('date').dispatchEvent(new w.Event('change'));
  ok($('moreSum').textContent.includes('2026-01-05'),'a date other than today is shown too: '+$('moreSum').textContent);
  $('date').value=today; $('date').dispatchEvent(new w.Event('change')); ok(!$('moreSum').textContent.includes(today),'today is not repeated');

  // =============== saving still works ===============
  $('category').value='Groceries 🛒'; $('category').dispatchEvent(new w.Event('change')); $('amount').value='350'; $('amount').dispatchEvent(new w.Event('input')); $('remarks').value='Vegetables';
  S.posts.length=0; $('save').click(); await until(()=>S.posts.length===1);
  const b=S.posts[0]||{}; ok(b.amount===350&&b.category==='Groceries 🛒'&&b.payment==='Easypaisa'&&b.remarks==='Vegetables','a save sends amount, category, the payment mode from the fold and the remarks');

  // =============== editing opens the fold ===============
  ok(/#banner:not\(\.over\):not\(\.warn\)/.test(indexHtml),'the budget banner is styled as the summary card (but warnings keep their colours)');
  const src=fs.readFileSync(dir+'app.js','utf8'); ok(/if \(editing\) \$\('moreDetails'\)\.open = true/.test(src),'an entry being edited opens More details');
  const i18nSrc=fs.readFileSync(dir+'i18n.js','utf8'); ok((i18nSrc.match(/'f\.more'/g)||[]).length===2,'"More details" exists in English and Urdu');
  w.close();
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
  process.exit(results.every(Boolean)?0:1);
})();
