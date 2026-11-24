(function (root) {
  "use strict";
  var U = root.ChipUI;

  var LINES = {
    sound: {
      microscript_v2: 'audio.playSound("NAME")', javascript: 'audio.playSound("NAME")', typescript: 'audio.playSound("NAME")', python: 'audio.playSound("NAME")',
      lua: 'audio:playSound("NAME")', tiberscript: 'sfx("NAME")', tiberscript_v11: 'sfx("NAME")', assemblyscript: 'Audio.sfx("NAME")',
      csharp: 'Audio.PlaySound("NAME", 1, 1, 0, false);', java: 'Audio.playSound("NAME", 1, 1, 0, false);', rust: 'audio::play_sound("NAME", 1.0, 1.0, 0.0, false);',
      zig: 'ms.audio.playSound("NAME", 1, 1, 0, 0);', gdscript: 'audio.play_sound("NAME", 1, 1, 0, 0)'
    },
    music: {
      microscript_v2: 'audio.playMusic("NAME")', javascript: 'audio.playMusic("NAME")', typescript: 'audio.playMusic("NAME")', python: 'audio.playMusic("NAME")',
      lua: 'audio:playMusic("NAME")', tiberscript: 'tune("NAME")', tiberscript_v11: 'tune("NAME")', assemblyscript: 'Audio.tune("NAME")',
      csharp: 'Audio.PlayMusic("NAME", 1, false);', java: 'Audio.playMusic("NAME", 1, false);', rust: 'audio::play_music("NAME", 1.0, false);',
      zig: 'ms.audio.playMusic("NAME", 1, 0);', gdscript: 'audio.play_music("NAME", 1, 0)'
    }
  };

  function clock(s) {
    var cs = Math.round((s >= 0 ? s : 0) * 100), m = Math.floor(cs / 6000), r = (cs % 6000) / 100;
    return m + ":" + (r < 10 ? "0" : "") + r.toFixed(2);
  }
  function kb(bytes) { return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB"; }
  function db(v) { return v > 0 ? (20 * Math.log10(v)).toFixed(1) + " dB" : "silent"; }

  function study(buf, columns) {
    var n = buf.length, ch = buf.numberOfChannels, peaks = new Float32Array(columns * 2), peak = 0, sum = 0, count = 0;
    var data = [];
    for (var c = 0; c < ch; c++) data.push(buf.getChannelData(c));
    var per = Math.max(1, Math.floor(n / columns));
    for (var x = 0; x < columns; x++) {
      var lo = 1, hi = -1, from = x * per, to = Math.min(n, from + per);
      for (var i = from; i < to; i++) {
        var v = 0;
        for (c = 0; c < ch; c++) v += data[c][i];
        v /= ch;
        if (v < lo) lo = v;
        if (v > hi) hi = v;
        var a = v < 0 ? -v : v;
        if (a > peak) peak = a;
        if ((i & 7) === 0) { sum += v * v; count++; }
      }
      if (from >= to) { lo = 0; hi = 0; }
      peaks[x * 2] = lo; peaks[x * 2 + 1] = hi;
    }
    var gate = Math.max(0.001, peak * 0.01), lead = 0, tail = 0;
    var first = 0, last = n - 1;
    for (; first < n; first += 64) { var f = 0; for (c = 0; c < ch; c++) f = Math.max(f, Math.abs(data[c][first])); if (f > gate) break; }
    for (; last > 0; last -= 64) { var l = 0; for (c = 0; c < ch; c++) l = Math.max(l, Math.abs(data[c][last])); if (l > gate) break; }
    lead = Math.min(n, first) / buf.sampleRate; tail = Math.max(0, Math.min(n, n - 1 - last)) / buf.sampleRate;
    var clipped = 0;
    for (c = 0; c < ch; c++) for (i = 0; i < n; i += 4) if (data[c][i] >= 0.999 || data[c][i] <= -0.999) clipped++;
    return { peaks: peaks, peak: peak, rms: count ? Math.sqrt(sum / count) : 0, lead: lead, tail: tail, clipped: clipped > 8 };
  }

  function ChipFilePlayer(app, container, kind) {
    this.app = app; this.container = container; this.kind = kind;
    this.name = null; this.buffer = null; this.facts = null;
    this.ctx = null; this.node = null; this.gain = null; this.pan = null;
    this.playing = false; this.startedAt = 0; this.offset = 0; this.loop = false; this.speed = 1; this.volume = 0.8; this.balance = 0;
    this.build();
  }

  ChipFilePlayer.prototype.build = function () {
    var self = this, el = U.el;
    this.root = el("div", "chip-panel chip-file-player");
    this.root.style.display = "none";

    var bar = el("div", "chip-topbar");
    var badge = el("div", "chip-badge");
    badge.appendChild(U.icon(this.kind === "music" ? "music" : "volume-up"));
    badge.appendChild(el("span", null, this.kind === "music" ? "Music file" : "Sound file"));
    this.formatBadge = el("small", null, "");
    badge.appendChild(this.formatBadge);
    bar.appendChild(badge);
    this.playButton = U.barButton("play", "Play or pause (Space)", function () { self.toggle(); });
    bar.appendChild(this.playButton);
    bar.appendChild(U.barButton("stop", "Stop, back to the start", function () { self.stop(true); }, "plain"));
    this.loopButton = U.barButton("redo-alt", "Loop it", function () { self.setLoop(!self.loop); }, "toggle");
    bar.appendChild(this.loopButton);
    this.timeText = el("div", "chip-file-time", "0:00.00 / 0:00.00");
    bar.appendChild(this.timeText);
    bar.appendChild(el("div", "chip-spacer"));
    bar.appendChild(U.button("Download", "", function () { self.download(); }, { icon: "download", title: "Save the file on this computer" }));
    bar.appendChild(U.button("Studio", "chip-file-back", function () { self.hide(); }, { icon: "magic", title: "Back to the " + (this.kind === "music" ? "Music" : "Sound") + " Studio, to make a new one" }));
    this.root.appendChild(bar);

    this.title = el("div", "chip-file-title", "");
    this.root.appendChild(this.title);

    var wave = el("div", "chip-file-wave");
    this.canvas = el("canvas");
    wave.appendChild(this.canvas);
    this.hoverText = el("div", "chip-file-hover", "");
    wave.appendChild(this.hoverText);
    this.root.appendChild(wave);
    if (window.ResizeObserver) new ResizeObserver(function () { if (self.visible()) self.draw(); }).observe(wave);
    var seek = function (e, go) {
      if (!self.buffer) return;
      var r = self.canvas.getBoundingClientRect(), t = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * self.buffer.duration;
      if (go) self.seek(t);
      self.hoverText.textContent = clock(t);
      self.hoverText.style.left = Math.max(0, Math.min(r.width - 60, e.clientX - r.left + 6)) + "px";
    };
    var dragging = false;
    this.canvas.addEventListener("mousedown", function (e) { dragging = true; seek(e, true); });
    this.canvas.addEventListener("mousemove", function (e) { seek(e, dragging); });
    this.canvas.addEventListener("mouseleave", function () { self.hoverText.textContent = ""; });
    document.addEventListener("mouseup", function () { dragging = false; });

    var controls = el("div", "chip-file-controls");
    this.volumeSlider = U.slider(80, 0, 100, function (v) { self.volume = v / 100; if (self.gain) self.gain.gain.value = self.volume; }, function (v) { return "volume " + v + "%"; });
    controls.appendChild(this.volumeSlider.root);
    this.speedSlider = U.slider(100, 25, 200, function (v) { self.setSpeed(v / 100); }, function (v) { return "speed " + (v / 100).toFixed(2) + "x"; });
    controls.appendChild(this.speedSlider.root);
    this.panSlider = U.slider(0, -100, 100, function (v) { self.balance = v / 100; if (self.pan) self.pan.pan.value = self.balance; }, function (v) { return v === 0 ? "center" : (v < 0 ? "left " + (-v) + "%" : "right " + v + "%"); });
    controls.appendChild(this.panSlider.root);
    this.root.appendChild(controls);

    this.factsBox = el("div", "chip-file-facts");
    this.root.appendChild(this.factsBox);

    var code = el("div", "chip-file-code");
    code.appendChild(el("span", "chip-file-code-label", "plays it in your game"));
    this.codeText = el("code", null, "");
    code.appendChild(this.codeText);
    code.appendChild(U.button("Copy", "", function () { self.copyLine(); }, { icon: "copy", title: "Copy the line" }));
    this.root.appendChild(code);

    this.status = el("div", "chip-hint chip-file-status", "");
    this.root.appendChild(this.status);
    this.container.appendChild(this.root);
    if (U.ChipAudio && U.ChipAudio.register) U.ChipAudio.register({ stop: function () { self.pause(); } });

    this.root.tabIndex = 0;
    this.root.addEventListener("keydown", function (e) {
      var t = e.target && e.target.tagName;
      if (t === "INPUT" || t === "SELECT" || t === "TEXTAREA") return;
      if (e.code === "Space") { e.preventDefault(); self.toggle(); }
      else if (e.code === "Home") { e.preventDefault(); self.seek(0); }
      else if (e.code === "ArrowLeft" || e.code === "ArrowRight") { e.preventDefault(); self.seek(self.position() + (e.code === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 5 : 1)); }
      else if (e.code === "KeyL") { e.preventDefault(); self.setLoop(!self.loop); }
    });
  };

  ChipFilePlayer.prototype.asset = function (name) {
    var p = this.app.project;
    return p ? (this.kind === "music" ? p.getMusic(name) : p.getSound(name)) : null;
  };

  ChipFilePlayer.prototype.show = function (name, autoplay) {
    var self = this, a = this.asset(name);
    this.stop(true);
    this.name = name; this.buffer = null; this.facts = null; this.offset = 0;
    if (!this.root.isConnected) this.container.appendChild(this.root);
    this.root.style.display = "";
    try { this.root.focus({ preventScroll: true }); } catch (e) { }
    this.title.textContent = name;
    this.formatBadge.textContent = a && a.ext ? a.ext.toUpperCase() : "";
    var lang = this.app.project && this.app.project.language || "microscript_v2";
    this.codeText.textContent = (LINES[this.kind][lang] || LINES[this.kind].microscript_v2).replace("NAME", name.replace(/-/g, "/"));
    this.factsBox.textContent = "";
    this.setStatus("reading the file...");
    this.draw();
    if (!a) { this.setStatus("this file is not in the project any more"); return; }
    var url = a.getURL(), token = this.token = {};
    fetch(url).then(function (r) { if (!r.ok) throw new Error("the file did not load (" + r.status + ")"); return r.arrayBuffer(); }).then(function (bytes) {
      if (self.token !== token) return;
      self.bytes = bytes.byteLength;
      return self.audioContext().decodeAudioData(bytes.slice(0));
    }).then(function (buf) {
      if (!buf || self.token !== token) return;
      self.buffer = buf;
      self.facts = study(buf, 1200);
      self.showFacts();
      self.setStatus("click or drag on the waveform to jump anywhere; Space plays and pauses");
      self.draw();
      if (autoplay) self.play();
    }).catch(function (err) { if (self.token === token) self.setStatus("this file cannot be played here: " + (err && err.message ? err.message : err)); });
  };

  ChipFilePlayer.prototype.hide = function () {
    this.stop(true);
    this.token = null;
    this.root.style.display = "none";
  };

  ChipFilePlayer.prototype.visible = function () { return this.root.style.display !== "none"; };

  ChipFilePlayer.prototype.audioContext = function () {
    if (!this.ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.gain = this.ctx.createGain();
      this.gain.gain.value = this.volume;
      if (this.ctx.createStereoPanner) { this.pan = this.ctx.createStereoPanner(); this.pan.pan.value = this.balance; this.pan.connect(this.gain); }
      this.gain.connect(this.ctx.destination);
    }
    return this.ctx;
  };

  ChipFilePlayer.prototype.position = function () {
    if (!this.buffer) return 0;
    if (!this.playing) return this.offset;
    var t = this.offset + (this.ctx.currentTime - this.startedAt) * this.speed, d = this.buffer.duration;
    return this.loop ? t % d : Math.min(d, t);
  };

  ChipFilePlayer.prototype.play = function () {
    if (!this.buffer) return;
    var ctx = this.audioContext(), self = this;
    if (ctx.state !== "running" && ctx.resume) ctx.resume();
    if (this.offset >= this.buffer.duration - 0.001) this.offset = 0;
    var src = ctx.createBufferSource();
    src.buffer = this.buffer;
    src.loop = this.loop;
    src.playbackRate.value = this.speed;
    src.connect(this.pan || this.gain);
    src.onended = function () {
      if (self.node !== src) return;
      self.node = null; self.playing = false; self.offset = self.loop ? self.offset : self.buffer.duration;
      self.playButton.firstChild.className = "fa fa-play";
      self.draw();
    };
    src.start(0, this.offset);
    this.node = src; this.playing = true; this.startedAt = ctx.currentTime;
    this.playButton.firstChild.className = "fa fa-pause";
    this.tick();
  };

  ChipFilePlayer.prototype.pause = function () {
    if (!this.playing) return;
    this.offset = this.position();
    this.halt();
  };

  ChipFilePlayer.prototype.halt = function () {
    var n = this.node;
    this.node = null; this.playing = false;
    if (n) { try { n.onended = null; n.stop(); } catch (e) { } }
    this.playButton.firstChild.className = "fa fa-play";
    this.draw();
  };

  ChipFilePlayer.prototype.stop = function (toStart) {
    this.halt();
    if (toStart) this.offset = 0;
    this.draw();
  };

  ChipFilePlayer.prototype.toggle = function () { if (this.playing) this.pause(); else this.play(); };

  ChipFilePlayer.prototype.seek = function (t) {
    var was = this.playing;
    this.halt();
    this.offset = Math.max(0, Math.min(this.buffer ? this.buffer.duration : 0, t));
    if (was) this.play(); else this.draw();
  };

  ChipFilePlayer.prototype.rebase = function () {
    if (!this.playing) return;
    this.offset = this.position();
    this.startedAt = this.ctx.currentTime;
  };

  ChipFilePlayer.prototype.setLoop = function (on) {
    this.rebase();
    this.loop = on;
    this.loopButton.classList.toggle("on", on);
    if (this.node) this.node.loop = on;
  };

  ChipFilePlayer.prototype.setSpeed = function (s) {
    this.rebase();
    this.speed = s;
    if (this.node) this.node.playbackRate.value = s;
  };

  ChipFilePlayer.prototype.tick = function () {
    var self = this;
    if (!this.playing) return;
    this.draw();
    requestAnimationFrame(function () { self.tick(); });
  };

  ChipFilePlayer.prototype.draw = function () {
    var c = this.canvas, box = c.parentNode, w = Math.max(200, box.clientWidth || 600), h = Math.max(80, box.clientHeight || 160);
    if (U.hidpi) U.hidpi(c, w, h); else { c.width = w; c.height = h; }
    var g = c.getContext("2d");
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#111520";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1C2233";
    g.fillRect(0, h / 2, w, 1);
    var d = this.buffer ? this.buffer.duration : 0, pos = this.position();
    if (this.facts) {
      var p = this.facts.peaks, cols = p.length / 2, scale = 1 / Math.max(0.05, this.facts.peak), playedX = d ? pos / d * w : 0;
      for (var x = 0; x < w; x++) {
        var k = Math.min(cols - 1, Math.floor(x / w * cols)), lo = p[k * 2] * scale, hi = p[k * 2 + 1] * scale;
        g.fillStyle = x < playedX ? "#78DC8C" : "#3E6E8E";
        var top = h / 2 - hi * (h / 2 - 6), bottom = h / 2 - lo * (h / 2 - 6);
        g.fillRect(x, top, 1, Math.max(1, bottom - top));
      }
      g.fillStyle = "#FFFFFF";
      g.fillRect(Math.floor(playedX), 0, 2, h);
      g.fillStyle = "#8890A8";
      g.font = "10px sans-serif";
      var step = d > 120 ? 30 : d > 30 ? 10 : d > 8 ? 2 : d > 2 ? 0.5 : 0.1;
      for (var k = 0; k * step <= d; k++) {
        var t = k * step, tx = t / d * w;
        g.fillRect(tx, h - 4, 1, 4);
        if (tx < w - 40) g.fillText(step < 1 ? t.toFixed(1) + " s" : clock(t).replace(/\.\d+$/, ""), tx + 2, h - 6);
      }
    } else {
      g.fillStyle = "#8890A8";
      g.font = "12px sans-serif";
      g.fillText(this.name ? "reading the file..." : "", 10, h / 2 - 6);
    }
    this.timeText.textContent = clock(pos) + " / " + clock(d);
  };

  ChipFilePlayer.prototype.showFacts = function () {
    var f = this.facts, b = this.buffer, box = this.factsBox, el = U.el;
    box.textContent = "";
    var items = [
      ["length", clock(b.duration)], ["sample rate", b.sampleRate + " Hz"], ["channels", b.numberOfChannels === 1 ? "mono" : b.numberOfChannels === 2 ? "stereo" : b.numberOfChannels + " channels"],
      ["file size", kb(this.bytes || 0)], ["peak", db(f.peak) + (f.clipped ? "  (it clips)" : "")], ["loudness", db(f.rms)],
      ["silence before", f.lead.toFixed(2) + " s"], ["silence after", f.tail.toFixed(2) + " s"]
    ];
    items.forEach(function (it) {
      var cell = el("div", "chip-file-fact");
      cell.appendChild(el("span", "chip-file-fact-label", it[0]));
      cell.appendChild(el("span", "chip-file-fact-value", it[1]));
      box.appendChild(cell);
    });
    var tips = [];
    if (this.kind === "sound" && f.lead > 0.05) tips.push("it starts " + f.lead.toFixed(2) + " s late: trim the silence at its start so it answers at once");
    if (f.clipped) tips.push("it reaches full scale and clips: lower its level before uploading");
    if (f.peak < 0.25) tips.push("it is quiet: its loudest point is " + db(f.peak));
    if (this.kind === "sound" && b.duration > 10) tips.push("a long sound: as music it would stream instead of being held in memory");
    if (tips.length) { var t = el("div", "chip-file-tips"); tips.forEach(function (s) { t.appendChild(el("div", null, s)); }); box.appendChild(t); }
  };

  ChipFilePlayer.prototype.copyLine = function () {
    var text = this.codeText.textContent, self = this;
    var done = function () { self.setStatus("copied: " + text); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { self.setStatus("select the line and copy it"); });
    else self.setStatus("select the line and copy it");
  };

  ChipFilePlayer.prototype.download = function () {
    var a = this.asset(this.name);
    if (!a) return;
    var link = document.createElement("a");
    link.href = a.getURL();
    link.download = (a.shortname || this.name) + (a.ext ? "." + a.ext : "");
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  ChipFilePlayer.prototype.rename = function (name) {
    this.name = name;
    this.title.textContent = name;
    var lang = this.app.project && this.app.project.language || "microscript_v2";
    this.codeText.textContent = (LINES[this.kind][lang] || LINES[this.kind].microscript_v2).replace("NAME", name.replace(/-/g, "/"));
  };

  ChipFilePlayer.prototype.setStatus = function (text) { this.status.textContent = text; };

  ChipFilePlayer.study = study;
  ChipFilePlayer.LINES = LINES;
  root.ChipFilePlayer = ChipFilePlayer;
})(typeof window !== "undefined" ? window : this);

