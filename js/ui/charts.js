/* Dosta — SVG charts: the Look ahead chart and the Today horizon strip (DESIGN.md 6.7).
   Hand-built SVG, no libraries. Every chart has a text or table equivalent. */
(function (BR) {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var t = BR.t, C = BR.components, D = BR.dates, h = BR.dom.h;
  var monthFormatters = {};
  var counter = 0;

  function append(el, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) { child.forEach(function (c) { append(el, c); }); return; }
    if (typeof child === 'string') el.appendChild(document.createTextNode(child));
    else el.appendChild(child);
  }

  function s(tag, attrs) {
    var el = document.createElementNS(NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (attrs[key] !== null && attrs[key] !== undefined) el.setAttribute(key, String(attrs[key]));
      });
    }
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }

  function cap(text) { return text.charAt(0).toUpperCase() + text.slice(1); }

  // A date, with the year added when it isn't this year.
  function dateLabel(iso, style) {
    var text = C.date(iso, style);
    return iso.slice(0, 4) !== D.today().slice(0, 4) ? text + ' ' + iso.slice(0, 4) : text;
  }

  // Projected balance just before each payday if the plan is followed
  // (everyday budget plus any free money). Index 0 = before the next payday.
  // When free money is negative, it isn't added back, so the dips show.
  function projection(p, state) {
    if (!p.ok || p.mode !== 'balance') return [];
    var R = state.settings.bufferCents || 0;
    var free = Math.max(p.freePerPeriodExact, 0);
    var points = [];
    for (var k = 0; k < p.cumulativeCents.length; k++) {
      points.push({
        index: k,
        date: k === 0 ? p.nextPayday : p.periods[k - 1].end,
        cents: R + p.cumulativeCents[k] - (p.weight + k) * free
      });
    }
    return points;
  }

  function lowestPoint(points) {
    var best = null;
    points.forEach(function (pt, i) {
      if (!best || pt.cents < best.cents - 1e-6) best = { index: i, date: pt.date, cents: pt.cents };
    });
    return best;
  }

  function firstBelow(points, buffer) {
    for (var i = 0; i < points.length; i++) {
      if (points[i].cents < buffer - 0.5) return points[i];
    }
    return null;
  }

  function overviewSummary(p, state) {
    var points = projection(p, state);
    if (!points.length) return t('ahead.summary.planOnly');
    var R = state.settings.bufferCents || 0;
    var low = lowestPoint(points);
    var first = firstBelow(points, R);
    var buffer = C.money(R, { whole: true });
    var amount = C.money(low.cents, { whole: true });
    if (!first) return t('ahead.summary.ok', { buffer: buffer, date: dateLabel(low.date, 'long'), amount: amount });
    if (first.index === low.index) return t('ahead.summary.belowOnce', { buffer: buffer, date: dateLabel(low.date, 'long'), amount: amount });
    return t('ahead.summary.below', {
      buffer: buffer, first: dateLabel(first.date, 'long'), date: dateLabel(low.date, 'long'), amount: amount
    });
  }

  function monthLabel(iso) {
    var loc = BR.i18n.formatLocale();
    if (!monthFormatters[loc]) {
      monthFormatters[loc] = new Intl.DateTimeFormat(loc, { month: 'short', timeZone: 'UTC' });
    }
    var p = D.parts(iso);
    return monthFormatters[loc].format(new Date(Date.UTC(p.y, p.m - 1, p.d)));
  }

  function niceTicks(lo, hi) {
    if (hi - lo < 1) hi = lo + 10000;
    var raw = (hi - lo) / 4;
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var norm = raw / mag;
    var step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
    var min = Math.floor(lo / step) * step;
    var max = Math.ceil(hi / step) * step;
    var values = [];
    for (var v = min; v <= max + step / 2; v += step) values.push(Math.round(v));
    return { min: min, max: max, values: values };
  }

  // The Look ahead chart: bars = left over from each pay, line = balance before each payday.
  function forecastChart(p, state, bonusMonths) {
    var periods = p.periods;
    var n = periods.length;
    if (!n) return null;

    var periodWord = cap(C.periodWord(BR.engine.primaryIncome(state).frequency));
    var W = 960, H = 330, left = 84, right = 20, top = 20, bottom = 60;
    var plotW = W - left - right, plotH = H - top - bottom;
    var R = state.settings.bufferCents || 0;
    var points = projection(p, state);

    var values = [0];
    periods.forEach(function (per) { values.push(per.netCents); });
    points.forEach(function (pt) { values.push(pt.cents); });
    if (points.length) values.push(R);
    var scale = niceTicks(Math.min.apply(null, values), Math.max.apply(null, values));

    function y(v) { return top + plotH - (v - scale.min) / (scale.max - scale.min) * plotH; }
    var bw = plotW / n;
    function x(i) { return left + i * bw; }

    counter += 1;
    var titleId = 'chart-title-' + counter;
    var descId = 'chart-desc-' + counter;
    var svg = s('svg', {
      viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img',
      'aria-labelledby': titleId + ' ' + descId
    },
      s('title', { id: titleId }, points.length ? t('ahead.chartTitle') : t('ahead.chartTitlePlanOnly')),
      s('desc', { id: descId }, t('ahead.chart.desc')));

    scale.values.forEach(function (v) {
      svg.appendChild(s('line', { x1: left, x2: W - right, y1: y(v), y2: y(v), class: v === 0 ? 'chart-zero' : 'chart-grid' }));
      svg.appendChild(s('text', { x: left - 10, y: y(v) + 5, class: 'chart-label', 'text-anchor': 'end' },
        C.money(v, { whole: true })));
    });

    periods.forEach(function (per, i) {
      var v = per.netCents;
      var y0 = y(Math.max(v, 0));
      var y1 = y(Math.min(v, 0));
      var label = per.heavy
        ? t('ahead.chart.barHeavy', { period: periodWord, date: C.date(per.start), amount: C.money(-v) })
        : t('ahead.chart.bar', { period: periodWord, date: C.date(per.start), amount: C.money(v) });
      svg.appendChild(s('rect', {
        x: x(i) + bw * 0.18, y: y0, width: Math.max(1, bw * 0.64), height: Math.max(1, y1 - y0), rx: 2,
        class: 'chart-bar' + (per.heavy ? ' chart-bar--heavy' : '')
      }, s('title', {}, label)));
    });

    if (points.length) {
      svg.appendChild(s('line', { x1: left, x2: W - right, y1: y(R), y2: y(R), class: 'chart-buffer' }));
      svg.appendChild(s('polyline', {
        class: 'chart-line',
        points: points.map(function (pt, k) { return x(k).toFixed(1) + ',' + y(pt.cents).toFixed(1); }).join(' ')
      }));
      var low = lowestPoint(points);
      points.forEach(function (pt, k) {
        var isLow = k === low.index;
        svg.appendChild(s('circle', {
          cx: x(k), cy: y(pt.cents), r: isLow ? 6 : 3,
          class: isLow ? 'chart-point chart-point--low' : 'chart-point'
        }, s('title', {}, t('ahead.chart.point', { date: dateLabel(pt.date), amount: C.money(pt.cents) }))));
      });
    }

    // Month names on one line, years underneath; skip a label if there's no room.
    var lastMonth = null, lastYear = null, lastEnd = -Infinity;
    periods.forEach(function (per, i) {
      var key = per.start.slice(0, 7);
      if (key === lastMonth) return;
      lastMonth = key;
      var lx = x(i) + 2;
      if (bonusMonths && bonusMonths.indexOf(key) !== -1) {
        svg.appendChild(s('circle', { cx: lx + 4, cy: H - bottom + 14, r: 4, class: 'chart-bonus' }));
      }
      var month = monthLabel(per.start);
      if (lx < lastEnd) return;
      lastEnd = lx + month.length * 7.5 + 6;
      svg.appendChild(s('text', { x: lx, y: H - bottom + 32, class: 'chart-label' }, month));
      var year = per.start.slice(0, 4);
      if (year !== lastYear) {
        lastYear = year;
        svg.appendChild(s('text', { x: lx, y: H - bottom + 50, class: 'chart-label chart-year' }, year));
      }
    });

    return h('div', { class: 'chart-scroll' }, svg);
  }

  // The small strip on Today: balance just before each payday for the next 13 months.
  function horizonSection(p, state) {
    var points = projection(p, state);
    if (!points.length) return null;
    var R = state.settings.bufferCents || 0;
    var low = lowestPoint(points);
    var first = firstBelow(points, R);
    var vals = points.map(function (pt) { return pt.cents; });
    var maxV = Math.max.apply(null, vals.concat([R, 1]));
    var minV = Math.min.apply(null, vals.concat([0]));
    var W = 640, H = 72, pad = 4;
    var bw = W / points.length;
    function y(v) { return pad + (H - 2 * pad) * (maxV - v) / (maxV - minV); }

    var amount = C.money(low.cents, { whole: true });
    var caption;
    if (!first) caption = t('today.stripCaption', { amount: amount, date: dateLabel(low.date) });
    else if (first.index === low.index) caption = t('today.stripBelowOnce', { date: dateLabel(first.date), amount: amount });
    else caption = t('today.stripBelow', { date: dateLabel(first.date), amount: amount, lowDate: dateLabel(low.date) });

    var svg = s('svg', {
      viewBox: '0 0 ' + W + ' ' + H, class: 'strip', role: 'img',
      'aria-label': caption, preserveAspectRatio: 'none'
    });
    points.forEach(function (pt, i) {
      var v = pt.cents;
      var y0 = y(Math.max(v, 0));
      var y1 = y(Math.min(v, 0));
      var cls = v < 0 ? 'strip-bar strip-bar--short'
        : v < R - 0.5 ? 'strip-bar strip-bar--tight'
        : i === low.index ? 'strip-bar strip-bar--low'
        : 'strip-bar';
      svg.appendChild(s('rect', { x: i * bw + 1, y: y0, width: Math.max(1, bw - 2), height: Math.max(2, y1 - y0), class: cls }));
    });
    if (R > 0) svg.appendChild(s('line', { x1: 0, x2: W, y1: y(R), y2: y(R), class: 'strip-buffer' }));

    return h('section', { class: 'section', 'aria-labelledby': 'strip-title' },
      h('h2', { id: 'strip-title', class: 'section-title', text: t('today.stripTitle') }),
      svg,
      h('p', { class: 'muted strip-caption' }, caption + ' ', h('a', { href: '#/ahead', text: t('today.stripLink') })));
  }

  BR.charts = {
    cap: cap,
    dateLabel: dateLabel,
    projection: projection,
    lowestPoint: lowestPoint,
    firstBelow: firstBelow,
    overviewSummary: overviewSummary,
    monthLabel: monthLabel,
    forecastChart: forecastChart,
    horizonSection: horizonSection
  };
})(window.BR);