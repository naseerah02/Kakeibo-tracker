/* Export: turns a report into CSV or a print page. Each report is first described as a "model" (a title, some notes and a list of tables),
 * and the CSV and the print page are both made from the same model, so they always agree. Pure functions with no screen.
 *   model = { title, meta: [[label, value]], sections: [{ title, cols: [{ h, type }], rows: [[...]], note }] }
 *   type: 'text' (default), 'money', 'int', 'pct'                                                                                      */
(function (root) {
  'use strict';

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function isNum(type) { return type === 'money' || type === 'int' || type === 'pct'; }
  function round2(n) { return Math.round(n * 100) / 100; }

  /** A text cell for a CSV. A leading = + - @ would make a spreadsheet run it as a formula, so it gets a quote in front. */
  function csvText(s) {
    s = String(s);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function csvCell(v, type) {
    if (v === null || v === undefined || v === '') return '';
    if (isNum(type)) { var n = Number(v); return isFinite(n) ? String(round2(n)) : csvText(v); }
    return csvText(v);
  }
  function csvRow(cells) { return cells.join(','); }

  /** The CSV text: a byte order mark (so Excel reads Urdu and emoji), then the title, the notes, and each table with a blank line between. */
  function csv(model) {
    var out = [csvText(model.title || '')];
    (model.meta || []).forEach(function (m) { out.push(csvRow([csvText(m[0]), csvText(m[1])])); });
    (model.sections || []).forEach(function (sec) {
      out.push('');
      if (sec.title) out.push(csvText(sec.title));
      out.push(csvRow(sec.cols.map(function (c) { return csvText(c.h); })));
      (sec.rows || []).forEach(function (r) { out.push(csvRow(sec.cols.map(function (c, i) { return csvCell(r[i], c.type); }))); });
      if (sec.note) out.push(csvText(sec.note));
    });
    return '\uFEFF' + out.join('\r\n') + '\r\n';
  }

  function fmt(v, type) {
    if (v === null || v === undefined || v === '') return '';
    if (isNum(type)) {
      var n = Number(v);
      if (!isFinite(n)) return esc(v);
      var s = round2(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
      return esc(type === 'pct' ? s + '%' : s);
    }
    return esc(v);
  }

  /** The print page: the app name, the title and notes, then each table. ctx: { appName, dir } */
  function html(model, ctx) {
    ctx = ctx || {};
    var h = '<div class="px" dir="' + esc(ctx.dir || 'ltr') + '">';
    if (ctx.appName) h += '<p class="pxapp">' + esc(ctx.appName) + '</p>';
    h += '<h1>' + esc(model.title) + '</h1>';
    if ((model.meta || []).length) h += '<p class="pxmeta">' + model.meta.map(function (m) { return esc(m[0]) + ': ' + esc(m[1]); }).join(' &middot; ') + '</p>';
    (model.sections || []).forEach(function (sec) {
      if (sec.title) h += '<h2>' + esc(sec.title) + '</h2>';
      h += '<table><thead><tr>' + sec.cols.map(function (c) { return '<th' + (isNum(c.type) ? ' class="n"' : '') + '>' + esc(c.h) + '</th>'; }).join('') + '</tr></thead><tbody>';
      (sec.rows || []).forEach(function (r) {
        h += '<tr>' + sec.cols.map(function (c, i) { return '<td' + (isNum(c.type) ? ' class="n"' : '') + '>' + fmt(r[i], c.type) + '</td>'; }).join('') + '</tr>';
      });
      h += '</tbody></table>';
      if (sec.note) h += '<p class="pxnote">' + esc(sec.note) + '</p>';
    });
    return h + '</div>';
  }

  /** A safe file name: lower case letters, digits and hyphens. */
  function filename(parts, ext) {
    var base = parts.filter(function (p) { return p !== null && p !== undefined && String(p) !== ''; }).join('-').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return (base || 'export') + '.' + ext;
  }

  // ---------- models. H = { t: translate(key, params), person, date } ----------
  function T(H, k, p) { return H.t(k, p); }
  function col(H, key, type) { return { h: T(H, 'ex.h.' + key), type: type || 'text' }; }
  function meta(H, extra) {
    var m = [[T(H, 'ex.currency'), H.currency || 'PKR'], [T(H, 'ex.preparedby'), H.person || ''], [T(H, 'ex.date'), H.date || '']];
    return m.concat(extra || []);
  }
  function pushIf(arr, cond, row) { if (cond) arr.push(row); }
  function defined(v) { return v !== undefined && v !== null; }

  function monthModel(d, H) {
    var s = d.stats || {}, sections = [], sum = [];
    sum.push([T(H, 'ex.i.spent'), s.spent]);
    pushIf(sum, defined(s.allowance), [T(H, 'ex.i.allowance'), s.allowance]);
    pushIf(sum, defined(s.remaining), [T(H, 'ex.i.remaining'), s.remaining]);
    pushIf(sum, s.hasPlan && defined(s.income), [T(H, 'ex.i.income'), s.income]);
    pushIf(sum, s.hasPlan && defined(s.goal), [T(H, 'ex.i.goal'), s.goal]);
    pushIf(sum, s.hasPlan && defined(s.leftAfterSpending), [T(H, 'ex.i.left'), s.leftAfterSpending]);
    pushIf(sum, defined(s.fixedPaid), [T(H, 'ex.i.fixed'), s.fixedPaid]);
    pushIf(sum, defined(s.savingsPaid), [T(H, 'ex.i.savings'), s.savingsPaid]);
    pushIf(sum, defined(s.count), [T(H, 'ex.i.entries'), s.count]);
    pushIf(sum, d.prev && defined(d.prev.spent), [T(H, 'ex.i.prev', { label: d.prev && d.prev.label }), d.prev && d.prev.spent]);
    sections.push({ title: T(H, 'ex.s.summary'), cols: [col(H, 'item'), col(H, 'amount', 'money')], rows: sum });
    if (s.byType) sections.push({ title: T(H, 'ex.s.split'), cols: [col(H, 'type'), col(H, 'amount', 'money')],
      rows: ['Needs', 'Wants', 'Culture', 'Extra'].filter(function (k) { return defined(s.byType[k]); }).map(function (k) { return [H.typeLabel ? H.typeLabel(k) : k, s.byType[k]]; }) });
    if ((s.byCategory || []).length) sections.push({ title: T(H, 'ex.s.cats'), cols: [col(H, 'category'), col(H, 'amount', 'money')], rows: s.byCategory.map(function (c) { return [c.category, c.amount]; }) });
    if ((s.weeks || []).length) sections.push({ title: T(H, 'ex.s.weeks'), cols: [col(H, 'week'), col(H, 'spent', 'money'), col(H, 'allowance', 'money')], rows: s.weeks.map(function (w) { return [w.label, w.spent, w.allowance]; }) });
    if ((s.daily || []).length) sections.push({ title: T(H, 'ex.s.days'), cols: [col(H, 'day', 'int'), col(H, 'spent', 'money')], rows: s.daily.map(function (x) { return [x.d, x.spent]; }) });
    if ((d.limits || []).length) sections.push({ title: T(H, 'ex.s.limits'), cols: [col(H, 'category'), col(H, 'spent', 'money'), col(H, 'limit', 'money'), col(H, 'pct', 'pct')],
      rows: d.limits.map(function (l) { return [l.category, l.spent, l.limit, l.limit > 0 ? Math.round(l.spent / l.limit * 100) : 0]; }) });
    if ((d.allowances || []).length) sections.push({ title: T(H, 'ex.s.allowances'), cols: [col(H, 'person'), col(H, 'spent', 'money'), col(H, 'allowance', 'money'), col(H, 'pct', 'pct')],
      rows: d.allowances.map(function (a) { return [a.person, a.spent, a.allowance, a.pct]; }) });
    if ((d.funds || []).length) sections.push({ title: T(H, 'ex.s.funds'), cols: [col(H, 'name'), col(H, 'balance', 'money')], rows: d.funds.map(function (f) { return [f.name, f.balance]; }) });
    return { title: T(H, 'ex.t.month', { label: s.label || '' }), meta: meta(H), sections: sections };
  }

  function yearModel(d, H) {
    var T0 = d.totals || {}, sections = [], sum = [];
    sum.push([T(H, 'ex.i.income'), T0.income], [T(H, 'ex.i.spent'), T0.spent], [T(H, 'ex.i.fixed'), T0.fixedPaid], [T(H, 'ex.i.savings'), T0.savingsPaid], [T(H, 'ex.i.left'), T0.left]);
    pushIf(sum, T0.savingsRate !== null && defined(T0.savingsRate), [T(H, 'ex.i.rate'), T0.savingsRate]);
    sum.push([T(H, 'ex.i.avg'), T0.avgSpent]);
    pushIf(sum, T0.goalMonths > 0, [T(H, 'ex.i.goalmet'), T0.goalMet + ' / ' + T0.goalMonths]);
    pushIf(sum, defined(T0.overAllowance), [T(H, 'ex.i.over'), T0.overAllowance]);
    pushIf(sum, d.prev && defined(d.prev.spent), [T(H, 'ex.i.prevyear', { year: d.prev && d.prev.year }), d.prev && d.prev.spent]);
    pushIf(sum, T0.highest, [T(H, 'ex.i.high'), T0.highest && (T0.highest.month + ': ' + T0.highest.spent)]);
    pushIf(sum, T0.lowest, [T(H, 'ex.i.low'), T0.lowest && (T0.lowest.month + ': ' + T0.lowest.spent)]);
    pushIf(sum, d.biggest, [T(H, 'ex.i.big'), d.biggest && (d.biggest.amount + ' ' + d.biggest.category + ' ' + d.biggest.date + (d.biggest.remarks ? ' ' + d.biggest.remarks : '') + (d.biggest.person ? ' (' + d.biggest.person + ')' : ''))]);
    sections.push({ title: T(H, 'ex.s.summary'), cols: [col(H, 'item'), { h: T(H, 'ex.h.value'), type: 'text' }], rows: sum.map(function (r) { return [r[0], r[1] === null || r[1] === undefined ? '' : r[1]]; }) });
    sections.push({ title: T(H, 'ex.s.scorecard'), note: T(H, 'ex.note.scorecard'),
      cols: [col(H, 'month'), col(H, 'income', 'money'), col(H, 'spent', 'money'), col(H, 'fixed', 'money'), col(H, 'savings', 'money'), col(H, 'left', 'money'), col(H, 'goal')],
      rows: (d.months || []).map(function (m) { return [m.month, m.income, m.spent, m.fixedPaid, m.savingsPaid, m.left, m.goalMet === null || m.goalMet === undefined ? '' : T(H, m.goalMet ? 'ex.yes' : 'ex.no')]; }) });
    if (d.byType) sections.push({ title: T(H, 'ex.s.split'), cols: [col(H, 'type'), col(H, 'amount', 'money')],
      rows: ['Needs', 'Wants', 'Culture', 'Extra'].filter(function (k) { return defined(d.byType[k]); }).map(function (k) { return [H.typeLabel ? H.typeLabel(k) : k, d.byType[k]]; }) });
    if ((d.categories || []).length) sections.push({ title: T(H, 'ex.s.topcats'), cols: [col(H, 'category'), col(H, 'amount', 'money'), col(H, 'share', 'pct'), col(H, 'avg', 'money')], rows: d.categories.map(function (c) { return [c.category, c.amount, c.pct, c.avg]; }) });
    if ((d.people || []).length) sections.push({ title: T(H, 'ex.s.people'), cols: [col(H, 'person'), col(H, 'amount', 'money')], rows: d.people.map(function (p) { return [p.person, p.amount]; }) });
    if ((d.payGroups || []).length) sections.push({ title: T(H, 'ex.s.paygroups'), cols: [col(H, 'group'), col(H, 'amount', 'money')], rows: d.payGroups.map(function (p) { return [p.group, p.amount]; }) });
    if ((d.payments || []).length) sections.push({ title: T(H, 'ex.s.paymodes'), cols: [col(H, 'mode'), col(H, 'amount', 'money')], rows: d.payments.map(function (p) { return [p.mode, p.amount]; }) });
    if ((d.funds || []).length) sections.push({ title: T(H, 'ex.s.fundsyear'), cols: [col(H, 'name'), col(H, 'start', 'money'), col(H, 'collected', 'money'), col(H, 'spent', 'money'), col(H, 'end', 'money')],
      rows: d.funds.map(function (f) { return [f.name, f.startBalance, f.collected, f.spent, f.endBalance]; }) });
    return { title: T(H, 'ex.t.year', { year: d.year }), meta: meta(H), sections: sections };
  }

  function entryRows(list) { return (list || []).map(function (e) { return [e.date, e.time, e.payment, e.amount, e.person, e.remarks, e.counted === false ? '*' : '']; }); }
  function fundModel(d, H) {
    var f = d.fund || {}, sum = [];
    sum.push([T(H, 'ex.i.balance'), f.balance], [T(H, 'ex.i.collected'), f.collectedToDate], [T(H, 'ex.i.spentfund'), f.spentToDate]);
    pushIf(sum, f.opening, [T(H, 'ex.i.opening'), f.opening]);
    pushIf(sum, f.target > 0, [T(H, 'ex.i.target'), f.target]);
    pushIf(sum, f.target > 0 && f.targetDate, [T(H, 'ex.i.targetdate'), f.targetDate]);
    pushIf(sum, f.target > 0, [T(H, 'ex.i.progress'), f.progress + '%']);
    pushIf(sum, f.target > 0, [T(H, 'ex.i.togo'), f.remaining]);
    pushIf(sum, f.target > 0 && f.basis, [T(H, 'ex.i.counts'), T(H, f.basis === 'collected' ? 'ex.basis.coll' : 'ex.basis.bal')]);
    var sections = [{ title: T(H, 'ex.s.summary'), cols: [col(H, 'item'), { h: T(H, 'ex.h.value'), type: 'text' }], rows: sum }];
    if ((d.months || []).length) sections.push({ title: T(H, 'ex.s.bymonth'), cols: [col(H, 'month'), col(H, 'collected', 'money'), col(H, 'spent', 'money'), col(H, 'balance', 'money')], rows: d.months.map(function (m) { return [m.month, m.collected, m.spent, m.balance]; }) });
    var ecols = [col(H, 'date'), col(H, 'time'), col(H, 'payment'), col(H, 'amount', 'money'), col(H, 'person'), col(H, 'remarks'), { h: T(H, 'ex.h.earlier'), type: 'text' }];
    sections.push({ title: T(H, 'ex.s.deposits'), cols: ecols, rows: entryRows(d.deposits), note: d.earlierCount ? T(H, 'ex.note.earlier') : '' });
    sections.push({ title: T(H, 'ex.s.spending'), cols: ecols, rows: entryRows(d.dispersals), note: d.earlierCount ? T(H, 'ex.note.earlier') : '' });
    return { title: T(H, 'ex.t.fund', { name: f.name || '' }), meta: meta(H), sections: sections };
  }

  function overviewModel(d, H) {
    var rows = (d.funds || []).map(function (f) { return [f.name, f.balance, f.collectedToDate, f.spentToDate, f.target || '', f.targetDate || '', f.target > 0 ? f.progress : '', f.target > 0 ? f.remaining : '', f.status === 'none' ? '' : (f.status || '')]; });
    var sections = [{ title: T(H, 'ex.s.allfunds'), cols: [col(H, 'name'), col(H, 'balance', 'money'), col(H, 'collected', 'money'), col(H, 'spent', 'money'), col(H, 'target', 'money'), col(H, 'targetdate'), col(H, 'progress', 'pct'), col(H, 'togo', 'money'), col(H, 'status')], rows: rows }];
    var t0 = d.totals || {};
    sections.push({ title: T(H, 'ex.s.totals'), cols: [col(H, 'item'), col(H, 'amount', 'money')], rows: [[T(H, 'ex.i.totalbal'), t0.balance], [T(H, 'ex.i.totaltarget'), t0.target], [T(H, 'ex.i.totaltogo'), t0.remaining], [T(H, 'ex.i.behind'), t0.behind]] });
    return { title: T(H, 'ex.t.overview'), meta: meta(H), sections: sections };
  }

  function zakatModel(z, r, H) {
    var s = z.settings || {}, sum = [];
    sum.push([T(H, 'ex.z.standard'), T(H, s.standard === 'gold' ? 'ex.z.gold' : 'ex.z.silver')], [T(H, 'ex.z.silverprice'), s.silverPrice || ''], [T(H, 'ex.z.goldprice'), s.goldPrice || ''],
             [T(H, 'ex.z.zakatdate'), s.zakatDate || ''], [T(H, 'ex.z.goldg'), s.goldGrams || ''], [T(H, 'ex.z.silverg'), s.silverGrams || '']);
    var res = [[T(H, 'ex.z.goldvalue'), r.goldValue], [T(H, 'ex.z.silvervalue'), r.silverValue], [T(H, 'ex.z.itemsvalue'), r.itemsAssets], [T(H, 'ex.z.fundsvalue'), r.fundsTotal], [T(H, 'ex.z.assets'), r.assets],
               [T(H, 'ex.z.debts'), r.debts], [T(H, 'ex.z.net'), r.net]];
    pushIf(res, r.nisab !== null && r.nisab !== undefined, [T(H, 'ex.z.nisab'), r.nisab]);
    res.push([T(H, 'ex.z.due'), r.status === 'need-price' ? '' : r.due], [T(H, 'ex.z.paid'), r.paid && r.paid.total], [T(H, 'ex.z.remaining'), r.status === 'need-price' ? '' : r.remaining]);
    var out = [{ title: T(H, 'ex.s.zsettings'), cols: [col(H, 'item'), { h: T(H, 'ex.h.value'), type: 'text' }], rows: sum },
               { title: T(H, 'ex.s.zresult'), cols: [col(H, 'item'), col(H, 'amount', 'money')], rows: res }];
    var out2 = (z.funds || []).map(function (f) { return [f.name, f.balance, (s.fundsOut || []).map(function (n) { return String(n).toLowerCase(); }).indexOf(String(f.name).toLowerCase()) >= 0 ? T(H, 'ex.no') : T(H, 'ex.yes')]; });
    if (out2.length) out.push({ title: T(H, 'ex.s.zfunds'), cols: [col(H, 'name'), col(H, 'balance', 'money'), col(H, 'included')], rows: out2 });
    if ((z.items || []).length) out.push({ title: T(H, 'ex.s.zitems'), cols: [col(H, 'kind'), col(H, 'group'), col(H, 'description'), col(H, 'amount', 'money'), col(H, 'notes')],
      rows: z.items.map(function (i) { return [T(H, i.type === 'debt' ? 'ex.z.debt' : 'ex.z.asset'), i.group, i.description, i.amount, i.note || '']; }) });
    if ((z.history || []).length) out.push({ title: T(H, 'ex.s.zhistory'), cols: [col(H, 'zakatdate'), col(H, 'net', 'money'), col(H, 'nisab', 'money'), col(H, 'standard'), col(H, 'due', 'money'), col(H, 'paid', 'money'), col(H, 'savedby')],
      rows: z.history.map(function (x) { return [x.zakatDate || x.saved, x.net, x.nisab, x.standard, x.due, x.paid, x.by]; }) });
    out[0].note = T(H, 'zk.disclaimer');   // a calculator, not a fatwa
    return { title: T(H, 'ex.t.zakat'), meta: meta(H), sections: out };
  }

  /** Entries for a date range (the History export). list: [{ date, time, person, category, type, amount, payment, remarks, deposit }] */
  function entriesModel(list, H, range) {
    var spend = 0, all = 0;
    (list || []).forEach(function (e) { all += e.amount; if (e.type !== 'Savings') spend += e.amount; });
    var rows = (list || []).map(function (e) { return [e.date, e.time, e.person, e.category, H.typeLabel ? H.typeLabel(e.type) : e.type, e.amount, e.payment, e.remarks, e.deposit ? T(H, 'ex.yes') : '']; });
    var cat = range.category ? [[T(H, 'ex.h.category'), range.category]] : [];
    return { title: range.category ? T(H, 'ex.t.drill', { category: range.category, from: range.from, to: range.to }) : T(H, 'ex.t.entries', { from: range.from, to: range.to }),
      meta: meta(H, cat.concat([[T(H, 'ex.whose'), range.scope === 'all' ? T(H, 'ex.e.all') : T(H, 'ex.e.mine')]])),
      sections: [{ title: T(H, 'ex.s.entries'), cols: [col(H, 'date'), col(H, 'time'), col(H, 'person'), col(H, 'category'), col(H, 'type'), col(H, 'amount', 'money'), col(H, 'payment'), col(H, 'remarks'), col(H, 'deposit')], rows: rows },
                 { title: T(H, 'ex.s.entrytotals'), cols: [col(H, 'item'), col(H, 'amount', 'money')], rows: [[T(H, 'ex.i.entries'), rows.length], [T(H, 'ex.i.totalall'), all], [T(H, 'ex.i.totalspend'), spend]] }] };
  }

  /** Loans: a summary, every loan visible to you, and every repayment. d = the reply of loans_list. */
  function loansModel(d, H) {
    var loans = d.loans || [], tt = d.totals || {}, yn = function (b) { return T(H, b ? 'ex.yes' : 'ex.no'); };
    var sections = [{ title: T(H, 'ex.s.summary'), cols: [col(H, 'item'), col(H, 'amount', 'money')], rows: [[T(H, 'ex.i.owed'), tt.owedToYou], [T(H, 'ex.i.oweyou'), tt.youOwe], [T(H, 'ex.i.overdueloans'), tt.overdue], [T(H, 'ex.i.openloans'), tt.open], [T(H, 'ex.i.settledloans'), tt.settled]] }];
    sections.push({ title: T(H, 'ex.s.loans'), cols: [col(H, 'direction'), col(H, 'person'), col(H, 'amount', 'money'), col(H, 'date'), col(H, 'duedate'), col(H, 'repaid', 'money'), col(H, 'outstanding', 'money'), col(H, 'status'), col(H, 'visible'), col(H, 'owner'), col(H, 'notes')],
      rows: loans.map(function (l) { return [T(H, l.direction === 'lent' ? 'ex.ln.lent' : 'ex.ln.borrowed'), l.person, l.amount, l.date, l.due || '', l.repaid, l.outstanding, T(H, 'ex.ln.st.' + l.status), yn(l.shared), l.owner, l.notes || '']; }) });
    var pays = [];
    loans.forEach(function (l) { (l.payments || []).forEach(function (x) { pays.push([l.person, T(H, l.direction === 'lent' ? 'ex.ln.lent' : 'ex.ln.borrowed'), x.date, x.amount, x.note || '', x.by || '']); }); });
    if (pays.length) sections.push({ title: T(H, 'ex.s.repayments'), cols: [col(H, 'person'), col(H, 'direction'), col(H, 'date'), col(H, 'amount', 'money'), col(H, 'notes'), col(H, 'savedby')], rows: pays });
    return { title: T(H, 'ex.t.loans'), meta: meta(H), sections: sections };
  }

  /** Trends: one row for each category or person, a column for each month, and a total. d = the reply of trends. */
  function trendsModel(d, H) {
    var cols = [col(H, d.by === 'person' ? 'person' : 'category')].concat((d.months || []).map(function (m) { return { h: m, type: 'money' }; }), [col(H, 'total', 'money')]);
    var rows = (d.rows || []).map(function (r) { return [r.other ? T(H, 'ex.other') : r.name].concat(r.values, [r.total]); });
    rows.push([T(H, 'ex.h.total')].concat(d.totals || [], [d.grandTotal]));
    return { title: T(H, 'ex.t.trends', { by: T(H, d.by === 'person' ? 'ex.by.person' : 'ex.by.category'), n: (d.months || []).length }), meta: meta(H),
             sections: [{ title: T(H, 'ex.s.trends'), cols: cols, rows: rows, note: T(H, d.includeFixed ? 'ex.note.trendsfixed' : 'ex.note.trendsnofixed') }] };
  }

  /** A report for any two dates. d = the reply of range_report. */
  function rangeModel(d, H) {
    var s0 = d.stats || {}, pv = d.prev || {}, sum = [];
    sum.push([T(H, 'ex.i.spent'), s0.spent], [T(H, 'ex.i.fixed'), s0.fixedPaid], [T(H, 'ex.i.savings'), s0.savingsPaid], [T(H, 'ex.i.entries'), s0.count], [T(H, 'ex.i.days'), d.days],
             [T(H, 'ex.i.avgday'), s0.avgPerDay], [T(H, 'ex.i.avgentry'), s0.avgPerEntry]);
    pushIf(sum, defined(pv.spent), [T(H, 'ex.i.prevperiod', { from: pv.from, to: pv.to }), pv.spent]);
    pushIf(sum, d.biggest, [T(H, 'ex.i.big'), d.biggest && (d.biggest.amount + ' ' + d.biggest.category + ' ' + d.biggest.date + (d.biggest.remarks ? ' ' + d.biggest.remarks : '') + (d.biggest.person ? ' (' + d.biggest.person + ')' : ''))]);
    var sections = [{ title: T(H, 'ex.s.summary'), cols: [col(H, 'item'), { h: T(H, 'ex.h.value'), type: 'text' }], rows: sum }];
    if (d.byType) sections.push({ title: T(H, 'ex.s.split'), cols: [col(H, 'type'), col(H, 'amount', 'money')], rows: ['Needs', 'Wants', 'Culture', 'Extra'].filter(function (k) { return defined(d.byType[k]); }).map(function (k) { return [H.typeLabel ? H.typeLabel(k) : k, d.byType[k]]; }) });
    if ((d.categories || []).length) sections.push({ title: T(H, 'ex.s.cats'), cols: [col(H, 'category'), col(H, 'amount', 'money'), col(H, 'share', 'pct')], rows: d.categories.map(function (c) { return [c.category, c.amount, c.pct]; }) });
    if ((d.people || []).length) sections.push({ title: T(H, 'ex.s.people'), cols: [col(H, 'person'), col(H, 'amount', 'money')], rows: d.people.map(function (x) { return [x.person, x.amount]; }) });
    if ((d.payGroups || []).length) sections.push({ title: T(H, 'ex.s.paygroups'), cols: [col(H, 'group'), col(H, 'amount', 'money')], rows: d.payGroups.map(function (x) { return [x.group, x.amount]; }) });
    if ((d.payments || []).length) sections.push({ title: T(H, 'ex.s.paymodes'), cols: [col(H, 'mode'), col(H, 'amount', 'money')], rows: d.payments.map(function (x) { return [x.mode, x.amount]; }) });
    var sr = d.series;
    if (sr && (sr.points || []).length) sections.push({ title: T(H, sr.kind === 'daily' ? 'ex.s.days' : 'ex.s.monthly'), cols: [col(H, sr.kind === 'daily' ? 'date' : 'month'), col(H, 'spent', 'money')], rows: sr.points.map(function (x) { return [x.key, x.spent]; }) });
    return { title: T(H, 'ex.t.range', { from: d.from, to: d.to }), meta: meta(H), sections: sections };
  }

  root.Exporter = { csv: csv, html: html, filename: filename, csvText: csvText, esc: esc, models: { loans: loansModel, trends: trendsModel, range: rangeModel, month: monthModel, year: yearModel, fund: fundModel, overview: overviewModel, zakat: zakatModel, entries: entriesModel } };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Exporter;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
