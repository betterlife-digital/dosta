/* Dosta — the password lock section in Settings (DESIGN.md 7.5). */
(function (BR) {
  'use strict';

  var h = BR.dom.h, t = BR.t, C = BR.components;

  function section(id, title) {
    return h('section', { class: 'section', 'aria-labelledby': id },
      h('h2', { id: id, class: 'section-title', text: title }));
  }

  function setBusy(dlg, busy, label) {
    var submit = dlg.el.querySelector('button[type="submit"]');
    submit.disabled = busy;
    submit.textContent = label;
  }

  function openEnable() {
    var pw = h('input', { type: 'password', id: 'lock-password', class: 'input', autocomplete: 'new-password' });
    var pw2 = h('input', { type: 'password', id: 'lock-password-2', class: 'input', autocomplete: 'new-password' });
    var err1 = C.errorEl('lock-password-error');
    var err2 = C.errorEl('lock-password-2-error');
    var auto = h('input', { type: 'checkbox', id: 'lock-auto', checked: true });
    var busy = false;
    var dlg = BR.dom.dialog({
      title: t('lock.enableTitle'),
      body: [
        C.notice(t('lock.warning'), 'tight'),
        C.field({ id: 'lock-password', label: t('lock.passwordLabel'), hint: t('lock.hint'), input: pw, errorEl: err1 }),
        C.field({ id: 'lock-password-2', label: t('lock.confirmLabel'), input: pw2, errorEl: err2 }),
        C.checkboxRow(auto, t('lock.autoLabel'))
      ],
      actions: [
        { label: t('common.cancel') },
        {
          label: t('lock.enableConfirm'), primary: true,
          onClick: function (close) {
            if (busy) return false;
            C.clearError(pw, err1);
            C.clearError(pw2, err2);
            if (pw.value.length < 8) { C.showError(pw, err1, t('password.tooShort')); return false; }
            if (pw.value !== pw2.value) { C.showError(pw2, err2, t('password.mismatch')); return false; }
            busy = true;
            setBusy(dlg, true, t('password.working'));
            BR.store.enableLock(pw.value).then(function (r) {
              if (!r.ok) {
                busy = false;
                setBusy(dlg, false, t('lock.enableConfirm'));
                C.showError(pw, err1, t('lock.failed'));
                return;
              }
              BR.store.update(function (d) { d.settings.autoLock = auto.checked; }, { silent: true, noUndo: true, label: 'autoLock' });
              close();
              BR.dom.toast(t('lock.turnedOn'));
            });
            return false;
          }
        }
      ]
    });
  }

  function openDisable() {
    var pw = h('input', { type: 'password', id: 'unlock-off-password', class: 'input', autocomplete: 'current-password' });
    var err = C.errorEl('unlock-off-password-error');
    var busy = false;
    var dlg = BR.dom.dialog({
      title: t('lock.disableTitle'),
      body: [
        h('p', { text: t('lock.disableText') }),
        C.field({ id: 'unlock-off-password', label: t('lock.passwordLabel'), input: pw, errorEl: err })
      ],
      actions: [
        { label: t('common.cancel') },
        {
          label: t('lock.disableConfirm'), primary: true,
          onClick: function (close) {
            if (busy) return false;
            C.clearError(pw, err);
            busy = true;
            setBusy(dlg, true, t('password.working'));
            BR.store.disableLock(pw.value).then(function (r) {
              if (!r.ok) {
                busy = false;
                setBusy(dlg, false, t('lock.disableConfirm'));
                C.showError(pw, err, t('lock.wrong'));
                return;
              }
              close();
              BR.dom.toast(t('lock.turnedOff'));
            });
            return false;
          }
        }
      ]
    });
  }

  function lockSection(state) {
    var sec = section('set-lock', t('lock.settingsTitle'));
    if (!BR.crypto.available()) {
      sec.appendChild(h('p', { class: 'muted', text: t('lock.noCrypto') }));
      return sec;
    }
    if (!BR.store.isProtected()) {
      sec.appendChild(h('p', { text: t('lock.offText') }));
      sec.appendChild(h('button', {
        type: 'button', id: 'btn-lock-on', class: 'btn btn-secondary', text: t('lock.turnOn'),
        onclick: function () { openEnable(); }
      }));
      return sec;
    }
    sec.appendChild(h('p', { text: t('lock.onText') }));
    var auto = h('input', {
      type: 'checkbox', id: 'set-autolock', checked: !!state.settings.autoLock,
      onchange: function (e) {
        var on = e.target.checked;
        BR.store.update(function (d) { d.settings.autoLock = on; }, { silent: true, noUndo: true, label: 'autoLock' });
      }
    });
    sec.appendChild(C.checkboxRow(auto, t('lock.autoLabel')));
    sec.appendChild(h('div', { class: 'button-row' },
      h('button', {
        type: 'button', id: 'btn-lock-now', class: 'btn btn-primary', text: t('lock.lockNow'),
        onclick: function () { BR.app.lockNow(); }
      }),
      h('button', {
        type: 'button', id: 'btn-lock-off', class: 'btn btn-secondary', text: t('lock.turnOff'),
        onclick: function () { openDisable(); }
      })));
    sec.appendChild(h('p', { class: 'muted', text: t('lock.backupNote') }));
    return sec;
  }

  BR.lockSettings = { section: lockSection };
})(window.BR);