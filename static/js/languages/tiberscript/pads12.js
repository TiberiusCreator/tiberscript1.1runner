var TiberPads = (function () {
  "use strict";

  function num(v, d) { var n = Number(v); return v === null || v === undefined || n !== n ? (d === undefined ? 0 : d) : n; }
  function hidden(obj, name, value) { Object.defineProperty(obj, name, { value: value, enumerable: false, writable: true, configurable: true }); return obj; }
  function isNamed(v) { return v !== null && typeof v === "object" && v.__named === true; }
  function takeNamed(args) { return args.length && isNamed(args[args.length - 1]) ? args.pop() : null; }

  var STD = ["south", "east", "west", "north", "lb", "rb", "lt", "rt", "select", "start", "ls", "rs", "dpadUp", "dpadDown", "dpadLeft", "dpadRight", "home", "extra"];
  var BUTTONS = STD.concat(["sl", "sr", "mute", "paddle1", "paddle2", "paddle3", "paddle4", "chat", "touch"]);
  var AXES = ["leftX", "leftY", "rightX", "rightY"];
  var STICK_DIRS = ["lsUp", "lsDown", "lsLeft", "lsRight", "rsUp", "rsDown", "rsLeft", "rsRight"];
  var TIMED = BUTTONS.concat(["up", "down", "left", "right"], STICK_DIRS);

  var ALIAS = {
    south: "south", a: "south", cross: "south",
    east: "east", b: "east", circle: "east",
    west: "west", x: "west", square: "west",
    north: "north", y: "north", triangle: "north",
    lb: "lb", l1: "lb", l: "lb", leftbumper: "lb", leftshoulder: "lb",
    rb: "rb", r1: "rb", r: "rb", rightbumper: "rb", rightshoulder: "rb",
    lt: "lt", l2: "lt", zl: "lt", lefttrigger: "lt",
    rt: "rt", r2: "rt", zr: "rt", righttrigger: "rt",
    select: "select", view: "select", back: "select", share: "select", create: "select", minus: "select",
    start: "start", menu: "start", options: "start", plus: "start",
    ls: "ls", l3: "ls", leftstick: "ls", rs: "rs", r3: "rs", rightstick: "rs",
    dpadup: "dpadUp", dpaddown: "dpadDown", dpadleft: "dpadLeft", dpadright: "dpadRight",
    home: "home", guide: "home", ps: "home", xbox: "home", steam: "home",
    extra: "extra", touchpad: "extra", capture: "extra",
    sl: "sl", sr: "sr",
    mute: "mute", mic: "mute", microphone: "mute",
    paddle1: "paddle1", p1: "paddle1", l4: "paddle1", gl: "paddle1", backleft: "paddle1", leftpaddle: "paddle1",
    paddle2: "paddle2", p2: "paddle2", r4: "paddle2", gr: "paddle2", backright: "paddle2", rightpaddle: "paddle2",
    paddle3: "paddle3", p3: "paddle3", l5: "paddle3", fnleft: "paddle3", leftfn: "paddle3",
    paddle4: "paddle4", p4: "paddle4", r5: "paddle4", fnright: "paddle4", rightfn: "paddle4",
    chat: "chat", c: "chat", gamechat: "chat",
    touch: "touch", touching: "touch", qam: "extra", quickaccess: "extra", star: "extra", screenshot: "extra",
    cup: "rsUp", cdown: "rsDown", cleft: "rsLeft", cright: "rsRight",
    lsup: "lsUp", lsdown: "lsDown", lsleft: "lsLeft", lsright: "lsRight", leftstickup: "lsUp", leftstickdown: "lsDown", leftstickleft: "lsLeft", leftstickright: "lsRight",
    rsup: "rsUp", rsdown: "rsDown", rsleft: "rsLeft", rsright: "rsRight", rightstickup: "rsUp", rightstickdown: "rsDown", rightstickleft: "rsLeft", rightstickright: "rsRight",
    up: "up", down: "down", left: "left", right: "right",
    confirm: "confirm", cancel: "cancel"
  };
  function canon(name) {
    var k = String(name === undefined || name === null ? "" : name).toLowerCase().replace(/[\s_\-]/g, "");
    return ALIAS[k] || null;
  }

  var VENDORS = { "045e": "xbox", "054c": "playstation", "057e": "nintendo", "28de": "steam" };
  var KNOWN = {
    "045e:028e": "Xbox 360 Controller", "045e:028f": "Xbox 360 Controller", "045e:0719": "Xbox 360 Wireless Controller",
    "045e:02d1": "Xbox One Controller", "045e:02dd": "Xbox One Controller", "045e:02e0": "Xbox One S Controller", "045e:02ea": "Xbox One S Controller",
    "045e:02fd": "Xbox One S Controller", "045e:02e3": "Xbox Elite Controller", "045e:0b00": "Xbox Elite Series 2 Controller", "045e:0b05": "Xbox Elite Series 2 Controller",
    "045e:0b0a": "Xbox Adaptive Controller", "045e:0b12": "Xbox Series X|S Controller", "045e:0b13": "Xbox Series X|S Controller", "045e:0b20": "Xbox Series X|S Controller", "045e:0b21": "Xbox Adaptive Controller", "045e:0b22": "Xbox Elite Series 2 Controller",
    "054c:0268": "DualShock 3", "054c:05c4": "DualShock 4", "054c:09cc": "DualShock 4", "054c:0ba0": "DualShock 4", "054c:0ce6": "DualSense", "054c:0df2": "DualSense Edge",
    "057e:2006": "Joy-Con (L)", "057e:2007": "Joy-Con (R)", "057e:2008": "Joy-Con pair", "057e:200e": "Joy-Con pair", "057e:2009": "Switch Pro Controller",
    "057e:2017": "SNES Controller", "057e:2019": "N64 Controller", "057e:201e": "Genesis Controller", "057e:2069": "Switch 2 Pro Controller",
    "057e:2066": "Joy-Con 2 (R)", "057e:2067": "Joy-Con 2 (L)", "057e:2073": "GameCube Controller (Switch 2)", "057e:0337": "GameCube Adapter",
    "28de:1102": "Steam Controller", "28de:1142": "Steam Controller", "28de:1205": "Steam Deck", "28de:11ff": "Steam Virtual Gamepad",
    "18d1:9400": "Stadia Controller", "1949:0419": "Amazon Luna Controller", "0955:7214": "NVIDIA Shield Controller", "0955:7210": "NVIDIA Shield Controller",
    "046d:c21d": "Logitech F310", "046d:c216": "Logitech F310", "046d:c21f": "Logitech F710", "046d:c219": "Logitech F710", "046d:c21e": "Logitech F510",
    "2dc8:6006": "8BitDo Pro 2", "2dc8:6003": "8BitDo Pro 2", "2dc8:6101": "8BitDo SN30 Pro", "2dc8:3106": "8BitDo Ultimate", "2dc8:3016": "8BitDo Ultimate", "2dc8:301a": "8BitDo Ultimate 2C", "2dc8:3010": "8BitDo Ultimate 2.4G", "2dc8:9015": "8BitDo Lite 2",
    "0f0d:00c1": "HORIPAD for Nintendo Switch", "0f0d:0092": "HORI Pokken Controller", "0f0d:00aa": "HORI Real Arcade Pro", "20d6:a711": "PowerA Switch Controller", "20d6:a713": "PowerA Switch Controller", "0e6f:0185": "PDP Switch Controller", "0e6f:0180": "PDP Switch Controller",
    "1532:0a29": "Razer Wolverine V2", "1532:1000": "Razer Raiju", "1532:0705": "Razer Kishi", "1038:1430": "SteelSeries Stratus Duo", "1038:1431": "SteelSeries Stratus Duo",
    "0738:4716": "Mad Catz Xbox 360 Controller", "24c6:5300": "PowerA Xbox 360 Controller", "24c6:543a": "PowerA Xbox One Controller", "0e6f:02a1": "PDP Xbox Controller",
    "3537:1041": "GameSir Controller", "3537:100b": "GameSir Controller", "146b:0611": "Nacon Controller", "044f:b326": "Thrustmaster Controller", "0079:0011": "USB Gamepad", "0810:0001": "USB Gamepad"
  };
  function pad4(h) { h = String(h).toLowerCase(); while (h.length < 4) h = "0" + h; return h; }
  function parseId(id) {
    id = String(id || "");
    var m = /Vendor:\s*([0-9a-f]{1,4})\s+Product:\s*([0-9a-f]{1,4})/i.exec(id) || /^\s*([0-9a-f]{1,4})-([0-9a-f]{1,4})-/i.exec(id);
    var name = id.replace(/\s*\([^()]*(STANDARD GAMEPAD|Vendor:)[^()]*\)\s*$/i, "").replace(/^\s*[0-9a-f]{1,4}-[0-9a-f]{1,4}-/i, "").replace(/\s+(Extended|Micro) Gamepad\s*$/i, "").trim();
    return { vendor: m ? pad4(m[1]) : "", product: m ? pad4(m[2]) : "", name: name };
  }
  function kindFromName(n) {
    if (/joy-?con|nintendo|switch|\bnsw\b|pro controller|n64|snes|gamecube|horipad|pokken/i.test(n)) return "nintendo";
    if (/xbox|xinput|x-box/i.test(n)) return "xbox";
    if (/dualshock|dualsense|playstation|\bps[345]\b|sony|raiju|wireless controller/i.test(n)) return "playstation";
    if (/steam/i.test(n)) return "steam";
    return "generic";
  }
  function identify(id) {
    var p = parseId(id);
    var twin = !p.vendor && p.name ? TWIN_IDS[p.name.toLowerCase()] : null;
    if (twin) { p.vendor = twin[0]; p.product = twin[1]; }
    var key = p.vendor + ":" + p.product;
    var kind = VENDORS[p.vendor] || kindFromName(p.name);
    if (kind === "generic" || p.vendor === "2dc8" || p.vendor === "0f0d" || p.vendor === "20d6" || p.vendor === "0e6f" || p.vendor === "24c6") {
      var byName = kindFromName(p.name);
      if (byName !== "generic") kind = byName;
    }
    var name = /^8bitdo.*ps4 mode/i.test(p.name) ? p.name : KNOWN[key] || p.name || "Controller";
    if (p.vendor === "054c" && /wireless controller/i.test(name)) name = "DualShock 4";
    if (key === "057e:200e" && /^joy-?con 2\b/i.test(p.name)) name = "Joy-Con 2 pair";
    var joycon = /joy-?con( 2)?\s*\(?l\)?$/i.test(name) || key === "057e:2006" || key === "057e:2067" ? "L" : /joy-?con( 2)?\s*\(?r\)?$/i.test(name) || key === "057e:2007" || key === "057e:2066" ? "R" : null;
    var letters = (kind === "generic" && (LETTERS_8BITDO[key] === 1 || /8bitdo.*(pro 2|pro\+|sn30|sf30|n30|nes30|lite|zero|micro)/i.test(name))) || /8bitdo.*ps4 mode/i.test(name) ? "8bitdo" : kind;
    var confirm = kind === "nintendo" || letters === "8bitdo" ? "east" : "south";
    return { kind: kind, name: name, vendor: p.vendor, product: p.product, joycon: joycon, model: modelOf(name), key: key, letters: letters, confirm: confirm, cancel: confirm === "east" ? "south" : "east" };
  }
  var LETTERS_8BITDO = { "2dc8:6006": 1, "2dc8:6003": 1, "2dc8:6101": 1, "2dc8:9015": 1, "2dc8:3106": 1 };

  var XBOX = { south: "A", east: "B", west: "X", north: "Y", lb: "LB", rb: "RB", lt: "LT", rt: "RT", select: "View", start: "Menu", ls: "LS", rs: "RS", home: "Xbox", extra: "Share", mute: "Mute", paddle1: "P1", paddle2: "P2", paddle3: "P3", paddle4: "P4", chat: "Chat", touch: "Touch" };
  var LABELS = {
    xbox: XBOX,
    playstation: { south: "Cross", east: "Circle", west: "Square", north: "Triangle", lb: "L1", rb: "R1", lt: "L2", rt: "R2", select: "Share", start: "Options", ls: "L3", rs: "R3", home: "PS", extra: "Touchpad", mute: "Mute", paddle1: "Back L", paddle2: "Back R", paddle3: "Fn L", paddle4: "Fn R", chat: "Chat", touch: "Touch" },
    nintendo: { south: "B", east: "A", west: "Y", north: "X", lb: "L", rb: "R", lt: "ZL", rt: "ZR", select: "Minus", start: "Plus", ls: "LS", rs: "RS", home: "Home", extra: "Capture", sl: "SL", sr: "SR", mute: "Mute", paddle1: "GL", paddle2: "GR", paddle3: "P3", paddle4: "P4", chat: "C", touch: "Touch" },
    steam: Object.assign({}, XBOX, { home: "Steam", extra: "QAM", paddle1: "L4", paddle2: "R4", paddle3: "L5", paddle4: "R5" }),
    "8bitdo": { south: "B", east: "A", west: "Y", north: "X", lb: "L", rb: "R", lt: "L2", rt: "R2", select: "Select", start: "Start", ls: "LS", rs: "RS", home: "Home", extra: "Star", mute: "Mute", paddle1: "P1", paddle2: "P2", paddle3: "P3", paddle4: "P4", chat: "Chat", touch: "Touch" },
    generic: Object.assign({}, XBOX, { select: "Select", start: "Start", home: "Home", extra: "Extra" })
  };
  var DIRS = { dpadUp: "Up", dpadDown: "Down", dpadLeft: "Left", dpadRight: "Right", up: "Up", down: "Down", left: "Left", right: "Right", lsUp: "LS Up", lsDown: "LS Down", lsLeft: "LS Left", lsRight: "LS Right", rsUp: "RS Up", rsDown: "RS Down", rsLeft: "RS Left", rsRight: "RS Right" };
  var FACE_COLORS = {
    xbox: { south: "#5DC21E", east: "#E33B2E", west: "#2D8CEB", north: "#F5C21B", body: "#2A2C31", text: "#FFFFFF" },
    playstation: { south: "#7EB2F2", east: "#F06A73", west: "#E68ACF", north: "#43C6A6", body: "#1E1F26", text: "#FFFFFF" },
    nintendo: { south: "#E8E8EC", east: "#E8E8EC", west: "#E8E8EC", north: "#E8E8EC", body: "#38393F", text: "#E8E8EC" },
    steam: { south: "#5DC21E", east: "#E33B2E", west: "#2D8CEB", north: "#F5C21B", body: "#2A2C31", text: "#FFFFFF" },
    "8bitdo": { south: "#E8E8EC", east: "#E8E8EC", west: "#E8E8EC", north: "#E8E8EC", body: "#4A4B52", text: "#E8E8EC" },
    generic: { south: "#C8CCD8", east: "#C8CCD8", west: "#C8CCD8", north: "#C8CCD8", body: "#33353D", text: "#FFFFFF" }
  };

  var SETUP_STEPS = [
    ["south", "press the BOTTOM face button"], ["east", "press the RIGHT face button"], ["west", "press the LEFT face button"], ["north", "press the TOP face button"],
    ["lb", "press the LEFT shoulder button"], ["rb", "press the RIGHT shoulder button"], ["lt", "pull the LEFT trigger"], ["rt", "pull the RIGHT trigger"],
    ["select", "press the LEFT middle button"], ["start", "press the RIGHT middle button"],
    ["dpadUp", "press UP on the d-pad"], ["dpadDown", "press DOWN on the d-pad"], ["dpadLeft", "press LEFT on the d-pad"], ["dpadRight", "press RIGHT on the d-pad"],
    ["leftX", "push the LEFT stick to the RIGHT"], ["leftY", "push the LEFT stick UP"], ["rightX", "push the RIGHT stick to the RIGHT"], ["rightY", "push the RIGHT stick UP"],
    ["ls", "press the LEFT stick in"], ["rs", "press the RIGHT stick in"], ["home", "press the HOME button (Xbox, PS, Home)"]
  ];
  var STORE_KEY = "tiber_controller_layouts";

  var RAW_PRO = { buttons: { south: 0, east: 1, west: 2, north: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, start: 9, ls: 10, rs: 11, home: 12, extra: 13 }, sticks: true, hat: "dpad" };
  var RAW_JCL = { upright: { dpadLeft: 0, dpadDown: 1, dpadUp: 2, dpadRight: 3, select: 8, ls: 10, extra: 13, lb: 14, lt: 15 }, sideways: { south: 0, east: 1, west: 2, north: 3, lb: 4, rb: 5, start: 8, ls: 10, home: 13, lt: 14, rt: 15 }, turn: 1 };
  var RAW_JCR = { upright: { east: 0, north: 1, south: 2, west: 3, start: 9, rs: 11, home: 12, rb: 14, rt: 15 }, sideways: { south: 0, east: 1, west: 2, north: 3, lb: 4, rb: 5, start: 9, ls: 11, home: 12, lt: 14, rt: 15 }, turn: -1 };
  var RAW_DS4 = { n: 14, b: { west: 0, south: 1, east: 2, north: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, start: 9, ls: 10, rs: 11, home: 12, extra: 13 }, axes: [0, 1, 2, 3, 4, 5], lx: 0, ly: 1, rx: 2, ry: 5, lt: 3, rt: 4 };
  var RAW_DS3 = { n: 17, b: { select: 0, ls: 1, rs: 2, start: 3, dpadUp: 4, dpadRight: 5, dpadDown: 6, dpadLeft: 7, lt: 8, rt: 9, lb: 10, rb: 11, north: 12, east: 13, south: 14, west: 15, home: 16 }, axes: [0, 1, 2, 5], lx: 0, ly: 1, rx: 2, ry: 5, ownDpad: true };
  var RAW_ANDROID = { n: 15, b: { east: 0, south: 1, north: 3, west: 4, lb: 6, rb: 7, lt: 8, rt: 9, select: 10, start: 11, home: 12, ls: 13, rs: 14 }, axes: [0, 1, 2, 5], lx: 0, ly: 1, rx: 2, ry: 5 };
  var RAW_LOGI = { n: 12, b: { west: 0, south: 1, east: 2, north: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, start: 9, ls: 10, rs: 11 }, axes: [0, 1, 2, 5], lx: 0, ly: 1, rx: 2, ry: 5 };
  var RAW_SWITCHPAD = { n: 14, b: { west: 0, south: 1, east: 2, north: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, start: 9, ls: 10, rs: 11, home: 12, extra: 13 }, axes: [0, 1, 2, 5], lx: 0, ly: 1, rx: 2, ry: 5 };
  var RAW_PLAIN = { n: 14, b: { south: 0, east: 1, west: 2, north: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, start: 9, ls: 10, rs: 11, home: 12, extra: 13 }, axes: [0, 1, 2, 5], lx: 0, ly: 1, rx: 2, ry: 5, guess: true };
  var RAW_BY_ID = {
    "054c:05c4": RAW_DS4, "054c:09cc": RAW_DS4, "054c:0ba0": RAW_DS4, "054c:0ce6": RAW_DS4, "054c:0df2": RAW_DS4, "054c:0268": RAW_DS3,
    "046d:c216": RAW_LOGI, "046d:c218": RAW_LOGI, "046d:c219": RAW_LOGI,
    "0f0d:00c1": RAW_SWITCHPAD, "0f0d:0092": RAW_SWITCHPAD, "0f0d:00aa": RAW_SWITCHPAD, "0f0d:00dc": RAW_SWITCHPAD,
    "20d6:a711": RAW_SWITCHPAD, "20d6:a712": RAW_SWITCHPAD, "20d6:a713": RAW_SWITCHPAD, "20d6:a714": RAW_SWITCHPAD, "20d6:a715": RAW_SWITCHPAD, "20d6:a716": RAW_SWITCHPAD,
    "0e6f:0180": RAW_SWITCHPAD, "0e6f:0181": RAW_SWITCHPAD, "0e6f:0184": RAW_SWITCHPAD, "0e6f:0185": RAW_SWITCHPAD, "0e6f:0186": RAW_SWITCHPAD, "0e6f:0187": RAW_SWITCHPAD
  };
  var RAW_BY_VENDOR = { "2dc8": RAW_ANDROID };
  function rawKnown(vendor, product, name) {
    var R = RAW_BY_ID[vendor + ":" + product] || RAW_BY_VENDOR[vendor];
    if (R) return R;
    if (vendor !== "057e" && /\bnsw\b|switch|pokken|horipad/i.test(name || "")) return RAW_SWITCHPAD;
    return null;
  }
  function modelOf(name) { return String(name || "").toLowerCase().replace(/wireless|controller|\(switch 2\)/g, "").replace(/[^a-z0-9]/g, "") || "controller"; }
  var HAT = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]];
  function hatOf(v) {
    if (!(v >= -1.01 && v <= 1.01)) return null;
    if (v > -0.07 && v < 0.07) return null;
    var i = Math.round((v + 1) * 3.5);
    return i >= 0 && i <= 7 ? HAT[i] : null;
  }

  var NIN_VENDOR = 0x057e;
  var NIN_NAMES = { 0x2006: "Joy-Con (L)", 0x2007: "Joy-Con (R)", 0x2009: "Pro Controller", 0x200e: "Joy-Con L+R", 0x2017: "SNES Controller", 0x2019: "N64 Controller", 0x201e: "Genesis Controller",
    0x2066: "Joy-Con 2 (R)", 0x2067: "Joy-Con 2 (L)", 0x2069: "Switch 2 Pro Controller", 0x2073: "GameCube Controller (Switch 2)" };
  var HAT_X = [0, 1, 1, 1, 0, -1, -1, -1], HAT_Y = [1, 1, 0, -1, -1, -1, 0, 1];
  var BATTERY = { 8: "full", 6: "medium", 4: "low", 2: "critical", 0: "empty" };
  function hex4(n) { var h = (n & 0xffff).toString(16); while (h.length < 4) h = "0" + h; return h; }
  function clamp1(v) { return v < -1 ? -1 : v > 1 ? 1 : v; }
  function nowMs() { return typeof performance !== "undefined" && performance && performance.now ? performance.now() : Date.now(); }
  function paced(o, now) {
    if (o.at) { var gap = now - o.at; if (gap < 1000) o.every = o.every ? o.every * 0.92 + gap * 0.08 : gap; }
    o.at = now;
  }
  var NO_TOUCH = [];
  function ninId(product, name) { return (name || NIN_NAMES[product] || "Nintendo Controller") + " (STANDARD GAMEPAD Vendor: 057e Product: " + hex4(product) + ")"; }
  function blankPad(id, index) {
    var b = [];
    for (var i = 0; i < BUTTONS.length; i++) b.push({ pressed: false, touched: false, value: 0 });
    return { id: id, index: index, connected: true, mapping: "standard", buttons: b, axes: [0, 0, 0, 0], timestamp: 0, direct: true, motion: null, battery: "", touches: NO_TOUCH };
  }
  function StickCal() { this.cx = null; this.cy = null; this.reach = 1150; this.fixed = false; this.xm = 0; this.xp = 0; this.ym = 0; this.yp = 0; }
  StickCal.prototype.read = function (x, y, out, at) {
    if (this.fixed) {
      var fx = x - this.cx, fy = y - this.cy;
      out[at] = clamp1(fx / (fx < 0 ? this.xm : this.xp));
      out[at + 1] = clamp1(fy / (fy < 0 ? this.ym : this.yp));
      return;
    }
    if (this.cx === null) { this.cx = x > 1400 && x < 2700 ? x : 2048; this.cy = y > 1400 && y < 2700 ? y : 2048; }
    var dx = x - this.cx, dy = y - this.cy, ax = Math.abs(dx), ay = Math.abs(dy);
    if (ax < 2100) { if (dx < 0) { if (ax > this.xm) this.xm = ax; } else if (ax > this.xp) this.xp = ax; }
    if (ay < 2100) { if (dy < 0) { if (ay > this.ym) this.ym = ay; } else if (ay > this.yp) this.yp = ay; }
    var R = this.reach;
    out[at] = clamp1(dx / (Math.max(R, dx < 0 ? this.xm : this.xp) * 0.92));
    out[at + 1] = clamp1(dy / (Math.max(R, dy < 0 ? this.ym : this.yp) * 0.92));
  };
  StickCal.prototype.calibration = function (b, at, right) {
    var v = [], blank = true;
    for (var i = 0; i < 9; i++) if (b[at + i] !== 0xff) blank = false;
    if (blank) return false;
    for (var k = 0; k < 9; k += 3) { v.push(b[at + k] | ((b[at + k + 1] & 0x0f) << 8)); v.push((b[at + k + 1] >> 4) | (b[at + k + 2] << 4)); }
    var c = right ? [v[0], v[1]] : [v[2], v[3]], below = right ? [v[2], v[3]] : [v[4], v[5]], above = right ? [v[4], v[5]] : [v[0], v[1]];
    if (!(c[0] > 900 && c[0] < 3200 && c[1] > 900 && c[1] < 3200) || below[0] < 300 || below[1] < 300 || above[0] < 300 || above[1] < 300) return false;
    this.cx = c[0]; this.cy = c[1];
    this.xm = below[0] * 0.88; this.ym = below[1] * 0.88; this.xp = above[0] * 0.88; this.yp = above[1] * 0.88;
    this.fixed = true;
    return true;
  };

  function NintendoDevice(product, send) {
    this.product = product;
    this.side = product === 0x2006 || product === 0x2067 ? "L" : product === 0x2007 || product === 0x2066 ? "R" : null;
    this.send = send || null;
    this.gen2 = product >= 0x2060 && product < 0x2080;
    this.g = 0; this.lg = 0;
    this.r = 0; this.s = 0; this.l = 0;
    this.lr = 0; this.ls = 0; this.ll = 0;
    this.sticks = [0, 0, 0, 0];
    this.calL = new StickCal(); this.calR = new StickCal();
    this.motion = null; this.battery = ""; this.charging = false;
    this.mode = ""; this.reports = 0; this.usb = false; this.counter = 0; this.open = true;
    this.rumbleTimer = null; this.startTimers = [];
    this.calibrated = false; this.ownL = false; this.ownR = false;
  }
  NintendoDevice.prototype.setBits = function (r, s, l) {
    this.lr |= r & ~this.r; this.ls |= s & ~this.s; this.ll |= l & ~this.l;
    this.r = r; this.s = s; this.l = l;
  };
  NintendoDevice.prototype.report = function (id, d) {
    if (this.gen2) return this.report2(id, d);
    this.reports++;
    if (id !== 0x21) paced(this, nowMs());
    if (id === 0x30 || id === 0x31 || id === 0x32 || id === 0x33 || id === 0x21) {
      if (d.length < 11) return;
      this.mode = "full";
      var bat = d[1] >> 4;
      this.charging = (bat & 1) === 1;
      this.battery = this.charging ? "charging" : BATTERY[bat & 0xe] !== undefined ? BATTERY[bat & 0xe] : this.battery;
      this.setBits(d[2], d[3], d[4]);
      if (id === 0x21 && d.length >= 19 && d[13] === 0x10) this.memory(d[14] | (d[15] << 8), d[18], d.subarray ? d.subarray(19) : d.slice(19));
      if (this.side !== "R") this.calL.read(d[5] | ((d[6] & 0x0f) << 8), (d[6] >> 4) | (d[7] << 4), this.sticks, 0);
      if (this.side !== "L") this.calR.read(d[8] | ((d[9] & 0x0f) << 8), (d[9] >> 4) | (d[10] << 4), this.sticks, 2);
      if (id !== 0x21 && d.length >= 48) {
        var o = 36, s16 = function (i) { var v = d[i] | (d[i + 1] << 8); return v > 32767 ? v - 65536 : v; };
        var m = this.motion || (this.motion = { ax: 0, ay: 0, az: 0, gx: 0, gy: 0, gz: 0 });
        m.ax = s16(o) * 0.000244; m.ay = s16(o + 2) * 0.000244; m.az = s16(o + 4) * 0.000244;
        m.gx = s16(o + 6) * 0.06103; m.gy = s16(o + 8) * 0.06103; m.gz = s16(o + 10) * 0.06103;
      }
      return;
    }
    if (id === 0x3f) {
      if (d.length < 3) return;
      if (this.mode !== "full") this.mode = "simple";
      var b0 = d[0], b1 = d[1], hat = d[2] & 0x0f, r = 0, s = 0, l = 0;
      s = (b1 & 0x01) | (b1 & 0x02) | (b1 & 0x10) | (b1 & 0x20);
      if (this.side === null) {
        if (b0 & 0x01) r |= 0x04; if (b0 & 0x02) r |= 0x08; if (b0 & 0x04) r |= 0x01; if (b0 & 0x08) r |= 0x02;
        if (b0 & 0x10) l |= 0x40; if (b0 & 0x20) r |= 0x40; if (b0 & 0x40) l |= 0x80; if (b0 & 0x80) r |= 0x80;
        if (b1 & 0x04) s |= 0x08; if (b1 & 0x08) s |= 0x04;
        if (hat < 8) { if (HAT_Y[hat] > 0) l |= 0x02; if (HAT_Y[hat] < 0) l |= 0x01; if (HAT_X[hat] > 0) l |= 0x04; if (HAT_X[hat] < 0) l |= 0x08; }
        if (d.length >= 11) {
          this.sticks[0] = clamp1(((d[3] | (d[4] << 8)) - 32768) / 28000); this.sticks[1] = -clamp1(((d[5] | (d[6] << 8)) - 32768) / 28000);
          this.sticks[2] = clamp1(((d[7] | (d[8] << 8)) - 32768) / 28000); this.sticks[3] = -clamp1(((d[9] | (d[10] << 8)) - 32768) / 28000);
        }
      } else {
        var hx = hat < 8 ? HAT_X[hat] : 0, hy = hat < 8 ? HAT_Y[hat] : 0;
        if (this.side === "L") {
          if (b0 & 0x01) l |= 0x08; if (b0 & 0x02) l |= 0x01; if (b0 & 0x04) l |= 0x02; if (b0 & 0x08) l |= 0x04;
          if (b0 & 0x10) l |= 0x20; if (b0 & 0x20) l |= 0x10;
          if (b1 & 0x40) l |= 0x40; if (b1 & 0x80) l |= 0x80;
          if (b1 & 0x04) s |= 0x08;
          this.sticks[0] = hy; this.sticks[1] = -hx;
        } else {
          if (b0 & 0x01) r |= 0x08; if (b0 & 0x02) r |= 0x02; if (b0 & 0x04) r |= 0x04; if (b0 & 0x08) r |= 0x01;
          if (b0 & 0x10) r |= 0x20; if (b0 & 0x20) r |= 0x10;
          if (b1 & 0x40) r |= 0x40; if (b1 & 0x80) r |= 0x80;
          if (b1 & 0x08) s |= 0x04;
          this.sticks[2] = -hy; this.sticks[3] = hx;
        }
      }
      this.setBits(r, s, l);
      return;
    }
    if (id === 0x81) this.usb = true;
  };
  NintendoDevice.prototype.report2 = function (id, d) {
    if (id !== 0x05 || d.length < 16) return;
    this.reports++; paced(this, nowMs()); this.mode = "full";
    this.setBits(d[4], d[5], d[6]);
    this.lg |= d[7] & ~this.g; this.g = d[7];
    if (this.side !== "R") this.calL.read(d[10] | ((d[11] & 0x0f) << 8), (d[11] >> 4) | (d[12] << 4), this.sticks, 0);
    if (this.side !== "L") this.calR.read(d[13] | ((d[14] & 0x0f) << 8), (d[14] >> 4) | (d[15] << 4), this.sticks, 2);
    if (this.product === 0x2073 && d.length >= 0x3e) this.trig = [Math.max(0, Math.min(1, (d[0x3c] - 36) / 150)), Math.max(0, Math.min(1, (d[0x3d] - 36) / 150))];
    if (d.length >= 0x22) { var mv = d[0x1f] | (d[0x20] << 8); if (mv > 2500 && mv < 5000) this.battery = mv >= 3900 ? "full" : mv >= 3700 ? "medium" : mv >= 3550 ? "low" : "critical"; }
    if (d.length >= 0x3c) {
      var s16 = function (i) { var v = d[i] | (d[i + 1] << 8); return v > 32767 ? v - 65536 : v; };
      var m = this.motion || (this.motion = { ax: 0, ay: 0, az: 0, gx: 0, gy: 0, gz: 0 });
      m.ax = s16(0x30) * 0.000244; m.ay = s16(0x32) * 0.000244; m.az = s16(0x34) * 0.000244;
      m.gx = s16(0x36) * 0.06103; m.gy = s16(0x38) * 0.06103; m.gz = s16(0x3a) * 0.06103;
    }
  };
  NintendoDevice.prototype.command2 = function (bytes) {
    if (!this.send || !this.open) return;
    try { var p = this.send(0x00, bytes); if (p && typeof p.catch === "function") p.catch(function () { }); } catch (e) { }
  };
  var SPI_FACTORY = 0x603d, SPI_OWNER = 0x8010;
  NintendoDevice.prototype.memory = function (address, length, b) {
    if (b.length < length) return;
    if (address === SPI_FACTORY && length >= 18) {
      if (this.side !== "R" && !this.ownL) this.calL.calibration(b, 0, false);
      if (this.side !== "L" && !this.ownR) this.calR.calibration(b, 9, true);
      this.calibrated = true;
    } else if (address === SPI_OWNER && length >= 22) {
      if (this.side !== "R" && b[0] === 0xb2 && b[1] === 0xa1 && this.calL.calibration(b, 2, false)) this.ownL = true;
      if (this.side !== "L" && b[11] === 0xb2 && b[12] === 0xa1 && this.calR.calibration(b, 13, true)) this.ownR = true;
    }
  };
  NintendoDevice.prototype.write = function (id, bytes) {
    if (!this.send || !this.open) return;
    var whole = id === 0x80 || this.usb ? 63 : 48;
    if (bytes.length < whole) { bytes = bytes.slice(); while (bytes.length < whole) bytes.push(0); }
    try { var p = this.send(id, bytes); if (p && typeof p.catch === "function") p.catch(function () { }); } catch (e) { }
  };
  var RUMBLE_REST = [0x00, 0x01, 0x40, 0x40, 0x00, 0x01, 0x40, 0x40];
  NintendoDevice.prototype.sub = function (command, args, rumble) {
    this.counter = (this.counter + 1) & 0x0f;
    this.write(0x01, [this.counter].concat(rumble || RUMBLE_REST, [command], args || []));
  };
  NintendoDevice.prototype.start = function (player, timer) {
    if (this.gen2) { this.light(player); return; }
    var self = this, steps = [
      function () { self.write(0x80, [0x02]); },
      function () { self.write(0x80, [0x03]); },
      function () { self.write(0x80, [0x02]); },
      function () { self.write(0x80, [0x04]); },
      function () { self.sub(0x48, [0x01]); },
      function () { self.sub(0x40, [0x01]); },
      function () { self.sub(0x03, [0x30]); },
      function () { self.light(player); },
      function () { self.sub(0x10, [SPI_FACTORY & 0xff, SPI_FACTORY >> 8, 0, 0, 18]); },
      function () { self.sub(0x10, [SPI_OWNER & 0xff, SPI_OWNER >> 8, 0, 0, 22]); },
      function () { if (!self.calibrated) self.sub(0x10, [SPI_FACTORY & 0xff, SPI_FACTORY >> 8, 0, 0, 18]); }
    ];
    var set = timer || (typeof setTimeout === "function" ? setTimeout : null);
    steps.forEach(function (f, i) { if (set) self.startTimers.push(set(function () { if (self.open) f(); }, 40 + i * 70)); else f(); });
  };
  NintendoDevice.prototype.light = function (player) {
    var n = Math.max(0, Math.min(3, player | 0));
    if (this.gen2) { this.command2([0x09, 0x91, 0x01, 0x07, 0x00, 0x08, 0x00, 0x00, [0x01, 0x03, 0x07, 0x0f][n], 0, 0, 0, 0, 0, 0, 0]); return; }
    this.sub(0x30, [[0x01, 0x03, 0x07, 0x0f][n]]);
  };
  function rumbleBytes(strength) {
    var a = Math.max(0, Math.min(1, strength)) * 0.72;
    if (a <= 0.005) return [0x00, 0x01, 0x40, 0x40];
    var enc = Math.round(a < 0.117 ? ((Math.log2(a * 1000) * 32) - 0x60) / (5 - a * a) - 1 : a < 0.23 ? (Math.log2(a * 1000) * 32) - 0x60 - 0x5c : ((Math.log2(a * 1000) * 32) - 0x60) * 2 - 0xf6);
    enc = Math.max(0, Math.min(0x64, Math.round(enc / 2)));
    var hfAmp = enc * 2, lfAmp = (enc >> 1) + 0x40, odd = enc & 1;
    var hf = (Math.round(32 * Math.log2(320 / 10)) - 0x60) * 4, lf = Math.round(32 * Math.log2(160 / 10)) - 0x40;
    return [hf & 0xff, (hfAmp + ((hf >> 8) & 0xff)) & 0xff, (lf + (odd ? 0x80 : 0)) & 0xff, lfAmp & 0xff];
  }
  NintendoDevice.prototype.rumble = function (strong, weak, ms) {
    if (this.gen2) { if (Math.max(strong, weak) > 0) this.command2([0x0a, 0x91, 0x01, 0x02, 0x00, 0x04, 0x00, 0x00, 0x03, 0, 0, 0]); return; }
    var self = this, bytes = rumbleBytes(Math.max(strong, weak * 0.8)), data = bytes.concat(bytes);
    var until = Date.now() + ms;
    if (this.rumbleTimer !== null) { clearInterval(this.rumbleTimer); this.rumbleTimer = null; }
    var push = function (d) { self.counter = (self.counter + 1) & 0x0f; self.write(0x10, [self.counter].concat(d)); };
    push(data);
    if (typeof setInterval !== "function") return;
    this.rumbleTimer = setInterval(function () {
      if (!self.open || Date.now() >= until) { clearInterval(self.rumbleTimer); self.rumbleTimer = null; push(RUMBLE_REST); return; }
      push(data);
    }, 45);
  };
  NintendoDevice.prototype.stopRumble = function () {
    if (this.gen2) { this.command2([0x0a, 0x91, 0x01, 0x02, 0x00, 0x04, 0x00, 0x00, 0x00, 0, 0, 0]); return; }
    if (this.rumbleTimer !== null) { clearInterval(this.rumbleTimer); this.rumbleTimer = null; }
    this.counter = (this.counter + 1) & 0x0f;
    this.write(0x10, [this.counter].concat(RUMBLE_REST));
  };
  NintendoDevice.prototype.close = function () {
    this.open = false;
    if (this.rumbleTimer !== null) { clearInterval(this.rumbleTimer); this.rumbleTimer = null; }
    if (typeof clearTimeout === "function") this.startTimers.forEach(function (t) { try { clearTimeout(t); } catch (e) { } });
    this.startTimers = [];
  };

  var SONY_VENDOR = 0x054c, MS_VENDOR = 0x045e, VALVE_VENDOR = 0x28de;
  var PLAIN_KINDS = {
    "054c:05c4": "ds4", "054c:09cc": "ds4", "054c:0ba0": "ds4", "054c:0ce6": "dualsense", "054c:0df2": "dualsense",
    "045e:0b13": "xbox", "045e:0b20": "xbox", "045e:0b05": "xbox", "045e:0b22": "xbox", "045e:0b12": "xbox",
    "045e:02e0": "xboxold", "045e:02fd": "xboxold"
  };
  var PLAIN_NAMES = { ds4: "DUALSHOCK 4 Wireless Controller", dualsense: "DualSense Wireless Controller", xbox: "Xbox Wireless Controller", xboxold: "Xbox Wireless Controller", steam: "Steam Controller" };
  function plainKind(vendor, product) { return vendor === VALVE_VENDOR ? "steam" : PLAIN_KINDS[hex4(vendor) + ":" + hex4(product)] || null; }
  var CRC_TABLE = null;
  function crc32(bytes, from) {
    var t = CRC_TABLE, i, k, c;
    if (!t) { t = CRC_TABLE = []; for (i = 0; i < 256; i++) { c = i; for (k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t.push(c >>> 0); } }
    c = from === undefined ? 0xffffffff : from;
    for (i = 0; i < bytes.length; i++) c = t[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return c >>> 0;
  }
  function sonySealed(bytes) {
    var c = (crc32(bytes.slice(0, bytes.length - 4), crc32([0xa2])) ^ 0xffffffff) >>> 0, n = bytes.length;
    bytes[n - 4] = c & 0xff; bytes[n - 3] = (c >>> 8) & 0xff; bytes[n - 2] = (c >>> 16) & 0xff; bytes[n - 1] = (c >>> 24) & 0xff;
    return bytes;
  }
  var HAT8_X = [0, 1, 1, 1, 0, -1, -1, -1], HAT8_Y = [1, 1, 0, -1, -1, -1, 0, 1];
  var PLAYER_LIGHT = [[0, 0, 64], [64, 0, 0], [0, 64, 0], [64, 0, 64]];
  var B_MUTE = 20, B_P1 = 21, B_P2 = 22, B_P3 = 23, B_P4 = 24, B_CHAT = 25, B_TOUCH = 26;
  function PlainDevice(vendor, product, send, descriptor, name) {
    this.vendor = vendor; this.product = product; this.kind = plainKind(vendor, product);
    this.hid = !this.kind && descriptor && descriptor.length ? hidFields(descriptor) : null;
    if (this.hid) { this.kind = "hid"; this.hidName = String(name || "Controller"); this.layout = rawKnown(hex4(vendor), hex4(product), this.hidName) || RAW_PLAIN; this.hidButtons = []; this.hidAxes = [0, 0, 0, 0, 0, 0]; }
    this.side = null; this.send = send || null;
    this.b = []; this.latch = [];
    for (var i = 0; i < BUTTONS.length; i++) { this.b.push(0); this.latch.push(0); }
    this.sticks = [0, 0, 0, 0];
    this.motion = null; this.battery = ""; this.charging = false;
    this.mode = ""; this.reports = 0; this.usb = false; this.open = true; this.player = 0;
    this.rumbleTimer = null; this.startTimers = [];
    this.color = null;
    this.touches = NO_TOUCH;
    this.fingers = [{ id: 0, x: 0, y: 0 }, { id: 1, x: 0, y: 0 }];
    this.triggers = null;
  }
  PlainDevice.prototype.set = function (i, v) {
    if (v > this.b[i] && v > this.latch[i]) this.latch[i] = v;
    this.b[i] = v;
  };
  PlainDevice.prototype.hat = function (h) {
    var x = h >= 0 && h < 8 ? HAT8_X[h] : 0, y = h >= 0 && h < 8 ? HAT8_Y[h] : 0;
    this.set(12, y > 0 ? 1 : 0); this.set(13, y < 0 ? 1 : 0); this.set(14, x < 0 ? 1 : 0); this.set(15, x > 0 ? 1 : 0);
  };
  PlainDevice.prototype.sony = function (lx, ly, rx, ry, b0, b1, b2, l2, r2) {
    var st = this.sticks;
    st[0] = clamp1((lx - 127.5) / 127.5); st[1] = clamp1((ly - 127.5) / 127.5); st[2] = clamp1((rx - 127.5) / 127.5); st[3] = clamp1((ry - 127.5) / 127.5);
    this.set(0, b0 & 0x20 ? 1 : 0); this.set(1, b0 & 0x40 ? 1 : 0); this.set(2, b0 & 0x10 ? 1 : 0); this.set(3, b0 & 0x80 ? 1 : 0);
    this.set(4, b1 & 0x01 ? 1 : 0); this.set(5, b1 & 0x02 ? 1 : 0);
    this.set(6, Math.max(l2 / 255, b1 & 0x04 ? 0.02 : 0)); this.set(7, Math.max(r2 / 255, b1 & 0x08 ? 0.02 : 0));
    this.set(8, b1 & 0x10 ? 1 : 0); this.set(9, b1 & 0x20 ? 1 : 0); this.set(10, b1 & 0x40 ? 1 : 0); this.set(11, b1 & 0x80 ? 1 : 0);
    this.hat(b0 & 0x0f);
    this.set(16, b2 & 0x01 ? 1 : 0); this.set(17, b2 & 0x02 ? 1 : 0);
    if (this.kind === "dualsense" && this.mode === "full") {
      this.set(B_MUTE, b2 & 0x04 ? 1 : 0);
      this.set(B_P1, b2 & 0x40 ? 1 : 0); this.set(B_P2, b2 & 0x80 ? 1 : 0); this.set(B_P3, b2 & 0x10 ? 1 : 0); this.set(B_P4, b2 & 0x20 ? 1 : 0);
    }
    this.reports++;
  };
  function s16at(d, i) { var v = d[i] | (d[i + 1] << 8); return v > 32767 ? v - 65536 : v; }
  PlainDevice.prototype.sonyTouch = function (d, at, width, height) {
    var list = null;
    for (var f = 0; f < 2; f++) {
      var i = at + f * 4;
      if (i + 3 >= d.length || (d[i] & 0x80)) continue;
      var x = d[i + 1] | ((d[i + 2] & 0x0f) << 8), y = (d[i + 2] >> 4) | (d[i + 3] << 4), o = this.fingers[f];
      o.id = d[i] & 0x7f; o.x = Math.round(clamp1(x / (width - 1) * 2 - 1) * 1000) / 1000; o.y = Math.round(clamp1(1 - y / (height - 1) * 2) * 1000) / 1000;
      (list || (list = [])).push(o);
    }
    this.touches = list || NO_TOUCH;
    this.set(B_TOUCH, list ? 1 : 0);
  };
  PlainDevice.prototype.sonyMotion = function (d, gyro, accel) {
    var m = this.motion || (this.motion = { ax: 0, ay: 0, az: 0, gx: 0, gy: 0, gz: 0 });
    m.gx = s16at(d, gyro) / 16.4; m.gy = s16at(d, gyro + 2) / 16.4; m.gz = s16at(d, gyro + 4) / 16.4;
    m.ax = s16at(d, accel) / 8192; m.ay = s16at(d, accel + 2) / 8192; m.az = s16at(d, accel + 4) / 8192;
  };
  function hidFields(desc) {
    var out = { fields: [], ids: false }, g = { page: 0, lmin: 0, lmax: 0, size: 0, count: 0, id: 0 }, stack = [], usages = [], umin = -1, umax = -1, at = {}, i = 0;
    while (i < desc.length) {
      var pre = desc[i++];
      if (pre === 0xfe) { i += 2 + (desc[i] || 0); continue; }
      var sz = [0, 1, 2, 4][pre & 3], type = (pre >> 2) & 3, tag = pre >> 4, v = 0, k;
      for (k = 0; k < sz; k++) v += (desc[i + k] || 0) * Math.pow(256, k);
      var signed = sz === 1 ? (v > 127 ? v - 256 : v) : sz === 2 ? (v > 32767 ? v - 65536 : v) : sz === 4 ? (v > 2147483647 ? v - 4294967296 : v) : 0;
      i += sz;
      if (type === 1) {
        if (tag === 0) g.page = v; else if (tag === 1) g.lmin = signed; else if (tag === 2) g.lmax = g.lmin < 0 ? signed : v;
        else if (tag === 7) g.size = v; else if (tag === 8) { g.id = v; out.ids = true; } else if (tag === 9) g.count = v;
        else if (tag === 10) stack.push(Object.assign({}, g)); else if (tag === 11 && stack.length) g = stack.pop();
      } else if (type === 2) {
        if (tag === 0) usages.push(sz === 4 ? v : g.page * 65536 + v); else if (tag === 1) umin = sz === 4 ? v : g.page * 65536 + v; else if (tag === 2) umax = sz === 4 ? v : g.page * 65536 + v;
      } else if (type === 0) {
        if (tag === 8) {
          var off = at[g.id] || 0;
          if (!(v & 1)) out.fields.push({ id: g.id, off: off, size: g.size, count: g.count, lmin: g.lmin, lmax: g.lmax, usages: usages.slice(), umin: umin, umax: umax, variable: (v & 2) !== 0 });
          at[g.id] = off + g.size * g.count;
        }
        if (tag === 8 || tag === 9 || tag === 11 || tag === 10) { usages = []; umin = -1; umax = -1; }
      }
    }
    return out;
  }
  function bitsAt(d, off, size) {
    var v = 0, mul = 1;
    for (var b = 0; b < size; b++, mul *= 2) { var bit = off + b, byte = d[bit >> 3]; if (byte === undefined) return v; if ((byte >> (bit & 7)) & 1) v += mul; }
    return v;
  }
  PlainDevice.prototype.fromDescriptor = function (id, d) {
    var H = this.hid, btn = this.hidButtons, ax = this.hidAxes, hat = -1, hatMax = 7, extra = this.hidExtra || (this.hidExtra = Object.create(null)), f, j, u, raw, v, page, n;
    if (!H.ids) { var w = [id]; for (j = 0; j < d.length; j++) w.push(d[j]); d = w; id = 0; }
    for (j = 0; j < btn.length; j++) btn[j] = 0;
    for (var fi = 0; fi < H.fields.length; fi++) {
      f = H.fields[fi];
      if (f.id !== id) continue;
      for (j = 0; j < f.count; j++) {
        raw = bitsAt(d, f.off + j * f.size, f.size);
        if (f.lmin < 0 && raw >= Math.pow(2, f.size - 1)) raw -= Math.pow(2, f.size);
        if (!f.variable) {
          if (raw < f.lmin || raw > f.lmax || f.umin < 0) continue;
          u = f.umin + raw - f.lmin;
          if ((u >> 16) === 9 && (u & 0xffff) > 0) btn[(u & 0xffff) - 1] = 1;
          continue;
        }
        u = f.usages.length ? f.usages[Math.min(j, f.usages.length - 1)] : f.umin >= 0 ? f.umin + j : -1;
        if (u < 0) continue;
        page = u >> 16; n = u & 0xffff;
        var span = f.lmax - f.lmin, unit = span > 0 ? (raw - f.lmin) / span : 0;
        if (page === 9 && n > 0) btn[n - 1] = raw !== 0 && raw >= f.lmin ? 1 : 0;
        else if (page === 1 && n >= 0x30 && n <= 0x35) ax[n - 0x30] = clamp1(unit * 2 - 1);
        else if (page === 1 && n === 0x39) { hat = raw >= f.lmin && raw <= f.lmax ? raw - f.lmin : -1; hatMax = span; }
        else if (page === 1 && n >= 0x90 && n <= 0x93) extra["dpad" + (n - 0x90)] = raw ? 1 : 0;
        else if (page === 1 && n === 0x85) extra.home = raw ? 1 : 0;
        else if (page === 2 && n === 0xc5) extra.brake = unit;
        else if (page === 2 && n === 0xc4) extra.gas = unit;
        else if (page === 12 && n === 0x223) extra.home = raw ? 1 : 0;
        else if (page === 12 && n === 0x224) extra.back = raw ? 1 : 0;
        else if (page === 12 && n === 0xb2) extra.record = raw ? 1 : 0;
      }
    }
    var R = this.layout, st = this.sticks;
    for (j = 0; j < BUTTONS.length; j++) if (j < 12 || j > 15) this.set(j, 0);
    for (var name in R.b) { var bi = BUTTONS.indexOf(name); if (bi >= 0 && btn[R.b[name]]) this.set(bi, 1); }
    var axis = function (u) { return u === undefined ? 0 : ax[u] || 0; };
    st[0] = clamp1(axis(R.lx) / 0.94); st[1] = clamp1(axis(R.ly) / 0.94); st[2] = clamp1(axis(R.rx) / 0.94); st[3] = clamp1(axis(R.ry) / 0.94);
    if (R.lt !== undefined) this.set(6, Math.max(this.b[6], (axis(R.lt) + 1) / 2));
    if (R.rt !== undefined) this.set(7, Math.max(this.b[7], (axis(R.rt) + 1) / 2));
    if (extra.brake !== undefined) this.set(6, Math.max(this.b[6], extra.brake));
    if (extra.gas !== undefined) this.set(7, Math.max(this.b[7], extra.gas));
    if (extra.home) this.set(16, 1);
    if (extra.back) this.set(8, 1);
    if (extra.record) this.set(17, 1);
    if (hat >= 0) this.hat(hatMax === 3 ? hat * 2 : hat);
    else if (extra.dpad0 !== undefined) { this.set(12, extra.dpad0 || 0); this.set(13, extra.dpad1 || 0); this.set(15, extra.dpad2 || 0); this.set(14, extra.dpad3 || 0); }
    else this.hat(8);
    this.mode = "full"; this.reports++; paced(this, nowMs());
  };
  PlainDevice.prototype.report = function (id, d) {
    var k = this.kind, o, lv;
    if (k === "hid") return this.fromDescriptor(id, d);
    if (k === "steam") return this.steam(id, d);
    if (id === 0x01 || id === 0x11 || id === 0x31) paced(this, nowMs());
    if (k === "ds4") {
      if (id === 0x01 && d.length >= 9) { this.mode = d.length > 20 ? "full" : "simple"; if (d.length > 20) this.usb = true; o = 0; }
      else if (id === 0x11 && d.length >= 33) { this.mode = "full"; o = 2; }
      else return;
      this.sony(d[o], d[o + 1], d[o + 2], d[o + 3], d[o + 4], d[o + 5], d[o + 6], d[o + 7], d[o + 8]);
      if (this.mode === "full" && d.length >= o + 30) {
        this.sonyMotion(d, o + 12, o + 18);
        lv = d[o + 29] & 0x0f; this.charging = (d[o + 29] & 0x10) !== 0;
        this.battery = this.charging ? (lv >= 11 ? "full" : "charging") : lv >= 8 ? "full" : lv >= 5 ? "medium" : lv >= 2 ? "low" : "critical";
        if (d.length >= o + 42) this.sonyTouch(d, o + 34, 1920, 943);
      }
      return;
    }
    if (k === "dualsense") {
      o = -1;
      if (id === 0x31 && d.length >= 11) { this.mode = "full"; o = 1; }
      else if (id === 0x01 && d.length >= 40) { this.mode = "full"; this.usb = true; o = 0; }
      else if (id === 0x01 && d.length >= 9) { this.mode = "simple"; this.sony(d[0], d[1], d[2], d[3], d[4], d[5], d[6], d[7], d[8]); }
      if (o < 0) return;
      this.sony(d[o], d[o + 1], d[o + 2], d[o + 3], d[o + 7], d[o + 8], d[o + 9], d[o + 4], d[o + 5]);
      if (d.length >= o + 27) this.sonyMotion(d, o + 15, o + 21);
      if (d.length >= o + 40) this.sonyTouch(d, o + 32, 1920, 1080);
      if (d.length >= o + 53) {
        lv = d[o + 52] & 0x0f; var state = d[o + 52] >> 4;
        this.charging = state === 1;
        this.battery = state === 2 ? "full" : this.charging ? "charging" : lv >= 7 ? "full" : lv >= 4 ? "medium" : lv >= 2 ? "low" : "critical";
      }
      return;
    }
    if (k === "xbox" || k === "xboxold") {
      if (id === 0x02 && k === "xboxold" && d.length >= 1) { this.set(16, d[0] & 0x01 ? 1 : 0); return; }
      if (id === 0x04 && d.length >= 1) { lv = d[0] & 0x03; this.charging = (d[0] & 0x10) !== 0; this.battery = this.charging ? "charging" : lv >= 3 ? "full" : lv === 2 ? "medium" : lv === 1 ? "low" : "critical"; return; }
      if (id !== 0x01 || d.length < 15) return;
      var st = this.sticks, b = d[13], c = d[14];
      st[0] = clamp1(((d[0] | (d[1] << 8)) - 32768) / 32767); st[1] = clamp1(((d[2] | (d[3] << 8)) - 32768) / 32767);
      st[2] = clamp1(((d[4] | (d[5] << 8)) - 32768) / 32767); st[3] = clamp1(((d[6] | (d[7] << 8)) - 32768) / 32767);
      this.set(6, Math.min(1, (d[8] | ((d[9] & 0x03) << 8)) / 1023)); this.set(7, Math.min(1, (d[10] | ((d[11] & 0x03) << 8)) / 1023));
      this.hat(d[12] >= 1 && d[12] <= 8 ? d[12] - 1 : 8);
      if (k === "xbox") {
        this.set(0, b & 0x01 ? 1 : 0); this.set(1, b & 0x02 ? 1 : 0); this.set(2, b & 0x08 ? 1 : 0); this.set(3, b & 0x10 ? 1 : 0);
        this.set(4, b & 0x40 ? 1 : 0); this.set(5, b & 0x80 ? 1 : 0);
        this.set(8, c & 0x04 ? 1 : 0); this.set(9, c & 0x08 ? 1 : 0); this.set(16, c & 0x10 ? 1 : 0); this.set(10, c & 0x20 ? 1 : 0); this.set(11, c & 0x40 ? 1 : 0);
        if (d.length >= 16) this.set(17, d[15] & 0x01 ? 1 : 0);
      } else {
        this.set(0, b & 0x01 ? 1 : 0); this.set(1, b & 0x02 ? 1 : 0); this.set(2, b & 0x04 ? 1 : 0); this.set(3, b & 0x08 ? 1 : 0);
        this.set(4, b & 0x10 ? 1 : 0); this.set(5, b & 0x20 ? 1 : 0); this.set(8, b & 0x40 ? 1 : 0); this.set(9, b & 0x80 ? 1 : 0);
        this.set(10, c & 0x01 ? 1 : 0); this.set(11, c & 0x02 ? 1 : 0);
      }
      this.mode = "full";
      this.reports++;
    }
  };
  PlainDevice.prototype.steam = function (id, d) {
    var st = this.sticks, self = this, on = function (i, v) { self.set(i, v ? 1 : 0); }, list = null, f;
    if (id === 0x43 && d.length >= 2) { this.battery = d[1] >= 70 ? "full" : d[1] >= 35 ? "medium" : d[1] >= 12 ? "low" : "critical"; return; }
    if ((id === 0x42 || id === 0x45 || id === 0x47) && d.length >= 29) {
      var b = (d[1] | (d[2] << 8) | (d[3] << 16) | (d[4] << 24)) >>> 0, pads = id === 0x47 ? 19 : 17;
      on(0, b & 0x1); on(1, b & 0x2); on(2, b & 0x4); on(3, b & 0x8);
      on(4, b & 0x80000); on(5, b & 0x200);
      this.set(6, Math.max(0, Math.min(1, s16at(d, 5) / 32767))); this.set(7, Math.max(0, Math.min(1, s16at(d, 7) / 32767)));
      on(8, b & 0x40); on(9, b & 0x4000); on(10, b & 0x8000); on(11, b & 0x20);
      on(12, b & 0x2000); on(13, b & 0x400); on(14, b & 0x1000); on(15, b & 0x800);
      on(16, b & 0x10000); on(17, b & 0x10);
      on(B_P1, b & 0x20000); on(B_P2, b & 0x80); on(B_P3, b & 0x40000); on(B_P4, b & 0x100);
      st[0] = clamp1(s16at(d, 9) / 32767); st[1] = -clamp1(s16at(d, 11) / 32767); st[2] = clamp1(s16at(d, 13) / 32767); st[3] = -clamp1(s16at(d, 15) / 32767);
      if (b & 0x02000000) { f = this.fingers[0]; f.id = 0; f.x = clamp1(s16at(d, pads) / 32767); f.y = clamp1(s16at(d, pads + 2) / 32767); (list || (list = [])).push(f); }
      if (b & 0x00200000) { f = this.fingers[1]; f.id = 1; f.x = clamp1(s16at(d, pads + 6) / 32767); f.y = clamp1(s16at(d, pads + 8) / 32767); (list || (list = [])).push(f); }
      this.touches = list || NO_TOUCH; on(B_TOUCH, list);
      if (d.length >= 45) {
        var m = this.motion || (this.motion = { ax: 0, ay: 0, az: 0, gx: 0, gy: 0, gz: 0 });
        m.ax = s16at(d, 33) / 16384; m.ay = s16at(d, 35) / 16384; m.az = s16at(d, 37) / 16384;
        m.gx = s16at(d, 39) / 16.4; m.gy = s16at(d, 41) / 16.4; m.gz = s16at(d, 43) / 16.4;
      }
      this.mode = "full"; this.model = "2026"; this.reports++; paced(this, nowMs());
      return;
    }
    var w = [id]; for (var i = 0; i < d.length; i++) w.push(d[i]);
    if (w.length < 24 || (w[2] !== 0x01 && w[2] !== 0x09)) return;
    var b8 = w[8], b9 = w[9], b10 = w[10], deck = w[2] === 0x09;
    on(0, b8 & 0x80); on(1, b8 & 0x20); on(2, b8 & 0x40); on(3, b8 & 0x10);
    on(4, b8 & 0x08); on(5, b8 & 0x04);
    on(8, b9 & 0x10); on(9, b9 & 0x40); on(16, b9 & 0x20);
    on(12, b9 & 0x01); on(15, b9 & 0x02); on(14, b9 & 0x04); on(13, b9 & 0x08);
    on(10, b10 & 0x40);
    if (deck && w.length >= 56) {
      on(11, w[11] & 0x04);
      on(B_P1, w[13] & 0x02); on(B_P2, w[13] & 0x04); on(B_P3, b9 & 0x80); on(B_P4, b10 & 0x01); on(17, w[14] & 0x04);
      this.set(6, Math.max(b8 & 0x02 ? 1 : 0, Math.min(1, (w[44] | (w[45] << 8)) / 32767))); this.set(7, Math.max(b8 & 0x01 ? 1 : 0, Math.min(1, (w[46] | (w[47] << 8)) / 32767)));
      st[0] = clamp1(s16at(w, 48) / 32767); st[1] = -clamp1(s16at(w, 50) / 32767); st[2] = clamp1(s16at(w, 52) / 32767); st[3] = -clamp1(s16at(w, 54) / 32767);
      if (b10 & 0x08) { f = this.fingers[0]; f.id = 0; f.x = clamp1(s16at(w, 16) / 32767); f.y = clamp1(s16at(w, 18) / 32767); (list || (list = [])).push(f); }
      if (b10 & 0x10) { f = this.fingers[1]; f.id = 1; f.x = clamp1(s16at(w, 20) / 32767); f.y = clamp1(s16at(w, 22) / 32767); (list || (list = [])).push(f); }
      this.model = "deck";
    } else {
      on(B_P1, b9 & 0x80); on(B_P2, b10 & 0x01); on(11, b10 & 0x04);
      this.set(6, Math.max(b8 & 0x02 ? 1 : 0, w[11] / 255)); this.set(7, Math.max(b8 & 0x01 ? 1 : 0, w[12] / 255));
      var x = clamp1(s16at(w, 16) / 32767), y = clamp1(s16at(w, 18) / 32767), padOnly = (b10 & 0x08) && !(b10 & 0x80);
      st[0] = padOnly ? 0 : x; st[1] = padOnly ? 0 : -y;
      if (padOnly) { f = this.fingers[0]; f.id = 0; f.x = x; f.y = y; (list || (list = [])).push(f); }
      if (b10 & 0x10) {
        f = this.fingers[1]; f.id = 1; f.x = clamp1(s16at(w, 20) / 32767); f.y = clamp1(s16at(w, 22) / 32767); (list || (list = [])).push(f);
        st[2] = f.x; st[3] = -f.y;
      } else { st[2] = 0; st[3] = 0; }
      this.model = "2015";
    }
    this.touches = list || NO_TOUCH; on(B_TOUCH, list);
    this.mode = "full"; this.reports++; paced(this, nowMs());
  };
  PlainDevice.prototype.write = function (id, bytes) {
    if (!this.send || !this.open) return;
    try { var p = this.send(id, bytes); if (p && typeof p.catch === "function") p.catch(function () { }); } catch (e) { }
  };
  function triggerBytes(d, at, t) {
    if (!t || !(t[0] > 0)) { d[at] = 0x05; return; }
    d[at] = 0x01; d[at + 1] = Math.round(Math.max(0, Math.min(1, t[1])) * 255); d[at + 2] = Math.round(Math.max(0, Math.min(1, t[0])) * 255);
  }
  PlainDevice.prototype.effects = function (strong, weak, ms) {
    if (this.kind === "hid") return;
    var k = this.kind, big = Math.round(Math.max(0, Math.min(1, strong)) * 255), small = Math.round(Math.max(0, Math.min(1, weak)) * 255), c = this.color || PLAYER_LIGHT[Math.max(0, Math.min(3, this.player | 0))], d, i, tr = this.triggers;
    if (k === "ds4") {
      if (this.usb) { d = []; for (i = 0; i < 31; i++) d.push(0); d[0] = 0x07; d[3] = small; d[4] = big; d[5] = c[0]; d[6] = c[1]; d[7] = c[2]; this.write(0x05, d); }
      else {
        d = []; for (i = 0; i < 78; i++) d.push(0); d[0] = 0x11; d[1] = 0xc4; d[3] = 0x03; d[6] = small; d[7] = big; d[8] = c[0]; d[9] = c[1]; d[10] = c[2]; sonySealed(d); this.write(0x11, d.slice(1));
        if (this.maker === "8bitdo" && !small && !big) { var fast = d.slice(); fast[1] = 0x80; sonySealed(fast); this.write(0x11, fast.slice(1)); }
      }
    } else if (k === "dualsense") {
      if (this.usb) { d = []; for (i = 0; i < 47; i++) d.push(0); d[0] = tr ? 0x0f : 0x03; d[1] = 0x14; d[2] = small; d[3] = big; if (tr) { triggerBytes(d, 10, tr[1]); triggerBytes(d, 21, tr[0]); } d[43] = [0x04, 0x0a, 0x15, 0x1b][Math.max(0, Math.min(3, this.player | 0))]; d[44] = c[0]; d[45] = c[1]; d[46] = c[2]; this.write(0x02, d); }
      else { d = []; for (i = 0; i < 78; i++) d.push(0); d[0] = 0x31; d[1] = 0x02; d[2] = tr ? 0x0f : 0x03; d[3] = 0x14; d[4] = small; d[5] = big; if (tr) { triggerBytes(d, 12, tr[1]); triggerBytes(d, 23, tr[0]); } d[45] = [0x04, 0x0a, 0x15, 0x1b][Math.max(0, Math.min(3, this.player | 0))]; d[46] = c[0]; d[47] = c[1]; d[48] = c[2]; sonySealed(d); this.write(0x31, d.slice(1)); }
    } else if (k === "steam") {
      if (this.model === "2026") { var l = Math.round(big * 257), r = Math.round(small * 257); this.write(0x80, [0, 0, 0, l & 255, l >> 8, 0, r & 255, r >> 8, 0]); }
    } else {
      this.write(0x03, [0x0f, 0, 0, Math.round(big / 2.55), Math.round(small / 2.55), Math.max(1, Math.min(255, Math.round((ms || 0) / 10))), 0, 0]);
    }
  };
  PlainDevice.prototype.trigger = function (right, strength, from) {
    if (this.kind !== "dualsense") return false;
    if (!this.triggers) this.triggers = [[0, 0], [0, 0]];
    this.triggers[right ? 1 : 0] = [Math.max(0, Math.min(1, strength)), Math.max(0, Math.min(1, from))];
    this.effects(0, 0, 0);
    return true;
  };
  PlainDevice.prototype.start = function (player) {
    this.player = player | 0;
    if (this.kind === "ds4" || this.kind === "dualsense") {
      var self = this, set = typeof setTimeout === "function" ? setTimeout : null;
      if (set) this.startTimers.push(set(function () { if (self.open) self.effects(0, 0, 0); }, 120)); else this.effects(0, 0, 0);
    }
  };
  PlainDevice.prototype.light = function (player) { this.player = player | 0; if (this.kind === "ds4" || this.kind === "dualsense") this.effects(0, 0, 0); };
  PlainDevice.prototype.rumble = function (strong, weak, ms) {
    var self = this, steam = this.kind === "steam";
    if (this.rumbleTimer !== null && typeof clearTimeout === "function") { clearTimeout(this.rumbleTimer); clearInterval(this.rumbleTimer); this.rumbleTimer = null; }
    this.effects(strong, weak, ms);
    if (typeof setTimeout !== "function") return;
    if (steam || (this.maker === "8bitdo" && this.kind === "ds4" && !this.usb)) {
      var until = Date.now() + Math.max(20, ms || 200);
      this.rumbleTimer = setInterval(function () {
        if (!self.open || Date.now() >= until) { clearInterval(self.rumbleTimer); self.rumbleTimer = null; if (self.open) self.effects(0, 0, 0); return; }
        self.effects(strong, weak, ms);
      }, steam ? 40 : Math.min(250, Math.max(20, ms || 200)));
    }
    else if (this.kind !== "xbox" && this.kind !== "xboxold") this.rumbleTimer = setTimeout(function () { self.rumbleTimer = null; if (self.open) self.effects(0, 0, 0); }, Math.max(20, ms || 200));
  };
  PlainDevice.prototype.stopRumble = function () {
    if (this.rumbleTimer !== null && typeof clearTimeout === "function") { clearTimeout(this.rumbleTimer); clearInterval(this.rumbleTimer); this.rumbleTimer = null; }
    this.effects(0, 0, 0);
  };
  PlainDevice.prototype.close = function () {
    this.open = false;
    if (typeof clearTimeout === "function") { if (this.rumbleTimer !== null) { clearTimeout(this.rumbleTimer); clearInterval(this.rumbleTimer); } this.startTimers.forEach(function (t) { try { clearTimeout(t); } catch (e) { } }); }
    this.rumbleTimer = null; this.startTimers = [];
  };
  function plainId(d) { return (d.kind === "hid" ? d.hidName : d.maker === "8bitdo" ? "8BitDo Controller (PS4 mode)" : d.kind === "steam" && d.model === "deck" ? "Steam Deck" : PLAIN_NAMES[d.kind]) + " (STANDARD GAMEPAD Vendor: " + hex4(d.vendor) + " Product: " + hex4(d.product) + ")"; }

  function NintendoHub() { this.devices = []; this.pair = true; this.made = Object.create(null); this.next = 100; }
  NintendoHub.prototype.add = function (key, product, send, link, vendor, descriptor, name) {
    var d = this.find(key);
    if (d) return d;
    d = vendor !== undefined && (vendor !== NIN_VENDOR || (descriptor && !NIN_NAMES[product])) ? new PlainDevice(vendor, product, send, descriptor, name) : new NintendoDevice(product, send);
    d.key = key; d.link = link || "direct"; d.index = this.next++;
    this.devices.push(d);
    return d;
  };
  NintendoHub.prototype.find = function (key) { for (var i = 0; i < this.devices.length; i++) if (this.devices[i].key === key) return this.devices[i]; return null; };
  NintendoHub.prototype.remove = function (key) {
    var d = this.find(key);
    if (!d) return;
    d.close();
    this.devices.splice(this.devices.indexOf(d), 1);
  };
  NintendoHub.prototype.clear = function (link) {
    for (var i = this.devices.length - 1; i >= 0; i--) if (!link || this.devices[i].link === link) { this.devices[i].close(); this.devices.splice(i, 1); }
  };
  function setButton(pad, i, on) { var b = pad.buttons[i]; b.pressed = on; b.touched = on; b.value = on ? 1 : 0; }
  function actuator(devs) {
    return {
      type: "dual-rumble",
      playEffect: function (type, o) { o = o || {}; devs.forEach(function (d) { d.rumble(+o.strongMagnitude || 0, +o.weakMagnitude || 0, +o.duration || 200); }); return Promise.resolve("complete"); },
      reset: function () { devs.forEach(function (d) { d.stopRumble(); }); return Promise.resolve("complete"); }
    };
  }
  NintendoHub.prototype.padFor = function (name, id, index, devs) {
    var p = this.made[name];
    if (!p || p.id !== id) { p = this.made[name] = blankPad(id, index); p.vibrationActuator = actuator(devs); p.devices = devs; p.link = devs[0].link; }
    return p;
  };
  NintendoHub.prototype.pads = function (settle) {
    var out = [], L = null, R = null, i, d, self = this;
    var live = this.devices.filter(function (x) { return x.open && x.reports > 0; });
    var half = function (side, gen2) { for (var k = 0; k < live.length; k++) { var x = live[k]; if (!x.kind && x.side === side && (gen2 === undefined || !!x.gen2 === gen2)) return x; } return null; };
    if (this.pair) { L = half("L", true); R = half("R", true); if (!(L && R)) { L = half("L", false); R = half("R", false); } if (!(L && R)) { L = half("L"); R = half("R"); } }
    if (!(L && R)) { L = null; R = null; }
    var fill = function (p, r, s, l, st, sideways, g) {
      if (sideways === "L") {
        setButton(p, 0, !!(l & 0x08)); setButton(p, 1, !!(l & 0x01)); setButton(p, 2, !!(l & 0x02)); setButton(p, 3, !!(l & 0x04));
        setButton(p, 4, !!(l & 0x20)); setButton(p, 5, !!(l & 0x10)); setButton(p, 6, !!(l & 0x40)); setButton(p, 7, !!(l & 0x80));
        setButton(p, 8, !!(s & 0x20)); setButton(p, 9, !!(s & 0x01)); setButton(p, 10, !!(s & 0x08));
        p.axes[0] = -st[1]; p.axes[1] = -st[0];
      } else if (sideways === "R") {
        setButton(p, 0, !!(r & 0x08)); setButton(p, 1, !!(r & 0x02)); setButton(p, 2, !!(r & 0x04)); setButton(p, 3, !!(r & 0x01));
        setButton(p, 4, !!(r & 0x20)); setButton(p, 5, !!(r & 0x10)); setButton(p, 6, !!(r & 0x40)); setButton(p, 7, !!(r & 0x80));
        setButton(p, 8, !!(s & 0x10)); setButton(p, 9, !!(s & 0x02)); setButton(p, 10, !!(s & 0x04));
        p.axes[0] = st[3]; p.axes[1] = st[2];
      } else {
        setButton(p, 0, !!(r & 0x04)); setButton(p, 1, !!(r & 0x08)); setButton(p, 2, !!(r & 0x01)); setButton(p, 3, !!(r & 0x02));
        setButton(p, 4, !!(l & 0x40)); setButton(p, 5, !!(r & 0x40)); setButton(p, 6, !!(l & 0x80)); setButton(p, 7, !!(r & 0x80));
        setButton(p, 8, !!(s & 0x01)); setButton(p, 9, !!(s & 0x02)); setButton(p, 10, !!(s & 0x08)); setButton(p, 11, !!(s & 0x04));
        setButton(p, 12, !!(l & 0x02)); setButton(p, 13, !!(l & 0x01)); setButton(p, 14, !!(l & 0x08)); setButton(p, 15, !!(l & 0x04));
        setButton(p, 16, !!(s & 0x10)); setButton(p, 17, !!(s & 0x20));
        setButton(p, B_CHAT, !!(s & 0x40)); setButton(p, B_P1, !!(g & 0x02)); setButton(p, B_P2, !!(g & 0x01));
        p.axes[0] = st[0]; p.axes[1] = -st[1]; p.axes[2] = st[2]; p.axes[3] = -st[3];
      }
      p.timestamp++;
    };
    var eat = function (x) { var v = [x.r | x.lr, x.s | x.ls, x.l | x.ll, (x.g || 0) | (x.lg || 0)]; if (settle) { x.lr = 0; x.ls = 0; x.ll = 0; x.lg = 0; } return v; };
    if (L && R) {
      var a = eat(L), b = eat(R), p2 = this.padFor("pair", ninId(0x200e, L.gen2 && R.gen2 ? "Joy-Con 2 L+R" : null), Math.min(L.index, R.index), [L, R]);
      fill(p2, b[0], a[1] | b[1], a[2], [L.sticks[0], L.sticks[1], R.sticks[2], R.sticks[3]], null);
      p2.motion = R.motion || L.motion; p2.battery = L.battery || R.battery; p2.link = L.link; p2.every = Math.max(L.every || 0, R.every || 0);
      out.push(p2);
    }
    for (i = 0; i < live.length; i++) {
      d = live[i];
      if (d === L || d === R) continue;
      if (d.kind) {
        var q = self.padFor("d" + d.index, plainId(d), d.index, [d]);
        for (var bi = 0; bi < BUTTONS.length; bi++) { var bv = d.latch[bi] > d.b[bi] ? d.latch[bi] : d.b[bi]; if (settle) d.latch[bi] = 0; var qb = q.buttons[bi]; qb.value = bv; qb.pressed = bv > 0.5; qb.touched = bv > 0; }
        q.axes[0] = d.sticks[0]; q.axes[1] = d.sticks[1]; q.axes[2] = d.sticks[2]; q.axes[3] = d.sticks[3];
        q.timestamp++; q.motion = d.motion; q.battery = d.battery; q.link = d.link; q.every = d.every || 0; q.touches = d.touches;
        out.push(q);
        continue;
      }
      var v = eat(d), p = self.padFor("d" + d.index, ninId(d.product), d.index, [d]);
      fill(p, v[0], v[1], v[2], d.sticks, d.side, v[3]);
      if (d.trig) for (var ti = 0; ti < 2; ti++) { var tb = p.buttons[6 + ti], tv = Math.max(tb.value, d.trig[ti]); tb.value = tv; tb.pressed = tv > 0.5; tb.touched = tv > 0; }
      p.motion = d.motion; p.battery = d.battery; p.link = d.link; p.every = d.every || 0;
      out.push(p);
    }
    return out;
  };
  NintendoHub.prototype.covers = function (info) {
    if (!info) return false;
    var i, d;
    if (info.vendor !== "057e") {
      for (i = 0; i < this.devices.length; i++) { d = this.devices[i]; if (d.kind && d.open && d.reports > 0 && hex4(d.vendor) === info.vendor && (d.kind === "steam" || hex4(d.product) === info.product)) return true; }
      return false;
    }
    for (i = 0; i < this.devices.length; i++) {
      d = this.devices[i];
      if (d.kind || !d.open || d.reports === 0) continue;
      if (hex4(d.product) === info.product) return true;
      if (d.side && (info.product === "200e" || info.product === "2008")) return true;
    }
    return false;
  };

  function standIn(p) { return !!p && typeof p.id === "string" && /GamePad-\d+/.test(p.id) && /0?45e/i.test(p.id) && /0?28e/i.test(p.id); }
  function empty(p) { return !!p && p.buttons && p.axes && p.buttons.length === 0 && p.axes.length === 0; }
  var TWIN_IDS = {};
  function twinIds(hub) {
    var seen = {}, i, d, k;
    TWIN_IDS = {};
    for (i = 0; hub && i < hub.devices.length; i++) { d = hub.devices[i]; if (d.sysName) { k = d.sysName.toLowerCase(); seen[k] = (seen[k] || 0) + 1; TWIN_IDS[k] = [hex4(d.vendor !== undefined ? d.vendor : NIN_VENDOR), hex4(d.product)]; } }
    for (k in seen) if (seen[k] > 1) delete TWIN_IDS[k];
  }
  function macTwin(p) { return !!p && typeof p.id === "string" && (/^[^()]+\(STANDARD GAMEPAD\)\s*$/.test(p.id) || /^.+ (Extended|Micro) Gamepad\s*$/i.test(p.id)); }
  function sameName(anon, named) { return anon === named || (anon === "wireless controller" && named.indexOf("wireless controller") >= 0); }
  function dropTwins(list, claims) {
    var out = [], i, k, p, name, found;
    if (!claims.length) return list;
    for (i = 0; i < list.length; i++) {
      p = list[i];
      if (macTwin(p)) {
        name = parseId(p.id).name.toLowerCase();
        found = -1;
        for (k = 0; k < claims.length; k++) if (sameName(name, claims[k])) { found = k; break; }
        if (found >= 0) { claims.splice(found, 1); continue; }
      }
      out.push(p);
    }
    return out;
  }
  function namedClaims(list, hub) {
    var claims = [], i, info;
    for (i = 0; list && i < list.length; i++) {
      if (!list[i] || empty(list[i])) continue;
      info = parseId(list[i].id);
      if (info.vendor && !(hub && hub.covers(identify(list[i].id)))) claims.push(info.name.toLowerCase());
    }
    return claims;
  }
  function mergeDirect(hub, list, settle, pair) {
    var i, p, mine = null;
    twinIds(hub);
    if (hub.devices.length) { hub.pair = pair !== false; mine = hub.pads(settle); if (!mine.length) mine = null; }
    if (!mine) {
      var kept = [];
      for (i = 0; list && i < list.length; i++) if (list[i] && !empty(list[i])) kept.push(list[i]);
      if (!list) return list;
      kept = dropTwins(kept, namedClaims(kept, null));
      return kept.length === list.length ? list : kept;
    }
    var claims = namedClaims(list, hub), d;
    for (i = 0; i < hub.devices.length; i++) {
      d = hub.devices[i];
      if (d.open && d.reports > 0) claims.push((d.kind === "hid" ? d.hidName : d.kind ? PLAIN_NAMES[d.kind] || "" : d.side === "L" ? "joy-con (l)" : d.side === "R" ? "joy-con (r)" : "pro controller").toLowerCase());
    }
    list = list ? dropTwins(list, claims) : list;
    var out = mine.slice(), twins = 0;
    for (i = 0; i < hub.devices.length; i++) if (!hub.devices[i].kind && hub.devices[i].open && hub.devices[i].reports > 0) twins++;
    for (i = 0; list && i < list.length; i++) {
      p = list[i];
      if (!p || empty(p) || hub.covers(identify(p.id))) continue;
      if (twins > 0 && standIn(p)) { twins--; continue; }
      out.push(p);
    }
    return out;
  }

  function install(eng, api, lib) {
    var B = eng.builtins, ng = api.nativeGlobal;
    function fail(msg) { throw new TiberError(msg); }

    var MAX = 16;
    var PRESS = 0.2, RELEASE = 0.12, TRIGGER = 0.12, TRIGGER_OFF = 0.07;
    var STICK = 0.2, STICK_OFF = 0.12;
    var pressAt = PRESS, stickAt = STICK, defaultCurve = 1, LET_GO = 0.6;
    function clampAt(v, d) { return Math.max(0.02, Math.min(0.95, num(v, d))); }
    var PRESS_WORDS = { instant: 0.05, light: 0.1, normal: 0.2, firm: 0.4, hard: 0.6 };
    var REST_WORDS = { none: 0, tiny: 0.05, small: 0.1, normal: 0.15, wide: 0.25, widest: 0.35 };
    var CURVE_WORDS = { quick: 0.7, straight: 1, linear: 1, fine: 1.5, aim: 1.5, finer: 2, precise: 2 };
    function feelValue(v, words, what, auto) {
      if (typeof v !== "string") return v;
      var w = v.toLowerCase().replace(/\s+/g, "");
      if (auto && w === "auto") return "auto";
      if (words[w] !== undefined) return words[w];
      fail(what + " is a number, or one of " + Object.keys(words).concat(auto ? ["auto"] : []).map(function (x) { return "\"" + x + "\""; }).join(", ") + ": \"" + v + "\" is none of them");
    }
    function pressSetting(v) { v = feelValue(v, PRESS_WORDS, "A threshold", true); return v === "auto" ? "auto" : clampAt(v, PRESS); }
    function restSetting(v, d) { v = feelValue(v, REST_WORDS, "A deadzone", true); return v === "auto" ? "auto" : Math.max(0, Math.min(0.9, num(v, d))); }
    function curveSetting(v) { v = feelValue(v, CURVE_WORDS, "A curve", false); return Math.max(0.25, Math.min(4, num(v, 1))); }
    function pressOf(s) {
      var set = s.press === null ? pressAt : s.press;
      if (set !== "auto") return set;
      if (tickNow - s.joinTick < 30) return 0.3;
      return Math.max(0.05, Math.min(0.45, s.restBtn + 0.06));
    }
    var UA = typeof navigator !== "undefined" && navigator && navigator.userAgent ? String(navigator.userAgent) : "";
    var AXES_BY_USAGE = /Chrome|Chromium|Edg\//.test(UA) && !/Firefox/.test(UA);
    var slots = [];
    var learned = null;
    var setup = null;
    var defaultDeadzone = 0.15;
    var lastPadTick = -1, lastKeyTick = 0, activeSlot = -1;

    function learnedLayouts() {
      if (learned) return learned;
      learned = {};
      try { var raw = eng.storage.getItem(STORE_KEY); if (raw) learned = typeof raw === "string" ? JSON.parse(raw) : raw; } catch (e) { learned = {}; }
      return learned;
    }
    function keepLearned() { try { eng.storage.setItem(STORE_KEY, JSON.stringify(learned || {})); } catch (e) { } }

    function readRaw() {
      var io = api.io, list = null;
      if (io && typeof io.getGamepads === "function") list = io.getGamepads() || [];
      else if (typeof navigator !== "undefined" && navigator && typeof navigator.getGamepads === "function") {
        try { list = navigator.getGamepads() || []; } catch (e) { list = []; }
      }
      return withDirect(list, true);
    }
    var hub = new NintendoHub(), hidApi = null, hidOpen = [], wantPicker = false, bridge = null, bridgeTries = 0, directTold = false;
    function withDirect(list, settle) { return mergeDirect(hub, list, settle, pairJoycons); }
    function playerOf(dev) {
      for (var i = 0; i < slots.length; i++) { var p = slots[i].pad; if (slots[i].connected && p && p.devices && p.devices.indexOf(dev) !== -1) return i; }
      return hub.devices.indexOf(dev);
    }
    function openHid(d) {
      if (!d || (d.vendorId !== NIN_VENDOR && !plainKind(d.vendorId, d.productId)) || d.vendorId === MS_VENDOR || hidOpen.indexOf(d) !== -1) return;
      hidOpen.push(d);
      var go = function () {
        var dev = hub.add(d, d.productId, function (id, bytes) { return d.sendReport(id, new Uint8Array(bytes)); }, "webhid", d.vendorId);
        d.addEventListener("inputreport", function (e) { var v = e.data; dev.report(e.reportId, new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); });
        dev.start(playerOf(dev));
      };
      try { var p = d.opened ? null : d.open(); if (p && typeof p.then === "function") p.then(go, function () { hidOpen.splice(hidOpen.indexOf(d), 1); }); else go(); } catch (e) { }
    }
    function closeHid(d) {
      var i = hidOpen.indexOf(d);
      if (i !== -1) hidOpen.splice(i, 1);
      hub.remove(d);
    }
    function askPicker() {
      if (!hidApi || typeof hidApi.requestDevice !== "function") return false;
      wantPicker = false;
      try { hidApi.requestDevice({ filters: [{ vendorId: NIN_VENDOR }, { vendorId: SONY_VENDOR }, { vendorId: VALVE_VENDOR }] }).then(function (list) { (list || []).forEach(openHid); }, function () { }); } catch (e) { return false; }
      return true;
    }
    function startDirect() {
      var io = api.io;
      if (io && typeof io.getGamepads === "function" && io.hid === undefined && io.hidBridge === undefined) return;
      var hid = io && io.hid !== undefined ? io.hid : (typeof navigator !== "undefined" && navigator ? navigator.hid : null);
      if (hid && typeof hid.getDevices === "function") {
        hidApi = hid;
        try { hid.getDevices().then(function (list) { (list || []).forEach(openHid); }, function () { }); } catch (e) { }
        try {
          hid.addEventListener("connect", function (e) { openHid(e.device); });
          hid.addEventListener("disconnect", function (e) { closeHid(e.device); });
        } catch (e) { }
        try {
          var doc = io && io.document !== undefined ? io.document : (typeof document !== "undefined" ? document : null);
          var onGesture = function (e) {
            var isKey = e && e.type === "keydown", k = isKey && e.key ? String(e.key).toLowerCase() : "";
            if (wantPicker || (isKey && setupKey && k === setupKey && !anyConnected())) askPicker();
          };
          if (doc && doc.addEventListener) { doc.addEventListener("keydown", onGesture, true); doc.addEventListener("pointerdown", onGesture, true); }
        } catch (e) { }
      }
      startBridge();
    }
    function anyConnected() { for (var i = 0; i < slots.length; i++) if (slots[i].connected && slots[i].moved) return true; return false; }
    function startBridge() {
      var io = api.io, make = io && io.hidBridge !== undefined ? io.hidBridge : null;
      if (!make) {
        if (typeof window === "undefined" || !window.ms_hid_bridge || typeof WebSocket === "undefined" || typeof location === "undefined") return;
        make = function () { var w = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/hidbridge"); w.binaryType = "arraybuffer"; return w; };
      }
      var ws;
      try { ws = make(); } catch (e) { return; }
      if (!ws) return;
      bridge = ws;
      ws.onopen = function () { bridgeTries = 0; };
      ws.onmessage = function (e) {
        var data = e.data;
        if (typeof data === "string") {
          var m = null;
          try { m = JSON.parse(data); } catch (x) { return; }
          if (!m) return;
          if (m.type === "add" && (m.vendor === NIN_VENDOR || plainKind(m.vendor, m.product) || m.descriptor)) {
            var n = m.n, dev = hub.add("bridge" + n, m.product, function (id, bytes) { if (ws.readyState === 1) ws.send(new Uint8Array([n, id].concat(bytes))); }, "bridge", m.vendor, m.descriptor, m.name);
            if (m.transport === "usb") dev.usb = true;
            if (m.maker) dev.maker = m.maker;
            if (m.name) dev.sysName = String(m.name);
            dev.start(playerOf(dev));
          } else if (m.type === "remove") hub.remove("bridge" + m.n);
          return;
        }
        var bytes = new Uint8Array(data);
        if (bytes.length < 3) return;
        var d = hub.find("bridge" + bytes[0]);
        if (d) d.report(bytes[1], bytes.subarray(2));
      };
      ws.onclose = function () {
        hub.clear("bridge");
        if (bridge === ws) bridge = null;
        if (bridgeTries++ < 5 && typeof setTimeout === "function" && !eng.silent) setTimeout(function () { if (!bridge) startBridge(); }, 3000);
      };
      ws.onerror = function () { };
    }

    function newStickLearn() { return { last: 0, still: 0, rest: 0, reach: 0, learned: false, cx: 0, cy: 0, wobble: 0, centered: false, avg: -1, ax: 0, ay: 0 }; }
    function learnStick(L, mag, x, y, idle) {
      if (L.avg < 0) { L.avg = mag; L.ax = x; L.ay = y; }
      var near = Math.abs(mag - L.avg) < 0.05 && Math.abs(x - L.ax) < 0.06 && Math.abs(y - L.ay) < 0.06;
      L.still = mag < 0.35 && near ? L.still + 1 : 0;
      L.avg += (mag - L.avg) * 0.1; L.ax += (x - L.ax) * 0.1; L.ay += (y - L.ay) * 0.1;
      L.last = mag;
      if (L.still >= 20) { L.rest = Math.max(L.rest * 0.9995, mag); L.learned = true; }
      if (mag > L.reach) L.reach = Math.min(1.5, mag);
      if (idle >= 120 && L.still >= 120 && mag < 0.32) {
        if (!L.centered && L.cx === 0 && L.cy === 0) { L.cx = L.ax; L.cy = L.ay; }
        L.cx += (x - L.cx) * 0.02; L.cy += (y - L.cy) * 0.02;
        L.wobble = Math.max(L.wobble * 0.999, Math.sqrt((x - L.cx) * (x - L.cx) + (y - L.cy) * (y - L.cy)));
        if (L.still >= 180) L.centered = true;
      }
    }
    function newSlot(n) {
      return { n: n, id: null, index: -1, connected: false, info: identify(""), pad: null, cur: Object.create(null), prev: Object.create(null), down: Object.create(null), was: Object.create(null), sd: [0, 0, 0, 0, 0, 0, 0, 0], latch: null, axes: { leftX: 0, leftY: 0, rightX: 0, rightY: 0, lt: 0, rt: 0 }, deadzone: null, layout: null, last: null, lastTick: -1, seen: 0, joinTick: 0, moved: false, told: false, press: null, stick: null, th: null, curve: null, ticks: Object.create(null), lastHeld: Object.create(null), sinceHit: Object.create(null), prevHit: Object.create(null), rawAxes: [0, 0, 0, 0], restBtn: 0, sticks: [newStickLearn(), newStickLearn()] };
    }
    function slotHeld(p) {
      for (var i = 0; i < slots.length; i++) {
        var s = slots[i];
        if (!(s.connected && s.index === p.index && s.id === p.id)) continue;
        if (s.info && !s.info.vendor && macTwin(p) && TWIN_IDS[parseId(p.id).name.toLowerCase()]) s.info = identify(p.id);
        return s;
      }
      return null;
    }
    function slotFor(p) {
      var i, s = slotHeld(p);
      if (s) return s;
      var pick = null;
      for (i = 0; i < slots.length && !pick; i++) if (!slots[i].connected && slots[i].id === p.id) pick = slots[i];
      for (i = 0; i < slots.length && !pick; i++) if (!slots[i].connected) pick = slots[i];
      if (!pick) {
        if (slots.length >= MAX) return null;
        pick = newSlot(slots.length);
        slots.push(pick);
      }
      pick.id = p.id;
      pick.index = p.index;
      pick.connected = true;
      pick.every = 0; pick.at = 0; pick.stamp = -1;
      pick.info = identify(p.id);
      pick.raw = p.mapping !== "standard" ? rawLayoutFor(p, pick.info) : null;
      pick.known = !pick.raw && p.mapping !== "standard" ? rawKnown(pick.info.vendor, pick.info.product, pick.info.name) : null;
      pick.layout = !pick.raw && !pick.known && p.mapping !== "standard" ? learnedLayouts()[p.id] || null : null;
      pick.guessed = !pick.layout && !pick.raw && !pick.known && p.mapping !== "standard";
      pick.hatAxis = -1;
      pick.cur = Object.create(null);
      pick.prev = Object.create(null);
      pick.down = Object.create(null);
      pick.was = Object.create(null);
      pick.sd = [0, 0, 0, 0, 0, 0, 0, 0];
      pick.latch = null;
      pick.ticks = Object.create(null); pick.lastHeld = Object.create(null); pick.sinceHit = Object.create(null); pick.prevHit = Object.create(null);
      pick.restBtn = 0; pick.sticks = [newStickLearn(), newStickLearn()];
      pick.joinedNow = true;
      pick.joinTick = tickNow;
      pick.moved = false;
      pick.told = false;
      return pick;
    }

    function rawLayoutFor(p, info) {
      if (p.mapping === "joycon-pair") return "pair";
      if (info.vendor !== "057e" && info.kind !== "nintendo") return null;
      if (info.joycon === "L") return RAW_JCL;
      if (info.joycon === "R") return RAW_JCR;
      if (/pro controller/i.test(info.name)) return RAW_PRO;
      return null;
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
    function buttonsFrom(cur, p, map) { for (var k in map) cur[k] = Math.max(num(cur[k]), rawButton(p, map[k])); }
    function readRawLayout(s, p, R, cur) {
      if (R === "pair") {
        buttonsFrom(cur, p.L, RAW_JCL.upright);
        buttonsFrom(cur, p.R, RAW_JCR.upright);
        var hl = hatFrom(s.pairL || (s.pairL = { hatAxis: -1 }), p.L), hr = hatFrom(s.pairR || (s.pairR = { hatAxis: -1 }), p.R);
        return [hl ? hl[0] : 0, hl ? hl[1] : 0, hr ? hr[0] : 0, hr ? hr[1] : 0];
      }
      if (R === RAW_PRO) {
        buttonsFrom(cur, p, R.buttons);
        var h = hatFrom(s, p), ax = p.axes || [];
        if (h) { cur.dpadUp = h[1] > 0 ? 1 : 0; cur.dpadDown = h[1] < 0 ? 1 : 0; cur.dpadLeft = h[0] < 0 ? 1 : 0; cur.dpadRight = h[0] > 0 ? 1 : 0; }
        else if (s.hatAxis < 0 && ax.length <= 4 && p.buttons && p.buttons.length >= 20) dpadButtons(cur, p, 16);
        var hi = s.hatAxis;
        var pick = function (i) { return i === hi ? 0 : num(ax[i]); };
        return [pick(0), -pick(1), pick(2), -pick(3)];
      }
      buttonsFrom(cur, p, R.sideways);
      var hs = hatFrom(s, p);
      if (!hs) return [0, 0, 0, 0];
      return R.turn > 0 ? [-hs[1], hs[0], 0, 0] : [hs[1], -hs[0], 0, 0];
    }
    function dpadButtons(cur, p, at) {
      cur.dpadUp = Math.max(num(cur.dpadUp), rawButton(p, at)); cur.dpadDown = Math.max(num(cur.dpadDown), rawButton(p, at + 1));
      cur.dpadLeft = Math.max(num(cur.dpadLeft), rawButton(p, at + 2)); cur.dpadRight = Math.max(num(cur.dpadRight), rawButton(p, at + 3));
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
        if (hat < 0) { for (i = 0; i < ax.length; i++) if (Math.abs(num(ax[i])) > 1.05) { hat = s.hatAxis = i; break; } }
        if (hat < 0 && AXES_BY_USAGE && ax.length > 9) hat = 9;
        if (hat >= 0) {
          var h = hatOf(num(ax[hat]));
          if (h) { cur.dpadUp = h[1] > 0 ? 1 : 0; cur.dpadDown = h[1] < 0 ? 1 : 0; cur.dpadLeft = h[0] < 0 ? 1 : 0; cur.dpadRight = h[0] > 0 ? 1 : 0; }
        } else if (p.buttons && p.buttons.length >= R.n + 4) dpadButtons(cur, p, R.n);
        else if (!AXES_BY_USAGE && ax.length >= R.axes.length + 2) {
          var hx = num(ax[ax.length - 2]), hy = num(ax[ax.length - 1]);
          cur.dpadLeft = hx < -0.5 ? 1 : 0; cur.dpadRight = hx > 0.5 ? 1 : 0; cur.dpadUp = hy < -0.5 ? 1 : 0; cur.dpadDown = hy > 0.5 ? 1 : 0;
        }
      }
      return [at(R.lx), -at(R.ly), at(R.rx), -at(R.ry)];
    }
    var pairJoycons = true;
    function pairUp(raw) {
      if (!pairJoycons) return raw;
      var L = null, R = null;
      for (var i = 0; i < raw.length; i++) {
        var p = raw[i];
        if (!p || p.connected === false || p.mapping === "standard" || learnedLayouts()[p.id]) continue;
        var info = identify(p.id);
        if (info.joycon === "L" && !L) L = p;
        else if (info.joycon === "R" && !R) R = p;
      }
      if (!L || !R) return raw;
      var both = { id: "Joy-Con pair (" + L.id + " + " + R.id + ")", index: L.index, mapping: "joycon-pair", connected: true, L: L, R: R, buttons: [], axes: [], vibrationActuator: L.vibrationActuator || R.vibrationActuator };
      var out = [both];
      for (var j = 0; j < raw.length; j++) if (raw[j] !== L && raw[j] !== R) out.push(raw[j]);
      return out;
    }

    function rawButton(p, i) {
      var b = p.buttons && p.buttons[i];
      if (!b) return 0;
      if (typeof b !== "object") return num(b);
      var v = num(b.value);
      return b.pressed ? Math.max(v, 0.5) : v;
    }
    function fromAxis(p, m) {
      var raw = num(p.axes && p.axes[m.a]);
      if (Math.abs(num(m.v)) >= 0.9) {
        var span = num(m.v) - num(m.rest);
        return span === 0 ? 0 : Math.max(0, Math.min(1, (raw - num(m.rest)) / span));
      }
      return Math.abs(raw - num(m.v)) < 0.12 ? 1 : 0;
    }
    function learnedButton(p, m) { return !m ? 0 : m.b !== undefined ? rawButton(p, m.b) : fromAxis(p, m); }
    function learnedAxis(p, m) { return !m ? 0 : Math.max(-1, Math.min(1, num(p.axes && p.axes[m.a]) * (m.s || 1))); }

    function restOf(s, which) {
      var set = s.deadzone === null ? defaultDeadzone : s.deadzone;
      if (set !== "auto") return [set, 0];
      var L = s.sticks[which];
      var dz = L.learned ? Math.max(0.04, Math.min(0.3, L.rest * 1.25 + 0.03)) : 0.1;
      var outer = L.reach > 0.7 && L.reach < 0.985 ? Math.min(0.1, 1 - L.reach) : 0;
      return [dz, outer];
    }
    function deadzoned(s, x, y, which) {
      var mag = Math.sqrt(x * x + y * y), shift = 0, ro, dz;
      if (which !== undefined) {
        var L = s.sticks[which];
        learnStick(L, mag, x, y, s.idle || 0);
        shift = L.centered ? Math.sqrt(L.cx * L.cx + L.cy * L.cy) : 0;
        if (shift > 0.05) { x -= L.cx; y -= L.cy; mag = Math.sqrt(x * x + y * y); } else shift = 0;
      }
      ro = restOf(s, which || 0); dz = ro[0];
      if (shift) { dz = Math.max(dz, Math.min(0.3, s.sticks[which].wobble * 1.3 + 0.03)); ro = [dz, Math.max(ro[1], Math.min(0.3, shift))]; }
      if (mag <= dz || mag === 0) return [0, 0];
      var far = Math.min(1, (mag - dz) / (1 - dz - ro[1])), cv = s.curve === null ? defaultCurve : s.curve;
      if (cv !== 1) far = Math.pow(far, cv);
      var k = far / mag;
      return [Math.round(x * k * 1000) / 1000, Math.round(y * k * 1000) / 1000];
    }

    function mapPad(s, p, cur) {
      var L = s.layout, i;
      for (i = 0; i < BUTTONS.length; i++) cur[BUTTONS[i]] = 0;
      if (L) {
        for (i = 0; i < BUTTONS.length; i++) if (L[BUTTONS[i]]) cur[BUTTONS[i]] = learnedButton(p, L[BUTTONS[i]]);
        return [learnedAxis(p, L.leftX), learnedAxis(p, L.leftY), learnedAxis(p, L.rightX), learnedAxis(p, L.rightY)];
      }
      if (s.raw) return readRawLayout(s, p, s.raw, cur);
      if (s.known) return readKnown(s, p, s.known, cur);
      for (i = 0; i < STD.length; i++) cur[STD[i]] = rawButton(p, i);
      if (s.info.joycon && p.buttons && p.buttons.length > 18) { cur.sl = rawButton(p, 18); cur.sr = rawButton(p, 19); }
      if (p.direct && p.buttons.length > 20) for (i = 20; i < BUTTONS.length; i++) cur[BUTTONS[i]] = rawButton(p, i);
      var ax = p.axes || [];
      return [num(ax[0]), -num(ax[1]), num(ax[2]), -num(ax[3])];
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
    function readPad(s, p) {
      s.pad = p;
      if (!s.moved && anyInput(p)) s.moved = true;
      var prev = s.prev; s.prev = s.cur; s.cur = prev;
      var cur = s.cur, i;
      var st4 = mapPad(s, p, cur), lx = st4[0], ly = st4[1], rx = st4[2], ry = st4[3];
      var la = s.latch;
      if (la) { for (var lk in la) if (la[lk] > num(cur[lk])) cur[lk] = la[lk]; s.latch = null; }
      var ra = s.rawAxes; ra[0] = lx; ra[1] = ly; ra[2] = rx; ra[3] = ry;
      var idle = true;
      for (i = 0; i < 18 && idle; i++) if (num(cur[BUTTONS[i]]) > 0.3) idle = false;
      s.idle = idle ? (s.idle || 0) + 1 : 0;
      var l = deadzoned(s, lx, ly, 0), r = deadzoned(s, rx, ry, 1);
      s.axes.leftX = l[0]; s.axes.leftY = l[1]; s.axes.rightX = r[0]; s.axes.rightY = r[1];
      s.axes.lt = cur.lt; s.axes.rt = cur.rt;
      if (setup && setup.slot === s) { for (i = 0; i < BUTTONS.length; i++) cur[BUTTONS[i]] = 0; s.axes.leftX = s.axes.leftY = s.axes.rightX = s.axes.rightY = s.axes.lt = s.axes.rt = 0; }
      derive(s);
    }
    function derive(s) {
      var c = s.cur, a = s.axes, w = s.down, d = s.was, sd = s.sd, i, k;
      s.was = w; s.down = d;
      var on = pressOf(s), off = on * LET_GO, th = s.th, used = false, rest = 0;
      if (on === PRESS) off = RELEASE;
      for (i = 0; i < BUTTONS.length; i++) {
        k = BUTTONS[i];
        var v = num(c[k]), a1 = on, a0 = off;
        if (th !== null && th[k] !== undefined) { if (th[k] === "auto") { a1 = on; a0 = off; } else { a1 = th[k][0]; a0 = th[k][1]; } }
        else if (on === PRESS && (k === "lt" || k === "rt")) { a1 = TRIGGER; a0 = TRIGGER_OFF; }
        d[k] = (w[k] === 1 ? v > a0 : v > a1) ? 1 : 0;
        if (d[k] !== 1 && v < 0.5 && v > rest) rest = v;
        if (d[k] === 1 && w[k] !== 1) { s.last = k; s.lastTick = tickNow; used = true; }
      }
      s.restBtn = Math.max(s.restBtn * 0.9995, rest);
      var son = s.stick === null ? stickAt : s.stick, soff = son === STICK ? STICK_OFF : son * LET_GO;
      sd[0] = a.leftY > (sd[0] ? soff : son) ? 1 : 0;
      sd[1] = a.leftY < -(sd[1] ? soff : son) ? 1 : 0;
      sd[2] = a.leftX < -(sd[2] ? soff : son) ? 1 : 0;
      sd[3] = a.leftX > (sd[3] ? soff : son) ? 1 : 0;
      sd[4] = a.rightY > (sd[4] ? soff : son) ? 1 : 0;
      sd[5] = a.rightY < -(sd[5] ? soff : son) ? 1 : 0;
      sd[6] = a.rightX < -(sd[6] ? soff : son) ? 1 : 0;
      sd[7] = a.rightX > (sd[7] ? soff : son) ? 1 : 0;
      c.up = d.up = d.dpadUp === 1 || sd[0] === 1 ? 1 : 0;
      c.down = d.down = d.dpadDown === 1 || sd[1] === 1 ? 1 : 0;
      c.left = d.left = d.dpadLeft === 1 || sd[2] === 1 ? 1 : 0;
      c.right = d.right = d.dpadRight === 1 || sd[3] === 1 ? 1 : 0;
      for (i = 0; i < 8; i++) d[STICK_DIRS[i]] = sd[i];
      var t = s.ticks, lh = s.lastHeld, sh = s.sinceHit, ph = s.prevHit;
      for (i = 0; i < TIMED.length; i++) {
        k = TIMED[i];
        if (d[k] === 1) {
          if (w[k] !== 1) { ph[k] = sh[k] === undefined ? 1000000 : sh[k] + 1; sh[k] = 0; t[k] = 1; }
          else { t[k] = (t[k] || 0) + 1; sh[k] = (sh[k] || 0) + 1; }
        } else {
          if (w[k] === 1) lh[k] = t[k] || 0;
          t[k] = 0;
          if (sh[k] !== undefined) sh[k]++;
        }
      }
      if (used || sd[0] || sd[1] || sd[2] || sd[3] || sd[4] || sd[5] || sd[6] || sd[7]) { lastPadTick = tickNow; activeSlot = s.n; }
    }

    var STATUS_NAMES = { A: "south", B: "east", X: "west", Y: "north", LB: "lb", RB: "rb", LT: "lt", RT: "rt", VIEW: "select", MENU: "start", LS: "ls", RS: "rs", DPAD_UP: "dpadUp", DPAD_DOWN: "dpadDown", DPAD_LEFT: "dpadLeft", DPAD_RIGHT: "dpadRight" };
    function pollStatus() {
      var g = ng && ng.gamepad;
      for (var i = 0; i < 4; i++) {
        var st = g && g[i] && typeof g[i] === "object" ? g[i] : null;
        var s = slots[i];
        if (s && s.recorded) continue;
        if (!st) { if (s && s.connected) lost(s); continue; }
        if (!s) { while (slots.length <= i) slots.push(newSlot(slots.length)); s = slots[i]; }
        if (!s.connected) { s.connected = true; s.id = "microStudio gamepad " + i; s.index = i; s.info = identify(""); s.joinedNow = true; }
        var prev = s.prev; s.prev = s.cur; s.cur = prev;
        for (var k = 0; k < BUTTONS.length; k++) s.cur[BUTTONS[k]] = 0;
        Object.keys(STATUS_NAMES).forEach(function (n) { if (st[n] !== undefined) s.cur[STATUS_NAMES[n]] = num(st[n]); });
        var la = num(st.LEFT_STICK_ANGLE) / 180 * Math.PI, lm = num(st.LEFT_STICK_AMOUNT), ra = num(st.RIGHT_STICK_ANGLE) / 180 * Math.PI, rm = num(st.RIGHT_STICK_AMOUNT);
        var l = deadzoned(s, Math.cos(la) * lm, Math.sin(la) * lm), r = deadzoned(s, Math.cos(ra) * rm, Math.sin(ra) * rm);
        s.axes.leftX = l[0]; s.axes.leftY = l[1]; s.axes.rightX = r[0]; s.axes.rightY = r[1];
        s.axes.lt = s.cur.lt; s.axes.rt = s.cur.rt;
        derive(s);
      }
    }

    var tickNow = 0, lastRaw = [];
    function lost(s) {
      s.connected = false;
      s.pad = null;
      for (var k in s.cur) s.cur[k] = 0;
      for (var dk in s.down) s.down[dk] = 0;
      s.sd = [0, 0, 0, 0, 0, 0, 0, 0]; s.latch = null;
      for (var a in s.axes) s.axes[a] = 0;
      for (var tk in s.ticks) s.ticks[tk] = 0;
      s.rawAxes = [0, 0, 0, 0];
      if (setup && setup.slot === s) setup = null;
      announce("controllerDisconnected", s);
    }
    function announce(event, s) {
      if (eng.silent || !B.trigger) return;
      try { B.trigger(null, event, padObject(s.n)); } catch (e) { eng.logError(e, null, null, false); }
    }
    var fastTimer = null, fastTick = -1, fastIdle = 0, fastCur = Object.create(null);
    var canFast = typeof setInterval === "function" && typeof clearInterval === "function" && !(api.io && typeof api.io.getGamepads === "function") && typeof navigator !== "undefined" && !!navigator && typeof navigator.getGamepads === "function";
    function stopFast() { if (fastTimer !== null) { clearInterval(fastTimer); fastTimer = null; } }
    function fastPoll() {
      if (fastTick === tickNow) { if (++fastIdle > 500) { stopFast(); return; } } else { fastTick = tickNow; fastIdle = 0; }
      var raw;
      try { raw = navigator.getGamepads() || []; } catch (e) { return; }
      raw = pairUp(Array.prototype.slice.call(withDirect(raw, false) || []));
      for (var i = 0; i < raw.length; i++) {
        var p = raw[i];
        if (!p || p.connected === false) continue;
        var s = null;
        for (var j = 0; j < slots.length; j++) if (slots[j].connected && slots[j].index === p.index && slots[j].id === p.id) { s = slots[j]; break; }
        if (!s || s.recorded || (setup && setup.slot === s)) continue;
        if (!p.direct && p.timestamp !== s.stamp) { s.stamp = p.timestamp; paced(s, nowMs()); }
        mapPad(s, p, fastCur);
        for (var b = 0; b < BUTTONS.length; b++) {
          var k = BUTTONS[b], v = fastCur[k];
          if (v > (s.th !== null && s.th[k] !== undefined && s.th[k] !== "auto" ? s.th[k][0] : pressOf(s))) { var la = s.latch || (s.latch = Object.create(null)); if (!(la[k] >= v)) la[k] = v; }
        }
      }
    }
    var setupKey = null, notice = null;
    function keyWords(k) {
      var m = /^f(\d+)$/i.exec(String(k));
      if (m && typeof Keyboard !== "undefined" && Keyboard && typeof Keyboard.functionKeyName === "function") return Keyboard.functionKeyName(+m[1]);
      return String(k).toUpperCase();
    }
    function say(text, ticks) { notice = { text: text, until: tickNow + (ticks || 420) }; }
    function silentFor(s) { return s.connected && !s.moved && !s.recorded && s.pad !== null && tickNow - s.joinTick > 600; }
    function silentText(s) {
      if (s.info.kind === "nintendo" && hidApi && setupKey) return "The " + s.info.name + " sends nothing yet: press " + keyWords(setupKey) + " and pick it in the browser's list";
      if (s.info.kind === "nintendo") return "This browser cannot read the " + s.info.name + " here: play in Chrome or Edge, or from microStudio running on this computer";
      return "The " + s.info.name + " is connected but sends nothing: try another browser or its other mode";
    }
    function watchPads() {
      if (eng.silent) return;
      var kb = ng && ng.keyboard, press = kb && kb.press || {};
      if (activeSlot >= 0) {
        for (var anyKey in press) { if (press[anyKey]) { lastKeyTick = tickNow; break; } }
        if (ng && ng.mouse && ng.mouse.pressed) lastKeyTick = tickNow;
      }
      var setupUp = setupKey ? setupKey.toUpperCase() : null;
      if (setup && (press.ESCAPE || (setup.done && tickNow >= setup.doneAt) || setup.step >= SETUP_STEPS.length && !setup.done)) setup = null;
      if (setupUp && !setup && press[setupUp] && hidApi && !anyConnected()) {
        say("Pick your controller in the browser's list", 240);
      } else if (setupUp && !setup && press[setupUp]) {
        var pick = null, i;
        for (i = 0; i < slots.length && !pick; i++) if (slots[i].connected && slots[i].guessed) pick = slots[i];
        for (i = 0; i < slots.length; i++) if (slots[i].connected && !slots[i].guessed && (!pick || (!pick.guessed && slots[i].lastTick > pick.lastTick))) pick = pick && pick.guessed ? pick : slots[i];
        if (pick) { notice = null; controllersNS.setup(pick.n); }
        else say("No controller yet: press a button on it first", 240);
      }
      var both = false;
      for (var c = 0; c < slots.length; c++) if (slots[c].connected && slots[c].down.start === 1 && slots[c].down.select === 1) both = true;
      comboTicks = both ? comboTicks + 1 : 0;
      for (var j = 0; j < slots.length; j++) {
        var s = slots[j];
        if (!s.connected || s.told || !setupKey) continue;
        if (s.guessed && tickNow - s.joinTick > 30) { s.told = true; say("The " + s.info.name + " is new here: press " + keyWords(setupKey) + " to set its buttons", 540); }
        else if (silentFor(s)) { s.told = true; say(silentText(s), 600); }
      }
    }
    function drawNotice() {
      if (!notice || setup) return;
      if (tickNow > notice.until) { notice = null; return; }
      var S = sc(), H = num(api.nativeScreen.height, 200), W = num(api.nativeScreen.width, 400);
      var cam = { x: eng.camera.x, y: eng.camera.y }, op = eng.renderState.opacity;
      eng.camera.x = 0; eng.camera.y = 0;
      try {
        var size = 5.5, w = Math.min(W - 12, notice.text.length * size * 0.6 + 16);
        eng.renderState.opacity = 0.9;
        S.fillRound(0, H / 2 - 12, w, 13, 0.4, "#0E0F14");
        eng.renderState.opacity = 1;
        S.text(notice.text, 0, H / 2 - 12, Math.min(size, (w - 10) / Math.max(1, notice.text.length) / 0.6), "#FFD750");
      } finally { eng.camera.x = cam.x; eng.camera.y = cam.y; eng.renderState.opacity = op; }
    }
    var settingsApplied = false;
    lib.pollPads = function () {
      tickNow++;
      if (!settingsApplied) { settingsApplied = true; if (!eng.silent) applyKept(); }
      var raw = readRaw();
      if (raw === null) pollStatus();
      else {
        raw = pairUp(Array.prototype.slice.call(raw));
        lastRaw = raw;
        var seen = Object.create(null), fresh = null, i, p, s;
        for (i = 0; i < raw.length; i++) {
          p = raw[i];
          if (!p || p.connected === false) continue;
          s = slotHeld(p);
          if (!s) { (fresh || (fresh = [])).push(p); continue; }
          seen[s.n] = true;
          if (s.recorded) continue;
          readPad(s, p);
          if (setup && setup.slot === s) setupStep(p);
        }
        for (var j = 0; j < slots.length; j++) if (slots[j].connected && !seen[j] && !slots[j].recorded) lost(slots[j]);
        for (i = 0; fresh && i < fresh.length; i++) {
          p = fresh[i];
          s = slotFor(p);
          if (!s || s.recorded) continue;
          readPad(s, p);
          if (setup && setup.slot === s) setupStep(p);
        }
      }
      for (var k = 0; k < slots.length; k++) if (slots[k].joinedNow) { slots[k].joinedNow = false; announce("controllerConnected", slots[k]); }
      if (canFast && fastTimer === null && raw !== null) { for (var f = 0; f < slots.length; f++) if (slots[f].connected && !slots[f].recorded) { fastIdle = 0; fastTimer = setInterval(fastPoll, 4); break; } }
      watchPads();
    };

    function slotOf(n) { return n >= 0 && n < slots.length ? slots[n] : null; }
    var NAMES_HELP = "try south, east, west, north (or a, b, x, y, or cross, circle, square, triangle), lb, rb, lt, rt, start, select, ls, rs, home, extra (or touchpad, capture, share), up, down, left, right, lsUp, rsLeft, paddle1 to paddle4, mute, touch, confirm or cancel";
    function resolve(s, name) {
      var k = canon(name);
      if (!k) return null;
      if (k === "confirm") return s ? s.info.confirm : "south";
      if (k === "cancel") return s ? s.info.cancel : "east";
      if (k === "select" && s && s.info.kind === "xbox" && /^\s*share\s*$/i.test(String(name))) return "extra";
      return k;
    }
    function keyOf(s, name) {
      var k = resolve(s, name);
      if (!k) fail("A controller has no button called '" + name + "': " + NAMES_HELP);
      return k;
    }
    function value(s, name) {
      var k = keyOf(s, name);
      if (!s || !s.connected) return 0;
      return amountOf(s, k);
    }
    function before(s, name) { return num(s.prev[resolve(s, name)]); }
    function isDown(s, name) { var k = keyOf(s, name); return !!s && s.connected && s.down[k] === 1; }
    function wasDown(s, name) { var k = keyOf(s, name); return !!s && s.was[k] === 1; }
    function ticksOf(v, d) { return Math.max(1, Math.floor(num(v, d) * (eng.tickRatio || 1) + 1e-9)); }
    function repeats(n, delay, rate) { return n === 1 || (n > delay && (n - delay - 1) % rate === 0); }
    lib.repeats = repeats;
    var padCache = [];
    function Pad(n) { this.n = n; }
    hidden(Pad.prototype, "__engine", true);
    Pad.prototype.held = function (name) { return isDown(slotOf(this.n), name); };
    Pad.prototype.hit = function (name) { var s = slotOf(this.n); return isDown(s, name) && !wasDown(s, name); };
    Pad.prototype.released = function (name) { var s = slotOf(this.n); return !isDown(s, name) && !!s && s.connected && wasDown(s, name); };
    Pad.prototype.amount = function (name) { return value(slotOf(this.n), name); };
    Pad.prototype.heldFor = function (name) { var s = slotOf(this.n), k = keyOf(s, name); return s && s.connected ? s.ticks[k] || 0 : 0; };
    Pad.prototype.repeat = function (name, delay, rate) { var s = slotOf(this.n), k = keyOf(s, name); return !!s && s.connected && repeats(s.ticks[k] || 0, ticksOf(delay, 24), ticksOf(rate, 6)); };
    Pad.prototype.tapped = function (name, within) { var s = slotOf(this.n), k = keyOf(s, name); return !!s && s.connected && s.down[k] !== 1 && s.was[k] === 1 && (s.lastHeld[k] || 0) <= ticksOf(within, 15); };
    Pad.prototype.longPress = function (name, ticks) { var s = slotOf(this.n), k = keyOf(s, name); return !!s && s.connected && (s.ticks[k] || 0) === ticksOf(ticks, 30); };
    Pad.prototype.doubleTap = function (name, within) { var s = slotOf(this.n), k = keyOf(s, name); return !!s && s.connected && s.ticks[k] === 1 && s.prevHit[k] !== undefined && s.prevHit[k] <= ticksOf(within, 18); };
    Pad.prototype.raw = function (name) {
      var s = slotOf(this.n), i = ["leftx", "lefty", "rightx", "righty"].indexOf(String(name).toLowerCase().replace(/[\s_\-]/g, ""));
      if (i < 0) fail("raw() reads a stick as it is: try leftX, leftY, rightX or rightY");
      return s && s.connected ? Math.round(s.rawAxes[i] * 10000) / 10000 : 0;
    };
    Pad.prototype.stick = function (which) {
      var s = slotOf(this.n), k = String(which === undefined ? "left" : which).toLowerCase() === "right" ? "right" : "left";
      var x = s && s.connected ? s.axes[k + "X"] : 0, y = s && s.connected ? s.axes[k + "Y"] : 0;
      return B.vector ? B.vector(null, x, y) : { x: x, y: y };
    };
    Pad.prototype.setThreshold = function (name, press, release) {
      while (slots.length <= this.n) slots.push(newSlot(slots.length));
      var s = slots[this.n], k = keyOf(s, name);
      if (BUTTONS.indexOf(k) === -1) fail("setThreshold() is for a button or a trigger: for the sticks, set stickThreshold");
      if (press === null || press === undefined) { if (s.th) delete s.th[k]; return null; }
      press = pressSetting(press);
      if (press === "auto") { (s.th || (s.th = Object.create(null)))[k] = "auto"; return null; }
      if (typeof release === "string") release = feelValue(release, PRESS_WORDS, "A threshold", false);
      var on = press, off = release === undefined || release === null ? on * LET_GO : Math.max(0.01, Math.min(on, num(release, on * LET_GO)));
      (s.th || (s.th = Object.create(null)))[k] = [on, off];
      return null;
    };
    Pad.prototype.has = function (name) {
      var s = slotOf(this.n), k = keyOf(s, name), p = s && s.connected ? s.pad : null;
      if (!p) return false;
      var i = BUTTONS.indexOf(k);
      if (i < 0 || i < 16) return true;
      if (k === "sl" || k === "sr") return !!s.info.joycon;
      if (i < 18) return !!(p.buttons && p.buttons.length > i) || !!s.layout;
      var devs = p.devices || [];
      for (var j = 0; j < devs.length; j++) {
        var d = devs[j], kind = d.kind;
        if (k === "touch" && (kind === "ds4" || kind === "dualsense" || kind === "steam")) return true;
        if (k === "mute" && kind === "dualsense") return true;
        if ((k === "paddle1" || k === "paddle2") && (kind === "steam" || (kind === "dualsense" && d.product === 0x0df2))) return true;
        if ((k === "paddle3" || k === "paddle4") && ((kind === "steam" && d.model !== "2015") || (kind === "dualsense" && d.product === 0x0df2))) return true;
        if (d.gen2 && k === "chat" && d.side !== "L") return true;
        if (d.gen2 && (k === "paddle1" || k === "paddle2") && d.product === 0x2069) return true;
      }
      return false;
    };
    Pad.prototype.setTrigger = function (name, strength, from) {
      var s = slotOf(this.n), k = keyOf(s, name), p = s && s.connected ? s.pad : null, devs = p && p.devices ? p.devices : null, done = false;
      if (k !== "lt" && k !== "rt") fail("setTrigger() is for a trigger: \"lt\" or \"rt\"");
      if (!devs || eng.silent) return false;
      for (var i = 0; i < devs.length; i++) if (devs[i].trigger && devs[i].trigger(k === "rt", strength === null || strength === undefined ? 0 : num(strength), num(from, 0))) done = true;
      return done;
    };
    Pad.prototype.axis = function (name) {
      var s = slotOf(this.n), k = String(name).toLowerCase().replace(/[\s_\-]/g, "");
      if (!s || !s.connected) return 0;
      var A = { leftx: "leftX", lefty: "leftY", rightx: "rightX", righty: "rightY", x: "leftX", y: "leftY", lt: "lt", lefttrigger: "lt", l2: "lt", zl: "lt", rt: "rt", righttrigger: "rt", r2: "rt", zr: "rt" };
      if (A[k]) return s.axes[A[k]];
      if (k === "left" || k === "right") return Math.min(1, Math.sqrt(Math.pow(s.axes[k + "X"], 2) + Math.pow(s.axes[k + "Y"], 2)));
      fail("A controller has no axis called '" + name + "': try leftX, leftY, rightX, rightY, lt or rt");
    };
    Pad.prototype.angle = function (stick) {
      var s = slotOf(this.n), k = String(stick === undefined ? "left" : stick).toLowerCase() === "right" ? "right" : "left";
      if (!s || !s.connected) return null;
      var x = s.axes[k + "X"], y = s.axes[k + "Y"];
      return x === 0 && y === 0 ? null : (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    };
    Pad.prototype.button = function (name) {
      var k = canon(name);
      if (!k) fail("A controller has no button called '" + name + "'");
      var n = this.n;
      return { __input: "pad", index: n, name: k, toTiberString: function () { return "gamepad(" + n + ") " + k; } };
    };
    Pad.prototype.anyHit = function () { var s = slotOf(this.n); return s && s.connected && s.lastTick === tickNow ? s.last : null; };
    Pad.prototype.label = function (name) {
      var s = slotOf(this.n), k = canon(name), kind = s ? s.info.letters : "generic";
      if (!k) return String(name);
      k = resolve(s, name);
      return DIRS[k] || (LABELS[kind] || LABELS.generic)[k] || (LABELS.generic[k] || k);
    };
    Pad.prototype.rumble = function () {
      var args = Array.prototype.slice.call(arguments), named = takeNamed(args) || {};
      var s = slotOf(this.n), p = s && s.connected ? s.pad : null;
      if (!p || eng.silent) return false;
      if (rumbleScale <= 0) return false;
      var strong = Math.max(0, Math.min(1, num(named.strength !== undefined ? named.strength : args[0], 0.6))) * rumbleScale;
      var ms = Math.max(1, Math.min(5000, num(named.seconds !== undefined ? named.seconds : args[1], 0.2) * 1000));
      var weak = Math.max(0, Math.min(1, named.weak !== undefined ? num(named.weak) : strong / rumbleScale)) * rumbleScale;
      try {
        var act = p.vibrationActuator;
        if (act && typeof act.playEffect === "function") { act.playEffect("dual-rumble", { startDelay: 0, duration: ms, strongMagnitude: strong, weakMagnitude: weak }); return true; }
        var h = p.hapticActuators && p.hapticActuators[0];
        if (h && typeof h.pulse === "function") { h.pulse(strong, ms); return true; }
      } catch (e) { }
      return false;
    };
    Pad.prototype.stopRumble = function () {
      var s = slotOf(this.n), p = s && s.connected ? s.pad : null;
      try { if (p && p.vibrationActuator && p.vibrationActuator.reset) p.vibrationActuator.reset(); } catch (e) { }
      return null;
    };
    Object.defineProperty(Pad.prototype, "connected", { get: function () { var s = slotOf(this.n); return !!(s && s.connected); } });
    Object.defineProperty(Pad.prototype, "kind", { get: function () { var s = slotOf(this.n); return s && s.id ? s.info.kind : "none"; } });
    Object.defineProperty(Pad.prototype, "name", { get: function () { var s = slotOf(this.n); return s && s.id ? s.info.name : ""; } });
    Object.defineProperty(Pad.prototype, "id", { get: function () { var s = slotOf(this.n); return s && s.id ? s.id : ""; } });
    Object.defineProperty(Pad.prototype, "player", { get: function () { return this.n; } });
    Object.defineProperty(Pad.prototype, "direct", { get: function () { var s = slotOf(this.n), p = s && s.connected ? s.pad : null; return p && p.direct ? p.link || "direct" : ""; } });
    Object.defineProperty(Pad.prototype, "motion", { get: function () { var s = slotOf(this.n), p = s && s.connected ? s.pad : null; return p && p.motion ? p.motion : null; } });
    Pad.prototype.setLight = function (color) {
      var s = slotOf(this.n), p = s && s.connected ? s.pad : null, devs = p && p.devices ? p.devices : null, done = false;
      if (!devs || eng.silent) return false;
      var q = null;
      if (color !== null && color !== undefined) {
        q = lib.colorParts ? lib.colorParts(color) : null;
        if (!q) fail("setLight() needs a color like \"#FF8800\", or null for the player's own color");
      }
      for (var i = 0; i < devs.length; i++) {
        var d = devs[i];
        if (d.kind !== "ds4" && d.kind !== "dualsense") continue;
        d.color = q ? [Math.round(Math.max(0, Math.min(255, q[0]))), Math.round(Math.max(0, Math.min(255, q[1]))), Math.round(Math.max(0, Math.min(255, q[2])))] : null;
        d.effects(0, 0, 0);
        done = true;
      }
      return done;
    };
    Object.defineProperty(Pad.prototype, "pace", { get: function () { var s = slotOf(this.n), p = s && s.connected ? s.pad : null; if (!p) return 0; var v = p.direct ? p.every : s.every; return v ? Math.round(v * 10) / 10 : 0; } });
    Object.defineProperty(Pad.prototype, "battery", { get: function () { var s = slotOf(this.n), p = s && s.connected ? s.pad : null; return p && p.battery ? p.battery : ""; } });
    Object.defineProperty(Pad.prototype, "joycon", { get: function () { var s = slotOf(this.n); return s && s.id ? s.info.joycon : null; } });
    Object.defineProperty(Pad.prototype, "canRumble", { get: function () { var s = slotOf(this.n), p = s && s.connected ? s.pad : null; return !!(p && ((p.vibrationActuator && p.vibrationActuator.playEffect) || (p.hapticActuators && p.hapticActuators.length))); } });
    Object.defineProperty(Pad.prototype, "layout", { get: function () { var s = slotOf(this.n); if (!s || !s.id) return "none"; return s.layout ? "learned" : s.raw === "pair" ? "joycon pair" : s.raw ? "nintendo" : s.known ? "known" : s.guessed ? "guessed" : "standard"; } });
    Object.defineProperty(Pad.prototype, "setUp", { get: function () { var s = slotOf(this.n); return !!(s && s.id && (s.layout || s.raw || s.known || !s.guessed)); } });
    Object.defineProperty(Pad.prototype, "model", { get: function () { var s = slotOf(this.n); return s && s.id ? s.info.model : "none"; } });
    Object.defineProperty(Pad.prototype, "silent", { get: function () { var s = slotOf(this.n); return !!(s && s.connected && !s.moved); } });
    Object.defineProperty(Pad.prototype, "touches", { get: function () { var s = slotOf(this.n), p = s && s.connected ? s.pad : null; return p && p.touches ? p.touches : NO_TOUCH; } });
    Object.defineProperty(Pad.prototype, "threshold", {
      get: function () { var s = slotOf(this.n); return s && s.press !== null ? s.press : pressAt; },
      set: function (v) { while (slots.length <= this.n) slots.push(newSlot(slots.length)); slots[this.n].press = v === null || v === undefined ? null : pressSetting(v); }
    });
    Object.defineProperty(Pad.prototype, "stickThreshold", {
      get: function () { var s = slotOf(this.n); return s && s.stick !== null ? s.stick : stickAt; },
      set: function (v) { while (slots.length <= this.n) slots.push(newSlot(slots.length)); slots[this.n].stick = v === null || v === undefined ? null : clampAt(feelValue(v, PRESS_WORDS, "A stick threshold", false), STICK); }
    });
    Object.defineProperty(Pad.prototype, "curve", {
      get: function () { var s = slotOf(this.n); return s && s.curve !== null ? s.curve : defaultCurve; },
      set: function (v) { while (slots.length <= this.n) slots.push(newSlot(slots.length)); slots[this.n].curve = v === null || v === undefined ? null : curveSetting(v); }
    });
    Object.defineProperty(Pad.prototype, "deadzone", {
      get: function () { var s = slotOf(this.n); return s && s.deadzone !== null ? s.deadzone : defaultDeadzone; },
      set: function (v) { while (slots.length <= this.n) slots.push(newSlot(slots.length)); slots[this.n].deadzone = v === null || v === undefined ? null : restSetting(v, defaultDeadzone); }
    });
    Object.defineProperty(Pad.prototype, "drift", { get: function () {
      var s = slotOf(this.n), r = function (v) { return Math.round(v * 1000) / 1000; };
      if (!s) return { left: 0, right: 0, leftReach: 0, rightReach: 0, press: pressAt === "auto" ? 0.3 : pressAt, leftRest: 0, rightRest: 0 };
      return { left: r(s.sticks[0].rest), right: r(s.sticks[1].rest), leftReach: r(s.sticks[0].reach), rightReach: r(s.sticks[1].reach), press: r(pressOf(s)), leftRest: r(restOf(s, 0)[0]), rightRest: r(restOf(s, 1)[0]) };
    } });
    Pad.prototype.toTiberString = function () { var s = slotOf(this.n); return "gamepad(" + this.n + ")" + (s && s.connected ? " " + s.info.name : ""); };
    function padObject(n) { return padCache[n] || (padCache[n] = new Pad(n)); }

    B.gamepad = function (frame, i) {
      var n = Math.max(0, Math.floor(num(i)));
      if (n >= MAX) fail("gamepad(" + i + "): there are " + MAX + " controllers at most, gamepad(0) to gamepad(" + (MAX - 1) + ")");
      return padObject(n);
    };

    function sc() { return api.screen; }
    function face(kind, k, x, y, d, lit) {
      var S = sc(), col = (FACE_COLORS[kind] || FACE_COLORS.generic), r = d / 2;
      S.circle(x, y, r, lit ? "#FFFFFF" : col.body);
      if (lit) S.circle(x, y, r * 0.86, col[k] || "#C8CCD8");
      var ink = lit ? "#FFFFFF" : (col[k] || col.text);
      if (lit) ink = col.body;
      if (kind === "playstation") {
        var t = Math.max(1, d * 0.09), q = r * 0.42;
        if (k === "south") { S.line(x - q, y - q, x + q, y + q, t, ink); S.line(x - q, y + q, x + q, y - q, t, ink); }
        else if (k === "east") S.outlineCircle(x, y, q * 1.05, ink);
        else if (k === "west") { S.line(x - q, y - q, x + q, y - q, t, ink); S.line(x + q, y - q, x + q, y + q, t, ink); S.line(x + q, y + q, x - q, y + q, t, ink); S.line(x - q, y + q, x - q, y - q, t, ink); }
        else { S.line(x, y + q * 1.1, x + q * 1.1, y - q * 0.8, t, ink); S.line(x + q * 1.1, y - q * 0.8, x - q * 1.1, y - q * 0.8, t, ink); S.line(x - q * 1.1, y - q * 0.8, x, y + q * 1.1, t, ink); }
      } else S.text((LABELS[kind] || LABELS.generic)[k], x, y, d * 0.62, ink);
    }
    function pill(label, x, y, w, h, lit, col) {
      var S = sc();
      S.fillRound(x, y, w, h, 0.45, lit ? "#FFFFFF" : col || "#2A2C31");
      S.text(label, x, y, Math.min(h * 0.62, w / Math.max(1, label.length) * 1.5), lit ? "#1A1B20" : "#E8E8EC");
    }
    function dpadArm(k, x, y, d, lit) {
      var S = sc(), w = d * 0.62, h = d, dx = 0, dy = 0;
      if (k === "dpadUp") dy = d * 0.6; else if (k === "dpadDown") dy = -d * 0.6; else if (k === "dpadLeft") dx = -d * 0.6; else dx = d * 0.6;
      var vertical = dx === 0;
      S.fillRound(x + dx, y + dy, vertical ? w : h, vertical ? h : w, 0.25, lit ? "#FFFFFF" : "#2A2C31");
      var a = d * 0.22, cx = x + dx * 1.05, cy = y + dy * 1.05, ink = lit ? "#1A1B20" : "#9A9EAC";
      if (k === "dpadUp") S.fillTriangle(cx - a, cy - a * 0.5, cx + a, cy - a * 0.5, cx, cy + a * 0.7, ink);
      else if (k === "dpadDown") S.fillTriangle(cx - a, cy + a * 0.5, cx + a, cy + a * 0.5, cx, cy - a * 0.7, ink);
      else if (k === "dpadLeft") S.fillTriangle(cx + a * 0.5, cy - a, cx + a * 0.5, cy + a, cx - a * 0.7, cy, ink);
      else S.fillTriangle(cx - a * 0.5, cy - a, cx - a * 0.5, cy + a, cx + a * 0.7, cy, ink);
    }
    function drawButton(kind, k, x, y, d, lit) {
      if (k === "confirm") k = kind === "nintendo" || kind === "8bitdo" ? "east" : "south";
      if (k === "cancel") k = kind === "nintendo" || kind === "8bitdo" ? "south" : "east";
      if (k === "south" || k === "east" || k === "west" || k === "north") return face(kind, k, x, y, d, lit);
      if (k === "dpadUp" || k === "dpadDown" || k === "dpadLeft" || k === "dpadRight" || k === "up" || k === "down" || k === "left" || k === "right") {
        var arm = k.indexOf("dpad") === 0 ? k : "dpad" + k.charAt(0).toUpperCase() + k.slice(1);
        sc().fillRound(x, y, d * 0.62, d * 1.6, 0.2, "#2A2C31"); sc().fillRound(x, y, d * 1.6, d * 0.62, 0.2, "#2A2C31");
        return dpadArm(arm, x, y, d * 0.55, lit);
      }
      var label = (LABELS[kind] || LABELS.generic)[k] || k;
      if (k === "lt" || k === "rt") return pill(label, x, y, d * 1.5, d * 1.05, lit);
      if (k === "lb" || k === "rb" || k === "sl" || k === "sr") return pill(label, x, y, d * 1.7, d * 0.8, lit);
      if (k === "ls" || k === "rs") { sc().outlineCircle(x, y, d * 0.5, lit ? "#FFFFFF" : "#9A9EAC"); return pill(label, x, y, d * 0.9, d * 0.6, lit, "#1A1B20"); }
      return pill(label, x, y, Math.max(d * 1.2, label.length * d * 0.42), d * 0.75, lit);
    }
    Pad.prototype.drawButton = function (name, x, y, size) {
      var s = slotOf(this.n), k = canon(name);
      if (!k) fail("A controller has no button called '" + name + "'");
      if (k === "select") k = resolve(s, name);
      if (STICK_DIRS.indexOf(k) !== -1) k = k.charAt(0) === "l" ? "ls" : "rs";
      drawButton(s && s.id ? s.info.letters : "generic", k, num(x), num(y), Math.max(4, num(size, 12)), isDown(s, k));
      return null;
    };
    function drawController(s, kind, x, y, W, highlight) {
      var S = sc(), col = FACE_COLORS[kind] || FACE_COLORS.generic;
      var lit = function (k) { return highlight === k || !!(s && s.connected && s.down[k] === 1); };
      var ax = s && s.connected ? s.axes : { leftX: 0, leftY: 0, rightX: 0, rightY: 0 };
      S.fillRound(x - W * 0.3, y + W * 0.36, W * 0.2, W * 0.08, 0.45, lit("lt") ? "#FFFFFF" : "#24262C");
      S.fillRound(x + W * 0.3, y + W * 0.36, W * 0.2, W * 0.08, 0.45, lit("rt") ? "#FFFFFF" : "#24262C");
      S.fillRound(x - W * 0.3, y + W * 0.29, W * 0.24, W * 0.07, 0.45, lit("lb") ? "#FFFFFF" : "#3A3C44");
      S.fillRound(x + W * 0.3, y + W * 0.29, W * 0.24, W * 0.07, 0.45, lit("rb") ? "#FFFFFF" : "#3A3C44");
      S.circle(x - W * 0.3, y - W * 0.12, W * 0.17, col.body);
      S.circle(x + W * 0.3, y - W * 0.12, W * 0.17, col.body);
      S.fillRound(x, y + W * 0.06, W * 0.84, W * 0.42, 0.55, col.body);
      var ps = kind === "playstation", sticks = W * 0.075;
      var dp = ps ? [x - W * 0.29, y + W * 0.08] : [x - W * 0.13, y - W * 0.08];
      var lsP = ps ? [x - W * 0.13, y - W * 0.08] : [x - W * 0.29, y + W * 0.08];
      var rsP = [x + W * 0.13, y - W * 0.08], fc = [x + W * 0.29, y + W * 0.08];
      ["dpadUp", "dpadDown", "dpadLeft", "dpadRight"].forEach(function (k) { dpadArm(k, dp[0], dp[1], W * 0.055, lit(k)); });
      [["ls", lsP, ax.leftX, ax.leftY], ["rs", rsP, ax.rightX, ax.rightY]].forEach(function (st) {
        S.circle(st[1][0], st[1][1], sticks, "#16171B");
        S.circle(st[1][0] + st[2] * sticks * 0.45, st[1][1] + st[3] * sticks * 0.45, sticks * 0.7, lit(st[0]) ? "#FFFFFF" : "#4A4D57");
      });
      var o = W * 0.07, d = W * 0.07;
      face(kind, "north", fc[0], fc[1] + o, d, lit("north"));
      face(kind, "south", fc[0], fc[1] - o, d, lit("south"));
      face(kind, "west", fc[0] - o, fc[1], d, lit("west"));
      face(kind, "east", fc[0] + o, fc[1], d, lit("east"));
      S.fillRound(x - W * 0.09, y + W * 0.13, W * 0.07, W * 0.035, 0.5, lit("select") ? "#FFFFFF" : "#5A5D68");
      S.fillRound(x + W * 0.09, y + W * 0.13, W * 0.07, W * 0.035, 0.5, lit("start") ? "#FFFFFF" : "#5A5D68");
      S.circle(x, y + W * 0.04, W * 0.03, lit("home") ? "#FFFFFF" : "#5A5D68");
    }
    Pad.prototype.draw = function (x, y, width) {
      var s = slotOf(this.n);
      drawController(s, s && s.id ? s.info.letters : "generic", num(x), num(y), Math.max(30, num(width, 120)), null);
      return null;
    };

    var controllersNS = {};
    hidden(controllersNS, "__engine", true);
    Object.defineProperty(controllersNS, "count", { get: function () { return slots.filter(function (s) { return s.connected; }).length; }, enumerable: true });
    Object.defineProperty(controllersNS, "list", { get: function () { return slots.filter(function (s) { return s.connected; }).map(function (s) { return padObject(s.n); }); }, enumerable: true });
    Object.defineProperty(controllersNS, "first", { get: function () { for (var i = 0; i < slots.length; i++) if (slots[i].connected) return padObject(i); return null; }, enumerable: true });
    Object.defineProperty(controllersNS, "settingUp", { get: function () { return !!setup; }, enumerable: true });
    Object.defineProperty(controllersNS, "deadzone", { get: function () { return defaultDeadzone; }, set: function (v) { defaultDeadzone = v === null || v === undefined ? 0.15 : restSetting(v, 0.15); }, enumerable: true });
    Object.defineProperty(controllersNS, "hint", {
      get: function () {
        if (!controllersNS.count) return "Plug in or pair a controller, then press any button on it";
        for (var i = 0; i < slots.length; i++) {
          var s = slots[i];
          if (!s.connected) continue;
          if (silentFor(s)) return silentText(s);
          if (s.guessed && setupKey) return "Press " + keyWords(setupKey) + " to set up your " + s.info.name;
        }
        return "";
      }, enumerable: true
    });
    Object.defineProperty(controllersNS, "setupKey", { get: function () { return setupKey; }, set: function (v) { setupKey = v === null || v === undefined || v === false ? null : String(v).toLowerCase(); }, enumerable: true });
    controllersNS.anyHit = function (name) {
      for (var i = 0; i < slots.length; i++) {
        var p = padObject(i);
        if (!slots[i].connected) continue;
        if (name === undefined || name === null ? p.anyHit() !== null : p.hit(name)) return p;
      }
      return null;
    };
    controllersNS.held = function (name) { for (var i = 0; i < slots.length; i++) if (slots[i].connected && padObject(i).held(name)) return true; return false; };
    controllersNS.hit = function (name) { return controllersNS.anyHit(name) !== null; };
    function anyPad(method) {
      return function (name, a, b) { for (var i = 0; i < slots.length; i++) if (slots[i].connected && padObject(i)[method](name, a, b)) return true; if (!canon(name)) keyOf(null, name); return false; };
    }
    controllersNS.released = anyPad("released");
    controllersNS.repeat = anyPad("repeat");
    controllersNS.tapped = anyPad("tapped");
    controllersNS.longPress = anyPad("longPress");
    controllersNS.doubleTap = anyPad("doubleTap");
    controllersNS.heldFor = function (name) { var best = 0; keyOf(null, name); for (var i = 0; i < slots.length; i++) if (slots[i].connected) best = Math.max(best, padObject(i).heldFor(name)); return best; };
    controllersNS.amount = function (name) { var best = 0; keyOf(null, name); for (var i = 0; i < slots.length; i++) if (slots[i].connected) best = Math.max(best, amountOf(slots[i], name)); return best; };
    controllersNS.axis = function (name) { var best = 0; for (var i = 0; i < slots.length; i++) { if (!slots[i].connected) continue; var v = padObject(i).axis(name); if (Math.abs(v) > Math.abs(best)) best = v; } if (!slots.length) padObject(0).axis(name); return best; };
    controllersNS.stick = function (which) {
      var k = String(which === undefined ? "left" : which).toLowerCase() === "right" ? "right" : "left", x = 0, y = 0;
      for (var i = 0; i < slots.length; i++) { if (!slots[i].connected) continue; var a = slots[i].axes; if (a[k + "X"] * a[k + "X"] + a[k + "Y"] * a[k + "Y"] > x * x + y * y) { x = a[k + "X"]; y = a[k + "Y"]; } }
      return B.vector ? B.vector(null, x, y) : { x: x, y: y };
    };
    controllersNS.rumble = function () { var any = false, args = arguments; for (var i = 0; i < slots.length; i++) if (slots[i].connected && padObject(i).rumble.apply(padObject(i), args)) any = true; return any; };
    controllersNS.stopRumble = function () { for (var i = 0; i < slots.length; i++) if (slots[i].connected) padObject(i).stopRumble(); return null; };
    Object.defineProperty(controllersNS, "active", { get: function () { var s = slotOf(activeSlot); return s && s.connected ? padObject(activeSlot) : controllersNS.first; }, enumerable: true });
    Object.defineProperty(controllersNS, "inUse", { get: function () { return lastPadTick >= 0 && lastPadTick >= lastKeyTick && controllersNS.count > 0; }, enumerable: true });
    Object.defineProperty(controllersNS, "threshold", { get: function () { return pressAt; }, set: function (v) { pressAt = v === null || v === undefined ? PRESS : pressSetting(v); }, enumerable: true });
    Object.defineProperty(controllersNS, "stickThreshold", { get: function () { return stickAt; }, set: function (v) { stickAt = v === null || v === undefined ? STICK : clampAt(feelValue(v, PRESS_WORDS, "A stick threshold", false), STICK); }, enumerable: true });
    Object.defineProperty(controllersNS, "curve", { get: function () { return defaultCurve; }, set: function (v) { defaultCurve = v === null || v === undefined ? 1 : curveSetting(v); }, enumerable: true });
    var FEELS = {
      fast: { press: "auto", stick: 0.15, rest: "auto", curve: 1 },
      normal: { press: PRESS, stick: STICK, rest: 0.15, curve: 1 },
      precise: { press: PRESS, stick: 0.25, rest: "auto", curve: 1.5 },
      relaxed: { press: 0.4, stick: 0.35, rest: 0.25, curve: 1 }
    };
    function feelNow() {
      for (var f in FEELS) { var F = FEELS[f]; if (F.press === pressAt && F.stick === stickAt && F.rest === defaultDeadzone && F.curve === defaultCurve) return f; }
      return "custom";
    }
    Object.defineProperty(controllersNS, "feel", {
      get: feelNow,
      set: function (v) {
        var F = FEELS[String(v === null || v === undefined ? "normal" : v).toLowerCase()];
        if (!F) fail("controllers.feel is \"fast\", \"normal\", \"precise\" or \"relaxed\": \"" + v + "\" is none of them");
        pressAt = F.press; stickAt = F.stick; defaultDeadzone = F.rest; defaultCurve = F.curve;
      }, enumerable: true
    });
    controllersNS.buttons = BUTTONS.concat(["up", "down", "left", "right"], STICK_DIRS);
    controllersNS.button = function (name) {
      var k = canon(name);
      if (!k) fail("A controller has no button called '" + name + "'");
      return { __input: "pad", index: -1, name: k, toTiberString: function () { return "any controller's " + k; } };
    };
    controllersNS.setup = function (n) {
      var s = n === undefined || n === null ? slots.filter(function (x) { return x.connected; })[0] : slotOf(Math.floor(num(n)));
      if (!s || !s.connected) { eng.logUnknown("controllers.setup(): " + (n === undefined || n === null ? "no controller is connected yet: press a button on it first" : "gamepad(" + n + ") is not connected")); return null; }
      setup = { slot: s, step: 0, layout: {}, wait: true, base: null, done: 0, stepAt: tickNow };
      return null;
    };
    controllersNS.cancelSetup = function () { setup = null; return null; };
    controllersNS.connect = function () {
      if (!hidApi || typeof hidApi.requestDevice !== "function") return false;
      wantPicker = true;
      return true;
    };
    Object.defineProperty(controllersNS, "direct", { get: function () { return bridge && bridge.readyState === 1 ? "bridge" : hidApi ? "webhid" : ""; }, enumerable: true });
    controllersNS.forget = function (n) {
      var s = slotOf(Math.floor(num(n)));
      if (!s || !s.id) return null;
      var L = learnedLayouts();
      delete L[s.id];
      keepLearned();
      s.layout = null;
      return null;
    };
    controllersNS.kinds = ["xbox", "playstation", "nintendo", "steam", "generic"];
    Object.defineProperty(controllersNS, "pairJoycons", { get: function () { return pairJoycons; }, set: function (v) { pairJoycons = !!v; }, enumerable: true });
    controllersNS.report = function () {
      var out = [];
      (lastRaw || []).forEach(function (p) {
        if (!p) return;
        var parts = p.L ? [p.L, p.R] : [p];
        parts.forEach(function (q) {
          var pressed = [], moved = [];
          (q.buttons || []).forEach(function (b, i) { if (rawButton(q, i) > PRESS) pressed.push(i); });
          (q.axes || []).forEach(function (a, i) { if (Math.abs(num(a)) > 0.2) moved.push(i + "=" + Math.round(num(a) * 100) / 100); });
          out.push(q.id + "  [" + (q.mapping || "no layout") + ", " + (q.buttons || []).length + " buttons, " + (q.axes || []).length + " axes]  pressed " + (pressed.join(" ") || "none") + "  axes " + (moved.join(" ") || "at rest"));
        });
      });
      slots.forEach(function (s) {
        if (!s.connected) return;
        var pd = padObject(s.n), held = [];
        BUTTONS.forEach(function (k) { if (s.down[k] === 1) held.push(k); });
        out.push("player " + (s.n + 1) + ": " + s.info.name + " (" + s.info.kind + ", " + pd.layout + (pd.direct ? ", read directly by " + (pd.direct === "bridge" ? "microStudio's bridge" : "WebHID") : "") + (pd.battery ? ", battery " + pd.battery : "") + (pd.pace ? ", read every " + pd.pace + " ms" : "") + (s.moved ? "" : ", silent so far") + ")  held " + (held.join(" ") || "none"));
      });
      hub.devices.forEach(function (d) { out.push("direct: " + (d.kind ? PLAIN_NAMES[d.kind] : NIN_NAMES[d.product] || "Nintendo controller " + hex4(d.product)) + " by " + (d.link === "bridge" ? "the bridge" : "WebHID") + ", " + (d.reports ? d.reports + " reports, " + (d.mode === "full" ? "full report" : "short report") + (d.usb ? ", on a cable" : "") : "no report yet")); });
      out.push("direct reading: " + (controllersNS.direct === "bridge" ? "microStudio's bridge is on" : controllersNS.direct === "webhid" ? "this browser has WebHID (" + (setupKey ? keyWords(setupKey) + " or " : "") + "controllers.connect() shows its list)" : "not in this browser"));
      return out;
    };
    controllersNS.rawReport = function () {
      var out = [];
      (lastRaw || []).forEach(function (p) {
        if (!p) return;
        var parts = p.L ? [p.L, p.R] : [p];
        parts.forEach(function (q) {
          out.push(q.id + "  [" + (q.mapping || "no layout") + "]  buttons " + (q.buttons || []).map(function (b, i) { return Math.round(rawButton(q, i) * 100) / 100; }).join(",") + "  axes " + (q.axes || []).map(function (a) { return Math.round(num(a) * 100) / 100; }).join(","));
        });
      });
      return out;
    };
    controllersNS.toTiberString = function () { return "controllers (" + controllersNS.count + " connected)"; };

    lib.padHeld = function (inp) {
      if (inp.index === -1) return controllersNS.held(inp.name);
      return isDown(slotOf(inp.index), inp.name);
    };
    function amountOf(s, name) {
      if (!s || !s.connected) return 0;
      var k = resolve(s, name), c = s.cur, a = s.axes, d = s.down;
      if (k === "left") return Math.max(d.dpadLeft === 1 ? 1 : 0, -a.leftX, 0);
      if (k === "right") return Math.max(d.dpadRight === 1 ? 1 : 0, a.leftX, 0);
      if (k === "up") return Math.max(d.dpadUp === 1 ? 1 : 0, a.leftY, 0);
      if (k === "down") return Math.max(d.dpadDown === 1 ? 1 : 0, -a.leftY, 0);
      if (k === "lsLeft") return Math.max(-a.leftX, 0);
      if (k === "lsRight") return Math.max(a.leftX, 0);
      if (k === "lsUp") return Math.max(a.leftY, 0);
      if (k === "lsDown") return Math.max(-a.leftY, 0);
      if (k === "rsLeft") return Math.max(-a.rightX, 0);
      if (k === "rsRight") return Math.max(a.rightX, 0);
      if (k === "rsUp") return Math.max(a.rightY, 0);
      if (k === "rsDown") return Math.max(-a.rightY, 0);
      return Math.max(0, Math.min(1, num(c[k])));
    }
    lib.padAmount = function (inp) {
      if (inp.index !== -1) return amountOf(slotOf(inp.index), inp.name);
      var best = 0;
      for (var i = 0; i < slots.length; i++) if (slots[i].connected) best = Math.max(best, amountOf(slots[i], inp.name));
      return best;
    };
    lib.anyPadHit = function (name) { return controllersNS.anyHit(name) !== null; };
    lib.anyPadRepeat = function (name) { return controllersNS.repeat(name); };

    function rawSnapshot(p) {
      var b = [], a = [];
      for (var i = 0; i < (p.buttons ? p.buttons.length : 0); i++) b.push(rawButton(p, i));
      for (var j = 0; j < (p.axes ? p.axes.length : 0); j++) a.push(num(p.axes[j]));
      return { b: b, a: a };
    }
    function setupStep(p) {
      var st = setup, kb = ng && ng.keyboard, press = kb && kb.press || {};
      if (press.ESCAPE) { setup = null; return; }
      if (st.done || st.step >= SETUP_STEPS.length) return;
      var snap = rawSnapshot(p);
      if (!st.base) { st.base = snap; st.wait = snap.b.some(function (v) { return v > 0.4; }); return; }
      var step = SETUP_STEPS[st.step], key = step[0], i;
      if (press.SPACE) { nextSetupStep(snap); return; }
      if (press.BACKSPACE && st.step > 0) { st.step--; delete st.layout[SETUP_STEPS[st.step][0]]; st.base = snap; st.wait = true; return; }
      if (st.wait) {
        var resting = true;
        for (i = 0; i < snap.b.length; i++) if (snap.b[i] > 0.4) resting = false;
        for (i = 0; i < snap.a.length; i++) if (Math.abs(snap.a[i] - num(st.base.a[i])) > 0.35) resting = false;
        if (resting) { st.wait = false; st.base = snap; }
        return;
      }
      var stick = AXES.indexOf(key) !== -1;
      if (!stick) for (i = 0; i < snap.b.length; i++) if (snap.b[i] > 0.6 && st.base.b[i] < 0.3) { st.layout[key] = { b: i }; nextSetupStep(snap); return; }
      var best = -1, far = 0.6;
      for (i = 0; i < snap.a.length; i++) { var dv = Math.abs(snap.a[i] - num(st.base.a[i])); if (dv > far) { far = dv; best = i; } }
      if (best >= 0) {
        var v = snap.a[best], rest = num(st.base.a[best]);
        if (stick) {
          var used = AXES.some(function (k) { return st.layout[k] && st.layout[k].a === best; });
          if (!used) { st.layout[key] = { a: best, s: v > rest ? 1 : -1 }; nextSetupStep(snap); }
        } else { st.layout[key] = { a: best, v: Math.round(v * 1000) / 1000, rest: Math.round(rest * 1000) / 1000 }; nextSetupStep(snap); }
      }
    }
    function nextSetupStep(snap) {
      var st = setup;
      st.step++;
      st.wait = true;
      st.base = st.base || snap;
      st.stepAt = tickNow;
      if (st.step >= SETUP_STEPS.length) {
        var L = learnedLayouts();
        L[st.slot.id] = st.layout;
        keepLearned();
        st.slot.layout = st.layout;
        st.slot.guessed = false;
        st.done = 90;
        st.doneAt = tickNow + 90;
      }
    }
    function drawSetup() {
      var st = setup, S = sc(), H = num(api.nativeScreen.height, 200), W = num(api.nativeScreen.width, 400);
      var cam = { x: eng.camera.x, y: eng.camera.y };
      eng.camera.x = 0; eng.camera.y = 0;
      try {
        var pw = Math.min(W - 16, 300), ph = Math.min(H - 16, 190);
        eng.renderState.opacity = 0.92;
        S.fillRound(0, 0, pw, ph, 0.06, "#0E0F14");
        eng.renderState.opacity = 1;
        S.outlineRound(0, 0, pw, ph, 0.06, "#5AA0FF");
        S.text("CONTROLLER SETUP", 0, ph / 2 - 12, 9, "#5AA0FF");
        S.text(st.slot.info.name + "  (player " + (st.slot.n + 1) + ")", 0, ph / 2 - 24, 6, "#C8CCD8");
        var kind = st.slot.info.letters;
        if (st.done) {
          drawController(st.slot, kind, 0, -4, Math.min(150, pw * 0.5), null);
          S.text("Saved. This controller now works in every TiberScript game here.", 0, -ph / 2 + 22, 6, "#78DC8C");
          return;
        }
        var step = SETUP_STEPS[st.step];
        if (!step) return;
        var key = step[0];
        var hl = key === "leftX" || key === "leftY" ? "ls" : key === "rightX" || key === "rightY" ? "rs" : key;
        drawController(null, kind, 0, -4, Math.min(150, pw * 0.5), Math.floor(tickNow / 15) % 2 === 0 ? hl : null);
        S.text((st.step + 1) + " of " + SETUP_STEPS.length + ":  " + step[1], 0, -ph / 2 + 30, 7, st.wait ? "#8890A8" : "#FFD750");
        S.text(st.wait ? "let go of everything..." : "", 0, -ph / 2 + 20, 5.5, "#8890A8");
        S.text("SPACE skips   BACKSPACE goes back   ESC cancels", 0, -ph / 2 + 9, 5.5, "#8890A8");
      } finally { eng.camera.x = cam.x; eng.camera.y = cam.y; }
    }
    var settings = null, settingsKey = null, settingsCombo = false, rumbleScale = 1, comboTicks = 0, toldNoScreen = false;
    var keptSettings = null, startSettings = null, SETTINGS_STORE = "tiber_settings";
    function tiber() { return eng.GLOBALS && eng.GLOBALS.Tiber ? eng.GLOBALS.Tiber : null; }
    function tiberRow(id, label, values, names, hint) {
      return { id: id, group: "picture", label: label, values: values, names: names || null, hint: hint,
        has: function () { var T = tiber(); return !!T && T[id] !== undefined; },
        get: function () { return tiber()[id]; }, set: function (v) { tiber()[id] = v; } };
    }
    var percent = function (v) { return v === "auto" ? "auto" : Math.round(v * 100) + "%"; };
    var loud = function (v) { return v <= 0 ? "off" : Math.round(v * 100) + "%"; };
    var LOUDNESS = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1, 0];
    function channel(name) { var v = eng.channelVolumes && eng.channelVolumes[name]; return v === undefined ? 1 : v; }
    function setChannel(name, v) {
      v = Math.max(0, Math.min(1, num(v, 1)));
      if (!eng.channelVolumes) eng.channelVolumes = { music: 1, sfx: 1 };
      eng.channelVolumes[name] = v;
      if (name === "music" && eng._music && eng._music.setVolume) eng._music.setVolume((eng._musicLevel === undefined ? 1 : eng._musicLevel) * v);
    }
    var SETTING_ROWS = [
      tiberRow("frameRate", "PICTURES A SECOND", ["auto", 60, 120], null, "120 is smoother on a screen that shows them; auto chooses"),
      tiberRow("resolution", "PICTURE", ["native", 720, 1080, 1440, "4k"], null, "how many pixels are drawn: fewer is faster"),
      tiberRow("renderScale", "DETAIL", ["auto", 1, 0.75, 0.5], percent, "an older computer keeps up with less"),
      Object.assign(tiberRow("shaderScale", "SHADERS", ["auto", 1, 0.75, 0.5, 0.25], percent, "how finely skies, water and light are drawn"), { has: function () { var T = tiber(); return !!T && T.shaderScale !== undefined && lib.shadersUsed === true; } }),
      Object.assign(tiberRow("motion", "SHAKE AND FLASH", [1, 0.75, 0.5, 0.25, 0], percent, "less, for eyes that tire of it"), { has: function () { var T = tiber(); return !!T && T.motion !== undefined && eng.motionUsed === true; } }),
      { id: "music", group: "sound", label: "MUSIC", values: LOUDNESS, names: loud, hint: "how loud the music plays", has: function () { return true; }, get: function () { return channel("music"); }, set: function (v) { setChannel("music", v); } },
      { id: "sounds", group: "sound", label: "SOUNDS", values: LOUDNESS, names: loud, hint: "how loud every sound plays", has: function () { return true; }, get: function () { return channel("sfx"); }, set: function (v) { setChannel("sfx", v); } },
      { id: "rumble", group: "controller", label: "RUMBLE", values: [1, 0.5, 0], names: ["full", "half", "off"], hint: "how strongly a controller shakes", has: function () { return true; }, get: function () { return rumbleScale; }, set: function (v) { rumbleScale = Math.max(0, Math.min(1, num(v, 1))); } },
      { id: "feel", group: "controller", label: "CONTROLLER FEEL", values: ["fast", "normal", "precise", "relaxed"], names: ["fast", "normal", "precise", "relaxed"], hint: "fast answers the lightest touch, precise aims finely, relaxed forgives a resting thumb", has: function () { return true; }, get: function () { return controllersNS.feel; }, set: function (v) { controllersNS.feel = v; } },
      { id: "threshold", group: "controller", label: "BUTTON PRESS", values: ["auto", 0.05, 0.1, 0.2, 0.4, 0.6], names: ["auto", "instant", "light", "normal", "firm", "hard"], hint: "how far down a button or a trigger counts as pressed; auto measures your controller", has: function () { return true; }, get: function () { return pressAt; }, set: function (v) { pressAt = pressSetting(v); } },
      { id: "deadzone", group: "controller", label: "STICK REST", values: ["auto", 0, 0.05, 0.1, 0.15, 0.25, 0.35], names: ["auto", "none", "tiny", "small", "normal", "wide", "widest"], hint: "wider for a worn stick that drifts; auto measures your sticks", has: function () { return true; }, get: function () { return defaultDeadzone; }, set: function (v) { defaultDeadzone = restSetting(v, 0.15); } },
      { id: "curve", group: "controller", label: "STICK FEEL", values: [0.7, 1, 1.5, 2], names: ["quick", "straight", "fine", "finer"], hint: "finer makes small movements smaller, quick makes them bigger", has: function () { return true; }, get: function () { return defaultCurve; }, set: function (v) { defaultCurve = curveSetting(v); } }
    ];
    lib.extraSettingRows = [];
    function allRows() { return lib.extraSettingRows.length ? SETTING_ROWS.concat(lib.extraSettingRows) : SETTING_ROWS; }
    function settingRows() { return allRows().filter(function (r) { return r.has(); }); }
    function sameValue(a, b) { return a === b || (typeof a === "number" && typeof b === "number" && Math.abs(a - b) < 0.0001) || String(a) === String(b); }
    function nameOf(r, v) {
      for (var i = 0; i < r.values.length; i++) if (sameValue(r.values[i], v)) return typeof r.names === "function" ? r.names(r.values[i]) : r.names ? r.names[i] : String(r.values[i]);
      return typeof r.names === "function" ? r.names(v) : String(v);
    }
    function valueName(r) { return nameOf(r, r.get()); }
    function readKept() {
      if (keptSettings) return keptSettings;
      keptSettings = {};
      try { var raw = eng.storage.getItem(SETTINGS_STORE); if (raw) keptSettings = (typeof raw === "string" ? JSON.parse(raw) : raw) || {}; } catch (e) { keptSettings = {}; }
      if (!keptSettings || typeof keptSettings !== "object") keptSettings = {};
      return keptSettings;
    }
    function writeKept() { try { eng.storage.setItem(SETTINGS_STORE, JSON.stringify(keptSettings || {})); } catch (e) { } }
    function applyKept() {
      var rows = allRows(), kept = readKept(), i;
      startSettings = {};
      for (i = 0; i < rows.length; i++) if (rows[i].values) startSettings[rows[i].id] = rows[i].get();
      for (i = 0; i < rows.length; i++) {
        var r = rows[i];
        if (!r.values || kept[r.id] === undefined) continue;
        var kv = kept[r.id], on = false, j;
        for (j = 0; j < r.values.length; j++) if (sameValue(r.values[j], kv)) on = true;
        if (!on) {
          if (typeof kv !== "number") continue;
          var best = null;
          for (j = 0; j < r.values.length; j++) if (typeof r.values[j] === "number" && (best === null || Math.abs(r.values[j] - kv) < Math.abs(best - kv))) best = r.values[j];
          if (best === null) continue;
          kv = kept[r.id] = best;
        }
        try { r.set(kv); } catch (e) { }
      }
    }
    function settingsDefaults() {
      var rows = allRows();
      for (var i = 0; i < rows.length; i++) if (rows[i].values && startSettings && startSettings[rows[i].id] !== undefined) { try { rows[i].set(startSettings[rows[i].id]); } catch (e) { } }
      keptSettings = {};
      writeKept();
    }
    function changeSetting(r, step) {
      var v = r.get(), at = -1, i;
      for (i = 0; i < r.values.length; i++) if (sameValue(r.values[i], v)) at = i;
      at = at < 0 ? 0 : (at + step + r.values.length) % r.values.length;
      try { r.set(r.values[at]); } catch (e) { return; }
      readKept()[r.id] = r.values[at];
      writeKept();
    }

    var held = null, heldAt = 0, everyTick = [];
    function tiberCall(fn, self) { return callFunctionValue(fn, [], self === undefined ? null : self, { engine: eng }); }
    function fieldFn(o, k) { var f = o !== null && typeof o === "object" ? o[k] : null; return f && f.__tiberFn ? f : null; }
    function runEveryTick() {
      if (eng.simulating) return;
      for (var i = 0; i < everyTick.length; i++) tiberCall(everyTick[i].fn);
    }
    lib.runEveryTick = runEveryTick;
    lib.isHeld = function () { return !!held && !eng.simulating; };
    lib.settingsHold = function () {
      if (eng.simulating || !held) return false;
      lib.pollPads();
      if (lib.stepKeys) lib.stepKeys();
      runEveryTick();
      var up = fieldFn(held, "update");
      if (held && up && tickNow - heldAt >= 1) tiberCall(up, held);
      return true;
    };
    function drawHeld() {
      var d = fieldFn(held, "draw");
      if (!d) return;
      var cam = { x: eng.camera.x, y: eng.camera.y }, op = eng.renderState.opacity, ns = api.nativeScreen;
      var font = ns && typeof ns.getFont === "function" ? ns.getFont() : null;
      eng.camera.x = 0; eng.camera.y = 0;
      try { tiberCall(d, held); } finally {
        eng.camera.x = cam.x; eng.camera.y = cam.y; eng.renderState.opacity = op;
        if (font && ns.getFont() !== font) ns.setFont(font);
      }
    }
    var holdNS = {
      hold: function (screen) {
        if (screen === null || screen === undefined) { held = null; return null; }
        if (typeof screen !== "object") fail("Tiber.hold(screen) needs a data or an object with update() and draw(): Tiber.hold(menu)");
        if (held !== screen) heldAt = tickNow;
        held = screen;
        return null;
      },
      release: function (screen) { if (screen === undefined || screen === null || screen === held) held = null; return null; },
      everyTick: function (fn) {
        if (!fn || !fn.__tiberFn) fail("Tiber.everyTick(fn) needs a function: Tiber.everyTick(watchKeys)");
        var site = fn.meta ? fn.meta.file + ":" + fn.meta.line : null;
        for (var i = 0; i < everyTick.length; i++) if ((site && everyTick[i].site === site) || everyTick[i].fn === fn) { everyTick[i].fn = fn; return null; }
        everyTick.push({ fn: fn, site: site });
        return null;
      }
    };
    var settingsNS = {};
    hidden(settingsNS, "__engine", true);
    var settingsScreen = null;
    Object.defineProperty(settingsNS, "screen", { get: function () { return settingsScreen; }, set: function (v) { settingsScreen = v === undefined ? null : v; }, enumerable: true });
    function screenCall(name) {
      var f = fieldFn(settingsScreen, name);
      if (f) return tiberCall(f, settingsScreen);
      if (!toldNoScreen && name === "open") { toldNoScreen = true; eng.logUnknown("Tiber.settings.open() shows the screen of the Settings library: add it to the project (Import Libraries, Settings)"); }
      return null;
    }
    settingsNS.open = function () { screenCall("open"); return null; };
    settingsNS.close = function () { screenCall("close"); return null; };
    Object.defineProperty(settingsNS, "isOpen", { get: function () { return !!(settingsScreen && held === settingsScreen); }, enumerable: true });
    Object.defineProperty(settingsNS, "key", { get: function () { return settingsKey; }, set: function (v) { settingsKey = v === null || v === undefined || v === false ? null : String(v).toLowerCase(); }, enumerable: true });
    Object.defineProperty(settingsNS, "combo", { get: function () { return settingsCombo; }, set: function (v) { settingsCombo = !!v; }, enumerable: true });
    Object.defineProperty(settingsNS, "comboHeld", { get: function () { return settingsCombo && comboTicks === 45; }, enumerable: true });
    Object.defineProperty(settingsNS, "rumble", { get: function () { return rumbleScale; }, set: function (v) { rumbleScale = Math.max(0, Math.min(1, num(v, 1))); }, enumerable: true });
    Object.defineProperty(settingsNS, "changed", { get: function () { return Object.keys(readKept()); }, enumerable: true });
    settingsNS.reset = function () { settingsDefaults(); return null; };
    Object.defineProperty(settingsNS, "lines", { get: function () {
      return settingRows().filter(function (r) { return r.values; }).map(function (r) {
        return { name: r.id, group: r.group || "more", label: r.label, choices: r.values.slice(), names: r.values.map(function (v) { return String(nameOf(r, v)); }), hint: r.hint || "" };
      });
    }, enumerable: true });
    function rowNamed(name) {
      var rows = allRows(), k = String(name);
      for (var i = 0; i < rows.length; i++) if (rows[i].values && rows[i].id === k) return rows[i];
      fail("Tiber.settings has no line called '" + name + "': try frameRate, resolution, renderScale, shaderScale, motion, music, sounds, rumble, feel, threshold, deadzone or curve");
    }
    settingsNS.get = function (name) { return rowNamed(name).get(); };
    settingsNS.set = function (name, value) { var r = rowNamed(name); r.set(value); readKept()[r.id] = r.get(); writeKept(); return null; };
    settingsNS.next = function (name) { var r = rowNamed(name); changeSetting(r, 1); return r.get(); };
    settingsNS.previous = function (name) { var r = rowNamed(name); changeSetting(r, -1); return r.get(); };
    settingsNS.name = function (name) { return String(valueName(rowNamed(name))); };
    settingsNS.toTiberString = function () { return "Tiber.settings (" + (settingsNS.isOpen ? "open" : "closed") + ")"; };

    var baseEngineUI = lib.drawEngineUI;
    lib.drawEngineUI = function () {
      if (baseEngineUI) baseEngineUI();
      if (held) drawHeld();
      if (setup) drawSetup();
      else if (notice) drawNotice();
    };

    var baseInstallMore = lib.installMore;
    lib.installMore = function (Gl) {
      if (baseInstallMore) baseInstallMore(Gl);
      Gl.controllers = controllersNS;
      if (Gl.Tiber && !Object.getOwnPropertyDescriptor(Gl.Tiber, "settings")) Object.defineProperty(Gl.Tiber, "settings", { value: settingsNS, enumerable: true, writable: false, configurable: true });
      if (Gl.Tiber && !Object.getOwnPropertyDescriptor(Gl.Tiber, "hold")) {
        Object.defineProperty(Gl.Tiber, "hold", { value: holdNS.hold, enumerable: true, writable: false, configurable: true });
        Object.defineProperty(Gl.Tiber, "release", { value: holdNS.release, enumerable: true, writable: false, configurable: true });
        Object.defineProperty(Gl.Tiber, "everyTick", { value: holdNS.everyTick, enumerable: true, writable: false, configurable: true });
        Object.defineProperty(Gl.Tiber, "held", { get: function () { return held; }, enumerable: true, configurable: true });
        Object.defineProperty(Gl.Tiber, "bindings", { get: function () { return lib.bindingList ? lib.bindingList() : []; }, enumerable: true, configurable: true });
      }
    };
    var baseReset = lib.resetMore;
    lib.resetMore = function () {
      if (baseReset) baseReset();
      setup = null;
      notice = null;
      setupKey = null;
      settings = null; settingsKey = null; settingsCombo = false; rumbleScale = 1; comboTicks = 0; keptSettings = null; startSettings = null; settingsApplied = false;
      held = null; everyTick = []; settingsScreen = null; toldNoScreen = false;
      pressAt = PRESS; stickAt = STICK; defaultCurve = 1;
      for (var i = 0; i < slots.length; i++) { slots[i].press = null; slots[i].stick = null; slots[i].th = null; slots[i].curve = null; }
      stopFast();
    };
    lib.features.push("controllers", "controller", "gamepad", "rumble", "controller setup", "button prompts", "button repeat", "thresholds", "touchpad", "back buttons", "settings", "settings screen", "hold", "every tick");
    function round3(v) { return Math.round(v * 1000) / 1000; }
    lib.padSnapshot = function () {
      var parts = [];
      for (var i = 0; i < slots.length; i++) {
        var s = slots[i];
        if (!s.connected) continue;
        var held = [];
        for (var k = 0; k < BUTTONS.length; k++) if (s.down[BUTTONS[k]] === 1) held.push(BUTTONS[k]);
        var a = s.axes, ax = [a.leftX, a.leftY, a.rightX, a.rightY, a.lt, a.rt];
        if (!held.length && ax.every(function (v) { return v === 0; })) continue;
        parts.push(i + ":" + held.join(",") + ":" + ax.map(round3).join(","));
      }
      return parts.length ? parts.join("|") : null;
    };
    lib.applyRecordedPads = function (str) {
      var bySlot = Object.create(null), top = -1;
      if (str) str.split("|").forEach(function (p) { var f = p.split(":"); bySlot[f[0]] = f; top = Math.max(top, +f[0]); });
      while (slots.length <= top) slots.push(newSlot(slots.length));
      for (var i = 0; i < slots.length; i++) {
        var s = slots[i], f = bySlot[i];
        if (!s.recorded && !f) continue;
        if (f && !s.connected) { s.connected = true; s.id = s.id || "recorded controller " + i; s.index = -1; }
        var was = s.recorded || Object.create(null);
        s.prev = was;
        s.cur = Object.create(null);
        for (var k = 0; k < BUTTONS.length; k++) s.cur[BUTTONS[k]] = 0;
        var ax = f && f[2] ? f[2].split(",").map(Number) : [0, 0, 0, 0, 0, 0];
        if (f && f[1]) f[1].split(",").forEach(function (b) { s.cur[b] = 1; });
        s.axes.leftX = ax[0] || 0; s.axes.leftY = ax[1] || 0; s.axes.rightX = ax[2] || 0; s.axes.rightY = ax[3] || 0;
        s.axes.lt = ax[4] || 0; s.axes.rt = ax[5] || 0;
        if (s.axes.lt) s.cur.lt = s.axes.lt;
        if (s.axes.rt) s.cur.rt = s.axes.rt;
        derive(s);
        s.recorded = str ? s.cur : null;
      }
    };
    lib.padsSave = function () {
      return slots.map(function (s) { return { s: s, cur: Object.assign(Object.create(null), s.cur), prev: Object.assign(Object.create(null), s.prev), down: Object.assign(Object.create(null), s.down), was: Object.assign(Object.create(null), s.was), sd: s.sd.slice(), axes: Object.assign({}, s.axes), recorded: s.recorded || null, connected: s.connected, ticks: Object.assign(Object.create(null), s.ticks), lastHeld: Object.assign(Object.create(null), s.lastHeld), sinceHit: Object.assign(Object.create(null), s.sinceHit), prevHit: Object.assign(Object.create(null), s.prevHit) }; });
    };
    lib.padsRestore = function (saved) {
      saved.forEach(function (k) { k.s.cur = k.cur; k.s.prev = k.prev; k.s.down = k.down; k.s.was = k.was; k.s.sd = k.sd; k.s.axes = k.axes; k.s.recorded = k.recorded; k.s.connected = k.connected; k.s.ticks = k.ticks; k.s.lastHeld = k.lastHeld; k.s.sinceHit = k.sinceHit; k.s.prevHit = k.prevHit; });
    };
    lib.padSlots = function () { return slots; };
    lib.padHub = function () { return hub; };
    startDirect();
    lib.padSetup = function () { return setup; };
  }

  return { install: install, identify: identify, parseId: parseId, canon: canon, LABELS: LABELS, BUTTONS: BUTTONS, NintendoHub: NintendoHub, NintendoDevice: NintendoDevice, PlainDevice: PlainDevice, rumbleBytes: rumbleBytes, mergeDirect: mergeDirect, plainKind: plainKind, NIN_VENDOR: NIN_VENDOR };
})();

