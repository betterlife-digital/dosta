/* Dosta — example plan, dated relative to today so it always works.
   Names come from the bill templates, so the example appears in the chosen language. */
(function (BR) {
  'use strict';

  var D = BR.dates, S = BR.schedule;

  function text(key, english) { return BR.i18n ? BR.i18n.text(key, english) : english; }

  function bill(id, key, english, cents, frequency, nextDue, payment, category) {
    return {
      id: id, name: text('tpl.bill.' + key, english), amountCents: cents, frequency: frequency, nextDue: nextDue,
      anchorDay: S.freqInfo(frequency).months ? D.dayOfMonth(nextDue) : null,
      endsOn: null, paymentsLeft: null, category: category, payment: payment,
      dateCanChange: false, essential: true, monthlyAmountsCents: null,
      priceHistory: [], occurrenceStatus: {}, notes: ''
    };
  }

  function everyday(id, key, english, cents) {
    return { id: id, name: text('tpl.everyday.' + key, english), amountCents: cents, frequency: 'fortnightly' };
  }

  function state(todayIso) {
    var p = D.parts(todayIso);
    var firstOfNextMonth = D.addMonthsClamped(D.fromParts(p.y, p.m, 1), 1, 1);
    var s = BR.validate.emptyState(todayIso);
    s.incomes = [{
      id: 'inc_demo', name: text('income.defaultName', 'Pay'), amountCents: 170000, frequency: 'fortnightly',
      nextDate: D.addDays(todayIso, 10), anchorDay: null, isPrimary: true,
      varies: false, planningAmountCents: null
    }];
    s.balance = { amountCents: 124000, asOf: todayIso, pendingPayCents: 0 };
    s.bills = [
      bill('bill_demo_rent', 'rent', 'Rent', 165000, 'monthly', firstOfNextMonth, 'automatic', 'housing'),
      bill('bill_demo_power', 'power', 'Power', 9500, 'monthly', D.addDays(todayIso, 3), 'automatic', 'utilities'),
      bill('bill_demo_mobile', 'mobile', 'Mobile', 4500, 'monthly', D.addDays(todayIso, 6), 'manual', 'utilities'),
      bill('bill_demo_internet', 'internet', 'Internet', 7500, 'monthly', D.addDays(todayIso, 18), 'automatic', 'utilities'),
      bill('bill_demo_streaming', 'streaming', 'Streaming', 2299, 'monthly', D.addDays(todayIso, 22), 'automatic', 'lifestyle'),
      bill('bill_demo_car', 'car-insurance', 'Car insurance', 60000, 'yearly', D.addDays(todayIso, 67), 'automatic', 'insurance')
    ];
    s.everyday = [
      everyday('ev_demo_groceries', 'groceries', 'Groceries', 25000),
      everyday('ev_demo_fuel', 'transport', 'Fuel and transport', 8000)
    ];
    return s;
  }

  BR.demo = { state: state };
})(window.BR);