/* Dosta — bill templates and support contacts per country (DESIGN.md 9.2–9.3).
   Template names here are the English master; packs translate them as tpl.bill.<key> and tpl.everyday.<key>.
   Contact names and details are data: never translated, and checked by a person before each release. */
(function (BR) {
  'use strict';

  var NZ = {
    lastChecked: '2026-11-06',
    bills: [
      { key: 'rent', name: 'Rent', frequency: 'weekly', category: 'housing', payment: 'automatic' },
      { key: 'mortgage', name: 'Mortgage', frequency: 'fortnightly', category: 'housing', payment: 'automatic' },
      { key: 'rates', name: 'Council rates', frequency: 'quarterly', category: 'housing', payment: 'automatic', nz: true },
      { key: 'power', name: 'Power', frequency: 'monthly', category: 'utilities', payment: 'automatic' },
      { key: 'gas', name: 'Gas', frequency: 'monthly', category: 'utilities', payment: 'automatic' },
      { key: 'water', name: 'Water', frequency: 'quarterly', category: 'utilities', payment: 'manual' },
      { key: 'internet', name: 'Internet', frequency: 'monthly', category: 'utilities', payment: 'automatic' },
      { key: 'mobile', name: 'Mobile', frequency: 'monthly', category: 'utilities', payment: 'automatic' },
      { key: 'contents', name: 'Contents insurance', frequency: 'monthly', category: 'insurance', payment: 'automatic' },
      { key: 'house', name: 'House insurance', frequency: 'monthly', category: 'insurance', payment: 'automatic' },
      { key: 'car-insurance', name: 'Car insurance', frequency: 'monthly', category: 'insurance', payment: 'automatic' },
      { key: 'health', name: 'Health insurance', frequency: 'monthly', category: 'insurance', payment: 'automatic' },
      { key: 'rego', name: 'Vehicle licence (rego)', frequency: 'yearly', category: 'transport', payment: 'manual', nz: true },
      { key: 'wof', name: 'WOF', frequency: 'yearly', category: 'transport', payment: 'manual', nz: true },
      { key: 'car-loan', name: 'Car loan', frequency: 'fortnightly', category: 'debt', payment: 'automatic' },
      { key: 'bnpl', name: 'Buy now, pay later', frequency: 'fortnightly', category: 'debt', payment: 'automatic' },
      { key: 'credit-card', name: 'Credit card repayment', frequency: 'monthly', category: 'debt', payment: 'manual' },
      { key: 'kiwisaver', name: 'KiwiSaver (voluntary)', frequency: 'monthly', category: 'savings', payment: 'automatic', nz: true },
      { key: 'childcare', name: 'Childcare', frequency: 'weekly', category: 'family', payment: 'automatic' },
      { key: 'school', name: 'School fees and donations', frequency: 'yearly', category: 'family', payment: 'manual' },
      { key: 'gym', name: 'Gym', frequency: 'fortnightly', category: 'lifestyle', payment: 'automatic' },
      { key: 'streaming', name: 'Streaming', frequency: 'monthly', category: 'lifestyle', payment: 'automatic' },
      { key: 'pet-insurance', name: 'Pet insurance', frequency: 'monthly', category: 'lifestyle', payment: 'automatic' }
    ],
    everyday: [
      { key: 'groceries', name: 'Groceries' },
      { key: 'transport', name: 'Fuel and transport' },
      { key: 'personal', name: 'Personal and household' },
      { key: 'eating-out', name: 'Eating out and takeaways' },
      { key: 'kids', name: 'Kids' }
    ],
    // lines: kinds are call, text, email, web and chat (a website with live chat).
    support: [
      {
        id: 'moneytalks', name: 'MoneyTalks', url: 'https://www.moneytalks.co.nz',
        lines: [
          { kind: 'call', value: '0800 345 123' },
          { kind: 'text', value: '4029' },
          { kind: 'email', value: 'help@moneytalks.co.nz' },
          { kind: 'chat', value: 'moneytalks.co.nz' }
        ]
      },
      { id: 'sorted', name: 'Sorted', url: 'https://sorted.org.nz', lines: [{ kind: 'web', value: 'sorted.org.nz' }] },
      { id: 'winz', name: 'Work and Income', url: 'https://www.workandincome.govt.nz', lines: [{ kind: 'web', value: 'workandincome.govt.nz' }] },
      { id: 'cab', name: 'Citizens Advice Bureau', url: 'https://www.cab.org.nz', lines: [{ kind: 'web', value: 'cab.org.nz' }] }
    ]
  };

  var generic = {
    lastChecked: null,
    bills: NZ.bills.filter(function (b) { return !b.nz; }),
    everyday: NZ.everyday,
    support: []
  };

  function text(key, english) { return BR.i18n ? BR.i18n.text(key, english) : english; }

  // A copy with template names in the current language.
  function localized(set) {
    return {
      lastChecked: set.lastChecked,
      bills: set.bills.map(function (b) { return Object.assign({}, b, { name: text('tpl.bill.' + b.key, b.name) }); }),
      everyday: set.everyday.map(function (e) { return Object.assign({}, e, { name: text('tpl.everyday.' + e.key, e.name) }); }),
      support: set.support
    };
  }

  BR.templates = {
    NZ: NZ,
    generic: generic,
    forCountry: function (country) { return localized(country === 'NZ' ? NZ : generic); }
  };
})(window.BR);