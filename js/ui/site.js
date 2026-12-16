/* Dosta — app frame: menu text, brand, footer, Light/Dark switch and the Appearance setting.
   init() runs at start-up, once the language has loaded. */
(function (BR) {
  'use strict';

  var h = BR.dom.h, t = BR.t, C = BR.components, cfg = BR.config, T = window.DostaTheme;
  BR.theme = T;

  function externalLink(url, text, cls) {
    return h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', class: cls || '' },
      text,
      h('span', { class: 'ext-mark', 'aria-hidden': 'true', text: '\u2197' }),
      h('span', { class: 'visually-hidden', text: ' ' + t('site.opensBrowser') }));
  }

  // Text written into index.html: data-i18n sets the text, data-i18n-label the accessible name.
  function translateStatic() {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    document.querySelectorAll('[data-i18n-label]').forEach(function (el) {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-label')));
    });
    document.documentElement.lang = BR.i18n.langTag();
    document.documentElement.dir = BR.i18n.dir();
  }

  function fillBrand() {
    document.querySelectorAll('[data-config]').forEach(function (el) {
      var value = cfg[el.getAttribute('data-config')];
      if (value) el.textContent = value;
    });
  }

  function buildFooter() {
    var footer = document.getElementById('app-footer');
    if (!footer) return;
    footer.textContent = '';
    // The version, and Download (online) or Check for updates (downloaded copies), come from release.js.
    var release = BR.release ? BR.release.footerItems() : [];
    var items = [
      h('span', { text: t('site.copyright', { year: cfg.copyrightYear, author: cfg.author }) }),
      release[0],
      h('a', { href: '#/about', text: t('site.license') })
    ];
    if (cfg.website) items.push(externalLink(cfg.website, t('site.website')));
    if (cfg.repo) items.push(externalLink(cfg.repo, t('site.source')));
    items = items.concat(release.slice(1)).filter(Boolean);
    footer.appendChild(h('p', { class: 'footer-line' }, items.map(function (el) {
      return h('span', { class: 'footer-item' }, el);
    })));
  }

  function wireToggle() {
    var buttons = document.querySelectorAll('.theme-option');
    if (!buttons.length || !T) return;
    function sync() {
      var current = T.isDark() ? 'dark' : 'light';
      buttons.forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-theme-choice') === current ? 'true' : 'false');
      });
    }
    buttons.forEach(function (b) {
      b.addEventListener('click', function () { T.set(b.getAttribute('data-theme-choice')); });
    });
    T.onChange(function (choice) {
      sync();
      var radio = document.getElementById('appearance-' + choice);
      if (radio) radio.checked = true;
    });
    sync();
  }

  // ---------- The one-row menu on narrow screens (DESIGN.md 4) ----------
  // The row scrolls sideways. Faded ends show when there's more of it to see (data-more on the nav,
  // styled in responsive.css), and moving to another page brings its menu item into view.

  var menu = null;
  var menuCurrent = null;

  function menuScrolls() { return !!menu && menu.scrollWidth > menu.clientWidth + 1; }

  function updateMenuEnds() {
    if (!menu) return;
    if (!menuScrolls()) { menu.removeAttribute('data-more'); return; }
    var max = menu.scrollWidth - menu.clientWidth;
    var pos = Math.abs(menu.scrollLeft); // scrollLeft is negative in right-to-left languages
    var more = [];
    if (pos > 2) more.push('start');
    if (pos < max - 2) more.push('end');
    if (more.length) menu.setAttribute('data-more', more.join(' '));
    else menu.removeAttribute('data-more');
  }

  function showCurrentMenuItem() {
    if (!menu) return;
    var current = menu.querySelector('[aria-current="page"]');
    if (current === menuCurrent) return; // the same page re-rendered: leave the row where the person put it
    menuCurrent = current;
    if (current && menuScrolls()) {
      var item = current.getBoundingClientRect();
      var row = menu.getBoundingClientRect();
      menu.scrollLeft += (item.left + item.width / 2) - (row.left + row.width / 2);
    }
    updateMenuEnds();
  }

  function wireMenuRow() {
    menu = document.querySelector('.nav');
    if (!menu) return;
    menu.addEventListener('scroll', updateMenuEnds, { passive: true });
    window.addEventListener('resize', updateMenuEnds);
    if (window.ResizeObserver) {
      var watch = new window.ResizeObserver(updateMenuEnds);
      menu.querySelectorAll('.nav-list').forEach(function (list) { watch.observe(list); });
    }
    updateMenuEnds();
  }

  function choiceGroup(legend, name, values, current, labelPrefix, onPick) {
    var group = h('fieldset', { class: 'theme-choices' }, h('legend', { class: 'field-label', text: legend }));
    values.forEach(function (value) {
      var input = h('input', {
        type: 'radio', id: name + '-' + value, name: name, value: value,
        onchange: function () { onPick(value); }
      });
      input.checked = current === value;
      group.appendChild(C.checkboxRow(input, t(labelPrefix + value)));
    });
    return group;
  }

  function appearanceSection() {
    if (!T) return null;
    return h('section', { class: 'section', 'aria-labelledby': 'set-appearance' },
      h('h2', { id: 'set-appearance', class: 'section-title', text: t('theme.title') }),
      h('p', { text: t('theme.text') }),
      choiceGroup(t('theme.group'), 'appearance', ['system', 'light', 'dark'], T.get(), 'theme.', function (v) { T.set(v); }),
      choiceGroup(t('textSize.title'), 'text-size', T.SIZES, T.getSize(), 'textSize.', function (v) { T.setSize(v); }));
  }

  BR.settingsExtras = BR.settingsExtras || [];
  BR.settingsExtras.push(appearanceSection);
  BR.site = {
    externalLink: externalLink,
    init: function () {
      translateStatic();
      fillBrand();
      buildFooter();
      if (BR.release) BR.release.buildMenuButton();
      wireToggle();
      wireMenuRow();
    },
    // Called by app.js after every render.
    afterRender: showCurrentMenuItem
  };
})(window.BR);