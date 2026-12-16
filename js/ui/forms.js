/* Dosta — form building blocks shared by setup and Bills & spending. */
'use strict';
(function (BR) {
  var h = BR.dom.h, t = BR.t, C = BR.components, D = BR.dates, S = BR.schedule, Money = BR.money;

  var BILL_FREQS = ['weekly', 'fortnightly', 'fourWeekly', 'monthly', 'twoMonthly', 'quarterly', 'sixMonthly', 'yearly', 'once'];
  var PAY_FREQS = ['weekly', 'fortnightly', 'fourWeekly', 'monthly'];
  var EVERYDAY_FREQS = PAY_FREQS;
  var CATEGORIES = ['housing', 'utilities', 'insurance', 'transport', 'debt', 'savings', 'family', 'lifestyle', 'other'];

  // ---------- Small builders ----------

  function select(id, options, value) {
    var el = h('select', { id: id, class: 'select' }, options.map(function (o) {
      return h('option', { value: o.value, text: o.label });
    }));
    if (value != null) el.value = value;
    return el;
  }

  function freqOptions(list) {
    return list.map(function (f) { return { value: f, label: t('freq.' + f) }; });
  }

  function dateInput(id, value) {
    return h('input', { type: 'date', id: id, class: 'input input-date', value: value || '' });
  }

  function textInput(id, value, attrs) {
    return h('input', Object.assign({ type: 'text', id: id, class: 'input', value: value || '', autocomplete: 'off' }, attrs || {}));
  }

  function makeField(id, label, input, hint) {
    var error = C.errorEl(id + '-error');
    return { input: input, error: error, el: C.field({ id: id, label: label, hint: hint, input: input, errorEl: error }) };
  }

  function setError(f, message) {
    f.error.textContent = message;
    f.error.hidden = false;
    f.input.setAttribute('aria-invalid', 'true');
  }

  function clearErrors(fields) {
    fields.forEach(function (f) { C.clearError(f.input, f.error); });
  }

  function hasErrors(fields) {
    return fields.some(function (f) { return f.input.getAttribute('aria-invalid') === 'true'; });
  }

  function focusFirstError(fields) {
    for (var i = 0; i < fields.length; i++) {
      if (fields[i].input.getAttribute('aria-invalid') === 'true') {
        fields[i].input.focus();
        return;
      }
    }
  }

  // ---------- Date and amount helpers ----------

  // First occurrence on or after today (or null if it has ended).
  function upcoming(spec, todayIso) {
    return S.dates(spec, todayIso, D.addMonthsClamped(todayIso, 25, 1))[0] || null;
  }

  // A date in the past moves to the next occurrence; a one-off date in the past gives null.
  function rollForward(frequency, dateIso, anchorDay, todayIso) {
    if (dateIso >= todayIso) return dateIso;
    if (!S.freqInfo(frequency).perYear) return null;
    return upcoming({ frequency: frequency, start: dateIso, anchorDay: anchorDay || D.dayOfMonth(dateIso) }, todayIso);
  }

  function anchorFor(frequency, dateIso) {
    return S.freqInfo(frequency).months ? D.dayOfMonth(dateIso) : null;
  }

  // Editing keeps a monthly item's own day. Rent due on the 31st shows as 28 Feb in February;
  // saving that unchanged date mustn't move every later payment to the 28th (DESIGN.md 3.2).
  function keptAnchor(frequency, enteredIso, shownIso, oldAnchor) {
    if (oldAnchor && enteredIso === shownIso && S.freqInfo(frequency).months) return oldAnchor;
    return anchorFor(frequency, enteredIso);
  }

  // Everyday spending per pay period (exact for weekly, fortnightly and 4-weekly pay).
  function perPeriodCents(item, payFrequency) {
    var f = S.freqInfo(payFrequency);
    return S.everydayCents(item, f.days || 365 / f.perYear);
  }

  function defaultEverydayFreq(payFrequency) {
    return EVERYDAY_FREQS.indexOf(payFrequency) !== -1 ? payFrequency : 'fortnightly';
  }

  // ---------- Income ----------
  // opts: { today, allowOnce, showPrimary, forcePrimary }

  var GAP_WEEKS = [0, 2, 4, 8, 12];

  function incomeFields(income, opts) {
    opts = opts || {};
    var inc = income || {};
    var today = opts.today;
    var shownDate = '';
    if (inc.nextDate) {
      // Show the next date on the pay's rhythm, even if the pay has ended.
      var open = Object.assign({}, S.incomeSpec(inc), { endsOn: null });
      shownDate = upcoming(open, today) || inc.nextDate;
    }

    var name = makeField('income-name', t('income.name'),
      textInput('income-name', inc.name || t('income.defaultName'), { maxlength: '80' }));
    var amount = makeField('income-amount', t('income.amount'),
      C.moneyInput('income-amount', inc.amountCents != null ? inc.amountCents : null), t('income.amountHint'));
    var freq = makeField('income-frequency', t('income.frequency'),
      select('income-frequency', freqOptions(opts.allowOnce ? PAY_FREQS.concat(['once']) : PAY_FREQS), inc.frequency || 'fortnightly'));
    var next = makeField('income-next', t('income.nextDate'), dateInput('income-next', shownDate));
    var varies = h('input', { type: 'checkbox', id: 'income-varies', checked: !!inc.varies });
    var planning = makeField('income-planning', t('income.planning'),
      C.moneyInput('income-planning', inc.planningAmountCents != null ? inc.planningAmountCents : null), t('income.planningHint'));
    planning.el.hidden = !inc.varies;
    varies.addEventListener('change', function () { planning.el.hidden = !varies.checked; });
    var primary = opts.showPrimary ? h('input', { type: 'checkbox', id: 'income-primary', checked: !!inc.isPrimary }) : null;

    var ends = C.radioGroup('income-ends', t('income.ends'), [
      { value: 'never', label: t('income.ends.never') },
      { value: 'date', label: t('income.ends.date') },
      { value: 'count', label: t('income.ends.count') }
    ], inc.endsOn ? 'date' : 'never');
    var endsOn = makeField('income-ends-on', t('income.endsOn'), dateInput('income-ends-on', inc.endsOn || ''), t('income.endsOnHint'));
    var paysLeft = makeField('income-pays-left', t('income.paysLeft'),
      textInput('income-pays-left', '', { inputmode: 'numeric', class: 'input input-short' }));
    var endNote = h('p', { class: 'field-note', 'aria-live': 'polite' });
    var gap = makeField('income-gap', t('income.gap'), select('income-gap', GAP_WEEKS.map(function (w) {
      return { value: String(w), label: w ? t('income.gapWeeks', { n: w }) : t('income.gapNone') };
    }), String(GAP_WEEKS.indexOf(inc.gapWeeks) !== -1 ? inc.gapWeeks : 0)), t('income.gapHint'));

    function isMain() { return primary ? primary.checked : (opts.forcePrimary ? true : !!inc.isPrimary); }

    function startFromInputs() {
      var entered = next.input.value;
      if (!D.isValid(entered)) return null;
      var start = rollForward(freq.input.value, entered, null, today);
      return start ? { start: start, anchor: anchorFor(freq.input.value, entered) } : null;
    }

    function lastPayFromInputs() {
      var mode = freq.input.value === 'once' ? 'never' : ends.value();
      var s = startFromInputs();
      if (mode === 'never' || !s) return null;
      if (mode === 'date') {
        var e = endsOn.input.value;
        if (!D.isValid(e) || e < s.start) return null;
        return S.lastDate({ frequency: freq.input.value, start: s.start, anchorDay: s.anchor, endsOn: e });
      }
      var n = paysLeft.input.value.trim();
      if (!/^\d+$/.test(n) || Number.parseInt(n, 10) < 1) return null;
      return S.nth(freq.input.value, s.start, s.anchor, Number.parseInt(n, 10) - 1);
    }

    function syncEnds() {
      var once = freq.input.value === 'once';
      var mode = ends.value();
      ends.el.hidden = once;
      endsOn.el.hidden = once || mode !== 'date';
      paysLeft.el.hidden = once || mode !== 'count';
      gap.el.hidden = once || mode === 'never' || !isMain();
      var lastPay = lastPayFromInputs();
      endNote.hidden = !lastPay;
      endNote.textContent = lastPay ? t('income.lastPay', { date: C.date(lastPay, 'long') }) : '';
    }

    ends.el.addEventListener('change', syncEnds);
    freq.input.addEventListener('change', syncEnds);
    if (primary) primary.addEventListener('change', syncEnds);
    [next.input, endsOn.input, paysLeft.input].forEach(function (input) {
      input.addEventListener('input', syncEnds);
      input.addEventListener('change', syncEnds);
    });

    var fields = [name, amount, freq, next, planning, endsOn, paysLeft];
    var el = h('div', { class: 'form-fields' },
      name.el, amount.el, freq.el, next.el,
      C.checkboxRow(varies, t('income.varies')),
      planning.el,
      primary ? C.checkboxRow(primary, t('income.primary')) : null,
      ends.el, endsOn.el, paysLeft.el, endNote, gap.el);
    syncEnds();

    function read() {
      clearErrors(fields);
      var value = Object.assign({}, inc);
      value.id = inc.id || BR.store.newId('inc');
      value.name = name.input.value.trim();
      if (!value.name) setError(name, t('error.nameRequired'));

      var a = Money.parse(amount.input.value);
      if (!a.ok) setError(amount, a.message);
      else value.amountCents = a.cents;

      value.frequency = freq.input.value;
      value.isPrimary = isMain();
      if (value.isPrimary && value.frequency === 'once') setError(freq, t('error.mainRepeats'));

      var entered = next.input.value;
      if (!D.isValid(entered)) {
        setError(next, t('error.date'));
      } else {
        var anchor = keptAnchor(value.frequency, entered, shownDate, inc.anchorDay);
        var rolled = rollForward(value.frequency, entered, anchor, today);
        if (!rolled) setError(next, t('error.datePassed'));
        else {
          value.nextDate = rolled;
          value.anchorDay = anchor;
        }
      }

      value.varies = varies.checked;
      value.planningAmountCents = null;
      if (value.varies) {
        var pl = Money.parse(planning.input.value);
        if (!pl.ok) setError(planning, pl.message);
        else if (a.ok && pl.cents > a.cents) setError(planning, t('error.planningHigher'));
        else value.planningAmountCents = pl.cents;
      }

      // Does it end? A number of pays is stored as the date of the last one.
      var mode = value.frequency === 'once' ? 'never' : ends.value();
      value.endsOn = null;
      value.gapWeeks = 0;
      if (mode === 'date') {
        var e = endsOn.input.value;
        if (!D.isValid(e)) setError(endsOn, t('error.date'));
        else if (value.nextDate && e < value.nextDate) setError(endsOn, t('error.endsBefore'));
        else value.endsOn = e;
      } else if (mode === 'count') {
        var n = paysLeft.input.value.trim();
        if (!/^\d+$/.test(n) || Number.parseInt(n, 10) < 1) setError(paysLeft, t('error.paymentsLeft'));
        else if (value.nextDate) value.endsOn = S.nth(value.frequency, value.nextDate, value.anchorDay, Number.parseInt(n, 10) - 1);
      }
      if (value.endsOn && value.isPrimary) value.gapWeeks = Number.parseInt(gap.input.value, 10) || 0;

      if (hasErrors(fields)) { focusFirstError(fields); return { ok: false }; }
      return { ok: true, value: value };
    }

    return { el: el, read: read };
  }

  // ---------- Bills ----------
  // opts: { today, payFrequency, country }

  function billFields(bill, opts) {
    opts = opts || {};
    var b = bill || {};
    var today = opts.today;
    var payFreq = opts.payFrequency || 'fortnightly';
    var templates = BR.templates.forCountry(opts.country).bills;
    var shown = b.nextDue ? (upcoming(S.billSpec(b), today) || b.nextDue) : '';
    var remaining = null;
    if (b.paymentsLeft != null && b.nextDue) {
      var done = S.dates({ frequency: b.frequency, start: b.nextDue, anchorDay: b.anchorDay }, b.nextDue, shown).length;
      remaining = Math.max(1, b.paymentsLeft - done);
    }

    var listId = 'bill-name-options';
    var name = makeField('bill-name', t('bill.name'), textInput('bill-name', b.name, { maxlength: '80', list: listId }));
    name.el.appendChild(h('datalist', { id: listId }, templates.map(function (tpl) { return h('option', { value: tpl.name }); })));

    var amount = makeField('bill-amount', t('bill.amount'), C.moneyInput('bill-amount', b.amountCents != null ? b.amountCents : null));
    var preview = h('p', { class: 'field-note', 'aria-live': 'polite' });
    amount.el.appendChild(preview);
    var history = b.id ? BR.costs.priceNoteLong(b) : null;
    if (history) amount.el.appendChild(h('p', { class: 'field-note', text: history }));

    // Editing an amount: a price change is remembered, a correction isn't.
    var priceChange = b.id ? C.radioGroup('bill-price-change', t('bill.priceChange'), [
      { value: 'yes', label: t('bill.priceChange.yes') },
      { value: 'no', label: t('bill.priceChange.no') }
    ], 'yes') : null;

    // Seasonal amounts: one amount per month.
    var hadMonthly = Array.isArray(b.monthlyAmountsCents) && b.monthlyAmountsCents.length === 12;
    var seasonal = h('input', { type: 'checkbox', id: 'bill-seasonal' });
    seasonal.checked = hadMonthly;
    var seasonalRow = h('div', { class: 'seasonal-row' },
      C.checkboxRow(seasonal, t('bill.seasonal')),
      h('p', { class: 'field-hint', text: t('bill.seasonalHint') }));
    var months = BR.costs.monthNames().map(function (label, i) {
      return makeField('bill-month-' + i, label, C.moneyInput('bill-month-' + i, hadMonthly ? b.monthlyAmountsCents[i] : null));
    });
    var monthsBox = h('fieldset', { class: 'field month-grid' },
      h('legend', { class: 'field-label', text: t('bill.monthsLegend') }),
      h('p', { class: 'field-hint', text: t('bill.monthsHint') }),
      h('div', { class: 'month-grid-cells' }, months.map(function (m) { return m.el; })));

    var freq = makeField('bill-often', t('bill.often'), select('bill-often', freqOptions(BILL_FREQS), b.frequency || 'monthly'));

    var next = makeField('bill-next', t('bill.next'), dateInput('bill-next', shown));
    var nextNote = h('p', { class: 'field-note', 'aria-live': 'polite' });
    next.el.appendChild(nextNote);

    var endsMode = b.endsOn ? 'date' : (b.paymentsLeft != null ? 'count' : 'never');
    var ends = C.radioGroup('bill-ends', t('bill.ends'), [
      { value: 'never', label: t('bill.ends.never') },
      { value: 'date', label: t('bill.ends.date') },
      { value: 'count', label: t('bill.ends.count') }
    ], endsMode);
    var endsOn = makeField('bill-ends-on', t('bill.endsOn'), dateInput('bill-ends-on', b.endsOn || ''));
    var left = makeField('bill-payments-left', t('bill.paymentsLeft'),
      textInput('bill-payments-left', remaining != null ? String(remaining) : '', { inputmode: 'numeric', class: 'input input-short' }));

    var category = makeField('bill-category', t('bill.category'), select('bill-category',
      CATEGORIES.map(function (c) { return { value: c, label: t('category.' + c) }; }),
      CATEGORIES.indexOf(b.category) !== -1 ? b.category : 'other'));
    var payment = C.radioGroup('bill-payment', t('bill.payment'), [
      { value: 'automatic', label: t('bill.payment.automatic') },
      { value: 'manual', label: t('bill.payment.manual') }
    ], b.payment || 'automatic');
    var canChange = h('input', { type: 'checkbox', id: 'bill-can-change', checked: !!b.dateCanChange });
    var essential = h('input', { type: 'checkbox', id: 'bill-essential', checked: b.essential !== false });
    var notes = makeField('bill-notes', t('bill.notes'),
      h('textarea', { id: 'bill-notes', class: 'textarea', maxlength: '500', rows: '3', value: b.notes || '' }));

    function amountChanged() {
      if (!b.id || b.amountCents == null) return false;
      var a = Money.parse(amount.input.value);
      return a.ok && a.cents !== b.amountCents;
    }

    function sync() {
      var once = freq.input.value === 'once';
      var mode = ends.value();
      ends.el.hidden = once;
      endsOn.el.hidden = once || mode !== 'date';
      left.el.hidden = once || mode !== 'count';
      seasonalRow.hidden = once;
      monthsBox.hidden = once || !seasonal.checked;
      if (priceChange) priceChange.el.hidden = seasonal.checked || !amountChanged();
    }

    function monthlyFromInputs() {
      var out = [];
      for (var i = 0; i < 12; i++) {
        var r = Money.parse(months[i].input.value);
        if (!r.ok) return null;
        out.push(r.cents);
      }
      return out;
    }

    function updatePreview() {
      var a = Money.parse(amount.input.value);
      var f = freq.input.value;
      if (f === 'once') {
        preview.textContent = a.ok ? t('bill.previewOnce', { amount: C.money(a.cents) }) : '';
        return;
      }
      var monthly = seasonal.checked ? monthlyFromInputs() : null;
      if (!a.ok && !monthly) { preview.textContent = ''; return; }
      var annual = S.annualCents({ amountCents: a.ok ? a.cents : 0, frequency: f, monthlyAmountsCents: monthly });
      var text = t('bill.preview', {
        year: C.money(annual),
        perPay: C.money(annual / S.freqInfo(payFreq).perYear),
        period: C.periodWord(payFreq)
      });
      var hours = BR.costs.hoursText(annual);
      preview.textContent = hours ? text + ' \u00b7 ' + hours : text;
    }

    function updateNextNote() {
      var d = next.input.value;
      nextNote.textContent = '';
      if (!D.isValid(d) || d >= today) return;
      var rolled = rollForward(freq.input.value, d, null, today);
      nextNote.textContent = rolled ? t('bill.nextPast', { date: C.date(rolled) }) : t('error.datePassed');
    }

    amount.input.addEventListener('input', function () { updatePreview(); sync(); });
    freq.input.addEventListener('change', function () { updatePreview(); updateNextNote(); sync(); });
    next.input.addEventListener('input', updateNextNote);
    next.input.addEventListener('change', updateNextNote);
    ends.el.addEventListener('change', sync);
    seasonal.addEventListener('change', function () {
      if (seasonal.checked) {
        var base = amount.input.value;
        months.forEach(function (m) { if (!m.input.value.trim()) m.input.value = base; });
      }
      sync();
      updatePreview();
    });
    months.forEach(function (m) { m.input.addEventListener('input', updatePreview); });

    // Choosing a known bill name fills in sensible defaults (new bills only).
    if (!b.id) {
      name.input.addEventListener('change', function () {
        var typed = name.input.value.trim().toLowerCase();
        var match = templates.filter(function (tpl) { return tpl.name.toLowerCase() === typed; })[0];
        if (!match) return;
        freq.input.value = match.frequency;
        category.input.value = match.category;
        var radio = payment.el.querySelector('input[value="' + match.payment + '"]');
        if (radio) radio.checked = true;
        updatePreview();
        updateNextNote();
        sync();
      });
    }

    var fields = [name, amount, freq, next, endsOn, left, category, notes].concat(months);
    var el = h('div', { class: 'form-fields' },
      name.el, amount.el,
      priceChange ? priceChange.el : null,
      seasonalRow, monthsBox,
      freq.el, next.el, ends.el, endsOn.el, left.el, category.el, payment.el,
      C.checkboxRow(canChange, t('bill.dateCanChange')),
      C.checkboxRow(essential, t('bill.essential')),
      notes.el);
    updatePreview();
    updateNextNote();
    sync();

    function read() {
      clearErrors(fields);
      var value = Object.assign({ priceHistory: [], occurrenceStatus: {}, monthlyAmountsCents: null }, b);
      value.id = b.id || BR.store.newId('bill');
      value.name = name.input.value.trim();
      if (!value.name) setError(name, t('error.nameRequired'));

      var a = Money.parse(amount.input.value);
      if (!a.ok) setError(amount, a.message);
      else value.amountCents = a.cents;

      value.frequency = freq.input.value;
      var entered = next.input.value;
      if (!D.isValid(entered)) {
        setError(next, t('error.date'));
      } else {
        var anchor = keptAnchor(value.frequency, entered, shown, b.anchorDay);
        var rolled = rollForward(value.frequency, entered, anchor, today);
        if (!rolled) setError(next, t('error.datePassed'));
        else {
          value.nextDue = rolled;
          value.anchorDay = anchor;
        }
      }

      var mode = value.frequency === 'once' ? 'never' : ends.value();
      value.endsOn = null;
      value.paymentsLeft = null;
      if (mode === 'date') {
        var e = endsOn.input.value;
        if (!D.isValid(e)) setError(endsOn, t('error.date'));
        else if (value.nextDue && e < value.nextDue) setError(endsOn, t('error.endsBefore'));
        else value.endsOn = e;
      } else if (mode === 'count') {
        var n = left.input.value.trim();
        if (!/^\d+$/.test(n) || Number.parseInt(n, 10) < 1) setError(left, t('error.paymentsLeft'));
        else value.paymentsLeft = Number.parseInt(n, 10);
      }

      value.monthlyAmountsCents = null;
      var isSeasonal = seasonal.checked && value.frequency !== 'once';
      if (isSeasonal) {
        var list = [];
        months.forEach(function (m) {
          var r = Money.parse(m.input.value);
          if (!r.ok) setError(m, r.message);
          else list.push(r.cents);
        });
        if (list.length === 12) value.monthlyAmountsCents = list;
      }

      // A price change keeps the old amount, dated today. A correction doesn't.
      var history = Array.isArray(b.priceHistory) ? b.priceHistory.slice() : [];
      if (b.id && a.ok && b.amountCents != null && a.cents !== b.amountCents && !isSeasonal &&
          priceChange && priceChange.value() === 'yes') {
        history.push({ date: today, amountCents: b.amountCents });
      }
      value.priceHistory = history.slice(-24);

      value.category = category.input.value;
      value.payment = payment.value() || 'manual';
      value.dateCanChange = canChange.checked;
      value.essential = essential.checked;
      value.notes = notes.input.value.trim();

      if (hasErrors(fields)) { focusFirstError(fields); return { ok: false }; }
      return { ok: true, value: value };
    }

    return { el: el, read: read };
  }

  // ---------- Everyday spending ----------
  // opts: { payFrequency, country }

  function everydayFields(item, opts) {
    opts = opts || {};
    var e = item || {};
    var payFreq = opts.payFrequency || 'fortnightly';
    var templates = BR.templates.forCountry(opts.country).everyday;

    var listId = 'everyday-name-options';
    var name = makeField('everyday-name', t('everyday.name'), textInput('everyday-name', e.name, { maxlength: '80', list: listId }));
    name.el.appendChild(h('datalist', { id: listId }, templates.map(function (tpl) { return h('option', { value: tpl.name }); })));

    var amount = makeField('everyday-amount', t('everyday.amount'), C.moneyInput('everyday-amount', e.amountCents != null ? e.amountCents : null));
    var preview = h('p', { class: 'field-note', 'aria-live': 'polite' });
    amount.el.appendChild(preview);
    var freq = makeField('everyday-often', t('everyday.often'),
      select('everyday-often', freqOptions(EVERYDAY_FREQS), e.frequency || defaultEverydayFreq(payFreq)));

    function updatePreview() {
      var a = Money.parse(amount.input.value);
      if (!a.ok) { preview.textContent = ''; return; }
      preview.textContent = t('everyday.preview', {
        perPay: C.money(perPeriodCents({ amountCents: a.cents, frequency: freq.input.value }, payFreq)),
        period: C.periodWord(payFreq)
      });
    }
    amount.input.addEventListener('input', updatePreview);
    freq.input.addEventListener('change', updatePreview);
    updatePreview();

    var fields = [name, amount, freq];
    var el = h('div', { class: 'form-fields' }, name.el, amount.el, freq.el);

    function read() {
      clearErrors(fields);
      var value = Object.assign({}, e);
      value.id = e.id || BR.store.newId('ev');
      value.name = name.input.value.trim();
      if (!value.name) setError(name, t('error.nameRequired'));
      var a = Money.parse(amount.input.value);
      if (!a.ok) setError(amount, a.message);
      else value.amountCents = a.cents;
      value.frequency = freq.input.value;
      if (hasErrors(fields)) { focusFirstError(fields); return { ok: false }; }
      return { ok: true, value: value };
    }

    return { el: el, read: read };
  }

  BR.forms = {
    BILL_FREQS: BILL_FREQS,
    PAY_FREQS: PAY_FREQS,
    EVERYDAY_FREQS: EVERYDAY_FREQS,
    CATEGORIES: CATEGORIES,
    select: select,
    freqOptions: freqOptions,
    dateInput: dateInput,
    textInput: textInput,
    upcoming: upcoming,
    rollForward: rollForward,
    anchorFor: anchorFor,
    perPeriodCents: perPeriodCents,
    defaultEverydayFreq: defaultEverydayFreq,
    incomeFields: incomeFields,
    billFields: billFields,
    everydayFields: everydayFields
  };
})(window.BR);