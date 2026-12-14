/* Dosta — the money engine (DESIGN.md section 3).
   Pure functions: no DOM, no storage, no clock. The caller passes "today". */
(function (BR) {
  'use strict';

  var D = BR.dates, S = BR.schedule, Money = BR.money;
  var TOL = 1e-6;

  function byDate(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }
  function byAmountDesc(a, b) { return b.amountCents - a.amountCents; }

  function primaryIncome(state) {
    var list = (state.incomes || []).filter(function (inc) { return inc.frequency !== 'once'; });
    for (var i = 0; i < list.length; i++) if (list[i].isPrimary) return list[i];
    return list[0] || null;
  }

  function incomeAmount(inc) {
    return inc.varies && inc.planningAmountCents != null ? inc.planningAmountCents : inc.amountCents;
  }

  function billStatus(bill, iso) {
    var s = bill.occurrenceStatus && bill.occurrenceStatus[iso];
    if (!s) return null;
    if (typeof s === 'string') return { status: s, inSnapshot: null };
    return { status: s.status, inSnapshot: typeof s.inSnapshot === 'boolean' ? s.inSnapshot : null };
  }

  function goalCheck(state, periodStart, goalId) {
    var period = state.paydayChecks && state.paydayChecks[periodStart];
    var v = period && period[goalId];
    if (!v) return null;
    if (v === true) return { done: true, inSnapshot: false, amountCents: null };
    return {
      done: !!v.done,
      inSnapshot: v.inSnapshot === true,
      amountCents: typeof v.amountCents === 'number' ? v.amountCents : null
    };
  }

  // Goal contribution per period: index 0 = current period, 1..N = future periods.
  function goalAmounts(goal, periodStarts, currentDone, countPaydays) {
    var out = periodStarts.map(function () { return 0; });
    if (goal.paused) return out;
    var remaining = goal.targetCents == null
      ? Infinity
      : Math.max(0, goal.targetCents - (goal.savedCents || 0));
    if (remaining <= 0) return out;

    var byDate = goal.mode === 'byDate' && goal.targetDate;
    var perPay;
    if (byDate) {
      if (remaining === Infinity) return out;
      var n = countPaydays(goal.targetDate) + (currentDone ? 0 : 1);
      perPay = n > 0 ? Math.ceil(remaining / n) : remaining;
    } else {
      perPay = goal.perPayCents || 0;
    }
    if (perPay <= 0) return out;

    for (var j = 0; j < periodStarts.length && remaining > 0; j++) {
      if (j === 0 && currentDone) continue;
      if (byDate && j > 0 && periodStarts[j] > goal.targetDate) break;
      var amount = Math.min(perPay, remaining);
      out[j] = amount;
      remaining -= amount;
    }
    return out;
  }

  // A main pay that ends (DESIGN.md 3.9). Pay periods keep their rhythm; the look-ahead only has
  // to keep periods covered up to the last pay, plus any gap cover the person chose.
  function payEndInfo(primary, last, periods) {
    if (!primary.endsOn) return null;
    var lastPay = S.lastDate(S.incomeSpec(primary));
    if (!lastPay) return null;
    var f = S.freqInfo(primary.frequency);
    var gapWeeks = primary.gapWeeks || 0;
    var gapPeriods = gapWeeks ? Math.ceil(gapWeeks * 7 / (f.days || 365 / 12) - TOL) : 0;
    var paidUntil = S.nth(primary.frequency, lastPay, primary.anchorDay, 1);
    var coverUntil = S.nth(primary.frequency, lastPay, primary.anchorDay, 1 + gapPeriods);
    function countBefore(iso) {
      var n = 0;
      while (n < periods.length && periods[n].start < iso) n++;
      return n;
    }
    return {
      endsOn: primary.endsOn,
      lastPayday: lastPay,
      ended: lastPay < last,          // the current period has no main pay
      gapWeeks: gapWeeks,
      paidUntil: paidUntil,
      coverUntil: coverUntil,
      paidPeriods: countBefore(paidUntil),
      coveredPeriods: countBefore(coverUntil),
      runway: null
    };
  }

  // How long the money kept after the last pay would cover bills and everyday spending.
  function runwayAfterPay(payEnd, periods, cumulative, w0, f, next, dailyRate) {
    var k = payEnd.paidPeriods;
    var money = cumulative[k] - (w0 + k) * Math.max(f, 0);
    var start = k > 0 ? periods[k - 1].end : next;
    for (var j = k; j < periods.length; j++) {
      var per = periods[j];
      var deltas = {};
      var i;
      for (i = 0; i < per.incomes.length; i++) {
        deltas[per.incomes[i].date] = (deltas[per.incomes[i].date] || 0) + per.incomes[i].amountCents;
      }
      for (i = 0; i < per.bills.length; i++) {
        deltas[per.bills[i].date] = (deltas[per.bills[i].date] || 0) - per.bills[i].amountCents;
      }
      for (var day = per.start; day < per.end; day = D.addDays(day, 1)) {
        money += (deltas[day] || 0) - dailyRate;
        if (money < -TOL) return { startIso: start, lastsUntil: D.addDays(day, -1), coversPast: null };
      }
    }
    return { startIso: start, lastsUntil: null, coversPast: periods.length ? periods[periods.length - 1].end : start };
  }

  function plan(state, todayIso, opts) {
    opts = opts || {};
    var settings = state.settings || {};
    var R = settings.bufferCents || 0;

    var primary = primaryIncome(state);
    if (!primary) return { ok: false, reason: 'noIncome' };

    var horizonMonths = opts.horizonMonths || settings.horizonMonths || 13;
    var horizonEnd = D.addMonthsClamped(todayIso, horizonMonths, D.dayOfMonth(todayIso));
    var pp;
    try {
      pp = S.payPeriods(primary, todayIso, horizonEnd, opts.maxPeriods);
    } catch (e) {
      return { ok: false, reason: 'invalidIncome', message: e.message };
    }

    var next = pp.nextPayday;
    var last = pp.lastPayday;
    var L = D.daysBetween(last, next);
    var d0 = D.daysBetween(todayIso, next);
    var w0 = d0 / L;

    // ---- Balance snapshot (3.3) ----
    var bal = state.balance;
    var hasBalance = !!(bal && typeof bal.amountCents === 'number' && D.isValid(bal.asOf));
    var asOf = hasBalance && bal.asOf < todayIso ? bal.asOf : todayIso;
    var snapshotAgeDays = D.daysBetween(asOf, todayIso);

    // ---- Everyday spending ----
    var everyday = state.everyday || [];
    function everydayFor(days) {
      var sum = 0;
      for (var i = 0; i < everyday.length; i++) sum += S.everydayCents(everyday[i], days);
      return sum;
    }
    var dailyRate = everydayFor(1);

    // ---- Future pay periods ----
    var periods = pp.periods.map(function (p, i) {
      return {
        index: i + 1, start: p.start, end: p.end, days: p.days,
        incomeCents: 0, billsCents: 0, everydayCents: everydayFor(p.days), goalsCents: 0,
        netCents: 0, cumulativeCents: 0, limitCents: null, heavy: false, noPay: false,
        bills: [], incomes: []
      };
    });
    var lastEnd = periods.length ? periods[periods.length - 1].end : next;
    var payEnd = payEndInfo(primary, last, periods);

    function periodOf(iso) {
      var lo = 0, hi = periods.length - 1;
      while (lo <= hi) {
        var mid = (lo + hi) >> 1;
        var p = periods[mid];
        if (iso < p.start) hi = mid - 1;
        else if (iso >= p.end) lo = mid + 1;
        else return p;
      }
      return null;
    }

    var adj = {
      incomeSinceSnapshotCents: 0,
      paidSinceSnapshotCents: 0,
      goalsSinceSnapshotCents: 0,
      earmarkedCents: 0,
      spendsLoggedCents: 0,
      assumedSpendingCents: 0
    };
    var before = [], incomeBefore = [], assumedPaid = [], needsConfirmation = [];
    var U0 = 0, I0 = 0;

    // ---- Income ----
    (state.incomes || []).forEach(function (inc) {
      var amount = incomeAmount(inc);
      var spec = S.incomeSpec(inc);
      if (hasBalance) {
        // Arrived after the snapshot, up to and including today.
        S.dates(spec, D.addDays(asOf, 1), D.addDays(todayIso, 1)).forEach(function () {
          adj.incomeSinceSnapshotCents += amount;
        });
      }
      S.dates(spec, D.addDays(todayIso, 1), lastEnd).forEach(function (d) {
        var item = { incomeId: inc.id, name: inc.name, date: d, amountCents: amount };
        if (d < next) {
          I0 += amount;
          incomeBefore.push(item);
          return;
        }
        var p = periodOf(d);
        if (p) {
          p.incomeCents += amount;
          p.incomes.push(item);
        }
      });
    });

    // ---- Bills ----
    (state.bills || []).forEach(function (bill) {
      S.dates(S.billSpec(bill), D.addDays(asOf, -62), lastEnd).forEach(function (d) {
        var amount = S.amountOn(bill, d);
        var item = {
          billId: bill.id, name: bill.name, date: d, amountCents: amount,
          payment: bill.payment || 'manual', overdue: false
        };
        var st = billStatus(bill, d);

        if (st && st.status === 'paid') {
          var inSnapshot = st.inSnapshot !== null ? st.inSnapshot : d < asOf;
          if (hasBalance && !inSnapshot) adj.paidSinceSnapshotCents += amount;
          return; // the money has already gone
        }
        var markedUnpaid = !!(st && st.status === 'unpaid');
        if (d < asOf && !markedUnpaid) return; // already reflected in the snapshot

        if (d < next) {
          if (!markedUnpaid && item.payment === 'automatic' && d < todayIso) {
            if (hasBalance) adj.paidSinceSnapshotCents += amount;
            assumedPaid.push(item);
            return;
          }
          item.overdue = d < todayIso;
          if (item.overdue && !markedUnpaid && item.payment !== 'automatic') needsConfirmation.push(item);
          before.push(item);
          U0 += amount;
          return;
        }
        var p = periodOf(d);
        if (p) {
          p.billsCents += amount;
          p.bills.push(item);
        }
      });
    });
    before.sort(byDate);
    incomeBefore.sort(byDate);
    assumedPaid.sort(byDate);
    needsConfirmation.sort(byDate);

    // ---- Logged and assumed spending since the snapshot ----
    if (hasBalance) {
      var loggedBefore = 0, loggedToday = 0;
      (state.spends || []).forEach(function (s) {
        if (s.date >= asOf && s.date < todayIso) loggedBefore += s.amountCents;
        else if (s.date === todayIso) loggedToday += s.amountCents;
      });
      adj.spendsLoggedCents = loggedBefore + loggedToday;
      adj.assumedSpendingCents = Math.max(0, dailyRate * snapshotAgeDays - loggedBefore);
    }

    // ---- Goals ----
    var periodStarts = [last].concat(periods.map(function (p) { return p.start; }));
    var primarySpec = S.incomeSpec(primary);
    function countPaydays(toIso) {
      return S.dates(primarySpec, next, D.addDays(toIso, 1)).length;
    }
    var G0 = 0;
    var goalPlans = [];
    (state.goals || []).forEach(function (goal) {
      var check = goalCheck(state, last, goal.id);
      var currentDone = !!(check && check.done);
      var amounts = goalAmounts(goal, periodStarts, currentDone, countPaydays);
      if (payEnd) {
        // No goal transfers once the main pay has stopped.
        if (payEnd.ended) amounts[0] = 0;
        for (var z = payEnd.paidPeriods + 1; z < amounts.length; z++) amounts[z] = 0;
      }
      goalPlans.push({ goalId: goal.id, currentDone: currentDone, check: check, amounts: amounts });
      if (goal.keptIn === 'thisAccount') {
        adj.earmarkedCents += goal.savedCents || 0;
      } else if (hasBalance && currentDone && !check.inSnapshot) {
        adj.goalsSinceSnapshotCents += check.amountCents != null ? check.amountCents : (goal.perPayCents || 0);
      }
      G0 += amounts[0];
      for (var k = 1; k < amounts.length; k++) periods[k - 1].goalsCents += amounts[k];
    });

    // ---- Period 0 and the look-ahead (3.4) ----
    var S0 = everydayFor(d0);
    var B = hasBalance ? bal.amountCents + (bal.pendingPayCents || 0) : 0;
    var Beff = B
      + adj.incomeSinceSnapshotCents
      - adj.paidSinceSnapshotCents
      - adj.goalsSinceSnapshotCents
      - adj.earmarkedCents
      - adj.spendsLoggedCents
      - adj.assumedSpendingCents;
    var available = Beff + I0;
    var C0 = available - U0 - G0 - S0 - R;

    var cumulative = [hasBalance ? C0 : 0];
    var running = cumulative[0];
    periods.forEach(function (p) {
      p.noPay = !!payEnd && p.index > payEnd.paidPeriods;
      p.netCents = p.incomeCents - p.billsCents - p.everydayCents - p.goalsCents;
      p.heavy = p.netCents < -TOL && !p.noPay;
      running += p.netCents;
      p.cumulativeCents = running;
      cumulative.push(running);
    });

    // Periods the plan must keep covered: all of them, or up to the last pay plus gap cover (3.9).
    var lastK = payEnd ? Math.min(cumulative.length - 1, payEnd.coveredPeriods) : cumulative.length - 1;

    // f = min over K of C_K / (w0 + K)   (plan-only mode: C_K / K, from K = 1)
    var f = Infinity, binding = -1;
    for (var K = hasBalance ? 0 : 1; K <= lastK; K++) {
      var weight = hasBalance ? w0 + K : K;
      var limit = cumulative[K] / weight;
      if (K > 0) periods[K - 1].limitCents = limit;
      if (limit < f) {
        f = limit;
        binding = K;
      }
    }
    if (binding === -1) {
      f = 0;
      binding = 0;
    }

    var lowestIndex = hasBalance ? 0 : 1, lowestValue = Infinity;
    for (var j = hasBalance ? 0 : 1; j <= lastK; j++) {
      if (cumulative[j] < lowestValue) {
        lowestValue = cumulative[j];
        lowestIndex = j;
      }
    }

    var spending = hasBalance ? S0 + w0 * f : null;
    var spendingCents = hasBalance ? Money.floor(spending) : null;
    var dailyCents = hasBalance ? Money.floor(spending / d0) : null;
    var dailyWholeCents = hasBalance ? Money.floorToUnits(dailyCents) : null;

    // ---- Day-level check for the current period ----
    var dayLevel = { ok: true, lowestCents: null, lowestDate: null };
    var lowestCash = Infinity;
    if (hasBalance) {
      var cash = Beff + adj.earmarkedCents - G0; // real money in the account
      var lowestDate = todayIso;
      for (var day = 0; day < d0; day++) {
        var iso = D.addDays(todayIso, day);
        for (var a = 0; a < incomeBefore.length; a++) {
          if (incomeBefore[a].date === iso) cash += incomeBefore[a].amountCents;
        }
        for (var b = 0; b < before.length; b++) {
          if (before[b].date === iso || (day === 0 && before[b].date < todayIso)) cash -= before[b].amountCents;
        }
        cash -= dailyRate;
        if (cash < lowestCash) {
          lowestCash = cash;
          lowestDate = iso;
        }
      }
      dayLevel = { ok: lowestCash > -TOL, lowestCents: Money.round(lowestCash), lowestDate: lowestDate };
    }

    if (payEnd && hasBalance) {
      payEnd.runway = runwayAfterPay(payEnd, periods, cumulative, w0, f, next, dailyRate);
    }

    // ---- Status (3.5) ----
    var status;
    if (!hasBalance) status = f >= -TOL ? 'onTrack' : 'tight';
    else if (spending <= TOL || !dayLevel.ok) status = 'short';
    else if (f < -TOL) status = 'tight';
    else status = 'onTrack';

    var shortBy = 0;
    if (status === 'short') {
      shortBy = Math.max(spending < 0 ? -spending : 0, dayLevel.ok ? 0 : -lowestCash);
    }

    var tightest;
    if (binding === 0) {
      tightest = { index: 0, start: todayIso, end: next, topBills: before.slice().sort(byAmountDesc).slice(0, 3) };
    } else {
      var bp = periods[binding - 1];
      tightest = { index: binding, start: bp.start, end: bp.end, topBills: bp.bills.slice().sort(byAmountDesc).slice(0, 3) };
    }

    return {
      ok: true,
      mode: hasBalance ? 'balance' : 'planOnly',
      today: todayIso,
      lastPayday: last,
      nextPayday: next,
      periodLength: L,
      daysLeft: d0,
      weight: w0,
      horizonEnd: horizonEnd,
      status: status,
      freePerPeriodExact: f,
      freePerPeriodCents: Money.floor(f),
      spendingMoneyCents: spendingCents,
      dailyCents: dailyCents,
      dailyWholeCents: dailyWholeCents,
      shortByCents: Money.ceil(shortBy),
      effectiveBalanceCents: Money.round(Beff),
      everydayDailyCents: dailyRate,
      everydayBeforePaydayCents: S0,
      goalsBeforePaydayCents: G0,
      goalPlans: goalPlans,
      breakdown: hasBalance ? {
        availableCents: Money.round(available),
        billsBeforePaydayCents: Money.round(U0),
        goalsCents: Money.round(G0),
        bufferCents: R,
        keptForLaterCents: Money.round(available - U0 - G0 - R - spendingCents),
        spendingMoneyCents: spendingCents,
        earmarkedCents: adj.earmarkedCents,
        pendingPayCents: (bal && bal.pendingPayCents) || 0
      } : null,
      adjustments: adj,
      snapshotAgeDays: hasBalance ? snapshotAgeDays : null,
      billsBeforePayday: before,
      incomeBeforePayday: incomeBefore,
      assumedPaid: assumedPaid,
      needsConfirmation: needsConfirmation,
      periods: periods,
      cumulativeCents: cumulative,
      bindingIndex: binding,
      lowestIndex: lowestIndex,
      tightest: tightest,
      dayLevel: dayLevel,
      payEnd: payEnd
    };
  }

  BR.engine = { plan: plan, primaryIncome: primaryIncome, incomeAmount: incomeAmount };
})(window.BR);