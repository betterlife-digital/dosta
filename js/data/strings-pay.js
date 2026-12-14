/* Dosta — text for pay that ends (fixed-term work). */
(function (BR) {
  'use strict';

  Object.assign(BR.strings, {
    'income.ends': 'Does it end?',
    'income.ends.never': 'No, it keeps going',
    'income.ends.date': 'Yes, on a date',
    'income.ends.count': 'Yes, after a number of pays',
    'income.endsOn': 'Ends on',
    'income.endsOnHint': 'The last day of the job or contract.',
    'income.paysLeft': 'Pays left, including the next one',
    'income.lastPay': 'Last payday: {date}.',
    'income.gap': 'After it ends, keep my bills covered for',
    'income.gapHint': 'Your daily number sets a little aside now for the weeks with no pay.',
    'income.gapNone': 'No extra cover (just show how long money lasts)',
    'income.gapWeeks': '{n} weeks',

    'pay.until': 'Last pay {date}',
    'pay.ended': 'Ended',

    'payEnd.coming': 'Your main pay is ending. Your last payday is {date}.',
    'payEnd.ended': 'Your main pay has ended. Your last payday was {date}.',
    'payEnd.runway': 'After that, the money you\'ve kept covers your bills and everyday spending until about {date}.',
    'payEnd.runwayPast': 'After that, the money you\'ve kept covers your bills and everyday spending past {date}.',
    'payEnd.runwayNone': 'Nothing is set aside yet for the time after it.',
    'payEnd.gapOn': 'Your daily number is setting money aside to keep your bills covered for {n} weeks after it ends.',
    'payEnd.gapOff': 'To set money aside for a gap between jobs, edit your pay.',
    'payEnd.addNew': 'When you have new pay, add it and make it your main pay.',
    'payEnd.editPay': 'Edit pay'
  });
})(window.BR);