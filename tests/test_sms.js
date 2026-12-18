// Parser test for the SMS paste (offline-app/voice.js, Voice.parseSms): amount, direction, date, merchant, reference, payment mode, category; never guessing.
const fs=require('fs'), path=require('path');
const ROOT=process.env.TRACKER_DIR||path.join(__dirname,'..');
const V=require(path.join(ROOT,'offline-app','voice.js'));
const results=[]; const ok=(c,m)=>{results.push(c);console.log((c?'PASS':'FAIL')+' - '+m);};
const CATS=['Groceries 🛒','Transport 🚗','Utilities 💡','Rent & Bills 🏠'];
const PAYS=['Physical Cash (PKR)','Debit Cards','Credit Cards','Telecom Wallets','IBFT','Raast (P2P & P2M)'];
const ctx={categories:CATS,payments:PAYS,words:{careem:'Transport 🚗',carrefour:'Groceries 🛒'},today:'2026-12-18'};
const S=t=>V.parseSms(t,ctx);

ok(typeof V.parseSms==='function','Voice.parseSms exists');
// ---- amounts
ok(S('You have paid Rs. 1,500.00 to KE Electric. TID: 12345678901. Balance: Rs 2,300.').amount===1500,'Rs. 1,500.00 with commas and decimals is 1500; the balance after it is ignored');
ok(S('Balance Rs 9,000. Debited PKR 450 at Shell').amount===450,'a balance mentioned BEFORE the amount is skipped too');
ok(S('HBL: PKR 2,500.00 debited from A/C xxx1234 at DARAZ on 15-DEC-26. Avail Bal PKR 10,000.').amount===2500,'PKR 2,500.00 (and the available balance is not taken)');
ok(S('Rs.1,200 debited via ATM. Available balance Rs 8,800').amount===1200,'Rs.1,200 without a space');
ok(S('Rs 3,000 spent on Credit Card ending 4455 at CARREFOUR. Limit Rs 100,000').amount===3000,'a credit limit is not the amount');
ok(S('Rs 750 paid to Careem. Fee Rs 5. TID 77881122').amount===750&&S('Fee Rs 5. Rs 750 paid to Careem').amount===750,'a fee is skipped wherever it comes');
ok(S('Trx ID 98765432 Rs. 1,000.00 sent to ALI KHAN 0300***1234').amount===1000,'a long id just before "Rs" is not read as the amount');
ok(S('Paid 1500 rupees to Ali').amount===1500,'"1500 rupees" works');
ok(S('Hello how are you').amount===null&&S('Your order 12345 has shipped').amount===null&&S('').amount===null&&S(null).amount===null,'no amount means null: it never guesses');
ok(S('Rs. 0.00 debited').amount===null,'zero is not an amount');
// ---- OTP
const otp=S('Your OTP is 482913. Do not share it with anyone. Rs 500 payment');
ok(otp.otp===true&&otp.amount===null,'a code message (OTP) is recognised and gives no amount, even if it mentions Rs');
ok(S('Debited Rs 500 at Shell. Do not share your OTP with anyone').otp===false&&S('Debited Rs 500 at Shell. Do not share your OTP with anyone').amount===500,'a real debit that carries a "do not share OTP" warning is still a payment');
// ---- direction
ok(S('Rs 500 debited from your account').direction==='debit'&&S('You paid Rs 500 to Ali').direction==='debit'&&S('Rs 500 spent at Daraz').direction==='debit','paid / debited / spent are debits');
ok(S('Rs 500 has been credited to your account from AHMED').direction==='credit'&&S('You received Rs 500 from Ali').direction==='credit'&&S('Refund of Rs 300 processed').direction==='credit','credited / received / refund are money in');
ok(S('Your balance is Rs 500').direction==='unknown','no clue gives unknown');
// ---- dates
ok(S('PKR 100 debited on 15-DEC-26 14:32').date==='2026-12-15'&&S('PKR 100 debited on 15-Dec-2026').date==='2026-12-15','15-DEC-26 and 15-Dec-2026');
ok(S('Rs 100 debited on 15/12/2026').date==='2026-12-15'&&S('Rs 100 debited on 05-06-26').date==='2026-06-05','15/12/2026 and 05-06-26 are day first');
ok(S('Rs 100 debited on 2026-12-16').date==='2026-12-16'&&S('Rs 100 debited 3 Sept 2026').date==='2026-09-03','2026-12-16 and "3 Sept 2026"');
ok(S('Rs 100 debited on 31/02/2026').date===''&&S('Rs 100 debited on 25-12-2026').date==='','an impossible date, and one in the future, are ignored (today is used)');
ok(S('Rs 100 debited').date==='','no date in the message leaves it empty');
// ---- merchant, reference
ok(S('PKR 2,500.00 debited from A/C xxx1234 at DARAZ on 15-DEC-26').merchant==='Daraz','"from A/C ... at DARAZ": the account is skipped, the merchant is taken and tidied to Daraz');
ok(S('You have paid Rs. 1,500.00 to KE Electric. TID: 123').merchant==='KE Electric','"to KE Electric." keeps its own capitals');
ok(S('Rs 1,000 sent to ALI KHAN 0300***1234. Your balance').merchant==='Ali Khan','a phone number after the name is dropped');
ok(S('Rs 500 credited to your account from AHMED. Ref 55512').merchant==='Ahmed','"to your account" is not a merchant, "from AHMED" is');
ok(S('Rs 20,000 transferred to Sara via IBFT').merchant==='Sara','the name stops before "via"');
ok(S('Rs.1,200 debited via ATM').merchant==='','nothing to name gives an empty merchant');
ok(S('Paid Rs 100. TID: 12345678901').ref==='12345678901'&&S('Trx ID 98765 Rs 100').ref==='98765'&&S('Rs 100 paid. Ref No 55512345').ref==='55512345'&&S('Rs 100 paid').ref==='','TID, Trx ID and Ref No give a reference; none gives empty');
ok(S('Rs 750 paid to Careem. TID 77881122').remarks==='Careem · Ref 77881122'&&S('Rs 100 paid. TID 12345').remarks==='Ref 12345','remarks are "Merchant · Ref 123", or just the reference');
// ---- payment mode and category
ok(S('JazzCash: Rs 100 paid to Ali').payment==='Telecom Wallets'&&S('Easypaisa Rs 100 paid').payment==='Telecom Wallets','JazzCash and Easypaisa give Telecom Wallets');
ok(S('Rs 100 spent on your Credit Card ending 4455 at Daraz').payment==='Credit Cards'&&S('Rs 100 spent via debit card at Daraz').payment==='Debit Cards'&&S('Rs 100 withdrawn at ATM').payment==='Debit Cards','credit card, debit card and ATM give the matching mode from your list');
ok(S('Rs 100 transferred via IBFT to Sara').payment==='IBFT','IBFT gives IBFT');
ok(V.parseSms('Rs 100 spent on your Credit Card at Daraz',{categories:CATS,payments:['Cash'],today:'2026-12-18'}).payment==='','a mode your list does not have is left empty, not invented');
ok(S('Rs 750 paid to Careem').category==='Transport 🚗'&&S('Rs 3000 spent at CARREFOUR').category==='Groceries 🛒','a merchant you have used before suggests its category');
ok(S('Rs 100 paid to Utilities Board').category==='Utilities 💡'&&S('Rs 100 paid to Someone New').category==='','a merchant that names a category does; an unknown one is left for you to choose');
// ---- Urdu / odd input is safe
const odd=['Rs','Rs.','PKR ,','٥٠٠ روپے ادا','***','Rs 99999999999999999999 paid',' \n\t '];
ok(odd.every(x=>{try{const r=S(x);return r&&typeof r.text==='string';}catch(e){return false;}}),'odd input never throws');
ok(S('Rs 99999999999999999999 paid').amount===null||isFinite(S('Rs 99999999999999999999 paid').amount),'a huge number does not break');
ok(S('Rs 500\n paid to  Ali\n\nTID 1234567').merchant==='Ali'&&S('Rs 500\n paid to  Ali\n\nTID 1234567').ref==='1234567','line breaks and double spaces (as pasted from a phone) are fine');
console.log('\n'+results.filter(Boolean).length+'/'+results.length+' checks passed');
