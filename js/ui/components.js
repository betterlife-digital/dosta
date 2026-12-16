/* Dosta — shared UI pieces. Formatting follows the language and region (DESIGN.md 9.4). */
'use strict';
(function (BR) {
  var h = BR.dom.h, icon = BR.dom.icon, t = BR.t, D = BR.dates, Money = BR.money, I = BR.i18n;

  function settings() {
    var s = BR.store.get();
    return (s && s.settings) || {};
  }

  function money(cents, opts) {
    return Money.format(cents, { locale: I.formatLocale(), currency: settings().currency, whole: !!(opts && opts.whole) });
  }

  function date(iso, style) { return D.format(iso, I.formatLocale(), style || 'short'); }

  function when(iso, today) {
    if (iso === today) return t('when.today');
    if (iso === D.addDays(today, -1)) return t('when.yesterday');
    if (iso === D.addDays(today, 1)) return t('when.tomorrow');
    return t('when.on', { date: date(iso) });
  }

  function plural(n, key) { return BR.tn(key, n); }
  function periodWord(frequency) { return t('period.' + frequency); }
  function ordinal(n) { return I.ordinal(n); }

  var STATUS_ICON = { onTrack: 'ok', tight: 'tight', short: 'short' };
  function status(key) {
    return h('span', { class: 'status status--' + key },
      icon(STATUS_ICON[key] || 'ok'),
      h('span', { text: t('status.' + key) }));
  }

  function errorEl(id) { return h('p', { id: id, class: 'field-error', hidden: true }); }

  // field({ id, label, hint, input, errorEl })
  function field(o) {
    var hintId = o.hint ? o.id + '-hint' : null;
    var described = [hintId, o.errorEl ? o.errorEl.id : null].filter(Boolean).join(' ');
    if (described) o.input.setAttribute('aria-describedby', described);
    return h('div', { class: 'field' },
      h('label', { for: o.id, class: 'field-label', text: o.label }),
      o.hint ? h('p', { id: hintId, class: 'field-hint', text: o.hint }) : null,
      o.input,
      o.errorEl || null);
  }

  function showError(input, el, message) {
    el.textContent = message;
    el.hidden = false;
    input.setAttribute('aria-invalid', 'true');
    input.focus();
  }

  function clearError(input, el) {
    el.textContent = '';
    el.hidden = true;
    input.removeAttribute('aria-invalid');
  }

  // A new password and its confirmation (backups and the lock): shows the problem under the right
  // field and says whether both are fine.
  function newPasswordOk(pw, err1, pw2, err2) {
    clearError(pw, err1);
    clearError(pw2, err2);
    if (pw.value.length < 8) { showError(pw, err1, t('password.tooShort')); return false; }
    if (pw.value !== pw2.value) { showError(pw2, err2, t('password.mismatch')); return false; }
    return true;
  }

  function moneyInput(id, cents) {
    return h('input', {
      type: 'text', id: id, class: 'input input-money',
      inputmode: 'decimal', autocomplete: 'off',
      value: Money.toInput(cents, settings().currency)
    });
  }

  // Typed confirmations such as START OVER match in any letter case and spacing, so a phone keyboard
  // that capitalises only the first letter, or adds a space, still works.
  function sameWord(typed, word) {
    function norm(x) { return String(x || '').trim().replace(/\s+/g, ' ').toLocaleUpperCase(); }
    return norm(typed) === norm(word);
  }

  function confirmInput(id) {
    return h('input', {
      type: 'text', id: id, class: 'input', autocomplete: 'off',
      autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false'
    });
  }

  function checkboxRow(input, label) {
    return h('div', { class: 'check-row' }, input, h('label', { for: input.id, text: label }));
  }

  function radioGroup(name, legend, options, value) {
    var fs = h('fieldset', { class: 'field radio-group' }, h('legend', { class: 'field-label', text: legend }));
    options.forEach(function (o, i) {
      var id = name + '-' + i;
      fs.appendChild(h('div', { class: 'radio-row' },
        h('input', { type: 'radio', name: name, id: id, value: o.value, checked: o.value === value }),
        h('label', { for: id, text: o.label })));
    });
    return {
      el: fs,
      value: function () {
        var checked = fs.querySelector('input:checked');
        return checked ? checked.value : null;
      }
    };
  }

  // kind: undefined (information), 'tight' or 'short'
  function notice(text, kind, actions) {
    return h('div', { class: 'notice' + (kind ? ' notice--' + kind : ''), role: kind === 'short' ? 'alert' : null },
      icon(kind === 'short' ? 'short' : kind === 'tight' ? 'tight' : 'info'),
      h('div', {},
        h('p', { text: text }),
        actions && actions.length ? h('div', { class: 'button-row' }, actions) : null));
  }

  // The headline sentence for a plan (DESIGN.md 3.5).
  function headline(p, state) {
    var primary = BR.engine.primaryIncome(state);
    if (p.mode === 'planOnly') {
      var period = periodWord(primary.frequency);
      if (p.freePerPeriodCents >= 0) {
        return t('today.planOnly', { period: period, free: money(p.freePerPeriodCents, { whole: true }) });
      }
      return t('today.planOnlyShort', { period: period, gap: money(-p.freePerPeriodCents, { whole: true }) });
    }
    var payday = date(p.nextPayday, 'long');
    var daily = money(p.dailyWholeCents, { whole: true });
    if (p.status === 'onTrack') return t('today.onTrack', { daily: daily, payday: payday });
    if (p.status === 'tight') {
      var cause = p.bindingIndex > 0 ? p.tightest.topBills[0] : null;
      if (cause) {
        return t('today.tight', {
          daily: daily, payday: payday,
          cause: t('today.causeBill', { name: cause.name, date: date(cause.date, 'dayMonth') })
        });
      }
      return t('today.tightGeneric', { daily: daily, payday: payday });
    }
    if (p.shortByCents > 0) {
      var by = !p.dayLevel.ok ? p.dayLevel.lowestDate : D.addDays(p.tightest.end, -1);
      return t('today.short', { date: date(by, 'long'), amount: money(p.shortByCents) });
    }
    return t('today.shortNoAmount', { payday: payday });
  }

  // Contact details are data and never translated; only the words around them are (DESIGN.md 9.3).
  function supportLine(line) { return t('support.line.' + line.kind, { value: line.value }); }

  function supportBlock(country) {
    var tpl = BR.templates.forCountry(country);
    if (!tpl.support.length) return null;
    var section = h('section', { class: 'support', 'aria-labelledby': 'support-title' },
      h('h2', { id: 'support-title', class: 'section-title', text: t('support.title') }));
    tpl.support.forEach(function (c) {
      section.appendChild(h('div', { class: 'support-item' },
        h('h3', { text: c.name }),
        h('p', { class: 'muted', text: t('support.desc.' + c.id) }),
        c.lines.length ? h('p', { class: 'support-lines', text: c.lines.map(supportLine).join(' \u00b7 ') }) : null));
    });
    return section;
  }

  BR.components = {
    money: money,
    date: date,
    when: when,
    plural: plural,
    periodWord: periodWord,
    ordinal: ordinal,
    status: status,
    errorEl: errorEl,
    field: field,
    showError: showError,
    clearError: clearError,
    newPasswordOk: newPasswordOk,
    moneyInput: moneyInput,
    checkboxRow: checkboxRow,
    sameWord: sameWord,
    confirmInput: confirmInput,
    radioGroup: radioGroup,
    notice: notice,
    headline: headline,
    supportLine: supportLine,
    supportBlock: supportBlock
  };
})(window.BR);