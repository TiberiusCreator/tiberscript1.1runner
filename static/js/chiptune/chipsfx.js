(function (root) {
  "use strict";

  var ICONS = {
    coin: "coins", jump: "arrow-up", laser: "bolt", shoot: "crosshairs", hit: "fist-raised",
    hurt: "heart-broken", explosion: "fire", bomb: "bomb", powerup: "star", pickup: "gem",
    select: "check", blip: "dot-circle", menumove: "arrows-alt-v", menuback: "undo", error: "times-circle",
    textblip: "comment-dots", death: "skull", gameover: "skull-crossbones", magic: "magic", heal: "heart",
    teleport: "random", levelup: "level-up-alt", oneup: "plus-circle", charge: "battery-half", alarm: "bell",
    footstep: "shoe-prints", dash: "wind", whoosh: "wind", door: "door-open", bounce: "basketball-ball",
    spring: "compress-arrows-alt", splash: "tint", thunder: "bolt", engine: "car", robot: "robot",
    fmbell: "bell", wobble: "water", fmlaser: "bolt", fmcoin: "coins", fmexplosion: "fire", fmpower: "guitar", snesmagic: "hat-wizard",
    swordslash: "khanda", guitarsting: "guitar", orchhit: "drum", pcebell: "bell", gbcoin: "coins",
    fire: "fire-alt", freeze: "snowflake", electric: "bolt", poison: "flask", wind: "wind", quake: "house-damage", rain: "cloud-rain", shield: "shield-alt",
    punch: "fist-raised", crit: "star-of-life", ricochet: "exchange-alt", reload: "redo", shotgun: "crosshairs", machinegun: "ellipsis-h", missile: "space-shuttle", rocket: "rocket",
    chirp: "dove", ghost: "ghost", roar: "dragon", squish: "tint", heartbeat: "heartbeat",
    shockwave: "bullseye", phaseshift: "adjust", darkcharge: "moon", meteor: "meteor", bossdeath: "skull", rebirth: "redo-alt", notify: "bell", countdown: "stopwatch", fanfare: "trophy", sonar: "broadcast-tower", tick: "clock", typewriter: "keyboard", lock: "lock", glass: "glass-martini", portal: "circle-notch"
  };

  var LAYER_COLORS = ["hsl(160,55%,55%)", "hsl(35,90%,60%)", "hsl(200,70%,60%)", "hsl(280,60%,70%)"];

  function channelOptions() {
    var S = root.ChipSynth, out = [];
    S.BASE_CHANNELS.forEach(function (c) { out.push({ value: c.id, label: c.label }); });
    S.EXPANSION_ORDER.forEach(function (x) {
      var seen = {};
      S.EXPANSIONS[x].channels.forEach(function (c) {
        var key = c.kind === "rhythm" ? c.id : c.kind;
        if (x === "ym2612" && c.id === "ym6") key = "dac";
        if (x === "pce" && (c.id === "pce5")) key = "noise";
        if (seen[key]) return;
        seen[key] = true;
        out.push({ value: c.id, label: c.label.replace(/ 1$/, "") });
      });
    });
    return out;
  }

  function typeForChannel(ch) {
    return root.Chip16 ? root.Chip16.typeForChannel(ch) : "2a03";
  }

  function ChipSFX(app, container) {
    this.app = app;
    this.container = container;
    this.synth = root.ChipSynth;
    this.ui = root.ChipUI;
    this.ui.ChipAudio.register(this);
    this.compose = root.ChipCompose;

    this.sfx = this.synth.presetSfx()[0];
    this.layer = 0;
    this.undoStack = [];
    this.redoStack = [];
    this.variants = [];
    this.autoplay = true;
    this.loopAudition = false;
    this.openedName = null;
    this.category = null;
    this.era = "8";
    this.creativity = 30;

    this.build();
    this.load(this.sfx, true);
    this.freshName();
    this.markCleanOnly();
    this.ui.StudioGuard.register(this);
    this.offerDraft();
  }

  ChipSFX.prototype.freshName = function () {
    var self = this, give = function () { self.autoName = self.nameInput.value = self.ui.freeName(self.app, "sounds", "sound"); };
    give();
    [1500, 4000].forEach(function (ms) {
      setTimeout(function () { if (self.openedName === null && self.nameInput.value === self.autoName && document.activeElement !== self.nameInput) give(); }, ms);
    });
  };


  ChipSFX.prototype.markClean = function () {
    this.cleanJson = JSON.stringify(this.sfx);
    this.ui.Drafts.clear("sfx", this.app);
    this.updateDirty();
  };
  ChipSFX.prototype.hasUnsavedWork = function () { return JSON.stringify(this.sfx) !== this.cleanJson; };
  ChipSFX.prototype.unsavedLabel = function () { return "The sound \u201c" + (this.nameInput.value || "sound") + "\u201d"; };
  ChipSFX.prototype.discardDraft = function () { clearTimeout(this.draftTimer); this.ui.Drafts.clear("sfx", this.app); };
  ChipSFX.prototype.flushDraft = function () {
    clearTimeout(this.draftTimer);
    if (this.app && this.app.project && this.hasUnsavedWork()) this.ui.Drafts.save("sfx", this.app, { time: Date.now(), name: this.nameInput.value, opened: this.openedName, sfx: this.sfx });
  };
  ChipSFX.prototype.updateDirty = function () {
    if (this.saveButton) this.saveButton.classList.toggle("primary", this.hasUnsavedWork());
    if (this.dirtyDot) this.dirtyDot.style.display = this.hasUnsavedWork() ? "" : "none";
  };
  ChipSFX.prototype.keepDraft = function () {
    var self = this;
    clearTimeout(this.draftTimer);
    this.draftTimer = setTimeout(function () {
      self.updateDirty();
      if (!self.app || !self.app.project) return;
      if (self.hasUnsavedWork()) self.ui.Drafts.save("sfx", self.app, { time: Date.now(), name: self.nameInput.value, opened: self.openedName, sfx: self.sfx });
      else self.ui.Drafts.clear("sfx", self.app);
    }, 600);
  };
  ChipSFX.prototype.guard = function (what, proceed) {
    var self = this;
    if (!this.hasUnsavedWork()) { proceed(); return; }
    this.ui.choice("Unsaved sound", "The sound \u201c" + (this.nameInput.value || "sound") + "\u201d has changes that are not saved. " + what,
      [{ label: "Save and continue", icon: "save", primary: true, wait: true, busyText: "saving...", action: function (finish) { self.save(false, function (ok, why) { if (ok === false) { finish(false, "Could not save" + (why ? ": " + why : "") + ". Try again, or choose Don't save."); return; } finish(true); proceed(); }); } },
       { label: "Don't save", icon: "times", danger: true, action: function () { self.discardDraft(); proceed(); } },
       { label: "Cancel" }]);
  };
  ChipSFX.prototype.projectOpened = function () {
    this.stop();
    this.undoStack = []; this.redoStack = []; this.updateUndo();
    this.variants = []; this.refreshHistory(0);
    if (this.pickBox) this.pickBox.textContent = "";
    this.openedName = null;
    this.load(this.synth.presetSfx()[0]);
    this.freshName();
    this.markCleanOnly();
    this.offerDraft();
  };
  ChipSFX.prototype.markCleanOnly = function () { this.cleanJson = JSON.stringify(this.sfx); this.updateDirty(); };
  ChipSFX.prototype.offerDraft = function () {
    var self = this, ui = this.ui, el = ui.el;
    if (this.draftBanner) { this.draftBanner.remove(); this.draftBanner = null; }
    var d = ui.Drafts.load("sfx", this.app);
    if (!d || !d.sfx) return;
    var b = el("div", "chip-draft-banner");
    b.appendChild(ui.icon("life-ring"));
    b.appendChild(el("span", null, "Unsaved sound \u201c" + (d.name || "sound") + "\u201d from " + ui.timeAgo(d.time) + " was kept for you."));
    b.appendChild(ui.button("Restore it", "primary", function () {
      b.remove(); self.draftBanner = null;
      self.snapshot();
      self.load(d.sfx);
      self.nameInput.value = d.name || "sound";
      self.openedName = d.opened || null;
      self.afterChange("restored the unsaved sound: Save keeps it for good");
    }, { icon: "undo" }));
    b.appendChild(ui.button("Discard", "", function () {
      ui.choice("Discard the unsaved sound?", "\u201c" + (d.name || "sound") + "\u201d will be gone for good.",
        [{ label: "Discard", danger: true, action: function () { b.remove(); self.draftBanner = null; ui.Drafts.clear("sfx", self.app); } }, { label: "Keep it" }]);
    }, { icon: "trash" }));
    this.draftBanner = b;
    this.root.insertBefore(b, this.root.children[1] || null);
  };
  ChipSFX.prototype.newSound = function () {
    var self = this;
    this.guard("Start a new sound anyway?", function () {
      self.snapshot();
      self.blank("a new sound: generate one, describe one, or build it by hand");
    });
  };
  ChipSFX.prototype.blank = function (status) {
    this.openedName = null;
    this.load(this.synth.makeSfx({ name: "sound", channel: "pulse1", note: 72, frames: 20, instrument: this.synth.makeInstrument("sound", { volume: [15, 14, 12, 10, 8, 6, 4, 2, 0] }) }));
    this.nameInput.value = this.suggestName("sound");
    this.markCleanOnly();
    this.afterChange(status);
  };
  ChipSFX.prototype.closeOpened = function (name, why, picked) {
    if (name !== null && name !== this.openedName) return;
    if (this.openedName === null && !this.hasUnsavedWork() && why === "uploaded") {
      this.setStatus("\u201c" + picked + "\u201d is an uploaded file: it plays from the list, and there is nothing of it to edit here");
      return;
    }
    if (this.hasUnsavedWork()) {
      if (why === "deleted") { this.openedName = null; this.setStatus("\u201c" + name + "\u201d was deleted from the list; your changes are still here, and Save makes it again"); }
      else this.setStatus("\u201c" + picked + "\u201d is an uploaded file and plays from the list; your unsaved sound stays open here");
      return;
    }
    this.blank(why === "deleted" ? "\u201c" + name + "\u201d was deleted. File, then Bring back a deleted sound, restores it" : "\u201c" + picked + "\u201d is an uploaded file: it plays from the list, and there is nothing of it to edit here");
  };


  ChipSFX.prototype.build = function () {
    var ui = this.ui, el = ui.el, self = this;
    this.root = el("div", "chip-panel chip-sfx");

    var bar = el("div", "chip-topbar");
    var badge = el("div", "chip-badge");
    badge.appendChild(ui.icon("volume-up"));
    badge.appendChild(el("span", null, "Sound Studio"));
    this.eraBadge = el("small", null, "NES");
    badge.appendChild(this.eraBadge);
    bar.appendChild(badge);

    this.playButton = ui.barButton("play", "Play (Space)", function () { self.play(); });
    bar.appendChild(this.playButton);
    bar.appendChild(ui.barButton("stop", "Stop", function () { self.stop(); }, "plain"));
    this.loopButton = ui.barButton("redo-alt", "Loop the sound while you edit", function () {
      self.loopAudition = !self.loopAudition;
      self.loopButton.classList.toggle("on", self.loopAudition);
      if (self.loopAudition) self.play(); else self.stop();
    }, "toggle");
    bar.appendChild(this.loopButton);
    this.autoButton = ui.barButton("headphones", "Play every change as you make it", function () {
      self.autoplay = !self.autoplay;
      self.autoButton.classList.toggle("on", self.autoplay);
    }, "toggle on");
    bar.appendChild(this.autoButton);
    bar.appendChild(el("div", "chip-sep"));
    this.undoButton = ui.barButton("undo", "Undo (Ctrl+Z)", function () { self.undo(); }, "plain");
    this.redoButton = ui.barButton("redo", "Redo (Ctrl+Y)", function () { self.redo(); }, "plain");
    bar.appendChild(this.undoButton);
    bar.appendChild(this.redoButton);
    bar.appendChild(el("div", "chip-sep"));

    this.nameInput = ui.textInput("coin", null, "name");
    this.nameInput.title = "the name the game plays it by";
    bar.appendChild(this.nameInput);
    this.dirtyDot = el("span", "chip-dirty-dot");
    this.dirtyDot.title = "not saved yet";
    this.dirtyDot.style.display = "none";
    bar.appendChild(this.dirtyDot);
    bar.appendChild(el("div", "chip-spacer"));
    this.fileButton = ui.button("File", "", function () { self.fileMenu(); }, { icon: "folder-open" });
    bar.appendChild(this.fileButton);
    this.saveButton = ui.button("Save to project", "save", function () { self.save(false); }, { icon: "save", title: "writes sounds/<name>.wav and its editable source" });
    bar.appendChild(this.saveButton);
    this.root.appendChild(bar);

    var main = el("div", "chip-main");
    main.appendChild(this.buildLeft());
    main.appendChild(this.buildCenter());
    main.appendChild(this.buildRight());
    this.root.appendChild(main);

    var status = el("div", "chip-statusbar");
    this.status = el("span", "chip-status", "");
    status.appendChild(this.status);
    this.statusRight = el("span", "chip-status-right", "");
    status.appendChild(this.statusRight);
    this.root.appendChild(status);

    this.container.appendChild(this.root);

    this.root.tabIndex = 0;
    this.root.addEventListener("keydown", function (e) { self.onKey(e); });
    this.root.addEventListener("mousedown", function (e) {
      if (e.target === self.root || e.target.tagName === "CANVAS") self.root.focus();
    });
    window.addEventListener("resize", function () { self.redraw(); });
    this.watchSize();
  };

  ChipSFX.prototype.watchSize = function () {
    var self = this;
    if (window.ResizeObserver) {
      new ResizeObserver(function () { self.redraw(); }).observe(this.root);
    }
  };

  ChipSFX.prototype.buildLeft = function () {
    var ui = this.ui, el = ui.el, self = this, C = this.compose;
    var left = el("div", "chip-sfx-left");

    var SND = root.ChipSound;

    if (SND) {
      var desc = ui.section("Describe any sound", { icon: "comment-dots" });
      this.describeInput = ui.textInput("", null, "chip-describe-text");
      this.describeInput.placeholder = "a big deep laser with echo";
      this.describeInput.title = "a thing (coin, laser, ghost, rain...) and how it should be (big, tiny, long, rising, echo, noisy, scary, 16-bit, 3 times...)";
      this.describeInput.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); self.describe(); } });
      desc.body.appendChild(this.describeInput);
      var drow = el("div", "chip-grid2");
      drow.appendChild(ui.button("Make it", "primary", function () { self.describe(); }, { icon: "magic", title: "a sound from the words (Enter)" }));
      drow.appendChild(ui.button("6 like it", "", function () { self.describe(6); }, { icon: "th", title: "six takes on the same words to pick from" }));
      desc.body.appendChild(drow);
      this.understoodBox = el("div", "chip-understood");
      desc.body.appendChild(this.understoodBox);
      this.understoodBox.appendChild(ui.hint("Try: tiny happy coin, scary ghost that fades slowly, 16-bit explosion, rising magic spell with echo, gritty robot, machine gun 3 times, a 2 second wind."));
      left.appendChild(desc.root);

      var eraSec = ui.section("Era", { icon: "microchip" });
      this.eraSeg = ui.segmented([
        { value: "8", label: "8-bit", title: "the NES's own channels (and the Game Boy's)" },
        { value: "hybrid", label: "8 + 16-bit", title: "the NES sound with a 16-bit layer under it" },
        { value: "16", label: "16-bit", title: "Genesis FM and PSG, SNES samples and echo" }
      ], this.era, function (v) { self.setEra(v); });
      this.eraSeg.root.classList.add("wide");
      eraSec.body.appendChild(this.eraSeg.root);
      eraSec.body.appendChild(ui.hint("Everything you make here is made for this era. Switching moves the sound you have too (Undo takes it back)."));
      left.appendChild(eraSec.root);
    }

    var gen = ui.section("Generate", { icon: "magic" });
    if (SND) {
      var cre = ui.slider(this.creativity, 0, 100, function (v) { self.creativity = v; }, function (v) { return v + "%"; });
      var cf = ui.labelled("creativity", cre.root, "wide");
      cf.title = "how much extra a new sound gets: an echo, a sub under it, a sparkle over it, a click in front, a wobble";
      gen.body.appendChild(cf);
    }
    this.genButtons = {};
    C.SFX_GROUPS.forEach(function (g) {
      var sec = ui.section(g.label, { collapsible: true, open: g.label !== "Expansion chips" });
      sec.root.classList.add("chip-subsection");
      var list = el("div", "chip-gen-list");
      g.items.forEach(function (cat) {
        var b = el("div", "chip-gen");
        b.appendChild(ui.icon(ICONS[cat] || "music"));
        b.appendChild(el("span", null, C.SFX_LABELS[cat] || cat));
        b.title = "a new " + (C.SFX_LABELS[cat] || cat) + " every click";
        b.addEventListener("click", function () { self.generate(cat); });
        self.genButtons[cat] = b;
        list.appendChild(b);
      });
      sec.body.appendChild(list);
      gen.body.appendChild(sec.root);
    });
    var srow = el("div", "chip-grid2");
    srow.appendChild(ui.button("Surprise me", "primary", function () {
      var all = C.SFX_ORDER;
      self.generate(all[Math.floor(Math.random() * all.length)]);
    }, { icon: "dice" }));
    if (SND) srow.appendChild(ui.button("6 more like this", "", function () { self.moreLike(); }, { icon: "th", title: "six new takes on the last recipe, in this era, to pick from" }));
    gen.body.appendChild(srow);
    this.pickBox = el("div", "chip-history chip-pick");
    gen.body.appendChild(this.pickBox);
    left.appendChild(gen.root);

    var shape = ui.section("Reshape", { icon: "sliders-h" });
    this.mutateAmount = 35;
    var strength = ui.slider(35, 5, 100, function (v) { self.mutateAmount = v; }, function (v) { return v + "%"; });
    shape.body.appendChild(ui.labelled("mutate", strength.root, "wide"));
    var g1 = el("div", "chip-grid3");
    g1.appendChild(ui.button("Mutate", "blue", function () { self.apply(function (s) { return C.mutateSfx(s, undefined, self.mutateAmount / 100); }, "mutated"); }, { icon: "random" }));
    g1.appendChild(ui.button("Longer", "", function () { self.apply(function (s) { return C.stretchSfx(s, 1.25); }, "longer"); }, { icon: "expand-alt" }));
    g1.appendChild(ui.button("Shorter", "", function () { self.apply(function (s) { return C.stretchSfx(s, 0.8); }, "shorter"); }, { icon: "compress-alt" }));
    g1.appendChild(ui.button("Higher", "", function () { self.apply(function (s) { return C.transposeSfx(s, 2); }, "up two semitones"); }, { icon: "arrow-up" }));
    g1.appendChild(ui.button("Lower", "", function () { self.apply(function (s) { return C.transposeSfx(s, -2); }, "down two semitones"); }, { icon: "arrow-down" }));
    g1.appendChild(ui.button("Reverse", "", function () { self.apply(function (s) { return C.reverseSfx(s); }, "reversed"); }, { icon: "exchange-alt" }));
    shape.body.appendChild(g1);
    if (SND) {
      shape.body.appendChild(el("div", "chip-field-label", "add to it:"));
      var g2 = el("div", "chip-grid3");
      [["echo", "Echo", "wave-square", "the main voice again, later and quieter"], ["sub", "Sub", "arrow-down", "an octave under it, for weight"],
       ["sparkle", "Sparkle", "star", "a quick high arpeggio over the top"], ["click", "Click", "mouse-pointer", "a noise click at the front, so it lands"],
       ["wobble", "Wobble", "water", "vibrato on the main voice"]].forEach(function (a) {
        g2.appendChild(ui.button(a[1], "", function () {
          var force = {}; force[a[0]] = true;
          var before = self.layers().length;
          self.apply(function (s) { return SND.embellish(s, undefined, 0, force); }, a[0] === "wobble" ? "wobble added" : "");
          if (a[0] !== "wobble") self.setStatus(self.layers().length > before ? a[1].toLowerCase() + " added" : "no room: a sound has at most four voices, or that voice is already there", self.layers().length === before);
        }, { icon: a[2], title: a[3] }));
      });
      shape.body.appendChild(g2);
    }
    left.appendChild(shape.root);

    if (SND) {
      var sh = ui.section("Shape the selected voice", { icon: "chart-area", collapsible: true });
      this.shapeBox = el("div", "chip-shape");
      sh.body.appendChild(this.shapeBox);
      sh.body.appendChild(ui.hint("Each slider rebuilds just its part of the voice's envelopes: volume (attack to release), pitch (sweep and curve), vibrato, timbre. Draw them by hand in the middle for anything finer."));
      left.appendChild(sh.root);
    }

    var hist = ui.section("Recent variants", { icon: "history", collapsible: true });
    this.historyBox = el("div", "chip-history");
    hist.body.appendChild(this.historyBox);
    hist.body.appendChild(ui.hint("Every generated or reshaped sound lands here. Click one to go back to it."));
    left.appendChild(hist.root);

    var pack = ui.section("Sound pack", { icon: "box-open", collapsible: true, open: false });
    this.packKind = "platformer";
    pack.body.appendChild(ui.labelled("for a", ui.select(Object.keys(C.PACKS).map(function (k) { return { value: k, label: k }; }), "platformer", function (v) { self.packKind = v; }), "wide"));
    pack.body.appendChild(ui.button("Make 8 sounds to try", "primary wide", function () { self.makePack(); }, { icon: "boxes" }));
    this.packSaveButton = ui.button("Save these 8 to the project", "wide", function () { self.savePack(); }, { icon: "save" });
    this.packSaveButton.style.display = "none";
    pack.body.appendChild(this.packSaveButton);
    pack.body.appendChild(ui.hint("A matching set, one shared character: the same duty, pitch centre and snappiness, so they sound like one game, made for the era above. They appear under Generate to try first; nothing is saved until you press Save."));
    left.appendChild(pack.root);
    return left;
  };

  ChipSFX.prototype.buildCenter = function () {
    var ui = this.ui, el = ui.el, self = this;
    var center = el("div", "chip-sfx-center");

    this.layersBox = el("div", "chip-layers");
    center.appendChild(this.layersBox);

    var card = el("div", "chip-card");
    this.layerTitle = el("div", "chip-card-title");
    card.appendChild(this.layerTitle);
    this.layerFields = el("div", "chip-row wrap");
    card.appendChild(this.layerFields);
    this.instrumentPanel = new ui.InstrumentPanel({
      envHeight: 140,
      onEdit: function () { self.snapshot(); },
      onChange: function (committed) { self.changed(committed); },
      getChannel: function () { return self.currentLayer().channel; },
      getSong: function () { return null; },
      getPcm: function () { return self.sfx.pcm || (self.sfx.pcm = []); },
      onPreview: function () { self.render(); if (self.autoplay) self.play(); },
      onStatus: function (t, bad) { self.setStatus(t, bad); }
    });
    card.appendChild(this.instrumentPanel.root);
    center.appendChild(card);

    var waveCard = el("div", "chip-card");
    var wt = el("div", "chip-card-title");
    wt.appendChild(ui.icon("wave-square"));
    wt.appendChild(el("span", null, "What it will sound like"));
    waveCard.appendChild(wt);
    this.wave = el("canvas", "chip-wave");
    this.wave.title = "click to play";
    this.wave.addEventListener("click", function () { self.play(); });
    waveCard.appendChild(this.wave);
    var kbWrap = el("div");
    kbWrap.style.marginTop = "8px";
    this.keyboard = new ui.Keyboard({ from: 36, to: 96, height: 50, onNote: function (n) { self.audition(n); } });
    kbWrap.appendChild(this.keyboard.root);
    waveCard.appendChild(kbWrap);
    waveCard.appendChild(ui.hint("Click a key, or type Z S X D C V... and Q 2 W 3 E..., to hear the whole sound at that pitch. Space plays it as it is."));
    center.appendChild(waveCard);
    return center;
  };

  ChipSFX.prototype.buildRight = function () {
    var ui = this.ui, el = ui.el, self = this;
    var right = el("div", "chip-sfx-right");

    var lib = ui.section("Start from", { icon: "book" });
    var list = el("div", "chip-preset-list");
    this.synth.presetSfx().forEach(function (p) {
      var b = el("div", "chip-item");
      b.appendChild(ui.icon(ICONS[p.name] || (p.name === "explode" ? "fire" : "music")));
      b.appendChild(el("span", "chip-item-name", p.name));
      b.addEventListener("click", function () {
        self.snapshot();
        self.load(self.synth.presetSfx().filter(function (x) { return x.name === p.name; })[0]);
        self.afterChange("started from " + p.name);
      });
      list.appendChild(b);
    });
    var blank = el("div", "chip-item");
    blank.appendChild(ui.icon("file"));
    blank.appendChild(el("span", "chip-item-name", "blank"));
    blank.addEventListener("click", function () {
      self.snapshot();
      self.load(self.synth.makeSfx({ name: "sound", channel: "pulse1", note: 72, frames: 20, instrument: self.synth.makeInstrument("sound", { volume: [15, 14, 12, 10, 8, 6, 4, 2, 0] }) }));
      self.afterChange("blank sound");
    });
    list.appendChild(blank);
    lib.body.appendChild(list);
    right.appendChild(lib.root);

    var code = ui.section("Use it in your game", { icon: "code" });
    this.codeBox = el("div", "chip-code");
    code.body.appendChild(this.codeBox);
    code.body.appendChild(ui.button("Copy", "small", function () {
      try { navigator.clipboard.writeText(self.codeBox.textContent); self.setStatus("copied", false, true); } catch (e) { }
    }, { icon: "copy" }));
    right.appendChild(code.root);

    var tidy = ui.section("Project sounds", { icon: "broom", collapsible: true, open: false });
    tidy.body.appendChild(ui.button("Tidy up extra copies", "wide", function () { self.tidyUp(); }, { icon: "broom" }));
    tidy.body.appendChild(ui.hint("Finds sounds named like another one with a number after it (coin2, coin3...), and lets you pick which to delete."));
    right.appendChild(tidy.root);

    var info = ui.section("This sound", { icon: "info-circle" });
    this.statsBox = el("div");
    info.body.appendChild(this.statsBox);
    right.appendChild(info.root);

    var help = ui.section("Keys", { icon: "keyboard", collapsible: true, open: false });
    help.body.appendChild(ui.hint("Space: play · Ctrl+Z / Ctrl+Y: undo, redo · Ctrl+S: save · letters: audition · shift-click an envelope: loop point · alt-click: release point · right-click: reset a step"));
    right.appendChild(help.root);
    return right;
  };


  ChipSFX.prototype.layers = function () { return this.synth.sfxLayers(this.sfx); };

  ChipSFX.prototype.currentLayer = function () {
    if (this.layer === 0 || !this.sfx.layers || !this.sfx.layers[this.layer - 1]) { this.layer = 0; return this.sfx; }
    return this.sfx.layers[this.layer - 1];
  };

  ChipSFX.prototype.refreshLayers = function () {
    var ui = this.ui, el = ui.el, self = this, S = this.synth;
    this.layersBox.textContent = "";
    var all = [this.sfx].concat(this.sfx.layers || []);
    all.forEach(function (l, i) {
      var t = el("div", "chip-layer-tab" + (i === self.layer ? " active" : "") + (l.mute ? " muted" : ""));
      var sw = el("span", "chip-swatch");
      sw.style.background = LAYER_COLORS[i % LAYER_COLORS.length];
      t.appendChild(sw);
      t.appendChild(el("span", null, (i === 0 ? "Main · " : "Layer " + i + " · ") + (S.CHANNEL_LABELS[l.channel] || l.channel)));
      var eye = ui.icon(l.mute ? "eye-slash" : "eye");
      eye.title = l.mute ? "unmute" : "mute";
      eye.addEventListener("click", function (e) { e.stopPropagation(); self.snapshot(); l.mute = !l.mute; self.changed(true); self.refreshLayers(); });
      t.appendChild(eye);
      if (i > 0) {
        var x = ui.icon("times");
        x.title = "remove layer";
        x.addEventListener("click", function (e) {
          e.stopPropagation();
          self.snapshot();
          self.sfx.layers.splice(i - 1, 1);
          if (!self.sfx.layers.length) delete self.sfx.layers;
          self.layer = 0;
          self.selectLayer(0);
          self.changed(true);
        });
        t.appendChild(x);
      }
      t.addEventListener("click", function () { self.selectLayer(i); });
      self.layersBox.appendChild(t);
    });
    if (all.length < 4) {
      var add = ui.button("Layer", "small", function () {
        ui.popupMenu(add, channelOptions().map(function (o) {
          return { label: o.label, action: function () { self.addLayer(o.value); } };
        }));
      }, { icon: "plus", title: "add a voice on another channel" });
      this.layersBox.appendChild(add);
    }
  };

  ChipSFX.prototype.addLayer = function (channel) {
    var S = this.synth;
    this.snapshot();
    if (!this.sfx.layers) this.sfx.layers = [];
    var type = typeForChannel(channel);
    var inst = type === "2a03" ? S.makeInstrument("layer", { volume: [15, 13, 11, 9, 7, 5, 3, 1, 0] }) : S.presetForType(type, "layer");
    if (S.channelKind(channel) === "noise") inst.noisePeriod = 6;
    this.sfx.layers.push(S.makeLayer({ channel: channel, note: this.sfx.note, start: 0, frames: Math.min(30, this.sfx.frames), instrument: inst }));
    this.selectLayer(this.sfx.layers.length);
    this.changed(true);
  };

  ChipSFX.prototype.selectLayer = function (i) {
    this.layer = i;
    this.refreshLayers();
    this.buildLayerFields();
    this.instrumentPanel.setInstrument(this.currentLayer().instrument);
    this.refreshShape();
  };

  ChipSFX.prototype.buildLayerFields = function () {
    var ui = this.ui, el = ui.el, self = this, S = this.synth;
    var l = this.currentLayer();
    this.layerTitle.textContent = "";
    this.layerTitle.appendChild(ui.icon("layer-group"));
    this.layerTitle.appendChild(el("span", null, this.layer === 0 ? "Main voice" : "Layer " + this.layer));
    var f = this.layerFields;
    f.textContent = "";

    function edit(fn) { return function (v) { self.snapshot(); fn(v); self.changed(true); self.buildLayerFields(); }; }

    f.appendChild(ui.labelled("channel", ui.select(channelOptions(), l.channel, edit(function (v) {
      l.channel = v;
      var want = typeForChannel(v);
      var have = l.instrument.type || "2a03";
      if (want !== have && !(want === "2a03" && have === "2a03")) {
        var fresh = want === "2a03" ? S.makeInstrument(l.instrument.name) : S.presetForType(want, l.instrument.name);
        fresh.volume = l.instrument.volume;
        fresh.arpeggio = l.instrument.arpeggio;
        fresh.pitch = l.instrument.pitch;
        l.instrument = fresh;
      }
      self.instrumentPanel.setInstrument(l.instrument);
    }))));

    var noteName = el("span", "chip-note-name", S.noteName(l.note));
    var noteIn = ui.numberInput(l.note, 12, 119, edit(function (v) { l.note = v; }));
    var nf = ui.labelled("note", noteIn);
    nf.appendChild(noteName);
    f.appendChild(nf);

    var secs = el("span", "chip-dim", (l.frames / 60).toFixed(2) + " s");
    var lenF = ui.labelled("frames", ui.numberInput(l.frames, 1, 600, edit(function (v) { l.frames = v; })));
    lenF.appendChild(secs);
    f.appendChild(lenF);

    if (this.layer > 0) {
      f.appendChild(ui.labelled("starts at", ui.numberInput(l.start || 0, 0, 300, edit(function (v) { l.start = v; }))));
      f.appendChild(ui.labelled("volume", ui.numberInput(l.volume === undefined ? 15 : l.volume, 0, 15, edit(function (v) { l.volume = v; }))));
    }
    var rel = ui.labelled("release at", ui.numberInput(l.release, -1, 600, edit(function (v) { l.release = v; })));
    rel.title = "-1: the note is released when its length is up";
    f.appendChild(rel);
    var sl = ui.labelled("slide", ui.numberInput(l.slide || 0, -48, 48, edit(function (v) { l.slide = v; })));
    sl.title = "semitones to glide over the length, on top of the envelopes";
    f.appendChild(sl);
  };


  ChipSFX.prototype.generate = function (cat) {
    this.snapshot();
    var s = this.flavour(this.compose.generateSfx(cat), cat);
    this.category = cat;
    for (var k in this.genButtons) this.genButtons[k].classList.toggle("active", k === cat);
    this.load(s);
    this.nameInput.value = this.suggestName(cat);
    this.openedName = null;
    this.afterChange("new " + (this.compose.SFX_LABELS[cat] || cat) + ", click again for another");
  };

  ChipSFX.prototype.flavour = function (s, cat) {
    var SND = root.ChipSound;
    if (!SND) return s;
    s.category = cat;
    if (this.creativity > 0) s = SND.embellish(s, undefined, this.creativity / 100);
    s = SND.eraSfx(s, this.era, this.compose.newSeed());
    s.name = cat;
    return s;
  };

  ChipSFX.prototype.setEra = function (era) {
    var SND = root.ChipSound;
    this.era = era;
    this.eraBadge.textContent = era === "8" ? "NES" : era === "16" ? "16-bit" : "8 + 16";
    if (!SND) return;
    if (SND.eraOfSfx(this.sfx) === era) { this.setStatus("new sounds are " + SND.ERA_LABELS[era]); return; }
    var seed = this.compose.newSeed();
    this.apply(function (s) { return SND.eraSfx(s, era, seed); }, "moved to " + SND.ERA_LABELS[era] + ", new sounds are too");
    this.pickBox.textContent = "";
  };

  ChipSFX.prototype.describe = function (n) {
    var SND = root.ChipSound, ui = this.ui, el = ui.el, self = this;
    var text = this.describeInput.value.trim();
    if (!text) { this.describeInput.focus(); this.setStatus("type what the sound should be, like: a big deep laser with echo", true); return; }
    var u = SND.understand(text);
    var era = u.mods.indexOf("modern16") >= 0 ? "16" : u.mods.indexOf("retro8") >= 0 ? "8" : this.era;
    var made = [];
    for (var i = 0; i < (n || 1); i++) made.push(SND.describe(text, this.compose.newSeed(), era, this.creativity / 100));
    var d = made[0].understood;
    this.understoodBox.textContent = "";
    var line = el("div", "chip-hint");
    var parts = [(d.guessed ? "no sound named, so a surprise: " : "a ") + (this.compose.SFX_LABELS[d.category] || d.category)];
    var mods = d.mods.filter(function (m) { return m !== "retro8" && m !== "modern16"; }).filter(function (m, i, a) { return a.indexOf(m) === i; });
    if (mods.length) parts.push(mods.join(", "));
    if (u.times > 1) parts.push(u.times + " times");
    if (u.seconds > 0) parts.push(u.seconds + " s");
    parts.push(SND.ERA_LABELS[era]);
    line.textContent = "Heard: " + parts.join(" · ");
    this.understoodBox.appendChild(line);
    if (d.unknown.length) {
      var miss = el("div", "chip-hint chip-dim", "Did not know: " + d.unknown.join(", ") + ". Try a thing (laser, coin, ghost...) and words like big, tiny, long, rising, echo, noisy, scary.");
      this.understoodBox.appendChild(miss);
    }
    this.category = d.category;
    for (var k in this.genButtons) this.genButtons[k].classList.toggle("active", k === d.category);
    this.snapshot();
    var first = made[0].sfx;
    first.name = d.category;
    this.load(first);
    this.nameInput.value = this.suggestName(d.category);
    this.openedName = null;
    this.afterChange(n ? "six takes on \u201c" + text + "\u201d below Generate: click one" : "made from \u201c" + text + "\u201d");
    if (n) this.showPicks(made.map(function (m) { return m.sfx; }));
  };

  ChipSFX.prototype.moreLike = function () {
    var SND = root.ChipSound;
    var cat = this.category || this.sfx.category || "coin";
    if (!this.compose.SFX_CATEGORIES[cat]) cat = "coin";
    this.category = cat;
    this.showPicks(SND.variations(cat, 6, this.era, this.creativity / 100));
    this.setStatus("six " + (this.compose.SFX_LABELS[cat] || cat) + " sounds: click one to hear it and edit it");
  };

  ChipSFX.prototype.showPicks = function (list) {
    var self = this, el = this.ui.el;
    this.pickBox.textContent = "";
    this.rate = this.ui.ChipAudio.sampleRate();
    list.forEach(function (sfx, i) {
      var samples = self.synth.renderSfx(sfx, self.rate);
      var c = el("canvas");
      c.width = 60; c.height = 30;
      var ctx = c.getContext("2d");
      ctx.fillStyle = "hsl(200,70%,60%)";
      var s = samples, step = Math.max(1, Math.floor(s.length / 60));
      for (var x = 0; x < 60; x++) {
        var peak = 0;
        for (var k = 0; k < step; k++) peak = Math.max(peak, Math.abs(s[x * step + k] || 0));
        var h = Math.max(1, peak * 28);
        ctx.fillRect(x, 15 - h / 2, 1, h);
      }
      c.title = (i + 1) + ": " + (sfx.name || "sound") + " · " + (s.length / self.rate).toFixed(2) + " s · " + self.synth.sfxLayers(sfx).length + " voices · click to use it";
      c.addEventListener("mouseenter", function () { self.play(samples); });
      c.addEventListener("click", function () {
        self.snapshot();
        var copy = JSON.parse(JSON.stringify(sfx));
        self.load(copy);
        self.nameInput.value = self.suggestName(sfx.name || "sound");
        self.openedName = null;
        Array.prototype.forEach.call(self.pickBox.children, function (x) { x.classList.toggle("active", x === c); });
        self.afterChange("picked take " + (i + 1));
      });
      self.pickBox.appendChild(c);
    });
  };

  var SHAPE_SLIDERS = [
    ["length", "length", 2, 300, "frames", function (v) { return v + ""; }],
    ["attack", "attack", 0, 60, "vol", function (v) { return v + ""; }],
    ["peak", "peak", 1, 15, "vol", function (v) { return v + ""; }],
    ["sustain", "sustain", 0, 15, "vol", function (v) { return v + ""; }],
    ["release", "release", 0, 120, "vol", function (v) { return v + ""; }],
    ["sweep", "pitch sweep", -48, 48, "pitch", function (v) { return (v > 0 ? "+" : "") + v; }],
    ["vibratoDepth", "vibrato", 0, 15, "vib", function (v) { return v + ""; }],
    ["vibratoSpeed", "vibrato speed", 0, 15, "vib", function (v) { return v + ""; }],
    ["timbre", "timbre", 0, 15, "timbre", function (v) { return v + ""; }]
  ];
  ChipSFX.prototype.refreshShape = function () {
    var SND = root.ChipSound;
    if (!SND || !this.shapeBox || this.shaping) return;
    var ui = this.ui, el = ui.el, self = this, S = this.synth;
    var l = this.currentLayer(), kind = S.channelKind(l.channel), type = l.instrument.type || "2a03";
    var now = SND.readShape(l);
    this.shapeValues = now;
    this.shapeBox.textContent = "";
    var groups = { frames: ["length", "attack", "peak", "sustain", "release"], vol: ["length", "attack", "peak", "sustain", "release"], pitch: ["sweep", "curve"], vib: ["vibratoDepth", "vibratoSpeed"], timbre: ["timbre"] };
    function commit(group, v, done) {
      if (!self.shaping) { self.snapshot(); self.shaping = true; }
      var o = {};
      groups[group].forEach(function (k) { o[k] = self.shapeValues[k]; });
      SND.shapeLayer(self.currentLayer(), o);
      if (done) {
        self.shaping = false;
        self.buildLayerFields();
        self.instrumentPanel.setInstrument(self.currentLayer().instrument);
        self.changed(true);
      } else self.changed(false);
    }
    SHAPE_SLIDERS.forEach(function (d) {
      var key = d[0];
      if (key === "timbre") {
        if (kind === "noise") d = [key, "noise pitch", 0, 15, "timbre", d[5]];
        else if (kind === "pulse" && type === "2a03") d = [key, "duty", 0, 3, "timbre", function (v) { return ["12%", "25%", "50%", "75%"][v] || v; }];
        else return;
      }
      var v = Math.max(d[2], Math.min(d[3], Math.round(now[key] || 0)));
      if (key === "length") v = Math.max(d[2], Math.min(d[3], l.frames));
      var s = ui.slider(v, d[2], d[3], function (x, done) {
        self.shapeValues[key] = x;
        commit(d[4], x, done);
      }, d[5]);
      self.shapeBox.appendChild(ui.labelled(d[1], s.root, "wide"));
    });
    var curve = ui.select([{ value: "even", label: "even" }, { value: "fast", label: "fast, then settles" }, { value: "slow", label: "slow, then rushes" }, { value: "wave", label: "wavy" }], this.shapeValues.curve || "even", function (v) {
      self.shapeValues.curve = v;
      commit("pitch", 0, true);
    });
    this.shapeBox.appendChild(ui.labelled("sweep curve", curve, "wide"));
  };

  ChipSFX.prototype.suggestName = function (cat) {
    return this.ui.freeName(this.app, "sounds", cat.replace(/[^a-z0-9]/g, ""));
  };

  ChipSFX.prototype.apply = function (fn, what) {
    this.snapshot();
    var name = this.sfx.name;
    var s = fn(this.sfx);
    s.name = name;
    this.load(s);
    this.afterChange(what);
  };

  ChipSFX.prototype.afterChange = function (what) {
    this.keepDraft();
    this.render();
    this.pushVariant();
    if (this.autoplay || this.loopAudition) this.play();
    if (what) this.setStatus(what);
  };

  ChipSFX.prototype.pushVariant = function () {
    var copy = JSON.parse(JSON.stringify(this.sfx));
    this.variants.unshift({ sfx: copy, samples: this.samples });
    if (this.variants.length > 16) this.variants.pop();
    this.refreshHistory(0);
  };

  ChipSFX.prototype.refreshHistory = function (active) {
    var self = this, el = this.ui.el;
    this.historyBox.textContent = "";
    this.variants.forEach(function (v, i) {
      var c = el("canvas");
      c.width = 60; c.height = 30;
      if (i === active) c.classList.add("active");
      var ctx = c.getContext("2d");
      ctx.fillStyle = "hsl(160,55%,55%)";
      var s = v.samples, step = Math.max(1, Math.floor(s.length / 60));
      for (var x = 0; x < 60; x++) {
        var peak = 0;
        for (var k = 0; k < step; k++) peak = Math.max(peak, Math.abs(s[x * step + k] || 0));
        var h = Math.max(1, peak * 28);
        ctx.fillRect(x, 15 - h / 2, 1, h);
      }
      c.title = v.sfx.name + " · " + (s.length / self.rate).toFixed(2) + " s";
      c.addEventListener("click", function () {
        self.snapshot();
        self.load(JSON.parse(JSON.stringify(v.sfx)));
        self.render();
        self.refreshHistory(i);
        self.play();
      });
      self.historyBox.appendChild(c);
    });
  };


  ChipSFX.prototype.state = function () {
    return JSON.stringify({ sfx: this.sfx, opened: this.openedName, name: this.nameInput.value });
  };

  ChipSFX.prototype.restoreState = function (text) {
    var o = JSON.parse(text);
    if (o && o.sfx) {
      this.openedName = o.opened === undefined ? null : o.opened;
      this.load(o.sfx, true);
      if (o.name) this.nameInput.value = o.name;
    } else {
      this.load(o, true);
    }
  };

  ChipSFX.prototype.snapshot = function () {
    this.undoStack.push(this.state());
    if (this.undoStack.length > 100) this.undoStack.shift();
    this.redoStack = [];
    this.updateUndo();
  };

  ChipSFX.prototype.undo = function () {
    if (!this.undoStack.length) return;
    this.redoStack.push(this.state());
    this.restoreState(this.undoStack.pop());
    this.render();
    this.updateUndo();
    this.setStatus("undone");
  };

  ChipSFX.prototype.redo = function () {
    if (!this.redoStack.length) return;
    this.undoStack.push(this.state());
    this.restoreState(this.redoStack.pop());
    this.render();
    this.updateUndo();
    this.setStatus("redone");
  };

  ChipSFX.prototype.updateUndo = function () {
    this.undoButton.classList.toggle("disabled", !this.undoStack.length);
    this.redoButton.classList.toggle("disabled", !this.redoStack.length);
  };

  ChipSFX.prototype.changed = function (committed) {
    var self = this;
    this.keepDraft();
    if (committed !== false && !this.shaping) this.refreshShapeSoon();
    if (this.pending) return;
    this.pending = setTimeout(function () {
      self.pending = null;
      self.render();
      if (committed !== false && (self.autoplay || self.loopAudition)) self.play();
    }, committed === false ? 60 : 0);
  };

  ChipSFX.prototype.refreshShapeSoon = function () {
    var self = this;
    clearTimeout(this.shapeTimer);
    this.shapeTimer = setTimeout(function () { self.refreshShape(); }, 150);
  };

  ChipSFX.prototype.load = function (sfx, keepLayer) {
    this.stop();
    this.restoredFrom = null;
    this.sfx = sfx;
    if (!keepLayer) this.layer = 0;
    if (sfx.name) this.nameInput.value = sfx.name;
    this.selectLayer(this.layer);
    this.render();
  };


  ChipSFX.prototype.render = function () {
    this.rate = this.ui.ChipAudio.sampleRate();
    this.samples = this.synth.renderSfx(this.sfx, this.rate);
    this.drawWave();
    this.updateInfo();
  };

  ChipSFX.prototype.redraw = function () {
    this.drawWave();
    this.keyboard.draw();
    this.instrumentPanel.redraw();
  };

  ChipSFX.prototype.drawWave = function (playPos) {
    var c = this.wave, T = this.ui.THEME, S = this.synth;
    var w = Math.max(200, c.parentNode ? c.parentNode.clientWidth - 20 : 400);
    var h = 120;
    var ctx = this.ui.hidpi(c, w, h);
    ctx.fillStyle = T.bgDeep;
    ctx.fillRect(0, 0, w, h);
    var s = this.samples ? S.monoOf(this.samples) : null;
    if (!s || !s.length) return;
    var seconds = s.length / this.rate;
    var framePx = w / (seconds * 60);

    var layers = [this.sfx].concat(this.sfx.layers || []);
    var lh = 6, top = 4;
    layers.forEach(function (l, i) {
      var x0 = (l.start || 0) * framePx, x1 = ((l.start || 0) + l.frames) * framePx;
      ctx.globalAlpha = l.mute ? 0.25 : 0.9;
      ctx.fillStyle = LAYER_COLORS[i % LAYER_COLORS.length];
      ctx.fillRect(x0, top + i * (lh + 2), Math.max(2, x1 - x0), lh);
      if (l.release >= 0) {
        ctx.fillStyle = "#fff";
        ctx.fillRect(x0 + l.release * framePx, top + i * (lh + 2), 2, lh);
      }
    });
    ctx.globalAlpha = 1;
    var wy = top + layers.length * (lh + 2) + 4;
    var wh = h - wy - 4;
    var mid = wy + wh / 2;

    ctx.fillStyle = "rgba(255,255,255,.06)";
    for (var t = 0; t < seconds; t += 0.1) ctx.fillRect(Math.round(t / seconds * w), wy, 1, wh);
    ctx.fillStyle = "rgba(255,255,255,.1)";
    ctx.fillRect(0, Math.round(mid), w, 1);

    var step = s.length / w;
    ctx.fillStyle = T.greenHi;
    for (var x = 0; x < w; x++) {
      var lo = 0, hi = 0;
      var a = Math.floor(x * step), b = Math.floor((x + 1) * step);
      for (var i = a; i < b && i < s.length; i++) { if (s[i] < lo) lo = s[i]; if (s[i] > hi) hi = s[i]; }
      ctx.fillRect(x, mid - hi * wh / 2, 1, Math.max(1, (hi - lo) * wh / 2));
    }

    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.font = "11px " + T.mono;
    ctx.fillText(seconds.toFixed(2) + " s", w - 52, h - 6);

    if (playPos !== undefined && playPos >= 0) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(Math.round(playPos * w), wy, 2, wh);
    }
  };

  ChipSFX.prototype.play = function (samples) {
    var self = this;
    var buf = samples || this.samples;
    if (!buf) return;
    var A = this.ui.ChipAudio;
    A.play(buf, function () {
      if (self.loopAudition && !samples) { self.play(); return; }
      self.playing = false;
      self.playButton.classList.remove("playing");
      self.drawWave();
    }, this.rate);
    this.playing = true;
    this.playButton.classList.add("playing");
    var dur = buf.length / this.rate;
    var tick = function () {
      if (!self.playing || !A.playing()) return;
      if (!samples) self.drawWave(A.position() / dur);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  ChipSFX.prototype.stop = function () {
    this.ui.ChipAudio.stop();
    this.playing = false;
    if (this.playButton) this.playButton.classList.remove("playing");
    if (this.wave) this.drawWave();
  };

  ChipSFX.prototype.audition = function (note) {
    var diff = note - this.sfx.note;
    var moved = this.compose.transposeSfx(this.sfx, diff);
    this.play(this.synth.renderSfx(moved, this.rate));
  };

  var KEYS = {
    KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6, KeyB: 7, KeyH: 8, KeyN: 9, KeyJ: 10, KeyM: 11,
    KeyQ: 12, Digit2: 13, KeyW: 14, Digit3: 15, KeyE: 16, KeyR: 17, Digit5: 18, KeyT: 19, Digit6: 20, KeyY: 21, Digit7: 22, KeyU: 23, KeyI: 24
  };

  ChipSFX.prototype.onKey = function (e) {
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
    var mod = e.ctrlKey || e.metaKey;
    if (e.code === "Space") { e.preventDefault(); if (this.playing) this.stop(); else this.play(); return; }
    if (mod && e.code === "KeyZ") { e.preventDefault(); if (e.shiftKey) this.redo(); else this.undo(); return; }
    if (mod && e.code === "KeyY") { e.preventDefault(); this.redo(); return; }
    if (mod && e.code === "KeyS") { e.preventDefault(); this.save(false); return; }
    if (!mod && KEYS[e.code] !== undefined) {
      e.preventDefault();
      var base = 12 * Math.floor(this.sfx.note / 12);
      this.audition(base + KEYS[e.code]);
    }
  };


  ChipSFX.prototype.updateInfo = function () {
    var name = (this.nameInput.value || "sound").toLowerCase().replace(/[^a-z0-9_]/g, "") || "sound";
    var lang = this.app && this.app.project ? String(this.app.project.language || "") : "";
    var line;
    if (/tiberscript/i.test(lang)) line = "sfx(\"" + name + "\")";
    else if (/python/i.test(lang)) line = "audio.playSound(\"" + name + "\")";
    else line = "audio.playSound(\"" + name + "\")";
    this.codeBox.textContent = line;
    var el = this.ui.el;
    this.statsBox.textContent = "";
    var secs = this.samples ? this.samples.length / this.rate : 0;
    var bytes = this.samples ? Math.round(this.samples.length * 44100 / this.rate * 2 + 44) : 0;
    var layers = this.layers().length;
    [["length", secs.toFixed(2) + " s"], ["frames", this.synth.sfxLength(this.sfx)], ["voices", layers], ["file size", (bytes / 1024).toFixed(1) + " KB"]].forEach(function (p) {
      var r = el("div", "chip-stat");
      r.appendChild(el("span", null, p[0]));
      r.appendChild(el("b", null, String(p[1])));
      this.statsBox.appendChild(r);
    }, this);
    this.statusRight.textContent = secs.toFixed(2) + " s · " + layers + (layers > 1 ? " voices" : " voice");
  };

  ChipSFX.prototype.setStatus = function (text, bad, good) {
    this.status.textContent = text;
    this.status.classList.toggle("bad", !!bad);
    this.status.classList.toggle("good", !!good);
  };


  ChipSFX.prototype.fileMenu = function () {
    var self = this, ui = this.ui, S = this.synth;
    ui.popupMenu(this.fileButton, [
      { icon: "file", label: "New sound", action: function () { self.newSound(); } },
      { icon: "trash-restore", label: "Bring back a deleted sound…", action: function () { self.deletedMenu(); } },
      "-",
      { icon: "save", label: "Save to project", hint: "Ctrl+S", action: function () { self.save(false); } },
      { icon: "copy", label: "Save as a new sound", action: function () { self.save(true); } },
      "-",
      { icon: "download", label: "Download .wav", action: function () {
        ui.ChipSave.download(S.encodeWav(self.samples, self.rate), self.fileName() + ".wav", "audio/wav");
      } },
      { icon: "file-code", label: "Download source (.json)", action: function () {
        ui.ChipSave.download(S.sfxToJson(self.sfx), self.fileName() + ".chipsfx.json", "application/json");
      } },
      { icon: "file-import", label: "Open source (.json)", action: function () {
        ui.ChipSave.pick(".json", true, function (text) {
          var r = S.fromJson(text);
          if (!r || r.type !== "sfx") { self.setStatus("that is not a Sound Studio file", true); return; }
          self.snapshot();
          self.load(r.data);
          self.afterChange("opened");
        });
      } }
    ]);
  };

  ChipSFX.prototype.deletedMenu = function () {
    var self = this, list = this.ui.ChipSave.deletedSources(this.app, "sfx");
    if (!list.length) {
      this.setStatus("no deleted sounds are kept in this project");
      return;
    }
    this.ui.popupMenu(this.fileButton, list.map(function (d) {
      return { icon: "trash-restore", label: d.name, action: function () {
        self.ui.ChipSave.loadSourceFile(self.app, d.asset, function (res) {
          if (!res || res.type !== "sfx" || !res.data) { self.setStatus("could not read " + d.asset, true); return; }
          self.guard("Bring back \u201c" + d.name + "\u201d anyway?", function () {
            self.snapshot();
            self.load(res.data);
            self.nameInput.value = self.ui.freeName(self.app, "sounds", d.name);
            self.openedName = null;
            self.restoredFrom = d.asset;
            self.render();
            self.setStatus("brought back " + d.name + ": Save to project puts it in the sounds again", false, true);
          });
        });
      } };
    }));
  };

  ChipSFX.prototype.fileName = function () {
    return (this.nameInput.value || "sound").toLowerCase().replace(/[^a-z0-9_]/g, "") || "sound";
  };

  ChipSFX.prototype.save = function (asNew, done) {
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
      var name = overwrite ? wanted : this.ui.freeName(this.app, "sounds", wanted);
      this.sfx.name = name;
      this.nameInput.value = name;
      var samples = this.synth.renderSfx(this.sfx, 44100);
      var restoredFrom = this.restoredFrom;
      var write = function () {
        self.ui.ChipSave.write(self.app, "sounds", name, samples, 44100, "hsl(160,60%,60%)", function (msg) {
          if (msg && msg.name === "error") {
            self.setStatus("could not save: " + msg.error, true);
            finished(false, msg.error);
            return;
          }
          try {
            self.openedName = name;
            self.ui.ChipSave.writeSource(self.app, "sfx", name, self.synth.sfxToJson(self.sfx), function () {
              if (restoredFrom && self.restoredFrom === restoredFrom) {
                self.restoredFrom = null;
                self.ui.ChipSave.deleteAsset(self.app, restoredFrom);
              }
            });
            self.markClean();
            self.setStatus((overwrite ? "updated " : "saved as ") + name + ", every language can play it now", false, true);
            self.updateInfo();
          } catch (e) { }
          finished(true);
        }, overwrite);
      };
      if (overwrite) write();
      else this.ui.ChipSave.setAsideSource(this.app, "sfx", name, "old", function () { write(); });
    } catch (e) {
      this.setStatus("could not save: " + (e && e.message || e), true);
      finished(false, String(e && e.message || e));
    }
  };

  ChipSFX.prototype.makePack = function () {
    var pack = this.compose.generatePack(this.packKind), SND = root.ChipSound, era = this.era;
    if (SND && era !== "8") pack = pack.map(function (s, i) { var name = s.name, m = SND.eraSfx(s, era, i + 1); m.name = name; return m; });
    this.pendingPack = pack;
    this.showPicks(pack);
    this.packSaveButton.style.display = "";
    this.setStatus("8 " + this.packKind + " sounds under Generate: hover to hear them, click one to edit it. Nothing is saved yet");
  };

  ChipSFX.prototype.savePack = function () {
    var self = this, pack = this.pendingPack;
    if (!pack || !pack.length) return;
    if (!this.app || !this.app.project) { this.setStatus("open a project first", true); return; }
    var names = pack.map(function (s) { return self.ui.freeName(self.app, "sounds", s.name); });
    this.ui.choice("Save 8 sounds?", "These are added to the project as new sounds:\n" + names.join(", "),
      [{ label: "Save all 8", icon: "save", primary: true, action: function () {
        var saved = [];
        var next = function (i) {
          if (i >= pack.length) {
            self.pendingPack = null;
            self.packSaveButton.style.display = "none";
            self.setStatus("saved " + saved.join(", "), false, true);
            return;
          }
          var s = pack[i], name = self.ui.freeName(self.app, "sounds", s.name);
          s.name = name;
          var samples = self.synth.renderSfx(s, 44100);
          self.setStatus("saving " + name + " (" + (i + 1) + "/" + pack.length + ")");
          self.ui.ChipSave.write(self.app, "sounds", name, samples, 44100, "hsl(160,60%,60%)", function () {
            self.ui.ChipSave.writeSource(self.app, "sfx", name, self.synth.sfxToJson(s));
            saved.push(name);
            next(i + 1);
          });
        };
        next(0);
      } }, { label: "Cancel" }]);
  };

  ChipSFX.prototype.findCopies = function () {
    var p = this.app && this.app.project;
    if (!p) return [];
    var names = p.sound_list.map(function (x) { return x.name; }), have = {};
    names.forEach(function (n) { have[n] = true; });
    var code = (p.source_list || []).map(function (x) { return x.content || ""; }).join("\n");
    return names.filter(function (n) {
      var m = /^(.*?[a-z_])(\d+)$/.exec(n);
      return m && have[m[1]];
    }).map(function (n) {
      return { name: n, used: new RegExp("[\"']" + n + "[\"']").test(code) };
    });
  };
  ChipSFX.prototype.tidyUp = function () {
    var self = this, ui = this.ui, el = ui.el;
    var copies = this.findCopies();
    if (!copies.length) { ui.choice("Tidy up sounds", "No extra copies found: no sound is named like another one with a number after it.", [{ label: "OK" }]); return; }
    var old = document.querySelector(".chip-dialog-veil");
    if (old) old.remove();
    var veil = el("div", "chip-dialog-veil"), box = el("div", "chip-dialog");
    box.appendChild(el("div", "chip-dialog-title", "Tidy up sounds"));
    box.appendChild(el("div", "chip-dialog-text", "These look like extra copies (a name with a number after it, when the name without the number exists too). Checked ones are deleted, with their studio source. Sounds your code plays are not checked."));
    var list = el("div", "chip-clean-list"), boxes = [];
    copies.forEach(function (c) {
      var lab = el("label"), cb = el("input");
      cb.type = "checkbox"; cb.checked = !c.used;
      lab.appendChild(cb);
      lab.appendChild(el("span", null, c.name));
      lab.appendChild(el("span", "chip-dim", c.used ? "used in your code" : ""));
      var play = ui.icon("play");
      play.style.cursor = "pointer";
      play.addEventListener("click", function (e) { e.preventDefault(); var snd = self.app.project.getSound(c.name); if (snd) snd.play(); });
      lab.appendChild(play);
      boxes.push([cb, c]);
      list.appendChild(lab);
    });
    box.appendChild(list);
    var row2 = el("div", "chip-dialog-buttons");
    var close = function () { veil.remove(); };
    var del = ui.button("Delete checked", "danger", function () {
      var gone = boxes.filter(function (b) { return b[0].checked; }).map(function (b) { return b[1].name; });
      if (!gone.length) { close(); return; }
      close();
      ui.choice("Delete " + gone.length + " sound" + (gone.length > 1 ? "s" : "") + "?", gone.join(", ") + "\n\nThey are removed from the project. The Versions tab can bring back an earlier version of the project if you need one.",
        [{ label: "Delete", icon: "trash", danger: true, action: function () { self.deleteSounds(gone); } }, { label: "Cancel" }]);
    }, { icon: "trash" });
    row2.appendChild(del);
    row2.appendChild(ui.button("Cancel", "", close));
    box.appendChild(row2);
    veil.appendChild(box);
    veil.addEventListener("mousedown", function (e) { if (e.target === veil) close(); });
    document.body.appendChild(veil);
  };
  ChipSFX.prototype.deleteSounds = function (names) {
    var self = this, app = this.app, left = names.length;
    names.forEach(function (n) {
      var snd = app.project.getSound(n);
      var finish = function () { if (--left === 0) { app.project.updateSoundList(); app.project.updateAssetList && app.project.updateAssetList(); self.setStatus("deleted " + names.join(", "), false, true); } };
      if (!snd) { finish(); return; }
      app.client.sendRequest({ name: "delete_project_file", project: app.project.id, file: snd.file, thumbnail: true }, function () {
        app.client.sendRequest({ name: "delete_project_file", project: app.project.id, file: "assets/chip_sfx_" + n + ".json", thumbnail: true }, finish);
      });
    });
  };

  ChipSFX.prototype.openSaved = function (name) {
    var self = this;
    if (name === this.openedName && !this.hasUnsavedWork()) return;
    var token = this.openToken = (this.openToken || 0) + 1;
    this.ui.ChipSave.loadSource(this.app, "sfx", name, function (res) {
      if (token !== self.openToken) return;
      if (!res || res.type !== "sfx" || !res.data) {
        self.setStatus("\u201c" + name + "\u201d was not made in the Sound Studio, so there is nothing here to edit (it still plays in the list)");
        return;
      }
      self.guard("Open \u201c" + name + "\u201d anyway?", function () {
        self.snapshot();
        self.load(res.data);
        self.nameInput.value = name;
        self.openedName = name;
        self.markClean();
        self.render();
        self.setStatus("opened " + name + ": Save updates it in place");
      });
    });
  };

  root.ChipSFX = ChipSFX;
})(typeof window !== "undefined" ? window : globalThis);

