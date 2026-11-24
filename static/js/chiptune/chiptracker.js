(function (root) {
  "use strict";

  var KEY_NOTES = {
    KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6,
    KeyB: 7, KeyH: 8, KeyN: 9, KeyJ: 10, KeyM: 11, Comma: 12,
    KeyQ: 12, Digit2: 13, KeyW: 14, Digit3: 15, KeyE: 16, KeyR: 17,
    Digit5: 18, KeyT: 19, Digit6: 20, KeyY: 21, Digit7: 22, KeyU: 23, KeyI: 24
  };

  var LOW = 12, HIGH = 107;
  var KEYS_W = 54, RULER_H = 24, FX_H = 74;
  var SEQ_HEAD_W = 118, SEQ_RULER_H = 18, SEQ_ROW_H = 17;
  var T_ROW_H = 18, T_HEAD_H = 26, T_GUTTER = 34, T_COL_W = 128;

  var LENGTHS = [20, 30, 45, 60, 90, 120, 180, 240, 300];

  function patternHue(p) { return (p * 47 + 160) % 360; }

  var CHIP_COLORS = {
    "2a03": "#78DC8C", vrc6: "#FB923C", vrc7: "#F472B6", fds: "#34D399", mmc5: "#A3E635", n163: "#60A5FA", s5b: "#FBBF24",
    epsm: "#F97316", ym2612: "#818CF8", sn76489: "#94A3B8", snes: "#C084FC", pce: "#22D3EE", gb: "#BEF264", amiga: "#F87171"
  };

  function fitText(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    var t = text;
    while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
    return t + "…";
  }

  function ChipTracker(app, container) {
    this.app = app;
    this.container = container;
    this.S = root.ChipSynth;
    this.synth = this.S;
    this.ui = root.ChipUI;
    this.ui.ChipAudio.register(this);
    this.C = root.ChipCompose;

    this.song = this.S.normalizeSong(this.S.presetSong());
    this.ch = "pulse1";
    this.instrumentIndex = 0;
    this.arpIndex = -1;
    this.octave = 4;
    this.cursorRow = 0;
    this.playRow = -1;
    this.sel = {};
    this.view = "roll";
    this.rowPx = 16;
    this.keyPx = 13;
    this.scrollX = 0;
    this.scrollY = null;
    this.snap = 1;
    this.lastLen = 4;
    this.ghosts = true;
    this.follow = true;
    this.loopPreview = true;
    this.fxLane = true;
    this.fxKey = "volume";
    this.mute = {};
    this.solo = {};
    this.undoStack = [];
    this.redoStack = [];
    this.sideTab = "instrument";
    this.openedName = null;
    this.seqScrollY = 0;
    this.seqScrollX = 0;
    this.seqHeight = null;
    this.noteCache = {};
    this.player = new this.ui.StreamPlayer();

    this.build();
    this.loadSong(this.song, true);
    this.freshName();
    this.markCleanOnly();
    this.ui.StudioGuard.register(this);
    this.offerDraft();
  }

  ChipTracker.prototype.freshName = function () {
    var self = this, give = function () { self.autoName = self.nameInput.value = self.ui.freeName(self.app, "music", "song"); };
    give();
    [1500, 4000].forEach(function (ms) {
      setTimeout(function () { if (self.openedName === null && self.nameInput.value === self.autoName && document.activeElement !== self.nameInput) give(); }, ms);
    });
  };


  ChipTracker.prototype.songJson = function () { return JSON.stringify(this.song); };
  ChipTracker.prototype.markCleanOnly = function () { this.cleanJson = this.songJson(); this.updateDirty(); };
  ChipTracker.prototype.markClean = function () { this.markCleanOnly(); this.ui.Drafts.clear("song", this.app); };
  ChipTracker.prototype.hasUnsavedWork = function () { return this.songJson() !== this.cleanJson; };
  ChipTracker.prototype.unsavedLabel = function () { return "The song \u201c" + (this.nameInput.value || "song") + "\u201d"; };
  ChipTracker.prototype.discardDraft = function () { clearTimeout(this.draftTimer); this.ui.Drafts.clear("song", this.app); };
  ChipTracker.prototype.flushDraft = function () {
    clearTimeout(this.draftTimer);
    if (this.app && this.app.project && this.hasUnsavedWork()) this.ui.Drafts.save("song", this.app, { time: Date.now(), name: this.nameInput.value, opened: this.openedName, song: this.song });
  };
  ChipTracker.prototype.updateDirty = function () {
    var d = this.cleanJson !== undefined && this.hasUnsavedWork();
    if (this.saveButton) this.saveButton.classList.toggle("primary", d);
    if (this.dirtyDot) this.dirtyDot.style.display = d ? "" : "none";
  };
  ChipTracker.prototype.keepDraft = function () {
    var self = this;
    if (this.cleanJson === undefined) return;
    clearTimeout(this.draftTimer);
    this.draftTimer = setTimeout(function () {
      self.updateDirty();
      if (!self.app || !self.app.project) return;
      if (self.hasUnsavedWork()) self.ui.Drafts.save("song", self.app, { time: Date.now(), name: self.nameInput.value, opened: self.openedName, song: self.song });
      else self.ui.Drafts.clear("song", self.app);
    }, 900);
  };
  ChipTracker.prototype.guard = function (what, proceed) {
    var self = this;
    if (!this.hasUnsavedWork()) { proceed(); return; }
    this.ui.choice("Unsaved song", "The song \u201c" + (this.nameInput.value || "song") + "\u201d has changes that are not saved. " + what,
      [{ label: "Save and continue", icon: "save", primary: true, wait: true, busyText: "saving...", action: function (finish, note) {
        self.saveProgress = function (p) { note("saving... rendering " + Math.round(p * 100) + "%"); };
        self.save(false, function (ok, why) {
          self.saveProgress = null;
          if (ok === false) { finish(false, "Could not save" + (why ? ": " + why : "") + ". Try again, or choose Don't save."); return; }
          finish(true);
          proceed();
        });
      } },
       { label: "Don't save", icon: "times", danger: true, action: function () { self.discardDraft(); proceed(); } },
       { label: "Cancel" }]);
  };
  ChipTracker.prototype.projectOpened = function () {
    this.stop(true);
    this.undoStack = []; this.redoStack = [];
    this.openedName = null;
    this.loadSong(this.S.normalizeSong(this.S.presetSong()));
    this.freshName();
    this.markCleanOnly();
    this.offerDraft();
  };
  ChipTracker.prototype.offerDraft = function () {
    var self = this, ui = this.ui, el = ui.el;
    if (this.draftBanner) { this.draftBanner.remove(); this.draftBanner = null; }
    var d = ui.Drafts.load("song", this.app);
    if (!d || !d.song) return;
    var b = el("div", "chip-draft-banner");
    b.appendChild(ui.icon("life-ring"));
    b.appendChild(el("span", null, "Unsaved song \u201c" + (d.name || "song") + "\u201d from " + ui.timeAgo(d.time) + " was kept for you."));
    b.appendChild(ui.button("Restore it", "primary", function () {
      b.remove(); self.draftBanner = null;
      self.edit();
      self.loadSong(d.song);
      self.nameInput.value = d.name || "song";
      self.openedName = d.opened || null;
      self.keepDraft();
      self.setStatus("restored the unsaved song: Save keeps it for good");
    }, { icon: "undo" }));
    b.appendChild(ui.button("Discard", "", function () {
      ui.choice("Discard the unsaved song?", "\u201c" + (d.name || "song") + "\u201d will be gone for good.",
        [{ label: "Discard", danger: true, action: function () { b.remove(); self.draftBanner = null; ui.Drafts.clear("song", self.app); } }, { label: "Keep it" }]);
    }, { icon: "trash" }));
    this.draftBanner = b;
    this.root.insertBefore(b, this.root.children[1] || null);
  };
  ChipTracker.prototype.newSong = function () {
    var self = this;
    this.guard("Start a new song anyway?", function () {
      self.edit();
      self.blank("a new empty song, 8 steps of 64 rows: compose one on the right, or write it by hand");
    });
  };
  ChipTracker.prototype.blank = function (status) {
    var S = this.S, s = S.makeSong({ name: "song", patternRows: 64, framesPerRow: 6, instruments: S.presetInstruments() });
    for (var i = 1; i < 8; i++) {
      var e = {};
      S.channelsFor(s).forEach(function (ch) { s.patterns[ch] = s.patterns[ch] || []; s.patterns[ch].push(S.emptyPattern(64)); e[ch] = s.patterns[ch].length - 1; });
      s.order.push(e);
    }
    if (this.stop) this.stop();
    this.loadSong(s);
    this.openedName = null;
    this.nameInput.value = this.ui.freeName(this.app, "music", "song");
    this.markCleanOnly();
    this.setStatus(status);
  };
  ChipTracker.prototype.closeOpened = function (name, why, picked) {
    if (name !== null && name !== this.openedName) return;
    if (this.openedName === null && !this.hasUnsavedWork() && why === "uploaded") {
      this.setStatus("\u201c" + picked + "\u201d is an uploaded file: it plays from the list, and there is nothing of it to edit here");
      return;
    }
    if (this.hasUnsavedWork()) {
      if (why === "deleted") { this.openedName = null; this.setStatus("\u201c" + name + "\u201d was deleted from the list; your changes are still here, and Save makes it again"); }
      else this.setStatus("\u201c" + picked + "\u201d is an uploaded file and plays from the list; your unsaved song stays open here");
      return;
    }
    this.blank(why === "deleted" ? "\u201c" + name + "\u201d was deleted. File, then Bring back a deleted song, restores it" : "\u201c" + picked + "\u201d is an uploaded file: it plays from the list, and there is nothing of it to edit here");
  };


  ChipTracker.prototype.R = function () { return this.song.patternRows; };
  ChipTracker.prototype.total = function () { return this.song.order.length * this.song.patternRows; };
  ChipTracker.prototype.rowsPerBeat = function () { return this.song.rowsPerBeat || 4; };
  ChipTracker.prototype.rowsPerBar = function () { return (this.song.rowsPerBeat || 4) * (this.song.beatsPerBar || 4); };
  ChipTracker.prototype.channels = function () { return this.S.channelsFor(this.song); };

  ChipTracker.prototype.notes = function (ch) {
    if (!this.noteCache[ch]) this.noteCache[ch] = this.C.notesOf(this.song, ch);
    return this.noteCache[ch];
  };

  ChipTracker.prototype.timeline = function () {
    if (!this.tl) this.tl = this.S.compileSong(JSON.parse(JSON.stringify(this.song)));
    return this.tl;
  };

  ChipTracker.prototype.bpm = function () {
    var g = this.song.groove && this.song.groove.length ? this.song.groove : [this.song.framesPerRow];
    var fpr = g.reduce(function (a, b) { return a + b; }, 0) / g.length;
    return 3600 / (fpr * this.rowsPerBeat());
  };

  ChipTracker.prototype.effectiveMute = function () {
    var anySolo = false, k;
    for (k in this.solo) if (this.solo[k]) anySolo = true;
    var out = {};
    var self = this;
    this.channels().forEach(function (ch) { out[ch] = anySolo ? !self.solo[ch] : !!self.mute[ch]; });
    return out;
  };


  ChipTracker.prototype.build = function () {
    var ui = this.ui, el = ui.el, self = this;
    this.root = el("div", "chip-panel chip-tracker");
    this.root.appendChild(this.buildTopBar());

    var main = el("div", "chip-main");
    this.explorer = el("div", "chip-explorer");
    main.appendChild(this.explorer);

    var center = el("div", "chip-center");
    this.seqWrap = el("div", "chip-seq-wrap");
    this.seq = el("canvas", "chip-seq");
    this.seqWrap.appendChild(this.seq);
    var handle = el("div", "chip-seq-resize");
    this.seqWrap.appendChild(handle);
    center.appendChild(this.seqWrap);

    this.editorWrap = el("div", "chip-editor-wrap");
    this.roll = el("canvas", "chip-roll");
    this.roll.tabIndex = 0;
    this.grid = el("canvas", "chip-tracker-grid");
    this.grid.tabIndex = 0;
    this.editorWrap.appendChild(this.roll);
    this.editorWrap.appendChild(this.grid);
    var vt = el("div", "chip-view-tools");
    [["search-plus", "zoom in (Ctrl+wheel)", function () { self.zoom(1.25); }],
     ["search-minus", "zoom out", function () { self.zoom(0.8); }],
     ["crosshairs", "go to the cursor", function () { self.revealRow(self.cursorRow, true); self.draw(); }]].forEach(function (b) {
      var d = el("div", "chip-round-btn");
      d.appendChild(ui.icon(b[0]));
      d.title = b[1];
      d.addEventListener("click", b[2]);
      vt.appendChild(d);
    });
    this.editorWrap.appendChild(vt);
    this.viewTools = vt;
    center.appendChild(this.editorWrap);

    var status = el("div", "chip-statusbar");
    this.status = el("span", "chip-status", "");
    status.appendChild(this.status);
    this.statusRight = el("span", "chip-status-right", "");
    status.appendChild(this.statusRight);
    this.snapSelect.classList.add("chip-status-select");
    status.appendChild(this.snapSelect);
    center.appendChild(status);
    main.appendChild(center);

    this.side = el("div", "chip-side");
    this.toolCol = el("div", "chip-tool-col");
    this.sideBody = el("div", "chip-side-body");
    this.side.appendChild(this.toolCol);
    this.side.appendChild(this.sideBody);
    main.appendChild(this.side);
    this.root.appendChild(main);

    this.container.appendChild(this.root);

    this.buildToolColumn();
    this.bindSequencer(handle);
    this.bindRoll();
    this.bindGrid();

    window.addEventListener("resize", function () { self.draw(); });
    if (window.ResizeObserver) new ResizeObserver(function () { self.draw(); }).observe(this.root);
  };

  ChipTracker.prototype.buildTopBar = function () {
    var ui = this.ui, el = ui.el, self = this;
    var bar = el("div", "chip-topbar");
    var badge = el("div", "chip-badge");
    badge.appendChild(ui.icon("music"));
    badge.appendChild(el("span", null, "Music Studio"));
    badge.appendChild(el("small", null, "8 + 16 BIT"));
    bar.appendChild(badge);

    this.playButton = ui.barButton("play", "Play / pause (Space)", function () { self.togglePlay(); });
    bar.appendChild(this.playButton);
    bar.appendChild(ui.barButton("stop", "Stop and go back to the start", function () { self.stop(true); }, "plain"));
    bar.appendChild(ui.barButton("step-forward", "Play from the cursor (Enter)", function () { self.play(self.cursorRow); }, "plain"));
    this.loopButton = ui.barButton("redo-alt", "Loop: go back to the loop point at the end", function () {
      self.loopPreview = !self.loopPreview;
      self.loopButton.classList.toggle("on", self.loopPreview);
    }, "toggle on");
    bar.appendChild(this.loopButton);
    this.followButton = ui.barButton("location-arrow", "Follow the playhead", function () {
      self.follow = !self.follow;
      self.followButton.classList.toggle("on", self.follow);
    }, "toggle on");
    bar.appendChild(this.followButton);
    this.clock = el("div", "chip-clock", "001:1  0:00.0");
    this.clock.title = "bar:beat and time at the playhead";
    bar.appendChild(this.clock);
    bar.appendChild(el("div", "chip-sep"));
    this.undoButton = ui.barButton("undo", "Undo (Ctrl+Z)", function () { self.undo(); }, "plain");
    this.redoButton = ui.barButton("redo", "Redo (Ctrl+Y)", function () { self.redo(); }, "plain");
    bar.appendChild(this.undoButton);
    bar.appendChild(this.redoButton);
    bar.appendChild(el("div", "chip-sep"));
    this.viewSeg = ui.segmented([
      { value: "roll", icon: "stream", title: "Piano roll: one channel across the whole song" },
      { value: "tracker", icon: "th-list", title: "Tracker: every channel, one pattern at a time" }
    ], this.view, function (v) { self.setView(v); });
    bar.appendChild(this.viewSeg.root);
    var exBtn = ui.barButton("columns", "Show or hide the instrument list", function () {
      self.root.classList.toggle("no-explorer");
      exBtn.classList.toggle("on", !self.root.classList.contains("no-explorer"));
      self.draw();
    }, "toggle on");
    var sideBtn = ui.barButton("sliders-h", "Show or hide the side panel", function () {
      self.root.classList.toggle("no-side");
      sideBtn.classList.toggle("on", !self.root.classList.contains("no-side"));
      self.draw();
    }, "toggle on");
    bar.appendChild(exBtn);
    bar.appendChild(sideBtn);
    this.snapSelect = ui.select([
      { value: "1", label: "snap: row" }, { value: "2", label: "snap: 1/2 beat" }, { value: "beat", label: "snap: beat" }, { value: "bar", label: "snap: bar" }
    ], "1", function (v) { self.setSnap(v); });
    this.snapSelect.title = "where notes land when you draw or move them";
    bar.appendChild(el("div", "chip-spacer"));
    this.nameInput = ui.textInput("theme", function () { self.song.name = self.fileName(); }, "name");
    this.nameInput.title = "the name the game plays it by";
    bar.appendChild(this.nameInput);
    this.dirtyDot = el("span", "chip-dirty-dot");
    this.dirtyDot.title = "not saved yet";
    this.dirtyDot.style.display = "none";
    bar.appendChild(this.dirtyDot);
    this.fileButton = ui.button("File", "", function () { self.fileMenu(); }, { icon: "folder-open" });
    bar.appendChild(this.fileButton);
    this.saveButton = ui.button("Save to project", "save", function () { self.save(false); }, { icon: "save", title: "writes music/<name>.wav and its editable source (Ctrl+S)" });
    bar.appendChild(this.saveButton);
    return bar;
  };

  ChipTracker.prototype.setSnap = function (v) {
    this.snapMode = v;
    if (v === "beat") this.snap = this.rowsPerBeat();
    else if (v === "bar") this.snap = this.rowsPerBar();
    else this.snap = parseInt(v, 10) || 1;
  };

  ChipTracker.prototype.setView = function (v) {
    this.view = v;
    this.viewSeg.set(v);
    this.roll.style.display = v === "roll" ? "" : "none";
    this.grid.style.display = v === "tracker" ? "" : "none";
    this.viewTools.style.display = v === "roll" ? "" : "none";
    this.draw();
    (v === "roll" ? this.roll : this.grid).focus();
  };


  ChipTracker.prototype.refreshExplorer = function () {
    var ui = this.ui, el = ui.el, self = this, S = this.S;
    var ex = this.explorer;
    ex.textContent = "";

    var inst = ui.section("Instruments", { icon: "guitar" });
    var add = ui.button("", "small", function () {
      var types = [];
      var push = function (t) { if (types.indexOf(t) < 0) types.push(t); };
      if (self.song.base !== false) { push("2a03"); push("dpcm"); }
      self.song.expansions.forEach(function (x) {
        var w = (root.Chip16 && root.Chip16.WANTS[x]) || [x];
        w.forEach(push);
      });
      if (!types.length) types = ["2a03"];
      ui.popupMenu(add, types.map(function (t) {
        return { icon: "plus", label: S.INSTRUMENT_TYPE_LABELS[t] + " instrument", action: function () { self.addInstrument(t); } };
      }));
    }, { icon: "plus", title: "new instrument" });
    add.style.marginLeft = "auto";
    inst.head.appendChild(add);
    var list = el("div", "chip-list");
    this.song.instruments.forEach(function (it, i) {
      var row = el("div", "chip-item" + (i === self.instrumentIndex && self.arpIndex < 0 ? " active" : ""));
      var sw = el("span", "chip-swatch");
      sw.style.background = it.color;
      row.appendChild(sw);
      row.appendChild(el("span", "chip-item-index", String(i).padStart(2, "0")));
      var name = el("span", "chip-item-name", it.name);
      row.appendChild(name);
      if (it.type && it.type !== "2a03") row.appendChild(el("span", "chip-chipbadge", S.INSTRUMENT_TYPE_LABELS[it.type]));
      row.title = "click to use, double-click to rename, right-click for more";
      row.addEventListener("click", function () {
        self.instrumentIndex = i;
        self.arpIndex = -1;
        var home = self.channelForType(it.type || "2a03");
        if (home && home !== self.ch) { self.selectChannel(home, true); self.instrumentIndex = i; }
        self.refreshExplorer();
        self.showSide("instrument");
        self.previewNote(self.ch === "noise" || self.ch === "dpcm" ? 60 : 12 * (self.octave + 1));
      });
      row.addEventListener("dblclick", function () { self.renameInline(name, it.name, function (v) { it.name = v; }); });
      row.addEventListener("contextmenu", function (e) {
        e.preventDefault();
        ui.popupMenu({ getBoundingClientRect: function () { return { left: e.clientX, bottom: e.clientY, top: e.clientY }; } }, [
          { icon: "copy", label: "Duplicate", action: function () { self.duplicateInstrument(i); } },
          { icon: "arrow-up", label: "Move up", disabled: i === 0, action: function () { self.moveInstrument(i, -1); } },
          { icon: "arrow-down", label: "Move down", disabled: i === self.song.instruments.length - 1, action: function () { self.moveInstrument(i, 1); } },
          { icon: "exchange-alt", label: "Replace with this in the selection", action: function () { self.replaceInstrument(i); } },
          "-",
          { icon: "trash", label: "Delete", disabled: self.song.instruments.length <= 1, action: function () { self.deleteInstrument(i); } }
        ]);
      });
      list.appendChild(row);
    });
    inst.body.appendChild(list);
    ex.appendChild(inst.root);

    var arp = ui.section("Arpeggios", { icon: "stream", collapsible: true, open: true });
    var addA = ui.button("", "small", function () {
      self.edit();
      self.song.arpeggios.push({ name: "Arp " + (self.song.arpeggios.length + 1), color: ui.INST_COLORS[self.song.arpeggios.length % 12], env: S.makeEnvelope([0, 4, 7], 0) });
      self.arpIndex = self.song.arpeggios.length - 1;
      self.touched();
      self.refreshExplorer();
      self.showSide("instrument");
    }, { icon: "plus", title: "new arpeggio" });
    addA.style.marginLeft = "auto";
    arp.head.insertBefore(addA, arp.head.lastChild);
    var alist = el("div", "chip-list");
    (this.song.arpeggios || []).forEach(function (a, i) {
      var row = el("div", "chip-item" + (i === self.arpIndex ? " active" : ""));
      var sw = el("span", "chip-swatch");
      sw.style.background = a.color;
      row.appendChild(sw);
      var name = el("span", "chip-item-name", a.name);
      row.appendChild(name);
      row.appendChild(el("span", "chip-dim", a.env.values.join(" ")));
      row.title = "click to edit, double-click to rename; give a note this chord in the Note panel";
      row.addEventListener("click", function () { self.arpIndex = i; self.refreshExplorer(); self.showSide("instrument"); });
      row.addEventListener("dblclick", function () { self.renameInline(name, a.name, function (v) { a.name = v; }); });
      alist.appendChild(row);
    });
    arp.body.appendChild(alist);
    ex.appendChild(arp.root);

    var info = ui.section("Song", { icon: "compact-disc", collapsible: true });
    var secs = this.timeline().totalFrames / 60;
    var key = this.C.detectKey(this.song);
    [["length", this.C.formatTime(secs)], ["steps", this.song.order.length + " × " + this.R() + " rows"],
     ["tempo", Math.round(this.bpm()) + " BPM"], ["key", key.empty ? "–" : key.name],
     ["chips", (this.song.base === false ? [] : ["2A03"]).concat(this.song.expansions.map(function (x) { return S.EXPANSIONS[x].short; })).join(" + ") || "none"],
     ["sound", S.songIsStereo(this.song) ? "stereo" : "mono"]].forEach(function (p) {
      var r = el("div", "chip-stat");
      r.appendChild(el("span", null, p[0]));
      r.appendChild(el("b", null, p[1]));
      info.body.appendChild(r);
    });
    ex.appendChild(info.root);
  };

  ChipTracker.prototype.renameInline = function (span, value, apply) {
    var self = this;
    var input = this.ui.el("input", "chip-item-name");
    input.value = value;
    span.replaceWith(input);
    input.focus();
    input.select();
    var done = function (ok) {
      if (ok && input.value.trim()) { self.edit(); apply(input.value.trim()); self.touched(); }
      self.refreshExplorer();
    };
    input.addEventListener("keydown", function (e) {
      e.stopPropagation();
      if (e.key === "Enter") done(true);
      if (e.key === "Escape") done(false);
    });
    input.addEventListener("blur", function () { done(true); });
  };

  ChipTracker.prototype.addInstrument = function (type) {
    this.edit();
    var n = this.song.instruments.length;
    var inst = type === "2a03"
      ? this.S.makeInstrument("inst" + n, { color: this.ui.INST_COLORS[n % 12], volume: [15, 14, 13, 12, 11, 10, 9, 8], volumeLoop: 7 })
      : this.S.presetForType(type, (this.S.INSTRUMENT_TYPE_LABELS[type] + " " + n).toLowerCase());
    if (type === "dpcm" && !this.song.samples) this.song.samples = this.S.kitSamples();
    this.song.instruments.push(inst);
    this.instrumentIndex = n;
    this.arpIndex = -1;
    this.touched();
    this.refreshExplorer();
    this.showSide("instrument");
  };

  ChipTracker.prototype.duplicateInstrument = function (i) {
    this.edit();
    var copy = this.S.cloneInstrument(this.song.instruments[i]);
    copy.name = copy.name + " 2";
    this.song.instruments.push(copy);
    this.instrumentIndex = this.song.instruments.length - 1;
    this.touched();
    this.refreshExplorer();
    this.showSide("instrument");
  };

  ChipTracker.prototype.remapInstruments = function (map) {
    var song = this.song;
    for (var ch in song.patterns) {
      song.patterns[ch].forEach(function (p) {
        for (var r = 0; r < p.length; r++) {
          var c = p[r];
          if (c && c.instrument !== undefined && c.instrument !== null && map[c.instrument] !== undefined) c.instrument = map[c.instrument];
        }
      });
    }
  };

  ChipTracker.prototype.moveInstrument = function (i, d) {
    var j = i + d, list = this.song.instruments;
    if (j < 0 || j >= list.length) return;
    this.edit();
    var t = list[i]; list[i] = list[j]; list[j] = t;
    var map = {}; map[i] = j; map[j] = i;
    this.remapInstruments(map);
    this.instrumentIndex = j;
    this.touched();
    this.refreshExplorer();
  };

  ChipTracker.prototype.deleteInstrument = function (i) {
    if (this.song.instruments.length <= 1) return;
    this.edit();
    this.song.instruments.splice(i, 1);
    var map = {};
    for (var k = 0; k <= this.song.instruments.length; k++) map[k] = k < i ? k : (k === i ? 0 : k - 1);
    this.remapInstruments(map);
    this.instrumentIndex = 0;
    this.touched();
    this.refreshExplorer();
    this.showSide("instrument");
  };

  ChipTracker.prototype.replaceInstrument = function (i) {
    var rows = Object.keys(this.sel).map(Number);
    if (!rows.length) { this.setStatus("select some notes first"); return; }
    this.edit();
    var self = this;
    rows.forEach(function (r) { var c = self.C.getCell(self.song, self.ch, r); if (c && self.S.isNote(c)) c.instrument = i; });
    this.touched();
    this.setStatus(rows.length + " notes now use " + this.song.instruments[i].name);
  };


  var SIDE_TABS = [
    ["instrument", "guitar", "Instr."],
    ["note", "music", "Note"],
    ["compose", "magic", "Compose"],
    ["tools", "tools", "Tools"],
    ["song", "cog", "Song"],
    ["mixer", "sliders-h", "Mixer"],
    ["help", "keyboard", "Keys"]
  ];

  ChipTracker.prototype.buildToolColumn = function () {
    var self = this;
    this.toolButtons = {};
    SIDE_TABS.forEach(function (t) {
      var b = self.ui.toolButton(t[1], t[2], function () { self.showSide(t[0]); });
      self.toolButtons[t[0]] = b;
      self.toolCol.appendChild(b);
    });
  };

  ChipTracker.prototype.showSide = function (tab) {
    this.sideTab = tab || this.sideTab;
    for (var k in this.toolButtons) this.toolButtons[k].classList.toggle("selected", k === this.sideTab);
    var cur = this.song.instruments[this.instrumentIndex];
    var wide = this.sideTab === "instrument" && this.arpIndex < 0 && cur && (cur.type === "opn" || cur.type === "sample");
    if (wide !== this.root.classList.contains("wide-side")) { this.root.classList.toggle("wide-side", wide); var self2 = this; setTimeout(function () { self2.draw(); }, 0); }
    var body = this.sideBody;
    var keepScroll = body.scrollTop;
    body.textContent = "";
    this.mixerRows = null;
    switch (this.sideTab) {
      case "instrument": this.buildInstrumentSide(body); break;
      case "note": this.buildNoteSide(body); break;
      case "compose": this.buildComposeSide(body); break;
      case "tools": this.buildToolsSide(body); break;
      case "song": this.buildSongSide(body); break;
      case "mixer": this.buildMixerSide(body); break;
      case "help": this.buildHelpSide(body); break;
    }
    body.scrollTop = keepScroll;
  };

  ChipTracker.prototype.sideTitle = function (body, iconName, text) {
    var t = this.ui.el("div", "chip-panel-title");
    t.appendChild(this.ui.icon(iconName));
    t.appendChild(this.ui.el("span", null, text));
    body.appendChild(t);
    return t;
  };


  ChipTracker.prototype.buildInstrumentSide = function (body) {
    var ui = this.ui, el = ui.el, self = this, S = this.S;
    if (this.arpIndex >= 0 && this.song.arpeggios[this.arpIndex]) {
      var a = this.song.arpeggios[this.arpIndex];
      this.sideTitle(body, "stream", a.name);
      body.appendChild(ui.hint("An arpeggio is a chord played one note per frame. Give it to a note in the Note panel, or with Tools › Chordify."));
      var ed = new ui.EnvelopeEditor({ min: -24, max: 36, signed: true, accent: a.color || "#FFB050", height: 140, canRelease: false,
        onEdit: function () { self.edit(); }, onChange: function (c) { self.touched(c); } });
      body.appendChild(ed.root);
      ed.setEnvelope(a.env);
      setTimeout(function () { ed.draw(); }, 0);
      body.appendChild(ui.row(ui.labelled("steps", ui.numberInput(a.env.values.length, 1, 64, function (v) {
        self.edit();
        while (a.env.values.length < v) a.env.values.push(0);
        a.env.values.length = v;
        if (a.env.loop >= v) a.env.loop = 0;
        ed.draw();
        self.touched();
      })), ui.button("Delete", "small danger", function () {
        self.edit();
        var i = self.arpIndex;
        self.song.arpeggios.splice(i, 1);
        for (var ch in self.song.patterns) self.song.patterns[ch].forEach(function (p) {
          p.forEach(function (c) { if (c && c.arp !== undefined && c.arp !== null) { if (c.arp === i) delete c.arp; else if (c.arp > i) c.arp--; } });
        });
        self.arpIndex = -1;
        self.touched();
        self.refreshExplorer();
        self.showSide("instrument");
      }, { icon: "trash" })));
      return;
    }
    var inst = this.song.instruments[this.instrumentIndex];
    if (!inst) { body.appendChild(ui.hint("No instrument.")); return; }
    var title = this.sideTitle(body, "guitar", "");
    var color = el("input");
    color.type = "color";
    color.value = /^#[0-9a-f]{6}$/i.test(inst.color) ? inst.color : "#78dc8c";
    color.style.cssText = "width:26px;height:22px;border:none;background:none;padding:0;cursor:pointer";
    color.addEventListener("change", function () { self.edit(); inst.color = color.value; self.touched(); self.refreshExplorer(); });
    title.insertBefore(color, title.firstChild);
    title.removeChild(title.children[1]);
    var nameIn = ui.textInput(inst.name, function (v) { self.edit(); inst.name = v; self.refreshExplorer(); });
    nameIn.style.flex = "1";
    title.appendChild(nameIn);
    title.appendChild(el("span", "chip-chipbadge", S.INSTRUMENT_TYPE_LABELS[inst.type || "2a03"]));

    this.instrumentPanel = new ui.InstrumentPanel({
      envHeight: 130,
      onEdit: function () { self.edit(); },
      onChange: function (c) { self.touched(c); },
      getChannel: function () { return self.ch; },
      getSong: function () { return self.song; },
      onStatus: function (t, bad) { self.setStatus(t, bad); },
      autoPreview: true,
      onPreview: function () { self.previewNote(self.ch === "noise" || self.ch === "dpcm" ? 60 : 12 * (self.octave + 1)); },
      onPreviewSample: function (i) {
        var sfx = S.makeSfx({ channel: "dpcm", note: 48, frames: 90, instrument: S.makeInstrument("s", { type: "dpcm", dpcmSample: i }) });
        sfx.instrument.dpcmSample = i;
        sfx.samples = self.song.samples;
        sfx.note = 72;
        ui.ChipAudio.play(S.renderSfx(sfx, ui.ChipAudio.sampleRate()));
      }
    });
    body.appendChild(this.instrumentPanel.root);
    this.instrumentPanel.setInstrument(inst);

    var kbWrap = el("div");
    kbWrap.style.marginTop = "8px";
    var kb = new ui.Keyboard({ from: 36, to: 84, height: 44, onNote: function (n) { self.previewNote(n); } });
    kbWrap.appendChild(kb.root);
    body.appendChild(kbWrap);
    setTimeout(function () { kb.draw(); }, 0);
    body.appendChild(ui.hint("Click the keyboard to hear this instrument on the " + S.CHANNEL_LABELS[this.ch] + " channel."));
  };


  ChipTracker.prototype.selectedNotes = function () {
    var self = this;
    var rows = Object.keys(this.sel).map(Number);
    var list = this.notes(this.ch).filter(function (n) { return self.sel[n.row]; });
    if (!list.length) {
      var at = this.notes(this.ch).filter(function (n) { return n.row <= self.cursorRow && n.row + n.len > self.cursorRow; });
      list = at.slice(0, 1);
    }
    return list;
  };

  ChipTracker.prototype.buildNoteSide = function (body) {
    var ui = this.ui, el = ui.el, self = this, S = this.S, C = this.C;
    var notes = this.selectedNotes();
    this.sideTitle(body, "music", notes.length > 1 ? notes.length + " notes" : (notes.length ? S.noteName(notes[0].note) + " at row " + notes[0].row : "Note"));
    if (!notes.length) {
      body.appendChild(ui.hint("Click a note in the piano roll (or put the tracker cursor on one) to see and change its effects here. Select several to change them all at once."));
      return;
    }
    var first = notes[0];
    var cell0 = C.getCell(this.song, this.ch, first.row) || {};

    function applyAll(fn) {
      self.edit();
      notes.forEach(function (n) {
        var c = C.getCell(self.song, self.ch, n.row);
        if (c) fn(c, n);
      });
      self.touched();
      self.showSide("note");
    }

    var basics = ui.section("Note", { icon: "music" });
    if (notes.length === 1) {
      var nn = el("span", "chip-note-name", S.noteName(first.note));
      var pf = ui.labelled("pitch", ui.numberInput(first.note, LOW, HIGH, function (v) { applyAll(function (c) { c.note = v; }); }));
      pf.appendChild(nn);
      basics.body.appendChild(pf);
      basics.body.appendChild(ui.labelled("length", ui.numberInput(first.len, 1, this.total() - first.row, function (v) {
        self.edit();
        var c = JSON.parse(JSON.stringify(C.getCell(self.song, self.ch, first.row)));
        C.deleteNote(self.song, self.ch, first);
        C.writeNote(self.song, self.ch, { row: first.row, len: v, note: c.note, instrument: c.instrument, cell: c });
        self.lastLen = v;
        self.touched();
        self.showSide("note");
      })));
    }
    basics.body.appendChild(ui.labelled("instrument", ui.select(this.song.instruments.map(function (it, i) { return { value: String(i), label: i + " " + it.name }; }), String(cell0.instrument || 0), function (v) {
      applyAll(function (c) { c.instrument = parseInt(v, 10); });
    }), "wide"));
    body.appendChild(basics.root);

    var fx = ui.section("Effects", { icon: "star" });
    var grid = el("div", "chip-fx-grid");
    C.EFFECTS.forEach(function (e) {
      var cur = cell0[e.key];
      var has = cur !== undefined && cur !== null && !(e.key === "arp" && cur < 0);
      grid.appendChild(el("span", "chip-fx-code", e.short));
      var lab = el("span", null, e.label);
      lab.title = e.help;
      lab.style.fontSize = "12px";
      var ctlWrap = el("div", "chip-row tight");
      ctlWrap.style.margin = "0";
      var ctl;
      if (e.bool) {
        ctl = ui.checkbox("", !!cur, function (v) { applyAll(function (c) { if (v) c[e.key] = true; else delete c[e.key]; }); });
      } else if (e.key === "arp") {
        ctl = ui.select([{ value: "-1", label: "none" }].concat(self.song.arpeggios.map(function (a, i) { return { value: String(i), label: a.name }; })), String(has ? cur : -1), function (v) {
          var i = parseInt(v, 10);
          applyAll(function (c) { if (i < 0) delete c.arp; else c.arp = i; });
        });
      } else if (e.note) {
        ctl = ui.numberInput(has ? cur : first.note + 12, LOW, HIGH, function (v) { applyAll(function (c) { c.slide = v; }); });
        if (!has) ctl.style.opacity = ".45";
      } else {
        ctl = ui.numberInput(has ? cur : (e.key === "volume" ? 15 : 0), e.min, e.max, function (v) {
          applyAll(function (c) {
            if (e.key === "speed" && v === 0) delete c.speed; else c[e.key] = v;
          });
        });
        if (!has) ctl.style.opacity = ".45";
      }
      ctl.title = e.help;
      var row2 = el("div");
      row2.style.display = "flex";
      row2.style.flexDirection = "column";
      row2.appendChild(lab);
      grid.appendChild(row2);
      var right = el("div", "chip-row tight");
      right.style.margin = "0";
      right.appendChild(ctl);
      if (has && !e.bool) {
        var x = el("span", "chip-fx-clear");
        x.appendChild(ui.icon("times"));
        x.title = "remove this effect";
        x.addEventListener("click", function () { applyAll(function (c) { if (e.key === "volume") c.volume = null; else delete c[e.key]; }); });
        right.appendChild(x);
      }
      grid.appendChild(right);
    });
    fx.body.appendChild(grid);
    fx.body.appendChild(ui.hint("A greyed value is not set. Effects stay on until something changes them, as on the real sound engine: vibrato set on one note carries on to the next."));
    body.appendChild(fx.root);
  };


  var STYLE_GROUPS = [
    ["Boss fights", ["metal:godslayer", "metal:bossmode", "chip:finalboss", "chip:boss", "metal:boss"]],
    ["Chip metal", ["metal:powerhero", "metal:darkcastle", "metal:speedrun", "metal:numetal", "metal:metalchipper", "metal:rpgquest", "metal:action8"]],
    ["Metal", ["metal:thrash", "metal:speed", "metal:heavy", "metal:doom", "metal:death", "metal:djent", "metal:symphonic"]],
    ["Action and adventure", ["chip:heroic", "chip:adventure", "chip:battle", "chip:ninja", "chip:racing", "chip:pirate", "chip:pop", "chip:title", "chip:victory", "chip:credits"]],
    ["Places", ["chip:town", "chip:shop", "chip:castle", "chip:snow", "chip:desert", "chip:underwater", "chip:space", "chip:sky", "chip:cyber", "chip:lava", "chip:dungeon"]],
    ["Feelings", ["chip:mysterious", "chip:horror", "chip:sad", "chip:puzzle", "chip:jazzy"]]
  ];
  var STYLE_NAMES = {
    "metal:godslayer": "Godslayer: the true final boss", "metal:bossmode": "Boss mode (chip metal)", "chip:finalboss": "Final boss (chiptune)",
    "chip:boss": "Boss fight (chiptune)", "metal:boss": "Boss battle (metal)"
  };
  var STYLE_NOTES = {
    "metal:godslayer": "Everything at once: a choir, twin leads a third apart, blast beat choruses, a dead stop, and a last chorus a whole step higher, the second phase.",
    "metal:bossmode": "Learned from NickPanek's Chiptune Hard Boss Mode: the bass locked on one root, a riff moving over it, sixteenth arpeggios, dead stops.",
    "metal:powerhero": "Bright and heroic: galloping double kick, twin melodies, and a key change for the last chorus.",
    "metal:darkcastle": "The phrygian dominant, a gallop, an organ-dark choir and a shredding lead.",
    "metal:speedrun": "Over 200 BPM and it never lets up."
  };
  ChipTracker.prototype.styleLabel = function (id) {
    if (STYLE_NAMES[id]) return STYLE_NAMES[id];
    var k = id.split(":");
    if (k[0] === "metal") return root.ChipMetal.STYLES[k[1]].label.replace(/^Chip metal: /, "");
    return this.C.MOODS[k[1]] ? this.C.MOODS[k[1]].label : k[1];
  };
  ChipTracker.prototype.allStyles = function () {
    var out = [];
    STYLE_GROUPS.forEach(function (g) { out.push.apply(out, g[1]); });
    return out;
  };

  ChipTracker.prototype.buildComposeSide = function (body) {
    var ui = this.ui, el = ui.el, self = this, C = this.C, M0 = root.ChipMetal;
    this.sideTitle(body, "magic", "Smart compose");
    if (!this.composeStyle) {
      var cs = this.song.compose;
      this.composeStyle = cs && cs.metal ? "metal:" + cs.settings.style : (cs && cs.settings && cs.settings.mood ? "chip:" + cs.settings.mood : "metal:bossmode");
    }
    if (!this.composeEra) this.composeEra = "8";
    var kind = this.composeStyle.split(":");
    this.composeMode = kind[0] === "chip" ? "chip" : (M0.STYLES[kind[1]] && M0.STYLES[kind[1]].chip ? "fusion" : "metal");
    var era = ui.segmented([{ value: "8", label: "8-bit" }, { value: "hybrid", label: "8 + 16-bit" }, { value: "16", label: "16-bit" }], this.composeEra, function (v) { self.composeEra = v; self.showSide("compose"); });
    era.root.title = "which chips the song is written for";
    body.appendChild(era.root);
    var sel = el("select", "chip-select chip-style-select");
    STYLE_GROUPS.forEach(function (g) {
      var og = document.createElement("optgroup");
      og.label = g[0];
      g[1].forEach(function (id) { var o = el("option", null, self.styleLabel(id)); o.value = id; og.appendChild(o); });
      sel.appendChild(og);
    });
    sel.value = this.composeStyle;
    sel.addEventListener("change", function () { self.composeStyle = sel.value; self.showSide("compose"); });
    sel.addEventListener("keydown", function (e) { e.stopPropagation(); });
    body.appendChild(ui.labelled("style", sel, "wide"));
    if (STYLE_NOTES[this.composeStyle]) body.appendChild(ui.hint(STYLE_NOTES[this.composeStyle]));
    var surprise = ui.button("Surprise me: a whole new song", "wide", function () { self.surpriseSong(); }, { icon: "dice" });
    surprise.title = "any style, a system in this era, a length and every seed, all new";
    body.appendChild(surprise);
    if (kind[0] === "metal") {
      this.metalSettings = this.metalSettings || M0.defaultSettings();
      this.metalSettings.style = kind[1];
      this.buildMetalCompose(body);
      return;
    }
    var st = this.composeSettings || (this.song.compose && !this.song.compose.metal && this.song.compose.settings) || C.defaultSettings();
    this.composeSettings = st;
    st.mood = kind[1];
    var box = el("div", "chip-compose");
    function field(label, control) { box.appendChild(ui.labelled(label, control)); return control; }
    field("key", ui.select([{ value: "-1", label: "auto" }].concat(C.KEY_NAMES.map(function (k, i) { return { value: String(i), label: k }; })), String(st.key), function (v) { st.key = parseInt(v, 10); }));
    var bpm = ui.numberInput(st.bpm || 0, 0, 240, function (v) { st.bpm = v; });
    bpm.title = "0 lets the mood choose";
    field("bpm (0 = auto)", bpm);
    field("length", ui.select(LENGTHS.map(function (s) { return { value: String(s), label: C.formatTime(s) }; }), String(st.seconds), function (v) { st.seconds = parseInt(v, 10); }));
    field("meter", ui.select([{ value: "auto", label: "mood's own" }, { value: "4/4", label: "4/4" }, { value: "3/4", label: "3/4 waltz" }, { value: "6/8", label: "6/8 jig" }], st.meter || "auto", function (v) { st.meter = v; }));
    field("feel", ui.select([{ value: "auto", label: "mood's own" }, { value: "false", label: "straight" }, { value: "true", label: "swing" }], String(st.swing === undefined ? "auto" : st.swing), function (v) { st.swing = v === "auto" ? "auto" : v === "true"; }));
    var M = root.ChipMetal;
    if (this.composeEra === "8") {
      if (st.port && M.eraOf(st.port) !== "8") st.port = "";
      field("chips", ui.select(C.CHIP_OPTIONS, st.chip || "2a03", function (v) { st.chip = v; }));
      field("or play it on", ui.select([{ value: "", label: "the NES chips above" }, { value: "gb", label: M.SYSTEMS.gb.label }], st.port || "", function (v) { st.port = v; }));
    } else {
      var sys = M.ERAS[this.composeEra].systems;
      if (!st.port || sys.indexOf(st.port) < 0) st.port = sys[0];
      field("written for the NES, played on", ui.select(sys.map(function (k) { return { value: k, label: M.SYSTEMS[k].label }; }), st.port, function (v) { st.port = v; }));
    }
    box.appendChild(ui.checkbox("DPCM sampled drums", !!st.dpcm, function (v) { st.dpcm = v; }));
    box.appendChild(ui.checkbox("seamless loop (no intro or ending)", st.loopable !== false, function (v) { st.loopable = v; }));
    box.appendChild(ui.checkbox("key lift on the last chorus (songs with an ending)", !!st.lift, function (v) { st.lift = v; }));
    box.appendChild(ui.button("Compose a new song", "primary wide", function () { self.composeNew(); }, { icon: "magic" }));
    box.appendChild(el("div", "chip-field-label", "a new version of just one part:"));
    var parts = el("div", "chip-reroll");
    [["lead", "melody", "music"], ["chords", "chords", "layer-group"], ["bass", "bass", "guitar"],
     ["harmony", "harmony", "stream"], ["drums", "drums", "drum"], ["form", "structure", "sitemap"]].forEach(function (p) {
      parts.appendChild(ui.button(p[1], "", function () { self.rerollPart(p[0]); }, { icon: p[2] }));
    });
    box.appendChild(parts);
    var c = this.song.compose;
    var info = el("div", "chip-compose-info", c && !c.metal ? C.formatTime(c.summary.seconds) + " · " + c.summary.key + " · " + c.summary.bpm + " BPM" +
      (c.summary.meter ? " · " + c.summary.meter : "") + (c.summary.swing ? " swing" : "") + (c.summary.chip && c.summary.chip !== "2a03" ? " · " + c.summary.chip.toUpperCase() : "") +
      (c.summary.port ? " · on the " + c.summary.port : "") + "\n" + c.summary.form.join(" ") : "Compose replaces the song. Undo (Ctrl+Z) brings the old one back. Everything it writes is ordinary notes you can edit.");
    box.appendChild(info);
    body.appendChild(box);
    body.appendChild(ui.hint("It is a rule-based composer, not an AI: the same settings and seeds always give the same song. Reroll the melody until one grabs you, then make it yours in the piano roll."));
  };


  var METAL_KEYS = [
    { value: "-1", label: "the style's own" }, { value: "4", label: "E (standard tuning)" }, { value: "2", label: "D (drop D)" },
    { value: "1", label: "C# (down a step and a half)" }, { value: "0", label: "C (drop C)" }, { value: "11", label: "B (seven-string)" },
    { value: "9", label: "A" }, { value: "7", label: "G" }
  ];

  ChipTracker.prototype.buildMetalCompose = function (body) {
    var ui = this.ui, el = ui.el, self = this, M = root.ChipMetal, C = this.C;
    var st = this.metalSettings || M.defaultSettings();
    this.metalSettings = st;
    var fusion = this.composeMode === "fusion";
    var systems = M.ERAS[this.composeEra || "8"].systems;
    if (systems.indexOf(st.system) < 0) st.system = systems[0];
    var box = el("div", "chip-compose");
    function field(label, control) { box.appendChild(ui.labelled(label, control)); return control; }
    field("system", ui.select(systems.map(function (k) { return { value: k, label: M.SYSTEMS[k].label }; }), st.system, function (v) { st.system = v; }));
    if (this.composeEra !== "8") {
      var tone = field("tone", ui.select([{ value: "clean", label: "clean chip (the NES's clarity)" }, { value: "crunch", label: "crunchy metal guitars" }], st.tone || "clean", function (v) { st.tone = v; }));
      tone.title = "clean: rounded FM and clean samples, as clear as the 8-bit sound; crunchy: distorted guitars";
    }
    field("key / tuning", ui.select(METAL_KEYS, String(st.key), function (v) { st.key = parseInt(v, 10); }));
    var bpm = ui.numberInput(st.bpm || 0, 0, 300, function (v) { st.bpm = v; });
    bpm.title = "0 lets the style choose";
    field("bpm (0 = auto)", bpm);
    field("length", ui.select(LENGTHS.map(function (s) { return { value: String(s), label: C.formatTime(s) }; }), String(st.seconds), function (v) { st.seconds = parseInt(v, 10); }));
    field("twin leads", ui.select([{ value: "auto", label: "style's own" }, { value: "true", label: "yes, harmonised in thirds" }, { value: "false", label: "one lead" }], String(st.twin), function (v) { st.twin = v === "auto" ? "auto" : v === "true"; }));
    field("breakdown", ui.select([{ value: "auto", label: "style's own" }, { value: "true", label: "yes" }, { value: "false", label: "no" }], String(st.breakdown), function (v) { st.breakdown = v === "auto" ? "auto" : v === "true"; }));
    field("orchestra", ui.select([{ value: "auto", label: "style's own" }, { value: "true", label: "strings or choir" }, { value: "false", label: "none" }], String(st.orchestra), function (v) { st.orchestra = v === "auto" ? "auto" : v === "true"; }));
    box.appendChild(ui.checkbox("guitar solo", st.solo !== false, function (v) { st.solo = v; }));
    box.appendChild(ui.checkbox("double-tracked guitars, left and right", st.doubleTrack !== false, function (v) { st.doubleTrack = v; }));
    box.appendChild(ui.checkbox("seamless loop (no intro or ending)", !!st.loopable, function (v) { st.loopable = v; }));
    box.appendChild(ui.button("Compose a new song", "primary wide", function () { self.composeMetal(false); }, { icon: "magic" }));
    box.appendChild(el("div", "chip-field-label", "a new version of just one part:"));
    var parts = el("div", "chip-reroll");
    [["riffs", "riffs", "guitar"], ["lead", "lead", "music"], ["drums", "drums", "drum"], ["bass", "bass", "wave-square"], ["form", "structure", "sitemap"], ["all", "everything", "dice"]].forEach(function (p) {
      parts.appendChild(ui.button(p[1], "", function () { self.composeMetal(p[0]); }, { icon: p[2] }));
    });
    box.appendChild(parts);
    var c = this.song.compose;
    var info = el("div", "chip-compose-info", c && c.metal ? C.formatTime(c.summary.seconds) + " · " + c.summary.style + " · " + c.summary.key + " · " + c.summary.bpm + " BPM · low string " + c.summary.tuning + "\n" + c.summary.system + "\n" + c.summary.form.join(" ") :
      "Riffs, drums, bass, twin leads and a solo, written for the chips of the system you pick. Compose replaces the song; Undo brings it back.");
    box.appendChild(info);
    body.appendChild(box);
    body.appendChild(ui.hint(fusion ?
      "Chip metal: the bass on one root while the riff moves over it, sixteenth arpeggios under the guitars, intros that build, dead stops, a softer middle, a bright chip solo with the bass gone. Every new song takes its own shape and invents its own riffs." :
      "Rule-based, like the chiptune composer: palm-muted chugs, moving power chords, gallops, blast beats, breakdowns, a chorus melody and its twin a third away, a solo of runs and sweeps. Every new song takes its own shape and invents its own riffs; every part is ordinary notes you can change."));
  };

  ChipTracker.prototype.composeMetal = function (part) {
    var M = root.ChipMetal;
    var st = JSON.parse(JSON.stringify(this.metalSettings || M.defaultSettings()));
    var cur = this.song.compose && this.song.compose.metal && this.song.compose.settings;
    if (part && cur) { st.seeds = JSON.parse(JSON.stringify(cur.seeds)); st = M.reroll(st, part); }
    else st.seeds = M.defaultSettings().seeds;
    this.edit();
    var name = this.fileName();
    var wasPlaying = this.playing;
    var song = M.compose(st);
    song.name = name;
    this.metalSettings = st;
    this.loadSong(song, true);
    this.nameInput.value = name;
    var s = song.compose.summary;
    this.setStatus("composed " + this.C.formatTime(s.seconds) + " of " + s.style.toLowerCase() + " for the " + s.system + ", " + s.bpm + " BPM. Press Space to hear it", false, true);
    this.composeMode = M.STYLES[st.style].chip ? "fusion" : "metal";
    this.composeStyle = "metal:" + st.style;
    this.showSide("compose");
    if (wasPlaying) this.play(0);
  };

  ChipTracker.prototype.surpriseSong = function () {
    var M = root.ChipMetal, C = this.C;
    var era = this.composeEra || "8";
    var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
    var id = pick(this.allStyles());
    this.composeStyle = id;
    var k = id.split(":");
    if (k[0] === "chip") {
      var st = C.defaultSettings();
      st.mood = k[1];
      st.seconds = pick([60, 90, 120, 150]);
      st.loopable = Math.random() < 0.5;
      st.lift = !st.loopable && Math.random() < 0.5;
      if (era === "8") { st.chip = pick(["2a03", "vrc6", "vrc7", "fds", "n163", "mmc5", "s5b"]); st.port = ""; }
      else { st.chip = "2a03"; st.port = pick(M.ERAS[era].systems); }
      st.dpcm = Math.random() < 0.5;
      this.composeSettings = st;
      this.applyComposed(st);
      return;
    }
    var ms = M.defaultSettings();
    ms.style = k[1];
    ms.system = pick(M.ERAS[era].systems);
    ms.seconds = pick([90, 120, 150, 180]);
    if (this.metalSettings && this.metalSettings.tone) ms.tone = this.metalSettings.tone;
    this.metalSettings = ms;
    this.composeMetal(false);
  };

  ChipTracker.prototype.composeNew = function () {
    var st = JSON.parse(JSON.stringify(this.composeSettings || this.C.defaultSettings()));
    st.seeds = this.C.defaultSettings().seeds;
    this.applyComposed(st);
  };

  ChipTracker.prototype.rerollPart = function (part) {
    var current = this.song.compose && !this.song.compose.metal && this.song.compose.settings;
    if (!current) { this.composeNew(); return; }
    var st = JSON.parse(JSON.stringify(this.composeSettings));
    st.seeds = JSON.parse(JSON.stringify(current.seeds));
    this.applyComposed(this.C.reroll(st, part));
  };

  ChipTracker.prototype.applyComposed = function (settings) {
    this.edit();
    var name = this.fileName();
    var wasPlaying = this.playing;
    var song = this.C.compose(settings);
    if (settings.port && root.ChipMetal) {
      var composed = song.compose;
      song = root.ChipMetal.port(song, settings.port);
      song.compose = composed;
      song.compose.summary.port = root.ChipMetal.SYSTEMS[settings.port].label;
    }
    song.name = name;
    this.composeSettings = settings;
    this.composeStyle = "chip:" + settings.mood;
    this.loadSong(song, true);
    this.nameInput.value = name;
    var s = song.compose.summary;
    this.setStatus("composed " + this.C.formatTime(s.seconds) + " in " + s.key + ", " + s.bpm + " BPM. Press Space to hear it", false, true);
    this.showSide("compose");
    if (wasPlaying) this.play(0);
  };


  ChipTracker.prototype.toolRange = function () {
    var R = this.R(), self = this;
    var scope = this.toolScope || "selection";
    var rows = Object.keys(this.sel).map(Number);
    if (scope === "selection" && rows.length) {
      var notes = this.notes(this.ch).filter(function (n) { return self.sel[n.row]; });
      var from = Math.min.apply(null, notes.map(function (n) { return n.row; }));
      var to = Math.max.apply(null, notes.map(function (n) { return n.row + n.len; }));
      return { ch: this.ch, from: from, to: Math.min(this.total(), to) };
    }
    if (scope === "song") return { ch: this.ch, from: 0, to: this.total() };
    if (scope === "channel") return { ch: this.ch, from: 0, to: this.total() };
    var o = Math.floor(this.cursorRow / R);
    return { ch: this.ch, from: o * R, to: (o + 1) * R };
  };

  ChipTracker.prototype.runTool = function (fn) {
    var sel = this.toolRange();
    this.edit();
    var msg;
    try { msg = fn(sel); } catch (e) { console.error(e); msg = "that tool failed: " + e.message; }
    this.touched();
    var shared = this.sharedCount(sel);
    this.setStatus((msg || "done") + (shared > 1 ? " · note: this pattern plays at " + shared + " places in the song" : ""), false, true);
  };

  ChipTracker.prototype.sharedCount = function (sel) {
    var R = this.R(), song = this.song, ch = sel.ch;
    var o = Math.floor(sel.from / R);
    var p = song.order[o] ? song.order[o][ch] : -1;
    return song.order.filter(function (e) { return e[ch] === p; }).length;
  };

  ChipTracker.prototype.buildToolsSide = function (body) {
    var ui = this.ui, el = ui.el, self = this, S = this.S, C = this.C, T = C.Tools;
    this.sideTitle(body, "tools", "Tools");
    var scope = ui.segmented([
      { value: "selection", label: "Selection" }, { value: "pattern", label: "Pattern" }, { value: "channel", label: "Channel" }
    ], this.toolScope || "selection", function (v) { self.toolScope = v; });
    body.appendChild(scope.root);
    body.appendChild(ui.hint("Tools work on the " + S.CHANNEL_LABELS[this.ch] + " channel: the selected notes, the pattern under the cursor, or the whole channel. Selection falls back to the pattern when nothing is selected."));

    var chans = this.channels().map(function (c) { return { value: c, label: S.CHANNEL_LABELS[c] }; });
    function card(iconName, title, build) {
      var c = el("div", "chip-toolcard");
      var h = el("div", "chip-toolcard-head");
      h.appendChild(ui.icon(iconName));
      h.appendChild(el("span", null, title));
      c.appendChild(h);
      build(c);
      body.appendChild(c);
    }

    card("arrows-alt-v", "Transpose", function (c) {
      var g = el("div", "chip-grid3");
      [["-12", -12], ["-1", -1], ["+1", 1], ["+12", 12]].forEach(function (p) {
        g.appendChild(ui.button(p[0], "small", function () { self.runTool(function (s) { return T.transpose(self.song, s, p[1]); }); }));
      });
      g.appendChild(ui.button("scale ▼", "small", function () { self.runTool(function (s) { return T.transposeDiatonic(self.song, s, -1); }); }));
      g.appendChild(ui.button("scale ▲", "small", function () { self.runTool(function (s) { return T.transposeDiatonic(self.song, s, 1); }); }));
      c.appendChild(g);
    });

    var target = this.channels().filter(function (x) { return x !== self.ch && x !== "noise" && x !== "dpcm"; })[0] || "pulse2";
    this.toolTarget = this.toolTarget && this.toolTarget !== this.ch ? this.toolTarget : target;
    card("clone", "Harmonize / echo onto another channel", function (c) {
      c.appendChild(ui.labelled("onto", ui.select(chans, self.toolTarget, function (v) { self.toolTarget = v; }), "wide"));
      var interval = -2;
      c.appendChild(ui.labelled("interval", ui.select([
        { value: "-2", label: "a third below" }, { value: "2", label: "a third above" }, { value: "-5", label: "a sixth below" },
        { value: "4", label: "a fifth above" }, { value: "-7", label: "an octave below" }, { value: "7", label: "an octave above" }
      ], "-2", function (v) { interval = parseInt(v, 10); }), "wide"));
      c.appendChild(ui.button("Harmonize", "blue wide", function () {
        self.runTool(function (s) { return T.harmonize(self.song, s, self.toolTarget, interval, undefined, 10); });
      }, { icon: "clone" }));
      var delay = 3, vol = 6;
      c.appendChild(ui.row(ui.labelled("echo after", ui.numberInput(delay, 1, 16, function (v) { delay = v; })), ui.labelled("volume", ui.numberInput(vol, 1, 15, function (v) { vol = v; }))));
      c.appendChild(ui.button("Echo", "blue wide", function () {
        self.runTool(function (s) { return T.echo(self.song, s, self.toolTarget, delay, vol); });
      }, { icon: "wave-square" }));
    });

    card("drum", "Generate", function (c) {
      var ds = "rock", bs = "walk", sp = 1;
      c.appendChild(ui.row(ui.select(C.DRUM_STYLES.map(function (d) { return { value: d, label: d }; }), ds, function (v) { ds = v; }),
        ui.button("Drums", "small", function () { self.runTool(function (s) { return T.drums(self.song, { ch: "noise", from: s.from, to: s.to }, ds); }); }, { icon: "drum" })));
      c.appendChild(ui.row(ui.select(C.BASS_STYLES.map(function (d) { return { value: d, label: d }; }), bs, function (v) { bs = v; }),
        ui.button("Bass", "small", function () { self.runTool(function (s) { return T.bass(self.song, { ch: "triangle", from: s.from, to: s.to }, bs); }); }, { icon: "guitar" })));
      c.appendChild(ui.row(ui.select([{ value: "1", label: "fast" }, { value: "2", label: "slower" }], "1", function (v) { sp = parseInt(v, 10); }),
        ui.button("Arpeggio", "small", function () { self.runTool(function (s) { return T.arpeggio(self.song, s, self.toolTarget, sp); }); }, { icon: "stream" })));
      c.appendChild(ui.button("Continue the melody", "primary wide", function () {
        self.runTool(function (s) {
          var len = s.to - s.from;
          var hasSel = Object.keys(self.sel).length && (self.toolScope || "selection") === "selection";
          var target2 = hasSel ? { ch: s.ch, from: s.to, to: Math.min(self.total(), s.to + len) } : s;
          return T.continueMelody(self.song, target2);
        });
      }, { icon: "feather-alt" }));
      c.appendChild(ui.hint("Drums, bass and arpeggios follow the chords the other channels are playing. Arpeggios and harmony go to the 'onto' channel above."));
    });

    card("shapes", "Reshape", function (c) {
      var g = el("div", "chip-grid2");
      [["Reverse", "exchange-alt", function (s) { return T.reverse(self.song, s); }],
       ["Invert", "sort", function (s) { return T.invert(self.song, s); }],
       ["Double speed", "forward", function (s) { return T.scaleTime(self.song, s, 0.5); }],
       ["Half speed", "backward", function (s) { return T.scaleTime(self.song, s, 2); }],
       ["Humanize", "user", function (s) { return T.humanize(self.song, s, 3); }],
       ["Slide notes", "level-up-alt", function (s) { return T.legatoSlides(self.song, s); }],
       ["Chordify", "layer-group", function (s) { return T.chordify(self.song, s, Math.max(0, self.arpIndex)); }],
       ["Clear effects", "eraser", function (s) { return T.clearEffects(self.song, s); }]].forEach(function (b) {
        g.appendChild(ui.button(b[0], "small", function () { self.runTool(b[2]); }, { icon: b[1] }));
      });
      c.appendChild(g);
    });

    var MT = root.ChipMetal ? root.ChipMetal.Tools : null;
    if (MT) {
      card("bolt", "Riffs (metal)", function (c) {
        var g = el("div", "chip-grid2");
        [["Power chords", "layer-group", function (s2) { return MT.powerChords(self.song, s2, self.S.channelKind(s2.ch) === "pulse" || self.S.channelKind(s2.ch) === "gbpulse" ? null : self.toolTarget); }, "on a pulse: the fast Power arpeggio; elsewhere: the fifths go onto the 'onto' channel"],
         ["Palm mute", "compress", function (s2) { return MT.palmMute(self.song, s2, 1); }, "choke every note after one row"],
         ["Gallop", "horse", function (s2) { return MT.gallop(self.song, s2); }, "each beat becomes an eighth and two sixteenths"],
         ["Tremolo pick", "grip-lines", function (s2) { return MT.tremolo(self.song, s2, 1); }, "split every note into sixteenths"],
         ["Bend in", "level-up-alt", function (s2) { return MT.bendIn(self.song, s2, 2); }, "a whole-tone bend up into each long note"],
         ["Dive bomb", "plane-arrival", function (s2) { return MT.diveBomb(self.song, s2); }, "the last note falls two octaves"]].forEach(function (b) {
          var btn = ui.button(b[0], "small", function () { self.runTool(b[2]); }, { icon: b[1] });
          btn.title = b[3];
          g.appendChild(btn);
        });
        c.appendChild(g);
      });
      card("drum", "Metal drums", function (c) {
        var beat = "double";
        c.appendChild(ui.row(ui.select(Object.keys(root.ChipMetal.BEAT_NAMES).map(function (k) { return { value: k, label: root.ChipMetal.BEAT_NAMES[k] }; }), beat, function (v) { beat = v; }),
          ui.button("Write", "small", function () {
            var sel = self.toolRange();
            var kind = self.S.channelKind(sel.ch);
            var drumCh = /noise|snnoise|gbnoise/.test(kind) || kind === "amiga" || kind === "snes" || self.ch === "ym6" || kind === "pce" ? sel.ch : "noise";
            if (self.channels().indexOf(drumCh) < 0) { self.setStatus("pick a drum channel first: noise, a sample channel, or Genesis FM 6", true); return; }
            self.runTool(function (s2) { return root.ChipMetal.Tools.drums(self.song, { ch: drumCh, from: s2.from, to: s2.to }, beat); });
          }, { icon: "drum" })));
        c.appendChild(ui.hint("Written on the selected channel when it can play drums (noise, a Sample kit channel, Genesis FM 6), else on the 2A03 noise."));
      });
    }

    card("key", "Key", function (c) {
      var k = C.detectKey(self.song);
      c.appendChild(el("div", "chip-compose-info", k.empty ? "no notes yet" : "sounds like " + k.name));
    });
  };


  ChipTracker.prototype.buildSongSide = function (body) {
    var ui = this.ui, el = ui.el, self = this, S = this.S, song = this.song;
    this.sideTitle(body, "cog", "Song");

    var tempo = ui.section("Tempo", { icon: "tachometer-alt" });
    var bpmLabel = el("span", "chip-note-name", Math.round(this.bpm()) + " BPM");
    var f = ui.labelled("frames per row", ui.numberInput(song.framesPerRow, 1, 31, function (v) {
      self.edit(); song.framesPerRow = v; if (song.groove) song.groove = null; self.touched(); self.showSide("song");
    }));
    f.appendChild(bpmLabel);
    tempo.body.appendChild(f);
    tempo.body.appendChild(ui.labelled("set by BPM", ui.numberInput(Math.round(this.bpm()), 30, 300, function (v) {
      self.edit();
      song.framesPerRow = Math.max(1, Math.min(31, Math.round(3600 / (v * self.rowsPerBeat()))));
      song.groove = null;
      self.touched();
      self.showSide("song");
    })));
    var swingAmt = song.groove && song.groove.length === 2 ? song.groove[0] - song.groove[1] : 0;
    tempo.body.appendChild(ui.labelled("swing", ui.select([
      { value: "0", label: "straight" }, { value: "2", label: "light" }, { value: "4", label: "medium" }, { value: "6", label: "heavy" }
    ], String(Math.min(6, Math.max(0, swingAmt))), function (v) {
      self.edit();
      var a = parseInt(v, 10), fpr = song.framesPerRow;
      if (!a) song.groove = null;
      else { var h = Math.max(1, Math.round(a / 2)); song.groove = [fpr + h, Math.max(1, fpr - h)]; }
      self.touched();
      self.showSide("song");
    })));
    tempo.body.appendChild(ui.labelled("groove", ui.textInput(song.groove ? song.groove.join("-") : String(song.framesPerRow), function (v) {
      var g = v.split(/[-, ]+/).map(function (x) { return parseInt(x, 10); }).filter(function (x) { return x > 0 && x < 32; });
      self.edit();
      song.groove = g.length > 1 ? g : null;
      if (g.length === 1) song.framesPerRow = g[0];
      self.touched();
      self.showSide("song");
    })));
    tempo.body.appendChild(ui.hint("A groove is frames per row, taking turns: 8-4 swings, 6-6 is straight. FamiStudio writes the same thing."));
    body.appendChild(tempo.root);

    var shape = ui.section("Shape", { icon: "ruler-horizontal" });
    shape.body.appendChild(ui.labelled("rows per beat", ui.numberInput(this.rowsPerBeat(), 1, 16, function (v) { self.edit(); song.rowsPerBeat = v; self.setSnap(self.snapMode || "1"); self.touched(); self.showSide("song"); })));
    shape.body.appendChild(ui.labelled("beats per bar", ui.numberInput(song.beatsPerBar || 4, 1, 12, function (v) { self.edit(); song.beatsPerBar = v; self.touched(); })));
    shape.body.appendChild(ui.labelled("rows per pattern", ui.numberInput(song.patternRows, 4, 256, function (v) { self.edit(); self.resizePatterns(v); self.touched(); self.showSide("song"); })));
    shape.body.appendChild(ui.labelled("steps (patterns long)", ui.numberInput(song.order.length, 1, 256, function (v) { self.edit(); self.setSongLength(v); self.touched(); self.showSide("song"); })));
    shape.body.appendChild(ui.labelled("loop point (step)", ui.numberInput(song.loopPoint || 0, 0, song.order.length - 1, function (v) { self.edit(); song.loopPoint = v; self.touched(); })));
    body.appendChild(shape.root);

    this.buildChipsSection(body);
  };

  var SYSTEM_PRESETS = [
    { label: "NES", base: true, chips: [] },
    { label: "NES + EPSM", base: true, chips: ["epsm"] },
    { label: "Genesis", base: false, chips: ["ym2612", "sn76489"] },
    { label: "Master System", base: false, chips: ["sn76489"] },
    { label: "SNES", base: false, chips: ["snes"] },
    { label: "PC Engine", base: false, chips: ["pce"] },
    { label: "Game Boy", base: false, chips: ["gb"] },
    { label: "Amiga", base: false, chips: ["amiga"] },
    { label: "Metal hybrid", base: true, chips: ["ym2612", "snes"] }
  ];

  ChipTracker.prototype.setChips = function (base, chips) {
    var S = this.S, song = this.song, self = this;
    this.edit();
    song.base = base;
    song.expansions = chips.slice().sort(function (a, b) { return S.EXPANSION_ORDER.indexOf(a) - S.EXPANSION_ORDER.indexOf(b); });
    S.normalizeSong(song);
    chips.forEach(function (x) {
      var t = root.Chip16.WANTS[x] ? root.Chip16.WANTS[x][0] : x;
      if (x === "mmc5") t = "2a03";
      if (!song.instruments.some(function (i) { return (i.type || "2a03") === t; })) song.instruments.push(S.presetForType(t));
      if (x === "snes" || x === "amiga" || x === "ym2612" || x === "pce") {
        if (!song.instruments.some(function (i) { return i.map; })) {
          var k = S.makeInstrument("drum kit", { type: "sample", color: "#FF8080", volume: [15] });
          k.map = root.ChipSamples.kitMap();
          song.instruments.push(k);
        }
      }
    });
    if (this.channels().indexOf(this.ch) < 0) this.ch = this.channels()[0];
    this.touched();
    this.refreshExplorer();
    this.showSide("song");
  };

  ChipTracker.prototype.buildChipsSection = function (body) {
    var ui = this.ui, el = ui.el, self = this, S = this.S, song = this.song;
    var sys = ui.section("Systems", { icon: "gamepad" });
    var grid = el("div", "chip-grid3");
    SYSTEM_PRESETS.forEach(function (p) {
      var on = (song.base !== false) === p.base && p.chips.length === song.expansions.length && p.chips.every(function (c) { return song.expansions.indexOf(c) >= 0; });
      grid.appendChild(ui.button(p.label, "small" + (on ? " active" : ""), function () { self.setChips(p.base, p.chips); self.setStatus("chips: " + p.label + " · patterns of chips you switch off are kept"); }));
    });
    sys.body.appendChild(grid);
    body.appendChild(sys.root);

    var chips = ui.section("Chips", { icon: "microchip" });
    function toggle(id, on) {
      var list = song.expansions.slice();
      if (on && list.indexOf(id) < 0) list.push(id);
      if (!on) list = list.filter(function (y) { return y !== id; });
      self.setChips(song.base !== false, list);
    }
    chips.body.appendChild(el("div", "chip-field-label strong", "Famicom (8-bit) and its cartridges"));
    var b2 = ui.checkbox("Nintendo 2A03 (the Famicom's own)", song.base !== false, function (v) { self.setChips(v, song.expansions); });
    b2.style.display = "flex";
    chips.body.appendChild(b2);
    var groups = [["famicom", ["vrc6", "vrc7", "fds", "mmc5", "n163", "s5b", "epsm"]], ["more", ["ym2612", "sn76489", "snes", "pce", "gb", "amiga"]]];
    groups.forEach(function (g) {
      if (g[0] === "more") chips.body.appendChild(el("div", "chip-field-label strong", "More consoles (16-bit, handheld, computer)"));
      g[1].forEach(function (x) {
        if (!S.EXPANSIONS[x]) return;
        var c = ui.checkbox(S.EXPANSIONS[x].label, song.expansions.indexOf(x) >= 0, function (v) { toggle(x, v); });
        c.style.display = "flex";
        var sw = el("span", "chip-swatch");
        sw.style.background = CHIP_COLORS[x] || "#888";
        c.insertBefore(sw, c.firstChild.nextSibling);
        chips.body.appendChild(c);
      });
    });
    if (song.expansions.indexOf("n163") >= 0) {
      chips.body.appendChild(ui.labelled("N163 channels", ui.numberInput(song.n163Channels || 4, 1, 8, function (v) { self.edit(); song.n163Channels = v; S.normalizeSong(song); self.touched(); }), "wide"));
      chips.body.appendChild(ui.hint("The N163 shares one output between its channels: the more you switch on, the quieter each is, as on the chip."));
    }
    chips.body.appendChild(ui.hint("Mix them freely, as FamiStudio and Furnace let you. Switching a chip off keeps its patterns, so switching it back on brings them back."));
    body.appendChild(chips.root);

    if (song.expansions.indexOf("ym2612") >= 0) {
      var gen = ui.section("Genesis", { icon: "sliders-h", collapsible: true });
      gen.body.appendChild(ui.labelled("chip", ui.select([{ value: "ym2612", label: "YM2612 (gritty, early consoles)" }, { value: "ym3438", label: "YM3438 (clean, later consoles)" }], song.genesisChip || "ym2612", function (v) { self.edit(); song.genesisChip = v; self.touched(); }), "wide"));
      gen.body.appendChild(ui.labelled("output", ui.select([{ value: "model2", label: "bright" }, { value: "model1", label: "warm (Model 1 low-pass)" }], song.genesisFilter || "model2", function (v) { self.edit(); song.genesisFilter = v; self.touched(); }), "wide"));
      gen.body.appendChild(ui.hint("FM 6 plays samples when a Sample instrument is on it: that is the Genesis DAC, where its drums come from."));
      body.appendChild(gen.root);
    }
    if (song.expansions.indexOf("snes") >= 0) {
      var e = song.snesEcho || (song.snesEcho = { on: false, delay: 5, feedback: 70, volL: 40, volR: 40, fir: [127, 0, 0, 0, 0, 0, 0, 0] });
      var sn = ui.section("SNES echo", { icon: "water", collapsible: true });
      sn.body.appendChild(ui.checkbox("echo on", !!e.on, function (v) { self.edit(); e.on = v; self.touched(); self.showSide("song"); }));
      function sl(label, key, min, max, fmt) {
        var s2 = ui.slider(e[key], min, max, function (v, commit) { if (commit) self.edit(); e[key] = v; if (commit) self.touched(); }, fmt);
        sn.body.appendChild(ui.labelled(label, s2.root, "wide"));
      }
      sl("delay", "delay", 1, 15, function (v) { return v * 16 + " ms"; });
      sl("feedback", "feedback", -128, 127);
      sl("volume left", "volL", -128, 127);
      sl("volume right", "volR", -128, 127);
      var FIRS = { flat: [127, 0, 0, 0, 0, 0, 0, 0], soft: [0, 0, 0, 0, 0, 32, 48, 48], darker: [12, 12, 12, 12, 12, 12, 24, 32], bright: [-16, -8, 0, 0, 0, 0, 16, 127] };
      var cur = "flat";
      for (var k in FIRS) if (JSON.stringify(FIRS[k]) === JSON.stringify(e.fir)) cur = k;
      sn.body.appendChild(ui.labelled("filter", ui.select([{ value: "flat", label: "flat" }, { value: "soft", label: "soft" }, { value: "darker", label: "darker" }, { value: "bright", label: "bright" }], cur, function (v) { self.edit(); e.fir = FIRS[v].slice(); self.touched(); }), "wide"));
      sn.body.appendChild(ui.labelled("noise pitch", ui.numberInput(song.snesNoise === undefined ? 24 : song.snesNoise, 0, 31, function (v) { self.edit(); song.snesNoise = v; self.touched(); }), "wide"));
      sn.body.appendChild(ui.hint("The echo is the SNES's own: a delay line with an 8-tap filter, fed back. Instruments with echo ticked send into it."));
      body.appendChild(sn.root);
    }
    if (song.expansions.indexOf("amiga") >= 0) {
      var am = ui.section("Amiga", { icon: "sliders-h", collapsible: true });
      am.body.appendChild(ui.labelled("filter", ui.select([{ value: "a500", label: "A500 (4.4 kHz)" }, { value: "led", label: "A500 with the LED filter" }, { value: "off", label: "off (A1200)" }], song.amigaFilter || "a500", function (v) { self.edit(); song.amigaFilter = v; self.touched(); }), "wide"));
      var sep = ui.slider(song.amigaSeparation === undefined ? 70 : song.amigaSeparation, 0, 100, function (v, commit) { if (commit) self.edit(); song.amigaSeparation = v; if (commit) self.touched(); }, function (v) { return v + "%"; });
      am.body.appendChild(ui.labelled("stereo width", sep.root, "wide"));
      am.body.appendChild(ui.hint("Paula plays channels 1 and 4 on the left, 2 and 3 on the right. 100% is the hard split of the real machine."));
      body.appendChild(am.root);
    }
  };

  ChipTracker.prototype.resizePatterns = function (rows) {
    var song = this.song;
    song.patternRows = rows;
    for (var ch in song.patterns) {
      song.patterns[ch].forEach(function (p) {
        while (p.length < rows) p.push(null);
        while (p.length > rows) p.pop();
      });
    }
    this.cursorRow = Math.min(this.cursorRow, this.total() - 1);
  };

  ChipTracker.prototype.setSongLength = function (n) {
    var song = this.song, self = this;
    while (song.order.length < n) {
      var e = {};
      this.channels().forEach(function (ch) { song.patterns[ch].push(self.S.emptyPattern(song.patternRows)); e[ch] = song.patterns[ch].length - 1; });
      song.order.push(e);
    }
    while (song.order.length > n) song.order.pop();
    if (song.loopPoint >= n) song.loopPoint = 0;
    this.cursorRow = Math.min(this.cursorRow, this.total() - 1);
  };


  ChipTracker.prototype.buildMixerSide = function (body) {
    var ui = this.ui, el = ui.el, self = this, S = this.S;
    this.sideTitle(body, "sliders-h", "Mixer");
    this.scope = el("canvas", "chip-scope");
    body.appendChild(this.scope);
    var box = el("div", "chip-mixer");
    this.mixerRows = {};
    this.channels().forEach(function (ch) {
      var r = el("div", "chip-mix-row");
      var name = el("span", "chip-mix-name", S.CHANNEL_LABELS[ch]);
      name.style.cursor = "pointer";
      name.addEventListener("click", function () { self.selectChannel(ch); });
      r.appendChild(name);
      var ms = el("span", "chip-ms");
      var m = el("span", "m" + (self.mute[ch] ? " on" : ""), "M");
      var s = el("span", "s" + (self.solo[ch] ? " on" : ""), "S");
      m.addEventListener("click", function () { self.toggleMute(ch); });
      s.addEventListener("click", function () { self.toggleSolo(ch); });
      ms.appendChild(m);
      ms.appendChild(s);
      r.appendChild(ms);
      var meter = el("div", "chip-meter");
      var fill = el("div");
      meter.appendChild(fill);
      r.appendChild(meter);
      self.mixerRows[ch] = fill;
      box.appendChild(r);
      var m = (self.song.mix && self.song.mix[ch]) || {};
      var r2 = el("div", "chip-mix-row chip-mix-controls");
      var vol = ui.slider(Math.round((m.volume === undefined ? 1 : m.volume) * 100), 0, 400, function (v, commit) {
        if (commit) self.edit();
        var mix = self.song.mix || (self.song.mix = {});
        var e = mix[ch] || (mix[ch] = {});
        e.volume = v / 100;
        if (e.volume === 1) delete e.volume;
        if (!e.volume && e.volume !== 0 && !e.pan) delete mix[ch];
        if (commit) self.touched();
      }, function (v) { return v + "%"; });
      vol.root.title = "the channel's volume in the mix";
      var pan = ui.slider(m.pan || 0, -64, 64, function (v, commit) {
        if (commit) self.edit();
        var mix = self.song.mix || (self.song.mix = {});
        var e = mix[ch] || (mix[ch] = {});
        e.pan = v;
        if (!v) delete e.pan;
        if (e.volume === undefined && !e.pan) delete mix[ch];
        if (commit) self.touched();
      }, function (v) { return v === 0 ? "C" : (v < 0 ? "L" + (-v) : "R" + v); });
      pan.root.title = "where the channel sits between the speakers";
      r2.appendChild(vol.root);
      r2.appendChild(pan.root);
      box.appendChild(r2);
    });
    body.appendChild(box);
    body.appendChild(ui.row(ui.button("Reset the mix", "small", function () { self.edit(); self.song.mix = {}; self.touched(); self.showSide("mixer"); }, { icon: "undo" })));
    body.appendChild(ui.hint("Mute and solo change what you hear here; saving always renders every channel. Volume and pan are part of the song and are saved with it. A song with any pan, or a 16-bit chip, is saved in stereo."));
    this.drawScope();
  };

  ChipTracker.prototype.drawScope = function () {
    if (!this.scope || !this.scope.isConnected) return;
    var w = Math.max(100, this.scope.parentNode.clientWidth - 4), h = 70;
    var ctx = this.ui.hidpi(this.scope, w, h);
    ctx.fillStyle = this.ui.THEME.bgDeep;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255,255,255,.08)";
    ctx.beginPath(); ctx.moveTo(0, h / 2 + 0.5); ctx.lineTo(w, h / 2 + 0.5); ctx.stroke();
    var data = this.playing ? this.ui.ChipAudio.scope(1024) : null;
    if (!data) return;
    var start = 0;
    for (var i = 1; i < data.length / 2; i++) if (data[i - 1] <= 0 && data[i] > 0) { start = i; break; }
    ctx.strokeStyle = this.ui.THEME.greenHi;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    var n = data.length / 2;
    for (var x = 0; x < w; x++) {
      var v = data[start + Math.floor(x / w * n)] || 0;
      var y = h / 2 - v * h * 0.45;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };

  ChipTracker.prototype.toggleMute = function (ch) {
    this.mute[ch] = !this.mute[ch];
    this.muteChanged();
  };
  ChipTracker.prototype.toggleSolo = function (ch) {
    this.solo[ch] = !this.solo[ch];
    this.muteChanged();
  };
  ChipTracker.prototype.muteChanged = function () {
    if (this.sideTab === "mixer") this.showSide("mixer");
    this.restartIfPlaying();
    this.drawSequencer();
  };


  ChipTracker.prototype.buildHelpSide = function (body) {
    var ui = this.ui, el = ui.el;
    this.sideTitle(body, "keyboard", "Keys and mouse");
    var groups = [
      ["Playing", [["Space", "play / pause"], ["Enter", "play from the cursor"], ["click the ruler", "move the cursor"], ["shift-click the ruler", "set the loop point"]]],
      ["Piano roll", [["click", "draw a note (drag to size it)"], ["drag a note", "move it (alt: copy it)"], ["drag its right edge", "change its length"], ["right-click", "delete (drag to erase)"],
        ["shift-drag", "select"], ["double-click", "note effects"], ["↑ ↓", "transpose selection (shift: octave)"], ["← →", "move selection / cursor"],
        ["Z..M, Q..I", "type notes at the cursor"], ["[ ]", "octave down / up"], ["wheel", "scroll (shift: sideways)"], ["ctrl + wheel", "zoom"]]],
      ["Editing", [["Ctrl+C / X / V", "copy, cut, paste at the cursor"], ["Ctrl+D", "duplicate after itself"], ["Ctrl+A", "select the channel"], ["Delete", "delete selection"], ["Ctrl+Z / Y", "undo / redo"], ["Tab", "next channel"], ["Ctrl+S", "save"]]],
      ["Tracker", [["Z..M, Q..I", "notes"], ["1", "note off (release)"], [".", "note cut"], ["Delete", "clear"], ["arrows / PgUp PgDn", "move"]]],
      ["Sequencer", [["click", "go to that pattern"], ["double-click", "make it unique"], ["right-click", "pattern and step menu"], ["M / S", "mute / solo"]]]
    ];
    groups.forEach(function (g) {
      var s = ui.section(g[0], { collapsible: true });
      g[1].forEach(function (k) {
        var r = el("div", "chip-stat");
        r.appendChild(el("b", null, k[0]));
        r.appendChild(el("span", null, k[1]));
        s.body.appendChild(r);
      });
      body.appendChild(s.root);
    });
  };


  ChipTracker.prototype.snapshot = function () {
    return JSON.stringify({ song: this.song, opened: this.openedName, name: this.nameInput.value });
  };

  ChipTracker.prototype.snapshotSong = function (text) {
    var o = JSON.parse(text);
    return o && o.song ? o.song : o;
  };

  ChipTracker.prototype.edit = function () {
    this.undoStack.push(this.snapshot());
    if (this.undoStack.length > 120) this.undoStack.shift();
    this.redoStack = [];
    this.updateUndo();
  };

  ChipTracker.prototype.undo = function () {
    if (!this.undoStack.length) return;
    this.redoStack.push(this.snapshot());
    this.restoreSnapshot(this.undoStack.pop());
    this.setStatus("undone");
  };

  ChipTracker.prototype.redo = function () {
    if (!this.redoStack.length) return;
    this.undoStack.push(this.snapshot());
    this.restoreSnapshot(this.redoStack.pop());
    this.setStatus("redone");
  };

  ChipTracker.prototype.restoreSnapshot = function (text) {
    var o = JSON.parse(text);
    if (o && o.song) {
      if (o.opened !== this.openedName || o.name !== this.nameInput.value) this.stop(true);
      this.openedName = o.opened === undefined ? null : o.opened;
      if (o.name) this.nameInput.value = o.name;
      this.restore(o.song);
    } else {
      this.restore(o);
    }
  };

  ChipTracker.prototype.restore = function (song) {
    this.song = this.S.normalizeSong(song);
    if (this.instrumentIndex >= song.instruments.length) this.instrumentIndex = 0;
    if (this.channels().indexOf(this.ch) < 0) this.ch = "pulse1";
    this.sel = {};
    this.touched();
    this.refreshExplorer();
    this.showSide();
    this.updateUndo();
  };

  ChipTracker.prototype.updateUndo = function () {
    this.undoButton.classList.toggle("disabled", !this.undoStack.length);
    this.redoButton.classList.toggle("disabled", !this.redoStack.length);
  };

  ChipTracker.prototype.touched = function (committed) {
    this.keepDraft();
    this.noteCache = {};
    this.tl = null;
    this.draw();
    if (committed !== false) this.restartIfPlaying();
    this.updateStatusRight();
  };

  ChipTracker.prototype.restartIfPlaying = function () {
    var self = this;
    if (!this.playing) return;
    clearTimeout(this.restartTimer);
    this.restartTimer = setTimeout(function () {
      if (self.playing) self.play(self.playRow >= 0 ? self.playRow : self.cursorRow, true);
    }, 120);
  };


  ChipTracker.prototype.seqGeometry = function () {
    var w = this.seqWrap.clientWidth || 600;
    var n = this.song.order.length;
    var stepW = Math.max(22, Math.min(90, (w - SEQ_HEAD_W - 8) / n));
    return { w: w, stepW: stepW, contentW: n * stepW };
  };

  ChipTracker.prototype.drawSequencer = function () {
    var ui = this.ui, T = ui.THEME, S = this.S, C = this.C, self = this;
    var chans = this.channels();
    var desired = SEQ_RULER_H + chans.length * SEQ_ROW_H + 2;
    var h = Math.min(this.seqHeight || 196, desired);
    this.seqWrap.style.height = h + "px";
    var g = this.seqGeometry();
    var w = g.w;
    var ctx = ui.hidpi(this.seq, w, h);
    var R = this.R();
    var maxX = Math.max(0, g.contentW - (w - SEQ_HEAD_W));
    this.seqScrollX = Math.max(0, Math.min(maxX, this.seqScrollX));
    var maxY = Math.max(0, desired - h);
    this.seqScrollY = Math.max(0, Math.min(maxY, this.seqScrollY));
    var sx = this.seqScrollX, sy = this.seqScrollY;
    var mute = this.effectiveMute();
    var now = this.playing && this.player ? this.player.now() : null;

    ctx.fillStyle = "#15191d";
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(SEQ_HEAD_W, SEQ_RULER_H, w - SEQ_HEAD_W, h - SEQ_RULER_H);
    ctx.clip();
    var curOrder = Math.floor(this.cursorRow / R);
    for (var o = 0; o < this.song.order.length; o++) {
      var x = SEQ_HEAD_W + o * g.stepW - sx;
      if (x > w || x + g.stepW < SEQ_HEAD_W) continue;
      if (o < (this.song.loopPoint || 0)) { ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.fillRect(x, SEQ_RULER_H, g.stepW, h); }
      if (o === curOrder) { ctx.fillStyle = "rgba(90,160,255,.08)"; ctx.fillRect(x, SEQ_RULER_H, g.stepW, h); }
      for (var ci = 0; ci < chans.length; ci++) {
        var ch = chans[ci];
        var y = SEQ_RULER_H + ci * SEQ_ROW_H - sy;
        if (y + SEQ_ROW_H < SEQ_RULER_H || y > h) continue;
        var pIdx = this.song.order[o][ch];
        var pat = this.song.patterns[ch][pIdx];
        var used = pat && pat.some(function (c) { return !!c; });
        var hue = patternHue(pIdx);
        if (used) {
          ctx.fillStyle = "hsla(" + hue + ",45%," + (ch === this.ch ? 42 : 32) + "%," + (mute[ch] ? 0.35 : 1) + ")";
          ctx.fillRect(x + 1, y + 1, g.stepW - 2, SEQ_ROW_H - 2);
          ctx.fillStyle = "rgba(255,255,255,.55)";
          var lo = 127, hi = 0;
          for (var r = 0; r < R; r++) { var c = pat[r]; if (c && S.isNote(c)) { lo = Math.min(lo, c.note); hi = Math.max(hi, c.note); } }
          var span = Math.max(12, hi - lo);
          for (r = 0; r < R; r++) {
            var cc = pat[r];
            if (!cc || !S.isNote(cc)) continue;
            var dx = x + 2 + (r / R) * (g.stepW - 4);
            var dy = y + SEQ_ROW_H - 4 - ((cc.note - lo) / span) * (SEQ_ROW_H - 7);
            ctx.fillRect(dx, dy, Math.max(1, (g.stepW - 4) / R), 1.5);
          }
          if (g.stepW >= 28) {
            ctx.fillStyle = "rgba(255,255,255,.75)";
            ctx.font = "9px " + T.mono;
            ctx.fillText(String(pIdx), x + 3, y + 9);
          }
        } else {
          ctx.strokeStyle = "rgba(255,255,255,.07)";
          ctx.strokeRect(x + 1.5, y + 1.5, g.stepW - 3, SEQ_ROW_H - 3);
        }
      }
    }
    if (this.view === "roll") {
      var rw = this.roll.clientWidth - KEYS_W;
      var r0 = this.scrollX / this.rowPx, r1 = r0 + rw / this.rowPx;
      var vx0 = SEQ_HEAD_W + (r0 / R) * g.stepW - sx, vx1 = SEQ_HEAD_W + (r1 / R) * g.stepW - sx;
      ctx.strokeStyle = "rgba(255,255,255,.5)";
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(vx0) + 0.5, SEQ_RULER_H + 0.5, Math.max(4, vx1 - vx0), h - SEQ_RULER_H - 1);
    }
    var cx = SEQ_HEAD_W + (this.cursorRow / R) * g.stepW - sx;
    ctx.fillStyle = "hsl(200,70%,60%)";
    ctx.fillRect(cx, SEQ_RULER_H, 1, h);
    if (now) {
      var px = SEQ_HEAD_W + (now.row / R) * g.stepW - sx;
      ctx.fillStyle = T.greenHi;
      ctx.fillRect(px, 0, 2, h);
    }
    ctx.restore();

    ctx.fillStyle = "#1c2227";
    ctx.fillRect(SEQ_HEAD_W, 0, w - SEQ_HEAD_W, SEQ_RULER_H);
    ctx.font = "10px " + T.mono;
    for (o = 0; o < this.song.order.length; o++) {
      var rx = SEQ_HEAD_W + o * g.stepW - sx;
      if (rx > w || rx + g.stepW < SEQ_HEAD_W) continue;
      ctx.fillStyle = "rgba(255,255,255,.12)";
      ctx.fillRect(rx, 4, 1, SEQ_RULER_H - 4);
      if (g.stepW >= 20 || o % 4 === 0) {
        ctx.fillStyle = o === curOrder ? "#fff" : "rgba(255,255,255,.5)";
        ctx.fillText(String(o), rx + 3, 13);
      }
    }
    var lx = SEQ_HEAD_W + (this.song.loopPoint || 0) * g.stepW - sx;
    if (lx >= SEQ_HEAD_W - 2) {
      ctx.fillStyle = "hsl(45,90%,60%)";
      ctx.beginPath();
      ctx.moveTo(lx, 2); ctx.lineTo(lx + 9, 6); ctx.lineTo(lx, 10);
      ctx.fill();
      ctx.fillRect(lx, 2, 1.5, SEQ_RULER_H - 2);
    }

    ctx.fillStyle = "#1c2227";
    ctx.fillRect(0, 0, SEQ_HEAD_W, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, SEQ_RULER_H, SEQ_HEAD_W, h - SEQ_RULER_H);
    ctx.clip();
    var levels = now && now.levels ? now.levels : null;
    var pchans = this.player && this.player.channels ? this.player.channels : [];
    for (ci = 0; ci < chans.length; ci++) {
      ch = chans[ci];
      y = SEQ_RULER_H + ci * SEQ_ROW_H - sy;
      if (ch === this.ch) { ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(0, y, SEQ_HEAD_W, SEQ_ROW_H); ctx.fillStyle = T.greenHi; ctx.fillRect(0, y, 3, SEQ_ROW_H); }
      var li = pchans.indexOf(ch);
      if (levels && li >= 0) {
        ctx.fillStyle = "hsla(160,60%,50%,.35)";
        ctx.fillRect(4, y + SEQ_ROW_H - 3, Math.min(1, levels[li] * 2.2) * (SEQ_HEAD_W - 48), 2);
      }
      var chipId = S.CHANNEL_INFO[ch] ? S.CHANNEL_INFO[ch].chip : "2a03";
      ctx.fillStyle = CHIP_COLORS[chipId] || "#888";
      ctx.globalAlpha = 0.7;
      ctx.fillRect(ch === this.ch ? 3 : 0, y + 2, 2, SEQ_ROW_H - 4);
      ctx.globalAlpha = 1;
      ctx.fillStyle = mute[ch] ? "rgba(255,255,255,.3)" : "rgba(255,255,255,.85)";
      ctx.font = "11px " + T.ui;
      ctx.fillText(fitText(ctx, S.CHANNEL_LABELS[ch], SEQ_HEAD_W - 50), 8, y + 12);
      [["M", this.mute[ch], "hsl(0,55%,50%)", SEQ_HEAD_W - 40], ["S", this.solo[ch], "hsl(45,85%,50%)", SEQ_HEAD_W - 21]].forEach(function (b) {
        ctx.fillStyle = b[1] ? b[2] : "rgba(255,255,255,.1)";
        ctx.fillRect(b[3], y + 2, 17, SEQ_ROW_H - 4);
        ctx.fillStyle = b[1] ? (b[0] === "S" ? "#222" : "#fff") : "rgba(255,255,255,.5)";
        ctx.font = "bold 9px " + T.ui;
        ctx.fillText(b[0], b[3] + 5, y + 12);
      });
    }
    ctx.restore();
    ctx.fillStyle = "rgba(255,255,255,.4)";
    ctx.font = "10px " + T.ui;
    ctx.fillText("CHANNELS", 8, 13);
  };

  ChipTracker.prototype.seqHit = function (e) {
    var r = this.seq.getBoundingClientRect();
    var x = e.clientX - r.left, y = e.clientY - r.top;
    var g = this.seqGeometry();
    var chans = this.channels();
    var ci = Math.floor((y - SEQ_RULER_H + this.seqScrollY) / SEQ_ROW_H);
    var o = Math.floor((x - SEQ_HEAD_W + this.seqScrollX) / g.stepW);
    var frac = ((x - SEQ_HEAD_W + this.seqScrollX) / g.stepW) - o;
    return {
      x: x, y: y, inHead: x < SEQ_HEAD_W, inRuler: y < SEQ_RULER_H,
      ch: ci >= 0 && ci < chans.length ? chans[ci] : null,
      order: o >= 0 && o < this.song.order.length ? o : -1,
      row: Math.max(0, Math.min(this.total() - 1, Math.floor((o + Math.max(0, frac)) * this.R()))),
      mute: x >= SEQ_HEAD_W - 40 && x < SEQ_HEAD_W - 23, solo: x >= SEQ_HEAD_W - 21 && x < SEQ_HEAD_W - 4
    };
  };

  ChipTracker.prototype.bindSequencer = function (handle) {
    var self = this, ui = this.ui;
    this.seq.addEventListener("mousedown", function (e) {
      var h = self.seqHit(e);
      if (e.button === 2) return;
      if (h.inHead) {
        if (!h.ch) return;
        if (h.mute) self.toggleMute(h.ch);
        else if (h.solo) self.toggleSolo(h.ch);
        else self.selectChannel(h.ch);
        return;
      }
      if (h.inRuler) {
        if (h.order < 0) return;
        if (e.shiftKey) { self.edit(); self.song.loopPoint = h.order; self.touched(); self.setStatus("loop point: step " + h.order); return; }
        self.setCursor(h.order * self.R(), true);
        return;
      }
      if (h.order < 0) return;
      if (h.ch) self.selectChannel(h.ch, true);
      self.setCursor(h.row, true);
      self.revealRow(h.order * self.R(), true);
      self.draw();
    });
    this.seq.addEventListener("dblclick", function (e) {
      var h = self.seqHit(e);
      if (h.order < 0 || !h.ch || h.inHead) return;
      self.edit();
      var before = self.song.order[h.order][h.ch];
      var now = self.C.makeUnique(self.song, h.ch, h.order);
      self.touched();
      self.setStatus(before === now ? "that pattern only plays here already" : "step " + h.order + " now has its own copy (pattern " + now + ")");
    });
    this.seq.addEventListener("contextmenu", function (e) {
      e.preventDefault();
      var h = self.seqHit(e);
      if (h.order < 0) return;
      var ch = h.ch || self.ch;
      var anchor = { getBoundingClientRect: function () { return { left: e.clientX, bottom: e.clientY, top: e.clientY }; } };
      ui.popupMenu(anchor, [
        { icon: "clone", label: "Make this pattern unique", action: function () { self.edit(); self.C.makeUnique(self.song, ch, h.order); self.touched(); } },
        { icon: "plus-square", label: "Use a new empty pattern here", action: function () { self.edit(); self.song.patterns[ch].push(self.S.emptyPattern(self.R())); self.song.order[h.order][ch] = self.song.patterns[ch].length - 1; self.touched(); } },
        { icon: "eraser", label: "Clear this pattern", action: function () { self.edit(); var p = self.song.patterns[ch][self.song.order[h.order][ch]]; for (var i = 0; i < p.length; i++) p[i] = null; self.touched(); } },
        { icon: "exchange-alt", label: "Use pattern…", action: function () {
          var n = prompt("Pattern number for " + self.S.CHANNEL_LABELS[ch] + " at step " + h.order + " (0 to " + self.song.patterns[ch].length + ")", self.song.order[h.order][ch]);
          if (n === null) return;
          n = Math.max(0, parseInt(n, 10) || 0);
          self.edit();
          while (self.song.patterns[ch].length <= n) self.song.patterns[ch].push(self.S.emptyPattern(self.R()));
          self.song.order[h.order][ch] = n;
          self.touched();
        } },
        "-",
        { icon: "copy", label: "Duplicate this step after itself", action: function () { self.edit(); self.song.order.splice(h.order + 1, 0, JSON.parse(JSON.stringify(self.song.order[h.order]))); self.touched(); } },
        { icon: "clone", label: "Duplicate as new patterns", action: function () {
          self.edit();
          var e2 = {};
          self.channels().forEach(function (c2) { self.song.patterns[c2].push(JSON.parse(JSON.stringify(self.song.patterns[c2][self.song.order[h.order][c2]]))); e2[c2] = self.song.patterns[c2].length - 1; });
          self.song.order.splice(h.order + 1, 0, e2);
          self.touched();
        } },
        { icon: "plus", label: "Insert an empty step after", action: function () {
          self.edit();
          var e3 = {};
          self.channels().forEach(function (c3) { self.song.patterns[c3].push(self.S.emptyPattern(self.R())); e3[c3] = self.song.patterns[c3].length - 1; });
          self.song.order.splice(h.order + 1, 0, e3);
          self.touched();
        } },
        { icon: "arrow-left", label: "Move step left", disabled: h.order === 0, action: function () { self.edit(); var o = self.song.order; var t = o[h.order]; o[h.order] = o[h.order - 1]; o[h.order - 1] = t; self.touched(); } },
        { icon: "arrow-right", label: "Move step right", disabled: h.order >= self.song.order.length - 1, action: function () { self.edit(); var o = self.song.order; var t = o[h.order]; o[h.order] = o[h.order + 1]; o[h.order + 1] = t; self.touched(); } },
        { icon: "flag", label: "Set loop point here", action: function () { self.edit(); self.song.loopPoint = h.order; self.touched(); } },
        "-",
        { icon: "trash", label: "Delete this step", disabled: self.song.order.length <= 1, action: function () {
          self.edit();
          self.song.order.splice(h.order, 1);
          if (self.song.loopPoint >= self.song.order.length) self.song.loopPoint = 0;
          self.cursorRow = Math.min(self.cursorRow, self.total() - 1);
          self.touched();
        } }
      ]);
    });
    this.seq.addEventListener("wheel", function (e) {
      e.preventDefault();
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) self.seqScrollX += (e.deltaX || e.deltaY);
      else self.seqScrollY += e.deltaY * 0.5;
      self.drawSequencer();
    }, { passive: false });
    var resizing = null;
    handle.addEventListener("mousedown", function (e) { e.preventDefault(); resizing = { y: e.clientY, h: self.seqWrap.clientHeight }; });
    window.addEventListener("mousemove", function (e) {
      if (!resizing) return;
      self.seqHeight = Math.max(SEQ_RULER_H + SEQ_ROW_H * 2, resizing.h + e.clientY - resizing.y);
      self.draw();
    });
    window.addEventListener("mouseup", function () { resizing = null; });
  };

  ChipTracker.prototype.channelForType = function (type) {
    var S = this.S, C16 = root.Chip16;
    var fits = function (ch) {
      var info = S.CHANNEL_INFO[ch];
      if (info.kind === "dpcm") return type === "dpcm";
      if (type === "dpcm") return false;
      var w = C16.WANTS[info.chip] || [info.chip];
      return w.indexOf(type) >= 0;
    };
    if (fits(this.ch)) return null;
    var list = this.channels();
    for (var i = 0; i < list.length; i++) if (C16.typeForChannel(list[i]) === type) return list[i];
    for (i = 0; i < list.length; i++) if (fits(list[i])) return list[i];
    return null;
  };

  ChipTracker.prototype.selectChannel = function (ch, quiet) {
    if (ch === this.ch) return;
    this.ch = ch;
    this.sel = {};
    this.scrollY = null;
    var S = this.S, song = this.song;
    var info = S.CHANNEL_INFO[ch];
    var want = root.Chip16.typeForChannel(ch);
    var ok = info.kind === "dpcm" ? ["dpcm"] : (root.Chip16.WANTS[info.chip] || [want]);
    var cur = song.instruments[this.instrumentIndex];
    if (!cur || ok.indexOf(cur.type || "2a03") < 0) {
      for (var i = 0; i < song.instruments.length; i++) if ((song.instruments[i].type || "2a03") === want) { this.instrumentIndex = i; break; }
    }
    this.refreshExplorer();
    if (this.sideTab === "instrument" || this.sideTab === "tools" || this.sideTab === "note") this.showSide();
    this.draw();
    if (!quiet) this.setStatus(S.CHANNEL_LABELS[ch]);
  };


  ChipTracker.prototype.rollGeometry = function () {
    var w = this.editorWrap.clientWidth || 600, h = this.editorWrap.clientHeight || 300;
    var fx = this.fxLane ? FX_H : 0;
    return { w: w, h: h, gridH: h - RULER_H - fx, fxTop: h - fx };
  };

  ChipTracker.prototype.defaultScrollY = function () {
    var ch = this.ch, notes = this.notes(ch);
    var centre;
    if (notes.length) {
      var sum = 0;
      notes.forEach(function (n) { sum += n.note; });
      centre = sum / notes.length;
    } else centre = this.S.channelKind(ch) === "triangle" ? 45 : (ch === "noise" || ch === "dpcm" ? 60 : 69);
    var g = this.rollGeometry();
    return Math.max(0, (HIGH - centre) * this.keyPx - g.gridH / 2);
  };

  ChipTracker.prototype.xOfRow = function (row) { return KEYS_W + row * this.rowPx - this.scrollX; };
  ChipTracker.prototype.yOfNote = function (note) { return RULER_H + (HIGH - note) * this.keyPx - this.scrollY; };

  ChipTracker.prototype.clampScroll = function () {
    var g = this.rollGeometry();
    var maxX = Math.max(0, this.total() * this.rowPx - (g.w - KEYS_W) + 40);
    var maxY = Math.max(0, (HIGH - LOW + 1) * this.keyPx - g.gridH);
    this.scrollX = Math.max(0, Math.min(maxX, this.scrollX));
    this.scrollY = Math.max(0, Math.min(maxY, this.scrollY));
  };

  ChipTracker.prototype.drawRoll = function () {
    var ui = this.ui, T = ui.THEME, S = this.S, C = this.C, self = this;
    var g = this.rollGeometry();
    if (this.scrollY === null) this.scrollY = this.defaultScrollY();
    this.clampScroll();
    var w = g.w, h = g.h;
    var ctx = ui.hidpi(this.roll, w, h);
    var R = this.R(), total = this.total();
    var rpb = this.rowsPerBeat(), rbar = this.rowsPerBar();
    var kp = this.keyPx, rp = this.rowPx;
    var gridTop = RULER_H, gridBot = RULER_H + g.gridH;
    var r0 = Math.max(0, Math.floor(this.scrollX / rp)), r1 = Math.min(total, Math.ceil((this.scrollX + w - KEYS_W) / rp) + 1);
    var n0 = Math.min(HIGH, HIGH - Math.floor(this.scrollY / kp)), n1 = Math.max(LOW, HIGH - Math.ceil((this.scrollY + g.gridH) / kp));

    ctx.fillStyle = T.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(KEYS_W, gridTop, w - KEYS_W, g.gridH);
    ctx.clip();

    for (var n = n0; n >= n1; n--) {
      var y = this.yOfNote(n);
      ctx.fillStyle = S.isBlackKey(n) ? T.gridAlt : T.grid;
      ctx.fillRect(KEYS_W, y, w, kp);
      if (n % 12 === 0) { ctx.fillStyle = "rgba(255,255,255,.07)"; ctx.fillRect(KEYS_W, y + kp - 1, w, 1); }
    }
    var loopX = this.xOfRow((this.song.loopPoint || 0) * R);
    if (loopX > KEYS_W) { ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.fillRect(KEYS_W, gridTop, loopX - KEYS_W, g.gridH); }
    for (var o = Math.floor(r0 / R); o <= Math.floor((r1 - 1) / R); o++) {
      if (o % 2 === 1) { ctx.fillStyle = "rgba(255,255,255,.018)"; ctx.fillRect(this.xOfRow(o * R), gridTop, R * rp, g.gridH); }
    }
    for (var r = r0; r <= r1; r++) {
      var x = Math.round(this.xOfRow(r)) + 0.5;
      if (r % R === 0) ctx.fillStyle = "rgba(255,255,255,.3)";
      else if (r % rbar === 0) ctx.fillStyle = T.gridBar;
      else if (r % rpb === 0) ctx.fillStyle = T.gridBeat;
      else if (rp >= 8) ctx.fillStyle = "rgba(255,255,255,.035)";
      else continue;
      ctx.fillRect(x - 0.5, gridTop, 1, g.gridH);
    }

    if (this.ghosts) {
      this.channels().forEach(function (ch) {
        if (ch === self.ch || ch === "noise" || ch === "dpcm") return;
        self.notes(ch).forEach(function (nt) {
          if (nt.row + nt.len < r0 || nt.row > r1 || nt.note > n0 || nt.note < n1) return;
          var inst = self.song.instruments[nt.instrument];
          ctx.fillStyle = inst ? inst.color : "#888";
          ctx.globalAlpha = 0.16;
          ctx.fillRect(self.xOfRow(nt.row) + 1, self.yOfNote(nt.note) + 2, nt.len * rp - 2, kp - 4);
        });
      });
      ctx.globalAlpha = 1;
    }

    var notes = this.notes(this.ch);
    var playing = this.playing && this.playRowNow !== undefined ? this.playRowNow : -1;
    ctx.font = (kp >= 12 ? 10 : 9) + "px " + T.mono;
    notes.forEach(function (nt) {
      if (nt.row + nt.len < r0 || nt.row > r1) return;
      var inst = self.song.instruments[nt.instrument];
      var col = inst ? inst.color : "#aaa";
      var nx = self.xOfRow(nt.row), ny = self.yOfNote(nt.note);
      var nw = Math.max(3, nt.len * rp - 1);
      var sel = !!self.sel[nt.row];
      var isOn = playing >= nt.row && playing < nt.row + nt.len;
      if (nt.cell && nt.cell.slide !== undefined && nt.cell.slide !== null) {
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.8;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(nx, ny + kp / 2);
        ctx.lineTo(nx + nw, self.yOfNote(nt.cell.slide) + kp / 2);
        ctx.stroke();
        ctx.globalAlpha = 0.45;
      }
      if (nt.note > n0 + 1 || nt.note < n1 - 1) { ctx.globalAlpha = 1; return; }
      ctx.fillStyle = col;
      ctx.fillRect(nx + 0.5, ny + 1, nw, kp - 2);
      ctx.globalAlpha = 1;
      var vol = nt.cell && nt.cell.volume !== null && nt.cell.volume !== undefined ? nt.cell.volume : 15;
      if (vol < 15) { ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(nx + 0.5, ny + 1, nw, (kp - 2) * (1 - vol / 15)); }
      if (isOn) { ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(nx + 0.5, ny + 1, nw, kp - 2); }
      ctx.strokeStyle = sel ? "#fff" : "rgba(0,0,0,.55)";
      ctx.lineWidth = sel ? 2 : 1;
      ctx.strokeRect(nx + 0.5, ny + 1.5, nw, kp - 3);
      var endCell = C.getCell(self.song, self.ch, nt.row + nt.len);
      if (endCell && endCell.note === S.NOTE_OFF && inst && inst.volume && inst.volume.release >= 0) {
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(nx + nw, ny + kp / 2 - 1, Math.min(4 * rp, 30), 2);
        ctx.globalAlpha = 1;
      }
      var fxCount = 0;
      if (nt.cell) C.EFFECT_KEYS.forEach(function (k) { if (nt.cell[k] !== undefined && nt.cell[k] !== null) fxCount++; });
      if (fxCount) { ctx.fillStyle = "hsl(45,95%,60%)"; ctx.fillRect(nx + 2, ny + 2, 4, 4); }
      if (nw > 26 && kp >= 10) {
        ctx.fillStyle = "rgba(0,0,0,.75)";
        var label = S.noteName(nt.note);
        if (nt.cell && nt.cell.arp !== undefined && self.song.arpeggios[nt.cell.arp]) label += " " + self.song.arpeggios[nt.cell.arp].name;
        ctx.fillText(label, nx + (fxCount ? 8 : 3), ny + kp - 3);
      }
    });

    if (this.band) {
      var bx0 = Math.min(this.band.x0, this.band.x1), bx1 = Math.max(this.band.x0, this.band.x1);
      var by0 = Math.min(this.band.y0, this.band.y1), by1 = Math.max(this.band.y0, this.band.y1);
      ctx.fillStyle = "rgba(90,160,255,.15)";
      ctx.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
      ctx.strokeStyle = "hsl(200,70%,65%)";
      ctx.lineWidth = 1;
      ctx.strokeRect(bx0 + 0.5, by0 + 0.5, bx1 - bx0, by1 - by0);
    }

    var cx = Math.round(this.xOfRow(this.cursorRow));
    ctx.fillStyle = "hsl(200,70%,60%)";
    ctx.fillRect(cx, gridTop, 1, g.gridH);
    if (this.playing && this.playRowNow !== undefined) {
      var px = Math.round(this.xOfRow(this.playRowNow));
      ctx.fillStyle = T.greenHi;
      ctx.fillRect(px, gridTop, 2, g.gridH);
    }
    ctx.restore();

    this.drawRuler(ctx, w, r0, r1);
    this.drawKeys(ctx, n0, n1, gridTop, gridBot);
    if (this.fxLane) this.drawFxLane(ctx, g, r0, r1, notes);
  };

  ChipTracker.prototype.drawRuler = function (ctx, w, r0, r1) {
    var T = this.ui.THEME, R = this.R(), rbar = this.rowsPerBar();
    ctx.fillStyle = "#1c2227";
    ctx.fillRect(0, 0, w, RULER_H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(KEYS_W, 0, w - KEYS_W, RULER_H);
    ctx.clip();
    ctx.font = "10px " + T.mono;
    var barPx = rbar * this.rowPx;
    var every = barPx < 30 ? Math.ceil(30 / barPx) : 1;
    for (var r = r0 - (r0 % rbar); r <= r1; r += rbar) {
      var x = this.xOfRow(r);
      var bar = r / rbar;
      var isPattern = r % R === 0;
      ctx.fillStyle = isPattern ? "rgba(255,255,255,.45)" : "rgba(255,255,255,.18)";
      ctx.fillRect(x, isPattern ? 0 : 12, 1, RULER_H);
      if (bar % every === 0) {
        ctx.fillStyle = "rgba(255,255,255,.7)";
        ctx.fillText(String(bar + 1), x + 3, 21);
      }
      if (isPattern) {
        var o = r / R;
        var p = this.song.order[o] ? this.song.order[o][this.ch] : 0;
        ctx.fillStyle = "hsla(" + patternHue(p) + ",55%,55%,.9)";
        ctx.fillRect(x + 1, 0, Math.min(R * this.rowPx - 2, 34), 10);
        ctx.fillStyle = "#101418";
        ctx.font = "bold 8px " + T.ui;
        ctx.fillText("P" + p + (this.sharedCount({ ch: this.ch, from: r }) > 1 ? "·" + this.sharedCount({ ch: this.ch, from: r }) : ""), x + 3, 8);
        ctx.font = "10px " + T.mono;
      }
    }
    var lx = this.xOfRow((this.song.loopPoint || 0) * R);
    ctx.fillStyle = "hsl(45,90%,60%)";
    ctx.beginPath();
    ctx.moveTo(lx, 11); ctx.lineTo(lx + 8, 15); ctx.lineTo(lx, 19);
    ctx.fill();
    var cx = this.xOfRow(this.cursorRow);
    ctx.fillStyle = "hsl(200,70%,60%)";
    ctx.beginPath();
    ctx.moveTo(cx - 5, RULER_H - 7); ctx.lineTo(cx + 5, RULER_H - 7); ctx.lineTo(cx, RULER_H);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(255,255,255,.35)";
    ctx.font = "10px " + T.ui;
    ctx.fillText(this.S.CHANNEL_INFO[this.ch].short, 8, 16);
  };

  ChipTracker.prototype.drawKeys = function (ctx, n0, n1, top, bot) {
    var T = this.ui.THEME, S = this.S;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, KEYS_W, bot - top);
    ctx.clip();
    ctx.fillStyle = T.bgDeep;
    ctx.fillRect(0, top, KEYS_W, bot - top);
    var playingNotes = {};
    if (this.playing && this.playRowNow !== undefined) {
      var pr = this.playRowNow;
      this.notes(this.ch).forEach(function (n) { if (pr >= n.row && pr < n.row + n.len) playingNotes[n.note] = true; });
    }
    for (var n = n0; n >= n1; n--) {
      var y = this.yOfNote(n);
      var black = S.isBlackKey(n);
      var hot = playingNotes[n] || this.hoverNote === n;
      ctx.fillStyle = hot ? T.greenHi : (black ? T.blackKey : T.whiteKey);
      ctx.fillRect(black ? 0 : 0, y + 0.5, black ? KEYS_W * 0.62 : KEYS_W - 1, this.keyPx - 1);
      if (n % 12 === 0 || (this.keyPx >= 14 && !black)) {
        ctx.fillStyle = n % 12 === 0 ? "rgba(0,0,0,.75)" : "rgba(0,0,0,.35)";
        ctx.font = (n % 12 === 0 ? "bold " : "") + "9px " + T.ui;
        ctx.fillText(S.plainNoteName(n), KEYS_W - 24, y + this.keyPx - 3);
      }
    }
    ctx.restore();
  };

  ChipTracker.prototype.fxInfo = function () {
    var list = this.C.EFFECTS;
    for (var i = 0; i < list.length; i++) if (list[i].key === this.fxKey) return list[i];
    return list[0];
  };

  ChipTracker.prototype.drawFxLane = function (ctx, g, r0, r1, notes) {
    var T = this.ui.THEME, C = this.C, self = this;
    var top = g.fxTop, h = FX_H, w = g.w;
    var info = this.fxInfo();
    ctx.fillStyle = "#12161a";
    ctx.fillRect(0, top, w, h);
    ctx.fillStyle = "rgba(255,255,255,.12)";
    ctx.fillRect(0, top, w, 1);
    ctx.fillStyle = "#1c2227";
    ctx.fillRect(0, top + 1, KEYS_W, h - 1);
    ctx.fillStyle = "hsl(45,90%,65%)";
    ctx.font = "bold 10px " + T.ui;
    var words = info.label.split(" ");
    ctx.fillText(words[0], 5, top + 16);
    if (words[1]) ctx.fillText(words.slice(1).join(" "), 5, top + 28);
    ctx.fillStyle = "rgba(255,255,255,.35)";
    ctx.font = "9px " + T.ui;
    ctx.fillText("click to", 5, top + h - 18);
    ctx.fillText("change ▾", 5, top + h - 7);
    ctx.save();
    ctx.beginPath();
    ctx.rect(KEYS_W, top + 1, w - KEYS_W, h - 1);
    ctx.clip();
    var min = info.min === undefined ? 0 : info.min, max = info.max === undefined ? 1 : info.max;
    if (info.note) { min = LOW; max = HIGH; }
    var inner = h - 12;
    for (var r = r0; r < r1; r++) {
      var c = C.getCell(this.song, this.ch, r);
      var x = this.xOfRow(r);
      if (r % this.rowsPerBeat() === 0) { ctx.fillStyle = "rgba(255,255,255,.04)"; ctx.fillRect(x, top + 1, 1, h); }
      var v = c ? c[info.key] : undefined;
      var has = v !== undefined && v !== null && !(info.key === "arp" && v < 0);
      if (info.bool) has = !!v;
      if (!has) {
        if (c && this.S.isNote(c)) { ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.fillRect(x + 1, top + h - 4, Math.max(1, this.rowPx - 2), 2); }
        continue;
      }
      var k = info.bool ? 1 : (v - min) / (max - min);
      var bh = Math.max(2, k * inner);
      var inst = c && this.song.instruments[c.instrument];
      ctx.fillStyle = "hsl(45,85%,55%)";
      ctx.fillRect(x + 1, top + h - 4 - bh, Math.max(2, this.rowPx - 2), bh);
      if (this.rowPx >= 14) {
        ctx.fillStyle = "rgba(255,255,255,.8)";
        ctx.font = "9px " + T.mono;
        ctx.fillText(info.note ? this.S.plainNoteName(v) : String(info.bool ? "on" : v), x + 2, top + h - 6 - bh);
      }
    }
    ctx.restore();
  };

  ChipTracker.prototype.rollHit = function (e) {
    var r = this.roll.getBoundingClientRect();
    var x = e.clientX - r.left, y = e.clientY - r.top;
    var g = this.rollGeometry();
    var rowF = (x - KEYS_W + this.scrollX) / this.rowPx;
    var row = Math.floor(rowF);
    var note = HIGH - Math.floor((y - RULER_H + this.scrollY) / this.keyPx);
    var hit = { x: x, y: y, row: row, rowF: rowF, note: note, area: "grid" };
    if (y < RULER_H) hit.area = "ruler";
    else if (this.fxLane && y >= g.fxTop) hit.area = x < KEYS_W ? "fxhead" : "fx";
    else if (x < KEYS_W) hit.area = "keys";
    if (hit.area === "grid") {
      var notes = this.notes(this.ch);
      for (var i = notes.length - 1; i >= 0; i--) {
        var nt = notes[i];
        if (nt.note === note && row >= nt.row && row < nt.row + nt.len) {
          hit.noteObj = nt;
          var endX = this.xOfRow(nt.row + nt.len);
          hit.edge = endX - x < Math.max(4, Math.min(8, this.rowPx * 0.45)) && nt.len * this.rowPx > 6;
          break;
        }
      }
    }
    return hit;
  };

  ChipTracker.prototype.snapRow = function (row) {
    var s = this.snap || 1;
    return Math.max(0, Math.floor(row / s) * s);
  };

  ChipTracker.prototype.bindRoll = function () {
    var self = this, C = this.C, S = this.S, ui = this.ui;
    var drag = null;

    this.roll.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    this.roll.addEventListener("mousedown", function (e) {
      self.roll.focus();
      ui.closeMenus();
      var h = self.rollHit(e);
      var total = self.total();
      if (h.area === "ruler") {
        var row = Math.max(0, Math.min(total - 1, Math.round(h.rowF)));
        if (e.shiftKey) { self.edit(); self.song.loopPoint = Math.floor(row / self.R()); self.touched(); self.setStatus("loop point: step " + self.song.loopPoint); return; }
        self.setCursor(row, true);
        drag = { mode: "scrub" };
        return;
      }
      if (h.area === "keys") { self.previewNote(h.note); self.hoverNote = h.note; self.draw(); drag = { mode: "keys" }; return; }
      if (h.area === "fxhead") {
        ui.popupMenu({ getBoundingClientRect: function () { return { left: e.clientX, bottom: e.clientY, top: e.clientY }; } },
          C.EFFECTS.map(function (fx) { return { label: fx.label, icon: fx.key === self.fxKey ? "check" : "", action: function () { self.fxKey = fx.key; self.draw(); } }; }));
        return;
      }
      if (h.area === "fx") {
        if (h.row < 0 || h.row >= total) return;
        self.edit();
        drag = { mode: "fx", erase: e.button === 2 };
        self.fxPaint(e);
        return;
      }
      if (h.row < 0 || h.row >= total || h.note < LOW || h.note > HIGH) return;

      if (e.button === 2) {
        self.edit();
        drag = { mode: "erase" };
        if (h.noteObj) { C.deleteNote(self.song, self.ch, h.noteObj); delete self.sel[h.noteObj.row]; self.touched(false); }
        return;
      }
      if (h.noteObj && h.edge) {
        self.edit();
        drag = { mode: "resize", note: h.noteObj, base: JSON.stringify(self.song.patterns[self.ch]), cell: JSON.parse(JSON.stringify(h.noteObj.cell)) };
        self.roll.classList.add("resizing");
        return;
      }
      if (h.noteObj) {
        if (e.shiftKey || e.ctrlKey || e.metaKey) {
          if (self.sel[h.noteObj.row]) delete self.sel[h.noteObj.row]; else self.sel[h.noteObj.row] = true;
          self.draw();
          self.noteSelected();
          return;
        }
        if (!self.sel[h.noteObj.row]) { self.sel = {}; self.sel[h.noteObj.row] = true; }
        self.cursorRow = h.noteObj.row;
        self.noteSelected();
        self.previewNote(h.noteObj.note, h.noteObj.instrument);
        self.edit();
        var moving = self.notes(self.ch).filter(function (n) { return self.sel[n.row]; }).map(function (n) {
          return { row: n.row, len: n.len, note: n.note, instrument: n.instrument, cell: JSON.parse(JSON.stringify(n.cell)), orig: n };
        });
        drag = { mode: "move", anchorRow: h.row, anchorNote: h.note, notes: moving, base: JSON.stringify(self.song.patterns[self.ch]), copy: e.altKey, dRow: 0, dNote: 0, started: false };
        return;
      }
      if (e.shiftKey || e.ctrlKey || e.metaKey) {
        drag = { mode: "band" };
        self.band = { x0: h.x, y0: h.y, x1: h.x, y1: h.y };
        if (!(e.ctrlKey || e.metaKey)) self.sel = {};
        return;
      }
      self.edit();
      var start = self.snapRow(h.row);
      var inst = self.song.instruments[self.instrumentIndex] ? self.instrumentIndex : 0;
      var nt = { row: start, len: Math.max(1, Math.min(self.lastLen, total - start)), note: h.note, instrument: inst };
      C.writeNote(self.song, self.ch, nt);
      self.sel = {};
      self.sel[start] = true;
      self.cursorRow = start;
      self.previewNote(h.note);
      drag = { mode: "create", note: nt, base: JSON.stringify(self.song.patterns[self.ch]), baseBefore: null, moved: false };
      var withNote = self.song.patterns[self.ch];
      self.song.patterns[self.ch] = self.snapshotSong(self.undoStack[self.undoStack.length - 1]).patterns[self.ch];
      drag.base = JSON.stringify(self.song.patterns[self.ch]);
      self.song.patterns[self.ch] = withNote;
      self.touched(false);
      self.noteSelected();
    });

    window.addEventListener("mousemove", function (e) {
      if (!drag) {
        if (e.target === self.roll) {
          var hv = self.rollHit(e);
          self.roll.classList.toggle("resizing", !!(hv.noteObj && hv.edge));
          self.roll.classList.toggle("moving", !!(hv.noteObj && !hv.edge));
          var hn = hv.area === "keys" || hv.area === "grid" ? hv.note : null;
          if (hn !== self.hoverNote) { self.hoverNote = hn; if (!self.playing) self.drawRoll(); }
          self.updateHover(hv);
        }
        return;
      }
      var h = self.rollHit(e);
      var total = self.total();
      if (drag.mode === "scrub") {
        self.setCursor(Math.max(0, Math.min(total - 1, Math.round(h.rowF))), true);
      } else if (drag.mode === "keys") {
        if (h.note !== self.hoverNote && h.note >= LOW && h.note <= HIGH) { self.hoverNote = h.note; self.previewNote(h.note); self.draw(); }
      } else if (drag.mode === "fx") {
        self.fxPaint(e, drag.erase);
      } else if (drag.mode === "erase") {
        if (h.noteObj) { C.deleteNote(self.song, self.ch, h.noteObj); delete self.sel[h.noteObj.row]; self.touched(false); }
      } else if (drag.mode === "create" || drag.mode === "resize") {
        var n = drag.note;
        var end = Math.max(n.row + 1, Math.ceil(h.rowF / (self.snap || 1)) * (self.snap || 1));
        if (drag.mode === "create" && self.snap > 1) end = Math.max(n.row + self.snap, end);
        var len = Math.min(total - n.row, end - n.row);
        if (len !== drag.len) {
          drag.len = len;
          self.song.patterns[self.ch] = JSON.parse(drag.base);
          if (drag.mode === "resize") C.deleteNote(self.song, self.ch, n);
          C.writeNote(self.song, self.ch, { row: n.row, len: len, note: n.note, instrument: n.instrument, cell: drag.cell });
          self.touched(false);
          self.setStatus(S.noteName(n.note) + " · " + len + " rows");
        }
      } else if (drag.mode === "move") {
        var dRow = self.snapRow(h.row) - self.snapRow(drag.anchorRow);
        if (self.snap === 1) dRow = h.row - drag.anchorRow;
        var dNote = h.note - drag.anchorNote;
        var minRow = Math.min.apply(null, drag.notes.map(function (m) { return m.row; }));
        var maxEnd = Math.max.apply(null, drag.notes.map(function (m) { return m.row + m.len; }));
        dRow = Math.max(-minRow, Math.min(total - maxEnd, dRow));
        var lo = Math.min.apply(null, drag.notes.map(function (m) { return m.note; }));
        var hi = Math.max.apply(null, drag.notes.map(function (m) { return m.note; }));
        dNote = Math.max(LOW - lo, Math.min(HIGH - hi, dNote));
        if (dRow === drag.dRow && dNote === drag.dNote) return;
        if (dNote !== drag.dNote) self.previewNote(drag.notes[0].note + dNote, drag.notes[0].instrument);
        drag.dRow = dRow; drag.dNote = dNote; drag.started = true;
        self.song.patterns[self.ch] = JSON.parse(drag.base);
        if (!drag.copy) drag.notes.slice().reverse().forEach(function (m) { C.deleteNote(self.song, self.ch, m.orig); });
        self.sel = {};
        drag.notes.forEach(function (m) {
          var c = JSON.parse(JSON.stringify(m.cell));
          c.note = m.note + dNote;
          if (c.slide !== undefined && c.slide !== null) c.slide += dNote;
          C.writeNote(self.song, self.ch, { row: m.row + dRow, len: m.len, note: m.note + dNote, instrument: m.instrument, cell: c });
          self.sel[m.row + dRow] = true;
        });
        self.touched(false);
        self.setStatus((dRow >= 0 ? "+" : "") + dRow + " rows, " + (dNote >= 0 ? "+" : "") + dNote + " semitones" + (drag.copy ? " (copy)" : ""));
      } else if (drag.mode === "band") {
        self.band.x1 = h.x; self.band.y1 = h.y;
        var rA = Math.floor((Math.min(self.band.x0, self.band.x1) - KEYS_W + self.scrollX) / self.rowPx);
        var rB = Math.floor((Math.max(self.band.x0, self.band.x1) - KEYS_W + self.scrollX) / self.rowPx);
        var nA = HIGH - Math.floor((Math.max(self.band.y0, self.band.y1) - RULER_H + self.scrollY) / self.keyPx);
        var nB = HIGH - Math.floor((Math.min(self.band.y0, self.band.y1) - RULER_H + self.scrollY) / self.keyPx);
        var keep = e.ctrlKey || e.metaKey ? self.bandBase || {} : {};
        if (!self.bandBase) self.bandBase = JSON.parse(JSON.stringify(self.sel));
        var s2 = JSON.parse(JSON.stringify(keep));
        self.notes(self.ch).forEach(function (nt) {
          if (nt.row <= rB && nt.row + nt.len > rA && nt.note >= nA && nt.note <= nB) s2[nt.row] = true;
        });
        self.sel = s2;
        self.drawRoll();
      }
    });

    window.addEventListener("mouseup", function () {
      if (!drag) return;
      var d = drag;
      drag = null;
      self.roll.classList.remove("resizing");
      if (d.mode === "band") { self.band = null; self.bandBase = null; self.draw(); self.noteSelected(); return; }
      if (d.mode === "keys") { self.hoverNote = null; self.draw(); return; }
      if (d.mode === "create" || d.mode === "resize") { if (d.len) self.lastLen = d.len; else if (d.mode === "create") self.lastLen = d.note.len; }
      if (d.mode === "move" && !d.started) { self.undoStack.pop(); self.updateUndo(); self.draw(); return; }
      if (d.mode === "move" || d.mode === "create" || d.mode === "resize" || d.mode === "erase" || d.mode === "fx") {
        self.touched(true);
        self.noteSelected();
      }
    });

    this.roll.addEventListener("dblclick", function (e) {
      var h = self.rollHit(e);
      if (h.noteObj) { self.sel = {}; self.sel[h.noteObj.row] = true; self.showSide("note"); self.draw(); }
    });

    this.roll.addEventListener("wheel", function (e) {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        var h = self.rollHit(e);
        var f = e.deltaY < 0 ? 1.15 : 1 / 1.15;
        self.zoom(f, h.rowF, h.x);
        return;
      }
      if (e.altKey) {
        self.keyPx = Math.max(8, Math.min(24, self.keyPx + (e.deltaY < 0 ? 1 : -1)));
        self.draw();
        return;
      }
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) self.scrollX += (e.shiftKey ? e.deltaY : e.deltaX);
      else self.scrollY += e.deltaY;
      self.draw();
    }, { passive: false });

    this.roll.addEventListener("keydown", function (e) { self.onRollKey(e); });
    this.roll.addEventListener("mouseleave", function () { if (self.hoverNote !== null) { self.hoverNote = null; if (!self.playing) self.drawRoll(); } });
  };

  ChipTracker.prototype.fxPaint = function (e, erase) {
    var h = this.rollHit(e);
    if (h.row < 0 || h.row >= this.total()) return;
    var info = this.fxInfo();
    var g = this.rollGeometry();
    var k = 1 - (h.y - g.fxTop - 8) / (FX_H - 12);
    k = Math.max(0, Math.min(1, k));
    var min = info.min === undefined ? 0 : info.min, max = info.max === undefined ? 1 : info.max;
    if (info.note) { min = LOW; max = HIGH; }
    var v = Math.round(min + k * (max - min));
    var last = e.type === "mousemove" ? this.lastFx : null;
    if (last && Math.abs(last.row - h.row) > 1) {
      var d = h.row > last.row ? 1 : -1;
      for (var r = last.row + d; r !== h.row; r += d) {
        this.fxPaintCell(r, Math.round(last.v + (v - last.v) * (r - last.row) / (h.row - last.row)), erase, info);
      }
    }
    this.fxPaintCell(h.row, v, erase, info);
    this.lastFx = { row: h.row, v: v };
    this.touched(false);
  };

  ChipTracker.prototype.fxPaintCell = function (row, v, erase, info) {
    var C = this.C, S = this.S;
    var h = { row: row };
    var c = C.getCell(this.song, this.ch, h.row);
    if (erase) {
      if (!c) return;
      if (info.key === "volume") c.volume = null; else delete c[info.key];
      if (!S.isNote(c) && c.note !== S.NOTE_OFF && c.note !== S.NOTE_CUT) {
        var any = C.EFFECT_KEYS.some(function (key) { return c[key] !== undefined && c[key] !== null; }) || (c.volume !== null && c.volume !== undefined);
        if (!any) C.setCell(this.song, this.ch, h.row, null);
      }
    } else {
      if (!c) { c = { note: null, instrument: this.instrumentIndex, volume: null }; C.setCell(this.song, this.ch, h.row, c); }
      if (info.bool) c[info.key] = true;
      else if (info.key === "speed" && v === 0) delete c.speed;
      else c[info.key] = v;
      this.setStatus(info.label + " " + (info.note ? S.noteName(v) : v) + " at row " + h.row);
    }
  };

  ChipTracker.prototype.updateHover = function (h) {
    if (h.area === "grid" && h.row >= 0) {
      var o = Math.floor(h.row / this.R());
      this.statusRight.textContent = this.S.noteName(h.note) + " · step " + o + " row " + (h.row % this.R()) + (h.noteObj ? " · " + h.noteObj.len + " rows" : "");
    }
  };

  ChipTracker.prototype.zoom = function (f, aroundRow, aroundX) {
    var old = this.rowPx;
    this.rowPx = Math.max(3, Math.min(64, this.rowPx * f));
    if (aroundRow === undefined) {
      var g = this.rollGeometry();
      aroundRow = (this.scrollX + (g.w - KEYS_W) / 2) / old;
      aroundX = KEYS_W + (g.w - KEYS_W) / 2;
    }
    this.scrollX = aroundRow * this.rowPx - (aroundX - KEYS_W);
    this.draw();
  };

  ChipTracker.prototype.revealRow = function (row, center) {
    var g = this.rollGeometry();
    var vw = g.w - KEYS_W;
    var x = row * this.rowPx;
    if (center || x < this.scrollX || x > this.scrollX + vw - 20) this.scrollX = x - vw / 3;
    var sg = this.seqGeometry();
    var sx = (row / this.R()) * sg.stepW;
    var sv = sg.w - SEQ_HEAD_W;
    if (sx < this.seqScrollX || sx > this.seqScrollX + sv - 10) this.seqScrollX = sx - sv / 3;
    this.clampScroll();
  };

  ChipTracker.prototype.setCursor = function (row, fromMouse) {
    this.cursorRow = Math.max(0, Math.min(this.total() - 1, row));
    if (this.playing && fromMouse) this.play(this.cursorRow, true);
    this.updateClock(this.cursorRow);
    this.draw();
    if (this.sideTab === "note") this.showSide("note");
  };

  ChipTracker.prototype.noteSelected = function () {
    var n = Object.keys(this.sel).length;
    if (this.sideTab === "note") this.showSide("note");
    if (n > 1) this.setStatus(n + " notes selected");
  };


  ChipTracker.prototype.selectedList = function () {
    var self = this;
    return this.notes(this.ch).filter(function (n) { return self.sel[n.row]; });
  };

  ChipTracker.prototype.onRollKey = function (e) {
    var C = this.C, S = this.S, self = this;
    var mod = e.ctrlKey || e.metaKey;
    if (this.commonKey(e)) return;
    var sel = this.selectedList();
    var handled = true;
    if (e.code === "Delete" || e.code === "Backspace") {
      if (sel.length) {
        this.edit();
        sel.slice().reverse().forEach(function (n) { C.deleteNote(self.song, self.ch, n); });
        this.sel = {};
        this.touched();
        this.setStatus("deleted " + sel.length + " notes");
      }
    } else if (mod && e.code === "KeyA") {
      this.sel = {};
      this.notes(this.ch).forEach(function (n) { self.sel[n.row] = true; });
      this.draw();
      this.noteSelected();
    } else if (mod && (e.code === "KeyC" || e.code === "KeyX")) {
      if (!sel.length) return;
      var base = sel[0].row;
      this.clipboard = { ch: this.ch, notes: sel.map(function (n) { return { row: n.row - base, len: n.len, note: n.note, instrument: n.instrument, cell: JSON.parse(JSON.stringify(n.cell)) }; }) };
      if (e.code === "KeyX") {
        this.edit();
        sel.slice().reverse().forEach(function (n) { C.deleteNote(self.song, self.ch, n); });
        this.sel = {};
        this.touched();
      }
      this.setStatus((e.code === "KeyX" ? "cut " : "copied ") + sel.length + " notes");
    } else if (mod && e.code === "KeyV") {
      this.paste(this.cursorRow);
    } else if (mod && e.code === "KeyD") {
      if (!sel.length) return;
      var from = sel[0].row, to = Math.max.apply(null, sel.map(function (n) { return n.row + n.len; }));
      var saved = this.clipboard;
      this.clipboard = { ch: this.ch, notes: sel.map(function (n) { return { row: n.row - from, len: n.len, note: n.note, instrument: n.instrument, cell: JSON.parse(JSON.stringify(n.cell)) }; }) };
      this.paste(to);
      this.clipboard = saved;
    } else if (e.code === "ArrowUp" || e.code === "ArrowDown") {
      var d = (e.code === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 12 : 1);
      if (sel.length) {
        this.edit();
        sel.forEach(function (n) {
          var c = C.getCell(self.song, self.ch, n.row);
          c.note = Math.max(LOW, Math.min(HIGH, c.note + d));
          if (c.slide !== undefined && c.slide !== null) c.slide = Math.max(LOW, Math.min(HIGH, c.slide + d));
        });
        this.touched();
        this.previewNote(sel[0].note + d, sel[0].instrument);
      } else {
        this.scrollY -= d * this.keyPx * 3;
        this.draw();
      }
    } else if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
      var step = (e.code === "ArrowRight" ? 1 : -1) * (e.shiftKey ? this.rowsPerBeat() : (this.snap || 1));
      if (sel.length) {
        var minRow = sel[0].row, maxEnd = Math.max.apply(null, sel.map(function (n) { return n.row + n.len; }));
        if (minRow + step < 0 || maxEnd + step > this.total()) return;
        this.edit();
        var moved = sel.map(function (n) { return { row: n.row + step, len: n.len, note: n.note, instrument: n.instrument, cell: JSON.parse(JSON.stringify(n.cell)) }; });
        sel.slice().reverse().forEach(function (n) { C.deleteNote(self.song, self.ch, n); });
        this.sel = {};
        moved.forEach(function (m) { C.writeNote(self.song, self.ch, m); self.sel[m.row] = true; });
        this.touched();
      } else {
        this.setCursor(this.cursorRow + step);
        this.revealRow(this.cursorRow);
        this.draw();
      }
    } else if (e.code === "BracketLeft") {
      this.octave = Math.max(0, this.octave - 1); this.setStatus("typing octave " + this.octave);
    } else if (e.code === "BracketRight") {
      this.octave = Math.min(7, this.octave + 1); this.setStatus("typing octave " + this.octave);
    } else if (e.code === "Escape") {
      this.sel = {};
      this.draw();
    } else if (KEY_NOTES[e.code] !== undefined && !mod && !e.altKey) {
      var note = this.octave * 12 + 12 + KEY_NOTES[e.code];
      if (note < LOW || note > HIGH) return;
      this.edit();
      var len = Math.max(1, Math.min(this.lastLen, this.total() - this.cursorRow));
      C.writeNote(this.song, this.ch, { row: this.cursorRow, len: len, note: note, instrument: this.instrumentIndex });
      this.sel = {};
      this.sel[this.cursorRow] = true;
      this.previewNote(note);
      this.cursorRow = Math.min(this.total() - 1, this.cursorRow + len);
      this.revealRow(this.cursorRow);
      this.touched();
    } else {
      handled = false;
    }
    if (handled) e.preventDefault();
  };

  ChipTracker.prototype.commonKey = function (e) {
    var mod = e.ctrlKey || e.metaKey;
    if (e.code === "Space") { e.preventDefault(); this.togglePlay(); return true; }
    if (e.code === "Enter" && !mod) { e.preventDefault(); this.play(this.cursorRow); return true; }
    if (mod && e.code === "KeyZ") { e.preventDefault(); if (e.shiftKey) this.redo(); else this.undo(); return true; }
    if (mod && e.code === "KeyY") { e.preventDefault(); this.redo(); return true; }
    if (mod && e.code === "KeyS") { e.preventDefault(); this.save(false); return true; }
    if (e.code === "Tab") {
      e.preventDefault();
      var chans = this.channels();
      var i = chans.indexOf(this.ch) + (e.shiftKey ? -1 : 1);
      this.selectChannel(chans[(i + chans.length) % chans.length]);
      return true;
    }
    return false;
  };

  ChipTracker.prototype.paste = function (at) {
    var C = this.C, self = this;
    if (!this.clipboard || !this.clipboard.notes.length) { this.setStatus("nothing to paste"); return; }
    this.edit();
    var total = this.total();
    this.sel = {};
    var count = 0;
    this.clipboard.notes.forEach(function (n) {
      var row = at + n.row;
      if (row >= total) return;
      var c = JSON.parse(JSON.stringify(n.cell));
      C.writeNote(self.song, self.ch, { row: row, len: Math.min(n.len, total - row), note: n.note, instrument: n.instrument, cell: c });
      self.sel[row] = true;
      count++;
    });
    var span = Math.max.apply(null, this.clipboard.notes.map(function (n) { return n.row + n.len; }));
    this.cursorRow = Math.min(total - 1, at + span);
    this.touched();
    this.setStatus("pasted " + count + " notes" + (this.clipboard.ch !== this.ch ? " from " + this.S.CHANNEL_LABELS[this.clipboard.ch] : ""));
  };


  ChipTracker.prototype.drawGrid = function () {
    var ui = this.ui, T = ui.THEME, S = this.S, C = this.C;
    var w = this.editorWrap.clientWidth || 600, h = this.editorWrap.clientHeight || 300;
    var ctx = ui.hidpi(this.grid, w, h);
    var R = this.R();
    var chans = this.channels();
    var order = Math.floor(this.cursorRow / R);
    var cursorIn = this.cursorRow % R;
    var visibleRows = Math.floor((h - T_HEAD_H) / T_ROW_H);
    var first = Math.max(0, Math.min(R - visibleRows, cursorIn - Math.floor(visibleRows / 2)));
    if (R <= visibleRows) first = 0;
    var colW = T_COL_W;
    var chIndex = chans.indexOf(this.ch);
    var visibleCols = Math.max(1, Math.floor((w - T_GUTTER) / colW));
    this.gridFirstCol = Math.max(0, Math.min(chans.length - visibleCols, (this.gridFirstCol || 0)));
    if (chIndex < this.gridFirstCol) this.gridFirstCol = chIndex;
    if (chIndex >= this.gridFirstCol + visibleCols) this.gridFirstCol = chIndex - visibleCols + 1;
    var fc = this.gridFirstCol;
    this.gridView = { first: first, fc: fc, colW: colW, order: order };
    var playOrder = this.playing && this.playRowNow !== undefined ? Math.floor(this.playRowNow / R) : -1;

    ctx.fillStyle = T.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.font = "13px " + T.mono;
    ctx.textBaseline = "middle";

    ctx.fillStyle = "#1c2227";
    ctx.fillRect(0, 0, w, T_HEAD_H);
    ctx.fillStyle = "rgba(255,255,255,.5)";
    ctx.font = "11px " + T.ui;
    ctx.fillText("step " + order, 4, T_HEAD_H / 2);
    var mute = this.effectiveMute();
    for (var ci = fc; ci < chans.length && ci < fc + visibleCols; ci++) {
      var x = T_GUTTER + (ci - fc) * colW;
      var ch = chans[ci];
      var p = this.song.order[order] ? this.song.order[order][ch] : 0;
      ctx.fillStyle = ch === this.ch ? "rgba(255,255,255,.12)" : "transparent";
      ctx.fillRect(x, 0, colW - 1, T_HEAD_H);
      ctx.fillStyle = mute[ch] ? "rgba(255,255,255,.3)" : (ch === this.ch ? "#fff" : "rgba(255,255,255,.7)");
      ctx.font = "12px " + T.ui;
      ctx.fillText(fitText(ctx, S.CHANNEL_LABELS[ch], colW - 42), x + 8, T_HEAD_H / 2);
      ctx.fillStyle = "hsla(" + patternHue(p) + ",55%,55%,.9)";
      ctx.font = "10px " + T.mono;
      ctx.fillText("P" + p, x + colW - 30, T_HEAD_H / 2);
    }
    ctx.font = "13px " + T.mono;

    var rpb = this.rowsPerBeat(), rbar = this.rowsPerBar();
    for (var i = 0; i < visibleRows && first + i < R; i++) {
      var row = first + i;
      var abs = order * R + row;
      var y = T_HEAD_H + i * T_ROW_H;
      ctx.fillStyle = row % rbar === 0 ? "#232a31" : (row % rpb === 0 ? "#1e2429" : T.bg);
      ctx.fillRect(0, y, w, T_ROW_H);
      if (playOrder === order && this.playRowNow === abs) {
        ctx.fillStyle = "hsla(160,60%,45%,.28)";
        ctx.fillRect(0, y, w, T_ROW_H);
      }
      ctx.fillStyle = row % rpb === 0 ? "rgba(255,255,255,.6)" : "rgba(255,255,255,.28)";
      ctx.fillText(String(row).padStart(2, "0"), 6, y + T_ROW_H / 2);
      for (ci = fc; ci < chans.length && ci < fc + visibleCols; ci++) {
        ch = chans[ci];
        x = T_GUTTER + (ci - fc) * colW;
        var cell = C.getCell(this.song, ch, abs);
        if (ch === this.ch && abs === this.cursorRow) {
          ctx.fillStyle = "rgba(90,160,255,.28)";
          ctx.fillRect(x, y, colW - 2, T_ROW_H);
          ctx.strokeStyle = "hsl(200,70%,60%)";
          ctx.strokeRect(x + 0.5, y + 0.5, colW - 3, T_ROW_H - 1);
        } else if (ch === this.ch && this.sel[abs]) {
          ctx.fillStyle = "rgba(255,255,255,.1)";
          ctx.fillRect(x, y, colW - 2, T_ROW_H);
        }
        var ty = y + T_ROW_H / 2;
        if (!cell) {
          ctx.fillStyle = "rgba(255,255,255,.14)";
          ctx.fillText("--- -- - ···", x + 8, ty);
          continue;
        }
        var noteTxt, noteCol;
        if (cell.note === S.NOTE_OFF) { noteTxt = "==="; noteCol = "hsl(35,90%,60%)"; }
        else if (cell.note === S.NOTE_CUT) { noteTxt = "^^^"; noteCol = "hsl(0,70%,62%)"; }
        else if (S.isNote(cell)) { noteTxt = S.noteName(cell.note); var inst = this.song.instruments[cell.instrument]; noteCol = inst ? inst.color : "#ddd"; }
        else { noteTxt = "..."; noteCol = "rgba(255,255,255,.3)"; }
        ctx.fillStyle = noteCol;
        ctx.fillText(noteTxt, x + 8, ty);
        ctx.fillStyle = "rgba(255,255,255,.5)";
        ctx.fillText(S.isNote(cell) ? String(cell.instrument).padStart(2, "0") : "--", x + 40, ty);
        var vol = cell.volume;
        ctx.fillStyle = vol !== null && vol !== undefined ? "hsl(160,60%,65%)" : "rgba(255,255,255,.14)";
        ctx.fillText(vol !== null && vol !== undefined ? vol.toString(16).toUpperCase() : "-", x + 62, ty);
        var fx = this.fxCode(cell);
        ctx.fillStyle = fx ? "hsl(45,90%,65%)" : "rgba(255,255,255,.14)";
        ctx.fillText(fx || "···", x + 76, ty);
      }
    }
    ctx.fillStyle = "rgba(255,255,255,.08)";
    for (ci = 0; ci <= visibleCols; ci++) ctx.fillRect(T_GUTTER + ci * colW - 1, 0, 1, h);
    ctx.textBaseline = "alphabetic";
  };

  ChipTracker.prototype.fxCode = function (c) {
    function hx(v) { return (v < 0 ? 0 : v).toString(16).toUpperCase().padStart(2, "0"); }
    if (c.arp !== undefined && c.arp !== null) return "0" + hx(c.arp).slice(1) + "·";
    if (c.slide !== undefined && c.slide !== null) return "Q" + hx(Math.abs(c.slide - (c.note || 0)));
    if (c.vibSpeed !== undefined && c.vibSpeed !== null) return "4" + (c.vibSpeed.toString(16) + (c.vibDepth || 0).toString(16)).toUpperCase();
    if (c.volSlide !== undefined && c.volSlide !== null) return "A" + hx(c.volSlide);
    if (c.fine !== undefined && c.fine !== null) return "P" + hx(c.fine + 128);
    if (c.pan !== undefined && c.pan !== null) return "8" + hx(c.pan + 64);
    if (c.duty !== undefined && c.duty !== null) return "V" + hx(c.duty);
    if (c.delay) return "G" + hx(c.delay);
    if (c.cut) return "S" + hx(c.cut);
    if (c.speed) return "F" + hx(c.speed);
    if (c.legato) return "L00";
    return "";
  };

  ChipTracker.prototype.bindGrid = function () {
    var self = this;
    this.grid.addEventListener("mousedown", function (e) {
      self.grid.focus();
      var r = self.grid.getBoundingClientRect();
      var x = e.clientX - r.left, y = e.clientY - r.top;
      var v = self.gridView;
      if (!v || y < T_HEAD_H) {
        if (v && x >= T_GUTTER) {
          var hc = v.fc + Math.floor((x - T_GUTTER) / v.colW);
          var hch = self.channels()[hc];
          if (hch) self.selectChannel(hch);
        }
        return;
      }
      var row = v.first + Math.floor((y - T_HEAD_H) / T_ROW_H);
      var ci = v.fc + Math.floor((x - T_GUTTER) / v.colW);
      var chans = self.channels();
      if (row < 0 || row >= self.R() || ci < 0 || ci >= chans.length) return;
      if (chans[ci] !== self.ch) self.selectChannel(chans[ci], true);
      self.sel = {};
      self.setCursor(v.order * self.R() + row);
    });
    this.grid.addEventListener("keydown", function (e) { self.onGridKey(e); });
    this.grid.addEventListener("wheel", function (e) {
      e.preventDefault();
      self.setCursor(self.cursorRow + (e.deltaY > 0 ? 1 : -1));
    }, { passive: false });
    this.grid.addEventListener("dblclick", function () { self.showSide("note"); });
  };

  ChipTracker.prototype.onGridKey = function (e) {
    var S = this.S, C = this.C, self = this;
    if (this.commonKey(e)) return;
    var mod = e.ctrlKey || e.metaKey;
    var handled = true;
    var total = this.total();
    var chans = this.channels();
    var put = function (cell) {
      self.edit();
      C.setCell(self.song, self.ch, self.cursorRow, cell);
      self.cursorRow = Math.min(total - 1, self.cursorRow + 1);
      self.touched();
    };
    if (e.code === "ArrowDown") this.setCursor(this.cursorRow + 1);
    else if (e.code === "ArrowUp") this.setCursor(this.cursorRow - 1);
    else if (e.code === "PageDown") this.setCursor(this.cursorRow + this.rowsPerBar());
    else if (e.code === "PageUp") this.setCursor(this.cursorRow - this.rowsPerBar());
    else if (e.code === "ArrowRight") { var i = chans.indexOf(this.ch); if (i < chans.length - 1) this.selectChannel(chans[i + 1], true); }
    else if (e.code === "ArrowLeft") { var j = chans.indexOf(this.ch); if (j > 0) this.selectChannel(chans[j - 1], true); }
    else if (e.code === "Delete" || e.code === "Backspace") put(null);
    else if (e.code === "Digit1" && !mod) put({ note: S.NOTE_OFF, instrument: 0, volume: null });
    else if (e.code === "Period") put({ note: S.NOTE_CUT, instrument: 0, volume: null });
    else if (e.code === "BracketLeft") { this.octave = Math.max(0, this.octave - 1); this.setStatus("typing octave " + this.octave); }
    else if (e.code === "BracketRight") { this.octave = Math.min(7, this.octave + 1); this.setStatus("typing octave " + this.octave); }
    else if (mod && e.code === "KeyC") {
      var cc = C.getCell(this.song, this.ch, this.cursorRow);
      this.cellClip = cc ? JSON.parse(JSON.stringify(cc)) : null;
      this.setStatus("copied the cell");
    } else if (mod && e.code === "KeyV") {
      if (this.cellClip !== undefined) put(this.cellClip ? JSON.parse(JSON.stringify(this.cellClip)) : null);
    } else if (KEY_NOTES[e.code] !== undefined && !mod && !e.altKey) {
      var note = this.octave * 12 + 12 + KEY_NOTES[e.code];
      if (note >= LOW && note <= HIGH) {
        var old = C.getCell(this.song, this.ch, this.cursorRow);
        var cell = old && S.isNote(old) ? JSON.parse(JSON.stringify(old)) : { volume: null };
        cell.note = note;
        cell.instrument = this.instrumentIndex;
        put(cell);
        this.previewNote(note);
      }
    } else handled = false;
    if (handled) { e.preventDefault(); this.draw(); }
  };


  ChipTracker.prototype.draw = function () {
    if (!this.root.isConnected || !this.editorWrap.clientWidth) return;
    this.drawSequencer();
    if (this.view === "roll") this.drawRoll();
    else this.drawGrid();
  };

  ChipTracker.prototype.updateClock = function (row) {
    var tl = this.timeline();
    row = Math.max(0, Math.min(tl.totalRows - 1, row));
    var secs = tl.rowStart[row] / 60;
    var rbar = this.rowsPerBar(), rpb = this.rowsPerBeat();
    var bar = Math.floor(row / rbar) + 1, beat = Math.floor((row % rbar) / rpb) + 1;
    var m = Math.floor(secs / 60), s = secs - m * 60;
    this.clock.textContent = String(bar).padStart(3, "0") + ":" + beat + "  " + m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
  };

  ChipTracker.prototype.updateStatusRight = function () {
    var tl = this.timeline();
    this.statusRight.textContent = this.C.formatTime(tl.totalFrames / 60) + " · " + Math.round(this.bpm()) + " BPM · " + this.channels().length + " channels";
  };

  ChipTracker.prototype.setStatus = function (text, bad, good) {
    this.status.textContent = text;
    this.status.classList.toggle("bad", !!bad);
    this.status.classList.toggle("good", !!good);
  };


  ChipTracker.prototype.previewNote = function (note, instIndex) {
    var inst = this.song.instruments[instIndex === undefined ? this.instrumentIndex : instIndex];
    if (!inst || this.playing) return;
    var S = this.S;
    var rate = this.ui.ChipAudio.sampleRate();
    var sfx = S.makeSfx({ channel: this.ch, note: note, frames: Math.max(10, this.song.framesPerRow * 3), instrument: inst });
    if (this.ch === "dpcm") { sfx.samples = this.song.samples; sfx.frames = 60; }
    if (inst.type === "sample" || inst.type === "opn") sfx.frames = Math.max(sfx.frames, 30);
    sfx.pcm = this.song.pcm || null;
    var mix = this.song.mix && this.song.mix[this.ch];
    if (mix && mix.pan) sfx.pan = mix.pan;
    this.ui.ChipAudio.play(S.renderSfx(sfx, rate, { song: this.song }));
  };

  ChipTracker.prototype.togglePlay = function () {
    if (this.playing) this.stop(false);
    else this.play(this.playRow >= 0 ? this.playRow : this.cursorRow);
  };

  ChipTracker.prototype.play = function (fromRow, quietRestart) {
    var self = this;
    fromRow = Math.max(0, Math.min(this.total() - 1, fromRow || 0));
    var ok = this.player.start(this.song, {
      startRow: fromRow, loop: this.loopPreview, mute: this.effectiveMute(),
      onEnd: function () { self.playing = false; self.playRow = -1; self.updatePlayButton(); self.draw(); }
    });
    if (!ok) { this.setStatus("this browser cannot play audio", true); return; }
    this.playing = true;
    this.playRowNow = fromRow;
    this.updatePlayButton();
    if (!quietRestart) this.setStatus("playing" + (this.loopPreview ? ", looping from step " + (this.song.loopPoint || 0) : ""));
    if (!this.raf) {
      var tick = function () {
        if (!self.playing) { self.raf = null; return; }
        var now = self.player.now();
        if (now && now.row !== self.playRowNow) {
          self.playRowNow = now.row;
          self.playRow = now.row;
          self.updateClock(now.row);
          if (self.follow) {
            if (self.view === "roll") {
              var g = self.rollGeometry();
              var x = now.row * self.rowPx;
              var vw = g.w - KEYS_W;
              if (x < self.scrollX || x > self.scrollX + vw * 0.85) self.scrollX = x - vw * 0.1;
            } else {
              self.cursorRow = now.row;
            }
            var sg = self.seqGeometry();
            var sx = (now.row / self.R()) * sg.stepW;
            if (sx < self.seqScrollX || sx > self.seqScrollX + (sg.w - SEQ_HEAD_W) * 0.9) self.seqScrollX = sx - 20;
          }
          self.draw();
        } else if (now) {
          self.drawSequencer();
        }
        if (self.mixerRows && now && now.levels) {
          var pch = self.player.channels;
          for (var ch in self.mixerRows) {
            var li = pch.indexOf(ch);
            self.mixerRows[ch].style.width = (li >= 0 ? Math.min(100, now.levels[li] * 220) : 0) + "%";
          }
          self.drawScope();
        }
        self.raf = requestAnimationFrame(tick);
      };
      this.raf = requestAnimationFrame(tick);
    }
  };

  ChipTracker.prototype.stop = function (rewind) {
    this.player.stop(true);
    this.playing = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
    if (rewind) { this.playRow = -1; this.updateClock(this.cursorRow); }
    this.updatePlayButton();
    if (this.mixerRows) for (var ch in this.mixerRows) this.mixerRows[ch].style.width = "0%";
    this.draw();
  };

  ChipTracker.prototype.updatePlayButton = function () {
    var i = this.playButton.querySelector("i");
    i.className = "fa fa-" + (this.playing ? "pause" : "play");
    this.playButton.classList.toggle("playing", !!this.playing);
  };


  ChipTracker.prototype.loadSong = function (song, keepName) {
    this.stop(true);
    this.restoredFrom = null;
    this.song = this.S.normalizeSong(JSON.parse(JSON.stringify(song)));
    if (!this.song.instruments.length) this.song.instruments = this.S.presetInstruments();
    this.instrumentIndex = 0;
    this.arpIndex = -1;
    this.ch = "pulse1";
    this.cursorRow = 0;
    this.playRow = -1;
    this.sel = {};
    this.scrollX = 0;
    this.scrollY = null;
    this.seqScrollX = 0;
    this.setSnap(this.snapMode || "1");
    this.lastLen = this.rowsPerBeat();
    if (this.song.compose) this.composeSettings = JSON.parse(JSON.stringify(this.song.compose.settings));
    if (!keepName || !this.nameInput.value) this.nameInput.value = this.song.name || "song";
    this.touched(false);
    this.refreshExplorer();
    this.showSide();
    this.updateClock(0);
    this.updateUndo();
  };

  ChipTracker.prototype.fileName = function () {
    return (this.nameInput.value || "song").toLowerCase().replace(/[^a-z0-9_]/g, "") || "song";
  };

  ChipTracker.prototype.fileMenu = function () {
    var self = this, ui = this.ui, S = this.S, IO = ui.ChipIO;
    ui.popupMenu(this.fileButton, [
      { icon: "save", label: "Save to project", hint: "Ctrl+S", action: function () { self.save(false); } },
      { icon: "copy", label: "Save as new music", action: function () { self.save(true); } },
      "-",
      { icon: "file", label: "New empty song", action: function () { self.newSong(); } },
      { icon: "trash-restore", label: "Bring back a deleted song…", action: function () { self.deletedMenu(); } },
      { icon: "compact-disc", label: "Load the demo tune", action: function () { self.guard("Load the demo tune anyway?", function () { self.edit(); self.loadSong(S.presetSong()); self.openedName = null; }); } },
      { icon: "bolt", label: "Metal and chip metal examples…", action: function () { self.examplesMenu(); } },
      { icon: "exchange-alt", label: "Port this song to another system…", action: function () { self.portMenu(); } },
      "-",
      { icon: "file-import", label: "Import FamiStudio text (.txt)…", action: function () {
        ui.ChipSave.pick(".txt,text/plain", true, function (text, file) {
          try {
            var proj = IO.famiTextToSongs(text);
            if (!proj.songs.length) throw new Error("no song found in that file");
            var pick = 0;
            if (proj.songs.length > 1) {
              var names = proj.songs.map(function (s, i) { return i + ": " + s.name; }).join("\n");
              var a = prompt("This file has " + proj.songs.length + " songs. Which one?\n" + names, "0");
              if (a === null) return;
              pick = Math.max(0, Math.min(proj.songs.length - 1, parseInt(a, 10) || 0));
            }
            self.edit();
            var song = IO.famiProjectSong(proj, pick);
            self.loadSong(song);
            self.openedName = null;
            self.setStatus("imported " + song.name + " from " + file.name + (proj.warnings.length ? " · " + proj.warnings[0] : ""), false, !proj.warnings.length);
          } catch (err) { self.setStatus("could not import: " + err.message, true); }
        });
      } },
      { icon: "file-import", label: "Import Furnace module (.fur)…", action: function () {
        ui.ChipSave.pick(".fur", false, function (buf, file) {
          root.ChipFur.readFur(buf, function (song, err) {
            if (!song) { self.setStatus("could not import: " + err, true); return; }
            var warnings = song.furWarnings || [];
            delete song.furWarnings;
            self.edit();
            self.loadSong(song);
            self.openedName = null;
            self.setStatus("imported " + song.name + " from " + file.name + (warnings.length ? " · " + warnings[0] + (warnings.length > 1 ? " (and " + (warnings.length - 1) + " more)" : "") : ""), false, !warnings.length);
            if (warnings.length > 1 && root.console) console.info("Furnace import:\n" + warnings.join("\n"));
          });
        });
      } },
      { icon: "file-import", label: "Import MIDI (.mid)…", action: function () {
        ui.ChipSave.pick(".mid,.midi,audio/midi", false, function (buf, file) {
          try {
            self.edit();
            var song = IO.midiToSong(buf, { name: file.name.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9_]/g, "") });
            self.loadSong(song);
            self.openedName = null;
            self.setStatus("imported " + file.name + ": the busiest parts went to the pulses and triangle, drums to noise", false, true);
          } catch (err) { self.setStatus("could not import: " + err.message, true); }
        });
      } },
      { icon: "file-code", label: "Open source (.json)…", action: function () {
        ui.ChipSave.pick(".json", true, function (text) {
          var r = S.fromJson(text);
          if (!r || r.type !== "song") { self.setStatus("that is not a Music Studio file", true); return; }
          self.edit();
          self.loadSong(r.data);
          self.openedName = null;
        });
      } },
      "-",
      { icon: "download", label: "Download .wav", action: function () {
        self.renderAll(function (samples, rate) { ui.ChipSave.download(S.encodeWav(samples, rate), self.fileName() + ".wav", "audio/wav"); });
      } },
      { icon: "download", label: "Download MIDI (.mid)", action: function () {
        ui.ChipSave.download(IO.songToMidi(self.song), self.fileName() + ".mid", "audio/midi");
      } },
      { icon: "download", label: "Download FamiStudio text (.txt)", action: function () {
        ui.ChipSave.download(IO.songToFamiText(self.song), self.fileName() + ".famistudio.txt", "text/plain");
        self.setStatus("in FamiStudio: File › Import, and pick this file");
      } },
      { icon: "download", label: "Download Furnace module (.fur)", action: function () {
        var bytes = root.ChipFur.songToFur(self.song);
        var warnings = bytes.warnings || [];
        var name = self.fileName() + ".fur";
        var save = function (data) { ui.ChipSave.download(data, name, "application/octet-stream"); };
        if (typeof CompressionStream !== "undefined") {
          new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer()
            .then(function (ab) { save(new Uint8Array(ab)); }, function () { save(bytes); });
        } else save(bytes);
        self.setStatus("in Furnace: File › Open, and pick this file" + (warnings.length ? " · " + warnings[0] : ""), false, !warnings.length);
      } },
      { icon: "download", label: "Download source (.json)", action: function () {
        ui.ChipSave.download(S.songToJson(self.song), self.fileName() + ".chipsong.json", "application/json");
      } }
    ]);
  };

  var METAL_EXAMPLES = [
    { name: "blast_processing", title: "Blast Processing (Genesis thrash)", style: "thrash", system: "genesis", seconds: 120, seeds: { form: 101, riffs: 7, lead: 23, drums: 5, bass: 3 } },
    { name: "cartridge_of_doom", title: "Cartridge of Doom (SNES doom, with echo)", style: "doom", system: "snes", seconds: 150, seeds: { form: 3, riffs: 11, lead: 42, drums: 8, bass: 1 } },
    { name: "iron_famicom", title: "Iron Famicom (NES + EPSM heavy metal)", style: "heavy", system: "epsm", seconds: 120, seeds: { form: 5, riffs: 19, lead: 7, drums: 2, bass: 9 } },
    { name: "eight_bit_warpath", title: "Eight-Bit Warpath (NES speed metal)", style: "speed", system: "nes", seconds: 90, seeds: { form: 8, riffs: 4, lead: 31, drums: 6, bass: 2 } },
    { name: "boss_rush_overdrive", title: "Boss Rush Overdrive (hybrid NES + Genesis + SNES)", style: "boss", system: "hybrid", seconds: 150, seeds: { form: 13, riffs: 27, lead: 3, drums: 17, bass: 5 } },
    { name: "hucard_hellfire", title: "HuCard Hellfire (PC Engine death metal)", style: "death", system: "pce", seconds: 90, seeds: { form: 2, riffs: 33, lead: 12, drums: 9, bass: 4 } },
    { name: "pocket_shred", title: "Pocket Shred (Game Boy power metal)", style: "speed", system: "gb", seconds: 90, seeds: { form: 21, riffs: 2, lead: 16, drums: 3, bass: 8 } },
    { name: "paulas_revenge", title: "Paula's Revenge (Amiga djent)", style: "djent", system: "amiga", seconds: 120, seeds: { form: 6, riffs: 14, lead: 5, drums: 12, bass: 7 } },
    { name: "symphony_of_steel", title: "Symphony of Steel (SNES symphonic metal)", style: "symphonic", system: "snes", seconds: 150, seeds: { form: 9, riffs: 3, lead: 28, drums: 11, bass: 6 } },
    { name: "final_cartridge_showdown", title: "Final Cartridge Showdown (chip metal boss mode, hybrid)", style: "bossmode", system: "hybrid", seconds: 150, seeds: { form: 41, riffs: 5, lead: 19, drums: 23, bass: 2 } },
    { name: "pixel_riot", title: "Pixel Riot (chip nu metal, Genesis)", style: "numetal", system: "genesis", seconds: 120, seeds: { form: 12, riffs: 44, lead: 8, drums: 3, bass: 10 } },
    { name: "metal_chipper_anthem", title: "Metal Chipper Anthem (8-bit heavy fusion, NES + EPSM)", style: "metalchipper", system: "epsm", seconds: 150, seeds: { form: 7, riffs: 21, lead: 36, drums: 14, bass: 4 } },
    { name: "quest_of_eight_bits", title: "Quest of Eight Bits (chip metal RPG adventure, SNES)", style: "rpgquest", system: "snes", seconds: 180, seeds: { form: 15, riffs: 9, lead: 12, drums: 30, bass: 11 } },
    { name: "turbo_action_loop", title: "Turbo Action Loop (8-bit action, NES)", style: "action8", system: "nes", seconds: 90, seeds: { form: 3, riffs: 27, lead: 6, drums: 2, bass: 8 } },
    { name: "hard_boss_pocket", title: "Hard Boss Pocket (chip metal boss mode, Game Boy)", style: "bossmode", system: "gb", seconds: 90, seeds: { form: 18, riffs: 13, lead: 25, drums: 9, bass: 3 } },
    { name: "nu_metal_hucard", title: "Nu Metal HuCard (chip nu metal, PC Engine)", style: "numetal", system: "pce", seconds: 120, seeds: { form: 22, riffs: 7, lead: 3, drums: 16, bass: 5 } },
    { name: "chipper_on_paula", title: "Chipper on Paula (8-bit heavy fusion, Amiga)", style: "metalchipper", system: "amiga", seconds: 120, seeds: { form: 4, riffs: 38, lead: 21, drums: 7, bass: 12 } },
    { name: "overworld_overdrive", title: "Overworld Overdrive (chip metal RPG adventure, hybrid)", style: "rpgquest", system: "hybrid", seconds: 180, seeds: { form: 26, riffs: 17, lead: 40, drums: 5, bass: 9 } },
    { name: "action_blast_processing", title: "Action Blast Processing (8-bit action, Genesis)", style: "action8", system: "genesis", seconds: 90, seeds: { form: 33, riffs: 4, lead: 11, drums: 20, bass: 6 } },
    { name: "godslayer_nes", title: "Godslayer (the true final boss, NES)", style: "godslayer", system: "nes", seconds: 150, seeds: { form: 5, riffs: 8, lead: 13, drums: 21, bass: 34 } },
    { name: "godslayer_ascended", title: "Godslayer Ascended (the true final boss, hybrid)", style: "godslayer", system: "hybrid", seconds: 180, seeds: { form: 9, riffs: 27, lead: 3, drums: 12, bass: 44 } },
    { name: "hero_of_the_cartridge", title: "Hero of the Cartridge (power anthem, NES)", style: "powerhero", system: "nes", seconds: 120, seeds: { form: 14, riffs: 6, lead: 29, drums: 8, bass: 3 } },
    { name: "castle_of_bits", title: "Castle of Bits (dark castle, Genesis)", style: "darkcastle", system: "genesis", seconds: 120, seeds: { form: 2, riffs: 19, lead: 7, drums: 31, bass: 12 } },
    { name: "any_percent", title: "Any Percent (speedrun, Game Boy)", style: "speedrun", system: "gb", seconds: 90, seeds: { form: 11, riffs: 2, lead: 17, drums: 5, bass: 9 } }
  ];

  ChipTracker.prototype.examplesMenu = function () {
    var self = this, M = root.ChipMetal;
    this.ui.popupMenu(this.fileButton, METAL_EXAMPLES.map(function (ex) {
      return { icon: "bolt", label: ex.title, action: function () { self.guard("Load this example anyway?", function () {
        var st = M.defaultSettings();
        st.style = ex.style; st.system = ex.system; st.seconds = ex.seconds; st.seeds = JSON.parse(JSON.stringify(ex.seeds));
        self.edit();
        var song = M.compose(st);
        song.name = ex.name;
        self.metalSettings = st;
        self.loadSong(song);
        self.nameInput.value = ex.name;
        self.openedName = null;
        self.composeMode = M.STYLES[ex.style].chip ? "fusion" : "metal";
        self.composeStyle = "metal:" + ex.style;
        self.setStatus("example: " + ex.title + " · " + self.C.formatTime(song.compose.summary.seconds) + ", " + song.compose.summary.bpm + " BPM. Space plays it; Save to project keeps it", false, true);
      }); } };
    }));
  };

  ChipTracker.prototype.deletedMenu = function () {
    var self = this, list = this.ui.ChipSave.deletedSources(this.app, "song");
    if (!list.length) {
      this.setStatus("no deleted songs are kept in this project", false);
      return;
    }
    this.ui.popupMenu(this.fileButton, list.map(function (d) {
      return { icon: "trash-restore", label: d.name, action: function () {
        self.ui.ChipSave.loadSourceFile(self.app, d.asset, function (res) {
          if (!res || res.type !== "song" || !res.data) { self.setStatus("could not read " + d.asset, true); return; }
          self.guard("Bring back \u201c" + d.name + "\u201d anyway?", function () {
            self.edit();
            self.loadSong(res.data);
            self.nameInput.value = self.ui.freeName(self.app, "music", d.name);
            self.openedName = null;
            self.restoredFrom = d.asset;
            self.setStatus("brought back " + d.name + ": Save to project puts it in the music again", false, true);
          });
        });
      } };
    }));
  };

  ChipTracker.prototype.portMenu = function () {
    var self = this, M = root.ChipMetal;
    this.ui.popupMenu(this.fileButton, ["genesis", "snes", "epsm", "hybrid", "pce", "gb", "amiga"].map(function (k) {
      return { icon: "exchange-alt", label: M.SYSTEMS[k].label, action: function () {
        try {
          self.edit();
          var song = M.port(self.song, k);
          self.loadSong(song, true);
          self.setStatus("ported to the " + M.SYSTEMS[k].label + ": every part moved to that system's channels with instruments that suit it. Undo brings the original back", false, true);
        } catch (e) { self.setStatus("could not port: " + e.message, true); }
      } };
    }));
  };

  ChipTracker.prototype.renderRate = function () {
    var seconds = this.timeline().totalFrames / 60;
    var stereo = this.S.songIsStereo(this.song);
    if (seconds > (stereo ? 180 : 300)) return 22050;
    if (seconds > 60) return 32000;
    return 44100;
  };

  ChipTracker.prototype.renderAll = function (done) {
    var self = this, rate = this.renderRate();
    if (this.rendering) {
      this.rendering.cancel();
      var was = this.renderingDone;
      this.rendering = null; this.renderingDone = null;
      if (was) was(null, rate);
    }
    this.renderingDone = done;
    this.rendering = this.S.renderSongAsync(this.song, rate, function (p) {
      if (p < 1) self.setStatus("rendering " + Math.round(p * 100) + "%");
      if (self.saveProgress) self.saveProgress(p);
    }, function (samples) {
      self.rendering = null;
      self.renderingDone = null;
      done(samples, rate);
    });
  };

  ChipTracker.prototype.save = function (asNew, done) {
    var self = this;
    if (!this.app || !this.app.project) {
      this.setStatus("open a project first", true);
      if (done) done(false);
      return;
    }
    if (this.saving) { (this.saveWaiters = this.saveWaiters || []).push(done); return; }
    var finished = function (ok, why) {
      self.saving = false;
      self.saveButton.disabled = false;
      var waiting = self.saveWaiters || [];
      self.saveWaiters = [];
      if (done) done(ok, why);
      waiting.forEach(function (d) { if (d) d(ok, why); });
    };
    this.saving = true;
    this.saveButton.disabled = true;
    try {
      var wanted = this.fileName();
      var overwrite = !asNew && this.openedName === wanted;
      var name = overwrite ? wanted : this.ui.freeName(this.app, "music", wanted);
      this.song.name = name;
      this.nameInput.value = name;
      var lang = this.app.project ? String(this.app.project.language || "") : "";
      var song = this.song;
      var restoredFrom = this.restoredFrom;
      var clearName = function (next) {
        if (overwrite) { next(); return; }
        self.ui.ChipSave.setAsideSource(self.app, "song", name, "old", function () { next(); });
      };
      clearName(function () { self.renderAll(function (samples, rate) {
        if (!samples) { self.setStatus("the save was stopped by another render: save again", true); finished(false, "stopped by another render"); return; }
        self.setStatus("saving " + name + ".wav ...");
        try {
          self.ui.ChipSave.write(self.app, "music", name, samples, rate, "hsl(200,80%,60%)", function (msg) {
            if (msg && msg.name === "error") {
              self.setStatus("could not save: " + msg.error, true);
              finished(false, msg.error);
              return;
            }
            try {
              self.openedName = name;
              self.ui.ChipSave.writeSource(self.app, "song", name, self.S.songToJson(song), function () {
                if (restoredFrom && self.restoredFrom === restoredFrom) {
                  self.restoredFrom = null;
                  self.ui.ChipSave.deleteAsset(self.app, restoredFrom);
                }
              });
              if (song === self.song) self.markClean();
              var call = /tiberscript/i.test(lang) ? "tune(\"" + name + "\")" : "audio.playMusic(\"" + name + "\", 1, true)";
              self.setStatus((overwrite ? "updated " : "saved as ") + name + " · play it with " + call, false, true);
            } catch (e) { }
            finished(true);
          }, overwrite);
        } catch (e) {
          self.setStatus("could not save: " + (e && e.message || e), true);
          finished(false, String(e && e.message || e));
        }
      }); });
    } catch (e) {
      this.setStatus("could not save: " + (e && e.message || e), true);
      finished(false, String(e && e.message || e));
    }
  };

  ChipTracker.prototype.openSaved = function (name) {
    var self = this;
    if (name === this.openedName && !this.hasUnsavedWork()) return;
    var token = this.openToken = (this.openToken || 0) + 1;
    this.setStatus("opening " + name + " ...");
    this.ui.ChipSave.loadSource(this.app, "song", name, function (res) {
      if (token !== self.openToken) return;
      if (!res || res.type !== "song" || !res.data) {
        self.setStatus("\u201c" + name + "\u201d was not made in the Music Studio (or was made before it kept sources), so there is nothing here to edit. It still plays from the list");
        return;
      }
      self.guard("Open \u201c" + name + "\u201d anyway?", function () {
        self.edit();
        self.loadSong(res.data);
        self.nameInput.value = name;
        self.openedName = name;
        self.markClean();
        self.setStatus("opened " + name + ": Save updates it in place");
      });
    });
  };

  root.ChipTracker = ChipTracker;
})(typeof window !== "undefined" ? window : globalThis);

