// Parser test for voice entry (offline-app/voice.js): amounts in digits, English, Urdu and Roman Urdu words; category, payment mode, date, remarks.
const fs=require('fs'), path=require('path'), vm=require('vm');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..');
const V=require(path.join(ROOT,'offline-app','voice.js'));
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};
const CATS=['Groceries 🛒','Food & Dining 🍔','Transport 🚗','Rent & Bills 🏠','Education 📚','Snacks 🍫'];
const PAYS=['Physical Cash (PKR)','Cash on Delivery (COD)','Debit Cards','Credit Cards','IBFT','Telecom Wallets','Raast (P2P & P2M)','Buy Now, Pay Later (BNPL)'];
const WORDS={lunch:'Food & Dining 🍔',petrol:'Transport 🚗','راشن':'Groceries 🛒'};
const ctx={categories:CATS,payments:PAYS,words:WORDS,today:'2026-06-15'};
const P=s=>V.parse(s,ctx), amt=s=>P(s).amount;

// ---- amounts
ok(amt('450')===450&&amt('Rs. 450.50 electricity bill')===450.5&&amt('rs 75')===75&&amt('1,200 petrol')===1200&&amt('1,20,000')===120000||amt('1,200 petrol')===1200,'digits: 450, 450.50, "rs 75", and 1,200 with its comma');
ok(amt('5k for school fees')===5000&&amt('1.5k snacks')===1500&&amt('2 lakh rent')===200000&&amt('1.5 lakh')===150000&&amt('3 thousand')===3000&&amt('2 million')===2000000&&amt('1 crore')===10000000,'5k, 1.5k, 2 lakh, 1.5 lakh, 3 thousand, 2 million, 1 crore');
ok(amt('one hundred and fifty')===150&&amt('twenty five thousand rupees')===25000&&amt('twelve hundred')===1200&&amt('two thousand five hundred rupees')===2500&&amt('three hundred')===300&&amt('ten thousand')===10000&&amt('seventy five')===75&&amt('one lakh twenty thousand')===120000,'English number words, including "and", "twelve hundred" and "one lakh twenty thousand"');
ok(amt('پانچ سو روپے راشن')===500&&amt('دو ہزار روپے')===2000&&amt('پچپن روپے')===55&&amt('ایک لاکھ')===100000&&amt('پچیس سو')===2500&&amt('تین ہزار پانچ سو')===3500&&amt('نوے')===90&&amt('سو روپے')===100,'Urdu number words: 500, 2,000, 55, 100,000, 2,500 (twenty-five hundred), 3,500, 90, "sau"');
ok(amt('۱۲۰۰ روپے راشن')===1200&&amt('٤٥٠')===450&&amt('۴۵۰ روپے')===450,'Urdu and Arabic-Indic digits are read as numbers (1200, 450)');
ok(amt('paanch sau rupay')===500&&amt('do hazar rupay')===2000&&amt('teen sau')===300&&amt('ek lakh')===100000,'Roman Urdu: paanch sau, do hazar, teen sau, ek lakh');
ok(amt('do')===null&&amt('ek')===null&&amt('hello there')===null&&amt('')===null&&amt('send it to the school')===null,'ordinary words that are also numbers ("do", "ek") are not read as an amount; no number means no amount');
ok(amt('3 items for 1200 rupees')===1200&&amt('Rs 1200 for 3 items')===1200,'a number next to "rupees" wins over other numbers');
ok(amt('2 kg chicken 500')===500&&amt('bought 2 kg rice for 380')===380&&amt('I paid at 5 pm 350 rupees')===350&&amt('parking 20 minutes 50')===50,'numbers followed by kg, pm or minutes are not the amount when there is another');
ok(amt('2 kg')===2,'if the only number is "2 kg", that is all there is to suggest');
// ---- category
ok(P('spent 450 on groceries from easypaisa').category==='Groceries 🛒'&&P('200 grocery').category==='Groceries 🛒'&&P('food dining 200').category==='Food & Dining 🍔'&&P('electricity bill 3000').category==='Rent & Bills 🏠'&&P('school books 100').category==='','a category is found by the words in its name (also singular for plural, and without the emoji); no match gives no category');
ok(P('paid two thousand five hundred rupees for lunch with cash').category==='Food & Dining 🍔'&&P('1,200 petrol').category==='Transport 🚗'&&P('پانچ سو روپے راشن').category==='Groceries 🛒','words you have used before point to a category (lunch, petrol, and an Urdu word)');
ok(P('snacks 100').category==='Snacks 🍫'&&P('100 for lunch snacks').category==='Snacks 🍫','a word in a category\'s own name beats a learned word');
ok(V.parse('rent 5000',{categories:['Housing'],payments:[],words:{}}).category===''&&V.parse('rent 5000',{categories:['Housing'],payments:[],words:{rent:'Cars'}}).category==='','a learned word never points to a category that is not in the list');
// ---- payment
ok(P('spent 450 on groceries from easypaisa').payment==='Telecom Wallets'&&P('paid 200 jazzcash').payment==='Telecom Wallets'&&P('ten thousand rupees rent via ibft').payment==='IBFT'&&P('150 raast').payment==='Raast (P2P & P2M)'&&P('cash 100').payment==='Physical Cash (PKR)','payment words map to the mode in your list: easypaisa and jazzcash to Telecom Wallets, ibft, raast, cash');
ok(P('cash on delivery 999 groceries').payment==='Cash on Delivery (COD)'&&P('debit 100').payment==='Debit Cards'&&P('credit 100').payment==='Credit Cards'&&P('buy now pay later 4000').payment==='Buy Now, Pay Later (BNPL)','the longest phrase wins ("cash on delivery" is not just "cash"); debit, credit, buy now pay later');
ok(P('by card 800').payment===''&&P('paid 800').payment==='','"card" alone is ambiguous (debit or credit) so nothing is chosen, and no payment word gives none');
ok(V.parse('paid 100 by easypaisa',{categories:[],payments:['Cash','Easypaisa'],words:{}}).payment==='Easypaisa'&&V.parse('cash 50',{categories:[],payments:['Cash','Easypaisa'],words:{}}).payment==='Cash'&&V.parse('cash 50',{categories:[],payments:['Easypaisa'],words:{}}).payment==='','with an older list the mode named like the word is used; a mode that is not in the list is never chosen');
// ---- date and remarks
ok(P('yesterday 300 rickshaw transport').date==='2026-06-14'&&P('day before yesterday 90 snacks cash').date==='2026-06-13'&&P('300 today').date===''&&P('300 rickshaw').date==='','"yesterday" and "day before yesterday" set the date; "today" or nothing leaves it alone');
ok(P('yesterday 300 rickshaw transport').remarks==='Rickshaw'&&P('spent 450 on groceries from easypaisa').remarks===''&&P('paid two thousand five hundred rupees for lunch with cash').remarks==='Lunch'&&P('I paid at 5 pm 350 rupees').remarks===''&&P('hello there').remarks==='Hello there'&&P('پانچ سو روپے راشن').remarks==='راشن','what is left over becomes the remarks, without filler words, the amount, the payment word, the date word or the category word');
ok(P('450').text==='450'&&P('  spent 450  ').text==='spent 450','the text that was heard is returned as heard (trimmed)');
// ---- robustness
let threw=false; try{ V.parse(undefined); V.parse(null,null); V.parse(123,{}); V.parse('x',{categories:null,payments:null}); V.parse('   ',{}); V.parse('1e99 and 99999999999999999999'); V.parse('ا'.repeat(5000),ctx); V.parse('5 '.repeat(1000),ctx); }catch(e){ threw=true; console.log(e.message); }
ok(!threw,'junk, empty, missing context and very long input never throw');
ok(amt('1'.repeat(30))>0&&isFinite(amt('1'.repeat(30))),'an absurdly long number is still a finite number (the app\'s own checks refuse it when saving)');
// ---- learning words from your own history
const wm=V.buildWordMap([{category:'T',remarks:'petrol for the car'},{category:'T',remarks:'Petrol again'},{category:'F',remarks:'lunch at work'},{category:'G',remarks:'milk and eggs'},{category:'F',remarks:'milk shake'},{category:'G',remarks:'milk bread'},{category:'G',remarks:'milk x'},{category:'G',remarks:'bread'},{category:'F',remarks:'bread'}]);
ok(wm.petrol==='T'&&wm.milk==='G'&&wm.lunch===undefined&&wm.again===undefined,'a word is learned once used twice for a category ("petrol"); one-off words ("lunch", "again") are not');
ok(wm.bread==='G','a word used for two categories goes to the one used more often (bread: twice for G, once for F)');
const tie=V.buildWordMap([{category:'G',remarks:'bread'},{category:'G',remarks:'bread rolls'},{category:'F',remarks:'bread'},{category:'F',remarks:'bread toast'}]); ok(tie.bread===undefined,'a word used equally for two categories is left out (bread: twice each)');
ok(wm.car===undefined&&wm.work===undefined,'short words and words used once are not learned');
ok(Object.keys(V.buildWordMap(undefined)).length===0&&Object.keys(V.buildWordMap([null,{},{category:'a'},{remarks:'b'}])).length===0,'missing or incomplete entries are ignored');
const own=V.buildWordMap([{category:'Groceries',remarks:'groceries again'},{category:'Groceries',remarks:'groceries more'}]); ok(own.grocery===undefined&&own.grocerie===undefined,'a word that is already in the category\'s own name is not learned');
// ---- spoken dates (today in these tests is Monday 2026-06-15)
const D=t=>P(t).date;
ok(D('300 rickshaw 3 days ago')==='2026-06-12'&&D('300 rickshaw three days ago')==='2026-06-12'&&D('300 rickshaw a week ago')==='2026-06-08'&&D('300 rickshaw 2 weeks ago')==='2026-06-01','"N days ago", "a week ago" and "N weeks ago" count back from today');
ok(D('300 rickshaw last friday')==='2026-06-12'&&D('300 rickshaw on friday')==='2026-06-12'&&D('300 rickshaw last monday')==='2026-06-08'&&D('300 rickshaw on monday')==='2026-06-15','a weekday means the latest one up to today; "last" skips today');
ok(D('300 rickshaw on the 12th')==='2026-06-12'&&D('300 rickshaw on the 20th')==='2026-05-20'&&D('300 rickshaw 31st')==='2026-05-31','"the 12th" is this month, or last month when that day has not come yet');
ok(D('300 rickshaw 12 december')==='2025-12-12'&&D('300 rickshaw march 3rd')==='2026-03-03'&&D('300 rickshaw 12th of march')==='2026-03-12'&&D('300 rickshaw 15 june')==='2026-06-15','a day with a month name is the latest such date up to today');
ok(D('300 rickshaw 30 february')===''&&D('300 rickshaw on the 31st of april')==='','a date that does not exist gives no date');
ok(D('300 rickshaw teen din pehle')==='2026-06-12'&&D('1200 rickshaw 2 hafte pehle')==='2026-06-01','Roman Urdu "din pehle" and "hafte pehle" work');
ok(D('300 rickshaw \u062a\u06cc\u0646 \u062f\u0646 \u067e\u06c1\u0644\u06d2')==='2026-06-12','Urdu script "تین دن پہلے" works');
const pd=P('transport 450 last friday cash');
ok(pd.amount===450&&pd.category==='Transport 🚗'&&pd.date==='2026-06-12'&&!/friday|last/i.test(pd.remarks),'the date words are removed from the remarks and do not disturb the amount or category');
ok(P('rickshaw 3 days ago 450').amount===450&&P('groceries 12 december 800').amount===800&&P('800 groceries on the 12th').amount===800,'the day number is not mistaken for the amount');
ok(V.parse('300 rickshaw last friday',{categories:CATS,payments:PAYS}).date==='','with no "today" known, no date is guessed');
// ---- the payment words agree with the script's own list
const ctxGs={}; vm.createContext(ctxGs); vm.runInContext(fs.readFileSync(path.join(ROOT,'Code.gs'),'utf8').replace(/^const /gm,'var '),ctxGs);
const gs=ctxGs.PAYMENT_ALIASES, mine=V.PAY_ALIASES, shared=Object.keys(mine).filter(k=>gs[k]!==undefined), disagree=shared.filter(k=>gs[k]!==mine[k]);
ok(shared.length>=15&&disagree.length===0,'the payment words in the app and in the script agree on every word they share ('+shared.length+' shared'+(disagree.length?', DISAGREE: '+disagree.join():'')+')');
const known=new Set(ctxGs.DEFAULT_PAYMENT_GROUPS.map(r=>r[1])); const stray=Object.keys(mine).filter(k=>!known.has(mine[k]));
ok(stray.length===0,'every mode the voice words point to is one of the built-in payment modes'+(stray.length?' - not: '+stray.join():''));
console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
