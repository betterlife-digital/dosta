/* Dosta — Today screen (DESIGN.md 4.2). */
(function (BR) {
  'use strict';

  var h = BR.dom.h, t = BR.t, C = BR.components, S = BR.schedule, D = BR.dates;
  var lastHeadline = null;

  function statusOf(v) { return typeof v === 'string' ? v : v && v.status; }

  function confirmCard(b) {
    var key = b.billId + '-' + b.date;
    return C.notice(t('today.confirmPaid', { name: b.name, amount: C.money(b.amountCents), date: C.date(b.date) }), 'tight', [
      h('button', {
        type: 'button', id: 'confirm-yes-' + key, class: 'btn btn-primary', text: t('today.yesPaid'),
        onclick: function () { BR.store.setBillStatus(b.billId, b.date, 'paid'); }
      }),
      h('button', {
        type: 'button', id: 'confirm-no-' + key, class: 'btn btn-secondary', text: t('today.notYet'),
        onclick: function () { BR.store.setBillStatus(b.billId, b.date, 'unpaid'); }
      })
    ]);
  }

  function breakdownSection(p) {
    var b = p.breakdown;
    var causes = p.bindingIndex > 0 ? p.tightest.topBills : [];
    var segs = [
      { key: 'bills', cents: b.billsBeforePaydayCents, label: t('today.seg.bills') },
      {
        key: 'kept', cents: b.keptForLaterCents,
        label: causes.length
          ? t('today.seg.keptBecause', { name: causes[0].name, date: C.date(causes[0].date, 'dayMonth') })
          : t('today.seg.kept')
      },
      { key: 'goals', cents: b.goalsCents, label: t('today.seg.goals') },
      { key: 'buffer', cents: b.bufferCents, label: t('today.seg.buffer') },
      { key: 'spend', cents: b.spendingMoneyCents, label: t('today.seg.spending') }
    ].filter(function (s) { return s.cents > 0; });

    var section = h('section', { class: 'section', 'aria-labelledby': 'breakdown-title' },
      h('h2', { id: 'breakdown-title', class: 'section-title', text: t('today.breakdownTitle', { amount: C.money(b.availableCents) }) }));

    if (segs.length) {
      var bar = h('div', { class: 'bar', 'aria-hidden': 'true' });
      segs.forEach(function (s) {
        var seg = h('span', { class: 'bar-seg bar-seg--' + s.key });
        seg.style.flexGrow = String(s.cents);
        bar.appendChild(seg);
      });
      section.appendChild(bar);
      section.appendChild(h('ul', { class: 'legend' }, segs.map(function (s) {
        return h('li', {},
          h('span', { class: 'swatch bar-seg--' + s.key, 'aria-hidden': 'true' }),
          h('span', { text: s.label }),
          h('span', { class: 'legend-amount', text: C.money(s.cents) }));
      })));
    }
    if (b.earmarkedCents > 0) {
      section.appendChild(h('p', { class: 'muted', text: t('today.seg.earmarked', { amount: C.money(b.earmarkedCents) }) }));
    }
    return section;
  }

  function beforeSection(p, state, today) {
    var section = h('section', { class: 'section', 'aria-labelledby': 'before-title' },
      h('h2', { id: 'before-title', class: 'section-title', text: t('today.beforeTitle') }));

    var rows = p.billsBeforePayday.map(function (b) { return { item: b, paid: false }; });
    (state.bills || []).forEach(function (bill) {
      S.dates(S.billSpec(bill), p.lastPayday, p.nextPayday).forEach(function (d) {
        if (statusOf(bill.occurrenceStatus && bill.occurrenceStatus[d]) !== 'paid') return;
        rows.push({
          item: { billId: bill.id, name: bill.name, date: d, amountCents: S.amountOn(bill, d), payment: bill.payment, overdue: false },
          paid: true
        });
      });
    });
    rows.sort(function (a, b) { return a.item.date < b.item.date ? -1 : a.item.date > b.item.date ? 1 : 0; });

    if (!rows.length) {
      section.appendChild(h('p', { class: 'muted', text: t('today.beforeEmpty', { payday: C.date(p.nextPayday) }) }));
    } else {
      section.appendChild(h('ul', { class: 'bill-list' }, rows.map(function (r) {
        var b = r.item;
        var id = 'paid-' + b.billId + '-' + b.date;
        var meta = b.overdue
          ? t('today.overdue', { date: C.date(b.date) })
          : C.date(b.date) + ' \u00b7 ' + (b.payment === 'automatic' ? t('today.automatic') : t('today.manual'));
        return h('li', { class: 'bill-row' + (r.paid ? ' is-paid' : '') + (b.overdue ? ' is-overdue' : '') },
          h('input', {
            type: 'checkbox', id: id, checked: r.paid,
            onchange: function (e) { BR.store.setBillStatus(b.billId, b.date, e.target.checked ? 'paid' : null); }
          }),
          h('label', { for: id, class: 'bill-name' },
            h('span', { text: b.name }),
            h('span', { class: 'visually-hidden', text: ', ' + t('today.markPaid') })),
          h('span', { class: 'bill-amount', text: C.money(b.amountCents) }),
          h('span', { class: 'bill-meta', text: meta }));
      })));
    }

    p.incomeBeforePayday.forEach(function (i) {
      section.appendChild(h('p', { class: 'income-line', text: t('today.incomeBefore', { amount: C.money(i.amountCents), name: i.name, date: C.date(i.date) }) }));
    });
    return section;
  }

  function payEndNotice(p, today) {
    var e = p.payEnd;
    if (!e) return null;
    var past = e.lastPayday <= today;
    var parts = [t(past ? 'payEnd.ended' : 'payEnd.coming', { date: C.date(e.lastPayday, 'long') })];
    var r = e.runway;
    if (r) {
      if (r.lastsUntil === null) parts.push(t('payEnd.runwayPast', { date: C.date(r.coversPast, 'long') }));
      else if (r.lastsUntil < r.startIso) parts.push(t('payEnd.runwayNone'));
      else parts.push(t('payEnd.runway', { date: C.date(r.lastsUntil, 'long') }));
    }
    if (past) parts.push(t('payEnd.addNew'));
    else parts.push(e.gapWeeks ? t('payEnd.gapOn', { n: e.gapWeeks }) : t('payEnd.gapOff'));
    return C.notice(BR.i18n.sentences(parts), past ? 'tight' : null, [
      h('a', { href: '#/bills/pay', class: 'btn btn-secondary', text: t('payEnd.editPay') })
    ]);
  }

  function heavyNotice(p, state) {
    if (p.status !== 'onTrack' || !p.breakdown || p.breakdown.keptForLaterCents <= 0) return null;
    var primary = BR.engine.primaryIncome(state);
    for (var i = 0; i < Math.min(4, p.periods.length); i++) {
      var per = p.periods[i];
      if (!per.heavy || !per.bills.length) continue;
      var names = per.bills.slice()
        .sort(function (a, b) { return b.amountCents - a.amountCents; })
        .slice(0, 2)
        .map(function (b) { return b.name; });
      return C.notice(BR.tn('today.heavy', names.length, {
        period: C.periodWord(primary.frequency),
        date: C.date(per.start),
        names: BR.i18n.list(names),
        kept: C.money(p.breakdown.keptForLaterCents)
      }));
    }
    return null;
  }

  function fixText(f, state) {
    var period = C.periodWord(BR.engine.primaryIncome(state).frequency);
    switch (f.type) {
      case 'spendLess':
        return t('fix.spendLess', { amount: C.money(f.perDayCents), date: C.date(D.addDays(f.untilIso, -1)) });
      case 'pauseGoals':
        return t('fix.pauseGoals', { period: period, amount: C.money(f.freeAfterCents) });
      case 'moveBill':
        return t('fix.moveBill', {
          name: f.move.name, from: C.ordinal(f.move.fromDay), to: C.ordinal(f.move.toDay),
          period: period, amount: C.money(f.move.gainCents)
        });
      case 'useBuffer':
        return t('fix.useBuffer');
      default:
        return null;
    }
  }

  function helpSection(p, state, today) {
    if (p.status === 'onTrack') return null;
    var texts = BR.insights.fixes(state, today, p)
      .map(function (f) { return fixText(f, state); })
      .filter(Boolean);
    var section = h('section', { class: 'section', 'aria-labelledby': 'help-title' },
      h('h2', { id: 'help-title', class: 'section-title', text: t('today.helpTitle') }));
    if (texts.length) {
      section.appendChild(h('ul', { class: 'fix-list' }, texts.map(function (x) { return h('li', { text: x }); })));
    }
    var support = C.supportBlock(state.settings.country);
    if (support) section.appendChild(support);
    return section;
  }

  function openExplainer(p, state, today) {
    var ex = BR.insights.explainToday(p);
    if (!ex) return;
    var lines = [];
    function line(text, cls) { lines.push(h('p', { class: cls || 'calc-line', text: text })); }

    line(t('explain.have', { amount: C.money(p.effectiveBalanceCents), when: t('when.today') }));
    if (p.adjustments.paidSinceSnapshotCents > 0) {
      line(t('explain.afterPaid', { amount: C.money(p.adjustments.paidSinceSnapshotCents) }), 'calc-note');
    }
    if (ex.assumptions.assumedSpendingCents > 0) {
      line(t('explain.assumed', { amount: C.money(ex.assumptions.assumedSpendingCents), date: C.date(state.balance.asOf) }), 'calc-note');
    }
    var incoming = p.incomeBeforePayday.reduce(function (sum, i) { return sum + i.amountCents; }, 0);
    if (incoming > 0) line(t('explain.income', { amount: C.money(incoming) }));
    if (ex.billsBeforePayday.amountCents > 0) {
      line(t('explain.bills', {
        amount: C.money(ex.billsBeforePayday.amountCents),
        list: BR.i18n.list(ex.billsBeforePayday.items.map(function (b) {
          return t('explain.billItem', { name: b.name, amount: C.money(b.amountCents), date: C.date(b.date) });
        }))
      }));
    }
    if (ex.goalsCents > 0) line(t('explain.goals', { amount: C.money(ex.goalsCents) }));
    if (ex.bufferCents > 0) line(t('explain.buffer', { amount: C.money(ex.bufferCents) }));
    if (ex.keptForLater.amountCents > 0) {
      var causes = ex.keptForLater.mainCauses;
      if (causes.length) {
        line(t('explain.kept', {
          amount: C.money(ex.keptForLater.amountCents),
          causes: BR.i18n.list(causes.map(function (b) {
            return t('explain.causeItem', { name: b.name, amount: C.money(b.amountCents), date: C.date(b.date, 'dayMonth') });
          }))
        }));
      } else {
        line(t('explain.keptGeneric', { amount: C.money(ex.keptForLater.amountCents) }));
      }
    }
    if (ex.spendingMoney.amountCents > 0) {
      line(t('explain.result', {
        amount: C.money(ex.spendingMoney.amountCents),
        days: C.plural(ex.spendingMoney.days, 'days'),
        daily: C.money(ex.spendingMoney.dailyWholeCents, { whole: true })
      }), 'calc-line calc-line--result');
    } else {
      line(t('explain.short'), 'calc-line calc-line--result');
    }

    BR.dom.dialog({ title: t('explain.title'), body: lines, actions: [{ label: t('common.close'), primary: true }] });
  }

  function openBalanceDialog(state, p, today) {
    var primary = BR.engine.primaryIncome(state);
    var current = state.balance;
    var amount = C.moneyInput('balance-amount', current ? Math.abs(current.amountCents) : null);
    var err = C.errorEl('balance-amount-error');
    var overdrawn = h('input', { type: 'checkbox', id: 'balance-overdrawn', checked: !!(current && current.amountCents < 0) });
    var body = [
      C.field({ id: 'balance-amount', label: t('balance.label'), hint: t('balance.hint'), input: amount, errorEl: err }),
      C.checkboxRow(overdrawn, t('balance.overdrawn'))
    ];
    var payGroup = null;
    if (p.ok && primary && p.lastPayday === today) {
      payGroup = C.radioGroup('balance-pay',
        t('balance.payQuestion', { amount: C.money(BR.engine.incomeAmount(primary)) }),
        [{ value: 'in', label: t('balance.payIn') }, { value: 'notYet', label: t('balance.payNotYet') }],
        'in');
      body.push(payGroup.el);
    }

    BR.dom.dialog({
      title: t('balance.title'),
      body: body,
      actions: [
        { label: t('common.cancel') },
        {
          label: t('common.save'), primary: true,
          onClick: function () {
            var r = BR.money.parse(amount.value);
            if (!r.ok) { C.showError(amount, err, r.message); return false; }
            var cents = overdrawn.checked ? -r.cents : r.cents;
            var pending = payGroup && payGroup.value() === 'notYet' ? BR.engine.incomeAmount(primary) : 0;
            BR.store.setBalance(cents, today, pending);
            BR.dom.toast(t('balance.saved'), { label: t('common.undo'), onClick: function () { BR.store.undo(); } });
          }
        }
      ]
    });
  }

  function openSpendDialog(today) {
    var amount = C.moneyInput('spend-amount', null);
    var err = C.errorEl('spend-amount-error');
    var note = h('input', { type: 'text', id: 'spend-note', class: 'input', maxlength: '80', autocomplete: 'off' });
    BR.dom.dialog({
      title: t('spend.title'),
      body: [
        C.field({ id: 'spend-amount', label: t('spend.amount'), input: amount, errorEl: err }),
        C.field({ id: 'spend-note', label: t('spend.note'), input: note })
      ],
      actions: [
        { label: t('common.cancel') },
        {
          label: t('common.save'), primary: true,
          onClick: function () {
            var r = BR.money.parse(amount.value);
            if (!r.ok || r.cents === 0) { C.showError(amount, err, r.ok ? t('spend.zero') : r.message); return false; }
            BR.store.addSpend(r.cents, note.value.trim(), today);
            BR.dom.toast(t('spend.saved', { amount: C.money(r.cents) }), { label: t('common.undo'), onClick: function () { BR.store.undo(); } });
          }
        }
      ]
    });
  }

  function render(root, ctx) {
    var state = ctx.state, today = ctx.today, p = ctx.plan();
    var page = h('div', { class: 'page-narrow today' });
    root.appendChild(page);

    if (!p.ok) {
      page.appendChild(h('h1', { text: t('today.noPlan') }));
      if (p.message) page.appendChild(h('p', { class: 'lead', text: p.message }));
      return;
    }

    p.needsConfirmation.forEach(function (b) { page.appendChild(confirmCard(b)); });

    var text = C.headline(p, state);
    var h1 = h('h1', { class: 'headline' + (p.mode === 'balance' && p.snapshotAgeDays > 14 ? ' is-stale' : ''), text: text });
    if (lastHeadline !== null && lastHeadline !== text) {
      h1.classList.add('is-updated');
      BR.dom.announce(text);
    }
    lastHeadline = text;
    page.appendChild(h1);

    var hasBalance = p.mode === 'balance';
    if (hasBalance) {
      page.appendChild(h('p', { class: 'status-line' },
        C.status(p.status),
        p.spendingMoneyCents > 0
          ? h('span', { text: t('today.summary', { spending: C.money(p.spendingMoneyCents), days: C.plural(p.daysLeft, 'days') }) })
          : null,
        h('button', {
          type: 'button', id: 'btn-explain', class: 'btn-link', text: t('today.howWorkedOut'),
          onclick: function () { openExplainer(p, state, today); }
        })));
    } else {
      page.appendChild(h('p', { class: 'status-line' }, C.status(p.status), h('span', { text: t('today.addBalanceHint') })));
    }

    var pending = hasBalance && state.balance.pendingPayCents > 0
      ? h('span', { class: 'muted', text: ' ' + t('today.pending', { amount: C.money(state.balance.pendingPayCents) }) })
      : null;
    page.appendChild(h('div', { class: 'balance-row' },
      hasBalance
        ? h('p', { class: 'balance-text' },
            t('today.balanceLine', { amount: C.money(state.balance.amountCents), when: C.when(state.balance.asOf, today) }),
            pending)
        : null,
      h('div', { class: 'button-row' },
        h('button', {
          type: 'button', id: 'btn-balance', class: 'btn ' + (hasBalance ? 'btn-secondary' : 'btn-primary'),
          text: hasBalance ? t('today.updateBalance') : t('today.addBalance'),
          onclick: function () { openBalanceDialog(state, p, today); }
        }),
        hasBalance
          ? h('button', { type: 'button', id: 'btn-spent', class: 'btn btn-secondary', text: t('today.iSpent'), onclick: function () { openSpendDialog(today); } })
          : null)));

    if (hasBalance && p.snapshotAgeDays > 0) {
      page.appendChild(C.notice(p.snapshotAgeDays > 14
        ? t('today.veryStale')
        : t('today.stale', { date: C.date(state.balance.asOf) })));
    }

    if (p.lastPayday === today) {
      page.appendChild(C.notice(t('today.paydayNotice'), null, [
        h('a', { href: '#/payday', class: 'btn btn-primary', text: t('today.paydayOpen') })
      ]));
    }
    var ending = payEndNotice(p, today);
    if (ending) page.appendChild(ending);
    var heavy = heavyNotice(p, state);
    if (heavy) page.appendChild(heavy);
    if (hasBalance) {
      page.appendChild(breakdownSection(p));
      page.appendChild(beforeSection(p, state, today));
      var strip = BR.charts.horizonSection(p, state);
      if (strip) page.appendChild(strip);
    }
    var help = helpSection(p, state, today);
    if (help) page.appendChild(help);
  }

  BR.explainToday = openExplainer;
  BR.router.register('today', { title: function () { return t('nav.today'); }, render: render });
})(window.BR);
