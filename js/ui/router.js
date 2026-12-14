/* Dosta — hash routes (they work from local files). While the plan is locked,
   only the unlock screen is shown. */
(function (BR) {
  'use strict';

  var has = Object.prototype.hasOwnProperty;
  var views = {};
  var container = null;
  var afterRender = null;
  var lastRoute = 'today';
  var lastParam = null;
  var renderedKey = null;

  function register(name, view) { views[name] = view; }

  function parse() {
    var hash = window.location.hash || '';
    if (hash === '' || hash === '#' || hash === '#/') return { name: 'today', param: null };
    if (hash.indexOf('#/') !== 0) return { name: lastRoute, param: lastParam }; // e.g. the skip link
    var parts = hash.slice(2).split('/');
    return {
      name: decodeURIComponent(parts[0] || 'today'),
      param: parts[1] ? decodeURIComponent(parts[1]) : null
    };
  }

  function go(path) {
    var target = '#/' + path;
    if (window.location.hash === target) render();
    else window.location.hash = target;
  }

  function render(opts) {
    if (!container) return;
    opts = opts || {};
    var route = parse();
    var state = BR.store.get();
    var locked = !!(BR.store.isLocked && BR.store.isLocked());
    document.body.classList.toggle('is-locked', locked);

    var name;
    if (locked && has.call(views, 'unlock')) {
      name = 'unlock';
    } else {
      name = has.call(views, route.name) && route.name !== 'unlock' ? route.name : 'today';
      var hasPlan = !!(state.incomes && state.incomes.length);
      if (!hasPlan && !views[name].allowWithoutPlan) name = 'welcome';
      lastRoute = name;
      lastParam = route.param;
    }

    var key = name + '/' + (name === 'unlock' ? '' : (route.param || ''));
    var routeChanged = key !== renderedKey;

    var active = document.activeElement;
    var focusedId = !routeChanged && opts.keepFocus && active && active.id && container.contains(active) ? active.id : null;
    var scrollY = window.scrollY;

    var today = BR.dates.today();
    var planCache = null;
    var ctx = {
      state: state,
      today: today,
      param: route.param,
      go: go,
      plan: function () {
        if (!planCache) planCache = BR.engine.plan(state, today);
        return planCache;
      }
    };

    container.textContent = '';
    views[name].render(container, ctx);
    renderedKey = key;

    document.querySelectorAll('[data-route]').forEach(function (a) {
      if (a.getAttribute('data-route') === name) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.title = views[name].title ? BR.t('app.pageTitle', { page: views[name].title(), app: BR.t('app.name') }) : BR.t('app.name');
    if (afterRender) afterRender(ctx);

    if (routeChanged) {
      var target = container.querySelector('[data-autofocus]') || container.querySelector('h1');
      if (target) {
        if (target.tagName === 'H1') target.setAttribute('tabindex', '-1');
        target.focus();
      }
      window.scrollTo(0, 0);
    } else {
      if (focusedId) {
        var el = document.getElementById(focusedId);
        if (el) el.focus({ preventScroll: true });
      }
      window.scrollTo(0, scrollY);
    }
  }

  function init(el, after) {
    container = el;
    afterRender = after || null;
    window.addEventListener('hashchange', function () { render(); });
  }

  BR.router = { init: init, register: register, render: render, go: go };
})(window.BR);