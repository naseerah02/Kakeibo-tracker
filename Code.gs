/**
 * @OnlyCurrentDoc
 * Family Expense Tracker (Kakeibo) - Android edition, v2 - backend
 *
 * This script is the "server" for the Android app. Everything lives in this Google Sheet:
 *   Expenses     one row per expense
 *   Settings     summary email, currency, budget warning %, categories (+ Kakeibo type, fixed?), people + emails, payment modes, funds
 *   Plan         monthly household plan (income, fixed costs, savings goal, and a monthly set-aside for each fund)
 *   Funds        ledger for each fund: collected (the Recurring tab's deposits, or the Plan's set-aside), spent, balance
 *   Recurring    expenses added automatically every month (rent, subscriptions...)
 *   Reflections  weekly / monthly Kakeibo reflections written in the app
 *   Devices      phones that signed in (revoke one by setting its Status to Revoked)
 *   Audit        log of device sign-ins, edits and deletes
 *   Dashboard    formulas and charts
 *
 * Sign-in: a person opens their link, the script emails a 6-digit code to the address in Settings (column I),
 * and the phone receives its own private token. There is no shared secret in the links any more.
 *
 * Setup: 1) run setup()  2) fill Settings (names, emails, summary email) and Plan
 *        3) Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone)
 *        4) host offline-app/, set PWA_URL below, run showLinks()  5) run installTriggers()
 */

// Address of the hosted Android app, e.g. 'https://yourname.github.io/expenses/'. Fill in after hosting.
const PWA_URL = '';

const EXPENSES = 'Expenses';
const SETTINGS = 'Settings';
const PLAN = 'Plan';
const FUNDS = 'Funds';
const DEVICES = 'Devices';
const RECURRING = 'Recurring';
const REFLECTIONS = 'Reflections';
const INCOME = 'Income';
const AUDIT = 'Audit';
const DASHBOARD = 'Dashboard';
const HEADERS = ['Date', 'Month', 'Time', 'Category', 'Amount', 'Payment Mode', 'Remarks', 'Device Name', 'Person', 'ID', 'Kakeibo Type', 'Fund Action'];
const ID_COL = 10;
const KAKEIBO_TYPES = ['Needs', 'Wants', 'Culture', 'Extra', 'Savings'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const VERSION = '2.27';        // shown by the ping and the app's connection check; the app asks for at least this
const MAX_FUNDS = 8;          // funds the sheet and app can hold (rows 2-9 of Settings L:P)
const OTP_TTL = 600;          // a code is valid for 10 minutes
const OTP_MAX_TRIES = 5;      // wrong guesses before the code is cancelled
const OTP_MAX_REQUESTS = 3;   // codes a person can request per 10 minutes
const LOCK_SECONDS = 60;      // the app asks for the PIN again after this long in the background
const RECENT_LIMIT = 40;      // entries shown in the app's History
const RECENT_MAX = 300;       // most the app may ask for when searching History

// [category, Kakeibo type, fixed cost?]
const DEFAULT_CATEGORIES = [
  ['Groceries 🛒', 'Needs', 'No'],
  ['Food & Dining 🍔', 'Wants', 'No'],
  ['Transportation 🚗', 'Needs', 'No'],
  ['Entertainment 🎬', 'Culture', 'No'],
  ['Health & Medical 💊', 'Needs', 'No'],
  ['Shopping 🛍️', 'Wants', 'No'],
  ['Recharge & Subscriptions 📱', 'Needs', 'No'],
  ['Rent & Bills 🏠', 'Needs', 'Yes'],
  ['Travel ✈️', 'Wants', 'No'],
  ['Gifts 🎁', 'Wants', 'No'],
  ['Education 📚', 'Culture', 'No'],
  ['Insurance 🛡️', 'Needs', 'Yes'],
  ['Zakat 🤲', 'Savings', 'No'],
  ['Qurbani 🐐', 'Savings', 'No'],
  ['Investment 📈', 'Savings', 'No'],
  ['Other 📦', 'Extra', 'No']
];
// Payment modes, in groups: [group, mode, what it is used for]. The group is Settings column K, the note is a cell note on the mode.
const DEFAULT_PAYMENT_GROUPS = [
  ['Cash & Over-the-Counter', 'Physical Cash (PKR)', 'Primary mode for retail, markets, and everyday transactions.'],
  ['Cash & Over-the-Counter', 'Cash on Delivery (COD)', 'Dominant payment method for domestic e-commerce orders.'],
  ['Cash & Over-the-Counter', 'Agent / OTC Deposits', 'Cash payments made via retail agents (e.g., Omni, HBL Konnect, JazzCash/Easypaisa retailers).'],
  ['Cards', 'Debit Cards', 'Issued on PayPak (domestic), Visa, Mastercard, and UnionPay networks for ATM, POS, and online use.'],
  ['Cards', 'Credit Cards', 'Visa, Mastercard, and UnionPay cards used for POS, e-commerce, and installment plans.'],
  ['Cards', 'Prepaid / Virtual Cards', 'Issued by banks and wallets (e.g., SadaPay, NayaPay) for online and international transactions.'],
  ['Bank Transfers & Rails', 'Raast (P2P & P2M)', 'State Bank of Pakistan’s instant, free payment rail using IBAN, mobile number aliases, or Raast QR codes.'],
  ['Bank Transfers & Rails', 'IBFT', '1LINK’s 24/7 Inter-Bank Funds Transfer via mobile banking apps and internet portals.'],
  ['Bank Transfers & Rails', 'RTGS (PRISM)', 'High-value, real-time gross settlement for corporate and large interbank transfers.'],
  ['Bank Transfers & Rails', 'Cheques & Pay Orders', 'Traditional paper instruments used for business, real estate, and formal settlements.'],
  ['Mobile Wallets & EMIs', 'Telecom Wallets', 'JazzCash, Easypaisa, UPaisa, and Zindigi for transfers, bills, QR, and merchant checkouts.'],
  ['Mobile Wallets & EMIs', 'Electronic Money Institutions (EMIs)', 'NayaPay and SadaPay offering app-based accounts, IBANs, and linked Visa/Mastercard debit cards.'],
  ['Mobile Wallets & EMIs', 'Tap-to-Pay / X-Pay', 'Google Wallet (supporting tokenized local Visa/Mastercard cards) and bank NFC tap-to-pay apps.'],
  ['Billing & E-Commerce', '1Bill / Kuickpay', 'Voucher-based invoice payments settled via banking apps, wallets, ATMs, or over the counter.'],
  ['Billing & E-Commerce', 'Payment Gateways', 'Hosted checkouts and APIs such as PayFast, Safepay, NIFT ePay, XPay, and bank gateways (HBL, Alfalah, MCB).'],
  ['Billing & E-Commerce', 'Buy Now, Pay Later (BNPL)', 'Short-term installment services (e.g., QistBazaar, BaadMay, KalPay, and bank card installment plans).'],
  ['International & Remittances', 'Cross-Border Transfers', 'SWIFT wire transfers, Roshan Digital Account (RDA) channels, and remittance operators (Western Union, MoneyGram, Wise, Remitly).'],
  ['International & Remittances', 'Freelancer / Export Gateways', 'Payoneer, Elevate Pay, and SadaBiz payment links for receiving international client funds.']
];

/** Run once: creates the tabs, headers, lists, plan table, and a random secret key. */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const ex = ss.getSheetByName(EXPENSES) || ss.insertSheet(EXPENSES);
  if (ex.getLastRow() === 0) {
    ex.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
    ex.setFrozenRows(1);
    ex.getRange('A:A').setNumberFormat('dd/mm/yyyy');
    ex.getRange('C:C').setNumberFormat('hh:mm');
    ex.getRange('E:E').setNumberFormat('#,##0.00');
  }

  if (!String(ex.getRange('L1').getValue())) ex.getRange('L1').setValue('Fund Action').setFontWeight('bold');   // older sheets: "Deposit" here marks a manual deposit to a fund
  const st = ss.getSheetByName(SETTINGS) || ss.insertSheet(SETTINGS);
  if (st.getLastRow() === 0) {
    st.getRange('A1:B1').setValues([['Setting', 'Value']]).setFontWeight('bold');
    st.getRange('A2:B4').setValues([
      ['Summary email (comma-separated)', ''],
      ['Currency', 'PKR'],
      ['Budget warning at (% of allowance used)', 80]
    ]);
    st.getRange('D1:F1').setValues([['Categories', 'Kakeibo type', 'Fixed cost?']]).setFontWeight('bold');
    st.getRange('H1:I1').setValues([['People', 'Email']]).setFontWeight('bold');
    st.getRange('J1:K1').setValues([['Payment modes', 'Payment group']]).setFontWeight('bold');
    st.getRange(2, 4, DEFAULT_CATEGORIES.length, 3).setValues(DEFAULT_CATEGORIES);
    st.getRange('H2:I4').setValues([['Person 1', ''], ['Person 2', ''], ['Person 3', '']]);
    st.getRange(2, 10, DEFAULT_PAYMENT_GROUPS.length, 2).setValues(DEFAULT_PAYMENT_GROUPS.map(r => [r[1], r[0]]));
    st.getRange(2, 10, DEFAULT_PAYMENT_GROUPS.length, 1).setNotes(DEFAULT_PAYMENT_GROUPS.map(r => [r[2]]));
    st.autoResizeColumns(1, 11);
  }
  // Re-applied on every run so older sheets accept newly added types such as Savings.
  st.getRange('E2:E40').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(KAKEIBO_TYPES, true).setAllowInvalid(false).build());
  st.getRange('F2:F40').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).setAllowInvalid(false).build());

  const pl = ss.getSheetByName(PLAN) || ss.insertSheet(PLAN);
  if (pl.getLastRow() === 0) {
    pl.getRange('A1').setValue('Household Plan (Kakeibo)').setFontSize(16).setFontWeight('bold');
    pl.getRange('A2').setValue('One row per month (type the 1st of the month). A month without a row uses the most recent row above it. Fill the yellow cells.');
    pl.getRange('A3:G3').setValues([['Month', 'Income', 'Fixed costs (planned)', 'Savings goal', 'Free to spend', 'Weekly allowance', 'Daily allowance']])
      .setFontWeight('bold').setBackground('#1e3a5f').setFontColor('#ffffff');
    const now = new Date();
    pl.getRange('A4').setValue(new Date(now.getFullYear(), now.getMonth(), 1));
    pl.getRange('A4:A39').setNumberFormat('mmm yyyy');
    pl.getRange('B4:D39').setBackground('#fff8dc').setNumberFormat('#,##0');
    const f = [];
    for (let r = 4; r <= 39; r++) {
      f.push([
        '=IF(OR($A' + r + '="",$B' + r + '=""),"",$B' + r + '-N($C' + r + ')-N($D' + r + '))',
        '=IF($E' + r + '="","",$E' + r + '/(DAY(EOMONTH($A' + r + ',0))/7))',
        '=IF($E' + r + '="","",$E' + r + '/DAY(EOMONTH($A' + r + ',0)))'
      ]);
    }
    pl.getRange(4, 5, f.length, 3).setFormulas(f).setNumberFormat('#,##0');
    pl.setFrozenRows(3);
    pl.setColumnWidth(1, 100);
    pl.setColumnWidths(2, 6, 150);
  }

  // Upgrade older sheets: the shared secret key is gone (each phone now gets its own token after an email code).
  if (String(st.getRange('A2').getValue()) === 'Secret key') st.getRange('A2:B2').setValues([['Summary email (comma-separated)', '']]);
  if (!String(st.getRange('I1').getValue())) st.getRange('I1').setValue('Email').setFontWeight('bold');

  if (!String(st.getRange('A4').getValue())) st.getRange('A4:B4').setValues([['Budget warning at (% of allowance used)', 80]]);
  if (!String(st.getRange('G1').getValue())) {   // optional monthly limit for each category (leave empty for no limit)
    st.getRange('G1').setValue('Monthly limit').setFontWeight('bold');
    st.getRange('G2:G40').setNumberFormat('#,##0');
  }
  st.getRange('G2:G40').setDataValidation(SpreadsheetApp.newDataValidation().requireNumberGreaterThan(0).setAllowInvalid(false).build());

  // Older sheets: the payment modes list gets a group column. To fill it with the grouped list use Expense Tracker > Load the grouped payment modes.
  if (!String(st.getRange('K1').getValue())) st.getRange('K1').setValue('Payment group').setFontWeight('bold');

  // Earmarked funds: each fund is linked to one category (payments are logged in the form as that category)
  if (!String(st.getRange('L1').getValue())) {
    st.getRange('L1:M1').setValues([['Funds', 'Linked category']]).setFontWeight('bold');
    st.getRange('L2:M3').setValues([['Zakat', 'Zakat 🤲'], ['Qurbani', 'Qurbani 🐐']]);
  }

  // Fund targets: how much each fund should hold, and by when (optional). P is filled in by the reminder emails.
  if (!String(st.getRange('N1').getValue())) {
    st.getRange('N1:P1').setValues([['Target amount', 'Target date', 'Last reminder (script)']]).setFontWeight('bold');
    st.getRange('N2:N10').setNumberFormat('#,##0');
    st.getRange('O2:O10').setNumberFormat('dd/mm/yyyy');
    st.getRange('P2:P10').setNumberFormat('@');
  }

  // What each fund's target counts (column Q): "Collected" = everything put into the fund, so paying money out does not lower the
  // progress (Zakat, Qurbani, Hajj...); "Balance" = what is in the fund now (an emergency cushion). Blank means Collected.
  if (!String(st.getRange('Q1').getValue())) {
    st.getRange('Q1').setValue('Target counts').setFontWeight('bold');
    st.getRange('Q2:Q10').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Collected', 'Balance'], true).setAllowInvalid(false).build());
  }

  // Personal allowances (pocket money): S person, T monthly amount, U categories that do not count. Blank = no allowance.
  if (!String(st.getRange('S1').getValue())) {
    st.getRange('S1:U1').setValues([['Person (allowance)', 'Monthly allowance (PKR)', 'Not counted: categories (comma separated)']]).setFontWeight('bold');
  }
  // Whether new loans (the Loans tab) are visible to everyone by default. Each loan can override it.
  if (!String(st.getRange('A6').getValue())) {
    st.getRange('A6:B6').setValues([['New loans are visible to everyone by default (Yes or No)', 'Yes']]);
    st.getRange('B6').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).setAllowInvalid(false).build());
  }
  // Whether the app shows everyone's entries (read-only) and everyone's allowance figures.
  if (!String(st.getRange('A5').getValue())) {
    st.getRange('A5:B5').setValues([['Show everyone\'s entries in the app (Yes or No)', 'Yes']]);
    st.getRange('B5').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).setAllowInvalid(false).build());
  }

  // Evening reminder email to log the day's expenses (off by default).
  if (!String(st.getRange('A7').getValue())) {
    st.getRange('A7:B7').setValues([['Evening reminder email to log expenses (Yes or No)', 'No']]);
    st.getRange('B7').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).setAllowInvalid(false).build());
  }

  // Plan: a monthly set-aside column for each fund (part of the Savings goal). Headings follow the fund names in Settings.
  const planHeads = [], planChecks = [];
  for (let i = 0; i < MAX_FUNDS; i++) planHeads.push('=IF(Settings!$L' + (2 + i) + '="","",Settings!$L' + (2 + i) + '&" set-aside (part of savings)")');
  pl.getRange(3, 8, 1, MAX_FUNDS).setFormulas([planHeads]).setFontWeight('bold').setBackground('#1e3a5f').setFontColor('#ffffff');
  pl.getRange(4, 8, 36, MAX_FUNDS).setBackground('#fff8dc').setNumberFormat('#,##0');
  pl.setColumnWidths(8, MAX_FUNDS, 190);
  for (let r = 4; r <= 39; r++) planChecks.push(['=IF(SUM(H' + r + ':O' + r + ')>N($D' + r + '),"Set-asides are more than the savings goal","")']);
  pl.getRange('P3').setValue('Check').setFontWeight('bold').setBackground('#1e3a5f').setFontColor('#ffffff');
  pl.getRange(4, 16, 36, 1).setFormulas(planChecks).setFontColor('#b91c1c');
  pl.setColumnWidth(16, 260);

  buildFundsSheet_(ss);

  ensureAuxSheets_(ss);
  buildDashboard();
  SpreadsheetApp.flush();
  bumpData_();
}

// ======================================================================
// Funds: the ledger tab, the menu, and adding a fund
// ======================================================================

/** Column letter for a 1-based column number (1 = A). */
function colLetter_(n) {
  let s = '';
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

const FUNDS_WIDTH = 33;   // columns A to AG on the Funds tab

/**
 * Builds the Funds tab from the funds listed in Settings (L:M), one column for each fund in four blocks:
 * collected (B:I), spent (J:Q), balance (R:Y) and deposits (Z:AG).
 *  - A DEPOSIT is an entry in the fund's category made by the Recurring tab (Device Name "Recurring": the monthly collection),
 *    or marked "Deposit" in the Fund Action column (the app's "Deposit to this fund" button).
 *  - Collected for a month = the deposits recorded that month. If none were recorded, the Plan's monthly set-aside for that fund.
 *  - Spent = every other entry in the fund's category (what you enter with "Pay from a fund").
 *  - Balance = opening balance + collected - spent.
 * Fund number i (Settings row i + 2) uses Plan column H + i. Safe to re-run: it keeps the opening balances typed in row 2.
 */
function buildFundsSheet_(ss) {
  const fu = ss.getSheetByName(FUNDS) || ss.insertSheet(FUNDS);
  const opening = [];
  for (let i = 0; i < MAX_FUNDS; i++) opening.push(0);
  if (fu.getLastRow() >= 2) {
    try {
      fu.getRange(2, 2, 1, MAX_FUNDS).getValues()[0].forEach(function (v, i) { if (typeof v === 'number' && isFinite(v)) opening[i] = v; });
    } catch (e) { /* start with zeros */ }
  }
  fu.clear();
  try { const mc = Number(fu.getMaxColumns()); if (isFinite(mc) && mc < FUNDS_WIDTH) fu.insertColumnsAfter(mc, FUNDS_WIDTH - mc); } catch (e) { /* enough columns already */ }
  fu.getRange('A1').setValue('Earmarked funds').setFontSize(16).setFontWeight('bold');
  fu.getRange('A2').setValue('Opening balance').setFontWeight('bold');
  fu.getRange(2, 2, 1, MAX_FUNDS).setValues([opening]).setBackground('#fff8dc').setNumberFormat('#,##0');
  fu.getRange(2, 2 + MAX_FUNDS).setValue('Money already in the fund before the first month on the Plan tab (yellow cells, one per fund in the order of Settings).');

  const heads = [];
  [' collected', ' spent', ' balance', ' deposits'].forEach(function (suffix) {
    for (let i = 0; i < MAX_FUNDS; i++) heads.push('=IF(Settings!$L' + (2 + i) + '="","",Settings!$L' + (2 + i) + '&"' + suffix + '")');
  });
  fu.getRange('A3').setValue('Month');
  fu.getRange(3, 2, 1, heads.length).setFormulas([heads]);
  fu.getRange(3, 1, 1, 1 + heads.length).setFontWeight('bold').setBackground('#1e3a5f').setFontColor('#ffffff');

  const rows = [];
  for (let r = 4; r <= 39; r++) {
    const row = [r === 4 ? '=Plan!$A$4' : '=EDATE(A' + (r - 1) + ',1)'];
    const set = [], paid = [], bal = [], dep = [];
    for (let i = 0; i < MAX_FUNDS; i++) {
      const planCol = colLetter_(8 + i), sc = colLetter_(2 + i), pc = colLetter_(2 + MAX_FUNDS + i), dc = colLetter_(2 + 3 * MAX_FUNDS + i);
      const month = 'Expenses!$A$2:$A,">="&$A' + r + ',Expenses!$A$2:$A,"<"&EDATE($A' + r + ',1)';
      set.push('=IF(Settings!$L' + (2 + i) + '="",0,IF(N(' + dc + r + ')>0,' + dc + r +
               ',N(IFERROR(ARRAYFORMULA(LOOKUP(2,1/((Plan!$A$4:$A$39<>"")*(Plan!$A$4:$A$39<=$A' + r + ')),Plan!$' + planCol + '$4:$' + planCol + '$39)),0))))');
      paid.push('=IF(Settings!$M' + (2 + i) + '="",0,SUMIFS(Expenses!$E$2:$E,Expenses!$D$2:$D,Settings!$M' + (2 + i) + ',' + month + ')-N(' + dc + r + '))');
      bal.push('=' + sc + '$2+SUM(' + sc + '$4:' + sc + r + ')-SUM(' + pc + '$4:' + pc + r + ')');
      dep.push('=IF(Settings!$M' + (2 + i) + '="",0,SUMIFS(Expenses!$E$2:$E,Expenses!$D$2:$D,Settings!$M' + (2 + i) + ',Expenses!$H$2:$H,"Recurring",' + month + ')+SUMIFS(Expenses!$E$2:$E,Expenses!$D$2:$D,Settings!$M' + (2 + i) + ',Expenses!$L$2:$L,"Deposit",' + month + '))');
    }
    rows.push(row.concat(set, paid, bal, dep));
  }
  fu.getRange(4, 1, rows.length, 1 + 4 * MAX_FUNDS).setFormulas(rows);
  fu.getRange('A4:A39').setNumberFormat('mmm yyyy');
  fu.getRange(4, 2, 36, 4 * MAX_FUNDS).setNumberFormat('#,##0');
  fu.setFrozenRows(3); fu.setFrozenColumns(1);
  fu.setColumnWidth(1, 120);
  fu.setColumnWidths(2, 4 * MAX_FUNDS, 120);
}

/** Adds an "Expense Tracker" menu to the sheet (it appears when the sheet is opened or reloaded). */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Expense Tracker')
    .addItem('Add a fund...', 'addFund')
    .addItem('Rebuild the dashboard', 'buildDashboard')
    .addSeparator()
    .addItem('Install the scheduled emails and reminders', 'installTriggers')
    .addItem('Send a test email', 'sendTestEmail')
    .addSeparator()
    .addItem('Load the grouped payment modes', 'loadPaymentGroups')
    .addItem('Fix older payment names', 'fixOlderPaymentNames')
    .addItem('Merge an older payment mode', 'mergePaymentMode')
    .addSeparator()
    .addItem('Back up now', 'backupNow')
    .addItem('Open the backup folder', 'openBackupFolder')
    .addToUi();
}

/** Menu item: asks for a name and an emoji, then adds the fund. */
function addFund() {
  const ui = SpreadsheetApp.getUi();
  const n = ui.prompt('Add a fund', 'Name of the fund, for example Hajj, Emergency or Wedding:', ui.ButtonSet.OK_CANCEL);
  if (n.getSelectedButton() !== ui.Button.OK) return;
  const e = ui.prompt('Add a fund', 'An emoji for it (optional), for example 🕋. Leave empty for none:', ui.ButtonSet.OK_CANCEL);
  if (e.getSelectedButton() !== ui.Button.OK) return;
  const res = addFund_(n.getResponseText(), e.getResponseText());
  ui.alert(res.ok ? 'Fund added' : 'The fund was not added', res.ok ? res.message : res.error, ui.ButtonSet.OK);
}

/**
 * Creates a fund: a category of type Savings for its payments, a row in the funds list (Settings L:M), and refreshes the
 * Plan headings, the Funds tab and the Dashboard. The monthly set-aside is then entered on the Plan tab.
 */
function addFund_(name, icon) {
  name = String(name || '').trim().slice(0, 30);
  icon = String(icon || '').trim().slice(0, 8);
  if (!name) return { ok: false, error: 'Enter a name for the fund.' };
  const ss = SpreadsheetApp.getActiveSpreadsheet(), st = ss.getSheetByName(SETTINGS), cfg = getConfig_();
  if (cfg.funds.length >= MAX_FUNDS) return { ok: false, error: 'There are already ' + MAX_FUNDS + ' funds, which is the limit.' };
  if (cfg.funds.some(function (f) { return norm_(f.name) === norm_(name); })) return { ok: false, error: 'There is already a fund called ' + name + '.' };

  const category = icon ? name + ' ' + icon : name;
  const existing = cfg.categories.filter(function (c) { return norm_(c) === norm_(category); })[0];
  let catNote = '';
  if (existing) {
    catNote = 'The category "' + existing + '" already existed, so the fund uses it. Check that its type in Settings is Savings.';
  } else {
    const d = st.getRange('D2:D40').getValues().map(function (r) { return String(r[0]).trim(); });
    const free = d.indexOf('');
    if (free < 0) return { ok: false, error: 'The category list is full (39 categories). Remove one first.' };
    st.getRange(free + 2, 4, 1, 3).setValues([[category, 'Savings', 'No']]);
    catNote = 'A category "' + category + '" (type Savings) was added: log payments from this fund under it.';
  }
  const slots = st.getRange(2, 12, MAX_FUNDS, 2).getValues();
  let slot = -1;
  for (let i = 0; i < slots.length; i++) { if (!String(slots[i][0]).trim() && !String(slots[i][1]).trim()) { slot = i; break; } }
  if (slot < 0) return { ok: false, error: 'There is no free row in the funds list (Settings L2:M9).' };
  st.getRange(slot + 2, 12, 1, 2).setValues([[name, existing || category]]);

  buildFundsSheet_(ss);
  buildDashboard();
  bumpData_();
  return { ok: true, slot: slot, planColumn: colLetter_(8 + slot), category: existing || category,
    message: '"' + name + '" is now fund number ' + (slot + 1) + '.\n\n' + catNote + '\n\nNext steps:\n' +
      '1. Plan tab, column ' + colLetter_(8 + slot) + ': enter the monthly set-aside (part of the savings goal).\n' +
      '2. Optional: a target amount and date in Settings, row ' + (slot + 2) + ', columns N and O.\n' +
      '3. Optional: an opening balance in the Funds tab, row 2.\nThe app picks the new fund up the next time it is online.' };
}

// ======================================================================
// Extra tabs
// ======================================================================

function ensureAuxSheets_(ss) {
  const st = ss.getSheetByName(SETTINGS);
  const header = function (sh, headers) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#1e3a5f').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  };

  const dv = ss.getSheetByName(DEVICES) || ss.insertSheet(DEVICES);
  if (dv.getLastRow() === 0) {
    header(dv, ['Device ID', 'Person', 'Label', 'Token hash', 'Created', 'Last used', 'Status']);
    dv.getRange('E2:F200').setNumberFormat('dd/mm/yyyy hh:mm');
    dv.getRange('G2:G200').setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(['Active', 'Revoked'], true).setAllowInvalid(false).build());
    dv.setColumnWidths(1, 7, 140);
  }

  const rc = ss.getSheetByName(RECURRING) || ss.insertSheet(RECURRING);
  if (rc.getLastRow() === 0) {
    header(rc, ['Name', 'Amount', 'Category', 'Payment mode', 'Remarks', 'Person', 'Day of month', 'Start month', 'End month (optional)', 'Active', 'Last added']);
    const now = new Date();
    // An example row, switched off. Edit it, set Active to Yes, and it is added automatically every month.
    rc.getRange('A2:K2').setValues([['Monthly rent', 40000, 'Rent & Bills 🏠', 'Bank Transfer', 'Monthly rent', 'Person 1', 1,
      new Date(now.getFullYear(), now.getMonth(), 1), '', 'No', '']]);
    rc.getRange('K2:K200').setNumberFormat('@');            // keep "2026-10" as text
    rc.getRange('H2:I200').setNumberFormat('mmm yyyy');
    rc.getRange('B2:B200').setNumberFormat('#,##0');
    rc.getRange('J2:J200').setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).setAllowInvalid(false).build());
    rc.getRange('C2:C200').setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInRange(st.getRange('D2:D40'), true).setAllowInvalid(false).build());
    rc.getRange('F2:F200').setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInRange(st.getRange('H2:H20'), true).setAllowInvalid(true).build());
    rc.setColumnWidths(1, 11, 130);
  }

  const rf = ss.getSheetByName(REFLECTIONS) || ss.insertSheet(REFLECTIONS);
  if (rf.getLastRow() === 0) {
    header(rf, ['Saved at', 'Person', 'Type', 'Period', 'What went well / what I saved', 'What I can reduce / unnecessary spend', 'What I will do next', 'Numbers', 'ID']);
    rf.getRange('A2:A500').setNumberFormat('dd/mm/yyyy hh:mm');
    rf.getRange('E2:H500').setWrap(true);
    rf.setColumnWidths(1, 4, 120);
    rf.setColumnWidths(5, 3, 260);
    rf.setColumnWidth(8, 220);
  }

  const au = ss.getSheetByName(AUDIT) || ss.insertSheet(AUDIT);
  if (au.getLastRow() === 0) {
    header(au, ['Time', 'Person', 'Action', 'Details']);
    au.getRange('A2:A2000').setNumberFormat('dd/mm/yyyy hh:mm');
    au.setColumnWidths(1, 3, 150);
    au.setColumnWidth(4, 480);
  }
}

// ======================================================================
// Web API used by the Android app
// ======================================================================

/** GET ?ping=1 is a health check. Everything else is a POST (see route_). */
function doGet() {
  return json_({ ok: true, message: 'Expense tracker is running', version: VERSION });
}

/** POST: JSON body (sent as text/plain). Field "action" picks what to do; "token" proves which phone it is. */
function doPost(e) {
  try {
    return json_(route_(parseBody_(e)));
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function route_(p) {
  return scopeAllowances_(routeAction_(p), p);
}

function routeAction_(p) {
  const action = String(p.action || 'save');
  if (action === 'otp_request') return otpRequest_(p);     // no token yet
  if (action === 'otp_verify') return otpVerify_(p);

  const auth = authenticate_(p);
  if (!auth) return { ok: false, error: 'Not authorised' };
  p.__auth = auth;   // kept for scopeAllowances_
  switch (action) {
    case 'config': return configFor_(auth);
    case 'save': return saveExpense_(p, auth);
    case 'recent': return recentEntries_(auth, p);
    case 'household': return householdHistory_(p, auth);
    case 'export_entries': return exportEntries_(p, auth);
    case 'range_report': return cachedRead_('range_report', p, auth, function () { return rangeReport_(p, auth); });
    case 'category_entries': return categoryEntries_(p, auth);
    case 'trends': return cachedRead_('trends', p, auth, function () { return trendsReport_(p, auth); });
    case 'loans_list': return loansList_(auth);
    case 'loan_save': return loanSave_(p, auth);
    case 'loan_repay': return loanRepay_(p, auth);
    case 'loan_delete': return loanDelete_(p, auth);
    case 'loan_payment_delete': return loanPaymentDelete_(p, auth);
    case 'fund_transfer': return fundTransfer_(p, auth);
    case 'fund_transfer_undo': return fundTransferUndo_(p, auth);
    case 'fund_transfers': return fundTransfers_(auth);
    case 'bills_list': return billsList_(auth);
    case 'bill_save': return billSave_(p, auth);
    case 'bill_pay': return billPay_(p, auth);
    case 'bill_unpay': return billUnpay_(p, auth);
    case 'bill_delete': return billDelete_(p, auth);
    case 'upcoming': return upcomingList_(auth);
    case 'reflections_list': return reflectionsList_(auth);
    case 'update': return updateEntry_(p, auth);
    case 'delete': return deleteEntry_(p, auth);
    case 'receipt_upload': return receiptUpload_(p, auth);
    case 'receipt_get': return receiptGet_(p, auth);
    case 'receipt_delete': return receiptDelete_(p, auth);
    case 'summary': return cachedRead_('summary', p, auth, function () { return summaryFor_(p); });
    case 'fund_statement': return fundStatement_(p);
    case 'funds_overview': return cachedRead_('funds_overview', p, auth, function () { return fundsOverview_(); });
    case 'health': return healthCheck_();
    case 'zakat_get': return zakatGet_(auth);
    case 'zakat_save': return zakatSave_(p, auth);
    case 'zakat_paid': return zakatPaidFor_(p);
    case 'zakat_snapshot': return zakatSnapshot_(auth);
    case 'zakat_apply_target': return zakatApplyTarget_(p, auth);
    case 'year_report': return cachedRead_('year_report', p, auth, function () { return yearReport_(p); });
    case 'reflect': return saveReflection_(p, auth);
    case 'limits_set': return limitsSet_(p, auth);
    case 'income_add': return incomeAdd_(p, auth);
    case 'income_month': return incomeMonth_(p, auth);
    case 'income_delete': return incomeDelete_(p, auth);
    default: return { ok: false, error: 'Unknown action' };
  }
}

function configFor_(auth) {
  const cfg = getConfig_();
  return {
    ok: true,
    person: auth.person,
    currency: cfg.currency,
    categories: cfg.categories,
    types: cfg.types,
    fixed: cfg.fixed,
    kakeiboTypes: KAKEIBO_TYPES,
    payments: cfg.payments,
    paymentGroups: cfg.paymentGroups,
    householdHistory: cfg.householdHistory,
    loansDefaultShared: cfg.loansDefaultShared,
    lockSeconds: LOCK_SECONDS,
    warnAt: cfg.warnAt,
    funds: cfg.funds.map(function (f) { return { name: f.name, category: f.category }; }),
    fundTargets: fundTargets_(today_()),
    budget: safeBudget_(today_())
  };
}

// ======================================================================
// Sign-in: email code (OTP) -> private device token
// ======================================================================

/** Emails a 6-digit code to the address on file for this person. The reply never reveals whether the person exists. */
function otpRequest_(p) {
  return withLock_(function () {
    const generic = { ok: true, message: 'If this person has an email on file, a code has been sent.' };
    const person = findPerson_(p.person);
    if (!person || !person.email) return generic;

    const cache = CacheService.getScriptCache();
    const k = personKey_(person.name);
    const requests = Number(cache.get('otpreq:' + k) || 0);
    if (requests >= OTP_MAX_REQUESTS) return { ok: false, error: 'Too many requests. Wait 10 minutes and try again.' };
    cache.put('otpreq:' + k, String(requests + 1), OTP_TTL);
    if (MailApp.getRemainingDailyQuota() < 1) return { ok: false, error: 'The daily email limit was reached. Try again tomorrow.' };

    const code = randomCode_();
    cache.put('otp:' + k, sha256hex_(code + ':' + k), OTP_TTL);
    cache.remove('otptry:' + k);
    MailApp.sendEmail({
      to: person.email,
      subject: 'Your Family Expense Tracker code',
      name: 'Family Expense Tracker',
      body: 'Your code is: ' + code + '\n\nIt is valid for 10 minutes. Enter it in the app on the phone you are setting up.\n' +
            'If you did not ask for this code, ignore this email.'
    });
    return generic;
  });
}

/** Checks the code. On success the phone receives a long random token; only its hash is stored in the sheet. */
function otpVerify_(p) {
  return withLock_(function () {
    const bad = { ok: false, error: 'That code is not correct or has expired.' };
    const person = findPerson_(p.person);
    if (!person) return bad;
    const cache = CacheService.getScriptCache();
    const k = personKey_(person.name);
    const stored = cache.get('otp:' + k);
    if (!stored) return bad;

    const tries = Number(cache.get('otptry:' + k) || 0);
    if (tries >= OTP_MAX_TRIES) { cache.remove('otp:' + k); return { ok: false, error: 'Too many wrong attempts. Ask for a new code.' }; }
    if (sha256hex_(String(p.code || '').trim() + ':' + k) !== stored) {
      cache.put('otptry:' + k, String(tries + 1), OTP_TTL);
      return bad;
    }
    cache.remove('otp:' + k);
    cache.remove('otptry:' + k);

    const deviceId = String(p.deviceId || '').trim().slice(0, 60) || Utilities.getUuid();
    const label = String(p.label || 'Android').trim().slice(0, 40);
    const token = newToken_();
    upsertDevice_(deviceId, person.name, label, sha256hex_(token));
    audit_(person.name, 'Device signed in', label + ' (' + deviceId.slice(0, 8) + ')');
    return { ok: true, token: token, person: person.name };
  });
}

/** Finds the active device that owns this token. Returns { person, deviceId } or null. */
function authenticate_(p) {
  const token = String(p.token || '');
  if (token.length < 32) return null;
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DEVICES);
  if (!sh || sh.getLastRow() < 2) return null;
  const hash = sha256hex_(token);
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues();
  for (let i = 0; i < rows.length; i++) {
    if (rows[i][3] !== hash) continue;
    if (String(rows[i][6]).trim().toLowerCase() !== 'active') return null;
    const lu = rows[i][5];
    if (!(lu instanceof Date) || Date.now() - lu.getTime() > 3600000) sh.getRange(i + 2, 6).setValue(new Date());
    return { person: String(rows[i][1]), deviceId: String(rows[i][0]) };
  }
  return null;
}

function upsertDevice_(deviceId, person, label, hash) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DEVICES);
  const last = sh.getLastRow();
  if (last > 1) {
    const ids = sh.getRange(2, 1, last - 1, 1).getValues().flat();
    const idx = ids.indexOf(deviceId);
    if (idx >= 0) {
      sh.getRange(idx + 2, 2, 1, 6).setValues([[person, label, hash, sh.getRange(idx + 2, 5).getValue() || new Date(), new Date(), 'Active']]);
      return;
    }
  }
  sh.appendRow([deviceId, person, label, hash, new Date(), new Date(), 'Active']);
}

function findPerson_(name) {
  const want = norm_(name);
  if (!want) return null;
  return getConfig_().people.find(function (x) { return norm_(x.name) === want; }) || null;
}
function personKey_(name) { return norm_(name).replace(/ /g, '_'); }

function randomCode_() {
  const d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + ':' + Date.now(), Utilities.Charset.UTF_8);
  const n = (((d[0] & 0xff) << 16) | ((d[1] & 0xff) << 8) | (d[2] & 0xff)) % 1000000;
  return ('00000' + n).slice(-6);
}
function newToken_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); }
function sha256hex_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b < 0 ? b + 256 : b).toString(16)).slice(-2); }).join('');
}

function audit_(person, action, details) {
  try {
    SpreadsheetApp.getActiveSpreadsheet().getSheetByName(AUDIT)
      .appendRow([new Date(), person, action, String(details || '').slice(0, 500)]);
  } catch (err) { /* the log must never break the real work */ }
}

// ======================================================================
// Expenses: save, list, edit, delete
// ======================================================================

/** Saves one expense for the signed-in person. The same id is never saved twice, so the app can safely retry. */
function saveExpense_(p, auth) {
  const cfg = getConfig_();
  const v = validateEntry_(p, cfg);
  if (v.error) return { ok: false, error: v.error };
  const f = v.fields;
  f.person = auth.person;
  f.device = String(p.device || 'Android').trim().slice(0, 40);
  f.id = String(p.id || '').trim().slice(0, 60);
  return withLock_(function () { return addExpense_(f, cfg); });
}

/** Checks amount, date, time, category, payment and type. Returns { fields } or { error }. */
function validateEntry_(p, cfg) {
  const amount = parseFloat(String(p.amount).replace(/,/g, ''));
  if (!isFinite(amount) || amount <= 0) return { error: 'Invalid amount' };
  const dateStr = cleanDate_(p.date || today_());
  if (!dateStr) return { error: 'Invalid date' };
  const time = parseTime_(p.time || nowTime_());
  if (time === null) return { error: 'Invalid time' };
  const category = matchOption_(p.category, cfg.categories, 'Other');
  const payment = matchOption_(p.payment, cfg.payments, 'Other');
  const wanted = String(p.type || '').trim().toLowerCase();
  const type = KAKEIBO_TYPES.find(function (t) { return t.toLowerCase() === wanted; }) || cfg.types[category] || 'Extra';
  const remarks = String(p.remarks || '').trim().slice(0, 200);
  // A deposit to a fund (the app's "Deposit to this fund" button): only for a fund's own category, and always type Savings.
  let deposit = false, finalType = type;
  if (String(p.fundAction || '').toLowerCase() === 'deposit') {
    if (!cfg.funds.some(function (f) { return f.category === category; })) return { error: 'Invalid deposit' };
    deposit = true; finalType = 'Savings';
  }
  return { fields: { amount: amount, dateStr: dateStr, time: time, category: category, payment: payment, type: finalType, remarks: remarks, deposit: deposit } };
}

/** Appends the row. Call inside withLock_. */
function addExpense_(f, cfg) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(EXPENSES);
  const flags = { fixed: cfg.fixed.indexOf(f.category) !== -1, saving: f.type === 'Savings' };

  if (f.id) {   // duplicate guard: an id already in the last 100 rows is ignored
    const last = sheet.getLastRow();
    if (last > 1) {
      const start = Math.max(2, last - 99);
      const ids = sheet.getRange(start, ID_COL, last - start + 1, 1).getValues().flat();
      if (ids.indexOf(f.id) !== -1) {
        return { ok: true, duplicate: true, message: 'Already saved', fixed: flags.fixed, saving: flags.saving, deposit: !!f.deposit,
                 fund: getFundInfo_(f.category, f.dateStr), budget: safeBudget_(f.dateStr) };
      }
    }
  }
  const tz = tz_();
  const date = Utilities.parseDate(f.dateStr, tz, 'yyyy-MM-dd');
  const month = Utilities.formatDate(date, tz, 'MMMM');
  sheet.appendRow([date, month, f.time, f.category, f.amount, f.payment, f.remarks, f.device, f.person, f.id, f.type, f.deposit ? 'Deposit' : '']);
  SpreadsheetApp.flush();
  bumpData_();
  return { ok: true, message: 'Saved ' + f.amount + ' in ' + f.category, type: f.type, fixed: flags.fixed, saving: flags.saving, deposit: !!f.deposit,
           fund: getFundInfo_(f.category, f.dateStr), budget: safeBudget_(f.dateStr) };
}

/** The signed-in person's latest entries (newest first), for the app's History screen. */
function recentEntries_(auth, p) {
  const limit = Math.min(Math.max(Math.floor(Number(p && p.limit)) || RECENT_LIMIT, 1), RECENT_MAX);
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(EXPENSES);
  const last = sh.getLastRow();
  if (last < 2) return { ok: true, entries: [] };
  const rows = sh.getRange(2, 1, last - 1, 12).getValues();
  const out = [], withReceipt = receiptIds_();
  for (let i = rows.length - 1; i >= 0 && out.length < limit; i--) {
    const r = rows[i];
    if (!r[9] || !(r[0] instanceof Date)) continue;                 // entries without an id cannot be edited
    if (norm_(r[8]) !== norm_(auth.person)) continue;               // you only see and change your own entries
    out.push({ id: String(r[9]), date: dayStr_(r[0]), time: timeStr_(r[2]), category: String(r[3]), amount: Number(r[4]),
               payment: String(r[5]), remarks: String(r[6] || ''), type: String(r[10] || ''), device: String(r[7] || ''),
               deposit: String(r[7]) === 'Recurring' || String(r[11]) === 'Deposit', transfer: String(r[7]) === 'Transfer', receipt: !!withReceipt[String(r[9])] });
  }
  out.sort(function (a, b) { return (b.date + b.time).localeCompare(a.date + a.time); });
  return { ok: true, entries: out };
}

function updateEntry_(p, auth) {
  const cfg = getConfig_();
  const v = validateEntry_(p, cfg);
  if (v.error) return { ok: false, error: v.error };
  const f = v.fields;
  return withLock_(function () {
    const found = findOwnRow_(p.id, auth);
    if (found.error) return { ok: false, error: found.error };
    const sh = found.sheet, row = found.row, old = found.values;
    const tz = tz_();
    const date = Utilities.parseDate(f.dateStr, tz, 'yyyy-MM-dd');
    sh.getRange(row, 1, 1, 7).setValues([[date, Utilities.formatDate(date, tz, 'MMMM'), f.time, f.category, f.amount, f.payment, f.remarks]]);
    sh.getRange(row, 11).setValue(f.type);
    SpreadsheetApp.flush();
    bumpData_();
    audit_(auth.person, 'Entry updated', describeRow_(old) + '  ->  ' + f.dateStr + ' ' + f.category + ' ' + f.amount + ' ' + f.type);
    return { ok: true, fixed: cfg.fixed.indexOf(f.category) !== -1, saving: f.type === 'Savings',
             fund: getFundInfo_(f.category, f.dateStr), budget: safeBudget_(f.dateStr) };
  });
}

function deleteEntry_(p, auth) {
  return withLock_(function () {
    const found = findOwnRow_(p.id, auth);
    if (found.error) return { ok: false, error: found.error };
    const dateStr = dayStr_(found.values[0]);
    audit_(auth.person, 'Entry deleted', describeRow_(found.values));
    receiptRemove_(String(p.id).trim());   // the photo goes to the Drive bin with its entry
    found.sheet.deleteRow(found.row);
    SpreadsheetApp.flush();
    bumpData_();
    return { ok: true, budget: safeBudget_(dateStr) };
  });
}

/** Locates an entry by id and checks that it belongs to this person. */
function findOwnRow_(id, auth) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(EXPENSES);
  const last = sh.getLastRow();
  id = String(id || '').trim();
  if (!id || last < 2) return { error: 'Entry not found' };
  const ids = sh.getRange(2, ID_COL, last - 1, 1).getValues().flat();
  const idx = ids.lastIndexOf(id);
  if (idx < 0) return { error: 'Entry not found' };
  const row = idx + 2;
  const values = sh.getRange(row, 1, 1, 11).getValues()[0];
  if (norm_(values[8]) !== norm_(auth.person)) return { error: 'Not your entry' };
  if (String(values[7]) === 'Transfer') return { error: 'Part of a fund transfer' };   // undo the whole transfer instead
  return { sheet: sh, row: row, values: values };
}

function describeRow_(v) {
  return (v[0] instanceof Date ? dayStr_(v[0]) : v[0]) + ' ' + v[3] + ' ' + v[4] + ' ' + v[5] + (v[6] ? ' "' + v[6] + '"' : '');
}

// ======================================================================
// Budget and funds
// ======================================================================

/** Plan row in force on dateStr: { income, fixed, savings, free } or null when no income is planned. */
function planFor_(dateStr) {
  const plan = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PLAN);
  if (!plan) return null;
  let row = null, rowDay = '';
  plan.getRange('A4:D39').getValues().forEach(function (r) {
    if (!(r[0] instanceof Date)) return;
    const d = dayStr_(r[0]);
    if (d <= dateStr && d > rowDay) { row = r; rowDay = d; }
  });
  const income = row ? Number(row[1]) || 0 : 0;
  if (income <= 0) return null;
  const fixed = Number(row[2]) || 0, savings = Number(row[3]) || 0;
  return { income: income, fixed: fixed, savings: savings, free: income - fixed - savings };
}

/**
 * Household budget status for the month and week containing dateStr ("YYYY-MM-DD").
 * Only flexible spending counts: fixed-cost categories and Savings-type entries are excluded.
 */
function getBudget_(dateStr) {
  const cfg = getConfig_(), rows = readExpenses_();
  const ym = dateStr.slice(0, 7);
  const limits = categoryLimits_(rows, ym, cfg), allowances = personalAllowances_(rows, ym, cfg);
  const plan = planFor_(dateStr);
  if (!plan) return { hasPlan: false, ym: ym, limits: limits, allowances: allowances };
  const y = +dateStr.slice(0, 4), m = +dateStr.slice(5, 7), day = +dateStr.slice(8, 10);
  const daysInMonth = new Date(y, m, 0).getDate();
  const weekIndex = Math.floor((day - 1) / 7);
  const wStart = weekIndex * 7 + 1;
  const wEnd = Math.min(wStart + 6, daysInMonth);

  let monthSpent = 0, weekSpent = 0;
  rows.forEach(function (r) {
    if (r.ds.slice(0, 7) !== ym || r.type === 'Savings' || cfg.fixed.indexOf(r.cat) !== -1) return;
    monthSpent += r.amt;
    const dd = +r.ds.slice(8, 10);
    if (dd >= wStart && dd <= wEnd) weekSpent += r.amt;
  });
  const weekAllowance = plan.free / daysInMonth * (wEnd - wStart + 1);
  return { hasPlan: true, ym: ym, week: weekIndex + 1, weekAllowance: Math.round(weekAllowance), weekLeft: Math.round(weekAllowance - weekSpent),
           monthLeft: Math.round(plan.free - monthSpent), free: Math.round(plan.free), limits: limits, allowances: allowances };
}

/** Spending so far in `ym` for every category that has a monthly limit (Settings column G). Savings entries are not spending. */
function categoryLimits_(rows, ym, cfg) {
  return Object.keys(cfg.limits).map(function (c) {
    let spent = 0;
    rows.forEach(function (r) { if (r.cat === c && r.type !== 'Savings' && r.ds.slice(0, 7) === ym) spent += r.amt; });
    return { category: c, limit: cfg.limits[c], spent: Math.round(spent) };
  });
}

function safeBudget_(dateStr) {
  try { return getBudget_(dateStr); } catch (err) { return { hasPlan: false }; }
}

/** All expenses as light objects: { ds: 'YYYY-MM-DD', cat, amt, type, person }. */
function readExpenses_() {
  const ex = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(EXPENSES);
  const last = ex.getLastRow();
  if (last < 2) return [];
  return ex.getRange(2, 1, last - 1, 11).getValues()
    .filter(function (r) { return r[0] instanceof Date; })
    .map(function (r) { return { ds: dayStr_(r[0]), cat: String(r[3]), amt: Number(r[4]) || 0, type: String(r[10] || ''), person: String(r[8] || ''), pay: String(r[5] || ''), rem: String(r[6] || '') }; });
}

/** The Funds ledger row (month) at or before dateStr, or null. */
function fundRow_(dateStr) {
  const fu = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(FUNDS);
  if (!fu) return null;
  let hit = null, hitDay = '';
  fu.getRange('A4:Y39').getValues().forEach(function (r) {
    if (!(r[0] instanceof Date)) return;
    const d = dayStr_(r[0]);
    if (d <= dateStr && d > hitDay) { hit = r; hitDay = d; }
  });
  return hit;
}

/** If `category` is linked to a fund (Settings L:M), returns { name, balance } as of the month of dateStr. */
function getFundInfo_(category, dateStr) {
  try {
    const cfg = getConfig_();
    const idx = cfg.funds.findIndex(function (f) { return norm_(f.category) === norm_(category); });
    if (idx < 0) return null;
    const hit = fundRow_(dateStr);
    if (!hit) return null;
    return { name: cfg.funds[idx].name, balance: Math.round(Number(hit[17 + cfg.funds[idx].slot]) || 0) };
  } catch (err) {
    return null;
  }
}

function fundBalances_(dateStr) {
  try {
    const cfg = getConfig_();
    const hit = fundRow_(dateStr);
    return cfg.funds.map(function (f) { return { name: f.name, balance: hit ? Math.round(Number(hit[17 + f.slot]) || 0) : 0 }; });
  } catch (err) { return []; }
}

// ======================================================================
// Funds overview, and the year report with its monthly scorecard
// ======================================================================

/** The Funds ledger read once: the opening balances (row 2) and the month rows. Null if the tab is missing. */
function readLedger_() {
  const fu = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(FUNDS);
  if (!fu) return null;
  const opening = fu.getRange(2, 2, 1, MAX_FUNDS).getValues()[0].map(function (v) { return Math.round(Number(v) || 0); });
  const rows = [];
  fu.getRange('A4:Y39').getValues().forEach(function (r) { if (r[0] instanceof Date) rows.push({ day: dayStr_(r[0]), r: r }); });
  return { opening: opening, rows: rows };
}

/** Every fund on one screen: balance, what was collected and spent, and progress towards its target. */
function fundsOverview_() {
  const cfg = getConfig_(), today = today_(), led = readLedger_(), ym = today.slice(0, 7);
  const targets = fundTargets_(today);
  const funds = cfg.funds.map(function (f, i) {
    let collected = led ? led.opening[f.slot] : 0, spent = 0, tmC = 0, tmS = 0, balance = collected;
    if (led) {
      led.rows.forEach(function (x) {
        if (x.day > today) return;
        const c = Math.round(Number(x.r[1 + f.slot]) || 0), s2 = Math.round(Number(x.r[9 + f.slot]) || 0);
        collected += c; spent += s2; balance = Math.round(Number(x.r[17 + f.slot]) || 0);
        if (x.day.slice(0, 7) === ym) { tmC = c; tmS = s2; }
      });
    }
    const t = targets[i] || {};
    return { name: f.name, category: f.category, balance: balance, collectedToDate: collected, spentToDate: spent,
             thisMonthCollected: tmC, thisMonthSpent: tmS,
             basis: t.basis || f.basis, counted: t.counted !== undefined ? t.counted : balance,
             target: t.target || 0, targetDate: t.targetDate || '', status: t.status || 'none', progress: t.progress || 0,
             remaining: t.remaining || 0, needed: t.needed || 0, planned: t.planned || 0, daysLeft: t.daysLeft };
  });
  const withTarget = funds.filter(function (f) { return f.target > 0; });
  return { ok: true, v: 1, funds: funds, totals: {
    count: funds.length,
    balance: funds.reduce(function (s2, f) { return s2 + f.balance; }, 0),
    target: withTarget.reduce(function (s2, f) { return s2 + f.target; }, 0),
    remaining: withTarget.reduce(function (s2, f) { return s2 + f.remaining; }, 0),
    behind: funds.filter(function (f) { return f.status === 'behind' || f.status === 'overdue'; }).length
  } };
}

/**
 * One calendar year of spending, month by month (the scorecard) and in total. Spending here means flexible spending:
 * fixed-cost categories and Savings-type entries are counted separately, as everywhere else.
 *   left   = income - spent - fixed costs paid        (only for months that have a Plan with income)
 *   goal met = left is at least the savings goal      (only for months with a savings goal)
 * Months still to come are not listed.
 */
function yearAgg_(rows, cfg, year, lastMonth) {
  const ys = String(year), list = [], byMonth = {};
  for (let m = 1; m <= lastMonth; m++) {
    const o = { month: ys + '-' + ('0' + m).slice(-2), spent: 0, fixedPaid: 0, savingsPaid: 0, count: 0 };
    byMonth[o.month] = o; list.push(o);
  }
  const byType = { Needs: 0, Wants: 0, Culture: 0, Extra: 0 }, cats = {}, people = {}, pays = {};
  let biggest = null;
  rows.forEach(function (r) {
    if (r.ds.slice(0, 4) !== ys) return;
    const o = byMonth[r.ds.slice(0, 7)];
    if (!o) return;
    if (r.type === 'Savings') { o.savingsPaid += r.amt; return; }
    if (cfg.fixed.indexOf(r.cat) !== -1) { o.fixedPaid += r.amt; return; }
    o.spent += r.amt; o.count++;
    byType[byType.hasOwnProperty(r.type) ? r.type : 'Extra'] += r.amt;
    cats[r.cat] = (cats[r.cat] || 0) + r.amt;
    const who = r.person || 'Unknown', how = r.pay || 'Other';
    people[who] = (people[who] || 0) + r.amt;
    pays[how] = (pays[how] || 0) + r.amt;
    if (!biggest || r.amt > biggest.amount) biggest = { amount: Math.round(r.amt), date: r.ds, category: r.cat, remarks: r.rem, person: r.person };
  });
  return { list: list, byType: byType, cats: cats, people: people, pays: pays, biggest: biggest };
}

function yearReport_(p) {
  const today = today_(), thisYear = +today.slice(0, 4);
  let year = parseInt(p.year, 10);
  if (!(year >= 2000 && year <= 2100)) year = thisYear;
  const cfg = getConfig_(), rows = readExpenses_();
  const lastMonth = year < thisYear ? 12 : year === thisYear ? +today.slice(5, 7) : 0;
  const agg = yearAgg_(rows, cfg, year, lastMonth);
  const rnd = function (n) { return Math.round(n); };

  const months = agg.list.map(function (o) {
    const plan = planFor_(o.month + '-01');
    const out = { month: o.month, hasPlan: !!plan, income: plan ? plan.income : null, goal: plan ? plan.savings : null,
                  allowance: plan ? rnd(plan.free) : null, spent: rnd(o.spent), fixedPaid: rnd(o.fixedPaid), savingsPaid: rnd(o.savingsPaid), count: o.count,
                  left: null, variance: null, goalMet: null, savingsRate: null };
    if (plan) {
      out.left = rnd(plan.income - o.spent - o.fixedPaid);
      out.variance = rnd(plan.free - o.spent);
      if (plan.savings > 0) out.goalMet = out.left >= plan.savings;
      out.savingsRate = rnd(out.left / plan.income * 100);
    }
    return out;
  });

  const withPlan = months.filter(function (m) { return m.hasPlan; });
  const sum = function (list, key) { return list.reduce(function (s2, m) { return s2 + (m[key] || 0); }, 0); };
  const active = months.filter(function (m) { return m.count > 0; });
  const goalMonths = months.filter(function (m) { return m.goalMet !== null; });
  const incomeTotal = sum(withPlan, 'income'), leftTotal = sum(withPlan, 'left'), spentTotal = sum(months, 'spent');
  const high = active.slice().sort(function (a, b) { return b.spent - a.spent; })[0] || null;
  const low = active.slice().sort(function (a, b) { return a.spent - b.spent; })[0] || null;
  const totals = {
    income: incomeTotal, spent: spentTotal, fixedPaid: sum(months, 'fixedPaid'), savingsPaid: sum(months, 'savingsPaid'),
    left: leftTotal, goal: sum(withPlan, 'goal'), savingsRate: incomeTotal > 0 ? rnd(leftTotal / incomeTotal * 100) : null,
    monthsCounted: months.length, goalMonths: goalMonths.length, goalMet: goalMonths.filter(function (m) { return m.goalMet; }).length,
    overAllowance: withPlan.filter(function (m) { return m.variance < 0; }).length,
    avgSpent: months.length ? rnd(spentTotal / months.length) : 0,
    highest: high ? { month: high.month, spent: high.spent } : null, lowest: low ? { month: low.month, spent: low.spent } : null
  };

  const catList = Object.keys(agg.cats).map(function (c) { return { category: c, amount: rnd(agg.cats[c]) }; })
    .sort(function (a, b) { return b.amount - a.amount; }).slice(0, 10)
    .map(function (c) { return { category: c.category, amount: c.amount, pct: spentTotal > 0 ? rnd(c.amount / spentTotal * 100) : 0, avg: months.length ? rnd(c.amount / months.length) : 0 }; });
  const rank = function (o, key) { return Object.keys(o).map(function (k) { const x = { amount: rnd(o[k]) }; x[key] = k; return x; }).sort(function (a, b) { return b.amount - a.amount; }); };

  // the payment modes added up by group (a mode that is not in a group, or no longer in the list, counts under "Other")
  const groupOf = {};
  cfg.paymentGroups.forEach(function (g) { g.modes.forEach(function (m) { groupOf[norm_(m.name)] = g.group; }); });
  const byGroup = {};
  Object.keys(agg.pays).forEach(function (mode) { const g = groupOf[norm_(mode)] || 'Other'; byGroup[g] = (byGroup[g] || 0) + agg.pays[mode]; });
  const payGroups = rank(byGroup, 'group');

  // what each fund did during the year, from the Funds ledger
  const led = readLedger_(), funds = [];
  if (led) {
    cfg.funds.forEach(function (f) {
      let prev = led.opening[f.slot], start = null, collected = 0, spent = 0, end = null, any = false;
      led.rows.forEach(function (x) {
        if (x.day > today) return;
        const y = +x.day.slice(0, 4), bal = Math.round(Number(x.r[17 + f.slot]) || 0);
        if (y < year) { prev = bal; return; }
        if (y > year) return;
        if (!any) { start = prev; any = true; }
        collected += Math.round(Number(x.r[1 + f.slot]) || 0); spent += Math.round(Number(x.r[9 + f.slot]) || 0); end = bal;
      });
      if (any) funds.push({ name: f.name, startBalance: start, collected: collected, spent: spent, endBalance: end });
    });
  }

  // the year before, for a comparison
  let prev = null;
  if (year > 2000) {
    const pa = yearAgg_(rows, cfg, year - 1, 12), ps = pa.list.reduce(function (s2, o) { return s2 + o.spent; }, 0);
    if (ps > 0) prev = { year: year - 1, spent: rnd(ps) };
  }

  return { ok: true, v: 1, year: year, months: months, totals: totals,
           byType: { Needs: rnd(agg.byType.Needs), Wants: rnd(agg.byType.Wants), Culture: rnd(agg.byType.Culture), Extra: rnd(agg.byType.Extra) },
           categories: catList, people: rank(agg.people, 'person'), payments: rank(agg.pays, 'mode'), payGroups: payGroups, biggest: agg.biggest, funds: funds, prev: prev };
}

// ======================================================================
// Fund statement (the app's Funds tab)
// ======================================================================

/**
 * Everything about one fund up to today, for the app's Funds tab: the totals, the month-by-month ledger, progress towards the
 * target, and the entries split into DEPOSITS (the monthly collection made by the Recurring tab) and SPENDING / DISPERSALS
 * (every other entry in the fund's category, made with "Pay from a fund"). Newest first. p.fund is the fund's name.
 * Entries dated before the first Plan month are listed but not counted: the opening balance already covers them.
 */
function fundStatement_(p) {
  const cfg = getConfig_(), want = norm_(p.fund);
  const f = cfg.funds.filter(function (x) { return norm_(x.name) === want; })[0];
  const ss = SpreadsheetApp.getActiveSpreadsheet(), fu = ss.getSheetByName(FUNDS);
  if (!f || !fu) return { ok: false, error: 'Fund not found' };
  const today = today_();
  let width = FUNDS_WIDTH;
  try { const mc = Number(fu.getMaxColumns()); if (isFinite(mc)) width = Math.min(FUNDS_WIDTH, mc); } catch (e) { /* use the full width */ }
  const at = function (r, i) { return i < r.length ? Math.round(Number(r[i]) || 0) : 0; };

  const opening = Math.round(Number(fu.getRange(2, 2 + f.slot).getValue()) || 0);
  const months = [];
  let ledgerStart = '';
  fu.getRange(4, 1, 36, width).getValues().forEach(function (r) {
    if (!(r[0] instanceof Date)) return;
    const d = dayStr_(r[0]);
    if (!ledgerStart) ledgerStart = d.slice(0, 7);
    if (d > today) return;                                   // months still to come are not part of the statement
    months.push({ month: d.slice(0, 7), collected: at(r, 1 + f.slot), spent: at(r, 9 + f.slot), balance: at(r, 17 + f.slot), deposits: at(r, 25 + f.slot) });
  });
  let collected = opening, spent = 0;
  months.forEach(function (m) { collected += m.collected; spent += m.spent; });
  const balance = months.length ? months[months.length - 1].balance : opening;

  const t = fundTargets_(today).filter(function (x) { return x.category === f.category; })[0] || {};

  const ex = ss.getSheetByName(EXPENSES), last = ex.getLastRow(), deposits = [], dispersals = [];
  if (last > 1) {
    ex.getRange(2, 1, last - 1, 12).getValues().forEach(function (r) {
      if (!(r[0] instanceof Date) || String(r[3]) !== f.category) return;
      const date = dayStr_(r[0]);
      const e = { date: date, time: timeStr_(r[2]), amount: Number(r[4]) || 0, person: String(r[8] || ''), payment: String(r[5] || ''), remarks: String(r[6] || ''),
                  counted: !!ledgerStart && date.slice(0, 7) >= ledgerStart && date <= today, transfer: String(r[7]) === 'Transfer' };
      (String(r[7]) === 'Recurring' || String(r[11]) === 'Deposit' ? deposits : dispersals).push(e);
    });
  }
  const newest = function (a, b) { return (b.date + b.time).localeCompare(a.date + a.time); };
  deposits.sort(newest); dispersals.sort(newest);
  const sum = function (list) { return Math.round(list.filter(function (e) { return e.counted; }).reduce(function (s2, e) { return s2 + e.amount; }, 0)); };
  const cnt = function (list) { return list.filter(function (e) { return e.counted; }).length; };

  return {
    ok: true, v: 2,
    fund: { name: f.name, category: f.category, opening: opening, collectedToDate: collected, spentToDate: spent, balance: balance, ledgerStart: ledgerStart,
            basis: t.basis || f.basis, counted: t.counted !== undefined ? t.counted : balance,
            target: t.target || 0, targetDate: t.targetDate || '', status: t.status || 'none', progress: t.progress || 0,
            remaining: t.remaining || 0, needed: t.needed || 0, planned: t.planned || 0,
            daysLeft: t.daysLeft, projected: t.projected, shortfall: t.shortfall },
    months: months,
    deposits: deposits.slice(0, 100), depositCount: cnt(deposits), depositTotal: sum(deposits),
    dispersals: dispersals.slice(0, 100), dispersalCount: cnt(dispersals), dispersalTotal: sum(dispersals),
    earlierCount: deposits.length + dispersals.length - cnt(deposits) - cnt(dispersals)
  };
}

// ======================================================================
// Fund targets and reminders
// ======================================================================

const FUND_MILESTONES = [90, 30, 7, 0];   // days before the target date when a reminder email is sent

/** The Plan row in force on dateStr, including the Zakat and Qurbani set-aside columns (H, I). */
function planRowFor_(dateStr) {
  const plan = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PLAN);
  if (!plan) return null;
  let row = null, rowDay = '';
  plan.getRange('A4:O39').getValues().forEach(function (r) {
    if (!(r[0] instanceof Date)) return;
    const d = dayStr_(r[0]);
    if (d <= dateStr && d > rowDay) { row = r; rowDay = d; }
  });
  return row;
}

function daysBetween_(a, b) {
  return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86400000);
}

function fmtDate_(ds) { return +ds.slice(8, 10) + ' ' + MONTH_NAMES[+ds.slice(5, 7) - 1].slice(0, 3) + ' ' + ds.slice(0, 4); }

/**
 * How each fund stands against its target (Settings N: amount, O: date, Q: what the target counts).
 *  - Q = "Collected" (or blank): the target is compared with everything put into the fund (opening balance + collected), so paying money
 *    out of the fund does not lower the progress. Right for funds you save up and then pay out (Zakat, Qurbani, Hajj...).
 *  - Q = "Balance": the target is compared with what is in the fund now, so paying out lowers the progress (an emergency cushion).
 * status: none (no target) | reached | on-track | behind | overdue (date passed in the last 30 days) | past (longer ago).
 * "counted" is the figure compared with the target; "needed" is what to set aside each month from now to reach it;
 * "planned" is what the Plan tab sets aside now.
 */
function fundTargets_(dateStr) {
  try {
    const cfg = getConfig_(), hit = fundRow_(dateStr), prow = planRowFor_(dateStr), led = readLedger_();
    return cfg.funds.map(function (f) {
      const balance = hit ? Math.round(Number(hit[17 + f.slot]) || 0) : 0;
      let collected = led ? led.opening[f.slot] : 0;
      if (led) led.rows.forEach(function (x) { if (x.day <= dateStr) collected += Math.round(Number(x.r[1 + f.slot]) || 0); });
      const counted = f.basis === 'balance' ? balance : collected;
      const planned = prow ? Math.round(Number(prow[7 + f.slot]) || 0) : 0;
      const out = { name: f.name, category: f.category, balance: balance, collected: collected, basis: f.basis, counted: counted, planned: planned,
                    target: f.target, targetDate: f.targetDate, status: 'none' };
      if (!(f.target > 0) || !f.targetDate) return out;
      const days = daysBetween_(dateStr, f.targetDate);
      const months = (+f.targetDate.slice(0, 4) * 12 + +f.targetDate.slice(5, 7)) - (+dateStr.slice(0, 4) * 12 + +dateStr.slice(5, 7));
      out.daysLeft = days; out.monthsLeft = Math.max(0, months);
      out.remaining = Math.max(0, f.target - counted);
      out.progress = Math.min(100, Math.max(0, Math.round(counted / f.target * 100)));
      if (counted >= f.target) { out.status = 'reached'; out.needed = 0; return out; }
      if (days < 0) { out.status = days >= -30 ? 'overdue' : 'past'; out.needed = out.remaining; return out; }
      out.needed = months > 0 ? Math.ceil(out.remaining / months) : out.remaining;
      out.projected = counted + planned * Math.max(0, months);
      out.shortfall = Math.max(0, f.target - out.projected);
      out.status = out.shortfall > 0 ? 'behind' : 'on-track';
      return out;
    });
  } catch (err) { return []; }
}

/** One line about a fund, for emails. */
function fundLine_(t) {
  let h = '<b>' + t.name + '</b>: ' + money_(t.counted) + (t.basis === 'collected' ? ' collected' : '') + ' of ' + money_(t.target) + ' (' + t.progress + '%) by ' + fmtDate_(t.targetDate);
  if (t.status === 'reached') h += ' &mdash; <span style="color:#15803d">target reached</span>';
  else if (t.status === 'overdue' || t.status === 'past') h += ' &mdash; <span style="color:#b91c1c">the date has passed, ' + money_(t.remaining) + ' short</span>';
  else if (t.status === 'behind') h += ' &mdash; <span style="color:#b45309">set aside ' + money_(t.needed) + ' a month to get there (plan: ' + money_(t.planned) + ')</span>';
  else h += ' &mdash; on track';
  return h;
}

function fundReminderHtml_(t) {
  let h = '<div style="font-family:Arial,sans-serif;max-width:480px;color:#0f172a"><h2 style="margin:0 0 8px">' + t.name + ' fund reminder</h2>';
  h += '<p style="font-size:16px">' + fundLine_(t) + '</p>';
  h += '<p>' + (t.daysLeft >= 0 ? t.daysLeft + ' day' + (t.daysLeft === 1 ? '' : 's') + ' to go.' : 'The target date was ' + (-t.daysLeft) + ' day' + (t.daysLeft === -1 ? '' : 's') + ' ago.') + '</p>';
  if (t.status === 'behind') {
    h += '<p>At the current plan of ' + money_(t.planned) + ' a month the fund would reach ' + money_(t.projected) + ', which is <b>' + money_(t.shortfall) +
         ' short</b>. To reach the target, raise the set-aside on the Plan tab to about <b>' + money_(t.needed) + ' a month</b>, or add the difference in one go.</p>';
  } else if (t.status === 'on-track') {
    h += '<p>You are on track. Make sure the money is ready for the payment.</p>';
  } else if (t.status === 'overdue') {
    h += '<p>If you have already paid, set a new target date (or clear this one) in Settings. Otherwise, the fund still needs ' + money_(t.remaining) + '.</p>';
  }
  const link = PWA_URL ? PWA_URL.replace(/\/?$/, '/') + '#month' : '';
  h += '<p style="color:#64748b">Targets are set in Settings (columns N, O and Q).' + (link ? ' <a href="' + link + '">Open the app</a>' : '') + '</p></div>';
  return h;
}

/**
 * Scheduled daily (see installTriggers). Emails the summary address when a fund with a target reaches 90, 30 or 7 days
 * to go, and on the target date, as long as the target has not been reached. A fund that is on track is mentioned only
 * at 7 days and on the day. The last reminder sent is noted in Settings column P so nothing is sent twice.
 */
/** Days until the next Zakat date (the date on the Zakat tab, rolled forward by whole years once it has passed); null when none is set. */
function zakatDaysLeft_(zakatDate, today) {
  if (!zakatDate) return null;
  let d = zakatDate, guard = 0;
  while (daysBetween_(today, d) < 0 && guard++ < 200) d = (+d.slice(0, 4) + 1) + d.slice(4);
  return { date: d, days: daysBetween_(today, d) };
}

/** Emails a reminder 30 days, 7 days and on the day before the Zakat date. Each stage is sent once per date (kept in script properties). */
function checkZakatReminder_() {
  if (!SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ZAKAT_SHEET)) return;   // never create the tab just to remind
  const today = today_(), z = zakatDaysLeft_(zakatRead_().settings.zakatDate, today);
  if (!z) return;
  let stage = null;
  [30, 7, 0].forEach(function (m) { if (z.days <= m) stage = m; });
  if (stage === null) return;
  const key = z.date + '|' + stage, props = PropertiesService.getScriptProperties();
  if (props.getProperty('ZAKAT_REMINDER') === key) return;
  const when = z.days === 0 ? 'is today' : 'is in ' + z.days + ' day' + (z.days === 1 ? '' : 's') + ' (' + fmtDate_(z.date) + ')';
  sendEmail_('Zakat date ' + (z.days === 0 ? 'today' : 'in ' + z.days + ' day' + (z.days === 1 ? '' : 's')),
    '<div style="font-family:Arial,sans-serif;max-width:480px;color:#0f172a"><h2 style="margin:0 0 8px">Zakat reminder</h2><p>Your Zakat date ' + when + '.</p>' +
    '<p>Open the app, go to <b>Funds &gt; Zakat</b>, update your cash, gold, silver and debts, and check the amount due.</p></div>');
  props.setProperty('ZAKAT_REMINDER', key);
}

function checkFundReminders() {
  try { checkLoanReminders_(); } catch (e) { Logger.log('Loan reminders failed: ' + e.message); }
  try { checkBillReminders_(); } catch (e) { Logger.log('Bill reminders failed: ' + e.message); }
  try { checkZakatReminder_(); } catch (e) { Logger.log('Zakat reminder failed: ' + e.message); }
  if (!getSummaryEmails_().length) { Logger.log('No summary email in Settings!B2, so no fund reminders were sent.'); return; }
  const today = today_(), cfg = getConfig_();
  const st = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS);
  fundTargets_(today).forEach(function (t, i) {
    if (t.status === 'none' || t.status === 'reached' || t.status === 'past') return;
    let due = null;
    FUND_MILESTONES.forEach(function (m) { if (t.daysLeft <= m) due = m; });   // the smallest milestone already reached
    if (due === null) return;
    if (t.status === 'on-track' && due > 7) return;
    const key = t.targetDate + '|' + due;
    const fund = cfg.funds[i];
    if (fund.lastReminder === key) return;
    const subject = t.name + ' fund: ' + (t.daysLeft < 0 ? 'the target date has passed' : t.daysLeft === 0 ? 'due today' : t.daysLeft + ' day' + (t.daysLeft === 1 ? '' : 's') + ' to go');
    sendEmail_(subject, fundReminderHtml_(t));
    st.getRange(fund.row, 16).setValue(key);
  });
}

// ======================================================================
// Summaries, reflections and email
// ======================================================================

/** Numbers for one week block (days 1-7, 8-14...) or one month, containing dateStr. */
function computeStats_(rows, period, dateStr, cfg, detail) {
  const y = +dateStr.slice(0, 4), m = +dateStr.slice(5, 7), day = +dateStr.slice(8, 10);
  const dim = new Date(y, m, 0).getDate();
  const ym = dateStr.slice(0, 7);
  let a = 1, b = dim, label;
  if (period === 'week') {
    const wi = Math.floor((day - 1) / 7);
    a = wi * 7 + 1; b = Math.min(a + 6, dim);
    label = 'Week ' + (wi + 1) + ' (' + MONTH_NAMES[m - 1].slice(0, 3) + ' ' + a + '-' + b + ')';
  } else {
    label = MONTH_NAMES[m - 1] + ' ' + y;
  }
  const byType = { Needs: 0, Wants: 0, Culture: 0, Extra: 0 };
  const cats = {}, dailyFlex = {}, weekFlex = [0, 0, 0, 0, 0];
  let flex = 0, fixedPaid = 0, savingsPaid = 0, count = 0;
  rows.forEach(function (r) {
    if (r.ds.slice(0, 7) !== ym) return;
    const d = +r.ds.slice(8, 10);
    if (d < a || d > b) return;
    if (r.type === 'Savings') { savingsPaid += r.amt; return; }
    if (cfg.fixed.indexOf(r.cat) !== -1) { fixedPaid += r.amt; return; }
    flex += r.amt; count++;
    byType[byType.hasOwnProperty(r.type) ? r.type : 'Extra'] += r.amt;
    cats[r.cat] = (cats[r.cat] || 0) + r.amt;
    dailyFlex[d] = (dailyFlex[d] || 0) + r.amt;
    weekFlex[Math.floor((d - 1) / 7)] += r.amt;
  });
  const plan = planFor_(dateStr);
  const allowance = plan ? (period === 'week' ? plan.free / dim * (b - a + 1) : plan.free) : null;
  const top = Object.keys(cats).map(function (c) { return { category: c, amount: Math.round(cats[c]) }; })
    .sort(function (x, y2) { return y2.amount - x.amount; }).slice(0, 3);
  const out = {
    period: period, label: label, from: ym + '-' + ('0' + a).slice(-2), to: ym + '-' + ('0' + b).slice(-2),
    spent: Math.round(flex), fixedPaid: Math.round(fixedPaid), savingsPaid: Math.round(savingsPaid), count: count,
    byType: { Needs: Math.round(byType.Needs), Wants: Math.round(byType.Wants), Culture: Math.round(byType.Culture), Extra: Math.round(byType.Extra) },
    top: top, hasPlan: !!plan, allowance: allowance === null ? null : Math.round(allowance),
    remaining: allowance === null ? null : Math.round(allowance - flex),
    income: plan ? plan.income : null, goal: plan ? plan.savings : null,
    leftAfterSpending: plan ? Math.round(plan.income - flex - fixedPaid) : null
  };
  if (detail) {   // extra figures for the app's Month tab
    out.byCategory = Object.keys(cats).map(function (c) { return { category: c, amount: Math.round(cats[c]) }; })
      .sort(function (x, y2) { return y2.amount - x.amount; }).slice(0, 12);
    out.daily = [];
    for (let d = a; d <= b; d++) out.daily.push({ d: d, spent: Math.round(dailyFlex[d] || 0) });
    if (period === 'month') {
      out.weeks = [];
      for (let w = 0; w * 7 < dim; w++) {
        const ws = w * 7 + 1, we = Math.min(ws + 6, dim);
        out.weeks.push({ label: ws + '-' + we, spent: Math.round(weekFlex[w]), allowance: plan ? Math.round(plan.free / dim * (we - ws + 1)) : null });
      }
    }
  }
  return out;
}

function shiftDate_(dateStr, days) {
  const t = Date.UTC(+dateStr.slice(0, 4), +dateStr.slice(5, 7) - 1, +dateStr.slice(8, 10) + days);
  const d = new Date(t);
  return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
}

/** The period before the one containing dateStr: the previous week block, or the previous month. */
function previousDate_(period, dateStr) {
  return period === 'week' ? shiftDate_(dateStr, -7) : shiftDate_(dateStr.slice(0, 7) + '-01', -1);
}

function summaryFor_(p) {
  const period = p.period === 'week' ? 'week' : 'month';
  const dateStr = cleanDate_(p.date || today_());
  if (!dateStr) return { ok: false, error: 'Invalid date' };
  const cfg = getConfig_();
  const rows = readExpenses_();
  const stats = computeStats_(rows, period, dateStr, cfg, !!p.detail);
  const prev = computeStats_(rows, period, previousDate_(period, dateStr), cfg, !!p.detail);
  const res = { ok: true, stats: stats, prev: { label: prev.label, spent: prev.spent } };
  if (p.detail && prev.byCategory) res.prev.byCategory = prev.byCategory;   // for the app's 'compared with last month' lines
  if (p.detail) { res.funds = fundBalances_(dateStr); res.targets = fundTargets_(today_()); res.limits = categoryLimits_(rows, dateStr.slice(0, 7), cfg); res.allowances = personalAllowances_(rows, dateStr.slice(0, 7), cfg); }   // for the app's Month tab
  return res;
}

function saveReflection_(p, auth) {
  const kind = p.kind === 'Weekly' ? 'Weekly' : 'Monthly';
  const dateStr = cleanDate_(p.date || today_());
  if (!dateStr) return { ok: false, error: 'Invalid date' };
  const clip = function (s) { return String(s || '').trim().slice(0, 1500); };
  const q1 = clip(p.q1), q2 = clip(p.q2), q3 = clip(p.q3);
  if (!q1 && !q2 && !q3) return { ok: false, error: 'Invalid reflection' };
  const id = String(p.id || '').trim().slice(0, 60);
  return withLock_(function () {
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(REFLECTIONS);
    const last = sh.getLastRow();
    if (id && last > 1) {
      const start = Math.max(2, last - 99);
      if (sh.getRange(start, 9, last - start + 1, 1).getValues().flat().indexOf(id) !== -1) return { ok: true, duplicate: true };
    }
    const stats = computeStats_(readExpenses_(), kind === 'Weekly' ? 'week' : 'month', dateStr, getConfig_());
    const numbers = 'Spent ' + stats.spent + (stats.allowance !== null ? ' of ' + stats.allowance : '') +
      '; Needs ' + stats.byType.Needs + ', Wants ' + stats.byType.Wants + ', Culture ' + stats.byType.Culture + ', Extra ' + stats.byType.Extra +
      (stats.leftAfterSpending !== null && kind === 'Monthly' ? '; left after spending ' + stats.leftAfterSpending + ' (goal ' + stats.goal + ')' : '');
    sh.appendRow([new Date(), auth.person, kind, stats.label, q1, q2, q3, numbers, id]);
    return { ok: true };
  });
}

function getSummaryEmails_() { return getConfig_().summaryEmails; }

function money_(n) {
  return getConfig_().currency + ' ' + String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** The HTML for the weekly and monthly emails. */
function summaryHtml_(title, s, prev, funds, monthStats, targets, limits, allowances) {
  const row = function (a, b) { return '<tr><td style="padding:3px 12px 3px 0">' + a + '</td><td style="padding:3px 0;text-align:right"><b>' + b + '</b></td></tr>'; };
  let h = '<div style="font-family:Arial,sans-serif;max-width:480px;color:#0f172a">';
  h += '<h2 style="margin:0 0 4px">' + title + '</h2><div style="color:#64748b;margin-bottom:12px">' + s.label + '</div>';
  if (s.allowance !== null) {
    const over = s.remaining < 0;
    h += '<p style="font-size:16px">Spent <b>' + money_(s.spent) + '</b> of ' + money_(s.allowance) + ' &mdash; ' +
      (over ? '<b style="color:#b91c1c">over by ' + money_(s.remaining) + '</b>' : '<b style="color:#15803d">' + money_(s.remaining) + ' left</b>') + '</p>';
  } else {
    h += '<p style="font-size:16px">Spent <b>' + money_(s.spent) + '</b> <span style="color:#64748b">(add this month\'s income on the Plan tab to see your allowance)</span></p>';
  }
  if (prev && prev.spent > 0) {
    const diff = Math.round((s.spent - prev.spent) / prev.spent * 100);
    h += '<p style="color:#64748b;margin-top:0">Before: ' + money_(prev.spent) + ' (' + (diff === 0 ? 'no change' : (diff > 0 ? 'up ' : 'down ') + Math.abs(diff) + '%') + ')</p>';
  }
  h += '<table style="border-collapse:collapse;width:100%">' +
    row('Needs', money_(s.byType.Needs)) + row('Wants', money_(s.byType.Wants)) + row('Culture', money_(s.byType.Culture)) + row('Extra', money_(s.byType.Extra)) +
    (s.fixedPaid ? row('Fixed costs paid', money_(s.fixedPaid)) : '') + '</table>';
  if (s.top.length) h += '<p style="margin-bottom:4px"><b>Top categories</b></p>' + s.top.map(function (t) { return t.category + ': ' + money_(t.amount); }).join('<br>');
  if (s.period === 'month' && s.leftAfterSpending !== null) {
    h += '<p><b>Left after spending:</b> ' + (s.leftAfterSpending < 0 ? '-' : '') + money_(s.leftAfterSpending) + ' (savings goal ' + money_(s.goal) + ')</p>';
  } else if (monthStats && monthStats.allowance !== null) {
    h += '<p style="color:#64748b">This month so far: ' + money_(monthStats.spent) + ' of ' + money_(monthStats.allowance) + '</p>';
  }
  if (funds && funds.length) h += '<p><b>Funds:</b> ' + funds.map(function (f) { return f.name + ' ' + (f.balance < 0 ? '-' : '') + money_(f.balance); }).join(' &middot; ') + '</p>';
  const tl = (targets || []).filter(function (t) { return t.target > 0 && t.targetDate; });
  if (tl.length) h += '<p style="margin-bottom:4px"><b>Fund targets</b></p>' + tl.map(fundLine_).join('<br>');
  const warnAt = getConfig_().warnAt;
  const lm = (limits || []).filter(function (l) { return l.limit > 0 && l.spent / l.limit * 100 >= warnAt; });
  if (lm.length) {
    h += '<p style="margin-bottom:4px"><b>Category limits</b></p>' + lm.map(function (l) {
      const name = String(l.category).replace(/&/g, '&amp;').replace(/</g, '&lt;');
      return name + ': ' + money_(l.spent) + ' of ' + money_(l.limit) + ' (' + Math.round(l.spent / l.limit * 100) + '%)' +
        (l.spent > l.limit ? ' <span style="color:#b91c1c">over by ' + money_(l.spent - l.limit) + '</span>' : '');
    }).join('<br>');
  }
  if (allowances && allowances.length) {
    h += '<p style="margin-bottom:4px"><b>Personal allowances</b></p>' + allowances.map(function (a) {
      const name = String(a.person).replace(/&/g, '&amp;').replace(/</g, '&lt;');
      return name + ': ' + money_(a.spent) + ' of ' + money_(a.allowance) + ' (' + a.pct + '%)' + (a.spent > a.allowance ? ' <span style="color:#b91c1c">over by ' + money_(a.spent - a.allowance) + '</span>' : '');
    }).join('<br>');
  }
  const link = PWA_URL ? PWA_URL.replace(/\/?$/, '/') + '#reflect' : '';
  h += '<p style="margin-top:18px">Take two minutes to reflect: what went well, and what will you do differently?' +
    (link ? ' <a href="' + link + '">Open the app</a>' : '') + '</p></div>';
  return h;
}

function sendEmail_(subject, html, pdfName) {
  const to = getSummaryEmails_().join(',');
  if (!to) { Logger.log('No summary email set in Settings!B2, nothing sent.'); return; }
  const mail = { to: to, subject: subject, htmlBody: html, name: 'Family Expense Tracker' };
  if (pdfName) {   // the same report as a PDF; if the conversion fails the email still goes out without it
    try { mail.attachments = [Utilities.newBlob('<meta charset="utf-8">' + html, 'text/html', pdfName + '.html').getAs('application/pdf').setName(pdfName + '.pdf')]; }
    catch (e) { Logger.log('PDF not attached: ' + e); }
  }
  MailApp.sendEmail(mail);
}

/** Scheduled (see installTriggers): the budget week and the month so far. */
function sendWeeklySummary() {
  const cfg = getConfig_(), today = today_(), rows = readExpenses_();
  const wk = computeStats_(rows, 'week', today, cfg);
  const prev = computeStats_(rows, 'week', previousDate_('week', today), cfg);
  const mo = computeStats_(rows, 'month', today, cfg);
  sendEmail_('Weekly money summary: ' + wk.label, summaryHtml_('Your weekly summary', wk, prev, fundBalances_(today), mo, fundTargets_(today), categoryLimits_(rows, today.slice(0, 7), cfg), personalAllowances_(rows, today.slice(0, 7), cfg)));
}

/** Scheduled on the 1st of the month: the month that just ended. */
function sendMonthlySummary() {
  const cfg = getConfig_(), rows = readExpenses_();
  const last = previousDate_('month', today_());
  const mo = computeStats_(rows, 'month', last, cfg);
  const prev = computeStats_(rows, 'month', previousDate_('month', last), cfg);
  sendEmail_('Monthly money summary: ' + mo.label, summaryHtml_('Your monthly summary', mo, prev, fundBalances_(last), null, fundTargets_(today_()), categoryLimits_(rows, last.slice(0, 7), cfg), personalAllowances_(rows, last.slice(0, 7), cfg)), 'Monthly summary ' + last.slice(0, 7));
}

// ======================================================================
// Recurring expenses
// ======================================================================

/**
 * Scheduled daily (see installTriggers). For every active row on the Recurring tab, adds this month's expense
 * once its day of the month has arrived. Missed days are caught up, and an expense is never added twice.
 */
function runRecurring() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RECURRING);
  if (!sh || sh.getLastRow() < 2) return;
  const cfg = getConfig_(), today = today_(), ym = today.slice(0, 7);
  const dim = new Date(+today.slice(0, 4), +today.slice(5, 7), 0).getDate();
  const people = cfg.people;
  const asYm = function (v) { return v instanceof Date ? dayStr_(v).slice(0, 7) : String(v || '').slice(0, 7); };

  sh.getRange(2, 1, sh.getLastRow() - 1, 11).getValues().forEach(function (r, i) {
    const name = String(r[0]).trim();
    if (!name || String(r[9]).trim().toLowerCase() !== 'yes') return;
    const amount = Number(r[1]);
    if (!(amount > 0)) return;
    if (r[7] instanceof Date && asYm(r[7]) > ym) return;               // not started yet
    if (r[8] instanceof Date && asYm(r[8]) < ym) return;               // already ended
    if (asYm(r[10]) === ym) return;                                    // already added this month
    const dueDay = Math.min(Math.max(parseInt(r[6], 10) || 1, 1), dim);
    if (+today.slice(8, 10) < dueDay) return;                          // not due yet

    const dueStr = ym + '-' + ('0' + dueDay).slice(-2);
    const v = validateEntry_({ amount: amount, category: r[2], payment: r[3], remarks: r[4] || name, date: dueStr, time: '08:00' }, cfg);
    if (v.error) { Logger.log('Recurring "' + name + '" skipped: ' + v.error); return; }
    const person = String(r[5] || '').trim() || (people[0] ? people[0].name : 'Unknown');
    const f = v.fields;
    f.person = person; f.device = 'Recurring'; f.id = 'rec-' + personKey_(name) + '-' + ym;
    const res = withLock_(function () { return addExpense_(f, cfg); });
    if (res.ok) sh.getRange(i + 2, 11).setValue(ym);
    else Logger.log('Recurring "' + name + '" failed: ' + res.error);
  });
}

/** Run once. Creates the daily recurring check, the weekly email (Sunday evening) and the monthly email (1st). */
function installTriggers() {
  const mine = ['runRecurring', 'sendWeeklySummary', 'sendMonthlySummary', 'checkFundReminders', 'runBackup', 'sendLoggingNudge'];
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (mine.indexOf(t.getHandlerFunction()) !== -1) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('runRecurring').timeBased().everyDays(1).atHour(6).create();
  ScriptApp.newTrigger('checkFundReminders').timeBased().everyDays(1).atHour(7).create();
  ScriptApp.newTrigger('sendWeeklySummary').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(20).create();
  ScriptApp.newTrigger('sendMonthlySummary').timeBased().onMonthDay(1).atHour(8).create();
  ScriptApp.newTrigger('runBackup').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(2).create();
  ScriptApp.newTrigger('sendLoggingNudge').timeBased().everyDays(1).atHour(21).create();
  Logger.log('Triggers installed: recurring daily ~6am, fund reminders daily ~7am, weekly summary Sunday ~8pm, monthly summary on the 1st ~8am, backup Sunday ~2am, evening reminder daily ~9pm if Settings B7 is Yes (script time zone).');
}

// ======================================================================
// Evening reminder to log the day's expenses
// ======================================================================
// Off by default: Settings B7 = Yes turns it on. Each evening (about 9pm, script time zone) everyone who has an email address in Settings
// and has not logged anything today gets one short email. Entries added by the Recurring tab and fund transfers do not count as logging.

/** Part of the daily set-up: runs from a trigger. Safe to run by hand: it sends at most once a day. */
function sendLoggingNudge() {
  const st = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS);
  if (!st || String(st.getRange('B7').getValue()).trim().toLowerCase() !== 'yes') return { sent: 0, off: true };
  const props = PropertiesService.getScriptProperties(), today = today_();
  if (props.getProperty('LAST_NUDGE') === today) return { sent: 0, already: true };
  const cfg = getConfig_(), ex = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(EXPENSES), last = ex.getLastRow(), logged = {};
  if (last > 1) ex.getRange(2, 1, last - 1, 12).getValues().forEach(function (r) {
    if (!(r[0] instanceof Date) || dayStr_(r[0]) !== today) return;
    if (String(r[7]) === 'Recurring' || String(r[7]) === 'Transfer') return;
    logged[plainKey_(r[8])] = true;
  });
  let sent = 0;
  (cfg.people || []).forEach(function (pp) {
    const name = typeof pp === 'string' ? pp : pp.name, to = personEmail_(name);
    if (!name || !to || logged[plainKey_(name)]) return;
    MailApp.sendEmail({ to: to, subject: 'Have you logged today\'s expenses?', name: 'Family Expense Tracker',
      htmlBody: '<p>Assalam o alaikum ' + String(name).replace(/&/g, '&amp;').replace(/</g, '&lt;') + ',</p><p>Nothing has been logged for you today yet. Open the app and add what you spent, it takes a few taps (and works without internet). If you spent nothing today, you can ignore this message.</p>' });
    sent++;
  });
  props.setProperty('LAST_NUDGE', today);
  return { sent: sent };
}

// ======================================================================
// Zakat helper
// ======================================================================
// A calculator, not a fatwa. The rules it follows (and which the user can change in the sheet or the app):
//   - Zakat is 2.5% (1/40) of net zakatable wealth held for a lunar year, when that wealth reaches the nisab.
//   - The nisab is 87.48 g of gold (7.5 tola) or 612.36 g of silver (52.5 tola), at the price per gram the user enters.
//     Which standard to use is the user's choice (many use silver for mixed assets, gold when everything is in gold).
//   - Net wealth = what is owned (gold, silver, cash, business, investments, money owed to you, and the funds you include)
//     minus debts that are due. What counts as zakatable and as a deductible debt differs between schools, so every item is the user's own.
//   - Zakat already paid (from the Zakat fund since a date, plus anything paid elsewhere, such as deducted by a bank) is taken off.

const ZAKAT_SHEET = 'Zakat';
const NISAB_SILVER_G = 612.36;   // 52.5 tola
const NISAB_GOLD_G = 87.48;      // 7.5 tola
const ZAKAT_ASSET_GROUPS = ['Cash and bank', 'Business', 'Investments', 'Money owed to you', 'Other'];
const ZAKAT_DEBT_GROUP = 'Debts due';
const ZAKAT_MAX_ITEMS = 100, ZAKAT_MAX_HISTORY = 60;

/** A number the user typed: blank is 0, anything not a plain non-negative number is NaN. */
function zakatParse_(v) {
  const t = String(v === null || v === undefined ? '' : v).replace(/,/g, '').trim();
  if (t === '') return 0;
  const n = Number(t);
  return isFinite(n) && n >= 0 && n < 1e13 ? n : NaN;
}
function zakatNum_(v) { const n = zakatParse_(v); return isNaN(n) ? 0 : n; }
function zakatAddDays_(dateStr, n) {
  const d = new Date(Date.UTC(+dateStr.slice(0, 4), +dateStr.slice(5, 7) - 1, +dateStr.slice(8, 10) + n));
  return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
}

/** The fund that holds Zakat money: the one named in the Zakat tab, else a fund called Zakat, else one with "zakat" in its name or category. */
function zakatFundOf_(cfg, name) {
  const byName = function (n) { return cfg.funds.filter(function (f) { return norm_(f.name) === norm_(n); })[0]; };
  if (String(name || '').trim()) { const f = byName(name); if (f) return f; }
  return byName('zakat') || cfg.funds.filter(function (f) { return /zakat/i.test(f.name + ' ' + f.category); })[0] || null;
}

/**
 * The calculation, in one place. settings: { standard, goldPrice, silverPrice, goldGrams, silverGrams, paidElsewhere, fundsOut:[names] };
 * items: [{ type: 'asset'|'debt', amount }]; funds: [{ name, balance }]; paidFromFund: Zakat already paid out of the Zakat fund.
 * Zakat is due on the whole net wealth (not only the part above the nisab) once it reaches the nisab. It is rounded up to the rupee.
 */
function zakatCalc_(settings, items, funds, paidFromFund) {
  const rnd = Math.round;
  const goldValue = rnd(settings.goldGrams * settings.goldPrice), silverValue = rnd(settings.silverGrams * settings.silverPrice);
  let itemsAssets = 0, debts = 0;
  items.forEach(function (it) { if (it.type === 'debt') debts += it.amount; else itemsAssets += it.amount; });
  let fundsTotal = 0;
  funds.forEach(function (f) { if ((settings.fundsOut || []).map(norm_).indexOf(norm_(f.name)) === -1) fundsTotal += f.balance; });
  itemsAssets = rnd(itemsAssets); debts = rnd(debts); fundsTotal = rnd(fundsTotal);
  const assets = goldValue + silverValue + itemsAssets + fundsTotal;
  const net = Math.max(0, assets - debts);
  const nisabSilver = settings.silverPrice > 0 ? rnd(NISAB_SILVER_G * settings.silverPrice) : null;
  const nisabGold = settings.goldPrice > 0 ? rnd(NISAB_GOLD_G * settings.goldPrice) : null;
  const dueAt = function (nisab) { return nisab !== null && net > 0 && net >= nisab ? Math.ceil(net / 40 - 1e-9) : 0; };
  const nisab = settings.standard === 'gold' ? nisabGold : nisabSilver;
  const due = dueAt(nisab);
  const paidTotal = rnd(paidFromFund + settings.paidElsewhere);
  return { goldValue: goldValue, silverValue: silverValue, itemsAssets: itemsAssets, fundsTotal: fundsTotal, assets: assets, debts: debts, net: net,
           standard: settings.standard, nisab: nisab, nisabSilver: nisabSilver, nisabGold: nisabGold,
           status: nisab === null ? 'need-price' : (due > 0 ? 'due' : 'below'),
           due: due, dueSilver: nisabSilver === null ? null : dueAt(nisabSilver), dueGold: nisabGold === null ? null : dueAt(nisabGold),
           paid: { fromFund: rnd(paidFromFund), elsewhere: rnd(settings.paidElsewhere), total: paidTotal }, remaining: Math.max(0, due - paidTotal) };
}

/** The Zakat tab, made on first use: the settings (A4:B13), the items (A15:G115) and the saved yearly records (J15:Q75). */
function ensureZakatSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(ZAKAT_SHEET);
  if (sh) return sh;
  sh = ss.insertSheet(ZAKAT_SHEET);
  const zf = zakatFundOf_(getConfig_(), '');
  sh.getRange('A1').setValue('Zakat calculator').setFontSize(16).setFontWeight('bold');
  sh.getRange('A2').setValue('A calculator, not a fatwa. The figures are yours; ask a scholar about anything you are unsure of. Edit it in the app (Funds > Zakat calculator) or here.');
  sh.getRange(4, 1, 10, 1).setValues([['Nisab standard (silver or gold)'], ['Gold price per gram (PKR)'], ['Silver price per gram (PKR)'], ['Gold owned (grams)'], ['Silver owned (grams)'],
    ['Zakat date (yyyy-mm-dd)'], ['Count Zakat payments since (yyyy-mm-dd)'], ['Zakat fund'], ['Zakat paid elsewhere (PKR)'], ['Funds left out (names, comma separated)']]);
  sh.getRange(4, 2, 10, 1).setValues([['silver'], [0], [0], [0], [0], [''], [''], [zf ? zf.name : ''], [0], [zf ? zf.name : '']]);
  sh.getRange('A4:A13').setFontWeight('bold');
  sh.getRange('A15:G15').setValues([['ID', 'Type', 'Group', 'Description', 'Amount (PKR)', 'Notes', 'Updated by']]).setFontWeight('bold');
  sh.getRange('J15:Q15').setValues([['Date saved', 'Zakat date', 'Zakatable wealth', 'Nisab', 'Standard', 'Zakat due', 'Paid', 'Saved by']]).setFontWeight('bold');
  return sh;
}

function zakatRead_() {
  const sh = ensureZakatSheet_();
  const v = sh.getRange(4, 2, 10, 1).getValues().map(function (r) { return r[0]; });
  const dateOf = function (x) { return x instanceof Date ? dayStr_(x) : (cleanDate_(x) || ''); };
  const settings = { standard: String(v[0]).trim().toLowerCase() === 'gold' ? 'gold' : 'silver', goldPrice: zakatNum_(v[1]), silverPrice: zakatNum_(v[2]),
    goldGrams: zakatNum_(v[3]), silverGrams: zakatNum_(v[4]), zakatDate: dateOf(v[5]), paidFrom: dateOf(v[6]), zakatFund: String(v[7] || '').trim(),
    paidElsewhere: zakatNum_(v[8]), fundsOut: String(v[9] || '').split(',').map(function (x) { return x.trim(); }).filter(String) };
  const items = [];
  sh.getRange(16, 1, ZAKAT_MAX_ITEMS, 7).getValues().forEach(function (r) {
    if (!String(r[0] || '').trim() && !String(r[3] || '').trim()) return;
    items.push({ id: String(r[0] || '').trim(), type: String(r[1]).toLowerCase() === 'debt' ? 'debt' : 'asset', group: String(r[2] || ''),
                 description: String(r[3] || ''), amount: zakatNum_(r[4]), note: String(r[5] || ''), by: String(r[6] || '') });
  });
  return { settings: settings, items: items };
}

/** What has been paid out of the Zakat fund (spending only, never deposits) from a date until now. */
function zakatPaid_(fund, from) {
  const ex = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(EXPENSES), last = ex.getLastRow();
  let sum = 0;
  if (last > 1) {
    ex.getRange(2, 1, last - 1, 12).getValues().forEach(function (r) {
      if (!(r[0] instanceof Date) || String(r[3]) !== fund.category) return;
      if (String(r[7]) === 'Recurring' || String(r[11]) === 'Deposit') return;
      if (dayStr_(r[0]) >= from) sum += Number(r[4]) || 0;
    });
  }
  return Math.round(sum);
}

function zakatHistory_() {
  const sh = ensureZakatSheet_(), out = [];
  sh.getRange(16, 10, ZAKAT_MAX_HISTORY, 8).getValues().forEach(function (r) {
    if (!r[0] && !r[1] && !r[5]) return;
    out.push({ saved: r[0] instanceof Date ? dayStr_(r[0]) : String(r[0] || ''), zakatDate: r[1] instanceof Date ? dayStr_(r[1]) : String(r[1] || ''),
               net: Number(r[2]) || 0, nisab: Number(r[3]) || 0, standard: String(r[4] || ''), due: Number(r[5]) || 0, paid: Number(r[6]) || 0, by: String(r[7] || '') });
  });
  return out.reverse();   // newest first
}

/** Everything the app's Zakat calculator shows: the saved inputs, the funds' balances, the result and the saved yearly records. */
/** Your own open loans for the Zakat calculator: what is owed to you and what you owe. Others' loans are left out so one loan is never counted in two people's Zakat. */
function zakatLoans_(auth) {
  if (!auth || !auth.person) return { owedToYou: 0, youOwe: 0, count: 0 };
  const data = readLoans_(), today = today_();
  const mine = data.loans.filter(function (l) { return plainKey_(l.owner) === plainKey_(auth.person); }).map(function (l) { return loanView_(l, data.pays, today, auth); });
  const t = loanTotals_(mine);
  return { owedToYou: t.owedToYou, youOwe: t.youOwe, count: t.open };
}

function zakatGet_(auth) {
  const today = today_(), st = zakatRead_(), cfg = getConfig_(), targets = fundTargets_(today);
  const funds = cfg.funds.map(function (f, i) { return { name: f.name, category: f.category, balance: targets[i] ? targets[i].balance : 0 }; });
  const zf = zakatFundOf_(cfg, st.settings.zakatFund);
  const paidFrom = st.settings.paidFrom || zakatAddDays_(today, -365);
  const paidFromFund = zf ? zakatPaid_(zf, paidFrom) : 0;
  return { ok: true, v: 1, today: today, settings: st.settings, items: st.items, funds: funds, zakatFund: zf ? zf.name : '', paidFrom: paidFrom, paidFromFund: paidFromFund,
           result: zakatCalc_(st.settings, st.items, funds, paidFromFund), history: zakatHistory_(), loans: zakatLoans_(auth),
           constants: { nisabSilverGrams: NISAB_SILVER_G, nisabGoldGrams: NISAB_GOLD_G, rate: 0.025 } };
}

/** Zakat paid out of a fund from a date (the app asks again when the date or the fund is changed before saving). */
function zakatPaidFor_(p) {
  const cfg = getConfig_(), zf = zakatFundOf_(cfg, p.fund);
  const from = cleanDate_(p.from);
  if (!from) return { ok: false, error: 'Invalid date' };
  return { ok: true, fund: zf ? zf.name : '', from: from, paid: zf ? zakatPaid_(zf, from) : 0 };
}

function zakatSave_(p, auth) {
  const s = p.settings || {}, list = Array.isArray(p.items) ? p.items : [], cfg = getConfig_();
  if (list.length > ZAKAT_MAX_ITEMS) return { ok: false, error: 'Too many items' };
  const standard = String(s.standard || 'silver').toLowerCase();
  if (standard !== 'silver' && standard !== 'gold') return { ok: false, error: 'Invalid standard' };
  const nums = {};
  const bad = ['goldPrice', 'silverPrice', 'goldGrams', 'silverGrams', 'paidElsewhere'].some(function (k) { nums[k] = zakatParse_(s[k]); return isNaN(nums[k]); });
  if (bad) return { ok: false, error: 'Invalid amount' };
  const zakatDate = String(s.zakatDate || '').trim() ? cleanDate_(s.zakatDate) : '', paidFrom = String(s.paidFrom || '').trim() ? cleanDate_(s.paidFrom) : '';
  if (zakatDate === null || paidFrom === null) return { ok: false, error: 'Invalid date' };
  let zakatFund = '';
  if (String(s.zakatFund || '').trim()) {
    const f = zakatFundOf_(cfg, s.zakatFund);
    if (!f || norm_(f.name) !== norm_(s.zakatFund)) return { ok: false, error: 'Fund not found' };
    zakatFund = f.name;
  }
  const fundsOut = (Array.isArray(s.fundsOut) ? s.fundsOut : []).map(function (n) { const f = cfg.funds.filter(function (x) { return norm_(x.name) === norm_(n); })[0]; return f ? f.name : ''; }).filter(String);
  const items = [];
  for (let i = 0; i < list.length; i++) {
    const it = list[i] || {}, type = String(it.type) === 'debt' ? 'debt' : (String(it.type) === 'asset' ? 'asset' : '');
    const description = String(it.description || '').trim().slice(0, 80), amount = zakatParse_(it.amount);
    if (!type || !description) return { ok: false, error: 'Invalid item' };
    if (isNaN(amount)) return { ok: false, error: 'Invalid amount' };
    const group = type === 'debt' ? ZAKAT_DEBT_GROUP : (ZAKAT_ASSET_GROUPS.indexOf(String(it.group)) >= 0 ? String(it.group) : 'Other');
    const id = /^[A-Za-z0-9-]{4,40}$/.test(String(it.id || '')) ? String(it.id) : Utilities.getUuid().replace(/-/g, '').slice(0, 8);
    items.push({ id: id, type: type, group: group, description: description, amount: amount, note: String(it.note || '').trim().slice(0, 200) });
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ensureZakatSheet_();
    sh.getRange(4, 2, 10, 1).setValues([[standard], [nums.goldPrice], [nums.silverPrice], [nums.goldGrams], [nums.silverGrams], [zakatDate], [paidFrom], [zakatFund], [nums.paidElsewhere], [fundsOut.join(', ')]]);
    const rows = items.map(function (it) { return [it.id, it.type === 'debt' ? 'Debt' : 'Asset', it.group, it.description, it.amount, it.note, auth.person]; });
    while (rows.length < ZAKAT_MAX_ITEMS) rows.push(['', '', '', '', '', '', '']);
    sh.getRange(16, 1, ZAKAT_MAX_ITEMS, 7).setValues(rows);
    audit_(auth.person, 'Zakat calculator saved', items.length + ' items, standard ' + standard);
  } finally { lock.releaseLock(); }
  return zakatGet_(auth);
}

/** Keeps this year's calculation in the Zakat tab's records (a record for the same Zakat date is replaced). */
function zakatSnapshot_(auth) {
  const g = zakatGet_(), r = g.result;
  if (r.status === 'need-price') return { ok: false, error: 'Enter the metal price first' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ensureZakatSheet_();
    const rows = sh.getRange(16, 10, ZAKAT_MAX_HISTORY, 8).getValues().filter(function (x) { return x[0] || x[1] || x[5]; });
    const row = [g.today, g.settings.zakatDate, r.net, r.nisab, r.standard, r.due, r.paid.total, auth.person];
    const at = g.settings.zakatDate ? rows.findIndex(function (x) { return (x[1] instanceof Date ? dayStr_(x[1]) : String(x[1])) === g.settings.zakatDate; }) : -1;
    if (at >= 0) rows[at] = row; else rows.push(row);
    while (rows.length > ZAKAT_MAX_HISTORY) rows.shift();
    while (rows.length < ZAKAT_MAX_HISTORY) rows.push(['', '', '', '', '', '', '', '']);
    sh.getRange(16, 10, ZAKAT_MAX_HISTORY, 8).setValues(rows);
    audit_(auth.person, 'Zakat record saved', 'Zakat date ' + (g.settings.zakatDate || 'none') + ', due ' + r.due);
  } finally { lock.releaseLock(); }
  return { ok: true, history: zakatHistory_() };
}

/**
 * Sets the Zakat fund's target to what is still to be paid (Settings N and O), and makes the fund count its BALANCE (Q), so the fund's
 * progress shows how much of the money still to be paid is already set aside. The reminders start again for the new target.
 */
function zakatApplyTarget_(p, auth) {
  const cfg = getConfig_(), g = zakatGet_(), zf = zakatFundOf_(cfg, p.fund || g.zakatFund);
  const date = cleanDate_(p.date);
  if (!zf) return { ok: false, error: 'No Zakat fund' };
  if (!date || date < today_()) return { ok: false, error: 'Invalid date' };
  if (g.result.status === 'need-price') return { ok: false, error: 'Enter the metal price first' };
  if (g.result.remaining <= 0) return { ok: false, error: 'Nothing is due' };
  const st = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS);
  st.getRange(zf.row, 14, 1, 3).setValues([[g.result.remaining, date, '']]);   // N: target, O: date, P: last reminder (cleared)
  st.getRange(zf.row, 17).setValue('Balance');
  audit_(auth.person, 'Zakat fund target set', zf.name + ': ' + g.result.remaining + ' by ' + date);
  return { ok: true, fund: zf.name, target: g.result.remaining, date: date, basis: 'balance' };
}

// ======================================================================
// Payment modes in groups
// ======================================================================

/**
 * Puts the grouped payment modes (DEFAULT_PAYMENT_GROUPS) into Settings J (mode) and K (group), with the usage note on each mode.
 * Nothing is lost: a mode that your entries or recurring rows already use but that is not in the new list is kept under the group
 * "Older names", so old entries stay valid and can still be edited. Returns the counts.
 */
function loadPaymentGroups_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), st = ss.getSheetByName(SETTINGS);
  const known = {};
  DEFAULT_PAYMENT_GROUPS.forEach(function (r) { known[norm_(r[1])] = true; });
  const older = [];
  const add = function (v) {
    const x = String(v || '').trim();
    if (x && !known[norm_(x)] && !older.some(function (o) { return norm_(o) === norm_(x); })) older.push(x);
  };
  st.getRange('J2:J40').getValues().forEach(function (r) { add(r[0]); });
  const ex = ss.getSheetByName(EXPENSES), rc = ss.getSheetByName(RECURRING);
  if (ex && ex.getLastRow() > 1) ex.getRange(2, 6, ex.getLastRow() - 1, 1).getValues().forEach(function (r) { add(r[0]); });
  if (rc && rc.getLastRow() > 1) rc.getRange(2, 4, rc.getLastRow() - 1, 1).getValues().forEach(function (r) { add(r[0]); });
  const rows = DEFAULT_PAYMENT_GROUPS.map(function (r) { return [r[1], r[0]]; }).concat(older.map(function (x) { return [x, 'Older names']; })).slice(0, 39);
  const notes = DEFAULT_PAYMENT_GROUPS.map(function (r) { return [r[2]]; }).concat(older.map(function () { return ['']; })).slice(0, 39);
  const blank = [], blankNotes = [];
  for (let i = 0; i < 39; i++) { blank.push(['', '']); blankNotes.push(['']); }
  st.getRange('J1:K1').setValues([['Payment modes', 'Payment group']]).setFontWeight('bold');
  st.getRange(2, 10, 39, 2).setValues(blank);
  st.getRange(2, 10, 39, 1).setNotes(blankNotes);
  st.getRange(2, 10, rows.length, 2).setValues(rows);
  st.getRange(2, 10, rows.length, 1).setNotes(notes);
  const groups = {};
  rows.forEach(function (r) { groups[r[1]] = true; });
  bumpData_();
  return { modes: DEFAULT_PAYMENT_GROUPS.length, groups: Object.keys(groups).length, older: older.length, olderNames: older };
}

/** Menu item: loads the grouped list after asking. */
function loadPaymentGroups() {
  const ui = SpreadsheetApp.getUi();
  const ok = ui.alert('Load the grouped payment modes',
    'This replaces the payment modes in Settings (columns J and K) with ' + DEFAULT_PAYMENT_GROUPS.length + ' modes in groups.\n\nModes that your entries or recurring rows already use, and that are not in the new list, are kept under the group "Older names", so nothing is lost.\n\nContinue?', ui.ButtonSet.YES_NO);
  if (ok !== ui.Button.YES) return;
  const r = loadPaymentGroups_();
  ui.alert('Payment modes loaded', r.modes + ' modes in ' + (r.groups - (r.older ? 1 : 0)) + ' groups.' + (r.older ? '\n\n' + r.older + ' older name' + (r.older === 1 ? '' : 's') + ' kept under "Older names": ' + r.olderNames.join(', ') +
    '.\n\nTo fold one of them into a new mode, use Expense Tracker > Merge an older payment mode.' : ''), ui.ButtonSet.OK);
}

/** Changes every entry and recurring row that uses payment mode `oldName` to `newName` (a mode in the list), and takes oldName out of the list. */
function mergePaymentMode_(oldName, newName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), st = ss.getSheetByName(SETTINGS), cfg = getConfig_();
  const target = cfg.payments.find(function (x) { return norm_(x) === norm_(newName); });
  const from = norm_(oldName);
  if (!from) return { error: 'Type the older payment mode.' };
  if (!target) return { error: 'The new payment mode is not in your list in Settings.' };
  if (from === norm_(target)) return { error: 'Those are the same payment mode.' };
  const swap = function (sheet, col) {
    if (!sheet || sheet.getLastRow() < 2) return 0;
    const rng = sheet.getRange(2, col, sheet.getLastRow() - 1, 1), vals = rng.getValues();
    let n = 0;
    vals.forEach(function (r) { if (norm_(r[0]) === from) { r[0] = target; n++; } });
    if (n) rng.setValues(vals);
    return n;
  };
  const ne = swap(ss.getSheetByName(EXPENSES), 6), nr = swap(ss.getSheetByName(RECURRING), 4);
  // take the older name out of the list and close the gap
  const rows = st.getRange('J2:K40').getValues();
  let notes = [];
  try { const n = st.getRange('J2:J40').getNotes(); if (Array.isArray(n)) notes = n; } catch (e) { /* no notes */ }
  const keep = [], keepNotes = [];
  rows.forEach(function (r, i) {
    if (!String(r[0] || '').trim() || norm_(r[0]) === from) return;
    keep.push([r[0], r[1]]); keepNotes.push([(notes[i] && notes[i][0]) || '']);
  });
  const removed = keep.length < rows.filter(function (r) { return String(r[0] || '').trim(); }).length;
  while (keep.length < 39) { keep.push(['', '']); keepNotes.push(['']); }
  st.getRange(2, 10, 39, 2).setValues(keep);
  st.getRange(2, 10, 39, 1).setNotes(keepNotes);
  bumpData_();
  return { expenses: ne, recurring: nr, removed: removed, into: target };
}

/** Menu item: asks which older payment mode to fold into which new one. */
function mergePaymentMode() {
  const ui = SpreadsheetApp.getUi();
  const a = ui.prompt('Merge an older payment mode', 'Type the older payment mode you want to replace, exactly as it is written in Settings (for example Cash):', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  const b = ui.prompt('Merge an older payment mode', 'Replace "' + a.getResponseText().trim() + '" with which payment mode from your list? (for example Physical Cash (PKR))', ui.ButtonSet.OK_CANCEL);
  if (b.getSelectedButton() !== ui.Button.OK) return;
  const sure = ui.alert('Merge payment modes', 'Every entry and recurring row that says "' + a.getResponseText().trim() + '" will say "' + b.getResponseText().trim() + '" instead, and "' + a.getResponseText().trim() + '" is taken out of the list. This cannot be undone (a backup is a good idea first: Expense Tracker > Back up now).\n\nContinue?', ui.ButtonSet.YES_NO);
  if (sure !== ui.Button.YES) return;
  const r = mergePaymentMode_(a.getResponseText(), b.getResponseText());
  ui.alert(r.error ? 'Nothing was changed' : 'Merged', r.error || r.expenses + ' entries and ' + r.recurring + ' recurring rows now use "' + r.into + '".', ui.ButtonSet.OK);
}

// ======================================================================
// Insights: a custom date range, the entries behind a category, and trends
// ======================================================================
// Spending here means the same as in the year report: fixed-cost categories and Savings entries are counted apart.

const RANGE_MAX_DAYS = 1830;   // about five years
const DRILL_MAX = 300;         // the most entries listed behind one category

function dayAdd_(ds, n) {
  const d = new Date(Date.UTC(+ds.slice(0, 4), +ds.slice(5, 7) - 1, +ds.slice(8, 10) + n));
  return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
}

/** Spending between two dates (inclusive), added up in the ways the report shows it. */
function rangeAgg_(rows, cfg, from, to) {
  const a = { spent: 0, fixedPaid: 0, savingsPaid: 0, count: 0, byType: { Needs: 0, Wants: 0, Culture: 0, Extra: 0 }, cats: {}, people: {}, peopleLabel: {}, pays: {}, daily: {}, monthly: {}, biggest: null };
  rows.forEach(function (r) {
    if (r.ds < from || r.ds > to) return;
    if (r.type === 'Savings') { a.savingsPaid += r.amt; return; }
    if (cfg.fixed.indexOf(r.cat) !== -1) { a.fixedPaid += r.amt; return; }
    a.spent += r.amt; a.count++;
    a.byType[a.byType.hasOwnProperty(r.type) ? r.type : 'Extra'] += r.amt;
    a.cats[r.cat] = (a.cats[r.cat] || 0) + r.amt;
    const who = r.person || 'Unknown', how = r.pay || 'Other', pk = plainKey_(who);   // "Sara" and "SARA " are one person
    if (!a.peopleLabel[pk]) a.peopleLabel[pk] = who;
    a.people[pk] = (a.people[pk] || 0) + r.amt; a.pays[how] = (a.pays[how] || 0) + r.amt;
    a.daily[r.ds] = (a.daily[r.ds] || 0) + r.amt; a.monthly[r.ds.slice(0, 7)] = (a.monthly[r.ds.slice(0, 7)] || 0) + r.amt;
    if (!a.biggest || r.amt > a.biggest.amount) a.biggest = { amount: Math.round(r.amt), date: r.ds, category: r.cat, remarks: r.rem, person: r.person };
  });
  return a;
}

/** A report for any two dates: totals, where it went, who and how, a daily or monthly series, and the period just before it for comparison. */
function rangeReport_(p, auth) {
  const from = cleanDate_(p.from), to = cleanDate_(p.to);
  if (!from || !to) return { ok: false, error: 'Invalid date' };
  if (from > to) return { ok: false, error: 'Invalid range' };
  const days = daysBetween_(from, to) + 1;
  if (days > RANGE_MAX_DAYS) return { ok: false, error: 'Range too long' };
  const cfg = getConfig_(), rows = readExpenses_(), today = today_(), agg = rangeAgg_(rows, cfg, from, to), rnd = function (n) { return Math.round(n); };
  const elapsed = from > today ? 0 : daysBetween_(from, to < today ? to : today) + 1;   // a range that runs into the future is averaged over the days so far
  const rank = function (o, key, top) {
    const list = Object.keys(o).map(function (k) { const x = { amount: rnd(o[k]) }; x[key] = k; return x; }).sort(function (x, y) { return y.amount - x.amount; });
    return top ? list.slice(0, top) : list;
  };
  const groupOf = {};
  cfg.paymentGroups.forEach(function (g) { g.modes.forEach(function (m) { groupOf[norm_(m.name)] = g.group; }); });
  const byGroup = {};
  Object.keys(agg.pays).forEach(function (mode) { const g = groupOf[norm_(mode)] || 'Other'; byGroup[g] = (byGroup[g] || 0) + agg.pays[mode]; });
  const cats = rank(agg.cats, 'category', 15).map(function (c) { return { category: c.category, amount: c.amount, pct: agg.spent > 0 ? rnd(c.amount / agg.spent * 100) : 0 }; });
  const series = days <= 62 ? { kind: 'daily', points: [] } : { kind: 'monthly', points: [] };
  if (series.kind === 'daily') { for (let i = 0; i < days; i++) { const d = dayAdd_(from, i); series.points.push({ key: d, spent: rnd(agg.daily[d] || 0) }); } }
  else { let m = from.slice(0, 7); const last = to.slice(0, 7); while (m <= last) { series.points.push({ key: m, spent: rnd(agg.monthly[m] || 0) }); const y = +m.slice(0, 4), mo = +m.slice(5, 7); m = mo === 12 ? (y + 1) + '-01' : y + '-' + ('0' + (mo + 1)).slice(-2); } }
  const pFrom = dayAdd_(from, -days), pTo = dayAdd_(from, -1), prev = rangeAgg_(rows, cfg, pFrom, pTo);
  return { ok: true, v: 1, from: from, to: to, days: days, elapsed: elapsed,
           stats: { spent: rnd(agg.spent), fixedPaid: rnd(agg.fixedPaid), savingsPaid: rnd(agg.savingsPaid), count: agg.count, avgPerDay: elapsed ? rnd(agg.spent / elapsed) : 0, avgPerEntry: agg.count ? rnd(agg.spent / agg.count) : 0 },
           byType: { Needs: rnd(agg.byType.Needs), Wants: rnd(agg.byType.Wants), Culture: rnd(agg.byType.Culture), Extra: rnd(agg.byType.Extra) },
           categories: cats, people: rank(Object.keys(agg.people).reduce(function (o, k) { o[agg.peopleLabel[k]] = agg.people[k]; return o; }, {}), 'person'), payGroups: rank(byGroup, 'group'), payments: rank(agg.pays, 'mode', 10),
           series: series, biggest: agg.biggest, prev: { from: pFrom, to: pTo, spent: rnd(prev.spent) } };
}

/**
 * The entries behind one category between two dates, newest first. scope "all" is everyone's (as the totals in a report are), but when
 * Settings B5 is No only your own are listed (limitedToMine says so). At most DRILL_MAX are listed; total and count cover all of them.
 */
function categoryEntries_(p, auth) {
  const from = cleanDate_(p.from), to = cleanDate_(p.to), cat = plainKey_(p.category);
  if (!cat) return { ok: false, error: 'Invalid category' };
  if (!from || !to) return { ok: false, error: 'Invalid date' };
  if (from > to) return { ok: false, error: 'Invalid range' };
  const everyone = p.scope !== 'mine' && getConfig_().householdHistory, limited = p.scope !== 'mine' && !everyone;
  const list = allEntries_(auth).filter(function (e) { return plainKey_(e.category) === cat && e.date >= from && e.date <= to && (everyone || e.mine); });
  list.sort(function (a, b) { return (b.date + b.time).localeCompare(a.date + a.time); });
  const total = list.reduce(function (s2, e) { return s2 + e.amount; }, 0);
  return { ok: true, v: 1, category: String(p.category), from: from, to: to, scope: everyone ? 'all' : 'mine', limitedToMine: limited, entries: list.slice(0, DRILL_MAX), count: list.length, total: Math.round(total), truncated: list.length > DRILL_MAX, limit: DRILL_MAX };
}

/** Spending month by month for the last N months (3 to 24), by category or by person: the top 8 and the rest together as "Other". */
function trendsReport_(p, auth) {
  const months = Math.min(24, Math.max(3, parseInt(p.months, 10) || 6)), by = p.by === 'person' ? 'person' : 'category';
  const includeFixed = p.includeFixed === true || String(p.includeFixed).toLowerCase() === 'true';
  const cfg = getConfig_(), today = today_(), keys = [];
  let y = +today.slice(0, 4), m = +today.slice(5, 7);
  for (let i = 0; i < months; i++) { keys.unshift(y + '-' + ('0' + m).slice(-2)); m--; if (m === 0) { m = 12; y--; } }
  const idx = {}; keys.forEach(function (k, i) { idx[k] = i; });
  const limited = by === 'person' && !cfg.householdHistory, me = plainKey_(auth.person), table = {}, label = {};
  readExpenses_().forEach(function (r) {
    const i = idx[r.ds.slice(0, 7)];
    if (i === undefined || r.type === 'Savings' || (!includeFixed && cfg.fixed.indexOf(r.cat) !== -1)) return;
    const name = by === 'person' ? (r.person || 'Unknown') : r.cat, k = plainKey_(name);
    if (limited && k !== me) return;
    if (!label[k]) { label[k] = name; table[k] = keys.map(function () { return 0; }); }
    table[k][i] += r.amt;
  });
  const rnd = function (n) { return Math.round(n); };
  let rows = Object.keys(table).map(function (k) { const v = table[k].map(rnd), t = v.reduce(function (s2, x) { return s2 + x; }, 0); return { name: label[k], values: v, total: t }; })
    .filter(function (r) { return r.total > 0; }).sort(function (a, b) { return b.total - a.total; });
  const totals = keys.map(function (k, i) { return rows.reduce(function (s2, r) { return s2 + r.values[i]; }, 0); });
  let other = false;
  if (rows.length > 8) {
    const rest = rows.slice(8), o = { name: 'Other', other: true, values: keys.map(function (k, i) { return rest.reduce(function (s2, r) { return s2 + r.values[i]; }, 0); }), total: 0 };
    o.total = o.values.reduce(function (s2, x) { return s2 + x; }, 0); rows = rows.slice(0, 8).concat([o]); other = true;
  }
  return { ok: true, v: 1, by: by, months: keys, rows: rows, totals: totals, grandTotal: totals.reduce(function (s2, x) { return s2 + x; }, 0), includeFixed: includeFixed, other: other, limitedToMine: limited };
}

// ======================================================================
// Loans and lending
// ======================================================================
// Two tabs, made on first use: Loans (one row for each loan) and LoanPayments (one row for each repayment).
// A loan is money you LENT (it is owed to you) or BORROWED (you owe it). It is kept apart from your spending, so it never changes a budget.
// Each loan is visible to its owner, and to everyone only if "visible to everyone" is Yes. Only the owner can change it.

const LOANS = 'Loans', LOAN_PAYMENTS = 'LoanPayments', LOAN_MAX = 2000;
const LOAN_HEADERS = ['ID', 'Direction', 'Person', 'Amount', 'Date', 'Due date', 'Notes', 'Visible to everyone', 'Owner', 'Created', 'Last reminder'];
const LOAN_PAY_HEADERS = ['ID', 'Loan ID', 'Date', 'Amount', 'Note', 'Recorded by'];
const LOAN_MILESTONES = [7, 1, 0];     // days before the due date a reminder goes out; overdue reminders go after 7 and 30 days

function ensureLoanSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let a = ss.getSheetByName(LOANS), b = ss.getSheetByName(LOAN_PAYMENTS);
  if (!a) { a = ss.insertSheet(LOANS); a.getRange(1, 1, 1, LOAN_HEADERS.length).setValues([LOAN_HEADERS]).setFontWeight('bold'); }
  if (!b) { b = ss.insertSheet(LOAN_PAYMENTS); b.getRange(1, 1, 1, LOAN_PAY_HEADERS.length).setValues([LOAN_PAY_HEADERS]).setFontWeight('bold'); }
  return { loans: a, pays: b };
}

function loanDate_(v) { return v instanceof Date ? dayStr_(v) : (cleanDate_(v) || ''); }
function loanNum_(v) { return Math.round((Number(v) || 0) * 100) / 100; }

/** Every loan and repayment in the sheet as plain objects (with their sheet rows, for editing). */
function readLoans_() {
  const sh = ensureLoanSheets_(), loans = [], pays = [];
  if (sh.loans.getLastRow() > 1) sh.loans.getRange(2, 1, sh.loans.getLastRow() - 1, LOAN_HEADERS.length).getValues().forEach(function (r, i) {
    if (!String(r[0] || '').trim()) return;
    loans.push({ row: i + 2, id: String(r[0]), direction: String(r[1]).toLowerCase() === 'borrowed' ? 'borrowed' : 'lent', person: String(r[2] || ''), amount: loanNum_(r[3]), date: loanDate_(r[4]), due: loanDate_(r[5]),
                 notes: String(r[6] || ''), shared: String(r[7]).trim().toLowerCase() === 'yes', owner: String(r[8] || ''), created: loanDate_(r[9]), lastReminder: String(r[10] || '') });
  });
  if (sh.pays.getLastRow() > 1) sh.pays.getRange(2, 1, sh.pays.getLastRow() - 1, LOAN_PAY_HEADERS.length).getValues().forEach(function (r, i) {
    if (!String(r[0] || '').trim()) return;
    pays.push({ row: i + 2, id: String(r[0]), loanId: String(r[1]), date: loanDate_(r[2]), amount: loanNum_(r[3]), note: String(r[4] || ''), by: String(r[5] || '') });
  });
  return { loans: loans, pays: pays };
}

/** One loan as the app sees it: what has been repaid, what is outstanding, and its status (settled, overdue or open). */
function loanView_(loan, pays, today, auth) {
  const mine = pays.filter(function (x) { return x.loanId === loan.id; }).sort(function (a, b) { return (a.date + a.row).localeCompare(b.date + b.row); });
  const repaid = loanNum_(mine.reduce(function (s2, x) { return s2 + x.amount; }, 0)), outstanding = loanNum_(loan.amount - repaid);
  const settled = outstanding <= 0.005;
  const daysToDue = loan.due ? daysBetween_(today, loan.due) : null;
  return { id: loan.id, direction: loan.direction, person: loan.person, amount: loan.amount, date: loan.date, due: loan.due, notes: loan.notes, shared: loan.shared, owner: loan.owner,
           mine: plainKey_(loan.owner) === plainKey_(auth.person), repaid: repaid, outstanding: settled ? 0 : outstanding,
           status: settled ? 'settled' : (daysToDue !== null && daysToDue < 0 ? 'overdue' : 'open'), daysToDue: settled ? null : daysToDue,
           payments: mine.map(function (x) { return { id: x.id, date: x.date, amount: x.amount, note: x.note, by: x.by }; }) };
}

function loanTotals_(views) {
  const open = views.filter(function (v) { return v.status !== 'settled'; });
  const sum = function (dir) { return loanNum_(open.filter(function (v) { return v.direction === dir; }).reduce(function (s2, v) { return s2 + v.outstanding; }, 0)); };
  return { owedToYou: sum('lent'), youOwe: sum('borrowed'), overdue: open.filter(function (v) { return v.status === 'overdue'; }).length,
           dueSoon: open.filter(function (v) { return v.status === 'open' && v.daysToDue !== null && v.daysToDue <= 7; }).length, open: open.length, settled: views.length - open.length };
}

function loanVisible_(loan, auth) { return loan.shared || plainKey_(loan.owner) === plainKey_(auth.person); }

/** Overdue first, then those due soonest, then the rest newest first, settled loans last. */
function loanSort_(a, b) {
  const rank = function (v) { return v.status === 'overdue' ? 0 : v.status === 'open' && v.due ? 1 : v.status === 'open' ? 2 : 3; };
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  if (rank(a) <= 1) return (a.due || '').localeCompare(b.due || '');
  return b.date.localeCompare(a.date);
}

function loansList_(auth) {
  const data = readLoans_(), today = today_();
  const views = data.loans.filter(function (l) { return loanVisible_(l, auth); }).map(function (l) { return loanView_(l, data.pays, today, auth); }).sort(loanSort_);
  return { ok: true, v: 1, today: today, loans: views, totals: loanTotals_(views), defaultShared: getConfig_().loansDefaultShared };
}

function loanReply_(loanId, auth) {
  const data = readLoans_(), today = today_(), l = data.loans.filter(function (x) { return x.id === loanId; })[0];
  const views = data.loans.filter(function (x) { return loanVisible_(x, auth); }).map(function (x) { return loanView_(x, data.pays, today, auth); });
  return { ok: true, loan: l ? loanView_(l, data.pays, today, auth) : null, totals: loanTotals_(views) };
}

/** Adds a loan, or changes one of your own (p.id). */
function loanSave_(p, auth) {
  const direction = p.direction === 'borrowed' ? 'borrowed' : (p.direction === 'lent' ? 'lent' : '');
  const person = String(p.person || '').trim().slice(0, 60), amount = loanNum_(zakatParse_(p.amount)), notes = String(p.notes || '').trim().slice(0, 200);
  if (!direction || !person) return { ok: false, error: 'Invalid loan' };
  if (!(amount > 0) || amount >= 1e11) return { ok: false, error: 'Invalid amount' };
  const date = cleanDate_(p.date || today_()), due = String(p.due || '').trim() ? cleanDate_(p.due) : '';
  if (!date || due === null) return { ok: false, error: 'Invalid date' };
  if (due && due < date) return { ok: false, error: 'Invalid due date' };
  const shared = p.shared === undefined || p.shared === null ? getConfig_().loansDefaultShared : (p.shared === true || String(p.shared).toLowerCase() === 'true' || String(p.shared).toLowerCase() === 'yes');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ensureLoanSheets_(), data = readLoans_();
    if (p.id) {
      const l = data.loans.filter(function (x) { return x.id === String(p.id); })[0];
      if (!l || !loanVisible_(l, auth)) return { ok: false, error: 'Loan not found' };   // a private loan does not even show that it exists
      if (plainKey_(l.owner) !== plainKey_(auth.person)) return { ok: false, error: 'Not your loan' };
      const repaid = data.pays.filter(function (x) { return x.loanId === l.id; }).reduce(function (s2, x) { return s2 + x.amount; }, 0);
      if (amount + 0.005 < repaid) return { ok: false, error: 'Amount is less than already repaid' };
      sh.loans.getRange(l.row, 2, 1, 8).setValues([[direction === 'borrowed' ? 'Borrowed' : 'Lent', person, amount, date, due, notes, shared ? 'Yes' : 'No', l.owner]]);
      audit_(auth.person, 'loan changed', person + ' ' + amount);
      return loanReply_(l.id, auth);
    }
    if (data.loans.length >= LOAN_MAX) return { ok: false, error: 'Too many loans' };
    const id = Utilities.getUuid().replace(/-/g, '').slice(0, 8);
    sh.loans.appendRow([id, direction === 'borrowed' ? 'Borrowed' : 'Lent', person, amount, date, due, notes, shared ? 'Yes' : 'No', auth.person, today_(), '']);
    audit_(auth.person, 'loan added', (direction === 'borrowed' ? 'borrowed from ' : 'lent to ') + person + ' ' + amount);
    return loanReply_(id, auth);
  } finally { lock.releaseLock(); }
}

/** A repayment on one of your loans. It cannot be more than is outstanding. */
function loanRepay_(p, auth) {
  const amount = loanNum_(zakatParse_(p.amount)), date = cleanDate_(p.date || today_());
  if (!(amount > 0)) return { ok: false, error: 'Invalid amount' };
  if (!date) return { ok: false, error: 'Invalid date' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ensureLoanSheets_(), data = readLoans_(), l = data.loans.filter(function (x) { return x.id === String(p.id); })[0];
    if (!l || !loanVisible_(l, auth)) return { ok: false, error: 'Loan not found' };
    if (plainKey_(l.owner) !== plainKey_(auth.person)) return { ok: false, error: 'Not your loan' };
    const out = loanView_(l, data.pays, today_(), auth).outstanding;
    if (amount > out + 0.005) return { ok: false, error: 'More than is outstanding' };
    sh.pays.appendRow([Utilities.getUuid().replace(/-/g, '').slice(0, 8), l.id, date, amount, String(p.note || '').trim().slice(0, 200), auth.person]);
    audit_(auth.person, 'loan repayment', l.person + ' ' + amount);
    return loanReply_(l.id, auth);
  } finally { lock.releaseLock(); }
}

function loanDelete_(p, auth) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ensureLoanSheets_(), data = readLoans_(), l = data.loans.filter(function (x) { return x.id === String(p.id); })[0];
    if (!l || !loanVisible_(l, auth)) return { ok: false, error: 'Loan not found' };
    if (plainKey_(l.owner) !== plainKey_(auth.person)) return { ok: false, error: 'Not your loan' };
    data.pays.filter(function (x) { return x.loanId === l.id; }).map(function (x) { return x.row; }).sort(function (a, b) { return b - a; }).forEach(function (r) { sh.pays.deleteRow(r); });
    sh.loans.deleteRow(l.row);
    audit_(auth.person, 'loan deleted', l.person + ' ' + l.amount);
    return Object.assign(loanReply_(l.id, auth), { loan: null, deleted: l.id });
  } finally { lock.releaseLock(); }
}

/** Takes back one repayment (a mistake) from one of your loans. */
function loanPaymentDelete_(p, auth) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ensureLoanSheets_(), data = readLoans_(), x = data.pays.filter(function (y) { return y.id === String(p.id); })[0];
    if (!x) return { ok: false, error: 'Repayment not found' };
    const l = data.loans.filter(function (y) { return y.id === x.loanId; })[0];
    if (!l || !loanVisible_(l, auth)) return { ok: false, error: 'Repayment not found' };
    if (plainKey_(l.owner) !== plainKey_(auth.person)) return { ok: false, error: 'Not your loan' };
    sh.pays.deleteRow(x.row);
    audit_(auth.person, 'loan repayment removed', l.person + ' ' + x.amount);
    return loanReply_(l.id, auth);
  } finally { lock.releaseLock(); }
}

/** The email address of a person in Settings (H name, I email), or ''. */
function personEmail_(name) {
  const rows = getConfig_().people || [];
  for (let i = 0; i < rows.length; i++) if (plainKey_(rows[i].name) === plainKey_(name) && String(rows[i].email || '').indexOf('@') > 0) return String(rows[i].email).trim();
  return '';
}

/**
 * Part of the daily job: a loan with a due date reminds its owner (by email, to the owner only) 7 days before, 1 day before, on the day,
 * and 7 and 30 days after it is overdue. Each reminder goes out once. Settled loans are never mentioned.
 */
function checkLoanReminders_() {
  const sh = ensureLoanSheets_(), data = readLoans_(), today = today_();
  data.loans.forEach(function (l) {
    const v = loanView_(l, data.pays, today, { person: '' });
    if (v.status === 'settled' || !l.due) return;
    const d = v.daysToDue;
    let key = '';
    if (d < 0) { if (-d >= 30) key = 'o30'; else if (-d >= 7) key = 'o7'; }
    else LOAN_MILESTONES.forEach(function (m) { if (d <= m) key = 'd' + m; });
    if (!key || l.lastReminder === key + '|' + l.due) return;
    if (key === 'o7' && l.lastReminder === 'o30|' + l.due) return;
    const to = personEmail_(l.owner);
    if (!to) return;
    const what = l.direction === 'lent' ? 'You lent ' + money_(l.amount) + ' to ' + l.person : 'You borrowed ' + money_(l.amount) + ' from ' + l.person;
    const when = d < 0 ? 'was due ' + (-d) + ' day' + (-d === 1 ? '' : 's') + ' ago' : d === 0 ? 'is due today' : 'is due in ' + d + ' day' + (d === 1 ? '' : 's') + ' (' + fmtDate_(l.due) + ')';
    const esc2 = function (x) { return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
    MailApp.sendEmail({ to: to, subject: 'Loan reminder: ' + l.person + ' ' + (d < 0 ? 'is overdue' : d === 0 ? 'is due today' : 'due in ' + d + ' day' + (d === 1 ? '' : 's')), name: 'Family Expense Tracker',
      htmlBody: '<p>' + esc2(what) + '. The loan ' + when + '.</p><p>Still outstanding: <b>' + money_(v.outstanding) + '</b>' + (l.notes ? '<br>Note: ' + esc2(l.notes) : '') + '</p>' });
    sh.loans.getRange(l.row, 11).setValue(key + '|' + l.due);
  });
}

// ======================================================================
// Transfers between funds
// ======================================================================
// Moving money from one fund to another is written as TWO Expenses rows that always travel together:
//   - in the source fund's category: a NEGATIVE deposit (Fund Action "Deposit", Device Name "Transfer"), id "<cid>-o"
//   - in the target fund's category: a positive deposit (same marks), id "<cid>-i"
// Both are type Savings, so the pair adds up to zero in every report, the Kakeibo split and "Invested / saved": only the two fund balances change.
// A transfer is never counted as spending, and never as Zakat paid. The pair is made and removed together (the rows cannot be edited one by one).

const TRANSFER_MAX = 50;

function fundByName_(cfg, name) {
  const k = plainKey_(name);
  return cfg.funds.filter(function (f) { return plainKey_(f.name) === k && k; })[0] || null;
}

/** Moves p.amount from fund p.from to fund p.to. p.cid makes a retry harmless: the same cid never moves the money twice. */
function fundTransfer_(p, auth) {
  const cfg = getConfig_();
  const from = fundByName_(cfg, p.from), to = fundByName_(cfg, p.to);
  if (!from || !to) return { ok: false, error: 'Fund not found' };
  if (from.name === to.name) return { ok: false, error: 'Choose two different funds' };
  const amount = Math.round(zakatNum_(p.amount) * 100) / 100;
  if (!(amount > 0) || amount >= 1e11) return { ok: false, error: 'Invalid amount' };
  const dateStr = cleanDate_(p.date || today_());
  if (!dateStr) return { ok: false, error: 'Invalid date' };
  const cid = String(p.cid || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 50) || Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  const note = String(p.note || '').trim().slice(0, 100);
  return withLock_(function () {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(EXPENSES), last = sheet.getLastRow();
    if (last > 1) {   // duplicate guard, like an ordinary entry
      const start = Math.max(2, last - 199), ids = sheet.getRange(start, ID_COL, last - start + 1, 1).getValues().flat();
      if (ids.indexOf(cid + '-o') !== -1 || ids.indexOf(cid + '-i') !== -1) return Object.assign(fundTransfersReply_(cfg, auth, from, to), { duplicate: true });
    }
    const fi = getFundInfo_(from.category, today_());
    if (!fi || fi.balance < amount) return { ok: false, error: 'Not enough in the fund', balance: fi ? fi.balance : 0 };
    const tz = tz_(), date = Utilities.parseDate(dateStr, tz, 'yyyy-MM-dd'), month = Utilities.formatDate(date, tz, 'MMMM'), time = nowTime_();
    const device = 'Transfer', pay = 'Fund transfer';
    const out = [date, month, time, from.category, -amount, pay, ('Transfer to ' + to.name + (note ? ' - ' + note : '')).slice(0, 200), device, auth.person, cid + '-o', 'Savings', 'Deposit'];
    const inn = [date, month, time, to.category, amount, pay, ('Transfer from ' + from.name + (note ? ' - ' + note : '')).slice(0, 200), device, auth.person, cid + '-i', 'Savings', 'Deposit'];
    sheet.getRange(last + 1, 1, 2, 12).setValues([out, inn]);
    SpreadsheetApp.flush();
    bumpData_();
    audit_(auth.person, 'fund transfer', from.name + ' -> ' + to.name + ' ' + amount);
    return fundTransfersReply_(cfg, auth, from, to);
  });
}

/** Takes a whole transfer back (both rows). Only the person who made it; refused if the target fund no longer holds the money. */
function fundTransferUndo_(p, auth) {
  const cid = String(p.cid || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 50);
  if (!cid) return { ok: false, error: 'Transfer not found' };
  const cfg = getConfig_();
  return withLock_(function () {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(EXPENSES), last = sheet.getLastRow();
    if (last < 2) return { ok: false, error: 'Transfer not found' };
    const rows = sheet.getRange(2, 1, last - 1, 12).getValues();
    let o = -1, i = -1;
    rows.forEach(function (r, k) { if (String(r[9]) === cid + '-o') o = k; if (String(r[9]) === cid + '-i') i = k; });
    if (o < 0 && i < 0) return { ok: false, error: 'Transfer not found' };
    const first = rows[o >= 0 ? o : i];
    if (norm_(first[8]) !== norm_(auth.person)) return { ok: false, error: 'Not your transfer' };
    const toRow = i >= 0 ? rows[i] : null, amount = toRow ? Number(toRow[4]) : 0;
    const target = toRow ? cfg.funds.filter(function (f) { return f.category === toRow[3]; })[0] : null;
    if (target) {
      const ti = getFundInfo_(target.category, today_());
      if (!ti || ti.balance < amount) return { ok: false, error: 'Not enough in the fund', balance: ti ? ti.balance : 0 };
    }
    [o, i].filter(function (x) { return x >= 0; }).sort(function (a, b) { return b - a; }).forEach(function (k) { sheet.deleteRow(k + 2); });
    SpreadsheetApp.flush();
    bumpData_();
    audit_(auth.person, 'fund transfer undone', describeRow_(first));
    return fundTransfersReply_(cfg, auth, null, null);
  });
}

/** The latest transfers, newest first, paired up from the rows (the last 50). Everyone signed in sees them, like the fund statements. */
function fundTransfers_(auth) { return fundTransfersReply_(getConfig_(), auth, null, null); }

function fundTransfersReply_(cfg, auth, from, to) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(EXPENSES), last = sheet.getLastRow(), pairs = {}, order = [];
  const nameOf = function (cat) { const f = cfg.funds.filter(function (x) { return x.category === cat; })[0]; return f ? f.name : String(cat); };
  if (last > 1) sheet.getRange(2, 1, last - 1, 12).getValues().forEach(function (r) {
    if (String(r[7]) !== 'Transfer' || !(r[0] instanceof Date)) return;
    const m = /^(.*)-([oi])$/.exec(String(r[9]));
    if (!m) return;
    const t = pairs[m[1]] || (pairs[m[1]] = { cid: m[1], date: dayStr_(r[0]), time: timeStr_(r[2]), amount: Math.abs(Number(r[4]) || 0), by: String(r[8] || ''), from: '', to: '', note: '' });
    if (m[2] === 'o') { t.from = nameOf(r[3]); const n = /^Transfer to .*? - (.*)$/.exec(String(r[6])); if (n) t.note = n[1]; } else t.to = nameOf(r[3]);
    if (order.indexOf(m[1]) === -1) order.push(m[1]);
  });
  const list = order.map(function (k) { return pairs[k]; }).filter(function (t) { return t.from && t.to; })
    .sort(function (a, b) { return (b.date + b.time).localeCompare(a.date + a.time); }).slice(0, TRANSFER_MAX)
    .map(function (t) { t.mine = plainKey_(t.by) === plainKey_(auth.person); return t; });
  const balances = fundBalances_(today_());
  return { ok: true, v: 1, transfers: list, balances: balances, from: from ? from.name : '', to: to ? to.name : '' };
}

// ======================================================================
// Bills and committees
// ======================================================================
// Two tabs, made on first use: Bills (one row for each bill or committee) and BillPayments (one row for each month paid).
// A BILL repeats every month on its due day (electricity, internet, school fee...). A COMMITTEE (a savings circle) is a fixed
// monthly instalment for a set number of months from a start month, with an optional payout month. Both are kept apart from daily
// spending: marking a month "paid" records the payment here and never adds an expense, so nothing is counted twice.
// Visible to the owner, and to everyone if "visible to everyone" is Yes. Anyone who can see a bill can mark it paid; only the owner edits or deletes it.

const BILLS = 'Bills', BILL_PAYMENTS = 'BillPayments', BILL_MAX = 300, BILL_LOOKBACK = 12;
const BILL_HEADERS = ['ID', 'Kind', 'Name', 'Amount', 'Due day', 'Remind days before', 'Start month', 'Months', 'Payout month', 'Notes', 'Visible to everyone', 'Owner', 'Active', 'Last reminder'];
const BILL_PAY_HEADERS = ['ID', 'Bill ID', 'Month', 'Date paid', 'Amount', 'Recorded by'];

function ensureBillSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let a = ss.getSheetByName(BILLS), b = ss.getSheetByName(BILL_PAYMENTS);
  if (!a) { a = ss.insertSheet(BILLS); a.getRange(1, 1, 1, BILL_HEADERS.length).setValues([BILL_HEADERS]).setFontWeight('bold'); }
  if (!b) { b = ss.insertSheet(BILL_PAYMENTS); b.getRange(1, 1, 1, BILL_PAY_HEADERS.length).setValues([BILL_PAY_HEADERS]).setFontWeight('bold'); }
  return { bills: a, pays: b };
}

function ymOf_(v) { return v instanceof Date ? dayStr_(v).slice(0, 7) : (/^\d{4}-(0[1-9]|1[0-2])$/.test(String(v || '').trim().slice(0, 7)) ? String(v).trim().slice(0, 7) : ''); }
function ymAdd_(ym, n) { const t = (+ym.slice(0, 4)) * 12 + (+ym.slice(5, 7) - 1) + n; return Math.floor(t / 12) + '-' + ('0' + (t % 12 + 1)).slice(-2); }
function ymDiff_(a, b) { return ((+b.slice(0, 4)) * 12 + +b.slice(5, 7)) - ((+a.slice(0, 4)) * 12 + +a.slice(5, 7)); }
/** The due date of a bill in a month (a due day of 31 means the last day of a shorter month). */
function billDue_(ym, day) {
  const dim = new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate();
  return ym + '-' + ('0' + Math.min(Math.max(day, 1), dim)).slice(-2);
}

function readBills_() {
  const sh = ensureBillSheets_(), bills = [], pays = [];
  if (sh.bills.getLastRow() > 1) sh.bills.getRange(2, 1, sh.bills.getLastRow() - 1, BILL_HEADERS.length).getValues().forEach(function (r, i) {
    if (!String(r[0] || '').trim()) return;
    bills.push({ row: i + 2, id: String(r[0]), kind: String(r[1]).toLowerCase() === 'committee' ? 'committee' : 'bill', name: String(r[2] || ''), amount: loanNum_(r[3]),
                 dueDay: Math.min(Math.max(parseInt(r[4], 10) || 1, 1), 31), remind: Math.min(Math.max(isNaN(parseInt(r[5], 10)) ? 3 : parseInt(r[5], 10), 0), 30),
                 start: ymOf_(r[6]), months: parseInt(r[7], 10) || 0, payout: ymOf_(r[8]), notes: String(r[9] || ''), shared: String(r[10]).trim().toLowerCase() === 'yes',
                 owner: String(r[11] || ''), active: String(r[12]).trim().toLowerCase() !== 'no', lastReminder: String(r[13] || '') });
  });
  if (sh.pays.getLastRow() > 1) sh.pays.getRange(2, 1, sh.pays.getLastRow() - 1, BILL_PAY_HEADERS.length).getValues().forEach(function (r, i) {
    if (!String(r[0] || '').trim()) return;
    pays.push({ row: i + 2, id: String(r[0]), billId: String(r[1]), month: ymOf_(r[2]), date: loanDate_(r[3]), amount: loanNum_(r[4]), by: String(r[5] || '') });
  });
  return { bills: bills, pays: pays };
}

/** The months a bill applies to, up to and including a given month (a committee stops after its last month). */
function billMonthsUpTo_(b, ym) {
  const first = b.start || ymAdd_(ym, -(BILL_LOOKBACK - 1));
  const from = b.start && ymDiff_(b.start, ymAdd_(ym, -(BILL_LOOKBACK - 1))) > 0 ? ymAdd_(ym, -(BILL_LOOKBACK - 1)) : first;
  const last = b.kind === 'committee' && b.months > 0 ? ymAdd_(b.start || from, b.months - 1) : '';
  const out = [];
  for (let m = from; ymDiff_(m, ym) >= 0 && out.length < 60; m = ymAdd_(m, 1)) { if (last && ymDiff_(m, last) < 0) break; out.push(m); }
  return out;
}

/** One bill as the app sees it: what is next due, whether it is late, and (for a committee) how far along it is. */
function billView_(b, pays, today, auth) {
  const mine = pays.filter(function (x) { return x.billId === b.id; });
  const paid = {}; mine.forEach(function (x) { paid[x.month] = x; });
  const ym = today.slice(0, 7);
  const upTo = billMonthsUpTo_(b, ym);
  const unpaid = upTo.filter(function (m) { return !paid[m]; });
  const last = b.kind === 'committee' && b.months > 0 && b.start ? ymAdd_(b.start, b.months - 1) : '';
  let nextMonth = '', status = 'upcoming';
  if (!b.active) status = 'paused';
  else if (unpaid.length) nextMonth = unpaid[0];
  else { const n = ymAdd_(ym, 1); nextMonth = (!last || ymDiff_(n, last) >= 0) && (!b.start || ymDiff_(b.start, n) >= 0) ? n : ''; status = nextMonth ? 'paid' : 'done'; if (upTo.length === 0 && b.start && ymDiff_(ym, b.start) > 0) { nextMonth = b.start; status = 'upcoming'; } }
  const due = nextMonth ? billDue_(nextMonth, b.dueDay) : '';
  const daysToDue = due ? daysBetween_(today, due) : null;
  if (b.active && unpaid.length) status = daysToDue < 0 ? 'overdue' : daysToDue <= b.remind ? 'soon' : 'upcoming';
  const v = { id: b.id, kind: b.kind, name: b.name, amount: b.amount, dueDay: b.dueDay, remind: b.remind, start: b.start, months: b.months, payout: b.payout, notes: b.notes, shared: b.shared, owner: b.owner,
              active: b.active, mine: plainKey_(b.owner) === plainKey_(auth.person), status: status, nextMonth: nextMonth, due: due, daysToDue: daysToDue, unpaidMonths: unpaid.length,
              paidThisMonth: !!paid[ym], payments: mine.sort(function (a, c) { return c.month.localeCompare(a.month); }).slice(0, 24).map(function (x) { return { id: x.id, month: x.month, date: x.date, amount: x.amount, by: x.by }; }) };
  if (b.kind === 'committee') {
    const paidInRange = mine.filter(function (x) { return !b.start || (ymDiff_(b.start, x.month) >= 0 && (!last || ymDiff_(x.month, last) >= 0)); });
    v.paidCount = paidInRange.length; v.paidTotal = loanNum_(paidInRange.reduce(function (s2, x) { return s2 + x.amount; }, 0));
    v.left = b.months > 0 ? Math.max(b.months - v.paidCount, 0) : null; v.leftTotal = v.left === null ? null : loanNum_(v.left * b.amount);
    v.payoutIn = b.payout ? ymDiff_(ym, b.payout) : null;
    if (b.months > 0 && !v.left) v.status = 'done';
  }
  return v;
}

function billVisible_(b, auth) { return b.shared || plainKey_(b.owner) === plainKey_(auth.person); }

/** Late first, then due soonest; paid, paused and finished last. */
function billSort_(a, b) {
  const rank = function (v) { return v.status === 'overdue' ? 0 : v.status === 'soon' ? 1 : v.status === 'upcoming' ? 2 : v.status === 'paid' ? 3 : 4; };
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  return (a.due || '9999').localeCompare(b.due || '9999') || a.name.localeCompare(b.name);
}

function billTotals_(views, today) {
  const ym = today.slice(0, 7), active = views.filter(function (v) { return v.active && v.status !== 'done'; });
  const dueThisMonth = active.filter(function (v) { return v.nextMonth && v.nextMonth <= ym && v.status !== 'paid'; });
  return { overdue: active.filter(function (v) { return v.status === 'overdue'; }).length, dueSoon: active.filter(function (v) { return v.status === 'soon'; }).length,
           unpaidAmount: loanNum_(dueThisMonth.reduce(function (s2, v) { return s2 + v.amount * v.unpaidMonths; }, 0)), count: active.length };
}

function billsViews_(auth) {
  const data = readBills_(), today = today_();
  return { today: today, views: data.bills.filter(function (b) { return billVisible_(b, auth); }).map(function (b) { return billView_(b, data.pays, today, auth); }).sort(billSort_) };
}

function billsList_(auth) {
  const r = billsViews_(auth);
  return { ok: true, v: 1, today: r.today, bills: r.views, totals: billTotals_(r.views, r.today), defaultShared: getConfig_().loansDefaultShared };
}

function billReply_(id, auth) {
  const r = billsViews_(auth), v = r.views.filter(function (x) { return x.id === id; })[0] || null;
  return { ok: true, bill: v, totals: billTotals_(r.views, r.today) };
}

/** Adds a bill or committee, or changes one of your own (p.id). A new one carries a client id (p.cid) so a retry never adds it twice. */
function billSave_(p, auth) {
  const kind = p.kind === 'committee' ? 'committee' : (p.kind === 'bill' ? 'bill' : '');
  const name = String(p.name || '').trim().slice(0, 60), amount = loanNum_(zakatParse_(p.amount)), notes = String(p.notes || '').trim().slice(0, 200);
  if (!kind || !name) return { ok: false, error: 'Invalid bill' };
  if (!(amount > 0) || amount >= 1e11) return { ok: false, error: 'Invalid amount' };
  const dueDay = parseInt(p.dueDay, 10);
  if (!(dueDay >= 1 && dueDay <= 31)) return { ok: false, error: 'Invalid due day' };
  const remind = p.remind === undefined || p.remind === '' || p.remind === null ? 3 : parseInt(p.remind, 10);
  if (!(remind >= 0 && remind <= 30)) return { ok: false, error: 'Invalid reminder days' };
  const start = String(p.start || '').trim() ? ymOf_(p.start) : '', months = parseInt(p.months, 10) || 0, payout = String(p.payout || '').trim() ? ymOf_(p.payout) : '';
  if (String(p.start || '').trim() && !start) return { ok: false, error: 'Invalid start month' };
  if (String(p.payout || '').trim() && !payout) return { ok: false, error: 'Invalid payout month' };
  if (kind === 'committee') {
    if (!start) return { ok: false, error: 'A committee needs a start month' };
    if (!(months >= 1 && months <= 60)) return { ok: false, error: 'A committee needs 1 to 60 months' };
    if (payout && (ymDiff_(start, payout) < 0 || ymDiff_(payout, ymAdd_(start, months - 1)) < 0)) return { ok: false, error: 'Payout month is outside the committee' };
  }
  const shared = p.shared === undefined || p.shared === null ? getConfig_().loansDefaultShared : (p.shared === true || String(p.shared).toLowerCase() === 'true' || String(p.shared).toLowerCase() === 'yes');
  const active = !(p.active === false || String(p.active).toLowerCase() === 'false' || String(p.active).toLowerCase() === 'no');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ensureBillSheets_(), data = readBills_();
    // A bill with no start month begins in the month it is added, so months before that are never shown as unpaid.
    const row = function (owner, last, oldStart) { return [kind === 'committee' ? 'Committee' : 'Bill', name, amount, dueDay, remind, start || oldStart || today_().slice(0, 7), kind === 'committee' ? months : '', kind === 'committee' ? payout : '', notes, shared ? 'Yes' : 'No', owner, active ? 'Yes' : 'No', last]; };
    if (p.id) {
      const b = data.bills.filter(function (x) { return x.id === String(p.id); })[0];
      if (!b || !billVisible_(b, auth)) return { ok: false, error: 'Bill not found' };
      if (plainKey_(b.owner) !== plainKey_(auth.person)) return { ok: false, error: 'Not your bill' };
      sh.bills.getRange(b.row, 2, 1, 13).setValues([row(b.owner, b.lastReminder, b.start)]);
      audit_(auth.person, 'bill changed', name + ' ' + amount);
      return billReply_(b.id, auth);
    }
    const cid = String(p.cid || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
    if (cid && data.bills.some(function (x) { return x.id === cid; })) return Object.assign(billReply_(cid, auth), { duplicate: true });
    if (data.bills.length >= BILL_MAX) return { ok: false, error: 'Too many bills' };
    const id = cid || Utilities.getUuid().replace(/-/g, '').slice(0, 8);
    sh.bills.appendRow([id].concat(row(auth.person, '')));
    audit_(auth.person, kind === 'committee' ? 'committee added' : 'bill added', name + ' ' + amount);
    return billReply_(id, auth);
  } finally { lock.releaseLock(); }
}

/** Marks one month paid. Anyone who can see the bill can do it. One payment for each bill and month: a repeat changes nothing. */
function billPay_(p, auth) {
  const date = cleanDate_(p.date || today_());
  if (!date) return { ok: false, error: 'Invalid date' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ensureBillSheets_(), data = readBills_(), b = data.bills.filter(function (x) { return x.id === String(p.id); })[0];
    if (!b || !billVisible_(b, auth)) return { ok: false, error: 'Bill not found' };
    const view = billView_(b, data.pays, today_(), auth);
    const month = String(p.month || '').trim() ? ymOf_(p.month) : (view.nextMonth || today_().slice(0, 7));
    if (!month) return { ok: false, error: 'Invalid month' };
    if (b.start && ymDiff_(b.start, month) < 0) return { ok: false, error: 'Month is before the start' };
    if (b.kind === 'committee' && b.months > 0 && ymDiff_(month, ymAdd_(b.start, b.months - 1)) < 0) return { ok: false, error: 'Month is after the committee ends' };
    if (ymDiff_(today_().slice(0, 7), month) > 1) return { ok: false, error: 'Month is too far ahead' };
    if (data.pays.some(function (x) { return x.billId === b.id && x.month === month; })) return Object.assign(billReply_(b.id, auth), { duplicate: true });
    const amount = p.amount === undefined || p.amount === '' || p.amount === null ? b.amount : loanNum_(zakatParse_(p.amount));
    if (!(amount > 0) || amount >= 1e11) return { ok: false, error: 'Invalid amount' };
    sh.pays.appendRow([Utilities.getUuid().replace(/-/g, '').slice(0, 8), b.id, month, date, amount, auth.person]);
    audit_(auth.person, 'bill paid', b.name + ' ' + month + ' ' + amount);
    return billReply_(b.id, auth);
  } finally { lock.releaseLock(); }
}

/** Takes back one month marked paid by mistake. */
function billUnpay_(p, auth) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ensureBillSheets_(), data = readBills_(), x = data.pays.filter(function (y) { return y.id === String(p.id); })[0];
    if (!x) return { ok: false, error: 'Payment not found' };
    const b = data.bills.filter(function (y) { return y.id === x.billId; })[0];
    if (!b || !billVisible_(b, auth)) return { ok: false, error: 'Payment not found' };
    sh.pays.deleteRow(x.row);
    audit_(auth.person, 'bill payment removed', b.name + ' ' + x.month);
    return billReply_(b.id, auth);
  } finally { lock.releaseLock(); }
}

function billDelete_(p, auth) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = ensureBillSheets_(), data = readBills_(), b = data.bills.filter(function (x) { return x.id === String(p.id); })[0];
    if (!b || !billVisible_(b, auth)) return { ok: false, error: 'Bill not found' };
    if (plainKey_(b.owner) !== plainKey_(auth.person)) return { ok: false, error: 'Not your bill' };
    data.pays.filter(function (x) { return x.billId === b.id; }).map(function (x) { return x.row; }).sort(function (a, c) { return c - a; }).forEach(function (r) { sh.pays.deleteRow(r); });
    sh.bills.deleteRow(b.row);
    audit_(auth.person, 'bill deleted', b.name);
    return Object.assign(billReply_(b.id, auth), { bill: null, deleted: b.id });
  } finally { lock.releaseLock(); }
}

/**
 * Part of the daily job: an unpaid bill or committee month emails its owner (the owner only) once when it comes within its reminder
 * days, once on the due day, and once when it is 3 days late. Each message goes out once for each month. Paid and paused ones are never mentioned.
 */
function checkBillReminders_() {
  const sh = ensureBillSheets_(), data = readBills_(), today = today_();
  const RANK = { b: 1, d: 2, l: 3 };
  data.bills.forEach(function (b) {
    const v = billView_(b, data.pays, today, { person: '' });
    if (!b.active || !v.due || !v.unpaidMonths) return;
    const d = v.daysToDue;
    const stage = d <= -3 ? 'l' : d <= 0 ? 'd' : d <= b.remind ? 'b' : '';
    if (!stage) return;
    const last = b.lastReminder.split(':'), lastYm = last[0], lastStage = last[1] || '';
    if (lastYm === v.nextMonth && (RANK[lastStage] || 0) >= RANK[stage]) return;
    if (lastYm > v.nextMonth) return;
    const to = personEmail_(b.owner);
    if (!to) return;
    const esc2 = function (x) { return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
    const when = d < 0 ? 'was due ' + (-d) + ' day' + (-d === 1 ? '' : 's') + ' ago' : d === 0 ? 'is due today' : 'is due in ' + d + ' day' + (d === 1 ? '' : 's') + ' (' + fmtDate_(v.due) + ')';
    const label = b.kind === 'committee' ? 'Committee instalment' : 'Bill';
    const extra = b.kind === 'committee' && v.left !== null ? '<br>Instalments left: ' + v.left + (b.payout ? ' | Payout month: ' + MONTH_NAMES[+b.payout.slice(5, 7) - 1] + ' ' + b.payout.slice(0, 4) : '') : '';
    MailApp.sendEmail({ to: to, subject: label + ' reminder: ' + b.name + (d < 0 ? ' is overdue' : d === 0 ? ' is due today' : ' due in ' + d + ' day' + (d === 1 ? '' : 's')), name: 'Family Expense Tracker',
      htmlBody: '<p>' + esc2(label) + ' <b>' + esc2(b.name) + '</b> ' + when + '.</p><p>Amount: <b>' + money_(b.amount) + '</b>' + (v.unpaidMonths > 1 ? '<br>' + v.unpaidMonths + ' months are unpaid' : '') + extra + (b.notes ? '<br>Note: ' + esc2(b.notes) : '') + '</p><p>Open the app, Funds tab, Bills and committees, and tap Paid when it is done.</p>' });
    sh.bills.getRange(b.row, 14).setValue(v.nextMonth + ':' + stage);
  });
}

/** What is coming up in the next 30 days: scheduled recurring expenses (the Recurring tab) and unpaid bills and committee instalments you can see. */
function upcomingList_(auth) {
  const today = today_(), ym = today.slice(0, 7), items = [], horizon = 30;
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RECURRING);
  const asYm = function (v) { return v instanceof Date ? dayStr_(v).slice(0, 7) : String(v || '').slice(0, 7); };
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 11).getValues().forEach(function (r) {
    const name = String(r[0]).trim(), amount = Number(r[1]);
    if (!name || String(r[9]).trim().toLowerCase() !== 'yes' || !(amount > 0)) return;
    const owner = String(r[5] || '').trim();
    if (owner && !getConfig_().householdHistory && plainKey_(owner) !== plainKey_(auth.person)) return;
    for (let k = 0; k <= 1; k++) {
      const m = ymAdd_(ym, k);
      if (r[7] instanceof Date && asYm(r[7]) > m) continue;
      if (r[8] instanceof Date && asYm(r[8]) < m) continue;
      if (k === 0 && asYm(r[10]) === m) continue;          // already added this month
      const due = billDue_(m, parseInt(r[6], 10) || 1), d = daysBetween_(today, due);
      if (d < 0 || d > horizon) continue;
      items.push({ type: 'recurring', name: name, amount: loanNum_(amount), due: due, daysToDue: d, category: String(r[2] || ''), payment: String(r[3] || ''), person: owner });
    }
  });
  const data = readBills_();
  data.bills.filter(function (b) { return billVisible_(b, auth); }).forEach(function (b) {
    const v = billView_(b, data.pays, today, auth);
    if (!b.active || !v.due || v.status === 'paid' || v.status === 'done') return;
    if (v.daysToDue > horizon) return;
    items.push({ type: b.kind, name: b.name, amount: b.amount, due: v.due, daysToDue: v.daysToDue, status: v.status, id: b.id });
  });
  // Loans with a due date: money you must repay (borrowed) or expect back (lent), including those already late.
  const ld = readLoans_();
  ld.loans.filter(function (l) { return loanVisible_(l, auth); }).forEach(function (l) {
    const v = loanView_(l, ld.pays, today, auth);
    if (v.status === 'settled' || !v.due || v.daysToDue > horizon) return;
    items.push({ type: v.direction === 'borrowed' ? 'loan_pay' : 'loan_get', name: v.person, amount: v.outstanding, due: v.due, daysToDue: v.daysToDue, status: v.status, id: v.id });
  });
  items.sort(function (a, c) { return a.due.localeCompare(c.due) || a.name.localeCompare(c.name); });
  const sum = function (list) { return loanNum_(list.reduce(function (s2, x) { return s2 + x.amount; }, 0)); };
  return { ok: true, v: 1, today: today, items: items, total: sum(items.filter(function (x) { return x.type !== 'loan_get'; })), incoming: sum(items.filter(function (x) { return x.type === 'loan_get'; })), horizon: horizon };
}

/** Your own saved reflections, newest first (the last 36). A reflection is personal, so nobody else's is shown. */
function reflectionsList_(auth) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(REFLECTIONS);
  if (!sh || sh.getLastRow() < 2) return { ok: true, v: 1, items: [] };
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 9).getValues(), items = [];
  for (let i = rows.length - 1; i >= 0 && items.length < 36; i--) {
    const r = rows[i];
    if (plainKey_(String(r[1])) !== plainKey_(auth.person)) continue;
    items.push({ date: r[0] instanceof Date ? dayStr_(r[0]) : String(r[0] || '').slice(0, 10), kind: String(r[2]), label: String(r[3] || ''), q1: String(r[4] || ''), q2: String(r[5] || ''), q3: String(r[6] || ''), numbers: String(r[7] || '') });
  }
  return { ok: true, v: 1, items: items };
}

// ======================================================================
// Monthly category limits, set from the app (Settings column G)
// ======================================================================

/** p.limits = { "Food & Dining 🍔": 10000, "Fun 🎉": "" }. A number sets that category's limit; empty or 0 removes it. Everything is checked before anything is written. */
function limitsSet_(p, auth) {
  const incoming = p.limits;
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return { ok: false, error: 'Invalid limits' };
  return withLock_(function () {
    const st = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS);
    const rows = st.getRange('D2:G40').getValues(), at = {};
    rows.forEach(function (r, i) { const c = String(r[0]).trim(); if (c) at[c] = i; });
    const changes = [];
    const names = Object.keys(incoming);
    for (let k = 0; k < names.length; k++) {
      const c = names[k];
      if (!Object.prototype.hasOwnProperty.call(at, c)) return { ok: false, error: 'Invalid category: ' + c.slice(0, 40) };
      const raw = incoming[c], v = raw === '' || raw === null ? 0 : Number(raw);
      if (!isFinite(v) || v < 0 || v >= 1e10) return { ok: false, error: 'Invalid limit for ' + c.slice(0, 40) };
      changes.push([at[c], Math.round(v)]);
    }
    changes.forEach(function (ch) { st.getRange(2 + ch[0], 7).setValue(ch[1] > 0 ? ch[1] : ''); });
    bumpData_();   // reports are cached, and they show the limits
    audit_(auth.person, 'limits changed', changes.length + ' categories');
    return { ok: true, limits: getConfig_().limits };
  });
}

// ======================================================================
// Income (private: each person sees and changes only their own)
// ======================================================================

function incomeSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(INCOME);
  if (!sh) {   // made on first use, so no setup() run is needed
    sh = ss.insertSheet(INCOME);
    sh.getRange(1, 1, 1, 7).setValues([['Date', 'Person', 'Source', 'Amount', 'Remarks', 'ID', 'Saved at']]).setFontWeight('bold');
    sh.getRange('A2:A3000').setNumberFormat('yyyy-mm-dd');
    sh.getRange('D2:D3000').setNumberFormat('#,##0');
    sh.setColumnWidths(1, 7, 120);
    sh.setFrozenRows(1);
  }
  return sh;
}

function incomeDay_(v) { return v instanceof Date ? dayStr_(v) : String(v || '').slice(0, 10); }

function incomeAdd_(p, auth) {
  const amount = Number(p.amount), dateStr = cleanDate_(p.date || today_());
  const id = String(p.id || '').trim().slice(0, 60);
  if (!(amount > 0) || amount > 1e9 || !isFinite(amount)) return { ok: false, error: 'Invalid amount' };
  if (!dateStr) return { ok: false, error: 'Invalid date' };
  if (!id) return { ok: false, error: 'Invalid income entry' };
  const source = String(p.source || '').trim().slice(0, 60) || 'Income', remarks = String(p.remarks || '').trim().slice(0, 200);
  return withLock_(function () {
    const sh = incomeSheet_(), last = sh.getLastRow();
    if (last > 1) {
      const start = Math.max(2, last - 199);
      if (sh.getRange(start, 6, last - start + 1, 1).getValues().flat().indexOf(id) !== -1) return { ok: true, duplicate: true };   // a retry of the same entry
    }
    sh.appendRow([dateStr, auth.person, source, Math.round(amount * 100) / 100, remarks, id, new Date()]);
    audit_(auth.person, 'income_add', source + ' ' + amount + ' ' + dateStr);
    return { ok: true };
  });
}

/** Your income for one month (ym = "YYYY-MM"): the total and the latest entries. */
function incomeMonth_(p, auth) {
  const ym = String(p.ym || '').trim();
  if (!/^\d{4}-\d{2}$/.test(ym)) return { ok: false, error: 'Invalid month' };
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(INCOME);
  if (!sh || sh.getLastRow() < 2) return { ok: true, ym: ym, total: 0, items: [] };
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues(), items = [];
  let total = 0;
  rows.forEach(function (r) {
    if (norm_(r[1]) !== norm_(auth.person)) return;
    const day = incomeDay_(r[0]);
    if (day.slice(0, 7) !== ym) return;
    const amt = Number(r[3]) || 0;
    total += amt;
    items.push({ id: String(r[5]), date: day, source: String(r[2] || ''), amount: amt, remarks: String(r[4] || '') });
  });
  items.sort(function (a, b) { return b.date.localeCompare(a.date); });
  return { ok: true, ym: ym, total: Math.round(total * 100) / 100, items: items.slice(0, 60) };
}

function incomeDelete_(p, auth) {
  const id = String(p.id || '').trim();
  if (!id) return { ok: false, error: 'Invalid income entry' };
  return withLock_(function () {
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(INCOME);
    if (!sh || sh.getLastRow() < 2) return { ok: false, error: 'Entry not found' };
    const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues();
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][5]) !== id) continue;
      if (norm_(rows[i][1]) !== norm_(auth.person)) return { ok: false, error: 'Not your entry' };
      sh.deleteRow(i + 2);
      audit_(auth.person, 'income_delete', rows[i][2] + ' ' + rows[i][3]);
      return { ok: true };
    }
    return { ok: false, error: 'Entry not found' };
  });
}

// ======================================================================
// Older payment names
// ======================================================================

// Older, plain names and the mode in the grouped list that they most likely mean. Only used when that mode is in the user's list.
const PAYMENT_ALIASES = {
  'cash': 'Physical Cash (PKR)', 'cash in hand': 'Physical Cash (PKR)', 'physical cash': 'Physical Cash (PKR)', 'cod': 'Cash on Delivery (COD)', 'cash on delivery': 'Cash on Delivery (COD)',
  'debit card': 'Debit Cards', 'debit': 'Debit Cards', 'atm card': 'Debit Cards', 'credit card': 'Credit Cards', 'credit': 'Credit Cards',
  'bank transfer': 'IBFT', 'online transfer': 'IBFT', 'ibft': 'IBFT', 'raast': 'Raast (P2P & P2M)', 'rtgs': 'RTGS (PRISM)',
  'cheque': 'Cheques & Pay Orders', 'check': 'Cheques & Pay Orders', 'pay order': 'Cheques & Pay Orders',
  'easypaisa': 'Telecom Wallets', 'easy paisa': 'Telecom Wallets', 'jazzcash': 'Telecom Wallets', 'jazz cash': 'Telecom Wallets', 'upaisa': 'Telecom Wallets', 'zindigi': 'Telecom Wallets',
  'nayapay': 'Electronic Money Institutions (EMIs)', 'sadapay': 'Electronic Money Institutions (EMIs)',
  'google pay': 'Tap-to-Pay / X-Pay', 'apple pay': 'Tap-to-Pay / X-Pay', 'tap to pay': 'Tap-to-Pay / X-Pay',
  '1bill': '1Bill / Kuickpay', 'kuickpay': '1Bill / Kuickpay', 'payfast': 'Payment Gateways', 'safepay': 'Payment Gateways', 'bnpl': 'Buy Now, Pay Later (BNPL)',
  'wire transfer': 'Cross-Border Transfers', 'western union': 'Cross-Border Transfers', 'moneygram': 'Cross-Border Transfers', 'payoneer': 'Freelancer / Export Gateways'
};

/** Payment modes used by entries or recurring rows that are not in the list in Settings (so the reports cannot group them). */
function unlistedPayments_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), listed = {};
  getConfig_().payments.forEach(function (n) { listed[norm_(n)] = true; });
  const found = {};
  const scan = function (sheet, col, key) {
    if (!sheet || sheet.getLastRow() < 2) return;
    sheet.getRange(2, col, sheet.getLastRow() - 1, 1).getValues().forEach(function (r) {
      const v = String(r[0] || '').trim(), k = norm_(v);
      if (!v || listed[k]) return;
      if (!found[k]) found[k] = { name: v, entries: 0, recurring: 0 };
      found[k][key]++;
    });
  };
  scan(ss.getSheetByName(EXPENSES), 6, 'entries');
  scan(ss.getSheetByName(RECURRING), 4, 'recurring');
  return Object.keys(found).map(function (k) { return found[k]; }).sort(function (a, b) { return b.entries - a.entries || b.recurring - a.recurring; });
}

/**
 * Finds the older payment names that your entries still use and that are not in your list, and the mode in your list each most likely
 * means (PAYMENT_ALIASES). With apply = true the entries and recurring rows are changed. Names it cannot match are left as they are.
 */
function olderPaymentFixes_(apply) {
  const listed = {};
  getConfig_().payments.forEach(function (n) { listed[norm_(n)] = n; });
  const fixes = [], left = [];
  unlistedPayments_().forEach(function (u) {
    const to = PAYMENT_ALIASES[norm_(u.name)];
    if (to && listed[norm_(to)]) fixes.push({ from: u.name, to: listed[norm_(to)], entries: u.entries, recurring: u.recurring });
    else left.push(u);
  });
  if (apply) fixes.forEach(function (f) { mergePaymentMode_(f.from, f.to); });
  return { fixes: fixes, left: left };
}

/** Menu item: shows what would change, asks, then changes the older names. */
function fixOlderPaymentNames() {
  const ui = SpreadsheetApp.getUi(), p = olderPaymentFixes_(false);
  const count = function (x) { return x.entries + ' entr' + (x.entries === 1 ? 'y' : 'ies') + (x.recurring ? ', ' + x.recurring + ' recurring' : ''); };
  const left = p.left.map(function (x) { return '• "' + x.name + '" (' + count(x) + ')'; }).join('\n');
  if (!p.fixes.length && !p.left.length) { ui.alert('Payment names', 'Every payment mode used in your entries is in your list. There is nothing to fix.', ui.ButtonSet.OK); return; }
  if (!p.fixes.length) {
    ui.alert('Payment names', 'These payment names are not in your list, and I could not tell which mode they mean:\n\n' + left + '\n\nAdd them to the list in Settings (columns J and K), or use Expense Tracker > Merge an older payment mode.', ui.ButtonSet.OK);
    return;
  }
  const lines = p.fixes.map(function (f) { return '• "' + f.from + '" becomes "' + f.to + '" (' + count(f) + ')'; }).join('\n');
  const ok = ui.alert('Fix older payment names', 'These older names will be changed to the matching mode in your list:\n\n' + lines +
    (left ? '\n\nLeft as they are (add them to your list, or use "Merge an older payment mode"):\n' + left : '') +
    '\n\nThis cannot be undone. A backup is a good idea first (Expense Tracker > Back up now).\n\nContinue?', ui.ButtonSet.YES_NO);
  if (ok !== ui.Button.YES) return;
  const r = olderPaymentFixes_(true);
  ui.alert('Payment names fixed', r.fixes.length + ' older name' + (r.fixes.length === 1 ? '' : 's') + ' changed. Rebuild the Dashboard (Expense Tracker > Rebuild dashboard) or change its month to see the new totals.', ui.ButtonSet.OK);
}

// ======================================================================
// Receipt photos: one picture per entry, kept in a Drive folder
// ======================================================================

const RECEIPTS = 'Receipts', RECEIPT_FOLDER_NAME = 'Expense Tracker receipts', RECEIPT_MAX_BYTES = 2500000;
const RECEIPT_HEADERS = ['Entry ID', 'Upload ID', 'File ID', 'File name', 'Size (bytes)', 'Person', 'Uploaded'];
const RECEIPT_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

function receiptSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(RECEIPTS);
  if (!sh) { sh = ss.insertSheet(RECEIPTS); sh.getRange(1, 1, 1, RECEIPT_HEADERS.length).setValues([RECEIPT_HEADERS]).setFontWeight('bold'); }
  return sh;
}
function receiptRows_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RECEIPTS);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, RECEIPT_HEADERS.length).getValues().map(function (r, i) {
    return { row: i + 2, entry: String(r[0] || ''), upload: String(r[1] || ''), file: String(r[2] || ''), name: String(r[3] || ''), size: Number(r[4]) || 0, person: String(r[5] || '') };
  }).filter(function (r) { return r.entry; });
}
/** { entryId: true } for every entry that has a photo. Reads nothing when the tab does not exist yet. */
function receiptIds_() { const o = {}; receiptRows_().forEach(function (r) { o[r.entry] = true; }); return o; }
function receiptFolder_() {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('RECEIPT_FOLDER_ID');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { /* made again below */ } }
  const folder = DriveApp.createFolder(RECEIPT_FOLDER_NAME);
  props.setProperty('RECEIPT_FOLDER_ID', folder.getId());
  return folder;
}
function receiptTrash_(fileId) { try { DriveApp.getFileById(fileId).setTrashed(true); } catch (e) { /* already gone */ } }
/** Removes the photo of an entry (the file to the Drive bin, the row from the tab). Safe when there is none. */
function receiptRemove_(entryId) {
  receiptRows_().filter(function (r) { return r.entry === entryId; }).reverse().forEach(function (r) {
    receiptTrash_(r.file); SpreadsheetApp.getActiveSpreadsheet().getSheetByName(RECEIPTS).deleteRow(r.row);
  });
}

/** Saves a picture for one of your own entries. p: { id (this upload, for retries), entryId, mime, data (base64) }. The same upload id again changes nothing; a new upload id replaces the old picture. */
function receiptUpload_(p, auth) {
  const mime = String(p.mime || '').toLowerCase(), ext = RECEIPT_TYPES[mime];
  if (!ext) return { ok: false, error: 'Receipt must be a JPEG, PNG or WebP picture' };
  const b64 = String(p.data || '').replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
  if (!b64 || !/^[A-Za-z0-9+\/]+={0,2}$/.test(b64)) return { ok: false, error: 'Receipt picture is not valid' };
  if (b64.length * 0.75 > RECEIPT_MAX_BYTES) return { ok: false, error: 'Receipt picture is too large' };
  const uid = String(p.id || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 50);
  if (!uid) return { ok: false, error: 'Receipt upload id missing' };
  return withLock_(function () {
    const found = findOwnRow_(p.entryId, auth);
    if (found.error) return { ok: false, error: found.error === 'Not your entry' ? found.error : found.error === 'Entry not found' ? 'Entry not found' : found.error };
    const entryId = String(p.entryId).trim(), same = receiptRows_().filter(function (r) { return r.entry === entryId; });
    if (same.some(function (r) { return r.upload === uid; })) return { ok: true, duplicate: true };
    let bytes;
    try { bytes = Utilities.base64Decode(b64); } catch (e) { return { ok: false, error: 'Receipt picture is not valid' }; }
    if (bytes.length > RECEIPT_MAX_BYTES) return { ok: false, error: 'Receipt picture is too large' };
    const v = found.values, name = dayStr_(v[0]) + ' ' + String(v[3]).replace(/[^\p{L}\p{N} ]+/gu, '').trim().slice(0, 30) + ' ' + v[4] + ' ' + entryId.slice(0, 8) + '.' + ext;
    const file = receiptFolder_().createFile(Utilities.newBlob(bytes, mime, name));
    same.reverse().forEach(function (r) { receiptTrash_(r.file); receiptSheet_().deleteRow(r.row); });   // a new picture replaces the old one
    const sh = receiptSheet_();
    sh.getRange(sh.getLastRow() + 1, 1, 1, RECEIPT_HEADERS.length).setValues([[entryId, uid, file.getId(), name, bytes.length, auth.person, new Date()]]);
    SpreadsheetApp.flush();
    audit_(auth.person, same.length ? 'Receipt replaced' : 'Receipt added', describeRow_(v));
    return { ok: true, size: bytes.length, replaced: same.length > 0 };
  });
}

/** The picture of one of your own entries, as base64 (the file itself stays private in Drive). */
function receiptGet_(p, auth) {
  const entryId = String(p.entryId || '').trim();
  const found = findOwnRow_(entryId, auth);
  if (found.error) return { ok: false, error: found.error };
  const rec = receiptRows_().filter(function (r) { return r.entry === entryId; })[0];
  if (!rec) return { ok: false, error: 'No receipt' };
  try {
    const blob = DriveApp.getFileById(rec.file).getBlob();
    return { ok: true, mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
  } catch (e) { return { ok: false, error: 'Receipt file not found' }; }
}

function receiptDelete_(p, auth) {
  return withLock_(function () {
    const found = findOwnRow_(p.entryId, auth);
    if (found.error) return { ok: false, error: found.error };
    const entryId = String(p.entryId).trim();
    if (!receiptRows_().some(function (r) { return r.entry === entryId; })) return { ok: true, none: true };
    receiptRemove_(entryId); SpreadsheetApp.flush();
    audit_(auth.person, 'Receipt removed', describeRow_(found.values));
    return { ok: true };
  });
}

// ======================================================================
// Backup and health check
// ======================================================================

const BACKUP_PREFIX = 'Expense Tracker backup ';
const BACKUP_FOLDER_NAME = 'Expense Tracker backups';
const BACKUP_KEEP = 8;   // the newest copies kept; older ones go to the Drive bin

/** The Drive folder that holds the backups. Made on first use, remembered by id, made again if it was deleted. */
function backupFolder_() {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('BACKUP_FOLDER_ID');
  if (id) {
    try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) { /* made again below */ }
  }
  const folder = DriveApp.createFolder(BACKUP_FOLDER_NAME);
  props.setProperty('BACKUP_FOLDER_ID', folder.getId());
  return folder;
}

/**
 * Makes a dated copy of the whole spreadsheet in the backup folder and keeps the newest BACKUP_KEEP copies.
 * Runs every Sunday ~2am (installTriggers) and from the menu. The result is kept for the health check; a failure is
 * written to the Audit tab and emailed to the summary recipients.
 */
function runBackup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let res;
  try {
    const stamp = Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd HHmm');
    const folder = backupFolder_();
    const copy = DriveApp.getFileById(ss.getId()).makeCopy(BACKUP_PREFIX + stamp, folder);
    const files = [], it = folder.getFiles();
    while (it.hasNext()) { const f = it.next(); if (String(f.getName()).indexOf(BACKUP_PREFIX) === 0) files.push(f); }
    files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
    files.slice(BACKUP_KEEP).forEach(function (f) { f.setTrashed(true); });
    res = { at: new Date().toISOString(), ok: true, name: copy.getName(), kept: Math.min(files.length, BACKUP_KEEP) };
  } catch (err) {
    res = { at: new Date().toISOString(), ok: false, error: String((err && err.message) || err).slice(0, 300) };
  }
  PropertiesService.getScriptProperties().setProperty('LAST_BACKUP', JSON.stringify(res));
  audit_('system', res.ok ? 'backup' : 'backup failed', res.ok ? res.name : res.error);
  if (!res.ok) {
    try {
      const to = getSummaryEmails_().join(',') || Session.getEffectiveUser().getEmail();
      MailApp.sendEmail({ to: to, subject: 'Family Expense Tracker: the weekly backup failed', body: 'The backup of your expense sheet did not run.\n\nReason: ' + res.error +
        '\n\nIn the sheet use Expense Tracker > Back up now to try again. If it keeps failing, Google may need you to approve access to Drive: run the function installTriggers in Apps Script once.' });
    } catch (e) { /* nothing more to try */ }
  }
  return res;
}

/** Menu item: backs up now and says what happened. */
function backupNow() {
  const ui = SpreadsheetApp.getUi(), res = runBackup();
  ui.alert(res.ok ? 'Backup made' : 'The backup did not work', res.ok ? 'A copy named "' + res.name + '" is in your Drive folder "' + BACKUP_FOLDER_NAME + '". The newest ' + BACKUP_KEEP + ' copies are kept.' : res.error, ui.ButtonSet.OK);
}

/** Menu item: shows where the backups are. */
function openBackupFolder() {
  const ui = SpreadsheetApp.getUi();
  try { ui.alert('Backup folder', backupFolder_().getUrl(), ui.ButtonSet.OK); }
  catch (e) { ui.alert('Backup folder', 'Could not open it: ' + e.message, ui.ButtonSet.OK); }
}

/** How many entries use a payment mode that is not in the list, and which (at most five names). */
function paymentsHealth_() {
  try {
    const u = unlistedPayments_();
    return { entriesNotInList: u.reduce(function (n, x) { return n + x.entries; }, 0), modes: u.slice(0, 5).map(function (x) { return x.name; }) };
  } catch (e) { return { entriesNotInList: 0, modes: [] }; }
}

/** For the app's connection check: is everything set up and working? Nothing private in it. */
function healthCheck_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const handlers = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  const triggers = {};
  ['runRecurring', 'checkFundReminders', 'sendWeeklySummary', 'sendMonthlySummary', 'runBackup'].forEach(function (h) { triggers[h] = handlers.indexOf(h) !== -1; });
  let quota = null, last = null;
  try { quota = MailApp.getRemainingDailyQuota(); } catch (e) { /* unknown */ }
  try { last = JSON.parse(PropertiesService.getScriptProperties().getProperty('LAST_BACKUP') || 'null'); } catch (e) { /* none */ }
  const missing = [EXPENSES, SETTINGS, PLAN, FUNDS, RECURRING, REFLECTIONS, DEVICES, AUDIT, DASHBOARD].filter(function (n) { return !ss.getSheetByName(n); });
  const ex = ss.getSheetByName(EXPENSES);
  return { ok: true, version: VERSION, now: new Date().toISOString(), tz: ss.getSpreadsheetTimeZone(), triggers: triggers, emailQuota: quota,
           lastBackup: last, missingTabs: missing, expenseRows: ex ? Math.max(0, ex.getLastRow() - 1) : 0, payments: paymentsHealth_() };
}

// ======================================================================
// Settings and small helpers
// ======================================================================

/** Personal allowances (pocket money) in Settings S (person), T (monthly amount) and U (categories that do not count, comma separated). */
function readAllowances_(st) {
  const out = [];
  st.getRange('S2:U9').getValues().forEach(function (r) {
    const person = String(r[0] || '').trim(), amount = Math.round(zakatNum_(r[1]));
    if (person && amount > 0) out.push({ person: person, amount: amount, excluded: String(r[2] || '').split(',').map(function (x) { return x.trim(); }).filter(String) });
  });
  return out;
}

/** Compares names ignoring case, emoji, spacing and punctuation, so "groceries" matches "Groceries 🛒". */
function plainKey_(v) { return String(v === null || v === undefined ? '' : v).toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, ''); }

/**
 * For each person with an allowance: what they have spent this month and what is left. What counts is that person's own entries that are
 * not Savings, not in a fixed-cost category and not in their "not counted" categories (Settings U).
 */
function personalAllowances_(rows, ym, cfg) {
  return (cfg.allowances || []).map(function (a) {
    const skip = a.excluded.map(plainKey_), who = plainKey_(a.person);
    let spent = 0;
    rows.forEach(function (r) {
      if (r.ds.slice(0, 7) !== ym || plainKey_(r.person) !== who || r.type === 'Savings' || cfg.fixed.indexOf(r.cat) !== -1 || skip.indexOf(plainKey_(r.cat)) !== -1) return;
      spent += r.amt;
    });
    spent = Math.round(spent);
    return { person: a.person, allowance: a.amount, spent: spent, left: a.amount - spent, pct: Math.round(spent / a.amount * 100), excluded: a.excluded };
  });
}

/** When "show everyone's entries" is off (Settings B5 = No), each phone only receives its own person's allowance figures. */
function scopeAllowances_(res, p) {
  try {
    if (!res || !p.__auth) return res;
    const hasB = res.budget && res.budget.allowances && res.budget.allowances.length, hasA = res.allowances && res.allowances.length, hasP = res.people && res.people.length;
    if (!hasB && !hasA && !hasP) return res;
    if (getConfig_().householdHistory) return res;
    const mine = function (list) { return list.filter(function (a) { return plainKey_(a.person) === plainKey_(p.__auth.person); }); };
    if (hasB) res.budget.allowances = mine(res.budget.allowances);
    if (hasA) res.allowances = mine(res.allowances);
    if (hasP) { res.people = mine(res.people); res.limitedToMine = true; }
  } catch (e) { /* leaves the response as it is */ }
  return res;
}

/** Every entry in the sheet as plain objects (date, time, person, category, amount, payment, remarks, type, deposit, mine). */
function allEntries_(auth) {
  const ex = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(EXPENSES), last = ex.getLastRow(), list = [];
  if (last > 1) {
    ex.getRange(2, 1, last - 1, 12).getValues().forEach(function (r) {
      if (!(r[0] instanceof Date)) return;
      list.push({ date: dayStr_(r[0]), time: timeStr_(r[2]), person: String(r[8] || ''), category: String(r[3] || ''), amount: Number(r[4]) || 0, payment: String(r[5] || ''),
                  remarks: String(r[6] || ''), type: String(r[10] || ''), deposit: String(r[7]) === 'Recurring' || String(r[11]) === 'Deposit', transfer: String(r[7]) === 'Transfer',
                  mine: plainKey_(r[8]) === plainKey_(auth.person) });
    });
  }
  return list;
}

/** Everyone's entries, newest first, read-only (Settings B5 can switch this off). offset and limit page through them; person filters. */
function householdHistory_(p, auth) {
  const cfg = getConfig_();
  if (!cfg.householdHistory) return { ok: false, error: 'Household history is off' };
  let list = allEntries_(auth);
  const people = [], seen = {};
  list.forEach(function (e) { const k = plainKey_(e.person); if (e.person && !seen[k]) { seen[k] = true; people.push(e.person); } });
  people.sort();
  const want = plainKey_(p.person);
  if (want) list = list.filter(function (e) { return plainKey_(e.person) === want; });
  list.sort(function (a, b) { return (b.date + b.time).localeCompare(a.date + a.time); });
  const offset = Math.max(0, parseInt(p.offset, 10) || 0), limit = Math.min(60, Math.max(1, parseInt(p.limit, 10) || 30));
  return { ok: true, entries: list.slice(offset, offset + limit), total: list.length, offset: offset, hasMore: offset + limit < list.length, people: people };
}

const EXPORT_MAX = 5000;   // the most entries one export returns

/**
 * Entries between two dates (inclusive), oldest first, for the app's CSV and print export. scope "mine" is the caller's own entries;
 * "all" is everyone's and follows Settings B5 like the household list does. At most EXPORT_MAX are returned (truncated says if there were more).
 */
function exportEntries_(p, auth) {
  const from = cleanDate_(p.from), to = cleanDate_(p.to);
  if (!from || !to) return { ok: false, error: 'Invalid date' };
  if (from > to) return { ok: false, error: 'Invalid range' };
  const scope = p.scope === 'all' ? 'all' : 'mine';
  if (scope === 'all' && !getConfig_().householdHistory) return { ok: false, error: 'Household history is off' };
  const list = allEntries_(auth).filter(function (e) { return e.date >= from && e.date <= to && (scope === 'all' || e.mine); });
  list.sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); });
  return { ok: true, entries: list.slice(0, EXPORT_MAX), total: list.length, truncated: list.length > EXPORT_MAX, from: from, to: to, scope: scope, limit: EXPORT_MAX };
}

/** The payment modes in Settings J (mode) and K (group), as groups in the order they first appear. A mode with no group goes under "Other". */
function readPaymentGroups_(st) {
  const rows = st.getRange('J2:K40').getValues();
  let notes = [];
  try { const n = st.getRange('J2:J40').getNotes(); if (Array.isArray(n)) notes = n; } catch (e) { /* no notes */ }
  const groups = [], at = {};
  rows.forEach(function (r, i) {
    const name = String(r[0] || '').trim();
    if (!name) return;
    const g = String(r[1] || '').trim() || 'Other';
    if (!(g in at)) { at[g] = groups.length; groups.push({ group: g, modes: [] }); }
    groups[at[g]].modes.push({ name: name, note: String((notes[i] && notes[i][0]) || '') });
  });
  return groups;
}

function getConfig_() {
  const st = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS);
  const catRows = st.getRange('D2:G40').getValues().filter(function (r) { return String(r[0]).trim(); });
  const types = {};
  catRows.forEach(function (r) {
    const t = KAKEIBO_TYPES.find(function (x) { return x.toLowerCase() === String(r[1]).trim().toLowerCase(); });
    types[String(r[0])] = t || 'Extra';
  });
  const groupedPayments = readPaymentGroups_(st);
  return {
    currency: String(st.getRange('B3').getValue() || ''),
    warnAt: (function (v) { return v >= 50 && v <= 99 ? Math.round(v) : 80; })(Number(st.getRange('B4').getValue())),
    summaryEmails: String(st.getRange('B2').getValue() || '').split(/[,;\s]+/).filter(function (x) { return x.indexOf('@') > 0; }),
    categories: catRows.map(function (r) { return String(r[0]); }),
    limits: (function () { const o = {}; catRows.forEach(function (r) { if (Number(r[3]) > 0) o[String(r[0])] = Number(r[3]); }); return o; })(),
    types: types,
    fixed: catRows.filter(function (r) { return String(r[2]).trim().toLowerCase() === 'yes'; }).map(function (r) { return String(r[0]); }),
    householdHistory: String(st.getRange('B5').getValue()).trim().toLowerCase() !== 'no',   // Settings B5: show everyone's entries in the app
    allowances: readAllowances_(st),
    loansDefaultShared: String(st.getRange('B6').getValue()).trim().toLowerCase() !== 'no',   // Settings B6: new loans are visible to everyone by default
    payments: groupedPayments.flatMap(function (g) { return g.modes.map(function (m) { return m.name; }); }),   // names, in group order
    paymentGroups: groupedPayments,                                                                              // [{ group, modes: [{ name, note }] }]
    people: st.getRange('H2:I20').getValues()
      .filter(function (r) { return String(r[0]).trim(); })
      .map(function (r) { return { name: String(r[0]).trim(), email: String(r[1] || '').trim() }; }),
    funds: st.getRange('L2:Q10').getValues()
      .map(function (r, i) {
        return { name: String(r[0]).trim(), category: String(r[1]).trim(), target: Number(r[2]) || 0,
                 targetDate: r[3] instanceof Date ? dayStr_(r[3]) : (cleanDate_(r[3]) || ''), lastReminder: String(r[4] || ''), row: i + 2,
                 basis: String(r[5] || '').trim().toLowerCase() === 'balance' ? 'balance' : 'collected' };   // Settings Q: what the target counts (blank = collected)
      })
      .map(function (f, i) { f.slot = i; return f; })
      .filter(function (f) { return f.name && f.category && f.slot < MAX_FUNDS; })
  };
}

function parseBody_(e) {
  if (e && e.postData && e.postData.contents) {
    try {
      const body = JSON.parse(e.postData.contents);
      if (body && typeof body === 'object') return body;
    } catch (x) { /* fall through */ }
  }
  return (e && e.parameter) || {};
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    return fn();
  } catch (err) {
    return { ok: false, error: String(err) };
  } finally {
    try { lock.releaseLock(); } catch (x) { /* not held */ }
  }
}

// ======================================================================
// Read cache for the heavy reports
// ======================================================================

const READ_CACHE_SECONDS = 300, READ_CACHE_MAX_CHARS = 95000;   // CacheService keeps up to 100 KB a value

/** Every write that changes entries or fund setup calls this. A cached report is then never older than the last change made through the script. */
function bumpData_() {
  try { PropertiesService.getScriptProperties().setProperty('DATA_VER', Date.now() + '-' + Math.random().toFixed(8)); } catch (e) { /* the cache then expires on its own */ }
}

/** Runs fn, or returns the same report from the cache when nothing has changed, it is the same day, and it is the same person asking.
 *  A cache that is missing or fails is skipped: the report is then just computed as before. */
function cachedRead_(name, p, auth, fn) {
  let cache, key;
  try {
    cache = CacheService.getScriptCache();
    const q = Object.assign({}, p);
    delete q.token; delete q.action; delete q.__auth;   // the key must not hold the sign-in token
    const ver = PropertiesService.getScriptProperties().getProperty('DATA_VER') || '0';
    const raw = [name, ver, today_(), auth.person, JSON.stringify(q)].join('|');
    key = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, raw));
    const hit = cache.get(key);
    if (hit) return JSON.parse(hit);
  } catch (e) { return fn(); }
  const res = fn();
  try {
    const text = JSON.stringify(res);
    if (res && res.ok && text.length <= READ_CACHE_MAX_CHARS) cache.put(key, text, READ_CACHE_SECONDS);
  } catch (e) { /* not kept; the next read computes it */ }
  return res;
}

/** Time zone of the spreadsheet. All dates are read and written in this zone so days never shift. */
function tz_() { return SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(); }
function dayStr_(d) { return Utilities.formatDate(d, tz_(), 'yyyy-MM-dd'); }
function today_() { return dayStr_(new Date()); }
function nowTime_() { return Utilities.formatDate(new Date(), tz_(), 'HH:mm'); }

/** A time cell comes back as a Date (or a fraction of a day); returns "HH:mm". */
function timeStr_(t) {
  if (t instanceof Date) return Utilities.formatDate(t, tz_(), 'HH:mm');
  const mins = Math.round((Number(t) || 0) * 1440);
  return ('0' + (Math.floor(mins / 60) % 24)).slice(-2) + ':' + ('0' + (mins % 60)).slice(-2);
}

/** Accepts "YYYY-MM-DD" or "DD/MM/YYYY"; returns "YYYY-MM-DD" or null if it is not a real date. */
function cleanDate_(s) {
  s = String(s || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/), y, mo, d;
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/))) { d = +m[1]; mo = +m[2]; y = +m[3]; }
  else return null;
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2);
}

function parseTime_(s) {
  const m = String(s || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = +m[1], mi = +m[2];
  return (h < 24 && mi < 60) ? (h * 60 + mi) / 1440 : null;
}

/** Compares ignoring case, emoji and punctuation, so "Food & Dining" matches "Food & Dining 🍔". */
function norm_(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function matchOption_(input, list, fallback) {
  const want = norm_(input);
  if (want) {
    const hit = list.find(function (x) { return norm_(x) === want; });
    if (hit) return hit;
  }
  return list.find(function (x) { return norm_(x) === norm_(fallback); }) || fallback;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ======================================================================
// Helpers you run from the editor
// ======================================================================

/** Adds one test expense so you can check the sheet and dashboard. Delete the row afterwards. */
function testInsert() {
  const res = saveExpense_({ amount: '1250', category: 'Food & Dining', payment: 'Cash', remarks: 'test lunch', device: 'Editor', id: 'test-' + Date.now() },
                           { person: 'Test' });
  Logger.log(JSON.stringify(res));
}

/** Sends a test email to the summary address (also makes Google ask for the permission to send email). */
function sendTestEmail() {
  const to = getSummaryEmails_().join(',') || Session.getEffectiveUser().getEmail();
  MailApp.sendEmail({ to: to, subject: 'Family Expense Tracker: test email', body: 'Emails from your tracker work.' });
  Logger.log('Test email sent to ' + to);
}

/** Logs each person's link (no secret inside) and warns about people with no email. Run after deploying. */
function showLinks() {
  const base = ScriptApp.getService().getUrl();
  Logger.log('Web app URL (must end in /exec): ' + base);
  if (!PWA_URL) {
    Logger.log('PWA_URL is empty. Host the offline-app folder, paste its address into PWA_URL at the top of Code.gs, deploy a new version, then run showLinks() again.');
    return;
  }
  const app = PWA_URL.replace(/\/?$/, '/');
  getConfig_().people.forEach(function (x) {
    Logger.log(x.name + (x.email ? '' : '   <-- NO EMAIL in Settings column I: this person cannot sign in yet') +
      '\n' + app + '?api=' + encodeURIComponent(base) + '&person=' + encodeURIComponent(x.name));
  });
}

/**
 * Builds (or rebuilds) the Dashboard tab with formulas and charts.
 * Safe to re-run any time, e.g. after changing the currency in Settings.
 * Change the month by typing the first day of any month into Dashboard!B3.
 */
function buildDashboard() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(DASHBOARD) || ss.insertSheet(DASHBOARD);
  sh.clear();
  sh.clearConditionalFormatRules();
  sh.getCharts().forEach(c => sh.removeChart(c));

  const cur = String(ss.getSheetByName(SETTINGS).getRange('B3').getValue() || '');
  const money = '"' + cur + '" #,##0';
  const T = 'Expenses!$A$2:$A', C = 'Expenses!$D$2:$D', A = 'Expenses!$E$2:$E',
        PM = 'Expenses!$F$2:$F', P = 'Expenses!$I$2:$I', K = 'Expenses!$K$2:$K';
  const FIX = 'FILTER(Settings!$D$2:$D$40,Settings!$F$2:$F$40="Yes")';
  const dateM = T + ',">="&$B$3,' + T + ',"<"&EDATE($B$3,1)';
  const notSav = ',' + K + ',"<>Savings"';   // spending only: Savings-type entries are not spending
  const inMonth = dateM + notSav;
  const fixedSum = 'IFERROR(SUMPRODUCT(SUMIFS(' + A + ',' + inMonth + ',' + C + ',' + FIX + ')),0)';
  const plan = col => '=N(IFERROR(ARRAYFORMULA(LOOKUP(2,1/((Plan!$A$4:$A$39<>"")*(Plan!$A$4:$A$39<=$B$3)),Plan!$' + col + '$4:$' + col + '$39)),0))';

  // Title and summary
  sh.getRange('A1').setValue('Family Expense Dashboard').setFontSize(18).setFontWeight('bold');
  sh.getRange('A3:A9').setValues([['Month (type 1st of any month)'], ['Total spent'], ['Transactions'], ['Daily average'], ['Top category'], ['Fixed costs paid'], ['Invested / saved']]).setFontWeight('bold');
  sh.getRange('B3').setFormula('=DATE(YEAR(TODAY()),MONTH(TODAY()),1)').setNumberFormat('mmm yyyy');
  sh.getRange('B4').setFormula('=SUMIFS(' + A + ',' + inMonth + ')').setNumberFormat(money);
  sh.getRange('B5').setFormula('=COUNTIFS(' + inMonth + ')');
  sh.getRange('B6').setFormula('=IFERROR(B4/IF(EOMONTH($B$3,0)>=TODAY(),IF($B$3>TODAY(),1,DAY(TODAY())),DAY(EOMONTH($B$3,0))),0)').setNumberFormat(money);
  sh.getRange('B7').setFormula('=IF(B4=0,"-",INDEX(A11:A30,MATCH(MAX(B11:B30),B11:B30,0)))');
  sh.getRange('B8').setFormula('=' + fixedSum).setNumberFormat(money);
  sh.getRange('B9').setFormula('=SUMIFS(' + A + ',' + K + ',"Savings",' + C + ',"<>"&Settings!$M$2,' + C + ',"<>"&Settings!$M$3,' + dateM + ')').setNumberFormat(money);
  sh.getRange('B3:B9').setHorizontalAlignment('right').setBackground('#f1f5f9');

  // Household budget (from the Plan tab)
  sh.getRange('G2').setValue('Household budget').setFontWeight('bold').setFontSize(12);
  sh.getRange('G3:G9').setValues([['Income'], ['Fixed costs (planned)'], ['Savings goal'], ['Free to spend'], ['Flexible spent'], ['Remaining'], ['Saved so far (income - spent)']]).setFontWeight('bold');
  sh.getRange('H3').setFormula(plan('B'));
  sh.getRange('H4').setFormula(plan('C'));
  sh.getRange('H5').setFormula(plan('D'));
  sh.getRange('H6').setFormula('=H3-H4-H5');
  sh.getRange('H7').setFormula('=B4-B8');
  sh.getRange('H8').setFormula('=H6-H7');
  sh.getRange('H9').setFormula('=IF(H3=0,"-",H3-B4)');
  sh.getRange('H3:H9').setNumberFormat(money).setHorizontalAlignment('right').setBackground('#f1f5f9');
  sh.getRange('H8').setFontWeight('bold');

  // By category (rows 11-30)
  sh.getRange('A10:F10').setValues([['Category', 'Spent', 'Share', 'Type', 'Fixed?', 'Limit']]);
  const cat = [];
  for (let r = 11; r <= 30; r++) {
    const k = r - 9;
    cat.push([
      '=IF(Settings!D' + k + '="","",Settings!D' + k + ')',
      '=IF(A' + r + '="","",SUMIFS(' + A + ',' + C + ',A' + r + ',' + inMonth + '))',
      '=IF(OR(B' + r + '="",$B$4=0),"",B' + r + '/$B$4)',
      '=IF(A' + r + '="","",Settings!E' + k + ')',
      '=IF(A' + r + '="","",Settings!F' + k + ')',
      '=IF(A' + r + '="","",IF(N(Settings!G' + k + ')>0,Settings!G' + k + ',""))'
    ]);
  }
  sh.getRange(11, 1, cat.length, 6).setFormulas(cat);
  sh.getRange('F11:F30').setNumberFormat(money);
  sh.getRange('B11:B30').setNumberFormat(money);
  sh.getRange('C11:C30').setNumberFormat('0%');

  // By person (rows 11-18)
  sh.getRange('G10:H10').setValues([['Person', 'Spent']]);
  const ppl = [];
  for (let r = 11; r <= 18; r++) {
    ppl.push(['=IF(Settings!H' + (r - 9) + '="","",Settings!H' + (r - 9) + ')',
              '=IF(G' + r + '="","",SUMIFS(' + A + ',' + P + ',G' + r + ',' + inMonth + '))']);
  }
  sh.getRange(11, 7, ppl.length, 2).setFormulas(ppl);
  sh.getRange('H11:H18').setNumberFormat(money);

  // By payment group (rows 21-28): the first seven groups in Settings K, then "Other" for everything else
  sh.getRange('G20:H20').setValues([['Payment group', 'Spent']]);
  // Each mode's spending for the month is worked out on its own row in a helper table (A76:C115, one plain SUMIFS per mode).
  // A group is then the sum of its modes' rows. (The earlier single SUMPRODUCT(SUMIFS(... list of modes ...)) is only evaluated
  // as a list inside ARRAYFORMULA in Google Sheets, so it could show 0 for groups that do have spending.)
  const pay = [];
  for (let r = 21; r <= 27; r++) {
    pay.push(['=IFERROR(INDEX(UNIQUE(FILTER(Settings!$K$2:$K$40,Settings!$K$2:$K$40<>"")),' + (r - 20) + '),"")',
              '=IF(G' + r + '="","",SUMIFS($C$77:$C$115,$B$77:$B$115,G' + r + '))']);
  }
  sh.getRange(21, 7, pay.length, 2).setFormulas(pay);
  sh.getRange('A75').setValue('Payment modes this month (helper for the payment group table above)').setFontWeight('bold').setFontSize(10);
  sh.getRange('A76:C76').setValues([['Payment mode', 'Group', 'Spent']]).setFontWeight('bold').setBackground('#1e3a5f').setFontColor('#ffffff');
  const pmRows = [];
  for (let r = 77; r <= 115; r++) {
    const k = r - 75;
    pmRows.push(['=IF(Settings!J' + k + '="","",Settings!J' + k + ')', '=IF(A' + r + '="","",Settings!K' + k + ')',
                 '=IF(A' + r + '="","",SUMIFS(' + A + ',' + PM + ',A' + r + ',' + inMonth + '))']);
  }
  sh.getRange(77, 1, pmRows.length, 3).setFormulas(pmRows);
  sh.getRange('C77:C115').setNumberFormat(money);
  sh.getRange('A75:C115').setFontColor('#64748b');
  // The last row is everything the seven group rows did not pick up: modes with no group, and modes that are not in the list at all.
  // (A text label is written with setValue: setFormulas would try to read it as a formula and show #ERROR!.)
  sh.getRange('G28').setValue('Other (no group, or not in the list)');
  sh.getRange('H28').setFormula('=SUMIFS(' + A + ',' + inMonth + ')-SUM(H21:H27)');
  sh.getRange('H21:H28').setNumberFormat(money);
  const unlisted = 'IFERROR(TEXTJOIN(", ",TRUE,UNIQUE(FILTER(' + PM + ',(' + T + '>=$B$3)*(' + T + '<EDATE($B$3,1))*(' + K + '<>"Savings")*(' + PM + '<>"")*ISNA(MATCH(' + PM + ',Settings!$J$2:$J$40,0))))),"")';
  sh.getRange('G29').setFormula('=IF(OR(ROUND(H28,0)=0,' + unlisted + '=""),"","Not in your payment list: "&' + unlisted + '&". Use Expense Tracker > Fix older payment names.")');
  sh.getRange('G29:H30').merge().setWrap(true).setVerticalAlignment('top').setFontColor('#b91c1c').setFontSize(9);

  // Daily trend (rows 11-41)
  sh.getRange('J10:K10').setValues([['Day', 'Spent']]);
  const day = [];
  for (let r = 11; r <= 41; r++) {
    day.push(['=IF(ROW()-10<=DAY(EOMONTH($B$3,0)),ROW()-10,"")',
              '=IF(J' + r + '="","",SUMIFS(' + A + ',' + T + ',">="&($B$3+J' + r + '-1),' + T + ',"<"&($B$3+J' + r + ')' + notSav + '))']);
  }
  sh.getRange(11, 10, day.length, 2).setFormulas(day);
  sh.getRange('K11:K41').setNumberFormat(money);

  // Kakeibo split (rows 35-39, includes Savings)
  sh.getRange('A33').setValue('Kakeibo split').setFontWeight('bold').setFontSize(12);
  sh.getRange('A34:C34').setValues([['Type', 'Spent', 'Share']]);
  // Plain-text labels (format set to text first, so nothing can be read as a formula or a name).
  sh.getRange(35, 1, 5, 1).setNumberFormat('@').setValues(KAKEIBO_TYPES.map(t => [t]));
  const kk = KAKEIBO_TYPES.map(function (t, i) {
    const r = 35 + i;
    return ['=SUMIFS(' + A + ',' + K + ',A' + r + ',' + dateM + ')', '=IF(SUM($B$35:$B$39)=0,"",B' + r + '/SUM($B$35:$B$39))'];
  });
  sh.getRange(35, 2, 5, 2).setFormulas(kk);
  sh.getRange('B35:B39').setNumberFormat(money);
  sh.getRange('C35:C39').setNumberFormat('0%');

  // Weekly flexible spending vs allowance (rows 43-47)
  sh.getRange('A41').setValue('Weekly flexible spending (fixed costs excluded)').setFontWeight('bold').setFontSize(12);
  sh.getRange('A42:D42').setValues([['Week', 'Spent', 'Allowance', 'Left']]);
  const wk = [];
  for (let n = 1; n <= 5; n++) {
    const r = 42 + n, s = (n - 1) * 7 + 1;
    const E = 'MIN(' + (n * 7) + ',DAY(EOMONTH($B$3,0)))';
    const dc = T + ',">="&($B$3+' + (s - 1) + '),' + T + ',"<"&($B$3+' + E + ')';
    wk.push([
      '=IF(' + s + '>DAY(EOMONTH($B$3,0)),"","Week ' + n + ' (days ' + s + '-"&' + E + '&")")',
      '=IF(A' + r + '="","",SUMIFS(' + A + ',' + dc + notSav + ')-IFERROR(SUMPRODUCT(SUMIFS(' + A + ',' + dc + ',' + C + ',' + FIX + notSav + ')),0))',
      '=IF(A' + r + '="","",$H$6/DAY(EOMONTH($B$3,0))*(' + E + '-' + (s - 1) + '))',
      '=IF(A' + r + '="","",C' + r + '-B' + r + ')'
    ]);
  }
  sh.getRange(43, 1, 5, 4).setFormulas(wk);
  sh.getRange('B43:D47').setNumberFormat(money);

  // Earmarked funds from the Funds tab (rows 50-59: one row for each fund listed in Settings)
  sh.getRange('A50').setValue('Earmarked funds').setFontWeight('bold').setFontSize(12);
  sh.getRange('A51:H51').setValues([['Fund', 'Collected to date', 'Spent to date', 'Balance', 'Spent this month', 'Target', 'Target date', 'Needed / month']]);
  const fn = [];
  for (let i = 0; i < MAX_FUNDS; i++) {
    const r = 52 + i, sc = colLetter_(2 + i), pc = colLetter_(2 + MAX_FUNDS + i);
    const col = x => 'Funds!$' + x + '$4:$' + x + '$39';
    const cnt = 'IF(Settings!Q' + (i + 2) + '="Balance",D' + r + ',B' + r + ')';   // what the target counts: the balance, or everything collected
    fn.push([
      '=IF(Settings!L' + (i + 2) + '="","",Settings!L' + (i + 2) + ')',
      '=IF(A' + r + '="","",Funds!$' + sc + '$2+SUMIFS(' + col(sc) + ',Funds!$A$4:$A$39,"<="&$B$3))',
      '=IF(A' + r + '="","",SUMIFS(' + col(pc) + ',Funds!$A$4:$A$39,"<="&$B$3))',
      '=IF(A' + r + '="","",B' + r + '-C' + r + ')',
      '=IF(A' + r + '="","",SUMIFS(' + col(pc) + ',Funds!$A$4:$A$39,$B$3))',
      '=IF(A' + r + '="","",IF(N(Settings!N' + (i + 2) + ')>0,Settings!N' + (i + 2) + ',""))',
      '=IF(A' + r + '="","",IF(ISNUMBER(Settings!O' + (i + 2) + '),Settings!O' + (i + 2) + ',""))',
      '=IF(OR(F' + r + '="",G' + r + '=""),"",IF(' + cnt + '>=F' + r + ',0,IF((YEAR(G' + r + ')*12+MONTH(G' + r + '))>(YEAR(TODAY())*12+MONTH(TODAY())),' +
        'ROUNDUP((F' + r + '-' + cnt + ')/((YEAR(G' + r + ')*12+MONTH(G' + r + '))-(YEAR(TODAY())*12+MONTH(TODAY()))),0),F' + r + '-' + cnt + ')))'
    ]);
  }
  sh.getRange(52, 1, MAX_FUNDS, 8).setFormulas(fn);
  sh.getRange('B52:F59').setNumberFormat(money);
  sh.getRange('G52:G59').setNumberFormat('dd/mm/yyyy');
  sh.getRange('H52:H59').setNumberFormat(money);

  // Latest 10 expenses
  sh.getRange('A62').setValue('Latest 10 expenses').setFontWeight('bold').setFontSize(12);
  sh.getRange('A63:H63').setValues([['Category', 'Amount', 'Date', 'Time', 'Type', 'Remarks', 'Payment', 'Person']]);
  sh.getRange('A64').setFormula('=IFERROR(QUERY(Expenses!A2:K,"select D,E,A,C,K,G,F,I where A is not null order by A desc, C desc limit 10",0),"No expenses yet")');
  sh.getRange('B64:B73').setNumberFormat(money);
  sh.getRange('C64:C73').setNumberFormat('dd/mm/yyyy');
  sh.getRange('D64:D73').setNumberFormat('hh:mm');


  // Personal allowances (rows 118-127), from Settings S:U. What counts is the same as in the app: that person's own entries that are not
  // Savings, not in a fixed-cost category and not in the categories listed in Settings U. The grey grid under it (rows 131-139) works out,
  // for each person, this month's spending in those excluded categories (one plain SUMIFS in each cell), and the table subtracts it.
  sh.getRange('A118').setValue('Personal allowances (pocket money)').setFontWeight('bold').setFontSize(12);
  sh.getRange('A119:E119').setValues([['Person', 'Allowance', 'Spent', 'Left', 'Used']]).setFontWeight('bold').setBackground('#1e3a5f').setFontColor('#ffffff');
  sh.getRange('A130').setValue('Spending in categories that do not count (helper for the allowance table: one row for each person, one column for each category row above)').setFontSize(9).setFontColor('#64748b');
  const al = [], alh = [];
  const NRX = '[^A-Za-z0-9\u0600-\u06FF';
  for (let i = 0; i < 8; i++) {
    const r = 120 + i, hr = 131 + i, k = 2 + i;
    al.push(['=IF(AND(Settings!$S' + k + '<>"",N(Settings!$T' + k + ')>0),Settings!$S' + k + ',"")',
             '=IF(A' + r + '="","",Settings!$T' + k + ')',
             '=IF(A' + r + '="","",SUMIFS(' + A + ',' + P + ',A' + r + ',' + inMonth + ')-SUM(B' + hr + ':U' + hr + '))',
             '=IF(A' + r + '="","",B' + r + '-C' + r + ')',
             '=IF(A' + r + '="","",C' + r + '/B' + r + ')']);
    const list = 'REGEXREPLACE(LOWER(REGEXREPLACE(Settings!$U' + k + ',"' + NRX + ',]+","")),",+",",")';
    const row = [];
    for (let j = 1; j <= 20; j++) {
      const cat = 'INDEX($A$11:$A$30,' + j + ')';
      row.push('=IF(OR($A' + r + '="",' + cat + '=""),0,IF(OR(INDEX($E$11:$E$30,' + j + ')="Yes",ISNUMBER(SEARCH(","&LOWER(REGEXREPLACE(' + cat + ',"' + NRX + ']+",""))&",",","&' + list + '&","))),SUMIFS(' + A + ',' + P + ',$A' + r + ',' + C + ',' + cat + ',' + inMonth + '),0))');
    }
    alh.push(row);
  }
  sh.getRange(120, 1, 8, 5).setFormulas(al);
  sh.getRange(131, 2, 8, 20).setFormulas(alh);
  sh.getRange('B120:D127').setNumberFormat(money);
  sh.getRange('E120:E127').setNumberFormat('0%');
  sh.getRange('B131:U138').setNumberFormat(money).setFontColor('#64748b').setFontSize(9);

  // Styling
  ['A10:F10', 'G10:H10', 'G20:H20', 'J10:K10', 'A34:C34', 'A42:D42', 'A51:H51', 'A63:H63'].forEach(a =>
    sh.getRange(a).setFontWeight('bold').setBackground('#1e3a5f').setFontColor('#ffffff'));
  [[1, 230], [2, 110], [3, 100], [4, 100], [5, 90], [6, 160], [7, 190], [8, 110], [9, 24], [10, 50], [11, 110]]
    .forEach(w => sh.setColumnWidth(w[0], w[1]));
  sh.setHiddenGridlines(true);
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenNumberLessThan(0).setFontColor('#b91c1c')
      .setRanges([sh.getRange('H8'), sh.getRange('D43:D47'), sh.getRange('D52:D59'), sh.getRange('D120:D127')]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND(ISNUMBER($F11),$B11>$F11)').setFontColor('#b91c1c').setBold(true)
      .setRanges([sh.getRange('B11:B30')]).build()
  ]);

  // Charts (two columns, from column M)
  const mk = (type, range, title, row, col, legend) => sh.insertChart(
    sh.newChart().setChartType(type).addRange(sh.getRange(range)).setNumHeaders(1)
      .setPosition(row, col, 0, 0)
      .setOption('title', title).setOption('legend', { position: legend || 'none' })
      .setOption('width', 520).setOption('height', 290).build());
  mk(Charts.ChartType.BAR, 'A10:B30', 'Spending by category', 2, 13);
  mk(Charts.ChartType.PIE, 'A34:B39', 'Kakeibo split', 2, 20, 'right');
  mk(Charts.ChartType.COLUMN, 'A42:C47', 'Weekly spending vs allowance', 18, 13, 'bottom');
  mk(Charts.ChartType.COLUMN, 'J10:K41', 'Daily spending', 18, 20);
  mk(Charts.ChartType.COLUMN, 'G10:H18', 'Spending by person', 34, 13);
  mk(Charts.ChartType.COLUMN, 'G20:H28', 'Spending by payment group', 34, 20);
}
