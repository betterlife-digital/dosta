/* Dosta — true cost helpers: hours of work, price changes, seasonal amounts (DESIGN.md 2, 3.7, 4.4). */
(function (BR) {
  'use strict';

  var t = BR.t, C = BR.components, D = BR.dates, S = BR.schedule;

  function settings() {
    var s = BR.store.get();
    return (s && s.settings) || {};
  }
  function locale() { return BR.i18n.formatLocale(); }

  function hourlyRate() {
    var r = settings().hourlyRateCents;
    return typeof r === 'number' && r > 0 ? r : null;
  }

  // { value, text } for a yearly cost, or null when no hourly pay is set.
  function hoursNumber(annualCents) {
    var rate = hourlyRate();
    var hasCost = annualCents > 0;   // false for 0, minus amounts and a missing amount
    if (!rate || !hasCost) return null;
    var hours = annualCents / rate;
    var digits = hours < 10 ? 1 : 0;
    var shown = Math.round(hours * Math.pow(10, digits)) / Math.pow(10, digits);
    return { value: shown, text: new Intl.NumberFormat(locale(), { maximumFractionDigits: digits }).format(shown) };
  }

  function hoursText(annualCents) {
    var n = hoursNumber(annualCents);
    return n ? BR.tn('costs.hours', n.value, { n: n.text }) : null;
  }

  function monthYear(iso) {
    var y = +iso.slice(0, 4), m = +iso.slice(5, 7) - 1;
    return new Intl.DateTimeFormat(locale(), { month: 'short', year: 'numeric', timeZone: 'UTC' })
      .format(new Date(Date.UTC(y, m, 1)));
  }

  function monthNames() {
    var fmt = new Intl.DateTimeFormat(locale(), { month: 'short', timeZone: 'UTC' });
    var out = [];
    for (var m = 0; m < 12; m++) out.push(fmt.format(new Date(Date.UTC(2026, m, 1))));
    return out;
  }

  // The most recent price change: priceHistory entries are { date: when it changed, amountCents: the old price }.
  function lastChange(bill) {
    var list = (bill.priceHistory || []).filter(function (e) {
      return e && D.isValid(e.date) && typeof e.amountCents === 'number';
    });
    if (!list.length) return null;
    var last = list[list.length - 1];
    var delta = bill.amountCents - last.amountCents;
    return delta ? { delta: delta, since: last.date } : null;
  }

  function priceNote(bill) {
    var c = lastChange(bill);
    if (!c) return null;
    return t(c.delta > 0 ? 'costs.priceUp' : 'costs.priceDown', {
      amount: C.money(Math.abs(c.delta)), since: monthYear(c.since)
    });
  }

  function priceNoteLong(bill) {
    var c = lastChange(bill);
    if (!c) return null;
    if (bill.frequency === 'once') return priceNote(bill);
    var yearly = S.annualCents({ amountCents: Math.abs(c.delta), frequency: bill.frequency });
    return t(c.delta > 0 ? 'costs.priceUpYear' : 'costs.priceDownYear', {
      amount: C.money(Math.abs(c.delta)), since: monthYear(c.since), year: C.money(yearly)
    });
  }

  function seasonalRange(bill) {
    var m = bill.monthlyAmountsCents;
    if (!Array.isArray(m) || m.length !== 12) return null;
    return t('costs.seasonal', {
      min: C.money(Math.min.apply(null, m)),
      max: C.money(Math.max.apply(null, m))
    });
  }

  BR.costs = {
    hourlyRate: hourlyRate,
    hoursNumber: hoursNumber,
    hoursText: hoursText,
    monthYear: monthYear,
    monthNames: monthNames,
    priceNote: priceNote,
    priceNoteLong: priceNoteLong,
    seasonalRange: seasonalRange
  };
})(window.BR);