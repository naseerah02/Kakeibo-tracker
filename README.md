# Kakeibo Family Expense Tracker (Android, v2.35)

A private family expense tracker built on a Google Sheet and an installable Android app. Log an expense in a few taps, even with no internet. Each phone signs in with an emailed code and a PIN, and everything lands in one shared sheet with a dashboard based on the Japanese **Kakeibo** budgeting method.

- **You own the data.** Everything is stored in your own Google Sheet.
- **No subscription, no server to rent.** Google Apps Script runs the backend and GitHub Pages hosts the app (both free).
- **Private.** Each phone signs in once with a 6-digit email code and opens behind its own PIN. There is no shared secret in any link.
- **Works offline.** Entries are saved on the phone first and sent when the connection returns.

---

## Contents

1. [Features](#features)
2. [How it works](#how-it-works)
3. [What you need](#what-you-need)
4. [Project files](#project-files)
5. [Installation, step by step](#installation-step-by-step)
6. [Upgrading from version 1](#upgrading-from-version-1)
7. [Daily use](#daily-use)
8. [Sign-in, PIN and privacy](#sign-in-pin-and-privacy)
9. [Kakeibo in this project](#kakeibo-in-this-project)
10. [The Plan, the budget banner and the dashboard](#the-plan-the-budget-banner-and-the-dashboard)
11. [Funds: Zakat, Qurbani and your own](#funds-zakat-qurbani-and-your-own)
12. [Recurring expenses](#recurring-expenses)
13. [Reflection and the summary emails](#reflection-and-the-summary-emails)
14. [Urdu language](#urdu-language)
15. [Backups](#backups)
16. [Reports: trends, a custom range, and the entries behind a category](#reports-trends-a-custom-range-and-the-entries-behind-a-category)
17. [Loans and lending](#loans-and-lending)
18. [Bills and committees](#bills-and-committees)
19. [Paste a bank SMS](#paste-a-bank-sms)
20. [Receipt photos](#receipt-photos)
21. [Moving money between funds](#moving-money-between-funds)
22. [Evening reminder](#evening-reminder)
23. [Personal allowances on the Dashboard](#personal-allowances-on-the-dashboard)
24. [Faster big reports (read cache)](#faster-big-reports-read-cache)
25. [Export and print](#export-and-print)
26. [Personal allowances](#personal-allowances)
27. [Voice entry](#voice-entry)
28. [Zakat calculator](#zakat-calculator)
29. [Payment mode groups](#payment-mode-groups)
30. [Check connection](#check-connection)
31. [Offline behaviour](#offline-behaviour)
32. [Customising](#customising)
33. [Updating](#updating)
34. [Troubleshooting](#troubleshooting)
35. [Limits and known limitations](#limits-and-known-limitations)
36. [API reference](#api-reference)
37. [Testing checklist](#testing-checklist)
38. [Automated tests](#automated-tests)

---

## Features

| Area | What you get |
|---|---|
| **Entry** | Amount, category, Kakeibo type, payment mode, date, time, remarks. The app remembers your last category and payment mode, and you can save **favourites** (for example "Tea, 50") as one-tap chips. |
| **History** | See your latest entries and **edit or delete** them from the app. |
| **Budget warnings** | The budget banner turns amber when you have used 80% of the week's or month's allowance (you choose the level) and red when you are over. Under the amount, a preview shows what the purchase would do before you save it. |
| **Category limits** | An optional monthly limit for any category (for example Food & Dining). You get a note when one is nearly used up, a preview before you save, and the Reports tab, the Dashboard and the emails show it. |
| **Urdu** | The whole app can be switched to Urdu (اردو), right to left, with one tap. |
| **Fund statement** | A **Funds** tab with a statement for each fund: balance, collected so far, spent, progress to the target, a month-by-month table, and two separate lists: **deposits** and **spending / dispersals**, each with its own count and total. Buttons to **deposit to** or **pay from** the fund. |
| **Reports** | The **Reports** tab (called Month before version 2.8): a month summary, and a **year report with a monthly scorecard** (income, spent, left and savings goal for every month in one table). |
| **Funds overview** | The Funds tab opens on **All funds**: every fund's balance, progress to its target and what to set aside, on one screen. |
| **Backup** | Every Sunday the script saves a full copy of the whole sheet to a Drive folder and keeps the newest 8. A failed backup is logged and emailed. |
| **Connection check** | A **Check connection** link on every screen tests each step between the phone and your script, says exactly what to fix, and makes a report you can paste into a message. |
| **Payment mode groups** | Payment modes sit in groups (Cash & Over-the-Counter, Cards, Bank Transfers & Rails, Mobile Wallets & EMIs, Billing & E-Commerce, International & Remittances). The app's box shows the groups, with what each mode is used for under it. The sheet, the Dashboard and the year report use the groups too. |
| **Zakat calculator** | In the Funds tab: works out Zakat from your gold, silver, cash, business, investments, debts and chosen funds against the nisab, takes off what you have already paid, keeps a record each year, and can set the Zakat fund's target to what is still to pay. A calculator, not a fatwa. |
| **Household history** | History has **Mine** and **Everyone**: everyone's latest entries, read-only, grouped by day, with a filter for each person. Can be switched off in the sheet. |
| **Personal allowances** | A monthly allowance (pocket money) for each person you choose, with a banner, a preview and a report. |
| **Voice entry** | A microphone button on the form: say "450 groceries easypaisa" and it fills the amount, category and payment mode for you to check and save. English and Urdu. |
| **Loans and lending** | A Loans screen for money you lent or borrowed: repayments, due dates, who owes what, and email reminders to the person who added the loan. Kept apart from your spending. |
| **Bills and committees** | A screen for monthly bills and committee (savings circle) instalments: tap **Paid** each month, see what is late or due soon, and get an email before the due day. It also shows everything coming up in the next 30 days, recurring expenses included. |
| **Past reflections** | On the Reflect tab, a list of your earlier weekly and monthly reflections with the answers you wrote. |
| **Update notice** | When a newer version of the app has been installed, a notice offers **Reload**. It never reloads by itself, so an entry is never interrupted. |
| **Trends, custom range, category entries** | Reports gets **Trends** (month by month, by category or person), **Custom range** (a report for any two dates), and every category bar opens the entries behind it. |
| **Export and print** | Every report can be printed or saved as a PDF, downloaded as a CSV, or shared (on Android). History can export your entries, or everyone's, for any dates. |
| **Automated tests** | A `tests` folder with 1356 checks you can run on your computer before you change or upload anything. |
| **Shortcuts** | Long-press the app icon for Add expense, Pay Zakat, History and Month summary (opens the Reports tab). |
| **Offline** | Entries are queued on the phone and sent later, also in the background when Android allows. |
| **Sign-in and lock** | Email code (OTP) once per phone, then a **PIN or your fingerprint** each time the app opens. Phones can be revoked. |
| **Kakeibo** | Needs, Wants, Culture, Extra and Savings. A monthly household **Plan** gives a weekly allowance and a budget banner. |
| **Funds** | Earmarked funds with a running balance: Zakat and Qurbani to start with, and **up to 8** of your own (Hajj, Emergency, Wedding...). Each can have a **target amount and date**, with reminders in the app and by email when it is behind. A "Pay from a fund" button for each fund sits on the Add tab. |
| **Recurring** | Rent, subscriptions and instalments are added automatically each month. |
| **Reflect** | A weekly or monthly reflection screen with your numbers and three Kakeibo questions, saved to the sheet. |
| **Emails** | A weekly summary (Sunday evening) and a monthly summary (the 1st). |
| **Dashboard** | Totals, charts by category, person, payment group, day and week, Kakeibo split, funds, latest expenses. |

## How it works

```
 Android phone (installed web app)             Google
 ┌─────────────────────────────┐        ┌───────────────────────────────┐
 │ index.html, app.js, core.js │  POST  │ Apps Script web app (Code.gs) │
 │ PIN lock, queue on the phone├───────>│ checks the phone's token,     │
 │ (IndexedDB)                 │<───────┤ validates, writes to the sheet│
 │ sw.js: offline + background │        │                               │
 │ sync                        │        │ Google Sheet                  │
 └─────────────────────────────┘        │ Expenses / Settings / Plan /  │
   hosted on GitHub Pages               │ Funds / Recurring / Reflections│
   (code only, no data)                 │ Devices / Audit / Dashboard   │
                                        └───────────────────────────────┘
```

1. You save an expense. It is stored on the phone immediately.
2. The app sends it to your Apps Script web address, with the phone's private token. If there is no connection, it waits in the queue.
3. The script checks the token, finds out which person the phone belongs to, and writes one row to `Expenses`.
4. The script replies with your updated budget, which the app shows.

## What you need

| Item | Notes |
|---|---|
| A **personal Google account** (Gmail) | Owns the sheet and sends the code and summary emails. Some work or school accounts block the "Anyone" access this project needs. |
| A **GitHub account** (free) | Hosts the app files with GitHub Pages. Free Pages needs a public repository. |
| An **Android phone with Chrome** | For every family member. |
| An **email address for each person** | The sign-in code is sent there. |
| A computer | For the one-time setup. |

## Project files

```
Code.gs                    Google Apps Script backend (paste into your Sheet)
offline-app/
  index.html               The Android app page
  app.js                   App logic: sign-in, PIN and fingerprint, Add / History / Reports / Funds / Reflect, connection check
  i18n.js                  All the app's text in English and Urdu, and the language switch
  voice.js                 Voice entry: turns what was said into amount, category, payment mode, date and remarks
  export.js                Export: builds the CSV files and the print pages from each report
  core.js                  Phone storage and syncing, shared with the service worker
  sw.js                    Service worker: offline support + background sync
  manifest.webmanifest     Makes the app installable (with home-screen shortcuts)
  icon-192.png, icon-512.png
README.md                  This file
tests/                     Automated checks (run on your computer, never uploaded to GitHub)
```

`offline-app.zip` contains the ten files inside `offline-app/`. `tests.zip` contains the `tests` folder (see [Automated tests](#automated-tests)).

### What the sheet contains

| Tab | Purpose |
|---|---|
| `Expenses` | One row per expense: Date, Month, Time, Category, Amount, Payment Mode, Remarks, Device Name, Person, ID, Kakeibo Type, Fund Action |
| `Settings` | Summary email (B2), currency (B3), budget warning level (B4), categories with Kakeibo type, fixed flag and monthly limit (D to G), people with emails, payment modes with their group (J and K), fund links and fund targets |
| `Plan` | One row per month: income, planned fixed costs, savings goal, and a monthly set-aside column for each fund (H to O) |
| `Funds` | Monthly ledger with a collected, spent, balance and deposits column for each fund (rebuilt automatically from the funds listed in Settings) |
| `Recurring` | Expenses added automatically every month |
| `Reflections` | The reflections written in the app, with the numbers of that period |
| `Devices` | Phones that have signed in. Set Status to `Revoked` to block one |
| `Audit` | Log of device sign-ins, edits and deletes (loans too) |
| `Loans` | One row for each loan: who, how much, dates, notes, who can see it, who added it. Made the first time a loan is added |
| `LoanPayments` | One row for each repayment on a loan. Made with `Loans` |
| `Bills` | One row for each bill or committee: name, amount, due day, reminder days, start month, number of months and payout month (committees), who can see it, who added it. Made the first time one is added |
| `BillPayments` | One row for each month marked paid. Made with `Bills` |
| `Dashboard` | Formulas and charts, rebuilt by `buildDashboard()` |

---

## Installation, step by step

Allow about 40 minutes the first time.

### Part 1. Create the sheet and the backend

1. Go to **sheets.new** while signed in to your personal Google account. Name it, for example "Family Expenses".
2. Check the time zone: **File > Settings > Time zone**. Choose your local one. All dates use it.
3. Open **Extensions > Apps Script**.
4. Delete the default code, paste in the full contents of `Code.gs`, and save (Ctrl+S).
5. In Apps Script open **Project Settings** (gear icon) and set the **time zone** to your local one too. It controls when the scheduled emails and recurring expenses run.
6. In the function dropdown choose **setup** and click **Run**.
7. Google asks for permission. Click **Review permissions**, choose your account, then **Advanced > Go to (project name) (unsafe) > Allow**. This warning is normal for your own scripts. The permissions are: use this spreadsheet, send email as you (for sign-in codes and summaries), and run on a schedule.
8. When it finishes, the sheet has the tabs `Expenses`, `Settings`, `Plan`, `Funds`, `Recurring`, `Reflections`, `Devices`, `Audit` and `Dashboard`.

### Part 2. Fill in your details

1. **Settings tab**
   - Column **H**: replace `Person 1`, `Person 2`, `Person 3` with real names.
   - Column **I**: enter each person's **email address**. A person without an email cannot sign in.
   - **B2**: the email address(es) that receive the weekly and monthly summaries (several can be separated by commas).
   - **B3**: the currency label (default `PKR`).
   - **B4**: the budget warning level, as a percentage of the allowance used (default `80`, allowed 50 to 99). It also decides when a category limit starts to warn.
   - **G** (column next to the categories): an optional **monthly limit** for a category. Leave it empty for no limit. See [Category limits](#category-limits).
   - **L to Q** (rows 2 to 9): the list of funds, with an optional **target amount** (N), **target date** (O) and what the target counts (Q, see [Fund targets and reminders](#fund-targets-and-reminders)) for each. Zakat and Qurbani are there to start with. To add more, use the **Expense Tracker** menu. See [Adding your own funds](#adding-your-own-funds) and [Fund targets and reminders](#fund-targets-and-reminders).
   - Columns D to F: review the categories, their Kakeibo type and the fixed-cost flag.
2. **Plan tab** (yellow cells): this month's **Income**, **Fixed costs (planned)**, **Savings goal**, and the **Zakat** and **Qurbani** set-asides. Plain numbers only.
3. **Funds tab** (optional): opening balances in **B2** and **C2**.
4. Run **testInsert** in Apps Script and check that a test row appears in `Expenses`. Delete that row afterwards.
5. Run **sendTestEmail** and check that the email arrives. If it does not, see [Troubleshooting](#troubleshooting).

### Part 3. Publish the backend as a web app

1. **Deploy > New deployment**, click the gear icon, choose **Web app**.
2. Set **Execute as: Me** and **Who has access: Anyone**, then click **Deploy**.
3. Copy the **Web app URL** (it ends in `/exec`).
4. Check it: open `YOUR_WEB_APP_URL?ping=1` in a browser. You should see `{"ok":true,"message":"Expense tracker is running","version":"2.21"}`.

> "Anyone" only means anyone can reach the address. Every other request needs a phone token that exists only after an email code, and nothing returns your expenses to someone without one.

### Part 4. Host the app on GitHub Pages

1. On **github.com** click **+ > New repository**. Name it (for example `kakeibo-tracker`), choose **Public**, and create it.
2. Unzip `offline-app.zip`. In the empty repository click **uploading an existing file** and drag in the **ten files** themselves (not the zip and not a folder): `index.html`, `app.js`, `i18n.js`, `voice.js`, `export.js`, `core.js`, `sw.js`, `manifest.webmanifest`, `icon-192.png`, `icon-512.png`. Click **Commit changes**. `index.html` must be at the top level.
3. Open **Settings > Pages**. Under "Build and deployment" choose **Deploy from a branch**, branch **main**, folder **/(root)**, and click **Save**.
4. After a minute or two the page shows your address, such as `https://yourname.github.io/kakeibo-tracker/`. Open it: you should see the "First-time setup" screen.

The repository holds only code. It has no keys and no data.

### Part 5. Connect the app and schedule the emails

1. In `Code.gs`, set `PWA_URL` near the top:
   ```js
   const PWA_URL = 'https://yourname.github.io/kakeibo-tracker/';
   ```
2. Save, then update the live script **without changing the address**: **Deploy > Manage deployments > pencil icon > Version: New version > Deploy**. Do not choose "New deployment".
3. Run **showLinks**. The Execution log prints one link per person. It also warns about anyone without an email. The links look like:
   ```
   https://yourname.github.io/kakeibo-tracker/?api=...&person=Ali
   ```
   They contain no secret, only the script address and the person's name.
4. Run **installTriggers** once. It schedules the recurring expenses (daily, about 6am), the fund reminders (daily, about 7am), the weekly summary (Sunday, about 8pm) and the monthly summary (the 1st, about 8am).
5. Send each person their link.

### Part 6. Sign in on each Android phone

1. Open the link in **Chrome**. The app asks you to sign in.
2. Tap **Email me a code**. Open the email, then type the 6-digit code into the app.
3. Choose a **PIN** of 4 to 6 digits.
4. The app opens. Save a small test expense and check it appears in the sheet.
5. Install it: tap **Install app** at the bottom, or Chrome menu (⋮) > **Install app** / **Add to Home screen**. From now on, open the app from its icon.

---

## Upgrading from version 1

1. Paste the new `Code.gs`, save, and run **setup** (it is safe to re-run). It adds the new tabs and an Email column for people, and replaces the old secret key row with the summary-email row.
2. Enter each person's email in `Settings` column I, and the summary email in B2.
3. **Deploy > Manage deployments > pencil > New version > Deploy**, then run **installTriggers**.
4. Upload the ten new app files to GitHub, replacing the old ones.
5. On each phone open the app: it asks for an email code and a PIN. Entries that were waiting are kept and sent after signing in.
6. The old secret key no longer exists, so old links with `key=...` are harmless: the app ignores it.

---

### From version 2 to 2.1

1. Paste the new `Code.gs`, save, and run **setup** (safe to re-run). It adds the warning level to `Settings!B4`.
2. **Deploy > Manage deployments > pencil > New version > Deploy.**
3. Upload the changed app files to GitHub, replacing the old ones: `index.html`, `app.js`, `core.js`, `sw.js` and `manifest.webmanifest`.
4. Open the app online on each phone. The warnings and the Reports tab appear after the app updates. The new shortcuts follow when Android refreshes the installed app, or after you reinstall it.

### From version 2.1 to 2.2

1. Paste the new `Code.gs`, save, and run **setup** (safe to re-run). It adds the target columns (N, O, P) to `Settings`.
2. Run **installTriggers** again so the new daily fund reminder is scheduled. It replaces the old triggers and does not duplicate them.
3. **Deploy > Manage deployments > pencil > New version > Deploy.**
4. Upload `index.html`, `app.js` and `sw.js` to GitHub, replacing the old ones.
5. Enter a target amount and date for Zakat and/or Qurbani in `Settings` columns N, O and Q.

### From version 2.2 to 2.3

1. Paste the new `Code.gs`, save, and run **setup**. This **rebuilds the `Funds` tab** with room for 8 funds (it keeps the opening balances you typed for Zakat and Qurbani) and adds the Plan columns for the other funds. Your Plan figures, expenses and settings are not touched. The Dashboard is rebuilt too, and its latest-expenses list moves a few rows down.
2. **Deploy > Manage deployments > pencil > New version > Deploy.**
3. Reload the sheet. The **Expense Tracker** menu appears.
4. Upload `index.html`, `app.js` and `sw.js` to GitHub, replacing the old ones.
5. Open the app online on each phone.

### From version 2.3 to 2.4

1. Paste the new `Code.gs`, save, and run **setup** (safe to re-run). It adds the **Monthly limit** column (`Settings` column G) and the Limit column on the Dashboard.
2. **Deploy > Manage deployments > pencil > New version > Deploy.**
3. Upload all the app files to GitHub, replacing the old ones. There is a **new file, `i18n.js`**: the app will not start without it.
4. Open the app online on each phone. To use the fingerprint, unlock the app and tap **Turn on fingerprint** at the bottom. For Urdu, tap **اردو** at the bottom.

### From version 2.4 to 2.5

1. Paste the new `Code.gs`, save, and **deploy a new version** (Deploy > Manage deployments > pencil > New version > Deploy). No `setup()` is needed: there are no sheet changes.
2. Upload the changed app files to GitHub, replacing the old ones: `index.html`, `app.js`, `i18n.js` and `sw.js`.
3. Open the app online on each phone. The Funds tab appears.

### From version 2.5 to 2.6

1. Paste the new `Code.gs`, save, and run **setup** (safe to re-run). It **rebuilds the `Funds` tab** with the new deposits columns and keeps the opening balances you typed. Your Plan, expenses and settings are not touched.
2. **Deploy > Manage deployments > pencil > New version > Deploy.**
3. Upload `index.html`, `app.js`, `i18n.js` and `sw.js` to GitHub, replacing the old ones.
4. Open the app online on each phone.

**Check your fund balances afterwards.** Entries from the Recurring tab in a fund's category used to be counted as spending, and are now deposits, so balances that included them will go **up** by those amounts. That is the correction, not a fault. The Dashboard headings changed from "Set aside to date / Paid out to date / Paid this month" to "Collected to date / Spent to date / Spent this month".

### From version 2.6 to 2.7

1. Paste the new `Code.gs`, save, and run **setup** (safe to re-run). It adds the **Fund Action** column (`Expenses` column L) and rebuilds the `Funds` tab so manual deposits are counted. Your opening balances, Plan, expenses and settings are kept.
2. **Deploy > Manage deployments > pencil > New version > Deploy.**
3. Upload `index.html`, `app.js`, `i18n.js` and `sw.js` to GitHub, replacing the old ones.
4. Open the app online on each phone. The Funds tab now has a green **Deposit to this fund** button.

### From version 2.7 to 2.8

1. Paste the new `Code.gs`, save, and **deploy a new version** (Deploy > Manage deployments > pencil > New version > Deploy). No `setup()` is needed: there are no sheet changes.
2. Upload `index.html`, `app.js`, `i18n.js` and `sw.js` to GitHub, replacing the old ones.
3. Open the app online on each phone. The Month tab is now called **Reports**, and the Funds tab opens on **All funds**.

### From version 2.8 to 2.9

The order matters, because this version asks Google for one new permission (Drive, for backups).

1. Paste the new `Code.gs` and save.
2. **Before deploying**, in the Apps Script editor choose the function **`installTriggers`** and press **Run**. Google asks for permission: **Review permissions > Advanced > Go to (project) (unsafe) > Allow**. This also installs the weekly backup.
3. **Deploy > Manage deployments > pencil > New version > Deploy.**
4. Upload `index.html`, `app.js`, `i18n.js` and `sw.js` to GitHub, replacing the old ones.
5. Open the app online on each phone and tap **Check connection** at the bottom. Everything should have a tick. The **Backup** line will say none has run yet: in the sheet use **Expense Tracker > Back up now**.

If you deploy before step 2, the app may show "Could not reach your Google script" until you run `installTriggers` once and approve the permission.

### From version 2.9 to 2.10

1. Paste the new `Code.gs`, save, and run **setup** (safe to re-run). It adds the **Target counts** column (`Settings` column Q) with a Collected / Balance drop-down. Nothing else is changed.
2. **Deploy > Manage deployments > pencil > New version > Deploy.**
3. Upload `index.html`, `app.js`, `i18n.js` and `sw.js` to GitHub, replacing the old ones.
4. Open the app online on each phone and tap **Check connection**: the script version should show 2.10.

**What changes for you.** A fund with nothing in column Q now counts **Collected**, so a fund you have paid money out of will show higher progress than before. To keep the old behaviour for a fund (for example an emergency fund), choose **Balance** in its column Q cell.

### From version 2.10 to 2.11

1. Paste the new `Code.gs`, save, and run **setup** (safe to re-run). It adds the **Payment group** heading in `Settings` column K and leaves your payment mode list alone.
2. **Deploy > Manage deployments > pencil > New version > Deploy.**
3. Upload `index.html`, `app.js`, `i18n.js` and `sw.js` to GitHub, replacing the old ones.
4. In the sheet, **reload it**, then use **Expense Tracker > Load the grouped payment modes** once. Older names still in use are kept under **Older names**. See [Payment mode groups](#payment-mode-groups).
5. Open the app online on each phone. The payment mode box shows the groups. **Check connection** should show script version 2.11.

### From version 2.11 to 2.12

1. Paste the new `Code.gs`, save, and **deploy a new version** (Deploy > Manage deployments > pencil > New version > Deploy). No `setup()` is needed: the `Zakat` tab is made the first time the calculator is used.
2. Upload `index.html`, `app.js`, `i18n.js` and `sw.js` to GitHub, replacing the old ones.
3. Open the app online and tap **Check connection**: the script version should show 2.12. In the Funds tab, choose **Zakat calculator**.

### From version 2.12 to 2.13

1. Paste the new `Code.gs`, save, and **deploy a new version** (Deploy > Manage deployments > pencil > New version > Deploy).
2. **Reload the sheet**, then run **Expense Tracker > Rebuild the dashboard**. This is needed: the Dashboard is built from formulas stored in the sheet, so the fix for the `#ERROR!` label and the new note do not appear until you rebuild it.
3. Run **Expense Tracker > Fix older payment names** (after a backup) if the Dashboard's payment table shows zeros.
4. Upload `index.html`, `app.js`, `i18n.js` and `sw.js` to GitHub, replacing the old ones.
5. Open the app online and tap **Check connection**: the script version should show 2.13.

### From version 2.13 to 2.14

1. Paste the new `Code.gs`, save, and run **setup** (safe to re-run). It adds the allowance columns in `Settings` (S to U) and the switch for everyone's entries (`Settings!A5:B5`, **Yes**). Your other settings are not touched.
2. **Deploy > Manage deployments > pencil > New version > Deploy.**
3. Upload all the app files to GitHub, replacing the old ones. There is a **new file, `voice.js`**: without it the microphone button is simply not shown, but upload it with the rest.
4. Open the app online on each phone. History now has **Mine** and **Everyone**. Tap **Check connection**: the script version should show 2.14.
5. To use allowances, fill in `Settings` columns S to U. Voice entry needs no setup; Chrome asks for the microphone the first time.

### From version 2.14 to 2.15

1. Paste the new `Code.gs`, save, and **deploy a new version** (Deploy > Manage deployments > pencil > New version > Deploy). No `setup()` is needed: there are no sheet changes.
2. Upload the **ten** app files to GitHub, replacing the old ones. There is a **new file, `export.js`**: without it the export buttons are missing, so upload it with the rest.
3. Open the app online. Every report now ends with Print / Save as PDF and Download CSV, and History has **Export entries**. Tap **Check connection**: the script version should show 2.15.

### From version 2.15 to 2.17

1. Paste the new `Code.gs`, save, and run **setup** (safe to re-run). It adds the `Settings!A6:B6` switch for who sees new loans (**Yes**). Your other settings are not touched. The `Loans` and `LoanPayments` tabs are made by themselves the first time a loan is added.
2. **Deploy > Manage deployments > pencil > New version > Deploy.**
3. Upload the **ten** app files to GitHub, replacing the old ones (no new file this time).
4. Open the app online on each phone. **Check connection** should show script version 2.17. Reports now has **Trends** and **Custom range**, and Funds has **Loans (lent and borrowed)**.
5. For loan reminders, make sure each person's email address is in `Settings` column I (next to their name in column H).

### From version 2.17 to 2.18

1. Paste the new `Code.gs`, save, and run **setup** (safe to re-run). Nothing in your sheet changes. The `Bills` and `BillPayments` tabs are made by themselves the first time a bill is added.
2. **Deploy > Manage deployments > pencil > New version > Deploy.**
3. You do **not** need to run **installTriggers** again: the existing daily job (`checkFundReminders`) now also sends bill and committee reminders.
4. Upload the **ten** app files to GitHub, replacing the old ones (no new file this time). The service worker cache is now `expense-app-v21`.
5. Open the app online on each phone. **Check connection** should show script version 2.18. Funds has **Bills and committees**, the Reflect tab has **Past reflections**, and the Zakat calculator has **From your Loans**. After the next upload, phones that already have the app open show **A new version of the app is ready. Reload**.
6. In the sheet, choose **Expense Tracker > Rebuild the dashboard**. The Kakeibo split labels are now plain text, which fixes `#NAME?` in the Type column if your Dashboard was built by an older version.

### From version 2.18 to 2.19

1. Paste the new `Code.gs`, save, and run **setup**. It adds one row to the **Settings** tab (A7:B7, *Evening reminder email to log expenses*, set to **No**). Your entries are not changed.
2. Run **installTriggers** once. It adds a daily job around 9pm (`sendLoggingNudge`) next to the existing ones. The job does nothing until you set Settings B7 to **Yes**.
3. **Deploy > Manage deployments > pencil > New version > Deploy.**
4. Upload the **ten** app files to GitHub, replacing the old ones. The service worker cache is now `expense-app-v22`.
5. Open the app online on each phone. **Check connection** should show script version 2.19, and Funds has **Move money between funds**.
6. In the sheet, choose **Expense Tracker > Rebuild the dashboard** to add the **Personal allowances** table (rows 118 to 138).

### From version 2.19 to 2.20

1. Paste the new `Code.gs`, save. No `setup()` is needed: the `Receipts` tab is made by itself the first time a photo is saved. The first photo also makes a Drive folder called **Expense Tracker receipts** (Google will ask you to allow Drive access again if it has not been used for files before; this is the same permission the weekly backup uses).
2. **Deploy > Manage deployments > pencil > New version > Deploy.**
3. Upload the **ten** app files to GitHub, replacing the old ones. The service worker cache is now `expense-app-v23`.
4. Open the app online on each phone. **Check connection** should show script version 2.20. The Add tab now has **Paste a bank SMS** and **Attach a receipt photo**, and History has **Add receipt** / **Receipt** on each entry.

### From version 2.20 to 2.21

1. Paste the new `Code.gs`, save. No `setup()` is needed.
2. **Deploy > Manage deployments > pencil > New version > Deploy.**
3. The app files did not change, so you do not need to upload anything to GitHub. Check connection should show script version 2.21.

### From version 2.21 to 2.22 (new look, step 1)

1. `Code.gs` did not change. Keep script version 2.21.
2. Upload the changed app files to GitHub: `index.html`, `app.js`, `i18n.js`, `sw.js` and `manifest.webmanifest`. Open the app twice so the new version loads; the "update available" notice may appear.
3. What changed: a Teal colour theme (light and dark), a header band, a floating bottom bar (Add, History, Reports, Funds, More) and a **More** menu. More holds Reflect, Loans, Bills and committees, Zakat, Move money, language, fingerprint, Lock now, Check connection and Reset this app. The footer links are tucked into More once you are signed in.
4. The lock screen is fingerprint first: with a fingerprint set up, a large fingerprint button shows and the PIN box is hidden behind **Use PIN instead**. It opens by itself if the fingerprint is not recognised. Without a fingerprint, the PIN box is shown as before.
5. Three new texts need a native-speaker check in Urdu: More, Use PIN instead, Close.

### From version 2.22 to 2.23 (new look, step 2)

1. `Code.gs` did not change. Keep script version 2.21.
2. Upload the changed app files to GitHub: `index.html`, `app.js`, `i18n.js` and `sw.js`. Open the app twice.
3. **Add screen:** the budget summary is now a Teal card at the top, then Speak and Paste SMS, then a big **Amount**, **Category** and **Remarks**. Kakeibo type, payment mode, date, time, receipt photo and device are under **More details**, which shows a one-line summary (for example "Needs, Easypaisa") and opens when you edit an entry. **Save Record** stays above the bottom bar while you scroll.
4. **Sign-in screens:** icons on the setup, code and PIN screens, and six boxes for the emailed code. Typing six digits still verifies automatically.
5. One new text needs a native-speaker check in Urdu: More details.

### From version 2.23 to 2.24 (new look, step 3)

1. `Code.gs` did not change. Keep script version 2.21.
2. Upload the changed app files to GitHub: `index.html`, `app.js`, `i18n.js` and `sw.js`. Open the app twice.
3. **Reports:** the period list is now a row of chips (This month, Last month, 2 months ago, This year, Last year, Trends, Custom range). The Kakeibo split is a donut with the total in the middle and a legend beside it.
4. **Funds:** All funds and each fund are chips, and every fund is a card in the overview. Loans, Bills, Move money and Zakat are opened from **More**.
5. **History:** each entry is one compact row (icon from the category emoji, name, date, remarks, amount). Tap a row to show **Edit**, **Delete** and **Receipt**.
6. The **Everyone** view in History keeps its old layout. One text needs a native-speaker check in Urdu: the History hint ("Tap one to edit it, delete it or add a receipt.").

### From version 2.24 to 2.25 (History search)

1. `Code.gs` changed (script version 2.22): paste it into Apps Script and **deploy a new version**. No `setup()` needed. The app still works with the old script, but searching then only covers your latest 40 entries.
2. Upload the changed app files to GitHub: `index.html`, `app.js`, `i18n.js` and `sw.js`. Open the app twice.
3. **History now has a search box.** Type words to match date, category, remarks, payment mode or amount. All words must match. `>500` finds amounts over 500 and `<200` under 200, for example `food >500`. The first search loads up to 300 entries once; a count shows how many were found.
4. Two new texts need a native-speaker check in Urdu: the search hint and "No entries match."

### From version 2.25 to 2.26 (Income and savings)

1. `Code.gs` changed (script version 2.23): paste it into Apps Script and **deploy a new version**. No `setup()` needed: the **Income** tab is made the first time you save income.
2. Upload the changed app files to GitHub: `index.html`, `app.js`, `i18n.js` and `sw.js`. Open the app twice.
3. **Reports > This month / Last month / 2 months ago** now has an **Income and savings** box: income, spent and left over, with the share of income you kept. Tap **+ Add income** to enter an amount, source (for example Salary), date and remarks. It works offline like expenses and is never saved twice.
4. Income is **private**: each person sees and deletes only their own. It is separate from the planned monthly income in the Plan tab. Income does not change the allowance, limits or Kakeibo split.
5. Several new texts need a native-speaker check in Urdu (the `inc.*` texts and "Income" in the waiting list).

### From version 2.26 to 2.27 (limits editor, Coming up, update check)

1. `Code.gs` changed (script version 2.24): paste it into Apps Script and **deploy a new version**. No `setup()` needed.
2. Upload the changed app files to GitHub: `index.html`, `app.js`, `i18n.js` and `sw.js`. Open the app twice.
3. **Edit category limits in the app:** Reports > month tab > **Edit limits**. One box per category; leave a box empty for no limit. It saves to Settings column G, so the sheet and the app always agree. It needs the internet, and any signed-in person can change the household's limits (every change is written to the Audit tab).
4. **Coming up:** the 30-day list (Bills screen) now also shows **loans** that are due or late: loans you must repay and loans you are owed ("Expected back" is shown apart from the total you pay). Late items are marked in red.
5. **Coming up strip on the Add screen:** when something is late or due within 7 days, a short card shows the first three; tap it for the full list.
6. **Update check:** when you come back to the app after using another app, it now looks for a new version (at most every 10 minutes), so the "A new version is ready" notice appears without closing the app.
7. New Urdu texts to check: the `lim.*` texts, `up.strip`, `up.more`, `bn.up.loanpay`, `bn.up.loanget`, `bn.up.incoming`.

---

### From version 2.34 to 2.35 (Zakat date reminder, Urdu voice fallback)

1. `Code.gs` changed (script version 2.27): paste it into Apps Script and **deploy a new version**. No `setup()` needed. Then upload `app.js`, `i18n.js` and `sw.js`. Open the app twice.
2. **Zakat reminder:** the daily reminder job now also emails you **30 days, 7 days and on the day** of the Zakat date saved on the Zakat tab (once per stage; when the date has passed it rolls on to the same date next year). It needs a summary email in Settings and a Zakat date. It never creates the Zakat tab.
3. **Urdu voice fallback:** if the phone cannot recognise Urdu, the microphone button listens again in English once, with a short note, instead of just failing.
4. Not built: **live gold and silver prices.** They need an outside price service and a key, and a wrong price would make the Zakat figure wrong, so keep typing the prices on the Zakat tab.
5. New Urdu text to check: `voice.fallback`.

---

### From version 2.33 to 2.34 (settle-up: balance per person)

1. `Code.gs` is **unchanged** (2.26). Upload `app.js`, `i18n.js` and `sw.js`. Open the app twice.
2. **Funds > Loans** now starts with **Balance per person**: your open loans added up per name (capitals ignored), lent minus borrowed, for example "Bilal owes you PKR 11,000" or "You owe Sara PKR 7,000". Settled loans leave no balance; to settle up, use the existing **Repay** on the loan.
3. A separate split/IOU ledger was not built, because Loans already records who owes whom, repayments and settling, for anyone by name.
4. New Urdu texts to check: `ln.net.title`, `ln.net.owes`, `ln.net.you`.

---

### From version 2.32 to 2.33 (monthly PDF by email)

1. `Code.gs` changed (script version 2.26): paste it into Apps Script and **deploy a new version**. No `setup()` and no app files to upload.
2. The monthly summary email (sent on the 1st for the month that ended) now has the same report attached as a **PDF**. The weekly email is unchanged. If Google cannot make the PDF, the email still goes out without it.
3. The first time the script makes a PDF, Google may ask you to approve one more permission; run `sendMonthlySummary` once from the editor to see it, or wait for the next send.
4. The PDF is made from the email's own layout, so it looks like the email, on one or more A4 pages.

---

### From version 2.31 to 2.32 (Compared with last month)

1. `Code.gs` changed (script version 2.25): paste it into Apps Script and **deploy a new version**. No `setup()` needed. (It only adds last month's categories to the month report.)
2. Upload `app.js`, `i18n.js` and `sw.js`. Open the app twice.
3. **Reports > month tab** now has a "Compared with <last month>" section. For the month in progress it flags only categories that are already above **all** of last month (so a half-finished month is not unfairly compared). For a finished month it shows the biggest rises and falls, including categories with no spending this time. Changes under PKR 500 or 10% are ignored.
4. New Urdu texts to check: `ins.title`, `ins.over`, `ins.up`, `ins.down`.

---

### From version 2.30 to 2.31 (Savings goals card)

1. `Code.gs` is **unchanged** (2.24). Upload `index.html`, `app.js`, `i18n.js` and `sw.js`. Open the app twice.
2. **Savings goals card** on the Add screen: every fund that has a target and date shows as a short progress bar (first three, "and N more" after that). Tap it to open the Funds overview. It reads the same numbers as Funds, refreshed at most every 5 minutes, and is hidden when no fund has a target.
3. New Urdu text to check: `goal.title`.

---

### From version 2.29 to 2.30 (Everyone view in History)

1. `Code.gs` is **unchanged** (script version 2.24). Nothing to deploy.
2. Upload `app.js` and `sw.js`. Open the app twice.
3. **History > Everyone** now uses the same compact rows as Mine (icon, category, amount; time, person, payment and remarks underneath), still read-only.
4. **Search in Everyone:** the search box works there too, including a person's name and `>500` / `<200`. It searches the entries already loaded (30 at a time); press **Show more** to bring older ones in before searching further back.
5. No new texts, so there is nothing new for Urdu review.

---

### From version 2.27 to 2.29 (month-end review, spoken dates, left-over fix)

1. `Code.gs` is **unchanged** (script version 2.24). Nothing to paste or deploy.
2. Upload the changed app files to GitHub: `index.html`, `app.js`, `i18n.js`, `voice.js` and `sw.js`. Open the app twice.
3. **Month-end review:** in the last 3 days of a month, and the first 5 days of the next, a card on the Add screen asks for the Monthly reflection. Tap it to open Reflect with that month chosen; it disappears once the review is saved. Reflect also shows an income line with your savings goal compared to what was kept.
4. **Fix (my mistake in 2.26):** "Left over" on the Reports month tab did not count fixed bills such as rent, so it was too high. It now uses spent plus fixed bills, and the line is labelled "Spent (with fixed bills)".
5. **Voice dates:** you can say "3 days ago", "a week ago", "last Friday", "on Friday", "on the 12th", "12 December" and Roman Urdu or Urdu "teen din pehle" / "تین دن پہلے". A date is never in the future. Urdu "kal" is not read, because it can mean yesterday or tomorrow.
6. New Urdu texts to check: `inc.spent`, `rev.income`, `rev.goal.ok`, `rev.goal.short`, `rev.prompt`.

---


## Daily use

The app has five tabs: **Add**, **History**, **Reports**, **Funds** and **Reflect**.

### Add

1. Tap the amount and type it. Pick a **category**: the **Kakeibo type** fills in automatically (you can change it for one entry).
2. Choose the **payment mode**. Date and time default to now and can be changed to backdate. Add **remarks** if you like.
3. Tap **Save Record**.

The app starts with your **last category and payment mode** selected. The payment mode box shows the modes **in groups**, and what the chosen mode is used for appears under it.

**Favourites:** fill in the form (for example "Tea", Food & Dining, Cash, 50), tap **Save as favourite** and name it. It appears as a chip at the top of the Add tab. Tapping the chip fills the form, so you only confirm and save. Delete favourites under **Manage favourites** at the bottom. Favourites are stored on that phone only.

### History: your entries, and everyone's

The **History** tab has two views, **Mine** and **Everyone**. The choice only appears when everyone's entries are switched on in the sheet (see below).

**Mine: edit and delete.** The tab lists your latest entries (up to 40), including ones still waiting to sync.

- **Edit** loads the entry into the form. Change anything and tap **Save changes**.
- **Delete** removes it after a confirmation.
- Changing or deleting an entry that is **already in the sheet needs internet**. Entries still waiting on the phone can be edited or deleted offline.

**Everyone: the household's entries.** Everyone's latest entries from the sheet, newest first, grouped under a heading for each day. Each row shows the amount, who made it (**You** for your own), the category, the time, the payment mode, the remarks, and a **Deposit** tag for deposits to a fund.

- It is **read-only**: there is no Edit or Delete. Only the person who made an entry can change it, from their own **Mine** view.
- The **All people** box filters to one person. **Show more** loads the next 30.
- The latest page you looked at is kept on the phone, so it still shows offline, marked "Last loaded numbers".
- **Privacy:** everyone with a phone signed in can read everyone's entries, including remarks. To switch it off, set `Settings!B5` to **No**. The choice disappears from the app, and each phone then only receives its own allowance figures too.
- You can only change your own entries. Every edit and delete is recorded in the `Audit` tab.
- Deposits to a fund (including the monthly collection from the Recurring tab) are tagged **Deposit**.
- Rows without an ID (typed into the sheet by hand, or saved before version 2) do not appear. Correct those in the sheet.

### Budget warnings

The banner at the top of the Add tab shows the week and month remaining. It changes colour so you notice without reading numbers:

| Colour | Meaning |
|---|---|
| Normal | Less than your warning level of the allowance is used (80% unless you changed `Settings!B4`) |
| **Amber** | The warning level is reached, for example "83% of this week's allowance used" |
| **Red** | You are over the allowance, for example "Over this week's allowance" |

The week and the month are checked separately, so you may see a warning for one and not the other.

- **Before you save:** as soon as you type an amount, a line under it says "After this: week PKR 6,000 left, month PKR 34,000 left". It turns amber or red if saving would reach the warning level or go over. It does not appear for fixed costs or Savings entries, because those do not count against the allowance.
- **After you save:** the same warning is repeated under the button.
- **Offline:** the figures are estimates built from the last known budget minus entries not yet synced, and the banner says so.
- The preview is a nudge, not a block: you can still save.

### Category limits

A **limit** caps what you want to spend in one category in a month, for example PKR 10,000 for Food & Dining. It is separate from the weekly allowance: you can use limits with or without a Plan.

**Setting one.** In `Settings`, type the amount in column **G** on the category's row (the column is headed *Monthly limit*). Clear the cell to remove it. Limits count the category's entries for the calendar month. Entries of type Savings never count, because they are not spending.

**What you see in the app.**

- **A note on the Add tab** when a category has used up your warning level of its limit (80% unless you changed `Settings!B4`), for example "Food & Dining 🍔: 92% of its PKR 10,000 monthly limit used". It turns red when the limit is passed ("over its PKR 10,000 monthly limit by PKR 500"). At most the three worst categories are shown.
- **A line under the amount** when you choose a category that has a limit: "Food & Dining 🍔: PKR 7,000 left of its PKR 10,000 limit", in amber or red if saving would reach or pass it. It sits next to the week and month preview.
- **After you save**, the warning for that category is repeated under the button.
- **Entries still waiting to sync** are counted too, so the figures are right offline.
- **Reports tab:** a *Category limits* section with a bar for each limit and the figures as spent / limit.

**Elsewhere.** The Dashboard's category table has a **Limit** column, and the spent figure turns red when it is over. The weekly and monthly emails list any category at or over the warning level.

A limit does not stop you saving. It is a nudge, like the budget warnings.

### Reports: month and year

The **Reports** tab shows summaries without opening the sheet. Choose the report at the top: **This month**, **Last month**, **2 months ago**, **This year** or **Last year**. The three month reports show:

- **Key figures:** spent, allowance and what is left (or by how much you are over), a meter showing the percentage of the allowance used, the average per day, and how this month compares with the one before.
- **Kakeibo split:** Needs, Wants, Culture and Extra as a bar, with amounts and percentages.
- **By category:** your biggest categories.
- **Category limits:** each limit as a bar, amber when close and red when over (shown when you have set limits).
- **By week:** spending for each week block against its allowance (the dashed outline). A bar turns red when the week went over.
- **By day:** a small chart of daily spending, with today highlighted.
- **Funds:** the balance of every fund (red if overdrawn). In the **This month** view, funds that have a target also show a progress bar, the days to go, and how much to set aside each month.
- Fixed costs paid and savings or funds paid are shown as separate lines, because they do not count against the allowance.

The numbers are kept on the phone, so a month you have already opened still shows offline, marked "Last loaded numbers".

#### The year report and the monthly scorecard

**This year** and **Last year** show one calendar year. Everything is worked out the same way as the monthly figures: *spent* means flexible spending, with fixed-cost categories (such as rent) and Savings entries kept apart.

| What you see | Meaning |
|---|---|
| **Income**, **Spent**, **Left after spending** | Totals for the year. *Left* = income - spent - fixed costs paid. Income and left use the months that have a Plan with income. |
| **Savings rate** | Left after spending as a percentage of income. |
| **Savings goal met** | In how many months the amount left reached that month's savings goal, for example "5 of 6 months". |
| **Over the allowance** | How many months spending went past the allowance (free to spend) for that month. |
| **Average a month**, and the comparison with the year before | The average monthly spending, and "up 12% on 2025" when last year has data. |
| **Scorecard: month by month** | One row per month with **Income**, **Spent**, **Left** and **Goal**, and a **Total** row. Figures are shortened (58.5k means 58,500). A tick means the goal was met, a cross that it was missed. A red *Spent* means that month went over its allowance, and a red *Left* that you spent more than you earned. |
| **Highest and lowest spending month**, **Biggest single expense** | Quick highlights, with the amount, category, date, remarks and who paid. |
| **Kakeibo split** and **Where the money went** | Needs, Wants, Culture and Extra for the year, and the top categories with their share of the year. |
| **By person**, **By payment group** and **By payment mode** | Who spent what, and how it was paid: the groups (for example Cards, Mobile Wallets & EMIs) and the individual modes. |
| **Funds this year** | For each fund that moved during the year: the balance at the start, collected, spent and the balance now. |

Things to know about the year report:

- **Months still to come are not listed**, so the current year shows January up to this month.
- A month with **no Plan** (or no income on it) shows "-" for income and left, and "–" for the goal, but its spending is still counted.
- Entries of type **Savings** (investments and fund payments) are shown separately and are not counted as spending.
- A year you opened once is kept on the phone and shows offline, marked "Last loaded numbers".

### Funds overview

The **Funds** tab opens on **All funds**: every fund on one screen, so you can see at a glance which are on track.

- At the top: the **total balance** of all funds, how much is **still to reach** across the funds that have a target, and how many funds are **behind**.
- Then a card for each fund: its balance, a progress bar with its status (Target reached, On track, Behind, Date passed), the days to go and what to set aside each month against your plan, what has been collected and spent so far, and this month's collection and spending. A fund without a target says "No target set".
- **Tap a card** to open that fund's statement. Choose **All funds** in the box at the top to come back.
- Like the other screens, it is kept on the phone and shows offline, marked "Last loaded numbers".

### Funds: a statement for each fund

Choose a fund at the top of the Funds tab to see its statement (Zakat, Qurbani, or any you added). You can also tap a fund's name in the Funds section of the Reports tab, or its card on the overview.

| What you see | Meaning |
|---|---|
| **Balance** | What the fund holds now: opening balance + collected - spent. Red with a minus sign if more was spent than collected. |
| **Collected so far** | The opening balance plus every month's collection up to this month: the deposits recorded that month, or if there were none, the Plan's set-aside for that month. |
| **Spent / dispersed** | Everything paid out of the fund with "Pay from a fund", since the Plan began. |
| **Target** and **Still to reach** | The target amount from `Settings`, and how much more the balance needs to reach it. |
| **Progress bar** | The balance as a percentage of the target, with the days to go and what to set aside each month (against what your Plan sets aside today). |
| **Month by month** | A table with collected, spent and balance for each month, newest first. Months still to come are not shown. |
| **Deposits (monthly collection)** | The entries made by the Recurring tab for this fund, newest first, with a count and a total: amount, who, date and time, payment mode, remarks. |
| **Spending / dispersals** | Every other entry in the fund's category (what you enter with "Pay from a fund"), newest first, with its own count and total. Includes payments by other people in the family. |

Each list shows at most the latest 100 entries. An entry dated **before the first month on the Plan tab** is shown in grey and is **not counted** in the totals, because the opening balance already covers it. A note under the lists says how many.

Two buttons sit at the bottom:

- **Deposit to this fund** (green) opens the form in **deposit mode** for that fund, for money you add to it by hand, such as an extra contribution. A banner says "Depositing to the Zakat fund. This adds money to the fund; it is not an expense." and the button reads **Save deposit**. The entry is recorded as a deposit with type Savings, so it raises the balance and does not affect your budget. Deposit mode ends after you save, or if you tap Cancel, choose a different category, or tap a "Pay from a fund" button.
- **Pay from this fund** opens the normal form with that fund's category already chosen, for money paid out of the fund.

If a fund has no target, the screen says how to add one. A fund you have opened once is kept on the phone, so it still shows offline, marked "Last loaded numbers".

### Home-screen shortcuts

After installing, touch and hold the app icon on the home screen to see up to four shortcuts:

| Shortcut | Opens |
|---|---|
| **Add expense** | The Add tab |
| **Pay Zakat** | The Add tab with the Zakat category already chosen |
| **History** | Your latest entries |
| **Month summary** | The Reports tab (month reports and the year report) |

The app still asks for the PIN first, then goes straight to the screen you picked. Android shows at most four shortcuts. The Reflect tab opens from the link in the weekly summary email, and a link ending in `#fund-` and a fund's name (for example `#fund-hajj` or `#fund-emergency-fund`) opens the form with that fund chosen, so you can add your own link or home-screen bookmark for any fund. A link ending in `#funds` opens the Funds tab. `#qurbani` works the same way. A shortcut can take up to a day to appear after an update, because Android refreshes an installed app's shortcuts on its own schedule. Reinstalling the app makes it immediate.

### Status messages

| Message | Meaning |
|---|---|
| Saved on this phone ✓ | Stored locally, sending now. |
| Synced to your sheet ✓ | The row is in the sheet. |
| Saved on this phone: N waiting to sync | No connection or a temporary problem. It will retry. |
| N entry needs attention | Google rejected an entry (for example a bad amount). Open the waiting list to Retry or Delete. |
| Offline chip (orange) | No connection. You can still save entries. |

The **budget banner** shows the week and month remaining. Offline it shows the last known figures minus entries not yet synced, labelled as an estimate.

---

## Sign-in, PIN and privacy

### How a phone signs in

1. The person opens their link. The app asks Google to email a code. Google sends it **only** to the address saved for that person in `Settings` column I. Nobody can send a code to an address they typed in.
2. The person enters the code. Google replies with a long random **token** for that phone. Only a hash of the token is saved in the `Devices` tab.
3. Every later request carries the token. Google works out who the person is from the token, so a phone cannot save entries as someone else.

Limits: a code is valid for 10 minutes, five wrong tries cancel it, and a person can request three codes per 10 minutes. The reply never reveals whether a name exists. Gmail allows about 100 emails per day for a personal account, which is far above what a family needs.

### The PIN

- The app asks for the PIN every time it opens, and again after about a minute in the background. **Lock now** (bottom of the app) locks it immediately.
- Five wrong tries make you wait 30 seconds. Ten wrong tries sign the phone out, so a new email code is needed. Unsent entries are kept.
- **Forgot PIN?** sends an email code and lets you set a new PIN.
- The PIN is stored only as a salted hash on the phone.

### Fingerprint

You can open the app with your fingerprint instead of typing the PIN. The PIN stays as the fallback, so you can always use it.

- **Turn it on:** unlock the app, then tap **Turn on fingerprint** at the bottom. Android asks you to confirm with your fingerprint (or the screen lock it is set up with). The option only appears on phones and browsers that support it.
- **Using it:** when the lock screen appears, Android asks for your fingerprint straight away. If you cancel or it is not recognised, type the PIN, or tap **Use fingerprint** to try again. A failed fingerprint does **not** count as a wrong PIN.
- **Turn it off:** **Turn off fingerprint** at the bottom of the app. Resetting a forgotten PIN, ten wrong PINs, using a different name, or **Reset this app** also switch it off.
- **How it works:** the app uses your phone's own fingerprint check (the standard web feature called WebAuthn, with a credential that must be verified on the device). Your fingerprint never leaves the phone and the app never sees it.

> Like the PIN, this is a convenience lock that keeps casual snooping out. The check is done by the phone for the app on the same device, so it is not protection against someone with full control of the phone. Keep Android's own screen lock on.

> The PIN is a convenience lock on top of your phone's screen lock. It stops someone casually opening the app on an unlocked phone. It is not protection against a determined attacker who has full control of the device, so keep Android's own screen lock on.

### Managing phones

- The `Devices` tab lists every phone that signed in, with the person, label, and last-used time.
- **To block a lost phone:** set its **Status** to `Revoked`. It stops working immediately and must sign in again with a new email code to come back.
- If a person's email account itself is at risk, remove or change their email in `Settings` column I.
- The `Audit` tab records sign-ins, edits and deletes.

### What is stored where

- **Your data** lives only in your Google Sheet. GitHub hosts code only.
- The script runs as **you** and is limited to this spreadsheet.
- Anyone with edit access to the sheet can see all data, including income on the `Plan` tab.
- **Reset this app** (bottom of the app) wipes the app's data from that phone.

---

## Kakeibo in this project

Kakeibo asks four questions every month: how much comes in, how much you want to save, how much you spend, and how you can improve. Spending is sorted into types. A quick test: *"Could I skip this for a month without real harm?"* and *"Did I see it coming?"*

| Type | Meaning | Examples |
|---|---|---|
| **Needs** | Things you cannot reasonably go without, or must pay | Groceries, rent, utilities, transport to work, medicine, school fees, insurance |
| **Wants** | Comfort and enjoyment that could wait | Restaurants, extra clothes, gadgets, trips, gifts |
| **Culture** | Feeds your mind, skills or spirit | Books, courses, cinema, hobby supplies, classes |
| **Extra** | Unexpected or irregular costs | Emergency repair, unplanned medical bill, fines |
| **Savings** | Money put aside, not spent | Investments, Zakat and Qurbani funds |

A growing **Extra** slice usually means your plan is missing something, such as an emergency fund or yearly costs not spread across the months.

### Default categories

| Category | Type | Fixed cost? |
|---|---|---|
| Groceries 🛒 | Needs | No |
| Food & Dining 🍔 | Wants | No |
| Transportation 🚗 | Needs | No |
| Entertainment 🎬 | Culture | No |
| Health & Medical 💊 | Needs | No |
| Shopping 🛍️ | Wants | No |
| Recharge & Subscriptions 📱 | Needs | No |
| Rent & Bills 🏠 | Needs | **Yes** |
| Travel ✈️ | Wants | No |
| Gifts 🎁 | Wants | No |
| Education 📚 | Culture | No |
| Insurance 🛡️ | Needs | **Yes** |
| Zakat 🤲 | Savings | No |
| Qurbani 🐐 | Savings | No |
| Investment 📈 | Savings | No |
| Other 📦 | Extra | No |

You decide the type: change a category's type in `Settings`, or override it on a single entry in the app.

---

## The Plan, the budget banner and the dashboard

### The Plan tab

One row per month. Type the **first day of the month** in column A, then fill the yellow cells:

| Column | What to enter |
|---|---|
| Income | Total household income expected this month |
| Fixed costs (planned) | Bills you must pay every month, added up |
| Savings goal | What you set aside first (includes the fund set-asides) |
| One column per fund (H to O) | The part of the savings goal reserved for each fund. The heading follows the fund's name. A **Check** column (P) warns if the set-asides add up to more than the savings goal |

The sheet calculates **Free to spend** = Income - Fixed costs - Savings goal, a **weekly allowance** (free to spend / days in the month x 7), and a **daily allowance**.

A month without its own row uses the most recent row above it, so add a row only when something changes. Use plain numbers (no currency symbol or commas).

### What counts against the allowance

- Counted: ordinary (flexible) spending.
- **Not counted:** categories marked **Fixed cost? = Yes** (tracked against the planned fixed costs) and any entry whose type is **Savings**.

If you put school fees or instalments in the planned fixed costs, mark their category as fixed too. Otherwise they are subtracted in the plan and counted again against the weekly allowance. Weeks are blocks of days: 1-7, 8-14, 15-21, 22-28 and 29 to the end of the month (the last block is prorated).

### The Dashboard

Type the first day of any month into **Dashboard!B3** to view that month (it defaults to the current month).

- **Summary:** total spent, transactions, daily average, top category, fixed costs paid, invested/saved
- **Household budget:** income, fixed costs, savings goal, free to spend, flexible spent, remaining (red when over), saved so far
- **Tables and charts:** by category, Kakeibo split, weekly spending vs allowance, by person, by payment group, daily spending
- **Earmarked funds** and the **latest 10 expenses**

If the dashboard looks wrong after a change, run `buildDashboard()`. It only rebuilds that tab.

---

## Funds: Zakat, Qurbani and your own

A fund is money you build up over months and pay out later, so it is **earmarked**. Zakat and Qurbani are set up for you, and you can [add your own](#adding-your-own-funds). Every fund works the same way:

1. **Money in: deposits.** There are two ways. For money you add **by hand**, use **Deposit to this fund** on the Funds tab. The usual regular way is a **monthly collection** on the `Recurring` tab: a row with the fund's category (for example **Zakat 🤲**), the amount, and payment mode such as Bank Transfer. The script adds it every month, and because it comes from the Recurring tab it is recorded as a **deposit**. If you do not record a deposit for a month, the Plan's set-aside for that fund is counted instead, so you can also work without logging anything. A month with a recorded deposit uses the deposit, so nothing is counted twice.
2. **Money out: spending / dispersal.** Log the payment under the fund's category in the app, for example **Zakat 🤲**, or tap the fund's button under "Pay from a fund" on the Add tab. These categories are type **Savings**, so a payment does not reduce your monthly budget.
3. **Balance:** opening balance + collected - spent. The app shows the balance after each payment, and it turns red if more was spent than collected.

Zakat can be paid in portions: each payment lowers the balance. Qurbani is usually one payment around Eid-ul-Adha. Eid moves about ten days earlier each year, so plan the monthly amount for the month you expect to pay.

> To work out how much Zakat is due, use the [Zakat calculator](#zakat-calculator) in the Funds tab. It is a calculator, not a fatwa: you choose the figures. The set-aside is a plan, not a bank transfer.

### Adding your own funds

The sheet and the app hold **up to 8 funds**. Every fund works like Zakat and Qurbani: a monthly set-aside in the Plan, a balance, an optional target and date, reminders, and a payment category of type Savings.

**The easy way: the menu.**

1. Open the sheet. If you have just pasted a new `Code.gs`, reload the page (or run `onOpen` once) so the **Expense Tracker** menu appears.
2. Choose **Expense Tracker > Add a fund...**. Type the name (for example `Hajj`), then an emoji if you like (for example `🕋`).
3. A message tells you what was created and what to do next. The script adds a category such as `Hajj 🕋` (type Savings) to the category list, adds the fund to the funds list in `Settings`, and refreshes the Plan headings, the `Funds` tab and the Dashboard.
4. On the `Plan` tab, enter the monthly set-aside in the fund's column. The message names the column; it is the next free one after the existing funds (Zakat is H, Qurbani is I, the third fund is J, and so on). The column heading shows the fund's name.
5. Optional: a **target amount and date** in `Settings` (columns N, O and Q of the fund's row), and an **opening balance** in row 2 of the `Funds` tab if you already hold money for it.
6. Open the app while online. The new fund appears as a button under "Pay from a fund", in the Reports tab, and in reminders.

**By hand, if you prefer.** Do the same three things yourself: add a category to the list in `Settings` (columns D to F) with type **Savings** and fixed cost **No**; type the fund's name in `Settings` column L and its category in column M, in the next empty row of the funds list; then run `setup()` once so the `Funds` tab and headings follow.

**Removing a fund.** Clear its row in `Settings` columns L to Q. It disappears from the app and the reminders. Its past payments stay in `Expenses` as Savings entries. Its Plan column and ledger columns go blank, so clear the Plan figures too.

**Things to know.**

- A fund's position in the `Settings` list decides which Plan and ledger columns it uses, so avoid moving the rows around once the Plan has figures. Clearing a row in the middle leaves a gap and does not shift the others.
- Payments must be logged under the fund's own category, because the category is how the ledger finds them.
- The Plan's **Check** column (P) turns red if the set-asides add up to more than the savings goal.

### Deposits and spending: how the app tells them apart

Every entry in a fund's category is one of two kinds, decided by **where it came from**:

| Kind | What it is | How it is made |
|---|---|---|
| **Deposit** | Money collected into the fund | Added by the **Recurring tab** (the monthly collection; the entry's Device Name is `Recurring`), or by the app's **Deposit to this fund** button (the entry's *Fund Action* column says `Deposit`). |
| **Spending / dispersal** | Money paid out of the fund | Everything else: the **Pay from a fund** button, any other entry in the app, or a row you type by hand in `Expenses`. |

- **Setting up the monthly collection.** On the `Recurring` tab add a row: Name (for example "Zakat collection"), the amount, the fund's category (for example Zakat 🤲), payment mode (for example Bank Transfer), remarks (for example "Monthly collection"), the person, the day of the month, and Active = Yes. Each month the entry appears in `Expenses` and is counted as a deposit.
- **A deposit typed directly in the sheet.** A row typed by hand in `Expenses` counts as spending unless its Device Name is exactly `Recurring` or its **Fund Action** cell (column L) says `Deposit`. Use the app's Deposit button where you can: it fills this in for you and only accepts a fund's own category.
- **What a payment changes.** Spending lowers the fund's **balance**. It does **not** change total spent, the weekly or monthly allowance, free to spend, category limits or the "Invested / saved" figure. It does appear in the Savings part of the Kakeibo split.

**Where each number is.**

| Number | Where |
|---|---|
| **Target** (amount, date, and what it counts) | You set them in `Settings` columns N, O and Q. Shown on the Funds tab, the Reports tab, the Dashboard and in the reminder emails. |
| **Collected** | The Funds tab in the app. In the sheet: the `Funds` tab ("collected", per month) and the Dashboard ("Collected to date"). |
| **Deposits** | The Funds tab lists them with a count and total. In the sheet: the `Funds` tab ("deposits") and the `Expenses` tab (Device Name `Recurring`). |
| **Spent / dispersed** | The Funds tab lists them with a count and total. In the sheet: the `Funds` tab ("spent") and the Dashboard ("Spent to date", "Spent this month"). |
| **Remaining** (balance) | The Funds tab, the Reports tab, the note after each payment, the `Funds` tab and the Dashboard. |
| **Remaining to target** | The Funds tab ("Still to reach" and the progress bar), the Dashboard ("Needed / month") and the emails. |

**Worked example.** A Zakat fund with an opening balance of 6,000, a monthly bank collection of 4,000 on the Recurring tab, and a target of 30,000. By the end of December three deposits have been made: collected 18,000, spent 0, **balance 18,000** (60% of the target). In January the collection adds 4,000 and you pay 10,000 from the fund. Collected is now 22,000 (4 deposits), spent 10,000 (1 payment) and the **balance 12,000**.

Whether the progress changes when you pay money out depends on what the fund's target counts: see [Fund targets and reminders](#fund-targets-and-reminders). For a **Collected** fund (the usual choice) it does not: the 4,000 deposited in January and the 10,000 paid out leave the progress at 22,000 of 30,000 (73%). For a **Balance** fund it falls to 12,000 of 30,000 (40%).

Without a Recurring row, the Plan's set-aside is what gets collected each month, as a plan and not a real transfer: it is counted whether or not you actually moved the money. A payment larger than the balance shows the balance as overdrawn, in red.

### Fund targets and reminders

A target turns a fund from "money I have set aside" into "money I need by a date". Both are optional.

**Setting a target.** In `Settings`, next to each fund (Zakat is row 2, Qurbani is row 3):

| Column | Enter |
|---|---|
| **N: Target amount** | How much the fund should hold, for example `60000` |
| **O: Target date** | When you need it, for example the date you expect Eid-ul-Adha, or your Zakat date |
| **P: Last reminder** | Filled in by the script. Do not edit |

| **Q: Target counts** | `Collected` or `Balance` (a drop-down). Blank means `Collected` |

**What the target counts.** This decides what the progress bar and "still to reach" are measured against:

| Q says | The target is compared with | Paying money out | Use it for |
|---|---|---|---|
| **Collected** (or blank) | Everything put into the fund: the opening balance plus all the collections | Does **not** lower the progress, because the payment was part of reaching the target | Funds you save up and then pay out: Zakat in portions, Qurbani, Hajj, a wedding |
| **Balance** | What is in the fund now | Lowers the progress | A cushion that must stay topped up, such as an emergency fund |

Example: Zakat has a target of 200,000. You have collected 120,000 and paid out 15,000, so the balance is 105,000. With **Collected** the progress is 60% (120,000 of 200,000). With **Balance** it is 53% (105,000 of 200,000). You no longer need to lower the target by hand when you pay part of a fund. The statement on the Funds tab says which rule the fund uses, and the progress line says "collected" when it counts everything collected.

**What the app works out.**

| Status | Meaning |
|---|---|
| **On track** | Your plan's monthly set-aside, carried to the target date, reaches the target |
| **Behind** | It would fall short. The app shows how much to set aside **each month from now** instead, next to what the Plan tab sets aside today |
| **Reached** | The balance is already at or above the target |
| **Overdue** | The date passed in the last 30 days and the target was not reached |
| **Past** | The date passed more than 30 days ago. Nothing more is shown, so set a new date when you are ready |

"Months left" counts from this month to the month of the target date, and the amount needed each month is the remaining amount divided by that number (rounded up). If the target date is in the current month, the whole remainder is needed now.

**Where you see it.**

- **Add tab:** a banner appears only when a fund needs attention: behind and within 90 days (amber, red from 30 days), on track but within the last week ("have it ready"), or the date has just passed (red). **Hide for today** hides it until tomorrow.
- **Reports tab (This month):** every fund with a target shows a progress bar, the amounts, the days to go and the monthly amount needed.
- **Weekly and monthly emails:** a "Fund targets" section.
- **Reminder emails:** once a day (about 7am) the script checks each fund and emails the summary address at **90, 30 and 7 days** before the target date, and **on the day**. Behind funds get all four. A fund that is on track is only mentioned at 7 days and on the day. Nothing is sent once the target is reached, and nothing is repeated: the last reminder sent is noted in column P. If you change the target date, reminders start again for the new date.
- **Dashboard:** the Earmarked funds block gains Target, Target date and Needed / month columns.

Reminder emails need `installTriggers` to have been run, and an address in `Settings!B2`. If B2 is empty nothing is sent and nothing is recorded, so the reminders start as soon as you add an address.

---

## Recurring expenses

For bills that repeat every month, use the **Recurring** tab. It starts with one example row (rent) switched off.

| Column | Meaning |
|---|---|
| Name | Used as the remarks if you leave Remarks empty |
| Amount | The monthly amount |
| Category / Payment mode | Pick from the lists |
| Person | Whose entry it is (a person from `Settings`) |
| Day of month | 1 to 31. Day 31 in a shorter month means the last day |
| Start month / End month | When it begins, and optionally when it stops |
| Active | `Yes` to switch it on |
| Last added | Filled in by the script. Do not edit |

Every morning (about 6am) the script adds this month's entry once its day has come. If the script missed a day, it catches up the next time, and the entry is dated on its due day. An entry is never added twice. Recurring entries appear in the person's History and can be edited there like any other. **A Recurring row whose category is a fund is that fund's monthly collection**: the entry is counted as a **deposit** (see [Deposits and spending](#deposits-and-spending-how-the-app-tells-them-apart)), not as spending.They need `installTriggers` to have been run.

---

## Reflection and the summary emails

### Reflect tab

Kakeibo is about looking back. Choose **This week**, **Last week**, **This month** or **Last month**. The app shows your numbers for that period: spent against allowance, the Needs/Wants/Culture/Extra split, top categories, the change from the previous period, and for months the amount left after spending against your goal.

Then answer three short questions (different for weeks and months) and tap **Save reflection**. It goes to the `Reflections` tab with the numbers of that period. It works offline: it is saved on the phone and sent later.

**Past reflections.** Below the Save button, open **Past reflections** to read your earlier ones (the last 36): the period, the date you saved it, your three answers and the numbers of that period. Only **your own** reflections are listed. It needs the internet the first time; after that the last list you loaded still shows offline.

### Summary emails

- **Weekly:** Sunday around 8pm. This week's spending against the allowance, the month so far, top categories, fund balances and targets, and a link to open the app.
- **Monthly:** the 1st around 8am, covering the month that just ended, with the amount left after spending against your goal.

They go to the address in `Settings!B2`. Run `installTriggers` once to schedule them, and `sendTestEmail` to check that email works.

---

## Urdu language

The app can be shown in **Urdu (اردو)**, laid out right to left, or in English.

- **Switching:** tap **اردو** (or **English**) at the bottom of any screen, including the sign-in and lock screens. The choice is remembered on that phone.
- **First start:** a phone whose language is set to Urdu starts in Urdu. Otherwise the app starts in English.
- **What is translated:** every screen, button, label, message and warning in the app, the Kakeibo type names (Needs, Wants, Culture, Extra, Savings), the Reflect questions, the chart titles, and the month names that Google sends.
- **What is not translated:** the **content of your sheet**. Category names, payment modes, fund names, people and remarks appear exactly as you typed them, in whatever language and with whatever emoji you used. You can type them in Urdu in the sheet if you like. Also in English: the summary emails, the Dashboard, and the sheet itself.
- **Numbers and money** keep the usual digits (0 to 9). The amount field is always left to right so figures are easy to type.
- **Fonts:** the app uses a Nastaliq font such as Noto Nastaliq Urdu when the phone has one, and otherwise a Naskh font. Most Android phones set to Urdu have one of them. If the text looks cramped on your phone, that is the phone's font.
- **Behind the scenes:** all text lives in one file, `i18n.js`, in English and Urdu side by side. To change a word, edit it there and re-upload the file (and raise the cache version in `sw.js`). The same file is where a third language would be added.

---

## Backups

Every **Sunday at about 2 am** the script makes a complete copy of your whole sheet (all tabs) and saves it in your own Google Drive, in a folder called **Expense Tracker backups**. The copies are named like `Expense Tracker backup 2026-11-29 0200`.

- **How many are kept:** the newest **8** (about two months). Older ones go to the Drive bin. Files you put in that folder yourself are never touched.
- **Turning it on:** run **Expense Tracker > Install the scheduled emails and reminders** in the sheet once (safe to repeat). This installs the backup schedule next to the weekly and monthly emails.
- **The permission Google asks for:** the first time, Google asks you to allow access to Google Drive. The wording is broad ("see, edit, create and delete all of your Google Drive files") because Apps Script has no narrower permission for copying a file. The script only copies this sheet and tidies its own backup folder. Click **Advanced > Go to (project) (unsafe) > Allow**, as for the other permissions.
- **Back up now:** **Expense Tracker > Back up now** makes a copy straight away and tells you the name. **Open the backup folder** shows where they are.
- **If a backup fails:** the reason is written to the `Audit` tab ("backup failed") and emailed to the summary address, with what to do. The [Check connection](#check-connection) screen also shows the last backup and warns if it is more than 10 days old.
- **Getting data back:** open the copy from the Drive folder and copy what you need into the live sheet (right-click a tab > **Copy to > Existing spreadsheet**). Do not replace the live sheet with a copy: the app is connected to the live sheet.
- **Keep the folder private.** A backup contains everything in the sheet, including the list of signed-in phones. Backups are a second safety net next to Google's own **File > Version history**.

---

## Reports: trends, a custom range, and the entries behind a category

The **Reports** tab has two new choices next to the months and years, and its category bars now open the entries behind them.

### The entries behind a category

In the month report, the year report and the custom range, every **category bar** ends with a small arrow: tap it to see the entries that make up that bar, for the same dates.

- Each entry shows the amount, who made it (**You** for yours), the date and time, the payment mode and the remarks, newest first, with "5 entries, PKR 6,300 in all" at the top. The total is the report's total for that category.
- **Back to the report** returns to where you were.
- The list follows `Settings!B5`: when everyone's entries are switched off, only your own are listed, and it says so. At most **300** entries are listed (the newest); the count and total still cover them all.
- It has the same **Print / Save as PDF** and **Download CSV** buttons as other lists.

### Trends

Choose **Trends** in the Reports box. It shows spending **month by month** in a table: a row for each category (or person) and a column for each month, a small line chart for each row, and a total row and column.

- **By category / By person** switches the rows. **Months** is 3, 6, 12 or 24. **Include fixed costs** adds rent and other fixed-cost categories, which are left out otherwise (as in the other reports). **Savings** entries are never counted.
- The top eight rows are shown and the rest are added together as **Other**.
- Tap a category name to see its entries for all those months.
- **By person** follows `Settings!B5`: when everyone's entries are switched off it shows only you, and says so.
- Amounts are short ("6.3k"). Scroll the table sideways for many months. **Download CSV** gives every month and the total in full.

### Custom range

Choose **Custom range** to get a report for **any two dates**: type a **From** and **To** (it starts as the 1st of this month to today), or tap **Last 7 days**, **Last 30 days**, **Last 90 days** or **This year so far**, then **Show report**.

- It shows what was **spent**, the **average a day** and an entry, the number of entries, and how it compares with **the period just before** (the same number of days) in words: "100% more than the period before (PKR 4,650)".
- Below that: what is **not counted** in the spending (fixed costs and Savings entries, shown separately), the Kakeibo split, where the money went (tap a category for its entries), by person, by payment group, a chart (a bar for each day up to 62 days, for each month beyond that), and the biggest single expense.
- A range that runs into the future is averaged over the days **so far**, and says so.
- A range can be up to about **5 years**. A start date after the end date, or a missing date, is refused.
- Needs the internet the first time; a range you have run before shows its saved copy offline ("Last loaded numbers").
- It has **Print / Save as PDF** and **Download CSV**.

The spending in all of these means the same as in the year report: fixed-cost categories and Savings entries are counted apart, so the numbers agree everywhere.

---

## Loans and lending

The **Loans** screen is in the **Funds** tab: choose **Loans (lent and borrowed)** in the box (or open the link `#loans`).

A loan is money you **lent** (it is owed to you) or **borrowed** (you owe it). It is kept **apart from your spending**, so adding or repaying a loan never changes a budget. If you also want it in your budget, log it as an expense as well.

**The screen.** At the top, three totals: **Owed to you**, **You owe**, and how many loans are **Overdue**. Then **All / Lent / Borrowed**, **Show settled loans**, and **Add a loan**. Each loan is a card with the person, what is outstanding, "You lent PKR 50,000", the dates, how much is repaid (a bar), and a badge: **Due in 30 days**, **Due tomorrow**, **Due today**, **Overdue by 10 days**, **No due date** or **Settled**. Overdue loans come first, then by due date; settled loans are last and hidden until you ask.

**Add a loan.** Choose Lent or Borrowed, the person's name, the amount, the date (today to begin with), an optional **due date** (it cannot be before the loan date), an optional note, and who can see it.

**Record a repayment.** Tap a card to open it, then **Record a repayment**. The amount starts as what is outstanding; it cannot be more than that. A repayment can be part of the loan. When the rest is paid the loan is **settled** and leaves the totals. A wrong repayment can be taken back with **Remove**, and the loan opens again.

**Edit and delete.** On your own loans, **Edit** changes anything except that the amount cannot go below what is already repaid. **Delete** asks first, and removes the loan with its repayments. This cannot be undone.

**Who can see a loan.** Each loan has **Visible to everyone in the family**:

- **Yes:** everyone signed in sees it, and can read it, but **only the person who added it can change it** (repay, edit or delete). Others see "Owner: Sara" and no buttons.
- **No:** only the person who added it sees it. Anyone else is told "Loan not found", so it does not even show that it exists.
- `Settings!B6` sets what new loans start as (**Yes** by default). You can always change it for a loan.
- The totals include the loans you can see.

**Reminders.** A loan with a **due date** sends an email to **the person who added it, and only to them** (at their address in `Settings` column I), **7 days before**, **1 day before**, **on the day**, and **7 and 30 days after** it is overdue. Each goes out once. Settled loans are never mentioned, and a person with no email address in `Settings` gets none. It runs with the daily fund-reminder job, so there is nothing new to install.

**Export.** The Loans screen ends with **Print / Save as PDF** and **Download CSV**: a summary, every loan you can see (with the repaid and outstanding amounts and the status) and every repayment.

**Limits and notes.** Changing loans needs the internet (the last list you loaded still shows offline, marked "Last loaded numbers"). Up to 2,000 loans. Names are cut at 60 characters and notes at 200. Loans and repayments are rows in the `Loans` and `LoanPayments` tabs, so the weekly backup includes them, and adding, repaying, changing and deleting are written to the `Audit` tab.

---

## Bills and committees

The **Bills and committees** screen is in the **Funds** tab: choose **Bills and committees** in the box (or open the link `#bills`).

Two kinds of regular payment live here, apart from your daily spending:

- A **bill** repeats every month on a due day (electricity, internet, school fee, rent).
- A **committee** (a savings circle) is a fixed instalment every month for a set number of months from a start month, with an optional **payout month**, the month you receive the pot.

Marking a month **paid** only records the payment here. It **never adds an expense**, so nothing is counted twice. If you want the payment in your spending too, add it as an expense as usual, or use a Recurring row.

**The screen.** At the top: **To pay this month** (everything still unpaid up to this month, counting every unpaid month), how many are **Late**, and how many are **Due soon**. Each bill is a card with its amount, its due day, and a badge: *Due in 5 days*, *Due today*, *Late by 3 days*, *Paid · next 10 Jul*, *Paused* or *Finished*. A bill with several unpaid months also says "3 months unpaid". A committee also shows a progress bar, "Paid 2 of 6", "4 left (PKR 40,000)" and its payout month. The order is late first, then due soon, then the rest by date, with paid, paused and finished ones last.

**Add one.** Tap **Add a bill or committee**: the type, a name, the amount, the **due day** (1 to 31; 31 means the last day of a shorter month), **how many days before** you want the reminder (0 to 30, 3 to begin with), an optional note, and **Visible to everyone**. A bill with no start month begins in the month you add it, so earlier months are never shown as unpaid. For a **committee** you also give the **start month**, the **number of months** (1 to 60) and, if you like, your **payout month** (it must be inside the committee).

**Mark it paid.** Tap **Paid** on the card. It marks the **oldest unpaid month**, so if you are behind, tap once for each month. Tap a card to open it: it lists each month paid, with the date and who marked it, and **Remove** takes one back if it was a mistake. A month can only be paid once, so a second tap, or a retry after a bad signal, changes nothing.

**Change, pause and delete.** On your own bills, **Change** edits anything (untick **Active** to pause a bill; its payments are kept) and **Delete** asks first and removes the bill with its payment record.

**Who can see and change one.** Like loans: **Visible to everyone: Yes** means everyone signed in sees it and **anyone can mark it Paid** (so whoever pays the electricity can tick it), but **only the person who added it** can change or delete it. **No** means only that person sees it, and anyone else is told "Bill not found". `Settings!B6` (the same switch as for loans) sets what new ones start as.

**Reminders.** Every morning (the same daily job as fund and loan reminders) an email goes to **the person who added it, and only to them** (at their address in `Settings` column I), **once** when the due date comes within the reminder days, **once** on the due day, and **once** when it is 3 days late. Each goes out once for each month. Paid and paused bills are never mentioned, and a committee email also says how many instalments are left and the payout month.

**Coming up.** Below the bills, **Coming up in the next 30 days** lists what is about to happen, soonest first: recurring expenses that have not been added yet this month (and next month's first runs), unpaid bills and committee instalments (a late one is listed too, marked as late), and a total. With the household switch off, you only see recurring expenses that belong to you.

**Limits and notes.** Changing a bill needs the internet (the last list you loaded still shows offline). Up to 300 bills. Names are cut at 60 characters and notes at 200. A bill looks back at most 12 months for unpaid ones. Every change is written to the `Audit` tab.

---

## Moving money between funds

Open **Funds**, choose **Move money between funds** (or tap **Move money** on the all-funds view or on a fund). Pick the fund the money comes **From** and the fund it goes **To**, type the amount, check the date, add a note if you like, and tap **Move the money**. For example, 3,000 from Zakat to Hajj.

- **It is not spending and not new saving.** A transfer is two rows in the `Expenses` tab (one minus in the first fund's category, one plus in the second's) that add up to zero. Reports, the Kakeibo split, *Invested / saved*, allowances and Zakat paid never count it, and both fund balances move at once.
- **No double transfers.** Every transfer has its own id; if the phone retries after a bad connection, the money still moves only once.
- **It needs the internet** (the balance has to be checked), so it is not queued like an expense. If you are offline it says so and nothing is moved.
- **Not enough money:** you cannot move more than the first fund holds.
- **Undo:** the person who made a transfer can undo it from the list on the same screen, as long as the second fund still holds the money. The two rows are removed together.
- **History** and fund statements show the rows marked *Transfer*, without Edit or Delete (a single row cannot be changed on its own). Making and undoing a transfer are written to the `Audit` tab.

---

## Evening reminder

Set **Settings B7** to **Yes** to get an email at about 9pm to anyone who has not logged anything that day (recurring rows and transfers do not count). It is sent once a day, only to people who have an email address in the sheet, and it is off by default. After pasting a new `Code.gs` run **installTriggers** once to add the 9pm job. Mobile apps cannot reliably send timed notifications while closed, so this is an email, not a phone notification.

---

## Personal allowances on the Dashboard

The Dashboard now has a **Personal allowances** table (rows 118 to 127): each person's monthly allowance, what they have spent this month, what is left, and the percentage used (red when over). It uses the same rule as the app: that person's entries, not Savings, not a fixed-cost category, and not in their excluded list (Settings S:U). A small grey helper grid (rows 131 to 138) does the sums. Run **Expense Tracker > Rebuild the dashboard** to add it.

---

## Paste a bank SMS

On the **Add** tab, tap **Paste a bank SMS**, paste the message (or tap **Paste from clipboard**) and tap **Fill the entry**. The app reads the message on the phone, so it works offline, and it fills the amount, date, payment mode, category and remarks. **Nothing is saved until you tap Save**, so you always check it first.

- **Amount:** the amount that was paid. Balances, limits, fees and charges in the same message are skipped. If it cannot find a clear amount it says so and fills nothing; it never guesses.
- **Money received** (credited, refund, cashback) is not filled in, because only spending is logged. One-time-code (OTP) messages are recognised and ignored.
- **Date:** day first (15-DEC-26, 15/12/2026, 2026-12-16). With no date in the message, today is used. A date in the future is ignored.
- **Merchant and reference:** the merchant ("at DARAZ", "to KE Electric") goes into Remarks, with the reference (TID, Trx ID or Ref) as `Merchant · Ref 12345`. If you paste the same message again after saving it, the app warns you (same reference and amount).
- **Payment mode:** JazzCash and Easypaisa give Telecom Wallets; credit card, debit card and ATM, IBFT and Raast give the matching mode from your list. A mode your list does not have is left empty.
- **Category:** a merchant you have logged before (twice or more, the same way voice entry learns) sets the category; otherwise you choose it.

Banks write their messages in many ways, and this was tested on typical Easypaisa, JazzCash and bank formats, not on every bank. If a message from your bank is read wrongly, send me the text (with the numbers changed) and the parser can be taught that format.

---

## Receipt photos

On the **Add** tab, tap **Attach a receipt photo** (the phone offers the camera or your pictures), then save the entry as usual. The picture is shrunk on the phone (longest side 1280, JPEG), kept with the entry in the offline queue, and uploaded **after** the entry has synced, so it also works with no signal.

- **Where it goes:** a Drive folder called **Expense Tracker receipts**, in the Google account that owns the script. Files are private. Each is named with the date, category, amount and entry id. The `Receipts` tab in the sheet lists them.
- **Add later:** in **History**, an entry without a photo has **Add receipt**; one with a photo has **Receipt**, which opens it full size (it is fetched when you open it, not stored on the phone) with **Replace** and **Remove receipt**. Viewing and removing need the internet.
- **One photo per entry.** A new one replaces the old one (the old file goes to the Drive bin).
- **Only the person who made the entry can see or change its photo**, not other family members.
- **Deleting an entry** also moves its photo to the Drive bin.
- **Limits:** JPEG, PNG or WebP, up to 2.5 MB each after shrinking. The weekly sheet backup does **not** include the pictures, which stay in their Drive folder.
- Transfers between funds cannot have a receipt.

---

## Faster big reports (read cache)

The heavy reports (the month and year summaries, the trends, a custom date range and the funds overview) are kept for up to **5 minutes** on the server, separately for each person. A saved entry, an edit, a delete, a fund transfer, a new fund, a payment-mode merge, the recurring run or setup clears them at once, so the numbers you see are never older than your last change made through the app. A report is not kept if it is larger than about 95 KB, and a missing or failing cache simply means the report is worked out again.

**Limit:** a change typed straight into the sheet (not through the app) shows up in these reports within 5 minutes, not at once. Refresh the screen after a manual edit, or wait the 5 minutes. Sign-in tokens are never stored in the cache.

---

## Export and print

Every report can leave the app in three ways: **Print / Save as PDF**, **Download CSV**, and **Share CSV**. Each report ends with these buttons, and History has an **Export entries** panel for any dates.

| Where | What is exported |
|---|---|
| **Reports tab, month** | Summary, Kakeibo split, by category, by week, by day, category limits, personal allowances, funds |
| **Reports tab, This year / Last year** | Summary, the **scorecard** (a row per month), Kakeibo split, top categories, by person, by payment group and mode, funds this year |
| **Funds tab, All funds** | A row per fund (balance, collected, spent, target, progress, still to reach) and the totals |
| **Funds tab, a fund** | The statement: summary, month by month, deposits, spending |
| **Funds tab, Zakat calculator** | The prices, the result, the funds included, the items, the saved records, and the "calculator, not a fatwa" line |
| **Reports tab, Trends** | A column for each month and a total, by category or person, with a note on whether fixed costs are in |
| **Reports tab, Custom range** | Summary and comparison, Kakeibo split, categories, people, payment groups and modes, and the daily or monthly series |
| **The entries behind a category** | One row for each entry in that category and those dates, with totals |
| **Funds tab, Loans** | A summary, every loan you can see, and every repayment |
| **History > Export entries** | One row per entry between two dates: date, time, person, category, type, amount, payment mode, remarks, deposit, with totals |

**Print or Save as PDF.** Tap **Print / Save as PDF**. Chrome's print screen opens with a clean page (the app name, the title, who prepared it and when, then the tables). To keep a **PDF**, choose **Save as PDF** as the printer, then save or share the file. Charts are not included: the tables carry the same figures. In Urdu the page is laid out right to left.

**Download CSV.** Saves a `.csv` file to the phone's Downloads, named for what it is, for example `month-report-october-2026.csv` or `entries-2026-06-01-to-2026-06-15-mine.csv`. It opens in Google Sheets, Excel and similar apps.

- The file starts with a UTF-8 byte order mark, so Excel shows Urdu and emoji correctly.
- Amounts are plain numbers (no `PKR`, no thousands commas), so you can add them up. Money columns are in your currency, shown in the file's notes.
- A report is several small tables one after another, each with a title and a heading row, separated by a blank line.
- **Spreadsheet safety.** Text such as a remark that starts with `=`, `+`, `-` or `@` could be run as a formula by a spreadsheet, so the file puts a quote in front of it. It stays text and shows as typed.

**Share CSV.** On an Android phone that can share files, this opens the Share menu (WhatsApp, email, Drive and so on). The button is only there when the phone supports it. If sharing fails, the file is downloaded instead and it tells you.

**Export entries (History).** Open **Export entries**, choose **From** and **To** (the 1st of this month to today to begin with) and **Whose entries**, then **Print**, **Download CSV** or **Share**.

- **Mine** is your own entries. **Everyone** is the whole household's, and is only offered when `Settings!B5` is **Yes** (see [History](#history-your-entries-and-everyones)); if it is **No** the app asks only for your own.
- Entries come oldest first, with the dates included. At most **5,000** entries are exported at a time: if there are more, the first 5,000 are saved and it tells you to choose a shorter range.
- It needs an internet connection, because the entries come from the sheet. The reports export from what is on screen, so they also work offline.
- The totals at the end give the number of entries, the total of all of them, and the total **excluding Savings entries** (investments and fund payments).

**Privacy.** A CSV or PDF is an ordinary file that leaves the app, so it can be forwarded. Entry exports include **names and remarks**, and the Everyone export includes other people's. Share them only with people who should see them. Nothing is stored on a server: the files are made on the phone.

**What it does not do.** It does not email a PDF from the script, and it does not export charts or the Dashboard tab (the Dashboard is already in the sheet: **File > Download** there).

---

## Personal allowances

A personal allowance is a monthly amount for one person's own spending, such as pocket money for a child or a personal budget for a spouse. It is separate from the household budget and does not change it: the person's entries still count there as usual.

**Setting one up.** In `Settings`, columns **S to U**:

| Column | What to write |
|---|---|
| **S** Person | The person's name, as it appears in the people list (`Settings` columns H and I) |
| **T** Monthly allowance (PKR) | The amount. Leave the row empty for no allowance |
| **U** Not counted: categories | Optional. Categories that do **not** use up the allowance, separated by commas, for example `Groceries, Rent & Bills`. Case and emoji do not matter |

**What counts.** The person's **own entries** in the calendar month, **except** Savings entries (investments and fund payments and deposits), fixed-cost categories (rent and the like), and the categories you list in column U. So if a child logs only their own spending, everything they log counts. If someone logs both household and personal spending, list the household categories in column U.

**Where it shows**

- **Add tab:** a line under the budget banner for **your own** allowance: "Your allowance: PKR 2,700 left of PKR 5,000 this month". It turns amber at your warning level and red when passed. Entries still waiting to sync are counted.
- **While you type:** the preview adds "Allowance after this: PKR 2,200 left of PKR 5,000", or "Over your allowance by PKR 300", when the entry would count.
- **After you save:** the confirmation includes what is left.
- **Reports tab (month):** a **Personal allowances** section with a bar for each person.
- **Emails:** the weekly and monthly summaries list each person's allowance, and flag anyone who is over.

Everyone can see everyone's allowance figures unless `Settings!B5` is **No**; then each phone only sees its own. The allowances are not shown on the Dashboard tab.

---

## Voice entry

Tap **Speak an entry** (the microphone) at the top of the Add form, say the expense, and the form is filled in for you. **It never saves by itself:** it shows "Heard: ..." and you check the fields, change anything, and tap Save as usual.

**What you can say**

| Say | It fills |
|---|---|
| "Spent 450 on groceries from Easypaisa" | Amount 450, the Groceries category, the Telecom Wallets payment mode |
| "5k for school fees", "2 lakh rent", "1.5k snacks" | 5,000, 200,000, 1,500 |
| "Twenty five thousand rupees", "twelve hundred" | 25,000, 1,200 |
| "Yesterday 300 rickshaw", "day before yesterday 90 snacks" | The date as well |
| "پانچ سو روپے راشن" (in Urdu), "paanch sau rupay" (Roman Urdu) | 500 |

- **Amounts:** digits (also Urdu digits), English number words, Urdu number words up to 99 with sau, hazar, lakh and crore, `k`, `lakh` and `million`. A number next to "rupees" is chosen over others. Numbers followed by kg or pm are not taken as the amount if there is another.
- **Category:** found by the words in its name ("groceries" finds Groceries), and by words **you have used before**: if your recent entries often say "petrol" under Transport, saying "petrol" picks Transport. A word is learned once you have used it twice for the same category.
- **Payment mode:** found by words such as cash, easypaisa, jazzcash, ibft, raast, debit, credit, cash on delivery, matched to the mode in your list. "Card" alone is ambiguous, so nothing is chosen.
- **Remarks:** what is left over, without filler words.
- It fills only what it found and leaves the other fields as they were.

**Language.** It listens in the app's language: English (Pakistan) normally, Urdu when the app is in Urdu. To speak the other language, switch the app language first.

**What it needs.** An Android phone with Chrome (or the installed app) and an internet connection. The first time, Chrome asks for **microphone permission**: allow it. If you refused it, allow it for this app in Chrome's site settings. The button is not shown on a phone or browser that cannot do speech recognition.

**About your voice.** The speech is turned into text by **the browser's own speech service, which on Chrome is Google's**: the audio is sent over the internet for that. This app never receives or stores the audio, only the text that comes back, and nothing is sent unless you tap the microphone. If you do not want that, do not use the button: typing works as before.

**Limits.** Recognition is best effort and Urdu is less reliable than English: always read the fields before saving. It does not understand dates other than yesterday and the day before.

---

## Zakat calculator

In the app, open the **Funds** tab and choose **Zakat calculator** at the bottom of the box (or tap the button at the bottom of **All funds**). It works out how much Zakat is due from the figures you enter, using the rules below. It is **a calculator, not a fatwa**: what counts as zakatable, and which debts may be taken off, differs between schools, so every figure is yours to choose. Ask a scholar about anything you are unsure of.

**From your Loans.** If you have open loans (see [Loans and lending](#loans-and-lending)), the item list shows a **From your Loans** block: what is still **owed to you** and what **you owe**, from **your own** loans only (a loan someone else added is never counted in your Zakat, so it is not counted twice). **Add as asset** puts the owed amount into your assets as "Loans I gave (owed to me)", under *Money owed to you*; **Add as debt** puts what you owe into your debts as "Loans I took (I owe)". Nothing is added until you tap, tapping again updates the same line, and you still tap **Save** to keep it. Whether a loan counts, and how, differs between schools and cases (for example a loan you do not expect back), so edit or delete the line as you decide.

**The rules it uses**

- Zakat is **2.5%** (one fortieth) of your **net wealth**, once that wealth reaches the **nisab** and has been held for a lunar year.
- The nisab is **87.48 g of gold** (7.5 tola) or **612.36 g of silver** (52.5 tola), at the price per gram that you enter. Which one to use is **your choice**: many use silver when wealth is mixed (cash, business, savings) and gold when everything is in gold. The calculator also tells you what the other standard would give, when the answer differs.
- **Net wealth** = what you own (gold, silver, cash and bank, business, investments, money owed to you, other, and the funds you tick) minus debts due now.
- When the nisab is reached, Zakat is due on the **whole** net wealth, not only the part above the nisab. It is rounded **up** to the rupee.
- Zakat you have **already paid** is taken off: what you paid out of the Zakat fund since a date you choose, plus anything you add under **Paid elsewhere**.

**What you enter**

| Section | What it is |
|---|---|
| **Prices and nisab** | The nisab standard, the price of silver and of gold per gram, and your **Zakat date**. Prices change every day and the app does not look them up: enter today's. A price per tola divided by 11.664 gives the price per gram. |
| **What you own** | Grams of gold and of silver. Your **funds**: tick the ones to include. The **Zakat fund is left out at first**, because money already set aside to pay Zakat is not wealth you are still to pay on; tick it if your scholar says otherwise. |
| **Other things you own** | Items you add: cash and bank, business, investments, money owed to you, other. Each has a description and an amount. |
| **What you owe** | Debts due now, added the same way. Whether and which debts may be taken off is a matter for your scholar. |
| **Zakat already paid** | The date to count payments from (a year ago to begin with), what has been paid from the Zakat fund since then, and **Paid elsewhere**. |

The **Result** box updates as you type, before you save: gold and silver values, funds, total owned, debts, net wealth, the nisab, then **Zakat due**, **Paid so far** and **Still to pay**. If the price needed for the chosen standard is missing, it asks for it and does not guess a nisab.

**Saving and keeping records**

- **Save** keeps the figures in the sheet's `Zakat` tab, so everyone in the family sees the same ones. Saving needs an internet connection; the calculator opens offline from what was saved on the phone, marked "Last loaded numbers".
- **Save this year's record** adds a line to the saved records (Zakat date, net wealth, nisab, standard, Zakat due, paid, who saved it). A record for the same Zakat date is replaced, so you can refine it before the date. The newest 60 are kept.
- **Set the Zakat fund target** (needs a Zakat date in the future) sets the Zakat fund's target to **what is still to pay**, with that date, after you confirm. It also makes the fund **count its balance** (see [Fund targets and reminders](#fund-targets-and-reminders)), so the fund's progress shows how much of the Zakat still to be paid is already set aside, and the reminders start again for the new target.
- **Pay Zakat** opens the payment form with the Zakat fund chosen.

**Zakat in Pakistan.** Banks deduct Zakat at source from savings accounts on the 1st of Ramadan unless you have filed an exemption declaration. If a bank deducted yours, add the amount under **Paid elsewhere**. The nisab the government announces for that deduction is a different figure from the one worked out here.

**What it does not do.** It does not look up prices, track the lunar year for each asset separately, or decide what is zakatable: you choose the Zakat date and the items. It does not replace asking a scholar.

**The `Zakat` tab.** Made the first time the calculator is used. You can edit it in the sheet as well as in the app.

| Where | What |
|---|---|
| `B4` to `B13` | Nisab standard (`silver` or `gold`), gold price, silver price, gold grams, silver grams, Zakat date, count payments since, Zakat fund (name), paid elsewhere, funds left out (names, comma separated) |
| `A16:G115` | The items: ID, Asset or Debt, group, description, amount, notes, who last saved it (up to 100) |
| `J16:Q75` | The saved records (up to 60) |

**Links.** `#zakat-calculator` opens the calculator. `#zakat` still opens the payment form with the Zakat fund chosen: it is the **Pay Zakat** home-screen shortcut.

---

## Payment mode groups

**Dashboard table.** The *Payment group* table on the Dashboard adds up this month's spending for each group. Each payment mode is worked out on its own row in a small helper table at the bottom of the Dashboard (rows 75 to 115, grey text), and a group is the sum of its modes. Anything not in a group, or paid with a name that is not in your payment list (for example *Easypaisa* when your list says *Telecom Wallets*), goes into the last row, *Other*, and a red note under it names those modes. After pasting a new `Code.gs`, choose **Expense Tracker > Rebuild the dashboard** to refresh it.

Payment modes are kept in **groups**, in `Settings`: column **J** is the mode and column **K** is its group.

| Group | Modes |
|---|---|
| **Cash & Over-the-Counter** | Physical Cash (PKR), Cash on Delivery (COD), Agent / OTC Deposits |
| **Cards** | Debit Cards, Credit Cards, Prepaid / Virtual Cards |
| **Bank Transfers & Rails** | Raast (P2P & P2M), IBFT, RTGS (PRISM), Cheques & Pay Orders |
| **Mobile Wallets & EMIs** | Telecom Wallets, Electronic Money Institutions (EMIs), Tap-to-Pay / X-Pay |
| **Billing & E-Commerce** | 1Bill / Kuickpay, Payment Gateways, Buy Now, Pay Later (BNPL) |
| **International & Remittances** | Cross-Border Transfers, Freelancer / Export Gateways |

Each mode has a short note about what it is used for (for example that IBFT is 1LINK's 24/7 inter-bank transfer). In the sheet the note is a **cell note** on the mode: hover over the cell to read it.

**Where you see the groups**

- **In the app:** the payment mode box is split under the group headings. When you choose a mode, its note appears under the box. If the script is older and sends only a plain list, the box is an ordinary list and everything still works.
- **In the Dashboard:** the payment table is now **by group**: the first seven groups in `Settings` column K, then a last row, **Other (no group, or not in the list)**, for everything those rows did not pick up, with a chart. If that row is not zero, a red note under the table names the payment modes in that month's entries that are not in your list, and says which menu item fixes it.
- **In the year report:** **By payment group** (each group's total) comes before **By payment mode**.

**Changing the list.** Edit `Settings` columns J and K: add a mode, rename one, or move it to another group by changing its group name. Groups appear in the order they first appear in the list, so keep the modes of a group together. A mode with an empty group goes under **Other**. A mode must be in the list to be offered in the app, and a payment mode that is not in the list is saved as `Other`.

### Loading the grouped list on a sheet that already has entries

New sheets start with the grouped list. If your sheet already has its own list, load the grouped one once:

1. In the sheet use **Expense Tracker > Load the grouped payment modes** and answer **Yes**.
2. The 18 modes and their groups replace the list in `Settings`. **Nothing is lost:** any payment mode that your entries, your recurring rows or your old list still use, and that is not in the new list, is kept under a group called **Older names** (for example `Cash` or `Bank Transfer`). Old entries stay valid and can still be edited. The message tells you which names were kept.
3. Your entries are never changed by this step.

### Fixing older names in one step

Entries made before the grouped list used plain names such as `Cash`, `Easypaisa` or `Bank Transfer`. If those names are not in your list, the reports cannot put them in a group: the Dashboard shows 0 for the groups and everything lands in the last row. To fix them all at once:

1. Make a backup first: **Expense Tracker > Back up now**.
2. Use **Expense Tracker > Fix older payment names**. It lists every older name your entries and recurring rows still use, and the mode in your list it most likely means, for example `Cash` becomes `Physical Cash (PKR)` (4 entries), `Easypaisa` and `JazzCash` become `Telecom Wallets`, `Bank Transfer` becomes `IBFT`. It also lists the names it could not match, and leaves those alone.
3. Read the list and answer **Yes** to change them. This cannot be undone.
4. Rebuild the Dashboard (**Expense Tracker > Rebuild the dashboard**) or change its month, so it shows the new totals.

Its guesses are only used when the mode is in your list, and a guess is a guess: `Bank Transfer` could be IBFT, Raast or RTGS. If you disagree, answer **No** and use **Merge an older payment mode** instead, which does one name at a time and lets you choose the mode.

The [Check connection](#check-connection) screen also warns when entries use a payment mode that is not in your list, naming up to five.

### Folding an older name into a new mode

To stop an older name splitting your reports, **merge** it into the matching new mode:

1. Make a backup first: **Expense Tracker > Back up now**.
2. Use **Expense Tracker > Merge an older payment mode**. It asks which older mode to replace (for example `Cash`), then which mode from your list should replace it (for example `Physical Cash (PKR)`), and asks you to confirm.
3. Every entry and recurring row that says the older name is changed to the new one, and the older name is taken out of the list. This cannot be undone.

Do this for each older name you want to retire. The older names are harmless if you leave them.

---

## Check connection

If something does not work, tap **Check connection** at the bottom of any screen. It is there on the first-time setup, sign-in and lock screens too, so you can use it even when the app cannot connect. It runs these steps in order and marks each one:

| Step | What it tests |
|---|---|
| **This app** | The app version. |
| **Your link** | That the link is a web app address: it must start with `https://script.google.com/macros/s/` and end with `/exec` (not `/dev`, and not the editor address). |
| **Internet** | That the phone is online. |
| **Google script** | That your script answers. |
| **Script version** | That the script is at least as new as the app. An old deployment is a common cause of odd errors. |
| **Sign-in** | That the script accepts this phone. |
| **Scheduled jobs** | That the five scheduled jobs are installed (recurring entries, fund reminders, weekly email, monthly email, weekly backup). Missing ones are named. |
| **Backup** | When the last backup ran, and whether it worked. |
| **Email** | How many emails the script can still send today (Google allows about 100 a day). |
| **Sheet tabs** | That every tab is in the sheet. |
| **Payment modes** | That every payment mode used in your entries is in your list. If not, it counts the entries and names up to five modes, and says to use **Fix older payment names**. |
| **Waiting entries** | How many entries are waiting to sync, and how many were refused. |

A tick means fine, **!** means look at it, a cross means a problem, and a dash means skipped because an earlier step failed. Start with the first cross.

**Copy this report** copies the results as text you can paste into a message. The script's id and your sign-in key are left out of it. If the phone does not allow copying, the text appears in a box: press and hold to copy it.

### "Could not reach your Google script": what to do

| The check says | What it means and what to do |
|---|---|
| **Your link** has a cross | The link is wrong. In Apps Script run `showLinks()` and open the personal link again. |
| **Internet** has a cross | The phone is offline. Connect to Wi-Fi or mobile data. |
| **Google script**: "could not be reached" | The usual cause is the access setting. In Apps Script: **Deploy > Manage deployments > pencil**, set **Who has access** to **Anyone**, then **New version > Deploy**. |
| **Google script**: "a web page instead of data" | Google is showing a sign-in or permission page. Set access to **Anyone** as above. If you just updated `Code.gs`, run `installTriggers` once in the Apps Script editor and approve the permissions, then deploy a new version. |
| **Script version** has a cross | The deployed script is older than the app. Paste the latest `Code.gs`, then **Deploy > Manage deployments > pencil > New version > Deploy**. |
| **Sign-in** has a cross | The script no longer accepts this phone (for example it was revoked). Open the app and sign in again. |

---

## Offline behaviour

- The app opens with no internet from a saved copy, using the lists from the last time it was online. After the first sign-in it needs internet only to sync, to load History and Reflect numbers, and to change entries already in the sheet.
- Saving works offline. Each entry keeps the date and time you made it, even if it syncs hours later.
- Waiting entries are sent: when the app opens, when the connection returns, every 30 seconds while the app is open, on **Sync now**, and by Android in the background (Chrome Background Sync) even if the app is closed.
- Each entry has a unique ID, so retries never create duplicates.
- Entries Google rejects permanently (bad amount, date, time) are flagged and can be corrected or deleted. Temporary server problems keep the entry queued.
- If a phone is signed out (revoked, or too many wrong PINs), unsent entries stay safe and go through after signing in again.
- The first use needs internet, to sign in and to load your categories.

---

## Customising

| To change | Do this |
|---|---|
| Categories, types, fixed flag | `Settings` columns D, E, F. They appear in the app the next time it is online. The dashboard shows the first 20 categories. |
| People and emails | `Settings` columns H and I. Run `showLinks()` for new links |
| Summary email | `Settings!B2` |
| Payment modes and their groups | `Settings` columns J (mode) and K (group). See [Payment mode groups](#payment-mode-groups) |
| Currency label | `Settings!B3`, then run `buildDashboard()` |
| Budget warning level | `Settings!B4` (percentage of the allowance used, 50 to 99, default 80). It is also the level at which a category limit starts to warn |
| Category limits | `Settings` column G, on the category's row. Leave empty for no limit |
| Language | The **اردو / English** link at the bottom of the app. Wording: `i18n.js` |
| Home-screen shortcuts | `shortcuts` in `manifest.webmanifest` (Android shows at most four) |
| Funds | **Expense Tracker > Add a fund...**, or `Settings` columns L:M (name and category), up to 8 |
| Fund targets | `Settings` columns N (amount) and O (date), next to each fund. The reminder days (90, 30, 7 and 0) are `FUND_MILESTONES` in `Code.gs` |
| Plan months | Add rows to `Plan` (up to 36 months) |
| When emails and recurring run | Edit the hours in `installTriggers()` and run it again |
| How long until the PIN is asked again | `LOCK_SECONDS` at the top of `Code.gs` |

---

## Updating

**Backend (`Code.gs`):** paste the new code, save, then **Deploy > Manage deployments > pencil > New version > Deploy**. If the dashboard changed, run `buildDashboard()`. If new tabs or columns were added, run `setup()` again (safe to re-run).

**App files (GitHub):** upload the changed files to your repository (**Add file > Upload files**), replacing the old ones. If you changed any app file, also raise the version in `sw.js` (for example `expense-app-v20` becomes `v21`) so phones fetch the new copy. Each phone updates the next time you open the app with internet. Close and reopen the app once more if the old version still shows.

---

## Troubleshooting

| Problem or message | Cause and fix |
|---|---|
| **"Google hasn't verified this app"** while running a function | Normal for your own script. Click **Advanced > Go to (project) (unsafe) > Allow**. |
| **No code email arrives** | Check the spam folder. Check the person's email in `Settings` column I. Run `sendTestEmail` to confirm sending works and that you approved the email permission. |
| **"That code is not correct or has expired"** | Codes last 10 minutes and work once. Request a new one. |
| **"Too many requests"** | Three codes per 10 minutes is the limit. Wait and try again. |
| **"Too many wrong attempts. Ask for a new code."** | Five wrong tries cancel a code. Request a new one. |
| **"This phone needs to sign in again"** | The phone was revoked, or signed out after wrong PINs. Request an email code. Unsent entries are kept. |
| **"Google sent a web page instead of data"** | The live script is an old version. **Deploy > Manage deployments > pencil > New version > Deploy**, and set access to **Anyone**. |
| **"Could not reach your Google script"** | Tap **Check connection** at the bottom of the app: it tests each step and says what to fix. See [Check connection](#check-connection). The usual causes are a link that does not end in `/exec`, access not set to Anyone, or an old deployment. |
| Entries stay "waiting to sync" | Open the app with internet and tap **Sync now**. Read the status line for the reason. |
| **"Not saved: Invalid amount / date / time"** | The entry was rejected. Delete it from the waiting list and enter it again. |
| **"Connect to the internet to change saved entries"** | Editing or deleting an entry already in the sheet needs a connection. |
| **"Not your entry"** | You can only change your own entries. |
| No amber or red warning | The `Plan` tab needs income for the month, since the allowance comes from it. The warning level is `Settings!B4`. |
| The Reports tab says "Connect to the internet" | That month has not been opened online yet. Open it once with internet and it is kept. |
| The long-press shortcuts are missing or old | Android refreshes them on its own schedule (up to a day). Reinstalling the app updates them at once. Only four are shown. |
| No fund reminder emails | Both a target amount and a target date are needed, the fund must not be reached or long past, an address must be in `Settings!B2`, and `installTriggers` must have been run. An on-track fund is only emailed in its last week. |
| A fund shows "behind" although I have paid part of it | Check what its target counts (`Settings` column Q). With **Balance**, paying money out lowers the progress. Choose **Collected** if the payment was part of reaching the target. |
| The progress did not drop when I paid money out | That is intended for a fund whose target counts **Collected**. Choose **Balance** in column Q if you want payments to lower it. |
| The Dashboard's "Needed / month" and the app differ | Both use column Q. Make sure the Dashboard month in `B3` is the current one: the Dashboard works from the month you choose, the app from today. |
| The fund banner keeps coming back | **Hide for today** hides it for one day. Clear the target in `Settings` (or set the next date) to stop it. |
| The **Expense Tracker** menu is missing | Reload the sheet page, or run `onOpen` once in Apps Script. The menu is created when the sheet opens. |
| "There are already 8 funds" | That is the limit. Clear a fund's row in `Settings` columns L to P to free a slot. |
| A new fund shows in the sheet but not in the app | Open the app while online so it can fetch the list, or tap **Sync now**. |
| A fund's payments do not change its balance | The payment was logged under a different category. The ledger only counts the fund's own category (Settings column M). |
| "Set-asides are more than the savings goal" in the Plan | The fund columns add up to more than the Savings goal for that month. Raise the goal or lower a set-aside. |
| No **Turn on fingerprint** option | The phone or browser does not support it, or no fingerprint (or screen lock) is set up in Android. Use Chrome on a phone with a fingerprint sensor, and add a fingerprint in Android's settings. |
| Fingerprint stopped working after a PIN reset | Resetting the PIN switches the fingerprint off. Unlock and turn it on again. |
| A category limit shows nothing | The limit goes in `Settings` column G on that category's row, as a number above 0. The app picks it up the next time it is online. |
| A limit looks too low | Only the calendar month counts, and entries of type Savings do not. Entries still waiting to sync are included in the app. |
| The app shows English words in Urdu mode | Those words come from your sheet (category names and so on) or from the emails. The app's own text is all in `i18n.js`. If a word is missing there, the app shows the English for it. |
| The app will not start after updating | A new app file was not uploaded to GitHub (`i18n.js` since 2.4, `voice.js` since 2.14, `export.js` since 2.15). Upload all ten files. |
| The Funds tab says "Fund not found" | The fund was renamed or removed in `Settings` columns L to Q. Open the app online so it fetches the current list. |
| The Funds tab shows "Connect to the internet" | You have not opened that fund online yet. Open it once with internet and it is kept. |
| The totals are smaller than the lists on the Funds tab | Entries dated before the first month on the Plan tab are listed in grey and not counted: the opening balance already covers them. |
| A monthly collection shows under **Spending** | Only entries made by the Recurring tab are deposits (Device Name `Recurring`). An entry typed by hand, or one made in the app, is spending. Set the Device Name cell to `Recurring`, or use a Recurring row. |
| This month's deposit is not there yet | The Recurring entry is added on its day of the month. Until then the Plan's set-aside (if any) is counted for the month, and the deposit replaces it when it arrives. |
| The Funds tab is empty or shows an error after updating | Run `setup()` once so the `Funds` tab gets the deposits columns, then reopen the tab. |
| "Not saved: Invalid deposit" | A deposit can only go to a fund's own category. Open it from the fund's **Deposit to this fund** button, which chooses the right category. Delete the entry from the waiting list and enter it again. |
| A deposit shows as spending | Check the entry in `Expenses`: its **Fund Action** (column L) must say `Deposit`, or its Device Name must be `Recurring`. After an upgrade, run `setup()` so the `Funds` tab counts the new column. |
| The year report shows "-" for income and left in some months | Those months have no Plan with income. Add a row for the month on the `Plan` tab (a month without a row uses the row above it). Spending is still counted. |
| The year report is empty | There are no entries for that year, or the app has not been online since the year changed. Open the Reports tab online once. |
| The scorecard shows a red *Spent* | That month's spending went past its allowance (free to spend) on the Plan. |
| The tab still says "Month" | The app files were not updated. Upload all four changed files, then open the app online and reopen it once. |
| The Funds tab opens on "All funds" and I want one fund | Pick the fund in the box at the top, or tap its card. |
| The app stopped working right after I updated `Code.gs` | The new permission was not approved. Run `installTriggers` once in the Apps Script editor and allow it, then **Deploy > Manage deployments > pencil > New version > Deploy**. |
| Google asks to "see, edit, create and delete all of your Google Drive files" | That is how Google words the permission for backups. The script only copies this sheet and manages its own backup folder. See [Backups](#backups). |
| The backup failed | The Audit tab and an email give the reason. Run **Expense Tracker > Back up now** to try again. If it says access is needed, run `installTriggers` once in the editor and allow Drive. |
| **Check connection** says the script is older than the app | The deployed script is not the latest. Paste the latest `Code.gs`, then deploy a **New version**. |
| The payment mode box has no groups | Either the script has not been updated (deploy a **New version**; **Check connection** shows the script version) or the group column is empty. Use **Expense Tracker > Load the grouped payment modes**, or fill `Settings` column K. |
| My old payment mode is under "Older names" | That is where modes that entries still use are kept when the grouped list is loaded. Use **Merge an older payment mode** to fold it into a new mode, or leave it. |
| A payment shows as `Other` | The mode you chose is not in `Settings` column J, so it was saved as `Other`. Add it to the list. |
| The Dashboard's payment table shows 0 for the groups and everything in the last row | The entries in that month use payment names that are **not in your list** (for example `Cash` from before the grouped list). A red note under the table names them. Use **Expense Tracker > Fix older payment names**, then change the Dashboard month or rebuild it. See [Payment mode groups](#payment-mode-groups). |
| The Dashboard's last payment row shows `#ERROR!` instead of its label | That was a fault in version 2.12. Update to 2.13, then run **Expense Tracker > Rebuild the dashboard**: the Dashboard is made of formulas stored in the sheet, so it does not change until you rebuild it. |
| A group in the Dashboard's payment table is missing | The table shows the first seven groups in `Settings` column K. Give every mode a group, or keep to seven groups. |
| The Zakat calculator asks for a price | The nisab needs the price per gram of the metal for the standard you chose. Enter it, or switch the standard. |
| My result differs from another calculator or my scholar | The usual reasons are the nisab standard (silver or gold), what is counted (jewellery, shares, the Zakat fund, money owed to you) and which debts are taken off. Each of these is a figure or a choice you make here. |
| Saving the calculator says "Connect to the internet" | Saving writes to the sheet, so it needs a connection. Your figures stay on screen until you save. |
| The calculator has no "Set the Zakat fund target" button | There is no Zakat fund. Add a fund called Zakat (**Expense Tracker > Add a fund**), or type an existing fund's name in `Zakat!B11`. |
| "Choose a Zakat date in the future first" | The target needs a date to aim for. Set the Zakat date to the next time your wealth is assessed. |
| History has no "Everyone" choice | Everyone's entries are switched off (`Settings!B5` is **No**), or the script is older than 2.14 (deploy a **New version**; **Check connection** shows the script version). |
| "Showing everyone's entries is switched off in your sheet" | `Settings!B5` says No. Set it to Yes to show them again. |
| There is no allowance banner | Your name has no allowance in `Settings` columns S to T, or the name there does not match yours. Check the spelling against the people list. |
| An entry does not use up the allowance | By design: Savings entries, fixed-cost categories and the categories in column U do not count, and only the person's own entries do. |
| The microphone button is missing | The phone or browser cannot do speech recognition (use Chrome on Android), or `voice.js` was not uploaded with the other app files. |
| The microphone says it is blocked | Allow the microphone for this app in Chrome's site settings. |
| "Voice entry needs an internet connection" | Chrome sends the speech to an online service. Connect and try again, or type the entry. |
| It picked the wrong category by voice | It learns your words from your recent entries once you have used a word twice for a category. Check the fields before saving; they are suggestions. |
| The category bars do not open entries | The app files are older than 2.17: upload all ten and reopen the app online. |
| "Bill not found" / "Only the person who added a bill can change it" | A private bill is only seen by the person who added it; a shared one can be marked Paid by anyone but changed only by its owner. |
| A bill shows months unpaid that I already paid | Tap **Paid** once for each month, or open the card; **Paid** marks the oldest unpaid month first. A bill only looks back 12 months, or to its start month. |
| No bill reminder email arrived | The person who added it needs an email address in `Settings` column I, the bill must be active and unpaid, and the daily job (`checkFundReminders`) must be installed. The email goes once when it comes within the reminder days, once on the due day and once 3 days late. |
| "A new version of the app is ready" | A newer copy of the app has been installed in the background. Tap **Reload** when you are not in the middle of an entry. |
| `#NAME?` in the Dashboard's Kakeibo split | Run **Expense Tracker > Rebuild the dashboard** after pasting the 2.18 `Code.gs`. If it stays, click the cell and tell me what it contains. |
| "Not your loan" | Only the person who added a loan can repay, edit or delete it. Others can read it if it is shared. |
| A loan is missing | If it was added as private, only the person who added it can see it. Check `Settings!B6` for the default. |
| No loan reminder email arrived | The loan needs a **due date**, the person who added it needs an email address in `Settings` column I, and the daily job (`checkFundReminders`) must be installed (**Check connection** shows it). Each reminder goes out once. |
| "Choose a range of up to 5 years" | A Custom range is at most about 5 years. |
| Trends by person shows only me | `Settings!B5` is **No**, so each person sees only their own. |
| There are no export buttons under a report | The report has not loaded yet (open it online once), or `export.js` was not uploaded with the other app files. |
| There is no **Share CSV** button | The phone or browser cannot share files. Use **Download CSV** and share the file from your Files or Downloads app. |
| Print opens but I get a printer list, not a PDF | In Chrome's print screen choose **Save as PDF** as the printer. |
| The CSV shows strange characters in Excel | Open it with **Data > From Text/CSV** and choose UTF-8, or open it in Google Sheets, which reads it correctly. |
| "More than 5000 entries in that range" | One export holds at most 5,000 entries. Choose a shorter range and export in parts. |
| "Connect to the internet to export entries" | The entries come from the sheet. The reports export offline from what is on screen, but the History export needs a connection. |
| An entry is missing from History | Only your own entries with an ID appear, and only the latest 40. |
| No budget banner | The `Plan` tab has no income for the current month. |
| Recurring expense was not added | `Active` must be `Yes`, the start month must have begun, and `installTriggers` must have been run. Check the day of month. |
| No weekly email | Run `installTriggers`, check `Settings!B2`, and check the script's time zone in **Project Settings**. |
| `#NAME?` or blank cells on the dashboard | Run `buildDashboard()`. |
| Wrong day on some entries | Set the spreadsheet time zone (**File > Settings**). |
| GitHub page shows 404 | The files are inside a folder. `index.html` must be at the top level of the repository. |
| "Install app" is not offered | Use Chrome, open the hosted address, and use the ⋮ menu > **Install app** or **Add to Home screen**. |
| App does not show new changes | Raise the `CACHE` version in `sw.js`, upload it, then open the app online and reopen it once. |

---

## Limits and known limitations

| Item | Limit |
|---|---|
| Platform | Android with Chrome. iPhone is not supported by this version. |
| Dashboard category rows | 20 |
| People on the dashboard | 8 (sign-in works for up to 19 names) |
| Payment modes | 39 (`Settings` rows 2 to 40), in any number of groups. The Dashboard table shows the first 7 groups and puts everything else in its last row, "Other (no group, or not in the list)" |
| Funds | 8 (Zakat and Qurbani to start with) |
| Plan months | 36 rows; the `Funds` ledger covers 36 months from the first Plan month |
| History | Your latest 40 entries that have an ID |
| Recurring rows | up to 199 |
| Emails | About 100 per day on a personal Google account |
| Category limits | One monthly limit per category, on the 39 category rows. The Dashboard table shows the first 20 |
| Languages | English and Urdu |
| Export | At most 5,000 entries in one History export |
| Category entries | The newest 300 are listed |
| Custom range | About 5 years |
| Trends | 3, 6, 12 or 24 months |
| Loans | Up to 2,000 |
| Personal allowances | Up to 8 people (`Settings` rows 2 to 9, columns S to U) |
| Everyone's entries | 30 at a time, as many pages as there are entries |
| Zakat calculator | Up to 100 items and 60 saved records |
| Backups | The newest 8 copies of the sheet are kept in Drive, so they use about 8 times the sheet's size |

Other things to know:

- **One-way sync.** Phones send entries to the sheet. The app does not show other people's expenses, only the household budget figures.
- **Background sync** depends on Android and Chrome. Battery savers can delay it. Opening the app always syncs.
- **The PIN and the fingerprint are convenience locks**, not a defence against someone with full control of the phone (see [Sign-in, PIN and privacy](#sign-in-pin-and-privacy)). The fingerprint check is done by the phone for the app and is not verified on a server.
- **Urdu covers the app only.** The emails, the Dashboard and your sheet's own wording stay as they are.
- **Editing the sheet by hand is fine** (change or delete rows), and the Plan, Funds and dashboard update automatically. Rows typed by hand have no ID, so they cannot be edited from the app.
- The app depends on Google allowing a web page to read your script's reply. If a browser change ever blocks it, the app shows "Could not reach your Google script".
- Deleting or renaming the tabs breaks the script. Run `setup()` to recreate missing ones.

---

## API reference

For developers. Everything except the health check is a `POST` to the `/exec` address with a JSON body sent as `text/plain` (this avoids a browser pre-check that Google does not answer). Include `"action"` and, after sign-in, `"token"`.

**Health check:** `GET <exec>?ping=1` returns `{"ok":true,"message":"Expense tracker is running","version":"2.21"}`. It is open to anyone with the link and says nothing private. The app compares the version with the one it needs.

| action | token needed | Fields | Reply |
|---|---|---|---|
| `otp_request` | no | `person` | `{"ok":true}` (the same reply whether or not the person exists) |
| `otp_verify` | no | `person`, `code`, `deviceId`, `label` | `{"ok":true,"token":"...","person":"Ali"}` |
| `config` | yes | none | currency, categories, types, fixed list, `payments` (the payment mode names, in group order), `paymentGroups` (`[{group, modes:[{name, note}]}]`), `funds`, `fundTargets`, `warnAt`, `lockSeconds`, `budget` (including `weekAllowance` and `limits`) |
| `save` (default) | yes | `amount`, `category`, `type`, `payment`, `remarks`, `device`, `date`, `time`, `id`, and optionally `fundAction` | `{"ok":true,"type":...,"fixed":...,"saving":...,"deposit":...,"fund":...,"budget":{...}}`. With `fundAction: "deposit"` the entry is a deposit to a fund: the category must be a fund's own category (otherwise `Invalid deposit`) and the type becomes Savings |
| `recent` | yes | none | Your own latest entries |
| `update` | yes | `id` plus the `save` fields | `{"ok":true,"budget":{...}}` |
| `delete` | yes | `id` | `{"ok":true,"budget":{...}}` |
| `health` | yes | none | `{"ok":true,"version":...,"tz":...,"triggers":{runRecurring, checkFundReminders, sendWeeklySummary, sendMonthlySummary, runBackup: true/false},"emailQuota":n,"lastBackup":{at, ok, name or error}|null,"missingTabs":[...],"expenseRows":n,"payments":{"entriesNotInList":n,"modes":[...]}}`: used by the Check connection screen. Nothing personal in it |
| `funds_overview` | yes | none | `{"ok":true,"funds":[...],"totals":{...}}`: for every fund its balance, collected and spent to date, this month's collection and spending, and its target status. `totals` has the combined balance, targets, amount still to reach and the number behind |
| `fund_statement` | yes | `fund` (the fund's name) | `{"ok":true,"v":2,"fund":{...},"months":[...],"deposits":[...],"dispersals":[...],...}`. `fund` has the opening balance, `collectedToDate`, `spentToDate`, balance and the target details. `months` lists the ledger months up to today (collected, spent, deposits, balance). `deposits` are entries whose Device Name is `Recurring`; `dispersals` are all others in the fund's category. Each list holds up to 100 entries from any person, newest first, with a `counted` flag, plus `depositCount`, `depositTotal`, `dispersalCount`, `dispersalTotal` and `earlierCount` |
| `zakat_get` | yes | none | The calculator's saved figures and items, `loans` (`owedToYou`, `youOwe`, `count`: your own open loans), the funds' balances, the result, Zakat paid from the Zakat fund and the saved records |
| `zakat_save` | yes | `settings`, `items` | Saves the whole calculator (refuses a bad number, date, standard, fund or item, and changes nothing) and returns what `zakat_get` returns |
| `zakat_paid` | yes | `fund`, `from` | `{"ok":true,"paid":n}`: what was paid out of the fund from that date (spending only, never deposits) |
| `zakat_snapshot` | yes | none | Saves this year's record and returns the saved records |
| `zakat_apply_target` | yes | `date` | Sets the Zakat fund's target to what is still to pay, with that date, and makes the fund count its balance |
| `year_report` | yes | `year` (default: this year) | `{"ok":true,"year":...,"months":[...],"totals":{...},"byType":{...},"categories":[...],"people":[...],"payments":[...],"biggest":{...},"funds":[...],"prev":{...}}`. `months` is the scorecard: for each month up to today its income, goal, allowance, spent, fixed costs, savings, left, variance, whether the goal was met and the savings rate |
| `summary` | yes | `period` (`week` or `month`), `date`, optional `detail: true` | `{"ok":true,"stats":{...},"prev":{...}}`. With `detail`, `stats` also has `byCategory`, `daily` and (for months) `weeks`, and the reply includes fund balances in `funds` the fund targets in `targets`, and the category limits in `limits`. |
| `bills_list` | yes | none | `{"ok":true,"bills":[...],"totals":{overdue,dueSoon,unpaidAmount,count},"today":...}`: the bills and committees you can see, each with its status, next due month and date, unpaid months, payments and (committees) `paidCount`, `left`, `leftTotal`, `payoutIn` |
| `bill_save` | yes | `kind` (`bill`/`committee`), `name`, `amount`, `dueDay`, `remind`, `start`, `months`, `payout`, `notes`, `shared`, `active`; `id` to change one of yours, `cid` (a client id) for a new one | The bill and the totals. The same `cid` again returns the existing bill with `"duplicate":true` and adds nothing |
| `bill_pay` | yes | `id`, optional `month` (`YYYY-MM`, default the oldest unpaid), `date`, `amount` | The bill. One payment for each bill and month; a repeat returns `"duplicate":true` |
| `bill_unpay` | yes | `id` (the payment's id) | The bill |
| `bill_delete` | yes | `id` | `{"ok":true,"deleted":id,...}`; removes its payments too |
| `upcoming` | yes | none | `{"ok":true,"items":[{type:"recurring"|"bill"|"committee",name,amount,due,daysToDue,...}],"total":n,"horizon":30}` |
| `reflections_list` | yes | none | `{"ok":true,"items":[{date,kind,label,q1,q2,q3,numbers}]}`: your own, newest first, the last 36 |
| `reflect` | yes | `kind` (`Weekly`/`Monthly`), `date`, `q1`, `q2`, `q3`, `id` | `{"ok":true}` |

- `date` accepts `YYYY-MM-DD` or `DD/MM/YYYY`; `time` is `HH:mm`. Both default to now.
- `year_report` includes `payGroups` (the year's spending added up by payment group) next to `payments` (by mode).
- `loans_list` returns the loans you can see (each with `repaid`, `outstanding`, `status`, `daysToDue`, `mine` and its `payments`), `totals` and `defaultShared`. `loan_save` adds a loan, or changes one of yours when `id` is given (`direction` `lent` or `borrowed`, `person`, `amount`, `date`, `due`, `notes`, `shared`). `loan_repay` (`id`, `amount`, `date`, `note`) cannot be more than is outstanding. `loan_delete` and `loan_payment_delete` take an `id`. Only the owner can change a loan, and a private loan answers `Loan not found` to anyone else.
- `range_report` takes `from` and `to` (up to about 5 years) and returns the stats, split, categories, people, payment groups, a daily or monthly `series`, the biggest expense and the period before (`prev`). `category_entries` takes `category`, `from`, `to` and `scope` and returns the entries (newest first, at most 300, with `count`, `total` and `truncated`; `limitedToMine` when `Settings!B5` is No). `trends` takes `by` (`category` or `person`), `months` (3 to 24) and `includeFixed`, and returns a row for each category or person (the top 8 and `Other`).
- `export_entries` takes `from`, `to` (inclusive dates) and `scope` (`mine` or `all`) and returns the entries between them, oldest first, with `total`, `truncated` (true when there were more than `limit`, 5,000) and `limit`. `all` answers `Household history is off` when `Settings!B5` is No. The reports are exported by the app from the data it already holds.
- `household` takes `offset`, `limit` (1 to 60, 30 by default) and `person`, and returns everyone's entries newest first with `total`, `hasMore` and `people`. Each entry has a `mine` flag. It answers `Household history is off` when `Settings!B5` is No.
- `budget.allowances` (in `config`, `save`, `update` and `delete` replies) and `allowances` (in the month `summary` with `detail`) list `{person, allowance, spent, left, pct, excluded}` for each person with an allowance. When `Settings!B5` is No a phone only receives its own person's.
- `config` includes `householdHistory` (true or false).
- `recent` entries carry a `deposit` flag (true for Recurring collections and manual deposits).
- `budget.limits` is a list of `{category, limit, spent}` for the month, one for each category that has a limit. It is present even when no Plan covers the month.
- The person on an entry always comes from the token, never from the request.
- Category and payment names match ignoring case, emoji and punctuation. Unknown values become "Other".
- An `id` already saved returns `{"ok":true,"duplicate":true}` without a new row.
- Errors return `{"ok":false,"error":"..."}`: for example `Not authorised`, `Invalid amount`, `Invalid date`, `Invalid time`, `Entry not found`, `Not your entry`.

---

## Testing checklist

After installing, check each of these once:

- [ ] `?ping=1` shows `{"ok":true,...}` with the version, and `sendTestEmail` delivers an email
- [ ] **Check connection** (bottom of the app) shows ticks for every step after you sign in
- [ ] **Expense Tracker > Back up now** says a copy was made, and the copy is in your Drive folder **Expense Tracker backups**
- [ ] Switch your phone to airplane mode, tap **Check connection**: it says the phone is offline and skips the script steps
- [ ] A personal link opens the sign-in screen, the emailed code works, and the PIN screen follows
- [ ] A saved expense appears in `Expenses` with the right date, category, type and person
- [ ] Airplane mode: save an expense, see "Saved on this phone". Turn it off: it syncs and the row appears
- [ ] Closing the app while an entry is waiting, then reopening, still sends it
- [ ] Reopening the app asks for the PIN; a wrong PIN is refused
- [ ] History: edit an entry's amount, then delete a test entry. Both show in the sheet, and in the `Audit` tab
- [ ] The budget banner shows figures (after filling in the `Plan`)
- [ ] A favourite saves and fills the form when tapped
- [ ] Budget warnings: with the week close to its allowance the banner turns amber, and a large amount shows an amber or red line under the amount field
- [ ] The Reports tab shows figures, the Kakeibo split and charts, and still shows a month you opened before when you go offline
- [ ] Reports > **This year**: the scorecard has a row for each month so far and the totals match the Dashboard for those months (type each month's 1st into `Dashboard!B3` to compare)
- [ ] Rebuild the Dashboard and look at the payment group table: the last row's label reads "Other (no group, or not in the list)" (no `#ERROR!`), and for a month with entries the group rows add up with it to the month's spending
- [ ] The Funds tab opens on **All funds**, shows every fund with its balance and progress, and tapping a card opens that fund's statement
- [ ] Touch and hold the app icon: the Pay Zakat shortcut opens the form with the Zakat category chosen
- [ ] Set a limit on Food & Dining in `Settings` column G. Typing an amount over it in that category shows a red line under the amount, and a note appears on the Add tab once the limit is nearly used
- [ ] Unlock the app, tap **Turn on fingerprint**, close the app and reopen it: Android asks for your fingerprint and the app opens. Cancel it once: the PIN still works
- [ ] Tap **اردو**: every screen turns right to left in Urdu. Tap **English** and it returns. Close and reopen: the choice is kept
- [ ] Set a Qurbani target and date in `Settings`: the Reports tab shows its progress and the monthly amount needed
- [ ] Funds > **Loans**: add a loan you lent (with a due date), record a part repayment, and check the outstanding amount and the badge; add one you borrowed as private
- [ ] Reports > a month: tap a category bar and see its entries; **Back** returns. Choose **Trends** and **Custom range** and check the figures against the month report
- [ ] Open a month report, tap **Download CSV**: the file is in Downloads, opens in Google Sheets with the tables as plain numbers. Tap **Print / Save as PDF**, choose **Save as PDF**, and check the PDF has the title and tables
- [ ] History > **Export entries**: choose dates and **Download CSV**: one row per entry with totals at the end
- [ ] Put an allowance for yourself in `Settings` (S to U), reload the app: the Add tab shows "Your allowance: ...", and a Snacks entry lowers it, a Groceries entry (if listed in column U) does not
- [ ] History > **Everyone** shows other people's entries under day headings with no Edit or Delete; set `Settings!B5` to No and the choice disappears
- [ ] Tap **Speak an entry**, allow the microphone, say "450 groceries cash": the amount, category and payment mode are filled and nothing is saved until you tap Save
- [ ] Funds > **Zakat calculator**: enter the silver price, add a cash item, and check the **Zakat due** is 2.5% of the net wealth. Tap **Save**, close the app and reopen it: the figures are still there. Check the `Zakat` tab in the sheet
- [ ] On the Funds tab tap **Deposit to this fund**, enter an amount and save: the banner, then "Deposited to your … fund: balance now …". The entry appears under **Deposits** and the balance goes up by that amount
- [ ] Open the **Funds** tab: the balance and collected match the `Funds` tab in the sheet. The monthly bank collection is listed under **Deposits**, and a payment you make with **Pay from this fund** appears under **Spending / dispersals** with the balance dropping by that amount
- [ ] Set the target date about 20 days away with a low balance: the Add tab shows a red fund banner, and running `checkFundReminders` sends an email once (and not a second time)
- [ ] A Zakat or Qurbani payment shows the fund balance and does not change the weekly figure
- [ ] **Expense Tracker > Add a fund...** adds a fund; its set-aside column appears on the Plan, and after the app syncs it appears as a button under "Pay from a fund"
- [ ] Reflect shows numbers and a saved reflection appears on the `Reflections` tab
- [ ] A Recurring row set to Active: run `runRecurring` once and the entry appears
- [ ] Set a phone's Status to `Revoked` in `Devices`: it asks to sign in again, and recovers with a new code
- [ ] A second family member's phone saves entries under their own name

---

## Automated tests

The `tests` folder (in `tests.zip`) holds **1356 automated checks** for `Code.gs` and the app. They run on your computer against pretend phones and a pretend Google sheet, so they never touch your real data, and they are not uploaded to GitHub.

1. Put the `tests` folder next to `Code.gs` and `offline-app`.
2. In a terminal inside `tests`, run `npm install` once (needs [Node.js](https://nodejs.org) 18 or newer).
3. Run `npm test`.

You get one line for each of the thirty-six suites and a total, and any failure is printed in full. Run them after changing `Code.gs` or the app and before you deploy or upload. They do not replace trying the app on a real phone. Details are in `tests/README.md`.
