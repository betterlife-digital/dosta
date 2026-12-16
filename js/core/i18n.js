/* Dosta — languages (DESIGN.md 9.4).
   English is the master: BR.strings (js/data/strings*.js) plus the text inside guide.js and templates.js.
   Other languages are packs in lang/, listed in lang/languages.js and loaded before the app starts.
   Loaded straight after strings.js, so every file that keeps a copy of BR.t gets this one.
   It also runs inside tools/i18n.mjs, so it never needs a page or storage just to load. */
(function (BR) {
  'use strict';

  var KEY = 'dosta:language';
  var PSEUDO = 'en-XA';
  var has = Object.prototype.hasOwnProperty;
  var FROM = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  var TO = Array.from('áƀçďéƒğĥíĵķļɱñöþǫŕšţüṽŵẋýžÁƁÇĎÉƑĞĤÍĴĶĻṀÑÖÞǪŔŠŢÜṼŴẊÝŽ');
  var packs = {};
  var manifest = [];
  var active = 'en';
  var chain = [];
  var memory = null;
  var rules = {};

  // ---------- Choosing and loading ----------

  function storedChoice() {
    try { return window.localStorage.getItem(KEY) || memory; } catch (e) { return memory; }
  }
  function choose(code) {
    memory = code;
    try { window.localStorage.setItem(KEY, code); } catch (e) { /* kept for this visit */ }
  }
  function chosen() { return !!storedChoice(); }
  function devTools() { return !!(BR.config && BR.config.devTools); }

  function find(code) {
    for (var i = 0; i < manifest.length; i++) if (manifest[i].code === code) return manifest[i];
    return null;
  }

  function register(pack) { if (pack && pack.code && pack.strings) packs[pack.code] = pack; }
  function setAvailable(list) {
    manifest = Array.isArray(list) ? list.filter(function (x) { return x && x.code && x.code !== 'en'; }) : [];
  }

  function available() {
    var out = [{ code: 'en', name: 'English', english: 'English', completeness: 1 }].concat(manifest);
    if (devTools()) out.push({ code: PSEUDO, name: t('language.pseudo'), english: 'Pseudo', completeness: 1 });
    return out;
  }

  function setLanguage(code) {
    active = code === 'en' || code === PSEUDO || packs[code] ? code : 'en';
    chain = [];
    var c = active, guard = 0;
    while (packs[c] && guard++ < 5) { chain.push(packs[c]); c = packs[c].extends; }
    rules = {};
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = langTag();
      document.documentElement.dir = dir();
    }
    return active;
  }

  // Loads the chosen pack (and the pack it extends), then calls done().
  function load(done) {
    var code = storedChoice() || 'en';
    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      setLanguage(code);
      done();
    }
    if (code === 'en' || code === PSEUDO || typeof document === 'undefined') { finish(); return; }
    var files = [];
    var entry = find(code), guard = 0;
    while (entry && guard++ < 5) {
      files.unshift(entry.file || ('lang/' + entry.code + '.js'));
      entry = entry.extends ? find(entry.extends) : null;
    }
    (function next() {
      if (!files.length) { finish(); return; }
      var script = document.createElement('script');
      script.src = files.shift();
      script.onload = next;
      script.onerror = next;
      document.head.appendChild(script);
    })();
    setTimeout(finish, 5000);
  }

  // The browser's preferred language, if a pack exists for it (and English isn't preferred first).
  function suggest() {
    var prefs = typeof navigator !== 'undefined' ? (navigator.languages || [navigator.language]) : [];
    for (var i = 0; i < prefs.length; i++) {
      var tag = String(prefs[i] || '');
      if (/^en(-|$)/i.test(tag)) return null;
      var hit = find(tag) || find(tag.split('-')[0].toLowerCase());
      if (hit) return hit;
    }
    return null;
  }

  // ---------- Locale ----------

  function dir() { return chain.length && chain[0].dir === 'rtl' ? 'rtl' : 'ltr'; }
  function language() { return active; }
  function ruleLanguage() { return active === PSEUDO ? 'en' : active; }

  // Number and date formatting: the language plus the region from settings (fr + en-NZ → fr-NZ).
  // In English, the settings locale is used as it is.
  function formatLocale(regionLocale) {
    var base = regionLocale;
    if (!base) {
      var s;
      try { s = BR.store && BR.store.get && BR.store.get(); } catch (e) { s = null; }   // plan not readable yet: use the default below
      base = s && s.settings && s.settings.locale;
    }
    base = base || 'en-NZ';
    if (active === 'en' || active === PSEUDO) return base;
    var region = (base.split('-')[1] || '').toUpperCase();
    var lang = active.split('-').filter(function (part, i) { return i === 0 || !/^([A-Z]{2}|\d{3})$/.test(part); }).join('-');
    return /^[A-Z]{2}$/.test(region) ? lang + '-' + region : lang;
  }

  function langTag() { return active === 'en' || active === PSEUDO ? formatLocale() : active; }

  // ---------- Text ----------

  function pseudo(s) {
    s = String(s);
    var out = s.split(/(\{\w+\})/).map(function (part) {
      if (/^\{\w+\}$/.test(part)) return part;
      return part.replace(/[A-Za-z]/g, function (c) { return TO[FROM.indexOf(c)] || c; });
    }).join('');
    return '\u27e6' + out + ' ' + new Array(Math.max(2, Math.ceil(s.length * 0.35)) + 1).join('~') + '\u27e7';
  }

  function lookup(key) {
    for (var i = 0; i < chain.length; i++) {
      if (has.call(chain[i].strings, key)) return chain[i].strings[key];
    }
    return null;
  }
  function english(key) { return BR.strings && has.call(BR.strings, key) ? BR.strings[key] : null; }
  function fill(s, params) {
    return String(s).replace(/\{(\w+)\}/g, function (match, name) {
      return params && params[name] != null ? String(params[name]) : match;
    });
  }

  function t(key, params) {
    var s = lookup(key);
    if (s == null) {
      s = english(key);
      if (s == null) return fill(key, params);
      if (active === PSEUDO) s = pseudo(s);
    }
    return fill(s, params);
  }

  // Text whose English lives in data (guide.js, templates.js) rather than in BR.strings.
  function text(key, englishText, params) {
    var s = lookup(key);
    if (s == null) {
      s = english(key);
      if (s == null) s = englishText == null ? key : String(englishText);
      if (active === PSEUDO) s = pseudo(s);
    }
    return fill(s, params);
  }

  function hasKey(key) { return lookup(key) != null || english(key) != null; }

  function category(n, type, lang) {
    lang = lang || ruleLanguage();
    var k = lang + '|' + type;
    if (!has.call(rules, k)) {
      try { rules[k] = new Intl.PluralRules(lang, { type: type }); } catch (e) { rules[k] = null; }
    }
    return rules[k] ? rules[k].select(n) : (n === 1 ? 'one' : 'other');
  }

  // Plurals: key.one, key.few, key.many, key.other… English keeps .one and .many (".many" means "other").
  function tn(key, n, params) {
    var p = Object.assign({ n: n }, params || {});
    var cat = category(Math.abs(n), 'cardinal');
    for (var i = 0; i < chain.length; i++) {
      var s = chain[i].strings;
      if (has.call(s, key + '.' + cat)) return fill(s[key + '.' + cat], p);
      if (has.call(s, key + '.other')) return fill(s[key + '.other'], p);
    }
    var tries = [category(Math.abs(n), 'cardinal', 'en'), 'other', 'many'];
    for (var j = 0; j < tries.length; j++) {
      var e = english(key + '.' + tries[j]);
      if (e != null) return fill(active === PSEUDO ? pseudo(e) : e, p);
    }
    return key;
  }

  // Ordinals from patterns: ordinal.one "{n}st", ordinal.two "{n}nd", ordinal.few "{n}rd", ordinal.other "{n}th".
  function ordinal(n) {
    var s = lookup('ordinal.' + category(n, 'ordinal'));
    if (s == null && chain.length) s = lookup('ordinal.other');
    if (s == null) {
      s = english('ordinal.' + category(n, 'ordinal', 'en')) || english('ordinal.other') || '{n}';
      if (active === PSEUDO) s = pseudo(s);
    }
    return fill(s, { n: n });
  }

  // "Rent, Power and Phone", the way the language joins lists.
  function list(items) {
    items = (items || []).map(String);
    if (items.length < 2) return items.join('');
    try {
      if (typeof Intl.ListFormat === 'function') {
        return new Intl.ListFormat(formatLocale(), { style: 'long', type: 'conjunction' }).format(items);
      }
    } catch (e) { /* the simple join below */ }
    return items.slice(0, -1).join(', ') + t('common.and') + items[items.length - 1];
  }

  // Whole sentences joined the way the language does it (no space in Japanese or Chinese).
  function sentences(parts) {
    var sep = chain.length && typeof chain[0].sentenceSeparator === 'string' ? chain[0].sentenceSeparator : ' ';
    return parts.filter(Boolean).join(sep);
  }

  // ---------- Keys for text that lives in data ----------

  function guideKey(topicId, index, field, j) {
    return 'guide.' + topicId + (index == null ? '' : '.' + index) + '.' + field + (j == null ? '' : '.' + j);
  }

  function extractGuide(guide) {
    var out = {};
    (guide || []).forEach(function (topic) {
      out[guideKey(topic.id, null, 'title')] = topic.title;
      (topic.blocks || []).forEach(function (b, i) {
        ['p', 'example', 'tip'].forEach(function (f) { if (b[f]) out[guideKey(topic.id, i, f)] = b[f]; });
        (b.list || []).forEach(function (x, j) { out[guideKey(topic.id, i, 'list', j)] = x; });
        (b.qa || []).forEach(function (x, j) {
          out[guideKey(topic.id, i, 'q', j)] = x.q;
          out[guideKey(topic.id, i, 'a', j)] = x.a;
        });
        (b.terms || []).forEach(function (x, j) {
          out[guideKey(topic.id, i, 'term', j)] = x.term;
          out[guideKey(topic.id, i, 'meaning', j)] = x.meaning;
        });
        if (b.go) out[guideKey(topic.id, i, 'go')] = b.go.label;
      });
    });
    return out;
  }

  function extractTemplates(templates) {
    var out = {};
    Object.keys(templates || {}).forEach(function (k) {
      var set = templates[k];
      if (!set || !Array.isArray(set.bills)) return;
      set.bills.forEach(function (b) { out['tpl.bill.' + b.key] = b.name; });
      (set.everyday || []).forEach(function (e) { out['tpl.everyday.' + e.key] = e.name; });
    });
    return out;
  }

  BR.i18n = {
    PSEUDO: PSEUDO,
    register: register,
    setAvailable: setAvailable,
    available: available,
    load: load,
    setLanguage: setLanguage,
    language: language,
    choose: choose,
    chosen: chosen,
    suggest: suggest,
    formatLocale: formatLocale,
    langTag: langTag,
    dir: dir,
    t: t,
    tn: tn,
    text: text,
    has: hasKey,
    ordinal: ordinal,
    list: list,
    sentences: sentences,
    guideKey: guideKey,
    extractGuide: extractGuide,
    extractTemplates: extractTemplates
  };
  BR.t = t;
  BR.tn = tn;
})(window.BR);