/* Dosta — User guide, Free money help, About and Donate pages. */
(function (BR) {
  'use strict';

  var h = BR.dom.h, t = BR.t, C = BR.components, cfg = BR.config, I = BR.i18n;

  function ext(url, text, cls) { return BR.site.externalLink(url, text, cls); }
  function country(ctx) {
    return (ctx && ctx.state && ctx.state.settings && ctx.state.settings.country) || 'NZ';
  }
  function block(id, title) {
    return h('section', { class: 'section', 'aria-labelledby': id },
      h('h2', { id: id, class: 'section-title', text: title }));
  }

  // ---------- User guide (text from guide.js, translated by key: DESIGN.md 9.4) ----------

  function renderBlock(topicId, b, i) {
    function g(field, english, j) { return I.text(I.guideKey(topicId, i, field, j), english); }
    if (b.p) return h('p', { text: g('p', b.p) });
    if (b.list) return h('ul', { class: 'guide-list' }, b.list.map(function (x, j) { return h('li', { text: g('list', x, j) }); }));
    if (b.example) {
      return h('div', { class: 'guide-example' },
        h('p', { class: 'guide-label', text: t('guide.example') }),
        h('p', { text: g('example', b.example) }));
    }
    if (b.tip) return h('p', { class: 'guide-tip' }, h('strong', { text: t('guide.tip') }), ' ' + g('tip', b.tip));
    if (b.qa) {
      return h('dl', { class: 'guide-qa' }, b.qa.map(function (x, j) {
        return [h('dt', { text: g('q', x.q, j) }), h('dd', { text: g('a', x.a, j) })];
      }));
    }
    if (b.terms) {
      return h('dl', { class: 'guide-terms' }, b.terms.map(function (x, j) {
        return [h('dt', { text: g('term', x.term, j) }), h('dd', { text: g('meaning', x.meaning, j) })];
      }));
    }
    if (b.go) {
      return h('p', { class: 'guide-go' },
        h('a', { class: 'btn btn-secondary btn-small', href: '#/' + b.go.route, text: g('go', b.go.label) }));
    }
    return null;
  }

  function renderGuide(root) {
    var page = h('div', { class: 'page-narrow guide' },
      h('h1', { text: t('guide.title') }),
      h('p', { class: 'lead', text: t('guide.lead') }));

    function setAll(open) {
      page.querySelectorAll('details.guide-section').forEach(function (d) { d.open = open; });
    }
    page.appendChild(h('div', { class: 'button-row guide-tools' },
      h('button', { type: 'button', id: 'guide-open-all', class: 'btn btn-secondary btn-small', text: t('guide.openAll'), onclick: function () { setAll(true); } }),
      h('button', { type: 'button', id: 'guide-close-all', class: 'btn btn-secondary btn-small', text: t('guide.closeAll'), onclick: function () { setAll(false); } })));

    (BR.guide || []).forEach(function (topic, i) {
      var details = h('details', { class: 'guide-section', id: 'guide-' + topic.id },
        h('summary', {}, h('h2', { class: 'guide-heading', text: I.text(I.guideKey(topic.id, null, 'title'), topic.title) })),
        h('div', { class: 'guide-body' }, topic.blocks.map(function (b, j) { return renderBlock(topic.id, b, j); })));
      if (i === 0) details.open = true;
      page.appendChild(details);
    });
    root.appendChild(page);
  }

  // ---------- Free money help (contacts from templates.js) ----------

  function linkLabel(c) {
    var line = c.lines.filter(function (l) { return l.kind === 'chat' || l.kind === 'web'; })[0];
    return line ? C.supportLine(line) : c.url.replace(/^https?:\/\/(www\.)?/, '');
  }

  function renderHelp(root, ctx) {
    var where = country(ctx);
    var support = BR.templates.forCountry(where).support;
    var page = h('div', { class: 'page-narrow help' },
      h('h1', { text: t('help.title') }),
      h('p', { class: 'lead', text: t('help.lead') }));

    if (support.length) {
      page.appendChild(h('ul', { class: 'help-list' }, support.map(function (c) {
        var details = c.lines
          .filter(function (l) { return l.kind !== 'web' && l.kind !== 'chat'; })
          .map(function (l) { return C.supportLine(l); });
        return h('li', { class: 'help-item' },
          h('div', {},
            h('h2', { class: 'help-name', text: c.name }),
            h('p', { text: t('support.desc.' + c.id) }),
            details.length ? h('p', { class: 'muted', text: details.join(' \u00b7 ') }) : null),
          c.url ? ext(c.url, linkLabel(c), 'btn btn-secondary') : h('span', {}));
      })));
    } else {
      page.appendChild(h('p', { text: t('help.none') }));
    }
    if (where === 'NZ') page.appendChild(C.notice(t('help.talk')));
    page.appendChild(h('p', { class: 'muted help-note', text: t('site.linksNote') }));
    root.appendChild(page);
  }

  // ---------- About ----------

  function renderAbout(root) {
    var page = h('div', { class: 'page-narrow about' },
      h('h1', { text: t('about.title', { app: cfg.appName }) }),
      h('p', { class: 'lead', text: t('about.lead') }),
      h('p', { class: 'muted', text: t('settings.version', { version: BR.validate.APP_VERSION }) }));

    var privacy = block('about-privacy', t('about.privacyTitle'));
    privacy.appendChild(h('p', { text: t('settings.privacy') }));
    privacy.appendChild(h('p', { text: t('settings.privacyShared') }));
    page.appendChild(privacy);

    var open = block('about-open', t('about.openTitle'));
    open.appendChild(h('p', { text: t('about.open', { author: cfg.author }) }));
    open.appendChild(h('p', { text: t('about.name', { author: cfg.author }) }));
    var links = [];
    if (cfg.website) links.push(ext(cfg.website, t('about.website')));
    if (cfg.repo) links.push(ext(cfg.repo, t('about.source')));
    if (cfg.issues) links.push(ext(cfg.issues, t('about.issues')));
    if (links.length) open.appendChild(h('ul', { class: 'about-links' }, links.map(function (a) { return h('li', {}, a); })));
    page.appendChild(open);

    var advice = block('about-advice', t('about.adviceTitle'));
    advice.appendChild(h('p', { text: t('settings.disclaimer') }));
    advice.appendChild(h('p', {}, h('a', { href: '#/help', text: t('about.helpLink') })));
    page.appendChild(advice);

    var credits = block('about-credits', t('about.creditsTitle'));
    credits.appendChild(h('p', { text: t('about.font') }));
    page.appendChild(credits);

    root.appendChild(page);
  }

  // ---------- Donate ----------

  function renderDonate(root) {
    var page = h('div', { class: 'page-narrow donate' },
      h('h1', { text: t('donate.title') }),
      h('p', { class: 'lead', text: t('donate.lead') }));

    // A short, personal note on why donations matter, then the gentle reminder (DESIGN.md 4.11, 8.5).
    var why = block('donate-why', t('donate.whyTitle'));
    ['free', 'costs', 'help'].forEach(function (k) { why.appendChild(h('p', { text: t('donate.why.' + k) })); });
    why.appendChild(h('p', { class: 'donate-signoff', text: t('donate.why.thanks', { author: cfg.author }) }));
    page.appendChild(why);
    page.appendChild(C.notice(t('donate.gentle')));

    var options = (cfg.donate || []).filter(function (o) { return o.url; });
    if (!options.length) {
      page.appendChild(h('p', { class: 'muted', text: t('donate.none') }));
    } else {
      page.appendChild(h('ul', { class: 'donate-list' }, options.map(function (o) {
        return h('li', { class: 'donate-item' },
          h('div', {}, h('h2', { class: 'donate-name', text: o.name }), h('p', { class: 'muted', text: t('donate.option.' + o.id) })),
          ext(o.url, t('donate.go', { name: o.name }), 'btn btn-secondary'));
      })));
    }

    var other = block('donate-other', t('donate.otherTitle'));
    other.appendChild(h('ul', {}, ['share', 'report', 'star'].map(function (k) {
      return h('li', { text: t('donate.other.' + k) });
    })));
    page.appendChild(other);
    page.appendChild(h('p', { class: 'muted', text: t('site.linksNote') }));
    root.appendChild(page);
  }

  function register(name, render) {
    BR.router.register(name, {
      allowWithoutPlan: true,
      title: function () { return t('nav.' + name); },
      render: render
    });
  }

  register('guide', renderGuide);
  register('help', renderHelp);
  register('about', renderAbout);
  register('donate', renderDonate);
})(window.BR);