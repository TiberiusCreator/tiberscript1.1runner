(function () {
  var UA = typeof navigator !== "undefined" && navigator.userAgent ? navigator.userAgent : "";
  var AXES_BY_USAGE = /Chrome|Chromium|Edg\//.test(UA) && !/Firefox/.test(UA);

  var RAW_PRO = { buttons: { south: 0, east: 1, west: 2, north: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, start: 9, ls: 10, rs: 11, home: 12, extra: 13 } };
  var RAW_JCL = { upright: { dpadLeft: 0, dpadDown: 1, dpadUp: 2, dpadRight: 3, select: 8, ls: 10, extra: 13, lb: 14, lt: 15 }, sideways: { south: 0, east: 1, west: 2, north: 3, lb: 4, rb: 5, start: 8, ls: 10, home: 13, lt: 14, rt: 15 }, turn: 1 };
  var RAW_JCR = { upright: { east: 0, north: 1, south: 2, west: 3, start: 9, rs: 11, home: 12, rb: 14, rt: 15 }, sideways: { south: 0, east: 1, west: 2, north: 3, lb: 4, rb: 5, start: 9, ls: 11, home: 12, lt: 14, rt: 15 }, turn: -1 };
  var RAW_DS4 = { n: 14, b: { west: 0, south: 1, east: 2, north: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, start: 9, ls: 10, rs: 11, home: 12, extra: 13 }, axes: [0, 1, 2, 3, 4, 5], lx: 0, ly: 1, rx: 2, ry: 5, lt: 3, rt: 4 };
  var RAW_DS3 = { n: 17, b: { select: 0, ls: 1, rs: 2, start: 3, dpadUp: 4, dpadRight: 5, dpadDown: 6, dpadLeft: 7, lt: 8, rt: 9, lb: 10, rb: 11, north: 12, east: 13, south: 14, west: 15, home: 16 }, axes: [0, 1, 2, 5], lx: 0, ly: 1, rx: 2, ry: 5, ownDpad: true };
  var RAW_ANDROID = { n: 15, b: { east: 0, south: 1, north: 3, west: 4, lb: 6, rb: 7, lt: 8, rt: 9, select: 10, start: 11, home: 12, ls: 13, rs: 14 }, axes: [0, 1, 2, 5], lx: 0, ly: 1, rx: 2, ry: 5 };
  var RAW_LOGI = { n: 12, b: { west: 0, south: 1, east: 2, north: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, start: 9, ls: 10, rs: 11 }, axes: [0, 1, 2, 5], lx: 0, ly: 1, rx: 2, ry: 5 };
  var RAW_SWITCHPAD = { n: 14, b: { west: 0, south: 1, east: 2, north: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, start: 9, ls: 10, rs: 11, home: 12, extra: 13 }, axes: [0, 1, 2, 5], lx: 0, ly: 1, rx: 2, ry: 5 };
  var RAW_PLAIN = { n: 14, b: { south: 0, east: 1, west: 2, north: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, start: 9, ls: 10, rs: 11, home: 12, extra: 13 }, axes: [0, 1, 2, 5], lx: 0, ly: 1, rx: 2, ry: 5 };
  var RAW_BY_ID = {
    "054c:05c4": RAW_DS4, "054c:09cc": RAW_DS4, "054c:0ba0": RAW_DS4, "054c:0ce6": RAW_DS4, "054c:0df2": RAW_DS4, "054c:0268": RAW_DS3,
    "046d:c216": RAW_LOGI, "046d:c218": RAW_LOGI, "046d:c219": RAW_LOGI,
    "0f0d:00c1": RAW_SWITCHPAD, "0f0d:0092": RAW_SWITCHPAD, "0f0d:00aa": RAW_SWITCHPAD, "0f0d:00dc": RAW_SWITCHPAD,
    "20d6:a711": RAW_SWITCHPAD, "20d6:a712": RAW_SWITCHPAD, "20d6:a713": RAW_SWITCHPAD, "20d6:a714": RAW_SWITCHPAD, "20d6:a715": RAW_SWITCHPAD, "20d6:a716": RAW_SWITCHPAD,
    "0e6f:0180": RAW_SWITCHPAD, "0e6f:0181": RAW_SWITCHPAD, "0e6f:0184": RAW_SWITCHPAD, "0e6f:0185": RAW_SWITCHPAD, "0e6f:0186": RAW_SWITCHPAD, "0e6f:0187": RAW_SWITCHPAD
  };
  var RAW_BY_VENDOR = { "2dc8": RAW_ANDROID };
  var HAT = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]];
  var ORDER = ["south", "east", "west", "north", "lb", "rb", "lt", "rt", "select", "start", "ls", "rs", "dpadUp", "dpadDown", "dpadLeft", "dpadRight", "home"];
  var states = {};

  function num(v) { v = +v; return v === v ? v : 0; }
  function pad4(h) { h = String(h).toLowerCase(); while (h.length < 4) h = "0" + h; return h; }

  function identify(id) {
    id = String(id || "");
    var m = /Vendor:\s*([0-9a-f]{1,4})\s+Product:\s*([0-9a-f]{1,4})/i.exec(id) || /^\s*([0-9a-f]{1,4})-([0-9a-f]{1,4})-/i.exec(id);
    var name = id.replace(/\s*\([^()]*(STANDARD GAMEPAD|Vendor:)[^()]*\)\s*$/i, "").replace(/^\s*[0-9a-f]{1,4}-[0-9a-f]{1,4}-/i, "").trim();
    var vendor = m ? pad4(m[1]) : "", product = m ? pad4(m[2]) : "";
    var key = vendor + ":" + product;
    var nintendo = vendor === "057e" || /joy-?con|nintendo|pro controller/i.test(name);
    var joycon = /joy-?con( 2)?\s*\(?l\)?$/i.test(name) || key === "057e:2006" || key === "057e:2067" ? "L" : /joy-?con( 2)?\s*\(?r\)?$/i.test(name) || key === "057e:2007" || key === "057e:2066" ? "R" : null;
    return { vendor: vendor, product: product, name: name, key: key, nintendo: nintendo, joycon: joycon };
  }

  function rawButton(p, i) {
    var b = p && p.buttons && p.buttons[i];
    if (!b) return 0;
    if (typeof b !== "object") return num(b);
    var v = num(b.value);
    return b.pressed ? Math.max(v, 0.5) : v;
  }

  function hatOf(v) {
    if (!(v >= -1.01 && v <= 1.01)) return null;
    if (v > -0.07 && v < 0.07) return null;
    var i = Math.round((v + 1) * 3.5);
    return i >= 0 && i <= 7 ? HAT[i] : null;
  }

  function hatAxisOf(s, p) {
    var ax = p.axes || [], i;
    if (s.hatAxis >= 0 && s.hatAxis < ax.length) return s.hatAxis;
    for (i = 0; i < ax.length; i++) if (Math.abs(num(ax[i])) > 1.05) { s.hatAxis = i; return i; }
    if (ax.length > 9) return 9;
    return ax.length > 4 ? ax.length - 1 : -1;
  }

  function hatFrom(s, p) {
    var i = hatAxisOf(s, p);
    return i < 0 ? null : hatOf(num(p.axes[i]));
  }

  function setHat(cur, h) {
    if (!h) return;
    cur.dpadUp = h[1] > 0 ? 1 : 0;
    cur.dpadDown = h[1] < 0 ? 1 : 0;
    cur.dpadLeft = h[0] < 0 ? 1 : 0;
    cur.dpadRight = h[0] > 0 ? 1 : 0;
  }

  function buttonsFrom(cur, p, map) { for (var k in map) cur[k] = Math.max(num(cur[k]), rawButton(p, map[k])); }

  function dpadButtons(cur, p, at) {
    cur.dpadUp = Math.max(num(cur.dpadUp), rawButton(p, at));
    cur.dpadDown = Math.max(num(cur.dpadDown), rawButton(p, at + 1));
    cur.dpadLeft = Math.max(num(cur.dpadLeft), rawButton(p, at + 2));
    cur.dpadRight = Math.max(num(cur.dpadRight), rawButton(p, at + 3));
  }

  function anyInput(p) {
    var parts = p.L ? [p.L, p.R] : [p];
    for (var q = 0; q < parts.length; q++) {
      var b = parts[q].buttons || [], a = parts[q].axes || [];
      for (var i = 0; i < b.length; i++) if (rawButton(parts[q], i) > 0.5) return true;
      for (var j = 0; j < a.length; j++) { var v = Math.abs(num(a[j])); if (v > 0.5 && v < 1.05) return true; }
    }
    return false;
  }

  function nintendoLayout(p, info) {
    if (p.mapping === "joycon-pair") return "pair";
    if (!info.nintendo) return null;
    if (info.joycon === "L") return RAW_JCL;
    if (info.joycon === "R") return RAW_JCR;
    if (/pro controller/i.test(info.name) || info.key === "057e:2009" || info.key === "057e:2069") return RAW_PRO;
    return null;
  }

  function knownLayout(info) {
    var R = RAW_BY_ID[info.key] || RAW_BY_VENDOR[info.vendor];
    if (R) return R;
    if (info.vendor !== "057e" && /\bnsw\b|switch|pokken|horipad/i.test(info.name)) return RAW_SWITCHPAD;
    return RAW_PLAIN;
  }

  function readNintendo(s, p, R, cur) {
    if (R === "pair") {
      buttonsFrom(cur, p.L, RAW_JCL.upright);
      buttonsFrom(cur, p.R, RAW_JCR.upright);
      var hl = hatFrom(s.pairL || (s.pairL = { hatAxis: -1 }), p.L), hr = hatFrom(s.pairR || (s.pairR = { hatAxis: -1 }), p.R);
      return [hl ? hl[0] : 0, hl ? -hl[1] : 0, hr ? hr[0] : 0, hr ? -hr[1] : 0];
    }
    if (R === RAW_PRO) {
      buttonsFrom(cur, p, R.buttons);
      var h = hatFrom(s, p), ax = p.axes || [];
      if (h) setHat(cur, h);
      else if (s.hatAxis < 0 && ax.length <= 4 && p.buttons && p.buttons.length >= 20) dpadButtons(cur, p, 16);
      var hi = s.hatAxis;
      var pick = function (i) { return i === hi ? 0 : num(ax[i]); };
      return [pick(0), pick(1), pick(2), pick(3)];
    }
    buttonsFrom(cur, p, R.sideways);
    var hs = hatFrom(s, p);
    if (!hs) return [0, 0, 0, 0];
    return R.turn > 0 ? [-hs[1], -hs[0], 0, 0] : [hs[1], hs[0], 0, 0];
  }

  function axisAt(R, usage) { return usage === undefined ? -1 : AXES_BY_USAGE ? usage : R.axes.indexOf(usage); }

  function readKnown(s, p, R, cur) {
    buttonsFrom(cur, p, R.b);
    var ax = p.axes || [], i;
    if (s.hatAxis < 0 && !R.ownDpad) { for (i = 0; i < ax.length; i++) if (Math.abs(num(ax[i])) > 1.05) { s.hatAxis = i; break; } }
    var skip = !AXES_BY_USAGE && !R.ownDpad ? s.hatAxis : -1;
    var at = function (u) { var k = axisAt(R, u); if (k >= 0 && skip >= 0 && k >= skip) k++; return k < 0 ? 0 : num(ax[k]); };
    if (R.lt !== undefined && axisAt(R, R.lt) < ax.length) cur.lt = Math.max(num(cur.lt), s.moved ? (at(R.lt) + 1) / 2 : 0);
    if (R.rt !== undefined && axisAt(R, R.rt) < ax.length) cur.rt = Math.max(num(cur.rt), s.moved ? (at(R.rt) + 1) / 2 : 0);
    if (!R.ownDpad) {
      var hat = s.hatAxis;
      if (hat < 0 && AXES_BY_USAGE && ax.length > 9) hat = 9;
      if (hat >= 0) setHat(cur, hatOf(num(ax[hat])));
      else if (p.buttons && p.buttons.length >= R.n + 4) dpadButtons(cur, p, R.n);
      else if (!AXES_BY_USAGE && ax.length >= R.axes.length + 2) {
        var hx = num(ax[ax.length - 2]), hy = num(ax[ax.length - 1]);
        cur.dpadLeft = hx < -0.5 ? 1 : 0; cur.dpadRight = hx > 0.5 ? 1 : 0; cur.dpadUp = hy < -0.5 ? 1 : 0; cur.dpadDown = hy > 0.5 ? 1 : 0;
      }
    }
    return [at(R.lx), at(R.ly), at(R.rx), at(R.ry)];
  }

  function pairUp(raw) {
    var L = null, R = null;
    for (var i = 0; i < raw.length; i++) {
      var p = raw[i];
      if (!p || p.connected === false || p.mapping === "standard") continue;
      var info = identify(p.id);
      if (info.joycon === "L" && !L) L = p;
      else if (info.joycon === "R" && !R) R = p;
    }
    if (!L || !R) return raw;
    var both = { id: "Joy-Con pair (" + L.id + " + " + R.id + ")", index: L.index, mapping: "joycon-pair", connected: true, timestamp: Math.max(num(L.timestamp), num(R.timestamp)), L: L, R: R, buttons: [], axes: [], vibrationActuator: L.vibrationActuator || R.vibrationActuator };
    var out = [];
    for (var j = 0; j < raw.length; j++) {
      if (raw[j] === L) out.push(both);
      else if (raw[j] !== R) out.push(raw[j]);
    }
    return out;
  }

  var DEAD = 0.12;
  function deadzone(ax) {
    var out = [];
    for (var i = 0; i < ax.length; i++) out.push(num(ax[i]));
    for (var k = 0; k + 1 < out.length && k < 4; k += 2) {
      var x = out[k], y = out[k + 1], r = Math.sqrt(x * x + y * y);
      if (r < DEAD) { out[k] = 0; out[k + 1] = 0; }
      else { var f = Math.min(1, (r - DEAD) / (1 - DEAD)) / r; out[k] = x * f; out[k + 1] = y * f; }
    }
    return out;
  }

  function steady(p) {
    return { id: p.id, index: p.index, connected: true, mapping: "standard", timestamp: num(p.timestamp), buttons: p.buttons, axes: deadzone(p.axes || []), vibrationActuator: p.vibrationActuator || null, original: p };
  }

  function standard(p) {
    if (!p || p.connected === false) return p;
    if (p.mapping === "standard") return steady(p);
    var info = identify(p.id);
    var s = states[p.id] || (states[p.id] = { hatAxis: -1, moved: false });
    if (!s.moved && anyInput(p)) s.moved = true;
    var cur = {};
    var N = nintendoLayout(p, info);
    var sticks = N ? readNintendo(s, p, N, cur) : readKnown(s, p, knownLayout(info), cur);
    var buttons = [];
    for (var i = 0; i < ORDER.length; i++) {
      var v = Math.max(0, Math.min(1, num(cur[ORDER[i]])));
      buttons.push({ pressed: i === 6 || i === 7 ? v > 0.12 : v > 0.5, touched: v > 0, value: v });
    }
    return { id: p.id, index: p.index, connected: true, mapping: "standard", timestamp: num(p.timestamp), buttons: buttons, axes: deadzone(sticks), vibrationActuator: p.vibrationActuator || null, original: p };
  }

  function standardize(list) {
    if (!list) return list;
    var raw = [];
    for (var i = 0; i < list.length; i++) raw.push(list[i] || null);
    var paired = pairUp(raw);
    var out = [];
    for (var j = 0; j < paired.length; j++) out.push(standard(paired[j]));
    return out;
  }

  var api = { standardize: standardize, identify: identify };
  if (typeof window !== "undefined") window.PadLayouts = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();

