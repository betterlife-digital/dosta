/* Dosta — the store: state, autosave, safety copies, undo, restore and the optional
   password lock (DESIGN.md 5, 6.5, 7.4, 7.5). */
'use strict';
(function (BR) {
  var LOCKED_FORMAT = 'dosta-locked';
  var MAX_SNAPSHOTS = 7;
  var MAX_UNDO = 20;
  var V = BR.validate, D = BR.dates;

  var prefix = 'dosta:';
  var state = null;
  var listeners = [];
  var undoStack = [];
  var saveTimer = null;
  var loadProblem = null;

  // Password lock: `lock` holds the key while the plan is open; `locked` means it hasn't been opened yet.
  var lock = null;
  var locked = false;
  var snapCache = null;
  var dataSeq = 0, snapSeq = 0;
  var dataWrite = Promise.resolve();
  var snapWrite = Promise.resolve();

  // The browser's storage, or null when it's blocked here (the app then says so and keeps working).
  function usableStorage() {
    var storage = window.localStorage;
    var probe = 'dosta:probe';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  }
  var ls = (function () {
    try { return usableStorage(); } catch (e) { return null; }
  })();
  var storageOk = !!ls;

  function key(name) { return prefix + name; }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function parseJson(text) {
    try { return JSON.parse(text); } catch (e) { return undefined; }
  }
  function read(name) {
    if (!ls) return null;
    try { return ls.getItem(key(name)); } catch (e) { return null; }
  }
  function write(name, value) {
    if (!ls) return false;
    try { ls.setItem(key(name), value); } catch (e) { return false; }   // full or blocked: callers check false
    return true;
  }
  function remove(name) {
    if (!ls) return;
    try { ls.removeItem(key(name)); } catch (e) { /* nothing to do */ }
  }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function currentTime() {
    var d = new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  // opts.prefix is only used by the test page, so tests never touch your real plan.
  function init(todayIso, opts) {
    if (opts && opts.prefix) prefix = opts.prefix;
    state = null;
    loadProblem = null;
    lock = null;
    locked = false;
    snapCache = null;
    undoStack = [];
    var raw = read('data');
    if (raw) {
      var parsed = parseJson(raw);
      if (parsed === undefined || parsed === null) {
        loadProblem = 'unreadable';
      } else if (parsed.format === LOCKED_FORMAT) {
        if (BR.crypto.validEnvelope(parsed)) locked = true;
        else loadProblem = 'unreadable';
      } else {
        var result = V.prepare(parsed);
        if (result.ok) state = result.data;
        else loadProblem = result.error || 'invalid';
      }
    }
    if (!state) state = V.emptyState(todayIso);
    return state;
  }

  function get() { return state; }
  function health() { return { storageOk: storageOk, loadProblem: loadProblem }; }
  function isLocked() { return locked; }
  function isProtected() { return !!lock || locked; }
  function subscribe(fn) { listeners.push(fn); }
  function notify() { listeners.forEach(function (fn) { fn(state); }); }

  function seal(text) {
    return BR.crypto.encryptWithKey(text, lock.key, lock.kdf).then(function (envelope) {
      return JSON.stringify(Object.assign({ format: LOCKED_FORMAT, schema: V.CURRENT_SCHEMA }, envelope));
    });
  }

  // Never writes while a plan can't be opened or is still locked, so nothing gets overwritten by accident.
  // persist() and writeSnapshots() never reject: a failed save is recorded inside them. Callers that
  // don't need to wait mark that with void.
  function persist() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    if (!ls || loadProblem || locked) return dataWrite;
    var text = JSON.stringify(state);
    var seq = ++dataSeq;
    if (!lock) {
      if (!write('data', text)) { storageOk = false; notify(); }
      dataWrite = Promise.resolve();
      return dataWrite;
    }
    dataWrite = seal(text).then(function (sealed) {
      if (seq !== dataSeq) return; // a newer save is on its way
      if (!write('data', sealed)) { storageOk = false; notify(); }
    }, function () {
      storageOk = false;
      notify();
    });
    return dataWrite;
  }

  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 250);
  }
  function flush() { if (saveTimer) void persist(); }

  // ---------- Safety copies ----------

  function readPlainSnapshots() {
    var parsed = parseJson(read('snapshots') || '[]');
    return Array.isArray(parsed) ? parsed : [];
  }

  function snapshots() {
    if (lock) return snapCache || [];
    if (locked) return [];
    return readPlainSnapshots();
  }

  function writeSnapshots(list) {
    if (!ls || loadProblem || locked) return snapWrite;
    var seq = ++snapSeq;
    if (!lock) {
      write('snapshots', JSON.stringify(list));
      snapWrite = Promise.resolve();
      return snapWrite;
    }
    snapCache = list;
    snapWrite = seal(JSON.stringify(list)).then(function (sealed) {
      if (seq === snapSeq) write('snapshots', sealed);
    }, function () { /* the plan itself is still saved */ });
    return snapWrite;
  }

  function addSnapshot(data, label) {
    var list = snapshots().slice();
    list.unshift({ date: D.today(), time: currentTime(), label: label || null, data: data });
    void writeSnapshots(list.slice(0, MAX_SNAPSHOTS));
  }

  // A copy of the plan as it was before the first change of each day.
  function maybeSnapshot(previous) {
    if (!ls || loadProblem || locked || !previous || !previous.incomes || !previous.incomes.length) return;
    var list = snapshots();
    if (list.length && list[0].date === D.today()) return;
    addSnapshot(previous, null);
  }

  // An extra copy right now, e.g. before a restore.
  function snapshotNow(label) {
    if (!ls || loadProblem || locked || !state || !state.incomes || !state.incomes.length) return;
    addSnapshot(clone(state), label);
  }

  function summarize(data) {
    return { incomes: data.incomes.length, bills: data.bills.length, everyday: data.everyday.length, goals: data.goals.length };
  }

  function listSnapshots() {
    var out = [];
    snapshots().forEach(function (snap, index) {
      var result = V.prepare(snap.data);
      if (result.ok) {
        out.push({ index: index, date: snap.date, time: snap.time || null, label: snap.label || null, summary: summarize(result.data) });
      }
    });
    return out;
  }

  // ---------- Changes ----------

  function commit(next, previous, label, noUndo) {
    maybeSnapshot(previous);
    if (!noUndo) {
      undoStack.push({ state: previous, label: label || '' });
      if (undoStack.length > MAX_UNDO) undoStack.shift();
    }
    state = next;
    scheduleSave();
    notify();
  }

  // opts: { label, silent (don't count towards the backup reminder), noUndo }
  function update(mutator, opts) {
    opts = opts || {};
    if (locked) return { ok: false, errors: [] };
    var previous = clone(state);
    var draft = clone(state);
    mutator(draft);
    var result = V.prepare(draft);
    if (!result.ok) {
      if (window.console) console.error('Dosta: change rejected', result.errors || result.error);
      return { ok: false, errors: result.errors || [] };
    }
    if (!opts.silent) {
      result.data.settings.changesSinceBackup = (result.data.settings.changesSinceBackup || 0) + 1;
    }
    commit(result.data, previous, opts.label, opts.noUndo);
    return { ok: true };
  }

  function replace(data, opts) {
    if (locked) return { ok: false, errors: [] };
    var result = V.prepare(data);
    if (!result.ok) return { ok: false, errors: result.errors || [] };
    commit(result.data, clone(state), opts && opts.label, false);
    return { ok: true };
  }

  function canUndo() { return undoStack.length > 0; }
  function undo() {
    var entry = undoStack.pop();
    if (!entry || locked) return false;
    state = entry.state;
    scheduleSave();
    notify();
    return true;
  }

  // ---------- Restore ----------

  function keepUnreadable() {
    var raw = read('data');
    if (raw) write('unreadable', raw);
  }

  // Used by the "can't open your plan" banner.
  function restoreLatestSnapshot() {
    var list = snapshots();
    for (var i = 0; i < list.length; i++) {
      var result = V.prepare(list[i].data);
      if (result.ok) {
        if (loadProblem) keepUnreadable();
        loadProblem = null;
        state = result.data;
        void persist();
        notify();
        return { ok: true, date: list[i].date };
      }
    }
    return { ok: false };
  }

  // Backup status belongs to this browser, not to the plan's content, so a restore keeps the latest one.
  function withBackupStatus(data, backupDate) {
    var copy = clone(data);
    var current = state.settings || {};
    var restored = copy.settings || {};
    var dates = [current.lastBackupAt, restored.lastBackupAt, backupDate]
      .filter(function (d) { return D.isValid(d); })
      .sort(D.compare);
    copy.settings = Object.assign({}, restored, {
      lastBackupAt: dates.length ? dates[dates.length - 1] : null,
      changesSinceBackup: backupDate ? 0 : (current.changesSinceBackup || 0) + 1
    });
    return copy;
  }

  function restoreSnapshotAt(index) {
    var item = snapshots()[index];
    if (!item) return { ok: false };
    var result = V.prepare(item.data);
    if (!result.ok) return { ok: false };
    snapshotNow('beforeRestore');
    var r = replace(withBackupStatus(result.data, null), { label: 'restore' });
    return r.ok ? { ok: true, date: item.date } : r;
  }

  // backupDate: the date the backup file was made, when known.
  function restoreFrom(data, backupDate) {
    snapshotNow('beforeRestore');
    return replace(withBackupStatus(data, backupDate || null), { label: 'restore' });
  }
  
  function startFresh(todayIso) {
    if (loadProblem) keepUnreadable();
    loadProblem = null;
    state = V.emptyState(todayIso);
    void persist();
    notify();
  }

  // ---------- Password lock ----------

  function storedEnvelope() {
    var parsed = parseJson(read('data'));
    return parsed && parsed.format === LOCKED_FORMAT && BR.crypto.validEnvelope(parsed) ? parsed : null;
  }

  function enableLock(password) {
    if (!BR.crypto.available()) return Promise.resolve({ ok: false, error: 'noCrypto' });
    if (lock || locked || loadProblem) return Promise.resolve({ ok: false, error: 'busy' });
    return BR.crypto.createKey(password).then(function (k) {
      var list = readPlainSnapshots();
      lock = { key: k.key, kdf: k.kdf };
      snapCache = list;
      remove('unreadable');
      return Promise.all([persist(), writeSnapshots(list)]);
    }).then(function () {
      notify();
      return { ok: true };
    }, function () {
      return { ok: false, error: 'failed' };
    });
  }

  function disableLock(password) {
    if (!lock) return Promise.resolve({ ok: false, error: 'notProtected' });
    return dataWrite.then(function () {
      var envelope = storedEnvelope();
      if (!envelope) throw new Error('damaged');
      return BR.crypto.decryptText(envelope, password);
    }).then(function () {
      var list = snapCache || [];
      lock = null;
      snapCache = null;
      dataSeq++;
      snapSeq++;
      write('data', JSON.stringify(state));
      write('snapshots', JSON.stringify(list));
      notify();
      return { ok: true };
    }, function () {
      return { ok: false, error: 'wrongPassword' };
    });
  }

  // Saves anything pending, then forgets the plan and the key until the password is entered again.
  function lockNow() {
    if (!lock) return Promise.resolve(false);
    if (saveTimer) void persist();
    return Promise.all([dataWrite, snapWrite]).then(function () {
      lock = null;
      locked = true;
      snapCache = null;
      undoStack = [];
      state = V.emptyState(D.today());
      notify();
      return true;
    });
  }

  function openSnapshots(k) {
    var parsed = parseJson(read('snapshots') || '[]');
    if (Array.isArray(parsed)) return Promise.resolve(parsed);
    if (parsed && parsed.format === LOCKED_FORMAT && BR.crypto.validEnvelope(parsed)) {
      return BR.crypto.decryptWithKey(parsed, k).then(function (text) {
        var list = parseJson(text);
        return Array.isArray(list) ? list : [];
      }, function () { return []; });
    }
    return Promise.resolve([]);
  }

  function unlock(password) {
    if (!locked) return Promise.resolve({ ok: true });
    var envelope = storedEnvelope();
    if (!envelope) return Promise.resolve({ ok: false, error: 'damaged' });
    var k = null;
    return BR.crypto.keyFromEnvelope(envelope, password).then(function (derived) {
      k = derived;
      return BR.crypto.decryptWithKey(envelope, derived);
    }).then(function (text) {
      var result = V.prepare(parseJson(text));
      if (!result.ok) return { ok: false, error: 'damaged' };
      return openSnapshots(k).then(function (list) {
        lock = { key: k, kdf: envelope.kdf };
        snapCache = list;
        state = result.data;
        locked = false;
        undoStack = [];
        notify();
        return { ok: true };
      });
    }, function () {
      return { ok: false, error: 'wrongPassword' };
    });
  }

  // For a forgotten password: permanently removes the locked plan and its safety copies.
  function forgetLockedPlan(todayIso) {
    remove('data');
    remove('snapshots');
    remove('unreadable');
    lock = null;
    locked = false;
    snapCache = null;
    undoStack = [];
    loadProblem = null;
    dataSeq++;
    snapSeq++;
    state = V.emptyState(todayIso);
    notify();
  }

  // ---------- Helpers for the screens ----------

  // Ids only need to be unique on this device. Older browsers without randomUUID still have
  // getRandomValues; the counter is a last resort that keeps ids unique within a visit.
  var idCount = 0;
  function randomPart() {
    var c = window.crypto;
    if (c && typeof c.randomUUID === 'function') return c.randomUUID();
    idCount++;
    if (c && typeof c.getRandomValues === 'function') {
      return Array.prototype.map.call(c.getRandomValues(new Uint32Array(3)), function (n) {
        return n.toString(36);
      }).join('') + idCount.toString(36);
    }
    return Date.now().toString(36) + '-' + idCount.toString(36);
  }

  function newId(prefixText) {
    return prefixText + '_' + randomPart();
  }

  function statusOf(v) { return typeof v === 'string' ? v : v && v.status; }

  // A new balance snapshot: everything ticked so far is now part of it (DESIGN.md 3.3).
  function setBalance(cents, todayIso, pendingPayCents) {
    var cutoff = D.addDays(todayIso, -120);
    return update(function (d) {
      d.balance = { amountCents: cents, asOf: todayIso, pendingPayCents: pendingPayCents || 0 };
      d.bills.forEach(function (bill) {
        var statuses = bill.occurrenceStatus || {};
        Object.keys(statuses).forEach(function (date) {
          if (date < cutoff) { delete statuses[date]; return; }
          if (statusOf(statuses[date]) === 'paid') statuses[date] = { status: 'paid', inSnapshot: true };
        });
        bill.occurrenceStatus = statuses;
      });
      Object.keys(d.paydayChecks).forEach(function (period) {
        if (period < cutoff) { delete d.paydayChecks[period]; return; }
        var checks = d.paydayChecks[period];
        Object.keys(checks).forEach(function (goalId) {
          var v = checks[goalId];
          if (v === true) checks[goalId] = { done: true, amountCents: null, inSnapshot: true };
          else if (v && v.done) v.inSnapshot = true;
        });
      });
      d.spends = [];
    }, { label: 'balance' });
  }

  function addSpend(cents, note, todayIso) {
    return update(function (d) {
      d.spends.push({ date: todayIso, amountCents: cents, note: note || '' });
    }, { label: 'spend' });
  }

  // status: 'paid', 'unpaid' or null (back to the default rules)
  function setBillStatus(billId, dateIso, status) {
    return update(function (d) {
      var bill = d.bills.filter(function (b) { return b.id === billId; })[0];
      if (!bill) return;
      bill.occurrenceStatus = bill.occurrenceStatus || {};
      if (status === 'paid') bill.occurrenceStatus[dateIso] = { status: 'paid', inSnapshot: false };
      else if (status === 'unpaid') bill.occurrenceStatus[dateIso] = 'unpaid';
      else delete bill.occurrenceStatus[dateIso];
    }, { label: 'billStatus' });
  }

  function saveItem(listName, item) {
    return update(function (d) {
      var list = d[listName];
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === item.id) { list[i] = item; return; }
      }
      list.push(item);
    }, { label: 'save' });
  }

  function removeItem(listName, id) {
    return update(function (d) {
      d[listName] = d[listName].filter(function (x) { return x.id !== id; });
    }, { label: 'remove' });
  }

  function markBackedUp(todayIso) {
    return update(function (d) {
      d.settings.lastBackupAt = todayIso;
      d.settings.changesSinceBackup = 0;
    }, { label: 'backup', silent: true, noUndo: true });
  }

  BR.store = {
    init: init,
    get: get,
    health: health,
    isLocked: isLocked,
    isProtected: isProtected,
    subscribe: subscribe,
    update: update,
    replace: replace,
    undo: undo,
    canUndo: canUndo,
    flush: flush,
    snapshotNow: snapshotNow,
    listSnapshots: listSnapshots,
    restoreLatestSnapshot: restoreLatestSnapshot,
    restoreSnapshotAt: restoreSnapshotAt,
    restoreFrom: restoreFrom,
    startFresh: startFresh,
    enableLock: enableLock,
    disableLock: disableLock,
    lockNow: lockNow,
    unlock: unlock,
    forgetLockedPlan: forgetLockedPlan,
    newId: newId,
    setBalance: setBalance,
    addSpend: addSpend,
    setBillStatus: setBillStatus,
    saveItem: saveItem,
    removeItem: removeItem,
    markBackedUp: markBackedUp
  };
})(window.BR);