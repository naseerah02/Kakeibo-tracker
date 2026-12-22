/* The Android app: sign-in, PIN and fingerprint lock, Add / History / Month / Reflect, favourites, funds,
   category limits, English and Urdu, and the offline queue. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var t = I18N.t, tn = I18N.tn;
  var SCREENS = ['setup', 'activate', 'pinSet', 'lock', 'main'];
  var APP_VERSION = '2.35', MIN_SCRIPT = '2.20';   // the script must be at least this version (the ping reports it)
  var diagOpen = false, diagFrom = '', diagItems = [];
  var KAKEIBO = ['Needs', 'Wants', 'Culture', 'Extra'];

  var conn = null;          // { api, person, token, deviceId, device }
  var deviceId = '';
  var cfg = null;           // lists + budget from Google, kept for offline use
  var queue = [];           // entries and reflections saved on this phone, not yet in the sheet
  var recent = [];          // last loaded History from Google
  var pinRec = null;        // { salt, hash, len, fails, until }
  var bioRec = null, bioOk = false, bioBusy = false;   // fingerprint: saved credential, available on this phone, prompt open
  var favs = [], prefs = {}, lang = 'en';
  var depositMode = null;   // { fund, category } while the form is recording a deposit to a fund
  var locked = true, hiddenAt = 0, forceActivate = false, forgot = false;
  var screen = '', lastScreen = '', tab = 'add', editing = null, formReady = false, pinOpen = false;
  var syncing = false, cfgMsg = '', histNote = '', installPrompt = null, resendTimer = null, fundNoteDay = '', fsFund = '';

  // ---------- small helpers ----------
  function isNote(e) { return e.kind === 'reflection' || e.kind === 'receipt' || e.kind === 'income'; }   // queue items that are not expenses
  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Date.now() + '-' + Math.random().toString(36).slice(2, 10);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function daysBetween(a, b) {
    return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86400000);
  }
  function shiftDate(str, days) {
    var d = new Date(Date.UTC(+str.slice(0, 4), +str.slice(5, 7) - 1, +str.slice(8, 10) + days));
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  function setNow() { var d = new Date(); $('date').value = todayStr(); $('time').value = pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function cur() { return (cfg && cfg.currency) || 'PKR'; }
  function fmt(n) { return Math.abs(Math.round(n)).toLocaleString('en-US'); }
  function money(n) { return cur() + ' ' + fmt(n); }
  function paint(el, text, kind) { el.textContent = text; el.className = kind || ''; }
  function say(text, kind) { paint($('status'), text, kind); }
  // Shows a message on whichever tab is open
  function msg(text, kind) { paint(tab === 'history' ? $('histNote') : tab === 'reflect' ? $('refStatus') : $('status'), text, kind); }
  // Messages that come back from Google, in the current language when we have a translation
  function errText(m) { m = String(m == null ? '' : m); return I18N.has('err.' + m) ? t('err.' + m) : m; }
  function typeLabel(v) { return I18N.STR.en['type.' + v] !== undefined ? t('type.' + v) : v; }
  function lvClass(lev) { return lev === 2 ? 'over' : 'warn'; }
  function b64(buf) { var s = '', a = new Uint8Array(buf); for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var bin = atob(s), out = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }

  // ---------- screens ----------
  function route() {
    var s = !conn ? 'setup' : (!conn.token || forceActivate) ? 'activate' : !pinRec ? 'pinSet' : locked ? 'lock' : 'main';
    if (diagOpen && s !== diagFrom) { diagOpen = false; $('diag').hidden = true; }   // the phone locked or signed out meanwhile: leave the check
    SCREENS.forEach(function (n) { $(n).hidden = diagOpen || n !== s; });
    screen = s;
    var titles = { setup: 'who.setup', activate: 'who.activate', pinSet: 'who.pinSet', lock: 'who.lock' };
    $('who').textContent = s === 'main' ? t('who.main', { name: conn.person }) : (t(titles[s]) + (conn && conn.person && s !== 'setup' ? ' \u00b7 ' + conn.person : ''));
    $('actCancel').hidden = !forgot;
    $('lockNow').hidden = !(s === 'main' && pinRec);
    $('langBtn').textContent = t('lang.other');
    document.body.classList.toggle('in-main', s === 'main');
    renderNet(); renderBioUi();
    if (s === 'lock') {
      if (lastScreen !== 'lock') pinOpen = false;
      lockLayout();
      $('pinIn').value = '';
      setTimeout(function () { $('pinIn').focus(); }, 50);
      if (lastScreen !== 'lock') { $('bioMsg').textContent = ''; if (bioRec && bioOk) setTimeout(bioUnlock, 350); }   // ask for the fingerprint as soon as the lock appears
    }
    if (s === 'main') { renderTabs(); renderAll(); }
    lastScreen = s;
  }
  function renderNet() {
    var n = $('net');
    n.textContent = navigator.onLine ? t('online') : t('offline');
    n.className = 'chip' + (navigator.onLine ? '' : ' off');
  }
  function renderTabs() {
    ['add', 'history', 'month', 'funds', 'reflect'].forEach(function (x) {
      $('tab' + x.charAt(0).toUpperCase() + x.slice(1)).hidden = x !== tab;
    });
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) { var k = b.getAttribute('data-tab'); b.className = 'tab' + (k === tab || (k === 'more' && tab === 'reflect') ? ' on' : ''); });
  }
  function onTab(x) {
    if (x === 'history') { renderHistory(); loadHistory(); }
    if (x === 'month') loadMonth();
    if (x === 'funds') loadFunds();
    if (x === 'reflect') loadSummary();
    if (x === 'add') { paintUpcoming(true); paintReview(true); paintGoals(true); }
  }
  function switchTab(x) { tab = x; renderTabs(); onTab(x); }
  function renderAll() {
    renderNet();
    if (screen !== 'main') return;
    renderBanner(); renderLimitNote(); renderFundNote(); renderFundChips(); renderPreview(); renderQueue(); renderFavs(); renderEdit();
    if (tab === 'history') renderHistory();
  }
  async function refresh() {
    cfg = (await Core.kvGet('cfg')) || null;
    queue = await Core.qAll();
    recent = (await Core.kvGet('recent')) || [];
    renderAll();
  }

  // ---------- language ----------
  function applyLang() {
    I18N.setLang(lang);
    say('', ''); $('otpMsg').textContent = ''; $('pinMsg').textContent = ''; $('bioMsg').textContent = '';
    if (cfg) buildForm();
    $('amount').placeholder = '0.00';
    $('histQ').placeholder = t('hist.search');
    route();
    if (screen === 'main') onTab(tab);
    if (diagOpen) runDiag();
  }

  // ---------- budget banner (works offline: last known figures minus entries not yet synced) ----------
  function weekOf(dateStr) { return Math.floor((parseInt(dateStr.slice(8, 10), 10) - 1) / 7) + 1; }
  function estimate() {
    var b = cfg && cfg.budget;
    if (!b || !b.hasPlan) return null;
    var wl = b.weekLeft, ml = b.monthLeft, pending = 0;
    queue.forEach(function (e) {
      if (e.failed || isNote(e)) return;
      pending++;
      var p = e.payload;
      if (p.type === 'Savings' || (cfg.fixed || []).indexOf(p.category) !== -1) return;
      if (String(p.date).slice(0, 7) === b.ym) { ml -= p.amount; if (weekOf(p.date) === b.week) wl -= p.amount; }
    });
    return { week: b.week, weekLeft: wl, monthLeft: ml, pending: pending };
  }
  function leftHtml(n) { return n < 0 ? t('over.by', { amt: money(n) }) : t('left.of', { amt: money(n) }); }

  // How much of an allowance is used, and whether that deserves a warning: 0 = fine, 1 = getting close, 2 = over.
  function level(allowance, left) {
    if (!(allowance > 0)) return { lev: 0, pct: 0 };
    var pct = Math.round((allowance - left) / allowance * 100), warn = (cfg && cfg.warnAt) || 80;
    return { lev: left < 0 ? 2 : (pct >= warn ? 1 : 0), pct: pct };
  }
  function budgetLevels(weekLeft, monthLeft) {
    var b = cfg && cfg.budget;
    return { week: level(b && b.weekAllowance, weekLeft), month: level(b && b.free, monthLeft) };
  }
  function alertLines(weekLeft, monthLeft) {
    var lv = budgetLevels(weekLeft, monthLeft), out = [];
    [['week', lv.week], ['month', lv.month]].forEach(function (x) {
      if (x[1].lev === 2) out.push({ lev: 2, text: t('alert.over.' + x[0]) });
      else if (x[1].lev === 1) out.push({ lev: 1, text: t('alert.near.' + x[0], { pct: x[1].pct }) });
    });
    return out;
  }
  function alertHtml(lines) {
    return lines.map(function (l) { return '<span class="alertline ' + lvClass(l.lev) + '">' + (l.lev === 2 ? '\u26a0 ' : '') + esc(l.text) + '</span>'; }).join('');
  }
  function renderBanner() {
    var est = estimate(), box = $('banner');
    if (!est) { box.hidden = true; return; }
    var lines = alertLines(est.weekLeft, est.monthLeft);
    var worst = lines.reduce(function (m, l) { return Math.max(m, l.lev); }, 0);
    box.className = 'banner' + (worst === 2 ? ' over' : worst === 1 ? ' warn' : '');
    var html = t('banner.line', { week: est.week, w: leftHtml(est.weekLeft), m: leftHtml(est.monthLeft) }) + alertHtml(lines);
    if (est.pending) html += tn('banner.pending', est.pending);
    else if (!navigator.onLine) html += t('banner.offline');
    box.innerHTML = html; box.hidden = false;
  }

  // ---------- category limits (Settings column G) ----------
  // Spending this month for each category that has a limit: what Google knows, plus entries still waiting on this phone,
  // plus (optionally) an entry that is being typed.
  function limitList(extraCat, extraAmt) {
    var b = cfg && cfg.budget, out = [];
    if (!b || !b.limits) return out;
    var warn = cfg.warnAt || 80;
    b.limits.forEach(function (l) {
      if (!(l.limit > 0)) return;
      var spent = l.spent;
      queue.forEach(function (e) {
        if (e.failed || isNote(e)) return;
        var p = e.payload;
        if (p.category === l.category && p.type !== 'Savings' && String(p.date).slice(0, 7) === b.ym) spent += p.amount;
      });
      if (extraCat === l.category) spent += extraAmt;
      var pct = Math.round(spent / l.limit * 100);
      out.push({ category: l.category, limit: l.limit, spent: spent, pct: pct, lev: spent > l.limit ? 2 : pct >= warn ? 1 : 0 });
    });
    return out;
  }
  function limitAlerts(list) {
    return list.filter(function (l) { return l.lev > 0; }).sort(function (a, b) { return b.pct - a.pct; }).slice(0, 3).map(function (l) {
      return { lev: l.lev, text: l.lev === 2 ? t('limit.note.over', { cat: l.category, limit: money(l.limit), amt: money(l.spent - l.limit) })
                                               : t('limit.note.near', { cat: l.category, pct: l.pct, limit: money(l.limit) }) };
    });
  }
  // ---- personal allowance (pocket money): the person's own spending against the amount set for them in Settings
  function plainKey(v) { return String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, ''); }
  function myAllowance() {
    var list = (cfg && cfg.budget && cfg.budget.allowances) || [], me = plainKey(conn && conn.person);
    return list.filter(function (a) { return plainKey(a.person) === me; })[0] || null;
  }
  function allowanceCounts(a, cat, type) {
    if (type === 'Savings' || (cfg.fixed || []).indexOf(cat) >= 0) return false;
    return (a.excluded || []).map(plainKey).indexOf(plainKey(cat)) < 0;
  }
  function allowanceState(extraCat, extraType, extraAmt) {
    var a = myAllowance();
    if (!a) return null;
    var spent = a.spent, ym = cfg.budget.ym;
    queue.forEach(function (e) {
      var p = e.payload;
      if (e.failed || isNote(e) || !p || plainKey(p.person) !== plainKey(conn.person) || String(p.date).slice(0, 7) !== ym) return;
      if (allowanceCounts(a, p.category, p.type)) spent += p.amount;
    });
    if (extraAmt && allowanceCounts(a, extraCat, extraType)) spent += extraAmt;
    var pct = Math.round(spent / a.allowance * 100);
    return { allowance: a.allowance, spent: spent, left: a.allowance - spent, pct: pct, lev: spent > a.allowance ? 2 : pct >= (cfg.warnAt || 80) ? 1 : 0, counts: true };
  }
  function renderAllowNote() {
    var box = $('allowNote'), st = allowanceState();
    if (!st) { box.hidden = true; return; }
    var text = st.lev === 2 ? t('allow.over', { amt: money(-st.left), limit: money(st.allowance) })
             : st.lev === 1 ? t('allow.near', { pct: st.pct, left: money(st.left), limit: money(st.allowance) })
             : t('allow.left', { left: money(st.left), limit: money(st.allowance) });
    box.className = st.lev ? 'banner ' + lvClass(st.lev) : 'banner';
    box.textContent = (st.lev === 2 ? '\u26a0 ' : '') + text;
    box.hidden = false;
  }
  function renderLimitNote() {
    renderAllowNote();
    var box = $('limitNote'), items = limitAlerts(limitList());
    if (!items.length) { box.hidden = true; return; }
    var worst = items.reduce(function (m, i) { return Math.max(m, i.lev); }, 0);
    box.className = 'banner ' + lvClass(worst);
    box.innerHTML = alertHtml(items);
    box.hidden = false;
  }

  // ---------- fund targets: reminders on the Add tab ----------
  // Shown only when a fund needs attention: behind within 90 days, on track in the last week, or the date just passed.
  function fundAlerts() {
    var out = [], today = todayStr();
    ((cfg && cfg.fundTargets) || []).forEach(function (f) {
      if (!(f.target > 0) || !f.targetDate || f.status === 'reached' || f.status === 'none' || f.status === 'past') return;
      var days = daysBetween(today, f.targetDate);
      if (days < 0) {
        if (days >= -30) out.push({ lev: 2, text: t('fund.passed', { name: f.name, amt: money(f.remaining) }) });
      } else if (f.status === 'behind' && days <= 90) {
        out.push({ lev: days <= 30 ? 2 : 1, text: tn('fund.behind', days, { name: f.name, days: days, needed: money(f.needed), planned: money(f.planned), target: money(f.target) }) });
      } else if (f.status === 'on-track' && days <= 7) {
        out.push({ lev: 1, text: tn('fund.track', days, { name: f.name, days: days, target: money(f.target) }) });
      }
    });
    return out;
  }
  function renderFundNote() {
    var box = $('fundNote'), items = fundAlerts();
    if (!items.length || fundNoteDay === todayStr()) { box.hidden = true; return; }
    var worst = items.reduce(function (m, i) { return Math.max(m, i.lev); }, 0);
    box.className = 'banner ' + lvClass(worst);
    $('fundNoteText').innerHTML = items.map(function (i) { return '<span class="alertline ' + lvClass(i.lev) + '">' + esc(i.text) + '</span>'; }).join('');
    box.hidden = false;
  }

  // Under the amount: what the week, the month and the category limit would look like if you save this entry.
  // One line under "More details" so the choices that are folded away stay visible.
  function renderMoreSum() {
    var parts = [], ty = $('type').selectedOptions && $('type').selectedOptions[0], py = $('payment').selectedOptions && $('payment').selectedOptions[0], dt = $('date').value;
    if (ty && ty.textContent) parts.push(ty.textContent);
    if (py && py.textContent) parts.push(py.textContent);
    if (dt && dt !== todayStr()) parts.push(dt);
    $('moreSum').textContent = parts.join(' \u00b7 ');
  }
  function renderPreview() {
    renderMoreSum();
    var box = $('preview'), est = estimate();
    var amount = parseFloat(($('amount').value || '').replace(/,/g, ''));
    if (editing || !cfg || !(amount > 0)) { box.hidden = true; return; }
    var b = cfg.budget, date = $('date').value || todayStr(), cat = $('category').value, lines = [], worst = 0;
    var spending = $('type').value !== 'Savings';
    var sameMonth = !!b && String(date).slice(0, 7) === b.ym;
    if (est && spending && sameMonth && (cfg.fixed || []).indexOf(cat) === -1) {
      var wl = est.weekLeft, ml = est.monthLeft - amount;
      if (weekOf(date) === b.week) wl -= amount;
      worst = Math.max(worst, alertLines(wl, ml).reduce(function (m, l) { return Math.max(m, l.lev); }, 0));
      lines.push(t('preview.after', { w: leftHtml(wl), m: leftHtml(ml) }));
    }
    if (spending && sameMonth) {
      var lim = limitList(cat, amount).filter(function (l) { return l.category === cat; })[0];
      if (lim) {
        worst = Math.max(worst, lim.lev);
        lines.push(lim.spent > lim.limit
          ? t('limit.preview.over', { cat: esc(cat), limit: money(lim.limit), amt: money(lim.spent - lim.limit) })
          : t('limit.preview.left', { cat: esc(cat), limit: money(lim.limit), amt: money(lim.limit - lim.spent) }));
      }
    }
    var al = spending && sameMonth ? allowanceState(cat, $('type').value, amount) : null;
    if (al && allowanceCounts(myAllowance(), cat, $('type').value)) {
      worst = Math.max(worst, al.lev);
      lines.push(al.left < 0 ? t('allow.preview.over', { amt: money(-al.left), limit: money(al.allowance) }) : t('allow.preview.left', { left: money(al.left), limit: money(al.allowance) }));
    }
    if (!lines.length) { box.hidden = true; return; }
    box.className = worst === 2 ? 'err' : worst === 1 ? 'warn' : 'hint';
    box.innerHTML = lines.join('<br>');
    box.hidden = false;
  }

  // ---------- the Add form ----------
  function fill(sel, items, labelOf) {
    var keep = sel.value; sel.innerHTML = '';
    (items || []).forEach(function (v) { var o = document.createElement('option'); o.value = v; o.textContent = labelOf ? labelOf(v) : v; sel.appendChild(o); });
    if (keep && (items || []).indexOf(keep) >= 0) sel.value = keep;
  }
  function ensureOption(sel, value, labelOf) {
    if (!value) return;
    for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === value) return;
    var o = document.createElement('option'); o.value = value; o.textContent = labelOf ? labelOf(value) : value; sel.appendChild(o);
  }
  // The payment mode box shows the modes in groups (Settings column K), with what each is used for under the box.
  var payNotes = {};
  function fillPayment() {
    var sel = $('payment'), keep = sel.value, groups = cfg.paymentGroups;
    payNotes = {};
    if (!groups || !groups.length) { fill(sel, cfg.payments); showPayNote(); return; }   // an older script sends only the list of names
    sel.innerHTML = groups.map(function (g) {
      return '<optgroup label="' + esc(g.group) + '">' + g.modes.map(function (m) {
        payNotes[m.name] = m.note || '';
        return '<option value="' + esc(m.name) + '">' + esc(m.name) + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
    if (keep && cfg.payments.indexOf(keep) >= 0) sel.value = keep;
    showPayNote();
  }
  function showPayNote() {
    var n = payNotes[$('payment').value] || '';
    $('payNote').textContent = n; $('payNote').hidden = !n;
  }
  function syncType() { if (cfg && cfg.types) $('type').value = cfg.types[$('category').value] || 'Extra'; renderPreview(); }
  function buildForm() {
    if (!cfg) return;
    $('cur').textContent = cur(); $('curTag').textContent = cur();
    fill($('category'), cfg.categories); fill($('type'), cfg.kakeiboTypes, typeLabel); fillPayment();
    if (!formReady) {   // first time only: start from the last category and payment mode you used
      if (prefs.category && cfg.categories.indexOf(prefs.category) >= 0) $('category').value = prefs.category;
      if (prefs.payment && cfg.payments.indexOf(prefs.payment) >= 0) { $('payment').value = prefs.payment; showPayNote(); }
      formReady = true;
    }
    syncType();
    $('device').value = (conn && conn.device) || 'Android';
  }
  function collect(amount) {
    return { amount: amount, category: $('category').value, type: $('type').value, payment: $('payment').value,
             remarks: $('remarks').value, date: $('date').value || todayStr(), time: $('time').value || '' };
  }
  function afterUnlock() { buildForm(); if (!editing) setNow(); renderAll(); tryFund(); onTab(tab); loadConfig(); runSync(); }

  // ---------- home-screen shortcuts: the app can open straight to a screen, or to a fund payment ----------
  var pendingFund = '';
  function applyHash() {
    var h = location.hash.replace('#', '');
    if (h === 'zakat' || h === 'qurbani') { tab = 'add'; pendingFund = h; }
    else if (/^fund-./.test(h)) { tab = 'add'; pendingFund = norm(h.slice(5)); }          // #fund-hajj for any fund you add
    else if (h === 'zakat-calculator') { tab = 'funds'; fsFund = '__zakat'; pendingFund = ''; }
    else if (h === 'loans') { tab = 'funds'; fsFund = '__loans'; pendingFund = ''; }
    else if (h === 'bills') { tab = 'funds'; fsFund = '__bills'; pendingFund = ''; }   // (#zakat is the Pay Zakat shortcut)
    else if (['add', 'history', 'month', 'funds', 'reflect'].indexOf(h) >= 0) { tab = h; pendingFund = ''; }
    else return;
    if (screen === 'main') { renderTabs(); onTab(tab); tryFund(); }
  }
  // The category linked to a fund, found by its name (the funds list comes from Settings).
  function fundCategory(name) {
    var cat = '';
    if (!name) return cat;
    (cfg.funds || []).forEach(function (f) { if (norm(f.name) === name) cat = f.category; });
    if (!cat) cfg.categories.forEach(function (c) { if (!cat && norm(c).indexOf(name) >= 0) cat = c; });
    return cat;
  }
  function chooseFund(name) {
    depositMode = null;
    var cat = cfg ? fundCategory(name) : '';
    if (!cat || cfg.categories.indexOf(cat) < 0) return false;
    if (editing) endEdit();
    $('category').value = cat; syncType(); renderTabs(); renderEdit(); $('amount').focus();
    return true;
  }
  function tryFund() {
    if (!pendingFund || screen !== 'main' || !cfg || !formReady) return;
    var name = pendingFund; pendingFund = ''; chooseFund(name);
  }
  // One button for each fund, so paying from any of them is a single tap.
  function renderFundChips() {
    var box = $('fundChips'), list = (cfg && cfg.funds) || [];
    box.hidden = !list.length;
    box.innerHTML = list.length ? '<span class="meta" style="align-self:center">' + esc(t('fund.pay')) + '</span>' + list.map(function (f) {
      return '<button class="fav" type="button" data-fundchip="' + esc(f.name) + '">' + esc(f.name) + '</button>';
    }).join('') : '';
  }

  // ---------- favourites ----------
  function renderFavs() {
    var box = $('favs');
    box.hidden = !favs.length;
    box.innerHTML = favs.map(function (f) {
      return '<button class="fav" type="button" data-fav="' + esc(f.id) + '">' + esc(f.label) + (f.amount ? ' &middot; ' + esc(fmt(f.amount)) : '') + '</button>';
    }).join('');
    $('favManage').hidden = !favs.length;
    $('favList').innerHTML = favs.map(function (f) {
      return '<div class="qrow"><b>' + esc(f.label) + '</b> <span class="meta">' + esc(f.category) + (f.amount ? ' &middot; ' + esc(fmt(f.amount)) : '') +
        '</span><br><button class="small danger" type="button" data-favdel="' + esc(f.id) + '">' + esc(t('fav.delete')) + '</button></div>';
    }).join('');
  }
  function applyFav(f) {
    if (editing) endEdit();
    if (cfg.categories.indexOf(f.category) >= 0) $('category').value = f.category;
    if (depositMode && $('category').value !== depositMode.category) { depositMode = null; renderEdit(); }
    syncType();
    if (cfg.payments.indexOf(f.payment) >= 0) { $('payment').value = f.payment; showPayNote(); }
    $('remarks').value = f.remarks || '';
    $('amount').value = f.amount ? String(f.amount) : '';
    setNow(); $('amount').focus();
  }

  // ---------- waiting entries ----------
  function renderQueue() {
    var box = $('queueBox');
    if (!queue.length) { box.hidden = true; return; }
    box.hidden = false;
    var failed = queue.filter(function (e) { return e.failed; }).length;
    $('qsum').textContent = t('q.waiting', { n: queue.length - failed }) + (failed ? t('q.failed', { f: failed }) : '');
    $('qlist').innerHTML = queue.map(function (e) {
      var p = e.payload, head = e.kind === 'income' ? t('q.income', { amt: esc(money(p.amount)), src: esc(p.source || '') }) : e.kind === 'receipt' ? t('q.receipt', { label: esc(p.label || '') }) : e.kind === 'reflection'
        ? t('q.reflection', { kind: esc(t('kind.' + p.kind)) }) : '<b>' + esc(money(p.amount)) + '</b> &middot; ' + esc(p.category) + (p.fundAction === 'deposit' ? ' &middot; ' + esc(t('dep.tag')) : '');
      var meta = e.kind === 'income' ? esc(p.date) : e.kind === 'receipt' ? esc(t('rc.size', { kb: Math.max(1, Math.round((p.size || 0) / 1024)) })) : e.kind === 'reflection' ? esc(p.date) : esc(p.date) + ' ' + esc(p.time) + (p.remarks ? ' &middot; ' + esc(p.remarks) : '');
      return '<div class="qrow"><div>' + head + '</div><div class="meta">' + meta + '</div>' +
        (e.failed ? '<div class="bad">' + esc(t('q.notSaved', { err: errText(e.error) })) + '</div><button class="small" data-act="retry" data-id="' + esc(e.id) + '">' + esc(t('q.retry')) + '</button>'
                  : '<div class="meta">' + esc(t('q.waitItem')) + '</div>') +
        '<button class="small" data-act="del" data-id="' + esc(e.id) + '">' + esc(t('q.delete')) + '</button></div>';
    }).join('');
  }

  // ---------- talking to Google ----------
  function configProblem(text, quiet) {
    if (!cfg || !quiet) { cfgMsg = text; say(text, 'err'); }
    $('retryCfg').hidden = !!cfg;
  }
  async function loadConfig() {
    if (!conn || !conn.token) return;
    var r = await Core.fetchConfig(conn);
    if (r.kind === 'ok') {
      await Core.kvSet('cfg', r.cfg); cfg = r.cfg;
      if (r.cfg.person && r.cfg.person !== conn.person) { conn.person = r.cfg.person; await Core.kvSet('conn', conn); }
      buildForm(); renderAll(); tryFund(); paintUpcoming(true); paintReview(true); paintGoals(true);
      $('retryCfg').hidden = true;
      if (cfgMsg && $('status').textContent === cfgMsg) { say('', ''); cfgMsg = ''; }
    } else if (r.kind === 'auth') {
      needAuth(t('cfg.auth'));
    } else if (r.kind === 'server') {
      configProblem(r.code === 'page' ? t('cfg.page') : t('cfg.said', { err: errText(r.detail) }), false);
    } else if (navigator.onLine) {
      configProblem(t('cfg.unreachable'), false);
    } else {
      configProblem(t('cfg.offline'), true);
    }
  }

  function noteFor(res) {
    if (!res) return '';
    if (res.fund && res.deposit) return t('note.deposit', { name: esc(res.fund.name), amt: (res.fund.balance < 0 ? '-' : '') + money(res.fund.balance) });
    if (res.fund) return t('note.fund', { name: esc(res.fund.name), state: res.fund.balance < 0 ? t('note.fund.over', { amt: money(res.fund.balance) }) : t('note.fund.ok', { amt: money(res.fund.balance) }) });
    if (res.saving) return t('note.saving');
    if (res.fixed) return t('note.fixed');
    return '';
  }

  async function runSync() {
    if (syncing || !conn) return;
    syncing = true;
    try {
      var touched = {};
      queue.forEach(function (e) { if (!e.failed && !isNote(e)) touched[e.payload.category] = 1; });
      var r = await Core.syncQueue();
      await refresh();
      if (r.auth) { await needAuth(t('cfg.auth')); return; }
      if (screen !== 'main') return;
      if (r.failed) say(tn('sync.failed', r.failed), 'err');
      else if (r.waiting) say(t('sync.waiting', { n: r.waiting }) + (r.problem && navigator.onLine ? t('sync.problem', { p: errText(r.problem) }) : ''), 'warn');
      else if (r.synced) {
        say(t('sync.done'), 'ok');
        var est = estimate(), parts = [];
        var note = noteFor(r.lastRes); if (note) parts.push(note);
        var warn = est ? alertHtml(alertLines(est.weekLeft, est.monthLeft)) : ''; if (warn) parts.push(warn);
        var lw = alertHtml(limitAlerts(limitList().filter(function (l) { return touched[l.category]; }))); if (lw) parts.push(lw);
        var mine = myAllowance(), ast = allowanceState();
        if (mine && ast && Object.keys(touched).some(function (c) { return allowanceCounts(mine, c, (cfg.types || {})[c]); })) {
          parts.push(ast.left < 0 ? t('allow.after.over', { amt: money(-ast.left) }) : t('allow.after.left', { left: money(ast.left), limit: money(ast.allowance) }));
        }
        $('after').innerHTML = parts.join(note && (warn || lw) ? '<br>' : '');
      }
    } catch (e) {
      say(t('sync.error', { m: (e && e.message || e) }), 'err');
    } finally { syncing = false; }
  }

  // Ask Android Chrome to send waiting entries later, even if the app is closed by then.
  async function registerBackgroundSync() {
    try {
      if (!('serviceWorker' in navigator)) return;
      var reg = await navigator.serviceWorker.ready;
      if (reg.sync) await reg.sync.register('sync-expenses');
    } catch (e) { /* not supported: syncing on open and when back online still works */ }
  }

  async function needAuth(text) {
    if (conn) { conn.token = ''; await Core.kvSet('conn', conn); }
    forgot = false; forceActivate = false;
    $('otpBox').hidden = true; $('otpSend').hidden = false;
    $('otpMsg').textContent = text || t('auth.default');
    route();
  }

  // ---------- sign-in with an emailed code ----------
  function startResend() {
    var n = 60, btn = $('otpResend');
    btn.disabled = true; btn.textContent = t('otp.resend.n', { n: 60 });
    clearInterval(resendTimer);
    resendTimer = setInterval(function () {
      n--; btn.textContent = n > 0 ? t('otp.resend.n', { n: n }) : t('act.resend');
      if (n <= 0) { btn.disabled = false; clearInterval(resendTimer); }
    }, 1000);
  }
  async function sendCode() {
    $('otpSend').disabled = true; $('otpMsg').textContent = t('otp.sending');
    try {
      var r = await Core.api(conn, 'otp_request', { person: conn.person });
      if (r && r.ok) {
        $('otpBox').hidden = false; $('otpSend').hidden = true;
        $('otpMsg').textContent = t('otp.sent');
        startResend(); $('otpCode').focus();
      } else { $('otpMsg').textContent = errText((r && r.error) || t('otp.fail')); }
    } catch (e) {
      $('otpMsg').textContent = navigator.onLine ? t('otp.unreach.long') : t('otp.offline.get');
    }
    $('otpSend').disabled = false;
  }
  async function verifyCode() {
    var code = $('otpCode').value.trim();
    if (!/^\d{6}$/.test(code)) { $('otpMsg').textContent = t('otp.enter'); return; }
    $('otpVerify').disabled = true;
    try {
      var r = await Core.api(conn, 'otp_verify', { person: conn.person, code: code, deviceId: conn.deviceId || deviceId, label: conn.device || 'Android' });
      if (r && r.ok) {
        conn.token = r.token; conn.person = r.person; await Core.kvSet('conn', conn);
        if (forgot) { await Core.kvDel('pin'); pinRec = null; await Core.kvDel('bio'); bioRec = null; }
        forgot = false; forceActivate = false; locked = false;
        $('otpCode').value = ''; paintOtp(); $('otpBox').hidden = true; $('otpSend').hidden = false; $('otpMsg').textContent = '';
        route();
        if (screen === 'main') afterUnlock();
      } else { $('otpMsg').textContent = errText((r && r.error) || t('otp.bad')); }
    } catch (e) {
      $('otpMsg').textContent = navigator.onLine ? t('otp.unreach') : t('otp.offline.try');
    }
    $('otpVerify').disabled = false;
  }

  // ---------- PIN ----------
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  async function pinHash(pin, saltHex) {
    var salt = new Uint8Array(saltHex.match(/../g).map(function (h) { return parseInt(h, 16); }));
    var key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt, iterations: 150000, hash: 'SHA-256' }, key, 256));
  }
  async function savePin(pin) {
    var salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    pinRec = { salt: salt, hash: await pinHash(pin, salt), len: pin.length, fails: 0, until: 0 };
    await Core.kvSet('pin', pinRec);
  }
  function unlockNow() { locked = false; hiddenAt = 0; route(); afterUnlock(); }
  async function tryUnlock() {
    var pin = $('pinIn').value;
    if (!pin || !pinRec) return;
    var wait = Math.ceil((pinRec.until - Date.now()) / 1000);
    if (wait > 0) { $('pinMsg').textContent = t('pin.wait', { n: wait }); $('pinIn').value = ''; return; }
    var h;
    try { h = await pinHash(pin, pinRec.salt); } catch (e) { $('pinMsg').textContent = t('pin.nocheck'); return; }
    if (h === pinRec.hash) {
      pinRec.fails = 0; pinRec.until = 0; await Core.kvSet('pin', pinRec);
      unlockNow(); return;
    }
    pinRec.fails++;
    $('pinIn').value = '';
    if (pinRec.fails >= 10) {   // too many wrong PINs: forget the PIN, the fingerprint and the sign-in, an email code is needed again
      await Core.kvDel('pin'); pinRec = null; await Core.kvDel('bio'); bioRec = null;
      conn.token = ''; await Core.kvSet('conn', conn);
      forgot = false; forceActivate = false;
      $('otpMsg').textContent = t('otp.pinwrong'); route(); return;
    }
    if (pinRec.fails % 5 === 0) pinRec.until = Date.now() + 30000;
    await Core.kvSet('pin', pinRec);
    $('pinMsg').textContent = t('pin.wrong', { n: 10 - pinRec.fails });
  }

  // ---------- fingerprint (the phone's own fingerprint or screen-lock check, through WebAuthn) ----------
  // This is a local lock like the PIN: the browser asks the phone to verify you, and the app opens when it says yes.
  async function detectBio() {
    try { bioOk = !!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.create && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); }
    catch (e) { bioOk = false; }
  }
  function renderBioUi() {
    $('bioBtn').hidden = !(bioOk && bioRec);
    var tg = $('bioToggle');
    tg.hidden = !(screen === 'main' && bioOk && pinRec);
    tg.textContent = bioRec ? t('bio.off') : t('bio.on');
    lockLayout();
  }
  // Fingerprint first: with a fingerprint set up, the PIN box stays tucked away until it is asked for or the fingerprint fails.
  function lockLayout() {
    var bio = bioOk && !!bioRec;
    $('pinWrap').classList.toggle('collapsed', bio && !pinOpen);
    $('pinToggle').hidden = !(bio && !pinOpen);
  }
  async function enableBio() {
    try {
      var cred = await navigator.credentials.create({ publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: 'Expense Tracker', id: location.hostname },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: (conn && conn.person) || 'user', displayName: (conn && conn.person) || 'user' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
        timeout: 60000, attestation: 'none' } });
      if (!cred) throw new Error('cancelled');
      bioRec = { id: b64(cred.rawId) };
      await Core.kvSet('bio', bioRec);
      renderBioUi(); msg(t('bio.enabled'), 'ok');
    } catch (e) { msg(t('bio.cannot'), 'err'); }
  }
  async function disableBio() { await Core.kvDel('bio'); bioRec = null; renderBioUi(); msg(t('bio.disabled'), ''); }
  async function bioUnlock() {
    if (!bioRec || !bioOk || bioBusy || screen !== 'lock') return;
    bioBusy = true; $('bioMsg').textContent = '';
    try {
      var r = await navigator.credentials.get({ publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rpId: location.hostname,
        allowCredentials: [{ type: 'public-key', id: unb64(bioRec.id), transports: ['internal'] }],
        userVerification: 'required', timeout: 60000 } });
      bioBusy = false;
      if (r) { unlockNow(); return; }
    } catch (e) { /* cancelled or not recognised */ }
    bioBusy = false;
    $('bioMsg').textContent = t('bio.failed');
    pinOpen = true; lockLayout();
  }

  // ---------- edit and delete ----------
  function renderEdit() {
    if (editing) $('moreDetails').open = true;   // an entry being edited shows all its fields
    $('voiceBar').hidden = !voiceSupported() || !!editing;
    $('editBar').hidden = !editing;
    $('depositBar').hidden = !depositMode || !!editing;
    $('save').textContent = editing ? t('save.changes') : depositMode ? t('save.deposit') : t('save.record');
    if (editing) $('editText').textContent = editing.src === 'q' ? t('edit.text.q') : t('edit.text');
    if (depositMode && !editing) $('depositText').textContent = t('dep.bar', { fund: depositMode.fund });
  }
  // "Deposit to this fund": the next Save adds money to the fund (a deposit) instead of being a payment from it.
  function startDeposit(name) {
    if (!cfg) return;
    switchTab('add');
    if (!chooseFund(norm(name))) return;
    var f = (cfg.funds || []).filter(function (x) { return x.name === name; })[0];
    depositMode = { fund: name, category: $('category').value };
    $('type').value = 'Savings';
    renderPreview(); renderEdit(); say('', '');
    $('amount').focus();
  }
  function startEdit(src, id) {
    depositMode = null;
    var item = src === 'q' ? (queue.filter(function (e) { return e.id === id; })[0] || {}).payload
                           : recent.filter(function (e) { return e.id === id; })[0];
    if (!item) return;
    editing = { src: src, id: id };
    ensureOption($('category'), item.category); ensureOption($('payment'), item.payment); ensureOption($('type'), item.type, typeLabel);
    $('amount').value = item.amount; $('category').value = item.category; $('payment').value = item.payment; showPayNote();
    $('type').value = item.type || (cfg.types && cfg.types[item.category]) || 'Extra';
    $('date').value = item.date; $('time').value = item.time; $('remarks').value = item.remarks || '';
    switchTab('add'); renderEdit(); say('', '');
  }
  function endEdit() { editing = null; $('amount').value = ''; $('remarks').value = ''; setNow(); syncType(); renderEdit(); }

  async function saveEdit(f) {
    if (editing.src === 'q') {   // not sent yet: change it on the phone
      var e = queue.filter(function (x) { return x.id === editing.id; })[0];
      if (e) { e.payload = Object.assign({}, e.payload, f); e.failed = false; e.error = ''; await Core.qPut(e); }
      endEdit(); await refresh(); say(t('edit.savedLocal'), 'ok'); runSync(); return;
    }
    say(t('edit.saving'), '');
    var r;
    try { r = await Core.api(conn, 'update', Object.assign({ id: editing.id }, f)); }
    catch (err) { say(t('edit.offline'), 'err'); return; }
    if (r && r.error === 'Not authorised') { needAuth(t('auth.short')); return; }
    if (!(r && r.ok)) { say(errText((r && r.error) || t('edit.fail')), 'err'); return; }
    var id = editing.id;
    recent = recent.map(function (x) { return x.id === id ? Object.assign({}, x, f) : x; });
    await Core.kvSet('recent', recent);
    if (r.budget && cfg) { cfg.budget = r.budget; await Core.kvSet('cfg', cfg); }
    endEdit(); renderAll(); say(t('edit.saved'), 'ok');
  }

  async function deleteEntry(src, id) {
    if (!confirm(t('del.confirm'))) return;
    if (src === 'q') {
      await Core.qDel(id); if (editing && editing.id === id) endEdit();
      await refresh(); msg(t('del.done'), 'ok'); return;
    }
    var r;
    try { r = await Core.api(conn, 'delete', { id: id }); }
    catch (err) { msg(t('del.offline'), 'err'); return; }
    if (r && r.error === 'Not authorised') { needAuth(t('auth.short')); return; }
    if (!(r && r.ok)) { msg(errText((r && r.error) || t('del.fail')), 'err'); return; }
    recent = recent.filter(function (x) { return x.id !== id; });
    await Core.kvSet('recent', recent);
    if (r.budget && cfg) { cfg.budget = r.budget; await Core.kvSet('cfg', cfg); }
    if (editing && editing.id === id) endEdit();
    renderAll(); msg(t('del.done'), 'ok');
  }

  // ---------- History ----------
  var histWide = false;   // true once a search has asked the sheet for up to 300 entries instead of 40
  async function loadHistory() {
    renderHistMode();
    if (histMode === 'all') { await loadHousehold(false); return; }
    if (!conn || !conn.token) return;
    try {
      var r = await Core.api(conn, 'recent', histWide ? { limit: 300 } : {});
      if (r && r.ok) { recent = r.entries; await Core.kvSet('recent', recent); histNote = ''; }
      else if (r && r.error === 'Not authorised') { needAuth(t('auth.short')); return; }
      else histNote = errText((r && r.error) || t('hist.fail'));
    } catch (e) { histNote = t('hist.offline'); }
    renderHistory();
  }
  // A compact row: icon, category, date and remarks, amount. Tap it to open Edit, Delete and Receipt.
  function catParts(c) { var m = /\p{Extended_Pictographic}/u.exec(c || ''); return { icon: m ? m[0] : '\u2022', name: String(c || '').replace(/\s*\p{Extended_Pictographic}\uFE0F?/gu, '').trim() || String(c || '') }; }
  function rowHtml(src, id, p, note) {
    var c = catParts(p.category);
    return '<div class="qrow hrow"><div class="hmain" data-hrow><span class="hic" aria-hidden="true">' + esc(c.icon) + '</span>' +
      '<div class="hmid"><b>' + esc(c.name) + '</b><div class="meta">' + esc(p.date) + ' ' + esc(p.time) + (p.remarks ? ' &middot; ' + esc(p.remarks) : '') + '</div>' +
      (note ? '<div class="meta">' + esc(note) + '</div>' : '') + '</div><span class="hamt">' + esc(money(p.amount)) + '</span></div>' +
      '<div class="hact" hidden>' + (src === 's' && !p.transfer ? '<button class="small" type="button" data-act="' + (p.receipt ? 'rcview' : 'rcadd') + '" data-id="' + esc(id) + '">&#128206; ' + esc(t(p.receipt ? 'rc.view' : 'rc.add')) + '</button>' : '') + (p.transfer ? '' :
      '<button class="small" type="button" data-act="edit" data-src="' + src + '" data-id="' + esc(id) + '">' + esc(t('hist.edit')) + '</button>' +
      '<button class="small danger" type="button" data-act="del" data-src="' + src + '" data-id="' + esc(id) + '">' + esc(t('hist.delete')) + '</button>') + '</div></div>';
  }
  // Search words are all required. A word like >500 or <200 compares the amount; any other word is matched against date, category, remarks, payment mode and amount.
  function histQuery() { return $('histQ').value.trim().toLowerCase().split(/\s+/).filter(Boolean); }
  function histMatch(p, q) {
    if (!q.length) return true;
    var hay = [p.date, p.category, p.remarks, p.payment, p.amount, p.person].join(' ').toLowerCase();
    return q.every(function (w) {
      var m = /^([<>])=?(\d+(?:\.\d+)?)$/.exec(w);
      return m ? (m[1] === '>' ? Number(p.amount) > Number(m[2]) : Number(p.amount) < Number(m[2])) : hay.indexOf(w) >= 0;
    });
  }
  function renderHistory() {
    if (histNote) paint($('histNote'), histNote, 'warn');
    else if ($('histNote').className === 'warn') paint($('histNote'), '', '');
    var pend = queue.filter(function (e) { return !isNote(e); }), seen = {};
    pend.forEach(function (e) { seen[e.id] = 1; });
    var q = histQuery(), hit = function (p) { return histMatch(p, q); };
    var rows = pend.filter(function (e) { return hit(e.payload); }).map(function (e) { return rowHtml('q', e.id, e.payload, e.failed ? t('q.notSaved', { err: errText(e.error) }) : (e.payload.fundAction === 'deposit' ? t('dep.tag') + ' \u00b7 ' : '') + t('q.waitItem')); });
    var sv = recent.filter(function (x) { return !seen[x.id] && hit(x); });
    rows = rows.concat(sv.slice(0, q.length ? 100 : 40).map(function (x) { return rowHtml('s', x.id, x, x.transfer ? t('xf.tag') : x.deposit ? t('dep.tag') : ''); }));
    $('histCount').hidden = !q.length; $('histCount').textContent = q.length ? t('hist.found', { n: rows.length }) : '';
    $('histList').innerHTML = rows.length ? rows.join('') : (q.length ? '<p class="hint">' + esc(t('hist.nomatch')) + '</p>' : t('hist.none'));
  }

  // ---------- Reflect ----------
  function periodDate(sel) { var d = todayStr(); return sel === 'week1' ? shiftDate(d, -7) : sel === 'month1' ? shiftDate(d.slice(0, 7) + '-01', -1) : d; }
  function periodKind(sel) { return sel.indexOf('week') === 0 ? 'Weekly' : 'Monthly'; }
  function renderReflectQs() {
    var k = periodKind($('refPeriod').value) === 'Weekly' ? 'w' : 'm';
    ['q1', 'q2', 'q3'].forEach(function (id, i) { $(id + 'l').textContent = t('ref.q.' + k + (i + 1)); });
  }
  // Kakeibo's first question is "how much came in?": under a monthly review, show the income you recorded and what you kept.
  async function paintRefIncome(s) {
    var box = $('refInc'); box.hidden = true;
    if (s.period !== 'month') return;
    var ym = s.from.slice(0, 7), key = 'income:' + ym, c = await Core.kvGet(key);
    var draw = function (d) {
      if (!d || !(d.total > 0) || $('refPeriod').value.indexOf('month') !== 0 || periodDate($('refPeriod').value).slice(0, 7) !== ym) return;
      var out = (s.spent || 0) + (s.fixedPaid || 0), left = d.total - out, h = esc(t('rev.income', { inc: money(d.total), out: money(out), left: (left < 0 ? '-' : '') + money(Math.abs(left)), pct: Math.round(left / d.total * 100) }));
      if (s.goal > 0) h += '<br>' + esc(left >= s.goal ? t('rev.goal.ok', { goal: money(s.goal) }) : t('rev.goal.short', { short: money(s.goal - left), goal: money(s.goal) }));
      box.innerHTML = h; box.hidden = false;
    };
    draw(c);
    if (!conn || !conn.token || !navigator.onLine) return;
    try { var r = await Core.api(conn, 'income_month', { ym: ym }); if (r && r.ok) { await Core.kvSet(key, r); draw(r); } } catch (e) { /* the saved copy stays */ }
  }
  // A reminder on the Add screen near the end of a month (last 3 days) and the first days of the next (up to the 5th), until that month's review is saved.
  var MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], revAt = 0;
  function reviewTarget() {
    var d = todayStr(), y = +d.slice(0, 4), m = +d.slice(5, 7), day = +d.slice(8, 10), dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
    if (day >= dim - 2) return { sel: 'month0', ym: d.slice(0, 7), label: MONTHS_EN[m - 1] + ' ' + y };
    if (day <= 5) { var py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1; return { sel: 'month1', ym: py + '-' + pad(pm), label: MONTHS_EN[pm - 1] + ' ' + py }; }
    return null;
  }
  async function paintReview(fetchNew) {
    var box = $('revBox'); if (!box) return;
    var tg = reviewTarget(); if (!tg) { box.hidden = true; return; }
    var c = await Core.kvGet('reflections');
    if (fetchNew && conn && conn.token && navigator.onLine && Date.now() - revAt > 120000) {
      revAt = Date.now();
      try { var r = await Core.api(conn, 'reflections_list', {}); if (r && r.ok) { c = r; await Core.kvSet('reflections', r); } } catch (e) { /* keep the saved copy */ }
    }
    var done = (c && c.v === 1 && c.items.some(function (x) { return x.kind === 'Monthly' && x.label === tg.label; })) ||
      queue.some(function (e) { return e.kind === 'reflection' && !e.failed && e.payload.kind === 'Monthly' && String(e.payload.date).slice(0, 7) === tg.ym; });
    if (done) { box.hidden = true; return; }
    box.textContent = t('rev.prompt', { month: I18N.label(tg.label) }); box.setAttribute('data-sel', tg.sel); box.hidden = false;
  }
  function changeText(s, p) {
    var diff = Math.round((s.spent - p.spent) / p.spent * 100);
    return diff === 0 ? t('chg.same') : diff > 0 ? t('chg.up', { pct: Math.abs(diff) }) : t('chg.down', { pct: Math.abs(diff) });
  }
  function showStats(d, stale) {
    var s = d.stats, p = d.prev;
    var h = '<b>' + esc(I18N.label(s.label)) + '</b><br>';
    h += s.allowance !== null
      ? t('stats.spent.of', { amt: money(s.spent), allow: money(s.allowance), left: s.remaining < 0 ? t('over.by', { amt: money(s.remaining) }) : t('left.of', { amt: money(s.remaining) }) })
      : t('stats.spent', { amt: money(s.spent) });
    h += '<br>' + KAKEIBO.map(function (ty) { return typeLabel(ty) + ' ' + fmt(s.byType[ty]); }).join(' &middot; ');
    if (s.top && s.top.length) h += t('stats.top', { list: s.top.map(function (x) { return esc(x.category) + ' ' + fmt(x.amount); }).join(', ') });
    if (p && p.spent > 0) h += t('stats.prev', { label: esc(I18N.label(p.label)), amt: money(p.spent), change: changeText(s, p) });
    if (s.period === 'month' && s.leftAfterSpending !== null) h += t('stats.leftafter', { amt: (s.leftAfterSpending < 0 ? '-' : '') + money(s.leftAfterSpending), goal: money(s.goal) });
    if (stale) h += t('stats.last');
    $('refStats').innerHTML = h;
    paintRefIncome(s);
  }
  async function loadSummary() {
    var sel = $('refPeriod').value;
    renderReflectQs();
    var cached = await Core.kvGet('summary:' + sel);
    if (cached) showStats(cached, true); else $('refStats').textContent = t('sum.loading');
    if (!conn || !conn.token) return;
    try {
      var r = await Core.api(conn, 'summary', { period: periodKind(sel) === 'Weekly' ? 'week' : 'month', date: periodDate(sel) });
      if (sel !== $('refPeriod').value) return;
      if (r && r.ok) { var d = { stats: r.stats, prev: r.prev }; await Core.kvSet('summary:' + sel, d); showStats(d, false); }
      else if (r && r.error === 'Not authorised') needAuth(t('auth.short'));
    } catch (e) {
      if (!cached) $('refStats').textContent = t('sum.offline');
    }
  }

  // ---------- Month ----------
  var TYPE_COLORS = { Needs: '#2563eb', Wants: '#f59e0b', Culture: '#10b981', Extra: '#ef4444' };
  function monthDate(n) {
    var d0 = todayStr(), d = new Date(Date.UTC(+d0.slice(0, 4), +d0.slice(5, 7) - 1 - n, 1));
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + (n === 0 ? d0.slice(8, 10) : '01');
  }
  function short(n) { return n >= 1000 ? (Math.round(n / 100) / 10) + 'k' : String(Math.round(n)); }
  function barRow(label, value, pct, color) {
    return '<div class="bar"><span class="lab">' + esc(label) + '</span><div class="track"><div class="fill" style="width:' + Math.max(2, Math.min(100, pct)) + '%' +
      (color ? ';background:' + color : '') + '"></div></div><span class="val">' + esc(value) + '</span></div>';
  }
  function weeksSvg(weeks) {
    var n = weeks.length, bw = 300 / n, base = 92, top = 14, max = 1;
    weeks.forEach(function (w) { max = Math.max(max, w.spent, w.allowance || 0); });
    var out = '<svg class="chart" viewBox="0 0 300 110" role="img" aria-label="' + esc(t('chart.weeks')) + '">';
    weeks.forEach(function (w, i) {
      var x = i * bw + bw * 0.2, wd = bw * 0.6, hs = w.spent / max * (base - top), ha = w.allowance ? w.allowance / max * (base - top) : 0;
      var over = w.allowance && w.spent > w.allowance;
      if (ha) out += '<rect x="' + x.toFixed(1) + '" y="' + (base - ha).toFixed(1) + '" width="' + wd.toFixed(1) + '" height="' + ha.toFixed(1) + '" style="fill:none;stroke:var(--muted);stroke-dasharray:3 2"/>';
      out += '<rect x="' + x.toFixed(1) + '" y="' + (base - hs).toFixed(1) + '" width="' + wd.toFixed(1) + '" height="' + Math.max(hs, 0.5).toFixed(1) + '" style="fill:' + (over ? 'var(--err)' : 'var(--accent)') + '"/>';
      out += '<text x="' + (x + wd / 2).toFixed(1) + '" y="' + (base - Math.max(hs, ha) - 3).toFixed(1) + '" text-anchor="middle">' + short(w.spent) + '</text>';
      out += '<text x="' + (x + wd / 2).toFixed(1) + '" y="103" text-anchor="middle">' + esc(w.label) + '</text>';
    });
    return out + '<line x1="0" y1="' + base + '" x2="300" y2="' + base + '" style="stroke:var(--line)"/></svg>';
  }
  function daysSvg(days, today) {
    var n = days.length, bw = 300 / n, base = 56, max = 1;
    days.forEach(function (d) { max = Math.max(max, d.spent); });
    var out = '<svg class="chart" viewBox="0 0 300 70" role="img" aria-label="' + esc(t('chart.days')) + '">';
    days.forEach(function (d, i) {
      var h = d.spent / max * (base - 6);
      out += '<rect x="' + (i * bw + bw * 0.12).toFixed(1) + '" y="' + (base - h).toFixed(1) + '" width="' + (bw * 0.76).toFixed(1) + '" height="' + Math.max(h, d.spent ? 1 : 0).toFixed(1) +
        '" style="fill:' + (d.d === today ? 'var(--warn)' : 'var(--accent)') + '"/>';
    });
    [0, Math.floor((n - 1) / 2), n - 1].forEach(function (i, k) {
      if (k && i === 0) return;
      out += '<text x="' + (i * bw + bw / 2).toFixed(1) + '" y="67" text-anchor="middle">' + days[i].d + '</text>';
    });
    return out + '<line x1="0" y1="' + base + '" x2="300" y2="' + base + '" style="stroke:var(--line)"/></svg>';
  }
  function targetColor(f) { return f.status === 'reached' ? 'var(--ok)' : (f.status === 'behind' || f.status === 'overdue' || f.status === 'past') ? 'var(--warn)' : ''; }
  function targetMsg(f) {
    var days = daysBetween(todayStr(), f.targetDate);
    var m = f.status === 'reached' ? t('t.reached') : (f.status === 'overdue' || f.status === 'past') ? t('t.passed') : tn('t.days', days, { days: days });
    if (f.status === 'behind') m += t('t.behind', { needed: money(f.needed), planned: money(f.planned) });
    else if (f.status === 'on-track') m += t('t.ontrack');
    return m;
  }
  function targetLine(f) {
    var counted = f.counted !== undefined ? f.counted : f.balance;   // an older script sends only the balance
    return '<p class="meta" style="margin:0 0 6px">' + t(f.basis === 'collected' ? 't.line.coll' : 't.line', { bal: money(counted), target: money(f.target), date: esc(f.targetDate), msg: targetMsg(f) }) + '</p>';
  }
  function targetRow(f) { return barRow(f.name, f.progress + '%', f.progress, targetColor(f)) + targetLine(f); }
  // Compared with the month before, per category: this month so far is set against ALL of last month, so only "already more than" is flagged; a finished month shows the biggest rises and falls.
  function insightsHtml(s, p, n) {
    if (!p || !p.byCategory || !s.byCategory) return '';
    var was = {}, lab = esc(I18N.label(p.label)), rows = [];
    p.byCategory.forEach(function (c) { was[c.category] = c.amount; });
    s.byCategory.forEach(function (c) { var w = was[c.category] || 0, diff = c.amount - w; if (Math.abs(diff) >= Math.max(500, w * 0.1)) rows.push({ c: c.category, diff: diff }); });
    p.byCategory.forEach(function (c) { if (!s.byCategory.some(function (x) { return x.category === c.category; }) && n !== 0 && c.amount >= 500) rows.push({ c: c.category, diff: -c.amount }); });
    var up = rows.filter(function (r) { return r.diff > 0; }).sort(function (a, b) { return b.diff - a.diff; }).slice(0, 3);
    var down = n === 0 ? [] : rows.filter(function (r) { return r.diff < 0; }).sort(function (a, b) { return a.diff - b.diff; }).slice(0, 2);
    if (!up.length && !down.length) return '';
    var name = function (c) { return esc(catParts(c).name); };
    return '<h3 class="sec">' + esc(t('ins.title', { label: I18N.label(p.label) })) + '</h3>' +
      up.map(function (r) { return '<p class="meta neg" style="margin:2px 0">' + t(n === 0 ? 'ins.over' : 'ins.up', { cat: name(r.c), amt: esc(money(r.diff)), label: lab }) + '</p>'; }).join('') +
      down.map(function (r) { return '<p class="meta" style="margin:2px 0">' + t('ins.down', { cat: name(r.c), amt: esc(money(-r.diff)) }) + '</p>'; }).join('');
  }
  function showMonth(d, stale, n) {
    expData.month = d;
    var s = d.stats, p = d.prev, h = '<b>' + esc(I18N.label(s.label)) + '</b>';
    var left = s.remaining, isOver = left !== null && left < 0;
    h += '<div class="kpis"><div><small>' + esc(t('k.spent')) + '</small><b>' + money(s.spent) + '</b></div>' +
         '<div><small>' + esc(t('k.allow')) + '</small><b>' + (s.allowance === null ? '-' : money(s.allowance)) + '</b></div>' +
         '<div><small>' + esc(isOver ? t('k.over') : t('k.left')) + '</small><b class="' + (isOver ? 'neg' : '') + '">' + (left === null ? '-' : money(left)) + '</b></div></div>';
    if (s.allowance) {
      var lv = level(s.allowance, left), color = lv.lev === 2 ? 'var(--err)' : lv.lev === 1 ? 'var(--warn)' : '';
      h += barRow(t('m.used'), lv.pct + '%', lv.pct, color);
    }
    var days = n === 0 ? +todayStr().slice(8, 10) : (s.daily ? s.daily.length : 1);
    var note = [];
    if (s.count) note.push(t('m.perday', { amt: money(s.spent / days) }));
    if (s.fixedPaid) note.push(t('m.fixed', { amt: money(s.fixedPaid) }));
    if (s.savingsPaid) note.push(t('m.savings', { amt: money(s.savingsPaid) }));
    if (p && p.spent > 0) {
      var diff = Math.round((s.spent - p.spent) / p.spent * 100), lab = esc(I18N.label(p.label));
      note.push(diff === 0 ? t('m.same', { label: lab }) : diff > 0 ? t('m.up', { pct: Math.abs(diff), label: lab }) : t('m.down', { pct: Math.abs(diff), label: lab }));
    }
    if (note.length) h += '<p class="hint" style="margin:6px 0 0">' + note.join(' &middot; ') + '</p>';

    h += insightsHtml(s, p, n);
    h += '<div id="incBox"></div>';
    var total = 0; KAKEIBO.forEach(function (ty) { total += s.byType[ty]; });
    h += '<h3 class="sec">' + t('m.split') + '</h3>';
    if (!total) h += '<p class="hint">' + esc(t('m.nospend')) + '</p>';
    else {
      h += '<div class="donutw">' + donutSvg(s.byType, total) + '<div class="legend">' + KAKEIBO.map(function (ty) {
        return '<span><span class="dot" style="background:' + TYPE_COLORS[ty] + '"></span>' + esc(typeLabel(ty)) + ' ' + fmt(s.byType[ty]) + ' (' + Math.round(s.byType[ty] / total * 100) + '%)</span>';
      }).join('') + '</div></div>';
    }
    var cats = (s.byCategory || []).slice(0, 8);
    if (cats.length) {
      h += '<h3 class="sec">' + t('m.bycat') + '</h3>';
      var mr = monthRange(n);
      cats.forEach(function (c) { h += drillRow(c.category, mr.from, mr.to, fmt(c.amount), c.amount / cats[0].amount * 100); });
    }
    var als = d.allowances || [];
    if (als.length) {
      h += '<h3 class="sec">' + t('m.allow') + '</h3>' + als.map(function (a) {
        var pct = Math.min(100, a.pct);
        return barRow(a.person, fmt(a.spent) + ' / ' + fmt(a.allowance), pct, a.spent > a.allowance ? 'var(--err)' : a.pct >= (cfg.warnAt || 80) ? 'var(--warn)' : '');
      }).join('');
    }
    var lims = d.limits || [];
    if (lims.length) {
      h += '<h3 class="sec">' + t('m.limits') + '</h3>';
      lims.forEach(function (l) {
        var pct = Math.round(l.spent / l.limit * 100);
        h += barRow(l.category, fmt(l.spent) + ' / ' + fmt(l.limit), pct, l.spent > l.limit ? 'var(--err)' : pct >= ((cfg && cfg.warnAt) || 80) ? 'var(--warn)' : '');
      });
    }
    if (!lims.length) h += '<h3 class="sec">' + t('m.limits') + '</h3><p class="hint">' + esc(t('lim.none')) + '</p>';
    h += '<p><button class="small" type="button" data-limedit>' + esc(t('lim.edit')) + '</button></p>';
    if (s.weeks && s.weeks.length) h += '<h3 class="sec">' + t('m.byweek') + '</h3>' + weeksSvg(s.weeks);
    if (s.daily && s.daily.length) h += '<h3 class="sec">' + t('m.byday') + '</h3>' + daysSvg(s.daily, n === 0 ? +todayStr().slice(8, 10) : 0);
    if (d.funds && d.funds.length) {
      h += '<h3 class="sec">' + t('m.funds') + '</h3>' + d.funds.map(function (f) {
        return '<div class="bar"><span class="lab"><a class="link" data-fs="' + esc(f.name) + '">' + esc(f.name) + '</a></span><span class="val" style="flex:1;text-align:start;color:var(--text)">' +
          (f.balance < 0 ? t('m.fund.over', { amt: money(f.balance) }) : t('m.fund.ok', { amt: money(f.balance) })) + '</span></div>';
      }).join('');
    }
    var targets = n === 0 ? (d.targets || []).filter(function (f) { return f.target > 0 && f.targetDate; }) : [];
    if (targets.length) h += '<h3 class="sec">' + t('m.targets') + '</h3>' + targets.map(targetRow).join('');
    h += exportBar('month');
    if (stale) h += t('m.last');
    $('monBody').innerHTML = h;
    paintIncome(n, s.spent + (s.fixedPaid || 0));
  }
  // The period choices are chips; the hidden list stays as the one place the choice is kept.
  function renderMonChips() {
    var cur = $('monPeriod').value;
    $('monChips').innerHTML = Array.prototype.map.call($('monPeriod').options, function (o) {
      return '<button type="button" data-mp="' + o.value + '"' + (o.value === cur ? ' class="on"' : '') + '>' + esc(o.textContent) + '</button>';
    }).join('');
  }
  $('monChips').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-mp]'); if (!b) return;
    $('monPeriod').value = b.getAttribute('data-mp'); $('monPeriod').dispatchEvent(new Event('change'));
  });
  function donutSvg(byType, total) {
    var r = 44, C = 2 * Math.PI * r, off = 0, segs = '';
    KAKEIBO.forEach(function (ty) {
      if (!byType[ty]) return;
      var len = byType[ty] / total * C;
      segs += '<circle cx="60" cy="60" r="' + r + '" fill="none" stroke="' + TYPE_COLORS[ty] + '" stroke-width="16" stroke-dasharray="' + len.toFixed(2) + ' ' + (C - len).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 60 60)"/>';
      off += len;
    });
    return '<svg class="donut" viewBox="0 0 120 120" role="img" aria-label="' + esc(t('m.split')) + '">' + segs +
      '<text class="donut-c1" x="60" y="56" text-anchor="middle">' + esc(t('k.spent')) + '</text><text class="donut-c2" x="60" y="73" text-anchor="middle">' + fmt(total) + '</text></svg>';
  }
  // ---------- Edit monthly category limits (Settings column G) ----------
  function openLimits() {
    var cur = {}; ((cfg && cfg.budget && cfg.budget.limits) || []).forEach(function (l) { cur[l.category] = l.limit; });
    $('limRows').innerHTML = ((cfg && cfg.categories) || []).map(function (c, i) {
      return '<label for="lim' + i + '">' + esc(c) + '</label><input id="lim' + i + '" type="text" inputmode="numeric" autocomplete="off" data-limcat="' + esc(c) + '" data-was="' + (cur[c] || '') + '" value="' + (cur[c] || '') + '">';
    }).join('');
    paint($('limMsg'), '', ''); $('limForm').hidden = false; $('limForm').scrollIntoView();
  }
  async function saveLimits() {
    var out = {}, bad = false;
    Array.prototype.forEach.call($('limRows').querySelectorAll('input[data-limcat]'), function (i) {
      var v = i.value.replace(/[,\s]/g, '');
      if (v === i.getAttribute('data-was')) return;
      if (v !== '' && !/^\d{1,10}$/.test(v)) bad = true;
      out[i.getAttribute('data-limcat')] = v;
    });
    if (bad) { paint($('limMsg'), t('lim.bad'), 'err'); return; }
    if (!Object.keys(out).length) { $('limForm').hidden = true; return; }
    var r;
    try { r = await Core.api(conn, 'limits_set', { limits: out }); } catch (e) { paint($('limMsg'), t('lim.offline'), 'err'); return; }
    if (r && r.error === 'Not authorised') { needAuth(t('auth.short')); return; }
    if (!(r && r.ok)) { paint($('limMsg'), errText((r && r.error) || t('del.fail')), 'err'); return; }
    $('limForm').hidden = true;
    await loadConfig(); loadMonth();
  }
  $('revBox').addEventListener('click', function () { $('refPeriod').value = $('revBox').getAttribute('data-sel') || 'month0'; switchTab('reflect'); });
  $('upBox').addEventListener('click', function () { fsFund = '__bills'; switchTab('funds'); });
  $('limSave').addEventListener('click', saveLimits);
  $('limCancel').addEventListener('click', function () { $('limForm').hidden = true; });

  // ---------- Income and savings (private to each person) ----------
  var incN = -1;   // which month tab the open income box belongs to
  function incomeHtml(d, spent, n) {
    var ym = monthDate(n).slice(0, 7), items = (d.items || []).slice(), total = d.total || 0;
    var wait = queue.filter(function (e) { return e.kind === 'income' && !e.failed && String(e.payload.date).slice(0, 7) === ym; });
    wait.forEach(function (e) { total += Number(e.payload.amount) || 0; items.unshift({ id: e.id, date: e.payload.date, source: e.payload.source, amount: e.payload.amount, remarks: e.payload.remarks, wait: true }); });
    var left = total - spent, h = '<h3 class="sec">' + esc(t('inc.title')) + '</h3>';
    h += '<div class="kpis"><div><small>' + esc(t('inc.income')) + '</small><b>' + money(total) + '</b></div><div><small>' + esc(t('inc.spent')) + '</small><b>' + money(spent) + '</b></div>' +
         '<div><small>' + esc(t('inc.left')) + '</small><b class="' + (left < 0 ? 'neg' : '') + '">' + (left < 0 ? '-' : '') + money(Math.abs(left)) + '</b></div></div>';
    if (total > 0) h += '<p class="hint" style="margin:0 0 6px">' + esc(t('inc.rate', { pct: Math.round(left / total * 100) })) + '</p>';
    h += items.length ? items.map(function (x) {
      return '<div class="bar"><span class="lab" style="flex:1">' + esc(x.source) + '<small class="meta" style="display:block">' + esc(x.date) + (x.remarks ? ' &middot; ' + esc(x.remarks) : '') + (x.wait ? ' &middot; ' + esc(t('q.waitItem')) : '') + '</small></span><span class="val" style="color:var(--text)">' + money(x.amount) + '</span>' +
        (x.wait ? '' : ' <button class="small danger" type="button" data-incdel="' + esc(x.id) + '">' + esc(t('hist.delete')) + '</button>') + '</div>';
    }).join('') : '<p class="hint">' + esc(t('inc.none')) + '</p>';
    return h + '<p><button class="small" type="button" id="incAdd">' + esc(t('inc.add')) + '</button></p>';
  }
  async function paintIncome(n, spent) {
    var box = $('incBox'); if (!box) return;
    var ym = monthDate(n).slice(0, 7), key = 'income:' + ym, c = await Core.kvGet(key);
    incN = n;
    box.innerHTML = incomeHtml(c || { items: [], total: 0 }, spent, n);
    if (!conn || !conn.token) return;
    try {
      var r = await Core.api(conn, 'income_month', { ym: ym });
      if (r && r.ok) { await Core.kvSet(key, r); if (incN === n && $('incBox') === box) box.innerHTML = incomeHtml(r, spent, n); }
    } catch (e) { /* offline: the saved copy stays on screen */ }
  }
  async function saveIncome() {
    var amt = parseFloat(String($('incAmt').value).replace(/,/g, ''));
    if (!(amt > 0)) { paint($('incMsg'), t('inc.bad'), 'err'); return; }
    var id = newId(), date = $('incDate').value || todayStr();
    var entry = { id: id, savedAt: Date.now(), kind: 'income', payload: { action: 'income_add', id: id, amount: amt, source: $('incSrc').value.trim() || 'Income', date: date, remarks: $('incNote').value.trim() } };
    await Core.qPut(entry); queue.push(entry);
    $('incAmt').value = ''; $('incNote').value = ''; $('incForm').hidden = true; paint($('incMsg'), '', '');
    renderAll(); registerBackgroundSync(); await runSync();
    if (screen === 'main' && tab === 'month') loadMonth();
  }
  async function deleteIncome(id) {
    if (!confirm(t('inc.delask'))) return;
    var r;
    try { r = await Core.api(conn, 'income_delete', { id: id }); } catch (err) { msg(t('del.offline'), 'err'); return; }
    if (r && r.error === 'Not authorised') { needAuth(t('auth.short')); return; }
    if (!(r && r.ok)) { msg(errText((r && r.error) || t('del.fail')), 'err'); return; }
    loadMonth();
  }
  async function loadMonth() {
    renderMonChips();
    var sel = +$('monPeriod').value;
    if (sel === 5) { await loadTrends(); return; }
    if (sel === 6) { await loadRange(); return; }
    if (sel >= 3) { await loadYear(sel - 3); return; }   // "This year" and "Last year"
    var n = sel, date = monthDate(n), key = 'month:' + date.slice(0, 7);
    var cached = await Core.kvGet(key);
    if (cached) showMonth(cached, true, n); else $('monBody').innerHTML = '<p class="hint">' + esc(t('sum.loading')) + '</p>';
    if (!conn || !conn.token) return;
    try {
      var r = await Core.api(conn, 'summary', { period: 'month', date: date, detail: true });
      if (n !== +$('monPeriod').value) return;
      if (r && r.ok) { var d = { stats: r.stats, prev: r.prev, funds: r.funds || [], targets: r.targets || [], limits: r.limits || [], allowances: r.allowances || [] }; await Core.kvSet(key, d); showMonth(d, false, n); }
      else if (r && r.error === 'Not authorised') needAuth(t('auth.short'));
    } catch (e) {
      if (!cached) $('monBody').innerHTML = t('m.offline');
    }
  }

  // ---------- Reports: the year report with its monthly scorecard ----------
  function scCell(n) { return n === null || n === undefined ? '-' : (n < 0 ? '-' : '') + short(Math.abs(n)); }
  function splitBlock(byType) {
    var total = 0; KAKEIBO.forEach(function (ty) { total += byType[ty]; });
    if (!total) return '<p class="hint">' + esc(t('m.nospend')) + '</p>';
    return '<div class="stack">' + KAKEIBO.map(function (ty) {
      return byType[ty] ? '<div style="width:' + (byType[ty] / total * 100).toFixed(1) + '%;background:' + TYPE_COLORS[ty] + '"></div>' : '';
    }).join('') + '</div><div class="legend">' + KAKEIBO.map(function (ty) {
      return '<span><span class="dot" style="background:' + TYPE_COLORS[ty] + '"></span>' + esc(typeLabel(ty)) + ' ' + fmt(byType[ty]) + ' (' + Math.round(byType[ty] / total * 100) + '%)</span>';
    }).join('') + '</div>';
  }
  function rankBars(list, labelKey) {
    var max = list.length ? list[0].amount || 1 : 1;
    return list.map(function (x) { return barRow(x[labelKey], fmt(x.amount), x.amount / max * 100); }).join('');
  }
  function showYear(d, stale) {
    expData.year = d;
    var T = d.totals, h = '<b>' + esc(t('yr.title', { year: d.year })) + '</b>';
    if (!d.months.length || (T.spent === 0 && T.fixedPaid === 0 && T.income === 0)) { $('monBody').innerHTML = h + '<p class="hint">' + esc(t('yr.nodata')) + '</p>'; return; }
    var hasInc = T.income > 0;
    var kpi = function (label, value, neg) { return '<div><small>' + esc(label) + '</small><b class="' + (neg ? 'neg' : '') + '">' + value + '</b></div>'; };
    h += '<div class="kpis">' + kpi(t('yr.income'), hasInc ? money(T.income) : '-') + kpi(t('yr.spent'), money(T.spent)) +
         kpi(t('yr.left'), hasInc ? signed(T.left) : '-', hasInc && T.left < 0) + '</div>';
    h += '<div class="kpis">' + kpi(t('yr.rate'), T.savingsRate === null ? '-' : T.savingsRate + '%', T.savingsRate !== null && T.savingsRate < 0) +
         kpi(t('yr.goal'), T.goalMonths ? esc(t('yr.goal.val', { met: T.goalMet, n: T.goalMonths })) : '-') +
         kpi(t('yr.over'), hasInc ? esc(tn('yr.over.val', T.overAllowance)) : '-', hasInc && T.overAllowance > 0) + '</div>';
    var note = [t('yr.avg') + ': ' + money(T.avgSpent)];
    if (d.prev && d.prev.spent > 0) {
      var diff = Math.round((T.spent - d.prev.spent) / d.prev.spent * 100);
      note.push(diff === 0 ? t('yr.vs.same', { year: d.prev.year }) : diff > 0 ? t('yr.vs.up', { pct: Math.abs(diff), year: d.prev.year }) : t('yr.vs.down', { pct: Math.abs(diff), year: d.prev.year }));
    }
    h += '<p class="hint" style="margin:6px 0 0">' + note.join(' &middot; ') + '</p>';

    h += '<h3 class="sec">' + esc(t('sc.title')) + '</h3><table class="tbl sc"><thead><tr><th>' + esc(t('sc.h.month')) + '</th><th>' + esc(t('sc.h.income')) + '</th><th>' +
         esc(t('sc.h.spent')) + '</th><th>' + esc(t('sc.h.left')) + '</th><th>' + esc(t('sc.h.goal')) + '</th></tr></thead><tbody>' +
      d.months.map(function (m) {
        var over = m.variance !== null && m.variance < 0;
        return '<tr><td>' + esc(I18N.label(MON3[+m.month.slice(5, 7) - 1])) + '</td><td>' + scCell(m.income) + '</td><td class="' + (over ? 'no' : '') + '">' + scCell(m.spent) +
               '</td><td class="' + (m.left !== null && m.left < 0 ? 'no' : '') + '">' + scCell(m.left) + '</td><td>' +
               (m.goalMet === null ? '&ndash;' : m.goalMet ? '<span class="yes">\u2713</span>' : '<span class="no">\u2717</span>') + '</td></tr>';
      }).join('') +
      '<tr class="total"><td>' + esc(t('sc.total')) + '</td><td>' + (hasInc ? scCell(T.income) : '-') + '</td><td>' + scCell(T.spent) + '</td><td>' + (hasInc ? scCell(T.left) : '-') +
      '</td><td>' + (T.goalMonths ? T.goalMet + '/' + T.goalMonths : '&ndash;') + '</td></tr></tbody></table><p class="meta">' + esc(t('sc.note')) + '</p>';

    var hl = [];
    if (T.highest) hl.push(esc(t('yr.high')) + ': <b>' + esc(monthText(T.highest.month)) + '</b> ' + money(T.highest.spent));
    if (T.lowest) hl.push(esc(t('yr.low')) + ': <b>' + esc(monthText(T.lowest.month)) + '</b> ' + money(T.lowest.spent));
    if (d.biggest) hl.push(esc(t('yr.big')) + ': <b>' + money(d.biggest.amount) + '</b> &middot; ' + esc(d.biggest.category) + ' &middot; ' + esc(d.biggest.date) +
                           (d.biggest.remarks ? ' &middot; ' + esc(d.biggest.remarks) : '') + (d.biggest.person ? ' &middot; ' + esc(d.biggest.person) : ''));
    if (hl.length) h += '<p class="hint" style="margin:10px 0 0">' + hl.join('<br>') + '</p>';

    h += '<h3 class="sec">' + t('m.split') + '</h3>' + splitBlock(d.byType);
    var cats = (d.categories || []).slice(0, 8);
    if (cats.length) h += '<h3 class="sec">' + esc(t('yr.cats')) + '</h3>' + cats.map(function (c) { return drillRow(c.category, d.year + '-01-01', d.year + '-12-31', fmt(c.amount) + ' (' + c.pct + '%)', c.amount / cats[0].amount * 100); }).join('');
    if ((d.people || []).length > 1) h += '<h3 class="sec">' + esc(t('yr.people')) + '</h3>' + rankBars(d.people, 'person');
    if ((d.payGroups || []).length > 1) h += '<h3 class="sec">' + esc(t('yr.paygroup')) + '</h3>' + rankBars(d.payGroups, 'group');
    if ((d.payments || []).length > 1) h += '<h3 class="sec">' + esc(t('yr.pay')) + '</h3>' + rankBars(d.payments, 'mode');
    if ((d.funds || []).length) {
      h += '<h3 class="sec">' + esc(t('yr.funds')) + '</h3>' + d.funds.map(function (f) {
        return '<p class="hint" style="margin:0 0 4px">' + esc(t('yr.fund.line', { name: f.name, start: money(f.startBalance), c: money(f.collected), s: money(f.spent), end: signed(f.endBalance) })) + '</p>';
      }).join('');
    }
    h += exportBar('year');
    if (stale) h += t('m.last');
    $('monBody').innerHTML = h;
  }
  async function loadYear(which) {
    var year = +todayStr().slice(0, 4) - which, key = 'year:' + year, sel = which + 3;
    var cached = await Core.kvGet(key);
    if (cached && cached.v === 1) showYear(cached, true); else { cached = null; $('monBody').innerHTML = '<p class="hint">' + esc(t('sum.loading')) + '</p>'; }
    if (!conn || !conn.token) return;
    try {
      var r = await Core.api(conn, 'year_report', { year: year });
      if (+$('monPeriod').value !== sel) return;
      if (r && r.ok) { await Core.kvSet(key, r); showYear(r, false); }
      else if (r && r.error === 'Not authorised') needAuth(t('auth.short'));
    } catch (e) {
      if (!cached) $('monBody').innerHTML = t('yr.offline');
    }
  }

  // ---------- Funds: the overview of every fund ----------
  // Fund chips: All funds and each fund. Loans, Bills, Move money and Zakat are opened from More.
  function renderFsChips() {
    var cur = $('fsPick').value;
    $('fsChips').innerHTML = Array.prototype.filter.call($('fsPick').options, function (o) { return o.value === '__all' || o.value.indexOf('__') !== 0; }).map(function (o) {
      return '<button type="button" data-fp="' + esc(o.value) + '"' + (o.value === cur ? ' class="on"' : '') + '>' + esc(o.textContent) + '</button>';
    }).join('');
  }
  $('fsChips').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-fp]'); if (!b) return;
    $('fsPick').value = b.getAttribute('data-fp'); $('fsPick').dispatchEvent(new Event('change'));
  });
  function fundCard(f) {
    var h = '<div class="fundcard" data-fo="' + esc(f.name) + '"><div class="fchead"><b>' + esc(f.name) + '</b><b class="' + (f.balance < 0 ? 'neg' : '') + '">' + signed(f.balance) + '</b></div>';
    if (f.target > 0 && f.targetDate) h += barRow(t('fo.st.' + (f.status === 'on-track' ? 'ontrack' : f.status)), f.progress + '%', f.progress, targetColor(f)) + targetLine(f);
    else h += '<p class="meta" style="margin:0 0 4px">' + esc(t('fo.notarget')) + '</p>';
    return h + '<div class="meta">' + t('fo.collected', { c: money(f.collectedToDate), s: money(f.spentToDate) }) + '</div>' +
           '<div class="meta">' + esc(t('fo.month', { c: money(f.thisMonthCollected), s: money(f.thisMonthSpent) })) + '</div></div>';
  }
  function showOverview(d, stale) {
    expData.overview = d;
    var tot = d.totals;
    var h = '<div class="kpis"><div><small>' + esc(t('fo.balance')) + '</small><b class="' + (tot.balance < 0 ? 'neg' : '') + '">' + signed(tot.balance) + '</b></div>' +
            '<div><small>' + esc(t('fo.togo')) + '</small><b>' + (tot.target > 0 ? money(tot.remaining) : '-') + '</b></div>' +
            '<div><small>' + esc(t('fo.behind')) + '</small><b class="' + (tot.behind ? 'neg' : '') + '">' + tot.behind + '</b></div></div>' +
            '<p class="hint" style="margin:0 0 4px">' + esc(t('fo.hint')) + '</p>' + (d.funds || []).map(fundCard).join('') +
            '<p style="text-align:center;margin:14px 0 0"><button class="small" type="button" data-fstr="">' + esc(t('xf.btn')) + '</button> <button class="small" type="button" data-fszk>' + esc(t('fo.zakat')) + '</button></p>';
    h += exportBar('overview');
    if (stale) h += t('m.last');
    $('fsBody').innerHTML = h;
  }
  async function loadOverview() {
    var key = 'funds:all', cached = await Core.kvGet(key);
    if (cached && cached.v === 1) showOverview(cached, true); else { cached = null; $('fsBody').innerHTML = '<p class="hint">' + esc(t('sum.loading')) + '</p>'; }
    if (!conn || !conn.token) return;
    try {
      var r = await Core.api(conn, 'funds_overview');
      if ($('fsPick').value !== '__all') return;
      if (r && r.ok) { await Core.kvSet(key, r); showOverview(r, false); }
      else if (r && r.error === 'Not authorised') needAuth(t('auth.short'));
    } catch (e) {
      if (!cached) $('fsBody').innerHTML = t('fo.offline');
    }
  }

  // ---------- Funds: the statement for one fund ----------
  var MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function monthText(ym) { return I18N.label(MON3[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4)); }
  function signed(n) { return (n < 0 ? '-' : '') + money(n); }

  // Rows for deposits or for spending. Entries from before the ledger started are shown in grey (and not counted).
  function entryRows(list) {
    return list.map(function (e) {
      return '<div class="qrow' + (e.counted ? '' : ' old') + '"><div><b>' + esc(money(e.amount)) + '</b> &middot; ' + esc(e.person) + '</div><div class="meta">' + esc(e.date) + ' ' + esc(e.time) +
             (e.payment ? ' &middot; ' + esc(e.payment) : '') + (e.remarks ? ' &middot; ' + esc(e.remarks) : '') + (e.transfer ? ' &middot; ' + esc(t('xf.tag')) : '') + '</div></div>';
    }).join('');
  }
  function entrySection(title, emptyKey, totalKey, list, count, total) {
    var h = '<h3 class="sec">' + esc(title) + '</h3>';
    if (!list.length) return h + '<p class="hint">' + esc(t(emptyKey)) + '</p>';
    h += '<p class="hint" style="margin:0 0 4px">' + esc(tn(totalKey, count, { amt: money(total) })) + '</p>' + entryRows(list);
    if (list.length >= 100) h += '<p class="meta">' + esc(t('fs.more', { n: 100, total: '100+' })) + '</p>';
    return h;
  }
  function showFund(d, stale) {
    expData.fund = d;
    var f = d.fund, h = '';
    h += '<div class="kpis"><div><small>' + esc(t('fs.balance')) + '</small><b class="' + (f.balance < 0 ? 'neg' : '') + '">' + signed(f.balance) + '</b></div>' +
         '<div><small>' + esc(t('fs.collected')) + '</small><b>' + money(f.collectedToDate) + '</b></div>' +
         '<div><small>' + esc(t('fs.paid')) + '</small><b>' + money(f.spentToDate) + '</b></div></div>';
    if (f.opening) h += '<p class="meta" style="margin:0 0 6px">' + esc(t('fs.opening', { amt: money(f.opening) })) + '</p>';
    if (f.target > 0 && f.targetDate) {
      h += '<div class="kpis"><div><small>' + esc(t('fs.target')) + '</small><b>' + money(f.target) + '</b></div>' +
           '<div><small>' + esc(t('fs.togo')) + '</small><b>' + money(f.remaining) + '</b></div></div>' + targetRow(f) +
           (f.basis ? '<p class="meta" style="margin:0 0 6px">' + esc(t(f.basis === 'collected' ? 'fs.basis.coll' : 'fs.basis.bal')) + '</p>' : '');
    } else {
      h += '<p class="hint">' + esc(t('fs.notarget')) + '</p>';
    }
    var ms = d.months || [];
    if (ms.length) {
      h += '<h3 class="sec">' + esc(t('fs.months')) + '</h3><table class="tbl"><thead><tr><th>' + esc(t('fs.h.month')) + '</th><th>' + esc(t('fs.h.set')) +
           '</th><th>' + esc(t('fs.h.paid')) + '</th><th>' + esc(t('fs.h.bal')) + '</th></tr></thead><tbody>' +
        ms.slice().reverse().map(function (m) {
          return '<tr><td>' + esc(monthText(m.month)) + '</td><td>' + fmt(m.collected) + '</td><td>' + fmt(m.spent) + '</td><td class="' + (m.balance < 0 ? 'neg' : '') + '">' +
                 (m.balance < 0 ? '-' : '') + fmt(m.balance) + '</td></tr>';
        }).join('') + '</tbody></table>';
    }
    h += entrySection(t('fs.deposits'), 'fs.nodep', 'fs.dep.total', d.deposits || [], d.depositCount || 0, d.depositTotal || 0);
    h += entrySection(t('fs.spending'), 'fs.nospend', 'fs.spend.total', d.dispersals || [], d.dispersalCount || 0, d.dispersalTotal || 0);
    if (d.earlierCount) h += '<p class="meta">' + esc(tn('fs.earlier', d.earlierCount, { month: monthText(f.ledgerStart) })) + '</p>';
    h += '<button class="primary dep" type="button" data-fsdep="' + esc(f.name) + '">' + esc(t('fs.depbtn')) + '</button>' +
         '<button class="primary" type="button" data-fspay="' + esc(f.name) + '">' + esc(t('fs.paybtn')) + '</button>' +
         '<button class="small" type="button" data-fstr="' + esc(f.name) + '">' + esc(t('xf.btn')) + '</button>';
    h += exportBar('fund');
    if (stale) h += t('m.last');
    $('fsBody').innerHTML = h;
  }
  async function loadFunds() {
    var list = (cfg && cfg.funds) || [];
    fill($('fsPick'), ['__all'].concat(list.map(function (f) { return f.name; }), ['__loans', '__bills', '__transfer', '__zakat']), function (v) { return v === '__all' ? t('fo.all') : v === '__zakat' ? t('zk.pick') : v === '__loans' ? t('ln.pick') : v === '__bills' ? t('bn.pick') : v === '__transfer' ? t('xf.pick') : v; });
    if (!cfg) { $('fsBody').innerHTML = '<p class="hint">' + esc(t('sum.loading')) + '</p>'; return; }
    var want = fsFund || '__all';
    if (want !== '__all' && want !== '__zakat' && want !== '__loans' && want !== '__bills' && want !== '__transfer' && !list.some(function (f) { return f.name === want; })) want = '__all';
    $('fsPick').value = want; fsFund = want; renderFsChips();
    $('fsBody').hidden = want === '__zakat' || want === '__loans' || want === '__bills' || want === '__transfer'; $('trBody').hidden = want !== '__transfer'; $('zkBody').hidden = want !== '__zakat'; $('lnBody').hidden = want !== '__loans'; $('bnBody').hidden = want !== '__bills';
    if (want === '__transfer') { await loadTransfers(); return; }   // moving money between funds
    if (want === '__bills') { await loadBills(); return; }   // bills and committees
    if (want === '__loans') { await loadLoans(); return; }   // loans and lending
    if (want === '__zakat') { await loadZakat(); return; }   // the Zakat calculator
    if (!list.length) { $('fsBody').innerHTML = '<p class="hint">' + esc(t('fs.none')) + '</p>'; return; }
    if (want === '__all') { await loadOverview(); return; }   // the first view: every fund on one screen
    var name = want;
    var key = 'fund:' + norm(name);
    var cached = await Core.kvGet(key);
    if (cached && cached.v === 2) showFund(cached, true); else { cached = null; $('fsBody').innerHTML = '<p class="hint">' + esc(t('sum.loading')) + '</p>'; }   // a statement saved by an older version is ignored
    if (!conn || !conn.token) return;
    try {
      var r = await Core.api(conn, 'fund_statement', { fund: name });
      if (name !== $('fsPick').value) return;
      if (r && r.ok) { await Core.kvSet(key, r); showFund(r, false); }
      else if (r && r.error === 'Not authorised') needAuth(t('auth.short'));
      else if (!cached) $('fsBody').innerHTML = '<p class="hint">' + esc(errText((r && r.error) || '')) + '</p>';
    } catch (e) {
      if (!cached) $('fsBody').innerHTML = t('fs.offline');
    }
  }


  // ---------- Funds: moving money from one fund to another ----------
  var trState = null, trData = null;
  function trOptions(sel, skip) {
    var bal = {}; ((trData && trData.balances) || []).forEach(function (b) { bal[b.name] = b.balance; });
    return '<option value=""></option>' + ((cfg && cfg.funds) || []).filter(function (f) { return f.name !== skip; }).map(function (f) {
      return '<option value="' + esc(f.name) + '"' + (f.name === sel ? ' selected' : '') + '>' + esc(f.name + (bal[f.name] !== undefined ? ' (' + signed(bal[f.name]) + ')' : '')) + '</option>';
    }).join('');
  }
  function renderTransfers(stale) {
    var st = trState || (trState = { from: '', to: '', note: '', msg: null, cid: newId().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) });
    var h = '<h3 class="sec" style="margin-top:0">' + esc(t('xf.title')) + '</h3><p class="hint">' + esc(t('xf.intro')) + '</p>';
    if (st.msg) h += '<p class="' + (st.msg.bad ? 'err' : 'hint') + '" id="trNote">' + esc(st.msg.text) + '</p>';
    h += '<label for="trFrom">' + esc(t('xf.from')) + '</label><select id="trFrom">' + trOptions(st.from, '') + '</select>' +
         '<label for="trTo">' + esc(t('xf.to')) + '</label><select id="trTo">' + trOptions(st.to, st.from) + '</select>' +
         '<label for="trAmount">' + esc(t('xf.amount')) + '</label><input id="trAmount" type="text" inputmode="decimal" autocomplete="off">' +
         '<label for="trDate">' + esc(t('xf.date')) + '</label><input id="trDate" type="date">' +
         '<label for="trNote">' + esc(t('xf.note')) + '</label><input id="trNote" type="text" maxlength="100" autocomplete="off" value="' + esc(st.note) + '">' +
         '<p id="trFmsg" class="err"></p><button class="primary" type="button" data-trsave>' + esc(t('xf.save')) + '</button>';
    var list = (trData && trData.transfers) || [];
    h += '<h3 class="sec">' + esc(t('xf.recent')) + '</h3>';
    h += list.length ? list.map(function (x) {
      return '<div class="qrow"><div><b>' + esc(money(x.amount)) + '</b> &middot; ' + esc(x.from) + ' &rarr; ' + esc(x.to) + '</div><div class="meta">' + esc(x.date) + ' ' + esc(x.time) + ' &middot; ' + esc(x.mine ? t('hh.you') : x.by) + (x.note ? ' &middot; ' + esc(x.note) : '') + '</div>' +
             (x.mine ? '<button class="small danger" type="button" data-trundo="' + esc(x.cid) + '">' + esc(t('xf.undo')) + '</button>' : '') + '</div>';
    }).join('') : '<p class="hint">' + esc(t('xf.none')) + '</p>';
    $('trBody').innerHTML = h + (stale ? t('m.last') : '');
    $('trDate').value = st.date || todayStr(); if (st.amount) $('trAmount').value = st.amount;
  }
  function trKeep() {
    if (!$('trFrom') || !trState) return;
    trState.from = $('trFrom').value; trState.to = $('trTo').value; trState.note = $('trNote').value; trState.amount = $('trAmount').value; trState.date = $('trDate').value;
  }
  async function loadTransfers() {
    var c = await Core.kvGet('transfers');
    if (c && c.v === 1) { trData = c; renderTransfers(true); } else if (!trData) renderTransfers(false);
    if (!conn || !conn.token) return;
    try {
      var r = await Core.api(conn, 'fund_transfers', {});
      if (r && r.ok) { trData = r; await Core.kvSet('transfers', r); if ($('fsPick').value === '__transfer') { trKeep(); renderTransfers(false); } }
      else if (r && r.error === 'Not authorised') needAuth(t('auth.short'));
    } catch (e) { /* the form still works when the list cannot load; saving needs a connection anyway */ }
  }
  async function trCall(action, params, okText) {
    if (!navigator.onLine || !conn || !conn.token) { trState.msg = { text: t('xf.offline'), bad: true }; renderTransfers(false); return; }
    try {
      var r = await Core.api(conn, action, params);
      if (r && r.ok) {
        trState = { from: '', to: '', note: '', msg: { text: okText, bad: false }, cid: newId().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) };
        trData = r.transfers ? r : trData;
        (await Core.kvKeys()).forEach(function (k) { if (/^(fund|funds):/.test(String(k)) || k === 'transfers') Core.kvDel(k); });
        renderTransfers(false);   // show the cleared form at once, so the later refresh does not bring the old values back
        await loadTransfers(); return;
      }
      if (r && r.error === 'Not authorised') { needAuth(t('auth.short')); return; }
      trState.msg = { text: errText((r && r.error) || ''), bad: true };
    } catch (e) { trState.msg = { text: t('xf.offline'), bad: true }; }
    renderTransfers(false);
  }
  function trSave() {
    trKeep(); var st = trState, say = function (k) { $('trFmsg').textContent = t(k); };
    var amount = parseFloat(String(st.amount || '').replace(/,/g, ''));
    if (!st.from || !st.to) { say('xf.err.pick'); return; }
    if (st.from === st.to) { say('err.Choose two different funds'); return; }
    if (!(amount > 0)) { say('xf.err.amount'); return; }
    var cid = st.cid;   // the same id on a retry, so a second tap can never move the money twice
    trCall('fund_transfer', { from: st.from, to: st.to, amount: amount, date: st.date || todayStr(), note: String(st.note || '').trim(), cid: cid }, t('xf.done', { amt: money(amount), from: st.from, to: st.to }));
  }

  // ---------- connection check ----------
  var DIAG_MARK = { ok: '\u2713', bad: '\u2717', warn: '!', skip: '\u2013' };
  function verNum(v) { return String(v || '0').split('.').map(function (x) { return parseInt(x, 10) || 0; }); }
  function verLess(a, b) {
    var x = verNum(a), y = verNum(b);
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var d = (x[i] || 0) - (y[i] || 0); if (d) return d < 0; }
    return false;
  }
  function agoText(iso) {
    var days = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
    return days <= 0 ? t('diag.today') : tn('diag.days', days);
  }
  async function diagChecks() {
    var out = [];
    var add = function (status, title, text) { out.push({ status: status, title: title, text: text }); };
    add('ok', t('diag.app.t'), t('diag.app', { v: APP_VERSION }));
    var api = conn && conn.api, goodLink = false;
    if (!api) add('bad', t('diag.link.t'), t('diag.link.none'));
    else if (!/^https:\/\/script\.google\.com\/macros\/s\/[^\/?#]+\/exec$/.test(api)) add('bad', t('diag.link.t'), t('diag.link.bad'));
    else { goodLink = true; add('ok', t('diag.link.t'), t('diag.link.ok')); }
    var online = navigator.onLine;
    add(online ? 'ok' : 'bad', t('diag.net.t'), online ? t('diag.net.ok') : t('diag.net.bad'));

    // does the script answer at all, and which version is it?
    var reached = false, ver = '';
    if (!goodLink || !online) add('skip', t('diag.ping.t'), t('diag.skip'));
    else {
      var timer = null;
      try {
        var ctl = typeof AbortController === 'function' ? new AbortController() : null;
        if (ctl) timer = setTimeout(function () { ctl.abort(); }, 12000);
        var r = await fetch(api + '?ping=1', ctl ? { signal: ctl.signal } : undefined);
        var txt = await r.text();
        var j = null; try { j = JSON.parse(txt); } catch (e) { j = null; }
        if (j && j.ok) { reached = true; ver = j.version || ''; add('ok', t('diag.ping.t'), t('diag.ping.ok', { v: ver || t('diag.ver.unknown') })); }
        else add('bad', t('diag.ping.t'), t('diag.ping.page'));
      } catch (e) {
        add('bad', t('diag.ping.t'), e && e.name === 'AbortError' ? t('diag.ping.slow') : t('diag.ping.unreach'));
      }
      if (timer) clearTimeout(timer);
    }
    if (!reached) add('skip', t('diag.ver.t'), t('diag.skip'));
    else if (!ver || verLess(ver, MIN_SCRIPT)) add('bad', t('diag.ver.t'), t('diag.ver.old', { v: ver || t('diag.ver.unknown') }));
    else add('ok', t('diag.ver.t'), t('diag.ver.ok', { v: ver }));

    // signed in? and what the script says about itself
    var h = null;
    if (!conn || !conn.token) add(reached ? 'warn' : 'skip', t('diag.auth.t'), reached ? t('diag.auth.none') : t('diag.skip'));
    else if (!reached) add('skip', t('diag.auth.t'), t('diag.skip'));
    else {
      try {
        var res = await Core.api(conn, 'health');
        if (res && res.ok) { h = res; add('ok', t('diag.auth.t'), t('diag.auth.ok', { person: conn.person })); }
        else if (res && res.error === 'Not authorised') add('bad', t('diag.auth.t'), t('diag.auth.bad'));
        else if (res && /unknown action/i.test(res.error || '')) add('bad', t('diag.auth.t'), t('diag.ver.old', { v: ver || t('diag.ver.unknown') }));
        else add('bad', t('diag.auth.t'), errText((res && res.error) || ''));
      } catch (e) { add('bad', t('diag.auth.t'), t('diag.ping.page')); }
    }
    if (h) {
      var missing = Object.keys(h.triggers || {}).filter(function (k) { return !h.triggers[k]; });
      if (missing.length) add('warn', t('diag.jobs.t'), t('diag.jobs.bad', { list: missing.map(function (k) { return t('diag.job.' + k); }).join(', ') }));
      else add('ok', t('diag.jobs.t'), t('diag.jobs.ok'));
      var lb = h.lastBackup;
      if (!lb) add('warn', t('diag.backup.t'), t('diag.backup.none'));
      else if (!lb.ok) add('bad', t('diag.backup.t'), t('diag.backup.fail', { err: lb.error || '' }));
      else if (Date.now() - new Date(lb.at).getTime() > 10 * 864e5) add('warn', t('diag.backup.t'), t('diag.backup.old', { when: agoText(lb.at) }));
      else add('ok', t('diag.backup.t'), t('diag.backup.ok', { when: agoText(lb.at) }));
      if (typeof h.emailQuota === 'number') add(h.emailQuota < 10 ? 'warn' : 'ok', t('diag.mail.t'), t(h.emailQuota < 10 ? 'diag.mail.low' : 'diag.mail.ok', { n: h.emailQuota }));
      if (h.missingTabs && h.missingTabs.length) add('bad', t('diag.tabs.t'), t('diag.tabs.bad', { list: h.missingTabs.join(', ') }));
      else add('ok', t('diag.tabs.t'), t('diag.tabs.ok'));
      if (h.payments && h.payments.entriesNotInList > 0) add('warn', t('diag.pay.t'), t('diag.pay.bad', { n: h.payments.entriesNotInList, list: (h.payments.modes || []).join(', ') }));
      else if (h.payments) add('ok', t('diag.pay.t'), t('diag.pay.ok'));   // an older script sends no count: no line
    }
    var q = [];
    try { q = await Core.qAll(); } catch (e) { q = []; }
    var failed = q.filter(function (e) { return e.failed; }).length, waiting = q.length - failed;
    if (failed) add('bad', t('diag.queue.t'), t('diag.queue.fail', { n: failed }) + (waiting ? ' ' + t('diag.queue.wait', { n: waiting }) : ''));
    else if (waiting) add('warn', t('diag.queue.t'), t('diag.queue.wait', { n: waiting }));
    else add('ok', t('diag.queue.t'), t('diag.queue.ok'));
    return out;
  }
  function renderDiag() {
    $('diagList').innerHTML = diagItems.map(function (x) {
      return '<div class="drow ' + x.status + '"><span class="dmark">' + DIAG_MARK[x.status] + '</span><div><b>' + esc(x.title) + '</b><div class="meta">' + esc(x.text) + '</div></div></div>';
    }).join('');
    var bad = diagItems.filter(function (x) { return x.status === 'bad'; }).length, warn = diagItems.filter(function (x) { return x.status === 'warn'; }).length;
    $('diagSummary').textContent = bad ? tn('diag.summary.bad', bad) : warn ? t('diag.summary.warn') : t('diag.summary.ok');
  }
  var diagRunId = 0;
  async function runDiag() {
    var id = ++diagRunId;
    $('diagRun').disabled = true; $('diagMsg').textContent = ''; $('diagText').hidden = true;
    $('diagSummary').textContent = t('diag.running'); $('diagList').innerHTML = '';
    var items = await diagChecks();
    if (id !== diagRunId) return;
    diagItems = items; renderDiag(); $('diagRun').disabled = false;
  }
  function diagReport() {
    var mark = { ok: 'OK', bad: 'PROBLEM', warn: 'CHECK', skip: 'SKIPPED' };
    var link = conn && conn.api ? conn.api.replace(/\/macros\/s\/[^\/]+\//, '/macros/s/...id.../') : 'none';
    var lines = [t('diag.report.head'), new Date().toISOString(), 'App ' + APP_VERSION + ' / ' + (navigator.userAgent || '').slice(0, 80), 'Link: ' + link, ''];
    diagItems.forEach(function (x) { lines.push('[' + mark[x.status] + '] ' + x.title + ': ' + x.text); });
    return lines.join('\n');
  }
  function openDiag() { diagFrom = screen; diagOpen = true; $('diag').hidden = false; SCREENS.forEach(function (n) { $(n).hidden = true; }); runDiag(); }
  function closeDiag() { diagOpen = false; $('diag').hidden = true; route(); }

  // ---------- Zakat calculator ----------
  // The same arithmetic as the script's zakatCalc_, so the result updates as you type. A calculator, not a fatwa.
  var NISAB_SILVER_G = 612.36, NISAB_GOLD_G = 87.48;
  var ZK_ASSET_GROUPS = ['Cash and bank', 'Business', 'Investments', 'Money owed to you', 'Other'];
  var zk = null, zkDirty = false, zkEdit = null;
  function zkNum(v) { var n = Number(String(v == null ? '' : v).replace(/,/g, '').trim()); return isFinite(n) && n > 0 ? n : 0; }
  function zkId() { return Math.random().toString(36).slice(2, 10).padEnd(8, '0'); }
  function zkCalc(z) {
    var st = z.settings, rnd = Math.round, a = 0, debts = 0, fundsTotal = 0;
    var goldValue = rnd(st.goldGrams * st.goldPrice), silverValue = rnd(st.silverGrams * st.silverPrice);
    z.items.forEach(function (it) { if (it.type === 'debt') debts += it.amount; else a += it.amount; });
    var out = (st.fundsOut || []).map(norm);
    z.funds.forEach(function (f) { if (out.indexOf(norm(f.name)) === -1) fundsTotal += f.balance; });
    a = rnd(a); debts = rnd(debts); fundsTotal = rnd(fundsTotal);
    var assets = goldValue + silverValue + a + fundsTotal, net = Math.max(0, assets - debts);
    var nS = st.silverPrice > 0 ? rnd(NISAB_SILVER_G * st.silverPrice) : null, nG = st.goldPrice > 0 ? rnd(NISAB_GOLD_G * st.goldPrice) : null;
    var dueAt = function (n) { return n !== null && net > 0 && net >= n ? Math.ceil(net / 40 - 1e-9) : 0; };
    var nisab = st.standard === 'gold' ? nG : nS, due = dueAt(nisab), paidTotal = rnd(z.paidFromFund + st.paidElsewhere);
    return { goldValue: goldValue, silverValue: silverValue, itemsAssets: a, fundsTotal: fundsTotal, assets: assets, debts: debts, net: net, standard: st.standard,
             nisab: nisab, nisabSilver: nS, nisabGold: nG, status: nisab === null ? 'need-price' : (due > 0 ? 'due' : 'below'), due: due,
             dueSilver: nS === null ? null : dueAt(nS), dueGold: nG === null ? null : dueAt(nG),
             paid: { fromFund: rnd(z.paidFromFund), elsewhere: rnd(st.paidElsewhere), total: paidTotal }, remaining: Math.max(0, due - paidTotal) };
  }
  function zkAdopt(r) {
    zk = { settings: r.settings, items: r.items, funds: r.funds, zakatFund: r.zakatFund, paidFrom: r.paidFrom, paidFromFund: r.paidFromFund, history: r.history || [], today: r.today, loans: r.loans || null };
    zkDirty = false; zkEdit = null;
  }
  function zkMsg(text, bad) { var m = $('zkMsg'); if (m) { m.textContent = text || ''; m.className = bad ? 'err' : 'hint'; } }
  function groupText(g) { return t('zk.g.' + g); }
  function zkRows(type) {
    var list = zk.items.filter(function (i) { return i.type === type; });
    if (!list.length) return '<p class="hint">' + esc(t('zk.none')) + '</p>';
    return list.map(function (i) {
      return '<div class="qrow"><div><b>' + esc(i.description) + '</b> &middot; ' + esc(money(i.amount)) + '</div><div class="meta">' + esc(groupText(i.group)) +
             (i.note ? ' &middot; ' + esc(i.note) : '') + ' &nbsp; <a class="link" data-zkedit="' + esc(i.id) + '">' + esc(t('zk.edit.btn')) + '</a> <a class="link" data-zkdel="' + esc(i.id) + '">' + esc(t('zk.del.btn')) + '</a></div></div>';
    }).join('');
  }
  function zkItemForm() {
    var e = zkEdit ? zk.items.filter(function (i) { return i.id === zkEdit; })[0] : null;
    var type = e ? e.type : 'asset';
    var groups = ZK_ASSET_GROUPS.map(function (g) { return '<option value="' + esc(g) + '"' + (e && e.group === g ? ' selected' : '') + '>' + esc(groupText(g)) + '</option>'; }).join('');
    return '<h3 class="sec">' + esc(t(e ? 'zk.edit' : 'zk.add')) + '</h3>' +
      '<div class="row2"><div><label for="zkItType">' + esc(t('zk.f.type')) + '</label><select id="zkItType"><option value="asset"' + (type === 'asset' ? ' selected' : '') + '>' + esc(t('zk.f.asset')) +
      '</option><option value="debt"' + (type === 'debt' ? ' selected' : '') + '>' + esc(t('zk.f.debt')) + '</option></select></div>' +
      '<div><label for="zkItGroup">' + esc(t('zk.f.group')) + '</label><select id="zkItGroup">' + groups + '</select></div></div>' +
      '<label for="zkItDesc">' + esc(t('zk.f.desc')) + '</label><input id="zkItDesc" maxlength="80" value="' + esc(e ? e.description : '') + '">' +
      '<label for="zkItAmt">' + esc(t('zk.f.amt')) + '</label><input id="zkItAmt" inputmode="decimal" value="' + esc(e ? e.amount : '') + '">' +
      '<button id="zkItAdd" class="small" type="button">' + esc(t(e ? 'zk.f.updbtn' : 'zk.f.addbtn')) + '</button>' +
      (e ? ' <button id="zkItCancel" class="small" type="button">' + esc(t('zk.f.cancel')) + '</button>' : '');
  }
  // Money lent and borrowed on the Loans screen, offered as a Zakat asset and a Zakat debt. It is a suggestion: nothing is added until you tap.
  function zkLoansHtml() {
    var l = zk && zk.loans;
    if (!l || !(l.owedToYou > 0 || l.youOwe > 0)) return '';
    return '<h3 class="sec">' + esc(t('zk.loan.title')) + '</h3><p class="meta">' + esc(t('zk.loan.help')) + '</p>' +
      (l.owedToYou > 0 ? '<div class="qrow"><div>' + esc(t('zk.loan.asset', { amt: money(l.owedToYou) })) + '</div><div class="meta"><button id="zkLoanAsset" class="small" type="button">' + esc(t('zk.loan.add.asset')) + '</button></div></div>' : '') +
      (l.youOwe > 0 ? '<div class="qrow"><div>' + esc(t('zk.loan.debt', { amt: money(l.youOwe) })) + '</div><div class="meta"><button id="zkLoanDebt" class="small" type="button">' + esc(t('zk.loan.add.debt')) + '</button></div></div>' : '');
  }
  function zkTakeLoans(type) {
    var l = zk.loans, desc = t(type === 'asset' ? 'zk.loan.desc.asset' : 'zk.loan.desc.debt'), amt = type === 'asset' ? l.owedToYou : l.youOwe;
    var have = zk.items.filter(function (i) { return i.type === type && i.description === desc; })[0];
    if (have) have.amount = amt; else zk.items.push({ id: zkId(), type: type, group: type === 'asset' ? 'Money owed to you' : 'Debts due', description: desc, amount: amt, note: '' });
    zkDirty = true; zkMsg(t(have ? 'zk.loan.updated' : 'zk.loan.added')); renderZkItems(); renderZkResult();
  }
  function renderZkItems() {
    $('zkItems').innerHTML = '<h3 class="sec">' + esc(t('zk.s.items')) + '</h3>' + zkRows('asset') + '<h3 class="sec">' + esc(t('zk.s.debts')) + '</h3>' + zkRows('debt') + zkLoansHtml() + zkItemForm();
    var gsel = $('zkItGroup'), tsel = $('zkItType');
    if (gsel && tsel) gsel.disabled = tsel.value === 'debt';
  }
  function renderZkResult() {
    if (!zk) return;
    var r = zkCalc(zk), st = zk.settings, ln = function (a, b, cls) { return '<div class="ln' + (cls ? ' ' + cls : '') + '"><span>' + esc(a) + '</span><b>' + b + '</b></div>'; };
    var stdName = function (x) { return t('zk.r.std.' + x); };
    var h = '<h3 class="sec" style="margin-top:0">' + esc(t('zk.r.title')) + '</h3>' +
      ln(t('zk.r.gold'), esc(money(r.goldValue))) + ln(t('zk.r.silver'), esc(money(r.silverValue))) + ln(t('zk.r.items'), esc(money(r.itemsAssets))) + ln(t('zk.r.funds'), esc(money(r.fundsTotal))) +
      ln(t('zk.r.assets'), esc(money(r.assets))) + ln(t('zk.r.debts'), '-' + esc(money(r.debts))) + ln(t('zk.r.net'), esc(money(r.net)));
    if (r.status === 'need-price') {
      h += '<p class="hint">' + esc(t('zk.r.need', { metal: t(st.standard === 'gold' ? 'zk.m.gold' : 'zk.m.silver') })) + '</p>';
    } else {
      h += ln(t('zk.r.nisab', { std: stdName(st.standard) }), esc(money(r.nisab)));
      if (r.status === 'below') h += '<p class="hint">' + esc(t('zk.r.below')) + '</p>';
      else {
        h += '<div class="ln big"><span>' + esc(t('zk.r.due')) + '</span><b id="zkDue">' + esc(money(r.due)) + '</b></div><p class="meta" style="margin:0">' + esc(t('zk.r.rate')) + '</p>' +
             ln(t('zk.r.paid'), esc(money(r.paid.total))) + ln(t('zk.r.remaining'), esc(money(r.remaining)), 'rem');
      }
      var other = st.standard === 'gold' ? 'silver' : 'gold', oDue = other === 'gold' ? r.dueGold : r.dueSilver, oNisab = other === 'gold' ? r.nisabGold : r.nisabSilver;
      if (oNisab !== null && (oDue > 0) !== (r.due > 0)) h += '<p class="meta">' + esc(oDue > 0 ? t('zk.r.alt.due', { std: stdName(other), amt: money(oDue) }) : t('zk.r.alt.none', { std: stdName(other) })) + '</p>';
    }
    if (zkDirty) h += '<p class="hint">' + esc(t('zk.dirty')) + '</p>';
    $('zkResult').innerHTML = h;
  }
  function zkHistory() {
    var h = zk.history || [];
    if (!h.length) return '';
    return '<h3 class="sec">' + esc(t('zk.h.title')) + '</h3>' + h.map(function (x) {
      return '<p class="meta" style="margin:0 0 4px">' + esc(t('zk.h.line', { date: x.zakatDate || x.saved, net: money(x.net), nisab: money(x.nisab), due: money(x.due), paid: money(x.paid) })) + '</p>';
    }).join('');
  }
  function renderZakat(stale) {
    var st = zk.settings, sel = function (v) { return st.standard === v ? ' selected' : ''; }, inp = function (n) { return n ? esc(String(n)) : ''; };
    var fundsHtml = zk.funds.length ? '<h3 class="sec">' + esc(t('zk.funds')) + '</h3><p class="meta">' + esc(t('zk.funds.help')) + '</p>' + zk.funds.map(function (f) {
      var out = (st.fundsOut || []).map(norm).indexOf(norm(f.name)) >= 0;
      return '<label class="fundrow"><input type="checkbox" data-zkfund="' + esc(f.name) + '"' + (out ? '' : ' checked') + '> <span>' + esc(f.name) + ' &middot; ' + esc(money(f.balance)) + '</span></label>';
    }).join('') : '';
    var paidLine = zk.zakatFund ? '<p class="meta" id="zkPaidFund">' + esc(t('zk.paidfund', { fund: zk.zakatFund, date: st.paidFrom || zk.paidFrom, amt: money(zk.paidFromFund) })) + '</p>' : '<p class="hint">' + esc(t('zk.nofund')) + '</p>';
    $('zkBody').innerHTML =
      '<p class="hint">' + esc(t('zk.disclaimer')) + '</p><p id="zkMsg" class="hint"></p>' +
      '<h3 class="sec">' + esc(t('zk.s.prices')) + '</h3>' +
      '<label for="zkStd">' + esc(t('zk.std')) + '</label><select id="zkStd"><option value="silver"' + sel('silver') + '>' + esc(t('zk.std.silver')) + '</option><option value="gold"' + sel('gold') + '>' + esc(t('zk.std.gold')) + '</option></select>' +
      '<p class="meta">' + esc(t('zk.std.help')) + '</p>' +
      '<div class="row2"><div><label for="zkSP">' + esc(t('zk.sp')) + '</label><input id="zkSP" inputmode="decimal" value="' + inp(st.silverPrice) + '"></div>' +
      '<div><label for="zkGP">' + esc(t('zk.gp')) + '</label><input id="zkGP" inputmode="decimal" value="' + inp(st.goldPrice) + '"></div></div><p class="meta">' + esc(t('zk.price.help')) + '</p>' +
      '<label for="zkDate">' + esc(t('zk.date')) + '</label><input id="zkDate" type="date" value="' + esc(st.zakatDate || '') + '"><p class="meta">' + esc(t('zk.date.help')) + '</p>' +
      '<h3 class="sec">' + esc(t('zk.s.own')) + '</h3>' +
      '<div class="row2"><div><label for="zkGoldG">' + esc(t('zk.gold.g')) + '</label><input id="zkGoldG" inputmode="decimal" value="' + inp(st.goldGrams) + '"></div>' +
      '<div><label for="zkSilverG">' + esc(t('zk.silver.g')) + '</label><input id="zkSilverG" inputmode="decimal" value="' + inp(st.silverGrams) + '"></div></div>' +
      fundsHtml + '<div id="zkItems"></div>' +
      '<h3 class="sec">' + esc(t('zk.s.paid')) + '</h3>' +
      '<label for="zkPaidFrom">' + esc(t('zk.paidfrom')) + '</label><input id="zkPaidFrom" type="date" value="' + esc(st.paidFrom || zk.paidFrom || '') + '">' + paidLine +
      '<label for="zkPaidElse">' + esc(t('zk.paid.else')) + '</label><input id="zkPaidElse" inputmode="decimal" value="' + inp(st.paidElsewhere) + '"><p class="meta">' + esc(t('zk.paid.else.help')) + '</p>' +
      '<div id="zkResult" class="res"></div>' +
      '<button id="zkSave" class="primary" type="button">' + esc(t('zk.save')) + '</button>' +
      '<p style="text-align:center;margin:10px 0 0"><button id="zkSnap" class="small" type="button">' + esc(t('zk.snap')) + '</button> ' +
      (zk.zakatFund ? '<button id="zkTarget" class="small" type="button">' + esc(t('zk.target')) + '</button> <button id="zkPay" class="small" type="button">' + esc(t('zk.pay')) + '</button>' : '') + '</p>' +
      zkHistory() + exportBar('zakat') + '<p class="meta">' + esc(t('zk.note.pk')) + '</p>' + (stale ? t('m.last') : '');
    renderZkItems(); renderZkResult();
  }
  async function loadZakat() {
    var cached = await Core.kvGet('zakat');
    if (cached && cached.v === 1 && !zkDirty) { zkAdopt(cached); renderZakat(true); }
    else if (!zk) $('zkBody').innerHTML = '<p class="hint">' + esc(t('sum.loading')) + '</p>';
    if (!conn || !conn.token || zkDirty) { if (zk && zkDirty) renderZakat(false); return; }
    try {
      var r = await Core.api(conn, 'zakat_get');
      if (r && r.ok) { await Core.kvSet('zakat', r); if (!zkDirty && $('fsPick').value === '__zakat') { zkAdopt(r); renderZakat(false); } }
      else if (r && r.error === 'Not authorised') needAuth(t('auth.short'));
      else if (!zk) $('zkBody').innerHTML = '<p class="hint">' + esc(errText((r && r.error) || '')) + '</p>';
    } catch (e) {
      if (!zk) $('zkBody').innerHTML = t('zk.offline');
    }
  }
  function zkPayload() {
    var st = zk.settings;
    return { settings: { standard: st.standard, goldPrice: st.goldPrice, silverPrice: st.silverPrice, goldGrams: st.goldGrams, silverGrams: st.silverGrams, zakatDate: st.zakatDate || '',
                         paidFrom: st.paidFrom || '', zakatFund: zk.zakatFund || '', paidElsewhere: st.paidElsewhere, fundsOut: st.fundsOut || [] },
             items: zk.items.map(function (i) { return { id: i.id, type: i.type, group: i.group, description: i.description, amount: i.amount, note: i.note || '' }; }) };
  }
  async function zkSave() {
    if (!conn || !conn.token || !navigator.onLine) { zkMsg(t('zk.offline.save'), true); return false; }
    try {
      var r = await Core.api(conn, 'zakat_save', zkPayload());
      if (r && r.ok) { await Core.kvSet('zakat', r); zkAdopt(r); renderZakat(false); zkMsg(t('zk.saved')); return true; }
      zkMsg(errText((r && r.error) || ''), true);
    } catch (e) { zkMsg(t('zk.offline.save'), true); }
    return false;
  }
  async function zkRefreshPaid() {
    if (!conn || !conn.token || !navigator.onLine || !zk.zakatFund) return;
    var from = zk.settings.paidFrom || zk.paidFrom;
    try {
      var r = await Core.api(conn, 'zakat_paid', { fund: zk.zakatFund, from: from });
      if (r && r.ok) { zk.paidFromFund = r.paid; var m = $('zkPaidFund'); if (m) m.textContent = t('zk.paidfund', { fund: zk.zakatFund, date: from, amt: money(r.paid) }); renderZkResult(); }
    } catch (e) { /* keeps the figure it had */ }
  }
  function zkField(el, committed) {
    if (!zk || !el) return;
    var st = zk.settings, id = el.id || '';   // a fund's tick box has no id: it carries data-zkfund
    if (id === 'zkSP') st.silverPrice = zkNum(el.value);
    else if (id === 'zkGP') st.goldPrice = zkNum(el.value);
    else if (id === 'zkGoldG') st.goldGrams = zkNum(el.value);
    else if (id === 'zkSilverG') st.silverGrams = zkNum(el.value);
    else if (id === 'zkPaidElse') st.paidElsewhere = zkNum(el.value);
    else if (id === 'zkStd' && committed) st.standard = el.value;
    else if (id === 'zkDate' && committed) st.zakatDate = el.value;
    else if (id === 'zkPaidFrom' && committed) { st.paidFrom = el.value; zkRefreshPaid(); }
    else if (id === 'zkItType') { var g = $('zkItGroup'); if (g) g.disabled = el.value === 'debt'; return; }
    else if (el.getAttribute && el.getAttribute('data-zkfund') !== null && committed) {
      var name = el.getAttribute('data-zkfund'), out = (st.fundsOut || []).filter(function (n) { return norm(n) !== norm(name); });
      if (!el.checked) out.push(name);
      st.fundsOut = out;
    } else return;
    zkDirty = true; renderZkResult();
  }
  async function zkTargetAction() {
    var st = zk.settings;
    if (!st.zakatDate || st.zakatDate <= zk.today) { zkMsg(t('zk.target.date'), true); return; }
    var r0 = zkCalc(zk);
    if (r0.status === 'need-price') { zkMsg(errText('Enter the metal price first'), true); return; }
    if (r0.remaining <= 0) { zkMsg(errText('Nothing is due'), true); return; }
    if (!window.confirm(t('zk.target.confirm', { fund: zk.zakatFund, amt: money(r0.remaining), date: st.zakatDate }))) return;
    if (zkDirty && !(await zkSave())) return;
    try {
      var r = await Core.api(conn, 'zakat_apply_target', { date: zk.settings.zakatDate });
      if (r && r.ok) {
        await Core.kvDel('funds:all'); await Core.kvDel('fund:' + norm(r.fund));
        zkMsg(t('zk.target.done', { fund: r.fund, amt: money(r.target), date: r.date }));
      } else zkMsg(errText((r && r.error) || ''), true);
    } catch (e) { zkMsg(t('zk.offline.save'), true); }
  }
  function zkClick(ev) {
    var tg = ev.target;
    if (!zk || !tg) return;
    var id = tg.id, ed = tg.getAttribute && tg.getAttribute('data-zkedit'), dl = tg.getAttribute && tg.getAttribute('data-zkdel');
    if (ed) { zkEdit = ed; renderZkItems(); return; }
    if (dl) { zk.items = zk.items.filter(function (i) { return i.id !== dl; }); zkEdit = null; zkDirty = true; renderZkItems(); renderZkResult(); return; }
    if (id === 'zkLoanAsset') { zkTakeLoans('asset'); return; }
    if (id === 'zkLoanDebt') { zkTakeLoans('debt'); return; }
    if (id === 'zkItCancel') { zkEdit = null; renderZkItems(); return; }
    if (id === 'zkItAdd') {
      var desc = $('zkItDesc').value.trim(), amt = zkNum($('zkItAmt').value), type = $('zkItType').value;
      if (!desc || !amt) { zkMsg(t('zk.f.need'), true); return; }
      var group = type === 'debt' ? 'Debts due' : $('zkItGroup').value, e = zkEdit ? zk.items.filter(function (i) { return i.id === zkEdit; })[0] : null;
      if (e) { e.type = type; e.group = group; e.description = desc; e.amount = amt; }
      else zk.items.push({ id: zkId(), type: type, group: group, description: desc, amount: amt, note: '' });
      zkEdit = null; zkDirty = true; zkMsg(''); renderZkItems(); renderZkResult(); return;
    }
    if (id === 'zkSave') { zkSave(); return; }
    if (id === 'zkSnap') {
      (async function () {
        if (!conn || !conn.token || !navigator.onLine) { zkMsg(t('zk.offline.save'), true); return; }
        if (zkDirty && !(await zkSave())) return;
        try {
          var r = await Core.api(conn, 'zakat_snapshot');
          if (r && r.ok) { zk.history = r.history; renderZakat(false); zkMsg(t('zk.snapped')); }
          else zkMsg(errText((r && r.error) || ''), true);
        } catch (x) { zkMsg(t('zk.offline.save'), true); }
      })();
      return;
    }
    if (id === 'zkTarget') { zkTargetAction(); return; }
    if (id === 'zkPay') { switchTab('add'); chooseFund(norm(zk.zakatFund)); return; }
  }

  // ---------- Everyone's entries (read-only) ----------
  var histMode = 'mine', hhItems = [], hhPeople = [], hhPerson = '', hhMore = false, hhOff = false, hhLoading = false;
  function hhAvailable() { return !!cfg && cfg.householdHistory === true && !hhOff; }
  function renderHistMode() {
    var avail = hhAvailable();
    if (!avail) histMode = 'mine';
    var all = histMode === 'all';
    $('histSeg').hidden = !avail;
    Array.prototype.forEach.call(document.querySelectorAll('#histSeg button'), function (b) { b.className = b.getAttribute('data-hm') === histMode ? 'on' : ''; });
    $('histList').hidden = all; $('histAll').hidden = !all; $('histPerson').hidden = !all; $('histMore').hidden = !(all && hhMore);
    $('histHint').textContent = t(all ? 'hh.hint' : 'hist.hint');
  }
  function householdRows(items) {
    var byDay = {}, order = [];
    items.forEach(function (e) { if (!byDay[e.date]) { byDay[e.date] = []; order.push(e.date); } byDay[e.date].push(e); });
    return order.map(function (day) {
      return '<h3 class="sec">' + esc(day) + '</h3>' + byDay[day].map(function (e) {
        var c = catParts(e.category), tag = e.transfer ? t('xf.tag') : e.deposit ? t('dep.tag') : '';
        return '<div class="qrow hrow"><div class="hmain"><span class="hic" aria-hidden="true">' + esc(c.icon) + '</span><div class="hmid"><b>' + esc(c.name) + '</b><div class="meta">' + esc(e.time) +
               ' &middot; ' + esc(e.mine ? t('hh.you') : e.person) + (e.payment ? ' &middot; ' + esc(e.payment) : '') + (e.remarks ? ' &middot; ' + esc(e.remarks) : '') + (tag ? ' &middot; ' + esc(tag) : '') +
               '</div></div><span class="hamt">' + esc(money(e.amount)) + '</span></div></div>';
      }).join('');
    }).join('');
  }
  function renderHousehold(stale) {
    var sel = $('histPerson');
    sel.innerHTML = '<option value="">' + esc(t('hh.all.people')) + '</option>' + hhPeople.map(function (p) { return '<option value="' + esc(p) + '"' + (p === hhPerson ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('');
    var q = histQuery(), shown = hhItems.filter(function (e) { return histMatch(e, q); });   // searches the entries loaded so far; "Load more" brings older ones
    $('histCount').hidden = !(q.length && histMode === 'all'); $('histCount').textContent = q.length ? t('hist.found', { n: shown.length }) : '';
    $('histAll').innerHTML = shown.length ? householdRows(shown) + (stale ? t('m.last') : '') : '<p class="hint">' + esc(t(hhItems.length ? 'hist.nomatch' : 'hh.empty')) + '</p>';
    $('histMore').hidden = !hhMore;
  }
  async function loadHousehold(more) {
    if (hhLoading) return;
    hhLoading = true;
    try {
      var key = 'household:' + plainKey(hhPerson);
      if (!more) {
        var cached = await Core.kvGet(key);
        if (cached && cached.v === 1) { hhItems = cached.entries; hhPeople = cached.people; hhMore = cached.hasMore; renderHousehold(true); }
        else { hhItems = []; $('histAll').innerHTML = '<p class="hint">' + esc(t('sum.loading')) + '</p>'; }
      }
      if (!conn || !conn.token) return;
      var r = await Core.api(conn, 'household', { offset: more ? hhItems.length : 0, limit: 30, person: hhPerson });
      if (r && r.ok) {
        hhItems = more ? hhItems.concat(r.entries) : r.entries; hhPeople = r.people; hhMore = r.hasMore;
        if (!more) await Core.kvSet(key, { v: 1, entries: r.entries, people: r.people, hasMore: r.hasMore });
        renderHousehold(false);
      } else if (r && r.error === 'Household history is off') {
        hhOff = true; histMode = 'mine'; hhLoading = false; renderHistMode(); renderHistory(); $('histNote').textContent = t('hh.off'); return;
      } else if (r && r.error === 'Not authorised') needAuth(t('auth.short'));
    } catch (e) {
      if (!hhItems.length) $('histAll').innerHTML = t('hh.offline');
    } finally { hhLoading = false; renderHistMode(); }
  }

  // ---------- Voice entry: speak an expense, check the fields, then save ----------
  var recog = null, listening = false;
  function voiceSupported() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition) && !!window.Voice; }
  function voiceMsg(text, bad) { var m = $('micMsg'); m.textContent = text || ''; m.className = bad ? 'err' : 'hint'; }
  function micState(on) { listening = on; $('micBtn').classList.toggle('live', on); $('micLabel').textContent = t(on ? 'voice.stop' : 'voice.btn'); }
  function applyVoice(text) {
    var r = Voice.parse(text, { categories: cfg.categories || [], payments: cfg.payments || [], words: Voice.buildWordMap(recent || []), today: todayStr() });
    if (r.amount) { $('amount').value = r.amount.toLocaleString('en-US', { maximumFractionDigits: 2 }); $('amount').dispatchEvent(new Event('input', { bubbles: true })); }
    if (r.category) { $('category').value = r.category; $('category').dispatchEvent(new Event('change', { bubbles: true })); }
    if (r.payment) { $('payment').value = r.payment; showPayNote(); }
    if (r.date) $('date').value = r.date;
    if (r.remarks) $('remarks').value = r.remarks;
    renderPreview();
    voiceMsg(t('voice.heard', { text: r.text }) + (r.amount ? '' : ' ' + t('voice.noamount')), !r.amount);
  }
  function startVoice(lang) {
    if (listening && recog) { try { recog.stop(); } catch (e) { /* already stopped */ } return; }
    if (!navigator.onLine) { voiceMsg(t('voice.err.network'), true); return; }
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    recog = new SR();
    recog.lang = (typeof lang === 'string' && lang) || (I18N.getLang() === 'ur' ? 'ur-PK' : 'en-PK'); recog.interimResults = false; recog.maxAlternatives = 1; recog.continuous = false;
    recog.onstart = function () { micState(true); if (typeof lang !== 'string') voiceMsg(''); };
    recog.onresult = function (ev) { var text = ev && ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : ''; if (text) applyVoice(text); };
    recog.onerror = function (ev) {
      var e = ev && ev.error;
      if (e === 'aborted') return;
      if (e === 'language-not-supported' && recog.lang !== 'en-PK') { startVoice('en-PK'); voiceMsg(t('voice.fallback')); return; }   // Urdu speech is not on every phone: listen in English instead
      voiceMsg(t(e === 'not-allowed' || e === 'service-not-allowed' ? 'voice.err.denied' : e === 'no-speech' ? 'voice.err.nospeech' : e === 'network' ? 'voice.err.network' :
                 e === 'audio-capture' ? 'voice.err.nomic' : e === 'language-not-supported' ? 'voice.err.lang' : 'voice.err.other'), true);
    };
    recog.onend = function () { micState(false); };
    try { recog.start(); } catch (e) { micState(false); voiceMsg(t('voice.err.other'), true); }
  }


  // ---------- SMS paste: a bank, Easypaisa or JazzCash message fills the entry (nothing is saved until you tap Save) ----------
  function smsMsg(text, bad) { var m = $('smsMsg'); m.textContent = text || ''; m.className = bad ? 'err' : 'hint'; }
  function smsSeen(ref, amount) {
    if (!ref) return false;
    var has = function (x) { return x && String(x.remarks || '').indexOf('Ref ' + ref) >= 0 && Math.abs(Number(x.amount) - amount) < 0.005; };
    return (recent || []).some(has) || (queue || []).some(function (e) { return e.payload && has(e.payload); });
  }
  function applySms(text) {
    if (!window.Voice || !Voice.parseSms) return;
    var r = Voice.parseSms(text, { categories: cfg.categories || [], payments: cfg.payments || [], words: Voice.buildWordMap(recent || []), today: todayStr() });
    if (r.otp) { smsMsg(t('sms.otp'), true); return; }
    if (!r.amount) { smsMsg(t('sms.noamount'), true); return; }
    if (r.direction === 'credit') { smsMsg(t('sms.credit', { amt: money(r.amount) }), true); return; }
    $('amount').value = r.amount.toLocaleString('en-US', { maximumFractionDigits: 2 }); $('amount').dispatchEvent(new Event('input', { bubbles: true }));
    if (r.category) { $('category').value = r.category; $('category').dispatchEvent(new Event('change', { bubbles: true })); }
    if (r.payment) { $('payment').value = r.payment; showPayNote(); }
    if (r.date) $('date').value = r.date;
    if (r.remarks) $('remarks').value = r.remarks;
    renderPreview();
    var msg = t('sms.filled', { amt: money(r.amount) }) + (r.category ? '' : ' ' + t('sms.nocat')) + (r.date ? '' : ' ' + t('sms.today'));
    if (smsSeen(r.ref, r.amount)) { smsMsg(t('sms.dup', { ref: r.ref }) + ' ' + msg, true); return; }
    smsMsg(msg, false);
  }


  // ---------- Receipt photos: attach a picture to an entry; it uploads after the entry has synced ----------
  var rcPending = null, rcTarget = '', rcViewId = '';
  function rcMsg(text, bad) { var m = $('rcMsg'); m.textContent = text || ''; m.className = bad ? 'err' : 'hint'; }
  /** Reads a picture file, shrinks it (longest side 1280, JPEG) so it is small to store and send, and returns { mime, data (base64), size }. */
  function readReceipt(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type || '')) { reject(new Error('rc.err.type')); return; }
      var fin = function (url) {
        var m = /^data:(image\/[a-z+.-]+);base64,(.*)$/i.exec(String(url));
        if (!m) { reject(new Error('rc.err.type')); return; }
        var size = Math.floor(m[2].length * 0.75);
        if (size > 2400000) { reject(new Error('rc.err.big')); return; }
        resolve({ mime: m[1].toLowerCase(), data: m[2], size: size });
      };
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error('rc.err.type')); };
      fr.onload = function () {
        var url = String(fr.result), img = new Image(), done = false;
        var keep = function () { if (!done) { done = true; fin(url); } };   // could not shrink it: use the original if it is small enough
        img.onload = function () {
          if (done) return; done = true;
          try {
            var sc = Math.min(1, 1280 / Math.max(img.width, img.height, 1)), c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(img.width * sc)); c.height = Math.max(1, Math.round(img.height * sc));
            var g = c.getContext('2d'); if (!g) throw new Error('no canvas');
            g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
            fin(c.toDataURL('image/jpeg', 0.72));
          } catch (e) { fin(url); }
        };
        img.onerror = keep; setTimeout(keep, 4000); img.src = url;
      };
      fr.readAsDataURL(file);
    });
  }
  function rcShowPending() {
    $('rcClear').hidden = !rcPending;
    $('rcBtn').querySelector('span').textContent = t(rcPending ? 'rc.change' : 'rc.btn');
    rcMsg(rcPending ? t('rc.attached', { kb: Math.max(1, Math.round(rcPending.size / 1024)) }) : '', false);
  }
  function rcClearPending() { rcPending = null; $('rcFile').value = ''; rcShowPending(); }
  async function queueReceipt(entryId, pic, label) {
    var rid = newId().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
    var item = { id: rid, savedAt: Date.now() + 1, kind: 'receipt',
                 payload: { action: 'receipt_upload', id: rid, entryId: entryId, mime: pic.mime, data: pic.data, size: pic.size, label: label || '' } };
    await Core.qPut(item); queue.push(item);
  }
  async function viewReceipt(id) {
    if (!navigator.onLine || !conn || !conn.token) { histNote = t('rc.offline'); renderHistory(); return; }
    rcViewId = id; $('rcImg').removeAttribute('src'); $('rcViewMsg').textContent = t('rc.loading'); $('rcView').hidden = false;
    try {
      var r = await Core.api(conn, 'receipt_get', { entryId: id });
      if (rcViewId !== id) return;
      if (r && r.ok) { $('rcViewMsg').textContent = ''; $('rcImg').src = 'data:' + r.mime + ';base64,' + r.data; }
      else if (r && r.error === 'Not authorised') { $('rcView').hidden = true; needAuth(t('auth.short')); }
      else $('rcViewMsg').textContent = errText((r && r.error) || '');
    } catch (e) { $('rcViewMsg').textContent = t('rc.offline'); }
  }
  async function setReceiptFlag(id, on) { recent = recent.map(function (x) { return x.id === id ? Object.assign({}, x, { receipt: on }) : x; }); await Core.kvSet('recent', recent); renderHistory(); }
  async function attachLater(file) {
    try {
      var pic = await readReceipt(file), id = rcTarget, e = recent.filter(function (x) { return x.id === id; })[0];
      if (!id) return;
      await queueReceipt(id, pic, e ? e.amount + ' \u00b7 ' + e.category : '');
      histNote = t('rc.queued'); renderAll(); registerBackgroundSync(); runSync();
    } catch (err) { histNote = t(err && /^rc\./.test(err.message) ? err.message : 'rc.err.type'); renderHistory(); }
  }

  // ---------- Insights: the entries behind a category, trends, and a custom date range ----------
  function lastDayOf(ym) { return ym + '-' + pad(new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate()); }
  function monthRange(n) { var ym = monthDate(n).slice(0, 7); return { from: ym + '-01', to: lastDayOf(ym) }; }
  function drillRow(cat, from, to, valueText, pct) {
    return '<div class="drillable" data-drill="' + esc(cat) + '" data-from="' + from + '" data-to="' + to + '">' + barRow(cat, valueText, pct) + '</div>';
  }
  var drillState = null;
  function showDrill(d, stale, head) {
    expData.drill = d;
    var h = head + '<p><b>' + esc(t('dr.sum', { n: d.count, total: money(d.total) })) + '</b></p>';
    if (d.limitedToMine) h += '<p class="hint">' + esc(t('dr.limited')) + '</p>';
    if (d.truncated) h += '<p class="hint">' + esc(t('dr.more', { n: d.limit })) + '</p>';
    h += d.entries.length ? d.entries.map(function (e) {
      return '<div class="qrow"><div><b>' + esc(money(e.amount)) + '</b> &middot; ' + esc(e.mine ? t('hh.you') : e.person) + ' &middot; ' + esc(e.date) + '</div><div class="meta">' + esc(e.time) +
             (e.payment ? ' &middot; ' + esc(e.payment) : '') + (e.remarks ? ' &middot; ' + esc(e.remarks) : '') + (e.transfer ? ' &middot; ' + esc(t('xf.tag')) : e.deposit ? ' &middot; ' + esc(t('dep.tag')) : '') + '</div></div>';
    }).join('') : '<p class="hint">' + esc(t('dr.none')) + '</p>';
    $('monBody').innerHTML = h + exportBar('drill') + (stale ? t('m.last') : '');
  }
  async function openDrill(cat, from, to) {
    drillState = { cat: cat, from: from, to: to };
    var key = 'drill:' + norm(cat) + ':' + from + ':' + to, head = '<button class="small" type="button" data-drillback>' + esc(t('dr.back')) + '</button><h3 class="sec">' + esc(cat) + '</h3><p class="hint">' + esc(t('dr.sub', { from: from, to: to })) + '</p>';
    var cached = await Core.kvGet(key);
    if (cached && cached.v === 1) showDrill(cached, true, head); else { cached = null; $('monBody').innerHTML = head + '<p class="hint">' + esc(t('sum.loading')) + '</p>'; }
    if (!conn || !conn.token) return;
    try {
      var r = await Core.api(conn, 'category_entries', { category: cat, from: from, to: to, scope: 'all' });
      if (!drillState || drillState.cat !== cat || drillState.from !== from || drillState.to !== to) return;   // the person has gone back
      if (r && r.ok) { await Core.kvSet(key, r); showDrill(r, false, head); }
      else if (r && r.error === 'Not authorised') needAuth(t('auth.short'));
      else if (!cached) $('monBody').innerHTML = head + '<p class="hint">' + esc(errText((r && r.error) || '')) + '</p>';
    } catch (e) { if (!cached) $('monBody').innerHTML = head + t('dr.offline'); }
  }

  // ---- trends: a column for each month, by category or by person
  var trOpts = { by: 'category', months: 6, fixed: false };
  function mShort(ym) { return (+ym.slice(5, 7)) + '/' + ym.slice(2, 4); }
  function spark(values) {
    var max = Math.max.apply(null, values.concat([1])), n = values.length;
    var pts = values.map(function (v, i) { return ((n > 1 ? i / (n - 1) * 62 : 31) + 1).toFixed(1) + ',' + (17 - v / max * 16).toFixed(1); }).join(' ');
    return '<svg class="spark" viewBox="0 0 64 18" width="64" height="18" aria-hidden="true"><polyline fill="none" stroke="var(--accent)" stroke-width="1.6" points="' + pts + '"/></svg>';
  }
  function trendControls() {
    return '<div class="seg"><button type="button" data-trby="category" class="' + (trOpts.by === 'category' ? 'on' : '') + '">' + esc(t('tr.cat')) + '</button><button type="button" data-trby="person" class="' + (trOpts.by === 'person' ? 'on' : '') + '">' + esc(t('tr.person')) + '</button></div>' +
      '<label for="trMonths">' + esc(t('tr.months')) + '</label><select id="trMonths">' + [3, 6, 12, 24].map(function (n) { return '<option value="' + n + '"' + (n === trOpts.months ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>' +
      '<label class="chk"><input type="checkbox" id="trFixed"' + (trOpts.fixed ? ' checked' : '') + '> ' + esc(t('tr.fixed')) + '</label>';
  }
  function showTrends(d, stale) {
    expData.trends = d;
    var h = trendControls(), from = d.months[0] + '-01', to = lastDayOf(d.months[d.months.length - 1]);
    if (!d.rows.length) h += '<p class="hint">' + esc(t('tr.nodata')) + '</p>';
    else {
      h += '<div style="overflow-x:auto"><table class="tbl"><thead><tr><th>' + esc(t(d.by === 'person' ? 'tr.person' : 'tr.cat')) + '</th>' + d.months.map(function (m) { return '<th>' + esc(mShort(m)) + '</th>'; }).join('') + '<th></th><th>' + esc(t('tr.total')) + '</th></tr></thead><tbody>';
      d.rows.forEach(function (r) {
        var drill = d.by === 'category' && !r.other ? ' class="drillable" data-drill="' + esc(r.name) + '" data-from="' + from + '" data-to="' + to + '"' : '';
        h += '<tr><td' + drill + '>' + esc(r.other ? t('tr.other') : r.name) + '</td>' + r.values.map(function (v) { return '<td>' + (v ? short(v) : '-') + '</td>'; }).join('') + '<td>' + spark(r.values) + '</td><td><b>' + short(r.total) + '</b></td></tr>';
      });
      h += '<tr class="tot"><td>' + esc(t('tr.total')) + '</td>' + d.totals.map(function (v) { return '<td>' + (v ? short(v) : '-') + '</td>'; }).join('') + '<td></td><td>' + short(d.grandTotal) + '</td></tr></tbody></table></div>';
      if (d.by === 'category') h += '<p class="hint">' + esc(t('dr.tap')) + '</p>';
    }
    if (d.limitedToMine) h += '<p class="hint">' + esc(t('tr.limited')) + '</p>';
    $('monBody').innerHTML = h + (d.rows.length ? exportBar('trends') : '') + (stale ? t('m.last') : '');
  }
  async function loadTrends() {
    var by = trOpts.by, months = trOpts.months, fixed = trOpts.fixed, key = 'trends:' + by + ':' + months + ':' + (fixed ? 1 : 0);
    var same = function () { return +$('monPeriod').value === 5 && trOpts.by === by && trOpts.months === months && trOpts.fixed === fixed; };
    var cached = await Core.kvGet(key);
    if (cached && cached.v === 1) showTrends(cached, true); else { cached = null; $('monBody').innerHTML = trendControls() + '<p class="hint">' + esc(t('sum.loading')) + '</p>'; }
    if (!conn || !conn.token) return;
    try {
      var r = await Core.api(conn, 'trends', { by: by, months: months, includeFixed: fixed });
      if (!same()) return;
      if (r && r.ok) { await Core.kvSet(key, r); showTrends(r, false); }
      else if (r && r.error === 'Not authorised') needAuth(t('auth.short'));
      else if (!cached) $('monBody').innerHTML = trendControls() + '<p class="hint">' + esc(errText((r && r.error) || '')) + '</p>';
    } catch (e) { if (!cached) $('monBody').innerHTML = trendControls() + t('tr.offline'); }
  }

  // ---- a report for any two dates
  var rgOpts = { from: '', to: '' };
  function rangeDefaults() { var d0 = todayStr(); if (!rgOpts.from) rgOpts.from = d0.slice(0, 8) + '01'; if (!rgOpts.to) rgOpts.to = d0; }
  function rangeControls() {
    return '<div class="row2"><div><label for="rgFrom">' + esc(t('rg.from')) + '</label><input type="date" id="rgFrom" value="' + esc(rgOpts.from) + '"></div><div><label for="rgTo">' + esc(t('rg.to')) + '</label><input type="date" id="rgTo" value="' + esc(rgOpts.to) + '"></div></div>' +
      '<div class="exportbar" style="margin:6px 0"><button class="small" type="button" data-rgp="7">' + esc(t('rg.p7')) + '</button><button class="small" type="button" data-rgp="30">' + esc(t('rg.p30')) + '</button><button class="small" type="button" data-rgp="90">' + esc(t('rg.p90')) + '</button><button class="small" type="button" data-rgp="year">' + esc(t('rg.pyear')) + '</button></div>' +
      '<button class="primary" type="button" data-rgshow>' + esc(t('rg.show')) + '</button>';
  }
  function seriesSvg(sr) {
    var pts = sr.points, n = pts.length, max = 1; pts.forEach(function (x) { max = Math.max(max, x.spent); });
    var bw = 300 / n, h = '<svg viewBox="0 0 300 110" width="100%" role="img" aria-hidden="true">';
    pts.forEach(function (x, i) { var bh = x.spent / max * 80; h += '<rect x="' + (i * bw + bw * 0.12).toFixed(1) + '" y="' + (90 - bh).toFixed(1) + '" width="' + (bw * 0.76).toFixed(1) + '" height="' + Math.max(bh, x.spent ? 1 : 0).toFixed(1) + '" fill="var(--accent)" rx="1"/>'; });
    return h + '<text x="0" y="106" font-size="9" fill="var(--muted)">' + esc(pts[0].key) + '</text><text x="300" y="106" font-size="9" text-anchor="end" fill="var(--muted)">' + esc(pts[n - 1].key) + '</text></svg>';
  }
  function showRange(d, stale) {
    expData.range = d;
    var s0 = d.stats, h = rangeControls() + '<h3 class="sec">' + esc(t('ex.t.range', { from: d.from, to: d.to })) + '</h3>';
    if (!s0.spent && !s0.fixedPaid && !s0.savingsPaid) { $('monBody').innerHTML = h + '<p class="hint">' + esc(t('rg.nodata')) + '</p>' + (stale ? t('m.last') : ''); return; }
    var kpi = function (label, value) { return '<div><small>' + esc(label) + '</small><b>' + value + '</b></div>'; };
    h += '<div class="kpis">' + kpi(t('rg.spent'), money(s0.spent)) + kpi(t('rg.avgday'), money(s0.avgPerDay)) + kpi(t('rg.entries'), s0.count) + '</div>';
    var pv = d.prev.spent, pl = d.prev.from + ' / ' + d.prev.to;
    if (pv > 0) { var pct = Math.round((s0.spent - pv) / pv * 100); h += '<p class="meta">' + esc(pct === 0 ? t('rg.vs.same', { prev: money(pv) }) : t(pct > 0 ? 'rg.vs.up' : 'rg.vs.down', { pct: Math.abs(pct), prev: money(pv) })) + '</p>'; }
    else if (s0.spent > 0) h += '<p class="meta">' + esc(t('rg.vs.new', { prev: pl })) + '</p>';
    h += '<p class="meta">' + esc(t('rg.other', { fixed: money(s0.fixedPaid), savings: money(s0.savingsPaid) })) + '</p>';
    if (d.elapsed < d.days) h += '<p class="meta">' + esc(t('rg.future')) + '</p>';
    h += '<h3 class="sec">' + esc(t('m.split')) + '</h3>' + splitBlock(d.byType);
    if (d.categories.length) h += '<h3 class="sec">' + esc(t('rg.cats')) + '</h3>' + d.categories.slice(0, 10).map(function (c) { return drillRow(c.category, d.from, d.to, fmt(c.amount) + ' (' + c.pct + '%)', c.amount / d.categories[0].amount * 100); }).join('');
    if (d.people.length > 1 || d.limitedToMine) h += '<h3 class="sec">' + esc(t('rg.people')) + '</h3>' + rankBars(d.people, 'person') + (d.limitedToMine ? '<p class="hint">' + esc(t('tr.limited')) + '</p>' : '');
    if (d.payGroups.length > 1) h += '<h3 class="sec">' + esc(t('rg.groups')) + '</h3>' + rankBars(d.payGroups, 'group');
    if (d.series.points.length > 1) h += '<h3 class="sec">' + esc(t(d.series.kind === 'daily' ? 'rg.daily' : 'rg.monthly')) + '</h3>' + seriesSvg(d.series);
    if (d.biggest) h += '<p class="meta">' + esc(t('rg.biggest', { amt: money(d.biggest.amount), cat: d.biggest.category, date: d.biggest.date })) + '</p>';
    $('monBody').innerHTML = h + exportBar('range') + (stale ? t('m.last') : '');
  }
  async function loadRange() {
    if (!rgOpts.from && !rgOpts.to) rangeDefaults();   // the dates start as this month so far; one missing date is an error, not a default
    var from = rgOpts.from, to = rgOpts.to, key = 'range:' + from + ':' + to, same = function () { return +$('monPeriod').value === 6 && rgOpts.from === from && rgOpts.to === to; };
    if (!from || !to || from > to) { $('monBody').innerHTML = rangeControls() + '<p class="err">' + esc(t('ex.err.range')) + '</p>'; return; }
    var cached = await Core.kvGet(key);
    if (cached && cached.v === 1) showRange(cached, true); else { cached = null; $('monBody').innerHTML = rangeControls() + '<p class="hint">' + esc(t('sum.loading')) + '</p>'; }
    if (!conn || !conn.token) return;
    try {
      var r = await Core.api(conn, 'range_report', { from: from, to: to });
      if (!same()) return;
      if (r && r.ok) { await Core.kvSet(key, r); showRange(r, false); }
      else if (r && r.error === 'Not authorised') needAuth(t('auth.short'));
      else $('monBody').innerHTML = rangeControls() + '<p class="err">' + esc(errText((r && r.error) || '')) + '</p>';
    } catch (e) { if (!cached) $('monBody').innerHTML = rangeControls() + t('rg.offline'); }
  }
  $('monBody').addEventListener('click', function (ev) {
    var dr = ev.target.closest('[data-drill]');
    if (dr) { openDrill(dr.getAttribute('data-drill'), dr.getAttribute('data-from'), dr.getAttribute('data-to')); return; }
    if (ev.target.closest('[data-drillback]')) { drillState = null; loadMonth(); return; }
    var by = ev.target.closest('[data-trby]');
    if (by) { trOpts.by = by.getAttribute('data-trby'); loadTrends(); return; }
    var pr = ev.target.closest('[data-rgp]');
    if (pr) {
      var d0 = todayStr(), k = pr.getAttribute('data-rgp'), dt = new Date(+d0.slice(0, 4), +d0.slice(5, 7) - 1, +d0.slice(8, 10));
      if (k === 'year') rgOpts.from = d0.slice(0, 4) + '-01-01'; else { dt.setDate(dt.getDate() - (+k - 1)); rgOpts.from = dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate()); }
      rgOpts.to = d0; loadRange(); return;
    }
    if (ev.target.closest('[data-rgshow]')) { rgOpts.from = $('rgFrom').value; rgOpts.to = $('rgTo').value; loadRange(); }
  });
  $('monBody').addEventListener('change', function (ev) {
    if (ev.target.id === 'trMonths') { trOpts.months = +ev.target.value; loadTrends(); }
    else if (ev.target.id === 'trFixed') { trOpts.fixed = ev.target.checked; loadTrends(); }
  });

  // ---------- Loans and lending ----------
  var lnData = null, lnFilter = 'all', lnSettled = false, lnOpen = '', lnForm = null, lnNote = null;
  function lnDue(l) {
    if (l.status === 'settled') return { text: t('ln.st.settled'), cls: '' };
    var n = l.daysToDue;
    if (n === null || n === undefined) return { text: t('ln.nodue'), cls: '' };
    if (n < 0) return { text: n === -1 ? t('ln.over.1') : t('ln.over', { n: -n }), cls: 'over' };
    return { text: n === 0 ? t('ln.due.today') : n === 1 ? t('ln.due.tomorrow') : t('ln.due.in', { n: n }), cls: n <= 7 ? 'soon' : '' };
  }
  function loanCard(l) {
    var open = lnOpen === l.id, due = lnDue(l), pct = l.amount ? Math.round(l.repaid / l.amount * 100) : 0;
    var h = '<div class="fundcard" data-ln="' + esc(l.id) + '"><div class="fchead"><b>' + esc(l.person) + '</b><b class="' + (l.status === 'overdue' ? 'neg' : '') + '">' + esc(money(l.status === 'settled' ? l.amount : l.outstanding)) + '</b></div>';
    h += '<div class="meta">' + esc(t(l.direction === 'lent' ? 'ln.dir.lent' : 'ln.dir.borrowed')) + ' ' + esc(money(l.amount)) + ' &middot; ' + esc(l.date) + (l.due ? ' &middot; ' + esc(l.due) : '') + ' <span class="lnbadge ' + due.cls + '">' + esc(due.text) + '</span></div>';
    h += barRow(t('ln.repaid'), pct + '%', pct, l.status === 'settled' ? 'var(--ok)' : '');
    if (open) {
      h += '<div class="meta">' + esc(l.shared ? t('ln.shared') : t('ln.private')) + (l.mine ? '' : ' &middot; ' + esc(t('ln.owner', { name: l.owner }))) + '</div>';
      if (l.notes) h += '<div class="meta">' + esc(l.notes) + '</div>';
      h += '<h3 class="sec">' + esc(t('ln.pays')) + '</h3>' + (l.payments.length ? l.payments.map(function (x) {
        return '<div class="qrow"><div><b>' + esc(money(x.amount)) + '</b> &middot; ' + esc(x.date) + '</div><div class="meta">' + esc(x.by) + (x.note ? ' &middot; ' + esc(x.note) : '') +
               (l.mine ? ' <button class="small" type="button" data-lnpaydel="' + esc(x.id) + '">' + esc(t('ln.remove')) + '</button>' : '') + '</div></div>';
      }).join('') : '<p class="hint">' + esc(t('ln.nopays')) + '</p>');
      if (l.mine) h += '<div class="exportbar">' + (l.status !== 'settled' ? '<button class="primary" type="button" data-lnrepay="' + esc(l.id) + '">' + esc(t('ln.repay')) + '</button>' : '') +
                       '<button class="small" type="button" data-lnedit="' + esc(l.id) + '">' + esc(t('ln.edit')) + '</button><button class="small" type="button" data-lndel="' + esc(l.id) + '">' + esc(t('ln.delete')) + '</button></div>';
    }
    return h + '</div>';
  }
  function lnFormHtml() {
    var f = lnForm, isRepay = f.mode === 'repay';
    var h = '<div class="lnform" id="lnForm"><b>' + esc(isRepay ? t('ln.repay') + ': ' + f.loan.person : f.mode === 'edit' ? t('ln.edit') + ': ' + f.loan.person : t('ln.add')) + '</b>';
    if (isRepay) h += '<label for="lnFamount">' + esc(t('ln.f.repamount')) + '</label><input id="lnFamount" type="text" inputmode="decimal"><label for="lnFdate">' + esc(t('ln.f.date')) + '</label><input type="date" id="lnFdate"><label for="lnFnotes">' + esc(t('ln.f.repnote')) + '</label><input id="lnFnotes" type="text" maxlength="200">';
    else h += '<label for="lnFdir">' + esc(t('ln.f.dir')) + '</label><select id="lnFdir"><option value="lent">' + esc(t('ln.f.dir.lent')) + '</option><option value="borrowed">' + esc(t('ln.f.dir.borrowed')) + '</option></select>' +
      '<label for="lnFperson">' + esc(t('ln.f.person')) + '</label><input id="lnFperson" type="text" maxlength="60"><label for="lnFamount">' + esc(t('ln.f.amount')) + '</label><input id="lnFamount" type="text" inputmode="decimal">' +
      '<div class="row2"><div><label for="lnFdate">' + esc(t('ln.f.date')) + '</label><input type="date" id="lnFdate"></div><div><label for="lnFdue">' + esc(t('ln.f.due')) + '</label><input type="date" id="lnFdue"></div></div>' +
      '<label for="lnFnotes">' + esc(t('ln.f.notes')) + '</label><input id="lnFnotes" type="text" maxlength="200"><label class="chk"><input type="checkbox" id="lnFshared"> ' + esc(t('ln.f.shared')) + '</label>';
    return h + '<p id="lnFmsg" class="err"></p><button class="primary" type="button" data-lnsave>' + esc(t('ln.save')) + '</button> <button class="small" type="button" data-lncancel>' + esc(t('ln.cancel')) + '</button></div>';
  }
  function lnFillForm() {
    var f = lnForm, l = f.loan || {}, set = function (id, v) { var e = $(id); if (e) e.value = v; };
    if (f.mode === 'repay') { set('lnFamount', l.outstanding); set('lnFdate', todayStr()); return; }
    set('lnFdir', l.direction || 'lent'); set('lnFperson', l.person || ''); set('lnFamount', l.amount || ''); set('lnFdate', l.date || todayStr()); set('lnFdue', l.due || ''); set('lnFnotes', l.notes || '');
    $('lnFshared').checked = f.mode === 'edit' ? !!l.shared : !(lnData && lnData.defaultShared === false);
  }
  // Settle-up view: open loans added up per person (same name, any capitals), lent minus borrowed.
  function loanBalancesHtml(loans) {
    var by = {}, order = [];
    loans.forEach(function (l) {
      if (l.status === 'settled') return;
      var k = l.person.trim().toLowerCase(); if (!by[k]) { by[k] = { name: l.person.trim(), net: 0 }; order.push(k); }
      by[k].net += (l.direction === 'lent' ? 1 : -1) * l.outstanding;
    });
    var rows = order.map(function (k) { return by[k]; }).filter(function (x) { return Math.abs(x.net) > 0.005; }).sort(function (x, y) { return Math.abs(y.net) - Math.abs(x.net); });
    if (!rows.length) return '';
    return '<h3 class="sec">' + esc(t('ln.net.title')) + '</h3>' + rows.map(function (x) {
      return '<p class="meta" style="margin:2px 0">' + t(x.net > 0 ? 'ln.net.owes' : 'ln.net.you', { p: esc(x.name), amt: '<b>' + esc(money(Math.abs(x.net))) + '</b>' }) + '</p>';
    }).join('');
  }
  function renderLoans(stale) {
    var d = lnData, tt = d.totals; expData.loans = d;
    var h = '<h3 class="sec" style="margin-top:0">' + esc(t('ln.title')) + '</h3><p class="hint">' + esc(t('ln.intro')) + '</p>';
    h += '<div class="kpis"><div><small>' + esc(t('ln.kpi.owed')) + '</small><b>' + esc(money(tt.owedToYou)) + '</b></div><div><small>' + esc(t('ln.kpi.owe')) + '</small><b>' + esc(money(tt.youOwe)) + '</b></div><div><small>' + esc(t('ln.kpi.over')) + '</small><b class="' + (tt.overdue ? 'neg' : '') + '">' + tt.overdue + '</b></div></div>';
    h += loanBalancesHtml(d.loans);
    h += '<div class="seg">' + ['all', 'lent', 'borrowed'].map(function (k) { return '<button type="button" data-lnf="' + k + '" class="' + (lnFilter === k ? 'on' : '') + '">' + esc(t('ln.f.' + k)) + '</button>'; }).join('') + '</div>';
    h += '<label class="chk"><input type="checkbox" data-lnsettled' + (lnSettled ? ' checked' : '') + '> ' + esc(t('ln.settled')) + '</label>';
    if (lnNote) h += '<p class="' + (lnNote.bad ? 'err' : 'hint') + '" id="lnNote">' + esc(lnNote.text) + '</p>';
    h += '<button class="primary" type="button" data-lnadd>' + esc(t('ln.add')) + '</button>';
    if (lnForm) h += lnFormHtml();
    var list = d.loans.filter(function (l) { return (lnFilter === 'all' || l.direction === lnFilter) && (lnSettled || l.status !== 'settled'); });
    h += list.length ? list.map(loanCard).join('') : '<p class="hint">' + esc(t(d.loans.length ? 'ln.nonefilter' : 'ln.none')) + '</p>';
    $('lnBody').innerHTML = h + (d.loans.length ? exportBar('loans') : '') + (stale ? t('m.last') : '');
    if (lnForm) lnFillForm();
  }
  async function loadLoans(fresh) {
    var cached = fresh ? null : await Core.kvGet('loans');
    if (cached && cached.v === 1) { lnData = cached; renderLoans(true); } else if (!lnData) { $('lnBody').innerHTML = '<p class="hint">' + esc(t('sum.loading')) + '</p>'; }
    if (!conn || !conn.token) return;
    try {
      var r = await Core.api(conn, 'loans_list', {});
      if (r && r.ok) { lnData = r; await Core.kvSet('loans', r); if ($('fsPick').value === '__loans') renderLoans(false); }
      else if (r && r.error === 'Not authorised') needAuth(t('auth.short'));
      else if (!lnData) $('lnBody').innerHTML = '<p class="hint">' + esc(errText((r && r.error) || '')) + '</p>';
    } catch (e) { if (!lnData) $('lnBody').innerHTML = t('ln.offline'); }
  }
  function lnSay(text, bad) { lnNote = { text: text, bad: !!bad }; }
  async function lnCall(action, params, okText) {
    if (!navigator.onLine || !conn || !conn.token) { lnSay(t('ln.err.offline'), true); renderLoans(false); return false; }
    try {
      var r = await Core.api(conn, action, params);
      if (r && r.ok) { lnForm = null; lnSay(okText, false); await loadLoans(true); renderLoans(false); return true; }
      if (r && r.error === 'Not authorised') { needAuth(t('auth.short')); return false; }
      lnSay(errText((r && r.error) || ''), true);
    } catch (e) { lnSay(t('ln.err.offline'), true); }
    renderLoans(false); return false;
  }
  function lnSave() {
    var f = lnForm, num = function (id) { return parseFloat(String($(id).value || '').replace(/,/g, '')); }, say = function (k, p) { $('lnFmsg').textContent = t(k, p); };
    var amount = num('lnFamount');
    if (f.mode === 'repay') {
      if (!(amount > 0)) { say('ln.err.amount'); return; }
      if (amount > f.loan.outstanding + 0.005) { say('ln.err.over', { amt: money(f.loan.outstanding) }); return; }
      return lnCall('loan_repay', { id: f.loan.id, amount: amount, date: $('lnFdate').value || todayStr(), note: $('lnFnotes').value }, t('ln.saved'));
    }
    var person = String($('lnFperson').value || '').trim(), date = $('lnFdate').value || todayStr(), due = $('lnFdue').value || '';
    if (!person) { say('ln.err.person'); return; }
    if (!(amount > 0)) { say('ln.err.amount'); return; }
    if (due && due < date) { say('ln.err.due'); return; }
    var params = { direction: $('lnFdir').value, person: person, amount: amount, date: date, due: due, notes: $('lnFnotes').value, shared: $('lnFshared').checked };
    if (f.mode === 'edit') params.id = f.loan.id;
    return lnCall('loan_save', params, t('ln.saved'));
  }
  function lnById(id) { return lnData && lnData.loans.filter(function (l) { return l.id === id; })[0]; }
  $('lnBody').addEventListener('click', function (ev) {
    var q = function (sel) { return ev.target.closest(sel); }, b;
    if ((b = q('[data-lnf]'))) { lnFilter = b.getAttribute('data-lnf'); renderLoans(false); return; }
    if (q('[data-lnadd]')) { lnForm = { mode: 'add' }; lnNote = null; renderLoans(false); return; }
    if (q('[data-lncancel]')) { lnForm = null; renderLoans(false); return; }
    if (q('[data-lnsave]')) { lnSave(); return; }
    if ((b = q('[data-lnrepay]'))) { lnForm = { mode: 'repay', loan: lnById(b.getAttribute('data-lnrepay')) }; lnNote = null; renderLoans(false); return; }
    if ((b = q('[data-lnedit]'))) { lnForm = { mode: 'edit', loan: lnById(b.getAttribute('data-lnedit')) }; lnNote = null; renderLoans(false); return; }
    if ((b = q('[data-lndel]'))) { if (confirm(t('ln.confirm.del'))) lnCall('loan_delete', { id: b.getAttribute('data-lndel') }, t('ln.deleted')); return; }
    if ((b = q('[data-lnpaydel]'))) { if (confirm(t('ln.confirm.pay'))) lnCall('loan_payment_delete', { id: b.getAttribute('data-lnpaydel') }, t('ln.saved')); return; }
    if (q('button, input, select, label, a, .lnform, [data-expact], .exportbar')) return;
    if ((b = q('[data-ln]'))) { lnOpen = lnOpen === b.getAttribute('data-ln') ? '' : b.getAttribute('data-ln'); renderLoans(false); }
  });
  $('lnBody').addEventListener('change', function (ev) { if (ev.target.hasAttribute('data-lnsettled')) { lnSettled = ev.target.checked; renderLoans(false); } });

  // ---------- Bills and committees ----------
  var bnData = null, bnUp = null, bnForm = null, bnNote = null, bnOpen = '';
  function bnBadge(b) {
    if (b.status === 'paused') return { text: t('bn.st.paused'), cls: '' };
    if (b.status === 'done') return { text: t('bn.st.done'), cls: 'ok' };
    if (b.status === 'paid') return { text: t('bn.st.paid') + (b.due ? ' \u00b7 ' + t('bn.next', { date: b.due }) : ''), cls: 'ok' };
    return bnWhen(b.daysToDue, b.status === 'soon' ? 'soon' : '');
  }
  function bnWhen(n, cls) {
    if (n < 0) return { text: n === -1 ? t('bn.over.1') : t('bn.over', { n: -n }), cls: 'over' };
    return { text: n === 0 ? t('bn.due.today') : n === 1 ? t('bn.due.tomorrow') : t('bn.due.in', { n: n }), cls: cls || '' };
  }
  function bnPayable(b) { return b.active && (b.status === 'overdue' || b.status === 'soon' || b.status === 'upcoming') && !!b.nextMonth; }
  function billCard(b) {
    var open = bnOpen === b.id, bd = bnBadge(b);
    var h = '<div class="fundcard" data-bn="' + esc(b.id) + '"><div class="fchead"><b>' + esc(b.name) + '</b><b class="' + (b.status === 'overdue' ? 'neg' : '') + '">' + esc(money(b.amount)) + '</b></div>';
    h += '<div class="meta">' + esc(t('bn.kind.' + b.kind)) + ' &middot; ' + esc(t('bn.dueday', { d: b.dueDay })) + ' <span class="lnbadge ' + bd.cls + '">' + esc(bd.text) + '</span>' +
         (b.unpaidMonths > 1 ? ' <span class="lnbadge over">' + esc(t('bn.unpaid', { n: b.unpaidMonths })) + '</span>' : '') + '</div>';
    if (b.kind === 'committee' && b.months) {
      var pct = Math.round(b.paidCount / b.months * 100);
      h += barRow(t('bn.prog', { paid: b.paidCount, total: b.months }), pct + '%', pct, b.status === 'done' ? 'var(--ok)' : '');
      h += '<div class="meta">' + esc(t('bn.left', { n: b.left, amt: money(b.leftTotal) })) + (b.payout ? ' &middot; ' + esc(t('bn.payout', { month: b.payout })) : '') + '</div>';
    }
    if (bnPayable(b)) h += '<div class="exportbar"><button class="primary" type="button" data-bnpay="' + esc(b.id) + '">' + esc(t('bn.paid')) + '</button></div>';
    if (open) {
      h += '<div class="meta">' + esc(b.shared ? t('ln.shared') : t('ln.private')) + (b.mine ? '' : ' &middot; ' + esc(t('bn.owner', { name: b.owner }))) + '</div>';
      if (b.notes) h += '<div class="meta">' + esc(b.notes) + '</div>';
      h += '<h3 class="sec">' + esc(t('bn.pays')) + '</h3>' + (b.payments.length ? b.payments.map(function (x) {
        return '<div class="qrow"><div><b>' + esc(x.month) + '</b> &middot; ' + esc(money(x.amount)) + '</div><div class="meta">' + esc(x.date) + ' &middot; ' + esc(x.by) +
               ' <button class="small" type="button" data-bnunpay="' + esc(x.id) + '">' + esc(t('bn.remove')) + '</button></div></div>';
      }).join('') : '<p class="hint">' + esc(t('bn.nopays')) + '</p>');
      if (b.mine) h += '<div class="exportbar"><button class="small" type="button" data-bnedit="' + esc(b.id) + '">' + esc(t('bn.edit')) + '</button><button class="small" type="button" data-bndel="' + esc(b.id) + '">' + esc(t('bn.delete')) + '</button></div>';
    }
    return h + '</div>';
  }
  function bnFormHtml() {
    var f = bnForm, edit = f.mode === 'edit';
    return '<div class="lnform" id="bnForm"><b>' + esc(edit ? t('bn.edit') + ': ' + f.bill.name : t('bn.add')) + '</b>' +
      '<label for="bnFkind">' + esc(t('bn.f.kind')) + '</label><select id="bnFkind"><option value="bill">' + esc(t('bn.f.kind.bill')) + '</option><option value="committee">' + esc(t('bn.f.kind.committee')) + '</option></select>' +
      '<label for="bnFname">' + esc(t('bn.f.name')) + '</label><input id="bnFname" type="text" maxlength="60">' +
      '<label for="bnFamount">' + esc(t('bn.f.amount')) + '</label><input id="bnFamount" type="text" inputmode="decimal">' +
      '<div class="row2"><div><label for="bnFday">' + esc(t('bn.f.day')) + '</label><input id="bnFday" type="number" inputmode="numeric" min="1" max="31"></div>' +
      '<div><label for="bnFremind">' + esc(t('bn.f.remind')) + '</label><input id="bnFremind" type="number" inputmode="numeric" min="0" max="30"></div></div>' +
      '<label for="bnFstart">' + esc(t('bn.f.start')) + '</label><input id="bnFstart" type="month">' +
      '<div id="bnCom"><div class="row2"><div><label for="bnFmonths">' + esc(t('bn.f.months')) + '</label><input id="bnFmonths" type="number" inputmode="numeric" min="1" max="60"></div>' +
      '<div><label for="bnFpayout">' + esc(t('bn.f.payout')) + '</label><input id="bnFpayout" type="month"></div></div></div>' +
      '<label for="bnFnotes">' + esc(t('bn.f.notes')) + '</label><input id="bnFnotes" type="text" maxlength="200">' +
      '<label class="chk"><input type="checkbox" id="bnFshared"> ' + esc(t('bn.f.shared')) + '</label>' +
      (edit ? '<label class="chk"><input type="checkbox" id="bnFactive"> ' + esc(t('bn.f.active')) + '</label>' : '') +
      '<p id="bnFmsg" class="err"></p><button class="primary" type="button" data-bnsave>' + esc(t('bn.save')) + '</button> <button class="small" type="button" data-bncancel>' + esc(t('bn.cancel')) + '</button></div>';
  }
  function bnFillForm() {
    var f = bnForm, b = f.bill || {}, set = function (id, v) { var e = $(id); if (e) e.value = v; };
    set('bnFkind', b.kind || 'bill'); set('bnFname', b.name || ''); set('bnFamount', b.amount || ''); set('bnFday', b.dueDay || ''); set('bnFremind', b.remind === undefined ? 3 : b.remind);
    set('bnFstart', b.start || ''); set('bnFmonths', b.months || ''); set('bnFpayout', b.payout || ''); set('bnFnotes', b.notes || '');
    $('bnFshared').checked = f.mode === 'edit' ? !!b.shared : !(bnData && bnData.defaultShared === false);
    if ($('bnFactive')) $('bnFactive').checked = b.active !== false;
    $('bnCom').hidden = $('bnFkind').value !== 'committee';
  }
  function upKind(type) { return t(type === 'recurring' ? 'bn.up.recurring' : type === 'loan_pay' ? 'bn.up.loanpay' : type === 'loan_get' ? 'bn.up.loanget' : 'bn.kind.' + type); }
  // A short "coming up" strip on the Add screen: what is late or due in the next 7 days (from the saved copy, refreshed when online).
  // Savings goals card on Add: the funds that have a target, as short progress bars (from the Funds overview; tap opens it).
  var goalAt = 0;
  async function paintGoals(fetchNew) {
    var box = $('goalBox'); if (!box) return;
    var d = await Core.kvGet('funds:all');
    if (fetchNew && conn && conn.token && navigator.onLine && Date.now() - goalAt > 300000) {
      goalAt = Date.now();
      try { var r = await Core.api(conn, 'funds_overview'); if (r && r.ok) { d = r; await Core.kvSet('funds:all', r); } } catch (e) { /* keep the saved copy */ }
    }
    var gs = d && d.funds ? d.funds.filter(function (f) { return f.target > 0 && f.targetDate; }) : [];
    if (!gs.length) { box.hidden = true; return; }
    box.innerHTML = '<b>' + esc(t('goal.title')) + '</b>' + gs.slice(0, 3).map(function (f) { return barRow(f.name, f.progress + '%', f.progress, targetColor(f)); }).join('') +
      (gs.length > 3 ? '<div class="meta">' + esc(t('up.more', { n: gs.length - 3 })) + '</div>' : '');
    box.hidden = false;
  }
  $('goalBox').addEventListener('click', function () { fsFund = '__all'; switchTab('funds'); });
  var upAt = 0;
  async function paintUpcoming(fetchNew) {
    var box = $('upBox'); if (!box) return;
    var u = await Core.kvGet('upcoming');
    if (fetchNew && conn && conn.token && navigator.onLine && Date.now() - upAt > 120000) {
      upAt = Date.now();
      try { var r = await Core.api(conn, 'upcoming', {}); if (r && r.ok) { u = r; await Core.kvSet('upcoming', r); bnUp = r; } } catch (e) { /* keep the saved copy */ }
    }
    var soon = u && u.v === 1 ? u.items.filter(function (x) { return x.daysToDue <= 7; }) : [];
    if (!soon.length) { box.hidden = true; return; }
    box.innerHTML = '<b>' + esc(t('up.strip', { n: soon.length })) + '</b>' + soon.slice(0, 3).map(function (x) {
      var w = bnWhen(x.daysToDue, '');
      return '<div class="meta"><span class="' + (w.cls === 'over' ? 'neg' : '') + '">' + esc(w.text) + '</span> &middot; ' + esc(x.name) + ' &middot; ' + esc(money(x.amount)) + '</div>';
    }).join('') + (soon.length > 3 ? '<div class="meta">' + esc(t('up.more', { n: soon.length - 3 })) + '</div>' : '');
    box.hidden = false;
  }
  function bnUpHtml() {
    var u = bnUp, h = '<h3 class="sec">' + esc(t('bn.up.title')) + '</h3>';
    if (!u) return '';
    if (!u.items.length) return h + '<p class="hint">' + esc(t('bn.up.none')) + '</p>';
    return h + u.items.map(function (x) {
      var w = bnWhen(x.daysToDue, '');
      return '<div class="qrow"><div><b>' + esc(x.name) + '</b> &middot; ' + esc(money(x.amount)) + '</div><div class="meta">' + esc(x.due) + ' &middot; <span class="' + (w.cls === 'over' ? 'neg' : '') + '">' + esc(w.text) + '</span> &middot; ' + esc(upKind(x.type)) + '</div></div>';
    }).join('') + '<p class="meta">' + esc(t('bn.up.total', { amt: money(u.total) })) + (u.incoming ? ' &middot; ' + esc(t('bn.up.incoming', { amt: money(u.incoming) })) : '') + '</p>';
  }
  function renderBills(stale) {
    var d = bnData, tt = d.totals;
    var h = '<h3 class="sec" style="margin-top:0">' + esc(t('bn.title')) + '</h3><p class="hint">' + esc(t('bn.intro')) + '</p>';
    h += '<div class="kpis"><div><small>' + esc(t('bn.kpi.pay')) + '</small><b>' + esc(money(tt.unpaidAmount)) + '</b></div><div><small>' + esc(t('bn.kpi.late')) + '</small><b class="' + (tt.overdue ? 'neg' : '') + '">' + tt.overdue + '</b></div><div><small>' + esc(t('bn.kpi.soon')) + '</small><b>' + tt.dueSoon + '</b></div></div>';
    if (bnNote) h += '<p class="' + (bnNote.bad ? 'err' : 'hint') + '" id="bnNote">' + esc(bnNote.text) + '</p>';
    h += '<button class="primary" type="button" data-bnadd>' + esc(t('bn.add')) + '</button>';
    if (bnForm) h += bnFormHtml();
    h += d.bills.length ? d.bills.map(billCard).join('') : '<p class="hint">' + esc(t('bn.none')) + '</p>';
    h += bnUpHtml();
    $('bnBody').innerHTML = h + (stale ? t('m.last') : '');
    if (bnForm) bnFillForm();
  }
  async function loadBills(fresh) {
    var cb = fresh ? null : await Core.kvGet('bills'), cu = fresh ? null : await Core.kvGet('upcoming');
    if (cu && cu.v === 1) bnUp = cu;
    if (cb && cb.v === 1) { bnData = cb; renderBills(true); } else if (!bnData) { $('bnBody').innerHTML = '<p class="hint">' + esc(t('sum.loading')) + '</p>'; }
    if (!conn || !conn.token) return;
    try {
      var rs = await Promise.all([Core.api(conn, 'bills_list', {}), Core.api(conn, 'upcoming', {})]), r = rs[0], u = rs[1];
      if (u && u.ok) { bnUp = u; await Core.kvSet('upcoming', u); }
      if (r && r.ok) { bnData = r; await Core.kvSet('bills', r); if ($('fsPick').value === '__bills') renderBills(false); }
      else if (r && r.error === 'Not authorised') needAuth(t('auth.short'));
      else if (!bnData) $('bnBody').innerHTML = '<p class="hint">' + esc(errText((r && r.error) || '')) + '</p>';
    } catch (e) { if (!bnData) $('bnBody').innerHTML = '<p class="hint">' + esc(t('bn.offline')) + '</p>'; }
  }
  function bnSay(text, bad) { bnNote = { text: text, bad: !!bad }; }
  async function bnCall(action, params, okText) {
    if (!navigator.onLine || !conn || !conn.token) { bnSay(t('bn.err.offline'), true); renderBills(false); return false; }
    try {
      var r = await Core.api(conn, action, params);
      if (r && r.ok) { bnForm = null; bnSay(okText, false); await loadBills(true); renderBills(false); return true; }
      if (r && r.error === 'Not authorised') { needAuth(t('auth.short')); return false; }
      bnSay(errText((r && r.error) || ''), true);
    } catch (e) { bnSay(t('bn.err.offline'), true); }
    renderBills(false); return false;
  }
  function bnSave() {
    var f = bnForm, say = function (k) { $('bnFmsg').textContent = t(k); }, kind = $('bnFkind').value;
    var name = String($('bnFname').value || '').trim(), amount = parseFloat(String($('bnFamount').value || '').replace(/,/g, '')), day = parseInt($('bnFday').value, 10);
    var remind = String($('bnFremind').value).trim() === '' ? 3 : parseInt($('bnFremind').value, 10), start = $('bnFstart').value || '', months = parseInt($('bnFmonths').value, 10) || 0, payout = $('bnFpayout').value || '';
    if (!name) { say('bn.err.name'); return; }
    if (!(amount > 0)) { say('bn.err.amount'); return; }
    if (!(day >= 1 && day <= 31)) { say('bn.err.day'); return; }
    if (!(remind >= 0 && remind <= 30)) { say('bn.err.remind'); return; }
    if (kind === 'committee' && !start) { say('bn.err.start'); return; }
    if (kind === 'committee' && !(months >= 1 && months <= 60)) { say('bn.err.months'); return; }
    var params = { kind: kind, name: name, amount: amount, dueDay: day, remind: remind, start: start, months: kind === 'committee' ? months : '', payout: kind === 'committee' ? payout : '', notes: $('bnFnotes').value, shared: $('bnFshared').checked };
    if (f.mode === 'edit') { params.id = f.bill.id; params.active = $('bnFactive').checked; } else params.cid = f.cid;
    return bnCall('bill_save', params, t('bn.saved'));
  }
  function bnById(id) { return bnData && bnData.bills.filter(function (b) { return b.id === id; })[0]; }
  $('bnBody').addEventListener('click', function (ev) {
    var q = function (sel) { return ev.target.closest(sel); }, b;
    if (q('[data-bnadd]')) { bnForm = { mode: 'add', cid: newId().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) }; bnNote = null; renderBills(false); return; }
    if (q('[data-bncancel]')) { bnForm = null; renderBills(false); return; }
    if (q('[data-bnsave]')) { bnSave(); return; }
    if ((b = q('[data-bnpay]'))) { var bill = bnById(b.getAttribute('data-bnpay')); if (bill) bnCall('bill_pay', { id: bill.id, date: todayStr() }, t('bn.marked', { month: bill.nextMonth })); return; }
    if ((b = q('[data-bnunpay]'))) { if (confirm(t('bn.confirm.pay'))) bnCall('bill_unpay', { id: b.getAttribute('data-bnunpay') }, t('bn.saved')); return; }
    if ((b = q('[data-bnedit]'))) { bnForm = { mode: 'edit', bill: bnById(b.getAttribute('data-bnedit')) }; bnNote = null; renderBills(false); return; }
    if ((b = q('[data-bndel]'))) { if (confirm(t('bn.confirm.del'))) bnCall('bill_delete', { id: b.getAttribute('data-bndel') }, t('bn.deleted')); return; }
    if (q('button, input, select, label, a, .lnform')) return;
    if ((b = q('[data-bn]'))) { bnOpen = bnOpen === b.getAttribute('data-bn') ? '' : b.getAttribute('data-bn'); renderBills(false); }
  });
  $('bnBody').addEventListener('change', function (ev) { if (ev.target.id === 'bnFkind') $('bnCom').hidden = ev.target.value !== 'committee'; });

  // ---------- Past reflections ----------
  function renderPastReflections(d, stale) {
    var box = $('refPastBody');
    if (!d.items.length) { box.innerHTML = '<p class="hint">' + esc(t('rp.none')) + '</p>'; return; }
    box.innerHTML = d.items.map(function (x) {
      var k = x.kind === 'Weekly' ? 'w' : 'm';
      return '<div class="fundcard"><div class="fchead"><b>' + esc(I18N.label(x.label)) + '</b><span class="meta">' + esc(x.date) + '</span></div>' +
        [x.q1, x.q2, x.q3].map(function (a, i) { return a ? '<div class="meta"><b>' + esc(t('ref.q.' + k + (i + 1))) + '</b><br>' + esc(a) + '</div>' : ''; }).join('') +
        (x.numbers ? '<div class="meta">' + esc(x.numbers) + '</div>' : '') + '</div>';
    }).join('') + (stale ? t('m.last') : '');
  }
  async function loadPastReflections() {
    var box = $('refPastBody'), cached = await Core.kvGet('reflections');
    if (cached && cached.v === 1) renderPastReflections(cached, true); else box.textContent = t('sum.loading');
    if (!conn || !conn.token || !navigator.onLine) { if (!cached) box.textContent = t('rp.offline'); return; }
    try {
      var r = await Core.api(conn, 'reflections_list', {});
      if (r && r.ok) { await Core.kvSet('reflections', r); renderPastReflections(r, false); }
      else if (r && r.error === 'Not authorised') needAuth(t('auth.short'));
      else if (!cached) box.textContent = errText((r && r.error) || '');
    } catch (e) { if (!cached) box.textContent = t('rp.offline'); }
  }
  $('refPast').addEventListener('toggle', function () { if ($('refPast').open) loadPastReflections(); });

  // ---------- "A new version is ready" notice (never reloads by itself, so an entry is never interrupted) ----------
  function showUpdate() { $('updText').textContent = t('upd.text'); $('updBtn').textContent = t('upd.btn'); $('updBanner').hidden = false; }
  $('updBtn').addEventListener('click', function () { location.reload(); });

  // ---------- Export: print / PDF, CSV and share (Exporter, in export.js) ----------
  var expData = {};   // the data of the report on screen, so it can be exported
  function canShareFiles() {
    try { return !!(navigator.canShare && typeof File === 'function' && navigator.canShare({ files: [new File(['x'], 'a.csv', { type: 'text/csv' })] })); } catch (e) { return false; }
  }
  function exportBar(kind) {
    return '<div class="exportbar" data-exp="' + kind + '"><button class="small" type="button" data-expact="print">' + esc(t('ex.print')) + '</button><button class="small" type="button" data-expact="csv">' +
           esc(t('ex.csv')) + '</button>' + (canShareFiles() ? '<button class="small" type="button" data-expact="share">' + esc(t('ex.share')) + '</button>' : '') + '</div><p class="hint" data-exmsg="' + kind + '"></p>';
  }
  function exMsg(kind, text, bad) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-exmsg="' + kind + '"]'), function (m) { m.textContent = text || ''; m.className = bad ? 'err' : 'hint'; });
  }
  function exHelpers() {
    return { t: t, typeLabel: typeLabel, person: conn && conn.person, date: todayStr(), currency: (cfg && cfg.currency) || 'PKR' };
  }
  // the model and the file name for what is on screen
  function exportModel(kind) {
    var H = exHelpers(), M = Exporter.models, d;
    if (kind === 'month' && (d = expData.month)) return { model: M.month(d, H), name: Exporter.filename(['month-report', d.stats && d.stats.label], 'csv') };
    if (kind === 'year' && (d = expData.year)) return { model: M.year(d, H), name: Exporter.filename(['year-report', d.year], 'csv') };
    if (kind === 'fund' && (d = expData.fund)) return { model: M.fund(d, H), name: Exporter.filename(['fund', d.fund && d.fund.name, todayStr()], 'csv') };
    if (kind === 'overview' && (d = expData.overview)) return { model: M.overview(d, H), name: Exporter.filename(['funds-overview', todayStr()], 'csv') };
    if (kind === 'loans' && (d = expData.loans)) return { model: M.loans(d, H), name: Exporter.filename(['loans', todayStr()], 'csv') };
    if (kind === 'trends' && (d = expData.trends)) return { model: M.trends(d, H), name: Exporter.filename(['trends', d.by, d.months.length + 'm', todayStr()], 'csv') };
    if (kind === 'range' && (d = expData.range)) return { model: M.range(d, H), name: Exporter.filename(['report', d.from, 'to', d.to], 'csv') };
    if (kind === 'drill' && (d = expData.drill)) return { model: M.entries(d.entries, H, { from: d.from, to: d.to, scope: d.scope, category: d.category }), name: Exporter.filename(['entries', d.category, d.from, 'to', d.to], 'csv') };
    if (kind === 'zakat' && zk) return { model: M.zakat(zk, zkCalc(zk), H), name: Exporter.filename(['zakat', todayStr()], 'csv') };
    return null;
  }
  function downloadCsv(model, name) {
    var blob = new Blob([Exporter.csv(model)], { type: 'text/csv;charset=utf-8' }), url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  }
  async function shareCsv(kind, model, name) {
    try {
      var file = new File([Exporter.csv(model)], name, { type: 'text/csv' });
      if (!(navigator.canShare && navigator.canShare({ files: [file] }))) throw new Error('no share');
      await navigator.share({ files: [file], title: model.title });
      exMsg(kind, t('ex.share.ok'));
    } catch (e) {
      if (e && e.name === 'AbortError') return;   // the person closed the share sheet
      downloadCsv(model, name); exMsg(kind, t('ex.share.fail'));
    }
  }
  function printModel(kind, model) {
    var area = $('printArea');
    area.innerHTML = Exporter.html(model, { appName: t('ex.app'), dir: I18N.getLang() === 'ur' ? 'rtl' : 'ltr' });
    area.hidden = false; document.body.classList.add('printing');
    var done = function () { document.body.classList.remove('printing'); area.hidden = true; area.innerHTML = ''; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    exMsg(kind, t('ex.print.hint'));
    try { window.print(); } catch (e) { done(); exMsg(kind, t('ex.err.empty'), true); }
  }
  // the entries of a date range come from the script
  async function entriesModelFor() {
    var from = $('exFrom').value, to = $('exTo').value, scope = $('exWho').value === 'all' && hhAvailable() ? 'all' : 'mine';
    if (!from || !to || from > to) { exMsg('entries', t('ex.err.range'), true); return null; }
    if (!conn || !conn.token || !navigator.onLine) { exMsg('entries', t('ex.err.offline'), true); return null; }
    exMsg('entries', t('ex.e.working'));
    try {
      var r = await Core.api(conn, 'export_entries', { from: from, to: to, scope: scope });
      if (!(r && r.ok)) { exMsg('entries', errText((r && r.error) || ''), true); return null; }
      if (!r.entries.length) { exMsg('entries', t('ex.err.empty'), true); return null; }
      exMsg('entries', '');
      return { warn: r.truncated ? t('ex.err.big', { n: r.limit }) : '', model: Exporter.models.entries(r.entries, exHelpers(), { from: from, to: to, scope: scope }), name: Exporter.filename(['entries', from, 'to', to, scope === 'all' ? 'everyone' : 'mine'], 'csv') };
    } catch (e) { exMsg('entries', t('ex.err.offline'), true); return null; }
  }
  async function doExport(kind, act) {
    var m = kind === 'entries' ? await entriesModelFor() : exportModel(kind);
    if (!m) { if (kind !== 'entries') exMsg(kind, t('ex.err.empty'), true); return; }
    if (act === 'print') printModel(kind, m.model);
    else if (act === 'csv') { downloadCsv(m.model, m.name); exMsg(kind, t('ex.csv.ok', { name: m.name })); }
    else if (act === 'share') await shareCsv(kind, m.model, m.name);
    if (m.warn) exMsg(kind, (document.querySelector('[data-exmsg="' + kind + '"]').textContent + ' ' + m.warn).trim(), true);   // a cut-off warning stays next to the confirmation
  }
  function setExportDefaults() {
    var d0 = todayStr();
    if (!$('exFrom').value) $('exFrom').value = d0.slice(0, 8) + '01';
    if (!$('exTo').value) $('exTo').value = d0;
    var all = $('exWho').querySelector('option[value=all]'); all.disabled = !hhAvailable(); if (!hhAvailable()) $('exWho').value = 'mine';
    Array.prototype.forEach.call(document.querySelectorAll('#expEntries [data-expact=share]'), function (b) { b.hidden = !canShareFiles(); });
  }

  // ---------- events ----------
  Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
    b.addEventListener('click', function () { var k = b.getAttribute('data-tab'); if (k === 'more') openMore(); else switchTab(k); });
  });
  // ---------- More menu (bottom sheet) ----------
  var MI = {
    reflect: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>',
    loans: '<path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 014-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 01-4 4H3"/>',
    bills: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    transfer: '<path d="M4 8h14l-3-3"/><path d="M20 16H6l3 3"/>',
    zakat: '<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>',
    langBtn: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 010 20M12 2a15 15 0 000 20"/>',
    installBtn: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    bioToggle: '<path d="M5 12a7 7 0 0114 0"/><path d="M8 15a4 4 0 018 0v2"/><path d="M12 14v6"/>',
    lockNow: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>',
    diagLink: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    resetLink: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>'
  };
  function moreItem(key, label, icon, danger) {
    return '<button type="button" class="mi' + (danger ? ' danger' : '') + '" data-more="' + key + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + icon + '</svg><span>' + esc(label) + '</span></button>';
  }
  function openMore() {
    var h = moreItem('reflect', t('tab.reflect'), MI.reflect) + moreItem('f:__loans', t('ln.pick'), MI.loans) + moreItem('f:__bills', t('bn.pick'), MI.bills) +
      moreItem('f:__transfer', t('xf.pick'), MI.transfer) + moreItem('f:__zakat', t('zk.pick'), MI.zakat);
    ['langBtn', 'installBtn', 'bioToggle', 'lockNow', 'diagLink', 'resetLink'].forEach(function (id) {
      var el = $(id); if (el && !el.hidden) h += moreItem(id, el.textContent, MI[id], id === 'resetLink');
    });
    $('moreGrid').innerHTML = h; $('moreSheet').hidden = false;
  }
  function closeMore() { $('moreSheet').hidden = true; }
  $('moreSheet').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-more]');
    if (!b) { if (ev.target.id === 'moreSheet' || ev.target.closest('[data-moreclose]')) closeMore(); return; }
    var k = b.getAttribute('data-more'); closeMore();
    if (k === 'reflect') switchTab('reflect');
    else if (k.indexOf('f:') === 0) { fsFund = k.slice(2); switchTab('funds'); }
    else if ($(k)) $(k).click();
  });
  $('pinToggle').addEventListener('click', function () { pinOpen = true; lockLayout(); $('pinIn').focus(); });

  $('category').addEventListener('change', function () {
    if (depositMode && $('category').value !== depositMode.category) { depositMode = null; renderEdit(); }   // choosing another category ends the deposit
    syncType();
  });
  $('type').addEventListener('change', renderPreview);
  $('amount').addEventListener('input', renderPreview);
  $('date').addEventListener('change', renderPreview);
  $('monPeriod').addEventListener('change', loadMonth);
  $('monBody').addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-limedit')) { openLimits(); return; }
    if (b.id === 'incAdd') { $('incDate').value = todayStr(); $('incForm').hidden = false; $('incAmt').focus(); }
    else if (b.hasAttribute('data-incdel')) deleteIncome(b.getAttribute('data-incdel'));
  });
  $('incSave').addEventListener('click', saveIncome);
  $('incCancel').addEventListener('click', function () { $('incForm').hidden = true; paint($('incMsg'), '', ''); });
  $('zkBody').addEventListener('input', function (ev) { zkField(ev.target, false); });
  $('zkBody').addEventListener('change', function (ev) { zkField(ev.target, true); });
  $('zkBody').addEventListener('click', zkClick);
  $('trBody').addEventListener('change', function (ev) { if (ev.target.id === 'trFrom' || ev.target.id === 'trTo') { trKeep(); if (ev.target.id === 'trFrom' && trState.to === trState.from) trState.to = ''; renderTransfers(false); } });
  $('trBody').addEventListener('click', function (ev) {
    if (ev.target.closest('[data-trsave]')) { trSave(); return; }
    var u = ev.target.closest('[data-trundo]');
    if (u && confirm(t('xf.confirm.undo'))) trCall('fund_transfer_undo', { cid: u.getAttribute('data-trundo') }, t('xf.undone'));
  });
  $('fsPick').addEventListener('change', function () { fsFund = $('fsPick').value; loadFunds(); });
  $('fsBody').addEventListener('click', function (ev) {
    if (ev.target.closest('[data-fszk]')) { fsFund = '__zakat'; loadFunds(); return; }
    var trb = ev.target.closest('button[data-fstr]');
    if (trb) { trState = { from: trb.getAttribute('data-fstr') || '', to: '', note: '', msg: null, cid: newId().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) }; fsFund = '__transfer'; loadFunds(); return; }
    var card = ev.target.closest('[data-fo]');
    if (card) { fsFund = card.getAttribute('data-fo'); loadFunds(); return; }
    var b = ev.target.closest('button[data-fspay]');
    if (b) { switchTab('add'); chooseFund(norm(b.getAttribute('data-fspay'))); return; }
    var dpb = ev.target.closest('button[data-fsdep]');
    if (dpb) startDeposit(dpb.getAttribute('data-fsdep'));
  });
  $('monBody').addEventListener('click', function (ev) {
    var a = ev.target.closest('a[data-fs]');
    if (a) { fsFund = a.getAttribute('data-fs'); switchTab('funds'); }
  });
  $('fundChips').addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (b) chooseFund(norm(b.getAttribute('data-fundchip')));
  });
  $('fundNoteX').addEventListener('click', async function () { fundNoteDay = todayStr(); await Core.kvSet('fundNoteDay', fundNoteDay); renderFundNote(); });
  window.addEventListener('hashchange', applyHash);
  $('refPeriod').addEventListener('change', loadSummary);
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('[data-expact]') : null, bar = b && b.closest('[data-exp]');
    if (b && bar) doExport(bar.getAttribute('data-exp'), b.getAttribute('data-expact'));
  });
  $('expEntries').addEventListener('toggle', function () { if ($('expEntries').open) setExportDefaults(); });
  $('histRefresh').addEventListener('click', function () { loadHistory(); });
  $('histQ').addEventListener('input', function () {
    if (histMode === 'all') { renderHousehold(false); return; }
    renderHistory();
    if (histQuery().length && !histWide && histMode === 'mine') { histWide = true; loadHistory(); }   // first search: fetch the longer list once
  });
  $('histSeg').addEventListener('click', function (ev) { var b = ev.target.closest('button[data-hm]'); if (b) { histMode = b.getAttribute('data-hm'); renderHistMode(); loadHistory(); } });
  $('histPerson').addEventListener('change', function () { hhPerson = $('histPerson').value; loadHousehold(false); });
  $('histMore').addEventListener('click', function () { loadHousehold(true); });
  $('micBtn').addEventListener('click', startVoice);
  $('rcBtn').addEventListener('click', function () { $('rcFile').click(); });
  $('rcClear').addEventListener('click', rcClearPending);
  $('rcFile').addEventListener('change', async function () {
    var f = $('rcFile').files && $('rcFile').files[0]; if (!f) return;
    try { rcPending = await readReceipt(f); rcShowPending(); } catch (e) { rcPending = null; rcShowPending(); rcMsg(t(e && /^rc\./.test(e.message) ? e.message : 'rc.err.type'), true); }
  });
  $('rcAddFile').addEventListener('change', function () { var f = $('rcAddFile').files && $('rcAddFile').files[0]; if (f) attachLater(f); });
  $('rcClose').addEventListener('click', function () { $('rcView').hidden = true; rcViewId = ''; $('rcImg').removeAttribute('src'); });
  $('rcReplace').addEventListener('click', function () { rcTarget = rcViewId; $('rcView').hidden = true; $('rcAddFile').value = ''; $('rcAddFile').click(); });
  $('rcRemove').addEventListener('click', async function () {
    var id = rcViewId; if (!id || !confirm(t('rc.confirm.remove'))) return;
    try {
      var r = await Core.api(conn, 'receipt_delete', { entryId: id });
      if (r && r.ok) { $('rcView').hidden = true; rcViewId = ''; histNote = t('rc.removed'); await setReceiptFlag(id, false); }
      else $('rcViewMsg').textContent = errText((r && r.error) || '');
    } catch (e) { $('rcViewMsg').textContent = t('rc.offline'); }
  });
  $('smsBtn').addEventListener('click', function () { $('smsBox').hidden = !$('smsBox').hidden; if (!$('smsBox').hidden) $('smsText').focus(); });
  $('smsFill').addEventListener('click', function () { var v = String($('smsText').value || '').trim(); if (!v) { smsMsg(t('sms.empty'), true); return; } applySms(v); });
  $('smsClip').addEventListener('click', async function () {
    try { var v = await navigator.clipboard.readText(); $('smsText').value = v; if (String(v).trim()) applySms(v); else smsMsg(t('sms.empty'), true); }
    catch (e) { smsMsg(t('sms.clipfail'), true); }   // the phone did not allow reading the clipboard: paste into the box by hand
  });

  $('diagLink').addEventListener('click', openDiag);
  $('diagBack').addEventListener('click', closeDiag);
  $('diagRun').addEventListener('click', runDiag);
  $('diagCopy').addEventListener('click', async function () {
    var text = diagReport();
    try { await navigator.clipboard.writeText(text); $('diagText').hidden = true; $('diagMsg').textContent = t('diag.copied'); }
    catch (e) { $('diagText').value = text; $('diagText').hidden = false; $('diagText').select(); $('diagMsg').textContent = t('diag.copyfail'); }
  });
  $('payment').addEventListener('change', showPayNote);
  $('langBtn').addEventListener('click', async function () { lang = lang === 'ur' ? 'en' : 'ur'; await Core.kvSet('lang', lang); applyLang(); });
  $('bioToggle').addEventListener('click', function () { if (bioRec) disableBio(); else enableBio(); });
  $('bioBtn').addEventListener('click', bioUnlock);

  $('save').addEventListener('click', async function () {
    var amount = parseFloat(($('amount').value || '').replace(/,/g, ''));
    if (!isFinite(amount) || amount <= 0) { say(t('f.invalid'), 'err'); $('amount').focus(); return; }
    if (!cfg) { say(t('f.nocfg'), 'err'); return; }
    var f = collect(amount);
    if (editing) { await saveEdit(f); return; }
    if (depositMode) { f.type = 'Savings'; f.fundAction = 'deposit'; }
    var id = newId();
    var entry = { id: id, savedAt: Date.now(), kind: 'expense',
                  payload: Object.assign({ id: id, device: (conn && conn.device) || 'Android', person: conn.person }, f) };
    await Core.qPut(entry); queue.push(entry);
    if (rcPending) { await queueReceipt(id, rcPending, f.amount + ' \u00b7 ' + f.category); rcClearPending(); }   // the photo waits right behind its entry
    prefs = { category: f.category, payment: f.payment }; Core.kvSet('prefs', prefs);   // remembered for next time
    $('amount').value = ''; $('remarks').value = ''; setNow(); $('after').innerHTML = '';
    depositMode = null;   // the next entry is a normal one again
    say(t('saved.local'), 'ok');
    renderAll(); registerBackgroundSync(); runSync();
  });

  $('editCancel').addEventListener('click', function () { endEdit(); say('', ''); });
  $('depositCancel').addEventListener('click', function () { depositMode = null; renderEdit(); });
  $('editDelete').addEventListener('click', function () { if (editing) deleteEntry(editing.src, editing.id); });

  $('favs').addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    var f = favs.filter(function (x) { return x.id === b.getAttribute('data-fav'); })[0];
    if (f && cfg) applyFav(f);
  });
  $('favList').addEventListener('click', async function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    var id = b.getAttribute('data-favdel');
    favs = favs.filter(function (x) { return x.id !== id; }); await Core.kvSet('favs', favs); renderFavs();
  });
  $('favSave').addEventListener('click', async function () {
    var cat = $('category').value;
    if (!cat) return;
    var label = window.prompt(t('fav.prompt'), ($('remarks').value || cat).trim().slice(0, 20));
    label = label ? label.trim().slice(0, 24) : '';
    if (!label) return;
    var amount = parseFloat(($('amount').value || '').replace(/,/g, '')) || 0;
    favs.push({ id: newId(), label: label, amount: amount, category: cat, payment: $('payment').value, remarks: $('remarks').value });
    await Core.kvSet('favs', favs); renderFavs(); say(t('fav.saved'), 'ok');
  });

  $('histList').addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (!b) { var hr = ev.target.closest('[data-hrow]'); if (hr && hr.nextElementSibling) hr.nextElementSibling.hidden = !hr.nextElementSibling.hidden; return; }
    var act = b.getAttribute('data-act'), src = b.getAttribute('data-src'), id = b.getAttribute('data-id');
    if (act === 'edit') startEdit(src, id);
    if (act === 'del') deleteEntry(src, id);
    if (act === 'rcview') viewReceipt(id);
    if (act === 'rcadd') { rcTarget = id; $('rcAddFile').value = ''; $('rcAddFile').click(); }
  });

  $('refSave').addEventListener('click', async function () {
    var sel = $('refPeriod').value, q1 = $('q1').value.trim(), q2 = $('q2').value.trim(), q3 = $('q3').value.trim();
    if (!q1 && !q2 && !q3) { paint($('refStatus'), t('ref.empty'), 'err'); return; }
    var id = newId();
    var entry = { id: id, savedAt: Date.now(), kind: 'reflection',
                  payload: { action: 'reflect', id: id, kind: periodKind(sel), date: periodDate(sel), q1: q1, q2: q2, q3: q3 } };
    await Core.qPut(entry); queue.push(entry);
    $('q1').value = ''; $('q2').value = ''; $('q3').value = '';
    paint($('refStatus'), t('ref.saved'), 'ok');
    renderAll(); registerBackgroundSync(); paintReview(false);
    revAt = 0; await runSync(); paintReview(true);   // once it is on the sheet, the saved list (not the waiting queue) must show it
  });

  $('syncBtn').addEventListener('click', async function () { say(t('sync.syncing'), ''); await runSync(); loadConfig(); });
  $('retryCfg').addEventListener('click', function () { say(t('cfg.trying'), ''); loadConfig(); });
  $('qlist').addEventListener('click', async function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    var id = b.getAttribute('data-id'), act = b.getAttribute('data-act');
    if (act === 'del') { await Core.qDel(id); await refresh(); }
    if (act === 'retry') {
      var e = queue.filter(function (x) { return x.id === id; })[0];
      if (e) { e.failed = false; e.error = ''; await Core.qPut(e); await refresh(); registerBackgroundSync(); runSync(); }
    }
  });

  // setup, sign-in and PIN screens
  $('sSave').addEventListener('click', async function () {
    var api = $('sApi').value.trim(), person = $('sPerson').value.trim();
    if (!/^https:\/\/script\.google\.com\/.+\/exec/.test(api) || !person) { $('sMsg').textContent = t('setup.invalid'); return; }
    conn = { api: api, person: person, token: '', deviceId: deviceId, device: 'Android' };
    await Core.kvSet('conn', conn); route();
  });
  $('otpSend').addEventListener('click', sendCode);
  $('otpResend').addEventListener('click', sendCode);
  $('otpVerify').addEventListener('click', verifyCode);
  function paintOtp() {
    var v = $('otpCode').value, bx = $('otpBoxes').children;
    for (var i = 0; i < bx.length; i++) { bx[i].textContent = v.charAt(i); bx[i].className = i === Math.min(v.length, 5) && d_active() ? 'on' : ''; }
  }
  function d_active() { return document.activeElement === $('otpCode'); }
  ['input', 'focus', 'blur'].forEach(function (ev) { $('otpCode').addEventListener(ev, paintOtp); });
  $('otpCode').addEventListener('input', function () { if (this.value.length === 6) verifyCode(); });
  ['type', 'payment', 'date'].forEach(function (id) { $(id).addEventListener('change', renderMoreSum); });
  $('actCancel').addEventListener('click', function () { forceActivate = false; forgot = false; route(); });
  $('actChange').addEventListener('click', async function () {
    if (queue.length && !confirm(t('change.confirm', { n: queue.length }))) return;
    await Core.kvDel('conn'); await Core.kvDel('cfg'); await Core.kvDel('pin'); await Core.kvDel('bio');
    conn = null; cfg = null; pinRec = null; bioRec = null; forceActivate = false; forgot = false; route();
  });
  $('pinSave').addEventListener('click', async function () {
    var a = $('pin1').value, b = $('pin2').value, m = $('pinSetMsg');
    if (!/^\d{4,6}$/.test(a)) { m.textContent = t('pin.digits'); return; }
    if (a !== b) { m.textContent = t('pin.match'); return; }
    try { await savePin(a); } catch (e) { m.textContent = t('pin.nosave'); return; }
    $('pin1').value = ''; $('pin2').value = ''; m.textContent = '';
    unlockNow();
  });
  $('pinGo').addEventListener('click', tryUnlock);
  $('pinIn').addEventListener('input', function () { if (pinRec && this.value.length === pinRec.len) tryUnlock(); });
  $('forgotPin').addEventListener('click', function () { forceActivate = true; forgot = true; $('otpMsg').textContent = t('otp.forgot'); $('otpBox').hidden = true; $('otpSend').hidden = false; route(); });
  $('lockNow').addEventListener('click', function () { locked = true; route(); });

  $('resetLink').addEventListener('click', async function () {
    var n = queue.length;
    if (!confirm(n ? t('reset.confirm.n', { n: n }) : t('reset.confirm'))) return;
    ['conn', 'cfg', 'pin', 'bio', 'prefs', 'favs', 'recent', 'fundNoteDay'].forEach(function (k) { Core.kvDel(k); });
    (await Core.kvKeys()).forEach(function (k) { if (/^(summary|month|fund|funds|year|household|trends|range|drill):/.test(String(k)) || k === 'loans' || k === 'bills' || k === 'upcoming' || k === 'transfers' || k === 'reflections') Core.kvDel(k); });
    await Core.qClear();
    conn = null; cfg = null; pinRec = null; bioRec = null; queue = []; favs = []; prefs = {}; recent = []; fundNoteDay = ''; forceActivate = false; forgot = false; formReady = false;
    say('', ''); route();
  });

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installPrompt = e; $('installBtn').hidden = false; });
  window.addEventListener('appinstalled', function () { $('installBtn').hidden = true; installPrompt = null; });
  $('installBtn').addEventListener('click', function () { if (installPrompt) { installPrompt.prompt(); installPrompt = null; $('installBtn').hidden = true; } });

  window.addEventListener('online', async function () { renderNet(); await runSync(); loadConfig(); });
  window.addEventListener('offline', renderNet);
  document.addEventListener('visibilitychange', async function () {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
    var limit = ((cfg && cfg.lockSeconds) || 60) * 1000;
    if (pinRec && conn && conn.token && !locked && hiddenAt && Date.now() - hiddenAt > limit) { locked = true; route(); }
    await refresh(); await runSync(); loadConfig();
  });
  setInterval(function () { if (queue.some(function (e) { return !e.failed; })) runSync(); }, 30000);

  // ---------- start ----------
  async function boot() {
    conn = (await Core.kvGet('conn')) || null;
    pinRec = (await Core.kvGet('pin')) || null;
    bioRec = (await Core.kvGet('bio')) || null;
    prefs = (await Core.kvGet('prefs')) || {};
    favs = (await Core.kvGet('favs')) || [];
    fundNoteDay = (await Core.kvGet('fundNoteDay')) || '';
    deviceId = (await Core.kvGet('deviceId')) || '';
    if (!deviceId) { deviceId = newId(); await Core.kvSet('deviceId', deviceId); }
    lang = (await Core.kvGet('lang')) || (/^ur/i.test(navigator.language || '') ? 'ur' : 'en');
    I18N.setLang(lang);
    await detectBio();
    if (!bioOk) bioRec = null;

    // A personal link carries the web app address and the person's name (never a secret).
    var p = new URLSearchParams(location.search);
    if (p.get('api') && p.get('person')) {
      var api = p.get('api'), person = p.get('person');
      if (!conn || conn.api !== api || norm(conn.person) !== norm(person)) {
        conn = { api: api, person: person, token: '', deviceId: deviceId, device: 'Android' };
        await Core.kvSet('conn', conn); await Core.kvDel('pin'); await Core.kvDel('bio'); await Core.kvDel('cfg'); pinRec = null; bioRec = null;
      }
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
    }
    applyHash();

    await refresh();
    locked = !!pinRec;               // the PIN (or fingerprint) is asked for every time the app starts
    route();
    if (screen === 'main') onTab(tab);
    if (conn && conn.token) { await loadConfig(); await runSync(); }   // sending entries does not need the PIN
    if (navigator.storage && navigator.storage.persist) { try { navigator.storage.persist(); } catch (e) {} }
  }

  boot();
  if ('serviceWorker' in navigator) {
    var hadWorker = !!navigator.serviceWorker.controller;   // true when this page was already run by a worker, so a change later means a newer version arrived
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (hadWorker) showUpdate(); hadWorker = true; });
    var swReg = null, lastCheck = 0;
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').then(function (r) { swReg = r; }).catch(function () {}); });
    // An installed app is often resumed, not reopened, so the browser would not look for a new version for hours. Look when it comes back to the front (at most every 10 minutes).
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible' || !swReg || !navigator.onLine || Date.now() - lastCheck < 600000) return;
      lastCheck = Date.now(); swReg.update().catch(function () {});
    });
  }
})();
