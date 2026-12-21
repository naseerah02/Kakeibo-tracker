/* Voice entry: turns what was said into expense fields. Pure functions with no screen: the app does the listening.
 * Understands digits (also Urdu digits), English number words, a few Roman Urdu and Urdu number words, "5k", "2 lakh", dates ("yesterday", "3 days ago", "last Friday", "on the 12th", "12 December"),
 * and matches category and payment mode names. It only ever suggests: the person checks the fields and saves.            */
(function (root) {
  'use strict';

  var EN_UNITS = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14,
                   fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  // Roman Urdu: only counted when the group has a scale word (sau, hazar, lakh...) or is followed by "rupay", so "do" and "ek" stay ordinary words
  var RU_UNITS = { ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chay: 6, che: 6, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10, gyarah: 11, barah: 12, terah: 13,
                   chaudah: 14, pandrah: 15, solah: 16, satrah: 17, atharah: 18, unnees: 19, bees: 20, tees: 30, chalees: 40, chalis: 40, pachas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90 };
  var UR_LIST = ('صفر ایک دو تین چار پانچ چھ سات آٹھ نو دس گیارہ بارہ تیرہ چودہ پندرہ سولہ سترہ اٹھارہ انیس بیس اکیس بائیس تیئیس چوبیس پچیس چھبیس ستائیس اٹھائیس انتیس تیس ' +
                 'اکتیس بتیس تینتیس چونتیس پینتیس چھتیس سینتیس اڑتیس انتالیس چالیس اکتالیس بیالیس تینتالیس چوالیس پینتالیس چھیالیس سینتالیس اڑتالیس انچاس پچاس ' +
                 'اکیاون باون ترپن چون پچپن چھپن ستاون اٹھاون انسٹھ ساٹھ اکسٹھ باسٹھ تریسٹھ چونسٹھ پینسٹھ چھیاسٹھ سڑسٹھ اڑسٹھ انہتر ستر اکہتر بہتر تہتر چوہتر پچھتر چھہتر ستتر اٹھہتر اناسی اسی ' +
                 'اکیاسی بیاسی تراسی چوراسی پچاسی چھیاسی ستاسی اٹھاسی نواسی نوے اکانوے بانوے ترانوے چورانوے پچانوے چھیانوے ستانوے اٹھانوے ننانوے').split(' ');
  var UR_UNITS = {};
  UR_LIST.forEach(function (w, i) { UR_UNITS[w] = i; });
  UR_UNITS['اٹھ'] = 8; UR_UNITS['چھے'] = 6; UR_UNITS['نوّے'] = 90;
  var SCALES = { hundred: 100, thousand: 1000, lakh: 100000, lakhs: 100000, lac: 100000, lacs: 100000, million: 1000000, crore: 10000000, k: 1000,
                 sau: 100, hazar: 1000, hazaar: 1000, hazaaar: 1000, 'سو': 100, 'ہزار': 1000, 'لاکھ': 100000, 'کروڑ': 10000000 };
  var CURRENCY = { rupees: 1, rupee: 1, rs: 1, pkr: 1, rupay: 1, rupaye: 1, rupya: 1, 'روپے': 1, 'روپیہ': 1, 'روپیے': 1 };
  var NOT_MONEY = { pm: 1, am: 1, oclock: 1, minutes: 1, minute: 1, mins: 1, hours: 1, hour: 1, days: 1, day: 1, kg: 1, kgs: 1, km: 1, gram: 1, grams: 1, kilo: 1, kilos: 1, litre: 1, litres: 1,
                   liter: 1, liters: 1, ltr: 1, items: 1, item: 1, pieces: 1, piece: 1, dozen: 1, people: 1, persons: 1, percent: 1 };
  var FILLERS = ('spent spend paid pay bought buy purchased for on at from using by with via through in the a an my of to i was were it its cost costs total today and then also just only ' +
                 'pm am oclock rupees rupee rs pkr rupay rupaye rupya روپے روپیہ روپیے خرچ کیا کیے ادا میں سے کے کی کا کو لیے نے ہے ہیں').split(' ');
  var FILLER = {}; FILLERS.forEach(function (w) { FILLER[w] = 1; });
  // Words that mean a payment mode. The mode used is the alias target if it is in the person's list, else a mode named like the word.
  var PAY_ALIASES = {
    'cash': 'Physical Cash (PKR)', 'cod': 'Cash on Delivery (COD)', 'cash on delivery': 'Cash on Delivery (COD)', 'debit': 'Debit Cards', 'credit': 'Credit Cards',
    'ibft': 'IBFT', 'raast': 'Raast (P2P & P2M)', 'rtgs': 'RTGS (PRISM)', 'cheque': 'Cheques & Pay Orders', 'check': 'Cheques & Pay Orders',
    'easypaisa': 'Telecom Wallets', 'easy paisa': 'Telecom Wallets', 'jazzcash': 'Telecom Wallets', 'jazz cash': 'Telecom Wallets', 'upaisa': 'Telecom Wallets', 'zindigi': 'Telecom Wallets',
    'nayapay': 'Electronic Money Institutions (EMIs)', 'sadapay': 'Electronic Money Institutions (EMIs)', 'google pay': 'Tap-to-Pay / X-Pay', 'apple pay': 'Tap-to-Pay / X-Pay',
    '1bill': '1Bill / Kuickpay', 'kuickpay': '1Bill / Kuickpay', 'payfast': 'Payment Gateways', 'safepay': 'Payment Gateways', 'bnpl': 'Buy Now, Pay Later (BNPL)',
    'buy now pay later': 'Buy Now, Pay Later (BNPL)', 'western union': 'Cross-Border Transfers', 'payoneer': 'Freelancer / Export Gateways'
  };

  function ascii(text) {
    return String(text == null ? '' : text).toLowerCase()
      .replace(/[\u0660-\u0669]/g, function (c) { return String(c.charCodeAt(0) - 0x0660); })
      .replace(/[\u06f0-\u06f9]/g, function (c) { return String(c.charCodeAt(0) - 0x06f0); })
      .replace(/\u066b/g, '.').replace(/\u066c/g, ',')
      .replace(/(\d),(?=\d{3}(\D|$))/g, '$1');
  }
  function tokenize(text) {
    var out = [], re = /(\d+(?:\.\d+)?)|([\p{L}\p{M}]+)/gu, m;
    while ((m = re.exec(text))) out.push(m[1] !== undefined ? { type: 'num', value: parseFloat(m[1]), text: m[0], start: m.index, end: m.index + m[0].length }
                                                            : { type: 'word', text: m[0], start: m.index, end: m.index + m[0].length });
    return out;
  }
  function numeric(tok) {
    if (tok.type === 'num') return 'digit';
    var w = tok.text;
    if (EN_UNITS.hasOwnProperty(w) || UR_UNITS.hasOwnProperty(w)) return 'unit';
    if (RU_UNITS.hasOwnProperty(w)) return 'roman';
    if (SCALES.hasOwnProperty(w)) return 'scale';
    return '';
  }

  /** The amount in the text: { value, start, end } or null. A number next to "rupees" wins; numbers followed by kg, pm... are used only if nothing else is there. */
  function findAmount(norm, toks) {
    var groups = [], i = 0;
    while (i < toks.length) {
      var kind = numeric(toks[i]);
      if (!kind || (kind === 'scale' && toks[i].text === 'k' && !(i > 0 && toks[i - 1].type === 'num'))) { i++; continue; }
      var g = { from: i, total: 0, current: 0, scale: false, roman: false, onlyRoman: true, digit: false, start: toks[i].start }, j = i, prevDigit = false;
      while (j < toks.length) {
        var t = toks[j], k = numeric(t);
        if (!k && t.text === 'and' && j + 1 < toks.length && numeric(toks[j + 1]) && j > i) { j++; continue; }
        if (!k) break;
        if (k === 'digit') { if (prevDigit) break; g.current += t.value; g.digit = true; g.onlyRoman = false; prevDigit = true; }
        else if (k === 'unit') { g.current += EN_UNITS.hasOwnProperty(t.text) ? EN_UNITS[t.text] : UR_UNITS[t.text]; g.onlyRoman = false; prevDigit = false; }
        else if (k === 'roman') { g.current += RU_UNITS[t.text]; g.roman = true; prevDigit = false; }
        else { var sc = SCALES[t.text]; g.scale = true; if (sc === 100) g.current = (g.current || 1) * 100; else { g.total += (g.current || 1) * sc; g.current = 0; } g.onlyRoman = g.onlyRoman && g.roman; prevDigit = false; }
        g.end = t.end; g.last = j; j++;
      }
      g.value = g.total + g.current;
      var next = toks[g.last + 1], prev = toks[g.from - 1];
      g.cur = !!((next && next.type === 'word' && CURRENCY[next.text]) || (prev && prev.type === 'word' && CURRENCY[prev.text]));
      g.notMoney = !!(next && next.type === 'word' && NOT_MONEY[next.text]);
      if (g.cur) { var ct = (next && CURRENCY[next.text]) ? next : prev; g.curTok = ct; }
      // Roman Urdu words alone are too common ("do", "ek") unless there is a scale word or a currency word
      if (g.value > 0 && !(g.roman && !g.digit && !g.scale && !g.cur && g.onlyRoman)) groups.push(g);
      i = g.last + 1;
    }
    if (!groups.length) return null;
    var pick = groups.filter(function (g) { return g.cur; })[0];
    if (!pick) { var money = groups.filter(function (g) { return !g.notMoney; }); pick = (money.length ? money : groups).reduce(function (a, b) { return b.value > a.value ? b : a; }); }
    var res = { value: Math.round(pick.value * 100) / 100, start: pick.start, end: pick.end, extra: [] };
    if (pick.curTok) res.extra.push(pick.curTok);
    return res;
  }

  function stem(w) {
    w = String(w).toLowerCase();
    if (w.length > 4 && /ies$/.test(w)) return w.slice(0, -3) + 'y';   // groceries -> grocery
    return w.length > 3 && w.charAt(w.length - 1) === 's' ? w.slice(0, -1) : w;
  }
  function words(text) { return (String(text).toLowerCase().match(/[\p{L}\p{N}]+/gu) || []); }

  /** Which of the categories was named: by the words of its name, then by words the person has used before (wordMap: stem -> category). */
  function findCategory(toks, cats, wordMap) {
    var textStems = toks.filter(function (t) { return t.type === 'word'; }).map(function (t) { return stem(t.text); });
    var best = null, bestScore = 0, used = {};
    cats.forEach(function (c) {
      var ws = words(c).filter(function (w) { return w.length >= 3 && w !== 'and' && w !== 'the' && w !== 'other'; }), score = 0, hit = [];
      ws.forEach(function (w) { if (textStems.indexOf(stem(w)) >= 0) { score += 2; hit.push(stem(w)); } });
      if (score > bestScore) { best = c; bestScore = score; used = {}; hit.forEach(function (h) { used[h] = 1; }); }
    });
    if (!best && wordMap) {
      var votes = {};
      textStems.forEach(function (s) { var c = wordMap[s]; if (c && cats.indexOf(c) >= 0) votes[c] = (votes[c] || 0) + 1; });
      Object.keys(votes).forEach(function (c) { if (votes[c] > bestScore) { best = c; bestScore = votes[c]; } });
    }
    return { category: best || '', used: used };
  }

  function includesPhrase(text, phrase) { return (' ' + text.replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ').indexOf(' ' + phrase + ' ') >= 0; }
  /** The payment mode named in the text, as written in the person's list ('' if none or if it could not be told). */
  function findPayment(norm, modes) {
    var lower = modes.map(function (m) { return m.toLowerCase(); }), keys = Object.keys(PAY_ALIASES), hit = '', hitWords = [];
    keys.sort(function (a, b) { return b.length - a.length; });
    for (var i = 0; i < keys.length && !hit; i++) {
      if (!includesPhrase(norm, keys[i])) continue;
      var target = lower.indexOf(PAY_ALIASES[keys[i]].toLowerCase());
      if (target < 0) { for (var m = 0; m < lower.length; m++) if (includesPhrase(lower[m].replace(/[()]/g, ''), keys[i])) { target = m; break; } }
      if (target >= 0) { hit = modes[target]; hitWords = keys[i].split(' '); }
    }
    if (!hit) {   // a mode whose own name is spoken
      for (var k = 0; k < modes.length && !hit; k++) {
        var nm = lower[k].replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
        if (nm.length >= 4 && includesPhrase(norm, nm)) { hit = modes[k]; hitWords = nm.split(' '); }
      }
    }
    return { payment: hit, used: hitWords };
  }

  function shift(dateStr, n) {
    var d = new Date(Date.UTC(+dateStr.slice(0, 4), +dateStr.slice(5, 7) - 1, +dateStr.slice(8, 10) + n));
    return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
  }


  // ---------- spoken dates ----------
  var WEEKDAYS = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
  var MONTH_WORDS = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
                      jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
  var ORDINAL = { st: 1, nd: 1, rd: 1, th: 1 };
  var DAY_WORD = { tareekh: 1, tarikh: 1, 'تاریخ': 1 };
  function iso(y, m, d) { return y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2); }
  function realDate(y, m, d) { var dt = new Date(Date.UTC(y, m - 1, d)); return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d; }
  /**
   * The date the person spoke, relative to ctx.today: { date ('' if none or no today), idx (token positions that were the date, so they are not left in the remarks) }.
   * Understood: yesterday, day before yesterday, "3 days ago", "a week ago", "last Friday", "on Friday", "on the 12th", "12th of December", "December 12", "12 tareekh".
   * It never gives a date after today. Urdu "kal" and "parson" are not read: they mean yesterday or tomorrow depending on the sentence.
   */
  function findDate(toks, today) {
    var W = function (i) { return toks[i] && toks[i].type === 'word' ? toks[i].text : ''; };
    var N = function (i) { return toks[i] && toks[i].type === 'num' ? toks[i].value : null; };
    var ty = today ? +today.slice(0, 4) : 0, tm = today ? +today.slice(5, 7) : 0, td = today ? +today.slice(8, 10) : 0;
    var span = function (a, b) { var o = {}; for (var k = a; k <= b; k++) o[k] = 1; return o; };
    var back = function (n, a, b) { return { date: today && n >= 0 ? shift(today, -n) : '', idx: span(a, b) }; };
    var count = function (i) {
      var w = W(i), v = N(i);
      if (v !== null) return v % 1 === 0 && v >= 1 && v <= 365 ? v : null;
      if (EN_UNITS.hasOwnProperty(w) && EN_UNITS[w] >= 1) return EN_UNITS[w];
      if (w === 'a' || w === 'an') return 1;
      if (RU_UNITS.hasOwnProperty(w)) return RU_UNITS[w];
      if (UR_UNITS.hasOwnProperty(w) && UR_UNITS[w] >= 1) return UR_UNITS[w];
      return null;
    };
    var i, n;
    for (i = 0; i < toks.length; i++) {   // yesterday, and "N days / weeks ago"
      if (W(i) === 'day' && W(i + 1) === 'before' && W(i + 2) === 'yesterday') return back(2, i, i + 2);
      if (W(i) === 'yesterday') return back(1, i, i);
      n = count(i);
      if (n !== null && i + 2 < toks.length) {
        var u = W(i + 1), a2 = W(i + 2);
        if ((u === 'day' || u === 'days') && a2 === 'ago') return back(n, i, i + 2);
        if ((u === 'week' || u === 'weeks') && a2 === 'ago' && n <= 52) return back(n * 7, i, i + 2);
        if ((u === 'din' || u === 'دن') && (a2 === 'pehle' || a2 === 'pahle' || a2 === 'pehlay' || a2 === 'پہلے')) return back(n, i, i + 2);
        if ((u === 'hafte' || u === 'haftay' || u === 'hafta' || u === 'ہفتے' || u === 'ہفتہ') && (a2 === 'pehle' || a2 === 'pahle' || a2 === 'پہلے') && n <= 52) return back(n * 7, i, i + 2);
      }
    }
    for (i = 0; i < toks.length; i++) {   // a month name next to a day number: "12 December", "12th of December", "December 12"
      if (!MONTH_WORDS.hasOwnProperty(W(i))) continue;
      var m = MONTH_WORDS[W(i)], day = null, a = i, b = i, j;
      if (N(i + 1) !== null) { day = N(i + 1); b = i + 1; if (ORDINAL[W(i + 2)]) b = i + 2; }
      else { j = i - 1; if (W(j) === 'of') j--; if (ORDINAL[W(j)]) j--; if (N(j) !== null) { day = N(j); a = j; } }
      if (day === null || day % 1 !== 0 || day < 1 || day > 31) continue;
      if (!today) return { date: '', idx: span(a, b) };
      var y = ty; if (m > tm || (m === tm && day > td)) y--;
      return { date: realDate(y, m, day) ? iso(y, m, day) : '', idx: span(a, b) };
    }
    for (i = 0; i < toks.length; i++) {   // "the 12th", "12 tareekh": a day of this month, or of last month if that day has not come yet
      var d = N(i);
      if (d === null || d % 1 !== 0 || d < 1 || d > 31 || !(ORDINAL[W(i + 1)] || DAY_WORD[W(i + 1)])) continue;
      if (!today) return { date: '', idx: span(i, i + 1) };
      var yy = ty, mm = tm; if (d > td) { mm--; if (!mm) { mm = 12; yy--; } }
      return { date: realDate(yy, mm, d) ? iso(yy, mm, d) : '', idx: span(i, i + 1) };
    }
    for (i = 0; i < toks.length; i++) {   // a weekday: "last Friday" is before today; plain "Friday" is the latest one up to today
      var last = W(i) === 'last' && WEEKDAYS.hasOwnProperty(W(i + 1)), k2 = last ? i + 1 : i;
      if (!WEEKDAYS.hasOwnProperty(W(k2))) continue;
      var from = last ? i : (W(i - 1) === 'on' ? i - 1 : i);
      if (!today) return { date: '', idx: span(from, k2) };
      var dow = new Date(Date.UTC(ty, tm - 1, td)).getUTCDay(), diff = (dow - WEEKDAYS[W(k2)] + 7) % 7;
      if (last && diff === 0) diff = 7;
      return back(diff, from, k2);
    }
    return { date: '', idx: {} };
  }

  /**
   * parse(text, ctx): ctx = { categories: [..], payments: [..], words: { stem: category }, today: 'yyyy-mm-dd' }.
   * Returns { text, amount (number or null), category, payment, date ('' unless a date was spoken), remarks }.
   */
  function parse(text, ctx) {
    ctx = ctx || {};
    var norm = ascii(text), toks = tokenize(norm), res = { text: String(text || '').trim(), amount: null, category: '', payment: '', date: '', remarks: '' };
    var dt = findDate(toks, ctx.today), toksNoDate = toks.filter(function (t, i) { return !dt.idx[i]; });
    var amt = findAmount(norm, toksNoDate), skip = {};
    if (amt) {
      res.amount = amt.value;
      toks.forEach(function (t, i) { if (t.start >= amt.start && t.end <= amt.end) skip[i] = 1; });
      (amt.extra || []).forEach(function (e) { toks.forEach(function (t, i) { if (t.start === e.start) skip[i] = 1; }); });
    }
    var cat = findCategory(toks.filter(function (t, i) { return !skip[i] && !dt.idx[i]; }), ctx.categories || [], ctx.words);
    res.category = cat.category;
    var pay = findPayment(norm, ctx.payments || []);
    res.payment = pay.payment;
    res.date = dt.date;
    var drop = {}; pay.used.forEach(function (w) { drop[w] = 1; }); drop.today = 1;
    var keep = [];
    toks.forEach(function (t, i) {
      if (skip[i] || dt.idx[i] || t.type !== 'word') return;
      var w = t.text;
      if (FILLER[w] || drop[w] || cat.used[stem(w)]) return;
      keep.push(w);
    });
    var rem = keep.join(' ').trim();
    res.remarks = rem ? rem.charAt(0).toUpperCase() + rem.slice(1) : '';
    return res;
  }

  /** From entries ({ category, remarks }) learn which words you use for which category: { stem: category }. A word counts once it has been used twice for the same category (so one-off words are not learned), and a word used for two categories goes to the one you used it for more often, or is left out on a tie. */
  function buildWordMap(entries) {
    var count = {};
    (entries || []).forEach(function (e) {
      if (!e || !e.category || !e.remarks) return;
      var own = {}; words(e.category).forEach(function (w) { own[stem(w)] = 1; });
      words(e.remarks).forEach(function (w) {
        var s = stem(w);
        if (w.length < 4 || FILLER[w] || own[s] || /^\d+$/.test(w)) return;
        count[s] = count[s] || {}; count[s][e.category] = (count[s][e.category] || 0) + 1;
      });
    });
    var map = {};
    Object.keys(count).forEach(function (s) {
      var cats = Object.keys(count[s]).sort(function (a, b) { return count[s][b] - count[s][a]; });
      if (count[s][cats[0]] >= 2 && (cats.length === 1 || count[s][cats[0]] > count[s][cats[1]])) map[s] = cats[0];
    });
    return map;
  }


  // ---------- SMS paste: a bank, Easypaisa or JazzCash message becomes a filled-in entry ----------
  var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
  var AMT_RE = /(?:rs\.?|pkr\.?|₨|rupees?)\s*:?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)|([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*rupees?\b/gi;
  var DEBIT_RE = /\b(debited|debit|spent|paid|payment|purchase|purchased|withdrawn|withdrawal|sent|transferred|transfer|charged|deducted|bill|pos)\b/i;
  var CREDIT_RE = /\b(credited|received|deposited|refund|refunded|cashback|cash back|reversed|reversal)\b/i;
  function validDate(y, m, d, today) {
    if (y < 100) y += 2000;
    if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000) return '';
    var dt = new Date(Date.UTC(y, m - 1, d)); if (dt.getUTCMonth() !== m - 1) return '';
    var iso = y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2);
    return today && iso > today ? '' : iso;
  }
  function smsDate(text, today) {
    var m;
    if ((m = /\b(20\d\d)[-\/.](\d{1,2})[-\/.](\d{1,2})\b/.exec(text))) return validDate(+m[1], +m[2], +m[3], today);
    if ((m = /\b(\d{1,2})[-\/. ]([A-Za-z]{3,9})[-\/. ,]*(\d{2,4})\b/.exec(text)) && MONTHS[m[2].slice(0, 4).toLowerCase() === 'sept' ? 'sept' : m[2].slice(0, 3).toLowerCase()]) {
      return validDate(+m[3], MONTHS[m[2].slice(0, 4).toLowerCase() === 'sept' ? 'sept' : m[2].slice(0, 3).toLowerCase()], +m[1], today);
    }
    if ((m = /\b(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})\b/.exec(text))) return validDate(+m[3], +m[2], +m[1], today);   // day first, as in Pakistan
    return '';
  }
  function titleCase(w) { return w.replace(/[A-Za-z\u00C0-\u024F]+/g, function (x) { return x.charAt(0).toUpperCase() + x.slice(1).toLowerCase(); }); }
  function smsMerchant(text) {
    var flat = text.replace(/\s+/g, ' '), re = /\b(?:at|to|from|towards|merchant|payee|beneficiary)\b[:\s]+([A-Za-z0-9][A-Za-z0-9&'\/\-.*# ]{1,40}?)(?=\s+(?:on|via|using|through|ref|tid|trx|txn|transaction|a\/c|ac|acct|account|bal|balance|avail|available|dated|date|for|from|with|at)\b|[,;(]|\.\s|\.$|$)/gi, m;
    while ((m = re.exec(flat))) {   // the first one that is a name: "from A/C 1234" and "to your account" are skipped
      var name = m[1].replace(/\b(?:rs|pkr)\b.*$/i, '').replace(/\s*\b[0-9*xX#]{6,}\b/g, '').replace(/[.\s]+$/, '').trim();
      if (!name || /^(?:your|you|a\/c|ac|account|my|the|card|rs|pkr|ending)\b/i.test(name) || /^[\d*xX#]+$/.test(name)) continue;
      return name === name.toUpperCase() ? titleCase(name) : name;
    }
    return '';
  }
  /**
   * parseSms(text, ctx): ctx as for parse(). Returns { text, otp, amount, direction ('debit' | 'credit' | 'unknown'), date, merchant, ref, payment, category, remarks }.
   * It never guesses an amount: a balance, a fee or a limit is skipped, and a message with no clear amount gives amount null.
   */
  function parseSms(text, ctx) {
    ctx = ctx || {};
    var raw = String(text || '').replace(/\u00a0/g, ' ').trim(), res = { text: raw, otp: false, amount: null, direction: 'unknown', date: '', merchant: '', ref: '', payment: '', category: '', remarks: '' };
    if (/\b(?:otp|one[- ]time|verification code|passcode|do not share|never share|pin code)\b/i.test(raw) && !/\b(?:debited|spent|paid)\b/i.test(raw)) { res.otp = true; return res; }
    var m; AMT_RE.lastIndex = 0;
    while ((m = AMT_RE.exec(raw))) {
      var before = raw.slice(Math.max(0, m.index - 28), m.index).toLowerCase();
      if (/(?:bal|balance|avail|available|limit|outstanding|total due|min(?:imum)? due|charges?|fees?|fee|tax|wht|fed|commission)\W*(?:is|of|:|=|-|rs|pkr|\.|\s)*$/.test(before)) continue;   // a balance, a limit or a fee is not the amount
      var num = parseFloat((m[1] || m[2]).replace(/,/g, ''));
      if (num > 0 && isFinite(num)) { res.amount = num; break; }
    }
    var debit = DEBIT_RE.test(raw), credit = CREDIT_RE.test(raw);
    res.direction = credit && !debit ? 'credit' : debit && !credit ? 'debit' : credit && debit ? (/\b(?:credited|received|deposited|refund)/i.test(raw.split(/\b(?:debited|spent|paid|sent)\b/i)[0]) ? 'credit' : 'debit') : 'unknown';
    res.date = smsDate(raw, ctx.today || '');
    var rm = /\b(?:tid|trx\.?\s*id|txn\.?\s*id|transaction\s*id|trans\.?\s*id|ref(?:erence)?(?:\s*(?:no|id|#))?)\b[\s.:#-]*([A-Za-z0-9]{5,20})/i.exec(raw);
    if (rm) res.ref = rm[1];
    res.merchant = smsMerchant(raw);
    var pay = findPayment(ascii(raw), ctx.payments || []); res.payment = pay.payment;
    if (!res.payment && /\bcredit card\b/i.test(raw)) res.payment = (ctx.payments || []).filter(function (p) { return /credit/i.test(p); })[0] || '';
    if (!res.payment && /\b(?:debit card|pos|atm)\b/i.test(raw)) res.payment = (ctx.payments || []).filter(function (p) { return /debit/i.test(p); })[0] || '';
    var mt = res.merchant ? tokenize(ascii(res.merchant)) : [];
    var cat = findCategory(mt, ctx.categories || [], ctx.words); res.category = cat.category;
    res.remarks = (res.merchant || '') + (res.ref ? (res.merchant ? ' \u00b7 ' : '') + 'Ref ' + res.ref : '');
    return res;
  }

  root.Voice = { parse: parse, parseSms: parseSms, buildWordMap: buildWordMap, PAY_ALIASES: PAY_ALIASES, ascii: ascii };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Voice;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
