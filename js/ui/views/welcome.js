/* Dosta — welcome and first-run setup (DESIGN.md 4.1). */
(function (BR) {
  'use strict';

  var h = BR.dom.h, icon = BR.dom.icon, t = BR.t, C = BR.components, F = BR.forms;
  var D = BR.dates, S = BR.schedule, Money = BR.money;

  var STEPS = ['pay', 'balance', 'bills', 'everyday', 'result'];
  var wizard = null; // kept in memory until the plan is saved

  function fresh(today) {
    return {
      today: today,
      income: null,
      balanceRaw: { amount: '', overdrawn: false, pay: 'in' },
      balance: null,
      bills: {},
      custom: [],
      billObjects: [],
      everyday: {},
      everydayObjects: [],
      counter: 0
    };
  }

  function country() { return BR.store.get().settings.country || 'NZ'; }
  function hasPlan() { var s = BR.store.get(); return !!(s.incomes && s.incomes.length); }
  function go(step) { BR.router.go(step ? 'welcome/' + step : 'welcome'); }

  // ---------- Layout pieces ----------

  function progress(step) {
    var index = STEPS.indexOf(step);
    return h('div', { class: 'setup-progress' },
      h('p', { class: 'step-count', text: t('setup.stepOf', { n: index + 1, total: STEPS.length }) }),
      h('ol', { class: 'steps-list', 'aria-label': t('setup.progress') }, STEPS.map(function (s, i) {
        return h('li', {
          class: i < index ? 'is-done' : i === index ? 'is-current' : null,
          'aria-current': i === index ? 'step' : null,
          text: t('setup.step.' + s)
        });
      })));
  }

  function shell(step, title, lead, content, buttons, onNext) {
    return h('form', {
      class: 'setup', novalidate: true,
      onsubmit: function (e) { e.preventDefault(); onNext(); }
    },
      progress(step),
      h('h1', { text: title }),
      lead ? h('p', { class: 'lead', text: lead }) : null,
      content,
      h('div', { class: 'setup-actions' }, buttons));
  }

  function backButton(target, beforeLeave) {
    return h('button', {
      type: 'button', id: 'btn-back', class: 'btn btn-secondary', text: t('setup.back'),
      onclick: function () {
        if (beforeLeave) { beforeLeave(); }
        go(target);
      }
    });
  }

  function nextButton(label) {
    return h('button', { type: 'submit', id: 'btn-next', class: 'btn btn-primary', text: label || t('setup.next') });
  }

  // ---------- Intro ----------

  function loadDemo(today) {
    var had = hasPlan();
    window.location.hash = '#/today';
    BR.store.replace(BR.demo.state(today), { label: 'demo' });
    if (had) {
      BR.dom.toast(t('settings.demoLoaded'), { label: t('common.undo'), onClick: function () { BR.store.undo(); } });
    }
  }

  function languageBox() {
    var langs = BR.i18n.available();
    if (langs.length < 2) return null;
    var current = BR.i18n.language();
    function use(code) { BR.i18n.choose(code); window.location.reload(); }
    var box = h('div', { class: 'language-box' });
    var suggestion = BR.i18n.chosen() ? null : BR.i18n.suggest();
    if (suggestion && suggestion.code !== current) {
      box.appendChild(C.notice(t('language.suggest', { name: suggestion.name }), null, [
        h('button', {
          type: 'button', id: 'btn-use-language', class: 'btn btn-primary',
          text: t('language.use', { name: suggestion.name }),
          onclick: function () { use(suggestion.code); }
        })
      ]));
    }
    var select = F.select('welcome-language', langs.map(function (l) { return { value: l.code, label: l.name }; }), current);
    box.appendChild(h('div', { class: 'language-row' },
      h('label', { for: 'welcome-language', class: 'field-label', text: t('language.choose') }),
      select,
      h('button', {
        type: 'button', id: 'btn-language', class: 'btn btn-secondary', text: t('language.apply'),
        onclick: function () { if (select.value !== current) use(select.value); }
      })));
    return box;
  }

  function renderIntro(root, ctx) {
    root.appendChild(h('div', { class: 'welcome' },
      h('h1', { text: t('welcome.title') }),
      h('p', { class: 'lead', text: t('welcome.lead') }),
      h('div', { class: 'promise' }, icon('lock'), h('p', { text: t('welcome.privacy') })),
      h('p', { text: t('welcome.time') }),
      h('div', { class: 'button-row' },
        h('button', {
          type: 'button', id: 'btn-start', class: 'btn btn-primary', text: t('welcome.start'),
          onclick: function () {
            if (!wizard) wizard = fresh(ctx.today);
            go('pay');
          }
        }),
        h('button', {
          type: 'button', id: 'btn-demo', class: 'btn btn-secondary', text: t('welcome.demo'),
          onclick: function () { loadDemo(ctx.today); }
        })),
      h('p', { class: 'muted', text: t('welcome.demoHint') }),
      languageBox()));
  }

  // ---------- Step 1: pay ----------

  function renderPay(root) {
    var form = F.incomeFields(
      wizard.income || { name: t('income.defaultName'), frequency: 'fortnightly', isPrimary: true },
      { today: wizard.today, forcePrimary: true });
    root.appendChild(shell('pay', t('setup.pay.title'), t('setup.pay.lead'), form.el,
      [backButton(null), nextButton()],
      function () {
        var r = form.read();
        if (!r.ok) return;
        r.value.isPrimary = true;
        wizard.income = r.value;
        go('balance');
      }));
  }

  // ---------- Step 2: balance ----------

  function paydayToday() {
    return S.dates(S.incomeSpec(wizard.income), wizard.today, D.addDays(wizard.today, 1)).length > 0;
  }

  function renderBalance(root) {
    var raw = wizard.balanceRaw;
    var amount = C.moneyInput('setup-balance', null);
    amount.value = raw.amount;
    var err = C.errorEl('setup-balance-error');
    var overdrawn = h('input', { type: 'checkbox', id: 'setup-overdrawn', checked: raw.overdrawn });
    var payGroup = paydayToday()
      ? C.radioGroup('setup-pay',
          t('balance.payQuestion', { amount: C.money(BR.engine.incomeAmount(wizard.income)) }),
          [{ value: 'in', label: t('balance.payIn') }, { value: 'notYet', label: t('balance.payNotYet') }],
          raw.pay)
      : null;

    function capture() {
      raw.amount = amount.value;
      raw.overdrawn = overdrawn.checked;
      if (payGroup) raw.pay = payGroup.value();
    }

    var content = h('div', { class: 'form-fields' },
      C.field({ id: 'setup-balance', label: t('balance.label'), hint: t('balance.hint'), input: amount, errorEl: err }),
      C.checkboxRow(overdrawn, t('balance.overdrawn')),
      payGroup ? payGroup.el : null);

    var skip = h('button', {
      type: 'button', id: 'btn-skip', class: 'btn btn-secondary', text: t('setup.skip'),
      onclick: function () { capture(); wizard.balance = null; go('bills'); }
    });

    root.appendChild(shell('balance', t('setup.balance.title'), t('setup.balance.lead'), content,
      [backButton('pay', capture), skip, nextButton()],
      function () {
        capture();
        if (!amount.value.trim()) { C.showError(amount, err, t('setup.balance.empty')); return; }
        var r = Money.parse(amount.value);
        if (!r.ok) { C.showError(amount, err, r.message); return; }
        wizard.balance = {
          amountCents: overdrawn.checked ? -r.cents : r.cents,
          asOf: wizard.today,
          pendingPayCents: payGroup && payGroup.value() === 'notYet' ? BR.engine.incomeAmount(wizard.income) : 0
        };
        go('bills');
      }));
  }

  // ---------- Step 3: bills ----------

  function makeBill(name, cents, frequency, entered, rolled, tpl) {
    return {
      id: BR.store.newId('bill'), name: name, amountCents: cents, frequency: frequency,
      nextDue: rolled, anchorDay: F.anchorFor(frequency, entered),
      endsOn: null, paymentsLeft: null,
      category: tpl ? tpl.category : 'other', payment: tpl ? tpl.payment : 'manual',
      dateCanChange: false, essential: true, monthlyAmountsCents: null,
      priceHistory: [], occurrenceStatus: {}, notes: ''
    };
  }

  // Amount, how often and next date for one bill, bound live to `data`.
  function detailFields(prefix, data, label) {
    var amount = C.moneyInput(prefix + '-amount', null);
    amount.value = data.amount;
    var often = F.select(prefix + '-often', F.freqOptions(F.BILL_FREQS), data.frequency);
    var next = F.dateInput(prefix + '-next', data.next);
    amount.addEventListener('input', function () { data.amount = amount.value; });
    often.addEventListener('change', function () { data.frequency = often.value; });
    next.addEventListener('input', function () { data.next = next.value; });
    next.addEventListener('change', function () { data.next = next.value; });

    var error = h('p', { class: 'field-error', id: prefix + '-error', hidden: true });
    [amount, often, next].forEach(function (input) { input.setAttribute('aria-describedby', error.id); });

    function fieldLabel(input, key) {
      return h('label', { for: input.id, class: 'field-label' },
        t(key),
        label ? h('span', { class: 'visually-hidden', text: 	', ' + label }) : null);
    }

    var el = h('div', { class: 'template-details' },
      h('div', { class: 'field' }, fieldLabel(amount, 'setup.bills.amount'), amount),
      h('div', { class: 'field' }, fieldLabel(often, 'setup.bills.often'), often),
      h('div', { class: 'field' }, fieldLabel(next, 'setup.bills.next'), next),
      error);
    return { el: el, amount: amount, often: often, next: next, error: error };
  }

  function clearRow(details) {
    details.error.textContent = '';
    details.error.hidden = true;
    [details.amount, details.often, details.next].forEach(function (i) { i.removeAttribute('aria-invalid'); });
  }

  function validateRow(details, name, tpl, nameInput) {
    var messages = [];
    var focus = null;
    function problem(input, message) {
      messages.push(message);
      input.setAttribute('aria-invalid', 'true');
      if (!focus) focus = input;
    }
    if (nameInput && !name) problem(nameInput, t('error.nameRequired'));
    var a = Money.parse(details.amount.value);
    if (!a.ok) problem(details.amount, a.message);
    var entered = details.next.value;
    var rolled = null;
    if (!D.isValid(entered)) {
      problem(details.next, t('error.date'));
    } else {
      rolled = F.rollForward(details.often.value, entered, null, wizard.today);
      if (!rolled) problem(details.next, t('error.datePassed'));
    }
    if (messages.length) {
      details.error.textContent = messages.join(' ');
      details.error.hidden = false;
      return { ok: false, focus: focus };
    }
    return { ok: true, bill: makeBill(name, a.cents, details.often.value, entered, rolled, tpl) };
  }

  function templateRow(tpl) {
    if (!wizard.bills[tpl.key]) {
      wizard.bills[tpl.key] = { checked: false, amount: '', frequency: tpl.frequency, next: '' };
    }
    var data = wizard.bills[tpl.key];
    var prefix = 'tpl-' + tpl.key;
    var check = h('input', { type: 'checkbox', id: prefix + '-check', checked: data.checked });
    var details = detailFields(prefix, data, tpl.name);
    details.el.hidden = !data.checked;
    check.addEventListener('change', function () {
      data.checked = check.checked;
      details.el.hidden = !check.checked;
    });
    var el = h('li', { class: 'template-row' },
      h('div', { class: 'check-row' }, check, h('label', { for: check.id, class: 'template-name', text: tpl.name })),
      details.el);
    return { el: el, data: data, details: details, tpl: tpl };
  }

  function customRow(data, onRemove) {
    var prefix = 'custom-' + data.uid;
    var name = F.textInput(prefix + '-name', data.name, { maxlength: '80' });
    var details = detailFields(prefix, data, null);
    name.setAttribute('aria-describedby', details.error.id);
    var remove = h('button', {
      type: 'button', class: 'btn-link', text: t('setup.bills.remove'),
      'aria-label': t('setup.bills.removeLabel', { name: data.name || t('setup.bills.untitled') }),
      onclick: function () { onRemove(data, row); }
    });
    name.addEventListener('input', function () {
      data.name = name.value;
      remove.setAttribute('aria-label', t('setup.bills.removeLabel', { name: data.name || t('setup.bills.untitled') }));
    });
    var row = h('li', { class: 'template-row custom-row' },
      h('div', { class: 'field' }, h('label', { for: name.id, class: 'field-label', text: t('setup.bills.name') }), name),
      details.el,
      remove);
    return { el: row, data: data, details: details, name: name };
  }

  function renderBills(root) {
    var rows = BR.templates.forCountry(country()).bills.map(templateRow);
    var customRows = [];
    var customList = h('ul', { class: 'template-list' });
    var addButton;

    function addCustom(data) {
      var r = customRow(data, function (d, rowEl) {
        wizard.custom = wizard.custom.filter(function (x) { return x !== d; });
        customRows = customRows.filter(function (x) { return x.data !== d; });
        if (rowEl.parentNode) rowEl.parentNode.removeChild(rowEl);
        addButton.focus();
      });
      customRows.push(r);
      customList.appendChild(r.el);
      return r;
    }
    wizard.custom.forEach(addCustom);

    addButton = h('button', {
      type: 'button', id: 'btn-add-custom', class: 'btn btn-secondary', text: t('setup.bills.addOther'),
      onclick: function () {
        wizard.counter += 1;
        var data = { uid: wizard.counter, name: '', amount: '', frequency: 'monthly', next: '' };
        wizard.custom.push(data);
        addCustom(data).name.focus();
      }
    });

    var summaryError = h('p', { class: 'field-error', id: 'bills-summary-error', role: 'alert', hidden: true });
    var content = h('div', {},
      C.notice(t('setup.bills.tip')),
      summaryError,
      h('ul', { class: 'template-list' }, rows.map(function (r) { return r.el; })),
      customList,
      h('p', {}, addButton));

    root.appendChild(shell('bills', t('setup.bills.title'), t('setup.bills.lead'), content,
      [backButton('balance'), nextButton()],
      function () {
        var bills = [];
        var firstProblem = null;
        summaryError.hidden = true;

        rows.forEach(function (r) {
          clearRow(r.details);
          if (!r.data.checked) return;
          var res = validateRow(r.details, r.tpl.name, r.tpl, null);
          if (res.ok) bills.push(res.bill);
          else if (!firstProblem) firstProblem = res.focus;
        });

        customRows.forEach(function (r) {
          clearRow(r.details);
          r.name.removeAttribute('aria-invalid');
          var name = r.name.value.trim();
          if (!name && !r.details.amount.value.trim() && !r.details.next.value) return; // empty row
          var res = validateRow(r.details, name, null, r.name);
          if (res.ok) bills.push(res.bill);
          else if (!firstProblem) firstProblem = res.focus;
        });

        if (firstProblem) {
          summaryError.textContent = t('setup.bills.check');
          summaryError.hidden = false;
          firstProblem.focus();
          return;
        }
        wizard.billObjects = bills;
        go('everyday');
      }));
  }

  // ---------- Step 4: everyday spending ----------

  function renderEveryday(root) {
    var payFreq = wizard.income.frequency;
    var rows = BR.templates.forCountry(country()).everyday.map(function (tpl) {
      if (!wizard.everyday[tpl.key]) {
        wizard.everyday[tpl.key] = { amount: '', frequency: F.defaultEverydayFreq(payFreq) };
      }
      var data = wizard.everyday[tpl.key];
      var prefix = 'ev-' + tpl.key;
      var amount = C.moneyInput(prefix + '-amount', null);
      amount.value = data.amount;
      var often = F.select(prefix + '-often', F.freqOptions(F.EVERYDAY_FREQS), data.frequency);
      amount.addEventListener('input', function () { data.amount = amount.value; });
      often.addEventListener('change', function () { data.frequency = often.value; });
      var error = h('p', { class: 'field-error', id: prefix + '-error', hidden: true });
      amount.setAttribute('aria-describedby', error.id);
      var el = h('li', { class: 'everyday-row' },
        h('span', { class: 'everyday-name', text: tpl.name }),
        h('div', { class: 'field' },
          h('label', { for: amount.id, class: 'visually-hidden', text: t('setup.everyday.amountFor', { name: tpl.name }) }),
          amount),
        h('div', { class: 'field' },
          h('label', { for: often.id, class: 'visually-hidden', text: t('setup.everyday.oftenFor', { name: tpl.name }) }),
          often),
        error);
      return { el: el, tpl: tpl, amount: amount, often: often, error: error };
    });

    var content = h('div', {},
      h('div', { class: 'everyday-head', 'aria-hidden': 'true' },
        h('span', {}),
        h('span', { text: t('setup.everyday.colAmount') }),
        h('span', { text: t('setup.everyday.colOften') })),
      h('ul', { class: 'everyday-list' }, rows.map(function (r) { return r.el; })));

    root.appendChild(shell('everyday', t('setup.everyday.title'), t('setup.everyday.lead'), content,
      [backButton('bills'), nextButton()],
      function () {
        var items = [];
        var first = null;
        rows.forEach(function (r) {
          r.error.textContent = '';
          r.error.hidden = true;
          r.amount.removeAttribute('aria-invalid');
          if (!r.amount.value.trim()) return;
          var a = Money.parse(r.amount.value);
          if (!a.ok) {
            r.error.textContent = a.message;
            r.error.hidden = false;
            r.amount.setAttribute('aria-invalid', 'true');
            if (!first) first = r.amount;
            return;
          }
          if (a.cents === 0) return;
          items.push({ id: BR.store.newId('ev'), name: r.tpl.name, amountCents: a.cents, frequency: r.often.value });
        });
        if (first) { first.focus(); return; }
        wizard.everydayObjects = items;
        go('result');
      }));
  }

  // ---------- Step 5: result ----------

  function buildState() {
    var current = BR.store.get();
    var s = BR.validate.emptyState(wizard.today);
    s.settings = Object.assign({}, current.settings, { changesSinceBackup: 0 });
    s.incomes = [Object.assign({}, wizard.income, { isPrimary: true })];
    s.balance = wizard.balance;
    s.bills = wizard.billObjects.slice();
    s.everyday = wizard.everydayObjects.slice();
    return s;
  }

  function renderResult(root) {
    var draft = buildState();
    var p = BR.engine.plan(draft, wizard.today);
    var payFreq = wizard.income.frequency;
    var annual = draft.bills.reduce(function (sum, b) { return sum + S.annualCents(b); }, 0);
    var everydayPer = draft.everyday.reduce(function (sum, e) { return sum + F.perPeriodCents(e, payFreq); }, 0);
    var count = draft.bills.length;

    var content = h('div', {},
      p.ok
        ? h('div', { class: 'result-box' },
            h('p', { class: 'result-headline', text: C.headline(p, draft) }),
            h('p', {}, C.status(p.status)))
        : null,
      !draft.balance ? h('p', { class: 'muted', text: t('setup.result.noBalance') }) : null,
      h('ul', { class: 'result-summary' },
        h('li', {
          text: count
            ? BR.tn('setup.result.bills', count, { count: count, year: C.money(annual) })
            : t('setup.result.noBills')
        }),
        h('li', {
          text: draft.everyday.length
            ? t('setup.result.everyday', { amount: C.money(everydayPer), period: C.periodWord(payFreq) })
            : t('setup.result.noEveryday')
        })),
      h('p', { class: 'muted', text: t('setup.result.later') }));

    root.appendChild(shell('result', t('setup.result.title'), null, content,
      [backButton('everyday'), nextButton(t('setup.result.go'))],
      function () {
        var had = hasPlan();
        wizard = null;
        window.location.hash = '#/today';
        BR.store.replace(draft, { label: 'setup' });
        if (had) {
          BR.dom.toast(t('setup.result.replaced'), { label: t('common.undo'), onClick: function () { BR.store.undo(); } });
        }
      }));
  }

  // ---------- Route ----------

  function render(root, ctx) {
    var step = ctx.param;
    if (!step || !wizard || STEPS.indexOf(step) === -1) { renderIntro(root, ctx); return; }
    if (!wizard.income) step = 'pay';
    if (step === 'pay') renderPay(root);
    else if (step === 'balance') renderBalance(root);
    else if (step === 'bills') renderBills(root);
    else if (step === 'everyday') renderEveryday(root);
    else renderResult(root);
  }

  BR.router.register('welcome', {
    allowWithoutPlan: true,
    title: function () { return t('welcome.pageTitle'); },
    render: render
  });
})(window.BR);