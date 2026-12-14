/* Dosta — Settings: backups, password lock, restore, safety copies and plan settings
   (DESIGN.md 4.8, 7.4, 7.5). Other files can add sections by pushing a function onto BR.settingsExtras. */
(function (BR) {
  'use strict';

  var h = BR.dom.h, t = BR.t, C = BR.components, D = BR.dates, B = BR.backup;
  var has = Object.prototype.hasOwnProperty;
  var SNAPSHOT_LABELS = { beforeRestore: 1, beforeDemo: 1, beforeStartOver: 1, beforeWhatIf: 1 };
  BR.settingsExtras = BR.settingsExtras || [];

  function section(id, title) {
    return h('section', { class: 'section', 'aria-labelledby': id },
      h('h2', { id: id, class: 'section-title', text: title }));
  }

  function longDate(iso) {
    var text = C.date(iso, 'long');
    return iso.slice(0, 4) !== D.today().slice(0, 4) ? text + ' ' + iso.slice(0, 4) : text;
  }

  function undoAction() { return { label: t('common.undo'), onClick: function () { BR.store.undo(); } }; }

  // ---------- Backups ----------

  function backupNow(today) {
    var name = B.backupNow(today);
    BR.dom.toast(t('settings.backedUp', { file: name }));
  }

  function openPasswordBackup(today) {
    var pw = h('input', { type: 'password', id: 'backup-password', class: 'input', autocomplete: 'new-password' });
    var pw2 = h('input', { type: 'password', id: 'backup-password-2', class: 'input', autocomplete: 'new-password' });
    var err1 = C.errorEl('backup-password-error');
    var err2 = C.errorEl('backup-password-2-error');
    var busy = false;
    var dlg = BR.dom.dialog({
      title: t('password.title'),
      body: [
        C.notice(t('password.warning'), 'tight'),
        C.field({ id: 'backup-password', label: t('password.label'), hint: t('password.hint'), input: pw, errorEl: err1 }),
        C.field({ id: 'backup-password-2', label: t('password.confirm'), input: pw2, errorEl: err2 })
      ],
      actions: [
        { label: t('common.cancel') },
        {
          label: t('password.save'), primary: true,
          onClick: function (close) {
            if (busy) return false;
            C.clearError(pw, err1);
            C.clearError(pw2, err2);
            if (pw.value.length < 8) { C.showError(pw, err1, t('password.tooShort')); return false; }
            if (pw.value !== pw2.value) { C.showError(pw2, err2, t('password.mismatch')); return false; }
            busy = true;
            var submit = dlg.el.querySelector('button[type="submit"]');
            submit.disabled = true;
            submit.textContent = t('password.working');
            B.encryptedText(BR.store.get(), today, pw.value).then(function (text) {
              var name = B.filename(today, true);
              B.download(text, name);
              BR.store.markBackedUp(today);
              close();
              BR.dom.toast(t('settings.backedUp', { file: name }));
            }, function () {
              busy = false;
              submit.disabled = false;
              submit.textContent = t('password.save');
              C.showError(pw, err1, t('password.failed'));
            });
            return false;
          }
        }
      ]
    });
  }

  // ---------- Restore ----------

  function showRestoreError(code) {
    BR.dom.toast(t('restore.error.' + code));
  }

  function openPreview(info) {
    var s = info.summary;
    BR.dom.dialog({
      title: t('restore.previewTitle'),
      body: [
        h('p', { text: info.exportedAt ? t('restore.previewDate', { date: longDate(info.exportedAt) }) : t('restore.previewUnknownDate') }),
        h('ul', { class: 'restore-summary' }, ['incomes', 'bills', 'everyday', 'goals'].map(function (key) {
          return h('li', { text: t('restore.count.' + key, { n: s[key] }) });
        })),
        h('p', { class: 'muted', text: t('restore.previewNote') })
      ],
      actions: [
        { label: t('common.cancel') },
        {
          label: t('restore.confirm'), primary: true,
          onClick: function () {
            var r = BR.store.restoreFrom(info.data, info.exportedAt);
            if (!r.ok) { showRestoreError('damaged'); return; }
            window.location.hash = '#/today';
            BR.dom.toast(info.exportedAt ? t('restore.done', { date: longDate(info.exportedAt) }) : t('restore.doneNoDate'), undoAction());
          }
        }
      ]
    });
  }

  function openUnlock(info) {
    var pw = h('input', { type: 'password', id: 'restore-password', class: 'input', autocomplete: 'current-password' });
    var err = C.errorEl('restore-password-error');
    var busy = false;
    var dlg = BR.dom.dialog({
      title: t('restore.unlockTitle'),
      body: [C.field({ id: 'restore-password', label: t('restore.unlockLabel'), input: pw, errorEl: err })],
      actions: [
        { label: t('common.cancel') },
        {
          label: t('restore.unlock'), primary: true,
          onClick: function (close) {
            if (busy) return false;
            busy = true;
            C.clearError(pw, err);
            var submit = dlg.el.querySelector('button[type="submit"]');
            submit.disabled = true;
            submit.textContent = t('password.working');
            B.unlock(info, pw.value).then(function (r) {
              busy = false;
              submit.disabled = false;
              submit.textContent = t('restore.unlock');
              if (!r.ok) { C.showError(pw, err, t('restore.error.' + r.error)); return; }
              close();
              openPreview(r);
            });
            return false;
          }
        }
      ]
    });
  }

  function startRestore(file) {
    B.readFile(file).then(function (text) {
      var info = B.inspect(text);
      if (!info.ok) { showRestoreError(info.error); return; }
      if (info.kind === 'encrypted') {
        if (!BR.crypto.available()) { showRestoreError('noCrypto'); return; }
        openUnlock(info);
      } else {
        openPreview(info);
      }
    }, function (e) {
      showRestoreError(e && e.message === 'tooLarge' ? 'tooLarge' : 'unreadable');
    });
  }

  function snapshotLabel(snap) {
    var when = longDate(snap.date) + (snap.time ? ' ' + snap.time : '');
    var tag = snap.label && has.call(SNAPSHOT_LABELS, snap.label)
      ? t('settings.snapshotLabel.' + snap.label)
      : t('settings.snapshotLabel.daily');
    return t('settings.snapshotItem', { date: when, bills: snap.summary.bills, goals: snap.summary.goals }) + ' ' + tag;
  }

  function confirmSnapshot(snap) {
    BR.dom.dialog({
      title: t('restore.snapshotTitle'),
      body: [h('p', { text: t('restore.snapshotText', { date: longDate(snap.date) + (snap.time ? ' ' + snap.time : '') }) })],
      actions: [
        { label: t('common.cancel') },
        {
          label: t('settings.restoreThis'), primary: true,
          onClick: function () {
            var r = BR.store.restoreSnapshotAt(snap.index);
            if (!r.ok) { showRestoreError('damaged'); return; }
            BR.dom.toast(t('restore.done', { date: longDate(snap.date) }), undoAction());
          }
        }
      ]
    });
  }

  // ---------- Start over ----------

  function confirmStartOver(today) {
    var word = t('settings.confirmWord');
    var input = C.confirmInput('confirm-word');
    var err = C.errorEl('confirm-word-error');
    BR.dom.dialog({
      title: t('settings.startOverTitle'),
      body: [
        h('p', { text: t('settings.startOverText') }),
        C.field({ id: 'confirm-word', label: t('settings.confirmLabel', { word: word }), input: input, errorEl: err })
      ],
      actions: [
        { label: t('common.cancel') },
        {
          label: t('settings.startOverButton'), primary: true,
          onClick: function () {
            if (!C.sameWord(input.value, word)) {
              C.showError(input, err, t('settings.confirmError', { word: word }));
              return false;
            }
            BR.store.snapshotNow('beforeStartOver');
            window.location.hash = '#/welcome';
            BR.store.replace(BR.validate.emptyState(today), { label: 'startOver' });
            BR.dom.toast(t('settings.cleared'), {
              label: t('common.undo'),
              onClick: function () { BR.store.undo(); window.location.hash = '#/today'; }
            });
          }
        }
      ]
    });
  }

  // ---------- Page ----------

  function render(root, ctx) {
    var state = ctx.state, today = ctx.today;
    var hasPlan = !!(state.incomes && state.incomes.length);
    var page = h('div', { class: 'page-narrow' },
      h('h1', { text: t('nav.settings') }),
      h('p', { class: 'lead', text: t('settings.lead') }));
    root.appendChild(page);

    if (hasPlan) {
      var s = state.settings;
      var backup = section('set-backup', t('settings.dataTitle'));
      backup.appendChild(h('p', { text: t('settings.dataText') }));
      backup.appendChild(h('p', {
        class: 'muted backup-status',
        text: s.lastBackupAt
          ? t('settings.lastBackup', { date: longDate(s.lastBackupAt), count: s.changesSinceBackup || 0 })
          : t('settings.neverBackedUp')
      }));
      var cryptoOk = BR.crypto.available();
      backup.appendChild(h('div', { class: 'button-row' },
        h('button', { type: 'button', id: 'btn-backup', class: 'btn btn-primary', text: t('settings.backupNow'), onclick: function () { backupNow(today); } }),
        cryptoOk
          ? h('button', { type: 'button', id: 'btn-backup-password', class: 'btn btn-secondary', text: t('settings.backupPassword'), onclick: function () { openPasswordBackup(today); } })
          : null));
      if (!cryptoOk) backup.appendChild(h('p', { class: 'muted', text: t('settings.noCrypto') }));
      page.appendChild(backup);

      if (BR.lockSettings) page.appendChild(BR.lockSettings.section(state, today));
    }

    var restore = section('set-restore', t('settings.restoreTitle'));
    restore.appendChild(h('p', { text: t('settings.restoreText') }));
    // Some phone and tablet file pickers grey out .json files when the type is limited, so touch
    // screens can pick any file. Every file is checked before anything changes (B.inspect).
    var touch = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    var fileInput = h('input', {
      type: 'file', id: 'restore-file', accept: touch ? null : '.json,application/json', hidden: true,
      onchange: function () {
        var file = fileInput.files && fileInput.files[0];
        fileInput.value = '';
        if (file) startRestore(file);
      }
    });
    restore.appendChild(fileInput);
    restore.appendChild(h('button', {
      type: 'button', id: 'btn-choose-backup', class: 'btn btn-secondary', text: t('settings.chooseFile'),
      onclick: function () { fileInput.click(); }
    }));
    page.appendChild(restore);

    var snaps = section('set-snapshots', t('settings.snapshotsTitle'));
    snaps.appendChild(h('p', { text: t('settings.snapshotsText') }));
    var list = BR.store.listSnapshots();
    if (!list.length) {
      snaps.appendChild(h('p', { class: 'muted', text: t('settings.snapshotsEmpty') }));
    } else {
      snaps.appendChild(h('ul', { class: 'snapshot-list' }, list.map(function (snap) {
        return h('li', { class: 'snapshot-item' },
          h('span', { class: 'snapshot-meta', text: snapshotLabel(snap) }),
          h('button', {
            type: 'button', id: 'restore-snapshot-' + snap.index, class: 'btn btn-secondary btn-small',
            text: t('settings.restoreThis'), 'aria-label': t('settings.restoreLabel', { date: longDate(snap.date) }),
            onclick: function () { confirmSnapshot(snap); }
          }));
      })));
    }
    page.appendChild(snaps);

    if (hasPlan) {
      var plan = section('set-plan', t('settings.planTitle'));
      var buffer = C.moneyInput('set-buffer', state.settings.bufferCents);
      var bufferErr = C.errorEl('set-buffer-error');
      plan.appendChild(h('form', {
        class: 'inline-form', novalidate: true,
        onsubmit: function (e) {
          e.preventDefault();
          C.clearError(buffer, bufferErr);
          var r = BR.money.parse(buffer.value);
          if (!r.ok) { C.showError(buffer, bufferErr, r.message); return; }
          BR.store.update(function (d) { d.settings.bufferCents = r.cents; }, { label: 'buffer' });
          BR.dom.toast(t('settings.bufferSaved', { amount: C.money(r.cents) }));
        }
      },
        C.field({ id: 'set-buffer', label: t('settings.buffer'), hint: t('settings.bufferHint'), input: buffer, errorEl: bufferErr }),
        h('button', { type: 'submit', id: 'btn-save-buffer', class: 'btn btn-secondary', text: t('settings.bufferSave') })));
      page.appendChild(plan);
    }

    // Appearance, language and currency are preferences, so they work before there's a plan too.
    BR.settingsExtras.forEach(function (fn) {
      var el = fn(state, today);
      if (el) page.appendChild(el);
    });

    var demo = section('set-demo', t('settings.demoTitle'));
    demo.appendChild(h('p', { text: t('settings.demoText') }));
    demo.appendChild(h('button', {
      type: 'button', id: 'btn-load-demo', class: 'btn btn-secondary', text: t('settings.demoButton'),
      onclick: function () {
        BR.store.snapshotNow('beforeDemo');
        BR.store.replace(BR.demo.state(today), { label: 'demo' });
        BR.dom.toast(t('settings.demoLoaded'), undoAction());
      }
    }));
    page.appendChild(demo);

    if (hasPlan) {
      var over = section('set-start-over', t('settings.startOverTitle'));
      over.appendChild(h('p', { text: t('settings.startOverText') }));
      over.appendChild(h('button', {
        type: 'button', id: 'btn-start-over', class: 'btn btn-danger', text: t('settings.startOverButton'),
        onclick: function () { confirmStartOver(today); }
      }));
      page.appendChild(over);
    }

  }

  BR.router.register('settings', {
    allowWithoutPlan: true,
    title: function () { return t('nav.settings'); },
    render: render
  });
})(window.BR);