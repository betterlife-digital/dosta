/* Dosta — the "Give with crypto" page (crypto.html). Lists the addresses from js/data/wallets.js,
   each with a Copy button and a QR code made on this device by js/core/qr.js. Nothing is fetched or
   sent anywhere. The page is English only for now; its words are all in TEXT below. */
(function (BR) {
  'use strict';

  var h = BR.dom.h;
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var QUIET = 4;   // the light border every QR code needs, in modules

  var TEXT = {
    sendOnly: 'Send only {symbol} on the {network} network.',
    copy: 'Copy address',
    copyLabel: 'Copy the {name} address',
    copied: 'Copied',
    copiedToast: '{name} address copied. After you paste it, check that the first and last few characters match.',
    copyFailed: 'Couldn’t copy it here. The address is selected, so you can copy it yourself, or scan the QR code instead.',
    qrLabel: 'QR code for the {name} address',
    tooLong: 'This address is too long for a QR code. Please copy it instead.',
    placeholders: 'These are example addresses, not real ones. Put your own in js/data/wallets.js before you publish.',
    none: 'No crypto addresses have been set up yet.'
  };

  function fill(text, values) {
    return text.replace(/\{(\w+)\}/g, function (all, key) { return values[key] != null ? String(values[key]) : all; });
  }

  function isPlaceholder(wallet) { return /^PASTE-YOUR-/.test(wallet.address); }

  // ---------- QR code as SVG: one path, so it stays sharp at any size and prints well ----------

  function qrSvg(text, label) {
    var code = BR.qr.make(text, 'M');
    var n = code.size + QUIET * 2;
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'wallet-qr');
    svg.setAttribute('viewBox', '0 0 ' + n + ' ' + n);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
    svg.setAttribute('shape-rendering', 'crispEdges');
    var paper = document.createElementNS(SVG_NS, 'rect');
    paper.setAttribute('class', 'wallet-qr-paper');
    paper.setAttribute('width', String(n));
    paper.setAttribute('height', String(n));
    svg.appendChild(paper);
    var d = [];
    for (var y = 0; y < code.size; y++) {
      for (var x = 0; x < code.size; x++) {
        if (!code.dark(x, y)) continue;
        var run = 1;
        while (code.dark(x + run, y)) run++;
        d.push('M' + (x + QUIET) + ' ' + (y + QUIET) + 'h' + run + 'v1h-' + run + 'z');
        x += run - 1;
      }
    }
    var ink = document.createElementNS(SVG_NS, 'path');
    ink.setAttribute('class', 'wallet-qr-ink');
    ink.setAttribute('d', d.join(''));
    svg.appendChild(ink);
    return svg;
  }

  // ---------- Copying ----------

  function selectText(el) {
    var range = document.createRange();
    range.selectNodeContents(el);
    var selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function copyWithSelection(text) {
    var area = h('textarea', { class: 'visually-hidden', readonly: true, 'aria-hidden': 'true', tabindex: '-1' });
    area.value = text;
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(area);
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext !== false) {
      return navigator.clipboard.writeText(text).catch(function () {
        if (!copyWithSelection(text)) throw new Error('copy failed');
      });
    }
    return copyWithSelection(text) ? Promise.resolve() : Promise.reject(new Error('copy failed'));
  }

  // ---------- The list ----------

  function walletItem(wallet, i) {
    var id = 'wallet-' + i;
    var title = wallet.name + (wallet.symbol ? ' (' + wallet.symbol + ')' : '');
    var address = h('code', { class: 'wallet-address', id: id + '-address', text: wallet.address });
    var button = h('button', {
      type: 'button',
      class: 'btn btn-secondary wallet-copy',
      'aria-label': fill(TEXT.copyLabel, wallet),
      text: TEXT.copy
    });
    var resetTimer = null;
    button.addEventListener('click', function () {
      copyText(wallet.address).then(function () {
        button.textContent = TEXT.copied;
        clearTimeout(resetTimer);
        resetTimer = setTimeout(function () { button.textContent = TEXT.copy; }, 2500);
        BR.dom.toast(fill(TEXT.copiedToast, wallet));
      }, function () {
        selectText(address);
        BR.dom.toast(TEXT.copyFailed);
      });
    });

    var qr;
    try {
      qr = qrSvg(wallet.address, fill(TEXT.qrLabel, wallet));
    } catch (e) {
      qr = h('p', { class: 'muted', text: TEXT.tooLong });
    }

    return h('li', { class: 'wallet-item' },
      h('div', { class: 'wallet-text' },
        h('h2', { class: 'wallet-name', id: id + '-name', text: title }),
        h('p', { class: 'wallet-network', text: fill(TEXT.sendOnly, { symbol: wallet.symbol || wallet.name, network: wallet.network || wallet.name }) }),
        wallet.note ? h('p', { class: 'wallet-note muted', text: wallet.note }) : null,
        address,
        h('div', { class: 'button-row' }, button)),
      h('div', { class: 'wallet-qr-box' }, qr));
  }

  function render() {
    var list = document.getElementById('wallet-list');
    if (!list) return;
    var wallets = (BR.wallets || []).filter(function (w) { return w && w.name && w.address; });
    if (!wallets.length) {
      list.parentNode.replaceChild(h('p', { class: 'muted', text: TEXT.none }), list);
      return;
    }
    if (wallets.some(isPlaceholder)) {
      list.parentNode.insertBefore(h('div', { class: 'notice notice--tight', role: 'note' },
        BR.dom.icon('tight'), h('div', {}, h('p', { text: TEXT.placeholders }))), list);
    }
    wallets.forEach(function (w, i) { list.appendChild(walletItem(w, i)); });
  }

  render();
})(window.BR);
