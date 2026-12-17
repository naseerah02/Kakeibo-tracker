// Test of the export engine (offline-app/export.js): CSV and print page made from one model; every report's model, in English and Urdu.
const fs=require('fs'), path=require('path'), vm=require('vm');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..'); const dir=path.join(ROOT,'offline-app');
const E=require(path.join(dir,'export.js'));
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};
// the app's own text, so the models are tested with real words and every key must exist in both languages
const ctx={}; ctx.window=ctx; ctx.document={documentElement:{},querySelectorAll:()=>[],getElementById:()=>null}; ctx.navigator={language:'en'}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(dir,'i18n.js'),'utf8'),ctx); const STR=ctx.I18N.STR;
const missing=new Set();
const mkT=lang=>(k,p)=>{ let s=STR[lang][k]; if(s===undefined){missing.add(lang+':'+k);return k;} return s.replace(/\{(\w+)\}/g,(m,n)=>p&&p[n]!==undefined?p[n]:m); };
const H=lang=>({t:mkT(lang),person:'Ali',date:'2026-06-15',currency:'PKR',typeLabel:k=>STR[lang]['type.'+k]||k});
const lines=csv=>csv.replace(/^\uFEFF/,'').split('\r\n');

// ---- CSV
const m0={title:'Title, with comma',meta:[['Currency','PKR'],['Note','say "hi"']],sections:[{title:'Sec',cols:[{h:'Name'},{h:'Amount',type:'money'},{h:'Pct',type:'pct'},{h:'Count',type:'int'}],rows:[['a',1234.567,45,3],['b,c',-500,'',0],['line\nbreak',0.1+0.2,100,'']],note:'a note'}]};
const c0=E.csv(m0), L=lines(c0);
ok(c0.charCodeAt(0)===0xFEFF&&c0.endsWith('\r\n')&&!c0.includes('\n\n'),'the file starts with a byte order mark (so Excel reads Urdu and emoji) and uses Windows line ends');
ok(L[0]==='"Title, with comma"'&&L[1]==='Currency,PKR'&&L[2]==='Note,"say ""hi"""'&&L[3]===''&&L[4]==='Sec'&&L[5]==='Name,Amount,Pct,Count'&&L[6]==='a,1234.57,45,3'&&L[7]==='"b,c",-500,,0'&&L[8]==='"line\nbreak",0.3,100,','title, notes, a blank line, then each table: a comma or quote in text is quoted and quotes are doubled');
ok(c0.includes('a,1234.57,45,3')&&c0.includes('"b,c",-500,,0')&&c0.includes('"line\nbreak",0.3,100,'),'numbers are plain numbers (rounded to 2 places, no thousands commas), blank cells are empty, a newline in text is kept inside quotes');
ok(L[L.length-2]==='a note','a table\'s note follows it');
ok(E.csv({title:'x',sections:[{cols:[{h:'a'}],rows:[]}]}).includes('\r\na\r\n'),'a table with no rows still has its heading');
// formula protection
const inj=['=1+1','+cmd','-cmd','@SUM(A1)','\tx','\rx'].map(x=>E.csvText(x));
ok(inj.every(x=>/^"?'/.test(x)),'text starting with = + - @ or a tab is given a quote in front, so a spreadsheet cannot run it as a formula ('+inj.map(x=>JSON.stringify(x)).join(' ')+')');
ok(E.csvText('=HYPERLINK("http://x","y")')==='"\'=HYPERLINK(""http://x"",""y"")"'&&E.csvText('normal')==='normal'&&E.csvText('2026-06-15')==='2026-06-15'&&E.csvText('12:30')==='12:30'&&E.csvText('Zakat 🤲 راشن')==='Zakat 🤲 راشن','a harmful remark is neutralised and quoted; ordinary text, dates, times, emoji and Urdu are untouched');
const numModel={title:'n',sections:[{cols:[{h:'a',type:'money'},{h:'b'}],rows:[[-500,'-500'],[1e9,'=x']]}]}; const nl=lines(E.csv(numModel));
ok(nl[3]==="-500,'-500"&&nl[4]==="1000000000,'=x",'a negative NUMBER stays a number, but the same text in a text column is protected');
ok(E.csv({title:'x',sections:[{cols:[{h:'a',type:'money'}],rows:[[NaN],[Infinity],['abc'],[null],[undefined],['']]}]}).split('\r\n').slice(3,9).join('|')==='NaN|Infinity|abc|||','a number column holding NaN, text or nothing never writes "undefined" or "null"');
// ---- print page
const h0=E.html({title:'A & B <script>alert(1)</script>',meta:[['k','<b>v</b>']],sections:[{title:'S "q"',cols:[{h:'<i>h</i>'},{h:'Amt',type:'money'},{h:'P',type:'pct'}],rows:[['<img src=x onerror=alert(1)>',1234567.891,12.5],['ok',null,'']],note:'n<n'}]},{appName:'App & Co',dir:'rtl'});
ok(!/<script|<img|<b>|<i>/.test(h0)&&h0.includes('&lt;script&gt;')&&h0.includes('&lt;img src=x onerror=alert(1)&gt;')&&h0.includes('App &amp; Co')&&h0.includes('S &quot;q&quot;'),'everything is escaped in the print page: a title, a remark or a heading cannot add a tag or a script');
ok(h0.includes('dir="rtl"')&&h0.includes('1,234,567.89')&&h0.includes('12.5%')&&h0.includes('<th class="n">Amt</th>')&&h0.includes('<td class="n"></td>'),'right to left when asked; numbers get thousands commas, percentages a % sign, number columns are right aligned');
ok(E.html({title:'t'},{}).includes('dir="ltr"')&&!E.html({title:'t'},{}).includes('pxapp')&&E.html({title:'t',sections:[]}).includes('<h1>t</h1>'),'defaults: left to right, no app name line, no sections is fine');
// ---- file names
ok(E.filename(['Fund','Zakat 🤲 / Qurbani','2026-06-15'],'csv')==='fund-zakat-qurbani-2026-06-15.csv'&&E.filename(['راشن','🤲'],'csv')==='export.csv'&&E.filename([null,'',undefined,'a  b'],'csv')==='a-b.csv'&&E.filename(['../../etc/passwd'],'csv')==='etc-passwd.csv'&&E.filename(['Month report','October 2026'],'csv')==='month-report-october-2026.csv','file names are lower case letters, digits and hyphens: emoji, slashes and spaces are cleaned; nothing left gives "export"');

// ---- the models, with realistic data
const monthD={stats:{period:'month',label:'October 2026',spent:5250,allowance:40000,remaining:34750,byType:{Needs:3000,Wants:1750,Culture:500,Extra:0},top:[],hasPlan:true,income:100000,goal:20000,leftAfterSpending:54750,fixedPaid:40000,savingsPaid:2000,count:12,
  byCategory:[{category:'Groceries 🛒',amount:3000},{category:'Snacks, drinks',amount:2250}],daily:[{d:1,spent:100},{d:2,spent:0}],weeks:[{label:'1-7',spent:1000,allowance:9032}]},prev:{label:'September 2026',spent:4000},
  funds:[{name:'Zakat',balance:24000}],limits:[{category:'Groceries 🛒',limit:5000,spent:4500}],allowances:[{person:'Sara',allowance:3000,spent:4000,left:-1000,pct:133}]};
const yearD={year:2026,months:[{month:'2026-01',hasPlan:true,income:100000,goal:20000,allowance:40000,spent:1500,fixedPaid:40000,savingsPaid:0,count:4,left:58500,variance:38500,goalMet:true,savingsRate:59},{month:'2026-02',hasPlan:true,income:100000,goal:20000,allowance:40000,spent:62500,fixedPaid:40000,savingsPaid:0,count:5,left:-2500,variance:-22500,goalMet:false,savingsRate:-3},{month:'2026-03',hasPlan:false,income:null,goal:null,allowance:null,spent:800,fixedPaid:0,savingsPaid:0,count:2,left:null,variance:null,goalMet:null,savingsRate:null}],
  totals:{income:200000,spent:64800,fixedPaid:80000,savingsPaid:0,left:56000,goal:40000,savingsRate:28,monthsCounted:3,goalMonths:2,goalMet:1,overAllowance:1,avgSpent:21600,highest:{month:'2026-02',spent:62500},lowest:{month:'2026-03',spent:800}},
  byType:{Needs:1000,Wants:63000,Culture:0,Extra:800},categories:[{category:'Food & Dining 🍔',amount:63000,pct:97,avg:21000}],people:[{person:'Sara',amount:63000},{person:'Ali',amount:1800}],payments:[{mode:'Bank Transfer',amount:60000}],payGroups:[{group:'Cash & Over-the-Counter',amount:4000}],
  biggest:{amount:60000,date:'2026-02-14',category:'Food & Dining 🍔',remarks:'wedding hall',person:'Sara'},funds:[{name:'Zakat',startBalance:14000,collected:12000,spent:2000,endBalance:24000}],prev:{year:2025,spent:8000}};
const fundD={fund:{name:'Zakat',category:'Zakat 🤲',opening:6000,collectedToDate:22000,spentToDate:10700,balance:11300,ledgerStart:'2025-10',basis:'collected',counted:22000,target:40000,targetDate:'2026-12-01',status:'behind',progress:55,remaining:18000},
  months:[{month:'2025-10',collected:4000,spent:0,balance:10000}],deposits:[{date:'2026-01-10',time:'08:00',amount:4000,person:'Naseer',payment:'Bank Transfer',remarks:'Monthly collection',counted:true}],
  dispersals:[{date:'2025-06-14',time:'23:07',amount:5000,person:'Ayesha',payment:'Cash',remarks:'=cmd|\' /C calc\'!A0',counted:false}],earlierCount:1};
const overD={funds:[{name:'Zakat',balance:24000,collectedToDate:26000,spentToDate:2000,target:40000,targetDate:'2026-12-01',status:'behind',progress:65,remaining:14000},{name:'Hajj',balance:8000,collectedToDate:8000,spentToDate:0,target:0,targetDate:'',status:'none',progress:0,remaining:0}],totals:{count:2,balance:32000,target:40000,remaining:14000,behind:1}};
const zkD={settings:{standard:'silver',goldPrice:25000,silverPrice:200,goldGrams:10,silverGrams:100,zakatDate:'2026-08-20',paidFrom:'2025-06-15',zakatFund:'Zakat',paidElsewhere:2000,fundsOut:['Zakat']},items:[{type:'asset',group:'Cash and bank',description:'Savings, main',amount:300000,note:'at "ABC"'},{type:'debt',group:'Debts due',description:'Loan due',amount:80000,note:''}],
  funds:[{name:'Zakat',balance:24000},{name:'Hajj',balance:50000}],paidFromFund:10000,history:[{saved:'2026-06-15',zakatDate:'2026-08-20',net:690000,nisab:122472,standard:'silver',due:17250,paid:12000,by:'Ali'}]};
const zkR=ctx.I18N&&{goldValue:250000,silverValue:20000,itemsAssets:300000,fundsTotal:50000,assets:620000,debts:80000,net:540000,standard:'silver',nisab:122472,status:'due',due:13500,paid:{fromFund:10000,elsewhere:2000,total:12000},remaining:1500};
const entL=[{date:'2026-06-01',time:'10:00',person:'Sara',category:'Snacks 🍫',type:'Wants',amount:120.5,payment:'Cash',remarks:'=HYPERLINK("x")',deposit:false},{date:'2026-06-02',time:'11:00',person:'Ali',category:'Zakat 🤲',type:'Savings',amount:1000,payment:'IBFT',remarks:'a, "quoted"',deposit:true}];
const build=(lang)=>{ const h=H(lang); return {
  month:E.models.month(monthD,h), year:E.models.year(yearD,h), fund:E.models.fund(fundD,h), overview:E.models.overview(overD,h), zakat:E.models.zakat(zkD,zkR,h), entries:E.models.entries(entL,h,{from:'2026-06-01',to:'2026-06-15',scope:'all'}) }; };
const EN=build('en'), UR=build('ur');
const secs=m=>m.sections.map(s=>s.title);
ok(EN.month.title==='Month report: October 2026'&&secs(EN.month).join('|')==='Summary|Kakeibo split|By category|By week|By day|Category limits|Personal allowances|Funds','month report: title and the eight tables ('+secs(EN.month).join('|')+')');
const sm=Object.fromEntries(EN.month.sections[0].rows); ok(sm['Spent']===5250&&sm['Left after spending']===54750&&sm['Fixed costs paid']===40000&&sm['Entries']===12&&sm['Previous period (September 2026)']===4000,'its summary has the figures as numbers (spent 5,250, left 54,750, previous 4,000)');
ok(EN.month.sections[1].rows.map(r=>r.join(':')).join()==='Needs:3000,Wants:1750,Culture:500,Extra:0'&&EN.month.sections[5].rows[0].join()==='Groceries 🛒,4500,5000,90'&&EN.month.sections[6].rows[0].join()==='Sara,4000,3000,133','Kakeibo split, a limit (4,500 of 5,000 = 90%) and an allowance (Sara 4,000 of 3,000)');
ok(secs(EN.year).join('|').startsWith('Summary|Scorecard: month by month|Kakeibo split|Where the money went|By person|By payment group|By payment mode|Funds this year')&&EN.year.title==='Year report 2026','year report: summary, scorecard, split, categories, people, payment groups and modes, funds');
const sc=EN.year.sections[1].rows; ok(sc.length===3&&sc[0].join()==='2026-01,100000,1500,40000,0,58500,Yes'&&sc[1][6]==='No'&&sc[2][6]===''&&sc[2][1]===null,'the scorecard has a row per month with Yes / No / blank for the goal ("2026-03" has no plan: blanks, not zeros)');
const ys=Object.fromEntries(EN.year.sections[0].rows); ok(ys['Months the goal was met']==='1 / 2'&&ys['Spent in 2025']===8000&&/60000 Food/.test(ys['Biggest single expense'])&&/wedding hall \(Sara\)/.test(ys['Biggest single expense']),'year summary: goal met "1 / 2", the year before, the biggest expense with who and where');
ok(EN.fund.title==='Fund statement: Zakat'&&secs(EN.fund).join('|')==='Summary|Month by month|Deposits|Spending / dispersals','fund statement: summary, month by month, deposits, spending');
const fs0=Object.fromEntries(EN.fund.sections[0].rows); ok(fs0['Balance']===11300&&fs0['Progress']==='55%'&&fs0['Still to reach']===18000&&fs0['The target counts']==='Everything collected','its summary: balance, progress, still to reach, and what the target counts');
ok(EN.fund.sections[3].rows[0][6]==='*'&&EN.fund.sections[3].note.startsWith('* =')&&EN.fund.sections[2].rows[0][6]==='','an entry from before the ledger is starred and explained');
const fc=E.csv(EN.fund); ok(fc.includes(",'=cmd|' /C calc'!A0")&&!fc.includes(',=cmd'),'a spreadsheet-attack remark is neutralised in the fund CSV (a quote in front, so it stays text)');
ok(EN.overview.title==='All funds'&&EN.overview.sections[0].rows[0].join()==='Zakat,24000,26000,2000,40000,2026-12-01,65,14000,behind'&&EN.overview.sections[0].rows[1].join()==='Hajj,8000,8000,0,,,,,'&&EN.overview.sections[1].rows[3].join()==='Funds behind,1','funds overview: a row per fund (a fund with no target has blanks, not zeros) and totals');
ok(EN.zakat.title==='Zakat calculation'&&secs(EN.zakat).join('|')==='Prices, nisab and what you own|Result|Funds|Items|Saved records'&&EN.zakat.sections[0].note.startsWith('This is a calculator, not a fatwa'),'Zakat: prices, result, funds, items, records, and the "calculator, not a fatwa" line');
const zr=Object.fromEntries(EN.zakat.sections[1].rows); ok(zr['Zakat due']===13500&&zr['Net wealth']===540000&&zr['Still to pay']===1500&&zr['Nisab']===122472&&EN.zakat.sections[2].rows.map(r=>r.join(':')).join()==='Zakat:24000:No,Hajj:50000:Yes','the result, and which funds were included (the Zakat fund left out)');
ok(EN.zakat.sections[3].rows.map(r=>r[0]+':'+r[3]).join()==='Asset:300000,Debt:80000','assets and debts are labelled');
ok(E.models.zakat(zkD,Object.assign({},zkR,{status:'need-price',nisab:null}),H('en')).sections[1].rows.filter(r=>r[0]==='Zakat due'||r[0]==='Still to pay').every(r=>r[1]===''),'with no price yet, Zakat due is blank, not 0');
ok(EN.entries.title==='Entries from 2026-06-01 to 2026-06-15'&&EN.entries.sections[0].rows[1].join()==='2026-06-02,11:00,Ali,Zakat 🤲,Savings,1000,IBFT,"a, ""quoted""",Yes'.replace(/"a, ""quoted""",/,'a, "quoted",')&&EN.entries.meta.some(m=>m[1]==='Everyone'),'entries: a row each with the type and a Yes for deposits; the notes say whose entries');
const et=Object.fromEntries(EN.entries.sections[1].rows); ok(et['Entries']===2&&et['Total of all entries']===1120.5&&et['Total excluding Savings entries']===120.5,'entries totals: 2 entries, 1,120.50 in all, 120.50 excluding the Savings one');
// ---- whole files
const all=[...Object.values(EN),...Object.values(UR)];
const bad=all.filter(m=>/undefined|NaN|\bnull\b|\[object/.test(E.csv(m)+E.html(m,{})));
ok(bad.length===0,'no model, in either language, writes "undefined", "NaN", "null" or "[object" into its CSV or print page'+(bad.length?' - '+bad.map(m=>m.title).join(' / '):''));
ok(missing.size===0,'every label the models use exists in both English and Urdu'+(missing.size?' MISSING '+[...missing].slice(0,6).join(' '):''));
ok(UR.month.title==='ماہانہ رپورٹ: October 2026'&&UR.year.sections[1].title==='اسکور کارڈ: مہینہ بہ مہینہ'&&UR.year.sections[1].cols[0].h==='مہینہ'&&UR.year.sections[1].rows[0][6]==='ہاں'&&UR.zakat.sections[0].note.startsWith('یہ ایک کیلکولیٹر ہے'),'in Urdu the titles, headings, Yes / No and the Zakat line are Urdu; data (category names, months) is as written');
ok(E.csv(UR.year).startsWith('\uFEFF')&&E.csv(UR.year).includes('اسکور کارڈ'),'an Urdu CSV keeps its characters (with the byte order mark so Excel shows them)');
// ---- older or thin data
let threw=false; try{ [{},{stats:{}},{stats:{spent:1},prev:null,limits:null,allowances:undefined}].forEach(d=>{E.csv(E.models.month(d,H('en'))); E.html(E.models.month(d,H('en')),{});}); E.csv(E.models.year({year:2026},H('en'))); E.csv(E.models.fund({},H('en'))); E.csv(E.models.overview({},H('en'))); E.csv(E.models.zakat({settings:{}},{paid:{}},H('en'))); E.csv(E.models.entries(null,H('en'),{from:'a',to:'b'})); }catch(e){ threw=true; console.log(e.message); }
ok(!threw,'missing or older data (empty objects, nulls) never makes a model throw');
const thin=E.models.month({stats:{spent:1,label:'X'}},H('en')); ok(secs(thin).join('|')==='Summary','a month with nothing but a total has just the summary: no empty tables');
const big=E.models.entries(Array.from({length:5000},(_,i)=>({date:'2026-06-01',time:'10:00',person:'P',category:'C',type:'Wants',amount:i,payment:'Cash',remarks:'r'+i,deposit:false})),H('en'),{from:'a',to:'b',scope:'mine'}); const t0=Date.now(); const bc=E.csv(big), bh=E.html(big,{}); ok(lines(bc).length>5000&&bh.length>100000&&Date.now()-t0<2000,'5,000 entries make a CSV and a print page in well under two seconds');
console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
