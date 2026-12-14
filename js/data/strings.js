/* Dosta — all interface text (DESIGN.md 9.1). */
(function (BR) {
  'use strict';

  var has = Object.prototype.hasOwnProperty;

  BR.strings = {
    'app.name': 'Dosta',

    'nav.today': 'Today',
    'nav.payday': 'Payday plan',
    'nav.bills': 'Bills & spending',
    'nav.ahead': 'Look ahead',
    'nav.goals': 'Goals',
    'nav.whatif': 'What if',
    'nav.settings': 'Settings',

    'common.cancel': 'Cancel',
    'common.save': 'Save',
    'common.close': 'Close',
    'common.undo': 'Undo',
    'common.and': ' and ',

    'status.onTrack': 'On track',
    'status.tight': 'Tight',
    'status.short': 'Short',

    'period.weekly': 'week',
    'period.fortnightly': 'fortnight',
    'period.fourWeekly': 'four weeks',
    'period.monthly': 'month',

    'days.one': '{n} day',
    'days.many': '{n} days',

    'when.today': 'today',
    'when.yesterday': 'yesterday',
    'when.tomorrow': 'tomorrow',
    'when.on': 'on {date}',

    'freq.weekly': 'Weekly',
    'freq.fortnightly': 'Fortnightly',
    'freq.fourWeekly': 'Every 4 weeks',
    'freq.monthly': 'Monthly',
    'freq.twoMonthly': 'Every 2 months',
    'freq.quarterly': 'Quarterly',
    'freq.sixMonthly': 'Every 6 months',
    'freq.yearly': 'Yearly',
    'freq.once': 'Once',

    'category.housing': 'Housing',
    'category.utilities': 'Utilities',
    'category.insurance': 'Insurance',
    'category.transport': 'Transport',
    'category.debt': 'Loans and debt',
    'category.savings': 'Savings',
    'category.family': 'Family',
    'category.lifestyle': 'Lifestyle',
    'category.other': 'Other',

    'today.noPlan': 'Something in your pay details needs checking.',
    'today.onTrack': 'You can spend {daily} a day until payday on {payday}.',
    'today.tight': 'Keep to {daily} a day until payday on {payday} to cover {cause}.',
    'today.tightGeneric': 'Keep to {daily} a day until payday on {payday} to keep every bill covered.',
    'today.causeBill': '{name} on {date}',
    'today.short': 'Your bills by {date} need {amount} more than you have.',
    'today.shortNoAmount': 'There\'s nothing left for everyday spending before payday on {payday}.',
    'today.planOnly': 'Each {period} you have about {free} free after bills and everyday spending.',
    'today.planOnlyShort': 'Each {period}, your bills and everyday spending come to about {gap} more than your pay.',
    'today.addBalanceHint': 'Add today\'s balance to see how much you can spend each day.',
    'today.addBalance': 'Add your balance',
    'today.summary': '{spending} for the next {days}',
    'today.howWorkedOut': 'How is this worked out?',
    'today.balanceLine': 'Balance {amount} {when}',
    'today.pending': '(plus {amount} pay on its way)',
    'today.updateBalance': 'Update balance',
    'today.iSpent': 'I spent\u2026',
    'today.stale': 'Based on your balance from {date}. Update it for today\'s number.',
    'today.veryStale': 'Your balance is more than two weeks old, so this number is only a rough guide. Update it for today\'s number.',
    'today.confirmPaid': 'Did you pay {name} ({amount}) on {date}?',
    'today.yesPaid': 'Yes, paid',
    'today.notYet': 'Not yet',
    'today.breakdownTitle': 'Where your {amount} is spoken for',
    'today.seg.bills': 'Bills before payday',
    'today.seg.kept': 'Kept for later bills',
    'today.seg.keptBecause': 'Kept for later, mainly {name} on {date}',
    'today.seg.goals': 'Savings this pay',
    'today.seg.buffer': 'Safety buffer',
    'today.seg.spending': 'Spending money',
    'today.seg.earmarked': 'Not counted: {amount} saved for goals in this account.',
    'today.beforeTitle': 'Before payday',
    'today.beforeEmpty': 'No bills before payday on {payday}.',
    'today.markPaid': 'tick when paid',
    'today.automatic': 'automatic',
    'today.manual': 'I pay it',
    'today.overdue': 'Was due {date}',
    'today.incomeBefore': '+ {amount} {name} on {date}',
    'today.heavy.one': 'Heavy {period} from {date}: {names} takes more than that pay. You\'re already keeping {kept} aside for it.',
    'today.heavy.many': 'Heavy {period} from {date}: {names} take more than that pay. You\'re already keeping {kept} aside for it.',
    'today.helpTitle': 'Things that could help',

    'fix.spendLess': 'Spend {amount} less a day until {date}.',
    'fix.pauseGoals': 'Pause your savings goals for now. Your free money per {period} would be {amount}.',
    'fix.moveBill': 'Ask to move {name} from the {from} to the {to} of the month. Your free money per {period} would rise by {amount}.',
    'fix.useBuffer': 'Use some of your safety buffer for now. It\'s there for times like this.',

    'support.title': 'Free, confidential help',

    'explain.title': 'How this is worked out',
    'explain.have': 'You have {amount} ({when}).',
    'explain.afterPaid': 'That\'s after {amount} of bills paid since you last updated your balance.',
    'explain.assumed': 'It also allows {amount} for everyday spending since {date}, because your balance is from then.',
    'explain.income': '+ {amount} more pay arriving before payday',
    'explain.bills': '\u2212 {amount} for bills before payday: {list}',
    'explain.goals': '\u2212 {amount} for savings this pay',
    'explain.buffer': '\u2212 {amount} safety buffer',
    'explain.kept': '\u2212 {amount} kept for the next few weeks, mainly {causes}, which is more than your next pay can cover after everyday spending',
    'explain.causeItem': '{name} ({amount} on {date})',
    'explain.keptGeneric': '\u2212 {amount} kept for bills further ahead',
    'explain.result': '= {amount} to spend over the next {days}, which is {daily} a day.',
    'explain.short': 'Your bills and safety buffer need more than you have before payday, so there\'s nothing left for everyday spending.',

    'balance.title': 'Update your balance',
    'balance.label': 'Your balance right now',
    'balance.hint': 'The account your bills come out of.',
    'balance.overdrawn': 'This account is overdrawn (below zero)',
    'balance.payQuestion': 'Is today\'s pay ({amount}) already in this balance?',
    'balance.payIn': 'Yes, it\'s in',
    'balance.payNotYet': 'Not yet',
    'balance.saved': 'Balance updated',

    'spend.title': 'Add something you spent',
    'spend.amount': 'How much?',
    'spend.note': 'What was it for? (optional)',
    'spend.zero': 'Enter an amount above zero.',
    'spend.saved': 'Added {amount}',

    'banner.loadProblem': 'Your saved plan couldn\'t be opened. Nothing has been changed or deleted.',
    'banner.restore': 'Restore the latest safety copy',
    'banner.restored': 'Restored your plan from {date}',
    'banner.noSnapshot': 'There\'s no safety copy on this computer yet.',
    'banner.startFresh': 'Start fresh',
    'banner.storage': 'This browser won\'t keep your changes. Back up before closing it.',

    'welcome.pageTitle': 'Welcome',
    'welcome.title': 'Know what\'s really yours to spend.',
    'welcome.lead': 'Enter your pay, your bills and your everyday spending once. Dosta looks 13 months ahead and tells you how much you can spend each day, with every bill covered.',
    'welcome.privacy': 'Everything stays on this computer. This app can\'t connect to the internet.',
    'welcome.demo': 'Try it with example data',


    'settings.demoTitle': 'Example data',
    'settings.demoText': 'Replace your plan with an example, to explore the app. You can undo this straight away.',
    'settings.demoButton': 'Load example data',
    'settings.demoLoaded': 'Example data loaded',
    'settings.startOverTitle': 'Start over',
    'settings.startOverText': 'This removes your pay, bills, spending and balance from this computer.',
    'settings.startOverButton': 'Start over',
    'settings.confirmWord': 'START OVER',
    'settings.confirmLabel': 'Type {word} to confirm',
    'settings.confirmError': 'Type {word} exactly to confirm.',
    'settings.cleared': 'Your plan was cleared.',

    'site.license': 'AGPL-3.0 licence',
  };

  BR.t = function (key, params) {
    var s = has.call(BR.strings, key) ? BR.strings[key] : key;
    return s.replace(/\{(\w+)\}/g, function (match, name) {
      return params && params[name] != null ? String(params[name]) : match;
    });
  };
})(window.BR);
