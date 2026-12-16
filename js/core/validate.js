/* Dosta — data checks and migrations (DESIGN.md section 5). */
'use strict';
(function (BR) {
  var D = BR.dates, S = BR.schedule, Money = BR.money;
  var CURRENT_SCHEMA = 1;
  var APP_VERSION = '1.0.0';
  var MAX_NAME = 80;
  var MAX_NOTES = 500;
  var LISTS = ['incomes', 'bills', 'everyday', 'goals', 'spends', 'scenarios'];
  var has = Object.prototype.hasOwnProperty;

  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  function defaultSettings() {
    return {
      locale: 'en-NZ',
      currency: 'NZD',
      country: 'NZ',
      bufferCents: 10000,
      horizonMonths: 13,
      hourlyRateCents: null,
      weekStartsOn: 1,
      theme: 'system',
      textSize: 'normal',
      lastBackupAt: null,
      changesSinceBackup: 0
    };
  }

  function emptyState(todayIso) {
    return {
      schema: CURRENT_SCHEMA,
      appVersion: APP_VERSION,
      createdAt: todayIso,
      settings: defaultSettings(),
      incomes: [],
      balance: null,
      bills: [],
      everyday: [],
      goals: [],
      spends: [],
      paydayChecks: {},
      scenarios: []
    };
  }

  // Each migration takes version n and returns version n + 1.
  var MIGRATIONS = {
    0: function (d) {
      d.settings = d.settings || {};
      if (d.settings.changesSinceBackup == null) d.settings.changesSinceBackup = 0;
      d.spends = Array.isArray(d.spends) ? d.spends : [];
      d.scenarios = Array.isArray(d.scenarios) ? d.scenarios : [];
      d.paydayChecks = d.paydayChecks && typeof d.paydayChecks === 'object' ? d.paydayChecks : {};
      d.schema = 1;
      return d;
    }
  };

  function migrate(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, error: 'notData' };
    var d = clone(data);
    var from = typeof d.schema === 'number' ? d.schema : 0;
    if (from > CURRENT_SCHEMA) return { ok: false, error: 'newerVersion', schema: from };
    var v = from;
    while (v < CURRENT_SCHEMA) {
      if (!has.call(MIGRATIONS, v)) return { ok: false, error: 'noMigration', schema: v };
      d = MIGRATIONS[v](d);
      if (d.schema !== v + 1) return { ok: false, error: 'brokenMigration', schema: v };
      v = d.schema;
    }
    return { ok: true, data: d, migratedFrom: from === CURRENT_SCHEMA ? null : from };
  }

  // Fill in missing parts without dropping unknown fields.
  function normalize(data) {
    var d = clone(data);
    d.settings = Object.assign(defaultSettings(), d.settings || {});
    LISTS.forEach(function (key) { if (!Array.isArray(d[key])) d[key] = []; });
    if (!d.paydayChecks || typeof d.paydayChecks !== 'object') d.paydayChecks = {};
    if (d.balance === undefined) d.balance = null;
    if (!d.appVersion) d.appVersion = APP_VERSION;
    return d;
  }

  function check(d) {
    var errors = [];
    var ids = {};

    function err(path, problem) { errors.push({ path: path, problem: problem }); }
    function isCents(v, allowNegative) {
      return typeof v === 'number' && Number.isFinite(v) && Math.floor(v) === v &&
        (allowNegative || v >= 0) && Math.abs(v) <= Money.MAX_CENTS;
    }
    function isText(v, max) { return typeof v === 'string' && v.length <= max; }
    function isFreq(v) { return typeof v === 'string' && has.call(S.FREQUENCIES, v); }
    function optDate(v) { return v == null || D.isValid(v); }
    function oneOf(v, list) { return list.indexOf(v) !== -1; }
    function isDay(v) { return v == null || (v >= 1 && v <= 31 && Math.floor(v) === v); }
    function checkId(path, v) {
      if (typeof v !== 'string' || !v) err(path + '.id', 'missing');
      else if (has.call(ids, v)) err(path + '.id', 'duplicate');
      else ids[v] = true;
    }

    if (!d || typeof d !== 'object') return { ok: false, errors: [{ path: '', problem: 'not data' }] };
    if (d.schema !== CURRENT_SCHEMA) err('schema', 'unsupported version');
    LISTS.forEach(function (key) { if (!Array.isArray(d[key])) err(key, 'not a list'); });
    if (!d.settings || typeof d.settings !== 'object') err('settings', 'missing');
    if (errors.length) return { ok: false, errors: errors };

    var s = d.settings;
    if (!isCents(s.bufferCents)) err('settings.bufferCents', 'invalid');
    if (!(s.horizonMonths >= 1 && s.horizonMonths <= 36 && Math.floor(s.horizonMonths) === s.horizonMonths)) {
      err('settings.horizonMonths', 'invalid');
    }
    if (typeof s.currency !== 'string' || !/^[A-Z]{3}$/.test(s.currency)) err('settings.currency', 'invalid');
    if (typeof s.locale !== 'string' || !s.locale) err('settings.locale', 'invalid');
    if (s.hourlyRateCents != null && !(isCents(s.hourlyRateCents) && s.hourlyRateCents > 0)) err('settings.hourlyRateCents', 'invalid');

    var primaries = 0;
    d.incomes.forEach(function (x, i) {
      var p = 'incomes[' + i + ']';
      checkId(p, x.id);
      if (!isText(x.name, MAX_NAME)) err(p + '.name', 'invalid');
      if (!isCents(x.amountCents)) err(p + '.amountCents', 'invalid');
      if (!isFreq(x.frequency)) err(p + '.frequency', 'unknown');
      if (!D.isValid(x.nextDate)) err(p + '.nextDate', 'invalid');
      if (!isDay(x.anchorDay)) err(p + '.anchorDay', 'invalid');
      if (x.planningAmountCents != null && !isCents(x.planningAmountCents)) err(p + '.planningAmountCents', 'invalid');
      if (!optDate(x.endsOn)) err(p + '.endsOn', 'invalid');
      if (x.gapWeeks != null && [0, 2, 4, 8, 12].indexOf(x.gapWeeks) === -1) err(p + '.gapWeeks', 'invalid');
      if (x.isPrimary) primaries++;
    });
    if (primaries > 1) err('incomes', 'more than one main income');

    d.bills.forEach(function (x, i) {
      var p = 'bills[' + i + ']';
      checkId(p, x.id);
      if (!isText(x.name, MAX_NAME)) err(p + '.name', 'invalid');
      if (!isCents(x.amountCents)) err(p + '.amountCents', 'invalid');
      if (!isFreq(x.frequency)) err(p + '.frequency', 'unknown');
      if (!D.isValid(x.nextDue)) err(p + '.nextDue', 'invalid');
      if (!isDay(x.anchorDay)) err(p + '.anchorDay', 'invalid');
      if (!optDate(x.endsOn)) err(p + '.endsOn', 'invalid');
      if (x.paymentsLeft != null && !(x.paymentsLeft >= 1 && Math.floor(x.paymentsLeft) === x.paymentsLeft)) {
        err(p + '.paymentsLeft', 'invalid');
      }
      if (!oneOf(x.payment, ['automatic', 'manual'])) err(p + '.payment', 'invalid');
      if (x.monthlyAmountsCents != null && !(Array.isArray(x.monthlyAmountsCents) &&
          x.monthlyAmountsCents.length === 12 &&
          x.monthlyAmountsCents.every(function (c) { return isCents(c); }))) {
        err(p + '.monthlyAmountsCents', 'invalid');
      }
      if (x.priceHistory != null && !Array.isArray(x.priceHistory)) err(p + '.priceHistory', 'invalid');
      if (x.notes != null && !isText(x.notes, MAX_NOTES)) err(p + '.notes', 'too long');
      if (x.occurrenceStatus != null && typeof x.occurrenceStatus !== 'object') err(p + '.occurrenceStatus', 'invalid');
    });

    d.everyday.forEach(function (x, i) {
      var p = 'everyday[' + i + ']';
      checkId(p, x.id);
      if (!isText(x.name, MAX_NAME)) err(p + '.name', 'invalid');
      if (!isCents(x.amountCents)) err(p + '.amountCents', 'invalid');
      if (!isFreq(x.frequency) || x.frequency === 'once') err(p + '.frequency', 'invalid');
    });

    d.goals.forEach(function (x, i) {
      var p = 'goals[' + i + ']';
      checkId(p, x.id);
      if (!isText(x.name, MAX_NAME)) err(p + '.name', 'invalid');
      if (x.targetCents != null && !isCents(x.targetCents)) err(p + '.targetCents', 'invalid');
      if (!isCents(x.savedCents || 0)) err(p + '.savedCents', 'invalid');
      if (!oneOf(x.mode, ['perPay', 'byDate'])) err(p + '.mode', 'invalid');
      if (x.perPayCents != null && !isCents(x.perPayCents)) err(p + '.perPayCents', 'invalid');
      if (!optDate(x.targetDate)) err(p + '.targetDate', 'invalid');
      if (x.mode === 'byDate' && (x.targetCents == null || !x.targetDate)) err(p, 'a goal by date needs a target and a date');
      if (!oneOf(x.keptIn, ['thisAccount', 'elsewhere'])) err(p + '.keptIn', 'invalid');
    });

    if (d.balance != null) {
      if (!isCents(d.balance.amountCents, true)) err('balance.amountCents', 'invalid');
      if (!D.isValid(d.balance.asOf)) err('balance.asOf', 'invalid');
      if (d.balance.pendingPayCents != null && !isCents(d.balance.pendingPayCents)) err('balance.pendingPayCents', 'invalid');
    }

    d.spends.forEach(function (x, i) {
      var p = 'spends[' + i + ']';
      if (!D.isValid(x.date)) err(p + '.date', 'invalid');
      if (!isCents(x.amountCents)) err(p + '.amountCents', 'invalid');
      if (x.note != null && !isText(x.note, MAX_NAME)) err(p + '.note', 'too long');
    });

    return { ok: errors.length === 0, errors: errors };
  }

  // Use for anything loaded from storage or a backup file.
  function prepare(data) {
    var migrated = migrate(data);
    if (!migrated.ok) return migrated;
    var normalized = normalize(migrated.data);
    var result = check(normalized);
    if (!result.ok) return { ok: false, error: 'invalid', errors: result.errors };
    return { ok: true, data: normalized, migratedFrom: migrated.migratedFrom };
  }

  BR.validate = {
    CURRENT_SCHEMA: CURRENT_SCHEMA,
    APP_VERSION: APP_VERSION,
    defaultSettings: defaultSettings,
    emptyState: emptyState,
    migrate: migrate,
    normalize: normalize,
    check: check,
    prepare: prepare
  };
})(window.BR);
