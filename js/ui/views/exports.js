/* Dosta — Fridge sheet (#/fridge) and calendar export, offered from Look ahead (DESIGN.md 6.8, 6.9). */
'use strict';
(function (BR) {
  var h = BR.dom.h, t = BR.t, C = BR.components, D = BR.dates, Money = BR.money;

  function byDate(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }

  function checkbox(id) {
    var el = h('input', { type: 'checkbox', id: id });
    el.checked = true;
    return el;
  }

  // ---------- Calendar export ----------

  function openCalendarDialog(state, today) {
    var bills = checkbox('ics-bills');
    var paydays = checkbox('ics-paydays');
    var remind = checkbox('ics-remind');
    var amounts = checkbox('ics-amounts');
    // Shown inside the dialog: a message at the bottom of the page would sit behind it.
    var nothing = h('p', { class: 'field-error', id: 'ics-nothing', role: 'alert', hidden: true });
    function clearNothing() { nothing.hidden = true; nothing.textContent = ''; }
    bills.addEventListener('change', clearNothing);
    paydays.addEventListener('change', clearNothing);
    BR.dom.dialog({
      title: t('ics.title'),
      body: [
        h('p', { text: t('ics.text') }),
        C.checkboxRow(bills, t('ics.bills')),
        C.checkboxRow(paydays, t('ics.paydays')),
        C.checkboxRow(remind, t('ics.remind')),
        C.checkboxRow(amounts, t('ics.amounts')),
        nothing,
        C.notice(t('ics.privacy'))
      ],
      actions: [
        { label: t('common.cancel') },
        {
          label: t('ics.download'), primary: true,
          onClick: function () {
            if (!bills.checked && !paydays.checked) {
              nothing.textContent = t('ics.nothing');
              nothing.hidden = false;
              bills.focus();
              return false;
            }
            var r = BR.ics.build(state, today, {
              bills: bills.checked, paydays: paydays.checked, remind: remind.checked, amounts: amounts.checked
            });
            BR.ics.download(r.text, BR.ics.filename(today));
            BR.dom.toast(BR.tn('ics.done', r.count));
          }
        }
      ]
    });
  }

  // The "Take your plan with you" section, added to the end of Look ahead.
  function section(ctx) {
    if (!ctx || !ctx.state || !(ctx.state.incomes || []).length) return h('div', {});
    return h('div', { class: 'page-wide exports' },
      h('section', { class: 'section', 'aria-labelledby': 'exports-title' },
        h('h2', { id: 'exports-title', class: 'section-title', text: t('exports.title') }),
        h('p', { text: t('exports.text') }),
        h('div', { class: 'button-row' },
          h('a', { href: '#/fridge', id: 'btn-fridge', class: 'btn btn-secondary', text: t('exports.fridge') }),
          h('button', {
            type: 'button', id: 'btn-calendar', class: 'btn btn-secondary', text: t('exports.calendar'),
            onclick: function () { openCalendarDialog(ctx.state, ctx.today); }
          }))));
  }

  // ---------- Fridge sheet ----------

  function billList(items) {
    if (!items.length) return h('p', { class: 'muted', text: t('fridge.noBills') });
    return h('ul', { class: 'fridge-bills' }, items.slice().sort(byDate).map(function (b) {
      return h('li', {},
        h('span', { class: 'tick-box', 'aria-hidden': 'true' }),
        h('span', { class: 'fridge-bill-date', text: C.date(b.date) }),
        h('span', { class: 'fridge-bill-name', text: b.name + ' (' + t(b.payment === 'automatic' ? 'fridge.automatic' : 'fridge.manual') + ')' }),
        h('span', { class: 'fridge-bill-amount', text: C.money(b.amountCents) }));
    }));
  }

  // data-label and the roles: on a phone screen each period shows as a small card (responsive.css).
  // Printing always uses the table.
  function row(label, sub, bills, savingsCents, spendingCents, days) {
    return h('tr', { role: 'row' },
      h('th', { scope: 'row', role: 'rowheader' },
        h('span', { class: 'fridge-period', text: label }),
        sub ? h('span', { class: 'cell-note', text: sub }) : null),
      h('td', { role: 'cell', class: 'fridge-bills-cell', 'data-label': t('fridge.col.bills') }, billList(bills)),
      h('td', { role: 'cell', class: 'num', 'data-label': t('fridge.col.savings'), text: savingsCents > 0 ? C.money(savingsCents) : '' }),
      h('td', { role: 'cell', class: 'num', 'data-label': t('fridge.col.spending') },
        spendingCents == null ? '' : C.money(spendingCents),
        spendingCents != null && days
          ? h('span', { class: 'cell-note', text: t('fridge.daily', { amount: C.money(Money.floorToUnits(spendingCents / days), { whole: true }) }) })
          : null));
  }

  function renderFridge(root, ctx) {
    var state = ctx.state, today = ctx.today, p = ctx.plan();
    var page = h('div', { class: 'page-wide fridge' });
    root.appendChild(page);

    page.appendChild(h('div', { class: 'fridge-actions button-row' },
      h('button', { type: 'button', id: 'btn-print-fridge', class: 'btn btn-primary', text: t('fridge.print'), onclick: function () { window.print(); } }),
      h('a', { href: '#/ahead', class: 'btn btn-secondary', text: t('fridge.back') })));

    if (!p.ok) {
      page.appendChild(h('h1', { text: t('fridge.title') }));
      page.appendChild(h('p', { text: t('fridge.noPlan') }));
      return;
    }

    var until = D.addMonthsClamped(today, 3, D.dayOfMonth(today));
    page.appendChild(h('h1', { class: 'fridge-title', text: t('fridge.heading', { from: C.date(today, 'long'), to: C.date(D.addDays(until, -1), 'long') }) }));
    page.appendChild(h('p', { class: 'fridge-lead', text: C.headline(p, state) }));

    var rows = [row(
      t('fridge.now', { date: C.date(D.addDays(p.nextPayday, -1)) }), null,
      p.billsBeforePayday, p.goalsBeforePaydayCents,
      p.mode === 'balance' ? p.spendingMoneyCents : null, p.daysLeft)];

    var f = Number.isFinite(p.freePerPeriodExact) ? p.freePerPeriodExact : 0;
    var lastCovered = p.payEnd ? p.payEnd.coveredPeriods : Infinity;
    p.periods.filter(function (per) { return per.start < until; }).forEach(function (per) {
      var free = per.index <= lastCovered ? f : 0;
      var spending = Math.max(0, Money.floor(per.everydayCents + free));
      var label = per.noPay ? t('fridge.from', { date: C.date(per.start) }) : t('fridge.payday', { date: C.date(per.start) });
      var sub = per.noPay ? t('fridge.noPay') : t('fridge.pay', { amount: C.money(per.incomeCents) });
      rows.push(row(label, sub, per.bills, per.goalsCents, spending, per.days));
    });

    page.appendChild(h('div', { class: 'table-wrap' },
      h('table', { class: 'fridge-table table-stack', role: 'table' },
        h('caption', { class: 'visually-hidden', text: t('fridge.title') }),
        h('thead', { role: 'rowgroup' }, h('tr', { role: 'row' },
          h('th', { scope: 'col', role: 'columnheader', text: t('fridge.col.period') }),
          h('th', { scope: 'col', role: 'columnheader', text: t('fridge.col.bills') }),
          h('th', { scope: 'col', role: 'columnheader', class: 'num', text: t('fridge.col.savings') }),
          h('th', { scope: 'col', role: 'columnheader', class: 'num', text: t('fridge.col.spending') }))),
        h('tbody', { role: 'rowgroup' }, rows))));

    page.appendChild(h('p', { class: 'fridge-note muted', text: t('fridge.note', { date: C.date(today, 'long') }) }));
    var support = C.supportBlock(state.settings.country);
    if (support) page.appendChild(support);
  }

  BR.exports = { section: section, openCalendarDialog: openCalendarDialog };
  BR.router.register('fridge', { title: function () { return t('nav.fridge'); }, render: renderFridge });
})(window.BR);