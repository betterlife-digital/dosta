/* Dosta — start-up, app-wide banners and auto-lock. */
(function (BR) {
  'use strict';

  var h = BR.dom.h, t = BR.t;
  var AUTO_LOCK_MS = 15 * 60 * 1000;
  var reminderDismissed = false;
  var lastActivity = Date.now();

  // 'first' = never backed up; 'due' = 30 days or 25 changes since the last backup.
  function reminderKind(state) {
    if (!state.incomes || !state.incomes.length) return null;
    var s = state.settings;
    if (!s.lastBackupAt) return 'first';
    var age = BR.dates.daysBetween(s.lastBackupAt, BR.dates.today());
    if (age >= 30 || (s.changesSinceBackup || 0) >= 25) return 'due';
    return null;
  }

  function renderBanners() {
    var el = document.getElementById('banners');
    if (!el) return;
    el.textContent = '';
    if (BR.store.isLocked()) return;
    var info = BR.store.health();

    if (info.loadProblem) {
      el.appendChild(BR.components.notice(t('banner.loadProblem'), 'short', [
        h('button', {
          type: 'button', class: 'btn btn-primary', text: t('banner.restore'),
          onclick: function () {
            var r = BR.store.restoreLatestSnapshot();
            BR.dom.toast(r.ok ? t('banner.restored', { date: BR.components.date(r.date) }) : t('banner.noSnapshot'));
          }
        }),
        h('button', {
          type: 'button', class: 'btn btn-secondary', text: t('banner.startFresh'),
          onclick: function () { BR.store.startFresh(BR.dates.today()); }
        })
      ]));
      return;
    }
    if (!info.storageOk) {
      el.appendChild(BR.components.notice(t('banner.storage'), 'tight'));
      return;
    }

    var hash = window.location.hash || '';
    if (reminderDismissed || hash.indexOf('#/welcome') === 0 || hash.indexOf('#/settings') === 0) return;
    var kind = reminderKind(BR.store.get());
    if (!kind) return;
    el.appendChild(BR.components.notice(t(kind === 'first' ? 'reminder.first' : 'reminder.due'), null, [
      h('button', {
        type: 'button', id: 'btn-reminder-backup', class: 'btn btn-primary', text: t('reminder.backup'),
        onclick: function () {
          var name = BR.backup.backupNow(BR.dates.today());
          BR.dom.toast(t('settings.backedUp', { file: name }));
        }
      }),
      h('button', {
        type: 'button', id: 'btn-reminder-later', class: 'btn btn-secondary', text: t('reminder.later'),
        onclick: function () { reminderDismissed = true; renderBanners(); }
      })
    ]));
  }

  // Closes anything that might show plan details, then locks.
  function lockNow() {
    document.querySelectorAll('dialog').forEach(function (d) {
      if (d.open) d.close();
      if (d.parentNode) d.parentNode.removeChild(d);
    });
    var toasts = document.getElementById('toasts');
    if (toasts) toasts.textContent = '';
    return BR.store.lockNow();
  }

  function boot() {
    var today = BR.dates.today();
    BR.store.init(today);
    if (BR.site && BR.site.init) BR.site.init();
    BR.router.init(document.getElementById('main'), function () {
      renderBanners();
      if (BR.site && BR.site.afterRender) BR.site.afterRender();
    });
    BR.store.subscribe(function () { BR.router.render({ keepFocus: true }); });

    var lastDay = today;
    function checkDate() {
      var now = BR.dates.today();
      if (now !== lastDay) {
        lastDay = now;
        BR.router.render({ keepFocus: true });
      }
    }

    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (type) {
      document.addEventListener(type, function () { lastActivity = Date.now(); }, { passive: true });
    });

    function checkAutoLock() {
      var state = BR.store.get();
      if (BR.store.isProtected() && !BR.store.isLocked() && state.settings.autoLock &&
          Date.now() - lastActivity > AUTO_LOCK_MS) {
        lockNow();
        return true;
      }
      return false;
    }

    setInterval(function () {
      checkDate();
      checkAutoLock();
    }, 30000);

    // Phones and tablets pause timers in the background, so coming back to the page checks the
    // lock straight away, before the plan can show (DESIGN.md 7.5).
    function onReturn() {
      if (!checkAutoLock()) checkDate();
    }
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') BR.store.flush();
      else onReturn();
    });
    window.addEventListener('pageshow', function (e) { if (e.persisted) onReturn(); });
    window.addEventListener('pagehide', BR.store.flush);

    BR.router.render();
  }

  BR.app = { lockNow: lockNow };
  BR.i18n.load(boot);
})(window.BR);