/* Dosta — insights built on the engine (DESIGN.md 3.7).
   Returns structured data; the screens turn it into sentences. */
(function (BR) {
  'use strict';

  var D = BR.dates, S = BR.schedule, E = BR.engine, Money = BR.money;

  // Everything "How is this worked out?" needs for the Today number.
  function explainToday(p) {
    if (!p || !p.ok || p.mode !== 'balance') return null;
    var b = p.breakdown;
    var causes = p.bindingIndex > 0 ? p.tightest.topBills : [];
    return {
      availableCents: b.availableCents,
      billsBeforePayday: { amountCents: b.billsBeforePaydayCents, items: p.billsBeforePayday },
      goalsCents: b.goalsCents,
      bufferCents: b.bufferCents,
      earmarkedCents: b.earmarkedCents,
      keptForLater: {
        amountCents: b.keptForLaterCents,
        mainCauses: causes,
        untilIso: p.bindingIndex > 0 ? p.tightest.end : null
      },
      spendingMoney: {
        amountCents: b.spendingMoneyCents,
        days: p.daysLeft,
        dailyWholeCents: p.dailyWholeCents,
        nextPayday: p.nextPayday
      },
      assumptions: {
        snapshotAgeDays: p.snapshotAgeDays,
        assumedSpendingCents: Money.round(p.adjustments.assumedSpendingCents),
        assumedPaid: p.assumedPaid,
        incomeBeforePayday: p.incomeBeforePayday
      }
    };
  }

  function bonusPays(state, todayIso) {
    var primary = E.primaryIncome(state);
    if (!primary) return [];
    var months = (state.settings && state.settings.horizonMonths) || 13;
    return S.bonusPayMonths(primary, todayIso, D.addMonthsClamped(todayIso, months, D.dayOfMonth(todayIso)));
  }

  // Income vs. everything planned over the next 12 months.
  function planHealth(state, todayIso) {
    var end = D.addMonthsClamped(todayIso, 12, D.dayOfMonth(todayIso));
    var days = D.daysBetween(todayIso, end);
    var income = 0, bills = 0, goals = 0;

    (state.incomes || []).forEach(function (inc) {
      income += E.incomeAmount(inc) * S.dates(S.incomeSpec(inc), todayIso, end).length;
    });
    (state.bills || []).forEach(function (bill) {
      S.dates(S.billSpec(bill), todayIso, end).forEach(function (d) {
        var st = bill.occurrenceStatus && bill.occurrenceStatus[d];
        if (st === 'paid' || (st && st.status === 'paid')) return;
        bills += S.amountOn(bill, d);
      });
    });
    var everyday = (state.everyday || []).reduce(function (sum, e) {
      return sum + S.everydayCents(e, days);
    }, 0);

    var p = E.plan(state, todayIso, { horizonMonths: 12 });
    if (p.ok) {
      goals += p.goalsBeforePaydayCents;
      p.periods.forEach(function (per) { if (per.start < end) goals += per.goalsCents; });
    }

    var primary = E.primaryIncome(state);
    var paysPerYear = primary ? S.freqInfo(primary.frequency).perYear : 26;
    var surplus = income - bills - everyday - goals;
    return {
      fromIso: todayIso,
      toIso: end,
      incomeCents: income,
      billsCents: bills,
      everydayCents: Money.round(everyday),
      goalsCents: goals,
      surplusCents: Money.round(surplus),
      perPayCents: Money.round(surplus / paysPerYear),
      short: surplus < 0
    };
  }

  // Move a monthly bill to another day, starting from its next upcoming month.
  function moveBillToDay(bill, day, todayIso) {
    var upcoming = S.dates(S.billSpec(bill), todayIso, D.addMonthsClamped(todayIso, 2, 1))[0] || bill.nextDue;
    var p = D.parts(upcoming);
    var candidate = D.fromParts(p.y, p.m, Math.min(day, D.daysInMonth(p.y, p.m)));
    if (candidate < todayIso) candidate = D.addMonthsClamped(D.fromParts(p.y, p.m, 1), 1, day);
    return Object.assign({}, bill, { anchorDay: day, nextDue: candidate, occurrenceStatus: {} });
  }

  function withBill(state, changed) {
    return Object.assign({}, state, {
      bills: (state.bills || []).map(function (b) { return b.id === changed.id ? changed : b; })
    });
  }

  // "Even out my fortnights": best new due day for each movable monthly bill.
  function evenOut(state, todayIso, opts) {
    opts = opts || {};
    var minGain = opts.minGainCents != null ? opts.minGainCents : 1000;
    var planOpts = { horizonMonths: opts.horizonMonths, maxPeriods: opts.maxPeriods };
    var base = E.plan(state, todayIso, planOpts);
    if (!base.ok) return [];

    var suggestions = [];
    (state.bills || []).forEach(function (bill) {
      if (!bill.dateCanChange || bill.frequency !== 'monthly') return;
      var currentDay = bill.anchorDay || D.dayOfMonth(bill.nextDue);
      var best = null;
      for (var day = 1; day <= 28; day++) {
        if (day === currentDay) continue;
        var p = E.plan(withBill(state, moveBillToDay(bill, day, todayIso)), todayIso, planOpts);
        if (!p.ok) continue;
        var gain = p.freePerPeriodExact - base.freePerPeriodExact;
        if (!best || gain > best.gainExact) {
          best = {
            billId: bill.id,
            name: bill.name,
            fromDay: currentDay,
            toDay: day,
            gainExact: gain,
            gainCents: Money.floor(gain),
            freeBeforeCents: base.freePerPeriodCents,
            freeAfterCents: p.freePerPeriodCents
          };
        }
      }
      if (best && best.gainExact >= minGain) suggestions.push(best);
    });
    suggestions.sort(function (a, b) { return b.gainExact - a.gainExact; });
    return suggestions.slice(0, 3);
  }

  // Concrete options when the plan is Tight or Short. Always ends with support contacts.
  function fixes(state, todayIso, current) {
    var p = current || E.plan(state, todayIso);
    if (!p.ok || p.status === 'onTrack') return [];
    var out = [];

    if (p.mode === 'balance' && p.bindingIndex >= 0) {
      var gap = -p.cumulativeCents[p.bindingIndex];
      var until = p.bindingIndex === 0 ? p.nextPayday : p.periods[p.bindingIndex - 1].end;
      var days = D.daysBetween(todayIso, until);
      if (gap > 0 && days > 0) {
        out.push({ type: 'spendLess', perDayCents: Money.ceil(gap / days), totalCents: Money.ceil(gap), untilIso: until });
      }
    }

    var goals = state.goals || [];
    var active = goals.filter(function (g) { return !g.paused; });
    if (active.length) {
      var paused = Object.assign({}, state, {
        goals: goals.map(function (g) { return Object.assign({}, g, { paused: true }); })
      });
      var p2 = E.plan(paused, todayIso);
      if (p2.ok && p2.freePerPeriodExact > p.freePerPeriodExact + 1e-6) {
        out.push({
          type: 'pauseGoals',
          goalIds: active.map(function (g) { return g.id; }),
          freeAfterCents: p2.freePerPeriodCents,
          statusAfter: p2.status
        });
      }
    }

    var moves = evenOut(state, todayIso, { minGainCents: 1 });
    if (moves.length) out.push({ type: 'moveBill', move: moves[0] });

    if (state.settings && state.settings.bufferCents > 0) {
      var noBuffer = Object.assign({}, state, { settings: Object.assign({}, state.settings, { bufferCents: 0 }) });
      var p3 = E.plan(noBuffer, todayIso);
      if (p3.ok) out.push({ type: 'useBuffer', freeAfterCents: p3.freePerPeriodCents, statusAfter: p3.status });
    }

    out.push({ type: 'support' });
    return out;
  }

  BR.insights = {
    explainToday: explainToday,
    bonusPays: bonusPays,
    planHealth: planHealth,
    evenOut: evenOut,
    fixes: fixes
  };
})(window.BR);
