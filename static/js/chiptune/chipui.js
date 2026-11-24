(function (root) {
  "use strict";

  var ChipSynth = root.ChipSynth;
  var S = ChipSynth;


  var THEME = {
    bg: "#181C20",
    bgDeep: "#13171a",
    panel: "hsl(200,20%,20%)",
    bar: "hsl(200,30%,30%)",
    green: "hsl(160,50%,40%)",
    greenHi: "hsl(160,50%,60%)",
    blue: "hsl(200,50%,50%)",
    red: "hsl(0,50%,50%)",
    gold: "hsl(45,90%,60%)",
    text: "rgba(255,255,255,.9)",
    dim: "rgba(255,255,255,.5)",
    faint: "rgba(255,255,255,.18)",
    grid: "#1d2328",
    gridAlt: "#1a1f24",
    gridBeat: "#2a323a",
    gridBar: "#3a4651",
    whiteKey: "#d7dde2",
    blackKey: "#2a3138",
    mono: "\"Ubuntu Mono\", Menlo, Consolas, monospace",
    ui: "\"Source Sans Pro\", Verdana, sans-serif"
  };

  var INST_COLORS = ["#78DC8C", "#FFB050", "#5AA0FF", "#C084FC", "#FF8080", "#F9A8D4", "#FDE68A", "#34D399", "#60A5FA", "#F472B6", "#A3E635", "#FB923C"];


  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function icon(name, extra) {
    var i = el("i", (name.indexOf("fa") === 0 ? name : "fa fa-" + name) + (extra ? " " + extra : ""));
    return i;
  }

  function button(label, cls, onClick, opts) {
    opts = opts || {};
    var b = el("button", "chip-btn" + (cls ? " " + cls : ""));
    b.type = "button";
    if (opts.icon) b.appendChild(icon(opts.icon));
    if (label) b.appendChild(el("span", null, label));
    if (opts.title) b.title = opts.title;
    if (onClick) b.addEventListener("click", onClick);
    return b;
  }

  function toolButton(iconName, label, onClick, title) {
    var b = el("div", "chip-tool-btn");
    b.appendChild(icon(iconName));
    if (label) b.appendChild(el("span", null, label));
    b.title = title || label || "";
    if (onClick) b.addEventListener("click", onClick);
    return b;
  }

  function barButton(iconName, title, onClick, cls) {
    var b = el("div", "chip-bar-btn" + (cls ? " " + cls : ""));
    b.appendChild(icon(iconName));
    b.title = title || "";
    if (onClick) b.addEventListener("click", onClick);
    return b;
  }

  function labelled(text, control, cls) {
    var wrap = el("label", "chip-field" + (cls ? " " + cls : ""));
    wrap.appendChild(el("span", "chip-field-label", text));
    wrap.appendChild(control);
    return wrap;
  }

  function row() {
    var r = el("div", "chip-row");
    for (var i = 0; i < arguments.length; i++) if (arguments[i]) r.appendChild(arguments[i]);
    return r;
  }

  function numberInput(value, min, max, onChange, step) {
    var i = el("input", "chip-number");
    i.type = "number";
    i.value = value;
    i.min = min;
    i.max = max;
    if (step) i.step = step;
    i.addEventListener("change", function () {
      var v = step && step < 1 ? parseFloat(i.value) : parseInt(i.value, 10);
      if (isNaN(v)) v = min;
      v = Math.max(min, Math.min(max, v));
      i.value = v;
      onChange(v);
    });
    i.addEventListener("keydown", function (e) { e.stopPropagation(); });
    return i;
  }

  function textInput(value, onChange, cls) {
    var i = el("input", "chip-text" + (cls ? " " + cls : ""));
    i.type = "text";
    i.value = value;
    i.spellcheck = false;
    if (onChange) i.addEventListener("change", function () { onChange(i.value); });
    i.addEventListener("keydown", function (e) { e.stopPropagation(); });
    return i;
  }

  function slider(value, min, max, onChange, fmt) {
    var wrap = el("span", "chip-slider");
    var r = el("input");
    r.type = "range";
    r.min = min;
    r.max = max;
    r.value = value;
    var out = el("span", "chip-slider-value", fmt ? fmt(value) : String(value));
    r.addEventListener("input", function () {
      var v = parseInt(r.value, 10);
      out.textContent = fmt ? fmt(v) : String(v);
      onChange(v, false);
    });
    r.addEventListener("change", function () { onChange(parseInt(r.value, 10), true); });
    wrap.appendChild(r);
    wrap.appendChild(out);
    return {
      root: wrap, input: r,
      set: function (v) { r.value = v; out.textContent = fmt ? fmt(v) : String(v); }
    };
  }

  function select(options, value, onChange) {
    var s = el("select", "chip-select");
    for (var i = 0; i < options.length; i++) {
      var o = el("option", null, options[i].label);
      o.value = options[i].value;
      s.appendChild(o);
    }
    s.value = value;
    s.addEventListener("change", function () { onChange(s.value); });
    s.addEventListener("keydown", function (e) { e.stopPropagation(); });
    return s;
  }

  function checkbox(label, checked, onChange) {
    var wrap = el("label", "chip-check");
    var c = el("input");
    c.type = "checkbox";
    c.checked = !!checked;
    c.addEventListener("change", function () { onChange(c.checked); });
    wrap.appendChild(c);
    wrap.appendChild(el("span", null, label));
    wrap.input = c;
    return wrap;
  }

  function segmented(options, value, onChange) {
    var wrap = el("div", "chip-seg");
    var buttons = {};
    options.forEach(function (o) {
      var b = el("div", "chip-seg-item");
      if (o.icon) b.appendChild(icon(o.icon));
      if (o.label) b.appendChild(el("span", null, o.label));
      if (o.title) b.title = o.title;
      b.addEventListener("click", function () { set(o.value); onChange(o.value); });
      buttons[o.value] = b;
      wrap.appendChild(b);
    });
    function set(v) { for (var k in buttons) buttons[k].classList.toggle("active", String(k) === String(v)); }
    set(value);
    return { root: wrap, set: set };
  }

  function section(title, opts) {
    opts = opts || {};
    var s = el("div", "chip-section");
    var head = el("div", "chip-section-title");
    if (opts.icon) head.appendChild(icon(opts.icon));
    head.appendChild(el("span", null, title));
    var body = el("div", "chip-section-body");
    s.appendChild(head);
    s.appendChild(body);
    if (opts.collapsible) {
      head.classList.add("collapsible");
      var chevron = icon("chevron-down", "chip-chevron");
      head.appendChild(chevron);
      var open = opts.open !== false;
      var apply = function () { s.classList.toggle("closed", !open); };
      head.addEventListener("click", function () { open = !open; apply(); });
      apply();
    }
    return { root: s, body: body, head: head };
  }

  function hint(text) { return el("div", "chip-hint", text); }

  function hidpi(canvas, w, h) {
    var dpr = Math.min(3, window.devicePixelRatio || 1);
    var W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function popupMenu(anchor, items) {
    closeMenus();
    var m = el("div", "chip-menu");
    items.forEach(function (it) {
      if (it === "-") { m.appendChild(el("div", "chip-menu-sep")); return; }
      var row2 = el("div", "chip-menu-item" + (it.disabled ? " disabled" : ""));
      if (it.icon) row2.appendChild(icon(it.icon));
      row2.appendChild(el("span", null, it.label));
      if (it.hint) row2.appendChild(el("span", "chip-menu-hint", it.hint));
      row2.addEventListener("mousedown", function (e) { e.preventDefault(); e.stopPropagation(); });
      row2.addEventListener("click", function (e) {
        e.stopPropagation();
        if (it.disabled) return;
        closeMenus();
        it.action();
      });
      m.appendChild(row2);
    });
    document.body.appendChild(m);
    var r = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: anchor.x, bottom: anchor.y, top: anchor.y };
    var x = r.left, y = r.bottom + 2;
    var mw = m.offsetWidth, mh = m.offsetHeight;
    if (x + mw > window.innerWidth - 4) x = window.innerWidth - mw - 4;
    if (y + mh > window.innerHeight - 4) y = Math.max(4, r.top - mh - 2);
    m.style.left = x + "px";
    m.style.top = y + "px";
    setTimeout(function () { document.addEventListener("mousedown", closeMenus, { once: true }); }, 0);
    return m;
  }

  function closeMenus() {
    var list = document.querySelectorAll(".chip-menu");
    for (var i = 0; i < list.length; i++) list[i].remove();
  }


  var ChipAudio = {
    context: null,
    current: null,
    master: null,
    analyser: null,

    ensure: function () {
      if (!this.context) {
        var Ctor = window.AudioContext || window.webkitAudioContext;
        if (!Ctor) return null;
        this.context = new Ctor();
        this.master = this.context.createGain();
        this.master.gain.value = 0.9;
        this.analyser = this.context.createAnalyser();
        this.analyser.fftSize = 2048;
        this.master.connect(this.analyser);
        this.analyser.connect(this.context.destination);
      }
      if (this.context.state === "suspended") this.context.resume();
      return this.context;
    },

    sampleRate: function () {
      var ctx = this.ensure();
      return ctx ? ctx.sampleRate : 44100;
    },

    play: function (samples, onEnded, rate) {
      var ctx = this.ensure();
      if (!ctx || !samples || samples.length === 0) return null;
      this.stop();
      StreamPlayer.stopAll();
      var buf = ctx.createBuffer(samples.right ? 2 : 1, samples.length, rate || ctx.sampleRate);
      buf.getChannelData(0).set(samples);
      if (samples.right) buf.getChannelData(1).set(samples.right);
      var src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.master);
      var self = this;
      src.onended = function () {
        if (self.current === src) self.current = null;
        if (onEnded) onEnded();
      };
      src.start();
      this.current = src;
      this.startedAt = ctx.currentTime;
      this.duration = samples.length / (rate || ctx.sampleRate);
      return src;
    },

    stop: function () {
      if (this.current) {
        try { this.current.onended = null; this.current.stop(); } catch (e) { }
        this.current = null;
      }
    },

    playing: function () { return !!this.current; },

    position: function () {
      if (!this.current || !this.context) return 0;
      return this.context.currentTime - this.startedAt;
    },

    scope: function (n) {
      if (!this.analyser) return null;
      var a = new Float32Array(Math.min(n || 1024, this.analyser.fftSize));
      this.analyser.getFloatTimeDomainData(a);
      return a;
    }
  };


  var CHUNK_FRAMES = 6;
  var AHEAD = 0.3;

  function StreamPlayer() {
    this.sources = [];
    this.chunks = [];
    this.timer = null;
    this.renderer = null;
    this.active = false;
  }

  StreamPlayer.all = [];
  StreamPlayer.stopAll = function () { StreamPlayer.all.forEach(function (p) { p.stop(true); }); };

  ChipAudio.studios = [];
  ChipAudio.register = function (studio) {
    if (this.studios.indexOf(studio) < 0) this.studios.push(studio);
  };
  ChipAudio.stopAll = function () {
    this.studios.forEach(function (s) { try { s.stop(true); } catch (e) { } });
    StreamPlayer.stopAll();
    this.stop();
  };
  root.ChipStudioStopAll = function () { ChipAudio.stopAll(); };

  StreamPlayer.prototype.start = function (song, opts) {
    var ctx = ChipAudio.ensure();
    if (!ctx) return false;
    this.stop(true);
    ChipAudio.stop();
    StreamPlayer.stopAll();
    if (StreamPlayer.all.indexOf(this) < 0) StreamPlayer.all.push(this);
    opts = opts || {};
    this.opts = opts;
    this.rate = ctx.sampleRate;
    this.renderer = new S.SongRenderer(song, this.rate, {
      startRow: opts.startRow || 0, loop: !!opts.loop, mute: opts.mute || {}, levels: true
    });
    this.channels = this.renderer.channels;
    this.t0 = ctx.currentTime + 0.05;
    this.until = this.t0;
    this.chunks = [];
    this.sources = [];
    this.active = true;
    this.limit = 0;
    var self = this;
    this.pump();
    this.timer = setInterval(function () { self.pump(); }, 30);
    return true;
  };

  StreamPlayer.prototype.pump = function () {
    if (!this.active) return;
    var ctx = ChipAudio.context, r = this.renderer;
    var now = ctx.currentTime;
    if (this.until < now) this.until = now + 0.03;
    var guard = 0;
    while (!r.done && this.until < now + AHEAD && guard++ < 20) {
      var c = r.chunk(CHUNK_FRAMES, true);
      if (!c.samples.length) break;
      var data = c.samples, right = c.right;
      softCeiling(data);
      if (right) softCeiling(right);
      var buf = ctx.createBuffer(right ? 2 : 1, data.length, this.rate);
      buf.getChannelData(0).set(data);
      if (right) buf.getChannelData(1).set(right);
      var src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ChipAudio.master);
      src.start(this.until);
      this.sources.push({ src: src, end: this.until + data.length / this.rate });
      this.chunks.push({ time: this.until, dur: data.length / this.rate, rows: c.rows, levels: c.levels, samples: data });
      this.until += data.length / this.rate;
    }
    while (this.chunks.length > 40 && this.chunks[0].time + this.chunks[0].dur < now - 0.5) this.chunks.shift();
    this.sources = this.sources.filter(function (s) { return s.end > now - 0.1; });
    if (r.done && now > this.until + 0.05) {
      var cb = this.opts.onEnd;
      this.stop(true);
      if (cb) cb();
    }
  };

  function softCeiling(data) {
    for (var i = 0; i < data.length; i++) {
      var v = data[i];
      if (v > 0.85) data[i] = 0.85 + 0.15 * Math.tanh((v - 0.85) / 0.15);
      else if (v < -0.85) data[i] = -0.85 - 0.15 * Math.tanh((-v - 0.85) / 0.15);
    }
  }

  StreamPlayer.prototype.stop = function (silent) {
    this.active = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.sources.forEach(function (s) { try { s.src.stop(); } catch (e) { } });
    this.sources = [];
  };

  StreamPlayer.prototype.now = function () {
    if (!this.active || !ChipAudio.context) return null;
    var t = ChipAudio.context.currentTime;
    for (var i = this.chunks.length - 1; i >= 0; i--) {
      var c = this.chunks[i];
      if (t >= c.time) {
        var f = Math.min(c.rows.length - 1, Math.floor((t - c.time) / c.dur * c.rows.length));
        return { row: c.rows[Math.max(0, f)], levels: c.levels ? c.levels[Math.max(0, f)] : null };
      }
    }
    var first = this.chunks[0];
    return first ? { row: first.rows[0], levels: null } : null;
  };


  function EnvelopeEditor(opts) {
    this.min = opts.min;
    this.max = opts.max;
    this.height = opts.height || 120;
    this.signed = opts.signed || false;
    this.canLoop = opts.canLoop !== false;
    this.canRelease = opts.canRelease !== false;
    this.onChange = opts.onChange || function () { };
    this.onEdit = opts.onEdit || function () { };
    this.labels = opts.labels || null;
    this.env = null;
    this.accent = opts.accent || "#78DC8C";
    this.mode = "draw";
    this.playhead = -1;

    this.root = el("div", "chip-env");
    this.canvas = el("canvas", "chip-env-canvas");
    this.root.appendChild(this.canvas);

    this.readout = el("div", "chip-env-readout", "");
    this.root.appendChild(this.readout);

    this.bindEvents();
  }

  EnvelopeEditor.prototype.setEnvelope = function (env) {
    this.env = env;
    this.draw();
  };

  EnvelopeEditor.prototype.cellFromEvent = function (e) {
    var r = this.canvas.getBoundingClientRect();
    var x = e.clientX - r.left;
    var y = e.clientY - r.top;
    var n = Math.max(1, this.env ? this.env.values.length : 1);
    var w = r.width / n;
    var i = Math.floor(x / w);
    if (i < 0) i = 0;
    if (i >= n) i = n - 1;
    var frac = 1 - (y / r.height);
    var v = Math.round(this.min + frac * (this.max - this.min));
    v = Math.max(this.min, Math.min(this.max, v));
    return { i: i, v: v };
  };

  EnvelopeEditor.prototype.bindEvents = function () {
    var self = this;
    var painting = false, last = null;

    this.canvas.addEventListener("mousedown", function (e) {
      if (!self.env) return;
      e.preventDefault();
      var c = self.cellFromEvent(e);
      self.onEdit();
      if (e.button === 2) {
        self.env.values[c.i] = self.signed ? 0 : (self.min === 0 && self.max === 15 ? 0 : self.min);
      } else if ((e.shiftKey || self.mode === "loop") && self.canLoop) {
        self.env.loop = (self.env.loop === c.i) ? -1 : c.i;
      } else if ((e.altKey || self.mode === "release") && self.canRelease) {
        self.env.release = (self.env.release === c.i) ? -1 : c.i;
      } else {
        painting = true;
        last = c;
        self.env.values[c.i] = c.v;
      }
      self.draw();
      self.onChange(false);
    });

    window.addEventListener("mousemove", function (e) {
      if (!painting || !self.env) return;
      var c = self.cellFromEvent(e);
      if (last && Math.abs(c.i - last.i) > 1) {
        var d = c.i > last.i ? 1 : -1;
        for (var k = last.i + d; k !== c.i; k += d) {
          var t = (k - last.i) / (c.i - last.i);
          self.env.values[k] = Math.round(last.v + (c.v - last.v) * t);
        }
      }
      self.env.values[c.i] = c.v;
      last = c;
      self.draw();
      self.onChange(false);
    });

    window.addEventListener("mouseup", function () {
      if (painting) { painting = false; last = null; self.onChange(true); }
    });

    this.canvas.addEventListener("mousemove", function (e) {
      if (!self.env) return;
      var c = self.cellFromEvent(e);
      var v = self.env.values[c.i];
      var label = self.labels ? (self.labels[v] || v) : v;
      self.readout.textContent = "step " + c.i + " · " + label;
    });
    this.canvas.addEventListener("mouseleave", function () {
      self.readout.textContent = "";
    });
    this.canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  };

  EnvelopeEditor.prototype.draw = function () {
    var c = this.canvas;
    var w = Math.max(80, Math.round(this.root.clientWidth || c.clientWidth || 400));
    var h = this.height;
    var ctx = hidpi(c, w, h);
    ctx.fillStyle = THEME.bgDeep;
    ctx.fillRect(0, 0, w, h);

    if (!this.env) return;
    var n = Math.max(1, this.env.values.length);
    var cw = w / n;
    var range = this.max - this.min;

    ctx.strokeStyle = "rgba(255,255,255,.05)";
    ctx.lineWidth = 1;
    for (var g = 1; g < 4; g++) {
      ctx.beginPath();
      ctx.moveTo(0, Math.round(h * g / 4) + 0.5);
      ctx.lineTo(w, Math.round(h * g / 4) + 0.5);
      ctx.stroke();
    }

    var zeroY = h - ((0 - this.min) / range) * h;
    if (this.signed) {
      ctx.strokeStyle = "rgba(255,255,255,.25)";
      ctx.beginPath();
      ctx.moveTo(0, Math.round(zeroY) + 0.5);
      ctx.lineTo(w, Math.round(zeroY) + 0.5);
      ctx.stroke();
    }

    var loop = this.env.loop, rel = this.env.release;
    for (var i = 0; i < n; i++) {
      var v = this.env.values[i];
      var y = h - ((v - this.min) / range) * h;
      var x = i * cw;

      ctx.fillStyle = (i % 4 === 0) ? "rgba(255,255,255,.035)" : "rgba(255,255,255,.015)";
      ctx.fillRect(x, 0, cw - 1, h);

      var inLoop = loop >= 0 && i >= loop && (rel < 0 || i < rel);
      var afterRel = rel >= 0 && i >= rel;
      ctx.globalAlpha = afterRel ? 0.55 : 1;
      ctx.fillStyle = this.accent;
      if (this.signed) {
        var top = Math.min(y, zeroY);
        var height = Math.max(1, Math.abs(zeroY - y));
        ctx.fillRect(x + 1, top, Math.max(1, cw - 2), height);
      } else {
        ctx.fillRect(x + 1, y, Math.max(1, cw - 2), h - y);
      }
      ctx.globalAlpha = 1;
      if (inLoop) {
        ctx.fillStyle = "rgba(90,160,255,.12)";
        ctx.fillRect(x, 0, cw, 4);
      }
      if (cw >= 16) {
        ctx.fillStyle = "rgba(0,0,0,.55)";
        ctx.font = "10px " + THEME.mono;
        ctx.textAlign = "center";
        var ty = this.signed ? (v >= 0 ? Math.max(10, y + 11) : Math.min(h - 3, y - 3)) : Math.min(h - 3, Math.max(10, y + 11));
        if (Math.abs(h - y) > 12 || this.signed) ctx.fillText(String(v), x + cw / 2, ty);
        ctx.textAlign = "left";
      }
    }

    if (this.playhead >= 0 && this.playhead < n) {
      ctx.fillStyle = "rgba(255,255,255,.18)";
      ctx.fillRect(this.playhead * cw, 0, cw, h);
    }

    function marker(idx, color, letter) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(idx * cw + 1, 0);
      ctx.lineTo(idx * cw + 1, h);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillRect(idx * cw + 1, 0, 14, 12);
      ctx.fillStyle = "#101418";
      ctx.font = "bold 10px " + THEME.ui;
      ctx.fillText(letter, idx * cw + 4, 10);
    }
    if (loop >= 0 && loop < n) marker(loop, "#5AA0FF", "L");
    if (rel >= 0 && rel < n) marker(rel, "#FFB050", "R");
  };

  var ENV_PRESETS = {
    volume: [
      { label: "flat", fn: function (n) { return fill(n, 15); } },
      { label: "decay", fn: function (n) { return ramp(15, 0, n); } },
      { label: "pluck", fn: function (n) { return [15, 13, 10, 8, 6, 5, 4, 3, 2, 1, 0].slice(0, Math.max(2, n)); } },
      { label: "swell", fn: function (n) { return ramp(2, 15, n); } },
      { label: "tremolo", fn: function (n) { return fill(n, 0).map(function (_, i) { return i % 4 < 2 ? 15 : 9; }); }, loop: 0 }
    ],
    arpeggio: [
      { label: "major", fn: function () { return [0, 4, 7]; }, loop: 0 },
      { label: "minor", fn: function () { return [0, 3, 7]; }, loop: 0 },
      { label: "octave", fn: function () { return [0, 12]; }, loop: 0 },
      { label: "drop", fn: function (n) { return ramp(0, -24, Math.max(4, n)); } },
      { label: "rise", fn: function (n) { return ramp(0, 24, Math.max(4, n)); } }
    ],
    pitch: [
      { label: "vibrato", fn: function () { return [0, 4, 8, 4, 0, -4, -8, -4]; }, loop: 0 },
      { label: "bend up", fn: function (n) { return ramp(-32, 0, Math.max(4, n)); } },
      { label: "bend down", fn: function (n) { return ramp(0, -48, Math.max(4, n)); } },
      { label: "wobble", fn: function () { return [0, 16, 0, -16]; }, loop: 0 }
    ],
    duty: [
      { label: "12%", fn: function () { return [0]; } },
      { label: "25%", fn: function () { return [1]; } },
      { label: "50%", fn: function () { return [2]; } },
      { label: "sweep", fn: function () { return [0, 1, 2, 3, 2, 1]; }, loop: 0 }
    ]
  };

  function fill(n, v) { var a = []; for (var i = 0; i < n; i++) a.push(v); return a; }
  function ramp(a, b, n) { var o = []; for (var i = 0; i < n; i++) o.push(Math.round(a + (b - a) * (n <= 1 ? 1 : i / (n - 1)))); return o; }


  var TAB_INFO = {
    volume: { label: "Volume", icon: "volume-up", min: 0, max: 15, accent: "#78DC8C" },
    arpeggio: { label: "Arpeggio", icon: "stream", min: -24, max: 24, signed: true, accent: "#5AA0FF" },
    pitch: { label: "Pitch", icon: "wave-square", min: -64, max: 64, signed: true, accent: "#C084FC" },
    duty: { label: "Duty", icon: "square", min: 0, max: 3, accent: "#FFB050", canRelease: false, labels: S.DUTY_LABELS },
    wave: { label: "Wave", icon: "water", min: 0, max: 63, accent: "#34D399", canLoop: false, canRelease: false },
    mod: { label: "Mod", icon: "random", min: -4, max: 4, signed: true, accent: "#F472B6", canLoop: false, canRelease: false },
    fm: { label: "FM patch", icon: "sliders-h" },
    samples: { label: "Samples", icon: "drum" },
    fm4: { label: "FM operators", icon: "project-diagram" },
    sample: { label: "Sample", icon: "wave-square" },
    mixer: { label: "Mixer", icon: "random", min: 0, max: 3, accent: "#FBBF24", canRelease: false, labels: ["tone+noise", "noise", "tone", "off"] },
    noiseFreq: { label: "Noise", icon: "braille", min: 0, max: 31, accent: "#94A3B8", canRelease: false }
  };

  function tabsForType(type) {
    switch (type) {
      case "vrc7": return ["volume", "arpeggio", "pitch", "fm"];
      case "fds": return ["volume", "arpeggio", "pitch", "wave", "mod"];
      case "n163": return ["volume", "arpeggio", "pitch", "wave"];
      case "s5b": return ["volume", "arpeggio", "pitch", "mixer", "noiseFreq"];
      case "dpcm": return ["samples"];
      case "opn": return ["fm4", "volume", "arpeggio", "pitch", "mixer", "noiseFreq"];
      case "sample": return ["sample", "volume", "arpeggio", "pitch"];
      case "wave": return ["wave", "volume", "arpeggio", "pitch", "duty"];
      default: return ["volume", "arpeggio", "pitch", "duty"];
    }
  }

  function InstrumentPanel(opts) {
    this.opts = opts;
    this.onChange = opts.onChange || function () { };
    this.onEdit = opts.onEdit || function () { };
    this.getChannel = opts.getChannel || function () { return "pulse1"; };
    this.getSong = opts.getSong || function () { return null; };
    this.instrument = null;
    this.tab = "volume";
    this.envHeight = opts.envHeight || 130;
    this.autoPreview = !!opts.autoPreview;

    this.root = el("div", "chip-instrument");
    this.tabsRow = el("div", "chip-tabs");
    this.root.appendChild(this.tabsRow);
    this.editorHost = el("div", "chip-env-host");
    this.root.appendChild(this.editorHost);
    this.toolsRow = el("div", "chip-row chip-env-tools");
    this.root.appendChild(this.toolsRow);
    this.extras = el("div", "chip-extras");
    this.root.appendChild(this.extras);
  }

  InstrumentPanel.prototype.changed = function (committed) {
    this.onChange(committed !== false);
  };

  InstrumentPanel.prototype.edit = function () { this.onEdit(); };

  InstrumentPanel.prototype.setInstrument = function (inst) {
    this.instrument = inst;
    var tabs = inst ? tabsForType(inst.type || "2a03") : [];
    var type = inst ? inst.type || "2a03" : null;
    if (tabs.indexOf(this.tab) < 0 || (type !== this.lastType && (type === "opn" || type === "sample" || type === "wave"))) this.tab = tabs[0] || "volume";
    this.lastType = type;
    this.build();
  };

  InstrumentPanel.prototype.build = function () {
    var self = this, inst = this.instrument;
    this.tabsRow.textContent = "";
    this.editorHost.textContent = "";
    this.toolsRow.textContent = "";
    this.extras.textContent = "";
    this.editor = null;
    if (!inst) { this.editorHost.appendChild(hint("No instrument selected.")); return; }
    var type = inst.type || "2a03";

    tabsForType(type).forEach(function (name) {
      var info = TAB_INFO[name];
      var b = el("div", "chip-tab" + (name === self.tab ? " active" : ""));
      b.appendChild(icon(info.icon));
      b.appendChild(el("span", null, info.label));
      b.addEventListener("click", function () { self.tab = name; self.build(); });
      self.tabsRow.appendChild(b);
    });

    if (this.tab === "fm") this.buildFm();
    else if (this.tab === "fm4") this.buildFm4();
    else if (this.tab === "sample") this.buildSample();
    else if (this.tab === "samples") this.buildSamples();
    else this.buildEnvelope();
    this.buildExtras();
  };

  InstrumentPanel.prototype.envelopeFor = function (name) {
    var inst = this.instrument;
    if (!inst[name]) {
      if (name === "wave") inst.wave = S.makeEnvelope(S.makeWave("sine", inst.type === "fds" ? 64 : (inst.type === "wave" ? 32 : (inst.n163WaveSize || 16)), inst.type === "fds" ? 63 : (inst.type === "wave" ? 31 : 15)));
      else if (name === "mixer") inst.mixer = S.makeEnvelope([2]);
      else if (name === "noiseFreq") inst.noiseFreq = S.makeEnvelope([0]);
      else if (name === "mod") inst.mod = S.makeEnvelope(fill(32, 0));
      else inst[name] = S.makeEnvelope([]);
    }
    return inst[name];
  };

  InstrumentPanel.prototype.buildEnvelope = function () {
    var self = this, inst = this.instrument, name = this.tab;
    var info = TAB_INFO[name];
    var max = info.max, min = info.min, labels = info.labels;
    if (name === "duty" && inst.type === "vrc6") { max = 7; labels = ["6%", "12%", "19%", "25%", "31%", "38%", "44%", "50%"]; }
    if (name === "duty" && this.getChannel() === "noise") { max = 1; labels = ["long", "short"]; }
    if (name === "wave" && inst.type === "n163") max = 15;
    if (name === "wave" && inst.type === "wave") max = 31;
    if (name === "duty" && inst.type === "wave") { max = 1; labels = ["tone", "noise"]; }
    if (name === "mixer" || name === "noiseFreq") { min = info.min; max = info.max; }
    var env = this.envelopeFor(name);
    this.editor = new EnvelopeEditor({
      min: min, max: max, signed: info.signed, accent: info.accent, height: this.envHeight,
      canLoop: info.canLoop, canRelease: info.canRelease, labels: labels,
      onEdit: function () { self.edit(); },
      onChange: function (c) { self.changed(c); self.updateLength(); }
    });
    this.editorHost.appendChild(this.editor.root);
    this.editor.setEnvelope(env);
    setTimeout(function () { if (self.editor) self.editor.draw(); }, 0);

    var len = numberInput(env.values.length, name === "wave" || name === "mod" ? 4 : 0, 256, function (v) {
      self.edit();
      var last = env.values.length ? env.values[env.values.length - 1] : (name === "volume" ? 15 : 0);
      while (env.values.length < v) env.values.push(last);
      while (env.values.length > v) env.values.pop();
      if (env.loop >= v) env.loop = -1;
      if (env.release >= v) env.release = -1;
      self.editor.draw();
      self.changed(true);
    });
    this.lengthInput = len;
    this.toolsRow.appendChild(labelled("steps", len));

    var presets = ENV_PRESETS[name];
    if (name === "wave") {
      presets = S.WAVE_PRESETS.map(function (p) {
        return { label: p.replace("square", "sq"), fn: function () { return S.makeWave(p, env.values.length || 32, max); } };
      });
    }
    if (presets) {
      var pr = el("div", "chip-presets");
      presets.forEach(function (p) {
        pr.appendChild(button(p.label, "small", function () {
          self.edit();
          env.values = p.fn(Math.max(env.values.length, name === "volume" ? 12 : 8)).map(function (v) { return Math.max(min, Math.min(max, v)); });
          env.loop = p.loop === undefined ? -1 : p.loop;
          env.release = -1;
          self.editor.draw();
          self.updateLength();
          self.changed(true);
        }));
      });
      pr.appendChild(button("clear", "small", function () {
        self.edit();
        env.values = name === "volume" ? [15] : (name === "wave" || name === "mod" ? env.values.map(function () { return name === "wave" ? Math.round(max / 2) : 0; }) : []);
        env.loop = -1; env.release = -1;
        self.editor.draw();
        self.updateLength();
        self.changed(true);
      }));
      this.toolsRow.appendChild(pr);
    }
    if (info.canLoop !== false || info.canRelease !== false) {
      var modes = segmented([
        { value: "draw", icon: "pencil-alt", title: "draw values" },
        { value: "loop", label: "L", title: "click a step to set the loop point (or shift-click)" },
        { value: "release", label: "R", title: "click a step to set the release point (or alt-click)" }
      ], "draw", function (v) { self.editor.mode = v; });
      this.toolsRow.appendChild(modes.root);
    }
  };

  InstrumentPanel.prototype.updateLength = function () {
    if (this.lengthInput && this.instrument && this.instrument[this.tab]) this.lengthInput.value = this.instrument[this.tab].values.length;
  };

  InstrumentPanel.prototype.buildFm = function () {
    var self = this, inst = this.instrument;
    if (!inst.fmRegs) inst.fmRegs = S.VRC7_PATCHES[0].regs.slice();
    if (inst.fmPatch === undefined) inst.fmPatch = 1;
    var box = el("div", "chip-fm");
    box.appendChild(labelled("patch", select(S.VRC7_PATCHES.map(function (p, i) {
      return { value: String(i), label: (i === 0 ? "Custom" : i + " " + p.name) };
    }), String(inst.fmPatch), function (v) {
      self.edit();
      inst.fmPatch = parseInt(v, 10);
      if (inst.fmPatch > 0) inst.fmRegs = S.VRC7_PATCHES[inst.fmPatch].regs.slice();
      self.build();
      self.changed(true);
    })));
    var regs = inst.fmRegs;
    var custom = inst.fmPatch === 0;
    function field(label, regIndex, shift, bits, max) {
      var mask = (1 << bits) - 1;
      var v = (regs[regIndex] >> shift) & mask;
      var s = slider(v, 0, max === undefined ? mask : max, function (nv, commit) {
        if (!custom) return;
        if (commit) self.edit();
        regs[regIndex] = (regs[regIndex] & ~(mask << shift)) | ((nv & mask) << shift);
        self.changed(commit);
      });
      s.input.disabled = !custom;
      return labelled(label, s.root, "wide");
    }
    var grid = el("div", "chip-fm-grid");
    var mod = el("div", "chip-fm-col"), car = el("div", "chip-fm-col");
    mod.appendChild(el("div", "chip-field-label strong", "Modulator"));
    car.appendChild(el("div", "chip-field-label strong", "Carrier"));
    mod.appendChild(field("multiple", 0, 0, 4));
    car.appendChild(field("multiple", 1, 0, 4));
    mod.appendChild(field("level", 2, 0, 6));
    mod.appendChild(field("feedback", 3, 0, 3));
    mod.appendChild(field("attack", 4, 4, 4));
    car.appendChild(field("attack", 5, 4, 4));
    mod.appendChild(field("decay", 4, 0, 4));
    car.appendChild(field("decay", 5, 0, 4));
    mod.appendChild(field("sustain", 6, 4, 4));
    car.appendChild(field("sustain", 7, 4, 4));
    mod.appendChild(field("release", 6, 0, 4));
    car.appendChild(field("release", 7, 0, 4));
    mod.appendChild(field("sustained", 0, 5, 1));
    car.appendChild(field("sustained", 1, 5, 1));
    mod.appendChild(field("vibrato", 0, 6, 1));
    car.appendChild(field("vibrato", 1, 6, 1));
    grid.appendChild(mod);
    grid.appendChild(car);
    box.appendChild(grid);
    if (!custom) box.appendChild(hint("Built-in patches are fixed on the chip. Pick Custom to edit the registers; it starts from the patch you had."));
    this.editorHost.appendChild(box);
  };

  InstrumentPanel.prototype.buildSamples = function () {
    var self = this, inst = this.instrument, song = this.getSong();
    var box = el("div", "chip-samples");
    if (!song) { box.appendChild(hint("DPCM samples live in a song. Use this instrument in the Music Studio.")); this.editorHost.appendChild(box); return; }
    if (!song.samples) song.samples = S.kitSamples();
    if (!inst.samples) inst.samples = {};

    var list = el("div", "chip-sample-list");
    song.samples.forEach(function (s, i) {
      var r = el("div", "chip-sample");
      var bytes = s.data.length / 2;
      r.appendChild(el("span", "chip-sample-name", s.name));
      r.appendChild(el("span", "chip-dim", bytes + " B"));
      r.appendChild(button("", "small", function () {
        if (self.opts.onPreviewSample) self.opts.onPreviewSample(i);
      }, { icon: "play", title: "hear it" }));
      r.appendChild(button("", "small danger", function () {
        self.edit();
        song.samples.splice(i, 1);
        for (var k in inst.samples) {
          var m = inst.samples[k];
          if (m.sample === i) delete inst.samples[k]; else if (m.sample > i) m.sample--;
        }
        self.build();
        self.changed(true);
      }, { icon: "trash", title: "remove sample" }));
      list.appendChild(r);
    });
    box.appendChild(el("div", "chip-field-label strong", "Samples in this song"));
    box.appendChild(list);

    var file = el("input");
    file.type = "file";
    file.accept = "audio/*,.dmc";
    file.style.display = "none";
    file.addEventListener("change", function () {
      var f = file.files && file.files[0];
      if (!f) return;
      ChipIO.loadSampleFile(f, function (sample, err) {
        if (!sample) { if (self.opts.onStatus) self.opts.onStatus("could not read that file: " + err, true); return; }
        self.edit();
        song.samples.push(sample);
        self.build();
        self.changed(true);
        if (self.opts.onStatus) self.opts.onStatus("added sample " + sample.name + " (" + sample.data.length / 2 + " bytes)");
      });
      file.value = "";
    });
    box.appendChild(file);
    box.appendChild(row(
      button("Import audio", "", function () { file.click(); }, { icon: "file-import", title: "any audio file, converted to 1-bit DPCM" }),
      button("Add drum kit", "", function () {
        self.edit();
        S.kitSamples().forEach(function (s) { song.samples.push(s); });
        self.build();
        self.changed(true);
      }, { icon: "drum" })
    ));

    box.appendChild(el("div", "chip-field-label strong", "Keys"));
    var map = el("div", "chip-map");
    var sampleOptions = [{ value: "-1", label: "(kit default)" }].concat(song.samples.map(function (s, i) { return { value: String(i), label: i + " " + s.name }; }));
    for (var n = 48; n < 72; n++) {
      (function (note) {
        var m = inst.samples[note] || null;
        var r = el("div", "chip-map-row" + (S.isBlackKey(note) ? " black" : ""));
        r.appendChild(el("span", "chip-note-name", S.noteName(note)));
        r.appendChild(select(sampleOptions, String(m ? m.sample : -1), function (v) {
          self.edit();
          var idx = parseInt(v, 10);
          if (idx < 0) delete inst.samples[note];
          else inst.samples[note] = { sample: idx, pitch: m ? m.pitch : 15, loop: m ? m.loop : false };
          self.build();
          self.changed(true);
        }));
        if (m) {
          var p = numberInput(m.pitch, 0, 15, function (v) { self.edit(); m.pitch = v; self.changed(true); });
          p.title = "playback rate 0 (slow) to 15 (fast)";
          r.appendChild(p);
          r.appendChild(checkbox("loop", m.loop, function (v) { self.edit(); m.loop = v; self.changed(true); }));
        }
        map.appendChild(r);
      })(n);
    }
    box.appendChild(map);
    box.appendChild(hint("Unmapped keys play the song's samples in order from C-3, at full rate."));
    this.editorHost.appendChild(box);
  };


  var FM_ALG_LAYOUT = [
    { pos: [[0, 1], [1, 1], [2, 1], [3, 1]], edges: [[0, 1], [1, 2], [2, 3]] },
    { pos: [[0, 0], [0, 2], [1, 1], [2, 1]], edges: [[0, 2], [1, 2], [2, 3]] },
    { pos: [[1, 0], [0, 2], [1, 2], [2, 1]], edges: [[0, 3], [1, 2], [2, 3]] },
    { pos: [[0, 0], [1, 0], [1, 2], [2, 1]], edges: [[0, 1], [1, 3], [2, 3]] },
    { pos: [[0, 0], [1, 0], [0, 2], [1, 2]], edges: [[0, 1], [2, 3]] },
    { pos: [[0, 1], [1, 0], [1, 1], [1, 2]], edges: [[0, 1], [0, 2], [0, 3]] },
    { pos: [[0, 0], [1, 0], [1, 1], [1, 2]], edges: [[0, 1]] },
    { pos: [[0, 1], [1, 1], [2, 1], [3, 1]], edges: [] }
  ];
  var FM_SSG = ["off", "saw down", "down once", "triangle", "down, hold", "saw up", "up, hold", "triangle up", "up once"];

  var FM_SSG_VAL = [0, 8, 9, 10, 11, 12, 13, 14, 15];
  var FM_OP_COLORS = ["#F97316", "#FACC15", "#22D3EE", "#A78BFA"];

  function drawAlgorithm(canvas, alg, active, w, h) {
    var ctx = hidpi(canvas, w, h);
    ctx.fillStyle = active ? "rgba(90,160,255,.22)" : THEME.bgDeep;
    ctx.fillRect(0, 0, w, h);
    var L = FM_ALG_LAYOUT[alg], carriers = root.Chip16 ? root.Chip16.CARRIERS[alg] : 8;
    var cols = 0;
    L.pos.forEach(function (p) { cols = Math.max(cols, p[0] + 1); });
    var bw = Math.min(14, (w - 12) / (cols * 1.6)), bh = 10;
    var sx = cols > 1 ? (w - 10 - bw) / (cols - 1) : 0;
    var X = function (p) { return 5 + p[0] * sx; }, Y = function (p) { return 5 + p[1] * (h - 10 - bh) / 2; };
    ctx.strokeStyle = "rgba(255,255,255,.55)";
    ctx.lineWidth = 1;
    L.edges.forEach(function (e) {
      var a = L.pos[e[0]], b = L.pos[e[1]];
      ctx.beginPath();
      ctx.moveTo(X(a) + bw, Y(a) + bh / 2);
      ctx.lineTo(X(b), Y(b) + bh / 2);
      ctx.stroke();
    });
    var p0 = L.pos[0];
    ctx.beginPath();
    ctx.moveTo(X(p0) + bw, Y(p0) + 2);
    ctx.lineTo(X(p0) + bw + 2, Y(p0) - 2);
    ctx.lineTo(X(p0) - 2, Y(p0) - 2);
    ctx.lineTo(X(p0), Y(p0) + 2);
    ctx.stroke();
    L.pos.forEach(function (p, i) {
      var isCar = (carriers >> i) & 1;
      ctx.fillStyle = isCar ? THEME.greenHi : "rgba(255,255,255,.25)";
      ctx.fillRect(X(p), Y(p), bw, bh);
      ctx.fillStyle = isCar ? "#101418" : "#fff";
      ctx.font = "bold 8px " + THEME.ui;
      ctx.textAlign = "center";
      ctx.fillText(String(i + 1), X(p) + bw / 2, Y(p) + 8);
    });
    ctx.textAlign = "left";
  }

  function fmEnvelopeCurve(op, kc) {
    var C16 = root.Chip16;
    var o = new C16.FMOp();
    o.setParams(op);
    o.keyOn(kc);
    var out = [], counter = 0, steps = 2 * 53267 / 3, every = Math.floor(steps / 200);
    for (var i = 0; i < steps; i++) {
      if (i === Math.floor(1.2 * 53267 / 3)) o.keyOff();
      counter = (counter + 1) & 4095;
      o.egStep(counter, kc);
      if (i % every === 0) out.push(Math.min(1023, o.att + (op.tl << 3)));
    }
    return out;
  }

  function drawFmEnvelope(canvas, op, color, w, h) {
    var ctx = hidpi(canvas, w, h);
    ctx.fillStyle = THEME.bgDeep;
    ctx.fillRect(0, 0, w, h);
    var curve = fmEnvelopeCurve(op, 16);
    ctx.strokeStyle = "rgba(255,255,255,.08)";
    var relX = Math.round(w * 1.2 / 2) + 0.5;
    ctx.beginPath(); ctx.moveTo(relX, 0); ctx.lineTo(relX, h); ctx.stroke();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.moveTo(0, h);
    curve.forEach(function (a, i) {
      var db = a * 0.09375, y = Math.min(h, db / 48 * h);
      ctx.lineTo(i / (curve.length - 1) * w, y);
    });
    ctx.lineTo(w, h);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.beginPath();
    curve.forEach(function (a, i) {
      var y = Math.min(h, a * 0.09375 / 48 * h);
      if (i === 0) ctx.moveTo(0, y); else ctx.lineTo(i / (curve.length - 1) * w, y);
    });
    ctx.stroke();
  }

  function fmPreview(fm) {
    var C16 = root.Chip16;
    var ch = new C16.FMChannel(), rate = C16.YM_CLOCK / 144, f = 261.63;
    ch.setPatch(fm);
    ch.setFrequency(f, rate);
    ch.keyOn();
    var egc = 0, egd = 0, N = 4096, buf = new Float32Array(N), skip = Math.round(rate * 0.1);
    for (var i = 0; i < skip + N; i++) {
      if (++egd >= 3) { egd = 0; egc = (egc + 1) & 4095; for (var k = 0; k < 4; k++) ch.ops[k].egStep(egc, ch.kc); }
      var v = ch.clock(0);
      if (i >= skip) buf[i - skip] = v / 8192;
    }
    var period = rate / f;
    var harm = [];
    for (var h = 1; h <= 16; h++) {
      var re = 0, im = 0;
      for (var j = 0; j < N; j++) {
        var wdw = 0.5 - 0.5 * Math.cos(2 * Math.PI * j / (N - 1)), ph = 2 * Math.PI * h * j / period;
        re += buf[j] * wdw * Math.cos(ph); im += buf[j] * wdw * Math.sin(ph);
      }
      harm.push(Math.sqrt(re * re + im * im));
    }
    return { wave: buf, period: period, harm: harm };
  }

  function drawFmPreview(canvas, fm, w, h) {
    var ctx = hidpi(canvas, w, h);
    ctx.fillStyle = THEME.bgDeep;
    ctx.fillRect(0, 0, w, h);
    var p = fmPreview(fm);
    var half = Math.floor(w * 0.55);
    var start = 0;
    for (var i = 1; i < p.wave.length / 2; i++) if (p.wave[i - 1] <= 0 && p.wave[i] > 0) { start = i; break; }
    ctx.strokeStyle = THEME.greenHi;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    var n = Math.round(p.period * 2);
    for (var x = 0; x < half; x++) {
      var v = p.wave[start + Math.floor(x / half * n)] || 0;
      var y = h / 2 - v * h * 0.45;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.lineWidth = 1;
    var mx = Math.max.apply(null, p.harm) || 1, bw = (w - half - 8) / 16;
    for (var k = 0; k < 16; k++) {
      var db = 20 * Math.log(p.harm[k] / mx + 1e-6) / Math.LN10;
      var bh = Math.max(0, (60 + db) / 60) * (h - 12);
      ctx.fillStyle = k === 0 ? THEME.gold : "hsl(200,60%,60%)";
      ctx.fillRect(half + 6 + k * bw, h - 10 - bh, Math.max(1, bw - 1), bh);
    }
    ctx.fillStyle = "rgba(255,255,255,.4)";
    ctx.font = "9px " + THEME.mono;
    ctx.fillText("harmonics 1-16", half + 8, h - 1);
    ctx.fillText("C-4, 0.1 s in", 3, h - 1);
  }

  InstrumentPanel.prototype.buildFm4 = function () {
    var self = this, inst = this.instrument, C16 = root.Chip16, FM = root.ChipFM;
    if (!inst.fm) inst.fm = C16.makeFm(C16.DEFAULT_FM);
    var fm = inst.fm;
    var box = el("div", "chip-fm4");

    var libRow = el("div", "chip-row");
    var search = textInput("", null, "chip-fm-search");
    search.placeholder = "search 190+ patches…";
    var picker = el("select", "chip-select chip-fm-picker");
    function fillPicker(q) {
      picker.textContent = "";
      var first = el("option", null, "— patch library —");
      first.value = "";
      picker.appendChild(first);
      (FM ? FM.CATEGORIES : []).forEach(function (cat) {
        var items = (q ? FM.search(q) : FM.list(cat.id)).filter(function (p) { return p.category === cat.id; });
        if (!items.length) return;
        var g = el("optgroup");
        g.label = cat.label;
        items.forEach(function (p) { var o = el("option", null, p.name); o.value = p.name; o.title = p.description || p.source; g.appendChild(o); });
        picker.appendChild(g);
      });
    }
    fillPicker("");
    search.addEventListener("input", function () { fillPicker(search.value.trim()); });
    picker.addEventListener("keydown", function (e) { e.stopPropagation(); });
    picker.addEventListener("change", function () {
      var p = FM && FM.find(picker.value);
      if (!p) return;
      self.edit();
      inst.fm = JSON.parse(JSON.stringify(p.fm));
      if (inst.name === "fm guitar" || /^fm|^opn|^inst/i.test(inst.name)) inst.name = p.name.replace(/ \(.*\)$/, "").toLowerCase();
      self.build();
      self.changed(true);
      if (self.opts.onPreview) self.opts.onPreview();
      if (self.opts.onStatus) self.opts.onStatus(p.name + (p.source ? " · " + p.source : "") + (p.description ? " · " + p.description : ""));
    });
    libRow.appendChild(picker);
    libRow.appendChild(search);
    box.appendChild(libRow);

    var tools = el("div", "chip-row");
    tools.appendChild(button("Mutate", "small blue", function () {
      self.edit();
      var r = Math.random;
      fm.ops.forEach(function (o) {
        if (r() < 0.5) o.tl = S.clamp(o.tl + Math.round((r() - 0.5) * 16), 0, 127);
        if (r() < 0.3) o.mul = S.clamp(o.mul + (r() < 0.5 ? -1 : 1), 0, 15);
        if (r() < 0.3) o.d1r = S.clamp(o.d1r + Math.round((r() - 0.5) * 8), 0, 31);
        if (r() < 0.2) o.dt = Math.floor(r() * 8);
      });
      if (r() < 0.3) fm.fb = S.clamp(fm.fb + (r() < 0.5 ? -1 : 1), 0, 7);
      self.build(); self.changed(true);
      if (self.opts.onPreview) self.opts.onPreview();
    }, { icon: "random", title: "nudge a few settings, for a variation of this patch" }));
    tools.appendChild(button("Brighter", "small", function () {
      self.edit();
      var car = C16.CARRIERS[fm.alg];
      fm.ops.forEach(function (o, i) { if (!((car >> i) & 1)) o.tl = Math.max(0, o.tl - 4); });
      self.build(); self.changed(true);
      if (self.opts.onPreview) self.opts.onPreview();
    }, { icon: "sun", title: "turn the modulators up: more harmonics" }));
    tools.appendChild(button("Darker", "small", function () {
      self.edit();
      var car = C16.CARRIERS[fm.alg];
      fm.ops.forEach(function (o, i) { if (!((car >> i) & 1)) o.tl = Math.min(127, o.tl + 4); });
      self.build(); self.changed(true);
      if (self.opts.onPreview) self.opts.onPreview();
    }, { icon: "moon", title: "turn the modulators down: fewer harmonics" }));
    tools.appendChild(button("Copy", "small", function () {
      ChipIO.fmClipboard = JSON.parse(JSON.stringify(fm));
      try { navigator.clipboard.writeText(JSON.stringify({ epsm: C16.fmToRegs(fm) })); } catch (e) { }
      if (self.opts.onStatus) self.opts.onStatus("patch copied");
    }, { icon: "copy" }));
    tools.appendChild(button("Paste", "small", function () {
      if (!ChipIO.fmClipboard) return;
      self.edit();
      inst.fm = JSON.parse(JSON.stringify(ChipIO.fmClipboard));
      self.build(); self.changed(true);
    }, { icon: "paste" }));
    box.appendChild(tools);

    var prev = el("canvas", "chip-fm-preview");
    box.appendChild(prev);

    var algs = el("div", "chip-fm-algs");
    for (var a = 0; a < 8; a++) {
      (function (alg) {
        var c = el("canvas", "chip-fm-alg" + (alg === fm.alg ? " active" : ""));
        c.title = "algorithm " + alg + ": the green operators are heard, the grey ones shape them";
        c.addEventListener("click", function () { self.edit(); fm.alg = alg; self.build(); self.changed(true); if (self.opts.onPreview) self.opts.onPreview(); });
        algs.appendChild(c);
        setTimeout(function () { drawAlgorithm(c, alg, alg === fm.alg, 62, 36); }, 0);
      })(a);
    }
    box.appendChild(algs);

    function field(label, get, set, min, max, fmt, title) {
      var s = slider(get(), min, max, function (v, commit) {
        if (commit) self.edit();
        set(v);
        self.changed(commit);
        if (commit) { redrawPreview(); if (self.opts.onPreview && self.autoPreview) self.opts.onPreview(); }
      }, fmt);
      var f = labelled(label, s.root, "wide");
      if (title) f.title = title;
      return f;
    }
    var glob = el("div", "chip-fm-global");
    glob.appendChild(field("feedback", function () { return fm.fb; }, function (v) { fm.fb = v; }, 0, 7, null, "operator 1 feeds back into itself: 0 is a sine, 7 is close to noise; the grit of an FM guitar"));
    var lfoOn = !!(fm.lfo & 8);
    glob.appendChild(field("LFO speed", function () { return lfoOn ? (fm.lfo & 7) + 1 : 0; }, function (v) { fm.lfo = v ? 8 | (v - 1) : 0; }, 0, 8, function (v) { return v ? C16.LFO_HZ[v - 1] + " Hz" : "off"; }, "the chip's LFO, for vibrato (FMS) and tremolo (AMS); it is shared by the whole chip"));
    glob.appendChild(field("vibrato (FMS)", function () { return fm.fms; }, function (v) { fm.fms = v; }, 0, 7));
    glob.appendChild(field("tremolo (AMS)", function () { return fm.ams; }, function (v) { fm.ams = v; }, 0, 3));
    glob.appendChild(labelled("output", select([{ value: "3", label: "both speakers" }, { value: "2", label: "left" }, { value: "1", label: "right" }], String(fm.lr === undefined ? 3 : fm.lr), function (v) { self.edit(); fm.lr = parseInt(v, 10); self.changed(true); }), "wide"));
    box.appendChild(glob);

    var grid = el("div", "chip-fm-ops");
    var carriers = C16.CARRIERS[fm.alg];
    var envCanvases = [];
    fm.ops.forEach(function (op, i) {
      var card = el("div", "chip-fm-op" + ((carriers >> i) & 1 ? " carrier" : ""));
      var head = el("div", "chip-fm-op-head");
      var sw = el("span", "chip-swatch");
      sw.style.background = FM_OP_COLORS[i];
      head.appendChild(sw);
      head.appendChild(el("b", null, "OP" + (i + 1)));
      head.appendChild(el("span", "chip-dim", (carriers >> i) & 1 ? "carrier: heard" : "modulator: shapes"));
      card.appendChild(head);
      var ec = el("canvas", "chip-fm-env");
      ec.title = "the envelope, worked out by the chip's own envelope generator: 2 seconds, released at 1.2; down is quieter (48 dB shown)";
      card.appendChild(ec);
      envCanvases.push({ c: ec, op: op, color: FM_OP_COLORS[i] });
      function of(label, key, min, max, fmt, title) {
        return field(label, function () { return op[key]; }, function (v) { op[key] = v; drawFmEnvelope(ec, op, FM_OP_COLORS[i], ec.clientWidth || 120, 44); }, min, max, fmt, title);
      }
      card.appendChild(of("level (TL)", "tl", 0, 127, function (v) { return v === 0 ? "max" : "-" + (v * 0.75).toFixed(0) + "dB"; }, "total level: 0 is loudest; on a modulator this is how much it bends the sound"));
      card.appendChild(of("multiple", "mul", 0, 15, function (v) { return v === 0 ? "×½" : "×" + v; }, "the operator's pitch, as a multiple of the note"));
      card.appendChild(of("detune", "dt", 0, 7, function (v) { return ["0", "+1", "+2", "+3", "-0", "-1", "-2", "-3"][v]; }, "a small offset in pitch, for thickness"));
      card.appendChild(of("attack", "ar", 0, 31, null, "31 is instant"));
      card.appendChild(of("decay 1", "d1r", 0, 31, null, "how fast it falls to the sustain level"));
      card.appendChild(of("sustain", "sl", 0, 15, function (v) { return "-" + (v === 15 ? 93 : v * 3) + "dB"; }, "where decay 1 hands over to decay 2"));
      card.appendChild(of("decay 2", "d2r", 0, 31, null, "how fast it keeps falling while held; 0 holds"));
      card.appendChild(of("release", "rr", 0, 15, null, "how fast it dies after the note is released"));
      card.appendChild(of("key scale", "ks", 0, 3, null, "higher notes run their envelope faster, like a real string"));
      var row2 = el("div", "chip-row tight");
      row2.appendChild(checkbox("tremolo", !!op.am, function (v) { self.edit(); op.am = v ? 1 : 0; self.changed(true); }));
      row2.appendChild(select(FM_SSG.map(function (l, k) { return { value: String(FM_SSG_VAL[k]), label: "SSG " + l }; }), String(op.ssg || 0), function (v) { self.edit(); op.ssg = parseInt(v, 10); self.changed(true); redrawPreview(); }));
      card.appendChild(row2);
      grid.appendChild(card);
    });
    box.appendChild(grid);
    box.appendChild(hint("Green operators are carriers you hear; grey ones modulate them. Turn a modulator's level down (TL toward 0) for more harmonics, raise feedback for grit. Patches travel to FamiStudio as EPSM instruments."));
    this.editorHost.appendChild(box);

    function redrawPreview() {
      var w = Math.max(160, box.clientWidth || 280);
      try { drawFmPreview(prev, inst.fm, w, 64); } catch (e) { }
    }
    setTimeout(function () {
      redrawPreview();
      envCanvases.forEach(function (e) { drawFmEnvelope(e.c, e.op, e.color, e.c.clientWidth || 120, 44); });
    }, 0);
  };


  function drawSampleWave(canvas, pcm, w, h) {
    var ctx = hidpi(canvas, w, h);
    ctx.fillStyle = THEME.bgDeep;
    ctx.fillRect(0, 0, w, h);
    if (!pcm) { ctx.fillStyle = THEME.dim; ctx.font = "11px " + THEME.ui; ctx.fillText("no sample", 8, h / 2); return; }
    var d = pcm.data, n = d.length;
    if (pcm.loopStart >= 0 && pcm.loopEnd > pcm.loopStart) {
      ctx.fillStyle = "rgba(90,160,255,.14)";
      ctx.fillRect(pcm.loopStart / n * w, 0, (pcm.loopEnd - pcm.loopStart) / n * w, h);
    }
    ctx.fillStyle = "hsl(290,60%,65%)";
    for (var x = 0; x < w; x++) {
      var a = Math.floor(x / w * n), b = Math.floor((x + 1) / w * n), lo = 0, hi = 0;
      for (var i = a; i < b && i < n; i++) { if (d[i] < lo) lo = d[i]; if (d[i] > hi) hi = d[i]; }
      ctx.fillRect(x, h / 2 - hi * h / 2, 1, Math.max(1, (hi - lo) * h / 2));
    }
    if (pcm.loopStart >= 0 && pcm.loopEnd > pcm.loopStart) {
      ctx.fillStyle = "#5AA0FF";
      ctx.fillRect(Math.round(pcm.loopStart / n * w), 0, 2, h);
      ctx.fillRect(Math.round(pcm.loopEnd / n * w) - 2, 0, 2, h);
    }
    ctx.fillStyle = "rgba(255,255,255,.45)";
    ctx.font = "10px " + THEME.mono;
    ctx.fillText((n / pcm.rate).toFixed(2) + " s · " + pcm.rate + " Hz", 4, 11);
  }

  InstrumentPanel.prototype.buildSample = function () {
    var self = this, inst = this.instrument, song = this.getSong(), C16 = root.Chip16, L = root.ChipSamples;
    var box = el("div", "chip-sample-editor");
    var list = song ? (song.pcm || (song.pcm = [])) : (this.opts.getPcm ? this.opts.getPcm() : []);

    var opts = [];
    if (L) {
      [["guitar", "Guitars"], ["bass", "Bass"], ["drums", "Drums"], ["more", "Orchestra and synths"]].forEach(function (g) {
        L.list(g[0]).forEach(function (it) { opts.push({ value: "lib:" + it.id, label: g[1] + ": " + it.name }); });
      });
    }
    list.forEach(function (p, i) { opts.push({ value: "pcm:" + i, label: "Song: " + p.name }); });
    var cur = inst.map ? "kit" : (inst.sample >= 0 ? "pcm:" + inst.sample : (inst.lib ? "lib:" + inst.lib : ""));
    opts.unshift({ value: "kit", label: "Drum kit (General MIDI keys)" });
    if (!cur) opts.unshift({ value: "", label: "— choose a sample —" });
    box.appendChild(labelled("sample", select(opts, cur, function (v) {
      self.edit();
      delete inst.map;
      if (v === "kit") { inst.map = L.kitMap(); inst.sample = -1; delete inst.lib; }
      else if (v.indexOf("lib:") === 0) { inst.lib = v.slice(4); inst.sample = -1; var info = L.info(inst.lib); inst.root = info ? info.root : 60; if (/^(sample|guitar|inst)/.test(inst.name)) inst.name = info.name; }
      else if (v.indexOf("pcm:") === 0) { inst.sample = parseInt(v.slice(4), 10); delete inst.lib; var pe = list[inst.sample]; if (pe) inst.root = pe.root; }
      self.build();
      self.changed(true);
      if (self.opts.onPreview) self.opts.onPreview();
    }), "wide"));

    var plan = null;
    try {
      if (!inst.map) {
        var entry = inst.sample >= 0 ? list[inst.sample] : (inst.lib ? C16.libPcm(inst.lib) : null);
        plan = entry ? C16.resolvePcm(entry) : null;
      }
    } catch (e) { plan = null; }
    var wave = el("canvas", "chip-wave");
    box.appendChild(wave);
    setTimeout(function () { drawSampleWave(wave, plan, Math.max(160, box.clientWidth || 260), 70); }, 0);

    if (inst.map) {
      box.appendChild(hint("A kit plays a different drum on each key, on the General MIDI layout: C-2 kick, D-2 snare, F#2 closed hat, A#2 open hat, C#3 crash, D#3 ride, E-3 china, and the toms between. A MIDI drum part lands on the right drums."));
    } else {
      box.appendChild(labelled("root note", numberInput(Math.round(inst.root === undefined ? 60 : inst.root), 12, 108, function (v) { self.edit(); inst.root = v; self.changed(true); }), "wide"));
      box.appendChild(hint("The note the sample sounds at its own speed. Every other note plays it faster or slower, as the chips do."));
    }

    var file = el("input");
    file.type = "file";
    file.accept = "audio/*";
    file.style.display = "none";
    file.addEventListener("change", function () {
      var f = file.files && file.files[0];
      if (!f) return;
      ChipIO.loadPcmFile(f, function (pcm, err) {
        if (!pcm) { if (self.opts.onStatus) self.opts.onStatus("could not read that file: " + err, true); return; }
        self.edit();
        list.push(pcm);
        delete inst.map; delete inst.lib;
        inst.sample = list.length - 1;
        inst.root = pcm.root;
        self.build();
        self.changed(true);
        if (self.opts.onStatus) self.opts.onStatus("added " + pcm.name + " (" + (pcm.length / pcm.rate).toFixed(2) + " s)");
      });
      file.value = "";
    });
    box.appendChild(file);
    box.appendChild(row(
      button("Import audio", "small", function () { file.click(); }, { icon: "file-import", title: "any audio file the browser can open: mono, 32 kHz, up to 4 seconds" }),
      button("Make a guitar…", "small blue", function () { self.guitarMaker(list); }, { icon: "guitar", title: "a distorted guitar made to order: chord, drive, palm mute, tone" })
    ));

    if (plan && inst.sample >= 0 && list[inst.sample]) {
      var pe = list[inst.sample];
      var lp = el("div", "chip-row");
      lp.appendChild(checkbox("loop", pe.loopStart >= 0, function (v) {
        self.edit();
        if (v) { pe.loopStart = Math.floor(plan.data.length / 3); pe.loopEnd = plan.data.length; } else { pe.loopStart = -1; pe.loopEnd = -1; }
        self.build(); self.changed(true);
      }));
      if (pe.loopStart >= 0) {
        lp.appendChild(labelled("from", numberInput(pe.loopStart, 0, plan.data.length - 16, function (v) { self.edit(); pe.loopStart = v; self.build(); self.changed(true); })));
        lp.appendChild(labelled("to", numberInput(pe.loopEnd, 16, plan.data.length, function (v) { self.edit(); pe.loopEnd = v; self.build(); self.changed(true); })));
      }
      box.appendChild(lp);
    }

    var sn = inst.snes || (inst.snes = { adsr: true, ar: 15, dr: 7, sl: 7, sr: 0, echo: false });
    var snes = section("SNES", { collapsible: true, open: this.getChannel && /^snes/.test(this.getChannel()) });
    snes.body.appendChild(checkbox("hardware envelope (ADSR)", sn.adsr !== false, function (v) { self.edit(); sn.adsr = v; self.build(); self.changed(true); }));
    if (sn.adsr !== false) {
      [["attack", "ar", 15], ["decay", "dr", 7], ["sustain level", "sl", 7], ["sustain rate", "sr", 31]].forEach(function (f) {
        var s2 = slider(sn[f[1]] === undefined ? (f[1] === "sr" ? 0 : f[2]) : sn[f[1]], 0, f[2], function (v, commit) { if (commit) self.edit(); sn[f[1]] = v; self.changed(commit); });
        snes.body.appendChild(labelled(f[0], s2.root, "wide"));
      });
    }
    snes.body.appendChild(row(
      checkbox("echo", !!sn.echo, function (v) { self.edit(); sn.echo = v; self.changed(true); }),
      checkbox("noise", !!sn.noise, function (v) { self.edit(); sn.noise = v; self.changed(true); }),
      checkbox("pitch mod", !!sn.pmod, function (v) { self.edit(); sn.pmod = v; self.changed(true); })
    ));
    snes.body.appendChild(hint("Echo sends this instrument into the SNES echo (Song panel › SNES). Pitch mod lets the voice before it bend this one."));
    box.appendChild(snes.root);
    box.appendChild(hint("Each chip plays samples its own way: the SNES packs them into 4-bit BRR and smooths them, the Amiga and the Genesis DAC play 8 bits, the PC Engine 5."));
    this.editorHost.appendChild(box);
  };

  InstrumentPanel.prototype.guitarMaker = function (list) {
    var self = this, inst = this.instrument, L = root.ChipSamples, C16 = root.Chip16;
    var st = { shape: "power", drive: 40, mute: false, tone: 6, decay: 5 };
    var dlg = el("div", "chip-card chip-guitar-maker");
    var t = el("div", "chip-card-title");
    t.appendChild(icon("guitar"));
    t.appendChild(el("span", null, "Make a guitar"));
    dlg.appendChild(t);
    dlg.appendChild(labelled("shape", select([{ value: "single", label: "single note" }, { value: "power", label: "power chord (root, fifth, octave)" }, { value: "octave", label: "octave" }, { value: "fifth", label: "fifth only" }], st.shape, function (v) { st.shape = v; }), "wide"));
    dlg.appendChild(labelled("drive", slider(st.drive, 5, 80, function (v) { st.drive = v; }).root, "wide"));
    dlg.appendChild(labelled("scoop (mids)", slider(st.tone, 0, 12, function (v) { st.tone = v; }, function (v) { return "-" + v + "dB"; }).root, "wide"));
    dlg.appendChild(labelled("sustain", slider(st.decay, 1, 10, function (v) { st.decay = v; }).root, "wide"));
    dlg.appendChild(checkbox("palm muted (short and tight)", st.mute, function (v) { st.mute = v; }));
    dlg.appendChild(row(button("Make it", "primary", function () {
      var notes = st.shape === "single" ? [40] : st.shape === "octave" ? [40, 52] : st.shape === "fifth" ? [40, 47] : [40, 47, 52];
      var secs = st.mute ? 0.34 : 1.6;
      var g = L.guitar(notes, secs, st.mute ? { drive: st.drive * 0.85, decay: 0.16, bright: 0.45, damp: 0.62, tight: true, strum: 0.003, scoop: st.tone } : { drive: st.drive, decay: st.decay, scoop: st.tone });
      var pcm;
      if (st.mute) pcm = C16.makePcm((st.shape + " chug").slice(0, 24), g, L.RATE, { root: 40 });
      else {
        L.crossfadeLoop(g, 16000, 48000, 2400);
        pcm = C16.makePcm((st.shape + " dist").slice(0, 24), g.subarray(0, 48000), L.RATE, { root: 40, loopStart: 16000, loopEnd: 48000 });
      }
      self.edit();
      list.push(pcm);
      delete inst.map; delete inst.lib;
      inst.sample = list.length - 1;
      inst.root = 40;
      dlg.remove();
      self.build();
      self.changed(true);
      if (self.opts.onPreview) self.opts.onPreview();
    }, { icon: "magic" }), button("Cancel", "small", function () { dlg.remove(); })));
    this.editorHost.insertBefore(dlg, this.editorHost.firstChild);
  };

  InstrumentPanel.prototype.buildExtras = function () {
    var self = this, inst = this.instrument, box = this.extras;
    if (!inst) return;
    var channel = this.getChannel();
    var type = inst.type || "2a03";
    var kind = S.channelKind(channel);

    function num(label, key, min, max, title) {
      var i = numberInput(inst[key] || 0, min, max, function (v) { self.edit(); inst[key] = v; self.changed(true); });
      var f = labelled(label, i);
      if (title) f.title = title;
      return f;
    }

    var r1 = el("div", "chip-row wrap");
    if (kind === "noise" && type === "2a03") {
      r1.appendChild(num("noise pitch", "noisePeriod", 0, 15, "0 is the highest hiss, 15 the lowest rumble"));
      r1.appendChild(labelled("mode", select(
        [{ value: "0", label: "long (hiss)" }, { value: "1", label: "short (tone)" }],
        String(inst.noiseMode), function (v) { self.edit(); inst.noiseMode = parseInt(v, 10); self.changed(true); })));
      r1.appendChild(checkbox("note picks pitch", inst.noiseTracksNote, function (v) { self.edit(); inst.noiseTracksNote = v; self.changed(true); }));
    } else if ((kind === "snnoise" || kind === "gbnoise") && type !== "dpcm") {
      r1.appendChild(labelled("mode", select(
        [{ value: "0", label: kind === "gbnoise" ? "15-bit (hiss)" : "white" }, { value: "1", label: kind === "gbnoise" ? "7-bit (metallic)" : "periodic (tuned buzz)" }],
        String(inst.noiseMode || 0), function (v) { self.edit(); inst.noiseMode = parseInt(v, 10); self.changed(true); })));
    } else if (type !== "dpcm") {
      r1.appendChild(num("vibrato depth", "vibratoDepth", 0, 32));
      r1.appendChild(num("speed", "vibratoSpeed", 0, 32));
      r1.appendChild(checkbox("relative pitch", inst.pitchRelative, function (v) { self.edit(); inst.pitchRelative = v; self.changed(true); }));
    }
    box.appendChild(r1);

    if (type === "fds") {
      box.appendChild(row(num("mod speed", "fdsModSpeed", 0, 4095), num("depth", "fdsModDepth", 0, 63), num("delay", "fdsModDelay", 0, 255)));
    }
    if (type === "n163") {
      box.appendChild(row(labelled("wave size", select([4, 8, 16, 32, 64, 128].map(function (s) { return { value: String(s), label: String(s) }; }), String(inst.n163WaveSize || 16), function (v) {
        self.edit();
        var n = parseInt(v, 10);
        inst.n163WaveSize = n;
        var w = self.envelopeFor("wave");
        var old = w.values.slice();
        w.values = [];
        for (var i = 0; i < n; i++) w.values.push(old[Math.floor(i * old.length / n)] || 0);
        self.build();
        self.changed(true);
      }))));
    }
    if (type === "s5b") {
      box.appendChild(row(checkbox("mix in noise", inst.s5bNoise, function (v) { self.edit(); inst.s5bNoise = v; self.changed(true); }), num("noise pitch", "s5bNoisePeriod", 0, 15)));
    }

    if (kind === "triangle" && type === "2a03") {
      box.appendChild(hint("The triangle has no volume control on a 2A03: the volume envelope only switches it on and off."));
    }
    var chipOf = S.CHANNEL_INFO[channel] ? S.CHANNEL_INFO[channel].chip : "2a03";
    var wants = (root.Chip16 && root.Chip16.WANTS[chipOf]) || { "2a03": ["2a03", "dpcm"], mmc5: ["2a03"], vrc6: ["vrc6", "2a03"], vrc7: ["vrc7"], fds: ["fds", "2a03"], n163: ["n163", "2a03"], s5b: ["s5b", "2a03"] }[chipOf] || ["2a03"];
    if (S.isStereoChannel(channel) || type === "sample" || type === "wave") {
      var pan = slider(inst.pan || 0, -64, 64, function (v, commit) { if (commit) self.edit(); inst.pan = v || undefined; if (!v) delete inst.pan; self.changed(commit); }, function (v) { return v === 0 ? "middle" : (v < 0 ? "L" + (-v) : "R" + v); });
      var pf = labelled("pan", pan.root, "wide");
      pf.title = "where this instrument sits between the speakers, unless a note says otherwise. The Genesis and the Game Boy can only go left, right or both; the SNES and the PC Engine anywhere between";
      box.appendChild(pf);
    }
    if (wants.indexOf(type) < 0) {
      box.appendChild(hint("This is a " + S.INSTRUMENT_TYPE_LABELS[type] + " instrument on a " + S.CHANNEL_LABELS[channel] + " channel: it plays, but only the settings that channel understands are used."));
    }
  };

  InstrumentPanel.prototype.redraw = function () {
    if (this.editor) this.editor.draw();
  };


  function Keyboard(opts) {
    this.from = opts.from || 36;
    this.to = opts.to || 96;
    this.height = opts.height || 56;
    this.onNote = opts.onNote || function () { };
    this.highlight = -1;
    this.root = el("canvas", "chip-keyboard");
    var self = this;
    var down = false;
    this.root.addEventListener("mousedown", function (e) { down = true; var n = self.noteAt(e); if (n !== null) { self.highlight = n; self.draw(); self.onNote(n); } });
    this.root.addEventListener("mousemove", function (e) {
      if (!down) return;
      var n = self.noteAt(e);
      if (n !== null && n !== self.highlight) { self.highlight = n; self.draw(); self.onNote(n); }
    });
    window.addEventListener("mouseup", function () { if (down) { down = false; self.highlight = -1; self.draw(); } });
  }

  Keyboard.prototype.whites = function () {
    var w = [];
    for (var n = this.from; n <= this.to; n++) if (!S.isBlackKey(n)) w.push(n);
    return w;
  };

  Keyboard.prototype.noteAt = function (e) {
    var r = this.root.getBoundingClientRect();
    var x = e.clientX - r.left, y = e.clientY - r.top;
    var whites = this.whites();
    var ww = r.width / whites.length;
    if (y < this.height * 0.62) {
      for (var i = 0; i < whites.length; i++) {
        var b = whites[i] + 1;
        if (b <= this.to && S.isBlackKey(b)) {
          var bx = (i + 1) * ww - ww * 0.32;
          if (x >= bx && x < bx + ww * 0.64) return b;
        }
      }
    }
    var wi = Math.floor(x / ww);
    return whites[Math.max(0, Math.min(whites.length - 1, wi))];
  };

  Keyboard.prototype.draw = function () {
    var w = Math.max(100, this.root.parentNode ? this.root.parentNode.clientWidth : 300);
    var h = this.height;
    var ctx = hidpi(this.root, w, h);
    var whites = this.whites();
    var ww = w / whites.length;
    ctx.fillStyle = THEME.bgDeep;
    ctx.fillRect(0, 0, w, h);
    for (var i = 0; i < whites.length; i++) {
      ctx.fillStyle = whites[i] === this.highlight ? THEME.greenHi : THEME.whiteKey;
      ctx.fillRect(i * ww + 0.5, 0, ww - 1, h - 1);
      if (whites[i] % 12 === 0) {
        ctx.fillStyle = "rgba(0,0,0,.45)";
        ctx.font = "9px " + THEME.ui;
        ctx.fillText("C" + (whites[i] / 12 - 1), i * ww + 2, h - 4);
      }
    }
    for (i = 0; i < whites.length; i++) {
      var b = whites[i] + 1;
      if (b <= this.to && S.isBlackKey(b)) {
        ctx.fillStyle = b === this.highlight ? THEME.green : THEME.blackKey;
        ctx.fillRect((i + 1) * ww - ww * 0.32, 0, ww * 0.64, h * 0.62);
      }
    }
  };


  var ChipSave = {
    thumbnail: function (samples, w, h, color) {
      var canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = color || "hsl(140,60%,60%)";
      var step = Math.max(1, Math.floor(samples.length / w));
      for (var x = 0; x < w; x++) {
        var peak = 0;
        var start = x * step;
        for (var i = 0; i < step; i++) {
          var v = Math.abs(samples[start + i] || 0);
          if (v > peak) peak = v;
        }
        var bh = Math.max(1, peak * h);
        ctx.fillRect(x, (h - bh) / 2, 1, bh);
      }
      return canvas;
    },

    payload: function (dataUrl) {
      return dataUrl.split(",")[1];
    },

    write: function (app, kind, name, samples, sampleRate, color, done, overwrite) {
      if (!app || !app.project || !app.client) {
        if (done) done({ name: "error", error: "no project" });
        return;
      }
      var wavUrl = ChipSynth.wavDataUrl(samples, sampleRate);
      var thumb = this.thumbnail(ChipSynth.monoOf(samples), kind === "music" ? 192 : 96, 64, color);
      var thumbUrl = thumb.toDataURL();
      var size = Math.round(this.payload(wavUrl).length * 0.75);

      var existing = overwrite ? app.project[kind === "music" ? "getMusic" : "getSound"](name) : null;
      var item = existing || (kind === "music"
        ? app.project.createMusic(name, thumbUrl, size, "wav")
        : app.project.createSound(name, thumbUrl, size, "wav"));
      if (existing) { existing.thumbnail_url = thumbUrl; if (existing.size !== undefined) existing.size = size; }
      item.uploading = true;
      item.local_url = wavUrl;

      ChipSave.inFlight = (ChipSave.inFlight || 0) + 1;
      app.project.addPendingChange(this);
      var answered = false;
      var answer = function (msg) {
        if (answered) return;
        answered = true;
        clearTimeout(timer);
        ChipSave.inFlight = Math.max(0, (ChipSave.inFlight || 0) - 1);
        app.project.removePendingChange(ChipSave);
        if (!ChipSave.inFlight) ChipSave.flushWaiters();
        item.uploading = false;
        try {
          if (kind === "music") app.project.updateMusicList();
          else app.project.updateSoundList();
        } catch (e) { }
        if (done) done(msg);
      };
      var timer = setTimeout(function () { answer({ name: "error", error: "the server did not answer (is it still running?)" }); }, 60000);
      app.client.sendRequest({
        name: "write_project_file",
        project: app.project.id,
        file: kind + "/" + name + ".wav",
        properties: {},
        content: this.payload(wavUrl),
        thumbnail: this.payload(thumbUrl)
      }, answer);
    },

    forceSave: function (done) {
      if (!ChipSave.inFlight) { if (done) done(); return; }
      (ChipSave.waiters = ChipSave.waiters || []).push(done);
    },

    flushWaiters: function () {
      var list = ChipSave.waiters || [];
      ChipSave.waiters = [];
      list.forEach(function (f) { if (f) f(); });
    },

    writeSource: function (app, kind, name, json, done) {
      if (!app || !app.project || !app.client) { if (done) done(); return; }
      var req = {
        name: "write_project_file",
        project: app.project.id,
        file: "assets/chip_" + kind + "_" + name + ".json",
        properties: {},
        content: json
      };
      var th = ChipSave.sourceThumbnail(json);
      if (th) req.thumbnail = th;
      app.client.sendRequest(req, function (msg) {
        if (app.project.updateAssetList) app.project.updateAssetList();
        if (done) done(msg);
      });
    },

    sourceThumbnail: function (json) {
      try {
        if (typeof document === "undefined") return null;
        var canvas = document.createElement("canvas");
        canvas.width = 128; canvas.height = 96;
        var c = canvas.getContext("2d");
        if (!c) return null;
        c.fillStyle = "#222";
        c.fillRect(0, 0, 128, 96);
        var grd = c.createLinearGradient(0, 0, 0, 96);
        grd.addColorStop(0, "hsl(0,50%,60%)");
        grd.addColorStop(1, "#222");
        c.save();
        c.fillStyle = grd;
        c.beginPath(); c.rect(4, 4, 120, 120); c.clip();
        c.font = "5pt Verdana";
        var text = json;
        try { text = JSON.stringify(JSON.parse(json), null, "\t"); } catch (e) { }
        var lines = String(text).split("\n");
        for (var i = 0; i < lines.length && i < 10; i++) c.fillText(lines[i], 4, 10 + i * 8);
        c.restore();
        c.fillStyle = "#222";
        c.fillRect(98, 80, 30, 16);
        c.fillStyle = "hsl(0,50%,60%)";
        c.fillRect(0, 94, 128, 2);
        c.font = "7pt sans-serif";
        var tw = c.measureText("JSON").width;
        c.fillText("JSON", 128 - tw - 2, 91);
        return canvas.toDataURL().split(",")[1];
      } catch (e) { return null; }
    },

    loadSource: function (app, kind, name, done) {
      if (!app || !app.project) { done(null); return; }
      var url = app.project.getFullURL() + "assets/chip_" + kind + "_" + name + ".json"
        + "?t=" + Date.now();
      var settled = false;
      var finish = function (v) { if (!settled) { settled = true; done(v); } };
      try {
        var req = new XMLHttpRequest();
        req.open("GET", url, true);
        req.onload = function () {
          if (req.status < 200 || req.status >= 300) { finish(null); return; }
          finish(ChipSynth.fromJson(req.responseText));
        };
        req.onerror = function () { finish(null); };
        req.send();
      } catch (e) { finish(null); }
    },

    loadSourceFile: function (app, asset, done) {
      if (!app || !app.project) { done(null); return; }
      var url = app.project.getFullURL() + "assets/" + asset + ".json?t=" + Date.now();
      var settled = false;
      var finish = function (v) { if (!settled) { settled = true; done(v); } };
      try {
        var req = new XMLHttpRequest();
        req.open("GET", url, true);
        req.onload = function () {
          if (req.status < 200 || req.status >= 300) { finish(null); return; }
          finish(ChipSynth.fromJson(req.responseText));
        };
        req.onerror = function () { finish(null); };
        req.send();
      } catch (e) { finish(null); }
    },


    sourceAsset: function (kind, name) { return "chip_" + kind + "_" + name; },

    validName: function (name) { return typeof name === "string" && /^[a-z0-9_]{1,40}(-[a-z0-9_]{1,40}){0,10}$/.test(name); },

    hasSource: function (app, kind, name) {
      return !!(app && app.project && app.project.getAsset && app.project.getAsset(ChipSave.sourceAsset(kind, name)));
    },

    asideName: function (app, kind, name, tag) {
      var parts = String(name).split("-");
      var last = parts.pop();
      var prefix = parts.length ? parts.join("-") + "-" : "";
      var head = "chip_" + kind + "_";
      var room = function (suffix) { return 40 - (prefix ? 0 : head.length) - suffix.length; };
      var make = function (n) {
        var suffix = "_" + tag + (n > 1 ? n : "");
        var base = last.substring(0, Math.max(1, room(suffix)));
        return prefix + base + suffix;
      };
      for (var n = 1; n < 500; n++) {
        var candidate = make(n);
        if (!ChipSave.hasSource(app, kind, candidate)) return candidate;
      }
      return make(Date.now() % 100000);
    },

    renameSource: function (app, kind, from, to, done) {
      if (!app || !app.project || !app.client) { if (done) done(false); return; }
      if (!ChipSave.validName(from) || !ChipSave.validName(to)) { if (done) done(false); return; }
      app.client.sendRequest({
        name: "rename_project_file",
        project: app.project.id,
        source: "assets/" + ChipSave.sourceAsset(kind, from) + ".json",
        dest: "assets/" + ChipSave.sourceAsset(kind, to) + ".json",
        thumbnail: true
      }, function () {
        var a = app.project.getAsset && app.project.getAsset(ChipSave.sourceAsset(kind, from));
        if (a && a.rename) a.rename(ChipSave.sourceAsset(kind, to));
        if (app.project.updateAssetList) app.project.updateAssetList();
        if (done) done(true);
      });
    },

    setAsideSource: function (app, kind, name, tag, done) {
      if (!ChipSave.hasSource(app, kind, name)) { if (done) done(null); return; }
      var aside = ChipSave.asideName(app, kind, name, tag || "old");
      ChipSave.renameSource(app, kind, name, aside, function (ok) { if (done) done(ok ? aside : null); });
    },

    moveSource: function (app, kind, from, to, done) {
      if (from === to) { if (done) done(); return; }
      ChipSave.setAsideSource(app, kind, to, "old", function () {
        if (!ChipSave.hasSource(app, kind, from)) { if (done) done(); return; }
        ChipSave.renameSource(app, kind, from, to, function () { if (done) done(); });
      });
    },

    deletedSources: function (app, kind) {
      var out = [];
      if (!app || !app.project || !app.project.asset_list) return out;
      var head = "chip_" + kind + "_";
      app.project.asset_list.forEach(function (a) {
        var n = a.name || "";
        if (n.indexOf(head) !== 0) return;
        var m = /^(.+?)_deleted\d*$/.exec(n.substring(head.length));
        if (m) out.push({ asset: n, name: m[1] });
      });
      out.sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });
      return out;
    },

    deleteAsset: function (app, asset, done) {
      if (!app || !app.project || !app.client) { if (done) done(); return; }
      app.client.sendRequest({
        name: "delete_project_file",
        project: app.project.id,
        file: "assets/" + asset + ".json",
        thumbnail: true
      }, function () {
        if (app.project.updateAssetList) app.project.updateAssetList();
        if (done) done();
      });
    },

    download: function (data, filename, mime) {
      var blob = data instanceof Blob ? data : new Blob([data], { type: mime || "application/octet-stream" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1000);
    },

    pick: function (accept, asText, done) {
      var input = document.createElement("input");
      input.type = "file";
      input.accept = accept;
      input.addEventListener("change", function () {
        var f = input.files && input.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () { done(reader.result, f); };
        if (asText) reader.readAsText(f); else reader.readAsArrayBuffer(f);
      });
      input.click();
    }
  };


  function freeName(app, kind, base) {
    base = (base || "sound").toLowerCase().replace(/[^a-z0-9_]/g, "");
    if (!base) base = "sound";
    if (!app || !app.project) return base;
    var getter = kind === "music" ? "getMusic" : "getSound";
    if (!app.project[getter](base)) return base;
    for (var i = 2; i < 500; i++) {
      if (!app.project[getter](base + i)) return base + i;
    }
    return base + Date.now();
  }


  var C = function () { return root.ChipCompose; };


  function varLen(n) {
    var bytes = [n & 0x7f];
    while ((n >>= 7)) bytes.unshift((n & 0x7f) | 0x80);
    return bytes;
  }

  function u32(n) { return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]; }
  function u16(n) { return [(n >> 8) & 255, n & 255]; }
  function str(s) { var a = []; for (var i = 0; i < s.length; i++) a.push(s.charCodeAt(i) & 255); return a; }

  var GM_DRUMS = { kick: 36, snare: 38, hat: 42, crash: 49, tom: 45, clap: 39 };

  function drumNoteFor(inst) {
    var n = (inst && inst.name || "").toLowerCase();
    for (var k in GM_DRUMS) if (n.indexOf(k) >= 0) return GM_DRUMS[k];
    return 38;
  }

  function songToMidi(song) {
    var TPQ = 480;
    var rpb = song.rowsPerBeat || 4;
    var tpr = TPQ / rpb;
    var fpr = song.groove && song.groove.length ? song.groove.reduce(function (a, b) { return a + b; }, 0) / song.groove.length : song.framesPerRow;
    var usPerBeat = Math.round(rpb * fpr / 60 * 1e6);
    var tracks = [];
    var t0 = [0, 0xff, 0x51, 3, (usPerBeat >> 16) & 255, (usPerBeat >> 8) & 255, usPerBeat & 255];
    t0 = t0.concat([0, 0xff, 0x03]).concat(varLen((song.name || "song").length)).concat(str(song.name || "song"));
    t0 = t0.concat([0, 0xff, 0x2f, 0]);
    tracks.push(t0);
    var midiCh = 0;
    S.channelsFor(song).forEach(function (ch) {
      var notes = C().notesOf(song, ch);
      if (!notes.length) return;
      var kind = S.channelKind(ch);
      var drum = kind === "noise" || kind === "dpcm";
      var chan = drum ? 9 : midiCh++;
      if (midiCh === 9) midiCh++;
      if (chan > 15) return;
      var evs = [];
      notes.forEach(function (n) {
        var inst = song.instruments[n.instrument];
        var note = drum ? drumNoteFor(inst) : Math.max(0, Math.min(127, n.note));
        var vel = Math.round(((n.volume === null || n.volume === undefined) ? 15 : n.volume) / 15 * 110) + 10;
        var len = drum ? Math.min(n.len, 2) : n.len;
        evs.push({ t: n.row * tpr, d: [0x90 | chan, note, vel] });
        evs.push({ t: (n.row + len) * tpr - 1, d: [0x80 | chan, note, 0] });
      });
      evs.sort(function (a, b) { return a.t - b.t || (a.d[0] & 0xf0) - (b.d[0] & 0xf0); });
      var tr = [0, 0xff, 0x03].concat(varLen(S.CHANNEL_LABELS[ch].length)).concat(str(S.CHANNEL_LABELS[ch]));
      var last = 0;
      evs.forEach(function (e) { tr = tr.concat(varLen(Math.max(0, Math.round(e.t - last)))).concat(e.d); last = Math.round(e.t); });
      tr = tr.concat([0, 0xff, 0x2f, 0]);
      tracks.push(tr);
    });
    var out = str("MThd").concat(u32(6)).concat(u16(1)).concat(u16(tracks.length)).concat(u16(TPQ));
    tracks.forEach(function (t) { out = out.concat(str("MTrk")).concat(u32(t.length)).concat(t); });
    return new Uint8Array(out);
  }

  function parseMidi(buffer) {
    var d = new Uint8Array(buffer), p = 0;
    function rd(n) { var v = 0; for (var i = 0; i < n; i++) v = (v << 8) | d[p++]; return v >>> 0; }
    function rv() { var v = 0, b; do { b = d[p++]; v = (v << 7) | (b & 0x7f); } while (b & 0x80 && p < d.length); return v; }
    if (String.fromCharCode(d[0], d[1], d[2], d[3]) !== "MThd") throw new Error("not a MIDI file");
    p = 4;
    var hl = rd(4);
    rd(2);
    var ntr = rd(2), div = rd(2);
    p = 8 + hl;
    var tempo = 500000, notes = [];
    for (var t = 0; t < ntr && p < d.length; t++) {
      var id = String.fromCharCode(d[p], d[p + 1], d[p + 2], d[p + 3]);
      p += 4;
      var len = rd(4), end = p + len;
      if (id !== "MTrk") { p = end; continue; }
      var time = 0, status = 0, open = {};
      while (p < end) {
        time += rv();
        var b = d[p];
        if (b & 0x80) { status = b; p++; }
        var hi = status & 0xf0, ch = status & 15;
        if (status === 0xff) {
          var type = d[p++], ml = rv();
          if (type === 0x51 && time === 0 || (type === 0x51 && tempo === 500000)) tempo = (d[p] << 16) | (d[p + 1] << 8) | d[p + 2];
          p += ml;
        } else if (status === 0xf0 || status === 0xf7) {
          p += rv();
        } else if (hi === 0x90 || hi === 0x80) {
          var nn = d[p++], vel = d[p++];
          var key = ch + ":" + nn;
          if (hi === 0x90 && vel > 0) { open[key] = { t: time, vel: vel }; }
          else if (open[key]) { notes.push({ track: t, ch: ch, note: nn, start: open[key].t, end: time, vel: open[key].vel }); delete open[key]; }
        } else if (hi === 0xc0 || hi === 0xd0) { p += 1; }
        else { p += 2; }
      }
      p = end;
    }
    return { division: div & 0x8000 ? 96 : div, tempo: tempo, notes: notes };
  }

  function midiToSong(buffer, opts) {
    opts = opts || {};
    var m = parseMidi(buffer);
    var rowsPerBeat = 4;
    var tpr = m.division / rowsPerBeat;
    var bpm = 60e6 / m.tempo;
    var fpr = Math.max(2, Math.min(31, Math.round(3600 / (bpm * rowsPerBeat))));
    var parts = {};
    m.notes.forEach(function (n) {
      var k = n.ch === 9 ? "drums" : n.track + ":" + n.ch;
      (parts[k] || (parts[k] = [])).push(n);
    });
    var melodic = Object.keys(parts).filter(function (k) { return k !== "drums"; }).map(function (k) {
      var list = parts[k];
      var avg = list.reduce(function (a, n) { return a + n.note; }, 0) / list.length;
      return { key: k, list: list, avg: avg, count: list.length };
    }).sort(function (a, b) { return b.count - a.count; }).slice(0, opts.voices || 3);
    melodic.sort(function (a, b) { return b.avg - a.avg; });
    var assign = {};
    var targets = ["pulse1", "pulse2", "triangle"];
    if (melodic.length === 1) targets = ["pulse1"];
    if (melodic.length === 2) targets = ["pulse1", "triangle"];
    melodic.forEach(function (p, i) { assign[targets[i]] = p.list; });
    if (parts.drums) assign.noise = parts.drums;

    var lastRow = 0;
    m.notes.forEach(function (n) { lastRow = Math.max(lastRow, Math.round(n.end / tpr)); });
    var R = 32;
    var nOrder = Math.max(1, Math.ceil((lastRow + 1) / R));
    if (nOrder > 256) nOrder = 256;
    var song = S.makeSong({ name: opts.name || "midi", patternRows: R, framesPerRow: fpr, rowsPerBeat: rowsPerBeat, instruments: S.presetInstruments() });
    song.patterns = {};
    S.channelsFor(song).forEach(function (ch) { song.patterns[ch] = []; });
    song.order = [];
    for (var o = 0; o < nOrder; o++) {
      var e = {};
      S.channelsFor(song).forEach(function (ch) { song.patterns[ch].push(S.emptyPattern(R)); e[ch] = o; });
      song.order.push(e);
    }
    var total = nOrder * R;
    var instFor = { pulse1: 0, pulse2: 1, triangle: 2 };
    Object.keys(assign).forEach(function (ch) {
      var list = assign[ch].map(function (n) {
        return { row: Math.round(n.start / tpr), end: Math.max(Math.round(n.start / tpr) + 1, Math.round(n.end / tpr)), note: n.note, vel: n.vel };
      }).filter(function (n) { return n.row < total; });
      var byRow = {};
      list.forEach(function (n) {
        var cur = byRow[n.row];
        var better = !cur || (ch === "triangle" ? n.note < cur.note : n.note > cur.note);
        if (better) byRow[n.row] = n;
      });
      var rows = Object.keys(byRow).map(Number).sort(function (a, b) { return a - b; });
      var notes = rows.map(function (r, i) {
        var n = byRow[r];
        var next = i + 1 < rows.length ? rows[i + 1] : total;
        var nn = n.note;
        if (ch === "noise") {
          var inst = nn === 35 || nn === 36 ? 4 : (nn === 42 || nn === 44 || nn === 46 ? 6 : 5);
          return { row: r, len: Math.min(2, next - r), note: 60, instrument: inst };
        }
        if (ch === "triangle") while (nn > 60) nn -= 12;
        return { row: r, len: Math.max(1, Math.min(n.end, next) - r), note: nn, instrument: instFor[ch], volume: Math.max(1, Math.round(n.vel / 127 * 15)) };
      });
      C().writeNotes(song, ch, notes, 0, total);
    });
    return song;
  }


  var FS_CHANNELS = {
    Square1: "pulse1", Square2: "pulse2", Triangle: "triangle", Noise: "noise", DPCM: "dpcm",
    VRC6Square1: "vrc6p1", VRC6Square2: "vrc6p2", VRC6Saw: "vrc6saw",
    VRC7FM1: "fm1", VRC7FM2: "fm2", VRC7FM3: "fm3", VRC7FM4: "fm4", VRC7FM5: "fm5", VRC7FM6: "fm6",
    FDS: "fds", MMC5Square1: "mmc5p1", MMC5Square2: "mmc5p2",
    N163Wave1: "n163w1", N163Wave2: "n163w2", N163Wave3: "n163w3", N163Wave4: "n163w4",
    N163Wave5: "n163w5", N163Wave6: "n163w6", N163Wave7: "n163w7", N163Wave8: "n163w8",
    S5BSquare1: "s5b1", S5BSquare2: "s5b2", S5BSquare3: "s5b3",
    EPSMSquare1: "epsq1", EPSMSquare2: "epsq2", EPSMSquare3: "epsq3",
    EPSMFM1: "epfm1", EPSMFM2: "epfm2", EPSMFM3: "epfm3", EPSMFM4: "epfm4", EPSMFM5: "epfm5", EPSMFM6: "epfm6",
    EPSMRythm1: "eprh1", EPSMRythm2: "eprh2", EPSMRythm3: "eprh3", EPSMRythm4: "eprh4", EPSMRythm5: "eprh5", EPSMRythm6: "eprh6"
  };
  var FS_EXP = { VRC6: "vrc6", VRC7: "vrc7", FDS: "fds", MMC5: "mmc5", N163: "n163", S5B: "s5b", EPSM: "epsm" };
  var FS_ENV = { Volume: "volume", Arpeggio: "arpeggio", Pitch: "pitch", DutyCycle: "duty", FDSWave: "wave", FDSMod: "mod", N163Wave: "wave", MixerSettings: "mixer", NoiseFreq: "noiseFreq" };
  var EPSM_DEFAULT = [0x04, 0xc0, 0x00, 0x20, 0x1f, 0x00, 0x00, 0x07, 0x00, 0x00, 0x00, 0x1f, 0x00, 0x00, 0x07, 0x00, 0x00, 0x20, 0x1f, 0x00, 0x00, 0x07, 0x00, 0x00, 0x00, 0x1f, 0x00, 0x00, 0x07, 0x00, 0x00];
  var FS_NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

  function fsNoteToMidi(name) {
    if (name === "Stop") return S.NOTE_CUT;
    if (name === "Release") return S.NOTE_OFF;
    var oct = parseInt(name.charAt(name.length - 1), 10);
    var idx = FS_NOTES.indexOf(name.substr(0, name.length - 1));
    if (idx < 0 || isNaN(oct)) return null;
    return oct * 12 + idx + 1 + 11;
  }

  function fsOctaveShift(ch, inst) {
    var kind = S.channelKind(ch);
    if (kind === "pulse" || kind === "vrc6pulse" || kind === "saw") return 12;
    if (kind === "fds") return -12;
    if (kind === "n163") {
      var size = (inst && inst.n163WaveSize) || 16;
      return Math.round(12 * Math.log(32 / size) / Math.LN2);
    }
    return 0;
  }

  function midiToFsNote(midi) {
    var v = midi - 11;
    if (v < 1) v = 1;
    if (v > 96) v = 96;
    return FS_NOTES[(v - 1) % 12] + Math.floor((v - 1) / 12);
  }

  function parseAttrs(line) {
    var out = {}, re = /(\w+)="((?:[^"\\]|\\.)*)"/g, m;
    while ((m = re.exec(line))) out[m[1]] = m[2].replace(/\\"/g, "\"");
    return out;
  }

  function famiTextToSongs(text) {
    var lines = text.split(/\r?\n/);
    var project = { expansions: [], n163: 4, samples: [], sampleIndex: {}, instruments: [], instIndex: {}, arps: [], arpIndex: {}, songs: [], warnings: [] };
    var inst = null, song = null, channel = null, pattern = null;
    lines.forEach(function (raw) {
      var line = raw.trim();
      if (!line) return;
      var kw = line.split(/\s/)[0];
      var a = parseAttrs(line);
      switch (kw) {
        case "Project":
          if (a.Expansions) a.Expansions.split(",").forEach(function (x) {
            if (FS_EXP[x]) project.expansions.push(FS_EXP[x]); else project.warnings.push(x + " is not supported; its channels are skipped");
          });
          if (a.NumN163Channels) project.n163 = parseInt(a.NumN163Channels, 10);
          project.name = a.Name;
          break;
        case "DPCMSample":
          project.sampleIndex[a.Name] = project.samples.length;
          project.samples.push(S.makeSample(a.Name, S.hexToBytes(a.Data || ""), a.DmcInitialValue ? parseInt(a.DmcInitialValue, 10) * 2 : 64));
          break;
        case "Instrument":
          var exp = a.Expansion ? FS_EXP[a.Expansion] : null;
          inst = S.makeInstrument(a.Name, { type: exp === "epsm" ? "opn" : (exp || "2a03"), color: a.Color ? "#" + a.Color.slice(0, 6) : INST_COLORS[project.instruments.length % INST_COLORS.length] });
          inst.volume = S.makeEnvelope([]);
          inst.duty = S.makeEnvelope([]);
          if (exp === "epsm" && root.Chip16) {
            var regs = EPSM_DEFAULT.slice();
            if (a.EpsmPatch === "0") for (var er = 0; er < 31; er++) regs[er] = parseInt(a["EpsmReg" + er] || "0", 10);
            inst.fm = root.Chip16.fmFromRegs(regs);
            inst.ssgEnv = {
              shape: parseInt(a.EPSMSquareEnvelopeShape || "0", 10), autoPitch: a.EPSMSquareEnvelopeAutoPitch !== "False",
              octave: parseInt(a.EPSMSquareEnvelopeAutoPitchOctave || "3", 10), period: parseInt(a.EPSMSquareEnvelopePitch || "1000", 10)
            };
          }
          if (exp === "s5b" && a.S5BEnvelopeShape !== undefined) {
            inst.ssgEnv = {
              shape: parseInt(a.S5BEnvelopeShape || "0", 10), autoPitch: a.S5BEnvelopeAutoPitch !== "False",
              octave: parseInt(a.S5BEnvelopeAutoPitchOctave || "3", 10), period: parseInt(a.S5BEnvelopePitch || "1000", 10)
            };
          }
          if (exp === "vrc7") {
            inst.fmPatch = parseInt(a.Vrc7Patch || "1", 10);
            if (inst.fmPatch === 0) { inst.fmRegs = []; for (var r = 0; r < 8; r++) inst.fmRegs.push(parseInt(a["Vrc7Reg" + r] || "0", 10)); }
          }
          if (exp === "fds") {
            inst.fdsModSpeed = parseInt(a.FdsModSpeed || "0", 10);
            inst.fdsModDepth = parseInt(a.FdsModDepth || "0", 10);
            inst.fdsModDelay = parseInt(a.FdsModDelay || "0", 10);
          }
          if (exp === "n163") inst.n163WaveSize = parseInt(a.N163WaveSize || "16", 10);
          if (!exp && project.dpcmOnly) inst.type = "dpcm";
          project.instIndex[a.Name] = project.instruments.length;
          project.instruments.push(inst);
          break;
        case "DPCMMapping":
          if (inst) {
            var mn = fsNoteToMidi(a.Note);
            if (mn !== null && project.sampleIndex[a.Sample] !== undefined) {
              if (!inst.samples) inst.samples = {};
              inst.samples[mn] = { sample: project.sampleIndex[a.Sample], pitch: parseInt(a.Pitch || "15", 10), loop: a.Loop === "True" };
              inst.hasSamples = true;
            }
          }
          break;
        case "Envelope":
          if (inst && FS_ENV[a.Type]) {
            var vals = (a.Values || "").split(",").filter(function (x) { return x !== ""; }).map(Number);
            var env = S.makeEnvelope(vals, a.Loop !== undefined ? parseInt(a.Loop, 10) : -1, a.Release !== undefined ? parseInt(a.Release, 10) : -1);
            inst[FS_ENV[a.Type]] = env;
            if (a.Type === "Pitch" && a.Relative === "True") inst.pitchRelative = true;
          }
          break;
        case "Arpeggio":
          project.arpIndex[a.Name] = project.arps.length;
          project.arps.push({ name: a.Name, color: a.Color ? "#" + a.Color.slice(0, 6) : "#FFB050", env: S.makeEnvelope((a.Values || "0").split(",").map(Number), a.Loop !== undefined ? parseInt(a.Loop, 10) : -1) });
          break;
        case "Song":
          inst = null;
          var noteLen = parseInt(a.NoteLength || "1", 10);
          var groove = a.Groove ? a.Groove.split("-").map(Number) : null;
          var ft = a.FamiTrackerSpeed !== undefined;
          song = {
            name: a.Name || "song",
            length: parseInt(a.Length || "1", 10),
            loopPoint: parseInt(a.LoopPoint || "0", 10),
            patternLength: parseInt(a.PatternLength || "16", 10),
            beatLength: parseInt(a.BeatLength || "4", 10),
            noteLength: ft ? 1 : noteLen,
            fpr: ft ? parseInt(a.FamiTrackerSpeed, 10) : noteLen,
            groove: !ft && groove && groove.some(function (g) { return g !== groove[0]; }) ? groove : null,
            channels: {}
          };
          project.songs.push(song);
          break;
        case "PatternCustomSettings":
          project.warnings.push("custom pattern lengths are played at the song's length");
          break;
        case "Channel":
          channel = song ? { id: FS_CHANNELS[a.Type], patterns: {}, instances: {} } : null;
          if (channel && channel.id) song.channels[channel.id] = channel;
          break;
        case "Pattern":
          pattern = channel ? { name: a.Name, notes: [] } : null;
          if (pattern) channel.patterns[a.Name] = pattern;
          break;
        case "Note":
          if (pattern) pattern.notes.push(a);
          break;
        case "PatternInstance":
          if (channel) channel.instances[parseInt(a.Time, 10)] = a.Pattern;
          break;
      }
    });
    project.instruments.forEach(function (i) {
      if (!i.volume.values.length) i.volume = S.makeEnvelope([15]);
      if (!i.duty.values.length) i.duty = S.makeEnvelope([i.type === "vrc6" ? 7 : 2]);
      if (i.hasSamples) { i.type = "dpcm"; delete i.hasSamples; }
    });
    return project;
  }

  function famiProjectSong(project, songIndex) {
    var fs = project.songs[songIndex || 0];
    if (!fs) throw new Error("no song in that file");
    var R = fs.patternLength;
    var song = S.makeSong({
      name: fs.name, patternRows: R, framesPerRow: fs.fpr, rowsPerBeat: fs.beatLength,
      beatsPerBar: 4, groove: fs.groove, loopPoint: fs.loopPoint,
      expansions: project.expansions, n163Channels: project.n163,
      instruments: JSON.parse(JSON.stringify(project.instruments)),
      arpeggios: project.arps.length ? JSON.parse(JSON.stringify(project.arps)) : undefined,
      samples: project.samples.length ? JSON.parse(JSON.stringify(project.samples)) : null
    });
    song.patterns = {};
    song.order = [];
    var chans = S.channelsFor(song);
    chans.forEach(function (ch) { song.patterns[ch] = []; });
    var noiseInsts = {};

    chans.forEach(function (ch) {
      var c = fs.channels[ch];
      var names = {};
      if (!c) return;
      Object.keys(c.patterns).forEach(function (pn) {
        var p = S.emptyPattern(R);
        var fp = c.patterns[pn];
        fp.notes.forEach(function (a) {
          var t = parseInt(a.Time, 10);
          var row = Math.floor(t / fs.noteLength);
          if (row < 0 || row >= R) return;
          var cellv = {};
          if (a.Value !== undefined) {
            var midi = fsNoteToMidi(a.Value);
            if (midi === null) return;
            if (a.Instrument !== undefined && project.instIndex[a.Instrument] !== undefined) cellv.instrument = project.instIndex[a.Instrument];
            else cellv.instrument = 0;
            var shift = midi >= 0 ? fsOctaveShift(ch, project.instruments[cellv.instrument]) : 0;
            cellv.note = midi >= 0 ? midi + shift : midi;
            if (ch === "noise" && S.isNote(cellv)) noiseInsts[cellv.instrument] = true;
            if (a.Arpeggio !== undefined && project.arpIndex[a.Arpeggio] !== undefined) cellv.arp = project.arpIndex[a.Arpeggio];
            if (a.SlideTarget) cellv.slide = fsNoteToMidi(a.SlideTarget) + shift;
            if (a.Attack === "False") cellv.legato = true;
            if (S.isNote(cellv) && a.Duration) {
              var dur = Math.max(1, Math.round(parseInt(a.Duration, 10) / fs.noteLength));
              var rel = a.Release ? Math.round(parseInt(a.Release, 10) / fs.noteLength) : -1;
              cellv._dur = dur;
              cellv._rel = rel;
            }
          } else {
            cellv.note = null;
          }
          if (a.Volume !== undefined) cellv.volume = parseInt(a.Volume, 10);
          if (a.VolumeSlideTarget !== undefined) cellv.volSlide = parseInt(a.VolumeSlideTarget, 10);
          if (a.VibratoSpeed !== undefined) { cellv.vibSpeed = parseInt(a.VibratoSpeed, 10); cellv.vibDepth = parseInt(a.VibratoDepth || "0", 10); }
          if (a.Speed !== undefined) cellv.speed = parseInt(a.Speed, 10);
          if (a.FinePitch !== undefined) cellv.fine = parseInt(a.FinePitch, 10);
          if (a.DutyCycle !== undefined) cellv.duty = parseInt(a.DutyCycle, 10);
          if (a.NoteDelay !== undefined) cellv.delay = parseInt(a.NoteDelay, 10);
          if (a.CutDelay !== undefined) cellv.cut = parseInt(a.CutDelay, 10);
          if (a.FdsModDepth !== undefined) cellv.modDepth = parseInt(a.FdsModDepth, 10);
          if (a.FdsModSpeed !== undefined) cellv.modSpeed = parseInt(a.FdsModSpeed, 10);
          if (cellv.volume === undefined) cellv.volume = null;
          if (cellv.instrument === undefined) cellv.instrument = 0;
          p[row] = cellv;
        });
        for (var r = 0; r < R; r++) {
          var cv = p[r];
          if (!cv || cv._dur === undefined) continue;
          var endRow = r + cv._dur;
          if (cv._rel > 0 && r + cv._rel < R && r + cv._rel < endRow && !p[r + cv._rel]) p[r + cv._rel] = { note: S.NOTE_OFF, instrument: 0, volume: null };
          if (endRow < R && !p[endRow]) p[endRow] = { note: S.NOTE_CUT, instrument: 0, volume: null };
          delete cv._dur; delete cv._rel;
        }
        names[pn] = song.patterns[ch].length;
        song.patterns[ch].push(p);
      });
      c.names = names;
    });
    Object.keys(noiseInsts).forEach(function (i) { if (song.instruments[i]) song.instruments[i].noiseTracksNote = true; });

    for (var o = 0; o < fs.length; o++) {
      var e = {};
      chans.forEach(function (ch) {
        var c = fs.channels[ch];
        var pn = c && c.instances[o];
        if (pn !== undefined && c.names[pn] !== undefined) e[ch] = c.names[pn];
        else {
          song.patterns[ch].push(S.emptyPattern(R));
          e[ch] = song.patterns[ch].length - 1;
        }
      });
      song.order.push(e);
    }
    if (!song.order.length) song.order.push({});
    S.normalizeSong(song);
    if (!song.instruments.length) song.instruments = S.presetInstruments();
    return song;
  }

  function q(s) { return "\"" + String(s).replace(/"/g, "\\\"") + "\""; }
  function attr(k, v) { return " " + k + "=" + q(v); }

  function songToFamiText(song) {
    song = S.normalizeSong(JSON.parse(JSON.stringify(song)));
    var lines = [];
    var warnings = songToFamiText.warnings = [];
    var exps = (song.expansions || []).map(function (x) { for (var k in FS_EXP) if (FS_EXP[k] === x) return k; warnings.push(S.EXPANSIONS[x].label + " is not a FamiStudio chip, so its channels are left out"); return null; }).filter(Boolean);
    if (song.expansions.indexOf("epsm") >= 0) {
      var copies = {};
      S.channelsFor(song).forEach(function (ch) {
        if (!/^ep/.test(ch)) return;
        (song.patterns[ch] || []).forEach(function (p) {
          p.forEach(function (c) {
            if (!c || !S.isNote(c)) return;
            var it = song.instruments[c.instrument];
            if (!it || it.type === "opn") return;
            if (copies[c.instrument] === undefined) {
              var cp = S.cloneInstrument(it);
              cp.name = it.name + " EPSM";
              cp.type = "opn";
              cp.fm = root.Chip16.fmFromRegs(EPSM_DEFAULT);
              song.instruments.push(cp);
              copies[c.instrument] = song.instruments.length - 1;
            }
            c.instrument = copies[c.instrument];
          });
        });
      });
    }
    var pl = "Project" + attr("Version", "4.2.0") + attr("TempoMode", "FamiStudio") + attr("Name", song.name || "song") + attr("Author", "microStudio Chip Studio");
    if (exps.length) pl += attr("Expansions", exps.join(","));
    if (song.expansions.indexOf("n163") >= 0) pl += attr("NumN163Channels", song.n163Channels);
    lines.push(pl);
    var usesDpcm = song.instruments.some(function (i) { return i.type === "dpcm"; });
    var samples = song.samples || (usesDpcm ? S.kitSamples() : []);
    samples.forEach(function (s) { lines.push("\tDPCMSample" + attr("Name", s.name) + attr("Data", s.data)); });
    var FS_EXP_REV = { vrc6: "VRC6", vrc7: "VRC7", fds: "FDS", n163: "N163", s5b: "S5B", opn: "EPSM" };
    var names = {};
    song.instruments.forEach(function (inst, i) {
      var name = inst.name || ("inst" + i);
      while (names[name]) name += "_";
      names[name] = true;
      inst._fsName = name;
      var l = "\tInstrument" + attr("Name", name);
      if (inst.color) l += attr("Color", inst.color.replace("#", "").toUpperCase());
      var t = inst.type || "2a03";
      if (FS_EXP_REV[t]) {
        l += attr("Expansion", FS_EXP_REV[t]);
        if (t === "fds") l += attr("FdsWavePreset", "Custom") + attr("FdsModPreset", "Custom") + attr("FdsModSpeed", inst.fdsModSpeed || 0) + attr("FdsModDepth", inst.fdsModDepth || 0) + attr("FdsModDelay", inst.fdsModDelay || 0);
        if (t === "n163") l += attr("N163WavePreset", "Custom") + attr("N163WaveSize", inst.n163WaveSize || 16) + attr("N163WavePos", 0) + attr("N163WaveCount", 1);
        if (t === "vrc7") {
          l += attr("Vrc7Patch", inst.fmPatch || 0);
          if (!inst.fmPatch) for (var r = 0; r < 8; r++) l += attr("Vrc7Reg" + r, (inst.fmRegs || [])[r] || 0);
        }
        if (t === "opn") {
          var regs = root.Chip16.fmToRegs(inst.fm || root.Chip16.makeFm());
          l += attr("EpsmPatch", 0);
          for (var er = 0; er < 31; er++) l += attr("EpsmReg" + er, regs[er]);
        }
        if (t === "opn" || t === "s5b") {
          var se = inst.ssgEnv || { shape: 0, autoPitch: true, octave: 3, period: 1000 };
          var pre = t === "opn" ? "EPSMSquare" : "S5B";
          l += attr(pre + "EnvelopeShape", se.shape || 0) + attr(pre + "EnvelopeAutoPitch", se.autoPitch === false ? "False" : "True") + attr(pre + "EnvelopeAutoPitchOctave", se.octave === undefined ? 3 : se.octave);
          if (se.autoPitch === false) l += attr(pre + "EnvelopePitch", se.period || 1000);
        }
      }
      lines.push(l);
      if (t === "dpcm") {
        for (var n = 24; n < 108; n++) {
          var m = inst.samples && inst.samples[n];
          var si = m ? m.sample : (n >= 48 && n < 48 + samples.length ? n - 48 : -1);
          if (si >= 0 && samples[si]) lines.push("\t\tDPCMMapping" + attr("Note", midiToFsNote(n)) + attr("Sample", samples[si].name) + attr("Pitch", m ? m.pitch : 15) + attr("Loop", m && m.loop ? "True" : "False"));
        }
      }
      [["volume", "Volume"], ["arpeggio", "Arpeggio"], ["pitch", "Pitch"], ["duty", "DutyCycle"]].forEach(function (p) {
        var env = inst[p[0]];
        if (!env || !env.values || !env.values.length || t === "dpcm") return;
        if (p[0] === "duty" && (t === "vrc7" || t === "fds" || t === "n163" || t === "s5b" || t === "opn" || t === "sample" || t === "wave")) return;
        var el2 = "\t\tEnvelope" + attr("Type", p[1]) + attr("Length", env.values.length);
        if (env.loop >= 0) el2 += attr("Loop", env.loop);
        if (env.release >= 0 && p[0] !== "duty") el2 += attr("Release", env.release);
        if (p[0] === "pitch" && inst.pitchRelative) el2 += attr("Relative", "True");
        el2 += attr("Values", env.values.join(","));
        lines.push(el2);
      });
      if (inst.wave && (t === "fds" || t === "n163")) lines.push("\t\tEnvelope" + attr("Type", t === "fds" ? "FDSWave" : "N163Wave") + attr("Length", inst.wave.values.length) + attr("Values", inst.wave.values.join(",")));
      if (inst.mod && t === "fds") lines.push("\t\tEnvelope" + attr("Type", "FDSMod") + attr("Length", inst.mod.values.length) + attr("Values", inst.mod.values.join(",")));
      [["mixer", "MixerSettings"], ["noiseFreq", "NoiseFreq"]].forEach(function (p) {
        var env = inst[p[0]];
        if (!env || !env.values || !env.values.length || (t !== "s5b" && t !== "opn")) return;
        var el3 = "\t\tEnvelope" + attr("Type", p[1]) + attr("Length", env.values.length);
        if (env.loop >= 0) el3 += attr("Loop", env.loop);
        lines.push(el3 + attr("Values", env.values.join(",")));
      });
    });
    (song.arpeggios || []).forEach(function (a) {
      var l = "\tArpeggio" + attr("Name", a.name) + attr("Length", a.env.values.length);
      if (a.env.loop >= 0) l += attr("Loop", a.env.loop);
      lines.push(l + attr("Values", a.env.values.join(",")));
    });
    var fpr = song.framesPerRow;
    var groove = song.groove && song.groove.length ? song.groove : [fpr];
    var noteLen = Math.min.apply(null, groove);
    lines.push("\tSong" + attr("Name", song.name || "song") + attr("Length", song.order.length) + attr("LoopPoint", song.loopPoint || 0) +
      attr("PatternLength", song.patternRows) + attr("BeatLength", song.rowsPerBeat || 4) + attr("NoteLength", noteLen) +
      attr("Groove", groove.join("-")) + attr("GroovePaddingMode", "Middle"));
    var FS_CH_REV = {};
    for (var k in FS_CHANNELS) FS_CH_REV[FS_CHANNELS[k]] = k;
    var fsChans = S.channelsFor(song).filter(function (ch) { return !!FS_CH_REV[ch]; });
    if (song.base === false) fsChans = ["pulse1", "pulse2", "triangle", "noise", "dpcm"].concat(fsChans);
    fsChans.forEach(function (ch) {
      lines.push("\t\tChannel" + attr("Type", FS_CH_REV[ch]));
      var list = song.patterns[ch] || [];
      var used = {};
      song.order.forEach(function (o) { used[o[ch]] = true; });
      list.forEach(function (p, pi) {
        if (!used[pi]) return;
        lines.push("\t\t\tPattern" + attr("Name", "Pattern " + (pi + 1)));
        for (var r = 0; r < p.length; r++) {
          var c = p[r];
          if (!c) continue;
          var l = "\t\t\t\tNote" + attr("Time", r * noteLen);
          if (c.note === S.NOTE_OFF) l += attr("Value", "Release");
          else if (c.note === S.NOTE_CUT) l += attr("Value", "Stop");
          else if (S.isNote(c)) {
            var end = r + 1;
            while (end < p.length && !p[end]) end++;
            var instr = song.instruments[c.instrument];
            var octs = fsOctaveShift(ch, instr);
            l += attr("Value", midiToFsNote(c.note - octs)) + attr("Duration", (end - r) * noteLen);
            if (instr) l += attr("Instrument", instr._fsName);
            if (c.arp !== undefined && c.arp !== null && song.arpeggios[c.arp]) l += attr("Arpeggio", song.arpeggios[c.arp].name);
            if (c.slide !== undefined && c.slide !== null) l += attr("SlideTarget", midiToFsNote(c.slide - octs));
            if (c.legato) l += attr("Attack", "False");
          }
          if (c.volume !== null && c.volume !== undefined) l += attr("Volume", c.volume);
          if (c.volSlide !== undefined && c.volSlide !== null) l += attr("VolumeSlideTarget", c.volSlide);
          if (c.vibSpeed !== undefined && c.vibSpeed !== null) l += attr("VibratoSpeed", c.vibSpeed) + attr("VibratoDepth", c.vibDepth || 0);
          if (c.speed) l += attr("Speed", c.speed);
          if (c.fine !== undefined && c.fine !== null) l += attr("FinePitch", c.fine);
          if (c.duty !== undefined && c.duty !== null && c.duty >= 0) l += attr("DutyCycle", c.duty);
          if (c.delay) l += attr("NoteDelay", c.delay);
          if (c.cut) l += attr("CutDelay", c.cut);
          lines.push(l);
        }
      });
      song.order.forEach(function (o, t) { if (o[ch] !== undefined && list[o[ch]]) lines.push("\t\t\tPatternInstance" + attr("Time", t) + attr("Pattern", "Pattern " + (o[ch] + 1))); });
    });
    song.instruments.forEach(function (i) { delete i._fsName; });
    return lines.join("\n") + "\n";
  }

  function loadSampleFile(file, done) {
    var name = (file.name || "sample").replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9_ ]/g, "").slice(0, 24) || "sample";
    var reader = new FileReader();
    reader.onload = function () {
      if (/\.dmc$/i.test(file.name)) { done(S.makeSample(name, Array.from(new Uint8Array(reader.result)).slice(0, 4081))); return; }
      var ctx = ChipAudio.ensure();
      if (!ctx) { done(null, "no audio"); return; }
      ctx.decodeAudioData(reader.result.slice(0), function (buf) {
        var data = buf.getChannelData(0);
        if (buf.numberOfChannels > 1) {
          var r2 = buf.getChannelData(1), mix = new Float32Array(data.length);
          for (var i = 0; i < data.length; i++) mix[i] = (data[i] + r2[i]) / 2;
          data = mix;
        }
        var maxLen = Math.floor(buf.sampleRate * 0.98);
        if (data.length > maxLen) data = data.subarray(0, maxLen);
        done(S.makeSample(name, S.encodeSample(data, buf.sampleRate, 15)));
      }, function () { done(null, "the browser could not decode it"); });
    };
    reader.onerror = function () { done(null, "could not read it"); };
    reader.readAsArrayBuffer(file);
  }

  function loadPcmFile(file, done) {
    var name = (file.name || "sample").replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9_ ]/g, "").slice(0, 24) || "sample";
    var reader = new FileReader();
    reader.onload = function () {
      var ctx = ChipAudio.ensure();
      if (!ctx) { done(null, "no audio"); return; }
      ctx.decodeAudioData(reader.result.slice(0), function (buf) {
        var data = buf.getChannelData(0);
        if (buf.numberOfChannels > 1) {
          var r2 = buf.getChannelData(1), mix = new Float32Array(data.length);
          for (var i = 0; i < data.length; i++) mix[i] = (data[i] + r2[i]) / 2;
          data = mix;
        }
        var rate = 32000, n = Math.min(Math.floor(data.length * rate / buf.sampleRate), rate * 4);
        var out = new Float32Array(n), peak = 0;
        for (var k = 0; k < n; k++) {
          var pos = k * buf.sampleRate / rate, i0 = Math.floor(pos), f = pos - i0;
          var v = (data[i0] || 0) * (1 - f) + (data[i0 + 1] || 0) * f;
          out[k] = v;
          if (Math.abs(v) > peak) peak = Math.abs(v);
        }
        if (peak > 0) for (k = 0; k < n; k++) out[k] *= 0.95 / peak;
        var pcm = root.Chip16.makePcm(name, out, rate, { root: 60 });
        pcm.length = n;
        done(pcm);
      }, function () { done(null, "the browser could not decode it"); });
    };
    reader.onerror = function () { done(null, "could not read it"); };
    reader.readAsArrayBuffer(file);
  }

  var ChipIO = {
    loadPcmFile: loadPcmFile,
    songToMidi: songToMidi,
    parseMidi: parseMidi,
    midiToSong: midiToSong,
    famiTextToSongs: famiTextToSongs,
    famiProjectSong: famiProjectSong,
    songToFamiText: songToFamiText,
    loadSampleFile: loadSampleFile,
    midiToFsNote: midiToFsNote,
    fsNoteToMidi: fsNoteToMidi,
    fsOctaveShift: fsOctaveShift
  };


  var openDialog = null;
  function choice(title, text, buttons) {
    closeMenus();
    if (openDialog) openDialog();
    var veil = el("div", "chip-dialog-veil");
    var box = el("div", "chip-dialog");
    box.appendChild(el("div", "chip-dialog-title", title));
    if (text) box.appendChild(el("div", "chip-dialog-text", text));
    var note = el("div", "chip-dialog-note");
    note.style.display = "none";
    box.appendChild(note);
    var row2 = el("div", "chip-dialog-buttons");
    var busy = false, closed = false;
    var close = function () {
      if (closed) return;
      closed = true;
      veil.remove();
      document.removeEventListener("keydown", onKey, true);
      if (openDialog === close) openDialog = null;
    };
    var setNote = function (t, bad) { note.style.display = t ? "" : "none"; note.textContent = t || ""; note.classList.toggle("bad", !!bad); };
    var pick = function (b) {
      if (busy) return;
      if (!b.wait) { close(); if (b.action) b.action(); return; }
      busy = true;
      box.classList.add("busy");
      setNote(b.busyText || "working...");
      var finish = function (ok, message) {
        if (closed) return;
        busy = false;
        box.classList.remove("busy");
        if (ok !== false) close();
        else setNote(message || "that did not work", true);
      };
      try { b.action(finish, setNote); } catch (e) { finish(false, String(e && e.message || e)); }
    };
    buttons.forEach(function (b, i) {
      var btn = el("div", "chip-btn" + (b.primary ? " primary" : "") + (b.danger ? " danger" : ""));
      if (b.icon) btn.appendChild(icon(b.icon));
      btn.appendChild(el("span", null, b.label));
      btn.addEventListener("click", function (e) { e.stopPropagation(); pick(b); });
      row2.appendChild(btn);
    });
    box.appendChild(row2);
    veil.appendChild(box);
    veil.addEventListener("mousedown", function (e) { if (e.target === veil) pick(buttons[buttons.length - 1]); });
    var onKey = function (e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); pick(buttons[buttons.length - 1]); }
      else if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); var p = buttons.filter(function (b) { return b.primary; })[0]; if (p) pick(p); }
    };
    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(veil);
    openDialog = close;
    return close;
  }

  var StudioGuard = {
    studios: [],
    register: function (studio) { if (this.studios.indexOf(studio) < 0) this.studios.push(studio); },
    unsaved: function () { return this.studios.filter(function (s) { try { return s.hasUnsavedWork(); } catch (e) { return false; } }); },
    confirm: function (what, proceed, cancel, opts) {
      opts = opts || {};
      var list = this.unsaved();
      if (!list.length) { proceed(); return; }
      var names = list.map(function (s) { return s.unsavedLabel(); }).join(" and ");
      var saveAll = function (i, finish) {
        if (i >= list.length) { finish(true); proceed(); return; }
        list[i].save(false, function (ok, why) { if (ok === false) { finish(false, "Could not save " + list[i].unsavedLabel() + (why ? ": " + why : "") + ". Try again, or keep it as a draft."); return; } saveAll(i + 1, finish); });
      };
      choice("Unsaved work", names + " " + (list.length > 1 ? "have" : "has") + " changes that are not saved. " + what,
        [{ label: "Save and continue", icon: "save", primary: true, wait: true, busyText: "saving...", action: function (finish) { saveAll(0, finish); } },
         { label: opts.keepDraft ? "Keep as draft" : "Don't save", icon: opts.keepDraft ? "life-ring" : "times", danger: !opts.keepDraft, action: function () { if (!opts.keepDraft) list.forEach(function (s) { if (s.discardDraft) s.discardDraft(); }); else list.forEach(function (s) { if (s.flushDraft) s.flushDraft(); }); proceed(); } },
         { label: "Cancel", action: function () { if (cancel) cancel(); } }]);
    }
  };
  if (typeof window !== "undefined") {
    window.ChipStudioGuard = StudioGuard;
    window.addEventListener("beforeunload", function (e) {
      if (StudioGuard.unsaved().length) { e.preventDefault(); e.returnValue = ""; return ""; }
    });
  }

  var Drafts = {
    key: function (kind, app) { return "chipdraft:" + kind + ":" + (app && app.project ? app.project.id : "none"); },
    save: function (kind, app, draft) {
      try { localStorage.setItem(this.key(kind, app), JSON.stringify(draft)); } catch (e) { }
    },
    load: function (kind, app) {
      try { var t = localStorage.getItem(this.key(kind, app)); return t ? JSON.parse(t) : null; } catch (e) { return null; }
    },
    clear: function (kind, app) { try { localStorage.removeItem(this.key(kind, app)); } catch (e) { } }
  };
  function timeAgo(t) {
    var s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 60) return "a moment ago";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    return new Date(t).toLocaleDateString();
  }

  var ChipUI = {
    THEME: THEME,
    choice: choice,
    StudioGuard: StudioGuard,
    Drafts: Drafts,
    timeAgo: timeAgo,
    INST_COLORS: INST_COLORS,
    el: el,
    icon: icon,
    button: button,
    toolButton: toolButton,
    barButton: barButton,
    labelled: labelled,
    row: row,
    numberInput: numberInput,
    textInput: textInput,
    slider: slider,
    select: select,
    checkbox: checkbox,
    segmented: segmented,
    section: section,
    hint: hint,
    hidpi: hidpi,
    popupMenu: popupMenu,
    closeMenus: closeMenus,
    ChipAudio: ChipAudio,
    StreamPlayer: StreamPlayer,
    EnvelopeEditor: EnvelopeEditor,
    InstrumentPanel: InstrumentPanel,
    Keyboard: Keyboard,
    ChipSave: ChipSave,
    ChipIO: ChipIO,
    freeName: freeName
  };

  root.ChipUI = ChipUI;
  root.ChipIO = ChipIO;
  if (typeof module === "object" && module.exports) module.exports = ChipUI;
})(typeof window !== "undefined" ? window : globalThis);

