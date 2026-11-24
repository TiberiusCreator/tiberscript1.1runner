(function (root) {
  "use strict";

  var PK = root.PixelKit || (typeof require === "function" ? require("./pixelkit.js") : null);
  var Pix = PK.Pix, clamp = PK.clamp;


  function rng(seed) {
    var s = (seed >>> 0) || 1;
    function next() {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    return {
      next: next,
      range: function (a, b) { return a + (b - a) * next(); },
      int: function (a, b) { return a + Math.floor(next() * (b - a + 1)); },
      pick: function (list) { return list[Math.floor(next() * list.length)]; },
      chance: function (p) { return next() < p; }
    };
  }

  function noise2(seed, period) {
    var r = rng(seed), size = period || 256, grid = new Float32Array(size * size);
    for (var i = 0; i < grid.length; i++) grid[i] = r.next();
    function at(x, y) { return grid[(((y % size) + size) % size) * size + (((x % size) + size) % size)]; }
    return function (x, y) {
      var x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      var a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    };
  }
  function fbm(seed, size, cells, octaves) {
    var layers = [], oct = octaves || 3;
    for (var o = 0; o < oct; o++) layers.push({ n: noise2(seed + o * 101, cells << o), f: (cells << o) / size, a: Math.pow(0.5, o) });
    var total = layers.reduce(function (s, l) { return s + l.a; }, 0);
    return function (x, y) { var v = 0; layers.forEach(function (l) { v += l.n(x * l.f, y * l.f) * l.a; }); return v / total; };
  }


  function rect(p, x, y, w, h, c) {
    for (var yy = Math.round(y); yy < Math.round(y + h); yy++) for (var xx = Math.round(x); xx < Math.round(x + w); xx++) p.set(xx, yy, c, 255);
  }
  function ellipse(p, cx, cy, rx, ry, c, test) {
    for (var y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
      for (var x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        var u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry;
        if (u * u + v * v <= 1 && (!test || test(x, y))) p.set(x, y, c, 255);
      }
    }
  }
  function circle(p, cx, cy, r, c) { ellipse(p, cx, cy, r, r, c); }
  function line(p, x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy;
    for (;;) {
      p.set(x0, y0, c, 255);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  function thick(p, x0, y0, x1, y1, width, c) {
    var n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2) + 1, r = width / 2;
    for (var i = 0; i <= n; i++) {
      var t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      for (var yy = Math.floor(y - r); yy <= Math.ceil(y + r); yy++) for (var xx = Math.floor(x - r); xx <= Math.ceil(x + r); xx++) {
        var ddx = xx + 0.5 - x, ddy = yy + 0.5 - y;
        if (ddx * ddx + ddy * ddy <= r * r + 0.25) p.set(xx, yy, c, 255);
      }
    }
  }
  function poly(p, pts, c) {
    var minY = Infinity, maxY = -Infinity;
    pts.forEach(function (q) { minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]); });
    for (var y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      var yc = y + 0.5, xs = [];
      for (var i = 0; i < pts.length; i++) {
        var a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
      xs.sort(function (m, n) { return m - n; });
      for (var k = 0; k + 1 < xs.length; k += 2) for (var x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) p.set(x, y, c, 255);
    }
  }
  function mirror(p) {
    for (var y = 0; y < p.h; y++) for (var x = 0; x < Math.floor(p.w / 2); x++) {
      var c = p.get(x, y);
      p.set(p.w - 1 - x, y, c, c[3]);
    }
    return p;
  }
  function hsl(h, s, l) { return PK.hslToRgb(h, s, l); }
  function mix(a, b, t) { return [0, 1, 2].map(function (k) { return Math.round(a[k] + (b[k] - a[k]) * t); }); }
  function erase(p, test) { for (var y = 0; y < p.h; y++) for (var x = 0; x < p.w; x++) if (test(x, y)) p.clear(x, y); }

  function finish(p, o, extra) {
    if (o.tones > 0 && o.shade !== false) PK.autoShade(p, { tones: o.tones, dither: o.dither, light: o.light, regions: o.regions || "color" });
    if (extra) extra(p);
    if (o.outline && o.outline !== "none") PK.outline(p, { mode: "outer", color: o.outline === "black" ? "black" : (o.outline === "auto" ? "auto" : o.outline) });
    return p;
  }


  var SKIN = [[255, 214, 170], [241, 186, 140], [214, 150, 104], [168, 108, 72], [120, 76, 52], [236, 200, 160]];
  var HAIR = [[60, 40, 30], [120, 72, 40], [196, 140, 60], [236, 204, 110], [180, 60, 40], [40, 40, 50], [150, 150, 160], [90, 60, 140]];
  function vivid(r, l) { return hsl(r.int(0, 359), r.range(0.45, 0.75), l === undefined ? r.range(0.42, 0.58) : l); }


  var CLASSES = ["knight", "mage", "rogue", "ranger", "villager", "robot", "skeleton"];

  function drawHero(p, look, pose) {
    var s = p.w / 16, sy = p.h / 16;
    function X(v) { return v * s; }
    function Y(v) { return v * sy; }
    var b = pose.bob || 0;
    var skin = look.skin, shirt = look.shirt, pants = look.pants, boots = look.boots, hair = look.hair;
    var k = look.cls;
    if (k !== "mage") {
      rect(p, X(5), Y(12.6 + b - (pose.legL || 0)), X(2), Y(2.4 - b + (pose.legL || 0)), pants);
      rect(p, X(9), Y(12.6 + b - (pose.legR || 0)), X(2), Y(2.4 - b + (pose.legR || 0)), pants);
      rect(p, X(4.6), Y(14.6 - (pose.legL || 0)), X(2.6), Y(1.4), boots);
      rect(p, X(8.8), Y(14.6 - (pose.legR || 0)), X(2.6), Y(1.4), boots);
    } else {
      poly(p, [[X(4.4), Y(8.2 + b)], [X(11.6), Y(8.2 + b)], [X(12.8), Y(15.4)], [X(3.2), Y(15.4)]], look.robe);
      rect(p, X(5), Y(15.2), X(2), Y(0.8), boots);
      rect(p, X(9), Y(15.2), X(2), Y(0.8), boots);
    }
    if (look.hairStyle === "long" && k !== "knight" && k !== "robot" && k !== "skeleton") rect(p, X(3.6), Y(4 + b), X(8.8), Y(7.2), hair);
    if (k !== "mage") rect(p, X(4.4), Y(8.2 + b), X(7.2), Y(4.6), shirt);
    rect(p, X(3), Y(8.4 + b + (pose.armL || 0)), X(1.6), Y(3.8), k === "mage" ? look.robe : look.sleeve);
    rect(p, X(11.4), Y(8.4 + b + (pose.armR || 0)), X(1.6), Y(3.8), k === "mage" ? look.robe : look.sleeve);
    rect(p, X(3), Y(12 + b + (pose.armL || 0)), X(1.6), Y(1.2), k === "robot" ? look.metal : skin);
    rect(p, X(11.4), Y(12 + b + (pose.armR || 0)), X(1.6), Y(1.2), k === "robot" ? look.metal : skin);
    if (look.belt) rect(p, X(4.4), Y(11.6 + b), X(7.2), Y(1), look.belt);
    var hy = 4.9 + b;
    if (k === "robot") {
      rect(p, X(3.8), Y(1.6 + b), X(8.4), Y(6.6), look.metal);
      rect(p, X(4.8), Y(4 + b), X(6.4), Y(1.6), [30, 30, 40]);
      rect(p, X(7.4), Y(0), X(1.2), Y(1.8 + b), look.metal);
    } else {
      ellipse(p, X(8), Y(hy), X(4.3), Y(4), k === "skeleton" ? look.bone : skin);
    }
    if (k === "knight") {
      ellipse(p, X(8), Y(hy - 0.3), X(4.7), Y(4.4), look.metal, function (x, y) { return y < Y(hy + 3.2); });
      rect(p, X(4.6), Y(hy - 0.4), X(6.8), Y(1.1), [24, 24, 32]);
      if (look.plume) ellipse(p, X(8), Y(0.9 + b), X(1.4), Y(1.3), look.plume);
    } else if (k === "mage") {
      poly(p, [[X(3), Y(hy - 1.4)], [X(13), Y(hy - 1.4)], [X(8 + look.tilt), Y(-0.6 + b)]], look.hat);
      rect(p, X(2.6), Y(hy - 1.8), X(10.8), Y(1.2), look.hat);
    } else if (k === "rogue") {
      ellipse(p, X(8), Y(hy - 0.4), X(4.8), Y(4.5), look.hood, function (x, y) { return !(y > Y(hy - 1.4) && x > X(4.6) && x < X(11.4) && y < Y(hy + 2.4)); });
      rect(p, X(4.6), Y(hy + 1.4), X(6.8), Y(1.4), look.hood);
    } else if (k === "ranger") {
      ellipse(p, X(8), Y(hy - 1.2), X(4.6), Y(3), hair, function (x, y) { return y < Y(hy - 0.6); });
      poly(p, [[X(3.2), Y(hy - 1.6)], [X(12.8), Y(hy - 1.6)], [X(10.6), Y(hy - 4.4)], [X(5.2), Y(hy - 4.2)]], look.hat);
      if (look.plume) line(p, X(10.4), Y(hy - 3.6), X(13.6), Y(hy - 5.8), look.plume);
    } else if (k === "skeleton") {
    } else if (k !== "robot") {
      var style = look.hairStyle;
      ellipse(p, X(8), Y(hy - 0.8), X(4.6), Y(3.8), hair, function (x, y) {
        if (y < Y(hy - 1.2)) return true;
        return (x < X(4.9) || x >= X(11.1)) && y < Y(hy + (style === "long" ? 4 : 1.2));
      });
      if (style === "spiky") for (var t = 0; t < 4; t++) poly(p, [[X(4.4 + t * 2), Y(hy - 3.2)], [X(6.4 + t * 2), Y(hy - 3.2)], [X(5.4 + t * 2 + (t - 1.5) * 0.3), Y(hy - 5)]], hair);
      if (style === "bangs") rect(p, X(4.6), Y(hy - 1.6), X(6.8), Y(1.2), hair);
    }
    var eyeY = Y(hy + 0.4);
    if (k === "skeleton") {
      rect(p, X(5.4), eyeY - Y(0.4), X(1.8), Y(1.8), [30, 24, 34]);
      rect(p, X(8.8), eyeY - Y(0.4), X(1.8), Y(1.8), [30, 24, 34]);
      rect(p, X(6.6), Y(hy + 2.4), X(2.8), Y(0.8), [70, 60, 70]);
    } else if (k === "robot") {
      rect(p, X(5.4), Y(4.2 + b), X(1.4), Y(1.2), look.glow);
      rect(p, X(9.2), Y(4.2 + b), X(1.4), Y(1.2), look.glow);
    } else if (k !== "knight") {
      var eh = Math.max(1, Math.round(Y(1.3))), ew = Math.max(1, Math.round(X(0.9)));
      rect(p, Math.round(X(5.8)), Math.round(eyeY), ew, eh, look.eyes);
      rect(p, Math.round(X(9.4)), Math.round(eyeY), ew, eh, look.eyes);
      if (s >= 1.5) { p.set(Math.round(X(5.8)), Math.round(eyeY), [255, 255, 255]); p.set(Math.round(X(9.4)), Math.round(eyeY), [255, 255, 255]); }
      if (k === "rogue") rect(p, X(4.8), Y(hy + 1.6), X(6.4), Y(1.3), look.hood);
    }
    if (k === "skeleton") {
      rect(p, X(4.4), Y(8.2 + b), X(7.2), Y(4.6), [0, 0, 0, 0]);
      erase(p, function (x, y) { return y >= Y(8.2 + b) && y < Y(12.8 + b) && x >= X(4.4) && x < X(11.6); });
      rect(p, X(7.4), Y(8.2 + b), X(1.2), Y(4.6), look.bone);
      for (var rb = 0; rb < 3; rb++) rect(p, X(5.2), Y(8.8 + b + rb * 1.3), X(5.6), Y(0.7), look.bone);
    }
    if (k === "knight") {
      rect(p, X(4.4), Y(11.4 + b), X(7.2), Y(0.9), look.trim);
      if (s >= 1.5) rect(p, X(7.2), Y(9 + b), X(1.6), Y(1.6), look.plume || look.trim);
      if (look.shield) {
        poly(p, [[X(1.2), Y(8.6 + b + (pose.armL || 0))], [X(5), Y(8.6 + b + (pose.armL || 0))], [X(5), Y(12 + b + (pose.armL || 0))], [X(3.1), Y(13.6 + b + (pose.armL || 0))], [X(1.2), Y(12 + b + (pose.armL || 0))]], look.shield);
      }
      thick(p, X(13.2), Y(3.4 + b + (pose.armR || 0)), X(13.2), Y(11.6 + b + (pose.armR || 0)), Math.max(1, X(1)), [200, 208, 220]);
      rect(p, X(11.8), Y(11.4 + b + (pose.armR || 0)), X(2.8), Y(0.9), look.trim);
    }
    if (k === "mage") {
      thick(p, X(13.4), Y(2 + b), X(13.4), Y(15.4), Math.max(1, X(0.9)), [120, 80, 50]);
      circle(p, X(13.4), Y(1.8 + b), Math.max(1, X(1.3)), look.gem);
      rect(p, X(4.4), Y(10.6 + b), X(7.2), Y(0.9), look.trim);
    }
    if (k === "rogue") {
      thick(p, X(12.2), Y(11.6 + b + (pose.armR || 0)), X(14.6), Y(9.2 + b + (pose.armR || 0)), Math.max(1, X(0.8)), [200, 208, 220]);
    }
    if (k === "ranger") {
      thick(p, X(1.8), Y(6 + b), X(1.8), Y(13.6 + b), Math.max(1, X(0.8)), [140, 96, 50]);
      line(p, X(2.6), Y(6.4 + b), X(2.6), Y(13.2 + b), [230, 230, 220]);
    }
    if (k === "robot") {
      rect(p, X(6.4), Y(9 + b), X(3.2), Y(2), look.glow);
    }
  }

  function heroLook(r, o) {
    var cls = o.cls && CLASSES.indexOf(o.cls) >= 0 ? o.cls : r.pick(CLASSES);
    var shirt = vivid(r);
    var look = {
      cls: cls,
      skin: o.skin !== undefined && SKIN[o.skin] ? SKIN[o.skin] : r.pick(SKIN),
      hair: r.pick(HAIR),
      hairStyle: r.pick(["short", "long", "spiky", "bangs"]),
      shirt: shirt,
      sleeve: shirt,
      pants: r.pick([[70, 76, 110], [90, 70, 50], [60, 90, 60], [60, 60, 70], [120, 100, 80]]),
      boots: r.pick([[80, 52, 36], [50, 40, 40], [110, 70, 40]]),
      belt: r.chance(0.7) ? r.pick([[110, 70, 40], [60, 44, 36], [180, 140, 60]]) : null,
      eyes: [30, 26, 40],
      metal: [168, 176, 190],
      trim: [226, 180, 70],
      plume: r.chance(0.6) ? vivid(r) : null,
      shield: r.chance(0.8) ? vivid(r, 0.45) : null,
      robe: vivid(r, 0.4),
      hat: vivid(r, 0.38),
      tilt: r.range(-1.5, 1.5),
      gem: vivid(r, 0.6),
      hood: r.pick([[60, 80, 60], [60, 60, 72], [90, 50, 50], [70, 56, 90]]),
      bone: [232, 228, 210],
      glow: r.pick([[120, 240, 255], [255, 90, 90], [140, 255, 120], [255, 210, 80]])
    };
    if (cls === "knight") { look.shirt = look.metal; look.sleeve = look.metal; look.pants = [120, 126, 140]; look.belt = null; }
    if (cls === "ranger") { look.shirt = r.pick([[70, 120, 60], [110, 130, 60], [90, 100, 60]]); look.sleeve = look.shirt; look.hat = mix(look.shirt, [60, 40, 30], 0.4); }
    if (cls === "robot") { look.shirt = look.metal; look.sleeve = mix(look.metal, [60, 70, 90], 0.3); look.pants = mix(look.metal, [40, 40, 60], 0.35); look.boots = [70, 74, 90]; look.belt = null; }
    if (cls === "skeleton") { look.skin = look.bone; look.sleeve = look.bone; look.pants = look.bone; look.boots = look.bone; look.belt = null; }
    if (cls === "villager") { look.shirt = r.pick([[200, 190, 160], [160, 90, 70], [100, 130, 170], [150, 160, 90]]); look.sleeve = look.shirt; }
    return look;
  }

  var WALK = [{ legL: 0, legR: 0 }, { legL: 1, legR: 0, armL: 0.6, armR: -0.6, bob: -0.4 }, { legL: 0, legR: 0 }, { legL: 0, legR: 1, armL: -0.6, armR: 0.6, bob: -0.4 }];
  var IDLE = [{ bob: 0 }, { bob: 0.5 }];

  function genHero(r, o) {
    var look = heroLook(r, o);
    var poses = o.anim === "walk" ? WALK : (o.anim === "idle" ? IDLE : [{}]);
    return poses.map(function (pose) {
      var p = new Pix(o.w, o.h);
      drawHero(p, look, pose);
      return finish(p, o);
    });
  }

  function genMonster(r, o) {
    var w = o.w, h = o.h, half = Math.ceil(w / 2);
    var body = o.body || r.pick(["blob", "beast", "bug"]);
    var grid = [];
    for (var y = 0; y < h; y++) {
      grid.push([]);
      for (var x = 0; x < half; x++) {
        var cx = (x + 0.5) / half, cy = (y + 0.5) / h;
        var d = body === "bug" ? Math.pow(Math.abs(cy - 0.5) * 1.6, 2) + Math.pow(1 - cx, 2) * 1.3
          : body === "beast" ? Math.pow((cy - 0.55) * 1.7, 2) + Math.pow(1 - cx, 2) * 1.1
            : Math.pow((cy - 0.55) * 1.5, 2) + Math.pow(1 - cx, 2);
        var pr = clamp(1.25 - d * 1.6, 0, 1);
        grid[y].push(r.next() < pr ? 1 : 0);
      }
    }
    for (var pass = 0; pass < 2; pass++) {
      var next = grid.map(function (row) { return row.slice(); });
      for (y = 0; y < h; y++) for (x = 0; x < half; x++) {
        var n = 0;
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          var xx = x + dx, yy = y + dy;
          if (xx >= half) xx = 2 * half - 1 - xx - (w % 2);
          if (xx < 0 || yy < 0 || yy >= h || xx >= half) continue;
          n += grid[yy][xx];
        }
        next[y][x] = n >= 5 ? 1 : (n <= 2 ? 0 : grid[y][x]);
      }
      grid = next;
    }
    var col = vivid(r), belly = mix(col, [255, 240, 210], 0.45), accent = vivid(r, 0.5);
    var legs = body !== "blob" && r.chance(0.8), horns = r.chance(0.5), eyesN = r.pick([1, 2, 2, 2, 3]);
    function frame(f) {
      var p = new Pix(w, h), wob = f ? 1 : 0;
      for (y = 0; y < h; y++) for (x = 0; x < half; x++) {
        if (!grid[y][x]) continue;
        var yy2 = y + (y > h * 0.7 && legs ? 0 : 0);
        var bel = x >= half - Math.max(1, half * 0.45) && y > h * 0.45 && y < h * 0.85;
        p.set(x, yy2, bel ? belly : col);
      }
      mirror(p);
      if (legs) {
        var lx = Math.round(w * 0.3), lw = Math.max(1, Math.round(w * 0.12));
        rect(p, lx, Math.round(h * 0.78) - wob, lw, h - Math.round(h * 0.78) + wob, mix(col, [20, 20, 40], 0.3));
        rect(p, w - lx - lw, Math.round(h * 0.78) - (1 - wob), lw, h - Math.round(h * 0.78) + (1 - wob), mix(col, [20, 20, 40], 0.3));
      }
      if (horns) {
        var hx = Math.round(w * 0.28), top = firstRow(p);
        poly(p, [[hx - 1, top + 2], [hx + 2, top + 2], [hx - 1 - wob * 0, Math.max(0, top - 2)]], accent);
        poly(p, [[w - hx - 2 + 1, top + 2], [w - hx + 1, top + 2], [w - hx + 1, Math.max(0, top - 2)]], accent);
      }
      finish(p, o, function (q) {
        var ey = Math.round(firstRow(q) + h * 0.28), es = Math.max(1, Math.round(w / 12));
        var spots = eyesN === 1 ? [w / 2 - es / 2] : (eyesN === 2 ? [w * 0.33, w * 0.67 - es] : [w * 0.24, w / 2 - es / 2, w * 0.76 - es]);
        spots.forEach(function (ex) {
          ex = Math.round(ex);
          rect(q, ex - 1, ey - 1, es + 2, es + 2, [250, 250, 250]);
          rect(q, ex + (f ? 1 : 0) - (es > 1 ? 0 : 0), ey, Math.max(1, es - (es > 2 ? 1 : 0)), es, [24, 20, 30]);
        });
        if (h >= 16) rect(q, Math.round(w * 0.38), ey + es + 2, Math.round(w * 0.24), 1, [40, 20, 30]);
      });
      return p;
    }
    return o.anim === "none" ? [frame(0)] : [frame(0), frame(1)];
  }
  function firstRow(p) { for (var y = 0; y < p.h; y++) for (var x = 0; x < p.w; x++) if (p.alpha(x, y)) return y; return 0; }

  function genSlime(r, o) {
    var w = o.w, h = o.h, col = o.color ? PK.rgb(o.color) : vivid(r, 0.55);
    var shapes = o.anim === "none" ? [[1, 1]] : [[1, 1], [1.12, 0.84], [1, 1], [0.9, 1.12]];
    return shapes.map(function (sc) {
      var p = new Pix(w, h), rx = w * 0.44 * sc[0], ry = h * 0.62 * sc[1];
      ellipse(p, w / 2, h - 1, rx, ry, col, function (x, y) { return y < h; });
      finish(p, o, function (q) {
        var top = firstRow(q), ey = Math.round(top + (h - top) * 0.42), es = Math.max(1, Math.round(w / 14));
        rect(q, Math.round(w * 0.36), ey, es, es + 1, [30, 24, 40]);
        rect(q, Math.round(w * 0.64) - es, ey, es, es + 1, [30, 24, 40]);
        var hx = Math.round(w / 2 - rx * 0.55), hy = Math.round(top + 2);
        q.set(hx, hy, [255, 255, 255]); q.set(hx + 1, hy, [255, 255, 255]); q.set(hx, hy + 1, [255, 255, 255]);
      });
      return p;
    });
  }

  function genBat(r, o) {
    var w = o.w, h = o.h, col = o.color ? PK.rgb(o.color) : r.pick([[92, 72, 112], [70, 64, 82], [120, 56, 70]]);
    var wing = PK.darker(col, 1), frames = o.anim === "none" ? [1] : [0, 1, 2, 1];
    return frames.map(function (f) {
      var p = new Pix(w, h), cy = h * 0.46, up = [-0.3, 0, 0.22][f] * h, cx = w / 2;
      var tipX = w * 0.02, tipY = cy + up - h * 0.08, s1 = w * 0.18, s2 = w * 0.33;
      poly(p, [[cx - w * 0.06, cy - h * 0.1], [tipX, tipY], [tipX + w * 0.02, tipY + h * 0.12], [s1, cy + up * 0.5 + h * 0.06], [s1 + w * 0.05, cy + up * 0.35 + h * 0.16], [s2, cy + up * 0.2 + h * 0.1], [s2 + w * 0.05, cy + h * 0.2], [cx - w * 0.06, cy + h * 0.12]], wing);
      mirror(p);
      ellipse(p, cx, cy + h * 0.04, w * 0.14, h * 0.18, col);
      poly(p, [[cx - w * 0.12, cy - h * 0.06], [cx - w * 0.04, cy - h * 0.06], [cx - w * 0.1, cy - h * 0.24]], col);
      poly(p, [[cx + w * 0.04, cy - h * 0.06], [cx + w * 0.12, cy - h * 0.06], [cx + w * 0.1, cy - h * 0.24]], col);
      finish(p, o, function (q) {
        var ey = Math.round(cy - h * 0.02), e = [255, 90, 80];
        q.set(Math.round(cx - w * 0.07), ey, e);
        q.set(Math.round(cx + w * 0.07) - 1, ey, e);
        if (w >= 16) { q.set(Math.round(cx - 1), ey + 2, [250, 250, 250]); q.set(Math.round(cx), ey + 2, [250, 250, 250]); }
      });
      return p;
    });
  }

  function genGhost(r, o) {
    var w = o.w, h = o.h, col = o.color ? PK.rgb(o.color) : r.pick([[230, 236, 250], [214, 240, 230], [226, 220, 250], [250, 236, 236], [200, 226, 255]]);
    var tails = r.int(3, 5), wide = r.range(0.34, 0.42), arms = r.chance(0.5), mouth = r.pick(["o", "smile", "none", "fang"]);
    var eye = r.pick([[40, 36, 60], [70, 30, 90], [20, 20, 30]]), cheeks = r.chance(0.4);
    var frames = o.anim === "none" ? [0] : [0, 1, 2, 3];
    return frames.map(function (f) {
      var p = new Pix(w, h), bob = Math.round(Math.sin(f / 4 * Math.PI * 2));
      ellipse(p, w / 2, h * 0.42 + bob, w * wide, h * 0.36, col);
      rect(p, w * (0.5 - wide), h * 0.42 + bob, w * wide * 2, h * 0.4, col);
      var wv = w * wide * 2 / tails;
      for (var i = 0; i < tails; i++) {
        var x0 = w * (0.5 - wide) + i * wv, off = (i + f) % 2 ? 0 : 1;
        poly(p, [[x0, h * 0.8 + bob], [x0 + wv, h * 0.8 + bob], [x0 + wv / 2, h * 0.95 + bob - off]], col);
      }
      if (arms) {
        var ay = h * 0.52 + bob + (f % 2 ? 1 : 0);
        ellipse(p, w * (0.5 - wide) - w * 0.04, ay, w * 0.08, h * 0.06, col);
        ellipse(p, w * (0.5 + wide) + w * 0.04, ay, w * 0.08, h * 0.06, col);
      }
      finish(p, o, function (q) {
        var ey = Math.round(h * 0.38 + bob), es = Math.max(1, Math.round(w / 10));
        rect(q, Math.round(w * 0.34), ey, es, es + 1, eye);
        rect(q, Math.round(w * 0.62), ey, es, es + 1, eye);
        if (cheeks && w >= 16) { q.set(Math.round(w * 0.28), ey + es + 1, [250, 170, 190]); q.set(Math.round(w * 0.7), ey + es + 1, [250, 170, 190]); }
        if (h < 16 || mouth === "none") return;
        if (mouth === "o") ellipse(q, w / 2, ey + es + 3, Math.max(1, w * 0.06), Math.max(1, h * 0.06), eye);
        else if (mouth === "smile") { line(q, w * 0.42, ey + es + 2, w * 0.46, ey + es + 3, eye); line(q, w * 0.47, ey + es + 3, w * 0.56, ey + es + 2, eye); }
        else { rect(q, w * 0.4, ey + es + 2, w * 0.2, 1, eye); q.set(Math.round(w * 0.44), ey + es + 3, [255, 255, 255]); }
      });
      return p;
    });
  }


  var METALS = { steel: [196, 204, 218], gold: [236, 186, 72], bronze: [196, 124, 70], dark: [110, 110, 130], crystal: [140, 220, 255] };
  function metal(r, o) { return METALS[o.metal] || r.pick([METALS.steel, METALS.steel, METALS.gold, METALS.bronze, METALS.crystal]); }

  function genSword(r, o) {
    var w = o.w, h = o.h, s = w / 16, blade = metal(r, o), guard = r.pick([METALS.gold, METALS.bronze, [120, 80, 150], METALS.dark]);
    var grip = r.pick([[110, 64, 40], [60, 50, 70], [150, 40, 40]]), gem = vivid(r, 0.55);
    var kind = o.kind || r.pick(["sword", "sword", "dagger", "great"]);
    var len = kind === "dagger" ? 0.55 : (kind === "great" ? 1 : 0.82), bw = (kind === "great" ? 2.6 : 1.8) * s;
    var p = new Pix(w, h);
    var hx = w * 0.2, hy = h * 0.8, tx = hx + (w * 0.74 - hx) * len + (1 - len) * 0, ty = hy - (h * 0.74) * len;
    thick(p, hx + 2 * s, hy - 2 * s, tx, ty, bw, blade);
    poly(p, [[tx - bw * 0.5, ty + bw * 0.3], [tx + bw * 0.3, ty - bw * 0.5], [tx + 1.6 * s, ty - 1.6 * s]], blade);
    thick(p, hx - 0.4 * s, hy - 4.2 * s, hx + 4.2 * s, hy + 0.4 * s, 1.6 * s, guard);
    thick(p, hx - 1.6 * s, hy + 1.6 * s, hx + 1 * s, hy - 1 * s, 1.4 * s, grip);
    circle(p, hx - 2 * s, hy + 2 * s, Math.max(0.9, 1.1 * s), guard);
    finish(p, o, function (q) {
      line(q, hx + 2.6 * s, hy - 3.2 * s, tx - 0.4 * s, ty + 0.2 * s, PK.lighter(blade, 2));
      if (w >= 24) circle(q, hx + 1.9 * s, hy - 1.9 * s, Math.max(0.8, 0.8 * s), gem);
    });
    return [p];
  }

  function genAxe(r, o) {
    var w = o.w, h = o.h, s = w / 16, head = metal(r, o), handle = r.pick([[130, 86, 50], [100, 70, 44], [160, 120, 80], [80, 60, 60]]);
    var p = new Pix(w, h), style = o.style || r.pick(["single", "double", "bearded", "cleaver"]), size = r.range(0.85, 1.2);
    thick(p, w * 0.22, h * 0.9, w * 0.66, h * 0.16, Math.max(1, 1.6 * s), handle);
    var cx = w * 0.62, cy = h * 0.26, k = s * size;
    if (style === "cleaver") poly(p, [[cx - 1 * k, cy - 3 * k], [cx + 5.4 * k, cy - 3.6 * k], [cx + 5.4 * k, cy + 3 * k], [cx - 1 * k, cy + 2.6 * k]], head);
    else if (style === "bearded") poly(p, [[cx - 1 * k, cy - 2 * k], [cx + 4.4 * k, cy - 4 * k], [cx + 4.8 * k, cy + 1 * k], [cx + 2 * k, cy + 6 * k], [cx - 0.6 * k, cy + 2 * k]], head);
    else poly(p, [[cx - 1 * k, cy - 2.4 * k], [cx + 4.6 * k, cy - 4.6 * k], [cx + 5.6 * k, cy + 0.6 * k], [cx + 3.4 * k, cy + 4.6 * k], [cx - 0.6 * k, cy + 2.4 * k]], head);
    if (style === "double") poly(p, [[cx - 0.8 * k, cy - 1.6 * k], [cx - 3.8 * k, cy - 3.2 * k], [cx - 3.4 * k, cy + 2 * k], [cx - 0.8 * k, cy + 1.6 * k]], head);
    finish(p, o, function (q) {
      line(q, cx + 4.4 * k, cy - 3.4 * k, cx + 4.9 * k, cy + 0.4 * k, PK.lighter(head, 2));
      if (r.chance(0.5)) rect(q, w * 0.3, h * 0.7, Math.max(1, 1.4 * s), Math.max(1, 1.4 * s), r.pick([[200, 60, 60], [230, 190, 80], [80, 120, 220]]));
    });
    return [p];
  }

  function genStaff(r, o) {
    var w = o.w, h = o.h, s = w / 16, wood = r.pick([[120, 80, 50], [80, 60, 44], [200, 190, 170]]), orb = o.color ? PK.rgb(o.color) : vivid(r, 0.58);
    var p = new Pix(w, h);
    thick(p, w * 0.24, h * 0.94, w * 0.66, h * 0.3, Math.max(1, 1.4 * s), wood);
    var ox = w * 0.7, oy = h * 0.22;
    thick(p, ox - 2.6 * s, oy + 2.4 * s, ox - 3 * s, oy - 1.4 * s, Math.max(1, s), wood);
    thick(p, ox + 2.4 * s, oy + 2.6 * s, ox + 3 * s, oy - 1 * s, Math.max(1, s), wood);
    circle(p, ox, oy, 2.4 * s, orb);
    finish(p, o, function (q) {
      q.set(Math.round(ox - s), Math.round(oy - s), [255, 255, 255]);
    });
    return [p];
  }

  function genPotion(r, o) {
    var w = o.w, h = o.h, s = w / 16, liquid = o.color ? PK.rgb(o.color) : r.pick([[220, 50, 60], [60, 120, 230], [70, 200, 90], [180, 80, 220], [240, 200, 60]]);
    var glass = [200, 225, 240], cork = [170, 120, 70];
    var shape = o.shape || r.pick(["round", "tall", "flask"]);
    var p = new Pix(w, h), cx = w / 2;
    var by = shape === "tall" ? h * 0.6 : h * 0.64, br = shape === "tall" ? w * 0.28 : w * 0.36;
    if (shape === "flask") poly(p, [[cx - 1.6 * s, h * 0.34], [cx + 1.6 * s, h * 0.34], [cx + w * 0.4, h * 0.92], [cx - w * 0.4, h * 0.92]], glass);
    else if (shape === "tall") rect(p, cx - br, h * 0.34, br * 2, h * 0.58, glass);
    else circle(p, cx, by, br, glass);
    rect(p, cx - 1.6 * s, h * 0.18, 3.2 * s, h * 0.2, glass);
    rect(p, cx - 1.9 * s, h * 0.06, 3.8 * s, h * 0.14, cork);
    var level = h * (shape === "tall" ? 0.5 : 0.56);
    for (var y = Math.floor(level); y < h; y++) for (var x = 0; x < w; x++) if (p.sameColor(x, y, glass)) p.set(x, y, liquid);
    finish(p, o, function (q) {
      for (var y2 = Math.floor(level) + 1; y2 < h; y2 += 3) q.set(Math.round(cx + ((y2 * 7) % 5) - 2), y2, PK.lighter(liquid, 2));
      line(q, cx - br * 0.55, by - br * 0.5, cx - br * 0.55, by + br * 0.1, [255, 255, 255]);
    });
    return [p];
  }

  function genGem(r, o) {
    var w = o.w, h = o.h, col = o.color ? PK.rgb(o.color) : vivid(r, 0.55);
    var cut = o.cut || r.pick(["diamond", "round", "emerald", "heart"]);
    var t = PK.ramp(col, 7, { at: 3 }), p = new Pix(w, h);
    var L = w * 0.08, R = w * 0.92, T = h * 0.1, B = h * 0.92, cx = w / 2;
    if (cut === "diamond") {
      var g = h * 0.38, ti = w * 0.24;
      poly(p, [[L, g], [L + ti * 0.6, T], [cx - ti * 0.5, T], [cx - ti * 0.2, g]], t[4]);
      poly(p, [[cx - ti * 0.5, T], [cx + ti * 0.5, T], [cx + ti * 0.2, g], [cx - ti * 0.2, g]], t[5]);
      poly(p, [[cx + ti * 0.5, T], [R - ti * 0.6, T], [R, g], [cx + ti * 0.2, g]], t[3]);
      poly(p, [[L, g], [cx - ti * 0.2, g], [cx, B]], t[3]);
      poly(p, [[cx - ti * 0.2, g], [cx + ti * 0.2, g], [cx, B]], t[2]);
      poly(p, [[cx + ti * 0.2, g], [R, g], [cx, B]], t[1]);
    } else if (cut === "emerald") {
      var c = Math.max(1, Math.round(w * 0.16)), i = Math.max(1, Math.round(w * 0.2));
      var top = h * 0.16, bot = h * 0.84;
      poly(p, [[L + c, top], [R - c, top], [R, top + c], [R, bot - c], [R - c, bot], [L + c, bot], [L, bot - c], [L, top + c]], t[3]);
      poly(p, [[L + c, top], [R - c, top], [R - i, top + i * 0.8], [L + i, top + i * 0.8]], t[5]);
      poly(p, [[L, top + c], [L + i, top + i * 0.8], [L + i, bot - i * 0.8], [L, bot - c]], t[4]);
      poly(p, [[R, top + c], [R, bot - c], [R - i, bot - i * 0.8], [R - i, top + i * 0.8]], t[2]);
      poly(p, [[L + i, bot - i * 0.8], [R - i, bot - i * 0.8], [R - c, bot], [L + c, bot]], t[1]);
      rect(p, L + i, top + i * 0.8, (R - i) - (L + i), (bot - i * 0.8) - (top + i * 0.8), t[4]);
    } else if (cut === "heart") {
      var rr = w * 0.22, cy = h * 0.42;
      circle(p, cx - rr * 0.95, cy - rr * 0.4, rr, t[4]);
      circle(p, cx + rr * 0.95, cy - rr * 0.4, rr, t[3]);
      poly(p, [[cx - rr * 1.93, cy - rr * 0.15], [cx, cy - rr * 0.15], [cx, cy + rr * 2.1]], t[3]);
      poly(p, [[cx, cy - rr * 0.15], [cx + rr * 1.93, cy - rr * 0.15], [cx, cy + rr * 2.1]], t[2]);
      poly(p, [[cx - rr * 0.9, cy - rr * 0.4], [cx, cy + rr * 0.1], [cx - rr * 0.2, cy + rr * 1.2]], t[5]);
    } else {
      var pts = 8, rad = w * 0.42;
      for (var k = 0; k < pts; k++) {
        var a0 = k / pts * Math.PI * 2 - Math.PI / 8, a1 = (k + 1) / pts * Math.PI * 2 - Math.PI / 8;
        var mid = (a0 + a1) / 2, face = Math.cos(mid - Math.PI * 1.25);
        poly(p, [[cx, h / 2], [cx + Math.cos(a0) * rad, h / 2 + Math.sin(a0) * rad], [cx + Math.cos(a1) * rad, h / 2 + Math.sin(a1) * rad]], t[3 + Math.round(face * 1.6)]);
      }
      circle(p, cx, h / 2, rad * 0.45, t[5]);
    }
    return [finish(p, Object.assign({}, o, { shade: false }), function (q) {
      var sx = Math.round(w * 0.36), sy = Math.round(h * (cut === "diamond" ? 0.2 : 0.3));
      q.set(sx, sy, [255, 255, 255]);
      if (w >= 16) { q.set(sx + 1, sy, t[6]); q.set(sx, sy + 1, t[6]); }
    })];
  }

  function genCoin(r, o) {
    var w = o.w, h = o.h, col = o.color ? PK.rgb(o.color) : r.pick([METALS.gold, METALS.gold, METALS.steel, METALS.bronze]);
    var sym = r.pick(["star", "dot", "bar", "diamond"]);
    var n = o.anim === "none" ? 1 : 6;
    var out = [];
    for (var f = 0; f < n; f++) {
      var t = Math.abs(Math.cos(f / n * Math.PI)), rx = Math.max(0.6, w * 0.42 * t), p = new Pix(w, h);
      ellipse(p, w / 2, h / 2, rx, h * 0.42, PK.darker(col, 1));
      ellipse(p, w / 2, h / 2, Math.max(0.5, rx - Math.max(1, w / 12)), h * 0.42 - Math.max(1, h / 12), col);
      finish(p, Object.assign({}, o, { regions: "shape" }), function (q) {
        if (t > 0.5) {
          var c = PK.darker(col, 1), cx = Math.round(w / 2 - 0.5), cy = Math.round(h / 2 - 0.5), z = Math.max(1, Math.round(w / 10 * t));
          if (sym === "bar") rect(q, cx, cy - z, 1 + (w >= 16 ? 1 : 0), 2 * z + 1, c);
          else if (sym === "dot") circle(q, w / 2, h / 2, Math.max(1, z * 0.8), c);
          else if (sym === "diamond") poly(q, [[w / 2, h / 2 - z - 1], [w / 2 + z * t, h / 2], [w / 2, h / 2 + z + 1], [w / 2 - z * t, h / 2]], c);
          else { rect(q, cx - z + 1, cy, 2 * z - 1, 1, c); rect(q, cx, cy - z + 1, 1, 2 * z - 1, c); }
        }
        if (t > 0.3) q.set(Math.round(w / 2 - rx * 0.5), Math.round(h * 0.28), [255, 255, 240]);
      });
      out.push(p);
    }
    return out;
  }

  function genKey(r, o) {
    var w = o.w, h = o.h, s = w / 16, col = metal(r, o), p = new Pix(w, h);
    var bow = r.pick(["ring", "ring", "square", "clover"]), gem = r.chance(0.4) ? vivid(r, 0.55) : null, teeth = r.int(1, 3), len = r.range(0.8, 0.9);
    var bx = Math.round(w * 0.06), by = Math.round(h * 0.06), bs = Math.round(w * r.range(0.36, 0.46));
    if (bow === "square") p.blit(PK.renderBlockout([{ type: "box", op: "add", x: bx, y: by, w: bs, h: bs, color: col, bevel: 0.5 }, { type: "box", op: "cut", x: bx + Math.round(bs * 0.3), y: by + Math.round(bs * 0.3), w: Math.max(1, Math.round(bs * 0.4)), h: Math.max(1, Math.round(bs * 0.4)), bevel: 0 }], w, h, { tones: o.tones || 2, outline: "none" }));
    else if (bow === "clover") { var c3 = Math.round(bs * 0.5), rr = [{ type: "torus", op: "add", x: bx + Math.round(bs * 0.25), y: by, w: c3, h: c3, color: col, tube: 0.45 }, { type: "torus", op: "add", x: bx, y: by + Math.round(bs * 0.45), w: c3, h: c3, color: col, tube: 0.45 }, { type: "torus", op: "add", x: bx + Math.round(bs * 0.5), y: by + Math.round(bs * 0.45), w: c3, h: c3, color: col, tube: 0.45 }]; p.blit(PK.renderBlockout(rr, w, h, { tones: o.tones || 2, outline: "none" })); }
    else p.blit(PK.renderBlockout([{ type: "torus", op: "add", x: bx, y: by, w: bs, h: bs, color: col, tube: 0.42 }], w, h, { tones: o.tones || 2, outline: "none" }));
    var sx = bx + bs * 0.85, sy = by + bs * 0.85, ex = w * len, ey = h * len;
    thick(p, sx, sy, ex, ey, Math.max(1, 1.6 * s), col);
    for (var i = 0; i < teeth; i++) {
      var t = 0.55 + i * 0.16, tx = sx + (ex - sx) * t, ty = sy + (ey - sy) * t;
      thick(p, tx, ty, tx - 1.8 * s, ty + 1.8 * s * r.range(0.7, 1.2), Math.max(1, 1.2 * s), col);
    }
    return [finish(p, Object.assign({}, o, { shade: false }), function (q) { if (gem && w >= 16) circle(q, bx + bs / 2, by + bs / 2, Math.max(0.8, s), gem); })];
  }

  function genHeart(r, o) {
    var w = o.w, h = o.h, col = o.color ? PK.rgb(o.color) : r.pick([[226, 48, 70], [226, 48, 70], [240, 110, 170], [80, 160, 240], [240, 190, 60], [150, 90, 220], [60, 200, 120]]);
    var round = r.range(0.9, 1.08), point = r.range(1.8, 2.15), fill = r.pick([1, 1, 1, 0.5]), shine = r.pick(["dot", "arc", "star"]);
    var frames = o.anim === "none" ? [1] : [1, 1.08, 1, 0.94];
    return frames.map(function (k) {
      var p = new Pix(w, h), cx = w / 2, cy = h * 0.52;
      var rr = w * 0.24 * k * round;
      circle(p, cx - rr * 0.95, cy - rr * 0.55, rr, col);
      circle(p, cx + rr * 0.95, cy - rr * 0.55, rr, col);
      poly(p, [[cx - rr * 1.93, cy - rr * 0.3], [cx + rr * 1.93, cy - rr * 0.3], [cx, cy + rr * point]], col);
      if (fill < 1) for (var y = 0; y < h; y++) for (var x = Math.ceil(cx); x < w; x++) if (p.alpha(x, y)) p.set(x, y, [70, 60, 80]);
      finish(p, Object.assign({}, o, { regions: "shape" }), function (q) {
        var hx = Math.round(cx - rr * 1.3), hy = Math.round(cy - rr * 0.9), white = [255, 240, 240];
        q.set(hx, hy, white);
        if (shine === "arc" && w >= 12) { q.set(hx, hy + 1, white); q.set(hx + 1, hy - 1, white); }
        else if (shine === "star" && w >= 12) { q.set(hx + 1, hy, white); q.set(hx - 1, hy, white); q.set(hx, hy - 1, white); q.set(hx, hy + 1, white); }
        else if (w >= 16) q.set(hx, hy + 1, white);
      });
      return p;
    });
  }

  function genShield(r, o) {
    var w = o.w, h = o.h, s = w / 16, rim = metal(r, o), field = vivid(r, 0.46), mark = r.pick([METALS.gold, [240, 240, 240], vivid(r, 0.6)]);
    var p = new Pix(w, h), cx = w / 2;
    var outer = [[w * 0.1, h * 0.08], [w * 0.9, h * 0.08], [w * 0.9, h * 0.5], [cx, h * 0.96], [w * 0.1, h * 0.5]];
    poly(p, outer, rim);
    var inner = outer.map(function (q) { return [cx + (q[0] - cx) * 0.78, h * 0.5 + (q[1] - h * 0.5) * 0.82]; });
    poly(p, inner, field);
    var emblem = r.pick(["cross", "bend", "circle", "chevron"]);
    finish(p, o, function (q) {
      var m = PK.lighter(mark, 0);
      if (emblem === "cross") { rect(q, cx - s, h * 0.22, 2 * s, h * 0.5, m); rect(q, w * 0.26, h * 0.38, w * 0.48, 2 * s, m); }
      else if (emblem === "circle") circle(q, cx, h * 0.46, w * 0.16, m);
      else if (emblem === "chevron") { thick(q, w * 0.26, h * 0.56, cx, h * 0.3, 1.6 * s, m); thick(q, cx, h * 0.3, w * 0.74, h * 0.56, 1.6 * s, m); }
      else thick(q, w * 0.24, h * 0.2, w * 0.74, h * 0.68, 1.8 * s, m);
    });
    return [p];
  }

  function genChest(r, o) {
    var w = o.w, h = o.h, s = w / 16, wood = r.pick([[150, 96, 56], [120, 76, 50], [170, 120, 70]]), band = r.pick([METALS.gold, METALS.dark, METALS.steel]);
    var open = o.open === true, p = new Pix(w, h);
    rect(p, w * 0.08, h * 0.44, w * 0.84, h * 0.46, wood);
    if (!open) ellipse(p, w / 2, h * 0.46, w * 0.42, h * 0.3, PK.lighter(wood, 1), function (x, y) { return y < h * 0.46; });
    else { rect(p, w * 0.08, h * 0.12, w * 0.84, h * 0.2, PK.darker(wood, 1)); rect(p, w * 0.12, h * 0.36, w * 0.76, h * 0.1, [250, 214, 90]); }
    finish(p, o, function (q) {
      rect(q, w * 0.08, h * 0.44, w * 0.84, Math.max(1, s), band);
      rect(q, w * 0.2, h * 0.2, Math.max(1, 1.4 * s), h * 0.7, band);
      rect(q, w * 0.8 - 1.4 * s, h * 0.2, Math.max(1, 1.4 * s), h * 0.7, band);
      rect(q, w / 2 - 1.2 * s, h * 0.46, 2.4 * s, 2.8 * s, METALS.gold);
      q.set(Math.round(w / 2 - 0.5), Math.round(h * 0.46 + 1.6 * s), [40, 30, 30]);
      if (open) for (var i = 0; i < 4; i++) q.set(Math.round(w * (0.2 + i * 0.2)), Math.round(h * 0.3), [255, 255, 200]);
    });
    return [p];
  }

  function genBomb(r, o) {
    var w = o.w, h = o.h, s = w / 16, frames = o.anim === "none" ? [0] : [0, 1, 2];
    var body = o.color ? PK.rgb(o.color) : r.pick([[58, 58, 76], [48, 56, 90], [90, 40, 48], [60, 70, 60], [40, 40, 44]]);
    var rad = r.range(0.32, 0.38), cx = w * r.range(0.44, 0.5), cy = h * (1 - rad - 0.04);
    var fuse = r.pick([[200, 170, 120], [230, 220, 200], [140, 110, 80]]), bend = r.range(-0.12, 0.14), capCol = r.pick([[110, 110, 130], [180, 150, 70], [150, 150, 160]]);
    var skull = r.chance(0.3) && w >= 16, band = !skull && r.chance(0.35);
    return frames.map(function (f) {
      var p = new Pix(w, h);
      circle(p, cx, cy, w * rad, body);
      rect(p, cx - 1.5 * s, cy - w * rad - 1.6 * s, 3 * s, 2.4 * s, capCol);
      if (band) rect(p, cx - w * rad, cy - Math.max(1, s * 0.6), w * rad * 2, Math.max(1, s * 1.2), capCol);
      finish(p, o, function (q) {
        var fx0 = cx + 0.5 * s, fy0 = cy - w * rad - 1.6 * s, fx1 = cx + w * (0.2 + bend), fy1 = h * 0.06;
        line(q, fx0, fy0, (fx0 + fx1) / 2 + bend * w * 0.3, (fy0 + fy1) / 2, fuse);
        line(q, (fx0 + fx1) / 2 + bend * w * 0.3, (fy0 + fy1) / 2, fx1, fy1, fuse);
        var sx = Math.round(fx1), sy = Math.max(1, Math.round(fy1) - 1), c = [[255, 240, 120], [255, 170, 60], [255, 90, 50]][f];
        q.set(sx, sy, [255, 255, 220]);
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d, i) { if ((i + f) % 3) q.set(sx + d[0], sy + d[1], c); });
        q.set(Math.round(cx - w * rad * 0.5), Math.round(cy - w * rad * 0.5), [200, 200, 230]);
        if (skull) { var k = [236, 232, 220]; rect(q, cx - 2 * s, cy - 1.4 * s, 4 * s, 3 * s, k); q.set(Math.round(cx - s), Math.round(cy - 0.4 * s), body); q.set(Math.round(cx + s) - 1, Math.round(cy - 0.4 * s), body); }
      });
      return p;
    });
  }

  function genBook(r, o) {
    var w = o.w, h = o.h, s = w / 16, cover = vivid(r, 0.4), pages = [240, 232, 210], p = new Pix(w, h);
    poly(p, [[w * 0.18, h * 0.12], [w * 0.86, h * 0.1], [w * 0.86, h * 0.84], [w * 0.18, h * 0.88]], cover);
    rect(p, w * 0.14, h * 0.84, w * 0.72, h * 0.08, pages);
    rect(p, w * 0.12, h * 0.12, w * 0.1, h * 0.78, PK.darker(cover, 1));
    finish(p, o, function (q) {
      var m = r.pick([METALS.gold, [240, 240, 240]]);
      circle(q, w * 0.54, h * 0.46, Math.max(1, w * 0.14), m);
      circle(q, w * 0.54, h * 0.46, Math.max(0.5, w * 0.07), cover);
      rect(q, w * 0.26, h * 0.18, w * 0.54, Math.max(1, s * 0.8), m);
    });
    return [p];
  }

  function genMushroom(r, o) {
    var w = o.w, h = o.h, cap = o.color ? PK.rgb(o.color) : r.pick([[220, 50, 50], [220, 50, 50], [120, 90, 200], [230, 150, 50], [90, 170, 80], [190, 140, 100], [80, 140, 220]]);
    var stem = r.pick([[236, 226, 200], [226, 214, 190], [240, 236, 226]]);
    var shape = r.pick(["round", "flat", "tall", "cone"]), capH = shape === "flat" ? 0.34 : (shape === "tall" ? 0.56 : 0.46), capW = shape === "flat" ? 0.48 : (shape === "tall" ? 0.38 : 0.46);
    var stemW = r.range(0.22, 0.32), face = r.chance(0.6) && h >= 16;
    var p = new Pix(w, h), rim = h * (0.3 + capH);
    rect(p, w * (0.5 - stemW / 2), rim - h * 0.04, w * stemW, h - rim + h * 0.02, stem);
    if (shape === "cone") poly(p, [[w * (0.5 - capW), rim], [w * (0.5 + capW), rim], [w * 0.5, h * 0.04]], cap);
    else ellipse(p, w / 2, rim, w * capW, h * capH, cap, function (x, y) { return y < rim; });
    var spots = [], n = r.int(2, 5);
    for (var i = 0; i < n; i++) spots.push([r.range(0.5 - capW * 0.7, 0.5 + capW * 0.7), r.range(rim / h - capH * 0.8, rim / h - capH * 0.2), r.range(0.04, 0.08)]);
    finish(p, o, function (q) {
      spots.forEach(function (sp) { var x = w * sp[0], y = h * sp[1]; if (q.alpha(Math.round(x), Math.round(y))) circle(q, x, y, Math.max(0.7, w * sp[2]), [250, 250, 244]); });
      if (face) { var fy = Math.round(rim + (h - rim) * 0.35); q.set(Math.round(w * 0.44), fy, [40, 30, 30]); q.set(Math.round(w * 0.56), fy, [40, 30, 30]); }
    });
    return [p];
  }

  function genApple(r, o) {
    var w = o.w, h = o.h, col = o.color ? PK.rgb(o.color) : r.pick([[220, 40, 50], [120, 200, 70], [240, 190, 60]]), p = new Pix(w, h);
    circle(p, w * 0.4, h * 0.58, w * 0.32, col);
    circle(p, w * 0.6, h * 0.58, w * 0.32, col);
    finish(p, Object.assign({}, o, { regions: "shape" }), function (q) {
      thick(q, w * 0.5, h * 0.3, w * 0.56, h * 0.1, Math.max(1, w / 16), [110, 70, 40]);
      poly(q, [[w * 0.56, h * 0.2], [w * 0.8, h * 0.08], [w * 0.74, h * 0.24]], [80, 170, 60]);
      q.set(Math.round(w * 0.3), Math.round(h * 0.44), [255, 255, 255]);
    });
    return [p];
  }


  function genTree(r, o) {
    var w = o.w, h = o.h, leaf = o.color ? PK.rgb(o.color) : r.pick([[70, 150, 60], [90, 160, 50], [60, 130, 80], [200, 120, 50], [220, 170, 60], [230, 140, 170]]);
    var bark = [110, 76, 50], p = new Pix(w, h);
    poly(p, [[w * 0.42, h * 0.5], [w * 0.58, h * 0.5], [w * 0.62, h], [w * 0.38, h]], bark);
    var blobs = r.int(4, 7);
    for (var i = 0; i < blobs; i++) {
      var a = i / blobs * Math.PI * 2 + r.range(0, 0.6), d = w * r.range(0.12, 0.22);
      circle(p, w / 2 + Math.cos(a) * d, h * 0.38 + Math.sin(a) * d * 0.8, w * r.range(0.18, 0.26), leaf);
    }
    circle(p, w / 2, h * 0.36, w * 0.28, leaf);
    PK.autoShade(p, { tones: o.tones || 2, dither: o.dither, light: o.light, regions: "shape" });
    var lit = PK.lighter(leaf, 1), n = noise2(r.int(1, 1e6), 64);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var c = p.get(x, y);
      if (!c[3] || y > h * 0.66) continue;
      if (n(x * 0.7, y * 0.7) > 0.72 && PK.distance(c, leaf) < 0.08) p.set(x, y, lit);
    }
    if (o.fruit || r.chance(0.3)) { var fr = r.pick([[230, 50, 50], [255, 200, 60], [250, 120, 180]]); for (var k = 0; k < 4; k++) circle(p, w * r.range(0.3, 0.7), h * r.range(0.2, 0.5), Math.max(0.6, w / 24), fr); }
    return [finish(p, Object.assign({}, o, { shade: false }))];
  }

  function genPine(r, o) {
    var w = o.w, h = o.h, leaf = o.color ? PK.rgb(o.color) : r.pick([[50, 120, 80], [40, 100, 70], [70, 130, 90]]), p = new Pix(w, h);
    rect(p, w * 0.44, h * 0.78, w * 0.12, h * 0.22, [110, 76, 50]);
    var tiers = r.int(3, 4);
    for (var i = 0; i < tiers; i++) {
      var y0 = h * (0.04 + i * 0.2), y1 = y0 + h * 0.34, hw = w * (0.2 + i * 0.1);
      poly(p, [[w / 2, y0], [w / 2 + hw, y1], [w / 2 - hw, y1]], leaf);
    }
    var snow = o.snow || r.chance(0.25);
    return [finish(p, Object.assign({}, o, { regions: "shape" }), function (q) {
      if (!snow) return;
      for (var i2 = 0; i2 < tiers; i2++) { var yy = Math.round(h * (0.04 + i2 * 0.2) + 1); rect(q, w / 2 - 1, yy, 2, 1, [240, 246, 255]); }
    })];
  }

  function genBush(r, o) {
    var w = o.w, h = o.h, leaf = o.color ? PK.rgb(o.color) : r.pick([[70, 150, 60], [60, 130, 70], [100, 160, 60]]), p = new Pix(w, h);
    for (var i = 0; i < 5; i++) circle(p, w * (0.22 + i * 0.14), h * (0.64 - Math.sin(i / 4 * Math.PI) * 0.18), w * r.range(0.2, 0.26), leaf);
    rect(p, w * 0.1, h * 0.64, w * 0.8, h * 0.3, leaf);
    var berries = o.berries || r.chance(0.4), bc = r.pick([[230, 50, 60], [80, 90, 230], [250, 250, 250]]);
    return [finish(p, Object.assign({}, o, { regions: "shape" }), function (q) {
      if (berries) for (var k = 0; k < 5; k++) q.set(Math.round(w * r.range(0.2, 0.8)), Math.round(h * r.range(0.5, 0.85)), bc);
    })];
  }

  function genRock(r, o) {
    var w = o.w, h = o.h, col = o.color ? PK.rgb(o.color) : r.pick([[140, 136, 150], [150, 130, 110], [120, 126, 140], [170, 160, 150]]);
    var p = new Pix(w, h), n = noise2(r.int(1, 1e6), 64), cx = w / 2, cy = h * 0.6;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var dx = (x + 0.5 - cx) / (w * 0.46), dy = (y + 0.5 - cy) / (h * 0.4);
      var a = Math.atan2(dy, dx), rr = 0.8 + n(Math.cos(a) * 2 + 3, Math.sin(a) * 2 + 3) * 0.35;
      if (dx * dx + dy * dy < rr * rr && y < h - 1) p.set(x, y, col);
    }
    return [finish(p, Object.assign({}, o, { regions: "shape" }), function (q) {
      if (w >= 16) { var x0 = Math.round(w * r.range(0.35, 0.55)), y0 = Math.round(h * 0.5); line(q, x0, y0, x0 + 2, y0 + 3, PK.darker(col, 2)); }
      if (r.chance(0.4)) for (var k = 0; k < 3; k++) q.set(Math.round(w * r.range(0.25, 0.75)), Math.round(h * r.range(0.35, 0.5)), [110, 170, 80]);
    })];
  }

  function genFlower(r, o) {
    var w = o.w, h = o.h, petal = o.color ? PK.rgb(o.color) : vivid(r, 0.62), heart = r.pick([[250, 210, 60], [140, 80, 40], [255, 255, 255]]), p = new Pix(w, h);
    thick(p, w / 2, h * 0.4, w / 2, h, Math.max(1, w / 16), [70, 150, 60]);
    poly(p, [[w / 2, h * 0.72], [w * 0.8, h * 0.56], [w * 0.7, h * 0.72]], [80, 170, 70]);
    poly(p, [[w / 2, h * 0.8], [w * 0.2, h * 0.66], [w * 0.3, h * 0.82]], [80, 170, 70]);
    var n = r.pick([5, 6, 8]), cy = h * 0.32;
    for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2; circle(p, w / 2 + Math.cos(a) * w * 0.18, cy + Math.sin(a) * h * 0.18, w * 0.13, petal); }
    return [finish(p, o, function (q) { circle(q, w / 2, cy, Math.max(0.8, w * 0.1), heart); })];
  }

  function genCactus(r, o) {
    var w = o.w, h = o.h, col = [80, 160, 90], p = new Pix(w, h);
    var shapes = [{ type: "capsule", x: w * 0.36, y: h * 0.1, w: w * 0.28, h: h * 0.86 }];
    if (r.chance(0.85)) shapes.push({ type: "capsule", x: w * 0.12, y: h * 0.3, w: w * 0.2, h: h * 0.34 }, { type: "hcylinder", x: w * 0.2, y: h * 0.52, w: w * 0.22, h: h * 0.12 });
    if (r.chance(0.7)) shapes.push({ type: "capsule", x: w * 0.68, y: h * 0.22, w: w * 0.2, h: h * 0.3 }, { type: "hcylinder", x: w * 0.58, y: h * 0.42, w: w * 0.2, h: h * 0.12 });
    shapes.forEach(function (sh) { sh.op = "add"; sh.color = col; sh.x = Math.round(sh.x); sh.y = Math.round(sh.y); sh.w = Math.max(2, Math.round(sh.w)); sh.h = Math.max(2, Math.round(sh.h)); });
    p.blit(PK.renderBlockout(shapes, w, h, { tones: o.tones || 2, light: o.light, dither: o.dither, seams: false }));
    return [finish(p, Object.assign({}, o, { shade: false }), function (q) {
      for (var k = 0; k < Math.round(w / 3); k++) { var x = Math.round(w * r.range(0.38, 0.62)), y = Math.round(h * r.range(0.15, 0.9)); if (q.alpha(x, y)) q.set(x, y, [240, 240, 200]); }
      if (r.chance(0.5)) circle(q, w / 2, h * 0.1, Math.max(1, w * 0.08), [250, 110, 160]);
    })];
  }

  function genCrystals(r, o) {
    var w = o.w, h = o.h, col = o.color ? PK.rgb(o.color) : r.pick([[120, 200, 255], [200, 110, 255], [120, 255, 170], [255, 120, 150], [255, 210, 90]]);
    var t = PK.ramp(col, 7, { at: 3 }), p = new Pix(w, h), n = r.int(3, 5);
    var shards = [];
    for (var i = 0; i < n; i++) {
      var big = i === Math.floor(n / 2);
      shards.push({ x: w * (0.5 + (i - (n - 1) / 2) * 0.16) + r.range(-1, 1), len: h * (big ? r.range(0.7, 0.85) : r.range(0.35, 0.6)), wd: w * (big ? 0.2 : r.range(0.11, 0.16)), tilt: (i - (n - 1) / 2) * r.range(0.18, 0.32) });
    }
    shards.sort(function (a, b) { return a.len - b.len; });
    ellipse(p, w / 2, h * 0.94, w * 0.3, Math.max(1, h * 0.07), [96, 88, 100]);
    shards.forEach(function (sh) {
      var bx = sh.x, by = h * 0.94, dx = Math.sin(sh.tilt), dy = -Math.cos(sh.tilt), nx = -dy, ny = dx;
      function at(u, v) { return [bx + nx * u + dx * v, by + ny * u + dy * v]; }
      var hw = sh.wd / 2, body = sh.len - sh.wd * 0.9;
      poly(p, [at(-hw, 0), at(0, 0), at(0, sh.len), at(-hw, body)], t[4]);
      poly(p, [at(0, 0), at(hw, 0), at(hw, body), at(0, sh.len)], t[2]);
      if (sh.wd > 2.5) line(p, at(-hw * 0.4, body * 0.15)[0], at(-hw * 0.4, body * 0.15)[1], at(-hw * 0.4, body * 0.9)[0], at(-hw * 0.4, body * 0.9)[1], t[6]);
    });
    return [finish(p, Object.assign({}, o, { shade: false }), function (q) { q.set(Math.round(w * 0.47), Math.round(h * 0.26), [255, 255, 255]); })];
  }


  function tileNoise(r, w, cells) { return fbm(r.int(1, 1e6), w, cells || 4, 3); }
  function band(cols, v, x, y, dither) {
    var t = clamp(v, 0, 0.999) * cols.length, k = Math.floor(t);
    if (dither && k + 1 < cols.length && t - k > 0.75 && PK.bayer(x, y) < (t - k - 0.75) * 4) k++;
    return cols[k];
  }

  function genGrass(r, o) {
    var w = o.w, h = o.h, base = o.color ? PK.rgb(o.color) : r.pick([[88, 160, 70], [100, 170, 60], [70, 140, 80]]);
    var cols = PK.ramp(base, 5, { at: 2, span: 0.4 }), n = tileNoise(r, w, 3), p = new Pix(w, h);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) p.set(x, y, band(cols.slice(1, 4), (n(x, y) - 0.2) * 1.7, x, y, true));
    var blades = Math.round(w * h / 22);
    for (var i = 0; i < blades; i++) {
      var bx = r.int(0, w - 1), by = r.int(0, h - 1);
      p.set(bx, by, cols[4]); p.set(bx, (by + 1) % h, cols[3]); p.set((bx + 1) % w, (by + 1) % h, cols[1]);
    }
    if (o.flowers || r.chance(0.35)) { var fc = r.pick([[250, 250, 240], [250, 220, 70], [240, 110, 150]]); for (var k = 0; k < Math.max(1, w / 8); k++) p.set(r.int(0, w - 1), r.int(0, h - 1), fc); }
    return [p];
  }

  function genDirt(r, o) {
    var w = o.w, h = o.h, base = o.color ? PK.rgb(o.color) : [146, 102, 70], cols = PK.ramp(base, 4, { at: 2 }), n = tileNoise(r, w, 4), p = new Pix(w, h);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) p.set(x, y, band(cols.slice(0, 3), (n(x, y) - 0.2) * 1.7, x, y, true));
    for (var i = 0; i < w * h / 40; i++) { var px = r.int(0, w - 1), py = r.int(0, h - 1); p.set(px, py, cols[3]); p.set(px, (py + 1) % h, cols[0]); }
    return [p];
  }

  function genSand(r, o) {
    var w = o.w, h = o.h, cols = PK.ramp(o.color ? PK.rgb(o.color) : [230, 200, 130], 4, { at: 2 }), n = tileNoise(r, w, 2), p = new Pix(w, h);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var wave = Math.sin((x / w + n(x, y) * 0.8) * Math.PI * 2 * 2 + y / h * Math.PI * 2 * 3);
      p.set(x, y, wave > 0.82 ? cols[3] : (wave < -0.9 ? cols[1] : cols[2]));
    }
    for (var i = 0; i < w * h / 50; i++) p.set(r.int(0, w - 1), r.int(0, h - 1), cols[1]);
    return [p];
  }

  function genSnow(r, o) {
    var w = o.w, h = o.h, cols = PK.ramp([226, 236, 250], 4, { at: 2 }), n = tileNoise(r, w, 3), p = new Pix(w, h);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) p.set(x, y, band([cols[1], cols[2], cols[3]], (n(x, y) - 0.2) * 1.6, x, y, true));
    for (var i = 0; i < w * h / 60; i++) p.set(r.int(0, w - 1), r.int(0, h - 1), [255, 255, 255]);
    return [p];
  }

  function slabs(r, w, h, bw, bh, offset, base, mortar, vary) {
    var p = new Pix(w, h), rows = Math.round(h / bh), cols = Math.round(w / bw);
    var tints = [];
    for (var j = 0; j < rows; j++) { tints.push([]); for (var i = 0; i < cols; i++) tints[j].push(r.range(-vary, vary)); }
    var lite = PK.lighter(base, 1), dark = PK.darker(base, 1);
    for (var y = 0; y < h; y++) {
      var row = Math.floor(y / bh), yy = y - row * bh, shift = (row % 2) * offset;
      for (var x = 0; x < w; x++) {
        var xs = (x + shift) % w, colI = Math.floor(xs / bw), xx = xs - colI * bw;
        if (yy === bh - 1 || xx === bw - 1) { p.set(x, y, mortar); continue; }
        var t = tints[row % rows][colI % cols];
        var c = PK.adjust(new Pix(1, 1, new Uint8ClampedArray([base[0], base[1], base[2], 255])), { lightness: t * 30 }).get(0, 0);
        if (yy === 0 || xx === 0) c = t > 0 ? PK.lighter(c, 1) : mix(c, lite, 0.6);
        else if (yy === bh - 2 || xx === bw - 2) c = mix(c, dark, 0.7);
        p.set(x, y, c);
      }
    }
    return p;
  }

  function genBricks(r, o) {
    var w = o.w, h = o.h, base = o.color ? PK.rgb(o.color) : r.pick([[170, 80, 60], [150, 90, 70], [120, 110, 120], [190, 150, 100]]);
    var bh = Math.max(3, Math.round(h / 4)), bw = Math.max(4, Math.round(w / 2));
    return [slabs(r, w, h, bw, bh, Math.round(bw / 2), base, PK.darker(mix(base, [110, 100, 100], 0.6), 1), 0.35)];
  }

  function genStone(r, o) {
    var w = o.w, h = o.h, base = o.color ? PK.rgb(o.color) : r.pick([[140, 140, 150], [150, 140, 130], [120, 130, 150]]);
    var bs = Math.max(4, Math.round(w / 2));
    var p = slabs(r, w, h, bs, bs, 0, base, PK.darker(base, 2), 0.3);
    if (r.chance(0.7)) { var cx = r.int(1, w - 3), cy = r.int(1, h - 3); line(p, cx, cy, cx + 2, cy + 1, PK.darker(base, 2)); p.set(cx + 3, cy + 2, PK.darker(base, 2)); }
    return [p];
  }

  function genPlanks(r, o) {
    var w = o.w, h = o.h, base = o.color ? PK.rgb(o.color) : r.pick([[170, 120, 76], [150, 100, 64], [190, 150, 100]]);
    var n = fbm(r.int(1, 1e6), w, 2, 2), ph = Math.max(3, Math.round(h / 4)), p = new Pix(w, h), dark = PK.darker(base, 1), gap = PK.darker(base, 3);
    var offs = [];
    for (var j = 0; j < Math.ceil(h / ph); j++) offs.push(r.int(0, w - 1));
    for (var y = 0; y < h; y++) {
      var row = Math.floor(y / ph), yy = y - row * ph;
      for (var x = 0; x < w; x++) {
        if (yy === ph - 1) { p.set(x, y, gap); continue; }
        if ((x + offs[row]) % w === 0) { p.set(x, y, gap); continue; }
        var grain = Math.sin((x / w * 4 + n(x, y * 4) * 2.5) * Math.PI * 2);
        var c = grain > 0.7 ? dark : (yy === 0 ? PK.lighter(base, 1) : base);
        p.set(x, y, c);
      }
    }
    return [p];
  }

  function cells(r, w, h, n) {
    var pts = [];
    for (var i = 0; i < n; i++) pts.push([r.range(0, w), r.range(0, h), r.range(-1, 1)]);
    return function (x, y) {
      var d1 = 1e9, d2 = 1e9, k = 0;
      for (var i2 = 0; i2 < pts.length; i2++) {
        for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
          var dx = x + 0.5 - (pts[i2][0] + ox * w), dy = y + 0.5 - (pts[i2][1] + oy * h), d = dx * dx + dy * dy;
          if (d < d1) { d2 = d1; d1 = d; k = i2; } else if (d < d2) d2 = d;
        }
      }
      return { k: k, edge: Math.sqrt(d2) - Math.sqrt(d1), tint: pts[k][2] };
    };
  }

  function genCobble(r, o) {
    var w = o.w, h = o.h, base = o.color ? PK.rgb(o.color) : r.pick([[150, 146, 150], [140, 130, 120], [120, 124, 140]]);
    var v = cells(r, w, h, Math.max(4, Math.round(w * h / 34))), p = new Pix(w, h);
    var tones = PK.ramp(base, 5, { at: 2, span: 0.45 }), gap = tones[0];
    var gapAt = new Uint8Array(w * h), tint = new Float32Array(w * h);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var c = v(x, y); gapAt[x + y * w] = c.edge < 0.85 ? 1 : 0; tint[x + y * w] = c.tint; }
    function gapped(x, y) { return gapAt[((x + w) % w) + ((y + h) % h) * w]; }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      if (gapped(x, y)) { p.set(x, y, gap); continue; }
      var k = tint[x + y * w] > 0.35 ? 3 : (tint[x + y * w] < -0.35 ? 1 : 2);
      if (gapped(x, y - 1) || gapped(x - 1, y)) k = Math.min(4, k + 1);
      else if (gapped(x, y + 1) || gapped(x + 1, y)) k = Math.max(0, k - 1);
      p.set(x, y, tones[k]);
    }
    return [p];
  }

  function genMetal(r, o) {
    var w = o.w, h = o.h, base = o.color ? PK.rgb(o.color) : r.pick([[150, 156, 170], [120, 130, 150], [170, 150, 110]]);
    var p = slabs(r, w, h, w, Math.max(4, Math.round(h / 2)), 0, base, PK.darker(base, 2), 0.05);
    var rv = PK.lighter(base, 2), rs = PK.darker(base, 2), ph = Math.max(4, Math.round(h / 2));
    for (var j = 0; j < Math.round(h / ph); j++) {
      [2, w - 3].forEach(function (x) { var y = j * ph + 2; p.set(x, y, rv); p.set(x + 1, y + 1, rs); });
    }
    return [p];
  }

  function genWater(r, o) {
    var w = o.w, h = o.h, base = o.color ? PK.rgb(o.color) : [60, 120, 210], cols = PK.ramp(base, 4, { at: 1 });
    var n = tileNoise(r, w, 3), frames = o.anim === "none" ? 1 : 4, out = [];
    for (var f = 0; f < frames; f++) {
      var p = new Pix(w, h), ph = f / frames * Math.PI * 2;
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var wave = Math.sin((y / h) * Math.PI * 2 * 2 + n(x, y) * 6 + ph) + Math.sin((x / w) * Math.PI * 2 + ph) * 0.3;
        p.set(x, y, wave > 1.05 ? cols[3] : (wave > 0.55 ? cols[2] : (wave < -0.9 ? cols[0] : cols[1])));
      }
      out.push(p);
    }
    return out;
  }

  function genLava(r, o) {
    var w = o.w, h = o.h, v = cells(r, w, h, Math.max(4, Math.round(w * h / 48))), frames = o.anim === "none" ? 1 : 4, out = [];
    var crust = [[40, 24, 30], [70, 36, 36], [100, 50, 40]], glow = [[200, 40, 20], [250, 110, 30], [255, 200, 60], [255, 250, 190]];
    var map = [];
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) map.push(v(x, y));
    for (var f = 0; f < frames; f++) {
      var p = new Pix(w, h), pulse = Math.sin(f / frames * Math.PI * 2) * 0.5;
      for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        var c = map[x + y * w], e = c.edge;
        if (e < 1.6 + pulse * 0.6) p.set(x, y, glow[clamp(Math.floor((1.6 + pulse * 0.6 - e) * 2.2), 0, 3)]);
        else p.set(x, y, crust[clamp(Math.floor((c.tint + 1) * 1.5), 0, 2)]);
      }
      out.push(p);
    }
    return out;
  }


  function genShip(r, o) {
    var w = o.w, h = o.h, p = new Pix(w, h), hull = o.color ? PK.rgb(o.color) : r.pick([[200, 206, 220], [190, 60, 60], [70, 110, 200], [230, 180, 60], [90, 170, 110], [160, 90, 200]]);
    var trim = vivid(r, 0.5), dark = PK.darker(hull, 2), glass = [120, 210, 255], cx = w / 2;
    var wing = o.wing || r.pick(["delta", "swept", "forward", "double"]), engines = r.int(1, 3), nose = r.range(0.04, 0.16);
    var fw = w * r.range(0.14, 0.2);
    if (wing === "delta") poly(p, [[cx, h * 0.28], [w * 0.04, h * 0.8], [cx, h * 0.72]], trim);
    else if (wing === "swept") poly(p, [[cx - fw * 0.5, h * 0.4], [w * 0.06, h * 0.78], [w * 0.16, h * 0.84], [cx - fw * 0.5, h * 0.68]], trim);
    else if (wing === "forward") poly(p, [[cx - fw * 0.5, h * 0.62], [w * 0.05, h * 0.34], [w * 0.15, h * 0.3], [cx - fw * 0.5, h * 0.46]], trim);
    else { rect(p, w * 0.1, h * 0.36, cx - w * 0.1, h * 0.1, trim); rect(p, w * 0.06, h * 0.6, cx - w * 0.06, h * 0.12, trim); }
    rect(p, w * 0.06, h * 0.6, Math.max(1, w * 0.06), h * 0.26, dark);
    mirror(p);
    ellipse(p, cx, h * 0.55, fw, h * (0.48 - nose), hull);
    poly(p, [[cx - fw * 0.6, h * 0.3], [cx + fw * 0.6, h * 0.3], [cx, h * nose]], hull);
    var ex = engines === 1 ? [cx] : (engines === 2 ? [cx - fw * 0.55, cx + fw * 0.55] : [cx - fw * 0.8, cx, cx + fw * 0.8]);
    ex.forEach(function (x) { rect(p, x - Math.max(1, w * 0.05), h * 0.84, Math.max(2, w * 0.1), h * 0.1, dark); });
    ellipse(p, cx, h * 0.36, Math.max(1, fw * 0.5), Math.max(1.5, h * 0.1), glass);
    return [finish(p, o, function (q) {
      if (w >= 16) rect(q, cx - Math.max(1, fw * 0.3), h * 0.58, Math.max(1, fw * 0.6), Math.max(1, h * 0.04), trim);
      ex.forEach(function (x) { var xx = Math.round(x - 0.5); q.set(xx, Math.round(h * 0.95), [255, 210, 90]); if (h >= 16) q.set(xx, Math.min(h - 1, Math.round(h * 0.95) + 1), [255, 120, 50]); });
      q.set(Math.round(cx - fw * 0.3), Math.round(h * 0.32), [255, 255, 255]);
    })];
  }

  function genPlanet(r, o) {
    var w = o.w, h = o.h, sea = o.color ? PK.rgb(o.color) : r.pick([[50, 100, 200], [150, 70, 60], [200, 160, 90], [90, 60, 150], [60, 150, 140]]);
    var land = r.pick([[70, 160, 70], [200, 170, 110], [170, 90, 60], [220, 220, 230]]), clouds = r.chance(0.6);
    var n = fbm(r.int(1, 1e6), 64, 4, 3), frames = o.anim === "none" ? 1 : 8, out = [];
    var L = PK.lightVector(o.light === undefined ? 135 : o.light, 0.5), R = Math.min(w, h) * 0.44;
    var ringed = o.rings || r.chance(0.3);
    for (var f = 0; f < frames; f++) {
      var p = new Pix(w, h), rot = f / frames * 64;
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var dx = (x + 0.5 - w / 2) / R, dy = (y + 0.5 - h / 2) / R, d2 = dx * dx + dy * dy;
        if (d2 > 1) continue;
        var dz = Math.sqrt(1 - d2), lon = Math.atan2(dx, dz) / Math.PI * 32 + rot, lat = Math.asin(clamp(dy, -1, 1)) / Math.PI * 32;
        var v = n(((lon % 64) + 64) % 64, lat + 32);
        var c = v > 0.55 ? land : sea;
        if (clouds && n(((lon * 1.3 + 17) % 64 + 64) % 64, lat * 1.3 + 40) > 0.66) c = [245, 245, 250];
        var lit = dx * L[0] + dy * L[1] + dz * L[2];
        var step = lit > 0.75 ? 1 : (lit > 0.3 ? 0 : (lit > 0 ? -1 : -2));
        if (o.dither && lit > 0.25 && lit < 0.35 && PK.bayer(x, y) < 0.5) step = -1;
        var rr = PK.ramp(c, 5, { at: 2 });
        p.set(x, y, rr[2 + step]);
      }
      if (ringed) {
        var rc = [210, 190, 150];
        for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
          var ex = (x + 0.5 - w / 2) / (R * 1.5), ey = (y + 0.5 - h / 2) / (R * 0.36), e = ex * ex + ey * ey;
          var behind = y < h / 2 && ((x + 0.5 - w / 2) * (x + 0.5 - w / 2) + (y + 0.5 - h / 2) * (y + 0.5 - h / 2)) < R * R;
          if (e > 0.72 && e < 1 && !behind) p.set(x, y, e > 0.86 ? PK.darker(rc, 1) : rc);
        }
      }
      if (o.outline && o.outline !== "none") PK.outline(p, { mode: "outer", color: o.outline === "black" ? "black" : "auto" });
      out.push(p);
    }
    return out;
  }

  function genAsteroid(r, o) {
    var w = o.w, h = o.h, col = o.color ? PK.rgb(o.color) : r.pick([[130, 120, 116], [110, 100, 96], [150, 130, 110]]);
    var shapes = [{ type: "sphere", op: "add", x: 1, y: 1, w: w - 2, h: h - 2, color: col }];
    for (var i = 0; i < r.int(2, 4); i++) {
      var s = Math.round(w * r.range(0.16, 0.3));
      shapes.push({ type: "sphere", op: i === 0 ? "cut" : "carve", x: Math.round(r.range(0, w - s)), y: Math.round(r.range(0, h - s)), w: s, h: s });
    }
    shapes[1].x = r.pick([-Math.round(w * 0.1), w - Math.round(w * 0.14)]);
    var p = PK.renderBlockout(shapes, w, h, { tones: Math.max(2, o.tones || 2), dither: o.dither, light: o.light, outline: o.outline || "auto" });
    return [p];
  }


  var FIRE = [[255, 255, 230], [255, 230, 110], [255, 160, 50], [230, 80, 40], [150, 40, 50], [70, 56, 70]];

  function genExplosion(r, o) {
    var w = o.w, h = o.h, n = fbm(r.int(1, 1e6), 64, 4, 2), frames = o.anim === "none" ? 1 : 7, out = [];
    for (var f = 0; f < frames; f++) {
      var t = frames === 1 ? 0.45 : f / (frames - 1), p = new Pix(w, h), R = Math.min(w, h) * (0.14 + t * 0.4);
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var dx = x + 0.5 - w / 2, dy = y + 0.5 - h / 2, d = Math.sqrt(dx * dx + dy * dy);
        var edge = R * (0.78 + n(x * 0.9 + f * 3, y * 0.9) * 0.44);
        if (d > edge) continue;
        var heat = (1 - d / edge) * (1.1 - t) + (t > 0.7 ? -0.2 : 0);
        var k = clamp(Math.floor((1 - heat) * 4 + t * 2.4), 0, 5);
        if (t > 0.8 && PK.bayer(x, y) < (t - 0.8) * 4) continue;
        p.set(x, y, FIRE[k]);
      }
      out.push(p);
    }
    return out;
  }

  function genSparkle(r, o) {
    var w = o.w, h = o.h, col = o.color ? PK.rgb(o.color) : r.pick([[255, 240, 140], [180, 230, 255], [255, 180, 240]]);
    var sizes = o.anim === "none" ? [1] : [0.3, 0.7, 1, 0.6];
    return sizes.map(function (k) {
      var p = new Pix(w, h), cx = w / 2, cy = h / 2, L = Math.min(w, h) * 0.46 * k, t = Math.max(0.6, w * 0.07 * k);
      poly(p, [[cx, cy - L], [cx + t, cy - t], [cx + L, cy], [cx + t, cy + t], [cx, cy + L], [cx - t, cy + t], [cx - L, cy], [cx - t, cy - t]], col);
      if (k > 0.6) { var d = L * 0.45, t2 = Math.max(0.5, t * 0.6); poly(p, [[cx + d, cy - d], [cx + t2, cy], [cx + d, cy + d], [cx, cy + t2], [cx - d, cy + d], [cx - t2, cy], [cx - d, cy - d], [cx, cy - t2]], PK.darker(col, 1)); }
      circle(p, cx, cy, Math.max(0.7, t), [255, 255, 255]);
      return p;
    });
  }

  function genFireball(r, o) {
    var w = o.w, h = o.h, n = fbm(r.int(1, 1e6), 64, 4, 2), frames = o.anim === "none" ? 1 : 4, out = [];
    var hot = o.color ? PK.ramp(PK.rgb(o.color), 5, { at: 2 }).reverse() : FIRE.slice(0, 5);
    for (var f = 0; f < frames; f++) {
      var p = new Pix(w, h), cx = w * 0.64, cy = h / 2, R = Math.min(w, h) * 0.3;
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var dx = (x + 0.5 - cx), dy = (y + 0.5 - cy);
        var back = dx < 0 ? -dx / (w * 0.6) : 0;
        var rr = R * (1 - back * 0.9) * (0.8 + n(x * 0.8 + f * 5, y * 0.8 + f * 2) * 0.45);
        var d = Math.sqrt((dx > 0 ? dx : dx * 0.35) * (dx > 0 ? dx : dx * 0.35) + dy * dy);
        if (d > rr || back > 1) continue;
        var k = clamp(Math.floor(d / rr * 3.2 + back * 2), 0, 4);
        p.set(x, y, hot[k]);
      }
      out.push(p);
    }
    return out;
  }

  function genSmoke(r, o) {
    var w = o.w, h = o.h, col = o.color ? PK.rgb(o.color) : [200, 200, 210], frames = o.anim === "none" ? 1 : 6, out = [];
    var puffs = [];
    for (var i = 0; i < 5; i++) puffs.push([r.range(-0.2, 0.2), r.range(-0.15, 0.15), r.range(0.16, 0.26)]);
    for (var f = 0; f < frames; f++) {
      var t = frames === 1 ? 0.4 : f / (frames - 1), p = new Pix(w, h);
      puffs.forEach(function (q) { circle(p, w * (0.5 + q[0] * (0.6 + t)), h * (0.55 + q[1] - t * 0.25), w * q[2] * (0.6 + t * 0.8), col); });
      PK.autoShade(p, { tones: 1, light: o.light, regions: "shape" });
      if (t > 0.4) erase(p, function (x, y) { return PK.bayer(x, y) < (t - 0.4) * 1.6; });
      out.push(p);
    }
    return out;
  }


  var ANIM = { label: "animation", values: ["none", "walk", "idle"] };
  var ANIM2 = { label: "animation", values: ["on", "none"] };
  var GENERATORS = {
    hero: { label: "Hero", group: "Characters", size: 16, sizes: [16, 24, 32], make: genHero, options: { cls: { label: "class", values: ["any"].concat(CLASSES) }, anim: ANIM }, fps: 6 },
    monster: { label: "Monster", group: "Characters", size: 16, sizes: [12, 16, 24, 32], make: genMonster, options: { body: { label: "body", values: ["any", "blob", "beast", "bug"] }, anim: ANIM2 }, fps: 3 },
    slime: { label: "Slime", group: "Characters", size: 16, sizes: [12, 16, 24, 32], make: genSlime, options: { anim: ANIM2 }, fps: 6 },
    bat: { label: "Bat", group: "Characters", size: 16, sizes: [12, 16, 24, 32], make: genBat, options: { anim: ANIM2 }, fps: 10 },
    ghost: { label: "Ghost", group: "Characters", size: 16, sizes: [12, 16, 24, 32], make: genGhost, options: { anim: ANIM2 }, fps: 6 },
    sword: { label: "Sword", group: "Items", size: 16, sizes: [12, 16, 24, 32], make: genSword, options: { kind: { label: "kind", values: ["any", "sword", "dagger", "great"] }, metal: { label: "metal", values: ["any", "steel", "gold", "bronze", "crystal", "dark"] } } },
    axe: { label: "Axe", group: "Items", size: 16, sizes: [12, 16, 24, 32], make: genAxe, options: { metal: { label: "metal", values: ["any", "steel", "gold", "bronze", "crystal", "dark"] } } },
    staff: { label: "Staff", group: "Items", size: 16, sizes: [16, 24, 32], make: genStaff },
    potion: { label: "Potion", group: "Items", size: 16, sizes: [12, 16, 24, 32], make: genPotion, options: { shape: { label: "bottle", values: ["any", "round", "tall", "flask"] } } },
    gem: { label: "Gem", group: "Items", size: 16, sizes: [8, 12, 16, 24, 32], make: genGem, options: { cut: { label: "cut", values: ["any", "diamond", "round", "emerald", "heart"] } } },
    coin: { label: "Coin", group: "Items", size: 12, sizes: [8, 12, 16, 24], make: genCoin, options: { anim: ANIM2 }, fps: 10 },
    key: { label: "Key", group: "Items", size: 16, sizes: [12, 16, 24, 32], make: genKey, options: { metal: { label: "metal", values: ["any", "steel", "gold", "bronze", "crystal", "dark"] } } },
    heart: { label: "Heart", group: "Items", size: 12, sizes: [8, 12, 16, 24], make: genHeart, options: { anim: ANIM2 }, fps: 6 },
    shield: { label: "Shield", group: "Items", size: 16, sizes: [12, 16, 24, 32], make: genShield },
    chest: { label: "Chest", group: "Items", size: 16, sizes: [16, 24, 32], make: genChest },
    bomb: { label: "Bomb", group: "Items", size: 16, sizes: [12, 16, 24, 32], make: genBomb, options: { anim: ANIM2 }, fps: 10 },
    book: { label: "Book", group: "Items", size: 16, sizes: [12, 16, 24, 32], make: genBook },
    mushroom: { label: "Mushroom", group: "Items", size: 16, sizes: [12, 16, 24, 32], make: genMushroom },
    apple: { label: "Fruit", group: "Items", size: 12, sizes: [8, 12, 16, 24], make: genApple },
    tree: { label: "Tree", group: "Nature", size: 32, sizes: [16, 24, 32, 48], make: genTree },
    pine: { label: "Pine", group: "Nature", size: 24, sizes: [16, 24, 32, 48], make: genPine },
    bush: { label: "Bush", group: "Nature", size: 16, sizes: [16, 24, 32], make: genBush },
    rock: { label: "Rock", group: "Nature", size: 16, sizes: [12, 16, 24, 32], make: genRock },
    flower: { label: "Flower", group: "Nature", size: 16, sizes: [12, 16, 24], make: genFlower },
    cactus: { label: "Cactus", group: "Nature", size: 24, sizes: [16, 24, 32], make: genCactus },
    crystals: { label: "Crystals", group: "Nature", size: 24, sizes: [16, 24, 32], make: genCrystals },
    grass: { label: "Grass", group: "Tiles", size: 16, sizes: [16, 32], make: genGrass, tile: true },
    dirt: { label: "Dirt", group: "Tiles", size: 16, sizes: [16, 32], make: genDirt, tile: true },
    stone: { label: "Stone floor", group: "Tiles", size: 16, sizes: [16, 32], make: genStone, tile: true },
    bricks: { label: "Bricks", group: "Tiles", size: 16, sizes: [16, 32], make: genBricks, tile: true },
    cobble: { label: "Cobblestone", group: "Tiles", size: 16, sizes: [16, 32], make: genCobble, tile: true },
    planks: { label: "Planks", group: "Tiles", size: 16, sizes: [16, 32], make: genPlanks, tile: true },
    sand: { label: "Sand", group: "Tiles", size: 16, sizes: [16, 32], make: genSand, tile: true },
    snow: { label: "Snow", group: "Tiles", size: 16, sizes: [16, 32], make: genSnow, tile: true },
    metal: { label: "Metal", group: "Tiles", size: 16, sizes: [16, 32], make: genMetal, tile: true },
    water: { label: "Water", group: "Tiles", size: 16, sizes: [16, 32], make: genWater, tile: true, options: { anim: ANIM2 }, fps: 5 },
    lava: { label: "Lava", group: "Tiles", size: 16, sizes: [16, 32], make: genLava, tile: true, options: { anim: ANIM2 }, fps: 4 },
    ship: { label: "Spaceship", group: "Space", size: 16, sizes: [12, 16, 24, 32], make: genShip },
    planet: { label: "Planet", group: "Space", size: 32, sizes: [16, 24, 32, 48, 64], make: genPlanet, options: { anim: ANIM2 }, fps: 8, noShade: true },
    asteroid: { label: "Asteroid", group: "Space", size: 16, sizes: [12, 16, 24, 32], make: genAsteroid, noShade: true },
    explosion: { label: "Explosion", group: "Effects", size: 32, sizes: [16, 24, 32, 48], make: genExplosion, options: { anim: ANIM2 }, fps: 14, noShade: true },
    sparkle: { label: "Sparkle", group: "Effects", size: 16, sizes: [8, 12, 16, 24], make: genSparkle, options: { anim: ANIM2 }, fps: 10, noShade: true },
    fireball: { label: "Fireball", group: "Effects", size: 16, sizes: [12, 16, 24, 32], make: genFireball, options: { anim: ANIM2 }, fps: 10, noShade: true },
    smoke: { label: "Smoke", group: "Effects", size: 16, sizes: [12, 16, 24, 32], make: genSmoke, options: { anim: ANIM2 }, fps: 10, noShade: true }
  };
  var GROUPS = ["Characters", "Items", "Nature", "Tiles", "Space", "Effects"];

  function generate(id, opts) {
    var g = GENERATORS[id];
    if (!g) throw new Error("no generator called " + id);
    opts = opts || {};
    var o = {};
    for (var k in opts) o[k] = opts[k];
    o.w = Math.max(4, Math.min(256, o.w || g.size));
    o.h = Math.max(4, Math.min(256, o.h || o.w || g.size));
    o.tones = o.tones === undefined ? 2 : o.tones;
    o.outline = o.outline === undefined ? (g.tile ? "none" : "auto") : o.outline;
    if (g.tile) o.outline = "none";
    for (var key in (g.options || {})) if (o[key] === "any") delete o[key];
    if (o.anim === "on") o.anim = undefined;
    if (o.anim === undefined && g.options && g.options.anim === ANIM) o.anim = "none";
    var r = rng(o.seed === undefined ? 1 : o.seed);
    var frames = g.make(r, o);
    if (!Array.isArray(frames)) frames = [frames];
    var pal = typeof o.palette === "string" ? (PK.PALETTES[o.palette] && PK.PALETTES[o.palette].colors) : o.palette;
    if (pal && pal.length) frames.forEach(function (f) { PK.quantize(f, pal, { dither: o.paletteDither ? "bayer" : "none" }); });
    return { frames: frames, fps: g.fps || 5, tile: !!g.tile };
  }

  var SpriteGen = {
    GENERATORS: GENERATORS,
    GROUPS: GROUPS,
    CLASSES: CLASSES,
    generate: generate,
    rng: rng,
    noise2: noise2,
    fbm: fbm,
    draw: { rect: rect, ellipse: ellipse, circle: circle, line: line, thick: thick, poly: poly, mirror: mirror }
  };
  root.SpriteGen = SpriteGen;
  if (typeof module === "object" && module.exports) module.exports = SpriteGen;
})(typeof window !== "undefined" ? window : globalThis);

