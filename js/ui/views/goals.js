/* Dosta — Goals (DESIGN.md 4.6). */
(function (BR) {
  'use strict';

  var h = BR.dom.h, t = BR.t, C = BR.components, F = BR.forms, S = BR.schedule, D = BR.dates, Money = BR.money;
  var fullFormatters = {};

  function find(list, id) { return list.filter(function (x) { return x.id === id; })[0] || null; }
  function locale() { return BR.i18n.formatLocale(); }
  function monthYear(iso) { return D.format(iso, locale(), 'monthYear'); }

  function fullDate(iso) {
    var loc = locale();
    if (!fullFormatters[loc]) {
      fullFormatters[loc] = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    }
    var p = D.parts(iso);
    return fullFormatters[loc].format(new Date(Date.UTC(p.y, p.m - 1, p.d)));
  }

  // Paydays from the next one, up to 10 years ahead.
  function paydaysAhead(state, p) {
    var primary = BR.engine.primaryIncome(state);
    return S.dates(S.incomeSpec(primary), p.nextPayday, D.addMonthsClamped(p.nextPayday, 120, 1));
  }

  function goalInfo(goal, gp, p, paydays) {
    var target = goal.targetCents;
    var saved = goal.savedCents || 0;
    var remaining = target == null ? null : Math.max(0, target - saved);
    var perPay = 0;
    if (goal.mode === 'byDate') {
      if (gp) {
        for (var i = 0; i < gp.amounts.length; i++) {
          if (gp.amounts[i] > 0) { perPay = gp.amounts[i]; break; }
        }
      }
    } else {
      perPay = goal.perPayCents || 0;
    }
    var finish = null, tooFar = false;
    if (remaining != null && remaining > 0 && perPay > 0 && !goal.paused) {
      var needed = Math.ceil(remaining / perPay);
      var sequence = gp && !gp.currentDone ? [p.lastPayday].concat(paydays) : paydays;
      if (needed <= sequence.length) finish = sequence[needed - 1];
      else tooFar = true;
    }
    return {
      target: target,
      perPay: perPay,
      finish: finish,
      tooFar: tooFar,
      progress: target ? Math.min(1, saved / target) : null,
      reached: target != null && saved >= target
    };
  }

  function progressBar(fraction, name) {
    var pct = Math.round(fraction * 100);
    var fill = h('span', { class: 'progress-fill' });
    fill.style.width = pct + '%';
    return h('div', {
      class: 'progress', role: 'progressbar',
      'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct),
      'aria-label': t('goals.progressLabel', { name: name, n: pct })
    }, fill);
  }

  function togglePause(goalId) {
    BR.store.update(function (d) {
      var g = find(d.goals, goalId);
      if (g) g.paused = !g.paused;
    }, { label: 'pause' });
  }

  function goalRow(goal, info, period, state, today) {
    var amountText = info.target != null
      ? t('goals.progress', { saved: C.money(goal.savedCents || 0), target: C.money(info.target) })
      : t('goals.savedOnly', { saved: C.money(goal.savedCents || 0) });

    var meta = [];
    if (goal.paused) {
      meta.push(t('goals.paused'));
    } else if (info.reached) {
      meta.push(t('goals.reachedShort'));
    } else {
      if (info.perPay > 0) meta.push(t('goals.perPay', { amount: C.money(info.perPay), period: period }));
      if (goal.mode === 'byDate' && goal.targetDate) {
        meta.push(goal.targetDate <= today ? t('goals.overdue') : t('goals.byDate', { date: fullDate(goal.targetDate) }));
      } else if (info.finish) {
        meta.push(t('goals.finish', { date: monthYear(info.finish) }));
      } else if (info.tooFar) {
        meta.push(t('goals.tooFar'));
      }
    }
    meta.push(t('goals.kept.' + goal.keptIn));

    return h('li', { class: 'goal-row' + (goal.paused ? ' is-paused' : '') },
      h('div', { class: 'goal-top' },
        h('button', {
          type: 'button', id: 'edit-goal-' + goal.id, class: 'btn-link goal-name', text: goal.name,
          'aria-label': t('goals.editLabel', { name: goal.name }),
          onclick: function () { openGoalDialog(goal, state, today); }
        }),
        h('span', { class: 'goal-amount', text: amountText })),
      info.progress != null ? progressBar(info.progress, goal.name) : null,
      h('p', { class: 'goal-meta', text: meta.join(' \u00b7 ') }),
      info.reached && !goal.paused ? h('p', { class: 'muted', text: t('goals.reached') }) : null,
      h('div', { class: 'goal-actions' },
        h('button', {
          type: 'button', id: 'pause-goal-' + goal.id, class: 'btn btn-secondary btn-small',
          text: goal.paused ? t('goals.resume') : t('goals.pause'),
          onclick: function () { togglePause(goal.id); }
        })));
  }

  function field(id, label, input, hint) {
    var error = C.errorEl(id + '-error');
    return { input: input, error: error, el: C.field({ id: id, label: label, hint: hint, input: input, errorEl: error }) };
  }

  function openGoalDialog(goal, state, today) {
    var g = goal || {
      name: state.goals.length ? '' : t('goal.defaultName'),
      mode: 'perPay', keptIn: 'elsewhere', savedCents: 0, paused: false
    };
    var goalId = g.id || BR.store.newId('goal');
    var primary = BR.engine.primaryIncome(state);
    var period = C.periodWord(primary.frequency);

    var name = field('goal-name', t('goal.name'), F.textInput('goal-name', g.name, { maxlength: '80' }));
    var target = field('goal-target', t('goal.target'),
      C.moneyInput('goal-target', g.targetCents != null ? g.targetCents : null), t('goal.targetHint'));
    var saved = field('goal-saved', t('goal.savedSoFar'), C.moneyInput('goal-saved', g.savedCents || 0));
    var mode = C.radioGroup('goal-mode', t('goal.mode'), [
      { value: 'perPay', label: t('goal.mode.perPay') },
      { value: 'byDate', label: t('goal.mode.byDate') }
    ], g.mode || 'perPay');
    var perPay = field('goal-per-pay', t('goal.perPay', { period: period }),
      C.moneyInput('goal-per-pay', g.perPayCents != null ? g.perPayCents : null));
    var date = field('goal-date', t('goal.date'), F.dateInput('goal-date', g.targetDate || ''));
    var kept = C.radioGroup('goal-kept', t('goal.keptIn'), [
      { value: 'elsewhere', label: t('goal.keptIn.elsewhere') },
      { value: 'thisAccount', label: t('goal.keptIn.thisAccount') }
    ], g.keptIn || 'elsewhere');
    var paused = goal ? h('input', { type: 'checkbox', id: 'goal-paused', checked: !!g.paused }) : null;
    var feedback = h('div', { class: 'feedback', 'aria-live': 'polite' });
    var fields = [name, target, saved, perPay, date];

    // strict = true shows errors; false is used for the live feedback.
    function draftGoal(strict) {
      var bad = [];
      function problem(f, message) {
        if (strict) {
          f.error.textContent = message;
          f.error.hidden = false;
          f.input.setAttribute('aria-invalid', 'true');
        }
        bad.push(f);
      }
      if (strict) fields.forEach(function (f) { C.clearError(f.input, f.error); });

      var value = Object.assign({}, g, { id: goalId });
      value.name = name.input.value.trim();
      if (!value.name) problem(name, t('error.nameRequired'));

      var targetText = target.input.value.trim();
      value.targetCents = null;
      if (targetText) {
        var tr = Money.parse(targetText);
        if (!tr.ok) problem(target, tr.message);
        else value.targetCents = tr.cents;
      }

      var savedText = saved.input.value.trim();
      value.savedCents = 0;
      if (savedText) {
        var sr = Money.parse(savedText);
        if (!sr.ok) problem(saved, sr.message);
        else value.savedCents = sr.cents;
      }

      value.mode = mode.value() || 'perPay';
      if (value.mode === 'perPay') {
        var pr = Money.parse(perPay.input.value);
        if (!pr.ok || pr.cents === 0) {
          problem(perPay, pr.ok || !perPay.input.value.trim() ? t('error.perPayNeeded') : pr.message);
        } else {
          value.perPayCents = pr.cents;
        }
        value.targetDate = null;
      } else {
        if (value.targetCents == null) problem(target, t('error.targetNeeded'));
        var dv = date.input.value;
        if (!D.isValid(dv)) problem(date, t('error.date'));
        else if (dv <= today) problem(date, t('error.dateFuture'));
        else value.targetDate = dv;
      }

      value.keptIn = kept.value() || 'elsewhere';
      value.paused = paused ? paused.checked : false;
      return { ok: bad.length === 0, value: value, bad: bad };
    }

    function syncMode() {
      var m = mode.value();
      perPay.el.hidden = m !== 'perPay';
      date.el.hidden = m !== 'byDate';
    }

    function updateFeedback() {
      feedback.textContent = '';
      feedback.className = 'feedback';
      var r = draftGoal(false);
      if (!r.ok) return;
      var others = state.goals.filter(function (x) { return x.id !== goalId; });
      var before = BR.engine.plan(Object.assign({}, state, { goals: others }), today);
      var after = BR.engine.plan(Object.assign({}, state, { goals: others.concat([r.value]) }), today);
      if (!before.ok || !after.ok) return;
      var gp = (after.goalPlans || []).filter(function (x) { return x.goalId === goalId; })[0];
      var info = goalInfo(r.value, gp, after, paydaysAhead(state, after));
      var perPayText = C.money(info.perPay);

      var lines = [];
      if (info.reached) {
        lines.push(t('goal.fb.reached'));
      } else if (r.value.mode === 'byDate') {
        lines.push(t('goal.fb.byDate', { target: C.money(info.target), date: fullDate(r.value.targetDate), perPay: perPayText, period: period }));
      } else if (info.target != null && info.finish) {
        lines.push(t('goal.fb.perPay', { perPay: perPayText, period: period, target: C.money(info.target), date: monthYear(info.finish) }));
      } else if (info.target != null && info.tooFar) {
        lines.push(t('goal.fb.tooFar', { perPay: perPayText, period: period }));
      } else {
        lines.push(t('goal.fb.perPayOpen', { perPay: perPayText, period: period }));
      }
      if (!r.value.paused) {
        lines.push(t('goal.fb.impact', { period: period, before: C.money(before.freePerPeriodCents), after: C.money(after.freePerPeriodCents) }));
        if (after.freePerPeriodCents < 0) {
          lines.push(t('goal.fb.tooMuch'));
          feedback.className = 'feedback feedback--warn';
        }
      }
      lines.forEach(function (line) { feedback.appendChild(h('p', { text: line })); });
    }

    var form = h('div', { class: 'form-fields' },
      name.el, target.el, saved.el, mode.el, perPay.el, date.el, kept.el,
      paused ? C.checkboxRow(paused, t('goal.pausedLabel')) : null,
      feedback);
    form.addEventListener('input', updateFeedback);
    form.addEventListener('change', function () { syncMode(); updateFeedback(); });
    syncMode();
    updateFeedback();

    var dlg;
    var body = [form];
    if (goal) {
      body.push(h('div', { class: 'danger-zone' },
        h('button', {
          type: 'button', class: 'btn btn-danger', text: t('goal.delete'),
          onclick: function () {
            BR.store.removeItem('goals', goal.id);
            dlg.close();
            BR.dom.toast(t('goal.deleted', { name: goal.name }),
              { label: t('common.undo'), onClick: function () { BR.store.undo(); } });
          }
        })));
    }

    dlg = BR.dom.dialog({
      title: goal ? t('goal.editTitle') : t('goal.addTitle'),
      body: body,
      actions: [
        { label: t('common.cancel') },
        {
          label: t('common.save'), primary: true,
          onClick: function () {
            var r = draftGoal(true);
            if (!r.ok) {
              r.bad[0].input.focus();
              return false;
            }
            if (!BR.store.saveItem('goals', r.value).ok) return false;
            BR.dom.toast(t('goal.savedToast', { name: r.value.name }));
          }
        }
      ]
    });
  }

  function render(root, ctx) {
    var state = ctx.state, today = ctx.today, p = ctx.plan();
    var page = h('div', { class: 'page-narrow' },
      h('h1', { text: t('nav.goals') }),
      h('p', { class: 'lead', text: t('goals.lead') }));
    root.appendChild(page);
    if (!p.ok) return;

    var primary = BR.engine.primaryIncome(state);
    var period = C.periodWord(primary.frequency);
    var paydays = paydaysAhead(state, p);
    var byId = {};
    (p.goalPlans || []).forEach(function (gp) { byId[gp.goalId] = gp; });

    var totalPerPay = 0;
    var items = state.goals.map(function (goal) {
      var info = goalInfo(goal, byId[goal.id], p, paydays);
      if (!goal.paused && !info.reached) totalPerPay += info.perPay;
      return { goal: goal, info: info };
    });

    page.appendChild(h('div', { class: 'toolbar' },
      h('p', {
        class: 'totals',
        text: state.goals.length ? t('goals.summary', { amount: C.money(totalPerPay), period: period }) : t('goals.empty')
      }),
      h('button', {
        type: 'button', id: 'btn-add-goal', class: 'btn btn-primary', text: t('goals.add'),
        onclick: function () { openGoalDialog(null, state, today); }
      })));

    if (!items.length) return;
    page.appendChild(h('ul', { class: 'goal-list' }, items.map(function (x) {
      return goalRow(x.goal, x.info, period, state, today);
    })));
  }

  BR.router.register('goals', { title: function () { return t('nav.goals'); }, render: render });
})(window.BR);