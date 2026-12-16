/* Dosta — schedules: frequencies, occurrences and pay periods (DESIGN.md 3.2). */
'use strict';
(function (BR) {
  var D = BR.dates;
  var has = Object.prototype.hasOwnProperty;

  var FREQUENCIES = {
    weekly:      { perYear: 52, days: 7 },
    fortnightly: { perYear: 26, days: 14 },
    fourWeekly:  { perYear: 13, days: 28 },
    monthly:     { perYear: 12, months: 1 },
    twoMonthly:  { perYear: 6,  months: 2 },
    quarterly:   { perYear: 4,  months: 3 },
    sixMonthly:  { perYear: 2,  months: 6 },
    yearly:      { perYear: 1,  months: 12 },
    once:        { perYear: 0 }
  };

  function freqInfo(frequency) {
    if (typeof frequency !== 'string' || !has.call(FREQUENCIES, frequency)) {
      throw new Error('Unknown frequency: ' + frequency);
    }
    return FREQUENCIES[frequency];
  }

  // The k-th occurrence of a schedule (k may be negative).
  function nth(frequency, startIso, anchorDay, k) {
    var f = freqInfo(frequency);
    if (f.days) return D.addDays(startIso, k * f.days);
    if (f.months) return D.addMonthsClamped(startIso, k * f.months, anchorDay || D.dayOfMonth(startIso));
    return k === 0 ? startIso : null;
  }

  // Occurrences in [fromIso, toIso). Never before spec.start.
  // spec: { frequency, start, anchorDay, endsOn, paymentsLeft }
  function dates(spec, fromIso, toIso) {
    var out = [];
    if (!spec.start || fromIso >= toIso) return out;
    var f = freqInfo(spec.frequency);
    if (!f.perYear) {
      if (spec.start >= fromIso && spec.start < toIso && (!spec.endsOn || spec.start <= spec.endsOn)) {
        out.push(spec.start);
      }
      return out;
    }
    var k = 0;
    if (fromIso > spec.start) {
      k = f.days
        ? Math.floor(D.daysBetween(spec.start, fromIso) / f.days)
        : Math.max(0, Math.floor(D.monthsBetween(spec.start, fromIso) / f.months) - 1);
    }
    for (var guard = 0; guard < 5000; guard++, k++) {
      if (spec.paymentsLeft != null && k >= spec.paymentsLeft) break;
      var d = nth(spec.frequency, spec.start, spec.anchorDay, k);
      if (spec.endsOn && d > spec.endsOn) break;
      if (d >= toIso) break;
      if (d >= fromIso) out.push(d);
    }
    return out;
  }

  function billSpec(bill) {
    return {
      frequency: bill.frequency,
      start: bill.nextDue,
      anchorDay: bill.anchorDay || null,
      endsOn: bill.endsOn || null,
      paymentsLeft: bill.paymentsLeft == null ? null : bill.paymentsLeft
    };
  }

  function incomeSpec(income) {
    return {
      frequency: income.frequency,
      start: income.nextDate,
      anchorDay: income.anchorDay || null,
      endsOn: income.endsOn || null,
      paymentsLeft: null
    };
  }

  function hasMonthlyAmounts(item) {
    return Array.isArray(item.monthlyAmountsCents) && item.monthlyAmountsCents.length === 12;
  }

  function amountOn(item, iso) {
    return hasMonthlyAmounts(item) ? item.monthlyAmountsCents[+iso.slice(5, 7) - 1] : item.amountCents;
  }

  function annualCents(item) {
    var f = freqInfo(item.frequency);
    if (hasMonthlyAmounts(item)) {
      var sum = 0;
      for (var i = 0; i < 12; i++) sum += item.monthlyAmountsCents[i];
      return sum / 12 * f.perYear;
    }
    return item.amountCents * f.perYear;
  }

  function perPayCents(item, payFrequency) {
    var pays = freqInfo(payFrequency).perYear;
    return pays ? annualCents(item) / pays : 0;
  }

  // Planned everyday spending over a number of days.
  // Weekly / fortnightly / 4-weekly budgets divide by their own length,
  // so a fortnightly budget is exactly that amount per fortnight.
  function everydayCents(item, days) {
    var f = freqInfo(item.frequency);
    if (f.days) return item.amountCents * days / f.days;
    return item.amountCents * f.perYear * days / 365;
  }

  // The pay period containing today, plus future periods starting before horizonEndIso.
  function payPeriods(income, todayIso, horizonEndIso, maxPeriods) {
    var spec = incomeSpec(income);
    var f = freqInfo(spec.frequency);
    if (!f.perYear) throw new Error('The main income must repeat.');
    if (!D.isValid(spec.start)) throw new Error('The main income needs a valid payday.');

    var tomorrow = D.addDays(todayIso, 1);
    var k = 0;
    if (tomorrow > spec.start) {
      k = f.days
        ? Math.ceil(D.daysBetween(spec.start, tomorrow) / f.days)
        : Math.max(0, Math.floor(D.monthsBetween(spec.start, tomorrow) / f.months) - 1);
    }
    var next = nth(spec.frequency, spec.start, spec.anchorDay, k);
    while (next < tomorrow) {
      k++;
      next = nth(spec.frequency, spec.start, spec.anchorDay, k);
    }
    var last = nth(spec.frequency, spec.start, spec.anchorDay, k - 1);
    while (last > todayIso) {
      k--;
      next = last;
      last = nth(spec.frequency, spec.start, spec.anchorDay, k - 1);
    }

    var periods = [];
    var i = k;
    var start = next;
    var limit = maxPeriods == null ? Infinity : maxPeriods;
    while (start < horizonEndIso && periods.length < limit) {
      var end = nth(spec.frequency, spec.start, spec.anchorDay, i + 1);
      periods.push({ start: start, end: end, days: D.daysBetween(start, end) });
      i++;
      start = end;
    }
    return { lastPayday: last, nextPayday: next, periods: periods };
  }

  // Months with more paydays than usual (3 for fortnightly, 5 for weekly, 2 for 4-weekly).
  function bonusPayMonths(income, fromIso, toIso) {
    var f = freqInfo(income.frequency);
    if (!f.days) return [];
    var usual = Math.floor(f.perYear / 12);
    var counts = {};
    dates(incomeSpec(income), fromIso, toIso).forEach(function (d) {
      var key = D.monthKey(d);
      counts[key] = (counts[key] || 0) + 1;
    });
    return Object.keys(counts).filter(function (key) { return counts[key] > usual; }).sort(D.compare);
  }

  // The last occurrence on or before spec.endsOn (null if the schedule doesn't end, or never starts).
  function lastDate(spec) {
    if (!spec.endsOn || !spec.start || spec.endsOn < spec.start) return null;
    var f = freqInfo(spec.frequency);
    var back = f.days ? f.days * 2 : (f.months || 0) * 62;
    var from = D.addDays(spec.endsOn, -back);
    if (from < spec.start) from = spec.start;
    var list = dates(spec, from, D.addDays(spec.endsOn, 1));
    return list.length ? list[list.length - 1] : null;
  }

  BR.schedule = {
    FREQUENCIES: FREQUENCIES,
    freqInfo: freqInfo,
    nth: nth,
    dates: dates,
    lastDate: lastDate,
    billSpec: billSpec,
    incomeSpec: incomeSpec,
    amountOn: amountOn,
    annualCents: annualCents,
    perPayCents: perPayCents,
    everydayCents: everydayCents,
    payPeriods: payPeriods,
    bonusPayMonths: bonusPayMonths
  };
})(window.BR);
