/* Dosta — Settings → Language (DESIGN.md 9.4). Changing it reloads the app in the new language.
   Hidden while English is the only language. */
(function (BR) {
  'use strict';

  var h = BR.dom.h, t = BR.t, C = BR.components, F = BR.forms, I = BR.i18n;

  function label(l) {
    var text = l.name;
    if (l.english && l.english !== l.name && l.code !== I.PSEUDO) text += ' (' + l.english + ')';
    if (typeof l.completeness === 'number' && l.completeness < 1) {
      text += ' (' + t('language.complete', { percent: Math.floor(l.completeness * 100) }) + ')';
    }
    return text;
  }

  function section() {
    var langs = I.available();
    if (langs.length < 2) return null;
    var current = I.language();
    var select = F.select('set-language', langs.map(function (l) { return { value: l.code, label: label(l) }; }), current);
    var form = h('form', {
      class: 'stack-form', novalidate: true,
      onsubmit: function (e) {
        e.preventDefault();
        if (select.value === current) { BR.dom.toast(t('language.same')); return; }
        I.choose(select.value);
        window.location.reload();
      }
    },
      C.field({ id: 'set-language', label: t('language.label'), input: select }),
      h('div', { class: 'button-row' },
        h('button', { type: 'submit', id: 'btn-save-language', class: 'btn btn-secondary', text: t('language.save') })));
    return h('section', { class: 'section', 'aria-labelledby': 'set-language-title' },
      h('h2', { id: 'set-language-title', class: 'section-title', text: t('language.title') }),
      h('p', { text: t('language.text') }),
      form);
  }

  BR.settingsExtras = BR.settingsExtras || [];
  BR.settingsExtras.push(section);
})(window.BR);