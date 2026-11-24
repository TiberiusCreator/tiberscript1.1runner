(function (root) {
  "use strict";

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }


  function Pix(w, h, data) {
    this.w = w;
    this.h = h;
    this.data = data || new Uint8ClampedArray(w * h * 4);
  }
  Pix.prototype.inside = function (x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; };
  Pix.prototype.index = function (x, y) { return (y * this.w + x) * 4; };
  Pix.prototype.alpha = function (x, y) { return this.inside(x, y) ? this.data[(y * this.w + x) * 4 + 3] : 0; };
  Pix.prototype.get = function (x, y) {
    if (!this.inside(x, y)) return [0, 0, 0, 0];
    var i = (y * this.w + x) * 4, d = this.data;
    return [d[i], d[i + 1], d[i + 2], d[i + 3]];
  };
  Pix.prototype.set = function (x, y, c, a) {
    if (!this.inside(x, y)) return;
    var i = (y * this.w + x) * 4, d = this.data;
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
    d[i + 3] = a !== undefined ? a : (c[3] !== undefined ? c[3] : 255);
  };
  Pix.prototype.clear = function (x, y) { if (this.inside(x, y)) this.data[(y * this.w + x) * 4 + 3] = 0; };
  Pix.prototype.clone = function () { return new Pix(this.w, this.h, new Uint8ClampedArray(this.data)); };
  Pix.prototype.fill = function (c) { for (var y = 0; y < this.h; y++) for (var x = 0; x < this.w; x++) this.set(x, y, c); return this; };
  Pix.prototype.blit = function (src, dx, dy) {
    dx = dx || 0; dy = dy || 0;
    for (var y = 0; y < src.h; y++) {
      for (var x = 0; x < src.w; x++) {
        var tx = x + dx, ty = y + dy;
        if (!this.inside(tx, ty)) continue;
        var s = (y * src.w + x) * 4, a = src.data[s + 3];
        if (!a) continue;
        var t = (ty * this.w + tx) * 4;
        if (a === 255) { this.data[t] = src.data[s]; this.data[t + 1] = src.data[s + 1]; this.data[t + 2] = src.data[s + 2]; this.data[t + 3] = 255; continue; }
        var ta = this.data[t + 3] / 255, sa = a / 255, oa = sa + ta * (1 - sa);
        for (var k = 0; k < 3; k++) this.data[t + k] = (src.data[s + k] * sa + this.data[t + k] * ta * (1 - sa)) / oa;
        this.data[t + 3] = oa * 255;
      }
    }
    return this;
  };
  Pix.prototype.sameColor = function (x, y, c) {
    var i = (y * this.w + x) * 4, d = this.data;
    return d[i] === c[0] && d[i + 1] === c[1] && d[i + 2] === c[2] && d[i + 3] === (c[3] === undefined ? 255 : c[3]);
  };


  function rgb(c) {
    if (Array.isArray(c) || (c && c.length >= 3 && typeof c !== "string")) return [c[0] | 0, c[1] | 0, c[2] | 0];
    if (typeof c === "number") return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
    var s = String(c || "").trim();
    var m = /^#?([0-9a-f]{3})$/i.exec(s);
    if (m) return [parseInt(m[1][0] + m[1][0], 16), parseInt(m[1][1] + m[1][1], 16), parseInt(m[1][2] + m[1][2], 16)];
    m = /^#?([0-9a-f]{6})/i.exec(s);
    if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)];
    m = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(s);
    if (m) return [Math.round(+m[1]), Math.round(+m[2]), Math.round(+m[3])];
    return [255, 255, 255];
  }
  function hex(c) {
    return "#" + c.slice(0, 3).map(function (v) { var h = clamp(Math.round(v), 0, 255).toString(16); return h.length < 2 ? "0" + h : h; }).join("");
  }

  function rgbToHsl(c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, h = 0, s = 0;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }
  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    function f(p, q, t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    if (s === 0) return [l * 255, l * 255, l * 255].map(Math.round);
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return [f(p, q, h + 1 / 3), f(p, q, h), f(p, q, h - 1 / 3)].map(function (v) { return Math.round(v * 255); });
  }

  function toLinear(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function fromLinear(v) { return (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255; }
  function rgbToOklab(c) {
    var r = toLinear(c[0]), g = toLinear(c[1]), b = toLinear(c[2]);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function oklabToLinear(L, a, b) {
    var l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
    var m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
    var s = Math.pow(L - 0.0894841775 * a - 1.2914855480 * b, 3);
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  }
  function lchToRgb(L, C, h) {
    L = clamp(L, 0, 1);
    var hr = h * Math.PI / 180, c = C;
    for (var k = 0; k < 24; k++) {
      var lin = oklabToLinear(L, c * Math.cos(hr), c * Math.sin(hr));
      if (lin[0] >= -0.0005 && lin[0] <= 1.0005 && lin[1] >= -0.0005 && lin[1] <= 1.0005 && lin[2] >= -0.0005 && lin[2] <= 1.0005 || c < 0.001) {
        return lin.map(function (v) { return clamp(Math.round(fromLinear(clamp(v, 0, 1))), 0, 255); });
      }
      c *= 0.85;
    }
    var g = clamp(Math.round(fromLinear(L * L * L)), 0, 255);
    return [g, g, g];
  }
  function rgbToLch(c) {
    var lab = rgbToOklab(c);
    var C = Math.sqrt(lab[1] * lab[1] + lab[2] * lab[2]);
    var h = Math.atan2(lab[2], lab[1]) * 180 / Math.PI;
    return [lab[0], C, (h + 360) % 360];
  }
  function distance(a, b) {
    var p = rgbToOklab(a), q = rgbToOklab(b);
    var dl = p[0] - q[0], da = p[1] - q[1], db = p[2] - q[2];
    return Math.sqrt(dl * dl + da * da + db * db);
  }
  function nearest(c, palette) {
    var p = rgbToOklab(c), best = 0, bd = 1e9;
    for (var i = 0; i < palette.length; i++) {
      var q = palette[i].lab || (palette[i].lab = rgbToOklab(palette[i]));
      var dl = p[0] - q[0], da = p[1] - q[1], db = p[2] - q[2], d = dl * dl * 1.4 + da * da + db * db;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  function hueToward(h, target, step) {
    var d = ((target - h + 540) % 360) - 180;
    if (Math.abs(d) <= Math.abs(step)) return target;
    return (h + Math.sign(d) * Math.abs(step) + 360) % 360;
  }

  var WARM = 85, COOL = 285;
  function ramp(base, n, opts) {
    opts = opts || {};
    base = rgb(base);
    n = Math.max(1, n | 0);
    var at = opts.at === undefined ? Math.floor((n - 1) / 2) : clamp(opts.at, 0, n - 1);
    var lch = rgbToLch(base);
    var L = lch[0], C = lch[1], h = lch[2];
    var shift = opts.hueShift === undefined ? 1 : opts.hueShift;
    var span = opts.span === undefined ? 0.62 : opts.span;
    var down = at > 0 ? Math.min(L - 0.12, span * (at / Math.max(1, n - 1))) / at : 0;
    var up = at < n - 1 ? Math.min(0.97 - L, span * ((n - 1 - at) / Math.max(1, n - 1))) / (n - 1 - at) : 0;
    down = Math.max(down, 0.02);
    up = Math.max(up, 0.02);
    var out = [];
    for (var i = 0; i < n; i++) {
      var k = i - at;
      if (k === 0) { out.push(base.slice()); continue; }
      var Lk = k < 0 ? L + k * down : L + k * up;
      var grey = C < 0.02;
      var hk = grey ? h : hueToward(h, k < 0 ? COOL : WARM, Math.abs(k) * 11 * shift);
      var Ck = grey ? C + (k < 0 ? 0.012 : 0.006) * Math.abs(k) * shift : C * (1 - 0.1 * Math.abs(k) / Math.max(1, n / 2)) + (k < 0 ? 0.008 : 0) * shift;
      out.push(lchToRgb(Lk, Math.max(0, Ck), grey && shift ? (k < 0 ? COOL : WARM) : hk));
    }
    return out;
  }
  function lighter(c, steps) { return ramp(c, 1 + 2 * Math.max(1, steps), { at: Math.max(1, steps) })[2 * Math.max(1, steps)]; }
  function darker(c, steps) { return ramp(c, 1 + 2 * Math.max(1, steps), { at: Math.max(1, steps) })[0]; }
  function shade(c, dir, amount) {
    var lch = rgbToLch(c), a = amount === undefined ? 0.075 : amount;
    var L = lch[0] + dir * a;
    var h = lch[1] < 0.02 ? lch[2] : hueToward(lch[2], dir > 0 ? WARM : COOL, 9);
    var C = Math.max(0, lch[1] * (dir > 0 ? 0.96 : 1.02) + (dir < 0 ? 0.004 : 0));
    return lchToRgb(L, C, h);
  }


  function hexList(s) { return s.trim().split(/\s+/).map(rgb); }
  var PALETTES = {
    pico8: { label: "PICO-8", colors: hexList("000000 1d2b53 7e2553 008751 ab5236 5f574f c2c3c7 fff1e8 ff004d ffa300 ffec27 00e436 29adff 83769c ff77a8 ffccaa") },
    sweetie16: { label: "Sweetie 16", colors: hexList("1a1c2c 5d275d b13e53 ef7d57 ffcd75 a7f070 38b764 257179 29366f 3b5dc9 41a6f6 73eff7 f4f4f4 94b0c2 566c86 333c57") },
    db16: { label: "DawnBringer 16", colors: hexList("140c1c 442434 30346d 4e4a4e 854c30 346524 d04648 757161 597dce d27d2c 8595a1 6daa2c d2aa99 6dc2ca dad45e deeed6") },
    db32: { label: "DawnBringer 32", colors: hexList("000000 222034 45283c 663931 8f563b df7126 d9a066 eec39a fbf236 99e550 6abe30 37946e 4b692f 524b24 323c39 3f3f74 306082 5b6ee1 639bff 5fcde4 cbdbfc ffffff 9badb7 847e87 696a6a 595652 76428a ac3232 d95763 d77bba 8f974a 8a6f30") },
    endesga32: { label: "Endesga 32", colors: hexList("be4a2f d77643 ead4aa e4a672 b86f50 733e39 3e2731 a22633 e43b44 f77622 feae34 fee761 63c74d 3e8948 265c42 193c3e 124e89 0099db 2ce8f5 ffffff c0cbdc 8b9bb4 5a6988 3a4466 262b44 181425 ff0044 68386c b55088 f6757a e8b796 c28569") },
    nes: { label: "NES", colors: hexList("7c7c7c 0000fc 0000bc 4428bc 940084 a80020 a81000 881400 503000 007800 006800 005800 004058 000000 bcbcbc 0078f8 0058f8 6844fc d800cc e40058 f83800 e45c10 ac7c00 00b800 00a800 00a844 008888 f8f8f8 3cbcfc 6888fc 9878f8 f878f8 f85898 f87858 fca044 f8b800 b8f818 58d854 58f898 00e8d8 787878 fcfcfc a4e4fc b8b8f8 d8b8f8 f8b8f8 f8a4c0 f0d0b0 fce0a8 f8d878 d8f878 b8f8b8 b8f8d8 00fcfc f8d8f8") },
    gameboy: { label: "Game Boy", colors: hexList("0f380f 306230 8bac0f 9bbc0f") },
    c64: { label: "Commodore 64", colors: hexList("000000 ffffff 68372b 70a4b2 6f3d86 588d43 352879 b8c76f 6f4f25 433900 9a6759 444444 6c6c6c 9ad284 6c5eb5 959595") },
    grey4: { label: "Grey 4", colors: hexList("000000 555555 aaaaaa ffffff") },
    grey8: { label: "Grey 8", colors: hexList("000000 242424 494949 6d6d6d 929292 b6b6b6 dbdbdb ffffff") }
  };
  var PALETTE_ORDER = ["pico8", "sweetie16", "db16", "db32", "endesga32", "nes", "gameboy", "c64", "grey4", "grey8"];

  function colorsOf(pix, max) {
    var counts = {}, list = [];
    for (var i = 0; i < pix.data.length; i += 4) {
      if (pix.data[i + 3] < 128) continue;
      var k = (pix.data[i] << 16) | (pix.data[i + 1] << 8) | pix.data[i + 2];
      if (counts[k] === undefined) { counts[k] = 0; list.push(k); }
      counts[k]++;
    }
    list.sort(function (a, b) { return counts[b] - counts[a]; });
    if (max) list = list.slice(0, max);
    return list.map(function (k) { return [(k >> 16) & 255, (k >> 8) & 255, k & 255]; });
  }


  var BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function bayer(x, y) { return (BAYER4[((y & 3) << 2) | (x & 3)] + 0.5) / 16; }

  function quantize(pix, palette, opts) {
    opts = opts || {};
    var pal = palette.map(rgb), mode = opts.dither || "none", w = pix.w, h = pix.h;
    var err = mode === "floyd" ? new Float32Array(w * h * 3) : null;
    var labs = pal.map(rgbToOklab);
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = (y * w + x) * 4;
        if (pix.data[i + 3] < 128) { if (opts.hardAlpha !== false) pix.data[i + 3] = 0; continue; }
        var c = [pix.data[i], pix.data[i + 1], pix.data[i + 2]];
        if (err) { var e = (y * w + x) * 3; c = [clamp(c[0] + err[e], 0, 255), clamp(c[1] + err[e + 1], 0, 255), clamp(c[2] + err[e + 2], 0, 255)]; }
        var k;
        if (mode === "bayer") {
          var p = rgbToOklab(c), a = 0, b = 0, da = 1e9, db = 1e9;
          for (var j = 0; j < labs.length; j++) {
            var q = labs[j], d = (p[0] - q[0]) * (p[0] - q[0]) * 1.4 + (p[1] - q[1]) * (p[1] - q[1]) + (p[2] - q[2]) * (p[2] - q[2]);
            if (d < da) { db = da; b = a; da = d; a = j; } else if (d < db) { db = d; b = j; }
          }
          var ra = Math.sqrt(da), rb = Math.sqrt(db), mix = ra + rb > 0 ? ra / (ra + rb) : 0;
          k = (mix > 0.12 && bayer(x, y) < mix) ? b : a;
        } else k = nearest(c, pal);
        var t = pal[k];
        if (err) {
          var ex = c[0] - t[0], ey = c[1] - t[1], ez = c[2] - t[2];
          [[1, 0, 7 / 16], [-1, 1, 3 / 16], [0, 1, 5 / 16], [1, 1, 1 / 16]].forEach(function (s) {
            var xx = x + s[0], yy = y + s[1];
            if (xx < 0 || xx >= w || yy >= h) return;
            var q2 = (yy * w + xx) * 3;
            err[q2] += ex * s[2]; err[q2 + 1] += ey * s[2]; err[q2 + 2] += ez * s[2];
          });
        }
        pix.data[i] = t[0]; pix.data[i + 1] = t[1]; pix.data[i + 2] = t[2];
        if (opts.hardAlpha !== false) pix.data[i + 3] = 255;
      }
    }
    return pix;
  }

  function reducePalette(pix, n) {
    var cols = [];
    for (var i = 0; i < pix.data.length; i += 4) if (pix.data[i + 3] >= 128) cols.push([pix.data[i], pix.data[i + 1], pix.data[i + 2]]);
    if (!cols.length) return [];
    var boxes = [cols.map(function (c) { return { c: c, l: rgbToOklab(c) }; })];
    while (boxes.length < n) {
      var bi = -1, bs = 0, axis = 0;
      boxes.forEach(function (b, k) {
        if (b.length < 2) return;
        for (var ax = 0; ax < 3; ax++) {
          var lo = 1e9, hi = -1e9;
          b.forEach(function (e) { lo = Math.min(lo, e.l[ax]); hi = Math.max(hi, e.l[ax]); });
          var sp = (hi - lo) * (ax === 0 ? 1.2 : 1) * Math.sqrt(b.length);
          if (sp > bs) { bs = sp; bi = k; axis = ax; }
        }
      });
      if (bi < 0) break;
      var box = boxes[bi].sort(function (p, q) { return p.l[axis] - q.l[axis]; });
      var mid = box.length >> 1;
      boxes.splice(bi, 1, box.slice(0, mid), box.slice(mid));
    }
    return boxes.map(function (b) {
      var s = [0, 0, 0];
      b.forEach(function (e) { s[0] += e.l[0]; s[1] += e.l[1]; s[2] += e.l[2]; });
      var L = s[0] / b.length, A = s[1] / b.length, B = s[2] / b.length;
      return oklabToLinear(L, A, B).map(function (v) { return clamp(Math.round(fromLinear(clamp(v, 0, 1))), 0, 255); });
    });
  }


  function flood(pix, x, y, tolerance, diagonal) {
    var w = pix.w, h = pix.h, mask = new Uint8Array(w * h);
    if (!pix.inside(x, y)) return mask;
    var ref = pix.get(x, y), tol = tolerance || 0, stack = [x + y * w];
    function like(i) {
      var d = pix.data;
      return Math.abs(d[i * 4] - ref[0]) <= tol && Math.abs(d[i * 4 + 1] - ref[1]) <= tol && Math.abs(d[i * 4 + 2] - ref[2]) <= tol && Math.abs(d[i * 4 + 3] - ref[3]) <= tol;
    }
    mask[stack[0]] = 1;
    while (stack.length) {
      var p = stack.pop(), px = p % w, py = (p - px) / w;
      for (var dy = -1; dy <= 1; dy++) {
        for (var dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          if (!diagonal && dx && dy) continue;
          var nx = px + dx, ny = py + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          var q = nx + ny * w;
          if (mask[q] || !like(q)) continue;
          mask[q] = 1;
          stack.push(q);
        }
      }
    }
    return mask;
  }

  function distanceField(pix, mask) {
    var w = pix.w, h = pix.h, INF = 1e6, d = new Float32Array(w * h);
    function solid(i) { return mask ? mask[i] : pix.data[i * 4 + 3] >= 128; }
    for (var i = 0; i < w * h; i++) d[i] = solid(i) ? INF : 0;
    function relax(x, y, dx, dy, cost) {
      var nx = x + dx, ny = y + dy;
      var v = (nx < 0 || ny < 0 || nx >= w || ny >= h) ? 0 : d[nx + ny * w];
      if (v + cost < d[x + y * w]) d[x + y * w] = v + cost;
    }
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      if (!d[x + y * w]) continue;
      relax(x, y, -1, 0, 3); relax(x, y, 0, -1, 3); relax(x, y, -1, -1, 4); relax(x, y, 1, -1, 4);
    }
    for (y = h - 1; y >= 0; y--) for (x = w - 1; x >= 0; x--) {
      if (!d[x + y * w]) continue;
      relax(x, y, 1, 0, 3); relax(x, y, 0, 1, 3); relax(x, y, 1, 1, 4); relax(x, y, -1, 1, 4);
    }
    for (i = 0; i < w * h; i++) d[i] /= 3;
    return d;
  }


  function outline(pix, opts) {
    opts = opts || {};
    var mode = opts.mode || "outer", diag = !!opts.diagonal, w = pix.w, h = pix.h, src = pix.clone();
    var fixed = opts.color && opts.color !== "auto" ? (opts.color === "black" ? [20, 16, 28] : rgb(opts.color)) : null;
    var cache = {};
    function dark(c) {
      var k = c[0] + "," + c[1] + "," + c[2];
      if (!cache[k]) { var r = ramp(c, 5, { at: 3 }); cache[k] = r[0]; }
      return cache[k];
    }
    var N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], N8 = N4.concat([[1, 1], [-1, 1], [1, -1], [-1, -1]]);
    var near = diag ? N8 : N4;
    var changed = 0;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var a = src.alpha(x, y) >= 128;
        if (mode === "outer" && !a) {
          var touch = null;
          for (var k = 0; k < near.length; k++) {
            var nx = x + near[k][0], ny = y + near[k][1];
            if (src.alpha(nx, ny) >= 128) { touch = src.get(nx, ny); break; }
          }
          if (touch) { pix.set(x, y, fixed || dark(touch), 255); changed++; }
        } else if ((mode === "inner" || mode === "remove") && a) {
          var edge = false;
          for (var k2 = 0; k2 < near.length; k2++) if (src.alpha(x + near[k2][0], y + near[k2][1]) < 128) { edge = true; break; }
          if (!edge) continue;
          if (mode === "remove") pix.clear(x, y);
          else pix.set(x, y, fixed || dark(src.get(x, y)), 255);
          changed++;
        }
      }
    }
    return changed;
  }


  function lightVector(angle, elevation) {
    var a = (angle === undefined ? 125 : angle) * Math.PI / 180, e = elevation === undefined ? 0.55 : elevation;
    var v = [Math.cos(a), -Math.sin(a), e];
    var n = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
    return [v[0] / n, v[1] / n, v[2] / n];
  }

  function autoShade(pix, opts) {
    opts = opts || {};
    var w = pix.w, h = pix.h, src = pix.clone();
    var L = lightVector(opts.light, opts.elevation);
    var tones = clamp(opts.tones === undefined ? 2 : opts.tones, 1, 4);
    var strength = opts.strength === undefined ? 1 : opts.strength;
    var dither = !!opts.dither, byColor = opts.regions !== "shape";
    var height = new Float32Array(w * h), label = new Int32Array(w * h).fill(-1), n = 0;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = x + y * w;
        if (label[i] >= 0 || src.alpha(x, y) < 128) continue;
        var mask = byColor ? flood(src, x, y, 0, false) : (function () { var m = new Uint8Array(w * h); for (var j = 0; j < w * h; j++) m[j] = src.data[j * 4 + 3] >= 128 ? 1 : 0; return m; })();
        var df = distanceField(src, mask), max = 0;
        for (var j = 0; j < w * h; j++) if (mask[j] && label[j] < 0) { label[j] = n; if (df[j] > max) max = df[j]; }
        var r = Math.max(1, Math.min(max, opts.roundness === undefined ? 1e9 : opts.roundness * Math.max(w, h)));
        for (j = 0; j < w * h; j++) {
          if (label[j] !== n) continue;
          var t = clamp(df[j] / r, 0, 1);
          height[j] = r * Math.sqrt(1 - (1 - t) * (1 - t));
        }
        n++;
      }
    }
    for (var pass = 0; pass < 2; pass++) {
      var next = new Float32Array(height);
      for (y = 0; y < h; y++) {
        for (x = 0; x < w; x++) {
          var c0 = x + y * w;
          if (label[c0] < 0) continue;
          var sum = 0, cnt = 0;
          for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
            var xx = x + ox, yy = y + oy;
            var wt = ox || oy ? 1 : 2;
            if (xx < 0 || yy < 0 || xx >= w || yy >= h || label[xx + yy * w] !== label[c0]) { cnt += wt; continue; }
            sum += height[xx + yy * w] * wt;
            cnt += wt;
          }
          next[c0] = sum / cnt;
        }
      }
      height = next;
    }
    var ramps = {};
    function rampOf(c) {
      var k = c[0] + "," + c[1] + "," + c[2];
      return ramps[k] || (ramps[k] = ramp(c, 2 * tones + 1, { at: tones }));
    }
    var lit0 = L[2];
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        var p = x + y * w;
        if (label[p] < 0) continue;
        var hl = x > 0 && label[p - 1] === label[p] ? height[p - 1] : 0;
        var hr = x < w - 1 && label[p + 1] === label[p] ? height[p + 1] : 0;
        var hu = y > 0 && label[p - w] === label[p] ? height[p - w] : 0;
        var hd = y < h - 1 && label[p + w] === label[p] ? height[p + w] : 0;
        var nx = (hl - hr) / 2, ny = (hu - hd) / 2, nz = 1;
        var len = Math.sqrt(nx * nx + ny * ny + nz * nz);
        var lit = (nx * L[0] + ny * L[1] + nz * L[2]) / len;
        var v = (lit - lit0) / (1 - lit0 + 1e-6) * tones * strength * 1.6;
        if (lit < lit0) v = (lit - lit0) / (lit0 + 1e-6) * tones * strength * 1.25;
        var step = dither ? Math.floor(v + bayer(x, y)) : Math.round(v);
        step = clamp(step, -tones, tones);
        var c = src.get(x, y), rr = rampOf(c);
        pix.set(x, y, rr[tones + step], c[3]);
      }
    }
    return pix;
  }


  function cleanup(pix, opts) {
    opts = opts || {};
    var w = pix.w, h = pix.h, changed = 0, src = pix.clone();
    function solid(x, y) { return src.alpha(x, y) >= 128; }
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        if (!solid(x, y)) continue;
        var n8 = 0, sameAround = 0, c = src.get(x, y);
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          if (solid(x + dx, y + dy)) { n8++; if (src.sameColor(x + dx, y + dy, c)) sameAround++; }
        }
        if (opts.orphans !== false && n8 === 0) { pix.clear(x, y); changed++; continue; }
        if (opts.corners !== false && n8 >= 2 && n8 <= 3) {
          var left = solid(x - 1, y), right = solid(x + 1, y), up = solid(x, y - 1), down = solid(x, y + 1);
          if (left === right || up === down) continue;
          var hz = left ? -1 : 1, vt = up ? -1 : 1;
          if (solid(x + hz, y + vt)) continue;
          if (!src.sameColor(x + hz, y, c) || !src.sameColor(x, y + vt, c)) continue;
          var others = [];
          for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) if ((ox || oy) && solid(x + ox, y + oy)) others.push([x + ox, y + oy]);
          var joined = others.every(function (a) { return others.some(function (b) { return a !== b && Math.abs(a[0] - b[0]) <= 1 && Math.abs(a[1] - b[1]) <= 1; }); });
          if (joined) { pix.clear(x, y); changed++; }
        }
      }
    }
    return changed;
  }


  function adjust(pix, opts) {
    opts = opts || {};
    var dh = opts.hue || 0, ds = opts.saturation || 0, dl = opts.lightness || 0, dc = opts.contrast || 0;
    for (var i = 0; i < pix.data.length; i += 4) {
      if (!pix.data[i + 3]) continue;
      var lch = rgbToLch([pix.data[i], pix.data[i + 1], pix.data[i + 2]]);
      var L = lch[0] + dl / 100 * 0.5;
      L = 0.5 + (L - 0.5) * (1 + dc / 100);
      var c = lchToRgb(L, Math.max(0, lch[1] * (1 + ds / 100)), lch[2] + dh);
      pix.data[i] = c[0]; pix.data[i + 1] = c[1]; pix.data[i + 2] = c[2];
    }
    return pix;
  }

  function replaceColor(pix, from, to, tolerance) {
    from = rgb(from);
    var tol = tolerance || 0, n = 0;
    for (var i = 0; i < pix.data.length; i += 4) {
      if (pix.data[i + 3] < 128) continue;
      if (Math.abs(pix.data[i] - from[0]) > tol || Math.abs(pix.data[i + 1] - from[1]) > tol || Math.abs(pix.data[i + 2] - from[2]) > tol) continue;
      if (to === null) pix.data[i + 3] = 0;
      else { var t = rgb(to); pix.data[i] = t[0]; pix.data[i + 1] = t[1]; pix.data[i + 2] = t[2]; }
      n++;
    }
    return n;
  }


  function gradient(pix, mask, x0, y0, x1, y1, colors, opts) {
    opts = opts || {};
    var style = opts.style || "dither", cols = colors.map(rgb), n = cols.length;
    var dx = x1 - x0, dy = y1 - y0, len2 = Math.max(1e-6, dx * dx + dy * dy);
    for (var y = 0; y < pix.h; y++) {
      for (var x = 0; x < pix.w; x++) {
        if (mask && !mask[x + y * pix.w]) continue;
        var t = clamp(((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / len2, 0, 1) * (n - 1);
        var k = Math.min(n - 2, Math.floor(t)), f = t - k;
        if (n === 1) { pix.set(x, y, cols[0], 255); continue; }
        var c;
        if (style === "smooth") c = [0, 1, 2].map(function (j) { return cols[k][j] + (cols[k + 1][j] - cols[k][j]) * f; });
        else if (style === "steps") c = cols[Math.round(t)];
        else c = f > bayer(x, y) ? cols[k + 1] : cols[k];
        pix.set(x, y, c, opts.alpha === undefined ? 255 : opts.alpha);
      }
    }
    return pix;
  }


  var SHAPES = ["box", "sphere", "cylinder", "hcylinder", "capsule", "cone", "torus", "pyramid", "cube"];
  var OPS = ["add", "cut", "carve", "intersect"];

  function surface(s, px, py) {
    var x0 = s.x, y0 = s.y, w = Math.max(1, s.w), hh = Math.max(1, s.h);
    if (px < x0 || py < y0 || px >= x0 + w || py >= y0 + hh) return null;
    var a = w / 2, b = hh / 2, cx = x0 + a, cy = y0 + b;
    var X = px + 0.5 - cx, Y = py + 0.5 - cy, u = X / a, v = Y / b;
    var R = Math.min(a, b), bev = clamp(s.bevel === undefined ? 0.4 : s.bevel, 0, 1), q, t, d2;
    switch (s.type) {
      case "sphere":
        d2 = u * u + v * v;
        if (d2 > 1) return null;
        q = Math.sqrt(1 - d2);
        return { z: R * q, n: [R * u / a, R * v / b, q] };
      case "cylinder": {
        var e = Math.min(b * 0.5, a * 0.45);
        var capY = y0 + e, botY = y0 + hh - e;
        var cu = X / a;
        if (Math.abs(cu) > 1) return null;
        var yy = py + 0.5;
        if (yy < capY + e) {
          var ev = (yy - capY) / e;
          if (cu * cu + ev * ev <= 1) return { z: a + 1, n: [0, -0.78, 0.62] };
          if (yy < capY) return null;
        }
        if (yy > botY) { var bv = (yy - botY) / e; if (cu * cu + bv * bv > 1) return null; }
        q = Math.sqrt(1 - cu * cu);
        return { z: a * q, n: [cu, 0, q] };
      }
      case "hcylinder":
        if (Math.abs(v) > 1) return null;
        q = Math.sqrt(1 - v * v);
        return { z: b * q, n: [0, v, q] };
      case "capsule": {
        var vertical = hh >= w, r = vertical ? a : b;
        var ax = vertical ? 0 : clamp(X, -(a - r), a - r), ay = vertical ? clamp(Y, -(b - r), b - r) : 0;
        var dx = X - ax, dy = Y - ay;
        d2 = (dx * dx + dy * dy) / (r * r);
        if (d2 > 1) return null;
        q = Math.sqrt(1 - d2);
        return { z: r * q, n: [dx / r, dy / r, q] };
      }
      case "cone": {
        var half = (v + 1) / 2;
        if (half <= 0 || Math.abs(u) > half) return null;
        var ur = u / half;
        q = Math.sqrt(Math.max(0, 1 - ur * ur));
        return { z: a * half * q, n: [ur, -0.45, q] };
      }
      case "torus": {
        var rho = Math.sqrt(u * u + v * v);
        var tube = clamp(s.tube === undefined ? 0.36 : s.tube, 0.1, 0.5), mid = 1 - tube;
        var dr = (rho - mid) / tube;
        if (Math.abs(dr) > 1) return null;
        q = Math.sqrt(1 - dr * dr);
        var ux = rho > 1e-6 ? u / rho : 0, vy = rho > 1e-6 ? v / rho : 0;
        return { z: R * tube * q, n: [dr * ux, dr * vy, q] };
      }
      case "pyramid":
        if (Math.abs(u) >= Math.abs(v)) return { z: R * (1 - Math.abs(u)), n: [Math.sign(u) * 0.62, 0, 0.78] };
        return { z: R * (1 - Math.abs(v)), n: [0, Math.sign(v) * 0.62, 0.78] };
      case "cube": {
        var top = Math.max(1, Math.round(hh * 0.36));
        var edge = Math.max(0, Math.round(bev * 2));
        if (py < y0 + top) {
          if (edge && (px < x0 + edge || px >= x0 + w - edge)) return { z: R, n: [Math.sign(X) * 0.5, -0.6, 0.62] };
          return { z: R, n: [0, -0.8, 0.6] };
        }
        if (edge && (px < x0 + edge || px >= x0 + w - edge)) return { z: R, n: [Math.sign(X) * 0.55, 0, 0.83] };
        return { z: R, n: [0, 0, 1] };
      }
      default: {
        var bw = Math.max(0.75, bev * R);
        var qx = Math.max(Math.abs(X) - (a - bw), 0), qy = Math.max(Math.abs(Y) - (b - bw), 0);
        var ql = Math.sqrt(qx * qx + qy * qy);
        if (ql > bw) return null;
        if (ql <= 1e-6) return { z: bw, n: [0, 0, 1] };
        t = ql / bw;
        q = Math.sqrt(1 - t * t);
        return { z: bw * q, n: [Math.sign(X) * qx / ql * t, Math.sign(Y) * qy / ql * t, q] };
      }
    }
  }

  function blockoutSurface(shapes, w, h) {
    var n = w * h;
    var z = new Float32Array(n), has = new Uint8Array(n), owner = new Int32Array(n).fill(-1);
    var nrm = new Float32Array(n * 3);
    shapes.forEach(function (s, k) {
      var lift = (s.lift || 0) + k * 1e-3;
      var x0 = Math.max(0, Math.floor(s.x)), y0 = Math.max(0, Math.floor(s.y));
      var x1 = Math.min(w, Math.ceil(s.x + s.w)), y1 = Math.min(h, Math.ceil(s.y + s.h));
      if (s.op === "intersect") {
        for (var i = 0; i < n; i++) {
          if (!has[i]) continue;
          var ix = i % w, iy = (i - ix) / w;
          if (!surface(s, ix, iy)) { has[i] = 0; owner[i] = -1; }
        }
        return;
      }
      for (var y = y0; y < y1; y++) {
        for (var x = x0; x < x1; x++) {
          var sf = surface(s, x, y);
          if (!sf) continue;
          var p = x + y * w;
          if (s.op === "cut") { has[p] = 0; owner[p] = -1; continue; }
          if (s.op === "carve") {
            if (!has[p]) continue;
            var nz = z[p] - sf.z;
            if (nz <= 0.25) { has[p] = 0; owner[p] = -1; continue; }
            z[p] = nz;
            nrm[p * 3] = -sf.n[0]; nrm[p * 3 + 1] = -sf.n[1]; nrm[p * 3 + 2] = sf.n[2];
            continue;
          }
          var zz = sf.z + lift;
          if (!has[p] || zz >= z[p]) {
            has[p] = 1; z[p] = zz; owner[p] = k;
            nrm[p * 3] = sf.n[0]; nrm[p * 3 + 1] = sf.n[1]; nrm[p * 3 + 2] = sf.n[2];
          }
        }
      }
    });
    return { z: z, has: has, owner: owner, normal: nrm };
  }

  function renderBlockout(shapes, w, h, opts) {
    opts = opts || {};
    var out = new Pix(w, h);
    if (!shapes.length) return out;
    var sf = blockoutSurface(shapes, w, h);
    var L = lightVector(opts.light, opts.elevation);
    var tones = clamp(opts.tones === undefined ? 2 : opts.tones, 1, 4);
    var lit0 = L[2], ramps = {};
    var hv = [L[0], L[1], L[2] + 1], hl = Math.sqrt(hv[0] * hv[0] + hv[1] * hv[1] + hv[2] * hv[2]);
    hv = [hv[0] / hl, hv[1] / hl, hv[2] / hl];
    function rampOf(c) {
      var k = String(c);
      return ramps[k] || (ramps[k] = ramp(c, 2 * tones + 1, { at: tones }));
    }
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var p = x + y * w;
        if (!sf.has[p]) continue;
        var s = shapes[sf.owner[p]] || shapes[0];
        var nx = sf.normal[p * 3], ny = sf.normal[p * 3 + 1], nz = sf.normal[p * 3 + 2];
        var len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= len; ny /= len; nz /= len;
        var lit = nx * L[0] + ny * L[1] + nz * L[2];
        var v = lit >= lit0 ? (lit - lit0) / (1 - lit0 + 1e-6) * tones * 1.35 : (lit - lit0) / (lit0 + 1.0) * tones * 1.6;
        if (opts.gloss) { var sp = Math.pow(Math.max(0, nx * hv[0] + ny * hv[1] + nz * hv[2]), 24); v += sp * 2.2; }
        var step = opts.dither ? Math.floor(v + bayer(x, y)) : Math.round(v);
        step = clamp(step, -tones, tones);
        out.set(x, y, rampOf(rgb(s.color || [200, 200, 210]))[tones + step], 255);
      }
    }
    if (opts.seams !== false) {
      var seam = [];
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        var q = x + y * w;
        if (!sf.has[q]) continue;
        var o = sf.owner[q];
        var up = y > 0 ? q - w : -1, lf = x > 0 ? q - 1 : -1;
        [up, lf].forEach(function (r) {
          if (r < 0 || !sf.has[r] || sf.owner[r] === o) return;
          var back = sf.z[r] < sf.z[q] ? r : q;
          if (Math.abs(sf.z[r] - sf.z[q]) > 0.9) seam.push(back);
        });
      }
      seam.forEach(function (r) { var c = out.get(r % w, (r - r % w) / w); out.set(r % w, (r - r % w) / w, darker(c, 1), 255); });
    }
    if (opts.outline && opts.outline !== "none") outline(out, { mode: "outer", color: opts.outline === "black" ? "black" : "auto" });
    return out;
  }

  var PixelKit = {
    Pix: Pix,
    clamp: clamp,
    rgb: rgb,
    hex: hex,
    rgbToHsl: rgbToHsl,
    hslToRgb: hslToRgb,
    rgbToOklab: rgbToOklab,
    rgbToLch: rgbToLch,
    lchToRgb: lchToRgb,
    distance: distance,
    nearest: nearest,
    ramp: ramp,
    lighter: lighter,
    darker: darker,
    shade: shade,
    PALETTES: PALETTES,
    PALETTE_ORDER: PALETTE_ORDER,
    colorsOf: colorsOf,
    bayer: bayer,
    quantize: quantize,
    reducePalette: reducePalette,
    flood: flood,
    distanceField: distanceField,
    outline: outline,
    lightVector: lightVector,
    autoShade: autoShade,
    cleanup: cleanup,
    adjust: adjust,
    replaceColor: replaceColor,
    gradient: gradient,
    SHAPES: SHAPES,
    OPS: OPS,
    surface: surface,
    blockoutSurface: blockoutSurface,
    renderBlockout: renderBlockout
  };
  root.PixelKit = PixelKit;
  if (typeof module === "object" && module.exports) module.exports = PixelKit;
})(typeof window !== "undefined" ? window : globalThis);

