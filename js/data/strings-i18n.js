/* Dosta — text for languages, the menu in index.html, ordinals, amounts and help contacts. */
(function (BR) {
  'use strict';

  Object.assign(BR.strings, {
    'app.tagline': 'Private money planner',
    'app.pageTitle': '{page}: {app}',
    'nav.main': 'Main',
    'nav.helpInfo': 'Help and info',
    'site.skip': 'Skip to content',
    'theme.group': 'Colours',

    'ordinal.one': '{n}st',
    'ordinal.two': '{n}nd',
    'ordinal.few': '{n}rd',
    'ordinal.other': '{n}th',

    'money.empty': 'Enter an amount.',
    'money.negative': 'Amounts can\u2019t be negative.',
    'money.invalid': 'Enter an amount like {example}.',
    'money.tooLarge': 'That amount is too large.',

    'language.title': 'Language',
    'language.text': 'Choose the language for Dosta. If a translation isn\'t finished, the missing parts show in English.',
    'language.label': 'Language',
    'language.save': 'Use this language',
    'language.same': 'That\'s already your language.',
    'language.complete': '{percent}% translated',
    'language.pseudo': 'Test language (checks layouts)',
    'language.suggest': 'Dosta is also available in {name}.',
    'language.use': 'Use {name}',
    'language.choose': 'Language',
    'language.apply': 'Change language',

    'support.line.call': 'Call {value}',
    'support.line.text': 'Free text {value}',
    'support.line.email': '{value}',
    'support.line.web': '{value}',
    'support.line.chat': '{value} (live chat)',
    'support.desc.moneytalks': 'Free, confidential financial helpline.',
    'support.desc.sorted': 'Free guides and calculators from Te Ara Ahunga Ora Retirement Commission, for budgeting, debt, saving and KiwiSaver.',
    'support.desc.winz': 'Check whether you can get help with essential costs such as food, power, rent or a bond.',
    'support.desc.cab': 'Free, confidential information about your rights, including debt, renting and work.',
    'help.none': 'Free money help services for your country aren\'t listed yet. A local library, council or citizens advice service can usually point you to free, confidential help.',

    'explain.billItem': '{name} {amount} ({date})',
  });
})(window.BR);