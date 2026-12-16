/* Dosta — QR codes, made on this device (ISO/IEC 18004, byte mode). Used by crypto.html to show
   wallet addresses; nothing is fetched or sent anywhere.

   BR.qr.make(text, level) returns { size, dark(x, y) } for the smallest version that fits.
   level is 'L', 'M' (the default), 'Q' or 'H': how much of the code can be damaged and still read. */
(function (BR) {
  'use strict';

  var LEVELS = { L: 0, M: 1, Q: 2, H: 3 };
  var FORMAT_BITS = [1, 0, 3, 2];   // L, M, Q, H as written into the format information

  // Error correction codewords per block, and number of blocks, by level then version (1–40).
  var ECC_PER_BLOCK = [
    [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
  ];
  var BLOCKS = [
    [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
    [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
    [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
  ];

  function utf8(text) {
    if (typeof TextEncoder !== 'undefined') return Array.prototype.slice.call(new TextEncoder().encode(text));
    var s = unescape(encodeURIComponent(text));
    var out = [];
    for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }

  function bit(value, i) { return ((value >>> i) & 1) !== 0; }

  // Modules available for data and error correction, before the function patterns are taken out.
  function rawModules(ver) {
    var result = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      var align = Math.floor(ver / 7) + 2;
      result -= (25 * align - 10) * align - 55;
      if (ver >= 7) result -= 36;
    }
    return result;
  }

  function dataCodewords(ver, lvl) {
    return Math.floor(rawModules(ver) / 8) - ECC_PER_BLOCK[lvl][ver] * BLOCKS[lvl][ver];
  }

  // ---------- Reed–Solomon over GF(2^8), polynomial 0x11D ----------

  function gfMul(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }

  function divisor(degree) {
    var result = [];
    for (var i = 0; i < degree - 1; i++) result.push(0);
    result.push(1);
    var root = 1;
    for (var k = 0; k < degree; k++) {
      for (var j = 0; j < degree; j++) {
        result[j] = gfMul(result[j], root);
        if (j + 1 < degree) result[j] ^= result[j + 1];
      }
      root = gfMul(root, 0x02);
    }
    return result;
  }

  function remainder(data, div) {
    var result = div.map(function () { return 0; });
    data.forEach(function (b) {
      var factor = b ^ result.shift();
      result.push(0);
      for (var i = 0; i < div.length; i++) result[i] ^= gfMul(div[i], factor);
    });
    return result;
  }

  function withErrorCorrection(data, ver, lvl) {
    var numBlocks = BLOCKS[lvl][ver];
    var eccLen = ECC_PER_BLOCK[lvl][ver];
    var raw = Math.floor(rawModules(ver) / 8);
    var numShort = numBlocks - raw % numBlocks;
    var shortLen = Math.floor(raw / numBlocks);
    var div = divisor(eccLen);
    var blocks = [];
    for (var i = 0, k = 0; i < numBlocks; i++) {
      var dat = data.slice(k, k + shortLen - eccLen + (i < numShort ? 0 : 1));
      k += dat.length;
      var ecc = remainder(dat, div);
      if (i < numShort) dat.push(0);
      blocks.push(dat.concat(ecc));
    }
    var result = [];
    for (var n = 0; n < blocks[0].length; n++) {
      for (var b = 0; b < blocks.length; b++) {
        if (n !== shortLen - eccLen || b >= numShort) result.push(blocks[b][n]);
      }
    }
    return result;
  }

  // ---------- Data ----------

  function encodeData(bytes, ver, lvl) {
    var capacity = dataCodewords(ver, lvl) * 8;
    var bits = [];
    function put(value, length) { for (var i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1); }
    put(4, 4);                                 // byte mode
    put(bytes.length, ver <= 9 ? 8 : 16);
    bytes.forEach(function (b) { put(b, 8); });
    put(0, Math.min(4, capacity - bits.length));
    put(0, (8 - bits.length % 8) % 8);
    var pad = 0xEC;
    while (bits.length < capacity) {   // fill up with 0xEC and 0x11, taking turns
      put(pad, 8);
      pad ^= 0xEC ^ 0x11;
    }
    var out = [];
    for (var i = 0; i < bits.length; i += 8) {
      var v = 0;
      for (var j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
      out.push(v);
    }
    return out;
  }

  // ---------- Drawing ----------

  function alignmentPositions(ver, size) {
    if (ver === 1) return [];
    var count = Math.floor(ver / 7) + 2;
    var step = Math.floor((ver * 8 + count * 3 + 5) / (count * 4 - 4)) * 2;
    var result = [6];
    var pos = size - 7;
    while (result.length < count) {
      result.splice(1, 0, pos);
      pos -= step;
    }
    return result;
  }

  function Grid(ver) {
    this.ver = ver;
    this.size = ver * 4 + 17;
    this.dark = [];
    this.fixed = [];
    for (var y = 0; y < this.size; y++) {
      this.dark.push(new Array(this.size).fill(false));
      this.fixed.push(new Array(this.size).fill(false));
    }
  }

  Grid.prototype.setFixed = function (x, y, dark) {
    this.dark[y][x] = dark;
    this.fixed[y][x] = true;
  };

  Grid.prototype.drawPatterns = function () {
    var size = this.size;
    var self = this;
    for (var i = 0; i < size; i++) {
      this.setFixed(6, i, i % 2 === 0);
      this.setFixed(i, 6, i % 2 === 0);
    }
    [[3, 3], [size - 4, 3], [3, size - 4]].forEach(function (c) {
      for (var dy = -4; dy <= 4; dy++) {
        for (var dx = -4; dx <= 4; dx++) {
          var dist = Math.max(Math.abs(dx), Math.abs(dy));
          var x = c[0] + dx;
          var y = c[1] + dy;
          if (x >= 0 && x < size && y >= 0 && y < size) self.setFixed(x, y, dist !== 2 && dist !== 4);
        }
      }
    });
    var align = alignmentPositions(this.ver, size);
    var last = align.length - 1;
    align.forEach(function (ay, i) {
      align.forEach(function (ax, j) {
        if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
        for (var dy = -2; dy <= 2; dy++) {
          for (var dx = -2; dx <= 2; dx++) self.setFixed(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      });
    });
    this.drawFormat(0, 0);
    if (this.ver >= 7) {
      var rem = this.ver;
      for (var k = 0; k < 12; k++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      var bits = this.ver << 12 | rem;
      for (var n = 0; n < 18; n++) {
        var a = size - 11 + n % 3;
        var b = Math.floor(n / 3);
        this.setFixed(a, b, bit(bits, n));
        this.setFixed(b, a, bit(bits, n));
      }
    }
  };

  Grid.prototype.drawFormat = function (lvl, mask) {
    var data = FORMAT_BITS[lvl] << 3 | mask;
    var rem = data;
    for (var k = 0; k < 10; k++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    var bits = (data << 10 | rem) ^ 0x5412;
    var size = this.size;
    var i;
    for (i = 0; i <= 5; i++) this.setFixed(8, i, bit(bits, i));
    this.setFixed(8, 7, bit(bits, 6));
    this.setFixed(8, 8, bit(bits, 7));
    this.setFixed(7, 8, bit(bits, 8));
    for (i = 9; i < 15; i++) this.setFixed(14 - i, 8, bit(bits, i));
    for (i = 0; i < 8; i++) this.setFixed(size - 1 - i, 8, bit(bits, i));
    for (i = 8; i < 15; i++) this.setFixed(8, size - 15 + i, bit(bits, i));
    this.setFixed(8, size - 8, true);
  };

  Grid.prototype.drawCodewords = function (codewords) {
    var size = this.size;
    var i = 0;
    var total = codewords.length * 8;
    var right = size - 1;
    while (right >= 1) {   // two columns at a time, from the right
      if (right === 6) right = 5;   // step over the vertical timing pattern
      for (var vert = 0; vert < size; vert++) {
        for (var j = 0; j < 2; j++) {
          var x = right - j;
          var upward = ((right + 1) & 2) === 0;
          var y = upward ? size - 1 - vert : vert;
          if (!this.fixed[y][x] && i < total) {
            this.dark[y][x] = bit(codewords[i >>> 3], 7 - (i & 7));
            i++;
          }
        }
      }
      right -= 2;
    }
  };

  var MASKS = [
    function (x, y) { return (x + y) % 2 === 0; },
    function (x, y) { return y % 2 === 0; },
    function (x) { return x % 3 === 0; },
    function (x, y) { return (x + y) % 3 === 0; },
    function (x, y) { return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; },
    function (x, y) { return x * y % 2 + x * y % 3 === 0; },
    function (x, y) { return (x * y % 2 + x * y % 3) % 2 === 0; },
    function (x, y) { return ((x + y) % 2 + x * y % 3) % 2 === 0; }
  ];

  Grid.prototype.applyMask = function (mask) {
    for (var y = 0; y < this.size; y++) {
      for (var x = 0; x < this.size; x++) {
        if (!this.fixed[y][x] && MASKS[mask](x, y)) this.dark[y][x] = !this.dark[y][x];
      }
    }
  };

  // How hard a mask makes the code to read (lower is better), from the standard's four rules.
  Grid.prototype.penalty = function () {
    var size = this.size;
    var dark = this.dark;
    var score = 0;
    var darkCount = 0;
    var FINDER = [1, 0, 1, 1, 1, 0, 1];
    function line(get) {
      var s = 0;
      var run = 1;
      for (var i = 1; i <= size; i++) {
        if (i < size && get(i) === get(i - 1)) { run++; continue; }
        if (run >= 5) s += 3 + (run - 5);
        run = 1;
      }
      // Finder-like patterns 1:1:3:1:1 with four light modules on either side.
      for (var start = -4; start + 11 <= size + 4; start++) {
        var match = true;
        for (var k = 0; k < 7 && match; k++) match = cell(get, start + 4 + k) === FINDER[k];
        if (!match) continue;
        var before = true;
        var after = true;
        for (var m = 0; m < 4; m++) {
          if (cell(get, start + m) !== 0) before = false;
          if (cell(get, start + 11 + m) !== 0) after = false;
        }
        if (before) s += 40;
        if (after) s += 40;
      }
      return s;
    }
    function cell(get, i) { return i < 0 || i >= size ? 0 : (get(i) ? 1 : 0); }
    function row(y) { return function (x) { return dark[y][x]; }; }
    function column(x) { return function (y) { return dark[y][x]; }; }
    for (var n = 0; n < size; n++) {
      score += line(row(n));
      score += line(column(n));
    }
    for (var yy = 0; yy < size - 1; yy++) {
      for (var xx = 0; xx < size - 1; xx++) {
        var c = dark[yy][xx];
        if (c === dark[yy][xx + 1] && c === dark[yy + 1][xx] && c === dark[yy + 1][xx + 1]) score += 3;
      }
    }
    for (var r = 0; r < size; r++) for (var q = 0; q < size; q++) if (dark[r][q]) darkCount++;
    var total = size * size;
    score += (Math.ceil(Math.abs(darkCount * 20 - total * 10) / total) - 1) * 10;
    return score;
  };

  function make(text, level, forceMask) {
    var lvl = LEVELS[level || 'M'];
    if (lvl === undefined) throw new Error('QR level must be L, M, Q or H');
    var bytes = utf8(String(text));
    var ver = 1;
    while (ver <= 40 && 4 + (ver <= 9 ? 8 : 16) + bytes.length * 8 > dataCodewords(ver, lvl) * 8) ver++;
    if (ver > 40) throw new Error('Too long for a QR code');
    var grid = new Grid(ver);
    grid.drawPatterns();
    grid.drawCodewords(withErrorCorrection(encodeData(bytes, ver, lvl), ver, lvl));
    var mask = forceMask;
    if (mask === undefined) {
      var best = Infinity;
      for (var m = 0; m < 8; m++) {
        grid.applyMask(m);
        grid.drawFormat(lvl, m);
        var p = grid.penalty();
        if (p < best) { best = p; mask = m; }
        grid.applyMask(m);
      }
    }
    grid.applyMask(mask);
    grid.drawFormat(lvl, mask);
    return {
      version: ver,
      mask: mask,
      size: grid.size,
      dark: function (x, y) { return x >= 0 && y >= 0 && x < grid.size && y < grid.size && grid.dark[y][x]; }
    };
  }

  BR.qr = { make: make };
})(window.BR);
