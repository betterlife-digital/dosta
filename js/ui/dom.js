/* Dosta — DOM helpers. User text is only ever set with textContent (DESIGN.md 7.2). */
'use strict';
(function (BR) {
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var PROPS = { value: 1, checked: 1, selected: 1, disabled: 1, hidden: 1, indeterminate: 1 };
  var has = Object.prototype.hasOwnProperty;
  var counter = 0;

  function append(el, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) {
      for (var i = 0; i < child.length; i++) append(el, child[i]);
      return;
    }
    if (typeof child === 'string' || typeof child === 'number') {
      el.appendChild(document.createTextNode(String(child)));
    } else {
      el.appendChild(child);
    }
  }

  // h('button', { class: 'btn', text: 'Save', onclick: fn }, ...children)
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) {
      if (attrs.type != null) el.setAttribute('type', attrs.type);
      Object.keys(attrs).forEach(function (key) {
        var value = attrs[key];
        if (key === 'type' || value === null || value === undefined || value === false) return;
        if (key === 'class') el.className = value;
        else if (key === 'text') el.textContent = value;
        else if (key.slice(0, 2) === 'on' && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
        else if (has.call(PROPS, key)) el[key] = value;
        else el.setAttribute(key, value === true ? '' : String(value));
      });
    }
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }

  function icon(name, label) {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('viewBox', '0 0 24 24');
    if (label) {
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', label);
    } else {
      svg.setAttribute('aria-hidden', 'true');
    }
    var use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#i-' + name);
    svg.appendChild(use);
    return svg;
  }

  function uid(prefix) {
    counter += 1;
    return (prefix || 'id') + '-' + counter;
  }

  function announce(text) {
    var el = document.getElementById('announcer');
    if (!el) return;
    el.textContent = '';
    setTimeout(function () { el.textContent = text; }, 50);
  }

  function toast(message, action) {
    var region = document.getElementById('toasts');
    if (!region) return;
    var item = h('div', { class: 'toast' }, h('span', { text: message }));
    var timer = null;
    function remove() {
      clearTimeout(timer);
      if (item.parentNode) item.parentNode.removeChild(item);
    }
    if (action) {
      item.appendChild(h('button', {
        type: 'button', class: 'btn-link', text: action.label,
        onclick: function () { action.onClick(); remove(); }
      }));
    }
    region.appendChild(item);
    // The message waits while the pointer or keyboard is on it, so there's time to reach Undo.
    var duration = action ? 10000 : 4000;
    function start() { clearTimeout(timer); timer = setTimeout(remove, duration); }
    item.addEventListener('mouseenter', function () { clearTimeout(timer); });
    item.addEventListener('mouseleave', start);
    item.addEventListener('focusin', function () { clearTimeout(timer); });
    item.addEventListener('focusout', start);
    start();
  }

  // dialog({ title, body, actions: [{ label, primary, keepOpen, onClick(close) }] })
  // An onClick that returns false keeps the dialog open (e.g. to show an error).
  // keepOpen: the dialog always stays open after the click, and onClick calls close() itself when
  // its work is done (for work that finishes later, such as checking a password).
  function dialog(opts) {
    var openerId = document.activeElement && document.activeElement.id;
    var titleId = uid('dialog-title');
    var actions = opts.actions || [{ label: BR.t('common.close'), primary: true }];
    var primary = actions.filter(function (a) { return a.primary; })[0] || null;
    var closed = false;
    var el = h('dialog', { class: 'dialog', 'aria-labelledby': titleId });

    // Esc closes the top dialog, wherever focus is in the page (DESIGN.md 8.6).
    function onKey(e) {
      var isEsc = e.key === 'Escape' || e.key === 'Esc' || e.code === 'Escape' || e.keyCode === 27;
      if (!isEsc || e.isComposing) return;
      var open = document.querySelectorAll('dialog[open]');
      if (open[open.length - 1] !== el) return;
      e.preventDefault();
      e.stopPropagation();
      close();
    }

    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey, true);
      if (el.open) el.close();
      if (el.parentNode) el.parentNode.removeChild(el);
      if (opts.onClose) opts.onClose();
      var target = (openerId && document.getElementById(openerId)) || document.getElementById('main');
      if (target) target.focus({ preventScroll: true });
    }

    function run(action) {
      if (action && action.onClick && action.onClick(close) === false) return;
      if (action && action.keepOpen) return;
      close();
    }

    var form = h('form', {
      class: 'dialog-form', novalidate: true,
      onsubmit: function (e) { e.preventDefault(); run(primary); }
    },
      h('div', { class: 'dialog-head' },
        h('h2', { id: titleId, class: 'dialog-title', text: opts.title }),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': BR.t('common.close'), onclick: close }, icon('close'))),
      h('div', { class: 'dialog-body' }, opts.body),
      h('div', { class: 'dialog-actions' }, actions.map(function (a) {
        return h('button', {
          type: a.primary ? 'submit' : 'button',
          class: 'btn ' + (a.primary ? 'btn-primary' : 'btn-secondary'),
          text: a.label,
          onclick: a.primary ? null : function () { run(a); }
        });
      })));

    el.appendChild(form);
    el.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
    el.addEventListener('click', function (e) { if (e.target === el) close(); });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(el);
    el.showModal();

    var first = el.querySelector('.dialog-body input, .dialog-body select, .dialog-body textarea') ||
                el.querySelector('button[type="submit"]');
    if (first) first.focus();
    return { el: el, close: close };
  }

  BR.dom = { h: h, icon: icon, uid: uid, announce: announce, toast: toast, dialog: dialog };
})(window.BR);
