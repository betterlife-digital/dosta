/* Dosta — interface text for Look ahead and the Today strip (M3 part 2). */
(function (BR) {
  'use strict';

  Object.assign(BR.strings, {
    'today.paydayNotice': 'It\'s payday. Your plan for this pay is ready.',
    'today.paydayOpen': 'Open the payday plan',
    'today.stripTitle': 'The next 13 months',
    'today.stripCaption': 'Your balance just before each payday. Lowest: about {amount} before payday on {date}.',
    'today.stripLink': 'See the year ahead',

    'ahead.lead': 'Your next 13 months, pay by pay. See tight spots early, while there\'s still time to plan for them.',
    'ahead.sections': 'Look ahead sections',
    'ahead.tab.overview': 'Overview',
    'ahead.tab.table': 'Table',
    'ahead.tab.calendar': 'Calendar',

    'ahead.chartTitle': 'Your balance before each payday',
    'ahead.chartTitlePlanOnly': 'What\'s left from each pay',
    'ahead.chart.desc': 'Bar chart of what\'s left from each pay, with a line for your projected balance. The same numbers are in the Table view.',
    'ahead.chart.bar': '{period} from {date}: {amount} left over',
    'ahead.chart.barHeavy': '{period} from {date}: {amount} more going out than coming in',
    'ahead.chart.point': 'Before payday on {date}: {amount}',
    'ahead.summary.ok': 'Your balance stays above your {buffer} safety buffer all year. It\'s lowest just before payday on {date}: about {amount}.',
    'ahead.summary.planOnly': 'The bars show what\'s left from each pay after bills, everyday spending and savings. Add your balance on the Today screen to see your balance ahead.',
    'ahead.legend.bars': 'Left over from each pay',
    'ahead.legend.heavy': 'Heavy {period}: more goes out than comes in',
    'ahead.legend.line': 'Balance just before payday',
    'ahead.legend.buffer': 'Safety buffer',
    'ahead.legend.bonus': 'Month with a bonus pay',

    'ahead.health.title': 'Over the next 12 months',
    'ahead.health.income': 'Pay in',
    'ahead.health.bills': 'Bills',
    'ahead.health.everyday': 'Everyday spending',
    'ahead.health.goals': 'Savings',
    'ahead.health.left': 'Left over',
    'ahead.health.ok': 'That leaves about {amount} over the year, or {perPay} per {period}.',
    'ahead.health.short': 'Your plan is short by about {amount} over the year, or {perPay} per {period}. The Today screen shows what could help.',

    'ahead.bonus.title': 'Bonus pays',
    'ahead.bonus.one': '{months} has an extra payday. Decide now where that pay goes: a goal, a big bill, or some breathing room.',
    'ahead.bonus.many': '{months} each have an extra payday. Decide now where those pays go: a goal, a big bill, or some breathing room.',

    'ahead.heavy.title': 'Heavy pay periods ahead',
    'ahead.heavy.item.one': '{period} from {date}: {names} comes to more than that pay, by {amount}.',
    'ahead.heavy.item.many': '{period} from {date}: {names} come to more than that pay, by {amount}.',
    'ahead.heavy.everyday': 'everyday spending and savings',
    'ahead.heavy.note': 'The plan is already keeping money aside for these, so they\'re covered as long as you stay on track.',
    'ahead.heavy.none': 'No heavy pay periods in the next 13 months.',

    'ahead.tableCaption': 'Your next 13 months, pay period by pay period',
    'ahead.tableNote': 'Before your next payday on {date}, your balance should be about {amount}.',
    'ahead.periodRange': '{start} to {end}',
    'ahead.heavyTag': 'Heavy',
    'ahead.col.period': 'Pay period',
    'ahead.col.income': 'Pay in',
    'ahead.col.bills': 'Bills',
    'ahead.col.everyday': 'Everyday and savings',
    'ahead.col.left': 'Left over',
    'ahead.col.balance': 'Balance before next payday',

    'ahead.cal.prev': 'Previous month',
    'ahead.cal.next': 'Next month',
    'ahead.cal.payItem': '+ {amount} {name}',
    'ahead.cal.billItem': '{name} {amount}',
    'ahead.cal.total': 'This month: {income} coming in, {bills} in bills.',
    'ahead.cal.empty': 'Nothing due this month.'
  });
})(window.BR);