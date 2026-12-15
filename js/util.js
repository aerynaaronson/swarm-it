/* SWARM IT — util.js
   Small helpers shared by every other file. Plain script (no modules) so the
   game runs straight from file:// when you double-click index.html. */

var SW = (typeof SW !== 'undefined') ? SW : {};

(function () {
  // Nothing in the game is allowed to reach a quintillion, so the list stops at Qa.
  var SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa'];

  var LONG = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion',
    'quintillion', 'sextillion', 'septillion', 'octillion', 'nonillion', 'decillion',
    'undecillion', 'duodecillion', 'tredecillion', 'quattuordecillion',
    'quindecillion', 'sexdecillion', 'septendecillion', 'octodecillion',
    'novemdecillion', 'vigintillion'];

  SW.settings = { notation: 'short' };
  SW.VERSION = '2.1.0';
  // Where the game lives online. If the repository gets another name,
  // change these two lines and the og:/twitter: tags in index.html.
  SW.SITE = 'https://aerynaaronson.github.io/swarm-it/';
  SW.REPO = 'https://github.com/aerynaaronson/swarm-it';

  // Short number: 1.23M, 45.6B. Integers under 1,000 print without decimals.
  SW.fmt = function (n, dec) {
    if (dec === undefined) dec = 2;
    if (n === null || n === undefined || isNaN(n)) return '0';
    if (!isFinite(n)) return n > 0 ? '∞' : '-∞';
    var neg = n < 0; n = Math.abs(n);
    var out;
    if (n < 1000) {
      out = (n < 10 && dec > 0 && n % 1 !== 0) ? n.toFixed(Math.min(dec, 2)) :
        (n % 1 === 0 ? String(n) : n.toFixed(n < 100 ? 1 : 0));
      if (out.indexOf('.') > -1) out = out.replace(/\.?0+$/, '');
    } else if (SW.settings.notation === 'sci') {
      out = n.toExponential(2).replace('e+', 'e');
    } else {
      var tier = Math.floor(Math.log10(n) / 3);
      if (tier >= SUFFIX.length) {
        out = n.toExponential(2).replace('e+', 'e');
      } else {
        var scaled = n / Math.pow(10, tier * 3);
        var d = scaled >= 100 ? 1 : 2;
        out = scaled.toFixed(d).replace(/\.?0+$/, '') + SUFFIX[tier];
      }
    }
    return (neg ? '-' : '') + out;
  };

  // Whole numbers with thousands separators until they get silly.
  SW.fmtInt = function (n) {
    if (!isFinite(n)) return '∞';
    n = Math.floor(n);
    if (Math.abs(n) < 1e6) return n.toLocaleString('en-US');
    return SW.fmt(n);
  };

  // Money. Cents while it's small, short notation once it's big.
  SW.usd = function (n) {
    if (!isFinite(n)) return '$∞';
    var neg = n < 0; n = Math.abs(n);
    var s;
    if (n < 1e6) {
      s = n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } else {
      s = SW.fmt(n);
    }
    return (neg ? '-$' : '$') + s;
  };

  // Money without cents, for tight spots: $8,215 or $1.2M.
  SW.usd0 = function (n) {
    if (!isFinite(n)) return '$∞';
    n = Math.max(0, n);
    if (n < 100) return '$' + n.toFixed(2);
    if (n < 1e6) return '$' + Math.floor(n).toLocaleString('en-US');
    return '$' + SW.fmt(n);
  };

  // Spoken-out version for chat ("8.2 million dollars").
  SW.spoken = function (n) {
    if (n < 1000) return Math.floor(n).toString();
    var tier = Math.floor(Math.log10(n) / 3);
    if (tier >= LONG.length) return n.toExponential(1);
    var scaled = n / Math.pow(10, tier * 3);
    return (scaled >= 100 ? Math.round(scaled) : scaled.toFixed(1).replace(/\.0$/, '')) + ' ' + LONG[tier];
  };

  SW.fmtTime = function (s) {
    s = Math.max(0, Math.floor(s));
    if (s < 60) return s + 's';
    var m = Math.floor(s / 60), r = s % 60;
    if (m < 60) return m + 'm ' + (r < 10 ? '0' : '') + r + 's';
    var h = Math.floor(m / 60); m = m % 60;
    if (h < 48) return h + 'h ' + (m < 10 ? '0' : '') + m + 'm';
    return Math.floor(h / 24) + 'd ' + (h % 24) + 'h';
  };

  // "Perfection" never reaches 100%. We render it from the number of nines so
  // the string keeps growing long after floating point gives up.
  SW.perfectionString = function (nines) {
    if (nines <= 0) return '0.00%';
    if (nines < 2) {
      var p = (1 - Math.pow(10, -nines)) * 100;
      var s = p.toFixed(2);
      if (s === '100.00') s = '99.99';
      return s + '%';
    }
    var k = Math.floor(nines), f = nines - k;
    var tail = Math.floor((1 - Math.pow(10, -f)) * 1000);
    if (tail > 999) tail = 999;
    var tailStr = ('00' + tail).slice(-3);
    var extra = k - 2;
    var nineStr;
    if (extra <= 24) nineStr = new Array(extra + 1).join('9');
    else nineStr = '9999…(' + SW.fmtInt(extra) + ' nines)…';
    return '99.' + nineStr + tailStr + '%';
  };

  SW.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  SW.rand = function (a, b) { return a + Math.random() * (b - a); };
  SW.randi = function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); };
  SW.chance = function (p) { return Math.random() < p; };
  SW.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };

  // Weighted pick: items are [weight, value] pairs or objects with .w
  SW.wpick = function (items) {
    var total = 0, i;
    for (i = 0; i < items.length; i++) total += (items[i].w !== undefined ? items[i].w : items[i][0]);
    var r = Math.random() * total;
    for (i = 0; i < items.length; i++) {
      var w = items[i].w !== undefined ? items[i].w : items[i][0];
      if ((r -= w) <= 0) return items[i].w !== undefined ? items[i] : items[i][1];
    }
    var last = items[items.length - 1];
    return last.w !== undefined ? last : last[1];
  };

  // Fill "{a} and {b}" from a table of generator functions or arrays.
  SW.fill = function (tpl, table) {
    return tpl.replace(/\{(\w+)\}/g, function (m, key) {
      var v = table[key];
      if (v === undefined) return m;
      if (typeof v === 'function') return v();
      if (Array.isArray(v)) return SW.pick(v);
      return String(v);
    });
  };

  // Seeded random numbers, so generated content (endless models) is stable.
  SW.seeded = function (seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  SW.spick = function (rng, arr) { return arr[Math.floor(rng() * arr.length)]; };

  SW.cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };

  SW.uid = (function () { var n = 0; return function () { n++; return Date.now().toString(36) + n.toString(36); }; })();

  SW.esc = function (s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  };
})();
