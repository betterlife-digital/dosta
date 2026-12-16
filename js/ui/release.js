/* Dosta — version number, Download and Check for updates (the footer, a button in the side menu and
   the Updates page, #/update/<version>).

   Two kinds of copy:
   - The online copy: on the website in config.js (website), served over http(s). It offers the download.
   - A downloaded copy: opened from a folder, or from any other address. It offers "Check for updates".

   Checking never makes the app connect to the internet (the Content-Security-Policy forbids it): it's an
   ordinary link that opens the online copy's Updates page in the browser, with this copy's version in the
   address. The online copy is always the newest version, so that page compares the two and says whether
   there's a newer one.

   Addresses, unless config.js sets its own (download, webApp; '' hides that link):
   - download: <website>download/<name>-<version>.zip, the zip build.py makes, as on the website
   - webApp:   <website>app/index.html
   Without a website, both fall back to the GitHub page of the newest release (<repo>/releases/latest). */
'use strict';
(function (BR) {
  var h = BR.dom.h, icon = BR.dom.icon, t = BR.t, cfg = BR.config;
  var VERSION = BR.validate.APP_VERSION;
  var VERSION_PATTERN = /^\d+(\.\d+){0,3}$/;

  function appName() { return cfg.appName || 'Dosta'; }

  // The zip's name, made the same way as in build.py: "Dosta" → "dosta", "My App" → "my-app".
  function slug() { return appName().toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join('-'); }

  // An address without its ?query or #part, and without slashes at the end.
  function trimAddress(url) {
    var end = url.search(/[?#]/);
    var text = end < 0 ? url : url.slice(0, end);
    while (text.charAt(text.length - 1) === '/') text = text.slice(0, -1);
    return text;
  }

  // The website's address ending in a slash, or '' without a website.
  function siteRoot() {
    var site = cfg.website || '';
    return /^https?:\/\//.test(site) ? trimAddress(site) + '/' : '';
  }

  function releasesPage() { return cfg.repo ? trimAddress(cfg.repo) + '/releases/latest' : ''; }

  function setting(key, fallback) {
    return typeof cfg[key] === 'string' ? cfg[key] : fallback;
  }

  function downloadUrl() {
    var root = siteRoot();
    return setting('download', root ? root + 'download/' + slug() + '-' + VERSION + '.zip' : releasesPage());
  }

  function webAppUrl() {
    var root = siteRoot();
    return setting('webApp', root ? root + 'app/index.html' : '');
  }

  function checkUrl() {
    var app = webAppUrl();
    return app ? app.split('#')[0] + '#/update/' + encodeURIComponent(VERSION) : releasesPage();
  }

  function bareHost(host) { return String(host || '').toLowerCase().replace(/^www\./, ''); }

  // True in the copy on the website; false when opened from a folder or from any other address.
  function isOnline() {
    var place = window.location;
    if (place.protocol !== 'http:' && place.protocol !== 'https:') return false;
    var site = /^https?:\/\/([^/:]+)/.exec(siteRoot());
    return !!site && bareHost(place.hostname) === bareHost(site[1]);
  }

  // -1, 0 or 1, comparing version numbers part by part (1.0.10 is newer than 1.0.9).
  function compareVersions(a, b) {
    var x = String(a).split('.'), y = String(b).split('.');
    for (var i = 0; i < Math.max(x.length, y.length); i++) {
      var d = (Number.parseInt(x[i], 10) || 0) - (Number.parseInt(y[i], 10) || 0);
      if (d) return d < 0 ? -1 : 1;
    }
    return 0;
  }

  // After a download in the online copy, offer a backup, so the plan can come along.
  function afterDownload() {
    var state = BR.store.get();
    if (!state.incomes || !state.incomes.length || BR.store.isLocked()) return;
    BR.dom.toast(t('release.downloading', { app: appName(), version: VERSION }), {
      label: t('release.backUp'),
      onClick: function () {
        var name = BR.backup.backupNow(BR.dates.today());
        BR.dom.toast(t('settings.backedUp', { file: name }));
      }
    });
  }

  // A zip on the website downloads straight away; anything else (a GitHub page) opens in a new tab.
  function downloadLink(text, cls) {
    var url = downloadUrl();
    if (/\.zip(\?.*)?$/i.test(url)) {
      return h('a', { href: url, download: '', class: cls || '', onclick: afterDownload }, text);
    }
    return BR.site.externalLink(url, text, cls);
  }

  function checkLink(text, cls) { return BR.site.externalLink(checkUrl(), text, cls); }

  // ---------- Footer: "Version 1.0.0 · Download" or "Version 1.0.0 · Check for updates" ----------

  function footerItems() {
    var items = [h('span', { text: t('release.version', { version: VERSION }) })];
    if (isOnline()) {
      if (downloadUrl()) items.push(downloadLink(t('release.download')));
    } else if (checkUrl()) {
      items.push(checkLink(t('release.check')));
    }
    return items;
  }

  // ---------- The big button in the side menu (wide screens only; css/release.css) ----------

  function buildMenuButton() {
    var nav = document.querySelector('.nav');
    if (!nav) return;
    var old = nav.querySelector('.nav-get');
    if (old) old.parentNode.removeChild(old);
    var online = isOnline();
    var url = online ? downloadUrl() : checkUrl();
    if (!url) return;
    var label = [icon(online ? 'download' : 'update'),
      h('span', { text: online ? t('release.download') : t('release.check') })];
    var button = online ? downloadLink(label, 'btn btn-primary nav-get-button')
      : checkLink(label, 'btn btn-primary nav-get-button');
    var block = h('div', { class: 'nav-get' },
      button,
      h('p', { class: 'nav-get-note muted', text: online
        ? t('release.downloadNote', { app: appName(), version: VERSION })
        : t('release.checkNote', { version: VERSION }) }));
    var before = nav.querySelector('.theme-switch');
    nav.insertBefore(block, before || null);
  }

  // ---------- Updates page: #/update, or #/update/<version of the copy that asks> ----------

  function steps(keys) {
    return h('ol', { class: 'release-steps' }, keys.map(function (key) {
      return h('li', { text: t(key, { app: appName() }) });
    }));
  }

  function block(id, title) {
    return h('section', { class: 'section', 'aria-labelledby': id },
      h('h2', { id: id, class: 'section-title', text: title }));
  }

  function bigButton(online) {
    var url = online ? downloadUrl() : checkUrl();
    if (!url) return null;
    var label = [icon(online ? 'download' : 'update'), h('span', { text: online
      ? t('release.downloadVersion', { app: appName(), version: VERSION })
      : t('release.checkButton') })];
    return h('p', { class: 'release-action' },
      online ? downloadLink(label, 'btn btn-primary release-button') : checkLink(label, 'btn btn-primary release-button'));
  }

  function whatsNew() {
    var page = releasesPage();
    return page ? h('p', {}, BR.site.externalLink(page, t('release.whatsNew', { version: VERSION }))) : null;
  }

  function render(root, ctx) {
    var app = appName();
    var have = ctx && ctx.param && VERSION_PATTERN.test(ctx.param) ? ctx.param : null;
    var page = h('div', { class: 'page-narrow release-page' });

    if (!isOnline()) {
      page.appendChild(h('h1', { text: t('release.localTitle', { app: app }) }));
      page.appendChild(h('p', { class: 'lead', text: t('release.localLead', { app: app, version: VERSION }) }));
      page.appendChild(bigButton(false));
    } else if (have && compareVersions(have, VERSION) < 0) {
      page.appendChild(h('h1', { text: t('release.newerTitle', { app: app }) }));
      page.appendChild(h('p', { class: 'lead', text: t('release.newerLead', { have: have, version: VERSION }) }));
      page.appendChild(bigButton(true));
      var how = block('release-how', t('release.howTitle'));
      how.appendChild(steps(['release.how1', 'release.how2', 'release.how3']));
      page.appendChild(how);
      page.appendChild(whatsNew());
    } else if (have) {
      var same = compareVersions(have, VERSION) === 0;
      page.appendChild(h('h1', { text: t('release.sameTitle', { app: app }) }));
      page.appendChild(h('p', { class: 'lead', text: same
        ? t('release.sameLead', { version: VERSION })
        : t('release.aheadLead', { have: have, version: VERSION }) }));
      page.appendChild(whatsNew());
    } else {
      page.appendChild(h('h1', { text: t('release.getTitle', { app: app }) }));
      page.appendChild(h('p', { class: 'lead', text: t('release.getLead', { app: app }) }));
      page.appendChild(bigButton(true));
      var start = block('release-start', t('release.startTitle'));
      start.appendChild(steps(['release.start1', 'release.start2']));
      start.appendChild(h('p', { text: t('release.moveNote', { app: app }) }));
      page.appendChild(start);
      page.appendChild(whatsNew());
    }
    root.appendChild(page);
  }

  BR.router.register('update', {
    allowWithoutPlan: true,
    title: function () { return t('nav.update'); },
    render: render
  });

  BR.release = {
    version: VERSION,
    isOnline: isOnline,
    downloadUrl: downloadUrl,
    checkUrl: checkUrl,
    compareVersions: compareVersions,
    footerItems: footerItems,
    buildMenuButton: buildMenuButton
  };
})(window.BR);
