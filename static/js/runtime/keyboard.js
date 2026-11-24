var KEY_NAMES, KeyboardPlatform;

KEY_NAMES = (function() {
  var c, d, j, l, len, n, names, o, ref;
  names = ["SPACE", "ENTER", "ESCAPE", "TAB", "BACKSPACE", "DELETE", "INSERT", "ARROW_UP", "ARROW_DOWN", "ARROW_LEFT", "ARROW_RIGHT", "UP", "DOWN", "LEFT", "RIGHT", "SHIFT_LEFT", "SHIFT_RIGHT", "CONTROL_LEFT", "CONTROL_RIGHT", "ALT_LEFT", "ALT_RIGHT", "META_LEFT", "META_RIGHT", "CAPS_LOCK", "HOME", "END", "PAGE_UP", "PAGE_DOWN", "MINUS", "EQUAL", "BRACKET_LEFT", "BRACKET_RIGHT", "BACKSLASH", "SEMICOLON", "QUOTE", "BACKQUOTE", "COMMA", "PERIOD", "SLASH", "NUMPAD_ADD", "NUMPAD_SUBTRACT", "NUMPAD_MULTIPLY", "NUMPAD_DIVIDE", "NUMPAD_DECIMAL", "NUMPAD_ENTER"];
  ref = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  for (j = 0, len = ref.length; j < len; j++) {
    c = ref[j];
    names.push(c);
    names.push("KEY_" + c);
  }
  for (d = l = 0; l <= 9; d = ++l) {
    names.push("" + d);
    names.push("DIGIT_" + d);
    names.push("NUMPAD_" + d);
  }
  for (n = o = 1; o <= 12; n = ++o) {
    names.push("F" + n);
  }
  names.push("SHIFT", "CONTROL", "ALT", "META", "PRIMARY");
  return names;
})();

KeyboardPlatform = (function() {
  var pf, ua;
  ua = typeof navigator !== "undefined" && navigator !== null ? String(navigator.userAgent || "") : "";
  pf = typeof navigator !== "undefined" && navigator !== null ? String(((navigator.userAgentData != null) && navigator.userAgentData.platform) || navigator.platform || "") : "";
  if (/CrOS/.test(ua) || /Chrome OS|ChromeOS/i.test(pf)) {
    return "chromeos";
  } else if (/iPhone|iPad|iPod/.test(ua) || (/Mac/.test(pf) && navigator.maxTouchPoints > 1)) {
    return "ios";
  } else if (/Android/.test(ua)) {
    return "android";
  } else if (/Mac/.test(pf) || /Macintosh/.test(ua)) {
    return "mac";
  } else if (/Win/.test(pf) || /Windows/.test(ua)) {
    return "windows";
  } else if (/Linux/.test(pf) || /Linux/.test(ua)) {
    return "linux";
  } else {
    return "other";
  }
})();

this.KeyboardPlatform = KeyboardPlatform;

this.Keyboard = (function() {
  function Keyboard() {
    var j, len, name;
    document.addEventListener("keydown", (function(_this) {
      return function(event) {
        return _this.keydown(event);
      };
    })(this));
    document.addEventListener("keyup", (function(_this) {
      return function(event) {
        return _this.keyup(event);
      };
    })(this));
    window.addEventListener("blur", (function(_this) {
      return function() {
        return _this.reset();
      };
    })(this));
    document.addEventListener("visibilitychange", (function(_this) {
      return function() {
        if (document.hidden) {
          return _this.reset();
        }
      };
    })(this));
    this.platform = KeyboardPlatform;
    this.downKey = {};
    this.keyboard = {
      press: {},
      release: {}
    };
    for (j = 0, len = KEY_NAMES.length; j < len; j++) {
      name = KEY_NAMES[j];
      this.keyboard[name] = 0;
      this.keyboard.press[name] = 0;
      this.keyboard.release[name] = 0;
    }
    this.previous = {};
  }

  Keyboard.prototype.convertCode = function(code) {
    var c, i, j, low, ref, res;
    res = "";
    low = false;
    for (i = j = 0, ref = code.length - 1; 0 <= ref ? j <= ref : j >= ref; i = 0 <= ref ? ++j : --j) {
      c = code.charAt(i);
      if (c === c.toUpperCase() && low) {
        res += "_";
        low = false;
      } else {
        low = true;
      }
      res += c.toUpperCase();
    }
    return res;
  };

  Keyboard.prototype.keydown = function(event) {
    var code, fk, key;
    if (!event.altKey && !event.ctrlKey && !event.metaKey && !/Escape|(F\d+)/.test(event.key)) {
      event.preventDefault();
    }
    code = event.code;
    key = event.key;
    this.keyboard[this.convertCode(code)] = 1;
    if (code) {
      this.downKey[code] = key.toUpperCase();
    }
    this.keyboard[key.toUpperCase()] = 1;
    fk = this.functionKeyOf(event);
    if (fk != null) {
      event.preventDefault();
      this.keyboard[fk] = 1;
      this.virtualF = fk;
    }
    return this.updateDirectional();
  };

  Keyboard.prototype.keyup = function(event) {
    var code, key, ref;
    code = event.code;
    key = event.key;
    this.keyboard[this.convertCode(code)] = 0;
    this.keyboard[key.toUpperCase()] = 0;
    if (code && (this.downKey[code] != null)) {
      this.keyboard[this.downKey[code]] = 0;
      delete this.downKey[code];
    }
    if ((this.virtualF != null) && (/^Digit|^Control|^Shift/.test(code) || !(event.ctrlKey && event.shiftKey))) {
      this.keyboard[this.virtualF] = 0;
      this.virtualF = null;
    }
    if (key === "Meta" && ((ref = this.platform) === "mac" || ref === "ios")) {
      this.reset();
    }
    return this.updateDirectional();
  };

  Keyboard.prototype.functionKeyOf = function(event) {
    var m, n;
    if (!(event.ctrlKey && event.shiftKey) || event.altKey || event.metaKey) {
      return null;
    }
    m = /^Digit(\d)$/.exec(event.code || "");
    if (m == null) {
      return null;
    }
    n = m[1] | 0;
    return "F" + (n === 0 ? 10 : n);
  };

  Keyboard.prototype.updateDirectional = function() {
    var k, ref;
    k = this.keyboard;
    k.SHIFT = k.SHIFT_LEFT || k.SHIFT_RIGHT ? 1 : 0;
    k.CONTROL = k.CONTROL_LEFT || k.CONTROL_RIGHT ? 1 : 0;
    k.ALT = k.ALT_LEFT || k.ALT_RIGHT ? 1 : 0;
    k.META = k.META_LEFT || k.META_RIGHT ? 1 : 0;
    k.PRIMARY = (ref = this.platform) === "mac" || ref === "ios" ? k.META : k.CONTROL;
    this.keyboard.UP = this.keyboard.KEY_W || this.keyboard.ARROW_UP;
    this.keyboard.DOWN = this.keyboard.KEY_S || this.keyboard.ARROW_DOWN;
    this.keyboard.LEFT = this.keyboard.KEY_A || this.keyboard.ARROW_LEFT;
    return this.keyboard.RIGHT = this.keyboard.KEY_D || this.keyboard.ARROW_RIGHT;
  };

  Keyboard.prototype.update = function() {
    var key;
    for (key in this.keyboard.press) {
      this.keyboard.press[key] = 0;
    }
    for (key in this.keyboard.release) {
      this.keyboard.release[key] = 0;
    }
    for (key in this.previous) {
      if (this.previous[key] && !this.keyboard[key]) {
        this.keyboard.release[key] = 1;
      }
    }
    for (key in this.keyboard) {
      if (key === "press" || key === "release") {
        continue;
      }
      if (this.keyboard[key] && !this.previous[key]) {
        this.keyboard.press[key] = 1;
      }
    }
    for (key in this.previous) {
      this.previous[key] = 0;
    }
    for (key in this.keyboard) {
      if (key === "press" || key === "release") {
        continue;
      }
      this.previous[key] = this.keyboard[key];
    }
  };

  Keyboard.prototype.reset = function() {
    var key;
    for (key in this.keyboard) {
      if (key === "press" || key === "release") {
        continue;
      }
      this.keyboard[key] = 0;
    }
    this.downKey = {};
    this.virtualF = null;
  };

  Keyboard.functionKeyName = function(n) {
    if (KeyboardPlatform === "mac" || KeyboardPlatform === "chromeos" || KeyboardPlatform === "ios") {
      return "F" + n + " (or Control Shift " + (n % 10) + ")";
    } else {
      return "F" + n;
    }
  };

  return Keyboard;

})();
