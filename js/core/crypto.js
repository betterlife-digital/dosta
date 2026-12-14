/* Dosta — password protection with the browser's built-in Web Crypto (DESIGN.md 7.4, 7.5).
   PBKDF2-SHA-256 (600,000 iterations, 16-byte salt) → AES-GCM 256-bit key, new 12-byte IV for every save. */
(function (BR) {
  'use strict';

  var ITERATIONS = 600000;

  function available() {
    return !!(window.isSecureContext && window.crypto && window.crypto.subtle &&
              window.crypto.getRandomValues && window.TextEncoder && window.TextDecoder);
  }

  function toBase64(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  }

  function fromBase64(text) {
    var s = atob(text);
    var out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  function deriveKey(password, salt, iterations) {
    var subtle = window.crypto.subtle;
    return subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
      .then(function (base) {
        return subtle.deriveKey(
          { name: 'PBKDF2', salt: salt, iterations: iterations, hash: 'SHA-256' },
          base,
          { name: 'AES-GCM', length: 256 },
          false,
          ['encrypt', 'decrypt']);
      });
  }

  // A new key with a new random salt. Resolves to { key, kdf }.
  function createKey(password) {
    var salt = window.crypto.getRandomValues(new Uint8Array(16));
    return deriveKey(password, salt, ITERATIONS).then(function (key) {
      return { key: key, kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: ITERATIONS, salt: toBase64(salt) } };
    });
  }

  // The key that belongs to an existing envelope (wrong password = a different key).
  function keyFromEnvelope(envelope, password) {
    return Promise.resolve().then(function () {
      return deriveKey(password, fromBase64(envelope.kdf.salt), envelope.kdf.iterations);
    });
  }

  function encryptWithKey(text, key, kdf) {
    var iv = window.crypto.getRandomValues(new Uint8Array(12));
    return window.crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(text))
      .then(function (buffer) {
        return { kdf: kdf, cipher: 'AES-GCM', iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(buffer)) };
      });
  }

  // Rejects if the key is wrong or the data was changed.
  function decryptWithKey(envelope, key) {
    return Promise.resolve().then(function () {
      return window.crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(envelope.iv) }, key, fromBase64(envelope.ciphertext));
    }).then(function (buffer) {
      return new TextDecoder().decode(buffer);
    });
  }

  function encryptText(text, password) {
    return createKey(password).then(function (k) { return encryptWithKey(text, k.key, k.kdf); });
  }

  function decryptText(envelope, password) {
    return keyFromEnvelope(envelope, password).then(function (key) { return decryptWithKey(envelope, key); });
  }

  function validEnvelope(o) {
    return !!(o && o.kdf && o.kdf.name === 'PBKDF2' && o.kdf.hash === 'SHA-256' &&
      typeof o.kdf.salt === 'string' && typeof o.kdf.iterations === 'number' &&
      o.kdf.iterations >= 100000 && o.kdf.iterations <= 5000000 &&
      typeof o.iv === 'string' && typeof o.ciphertext === 'string');
  }

  BR.crypto = {
    ITERATIONS: ITERATIONS,
    available: available,
    createKey: createKey,
    keyFromEnvelope: keyFromEnvelope,
    encryptWithKey: encryptWithKey,
    decryptWithKey: decryptWithKey,
    encryptText: encryptText,
    decryptText: decryptText,
    validEnvelope: validEnvelope
  };
})(window.BR);