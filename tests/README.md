# Tests for the expense tracker

These are automated checks for `Code.gs` and the app in `offline-app/`. They run on your computer against **pretend phones and a pretend Google sheet**, so they never touch your real sheet or your family's data.

They do not replace trying the app on a real phone (see the checklist in the main README), but they catch most mistakes before you upload anything.

## Running them

You need [Node.js](https://nodejs.org) (version 18 or newer).

1. Put this `tests` folder **next to** `Code.gs` and the `offline-app` folder.
2. Open a terminal in the `tests` folder and run, once: `npm install`
3. Run the checks: `npm test` (or `npm run test:verbose` to see every check)

If your files are somewhere else, set `TRACKER_DIR` to the folder that holds `Code.gs` and `offline-app`, for example `TRACKER_DIR=/path/to/project npm test`.

You should see one line for each suite and a total. Any failure is printed in full, and the command ends with an error.

## What each suite covers

| File | What it checks |
|---|---|
| `test_statement.js` | The fund statement: deposits (monthly collection and the Deposit button) kept apart from spending, entries from before the ledger, the Funds tab formulas |
| `test_targets.js` | What a fund's target counts (Settings column Q): paying out must not lower a Collected fund's progress but does lower a Balance fund's; the reminder emails and the Dashboard formula follow the same rule |
| `test_payments.js` | Payment modes in groups: reading the groups and notes, loading the grouped list without losing older names, merging an older mode, the year report by group, the Dashboard's group table |
| `test_rep.js` | The funds overview, the year report and the monthly scorecard, checked against figures worked out separately from the same data |
| `test_health.js` | The version in the ping, the health check, the weekly backup (including keeping the newest 8 and a failing backup), the scheduled jobs and the menu |
| `test_dep.js` | The app: Deposit to this fund, the Funds tab and overview, the Reports tab and year report, offline use and Urdu |
| `test_payments_app.js` | The grouped payment mode box and its usage note, remembering the last mode, editing an entry whose mode is no longer listed, an older script with a plain list, the year report by group |
| `test_zakat.js` | The Zakat calculation (nisab, 2.5%, debts, funds, payments, rounding), saving and refusing bad input, the yearly records, and setting the Zakat fund's target |
| `test_zakat_app.js` | The Zakat calculator screen: the form, the live result (cross-checked against the script's own calculation on ten scenarios), items, saving, records, the target, offline use, the links and Urdu |
| `test_household.js` | Personal allowances (what counts, month by month, who sees what when household visibility is off) and the household history (paging, filtering, switching off), and the email lines |
| `test_voice.js` | The voice phrase parser: amounts in digits, English, Urdu and Roman Urdu words, category, payment mode, date and remarks, and the edge cases that must not break |
| `test_household_voice_app.js` | The allowance banner, preview and report, Mine / Everyone in History (paging, filter, offline, switched off, older script) and the microphone button with a pretend speech recogniser |
| `test_export.js` | The export engine: CSV (byte order mark, quoting, plain numbers, protection against spreadsheet formulas), the print page (everything escaped), file names, and every report's model in English and Urdu |
| `test_export_app.js` | The Print / Save as PDF, Download CSV and Share buttons on each report (with pretend print, download and share), and the History "Export entries" range with its error cases |
| `test_loans.js` | The loans backend: adding and checking, repayments (never more than outstanding), who sees what (private loans answer "not found"), totals, sorting, deleting, and the owner-only reminders step by step |
| `test_bills.js` | The bills and committees backend: adding (with a client id so a retry never adds twice), months paid once each, late / soon / upcoming, committee progress and payout, who sees what, reminders (owner only, once for each step), the coming-up list, past reflections, Zakat's loan totals. |
| `test_sms.js` | The SMS parser on its own: amounts (balances, limits and fees skipped), money in vs out, OTP messages, dates, merchants, references, payment mode, category, odd input. |
| `test_sms_app.js` | Paste a bank SMS on the Add tab: fills the fields, saves nothing by itself, repeat warning, offline, clipboard. |
| `test_receipts.js` | Receipt photos on the backend: validation, retry safety, replace, remove, owner only, the Drive folder, deleted with the entry. |
| `test_receipts_app.js` | Receipt photos in the app: attach, queued behind the entry, offline, refusals, History view, add and remove. |
| `test_cache.js` | The read cache for the heavy reports: a repeat read is served from the cache, every change through the app recomputes it, per person, a new day, errors and oversize reports are not kept, the sign-in token is never stored, and a missing cache still works. |
| `test_transfers.js` | Moving money between funds on the backend (two rows that add up to zero, retry safety, not enough money, undo, single rows protected, balances, audit) and the evening reminder email (off by default, who gets it, once a day, the 9pm job). |
| `test_transfers_app.js` | The Move money screen: validation, the same id on a retry, refusals, undo, offline, balances in the pickers, labels in History. |
| `test_bills_app.js` | The Bills screen: validation, add a bill and a committee, every badge, Paid and Remove, change and delete, other people's bills, offline, the coming-up list, Past reflections, the update notice, Zakat from loans, Urdu. |
| `test_loans_app.js` | The Loans screen: validation, add, repay, settle, take a repayment back, edit, delete, other people's loans, overdue badges, errors, offline, export, Urdu |
| `test_insights.js` | The backend for the custom range, the entries behind a category and trends, including the household switch |
| `test_insights_app.js` | Tapping a category, the Trends table and its choices, the Custom range report and its presets, errors, offline, export, Urdu |
| `test_diag.js` | The Check connection screen: each step and each failure it explains, the copyable report, Urdu |
| `test_limits_bio_urdu.js` | Category limits, the fingerprint lock and the Urdu interface, including that every text has a translation |
| `test_shell_app.js` | Teal shell: bottom bar, More menu (opens Funds screens, Reflect, language, lock), fingerprint-first lock screen, new texts, cache name |
| `test_add_app.js` | Add screen layout (amount, category, remarks, More details fold with its summary line, sticky Save), six code boxes and sign-in icons |
| `test_reports_app.js` | Reports period chips and Kakeibo donut, Funds chips and fund cards, History compact rows (tap to open Edit, Delete, Receipt) |
| `test_history_search_app.js` | History search box: words, >amount and <amount, fetching up to 300 entries once, clear message when nothing matches |
| `test_income.js` | Income on the script side: its own tab made on first use, no duplicates on retry, private per person, month totals, delete only your own |
| `test_income_app.js` | Income box on the Reports month tab: add, offline queue, list, delete, savings rate |
| `test_limits_edit.js` | Setting category limits from the app: written to Settings column G, all-or-nothing, odd names refused, audit |
| `test_limits_up_app.js` | Edit limits form, the Coming up strip on Add and the full list with loans, and the update check when the app is resumed |
| `test_review_app.js` | Month-end review prompt on Add, the income line under Reflect, and left-over counting fixed bills |
| `test_goals_app.js` | The Savings goals card on Add (funds with a target, hidden when none, tap opens Funds) |
| `test_insights_vs_app.js` | The "Compared with last month" lines (month in progress vs finished month) |
| `test_loans_balance_app.js` | The "Balance per person" lines on the Loans screen |

## When to run them

Run them after changing `Code.gs` or any file in `offline-app/`, before you deploy or upload. If a check fails after a change, the change probably broke something, and the message says what.

When you add a feature, add checks for it to the matching file (or a new file, which you add to the list at the top of `run-all.js`).
