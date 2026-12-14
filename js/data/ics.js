/* Dosta — calendar export (.ics, RFC 5545) (DESIGN.md 6.9).
   build() is pure and returns text; download() saves it as a file. */
(function (BR) {
  'use strict';

  var D = BR.dates, S = BR.schedule, Money = BR.money;

  function escapeText(s) {
    return String(s)
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  function octets(ch) {
    var c = ch.codePointAt(0);
    return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }

  // Lines longer than 75 octets are folded: CRLF plus one space, never splitting a character.
  function fold(line) {
    var chars = Array.from(line);
    var parts = [], current = '', size = 0;
    for (var i = 0; i < chars.length; i++) {
      var n = octets(chars[i]);
      if (size + n > 75) {
        parts.push(current);
        current = ' ';
        size = 1;
      }
      current += chars[i];
      size += n;
    }
    parts.push(current);
    return parts.join('\r\n');
  }

  function compact(iso) { return iso.replace(/-/g, ''); }
  function nowStamp() { return new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }

  function isPaid(bill, iso) {
    var st = bill.occurrenceStatus && bill.occurrenceStatus[iso];
    return (typeof st === 'string' ? st : st && st.status) === 'paid';
  }

  // opts: { bills, paydays, remind, amounts, months, stamp }
  function build(state, todayIso, opts) {
    opts = Object.assign({ bills: true, paydays: true, remind: true, amounts: true, months: 12 }, opts || {});
    var t = BR.t;
    var settings = state.settings || {};
    function money(cents) { return Money.format(cents, { locale: BR.i18n ? BR.i18n.formatLocale(settings.locale) : settings.locale, currency: settings.currency }); }
    var end = D.addMonthsClamped(todayIso, opts.months, D.dayOfMonth(todayIso));
    var stamp = opts.stamp || nowStamp();
    var lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dosta//Money planner//EN',
      'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'X-WR-CALNAME:' + escapeText(t('ics.calendarName'))
    ];
    var count = 0;

    function event(uid, iso, summary, description, alarm) {
      lines.push(
        'BEGIN:VEVENT',
        'UID:' + uid + '@dosta.local',
        'DTSTAMP:' + stamp,
        'DTSTART;VALUE=DATE:' + compact(iso),
        'DTEND;VALUE=DATE:' + compact(D.addDays(iso, 1)),
        'SUMMARY:' + escapeText(summary),
        'TRANSP:TRANSPARENT');
      if (description) lines.push('DESCRIPTION:' + escapeText(description));
      if (alarm) {
        // All-day events start at midnight, so -15 hours is 9 am the day before.
        lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + escapeText(alarm), 'TRIGGER:-PT15H', 'END:VALARM');
      }
      lines.push('END:VEVENT');
      count++;
    }

    if (opts.bills) {
      (state.bills || []).forEach(function (bill) {
        S.dates(S.billSpec(bill), todayIso, end).forEach(function (iso) {
          if (isPaid(bill, iso)) return;
          var amount = S.amountOn(bill, iso);
          event(
            bill.id + '-' + compact(iso),
            iso,
            opts.amounts ? t('ics.summaryAmount', { name: bill.name, amount: money(amount) }) : bill.name,
            bill.payment === 'automatic' ? t('ics.automatic') : t('ics.manual'),
            opts.remind ? t('ics.alarm', { name: bill.name }) : null);
        });
      });
    }

    if (opts.paydays) {
      (state.incomes || []).forEach(function (inc) {
        var amount = BR.engine.incomeAmount(inc);
        S.dates(S.incomeSpec(inc), todayIso, end).forEach(function (iso) {
          event(
            inc.id + '-' + compact(iso),
            iso,
            opts.amounts ? t('ics.summaryAmount', { name: inc.name, amount: money(amount) }) : inc.name,
            t('ics.payday'),
            null);
        });
      });
    }

    lines.push('END:VCALENDAR');
    return { text: lines.map(fold).join('\r\n') + '\r\n', count: count };
  }

  function filename(todayIso) { return 'dosta-calendar-' + todayIso + '.ics'; }

  function download(text, name) {
    var url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Phones and tablets may ask "Download this file?" first, so the file stays available for a minute.
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  BR.ics = { build: build, filename: filename, download: download, escapeText: escapeText, fold: fold };
})(window.BR);