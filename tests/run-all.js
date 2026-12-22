// Runs every test file and prints one line for each, then a total. Exit code 1 if anything failed.
//   npm test             short report (failures are shown in full)
//   npm run test:verbose every check
// The tests look for Code.gs and offline-app/ in the folder above this one (or in TRACKER_DIR).
const { spawnSync } = require('child_process'), path = require('path');
const verbose = process.argv.includes('--verbose');
const suites = [
  ['test_statement.js',        'Backend: fund statement, deposits, Funds ledger formulas'],
  ['test_rep.js',              'Backend: funds overview, year report, monthly scorecard'],
  ['test_targets.js',          'Backend: what a fund target counts (collected or balance)'],
  ['test_payments.js',         'Backend: payment mode groups, loading and merging, year report and Dashboard'],
  ['test_zakat.js',            'Backend: Zakat calculation, saved state, yearly records, fund target'],
  ['test_household.js',        'Backend: personal allowances and the household history'],
  ['test_loans.js',            'Backend: loans and lending (adding, repaying, who sees what, reminders)'],
  ['test_bills.js',            'Backend: bills and committees, upcoming list, past reflections, reminders'],
  ['test_insights.js',         'Backend: custom date range report, category drill-down, trends'],
  ['test_voice.js',            'Voice entry: the phrase parser (digits, English, Urdu, Roman Urdu)'],
  ['test_export.js',           'Export: CSV and print page engine, every report model, both languages'],
  ['test_health.js',           'Backend: version, health check, weekly backup, scheduled jobs'],
  ['test_dep.js',              'App: deposits, funds tab, reports tab, offline'],
  ['test_diag.js',             'App: connection check'],
  ['test_payments_app.js',     'App: grouped payment modes, notes, year report by group'],
  ['test_zakat_app.js',        'App: Zakat calculator screen, live result, saving, target, offline, Urdu'],
  ['test_household_voice_app.js', 'App: allowance banner and report, everyone\'s entries, the microphone'],
  ['test_export_app.js',       'App: print / PDF, CSV and share buttons, and the History range export'],
  ['test_loans_app.js',        'App: the Loans screen (add, repay, settle, edit, delete, others\' loans, offline, Urdu)'],
  ['test_sms.js',              'SMS paste parser: amounts, balances and fees skipped, direction, date, merchant, reference, payment mode'],
  ['test_sms_app.js',          'App: the SMS paste on the Add tab'],
  ['test_receipts.js',         'Receipt photos on the backend: validation, retry safety, replace, remove, owner only, Drive folder'],
  ['test_receipts_app.js',     'App: receipt photos (attach, queue behind the entry, offline, refusals, History view / add / remove)'],
  ['test_cache.js',            'Backend: the read cache for the heavy reports (repeat reads, changes, per-person, day rollover, token never stored)'],
  ['test_transfers.js',        'Transfers between funds, the evening reminder email'],
  ['test_transfers_app.js',    'App: the Move money screen, History labels'],
  ['test_bills_app.js',        'App: the Bills screen, upcoming list, past reflections, update notice, Zakat from loans'],
  ['test_insights_app.js',     'App: category drill-down, Trends and Custom range reports'],
  ['test_limits_bio_urdu.js',  'App: category limits, fingerprint lock, Urdu'],
  ['test_shell_app.js',        'App: Teal shell, bottom bar, More menu, fingerprint-first lock'],
  ['test_add_app.js',          'App: Add screen (amount first, More details fold) and sign-in screens'],
  ['test_reports_app.js',      'App: Reports chips and donut, Funds chips and cards, History compact rows'],
  ['test_history_search_app.js','App: History search (words, >amount, <amount) and longer list'],
  ['test_income.js',           'Backend: income (private, no duplicates, month totals, delete own)'],
  ['test_income_app.js',       'App: income and savings on the Reports month tab, offline queue'],
  ['test_limits_edit.js',      'Backend: category limits set from the app (checked first, written together)'],
  ['test_limits_up_app.js',    'App: edit limits, Coming up strip and list with loans, update check on resume'],
  ['test_review_app.js',       'App: month-end Kakeibo review prompt, income line in Reflect, left over with fixed bills'],
  ['test_goals_app.js',        'App: Savings goals card on the Add screen'],
  ['test_insights_vs_app.js',  'App: Compared with last month lines on the month report'],
  ['test_loans_balance_app.js', 'App: Balance per person (settle-up) on the Loans screen'],
];
let passed = 0, total = 0, bad = 0;
console.log('Expense tracker tests\n');
for (const [file, label] of suites) {
  const r = spawnSync(process.execPath, [path.join(__dirname, file)], { encoding: 'utf8', env: process.env, timeout: 180000 });
  const out = (r.stdout || '') + (r.stderr || '');
  const m = out.match(/(\d+)\/(\d+) checks passed/);
  const fails = out.split('\n').filter(l => /^FAIL|^BAD/.test(l));
  const p = m ? +m[1] : 0, t = m ? +m[2] : 0;
  const good = m && p === t && !fails.length && r.status === 0;
  passed += p; total += t; if (!good) bad++;
  console.log((good ? 'PASS  ' : 'FAIL  ') + String(m ? p + '/' + t : 'no result').padEnd(8) + label);
  if (!good) { (fails.length ? fails : out.split('\n').slice(-12)).forEach(l => console.log('        ' + l.slice(0, 220))); }
  else if (verbose) console.log(out.split('\n').filter(l => /^PASS/.test(l)).map(l => '        ' + l.slice(0, 200)).join('\n'));
}
console.log('\n' + passed + ' of ' + total + ' checks passed' + (bad ? ', ' + bad + ' suite(s) with problems' : ''));
process.exit(bad ? 1 : 0);
