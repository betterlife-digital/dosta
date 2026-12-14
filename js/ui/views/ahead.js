/* Dosta — Look ahead: overview chart, table and calendar (DESIGN.md 4.5). */
(function (BR) {
  'use strict';

  var h = BR.dom.h, t = BR.t, C = BR.components, S = BR.schedule, D = BR.dates, Charts = BR.charts;

  var TABS = [
    { key: 'overview', href: '#/ahead' },
    { key: 'table', href: '#/ahead/table' },
    { key: 'calendar', href: '#/ahead/calendar' }
  ];
  var MAX_MONTHS_AHEAD = 12;
  var calendarOffset = 0;
  var weekdayFormatters = {};

  function periodWord(state) { return C.periodWord(BR.engine.primaryIncome(state).frequency); }

  function listJoin(items) {
    return BR.i18n.list(items);
  }

  function topBillNames(per, count) {
    return per.bills.slice()
      .sort(function (a, b) { return b.amountCents - a.amountCents; })
      .slice(0, count)
      .map(function (b) { return b.name; });
  }

  function subnav(active) {
    return h('nav', { class: 'subnav', 'aria-label': t('ahead.sections') },
      h('ul', {}, TABS.map(function (tab) {
        return h('li', {}, h('a', {
          href: tab.href,
          'aria-current': tab.key === active ? 'page' : null,
          text: t('ahead.tab.' + tab.key)
        }));
      })));
  }

  function section(id, title) {
    return h('section', { class: 'section', 'aria-labelledby': id },
      h('h2', { id: id, class: 'section-title', text: title }));
  }

  // ---------- Overview ----------

  function healthSection(state, today, period) {
    var hh = BR.insights.planHealth(state, today);
    var sec = section('ahead-health', t('ahead.health.title'));
    var rows = [
      ['ahead.health.income', hh.incomeCents],
      ['ahead.health.bills', -hh.billsCents],
      ['ahead.health.everyday', -hh.everydayCents],
      ['ahead.health.goals', -hh.goalsCents]
    ];
    sec.appendChild(h('dl', { class: 'health' },
      rows.map(function (r) { return [h('dt', { text: t(r[0]) }), h('dd', { text: C.money(r[1]) })]; }),
      h('dt', { class: 'health-total', text: t('ahead.health.left') }),
      h('dd', { class: 'health-total', text: C.money(hh.surplusCents) })));
    sec.appendChild(h('p', {
      text: hh.short
        ? t('ahead.health.short', { amount: C.money(-hh.surplusCents), perPay: C.money(-hh.perPayCents), period: period })
        : t('ahead.health.ok', { amount: C.money(hh.surplusCents), perPay: C.money(hh.perPayCents), period: period })
    }));
    return sec;
  }

  function renderOverview(page, state, today, p) {
    var period = periodWord(state);
    var points = Charts.projection(p, state);
    var R = state.settings.bufferCents || 0;
    var bonus = BR.insights.bonusPays(state, today);

    var chartSection = section('ahead-chart', points.length ? t('ahead.chartTitle') : t('ahead.chartTitlePlanOnly'));
    var summary = Charts.overviewSummary(p, state);
    chartSection.appendChild(h('p', { text: summary }));

    var chart = Charts.forecastChart(p, state, bonus);
    if (chart) chartSection.appendChild(chart);

    var legend = [
      { cls: 'swatch--bar', text: t('ahead.legend.bars') },
      { cls: 'swatch--heavy', text: t('ahead.legend.heavy', { period: period }) }
    ];
    if (points.length) {
      legend.push({ cls: 'swatch--line', text: t('ahead.legend.line') });
      legend.push({ cls: 'swatch--buffer', text: t('ahead.legend.buffer') });
    }
    if (bonus.length) legend.push({ cls: 'swatch--bonus', text: t('ahead.legend.bonus') });
    chartSection.appendChild(h('ul', { class: 'chart-legend' }, legend.map(function (item) {
      return h('li', {}, h('span', { class: 'swatch ' + item.cls, 'aria-hidden': 'true' }), h('span', { text: item.text }));
    })));
    page.appendChild(chartSection);

    page.appendChild(healthSection(state, today, period));

    if (bonus.length) {
      var names = bonus.map(function (key) { return C.date(key + '-01', 'monthYear'); });
      var bonusSection = section('ahead-bonus', t('ahead.bonus.title'));
      bonusSection.appendChild(h('p', { text: BR.tn('ahead.bonus', names.length, { months: listJoin(names) }) }));
      page.appendChild(bonusSection);
    }

    var heavy = p.periods.filter(function (per) { return per.heavy; }).slice(0, 6);
    var heavySection = section('ahead-heavy', t('ahead.heavy.title'));
    if (!heavy.length) {
      heavySection.appendChild(h('p', { class: 'muted', text: t('ahead.heavy.none') }));
    } else {
      heavySection.appendChild(h('ul', { class: 'heavy-list' }, heavy.map(function (per) {
        var names = topBillNames(per, 2);
        return h('li', {
          text: BR.tn('ahead.heavy.item', names.length || 2, {
            period: Charts.cap(period),
            date: C.date(per.start),
            names: names.length ? listJoin(names) : t('ahead.heavy.everyday'),
            amount: C.money(-per.netCents)
          })
        });
      })));
      if (p.mode === 'balance' && p.status === 'onTrack') {
        heavySection.appendChild(h('p', { class: 'muted', text: t('ahead.heavy.note') }));
      }
    }
    page.appendChild(heavySection);
  }

  // ---------- Table ----------

  function renderTable(page, state, today, p) {
    var points = Charts.projection(p, state);
    var hasBalance = points.length > 0;
    if (hasBalance) {
      page.appendChild(h('p', { text: t('ahead.tableNote', { date: C.date(p.nextPayday, 'long'), amount: C.money(points[0].cents) }) }));
    }
    var cols = ['ahead.col.period', 'ahead.col.income', 'ahead.col.bills', 'ahead.col.everyday', 'ahead.col.left'];
    if (hasBalance) cols.push('ahead.col.balance');

    // data-label and the roles: on phones each period shows as a small card (responsive.css).
    var thead = h('thead', { role: 'rowgroup' }, h('tr', { role: 'row' }, cols.map(function (c, i) {
      return h('th', { scope: 'col', role: 'columnheader', class: i > 0 ? 'num' : null, text: t(c) });
    })));
    function cell(col, cls, content, note) {
      return h('td', { role: 'cell', class: cls, 'data-label': t(col) }, content, note || null);
    }
    var tbody = h('tbody', { role: 'rowgroup' }, p.periods.map(function (per, i) {
      var names = topBillNames(per, 3);
      var cells = [
        h('th', { scope: 'row', role: 'rowheader' },
          t('ahead.periodRange', { start: C.date(per.start), end: C.date(D.addDays(per.end, -1)) }),
          per.heavy ? h('span', { class: 'tag tag--heavy', text: t('ahead.heavyTag') }) : null),
        cell('ahead.col.income', 'num', C.money(per.incomeCents)),
        cell('ahead.col.bills', 'num', C.money(per.billsCents),
          names.length ? h('span', { class: 'cell-note', text: names.join(', ') }) : null),
        cell('ahead.col.everyday', 'num', C.money(per.everydayCents + per.goalsCents)),
        cell('ahead.col.left', 'num' + (per.heavy ? ' is-negative' : ''), C.money(per.netCents))
      ];
      if (hasBalance) cells.push(cell('ahead.col.balance', 'num', C.money(points[i + 1].cents)));
      return h('tr', { role: 'row' }, cells);
    }));

    page.appendChild(h('div', { class: 'table-wrap' },
      h('table', { class: 'data-table table-stack ahead-table', role: 'table' },
        h('caption', { class: 'visually-hidden', text: t('ahead.tableCaption') }),
        thead, tbody)));
  }

  // ---------- Calendar ----------

  function weekdayShort(day) {
    var loc = BR.i18n.formatLocale();
    if (!weekdayFormatters[loc]) {
      weekdayFormatters[loc] = new Intl.DateTimeFormat(loc, { weekday: 'short', timeZone: 'UTC' });
    }
    var p = D.parts(D.addDays('2026-11-01', day)); // 1 Nov 2026 was a Sunday
    return weekdayFormatters[loc].format(new Date(Date.UTC(p.y, p.m - 1, p.d)));
  }

  function chipMoney(cents) {
    return C.money(cents, { whole: cents % 100 === 0 });
  }

  function eventItem(ev) {
    return h('li', {
      class: 'cal-event cal-event--' + ev.kind,
      text: ev.kind === 'pay'
        ? t('ahead.cal.payItem', { name: ev.name, amount: chipMoney(ev.amountCents) })
        : t('ahead.cal.billItem', { name: ev.name, amount: chipMoney(ev.amountCents) })
    });
  }

  function renderCalendar(page, state, today) {
    var tp = D.parts(today);
    calendarOffset = Math.max(0, Math.min(MAX_MONTHS_AHEAD, calendarOffset));
    var first = D.addMonthsClamped(D.fromParts(tp.y, tp.m, 1), calendarOffset, 1);
    var nextFirst = D.addMonthsClamped(first, 1, 1);

    var events = {};
    var incomeTotal = 0, billTotal = 0;
    function add(date, ev) { (events[date] = events[date] || []).push(ev); }
    state.incomes.forEach(function (inc) {
      var amount = BR.engine.incomeAmount(inc);
      S.dates(S.incomeSpec(inc), first, nextFirst).forEach(function (d) {
        add(d, { kind: 'pay', name: inc.name, amountCents: amount });
        incomeTotal += amount;
      });
    });
    state.bills.forEach(function (bill) {
      S.dates(S.billSpec(bill), first, nextFirst).forEach(function (d) {
        var amount = S.amountOn(bill, d);
        add(d, { kind: 'bill', name: bill.name, amountCents: amount });
        billTotal += amount;
      });
    });

    // At the first or last month the pressed button is switched off, so focus moves to the other one
    // instead of getting lost (DESIGN.md 8.6).
    function moveMonth(step, otherId) {
      calendarOffset += step;
      BR.router.render({ keepFocus: true });
      var active = document.activeElement;
      if (!active || active === document.body || active.disabled) {
        var other = document.getElementById(otherId);
        if (other) other.focus({ preventScroll: true });
      }
    }

    page.appendChild(h('div', { class: 'cal-nav' },
      h('button', {
        type: 'button', id: 'cal-prev', class: 'btn btn-secondary btn-small', text: t('ahead.cal.prev'),
        disabled: calendarOffset === 0,
        onclick: function () { moveMonth(-1, 'cal-next'); }
      }),
      h('h2', { class: 'cal-title', 'aria-live': 'polite', text: C.date(first, 'monthYear') }),
      h('button', {
        type: 'button', id: 'cal-next', class: 'btn btn-secondary btn-small', text: t('ahead.cal.next'),
        disabled: calendarOffset === MAX_MONTHS_AHEAD,
        onclick: function () { moveMonth(1, 'cal-prev'); }
      })));

    var weekStart = state.settings.weekStartsOn != null ? state.settings.weekStartsOn : 1;
    var lead = (D.weekday(first) - weekStart + 7) % 7;
    var days = D.daysBetween(first, nextFirst);
    var cells = [];
    var i;
    for (i = 0; i < lead; i++) cells.push(null);
    for (i = 0; i < days; i++) cells.push(D.addDays(first, i));
    while (cells.length % 7) cells.push(null);

    var headCells = [];
    for (i = 0; i < 7; i++) headCells.push(h('th', { scope: 'col', text: weekdayShort((weekStart + i) % 7) }));

    var rows = [];
    for (var r = 0; r < cells.length; r += 7) {
      rows.push(h('tr', {}, cells.slice(r, r + 7).map(function (iso) {
        if (!iso) return h('td', { class: 'cal-empty' });
        var evs = events[iso] || [];
        return h('td', { class: 'cal-day' + (iso === today ? ' is-today' : '') },
          h('span', { class: 'cal-date', 'aria-hidden': 'true', text: String(D.parts(iso).d) }),
          h('span', { class: 'visually-hidden', text: C.date(iso, 'long') }),
          evs.length ? h('ul', { class: 'cal-events' }, evs.map(eventItem)) : null);
      })));
    }

    page.appendChild(h('div', { class: 'cal-grid-wrap' },
      h('table', { class: 'calendar' },
        h('caption', { class: 'visually-hidden', text: C.date(first, 'monthYear') }),
        h('thead', {}, h('tr', {}, headCells)),
        h('tbody', {}, rows))));

    var agendaDays = Object.keys(events).sort();
    page.appendChild(h('div', { class: 'cal-agenda' },
      agendaDays.length
        ? agendaDays.map(function (iso) {
            return h('div', { class: 'cal-agenda-day' + (iso === today ? ' is-today' : '') },
              h('h3', { text: C.date(iso, 'long') }),
              h('ul', { class: 'cal-events' }, events[iso].map(eventItem)));
          })
        : h('p', { class: 'muted', text: t('ahead.cal.empty') })));

    page.appendChild(h('p', { class: 'cal-total', text: t('ahead.cal.total', { income: C.money(incomeTotal), bills: C.money(billTotal) }) }));
  }

  // ---------- Route ----------

  function render(root, ctx) {
    var state = ctx.state, today = ctx.today, p = ctx.plan();
    var tab = ctx.param === 'table' || ctx.param === 'calendar' ? ctx.param : 'overview';
    var page = h('div', { class: 'page-wide' },
      h('h1', { text: t('nav.ahead') }),
      h('p', { class: 'lead page-lead', text: t('ahead.lead') }),
      subnav(tab));
    root.appendChild(page);
    if (!p.ok) return;
    if (tab === 'table') renderTable(page, state, today, p);
    else if (tab === 'calendar') renderCalendar(page, state, today);
    else renderOverview(page, state, today, p);
    root.appendChild(BR.exports.section(ctx));
  }

  BR.router.register('ahead', { title: function () { return t('nav.ahead'); }, render: render });
})(window.BR);