// App test: personal allowance (banner, preview, after-save line, report), Everyone's entries in History, and the microphone button.
const {JSDOM}=require('jsdom'); const fs=require('fs'), path=require('path'); const FDB=require('fake-indexeddb'); const {webcrypto}=require('crypto');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..'); const dir=path.join(ROOT,'offline-app')+path.sep;
const rd=f=>fs.readFileSync(dir+f,'utf8'); const core=rd('core.js'), appjs=rd('app.js'), i18n=rd('i18n.js'), voice=rd('voice.js'), indexHtml=rd('index.html');
const html=indexHtml.replace('<script src="export.js"></script>','<script>'+fs.readFileSync(dir+'export.js','utf8')+'</script>').replace('<script src="voice.js"></script>','<script>'+voice+'</script>').replace('<script src="i18n.js"></script>','<script>'+i18n+'</script>').replace('<script src="core.js"></script>','<script>'+core+'</script>').replace('<script src="app.js"></script>','<script>'+appjs+'</script>');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=3000){const t=Date.now();while(Date.now()-t<ms){try{if(await fn())return true;}catch(e){}await sleep(25);}return false;}
const pad=n=>String(n).padStart(2,'0'); const now=new Date(); const today=now.getFullYear()+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate()); const ym=today.slice(0,7);
const yest=(()=>{const d=new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()-1));return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate());})();
const API='https://script.google.com/macros/s/AKX/exec';
const CATS=['Groceries 🛒','Snacks 🍫','Transport 🚗','Rent & Bills 🏠','Zakat 🤲'];
const S={offline:false,tokens:new Set(),n:0,posts:[],hh:true,hhErr:null,spentAli:2300,calls:[],recent:[],rec:{say:'',error:null,hold:5,started:0,stopped:0,lang:'',hasSR:true}};
const allowances=()=>[{person:'Ali',allowance:5000,spent:S.spentAli,left:5000-S.spentAli,pct:Math.round(S.spentAli/50),excluded:['Groceries']},{person:'Sara',allowance:3000,spent:4000,left:-1000,pct:133,excluded:[]}];
const budget=()=>({hasPlan:false,ym,limits:[],allowances:S.noAllow?[]:allowances()});
// everyone's entries: 70, newest first
const PEOPLE=['Ali','Sara','Hamza']; const HH=[]; for(let i=0;i<70;i++){ const d=new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()-Math.floor(i/3))); HH.push({date:d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate()),time:pad(20-(i%3))+':00',person:PEOPLE[i%3],category:CATS[i%4],amount:100+i,payment:'Physical Cash (PKR)',remarks:i%5===0?'note '+i:'',type:'Wants',deposit:i===4,mine:i%3===0}); }
function server(b){
  if(b.action==='otp_request') return {ok:true};
  if(b.action==='otp_verify'){ if(b.code==='123456'){const t='TOKEN-'+(++S.n)+'-'.padEnd(30,'x'); S.tokens.add(t); return {ok:true,token:t,person:'Ali'};} return {ok:false,error:'bad'}; }
  if(!S.tokens.has(b.token)) return {ok:false,error:'Not authorised'};
  switch(b.action||'save'){
    case 'config': return Object.assign({ok:true,person:'Ali',currency:'PKR',categories:CATS,types:{'Groceries 🛒':'Needs','Snacks 🍫':'Wants','Transport 🚗':'Needs','Rent & Bills 🏠':'Needs','Zakat 🤲':'Savings'},fixed:['Rent & Bills 🏠'],kakeiboTypes:['Needs','Wants','Culture','Extra','Savings'],payments:['Physical Cash (PKR)','Telecom Wallets','IBFT'],lockSeconds:60,warnAt:80,funds:[],fundTargets:[],budget:budget()},S.hh===undefined?{}:{householdHistory:S.hh});
    case 'save': S.posts.push(b); if(b.type!=='Savings'&&b.category!=='Rent & Bills 🏠'&&b.category!=='Groceries 🛒') S.spentAli+=b.amount; return {ok:true,type:b.type,fixed:false,saving:b.type==='Savings',budget:budget()};
    case 'recent': return {ok:true,entries:S.recent};
    case 'update': return {ok:true,budget:budget()};
    case 'summary': return {ok:true,stats:{period:'month',label:'October 2026',spent:5250,allowance:40000,remaining:34750,byType:{Needs:3000,Wants:1750,Culture:500,Extra:0},top:[],hasPlan:true,income:1,goal:1,leftAfterSpending:1,count:3,byCategory:[{category:'Snacks 🍫',amount:3000}],daily:[{d:1,spent:100},{d:2,spent:0}],weeks:[{label:'1-7',spent:1000,allowance:9032}]},prev:{label:'x',spent:0},funds:[],targets:[],limits:[],allowances:allowances()};
    case 'household': { S.calls.push(b); if(S.hhErr) return {ok:false,error:S.hhErr};
      let l=HH.slice(); if(b.person) l=l.filter(e=>e.person.toLowerCase()===String(b.person).toLowerCase());
      const off=b.offset||0, lim=b.limit||30; return {ok:true,entries:l.slice(off,off+lim),total:l.length,offset:off,hasMore:off+lim<l.length,people:PEOPLE.slice().sort()}; }
  }
  return {ok:false,error:'Unknown action'};
}
const mockFetch=(url,opts)=>S.offline?Promise.reject(new TypeError('Failed to fetch')):Promise.resolve({text:()=>Promise.resolve(JSON.stringify(server(JSON.parse(opts.body))))});
function mkDom(url,idb){
  return new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
    w.fetch=mockFetch; w.indexedDB=idb; w.IDBKeyRange=FDB.IDBKeyRange; w.confirm=()=>true; w.prompt=()=>'x';
    Object.defineProperty(w,'crypto',{value:webcrypto,configurable:true}); w.TextEncoder=TextEncoder; w.Uint8Array=Uint8Array;
    Object.defineProperty(w.navigator,'onLine',{get:()=>!S.offline,configurable:true});
    if(S.rec.hasSR) w.webkitSpeechRecognition=class{
      constructor(){ this.dead=false; }
      start(){ S.rec.started++; S.rec.lang=this.lang; setTimeout(()=>{ if(this.dead)return; this.onstart&&this.onstart(); setTimeout(()=>{ if(this.dead)return;
        if(S.rec.error&&(!S.rec.errorOnly||S.rec.errorOnly===this.lang)) this.onerror&&this.onerror({error:S.rec.error}); else if(S.rec.say!==null) this.onresult&&this.onresult({results:[[{transcript:S.rec.say}]]}); this.onend&&this.onend(); },S.rec.hold); },0); }
      stop(){ S.rec.stopped++; this.dead=true; this.onerror&&this.onerror({error:'aborted'}); this.onend&&this.onend(); } };
  }});
}
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};
(async()=>{
  const idb=new FDB.IDBFactory(); let dom=mkDom('https://app.example/expenses/?api='+encodeURIComponent(API)+'&person=Ali',idb); let w=dom.window,d=w.document,$=id=>d.getElementById(id);
  const shown=()=>['setup','activate','pinSet','lock','main'].filter(n=>!$(n).hidden)[0];
  const open=async()=>{ await until(()=>shown()==='activate'); $('otpSend').click(); await until(()=>!$('otpBox').hidden); $('otpCode').value='123456'; $('otpVerify').click(); await until(()=>shown()==='pinSet'); $('pin1').value='4821'; $('pin2').value='4821'; $('pinSave').click(); await until(()=>shown()==='main'); await until(()=>$('category').options.length>0); };
  await open();
  const money=n=>'PKR '+Math.round(n).toLocaleString('en-US');
  const type=(id,v)=>{const e=$(id);e.value=v;e.dispatchEvent(new w.Event('input',{bubbles:true}));};
  const pick=(cat)=>{ $('category').value=cat; $('category').dispatchEvent(new w.Event('change',{bubbles:true})); };
  const sync=async()=>{ $('syncBtn').click(); await sleep(250); };

  // =============== personal allowance ===============
  ok(!$('allowNote').hidden&&$('allowNote').textContent==='Your allowance: PKR 2,700 left of PKR 5,000 this month'&&$('allowNote').className==='banner','the banner shows Ali\'s own allowance: PKR 2,700 left of 5,000 (not Sara\'s)');
  S.spentAli=4100; await sync(); ok($('allowNote').textContent==='Your allowance: 82% used, PKR 900 left of PKR 5,000'&&/warn/.test($('allowNote').className),'at the warning level (82%) it turns amber');
  S.spentAli=5300; await sync(); ok($('allowNote').textContent==='\u26a0 Your allowance: over by PKR 300 (allowance PKR 5,000)'&&/over/.test($('allowNote').className),'over the allowance it turns red and says by how much');
  S.spentAli=2300; await sync();
  // preview
  pick('Snacks 🍫'); type('amount','500'); ok($('preview').textContent.includes('Allowance after this: PKR 2,200 left of PKR 5,000'),'typing 500 in Snacks shows what would be left: PKR 2,200 ('+$('preview').textContent.slice(-70)+')');
  type('amount','3000'); ok($('preview').textContent.includes('Over your allowance by PKR 300 (allowance PKR 5,000)')&&$('preview').className==='err','a bigger amount shows the allowance would be passed, in red');
  pick('Groceries 🛒'); type('amount','500'); ok(!$('preview').textContent.includes('Allowance'),'a category listed as not counted (Groceries) has no allowance line');
  pick('Rent & Bills 🏠'); ok(!$('preview').textContent.includes('Allowance'),'a fixed cost (rent) has none');
  pick('Zakat 🤲'); ok(!$('preview').textContent.includes('Allowance'),'a Savings entry has none');
  // waiting entries and after-save
  pick('Snacks 🍫'); type('amount','400'); S.offline=true; $('save').click(); await sleep(250);
  ok($('allowNote').textContent==='Your allowance: PKR 2,300 left of PKR 5,000 this month','an entry waiting to sync counts straight away (2,700 - 400 = 2,300)');
  S.offline=false; w.dispatchEvent(new w.Event('online')); await until(()=>$('after').textContent.includes('Allowance')); ok($('after').textContent.includes('Allowance: PKR 2,300 left of PKR 5,000'),'after it syncs the message under the button includes the allowance: '+$('after').textContent);
  pick('Groceries 🛒'); type('amount','200'); $('save').click(); await until(()=>S.posts.length===2&&$('status').textContent.includes('Synced')); await sleep(120);
  ok(!$('after').textContent.includes('Allowance'),'saving an entry that does not count says nothing about the allowance');
  // report
  d.querySelector('[data-tab=month]').click(); await until(()=>$('monBody').textContent.includes('Personal allowances')); const mb=$('monBody').textContent.replace(/\s+/g,' ');
  ok(mb.includes('Personal allowances')&&mb.includes('Ali')&&mb.includes('2,700 / 5,000'),'the month report has a "Personal allowances" section with Ali\'s 2,700 of 5,000 (2,300 + the 400 just saved)');
  ok(mb.includes('Sara')&&mb.includes('4,000 / 3,000')&&$('monBody').innerHTML.includes('var(--err)'),'with each person\'s spending against their allowance, a person over theirs in red (Sara 4,000 / 3,000)');
  S.noAllow=true; await sync(); ok($('allowNote').hidden===true,'with no allowance for this person the banner is not shown'); S.noAllow=false; await sync();
  d.querySelector('[data-tab=add]').click();

  // =============== everyone's entries ===============
  d.querySelector('[data-tab=history]').click(); await sleep(250);
  ok(!$('histSeg').hidden&&Array.from(d.querySelectorAll('#histSeg button')).map(b=>b.textContent).join('|')==='Mine|Everyone'&&d.querySelector('#histSeg .on').textContent==='Mine'&&!$('histList').hidden&&$('histAll').hidden,'History has Mine and Everyone, starting on Mine');
  d.querySelector('#histSeg [data-hm=all]').click(); await until(()=>$('histAll').textContent.length>20); await sleep(100);
  const all=$('histAll').textContent.replace(/\s+/g,' ');
  ok($('histList').hidden&&!$('histAll').hidden&&$('histHint').textContent==="Everyone's latest entries. These are read-only: only the person who made an entry can change it."&&S.calls.length===1&&S.calls[0].offset===0&&S.calls[0].limit===30,'Everyone shows the household list and says it is read-only; the first 30 are asked for');
  const heads=Array.from(d.querySelectorAll('#histAll h3')).map(h=>h.textContent); ok(heads[0]===today&&heads.length>=10&&heads.every((h,i,a)=>i===0||a[i-1]>h),'entries are grouped under a heading for each day, newest first ('+heads.length+' days)');
  const rows=Array.from(d.querySelectorAll('#histAll .qrow')).map(r=>r.textContent.replace(/\s+/g,' ').trim()); ok(rows.length===30&&/Groceries.*· You ·.*PKR 100$/.test(rows[0])&&/· Sara ·.*PKR 101$/.test(rows[1])&&/· Hamza ·.*PKR 102$/.test(rows[2]),'each row: category, who, amount (You for your own, the name for others), category ('+rows[0]+')');
  const typeQ=async v=>{ $('histQ').value=v; $('histQ').dispatchEvent(new w.Event('input')); await sleep(60); return Array.from(d.querySelectorAll('#histAll .qrow')).map(r=>r.textContent); };
  const qs=await typeQ('sara'); ok(qs.length>0&&qs.length<30&&qs.every(x=>x.includes('Sara'))&&!$('histCount').hidden&&$('histCount').textContent.includes(String(qs.length))&&S.calls.length===1,'Everyone: searching a name lists only that person, shows the count and asks the sheet for nothing more ('+qs.length+')');
  const qa=await typeQ('>120'); ok(qa.length>0&&qa.every(x=>Number(x.match(/PKR ([\d,]+)$/)[1].replace(/,/g,''))>120),'Everyone: >120 keeps only bigger amounts');
  await typeQ('zzzz'); ok(d.querySelectorAll('#histAll .qrow').length===0&&$('histAll').textContent.includes('No entries match'),'Everyone: no match says so');
  ok((await typeQ('')).length===30&&$('histCount').hidden,'Everyone: clearing the search brings back the whole loaded list');
  ok(rows[0].includes('20:00')&&rows[0].includes('Physical Cash (PKR)')&&rows[0].includes('note 0')&&rows[4].includes('Deposit'),'with time, payment mode, remarks and a Deposit tag');
  ok(d.querySelectorAll('#histAll [data-act]').length===0&&d.querySelectorAll('#histAll button').length===0,'there are no Edit or Delete links in the household list');
  ok(Array.from($('histPerson').options).map(o=>o.textContent).join('|')==='All people|Ali|Hamza|Sara'&&!$('histPerson').hidden,'a "All people" filter lists the people');
  ok(!$('histMore').hidden,'a "Show more" button is there while there are more');
  $('histMore').click(); await until(()=>S.calls.length===2&&d.querySelectorAll('#histAll .qrow').length===60); ok(S.calls[1].offset===30&&d.querySelectorAll('#histAll .qrow').length===60,'Show more asks for the next 30 and adds them below');
  $('histMore').click(); await until(()=>d.querySelectorAll('#histAll .qrow').length===70); await sleep(80); ok(d.querySelectorAll('#histAll .qrow').length===70&&$('histMore').hidden,'the last page ends it: 70 entries and the button goes');
  $('histPerson').value='Sara'; $('histPerson').dispatchEvent(new w.Event('change')); await until(()=>S.calls.slice(-1)[0].person==='Sara'); await sleep(120);
  const sr=Array.from(d.querySelectorAll('#histAll .qrow')).map(r=>r.textContent); ok(S.calls.slice(-1)[0].offset===0&&sr.length>0&&sr.every(x=>x.includes('Sara'))&&sr.length<=30,'choosing Sara asks for hers from the start and lists only hers ('+sr.length+')');
  $('histPerson').value=''; $('histPerson').dispatchEvent(new w.Event('change')); await sleep(200);
  S.offline=true; d.querySelector('#histSeg [data-hm=mine]').click(); await sleep(150); d.querySelector('#histSeg [data-hm=all]').click(); await sleep(300);
  ok($('histAll').textContent.includes('Last loaded numbers.')&&d.querySelectorAll('#histAll .qrow').length>0,'offline, the list you saw before still shows ("Last loaded numbers")');
  $('histPerson').value='Hamza'; $('histPerson').dispatchEvent(new w.Event('change')); await sleep(300); ok($('histAll').textContent.includes("Connect to the internet to see everyone's entries"),'a filter you never opened, offline: a clear message');
  S.offline=false; $('histPerson').value=''; $('histPerson').dispatchEvent(new w.Event('change')); await sleep(300);
  d.querySelector('#histSeg [data-hm=mine]').click(); await sleep(150); ok(!$('histList').hidden&&$('histAll').hidden&&$('histPerson').hidden&&$('histHint').textContent.startsWith('Your latest entries'),'Mine brings back your own list and its hint');
  // switched off
  S.hhErr='Household history is off'; d.querySelector('#histSeg [data-hm=all]').click(); await sleep(400);
  ok($('histSeg').hidden&&!$('histList').hidden&&$('histNote').textContent==="Showing everyone's entries is switched off in your sheet (Settings, B5).",'if the sheet has switched it off, the app goes back to Mine, hides the choice and says why'); S.hhErr=null;
  // config says off / old script
  w.close(); S.hh=false; dom=mkDom('https://app.example/expenses/',idb); w=dom.window; d=w.document; $=id=>d.getElementById(id);
  await until(()=>shown()==='lock'); $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>shown()==='main'); d.querySelector('[data-tab=history]').click(); await sleep(300);
  ok($('histSeg').hidden,'when the sheet says no, the Mine / Everyone choice is not offered');
  w.close(); S.hh=undefined; dom=mkDom('https://app.example/expenses/',idb); w=dom.window; d=w.document; $=id=>d.getElementById(id);
  await until(()=>shown()==='lock'); $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>shown()==='main'); d.querySelector('[data-tab=history]').click(); await sleep(300);
  ok($('histSeg').hidden,'an older script that does not send the setting: the choice is not offered, nothing breaks');

  // =============== voice entry ===============
  w.close(); S.hh=true; S.recent=[{id:'r1',date:today,time:'10:00',category:'Transport 🚗',amount:900,payment:'Physical Cash (PKR)',remarks:'petrol',type:'Needs',device:'Android',deposit:false},{id:'r2',date:yest,time:'10:00',category:'Transport 🚗',amount:950,payment:'Physical Cash (PKR)',remarks:'petrol again',type:'Needs',device:'Android',deposit:false}];
  dom=mkDom('https://app.example/expenses/',idb); w=dom.window; d=w.document; $=id=>d.getElementById(id);
  await until(()=>shown()==='lock'); $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>shown()==='main'); await until(()=>$('category').options.length>0);
  d.querySelector('[data-tab=history]').click(); await sleep(400); d.querySelector('[data-tab=add]').click(); await sleep(100);   // loads your recent entries, which teach it your words
  const say=async(text,err)=>{ S.rec.say=text; S.rec.error=err||null; S.rec.hold=5; const before=S.rec.started; $('micBtn').click(); await until(()=>S.rec.started===before+1); await sleep(80); };
  ok(!$('voiceBar').hidden&&$('micLabel').textContent==='Speak an entry'&&$('micMsg').textContent==='','the microphone button is on the form on a phone that can do speech recognition');
  await say('spent 450 on snacks from easypaisa yesterday');
  ok(S.rec.lang==='en-PK'&&$('amount').value==='450'&&$('category').value==='Snacks 🍫'&&$('payment').value==='Telecom Wallets'&&$('date').value===yest,'speaking fills the amount, category, payment mode and date (yesterday): 450, Snacks, Telecom Wallets');
  ok($('micMsg').textContent==='Heard: "spent 450 on snacks from easypaisa yesterday". Check the fields, then save.'&&$('micMsg').className==='hint'&&S.posts.length===2,'it says what it heard and asks you to check; nothing is saved by itself');
  ok($('preview').textContent.includes('Allowance after this'),'the preview and allowance line update from what was said');
  await say('1,200 petrol cash'); ok($('amount').value==='1,200'&&$('category').value==='Transport 🚗'&&$('payment').value==='Physical Cash (PKR)'&&$('remarks').value==='Petrol','a word you have used before ("petrol", from your recent entries) picks the category; the leftover word goes to the remarks');
  await say('hello there'); ok($('micMsg').textContent.includes('I did not catch an amount. Say it again, or type it.')&&$('micMsg').className==='err'&&$('amount').value==='1,200','with no amount it says so (in red) and leaves the amount you had');
  for(const [code,text] of [['not-allowed',"The microphone is blocked. Allow it for this app in Chrome's site settings."],['no-speech','I did not hear anything. Tap the microphone and speak.'],['network','Voice entry needs an internet connection.'],['audio-capture','No microphone was found.'],['language-not-supported','This phone cannot recognise this language by voice.'],['weird','Voice entry did not work. Type the entry instead.']]){ await say('',code); ok($('micMsg').textContent===text&&$('micMsg').className==='err','the error "'+code+'": '+text); }
  S.rec.error=null; S.offline=true; const st0=S.rec.started; $('micBtn').click(); await sleep(100); ok(S.rec.started===st0&&$('micMsg').textContent==='Voice entry needs an internet connection.','offline it does not start, and says why'); S.offline=false;
  // listening, then stopping
  S.rec.say='300 snacks'; S.rec.error=null; S.rec.hold=600; const st1=S.rec.started; $('micBtn').click(); await until(()=>S.rec.started===st1+1&&$('micBtn').classList.contains('live'));
  ok($('micLabel').textContent==='Listening... tap to stop','while listening the button says so');
  const stp=S.rec.stopped; $('micBtn').click(); await sleep(100); ok(S.rec.stopped===stp+1&&!$('micBtn').classList.contains('live')&&$('micLabel').textContent==='Speak an entry'&&$('micMsg').textContent==='','tapping again stops it, with no error message');
  await sleep(700);
  // saving what was said
  S.rec.hold=5; await say('2 lakh rent ibft'); type('remarks','rent for June'); $('save').click(); await until(()=>S.posts.length===3); const sp=S.posts[2];
  ok(sp.amount===200000&&sp.category==='Rent & Bills 🏠'&&sp.payment==='IBFT','after checking, Save sends what was filled in: 200,000, Rent & Bills, IBFT');
  // Urdu
  $('langBtn').click(); await sleep(300); ok($('micLabel').textContent==='بول کر اندراج کریں','the button is in Urdu');
  await say('پانچ سو روپے راشن'); ok(S.rec.lang==='ur-PK'&&$('amount').value==='500'&&$('micMsg').textContent==='سنا: "پانچ سو روپے راشن"۔ خانے دیکھ لیں، پھر محفوظ کریں۔','in Urdu it listens for Urdu (ur-PK), reads "پانچ سو" as 500 and answers in Urdu');
  await say('',"not-allowed"); ok($('micMsg').textContent==='مائیکروفون بند ہے۔ کروم کی سائٹ سیٹنگز میں اس ایپ کے لیے اجازت دیں۔','and the error messages are in Urdu'); $('langBtn').click(); await sleep(200);
  // Urdu speech is missing on some phones: it retries once in English
  S.rec.errorOnly='ur-PK'; S.rec.say='500 snacks'; { const b4=S.rec.started; await say('500 snacks','language-not-supported'); await until(()=>S.rec.started===b4+2); await sleep(120);
    ok(S.rec.lang==='en-PK'&&$('amount').value==='500'&&$('category').value==='Snacks 🍫','Urdu not supported: it listens again in English and fills the entry');
    ok($('micMsg').textContent.includes('Heard')||$('micMsg').textContent.includes('سنا'),'the result of the English try is shown'); }
  S.rec.errorOnly=null; S.rec.error=null;
  { const b5=S.rec.started; S.rec.errorOnly='en-PK'; S.rec.say=''; S.rec.error='language-not-supported'; $('micBtn').click(); await sleep(250); ok(S.rec.started===b5+1,'if English also fails there is no endless retry'); S.rec.errorOnly=null; S.rec.error=null; }
  // while editing, and on a phone with no speech recognition
  d.querySelector('[data-tab=history]').click(); await until(()=>d.querySelector('#histList [data-act=edit]')); d.querySelector('#histList [data-act=edit]').click(); await sleep(150); ok($('voiceBar').hidden,'while editing an entry the microphone is hidden');
  w.close(); S.rec.hasSR=false; dom=mkDom('https://app.example/expenses/',idb); w=dom.window; d=w.document; $=id=>d.getElementById(id);
  await until(()=>shown()==='lock'); $('pinIn').value='4821'; $('pinIn').dispatchEvent(new w.Event('input')); await until(()=>shown()==='main'); await sleep(300); ok($('voiceBar').hidden,'on a phone or browser without speech recognition the button is not shown');
  // coverage
  const keysIn=(txt,re)=>{const s=new Set();let m;while((m=re.exec(txt)))s.add(m[1]);return s;};
  const used=new Set([...keysIn(appjs,/\bt\('([A-Za-z0-9_.]+)'/g),...keysIn(indexHtml,/data-i18n(?:-html|-ph)?="([^"]+)"/g)].filter(k=>!k.endsWith('.')));
  const EN=w.I18N.STR.en, UR=w.I18N.STR.ur; const miss=[...used].filter(k=>EN[k]===undefined||UR[k]===undefined);
  ok(miss.length===0,'every text the app uses exists in English and Urdu ('+used.size+' keys)'+(miss.length?' MISSING '+miss:''));
  const ph=s=>(s.match(/\{(\w+)\}/g)||[]).sort().join(); ok(Object.keys(EN).every(k=>UR[k]===undefined||ph(EN[k])===ph(UR[k])),'placeholders match between the two languages');
  console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed'); process.exit(0);
})();
