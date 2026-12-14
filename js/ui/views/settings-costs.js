/* Dosta — Settings → Hours of work (DESIGN.md 3.7). Optional hourly pay after tax. */
(function (BR) {
  'use strict';

  var h = BR.dom.h, t = BR.t, C = BR.components;

  function section(state) {
    if (!state.incomes || !state.incomes.length) return null;
    var rate = state.settings.hourlyRateCents;
    var input = C.moneyInput('set-hourly', typeof rate === 'number' && rate > 0 ? rate : null);
    var err = C.errorEl('set-hourly-error');

    function save(cents, message) {
      BR.store.update(function (d) { d.settings.hourlyRateCents = cents; }, { label: 'hourlyRate' });
      BR.dom.toast(message, { label: t('common.undo'), onClick: function () { BR.store.undo(); } });
    }

    var form = h('form', {
      class: 'stack-form', novalidate: true,
      onsubmit: function (e) {
        e.preventDefault();
        C.clearError(input, err);
        var raw = input.value.trim();
        if (!raw) { save(null, t('costs.cleared')); return; }
        var r = BR.money.parse(raw);
        if (!r.ok) { C.showError(input, err, r.message); return; }
        if (r.cents <= 0) { C.showError(input, err, t('costs.zero')); return; }
        save(r.cents, t('costs.saved'));
      }
    },
      C.field({ id: 'set-hourly', label: t('costs.label'), hint: t('costs.hint'), input: input, errorEl: err }),
      h('div', { class: 'button-row' },
        h('button', { type: 'submit', id: 'btn-save-hourly', class: 'btn btn-secondary', text: t('costs.save') })));

    return h('section', { class: 'section', 'aria-labelledby': 'set-hours-title' },
      h('h2', { id: 'set-hours-title', class: 'section-title', text: t('costs.title') }),
      h('p', { text: t('costs.text') }),
      form);
  }

  BR.settingsExtras = BR.settingsExtras || [];
  BR.settingsExtras.push(section);
})(window.BR);