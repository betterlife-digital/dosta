/* Dosta — What if: apply trial changes to a copy of the plan (DESIGN.md 4.7).
   Pure functions: the real plan is never changed here. */
(function (BR) {
  'use strict';

  var D = BR.dates, S = BR.schedule;
  var TYPES = ['removeBill', 'billAmount', 'billDay', 'addBill', 'payAmount', 'everydayAmount', 'pauseGoals', 'essentialsOnly'];

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function find(list, id) {
    for (var i = 0; i < (list || []).length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  // Moves a monthly bill to another day, starting from its next upcoming month.
  function moveBillToDay(bill, day, todayIso) {
    var upcoming = S.dates(S.billSpec(bill), todayIso, D.addMonthsClamped(todayIso, 2, 1))[0] || bill.nextDue;
    var p = D.parts(upcoming);
    var candidate = D.fromParts(p.y, p.m, Math.min(day, D.daysInMonth(p.y, p.m)));
    if (candidate < todayIso) candidate = D.addMonthsClamped(D.fromParts(p.y, p.m, 1), 1, day);
    bill.anchorDay = day;
    bill.nextDue = candidate;
    bill.occurrenceStatus = {};
  }

  // Returns a new plan with the changes applied. Changes to things that no longer exist are skipped.
  function apply(state, changes, todayIso) {
    var s = clone(state);
    (changes || []).forEach(function (c) {
      var item;
      switch (c.type) {
        case 'removeBill':
          s.bills = s.bills.filter(function (b) { return b.id !== c.billId; });
          break;
        case 'billAmount':
          item = find(s.bills, c.billId);
          if (item) { item.amountCents = c.amountCents; item.monthlyAmountsCents = null; }
          break;
        case 'billDay':
          item = find(s.bills, c.billId);
          if (item && item.frequency === 'monthly') moveBillToDay(item, c.day, todayIso);
          break;
        case 'addBill':
          if (c.bill && !find(s.bills, c.bill.id)) s.bills.push(clone(c.bill));
          break;
        case 'payAmount':
          item = find(s.incomes, c.incomeId);
          if (item) {
            if (item.varies) {
              item.planningAmountCents = c.amountCents;
              item.amountCents = Math.max(item.amountCents, c.amountCents);
            } else {
              item.amountCents = c.amountCents;
            }
          }
          break;
        case 'everydayAmount':
          item = find(s.everyday, c.itemId);
          if (item) item.amountCents = c.amountCents;
          break;
        case 'pauseGoals':
          s.goals.forEach(function (g) { g.paused = true; });
          break;
        case 'essentialsOnly':
          s.bills = s.bills.filter(function (b) { return b.essential !== false; });
          break;
        default:
          break;
      }
    });
    return s;
  }

  // A copy where every monthly bill may move, for the "even out" search.
  function withAllMovable(state) {
    var s = clone(state);
    s.bills.forEach(function (b) { if (b.frequency === 'monthly') b.dateCanChange = true; });
    return s;
  }

  BR.whatif = { TYPES: TYPES, apply: apply, withAllMovable: withAllMovable };
})(window.BR);