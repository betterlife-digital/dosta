/* Dosta — light and dark colours, and text size. Loaded in <head> so the right look shows
   before the page draws. Dark colours live in css/tokens-dark.css; this only decides when that file
   applies (screen only, so printing stays light). Both choices are kept apart from the plan: they
   apply on the lock screen too and aren't part of backups. */
(function () {
  'use strict';

  var KEY = 'dosta:theme';
  var SIZE_KEY = 'dosta:text-size';
  var SIZES = ['normal', 'large', 'xlarge'];
  var SYSTEM_QUERY = 'screen and (prefers-color-scheme: dark)';
  var mql = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var listeners = [];
  var memory = null;
  var memorySize = null;

  function read(key, fallback) {
    try { return window.localStorage.getItem(key) || fallback; } catch (e) { return fallback; }
  }
  function store(key, value) {
    try {
      if (value) window.localStorage.setItem(key, value);
      else window.localStorage.removeItem(key);
    } catch (e) { /* kept in memory for this visit */ }
  }

  // ---------- Colours ----------

  function get() {
    var value = read(KEY, memory);
    return value === 'light' || value === 'dark' ? value : 'system';
  }

  function isDark(choice) {
    choice = choice || get();
    return choice === 'dark' || (choice === 'system' && !!(mql && mql.matches));
  }

  // Phones and tablets colour their browser bar from <meta name="theme-color">. It takes the page
  // colour from the tokens, so the bar matches Light or Dark, whichever is showing.
  function syncBar() {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (!meta || !window.getComputedStyle) return;
    var paper = window.getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
    if (paper) meta.setAttribute('content', paper);
  }

  function apply() {
    var choice = get();
    var link = document.getElementById('theme-dark');
    if (link) link.media = choice === 'dark' ? 'screen' : choice === 'light' ? 'not all' : SYSTEM_QUERY;
    document.documentElement.setAttribute('data-theme', isDark(choice) ? 'dark' : 'light');
    syncBar();
    listeners.forEach(function (fn) {
      try { fn(choice, isDark(choice)); } catch (e) { /* a broken listener must not break the switch */ }
    });
  }

  function set(choice) {
    memory = choice === 'light' || choice === 'dark' ? choice : null;
    store(KEY, memory);
    apply();
  }

  function onChange(fn) { listeners.push(fn); }

  // ---------- Text size ----------

  function getSize() {
    var value = read(SIZE_KEY, memorySize);
    return SIZES.indexOf(value) !== -1 ? value : 'normal';
  }

  function applySize() { document.documentElement.setAttribute('data-text-size', getSize()); }

  function setSize(size) {
    memorySize = SIZES.indexOf(size) !== -1 && size !== 'normal' ? size : null;
    store(SIZE_KEY, memorySize);
    applySize();
  }

  if (mql) {
    var follow = function () { if (get() === 'system') apply(); };
    if (mql.addEventListener) mql.addEventListener('change', follow);
    else if (mql.addListener) mql.addListener(follow);
  }

  apply();
  applySize();
  // The dark colours may still be loading the first time apply() runs.
  var darkSheet = document.getElementById('theme-dark');
  if (darkSheet) darkSheet.addEventListener('load', syncBar);
  window.addEventListener('load', syncBar);
  window.DostaTheme = {
    get: get, set: set, isDark: isDark, onChange: onChange,
    getSize: getSize, setSize: setSize, SIZES: SIZES
  };
})();