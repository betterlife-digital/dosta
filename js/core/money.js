/* Dosta — money helpers (DESIGN.md 3.8).
   Stored amounts are always integer hundredths of the currency unit ("cents"), whatever the currency.
   Typing follows the language: 1,234.50 in English; 1.234,50 or 1 234,50 in much of Europe. */
'use strict';
(function (BR) {
  var MAX_CENTS = 1000000000; // 10,000,000.00
  var EPS = 1e-7;
  var LEADING = /^(?:NZD|AUD|USD|EUR|GBP|CAD|FJD|WST|TOP|PGK|SBD|VUV|XPF|NZ|AU|US|CA|FJ|WS|SI|SB|T)?\s*(?:[$€£¥]|VT|K)?\s*/i;
  var TRAILING = /(?:NZD|AUD|USD|EUR|GBP|CAD|FJD|WST|TOP|PGK|SBD|VUV|XPF|CFP|VT|F|€)$/i;
  var DEFAULTS = {
    empty: 'Enter an amount.',
    negative: 'Amounts can\u2019t be negative.',
    invalid: 'Enter an amount like {example}.',
    tooLarge: 'That amount is too large.'
  };
  var sepCache = {};

  function defaultLocale() {
    return BR.i18n && BR.i18n.formatLocale ? BR.i18n.formatLocale() : 'en-NZ';
  }

  function separators(locale) {
    if (!sepCache[locale]) {
      var group = ',', decimal = '.';
      try {
        new Intl.NumberFormat(locale).formatToParts(12345.6).forEach(function (p) {
          if (p.type === 'group') group = p.value;
          if (p.type === 'decimal') decimal = p.value;
        });
      } catch (e) { /* English marks */ }
      sepCache[locale] = { group: group, decimal: decimal };
    }
    return sepCache[locale];
  }

  function fail(code, locale) {
    var example = '1,234.50';
    try {
      example = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(1234.5);
    } catch (e) { /* keep the English example */ }
    var key = 'money.' + code;
    var message = BR.t ? BR.t(key, { example: example }) : key;
    if (message === key) message = DEFAULTS[code].replace('{example}', example);
    return { ok: false, error: code, message: message };
  }

  // Drops a currency code or sign typed after the number ("99 NZD", "1 500 VT"), and the spaces before it.
  // Found first, then trimmed: a pattern that also matched the spaces would slow down on long runs of them.
  function withoutTrailingCode(s) {
    var found = TRAILING.exec(s);
    return found ? s.slice(0, found.index).trimEnd() : s;
  }

  // "1,234.50", "$1234", "NZ$99.9", "VT 1,500"; in other languages also "1.234,50" or "1 234,50" → { ok, cents }
  // A language's own thousands mark must group exactly three digits: misplaced marks are refused, not guessed.
  function parse(input, locale) {
    locale = locale || defaultLocale();
    if (input === null || input === undefined) return fail('empty', locale);
    var s = String(input).trim();
    if (s === '') return fail('empty', locale);
    if (s.indexOf('-') !== -1 || s.charAt(0) === '(') return fail('negative', locale);
    s = withoutTrailingCode(s.replace(LEADING, ''));

    var sep = separators(locale);
    var decimal = sep.decimal === ',' ? ',' : '.';
    var other = decimal === ',' ? '.' : ',';
    var otherRe = other === '.' ? '\\.' : ',';
    var group = '[\\s\\u00a0\\u202f\'\\u2019' + otherRe + ']'; // marks that may group thousands
    var whole = s, frac = null;

    var at = s.indexOf(decimal);
    if (at !== -1) {
      if (at !== s.lastIndexOf(decimal)) return fail('invalid', locale);
      whole = s.slice(0, at);
      frac = s.slice(at + 1);
    } else if (sep.group !== other) {
      // In this language the other mark isn't a thousands mark, so "12.50" can only be a decimal.
      var m = new RegExp('^(\\d+)' + otherRe + '(\\d{1,2})$').exec(s);
      if (m) { whole = m[1]; frac = m[2]; }
    }

    if (!new RegExp('^(\\d{1,3}(' + group + '\\d{3})+|\\d*)$').test(whole)) return fail('invalid', locale);
    if (frac !== null && !/^\d{1,2}$/.test(frac)) return fail('invalid', locale);
    whole = whole.replace(new RegExp(group, 'g'), '');
    if (!whole && frac === null) return fail('invalid', locale);

    var units = whole ? Number.parseInt(whole, 10) : 0;
    if (units > MAX_CENTS / 100) return fail('tooLarge', locale);
    var cents = units * 100 + (frac ? Number.parseInt((frac + '0').slice(0, 2), 10) : 0);
    if (cents > MAX_CENTS) return fail('tooLarge', locale);
    return { ok: true, cents: cents };
  }

  // Half away from zero, to whole cents.
  function round(x) {
    return x < 0 ? -Math.floor(-x + 0.5 + EPS) : Math.floor(x + 0.5 + EPS);
  }

  // Allowances are rounded down so the app never overstates what's available.
  function floor(x) { return Math.floor(x + EPS); }
  function ceil(x) { return Math.ceil(x - EPS); }
  function floorToUnits(cents) { return Math.floor(cents / 100 + EPS) * 100; }

  // Decimal places a currency normally shows: 2 for NZD, 0 for the vatu and the CFP franc.
  var digitsCache = {};
  function decimals(currency) {
    currency = currency || 'NZD';
    if (digitsCache[currency] == null) {
      var digits = 2;
      try {
        digits = new Intl.NumberFormat('en', { style: 'currency', currency: currency }).resolvedOptions().maximumFractionDigits;
      } catch (e) { digits = 2; }
      digitsCache[currency] = digits;
    }
    return digitsCache[currency];
  }

  var formatters = {};
  function format(cents, opts) {
    opts = opts || {};
    var locale = opts.locale || 'en-NZ';
    var currency = opts.currency || 'NZD';
    var whole = !!opts.whole;
    var key = locale + '|' + currency + '|' + whole;
    if (!formatters[key]) {
      var digits = whole ? 0 : decimals(currency);
      formatters[key] = new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: currency,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
      });
    }
    var units = round(cents) / 100;
    return formatters[key].format(whole ? Math.trunc(units) : units);
  }

  // The value shown in an amount box: "1234.50" in English, "1234,50" where the decimal mark is a comma.
  function toInput(cents, currency, locale) {
    if (cents == null) return '';
    var text = (round(cents) / 100).toFixed(decimals(currency));
    return separators(locale || defaultLocale()).decimal === ',' ? text.replace('.', ',') : text;
  }

  BR.money = {
    MAX_CENTS: MAX_CENTS,
    parse: parse,
    format: format,
    decimals: decimals,
    toInput: toInput,
    separators: separators,
    round: round,
    floor: floor,
    ceil: ceil,
    floorToUnits: floorToUnits
  };
})(window.BR);