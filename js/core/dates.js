/* Dosta — date-only helpers (DESIGN.md 6.6).
   Dates are 'YYYY-MM-DD' strings. Arithmetic uses whole UTC days,
   so daylight-saving changes can never shift a date. */
(function (BR) {
  'use strict';

  var DAY_MS = 86400000;
  var ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
  var has = Object.prototype.hasOwnProperty;

  function pad(n, width) {
    var s = String(n);
    while (s.length < (width || 2)) s = '0' + s;
    return s;
  }

  function parts(iso) {
    var m = ISO.exec(iso);
    if (!m) throw new Error('Invalid date: ' + iso);
    return { y: +m[1], m: +m[2], d: +m[3] };
  }

  function isLeapYear(y) {
    return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  }

  function daysInMonth(y, m) {
    return [31, isLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  }

  function isValid(iso) {
    if (typeof iso !== 'string' || !ISO.test(iso)) return false;
    var p = parts(iso);
    return p.m >= 1 && p.m <= 12 && p.d >= 1 && p.d <= daysInMonth(p.y, p.m);
  }

  function fromParts(y, m, d) {
    return pad(y, 4) + '-' + pad(m) + '-' + pad(d);
  }

  function toDayNumber(iso) {
    var p = parts(iso);
    return Math.round(Date.UTC(p.y, p.m - 1, p.d) / DAY_MS);
  }

  function fromDayNumber(n) {
    var dt = new Date(n * DAY_MS);
    return fromParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }

  // The local calendar date on this computer.
  function today(now) {
    var t = now || new Date();
    return fromParts(t.getFullYear(), t.getMonth() + 1, t.getDate());
  }

  function addDays(iso, n) { return fromDayNumber(toDayNumber(iso) + n); }
  function daysBetween(a, b) { return toDayNumber(b) - toDayNumber(a); }
  function compare(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
  function dayOfMonth(iso) { return parts(iso).d; }
  function monthKey(iso) { return iso.slice(0, 7); }

  // Months later (or earlier), on the anchor day, clamped to the month's length.
  function addMonthsClamped(iso, months, anchorDay) {
    var p = parts(iso);
    var total = p.y * 12 + (p.m - 1) + months;
    var y = Math.floor(total / 12);
    var m = total - y * 12 + 1;
    return fromParts(y, m, Math.min(anchorDay || p.d, daysInMonth(y, m)));
  }

  function monthsBetween(a, b) {
    var pa = parts(a), pb = parts(b);
    return (pb.y * 12 + pb.m) - (pa.y * 12 + pa.m);
  }

  // 0 = Sunday … 6 = Saturday (1 January 1970 was a Thursday).
  function weekday(iso) {
    return ((((toDayNumber(iso) % 7) + 7) % 7) + 4) % 7;
  }

  var STYLES = {
    short: { weekday: 'short', day: 'numeric', month: 'short' },
    long: { weekday: 'long', day: 'numeric', month: 'long' },
    dayMonth: { day: 'numeric', month: 'short' },
    monthYear: { month: 'long', year: 'numeric' }
  };
  var formatters = {};

  function format(iso, locale, style) {
    var loc = locale || 'en-NZ';
    var st = has.call(STYLES, style) ? style : 'short';
    var key = loc + '|' + st;
    if (!formatters[key]) {
      formatters[key] = new Intl.DateTimeFormat(loc, Object.assign({ timeZone: 'UTC' }, STYLES[st]));
    }
    return formatters[key].format(new Date(toDayNumber(iso) * DAY_MS));
  }

  BR.dates = {
    parts: parts,
    fromParts: fromParts,
    isValid: isValid,
    isLeapYear: isLeapYear,
    daysInMonth: daysInMonth,
    today: today,
    addDays: addDays,
    daysBetween: daysBetween,
    compare: compare,
    dayOfMonth: dayOfMonth,
    monthKey: monthKey,
    addMonthsClamped: addMonthsClamped,
    monthsBetween: monthsBetween,
    weekday: weekday,
    format: format
  };
})(window.BR);
