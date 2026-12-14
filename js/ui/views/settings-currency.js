/* Dosta — Settings → Currency (DESIGN.md 8.4). Changes how amounts look, never their values. */
(function (BR) {
  'use strict';

  var h = BR.dom.h, t = BR.t, C = BR.components, F = BR.forms, Money = BR.money;

  function find(code) { return BR.currencies.filter(function (c) { return c.code === code; })[0] || null; }
  function label(code) { return find(code) ? t('currency.name.' + code) + ' (' + code + ')' : code; }

  function section(state) {
    var current = state.settings.currency || 'NZD';
    var options = BR.currencies.map(function (c) { return { value: c.code, label: label(c.code) }; });
    if (!find(current)) options.push({ value: current, label: current });
    var select = F.select('set-currency', options, current);
    var where = h('p', { class: 'field-note', 'aria-live': 'polite' });
    var example = h('p', { class: 'muted currency-example' });

    function localeFor(code) {
      var c = find(code);
      return c ? c.locale : state.settings.locale;
    }
    function preview() {
      var code = select.value;
      where.textContent = find(code) ? t('currency.usedIn', { places: t('currency.where.' + code) }) : '';
      example.textContent = t('currency.example', {
        example: Money.format(123450, { currency: code, locale: BR.i18n.formatLocale(localeFor(code)) })
      });
    }
    select.addEventListener('change', preview);
    preview();

    var field = C.field({ id: 'set-currency', label: t('currency.label'), input: select });
    field.appendChild(where);

    var form = h('form', {
      class: 'currency-form', novalidate: true,
      onsubmit: function (e) {
        e.preventDefault();
        var code = select.value;
        if (code === current) { BR.dom.toast(t('currency.same')); return; }
        var r = BR.store.update(function (d) {
          d.settings.currency = code;
          d.settings.locale = localeFor(code);
        }, { label: 'currency' });
        if (r && r.ok === false) return;
        BR.dom.toast(t('currency.saved', { name: label(code) }), {
          label: t('common.undo'), onClick: function () { BR.store.undo(); }
        });
      }
    },
      field,
      example,
      h('div', { class: 'button-row' },
        h('button', { type: 'submit', id: 'btn-save-currency', class: 'btn btn-secondary', text: t('currency.save') })));

    return h('section', { class: 'section', 'aria-labelledby': 'set-currency-title' },
      h('h2', { id: 'set-currency-title', class: 'section-title', text: t('currency.title') }),
      h('p', { text: t('currency.text') }),
      form,
      h('p', { class: 'muted', text: t('currency.later') }));
  }

  BR.settingsExtras = BR.settingsExtras || [];
  BR.settingsExtras.push(section);
})(window.BR);