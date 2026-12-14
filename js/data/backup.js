/* Dosta — backup files: plain and password-protected (DESIGN.md 7.4). */
(function (BR) {
  'use strict';

  var V = BR.validate, D = BR.dates;
  var FORMAT = 'dosta-backup';
  var FORMAT_PROTECTED = 'dosta-backup-encrypted';
  var MAX_BYTES = 5 * 1024 * 1024;

  function filename(todayIso, isProtected) {
    return 'dosta-backup-' + todayIso + (isProtected ? '-protected' : '') + '.json';
  }

  function wrap(state, todayIso) {
    return { format: FORMAT, appVersion: V.APP_VERSION, schema: state.schema, exportedAt: todayIso, data: state };
  }

  function plainText(state, todayIso) {
    return JSON.stringify(wrap(state, todayIso), null, 2);
  }

  function encryptedText(state, todayIso, password) {
    if (!BR.crypto.available()) return Promise.reject(new Error('noCrypto'));
    return BR.crypto.encryptText(JSON.stringify(wrap(state, todayIso)), password).then(function (envelope) {
      return JSON.stringify(Object.assign({
        format: FORMAT_PROTECTED, appVersion: V.APP_VERSION, schema: state.schema, exportedAt: todayIso
      }, envelope), null, 2);
    });
  }

  // Saves a file through the browser's normal download, which works offline.
  function download(text, name) {
    var blob = new Blob([text], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // Phones and tablets may ask "Download this file?" first, so the file stays available for a minute.
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  function backupNow(todayIso) {
    var name = filename(todayIso, false);
    BR.store.markBackedUp(todayIso);
    download(plainText(BR.store.get(), todayIso), name);
    return name;
  }
  
  function readFile(file) {
    return new Promise(function (resolve, reject) {
      if (file.size > MAX_BYTES) { reject(new Error('tooLarge')); return; }
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result)); };
      reader.onerror = function () { reject(new Error('unreadable')); };
      reader.readAsText(file);
    });
  }

  function summarize(data) {
    return { incomes: data.incomes.length, bills: data.bills.length, everyday: data.everyday.length, goals: data.goals.length };
  }

  function checkData(data, exportedAt) {
    var result = V.prepare(data);
    if (!result.ok) return { ok: false, error: result.error === 'newerVersion' ? 'newerVersion' : 'damaged' };
    return {
      ok: true,
      kind: 'plain',
      data: result.data,
      exportedAt: D.isValid(exportedAt) ? exportedAt : null,
      summary: summarize(result.data)
    };
  }

  // Looks at a file's text without changing anything.
  function inspect(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: 'notBackup' }; }
    if (!obj || typeof obj !== 'object') return { ok: false, error: 'notBackup' };
    if (obj.format === FORMAT_PROTECTED) {
      if (!BR.crypto.validEnvelope(obj)) return { ok: false, error: 'damaged' };
      return { ok: true, kind: 'encrypted', envelope: obj, exportedAt: D.isValid(obj.exportedAt) ? obj.exportedAt : null };
    }
    if (obj.format === FORMAT) return checkData(obj.data, obj.exportedAt);
    return { ok: false, error: 'notBackup' };
  }

  // Opens a protected backup found by inspect(). Never rejects.
  function unlock(info, password) {
    if (!BR.crypto.available()) return Promise.resolve({ ok: false, error: 'noCrypto' });
    return BR.crypto.decryptText(info.envelope, password).then(function (text) {
      var inner;
      try { inner = JSON.parse(text); } catch (e) { return { ok: false, error: 'damaged' }; }
      if (!inner || inner.format !== FORMAT) return { ok: false, error: 'damaged' };
      return checkData(inner.data, inner.exportedAt);
    }, function () {
      return { ok: false, error: 'wrongPassword' };
    });
  }

  BR.backup = {
    filename: filename,
    plainText: plainText,
    encryptedText: encryptedText,
    download: download,
    backupNow: backupNow,
    readFile: readFile,
    inspect: inspect,
    unlock: unlock
  };
})(window.BR);