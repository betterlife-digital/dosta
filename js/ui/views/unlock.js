/* Dosta — the unlock screen, shown while the plan is locked (DESIGN.md 7.5). */
(function (BR) {
  'use strict';

  var h = BR.dom.h, icon = BR.dom.icon, t = BR.t, C = BR.components;

  function confirmForget(today) {
    var word = t('settings.confirmWord');
    var input = C.confirmInput('forget-word');
    var err = C.errorEl('forget-word-error');
    BR.dom.dialog({
      title: t('lock.forgetTitle'),
      body: [
        C.notice(t('lock.forgetText'), 'short'),
        C.field({ id: 'forget-word', label: t('settings.confirmLabel', { word: word }), input: input, errorEl: err })
      ],
      actions: [
        { label: t('common.cancel') },
        {
          label: t('lock.forgetButton'), primary: true,
          onClick: function () {
            if (!C.sameWord(input.value, word)) {
              C.showError(input, err, t('settings.confirmError', { word: word }));
              return false;
            }
            window.location.hash = '#/welcome';
            BR.store.forgetLockedPlan(today);
            BR.dom.toast(t('lock.forgotten'));
          }
        }
      ]
    });
  }

  function render(root, ctx) {
    var pw = h('input', {
      type: 'password', id: 'unlock-password', class: 'input',
      autocomplete: 'current-password', 'data-autofocus': true
    });
    var err = C.errorEl('unlock-password-error');
    var button = h('button', { type: 'submit', id: 'btn-unlock', class: 'btn btn-primary', text: t('lock.unlock') });
    var busy = false;

    var form = h('form', {
      class: 'unlock-form', novalidate: true,
      onsubmit: function (e) {
        e.preventDefault();
        if (busy) return;
        C.clearError(pw, err);
        if (!pw.value) { C.showError(pw, err, t('lock.empty')); return; }
        busy = true;
        button.disabled = true;
        button.textContent = t('lock.unlocking');
        BR.store.unlock(pw.value).then(function (r) {
          if (r.ok) return; // the app opens on its own
          busy = false;
          button.disabled = false;
          button.textContent = t('lock.unlock');
          C.showError(pw, err, r.error === 'wrongPassword' ? t('lock.wrong') : t('lock.damaged'));
          pw.select();
        });
      }
    },
      C.field({ id: 'unlock-password', label: t('lock.passwordLabel'), input: pw, errorEl: err }),
      button);

    root.appendChild(h('div', { class: 'unlock' },
      h('div', { class: 'unlock-icon' }, icon('lock')),
      h('h1', { text: t('lock.title') }),
      h('p', { class: 'lead', text: t('lock.lead') }),
      form,
      h('details', { class: 'forgot' },
        h('summary', { text: t('lock.forgotTitle') }),
        h('p', { text: t('lock.forgotText') }),
        h('button', {
          type: 'button', id: 'btn-forget', class: 'btn btn-danger', text: t('lock.forgetButton'),
          onclick: function () { confirmForget(ctx.today); }
        }))));
  }

  BR.router.register('unlock', {
    allowWithoutPlan: true,
    title: function () { return t('lock.pageTitle'); },
    render: render
  });
})(window.BR);