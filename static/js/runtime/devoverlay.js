this.DevOverlay = (function() {
  function DevOverlay(runtime) {
    var err;
    this.runtime = runtime;
    this.visible = false;
    try {
      this.visible = (window.PageStorage || window.localStorage).getItem(this.storeKey()) === "1";
    } catch (error) {
      err = error;
    }
    this.stats = new FrameStats();
    this.frames = [];
    this.works = [];
    this.last_frame = 0;
    this.last_text = 0;
    this.text = [];
    this.colors = [];
    this.width = 268;
    this.height = 200;
    this.key = null;
    document.addEventListener("keydown", ((function(_this) {
      return function(event) {
        var base, key, ref, t;
        key = _this.key;
        if ((key == null) && (typeof (base = _this.runtime).frozenTiber === "function" ? base.frozenTiber() : void 0)) {
          key = "f3";
        }
        if ((key == null) || event.repeat) {
          return;
        }
        t = event.target;
        if ((t != null) && (((ref = t.tagName) === "INPUT" || ref === "TEXTAREA" || ref === "SELECT") || t.isContentEditable)) {
          return;
        }
        if (DevOverlay.matches(key, event)) {
          if (/^f\d+$/.test(key) || key === "tab") {
            event.preventDefault();
          }
          return _this.toggle();
        }
      };
    })(this)), true);
  }

  DevOverlay.prototype.useKey = function(name) {
    var n;
    n = DevOverlay.keyName(name);
    return this.key = n.length > 0 ? n : null;
  };

  DevOverlay.keyName = function(name) {
    var n;
    n = String(name != null ? name : "").toLowerCase().replace(/[\s_-]/g, "");
    switch (n) {
      case "esc":
        return "escape";
      case "return":
        return "enter";
      case "`":
        return "backquote";
      case " ":
        return "space";
      case "up":
      case "down":
      case "left":
      case "right":
        return "arrow" + n;
      default:
        return n;
    }
  };

  DevOverlay.matches = function(key, event) {
    var c, k;
    k = DevOverlay.keyName(event.key === " " ? "space" : event.key);
    c = String(event.code || "").toLowerCase();
    if (k === key || c === key) {
      return true;
    }
    c = c.replace(/^(key|digit|numpad)/, "");
    return c === key;
  };

  DevOverlay.prototype.storeKey = function() {
    if (window.PageKey != null) {
      return window.PageKey("ms_dev_overlay");
    } else {
      return "ms_dev_overlay";
    }
  };

  DevOverlay.prototype.toggle = function(show) {
    var err;
    this.visible = show != null ? !!show : !this.visible;
    try {
      (window.PageStorage || window.localStorage).setItem(this.storeKey(), this.visible ? "1" : "0");
    } catch (error) {
      err = error;
    }
    if (!this.visible && (this.panel != null)) {
      return this.panel.style.display = "none";
    }
  };

  DevOverlay.prototype.tick = function(time) {
    return this.stats.tick(time);
  };

  DevOverlay.prototype.frame = function(update_ms, draw_ms, steps) {
    var now;
    now = performance.now();
    this.stats.frame(now, update_ms, draw_ms, steps);
    if (this.last_frame > 0) {
      this.frames.push(now - this.last_frame);
      this.works.push(update_ms + draw_ms);
      if (this.frames.length > 480) {
        this.frames.shift();
        this.works.shift();
      }
    }
    this.last_frame = now;
    if (this.visible) {
      this.render(now);
    }
  };

  DevOverlay.prototype.aim = function() {
    var m, ref, ref1, ref2, system;
    system = (ref = this.runtime.vm) != null ? (ref1 = ref.context) != null ? (ref2 = ref1.global) != null ? ref2.system : void 0 : void 0 : void 0;
    switch (this.runtime.frame_rate_override) {
      case "60":
        return 60;
      case "120":
        return 120;
      case "240":
        return 240;
      case "auto":
        return 0;
    }
    m = system != null ? system.max_fps : void 0;
    if ((m != null) && m > 0) {
      return m;
    } else {
      return 0;
    }
  };

  DevOverlay.prototype.read = function() {
    var r;
    r = this.stats.read(performance.now(), this.aim(), this.runtime.unlocked > 0);
    r.verdict = this.stats.verdict(r);
    return r;
  };

  DevOverlay.prototype.createCanvas = function() {
    var c, fps, j, label, len, len1, len2, name, o, p, q, ref, ref1, ref2, ref3, ref4, s, ticks, value;
    this.panel = document.createElement("div");
    p = this.panel.style;
    p.position = "fixed";
    p.left = "6px";
    p.top = "6px";
    p.zIndex = "100000";
    p.pointerEvents = "none";
    p.transformOrigin = "0 0";
    this.canvas = document.createElement("canvas");
    s = this.canvas.style;
    s.display = "block";
    s.borderRadius = "6px 6px 0 0";
    this.panel.appendChild(this.canvas);
    this.controls = document.createElement("div");
    c = this.controls.style;
    c.boxSizing = "border-box";
    c.padding = "5px 6px";
    c.background = "rgba(10,12,20,0.88)";
    c.borderRadius = "0 0 6px 6px";
    c.font = "11px monospace";
    c.color = "#C8CCD8";
    c.pointerEvents = "auto";
    c.userSelect = "none";
    c.whiteSpace = "nowrap";
    this.controls.innerHTML = "<div style=\"display:flex;align-items:center;margin-bottom:4px\"><span style=\"width:64px;flex:none\">pictures</span><span data-group=\"fps\" style=\"display:flex\"></span></div>\n<div style=\"display:flex;align-items:center\"><span style=\"width:64px;flex:none\">updates</span><span data-group=\"ticks\" style=\"display:flex\"></span></div>\n<div data-note style=\"margin-top:4px;color:#8890A8;line-height:14px;white-space:normal\"></div>";
    fps = this.controls.querySelector('[data-group="fps"]');
    ref = [["GAME", "game"], ["60", "60"], ["120", "120"], ["240", "240"], ["AUTO", "auto"]];
    for (j = 0, len = ref.length; j < len; j++) {
      ref1 = ref[j], label = ref1[0], value = ref1[1];
      fps.appendChild(this.makeButton(label, "fps", value));
    }
    ticks = this.controls.querySelector('[data-group="ticks"]');
    ref2 = [["GAME", "game"], ["60", "60"], ["120", "120"], ["240", "240"], ["AUTO", "auto"]];
    for (o = 0, len1 = ref2.length; o < len1; o++) {
      ref3 = ref2[o], label = ref3[0], value = ref3[1];
      ticks.appendChild(this.makeButton(label, "ticks", value));
    }
    ref4 = ["mousedown", "mouseup", "click", "touchstart", "touchend", "pointerdown", "pointerup", "wheel"];
    for (q = 0, len2 = ref4.length; q < len2; q++) {
      name = ref4[q];
      this.controls.addEventListener(name, (function(e) {
        return e.stopPropagation();
      }), false);
    }
    this.panel.appendChild(this.controls);
    document.body.appendChild(this.panel);
    this.context = this.canvas.getContext("2d");
    return this.showSwitches();
  };

  DevOverlay.prototype.makeButton = function(label, group, value) {
    var b, st;
    b = document.createElement("span");
    b.textContent = label;
    b.dataset.group = group;
    b.dataset.value = value;
    st = b.style;
    st.display = "inline-block";
    st.flex = "none";
    st.minWidth = "34px";
    st.boxSizing = "border-box";
    st.textAlign = "center";
    st.padding = "2px 5px";
    st.marginRight = "3px";
    st.borderRadius = "3px";
    st.cursor = "pointer";
    st.background = "rgba(255,255,255,0.08)";
    b.addEventListener("click", (function(_this) {
      return function(e) {
        e.stopPropagation();
        if (b.dataset.locked) {
          return;
        }
        if (group === "fps") {
          _this.runtime.setFrameRate(value);
        } else {
          _this.runtime.setTickRate(value);
        }
        return _this.showSwitches();
      };
    })(this));
    return b;
  };

  DevOverlay.prototype.showSwitches = function() {
    var b, flexible, fps, hz, j, len, locked, note, on_, past, rate, ref, ref1, ref2, ref3, ref4, system, text, ticks;
    if (this.controls == null) {
      return;
    }
    system = (ref = this.runtime.vm) != null ? (ref1 = ref.context) != null ? (ref2 = ref1.global) != null ? ref2.system : void 0 : void 0 : void 0;
    fps = this.runtime.frame_rate_override || "game";
    flexible = !!(system != null ? system.tick_rate_flexible : void 0);
    ticks = flexible ? this.runtime.tick_rate_override || "game" : "game";
    hz = this.stats.bestHz > 0 ? this.stats.screenHz() : 0;
    ref3 = this.controls.querySelectorAll("[data-group]");
    for (j = 0, len = ref3.length; j < len; j++) {
      b = ref3[j];
      if (b.dataset.value == null) {
        continue;
      }
      on_ = b.dataset.group === "fps" ? b.dataset.value === fps : b.dataset.value === ticks;
      locked = b.dataset.group === "ticks" && b.dataset.value !== "game" && !flexible;
      past = b.dataset.group === "fps" && hz > 0 && hz <= 540 && Number(b.dataset.value) > hz * 1.08;
      b.dataset.locked = locked ? "1" : "";
      b.style.background = on_ && past ? "#FFB454" : on_ ? "#5AA0FF" : "rgba(255,255,255,0.08)";
      b.style.color = on_ ? "#0B0B16" : locked ? "#5A5E6E" : past ? "#FFB454" : "#E6E6F0";
      b.style.cursor = locked ? "not-allowed" : "pointer";
      b.title = locked ? "This game counts its own updates (" + ((system != null ? system.update_rate : void 0) || 60) + " a second)" : past ? "More than this " + hz + " Hz screen shows: UNLOCKED, every picture drawn, the newest shown at each refresh" : "";
    }
    note = this.controls.querySelector("[data-note]");
    rate = (system != null ? system.update_rate : void 0) || 60;
    text = flexible ? ("this game runs " + rate + " updates a second") + ((ref4 = this.runtime.tick_rate_override) === "60" || ref4 === "120" || ref4 === "240" ? "" : " (AUTO: 120 on a screen of 110 Hz or more, 240 on one of 230 Hz or more, when the game's work fits)") : "this game is written for " + rate + " updates a second";
    if (note.textContent !== text) {
      return note.textContent = text;
    }
  };

  DevOverlay.prototype.describeLanguage = function() {
    var lang, ref, ref1, ref2, ref3, ref4, ref5, ref6, ref7;
    lang = ((ref = this.runtime.vm) != null ? (ref1 = ref.context) != null ? (ref2 = ref1.global) != null ? (ref3 = ref2.system) != null ? ref3.language : void 0 : void 0 : void 0 : void 0) || "";
    if (((ref4 = this.runtime.vm) != null ? (ref5 = ref4.runner) != null ? (ref6 = ref5.engine) != null ? ref6._engine : void 0 : void 0 : void 0) != null) {
      lang = "TiberScript " + (((ref7 = this.runtime.vm.runner.engine._engine.GLOBALS.Tiber) != null ? ref7.version : void 0) || "");
    }
    return lang;
  };

  DevOverlay.prototype.ms = function(v) {
    if (v >= 10) {
      return v.toFixed(1);
    } else {
      return v.toFixed(2);
    }
  };

  DevOverlay.prototype.refreshText = function() {
    var bad, err, extra, good, head, j, l, len, len1, line, lines, mode, name, o, override, part, plain, r, rate, ref, ref1, ref2, ref3, ref4, ref5, ref6, ref7, screen, system, tick_mode, ticks, value, warn;
    system = (ref = this.runtime.vm) != null ? (ref1 = ref.context) != null ? (ref2 = ref1.global) != null ? ref2.system : void 0 : void 0 : void 0;
    r = this.read();
    screen = this.runtime.screen;
    rate = (system != null ? system.update_rate : void 0) || 60;
    ticks = Math.min(r.fps * r.steps, rate);
    override = this.runtime.frame_rate_override;
    mode = override === "auto" ? "AUTO" : override != null ? override : "GAME";
    tick_mode = (system != null ? system.tick_rate_mode : void 0) != null ? String(system.tick_rate_mode).toUpperCase() : String(rate);
    good = "#9FE870";
    warn = "#FFB454";
    bad = "#FF6B6B";
    plain = "#E6E6F0";
    head = r.fps >= r.aim * 0.95 ? good : r.fps >= r.aim * 0.75 ? warn : bad;
    lines = [[(Math.round(r.fps)) + " fps   " + (Math.round(ticks)) + " updates a second", head], [(r.unsynced ? "screen: no fixed beat   aiming for " + (Math.round(r.aim)) + " fps" : "screen " + r.screenHz + " Hz   aiming for " + (Math.round(r.aim)) + " fps"), plain]];
    if (r.unlocked) {
      lines.push(["UNLOCKED: " + (Math.round(r.aim)) + " pictures a second past this " + r.screenHz + " Hz screen", "#FFB454"]);
      lines.push(["every one is drawn; the screen shows the newest at each refresh", "#FFB454"]);
    }
    lines = lines.concat([["1% low " + (Math.round(r.low)) + " fps   worst " + (r.worst.toFixed(1)) + " ms", r.low < r.aim * 0.8 ? warn : plain], ["dropped frames, last 4 s: " + r.dropped, r.dropped > 0 ? warn : plain], ["frame " + (this.ms(r.frameMs)) + " ms: game " + (this.ms(r.work)) + " + other " + (this.ms(r.rest)), plain], ["update " + (this.ms(r.update)) + " ms   draw " + (this.ms(r.draw)) + " ms   x" + (r.steps.toFixed(2)), plain], ["pictures " + mode + "   updates " + tick_mode, plain], ["canvas " + ((screen != null ? (ref3 = screen.canvas) != null ? ref3.width : void 0 : void 0) || 0) + " x " + ((screen != null ? (ref4 = screen.canvas) != null ? ref4.height : void 0 : void 0) || 0) + "   ratio " + (((screen != null ? screen.ratio : void 0) || 1).toFixed(2)), plain], [(this.describeLanguage()) + "   clock " + (r.clock < 0.01 ? "0.01" : r.clock < 0.1 ? r.clock.toFixed(3) : r.clock.toFixed(1)) + " ms", plain]]);
    extra = system != null ? system.monitor_extra : void 0;
    if (typeof extra === "function") {
      try {
        ref5 = extra() || [];
        for (j = 0, len = ref5.length; j < len; j++) {
          line = ref5[j];
          lines.push([String(line), plain]);
        }
      } catch (error) {
        err = error;
      }
    }
    ref6 = this.runtime.monitor_notes || {};
    for (name in ref6) {
      value = ref6[name];
      lines.push([name + " " + value, "#8CC0FF"]);
    }
    if (performance.memory != null) {
      lines.push(["memory " + ((performance.memory.usedJSHeapSize / 1048576).toFixed(1)) + " MB", plain]);
    }
    if (r.clock >= 1) {
      lines.push(["this browser's clock counts whole ms: times under 1 ms are averages", plain]);
    }
    if (r.verdict) {
      ref7 = this.wrap(r.verdict, 56);
      for (o = 0, len1 = ref7.length; o < len1; o++) {
        part = ref7[o];
        lines.push([part, warn]);
      }
    }
    this.text = (function() {
      var len2, q, results;
      results = [];
      for (q = 0, len2 = lines.length; q < len2; q++) {
        l = lines[q];
        results.push(l[0]);
      }
      return results;
    })();
    this.colors = (function() {
      var len2, q, results;
      results = [];
      for (q = 0, len2 = lines.length; q < len2; q++) {
        l = lines[q];
        results.push(l[1]);
      }
      return results;
    })();
    this.last_read = r;
    this.fit();
    return this.showSwitches();
  };

  DevOverlay.prototype.wrap = function(text, width) {
    var j, len, line, out, ref, word;
    out = [];
    line = "";
    ref = text.split(" ");
    for (j = 0, len = ref.length; j < len; j++) {
      word = ref[j];
      if (line.length > 0 && line.length + 1 + word.length > width) {
        out.push(line);
        line = word;
      } else {
        line = line.length > 0 ? line + " " + word : word;
      }
    }
    if (line.length > 0) {
      out.push(line);
    }
    return out;
  };

  DevOverlay.prototype.fit = function() {
    var c, g, groups, height, j, len, len1, line, o, ref, room, size, switches, w, width;
    c = this.context;
    c.font = "11px monospace";
    w = 0;
    ref = this.text;
    for (j = 0, len = ref.length; j < len; j++) {
      line = ref[j];
      w = Math.max(w, c.measureText(line).width);
    }
    groups = this.controls.querySelectorAll("span[data-group]");
    switches = 0;
    for (o = 0, len1 = groups.length; o < len1; o++) {
      g = groups[o];
      switches = Math.max(switches, 64 + g.scrollWidth + 12);
    }
    width = Math.ceil(Math.max(268, w + 16, switches));
    height = 8 + this.text.length * 14 + 52;
    if (width !== this.width || height !== this.height || (this.ratio == null)) {
      this.width = width;
      this.height = height;
      this.ratio = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
      this.canvas.width = Math.round(width * this.ratio);
      this.canvas.height = Math.round(height * this.ratio);
      this.canvas.style.width = width + "px";
      this.canvas.style.height = height + "px";
      this.controls.style.width = width + "px";
      this.size = null;
    }
    room = Math.min((window.innerWidth - 12) / this.width, (window.innerHeight - 12) / (this.height + (this.controls.offsetHeight || 60)));
    size = Math.min(Math.max(0.6, room), Math.max(1, Math.min(1.4, window.innerWidth / 1400)));
    size = Math.round(size * 100) / 100;
    if (size !== this.size) {
      this.size = size;
      return this.panel.style.transform = "scale(" + size + ")";
    }
  };

  DevOverlay.prototype.render = function(now) {
    var H, W, aim_ms, c, gh, gy, hz, i, j, len, len1, line, ms, n, o, q, r, ref, ref1, ref2, scale, slow_limit, v, w, y;
    if (this.canvas == null) {
      this.createCanvas();
    }
    this.panel.style.display = "block";
    if (now - this.last_text > 250 || !this.text.length) {
      this.last_text = now;
      this.refreshText();
    }
    c = this.context;
    W = this.width;
    H = this.height;
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    c.clearRect(0, 0, W, H);
    c.fillStyle = "rgba(10,12,20,0.78)";
    c.fillRect(0, 0, W, H);
    c.font = "11px monospace";
    c.textBaseline = "top";
    y = 6;
    ref = this.text;
    for (i = j = 0, len = ref.length; j < len; i = ++j) {
      line = ref[i];
      c.fillStyle = this.colors[i] || "#E6E6F0";
      c.fillText(line, 8, y);
      y += 14;
    }
    gy = H - 6;
    gh = 40;
    scale = gh / 50;
    r = this.last_read;
    hz = (r != null ? r.screenHz : void 0) || 60;
    aim_ms = 1000 / ((r != null ? r.aim : void 0) || hz);
    c.strokeStyle = "rgba(255,255,255,0.25)";
    c.beginPath();
    ref1 = [1000 / hz, aim_ms, 33.3];
    for (o = 0, len1 = ref1.length; o < len1; o++) {
      ms = ref1[o];
      c.moveTo(6, gy - Math.min(50, ms) * scale);
      c.lineTo(W - 6, gy - Math.min(50, ms) * scale);
    }
    c.stroke();
    slow_limit = aim_ms * 1.5;
    n = Math.min(this.frames.length, W - 12);
    for (i = q = 0, ref2 = n; q < ref2; i = q += 1) {
      v = this.frames[this.frames.length - n + i];
      w = this.works[this.works.length - n + i];
      c.fillStyle = v > slow_limit ? "#FF6B6B" : "#6BCB77";
      c.fillRect(6 + i, gy - Math.min(50, v) * scale, 1, Math.min(50, v) * scale);
      c.fillStyle = "#5AA0FF";
      c.fillRect(6 + i, gy - Math.min(50, w) * scale, 1, Math.min(50, w) * scale);
    }
  };

  return DevOverlay;

})();
