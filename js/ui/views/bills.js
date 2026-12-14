/* Dosta — Bills & spending: bills, everyday spending and pay (DESIGN.md 4.4). */
(function (BR) {
  'use strict';

  var h = BR.dom.h, t = BR.t, C = BR.components, F = BR.forms, S = BR.schedule;

  var TABS = [
    { key: 'bills', href: '#/bills' },
    { key: 'everyday', href: '#/bills/everyday' },
    { key: 'pay', href: '#/bills/pay' }
  ];

  function payFrequency(state) {
    var p = BR.engine.primaryIncome(state);
    return p ? p.frequency : 'fortnightly';
  }
  function country(state) { return state.settings.country || 'NZ'; }
  function undoAction() { return { label: t('common.undo'), onClick: function () { BR.store.undo(); } }; }

  function subnav(active) {
    return h('nav', { class: 'subnav', 'aria-label': t('bills.sections') },
      h('ul', {}, TABS.map(function (tab) {
        return h('li', {}, h('a', {
          href: tab.href,
          'aria-current': tab.key === active ? 'page' : null,
          text: t('bills.tab.' + tab.key)
        }));
      })));
  }

  // On phones each row shows as a small card, so every cell carries its column name (data-label,
  // responsive.css). The roles keep it a table for screen readers when the layout changes.
  function table(columns, rows) {
    return h('div', { class: 'table-wrap' },
      h('table', { class: 'data-table table-stack', role: 'table' },
        h('thead', { role: 'rowgroup' }, h('tr', { role: 'row' }, columns.map(function (c) {
          return h('th', { scope: 'col', role: 'columnheader', class: c.num ? 'num' : null, text: c.label });
        }))),
        h('tbody', { role: 'rowgroup' }, rows.map(function (cells) {
          return h('tr', { role: 'row' }, cells.map(function (cell, i) {
            if (i === 0) return h('th', { scope: 'row', role: 'rowheader' }, cell);
            return h('td', { role: 'cell', class: columns[i].num ? 'num' : null, 'data-label': columns[i].label }, cell);
          }));
        }))));
  }

  function rowButton(id, name, onClick) {
    return h('button', {
      type: 'button', id: id, class: 'btn-link row-link', text: name,
      'aria-label': t('bills.editLabel', { name: name }),
      onclick: onClick
    });
  }

  function dangerZone(label, onClick) {
    return h('div', { class: 'danger-zone' },
      h('button', { type: 'button', class: 'btn btn-danger', text: label, onclick: onClick }));
  }

  // ---------- Bills ----------

  function openBillDialog(bill, state, today) {
    var form = F.billFields(bill, { today: today, payFrequency: payFrequency(state), country: country(state) });
    var dlg;
    var body = [form.el];
    if (bill) {
      body.push(dangerZone(t('bill.delete'), function () {
        BR.store.removeItem('bills', bill.id);
        dlg.close();
        BR.dom.toast(t('bill.deleted', { name: bill.name }), undoAction());
      }));
    }
    dlg = BR.dom.dialog({
      title: bill ? t('bill.editTitle') : t('bill.addTitle'),
      body: body,
      actions: [
        { label: t('common.cancel') },
        {
          label: t('common.save'), primary: true,
          onClick: function () {
            var r = form.read();
            if (!r.ok) return false;
            if (!BR.store.saveItem('bills', r.value).ok) return false;
            BR.dom.toast(t('bill.saved', { name: r.value.name }));
          }
        }
      ]
    });
  }

  function renderBills(page, state, today) {
    var payFreq = payFrequency(state);
    var paysPerYear = S.freqInfo(payFreq).perYear;
    var period = C.periodWord(payFreq);
    var bills = state.bills;
    var annualTotal = bills.reduce(function (sum, b) { return sum + S.annualCents(b); }, 0);
    var showHours = !!BR.costs.hourlyRate();

    var totals = bills.length
      ? t('bills.total', { year: C.money(annualTotal), perPay: C.money(annualTotal / paysPerYear), period: period })
      : t('bills.empty');
    var totalHours = bills.length && showHours ? BR.costs.hoursText(annualTotal) : null;
    if (totalHours) totals += ' \u00b7 ' + totalHours;

    page.appendChild(h('div', { class: 'toolbar' },
      h('p', { class: 'totals', text: totals }),
      h('button', {
        type: 'button', id: 'btn-add-bill', class: 'btn btn-primary', text: t('bills.add'),
        onclick: function () { openBillDialog(null, state, today); }
      })));

    var columns = [
      { label: t('bills.col.name') },
      { label: t('bills.col.often') },
      { label: t('bills.col.amount'), num: true },
      { label: t('bills.col.next') },
      { label: t('bills.col.perPay', { period: period }), num: true },
      { label: t('bills.col.perYear'), num: true }
    ];
    if (showHours) columns.push({ label: t('costs.col.hours'), num: true });

    F.CATEGORIES.forEach(function (cat) {
      var group = bills.filter(function (b) {
        return (F.CATEGORIES.indexOf(b.category) !== -1 ? b.category : 'other') === cat;
      });
      if (!group.length) return;
      group.sort(function (a, b) { return S.annualCents(b) - S.annualCents(a); });
      var rows = group.map(function (b) {
        var next = F.upcoming(S.billSpec(b), today);
        var once = b.frequency === 'once';
        var annual = S.annualCents(b);
        var notes = [BR.costs.seasonalRange(b), BR.costs.priceNote(b)].filter(Boolean);
        var cells = [
          rowButton('edit-bill-' + b.id, b.name, function () { openBillDialog(b, state, today); }),
          t('freq.' + b.frequency),
          [C.money(b.amountCents)].concat(notes.map(function (n) { return h('span', { class: 'cell-note', text: n }); })),
          next ? C.date(next) : t('bills.ended'),
          once ? '' : C.money(annual / paysPerYear),
          once ? '' : C.money(annual)
        ];
        if (showHours) {
          var hn = once ? null : BR.costs.hoursNumber(annual);
          cells.push(hn ? hn.text : '');
        }
        return cells;
      });
      page.appendChild(h('section', { class: 'section' },
        h('h2', { class: 'section-title', text: t('category.' + cat) }),
        table(columns, rows)));
    });
  }

  // ---------- Everyday spending ----------

  function openEverydayDialog(item, state) {
    var form = F.everydayFields(item, { payFrequency: payFrequency(state), country: country(state) });
    var dlg;
    var body = [form.el];
    if (item) {
      body.push(dangerZone(t('everyday.delete'), function () {
        BR.store.removeItem('everyday', item.id);
        dlg.close();
        BR.dom.toast(t('everyday.deleted', { name: item.name }), undoAction());
      }));
    }
    dlg = BR.dom.dialog({
      title: item ? t('everyday.editTitle') : t('everyday.addTitle'),
      body: body,
      actions: [
        { label: t('common.cancel') },
        {
          label: t('common.save'), primary: true,
          onClick: function () {
            var r = form.read();
            if (!r.ok) return false;
            if (!BR.store.saveItem('everyday', r.value).ok) return false;
            BR.dom.toast(t('everyday.saved', { name: r.value.name }));
          }
        }
      ]
    });
  }

  function renderEveryday(page, state) {
    var payFreq = payFrequency(state);
    var period = C.periodWord(payFreq);
    var items = state.everyday;
    var total = items.reduce(function (sum, e) { return sum + F.perPeriodCents(e, payFreq); }, 0);

    page.appendChild(h('div', { class: 'toolbar' },
      h('p', {
        class: 'totals',
        text: items.length ? t('everyday.total', { perPay: C.money(total), period: period }) : t('everyday.empty')
      }),
      h('button', {
        type: 'button', id: 'btn-add-everyday', class: 'btn btn-primary', text: t('everyday.add'),
        onclick: function () { openEverydayDialog(null, state); }
      })));
    if (!items.length) return;

    page.appendChild(table([
      { label: t('everyday.col.name') },
      { label: t('everyday.col.amount'), num: true },
      { label: t('everyday.col.often') },
      { label: t('bills.col.perPay', { period: period }), num: true }
    ], items.map(function (e) {
      return [
        rowButton('edit-everyday-' + e.id, e.name, function () { openEverydayDialog(e, state); }),
        C.money(e.amountCents),
        t('freq.' + e.frequency),
        C.money(F.perPeriodCents(e, payFreq))
      ];
    })));
  }

  // ---------- Pay ----------

  function saveIncome(value) {
    return BR.store.update(function (d) {
      var found = false;
      d.incomes = d.incomes.map(function (x) {
        if (x.id === value.id) { found = true; return value; }
        return x;
      });
      if (!found) d.incomes.push(value);
      if (value.isPrimary) d.incomes.forEach(function (x) { if (x.id !== value.id) x.isPrimary = false; });
      if (!d.incomes.some(function (x) { return x.isPrimary; })) {
        var first = d.incomes.filter(function (x) { return x.frequency !== 'once'; })[0];
        if (first) first.isPrimary = true;
      }
    }, { label: 'income' });
  }

  function openIncomeDialog(inc, state, today) {
    var others = state.incomes.filter(function (x) { return !inc || x.id !== inc.id; });
    var form = F.incomeFields(inc, {
      today: today, allowOnce: true,
      showPrimary: others.length > 0,
      forcePrimary: others.length === 0
    });
    var dlg;
    var body = [form.el];
    if (inc && inc.isPrimary && others.length) {
      body.push(h('p', { class: 'muted', text: t('income.cantDeleteMain') }));
    } else if (inc && !inc.isPrimary) {
      body.push(dangerZone(t('income.delete'), function () {
        BR.store.removeItem('incomes', inc.id);
        dlg.close();
        BR.dom.toast(t('income.deleted', { name: inc.name }), undoAction());
      }));
    }
    dlg = BR.dom.dialog({
      title: inc ? t('income.editTitle') : t('income.addTitle'),
      body: body,
      actions: [
        { label: t('common.cancel') },
        {
          label: t('common.save'), primary: true,
          onClick: function () {
            var r = form.read();
            if (!r.ok) return false;
            if (!saveIncome(r.value).ok) return false;
            BR.dom.toast(t('income.saved', { name: r.value.name }));
          }
        }
      ]
    });
  }

  function renderPay(page, state, today) {
    page.appendChild(h('div', { class: 'toolbar' },
      h('span', {}),
      h('button', {
        type: 'button', id: 'btn-add-income', class: 'btn btn-primary', text: t('pay.add'),
        onclick: function () { openIncomeDialog(null, state, today); }
      })));

    var incomes = state.incomes.slice().sort(function (a, b) { return (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0); });
    page.appendChild(table([
      { label: t('pay.col.name') },
      { label: t('pay.col.amount'), num: true },
      { label: t('pay.col.often') },
      { label: t('pay.col.next') }
    ], incomes.map(function (inc) {
      var spec = S.incomeSpec(inc);
      var next = F.upcoming(spec, today);
      var lastPay = inc.endsOn ? S.lastDate(spec) : null;
      return [
        [
          rowButton('edit-income-' + inc.id, inc.name, function () { openIncomeDialog(inc, state, today); }),
          inc.isPrimary ? h('span', { class: 'badge', text: t('pay.main') }) : null
        ],
        [
          C.money(inc.amountCents),
          inc.varies && inc.planningAmountCents != null
            ? h('span', { class: 'cell-note', text: t('pay.varies', { amount: C.money(inc.planningAmountCents) }) })
            : null
        ],
        [
          t('freq.' + inc.frequency),
          lastPay ? h('span', { class: 'cell-note', text: t('pay.until', { date: C.date(lastPay) }) }) : null
        ],
        next ? C.date(next) : t('pay.ended')
      ];
    })));
  }

  // ---------- Route ----------

  function render(root, ctx) {
    var state = ctx.state, today = ctx.today;
    var tab = ctx.param === 'everyday' || ctx.param === 'pay' ? ctx.param : 'bills';
    var lead = tab === 'everyday' ? t('everyday.lead') : tab === 'pay' ? t('pay.lead') : t('bills.lead');
    var page = h('div', { class: 'page-wide' },
      h('h1', { text: t('nav.bills') }),
      h('p', { class: 'lead page-lead', text: lead }),
      subnav(tab));
    root.appendChild(page);
    if (tab === 'everyday') renderEveryday(page, state);
    else if (tab === 'pay') renderPay(page, state, today);
    else renderBills(page, state, today);
  }

  BR.router.register('bills', { title: function () { return t('nav.bills'); }, render: render });
})(window.BR);