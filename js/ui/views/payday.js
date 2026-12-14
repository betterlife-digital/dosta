/* Dosta — Payday plan (DESIGN.md 4.3). */
(function (BR) {
  'use strict';

  var h = BR.dom.h, t = BR.t, C = BR.components, F = BR.forms, S = BR.schedule, D = BR.dates, Money = BR.money;

  function find(list, id) { return list.filter(function (x) { return x.id === id; })[0] || null; }

  function statusObj(v) {
    if (!v) return null;
    return typeof v === 'string' ? { status: v, inSnapshot: null } : v;
  }

  // Every bill occurrence in the current pay period, with whether it's done.
  function billRows(state, p, today) {
    var asOf = state.balance ? state.balance.asOf : null;
    var rows = [];
    state.bills.forEach(function (bill) {
      S.dates(S.billSpec(bill), p.lastPayday, p.nextPayday).forEach(function (d) {
        var st = statusObj(bill.occurrenceStatus && bill.occurrenceStatus[d]);
        var row = { bill: bill, date: d, amountCents: S.amountOn(bill, d), checked: false, locked: false, note: null };
        if (st && st.status === 'paid') {
          row.checked = true;
          var inSnapshot = st.inSnapshot != null ? st.inSnapshot : (asOf !== null && d < asOf);
          if (inSnapshot) { row.locked = true; row.note = t('payday.inBalance'); }
        } else if (st && st.status === 'unpaid') {
          // still to pay
        } else if (asOf !== null && d < asOf) {
          row.checked = true; row.locked = true; row.note = t('payday.inBalance');
        } else if (bill.payment === 'automatic' && d < today) {
          row.checked = true; row.locked = true; row.note = t('payday.paidAuto');
        }
        rows.push(row);
      });
    });
    rows.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    return rows;
  }

  // Savings transfers for this pay period (from the engine's goal plans).
  function goalRows(state, p) {
    var rows = [];
    (p.goalPlans || []).forEach(function (gp) {
      var goal = find(state.goals, gp.goalId);
      if (!goal) return;
      if (gp.currentDone) {
        rows.push({
          goal: goal,
          amount: gp.check && gp.check.amountCents != null ? gp.check.amountCents : (goal.perPayCents || 0),
          done: true,
          locked: !!(gp.check && gp.check.inSnapshot)
        });
      } else if (gp.amounts[0] > 0) {
        rows.push({ goal: goal, amount: gp.amounts[0], done: false, locked: false });
      }
    });
    return rows;
  }

  // Ticking a transfer records it for this period and adds it to the goal; unticking undoes both.
  function setGoalTransfer(goalId, periodStart, amountCents, done) {
    BR.store.update(function (d) {
      var goal = find(d.goals, goalId);
      if (!goal) return;
      var checks = d.paydayChecks[periodStart] || {};
      if (done) {
        checks[goalId] = { done: true, amountCents: amountCents, inSnapshot: false };
        goal.savedCents = (goal.savedCents || 0) + amountCents;
      } else {
        var prev = checks[goalId];
        var amount = prev && typeof prev === 'object' && prev.amountCents != null ? prev.amountCents : amountCents;
        delete checks[goalId];
        goal.savedCents = Math.max(0, (goal.savedCents || 0) - amount);
      }
      if (Object.keys(checks).length) d.paydayChecks[periodStart] = checks;
      else delete d.paydayChecks[periodStart];
    }, { label: 'goalTransfer' });
  }

  function openExtraDialog(state) {
    var goals = state.goals.filter(function (g) { return !g.paused; });
    if (!goals.length) { BR.router.go('goals'); return; }
    var goalSelect = F.select('extra-goal', goals.map(function (g) { return { value: g.id, label: g.name }; }), goals[0].id);
    var amount = C.moneyInput('extra-amount', null);
    var err = C.errorEl('extra-amount-error');
    BR.dom.dialog({
      title: t('extra.title'),
      body: [
        C.field({ id: 'extra-goal', label: t('extra.goal'), input: goalSelect }),
        C.field({ id: 'extra-amount', label: t('extra.amount'), input: amount, errorEl: err }),
        h('p', { class: 'muted', text: t('extra.noteElsewhere') })
      ],
      actions: [
        { label: t('common.cancel') },
        {
          label: t('common.save'), primary: true,
          onClick: function () {
            var r = Money.parse(amount.value);
            if (!r.ok || r.cents === 0) {
              C.showError(amount, err, r.ok ? t('error.amountAboveZero') : r.message);
              return false;
            }
            var goal = find(goals, goalSelect.value);
            BR.store.update(function (d) {
              var g = find(d.goals, goal.id);
              if (g) g.savedCents = (g.savedCents || 0) + r.cents;
            }, { label: 'extra' });
            BR.dom.toast(t('extra.saved', { amount: C.money(r.cents), name: goal.name }),
              { label: t('common.undo'), onClick: function () { BR.store.undo(); } });
          }
        }
      ]
    });
  }

  function section(id, title) {
    return h('section', { class: 'section', 'aria-labelledby': id },
      h('h2', { id: id, class: 'section-title', text: title }));
  }

  function checkRow(id, checked, locked, label, amountText, metaText, onChange) {
    return h('li', { class: 'bill-row' + (checked ? ' is-paid' : '') },
      h('input', { type: 'checkbox', id: id, checked: checked, disabled: locked, onchange: onChange }),
      h('label', { for: id, class: 'bill-name', text: label }),
      h('span', { class: 'bill-amount', text: amountText }),
      metaText ? h('span', { class: 'bill-meta', text: metaText }) : null);
  }

  function render(root, ctx) {
    var state = ctx.state, today = ctx.today, p = ctx.plan();
    var page = h('div', { class: 'page-narrow payday' });
    root.appendChild(page);
    if (!p.ok) {
      page.appendChild(h('h1', { text: t('nav.payday') }));
      return;
    }

    var primary = BR.engine.primaryIncome(state);
    var period = C.periodWord(primary.frequency);
    var payAmount = BR.engine.incomeAmount(primary);

    page.appendChild(h('h1', {
      text: p.lastPayday === today
        ? t('payday.titleToday', { date: C.date(today, 'long') })
        : t('payday.titlePeriod', { start: C.date(p.lastPayday), end: C.date(D.addDays(p.nextPayday, -1)) })
    }));
    page.appendChild(h('p', { class: 'payday-pay', text: t('payday.payLine', { name: primary.name, amount: C.money(payAmount), date: C.date(p.lastPayday) }) }));
    page.appendChild(h('p', { class: 'lead', text: t('payday.lead') }));

    if (primary.varies) {
      page.appendChild(C.notice(t('payday.varies', { amount: C.money(payAmount) }), null, [
        h('a', { href: '#/today', class: 'btn btn-secondary', text: t('payday.updateBalance') }),
        h('button', {
          type: 'button', id: 'btn-extra', class: 'btn btn-secondary', text: t('payday.addExtra'),
          onclick: function () { openExtraDialog(state); }
        })
      ]));
    }

    // Bills this period
    var bills = billRows(state, p, today);
    var billsSection = section('pp-bills', t('payday.billsTitle', { period: period }));
    if (!bills.length) {
      billsSection.appendChild(h('p', { class: 'muted', text: t('payday.billsEmpty', { period: period }) }));
    } else {
      billsSection.appendChild(h('ul', { class: 'bill-list' }, bills.map(function (r) {
        var meta = C.date(r.date) + ' \u00b7 ' + (r.note || (r.bill.payment === 'automatic' ? t('today.automatic') : t('today.manual')));
        return checkRow('pp-bill-' + r.bill.id + '-' + r.date, r.checked, r.locked, r.bill.name, C.money(r.amountCents), meta,
          function (e) { BR.store.setBillStatus(r.bill.id, r.date, e.target.checked ? 'paid' : null); });
      })));
      var total = bills.reduce(function (sum, r) { return sum + r.amountCents; }, 0);
      billsSection.appendChild(h('p', { class: 'section-total', text: t('payday.billsTotal', { amount: C.money(total) }) }));
    }
    page.appendChild(billsSection);

    // Savings transfers
    var goals = goalRows(state, p);
    var savingsSection = section('pp-goals', t('payday.savingsTitle'));
    if (!state.goals.length) {
      savingsSection.appendChild(h('p', { class: 'muted' },
        t('payday.savingsEmpty') + ' ',
        h('a', { href: '#/goals', text: t('payday.addGoal') })));
    } else if (!goals.length) {
      savingsSection.appendChild(h('p', { class: 'muted', text: t('payday.savingsNone', { period: period }) }));
    } else {
      savingsSection.appendChild(h('ul', { class: 'bill-list' }, goals.map(function (r) {
        var label = r.goal.keptIn === 'thisAccount'
          ? t('payday.setAside', { amount: C.money(r.amount), name: r.goal.name })
          : t('payday.moveTo', { amount: C.money(r.amount), name: r.goal.name });
        return checkRow('pp-goal-' + r.goal.id, r.done, r.locked, label, C.money(r.amount),
          r.locked ? t('payday.inBalance') : null,
          function (e) { setGoalTransfer(r.goal.id, p.lastPayday, r.amount, e.target.checked); });
      })));
    }
    page.appendChild(savingsSection);

    // Kept for later
    if (p.mode === 'balance') {
      var kept = p.breakdown.keptForLaterCents;
      var causes = p.bindingIndex > 0 ? p.tightest.topBills : [];
      var keptText = kept <= 0
        ? t('payday.keptNone')
        : causes.length
          ? t('payday.kept', {
              amount: C.money(kept),
              causes: BR.i18n.list(causes.map(function (b) {
                return t('explain.causeItem', { name: b.name, amount: C.money(b.amountCents), date: C.date(b.date, 'dayMonth') });
              }))
            })
          : t('payday.keptGeneric', { amount: C.money(kept) });
      var keptSection = section('pp-kept', t('payday.keptTitle'));
      keptSection.appendChild(h('p', { text: keptText }));
      page.appendChild(keptSection);
    }

    // Spending money
    var spendSection = section('pp-spend', t('payday.spendTitle'));
    var spendText;
    if (p.mode === 'balance') {
      spendText = p.spendingMoneyCents > 0
        ? t('payday.spend', {
            amount: C.money(p.spendingMoneyCents),
            payday: C.date(p.nextPayday, 'long'),
            daily: C.money(p.dailyWholeCents, { whole: true })
          })
        : t('payday.spendShort');
      spendSection.appendChild(h('p', { class: 'status-line' },
        C.status(p.status),
        h('button', {
          type: 'button', id: 'btn-explain-payday', class: 'btn-link', text: t('today.howWorkedOut'),
          onclick: function () { if (BR.explainToday) BR.explainToday(p, state, today); }
        })));
    } else {
      var everyday = state.everyday.reduce(function (sum, e) { return sum + F.perPeriodCents(e, primary.frequency); }, 0);
      spendText = t('payday.spendPlanOnly', {
        everyday: C.money(everyday),
        free: C.money(Math.max(0, p.freePerPeriodCents)),
        period: period
      });
    }
    spendSection.appendChild(h('p', { class: 'spend-text', text: spendText }));
    page.appendChild(spendSection);

    page.appendChild(h('div', { class: 'button-row payday-actions' },
      h('button', {
        type: 'button', id: 'btn-print', class: 'btn btn-secondary', text: t('payday.print'),
        onclick: function () { window.print(); }
      })));
  }

  BR.router.register('payday', { title: function () { return t('nav.payday'); }, render: render });
})(window.BR);